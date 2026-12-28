// Timed attack matching, sharing input-tolerance rules with the untimed session.
import {TimingDefaults,realtimeHitWindow,realtimeWindowExpired} from './practice-timing.js';
import {inferPolyExpectedNoteIds} from './poly-feedback.js';
import {attackSlots,ignoresMutedString} from './attack-rules.js';
import {WaitSession} from './wait-session.js';
import {rememberExtra,ringingRepeat} from './ringing-repeat.js';
import {identicalChord,plainChord,supportedHeldTone,MUTE_SEPARATION_MS,STRUM_SPAN_MS,RETRIGGER_MS} from './wait-chord-gesture.js';
import {HEX_SPIKE_LIMITS,chordRetriggerCandidate,confirmedChordRetrigger} from './hex-tracking-spikes.js';
import {bassDuplicate,observeBassOnset,releaseBassOnset,refreshInterruptedBass,ringingBassRetrigger,confirmBassAttack} from './hex-bass-onset.js';
import {matchesRecord,attackAssignment} from './bend-matching.js';
import {realtimeOrnament} from './ornament-rules.js';
import {legatoArrival} from './legato.js';
import {APPROACH_MS,slideTarget} from './slide-practice.js';
import {deferOverlap,resolveOverlap} from './poly-overlap.js';
import {checkPolyExtras} from './poly-chord-extras.js';

// Real milliseconds between attacks, independent of playback speed.
// An X can take any pitch. Be more restrictive than the 120 ms grace
// for a matching written pitch when the preceding chord is still open.
const EARLY_MUTE_MS=60;
// At finalization only, let an in-time repeat use the last 55–60 ms of
// its own beat. Never extend the attack window or hold up the next beat.
const HELD_EDGE_MS=5;
const POLY_DRIFT_SEMITONES=0.25;

// One string from a compact X may release just AFTER the first, unwritten
// string of the next strum arrives. Remember it only for the very next
// attack. The unwritten string alone never starts or credits a chord.
function pendingRakeRelease(session,stroke,note,at){
  const next=session.records[stroke.index+1];
  if(!session.groupChordStrums || !stroke.multiString || stroke.separated ||
      stroke.pending.size!==1 || session.held.size!==2 ||
      stroke.lastAt-stroke.record.slots[0].hitAt>STRUM_SPAN_MS || at-stroke.lastAt<MUTE_SEPARATION_MS ||
      !next || next.slots.length<4 || !plainChord(next.event) || next.event.practiceBreakBefore ||
      next.timeMs-session.inputClock.scoreMs>EARLY_MUTE_MS*session.inputClock.speed ||
      !ignoresMutedString(next.event,note,session.hex,session.extraStringTolerance))return null;
  const [key]=stroke.pending,old=session.held.get(key);
  if(!old || old.rawMidi!==old.midi || old.channel===note.channel ||
      !next.slots.some(s=>s.string===old.stringHint && s.midi===old.midi))return null;
  return {key,string:old.stringHint,lead:note.channel+':'+note.midi,at};
}

function reattackedAfterRake(session,stroke,note){
  const tail=stroke.tail;
  return tail && note.type!=='pitch-bend' && note.rawMidi===note.midi &&
    note.channel+':'+note.midi===tail.key && note.stringHint===tail.string &&
    tail.releasedAt>=tail.at && note.at>=tail.releasedAt && note.at-tail.at<=RETRIGGER_MS &&
    stroke.pending.size===1 && stroke.pending.has(tail.lead) && session.held.size===1 &&
    session.held.get(tail.lead)?.at===tail.at;
}

