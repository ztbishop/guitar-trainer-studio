// SPDX-License-Identifier: MPL-2.0
// Trainer integration with the official alphaTab runtime.
// Copyright (c) 2026 Daniel Kuschny and Contributors; ztbishop and contributors.
// This file is available under MPL 2.0; see assets/vendor/alphatab/LICENSE.
// See docs/LICENSING.md for the AGPL larger-work distribution and source links.
import {registerPulseReader,verifyScorePulse,checkPulseBinding} from './reviewed-pulse.js';
import {setReaderHash,readGpif,checkScoreCompatibility,applyReviewedPulses,countInView} from './score-compatibility.js';
// alphatab-host.js
// Owns: all alphaTab integration (loading, rendering, playback, events)
// Do NOT: put trainer logic here

import {fullRecordingPractice,recordingScoreRange} from './media-score-range.js';
import {fingerprint} from './library-store.js';
import {TRACK_VIEW_MODES,selectedScoreTracks,validTrackIds,restoreTrackVisibility,saveTrackVisibility,rememberTrackNames} from './track-visibility.js';
import {scoreColors} from './appearance.js';
import { AppState } from './app-state.js';
import {practiceTrackIds,restorePracticeTracks,savePracticeTracks,setPracticeTracks} from './practice-tracks.js';
import {syncExtraPracticeTracks} from './practice-menu.js';
import { buildPlaybackTimeline, getPracticeEvents, isPlaybackOnlyNote, tickToTimeMs, timeMsToTick } from './score-playback.js';
import { audibleDelayMs, createMetronomeClock } from './metronome-clock.js';
import {createRecordingMetronome,recordingBeats} from './recording-metronome.js';
import { wrongFretGeometry } from './tab-feedback.js';
import { notationFeedbackGeometry, accidentalPath } from './notation-feedback.js';
import {outsideLoopBounds,wholeMeasureSelection} from './loop-visuals.js';
import {countInTiming,scheduleCountIn} from './count-in.js';
import {canChangeSoundFont,canChangeTrackSound,playbackGroups} from './audio-controls.js';
import {validatePoints,tickAtMediaTime,mediaTimeAtTick,tempoAlignedPoints} from './media-sync.js';
import {planPositionAtTime,planTimeAtTick,validateTimingPlanDuration} from './explanation-timing.js';
import {effectiveChordDiagramPlacement} from './display-preferences.js';
import {findNotationTabPairs,combineNotationTabPair} from './musicxml-pairing.js';
import {chooseNotationTabPair,cancelNotationTabChoice} from './musicxml-pairing-controls.js';
import {rebuildPairedMusicXml,readCrossVoiceTies,readXmlTrills,readTabDoublings,readXmlPlayback} from './musicxml-repair.js';
import {extractMusicXmlFromMxl} from './pdf-mxl.js';
import {xmlReaderBytes,decodeScoreXml} from './musicxml-encoding.js';
import {scoreTargetForBeat} from './media-timeline.js';
import {gpCues} from './gp-cues.js';
import {bookRows,bookWidth} from './book-layout.js';
import {ScoreDisplayProjection,usesFileLineBreaks} from './score-display.js';

const scoreDisplayProjection=new ScoreDisplayProjection();

// Native beat bounds and scroll coordinates share the rendered score's pixel space.
function createBookScrollHandler() {
  let previousBar=null;
  function reveal(beat,force=false){
    if(!AppState.ui.autoScroll)return;
    const bar=beat.barBounds.masterBarBounds;
    if(!force && previousBar===bar)return;
    const wrapper=document.getElementById('alphatab-wrapper');
    if(!wrapper)return;
    const {x,y,w,h}=bar.visualBounds;
    const {scrollLeft:left,scrollTop:top,clientWidth:width,clientHeight:height}=wrapper;
    const newLine=previousBar?.staffSystemBounds!==bar.staffSystemBounds;
    if((newLine || force) && bar.isFirstOfLine)wrapper.scrollLeft=0;
    else if(newLine || x<left || x+w>left+width)wrapper.scrollLeft=Math.max(0,x-12);
    if(newLine || y<top || y+h>top+height)wrapper.scrollTop=Math.max(0,y-12);
    previousBar=bar;
  }
  return {forceScrollTo:beat=>reveal(beat,true),onBeatCursorUpdating:beat=>reveal(beat)};
}

const bookMeasurements=new WeakMap();
function measureBook(score,tracks,settings,plan) {
  const at=window.alphaTab,display=settings.display;
  const indices=tracks.map(t=>t.index);
  const key=JSON.stringify([indices,display.scale,display.stretchForce,settings.notation.rhythmMode,
    score.stylesheet?.globalDisplayChordDiagramsOnTop,score.stylesheet?.globalDisplayChordDiagramsInScore,
    tracks.map(t=>t.staves.map(s=>[s.showStandardNotation,s.showTablature,s.showSlashNotation,s.showNumberedNotation]))]);
  const previous=bookMeasurements.get(score);
  if(previous?.key===key)return previous.width;
  const measurement=new at.Settings();
  Object.assign(measurement.display,display,{layoutMode:at.LayoutMode.Horizontal,
    systemsLayoutMode:at.SystemsLayoutMode.Automatic,barsPerRow:-1});
  Object.assign(measurement.notation,settings.notation);
  measurement.core.enableLazyLoading=true;
  const renderer=new at.rendering.ScoreRenderer(measurement);
  try {
    renderer.width=1024;
    renderer.renderScore(score,indices);
    const width=bookWidth(plan,score,tracks,i=>renderer.boundsLookup?.findMasterBarByIndex(i)?.realBounds?.w,display.scale);
    if(width)bookMeasurements.set(score,{key,width});
    return width;
  } catch {
    // A failed optional measurement should never prevent importing a score.
    return 0;
  } finally {renderer.destroy();}
}

function applyScoreLayout(tracks,api=alphaTabApi,container=notationContainer,state=AppState) {
  const {LayoutMode,ScrollMode}=window.alphaTab;
  const {display,player}=api.settings;
  const single=state.ui.scoreLayout==='single';
  const plan=usesFileLineBreaks(state,tracks) && bookRows(state.score,tracks);
  const engraving=display.resources.engravingSettings;
  const spacing=state.ui.noteSpacing;
  const compact=spacing==='compact';
  display.spacingRatio=compact ? 1.2 : Math.SQRT2;
  engraving.beatContentPadding=engraving.oneStaffSpace*(compact ? 0.2 : 0.5);
  engraving.barlineContentPadding=engraving.oneStaffSpace*(compact ? 0.5 : 1);
  const stretchForce={compact:0.55,normal:1,roomy:1.85}[spacing] ?? 1;
  const spacingChanged=display.stretchForce!==stretchForce;
  display.stretchForce=stretchForce;
  const width=plan && measureBook(state.score,tracks,api.settings,plan);
  const fileBreaks=Boolean(width);
  const layout=single ? LayoutMode.Horizontal : fileBreaks && plan.explicit ? LayoutMode.Parchment : LayoutMode.Page;
  // For XML with common system breaks, avoid the GP default of three bars.
  const barsPerRow=fileBreaks && !plan.explicit ? state.score.masterBars.length : -1;
  const changed=display.layoutMode!==layout || display.barsPerRow!==barsPerRow || spacingChanged;
  display.layoutMode=layout;
  display.barsPerRow=barsPerRow;
  // Parchment can compress a dense bar on the last row even when the
  // whole line would fit. Distribute that row across the measured width too.
  display.lastSystemFillThreshold=fileBreaks ? 0 : 1;
  display.systemsLayoutMode=window.alphaTab.SystemsLayoutMode.Automatic;
  if(container?.style) {
    container.style.width=fileBreaks ? width+'px' : '';
    container.style.marginInline=fileBreaks ? 'auto' : '';
  }
  if(fileBreaks && state.ui.autoScroll)api.customScrollHandler??=createBookScrollHandler();
  else api.customScrollHandler=undefined;
  container?.classList.toggle('book-layout',Boolean(fileBreaks));
  container?.classList.toggle('single-line-layout',single);
  player.scrollMode=state.ui.autoScroll ? (single ? ScrollMode.OffScreen : ScrollMode.Continuous) : ScrollMode.Off;
  return changed;
}

function applyNotationDisplay(api=alphaTabApi,state=AppState) {
  let colorsChanged=false;
  for(const [key,value] of Object.entries(scoreColors(state.ui.appearance))) {
    const color=window.alphaTab.model.Color.fromJson(value);
    if(api.settings.display.resources[key].rgba!==color.rgba)colorsChanged=true;
    api.settings.display.resources[key]=color;
  }
  const changed=scoreDisplayProjection.apply(state.score,state.ui.scoreDisplay);
  const mode={automatic:window.alphaTab.TabRhythmMode.Automatic,show:window.alphaTab.TabRhythmMode.ShowWithBars,hide:window.alphaTab.TabRhythmMode.Hidden}[state.ui.tabRhythm]??window.alphaTab.TabRhythmMode.Automatic;
  const rhythmChanged=api.settings.notation.rhythmMode!==mode;
  api.settings.notation.rhythmMode=mode;
  return changed || rhythmChanged || colorsChanged;
}

let mediaSnapshot=null,mediaHandler=null,mediaPoints=[],mediaRestoreTick=null;
let mediaScoreFinished=false;
let mediaPausePosition=null;
let mediaTimingPlan=null,mediaPlanTransitionTick=null;
let explicitPlanSeek=null;
let issuingPlanSeek=false;
function nativeIdentityPoints() {
  // Native generation supplies its own terminal point; supply musical starts
  // and tempo changes, without a redundant explicit final point.
  // Anchor every occurrence too: a lone marker on a repeated bar is reused by
  // native generation unless the later occurrence has its own explicit time.
  const timeline=AppState.playbackTimeline;
  // A silent, zero-tick pickup shares its start with the next played bar.
  // Give the native clock just the latter anchor at that tick.
  const played=timeline.measures.filter(m=>m.endTick>m.startTick);
  const clockTimeline=played.length===timeline.measures.length?timeline:{...timeline,measures:played};
  const points=tempoAlignedPoints(clockTimeline,timeline.durationMs).slice(0,-1);
  for(const measure of played) {
    if(points.some(p=>p.barIndex===measure.measureNumber-1 && p.barOccurence===measure.occurrence-1 && p.barPosition===0))continue;
    points.push({barIndex:measure.measureNumber-1,barOccurence:measure.occurrence-1,barPosition:0,
      millisecondOffset:tickToTimeMs(timeline,measure.startTick)});
  }
  return validatePoints(points,timeline);
}
function planCursor(time) {
  const position=planPositionAtTime(mediaTimingPlan,time);
  const interval=position.interval??position.explanation;
  // Keep the cursor on the completed passage during commentary. In particular,
  // the native player must not finish the score while its recording continues.
  const tick=position.kind==='music'||position.kind==='unmapped'?position.tick:
    position.kind==='before'?mediaTimingPlan.visits[0].startTick:
    position.kind==='after'?mediaTimingPlan.visits.at(-1).endTick-4:
    interval.boundary.after?mediaTimingPlan.visits[interval.boundary.after.visit-1].endTick-4:mediaTimingPlan.visits[0].startTick;
  return {position,tick:Math.max(0,tick)};
}
function planSeekTime(nativeTime) {
  if(!Number.isFinite(nativeTime)) {
    // Native inverse conversion can also divide 0/0 at its terminal sync point.
    // Only that known endpoint may use the explicit plan endpoint instead.
    if(alphaTabApi.tickPosition>=AppState.playbackTimeline.endTick-2)return mediaTimingPlan.visits.at(-1).endMs;
    throw new Error('The native player could not resolve this recording position.');
  }
  const tick=timeMsToTick(AppState.playbackTimeline,nativeTime);
  const mapped=planTimeAtTick(mediaTimingPlan,tick);
  if(mapped!==null)return mapped;
  // An omitted repeat occurrence has no recording time. Browsing that native
  // location goes to the next retained occurrence, never a fabricated interval.
  return mediaTimingPlan.visits.find(v=>v.startTick>=tick)?.startMs??mediaTimingPlan.visits.at(-1).endMs;
}
function omittedPlanSeekTime(tick) {
  if(!mediaTimingPlan || !AppState.media.preview || AppState.media.returning || !Number.isFinite(tick) ||
    tick<0 || tick>AppState.playbackTimeline.endTick ||
    tick===AppState.playbackTimeline.endTick && mediaTimingPlan.visits.at(-1).endTick===AppState.playbackTimeline.endTick ||
    mediaTimingPlan.visits.some(visit=>tick>=visit.startTick && tick<visit.endTick))return null;
  return mediaTimingPlan.visits.find(visit=>visit.startTick>=tick)?.startMs??mediaTimingPlan.visits.at(-1).endMs;
}
function nativeMediaHandler(handler) {
  // The native Pause callback can seek asynchronously to its last score beat.
  // Outside-score Pause and editor transitions retain the recording playhead.
  return new Proxy(handler,{get(target,key){
    // alphaTab adds a terminal sync point. Its final interpolation needs a
    // nonzero denominator even when a loop reaches that exact native endpoint.
    // This 1 ms virtual-clock guard does not change any recording/plan time.
    if(key==='backingTrackDuration' && mediaTimingPlan)return AppState.playbackTimeline.durationMs+1;
    if(key==='seekTo')return time=>{
      const explicitTick=mediaTimingPlan?timeMsToTick(AppState.playbackTimeline,time):null;
      const explicitTime=explicitPlanSeek && performance.now()<=explicitPlanSeek.expires &&
        Number.isFinite(explicitTick) && Math.abs(explicitTick-explicitPlanSeek.tick)<=4?explicitPlanSeek.timeMs:null;
      // The score cursor holds a musical boundary during recording-only time.
      // Its delayed native output seek must retain the explicitly requested
      // recording time, even when the position acknowledgement arrived first.
      const actual=mediaPausePosition??explicitTime??(mediaTimingPlan?planSeekTime(time):time);
      if(mediaTimingPlan)AppState.media.clock={timeMs:actual,at:performance.now(),playing:Boolean(target.playing)};
      return target.seekTo(actual);
    };
    return Reflect.get(target,key,target);
  }});
}
function finishMediaScore() {
  if(!mediaScoreFinished && AppState.isPlaying) {
    mediaScoreFinished=true;
    hostCallbacks.onMediaScoreFinished?.();
  }
}
// Native Pause snaps to a score beat, which can belong to another take.
// Preserve the recording clock through both immediate and delayed native seeks.
function pauseAtRecordingTime(time=mediaHandler.currentTime) {
  mediaPausePosition=time;
  beginManualPause();alphaTabApi.pause();
  mediaHandler.seekTo(time);
  AppState.media.clock={timeMs:time,at:performance.now(),playing:false};
}
let cursorRevealTick=null,cursorRevealGeneration=0;
let cursorRevealReason='seek';
let editingCountIn=null;
let draftCursor=null,draftCursorBar=null;
function clearDraftCursor(){
  draftCursor?.replaceChildren();draftCursorBar=null;
  return false;
}
// Display-only draft projection. Never seek/play the synth, change its clock,
// feed practice callbacks, or install an incomplete native timing plan.
export function showDraftPosition(position,reveal=false,audition=false) {
  if(!AppState.media.editing || (AppState.media.preview && !audition) || !position || position.kind!=='music') {
    return clearDraftCursor();
  }
  const native=AppState.playbackTimeline?.measures[position.originalVisit-1];
  if(!native||native.measureNumber!==position.scoreMeasure||native.occurrence!==position.occurrence)return clearDraftCursor();
  const bar=alphaTabApi?.boundsLookup?.findMasterBarByIndex(position.scoreMeasure-1),bounds=bar?.visualBounds;
  if(!bounds||!notationContainer)return clearDraftCursor();
  const offset=position.fraction*(native.endTick-native.startTick);
  const beats=(bar.bars?.[0]?.beats??[]).filter(b=>Number.isFinite(b.beat?.playbackStart)).sort((a,b)=>a.beat.playbackStart-b.beat.playbackStart);
  const beat=beats.filter(b=>b.beat.playbackStart<=offset).at(-1)??beats[0];
  if(!beat)return clearDraftCursor();
  const next=beats.find(b=>b.beat.playbackStart>beat.beat.playbackStart),end=next?.beat.playbackStart??native.endTick-native.startTick;
  const fraction=Math.max(0,Math.min(1,(offset-beat.beat.playbackStart)/Math.max(1,end-beat.beat.playbackStart)));
  const x=beat.onNotesX+fraction*((next?.onNotesX??bounds.x+bounds.w)-beat.onNotesX);
  if(!draftCursor){
    draftCursor=document.createElement('div');draftCursor.id='draft-score-cursor';draftCursor.className='draft-score-cursor';
    draftCursor.setAttribute('aria-hidden','true');
  }
  if(draftCursor.parentNode!==notationContainer)notationContainer.append(draftCursor);
  draftCursor.dataset.originalVisit=String(position.originalVisit);draftCursor.dataset.tick=String(position.tick);
  let marker=draftCursor.firstElementChild;
  if(!marker){marker=document.createElement('div');marker.className='draft-beat-marker';draftCursor.append(marker);}
  marker.style.left=x+'px';marker.style.top=bounds.y+'px';marker.style.height=bounds.h+'px';
  if(reveal||draftCursorBar!==position.originalVisit){revealMediaScoreTarget({barIndex:position.scoreMeasure-1,barPosition:position.fraction});draftCursorBar=position.originalVisit;}
  return true;
}
export function revealMediaScoreTarget(point) {
  if(!AppState.media.editing || !notationContainer)return false;
  // A target choice supersedes delayed reveals from an earlier waveform seek.
  cursorRevealTick=null;cursorRevealGeneration++;
  return revealScoreTarget(point);
}
// Use printed bar numbers even on later repeat visits. The native lookup is
// already zoomed and spans all rendered staves, including TAB and effect bands.
export function pitchGaugeNotationBounds(measureNumber) {
  const lookup=alphaTabApi?.boundsLookup;
  if(!Number.isInteger(measureNumber) || measureNumber<1 || !lookup?.isFinished || !notationContainer)return null;
  const index=measureNumber-1,bar=lookup.findMasterBarByIndex?.(index);
  const system=bar?.staffSystemBounds,systems=lookup.staffSystems;
  if(!system || systems?.[system.index]!==system)return null;
  const wrapper=document.getElementById('alphatab-wrapper');
  if(!wrapper?.clientWidth || !wrapper.clientHeight)return null;
  const area=wrapper.getBoundingClientRect(),origin=notationContainer.getBoundingClientRect();
  if(!origin.width || !origin.height)return null;
  const viewport={x:area.left+wrapper.clientLeft,y:area.top+wrapper.clientTop,
    width:wrapper.clientWidth,height:wrapper.clientHeight};
  function rect(item){
    const b=item?.realBounds;
    if(!b || ![b.x,b.y,b.w,b.h].every(Number.isFinite) || b.w<=0 || b.h<=0)return null;
    return {x:origin.left+b.x,y:origin.top+b.y,width:b.w,height:b.h};
  }
  function neighbor(i){
    const other=lookup.findMasterBarByIndex(i);
    return other?.staffSystemBounds===system?rect(other):null;
  }
  const active=rect(bar);
  if(!active)return null;
  let above=rect(systems[system.index-1]);
  if(system.index===0){
    // Page padding is already in pixels. Additional space before the first
    // system belongs to native title, tuning or chord diagram blocks.
    const {padding,firstSystemPaddingTop,scale}=alphaTabApi.settings.display;
    const top=origin.top+(padding[1]??padding[0])+firstSystemPaddingTop*scale;
    if(active.y>top+0.5)above={x:origin.left,y:top,width:origin.width,height:active.y-top};
  }
  return {viewport,active,previous:neighbor(index-1),next:neighbor(index+1),
    above,below:rect(systems[system.index+1])};
}
export function revealScoreTarget(point,{wholeBar=false}={}) {
  const bounds=alphaTabApi?.boundsLookup?.findMasterBarByIndex(point.barIndex)?.visualBounds;
  const wrapper=document.getElementById('alphatab-wrapper');
  if(!bounds || !wrapper)return false;
  const area=wrapper.getBoundingClientRect(),origin=notationContainer.getBoundingClientRect();
  const x=origin.left+bounds.x+bounds.w*Math.min(1,Math.max(0,point.barPosition || 0));
  const y=origin.top+bounds.y;
  const top=y<area.top?y-area.top-12:y+bounds.h>area.bottom?Math.min(y-area.top-12,y+bounds.h-area.bottom+12):0;
  const barLeft=origin.left+bounds.x;
  const revealBar=wholeBar && bounds.w<=wrapper.clientWidth &&
    (barLeft<area.left || barLeft+bounds.w>area.left+wrapper.clientWidth);
  const left=revealBar ? barLeft-area.left-Math.min(12,wrapper.clientWidth-bounds.w)
    : x<area.left?x-area.left-12:x>area.right?x-area.right+12:0;
  if(top || left)wrapper.scrollBy({top,left,behavior:'instant'});
  return true;
}
export function setMediaEditing(enabled) {
  enabled=Boolean(enabled);
  if(AppState.media.editing===enabled)return;
  // Editor visibility is not a seek. Protect against both immediate and delayed
  // native Pause snaps, including recording material outside the score.
  const retainPosition=AppState.media.preview && (enabled || !AppState.practiceLoop.range);
  mediaPausePosition=retainPosition?mediaHandler?.currentTime??null:null;
  cancelCountIn();alphaTabApi?.pause();mediaHandler?.pause();
  AppState.isPlaying=false;AppState.media.editing=enabled;
  if(alphaTabApi) {
    if(enabled){releaseWaitTransport();editingCountIn=alphaTabApi.countInVolume;alphaTabApi.countInVolume=0;alphaTabApi.isLooping=false;alphaTabApi.playbackRange=null;}
    else {if(editingCountIn!==null)alphaTabApi.countInVolume=editingCountIn;editingCountIn=null;applyPracticeLoop(AppState.practiceLoop.range,{retainMediaPosition:retainPosition});}
    applyMasterVolume();drawLoopShading();updatePlayPauseLabel();
  }
  hostCallbacks.onMediaChanged?.();
}

