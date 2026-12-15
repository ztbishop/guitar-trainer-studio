import {fillTabGaps,playedTabPositions} from './pdf-tab-beats.js';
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
  // Grace notes can delay just one voice of a printed chord. Record their
  // leading edge without introducing a stop for the grace notes themselves.
  const graceStarts=new Map();
  if (selected.size===1) for (const e of timeline.events) {
    if (e.grace && selected.has(e.trackId)) {
      graceStarts.set(e.endTick,graceStarts.get(e.startTick) ?? e.startTick);
    }
  }
  for (const event of timeline.events) {
    if (!selected.has(event.trackId) || event.isRest || event.grace) continue;
    const index=event.playbackMeasureIndex, beats=visits[index];
    if (!beats) continue;
    const {startTick,endTick}=timeline.measures[index];
    const start=(event.startTick-startTick)/(endTick-startTick);
    if (event.donorSourceBeatId || !(start>=0 && start<=1)) {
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
      const row={start,end,notes:sorted.map(guitarNotePosition)};
      if (paired) row.pitches=sorted;
      else if (timeline.ticksPerQuarter>0) {
        const length=visit.endTick-visit.startTick;
        row.span=length/timeline.ticksPerQuarter;
        row.played=sorted;
        const grace=graceStarts.get(Math.round(visit.startTick+start*length));
        if (grace>=visit.startTick) row.grace=(grace-visit.startTick)/length;
      }
      return row;
    }).sort((a,b)=>a.start-b.start);
    if (rows.has(number) && JSON.stringify(rows.get(number))!==JSON.stringify(attacks)) rows.set(number,null);
    else rows.set(number,attacks);
  }
  return rows;
}

// Match a delayed principal to its written onset only when every pitch of
// every chord agrees. The original attack times remain the output keys.
function writtenGroups(columns,bar) {
  const groups=bar.points.map(({start})=>({start,pitches:new Set()})), indices=[];
  for (const a of columns) {
    const start=(a.grace ?? a.start)*(a.span ?? bar.duration)/bar.duration;
    const i=groups.findIndex(g=>Math.abs(g.start-start)<.001);
    if (i<0 || i<indices.at(-1) || (i===indices.at(-1) && a.grace==null)) return null;
    indices.push(i);
    for (const pitch of a.pitches) groups[i].pitches.add(pitch);
  }
  for (const [i,g] of groups.entries()) {
    const expected=new Set(bar.points[i].notes.map(n=>n.sounding));
    if (expected.size!==g.pitches.size || ![...expected].every(p=>g.pitches.has(p))) return null;
  }
  return {groups,indices};
}

function tabNotationStrips(page,box,columns,glyphs,bar) {
  // Use only the five-line drawing for the notehead search. The fret
  // numbers have their own geometry and can corroborate gaps afterward.
  const points=bar.points.map(p=>{
    const notes=p.notes.filter(n=>n.staff===0);
    return {...p,notes,x:Math.min(...notes.map(n=>n.x))};
  });
  const written=writtenGroups(columns,bar);
  const overrun=columns.at(-1).start===1;
  if (overrun) {
    // An overfull printed measure can place its last attack on the next
    // downbeat. Use the full shape for alignment, leave that tick unmarked.
    if (!written || columns.length!==points.length) return null;
    const adjusted=columns.map((a,i)=>({...a,start:points[i].start}));
    const result=locateBeatStrips(page,box,adjusted);
    if (result) result[result.length-1]=null;
    return result;
  }
  const source={...bar,points};
  const direct=xmlBeatStrips(box,glyphs,columns,source,page);
  let strips=direct?.map(s=>s?.estimated ? null : s) ?? null;
  if (strips?.every(Boolean)) return strips;
  if (written) {
    const aligned=xmlBeatStrips(box,glyphs,written.groups,source,page);
    if (aligned) strips=written.indices.map((index,i)=>
      strips?.[i] ?? (aligned[index]?.estimated ? null : aligned[index]));
  }
  if (strips?.every(Boolean)) return strips;
  const candidates=columns.map((a,i)=>{
    const point=points[written?.indices[i]] ?? points.find(p=>Math.abs(p.start-a.start)<.001);
    // Two voices can print the same pitch on opposite sides of a stem.
    const unison=point?.notes.some(n=>point.notes.some(m=>n.sounding===m.sounding &&
      Math.abs(n.x-m.x)>10 && Math.abs(n.x-m.x)<18));
    return {...a,unison,verifiedChord:!!written && columns.length===1};
  });
  const raster=locateBeatStrips(page,box,candidates);
  if (!raster) return strips;
  const center=s=>(s.start+s.end)/2;
  if (strips?.some((s,i)=>s && Math.abs(center(s)-center(raster[i]))*box.w>=.005)) return strips;
  return raster.map((s,i)=>strips?.[i] ?? s);
}

export function printedBeatPositions(page, box, attacks, glyphs, bar) {
  const performed=attacks;
  // An all-X strum has no pitched heads to search for. Preserve the original
  // onsets of its neighbours. Only a separate complete TAB match can then
  // locate the X itself. Mixed chords already contain just sounding pitches.
  if (attacks.some(a=>a.notes?.length===0)) {
    attacks=attacks.filter(a=>a.notes?.length!==0);
    if (!attacks.length) return null;
  }
  // Never project several parts onto one presumed guitar staff. Without
  // verified print coordinates keep the horizontal timing guide instead.
  const tab=bar?.tab && page && attacks[0]?.played;
  if (!tab && attacks.at(-1)?.start===1) return null;
  const columns=tab || attacks[0]?.pitches
    ? attacks.map(a=>({...a,pitches:new Set(a.pitches ?? a.played)})) : attacks;
  const strips=tab ? tabNotationStrips(page,box,columns,glyphs,bar)
    : xmlBeatStrips(box,glyphs,columns,bar,page) ??
      (attacks[0]?.notes && bar?.staffCount!==3 ? locateBeatStrips(page,box,attacks) : null);
  const filled=tab ? fillTabGaps(page,box,glyphs,bar,columns,strips) : strips;
  const matches=filled ? new Map(attacks.map(({start},i)=>[start,filled[i]])) : null;
  if (!bar && performed.at(-1)?.start<1 && matches?.size!==performed.length)
    return playedTabPositions(page,box,glyphs,performed,matches) ?? matches;
  return matches;
}
