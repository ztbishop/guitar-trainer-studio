import test from 'node:test';
import assert from 'node:assert/strict';
import {MidiPitchState,readPitchRange,savePitchRange} from '../js/midi-pitch.js';
import {WaitSession} from '../js/wait-session.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {WaitController} from '../js/wait-controller.js';
import {AppState} from '../js/app-state.js';
import {startMidiCapture,stopMidiCapture,captureMidiEvent,captureMidiOutcome,captureFeedbackView,midiCaptureReport} from '../js/midi-capture.js';

const chord=(id='e7',pitches=[52,56,62,64])=>({id,startTick:0,stringCount:6,notes:pitches.map((midi,i)=>({id:`${id}:${i}`,midi,string:[5,4,3,2][i]}))});
const on=(midi,channel,at)=>({type:'note-on',midi,channel,stringHint:channel,at});
const bend=(channel,bendValue,at)=>({type:'pitch-bend',channel,bendValue,at});
function harness(events=[chord(),{...chord('next'),startTick:480}],settings={}) {
  let state,time=0;const holds=[];
  const c=new WaitController({acquire(){},hold:t=>holds.push(t),pause(){},release(){},finish(){}},v=>state=v,()=>time);
  c.configure(events,960,true,false,settings);c.start();
  return {c,holds,get state(){return state;},set time(t){time=t;}};
}

test('confirmed ±12 interprets both captured semitone corrections without score-based guessing',()=>{
  const p=new MidiPitchState(12);
  p.noteOn(on(63,3,0));p.bend(bend(3,-682,0));const down=p.interpret(on(63,3,0));
  assert.equal(down.midi,62);assert.equal(down.rawMidi,63);assert.ok(Math.abs(down.soundingMidi-62)<.002);
  p.noteOn(on(61,3,0));p.bend(bend(3,683,0));assert.equal(p.interpret(on(61,3,0)).midi,62);
  assert.equal(p.interpret(on(63,2,0)).midi,63,'other channels remain independent');
  for(const [range,expected] of [[0,63],[2,63],[24,61]]) {
    const state=new MidiPitchState(range);state.noteOn(on(63,3,0));state.bend(bend(3,-682,0));assert.equal(state.interpret(on(63,3,0)).midi,expected);
  }
});

const rangeChord={...chord('Am7',[45,55,60,64]),notes:[6,4,3,2].map((string,i)=>({
  id:'n'+i,string,midi:[45,55,60,64][i],fret:5}))};
const rangeOptions={hex:true,filterScoreRange:true,rangeStaves:[{tuning:[64,59,55,50,45,40]}],
  heldNoteTolerance:'two',extraStringTolerance:'all'};

test('late same-string correction can finish a chord and its tail cannot spend the written X',()=>{
  for(const kind of ['match','late','inexact bend','another missing','other string','released']){
    const session=new WaitSession([rangeChord,{...rangeChord,id:'rake',isPercussive:true}],{hex:true,pitchBendRange:12});
    session.noteOn(0,on(64,2,0));
    session.noteOn(0,on(60,3,12));
    if(kind!=='another missing')session.noteOn(0,on(55,4,29));
    const channel=kind==='other string'?5:6;
    session.noteOn(0,on(44,channel,45));
    if(kind==='released')session.noteOff(on(44,channel,100),0);
    const at=kind==='late'?111:107;
    const result=session.pitchBend(bend(channel,kind==='inexact bend'?490:683,at),at,0);
    if(kind==='another missing' || kind==='other string'){
      assert.equal(result.type,'pitch-corrected',kind);
      assert.equal(result.complete,kind!=='another missing');
      continue;
    }
    if(kind!=='match'){assert.equal(result,null,kind);continue;}
    assert.equal(result.complete,true);
    assert.equal(session.stats().wrong,0);
    assert.equal(session.noteOn(1,on(55,5,166)).type,'ignored-strum-tail');
    assert.equal(session.noteOn(1,on(40,5,360)).complete,true);
  }
});

