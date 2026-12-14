import {getPracticeEvents} from './score-playback.js';
import {printedBoxForVisit} from './pdf-box-review.js';
import {timeKey} from './pdf-audiveris.js';

// One written column per chord. Keep the performed clock (swing, repeats, Wait)
// separate from the MusicXML onset used for matching.
function columns(entries, span, whole, native=false) {
  const attacks=[], byTick=new Map();
  for (const {offset,notes,tick} of entries.sort((a,b)=>a.offset-b.offset)) {
    if (!notes.length || !(offset>=0 && offset<span)) continue;
    const key=timeKey(offset/span);
    if (attacks.at(-1)?.key!==key) attacks.push({key,t:offset/whole,notes:[],pitches:new Set()});
    const group=attacks.at(-1);
    group.notes.push(...notes);
    for (const n of notes) group.pitches.add(native ? n.nativeMidi ?? n.midi : n.midi);
    if (tick!=null) byTick.set(tick,attacks.length-1);
  }
  const signature=attacks.map(a=>a.key+'='+[...a.pitches].sort((a,b)=>a-b).join(',')).join('|');
  return {attacks,signature,byTick};
}

export function buildPdfIndex(timeline, trackId, written, mapping) {
  const whole=4*timeline.ticksPerQuarter;
  const buckets=timeline.measures.map(()=>[]);
  // Include every selected part even while a short loop is selected.
  for (const e of getPracticeEvents(timeline,trackId)) {
    const visit=timeline.measures[e.playbackMeasureIndex];
    if (!visit || e.isPercussive) continue;
    const notes=e.notes.filter(n=>!written.beats.get(n.sourceBeatId)?.grace);
    const offset=written.beats.get(notes[0]?.sourceBeatId)?.offset;
    buckets[e.playbackMeasureIndex].push({tick:e.startTick,notes,
      offset:!e.donorSourceBeatId && Number.isFinite(offset) ? offset : e.startTick-visit.startTick});
  }
  // Older PDF anchors included playback-only attacks. Reconstruct that exact
  // signature for affected bars without adding any stops to the active index.
  const selected=new Set(String(trackId).split(','));
  const hidden=new Map();
  for (const e of timeline.events) {
    if (!selected.has(e.trackId)) continue;
    const notes=e.notes.filter(n=>(n.playbackOnly && n.attack || n.recoveredTie) && !n.isDead && !written.beats.get(n.sourceBeatId)?.grace);
    if (!notes.length) continue;
    const i=e.playbackMeasureIndex, offset=written.beats.get(notes[0].sourceBeatId)?.offset;
    if (!hidden.has(i)) hidden.set(i,[]);
    hidden.get(i).push({notes,offset:!e.donorSourceBeatId && Number.isFinite(offset) ? offset : e.startTick-timeline.measures[i].startTick});
  }
  const score=Array(written.bars.length), sources=new Map();
  const visits=timeline.measures.map((v,i)=>{
    const bar=columns(buckets[i],v.endTick-v.startTick,whole);
    // Before TAB reconciliation a second native pitch could appear in a
    // saved signature. Verify that exact chord sequence on this same visit.
    if (buckets[i].some(b=>b.notes.some(n=>n.nativeMidi!=null)))
      bar.nativeSignature=columns([...buckets[i]],v.endTick-v.startTick,whole,true).signature;
    if (hidden.has(i)) bar.legacySignature=columns([...buckets[i],...hidden.get(i)],v.endTick-v.startTick,whole,true).signature;
    score[v.measureNumber-1]??=bar;
    const number=printedBoxForVisit(v,mapping);
    if (number!=null) {
      const previous=sources.get(number);
      // Several expanded MIDI bars may share a box only when all attacks agree.
      if (!previous) sources.set(number,{source:v.measureNumber,signature:bar.signature});
      else if (previous.signature!==bar.signature) previous.source=null;
    }
    return bar;
  });
  written.bars.forEach((beats,i)=>{
    if (score[i]) return;
    const span=Math.max(0,...beats.map(b=>b.offset+b.duration));
    score[i]={...columns(beats.filter(b=>!b.grace),span,whole),skipped:true};
  });
  function sourceFor(number) {
    if (sources.has(number)) return sources.get(number).source;
    return !mapping && score[number-1]?.skipped ? number : null;
  }
  return {score,sourceFor,visits,name:written.name};
}

// Keep any actual mark, including one the user placed in an earlier version.
// A failed match by itself is never evidence that an attack is unprinted.
export function reviewPoints(points,attacks,xml) {
  if (!xml?.playbackOnly?.length) return points;
  const visible=points.filter((p,i)=>{
    const attack=attacks[i];
    if (p.x!==null || attack?.key!==p.t || !attack.pitches.size) return true;
    return !xml.playbackOnly.some(h=>Math.abs(h.start-p.t/1e8)<.001 &&
      [...attack.pitches].every(pitch=>h.pitches.has(pitch)));
  });
  return visible.length ? visible : points;
}

export function compatibleAnchor(index,number,anchor) {
  const source=index.sourceFor(number);
  return anchor && source===anchor.source && index.score[source-1]?.signature===anchor.signature;
}

export function visibleAnchor(index,number,anchor) {
  if (compatibleAnchor(index,number,anchor)) return anchor;
  const source=index.sourceFor(number), bar=index.score[source-1];
  if (!bar?.signature || !anchor?.signature || anchor.source!==source ||
      (anchor.signature!==bar.legacySignature && anchor.signature!==bar.nativeSignature)) return;
  const byTime=new Map(anchor.points.map(p=>[p.t,p]));
  const points=bar.attacks.map(a=>byTime.get(a.key));
  if (points.every(Boolean)) return {...anchor,signature:bar.signature,points};
}

export function pointAt(index,anchors,visit,number,tick) {
  const bar=index.visits[visit.playbackMeasureIndex], anchor=anchors[number];
  if (!anchor || !bar || anchor.signature!==bar.signature || !compatibleAnchor(index,number,anchor)) return;
  const i=bar.byTick.get(tick), point=anchor.points[i];
  if (point && point.t===bar.attacks[i]?.key && point.x!=null) return point;
}
