import test from 'node:test';
import assert from 'node:assert/strict';
import {validateLesson,soundslicePoints,fittedSoundslicePoints,validateRecordingFile,lessonTimelineKey} from '../js/lesson-import-data.js';
import {repeatFixture,repeatCases} from './media-repeat-fixtures.js';
import {pointTick} from '../js/media-sync.js';
import {readLessonTab,readTabAttachment} from '../js/text-tab-library.js';
import {fingerprint} from '../js/file-sha256.js';

test('prepared TAB source stays bound to the selected score and reuses original MIDI bytes',async()=>{
  const score={fileName:'Study.musicxml',bytes:new TextEncoder().encode('<score-partwise/>')};
  const source={title:'Study',text:'[Intro]\n[Verse]',tuning:'auto',capo:'0',passage:'0:1',mode:'written',
    scoreSha256:await fingerprint(score.bytes)};
  const attachment=await readLessonTab(source,score);
  assert.equal(attachment.textTab.passage,'0:1');
  assert.equal(attachment.textTab.text,source.text);
  const midi=Buffer.from('4d546864000000060000000100604d54726b000000140090405048804000009042501880420000ff2f00','hex');
  const timed={...source,mode:'timed',midi:{fileName:'Study.mid',base64:midi.toString('base64')}};
  const saved=await readLessonTab(timed,score);
  const reopened=await readTabAttachment({...score,textTab:saved.textTab},saved.bytes);
  assert.deepEqual(Buffer.from(reopened.midi.bytes),midi);
  const original={fileName:'Study.mid',bytes:midi};
  const raw={...source,mode:'original',scoreSha256:await fingerprint(midi)};
  const single=await readLessonTab(raw,original);
  assert.equal(single.bytes,undefined);
  assert.equal((await readTabAttachment({...original,textTab:single.textTab})).midi.bytes,midi);
  await assert.rejects(readLessonTab({...raw,midi:timed.midi},original));
  for(const extra of [{scoreSha256:'0'.repeat(64)},{passage:'0:3'},{mode:'timed'},{mode:'original'},{autoplay:true}])
    await assert.rejects(readLessonTab({...source,...extra},score));
});

const payload=()=>({format:'gts-lesson',version:1,title:'Lesson',lessonUrl:'https://truefire.com/lesson/v32684',score:{fileName:'test.gp5',base64:btoa('test score')},recording:null,syncPoints:null});
test('lesson payload validation rejects unsupported versions, dangerous names, URLs and bytes',()=>{
  assert.equal(new TextDecoder().decode(validateLesson(payload()).score.bytes),'test score');
  for(const edit of [p=>p.version=99,p=>p.score.fileName='../test.gp5',p=>p.score.fileName='page.html',p=>p.score.base64='bad!',p=>p.lessonUrl='javascript:alert(1)',p=>p.recording={url:'https://user:secret@example.com/clip.mp4'},p=>p.syncPoints=[[0,1],[96,200]]]) {
    const p=payload();edit(p);assert.throws(()=>validateLesson(p));
  }
});
test('ordinary lessons accept both MIDI filename extensions and preserve original bytes',()=>{
  const bytes=Buffer.from('4d546864000000060000000101e04d54726b0000000400ff2f00','hex');
  for(const fileName of ['study.mid','study.MIDI']){
    const score={fileName,base64:bytes.toString('base64')};
    for(const version of [2,3]){
      const recording=version===3?{kind:'local-choice'}:null;
      const lesson=validateLesson({...payload(),version,score,recording});
      assert.equal(lesson.score.fileName,fileName);
      assert.deepEqual(Buffer.from(lesson.score.bytes),bytes);
      assert.deepEqual(lesson.recording,recording);
    }
    for(const version of [1,4,5,6,7,8])assert.throws(()=>validateLesson({...payload(),version,score}),/MIDI/);
    for(const bad of [bytes.subarray(0,10),bytes.subarray(0,22),Buffer.from('not midi'),Buffer.concat([bytes,Buffer.of(1)])]){
      assert.throws(()=>validateLesson({...payload(),version:2,score:{fileName,base64:bad.toString('base64')}}),/MIDI/);
    }
    assert.throws(()=>validateLesson({...payload(),version:2,score:{...score,fileName:'../study.mid'}}));
  }
});

test('version 2 supports explicit partial updates while rejecting empty or ambiguous operations',()=>{
  const p={...payload(),version:2,score:null,recording:{url:'https://example.com/clip.mp4'},keepRecording:false};
  assert.equal(validateLesson(p).score,null);
  const timing={...p,recording:null,syncPoints:[[0,1],[4,10]]};
  assert.equal(validateLesson(timing).keepRecording,true);
  assert.throws(()=>validateLesson({...p,recording:null}));
  assert.throws(()=>validateLesson({...p,keepRecording:'yes'}));
  assert.equal(validateLesson({...payload(),version:2,keepRecording:true}).keepRecording,true);
});