for(const [raw,wheel,delay] of [[74,-6826,2.1],[75,-7508,1.1]])test('Wait recovers filtered Hex onset '+raw+' from the measured bend',()=>{
  const s=new WaitSession([rangeChord],rangeOptions);
  assert.equal(s.noteOn(0,on(raw,2,100)).type,'ignored-score-range');
  s.noteOn(0,on(60,3,101));
  const hit=s.pitchBend(bend(2,wheel,100+delay),100+delay,0);
  assert.equal(hit.type,'pitch-corrected');assert.equal(hit.midi,64);
  assert.equal(hit.correction.attackAt,100);assert.equal(s.records[0].burst.lastAt,101);
  assert.equal(s.stats().wrong,0);assert.equal(s.stats().correct,2);
  assert.equal(s.pitchBend(bend(2,wheel,105),105,0),null);
  s.noteOff({...on(raw,2,120),type:'note-off'});assert.equal(s.held.has('2:64'),false);
});

test('range recovery requires the original live onset, target, matching string and early bend',()=>{
  for(const scenario of ['released','replaced','other channel','other pitch','late','other target','Poly','inactive','wrong string']){
    const s=new WaitSession([rangeChord,{...rangeChord,id:'next'}],{...rangeOptions,hex:scenario!=='Poly'});
    const channel=scenario==='wrong string'?3:2;
    s.noteOn(0,on(74,channel,0));
    if(scenario==='released')s.noteOff({...on(74,channel,1),type:'note-off'});
    if(scenario==='replaced')s.noteOn(0,on(80,channel,1));
    const time=scenario==='late'?61:2;
    const result=s.pitchBend(bend(scenario==='other channel'?4:channel,scenario==='other pitch'?0:-6826,time),
      time,scenario==='other target'?1:0,scenario!=='inactive');
    assert.equal(result,null,scenario);assert.equal(s.stats().correct,0,scenario);
  }
  const rt=new RealtimeSession([{...rangeChord,startTimeMs:0,endTimeMs:500}],rangeOptions);
  rt.started=true;assert.equal(rt.noteOn(on(74,2,0),0).type,'ignored-score-range');
  assert.equal(rt.pitchBend(bend(2,-6826,2)),null);assert.equal(rt.stats().correct,0);
});

test('same-timestamp correction belongs to the original onset and removes its false wrong fret',()=>{
  const h=harness();h.c.noteOn(on(52,5,0));h.c.noteOn(on(56,4,20));h.c.noteOn(on(63,3,40));
  assert.equal(h.state.results.wrong,0);assert.equal(h.state.liveWrongNotes.length,0);
  assert.equal(h.state.history[0].pendingErrorCount,1);
  const fixed=h.c.noteOn(bend(3,-682,40));assert.equal(fixed.type,'pitch-corrected');assert.equal(fixed.complete,false);
  assert.equal(h.state.results.wrong,0);assert.equal(h.state.liveWrongNotes.length,0);
  h.c.noteOn(on(64,2,60));assert.equal(h.state.currentEvent.id,'next');
  assert.equal(h.state.history[0].outcome,'completed-clean');assert.equal(h.state.history[0].pitchCorrections[0].rawMidi,63);
  assert.equal(h.state.history[0].pitchCorrections[0].toMidi,62);
});

test('a correction arriving after the other chord tones completes the gate once without inventing a second attack',()=>{
  const h=harness();h.c.noteOn(on(52,5,0));h.c.noteOn(on(56,4,20));h.c.noteOn(on(63,3,40));h.c.noteOn(on(64,2,60));
  const fixed=h.c.noteOn(bend(3,-682,90));assert.equal(fixed.complete,true);
  assert.equal(h.state.currentEvent.id,'next');assert.equal(h.state.results.correct,4);assert.equal(h.state.results.wrong,0);
  h.c.noteOn(bend(3,-682,95));assert.equal(h.state.currentEvent.id,'next');assert.equal(h.holds.length,2);
});

test('persistent bend affects the next raw onset and raw Note-Off releases the corrected held pitch',()=>{
  const s=new WaitSession([chord('bm',[47,57,62,65]),chord('next',[47,57,62,65])],{hex:true});
  s.noteOn(0,on(47,6,0));s.noteOn(0,on(57,4,20));s.noteOn(0,on(61,3,40));s.noteOn(0,on(65,2,60));
  assert.equal(s.pitchBend(bend(3,683,68),68,0).complete,true);
  assert.equal(s.held.has('3:62'),true);s.noteOff({channel:3,midi:61});assert.equal(s.held.has('3:62'),false);
  const fresh=s.noteOn(1,on(61,3,500));assert.equal(fresh.type,'correct');assert.equal(fresh.midi,62);
});

