// Untimed attack collection for a gated note-for-note session. No transport/UI APIs.
import {briefErrorMs} from './brief-error-filter.js';
import {inferPolyExpectedNoteIds} from './poly-feedback.js';
import {attackSlots,ignoresMutedString} from './attack-rules.js';
import {TimingDefaults} from './practice-timing.js';
import {chordSettleAt,supportedHeldTone,refreshHeldEvidence,rapidChordRepeat,chordTailBeforeRake,RETRIGGER_MS} from './wait-chord-gesture.js';
import {MidiPitchState,PITCH_SETTLE_MS,DEFAULT_PITCH_SETTLING_MS,validPitchSettling} from './midi-pitch.js';
import {outsideScoreRange} from './score-range-filter.js';
import {spikeCandidate,confirmedSpike,acceptedSinglePrecursor,confirmedPreviousOnset} from './hex-tracking-spikes.js';
import {acceptsSlot,matchesRecord,attackAssignment} from './bend-matching.js';
import {BendGestures} from './bend-gestures.js';
import {BendPractice,bendAccuracy} from './bend-practice.js';
import {nextConnection,legatoArrival} from './legato.js';
import {waitOrnament} from './ornament-rules.js';
const HEX_RELEASE_OVERLAP_MS=10;
const SHORT_RAKE_NOTE_MS=80;
const neighboringPitch=(slot,raw)=>!slot.hit && !slot.missed && !slot.bendRange &&
  !slot.hasVibrato && Math.abs(slot.midi-raw)===1;
