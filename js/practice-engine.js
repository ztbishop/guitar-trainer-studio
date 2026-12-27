// practice-engine.js
// Owns: correctness logic, mode behavior (realtime / wait), scoring
// WARNING: Do not couple directly to UI or alphaTab internals

import {outsideRecordingScore} from './media-score-range.js';
import { AppState } from './app-state.js';
import { midiToNoteName } from './note-utils.js';
import { getPracticeEvents, practiceRepeatIssue, tickToTimeMs } from './score-playback.js';
import { practiceTrackIds, practiceTrackKey } from './practice-tracks.js';
import { RealtimeSession } from './realtime-session.js';
import {SynthPracticeClock} from './synth-practice-clock.js';
import {captureClockAdjustment,capturePlaybackGap} from './midi-capture.js';
import { eventsInRange } from './practice-range.js';
import { noteStatesFromRecords } from './practice-visuals.js';
import {practiceEvents,practiceTimeAtTick,mediaPracticeTime,practicePlanPosition,practiceTimingPlan} from './media-practice.js';

const timeAtTick=tick=>practiceTimeAtTick(AppState,tick,tickToTimeMs(AppState.playbackTimeline,tick));

let realtime = null;
const synthClock=new SynthPracticeClock();
let finishTimer=null;
let lastPositionTick = null;
let finishedAwaitingRewind = false;
let lastPracticePosition=null;

export function resetRealtimeSession(reason = 'reset', tick = AppState.tickPosition) {
  synthClock.reset();
  clearTimeout(finishTimer);finishTimer=null;
  lastPositionTick = tick;
  finishedAwaitingRewind = false;
  realtime = new RealtimeSession(practiceEvents(AppState), {
    hex: AppState.inputMode === 'hex-6ch', latencyMs: AppState.trainer.latencyMs || 0,
    groupChordStrums:AppState.groupChordStrums,
    extraStringTolerance: AppState.extraStringTolerance,heldNoteTolerance:AppState.heldNoteTolerance,
    filterHexSpikes:AppState.filterHexSpikes,filterHexSemitones:AppState.filterHexSemitones,
    filterScoreRange:AppState.filterScoreRange,
    allowWrittenBendRanges:AppState.allowWrittenBendRanges,
    bendAccuracy:AppState.bendAccuracy,
    slideGuitar:AppState.slideGuitar,
    ignoreBriefErrors:AppState.midi.ignoreBriefErrors,minErrorMs:AppState.midi.minErrorMs,
    pitchBendRange:AppState.midi.pitchBendRange,
    pitchSettlingMs:AppState.pitchSettlingMs,
    // One part's fret range cannot constrain a different instrument.
    rangeStaves:practiceTrackIds(AppState).length>1 ? [] :
      AppState.tracks.find((track,index)=>getTrackId(track,index)===String(AppState.practiceTrackId))?.staves??[],
  });
  lastPracticePosition=practicePlanPosition(AppState);
  // A held native cursor sits just before the preceding musical endpoint.
  // Starting an attempt inside commentary must skip that completed passage.
  const resetTime=lastPracticePosition && lastPracticePosition.kind!=='music'?AppState.media.clock.timeMs:timeAtTick(tick);
  realtime.reset(resetTime ?? 0, AppState.playbackSpeed || 1);
  AppState.trainer.sessionReason = reason;
  publishRealtimeStats();
}

function preparePracticeClock(scoreMs,at,speed=AppState.playbackSpeed||1) {
  const position=practicePlanPosition(AppState,scoreMs);
  if(position && realtime) {
    const previous=lastPracticePosition;
    if(previous && (previous.kind!==position.kind || previous.section?.startTick!==position.section?.startTick)) {
      realtime.breakEvidence();
      // Finish only the section just left. The explanation has no targets, and
      // an automatic jump must retain the musical results already earned.
      if(previous.section && scoreMs>=previous.section.endMs && AppState.isPlaying)
        realtime.advance(previous.section.endMs,speed,realtime.eventTime(at));
    }
    if(position.kind!=='music')realtime.flushPendingErrors(realtime.eventTime(at));
  }
  lastPracticePosition=position;
  return outsideRecordingScore(AppState,scoreMs);
}

