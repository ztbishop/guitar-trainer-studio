// Bounded, opt-in evidence capture. Never suppresses or alters MIDI/grading.
import {AppState} from './app-state.js';
import {onRakeDecision} from './wait-rake-recovery.js';
import {onOverlapDecision} from './poly-overlap.js';

const LIMIT=10000;
let recording=false,events=[],startedAt=null,startedClock=0,reason='',listeners=[],score=null,latestView=null,snapshots=[],lastSlide=null;
let revision=0,textRevision=-1,cachedText='';
const held=new Map();
const incomingAttacks=new Uint32Array(16);
let targetCache=new WeakMap(),initialSettings=null,nextStatusAt=0,finalRow=null;
const clockSummary=()=>({count:0,maxGapMs:0,maxDelayMs:0,samples:[]});
let synthClock=clockSummary();
// Bounded, opt-in diagnostics. Progress is expressed in real milliseconds
// at the selected speed so a late callback can be compared with lost time.
export function capturePlaybackGap(at,tick,speed,elapsedMs,progressMs){
  if(!recording || at-elapsedMs<startedClock)return;
  const delayMs=elapsedMs-progressMs;
  synthClock.count++;
  synthClock.maxGapMs=Math.max(synthClock.maxGapMs,elapsedMs);
  synthClock.maxDelayMs=Math.max(synthClock.maxDelayMs,delayMs);
  if(synthClock.samples.length<64)synthClock.samples.push({
    timeMs:at-startedClock,afterSequence:events.length,tick,speed,elapsedMs,progressMs,delayMs
  });
  revision++;
}
// The router captures the input synchronously before handing it to the
// practice engine. Keep both the original estimate and the guarded time.
export function captureClockAdjustment(note,rawScoreMs,scoreMs){
  if(!recording && !finalRow)return;
  const row=events.at(-1);
  if(!row?.accepted || row.at!==note.at || row.type!==note.type ||
      row.channel!==note.channel || row.midi!==note.midi || row.handlerDurationMs!=null)return;
  row.synthTiming={rawScoreMs,scoreMs};
  revision++;
}
function captureSettings(){
  return {
    groupChordStrums:AppState.groupChordStrums!==false,
    ringingBeforeRake:AppState.ringingBeforeRake===true,
    partialAfterRake:AppState.partialAfterRake===true,
    recoverMissedRake:AppState.recoverMissedRake===true,
    waitChordMode:AppState.waitChord.mode,waitChordWindowMs:AppState.waitChord.windowMs,
    ...(AppState.mode==='realtime'?{playbackSpeed:AppState.playbackSpeed,latencyMs:AppState.trainer.latencyMs}:{}),
    extraStringTolerance:AppState.extraStringTolerance,heldNoteTolerance:AppState.heldNoteTolerance,
    filterHexSpikes:AppState.filterHexSpikes!==false,filterScoreRange:AppState.filterScoreRange===true,
    filterHexSemitones:AppState.filterHexSemitones===true,
    pitchSettlingMs:AppState.pitchSettlingMs,
    allowWrittenBendRanges:AppState.allowWrittenBendRanges!==false,
    bendAccuracy:AppState.bendAccuracy,
    slideGuitar:AppState.slideGuitar,
    ignoreBriefErrors:AppState.midi.ignoreBriefErrors===true,minErrorMs:AppState.midi.minErrorMs,
    pitchBendRange:AppState.midi.pitchBendRange
  };
}
const notify=()=>listeners.forEach(fn=>fn());
export function captureStatus(){return {recording,count:events.length,limit:LIMIT,reason};}
export function startMidiCapture(){
  synthClock=clockSummary();
  incomingAttacks.fill(0);
  lastSlide=null;
  initialSettings=captureSettings();targetCache=new WeakMap();nextStatusAt=0;finalRow=null;
  revision++;cachedText='';textRevision=-1;
  events=[];held.clear();latestView=null;snapshots=[];startedAt=new Date().toISOString();startedClock=performance.now();
  score={fileName:AppState.ui.loadedFileName,title:AppState.score?.title,practiceTrackId:AppState.practiceTrackId};
  const track=AppState.tracks.find((t,i)=>String(t.index??i)===String(AppState.practiceTrackId));
  score.staves=track?.staves?.map(s=>({tuning:[...(s.tuning??[])],capo:s.capo,transpositionPitch:s.transpositionPitch}));
  recording=true;reason='';notify();
}
export function clearMidiCapture(){
  synthClock=clockSummary();
  incomingAttacks.fill(0);
  lastSlide=null;
  initialSettings=null;targetCache=new WeakMap();finalRow=null;
  recording=false;events=[];snapshots=[];held.clear();score=null;latestView=null;
  startedAt=null;startedClock=0;reason='';revision++;textRevision=-1;cachedText='';notify();
}
export function stopMidiCapture(){const changed=recording || !reason;if(recording)markMidiSnapshot('Stopped');recording=false;reason||='Stopped';if(changed)revision++;notify();}
function targetInfo(event){
  if(!event)return null;
  if(targetCache.has(event))return targetCache.get(event);
  const info={eventId:event.id,measure:event.measureNumber,occurrence:event.occurrence,
  isPercussive:Boolean(event.isPercussive),mutedStrings:[...(event.mutedStrings??[])],
  notes:event.notes.map(n=>({midi:n.midi,string:n.string,fret:n.fret,isDead:Boolean(n.isDead),sourceNoteId:String(n.sourceNoteId),
    ...(n.legatoFrom?{legatoFrom:{...n.legatoFrom}}:{}),
    ...(n.bendPath?{bendPath:[...n.bendPath]}:{}),
    ...(n.bendRange?{bendRange:{...n.bendRange}}:{}),...(n.hasVibrato?{hasVibrato:true}:{})}))};
  targetCache.set(event,info);
  return info;
}
export function captureMidiEvent(note,{input,accepted,receivedAt=performance.now()}={}) {
  if(!recording)return null;
  const target=AppState.mode==='wait'?AppState.waitTrainer?.currentEvent:AppState.trainer.currentEvent;
  const row={sequence:events.length+1,timeMs:note.at-startedClock,at:note.at,type:note.type,channel:note.channel,
    receivedTimeMs:receivedAt-startedClock,dispatchDelayMs:Math.max(0,receivedAt-note.at),
    midi:note.midi,noteName:note.noteName,velocity:note.velocity,stringHint:note.stringHint,
    ...(note.channelNoteCount!=null?{channelNoteCount:note.channelNoteCount}:{}),
    raw:[...note.raw],bendValue:note.bendValue,accepted:Boolean(accepted),
    device:{id:input?.id,name:input?.name},mode:AppState.mode,inputMode:AppState.inputMode,
    hexBase:AppState.midi.hexChannelBase,hexReverse:AppState.midi.hexChannelReverse,singleChannel:AppState.midi.singleChannel,
    ...captureSettings(),
    scoreFileName:AppState.ui.loadedFileName,practiceTrackId:AppState.practiceTrackId,
    tick:AppState.tickPosition,targetBefore:targetInfo(target),
    phase:AppState.mode==='wait'?AppState.waitTrainer?.phase:(AppState.isPlaying?'playing':'paused')};
  const key=`${input?.id}:${note.channel}:${note.midi}`;
  if(note.type==='note-on') {
    const previous=held.get(key);
    row.previousHeldSequence=previous?.sequence??null;
    // Keep the first onset so a duplicate Note-On cannot shorten the held
    // duration reported when the eventual Note-Off arrives.
    if(!previous)held.set(key,row);
  } else if(note.type==='note-off') {
    const onset=held.get(key);
    if(onset){row.noteOnSequence=onset.sequence;row.durationMs=onset.durationMs=Math.max(0,note.at-onset.at);held.delete(key);}
  }
  events.push(row);
  revision++;
  if(events.length>=LIMIT){finalRow=row;recording=false;reason='Capture limit reached';notify();}
  else if(receivedAt>=nextStatusAt){nextStatusAt=receivedAt+200;notify();}
  return row;
}
function gradingInfo(row,outcome) {
  return outcome && typeof outcome==='object'?{
    type:outcome.type,eventId:outcome.eventId,midi:outcome.midi,wrongPitch:outcome.wrongPitch,
    deltaMs:outcome.deltaMs,earlyAfterMute:outcome.earlyAfterMute,replacedHeld:outcome.replacedHeld,
    writtenBendRange:outcome.writtenBendRange,bendResult:outcome.bendResult,
    acceptedPitch:outcome.acceptedPitch,noteIds:outcome.noteIds?[...outcome.noteIds]:undefined,continuation:outcome.continuation,
    ...(outcome.freshAttack===false || outcome.type==='legato'?{freshAttack:false}:{}),
    complete:outcome.complete,minimumMs:outcome.minimumMs,target:row.targetBefore && row.targetBefore.eventId===outcome.eventId?row.targetBefore:
      targetInfo(outcome.eventId==null?null:AppState.expectedEvents.find(event=>event.id===outcome.eventId)),
    range:outcome.range?structuredClone(outcome.range):undefined,
    correction:outcome.correction?structuredClone(outcome.correction):undefined,
    pitch:outcome.pitch?structuredClone(outcome.pitch):undefined,
    slide:outcome.slide,
    trackingSpike:outcome.trackingSpike?structuredClone(outcome.trackingSpike):undefined,
  }:null;
}
// The input that confirmed a hold can be a release, an unrelated wheel,
// or simply a clock tick. Associate the result with the actual arrival.
// Keep the immediate target and raw input evidence intact.
function captureSlideCredit(outcome) {
  if(!outcome || outcome===lastSlide || outcome.slide?.result!=='reached')return;
  lastSlide=outcome;
  const source=events.findLast(row=>row.accepted && row.handlerDurationMs!=null && row.channel===outcome.channel &&
    row.at===outcome.slide.sourceAt && (row.type==='pitch-bend' && row.bendValue===outcome.pitch.bendValue ||
      row.type==='note-on' && row.grading?.type==='slide-start' && row.midi===outcome.midi));
  if(!source)return;
  const picked=source.type==='note-on';
  source.grading={...gradingInfo(source,outcome),type:picked?'correct':outcome.type,
    freshAttack:picked,confirmedAfterSequence:events.length};
  revision++;
}
export function captureMidiOutcome(row,outcome) {
  if(!row)return;
  row.handlerDurationMs=Math.max(0,performance.now()-startedClock-row.receivedTimeMs);
  captureSlideCredit(outcome);
  row.grading=gradingInfo(row,outcome?.slide?.result==='reached'?null:outcome);
  if(outcome?.type==='pending-rake'){
    const source=events;
    onRakeDecision(outcome,result=>{
      if(source!==events)return;
      row.grading=gradingInfo(row,result);
      row.rakeDecidedAfterSequence=events.length;
      revision++;
    });
  }
  if(outcome?.type==='pending-poly-overlap'){
    const source=events;
    onOverlapDecision(outcome,(result,confirmed,elapsed)=>{
      if(source!==events)return;
      row.grading=gradingInfo(row,result);
      row.polyOverlap={confirmed,elapsedMs:elapsed,decidedAfterSequence:events.length};
      revision++;
    });
  }
  const target=AppState.mode==='wait'?AppState.waitTrainer?.currentEvent:AppState.trainer.currentEvent;
  row.targetAfter=targetInfo(target);
  const ids=new Set(row.targetBefore?.notes.map(n=>n.sourceNoteId)??[]);
  row.feedbackAfter=structuredClone((latestView?.marks??[]).filter(m=>row.grading?.eventId!=null && m.eventId===row.grading.eventId || ids.has(m.sourceNoteId)));
  revision++;
  if(row===finalRow){
    appendSnapshot(reason);
    finalRow=null;
    notify();
  }
}
// Count at listener entry, before normalization, channel selection or
// duplicate suppression. A velocity-zero Note On is a release.
export function countMidiAttack(data){
  if(!recording || !data || (data[0]&0xf0)!==0x90 || !(data[2]>0))return;
  incomingAttacks[data[0]&15]++;
  revision++;
}

