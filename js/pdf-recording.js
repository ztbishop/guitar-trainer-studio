import {editionKey} from './library-copy.js';
import {initPdfCompanion} from './pdf-companion.js';
import {readDisplayPreferences, DISPLAY_PREFERENCES_KEY} from './display-preferences.js';
import {LibraryStore,fingerprint,pdfTimingChanged} from './library-store.js';
import {measureIntervals,putAnchor,recordingLoop,shiftAnchors} from './pdf-recording-timing.js';
import {initAudioReview} from './pdf-audio-review.js';
import {pdfLoopKey} from './practice-backup.js';

const el=id=>document.getElementById(id);
const media=el('recording'), fileInput=el('recording-file'), selected=el('tap-measure'), saved=el('anchors');
const first=el('loop-first'), last=el('loop-last'), speed=el('speed');
let copyId, pdfHash='', mediaHash='', objectUrl='', loading=0, measures=[], anchors=[], spans=[], loop=null, frame=0;
const status=text=>{el('status').textContent=text;};
const stamp=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0');
const key=()=>pdfHash && mediaHash && 'gts.pdf.recording.taps.v1.'+pdfHash+'.'+mediaHash;
const time=()=>Math.round(media.currentTime*1000)/1000;
let recordingHandle=null, savedHandle=null, savedScoreId=null, saving=false;
let localRecording=null, pdfFile=null, currentBoxes={}, restoredPair=null, restoredPdf=null, acceptedTiming={};
const library=new LibraryStore();
const audioReview=initAudioReview({recording:()=>localRecording,media,
  listen(t){stopLoop(true);media.currentTime=t;tick();media.play().catch(e=>status(e.message));},
  changed(accepted){acceptedTiming=accepted;spans=measureIntervals(anchors,accepted);stopLoop(true);updateReady();tick();}
});

