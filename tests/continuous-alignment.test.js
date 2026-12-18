import test from 'node:test';
import assert from 'node:assert/strict';
import {compileContinuousAlignment,continuousAlignment,filledGapTimes,isContinuousPlan} from '../js/continuous-alignment.js';
import {compileTimingPlan,planPositionAtTime,planTimeAtTick,REVIEWED_PASSAGES_FORMAT} from '../js/explanation-timing.js';
import {continuousSyncPoints,mediaTimeAtTick,pointTick,validateProfile} from '../js/media-sync.js';
import {profileFingerprint} from '../js/media-review.js';
import {practiceEvents} from '../js/media-practice.js';

const scoreSha256='a'.repeat(64), sourceSha256='b'.repeat(64), recordingId='audio-'+sourceSha256;
const originalPlaybackOrder=[1,2,3,2,3,4,5];
const timeline={ticksPerQuarter:100,endTick:2800,tempoMap:[{tick:0,timeMs:0,bpm:120}],
  events:[],ambiguousHoldEvidenceComplete:true,ambiguousHoldRanges:[],
  measures:originalPlaybackOrder.map((measureNumber,i)=>({measureNumber,occurrence:i===3||i===4?2:1,
    playbackMeasureIndex:i,startTick:400*i,endTick:400*(i+1)}))};

function performance(rows,overrides={},clock=timeline) {
  const musicalVisits=rows.map(([originalVisit,...times],i)=>{
    const {measureNumber,occurrence}=clock.measures[originalVisit-1];
    return {originalVisit,scoreMeasure:measureNumber,occurrence,visit:i+1,
      startSeconds:times[0],endSeconds:times.at(-1),
      anchors:times.map((seconds,j)=>({offset480:j*480/(times.length-1),seconds}))};
  });
  const plan={format:REVIEWED_PASSAGES_FORMAT,version:1,scoreSha256,sourceSha256,
    timingSha256:'c'.repeat(64),recordingId,originalPlaybackOrder,musicalVisits,intervals:[],
    repeatResolution:{kind:'unchanged',omittedOriginalVisits:[]},scoreOmissions:[],...overrides};
  return compileTimingPlan(plan,{timeline:clock,scoreSha256,recordingId:plan.recordingId,allowReviewed:true});
}

test('Continuous closes tiny seams and missing repeated bars, retaining attacks and both matched limits',()=>{
  const source=performance([[2,1,1.65,3],[3,3.107,5],[6,9,11]]);
  const {points,gaps}=continuousAlignment(source,timeline,12000);
  assert.deepEqual(gaps,[
    {after:2,before:3,missing:0,startMs:3000,endMs:3107,suspicious:false},
    {after:3,before:6,missing:2,startMs:5000,endMs:9000,suspicious:false}
  ]);
  assert.deepEqual(points.map(p=>p.millisecondOffset),[1000,1650,3107,5000,9000,11000]);
  assert.deepEqual(points.at(-1),{barIndex:3,barOccurence:0,barPosition:1,millisecondOffset:11000});
  const result=compileContinuousAlignment(points,source,timeline,12000);
  assert.ok(isContinuousPlan(result.plan));
  assert.equal(isContinuousPlan(source.plan),false);
  assert.deepEqual(result.visits.map(v=>[v.scoreMeasure,v.occurrence,v.startMs,v.endMs]),
    [[2,1,1000,3107],[3,1,3107,5000],[2,2,5000,7000],[3,2,7000,9000],[4,1,9000,11000]]);
  assert.equal(planTimeAtTick(result,600),1650);
  assert.equal(planPositionAtTime(result,3050).kind,'music');
  assert.equal(planPositionAtTime(result,999).kind,'before');
  assert.equal(planPositionAtTime(result,11000).kind,'after');
  assert.equal(planTimeAtTick(result,100),null);
  assert.equal(planTimeAtTick(result,2600),null);
  assert.equal(source.visits[0].endMs,3000);
  assert.equal(source.visits.length,3);
  const expectedEvents=timeline.measures.map(({startTick,endTick})=>({startTick,endTick,notes:[]}));
  const projected=practiceEvents({expectedEvents,playbackTimeline:timeline,media:{preview:true,timingPlan:result}});
  assert.deepEqual(projected.map(e=>e.startTimeMs),[1000,3107,5000,7000,9000]);
  assert.ok(projected.every(e=>!e.practiceBreakBefore));
});

