// A pitch on a Hex bass channel can briefly duplicate a higher chord
// member. Keep ordinary pitch grading until the raw messages prove that
// the two keys actually overlapped on this one string.
import {HEX_SPIKE_LIMITS,chordRetriggerCandidate} from './hex-tracking-spikes.js';
import {identicalChord,plainChord,STRUM_SPAN_MS} from './wait-chord-gesture.js';

const overlapMs=10;
// On a repeated chord, the only newly picked written pitch can be the
// bass. A short, synchronized pulse on a skipped string can corroborate
// a stronger re-key if every upper pitch is still independently verified.
export function ringingBassRetrigger(session,r,note,release,at){
  // rememberExtra already requires a plain grouped Hex chord, All
  // unwritten strings and enough held allowance for all but one pitch.
  if(r.strumExtras?.length!==1 || note.stringHint<5 || release.retrigger ||
      r.event.practiceBreakBefore || r.wrongNotes.length || r.burst?.at!==release.start ||
      release.end-release.start>15 || at-release.end>overlapMs || at-release.start>20)return null;
  const pulse=r.strumExtras[0];
  if(!(pulse.velocity>=40 && pulse.string<note.stringHint &&
      pulse.string>Math.min(...r.slots.map(s=>s.string)) &&
      Math.abs(pulse.at-release.start)<=overlapMs && Math.abs(pulse.releasedAt-release.end)<=overlapMs &&
      pulse.at<release.end && pulse.releasedAt>release.start))return null;
  const repeat=chordRetriggerCandidate(r,note,release,at,true);
  if(!repeat || repeat.slot.attackInput.rawMidi!==note.midi || repeat.slot.attackInput.rapidRepeat ||
      note.velocity<=repeat.slot.attackInput.velocity ||
      r.slots.some(s=>s!==repeat.slot && (s.hit || s.midi<=note.midi || s.string>=note.stringHint)))return null;
  const prior=session.records[r.index-1];
  if(!prior || prior.skipped || prior.wrongNotes.length || prior.event.stringCount!==6 ||
      !plainChord(prior.event) || !identicalChord(prior.slots,r.slots,true))return null;
  // Use the same limits on the prior strum and gap as ringingRepeat.
  const times=prior.slots.map(s=>s.hitAt),start=Math.min(...times),end=Math.max(...times);
  if(!(end-start<=STRUM_SPAN_MS && release.start-end>=150 && release.start-end<=600))return null;
  for(const s of prior.slots){
    if(s.evidence!=='attack' || !s.attackInput || s.heldRefresh || s.channel===pulse.channel ||
        s.attackInput.stringHint!==s.string || s.attackInput.rawMidi!==s.midi)return null;
    if(s.string===note.stringHint){
      if(s.channel!==note.channel)return null;
    }else if(session.held.get(s.channel+':'+s.midi)?.at!==s.hitAt)return null;
  }
  repeat.trackingSpike.corroboratingString=pulse.string;
  return repeat;
}

function clearAttack(slot){
  slot.hit=null;slot.channel=null;
  delete slot.attackInput;delete slot.hitAt;delete slot.evidence;delete slot.heldRefresh;
}
function plainBassPair(r,bass,upper){
  return bass && upper && Number.isInteger(bass.string) && bass.string>=5 && bass.string<=6 &&
    r.event.stringCount===6 && r.slots.length>=4 && r.slots.length<=6 &&
    upper.midi-bass.midi>=HEX_SPIKE_LIMITS.distance && plainChord(r.event) &&
    r.slots.every(s=>s===bass || Number.isInteger(s.string) && s.string>=1 && s.string<bass.string && s.midi>bass.midi) &&
    new Set(r.slots.map(s=>s.string)).size===r.slots.length;
}
function bassPair(r,note){
  if(!r || note.stringHint<5 || note.stringHint>6 || !Number.isInteger(note.stringHint) ||
      !Number.isInteger(note.channel) || note.channel<1 || note.channel>16 ||
      note.rawMidi!==note.midi || !(note.velocity>0 && note.velocity<=127))return null;
  const bass=r.slots.find(s=>s.string===note.stringHint),upper=r.slots.find(s=>s.midi===note.midi);
  return plainBassPair(r,bass,upper)?{bass,upper}:null;
}

