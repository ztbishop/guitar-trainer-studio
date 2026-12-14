// Score-display selection. Playback occurrences, not written bar numbers,
// distinguish repeats. No session, MIDI, storage or native API mutations.
// A timeline owns a fixed event array. Keep one read-only selection per array
// and allow discarded scores to be collected even if the fretboard is hidden.
const selections=new WeakMap();
export function fretboardBeats(timeline, trackId, range=null) {
  const events=timeline?.events;
  if(!events)return [];
  const cached=selections.get(events),track=String(trackId);
  if(cached && cached.track===track && cached.start===range?.startTick && cached.end===range?.endTick)
    return cached.beats;
  const selected=new Set(track.split(','));
  const beats=events.filter(event=>selected.has(event.trackId) &&
    (!range || event.startTick>=range.startTick-1 && event.startTick<range.endTick));
  selections.set(events,{track,start:range?.startTick,end:range?.endTick,beats});
  return beats;
}

// buildPlaybackTimeline sorts all voices by startTick. Filtering preserves that
// order, so find the first onset at (or strictly after) a boundary directly.
function beatBoundary(beats,tick,strict=false) {
  let low=0,high=beats.length;
  while(low<high) {
    const mid=(low+high)>>>1;
    const start=beats[mid].startTick;
    if(start<tick || (strict && start===tick))low=mid+1;
    else high=mid;
  }
  return low;
}

export function fretboardStepTick(beats,tick,direction) {
  if(!Number.isFinite(tick))return null;
  const index=direction<0 ? beatBoundary(beats,tick-2)-1 : beatBoundary(beats,tick+2,true);
  return beats[index]?.startTick??null;
}

export function fretboardContext(beats,currentEvent,mode='beat',{loop=false}={}) {
  if(!currentEvent || (mode!=='bar' && mode!=='next'))return [];
  const tick=currentEvent.startTick;
  const context=[];
  if(mode==='bar') {
    for(const event of beats) {
      if(event.playbackMeasureIndex!==currentEvent.playbackMeasureIndex || event.startTick===tick)continue;
      context.push({...event,previewState:event.startTick<tick?'past':'future'});
    }
    if(context.some(event=>event.previewState==='future'))return context;
  }
  // Preview all simultaneous voices of the next beat, including a loop return.
  let index=beatBoundary(beats,tick+1,true);
  if(loop && index===beats.length)index=0;
  const next=beats[index];
  if(next && next.startTick!==tick) {
    while(index<beats.length && beats[index].startTick===next.startTick)
      context.push({...beats[index++],previewState:'future'});
  }
  return context;
}

export function fretboardLabel(marker,mode='notes') {
  if(mode==='none')return '';
  if(mode==='frets')return String(marker.fret);
  if(mode==='fingers')return marker.finger===0?'T':[1,2,3,4].includes(marker.finger)?String(marker.finger):'';
  return null; // Renderer supplies the existing pitch-class spelling.
}
