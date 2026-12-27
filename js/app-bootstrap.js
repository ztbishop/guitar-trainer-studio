import {initPdfCompanion,playbackVisitAt} from './pdf-companion.js';
import {initTrackVisibilityControls} from './track-visibility-controls.js';
import {applyVisibleTracks} from './alphatab-host.js';
import {applyAppearance} from './appearance.js';
import {initBriefErrorControls} from './brief-error-controls.js';
import {renderBendFeedback} from './bend-feedback.js';
import {initPitchGaugeLayout} from './pitch-gauge-layout.js';
import {pitchGaugePreview} from './pitch-gauge-preview.js';
import {slideGaugeKey,slideGaugeMode,slideGaugeSettings} from './slide-gauge-settings.js';
import {createLivePitchGauge} from './pitch-gauge-live.js';
import {initPitchMonitor} from './pitch-monitor.js';
import {bendAccuracy} from './bend-practice.js';
import {slideMode} from './slide-practice.js';
import {initEdition} from './app-edition.js';
import {practiceTrackKey} from './practice-tracks.js';
import {initToleranceGuide,syncPracticeMenuSummary} from './practice-menu.js';
import {clearPracticeReview,showMidiConnection,showPracticeOverview} from './practice-overview.js';
import {initMidiCaptureControls,captureFeedbackView} from './midi-capture.js';
// app-bootstrap.js
// Owns: startup wiring and module initialization order
// Do NOT: let this grow into a giant logic file

import { pdfWrittenPart, initAlphaTab, loadStockReader, loadScoreFile as loadNativeScoreFile, play, stop, applyPlaybackTrackState, acquireWaitTransport, holdWaitAtTick, pauseWaitTransport, releaseWaitTransport, finishWaitTransport, setPlaybackSpeed, setMetronomeVolume, applyPracticeLoop, startCountIn } from './alphatab-host.js';
import { initScoreDrop, readScoreSelection, isTrainerJson } from './score-drop.js';
import {canTrainSpeed,finishSpeedTrainingPass} from './speed-trainer.js';
import { AppState } from './app-state.js';
import { WaitController } from './wait-controller.js';

import { formatStringHint, midiToNoteName } from './note-utils.js';
import { initFretboard, renderFretboard } from './fretboard-ui.js';
import {initFretboardControls} from './fretboard-controls.js';
import {initPracticeKeyboard,keyboardFeedback} from './practice-keyboard.js';
import {initFingeringControls} from './fingering-controls.js';
import {FretboardHeldNotes} from './fretboard-held-notes.js';
import {fretboardBeats,fretboardStepTick,fretboardContext} from './fretboard-context.js';
import {revealScoreTarget,seekPausedTick} from './alphatab-host.js';
import { buildNotationMarks, buildFretboardModel, buildWrongPitchMarks, fretboardDisplayEvent, needsKeyboardOffer, scoreFeedbackWindow } from './practice-visuals.js';
import { buildWrongFretMarks, buildTabErrorTargets } from './tab-feedback.js';
import { buildPolyMistakeMarks, buildPolyWrongFretMarks } from './poly-feedback.js';
import { setNotationFeedback } from './alphatab-host.js';
import { initMidiRouter, setActiveMidiInput, clearActiveMidiNotes, saveActiveMidiSettings } from './midi-router.js';
import {
  advanceRealtimeClock,
  handlePlaybackPosition,
  handlePlaybackState,
  finishRealtimeSession,
  resetRealtimeSession,
  realtimeHeldFeedback,
  realtimeBendFeedback,realtimeSlides,
  buildExpectedEventsFromPracticeTrack,
  handleMidiEvent,
  refreshTrainerMatchState,
  updateActiveTargetsFromPlayback,
} from './practice-engine.js';
import { initScoreLibrary } from './score-library.js';
import {LibraryStore} from './library-store.js';
import {initDemoScores} from './demo-scores.js';
import { initToolbar } from './toolbar-ui.js';
import { initPlaybackToolbar, playbackRunning } from './playback-toolbar.js';
import { initTransportControls } from './transport-controls.js';
import { initChordControls } from './chord-controls.js';
import { initAttemptControls } from './attempt-controls.js';
import { initDisplayControls } from './display-controls.js';
import { applyScoreDisplay,printScore,pitchGaugeNotationBounds } from './alphatab-host.js';
import {initScorePrintControls} from './score-print-controls.js';
import {applyMasterVolume,applyTrackMixer,applyPlaybackPitchOffset,setTrackSound,setSynthSoundFont} from './alphatab-host.js';
import {initAudioControls} from './audio-controls.js';
import {initPitchControls} from './pitch-controls.js';
import {readPracticePreferences,createToleranceProfiles,FEEDBACK_PREFERENCE_KEYS} from './practice-preferences.js';
import {heldNoteLimit} from './held-note-tolerance.js';
import {readDisplayPreferences,saveDisplayPreferences} from './display-preferences.js';
import {initMediaControls} from './media-controls.js';
import {practiceEvents,planPracticeRange,practiceTimingPlan} from './media-practice.js';
import {initLessonImport} from './lesson-import.js';
import {initTextTab} from './text-tab-dialog.js';
import {initPracticeReference} from './practice-reference.js';
import {initWorkspacePanels} from './workspace-panels.js';
import {readPitchRange,savePitchRange,validPitchRange,validPitchSettling} from './midi-pitch.js';
import {frameTask} from './frame-task.js';
import {beginMediaPlayback,endMediaPlayback,toggleMediaPlayback,pauseMediaPlayback,updateMediaPosition,seekMediaTime,seekMediaTick,embeddedMedia,applyMediaSyncPoints,setMediaEditing,revealMediaScoreTarget,showDraftPosition} from './alphatab-host.js';

let transportControls=null;
let syncPlaybackToolbar;
let chordControls=null;
let attemptControls=null;
let audioControls=null,scoreLibrary=null,mediaControls=null,pitchControls=null;
let briefErrorControls=null;
let waitUiRevision=0,suppressWaitPaint=false;
const scheduleMidiUi=frameTask(()=>renderMidiUi());
let pitchMonitor,gaugeLayout;
const currentSlides=()=>AppState.mode==='wait'?waitController.session?.slides:realtimeSlides();
const liveGauge=createLivePitchGauge();
const schedulePitchUi=frameTask(()=>{
  const visible=!AppState.listenOnly && !AppState.countInActive &&
    AppState.playerReady && !AppState.media.editing && !AppState.media.returning;
  const preview=pitchGaugePreview(AppState,waitController.session?.events);
  const bend=AppState.mode==='wait'?waitController.session?.bends.feedback:realtimeBendFeedback();
  const live=liveGauge.read(AppState,preview,currentSlides(),bend);
  const gauge=renderBendFeedback(visible?live:null,document,preview,schedulePitchUi);
  gaugeLayout?.update(gauge,pitchMonitor.gaugePosition);
});

const waitController = new WaitController({
  acquire:acquireWaitTransport,hold:holdWaitAtTick,
  pause:pauseWaitTransport,release:releaseWaitTransport,finish:finishWaitTransport,
  countIn:startCountIn,
  countInOnPlay:()=>AppState.countInOnPlay,
  countInOnResume:()=>AppState.countInOnResume,
}, state => {
  waitUiRevision++;
  AppState.waitTrainer=state;
  if(AppState.mode==='wait')AppState.activeTargets=state.currentEvent?[state.currentEvent]:[];
  if(AppState.mode==='wait' && !suppressWaitPaint)renderTrainerUi();
});

const MIDI_DEBUG_STORAGE_KEY = 'gts.showMidiDebug';
let fretboardControls=null,fretboardBrowseTick=null;
let renderKeyboard;
const fretboardHeldNotes=new FretboardHeldNotes();

function fretboardBeatList() {
  const track=fretboardControls?.instrument()==='keyboard'?practiceTrackKey(AppState):AppState.practiceTrackId;
  return fretboardBeats(AppState.playbackTimeline,track,AppState.practiceLoop.enabled?AppState.practiceLoop.range:null);
}

function stepFretboard(direction) {
  if(!AppState.playerReady || AppState.media.editing)return;
  const trainer=AppState.mode==='wait'?AppState.waitTrainer:AppState.trainer;
  const browsing=fretboardBrowseTick!==null && Math.abs(fretboardBrowseTick-AppState.tickPosition)<=3 && !AppState.isPlaying;
  const origin=browsing?fretboardBrowseTick:trainer?.currentEvent?.startTick??AppState.tickPosition;
  const tick=fretboardStepTick(fretboardBeatList(),origin,direction);
  browsePracticeTick(tick,'fretboard-step');
}

function browsePracticeTick(tick,reason) {
  if(!Number.isFinite(tick) || !AppState.playerReady || AppState.media.editing)return false;
  // Reuse the existing new-attempt lifecycle; no grading rules change.
  waitController.stop();pauseWaitTransport();clearActiveMidiNotes();
  configureWaitSession({preserveReview:true});resetRealtimeSession(reason);
  const positioned=seekPausedTick(tick);
  if(positioned)fretboardBrowseTick=tick;
  renderTrainerUi();
  return positioned;
}

let toleranceProfiles;
function savePracticePreferences(state){toleranceProfiles.save(state);}
function configureWaitSession({preserveReview=false}={}) {
  if(!preserveReview)clearPracticeReview();
  toleranceProfiles?.sync(AppState);
  waitController.configure(practiceEvents(AppState),AppState.practiceLoop.range?.endTick ?? practiceTimingPlan(AppState)?.visits.at(-1).endTick ?? AppState.playbackTimeline?.endTick ?? 0,AppState.inputMode==='hex-6ch',AppState.practiceLoop.enabled,{...AppState.waitChord,groupChordStrums:AppState.groupChordStrums,bendAccuracy:AppState.bendAccuracy,slideGuitar:AppState.slideGuitar,pitchSettlingMs:AppState.pitchSettlingMs,ringingBeforeRake:AppState.ringingBeforeRake,partialAfterRake:AppState.partialAfterRake,extraStringTolerance:AppState.extraStringTolerance,heldNoteTolerance:AppState.heldNoteTolerance,filterHexSpikes:AppState.filterHexSpikes,filterHexSemitones:AppState.filterHexSemitones,filterScoreRange:AppState.filterScoreRange,allowWrittenBendRanges:AppState.allowWrittenBendRanges,ignoreBriefErrors:AppState.midi.ignoreBriefErrors,minErrorMs:AppState.midi.minErrorMs,rangeStaves:AppState.additionalPracticeTrackIds.length?[]:selectedPracticeTrack()?.staves??[],pitchBendRange:AppState.midi.pitchBendRange},AppState.practiceLoop.countIn);
}