test('a shared timestamp across omitted measures keeps the downbeat and fills from the previous distinct attack',()=>{
  const source=performance([[2,0,1,4],[5,4,6]]);
  const {points,gaps}=continuousAlignment(source,timeline,6000);
  assert.equal(gaps[0].missing,2);
  assert.equal(gaps[0].startMs,gaps[0].endMs);
  assert.deepEqual(points.map(p=>pointTick(p,timeline)),[400,600,1600,2000]);
  const result=compileContinuousAlignment(points,source,timeline,6000);
  assert.equal(planTimeAtTick(result,600),1000);
  assert.equal(planTimeAtTick(result,1600),4000);
  assert.deepEqual(result.visits.map(v=>v.startMs),[0,1600,2800,4000]);
});

test('single matched bar fits without free recording time at either edge',()=>{
  const source=performance([[4,0,1.25]]);
  const {points,gaps}=continuousAlignment(source,timeline,1250);
  assert.deepEqual(gaps,[]);
  assert.deepEqual(points.map(p=>[p.barIndex,p.barOccurence,p.barPosition]),[[1,1,0],[1,1,1]]);
  const result=compileContinuousAlignment(points,source,timeline,1250);
  assert.equal(result.visits.length,1);
  assert.equal(result.visits[0].originalVisit,4);
});

test('edited points compile to the same interpolated times and a serializable reviewed plan',()=>{
  const source=performance([[2,1,3],[6,9,11]]);
  const {points}=continuousAlignment(source,timeline,12000);
  points[0].millisecondOffset=750;
  points.at(-1).millisecondOffset=11400;
  points.push({barIndex:1,barOccurence:1,barPosition:.25,millisecondOffset:5403.5});
  const result=compileContinuousAlignment(points,source,timeline,12000);
  const restored=compileTimingPlan(JSON.parse(JSON.stringify(result.plan)),{
    timeline,scoreSha256,recordingId:result.plan.recordingId,allowReviewed:true,durationMs:12000});
  for(let tick=400;tick<=2400;tick+=25)
    assert.ok(Math.abs(planTimeAtTick(restored,tick)-mediaTimeAtTick(points,timeline,tick))<1e-8);
  const fresh=continuousAlignment(restored,timeline,12000);
  assert.equal(fresh.gaps.length,0);
  assert.deepEqual(compileContinuousAlignment(fresh.points,restored,timeline,12000).plan,restored.plan);
});

test('gap review follows a group shift and interpolated measures with a shared timestamp',()=>{
  const source=performance([[2,1,3],[3,3.107,5],[6,5,7]]);
  const {points,gaps}=continuousAlignment(source,timeline,12000);
  const moved=points.map(p=>({...p,millisecondOffset:p.millisecondOffset+1000}));
  const compiled=compileContinuousAlignment(moved,source,timeline,12000);
  const [pause,missing]=filledGapTimes({compiled,gaps});
  assert.deepEqual([pause.startMs,pause.endMs],[4000,4107]);
  assert.equal(missing.startMs,compiled.visits[2].startMs);
  assert.equal(missing.endMs,6000);
  assert.ok(missing.startMs<missing.endMs);
});

