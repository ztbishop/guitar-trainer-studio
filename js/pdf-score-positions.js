import {fillScanGaps} from './pdf-omr-layout.js';
import {readBeatGlyphs} from './pdf-beat-anchors.js';
import {printedBeatPositions} from './pdf-beat-mapping.js';
import {guitarNotePosition,locateBeatStrips,noteheadWidth} from './pdf-beat-placement.js';
import {xmlBeatStrips} from './pdf-xml-beats.js';
import {restoreReviewedPositions,timeKey} from './pdf-audiveris.js';
import {detectPdfPage, readPdfRaster, detectStaves as rasterStaves} from './pdf-measure-detection.js';

export function scorePrint(pdf,layout,check) {
  if (!layout?.beats) return;
  return {layout,read:printReader(pdf,layout.beats,check),async detect(number) {
    if (number>pdf.numPages) return [];
    const boxes=await detectPdfPage(await pdf.getPage(number),number);
    check();
    return boxes;
  }};
}

// Keep only one page of grayscale pixels. A missing text layer can still
// have readable noteheads, and a failed render must leave review available.
function pageReader(pdf,check) {
  let number, glyphs, raster;
  return async pageNumber=>{
    if (number!==pageNumber) {
      number=pageNumber;
      glyphs=raster=undefined;
      const page=await pdf.getPage(number).catch(()=>null);
      if (page) {
        try {glyphs=await readBeatGlyphs(page,page.getViewport({scale:1}));} catch {}
        check();
        if (page.render) raster=await readPdfRaster(page,(pixels,width,height)=>({
          pixels,width,height,staves:rasterStaves(pixels,width,height)
        })).catch(()=>null);
      }
      check();
    }
    return {glyphs,raster};
  };
}

function printReader(pdf,beats,check) {
  const readPage=pageReader(pdf,check);
  return async (box,source,attacks,played)=>{
    const bar=beats?.[source-1];
    // Guitar Pro, MIDI and XML without print spacing still have a playable
    // part. Use the same five-line staff evidence as live playback. Never
    // promote timed placeholders, unmapped visits or ambiguous part matches.
    if (!bar) {
      const pitched=played?.filter(a=>a.notes?.length);
      if (!pitched?.length || pitched.length!==attacks.length ||
          !pitched.every((p,i)=>p.played?.length===attacks[i].pitches?.size &&
            p.played.every(m=>attacks[i].pitches.has(m)))) return null;
      const {glyphs,raster}=await readPage(box.page);
      const matches=raster && printedBeatPositions(raster,box,played,glyphs);
      return matches ? pitched.map(p=>matches.get(p.start)) : null;
    }
    const {glyphs,raster}=await readPage(box.page);
    if (bar.tab && raster && attacks.every(a=>a.pitches?.size)) {
      // Short or overfull measures need the performed duration. Reuse it
      // only where every editor key and chord agrees. A grace delay can
      // split a chord during playback, so keep written offsets in that case.
      const targets=played && !played.some(p=>p.grace!=null) && attacks.map(a=>
        played.find(p=>timeKey(p.start)===timeKey(a.start) &&
          p.played?.length===a.pitches.size && p.played.every(n=>a.pitches.has(n))));
      const sameClock=targets && targets.every(Boolean);
      const columns=sameClock ? played : attacks.map(a=>({
        ...a,played:[...a.pitches],notes:[...a.pitches].map(guitarNotePosition)
      }));
      const matches=printedBeatPositions(raster,box,columns,glyphs,bar);
      return matches ? (sameClock ? targets : columns).map(a=>matches.get(a.start)) : null;
    }
    return xmlBeatStrips(box,glyphs,attacks,bar,raster);
  };
}

// Only for the original scan that created this practice score. Its measure
// widths use the printable area. Keep that scale local to the PDF draft.
export function scanGapReader(pdf,layout,check) {
  if (!layout?.beats) return;
  const readPage=pageReader(pdf,check);
  return async (box,source,notes,points,pageWidth)=>{
    const bar=layout.beats[source-1];
    if (!bar?.points?.length || !(bar.width>0 && pageWidth>0) || points.length>64 ||
        !points.some(p=>p.x===null) || bar.points.some(p=>!p.notes?.length || p.notes.length>24)) return;
    const {glyphs,raster}=await readPage(box.page);
    const attacks=notes.map(n=>({start:n.key/1e8,pitches:n.pitches}));
    // Use the scan's duration only to look up its printed columns. The
    // editor and the player keep their original attack keys and lengths.
    const onsets=bar.duration>0 ? attacks.map((a,i)=>({...a,start:notes[i].t*4/bar.duration})) : attacks;
    const printed=xmlBeatStrips(box,glyphs,onsets,{...bar,pageWidth},raster);
    const columns=attacks.map(({start,pitches})=>{
      const column=bar.points.find(p=>Math.abs(p.start-start)<.001);
      const matches=column?.notes.filter(n=>pitches.has(n.midi) || pitches.has(n.sounding));
      return {start,notes:matches?.map(n=>({staff:n.staff,step:n.pitch-n.bottom}))};
    });
    const staffCount=1+Math.max(0,...bar.points.flatMap(p=>p.notes.map(n=>n.staff)));
    const matched=raster && locateBeatStrips(raster,box,columns,staffCount);
    fillScanGaps(points,printed,matched,noteheadWidth(box,bar,raster));
  };
}