for(const mode of ['unbent','late','released','disabled'])test(`${mode} wrong fret is retained`,()=>{
  const h=harness(undefined,{pitchBendRange:mode==='disabled'?0:12});h.c.noteOn(on(63,3,0));
  if(mode==='released')h.c.noteOn({type:'note-off',channel:3,midi:63,at:10});
  h.c.noteOn(bend(3,mode==='unbent'?0:-682,mode==='late'?66:20));
  h.c.advance(200);assert.equal(h.state.results.wrong,1);assert.equal(h.state.results.correct,0);
  assert.equal(h.state.history[0].wrongNotes[0].midi,63);
});

test('correcting a completed historical target cannot solve or seek the current target',()=>{
  const h=harness();h.c.noteOn(on(63,3,0));h.c.noteOn(on(52,5,5));h.c.noteOn(on(56,4,10));
  h.c.noteOn(on(62,6,15));h.c.noteOn(on(64,2,20));assert.equal(h.state.currentEvent.id,'next');
  h.c.noteOn(bend(3,-682,30));assert.equal(h.state.currentEvent.id,'next');assert.equal(h.holds.length,2);
  assert.equal(h.state.results.correct,4);assert.equal(h.state.results.wrong,0);
});

test('pause clears onset correction eligibility and stale bend offsets before resume',()=>{
  const h=harness();h.c.noteOn(on(63,3,0));h.time=10;h.c.toggle();h.c.noteOn(bend(3,-682,15));
  assert.equal(h.state.results.wrong,1);h.time=1000;h.c.toggle();h.c.noteOn(bend(3,-682,1010));
  assert.equal(h.state.results.wrong,1);h.c.noteOn({type:'note-off',channel:3,midi:63,at:1011});
  h.c.noteOn(on(63,3,1020));assert.equal(h.state.results.correct,0);
  assert.equal(h.state.results.wrong,1);
  h.c.noteOn(bend(3,-682,1030));assert.equal(h.state.results.correct,1);assert.equal(h.state.results.wrong,1);
});

test('Settling Off and ordinary short attacks keep their attack rules; the fret-26 spike is not silently filtered',()=>{
  const poly=new WaitSession([chord()],{pitchSettlingMs:0});poly.noteOn(0,on(63,3,0));poly.pitchBend(bend(3,-682,0),0,0);
  assert.equal(poly.stats().wrong,1);
  const s=new WaitSession([chord('cmaj',[48,55,59,64])],{hex:true});
  s.noteOn(0,{...on(76,4,0),velocity:10});s.pitchBend(bend(4,-682,3),3,0);s.noteOff({channel:4,midi:76});
  assert.equal(s.stats().wrong,1);assert.equal(s.records[0].wrongNotes[0].midi,75);
  assert.equal(s.records[0].wrongNotes[0].rawMidi,76);assert.equal(s.liveWrong.size,0);
  assert.equal(s.noteOn(0,on(55,4,192)).midi,55,'the spike correction cannot offset a new G3 base note');
  const short=new WaitSession([chord('one',[62])],{hex:true});assert.equal(short.noteOn(0,on(62,3,0)).complete,true);
  short.noteOff({channel:3,midi:62});assert.equal(short.stats().correct,1);
});

test('early bends also update a still-wrong pitch without adding attacks or forgiving it',()=>{
  const s=new WaitSession([chord()],{hex:true});s.noteOn(0,on(65,3,0));
  assert.equal(s.pitchBend(bend(3,683,20),20,0).type,'pitch-updated');
  assert.equal(s.stats().wrong,0);assert.equal(s.records[0].wrongNotes[0].midi,66);
  assert.equal(s.lastFeedback.type,'pending-off-target');
  assert.equal(s.records[0].pitchCorrections[0].matched,false);
  s.pitchBend(bend(3,0,40),40,0);assert.equal(s.records[0].wrongNotes[0].midi,65);
  s.pitchBend(bend(3,-682,50),50,0);assert.equal(s.stats().wrong,0);assert.equal(s.stats().correct,1);
});

test('bend range saves independently, validates storage and defaults to the owner-confirmed ±12',()=>{
  let value=null;const store={getItem:()=>value,setItem:(_,v)=>value=v};
  assert.equal(readPitchRange(store),12);savePitchRange(2,store);assert.equal(readPitchRange(store),2);
  savePitchRange(0,store);assert.equal(readPitchRange(store),0);savePitchRange(99,store);assert.equal(readPitchRange(store),0);
  for(const bad of ['', 'null','13','12.0']){value=bad;assert.equal(readPitchRange(store),12);}
  assert.equal(readPitchRange({getItem(){throw Error();}}),12);
});