test('jump review distinguishes another take from long phrases at the surrounding tempo',()=>{
  const check=(rows,clock=timeline)=>continuousAlignment(performance(rows,{},clock),clock,1000000).gaps[0].suspicious;
  assert.equal(check([[2,41.87,43.6],[3,865.52,868.01]]),true);
  assert.equal(check([[2,41.87,43.6],[4,865.52,868.01]]),true);
  assert.equal(check([[2,1,3],[3,7,9]]),false);
  assert.equal(check([[1,0,5],[7,30,35]]),false);
  const slower={...timeline,tempoMap:[...timeline.tempoMap,{tick:400,bpm:30,timeMs:2000},{tick:2400,bpm:120,timeMs:42000}]};
  assert.equal(check([[1,0,2],[7,42,44]],slower),false);
});

test('saved performance fingerprints protect the original matches and sparse editable points',async()=>{
  const source=performance([[2,1,3],[6,9,11]]);
  const {points}=continuousAlignment(source,timeline,12000);
  const {plan}=compileContinuousAlignment(points,source,timeline,12000);
  const profile=validateProfile({id:'example',name:'Performance',source:{kind:'embedded'},durationMs:12000,
    scoreHash:scoreSha256,timingPlan:plan,continuous:{original:source.plan,points}});
  const restored=validateProfile(JSON.parse(JSON.stringify(profile)));
  const hash=await profileFingerprint(profile,timeline);
  assert.equal(await profileFingerprint(restored,timeline),hash);
  assert.deepEqual(compileContinuousAlignment(restored.continuous.points,source,timeline,12000).plan,restored.timingPlan);
  const edited=structuredClone(profile);
  edited.continuous.points[1].millisecondOffset++;
  assert.notEqual(await profileFingerprint(edited,timeline),hash);
  const tampered=structuredClone(profile);
  tampered.continuous.original.timingSha256='d'.repeat(64);
  assert.throws(()=>validateProfile(tampered),/does not match/);
});

test('bounded edits cannot widen the score range, delete its limits or cross another point',()=>{
  const source=performance([[2,1,3],[6,9,11]]);
  const {points}=continuousAlignment(source,timeline,12000);
  const check=edited=>compileContinuousAlignment(edited,source,timeline,12000);
  assert.throws(()=>check(points.slice(1)),/boundaries/);
  assert.throws(()=>check(points.slice(0,-1)),/boundaries/);
  assert.throws(()=>check([...points,{...points[0],barIndex:0,millisecondOffset:0}]),/boundaries/);
  assert.throws(()=>check([...points,{...points.at(-1),barIndex:4,millisecondOffset:12000}]),/boundaries/);
  assert.throws(()=>check([...points,{...points[0],barPosition:.5,millisecondOffset:4000}]),/move forward/);
  assert.throws(()=>check([...points.slice(0,-1),{...points.at(-1),millisecondOffset:13000}]),/beyond/);
});

test('imported timing and deliberately marked breaks are never treated as missing audio matches',()=>{
  const rows=[[2,1,3],[3,4,6]];
  const imported=performance(rows,{recordingId:'external-lesson'});
  assert.throws(()=>continuousAlignment(imported,timeline,7000),/Auto-sync/);
  const after={visit:1,originalVisit:2,scoreMeasure:2,occurrence:1};
  const before={visit:2,originalVisit:3,scoreMeasure:3,occurrence:1};
  const interval={id:'manual-break-1',kind:'explanation',label:'Break',boundary:{after,before},startSeconds:3,endSeconds:4};
  const manual=performance(rows,{intervals:[interval]});
  assert.throws(()=>continuousAlignment(manual,timeline,7000),/marked breaks/);
  assert.throws(()=>continuousSyncPoints(manual,timeline,7000),/marked breaks/);
  const auto=performance(rows,{intervals:[{...interval,id:'gap-1'}]});
  const {points}=continuousAlignment(auto,timeline,7000);
  assert.throws(()=>compileContinuousAlignment(points,manual,timeline,7000),/marked breaks/);
  assert.deepEqual(compileContinuousAlignment(points,auto,timeline,7000).intervals,[]);
});
