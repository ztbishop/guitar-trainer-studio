// Recording time projections for grading; no native/UI calls or grade rules.
import {mediaTimeAtTick} from './media-sync.js';
import {tickToTimeMs} from './score-playback.js';
import {planPositionAtTime,planTimeAtTick} from './explanation-timing.js';

export function practiceTimingPlan(state) {
  return state.media?.preview && !state.media.returning ? state.media.timingPlan ?? null : null;
}

// A section ends at a spoken hold or an omitted native playback visit. Empty
// musical bars remain part of their section, even when they have no targets.
const sectionCache=new WeakMap();
function planSections(plan) {
  if(sectionCache.has(plan))return sectionCache.get(plan);
  const sections=[];
  for(const visit of plan.visits) {
    const previous=sections.at(-1);
    if(previous && previous.endTick===visit.startTick && previous.endMs===visit.startMs) {
      previous.endTick=visit.endTick;previous.endMs=visit.endMs;
    } else sections.push({startTick:visit.startTick,endTick:visit.endTick,startMs:visit.startMs,endMs:visit.endMs});
  }
  sections.forEach(Object.freeze);Object.freeze(sections);sectionCache.set(plan,sections);
  return sections;
}

export function practicePlanPosition(state,time=state.media?.clock?.timeMs) {
  const plan=practiceTimingPlan(state);
  if(!plan || !Number.isFinite(time))return null;
  const position=planPositionAtTime(plan,time);
  return {...position,section:position.kind==='music'
    ?planSections(plan).find(section=>position.visit.startTick>=section.startTick && position.visit.startTick<section.endTick)??null:null};
}

export function planPracticeRange(state,range) {
  const plan=practiceTimingPlan(state);
  if(!plan || !range)return range;
  const visits=plan.visits.filter(visit=>visit.endTick>range.startTick && visit.startTick<range.endTick);
  return visits.length?{startTick:Math.max(range.startTick,visits[0].startTick),endTick:Math.min(range.endTick,visits.at(-1).endTick)}:null;
}

export function mediaPracticeActive(state) {
  return Boolean(practiceTimingPlan(state) || state.media?.preview && !state.media.returning && state.media.points?.length>=2);
}
export function practiceTimeAtTick(state,tick,fallback,edge='start') {
  const plan=practiceTimingPlan(state);
  if(plan)return planTimeAtTick(plan,tick,edge);
  return mediaPracticeActive(state)?mediaTimeAtTick(state.media.points,state.playbackTimeline,tick):fallback;
}
export function practiceEvents(state) {
  const media=mediaPracticeActive(state),plan=practiceTimingPlan(state),rangeEnd=state.practiceLoop?.range?.endTick;
  if(!media && !Number.isFinite(rangeEnd))return state.expectedEvents;
  const time=(tick,edge='start')=>practiceTimeAtTick(state,tick,tickToTimeMs(state.playbackTimeline,tick),edge);
  const sections=plan?planSections(plan):null;
  let previousSection=null;
  return state.expectedEvents.flatMap(event=>{
    const section=sections?.find(section=>event.startTick>=section.startTick && event.startTick<section.endTick);
    if(plan && !section)return [];
    const sectionEnd=section?.endTick??Infinity;
    const endTick=Math.min(event.targetEndTick??event.endTick,rangeEnd??Infinity,sectionEnd);
    const projected={...event,startTimeMs:media?time(event.startTick):event.startTimeMs,
      endTimeMs:media?time(Math.min(event.endTick,sectionEnd),'end'):event.endTimeMs,
      targetEndTimeMs:Number.isFinite(endTick)?time(endTick,'end'):event.targetEndTimeMs};
    if(event.optionalAttacks) {
      const from=Math.max(state.practiceLoop?.range?.startTick??0,section?.startTick??0);
      const until=Math.min(rangeEnd??Infinity,sectionEnd);
      projected.optionalAttacks=event.optionalAttacks.filter(a=>a.startTick>=from && a.startTick<until)
        .map(a=>({...a,startTimeMs:time(a.startTick),endTimeMs:time(Math.min(a.endTick,until),'end')}));
    }
    if(Number.isFinite(event.graceStartTick))
      projected.graceStartTimeMs=time(Math.max(event.graceStartTick,section?.startTick??0));
    if(section) {
      projected.practiceSectionStartMs=section.startMs;
      projected.practiceSectionEndMs=section.endMs;
      projected.practiceBreakBefore=previousSection!==null && previousSection!==section;
      previousSection=section;
    }
    if(section || event.notes.some(n=>n.trillMidi!=null || n.bendPath)) {
      projected.notes=event.notes.map(note=>{
        const end=Math.min(note.endTick??event.endTick,sectionEnd,
          note.trillMidi!=null || note.bendPath?rangeEnd??Infinity:Infinity);
        // A loop or commentary cut can omit the required turnaround.
        const clipped=note.bendPath && end<note.endTick;
        return {...note,startTimeMs:time(note.startTick??event.startTick),endTimeMs:time(end,'end'),
          ...(clipped?{bendPath:undefined}:{})};
      });
    }
    return [projected];
  });
}
// Keep player references outside serializable application and history state.
const mediaClocks=new WeakMap();
export function setRecordingClock(media,player) {
  if(player?.sampleClock)mediaClocks.set(media,player);
  else mediaClocks.delete(media);
}
export function mediaPracticeTime(state,at,fallback) {
  const clock=state.media?.clock;
  if(!mediaPracticeActive(state) || !clock)return fallback;
  if(!state.isPlaying || !clock.playing)return clock.timeMs;
  const speed=state.playbackSpeed || 1;
  // A 50 ms provider sample can place a first attack on the wrong side of a
  // spoken break. Prefer a live local sample, accounting for MIDI event age.
  // Keep the sampled clock limit across seeks, stalls and delayed callbacks.
  let projected=clock.timeMs+Math.max(-100,Math.min(100,at-clock.at))*speed;
  const live=mediaClocks.get(state.media)?.sampleClock();
  if(live && Math.abs(live.timeMs-clock.timeMs)<=100*speed && Math.abs(live.at-at)<=100) {
    // A just-started audio element can stay at the seek target for several
    // frames. An input received after that sample cannot belong before it.
    const lower=at>=clock.at?Math.min(clock.timeMs,live.timeMs):clock.timeMs-100*speed;
    projected=Math.max(lower,live.timeMs+Math.min(0,at-live.at)*speed);
  }
  // The host pauses at a passage boundary for the count-in on its next
  // provider update. Do not grade a note in the few ms before that pause.
  if(state.countInAfterBreak && state.mode==='realtime' && !state.media.editing && projected>clock.timeMs) {
    const plan=practiceTimingPlan(state);
    if(plan) {
      if(planPositionAtTime(plan,clock.timeMs).kind!=='music' && planPositionAtTime(plan,projected).kind==='music')
        return clock.timeMs;
    } else if(!state.practiceLoop?.enabled && state.playbackTimeline && clock.timeMs<state.media.points[0].millisecondOffset) {
      const start=mediaTimeAtTick(state.media.points,state.playbackTimeline,0);
      if(clock.timeMs<start && projected>=start)return clock.timeMs;
    }
  }
  return projected;
}
