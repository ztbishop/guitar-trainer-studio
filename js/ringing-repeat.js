// Some Hex pickups only re-key the unwritten strings of a repeated strum.
// An extra string is evidence of timing only. It never supplies a pitch.
import {heldNoteLimit} from './held-note-tolerance.js';
import {identicalChord,plainChord,STRUM_SPAN_MS} from './wait-chord-gesture.js';

const MIN_GAP_MS=150,MAX_GAP_MS=600;
const PARTIAL_VELOCITY=40,RELEASE_OVERLAP_MS=20;
export const REPEAT_SETTLE_MS=90;

function attackSources(r,prior){
  const sources=[];
  for(const slot of r.slots){
    const s=prior.slots.find(p=>p.string===slot.string && p.midi===slot.midi);
    if(!s?.hit || s.evidence!=='attack')return null;
    const channel=s.heldRefresh?.channel??s.channel,originAt=s.heldRefresh?.at??s.hitAt;
    if(!Number.isFinite(originAt))return null;
    sources.push({slot,channel,originAt});
  }
  return sources;
}

function liveKey(session,{slot,channel,originAt}){
  const key=session.held.get(channel+':'+slot.midi);
  return key && key.stringHint===slot.string && key.at===originAt?key:null;
}

// The first extra string may arrive just before some of the old notes
// release. Observe their raw Note Offs without reviving any held pitch.
function watchReleases(session,r,prior,first){
  if(!session.inputClock || !prior || r.burst || r.slots.length!==4 || !(first.velocity>=PARTIAL_VELOCITY))return;
  const sources=attackSources(r,prior);
  if(!sources)return;
  const keys=sources.map(s=>liveKey(session,s));
  if(keys.some(k=>!k || session.extraKeys.has(k.channel)))return;
  first.ringingKeys=keys.map(k=>({channel:k.channel,at:k.at,midi:k.rawMidi??k.midi}));
  for(const key of first.ringingKeys)session.extraKeys.set(key.channel,key);
}

// Only called for an otherwise ignored Hex string, after strum-tail checks.
export function rememberExtra(session,index,note,at){
  const r=session.records[index],event=session.events[index];
  if(!session.hex || !session.groupChordStrums || session.extraStringTolerance!=='all' ||
      !Number.isInteger(note.channel) || note.channel<1 || note.channel>16 ||
      r.slots.length<4 || heldNoteLimit(session.heldNoteTolerance)<r.slots.length-1 ||
      !plainChord(event) || event.mutedStrings?.length || !Number.isFinite(at))return;
  // Wait can already be showing the next chord while the last string
  // of the prior stroke is arriving. Do not seed a new repeat with it.
  if(!r.burst && at-session.records[index-1]?.burst?.lastAt<MIN_GAP_MS)return;
  const extras=r.strumExtras??=[];
  // Retain at most three signals. An overflow cannot pass as a double report.
  if(extras.length>2){r.extraOverflow=true;return;}
  const signal={at,channel:note.channel,string:note.stringHint,midi:note.rawMidi??note.midi,velocity:note.velocity};
  if(session.inputClock)signal.scoreMs=session.inputClock.scoreMs;
  if(!extras.length)watchReleases(session,r,session.records[index-1],signal);
  extras.push(signal);
  // Its pitch may wander even after the pitch tracker discards the key.
  // Count duration from the physical channel's Note On/Off pair only.
  session.extraKeys.set(note.channel,signal);
}

function lasted(session,signal,until){
  if(signal.releasedAt!==undefined)return signal.releasedAt>=until;
  return session.extraKeys.get(signal.channel)===signal;
}

const interior=(signal,strings)=>signal.string>Math.min(...strings) && signal.string<Math.max(...strings);
const during=(signal,start,end)=>signal.at>=start-20 && signal.at<=end+20;

// A strong, distinct pulse on the previous stroke can corroborate a softer
// repeat OR a semitone of tracking drift on the unwritten string. Never relax
// a written pitch, or use the two concessions together.
function timedInterior(prior,signal,strings,start,end,interval){
  const duration=signal.releasedAt-signal.at;
  if(!(signal.velocity>=30 && duration>=40 && duration<=100) || !interior(signal,strings))return false;
  return prior.strumExtras?.some(s=>{
    const previousDuration=s.releasedAt-s.at;
    if(s.string!==signal.string || s.channel!==signal.channel || !during(s,start,end) ||
        Math.abs(signal.at-s.at-interval)>40 || !(previousDuration>=20 && previousDuration<=100) ||
        signal.at-s.releasedAt<MIN_GAP_MS)return false;
    if(signal.velocity>=40 && s.midi===signal.midi && s.velocity>=30)return true;
    return strings.length===4 && !prior.extraOverflow && s.velocity>=60 && previousDuration>=50 &&
      duration>=50 && (s.midi===signal.midi || (signal.velocity>=40 && Math.abs(s.midi-signal.midi)===1));
  });
}