function projectedPracticeLoop(loop) {
  const range=planPracticeRange(AppState,loop.range);
  if(loop.range && !range)return null;
  if(!range || range.startTick===loop.range.startTick && range.endTick===loop.range.endTick)return loop;
  const measures=AppState.playbackTimeline.measures;
  return {...loop,range,startIndex:measures.findIndex(measure=>measure.startTick===range.startTick),
    endIndex:measures.findIndex(measure=>measure.endTick===range.endTick)};
}

function changePracticeLoop(loop,{restoring=false}={}) {
  const projected=projectedPracticeLoop(loop);
  if(!projected)return 'This section is omitted from the recording. Choose a section with music included in this lesson.';
  waitController.stop();pauseWaitTransport();
  const countChanged=projected.countIn!==AppState.practiceLoop.countIn;
  AppState.practiceLoop={...projected,notice:''};
  if(countChanged)savePracticePreferences(AppState);
  if(!projected.enabled)AppState.practiceLoop.speedTraining=null;
  restartSpeedTraining();
  applyPracticeLoop(projected.range,{restoring});
  if(projected.range)AppState.tickPosition=projected.range.startTick;
  clearActiveMidiNotes();syncTrainerFoundation({preserveReview:true});
}

function restartSpeedTraining() {
  const run=AppState.practiceLoop.speedTraining;
  if(!run || !canTrainSpeed(AppState))return;
  run.completed=0;run.partial=false;
  if(AppState.playbackSpeed!==run.start/100)setPlaybackSpeed(run.start/100);
}

function reconcileMediaPracticeLoop() {
  if(!AppState.playerReady || AppState.media.returning)return false;
  const previous=AppState.practiceLoop,projected=projectedPracticeLoop(previous);
  if(projected===previous)return false;
  AppState.practiceLoop=projected??{...previous,enabled:false,range:null,
    notice:'Loop turned off: that section is omitted from the recording.'};
  applyPracticeLoop(AppState.practiceLoop.range);
  buildExpectedEventsFromPracticeTrack();
  return true;
}

function wireTempoAndLoopControls() {
  for(const [id,key] of [['count-in-on-play','countInOnPlay'],['count-in-on-resume','countInOnResume'],['count-in-after-break','countInAfterBreak']]) {
    const control=document.getElementById(id);
    control.checked=AppState[key];
    control.addEventListener('change',()=>{
      AppState[key]=control.checked;
      savePracticePreferences(AppState);
      transportControls.sync();
    });
  }
  transportControls=initTransportControls({
    onMetronomeChange:setMetronomeVolume,
    onSpeedChange(speed) {
      AppState.practiceLoop.speedTraining=null;
      if(AppState.mode==='wait') {setPlaybackSpeed(speed);renderTrainerUi();return;}
      waitController.stop();pauseWaitTransport();
      if(setPlaybackSpeed(speed)){resetRealtimeSession('speed-change');configureWaitSession();}renderTrainerUi();
    },
    onLoopChange:changePracticeLoop,
    onTrainingChange(run) {
      if(run)changePracticeLoop({...AppState.practiceLoop,speedTraining:run});
      else AppState.practiceLoop.speedTraining=null;
    },
  });
  transportControls.sync();
}

function loadMidiDebugPreference() {
  try {
    const stored = window.localStorage.getItem(MIDI_DEBUG_STORAGE_KEY);
    AppState.ui.showMidiDebug = stored === '1';
  } catch (error) {
    AppState.ui.showMidiDebug = false;
  }
}

function persistMidiDebugPreference() {
  try {
    window.localStorage.setItem(MIDI_DEBUG_STORAGE_KEY, AppState.ui.showMidiDebug ? '1' : '0');
  } catch (error) {
    // Ignore storage failures.
  }
}

function selectedPracticeTrack() {
  const id=String(AppState.practiceTrackId);
  return AppState.tracks.find((track,index)=>String(track?.index ?? index)===id);
}

function formatPitchList(pitches) {
  if (!Array.isArray(pitches) || !pitches.length) {
    return '—';
  }
  return pitches.map((midi) => `${midiToNoteName(midi)} (${midi})`).join(', ');
}

function syncTrainerFoundation({preserveReview=false}={}) {
  fretboardBrowseTick=null;
  const track=selectedPracticeTrack();
  fretboardControls?.setTrack(track,needsKeyboardOffer(track,AppState.playbackTimeline,AppState.practiceTrackId));
  buildExpectedEventsFromPracticeTrack();
  configureWaitSession({preserveReview});
  updateActiveTargetsFromPlayback(AppState.tickPosition);
  renderTrainerUi();
}


function wireScoreStageUi() {
  const displayControls=initDisplayControls(applyScoreDisplay,syncPlaybackToolbar);
  const trackVisibilityControls=initTrackVisibilityControls((mode,ids)=>{
    if(applyVisibleTracks(mode,ids)){saveDisplayPreferences(AppState);renderTrainerUi();}
  });
  const fullscreenButton = document.getElementById('btn-score-fullscreen');
  const scoreStage = document.querySelector('.score-stage.viewer-panel');
  const fretboardContainer = document.getElementById('fretboard-container');
  const fullscreenTarget = document.documentElement;
  for(const [id,key] of [['show-fretboard','showFretboard'],['highlight-current-measure','highlightCurrentMeasure'],['show-notation-feedback','showNotationFeedback'],['show-tab-circles','showTabCircles'],['show-tab-mistakes','showTabMistakes'],['infer-poly-mistakes','inferPolyMistakes']]) {
    const control=document.getElementById(id);
    if(control)control.checked=Boolean(AppState.ui[key]);
    control?.addEventListener('change',()=>{
      AppState.ui[key]=control.checked;
      if(FEEDBACK_PREFERENCE_KEYS.includes(key))savePracticePreferences(AppState);
      if(key==='showFretboard') {saveDisplayPreferences(AppState);displayControls.sync();}
      if(fretboardContainer) {
        fretboardContainer.classList.toggle('hidden',!AppState.ui.showFretboard);
        fretboardContainer.setAttribute('aria-hidden',String(!AppState.ui.showFretboard));
        document.body.classList.toggle('fretboard-visible',AppState.ui.showFretboard);
      }
      renderTrainerUi();
    });
  }

  function syncFullscreenButton() {
    if (!fullscreenButton) return;
    const isFullscreen = document.fullscreenElement === fullscreenTarget;
    fullscreenButton.setAttribute('aria-label', isFullscreen ? 'Exit full screen' : 'Enter full screen');
    fullscreenButton.title = isFullscreen ? 'Exit full screen' : 'Enter full screen';
    fullscreenButton.classList.toggle('is-active', isFullscreen);
  }

  if (fretboardContainer) {
    const showFretboard = Boolean(AppState.ui.showFretboard);
    fretboardContainer.classList.toggle('hidden', !showFretboard);
    fretboardContainer.setAttribute('aria-hidden', showFretboard ? 'false' : 'true');
    document.body.classList.toggle('fretboard-visible', showFretboard);
  } else {
    document.body.classList.remove('fretboard-visible');
  }

  fullscreenButton?.addEventListener('click', async () => {
    if (!fullscreenTarget) return;
    try {
      if (document.fullscreenElement === fullscreenTarget) {
        await document.exitFullscreen();
      } else if (!document.fullscreenElement) {
        await fullscreenTarget.requestFullscreen();
      }
    } catch (error) {
      console.error('Could not toggle score fullscreen.', error);
    } finally {
      syncFullscreenButton();
    }
  });

  document.addEventListener('fullscreenchange', syncFullscreenButton);
  syncFullscreenButton();
  return {sync(){displayControls.sync();trackVisibilityControls.sync();}};
}

// alphaTab accepts the bytes before its scoreLoaded event finishes opening them.
let pendingOpen = null,lessonImport=null;
let pendingCompanion=null;
let openedTab=null;
// Read the same performed measure as the PDF cursor, including Wait pauses.
let countedTab=false,passTimeline;
const tabPassCounts=new Map();
function showTabPass(trainer){
  const label=document.getElementById('tab-current-pass');
  if(!countedTab||AppState.media.editing){
    if(!label.hidden)label.hidden=true;
    return;
  }
  const timeline=AppState.playbackTimeline;
  if(timeline!==passTimeline){
    passTimeline=timeline;
    tabPassCounts.clear();
    for(const bar of timeline?.measures??[])tabPassCounts.set(bar.measureNumber,bar.occurrence);
  }
  const tick=AppState.mode==='wait'&&trainer?.currentEvent?trainer.currentEvent.startTick:AppState.tickPosition;
  const bar=playbackVisitAt(timeline?.measures,tick);
  const total=bar&&tabPassCounts.get(bar.measureNumber);
  const text=total>1?'Pass '+bar.occurrence+' of '+total:'';
  if(label.textContent!==text)label.textContent=text;
  if(label.hidden===!!text)label.hidden=!text;
}

async function loadScoreFile(file, {companion=null,creation=null,positions=null,tab=null,libraryRow,lesson=false,scorePulse=libraryRow?.scorePulse,isCurrent,drop}={}) {
  if(!lesson)lessonImport?.scoreRequested();
  const request = {companion,creation,positions,tab,libraryRow,isCurrent,drop};
  pendingOpen = request;
  const fileAction=document.querySelector('label[for="score-file-input"] .button-like');
  fileAction.textContent='Checking…';
  let accepted = false, cancelled = false;
  try {
    // Lesson imports already have their own review and automatic-import preference.
    accepted = await loadNativeScoreFile(file, async () => {
      cancelled = !lesson && mediaControls && !await mediaControls.confirmReplacement('open another score');
      return !cancelled && (!isCurrent || isCurrent() && pendingOpen===request);
    },scorePulse);
    if (cancelled) return null;
    return accepted;
  } finally {
    if (!pendingOpen || pendingOpen === request) fileAction.textContent='Open File';
    if (!accepted && pendingOpen === request) pendingOpen = null;
  }
}

