// A profile's score hash identifies its file. Also check how the current
// reader plays that file and the recording to which its timing belongs.
import {lessonTimelineKey} from './lesson-import-data.js';
import {validateProfile,sourceMatches} from './media-sync.js';

export async function profileFingerprint(input,timeline,reviewCuts=[]) {
  const profile=validateProfile(input),source=profile.source;
  const clock=lessonTimelineKey(timeline);
  if(!clock)throw new Error('The score playback timeline is not ready.');
  // The library uses the same full content fingerprint for renamed local files.
  if(source.kind==='local' && !source.contentId)throw new Error('Check the local recording before saving its timing.');
  const recording=[source.kind,source.contentId??source.videoId??source.url??null];
  const targets=timeline.events.map(event=>[event.trackId,event.startTick,event.endTick,
    event.grace,event.gracePitches,event.graceStartTick,event.stringCount,
    (event.notes??[]).map(note=>[note.midi,note.string,note.attack,note.startTick,note.endTick,
      note.playbackOnly,note.isDead,note.bendRange,note.trillMidi,Boolean(note.hasVibrato)])]);
  const data=['recording-alignment-v1',profile.scoreHash,recording,profile.durationMs,
    profile.points??profile.timingPlan,clock,targets,reviewCuts,timeline.ambiguousHoldEvidenceComplete,
    timeline.ambiguousHoldRanges?.map(h=>[h.startTick,h.endTick,h.openEnded])];
  if(profile.continuous)data.push(profile.continuous);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)));
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}

// A replayed profile never silently switches to an estimated alignment.
export async function profileReview(profile,{source,durationMs,timeline,scoreHash,reviewCuts}) {
  if(profile.scoreHash!==scoreHash)throw new Error('This timing belongs to a different score.');
  if(profile.source.contentId && (profile.source.contentId!==source.contentId || !sourceMatches(profile.source,source)))
    throw new Error('Choose the same recording to restore this timing.');
  if(Math.abs(durationMs-profile.durationMs)>1)
    return 'The recording duration has changed. Verify that this is the same performance.';
  if(!profile.alignmentHash || !sourceMatches(profile.source,source) ||
      (profile.source.kind==='local' && !profile.source.contentId))
    return 'This saved timing has no verified match to the current score and recording.';
  if(await profileFingerprint(profile,timeline,reviewCuts)!==profile.alignmentHash)
    return 'The score playback, recording or saved timing has changed.';
  return '';
}

export function holdReview(plan) {
  if(!plan?.reviewCuts?.length)return '';
  const cuts=new Set(plan.reviewCuts);
  const starts=plan.intervals.filter(i=>cuts.has(plan.visits[i.boundary.after?.visit-1]?.endTick) ||
    cuts.has(plan.visits[i.boundary.before?.visit-1]?.startTick));
  const seconds=starts.slice(0,6).map(i=>(i.startMs/1000).toFixed(3)+' s');
  return 'A note may still be ringing across a recording break or skipped measure. '+
    (seconds.length?'Listen around '+seconds.join(', ')+(starts.length>6?' and the remaining breaks':'')+'.':'Check the skipped measures.');
}

// Raw points identify playback bars, not the specific source score. An
// original download can have a different opening rest or repeat traversal
// even when it has the expected number of bars.
export function rawTimingReview(file,timeline,points,paired=false) {
  const bytes=file?.bytes instanceof Uint8Array?file.bytes:new Uint8Array(file?.bytes??[]);
  const original=/\.(gpx|gp[345]|xml|musicxml|mxl)$/i.test(file?.fileName??'') ||
    /^BCF[ZS]/.test(String.fromCharCode(...bytes.subarray(0,4)));
  if(!original && (paired || (!timeline.measures.some(m=>m.occurrence>1) &&
      !points.some(p=>p.barPosition>0 && p.barPosition<1))))return '';
  const inside=points.filter(p=>p.barPosition>0 && p.barPosition<1).slice(0,2);
  const describe=p=>'bar '+(p.barIndex+1)+(p.barOccurence?' (pass '+(p.barOccurence+1)+')':'')+
    ' at '+(p.millisecondOffset/1000).toFixed(3)+' s';
  return 'A matching bar count can hide an extra rest or a different repeat. Check the first note, '+
    (inside.length?inside.map(describe).join(', ')+', ':'')+'and the last chord. Prefer a matching draft when available.';
}