// Wait can see two faint reports of one outer string just before a strong
// skipped string. They are supporting evidence only, never two strikes.
function waitRepeatSignal(record,filterHexSpikes){
  const extras=record.strumExtras;
  if(extras.length<=2)return extras[0];
  const [a,b,pulse]=extras;
  if(!filterHexSpikes || record.extraOverflow || a.channel!==b.channel || a.string!==b.string ||
      ![1,6].includes(a.string) || Math.abs(a.midi-b.midi)!==1 || a.velocity>20 || b.velocity>20 ||
      b.at<a.at || b.at-a.at>35 || !(b.releasedAt>=b.at && b.releasedAt<=pulse.at) ||
      pulse.at-a.at>60 || pulse.channel===a.channel || pulse.velocity<40 ||
      record.slots.some(s=>s.string===a.string))return null;
  return pulse;
}

// Wait has no beat clock. Measure two consecutive intervals from a played
// multi-string X, or (for the double report) a second clean full chord.
function waitInterior(session,index,signal,strings,start,end){
  const anchor=session.records[index-2],previous=session.events[index-1],event=session.events[index];
  const source=session.events[index-2],prior=session.records[index-1];
  if(!anchor || anchor.skipped || anchor.retries || anchor.wrongNotes.length || prior.retries ||
      previous.practiceBreakBefore || source.mixedTracks || strings.length!==4 || !interior(signal,strings) ||
      previous.endTick!==event.startTick || source.endTick!==previous.startTick ||
      !(event.startTick>previous.startTick) || event.startTick-previous.startTick!==previous.startTick-source.startTick)return false;
  const double=session.records[index].strumExtras.length===3;
  const duration=signal.releasedAt-signal.at,soft=signal.velocity<40;
  if(!(signal.velocity>=10 && duration>=(soft?30:40) && duration<=100))return false;
  if(source.isPercussive){
    if(session.lastMultiRake!==anchor || !anchor.slots[0].hit ||
        anchor.lastRakeAt-anchor.slots[0].hitAt>STRUM_SPAN_MS || start-anchor.lastRakeAt<MIN_GAP_MS)return false;
  }else if(!double || !plainChord(source) || !identicalChord(anchor.slots,prior.slots,true) ||
      !anchor.slots.every(s=>s.hit && s.evidence==='attack') || !anchor.burst ||
      anchor.burst.lastAt-anchor.burst.at>STRUM_SPAN_MS)return false;
  const at=source.isPercussive?anchor.slots[0].hitAt:anchor.burst.at;
  if(!Number.isFinite(at) || start-at<MIN_GAP_MS || signal.at-start>400)return false;
  return !prior.extraOverflow && prior.strumExtras?.some(s=>{
    const period=s.at-at;
    return s.channel===signal.channel && s.string===signal.string && s.midi===signal.midi &&
      s.velocity>=60 && during(s,start,end) && s.releasedAt-s.at>=40 && s.releasedAt-s.at<=100 &&
      signal.at-s.releasedAt>=MIN_GAP_MS && period>=180 && period<=400 &&
      Math.abs(signal.at-s.at-period)<=(soft?20:40);
  });
}

// A muted string inside a chord can give a soft, unstable pitch. Trust
// its timing only in a measured X / full chord / identical repeat rhythm.
// Use past attacks exclusively so the next beat never has to repair this one.
function followsRake(session,r,prior,signal,strings,start,end,interval,speed){
  const rake=session.mutedStroke;
  if(strings.length!==4 || !rake?.multiString || rake.index!==r.index-2 ||
      rake.record.skipped || rake.record.event.mixedTracks || prior.event.practiceBreakBefore ||
      signal.string<=Math.min(...strings) || signal.string>=Math.max(...strings) ||
      !(signal.velocity>=10 && lasted(session,signal,signal.at+40)))return false;
  const x=rake.record.slots[0].hitAt;
  if(!Number.isFinite(x) || rake.lastAt-x>STRUM_SPAN_MS || start-rake.lastAt<MIN_GAP_MS ||
      Math.abs((prior.timeMs-rake.record.timeMs)/speed-interval)>1 ||
      Math.abs(signal.at-x-2*interval)>40 ||
      !(session.window(r.index,speed).end-signal.scoreMs>=60*speed))return false;
  return prior.strumExtras?.some(s=>s.string===signal.string && s.channel===signal.channel &&
    s.at>=start-20 && s.at<=end+20 && s.velocity>=40 && Math.abs(s.midi-signal.midi)<=1 &&
    s.releasedAt-s.at>=40 && s.releasedAt-s.at<=100 && signal.at-s.releasedAt>=MIN_GAP_MS &&
    Math.abs(s.at-x-interval)<=40 && Math.abs(signal.at-s.at-interval)<=40);
}

