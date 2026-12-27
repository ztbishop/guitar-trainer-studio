// Evidence-based Hex tolerance, never a fret limit or an attack generator.
export const HEX_SPIKE_LIMITS=Object.freeze({velocity:20,durationMs:70,followMs:200,distance:9,transientMs:5,settleMs:20,rekeyMs:45});

// Keep the timing and strength tests identical when the corroborating
// string arrives before or after the second signal.
export function chordRetriggerCandidate(record,note,release,at,grouped) {
  const {event,slots}=record;
  // A short wheel excursion or a separately forgiven transient can
  // preserve a physical release for this check only, never held credit.
  const prior=release?.retrigger;
  if(prior){
    if(!grouped || !(Math.abs(note.channelBendValue*note.pitchBendRange/8192)<0.5) ||
        (prior.transient && (!(note.velocity>prior.transient.velocity) ||
          at<prior.transient.end || at-prior.transient.end>10)))return null;
    release=prior;
  }
  if(!release || event.isPercussive || event.mixedTracks || event.gracePitches ||
      slots.length<2 || event.notes.some(n=>n.bendRange || n.trillMidi!=null || n.hasVibrato) ||
      !Number.isInteger(note.stringHint) || note.stringHint<1 || note.stringHint>6 ||
      !Number.isInteger(note.channel) || note.channel<1 || note.channel>16 ||
      note.rawMidi!==note.midi || note.midi!==release.midi)return null;
  const durationMs=release.end-release.start,releaseGapMs=at-release.end,followMs=at-release.start;
  if(!(durationMs>=0 && releaseGapMs>=0 && releaseGapMs<=30 && followMs<=HEX_SPIKE_LIMITS.rekeyMs))return null;
  const matching=slots.filter(s=>s.midi===note.midi);
  const slot=matching[0],first=slot?.attackInput;
  // A very soft bass precursor may end just beyond 30 ms. Keep the
  // original 45 ms total limit and require two other picked chord tones
  // before letting a much stronger return stay with that same strum.
  if(durationMs>(grouped?30:20) && !(grouped && !prior && note.stringHint>=5 &&
      first?.velocity<=HEX_SPIKE_LIMITS.velocity && note.velocity>=4*first.velocity &&
      releaseGapMs<=15 && slots.filter(s=>s.evidence==='attack' && s.channel!==note.channel &&
        s.attackInput?.stringHint===s.string && at>=s.hitAt && at-s.hitAt<=60).length>=2))return null;
  // A clipped attack cannot be followed by a stronger velocity. Require
  // a much tighter release and gap for this one exception.
  const clipped=grouped && first?.velocity===127 && note.velocity===127 && durationMs<=15 && releaseGapMs<=10;
  if(matching.length!==1 || !first || slot.evidence!=='attack' || slot.heldRefresh ||
      slot.hitAt!==release.start || slot.channel!==note.channel || slot.string!==note.stringHint ||
      first.stringHint!==note.stringHint || first.rawMidi!==release.rawMidi ||
      !(first.velocity>0 && (note.velocity>first.velocity || clipped) && note.velocity<=127))return null;
  // An onset corrected by the wheel must have reached the written pitch.
  if(first.rawMidi!==note.midi && !(Math.abs(first.soundingMidi-note.midi)<=(grouped?0.125:0.1)))return null;
  return {slot,trackingSpike:{reason:'released-chord-retrigger',rawMidi:first.rawMidi,midi:note.midi,
    channel:note.channel,stringHint:note.stringHint,velocity:first.velocity,replacementVelocity:note.velocity,
    durationMs,releaseGapMs,followMs,attackAt:release.start,at,
    ...(prior?{interruption:prior.transient?'brief-neighbor':'wheel'}:{})}};
}

export function confirmedChordRetrigger(record,note,release,at,groupingMs,grouped=false) {
  if(!record.slots.some(s=>s.evidence==='attack' && s.channel!==note.channel &&
      s.midi!==note.midi && (grouped || at>=s.hitAt) && Math.abs(at-s.hitAt)<=groupingMs))return null;
  return chordRetriggerCandidate(record,note,release,at,grouped);
}