function wireFilePicker(closeMenu,textTab) {
  const fileInput = document.getElementById('score-file-input');
  if (!fileInput) return;
  const room=document.getElementById('pdf-recording-room');
  async function openRecordingRoom(file,row) {
    if(room.open)return;
    const pair=row?.pdfRecording;
    const handle=pair ? row.recordingHandle : null;
    closeMenu();
    if(AppState.isPlaying || AppState.countInActive || (waitController.active && waitController.phase!=='paused'))
      document.getElementById('play-pause-button').click();
    let frame=room.querySelector('iframe');
    const openPair=()=>frame.contentDocument.dispatchEvent(new CustomEvent('open-printed-score',{detail:{pdf:file,pair,handle,scoreId:row?.id,copyId:row?.copyId}}));
    if(file)frame?.remove();
    if(!frame || file){
      frame=document.createElement('iframe');
      frame.title='PDF and recording practice';
      frame.src='assets/pdf-recording.html?rev=comping-16';
      if(file)frame.addEventListener('load',openPair,{once:true});
      room.append(frame);
    }
    room.showModal();
    return true;
  }
  room.onclose=()=>room.querySelector('iframe')?.contentDocument?.dispatchEvent(new Event('pdf-practice-close'));
  document.getElementById('pdf-back-to-trainer').onclick=()=>room.querySelector('iframe')?.contentDocument?.dispatchEvent(new Event('pdf-practice-view'));
  document.getElementById('open-pdf-recording').onclick=()=>openRecordingRoom(null);
  window.addEventListener('pdf-library-saved',event=>scoreLibrary.scoreLoaded({libraryChanged:true,savedId:event.detail}));

  const books=pdfCompanion.books;
  const pdfInput=document.getElementById('pdf-create-file');
  function offerFiles(){
    closeMenu();
    pdfCompanion.offerFiles(()=>pdfInput.click(),()=>arrange([]),files=>arrange(files),books,file=>{
      books.remember(file);
      arrange([file],offerFiles);
    });
  }
  document.getElementById('pdf-create-score').onclick=offerFiles;
  async function arrange(files,back,exclude=false) {
    const revision=pdfCompanion.revision;
    try {
      const {arrangeExcerpts}=await import('./score-excerpts.js');
      const sheet=await arrangeExcerpts(files,{exclude,bookmarks:!exclude && files.length===1 ?
        await books.bookmarks(files[0]) : undefined});
      if (revision!==pdfCompanion.revision) return;
      if (!sheet) return back?.();
      if (exclude) return sheet;
      offerPdf(sheet);
    } catch(error) {
      alert('Could not prepare pages. '+error.message);
      back?.();
    }
  }
  function offerPdf(pdf) {
    closeMenu();
    const score=AppState.currentScoreFile, revision=pdfCompanion.revision;
    const current=()=>score===AppState.currentScoreFile && revision===pdfCompanion.revision && !pendingOpen;
    const back=()=>{ if(current()) offerPdf(pdf); };
    const canAttach=!!(score && AppState.playerReady && AppState.playbackTimeline && !AppState.media.editing);
    pdfCompanion.offerScore(pdf,async(exclude,engine,isolateTab)=>{
      const input=exclude ? await arrange([pdf],back,true) : pdf;
      if (!input || !current()) return;
      pdfCompanion.create(input,async(file,options)=>{
        if (!current()) throw Error('Score changed. Choose the PDF again.');
        if (await loadScoreFile(file,{companion:pdf,creation:options})===false) throw Error('Could not load the recognized score.');
      },{original:pdf,engine,isolateTab,back});
    },{
      canAttach,replacingPdf:!!pdfCompanion.attachment(),
      attach:()=>{if (current()) void pdfCompanion.open(pdf);},
      recording:()=>openRecordingRoom(pdf),
      edit:()=>arrange([pdf],back),
      clean:async()=>{
        try {
          const cleaned=await readScoreSelection([pdf],true);
          if (cleaned && current()) return offerPdf(cleaned);
        } catch(error) {alert(error.message);}
        back();
      },
      openMatching(){
        const matching=document.getElementById('pdf-matching-score');
        matching.value='';
        matching.oncancel=()=>{matching.onchange=matching.oncancel=null;back();};
        matching.onchange=()=>{
          const scoreFile=matching.files[0];
          matching.onchange=matching.oncancel=null;
          matching.value='';
          if (!scoreFile) return back();
          if (current()) void openFiles([scoreFile],{companion:pdf});
        };
        matching.click();
      }
    });
  }
  async function openFiles(files,{companion=null,recognize=false,cleanPdf=false}={}) {
    const score=AppState.currentScoreFile;
    try {
      if (!recognize && !cleanPdf && !companion && files.some(f=>/\.txt$/i.test(f.name))) {
        closeMenu();
        return textTab.show(files);
      }
      if (!recognize && !cleanPdf && !companion && files.some(isTrainerJson)) {
        if (!files.every(isTrainerJson)) throw Error('Choose Trainer JSON files separately from music, PDFs and images.');
        if (pendingOpen) throw Error('Wait for the current score to finish opening.');
        if(files.length===1 && /\.timesync\.json$/i.test(files[0].name)){
          if(!score || !mediaControls)throw Error('Open the score and recording in Media Sync before opening its timing file.');
          closeMenu();
          return mediaControls.openTimingFile(files[0]);
        }
        return await scoreLibrary.importFiles(files,true);
      }
      const file=await readScoreSelection(files,cleanPdf);
      if (file && files.length===1 && (/\.pdf$/i.test(files[0].name) || files[0].type==='application/pdf')) books.remember(files[0]);
      if (!file || score!==AppState.currentScoreFile) return;
      if (recognize || /\.pdf$/i.test(file.name) || file.type==='application/pdf') offerPdf(file);
      else await loadScoreFile(file,{companion});
    } catch (error) {
      console.error('Could not load score file.', error);
      alert(error?.message || 'Could not load that score file. Check the browser console for details.');
    }
  }
  for (const [input,options] of [[fileInput], [pdfInput,{recognize:true}], [document.getElementById('pdf-cleanup-file'),{cleanPdf:true}]]) {
    input.addEventListener('change', () => {
      const files=Array.from(input.files);
      input.value='';
      if (files.length) void openFiles(files,options);
    });
    // A picker can finish while the verified reader is still starting.
    if(input.files?.length)queueMicrotask(()=>input.dispatchEvent(new Event('change')));
  }
  document.getElementById('start-open').addEventListener('click',()=>fileInput.click());
  initScoreDrop(openFiles, () => !AppState.score && !pendingOpen, () => !pendingOpen,
    ()=>AppState.currentScoreFile,async(set,showHint)=>{
      if(!set.score)return mediaControls.openDroppedMedia(set);
      // The native load can return before the new player is ready. Carry
      // these files with that request, never with the outgoing score.
      const loaded=await loadScoreFile(set.score,{companion:set.pdf,drop:{...set,showHint}});
      if(loaded===false)showHint('Could not open the dropped score.');
    });
  return openRecordingRoom;
}

function togglePlayback() {
  if(AppState.audio.changingSoundFont)return;
  fretboardBrowseTick=null;
  renderTrainerUi();
  if(mediaControls?.draftTransport('toggle'))return;
  const wait=AppState.mode==='wait' && !AppState.media.editing;
  const starting=wait ? !waitController.active || waitController.phase==='paused' : !AppState.isPlaying && !AppState.countInActive;
  if(starting)clearPracticeReview();
  if(starting && AppState.playerReady && AppState.ui.fullscreenOnPlay && !document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(error=>console.error('Could not enter fullscreen.',error));
  }
  if(wait)waitController.toggle(AppState.tickPosition);
  else play();
}

function resetPlayback() {
  if(mediaControls?.draftTransport('reset'))return;
  waitController.stop();
  stop();
  restartSpeedTraining();
  const start=AppState.practiceLoop.range?.startTick ?? 0;
  resetRealtimeSession('stop',start);
  clearPracticeReview();
  pdfCompanion?.clearBeatResults();
  updateActiveTargetsFromPlayback(start);
  renderTrainerUi();
  pdfCompanion?.revealAtTick(start);
}

function wireTransportButtons() {
  document.getElementById('play-pause-button')?.addEventListener('click',togglePlayback);
  document.getElementById('stop-button')?.addEventListener('click',resetPlayback);
}

