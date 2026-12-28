import {TimingDefaults} from './practice-timing.js';
import {heldNoteLimit} from './held-note-tolerance.js';
import {confirmedChordRetrigger,HEX_SPIKE_LIMITS} from './hex-tracking-spikes.js';
export const RETRIGGER_MS=30;
export const MUTE_SEPARATION_MS=100;
export const STRUM_SPAN_MS=80;
const RELEASE_GAP_MS=15;
export function identicalChord(a,b,hex){
  const signature=slots=>slots.map(s=>hex?s.midi+':'+s.string:String(s.midi)).sort().join('|');
  return a.length===b.length && signature(a)===signature(b);
}

// Do not infer a strum across two parts, ornamented notes or an ambiguous unison.
export function plainChord(event){
  return event && !event.isPercussive && !event.mixedTracks && !event.gracePitches &&
    event.notes.length>1 && event.notes.every(n=>!n.bendRange && !n.hasVibrato && n.trillMidi==null) &&
    new Set(event.notes.map(n=>n.midi)).size===event.notes.length;
}

// Wait only. The fresh pitches must outlast a short muted rake. Poly
// can establish this by pitch alone, even on a single MIDI channel.
function cleanRepeatBeforeRake(events,records,held,index,at,hex,fresh){
  const r=records[index],prior=records[index-1],next=events[index+1];
  if(!next?.isPercussive || next.practiceBreakBefore || next.mixedTracks ||
      events[index].practiceBreakBefore || !plainChord(events[index]) || !plainChord(events[index-1]) ||
      r.skipped || r.wrongNotes.length || r.burst.wrong || r.slots.length!==4 ||
      prior.skipped || prior.wrongNotes.length || !prior.slots.every(s=>s.hit) ||
      !identicalChord(prior.slots,r.slots,hex))return false;
  if(hex && (events[index].stringCount!==6 || events[index-1].stringCount!==6 ||
      new Set(r.slots.map(s=>s.string)).size!==4 ||
      r.slots.some(s=>!Number.isInteger(s.string) || s.string<1 || s.string>6) ||
      new Set(fresh.map(s=>s.channel)).size!==fresh.length))return false;
  return fresh.every(s=>s.evidence==='attack' && s.attackInput && !s.attackInput.rapidRepeat &&
    (!hex || s.attackInput.stringHint===s.string) && s.hitAt>=r.burst.at && s.hitAt-r.burst.at<=STRUM_SPAN_MS &&
    at-s.hitAt>=STRUM_SPAN_MS && held.get(s.channel+':'+s.midi)?.at===s.hitAt);
}

export function missingBeforeRake(session,index,at){
  const {events,records,held,groupChordStrums,ringingBeforeRake,hex,heldNoteTolerance}=session;
  if(!ringingBeforeRake || !groupChordStrums || heldNoteLimit(heldNoteTolerance)<2)return null;
  const r=records[index],fresh=r.slots.filter(s=>s.hit);
  if(fresh.length!==3 || !cleanRepeatBeforeRake(events,records,held,index,at,hex,fresh))return null;
  return r.slots.find(s=>!s.hit);
}

function rapidReattack(release,note,at,limit=RETRIGGER_MS){
  return release && release.midi===note.midi && release.rawMidi===(note.rawMidi??note.midi) &&
    at>=release.end && at-release.end<=RELEASE_GAP_MS && at-release.start<=limit;
}
// Keep a quick re-trigger as a playable pitch. By itself it is weak evidence
// for borrowing the rest of the previous chord, even on several strings.
export function rapidChordRepeat(prior,record,release,note,at,hex,limit){
  if(!prior || record.slots.length<2 || !rapidReattack(release,note,at,limit))return false;
  return prior.slots.every(s=>s.hit) && prior.slots.some(s=>s.evidence==='attack' &&
    s.midi===note.midi && s.channel===note.channel && s.hitAt===release.start) &&
    identicalChord(prior.slots,record.slots,hex);
}