function publishRealtimeStats(refreshHistory=true) {
  AppState.trainer.results = realtime?.stats() ?? null;
  AppState.trainer.lastFeedback = realtime?.lastFeedback ?? null;
  AppState.trainer.sessionStarted = Boolean(realtime?.started);
  AppState.trainer.sessionCompleted = Boolean(realtime?.completed);
  if(refreshHistory) {
    AppState.trainer.noteStates = noteStatesFromRecords(realtime?.records,false);
    AppState.trainer.history = realtime?.feedbackHistory() ?? [];
  }
  AppState.trainer.liveWrongNotes = [...(realtime?.liveWrong.values() ?? [])];
  return AppState.trainer.results;
}

// Reuse totals only within this synchronous update. The next clock, input or
// seek publishes fresh results, including any newly settled notes or errors.
function publishRealtimeMatch(refreshHistory=true) {
  refreshTrainerMatchState(AppState.tickPosition,publishRealtimeStats(refreshHistory));
}

function publishRealtimePosition(tick,refreshHistory=true) {
  updateActiveTargetsFromPlayback(tick,publishRealtimeStats(refreshHistory));
}

// A recording can also change evidence in preparePracticeClock. Reuse only
// an unchanged synth clock tick. Seeks, resets and MIDI changes publish fully.
function advancePlaybackClock(scoreMs,speed,at) {
  const changed=realtime.advance(scoreMs,speed,realtime.eventTime(at));
  return changed!==false || AppState.media.preview || !AppState.trainer.sessionStarted;
}

export function realtimeHeldFeedback(eventId) {
  return realtime?.heldFeedbackColor(realtime.recordFor(eventId));
}
export function realtimeBendFeedback(){return realtime?.bends.feedback;}
export function realtimeSlides(){return realtime?.slides;}

export function newRealtimeAttemptHere(at = performance.now()) {
  const started = Boolean(realtime?.started || AppState.isPlaying);
  resetRealtimeSession('new-attempt-here', AppState.tickPosition);
  realtime.started = started;
  realtime.anchorPosition(mediaPracticeTime(AppState,at,timeAtTick(AppState.tickPosition) ?? 0),at,AppState.playbackSpeed || 1);
  publishRealtimePosition(AppState.tickPosition);
}

export function handlePlaybackPosition({currentTick, at = performance.now(), speed = 1, isSeek = false, isPauseSnap = false, isPlanTransition = false, mediaSeekChanged = false}) {
  const synth=AppState.isPlaying && !AppState.media.preview && !AppState.media.editing &&
    !AppState.listenOnly && !isSeek && !isPauseSnap && !isPlanTransition;
  if(!synth)synthClock.reset();
  if(AppState.media.editing)return;
  if(AppState.listenOnly) {
    updateActiveTargetsFromPlayback(currentTick);
    return;
  }
  const scoreMs = mediaPracticeTime(AppState,at,timeAtTick(currentTick));
  if (scoreMs === null) return;
  if (!realtime) resetRealtimeSession('playback-ready', currentTick);
  const outside=preparePracticeClock(scoreMs,at,speed);
  if(outside && !isSeek){publishRealtimeMatch();return;}
  if (isPauseSnap) {
    lastPositionTick = currentTick;
    realtime.anchorPosition(scoreMs,at,speed);
    publishRealtimePosition(currentTick);
    return;
  }
  // Native non-loop completion reports Finished then seeks back before Paused.
  // Retain the finished summary through that automatic transport rewind.
  if(finishedAwaitingRewind && isSeek && Math.abs(currentTick-(AppState.practiceLoop.range?.startTick??0))<=2) {
    finishedAwaitingRewind=false;lastPositionTick=currentTick;
    realtime.anchorPosition(scoreMs,at,speed);
    publishRealtimePosition(currentTick);return;
  }
  finishedAwaitingRewind=false;
  // Native seek acknowledgements at the unchanged position are not new attempts.
  // A real seek, loop rewind, speed change or completed replay still resets grading.
  const movedSeek = isSeek && !isPlanTransition && (mediaSeekChanged || lastPositionTick === null || Math.abs(currentTick-lastPositionTick)>2 || realtime.completed ||
    practiceTimingPlan(AppState) && realtime.anchor && Math.abs(scoreMs-realtime.anchor.scoreMs)>2);
  if (movedSeek || (realtime.anchor && ((AppState.isPlaying && scoreMs < realtime.anchor.scoreMs - 2) || speed !== realtime.anchor.speed))) {
    resetRealtimeSession('seek-or-speed-change',currentTick);
    realtime.started = AppState.isPlaying;
  }
  lastPositionTick = currentTick;
  realtime.anchorPosition(scoreMs,at,speed);
  if(synth)synthClock.position(realtime.anchor,currentTick,capturePlaybackGap);
  let refreshHistory=true;
  if (AppState.isPlaying && !outside) {
    realtime.started = true;
    refreshHistory=advancePlaybackClock(scoreMs-(AppState.trainer.latencyMs||0)*speed,speed,at) || isSeek;
  }
  publishRealtimePosition(currentTick,refreshHistory);
}

