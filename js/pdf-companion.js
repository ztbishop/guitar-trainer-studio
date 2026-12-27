import {recentPdfBooks} from './pdf-recent-books.js';
import {editionKey} from './library-copy.js';
import {practiceTrackKey} from './practice-tracks.js';
import {fingerprint} from './library-store.js';
import {readScoreSelection} from './score-drop.js';
import {printedMeasure} from './printed-measure.js';
import {extractMusicXmlFromMxl} from './pdf-mxl.js';
import {decodeScoreXml} from './musicxml-encoding.js';
import {parseScanLayout, findScanHint, markScanIssue, revealScanIssue} from './pdf-scan-hints.js';
import {prepareScanReview, scanReviewControls} from './pdf-scan-review.js';
import {midiToNoteName} from './note-utils.js';
import {outsideRecordingScore} from './media-score-range.js';
import {practiceTimingPlan} from './media-practice.js';
import {editPageBoxes, eligiblePdfVisits, nearestPdfVisit, printedBoxForVisit, replacePageBoxes, pageNumberingError, planScoreBoxes} from './pdf-box-review.js';
import {initRepeatControls} from './pdf-repeat-controls.js';
import {boxHandles} from './pdf-barline-controls.js';
import {mountPdfEditor} from './pdf-editor-layout.js';
import {readingPages} from './pdf-reading-pages.js';
import {chooseRepairRow,planRowRepair,planBoxClick,savedRows} from './pdf-row-repair.js';
import {initPdfViewLayout} from './pdf-view-layout.js';
import {saveDisplayPreferences} from './display-preferences.js';
import {lessonPdfLayout} from './lesson-pdf-positions.js';
import {initPdfPositions} from './pdf-positions.js';
import {createPdfBeatGuide} from './pdf-beat-guide.js';
import {guitarBeatRows} from './pdf-beat-mapping.js';

// Only the original score can describe its printed layout. An absent or
// unreadable layout must never prevent an ordinary PDF scan.
async function scoreScanLayout(file,writtenCount) {
  if(!file?.bytes?.byteLength || file.bytes.byteLength>32*1024*1024 ||
      !/\.(xml|musicxml|mxl)$/i.test(file.fileName)) return null;
  try {
    const xml=/\.mxl$/i.test(file.fileName) ? await extractMusicXmlFromMxl(file.bytes)
      : decodeScoreXml(file.bytes);
    return parseScanLayout(xml,writtenCount);
  } catch { return null; }
}

export function playbackVisitAt(measures, tick) {
  let low = 0, high = measures?.length ?? 0;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (measures[mid].endTick <= tick) low = mid + 1;
    else high = mid;
  }
  const bar = measures?.[low];
  return bar && tick >= bar.startTick ? bar : null;
}

export function writtenMeasureAt(measures, tick, mapping=null) {
  const visit = playbackVisitAt(measures, tick);
  return visit ? printedBoxForVisit(visit, mapping) : null;
}

// A gauge can stay on a ringing note after Wait has moved on. Use that note's
// one-based playback visit when available, including an explicitly skipped box.
export function pitchGaugeMeasure(measureNumber,originalVisit,measures,mapping,tick) {
  if (!Number.isInteger(measureNumber) || measureNumber<1) return null;
  if (!mapping) return measureNumber;
  const visit=originalVisit==null ? playbackVisitAt(measures,tick) : measures?.[originalVisit-1];
  return visit?.measureNumber===measureNumber ? printedBoxForVisit(visit,mapping) ?? null : null;
}

export function measureBox(page, a, b) {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  const w = Math.abs(a.x - b.x), h = Math.abs(a.y - b.y);
  return w >= 0.005 && h >= 0.005 ? {page, x, y, w, h} : null;
}

export function expectedPdfNotes(event, states, waiting) {
  if (!event) return '';
  if (event.isPercussive) return 'Muted strum';
  const pitches = waiting && event.notes?.length
    ? event.notes.filter(n => states?.[n.id] !== 'correct' && event.pitches.includes(n.midi)).map(n => n.midi)
    : event.pitches;
  return [...new Set(pitches)].map(midiToNoteName).join(' + ');
}