function revealScoreCursor(reason='seek') {
  const token=++cursorRevealGeneration;
  // Native cursor bounds update after the seek notification reaches the UI.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(token!==cursorRevealGeneration || !AppState.score || AppState.media.returning)return;
    if(reason!=='seek' && reason!=='restore-loop' && !AppState.ui.autoScroll)return;
    if(reason==='wait') {
      const pane=document.getElementById('alphatab-wrapper');
      if(!savedWaitTransport || !pane || pane.inert)return;
      const bar=pane.querySelector('.at-cursor-bar')?.getBoundingClientRect();
      if(!bar?.height)return;
      const area=pane.getBoundingClientRect();
      const left=area.left+pane.clientLeft,top=area.top+pane.clientTop;
      if(bar.top>=top && bar.bottom<=top+pane.clientHeight &&
         bar.left>=left && bar.right<=left+pane.clientWidth)return;
    }
    // During score replacement the worker can acknowledge the saved loop
    // before the beat cursor has left measure one. Use the performed visit's
    // printed bounds for that reveal instead of scrolling to the old cursor.
    const loop=AppState.practiceLoop;
    if(reason==='restore-loop' && loop.range && !AppState.isPlaying && !AppState.media.editing &&
        Math.abs(AppState.tickPosition-loop.range.startTick)<=3) {
      const visit=AppState.playbackTimeline?.measures[loop.startIndex];
      if(visit && revealScoreTarget({barIndex:visit.measureNumber-1}))return;
    }
    if(AppState.ui.autoScroll){alphaTabApi.scrollToCursor();return;}
    // ScrollMode.Off has no native scroll handler. Reveal only inside the score
    // viewport, without toggling the preference or scrolling the whole page.
    const wrapper=document.getElementById('alphatab-wrapper'),cursor=wrapper?.querySelector('.at-cursor-beat');
    if(!cursor)return;
    const area=wrapper.getBoundingClientRect(),position=cursor.getBoundingClientRect();
    if(!position.height)return;
    const top=position.top<area.top?position.top-area.top-12:position.bottom>area.bottom?position.bottom-area.bottom+12:0;
    const left=position.left<area.left?position.left-area.left-12:position.right>area.right?position.right-area.right+12:0;
    if(top || left)wrapper.scrollBy({top,left,behavior:'instant'});
  }));
}

// The HTML, worker and audio worklet must never resolve different revisions
// of the same named bundle. Keep this tab's verified bytes alive until unload.
let runtimeUrl;
export async function loadStockReader(){
  if(runtimeUrl)return;
  const directory=new URL('../assets/vendor/alphatab/',import.meta.url);
  const get=async name=>{
    const response=await fetch(new URL(name,directory),{cache:'no-store'});
    if(!response.ok)throw Error('Missing reader file '+name+'.');
    return response;
  };
  const manifest=await (await get('vendor-manifest.json')).json();
  const sha=manifest.files?.['alphaTab.js'];
  if(manifest.package!=='@coderline/alphatab'||!(/^[a-f0-9]{64}$/).test(sha)||
      Object.keys(manifest.modifications||{}).length||manifest.upstreamFiles?.['alphaTab.js']!==sha)
    throw Error('The installed reader is not the verified stock build.');
  if(!globalThis.crypto?.subtle)throw Error('Open Trainer over HTTPS or localhost to verify the score reader.');
  const bytes=new Uint8Array(await (await get('alphaTab.js')).arrayBuffer());
  if(await fingerprint(bytes)!==sha)throw Error('The reader files have changed. Reload after the update finishes.');
  const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
  try{
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      window.ALPHATAB_FONT=new URL('font/',directory).href;
      script.src=url;
      script.onload=resolve;
      script.onerror=()=>reject(Error('Could not start the verified score reader.'));
      document.head.append(script);
    });
    if(window.alphaTab?.meta?.version!==manifest.version)throw Error('Reader version mismatch. Reload Trainer.');
    setReaderHash(sha);
    runtimeUrl=url;
  }catch(error){URL.revokeObjectURL(url);throw error;}
}

// Select external playback while retaining the original score timeline and
// source data. Grading consumes a separate recording-time projection.
export function beginMediaPlayback(handler,points,{timingPlan=null}={}) {
  mediaPausePosition=null;
  explicitPlanSeek=null;mediaPlanTransitionTick=null;
  if(!alphaTabApi || !AppState.score || !AppState.playerReady || AppState.media.returning || AppState.audio.changingSoundFont)return false;
  if(timingPlan)validateTimingPlanDuration(timingPlan,handler.backingTrackDuration);
  const validated=timingPlan?[]:validatePoints(points,AppState.playbackTimeline,handler.backingTrackDuration);
  if(!timingPlan && validated.length<2)throw new Error('Add a start and end sync point first.');
  handler.playbackRate=AppState.playbackSpeed;
  if(AppState.media.preview) {
    mediaHandler=handler;alphaTabApi.player.output.handler=nativeMediaHandler(handler);
    if(timingPlan)applyMediaTimingPlan(timingPlan);else applyMediaSyncPoints(validated);return true;
  }
  const pausedWait=savedWaitTransport;
  cancelCountIn();releaseWaitTransport();alphaTabApi.pause();
  waitMetronome?.stop();waitMetronome=null;
  // External media replaces the synth. Keep its exact click track, including
  // pickups, meter changes, silent measures and native repeat traversal.
  const clickType=window.alphaTab.midi.MidiEventType.AlphaTabMetronome;
  const ticks=(mixerMidi?.tracks ?? []).flatMap(track=>track.events
    .filter(event=>event.type===clickType).map(event=>event.tick-(mixerMidi.tickShift || 0)));
  mediaSnapshot={tick:AppState.tickPosition,points:AppState.score.exportFlatSyncPoints(),wait:pausedWait,
    clickTicks:[...new Set(ticks)].sort((a,b)=>a-b)};
  mediaScoreFinished=false;
  mediaHandler=handler;mediaPoints=validated;mediaTimingPlan=timingPlan;
  if(timingPlan)mediaPausePosition=handler.currentTime || 0;
  AppState.media.preview=true;
  AppState.media.points=validated;
  AppState.media.timingPlan=timingPlan;
  AppState.media.clock={timeMs:handler.currentTime || 0,at:performance.now(),playing:false};
  AppState.playerReady=false;
  AppState.score.applyFlatSyncPoints(timingPlan?nativeIdentityPoints():validated);
  alphaTabApi.settings.player.playerMode=window.alphaTab.PlayerMode.EnabledExternalMedia;
  alphaTabApi.updateSettings();
  // The wrapper exposes the new output immediately; playerReady may fire later.
  alphaTabApi.player.output.handler=nativeMediaHandler(handler);
  alphaTabApi.playbackSpeed=AppState.playbackSpeed;
  applyMasterVolume();
  hostCallbacks.onMediaChanged?.();
  return true;
}
export function applyMediaSyncPoints(points,{preservePlayback=false}={}) {
  mediaPausePosition=null;
  if(!AppState.media.preview)return;
  if(mediaTimingPlan)throw new Error('Explanation timing cannot be replaced with ordinary sync points. Load a new recording or import a revised lesson.');
  const resume=preservePlayback && AppState.isPlaying;
  if(!preservePlayback){cancelCountIn();alphaTabApi.pause();}
  mediaPoints=validatePoints(points,AppState.playbackTimeline,mediaHandler.backingTrackDuration);
  mediaScoreFinished=false;
  AppState.media.points=mediaPoints;
  AppState.score.applyFlatSyncPoints(mediaPoints);alphaTabApi.updateSyncPoints();
  if(resume){applyMasterVolume();alphaTabApi.play();}
  hostCallbacks.onMediaChanged?.();
}
export function applyMediaTimingPlan(plan) {
  if(!AppState.media.preview || AppState.media.returning)throw new Error('Select the recording first.');
  validateTimingPlanDuration(plan,mediaHandler.backingTrackDuration);
  cancelCountIn();alphaTabApi.pause();mediaHandler.pause();
  mediaPausePosition=mediaHandler.currentTime;
  mediaTimingPlan=plan;mediaPoints=[];mediaScoreFinished=false;
  AppState.media.timingPlan=plan;AppState.media.points=[];
  // alphaTab follows its original musical clock. This temporary identity map
  // is independent of the lesson plan and is restored on returning to synth.
  AppState.score.applyFlatSyncPoints(nativeIdentityPoints());
  alphaTabApi.updateSyncPoints();
  seekMediaTime(mediaPausePosition);
  hostCallbacks.onMediaChanged?.();
}
export function endMediaPlayback() {
  mediaPausePosition=null;
  explicitPlanSeek=null;mediaPlanTransitionTick=null;
  if(!AppState.media.preview || AppState.media.returning)return;
  recordingClock?.stop();
  cancelCountIn();
  waitMetronome?.stop();waitMetronome=null;
  cursorRevealTick=null;cursorRevealGeneration++;alphaTabApi.pause();mediaHandler?.pause();
  AppState.media.returning=true;AppState.playerReady=false;
  AppState.score.applyFlatSyncPoints(mediaSnapshot.points);
  alphaTabApi.settings.player.playerMode=window.alphaTab.PlayerMode.EnabledSynthesizer;
  alphaTabApi.updateSettings();
  void initializeSoundFont(alphaTabApi);
}
export function toggleMediaPlayback({practicePlay=false}={}) {
  if(!AppState.media.preview || AppState.media.returning || !AppState.playerReady)return false;
  if(AppState.mode==='wait' && !AppState.media.editing)return false;
  if(AppState.countInActive){cancelCountIn();return true;}
  if(AppState.isPlaying){pauseAtRecordingTime();return true;}
  if(recordingClickEnabled())prepareRecordingClock();
  mediaPausePosition=mediaHandler.currentTime;
  applyMasterVolume();
  if(practicePlay && !AppState.media.editing && practiceCountIn()) {
    const tick=mediaTimingPlan?planCursor(mediaPausePosition).tick:tickAtMediaTime(mediaPoints,AppState.playbackTimeline,mediaPausePosition);
    startCountIn(tick,ok=>{if(ok)alphaTabApi.play();});
  } else alphaTabApi.play();
  return true;
}
export function pauseMediaPlayback({ended=false}={}) {
  // A provider can end between samples, including when music ends with the file.
  if(ended && fullRecordingPractice(AppState)) {
    const range=mediaTimingPlan?{end:mediaTimingPlan.visits.at(-1).endMs}:recordingScoreRange(mediaPoints,AppState.playbackTimeline);
    if(range && mediaHandler.currentTime>=range.end-1)finishMediaScore();
  }
  // A provider's pause notification also follows our own Pause. A second
  // native pause can issue another beat seek after the first acknowledgement.
  if(AppState.isPlaying && AppState.media.preview)pauseAtRecordingTime();
  else if(AppState.media.editing)alphaTabApi?.pause();
}
// Only forward playback across a recorded boundary starts a passage count.
function countInAtPassageStart(timeMs) {
  const previous=AppState.media.clock;
  if(!previous || timeMs<=previous.timeMs)return false;
  let start,tick;
  if(mediaTimingPlan) {
    const position=planPositionAtTime(mediaTimingPlan,timeMs);
    if(position.kind!=='music')return false;
    start=position.visit.startMs;
    tick=position.visit.startTick;
    if(previous.timeMs>=start || planPositionAtTime(mediaTimingPlan,start-0.001).kind==='music')return false;
  } else {
    if(!fullRecordingPractice(AppState))return false;
    start=recordingScoreRange(mediaPoints,AppState.playbackTimeline)?.start;
    if(start==null || timeMs<start || previous.timeMs>=start)return false;
    tick=0;
  }
  // Providers can round a paused playhead just below its requested downbeat.
  if(!previous.playing && start-previous.timeMs<1)return false;
  const range=AppState.practiceLoop.range;
  if(range && (tick<range.startTick || tick>=range.endTick))return false;
  pauseAtRecordingTime(start);
  seekMediaTime(start,{planTransition:true,nativeSeek:true});
  mediaPausePosition=start;
  startCountIn(tick,ok=>{if(ok)alphaTabApi.play();});
  return true;
}
export function updateMediaPosition(timeMs,playing=mediaHandler?.playing ?? AppState.isPlaying) {
  if(AppState.media.preview && !AppState.media.returning && Number.isFinite(timeMs)) {
    if(playing && AppState.isPlaying && AppState.countInAfterBreak &&
      AppState.mode==='realtime' && !AppState.media.editing && countInAtPassageStart(timeMs))return;
    AppState.media.clock={timeMs,at:performance.now(),playing:Boolean(playing)};
    updateRecordingClock(timeMs,playing);
    // Paused exploration must never drive native completion or grading.
    if(playing && (AppState.mode!=='wait' || AppState.media.editing)) {
      if(mediaTimingPlan) {
        const {tick,position}=planCursor(timeMs),range=!AppState.media.editing?AppState.practiceLoop.range:null;
        const musicEnd=mediaTimingPlan.visits.at(-1).endMs;
        if(position.kind==='music')mediaPausePosition=null;
        if(timeMs<musicEnd)mediaScoreFinished=false;
        if(!range && !AppState.media.editing && timeMs>=musicEnd)finishMediaScore();
        let cursorTick=tick;
        // A loop ends at the last musical endpoint, before any explanation
        // following that range. Native looping/count-in still owns the rewind.
        const loopEnd=range?planTimeAtTick(mediaTimingPlan,range.endTick,'end'):null;
        if(loopEnd!==null && timeMs>=loopEnd){cursorTick=range.endTick;mediaPausePosition=null;}
        else if(!range)cursorTick=Math.min(cursorTick,AppState.playbackTimeline.endTick-4);
        alphaTabApi.player.output.updatePosition(tickToTimeMs(AppState.playbackTimeline,cursorTick));
        return;
      }
      // Editing may audition an outro beyond the mapped score end. Keep the
      // native cursor inside the score (with a margin for native tick rounding)
      // so it cannot stop the recording.
      const full=fullRecordingPractice(AppState);
      mediaPausePosition=null;
      const range=full?recordingScoreRange(mediaPoints,AppState.playbackTimeline):null;
      if(full && range && timeMs<range.end)mediaScoreFinished=false;
      if(full && range && timeMs>=range.end)finishMediaScore();
      const cursorTime=AppState.media.editing || full
        ? Math.max(range?.start??0,Math.min(timeMs,mediaTimeAtTick(mediaPoints,AppState.playbackTimeline,Math.max(0,AppState.playbackTimeline.endTick-4)))) : timeMs;
      alphaTabApi.player.output.updatePosition(cursorTime);
    }
  }
}
export function seekMediaTime(timeMs,{planTransition=false,nativeSeek=false,skipToMusic=false}={}) {
  if(!AppState.media.preview || AppState.media.returning || !Number.isFinite(timeMs))return false;
  recordingClock?.stop();
  if(AppState.countInActive && !nativeSeek)cancelCountIn();
  if(skipToMusic && AppState.isPlaying && AppState.countInAfterBreak && AppState.mode==='realtime' &&
    !AppState.media.editing && countInAtPassageStart(timeMs))return true;
  resumePending=false;
  const previousMediaTime=mediaHandler.currentTime;
  mediaPausePosition=null;
  // Preserve running Realtime practice as well as sync preview; Wait remains silent.
  const resume=Boolean(AppState.isPlaying && (AppState.media.editing || AppState.mode==='realtime'));
  if(!resume && !nativeSeek)alphaTabApi.pause();
  const time=Math.max(0,Math.min(mediaHandler.backingTrackDuration,timeMs));
  AppState.media.clock={timeMs:time,at:performance.now(),playing:resume};
  cursorRevealReason='seek';cursorRevealTick=mediaTimingPlan?planCursor(time).tick:tickAtMediaTime(mediaPoints,AppState.playbackTimeline,time);
  mediaPlanTransitionTick=planTransition?cursorRevealTick:null;
  const full=fullRecordingPractice(AppState);
  if(full)mediaScoreFinished=false;
  if(AppState.media.editing || full)cursorRevealTick=Math.min(cursorRevealTick,Math.max(0,AppState.playbackTimeline.endTick-4));
  // Explicit scrubbing supersedes any delayed native Pause beat snap. Its
  // seek acknowledgement must reset practice at the requested recording time.
  pendingPause=null;
  const seekTick=cursorRevealTick;
  if(mediaTimingPlan)explicitPlanSeek={tick:seekTick,timeMs:time,acknowledged:false,expires:performance.now()+1000};
  issuingPlanSeek=Boolean(mediaTimingPlan);
  try { alphaTabApi.tickPosition=seekTick; }
  finally { issuingPlanSeek=false; }
  // The native tick setter also seeks the provider. The requested recording
  // time takes precedence, including intros/outros beyond mapped endpoints.
  mediaHandler.seekTo(time);
  if(mediaTimingPlan) {
    // Different recording positions can share one held score tick. Native
    // alphaTab may emit no seek event at all when that tick is unchanged.
    AppState.media.clock={timeMs:time,at:performance.now(),playing:resume};
    hostCallbacks.onPlayerPositionChanged?.({currentTime:tickToTimeMs(AppState.playbackTimeline,seekTick),
      currentTick:seekTick,at:performance.now(),speed:AppState.playbackSpeed,
      isSeek:true,isPauseSnap:false,isPlanTransition:planTransition,mediaSeekChanged:Math.abs(previousMediaTime-time)>1});
  }
  // Also reveal on a repeated seek to the same beat, which may emit no event.
  revealScoreCursor();
  if(resume && !nativeSeek){applyMasterVolume();alphaTabApi.play();}
  return true;
}
export function seekMediaTick(tick) {mediaPausePosition=null;explicitPlanSeek=null;if(AppState.media.preview && !AppState.media.returning)alphaTabApi.tickPosition=tick;}
export function embeddedMedia() {
  const bytes=AppState.score?.backingTrack?.rawAudioFile;
  return bytes?.length?{bytes,points:AppState.score.exportFlatSyncPoints()}:null;
}