export class WaitSession {
  constructor(events, {hex=false,chordMode='collect',chordWindowMs=200,partialAfterRake=false,ringingBeforeRake=false,extraStringTolerance='off',heldNoteTolerance='one',filterHexSpikes=true,filterHexSemitones=false,filterScoreRange=false,allowWrittenBendRanges=true,bendAccuracy:accuracy,ignoreBriefErrors=false,minErrorMs=30,rangeStaves=[],pitchBendRange=12,pitchSettlingMs,pitchState=null} = {}) {
    this.partialAfterRake=partialAfterRake;
    this.ringingBeforeRake=ringingBeforeRake;
    this.heldNoteTolerance=heldNoteTolerance;this.events=events;this.extraStringTolerance=extraStringTolerance;this.tail=null;
    this.records=events.map(event=>{
      return {eventId:event.id,slots:attackSlots(event,hex,false),wrong:0,wrongNotes:[],retries:0,attemptStartAt:null,skipped:false,burst:null};
    });
    this.ignoreBriefErrors=ignoreBriefErrors===true;this.minErrorMs=briefErrorMs(minErrorMs);this.pendingErrors=new Map();this.activeBriefErrors=new Map();
    this.hex=hex;this.lastFeedback=null;this.liveWrong=new Map();this.held=new Map();
    this.releases=new Map();
    this.bendAccuracy=bendAccuracy(accuracy,allowWrittenBendRanges);
    this.allowWrittenBendRanges=this.bendAccuracy!=='written';this.bendGestures=new BendGestures();
    this.filterScoreRange=filterScoreRange;this.rangeStaves=rangeStaves;
    this.filterHexSpikes=filterHexSpikes;this.filterHexSemitones=filterHexSemitones;
    this.spikeCandidates=new Map();this.singlePrecursors=new Map();
    this.pitch=pitchState??new MidiPitchState(pitchBendRange);this.pitchAttacks=new Map();
    this.bends=new BendPractice(this.bendAccuracy,this.pitch.range);
    this.pitchSettlingMs=validPitchSettling(pitchSettlingMs)?pitchSettlingMs:DEFAULT_PITCH_SETTLING_MS;
    this.legato=null;this.landing=null;
    this.pitch.reset();
    this.chordMode=chordMode==='together'?'together':'collect';
    this.chordWindowMs=Number.isFinite(chordWindowMs)&&chordWindowMs>=50&&chordWindowMs<=1000?chordWindowMs:200;
  }
  clearInputEvidence(){
    this.bends.clear();
    this.legato=null;this.landing=null;
    for(const channel of this.pitchAttacks.keys())this.endPitchAttack(channel);
    this.held.clear();this.releases.clear();this.pitch.reset();
    if(this.tail){delete this.tail.lastTone;delete this.tail.repeatUntil;}
    this.bendGestures.clear();this.spikeCandidates.clear();this.singlePrecursors.clear();
  }
  releaseKey(note){return this.hex?note.channel:note.channel+':'+note.midi;}
  skipBefore(index,tick=this.events[index]?.startTick) {
    this.fromTick=tick;
    this.records.forEach((r,i)=>r.skipped=i<index);
  }
  expire(index,at,newAttack=false) {
    const record=this.records[index];
    if(this.chordMode!=='together' || !record || record.skipped || record.slots.length<=1 ||
        record.attemptStartAt===null || !Number.isFinite(at) || at-record.attemptStartAt<=this.chordWindowMs ||
        record.slots.every(s=>s.hit))return false;
    // A final in-time pick can settle after the Together window. Never
    // extend that window for a new pick or carry evidence into a retry.
    if(!newAttack && record.wrongNotes.some(n=>n.settling && at-n.at<=this.pitchSettlingMs))return false;
    for(const [channel,attack] of this.pitchAttacks)if(attack.index===index){
      this.pitch.noteOff(attack.note);
      this.endPitchAttack(channel,at);
    }
    this.clearAttemptHits(record);
    record.attemptStartAt=null;record.retries++;
    this.lastFeedback={type:'retry',eventId:record.eventId,complete:false};return true;
  }
  clearAttemptHits(record) {
    record.slots.forEach(slot=>{slot.hit=false;slot.channel=null;delete slot.trillReturn;delete slot.heldRefresh;delete slot.originAt;delete slot.attackInput;});
    this.bendGestures.forgetRecord(record);
  }
  // Only a compact, overlapping group of short, fully released attacks can be
  // discarded here. Ordinary single-note collection and sustained tones survive.
  discardReleasedRake(index,at,window) {
    const record=this.records[index],burst=record.burst;
    if(!burst?.shortReleases || at-burst.at<=window || !this.records[index-1]?.slots.every(s=>s.hit))return;
    const prior=this.records[index-1].slots;
    if(record.slots.length!==prior.length ||
        !record.slots.every(s=>prior.some(p=>p.midi===s.midi && (!this.hex || p.string===s.string))))return;
    const hits=record.slots.filter(s=>s.hit);
    if(hits.length<2 || hits.length===record.slots.length)return;
    if(!hits.every(s=>s.hitAt>=burst.at && !s.heldRefresh &&
        at-burst.shortReleases.get(s.attackInput)>=TimingDefaults.chordGroupingMs))return;
    const byOnset=[...hits].sort((a,b)=>a.hitAt-b.hitAt);
    if(!byOnset.some((s,i)=>i>0 && s.hitAt<burst.shortReleases.get(byOnset[i-1].attackInput)))return;
    this.clearAttemptHits(record);
    record.burst=null;
    record.attemptStartAt=null;
  }
  noteOn(index,note,at=note.at??0,recoverRangeOnset=true) {
    const key=this.releaseKey(note),release=this.releases.get(key);
    this.releases.delete(key);
    const burst=this.records[index]?.burst;
    if(burst?.releasedTone && burst.releasedTone.channel===note.channel)delete burst.releasedTone;
    this.flushPendingErrors(at);
    const expiredAttempt=this.prepareAttack(index,at);
    if(expiredAttempt)note={...note,_expiredAttempt:true};
    const previous=this.singlePrecursors.get(note.channel);
    this.singlePrecursors.delete(note.channel);
    const candidate=this.spikeCandidates.get(note.channel);
    this.spikeCandidates.delete(note.channel);
    const played=this.hex?this.pitch.noteOn({...note,at}):note;
    const continuation=note._bendChecked?null:this.consumeBendContinuation(played,at);
    if(continuation)return continuation;
    const retrigger=this.hex && this.filterHexSpikes?confirmedPreviousOnset(previous,this.events[index],played,index,at):null;
    if(retrigger) {
      for(const [key,value] of this.held)if(value.channel===note.channel)this.held.delete(key);
      this.pitchAttacks.delete(note.channel);
      (this.records[index].trackingSpikes??=[]).push(retrigger);
      return this.lastFeedback={type:'ignored-previous-onset',eventId:this.events[index].id,midi:played.midi,trackingSpike:retrigger,complete:false};
    }
    const range=this.filterScoreRange && !matchesRecord(this.records[index],played,this.allowWrittenBendRanges)
      ?outsideScoreRange(this.events[index],played,this.rangeStaves,{hex:this.hex}):null;
    if(range) {
      if(this.hex)for(const [key,value] of this.held)if(value.channel===note.channel)this.held.delete(key);
      this.pitchAttacks.delete(note.channel);
      const feedback={type:'ignored-score-range',eventId:this.events[index].id,midi:played.midi,range,complete:false};
      const record=this.records[index];
      if(recoverRangeOnset && this.hex && this.pitch.range && record.slots.some(s=>!s.hit && s.string===note.stringHint)){
        this.pitchAttacks.set(note.channel,{note:{...note,at},index,at,feedback,retries:record.retries});
      }
      return this.lastFeedback=feedback;
    }
    const rapid=release && this.heldNoteTolerance!=='off' && !this.events[index].practiceBreakBefore &&
      rapidChordRepeat(this.records[index-1],this.records[index],release,played,at,this.hex);
    const feedback=this.grade(index,rapid?{...played,rapidRepeat:true}:played,at,false,release);
    if(feedback?.type==='correct' && feedback.complete && this.pitch.range &&
        (played.rawMidi??played.midi)===played.midi && this.bendGestures.isOnlyVoice(played))
      this.legato=nextConnection(this.events,index,played,at);
    if(this.hex && (this.filterHexSpikes || this.filterHexSemitones) && feedback) {
      const record=this.records[index];
      const correction=confirmedSpike(candidate,played,feedback,record,index,at,this.events[index],this);
      if(correction) {
        this.removeWrong(record,candidate.wrong);
        if(record.burst)record.burst.wrong=record.wrongNotes.some(n=>n.at>=record.burst.at);
        (record.trackingSpikes??=[]).push(correction);feedback.trackingSpike=correction;
        this.lastFeedback=feedback;
      }
      const precursor=this.filterHexSpikes && acceptedSinglePrecursor(this.events[index],played,feedback,index,at);
      if(precursor)this.singlePrecursors.set(note.channel,precursor);
      const pending=spikeCandidate(this.events[index],played,feedback,record,index,at);
      if(pending)this.spikeCandidates.set(note.channel,pending);
    }
    if(feedback && this.hex)feedback.pitch={rawMidi:played.rawMidi,soundingMidi:played.soundingMidi,
      midi:played.midi,bendValue:played.bendValue,channelBendValue:played.channelBendValue,range:this.pitch.range};
    if(feedback?.type==='wrong' && feedback.wrongPitch) {
      const record=this.records[index],entry=record.wrongNotes.at(-1);
      if(this.hex || entry.settling)this.pitchAttacks.set(note.channel,{note:{...note,at},index,at,
        feedback,entry,neighbor:entry.settling,retries:record.retries});
      if(entry.pending)return this.lastFeedback={...feedback,type:'pending-off-target',minimumMs:this.errorDelay(entry)};
    } else if(feedback?.pending) {
      return this.lastFeedback={...feedback,type:'pending-off-target',minimumMs:this.minErrorMs};
    }
    return feedback;
  }
  consumeBendContinuation(note,at) {
    // Runs for every new attack, including filtered or out-of-window notes.
    this.endPitchAttack(note.channel,at);
    this.bends.end(note.channel);
    if(this.legato?.channel===note.channel)this.legato=null;
    const landing=this.landing;
    this.landing=null;
    const continuation=this.bendGestures.attack({...note,at},{hex:this.hex});
    // Some converters immediately re-key the pitch they just reported on
    // the wheel. One landing must not also spend a repeated target.
    if(!continuation && landing && note.channel===landing.channel && note.midi===landing.midi &&
        (note.rawMidi??note.midi)===landing.midi && at>=landing.at && at-landing.at<=PITCH_SETTLE_MS &&
        this.bendGestures.isOnlyVoice(note)){
      this.pitchAttacks.delete(note.channel);
      this.legato=nextConnection(this.events,landing.index,note,at);
      return this.lastFeedback={type:'ignored-legato-retrigger',eventId:this.events[landing.index].id,
        midi:note.midi,noteIds:this.records[landing.index].slots[0].noteIds,complete:false};
    }
    if(!continuation)return null;
    this.pitchAttacks.delete(note.channel);this.spikeCandidates.delete(note.channel);this.singlePrecursors.delete(note.channel);
    if(this.hex)for(const [key,value] of this.held)if(value.channel===note.channel)this.held.delete(key);
    return this.lastFeedback=continuation;
  }
  ignoreOrnament(event,note) {
    this.pitchAttacks.delete(note.channel);
    this.spikeCandidates.delete(note.channel);
    this.singlePrecursors.delete(note.channel);
    if(this.hex)for(const [key,value] of this.held)if(value.channel===note.channel)this.held.delete(key);
    return this.lastFeedback={type:'ignored-ornament',eventId:event.id,midi:note.midi,complete:false};
  }
  prepareAttack(index,at){return this.expire(index,at,true);}
  creditAttack(record,slot,input,credit,at){
    Object.assign(slot,credit,{attackInput:{...input,at},missed:false});
    delete slot.originAt;delete slot.heldRefresh;
    this.bendGestures.remember(record,slot,slot.attackInput,this.events[this.records.indexOf(record)]);
  }
  assignAttack(record,note,at,credit,correcting=false) {
    const moves=attackAssignment(record.slots,note,{allow:this.allowWrittenBendRanges,hex:this.hex,correcting});
    if(!moves)return null;
    const slot=moves.at(-1).slot;
    if(slot.bendRange){
      const event=this.events[this.records.indexOf(record)],source=event.notes.find(n=>slot.noteIds.includes(n.id));
      const isolated=record.slots.length===1 && event.notes.length===1 && !event.mixedTracks && !event.mutedStrings?.length &&
        this.bendGestures.isOnlyVoice(note);
      if(this.bends.start(record,slot,source,note,credit,at,isolated,correcting)){
        return {type:'bend-start',eventId:record.eventId,midi:note.midi,channel:note.channel,
          writtenBendRange:true,bendResult:'pending',noteIds:slot.noteIds,complete:false};
      }
    }
    for(const move of moves)this.creditAttack(record,move.slot,move.input,move.credit??credit,move.credit?.hitAt??at);
    return moves.at(-1).slot;
  }
  trackBend(note,at,scoreMs) {
    if(!Number.isInteger(note.bendValue) || note.bendValue < -8192 || note.bendValue>8191)return null;
    // A deliberate bend is never an onset correction for the next pick.
    if(this.hex)this.pitch.bend({...note,at},0);
    if(note.bendValue!==0){
      if(this.hex){this.releases.delete(note.channel);this.singlePrecursors.delete(note.channel);}
      if(this.hex || scoreMs!=null)for(const [key,value] of this.held)if(value.channel===note.channel)this.held.delete(key);
    }
    const g=this.bends.sample(note,at,scoreMs);
    if(!g)return null;
    const {record,slot,input,credit}=g;
    if(slot.hit || slot.missed || record.finalized || record.skipped)return null;
    this.creditAttack(record,slot,input,credit,g.at);
    if(credit.hit.scoreMs!=null)record.firstHitMs??=credit.hit.scoreMs;
    // A very slow Wait bend can outlast the written duration. Protect the
    // next target against a converter immediately re-keying the destination.
    const tail=this.bendGestures.notes.get(this.bendGestures.key(input));
    if(tail)tail.expiresAt=Math.max(tail.expiresAt,at+PITCH_SETTLE_MS);
    return this.lastFeedback={type:'bend-complete',eventId:record.eventId,channel:note.channel,
      midi:slot.midi,noteIds:slot.noteIds,writtenBendRange:true,bendResult:'reached',complete:true,freshAttack:false,
      deltaMs:credit.hit.deltaMs,pitch:{rawMidi:g.raw,soundingMidi:g.pitch,range:g.range,bendValue:note.bendValue}};
  }
  removeWrong(record,wrong) {
    record.wrongNotes.splice(record.wrongNotes.indexOf(wrong),1);
    if(!wrong.pending)record.wrong--;
    this.pendingErrors.delete(wrong);this.activeBriefErrors.delete(wrong);
    this.liveWrong.delete(wrong.channel+':'+wrong.midi);
  }
  // A short release and a held pitch correction are independent decisions.
  // Only the former can erase a note merely because it ended quickly.
  recordWrong(record,entry,note) {
    const raw=note.rawMidi??note.midi;
    if(entry.wrongPitch && this.pitchSettlingMs && this.pitch.range && Number.isFinite(entry.at) &&
        Number.isInteger(note.channel) && note.channel>=1 && note.channel<=16 &&
        this.bendGestures.isOnlyVoice(note) && record.slots.some(s=>neighboringPitch(s,raw)))
      entry.settling=true;
    record.wrongNotes.push(entry);
    if(this.ignoreBriefErrors || entry.settling){
      entry.pending=true;this.pendingErrors.set(entry,record);
      if(this.ignoreBriefErrors)this.activeBriefErrors.set(entry,record);
    }else{
      record.wrong++;
      if(entry.wrongPitch)this.liveWrong.set(entry.channel+':'+entry.midi,{...entry});
    }
  }
  errorDelay(entry) {
    return Math.max(entry.settling?this.pitchSettlingMs:0,this.ignoreBriefErrors?this.minErrorMs:0);
  }
  endPitchAttack(channel,at) {
    const entry=this.pitchAttacks.get(channel)?.entry;
    this.pitchAttacks.delete(channel);
    if(!entry?.settling)return false;
    delete entry.settling;
    if(!this.pendingErrors.has(entry) || this.ignoreBriefErrors && (!Number.isFinite(at) || at-entry.at<this.minErrorMs))return false;
    this.confirmWrong(entry,this.pendingErrors.get(entry),at??entry.at);
    return true;
  }
  confirmWrong(entry,record,at) {
    this.pendingErrors.delete(entry);delete entry.pending;delete entry.settling;record.wrong++;
    if(entry.wrongPitch && this.held.has(entry.channel+':'+entry.midi))this.liveWrong.set(entry.channel+':'+entry.midi,{...entry});
    if(this.lastFeedback?.type==='pending-off-target' && this.lastFeedback.eventId===entry.eventId &&
        this.lastFeedback.channel===entry.channel && this.lastFeedback.at===entry.at)this.lastFeedback={...entry};
    if(this.ignoreBriefErrors)(record.briefErrorDecisions??=[]).push({type:'counted-off-target',midi:entry.midi,rawMidi:entry.rawMidi,channel:entry.channel,attackAt:entry.at,at,minimumMs:this.minErrorMs});
  }
  flushPendingErrors(at) {
    let changed=false;
    if(!Number.isFinite(at))return false;
    for(const [entry,record] of this.pendingErrors) {
      if(entry.settling && at-entry.at<=this.pitchSettlingMs)continue;
      delete entry.settling;
      if(at-entry.at<this.errorDelay(entry))continue;
      this.confirmWrong(entry,record,at);changed=true;
    }
    return changed;
  }
  grade(index,note,at,correcting=false,release=null) {
    const record=this.records[index];if(!record || record.skipped) return null;
    const event=this.events[index],key=this.hex?`${note.channel}:${note.midi}`:String(note.midi);
    if (!correcting && !event.isPercussive && !matchesRecord(record,note,this.allowWrittenBendRanges)) {
      const ornament=waitOrnament(this.events,this.records,index,note.midi,at,this.fromTick??0,this.chordWindowMs);
      if (ornament) return this.ignoreOrnament(ornament,note);
    }
    // Hex channels describe monophonic strings. A changed pitch invalidates the
    // old held evidence even if the source omitted its release.
    if(this.hex)for(const [heldKey,value] of this.held)if(value.channel===note.channel)this.held.delete(heldKey);
    this.held.set(`${note.channel}:${note.midi}`,{...note,at});
    // Collect may finish on the low strings of a fresh strum after earlier partial
    // hits. Its remaining old chord tones belong to that strum, not the next gate.
    // Pitched tails use repeated identities to recognize a new gesture. X tails
    // can change pitch repeatedly on one string, so retain the whole burst until
    // a quiet gap or a fresh attack on its starting identity. Singles have no guard.
    if(!correcting) {
      // A written X accepts any pitch. A retrigger or an extra string at the end
      // of the preceding chord can therefore spend the X on the very same stroke.
      // Measure from chord completion, even if Collect started much earlier.
      if(event.isPercussive && this.tail?.index===index-1 && !this.tail.percussive) {
        if(chordTailBeforeRake(this.tail,note,at,release,this.hex))
          return {type:'ignored-strum-tail',eventId:this.records[index-1].eventId,midi:note.midi,complete:false};
        this.tail=null;
      }
      if(this.tail && this.tail.index===index-1 && at>=this.tail.at && at-this.tail.at<=this.tail.window) {
        const tail=this.tail,identity=this.hex?String(note.channel):String(note.midi);
        if(tail.percussive) {
          const gap=TimingDefaults.chordGroupingMs;
          const fresh=at-tail.lastAt>=gap || (identity===tail.firstIdentity && at-tail.at>=gap);
          if(!fresh) {
            tail.lastAt=at;
            return {type:'ignored-strum-tail',eventId:this.records[index-1].eventId,midi:note.midi,complete:false};
          }
          this.tail=null;
        } else {
          if(!tail.seen.has(identity) && tail.pitches.has(note.midi)) {
            tail.seen.add(identity);
            if(['two','three'].includes(this.heldNoteTolerance))refreshHeldEvidence(this.records[index-1],note,at,this.hex);
            return {type:'ignored-strum-tail',eventId:this.records[index-1].eventId,midi:note.midi,complete:false};
          }
          if(tail.seen.has(identity))this.tail=null;
        }
      } else this.tail=null;
    }
    if(ignoresMutedString(event,note,this.hex,this.extraStringTolerance))return {type:'ignored-muted-string',eventId:event.id,midi:note.midi,complete:false};
    const identity=this.hex?String(note.channel):String(note.midi);
    const window=Math.min(200,this.chordWindowMs);
    if(!correcting) {
      this.discardReleasedRake(index,at,window);
      // A later real stroke can start on the very same pitch. Give that
      // stroke its own window if the only collected notes were retriggers.
      if(!note.rapidRepeat && record.slots.some(s=>s.hit && s.midi===note.midi && s.attackInput?.rapidRepeat &&
          (!this.hex || s.channel===note.channel)) &&
          record.slots.every(s=>!s.hit || (s.attackInput?.rapidRepeat && !s.heldRefresh))){
        this.clearAttemptHits(record);
        record.attemptStartAt=null;record.burst=null;
      }
      if(!record.burst || at-record.burst.at>window || record.burst.keys.has(key))record.burst={at,keys:new Set(),seen:new Set(),wrong:false};
      // A range-filtered onset may be confirmed just after another string.
      record.burst.at=Math.min(record.burst.at,at);
      record.burst.lastAt=Math.max(record.burst.lastAt??at,at);
      record.burst.keys.add(key);record.burst.seen.add(identity);
    }
    const expiredAttempt=this.expire(index,at) || note._expiredAttempt===true;
    const slot=event.isPercussive?record.slots.find(s=>!s.hit):this.assignAttack(record,note,at,
      {hit:true,channel:note.channel,hitAt:at,evidence:'attack'},correcting);
    if(slot?.type==='bend-start')return this.lastFeedback=slot;
    if(!slot) {
      const wrongPitch=!matchesRecord(record,note,this.allowWrittenBendRanges);
      // Replaying a collected tone cannot fill another Hex unison slot and does
      // not add a penalty while the learner supplies the missing chord tones.
      if(!wrongPitch){
        if(['two','three'].includes(this.heldNoteTolerance))refreshHeldEvidence(record,note,at,this.hex);
        const matched=record.slots.filter(s=>acceptsSlot(s,note,this.allowWrittenBendRanges));
        return {type:'ignored-collected-tone',eventId:record.eventId,midi:note.midi,noteIds:matched.flatMap(s=>s.noteIds),
          writtenBendRange:matched.some(s=>Boolean(s.bendRange)),complete:false};
      }
      record.burst.wrong=true;
      const feedback={type:'wrong',eventId:record.eventId,midi:note.midi,channel:note.channel,
        rawMidi:note.rawMidi,stringHint:note.stringHint??null,at,wrongPitch,complete:false};
      if(wrongPitch) {
        if(!this.hex)feedback.inferredNoteIds=inferPolyExpectedNoteIds(record.slots);
        this.recordWrong(record,{...feedback},note);
      }
      return this.lastFeedback=feedback;
    }
    if(event.isPercussive){slot.hit=true;slot.channel=note.channel;slot.hitAt=at;slot.evidence='attack';delete slot.originAt;delete slot.heldRefresh;}
    record.attemptStartAt=Math.min(record.attemptStartAt??at,at);
    const complete=record.slots.every(s=>s.hit);
    if(complete && (record.slots.length>1 || event.isPercussive))this.tail={index,at:record.burst.at,window,
      lastAt:record.burst.lastAt,firstIdentity:record.burst.seen.values().next().value,
      seen:new Set(record.burst.seen),pitches:new Set(record.slots.map(s=>s.midi)),percussive:event.isPercussive};
    return this.lastFeedback={type:'correct',eventId:record.eventId,midi:note.midi,noteIds:slot.noteIds,
      ...(slot.bendRange?{writtenBendRange:true,acceptedPitch:note.soundingMidi??note.midi,
        ...(record.bendResult?{bendResult:record.bendResult}:{})}:{}),expiredAttempt,complete};
  }
  settlePartialAfterRake(index) {
    const event=this.events[index],record=this.records[index],burst=record?.burst;
    if(!burst || record.partial || record.skipped || record.wrongNotes.length || event.practiceBreakBefore ||
        !this.events[index-1]?.isPercussive || !this.records[index-1].slots.every(s=>s.hit) ||
        record.slots.length<4 || new Set(record.slots.map(s=>s.midi)).size!==record.slots.length)return null;
    const hits=record.slots.filter(s=>s.hit);
    if(hits.length!==record.slots.length-1 || !hits.every(s=>burst.keys.has(this.hex?`${s.channel}:${s.midi}`:String(s.midi))))return null;
    const missing=record.slots.find(s=>!s.hit);
    return this.finishPartial(record,missing,'partial-after-rake');
  }
  finishPartial(record,missing,type) {
    missing.missed=true;record.partial=true;record.partialOutcome=type;this.tail=null;
    return this.lastFeedback={type,eventId:record.eventId,confirmed:record.slots.length-1,unconfirmedMidi:missing.midi,complete:true};
  }
  settle(index,at,beforeInput=false) {
    const record=this.records[index],burst=record?.burst;
    if(!burst || record.attemptStartAt===null || record.partial || !Number.isFinite(at))return null;
    const together=this.chordMode==='together';
    const window=together?this.chordWindowMs:Math.min(200,this.chordWindowMs);
    const readyAt=chordSettleAt(burst,window,together);
    // The deadline belongs to this stroke. A late browser tick can still judge
    // it, and a MIDI message exactly on the boundary gets to finish it first.
    if(at<readyAt || (beforeInput && at===readyAt) || (together && readyAt>record.attemptStartAt+window))return null;
    if(this.partialAfterRake){
      const partial=this.settlePartialAfterRake(index);
      if(partial)return partial;
    }
    const supported=supportedHeldTone(this.events,this.records,this.held,index,at,this);
    if(!supported)return null;
    const noteIds=[];
    for(const {slot,source,releasedAt} of supported.supports){
      slot.hit=true;slot.channel=source.channel;slot.evidence='held';slot.originAt=source.originAt??source.hitAt;delete slot.heldRefresh;
      if(releasedAt!==undefined)slot.releasedAt=releasedAt;
      noteIds.push(...slot.noteIds);
    }
    if(supported.missing)return this.finishPartial(record,supported.missing,'partial-before-rake');
    const {slot}=supported.supports[0];
    // All fresh tones have already arrived; none of them is carried to the next
    // target. Held support is recorded separately from a received MIDI attack.
    this.tail=null;
    return this.lastFeedback={type:'supported-held-tone',eventId:record.eventId,midi:slot.midi,
      channel:slot.channel,noteIds,at,complete:true};
  }
  noteOff(note,index) {
    const incomplete=this.bends.end(note.channel,note.rawMidi??note.midi);
    if(this.legato && this.legato.channel===note.channel && this.legato.rawMidi===(note.rawMidi??note.midi))this.legato=null;
    this.bendGestures.release(note);
    let briefChanged=false;
    for(const [entry,record] of this.activeBriefErrors)if(entry.channel===note.channel && (entry.rawMidi??entry.midi)===note.midi && Number.isFinite(note.at) && note.at>=entry.at && note.at-entry.at<this.minErrorMs) {
      this.removeWrong(record,entry);
      if(record.burst)record.burst.wrong=record.wrongNotes.some(n=>n.at>=record.burst.at);
      const decision={type:'ignored-brief-off-target',midi:entry.midi,rawMidi:entry.rawMidi,channel:entry.channel,attackAt:entry.at,at:note.at,durationMs:note.at-entry.at,minimumMs:this.minErrorMs};
      (record.briefErrorDecisions??=[]).push(decision);
      this.lastFeedback={...decision,eventId:entry.eventId,complete:false};briefChanged=true;
    }
    briefChanged=this.flushPendingErrors(note.at)||briefChanged;
    for(const [entry] of this.activeBriefErrors)if(entry.channel===note.channel && (entry.rawMidi??entry.midi)===note.midi)this.activeBriefErrors.delete(entry);
    const precursor=this.singlePrecursors.get(note.channel);
    if(precursor?.rawMidi===note.midi && precursor.releasedAt===undefined)precursor.releasedAt=note.at;
    const candidate=this.spikeCandidates.get(note.channel);
    if(candidate?.rawMidi===note.midi && candidate.releasedAt===undefined)candidate.releasedAt=note.at;
    this.pitch.noteOff(note);
    if(this.pitchAttacks.get(note.channel)?.note.midi===note.midi)briefChanged=this.endPitchAttack(note.channel,note.at)||briefChanged;
    for(const [key,value] of this.held)if(value.channel===note.channel && (value.rawMidi??value.midi)===note.midi){
      const record=this.records[index],burst=record?.burst;
      if(note.at>=value.at && note.at-value.at<=RETRIGGER_MS)
        this.releases.set(this.releaseKey(note),{midi:value.midi,rawMidi:note.midi,start:value.at,end:note.at});
      if(this.chordMode==='collect' && burst && note.at>=value.at && note.at-value.at<=SHORT_RAKE_NOTE_MS &&
          this.events[index+1]?.isPercussive && !this.events[index+1].practiceBreakBefore &&
          !this.events[index].practiceBreakBefore && record.slots.length>=2){
        const slot=record.slots.find(s=>s.hit && s.channel===value.channel && s.hitAt===value.at && s.attackInput?.midi===value.midi);
        if(slot)(burst.shortReleases??=new Map()).set(slot.attackInput,note.at);
      }
      if(this.ringingBeforeRake && this.hex && burst && value.at<burst.at &&
          note.at>=burst.at && note.at-burst.at<=HEX_RELEASE_OVERLAP_MS)burst.releasedTone={...value,releasedAt:note.at};
      this.held.delete(key);
    }
    let changed=briefChanged || Boolean(incomplete);
    for(const [key,value] of this.liveWrong)if(value.channel===note.channel && (value.rawMidi??value.midi)===note.midi){this.liveWrong.delete(key);changed=true;}
    return changed;
  }
  pitchBend(note,at=note.at??0,currentIndex=null,allowCorrection=true) {
    const bend=this.bends.active.get(note.channel);
    if(bend && (!bend.pending || allowCorrection && bend.record===this.records[currentIndex]))
      return this.trackBend(note,at);
    const correction=this.updatePitch(note,at,currentIndex,allowCorrection);
    if(correction || !allowCorrection || this.legato?.index!==currentIndex)return correction;
    const pitch=legatoArrival(this.legato,note,at,this.pitch.range);
    return pitch?this.creditLegato(pitch,at):null;
  }
  creditLegato(pitch,at,hit=true) {
    const {index,channel,kind}=this.legato;
    const record=this.records[index],slot=record.slots[0];
    if(record.skipped || record.finalized || record.slots.length!==1 || slot.hit || slot.missed ||
        slot.midi!==pitch.midi)return null;
    Object.assign(slot,{hit,hitAt:at,channel,evidence:'legato',legatoKind:kind});
    this.landing={index,at,channel,midi:pitch.midi};
    this.legato=nextConnection(this.events,index,{...pitch,channel},at);
    return this.lastFeedback={type:'legato',eventId:record.eventId,channel,midi:pitch.midi,
      pitch,noteIds:slot.noteIds,continuation:kind,freshAttack:false,complete:true};
  }
  updatePitch(note,at,currentIndex,allowCorrection) {
    if(!Number.isInteger(note.bendValue) || note.bendValue < -8192 || note.bendValue > 8191)return null;
    if(this.hex && note.bendValue!==0){
      this.releases.delete(note.channel);this.singlePrecursors.delete(note.channel);
    }
    // Continuous bends do not create attacks. Only reconcile a wrong onset
    // during its short initial pitch-settling interval, on its original target.
    const attack=this.pitchAttacks.get(note.channel),old=attack?.feedback;
    const record=attack && this.records[attack.index];
    const elapsed=attack?at-attack.at:Infinity;
    const eligible=attack && allowCorrection && this.pitch.range && this.pitchSettlingMs &&
      elapsed>=0 && elapsed<=this.pitchSettlingMs && record.retries===attack.retries;
    // Poly wheel messages affect the whole channel. Only an isolated onset
    // can settle. Never carry a wheel offset onto a subsequent Poly attack.
    const rawMidi=attack?.note.midi;
    const soundingMidi=attack && rawMidi+note.bendValue*this.pitch.range/8192;
    const adjacent=eligible && attack.neighbor && currentIndex===attack.index &&
      record.slots.some(s=>neighboringPitch(s,rawMidi) && Math.abs(s.midi-soundingMidi)<=0.1);
    // Preserve the original, short Hex interpretation for wider tracking
    // corrections. Extra time is only for a measured one-fret correction.
    const settleMs=adjacent?this.pitchSettlingMs:Math.min(PITCH_SETTLE_MS,this.pitchSettlingMs);
    const partial=eligible && attack.neighbor && Math.abs(Math.round(soundingMidi)-rawMidi)===1 &&
      Math.abs(Math.round(soundingMidi)-soundingMidi)>0.1;
    if(this.hex)this.pitch.bend({...note,at},partial?0:settleMs);
    else if(!adjacent)return null;
    if(partial)return null;
    if(eligible && old?.type==='ignored-score-range' && currentIndex===attack.index && elapsed<=settleMs){
      const played=this.pitch.interpret(attack.note);
      if(record.slots.some(s=>!s.hit && s.string===played.stringHint &&
          s.midi===played.midi && acceptsSlot(s,played,this.allowWrittenBendRanges))){
        this.pitchAttacks.delete(note.channel);
        // Use ordinary attack grading so a corrected strum tail stays a tail.
        const result=this.grade(currentIndex,played,attack.at);
        if(result?.type!=='correct')return result;
        if(result.complete && this.tail)this.tail.lastAt=Math.max(this.tail.lastAt,at);
        const correction={rawMidi:played.rawMidi,fromMidi:old.midi,toMidi:played.midi,bendValue:played.bendValue,
          range:this.pitch.range,channel:note.channel,attackAt:attack.at,at,matched:true};
        (record.pitchCorrections??=[]).push(correction);
        return this.lastFeedback={...result,type:'pitch-corrected',correction};
      }
    }
    if(eligible && old?.type==='wrong' && old.wrongPitch && elapsed<=settleMs) {
      const played=this.hex?this.pitch.interpret(attack.note):{...attack.note,rawMidi,soundingMidi,
        midi:Math.round(soundingMidi),bendValue:note.bendValue,pitchBendRange:this.pitch.range};
      const wrong=attack.entry;
      if(record.wrongNotes.includes(wrong) && (played.midi!==wrong.midi || matchesRecord(record,played,this.allowWrittenBendRanges))) {
        const correction={rawMidi:played.rawMidi,fromMidi:wrong.midi,toMidi:played.midi,bendValue:played.bendValue,
          range:this.pitch.range,channel:note.channel,attackAt:attack.at,at,
          matched:matchesRecord(record,played,this.allowWrittenBendRanges)};
        if(correction.matched && record.finalized!==undefined &&
            !attackAssignment(record.slots,played,{allow:this.allowWrittenBendRanges,hex:this.hex,correcting:true}))return null;
        (record.pitchCorrections??=[]).push(correction);
        if(!correction.matched) {
          const live=this.liveWrong.delete(`${wrong.channel}:${wrong.midi}`);
          wrong.midi=played.midi;old.midi=played.midi;
          if(live)this.liveWrong.set(`${wrong.channel}:${wrong.midi}`,{...wrong});
          this.lastFeedback=wrong.pending?{...old,type:'pending-off-target',minimumMs:this.errorDelay(wrong)}:{...old};
          if(note.bendValue!==0)for(const [key,value] of this.held)if(value.channel===note.channel)this.held.delete(key);
          return {...old,type:'pitch-updated',correction,complete:false};
        }
        this.removeWrong(record,wrong);
        this.pitchAttacks.delete(note.channel);
        this.held.delete(note.channel+':'+rawMidi);
        if(record.burst)record.burst.wrong=record.wrongNotes.some(n=>n.at>=record.burst.at);
        const tail=this.tail,result=this.grade(attack.index,played,attack.at,true);
        if(result?.type==='bend-start')return result;
        if(attack.index!==currentIndex)this.tail=tail;
        else if(result?.complete && this.tail)this.tail.lastAt=Math.max(this.tail.lastAt,at);
        return this.lastFeedback={...result,type:'pitch-corrected',correction,
          complete:attack.index===currentIndex && Boolean(result.complete)};
      }
    }
    if(note.bendValue===0)return null;
    for(const [key,value] of this.held)if(value.channel===note.channel)this.held.delete(key);
    return null;
  }
  clearLiveWrong() { this.liveWrong.clear(); }
  heldFeedbackColor(record) {
    if (!record || record.skipped) return null;
    const held = [...this.held.values()];
    const sameInput = (a, b) => a.channel === b.channel && (a.rawMidi ?? a.midi) === (b.rawMidi ?? b.midi);
    if (record.wrongNotes.some(wrong => wrong.wrongPitch && !wrong.pending &&
        held.some(note => sameInput(note, wrong)))) return 'wrong';
    if (record.slots.some(slot => slot.hit && held.some(note => slot.attackInput ?
        sameInput(note, slot.attackInput) : note.channel === slot.channel &&
        (slot.midi === note.midi || slot.midi == null)))) return 'correct';
    return null;
  }
  feedbackHistory(pass=1) {
    return this.records.filter(r=>!r.skipped).map(record=>({eventId:record.eventId,pass,
      completed:record.partial===true || record.slots.every(s=>s.hit),
      allHit:record.slots.every(s=>s.hit),wrongCount:record.wrong,
      outcome:record.partial?record.partialOutcome:record.slots.every(s=>s.hit)?(record.wrongNotes.some(n=>!n.pending)?'completed-with-errors':'completed-clean'):'pending',
      ...(record.partial?{confirmed:record.slots.length-1,unconfirmedMidi:record.slots.find(s=>s.missed).midi}:{}),
      supportedHeldNotes:record.slots.filter(s=>s.evidence==='held').map(s=>({midi:s.midi,channel:s.channel,noteIds:[...s.noteIds],evidence:'held',freshAttack:false,
        ...(s.releasedAt===undefined?{}:{releasedAt:s.releasedAt})})),
      ...(record.slots[0]?.legatoKind?{legato:record.slots[0].legatoKind}:{}),
      ...(record.bendResult?{bendResult:record.bendResult}:{}),
      pitchCorrections:(record.pitchCorrections??[]).map(c=>({...c})),
      trackingSpikes:(record.trackingSpikes??[]).map(c=>({...c})),
      briefErrorDecisions:(record.briefErrorDecisions??[]).map(d=>({...d})),
      pendingErrorCount:record.wrongNotes.filter(n=>n.pending).length,
      wrongNotes:record.wrongNotes.filter(n=>!n.pending).map(note=>({...note})),retries:record.retries}));
  }
  stats() {
    const records=this.records.filter(r=>!r.skipped);const slots=records.flatMap(r=>r.slots);
    const correct=slots.filter(s=>s.hit).length;const wrong=records.reduce((n,r)=>n+r.wrong,0);
    const retries=records.reduce((n,r)=>n+r.retries,0);
    const missed=records.filter(r=>r.partial).length;
    return {correct,wrong,retries,missed,pending:slots.length-correct-missed,total:slots.length,
      supportedHeld:slots.filter(s=>s.evidence==='held').length,accuracy:correct+wrong+missed?Math.round(100*correct/(correct+wrong+missed)):null};
  }
}