// Wait only. Several pitches can briefly cut out as the last string is
// picked. Keep the actual hits, but don't let that cluster borrow the rest
// of the chord. An isolated return still uses the ordinary 30 ms rule.
const STRUM_RETURN_MS=40;
const COMPLETION_GAP_MS=20;
export function markStrumReturns(session,index,slot,release,at){
  const r=session.records[index],prior=session.records[index-1],input=slot.attackInput;
  if(!prior || !input || r.slots.length<3 || !session.groupChordStrums ||
      session.heldNoteTolerance==='off' || session.events[index].practiceBreakBefore ||
      !prior.burst || at<prior.burst.lastAt || at-prior.burst.lastAt>COMPLETION_GAP_MS ||
      prior.burst.lastAt-prior.burst.at>STRUM_SPAN_MS ||
      !prior.slots.every(s=>s.evidence==='attack' && s.hitAt>=prior.burst.at) ||
      !plainChord(session.events[index-1]) || !plainChord(session.events[index]))return;
  if(!input.rapidRepeat){
    if(release.end-release.start>RETRIGGER_MS ||
        !rapidChordRepeat(prior,r,release,input,at,session.hex,STRUM_RETURN_MS))return;
    input.strumReturn=true;
  }
  // The ordinary rapid return can arrive first or last. Require a
  // distinct pitch and never let an extended return confirm another.
  if(r.slots.some(s=>s.hit && s.attackInput?.rapidRepeat && !s.attackInput.strumReturn)){
    for(const s of r.slots)if(s.hit && s.attackInput?.strumReturn)s.attackInput.rapidRepeat=true;
  }
}