let pendingScoreFile=null,scoreLoadGeneration=0;
let scoreChordDiagramDefaults=null;

function copyTrackChordDiagramSettings(value) {
  return value instanceof Map ? new Map(value) : value;
}

function sameTrackChordDiagramSettings(left,right) {
  if(left===right)return true;
  if(!(left instanceof Map) || !(right instanceof Map) || left.size!==right.size)return false;
  for(const [key,value] of left)if(!right.has(key) || right.get(key)!==value)return false;
  return true;
}

function chordDiagramDefaultsFor(score) {
  const stylesheet=score?.stylesheet;
  return stylesheet ? {
    onTop:stylesheet.globalDisplayChordDiagramsOnTop,
    inScore:stylesheet.globalDisplayChordDiagramsInScore,
    perTrack:copyTrackChordDiagramSettings(stylesheet.perTrackChordDiagramsOnTop),
  } : null;
}

function hasChordDiagramData(score) {
  // GP name-only chords may have showDiagram=true but no string/fret data.
  // Include all tracks and definitions, including diagrams in the top list.
  for(const track of score?.tracks || [])for(const staff of track.staves || []) {
    for(const chord of staff.chords?.values?.() || [])if(chord.strings?.length>0)return true;
    for(const bar of staff.bars || [])for(const voice of bar.voices || [])
      for(const beat of voice.beats || [])if(beat.chord?.strings?.length>0)return true;
  }
  return false;
}

function applyChordDiagramPlacement(state=AppState,defaults=scoreChordDiagramDefaults) {
  const stylesheet=state.score?.stylesheet;
  if(!stylesheet || !defaults)return false;
  const placement=effectiveChordDiagramPlacement(state);
  let onTop=defaults.onTop;
  let inScore=defaults.inScore;
  let perTrack=copyTrackChordDiagramSettings(defaults.perTrack);
  if(placement==='above-chord') {onTop=false;inScore=true;}
  else if(placement==='top-of-score') {onTop=true;inScore=false;perTrack=null;}
  else if(placement==='off') {onTop=false;inScore=false;}
  if(stylesheet.globalDisplayChordDiagramsOnTop===onTop
      && stylesheet.globalDisplayChordDiagramsInScore===inScore
      && sameTrackChordDiagramSettings(stylesheet.perTrackChordDiagramsOnTop,perTrack))return false;
  stylesheet.globalDisplayChordDiagramsOnTop=onTop;
  stylesheet.globalDisplayChordDiagramsInScore=inScore;
  stylesheet.perTrackChordDiagramsOnTop=copyTrackChordDiagramSettings(perTrack);
  return true;
}

let loopOverlay=null;
function drawLoopShading() {
  if(!notationContainer)return;
  const rectangles=AppState.media.editing?[]:outsideLoopBounds(AppState.playbackTimeline,AppState.practiceLoop,alphaTabApi?.boundsLookup);
  if(!rectangles.length){loopOverlay?.replaceChildren();return;}
  if(!loopOverlay){loopOverlay=svgElement('svg',{class:'loop-shading-overlay','aria-hidden':'true'});}
  if(loopOverlay.parentNode!==notationContainer)notationContainer.appendChild(loopOverlay);
  loopOverlay.replaceChildren(...rectangles.map(rect=>svgElement('rect',{x:rect.x,y:rect.y,width:rect.w,height:rect.h})));
}

let notationContainer=null,notationOverlay=null,notationLayers=null,notationMarks=[],feedbackVisibility={notation:true,tabCircles:true,tabFrets:true};
const drawnNotes=new Map();
let scoreNoteLookup=new Map();
function clearNotationDrawing() {
  drawnNotes.clear();
  if(notationLayers)for(const layer of Object.values(notationLayers))layer.replaceChildren();
}
function sameFeedbackMark(a,b) {
  // Mark builders return fresh objects. Most are simple staff-note states.
  if(!a.kind && !b.kind)return a.state===b.state && a.active===b.active && a.label===b.label;
  if(a.kind!==b.kind)return false;
  return Object.keys(a).length===Object.keys(b).length && Object.keys(a).every(key=>{
    const value=a[key],other=b[key];
    return value===other || Array.isArray(value) && Array.isArray(other) &&
      value.length===other.length && value.every((entry,i)=>entry===other[i]);
  });
}
function drawNotationFeedback() {
  if(!notationContainer)return;
  const settings=alphaTabApi?.settings;
  const engraving=settings?.display?.resources?.engravingSettings;
  const metrics={profile:settings?.display?.staveProfile??0,scale:settings?.display?.scale??1,
    oneStaffSpace:engraving?.oneStaffSpace,staffLineThickness:engraving?.staffLineThickness,
    tabLineSpacing:engraving?.tabLineSpacing,
    tabFontSize:settings?.display?.resources?.tablatureFont?.size,
    noteHeadWidth:engraving?.glyphWidths?.get(0xe0a4),noteHeadHeight:engraving?.glyphHeights?.get(0xe0a4)};
  const grouped=new Map();
  for(const mark of notationMarks) {
    const group=grouped.get(mark.sourceNoteId);
    if(group)group.push(mark);else grouped.set(mark.sourceNoteId,[mark]);
  }
  for(const [id,old] of drawnNotes)if(!grouped.has(id)){
    for(const node of old.nodes)node.remove();
    drawnNotes.delete(id);
  }
  for(const [id,marks] of grouped) {
    const old=drawnNotes.get(id);
    if(old && old.marks.length===marks.length && marks.every((mark,i)=>sameFeedbackMark(mark,old.marks[i])))continue;
    if(old)for(const node of old.nodes)node.remove();
    drawnNotes.set(id,{marks,nodes:drawNoteMarks(marks,metrics)});
  }
}
function drawNoteMarks(marks,metrics) {
  const geometry=notationFeedbackGeometry(marks,scoreNoteLookup,alphaTabApi?.boundsLookup,metrics);
  const activeCorrect=marks.some(mark=>mark.state==='correct' && mark.active);
  const targets=geometry.targets.filter(target=>target.kind==='notehead'
    ?feedbackVisibility.notation && target.state!=='expected'
    :feedbackVisibility.tabCircles && (target.state==='correct' && target.active
      || ['wrong','missed','completed-with-errors'].includes(target.state) && !activeCorrect));
  const wrongNotes=feedbackVisibility.notation?geometry.wrongNotes:[];
  const wrongFrets=feedbackVisibility.tabFrets?wrongFretGeometry(marks,scoreNoteLookup,alphaTabApi?.boundsLookup,metrics):[];
  const nodes=[];
  if(!targets.length && !wrongNotes.length && !wrongFrets.length)return nodes;
  if(!notationOverlay) {
    notationOverlay=document.createElementNS('http://www.w3.org/2000/svg','svg');
    notationOverlay.setAttribute('class','notation-feedback-overlay');notationOverlay.setAttribute('aria-hidden','true');
    notationLayers={targets:svgElement('g'),frets:svgElement('g'),pitches:svgElement('g')};
    for(const layer of Object.values(notationLayers))notationOverlay.appendChild(layer);
  }
  if(notationOverlay.parentNode!==notationContainer)notationContainer.appendChild(notationOverlay);
  for(const target of targets) {
    const node=svgElement(target.kind==='notehead'?'ellipse':'rect',target.kind==='notehead'
      ?{cx:target.cx,cy:target.cy,rx:target.rx,ry:target.ry,class:'target-notehead','data-state':target.state}
      :{x:target.x,y:target.y,width:target.width,height:target.height,rx:3.5,
        class:target.state==='correct'?'tab-correct-highlight':'tab-error-highlight','data-state':target.state});
    if(target.inferred)node.setAttribute('data-inferred','true');
    node.appendChild(svgElement('title',{},target.label));notationLayers.targets.appendChild(node);nodes.push(node);
  }
  for(const fret of wrongFrets) {
    const group=svgElement('g',{class:'wrong-fret-feedback','data-string':fret.string,'data-retained':Boolean(fret.retained)});
    if(fret.inferred)group.setAttribute('data-inferred','true');
    group.appendChild(svgElement('title',{},fret.inferred?`Inferred fret ${fret.fret} on expected string ${fret.string}; pitch-only input`:`Received MIDI pitch implies fret ${fret.fret} on configured string ${fret.string}; physical fret is not verified`));
    group.appendChild(svgElement('rect',{x:fret.x,y:fret.y,width:fret.width,height:fret.height,rx:2,class:'wrong-fret-background'}));
    group.appendChild(svgElement('text',{x:fret.x+fret.width/2,y:fret.y+fret.height/2,'text-anchor':'middle','dominant-baseline':'central','font-size':fret.fontSize,class:'wrong-fret-number'},fret.displayFret??fret.fret));
    notationLayers.frets.appendChild(group);nodes.push(group);
  }
  for(const note of wrongNotes) {
    const group=svgElement('g',{class:'wrong-notehead-feedback','data-retained':note.retained,
      'data-midi':note.midi,'data-spelling':note.spelling});
    group.appendChild(svgElement('title',{},note.label));
    for(const y of note.ledgerYs)group.appendChild(svgElement('line',{x1:note.cx-note.rx-note.space*0.25,x2:note.cx+note.rx+note.space*0.25,y1:y,y2:y,class:'wrong-ledger'}));
    group.appendChild(svgElement('ellipse',{cx:note.cx,cy:note.cy,rx:note.rx,ry:note.ry,class:'wrong-notehead'}));
    group.appendChild(svgElement('path',{d:accidentalPath(note.offset),class:'wrong-accidental',
      transform:`translate(${note.accidentalX} ${note.cy}) scale(${note.space*0.8})`,'data-accidental':note.accidental}));
    notationLayers.pitches.appendChild(group);nodes.push(group);
  }
  return nodes;
}

function svgElement(name,attributes={},text) {
  const node=document.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [key,value] of Object.entries(attributes))node.setAttribute(key,String(value));
  if(text!==undefined)node.textContent=text;
  return node;
}
export function setNotationFeedback(marks,enabled=true) {
  notationMarks=marks;
  const visibility=typeof enabled==='boolean'
    ?{notation:enabled,tabCircles:enabled,tabFrets:enabled}
    :{notation:enabled.notation??true,tabCircles:enabled.tabCircles??true,tabFrets:enabled.tabFrets??true};
  if(Object.keys(visibility).some(key=>visibility[key]!==feedbackVisibility[key]))clearNotationDrawing();
  feedbackVisibility=visibility;drawNotationFeedback();
}

const VISUAL_MODES = {
  // Keep alphaTab's playback note-targeting logic available for later trainer feedback work,
  // but disable playback note tinting so the green cursor remains the only position indicator.
  playbackHighlight: false,
};

let alphaTabApi = null;
let mixerMidi=null, mixerEvents=null, mixerReload=null;

// Keep the original program and bank of every instrument change, including
// changes midway through a score. Only the generated synth MIDI is edited.
function applyMixerPrograms() {
  const overrides=new Map();
  for(const group of playbackGroups(AppState.tracks)) {
    const program=AppState.audio.tracks[group.id]?.program;
    if(Number.isInteger(program))for(const channel of group.channels)overrides.set(channel,program);
  }
  if(!mixerEvents) {
    if(!overrides.size)return;
    mixerEvents=[];
    const types=window.alphaTab.midi.MidiEventType;
    for(const track of mixerMidi.tracks)for(const event of track.events) {
      if(event.type===types.ProgramChange)mixerEvents.push({event,key:'program',original:event.program});
      else if(event.type===types.ControlChange && (event.controller===0 || event.controller===32))
        mixerEvents.push({event,key:'value',original:event.value});
    }
  }
  for(const {event,key,original} of mixerEvents) {
    const override=overrides.get(event.channel);
    event[key]=override===undefined?original:(key==='program'?override:0);
  }
}

export function setTrackSound({id,program}) {
  if(!canChangeTrackSound() || !mixerMidi || mixerReload)return false;
  if(program!==null && (!Number.isInteger(program) || program<0 || program>127))return false;
  const state=AppState.audio.tracks[id]??{volumePercent:100,muted:false};
  AppState.audio.tracks[id]={...state,program};
  applyMixerPrograms();
  void reloadMixerMidi();
  return true;
}

function finishMixerReload(restored) {
  if(!mixerReload)return;
  const {timeout,resolve}=mixerReload;
  mixerReload=null;
  clearTimeout(timeout);
  resolve(restored);
}

function reloadMixerMidi(time=alphaTabApi.timePosition,range=alphaTabApi.playbackRange) {
  return new Promise(resolve=>{
    const timeout=setTimeout(()=>finishMixerReload(false),10000);
    mixerReload={time,loaded:false,rangeRestored:false,timeout,resolve};
    // Replaying bank and program events maps each channel to the current
    // SoundFont. The worker processes the load, range, and final seek in order.
    try {
      alphaTabApi.player.loadMidiFile(mixerMidi);
      alphaTabApi.updateSyncPoints();
      alphaTabApi.playbackRange=range;
      alphaTabApi.timePosition=time;
    } catch {finishMixerReload(false);}
  });
}
let pendingPause = null;
// A native Pause can snap back to the beat, including to tick zero. Only
// another Play at that paused position counts as Resume, even in Listen only.
let resumePending = false;
function practiceCountIn() {
  return resumePending ? AppState.countInOnResume : AppState.countInOnPlay;
}

function expectPauseSnap(manual=false) {
  // Snapshot the performed visit at the gesture, before queued worker blocks.
  // Only a manual synth pause may redirect the native beat seek.
  const {mode,media,playbackTimeline,tickPosition,practiceLoop}=AppState;
  const visit=manual && mode==='realtime' && !media.preview && !media.editing && !media.returning
    ? playbackTimeline?.measures.find(m=>m.occurrence>1 && m.startTick<=tickPosition && tickPosition<m.endTick)
    : null;
  pendingPause={visit,range:practiceLoop.range};
}

function repeatPauseTarget(tick,range) {
  const {visit}=pendingPause;
  pendingPause.visit=null; // The corrective seek can acknowledge synchronously.
  const {media,mode,playbackTimeline:timeline}=AppState;
  if(media.preview || media.editing || media.returning || mode!=='realtime' ||
     range!==pendingPause.range || timeline?.measures[visit.playbackMeasureIndex]!==visit)return null;

  // alphaTab 1.9.0 resolves a written beat to its first visit on Pause. Retain
  // its beat choice, including rests, but seek the exact start on this visit.
  // A synth acknowledgement can be one tick past the requested beat.
  const first=timeline.measures.find(m=>m.measureNumber===visit.measureNumber);
  if(!first || tick<first.startTick || tick>=first.endTick)return null;
  const mapped=visit.startTick+(tick-first.startTick);
  const beat=timeline.events.find(e=>e.playbackMeasureIndex===visit.playbackMeasureIndex &&
    Math.abs(e.startTick-mapped)<=1);
  if(!beat || beat.startTick<visit.startTick || beat.startTick>=visit.endTick ||
     (range && (beat.startTick<range.startTick || beat.startTick>=range.endTick)))return null;
  return beat.startTick;
}