function saveLoop() {
  if(!key() || !first.value || !last.value)return;
  try {
    localStorage.setItem(pdfLoopKey(pdfHash,mediaHash),JSON.stringify({
      first:Number(first.value),last:Number(last.value),start:loop?.start,end:loop?.end
    }));
  } catch { /* Practice still works with restricted storage. */ }
}
function stopLoop(remember=false) {
  if(loop && remember)status('Loop off.');
  loop=null;el('loop').setAttribute('aria-pressed','false');el('loop').textContent='Loop section';
  if(remember)saveLoop();
}
function selectLoop(range) {
  loop=range;
  el('loop').setAttribute('aria-pressed','true');el('loop').textContent='Stop looping';
  media.currentTime=loop.start;tick();
}
function restoreLoop() {
  if(!key() || !Number.isFinite(media.duration))return;
  let saved;
  try {saved=JSON.parse(localStorage.getItem(pdfLoopKey(pdfHash,mediaHash)));} catch {return;}
  if(!measures.includes(saved?.first) || !measures.includes(saved.last) || saved.last<saved.first)return;
  first.value=String(saved.first);last.value=String(saved.last);
  if(!Number.isFinite(saved.start) || !Number.isFinite(saved.end) || saved.end>media.duration)return;
  // A printed measure can have several takes. Never enable a different take
  // or reuse stale timing after the anchors have been edited.
  const range=recordingLoop(spans,saved.first,saved.last,(saved.start+saved.end)/2);
  if(!range || range.start!==saved.start || range.end!==saved.end)return;
  selectLoop(range);
  status('Loop restored · Measures '+saved.first+'–'+saved.last);
}
function refreshAnchorFields() {
  const anchor=anchors[saved.selectedIndex];
  el('seconds').value=anchor?anchor.time.toFixed(3):'';
  for(const id of ['seconds','adjust','retap','remove'])el(id).disabled=!anchor;
}
function refreshTiming(chosen) {
  acceptedTiming=audioReview.sync(anchors,key());
  spans=measureIntervals(anchors,acceptedTiming);stopLoop();
  saved.replaceChildren(...anchors.map(a=>new Option('M'+a.measure+(a.end?' end':' start')+' · '+stamp(a.time),String(a.time)+(a.end?' end':''))));
  if(chosen)saved.selectedIndex=anchors.indexOf(chosen);
  refreshAnchorFields();updateReady();
  el('clear-taps').disabled=el('shift-taps').disabled=!anchors.length;
}
function updateReady() {
  const ready=Boolean(key() && Number.isFinite(media.duration) && measures.length);
  el('timing').disabled=el('loop-controls').disabled=!ready;
  speed.disabled=!Number.isFinite(media.duration);
  el('save-pair').disabled=!ready || saving;
  const note=el('pair-save-note');
  const linked=restoredPair?.mediaHash===mediaHash;
  const changed=linked && pdfTimingChanged(restoredPair,{boxes:currentBoxes,anchors,estimates:acceptedTiming});
  note.hidden=!ready || saving || (linked && !changed);
  note.textContent=changed?'Unsaved library edits. Save again to include them in backups.':'Only saved timing is included in backups.';
}
function restore() {
  anchors=[];
  try {
    const stored=key() && localStorage.getItem(key());
    const loaded=stored ? JSON.parse(stored) : mediaHash && mediaHash===restoredPair?.mediaHash ? restoredPair.anchors : null;
    if(Array.isArray(loaded))anchors=loaded.filter(a=>Number.isFinite(a?.time) && a.time>=0 &&
      Number.isInteger(a.measure) && a.measure>0 && a.measure<=Math.max(0,...measures)).sort((a,b)=>a.time-b.time || Number(Boolean(b.end))-Number(Boolean(a.end)));
  } catch { /* This browser may restrict local storage. */ }
  refreshTiming();tick();
  first.selectedIndex=0;last.selectedIndex=Math.min(1,measures.length-1);
  if(key())status(anchors.length?anchors.length+' saved taps restored.':'Play the recording and tap the first measure you recognize.');
  restoreLoop();
}
function persist(message,chosen) {
  refreshTiming(chosen);saveLoop();tick();
  try {localStorage.setItem(key(),JSON.stringify(anchors));status(message);}
  catch {status(message+' This browser could only keep the edit for this session.');}
}
function setBoxes(boxes) {
  currentBoxes=boxes;
  measures=Object.keys(boxes).map(Number).sort((a,b)=>a-b);
  for(const select of [selected,first,last,el('repeat-end'),el('repeat-start'),el('shift-first'),el('shift-last')]) {
    const previous=select.value;
    select.replaceChildren(...measures.map(n=>new Option(String(n),String(n))));
    if(measures.includes(Number(previous)))select.value=previous;
    else if(select.id==='shift-last')select.selectedIndex=measures.length-1;
    else if(select===last && measures.length>1)select.selectedIndex=1;
  }
  updateReady();
}
function current() {
  const t=media.currentTime;
  return spans.find(s=>s.start<=t && t<s.end)?.measure ??
    anchors.find(a=>!a.end && Math.abs(t-a.time)<.035)?.measure ?? null;
}
const display=readDisplayPreferences();
const editor=initPdfCompanion(display,()=>{},null,{
  current,selectedMeasure:()=>Number(selected.value)||null,loop:()=>loop,boxesChanged:setBoxes,autoFind:()=>el('auto-find').checked,
  storageId:(hash,file)=>editionKey({hash,copyId:file===restoredPdf?copyId:undefined}),
  opened(hash,name,boxes,file) {
    if(file!==restoredPdf)copyId=undefined;
    media.pause();pdfFile=file;pdfHash=editionKey({hash,copyId});
    if(file!==restoredPdf){restoredPair=null;savedHandle=null;savedScoreId=null;el('reopen-media').hidden=true;}
    el('pdf-attach').textContent=name;
    setBoxes(boxes);restore();
    if(savedScoreId)window.parent.dispatchEvent(new CustomEvent('pdf-library-opened',{detail:savedScoreId}));
  },
  seek(number) {
    selected.value=String(number);
    const starts=[...spans.filter(s=>s.measure===number).map(s=>s.start),...anchors.filter(a=>!a.end && a.measure===number).map(a=>a.time)];
    if(!starts.length){tick();status('Measure '+number+' selected. Tap its start when you hear it.');return;}
    const closest=starts.reduce((best,t)=>Math.abs(t-media.currentTime)<Math.abs(best-media.currentTime)?t:best);
    if(loop && (closest<loop.start || closest>=loop.end))stopLoop(true);
    media.currentTime=closest;tick();
  }
});
document.addEventListener('open-printed-score',async e=>{
  const {pdf, pair, handle, scoreId}=e.detail;
  copyId=e.detail.copyId;
  savedHandle=handle;
  savedScoreId=scoreId;
  restoredPair=pair;
  restoredPdf=pdf;
  // The editor updates boxes in place. Keep the saved snapshot independent.
  let boxes=pair && structuredClone(pair.boxes);
  if(pair) {
    const hash=await fingerprint(await pdf.arrayBuffer());
    try {boxes=JSON.parse(localStorage.getItem('gts.pdf.recording.boxes.v1.'+editionKey({hash,copyId}))) ?? boxes;}catch {}
  }
  await editor.open(pdf,boxes);
  if(pair)await reopenRecording(false);
});
function showTiming(editing) {
  el('timing').hidden=!editing;
  el('edit-sync').hidden=editing;
}
document.addEventListener('pdf-practice-view',()=>showTiming(false));
document.addEventListener('pdf-practice-close',()=>media.pause());
el('edit-sync').onclick=()=>showTiming(true);
el('save-pair').onclick=async()=>{
  const pdf=pdfFile, recording=localRecording;
  if(!pdf || !recording || saving)return;
  const pair=structuredClone({boxes:currentBoxes,anchors,estimates:acceptedTiming,mediaHash,mediaName:recording.name});
  saving=true;updateReady();
  try {
    const handle=recordingHandle;
    const id=await library.savePdfRecording(pdf,handle,pair,previous=>
      pdf===pdfFile && recording===localRecording &&
      window.confirm('This PDF is saved with “'+previous+'”. Replace that recording and its saved timing with “'+recording.name+'”? Future backups will include only the new pairing.'),copyId);
    if(!id)return;
    window.parent.dispatchEvent(new CustomEvent('pdf-library-saved',{detail:id}));
    if(pdf!==pdfFile || recording!==localRecording)return;
    savedScoreId=id;
    savedHandle=handle;
    restoredPair=pair;
    status(handle ? 'PDF timing and recording reference saved to the library.' : 'PDF timing saved. Choose the original recording when you reopen it.');
  } catch(error){
    if(pdf===pdfFile && recording===localRecording)status('Could not save to the library. '+error.message);
  } finally {saving=false;updateReady();}
};
window.addEventListener('storage',e=>{
  if(e.key===DISPLAY_PREFERENCES_KEY || e.key===null){display.ui=readDisplayPreferences().ui;editor.sync();}
});
selected.onchange=()=>editor.sync();
function tick() {
  if(loop && !media.paused && (media.currentTime>=loop.end || media.currentTime<loop.start-.02))media.currentTime=loop.start;
  const n=current(), text=n?'Measure '+n:'';
  if(el('following').textContent!==text)el('following').textContent=text;
  editor.sync();
}
function animate() {
  cancelAnimationFrame(frame);tick();
  if(!media.paused)frame=requestAnimationFrame(animate);
}
media.onplay=animate;
media.onpause=()=>{cancelAnimationFrame(frame);tick();};
media.onseeked=media.ontimeupdate=tick;
media.onended=()=>{if(loop){media.currentTime=loop.start;media.play().catch(e=>status(e.message));}};
media.onloadedmetadata=()=>{
  media.classList.toggle('audio-only',media.videoWidth===0);
  media.playbackRate=Number(speed.value);updateReady();restoreLoop();
};
media.onerror=()=>{stopLoop();el('timing').disabled=el('loop-controls').disabled=true;status('This browser could not play the recording. Choose another audio or video file.');};
for(const rate of [.25,.5,.6,.7,.75,.8,.9,1,1.1,1.25,1.5,1.75,2])speed.add(new Option(Math.round(rate*100)+'%',String(rate)));
speed.value='1';speed.onchange=()=>{media.playbackRate=Number(speed.value);};