export function handlePlaybackState() {
  synthClock.reset();
  if(AppState.media.editing || AppState.listenOnly)return;
  if (!realtime) resetRealtimeSession('transport');
  if (AppState.isPlaying) {
    if (realtime.completed && !outsideRecordingScore(AppState)) resetRealtimeSession('restart');
    realtime.started = true;
  }
  const at=performance.now();
  realtime.setRunning(AppState.isPlaying,at);
  const scoreMs=mediaPracticeTime(AppState,at,timeAtTick(AppState.tickPosition)??0);
  preparePracticeClock(scoreMs,at);
  realtime.anchorPosition(scoreMs,at,AppState.playbackSpeed||1);
  publishRealtimeMatch();
}

export function advanceRealtimeClock(at = performance.now()) {
  if(AppState.media.editing || AppState.listenOnly)return;
  if (!realtime?.started || !AppState.isPlaying || realtime.completed) return;
  const scoreMs = mediaPracticeTime(AppState,at,synthClock.project(at,realtime.scoreTime(at)));
  if (scoreMs === null) return;
  if(preparePracticeClock(scoreMs,at)){publishRealtimeMatch();return;}
  const refreshHistory=advancePlaybackClock(scoreMs-realtime.latencyMs*realtime.anchor.speed,realtime.anchor.speed,at);
  publishRealtimeMatch(refreshHistory);
}

export function finishRealtimeSession({expectRewind=true,onSettled}={}) {
  if(AppState.media.editing || AppState.listenOnly || !AppState.isPlaying)return;
  realtime?.finish(realtime.eventTime(performance.now()));
  if(realtime?.pendingErrors.size){
    const session=realtime;
    // Settling includes the endpoint. A final held note must get a decision
    // even when playback ends before the next UI clock update.
    const deadline=Math.max(...Array.from(session.pendingErrors.keys(),entry=>entry.at+session.errorDelay(entry)+1));
    finishTimer=setTimeout(()=>{
      if(realtime!==session)return;
      session.flushPendingErrors(deadline);
      session.advance(Infinity);
      publishRealtimeMatch();
      onSettled?.();
    },Math.max(0,deadline-session.clockAt));
  }
  finishedAwaitingRewind=expectRewind && Boolean(realtime?.finishRequested) && !AppState.practiceLoop.enabled;
  publishRealtimeMatch();
}


function getTrackId(track, index) {
  return String(track?.index ?? index);
}

function getSelectedChannelNumbers() {
  if (AppState.inputMode === 'single-channel') {
    if (AppState.midi.singleChannel === 'any') {
      return null;
    }
    const channel = Number(AppState.midi.singleChannel);
    return Number.isFinite(channel) ? [channel] : null;
  }

  const base = Number(AppState.midi.hexChannelBase || 1);
  return Array.from({ length: 6 }, (_, offset) => base + offset);
}

function getFilteredActivePitches() {
  const selectedChannels = getSelectedChannelNumbers();
  const pitches = new Set();

  if (!selectedChannels) {
    AppState.midi.activeNotes.forEach((noteState) => {
      if (Number.isFinite(noteState?.midi)) {
        pitches.add(noteState.midi);
      }
    });
    return Array.from(pitches).sort((a, b) => a - b);
  }

  selectedChannels.forEach((channel) => {
    const channelSet = AppState.midi.activeNotesByChannel.get(channel);
    if (!channelSet) return;
    channelSet.forEach((midi) => {
      if (Number.isFinite(midi)) {
        pitches.add(midi);
      }
    });
  });

  return Array.from(pitches).sort((a, b) => a - b);
}