function beginManualPause() {
  resumePending = !AppState.media.editing;
  expectPauseSnap(true);
  AppState.isPlaying = false;
  updatePlayPauseLabel();
  setStatus('Paused');
  hostCallbacks.onPlayerStateChanged?.(0);
}
let ui = null;
let hostCallbacks = {
  onScoreLoaded: null,
  onPlaybackTimelineChanged: null,
  onPlayerFinished: null,
  onPlayerPositionChanged: null,
  onPlayerReady: null,
  onPlayerStateChanged: null,
  onMetronomeTick: null,
  onMetronomeError: null,
  onLoopSelection: null,
  onCountInChanged: null,
};

function getAssetUrl(relativePath) {
  return new URL(relativePath,new URL('../',import.meta.url)).href;
}

const soundFonts={
  standard: './assets/vendor/alphatab/soundfont/sonivox.sf2',
  high: './assets/soundfonts/GeneralUser-GS.v2.0.3.sf3',
};
const soundFontBytes=new Map();
const soundFontErrors=new WeakSet();
let soundFontChange=null;

async function loadSynthSoundFont(api,choice,{signal,waitForPlayback=false}={}) {
  const player=api.player,instance=player?.instance;
  if(!instance)throw new Error('The synth player is unavailable.');
  const timeout=AbortSignal.timeout?.(45000);
  const loading=signal && timeout ? AbortSignal.any?.([signal,timeout]) ?? signal : signal ?? timeout;
  let bytes=soundFontBytes.get(choice);
  if(!bytes) {
    const response=await fetch(getAssetUrl(soundFonts[choice]),{signal:loading});
    if(!response.ok)throw new Error('The sound bank file could not be loaded.');
    bytes=new Uint8Array(await response.arrayBuffer());
    const header=new TextDecoder().decode(bytes.subarray(0,12));
    if(!header.startsWith('RIFF') || !header.endsWith('sfbk'))throw new Error('The sound bank file is invalid.');
    soundFontBytes.set(choice,bytes);
  }
  if(loading?.aborted)throw loading.reason;
  if(api.player?.instance!==instance)throw new Error('The synth player changed.');
  await new Promise((resolve,reject)=>{
    const unsubscribe=[];
    let decoded=false;
    const finish=error=>{
      loading?.removeEventListener('abort',abort);
      for(const off of unsubscribe)off();
      if(error)reject(error);
      else resolve();
    };
    const abort=()=>finish(loading.reason);
    const load=()=>{
      try {
        if(!api.loadSoundFont(bytes))finish(new Error('The synth did not accept the sound bank.'));
      } catch(error) {finish(error);}
    };
    loading?.addEventListener('abort',abort,{once:true});
    unsubscribe.push(
      api.soundFontLoaded.on(()=>{
        decoded=true;
        // The worker acknowledges the file before it finishes loading presets for the score.
        if(!waitForPlayback)finish();
      }),
      api.playerReady.on(()=>{if(decoded)finish();}),
      player.soundFontLoadFailed.on(error=>{
        if(error && typeof error==='object')soundFontErrors.add(error);
        soundFontBytes.delete(choice);
        finish(new Error(error?.message || 'The synth could not load the sound bank.'));
      })
    );
    if(player.isReady)load();
    else unsubscribe.push(player.ready.on(load));
  });
}

async function initializeSoundFont(api) {
  const choice=AppState.audio.soundFont;
  const instance=api.player?.instance;
  const current=()=>api===alphaTabApi && api.player?.instance===instance;
  try {
    await loadSynthSoundFont(api,choice);
  } catch(error) {
    if(!current())return;
    try {
      if(choice==='standard')throw error;
      await loadSynthSoundFont(api,'standard');
      if(!current())return;
      AppState.audio.soundFont='standard';
      AppState.audio.soundFontMessage='High quality could not load. Using Standard. Select High quality to retry.';
    } catch(fallbackError) {
      if(!current())return;
      AppState.audio.soundFontMessage='Synth sounds could not be loaded.';
      setStatus(fallbackError.message);
      hostCallbacks.onSoundFontChanged?.();
      return;
    }
  }
  if(!current())return;
  AppState.audio.soundFontReady=true;
  hostCallbacks.onSoundFontChanged?.();
}

export function setSynthSoundFont(choice) {
  if(!Object.hasOwn(soundFonts,choice) || AppState.audio.soundFont===choice ||
    !canChangeSoundFont() || mixerReload || cancelPreparation || pendingScoreFile)return false;
  const api=alphaTabApi;
  const waitForPlayback=AppState.playerReady;
  if(waitForPlayback && !mixerMidi)return false;
  AppState.audio.changingSoundFont=true;
  AppState.audio.soundFontMessage=choice==='high' ? 'Loading High quality…' : 'Loading Standard…';
  setTransportEnabled(false);
  soundFontChange=(async()=>{
    try {
      await loadSynthSoundFont(api,choice,{waitForPlayback});
      if(waitForPlayback) {
        const {timePosition,playbackRange}=api;
        if(!await reloadMixerMidi(timePosition,playbackRange)) {
          await loadSynthSoundFont(api,AppState.audio.soundFont,{waitForPlayback});
          await reloadMixerMidi(timePosition,playbackRange);
          throw new Error('The paused synth position could not be restored.');
        }
      }
      AppState.audio.soundFont=choice;
      AppState.audio.soundFontMessage=choice==='high' ? 'High quality is ready.' : 'Standard is ready.';
      return true;
    } catch {
      AppState.audio.soundFontMessage='Could not load the selected sound bank. Try again.';
      return false;
    } finally {
      AppState.audio.changingSoundFont=false;
      soundFontChange=null;
      setTransportEnabled(AppState.playerReady);
      hostCallbacks.onSoundFontChanged?.();
    }
  })();
  return soundFontChange;
}

function setStatus(message) {
  AppState.ui.playerStatus = message || '';
  if (ui?.playerStatusEl) {
    ui.playerStatusEl.textContent = AppState.ui.playerStatus;
  }
}

function setPlaybackPosition(currentTime) {
  if (ui?.playbackPositionEl) {
    const ms = Number.isFinite(currentTime) ? Math.round(currentTime) : 0;
    ui.playbackPositionEl.textContent = `${ms.toLocaleString()} ms`;
  }
}

function setLoadedFileName(name) {
  AppState.ui.loadedFileName = name || 'None';
  if (ui?.loadedFileNameEl) {
    ui.loadedFileNameEl.textContent = AppState.ui.loadedFileName;
  }
}

function setScoreTitle(title) {
  const nextTitle = title || 'Untitled score';
  if (ui?.scoreTitleEl) {
    ui.scoreTitleEl.textContent = nextTitle;
  }
}

function setToolbarScoreValue(value = '—') {
  if (!ui?.toolbarScoreValueEl) return;
  const nextValue = String(value || '—');
  ui.toolbarScoreValueEl.textContent = nextValue;
  ui.toolbarScoreValueEl.title = 'Scoring is not implemented yet';
}

function setScoreLoadedUiState(hasScore) {
  document.body.classList.toggle('has-score', Boolean(hasScore));
  if (ui?.scoreEmptyStateEl) {
    ui.scoreEmptyStateEl.classList.toggle('hidden', Boolean(hasScore));
  }
  if (ui?.toolbarScoreValueEl) {
    setToolbarScoreValue('—');
  }
}

function setTransportEnabled(enabled) {
  if (ui?.playPauseButtonEl) ui.playPauseButtonEl.disabled = !enabled;
  if (ui?.stopButtonEl) ui.stopButtonEl.disabled = !enabled;
}

function updatePracticeControlsEnabled(enabled) {
  if (ui?.practiceTrackSelectEl) {
    ui.practiceTrackSelectEl.disabled = !enabled;
    for (const box of document.querySelectorAll('#practice-extra-tracks input')) box.disabled=!enabled;
  }
  if (ui?.playSelectedTrackToggleEl) ui.playSelectedTrackToggleEl.disabled = !enabled;
  if (ui?.playOtherTracksToggleEl) ui.playOtherTracksToggleEl.disabled = !enabled;
  for(const mode of ui?.viewModeRadios || [])mode.disabled = !enabled;
}

function updatePlayPauseLabel() {
  if (!ui?.playPauseButtonEl) return;
  ui.playPauseButtonEl.textContent = AppState.isPlaying ? '⏸ Pause' : '▶ Play';
  ui.playPauseButtonEl.setAttribute('aria-label', AppState.isPlaying ? 'Pause playback' : 'Play score');
  ui.playPauseButtonEl.title = AppState.isPlaying ? 'Pause playback' : 'Play score';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getTrackId(track, index) {
  return String(track?.index ?? index);
}

function getTrackById(trackId) {
  return AppState.tracks.find((track, index) => getTrackId(track, index) === String(trackId)) || null;
}

// Read-only notation metadata for companion PDF matching, requested only for the
// selected part. Never feed printed pitch or display time back to the trainer.
export function pdfWrittenPart(trackId) {
  const tracks=String(trackId).split(',').map(getTrackById);
  if (tracks.some(track=>!track)) return null;
  const bars=AppState.score.masterBars.map(()=>[]);
  const beats=new Map();
  for (const track of tracks) for (const staff of track.staves) for (const bar of staff.bars) {
    for (const voice of bar.voices) for (const beat of voice.beats) {
      const info={offset:beat.displayStart, duration:beat.displayDuration, grace:!!beat.graceType,
        notes:beat.notes.filter(n=>!n.isDead && !n.isTieDestination && !isPlaybackOnlyNote(n) && Number.isFinite(n.realValue)).map(n=>({
          midi:n.realValue, string:n.string>0 && n.string<=staff.tuning.length ? staff.tuning.length+1-n.string : null, fret:n.fret
        }))};
      beats.set(String(beat.id),info);
      bars[bar.index].push(info);
    }
  }
  return {name:tracks.map(track=>track.name).join(' + '),beats,bars};
}

function normalizeLabel(value) {
  return String(value ?? '').trim();
}

function isGenericTrackName(name, index) {
  const normalized = normalizeLabel(name).toLowerCase();
  if (!normalized) return true;
  return normalized === `track ${index + 1}` || normalized === `track${index + 1}`;
}

function getTrackInstrumentName(track) {
  return normalizeLabel(
    track?.playbackInfo?.programName
    || track?.playbackInfo?.instrument
    || track?.playbackInfo?.name
  );
}

function getTrackDisplayName(track, index) {
  const trackName = normalizeLabel(track?.name);
  const instrumentName = getTrackInstrumentName(track);

  if (trackName && instrumentName && !isGenericTrackName(trackName, index) && trackName.toLowerCase() !== instrumentName.toLowerCase()) {
    return `${trackName} — ${instrumentName}`;
  }

  if (trackName && !isGenericTrackName(trackName, index)) {
    return trackName;
  }

  if (instrumentName) {
    return instrumentName;
  }

  return `Track ${index + 1}`;
}

function buildTrackMeta(track) {
  const details = [];
  const shortName = normalizeLabel(track?.shortName);
  const instrumentName = getTrackInstrumentName(track);
  const trackName = normalizeLabel(track?.name);

  if (shortName && shortName.toLowerCase() !== trackName.toLowerCase() && shortName.toLowerCase() !== instrumentName.toLowerCase()) details.push(shortName);
  if (instrumentName && instrumentName.toLowerCase() !== trackName.toLowerCase()) details.push(instrumentName);
  if (track?.staves?.length) details.push(`${track.staves.length} staff${track.staves.length === 1 ? '' : 's'}`);
  return details.join(' • ') || 'Track loaded';
}

function syncPracticeTrackSelect() {
  if (!ui?.practiceTrackSelectEl) return;
  syncExtraPracticeTracks(AppState);
  ui.practiceTrackSelectEl.innerHTML = '';

  if (!AppState.tracks.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Load a score first';
    ui.practiceTrackSelectEl.appendChild(option);
    ui.practiceTrackSelectEl.disabled = true;
    return;
  }

  AppState.tracks.forEach((track, index) => {
    const option = document.createElement('option');
    option.value = getTrackId(track, index);
    option.textContent = `${index + 1}. ${getTrackDisplayName(track, index)}`;
    ui.practiceTrackSelectEl.appendChild(option);
  });

  ui.practiceTrackSelectEl.value = String(AppState.practiceTrackId ?? '');
  ui.practiceTrackSelectEl.disabled = !AppState.playerReady;
}

function syncViewModeSelect() {
  for(const mode of ui?.viewModeRadios || [])mode.checked=mode.value===(AppState.viewMode || 'practice-only');
}

function renderTrackList() {
  if (!ui?.trackListEl) return;
  ui.trackListEl.innerHTML = '';

  if (!AppState.tracks.length) {
    const item = document.createElement('li');
    item.className = 'track-placeholder';
    item.textContent = 'No tracks found in this file.';
    ui.trackListEl.appendChild(item);
    return;
  }

  AppState.tracks.forEach((track, index) => {
    const item = document.createElement('li');
    const trackId = getTrackId(track, index);
    const isPractice = practiceTrackIds(AppState).includes(trackId);
    item.className = `track-item${isPractice ? ' is-practice' : ''}`;

    let playState = 'Muted';
    if (isPractice) {
      playState = AppState.playSelectedTrack ? 'Selected track playback enabled' : 'Selected track muted';
    } else if (AppState.playOtherTracks) {
      playState = 'Backing track playback enabled';
    }

    const visibility = selectedScoreTracks(AppState).includes(track) ? 'Visible now' : 'Hidden in this view';

    item.innerHTML = `
      <div class="track-name">${index + 1}. ${escapeHtml(getTrackDisplayName(track, index))}</div>
      <div class="track-meta">${escapeHtml(buildTrackMeta(track))}</div>
      <div class="track-meta">${escapeHtml(visibility)}</div>
      <div class="track-meta">${escapeHtml(playState)}</div>
    `;
    ui.trackListEl.appendChild(item);
  });
}

function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('Could not read file.'));
    reader.readAsArrayBuffer(file);
  });
}

function renderMissingLibraryMessage() {
  if (!ui?.trackListEl) return;
  ui.trackListEl.innerHTML = '';
  const item = document.createElement('li');
  item.className = 'track-placeholder';
  item.innerHTML = 'alphaTab is not loaded. Put the alphaTab browser files under <code>assets/vendor/alphatab/</code> and make sure the file is named <code>alphaTab.js</code>.';
  ui.trackListEl.appendChild(item);
}

function detectAlphaTabGlobal() {
  const alphaTabGlobal = window.alphaTab;
  if (!alphaTabGlobal || !alphaTabGlobal.AlphaTabApi) return null;
  return alphaTabGlobal;
}

function getRenderedTracks() {
  return selectedScoreTracks(AppState);
}

function applyTrackRenderState() {
  if (!alphaTabApi || !AppState.tracks.length) return false;
  const renderedTracks = getRenderedTracks();
  if (!renderedTracks.length) return false;
  if(applyScoreLayout(renderedTracks))alphaTabApi.updateSettings();
  alphaTabApi.renderTracks(renderedTracks);
  hostCallbacks.onScoreDisplayChanged?.();
  return true;
}

function applyTrackPlaybackStateInternal() {
  if (!alphaTabApi || !AppState.tracks.length) return false;

  const practicing=new Set(practiceTrackIds(AppState));
  // Each channel group receives its final state directly; do not briefly
  // unmute other groups during live volume edits.
  for(const group of playbackGroups(AppState.tracks)) {
    const settings=AppState.audio.tracks[group.id] ?? {volumePercent:100,muted:false};
    const shouldPlay=group.tracks.some(track=>practicing.has(String(track.index)) ? AppState.playSelectedTrack : AppState.playOtherTracks);
    alphaTabApi.changeTrackMute(group.tracks, settings.muted || !shouldPlay);
    alphaTabApi.changeTrackVolume?.(group.tracks,settings.volumePercent/100);
  }

  renderTrackList();
  return true;
}

function applyTrackState() {
  const renderApplied = applyTrackRenderState();
  const playbackApplied = applyTrackPlaybackStateInternal();
  syncPracticeTrackSelect();
  syncViewModeSelect();
  renderTrackList();
  return renderApplied || playbackApplied;
}

