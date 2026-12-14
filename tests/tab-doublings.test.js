import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../assets/vendor/alphatab/alphaTab.core.mjs';
import {tapProbe} from './right-hand-tap-fixtures.cjs';
import xml from './tab-doubling-fixture.cjs';
import {buildPlaybackTimeline,getPracticeEvents} from '../js/score-playback.js';
import {WaitSession} from '../js/wait-session.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {buildPdfIndex,visibleAnchor,pointAt} from '../js/pdf-attack-index.js';

const probe=tapProbe();
const open={track:0,bar:0,start:0,duration:1,pitch:38,positions:[{string:6,fret:0,open:40}]};
const pairs=[open,{...open,pitch:57,positions:[{string:3,fret:2,open:55}]},
  {...open,start:1,pitch:50,positions:[{string:5,fret:5,open:45},{string:4,fret:0,open:50}]},
  {...open,start:2,pitch:43,positions:[{string:6,fret:3,open:40}]}];

function example(at,worker=false) {
  const settings=new at.Settings();
  let score=at.importer.ScoreLoader.loadScoreFromBytes(new TextEncoder().encode(xml),settings);
  if (worker) {
    const {JsonConverter}=probe.p;
    score=JsonConverter.jsObjectToScore(structuredClone(JsonConverter.scoreToJsObject(score)),settings);
  }
  const gen=new at.midi.MidiFileGenerator(score,settings,new at.midi.AlphaSynthMidiFileHandler(new at.midi.MidiFile()));
  gen.generate();
  return tabDoublings=>buildPlaybackTimeline(gen.tickLookup,{score,tabDoublings});
}

test('notation and TAB share strikes and retain both IDs on repeats, including real Hex unisons',()=>{
  for (const run of [example(core),example(probe.at),example(probe.at,true)]) {
    const events=getPracticeEvents(run(pairs),'0');
    assert.deepEqual(events.map(e=>e.pitches),[[38,57],[50],[43],[38,57],[50],[43]]);
    assert.deepEqual(getPracticeEvents(run(),'0')[0].pitches,[38,40,57],'native score stays unchanged');
    for (const hex of [false,true]) {
      const wait=new WaitSession(events,{hex}), live=new RealtimeSession(events,{hex});
      live.started=true;
      assert.equal(wait.records[1].slots.length,hex?2:1);
      if (hex) assert.deepEqual(wait.records[1].slots.map(s=>s.string).sort(),[4,5]);
      for (const [i,event] of events.entries()) {
        const slots=wait.records[i].slots;
        assert.deepEqual(slots.flatMap(s=>s.noteIds).sort(),event.notes.map(n=>n.id).sort());
        for (const [j,slot] of slots.entries()) {
          const at=event.startTimeMs+j*20,input={type:'note-on',midi:slot.midi,at,channel:j+1};
          assert.equal(wait.noteOn(i,input).complete,j===slots.length-1);
          assert.equal(live.noteOn(input,at).type,'correct');
        }
      }
      live.finish();
      for (const session of [wait,live]) {
        assert.equal(session.stats().correct,hex?10:8);
        assert.equal(session.stats().wrong,0);
      }
    }
  }
});

test('the native time, staff, pitch, fret and open tuning must corroborate the source',()=>{
  const run=example(core);
  for (const change of [{track:1},{bar:1},{pitch:39},{start:1},{duration:2},
      {positions:[{string:6,fret:1,open:40}]},{positions:[{string:6,fret:0,open:41}]}]) {
    assert.deepEqual(getPracticeEvents(run([{...open,...change}]),'0')[0].pitches,[38,40,57]);
  }
});

test('a saved PDF anchor survives only with the exact prior source and native pitch signature',()=>{
  const run=example(core),timeline=run(pairs);
  const written={beats:new Map(timeline.events.map(e=>[e.sourceBeatId,{offset:e.startTick%2880}])),bars:[[]]};
  const index=buildPdfIndex(timeline,'0',written,null);
  const bar=buildPdfIndex(run(),'0',written,null).score[0];
  const old={source:1,signature:bar.signature,points:bar.attacks.map((a,i)=>({t:a.key,x:(i+1)/4}))};
  const now=visibleAnchor(index,1,old);
  assert.notEqual(now.signature,old.signature);
  assert.deepEqual(now.points,old.points);
  assert.equal(pointAt(index,{1:now},timeline.measures[1],1,2880).x,.25);
  assert.equal(visibleAnchor(index,1,{...old,source:2}),undefined);
  assert.equal(visibleAnchor(index,1,{...old,signature:old.signature.replace('40','41')}),undefined);
  assert.equal(visibleAnchor(index,1,{...old,points:old.points.slice(1)}),undefined);
});
