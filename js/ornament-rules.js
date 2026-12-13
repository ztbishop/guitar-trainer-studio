// Only explicit written ornaments can excuse an otherwise unmatched attack.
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
export function waitOrnament(events,records,index,midi,at) {
  const event=events[index],record=records[index];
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
  if (prior && !event.practiceBreakBefore && !records[index-1].skipped &&
      !record.slots.some(s=>s.hit) && active(index-1)) return prior;
  return null;
}

// Realtime follows score time (or its recording projection), including trills
// held in one voice across other attacks. A seek skips the earlier ornament.
export function realtimeOrnament(records,midi,time,early) {
  for (const record of records) {
    if (record.skipped) continue;
    const e=record.event;
    if (time<e.practiceSectionStartMs || time>=e.practiceSectionEndMs) continue;
    if (e.gracePitches?.includes(midi) && time>=Math.min(e.startTimeMs-early,e.graceStartTimeMs) &&
        time<Math.min(e.startTimeMs+early,e.targetEndTimeMs)) return e;
    if (time>=e.startTimeMs-early && trill(e,record,midi,note=>time<note.endTimeMs)) return e;
  }
  return null;
}