export async function initAlphaTab(containerEl, callbacks = {}) {
  if (!containerEl) throw new Error('alphaTab container was not found.');

  hostCallbacks = {
    onScoreLoading: callbacks.onScoreLoading || null,
    onScoreLoadError: callbacks.onScoreLoadError || null,
    onScoreLoaded: callbacks.onScoreLoaded || null,
    onScoreDisplayChanged: callbacks.onScoreDisplayChanged || null,
    onNotationLayoutChanged: callbacks.onNotationLayoutChanged || null,
    onPlaybackTimelineChanged: callbacks.onPlaybackTimelineChanged || null,
    onPlayerFinished: callbacks.onPlayerFinished || null,
    onMediaScoreFinished: callbacks.onMediaScoreFinished || null,
    onPlayerPositionChanged: callbacks.onPlayerPositionChanged || null,
    onPlayerReady: callbacks.onPlayerReady || null,
    onSoundFontChanged: callbacks.onSoundFontChanged || null,
    onPlayerStateChanged: callbacks.onPlayerStateChanged || null,
    onMetronomeTick: callbacks.onMetronomeTick || null,
    onMetronomeError: callbacks.onMetronomeError || null,
    onLoopSelection: callbacks.onLoopSelection || null,
    onPracticeSeek: callbacks.onPracticeSeek || null,
    onScoreClick: callbacks.onScoreClick || null,
    onCountInChanged: callbacks.onCountInChanged || null,
    onMediaChanged: callbacks.onMediaChanged || null,
    onMediaScoreTarget: callbacks.onMediaScoreTarget || null,
  };

  ui = {
    loadedFileNameEl: document.getElementById('loaded-file-name'),
    playerStatusEl: document.getElementById('player-status'),
    playbackPositionEl: document.getElementById('playback-position'),
    scoreTitleEl: document.getElementById('score-title'),
    trackListEl: document.getElementById('track-list'),
    playPauseButtonEl: document.getElementById('play-pause-button'),
    stopButtonEl: document.getElementById('stop-button'),
    practiceTrackSelectEl: document.getElementById('practice-track-select'),
    playSelectedTrackToggleEl: document.getElementById('play-selected-track-toggle'),
    playOtherTracksToggleEl: document.getElementById('play-other-tracks-toggle'),
    viewModeRadios: ['view-practice-only','view-all-tracks','view-custom-tracks'].map(id=>document.getElementById(id)).filter(Boolean),
    scoreEmptyStateEl: document.getElementById('score-empty-state'),
    toolbarScoreValueEl: document.getElementById('toolbar-score-value'),
  };

  setScoreLoadedUiState(false);
  setScoreTitle('No score loaded');
  setToolbarScoreValue('—');
  setLoadedFileName('None');
  setStatus('Checking alphaTab assets…');
  setTransportEnabled(false);
  updatePracticeControlsEnabled(false);
  updatePlayPauseLabel();
  renderTrackList();
  syncPracticeTrackSelect();
  syncViewModeSelect();

  const alphaTabGlobal = detectAlphaTabGlobal();
  if (!alphaTabGlobal) {
    setStatus('alphaTab library not found. Check assets/vendor/alphatab/alphaTab.js');
    renderMissingLibraryMessage();
    return null;
  }


  const wrapperEl = document.getElementById('alphatab-wrapper');

  if (wrapperEl) {
    wrapperEl.tabIndex = 0;
    wrapperEl.style.touchAction = 'pan-x pan-y';
    if (!wrapperEl.dataset.scrollWheelBound) {
      wrapperEl.addEventListener('wheel', (event) => {
        const canScrollVertically = wrapperEl.scrollHeight > wrapperEl.clientHeight;
        const canScrollHorizontally = wrapperEl.scrollWidth > wrapperEl.clientWidth;
        if (!canScrollVertically && !canScrollHorizontally) return;

        const absDeltaX = Math.abs(event.deltaX);
        const absDeltaY = Math.abs(event.deltaY);
        const preferHorizontal = event.shiftKey || absDeltaX > absDeltaY;

        if (preferHorizontal && canScrollHorizontally) {
          wrapperEl.scrollLeft += event.deltaX || event.deltaY;
          event.preventDefault();
          return;
        }

        if (canScrollVertically) {
          wrapperEl.scrollTop += event.deltaY;
          event.preventDefault();
        }
      }, { passive: false });
      wrapperEl.dataset.scrollWheelBound = '1';
    }
  }

  alphaTabApi=createPlayer(containerEl,wrapperEl);
  registerPulseReader(inspectPulseScore);
  notationContainer=containerEl;
  bindPlayer(wrapperEl);
  void initializeSoundFont(alphaTabApi);
  setStatus('Choose a local score file to begin');
  return alphaTabApi;
}

// The MusicXML reader can attach an outer ending number to a new inner
// repeat. Restrict corrections to unambiguous ending runs. GP scores,
// explicit pass counts and unsupported combinations stay native.
const xmlPlayback=new WeakMap();

// A plain native D.C. or D.S. drops the matching Fine or To Coda.
// Require agreement on every sign between the XML and the stock reader.
function jumpEdits(bars,d,plan) {
  const ds=plan.segno!==undefined, fine=plan.fine!==undefined;
  const signs=[[plan.jump,ds ? d.JumpDalSegno : d.JumpDaCapo],
    [plan.segno,d.TargetSegno],[plan.fine,d.TargetFine],
    [plan.tocoda,d.JumpDaCoda],[plan.coda,d.TargetCoda]].filter(([i])=>i!==undefined);
  if (bars.some(b=>b.alternateEndings) ||
      bars.reduce((n,b)=>n+(b.directions?.size || 0),0)!==signs.length ||
      !signs.every(([i,sign])=>bars[i]?.directions?.has(sign))) return [];
  const jump=ds ? (fine ? d.JumpDalSegnoAlFine : d.JumpDalSegnoAlCoda)
    : (fine ? d.JumpDaCapoAlFine : d.JumpDaCapoAlCoda);
  return [[bars[plan.jump],{directions:new Set([jump])}]];
}

// A direction belongs to its movement. A valid return with Fine must
// finish that movement without ending the entire file. Translate those
// returns into bounded native passes, leaving the next movement reachable.
function movementEdits(bars,d,sections) {
  const changes=[];
  for (const {from,length,marks} of sections) {
    const part=bars.slice(from,from+length);
    if (part.length!==length || part.some(b=>b.repeatCount && b.repeatCount!==2)) return [];
    const {segno,dalsegno,dacapo,tocoda,coda,fine}=Object.fromEntries(marks.map(m=>[m.key,m]));
    const jump=dalsegno || dacapo;
    const opens=part.filter(b=>b.isRepeatStart), closes=part.filter(b=>b.repeatCount);
    const endings=part.filter(b=>b.alternateEndings);
    const last=part.at(-1);
    if (!jump) {
      if (marks.some(m=>m.key!=='segno')) return [];
      if (!endings.length) continue;
      // A completed standalone repeat followed by a separate first ending.
      if (opens.length===1 && opens[0]===closes[0] && closes.length===2 &&
          endings.length===1 && endings[0]===closes[1] && endings[0].alternateEndings===1 &&
          closes[0].index+1<closes[1].index) {
        changes.push([bars[closes[0].index+1],{isRepeatStart:true}]);
        continue;
      }
      // A partition of all numbered passes, with or without a final close.
      const runs=endings.filter((b,i)=>b.alternateEndings!==endings[i-1]?.alternateEndings);
      const mask=runs.reduce((n,b)=>n|b.alternateEndings,0);
      const passes=Math.log2(mask+1);
      if (opens.length!==1 || opens[0].index>=endings[0].index ||
          !Number.isInteger(passes) || passes<3 || passes>8 ||
          runs.reduce((n,b)=>n+b.alternateEndings,0)!==mask ||
          endings.at(-1).index-endings[0].index+1!==endings.length ||
          ![runs.length-1,runs.length].includes(closes.length) ||
          !closes.every((b,i)=>b===bars[(runs[i+1]?.index ?? endings.at(-1).index+1)-1])) return [];
      for (const bar of closes) changes.push([bar,{repeatCount:passes}]);
      continue;
    }

    if (new Set(marks.map(m=>m.key)).size!==marks.length || (dacapo && (dalsegno || segno)) ||
        (dalsegno && segno && dalsegno.id!==segno.id) ||
        (fine ? tocoda || coda : !tocoda || tocoda.id!==coda?.id)) return [];
    const origin=segno?.index ?? from,stop=(fine || tocoda).index;
    const back=bars[jump.index];
    if (origin>stop || stop>=jump.index || (fine ? back!==last : coda.index!==jump.index+1)) return [];

    if (endings.length) {
      if (!segno || opens.length!==1 || opens[0].index!==origin || closes.length!==1) return [];
      if (tocoda && closes[0].index<stop && endings.at(-1).index<stop &&
          endings[0].alternateEndings===1 && endings.at(-1).alternateEndings===2) {
        changes.push([back,{directions:new Set([d.JumpDalSegnoAlCoda])}]);
        continue;
      }
      // The first ending is also the third pass, reached via D.S. al Fine.
      if (!fine || endings.length!==2 || closes[0]!==endings[0] || endings[0].index!==stop ||
          endings[0].alternateEndings!==5 || endings[1].alternateEndings!==2 ||
          endings[1].index!==stop+1 || back.index<=endings[1].index) return [];
      changes.push([closes[0],{repeatCount:3}],[back,{repeatCount:3,alternateEndings:2,directions:null}]);
      continue;
    }

    // A repeat closing at the jump plays before it. A D.S. without a
    // local Segno must not jump into a preceding movement.
    if (opens.some(b=>b.index!==origin) || closes.some(b=>b!==back) ||
        (dalsegno && !segno && (!fine || opens.length || closes.length))) return [];
    const passes=back.repeatCount ? 3 : 2;
    if (!opens.length) changes.push([bars[origin],{isRepeatStart:true}]);
    changes.push([back,{directions:null,repeatCount:passes}]);
    if (dacapo || segno) for (let i=stop+1;i<=jump.index;i++)
      changes.push([bars[i],{alternateEndings:(1<<(passes-1))-1}]);
  }
  return changes;
}

// Verify every native sign before changing its playback interpretation.
// For printed commands the reader retains just the Segno and Coda glyphs.
function navigationEdits(bars,d,plan) {
  const signs={segno:d.TargetSegno,coda:d.TargetCoda,tocoda:d.JumpDaCoda,
    dalsegno:d.JumpDalSegno,dacapo:d.JumpDaCapo,fine:d.TargetFine};
  const expected=plan.original || (plan.segno===undefined?[]:
    [{index:plan.segno,key:'segno'},{index:plan.coda,key:'coda'}]);
  if (bars.reduce((n,b)=>n+(b.directions?.size || 0),0)!==expected.length ||
      !expected.every(({index,key})=>bars[index]?.directions?.has(signs[key]))) return [];
  if (plan.sections) return movementEdits(bars,d,plan.sections);
  if (!bars[plan.jump]) return [];
  const updated=new Map(expected.map(({index})=>[index,new Set()]));
  const put=(i,sign)=>{
    if (!updated.has(i)) updated.set(i,new Set());
    updated.get(i).add(sign);
  };
  if (plan.segno!==undefined) {
    put(plan.segno,d.TargetSegno);
    put(plan.tocoda,d.JumpDaCoda);
    put(plan.jump,d.JumpDalSegnoAlCoda);
    put(plan.coda,d.TargetCoda);
  } else if (plan.fine!==undefined) {
    put(plan.fine,d.TargetFine);
    put(plan.jump,d.JumpDaCapoAlFine);
  } else put(plan.jump,d.JumpDaCapo);
  if ([...updated.keys()].some(i=>!bars[i])) return [];
  return Array.from(updated,([i,directions])=>[bars[i],{directions}]);
}

function repeatEdits(bars,direction,plan) {
  if (plan.stanzas) {
    const bar=bars[plan.last];
    return bar?.repeatCount===2 && bars.every(b=>!b.directions?.size && !b.alternateEndings &&
      !b.isRepeatStart && (b===bar || !b.repeatCount)) ? [[bar,{repeatCount:plan.stanzas}]] : [];
  }
  if (plan.original || plan.written) return navigationEdits(bars,direction,plan);
  if (plan.jump!==undefined) return jumpEdits(bars,direction,plan);
  if (bars.some(b=>b.directions?.size || (b.repeatCount && b.repeatCount!==2))) return [];
  const runs=[];
  for (const bar of bars) {
    if (!bar.alternateEndings) continue;
    const last=runs.at(-1);
    if (last && last.at(-1).index===bar.index-1 && last[0].alternateEndings===bar.alternateEndings) last.push(bar);
    else runs.push([bar]);
  }
  const [first,second]=runs, changes=[];
  const opens=bars.filter(b=>b.isRepeatStart), closes=bars.filter(b=>b.repeatCount);
  const adjacent=(a,b)=>a.at(-1).index+1===b[0].index;

  // Implicit outer repeat with a one-bar repeat inside each ending.
  // Express the outer return as a native D.C. al Coda for playback only.
  // This lets both inner repeats use their own pass counter.
  if (runs.length===2 && first[0].alternateEndings===1 && second[0].alternateEndings===2 &&
      adjacent(first,second) && first[0].index>0 && opens.length===2 && closes.length===3 &&
      first.slice(1,-1).includes(opens[0]) && opens[0]===closes[0] &&
      first.at(-1)===closes[1] && second[0]===opens[1] && opens[1]===closes[2]) {
    return [
      [bars[first[0].index-1],{directions:new Set([direction.JumpDaCoda])}],
      [opens[0],{alternateEndings:0}],
      [closes[1],{repeatCount:0,directions:new Set([direction.JumpDaCapoAlCoda])}],
      [opens[1],{alternateEndings:0,directions:new Set([direction.TargetCoda])}]
    ];
  }

  // Independent pairs can both omit their opening. Start the second
  // at the first free bar following the preceding pair's last ending.
  if (plan.paired && !opens.length && closes.length===2 && runs.length===4 &&
      runs.every(([bar],i)=>bar.alternateEndings===1+i%2) && adjacent(first,second) &&
      adjacent(runs[2],runs[3]) && !adjacent(second,runs[2]) &&
      first.at(-1)===closes[0] && runs[2].at(-1)===closes[1])
    return [[bars[second.at(-1).index+1],{isRepeatStart:true}]];

  // A complete set of disjoint numbered endings shares one pass count.
  // The last ending is the only one without a backward repeat.
  if (runs.length>=2 && !opens.length && closes.length===runs.length-1 &&
      closes.every((bar,i)=>runs[i].at(-1)===bar && adjacent(runs[i],runs[i+1]))) {
    let used=0;
    for (const [bar] of runs) {
      const mask=bar.alternateEndings;
      if (mask<=0 || mask>255 || (used & mask)) return [];
      used|=mask;
    }
    const passes=Math.log2(used+1);
    if (Number.isInteger(passes) && passes>2 && runs.at(-1)[0].alternateEndings===2**(passes-1))
      return closes.map(bar=>[bar,{repeatCount:passes}]);
  }

  // The second ending of a completed pair can itself open a new repeat.
  for (const bar of opens) {
    const prev=bars[bar.index-1], group=bar.repeatGroup;
    if (prev?.alternateEndings===1 && prev.repeatCount===2 && bar.alternateEndings===2 &&
        group.opening===bar && group.closings.length===1 && group.closings[0]!==bar &&
        group.masterBars.every(b=>b===bar || !b.alternateEndings))
      changes.push([bar,{alternateEndings:0}]);
  }
  return changes;
}

// Register overrides against the actual score, never the saved bytes.
// A buzz roll can carry zero or missing strokes. In 1.9.0 this either
// silences the attack or generates zero-length MIDI events indefinitely.
// Use one ordinary attack for the written duration. Keep measured rolls.
function prepareXmlPlayback(score,notation,at) {
  const edits=notation.playback ? repeatEdits(score.masterBars,at.model.Direction,notation.playback) : [];
  const rebuild=edits.length>0;
  if (notation.tremolos) {
    for (const track of score.tracks) for (const staff of track.staves)
      for (const bar of staff.bars) for (const voice of bar.voices) for (const beat of voice.beats) {
        const effect=beat.tremoloPicking;
        if (effect && (!(effect.getDurationAsTicks(beat.duration)>0) ||
            (effect.style===at.model.TremoloPickingStyle.BuzzRoll && effect.marks===0)))
          edits.push([beat,{tremoloPicking:undefined}]);
      }
  }
  if (edits.length) xmlPlayback.set(score,{edits,rebuild});
}

// Both native methods consume this model synchronously. Restore the
// actual notation before rendering, including when MIDI generation fails.
function withXmlPlayback(score,generate) {
  const plan=xmlPlayback.get(score);
  if (!plan) return generate();
  const {edits,rebuild}=plan;
  const original=edits.map(([item,fields])=>[item,Object.fromEntries(Object.keys(fields).map(k=>[k,item[k]]))]);
  try {
    for (const [item,fields] of edits) Object.assign(item,fields);
    if (rebuild) score.rebuildRepeatGroups();
    return generate();
  } finally {
    for (const [item,fields] of original) Object.assign(item,fields);
    if (rebuild) score.rebuildRepeatGroups();
  }
}

function createPlayer(containerEl,wrapperEl) {
  const alphaTabGlobal=detectAlphaTabGlobal();
  class TrainerPlayer extends alphaTabGlobal.AlphaTabApi {
    loadMidiForScore() {
      return withXmlPlayback(this.score,()=>super.loadMidiForScore());
    }
    updateSyncPoints() {
      return withXmlPlayback(this.score,()=>super.updateSyncPoints());
    }
  }
  return new TrainerPlayer(containerEl, {
    core: {
      engine: 'svg',
      includeNoteBounds: true,
      scriptFile: runtimeUrl,
      fontDirectory: getAssetUrl('./assets/vendor/alphatab/font/'),
    },
    display: {
      // Keep all musical voices equally readable; correctness overlays own
      // their separate green/red colors and do not use these native defaults.
      resources: scoreColors(AppState.ui.appearance),
      scale: AppState.ui.zoomPercent / 100,
      layoutMode: alphaTabGlobal.LayoutMode?.Page,
      systemsLayoutMode: alphaTabGlobal.SystemsLayoutMode?.Automatic,
    },
    player: {
      enablePlayer: true,
      playerMode: alphaTabGlobal.PlayerMode?.EnabledSynthesizer,
      enableCursor: true,
      enableAnimatedBeatCursor: false,
      enableElementHighlighting: VISUAL_MODES.playbackHighlight,
      scrollElement: wrapperEl,
      scrollMode: AppState.ui.autoScroll ? alphaTabGlobal.ScrollMode?.Continuous : alphaTabGlobal.ScrollMode?.Off,
    },
  });
}

// Project onto the disposable playback model only. Library and download bytes
// retain every original GP flag. Standard beat text survives worker and print.
function applyGpCues(score,gpif) {
  const {BendPoint,BendType}=detectAlphaTabGlobal().model;
  for(const {beat,strings,note,offset} of gpCues(gpif,score)) {
    if(beat) {
      const label='Tap str '+strings.join('+');
      if(!beat.text?.endsWith(label))beat.text=beat.text ? beat.text+' · '+label : label;
      beat.tap=false;
    } else {
      // Four-point automatic bend classification flattens an interior valley
      // on worker readback. Spell the same curve as a native five-point
      // custom bend. Repeating the identical midpoint adds no pitch or time.
      const [start,end]=note.bendPoints;
      note.bendPoints=[start,new BendPoint(offset,0),new BendPoint(offset,0),new BendPoint(offset,0),end];
      note.bendType=BendType.Custom;
    }
  }
}