function wirePracticeControls(closeMenus) {
  briefErrorControls=initBriefErrorControls(settings=>{
    waitController.stop();pauseWaitTransport();clearActiveMidiNotes();
    Object.assign(AppState.midi,settings);saveActiveMidiSettings();resetRealtimeSession('input-tolerance');configureWaitSession();renderTrainerUi();
  });
  attemptControls=initAttemptControls(()=>{closeMenus();resetPlayback();},range=>{
    const error=transportControls.selectSuggestion(range);
    if(error) {
      const panel=document.querySelector('.toolbar-popup.is-open');
      const notice=panel?.querySelector('.suggestion-error');
      if(notice) {
        notice.textContent=error;
        notice.scrollIntoView({block:'nearest'});
      }
      return;
    }
    for(const notice of document.querySelectorAll('.suggestion-error'))notice.textContent='';
    closeMenus();
    pdfCompanion?.revealAtTick(AppState.practiceLoop.range.startTick);
    document.getElementById('play-pause-button').focus({preventScroll:true});
  });
  chordControls=initChordControls(settings=>{
    waitController.stop();pauseWaitTransport();AppState.waitChord=settings;
    savePracticePreferences(AppState);
    clearActiveMidiNotes();configureWaitSession();renderTrainerUi();
  });
  chordControls.sync();
  initToleranceGuide(AppState,({practice,disableBrief,midi})=>{
    waitController.stop();pauseWaitTransport();clearActiveMidiNotes(false);
    if(Object.keys(practice).length){
      Object.assign(AppState,practice);
      savePracticePreferences(AppState);
    }
    if(disableBrief || midi && Object.keys(midi).length){
      Object.assign(AppState.midi,disableBrief?{ignoreBriefErrors:false}:midi);
      saveActiveMidiSettings();
    }
    resetRealtimeSession('input-tolerance');configureWaitSession();renderMidiUi();renderTrainerUi();
  });
  for(const section of ['midi-tracking','pitch-gauges']){
    document.getElementById('jump-'+section).addEventListener('click',()=>{
      const heading=document.getElementById(section+'-heading');
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start'});
    });
  }
  const bendMode=document.getElementById('bend-accuracy');
  bendMode.addEventListener('change',()=>{
    const mode=bendAccuracy(bendMode.value);
    if(mode===AppState.bendAccuracy)return;
    waitController.stop();pauseWaitTransport();clearActiveMidiNotes();
    AppState.bendAccuracy=mode;AppState.allowWrittenBendRanges=mode!=='written';
    scheduleMidiUi();
    savePracticePreferences(AppState);resetRealtimeSession('bend-accuracy');configureWaitSession();renderTrainerUi();
  });
  document.getElementById('show-bend-feedback').addEventListener('change',event=>{
    AppState.showBendFeedback=event.target.checked;
    savePracticePreferences(AppState);schedulePitchUi();
  });
  document.getElementById('slide-guitar').addEventListener('change',event=>{
    const mode=slideMode(event.target.value);
    if(mode===AppState.slideGuitar)return;
    waitController.stop();pauseWaitTransport();clearActiveMidiNotes();
    AppState.slideGuitar=mode;
    scheduleMidiUi();
    savePracticePreferences(AppState);resetRealtimeSession('slide-guitar');configureWaitSession();renderTrainerUi();
  });
  document.getElementById('slide-gauge').addEventListener('change',event=>{
    AppState[slideGaugeKey(AppState.slideGuitar)]=event.target.value;
    savePracticePreferences(AppState);schedulePitchUi();
  });
  const settling=document.getElementById('pitch-settling-ms');
  settling?.addEventListener('change',()=>{
    const value=Number(settling.value);
    if(!validPitchSettling(value) || AppState.pitchSettlingMs===value)return;
    waitController.stop();pauseWaitTransport();clearActiveMidiNotes();
    AppState.pitchSettlingMs=value;savePracticePreferences(AppState);
    resetRealtimeSession('input-tolerance');configureWaitSession();renderTrainerUi();
  });
  const spikeFilter=document.getElementById('filter-hex-spikes');
  spikeFilter.addEventListener('change',()=>{
    const enabled=spikeFilter.checked;
    waitController.stop();pauseWaitTransport();clearActiveMidiNotes();
    AppState.filterHexSpikes=enabled;savePracticePreferences(AppState);resetRealtimeSession('input-tolerance');configureWaitSession();renderTrainerUi();
  });
  const semitoneFilter=document.getElementById('filter-hex-semitones');
  const rangeFilter=document.getElementById('filter-score-range');
  semitoneFilter?.addEventListener('change',()=>{
    const enabled=semitoneFilter.checked;
    waitController.stop();pauseWaitTransport();clearActiveMidiNotes();
    AppState.filterHexSemitones=enabled;savePracticePreferences(AppState);resetRealtimeSession('input-tolerance');configureWaitSession();renderTrainerUi();
  });
  rangeFilter?.addEventListener('change',()=>{
    const enabled=rangeFilter.checked;
    waitController.stop();pauseWaitTransport();clearActiveMidiNotes();
    AppState.filterScoreRange=enabled;savePracticePreferences(AppState);resetRealtimeSession('input-tolerance');configureWaitSession();renderTrainerUi();
  });
  const heldNotes=document.getElementById('held-note-tolerance');
  heldNotes.addEventListener('change',()=>{
    const value=heldNotes.value;
    waitController.stop();pauseWaitTransport();clearActiveMidiNotes();
    AppState.heldNoteTolerance=value;savePracticePreferences(AppState);
    resetRealtimeSession('held-note-setting');configureWaitSession();renderTrainerUi();
  });
  for(const [id,key] of [['group-chord-strums','groupChordStrums'],['partial-after-rake','partialAfterRake'],['ringing-before-rake','ringingBeforeRake']]){
    const control=document.getElementById(id);
    control.addEventListener('change',()=>{
      const enabled=control.checked;
      waitController.stop();pauseWaitTransport();clearActiveMidiNotes();
      AppState[key]=enabled;savePracticePreferences(AppState);
      if(key==='groupChordStrums')resetRealtimeSession('input-tolerance');
      configureWaitSession();renderTrainerUi();
    });
  }
  const mutedNoise=document.getElementById('extra-string-tolerance');
  mutedNoise.addEventListener('change',()=>{
    const tolerance=mutedNoise.value;
    waitController.stop();pauseWaitTransport();clearActiveMidiNotes();
    AppState.extraStringTolerance=tolerance;
    savePracticePreferences(AppState);resetRealtimeSession('muted-string-setting');configureWaitSession();renderTrainerUi();
  });
  for(const mode of document.querySelectorAll('input[name="practice-mode"]'))mode.checked=mode.value===AppState.mode;
  document.getElementById('listen-only').addEventListener('change',event=>{
    if(AppState.media.editing || AppState.mode!=='realtime')return;
    pauseWaitTransport();
    AppState.listenOnly=event.target.checked;
    clearActiveMidiNotes();
    resetRealtimeSession('listen-only');
    pdfCompanion?.clearBeatResults();
    updateActiveTargetsFromPlayback(AppState.tickPosition);
    renderTrainerUi();
  });
  for(const mode of document.querySelectorAll('input[name="practice-mode"]'))mode.addEventListener('change', event => {
    AppState.listenOnly=false;
    AppState.practiceLoop.speedTraining=null;
    if(AppState.media.editing){AppState.mode=event.target.value==='wait'?'wait':'realtime';toleranceProfiles.sync(AppState);savePracticePreferences(AppState);renderTrainerUi();return;}
    waitController.stop();pauseWaitTransport();
    AppState.mode=event.target.value==='wait'?'wait':'realtime';
    toleranceProfiles.sync(AppState);
    applyMasterVolume();
    savePracticePreferences(AppState);
    clearActiveMidiNotes();resetRealtimeSession('mode-change');
    configureWaitSession();
    renderTrainerUi();
  });
  document.getElementById('midi-latency-ms')?.addEventListener('change', (event) => {
    const value = Number(event.target.value);
    AppState.trainer.latencyMs = Number.isFinite(value) ? Math.max(0,Math.min(1000,value)) : 0;
    event.target.value = String(AppState.trainer.latencyMs);
    saveActiveMidiSettings();
    resetRealtimeSession('latency-change');
    clearPracticeReview();
    renderTrainerUi();
  });
  const practiceTrackSelect = document.getElementById('practice-track-select');
  const playSelectedTrackToggle = document.getElementById('play-selected-track-toggle');
  const playOtherTracksToggle = document.getElementById('play-other-tracks-toggle');

  const extraList = document.getElementById('practice-extra-list');
  function changePracticeTracks(extras) {
    // A new combination has different attacks. End the old attempt before
    // changing the rendered tracks, but keep the playback position and loop.
    waitController.stop();
    pauseWaitTransport();
    clearActiveMidiNotes();
    applyPlaybackTrackState({
      practiceTrackId:practiceTrackSelect.value,
      additionalPracticeTrackIds:extras,
    });
    syncTrainerFoundation();
  }
  practiceTrackSelect?.addEventListener('change', () => changePracticeTracks([]));
  extraList?.addEventListener('change', () => {
    changePracticeTracks([...extraList.querySelectorAll('input:checked')].map(box=>box.value));
  });

  function applyFromUi() {
    applyPlaybackTrackState({
      playSelectedTrack: Boolean(playSelectedTrackToggle?.checked),
      playOtherTracks: Boolean(playOtherTracksToggle?.checked),
    });
    renderTrainerUi();
  }
  playSelectedTrackToggle?.addEventListener('change', applyFromUi);
  playOtherTracksToggle?.addEventListener('change', applyFromUi);
}

function populateMidiChannelOptions(selectElement, { includeAny = false, min = 1, max = 16 } = {}) {
  if (!selectElement) return;
  const signature=`${includeAny}:${min}:${max}`;
  if(selectElement.dataset.channelOptions===signature)return;
  selectElement.dataset.channelOptions=signature;
  selectElement.innerHTML = '';

  if (includeAny) {
    const anyOption = document.createElement('option');
    anyOption.value = 'any';
    anyOption.textContent = 'Any';
    selectElement.appendChild(anyOption);
  }

  for (let channel = min; channel <= max; channel += 1) {
    const option = document.createElement('option');
    option.value = String(channel);
    option.textContent = String(channel);
    selectElement.appendChild(option);
  }
}

