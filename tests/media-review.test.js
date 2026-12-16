import {test} from 'node:test';
import assert from 'node:assert/strict';
import {profileFingerprint,profileReview,rawTimingReview} from '../js/media-review.js';
import {recordingBeats} from '../js/recording-metronome.js';
import {mediaPracticeTime,setRecordingClock} from '../js/media-practice.js';
import {matchMediaProfile,validateProfile} from '../js/media-sync.js';

const source={kind:'local',fileName:'test.wav',size:100,lastModified:100,contentId:'b'.repeat(64)};
const points=[[0,0,0],[1,0,2000],[2,0,2008],[2,1,4008]].map(([barIndex,barPosition,millisecondOffset])=>({
  barIndex,barOccurence:0,barPosition,millisecondOffset
}));
const timeline={ticksPerQuarter:960,endTick:11520,tempoMap:[{tick:0,bpm:120,timeMs:0}],
  events:[{trackId:'0',startTick:0,endTick:3840,playbackMeasureIndex:0,notes:[{midi:60,attack:true}]}],
  measures:[0,1,2].map(i=>({measureNumber:i+1,playbackMeasureIndex:i,occurrence:1,startTick:i*3840,endTick:(i+1)*3840}))};
const context={source,durationMs:6000,timeline,scoreHash:'a'.repeat(64)};
const profile=validateProfile({...context,id:'123',scoreName:'Lesson',name:'Recording 1',points});

test('a live playhead keeps the first note at a boundary and does not grade an early timestamp',()=>{
  const media={preview:true,points,clock:{timeMs:1950,at:1000,playing:true}};
  const state={isPlaying:true,media,playbackSpeed:1};
  assert.equal(mediaPracticeTime(state,1049,0),1999);
  setRecordingClock(media,{sampleClock:()=>({at:1049,timeMs:2000})});
  assert.equal(mediaPracticeTime(state,1049,0),2000);
  assert.equal(mediaPracticeTime(state,1048,0),1999);
  media.clock.timeMs=2000;
  assert.equal(mediaPracticeTime(state,1048,0),2000,'an unchanged playhead stays at its seek target');
  media.clock.timeMs=1950;
  state.playbackSpeed=.75;
  assert.equal(mediaPracticeTime(state,1048,0),1999.25);
  media.clock.playing=false;
  assert.equal(mediaPracticeTime(state,1048,0),1950);
  media.clock.playing=true;
  setRecordingClock(media,{sampleClock:()=>({at:1049,timeMs:10234})});
  assert.equal(mediaPracticeTime(state,1048,0),1986,'do not sample across a seek');
  setRecordingClock(media,null);
  assert.equal(mediaPracticeTime(state,1048,0),1986);
});

test('the live clock cannot cross a pending count-in ahead of the transport',()=>{
  const media={preview:true,points:points.map(p=>({...p,millisecondOffset:p.millisecondOffset+2000})),
    clock:{timeMs:1980,at:1000,playing:true}};
  const state={isPlaying:true,mode:'realtime',countInAfterBreak:true,media,playbackTimeline:timeline};
  assert.equal(mediaPracticeTime(state,1025,0),1980,'interpolation waits for the count-in');
  setRecordingClock(media,{sampleClock:()=>({at:1025,timeMs:2005})});
  assert.equal(mediaPracticeTime(state,1025,0),1980,'a fresh audio sample also waits');
  state.countInAfterBreak=false;
  assert.equal(mediaPracticeTime(state,1025,0),2005,'without a count-in the first attack is due');
  state.countInAfterBreak=true;
  media.clock.timeMs=2000;
  assert.equal(mediaPracticeTime(state,1025,0),2005,'the host has now resumed');
});

