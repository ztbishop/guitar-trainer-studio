import test from 'node:test';
import assert from 'node:assert/strict';
import {WaitSession} from '../js/wait-session.js';
import {WaitController} from '../js/wait-controller.js';
import {refreshHeldEvidence,supportedHeldTone} from '../js/wait-chord-gesture.js';
import {AppState} from '../js/app-state.js';
import {initMidiRouter,setActiveMidiInput,clearActiveMidiNotes} from '../js/midi-router.js';
import {startMidiCapture,stopMidiCapture,midiCaptureReport,captureFeedbackView} from '../js/midi-capture.js';

const chord=(id='a',pitches=[45,55,60,64])=>({id,startTick:0,stringCount:6,notes:pitches.map((midi,i)=>({id:`${id}:${i}`,midi,string:[6,4,3,2][i]}))});
const on=(midi,channel,at)=>({type:'note-on',midi,channel,stringHint:channel,at});
const release=(s,midi,channel)=>s.noteOff({midi,channel});
function play(s,index,pitches=[45,55,60,64],start=0) {
  return pitches.map((p,i)=>s.noteOn(index,on(p,[6,4,3,2][i],start+i*20)));
}
function repeated(options={}) {
  const s=new WaitSession([chord(),chord('b'),chord('c')],{hex:true,...options});
  play(s,0);for(const [p,c] of [[45,6],[55,4],[60,3]])release(s,p,c);
  play(s,1,[45,55,60],500);return s;
}

test('Two in Wait accepts three verified held tones directly before a written X',()=>{
  for(const hex of [false,true])for(const chordMode of ['collect','together']){
    const rake={...chord('x'),isPercussive:true};
    const s=new WaitSession([chord(),chord('b'),rake],{hex,chordMode,heldNoteTolerance:'two'});
    play(s,0);
    assert.equal(s.settle(1,700),null);
    release(s,64,2);s.noteOn(1,on(64,2,500));
    assert.equal(supportedHeldTone(s.events,s.records,s.held,1,700,{hex,realtime:true,chordWindowMs:200,heldNoteTolerance:'two'}),null);
    assert.equal(s.settle(1,700)?.complete,true);
    assert.equal(s.stats().supportedHeld,3);
    assert.equal(s.records[2].slots[0].hit,false);
    assert.equal(s.noteOn(2,on(49,5,800)).complete,true);
  }
});

test('pre-X allowance still requires the ringing pitches and honors lower settings and practice breaks',()=>{
  for(const scenario of ['released','wrong','one','off','break','pitched']){
    const next={...chord('next'),isPercussive:scenario!=='pitched',practiceBreakBefore:scenario==='break'};
    const s=new WaitSession([chord(),chord('b'),next],{hex:true,heldNoteTolerance:['one','off'].includes(scenario)?scenario:'two'});
    play(s,0);release(s,64,2);s.noteOn(1,on(64,2,500));
    if(scenario==='released')release(s,45,6);
    if(scenario==='wrong')s.noteOn(1,on(40,6,510));
    assert.equal(s.settle(1,700),null,scenario);
  }
});

function pairBeforeX(hex,mode,issue=''){
  const events=[chord(),chord('b'),{...chord('x'),isPercussive:issue!=='no X'},chord('c')];
  events.forEach((event,i)=>{
    event.startTick=480*i;
    if(!hex){delete event.stringCount;event.notes.forEach(n=>delete n.string);}
  });
  if(issue==='break')events[2].practiceBreakBefore=true;
  if(issue==='mixed')events[2].mixedTracks=true;
  if(issue==='different')events[1].notes[2].midi++;
  const c=new WaitController({acquire(){},hold(){},release(){},finish(){}});
  c.configure(events,1920,hex,false,{mode,windowMs:200,groupChordStrums:issue!=='ungrouped',
    ringingBeforeRake:issue!=='disabled',heldNoteTolerance:['one','two'].includes(issue)?issue:'three'});
  c.start();
  const send=(midi,string,at,type='note-on')=>c.noteOn({type,midi,at,channel:hex?string:1,
    ...(hex?{stringHint:string}:{})});
  const off=(midi,string,at)=>send(midi,string,at,'note-off');
  if(issue==='prior wrong')send(47,6,0);
  send(45,issue==='wrong held string'?5:6,10);send(55,4,20);send(60,3,30);send(64,2,40);
  off(64,2,494);send(64,2,500);
  off(60,3,506);off(55,4,528);send(55,issue==='wrong fresh string'?5:4,issue==='spread'?581:532);
  if(issue==='released')off(45,6,580);
  if(issue==='short')off(55,4,580);
  if(issue==='wrong')send(61,3,580);
  if(issue==='late pitch')send(60,3,590);
  return c;
}