function formatPitchList(pitches) {
  if (!Array.isArray(pitches) || !pitches.length) {
    return '—';
  }
  return pitches.map((midi) => `${midiToNoteName(midi)} (${midi})`).join(', ');
}

function setTrainerState(partialState) {
  AppState.trainer = {
    ...AppState.trainer,
    ...partialState,
  };
}

function setCurrentTrainerEventByIndex(eventIndex) {
  if (!AppState.expectedEvents.length || eventIndex < 0 || eventIndex >= AppState.expectedEvents.length) {
    AppState.activeTargets = [];
    setTrainerState({
      currentEventIndex: -1,
      currentEvent: null,
      awaitingReleaseForEventId: null,
    });
    return null;
  }

  const safeIndex = Math.max(0, Math.min(eventIndex, AppState.expectedEvents.length - 1));
  const currentEvent = AppState.expectedEvents[safeIndex] || null;
  AppState.activeTargets = currentEvent ? [currentEvent] : [];
  setTrainerState({
    currentEventIndex: safeIndex,
    currentEvent,
  });
  return currentEvent;
}

function findEventIndexAtTick(tickPosition) {
  if (!AppState.expectedEvents.length) return -1;

  const resolvedTick = Number.isFinite(tickPosition) ? tickPosition : 0;
  // Latest onset wins; half-open intervals leave rests and tie-only gaps idle.
  let low = 0, high = AppState.expectedEvents.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (AppState.expectedEvents[mid].startTick <= resolvedTick) low = mid + 1;
    else high = mid;
  }
  const index = low - 1;
  const event = AppState.expectedEvents[index];
  if (event && (resolvedTick < event.targetEndTick || (event.targetEndTick === event.startTick && resolvedTick === event.startTick))) return index;

  return -1;
}

function repeatPracticeNotice(timeline,trackId) {
  const issue=practiceRepeatIssue(timeline,trackId);
  const name=issue && String(trackId).includes(',') ? 'Track '+(Number(issue.trackId)+1) : 'This track';
  return issue ? {status:name+'’s repeat-bar notation needs an expanded practice score',
    summary:`Repeat bar ${issue.measureNumber} cannot be verified for practice${issue.reason ? ": "+issue.reason : ""}. Use a Soundslice practice score or an expanded Guitar Pro score.`} : null;
}

export function buildExpectedEventsFromPracticeTrack({ tracks = AppState.tracks, practiceTrackId = practiceTrackKey(AppState), timeline = AppState.playbackTimeline } = {}) {
  const selected = new Set(String(practiceTrackId).split(','));
  const names = tracks.flatMap((track,index)=>selected.has(getTrackId(track,index))
    ? [track.name?.trim() || `Track ${index + 1}`] : []);

  if (!names.length) {
    AppState.expectedEvents = [];
    resetRealtimeSession('track-change');
    AppState.activeTargets = [];
    setTrainerState({
      currentEventIndex: -1,
      currentEvent: null,
      matchState: 'idle',
      status: 'Choose a practice track to build trainer events',
      summary: 'No practice track selected',
      awaitingReleaseForEventId: null,
    });
    return [];
  }

  const expectedEvents = eventsInRange(getPracticeEvents(timeline, practiceTrackId), AppState.practiceLoop.range);
  const trackName = names.join(' + ');
  AppState.expectedEvents = expectedEvents;
  resetRealtimeSession('score-or-track-change');
  AppState.activeTargets = expectedEvents.length ? [expectedEvents[0]] : [];

  if (!expectedEvents.length) {
    const notice=repeatPracticeNotice(timeline,practiceTrackId);
    setTrainerState({
      currentEventIndex: -1,
      currentEvent: null,
      matchState: 'idle',
      status: notice?.status ?? (timeline ? 'No playable note attacks found on the selected '+(names.length>1?'tracks':'track') : 'Preparing score playback timeline…'),
      summary: notice?.summary ?? (timeline ? `${trackName} • no playable attacks` : 'Waiting for alphaTab playback data'),
      awaitingReleaseForEventId: null,
    });
    return expectedEvents;
  }

  setCurrentTrainerEventByIndex(0);
  setTrainerState({
    matchState: 'waiting',
    status: `Trainer events extracted from ${trackName}`,
    summary: `${trackName} • ${expectedEvents.length} expected event${expectedEvents.length === 1 ? '' : 's'} ready`,
    awaitingReleaseForEventId: null,
  });

  refreshTrainerMatchState(AppState.tickPosition);
  return expectedEvents;
}

