// Project written targets only. No MIDI measurements, attempts or grades.
import {bendAccuracy} from './bend-practice.js';
import {slideCents,slideTarget} from './slide-practice.js';
import {practicePlanPosition} from './media-practice.js';
import {outsideRecordingScore} from './media-score-range.js';

// Omitted recording visits can change the event index in Wait.
// Use the published index when it fits and binary search on seeks or gaps.
function onsetIndex(events,tick,index){
  if(events[index]?.startTick<=tick && !(events[index+1]?.startTick<=tick))return index;
  let low=0,high=events.length;
  while(low<high){
    const mid=(low+high)>>>1;
    if(events[mid].startTick<=tick)low=mid+1;
    else high=mid;
  }
  return low-1;
}

// The renderer compares feedback by identity. Reuse a note's preview between
// transport frames without adding presentation data to the practice events.
const previews=new WeakMap();
function preview(event,mode,cents){
  const cached=previews.get(event);
  if(cached && cached.mode===mode && cached.cents===cents)return cached;
  const note=event.notes[0];
  const view=Object.freeze({preview:true,status:'preview',eventId:event.id,
    measureNumber:event.measureNumber,
    originalVisit:Number.isInteger(event.playbackMeasureIndex)?event.playbackMeasureIndex+1:event.originalVisit??null,
    ...(cents?{slide:true,goal:note.midi,cents}:
      {base:note.midi,path:Object.freeze([...note.bendPath]),step:note.bendPath.length>1?1:0,mode})});
  previews.set(event,view);
  return view;
}

export function pitchGaugePreview(state){
  // A written target needs no input device. Ignore bends and a converter's
  // range constrain live measurements only, including while reconnecting.
  const events=state.expectedEvents;
  if(!state.playerReady || !events?.length || state.countInActive ||
      state.media?.editing || state.media?.returning)return null;
  const wait=state.mode==='wait',trainer=wait?state.waitTrainer:state.trainer;
  // Wait owns the target before its native cursor seek is acknowledged.
  // Otherwise follow the score cursor, even while paused or browsing.
  const gate=wait && trainer?.active;
  if(gate && !['seeking','waiting','paused'].includes(trainer.phase))return null;
  if(wait?trainer?.phase==='complete':!state.listenOnly && trainer?.sessionCompleted)return null;
  const tick=gate?trainer.currentEvent?.startTick:state.tickPosition;
  const loop=state.practiceLoop?.range;
  if(!Number.isFinite(tick) || loop && (tick<loop.startTick || tick>=loop.endTick))return null;
  const index=onsetIndex(events,tick,trainer?.currentEventIndex);
  const event=gate?trainer.currentEvent:events[index];
  if(!event?.notes?.length || event.id!==events[index]?.id || event.startTick<loop?.startTick || event.isRest || event.grace ||
      event.isPercussive || event.mixedTracks || event.mutedStrings?.length)return null;
  const note=event.notes[0];
  if(note.isDead || note.playbackOnly || note.attack===false || !Number.isFinite(note.midi))return null;
  // A delayed bend belongs to the original attack through its tied sustain.
  // A newer attack always wins, and a rest never points ahead to the next note.
  const end=note.bendPath && Number.isFinite(note.endTick)?note.endTick:event.targetEndTick??event.endTick;
  if(!gate && !(tick<end))return null;
  const path=note.bendPath;
  let cents,mode;
  if(note.bendRange || path){
    if(!state.showBendFeedback || event.notes.length!==1 || !note.bendRange || !path?.length ||
        path.some(p=>!Number.isFinite(p)) ||
        path.length===1 && path[0]===note.midi)return null;
    mode=bendAccuracy(state.bendAccuracy,state.allowWrittenBendRanges);
  }else{
    cents=state.showSlideFeedback && slideCents(state.slideGuitar);
    if(!cents || !slideTarget(events,index))return null;
  }
  let section;
  if(!gate && state.media?.preview){
    const position=practicePlanPosition(state);
    if(position?position.kind!=='music':outsideRecordingScore(state))return null;
    section=position?.section;
    if(section && (event.startTick<section.startTick || event.startTick>=section.endTick))return null;
  }
  // Match the clipping of written bends in practiceEvents without projecting
  // the whole score on every playback update.
  if(path && (note.endTick>loop?.endTick || note.endTick>section?.endTick))return null;
  return preview(event,mode,cents);
}
