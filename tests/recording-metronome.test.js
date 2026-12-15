import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import * as core from '../assets/vendor/alphatab/alphaTab.core.mjs';
import {recordingBeats,createRecordingMetronome} from '../js/recording-metronome.js';
import {mediaTimeAtTick} from '../js/media-sync.js';
import {planTimeAtTick} from '../js/explanation-timing.js';

const timeline={endTick:7680,measures:[1,2].map((occurrence,i)=>({
  measureNumber:1,occurrence,startTick:i*3840,endTick:(i+1)*3840
}))};
const ticks=[0,960,1920,2880,3840,4800,5760,6720];

const classic=createRequire(import.meta.url)('../assets/vendor/alphatab/alphaTab.js');
for(const [name,at] of [['classic',classic],['core',core]]) {
  test(`${name} supplies a beat track through subdivisions, a repeated rest and a 3/4 bar`,()=>{
    const settings=new at.Settings(),parser=new at.importer.AlphaTexImporter();
    parser.initFromString(String.raw`\tempo 120 . \ro 0.6.8 1.6.8 2.6.4 3.6.2 | \rc 2 r.1 | \ts 3 4 3.6.4 r.2`,settings);
    const file=new at.midi.MidiFile();
    new at.midi.MidiFileGenerator(parser.readScore(),settings,new at.midi.AlphaSynthMidiFileHandler(file)).generate();
    const quarters=file.tracks.flatMap(track=>track.events
      .filter(e=>e.type===at.midi.MidiEventType.AlphaTabMetronome)
      .map(e=>(e.tick-file.tickShift)/file.division));
    assert.deepEqual(quarters,Array.from({length:19},(_,i)=>i));
  });
}

test('recording click follows actual sync points within a bar and across repeat visits',()=>{
  const points=[[0,0,1200],[0,.5,2000],[1,0,3000],[1,1,7000]].map(
    ([barOccurence,barPosition,millisecondOffset])=>({barIndex:0,barOccurence,barPosition,millisecondOffset}));
  const beats=recordingBeats(ticks,timeline,points);
  assert.deepEqual(beats.map(b=>b.time),[1200,1600,2000,2500,3000,4000,5000,6000]);
  assert.deepEqual(beats.map(b=>b.time),ticks.map(t=>mediaTimeAtTick(points,timeline,t)));
  assert.deepEqual(recordingBeats(ticks,timeline,points,null,{startTick:1920,endTick:3840}),beats.slice(2,4));
});

test('the click skips omitted visits and holds the first beat across spoken breaks',()=>{
  const visit=(startTick,startMs)=>({startTick,endTick:startTick+1920,
    anchors:[{tick:startTick,timeMs:startMs},{tick:startTick+1920,timeMs:startMs+1000}]});
  const plan={visits:[visit(0,500),visit(3840,3500),visit(5760,4500)]};
  const beats=recordingBeats(ticks,timeline,[],plan);
  assert.deepEqual(beats.map(b=>b.time),[500,1000,3500,4000,4500,5000]);
  assert.deepEqual(beats.map(b=>b.passageStart),[500,500,3500,3500,3500,3500]);
  assert.deepEqual(beats.map(b=>b.time),ticks.map(t=>planTimeAtTick(plan,t)).filter(Number.isFinite));
});

test('recording samples schedule once at playback speed, cancel on pause and rearm on rewind',()=>{
  const sources=[],pulses=new Set();
  const timers={setTimeout(fn){pulses.add(fn);return fn;},clearTimeout(fn){pulses.delete(fn);}};
  const gain={gain:{},connect(){}};
  const context={state:'running',currentTime:2,createGain:()=>gain,createBufferSource(){
    const source={connect(){},disconnect(){},start(at){this.at=at;},stop(){this.stopped=true;}};
    sources.push(source);return source;
  }};
  const click=createRecordingMetronome(context,{},()=>{},timers);
  const beats=[1000,1500,2000,4000].map(time=>({time,passageStart:time===4000?4000:1000}));
  const update=time=>click.update(beats,time,2,.3,true);
  update(960);
  assert.equal(sources.length,0,'do not schedule the entrance before the break count-in');
  update(1010);update(1020);update(1400);
  assert.deepEqual(sources.map(s=>s.at),[2,2.05]);
  assert.equal(gain.gain.value,.3);
  assert.equal(pulses.size,2);
  click.stop();
  assert.equal(pulses.size,0);
  assert(sources.every(s=>s.stopped));
  update(3200);
  assert.equal(sources.length,2,'no catch-up clicks after a stall');
  update(1000);
  assert.equal(sources.length,3,'loop back to the downbeat');
  click.stop();
  click.update(beats,3880,2,.3,false);
  assert.equal(sources[3].at,2.06,'continuous playback cues the entrance before crossing the marker');
  click.stop();
});
