import {xmlBeatStrips} from './pdf-xml-beats.js';
import {printedBoxForVisit} from './pdf-box-review.js';
import {guitarNotePosition, locateBeatStrips} from './pdf-beat-placement.js';

// Use every selected part, including visits outside a practice loop.
// The reader handles printed ties separately from graded attacks.
export function guitarBeatRows(timeline, track, mapping, paired=false) {
  const rows=new Map();
  if (!timeline || track==null) return rows;
  const selected=new Set(String(track).split(','));
  const visits=timeline.measures.map(()=>new Map());
  for (const event of timeline.events) {
    if (!selected.has(event.trackId) || event.isRest || event.grace) continue;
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
    const attacks=Array.from(beats,([start,{pitches,end}])=>{
      const sorted=[...pitches].sort((a,b)=>a-b);
      if (selected.size>1) return {start,end,pitches:sorted};
      return {start,end,notes:sorted.map(guitarNotePosition),...(paired && {pitches:sorted})};
    }).sort((a,b)=>a.start-b.start);
    if (rows.has(number) && JSON.stringify(rows.get(number))!==JSON.stringify(attacks)) rows.set(number,null);
    else rows.set(number,attacks);
  }
  return rows;
}

export function printedBeatPositions(page, box, attacks, glyphs, bar) {
  // Never project several parts onto one presumed guitar staff. Without
  // verified print coordinates keep the horizontal timing guide instead.
  const columns=attacks[0]?.pitches ? attacks.map(a=>({...a,pitches:new Set(a.pitches)})) : attacks;
  const strips=xmlBeatStrips(box,glyphs,columns,bar,page) ??
    (attacks[0]?.notes && bar?.staffCount!==3 ? locateBeatStrips(page,box,attacks) : null);
  return strips ? new Map(attacks.map(({start},i)=>[start,strips[i]])) : null;
}