// Only the active player's written attacks define cursor stops. Page
// evidence can supply x coordinates, never add or remove a stop.
export async function scorePositions({pdf,boxes,beats,describe,check,manual=false}) {
  const rows=[], read=printReader(pdf,beats,check);
  let kept=0, placed=0, estimates=0, skipped=0;
  for (const [id,box] of Object.entries(boxes)) {
    const number=Number(id), info=describe(number,box);
    const {source,keys,saved,signature,referenceNotes}=info ?? {};
    if (!source || (saved && (saved.source!==source || saved.points.length!==keys.length ||
        saved.points.some((p,i)=>p.t!==keys[i])))) {
      skipped++;
      continue;
    }
    if (!keys.length) continue;
    const strips=manual || saved?.points.every(p=>p.x!==null) ? null : await read(box,source,keys.map((t,i)=>({
      start:t/1e8,pitches:info.pitches?.[i] ?? new Set(referenceNotes?.get(t)?.map(n=>n.midi))
    })),info.played);
    const points=keys.map((t,i)=>{
      const strip=strips?.[i], candidates=saved?.points[i].candidates;
      return {t,x:strip ? (strip.start+strip.end)/2 : null,...(candidates && {candidates:[...candidates]})};
    });
    if (saved) {
      // A match that crosses a reviewed neighbor must remain a gap.
      restoreReviewedPositions(points,saved.points);
      kept+=saved.points.filter(p=>p.x!==null).length;
    }
    // Keep confidence labels on the draft only. Saving uses the existing
    // point format, just like a click or an accepted Audiveris position.
    const estimated=new Set();
    for (const [i,point] of points.entries()) {
      if (point.x===null) continue;
      if (strips?.[i]?.estimated && saved?.points[i].x==null) estimated.add(point.t);
      placed++;
    }
    estimates+=estimated.size;
    rows.push({number,box,source,signature,referenceNotes,points,estimated,needsReview:!!saved?.needsReview,enabled:saved?.enabled});
  }
  if (!rows.length) throw Error('No notes to mark in these boxes. Check the measure numbers and repeat corrections.');
  const added=placed-kept;
  const summary=[
    manual ? 'Click a note or chord to place its marker.' :
    added ? 'Found '+added+' '+(added===1?'position':'positions')+
      (estimates?' ('+estimates+' estimated)':'')+'.' :
      kept ? 'No new matches.' : 'No clear matches. Click the printed notes or chords to place them.',
    kept ? 'Kept '+kept+' saved.' : '',
    skipped ? 'Skipped '+skipped+' incompatible '+(skipped===1?'box.':'boxes.') : ''
  ].filter(Boolean).join(' ');
  return {rows,summary};
}

// Closing or reopening the dialog invalidates any outstanding PDF read.
export function offerScorePositions(setup,{boxes,beats,prepare,review}) {
  const button=setup.querySelector('#pdf-from-score'), status=setup.querySelector('#pdf-cursor-status');
  const hand=setup.querySelector('#pdf-manual');
  const available=Object.keys(boxes).length>0;
  const actions=setup.querySelectorAll('button:not(#pdf-close-setup, #pdf-cursor-close)');
  const busy=value=>{ for (const action of actions) action.inert=value; };
  busy(false);
  status.hidden=true;
  button.disabled=hand.disabled=!available;
  setup.querySelector('#pdf-audiveris-options').open=!available;
  setup.querySelector('#pdf-cursor-help').textContent=!available
    ? 'Choose Mark measures → Find boxes in score, then Use score boxes. Audiveris can also find measures and notes together.'
    : 'Find notes and chords on the printed staff, then review the matches and fill gaps. Your saved positions stay in place.';
  async function start(event) {
    const manual=event.currentTarget===hand;
    const active=()=>setup.open && button.onclick===start;
    busy(true);
    status.textContent=manual?'Preparing note positions…':'Looking for printed notes…';
    status.hidden=false;
    try {
      const {describe,pdf,valid}=prepare(manual);
      const check=()=>{
        if (!active() || !valid()) throw Error('The score or markings changed. Reopen cursor setup.');
      };
      const result=await scorePositions({pdf,boxes,beats,describe,check,manual});
      check();
      review(result);
    } catch (error) {
      if (active()) status.textContent=error.message;
    } finally {
      if (button.onclick===start) busy(false);
    }
  }
  button.onclick=hand.onclick=start;
}