// Only summarize on export. The live path never sorts or scans the log.
function inputSummary(){
  const attacks=events.filter(e=>e.type==='note-on');
  const channels=Array.from(incomingAttacks,(received,i)=>({channel:i+1,received,logged:0}));
  for(const a of attacks)channels[a.channel-1].logged++;
  const times=key=>{
    const ms=attacks.map(a=>a[key]).filter(Number.isFinite).sort((a,b)=>a-b);
    return ms.length?{median:ms[Math.ceil(ms.length/2)-1],p95:ms[Math.ceil(ms.length*.95)-1],max:ms.at(-1)}:null;
  };
  return {
    received:incomingAttacks.reduce((sum,count)=>sum+count,0),logged:attacks.length,
    channels:channels.filter(c=>c.received || c.logged),
    filtered:attacks.filter(a=>!a.accepted).length,
    heldDuplicates:attacks.filter(a=>a.grading?.type==='ignored-held-duplicate').length,
    dispatchDelayMs:times('dispatchDelayMs'),handlerToOutcomeMs:times('handlerDurationMs')
  };
}
function reportData(){return {
  format:'guitar-trainer-midi-capture',version:1,startedAt,recording,reason,
  score,initialSettings,inputSummary:inputSummary(),synthClock,events,snapshots,
};}
export function midiCaptureReport(){return structuredClone(reportData());}
// Capture the projections sent to the host; never recompute grading.
export function captureFeedbackView(marks,trainer) {
  if(!recording && !finalRow)return;
  captureSlideCredit(trainer.lastFeedback);
  latestView={marks,trainer,tick:AppState.tickPosition};
}
function snapshotView(){
  if(!latestView)return null;
  const {marks,trainer,tick}=latestView;
  return {target:targetInfo(trainer.currentEvent),tick,mode:AppState.mode,inputMode:AppState.inputMode,
    scoreFileName:AppState.ui.loadedFileName,practiceTrackId:AppState.practiceTrackId,
    visibility:{staff:AppState.ui.showNotationFeedback,tabHighlights:AppState.ui.showTabCircles,tabFrets:AppState.ui.showTabMistakes,polyInference:AppState.ui.inferPolyMistakes},
    results:structuredClone(trainer.results??null),lastFeedback:structuredClone(trainer.lastFeedback??null),
    missedRakes:(trainer.history??[]).filter(r=>r.outcome==='missed-rake').map(r=>({eventId:r.eventId,pass:r.pass})),
    partialChords:(trainer.history??[]).filter(r=>r.outcome==='partial-after-rake'||r.outcome==='partial-before-rake').map(r=>({eventId:r.eventId,pass:r.pass,outcome:r.outcome,confirmed:r.confirmed,unconfirmedMidi:r.unconfirmedMidi})),
    heldSupport:structuredClone((trainer.history??[]).filter(r=>r.supportedHeldNotes?.length)
      .map(r=>({eventId:r.eventId,pass:r.pass,notes:r.supportedHeldNotes,
        ...(r.ringingStroke?{ringingStroke:r.ringingStroke}:{})}))),
    slides:(trainer.history??[]).filter(r=>r.slide).map(r=>({eventId:r.eventId,pass:r.pass,...r.slide})),
    pitchCorrections:structuredClone((trainer.history??[]).filter(r=>r.pitchCorrections?.length)
      .map(r=>({eventId:r.eventId,pass:r.pass,corrections:r.pitchCorrections}))),
    briefErrorDecisions:structuredClone((trainer.history??[]).filter(r=>r.briefErrorDecisions?.length).map(r=>({eventId:r.eventId,pass:r.pass,decisions:r.briefErrorDecisions}))),
    trackingSpikes:structuredClone((trainer.history??[]).filter(r=>r.trackingSpikes?.length)
      .map(r=>({eventId:r.eventId,pass:r.pass,corrections:r.trackingSpikes}))),
    liveWrongNotes:structuredClone(trainer.liveWrongNotes??[]),marks:structuredClone(marks)};
}
export function markMidiSnapshot(label='Screenshot') {
  if(!recording || !appendSnapshot(label))return false;
  notify();return true;
}
function appendSnapshot(label){
  if(snapshots.length>=100)return false;
  snapshots.push({number:snapshots.length+1,label,timeMs:performance.now()-startedClock,afterSequence:events.length,view:snapshotView()});
  revision++;
  return true;
}
export function midiCaptureText() {
  if(textRevision===revision)return cachedText;
  const report=reportData(),summary=report.inputSummary;
  const lines=['Guitar Trainer MIDI and feedback report','Started: '+(startedAt??'No recording'),
    'Score: '+(score?.fileName??''),'Messages: '+events.length+' | Snapshots: '+snapshots.length,
    'Web MIDI attacks received '+summary.received+' | Logged '+summary.logged+' | Filtered by channel '+summary.filtered+' | Held duplicates '+summary.heldDuplicates,
    ...(summary.dispatchDelayMs && summary.handlerToOutcomeMs?[
      'Median attack timing from MIDI timestamp to listener '+summary.dispatchDelayMs.median.toFixed(1)+
        ' ms | From listener to result '+summary.handlerToOutcomeMs.median.toFixed(1)+' ms']:[]),
    ...(synthClock.count?['Synth timing gaps or jumps (50 ms or more) '+synthClock.count+
      ' | Longest gap '+synthClock.maxGapMs.toFixed(1)+' ms | Largest playback shortfall '+synthClock.maxDelayMs.toFixed(1)+' ms']:[]),
    'These counts start at the browser. They cannot measure delays or lost picks before Web MIDI.',
    'Times are milliseconds from recording start. Unknown duration means no matching release was captured.',
    'Short messages can be retained even when they disappear before a visible browser frame.',''];
  if(initialSettings)lines.push('Settings at recording start',...Object.entries(initialSettings).map(([name,value])=>name+' = '+value),'');
  for(const row of events)lines.push('#'+row.sequence+' '+row.timeMs.toFixed(2)+'ms '+row.type+' ch'+row.channel+
    (row.midi==null?'':' '+row.noteName+' (MIDI '+row.midi+') velocity '+row.velocity)+
    (row.stringHint==null?'':' string '+row.stringHint)+(row.durationMs==null?'':' duration '+row.durationMs.toFixed(2)+'ms')+
    ' | '+(row.accepted?'accepted channel':'filtered channel')+' | '+(row.grading?.type??'no grade')+
    ' | target '+(row.targetBefore?.eventId??'none')+' → '+(row.targetAfter?.eventId??'none'));
  // Stringify the read-only evidence directly; cloning the entire recording
  // first doubles peak memory and is unnecessary in this synchronous operation.
  lines.push('','Complete evidence, expected pitches, feedback and screenshot snapshots:',JSON.stringify(report,null,events.length>1000?0:2));
  cachedText=lines.join('\n');textRevision=revision;return cachedText;
}
// A bounded UI summary; full serialization belongs only to explicit export actions.
export function midiCapturePreview(){
  if(!startedAt)return '';
  const lines=['Guitar Trainer MIDI and feedback report — preview',
    'Messages: '+events.length+' | Snapshots: '+snapshots.length,
    'Copy report or Save text report includes the complete evidence.'];
  for(const snapshot of snapshots.slice(-3))lines.push('Snapshot: '+String(snapshot.label).slice(0,80));
  if(events.length>12)lines.push('Showing the last 12 messages only.');
  for(const row of events.slice(-12))lines.push('#'+row.sequence+' '+row.timeMs.toFixed(2)+'ms '+row.type+' ch'+row.channel+
    (row.midi==null?'':' MIDI '+row.midi)+' | '+(row.grading?.type??'no grade'));
  return lines.join('\n');
}
export function initMidiCaptureControls(refreshView=()=>{}){
  const start=document.getElementById('midi-capture-start'),stop=document.getElementById('midi-capture-stop'),
    mark=document.getElementById('midi-capture-mark'),copy=document.getElementById('midi-capture-copy'),
    save=document.getElementById('midi-capture-save'),status=document.getElementById('midi-capture-status'),report=document.getElementById('midi-capture-report');
  const clear=document.getElementById('midi-capture-clear');
  const summary=document.getElementById('midi-capture-summary');
  let previewRevision=-1,manualFull=false;
  const sync=()=>{const s=captureStatus();start.disabled=s.recording;stop.disabled=!s.recording;mark.disabled=!s.recording || snapshots.length>=100;
    copy.disabled=save.disabled=!startedAt;if(clear)clear.disabled=!startedAt;
    if(summary){
      const label=s.recording?'Recording':startedAt?'Report ready':'';
      if(summary.textContent!==label)summary.textContent=label;
    }
    status.textContent=`${s.recording?'Recording':s.reason||'Ready'} • ${s.count} MIDI messages • ${snapshots.length} snapshots`;
    if(!s.recording && previewRevision!==revision && !manualFull){report.value=midiCapturePreview();previewRevision=revision;}};
  listeners.push(sync);
  start.addEventListener('click',()=>{manualFull=false;startMidiCapture();report.value='Recording… stop for a short preview. Copy or save exports the full report.';refreshView();});
  clear?.addEventListener('click',()=>{manualFull=false;clearMidiCapture();});
  report.addEventListener('blur',()=>{if(manualFull){manualFull=false;previewRevision=-1;sync();}});
  stop.addEventListener('click',()=>{refreshView();stopMidiCapture();});
  mark.addEventListener('click',()=>{refreshView();markMidiSnapshot();});
  copy.addEventListener('click',async()=>{refreshView();stopMidiCapture();try{await navigator.clipboard.writeText(midiCaptureText());status.textContent+=' • Copied full report';}
    catch {manualFull=true;report.value=midiCaptureText();report.focus();report.select();status.textContent+=' • Press Ctrl+C to copy the selected report';}});
  save.addEventListener('click',()=>{
    refreshView();stopMidiCapture();
    const url=URL.createObjectURL(new Blob([midiCaptureText()],{type:'text/plain'}));
    const link=document.createElement('a');link.href=url;link.download='guitar-trainer-midi-'+new Date().toISOString().replace(/[:.]/g,'-')+'.txt';
    document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });sync();
}