export class RealtimeSession extends WaitSession {
  constructor(events,options={}) {
    super(events,options);
    this.options=options;this.timing={...TimingDefaults,...options.timing};this.latencyMs=options.latencyMs??0;
    this.reset(0);
  }
  reset(scoreMs=0,speed=1) {
    // Reinitialize tolerance evidence without retaining held notes across attempts.
    const clean=new WaitSession(this.events,this.options);
    this.bends=clean.bends;
    this.overlap=null;
    this.slides=clean.slides;
    this.deferredBends=new Set();
    for(const key of ['held','releases','extraKeys','pitch','pitchAttacks','spikeCandidates','singlePrecursors','pendingErrors','activeBriefErrors','bendGestures'])this[key]=clean[key];
    this.records=this.events.map((event,index)=>({index,eventId:event.id,event,timeMs:event.startTimeMs,slots:attackSlots(event,this.hex,null),
      firstHitMs:null,wrong:0,wrongNotes:[],retries:0,burst:null,finalized:false,
      skipped:realtimeWindowExpired(this.window(index,speed),scoreMs)}));
    this.mutedStroke=null;this.lastAttack=null;this.pendingRetrigger=null;this.bassOnset=null;
    this.retriggerKeys=clean.retriggerKeys;
    this.legato=null;this.landing=null;
    this.fromMs=scoreMs;
    this.ornaments=this.records.filter(r=>r.event.optionalAttacks?.length || r.event.gracePitches || r.event.notes.some(n=>n.trillMidi!=null));
    this.recordsById=new Map(this.records.map(record=>[record.eventId,record]));
    this.orphanWrong=[];this.orphanRecord={wrong:0,wrongNotes:this.orphanWrong};this.liveWrong=new Map();this.lastFeedback=null;this.started=false;this.completed=false;
    this.anchor=null;this.finalizeIndex=0;this.lastClock=null;this.clockAt=0;this.finishRequested=false;this.pauseOffset=0;this.pausedAt=null;
  }
  get wrongNotes(){return [...this.orphanWrong.filter(n=>!n.pending),...this.records.flatMap(r=>r.wrongNotes.filter(n=>!n.pending))];}
  anchorPosition(scoreMs,at,speed=1){this.anchor={scoreMs,at,speed};}
  scoreTime(at){return this.anchor?this.anchor.scoreMs+(at-this.anchor.at)*this.anchor.speed:null;}
  setRunning(running,at){
    if(!running && this.pausedAt===null){this.pausedAt=at;this.pauseEvidence();}
    if(running && this.pausedAt!==null){this.pauseOffset+=Math.max(0,at-this.pausedAt);this.pausedAt=null;}
  }
  eventTime(at){return (this.pausedAt??at)-this.pauseOffset;}
  prepareAttack(){return false;}
  window(index,speed){
    const event=this.events[index],window=realtimeHitWindow(event,this.events[index+1],speed,this.timing);
    // Omitting a long on-beat grace group must still permit its principal
    // at the written onset, before the delayed native playback attack.
    if(Number.isFinite(event.graceStartTimeMs))window.start=Math.min(window.start,event.graceStartTimeMs);
    if(Number.isFinite(event.practiceSectionStartMs))window.start=Math.max(window.start,event.practiceSectionStartMs-Math.max(0,this.latencyMs)*speed);
    if(Number.isFinite(event.practiceSectionEndMs)){window.end=Math.min(window.end,event.practiceSectionEndMs);window.exclusive=true;}
    return window;
  }
  pauseEvidence(){this.mutedStroke=null;this.lastAttack=null;this.pendingRetrigger=null;this.bassOnset=null;this.clearInputEvidence();}
  breakEvidence(){
    this.pauseEvidence();this.tail=null;this.clearLiveWrong();
    for(const record of this.records)record.burst=null;
  }
  checkHeld(r,window,scoreMs,speed,at){
    if(!r.burst || r.skipped || r.finalized || scoreMs<window.start)return false;
    let chordWindowMs=this.timing.chordGroupingMs;
    if(realtimeWindowExpired(window,scoreMs)){
      if(!this.groupChordStrums || !Number.isFinite(r.burst.scoreMs) ||
          scoreMs>window.end+TimingDefaults.chordGroupingMs*speed)return false;
      if(realtimeWindowExpired(window,r.burst.scoreMs+chordWindowMs*speed)){
        const remaining=(window.end-r.burst.scoreMs)/speed;
        if(remaining<=0 || remaining<chordWindowMs-HELD_EDGE_MS || r.slots.length<4 ||
            !plainChord(r.event) || !plainChord(this.events[r.index-1]))return false;
        chordWindowMs=remaining;
      }
    }
    const support=supportedHeldTone(this.events,this.records,this.held,r.index,at,{hex:this.hex,
      groupChordStrums:this.groupChordStrums,heldNoteTolerance:this.heldNoteTolerance,realtime:true,chordWindowMs});
    if(!support)return false;
    const noteIds=[];
    for(const {slot,source} of support.supports){
      slot.hit={at,channel:source.channel};slot.channel=source.channel;slot.evidence='held';
      slot.originAt=source.originAt??source.hitAt;noteIds.push(...slot.noteIds);
    }
    if(r.polyCandidates)checkPolyExtras(this,r,at);
    this.lastFeedback={type:'supported-held-tone',eventId:r.eventId,noteIds,complete:r.slots.every(s=>s.hit)};
    return true;
  }
  advance(scoreMs,speed=1,at=null) {
    if(!this.started || this.completed)return;
    if(Number.isFinite(at))this.clockAt=at;
    else if(Number.isFinite(scoreMs)&&this.lastClock)this.clockAt=this.lastClock.at+(scoreMs-this.lastClock.scoreMs)/speed;
    // Do not finalize the landing while its original, in-time attack awaits
    // the predecessor's Note Off. A silent overlap expires on this clock too.
    let resolved;
    if(this.overlap){
      const now=this.clockAt;
      resolved=resolveOverlap(this,now,null,scoreMs===Infinity);
      if(this.overlap)return false;
      this.clockAt=now;
    }
    // Report changes to the display history without skipping any timing work.
    const pending=this.slides.pending;
    const closed=pending && realtimeWindowExpired(this.window(pending.index,speed),scoreMs);
    const slide=this.resolveSlide(this.clockAt,scoreMs===Infinity || (closed && !pending.arrival));
    let historyChanged=this.flushPendingErrors(this.clockAt) || Boolean(slide || resolved);
    this.bends.expire(scoreMs);
    for(const record of this.deferredBends)if(!this.bends.pending(record)){
      this.deferredBends.delete(record);this.finalizeRecord(record);historyChanged=true;
    }
    for(let i=this.finalizeIndex;i<this.records.length;i++){
      const r=this.records[i];
      if(r.skipped || r.finalized)continue;
      const window=this.window(i,speed);
      // Events are in onset order. Future windows cannot settle held evidence;
      // avoid revisiting the rest of a long score on every audio-clock update.
      if(scoreMs<window.start)break;
      if(this.checkHeld(r,window,scoreMs,speed,this.clockAt))historyChanged=true;
    }
    while(this.finalizeIndex<this.records.length){
      const r=this.records[this.finalizeIndex];if(!realtimeWindowExpired(this.window(this.finalizeIndex,speed),scoreMs))break;
      // The attack was in time. Keep the window closed to fresh attacks
      // while its pitch settles, without flashing a missed note.
      if(r.wrongNotes.some(n=>n.settling) || this.slides.pending?.record===r)break;
      // A bend can continue across a tie after the attack window closes.
      // Keep judging the following notes on their own clock.
      if(this.bends.pending(r))this.deferredBends.add(r);
      else {
        // Give real chord attacks the entire window before considering
        // a strum reported only on unwritten strings.
        if(r.strumExtras && !r.finalized)ringingRepeat(this,r.index,this.clockAt,speed);
        this.finalizeRecord(r);
      }
      this.finalizeIndex++;
      historyChanged=true;
    }
    if(this.finishRequested&&!this.pendingErrors.size)this.completed=true;
    return historyChanged;
  }
  finalizeRecord(r){
    if(!r.skipped){
      const missing=r.slots.filter(s=>!s.hit&&!s.missed);
      missing.forEach(s=>s.missed=true);
      if(missing.length)this.lastFeedback={type:'missed',eventId:r.eventId,pitches:missing.map(s=>s.midi),isPercussive:r.event.isPercussive};
    }
    r.finalized=true;
  }
  selectTarget(note,correctedMs,speed,receivedMs=correctedMs){
    // Only the immediate next onset may use early grace. Usually a pending
    // current pitch has priority, unless a distinct repeated strum has begun.
    const inSection=r=>(!Number.isFinite(r.event.practiceSectionStartMs)||receivedMs>=r.event.practiceSectionStartMs) &&
      (!Number.isFinite(r.event.practiceSectionEndMs)||receivedMs<r.event.practiceSectionEndMs);
    const next=this.records.find(r=>!r.skipped&&!r.finalized&&inSection(r)&&r.timeMs>correctedMs);
    const nearby=this.records.filter((r,index)=>{
      const window=this.window(index,speed);
      return !r.skipped&&!r.finalized&&inSection(r)&&(r.timeMs<=correctedMs || r===next) &&
        correctedMs>=window.start&&!realtimeWindowExpired(window,correctedMs);
    }).sort((a,b)=>a.timeMs-b.timeMs);
    const nearest=nearby[0];
    if(nearest?.event.isPercussive){
      // Keep a rake together. Once its strings have released and a separate
      // strum begins, grade the entire strum, including a wrong first note.
      const stroke=this.mutedStroke;
      if(stroke?.record===nearest && next && nearby[1]===next && next.slots.length>1 &&
          !next.event.practiceBreakBefore && this.records[stroke.index+1]===next &&
          (stroke.separated || (!stroke.pending.size && !this.held.size && note.at-stroke.lastAt>=MUTE_SEPARATION_MS) ||
           reattackedAfterRake(this,stroke,note))){
        stroke.separated=true;
        return next;
      }
      return nearest;
    }
    if(next && nearby[1]===next && !next.event.practiceBreakBefore && nearest.slots.length>1 &&
        next.index===nearest.index+1){
      const separate=this.lastAttack?.record===nearest && note.at-this.lastAttack.at>=MUTE_SEPARATION_MS;
      if(next.event.isPercussive){
        // The first attack owns the whole muted stroke, including strings
        // arriving on either side of its notated onset.
        if(this.mutedStroke?.record===next)return next;
        if(separate && next.timeMs-correctedMs<=EARLY_MUTE_MS*speed && nearest.slots.every(s=>s.hit) &&
            !nearest.wrongNotes.some(n=>n.pending) &&
            !nearest.slots.some(s=>s.evidence==='held' && s.midi===note.midi))return next;
      }else if(this.groupChordStrums && plainChord(nearest.event) && plainChord(next.event) &&
          identicalChord(nearest.slots,next.slots,this.hex)){
        // Stay inside the legal overlap. Never use a rolling gap that could
        // join a whole passage. A distinct stroke close to the next beat
        // belongs there even if the first string could repair the last beat.
        if(this.lastAttack?.record===next && note.at-this.lastAttack.start<=STRUM_SPAN_MS)return next;
        if(separate && next.timeMs-correctedMs<=60*speed && nearest.slots.some(s=>s.hit) &&
            nearest.burst && note.at-nearest.burst.at>120)return next;
        // A re-key inside this stroke must not pull the remaining strings
        // into the early window of the next identical chord. Charge the
        // duplicate here until a different string corroborates it.
        if(this.lastAttack?.record===nearest && nearest.burst && note.at-nearest.burst.at<=STRUM_SPAN_MS &&
            (nearest.slots.some(s=>s.evidence==='held' && s.midi===note.midi) ||
             this.hex && this.filterHexSpikes && (bassDuplicate(nearest,note,this.bassOnset) ||
               chordRetriggerCandidate(nearest,note,this.releases.get(note.channel),note.at,true))))return nearest;
      }else if(this.hex && (separate || this.lastAttack?.record===next) &&
          ignoresMutedString(nearest.event,note,true,this.extraStringTolerance) &&
          !ignoresMutedString(next.event,note,true,this.extraStringTolerance) &&
          next.slots.some(s=>!s.hit && s.midi===note.midi) &&
          attackAssignment(next.slots,note,{hex:true,allow:this.allowWrittenBendRanges})){
        // A newly required string can be absent from the previous voicing.
        return next;
      }
    }
    if(nearest && ignoresMutedString(nearest.event,note,this.hex,this.extraStringTolerance))return nearest;
    const candidates=nearby.filter(r=>!r.event.isPercussive&&!ignoresMutedString(r.event,note,this.hex,this.extraStringTolerance)&&
      attackAssignment(r.slots,note,{allow:this.allowWrittenBendRanges,hex:this.hex}));
    return candidates[0]??nearest;
  }
  canContinueConnection(index){
    // A new note can arrive before advance() has closed the previous window.
    const {scoreMs,speed}=this.inputClock;
    return super.canContinueConnection(index) && !realtimeWindowExpired(this.window(index,speed),scoreMs);
  }
  noteOn(note,scoreMs,speed=1){
    if(!this.started||this.completed||!Number.isFinite(scoreMs))return null;
    const correctedMs=scoreMs-this.latencyMs*speed,at=note.at??correctedMs/speed;
    if(this.overlap)resolveOverlap(this,at,null,true);
    // Incoming attacks get first chance before held-note settlement.
    this.clockAt=at;this.lastClock={scoreMs:correctedMs,at,speed};
    this.resolveSlide(at);
    this.flushPendingErrors(at);
    const clock=this.inputClock={scoreMs:correctedMs,speed};
    if(!this.hex){
      const deferred=deferOverlap(this,note,at,null,input=>{
        // A correction on another channel can update the session clock.
        this.inputClock=clock;
        return this.gradeTimedAttack(input,scoreMs,speed,at,correctedMs);
      });
      if(deferred)return deferred;
    }
    return this.gradeTimedAttack(note,scoreMs,speed,at,correctedMs);
  }
  gradeTimedAttack(note,scoreMs,speed,at,correctedMs){
    if(this.bassOnset && (at-this.bassOnset.at>HEX_SPIKE_LIMITS.durationMs ||
        this.bassOnset.record.finalized))this.bassOnset=null;
    const interrupted=this.retriggerKeys.get(note.channel);
    this.retriggerKeys.delete(note.channel);
    const preview=this.hex?this.pitch.noteOn({...note,at}):{...note,at};
    const continuation=this.consumeBendContinuation(preview,at);
    if(continuation){this.advance(correctedMs,speed,at);return continuation;}
    let record=this.selectTarget(preview,correctedMs,speed,scoreMs);
    if(this.bassOnset && this.bassOnset.record!==record)this.bassOnset=null;
    const last=this.lastAttack;
    const start=last && last.record===record && at-last.start<=STRUM_SPAN_MS?last.start:at;
    this.lastAttack={record,at,start};
    if (this.ornaments.length && !record?.event.isPercussive &&
        (!record || !attackAssignment(record.slots,preview,{allow:this.allowWrittenBendRanges,hex:this.hex}))) {
      const ornament=realtimeOrnament(this.ornaments,preview.midi,correctedMs,this.timing.earlyMs*speed,this.timing.lateMs*speed,this.fromMs);
      if (ornament) {
        const ignored=this.ignoreOrnament(ornament,preview);
        this.advance(correctedMs,speed,at);
        return ignored;
      }
    }
    // A slide can begin just before the early grace interval. Only a
    // different pitch can approach, and arrival still uses selectTarget.
    if(this.slides.enabled && (!record || !record.event.isPercussive && record.slots.every(s=>s.hit)) &&
        this.bendGestures.isOnlyVoice(preview)){
      const index=this.records.findIndex(r=>!r.skipped && !r.finalized && r.timeMs>correctedMs);
      const next=this.records[index],raw=preview.rawMidi??preview.midi;
      if(next && next.timeMs-correctedMs<=APPROACH_MS*speed && !next.slots[0]?.hit &&
          next.slots[0]?.midi!==raw && Math.abs(next.slots[0]?.midi-raw)<=this.pitch.range &&
          scoreMs>=(next.event.practiceSectionStartMs??-Infinity) && !next.event.practiceBreakBefore &&
          slideTarget(this.events,index))record=next;
    }
    if(!record){this.advance(correctedMs,speed,at);const wrong={type:'wrong',eventId:null,midi:note.midi,channel:note.channel,at,scoreMs:correctedMs,wrongPitch:false};if(this.ignoreBriefErrors){wrong.pending=true;this.pendingErrors.set(wrong,this.orphanRecord);this.activeBriefErrors.set(wrong,this.orphanRecord);}else this.orphanRecord.wrong++;
      this.orphanWrong.push(wrong);return this.lastFeedback={...wrong,type:wrong.pending?'pending-off-target':'wrong'};}
    const result=super.noteOn(record.index,{...note,at,_scoreMs:correctedMs,_speed:speed,_bendChecked:true},at,
      this.groupChordStrums && plainChord(record.event));
    // Keep release evidence only for a return that overlaps the brief
    // neighbor. A further attack or a pause cancels this check.
    if(interrupted?.release?.midi===preview.midi && result?.type==='correct' &&
        interrupted.record.index+1===record.index && correctedMs<record.timeMs &&
        this.heldNoteTolerance!=='off' && preview.stringHint>=5 && at-interrupted.release.start<=120)
      this.retriggerKeys.set(note.channel,interrupted);
    if(this.hex && this.groupChordStrums && this.filterHexSpikes && (this.bassOnset || preview.stringHint>=5))
      this.bassOnset=observeBassOnset(this,record,preview);
    this.advance(correctedMs,speed,at);
    if(!result)return result;
    const earlyAfterMute=this.mutedStroke?.separated && correctedMs<record.timeMs &&
      this.records[this.mutedStroke.index+1]===record;
    return {...result,deltaMs:(correctedMs-record.timeMs)/speed,...(earlyAfterMute?{earlyAfterMute:true}:{})};
  }
  grade(index,note,at,correcting=false,release=null){
    const r=this.records[index],event=r.event,{scoreMs,speed}=this.inputClock;
    if(!r||r.skipped)return null;
    this.rememberHeldNote(event,note,at);
    if(ignoresMutedString(event,note,this.hex,this.extraStringTolerance)){
      rememberExtra(this,index,note,at);
      return {type:'ignored-muted-string',eventId:r.eventId,midi:note.midi};
    }
    if(this.hex && this.filterHexSpikes && !correcting && release){
      const repeat=confirmedChordRetrigger(r,note,release,at,this.timing.chordGroupingMs,this.groupChordStrums);
      if(repeat)return this.creditChordRetrigger(r,repeat,note,at);
      const bass=ringingBassRetrigger(this,r,note,release,at);
      if(bass){
        // Include the refreshed source in the original strum. Its start
        // and its existing held-note settlement deadline stay unchanged.
        r.burst.lastAt=at;
        return this.creditChordRetrigger(r,bass,note,at);
      }
    }
    if(event.isPercussive){
      // A very soft unwritten string can arrive just across the X boundary.
      // Only suppress a short tail from an actual nearby multi-note chord.
      const previous=this.records[index-1];
      if(!r.slots[0].hit && !event.practiceBreakBefore && previous?.burst &&
          this.faintStrumTail(previous.burst,note,at) &&
          ignoresMutedString(previous.event,note,this.hex,this.extraStringTolerance) &&
          previous.slots.filter(s=>s.hit && s.hitAt>=previous.burst.at).length>=2)
        return {type:'ignored-strum-tail',eventId:previous.eventId,midi:note.midi,complete:false};
      // A bend can invalidate held credit without releasing the raw note.
      if(this.mutedStroke?.record!==r)this.mutedStroke={record:r,index,pending:new Set(),separated:false};
      const first=r.slots[0];
      if(this.hex && first.hit && first.channel!==note.channel && first.hit.stringHint!==note.stringHint &&
          at>=first.hitAt && at-first.hitAt<=STRUM_SPAN_MS)this.mutedStroke.multiString=true;
      this.mutedStroke.tail=pendingRakeRelease(this,this.mutedStroke,note,at);
      this.mutedStroke.pending.add(note.channel+':'+(note.rawMidi??note.midi));
      this.mutedStroke.lastAt=at;
      r.lastRakeAt=at;
      if(r.slots[0].hit)return {type:'ignored-strum-tail',eventId:r.eventId,midi:note.midi};
    }
    if(!correcting){
      if(!r.burst||at-r.burst.at>this.timing.chordGroupingMs)r.burst={at,lastAt:at,scoreMs,wrong:false};
      r.burst.at=Math.min(r.burst.at,at);
      r.burst.lastAt=Math.max(r.burst.lastAt,at);
    }
    const slide=!correcting && this.beginSlide(index,note,at);
    if(slide)return slide;
    const deltaMs=(scoreMs-r.timeMs)/speed;
    const credit={hit:{at,scoreMs,deltaMs,channel:note.channel,stringHint:note.stringHint??null},channel:note.channel,hitAt:at,evidence:'attack'};
    let slot=event.isPercussive?r.slots.find(s=>!s.hit&&!s.missed):this.assignAttack(r,note,at,credit,correcting);
    if(slot?.type==='bend-start')return this.lastFeedback=slot;
    if(this.hex && this.filterHexSpikes && this.groupChordStrums && !correcting && !event.isPercussive &&
        (release || r.burst.bassPulse))slot=confirmBassAttack(this,r,note,slot,release,credit);
    let replacedHeld=false;
    // Ordinary pending pitches, including an eligible next beat, have already
    // had priority. Replace inferred ringing credit just once on this beat.
    if(!slot && !correcting && !event.isPercussive && !r.finalized){
      const matches=r.slots.filter(s=>s.midi===note.midi);
      const held=matches.find(s=>s.evidence==='held' && !s.bendRange &&
        (matches.length===1 || this.hex && s.channel===note.channel));
      if(held && !matches.some(s=>s.evidence==='attack' && s.channel===note.channel)){
        this.creditAttack(r,held,note,credit,at);
        slot=held;
        replacedHeld=true;
      }
    }
    if(slot){
      if(event.isPercussive)Object.assign(slot,credit);
      // The other string that confirms a very short re-key can arrive
      // second. Keep the penalty until that independent evidence exists.
      const pending=this.pendingRetrigger;
      if(pending && pending.record===r && at>=pending.at && at-pending.at<=this.timing.chordGroupingMs &&
          this.held.get(pending.note.channel+':'+pending.note.midi)?.at===pending.at &&
          r.wrongNotes.includes(pending.wrong)){
        const repeat=confirmedChordRetrigger(r,pending.note,pending.release,pending.at,this.timing.chordGroupingMs,true);
        if(repeat){
          repeat.slot.heldRefresh={channel:pending.note.channel,at:pending.at};
          (r.trackingSpikes??=[]).push(repeat.trackingSpike);
          this.removeWrong(r,pending.wrong);
          r.burst.wrong=r.wrongNotes.some(n=>n.at>=r.burst.at);
          this.pendingRetrigger=null;
        }
      }
      r.firstHitMs??=scoreMs;
      return this.lastFeedback={type:'correct',eventId:r.eventId,midi:note.midi,deltaMs,noteIds:slot.noteIds,
        ...(replacedHeld?{replacedHeld:true}:{}),
        ...(slot.bendRange?{writtenBendRange:true,acceptedPitch:note.soundingMidi??note.midi,
          ...(r.bendResult?{bendResult:r.bendResult}:{})}:{}),complete:r.slots.every(s=>s.hit)};
    }
    const wrong={type:'wrong',eventId:r.eventId,midi:note.midi,rawMidi:note.rawMidi,channel:note.channel,stringHint:note.stringHint??null,at,scoreMs,wrongPitch:!matchesRecord(r,note,this.allowWrittenBendRanges)};
    if(!this.hex&&wrong.wrongPitch)wrong.inferredNoteIds=inferPolyExpectedNoteIds(r.slots);
    this.recordWrong(r,wrong,note);r.burst.wrong=true;
    if(this.groupChordStrums && this.hex && this.filterHexSpikes && !correcting && !wrong.wrongPitch &&
        chordRetriggerCandidate(r,note,release,at,true))
      this.pendingRetrigger={record:r,note,release,at,wrong};
    return this.lastFeedback=wrong;
  }
  noteOff(note,index,scoreMs,speed=this.lastClock?.speed??1){
    const key=note.channel+':'+note.midi;
    if(this.mutedStroke?.pending.delete(key) && this.mutedStroke.tail?.key===key)
      this.mutedStroke.tail.releasedAt=note.at;
    const bassRelease=this.bassOnset?.channel===note.channel && this.bassOnset?.upper.midi===note.midi;
    const cleared=(this.activeBriefErrors.size || bassRelease) && this.started && !this.completed &&
      this.pausedAt===null && scoreMs!==null?new Set():null;
    const interrupted=cleared && this.retriggerKeys.get(note.channel);
    // A key can release just AFTER its repeat window but before the next
    // display tick. Check the closed window while the key is still present.
    // Leave finalization, transport and every subsequent beat to advance().
    const closing=this.records[this.finalizeIndex];
    let repeat=null;
    if(this.hex && closing?.strumExtras?.length===1 && !closing.finalized && !closing.burst &&
        this.started && !this.completed && this.pausedAt===null && !this.overlap &&
        Number.isFinite(scoreMs) && closing.slots.some(s=>s.string===note.stringHint && s.midi===note.midi)){
      const window=this.window(closing.index,speed),time=scoreMs-this.latencyMs*speed;
      const late=(time-window.end)/speed;
      if(realtimeWindowExpired(window,time) && late<=TimingDefaults.chordGroupingMs &&
          closing.strumExtras[0].releasedAt<=note.at-late)
        repeat=ringingRepeat(this,closing.index,note.at-late,speed);
    }
    let changed=super.noteOff(note,index,cleared);
    if(repeat)changed=true;
    if(interrupted?.release && cleared.has(interrupted.record))refreshInterruptedBass(this,interrupted,note);
    if(cleared && bassRelease){
      const r=releaseBassOnset(this,note);
      if(r){cleared.add(r);changed=true;}
    }
    // Use the actual release time after removing the key. Waiting for a
    // display tick can miss the last few ms of an otherwise valid chord.
    // Never run the transport or finalize a neighboring beat on Note Off.
    if(cleared?.size && !this.overlap){
      const clock=this.lastClock;
      const time=scoreMs===undefined && clock && note.at>=clock.at
        ?clock.scoreMs+(note.at-clock.at)*speed
        :Number.isFinite(scoreMs)?scoreMs-this.latencyMs*speed:null;
      if(Number.isFinite(time))for(const r of cleared)if(r.burst)
        this.checkHeld(r,this.window(r.index,speed),time,speed,note.at);
    }
    return changed;
  }
  pitchBend(note,at=note.at??0,currentIndex=null,allowCorrection=true,
      scoreMs=this.scoreTime(note.at??at),speed=this.anchor?.speed??1){
    if(this.bassOnset?.channel===note.channel && Math.abs(note.bendValue*this.pitch.range/8192)>=0.5)
      this.bassOnset=null;
    if(this.overlap){
      resolveOverlap(this,at);
      if(this.overlap?.note.channel===note.channel)return null;
    }
    let prior=null;
    if(this.slides.enabled && allowCorrection && this.started && !this.completed && this.pausedAt===null && Number.isFinite(scoreMs)){
      const clock={scoreMs:scoreMs-this.latencyMs*speed,speed,receivedMs:scoreMs};
      prior=this.resolveSlide(at);
      if(this.trackSlide(note,at,currentIndex,clock))return prior;
    }
    // An unrelated channel may complete its own bend on the very message
    // that confirms a steady slide. Always process that message too.
    return this.gradePitchChange(note,at,allowCorrection,scoreMs,speed)??prior;
  }
  gradePitchChange(note,at,allowCorrection,scoreMs,speed){
    if(this.bends.active.has(note.channel)){
      if(!allowCorrection || !this.started || this.completed || this.pausedAt!==null || !Number.isFinite(scoreMs))return null;
      const time=scoreMs-this.latencyMs*speed;
      const result=this.trackBend(note,at,time);
      if(result)this.advance(time,speed,at);
      return result;
    }
    const attack=this.pitchAttacks.get(note.channel);
    if(attack){const r=this.records[attack.index];this.inputClock={scoreMs:attack.note._scoreMs??r.timeMs,speed:attack.note._speed??1};}
    if(!this.hex && note.bendValue!==0){
      // Software converters can stream a wheel sample every few ms. Preserve
      // a stable chord key, never a changed pitch or a corrected raw onset.
      const drift=this.pitch.range && Math.abs(note.bendValue*this.pitch.range/8192)<POLY_DRIFT_SEMITONES;
      for(const [key,value] of this.held)if(value.channel===note.channel){
        if(drift && value.groupedChord && (value.rawMidi??value.midi)===value.midi)continue;
        this.held.delete(key);
      }
    }
    const correction=this.updatePitch(note,at,attack?.index,allowCorrection);
    if(correction || !allowCorrection || !this.started || this.completed || this.pausedAt!==null ||
        !Number.isFinite(scoreMs))return correction;
    const pitch=legatoArrival(this.legato,note,at,this.pitch.range);
    if(!pitch)return null;
    // Judge arrival at its own playback time, never the earlier pick's clock.
    const {index,channel}=this.legato,record=this.records[index];
    const correctedMs=scoreMs-this.latencyMs*speed;
    if(this.selectTarget({...note,midi:pitch.midi,at},correctedMs,speed,scoreMs)!==record)return null;
    const deltaMs=(correctedMs-record.timeMs)/speed;
    const result=this.creditLegato(pitch,at,{at,scoreMs:correctedMs,deltaMs,channel});
    if(!result)return null;
    record.firstHitMs??=correctedMs;
    result.deltaMs=deltaMs;
    this.advance(correctedMs,speed,at);
    return result;
  }
  feedbackHistory(){return super.feedbackHistory().map(r=>({...r,wrongNotes:r.wrongNotes.filter(n=>n.wrongPitch),completed:this.recordFor(r.eventId).finalized}));}
  finish(at=null){
    if(!this.started)return;
    this.finishRequested=true;
    if(this.slides.pending)this.advance(Infinity,this.anchor?.speed??1,at);
    else this.advance(Infinity);
  }
  recordFor(id){return this.recordsById.get(id);}
  stats(){const slots=this.records.filter(r=>!r.skipped).flatMap(r=>r.slots),correct=slots.filter(s=>s.hit).length,missed=slots.filter(s=>s.missed).length,wrong=this.wrongNotes.length;
    return {correct,missed,wrong,pending:slots.length-correct-missed,total:slots.length,...(slots.some(s=>s.evidence==='held')?{supportedHeld:slots.filter(s=>s.evidence==='held').length}:{}),accuracy:correct+missed+wrong?Math.round(100*correct/(correct+missed+wrong)):null};}
}
