// Continuous audio analysis has two views of the same performance. Points are
// editable. A bounded visit plan keeps the transport and grading inside the
// matched score passage, including when the score has extra bars at either end.
import {continuousSyncPoints,pointTick,validatePoints} from './media-sync.js';
import {compileTimingPlan,REVIEWED_PASSAGES_FORMAT} from './explanation-timing.js';
import {tickToTimeMs} from './score-playback.js';

export function isContinuousPlan(plan) {
  return Boolean(plan?.format===REVIEWED_PASSAGES_FORMAT && plan.sourceSha256 &&
    plan.recordingId==='continuous-'+plan.sourceSha256);
}

function checkPerformance(compiled) {
  const plan=compiled?.plan;
  if(!plan?.sourceSha256 || plan.recordingId!=='audio-'+plan.sourceSha256 && !isContinuousPlan(plan))
    throw Error('Continuous timing requires a performance matched by Auto-sync.');
  if(!compiled.visits.length)throw Error('Match at least one measure first.');
  if(plan.intervals?.some(i=>i.id.startsWith('manual-break-')) || plan.scoreOmissions?.length ||
      plan.repeatResolution.omittedOriginalVisits.length)
    throw Error('Keep timed measures to preserve the marked breaks or skipped measures.');
}

// A long missing phrase can be ordinary music. Compare the recorded gap with
// its written length at the slower of the two neighboring performance tempos.
// Allow for a hold of at least eight seconds or three local bars. A larger
// jump might connect different takes and needs review before filling.
function suspiciousJump(left,right,timeline) {
  const gap=right.startMs-left.endMs;
  if(gap<=8000)return false;
  const written=(start,end)=>tickToTimeMs(timeline,end)-tickToTimeMs(timeline,start);
  const rate=v=>(v.endMs-v.startMs)/written(v.startTick,v.endTick);
  const expected=written(left.endTick,right.startTick)*Math.max(rate(left),rate(right));
  const local=Math.min(left.endMs-left.startMs,right.endMs-right.startMs);
  return gap>Math.max(3*expected,expected+Math.max(8000,3*local));
}

export function continuousAlignment(compiled,timeline,durationMs) {
  checkPerformance(compiled);
  const points=continuousSyncPoints(compiled,timeline,durationMs,{estimateEdges:false});
  const gaps=[];
  for(let i=1;i<compiled.visits.length;i++){
    const left=compiled.visits[i-1],right=compiled.visits[i];
    const missing=right.originalVisit-left.originalVisit-1;
    if(missing || right.startMs>left.endMs)gaps.push({
      after:left.originalVisit,before:right.originalVisit,missing,
      startMs:left.endMs,endMs:right.startMs,suspicious:suspiciousJump(left,right,timeline)
    });
  }
  return {points,gaps};
}

// Keep review and highlighting attached to the edited measure boundaries.
// Missing bars occupy the whole interpolated span. A short pause between
// consecutive matches belongs to the end of the preceding bar.
export function filledGapTimes({gaps,compiled}) {
  const visits=compiled.visits,first=visits[0].originalVisit;
  return gaps.map(gap=>{
    const left=visits[gap.after-first],right=visits[gap.before-first];
    const startMs=gap.missing?left.endMs:Math.max(left.startMs,right.startMs-(gap.endMs-gap.startMs));
    return {...gap,startMs,endMs:right.startMs};
  });
}

export function compileContinuousAlignment(points,compiled,timeline,durationMs) {
  checkPerformance(compiled);
  const first=compiled.visits[0],last=compiled.visits.at(-1);
  const anchors=validatePoints(points,timeline,durationMs).map(p=>({
    tick:pointTick(p,timeline),seconds:p.millisecondOffset/1000,offset480:p.barPosition*480
  }));
  if(anchors.length<2 || anchors[0].tick!==first.startTick || anchors.at(-1).tick!==last.endTick)
    throw Error('Keep the first and last matched measure boundaries. Move their recording times or edit timed measures.');

  // Walk both ordered lists once. Retain each explicit point and calculate
  // any missing bar lines between its nearest neighbors just as flat points
  // do. Reuse each end time verbatim as the next start to avoid tiny seams.
  let index=1,startSeconds=anchors[0].seconds;
  const musicalVisits=[];
  for(let n=first.originalVisit;n<=last.originalVisit;n++){
    const {measureNumber,occurrence,endTick}=timeline.measures[n-1];
    const inside=[{offset480:0,seconds:startSeconds}];
    while(anchors[index].tick<endTick){
      const {offset480,seconds}=anchors[index++];
      inside.push({offset480,seconds});
    }
    const a=anchors[index-1],b=anchors[index];
    const endSeconds=b.tick===endTick ? b.seconds :
      a.seconds+(b.seconds-a.seconds)*(endTick-a.tick)/(b.tick-a.tick);
    if(b.tick===endTick)index++;
    inside.push({offset480:480,seconds:endSeconds});
    musicalVisits.push({visit:musicalVisits.length+1,originalVisit:n,scoreMeasure:measureNumber,
      occurrence,startSeconds,endSeconds,anchors:inside});
    startSeconds=endSeconds;
  }
  const {scoreSha256,sourceSha256,timingSha256,originalPlaybackOrder}=compiled.plan;
  const recordingId='continuous-'+sourceSha256;
  return compileTimingPlan({format:REVIEWED_PASSAGES_FORMAT,version:1,scoreSha256,sourceSha256,
    timingSha256,recordingId,originalPlaybackOrder,musicalVisits,intervals:[],scoreOmissions:[],
    repeatResolution:{kind:'unchanged',omittedOriginalVisits:[]}},
    {timeline,scoreSha256,recordingId,durationMs,allowReviewed:true});
}