export function updateActiveTargetsFromPlayback(position, publishedStats) {
  const tickPosition = Number.isFinite(position) ? position : 0;
  if (!AppState.expectedEvents.length) {
    const notice=repeatPracticeNotice(AppState.playbackTimeline,practiceTrackKey(AppState));
    AppState.activeTargets = [];
    setTrainerState({
      currentEventIndex: -1,
      currentEvent: null,
      matchState: 'idle',
      status: notice?.status ?? (AppState.score && !AppState.playbackTimeline ? 'Preparing score playback timeline…' : 'Load a score and select a practice track to begin'),
      summary: notice?.summary ?? 'No expected events loaded',
      awaitingReleaseForEventId: null,
    });
    return null;
  }

  const nextIndex = outsideRecordingScore(AppState)?-1:findEventIndexAtTick(tickPosition);
  const currentEvent = setCurrentTrainerEventByIndex(nextIndex);
  refreshTrainerMatchState(tickPosition,publishedStats);
  return currentEvent;
}

export function refreshTrainerMatchState(position = AppState.tickPosition, publishedStats) {
  if(AppState.listenOnly) {
    setTrainerState({matchState:'idle',status:'Listen only',summary:'Grading off for this score',detectedPitches:getFilteredActivePitches()});
    return 'idle';
  }
  const notice=!AppState.expectedEvents.length && repeatPracticeNotice(AppState.playbackTimeline,practiceTrackKey(AppState));
  if(notice) {
    setTrainerState({...notice,matchState:'idle',awaitingReleaseForEventId:null});
    return null;
  }
  const detectedPitches = getFilteredActivePitches();
  if(outsideRecordingScore(AppState)) {
    setCurrentTrainerEventByIndex(-1);
    const region=practicePlanPosition(AppState)?.kind;
    setTrainerState({detectedPitches,matchState:'idle',status:region==='explanation'?'Explanation • grading paused':region==='unmatched-source-rest'?'Unscored break • grading paused':'Outside the musical score • grading paused'});
    return 'idle';
  }
  const currentEvent = AppState.trainer.currentEvent;

  setTrainerState({
    detectedPitches,
  });

  if (realtime?.started) {
    const record = realtime.recordFor(currentEvent?.id);
    const feedback = realtime.lastFeedback;
    let matchState = 'idle';
    let status = realtime.completed ? 'Practice complete' : AppState.isPlaying ? 'Realtime practice • listening for new note attacks' : 'Paused • resume to continue grading';
    if (record && !record.skipped) {
      const hits = record.slots.filter(slot=>slot.hit).length;
      matchState = hits === record.slots.length ? 'match' : record.slots.some(slot=>slot.missed) ? 'missed' : hits ? 'partial' : 'waiting';
      status = `Measure ${currentEvent.measureNumber} • ${hits}/${record.slots.length} required attacks played`;
      if(realtime.slides.pending?.record===record)status=`Measure ${currentEvent.measureNumber} • slide to the target and hold briefly`;
      if(record.bendResult==='pending')status=`Measure ${currentEvent.measureNumber} • follow the written bend`;
      if(record.bendResult==='incomplete')status=`Measure ${currentEvent.measureNumber} • incomplete bend`;
      if (record.slots.some(slot=>slot.missed)) status += ' • missing notes';
    }
    if (feedback?.type === 'wrong' && (!currentEvent || feedback.eventId === currentEvent.id)) {
      matchState = 'mismatch'; status = `Wrong or out-of-time attack: ${midiToNoteName(feedback.midi)}`;
    } else if (!record && feedback?.type === 'missed' && !realtime.completed) {
      matchState = 'missed'; status = feedback.isPercussive ? 'Missed muted strum (X)' : `Missed: ${formatPitchList(feedback.pitches)}`;
    }
    const stats = publishedStats ?? realtime.stats();
    if (realtime.completed) status = 'Practice complete';
    setTrainerState({matchState,status,summary:`Correct ${stats.correct} • Wrong ${stats.wrong} • Missed ${stats.missed} • Pending ${stats.pending}`,awaitingReleaseForEventId:null});
    return matchState;
  }

  if (!currentEvent) {
    setTrainerState({
      matchState: 'idle',
      status: 'No active trainer event',
      summary: AppState.expectedEvents.length ? 'Playback position is outside expected events' : 'No expected events loaded',
      awaitingReleaseForEventId: null,
    });
    return null;
  }

  const expectedPitches = currentEvent.pitches || [];
  const detectedSet = new Set(detectedPitches);
  const hasAllExpected = expectedPitches.length > 0 && expectedPitches.every((pitch) => detectedSet.has(pitch));
  const hasAnyExpected = expectedPitches.some((pitch) => detectedSet.has(pitch));
  const expectedSet = new Set(expectedPitches);
  const hasUnexpected = detectedPitches.some((pitch) => !expectedSet.has(pitch));
  const tickPosition = Number.isFinite(position) ? position : 0;
  const measureLabel = currentEvent.measureNumber ? `Measure ${currentEvent.measureNumber}` : 'Current event';
  const pitchLabel = formatPitchList(expectedPitches);

  let matchState = 'waiting';
  let status = `${measureLabel} • expecting ${pitchLabel}`;
  // Foundation feedback compares held pitches only. Playback owns progression;
  // attack/timing grading and Wait Mode will be added in later stages.
  if (hasUnexpected) {
    matchState = 'mismatch';
    status = `${measureLabel} • heard ${formatPitchList(detectedPitches)}`;
  } else if (hasAllExpected && detectedPitches.length) {
    matchState = 'match';
    status = `${measureLabel} • matched ${pitchLabel}`;
  } else if (hasAnyExpected && detectedPitches.length) {
    matchState = 'partial';
    status = `${measureLabel} • partial match (${formatPitchList(detectedPitches)})`;
  }

  const eventNumber = (Number.isFinite(AppState.trainer.currentEventIndex) ? AppState.trainer.currentEventIndex : 0) + 1;
  const summary = `Event ${eventNumber} of ${AppState.expectedEvents.length} • tick ${currentEvent.startTick.toLocaleString()} • current tick ${tickPosition.toLocaleString()}`;

  setTrainerState({
    matchState,
    status,
    summary,
    awaitingReleaseForEventId: null,
  });
  return matchState;
}