// Wait may already be showing the next chord when a pickup reports the
// last string again. Never move a hit back from a new stroke or across X.
export function waitChordRetrigger(session,index,release,note,at){
  if(!release || note.rapidRepeat || !session.hex || !session.groupChordStrums || !session.filterHexSpikes ||
      session.heldNoteTolerance==='off' || session.events[index].practiceBreakBefore)return null;
  const rapid=rapidReattack(release,note,at);
  if(!release.retrigger && !rapid)return null;
  const record=session.records[index],prior=session.records[index-1],event=session.events[index-1];
  // After X, a short same-string re-key can otherwise start a new burst
  // and erase the other pitches from the one-missing-note check.
  if(rapid && event?.isPercussive && !prior.skipped && prior.slots[0]?.hit &&
      session.partialAfterRake && record.slots.length>=4 &&
      plainChord(session.events[index]) && !record.wrongNotes.length && !record.retries &&
      record.burst && at-record.burst.at<=Math.min(STRUM_SPAN_MS,session.chordWindowMs)){
    const slot=record.slots.find(s=>s.evidence==='attack' && s.hitAt===release.start &&
      s.hitAt>=record.burst.at && s.channel===note.channel && s.string===note.stringHint && s.midi===note.midi);
    if(slot){
      slot.heldRefresh={channel:note.channel,at};
      return {record,slot};
    }
  }
  if(!prior || prior.skipped || record.retries || record.wrongNotes.length ||
      !plainChord(event) || !plainChord(session.events[index]) ||
      !prior.slots.every(s=>s.hit) || !identicalChord(prior.slots,record.slots,true))return null;
  if(rapid){
    // One more release/re-key must not turn a rapid repeat into a fresh
    // strum. Consume it once without extending the original time limit.
    const same=s=>s.channel===note.channel && s.string===note.stringHint && s.midi===note.midi;
    const current=record.slots.find(s=>s.hit && s.attackInput?.rapidRepeat && s.hitAt===release.start && same(s));
    if(current)return {record,slot:current};
    if(!record.slots.some(s=>s.hit) && prior.trackingSpikes?.some(t=>t.interruption &&
        t.channel===note.channel && t.at===release.start)){
      const refreshed=prior.slots.find(s=>s.heldRefresh?.at===release.start && same(s));
      if(refreshed)return {record:prior,slot:refreshed};
    }
  }
  if(!release.retrigger || record.slots.some(s=>s.hit || s.missed))return null;
  const repeat=confirmedChordRetrigger({event,slots:prior.slots},note,release,at,TimingDefaults.chordGroupingMs,true);
  return repeat && {record:prior,...repeat};
}
// A bass key that completed a compact upstroke can briefly cut out and
// return after the ordinary tail guard. Require the original upper keys
// to be ringing. Never extend the guard from the returning note.
export function bassReturnBeforeRake(session,index,note,at,release){
  const tail=session.tail;
  if(!session.hex || !session.groupChordStrums || !session.filterHexSpikes ||
      session.events[index].practiceBreakBefore || !release || release.start!==tail.lastAt ||
      (note.stringHint!==5 && note.stringHint!==6) ||
      release.midi!==note.midi || release.rawMidi!==(note.rawMidi??note.midi) ||
      at<release.end || at-release.end>HEX_SPIKE_LIMITS.rekeyMs ||
      at-release.start>=Math.min(STRUM_SPAN_MS,tail.window))return false;
  const prior=session.records[index-1];
  if(prior.slots.length<4 || !plainChord(session.events[index-1]) ||
      !prior.slots.some(s=>s.evidence==='attack' && s.hitAt===release.start &&
        s.channel===note.channel && s.string===note.stringHint && s.midi===note.midi))return false;
  let ringing=0;
  for(const s of prior.slots){
    if(s.channel!==note.channel && s.evidence==='attack' && s.hitAt<=release.start &&
        release.start-s.hitAt<=STRUM_SPAN_MS && session.held.get(s.channel+':'+s.midi)?.at===s.hitAt)
      ringing++;
  }
  return ringing>=2;
}
// Collect can finish on the first string of a retry. A later string may
// sound twice across the chord-to-X boundary. Extend once from that string's
// first attack, never from the repeat or subsequent extra strings.
export function chordTailBeforeRake(tail,note,at,release,hex){
  const gap=Math.min(TimingDefaults.chordGroupingMs,tail.window);
  const elapsed=at-tail.lastAt;
  if(!Number.isFinite(elapsed) || elapsed<0)return false;
  if(elapsed<gap){
    if(hex){
      const channel=note.channel,identity=String(channel);
      // A third attack cannot start another pair from an in-window repeat.
      tail.lastTone=Number.isInteger(channel) && !tail.seen.has(identity) &&
        tail.pitches.has(note.midi)?{channel,at}:null;
      tail.seen.add(identity);
    }
    return true;
  }
  if(tail.repeatUntil!==undefined)return at<tail.repeatUntil;
  if(hex && tail.lastTone && tail.lastTone.channel===note.channel &&
      release?.start===tail.lastTone.at && rapidReattack(release,note,at)){
    tail.repeatUntil=release.start+gap;
    return at<tail.repeatUntil;
  }
  return false;
}
export function chordSettleAt(burst,window,together) {
  return together?burst.at+window:Math.max(burst.at+window,burst.lastAt+TimingDefaults.chordGroupingMs);
}
// Allow a fully supported repeated voicing to finish one 50 ms clock tick
// sooner. This is a decision time, never a deadline for picking fresh notes.
export function heldSettleAt(record,window,together,tolerance,grouped=false) {
  const fast=!together && heldNoteLimit(tolerance)>1 &&
    record.slots.length>=4 && !record.wrongNotes.length;
  if(fast && grouped && window>=90 && record.burst.lastAt-record.burst.at<=STRUM_SPAN_MS)
    return Math.max(record.burst.at+90,record.burst.lastAt+30);
  return chordSettleAt(record.burst,fast?Math.min(150,window):window,together);
}
// A real correct reattack may refresh ringing evidence without earning another hit.
export function refreshHeldEvidence(record,note,at,hex) {
  const samePitch=record.slots.filter(s=>s.midi===note.midi);
  // Pitch grading can credit another string first. A later attack on the
  // written string identifies the ringing source when the pitch is unique.
  const matches=samePitch.filter(s=>s.hit && (!hex || s.string===note.stringHint &&
    (s.channel===note.channel || samePitch.length===1 && Number.isInteger(s.string))));
  if(matches.length===1)matches[0].heldRefresh={channel:note.channel,at};
}
// An X has no required pitches. It can refresh a previously verified Hex
// string only if the same pitch is still active from that distinct stroke.
function ringingAfterRake(held,source,evidence,rake) {
  const key=held.get(evidence.channel+':'+source.midi);
  if(!key || key.stringHint!==source.string)return null;
  if(key.at===evidence.at)return evidence;
  const start=rake.slots[0].hitAt;
  if(key.at>=start && key.at<=start+STRUM_SPAN_MS && key.at<=(rake.lastRakeAt??start))
    return {channel:key.channel,at:key.at};
  return null;
}

