// Timed attack matching, sharing input-tolerance rules with the untimed session.
import {TimingDefaults,realtimeHitWindow,realtimeWindowExpired} from './practice-timing.js';
import {inferPolyExpectedNoteIds} from './poly-feedback.js';
import {attackSlots,ignoresMutedString} from './attack-rules.js';
import {WaitSession} from './wait-session.js';
import {rememberExtra,ringingRepeat} from './ringing-repeat.js';
import {identicalChord,plainChord,supportedHeldTone,MUTE_SEPARATION_MS,STRUM_SPAN_MS} from './wait-chord-gesture.js';
import {chordRetriggerCandidate,confirmedChordRetrigger,HEX_SPIKE_LIMITS} from './hex-tracking-spikes.js';
import {matchesRecord,attackAssignment} from './bend-matching.js';
import {realtimeOrnament} from './ornament-rules.js';
import {legatoArrival} from './legato.js';
import {APPROACH_MS,slideTarget} from './slide-practice.js';
import {deferOverlap,resolveOverlap} from './poly-overlap.js';

// Real milliseconds between attacks, independent of playback speed.
// An X can take any pitch. Be more restrictive than the 120 ms grace
// for a matching written pitch when the preceding chord is still open.
const EARLY_MUTE_MS=60;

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
    this.mutedStroke=null;this.lastAttack=null;this.pendingRetrigger=null;
    this.retriggerKeys=new Map();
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
  pauseEvidence(){this.mutedStroke=null;this.lastAttack=null;this.pendingRetrigger=null;this.clearInputEvidence();}
  clearInputEvidence(){
    this.retriggerKeys.clear();
    super.clearInputEvidence();
  }
  invalidateRelease(note,at){
    // A small wheel update between Note Off and a same-string re-key
    // does not erase the release. The re-key still needs independent proof.
    if(this.groupChordStrums && this.filterHexSpikes && this.pitch.range){
      const distance=Math.abs(note.bendValue*this.pitch.range/8192);
      if(distance<0.5)return;
      // The common pitch tracker still drops this held note. Keep just
      // enough information to pair its raw Note Off with a quick re-key.
      const key=this.pitch.active.get(note.channel);
      const held=key && this.held.get(note.channel+':'+key.rawMidi);
      this.retriggerKeys.delete(note.channel);
      if(distance<0.55 && held?.groupedChord && key.at===held.at && at>=key.at && at-key.at<=20)
        this.retriggerKeys.set(note.channel,{midi:key.rawMidi,start:key.at});
    }
    super.invalidateRelease(note);
  }
  breakEvidence(){
    this.pauseEvidence();this.tail=null;this.clearLiveWrong();
    for(const record of this.records)record.burst=null;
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
      if(realtimeWindowExpired(window,scoreMs)){
        // A timer can step over both the held-note check and the end of
        // the beat. The original attack and its full settling interval
        // must fit. This never reopens the window to a new attack.
        if(!this.groupChordStrums || !Number.isFinite(r.burst?.scoreMs) ||
            scoreMs>window.end+TimingDefaults.chordGroupingMs*speed ||
            realtimeWindowExpired(window,r.burst.scoreMs+this.timing.chordGroupingMs*speed))continue;
      }
      const support=supportedHeldTone(this.events,this.records,this.held,i,this.clockAt,{hex:this.hex,
        groupChordStrums:this.groupChordStrums,heldNoteTolerance:this.heldNoteTolerance,realtime:true,chordWindowMs:this.timing.chordGroupingMs});
      if(support){
        historyChanged=true;
        const noteIds=[];
        for(const {slot,source} of support.supports){slot.hit={at:this.clockAt,channel:source.channel};slot.channel=source.channel;slot.evidence='held';slot.originAt=source.originAt??source.hitAt;noteIds.push(...slot.noteIds);}
        this.lastFeedback={type:'supported-held-tone',eventId:r.eventId,noteIds,complete:r.slots.every(s=>s.hit)};
      }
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
          (stroke.separated || (!stroke.pending.size && !this.held.size && note.at-stroke.lastAt>=MUTE_SEPARATION_MS))){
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
             this.hex && this.filterHexSpikes && chordRetriggerCandidate(nearest,note,
               this.releases.get(note.channel),note.at,true)))return nearest;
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
    this.clockAt=at;this.lastClock={scoreMs:correctedMs,at};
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
    this.retriggerKeys.delete(note.channel);
    const preview=this.hex?this.pitch.noteOn({...note,at}):{...note,at};
    const continuation=this.consumeBendContinuation(preview,at);
    if(continuation){this.advance(correctedMs,speed,at);return continuation;}
    let record=this.selectTarget(preview,correctedMs,speed,scoreMs);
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
      if(repeat){
        const {slot,trackingSpike}=repeat;
        // Keep the first hit and its timing. Only the new attack is ringing.
        slot.heldRefresh={channel:note.channel,at};
        (r.trackingSpikes??=[]).push(trackingSpike);
        return this.lastFeedback={type:'ignored-collected-tone',eventId:r.eventId,midi:note.midi,
          noteIds:slot.noteIds,trackingSpike,complete:false,freshAttack:false};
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
    // An adjacent blip can intervene between two reports of one chord
    // tone. Keep the first release only if the brief filter forgives it.
    if(this.groupChordStrums && this.hex && this.filterHexSpikes && this.ignoreBriefErrors &&
        !correcting && wrong.wrongPitch && release && !release.retrigger && plainChord(event) &&
        note.rawMidi===note.midi && Math.abs(note.midi-release.midi)===1 &&
        at>=release.end && at-release.end<=10)
      this.retriggerKeys.set(note.channel,{midi:note.midi,start:at,release,record:r,velocity:note.velocity});
    if(this.groupChordStrums && this.hex && this.filterHexSpikes && !correcting && !wrong.wrongPitch &&
        chordRetriggerCandidate(r,note,release,at,true))
      this.pendingRetrigger={record:r,note,release,at,wrong};
    return this.lastFeedback=wrong;
  }
  noteOff(note,index){
    this.mutedStroke?.pending.delete(note.channel+':'+note.midi);
    const key=this.retriggerKeys.get(note.channel);
    const result=super.noteOff(note,index);
    if(key && key.midi===note.midi){
      this.retriggerKeys.delete(note.channel);
      const duration=note.at-key.start;
      const decision=key.record?.briefErrorDecisions?.at(-1);
      if(!key.release && duration>=0 && duration<=20){
        this.releases.set(note.channel,{retrigger:{rawMidi:key.midi,midi:key.midi,start:key.start,end:note.at}});
      }else if(key.release && duration>=0 && duration<=HEX_SPIKE_LIMITS.transientMs &&
          decision?.type==='ignored-brief-off-target' && decision.channel===note.channel &&
          decision.attackAt===key.start && decision.rawMidi===key.midi){
        const release=this.releases.get(note.channel);
        if(release?.start===key.start)release.retrigger={...key.release,
          transient:{end:note.at,velocity:key.velocity}};
      }
    }
    return result;
  }
  pitchBend(note,at=note.at??0,currentIndex=null,allowCorrection=true,
      scoreMs=this.scoreTime(note.at??at),speed=this.anchor?.speed??1){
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
    if(!this.hex && note.bendValue!==0)for(const [key,value] of this.held)if(value.channel===note.channel)this.held.delete(key);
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