test('invalid timing can be reviewed with valid resources while retaining bounded original evidence',()=>{
  const invalid=[[[0,2],[4,1]],[[1,0],[4,10]],[[0,0],[4,'later']],[]];
  for(const version of [1,2,3])for(const syncPoints of invalid) {
    const p={...payload(),version,recording:{url:'https://example.com/clip.mp4'},syncPoints};
    const result=validateLesson(p);
    assert.equal(result.score.fileName,'test.gp5');assert.equal(result.recording.url,p.recording.url);
    assert.equal(result.syncPoints,null);assert(result.timingWarning);
    assert.deepEqual(result.rejectedSyncPoints,syncPoints);
    assert.notEqual(result.rejectedSyncPoints,syncPoints);
  }
  const rejected=[[0,2],[4,1]],result=validateLesson({...payload(),version:2,syncPoints:rejected});
  rejected[0][1]=99;assert.equal(result.rejectedSyncPoints[0][1],2,'review evidence does not alias the source array');
  const valid=validateLesson({...payload(),recording:{url:'https://example.com/clip.mp4'},syncPoints:[[0,1],[4,10]]});
  assert.equal(valid.timingWarning,undefined);assert.equal(valid.rejectedSyncPoints,undefined);
});

test('timing recovery never bypasses version, resource, retention or empty-update validation',()=>{
  const base={...payload(),version:2,recording:{url:'https://example.com/clip.mp4'},syncPoints:[[0,3],[4,2]]};
  for(const edit of [p=>p.version=99,p=>p.score.fileName='../bad.gp',p=>p.score.base64='bad!',
    p=>p.lessonUrl='javascript:alert(1)',p=>p.recording.url='https://user:secret@example.com/clip.mp4',
    p=>p.keepRecording='yes',p=>p.recording={kind:'local-choice',path:'secret.wav'}]) {
    const p=structuredClone(base);edit(p);assert.throws(()=>validateLesson(p));
  }
  assert.throws(()=>validateLesson({...payload(),syncPoints:[]}),/selected recording/);
  assert.throws(()=>validateLesson({...base,score:null,recording:null,syncPoints:null}),/Select a score/);
  const timingOnly=validateLesson({...base,score:null,recording:null});
  assert.equal(timingOnly.keepRecording,true);assert(timingOnly.timingWarning);
  assert.equal(validateLesson({...base,version:3,recording:{kind:'local-choice'}}).recording.kind,'local-choice');
});

test('rejected timing does not retain oversized or nested data',()=>{
  for(const syncPoints of [Array(4097).fill([0,0]),[[0,'x'.repeat(65)],[4,10]],[[0,{nested:true}],[4,10]],{points:[[0,0],[4,10]]}]) {
    const result=validateLesson({...payload(),version:2,syncPoints});
    assert.equal(result.syncPoints,null);assert(result.timingWarning);assert.equal(result.rejectedSyncPoints,null);
  }
});
test('Soundslice conversion maps native expanded repeats/jumps, fractions and terminal endpoints without mutation',()=>{
  for(const spec of repeatCases) {
    const {timeline}=repeatFixture(spec),n=timeline.measures.length;
    const source=[[0,1],[1,2,240],[n,20]],copy=structuredClone(source);
    const result=soundslicePoints(source,timeline,21000);
    assert.deepEqual(source,copy);
    assert.equal(pointTick(result[1],timeline),(timeline.measures[1].startTick+timeline.measures[1].endTick)/2);
    assert.equal(pointTick(result.at(-1),timeline),timeline.endTick);
    assert.equal(result.at(-1).barOccurence,timeline.measures.at(-1).occurrence-1);
  }
});
test('explicit fit compresses seconds from zero without changing repeated visits, fractions or original rows',()=>{
  for(const spec of repeatCases){
    const {timeline}=repeatFixture(spec),n=timeline.measures.length;
    const rows=[[0,1],[1,4,240],[n-1,20,480]],original=structuredClone(rows);
    const raw=soundslicePoints(rows,timeline);
    const fitted=fittedSoundslicePoints(rows,timeline,15000,15);
    assert.deepEqual(fitted,raw.map(point=>({...point,millisecondOffset:point.millisecondOffset*.75})));
    assert.deepEqual(rows,original);
    assert.throws(()=>soundslicePoints(rows,timeline,15000),/beyond/);
    for(const ms of [0,-1,NaN,Infinity,19999,20000,30000])assert.throws(()=>fittedSoundslicePoints(rows,timeline,ms));
    assert.throws(()=>fittedSoundslicePoints(rows,timeline,15000,15.02),/changed/);
    for(const broken of [[[0,0],[n-1,20]],[[0,0],[n,20,0,1]],[[0,0],[n,20],[0,30]],[[0,0],[n,86401]]])
      assert.throws(()=>fittedSoundslicePoints(broken,timeline,15000));
  }
  for(const version of [1,2,3,4,5,6,7]){
    assert.throws(()=>validateLesson({...payload(),version,timingFit:{version:1}}),/version-8/);
  }
});