async function reopenRecording(userClick) {
  const handle=savedHandle;
  if(handle){
    try {
      if(await handle.queryPermission()==='granted' || (userClick && await handle.requestPermission()==='granted')){
        return await openRecording(await handle.getFile(),handle);
      }
      el('reopen-media').hidden=false;
    }catch {el('reopen-media').hidden=true;}
  }
  status('Choose the original recording to reconnect this saved PDF.');
}
el('reopen-media').onclick=()=>reopenRecording(true);
el('choose-media').onclick=async()=>{
  if(window.showOpenFilePicker){
    try {
      const [handle]=await window.showOpenFilePicker({id:'guitar-trainer-recording',types:[{description:'Audio or video',
        accept:{'audio/*':['.wav','.mp3','.m4a','.aac','.flac','.ogg'],'video/*':['.mp4','.webm','.mov','.m4v']}}]});
      await openRecording(await handle.getFile(),handle);
      return;
    }catch(error){
      if(error.name==='AbortError')return;
      if(error.name!=='SecurityError'){status('Could not open the recording. '+error.message);return;}
    }
  }
  fileInput.click();
};
fileInput.onchange=async()=>{
  const file=fileInput.files[0];fileInput.value='';if(file)await openRecording(file);
};
async function openRecording(file, handle=null) {
  const version=++loading;
  media.pause();localRecording=null;recordingHandle=null;mediaHash='';restore();status('Opening recording…');
  try {
    // Read a small sample for identity. Native media playback streams the file.
    const sample=new Blob([String(file.size),file.slice(0,65536),file.slice(-65536)]);
    const hash=await fingerprint(await sample.arrayBuffer());
    if(version!==loading)return;
    const old=objectUrl;objectUrl=URL.createObjectURL(file);media.src=objectUrl;
    if(old)URL.revokeObjectURL(old);
    el('recording-name').textContent=file.name;localRecording=file;mediaHash=hash;
    recordingHandle=handle;
    el('reopen-media').hidden=true;
    if(hash===restoredPair?.mediaHash){
      try {if(localStorage.getItem(key()+'.audio.v1')===null)localStorage.setItem(key()+'.audio.v1',JSON.stringify(restoredPair.estimates));}catch {}
    }
    restore();
    if(savedScoreId && handle && hash===restoredPair?.mediaHash && handle!==savedHandle){
      await library.reconnectPdfRecording(savedScoreId,hash,handle);
      if(version===loading)savedHandle=handle;
    }
    if(!pdfHash)status('Open the printed PDF to find its measures.');
  } catch(e){if(version===loading)status('Could not open the recording. '+e.message);}
}
function add(end) {
  const measure=Number(selected.value), t=time();
  try {
    const anchor={measure,time:t,end};
    anchors=putAnchor(anchors,anchor);
    if(!end && selected.selectedIndex<selected.length-1)selected.selectedIndex++;
    persist('Measure '+measure+(end?' ends':' starts')+' at '+stamp(t)+'.',anchor);
  }catch(e){status(e.message);}
}
el('tap').onclick=()=>add(false);
el('passage-end').onclick=()=>add(true);
el('repeat').onclick=()=>{
  const end=Number(el('repeat-end').value), start=Number(el('repeat-start').value), t=time();
  if(start>end){status('Choose a repeat start at or before the last measure of the first pass.');return;}
  const next={measure:start,time:t,end:false};
  try {
    anchors=putAnchor(putAnchor(anchors,{measure:end,time:t,end:true}),next);
    selected.value=String(measures[measures.indexOf(start)+1] ?? start);
    persist('Measure '+end+' ends and measure '+start+' repeats at '+stamp(t)+'.',next);
  }catch(error){status(error.message);}
};
saved.onchange=refreshAnchorFields;
function adjust(t) {
  const anchor=anchors[saved.selectedIndex];
  if(!anchor || !Number.isFinite(t) || t<0 || t>media.duration){status('Enter a time within this recording.');return;}
  try {
    const replacement={...anchor,time:t};
    anchors=putAnchor(anchors,replacement,anchor);
    persist('Updated measure '+anchor.measure+' to '+stamp(t)+'.',replacement);
  }catch(e){status(e.message);}
}
el('adjust').onclick=()=>adjust(el('seconds').valueAsNumber);
el('retap').onclick=()=>adjust(time());
el('remove').onclick=()=>{anchors=anchors.filter((_,i)=>i!==saved.selectedIndex);persist('Tap removed.');};
el('shift-taps').onclick=()=>{
  const from=Number(el('shift-first').value), through=Number(el('shift-last').value);
  const offset=el('shift-offset').valueAsNumber;
  try {
    anchors=shiftAnchors(anchors,measures,from,through,offset);
    persist('Shifted taps for measures '+from+'–'+through+' by '+(offset>0?'+':'')+offset+'. Recording times stayed the same.');
  }catch(error){status(error.message);}
};
el('clear-taps').onclick=()=>{
  if(!anchors.length || !window.confirm('Clear all '+anchors.length+' taps and reviewed timing for this PDF and recording?'))return;
  anchors=[];
  selected.selectedIndex=0;
  persist('All taps cleared. Your measure boxes are still in place.');
};
first.onchange=last.onchange=()=>{stopLoop(true);tick();};
el('loop').onclick=async()=>{
  if(loop){stopLoop(true);tick();return;}
  const range=recordingLoop(spans,Number(first.value),Number(last.value),media.currentTime);
  if(!range){status('Choose measures in one timed passage. Tap a later downbeat or mark the final measure’s end to give the loop an endpoint.');return;}
  selectLoop(range);
  try {
    await media.play();
    if(loop===range)saveLoop();
  } catch(e) {
    if(loop!==range)return;
    stopLoop(true);tick();status(e.message);
  }
};
