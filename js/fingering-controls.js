import {readFingeringScore} from './alphatab-host.js';
import {getPracticeEvents} from './score-playback.js';
import {matchFingeringScore,projectFingeringEvent} from './fingering-score.js';

const guitarFile = /\.(gp|gpx|gp[345])$/i;

export function initFingeringControls(state, repaint) {
  const el = key => document.getElementById('fingering-'+key);
  const button=el('tools-button'), attach=el('attach'), input=el('file'), part=el('part');
  const label=el('part-label'), status=el('status'), remove=el('remove');
  let source=null, handle=null, parsed=null, match=null, track=null, edited=false, revision=0;
  let lastTimeline, lastPart, lastFile;

  function update() {
    lastTimeline=state.playbackTimeline; lastPart=state.practiceTrackId; lastFile=state.currentScoreFile;
    button.hidden=!/\.midi?$/i.test(lastFile?.fileName || '');
    attach.textContent=parsed?'Replace Guitar Pro file…':source?'Reconnect Guitar Pro file…':'Attach Guitar Pro file…';
    label.hidden=!parsed || parsed.tracks.length<2;
    remove.hidden=!source;
    match=null;
    track=parsed?.tracks.find(t=>t.index===source?.part);
    if (track && lastTimeline && lastPart!=null) {
      match=matchFingeringScore(getPracticeEvents(lastTimeline,lastPart),getPracticeEvents(parsed.timeline,track.index),track);
    }
    status.textContent=match ? source.fileName+' · Written positions for '+match.matched+' of '+match.total+' MIDI attacks.'
      : source ? source.fileName+' · Select the file to restore its fretboard positions.'
      : 'Use a Guitar Pro part for the fretboard while practicing this MIDI.';
  }
  function sync() {
    if (lastTimeline!==state.playbackTimeline || lastPart!==state.practiceTrackId || lastFile!==state.currentScoreFile) update();
  }
  function reset() {
    revision++; parsed=null; source=null; handle=null; edited=false; input.value='';
    part.replaceChildren(); update();
  }
  async function read(file,newHandle,token,preferred) {
    if (!guitarFile.test(file.name)) throw Error('Choose a Guitar Pro score.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    if (token!==revision) return;
    const score=readFingeringScore(bytes);
    const selected=score.tracks.find(t=>t.index===preferred) || score.tracks[0];
    parsed=score; handle=newHandle; source={fileName:file.name,part:selected.index};
    part.replaceChildren(...score.tracks.map(t=>new Option(t.name,String(t.index))));
    part.value=String(selected.index);
    update(); repaint();
  }
  async function pick(file=null) {
    const token=++revision;
    let selectedHandle=null;
    try {
      if (!file && !parsed && handle) {
        try {
          if (await handle.requestPermission({mode:'read'})==='granted') {
            file=await handle.getFile(); selectedHandle=handle;
          }
        } catch { /* A moved file can be selected again. */ }
      }
      if (token!==revision) return;
      if (!file && window.showOpenFilePicker) {
        try {
          [selectedHandle]=await window.showOpenFilePicker({id:'guitar-trainer-fingering',types:[{
            description:'Guitar Pro score',accept:{'application/octet-stream':['.gp','.gpx','.gp3','.gp4','.gp5']}
          }]});
          file=await selectedHandle.getFile();
        } catch(error) {
          if (error.name==='AbortError') return;
          if (token===revision) input.click();
          return;
        }
      }
      if (token!==revision) return;
      if (!file) { input.click(); return; }
      await read(file,selectedHandle,token,source && !parsed ? source.part : undefined);
      if (token===revision) edited=true;
    } catch(error) { if (token===revision) status.textContent='Could not attach the fingering score. '+error.message; }
  }
  attach.onclick=()=>pick();
  input.onchange=()=>{const file=input.files[0];input.value='';if(file)void pick(file);};
  remove.onclick=()=>{reset();edited=true;repaint();};
  part.onchange=()=>{if(parsed){source={...source,part:Number(part.value)};edited=true;update();repaint();}};
  return {sync,reset,get revision(){return revision;},
    attachment:()=>source || edited ? {fingering:source,fingeringHandle:handle} : {},
    async restore(saved) {
      if (!saved.fingering) return;
      const token=++revision;
      source=saved.fingering;handle=saved.fingeringHandle || null;update();
      try {
        if (handle && await handle.queryPermission({mode:'read'})==='granted' && token===revision) {
          const file=await handle.getFile();
          await read(file,handle,token,source?.part);
        }
      } catch { if (token===revision) update(); }
    },
    projection(event,context) {
      return match ? {track,currentEvent:projectFingeringEvent(event,match.byNote),
        contextEvents:context.map(e=>projectFingeringEvent(e,match.byNote))} : null;
    }
  };
}