// Extra source evidence is optional. Keep it out of saved file data and
// discard it with the corresponding score. Ordinary alphaTab loading still
// receives the original file, including compressed MusicXML.
const sourceNotation=new WeakMap();
function xmlNotation(xml) {
  // Keep the tremolo safeguard even when other optional metadata cannot be read.
  const notation={};
  try {
    const root=typeof xml==='string' ? new DOMParser().parseFromString(xml,'application/xml').documentElement : xml;
    notation.tremolos=!!root.querySelector('ornaments > tremolo');
    notation.playback=readXmlPlayback(root);
    Object.assign(notation,{crossVoiceTies:readCrossVoiceTies(root),
      xmlTrills:readXmlTrills(root),tabDoublings:readTabDoublings(root)});
  } catch { /* Keep native links when reading supplemental metadata fails. */ }
  return notation;
}

function playbackTimelineFor(api,score,midiFile,source=AppState.currentScoreFile) {
  const {midi}=detectAlphaTabGlobal();
  return buildPlaybackTimeline(api.tickCache,{
    score,midiFile,midiTypes:midi.MidiEventType,...sourceNotation.get(source),
    tempo:score?.tempo || 120,ticksPerQuarter:new midi.MidiFile().division,
  });
}

function bindPlayer(wrapperEl,prepared=null) {
  const alphaTabGlobal=detectAlphaTabGlobal(),api=alphaTabApi;
  let scoreDragging=false,scoreMouseDown=null;
  // Ignore late notifications from an engine that was just retired.
  const listen=(event,handler)=>event?.on(value=>{if(api===alphaTabApi)handler(value);});
  const metronomeType = alphaTabGlobal.midi.MidiEventType.AlphaTabMetronome;
  alphaTabApi.midiEventsPlayedFilter = [...new Set([...(alphaTabApi.midiEventsPlayedFilter || []), metronomeType])];
  listen(api.midiEventsPlayed,event => {
    if (AppState.media.preview || !AppState.isPlaying || AppState.mode === 'wait' || !AppState.playerReady || !AppState.metronome.enabled) return;
    for (const midi of event.events || []) {
      if (midi.type !== metronomeType) continue;
      const output = alphaTabApi.player?.output;
      const context = output?.context;
      const eventMs = tickToTimeMs(AppState.playbackTimeline, midi.tick);
      const positionMs = tickToTimeMs(AppState.playbackTimeline, AppState.tickPosition);
      // Native events describe the end of a processed audio block. Locate the
      // click within that block, then map it to the speaker's output clock.
      const age = eventMs === null || positionMs === null ? 0 : Math.max(0, (positionMs - eventMs) / AppState.playbackSpeed / 1000);
      const blockSeconds = context ? (output instanceof alphaTabGlobal.synth.AlphaSynthScriptProcessorOutput ? 4096 : 128) / context.sampleRate : 0;
      const delay = audibleDelayMs(context, context ? context.currentTime + blockSeconds - age : undefined);
      const timer = setTimeout(() => {
        realtimePulseTimers.delete(timer);
        if (AppState.isPlaying && AppState.mode !== 'wait' && AppState.metronome.enabled) hostCallbacks.onMetronomeTick?.();
      }, delay);
      realtimePulseTimers.add(timer);
    }
  });
  listen(api.renderStarted,()=>{clearNotationDrawing();loopOverlay?.replaceChildren();});
  listen(api.postRenderFinished,()=>{
    clearNotationDrawing();drawNotationFeedback();drawLoopShading();
    hostCallbacks.onNotationLayoutChanged?.();
  });
  function scoreLoaded(score) {
    cancelRealtimePulses();
    const loadedScore = score || alphaTabApi.score || null;
    scoreChordDiagramDefaults=prepared?.chords ?? chordDiagramDefaultsFor(loadedScore);
    AppState.playbackTimeline = null;
    AppState.score = loadedScore;
    AppState.scoreHasChordDiagrams=loadedScore ? hasChordDiagramData(loadedScore) : null;
    // alphaTab raises scoreLoaded before MIDI generation and initial rendering,
    // so apply a saved placement override before the native render begins.
    applyChordDiagramPlacement();
    applyNotationDisplay();
    AppState.currentScoreFile=pendingScoreFile;
    pendingScoreFile=null;
    AppState.audio.tracks={};
    mixerMidi=null;mixerEvents=null;finishMixerReload(false);
    AppState.tracks = loadedScore?.tracks ?? [];
    scoreNoteLookup=new Map();notationMarks=[];clearNotationDrawing();
    for(const track of AppState.tracks)for(const staff of track.staves||[])for(const bar of staff.bars||[])
      for(const voice of bar.voices||[])for(const beat of voice.beats||[])for(const note of beat.notes||[])scoreNoteLookup.set(String(note.id),note);
    AppState.alphaTabReady = true;
    AppState.playerReady = false;
    AppState.isPlaying = false;
    AppState.tickPosition = 0;
    AppState.timePositionMs = 0;
    AppState.pitchOffsetSemitones = 0;

    restorePracticeTracks(AppState);
    rememberTrackNames(AppState.tracks);
    restoreTrackVisibility(AppState);
    if(applyScoreLayout(getRenderedTracks()) || prepared)alphaTabApi.updateSettings();
    syncPracticeTrackSelect();
    syncViewModeSelect();
    renderTrackList();

    setScoreLoadedUiState(Boolean(loadedScore));
    setScoreTitle(loadedScore?.title || loadedScore?.music || 'Untitled score');
    setStatus('Score loaded. Waiting for player.');
    setPlaybackPosition(0);
    updatePlayPauseLabel();
    if (wrapperEl) {
      requestAnimationFrame(() => {
        if(api!==alphaTabApi)return;
        wrapperEl.scrollTop = 0;
        wrapperEl.scrollLeft = 0;
      });
    }
    hostCallbacks.onScoreLoaded?.(loadedScore);
  }
  listen(api.scoreLoaded,scoreLoaded);

  // midiLoad supplies the generated file for this exact traversal before player acknowledgement.
  const generatedMidi=new WeakMap();
  function midiLoad(file) {
    finishMixerReload(false);
    applyReviewedPulses(file,AppState.currentScoreFile?.compatibility,window.alphaTab.midi.MidiEventType.AlphaTabMetronome);
    mixerMidi=file;
    mixerEvents=null;
    applyMixerPrograms();
    if(alphaTabApi.tickCache)generatedMidi.set(alphaTabApi.tickCache,file);
  }
  listen(api.midiLoad,midiLoad);
  // scoreLoaded, midiLoaded and playerReady replay their current values on
  // registration. midiLoad does not, so keep the exact generated MIDI file.
  if(prepared)midiLoad(prepared.midiFile);
  listen(api.midiLoaded,() => {
    if(mixerReload){mixerReload.loaded=true;return;}
    if(AppState.media.preview)return;
    AppState.playbackTimeline=prepared?.timeline ?? playbackTimelineFor(api,AppState.score,generatedMidi.get(api.tickCache));
    hostCallbacks.onPlaybackTimelineChanged?.(AppState.playbackTimeline);
  });
  listen(api.playbackRangeChanged,()=>{
    if(mixerReload?.loaded)mixerReload.rangeRestored=true;
  });

  listen(api.playerReady,() => {
    if(mixerReload || AppState.audio.changingSoundFont) {
      applyTrackPlaybackStateInternal();
      applyPlaybackPitchOffset(AppState.pitchOffsetSemitones);
      return;
    }
    AppState.playerReady = true;
    applyMasterVolume();
    applyPlaybackPitchOffset(AppState.pitchOffsetSemitones);
    alphaTabApi.playbackSpeed=AppState.playbackSpeed;
    setTransportEnabled(true);
    updatePracticeControlsEnabled(AppState.tracks.length > 0);
    if(prepared) {
      prepared=null;
      applyTrackPlaybackStateInternal();
      hostCallbacks.onScoreDisplayChanged?.();
      drawNotationFeedback();
      drawLoopShading();
    } else applyTrackState();
    if(AppState.media.editing){if(editingCountIn===null)editingCountIn=alphaTabApi.countInVolume;alphaTabApi.countInVolume=0;alphaTabApi.isLooping=false;alphaTabApi.playbackRange=null;}
    setStatus('Player ready');
    if(AppState.media.preview) {
      if(AppState.media.returning) {
        // Restoring the range can seek to its start; restore the saved cursor last.
        applyPracticeLoop(AppState.practiceLoop.range);
        applyTrackPlaybackStateInternal();
        savedWaitTransport=mediaSnapshot.wait;
        if(savedWaitTransport){alphaTabApi.isLooping=false;alphaTabApi.countInVolume=0;alphaTabApi.playbackRange=null;}
        mediaRestoreTick=mediaSnapshot.tick;
        alphaTabApi.tickPosition=mediaRestoreTick;
      } else {alphaTabApi.player.output.handler=nativeMediaHandler(mediaHandler);alphaTabApi.updateSyncPoints();}
      hostCallbacks.onMediaChanged?.();
      // Switching directly from Audio bypasses the editor's exit handler.
      // Restore the loop on the new player after reconciling omitted visits.
      const range=AppState.practiceLoop.range;
      if(range && !AppState.media.returning && !AppState.media.editing && !savedWaitTransport &&
        !alphaTabApi.playbackRange)applyPracticeLoop(range);
    }
    hostCallbacks.onPlayerReady?.();
  });

  listen(api.playerFinished,() => {
    hostCallbacks.onPlayerFinished?.();
    // Native continuous loops do not insert count-ins. With this option on,
    // let native playback finish, then pre-roll before starting the next pass.
    if(!AppState.media.editing && AppState.mode==='realtime' && AppState.practiceLoop.enabled && AppState.practiceLoop.countIn) {
      startCountIn(AppState.practiceLoop.range.startTick,ok=>{if(ok)alphaTabApi.play();});
    }
  });

  let synthStopped=false;
  listen(api.playerStateChanged,(event) => {
    if(mixerReload)return;
    const state = event?.state ?? event;
    const normalizedState = typeof state === 'number' ? state : String(state).toLowerCase();
    if (normalizedState === 1 || normalizedState === 'playing' || event?.stopped) {
      pendingPause = null;
      resumePending = false;
    }
    else if (AppState.isPlaying) expectPauseSnap();
    AppState.isPlaying = !AppState.countInActive && (normalizedState === 1 || normalizedState === 'playing');
    synthStopped=event?.stopped===true && !AppState.isPlaying && !AppState.media.preview;
    if (!AppState.isPlaying) cancelRealtimePulses();
    updatePlayPauseLabel();
    if(!AppState.countInActive)setStatus(AppState.isPlaying ? 'Playing' : 'Paused');
    hostCallbacks.onPlayerStateChanged?.(state);
  });

  listen(api.playerPositionChanged,(event) => {
    // A final worklet block can arrive after the Reset seek and Stopped
    // callback. Advancing the stopped clock would skip the first Wait note.
    // Paused seeks, external recordings and the next Play still pass through.
    if(synthStopped && !event?.isSeek && !AppState.media.preview && !AppState.media.returning)return;
    if(mixerReload) {
      // Wait for the range acknowledgement so the MIDI reset and a seek to
      // the loop start cannot be mistaken for the final restored position.
      if(mixerReload.rangeRestored && event.isSeek && Math.abs(event.currentTime-mixerReload.time)<0.01)finishMixerReload(true);
      return;
    }
    // A recreated synthesizer sends initial zero-position messages before its
    // saved seek acknowledgement. Keep those out of both practice controllers.
    if(AppState.media.returning) {
      if(mediaRestoreTick!==null && Math.abs(event.currentTick-mediaRestoreTick)<=3) {
        AppState.tickPosition=event.currentTick;AppState.timePositionMs=event.currentTime;
        AppState.media.preview=false;AppState.media.returning=false;
        AppState.media.points=null;AppState.media.clock=null;AppState.media.timingPlan=null;
        mediaTimingPlan=null;mediaPlanTransitionTick=null;
        mediaSnapshot=null;mediaHandler=null;mediaRestoreTick=null;
        hostCallbacks.onMediaChanged?.();
      }
      return;
    }
    const range=AppState.media.editing?null:AppState.practiceLoop.range;
    if(event?.isSeek && pendingPause?.visit && !scoreDragging) {
      // Redirect before loop clamping. Only the final acknowledgement should
      // reach grading, still as a pause rather than an intentional seek.
      const target=repeatPauseTarget(event.currentTick,range);
      if(target!==null){api.tickPosition=target;return;}
    }
    if(event?.isSeek && range && !scoreDragging && (event.currentTick<range.startTick || event.currentTick>=range.endTick)) {
      // External playback reports tick zero until its recording handler is attached.
      // Seeking during that transition would synchronously report zero again.
      if(AppState.media.preview && !AppState.playerReady)return;
      alphaTabApi.tickPosition=range.startTick;return;
    }
    const explicitSeekAck=explicitPlanSeek && !explicitPlanSeek.acknowledged && performance.now()<=explicitPlanSeek.expires && event.isSeek && Math.abs(event.currentTick-explicitPlanSeek.tick)<=4;
    if(event?.isSeek && !pendingPause && !explicitSeekAck && !scoreDragging) {
      const recordingTime=omittedPlanSeekTime(event.currentTick);
      if(recordingTime!==null) {
        // Native score clicks seek the provider but do not project its new time
        // back to the paused score. Move both to the next retained visit (or
        // the final held boundary); explicit recording scrubs stay authoritative.
        // The native transport is already positioning. Pausing again can queue
        // an old beat snap after Stop and overwrite its new beginning position.
        // A synchronous acknowledgement may still report the omitted bar.
        // The outer seek sets the final provider time and notifies practice.
        if(!issuingPlanSeek)seekMediaTime(recordingTime,{nativeSeek:true});
        return;
      }
    }
    if (event?.isSeek) cancelRealtimePulses();
    // The full alphaTab API seeks to the current beat's start on Pause.
    // This acknowledgement is transport positioning, not a new practice attempt.
    const isPauseSnap = Boolean(event?.isSeek && pendingPause);
    const isPlanTransition=Boolean(event?.isSeek && mediaPlanTransitionTick!==null && Math.abs(event.currentTick-mediaPlanTransitionTick)<=4);
    if(isPlanTransition)mediaPlanTransitionTick=null;
    if (event?.isSeek) pendingPause = null;
    if (isPauseSnap) AppState.isPlaying = false;
    else if (event?.isSeek) resumePending = false;
    const currentTime = event?.currentTime ?? 0;
    AppState.timePositionMs = currentTime;
    const currentTick=event?.currentTick ?? 0;
    // The final native audio block can report a position just beyond a
    // loop before it wraps. Keep the displayed playhead inside the loop.
    // Practice still gets the untouched tick and time of every block.
    const synthLoop=range && api.isLooping && !AppState.media.preview && !event?.isSeek;
    AppState.tickPosition=synthLoop?Math.min(currentTick,range.endTick-1):currentTick;
    if(cursorRevealTick!==null && Math.abs(AppState.tickPosition-cursorRevealTick)<=3){cursorRevealTick=null;revealScoreCursor(cursorRevealReason);}
    AppState.playbackSpeed = alphaTabApi.playbackSpeed || 1;
    setPlaybackPosition(currentTime);
    if(explicitSeekAck)explicitPlanSeek.acknowledged=true;
    if(explicitPlanSeek && performance.now()>explicitPlanSeek.expires)explicitPlanSeek=null;
    if(!explicitSeekAck)hostCallbacks.onPlayerPositionChanged?.({
      currentTime,
      currentTick,
      at: performance.now(),
      speed: AppState.playbackSpeed,
      isSeek: Boolean(event?.isSeek),
      isPauseSnap,
      isPlanTransition,
    });
  });

  // A score click/drag is an intentional seek, even when paused and no native
  // Pause snap was emitted. Do not let an unused pause acknowledgement mask it.
  listen(api.beatMouseDown,beat => {
    resumePending=false;
    hostCallbacks.onPracticeSeek?.();
    mediaPausePosition=null;explicitPlanSeek=null;pendingPause=null;if(AppState.mode!=='wait')cancelCountIn();scoreMouseDown=beat.id;
  });
  listen(api.beatMouseMove,beat => {if(scoreMouseDown!==null && scoreMouseDown!==beat.id)scoreDragging=true;});
  listen(api.beatMouseUp,beat => {
    const clicked=scoreMouseDown!==null && !scoreDragging;
    const selected=scoreDragging ? wholeMeasureSelection(AppState.playbackTimeline,alphaTabApi.playbackRange) : null;
    scoreMouseDown=null;scoreDragging=false;
    if(AppState.media.editing){
      alphaTabApi.playbackRange=null;
      if(clicked && beat) {
        const target=scoreTargetForBeat(AppState.playbackTimeline,beat.id,alphaTabApi.tickPosition);
        if(target)hostCallbacks.onMediaScoreTarget?.(target);
      }
      return;
    }
    if(selected)hostCallbacks.onLoopSelection?.(selected);
    else {
      // A native single click clears its range. Retain our enabled loop instead.
      alphaTabApi.playbackRange=savedWaitTransport ? null : AppState.practiceLoop.range;
      const range=AppState.practiceLoop.range,tick=alphaTabApi.tickPosition;
      if(range && (tick<range.startTick || tick>=range.endTick))alphaTabApi.tickPosition=range.startTick;
      if(clicked && beat)hostCallbacks.onScoreClick?.(alphaTabApi.tickPosition);
    }
  });

  // alphaTab forwards a bank failure as a generic API error before reporting
  // it through the synth. Let the font loader handle it once.
  listen(api.error,error => queueMicrotask(()=>{
    if(api!==alphaTabApi || soundFontErrors.has(error))return;
    if(mixerReload){finishMixerReload(false);return;}
    pendingScoreFile=null;
    hostCallbacks.onScoreLoadError?.(error);
    console.error('alphaTab error:', error);
    setStatus(error?.message || 'alphaTab error');
  }));

}