function renderMidiUi() {
  pitchMonitor?.render();
  showMidiConnection(AppState);
  const deviceAvailable=AppState.midi.supported && Boolean(AppState.midi.activeInputId);
  const supportEl = document.getElementById('midi-support-status');
  const statusEl = document.getElementById('midi-status');
  const statusPillEl = document.getElementById('midi-status-pill');
  const inputSelect = document.getElementById('midi-input-select');
  const inputModes = document.querySelectorAll('input[name="midi-input-mode"]');
  const singleChannelSelect = document.getElementById('midi-single-channel-select');
  const baseSelect = document.getElementById('hex-channel-base-select');
  const lastEventEl = document.getElementById('midi-last-event');
  const debugToggleEl = document.getElementById('midi-debug-toggle');
  const debugDetailsEl = document.getElementById('midi-debug-details');
  const recentListEl = document.getElementById('midi-recent-events');
  const eventTypeEl = document.getElementById('midi-event-type');
  const eventChannelEl = document.getElementById('midi-event-channel');
  const eventNoteEl = document.getElementById('midi-event-note');
  const eventVelocityEl = document.getElementById('midi-event-velocity');
  const eventStringEl = document.getElementById('midi-event-string');
  const eventRawEl = document.getElementById('midi-event-raw');

  if (supportEl) {
    supportEl.textContent = AppState.midi.supported ? 'Web MIDI available' : 'Web MIDI unavailable';
  }
  if (statusEl) {
    statusEl.textContent = AppState.ui.midiStatus;
    // Routine confirmations repeat the selected device/mode. Keep exceptions visible.
    statusEl.hidden = deviceAvailable && /^(Listening: |Receiving from |Single-channel mode enabled$|Hex mode enabled \(channels map to strings\)$)/.test(AppState.ui.midiStatus || '');
  }
  if (statusPillEl) {
    statusPillEl.textContent = AppState.ui.midiStatus || 'Waiting for MIDI…';
  }
  if (debugToggleEl) {
    debugToggleEl.checked = Boolean(AppState.ui.showMidiDebug);
    debugToggleEl.disabled = !AppState.midi.supported;
  }
  if (debugDetailsEl) {
    debugDetailsEl.classList.toggle('is-hidden', !AppState.ui.showMidiDebug);
  }
  for(const mode of inputModes) {
    mode.checked = mode.value === AppState.inputMode;
    mode.disabled = !deviceAvailable;
  }
  if (singleChannelSelect) {
    populateMidiChannelOptions(singleChannelSelect, { includeAny: true, max: 16 });
    singleChannelSelect.value = String(AppState.midi.singleChannel ?? 'any');
    singleChannelSelect.disabled = !deviceAvailable || AppState.inputMode !== 'single-channel';
  }
  if (baseSelect) {
    const reverse=AppState.midi.hexChannelReverse;
    populateMidiChannelOptions(baseSelect,{min:reverse?6:1,max:reverse?16:11});
    baseSelect.value = String(AppState.midi.hexChannelBase ?? 1);
    baseSelect.disabled = !deviceAvailable || AppState.inputMode !== 'hex-6ch';
  }
  const reverseControl=document.getElementById('hex-channel-reverse');
  if(reverseControl){reverseControl.checked=AppState.midi.hexChannelReverse;reverseControl.disabled=!deviceAvailable || AppState.inputMode!=='hex-6ch';}
  const bendRange=document.getElementById('wait-hex-bend-range');
  if(bendRange){bendRange.value=String(AppState.midi.pitchBendRange);bendRange.disabled=!deviceAvailable;}
  const orderHelp=document.getElementById('hex-channel-order-help');
  if(orderHelp){const base=AppState.midi.hexChannelBase;orderHelp.textContent=`Channels, lowest → highest string: ${Array.from({length:6},(_,i)=>base+(AppState.midi.hexChannelReverse?-i:i)).join(', ')}`;}
  if (inputSelect) {
    const waiting=AppState.midi.waitingInputName;
    const signature=JSON.stringify([AppState.midi.supported,AppState.midi.availableInputs,waiting]);
    if(inputSelect.dataset.inputOptions!==signature) {
      inputSelect.dataset.inputOptions=signature;
      inputSelect.innerHTML = '';
      if(waiting && AppState.midi.supported) {
        const option=document.createElement('option');option.value='';option.disabled=true;
        option.textContent=`Waiting for ${waiting}`;inputSelect.appendChild(option);
      }
      if (!AppState.midi.availableInputs.length) {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = AppState.midi.supported ? 'None (no MIDI inputs connected)' : 'Web MIDI unavailable';
        inputSelect.appendChild(option);
        inputSelect.disabled = !AppState.midi.supported;
      } else {
        const option=document.createElement('option');option.value='';option.textContent='None';inputSelect.appendChild(option);
        AppState.midi.availableInputs.forEach((input) => {
          const option = document.createElement('option');
          option.value = input.id;
          option.textContent = input.manufacturer ? `${input.name} — ${input.manufacturer}` : input.name;
          inputSelect.appendChild(option);
        });
        inputSelect.disabled = false;
      }
    }
    inputSelect.value=AppState.midi.activeInputId || '';
    // The waiting placeholder and None share an empty ID. Selecting the next
    // option still changes selectedIndex and lets None cancel a pending return.
    if(waiting && AppState.midi.supported)inputSelect.selectedIndex=0;
  }

  const evt = AppState.midi.lastEvent;
  if (lastEventEl) {
    if (!evt) {
      lastEventEl.textContent = 'No MIDI notes received yet';
    } else {
      const parts = [evt.typeLabel || evt.type || 'Unknown'];
      if (evt.noteName && Number.isFinite(evt.midi)) {
        parts.push(`${evt.noteName} (MIDI ${evt.midi})`);
      }
      if (Number.isFinite(evt.channel)) {
        parts.push(`Ch ${evt.channel}`);
      }
      if (AppState.inputMode === 'hex-6ch') {
        parts.push(formatStringHint(evt.stringHint));
      }
      lastEventEl.textContent = parts.join(' • ');
    }
  }

  if (eventTypeEl) eventTypeEl.textContent = evt?.typeLabel || evt?.type || '—';
  if (eventChannelEl) eventChannelEl.textContent = Number.isFinite(evt?.channel) ? String(evt.channel) : '—';
  if (eventNoteEl) {
    eventNoteEl.textContent = evt?.noteName && Number.isFinite(evt?.midi)
      ? `${evt.noteName} (${evt.midi})`
      : '—';
  }
  if (eventVelocityEl) eventVelocityEl.textContent = Number.isFinite(evt?.velocity) ? String(evt.velocity) : '—';
  if (eventStringEl) {
    eventStringEl.textContent = AppState.inputMode === 'hex-6ch'
      ? formatStringHint(evt?.stringHint)
      : 'Not used in single mode';
  }
  if (eventRawEl) {
    eventRawEl.textContent = Array.isArray(evt?.raw) ? evt.raw.join(', ') : '—';
  }

  if (recentListEl) {
    recentListEl.innerHTML = '';
    if (!AppState.midi.recentEvents.length) {
      const item = document.createElement('li');
      item.className = 'midi-placeholder';
      item.textContent = 'Play a note to see recent MIDI events.';
      recentListEl.appendChild(item);
    } else {
      AppState.midi.recentEvents.forEach((recentEvent) => {
        const item = document.createElement('li');
        item.className = 'midi-event-item';
        const parts = [recentEvent.typeLabel || recentEvent.type || 'Event'];
        if (recentEvent.noteName && Number.isFinite(recentEvent.midi)) {
          parts.push(recentEvent.noteName);
        }
        if (Number.isFinite(recentEvent.channel)) {
          parts.push(`Ch ${recentEvent.channel}`);
        }
        if (AppState.inputMode === 'hex-6ch') {
          parts.push(formatStringHint(recentEvent.stringHint));
        }
        item.textContent = parts.join(' • ');
        recentListEl.appendChild(item);
      });
    }
  }
}

function renderPracticeFretboard(trainer) {
  if(!AppState.ui.showFretboard)return;
  // A sustained slide can settle on the clock without a new MIDI sample.
  const slide=currentSlides()?.credit;
  if(slide)fretboardHeldNotes.remember({type:'pitch-bend',channel:slide.channel},slide,AppState.midi.activeNotes);
  const beats=fretboardBeatList();
  const browsing=fretboardBrowseTick!==null && Math.abs(fretboardBrowseTick-AppState.tickPosition)<=3 && !AppState.isPlaying;
  const browseBeats=browsing?beats.filter(event=>Math.abs(event.startTick-fretboardBrowseTick)<=1):[];
  const browseEvent=browseBeats.length?{...browseBeats[0],notes:browseBeats.flatMap(event=>event.notes)}:null;
  const fretboardEvent=AppState.media.editing?null:browseEvent??fretboardDisplayEvent({trainer,events:AppState.expectedEvents,tick:AppState.tickPosition,editing:AppState.media.editing});
  const origin=browsing?fretboardBrowseTick:fretboardEvent?.startTick??AppState.tickPosition;
  const canStep=AppState.playerReady && !AppState.media.editing;
  const view=fretboardControls?.sync({
    previous:canStep && fretboardStepTick(beats,origin,-1)!==null,
    next:canStep && fretboardStepTick(beats,origin,1)!==null,
    hasPositions:fingeringControls?.hasPositions
  });
  if(view==='keyboard') {
    const states=trainer.noteStates??{};
    const held=Array.from(AppState.midi.activeNotes.values(),note=>{
      const pitch=fretboardHeldNotes.creditedPitch(note,states);
      return {midi:pitch??note.midi,credited:pitch!=null};
    });
    renderKeyboard?.(keyboardFeedback(fretboardEvent,browsing?{}:states,held,trainer.liveWrongNotes??[]));
    return;
  }
  // A fretboard has one tuning. Only the main track supplies its positions.
  let currentEvent=fretboardEvent;
  if (currentEvent && !browseEvent && AppState.additionalPracticeTrackIds.length) {
    const notes=currentEvent.notes.filter(note=>note.trackId===AppState.practiceTrackId);
    currentEvent={...currentEvent,notes,staffIndex:notes[0]?.staffIndex??0};
  }
  const contextEvents=fretboardContext(beats,currentEvent,AppState.ui.fretboardView,{loop:AppState.practiceLoop.enabled});
  const instrument=fingeringControls?.projection(currentEvent,contextEvents) ?? {track:selectedPracticeTrack(),currentEvent,contextEvents};
  renderFretboard(buildFretboardModel({...instrument,noScore:!AppState.score,labelMode:AppState.ui.fretboardLabels,showAlternatePositions:AppState.ui.showAlternatePositions,noteStates:!browsing && trainer.currentEvent?trainer.noteStates:{},
    activeNotes:fretboardHeldNotes.visible([...AppState.midi.activeNotes.values()],trainer).map(n=>{
      const projected=AppState.mode==='wait' && AppState.inputMode==='hex-6ch'?waitController.pitchState.interpret(n):n;
      return fretboardHeldNotes.isUngraded(n)?{...projected,fretboardUngraded:true}:projected;
    }),liveWrongNotes:trainer.liveWrongNotes,inputMode:AppState.inputMode,leftHanded:AppState.ui.leftHanded,lastFeedback:trainer.lastFeedback}));
}

let trainerPaintFrame=null;
let pdfCompanion;
let fingeringControls;
function requestTrainerPaint() {
  if(trainerPaintFrame!==null)return;
  trainerPaintFrame=requestAnimationFrame(()=>{trainerPaintFrame=null;renderTrainerUi();});
}

