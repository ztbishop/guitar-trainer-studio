import test from 'node:test';
import assert from 'node:assert/strict';
import {SynthPracticeClock} from '../js/synth-practice-clock.js';
import {captureClockAdjustment,captureMidiEvent,captureMidiOutcome,capturePlaybackGap,clearMidiCapture,startMidiCapture,stopMidiCapture,midiCaptureReport,midiCaptureText} from '../js/midi-capture.js';

test('a synth stall cannot advance grading by a whole beat or reverse ordered MIDI on recovery',()=>{
  for(const speed of [.5,1,1.5]){
    const clock=new SynthPracticeClock(),gaps=[];
    let anchor;
    function sample(at,progress){
      anchor={at,scoreMs:2000+progress*speed,speed};
      clock.position(anchor,123,(...args)=>gaps.push(args));
    }
    const score=(at,midi=true)=>clock.project(at,anchor.scoreMs+(at-anchor.at)*speed,midi);
    sample(990,-10);
    sample(1000,0);
    assert.equal(score(1003),2000+3*speed);
    assert.equal(score(1125),2000+40*speed);
    assert.equal(score(1136),2000+40*speed);
    assert.equal(score(1150,false),2000+40*speed);
    sample(1153,11);
    assert.equal(score(1156),2000+40*speed);
    assert.equal(score(1185),2000+43*speed);
    assert.deepEqual(gaps,[[1153,123,speed,153,11]]);
    // Do not move a genuinely late, earlier timestamp to the current beat.
    assert.equal(score(1149),2000+7*speed);
    assert.equal(score(1187),2000+45*speed);
    clock.reset();
    sample(2000,-500);
    assert.equal(score(2010),2000-490*speed);
  }
});

test('a timer does not pull queued input forward, and a sparse clock remains sparse',()=>{
  const c=new SynthPracticeClock();
  c.position({at:1000,scoreMs:0,speed:1});
  c.position({at:1500,scoreMs:500,speed:1});
  assert.equal(c.project(1700,700),700);
  c.position({at:1510,scoreMs:510,speed:1});
  assert.equal(c.project(1800,800),550);
  assert.equal(c.project(1505,505,true),505);
  assert.equal(c.project(1515,515,true),515);
});

test('opt-in capture distinguishes delayed callbacks from lost playback time and bounds samples',()=>{
  clearMidiCapture();
  capturePlaybackGap(999,123,1,160,10);
  assert.equal(midiCaptureReport().synthClock.count,0);
  startMidiCapture();
  const now=performance.now()+500;
  const before=midiCaptureText();
  capturePlaybackGap(now,1,1,160,160);
  assert.notEqual(midiCaptureText(),before);
  assert.equal(midiCaptureReport().synthClock.maxDelayMs,0);
  const note={type:'note-on',at:now,channel:1,midi:60,raw:[144,60,100]};
  const row=captureMidiEvent(note,{accepted:true});
  captureClockAdjustment(note,1125,1040);
  captureMidiOutcome(row,null);
  captureClockAdjustment(note,2000,2001);
  assert.deepEqual(midiCaptureReport().events[0].synthTiming,{rawScoreMs:1125,scoreMs:1040});
  for(let i=1;i<=75;i++)capturePlaybackGap(now+200*i,100+i,1,153,11);
  stopMidiCapture();
  capturePlaybackGap(now+16000,800,1,700,0);
  const {synthClock}=midiCaptureReport();
  assert.equal(synthClock.count,76);
  assert.equal(synthClock.samples.length,64);
  assert.equal(synthClock.samples[1].tick,101);
  assert.equal(synthClock.maxDelayMs,142);
  assert.equal(synthClock.maxGapMs,160);
  assert.match(midiCaptureText(),/Largest playback shortfall 142.0 ms/);
  clearMidiCapture();
  assert.equal(midiCaptureReport().synthClock.count,0);
});