test('capture retains the raw wrong onset and records its later correction without rewriting MIDI evidence',()=>{
  const h=harness();AppState.mode='wait';AppState.inputMode='hex-6ch';AppState.expectedEvents=h.c.events;
  AppState.waitTrainer=h.state;startMidiCapture();
  const raw=on(63,3,performance.now());raw.raw=[146,63,127];raw.noteName='D#4';
  const first=captureMidiEvent(raw,{accepted:true});captureMidiOutcome(first,h.c.noteOn(raw));
  const correction={...bend(3,-682,raw.at+20),raw:[226,86,58]};
  const second=captureMidiEvent(correction,{accepted:true});captureMidiOutcome(second,h.c.noteOn(correction));
  captureFeedbackView([],{...h.state,history:h.c.session.feedbackHistory()});stopMidiCapture();
  const report=midiCaptureReport();assert.deepEqual(report.events[0].raw,[146,63,127]);
  assert.equal(report.events[0].grading.midi,63);assert.equal(report.events[0].grading.type,'pending-off-target');
  assert.equal(report.events[1].grading.type,'pitch-corrected');assert.equal(report.events[1].grading.correction.toMidi,62);
  assert.equal(report.snapshots[0].view.pitchCorrections[0].corrections[0].rawMidi,63);
  assert.equal(h.state.results.wrong,0);assert.equal(h.state.results.correct,1);
});

test('unanchored stale +7 and -10 channel bends cannot transpose a fresh G3 or E4',()=>{
  const p=new MidiPitchState(12);p.bend(bend(4,4779,0));p.bend(bend(2,-6826,1));
  const g=p.noteOn(on(55,4,100)),e=p.noteOn(on(64,2,120));
  assert.equal(g.midi,55);assert.equal(e.midi,64);
  assert.equal(g.bendValue,0);assert.equal(g.channelBendValue,4779);
  assert.equal(e.bendValue,0);assert.equal(e.channelBendValue,-6826);
});

test('an observed correction follows only its own raw base, and a late unassociated bend revokes it',()=>{
  const p=new MidiPitchState(12);
  p.noteOn(on(76,4,0));p.bend(bend(4,4779,5));assert.equal(p.interpret(on(76,4,0)).midi,83);
  assert.equal(p.noteOn(on(55,4,100)).midi,55);
  p.noteOn(on(63,3,200));p.bend(bend(3,-682,220));p.noteOff({channel:3,midi:63});
  assert.equal(p.noteOn(on(63,3,500)).midi,62,'an observed correction can follow an exact repeated base');
  p.noteOff({channel:3,midi:63});p.bend(bend(3,4779,600));
  assert.equal(p.noteOn(on(63,3,700)).midi,63,'an unrelated bend cannot seed another attack');
});

test('captured first Am7 strum advances despite old bend state, keeping only its actual raw F4 spike error',()=>{
  const first=chord('am',[45,55,60,64]);first.notes.forEach((n,i)=>n.string=[6,4,3,2][i]);
  const h=harness([first,{...chord('next'),startTick:480}]);h.c.stop();
  h.c.noteOn(bend(4,4779,1000));h.c.noteOn(bend(2,-6826,1001));h.c.start();
  assert.equal(h.c.pitchState.range,12);
  for(const n of [on(45,6,3350),on(65,3,3371),on(60,3,3383),on(55,4,3384),on(60,3,3396),on(64,2,3408)])h.c.noteOn(n);
  assert.equal(h.state.currentEvent.id,'next');assert.equal(h.state.results.correct,4);assert.equal(h.state.results.wrong,1);
  assert.deepEqual(h.state.history[0].wrongNotes.map(n=>n.rawMidi),[65]);
});

test('new attempts and restarted sessions clear a learned bend anchor while retaining the selected range',()=>{
  const h=harness(undefined,{pitchBendRange:12});h.c.noteOn(on(63,3,0));h.c.noteOn(bend(3,-682,20));
  assert.equal(h.c.pitchState.interpret(on(63,3,0)).midi,62);
  h.c.newAttemptHere();assert.equal(h.c.pitchState.interpret(on(63,3,100)).midi,63);
  h.c.noteOn(on(63,3,100));assert.equal(h.state.history[0].pendingErrorCount,1);
  h.c.noteOn(bend(3,-682,120));h.c.start();
  assert.equal(h.c.pitchState.range,12);assert.equal(h.c.pitchState.interpret(on(63,3,200)).midi,63);
});