function renderTrainerUi() {
  schedulePitchUi();
  fingeringControls?.sync();
  audioControls?.syncAvailability();
  // Input, seeks and controls still paint immediately. Cancel an older queued
  // clock paint so it cannot repeat the same full-score visual projection.
  if(trainerPaintFrame!==null){cancelAnimationFrame(trainerPaintFrame);trainerPaintFrame=null;}
  for(const id of ['practice-popup','results-popup','tempo-popup','looper-popup']) {
    const panel=document.getElementById(id);if(panel)panel.inert=Boolean(AppState.media.returning);
  }
  mediaControls?.sync();
  briefErrorControls?.sync();
  attemptControls?.sync();
  const tempoSummary=transportControls?.sync();
  chordControls?.sync();
  const mutedNoise=document.getElementById('extra-string-tolerance');
  const partial=document.getElementById('partial-after-rake');
  const ringing=document.getElementById('ringing-before-rake');
  if(ringing){
    ringing.checked=AppState.ringingBeforeRake;
    ringing.disabled=AppState.mode!=='wait' || AppState.media.editing || heldNoteLimit(AppState.heldNoteTolerance)<2;
  }
  if(partial){partial.checked=AppState.partialAfterRake;partial.disabled=AppState.mode!=='wait' || AppState.media.editing;}
  if(mutedNoise){mutedNoise.value=AppState.extraStringTolerance;mutedNoise.disabled=AppState.inputMode!=='hex-6ch' || AppState.media.editing;}
  const heldNotes=document.getElementById('held-note-tolerance');
  const grouped=document.getElementById('group-chord-strums');
  if(grouped){grouped.checked=AppState.groupChordStrums;grouped.disabled=AppState.media.editing;}
  if(heldNotes){heldNotes.value=AppState.heldNoteTolerance;heldNotes.disabled=AppState.media.editing;}
  const spikeFilter=document.getElementById('filter-hex-spikes');
  const semitoneFilter=document.getElementById('filter-hex-semitones');
  const rangeFilter=document.getElementById('filter-score-range');
  const bendMode=document.getElementById('bend-accuracy');
  if(bendMode){bendMode.value=AppState.bendAccuracy;bendMode.disabled=AppState.media.editing;}
  const liveBends=document.getElementById('show-bend-feedback');
  if(liveBends)liveBends.checked=AppState.showBendFeedback;
  const slideControl=document.getElementById('slide-guitar');
  slideControl.value=AppState.slideGuitar;slideControl.disabled=AppState.media.editing;
  const gaugeControl=document.getElementById('slide-gauge');
  const gaugeMode=slideGaugeMode(AppState);
  if(gaugeControl.value!==gaugeMode)gaugeControl.value=gaugeMode;
  const multi=AppState.additionalPracticeTrackIds.length>0;
  if(rangeFilter){rangeFilter.checked=AppState.filterScoreRange;rangeFilter.disabled=multi || AppState.media.editing;}
  for (const id of ['show-tab-mistakes','infer-poly-mistakes']) {
    const control=document.getElementById(id);
    if(control)control.disabled=multi || (id==='infer-poly-mistakes' && AppState.inputMode==='hex-6ch');
  }
  if(semitoneFilter){semitoneFilter.checked=AppState.filterHexSemitones;semitoneFilter.disabled=AppState.inputMode!=='hex-6ch' || AppState.media.editing;}
  if(spikeFilter){spikeFilter.checked=AppState.filterHexSpikes;spikeFilter.disabled=AppState.inputMode!=='hex-6ch' || AppState.media.editing;}
  const settling=document.getElementById('pitch-settling-ms');
  if(settling){settling.value=String(AppState.pitchSettlingMs);settling.disabled=AppState.media.editing || AppState.media.returning;}
  syncPracticeMenuSummary(AppState);
  const latencyInput = document.getElementById('midi-latency-ms');
  if (latencyInput) {
    latencyInput.disabled = AppState.mode === 'wait' || !AppState.midi.activeInputId;
    if(document.activeElement!==latencyInput)latencyInput.value=String(AppState.trainer.latencyMs);
  }
  const pillEl = document.getElementById('trainer-match-pill');
  const statusEl = document.getElementById('trainer-status');
  const summaryEl = document.getElementById('trainer-summary');
  const expectedNotesEl = document.getElementById('trainer-expected-notes');
  const expectedMetaEl = document.getElementById('trainer-expected-meta');
  const detectedNotesEl = document.getElementById('trainer-detected-notes');

  const practiceTrainer = AppState.mode==='wait' ? (AppState.waitTrainer||AppState.trainer) : AppState.trainer;
  const trainer=AppState.media.editing?{...practiceTrainer,currentEvent:null,noteStates:{},history:[],passHistory:[],liveWrongNotes:[],lastFeedback:null,sessionStarted:false,sessionCompleted:false,results:null,matchState:'idle',status:'Editing sync · Scoring paused',summary:'Close the sync editor to resume graded practice.'}:practiceTrainer;
  const tabStatus=document.getElementById('tab-feedback-status');
  if(tabStatus) {tabStatus.hidden=!AppState.ui.showTabMistakes;tabStatus.textContent=multi?'Practice a single track to see incorrect fret numbers.':AppState.inputMode==='hex-6ch'?'Fret feedback interprets received MIDI pitches using the selected Hex layout; physical frets are not verified.':AppState.ui.inferPolyMistakes?'Fret numbers are inferred on expected strings, not detected positions.':'Enable non-hex fret inference to show unambiguous estimated frets.';}
  const live=AppState.mode==='wait'?trainer.active && trainer.phase!=='paused':AppState.isPlaying && !trainer.sessionCompleted;
  const {events,history,correctEvents}=scoreFeedbackWindow(AppState.expectedEvents,trainer,live,AppState.tickPosition,AppState.playbackTimeline?.measures);
  const marks=buildNotationMarks(events,trainer.currentEvent,trainer.noteStates,correctEvents);
  marks.push(...buildWrongPitchMarks(events,trainer.currentEvent,history,trainer.liveWrongNotes));
  marks.push(...buildTabErrorTargets(events,trainer.currentEvent,history,
    {liveWrongNotes:trainer.liveWrongNotes,inputMode:AppState.inputMode,noteStates:trainer.noteStates,mode:AppState.mode}));
  if(!multi && AppState.inputMode==='single-channel')marks.push(...buildPolyMistakeMarks({events,currentEvent:trainer.currentEvent,
    history,liveWrongNotes:trainer.liveWrongNotes,noteStates:trainer.noteStates,mode:AppState.mode,enabled:AppState.ui.inferPolyMistakes}));
  if(AppState.ui.showTabMistakes && !multi) {
    const track=selectedPracticeTrack();
    marks.push(...buildWrongFretMarks({track,events,currentEvent:trainer.currentEvent,history,
      liveWrongNotes:trainer.liveWrongNotes,inputMode:AppState.inputMode,mode:AppState.mode}));
    if(AppState.inputMode==='single-channel')marks.push(...buildPolyWrongFretMarks({track,events,
      currentEvent:trainer.currentEvent,history,liveWrongNotes:trainer.liveWrongNotes,mode:AppState.mode,enabled:AppState.ui.inferPolyMistakes}));
  }
  captureFeedbackView(marks,trainer);
  setNotationFeedback(AppState.media.editing?[]:marks,{notation:AppState.ui.showNotationFeedback,tabCircles:AppState.ui.showTabCircles,tabFrets:AppState.ui.showTabMistakes});
  renderPracticeFretboard(trainer);
  pdfCompanion?.sync(trainer);
  showTabPass(trainer);
  syncPlaybackToolbar?.();
  const playButton=document.getElementById('play-pause-button');
  if(playButton && !(AppState.media.editing && (document.body.classList.contains('draft-timing-active') || document.body.classList.contains('media-take-audition')))) {
    const running=playbackRunning(AppState);
    const display=AppState.media.editing ? (running?'⏸ Pause preview':'▶ Preview') :
      running?'⏸ Pause':AppState.listenOnly?'▶ Listen':'▶ Play';
    const action=AppState.media.editing ? (running?'Pause sync preview':'Preview sync · Grading and loops paused; choose Finish editing to practice') :
      AppState.listenOnly ? (running?'Pause listening':'Listen without grading') : (running?'Pause practice':'Start or resume practice');
    if(playButton.textContent!==display)playButton.textContent=display;
    if(playButton.title!==action || playButton.getAttribute('aria-label')!==action) {
      playButton.setAttribute('aria-label',action);
      playButton.title=action;
    }
  }
  showPracticeOverview(AppState,trainer,live,tempoSummary,attemptControls?.selectSuggestion);
  const currentEvent = trainer.currentEvent;

  if (pillEl) {
    const pillLabel = {
      missed: 'Missed',
      idle: 'Idle',
      waiting: 'Waiting',
      partial: 'Partial',
      mismatch: 'Mismatch',
      match: 'Match',
    }[trainer.matchState] || 'Idle';
    pillEl.textContent = pillLabel;
    pillEl.dataset.state = trainer.matchState || 'idle';
  }

  if (statusEl) {
    statusEl.textContent = AppState.countInActive ? 'Count-in • get ready' : trainer.status || 'Load a score to begin';
  }

  if (summaryEl) {
    summaryEl.textContent = trainer.summary || 'No trainer events yet';
  }

  if (expectedNotesEl) {
    expectedNotesEl.textContent = currentEvent?.isPercussive ? 'Muted strum (X) — any fresh attack' : currentEvent ? formatPitchList(currentEvent.pitches) : '—';
  }

  if (expectedMetaEl) {
    if (!currentEvent) {
      expectedMetaEl.textContent = 'Load a score and choose a practice track.';
    } else {
      const noteDetails = (currentEvent.notes || []).map((note) => {
        const noteParts = [note.noteName];
        if (Number.isFinite(note.string)) noteParts.push(`string ${note.string}`);
        if (Number.isFinite(note.fret)) noteParts.push(`fret ${note.fret}`);
        return noteParts.join(' • ');
      });
      expectedMetaEl.textContent = `Measure ${currentEvent.measureNumber || '—'} • beat ${currentEvent.beatIndex + 1} • ${noteDetails.join(' | ')}`;
    }
  }

  if (detectedNotesEl) {
    detectedNotesEl.textContent = formatPitchList(AppState.trainer.detectedPitches);
  }
}