export function ringingRepeat(session,index,at,speed=null,beforeInput=false){
  const r=session.records[index],extras=r.strumExtras;
  const realtime=speed!==null;
  if(!extras?.length || (realtime && extras.length>2) || r.burst || r.partial || r.skipped || r.retries ||
      r.wrongNotes.length || r.slots.some(s=>s.hit || s.missed))return null;
  const first=realtime?extras[0]:waitRepeatSignal(r,session.filterHexSpikes);
  if(!first || (beforeInput && at===first.at+REPEAT_SETTLE_MS))return null;
  const second=extras.length===2?extras[1]:null,age=at-first.at;
  if(!Number.isFinite(age) || age<(realtime && !second?60:REPEAT_SETTLE_MS) || age>(realtime?400:150))return null;
  const event=session.events[index],previous=session.events[index-1],prior=session.records[index-1];
  if(!plainChord(previous) || previous.stringCount!==6 || previous.mutedStrings?.length ||
      event.practiceBreakBefore || prior.skipped || prior.partial || prior.ringingStroke || prior.wrongNotes.length ||
      !identicalChord(r.slots,prior.slots,true))return null;

  // The prior chord must be fully picked even for partial credit.
  const strings=r.slots.map(s=>s.string);
  if(new Set(strings).size!==strings.length || extras.some(s=>strings.includes(s.string)))return null;
  const sources=attackSources(r,prior);
  if(!sources || sources.some(s=>extras.some(e=>e.channel===s.channel)))return null;
  const times=sources.map(s=>s.originAt),start=Math.min(...times),end=Math.max(...times);
  if(end-start>STRUM_SPAN_MS || first.at-end<MIN_GAP_MS || first.at-end>MAX_GAP_MS ||
      prior.strumExtras?.some(s=>first.at-s.at<MIN_GAP_MS))return null;
  const interval=realtime?(r.timeMs-prior.timeMs)/speed:null;
  if(realtime && Math.abs(first.at-start-interval)>STRUM_SPAN_MS)return null;
  let timedFromRake=false;
  if(second){
    if(second.channel===first.channel || Math.abs(second.string-first.string)<2 ||
        !(first.velocity>=10 && second.velocity>=10) || second.at<first.at || second.at-first.at>60 ||
        !extras.every(s=>lasted(session,s,second.at+30)))return null;
  }else if(!realtime){
    if(!waitInterior(session,index,first,strings,start,end))return null;
  }else{
    if(age<REPEAT_SETTLE_MS || !timedInterior(prior,first,strings,start,end,interval)){
      if(!followsRake(session,r,prior,first,strings,start,end,interval,speed))return null;
      timedFromRake=true;
    }
  }

  const supports=sources.filter(s=>liveKey(session,s));
  const complete=supports.length===sources.length;
  if(!complete){
    // Two strong extra strings can confirm the stroke, never a released
    // pitch. A late release, bent-away pitch or substituted key fails.
    if(!realtime || !second || !(second.velocity>=PARTIAL_VELOCITY) || !first.ringingKeys ||
        supports.length<2 || !sources.every(s=>{
          const key=first.ringingKeys.find(k=>k.channel===s.channel && k.at===s.originAt);
          return key && (supports.includes(s) || (!session.pitch.active.has(s.channel) &&
            key.releasedAt>=first.at && key.releasedAt-first.at<=RELEASE_OVERLAP_MS && key.releasedAt<second.at));
        }))return null;
  }
  r.ringingStroke={strings:[...new Set(extras.map(s=>s.string))],at:first.at,...(timedFromRake?{timedFromRake:true}:{}),
    ...(!complete?{partial:true}:{})};
  const noteIds=[];
  for(const {slot,channel,originAt} of supports){
    slot.hit=realtime?{at,channel}:true;
    Object.assign(slot,{channel,originAt,evidence:'held'});
    noteIds.push(...slot.noteIds);
  }
  return session.lastFeedback={type:'supported-held-tone',eventId:r.eventId,at,noteIds,
    ringingStroke:r.ringingStroke,complete};
}
