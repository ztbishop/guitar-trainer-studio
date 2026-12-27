import {identicalChord,plainChord,STRUM_SPAN_MS,MUTE_SEPARATION_MS} from './wait-chord-gesture.js';

const inRange=ms=>ms>=100 && ms<=400;
const inTime=(ms,period)=>inRange(ms) && Math.abs(ms-period)<=period*0.3;

// Keep feedback serializable. The capture and fretboard need each original
// attack's final grading even when the decision comes on the next clock tick.
const listeners=new WeakMap();
export function queueRakeInput(watch,note,eventId){
  const feedback={type:'pending-rake',eventId,complete:false};
  const callbacks=[];
  listeners.set(feedback,callbacks);
  watch.queue.push({note,callbacks});
  return feedback;
}
export function onRakeDecision(feedback,listener){
  listeners.get(feedback)?.push(listener);
}

// Only arm at the X in an evenly spaced chord, chord, X, same chord.
// Estimate the player's spacing from their attacks, never the playback clock.
export function watchRake(session,index){
  const {events,records,hex}=session;
  const x=events[index];
  if(!x?.isPercussive || x.mixedTracks || index<2 || !events[index+1] || session.slides.enabled)return null;
  const sequence=events.slice(index-2,index+2),step=x.startTick-events[index-1].startTick;
  if(step<=0 || sequence.some((e,i)=>i && (e.practiceBreakBefore ||
      e.startTick-sequence[i-1].startTick!==step || sequence[i-1].endTick!==e.startTick)))return null;
  const prior=records[index-1],slots=prior.slots;
  if(slots.length<4 || slots.length>6 || x.notes.length<2 ||
      ![index-2,index-1,index+1].every(i=>plainChord(events[i]) && identicalChord(slots,records[i].slots,hex)))return null;
  if(hex && new Set(slots.map(s=>s.string)).size!==slots.length)return null;
  for(const r of [records[index-2],prior]){
    if(!r.burst || r.skipped || r.retries || r.wrongNotes.length || !r.slots.every(s=>s.hit) ||
        r.burst.lastAt-r.burst.at>STRUM_SPAN_MS)return null;
  }
  const period=prior.burst.at-records[index-2].burst.at;
  if(!inRange(period))return null;
  return {slots,period,previous:prior.burst.at,last:prior.burst.lastAt,released:new Set()};
}

// Observe actual held keys before noteOff removes them. A stop alone never
// spends a gate. Any intervening attack breaks the release cluster.
export function observeRake(watch,session,note,at){
  if(note.type==='note-on'){
    const ready=watch.released.size===watch.slots.length && inRange(at-watch.end) &&
      inTime(at-watch.start,watch.period);
    watch.released.clear();
    watch.last=at;
    if(ready){
      watch.queue=[];
      watch.deadline=at+MUTE_SEPARATION_MS;
    }
    return;
  }
  if(note.type!=='note-off' || !inRange(at-watch.last))return;
  const held=session.held.get(note.channel+':'+note.midi);
  if(!held || (held.rawMidi??held.midi)!==note.midi)return;
  const slot=watch.slots.find(s=>s.midi===note.midi && (!session.hex || s.string===note.stringHint) &&
    (s.heldRefresh?.channel??s.channel)===note.channel && (s.heldRefresh?.at??s.originAt??s.hitAt)===held.at);
  if(!slot)return;
  if(!watch.released.size)watch.start=at;
  if(!inTime(watch.start-watch.previous,watch.period) || at<watch.start || at-watch.start>65)return;
  watch.released.add(slot);
  watch.end=at;
}

// A late real rake can also start after a quiet gap. Require a complete
// reattack within one strum, still sounding at the mute separation limit.
// A second release of a supposed stopped pitch is ambiguous too.
export function fullReturn(watch,session){
  const span=session.chordMode==='together'?Math.min(STRUM_SPAN_MS,session.chordWindowMs):STRUM_SPAN_MS;
  const first=watch.queue[0].note.at;
  return watch.slots.every(s=>watch.queue.some(({note:n})=>n.type==='note-on' && !n.rapidRepeat &&
    n.midi===s.midi && (!session.hex || n.stringHint===s.string) && n.at>=first && n.at-first<=span));
}