for(const hex of [false,true])for(const mode of ['collect','together']){
  test(`Wait ${hex?'Hex':'Poly'} ${mode} keeps two fresh notes and one ringing note before X`,()=>{
    const c=pairBeforeX(hex,mode,'two');
    c.advance(699);assert.equal(c.index,1);
    assert.equal(c.session.stats().missed,0);
    c.advance(700);assert.equal(c.index,2);
    const r=c.session.feedbackHistory()[1];
    assert.equal(r.outcome,'partial-before-rake');
    assert.equal(r.unconfirmedMidi,60);
    assert.deepEqual(r.supportedHeldNotes.map(n=>n.midi),[45]);
    assert.equal(c.session.stats().correct,7);
    assert.equal(c.session.stats().missed,1);
    c.advance(900);assert.equal(c.index,2);
    assert.equal(c.session.records[2].slots[0].hit,false);
    c.noteOn(on(49,hex?5:1,920));assert.equal(c.index,3);
  });
  test(`Wait ${hex?'Hex':'Poly'} ${mode} requires a verified pitch and a clean repeat for the pre-X pair`,()=>{
    for(const issue of ['one','disabled','ungrouped','break','mixed','different','no X','released','short',
        'spread','wrong','prior wrong',...(hex?['wrong held string','wrong fresh string']:[])]){
      const c=pairBeforeX(hex,mode,issue);
      c.advance(700);
      assert.equal(c.index,1,issue);
      assert.equal(c.session.stats().missed,0,issue);
      assert.equal(c.session.stats().supportedHeld??0,0,issue);
    }
    const c=pairBeforeX(hex,mode,'late pitch');
    c.advance(700);
    assert.equal(c.index,2);
    assert.equal(c.session.stats().correct,8);
    assert.equal(c.session.stats().missed,0);
  });
}

test('a later Hex attack on the written string supplies ringing evidence without another hit',()=>{
  const s=new WaitSession([chord(),chord('b')],{hex:true,heldNoteTolerance:'two',extraStringTolerance:'all'});
  s.noteOn(0,on(45,6,0));
  s.noteOn(0,on(55,3,12));
  assert.equal(s.noteOn(0,on(55,4,21)).type,'ignored-collected-tone');
  assert.equal(s.stats().correct,2);
  release(s,55,3);
  s.noteOn(0,on(60,3,31));s.noteOn(0,on(64,2,40));
  release(s,64,2);release(s,60,3);
  s.noteOn(1,on(64,2,372));s.noteOn(1,on(60,3,387));
  assert.equal(s.settle(1,572)?.complete,true);
  assert.deepEqual(s.feedbackHistory()[1].supportedHeldNotes.map(n=>[n.midi,n.channel]).sort(),
    [[45,6],[55,4]]);
});

test('cross-channel refresh needs the written string and an unambiguous pitch across all slots',()=>{
  const slot={midi:55,string:4,channel:3,hit:true};
  refreshHeldEvidence({slots:[slot]},on(55,2,20),20,true);
  assert.equal(slot.heldRefresh,undefined);
  refreshHeldEvidence({slots:[slot,{midi:55,string:5,hit:false}]},on(55,4,21),21,true);
  assert.equal(slot.heldRefresh,undefined);
});

test('three fresh tones plus a still-held previous E recognize a repeated Hex chord after the late-note gap',()=>{
  const s=repeated();assert.equal(s.settle(1,699),null);
  const result=s.settle(1,700);assert.equal(result.type,'supported-held-tone');assert.equal(result.complete,true);
  assert.equal(s.stats().supportedHeld,1);assert.equal(s.stats().wrong,0);assert.equal(s.stats().correct,8);
  assert.deepEqual(s.feedbackHistory()[1].supportedHeldNotes,[{midi:64,channel:2,noteIds:['b:3'],evidence:'held',freshAttack:false}]);
  assert.equal(s.settle(1,701),null,'settlement cannot advance twice');
});

test('held support never progresses without fresh evidence and cannot chain indefinitely',()=>{
  const s=repeated();s.settle(1,700);
  for(const [p,c] of [[45,6],[55,4],[60,3]])release(s,p,c);
  play(s,2,[45,55,60],1000);assert.equal(s.settle(2,1200),null);
  const idle=new WaitSession([chord(),chord('b')],{hex:true});play(idle,0);
  assert.equal(idle.settle(1,10000),null);
  release(idle,45,6);idle.noteOn(1,on(45,6,11000));assert.equal(idle.settle(1,12000),null);
});

