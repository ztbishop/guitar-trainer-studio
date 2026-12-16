import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../assets/vendor/alphatab/alphaTab.core.mjs';
import {tapProbe} from './right-hand-tap-fixtures.cjs';
import {decodeScoreXml,xmlReaderBytes} from '../js/musicxml-encoding.js';
import {getPracticeEvents} from '../js/score-playback.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {WaitSession} from '../js/wait-session.js';

test('UTF-16 XML declaration without a byte order mark reaches the stock readers intact',()=>{
  const xml='<?xml version="1.0" encoding="UTF-16"?><score-partwise version="4.0">'+
    '<part-list><score-part id="P1"><part-name>Étude</part-name></score-part></part-list>'+
    '<part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>'+
    '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration></note>'+
    '</measure></part></score-partwise>';
  const utf8=new TextEncoder().encode(xml);
  assert.equal(xmlReaderBytes(utf8),utf8);
  assert.equal(decodeScoreXml(utf8),xml);
  const classic=tapProbe().at;
  for (const bytes of [Buffer.from(xml,'utf16le'),Buffer.from(xml,'utf16le').swap16()]) {
    const original=Buffer.from(bytes);
    const input=xmlReaderBytes(bytes);
    assert.deepEqual(bytes,original);
    assert.equal(xmlReaderBytes(input),input);
    assert.equal(decodeScoreXml(input),xml);
    assert.equal(decodeScoreXml(bytes),xml);
    for (const at of [core,classic]) {
      const score=at.importer.ScoreLoader.loadScoreFromBytes(input,new at.Settings());
      assert.equal(score.tracks[0].name,'Étude');
      assert.equal(score.masterBars.length,1);
    }
  }
});

test('Impossible pitches cannot stop Wait or add misses. Valid chord tones and muted strokes remain',()=>{
  const beat=(i,notes)=>({trackId:'0',startTick:i*960,endTick:(i+1)*960,startTimeMs:i*500,
    notes:notes.map((note,j)=>({attack:true,id:i+'-'+j,...note}))});
  const timeline={tempoMap:[{tick:0,timeMs:0,bpm:120}],ticksPerQuarter:960,endTick:3840,
    events:[beat(0,[{midi:-1}]),beat(1,[{midi:60},{midi:148},{midi:62.5}]),
      beat(2,[{midi:-1,isDead:true,string:1}]),beat(3,[{midi:0},{midi:127}])]};
  const events=getPracticeEvents(timeline,'0');
  assert.deepEqual(events.map(e=>e.pitches),[[60],[],[0,127]]);
  assert.equal(events[1].isPercussive,true);
  assert.equal(timeline.events[1].notes.length,3);
  for (const hex of [true,false]) {
    const wait=new WaitSession(events,{hex}), live=new RealtimeSession(events,{hex});
    live.started=true;
    live.finish();
    assert.equal(live.stats().missed,4);
    assert.equal(wait.stats().total,4);
    for (const [i,pitches] of [[0,[60]],[1,[50]],[2,[0,127]]]) for (const midi of pitches) {
      wait.noteOn(i,{type:'note-on',channel:1,midi,at:i*1000});
    }
    assert.equal(wait.stats().pending,0);
    assert.equal(wait.stats().correct,4);
  }
});
