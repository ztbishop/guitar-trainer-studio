import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../assets/vendor/alphatab/alphaTab.core.mjs';
import {tapProbe} from './right-hand-tap-fixtures.cjs';
import {buildPlaybackTimeline,getPracticeEvents} from '../js/score-playback.js';
import {WaitSession} from '../js/wait-session.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {practiceEvents} from '../js/media-practice.js';
import {guitarBeatRows} from '../js/pdf-beat-mapping.js';

const probe=tapProbe();
const input=(midi,at)=>({midi,at,channel:1});
function fixture(at=core,worker=false,after=69) {
  const p=new at.importer.AlphaTexImporter();
  p.initFromString('. 0.1.32 1.1.4 5.1.4 7.1.4',new at.Settings());
  let score=p.readScore();
  const [grace,trill,next]=score.tracks[0].staves[0].bars[0].voices[0].beats;
  grace.graceType=at.model.GraceType.OnBeat;
  trill.notes[0].trillValue=67;
  next.notes[0].fret=after-64;
  score.finish(new at.Settings());
  if(at===probe.at)score=probe.read(probe.gp(score));
  if(worker) {
    const {JsonConverter}=probe.p;
    score=JsonConverter.jsObjectToScore(structuredClone(JsonConverter.scoreToJsObject(score)),new at.Settings());
  }
  const file=new at.midi.MidiFile(),generator=new at.midi.MidiFileGenerator(score,new at.Settings(),new at.midi.AlphaSynthMidiFileHandler(file));
  generator.generate();
  const timeline=buildPlaybackTimeline(generator.tickLookup,{score,tempo:120});
  return {timeline,events:getPracticeEvents(timeline,0)};
}

test('native and worker preserve optional graces and explicit trill pitches independently from graded attacks',()=>{
  for (const {timeline,events} of [fixture(),fixture(probe.at),fixture(probe.at,true)]) {
    assert.deepEqual(timeline.events.flatMap(e=>e.notes.map(n=>n.midi)),[64,65,69,71]);
    assert.deepEqual(events.map(e=>e.pitches),[[65],[69],[71]]);
    assert.deepEqual(events[0].gracePitches,[64]);
    assert.equal(events[0].notes[0].trillMidi,67);
    assert.equal(guitarBeatRows(timeline,0,null).get(1).length,3);
    const silent=new RealtimeSession(events);silent.started=true;silent.finish();
    assert.equal(silent.stats().missed,3);
  }
});

for(const hex of [false,true]) {
  test('Wait: grace is optional, trilling after advancing is neutral and unrelated notes still count, Hex='+hex,()=>{
    const {events}=fixture();
    for(const ornamented of [true,false]) {
      const w=new WaitSession(events,{hex});
      if(ornamented) {
        assert.equal(w.noteOn(0,input(64,40)).type,'ignored-ornament');
        assert.equal(w.noteOn(0,input(67,90)).type,'ignored-ornament');
        assert.equal(w.stats().pending,3);
      }
      assert(w.noteOn(0,input(65,130)).complete);
      if(ornamented)for(const [i,midi] of [67,65,67,65].entries())
        assert.equal(w.noteOn(1,input(midi,180+i*50)).type,'ignored-ornament');
      assert.equal(w.stats().correct,1);
      assert.equal(w.stats().wrong,0);
      assert.equal(w.noteOn(1,input(66,360)).type,'wrong');
      assert.equal(w.noteOn(1,input(67,800)).type,'wrong');
      assert.equal(w.noteOn(1,input(69,900)).type,'correct');
      assert.equal(w.noteOn(2,input(71,1000)).type,'correct');
      assert.equal(w.stats().correct,3);
      assert.equal(w.stats().wrong,2);
    }
  });

  test('Realtime: ornaments cannot satisfy the main pitch or mask errors at or beyond its end, Hex='+hex,()=>{
    const {events}=fixture();
    const live=new RealtimeSession(events,{hex});live.started=true;
    const send=(midi,t)=>live.noteOn(input(midi,t),t);
    assert.equal(send(64,0).type,'ignored-ornament');
    assert.equal(send(67,50).type,'ignored-ornament');
    assert.equal(live.stats().correct,0);
    assert.equal(send(65,90).type,'correct');
    for(const [i,midi] of [67,65,67,65].entries())assert.equal(send(midi,120+i*50).type,'ignored-ornament');
    assert.equal(send(65,310).type,'wrong','an unpaired extra main pitch is not a trill');
    assert.equal(send(66,360).type,'wrong');
    assert.equal(send(67,500).type,'wrong');
    assert.equal(send(69,555).type,'correct');
    assert.equal(send(71,1000).type,'correct');
    live.finish();
    assert.equal(live.stats().correct,3);assert.equal(live.stats().wrong,3);
    assert.equal(live.stats().missed,0);
  });

  test('a matching new target always takes priority over the returning ornament, Hex='+hex,()=>{
    const {events}=fixture(core,false,67);
    const w=new WaitSession(events,{hex});
    assert.equal(w.noteOn(0,input(65,40)).type,'correct');
    assert.equal(w.noteOn(1,input(67,160)).type,'correct');
    const live=new RealtimeSession(events,{hex});live.started=true;
    assert.equal(live.noteOn(input(65,50),50).type,'correct');
    assert.equal(live.noteOn(input(67,430),430).eventId,events[1].id);
    assert.equal(live.stats().correct,2);
  });
}

