import {practiceTargetIndex} from './practice-range.js';
import {midiToNoteName} from './note-utils.js';
export {fretX} from './fretboard-geometry.js';

// Translate grading records into display data. No grading or alphaTab APIs here.
export function noteStatesFromRecords(records=[],summarizeErrors=true,{hex=false}={}) {
  const states={};
  for(const record of records) {
    if(record.skipped)continue;
    for(const slot of record.slots) {
      const completedWithErrors=hex && summarizeErrors && record.wrongNotes?.some(n=>!n.pending && n.wrongPitch &&
        (!hex || !Number.isInteger(n.stringHint) || n.stringHint<1 || n.stringHint>6 || n.stringHint===slot.string)) && record.slots.every(s=>s.hit);
      const status=completedWithErrors ? 'completed-with-errors' : slot.hit ? 'correct' : slot.missed ? 'missed' : null;
      if(status)for(const id of slot.noteIds)states[id]=status;
    }
  }
  return states;
}

// Keep the just-played target visible long enough to read a one-stroke Wait
// result. Realtime can also accept the next target before the cursor gets there.
export function scoreFeedbackWindow(events,trainer,live,tick,measures=[]) {
  const history=trainer.history??[];
  if(!live)return {events,history};
  let index=trainer.currentEventIndex;
  if(events[index]?.id!==trainer.currentEvent?.id || !trainer.currentEvent){
    index=trainer.currentEvent?events.findIndex(event=>event.id===trainer.currentEvent.id):-1;
  }
  if(index<0){
    index=events.findIndex(event=>event.startTick>tick);
    if(index<0)index=events.length;
  }
  // Follow playback visits, including repeats and bars containing only rests.
  const visit=trainer.currentEvent?.playbackMeasureIndex ??
    measures.findLast(measure=>measure.startTick<=tick)?.playbackMeasureIndex;
  const nearby=events.slice(Math.max(0,index-1),index+2)
    .filter(event=>visit==null || event.playbackMeasureIndex==null || event.playbackMeasureIndex>=visit-1);
  const correctEvents=new Set(nearby.map(event=>event.id));
  let start=index;
  while(start>0 && visit!=null){
    const previous=events[start-1].playbackMeasureIndex;
    if(previous!==visit && previous!==visit-1)break;
    start--;
  }
  const visible=start<index-1?events.slice(start,index+2):nearby;
  const ids=new Set(visible.map(event=>event.id));
  for(const note of trainer.liveWrongNotes??[])ids.add(note.eventId);
  return {events:ids.size===visible.length?visible:events.filter(event=>ids.has(event.id)),
    history:history.filter(record=>ids.has(record.eventId)),correctEvents};
}

export function buildNotationMarks(events,currentEvent,noteStates={},correctEvents) {
  const marks=new Map();
  const put=(event,note,state,active=false)=>{
    if(note.sourceNoteId==null)return;
    marks.set(String(note.sourceNoteId),{sourceNoteId:String(note.sourceNoteId),state,active,
      label:`${state} • ${note.isDead?'muted attack':note.noteName||note.midi} • measure ${event.measureNumber} • occurrence ${event.occurrence||1}`});
  };
  for(const event of events)for(const note of event.notes){
    const state=noteStates[note.id];
    if(state==='correct' && correctEvents && !correctEvents.has(event.id))marks.delete(String(note.sourceNoteId));
    else if(state)put(event,note,state);
  }
  // The current occurrence wins over older results on the same written note.
  if(currentEvent)for(const note of currentEvent.notes)put(currentEvent,note,noteStates[note.id]||'expected',true);
  return [...marks.values()];
}

export function notationRectangles(marks,noteLookup,boundsLookup) {
  const rectangles=[];
  if(!boundsLookup?.isFinished)return rectangles;
  for(const mark of marks) {
    const note=noteLookup.get(mark.sourceNoteId);if(!note)continue;
    for(const beat of boundsLookup.findBeats(note.beat)||[])for(const bound of beat.notes||[]) {
      if(String(bound.note.id)!==mark.sourceNoteId)continue;
      const b=bound.noteHeadBounds;
      if(!b || ![b.x,b.y,b.w,b.h].every(Number.isFinite) || b.w<=0 || b.h<=0)continue;
      rectangles.push({...mark,x:b.x-3,y:b.y-3,width:b.w+6,height:b.h+6});
    }
  }
  return rectangles;
}

