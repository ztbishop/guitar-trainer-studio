// SPDX-License-Identifier: AGPL-3.0-or-later
import {validateSoundslice} from './lesson-import-data.js';
import {HOP,SAMPLE_RATE} from './audio-sync-match.js';
import {takePosition} from './audio-sync-score.js';

// Only a complete run of downbeats can identify the boundaries of an
// extra passage. Sparse maps still require the normal exact-length import.
export function extraTimingBars(data,count,duration){
  const rows=validateSoundslice(data);
  if(rows.at(-1)[0]<=count || rows.at(-1)[1]>duration || rows.at(-1)[2]!==0)return null;
  const bars=[];
  for(const [index,seconds,offset480,hidden] of rows){
    if(hidden || offset480===480)return null;
    if(!offset480){
      if(index!==bars.length)return null;
      if(index)bars.at(-1).end=seconds;
      bars.push({start:seconds,anchors:[]});
    }else{
      if(index!==bars.length-1)return null;
      bars.at(-1).anchors.push({offset480,seconds});
    }
  }
  return bars;
}

// Use only this measure's probes. scoreQueries can include a neighbouring
// measure to help free searches identify a single sustained chord.
function agreement(bar,take,features){
  let sum=0,count=0;
  for(const probe of bar.probes){
    const fraction=(probe.time-(bar.offset??0))/(bar.span??bar.duration);
    if(fraction<0 || fraction>=1)continue;
    const frame=Math.round(takePosition(take,fraction,true)*SAMPLE_RATE/HOP);
    for(const pitch of probe.pitches)sum+=probe.weight*(features[12*frame+pitch]??0);
    count++;
  }
  return count?sum/count:null;
}

// Try one unscored passage. The last downbeat may be an end marker or
// the start of a final measure with no supplied end. Compare both readings
// in linear time using a running sum on either side of the proposed break.
export function matchExtraTiming(bars,queries,features,duration){
  const count=queries.length,complete=bars.slice(0,-1),last=bars.at(-1);
  const before=queries.map((q,i)=>agreement(q,complete[i],features));
  const evidence=before.filter(x=>x!==null).length;
  const previous=complete.at(-1);
  const estimate=Math.min(duration,last.start+(previous.end-previous.start));
  const candidates=[complete];
  if(estimate>last.start)candidates.push([...complete,{...last,end:estimate}]);
  let best=null;
  for(const takes of candidates){
    const extra=takes.length-count;
    const after=queries.map((q,i)=>agreement(q,takes[i+extra],features));
    let sum=after.reduce((s,x)=>s+(x??0),0);
    for(let split=0;split<=count;split++){
      if(!best || sum>best.sum)best={sum,takes,extra,split};
      if(split<count)sum+=(before[split]??0)-(after[split]??0);
    }
  }
  if(evidence<4 || best.sum/evidence<0.55)
    throw Error('Could not verify a single extra passage. Check the recording and practice track, or try Auto-sync.');
  const {takes,extra,split}=best;
  const matches=queries.map((_,i)=>[takes[i<split?i:i+extra]]);
  const estimatedEnd=takes!==complete && split<count;
  const start=takes[split].start,end=takes[split+extra-1].end;
  const note=`Check the extra passage from ${start.toFixed(2)} to ${end.toFixed(2)} s. It is outside the scored measures.`+
    (estimatedEnd?' The last measure’s end is estimated. Check it before accepting.':'');
  return {matches,note};
}