for(const mode of ['release','replacement','bend','wrong'])test(`${mode} invalidates the proposed held tone before settlement`,()=>{
  const s=repeated();
  if(mode==='release')release(s,64,2);
  if(mode==='replacement'||mode==='wrong')s.noteOn(1,on(65,2,570));
  if(mode==='bend')s.pitchBend({channel:2,bendValue:2048});
  assert.equal(s.settle(1,700),null);
  assert.equal(s.stats().supportedHeld,0);
  if(mode==='wrong') {
    assert.equal(s.records[1].wrongNotes[0].midi,65);
    assert.equal(s.noteOn(1,on(64,2,720)).complete,true);
    assert.equal(s.stats().wrong,1);
  }
});

test('measure-4 fret 7 remains wrong even when fret 6 from the prior Bm chord is still held',()=>{
  const pitches=[47,57,62,65],s=new WaitSession([chord('a',pitches),chord('b',pitches)],{hex:true});
  play(s,0,pitches);play(s,1,pitches.slice(0,3),500);
  assert.equal(s.settle(1,599),null);s.noteOn(1,on(66,2,590));
  assert.equal(s.settle(1,700),null);assert.equal(s.records[1].wrongNotes[0].midi,66);
  s.noteOn(1,on(65,2,720));assert.equal(s.feedbackHistory()[1].outcome,'completed-with-errors');
});

test('new chords, first targets, unsupported strings and two missing tones stay attack-based',()=>{
  for(const options of [{hex:false},{chordMode:'together'}])assert.equal(repeated(options).settle(1,700).complete,true);
  for(const mutate of [s=>s.events[1].stringCount=7,s=>s.records[1].slots[0].midi=46,s=>s.records[1].slots[1].hit=false,s=>s.events[0].isPercussive=true]) {
    const s=repeated();mutate(s);assert.equal(s.settle(1,700),null);
  }
  const first=new WaitSession([chord()],{hex:true});play(first,0,[45,55,60]);assert.equal(first.settle(0,1000),null);
});

test('fresh notes must belong to one short multi-channel gesture; arpeggios and reused channels do not supply support',()=>{
  const s=new WaitSession([chord(),chord('b')],{hex:true});play(s,0);
  s.noteOn(1,on(45,6,500));s.noteOn(1,on(55,4,900));s.noteOn(1,on(60,3,1300));assert.equal(s.settle(1,1400),null);
  const reused=repeated();reused.records[1].slots[1].channel=6;assert.equal(reused.settle(1,700),null);
  const abandoned=repeated({chordMode:'together'});
  assert.equal(abandoned.expire(1,850),true);
  assert.equal(abandoned.settle(1,10000),null,'a late timer cannot resurrect an expired attempt');
});

test('a fresh fourth note completes immediately, and a late wrong note inside the check cannot be hidden',()=>{
  const complete=repeated();assert.equal(complete.noteOn(1,on(64,2,580)).complete,true);
  assert.equal(complete.stats().supportedHeld,0);
  const late=repeated();assert.equal(late.settle(1,650),null);
  late.noteOn(1,on(66,2,670));assert.equal(late.settle(1,750),null);
  assert.equal(late.stats().wrong,1);assert.equal(late.stats().supportedHeld,0);
});

test('controller settles once through its active clock; pause and new attempts discard held support',()=>{
  let state,time=0;const calls=[];
  const c=new WaitController({acquire(){},hold:t=>calls.push(t),pause(){},release(){},finish(){}},s=>state=s,()=>time);
  c.configure([chord(),{...chord('b'),startTick:480}, {...chord('c'),startTick:960}],1440,true);c.start();
  for(const [i,p] of [45,55,60,64].entries())c.noteOn(on(p,[6,4,3,2][i],i*20));
  for(const [i,p] of [45,55,60].entries())c.noteOn(on(p,[6,4,3][i],500+i*20));
  c.advance(699);assert.equal(state.currentEvent.id,'b');c.advance(780);
  assert.equal(state.currentEvent.id,'c');assert.equal(state.results.supportedHeld,1);
  assert.match(state.summary,/reattack unverified/);c.advance(781);assert.equal(calls.length,3);
  time=800;c.toggle();assert.equal(c.session.held.size,0);
  c.newAttemptHere();assert.equal(c.session.held.size,0);assert.equal(state.results.supportedHeld,0);
});