// An idle preview never becomes a session target or starts MIDI grading.
export function fretboardDisplayEvent({trainer,events=[],tick=0,editing=false}) {
  if(editing)return null;
  if(trainer.currentEvent)return trainer.currentEvent;
  if(trainer.sessionStarted || trainer.sessionCompleted)return null;
  return events[practiceTargetIndex(events,tick)] ?? null;
}

function usableTuning(staff) {
  const tuning=staff?.tuning;
  return !staff?.isPercussion && Array.isArray(tuning) && tuning.length>0 &&
    tuning.every(p=>Number.isInteger(p) && p>=0 && p<=127);
}

function hasPosition(note,stringCount) {
  return !note.isDead && Number.isInteger(note.string) && note.string>=1 && note.string<=stringCount &&
    Number.isInteger(note.fret) && note.fret>=0 && note.fret<=36;
}

// Check the whole part on selection. A rest, a loop or a single missing
// position must not make the suggestion appear and disappear during playback.
export function needsKeyboardOffer(track,timeline,trackId) {
  const id=String(trackId);
  if(!track || !timeline || timeline.similePracticeIssues?.some(issue=>issue.trackId===id))return false;
  const counts=track.staves.map(staff=>usableTuning(staff)?staff.tuning.length:0);
  let pitched=false;
  for(const event of timeline.events) {
    if(event.trackId!==id || event.isRest)continue;
    const staff=track.staves[event.staffIndex];
    if(!staff || staff.isPercussion)continue;
    for(const note of event.notes) {
      if(!note.attack || note.isDead || !Number.isInteger(note.midi) || note.midi<0 || note.midi>127)continue;
      if(hasPosition(note,counts[event.staffIndex]))return false;
      pitched=true;
    }
  }
  return pitched;
}

export function buildFretboardModel({track,currentEvent,contextEvents=[],labelMode='notes',showAlternatePositions=false,noteStates={},activeNotes=[],liveWrongNotes=[],inputMode='single-channel',leftHanded=false,lastFeedback=null,noScore=false}) {
  // Startup display only; never substitute guitar tuning for an unsupported loaded track.
  const staff=track?.staves?.[currentEvent?.staffIndex??0] ??
    (noScore && !track ? {tuning:[64,59,55,50,45,40],capo:0,transpositionPitch:0} : null);
  const tuning=staff?.tuning;
  if(!usableTuning(staff))return {supported:false,message:'Select a tablature track with usable string tuning to show its fretboard.'};
  const stringCount=tuning.length;
  const stringMapped=inputMode==='hex-6ch' && stringCount===6;
  const openPitches=tuning.map(pitch=>pitch+(staff.capo||0)-(staff.transpositionPitch||0));
  const targets=(currentEvent?.notes||[]).filter(n=>hasPosition(n,stringCount))
    // Miss history belongs on the score; an unplayed neck target stays blue.
    .map(note=>({string:note.string,fret:note.fret,midi:note.midi,finger:note.leftHandFinger,state:noteStates[note.id]==='missed'?'expected':noteStates[note.id]||'expected'}))
    .filter((marker,index,all)=>all.findIndex(other=>other.string===marker.string && other.fret===marker.fret)===index);
  const occupied=new Set(targets.map(note=>`${note.string}:${note.fret}`));
  const context=[];
  // Future wins over past at a shared position; current targets win over both.
  for(const event of [...contextEvents].sort((a,b)=>(a.previewState==='future'?-1:1)-(b.previewState==='future'?-1:1))) {
    if(event.staffIndex!==currentEvent?.staffIndex)continue;
    for(const note of event.notes) {
      const key=`${note.string}:${note.fret}`;
      if(!hasPosition(note,stringCount) || occupied.has(key))continue;
      occupied.add(key);context.push({string:note.string,fret:note.fret,midi:note.midi,finger:note.leftHandFinger,state:event.previewState});
    }
  }
  const maxFret=Math.max(24,...targets.map(n=>n.fret),...context.map(n=>n.fret));
  const alternatives=[];
  if(showAlternatePositions)for(const midi of new Set(targets.map(note=>note.midi)))for(let string=1;string<=stringCount;string++) {
    const fret=midi-openPitches[string-1],key=`${string}:${fret}`;
    if(!Number.isInteger(fret) || fret<0 || fret>maxFret || occupied.has(key))continue;
    occupied.add(key);alternatives.push({string,fret,midi,state:'alternative'});
  }
  const played=[];const seen=new Set();
  for(const note of activeNotes) {
    for(let string=1;string<=stringCount;string++) {
      if(stringMapped && note.stringHint!==string)continue;
      const fret=note.midi-openPitches[string-1];
      if(!Number.isInteger(fret)||fret<0||fret>maxFret)continue;
      const key=`${string}:${fret}`;if(seen.has(key))continue;seen.add(key);
      const wrongHeld=liveWrongNotes.some(wrong=>wrong.midi===note.midi && (wrong.channel==null || note.channel==null || wrong.channel===note.channel));
      const state=wrongHeld?'wrong':note.fretboardUngraded?'played':lastFeedback?.midi===note.midi && ['correct','wrong'].includes(lastFeedback.type) ? lastFeedback.type :
        targets.some(target=>target.midi===note.midi && target.state==='correct')?'correct':'played';
      played.push({string,fret,midi:note.midi,state});
    }
  }
  const missingPositions=currentEvent?.isPercussive ? ' Muted strum: any fresh attack; no required fret.' : targets.length<(currentEvent?.notes.length||0) ? ' Some target notes have no supported tab position; see Practice feedback.' : '';
  return {supported:true,stringCount,stringMapped,openPitches,targets,context,alternatives,labelMode,played,maxFret,leftHanded,capo:staff.capo||0,
    message:(stringMapped?'Played positions use configured MIDI string channels; exact-position grading remains off.':inputMode==='hex-6ch'?`Six-channel input does not map this ${stringCount}-string tablature. Played markers show possible pitch positions, not detected strings.`:'Played markers show possible positions; single-channel MIDI does not identify the string.')+missingPositions,
    unmappedPitches:[...new Set(activeNotes.filter(n=>!played.some(p=>p.midi===n.midi)).map(n=>n.midi))]};
}