// Exercise the same native MusicXML reader and performed repeat order before
// replacing the open score. Keep the temporary score out of the live player.
export function previewPracticeScore(bytes) {
  const at=detectAlphaTabGlobal(), settings=new at.Settings();
  const readerBytes=xmlReaderBytes(bytes);
  const score=at.importer.ScoreLoader.loadScoreFromBytes(readerBytes,settings);
  if (score.tracks.length!==1 || !score.masterBars.length) throw Error('Choose a single playable notation part.');
  const file=new at.midi.MidiFile();
  const generator=new at.midi.MidiFileGenerator(score,settings,new at.midi.AlphaSynthMidiFileHandler(file));
  const notation=xmlNotation(decodeScoreXml(readerBytes));
  prepareXmlPlayback(score,notation,at);
  withXmlPlayback(score,()=>generator.generate());
  const timeline=buildPlaybackTimeline(generator.tickLookup,{score,midiFile:file,midiTypes:at.midi.MidiEventType,
    tempo:score.tempo || 120,ticksPerQuarter:file.division,...notation});
  const events=getPracticeEvents(timeline,score.tracks[0].index).filter(e=>e.pitches.length);
  if (!events.length) throw Error('No playable pitches were recognized in this part.');
  const visited=new Set(timeline.measures.map(v=>v.measureNumber));
  return {bars:score.masterBars.length,visits:timeline.measures.length,skipped:score.masterBars.length-visited.size,
    attacks:events.length,first:events[0].pitchNames};
}

// Parse the secondary score without giving it to the active player or renderer.
export function readFingeringScore(bytes) {
  const at = detectAlphaTabGlobal();
  const settings = new at.Settings();
  const score = at.importer.ScoreLoader.loadScoreFromBytes(bytes,settings);
  const tracks = score.tracks.filter(track => track.staves.length === 1 &&
    !track.staves[0].isPercussion && track.staves[0].tuning?.length);
  if (!tracks.length) throw Error('Choose a Guitar Pro file with a fretted instrument part.');
  const file = new at.midi.MidiFile();
  const generator = new at.midi.MidiFileGenerator(score,settings,new at.midi.AlphaSynthMidiFileHandler(file));
  generator.generate();
  const timeline = buildPlaybackTimeline(generator.tickLookup,{score,tempo:score.tempo,ticksPerQuarter:file.division});
  return {timeline,tracks:tracks.map(track => ({
    index:track.index,name:track.name || 'Part '+(track.index+1),
    staves:track.staves.map(staff => ({tuning:Array.from(staff.tuning),capo:staff.capo || 0,
      transpositionPitch:staff.transpositionPitch || 0}))
  }))};
}

// Keep the original renderer, player and practice controllers live until the
// replacement has a real layout AND a playable MIDI timeline. Moving the ready
// element into the score pane avoids a second load and a second failure window.
let cancelPreparation=null;
async function prepareReplacement(score,source,generation,beforeReplace) {
  if(soundFontChange)await soundFontChange;
  if(generation!==scoreLoadGeneration)return false;
  const wrapper=document.getElementById('alphatab-wrapper');
  const stage=document.createElement('div'),container=document.createElement('div');
  stage.inert=true;
  stage.className='score-load-stage';
  stage.style.width=(wrapper.clientWidth || wrapper.parentElement.clientWidth || window.innerWidth)+'px';
  stage.append(container);
  document.body.append(stage);
  let api,timeout,failed=null,abandoned=false;
  const preparation=new AbortController();
  const unsubscribe=[];
  const release=()=>{
    preparation.abort();
    clearTimeout(timeout);
    for(const off of unsubscribe.splice(0))off();
    stage.remove();
    if(api && api!==alphaTabApi){api.destroy();api=null;}
  };
  let cancel;
  try {
    api=createPlayer(container,wrapper);
    const tracks=score.tracks;
    const state={score,tracks,currentScoreFile:source,practiceTrackId:getTrackId(tracks[0],0),
      viewMode:AppState.viewMode,scoreHasChordDiagrams:hasChordDiagramData(score),
      ui:{...AppState.ui,autoScroll:false}};
    rememberTrackNames(tracks);
    restorePracticeTracks(state);
    restoreTrackVisibility(state);
    const selected=selectedScoreTracks(state);
    const chords=chordDiagramDefaultsFor(score);
    applyChordDiagramPlacement(state,chords);
    applyNotationDisplay(api,state);
    applyScoreLayout(selected,api,container,state);
    api.updateSettings();
    let midiFile,rendered=false,loaded=false,ready=false;
    await new Promise((resolve,reject)=>{
      const check=()=>{if(rendered && loaded && ready && midiFile)resolve();};
      const fail=error=>{
        failed=error instanceof Error?error:new Error(error?.message || 'The score could not be prepared.');
        reject(failed);
      };
      cancel=()=>{abandoned=true;resolve();release();};
      cancelPreparation=cancel;
      unsubscribe.push(
        api.error.on(error=>queueMicrotask(()=>{if(!soundFontErrors.has(error))fail(error);})),
        api.midiLoad.on(file=>{
          applyReviewedPulses(file,source.compatibility,window.alphaTab.midi.MidiEventType.AlphaTabMetronome);
          midiFile=file;check();
        }),
        api.midiLoaded.on(()=>{loaded=true;check();}),
        api.postRenderFinished.on(()=>{rendered=api.score===score;check();}),
        api.playerReady.on(()=>{ready=true;check();})
      );
      timeout=setTimeout(()=>fail(new Error('The new score took too long to render or start its player.')),60000);
      if(!api.load(score,selected.map(track=>track.index)))fail(new Error('The new score could not be rendered.'));
      else loadSynthSoundFont(api,AppState.audio.soundFont,{signal:preparation.signal}).catch(error=>{
        if(!preparation.signal.aborted)fail(error);
      });
    });
    clearTimeout(timeout);
    if(abandoned || generation!==scoreLoadGeneration)return false;
    if(failed)throw failed;
    const timeline=playbackTimelineFor(api,score,midiFile,source);
    if(!timeline?.measures.length)throw new Error('The new score has no playable measures.');
    if(beforeReplace && !await beforeReplace())return false;
    if(abandoned || generation!==scoreLoadGeneration)return false;
    if(failed)throw failed;

    const previous=alphaTabApi;
    beginScoreReplacement(source);
    container.id='alphatab-container';
    notationContainer.replaceWith(container);
    notationContainer=container;
    alphaTabApi=api;
    previous.destroy();
    bindPlayer(wrapper,{chords,midiFile,timeline});
    return true;
  } catch(error) {
    if(abandoned || generation!==scoreLoadGeneration)return false;
    if(api===alphaTabApi)throw error;
    throw new Error((error.message || 'Could not open this score.')+' Your previous score is still open.',{cause:error});
  } finally {
    if(cancelPreparation===cancel)cancelPreparation=null;
    release();
  }
}

function beginScoreReplacement(file) {
  recordingClock?.stop();
  cursorRevealTick=null;cursorRevealGeneration++;
  waitMetronome?.stop();waitMetronome=null;
  if(AppState.media.preview) {
    // This player is about to be destroyed. Do not restart its synthesizer.
    mediaHandler?.pause();
    mediaPausePosition=null;explicitPlanSeek=null;
    // A new score supersedes restoration of the previous practice position.
    AppState.media.preview=false;AppState.media.returning=false;AppState.media.points=null;AppState.media.clock=null;AppState.media.timingPlan=null;mediaSnapshot=null;mediaHandler=null;mediaRestoreTick=null;mediaTimingPlan=null;mediaPlanTransitionTick=null;
  }
  AppState.currentScoreFile=null;
  pendingScoreFile=file;
  resumePending = false;
  pendingPause = null;
  cancelCountIn();
  releaseWaitTransport();
  alphaTabApi.pause();
  // The range belongs to this score. The loop count is a player preference.
  AppState.practiceLoop={enabled:false,countIn:AppState.practiceLoop.countIn,startIndex:0,endIndex:0,range:null};
  loopOverlay?.replaceChildren();
  alphaTabApi.isLooping=false;
  alphaTabApi.playbackRange=null;

  // Only clear targets once the replacement has been read and accepted.
  AppState.playbackTimeline = null;
  AppState.playerReady = false;
  hostCallbacks.onScoreLoading?.();
  hostCallbacks.onPlaybackTimelineChanged?.(null);
  setLoadedFileName(file.fileName);
  setScoreLoadedUiState(false);
  setScoreTitle('Loading…');
  setStatus('Loading score…');
  setTransportEnabled(false);
  updatePracticeControlsEnabled(false);
  setPlaybackPosition(0);
  const wrapperEl = document.getElementById('alphatab-wrapper');
  if (wrapperEl) wrapperEl.scrollTop = 0;
}

// Use a disposable native score. Generating MIDI mutates its model, so this
// score never enters the renderer or the current practice session.
export function inspectPulseScore(bytes,gpif,at=detectAlphaTabGlobal()){
  const settings=new at.Settings();
  const score=at.importer.ScoreLoader.loadScoreFromBytes(bytes,settings);
  if(!score.tracks.length || !score.masterBars.length)throw Error('No playable Guitar Pro score.');
  const bars=[];
  for(const [index,master] of score.masterBars.entries()){
    for(const track of score.tracks)for(const staff of track.staves){
      for(const voice of staff.bars[index].voices){
        for(const line of (voice.beats[0]?.text??'').split(/\r?\n/)){
          const cue=/^Written (\d+)\/(\d+)$/.exec(line);
          if(cue)bars.push([index+1,Number(cue[1]),Number(cue[2]),
            master.timeSignatureNumerator,master.timeSignatureDenominator]);
        }
      }
    }
  }
  const file=new at.midi.MidiFile(),types=at.midi.MidiEventType;
  const generator=new at.midi.MidiFileGenerator(score,settings,new at.midi.AlphaSynthMidiFileHandler(file));
  generator.generate();
  const timeline=buildPlaybackTimeline(generator.tickLookup,{score,midiFile:file,midiTypes:types,
    ticksPerQuarter:file.division,tempo:score.tempo || 120});
  const visits=generator.tickLookup.masterBars.map(v=>[v.masterBar.index+1,v.start,v.end]);
  if(!visits.length || visits.length!==timeline.measures.length || timeline.similePracticeIssues?.length ||
    !score.tracks.some(t=>getPracticeEvents(timeline,t.index).length) ||
    visits.some(([number,start,end],i)=>{
      const m=timeline.measures[i];
      return m.measureNumber!==number || m.startTick!==start || m.endTick!==end;
    }))throw Error('The performed measures could not be verified for this correction.');
  const ticks=[];
  for(const track of file.tracks)for(const e of track.events)
    if(e.type===types.AlphaTabMetronome)ticks.push(e.tick-(file.tickShift||0));
  ticks.sort((a,b)=>a-b);
  return {bars,visits,ticks,division:file.division,timeline};
}