const assets = new URL('../assets/vendor/pdfjs/', import.meta.url);
export function initPdfCompanion(state, closeMenu, seek, recording=null,saveLibraryBoxes=null, liveBeatColor=()=>null,onDocumentChange=null, positionTools=null, detachSaved=null) {
  const books=recentPdfBooks();
  const byId = id => document.getElementById('pdf-' + id);
  mountPdfEditor(byId('view'), !recording);
  const view = byId('view'), sheet = byId('sheet'), scroll = byId('scroll'), overlay = byId('boxes');
  const file = byId('file'), attach = byId('attach'), attachStatus = byId('attach-status');
  const pageSelect = byId('page'), measure = byId('measure'), mark = byId('map'), startMarking = byId('start-marking');
  const toolbar=byId('toolbar'), readingControls=byId('reading-controls');
  const displayControls=byId('display-controls');
  const scrollSpace=byId('scroll-space');
  const forget=byId('forget'), cleanup=byId('cleanup');
  const clearControls=byId('clear-controls');
  if(readingControls)readingControls.append(byId('position'));
  const native = document.getElementById('alphatab-wrapper');
  let pdf, documentTask, key, boxes = {}, page = 1, editing = false, mode = 'pdf', generation = 0;
  let drag, current, trainerState,temporaryPdf=false;
  const display = recording ? null : initPdfViewLayout(native, view, closeMenu, value => {
    temporaryPdf=false;
    mode = value;
    current = undefined;
    sync();
  });
  let attachedFile=null,attachedHash=null;
  let visitMapping=null;
  let currentVisit=0;
  const repeatControls=recording?null:initRepeatControls({
    viewButton:byId('view-button'),
    begin(){
      cancelDrag();
      if(editing)populate();
      sync();
    },
    finish(){
      current=undefined;
      sync();
      (editing?byId('correct'):mode==='notation'?byId('view-button'):scroll).focus({preventScroll:true});
    },
    revealPdf:n=>reader.revealMeasure(n,scrollSpace.value),
    notation(numbers){
      const root=document.getElementById('alphatab-container');
      const origin=root.getBoundingClientRect(),boxes=new Map();
      for(const n of numbers){
        const bar=positionTools.notationBounds(n)?.active;
        if(bar)boxes.set(n,{...bar,x:bar.x-origin.left,y:bar.y-origin.top});
      }
      return {pane:native,root,boxes};
    },
    current:()=>currentVisit,
    marked:n=>!!(boxes[n] || positions.anchors()[n]),
    apply(next,custom){
      beatGuide.clear();
      visitMapping=custom?next:null;
      current=undefined;loopRange=undefined;
      clearVisitSelection();
      saveBoxes();
      if(!editing)populate();
      sync();
    }
  });
  function resetOrder(saved){
    const visits=state.playbackTimeline.measures;
    repeatControls.reset(visits.map(v=>v.measureNumber),visitMapping,saved,visits.map(v=>v.occurrence));
  }
  let proposals=null, scanVersion=0, loopRange=null, loopMeasures=null, noteVisit=null, tapCue=null;
  const find=byId('find'), action=byId('action'), note=byId('note'), replace=byId('replace');
  const findPage=byId('find-page'),findArea=byId('find-area'),useScore=byId('use-score');
  let repairRow=null;
  const heightScope=byId('height-scope');
  heightScope.onchange=()=>paintBoxes();
  const tool=byId('tool'),progress=byId('progress');
  function showProgress(stored) {
    const count=Object.keys(boxes).length;
    progress.textContent=(stored?'Saved in this browser':'In memory')+' · '+count+(count===1?' box':' boxes');
  }
  function applyRowPlan(plan) {
    boxes=plan.boxes;
    positions.markForReview(plan.affected);
  }
  tool.onchange=()=>{
    cancelDrag();
    message(tool.value==='split'?'Click a barline in any drawn box. Each split is saved.':
      tool.value==='join'?'Click the box to the left of the divider to remove it.':
      'Draw one box per measure or draw whole rows and choose Split at click.');
    paintBoxes();
  };
  function editDivider(start,end) {
    // Ignore drags and scrolling. Only a deliberate tap changes the numbering.
    if(Math.hypot((end.x-start.x)*sheet.clientWidth,(end.y-start.y)*sheet.clientHeight)>7)return;
    const plan=planBoxClick(boxes,page,start,tool.value,measure.length,n=>measure.options[n-1]?.text ?? String(n));
    if(plan.error){message(plan.error);return;}
    applyRowPlan(plan);
    let next=plan.first;
    while(next<measure.length && boxes[next])next++;
    measure.value=String(next);
    message(plan.summary);
    saveBoxes();paintBoxes();sync();
  }
  const repairButton=byId('repair-row');
  repairButton.onclick=()=>{
    if (find.disabled || !editing || proposals) return;
    const version=generation, selectedPage=page, saved=boxes;
    const label=n=>measure.options[n-1]?.text ?? String(n);
    chooseRepairRow(savedRows(boxes,page),page,label,row=>{
      if (version!==generation || page!==selectedPage || !editing || boxes!==saved || proposals) return;
      repairRow=row;
      proposals=row.map(entry=>entry.box);
      measure.value=String(row[0].number);
      action.value='split';
      byId('replace-label').hidden=true;
      describeReview();
      action.focus({preventScroll:true});
    });
  };
  function repairPlan() {
    return planRowRepair(boxes,repairRow,proposals,Number(measure.value),measure.length,
      n=>measure.options[n-1]?.text ?? String(n));
  }
  let selectingArea=false, scanArea=null;
  let selectedAreas=null;
  const selectAreas=byId('select-areas'),scanAreas=byId('scan-areas'),undoArea=byId('undo-area');
  let scoreReview=null;
  const pagesRoot=byId('pages'), showIssue=byId('show-issue');
  const renderCorrections=scanReviewControls({byId,pagesRoot,scroll,goPage,refresh(){
    proposals=scoreReview.pages[page-1];
    describeReview();
  }});
  const reader=readingPages(scroll,pagesRoot,jumpToMeasure,number=>{
    if(number===page || view.hidden || repeatControls?.active())return;
    if(editing){
      if((!proposals || (scoreReview && !scoreReview.correcting)) && !drag && !find.disabled && !sheet.querySelector(':active'))goPage(number,false);
    } else {page=number;pageSelect.value=String(number);}
  },message,!recording);
  function selectedLayout() {
    if (visitMapping || !printLayout) return null;
    const track=practiceTrackKey(state);
    const beats=state.tracks.length===2 && printLayout.pair?.get(track);
    if (beats) return {...printLayout,beats};
    return track?.includes(',') ? null : printLayout;
  }
  function confirmClear(question, details) {
    if (!attachedFile || !window.confirm(question+'\n\n'+details+'\n\n'+state.currentScoreFile.fileName+'\n'+attachedFile.name)) return false;
    if (mode==='notation') mode='pdf';
    return true;
  }
  const positions = recording ? null : initPdfPositions(state,reader,{
    ...positionTools, message, populate, layout:selectedLayout, confirmClear,
    current:()=>({pdf,boxes,editing,page,generation,file:attachedFile,mapping:visitMapping,
      number:editing ? Number(measure.value) || 1 : current ?? 1}),
    pause(){closeMenu();positionTools.pause();},
    clearBoxes(){boxes={};clearVisitSelection();},
    // Visibility does not change box geometry or break an active tie hold.
    saveVisibility(){saveBoxes();sync();},
    commit(){
      saveBoxes();
      if (editing) setEditing(false);
      else populate();
      current=undefined;
      sync();
    }
  });
  const beatGuide = recording ? null : createPdfBeatGuide(state,reader,liveBeatColor,positions.savedHead);
  let beatSource, printLayout;
  let layoutQueued=false;
  function layoutChanged() {
    if (recording || layoutQueued) return;
    layoutQueued=true;
    queueMicrotask(()=>{
      layoutQueued=false;
      view.dispatchEvent(new Event('pdf-layout-change'));
    });
  }
  function pitchGaugeBounds(measureNumber,originalVisit) {
    if (recording || !pdf || view.hidden || editing) return null;
    const tick=state.mode==='wait' ? trainerState?.currentEvent?.startTick ?? state.tickPosition : state.tickPosition;
    const number=pitchGaugeMeasure(measureNumber,originalVisit,state.playbackTimeline?.measures,visitMapping,tick);
    return reader.pitchGaugeBounds(number);
  }
  function populate() {
    const timeline=state.playbackTimeline, track=practiceTrackKey(state), layout=selectedLayout();
    if (!recording && pdf && (beatSource?.timeline!==timeline || beatSource?.track!==track ||
        beatSource?.mapping!==visitMapping)) {
      if (beatSource && beatSource.track!==track) {
        clearVisitSelection();
        current=undefined;
      }
      beatSource={timeline,track,mapping:visitMapping,rows:guitarBeatRows(timeline,track,visitMapping,!!layout?.pair)};
    }
    reader.populate(boxes,boxElement,n=>printedMeasure(state.score,n),positions?.anchors(),beatSource?.rows,
      layout?.beats);
    if (pdf) layoutChanged();
  }
  function extendNumbers(last) {
    while(measure.length<last) {
      const number=String(measure.length+1);
      measure.add(new Option(number,number));
    }
  }

  let statusTimer;
  function message(text, transient=false) {
    clearTimeout(statusTimer);
    const status = byId('status');
    status.textContent = text;
    status.hidden = !text;
    if(transient)statusTimer=setTimeout(()=>message(''),4000);
  }
  function updateAttachStatus(text) {
    attachStatus.textContent = text;
    attachStatus.hidden = !text;
  }
  function updateMarkingHint(){
    if(recording)return;
    const button=byId('view-button'),unmarked=Boolean(pdf && !Object.keys(boxes).length);
    button.toggleAttribute('data-unmarked',unmarked);
    button.title=unmarked?'No PDF measures marked. Choose View → Mark measures.':'Score view';
    if(unmarked)button.setAttribute('aria-description',button.title);
    else button.removeAttribute('aria-description');
  }
  function saveBoxes() {
    updateMarkingHint();
    positions?.refresh();
    const markers=positions?.data(), corrections=repeatControls?.data();
    if(attachedHash && saveLibraryBoxes){
      const version=generation;
      saveLibraryBoxes(state.currentScoreFile.hash,attachedHash,structuredClone(boxes),visitMapping?.slice(),markers,state.currentScoreFile.copyId,corrections).catch(()=>{
        if(version===generation)message('Could not update the PDF markings in your library. Try Save to Library again.');
      });
    }
    if(recording) {
      extendNumbers(Math.max(0,...Object.keys(boxes).map(Number))+1);
      recording.boxesChanged(boxes);
    }
    try { if (!key) throw Error(); localStorage.setItem(key, JSON.stringify(visitMapping || markers ? {boxes,mapping:visitMapping,markers,corrections}:boxes)); }
    catch { showProgress(false);message('Boxes are available for this session. This browser could not save them.');return; }
    showProgress(true);
  }
  function boxElement(box, active, interactive=false) {
    const el = document.createElement(interactive?'button':'div');
    if(interactive) el.type='button';
    el.className = active ? 'pdf-box current' : 'pdf-box';
    for (const [style, field] of [['left','x'],['top','y'],['width','w'],['height','h']]) el.style[style] = (box[field] * 100) + '%';
    return el;
  }
  function suggestedBox(box,index){
    const saved=boxes[measure.options[index]?.value];
    return scoreReview && !scoreReview.batch && saved?.page===box.page && !scoreReview.edited.has(box)?saved:box;
  }
  function proposalStart(){
    return scoreReview?scoreReview.firsts[page-1]:measure.selectedIndex;
  }
  function paintBoxes(reveal = false) {
    if (!editing) {
      if (!view.hidden) {
        renderPage();
        reader.update(current,tapCue,loopMeasures,reveal && state.ui.autoScroll,scrollSpace?.value);
      }
      return;
    }
    overlay.replaceChildren();
    heightScope.closest('label').hidden=true;
    if(scanArea && scanArea.page===page){
      const outline=boxElement(scanArea,false);
      outline.className='pdf-scan-area';
      overlay.append(outline);
    }
    if(scoreReview && !scoreReview.correcting)return;
    const selected = Number(measure.value);
    const first=proposalStart();
    const entries = proposals ? proposals.map((box,i)=>[Number(measure.options[first+i]?.value),suggestedBox(box,first+i)]) : Object.entries(boxes);
    const visible=[];
    const adjustable=!selectingArea && !selectedAreas && (proposals ? action.value==='draw' : tool.value==='draw');
    for (const [i,[number, box]] of entries.entries()) {
      if (box?.page !== page) continue;
      const active = Number(number) === selected;
      const el = boxElement(box, active);
      const label=Number.isFinite(Number(number)) ? printedMeasure(state.score, Number(number)) : '—';
      el.textContent = label;
      overlay.append(el);
      if (adjustable) visible.push({index:i,number,box,el,label,area:scanArea});
    }
    if (visible.length) {
      heightScope.closest('label').hidden=false;
      boxHandles(sheet,overlay,visible,{wholeRow:heightScope.value==='row',draft:!!proposals},changes=>{
        for (const {index,number,box} of changes) {
          if (proposals) {
            proposals[index]=box;
            scoreReview?.edited.add(box);
          } else boxes[number]=box;
        }
        if (proposals) describeReview();
        else { saveBoxes(); paintBoxes(); }
      });
    }
    repairButton.disabled=find.disabled || !Object.values(boxes).some(box=>box.page===page);
    byId('remove').disabled = !boxes[measure.value];
  }
  function clearVisitSelection(){
    noteVisit=null;byId('position').hidden=true;
    if(!recording)byId('pass-label').hidden=true;
  }
  function jumpToMeasure(number,preferred=null) {
    if(recording){recording.seek(number);return;}
    if(repeatControls.chooseBox(number))return;
    const visits=state.playbackTimeline.measures;
    const eligible=eligiblePdfVisits(visits,number,loopRange,practiceTimingPlan(state),visitMapping);
    const visit=preferred===null?nearestPdfVisit(eligible,state.tickPosition):eligible.find(v=>v.playbackMeasureIndex===preferred);
    if(!visit) {
      clearVisitSelection();
      if(!state.media.preview && !visits.some(v=>printedBoxForVisit(v,visitMapping)===number))
        message('This printed measure isn’t linked to a score measure.');
      else if(loopMeasures && !loopMeasures.has(number))
        message('This measure is outside the loop.');
      else message('This measure has no timing in the active recording.');
      return;
    }
    message('');
    if(!seek(visit.startTick,mode==='split' ? visit : null)) {message('Playback could not move to this measure.');return;}
    noteVisit=visit;
    const pass=byId('pass');
    byId('pass-label').hidden=eligible.length<2;
    if(eligible.length>1){
      pass.replaceChildren(...eligible.map(v=>new Option('Playback measure '+(v.playbackMeasureIndex+1)+(v.occurrence>1?' (pass '+v.occurrence+')':''),v.playbackMeasureIndex)));
      pass.value=String(visit.playbackMeasureIndex);
      pass.onchange=()=>{closeMenu();jumpToMeasure(number,Number(pass.value));};
    }
    note.replaceChildren(new Option('Measure start',String(visit.startTick)));
    const events=state.expectedEvents.filter(e=>e.startTick>=visit.startTick && e.startTick<visit.endTick);
    for(const [i,event] of events.entries()) note.add(new Option('Note '+(i+1)+' · '+expectedPdfNotes(event),String(event.startTick)));
    byId('position').hidden=!events.length;
  }
  note.onchange=()=>{
    if(!noteVisit)return;
    closeMenu();
    seek(Number(note.value),mode==='split' ? noteVisit : null);
    scroll.focus({preventScroll:true});
  };
  function reviewControls() {
    positions?.block(!!scoreReview || !!repairRow || !!proposals || selectingArea || !!selectedAreas || find.disabled);
    byId('review').hidden=!proposals;
    find.hidden=findPage.hidden=!!proposals || selectingArea || !!selectedAreas;
    findArea.hidden=!!proposals || !!selectedAreas;
    selectAreas.hidden=!!proposals || selectingArea;
    selectAreas.disabled=!selectedAreas && find.disabled;
    selectAreas.textContent=selectedAreas?'Cancel area selection':'Select multiple areas';
    scanAreas.hidden=undoArea.hidden=!selectedAreas;
    scanAreas.disabled=undoArea.disabled=!selectedAreas?.length || find.disabled;
    scanAreas.textContent=selectedAreas?.length?'Find measures in '+selectedAreas.length+(selectedAreas.length===1?' area':' areas'):'Find measures';
    findArea.textContent=selectingArea?'Cancel area selection':'Find in selected area';
    findArea.setAttribute('aria-pressed',String(selectingArea));
    useScore.hidden=!scoreReview;
    useScore.textContent=scoreReview?.batch?'Use area boxes':'Use score boxes';
    const overview=scoreReview && !scoreReview.correcting;
    byId('correct-page').hidden=!overview;
    byId('use').hidden=!!overview;
    byId('use').textContent=scoreReview?.batch?'Review selected areas':scoreReview?'Review whole score':scanArea?'Use area boxes':'Use page boxes';
    action.closest('label').hidden=!!overview;
    measure.closest('label').hidden=!!overview && !scoreReview.batch;
    sheet.hidden=!editing || !!overview;
    mark.hidden=!!scoreReview;
    byId('remove').hidden=!!proposals || selectingArea || !!selectedAreas;
    byId('number-label').textContent=selectedAreas || scoreReview?.batch?'Selection starts at':proposals?'First measure':'Measure';
    repairButton.hidden=!!recording || find.hidden;
    tool.closest('label').hidden=progress.hidden=repairButton.hidden;
    if(repairButton.hidden)tool.value='draw';
    repairButton.disabled=find.disabled || !Object.values(boxes).some(box=>box.page===page);
    if (repairRow) {
      byId('use').textContent='Save row repair';
      mark.hidden=true;
    }
    pageSelect.disabled=!!repairRow;
    for (const option of action.options) option.disabled=!!repairRow && !['split','join'].includes(option.value);
  }
  function endReview() {
    repairRow=null;
    scanVersion++; proposals=null;scoreReview=null;selectingArea=false;scanArea=null;selectedAreas=null;
    find.disabled=findPage.disabled=findArea.disabled=false;replace.checked=false;
    showIssue.hidden=true;
    renderCorrections(null);
    markScanIssue(pagesRoot,null);
    pagesRoot.querySelectorAll('.pdf-review-boxes, .pdf-selected-area').forEach(el=>el.remove());
    reviewControls();
  }
  function describeReview() {
    if(scoreReview)scoreReview.pages[page-1]=proposals;
    if(scoreReview){
      let next=scoreReview.start ?? 0;
      scoreReview.firsts=scoreReview.pages.map((group,i)=>{
        const start=scoreReview.starts[i] ?? next;next=start+group.length;return start;
      });
      if(recording)extendNumbers(Math.max(...scoreReview.firsts.map((n,i)=>n+scoreReview.pages[i].length))+1);
      measure.selectedIndex=scoreReview.batch?scoreReview.start:Math.min(proposalStart(),measure.length-1);
    }
    const all=scoreReview?scoreReview.pages.flat():proposals;
    if(recording && !scoreReview)extendNumbers(measure.selectedIndex+all.length+1);
    reviewControls();
    const label=number=>measure.options[number-1]?.text ?? String(number);
    const instructions={draw:'Drag ↔ to move an edge. Tap a shared ↔ for a gap. Drag in blank space to add a box or inside one to redraw it.',
      split:'Click the missing barline inside a box.',join:'Click the first of two boxes on the same line.',remove:'Click the extra box.'};
    if (repairRow) {
      const plan=repairPlan();
      byId('use').disabled=!!plan.error || !plan.affected?.size;
      message((plan.error || plan.summary)+' '+instructions[action.value]);
      paintBoxes();
      return;
    }
    if(scoreReview){
      const {error}=planScoreBoxes(boxes,scoreReview,measure.length,label);
      useScore.disabled=!!error;
      byId('use').disabled=false;
      const {layout,pages,firsts}=scoreReview;
      // Compare the geometry the player sees, including protected hand edits.
      const hint=layout && findScanHint(layout,pages.map((group,i)=>
        group.map((box,j)=>suggestedBox(box,firsts[i]+j))),label);
      scoreReview.hint=hint;
      showIssue.hidden=!hint;
      const summary=all.length+' boxes '+(scoreReview.batch?'in the selected areas. ':'across '+pdf.numPages+' pages. ')+scoreReview.notice;
      const warning=[hint?.message,error].filter(Boolean).join(' ');
      drawScoreReview();
      markScanIssue(pagesRoot,hint);
      const changes=renderCorrections(scoreReview,!scoreReview.correcting,label);
      if(!scoreReview.correcting){
        message(summary+changes+(warning || 'Scroll to review. Choose Correct this page to edit, or '+useScore.textContent+' to save.'));
      } else {
        message(hint ? warning : summary+proposals.length+' boxes on this page. '+(error?error+' ':'')+instructions[action.value]);
      }
    } else {
      // An additive page scan skips saved marks. Replacements and excerpts must protect them.
      const protectedBoxes=scanArea || replace.checked?boxes:{};
      const error=pageNumberingError(protectedBoxes,measure.selectedIndex,proposals,measure.length,label,!!scanArea);
      byId('use').disabled=!proposals.length || !!error;
      message(proposals.length+(scanArea?' boxes in the selected area. ':' boxes on this page. ')+(error?error+' ':'')+instructions[action.value]);
    }
    paintBoxes();
  }
  function drawScoreReview(){
    const existing=Object.entries(boxes);
    for(const node of pagesRoot.children){
      const number=Number(node.dataset.page),suggested=scoreReview.pages[number-1];
      let index=scoreReview.firsts[number-1];
      let layer=node.querySelector('.pdf-review-boxes');
      if(!layer){layer=document.createElement('div');layer.className='pdf-review-boxes';node.append(layer);}
      layer.replaceChildren();
      if(number===page && scoreReview.correcting)continue;
      const drawn=new Set();
      for(const box of suggested){
        const option=measure.options[index++];
        const el=boxElement(suggestedBox(box,index-1),false);
        el.textContent=option?printedMeasure(state.score,Number(option.value)):'—';
        layer.append(el);
        if(option)drawn.add(option.value);
      }
      for(const [n,box] of existing){
        if(box.page!==number || drawn.has(n))continue;
        const el=boxElement(box,false);el.textContent=printedMeasure(state.score,Number(n));layer.append(el);
      }
    }
  }
  async function scan(wholeScore,area=null){
    const version=++scanVersion;
    const active=()=>version===scanVersion;
    positions?.block(true);
    find.disabled=findPage.disabled=findArea.disabled=true;message('Finding measure boxes…');
    selectAreas.disabled=!selectedAreas;
    scanAreas.disabled=undoArea.disabled=true;
    try {
      const {detectPdfPage,detectPdfScore}=await import('./pdf-measure-detection.js');
      if(!active())return;
      if(wholeScore){
        const batch=!!selectedAreas;
        const layout=batch ? null : printLayout;
        const result=await detectPdfScore(pdf,active,(n,total)=>
          message((batch?'Finding measures in area ':'Finding boxes on page ')+n+' of '+total+'…'),selectedAreas);
        if(!result || !active())return;
        const {pages,empty}=result;
        const notice=empty.length?(batch?'No boxes found in selected areas ':'No boxes found on pages ')+empty.join(', ')+'. ':'';
        const remaining=pages.filter(boxes=>boxes.length);
        if(!remaining.length){
          message(batch?'No measures found. Undo an area and redraw it around complete staves and barlines.':'No measure boxes found in this score. Draw a box to mark a measure.');
          return;
        }
        const start=batch?measure.selectedIndex:0;
        goPage(remaining[0][0].page);
        selectedAreas=null;
        pagesRoot.querySelectorAll('.pdf-selected-area').forEach(el=>el.remove());
        scoreReview={pages,layout,notice,batch,start,starts:[],correcting:false,edited:new WeakSet()};
        if(layout)prepareScanReview(scoreReview,layout,boxes);
        proposals=scoreReview.pages[page-1];
        byId('replace-label').hidden=true;replace.checked=false;action.value='draw';describeReview();
        return;
      }
      const selectedPage=page;
      const result=await detectPdfPage(await pdf.getPage(selectedPage),selectedPage,area);
      if(!active())return;
      if(area && !result.length){
        message('No measures found. Drag another area around the complete staff and its barlines.');
        return;
      }
      selectingArea=false;
      const mapped=Object.keys(boxes).filter(n=>boxes[n].page===page);
      byId('replace-label').hidden=!!area || !mapped.length;
      if(!area && mapped.length) measure.value=String(Math.min(...mapped.map(Number)));
      proposals=result;action.value='draw';describeReview();
    } catch(error) {if(active())message('Could not detect boxes. You can scan an individual page or draw its boxes. '+error.message);}
    finally {if(active()){
      find.disabled=findPage.disabled=findArea.disabled=selectAreas.disabled=false;
      reviewControls();
    }}
  }
  find.onclick=()=>scan(true);
  findPage.onclick=()=>scan(false);
  const areaPrompt='Drag around the staves and barlines you want to mark on one page.';
  findArea.onclick=()=>{
    selectingArea=!selectingArea;scanArea=null;cancelDrag();
    reviewControls();paintBoxes();message(selectingArea?areaPrompt:'Area selection canceled.');
  };
  const batchPrompt='Draw a rectangle for each passage. Pages follow printed order. On each page, draw the passages in song order.';
  selectAreas.onclick=()=>{
    cancelDrag();
    if(selectedAreas){endReview();message('Area selection canceled.');}
    else {selectedAreas=[];reviewControls();message(batchPrompt);}
    paintBoxes();
  };
  undoArea.onclick=()=>{
    selectedAreas.pop();
    pagesRoot.querySelector('[data-area-index="'+selectedAreas.length+'"]')?.remove();
    reviewControls();message(batchPrompt);
  };
  scanAreas.onclick=()=>scan(true);
  function addSelectedArea(box){
    if(selectedAreas.some(a=>a.page===box.page && a.x<box.x+box.w && box.x<a.x+a.w && a.y<box.y+box.h && box.y<a.y+a.h)){
      message('That rectangle overlaps a selected area. Draw separate rectangles so each passage is counted once.');return;
    }
    const outline=boxElement(box,false);
    outline.className='pdf-scan-area pdf-selected-area';
    outline.dataset.areaIndex=selectedAreas.length;
    selectedAreas.push(box);
    outline.textContent='Area '+selectedAreas.length;
    sheet.parentElement.append(outline);
    reviewControls();message(batchPrompt);
  }
  showIssue.onclick=()=>{
    if(!scoreReview?.hint)return;
    goPage(scoreReview.hint.page,false);
    revealScanIssue(pagesRoot,scroll);
  };
  byId('correct-page').onclick=()=>{
    scoreReview.correcting=true;reader.placeEditor(page,sheet);action.value='draw';describeReview();
    if(scoreReview.hint?.page===page)revealScanIssue(pagesRoot,scroll);
    action.focus({preventScroll:true});
  };
  byId('cancel').onclick=()=>{endReview();message('Unaccepted suggestions discarded.');paintBoxes();};
  // Introduce automatic markers when the first boxes are ready, without
  // adding a permanent hint to the menu or replacing a scan warning.
  let startedWithoutBoxes=false;
  function beatHint() {
    return startedWithoutBoxes && !recording && byId('show-beats').checked && !byId('marker-controls').hidden
      ? 'Beat markers appear above the music. Adjust them in Scores → PDF.' : '';
  }
  useScore.onclick=()=>{
    if(!scoreReview || useScore.disabled)return;
    const {boxes:next}=planScoreBoxes(boxes,scoreReview,measure.length);
    if(!next)return;
    const added=Object.keys(next).length-Object.keys(boxes).length,notice=scoreReview.notice;
    boxes=next;setEditing(false);current=undefined;sync();
    const hint=!notice && beatHint();
    const summary=hint ? added+(added===1?' measure marked. ':' measures marked. ')+hint
      : added+' new measure boxes. '+Object.keys(boxes).length+' mapped in the score. '+notice;
    message(summary,!recording && !notice);
    saveBoxes();
    scroll.focus({preventScroll:true});
  };
  action.onchange=replace.onchange=describeReview;
  byId('use').onclick=()=>{
    if(scoreReview){
      scoreReview.correcting=false;describeReview();byId('correct-page').focus({preventScroll:true});return;
    }
    if(!proposals || byId('use').disabled)return;
    if (repairRow) {
      const plan=repairPlan();
      if (plan.error) return;
      applyRowPlan(plan);
      const summary=plan.summary;
      endReview();
      message(summary);saveBoxes();paintBoxes();sync();
      return;
    }
    const count=proposals.length, first=measure.selectedIndex;
    const replacing=replace.checked;
    let added=0;
    const numbers=proposals.map((_,i)=>measure.options[first+i].value);
    if(replacing) {
      const next=replacePageBoxes(boxes,page,numbers,proposals);
      if(!next)return;
      boxes=next;
    } else proposals.forEach((box,i)=>{
      if(!boxes[numbers[i]]) {boxes[numbers[i]]=box;added++;}
    });
    endReview();
    measure.selectedIndex=Math.min(measure.options.length-1,first+count);
    const summary=replacing?count+' boxes replaced on page '+page+'. ':added+' new boxes saved on page '+page+'. '+(added<count?'Existing mappings were kept. ':'');
    message(summary+'Select another area or page, or choose Done marking.');
    saveBoxes();paintBoxes();sync();
  };
  function cancelDrag() {
    drag = null;
    overlay.querySelector('.drawing')?.remove();
  }
  function renderPage() {
    if (!pdf || view.hidden || !scroll.clientWidth) return;
    const zoom = recording ? state.ui.zoomPercent : state.ui.pdfZoomPercent;
    const resized = reader.resize(Math.max(1, Math.round(scroll.clientWidth * zoom / 100)));
    if (resized && repeatControls?.active())repeatControls.refresh();
    else if (resized && !recording && !editing && state.ui.autoScroll) reader.revealMeasure(current,scrollSpace.value);
    if (resized) layoutChanged();
  }
  function goPage(number, scrollToPage=true) {
    if(scoreReview){
      cancelDrag();page=number;pageSelect.value=String(page);
      proposals=scoreReview.pages[page-1];reader.placeEditor(page,sheet);
      if(scoreReview.correcting)describeReview();
      if(scrollToPage)reader.jump(page);
      return;
    }
    if(page!==number && selectedAreas)cancelDrag();
    else if(page!==number) {
      const keepSelecting=selectingArea;
      endReview();cancelDrag();
      selectingArea=keepSelecting;reviewControls();message(selectingArea?areaPrompt:'');
      clearVisitSelection();
      if(editing) {
        const mapped=Object.entries(boxes);
        const onPage=mapped.filter(([,b])=>b.page===number).map(([n])=>Number(n));
        const before=mapped.filter(([,b])=>b.page<number).map(([n])=>Number(n));
        const first=onPage.length?Math.min(...onPage):before.length?Math.max(...before)+1:null;
        if(first!==null && Array.from(measure.options).some(o=>Number(o.value)===first))measure.value=String(first);
      }
    }
    page = number;
    pageSelect.value = String(page);
    if(editing) {reader.placeEditor(page,sheet);paintBoxes();}
    if(scrollToPage)reader.jump(page);
  }
  function setEditing(value) {
    if(!value)temporaryPdf=false;
    if (value) startedWithoutBoxes=!Object.keys(boxes).length;
    if (value && !editing) heightScope.value='measure';
    tool.value='draw';
    progress.textContent='';
    editing = value;
    if(readingControls)toolbar.hidden=!editing;
    endReview();clearVisitSelection();
    cancelDrag();
    mark.textContent = editing ? 'Done marking' : 'Mark measures';
    mark.setAttribute('aria-pressed', String(editing));
    byId('edit').hidden = !editing;
    sheet.hidden=!editing;
    pagesRoot.classList.toggle('marking',editing);
    if(editing) {
      reader.placeEditor(page,sheet);
      layoutChanged();
    } else {
      overlay.replaceChildren();
      populate();
    }
    sheet.classList.toggle('mapping', editing);
    message(editing ? !recording ? 'Draw measures or whole rows. Choose Split at click to add barlines. Drag ↔ or ↕ to resize.' : 'Drag ↔ to move an edge or ↕ for height. Tap a shared ↔, then drag the arrows apart for a gap or together to close it.' : '');
    paintBoxes();
  }
  function sync(trainer = trainerState) {
    trainerState = trainer;
    if(recording) {
      if(!pdf || view.hidden)return;
      const number=recording.current(), range=recording.loop();
      const cue=number===null ? recording.selectedMeasure() : null;
      if(current!==number || loopRange!==range || tapCue!==cue) {
        current=number;tapCue=cue;loopRange=range;loopMeasures=range?.measures;
        paintBoxes(true);
      }
      renderPage();return;
    }
    positions.sync();
    const canAttach = Boolean(state.currentScoreFile && state.playbackTimeline?.measures.length);
    attach.hidden = !canAttach;
    if (attach.disabled === canAttach) attach.disabled = !canAttach;
    if (cleanup.disabled !== state.media.editing) cleanup.disabled = state.media.editing;
    const shownMode=repeatControls.active()?'split':temporaryPdf?'pdf':mode;
    if (display(pdf && !state.media.editing ? shownMode : null,mode)) layoutChanged();
    const shown = !view.hidden;
    const showTools=Boolean(pdf && !state.media.editing);
    if(readingControls.hidden===showTools)readingControls.hidden=displayControls.hidden=clearControls.hidden=!showTools;
    if (!pdf) return;
    const event = trainer?.currentEvent;
    const waiting = state.mode === 'wait';
    const tick = waiting && event ? event.startTick : state.tickPosition;
    const outside = outsideRecordingScore(state);
    const visit = outside ? null : playbackVisitAt(state.playbackTimeline?.measures, tick);
    currentVisit=visit?.playbackMeasureIndex ?? 0;
    const number = visit ? printedBoxForVisit(visit, visitMapping) : null;
    const label = !number ? '' : 'Measure ' + printedMeasure(state.score, number) + (!boxes[number] && !positions.anchors()[number] ? ' · Unmarked' : '');
    if (startMarking.title !== label) startMarking.title = label;
    const range=state.practiceLoop?.enabled ? state.practiceLoop.range : null;
    const changedRange=range!==loopRange;
    if(changedRange) {
      loopRange=range;
      loopMeasures=range?new Set(state.playbackTimeline.measures.filter(v=>v.startTick<range.endTick && v.endTick>range.startTick).map(v=>printedBoxForVisit(v,visitMapping))):null;
    }
    const playing = !outside && !state.media.editing && !state.countInActive &&
      (waiting ? trainer?.active && ['waiting','seeking','settling'].includes(trainer.phase) : state.isPlaying && !trainer?.sessionCompleted);
    const follow=shown && !editing && state.ui.autoScroll;
    const beat=beatGuide.sync(trainer, visit, tick, visitMapping, loopMeasures, playing, follow);
    positions.cursor(visit,number,shown && !editing && !state.countInActive ? beat : null,follow,playing);
    if (!shown) {current = undefined;return;}
    if(noteVisit && (tick<noteVisit.startTick || tick>=noteVisit.endTick || state.isPlaying || changedRange))clearVisitSelection();
    if (current !== number || changedRange) {
      current = number;
      paintBoxes(true);
    }
    renderPage();
  }
  function reset() {
    generation++;
    beatSource=printLayout=null;
    attachedFile=attachedHash=null;
    if(!recording) attach.textContent='Attach PDF or images…';
    visitMapping=null;repeatControls?.reset();
    beatGuide?.clear();
    reader.clear();
    documentTask?.destroy(); documentTask = null;
    pdf = null; key = null; boxes = {}; mode = 'pdf'; current = null;loopRange=null;loopMeasures=null;
    updateMarkingHint();
    positions?.reset();
    onDocumentChange?.(null);
    file.value = '';
    setEditing(false); updateAttachStatus(''); sync(null);
  }
  async function open(selected,savedBoxes=null,savedMapping=null,savedMarkers=null,lessonMap=null,savedCorrections=null) {
    const score = state.currentScoreFile, version = ++generation;
    if(pdf){endReview();paintBoxes();}
    let task;
    try {
      updateAttachStatus('Opening PDF…');
      const [lib, bytes] = await Promise.all([import('../assets/vendor/pdfjs/build/pdf.min.mjs'), selected.arrayBuffer()]);
      if (version !== generation) return;
      const hash = (recording || score?.hash) && await fingerprint(bytes);
      // PDF.js can transfer the input buffer to its worker. Keep an independent
      // immutable file for an explicit Save to Library.
      const libraryFile=recording?null:new File([bytes],selected.name,{type:'application/pdf'});
      lib.GlobalWorkerOptions.workerSrc = new URL('build/pdf.worker.min.mjs', assets).href;
      task = lib.getDocument({data:new Uint8Array(bytes), wasmUrl:new URL('wasm/', assets).href, cMapUrl:new URL('cmaps/', assets).href,
        cMapPacked:true, standardFontDataUrl:new URL('standard_fonts/', assets).href, iccUrl:new URL('iccs/', assets).href, isEvalSupported:false});
      const loaded = await task.promise;
      if (version !== generation || score !== state.currentScoreFile) { await task.destroy(); return; }
      const storageKey=recording?'gts.pdf.recording.boxes.v1.'+recording.storageId(hash,selected):hash && 'gts.pdf.v1.'+editionKey(score)+'.'+hash;
      let mapping;
      try {mapping=JSON.parse(localStorage.getItem(storageKey));} catch { /* Session-only. */ }
      // A deliberately empty map is still a known score/PDF pair.
      const knownPair=savedBoxes!=null || mapping!=null;
      mapping||={};
      if(savedBoxes)mapping=savedBoxes;
      else if(!recording && mapping.boxes){savedMapping=mapping.mapping;savedMarkers=mapping.markers;savedCorrections=mapping.corrections;mapping=mapping.boxes;}
      // Respect local edits, including a deliberately cleared pair. Incoming
      // positions stay in memory until the player explicitly saves or edits.
      const incoming=lessonMap && !knownPair && !recording
        ? lessonPdfLayout(lessonMap,score?.hash,hash,state.score.masterBars.length,loaded.numPages) : null;
      if (incoming) mapping=incoming.boxes;
      const missedPages=[];
      if(recording?.autoFind() && !Object.keys(mapping).length) {
        const {detectPdfPage}=await import('./pdf-measure-detection.js');
        let number=1;
        for(let i=1;i<=loaded.numPages;i++) {
          if(version!==generation){await task.destroy();return;}
          updateAttachStatus('Finding measure boxes on page '+i+' of '+loaded.numPages+'…');
          let found=[];
          try {found=await detectPdfPage(await loaded.getPage(i),i);} catch { /* Page can still be marked by hand. */ }
          if(!found.length)missedPages.push(i);
          for(const box of found)mapping[number++]=box;
        }
        if(version!==generation){await task.destroy();return;}
      }
      const [pages,layout]=await Promise.all([
        Promise.all(Array.from({length:loaded.numPages},(_,i)=>loaded.getPage(i+1))),
        recording ? null : scoreScanLayout(score,state.score.masterBars.length)
      ]);
      if(version!==generation){await task.destroy();return;}
      documentTask?.destroy(); documentTask = task;
      beatGuide?.clear();
      reader.load(pages);
      pdf = loaded; page = 1; current = undefined;
      printLayout=layout;
      key=storageKey;boxes=mapping;
      updateMarkingHint();
      visitMapping=null;loopRange=undefined;
      if(!recording) attach.textContent='Detach PDF or images';
      attachedFile=libraryFile ?? selected;attachedHash=libraryFile?hash:null;
      if (scrollSpace) {
        scrollSpace.value='standard';
        try {
          const saved=hash && localStorage.getItem('gts.pdf.scrollSpace.'+hash);
          if (saved==='compact' || saved==='extra') scrollSpace.value=saved;
        } catch { /* Keep the default when storage is unavailable. */ }
      }
      pageSelect.replaceChildren();
      for (let i = 1; i <= pdf.numPages; i++) pageSelect.add(new Option(String(i), String(i)));
      measure.replaceChildren();
      if(recording) {
        view.hidden=false;
        cleanup.hidden=false;
        recording.opened(hash,selected.name,boxes,selected);
        saveBoxes();
      } else {
        const visits=state.playbackTimeline.measures,limit=state.score.masterBars.length;
        for(let number=1;number<=limit;number++)measure.add(new Option(printedMeasure(state.score,number),String(number)));
        if(Array.isArray(savedMapping) && savedMapping.length===visits.length &&
          savedMapping.every(n=>n===null || Number.isSafeInteger(n) && n>=1 && n<=limit))visitMapping=savedMapping;
        resetOrder(savedCorrections);
      }
      const placed=positions?.reset(savedMarkers,hash,incoming);
      mode = 'pdf'; temporaryPdf=false; updateAttachStatus(''); closeMenu();
      setEditing((recording || !knownPair) && !Object.keys(boxes).length && !positions?.hasAny()); sync();
      onDocumentChange?.({document:loaded,hash,fileName:selected.name});
      if(recording && Object.keys(boxes).length)message(Object.keys(boxes).length+' measure boxes across '+loaded.numPages+' pages. Choose Mark measures to review them.');
      if(missedPages.length)message('Check pages '+missedPages.join(', ')+'. No boxes found there. Use Mark measures to check numbering and draw any missing boxes.');
      if (lessonMap) return {summary:knownPair ? 'Kept existing PDF markings.' :
        incoming ? Object.keys(boxes).length+' measure boxes and '+placed+' note positions.' :
        'PDF positions did not match these files.'};
      return true;
    } catch (error) {
      await task?.destroy();
      if (version === generation) {
        updateAttachStatus('Could not open this PDF. ' + error.message);
        return false;
      }
    }
  }
  function point(event) {
    const rect = sheet.getBoundingClientRect();
    const clamp = n => Math.max(0, Math.min(1, n));
    return {x:clamp((event.clientX - rect.left) / rect.width), y:clamp((event.clientY - rect.top) / rect.height)};
  }
  function startBox(event) {
    if (!editing || (find.disabled && !proposals) || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    const start=point(event);
    const first=proposalStart();
    const hit=proposals?.findIndex((box,i)=>{
      const b=suggestedBox(box,first+i);
      return start.x>=b.x && start.x<=b.x+b.w && start.y>=b.y && start.y<=b.y+b.h;
    }) ?? -1;
    drag = {id:event.pointerId, start, hit};
    sheet.setPointerCapture(event.pointerId);
  }
  sheet.onpointerdown=startBox;
  pagesRoot.addEventListener('pointerdown',event=>{
    if(!editing || repeatControls?.active() || sheet.contains(event.target) || event.button!==0 || !event.isPrimary)return;
    const number=Number(event.target.closest('[data-page]')?.dataset.page);
    if(!number || number===page || proposals || drag || find.disabled)return;
    goPage(number,false);
    startBox(event);
  });
  sheet.onpointermove = event => {
    if (drag?.id !== event.pointerId || (proposals ? action.value : tool.value)!=='draw') return;
    overlay.querySelector('.drawing')?.remove();
    const box = measureBox(page, drag.start, point(event));
    if (box) {
      const el = boxElement(box, true);
      if(selectingArea || selectedAreas)el.className='pdf-scan-area';
      el.classList.add('drawing');overlay.append(el);
    }
  };
  sheet.onpointerup = event => {
    if (drag?.id !== event.pointerId) return;
    const end=point(event), box = measureBox(page, drag.start, end);
    const {hit,start}=drag;
    cancelDrag();
    if(selectedAreas){
      if(box)addSelectedArea(box);
      return;
    }
    if(selectingArea){
      if(box){scanArea=box;paintBoxes();scan(false,box);}
      return;
    }
    if(proposals) {
      const first=proposalStart(),visibleBoxes=proposals.map((b,i)=>suggestedBox(b,first+i));
      const originals=new Map(visibleBoxes.map((b,i)=>[b,proposals[i]]));
      proposals=editPageBoxes(visibleBoxes,hit,action.value,end.x,box).map(b=>{
        if(originals.has(b))return originals.get(b);
        scoreReview?.edited.add(b);return b;
      });
      describeReview();return;
    }
    if(tool.value!=='draw'){editDivider(start,end);return;}
    if (!box) return;
    boxes[measure.value] = box;
    saveBoxes();
    measure.selectedIndex = Math.min(measure.selectedIndex + 1, measure.options.length - 1);
    paintBoxes(); sync();
  };
  sheet.onlostpointercapture = sheet.onpointercancel = cancelDrag;
  measure.onchange = () => { if(proposals){
    if(scoreReview?.batch)scoreReview.start=measure.selectedIndex;
    else if(scoreReview)scoreReview.starts[page-1]=measure.selectedIndex;
    describeReview();return;
  }
    if(selectingArea || selectedAreas)return;
    const selected=measure.value;
    if (boxes[selected]) goPage(boxes[selected].page);
    measure.value=selected;paintBoxes();
  };
  pageSelect.onchange = () => goPage(Number(pageSelect.value));
  byId('remove').onclick = () => { delete boxes[measure.value]; saveBoxes(); paintBoxes(); sync(); };
  mark.onclick = () => {
    setEditing(!editing); current = undefined; sync();
    if(!editing) {
      const hint=beatHint();
      if(hint)message(hint,true);
      (view.hidden ? byId('view-button') : scroll).focus({preventScroll:true});
    }
  };
  if(!recording) {
    const zoom = byId('zoom'), percent = byId('zoom-percent');
    zoom.value = state.ui.pdfZoomPercent;
    function showZoom() {
      percent.value = zoom.value + '%';
      zoom.setAttribute('aria-valuetext', percent.value);
    }
    showZoom();
    zoom.oninput = showZoom;
    zoom.onchange = () => {
      state.ui.pdfZoomPercent = Number(zoom.value);
      showZoom();
      saveDisplayPreferences(state);
      renderPage();
    };
    scrollSpace.onchange=()=>{
      try {
        if (attachedHash) localStorage.setItem('gts.pdf.scrollSpace.'+attachedHash,scrollSpace.value);
      } catch { /* The choice still applies to the open PDF. */ }
      if (!view.hidden && !editing && state.ui.autoScroll) reader.revealMeasure(current,scrollSpace.value,true);
    };
    forget.onclick=()=>{
      if(!pdf || forget.disabled)return;
      if(!confirmClear('Reset all PDF markings for this score and PDF?',
        'This clears all measure boxes, note positions for all tracks and custom repeat corrections. The PDF stays attached.'))return;
      beatGuide.clear();
      boxes={};visitMapping=null;loopRange=undefined;resetOrder();
      positions.reset(null,attachedHash);
      setEditing(false);
      measure.selectedIndex=0;
      current=undefined;
      sync();
      goPage(1);
      saveBoxes();
      startMarking.focus({preventScroll:true});
    };
    function showEditor(){
      closeMenu();
      temporaryPdf=mode==='notation';
      // Reopening the toolbar must not discard a scan under review.
      if(!editing)setEditing(true);
      sync();
    }
    byId('view-mark').onclick=startMarking.onclick=()=>{
      showEditor();
      (mark.hidden ? pageSelect : mark).focus({preventScroll:true});
    };
    byId('mark-positions').onclick=()=>byId('resume-positions').click();
    byId('correct').onclick=byId('start-order').onclick=()=>{
      closeMenu();
      positionTools.pause();
      repeatControls.open();
    };
  }
  attach.onclick = async () => {
    if (recording || !attachedFile) return file.click();
    const version=generation;
    try {
      if (attachedHash && detachSaved) {
        const removed=await detachSaved(state.currentScoreFile.hash,attachedHash,title=>
          version===generation && window.confirm('Detach “'+attachedFile.name+'” from this score and its library entry “'+title+'”?'),state.currentScoreFile.copyId);
        if (!removed || version!==generation) return;
      }
      reset();
      attach.focus();
    } catch (error) {
      if (version===generation) updateAttachStatus('Could not detach the saved PDF. '+error.message);
    }
  };
  async function attachSelection(files,cleanPdf=false) {
    const version=generation;
    try {
      const selected=await readScoreSelection(files,cleanPdf);
      if (!selected || version!==generation) return;
      if (!recording && !cleanPdf && files.length===1 && selected===files[0]) books.remember(selected);
      if (cleanPdf) {
        if (selected===attachedFile) return window.alert('No page adjustments were made. The original PDF and its markings are still in use.');
        const warning=recording
          ? 'Set up the measure boxes and recording taps again. Saved timing stays with the old PDF.'
          : 'Redo the measure boxes, note positions and repeat corrections. The copy has no embedded text for TAB fingering.';
        if (!window.confirm('Replace “'+attachedFile.name+'” with the cleaned copy?\n\n'+warning+
            '\n\nYour original file stays unchanged. Use Save to Library to keep the new copy.')) return;
      }
      await open(selected);
    } catch (error) {
      if (version===generation) alert(error?.message || 'Could not prepare those pages.');
    }
  }
  file.onchange = () => {
    const files=Array.from(file.files);
    file.value='';
    if (files.length) void attachSelection(files);
  };
  cleanup.onclick = () => {
    if (attachedFile) void attachSelection([attachedFile],true);
    else byId('cleanup-file')?.click();
  };
  new ResizeObserver(renderPage).observe(scroll);
  function revealAtTick(tick,{splitClick=false}={}) {
    if(!view.hidden && !editing && (splitClick ? mode==='split' : state.ui.autoScroll))
      reader.revealMeasure(writtenMeasureAt(state.playbackTimeline?.measures,tick,visitMapping),scrollSpace?.value);
  }
  return {sync,reset,open,revealAtTick,books,refreshRepeatPreview:repeatControls?.refresh,offerFiles:positions?.offerFiles,offerScore:positions?.offerScore,create:positions?.create,clearNoteCursor:reader.clearNoteCursor,
    async openDropped(selected){
      if(attachedFile && !window.confirm('Replace “'+attachedFile.name+'” with “'+selected.name+'” for the current score?'))return;
      const opened=await open(selected);
      if(!opened)return opened;
      books.remember(selected);
      if(!state.media.editing)positionTools.pause();
      return true;
    },
    openLesson:positions ? (file,map)=>open(file,null,null,null,map) : undefined,
    async reviewScan(tabResult,engine){
      if (!pdf || !positions) return;
      if (!editing) setEditing(true);
      if (engine==='audiveris') await positions.reuse(tabResult);
      else message('Practice score is open. Check the notes against the PDF and mark measures to follow along. '+(tabResult || ''));
    },clearBeatResults:()=>beatGuide?.clear(),get revision(){return generation;},
    pitchGaugeBounds,get pitchGaugeView(){return recording || !pdf || view.hidden ? null : mode;},
    attachment:()=>attachedHash?{file:attachedFile,hash:attachedHash,boxes:structuredClone(boxes),mapping:visitMapping?.slice(),corrections:repeatControls?.data(),markers:positions?.data()}:null};
}