function wireMidiControls() {
  document.getElementById('wait-hex-bend-range')?.addEventListener('change',event=>{
    const value=Number(event.target.value);if(!validPitchRange(value))return;
    AppState.midi.pitchBendRange=value;savePitchRange(value);saveActiveMidiSettings();
    clearActiveMidiNotes();resetRealtimeSession('midi-settings');configureWaitSession();renderMidiUi();renderTrainerUi();
  });
  document.getElementById('midi-input-select')?.addEventListener('change', (event) => {
    setActiveMidiInput(event.target.value);
  });

  for(const mode of document.querySelectorAll('input[name="midi-input-mode"]'))mode.addEventListener('change', (event) => {
    AppState.inputMode = event.target.value;
    toleranceProfiles.sync(AppState);
    saveActiveMidiSettings();
    clearActiveMidiNotes();
    resetRealtimeSession('input-settings-change');
    configureWaitSession();
    AppState.ui.midiStatus = AppState.inputMode === 'hex-6ch'
      ? 'Hex mode enabled (channels map to strings)'
      : 'Single-channel mode enabled';
    refreshTrainerMatchState(AppState.tickPosition);
    renderMidiUi();
    renderTrainerUi();
  });

  document.getElementById('midi-single-channel-select')?.addEventListener('change', (event) => {
    AppState.midi.singleChannel = event.target.value || 'any';
    saveActiveMidiSettings();
    clearActiveMidiNotes();
    resetRealtimeSession('input-settings-change');
    configureWaitSession();
    refreshTrainerMatchState(AppState.tickPosition);
    renderMidiUi();
    renderTrainerUi();
  });

  document.getElementById('hex-channel-base-select')?.addEventListener('change', (event) => {
    AppState.midi.hexChannelBase = Number(event.target.value) || 1;
    saveActiveMidiSettings();
    clearActiveMidiNotes();
    resetRealtimeSession('input-settings-change');
    configureWaitSession();
    refreshTrainerMatchState(AppState.tickPosition);
    renderMidiUi();
    renderTrainerUi();
  });

  document.getElementById('hex-channel-reverse')?.addEventListener('change', event=>{
    AppState.midi.hexChannelReverse=Boolean(event.target.checked);
    const reverse=AppState.midi.hexChannelReverse;
    AppState.midi.hexChannelBase=Math.max(reverse?6:1,Math.min(reverse?16:11,AppState.midi.hexChannelBase));
    saveActiveMidiSettings();
    clearActiveMidiNotes();resetRealtimeSession('input-settings-change');configureWaitSession();
    refreshTrainerMatchState(AppState.tickPosition);renderMidiUi();renderTrainerUi();
  });

  document.getElementById('midi-debug-toggle')?.addEventListener('change', (event) => {
    AppState.ui.showMidiDebug = Boolean(event.target.checked);
    persistMidiDebugPreference();
    renderMidiUi();
  });
}

