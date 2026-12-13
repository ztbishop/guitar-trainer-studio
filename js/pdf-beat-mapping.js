import {xmlBeatStrips} from './pdf-xml-beats.js';
import {printedBoxForVisit} from './pdf-box-review.js';
import {guitarNotePosition, locateBeatStrips} from './pdf-beat-placement.js';

// Use the whole selected track, including visits outside a practice loop.
// The reader handles printed ties separately from graded attacks.
export function guitarBeatRows(timeline, track, mapping) {
  const rows=new Map();
  if (!timeline || track==null) return rows;
  const visits=timeline.measures.map(()=>new Map());
  for (const event of timeline.events) {
    if (event.trackId!==String(track) || event.isRest || event.grace) continue;
    const index=event.playbackMeasureIndex, beats=visits[index];
    if (!beats) continue;
    const {startTick,endTick}=timeline.measures[index];
    const start=(event.startTick-startTick)/(endTick-startTick);
    if (event.donorSourceBeatId || !(start>=0 && start<1)) {
      visits[index]=null;
      continue;
    }
    for (const note of event.notes) {
      if (!note.attack || note.playbackOnly) continue;
      if (!beats.has(start)) beats.set(start,{pitches:new Set(),end:1});
      const group=beats.get(start);
      // A short chord may end well before the next onset.
      if (event.endTick>event.startTick) group.end=Math.min(group.end,(event.endTick-startTick)/(endTick-startTick));
      if (!note.isDead) group.pitches.add(note.midi);
    }
  }
  // Expanded repeats can share a box only if they agree on pitches and rhythm.
  for (const visit of timeline.measures) {
    const number=printedBoxForVisit(visit,mapping);
    if (number==null || rows.get(number)===null) continue;
    const beats=visits[visit.playbackMeasureIndex];
    // XML plus a verified printed head can anchor even a single chord.
    // The raster-only matcher still requires at least two attacks.
    if (!beats?.size || beats.size>64) {
      rows.set(number,null);
      continue;
    }
    const attacks=Array.from(beats,([start,{pitches,end}])=>({
      start, end, notes:[...pitches].sort((a,b)=>a-b).map(guitarNotePosition)
    })).sort((a,b)=>a.start-b.start);
    if (rows.has(number) && JSON.stringify(rows.get(number))!==JSON.stringify(attacks)) rows.set(number,null);
    else rows.set(number,attacks);
  }
  return rows;
}

export function printedBeatPositions(page, box, attacks, glyphs, bar) {
  const strips=xmlBeatStrips(box,glyphs,attacks,bar,page) ?? locateBeatStrips(page,box,attacks);
  return strips ? new Map(attacks.map(({start},i)=>[start,strips[i]])) : null;
}