// Keep actual received pitches separate from the compact completed-tab summary.
// Latest/current occurrence wins on shared written notes; old passes remain review data.
export function buildWrongPitchMarks(events,currentEvent,history=[],liveWrongNotes=[],{showLive=true,showHistory=true}={}) {
  const records=new Map(history.map(record=>[record.eventId,record]));
  const bySource=new Map();
  const put=(event)=>{
    const anchor=event.notes.find(note=>note.sourceNoteId!=null);if(!anchor)return;
    const record=records.get(event.id);
    const notes=event.id===currentEvent?.id && !record?.completed
      ? (showLive?liveWrongNotes.filter(note=>note.eventId===event.id):[])
      : (showHistory && record?.completed?record.wrongNotes:[]);
    const pitches=[...new Set(notes.map(note=>note.midi))];
    bySource.set(String(anchor.sourceNoteId),pitches.length?{kind:'wrong-pitches',sourceNoteId:String(anchor.sourceNoteId),
      eventId:event.id,retained:Boolean(record?.completed),pitches,
      label:`${record?.completed?'Errors':'Heard'}: ${pitches.map(midi=>`${midiToNoteName(midi)} (${midi})`).join(', ')}`} : null);
  };
  for(const event of events)if(records.get(event.id)?.completed)put(event);
  if(currentEvent)put(currentEvent);
  return [...bySource.values()].filter(Boolean);
}

export function standardBeatForNote(note,boundsLookup,profile=0) {
  const staff=note.beat?.voice?.bar?.staff;if(!staff)return null;
  if(![0,1,2].includes(profile))return null;
  if(profile===0 && (!staff.showStandardNotation || staff.showSlashNotation || staff.showNumberedNotation))return null;
  const candidates=(boundsLookup?.findBeats(note.beat)||[]).filter(beat=>beat.notes?.some(bound=>String(bound.note.id)===String(note.id)))
    .sort((a,b)=>(a.barBounds?.visualBounds?.y??Infinity)-(b.barBounds?.visualBounds?.y??Infinity));
  const expectedCount=profile===2?1:profile===1?2:1+Number(Boolean(staff.showTablature));
  if(candidates.length!==expectedCount || candidates.some(beat=>!Number.isFinite(beat.barBounds?.visualBounds?.y)))return null;
  return candidates[0]??null;
}
