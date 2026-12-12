// Guitar-specific bridge between Piano's review editor and the companion reader.
// Only explicitly accepted drafts can change the saved overlays.
import {extractMusicXmlFromMxl} from './pdf-mxl.js';
import {importPositions} from './pdf-audiveris.js';
import {buildPdfIndex, compatibleAnchor, pointAt} from './pdf-attack-index.js';
import {validPdfMarkers} from './pdf-markers.js';
import {highlightReview} from './pdf-highlight-review.js';
import {desktopAnalysis} from './pdf-desktop-analysis.js';
import {printedMeasure} from './printed-measure.js';
import {midiToNoteName} from './note-utils.js';
import {readPdfRaster, notationAboveTab} from './pdf-measure-detection.js';

export function initPdfPositions(state, reader, context) {
  const el=name=>document.getElementById('pdf-'+name);
  const dialog=el('highlight-review'), analysis=el('analysis');
  document.body.append(dialog,analysis);
  const review=highlightReview(dialog), desktop=desktopAnalysis(analysis);
  const picker=el('position-file'), showNotes=el('show-notes'), showBoxes=el('show-boxes');
  const clearNotes=el('clear-notes'), clearBoxes=el('clear-boxes'), resume=el('resume-positions');
  let saved, track, timeline, mapping, index, revision=0, blocked=false, usable={};
  const part=()=>saved.tracks[track];
  const hasAny=()=>Object.keys(saved.tracks).length>0;

  function getIndex() {
    if (!index) {
      const written=context.written(track);
      if (!written || !timeline) throw Error('Choose a practice track before importing highlights.');
      index=buildPdfIndex(timeline,track,written,mapping);
    }
    return index;
  }
  function controls() {
    const {pdf,boxes}=context.current();
    const available=!!pdf && !!timeline && track!=null;
    el('marker-controls').hidden=!available || state.media.editing;
    showBoxes.checked=saved.showBoxes;
    el('pages').classList.toggle('hide-measure-boxes',!showBoxes.checked);
    showNotes.disabled=clearNotes.disabled=!part();
    showNotes.checked=!!part()?.enabled;
    clearBoxes.disabled=!Object.keys(boxes).length;
    const canEdit=available && Object.keys(usable).length>0;
    resume.hidden=!canEdit || state.media.editing;
    el('edit-positions').hidden=!canEdit || blocked;
    el('import-positions').hidden=el('analyze').hidden=blocked;
    el('forget').disabled=!hasAny() && clearBoxes.disabled && !mapping;
  }
  function refresh() {
    revision++;
    const current=context.current();
    if (timeline!==state.playbackTimeline || track!==state.practiceTrackId || mapping!==current.mapping) {
      index=null;
      timeline=state.playbackTimeline;
      track=state.practiceTrackId;
      mapping=current.mapping;
    }
    usable={};
    if (timeline && current.pdf && part()) {
      const source=getIndex();
      for (const [key,anchor] of Object.entries(part().anchors)) {
        if (anchor.box.page<=current.pdf.numPages && compatibleAnchor(source,Number(key),anchor))
          usable[key]=anchor;
      }
    }
    controls();
  }
  function reset(markers) {
    desktop.cancel();
    if (dialog.open) dialog.close();
    selection=null;
    picker.value='';
    saved=validPdfMarkers(markers) ? structuredClone(markers) : {showBoxes:true,tracks:{}};
    index=null;
    refresh();
  }
  function sync() {
    const current=context.current();
    if (timeline!==state.playbackTimeline || track!==state.practiceTrackId || mapping!==current.mapping) {
      refresh();
      context.populate();
    }
    const hidden=!timeline || track==null || !current.pdf || state.media.editing;
    if (el('marker-controls').hidden!==hidden) controls();
  }
  function cursor(visit,number,event,follow) {
    const anchor=usable[number];
    const point=anchor && visit && event && part()?.enabled ?
      pointAt(index,usable,visit,number,event.startTick) : null;
    reader.updateCursor(point ? anchor.box : undefined,point || undefined,follow);
  }

  function show(rows, start, imported=false, skipped=0) {
    const source=getIndex(), version=revision, {pdf,boxes}=context.current();
    for (const row of rows) {
      const bar=source.score[row.source-1];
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
    const title='Track '+(Number(track)+1)+(source.name?' · '+source.name:'');
    dialog.querySelector('[data-field="track"]').textContent=title+
      (skipped?' · '+skipped+' measures left out. Check Map repeats and endings.':'');
    review(rows,pdf,n=>printedMeasure(state.score,n),draft=>{
      if (version!==revision || track!==state.practiceTrackId || timeline!==state.playbackTimeline) {
        context.message('The score, track or markings changed. Reopen the review.');
        return;
      }
      const anchors=part()?.anchors ?? {};
      for (const {number,box,clickBox,source,signature,points,needsReview} of draft) {
        if (imported) boxes[number]??=clickBox ?? box;
        anchors[number]={box,source,signature,points,needsReview};
      }
      saved.tracks[track]={enabled:draft[0].enabled,anchors};
      context.commit(true);
    },start);
  }
  function editSaved() {
    context.pause();
    const rows=Object.entries(usable).map(([number,a])=>({number:Number(number),...structuredClone(a)}));
    if (rows.length) show(rows,context.current().number);
  }
  function beginImport() {
    context.pause();
    const version=revision, {pdf,number,page,boxes,generation}=context.current();
    return async (file,signal)=>{
      const check=()=>{
        signal?.throwIfAborted();
        const current=context.current();
        if (version!==revision || generation!==current.generation || !current.editing ||
            current.pdf!==pdf || blocked || track!==state.practiceTrackId || timeline!==state.playbackTimeline)
          throw Error('The PDF, track or markings changed. Import the highlights again.');
      };
      check();
      if (file.size>32*1024*1024) throw Error('Choose an Audiveris MXL up to 32 MB.');
      const xml=await extractMusicXmlFromMxl(file);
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
      const {rows,skipped}=await importPositions(xml,{score,sourceFor,boxes:frames,first:number,firstPage:page,pages,
        readTabSystems:async n=>{
          check();
          if (!pages[n-1]) return [];
          return readPdfRaster(await pdf.getPage(n),notationAboveTab);
        }});
      check();
      show(rows,number,true,skipped);
    };
  }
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
    if (file) open(file).catch(error=>context.message('Could not import PDF highlights. '+error.message));
  };
  el('analyze').onclick=()=>{
    const {file,pdf}=context.current();
    desktop.start(file,beginImport(),pdf);
  };
  resume.onclick=el('edit-positions').onclick=editSaved;
  showNotes.onchange=()=>{part().enabled=showNotes.checked; context.commit();};
  showBoxes.onchange=()=>{saved.showBoxes=showBoxes.checked; context.commit();};
  clearNotes.onclick=()=>{
    if (!confirm('Clear saved note positions for this practice track? Measure boxes and repeat mappings will stay.')) return;
    delete saved.tracks[track];
    context.commit();
  };
  clearBoxes.onclick=()=>{
    if (!confirm('Clear all measure boxes? Note positions and repeat mappings will stay.')) return;
    context.clearBoxes();
    context.commit();
  };
  reset();
  return {sync,refresh,reset,cursor,hasAny,anchors:()=>usable,
    block(value){blocked=value;controls();},
    data:()=>hasAny() || !saved.showBoxes ? structuredClone(saved) : undefined};
}