test('timing mismatches and unsupported playhead semantics fail before anchors are applied',()=>{
  const {timeline}=repeatFixture();const n=timeline.measures.length;
  for(const data of [[[0,1],[96,200]],[[0,1],[n,20,240]],[[0,1],[n,20,0,1]],[[0,1],[n,20],[n+1,21]],[[0,1],[0,2,480],[1,3],[n,20]]])
    assert.throws(()=>soundslicePoints(data,timeline,21000));
  assert.throws(()=>soundslicePoints([[0,1],[n,22]],timeline,21000));
  assert.equal(soundslicePoints([[0,1],[n-1,20,480]],timeline,21000).at(-1).barPosition,1);
});

test('Blue Nova timing preserves its nonzero start and terminal anchor across 64 performance measures',()=>{
  const measures=Array.from({length:64},(_,i)=>({measureNumber:i+1,occurrence:1,startTick:i*3840,endTick:(i+1)*3840}));
  const timeline={measures,endTick:64*3840};
  const result=soundslicePoints([[0,7.932401116538729,0,0],[63,133.861,0,0],[64,135.97788300000013,0,0]],timeline,140000);
  for(const [i,time] of [7932.401116538729,133861,135977.883].entries())assert(Math.abs(result[i].millisecondOffset-time)<0.000001);
  assert.equal(pointTick(result[0],timeline),0);assert.equal(pointTick(result.at(-1),timeline),timeline.endTick);
});


test('version 3 local-choice requests carry no path/bytes and preserve older receiver contracts',()=>{
  const local={...payload(),version:3,score:null,recording:{kind:'local-choice'},syncPoints:[[0,1],[4,10]],keepRecording:false};
  assert.deepEqual(validateLesson(local).recording,{kind:'local-choice'});assert.equal(validateLesson(local).keepRecording,false);
  for(const edit of [p=>p.version=2,p=>p.keepRecording=true,p=>p.recording.url='file:///private.wav',p=>p.recording.base64='data',p=>p.recording.kind='local']){
    const p=structuredClone(local);edit(p);assert.throws(()=>validateLesson(p));
  }
  assert.equal(validateLesson(payload()).score.fileName,'test.gp5');
  assert.throws(()=>validateLesson({...local,recording:null,syncPoints:null}));
});
test('review accepts nonempty local media files while rejecting missing/empty/nonmedia choices',()=>{
  const file=new File(['wave'],'recording.wav',{type:'audio/wav',lastModified:1234});assert.equal(validateRecordingFile(file),file);
  assert.equal(validateRecordingFile(new File(['media'],'recording.mp4')).name,'recording.mp4');
  for(const file of [null,{name:'fake.wav',size:10},new File([],'empty.wav'),new File(['text'],'notes.txt',{type:'text/plain'})])assert.throws(()=>validateRecordingFile(file));
});

test('lesson timeline snapshots accept equivalent rebuilds but detect changed repeat mapping, ticks and tempo',()=>{
 const {timeline}=repeatFixture(),key=lessonTimelineKey(timeline);assert.notEqual(key,null);
 assert.equal(lessonTimelineKey(structuredClone(timeline)),key);
 for(const mutate of [t=>t.endTick++,t=>t.ticksPerQuarter++,t=>t.measures[0].measureNumber++,t=>t.measures[0].occurrence++,t=>t.measures[0].playbackMeasureIndex++,t=>t.measures[0].startTick++,t=>t.measures[0].endTick++,t=>t.tempoMap[0].tick++,t=>t.tempoMap[0].bpm++,t=>t.tempoMap[0].timeMs++,t=>t.measures.reverse()]){const changed=structuredClone(timeline);mutate(changed);assert.notEqual(lessonTimelineKey(changed),key);}
 timeline.measures[0].endTick++;assert.notEqual(lessonTimelineKey(timeline),key,'snapshot also catches in-place changes');
 for(const invalid of [null,{}, {...timeline,measures:[]},{...timeline,tempoMap:[]},{...timeline,endTick:NaN}])assert.equal(lessonTimelineKey(invalid),null);
});
