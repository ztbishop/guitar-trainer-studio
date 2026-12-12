import {readFingeringScore} from './alphatab-host.js';
import {getPracticeEvents} from './score-playback.js';
import {matchFingeringScore,projectFingeringEvent} from './fingering-score.js';
import {matchPdfTab,pdfTabTunings,readPdfTab} from './pdf-tab-fingering.js';

const guitarFile = /\.(gp|gpx|gp[345])$/i;

export function initFingeringControls(state, repaint) {
  const el = key => document.getElementById('fingering-'+key);
  const button=el('tools-button'), attach=el('attach'), input=el('file'), part=el('part');
  const label=el('part-label'), status=el('status'), remove=el('remove');
  let source=null, handle=null, parsed=null, match=null, track=null, edited=false, revision=0;
  let lastTimeline, lastPart, lastFile, xml=false;
  const usePdf=el('use-pdf'), tuning=el('tuning');
  let attachedPdf=null, systems=null, reading=false;

  function update(pdfMatch=null) {
    lastTimeline=state.playbackTimeline; lastPart=state.practiceTrackId; lastFile=state.currentScoreFile;
    const midi=/\.midi?$/i.test(lastFile?.fileName || '');
    xml=/\.(xml|musicxml|mxl)$/i.test(lastFile?.fileName || '');
    button.hidden=!midi && !xml;
    attach.hidden=!midi;
    const pdfSelected=source?.kind==='pdf';
    attach.textContent=parsed?'Replace Guitar Pro file…':source && !pdfSelected?'Reconnect Guitar Pro file…':'Attach Guitar Pro file…';
    usePdf.disabled=!attachedPdf || reading;
    el('tuning-label').hidden=!attachedPdf;
    label.hidden=!parsed || parsed.tracks.length<2;
    remove.hidden=!source;
    match=null;
    track=parsed?.tracks.find(t=>t.index===source?.part);
    if (pdfSelected && attachedPdf?.hash===source.hash && systems && lastTimeline && lastPart!=null) {
      const strings=pdfTabTunings[source.tuning];
      track={name:'TAB PDF',staves:[{tuning:strings,capo:0,transpositionPitch:0}]};
      match=pdfMatch??matchPdfTab(getPracticeEvents(lastTimeline,lastPart),systems,strings);
    } else if (track && lastTimeline && lastPart!=null) {
      match=matchFingeringScore(getPracticeEvents(lastTimeline,lastPart),getPracticeEvents(parsed.timeline,track.index),track);
    }
    status.textContent=match ? (pdfSelected?attachedPdf.fileName:source.fileName)+' · Written positions for '+match.matched+' of '+match.total+(midi?' MIDI attacks.':' score attacks.')
      : pdfSelected ? 'Attach the saved TAB PDF to restore its positions.'
      : source ? source.fileName+' · Select the file to restore its fretboard positions.'
      : attachedPdf ? 'Choose the tuning printed in the TAB, then select Use attached TAB PDF.'
      : xml ? 'Attach a digital TAB PDF through Scores → PDF. Select the matching guitar track in Practice.'
      : 'Choose a Guitar Pro part or attach a digital TAB PDF through Scores → PDF.';
  }
  function sync() {
    if (lastTimeline!==state.playbackTimeline || lastPart!==state.practiceTrackId || lastFile!==state.currentScoreFile) update();
  }
  function reset() {
    revision++; parsed=null; source=null; handle=null; edited=false; reading=false; input.value='';
    tuning.value='standard';
    part.replaceChildren(); update();
  }
  async function selectPdf() {
    if (!attachedPdf) return;
    const token=++revision, current=()=>token===revision;
    reading=true; usePdf.disabled=true;
    try {
      const found=systems??await readPdfTab(attachedPdf.document,current,(page,total)=>{
        status.textContent='Reading TAB page '+page+' of '+total+'…';
      });
      if (!current()) return;
      systems=found;
      if (!systems?.some(system=>system.some(Boolean))) {
        status.textContent='No readable fret numbers found on six-line TAB. '+(parsed?'Your Guitar Pro part is still active.':'Image-only TAB is unsupported. The original score stays active.');
        return;
      }
      const nextMatch=matchPdfTab(getPracticeEvents(state.playbackTimeline,state.practiceTrackId),systems,pdfTabTunings[tuning.value]);
      if ((parsed || xml) && !nextMatch.matched) {
        if (source?.kind==='pdf') tuning.value=source.tuning;
        status.textContent=parsed?'No matching MIDI attacks. Check the TAB tuning and MIDI part. Your Guitar Pro part is still active.':
          'No matching attacks. Check the practice track, sounding octave and TAB tuning. The previous fingering is unchanged.';
        return;
      }
      source={kind:'pdf',hash:attachedPdf.hash,tuning:tuning.value};
      parsed=null; handle=null; edited=true;
      update(nextMatch); repaint();
      if (match && !match.matched) status.textContent+=' Check the tuning and MIDI part, or choose Guitar Pro.';
    } catch(error) {
      if (current()) status.textContent='Could not read the attached TAB PDF. '+error.message;
    } finally {
      if (current()) {reading=false; usePdf.disabled=!attachedPdf;}
    }
  }
  function setPdf(next) {
    if (next?.document===attachedPdf?.document) return;
    if (reading) revision++;
    reading=false; attachedPdf=next; systems=null;
    if (source?.kind==='pdf' && next && source.hash!==next.hash) {source=null;edited=true;}
    update(); repaint();
    if (next && source?.kind==='pdf') void selectPdf();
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
    reading=false;usePdf.disabled=!attachedPdf;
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
  usePdf.onclick=event=>{event.stopPropagation();void selectPdf();};
  tuning.onchange=()=>{if(source?.kind==='pdf' && !reading)void selectPdf();};
  input.onchange=()=>{const file=input.files[0];input.value='';if(file)void pick(file);};
  remove.onclick=()=>{reset();edited=true;repaint();};
  part.onchange=()=>{if(parsed){source={...source,part:Number(part.value)};edited=true;update();repaint();}};
  return {sync,reset,setPdf,get revision(){return revision;},
    get hasPositions(){return Boolean(match?.matched);},
    async matchPrintedTab(choice) {
      if (!attachedPdf || !Object.hasOwn(pdfTabTunings,choice)) return '';
      tuning.value=choice;
      await selectPdf();
      return match?.matched ? 'TAB matched '+match.matched+' of '+match.total+' attacks.' : status.textContent;
    },
    attachment:()=>source || edited ? {fingering:source,fingeringHandle:handle} : {},
    async restore(saved) {
      if (!saved.fingering) return;
      const token=++revision;
      source=saved.fingering;handle=saved.fingeringHandle || null;update();
      if (source.kind==='pdf') {
        tuning.value=source.tuning;
        if (attachedPdf?.hash===source.hash) await selectPdf();
        return;
      }
      try {
        if (handle && await handle.queryPermission({mode:'read'})==='granted' && token===revision) {
          const file=await handle.getFile();
          await read(file,handle,token,source?.part);
        }
      } catch { if (token===revision) update(); }
    },
    projection(event,context) {
      return match && (match.matched || !xml) ? {track,currentEvent:projectFingeringEvent(event,match.byNote),
        contextEvents:context.map(e=>projectFingeringEvent(e,match.byNote))} : null;
    }
  };
}
