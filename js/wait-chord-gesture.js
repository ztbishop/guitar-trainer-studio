import {TimingDefaults} from './practice-timing.js';
// A real correct reattack may refresh ringing evidence without earning another hit.
export function refreshHeldEvidence(record,note,at,hex) {
  const samePitch=record.slots.filter(s=>s.midi===note.midi);
  // Pitch grading can credit another string first. A later attack on the
  // written string identifies the ringing source when the pitch is unique.
  const matches=samePitch.filter(s=>s.hit && (!hex || s.string===note.stringHint &&
    (s.channel===note.channel || samePitch.length===1 && Number.isInteger(s.string))));
  if(matches.length===1)matches[0].heldRefresh={channel:note.channel,at};
}
export function supportedHeldTone(events,records,held,index,at,{hex,chordWindowMs,heldNoteTolerance='one',realtime=false,chordMode='collect'}) {
  const next=events[index+1];
  const beforeMutedRake=!realtime && next?.isPercussive && !next.practiceBreakBefore;
  const limit={off:0,one:1,two:beforeMutedRake?3:2,three:3}[heldNoteTolerance]??1;
  const extended=limit>1;
  const event=events[index],previous=events[index-1],record=records[index],prior=records[index-1];
  if(limit===0 || !Number.isFinite(at) || !event || !prior || record.skipped || prior.skipped ||
      event.isPercussive || previous.isPercussive || record.slots.length<2 ||
      !prior.slots.every(s=>s.hit) || prior.slots.length!==record.slots.length)return null;
  if(hex && (event.stringCount!==6 || previous.stringCount!==6 || [...record.slots,...prior.slots].some(s=>!Number.isInteger(s.string)||s.string<1||s.string>6)))return null;
  const signature=slots=>slots.map(s=>hex?s.midi+':'+s.string:String(s.midi)).sort().join('|');
  if(signature(record.slots)!==signature(prior.slots))return null;
  const pending=record.slots.filter(s=>!s.hit && !s.missed),burst=record.burst;
  const window=realtime||chordMode==='together'?chordWindowMs:Math.min(200,chordWindowMs);
  if(!pending.length || pending.length>limit || !burst || burst.wrong ||
      record.wrongNotes.some(n=>!n.pending) || burst.lastAt-burst.at>window)return null;
  const readyAt=realtime||chordMode==='together'?burst.at+window:Math.max(burst.at+window,burst.lastAt+TimingDefaults.chordGroupingMs);
  if(at<readyAt || at-readyAt>TimingDefaults.chordGroupingMs)return null;
  const latest=s=>extended && s.heldRefresh?s.heldRefresh:{channel:s.channel,at:s.hitAt};
  const fresh=record.slots.filter(s=>s.hit && latest(s).at>=burst.at && latest(s).at<=burst.lastAt &&
    (s.evidence==='attack' || extended && s.heldRefresh));
  if(!extended && fresh.length!==record.slots.length-pending.length ||
      !fresh.length || hex && new Set(fresh.map(s=>latest(s).channel)).size!==fresh.length)return null;
  const supports=[];
  for(const slot of pending){
    const source=prior.slots.find(s=>s.midi===slot.midi && (!hex || s.string===slot.string));
    const evidence=extended && source.heldRefresh?source.heldRefresh:{channel:source.channel,at:source.originAt??source.hitAt};
    const onset=evidence.at;
    if((source.evidence!=='attack' && !extended) ||
        hex && fresh.some(s=>latest(s).channel===evidence.channel) || held.get(evidence.channel+':'+source.midi)?.at!==onset)return null;
    supports.push({slot,source:{...source,channel:evidence.channel,originAt:onset}});
  }
  return {supports};
}