export function spikeCandidate(event,note,feedback,record,index,at) {
  if(feedback?.type!=='wrong' || !feedback.wrongPitch || event?.isPercussive ||
      !Number.isInteger(note.channel) || note.channel<1 || note.channel>16 ||
      !Number.isInteger(note.stringHint) || !Number.isFinite(at) ||
      !Number.isFinite(note.velocity) || note.velocity<=0 || note.velocity>127)return null;
  const pitches=[...new Set(event.notes.filter(n=>!n.isDead && n.string===note.stringHint).map(n=>n.midi))];
  if(pitches.length!==1)return null;
  const wrong=record.wrongNotes.find(n=>n.channel===note.channel && n.at===at && n.rawMidi===note.rawMidi);
  return wrong?{index,at,rawMidi:note.rawMidi,velocity:note.velocity,expected:pitches[0],distance:Math.abs(note.midi-pitches[0]),wrong,retries:record.retries}:null;
}
export function confirmedSpike(candidate,note,feedback,record,index,at,event,{filterHexSpikes=true,filterHexSemitones=false}={}) {
  if(!candidate || candidate.index!==index || candidate.retries!==record.retries ||
      !['correct','ignored-collected-tone'].includes(feedback?.type) ||
      note.midi!==candidate.expected ||
      !Number.isFinite(note.velocity) || !Number.isFinite(candidate.releasedAt) ||
      candidate.releasedAt<candidate.at || candidate.releasedAt>at ||
      candidate.releasedAt-candidate.at>HEX_SPIKE_LIMITS.durationMs ||
      at<candidate.at || at-candidate.at>HEX_SPIKE_LIMITS.followMs ||
      !record.wrongNotes.includes(candidate.wrong))return null;
  const duration=candidate.releasedAt-candidate.at,follow=at-candidate.at;
  const softDistant=filterHexSpikes && candidate.velocity<=HEX_SPIKE_LIMITS.velocity && candidate.distance>=HEX_SPIKE_LIMITS.distance && note.velocity>=2*candidate.velocity;
  // A released 2–5 ms false onset immediately replaced by the written tone
  // is distinct from an ordinary short note or a sustained wrong fingering.
  const transient=filterHexSpikes && duration<=HEX_SPIKE_LIMITS.transientMs && follow<=HEX_SPIKE_LIMITS.settleMs && note.velocity>=candidate.velocity;
  // Opt-in for a stronger, adjacent pitch during the same ordinary strum.
  // Neither the wrong attack nor its replacement may rely on a pitch bend.
  const adjacent=filterHexSemitones && feedback.type==='correct' && candidate.distance===1 &&
    candidate.wrong.stringHint===note.stringHint && candidate.rawMidi===candidate.wrong.midi &&
    note.rawMidi===candidate.expected && Math.abs(candidate.rawMidi-note.rawMidi)===1 &&
    record.slots.length>=2 && !event.gracePitches && !event.mixedTracks &&
    !event.notes.some(n=>n.bendRange || n.trillMidi!=null) &&
    duration<=20 && follow<=25 && at-candidate.releasedAt<=10 && note.velocity>=1.4*candidate.velocity;
  if(!softDistant && !transient && !adjacent)return null;
  const reason=softDistant?'soft-distant-spike':transient?'released-onset-transient':'quick-semitone-correction';
  return {reason,rawMidi:candidate.rawMidi,fromMidi:candidate.wrong.midi,toMidi:note.midi,channel:note.channel,
    stringHint:note.stringHint,velocity:candidate.velocity,durationMs:candidate.releasedAt-candidate.at,
    attackAt:candidate.at,at,followMs:at-candidate.at};
}

// A soft accepted single can be a precursor to the same physical attack.
// Reconcile only its immediate stronger retrigger across one target boundary.
export function acceptedSinglePrecursor(event,note,feedback,index,at) {
  if(feedback?.type!=='correct' || !feedback.complete || event?.isPercussive || event?.notes?.length!==1 ||
      !Number.isFinite(at) || !Number.isInteger(note.channel) || !Number.isInteger(note.stringHint) ||
      note.stringHint!==event.notes[0].string || !Number.isFinite(note.velocity) ||
      note.velocity<=0 || note.velocity>20)return null;
  return {index,eventId:event.id,at,midi:note.midi,rawMidi:note.rawMidi,channel:note.channel,stringHint:note.stringHint,velocity:note.velocity};
}
export function confirmedPreviousOnset(previous,event,note,index,at) {
  if(!previous || index!==previous.index+1 || !event || event.isPercussive ||
      event.notes.some(n=>n.midi===note.midi) || note.channel!==previous.channel ||
      note.stringHint!==previous.stringHint || note.midi!==previous.midi || note.rawMidi!==previous.rawMidi ||
      !Number.isFinite(note.velocity) || note.velocity<2*previous.velocity ||
      !Number.isFinite(previous.releasedAt) || previous.releasedAt<previous.at || previous.releasedAt>at ||
      previous.releasedAt-previous.at>70 || at<previous.at || at-previous.at>60 || at-previous.releasedAt>20)return null;
  return {reason:'previous-soft-onset-retrigger',previousEventId:previous.eventId,rawMidi:previous.rawMidi,
    midi:note.midi,channel:note.channel,stringHint:note.stringHint,velocity:previous.velocity,
    replacementVelocity:note.velocity,durationMs:previous.releasedAt-previous.at,followMs:at-previous.at,
    releaseGapMs:at-previous.releasedAt,attackAt:previous.at,at};
}