export function handleMidiEvent(midiEvent) {
  let outcome=null;
  AppState.midi.lastEvent = midiEvent;
  if(AppState.media.editing || AppState.listenOnly)return null;
  const at=Number.isFinite(midiEvent?.at)?midiEvent.at:performance.now();
  const raw=realtime?.scoreTime(at);
  const scoreMs=mediaPracticeTime(AppState,at,synthClock.project(at,raw,true));
  if(!AppState.media.preview && scoreMs!==raw && Number.isFinite(raw))
    captureClockAdjustment(midiEvent,raw,scoreMs);
  const outside=preparePracticeClock(scoreMs,at);
  let changed=false;
  if(midiEvent?.type==='note-off' && realtime)changed=realtime.noteOff({...midiEvent,at:realtime.eventTime(at)},
    undefined,AppState.isPlaying && !outside?scoreMs:null,realtime.anchor?.speed || 1);
  if (midiEvent?.type === 'note-on' && AppState.isPlaying && realtime?.started && !outside) {
    outcome=realtime.noteOn({...midiEvent,inputAt:at,at:realtime.eventTime(at)},scoreMs,realtime.anchor?.speed || 1);
    changed=true;
  }
  if(midiEvent?.type==='pitch-bend' && realtime && !outside){
    const waiting=realtime.overlap;
    outcome=realtime.pitchBend(midiEvent,realtime.eventTime(at),null,AppState.isPlaying,scoreMs,realtime.anchor?.speed || 1);
    changed=Boolean(outcome || waiting && !realtime.overlap);
  }
  if(changed || outside)publishRealtimeMatch();
  else refreshTrainerMatchState();
  return outcome;
}