// Conversely, an upper string can report the bass for a few milliseconds
// before correcting to its own pitch. Keep ordinary pitch credit until
// the actual bass also arrives on its own string within this same strum.
export function confirmBassAttack(session,r,note,slot,release,credit){
  const {burst}=r,at=credit.hitAt;
  if(slot && release && !release.retrigger && release.rawMidi===release.midi &&
      release.start>=burst.at && release.end>=release.start && release.end-release.start<=HEX_SPIKE_LIMITS.transientMs &&
      at>=release.end && at-release.end<=overlapMs && slot.string===note.stringHint &&
      Number.isInteger(note.channel) && note.channel>=1 && note.channel<=16 && note.velocity<=127 &&
      note.rawMidi===note.midi && note.midi-release.midi>=HEX_SPIKE_LIMITS.distance){
    const bass=r.slots.find(s=>s.hitAt===release.start && s.midi===release.midi &&
      s.evidence==='attack' && s.channel===note.channel && !s.heldRefresh);
    if(plainBassPair(r,bass,slot) && bass.attackInput?.stringHint===slot.string &&
        bass.attackInput.rawMidi===bass.midi && bass.attackInput.velocity>0 &&
        note.velocity>=2*bass.attackInput.velocity)
      burst.bassPulse={bass,upper:slot,at,release};
  }
  const p=burst.bassPulse;
  if(slot || !p || note.stringHint!==p.bass.string)return slot;
  delete burst.bassPulse;
  const {bass,upper}=p;
  if(!Number.isInteger(note.channel) || note.channel<1 || note.channel>16 || note.channel===upper.channel ||
      note.rawMidi!==bass.midi || note.midi!==bass.midi || at-p.release.start>STRUM_SPAN_MS ||
      !(note.velocity>bass.attackInput?.velocity && note.velocity<=127) ||
      at<p.at || bass.hitAt!==p.release.start || bass.channel!==upper.channel ||
      upper.hitAt!==p.at || session.held.get(upper.channel+':'+upper.midi)?.at!==p.at)return null;
  (r.trackingSpikes??=[]).push({reason:'released-bass-on-upper-string',channel:upper.channel,
    stringHint:upper.string,rawMidi:bass.midi,midi:upper.midi,attackAt:p.release.start,at:p.at,
    durationMs:p.release.end-p.release.start,followMs:p.at-p.release.start,corroboratingString:bass.string});
  session.creditAttack(r,bass,note,credit,at);
  return bass;
}

// In the overlap between identical beats, don't let a duplicate on the
// still-missing bass string start a second chord inside a compact strum.
// It remains a charged duplicate unless a later release confirms it.
export function bassDuplicate(r,note,pending){
  if(pending?.record===r && pending.releasedAt===undefined &&
      (pending.bassAt===undefined ? !pending.bass.hit : note.at>=pending.bassAt && note.at-pending.bassAt<=overlapMs) &&
      pending.upper.channel===pending.channel && pending.upper.hitAt===pending.at &&
      note.stringHint===pending.upper.string && note.channel!==pending.channel &&
      note.midi===pending.upper.midi && note.rawMidi===note.midi &&
      note.at>=pending.at && note.at-pending.at<=HEX_SPIKE_LIMITS.durationMs)return true;
  const pair=bassPair(r,note);
  return pair && !pair.bass.hit && pair.upper.evidence==='attack' &&
    pair.upper.hitAt>=r.burst.at && r.slots.filter(s=>s.evidence==='attack' &&
      s.hitAt>=r.burst.at && s.attackInput?.stringHint===s.string).length>=2;
}

export function observeBassOnset(session,r,note){
  const previous=session.bassOnset;
  const {at,channel}=note;
  if(previous && channel!==previous.channel){
    // Preserve this independent attack even if it releases (and brief
    // filtering removes the duplicate charge) before the bass resolves.
    if(!previous.real && previous.record===r && previous.upper.channel===previous.channel &&
        note.stringHint===previous.upper.string && note.midi===previous.upper.midi &&
        note.rawMidi===note.midi && at>=previous.at){
      const entry=r.wrongNotes.at(-1),input=session.held.get(channel+':'+note.midi);
      if(entry?.at===at && entry.channel===channel && entry.midi===note.midi && input?.at===at)
        previous.real={entry,input};
    }
    return previous;
  }
  if(previous && previous.record===r && previous.bassAt===undefined && previous.releasedAt===undefined &&
      previous.bass.hitAt===at && previous.bass.channel===channel &&
      note.stringHint===previous.bass.string && note.midi===previous.bass.midi &&
      note.rawMidi===note.midi && note.velocity>=40 && note.velocity<=127 &&
      at>previous.at && at-previous.at<=HEX_SPIKE_LIMITS.durationMs){
    previous.bassAt=at;
    return previous;
  }
  const pair=bassPair(r,note);
  if(!pair || pair.bass.hit || pair.upper.evidence!=='attack' ||
      !(at>=pair.upper.hitAt && at-pair.upper.hitAt<=STRUM_SPAN_MS))return null;
  const duplicate=r.wrongNotes.find(w=>w.channel===channel && w.at===at && w.midi===note.midi && !w.wrongPitch);
  if(!duplicate && !(pair.upper.hitAt===at && pair.upper.channel===channel))return null;
  // One very short interruption can split the same transient into two.
  // Never restart the deadline or swallow a chain of repeated attacks.
  if(previous?.record===r && previous.upper===pair.upper){
    if(previous.duplicate || !duplicate || previous.releasedAt-previous.at>overlapMs ||
        !(at>=previous.releasedAt && at-previous.releasedAt<=overlapMs))return null;
    previous.duplicate=duplicate;
    delete previous.releasedAt;
    return previous;
  }
  return {...pair,record:r,at,channel,duplicate};
}

