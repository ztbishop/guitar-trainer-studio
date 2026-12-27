import {TimingDefaults} from './practice-timing.js';
import {plainChord,STRUM_SPAN_MS} from './wait-chord-gesture.js';

// This is a score-based estimate, never a physical string assignment. Require
// unambiguous six-string TAB, a compact shape and one plausible unused string.
function candidateString(event,staff,pitch,scope){
  if(!plainChord(event) || event.stringCount!==6 || event.notes.length<4 || event.notes.length>5 ||
      event.mutedStrings?.length ||
      staff?.isPercussion || !Array.isArray(staff?.tuning) || staff.tuning.length!==6 ||
      !staff.tuning.every(Number.isInteger) || !Number.isInteger(pitch))return;
  const capo=staff.capo??0,transpose=staff.transpositionPitch??0;
  if(!Number.isInteger(capo) || !Number.isInteger(transpose))return;
  const open=staff.tuning.map(m=>m+capo-transpose);
  const strings=new Set();
  let low=Infinity,high=0;
  for(const n of event.notes){
    if(n.isDead || !Number.isInteger(n.string) || n.string<1 || n.string>6 || strings.has(n.string) ||
        !Number.isInteger(n.fret) || n.fret<0 || n.fret>36 || n.midi!==open[n.string-1]+n.fret ||
        Math.abs(pitch-n.midi)<=1)return;
    strings.add(n.string);
    if(n.fret){low=Math.min(low,n.fret);high=Math.max(high,n.fret);}
  }
  if(!high || high-low>3)return;
  let possible;
  for(let string=1;string<=6;string++){
    if(strings.has(string))continue;
    const fret=pitch-open[string-1];
    if(fret!==0 && (fret<low-1 || fret>high+1 || fret>36))continue;
    if(possible)return;
    possible=string;
  }
  if(scope==='all' || scope==='internal' && possible>Math.min(...strings) && possible<Math.max(...strings))
    return possible;
}

export function trackPolyExtra(session,index,entry){
  if(session.hex || !session.groupChordStrums || session.extraStringTolerance==='off' ||
      !entry?.wrongPitch || !Number.isFinite(entry.at))return;
  const event=session.events[index],record=session.records[index];
  const string=candidateString(event,session.rangeStaves?.[event.staffIndex??0],entry.midi,session.extraStringTolerance);
  if(!string || record.polyExtras?.has(string))return;
  const key=session.held.get(session.releaseKey(entry));
  if(!key || key.at!==entry.at)return;
  (record.polyCandidates??=new Map()).set(entry,{string,brief:false});
  session.polyReleases.set(key,{record,entry});
}

function supported(record,at){
  return record.slots.filter(s=>s.hit && s.evidence==='attack' &&
    Math.abs(s.hitAt-at)<=TimingDefaults.chordGroupingMs).length>=2;
}

function remember(record,string,midi,at){
  (record.polyExtras??=new Set()).add(string);
  (record.polyExtraDecisions??=[]).push({midi,at,estimatedString:string});
}

// Wait advances immediately on a complete chord. An outer string can arrive
// just afterwards. Never steal a required pitch from the next target.
export function polyBrushTail(session,index,note,at){
  const prior=session.records[index-1],event=session.events[index-1];
  if(session.hex || !session.groupChordStrums || session.extraStringTolerance==='off' ||
      session.events[index].practiceBreakBefore || session.events[index].mixedTracks ||
      at-session.tail.at>STRUM_SPAN_MS || session.records[index].slots.some(s=>s.hit ||
        Math.abs(s.midi-note.midi)<=1 || s.bendRange) || !supported(prior,at))return false;
  const string=candidateString(event,session.rangeStaves?.[event.staffIndex??0],note.midi,session.extraStringTolerance);
  if(!string || prior.polyExtras?.has(string))return false;
  remember(prior,string,note.midi,at);
  return true;
}

// Resolve on actual input and existing grading deadlines. A brush can remove
// one penalty per unused string but cannot supply any missing chord pitch.
export function checkPolyExtras(session,record,at,confirming){
  if(!record.polyCandidates?.size)return false;
  const missing=record.slots.filter(s=>!s.hit).length;
  let changed=false;
  for(const [entry,{string,brief}] of record.polyCandidates){
    if(entry.pending && entry!==confirming)continue;
    // A later retry must not rescue noise from a previous stroke. Allow the
    // normal collection window and the last string of the original strum.
    if(record.polyExtras?.has(string) || (!confirming && at-entry.at>session.chordWindowMs+STRUM_SPAN_MS)){
      record.polyCandidates.delete(entry);
      continue;
    }
    if(missing>(brief?1:0) || !supported(record,entry.at))continue;
    session.removeWrong(record,entry);
    remember(record,string,entry.midi,entry.at);
    if(record.burst)record.burst.wrong=record.wrongNotes.some(n=>n.at>=record.burst.at);
    if(session.lastFeedback?.eventId===record.eventId && session.lastFeedback.at===entry.at &&
        session.lastFeedback.midi===entry.midi)
      session.lastFeedback={type:'ignored-poly-extra',eventId:record.eventId,midi:entry.midi,at:entry.at,complete:false};
    changed=true;
  }
  return changed;
}

export function releasePolyExtra(session,note){
  const key=session.held.get(session.releaseKey(note)),candidate=session.polyReleases.get(key);
  if(!candidate)return false;
  session.polyReleases.delete(key);
  const {record,entry}=candidate;
  const brush=record.polyCandidates?.get(entry);
  if(!brush || note.at<entry.at || note.at-entry.at>STRUM_SPAN_MS)return false;
  brush.brief=true;
  return checkPolyExtras(session,record,note.at);
}
