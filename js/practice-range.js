// Range selection uses playback occurrences, so repeats/alternate endings are explicit.
export function resolvePracticeRange(timeline, startIndex, endIndex) {
  const measures = timeline?.measures || [];
  if (!Number.isInteger(startIndex) || !Number.isInteger(endIndex) || startIndex < 0 ||
      endIndex < startIndex || endIndex >= measures.length) return null;
  const startTick = measures[startIndex].startTick;
  const endTick = measures[endIndex].endTick;
  return Number.isFinite(startTick) && endTick > startTick ? {startTick, endTick} : null;
}

// Native recording seeks can settle a couple of ticks beyond a written onset.
// Sync preview suspends the loop without discarding its saved endpoints.
export function activeLoopLabel({practiceLoop:loop,media}) {
  return loop.enabled && !media.editing && !media.returning
    ? `${loop.startIndex+1}–${loop.endIndex+1}` : '';
}

export const SEEK_TOLERANCE_TICKS=2;
export function practiceTargetIndex(events,tick) {
  const first=events.findIndex(event=>event.startTick>=tick-SEEK_TOLERANCE_TICKS);
  if(first<0)return -1;
  let selected=first;
  for(let i=first+1;i<events.length && events[i].startTick<=tick;i++){
    if(events[i].startTick>events[selected].startTick)selected=i;
  }
  return selected;
}

export function eventsInRange(events, range) {
  if (!range) return events;
  // Attack ownership is determined by onset, not by a sustain crossing a boundary.
  return events.filter(event => event.startTick >= range.startTick && event.startTick < range.endTick);
}

export function normalizePlaybackSpeed(percent) {
  const value = Number(percent);
  return Number.isFinite(value) && value >= 25 && value <= 200 ? value / 100 : null;
}

export function measureOccurrenceLabel(measure) {
  return `Measure ${measure.measureNumber} • occurrence ${measure.occurrence} (step ${measure.playbackMeasureIndex + 1})`;
}
