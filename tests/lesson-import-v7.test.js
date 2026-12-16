import test from 'node:test';
import assert from 'node:assert/strict';
import {validateLesson} from '../js/lesson-import-data.js';

// Only the envelope is under test here. The host checks the GP and MIDI separately.
const payload=()=>({
  format:'gts-lesson',version:7,title:'Short practice',lessonUrl:'https://example.test/lesson',
  score:{fileName:'exercise.gp',base64:btoa('PK\x03\x04mock')},
  scorePulse:{version:1,reader:'a'.repeat(64),hash:'b'.repeat(64),pulse:{bars:[[1,3,4,4,4]],remove:[]}},
  recording:null,syncPoints:null,keepRecording:false
});
const recorded=()=>({...payload(),recording:{url:'https://example.test/clip.wav',label:'Take 1'},syncPoints:[[0,0,0,0],[1,2,0,0]]});
const reference=()=>{
  const {keepRecording,syncPoints,...lesson}=recorded();
  return {...lesson,recordingMode:'reference-only'};
};

test('only version 7 accepts the correction and it requires exactly one complete modified GP',()=>{
  const input=payload(),lesson=validateLesson(input);
  assert.deepEqual(lesson.scorePulse,input.scorePulse);
  input.scorePulse.pulse.bars[0][0]=2;
  assert.equal(lesson.scorePulse.pulse.bars[0][0],1);
  for(let version=1;version<=6;version++){
    assert.throws(()=>validateLesson({...payload(),version}),/version-7/);
  }
  for(const key of Object.keys(payload())){
    const partial=payload();delete partial[key];assert.throws(()=>validateLesson(partial));
  }
  for(const extra of ['timingPlan','draftTiming','proof','status','recordingMode','alternate','reader','pulse']){
    assert.throws(()=>validateLesson({...payload(),[extra]:null}));
  }
  for(const patch of [{keepRecording:true},{keepRecording:0},{syncPoints:[]},{score:null},{title:[]},
      {lessonUrl:['https://example.test']},{scorePulse:null},{recording:{kind:'local-choice'}}]){
    assert.throws(()=>validateLesson({...payload(),...patch}));
  }
  for(const patch of [{path:'local'},{fileName:'wrong.gpx'},{fileName:'wrong.xml'},
      {fileName:'../file.gp'},{fileName:['file.gp']},{base64:btoa('not a GP archive')}]){
    assert.throws(()=>validateLesson({...payload(),score:{...payload().score,...patch}}));
  }
});

test('a version 7 timed lesson never falls back to partial recording or timing recovery',()=>{
  const input=recorded(),lesson=validateLesson(input);
  assert.deepEqual(lesson.syncPoints,input.syncPoints);
  input.syncPoints[0][1]=1;
  assert.equal(lesson.syncPoints[0][1],0);
  for(const recording of [null,{}, {url:'javascript:0',label:'test'},
      {url:'https://example.test/a'}, {...recorded().recording,label:1},
      {...recorded().recording,kind:'local-choice'}, {...recorded().recording,url:['https://example.test/a']}]){
    assert.throws(()=>validateLesson({...recorded(),recording}));
  }
  for(const syncPoints of [null,[],[[0,0],[1,2]],[[0,0,0,0],[1,2,0,1]],[[0,1,0,0],[1,1,0,0]],
      [[0,0,0,0],[1,2,undefined,0]],[[0,0,0,0],[1,2,481,0]],new Array(3),Array(4097).fill(null)]){
    assert.throws(()=>validateLesson({...recorded(),syncPoints}));
  }
});

test('reference video in v7 retains the v6 resource boundary for links and local choices',()=>{
  const input=reference();
  assert.equal(validateLesson(input).recordingMode,'reference-only');
  assert.deepEqual(validateLesson({...input,recording:{kind:'local-choice'}}).recording,{kind:'local-choice'});
  for(const patch of [{recordingMode:'other'},{syncPoints:null},{keepRecording:false},{recording:null},
      {recording:{kind:'local-choice',id:'unexpected'}},{recording:{...input.recording,label:[]}}]){
    assert.throws(()=>validateLesson({...input,...patch}));
  }
});