test('a simultaneous voice, a later voice under a trill and a seek preserve independent requirements',()=>{
  const {events}=fixture();
  const principal=events[0];
  const bass={id:'bass',startTick:0,startTimeMs:0,endTimeMs:50,notes:[{id:'low',midi:45}]};
  const w=new WaitSession([bass,principal]);
  assert.equal(w.noteOn(0,input(64,10)).type,'ignored-ornament');
  assert(w.noteOn(0,input(45,50)).complete);
  assert(w.noteOn(1,input(65,60)).complete);
  assert.equal(w.stats().wrong,0);
  const other={...bass,startTick:480,startTimeMs:250,endTimeMs:500};
  const live=new RealtimeSession([principal,other]);live.started=true;
  assert.equal(live.noteOn(input(65,80),80).type,'correct');
  assert.equal(live.noteOn(input(45,250),250).type,'correct');
  assert.equal(live.noteOn(input(67,300),300).type,'ignored-ornament');
  assert.equal(live.noteOn(input(65,380),380).type,'ignored-ornament');
  live.reset(260);live.started=true;
  assert.equal(live.noteOn(input(67,300),300).type,'wrong');
});

test('the trill neighbor never satisfies a missing principal, or an unrelated note after Wait moves twice',()=>{
  const {events}=fixture();
  const live=new RealtimeSession(events);live.started=true;
  assert.equal(live.noteOn(input(67,70),70).type,'ignored-ornament');
  live.advance(500);
  assert.equal(live.stats().missed,1);
  assert.equal(live.stats().wrong,0);
  const w=new WaitSession(events);
  w.noteOn(0,input(65,20));w.noteOn(1,input(69,50));
  assert.equal(w.noteOn(2,input(67,90)).type,'wrong');
});

test('media projection, loop clipping, pause breaks and ordinary attacks keep separate clocks',()=>{
  const {events,timeline}=fixture();
  const data={expectedEvents:events,playbackTimeline:timeline,practiceLoop:{range:{endTick:720}},media:{preview:true,
    points:[{barIndex:0,barOccurence:0,barPosition:0,millisecondOffset:1000},
      {barIndex:0,barOccurence:0,barPosition:1,millisecondOffset:5000}]}};
  const projected=practiceEvents(data);
  assert.equal(projected[0].graceStartTimeMs,1000);
  assert.equal(projected[0].notes[0].endTimeMs,1750);
  assert.equal(events[0].notes[0].endTimeMs,500);
  const w=new WaitSession(events);
  assert(w.noteOn(0,input(65,10)).complete);
  events[1].practiceBreakBefore=true;
  assert.equal(w.noteOn(1,input(67,80)).type,'wrong');
});