export async function loadScoreFile(file, beforeReplace, scorePulse) {
  if (!alphaTabApi) throw new Error('alphaTab is not ready yet. Fix the alphaTab asset path first.');
  if (!file) return false;
  const generation=++scoreLoadGeneration;
  cancelPreparation?.();
  cancelNotationTabChoice();
  const buffer = await readFileAsArrayBuffer(file);
  if(generation!==scoreLoadGeneration)return false;
  const bytes = new Uint8Array(buffer);
  let hash=null;
  try {hash=await fingerprint(bytes);} catch { /* Display still works without persistence. */ }
  if(generation!==scoreLoadGeneration)return false;
  const gpif=await readGpif(bytes);
  const compatibility=checkScoreCompatibility(hash,gpif);
  if(scorePulse!==undefined){
    if(!/\.gp$/i.test(file.name))throw Error('Metronome adjustments require a Guitar Pro .gp file.');
    scorePulse=await verifyScorePulse(bytes,scorePulse);
    if(generation!==scoreLoadGeneration)return false;
    checkPulseBinding(scorePulse,hash,gpif);
    compatibility.pulse=scorePulse.pulse;
  }
  if(generation!==scoreLoadGeneration)return false;
  const plainXml=/\.(xml|musicxml)$/i.test(file.name);
  const readerBytes=plainXml ? xmlReaderBytes(bytes) : bytes;
  let input=readerBytes;
  if (/\.midi?$/i.test(file.name)) {
    try {
      const {midiToMusicXml} = await import('./midi-score-import.js');
      input = await midiToMusicXml(bytes);
    } catch (error) {
      if (generation !== scoreLoadGeneration) return false;
      throw error;
    }
  }
  let notation={};
  if (/\.mxl$/i.test(file.name) && typeof DOMParser!=='undefined') {
    try { notation=xmlNotation(await extractMusicXmlFromMxl(bytes)); }
    catch { /* Fall back to the native links when extra metadata is unavailable. */ }
    if (generation!==scoreLoadGeneration) return false;
  }
  // Only explicit partwise MusicXML pairs qualify. Other formats retain their
  // native loader path; bulk library storage never parses or repairs scores.
  if(plainXml && typeof DOMParser!=='undefined') {
    const xml=new DOMParser().parseFromString(decodeScoreXml(readerBytes),'application/xml');
    const root=xml.documentElement;
    if(root?.localName==='score-partwise' && !xml.querySelector('parsererror')) {
      notation=xmlNotation(root);
      const list=[...root.children].find(node=>node.localName==='part-list');
      const groups=[],active=new Map();let index=0;
      for(const node of list?.children || []) {
        if(node.localName==='part-group') {
          const number=node.getAttribute('number') || '1';
          if(node.getAttribute('type')==='start')active.set(number,[]);
          else if(active.has(number)){groups.push(active.get(number));active.delete(number);}
        } else if(node.localName==='score-part') {
          for(const group of active.values())group.push(index);
          index++;
        }
      }
      if(groups.some(group=>group.length===2)) {
        const at=detectAlphaTabGlobal();
        input=at.importer.ScoreLoader.loadScoreFromBytes(readerBytes,alphaTabApi.settings);
        const pairs=findNotationTabPairs(input,groups);
        if(pairs.length) {
          const selected=[];
          for(const pair of pairs) {
            const combine=await chooseNotationTabPair(pair);
            if(generation!==scoreLoadGeneration)return false;
            if(combine)selected.push(pair);
          }
          if(selected.length) {
            try {
              const repaired=rebuildPairedMusicXml(xml,selected);
              const repairedBytes=new TextEncoder().encode(new XMLSerializer().serializeToString(repaired));
              input=at.importer.ScoreLoader.loadScoreFromBytes(repairedBytes,alphaTabApi.settings);
              const repairs=selected.map(pair=>({notation:input.tracks[pair.notation.index],tab:input.tracks[pair.tab.index],transfers:[]}));
              for(const pair of repairs)combineNotationTabPair(input,pair);
              notation={tremolos:notation.tremolos}; // Combined tracks no longer have the original part indices.
            } catch(error) {
              // Fail closed: never partially merge or conceal a reconciliation failure.
              input=readerBytes;
              window.alert(`The parts were kept separate. ${error.message}`);
            }
          }
        }
      }
    }
  }
  if(generation!==scoreLoadGeneration)return false;
  // Parse a replacement once, with the same settings as the native byte loader.
  // Pass the resulting Score to the player, as for combined MusicXML parts.
  const inspectCues=gpif && /\bname\s*=\s*["'](?:Tapped|BendMiddleValue)["']/.test(gpif);
  if((AppState.currentScoreFile || compatibility.pulse || inspectCues || notation.playback || notation.tremolos) && input instanceof Uint8Array) {
    input=detectAlphaTabGlobal().importer.ScoreLoader.loadScoreFromBytes(input,alphaTabApi.settings);
  }
  if(AppState.currentScoreFile && (!input?.tracks?.length || !input.masterBars?.length))
    throw new Error('This file has no playable score. Your current score is still open.');
  if(notation.playback || notation.tremolos)prepareXmlPlayback(input,notation,detectAlphaTabGlobal());
  if(inspectCues && input?.tracks)applyGpCues(input,gpif);
  if(compatibility.pulse)countInView(input,compatibility);
  const source={fileName:file.name,bytes,hash,compatibility,...(scorePulse?{scorePulse}:{})};
  // The reader or a personal report can change while the worker prepares
  // a replacement. Recheck before retiring the old player.
  const canReplace=async()=>{
    if(beforeReplace && !await beforeReplace())return false;
    if(generation!==scoreLoadGeneration)return false;
    if(scorePulse)checkPulseBinding(scorePulse,hash,gpif);
    return true;
  };
  if (notation.crossVoiceTies?.length || notation.xmlTrills || notation.tabDoublings?.length) sourceNotation.set(source,notation);
  if(AppState.currentScoreFile)return prepareReplacement(input,source,generation,canReplace);
  if(soundFontChange)await soundFontChange;
  if(!await canReplace())return false;
  if(generation!==scoreLoadGeneration)return false;
  beginScoreReplacement(source);
  const accepted=alphaTabApi.load(input);
  if(!accepted)pendingScoreFile=null;
  return accepted;
}

// Display-only intent: no mixer calls, trainer synchronization, seek or pause.
export function applyVisibleTracks(mode,ids=AppState.customTrackIds) {
  if(!alphaTabApi || !AppState.playerReady || !TRACK_VIEW_MODES.includes(mode))return false;
  if(mode==='custom' && ids===AppState.customTrackIds && !AppState.customTrackSelectionSet)ids=practiceTrackIds(AppState);
  const selected=validTrackIds(ids,AppState.tracks);
  if(mode==='custom' && !selected.length)return false;
  AppState.viewMode=mode;AppState.customTrackIds=selected;
  if(mode==='custom')AppState.customTrackSelectionSet=true;
  saveTrackVisibility(AppState);
  syncViewModeSelect();
  return applyTrackRenderState();
}

export function setRenderedTracks(trackIds) {
  if (!alphaTabApi || !Array.isArray(trackIds) || !trackIds.length) return false;
  const tracks = trackIds.map((trackId) => getTrackById(trackId)).filter(Boolean);
  if (!tracks.length) return false;
  if(applyScoreLayout(tracks))alphaTabApi.updateSettings();
  alphaTabApi.renderTracks(tracks);
  return true;
}

function clickVolume() {
  const recording=AppState.media.preview && !AppState.media.returning && AppState.mode==='realtime';
  const master=recording?AppState.audio.mediaPercent:AppState.audio.masterPercent;
  return AppState.metronome.volumePercent/100*master/100;
}

export function applyMasterVolume() {
  const volume=AppState.audio.masterPercent/100;
  if(alphaTabApi?.player)alphaTabApi.masterVolume=AppState.media.preview?(AppState.mode==='wait' && !AppState.media.editing?0:AppState.audio.mediaPercent/100):volume;
  syncWaitMetronome();
  stopCountInAudio?.setVolume?.(clickVolume());
  recordingClock?.setVolume(clickVolume());
}

export function applyTrackMixer() {return AppState.playerReady && applyTrackPlaybackStateInternal();}

export function applyPlaybackPitchOffset(semitones) {
  if(!Number.isInteger(semitones) || semitones < -12 || semitones > 12)return false;
  AppState.pitchOffsetSemitones=semitones;
  if(!AppState.playerReady || !alphaTabApi || !AppState.tracks.length)return true;
  if(typeof alphaTabApi.changeTrackTranspositionPitch!=='function')return false;
  alphaTabApi.changeTrackTranspositionPitch(AppState.tracks,semitones);
  return true;
}

export function applyPlaybackTrackState({ practiceTrackId, additionalPracticeTrackIds, playSelectedTrack = AppState.playSelectedTrack, playOtherTracks = AppState.playOtherTracks, viewMode = AppState.viewMode } = {}) {
  if (practiceTrackId != null || additionalPracticeTrackIds != null) {
    const primary=practiceTrackId ?? AppState.practiceTrackId;
    const extras=additionalPracticeTrackIds ?? (String(primary)===AppState.practiceTrackId?AppState.additionalPracticeTrackIds:[]);
    if (!setPracticeTracks(AppState,primary,extras)) return false;
    savePracticeTracks(AppState);
  }
  AppState.playSelectedTrack = Boolean(playSelectedTrack);
  AppState.playOtherTracks = Boolean(playOtherTracks);
  AppState.viewMode = TRACK_VIEW_MODES.includes(viewMode) ? viewMode : 'practice-only';

  return applyTrackState();
}

export function updateAlphaTabSettings(nextSettings) {
  if (!alphaTabApi || !nextSettings) return false;
  alphaTabApi.settings.fillFromJson(nextSettings);
  alphaTabApi.updateSettings();
  alphaTabApi.render();
  return true;
}

export function applyScoreDisplay() {
  if(!alphaTabApi)return false;
  const scale=AppState.ui.zoomPercent/100;
  const zoomChanged=alphaTabApi.settings.display.scale!==scale;
  const chordDiagramsChanged=applyChordDiagramPlacement();
  const notationChanged=applyNotationDisplay();
  alphaTabApi.settings.display.scale=scale;
  const layoutChanged=applyScoreLayout(getRenderedTracks());
  alphaTabApi.updateSettings();
  if(layoutChanged || zoomChanged || chordDiagramsChanged || notationChanged)alphaTabApi.render();
  hostCallbacks.onScoreDisplayChanged?.();
  return true;
}

export function printScore() {
  if(!alphaTabApi || !AppState.score || !AppState.playerReady)return false;
  // Native print builds a clean, noninteractive renderer of the visible tracks.
  // App feedback, fretboard and media UI never enter that renderer.
  alphaTabApi.print(undefined,{display:{layoutMode:window.alphaTab.LayoutMode.Page,barsPerRow:-1,lastSystemFillThreshold:1,systemsLayoutMode:window.alphaTab.SystemsLayoutMode.Automatic,startBar:1,barCount:-1,resources:scoreColors('light',{print:true})}});
  return true;
}

export function play() {
  if(AppState.media.preview)return toggleMediaPlayback({practicePlay:true});
  if (!alphaTabApi || !AppState.playerReady || AppState.audio.changingSoundFont) return false;
  if(AppState.media.editing){alphaTabApi.playPause();return true;}
  if(AppState.countInActive){cancelCountIn();return true;}
  const range=AppState.practiceLoop.range;
  const tick=alphaTabApi.tickPosition ?? AppState.tickPosition;
  if (!AppState.isPlaying && range && (tick < range.startTick || tick >= range.endTick)) alphaTabApi.tickPosition=range.startTick;
  if (AppState.isPlaying) {beginManualPause();alphaTabApi.playPause();}
  else if(practiceCountIn())startCountIn(range && (tick<range.startTick || tick>=range.endTick) ? range.startTick : tick,ok=>{if(ok)alphaTabApi.play();});
  else alphaTabApi.play();
  return true;
}

export function setPlaybackSpeed(speed) {
  if (!alphaTabApi || !Number.isFinite(speed) || speed < 0.25 || speed > 2) return false;
  if(AppState.media.preview) {
    try{mediaHandler.playbackRate=speed;}catch(error){setStatus(error.message);return false;}
  }
  if(speed!==AppState.playbackSpeed)recordingClock?.stop();
  AppState.playbackSpeed=speed;
  alphaTabApi.playbackSpeed=speed;
  return true;
}

const realtimePulseTimers = new Set();
function cancelRealtimePulses() {
  recordingClock?.stop();
  for (const timer of realtimePulseTimers) clearTimeout(timer);
  realtimePulseTimers.clear();
}

// Share the pre-rendered native Sonivox click across score and recording outputs.
// This avoids the live ScriptProcessor loop's buffer starvation on restarts.
let waitMetronome = null, waitMetronomeLoading = null, clickBufferPromise=null;
let mediaClickContext=null;
function clickContext() {
  if(alphaTabApi?.player?.output?.context)return alphaTabApi.player.output.context;
  if(!mediaClickContext || mediaClickContext.state==='closed')mediaClickContext=new AudioContext();
  return mediaClickContext;
}
let waitMetronomeState = { enabled: false, running: false, bpm: 120, volume: 0 };

function syncWaitMetronome() {
  waitMetronome?.sync({...waitMetronomeState,volume:waitMetronomeState.volume*AppState.audio.masterPercent/100});
}

function loadClickBuffer(context) {
  if(!clickBufferPromise) {
    clickBufferPromise=fetch(getAssetUrl('./assets/metronome-click.wav')).then(async response=>{
      if(!response.ok)throw new Error('Could not load the metronome click.');
      return context.decodeAudioData(await response.arrayBuffer());
    }).catch(error=>{clickBufferPromise=null;throw error;});
  }
  return clickBufferPromise;
}

let recordingClock=null,recordingClockLoading=false;
function recordingClickEnabled() {
  return AppState.media.preview && !AppState.media.editing && !AppState.media.returning &&
    AppState.mode==='realtime' && AppState.metronome.enabled;
}

async function prepareRecordingClock() {
  if(recordingClockLoading)return;
  recordingClockLoading=true;
  try {
    const context=clickContext();
    // Resume in the Play or Metronome gesture even when count-in is off.
    if(context.state!=='running')await context.resume();
    if(!recordingClock) {
      const buffer=await loadClickBuffer(context);
      recordingClock=createRecordingMetronome(context,buffer,()=>{
        if(recordingClickEnabled() && AppState.isPlaying)hostCallbacks.onMetronomeTick?.();
      });
    }
  } catch(error) {
    if(!recordingClickEnabled())return;
    AppState.metronome.enabled=false;
    setStatus(error.message || 'Recording metronome unavailable');
    hostCallbacks.onMetronomeError?.();
  } finally {recordingClockLoading=false;}
}

function updateRecordingClock(timeMs,playing) {
  if(!recordingClock)return;
  if(!playing || !AppState.isPlaying || AppState.countInActive || !recordingClickEnabled() || !mediaSnapshot) {
    recordingClock.stop();return;
  }
  const snapshot=mediaSnapshot,alignment=mediaTimingPlan || mediaPoints,range=AppState.practiceLoop.range;
  if(snapshot.clickAlignment!==alignment || snapshot.clickRange!==range) {
    recordingClock.stop();
    snapshot.beats=recordingBeats(snapshot.clickTicks,AppState.playbackTimeline,mediaPoints,mediaTimingPlan,range);
    snapshot.clickAlignment=alignment;snapshot.clickRange=range;
  }
  recordingClock.update(snapshot.beats,timeMs,AppState.playbackSpeed,clickVolume(),AppState.countInAfterBreak);
}

async function prepareWaitMetronome() {
  try {
    const context=clickContext(),buffer=await loadClickBuffer(context);
    if(context!==clickContext())return;
    waitMetronome = createMetronomeClock(context, buffer, () => {
      if (waitMetronomeState.enabled && waitMetronomeState.running && AppState.mode === 'wait') hostCallbacks.onMetronomeTick?.();
    });
    syncWaitMetronome();
  } catch (error) {
    AppState.metronome.enabled = false;
    setStatus(error.message || 'Wait metronome unavailable');
    hostCallbacks.onMetronomeError?.();
  } finally { waitMetronomeLoading = null; }
}

let countInGeneration=0,stopCountInAudio=null;
export function cancelCountIn() {
  countInGeneration++;stopCountInAudio?.();stopCountInAudio=null;
  const active=AppState.countInActive;AppState.countInActive=false;
  if(active){setStatus('Paused');hostCallbacks.onCountInChanged?.();}
}

export function startCountIn(tick,onComplete) {
  cancelCountIn();
  const generation=countInGeneration;
  AppState.countInActive=true;AppState.isPlaying=false;
  cancelRealtimePulses();waitMetronome?.stop();
  alphaTabApi?.player?.output?.activate();
  setStatus('Count-in…');hostCallbacks.onCountInChanged?.();
  const pulseScore=countInView(AppState.score,AppState.currentScoreFile?.compatibility);
  const timing=countInTiming(AppState.playbackTimeline,pulseScore,tick,AppState.playbackSpeed,
    AppState.mode==='wait' ? waitMetronomeState.bpm : null);
  if(AppState.media.preview && AppState.mode==='realtime') {
    // Use the local slope inside the upcoming measure. At a shared barline
    // its preceding visit may end on the other side of an explanation.
    const timeline=AppState.playbackTimeline;
    const from=Math.min(Math.max(0,Math.floor(tick)),timeline.endTick-1);
    const projected=t=>mediaTimingPlan?planTimeAtTick(mediaTimingPlan,t,t===from?'start':'end'):
      mediaTimeAtTick(mediaPoints,timeline,t);
    const a=projected(from),b=projected(from+1);
    const scoreStep=tickToTimeMs(timeline,from+1)-tickToTimeMs(timeline,from);
    // A held note or a long recording gap between close score anchors
    // measures elapsed playback time, but gives no useful pulse to count.
    const stretch=a!=null && b!=null && scoreStep>0?(b-a)/scoreStep:NaN;
    if(stretch>0 && stretch<=2 && timing.secondsPerBeat*stretch>=0.05)timing.secondsPerBeat*=stretch;
  }
  (async()=>{
    const context=clickContext();
    // Unlock audio during the Play gesture, even on the first uncached click.
    const resume=context.state==='running'?undefined:context.resume();
    const [buffer]=await Promise.all([loadClickBuffer(context),resume]);
    if(generation!==countInGeneration)return;
    stopCountInAudio=scheduleCountIn(context,buffer,timing,clickVolume(),
      (beat,beats)=>{setStatus(`Count-in ${beat} / ${beats}`);},()=>{
        stopCountInAudio=null;
        if(generation!==countInGeneration)return;
        AppState.countInActive=false;onComplete(true);hostCallbacks.onCountInChanged?.();
      });
  })().catch(error=>{
    if(generation!==countInGeneration)return;
    cancelCountIn();setStatus(error.message || 'Count-in unavailable');onComplete(false);
  });
}

export function setMetronomeVolume(volume, options = {}) {
  if (!alphaTabApi || !Number.isFinite(volume) || volume < 0 || volume > 1) return false;
  // The native percussion sample is quiet beside full chords, particularly
  // in GeneralUser. Only this synth channel needs gain. The other clocks
  // use a separate recorded click and the slider's original 0–1 range.
  const clickGain = AppState.audio.soundFont === 'high' ? 5 : 2.5;
  const nativeVolume = options.wait || AppState.media.preview ? 0 : volume * clickGain;
  if (alphaTabApi.metronomeVolume !== nativeVolume) alphaTabApi.metronomeVolume = nativeVolume;
  if (options.wait || !options.enabled || !options.running) cancelRealtimePulses();
  if(recordingClickEnabled() && options.enabled && options.running && !recordingClock && !recordingClockLoading)prepareRecordingClock();
  waitMetronomeState = { enabled: Boolean(options.wait && options.enabled), running: Boolean(options.running),
    bpm: Number.isFinite(options.bpm) && options.bpm > 0 ? options.bpm : 120, volume };
  if (waitMetronomeState.enabled && !waitMetronome && !waitMetronomeLoading) waitMetronomeLoading = prepareWaitMetronome();
  syncWaitMetronome();
  return true;
}

export function applyPracticeLoop(range,{retainMediaPosition=false,restoring=false}={}) {
  if(!retainMediaPosition){mediaPausePosition=null;explicitPlanSeek=null;}
  if (!alphaTabApi) return false;
  if(AppState.media.editing){alphaTabApi.isLooping=false;alphaTabApi.playbackRange=null;drawLoopShading();return true;}
  if (range && (!Number.isFinite(range.startTick) || !(range.endTick > range.startTick) ||
      range.startTick < 0 || range.endTick > (AppState.playbackTimeline?.endTick ?? 0))) return false;
  cancelCountIn();alphaTabApi.pause();
  alphaTabApi.isLooping=Boolean(range && !AppState.practiceLoop.countIn);
  alphaTabApi.playbackRange=range;
  cursorRevealTick=null;cursorRevealGeneration++;
  if(range) {
    if(!AppState.media.returning){cursorRevealReason=restoring?'restore-loop':'seek';cursorRevealTick=range.startTick;}
    alphaTabApi.tickPosition=range.startTick;
    // Explicit range choices reveal the paused destination, too. Repeat the
    // reveal on the seek acknowledgement because native cursor layout is async.
    if(!AppState.media.returning)revealScoreCursor(cursorRevealReason);
  }
  drawLoopShading();
  return true;
}

export function pause() {
  if(AppState.isPlaying && AppState.media.preview){pauseAtRecordingTime();return true;}
  if(AppState.countInActive){cancelCountIn();return true;}
  if (!alphaTabApi || !AppState.playerReady || !AppState.isPlaying) return false;
  beginManualPause();
  alphaTabApi.playPause();
  AppState.isPlaying = false;
  updatePlayPauseLabel();
  setStatus('Paused');
  return true;
}

// Explicit paused browsing, shared by fretboard arrows. Never starts playback.
export function seekPausedTick(tick) {
  mediaPausePosition=null;explicitPlanSeek=null;
  if(!alphaTabApi || !AppState.playerReady || AppState.media.editing || !Number.isFinite(tick))return false;
  resumePending=false;
  hostCallbacks.onPracticeSeek?.();
  cancelCountIn();alphaTabApi.pause();
  pendingPause=null;
  AppState.isPlaying=false;
  const recordingTime=omittedPlanSeekTime(tick);
  if(recordingTime!==null)seekMediaTime(recordingTime,{nativeSeek:true});
  else {alphaTabApi.tickPosition=tick;AppState.tickPosition=tick;}
  updatePlayPauseLabel();
  setStatus('Paused');
  return true;
}

export function stop() {
  resumePending=false;
  mediaPausePosition=null;explicitPlanSeek=null;
  if (!alphaTabApi) return false;
  pendingPause = null;
  mediaScoreFinished=false;
  cancelCountIn();
  // Stop is asynchronous with the native worker. Reveal again when its reset
  // position arrives, after native cursor layout, without starting playback.
  cursorRevealGeneration++;cursorRevealReason='reset';
  cursorRevealTick=AppState.ui.autoScroll?(alphaTabApi.playbackRange?.startTick ?? 0):null;
  AppState.isPlaying = false;
  alphaTabApi.stop();
  if(AppState.ui.autoScroll)revealScoreCursor('reset');
  AppState.isPlaying = false;
  updatePlayPauseLabel();
  return true;
}

export function getAlphaTabApi() {
  return alphaTabApi;
}


// Wait Mode keeps native playback paused and seeks directly between targets.
let savedWaitTransport = null;
let waitTransportGeneration = 0;
export function acquireWaitTransport() {
  mediaPausePosition=null;
  if (!alphaTabApi) return;
  waitTransportGeneration++;
  if (savedWaitTransport) return;
  savedWaitTransport = {range:alphaTabApi.playbackRange,looping:alphaTabApi.isLooping,countIn:alphaTabApi.countInVolume};
  // This runs from the Play button's user gesture, before MIDI-driven resumes.
  alphaTabApi.player?.output?.activate();
  alphaTabApi.isLooping=false;
  alphaTabApi.countInVolume=0;
}
export function holdWaitAtTick(tick) {
  if(!alphaTabApi)return;
  explicitPlanSeek=null;
  if(AppState.media.preview){mediaHandler?.pause();mediaHandler.masterVolume=0;}
  alphaTabApi.pause();
  alphaTabApi.playbackRange=null;
  // Paused seeks place the native cursor but skip playback scrolling.
  const samePosition=AppState.tickPosition===tick;
  cursorRevealGeneration++;
  cursorRevealReason='wait';
  cursorRevealTick=AppState.ui.autoScroll ? tick : null;
  alphaTabApi.tickPosition=tick;
  if(samePosition && AppState.ui.autoScroll)revealScoreCursor('wait');
}
export function playWaitSegment(startTick,endTick) {
  if(!alphaTabApi || !(endTick>startTick))return;
  alphaTabApi.pause();
  alphaTabApi.playbackRange={startTick,endTick};
  alphaTabApi.tickPosition=startTick;
  alphaTabApi.play();
}
export function pauseWaitTransport() {resumePending=false;cancelCountIn();alphaTabApi?.pause();}
export function resumeWaitTransport() {alphaTabApi?.play();}
export function releaseWaitTransport() {
  cancelCountIn();
  if(!alphaTabApi || !savedWaitTransport)return;
  waitTransportGeneration++;
  alphaTabApi.pause();
  alphaTabApi.playbackRange=savedWaitTransport.range;
  alphaTabApi.isLooping=savedWaitTransport.looping;
  alphaTabApi.countInVolume=savedWaitTransport.countIn;
  savedWaitTransport=null;
}
export function finishWaitTransport(tick) {
  // Defer the final seek and cancel it if the session changes in this stack.
  const generation=waitTransportGeneration;
  queueMicrotask(() => {
    if(alphaTabApi && savedWaitTransport && generation===waitTransportGeneration)holdWaitAtTick(tick);
  });
  // Restore pre-Wait looping/count-in/range only on Stop or mode exit.
}
