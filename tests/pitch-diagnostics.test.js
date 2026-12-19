import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeMidiMessage} from '../js/midi-router.js';
import {createPitchDiagnostics} from '../js/pitch-diagnostics.js';
import {readPitchDisplay} from '../js/pitch-monitor.js';

test('pitch display keeps warning and gauge preferences and ignores obsolete debug options',()=>{
  const defaults={warnSteps:true,gaugeOpacity:75,gaugePosition:'near'};
  for(const getItem of [()=>null,()=>'{',()=>{throw Error('blocked');},
    ()=>JSON.stringify({warnSteps:0,gaugeOpacity:0,gaugePosition:'middle'})]){
    assert.deepEqual(readPitchDisplay({getItem}),defaults);
  }
  for(const gaugeOpacity of [50,75,100])for(const gaugePosition of ['near','upper-left','bottom-center']){
    const saved={warnSteps:false,gaugeOpacity,gaugePosition};
    assert.deepEqual(readPitchDisplay({getItem:()=>JSON.stringify(saved)}),saved);
    const legacy={...saved,livePitch:false,forceGauges:true};
    assert.deepEqual(readPitchDisplay({getItem:()=>JSON.stringify(legacy)}),saved);
  }
  assert.deepEqual(readPitchDisplay({getItem:()=>JSON.stringify({livePitch:true,forceGauges:false})}),defaults);
});

function monitor(inputMode='single-channel',range=12){
  const {observe,snapshot,reset}=createPitchDiagnostics();
  function send(data,extra){
    const note=normalizeMidiMessage({data,timeStamp:0},{inputMode});
    return observe(Object.freeze({...note,...extra}),range);
  }
  return {snapshot,reset,observe,
    on:(midi=60,ch=1,count)=>send([0x90+ch-1,midi,90],{channelNoteCount:count}),
    off:(midi=60,ch=1)=>send([0x90+ch-1,midi,0]),
    bend:(value,ch=1)=>send([0xe0+ch-1,(8192+value)&127,(8192+value)>>7]),
    status:()=>snapshot().classification};
}

test('no score or note is required to start and reset the diagnostic',()=>{
  const d=monitor(),empty=d.snapshot();
  assert.deepEqual(empty,{rawMidi:null,soundingMidi:null,midi:null,cents:null,bendValue:null,
    channel:null,held:false,ambiguous:false,noteCount:0,bendCount:0,
    stepCount:0,fractionalCount:0,classification:'waiting'});
  assert.equal(d.bend(683),false);
  assert.equal(d.off(),false);
  assert.equal(d.observe({type:'control-change',channel:1},12),false);
  assert.deepEqual(d.snapshot(),empty);
  assert.equal(d.on(),true);
  assert.equal(d.on(),false);
  assert.equal(d.status(),'notes-only');
  assert.equal(d.snapshot().noteCount,1);
  assert.equal(d.bend(0),false);
  d.bend(683);
  const copy=d.snapshot();
  copy.midi=20;
  assert.equal(d.snapshot().midi,61);
  d.reset();
  assert.deepEqual(d.snapshot(),empty);
  assert.equal(d.bend(1365),false);
});

for(const mode of ['single-channel','hex-6ch']){
  test(mode+' reports fractional pitch on the moving channel and keeps the last reading on release',()=>{
    const d=monitor(mode);
    d.on(57,3);
    d.on(65,2);
    assert.equal(d.bend(-512,3),true);
    assert.deepEqual(d.snapshot(),{rawMidi:57,soundingMidi:56.25,midi:56,cents:25,bendValue:-512,
      channel:3,held:true,ambiguous:false,noteCount:2,bendCount:1,
      stepCount:0,fractionalCount:1,classification:'unclear'});
    assert.equal(d.bend(512,4),false);
    d.off(57,3);
    assert.equal(d.snapshot().channel,2);
    assert.equal(d.snapshot().soundingMidi,65);
    d.bend(512,2);
    const before=d.snapshot();
    assert.equal(before.midi,66);
    assert.equal(before.cents,-25);
    d.off(65,2);
    assert.equal(d.bend(0,2),false);
    assert.equal(d.bend(-683,2),false);
    assert.deepEqual(d.snapshot(),{...before,held:false});
    d.on(65,2);
    assert.equal(d.snapshot().soundingMidi,65);
    assert.equal(d.snapshot().bendValue,0);
  });
}

