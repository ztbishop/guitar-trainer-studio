// Guitar-specific bridge between Piano's review editor and the companion reader.
// Only explicitly accepted drafts can change the saved overlays.
import {practiceTrackKey} from './practice-tracks.js';
import {extractMusicXmlFromMxl} from './pdf-mxl.js';
import {decodeScoreXml} from './musicxml-encoding.js';
import {followScore} from './pdf-generated-scan.js';
import {importPositions} from './pdf-audiveris.js';
import {buildPdfIndex, visibleAnchor, pointAt, reviewPoints} from './pdf-attack-index.js';
import {lessonPdfPart} from './lesson-pdf-positions.js';
import {validPdfMarkers} from './pdf-markers.js';
import {highlightReview} from './pdf-highlight-review.js';
import {guitarBeatRows} from './pdf-beat-mapping.js';
import {offerScorePositions, scorePrint, scanGapReader} from './pdf-score-positions.js';
import {matchingScan} from './pdf-practice-score.js';
import {desktopAnalysis,desktopSetup} from './pdf-desktop-analysis.js';
import {printedMeasure} from './printed-measure.js';
import {midiToNoteName} from './note-utils.js';
import {readPdfRaster, notationAboveTab} from './pdf-measure-detection.js';

export function initPdfPositions(state, reader, context) {
  const el=name=>document.getElementById('pdf-'+name);
  const dialog=el('highlight-review'), analysis=el('analysis'), setup=el('cursor-setup');
  document.body.append(dialog,analysis,setup);
  const review=highlightReview(dialog), desktop=desktopAnalysis(analysis);
  const picker=el('position-file'), showNotes=el('show-notes'), showBoxes=el('show-boxes');
  const showBeats=el('show-beats');
  const clearNotes=el('clear-notes'), clearBoxes=el('clear-boxes'), resume=el('resume-positions');
  let scan=null, tabResult='';
  let saved, track, timeline, mapping, index, revision=0, blocked=false, usable={};
  // Keep legacy track IDs intact. A combination owns its own enabled state
  // and reviewed positions, even if its onset signature matches a solo part.
  const parts=()=>track?.includes(',') ? saved.groups : saved.tracks;
  const part=()=>parts()[track];
  // An enabled track with no anchors remembers the checkbox only.
  const hasMarks=track=>!!track && Object.keys(track.anchors).length>0;
  const hasAny=()=>Object.values(saved.tracks).some(hasMarks) || Object.values(saved.groups).some(hasMarks);

  function getIndex() {
    if (!index) {
      const written=context.written(track);
      if (!written || !timeline) throw Error('Choose a practice track before importing note positions.');
      index=buildPdfIndex(timeline,track,written,mapping);
    }
    return index;
  }
  function controls() {
    const {pdf,boxes}=context.current();
    const available=!!pdf && !!timeline && track!=null;
    el('marker-controls').hidden=!available || state.media.editing;
    const hasBoxes=Object.keys(boxes).length>0;
    showBoxes.disabled=!hasBoxes;
    showBoxes.checked=saved.showBoxes;
    showBeats.disabled=!showBoxes.checked || !hasBoxes;
    showBeats.checked=!showBeats.disabled && saved.showBeats!==false;
    el('pages').classList.toggle('hide-beat-guide',!showBeats.checked);
    el('pages').classList.toggle('hide-measure-boxes',!showBoxes.checked);
    clearBoxes.disabled=!hasBoxes;
    const canEdit=available && Object.keys(usable).length>0;
    showNotes.disabled=!available || (!canEdit && !hasBoxes);
    showNotes.checked=!showNotes.disabled && !!part()?.enabled;
    resume.textContent=canEdit?'Edit note positions…':'Add note positions…';
    el('cursor-heading').textContent=canEdit?'Edit note positions':'Add note positions';
    resume.disabled=blocked;
    el('correct').hidden=blocked;
    el('mark-positions').hidden=blocked;
    el('mark-positions').textContent=resume.textContent;
    el('mark-positions').disabled=blocked || !available || (!hasBoxes && !canEdit);
    el('correct').disabled=el('start-order').disabled=blocked || (!hasBoxes && !hasAny() && !mapping);
    resume.title=blocked?'Finish reviewing measure boxes first.':'';
    el('edit-positions').hidden=!canEdit;
    el('reuse').hidden=!scan;
    clearNotes.disabled=!available || !hasMarks(part());
    el('forget').disabled=!hasAny() && !hasBoxes && !mapping;
  }
  function refresh() {
    revision++;
    const current=context.current();
    if (timeline!==state.playbackTimeline || track!==practiceTrackKey(state) || mapping!==current.mapping) {
      index=null;
      timeline=state.playbackTimeline;
      track=practiceTrackKey(state);
      mapping=current.mapping;
    }
    usable={};
    if (timeline && current.pdf && hasMarks(part())) {
      const source=getIndex();
      for (const [key,anchor] of Object.entries(part().anchors)) {
        if (anchor.box.page>current.pdf.numPages) continue;
        const projected=visibleAnchor(source,Number(key),anchor);
        if (projected) usable[key]=projected;
      }
    }
    controls();
  }
  function reset(markers,hash,layout) {
    scan=matchingScan(state.currentScoreFile,hash);
    tabResult='';
    desktop.cancel();
    if (dialog.open) dialog.close();
    if (setup.open) setup.close();
    selection=null;
    picker.value='';
    saved=validPdfMarkers(markers) ? structuredClone(markers) : {showBoxes:true,tracks:{}};
    saved.groups??={};
    index=null;
    refresh();
    if (!layout || !timeline || track==null || !Object.keys(layout.highlights).length) return 0;
    // An unavailable part must not prevent the PDF and boxes from opening.
    let source;
    try {source=getIndex();} catch {return 0;}
    const {anchors,placed}=lessonPdfPart(layout,source);
    if (placed) {
      parts()[track]={enabled:true,anchors};
      refresh();
    }
    return placed;
  }
  function sync() {
    const current=context.current();
    if (timeline!==state.playbackTimeline || track!==practiceTrackKey(state) || mapping!==current.mapping) {
      refresh();
      context.populate();
    }
    const hidden=!timeline || track==null || !current.pdf || state.media.editing;
    if (el('marker-controls').hidden!==hidden) controls();
  }
  // Horizontal markers use the same edited points even with the cursor off.
  // Reproject through page coordinates if the user redrew a measure box.
  function savedHead(visit,number,tick) {
    const anchor=usable[number];
    if (!anchor) return;
    const point=pointAt(index,usable,visit,number,tick), box=context.current().boxes[number];
    const frame=anchor.box;
    if (!point || !box || frame.page!==box.page || frame.y+frame.h<=box.y || box.y+box.h<=frame.y) return;
    const x=(frame.x+frame.w*point.x-box.x)/box.w;
    if (!(x>0 && x<1)) return;
    const i=index.visits[visit.playbackMeasureIndex].byTick.get(tick);
    const left=anchor.points[i-1]?.x, right=anchor.points[i+1]?.x;
    const maxWidth=Math.min(left==null?1:point.x-left,right==null?1:right-point.x)*frame.w/box.w;
    return {x,maxWidth};
  }
  function cursor(visit,number,event,follow,playing) {
    if (!visit || number==null || !event || !part()?.enabled) return reader.updateCursor();
    if (event.isRest) {
      if (!playing || state.mode!=='realtime') return reader.updateCursor();
      return reader.updateRestCursor(number,follow);
    }
    const start=(event.startTick-visit.startTick)/(visit.endTick-visit.startTick);
    // Tie destinations are display-only. They never occupy saved attack slots.
    if (event.tieOnly) {
      if (!playing || state.mode!=='realtime') return reader.updateCursor();
      return reader.updateMatchedCursor(number,start,follow,true);
    }
    // Saved gaps belong to pitched attacks. Muted strokes have no editable
    // pitch slot, so a verified printed X can still be followed after saving.
    if (part().anchors[number] && !event.mutedOnly) {
      const point=pointAt(index,usable,visit,number,event.startTick);
      return point ? reader.updateCursor(usable[number].box,point.x,follow) : reader.updateCursor();
    }
    reader.updateMatchedCursor(number,start,follow);
  }

  function show(rows, start, imported=false, skipped=0, summary, notice) {
    const source=getIndex(), version=revision, {pdf,boxes}=context.current();
    const beats=context.layout()?.beats;
    for (const row of rows) {
      const bar=source.score[row.source-1];
      // Review the same point objects, but preserve the full attack order for
      // saved signatures, exact tick lookups and opening older drafts.
      row.allPoints=row.points;
      row.points=reviewPoints(row.allPoints,bar.attacks,beats?.[row.source-1]);
      row.skipped=bar.skipped;
      row.enabled=part()?.enabled ?? true;
      row.referenceNotes=new Map();
      row.labels=new Map();
      for (const a of bar.attacks) {
        const notes=context.project({notes:a.notes}).notes;
        row.referenceNotes.set(a.key,notes);
        row.labels.set(a.key,[...a.pitches].map(midiToNoteName).join(' '));
      }
    }
    const recognized=dialog.querySelector('[data-field="recognized"]');
    recognized.hidden=!scan;
    recognized.textContent=[notice,followScore,'Moving a marker changes only the PDF display.',tabResult].filter(Boolean).join(' ');
    const title=(track.includes(',')?'Tracks ':'Track ')+track.split(',').map(id=>Number(id)+1).join(', ')+
      (source.name?' · '+source.name:'');
    dialog.querySelector('[data-field="track"]').textContent=title+
      (skipped?' · '+skipped+(skipped===1?' measure':' measures')+' left out. Check Correct repeats and endings.':'');
    if (setup.open) setup.close();
    review(rows,pdf,n=>printedMeasure(state.score,n),draft=>{
      if (version!==revision || track!==practiceTrackKey(state) || timeline!==state.playbackTimeline) {
        throw Error('The score, track or markings changed. Reopen the review.');
      }
      const anchors=part()?.anchors ?? {};
      for (const {number,box,clickBox,source,signature,allPoints:points,needsReview} of draft) {
        if (imported) boxes[number]??=clickBox ?? box;
        // Keep the original manual marks on older saves when reviewing
        // other bars. A changed frame or position saves the new visible set.
        const old=anchors[number], prior=usable[number];
        if (prior && old!==prior && prior.signature===signature &&
            ['page','x','y','w','h'].every(k=>box[k]===prior.box[k]) &&
            points.every((p,i)=>p.x===prior.points[i].x)) old.needsReview=needsReview;
        else anchors[number]={box,source,signature,points,needsReview};
      }
      parts()[track]={enabled:draft[0].enabled,anchors};
      context.commit();
    },start,summary);
  }
  function editSaved() {
    const rows=Object.entries(usable).map(([number,a])=>({number:Number(number),...structuredClone(a)}));
    if (rows.length) show(rows,context.current().number);
  }
  function beginImport() {
    if (!setup.open) context.pause();
    setupStatus('');
    const version=revision, session=setup.open ? setupSession : null;
    const {pdf,number,page,boxes,generation,editing}=context.current();
    return async (file,signal)=>{
      const check=()=>{
        signal?.throwIfAborted();
        const current=context.current();
        if (session!==null && (!setup.open || session!==setupSession)) throw new DOMException('Cursor setup closed.','AbortError');
        if (version!==revision || generation!==current.generation || current.editing!==editing ||
            current.pdf!==pdf || blocked || track!==practiceTrackKey(state) || timeline!==state.playbackTimeline)
          throw Error('The PDF, track or markings changed. Import the positions again.');
      };
      check();
      if (file && file.size>32*1024*1024) throw Error('Choose an Audiveris MXL up to 32 MB.');
      const xml=file ? await extractMusicXmlFromMxl(file) : decodeScoreXml(state.currentScoreFile.bytes);
      check();
      const {score,sourceFor}=getIndex();
      const frames={...boxes};
      for (const [key,a] of Object.entries(usable)) frames[key]={...a.box,highlights:a};
      const pages=[];
      for (let n=1;n<=pdf.numPages;n++) {
        const viewport=(await pdf.getPage(n)).getViewport({scale:1});
        pages.push(viewport.width/viewport.height);
        check();
      }
      const scanReview=scan && !file && !mapping ? {pdf,check} : null;
      const {rows,skipped}=await importPositions(xml,{score,sourceFor,boxes:frames,scanReview,
        guide:!scan ? scorePrint(pdf,context.layout(),check) : null,
        fillGaps:scanReview ? scanGapReader(pdf,context.layout(),check) : null,
        first:file ? number : 1,firstPage:file ? page : scan.page,pages,scanLayout:file ? null : scan.layout,
        readTabSystems:async n=>{
          check();
          if (!pages[n-1]) return [];
          return readPdfRaster(await pdf.getPage(n),notationAboveTab);
        }});
      check();
      show(rows,number,true,skipped,undefined,scanReview?.warning);
    };
  }
  function setupStatus(text) {
    el('cursor-status').textContent=text;
    el('cursor-status').hidden=!text;
  }
  let setupSession=0;
  resume.onclick=()=>{
    context.pause();
    setupSession++;
    setupStatus('');
    document.getElementById('btn-scores').focus({preventScroll:true});
    const {boxes,number,pdf,generation,editing}=context.current();
    const frames={...boxes};
    for (const [id,a] of Object.entries(usable)) frames[id]=a.box;
    const beats=context.layout()?.beats;
    offerScorePositions(setup,{
      boxes:frames, beats,
      prepare(manual){
        const version=revision, {score,sourceFor}=getIndex();
        const played=manual ? null : guitarBeatRows(timeline,track,mapping,!!context.layout()?.pair);
        return {pdf,valid(){
          const current=context.current();
          return version===revision && current.generation===generation && current.editing===editing &&
            current.pdf===pdf && !blocked && track===practiceTrackKey(state) && timeline===state.playbackTimeline;
        },describe(n){
          const source=sourceFor(n), bar=score[source-1];
          if (!bar || (part()?.anchors[n] && !usable[n])) return null;
          return {source,played:played?.get(n),keys:bar.attacks.map(a=>a.key),pitches:bar.attacks.map(a=>a.pitches),
            signature:bar.signature,saved:usable[n]};
        }};
      },
      review:({rows,summary})=>show(rows,number,false,0,summary)
    });
    const session=setupSession;
    const mask=el('mask-scan');
    mask.checked=false;
    mask.parentElement.hidden=el('analyze').hidden=el('setup-audiveris').hidden=true;
    setup.showModal();
    desktopSetup().then(result=>{
      if (!setup.open || setupSession!==session || !result) return;
      mask.parentElement.hidden=el('analyze').hidden=result.installed!==true;
      el('setup-audiveris').hidden=!!result.installed;
    });
  };
  el('cursor-close').onclick=()=>setup.close();
  let selection;
  el('import-positions').onclick=()=>{
    selection=beginImport();
    picker.click();
  };
  picker.oncancel=()=>{selection=null;};
  picker.onchange=()=>{
    const file=picker.files[0], open=selection ?? beginImport();
    selection=null;
    picker.value='';
    if (file) open(file).catch(error=>{
      if (setup.open && error.name!=='AbortError') setupStatus('Could not import note positions. '+error.message);
    });
  };
  el('analyze').onclick=async()=>{
    const {file,pdf,generation}=context.current();
    const session=setupSession,open=beginImport();
    let input=file;
    if (el('mask-scan').checked) {
      el('mask-scan').checked=false;
      try {
        const {arrangeExcerpts}=await import('./score-excerpts.js');
        input=await arrangeExcerpts([file],{exclude:true});
      } catch(error) {
        setupStatus('Could not prepare the scan. '+error.message);
        return;
      }
      if (!input || !setup.open || session!==setupSession || generation!==context.current().generation) return;
    }
    // A recognition copy has identical page dimensions to the open PDF.
    desktop.start(input,open,{pdfDocument:pdf});
  };
  async function reuse(result) {
    if (!scan) return;
    if (result!==undefined) tabResult=result;
    const version=revision;
    try { await beginImport()(null); }
    catch (error) {
      if (version===revision && error.name!=='AbortError') {
        if (setup.open) setupStatus(error.message);
        else context.message('Practice score is open. '+error.message+' '+followScore+' '+tabResult);
      }
    }
  }
  el('reuse').onclick=()=>reuse();
  el('edit-positions').onclick=editSaved;
  showNotes.onchange=()=>{
    if (hasMarks(part())) part().enabled=showNotes.checked;
    else if (showNotes.checked) parts()[track]={enabled:true,anchors:{}};
    else delete parts()[track];
    context.saveVisibility();
  };
  showBoxes.onchange=()=>{saved.showBoxes=showBoxes.checked; context.saveVisibility();};
  showBeats.onchange=()=>{saved.showBeats=showBeats.checked; context.saveVisibility();};
  clearNotes.onclick=()=>{
    if (!context.confirmClear('Clear saved note positions for this practice selection?', 'Measure boxes and repeat corrections will stay.')) return;
    delete parts()[track];
    context.commit();
    el('start-marking').focus({preventScroll:true});
  };
  clearBoxes.onclick=()=>{
    if (!context.confirmClear('Clear all measure boxes?', 'Saved note positions and repeat corrections will stay.')) return;
    context.clearBoxes();
    context.commit();
    el('start-marking').focus({preventScroll:true});
  };
  reset();
  function markForReview(numbers) {
    for (const part of [...Object.values(saved.tracks),...Object.values(saved.groups)]) {
      for (const n of numbers) if (part.anchors[n]) part.anchors[n].needsReview=true;
    }
  }
  return {sync,refresh,reset,cursor,savedHead,hasAny,anchors:()=>usable,reuse,markForReview,
    offerFiles:desktop.offerFiles,offerScore:desktop.offerScore,
    create(pdf,open,options){
      context.pause();
      return desktop.start(pdf,open,{...options,createScore:true,replacing:!!state.currentScoreFile});
    },
    block(value){blocked=value;controls();},
    data(){
      const grouped=Object.keys(saved.groups).length>0;
      if (!grouped && !Object.keys(saved.tracks).length && saved.showBoxes && saved.showBeats!==false) return;
      const copy=structuredClone(saved);
      if (!grouped) delete copy.groups;
      return copy;
    }};
}