export function releaseBassOnset(session,note){
  const p=session.bassOnset;
  if(!p || p.channel!==note.channel)return null;
  const {record:r,bass,upper,channel,at,duplicate,bassAt}=p;
  if(note.midi!==upper.midi)return null;
  session.bassOnset=null;
  if(r.finalized || r.skipped || !r.burst || note.at<at || note.at-at>HEX_SPIKE_LIMITS.durationMs)return null;
  if(bassAt===undefined){
    if(!duplicate && note.at-at<=overlapMs && p.releasedAt===undefined){
      p.releasedAt=note.at;
      session.bassOnset=p;
    }
    return null;
  }
  if(!(note.at>=bassAt && note.at-bassAt<=overlapMs) ||
      session.held.get(channel+':'+bass.midi)?.at!==bassAt ||
      upper.evidence!=='attack' || bass.hitAt!==bassAt || bass.channel!==channel)return null;
  if(upper.channel===channel){
    if(upper.hitAt!==at)return null;
    // A genuine upper-string attack may have arrived second and been
    // charged as a duplicate. Keep its original time and channel.
    if(p.real && p.real.entry.at<=note.at){
      const {entry:real,input}=p.real;
      const hit={at:real.at,channel:real.channel,stringHint:real.stringHint,scoreMs:real.scoreMs,
        deltaMs:(real.scoreMs-r.timeMs)/input._speed};
      if(r.wrongNotes.includes(real))session.removeWrong(r,real);
      session.creditAttack(r,upper,input,{hit,channel:real.channel,hitAt:real.at,evidence:'attack'},real.at);
    }else{
      // The upper pitch still needs its own attack or ordinary verified
      // held credit. A bass transient never supplies both pitches.
      clearAttack(upper);
    }
  }else if(!duplicate || upper.attackInput?.stringHint!==upper.string)return null;
  if(duplicate && r.wrongNotes.includes(duplicate))session.removeWrong(r,duplicate);
  r.burst.wrong=r.wrongNotes.some(w=>w.at>=r.burst.at);
  (r.trackingSpikes??=[]).push({reason:'overlapping-bass-onset',channel,stringHint:bass.string,
    rawMidi:upper.midi,midi:bass.midi,attackAt:at,at:bassAt,durationMs:note.at-at,followMs:bassAt-at});
  return r;
}

// A short bass attack, its one-fret interruption and an overlapping return
// can straddle the next beat's early window. The return alone cannot
// establish a whole new strum. Preserve it as a ringing source instead.
export function refreshInterruptedBass(session,key,note){
  const {record:r,release}=key,next=session.records[r.index+1];
  if(!next?.burst || !r.burst || r.finalized || next.finalized || next.skipped ||
      next.event.practiceBreakBefore || !plainChord(r.event) || !plainChord(next.event) ||
      r.slots.length<4 || !identicalChord(r.slots,next.slots,true) ||
      r.wrongNotes.length || next.wrongNotes.length || next.strumExtras?.length ||
      note.at-release.start>120 || key.midi!==note.midi || release.rawMidi!==release.midi)return;
  const source=r.slots.find(s=>s.evidence==='attack' && s.channel===note.channel &&
    s.hitAt===release.start && s.midi===release.midi && s.string===s.attackInput?.stringHint);
  if(!source || source.string!==Math.max(...r.slots.map(s=>s.string)) || source.string<5 ||
      !r.slots.some(s=>s.evidence==='attack' && s.channel!==note.channel &&
        Math.abs(s.hitAt-source.hitAt)<=STRUM_SPAN_MS))return;
  const hits=next.slots.filter(s=>s.hit),slot=hits[0];
  if(hits.length!==1 || slot.evidence!=='attack' || slot.channel!==note.channel ||
      slot.string!==source.string || slot.attackInput?.stringHint!==source.string ||
      slot.midi!==source.midi || slot.attackInput.rawMidi!==source.midi ||
      slot.hit.scoreMs>=next.timeMs || slot.hitAt!==next.burst.at ||
      !(slot.hitAt>key.start && note.at>=slot.hitAt && note.at-slot.hitAt<=HEX_SPIKE_LIMITS.transientMs) ||
      session.held.get(note.channel+':'+source.midi)?.at!==slot.hitAt)return;
  source.heldRefresh={at:slot.hitAt,channel:note.channel};
  (r.trackingSpikes??=[]).push({reason:'interrupted-bass-return',channel:note.channel,stringHint:source.string,
    rawMidi:note.midi,midi:source.midi,attackAt:release.start,at:slot.hitAt,followMs:slot.hitAt-release.start});
  clearAttack(slot);
  next.firstHitMs=null;next.burst=null;
  if(session.lastAttack?.record===next)session.lastAttack=null;
}
