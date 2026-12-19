// A converter can start a replacement key just before releasing the old
// one. Delay only this ambiguous attack, never the ordinary chord path.
import {isLandingRetrigger} from './legato.js';

export const POLY_OVERLAP_MS=15;

function predecessor(session,note,at){
  if(session.hex || !Number.isInteger(note.channel) || !Number.isFinite(at) ||
      note.channelNoteCount!=null && note.channelNoteCount!==2)return;
  const {bendGestures,legato,landing}=session;
  let previous;
  for(const active of bendGestures.active.values()){
    if(active.channel!==note.channel)continue;
    if(previous || active.channelNoteCount>1 || active.midi===note.midi || at<active.at)return;
    previous=active;
  }
  if(!previous)return;
  // Only written wheel landings record their original MIDI key. Protect
  // the following target if the converter immediately re-keys that pitch.
  if(landing?.rawMidi===previous.midi && isLandingRetrigger(landing,note,at))return previous;
  if(legato?.channel===note.channel && legato.rawMidi===previous.midi &&
      session.canContinueConnection(legato.index)){
    if(legato.kind==='slide'){
      const from=legato.intermediate??legato.from;
      if((note.midi-from)*(legato.midi-from)>0 &&
          Math.abs(note.midi-from)<=Math.abs(legato.midi-from))return previous;
    }else if((legato.kind==='hammer-on' || legato.kind==='pull-off') && note.midi===legato.midi)return previous;
  }
  const bend=bendGestures.notes.get(bendGestures.key(previous));
  const range=bend?.slot.bendRange;
  if(range && bend.record.slots.length===1 && bend.slot.noteIds.length===1 && bend.slot.hit &&
      bend.releasedAt==null && at<=bend.expiresAt && note.midi>=range.min && note.midi<=range.max)return previous;
  // A strict bend may still be awaiting movement. A brief overlap must
  // not turn it into an ambiguous chord and award fallback range credit.
  const active=session.bends.active.get(note.channel);
  if(active?.pending && active.raw===previous.midi && note.midi>=active.slot.bendRange.min &&
      note.midi<=active.slot.bendRange.max && (!active.record.event || session.inputClock.scoreMs<active.end))
    return previous;
}

// Keep the pending feedback serializable. The gauge and MIDI report can
// follow the original Note On without changing the router's held keys.
const listeners=new WeakMap();
export function onOverlapDecision(feedback,listener){
  listeners.get(feedback)?.push(listener);
}

export function deferOverlap(session,note,at,index,play){
  const previous=predecessor(session,note,at);
  if(!previous)return;
  const feedback={type:'pending-poly-overlap',channel:note.channel,midi:note.midi,complete:false};
  listeners.set(feedback,[]);
  session.overlap={note,previous,at,index,play,feedback};
  return feedback;
}

export function resolveOverlap(session,at,release=null,force=false){
  const p=session.overlap;
  if(!p)return;
  const elapsed=at-p.at;
  const same=release?.channel===p.note.channel;
  const expired=at>p.at+POLY_OVERLAP_MS;
  const confirmed=same && release.midi===p.previous.midi && elapsed>=0 && !expired;
  const pairReleased=same && (release.midi===p.note.midi || release.midi===p.previous.midi);
  if(!force && !expired && !pairReleased)return;
  session.overlap=null;
  // Only the session sees a zero-gap handoff. Preserve the actual release
  // time in the raw MIDI report and the attack's original playback clock.
  if(confirmed)session.noteOff({...release,at:p.at},p.index);
  const result=p.play(confirmed?{...p.note,channelNoteCount:1}:p.note);
  for(const listener of listeners.get(p.feedback))listener(result,confirmed,elapsed);
  listeners.delete(p.feedback);
  return {result,confirmed};
}