test('a held string released before the deadline blocks credit, and a release after it preserves the qualifying stroke',()=>{
  for(const releaseAt of [699,780]){
    const c=new WaitController({acquire(){},hold(){},release(){},finish(){}});
    c.configure([chord(),chord('b'),chord('c')],1440,true);c.start();
    for(const [i,p] of [45,55,60,64].entries())c.noteOn(on(p,[6,4,3,2][i],i*20));
    for(const [i,p] of [45,55,60].entries())c.noteOn(on(p,[6,4,3][i],500+i*20));
    c.noteOn({...on(64,2,releaseAt),type:'note-off'});
    c.advance(900);
    assert.equal(c.index,releaseAt<700?1:2);
    assert.equal(c.session.stats().supportedHeld,releaseAt<700?0:1);
    assert.equal(c.session.held.has('2:64'),false);
  }
});

test('a changed Hex pitch replaces only its own string even when the previous release is missing',async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  let receive;
  const input={id:'replacement',name:'Replacement test',addEventListener:(_,fn)=>receive=fn,removeEventListener(){}};
  try {
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{requestMIDIAccess:async()=>({inputs:new Map([[input.id,input]])})}});
    for(const mode of ['hex-6ch','single-channel']){
      const attacks=[];
      await initMidiRouter({onMidiEvent:e=>{if(e.type==='note-on')attacks.push(e.midi);}});
      setActiveMidiInput(input.id);
      AppState.inputMode=mode;
      Object.assign(AppState.midi,{hexChannelBase:6,hexChannelReverse:true,singleChannel:'any'});
      for(const data of [[0x95,45,80],[0x94,52,80],[0x95,47,80],[0x95,45,80],[0x85,47,0],[0x95,45,80]]){
        receive({data,timeStamp:performance.now()});
      }
      assert.deepEqual(attacks,mode==='hex-6ch'?[45,52,47,45]:[45,52,47]);
      assert.deepEqual([...AppState.midi.activeNotes.keys()].sort(),['5:52','6:45']);
    }
  } finally {clearActiveMidiNotes(false);if(original)Object.defineProperty(globalThis,'navigator',original);else delete globalThis.navigator;}
});

test('raw MIDI boundary preserves every delivered message and keeps recording independent of routing',async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  let receive;const input={id:'audit',name:'Audit port',addEventListener:(_,fn)=>receive=fn,removeEventListener(){}};
  const messages=[[0x95,45,90],[0x94,55,90],[0x95,45,100],[0x85,45,0],[0x95,45,100],[0x95,45,0],[0x9f,57,90],[0xe2,0,64],[0xb2,1,10]];
  try {
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{requestMIDIAccess:async()=>({inputs:new Map([[input.id,input]])})}});
    Object.assign(AppState,{mode:'wait',inputMode:'hex-6ch'});Object.assign(AppState.midi,{activeInputId:'',hexChannelBase:6,hexChannelReverse:true});
    const runs=[];
    for(const recording of [false,true]) {
      const delivered=[];await initMidiRouter({onMidiEvent:e=>{delivered.push([e.type,e.channel,e.midi]);return null;}});setActiveMidiInput(input.id);AppState.inputMode='hex-6ch';Object.assign(AppState.midi,{hexChannelBase:6,hexChannelReverse:true});clearActiveMidiNotes();
      if(recording)startMidiCapture();else stopMidiCapture();
      messages.forEach((data,i)=>receive({data,timeStamp:performance.now()+i}));runs.push(delivered);
      if(recording) {
        captureFeedbackView([],{history:[{eventId:'b',supportedHeldNotes:[{midi:64,freshAttack:false}]}]});stopMidiCapture();
        const report=midiCaptureReport();assert.deepEqual(report.events.map(e=>e.raw),messages);
        assert.ok(report.events.every(e=>Number.isFinite(e.dispatchDelayMs)&&e.dispatchDelayMs>=0&&Number.isFinite(e.handlerDurationMs)&&e.handlerDurationMs>=0));
        assert.equal(report.events[2].grading.type,'ignored-held-duplicate');assert.equal(report.events[6].accepted,false);
        assert.equal(report.snapshots[0].view.heldSupport[0].notes[0].freshAttack,false);
      }
    }
    assert.deepEqual(runs[0],runs[1]);assert.equal(runs[0].length,7);
  } finally {stopMidiCapture();if(original)Object.defineProperty(globalThis,'navigator',original);else delete globalThis.navigator;}
});