test('saved timing checks the performed clock, played notes, timing points and recording',async()=>{
  const alignmentHash=await profileFingerprint(profile,timeline);
  const saved=validateProfile(JSON.parse(JSON.stringify({...profile,alignmentHash})));
  assert.equal(saved.alignmentHash,alignmentHash);
  assert.equal(matchMediaProfile([profile,saved],context.scoreHash,source),saved);
  assert.equal(matchMediaProfile([saved,profile],context.scoreHash,source,profile),profile);
  assert.equal(await profileReview(saved,context),'');
  const reviewed={...profile,alignmentHash:await profileFingerprint(profile,timeline,[3840])};
  assert.equal(await profileReview(reviewed,{...context,reviewCuts:[3840]}),'');
  assert.match(await profileReview(reviewed,{...context,reviewCuts:[7680]}),/changed/);
  assert.match(await profileReview(saved,{...context,reviewCuts:[3840]}),/changed/);
  assert.equal(await profileReview({...saved,name:'renamed'},{...context,source:{...source,fileName:'copy.wav'}}),'');
  assert.match(await profileReview(profile,context),/no verified match/);
  assert.match(await profileReview(saved,{...context,durationMs:5900}),/duration/);
  await assert.rejects(profileReview(saved,{...context,source:{...source,contentId:'c'.repeat(64)}}),/same recording/);
  await assert.rejects(profileReview(saved,{...context,source:{...source,contentId:undefined}}),/same recording/);
  await assert.rejects(profileReview(saved,{...context,scoreHash:'d'.repeat(64)}),/different score/);
  for(const change of [t=>t.measures[1].startTick++,t=>t.tempoMap[0].bpm++,
    t=>t.events[0].notes[0].midi++,t=>t.events[0].notes[0].endTick=1100,t=>t.events[0].trackId='1',
    t=>t.events[0].gracePitches=[59],t=>t.events[0].graceStartTick=40,t=>t.events[0].grace=true,
    t=>t.events[0].notes[0].hasVibrato=true,t=>t.events[0].notes[0].trillMidi=62,t=>t.events[0].notes[0].bendRange={min:60,max:62},
    t=>t.events[0].notes[0].playbackOnly=true,t=>t.events[0].notes[0].isDead=true]){
    const other=structuredClone(timeline);change(other);
    assert.match(await profileReview(saved,{...context,timeline:other}),/changed/);
  }
  const altered=structuredClone(saved);altered.points[0].millisecondOffset++;
  assert.match(await profileReview(altered,context),/changed/);
  assert.throws(()=>validateProfile({...saved,alignmentHash:'unverified'}),/fingerprint/);
});

test('raw original score timing requires listening even when bar counts match',()=>{
  const plain={fileName:'song.gp'},native={bytes:new TextEncoder().encode('BCFZ')};
  assert.match(rawTimingReview({fileName:'song.gpx'},timeline,points,true),/first note/);
  assert.match(rawTimingReview(native,timeline,points),/first note/);
  const mid=[...points,{barIndex:1,barOccurence:1,barPosition:0.5,millisecondOffset:2345}];
  assert.match(rawTimingReview(plain,timeline,mid),/pass 2.*2.345 s/);
  assert.equal(rawTimingReview(plain,timeline,mid,true),'');
});

test('a whole measure with compressed clicks and no attacks keeps its time, ties and any ringing tail',()=>{
  const ticks=Array.from({length:12},(_,i)=>i*960);
  const t=structuredClone(timeline);
  t.events.push({playbackMeasureIndex:1,startTick:3840,endTick:7680,notes:[{attack:false,midi:60}]});
  t.ambiguousHoldRanges=[{startTick:0,endTick:11520,openEnded:true}];
  const original=structuredClone({t,points});
  const times=(timeline,points,loop)=>recordingBeats(ticks,timeline,points,null,loop).map(b=>b.time);
  assert.deepEqual(times(t,points),[0,500,1000,1500,2008,2508,3008,3508]);
  assert.deepEqual(times(t,points,{startTick:3840,endTick:4800}),[]);
  assert.deepEqual({t,points},original);
  const normal=structuredClone(points);normal[2].millisecondOffset=3000;
  assert.equal(times(t,normal).length,12,'an ordinary rest keeps the click');
  const split=structuredClone(points);split.splice(2,0,{...points[1],barPosition:.5,millisecondOffset:2004});
  assert.equal(times(t,split).length,12,'a short inner interval is not a whole measure');
  t.events.at(-1).notes[0].attack=true;
  assert.equal(times(t,points).length,12,'never mute an attack');
});