export function supportedHeldTone(events,records,held,index,at,{hex,chordWindowMs,heldNoteTolerance='one',realtime=false,chordMode='collect',ringingBeforeRake=false,groupChordStrums=false}) {
  const next=events[index+1];
  const beforeMutedRake=!realtime && next?.isPercussive && !next.practiceBreakBefore;
  const limit=beforeMutedRake && heldNoteTolerance==='two'?3:heldNoteLimit(heldNoteTolerance);
  const extended=limit>1;
  const rake=events[index-1]?.isPercussive?records[index-1]:null;
  const from=rake?index-2:index-1;
  const event=events[index],previous=events[from],record=records[index],prior=records[from];
  if(limit===0 || !Number.isFinite(at) || !event || !prior || record.skipped || prior.skipped ||
      event.practiceBreakBefore || event.isPercussive || previous.isPercussive || record.slots.length<2 ||
      prior.slots.length!==record.slots.length || !record.burst)return null;
  const grouped=groupChordStrums && plainChord(event) && plainChord(previous);
  if(rake){
    // Require separate real attacks for the mute and following chord.
    // Never use the mute to bridge a break, two different shapes or a skip.
    const stroke=rake.slots[0];
    if(!hex || !grouped || rake.skipped || events[index-1].practiceBreakBefore ||
        events[index-1].mixedTracks || !stroke.hit || !Number.isFinite(stroke.hitAt) ||
        record.burst.at-stroke.hitAt<MUTE_SEPARATION_MS ||
        record.burst.at-(rake.lastRakeAt??stroke.hitAt)<TimingDefaults.chordGroupingMs)return null;
  }
  const independent=grouped && realtime;
  if(!grouped && !prior.slots.every(s=>s.hit))return null;
  if(hex && (event.stringCount!==6 || previous.stringCount!==6 || [...record.slots,...prior.slots].some(s=>!Number.isInteger(s.string)||s.string<1||s.string>6)))return null;
  if(!identicalChord(record.slots,prior.slots,hex))return null;
  // A pickup can report no chord pitches for one stroke. Leave that beat
  // missed, but don't lose an uninterrupted ringing source on the next
  // real strum. Look across at most one empty, identical repeat.
  let ringingSource=prior;
  if(!rake && independent && extended && !previous.practiceBreakBefore && !prior.wrongNotes.length &&
      !prior.slots.some(s=>s.hit) && plainChord(events[index-2])){
    const earlier=records[index-2];
    if(!earlier.skipped && identicalChord(prior.slots,earlier.slots,hex)){
      // Poly can report the missing stroke just inside the next window.
      // Compare the spacing with the last actual strum. A burst closer to
      // the skipped repeat keeps its fresh hits but cannot borrow the rest.
      const elapsed=record.burst.scoreMs-earlier.firstHitMs;
      const midpoint=(prior.timeMs-earlier.timeMs)+(record.timeMs-prior.timeMs)/2;
      if(!hex && Number.isFinite(earlier.firstHitMs) && elapsed<midpoint)return null;
      ringingSource=earlier;
    }
  }
  const pending=record.slots.filter(s=>!s.hit && !s.missed),burst=record.burst;
  const window=realtime||chordMode==='together'?chordWindowMs:Math.min(200,chordWindowMs);
  if(!pending.length || (!ringingBeforeRake && !independent && pending.length>limit) ||
      burst.lastAt-burst.at>window)return null;
  // In Hex, an off-pitch attack on one required string cannot invalidate
  // the still-sounding notes on other channels. Keep charging the wrong
  // attack even if that string corrects during the strum. A duplicate or
  // an unrelated extra attack still blocks support.
  const errors=record.wrongNotes;
  const polyRepeat=!hex && grouped && record.slots.length>=4;
  // A late pitch can still be scored as an attack, but must not borrow a
  // whole chord from the very same stroke. Never delay a full fresh chord.
  if(polyRepeat && prior.slots.some(s=>s.evidence==='attack' &&
      burst.at-(s.heldRefresh?.at??s.hitAt)<MUTE_SEPARATION_MS))return null;
  // Poly has no string identity. Preserve independently verified pitches
  // through a compact off-target attack, keeping the error itself chargeable.
  const polyWrong=polyRepeat && errors.length && errors.every(n=>n.wrongPitch &&
    Math.abs(n.at-burst.at)<=STRUM_SPAN_MS);
  if(!polyWrong && (burst.wrong || errors.some(n=>!n.pending))){
    if(!independent || !hex || !errors.length || !errors.every(n=>n.wrongPitch &&
        (pending.some(s=>s.string===n.stringHint) ||
         record.slots.some(s=>s.string===n.stringHint && s.channel===n.channel &&
           s.evidence==='attack' && s.attackInput?.stringHint===s.string &&
           n.at>=burst.at && s.hitAt>n.at && s.hitAt<=burst.lastAt &&
           held.get(s.channel+':'+s.midi)?.at===s.hitAt))))return null;
  }
  const readyAt=heldSettleAt(record,window,realtime || chordMode==='together',heldNoteTolerance,grouped);
  if(at<readyAt || (realtime && at-readyAt>TimingDefaults.chordGroupingMs))return null;
  const latest=s=>extended && s.heldRefresh?s.heldRefresh:{channel:s.channel,at:s.hitAt};
  const fresh=record.slots.filter(s=>s.hit && latest(s).at>=burst.at && latest(s).at<=burst.lastAt &&
    (s.evidence==='attack' || extended && s.heldRefresh));
  if(!extended && fresh.length!==record.slots.length-pending.length ||
      !fresh.length || hex && new Set(fresh.map(s=>latest(s).channel)).size!==fresh.length)return null;
  if((!realtime || grouped) && fresh.every(s=>s.attackInput?.rapidRepeat && !s.heldRefresh))return null;
  const comping=!rake && ringingBeforeRake && !realtime && extended && !event.practiceBreakBefore &&
    !record.partial && !record.wrongNotes.length && pending.length===3 && fresh.length===1 &&
    fresh[0].evidence==='attack' && fresh[0].hitAt>=burst.at && event.notes.length===4 &&
    new Set(record.slots.map(s=>s.midi)).size===4 &&
    (chordMode!=='together' || readyAt<=record.attemptStartAt+window);
  // Two fresh notes can also leave one miss before X, but only with
  // one verified ringing pitch. Wait still gives the fourth its full window.
  const pairBeforeRake=beforeMutedRake && !rake && ringingBeforeRake && grouped && extended &&
    pending.length===2 && fresh.length===2 && !prior.ringingStroke &&
    cleanRepeatBeforeRake(events,records,held,index,at,hex,fresh);
  // In a run of repeated chords ending at X, a Hex release just after the
  // attack can confirm what was sounding at the beginning of the stroke.
  const release=comping && hex && burst.releasedTone && !next?.practiceBreakBefore &&
    !next?.isPercussive && events[index+2]?.isPercussive && !events[index+2].practiceBreakBefore &&
    identicalChord(records[index+1].slots,record.slots,hex) ? burst.releasedTone : null;
  if(pending.length>limit && !release && !independent)return null;
  const supports=[];
  let missing=null,usedRelease=false;
  for(const slot of pending){
    if(polyWrong && errors.some(n=>Math.abs(n.midi-slot.midi)<=1)){
      if(independent)continue;
      return null;
    }
    const source=ringingSource.slots.find(s=>s.midi===slot.midi && (!hex || s.string===slot.string));
    let evidence=extended && source.heldRefresh?source.heldRefresh:{channel:source.channel,at:source.originAt??source.hitAt};
    if(rake){
      evidence=ringingAfterRake(held,source,evidence,rake);
      if(!evidence){
        if(independent)continue;
        return null;
      }
    }
    if(independent && hex && errors.some(n=>n.channel===evidence.channel || n.stringHint===slot.string))continue;
    const onset=evidence.at;
    let releasedAt;
    // An incomplete previous chord can still establish a particular ringing
    // note. Missing evidence for another string must never create a new hit.
    if(!source.hit || !Number.isFinite(onset) || (source.evidence!=='attack' && !extended) ||
        hex && fresh.some(s=>latest(s).channel===evidence.channel)){
      if(independent)continue;
      return null;
    }
    if(held.get(evidence.channel+':'+source.midi)?.at!==onset){
      if(release && release.channel===evidence.channel && release.stringHint===slot.string &&
          release.midi===slot.midi && release.at===onset){
        usedRelease=true;
        releasedAt=release.releasedAt;
      }
      else if(!missing && (pairBeforeRake || comping && beforeMutedRake)){missing=slot;continue;}
      else if(independent)continue;
      else return null;
    }
    supports.push({slot,source:{...source,channel:evidence.channel,originAt:onset},releasedAt});
  }
  const alreadyHeld=realtime?record.slots.filter(s=>s.evidence==='held').length:0;
  if(!supports.length || supports.length+alreadyHeld>limit && !usedRelease)return null;
  if(missing && pairBeforeRake && hex && supports.some(({slot,source})=>
      held.get(source.channel+':'+slot.midi)?.stringHint!==slot.string))return null;
  return {supports,missing};
}