export async function bootstrap() {
  void initEdition();
  await loadStockReader();
  AppState.midi.pitchBendRange=readPitchRange();
  const preferences=readPracticePreferences();
  toleranceProfiles=createToleranceProfiles(preferences);
  AppState.mode=preferences.mode;
  AppState.countInOnPlay=preferences.countInOnPlay;
  AppState.countInOnResume=preferences.countInOnResume;
  AppState.countInAfterBreak=preferences.countInAfterBreak;
  AppState.practiceLoop.countIn=preferences.countInOnLoop;
  Object.assign(AppState.ui,preferences.feedback);
  AppState.waitChord=preferences.waitChord;
  AppState.ringingBeforeRake=preferences.ringingBeforeRake;
  AppState.partialAfterRake=preferences.partialAfterRake;
  AppState.extraStringTolerance=preferences.extraStringTolerance;
  AppState.groupChordStrums=preferences.groupChordStrums;
  AppState.heldNoteTolerance=preferences.heldNoteTolerance;
  AppState.filterHexSpikes=preferences.filterHexSpikes;
  AppState.pitchSettlingMs=preferences.pitchSettlingMs;
  AppState.filterHexSemitones=preferences.filterHexSemitones;
  AppState.filterScoreRange=preferences.filterScoreRange;
  AppState.allowWrittenBendRanges=preferences.allowWrittenBendRanges;
  AppState.bendAccuracy=preferences.bendAccuracy;
  AppState.showBendFeedback=preferences.showBendFeedback;
  AppState.slideGuitar=preferences.slideGuitar;
  Object.assign(AppState,slideGaugeSettings(preferences));
  const displayPreferences=readDisplayPreferences();
  AppState.viewMode=displayPreferences.viewMode;
  Object.assign(AppState.ui,displayPreferences.ui);
  applyAppearance(AppState.ui.appearance);
  loadMidiDebugPreference();
  const toolbar=initToolbar();
  syncPlaybackToolbar=initPlaybackToolbar(AppState,toolbar.closeAllPopups,togglePlayback);
  const libraryStore=new LibraryStore();
  fingeringControls=initFingeringControls(AppState,renderTrainerUi);
  pdfCompanion=initPdfCompanion(AppState,toolbar.closeAllPopups,(tick,visit)=>{
    const positioned=browsePracticeTick(tick,'pdf-seek');
    if(positioned && visit)revealScoreTarget({barIndex:visit.measureNumber-1,
      barPosition:(tick-visit.startTick)/(visit.endTick-visit.startTick)},{wholeBar:true});
    return positioned;
  },null,
    (...args)=>libraryStore.updatePdfBoxes(...args),
    event=>AppState.mode==='wait'
      ? waitController.session.heldFeedbackColor(waitController.session.records[waitController.index])
      : realtimeHeldFeedback(event.id),fingeringControls.setPdf, {
        pause() {
          if (AppState.isPlaying || AppState.countInActive || (waitController.active && waitController.phase!=='paused'))
            document.getElementById('play-pause-button').click();
        },
        notationBounds:pitchGaugeNotationBounds,
        written:pdfWrittenPart,
        project:event=>fingeringControls.projection(event,[])?.currentEvent ?? event
      },(...args)=>libraryStore.detachPdf(...args));
  let pendingLibraryRow=null;
  const textTab=initTextTab({closeMenu:toolbar.closeAllPopups,openScore:loadScoreFile,busy:()=>Boolean(pendingOpen)});
  const openRecordingRoom=wireFilePicker(toolbar.closeAllPopups,textTab);
  scoreLibrary=initScoreLibrary((file,row)=>{
    if(row?.pdfRecording)return openRecordingRoom(file,row);
    return loadScoreFile(file,{libraryRow:row});
  },libraryStore,async()=>({tab:openedTab?.file===AppState.currentScoreFile?openedTab.tab:null,pdf:pdfCompanion.attachment(),...fingeringControls.attachment(),...await mediaControls?.libraryAttachment()}),
  ()=>({pdf:pdfCompanion.attachment(),timing:mediaControls?.hasUnsavedTiming}),textTab.show);
  async function restoreLibraryAttachments(){
    const row=pendingLibraryRow,score=AppState.currentScoreFile;
    if (pendingCompanion && AppState.playerReady && AppState.playbackTimeline && score) {
      const pending=pendingCompanion;
      pendingCompanion=null;
      if (pending.revision!==pdfCompanion.revision) return;
      if(pending.drop){
        const {recording,showHint}=pending.drop;
        const revision=mediaControls.recordingRevision;
        if(recording)mediaControls.openEditor({prompt:false});
        else if(AppState.media.editing)mediaControls.finishEditing();
        if(pending.pdf){
          const opened=await pdfCompanion.open(pending.pdf);
          if(score!==AppState.currentScoreFile || pendingOpen || revision!==mediaControls.recordingRevision)return;
          if(!opened)showHint('Could not attach the PDF. Check the file and try Scores → PDF → Attach PDF or images.');
        }
        if(recording)await mediaControls.openDroppedMedia(pending.drop).catch(error=>showHint(error.message));
        return;
      }
      const opened=pending.positions ? await pdfCompanion.openLesson(pending.pdf,pending.positions) : await pdfCompanion.open(pending.pdf);
      if (!opened || !pending.creation || score!==AppState.currentScoreFile) return;
      const revision=pdfCompanion.revision;
      const tabResult=await fingeringControls.matchPrintedTab(pending.creation.tuning);
      if (revision===pdfCompanion.revision && score===AppState.currentScoreFile)
        await pdfCompanion.reviewScan(tabResult,pending.creation.engine);
      return;
    }
    if(!row || score?.hash!==row.hash || !AppState.playbackTimeline || !AppState.playerReady)return;
    pendingLibraryRow=null;
    if(!row.recording && !row.pdf && !row.fingering)return;
    const revision=pdfCompanion.revision,mediaRevision=mediaControls.recordingRevision;
    const fingeringRevision=fingeringControls.revision;
    try{
      const saved=await libraryStore.attachments(row.id);
      if(!saved || score!==AppState.currentScoreFile)return;
      if(fingeringRevision===fingeringControls.revision)void fingeringControls.restore(saved);
      if(saved.pdf && revision===pdfCompanion.revision){
        if(saved.pdf.blob)await pdfCompanion.open(new File([saved.pdf.blob],saved.pdf.fileName,{type:'application/pdf'}),saved.pdf.boxes,saved.pdf.mapping,saved.pdf.markers,null,saved.pdf.corrections);
        else document.getElementById('library-status').textContent='The saved PDF is missing. Attach the original PDF again.';
      }
      if(saved.recording && score===AppState.currentScoreFile && mediaRevision===mediaControls.recordingRevision)
        await mediaControls.restoreLibraryRecording({...saved,scoreHash:score.hash,scoreId:row.id});
    }catch(error){if(score===AppState.currentScoreFile)document.getElementById('library-status').textContent=error.message;}
  }
  initDemoScores(loadScoreFile);
  audioControls=initAudioControls((kind,value)=>{
    if(kind==='sound')return setTrackSound(value);
    if(kind==='soundFont')return setSynthSoundFont(value);
    if(kind==='master')applyMasterVolume();
    else if(kind==='media'){mediaControls?.setVolume(value);applyMasterVolume();}
    else applyTrackMixer();
  });
  pitchControls=initPitchControls(applyPlaybackPitchOffset);
  mediaControls=initMediaControls({beginMediaPlayback,endMediaPlayback,toggleMediaPlayback,pauseMediaPlayback,updateMediaPosition,seekMediaTime,seekMediaTick,embeddedMedia,applyMediaSyncPoints,setMediaEditing,revealMediaScoreTarget,showDraftPosition,setSpeed:setPlaybackSpeed},
    {closeMenu:toolbar.closeAllPopups,beforeEdit(){if(waitController.active && waitController.phase!=='paused')waitController.toggle(AppState.tickPosition);if(AppState.mode==='wait')pauseWaitTransport();clearActiveMidiNotes();},afterEdit(){clearActiveMidiNotes();configureWaitSession();resetRealtimeSession('sync-editor-closed');renderTrainerUi();},beforeListen(){if(AppState.mode==='wait' && waitController.active && waitController.phase!=='paused')waitController.toggle(AppState.tickPosition);pauseWaitTransport();clearActiveMidiNotes();},afterPractice(){clearActiveMidiNotes();if(AppState.mode==='realtime' && !AppState.media.editing)handlePlaybackState();renderTrainerUi();}});
  initFretboard(document.getElementById('fretboard-content'),document.getElementById('fretboard-help-status'));
  renderKeyboard=initPracticeKeyboard(document.getElementById('practice-keyboard'));
  const displayControls=wireScoreStageUi();
  const printControls=initScorePrintControls(printScore);
  fretboardControls=initFretboardControls(()=>renderTrainerUi(),stepFretboard);
  initWorkspacePanels();
  wireTransportButtons();
  wirePracticeControls(toolbar.closeAllPopups);
  wireTempoAndLoopControls();
  wireMidiControls();
  pitchMonitor=initPitchMonitor(AppState,()=>{scheduleMidiUi();schedulePitchUi();});
  gaugeLayout=initPitchGaugeLayout(pitchGaugeNotationBounds,pdfCompanion);
  initMidiCaptureControls(()=>renderTrainerUi());

  const practiceReference=initPracticeReference();
  lessonImport=initLessonImport({pdfCompanion,textTab,hasPendingLoad:()=>Boolean(pendingOpen),
    loadFile:(file,transfer)=>loadScoreFile(file,{lesson:true,...transfer}),mediaControls,state:AppState,practiceReference});
  // A switch between synth and recording also raises playerReady. Only a
  // new score should restore its loop and move the paused cursor.
  let restoreLoopOnReady=false;
  try {
    await initAlphaTab(document.getElementById('alphatab-container'), {
      onNotationLayoutChanged(){gaugeLayout.invalidate();pdfCompanion?.refreshRepeatPreview?.();},
      onScoreLoaded: () => {
        gaugeLayout.invalidate();
        restoreLoopOnReady=true;
        AppState.listenOnly=false;
        pendingLibraryRow=pendingOpen?.libraryRow ?? null;
        const tab=pendingOpen?.tab;
        countedTab=!!(tab?.textTab??pendingLibraryRow?.textTab)?.order;
        passTimeline=undefined;
        openedTab=tab?{file:AppState.currentScoreFile,tab}:null;
        if(tab){
          AppState.currentScoreFile.copyId=tab.copyId;
          AppState.currentScoreFile.copyTitle=tab.title;
        }
        if(pendingLibraryRow?.copyId){
          AppState.currentScoreFile.copyId=pendingLibraryRow.copyId;
          AppState.currentScoreFile.copyTitle=pendingLibraryRow.title;
        }
        if (pendingOpen?.companion || pendingOpen?.drop) pendingCompanion={pdf:pendingOpen.companion,creation:pendingOpen.creation,positions:pendingOpen.positions,drop:pendingOpen.drop,revision:pdfCompanion.revision};
        pendingOpen = null;
        printControls.loading(false);
        displayControls.sync();
        scoreLibrary?.scoreLoaded({libraryRow:pendingLibraryRow});audioControls?.sync();
        pitchControls?.sync({enabled:false,value:0});
        transportControls?.clearPulse();
        syncTrainerFoundation();
      },
      onPlaybackTimelineChanged: () => {
        transportControls?.clearPulse();
        syncTrainerFoundation();
        mediaControls?.timelineReady().catch(error=>console.error('Media profile lookup failed.',error));
        void restoreLibraryAttachments();
      },
      onPlayerPositionChanged: (position) => {
        if(AppState.media.returning || AppState.media.editing)return;
        const loop=AppState.practiceLoop;
        if(loop.speedTraining?.partial && Math.abs(position.currentTick-loop.range.startTick)<=3)loop.speedTraining.partial=false;
        if(position.isSeek && AppState.mode!=='wait'){
          transportControls?.clearPulse();
          pdfCompanion?.clearNoteCursor();
        }
        if(AppState.mode==='wait')waitController.positionChanged(position);
        else handlePlaybackPosition(position);
        // Native worklet clocks arrive for each 128-sample audio block. Keep
        // grading on every update, but project visuals once per browser frame.
        if(AppState.mode==='wait' || position.isSeek)renderTrainerUi();
        else requestTrainerPaint();
      },
      onScoreClick: tick=>pdfCompanion.revealAtTick(tick,{splitClick:true}),
      onMediaScoreFinished: () => {finishRealtimeSession({expectRewind:false,onSettled:renderTrainerUi});renderTrainerUi();},
      onPlayerFinished: () => {
        transportControls?.clearPulse();
        if(!AppState.media.editing && AppState.isPlaying && AppState.mode==='realtime'){
          finishRealtimeSession({onSettled:renderTrainerUi});
          attemptControls?.recordResult();
          if(AppState.practiceLoop.speedTraining && canTrainSpeed(AppState)){
            const speed=finishSpeedTrainingPass(AppState.practiceLoop.speedTraining);
            if(speed!==AppState.playbackSpeed)setPlaybackSpeed(speed);
          }
        }
        renderTrainerUi();
      },
      onPlayerStateChanged: () => {
        if(!AppState.media.returning && !AppState.media.editing && AppState.mode==='realtime')handlePlaybackState();
        renderTrainerUi();
      },
      onSoundFontChanged: () => {
        audioControls?.syncAvailability();
        transportControls?.sync();
      },
      onScoreDisplayChanged: () => {displayControls.sync();pdfCompanion.sync();},
      onPlayerReady: () => {
        if(restoreLoopOnReady) {
          restoreLoopOnReady=false;
          transportControls.restoreLoop();
        }
        printControls.sync();audioControls?.sync();pitchControls?.sync({enabled:true,value:AppState.pitchOffsetSemitones});
        renderTrainerUi();
        void restoreLibraryAttachments();
      },
      onScoreLoading: () => {pendingCompanion=null;pendingLibraryRow=null;fingeringControls.reset();pdfCompanion.reset();displayControls.sync();printControls.loading(true);lessonImport.scoreLoading(pendingOpen?.isCurrent);mediaControls?.scoreLoading();scoreLibrary?.sync();audioControls?.sync();pitchControls?.sync({enabled:false,value:AppState.pitchOffsetSemitones});},
      onScoreLoadError: () => {
        if(pendingOpen?.libraryRow)scoreLibrary?.openFailed();
        pendingCompanion=null;pendingOpen=null;printControls.loading(true);scoreLibrary?.sync();
      },
      onMetronomeTick: () => transportControls?.pulse(),
      onMetronomeError: () => renderTrainerUi(),
      onCountInChanged: () => renderTrainerUi(),
      onLoopSelection: selection => {if(!AppState.media.preview)transportControls?.selectLoopByDrag(selection);},
      onPracticeSeek: () => {if(AppState.practiceLoop.speedTraining)AppState.practiceLoop.speedTraining.partial=true;},
      onMediaChanged: () => {
        if(AppState.media.editing || AppState.media.preview)AppState.practiceLoop.speedTraining=null;
        mediaControls?.mediaChanged();
        if(AppState.playerReady && !AppState.media.editing && !AppState.media.returning){reconcileMediaPracticeLoop();configureWaitSession();resetRealtimeSession('media-source-or-alignment');}
        renderTrainerUi();
      },
      onMediaScoreTarget: target => mediaControls?.scoreTargetSelected(target),
    });
  } catch (error) {
    console.error('Failed to bootstrap Guitar Trainer Studio.', error);
  }

  // A pending MIDI permission prompt must never keep the controls locked.
  document.body.inert=false;
  let previousMidiInputId = AppState.midi.activeInputId;
  await initMidiRouter({
    onMidiEvent: (event) => {
      pitchMonitor.observe(event);
      if(AppState.media.returning || AppState.media.editing){scheduleMidiUi();return null;}
      // Wait can advance on this very attack. Remember the written target
      // before grading, then use the result to follow any linked key change.
      const target=event.type==='note-on'?pitchGaugePreview(AppState,waitController.session?.events):null;
      const slides=currentSlides();
      const revision=waitUiRevision;
      let outcome;
      if(AppState.mode==='wait')outcome=waitController.noteOn(event);
      else {
        outcome=handleMidiEvent(event);
      }
      liveGauge.observe(AppState,event,target,outcome,slides);
      const heldDisplayChanged=fretboardHeldNotes.remember(event,outcome,AppState.midi.activeNotes,{
        events:AppState.expectedEvents,noteStates:(AppState.mode==='wait'?AppState.waitTrainer:AppState.trainer)?.noteStates,
      });
      scheduleMidiUi();
      schedulePitchUi();
      // Continuous bend/controller traffic does not need a full score/UI repaint.
      if((event.type==='note-on' || event.type==='note-off' || outcome) &&
          (AppState.mode!=='wait' || revision===waitUiRevision))renderTrainerUi();
      else if(heldDisplayChanged && AppState.mode==='wait')renderPracticeFretboard(AppState.waitTrainer);
      return outcome;
    },
    onStateChange: (_,reason) => {
      if(reason==='message'){scheduleMidiUi();return;}
      if(reason==='device')pitchMonitor.reset();
      const profileChanged=toleranceProfiles.sync(AppState);
      if (profileChanged || previousMidiInputId !== AppState.midi.activeInputId) {
        previousMidiInputId = AppState.midi.activeInputId;
        suppressWaitPaint=true;
        try{resetRealtimeSession('midi-device-change');configureWaitSession();}
        finally{suppressWaitPaint=false;}
      }
      else if(reason==='inventory'){renderMidiUi();return;}
      refreshTrainerMatchState(AppState.tickPosition);
      renderMidiUi();
      renderTrainerUi();
    },
  });

  setInterval(() => {
    if(AppState.media.returning || AppState.media.editing)return;
    if(AppState.mode==='wait') {waitController.advance();return;}
    if (!AppState.isPlaying || AppState.mode!=='realtime') return;
    advanceRealtimeClock();
    renderTrainerUi();
  }, 50);

  renderMidiUi();
  renderTrainerUi();
}
