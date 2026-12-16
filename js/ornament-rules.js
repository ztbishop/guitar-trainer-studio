// Optional pitches are checked only after required targets get first priority.
// A played neighbor permits one return to a previously struck principal. It
// never earns credit for the principal or supplies held-note evidence.
function trill(event,record,midi,inTime) {
  for (const note of event.notes) {
    if (note.trillMidi==null || (midi!==note.trillMidi && midi!==note.midi)) continue;
    const slot=record.slots.find(s=>s.noteIds.includes(note.id));
    if (!slot || !inTime(note,slot)) continue;
    if (midi===note.trillMidi) {
      if (slot.hit) slot.trillReturn=true;
      return true;
    }
    if (slot.hit && slot.trillReturn) {
      delete slot.trillReturn;
      return true;
    }
  }
  return false;
}

// Wait advances immediately after the principal. Only its immediate successor
// can accept the tail, and starting that next chord ends the allowance.
export function waitOrnament(events,records,index,midi,at,fromTick,chordWindowMs) {
  const event=events[index],record=records[index];
  // Wait has no running score clock. Allow the incoming gap until the
  // first hit, plus any grace group beginning with the current chord.
  if (event.optionalAttacks?.some(a=>a.midi===midi && (a.startTick===event.startTick ||
      a.graceGroupStartTick===event.startTick ||
      (a.startTick>=fromTick && a.startTick<event.startTick && !record.slots.some(s=>s.hit))))) return event;
  if (event.gracePitches?.includes(midi)) return event;
  // An on-beat grace can coincide with a different voice's required attack
  // just before the decorated note. The other voice stays required.
  const next=events[index+1];
  if (next?.graceStartTick===event.startTick && !next?.practiceBreakBefore &&
      next?.gracePitches?.includes(midi)) return next;
  const active=i=>trill(events[i],records[i],midi,(note,slot)=>{
    if (!slot.hit) return i===index;
    const elapsed=at-slot.hitAt;
    return elapsed>=0 && elapsed<Math.min(1000,note.endTimeMs-events[i].startTimeMs);
  });
  if (active(index)) return event;
  const prior=events[index-1];
  if (prior && !event.practiceBreakBefore && !records[index-1].skipped && !record.slots.some(s=>s.hit)) {
    // Wait advances immediately. Allow a hidden chord member arriving just
    // after the last required string, without excusing it at a later gate.
    if (prior.optionalAttacks?.some(a=>a.startTick===prior.startTick && a.midi===midi) &&
        records[index-1].slots.some(s=>s.hit && at>=s.hitAt && at-s.hitAt<=chordWindowMs)) return prior;
    if (active(index-1)) return prior;
  }
  return null;
}

// Realtime follows score time (or its recording projection), including trills
// held in one voice across other attacks. A seek skips the earlier ornament.
export function realtimeOrnament(records,midi,time,early,late,fromMs) {
  for (const record of records) {
    const e=record.event;
    if (time<e.practiceSectionStartMs || time>=e.practiceSectionEndMs) continue;
    // A trailing grace may outlive its adjacent target or have no duration.
    // Check its own onset after a seek and keep the short late limit in both cases.
    if (e.optionalAttacks?.some(a=>a.midi===midi && a.startTimeMs>=fromMs &&
        time>=a.startTimeMs-early && time<a.startTimeMs+late &&
        (a.endTimeMs<=a.startTimeMs || time<a.endTimeMs))) return e;
    if (record.skipped) continue;
    if (e.gracePitches?.includes(midi) && time>=Math.min(e.startTimeMs-early,e.graceStartTimeMs) &&
        time<Math.min(e.startTimeMs+early,e.targetEndTimeMs)) return e;
    if (time>=e.startTimeMs-early && trill(e,record,midi,note=>time<note.endTimeMs)) return e;
  }
  return null;
}