test('shared channel chords and pre-existing notes block only their own wheel',()=>{
  const d=monitor();
  d.on(60,1,1);
  d.on(64,1,2);
  assert.equal(d.snapshot().ambiguous,true);
  assert.equal(d.snapshot().soundingMidi,null);
  assert.equal(d.snapshot().bendValue,null);
  for(const value of [683,1365,2048,2731])assert.equal(d.bend(value),false);
  d.on(57,16,1);
  d.bend(128,16);
  assert.equal(d.snapshot().channel,16);
  assert.equal(d.snapshot().bendCount,1);
  d.off(57,16);
  assert.equal(d.snapshot().ambiguous,true);
  d.off(60);
  assert.equal(d.snapshot().rawMidi,64);
  assert.equal(d.snapshot().ambiguous,false);
  assert.equal(d.bend(1365),true);
  assert.equal(d.snapshot().midi,66);
  assert.equal(d.snapshot().stepCount,1);
  d.reset();
  d.on(64,1,2);
  assert.equal(d.bend(1365),false);
  d.off(60);
  assert.equal(d.bend(1365),true);
  assert.equal(d.snapshot().midi,66);
  d.reset();
  d.on(64,1,2);
  d.off(64);
  assert.equal(d.snapshot().ambiguous,true);
  assert.equal(d.bend(1365),false);
  d.off(60);
  assert.equal(d.snapshot().held,false);
  assert.equal(d.snapshot().ambiguous,false);
});

test('Hex replacement follows the router even when the old release is missing or late',()=>{
  const d=monitor('hex-6ch');
  d.on(60,6);
  d.bend(-682,6);
  d.on(57,6);
  assert.equal(d.snapshot().soundingMidi,57);
  assert.equal(d.off(60,6),false);
  d.bend(683,6);
  assert.equal(d.snapshot().midi,58);
  assert.equal(d.snapshot().ambiguous,false);
});

test('a stepped warning needs more than a pair of jumps, duplicate spam or center resets',()=>{
  const d=monitor();
  d.on();
  d.bend(683);
  d.bend(1365);
  assert.equal(d.status(),'unclear');
  assert.equal(d.bend(1365),false);
  for(let i=0;i<50;i++)for(const value of [0,682,683,1365,1364,0])d.bend(value);
  assert.equal(d.snapshot().stepCount,2);
  assert.equal(d.snapshot().midi,60);
  assert.equal(d.status(),'unclear');
  d.off();
  d.on(67,2);
  d.bend(-682,2);
  assert.equal(d.status(),'unclear');
  d.bend(-1364,2);
  assert.equal(d.status(),'stepped');
  assert.equal(d.snapshot().stepCount,4);
  d.bend(-1024,2);
  assert.equal(d.status(),'unclear');
  d.bend(-1023,2);
  assert.equal(d.snapshot().fractionalCount,1);
  d.bend(-768,2);
  assert.equal(d.status(),'continuous');
  assert.equal(d.snapshot().fractionalCount,2);
});

test('small vibrato, a fixed detuning or repeated one-fret corrections do not establish a sweep',()=>{
  const d=monitor();
  d.on();
  for(const value of [1,-3,35,55,-58,72,-79,0])d.bend(value);
  assert.equal(d.status(),'unclear');
  assert.equal(d.snapshot().fractionalCount,0);
  for(let i=0;i<8;i++){
    d.off();d.on();d.bend(i%2?683:-682);
  }
  assert.equal(d.status(),'unclear');
  for(let i=0;i<8;i++){
    d.off();d.on();d.bend(256);
  }
  assert.equal(d.status(),'unclear');
});

test('a single long semitone sweep gives a warning, borderline evidence suspends it',()=>{
  const d=monitor('single-channel',48);
  d.on(40,14);
  for(const value of [171,341,512,683])d.bend(value,14);
  assert.equal(d.status(),'stepped');
  d.bend(693,14); // 406 cents is outside the 4-cent grid tolerance.
  assert.equal(d.status(),'unclear');
  assert.equal(d.snapshot().fractionalCount,0);
  d.bend(704,14); // 412.5 cents is clearly fractional.
  d.bend(710,14); // Small variations around this value count once.
  assert.equal(d.snapshot().fractionalCount,1);
  d.bend(720,14);
  assert.equal(d.status(),'continuous');
});

test('evidence across notes is bounded and old readings age out',()=>{
  const d=monitor();
  d.on();d.bend(128);d.bend(256);d.off();
  assert.equal(d.status(),'continuous');
  for(let i=0;i<20;i++){
    d.on();d.bend(683);d.bend(1365);d.off();
  }
  assert.equal(d.status(),'stepped');
  assert.equal(d.snapshot().stepCount,32);
  assert.equal(d.snapshot().fractionalCount,0);
  assert.equal(d.snapshot().bendCount,42);
  assert.equal(d.snapshot().noteCount,21);
});

test('range changes cannot reinterpret a held note and Off still reports raw wheel evidence',()=>{
  for(const range of [0,2,12,24,48]){
    const d=monitor('single-channel',range);
    d.on(64);
    d.bend(-8192);
    assert.equal(d.snapshot().soundingMidi,64-range);
    assert.equal(d.snapshot().bendValue,-8192);
    d.bend(8191);
    assert.equal(d.snapshot().soundingMidi,64+8191*range/8192);
    assert.equal(d.snapshot().bendCount,2);
    assert.equal(d.status(),'unclear');
    assert.equal(d.observe({type:'pitch-bend',channel:1,bendValue:128},range===12?2:12),true);
    assert.equal(d.status(),'waiting');
    assert.equal(d.snapshot().bendCount,0);
  }
});
