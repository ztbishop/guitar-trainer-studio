import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../assets/vendor/alphatab/alphaTab.core.mjs';
import {tapProbe} from './right-hand-tap-fixtures.cjs';
import {buildPlaybackTimeline,getPracticeEvents} from '../js/score-playback.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {WaitSession} from '../js/wait-session.js';
import {buildPdfIndex,pointAt,visibleAnchor} from '../js/pdf-attack-index.js';
import {createPdfBeatGuide} from '../js/pdf-beat-guide.js';
import {guitarBeatRows} from '../js/pdf-beat-mapping.js';

const note=(step,attributes='',chord='',head='')=>'<note'+attributes+'>'+chord+
  '<pitch><step>'+step+'</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type>'+head+'</note>';
const hidden=' print-object="no"', none='<notehead>none</notehead>', chord='<chord/>';
const xml='<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Test</part-name></score-part></part-list>'+
  '<part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>'+
  note('C')+note('E',hidden,chord)+note('G','',chord)+note('B','',chord,none)+
  note('D',hidden)+note('F','','',none)+note('A','','','<notehead parentheses="yes">normal</notehead>')+
  '</measure></part></score-partwise>';

const probe=tapProbe();
function example(at,worker=false) {
  const settings=new at.Settings();
  let score=at.importer.ScoreLoader.loadScoreFromBytes(new TextEncoder().encode(xml),settings);
  if (worker) {
    const {JsonConverter}=probe.p;
    score=JsonConverter.jsObjectToScore(structuredClone(JsonConverter.scoreToJsObject(score)),settings);
  }
  const midi=new at.midi.MidiFile();
  const gen=new at.midi.MidiFileGenerator(score,settings,new at.midi.AlphaSynthMidiFileHandler(midi));
  gen.generate();
  return buildPlaybackTimeline(gen.tickLookup,{score});
}

test('MusicXML hidden notes stay in playback but create no Wait stops or Realtime misses',()=>{
  for (const timeline of [example(core),example(probe.at),example(probe.at,true)]) {
    assert.equal(timeline.endTick,3840);
    assert.deepEqual(timeline.events.map(e=>e.startTick),[0,960,1920,2880]);
    const hidden=timeline.events.flatMap(e=>e.notes.filter(n=>n.playbackOnly).map(n=>n.midi));
    assert.deepEqual(hidden,[64,71,62,65]);
    const events=getPracticeEvents(timeline,'0');
    assert.deepEqual(events.map(e=>[e.startTick,e.pitches]),[[0,[60,67]],[2880,[69]]]);
    for (const hex of [false,true]) {
      const live=new RealtimeSession(events,{hex});
      live.started=true;
      live.finish();
      assert.equal(live.stats().missed,3);
      const wait=new WaitSession(events,{hex});
      assert.equal(wait.stats().total,3);
      const play=(index,midi)=>wait.noteOn(index,{type:'note-on',midi,channel:1,at:index*1500});
      assert(!play(0,60).complete);
      assert(play(0,67).complete);
      assert(play(1,69).complete);
      assert.equal(wait.stats().correct,3);
      assert.equal(wait.stats().pending,0);
    }
  }
});

test('a cross-bar practice tie requires the exact performed predecessor and leaves true reattacks intact',()=>{
  const n=(v,type='')=>note('C').replace('<type>',(type?'<tie type="'+type+'"/>':'')+'<voice>'+v+'</voice><type>');
  const input=xml.slice(0,xml.indexOf('<note')).replace('<beats>4','<beats>2')+
    n(1)+n(1,'start')+'</measure><measure number="2">'+n(2,'stop')+n(2)+'</measure></part></score-partwise>';
  const settings=new core.Settings(), score=core.importer.ScoreLoader.loadScoreFromBytes(new TextEncoder().encode(input),settings);
  const gen=new core.midi.MidiFileGenerator(score,settings,new core.midi.AlphaSynthMidiFileHandler(new core.midi.MidiFile()));
  gen.generate();
  const pair={track:0,staff:0,pitch:60,from:{bar:0,start:1,duration:1},to:{bar:1,start:0,duration:1}};
  const project=(tie,lookup=gen.tickLookup)=>buildPlaybackTimeline(lookup,{score,crossVoiceTies:[tie]});
  const starts=timeline=>getPracticeEvents(timeline,'0').map(e=>e.startTick);
  const tied=project(pair);
  assert.deepEqual(starts(tied),[0,960,2880]);
  const origin=tied.events.find(e=>e.startTick===960).notes[0];
  assert.equal(tied.events.find(e=>e.startTick===1920).notes[0].attackNoteId,origin.id);
  assert.equal(origin.endTick,2880);
  assert.deepEqual(starts(project({...pair,pitch:61})),[0,960,1920,2880]);
  assert.deepEqual(starts(project({...pair,from:{...pair.from,start:0}})),[0,960,1920,2880]);
  assert.deepEqual(starts(project(pair,{masterBars:gen.tickLookup.masterBars.slice(1)})),[1920,2880]);
  assert.deepEqual(starts(buildPlaybackTimeline(gen.tickLookup,{score})),[0,960,1920,2880],
    'The native score and lookup were left intact');
});

test('PDF skips hidden columns and can reuse the visible subset of a verified older save',()=>{
  const timeline=example(core), visit=timeline.measures[0];
  const written={bars:[[]],beats:new Map(timeline.events.map(e=>[e.sourceBeatId,{offset:e.startTick}]))};
  const index=buildPdfIndex(timeline,'0',written,null);
  assert.equal(index.score[0].signature,'0=60,67|75000000=69');
  const anchor={source:1,signature:'0=60,64,67,71|25000000=62|50000000=65|75000000=69',
    points:[.1,.4,null,.9].map((x,i)=>({t:i*25000000,x}))};
  const current=visibleAnchor(index,1,anchor);
  assert.deepEqual(current.points,[anchor.points[0],anchor.points[3]]);
  assert.equal(pointAt(index,{1:current},visit,1,2880).x,.9);
  assert.equal(pointAt(index,{1:current},visit,1,960),undefined);
  assert.equal(visibleAnchor(index,1,{...anchor,signature:anchor.signature.replace('62','63')}),undefined);
  assert.equal(anchor.points.length,4);
  assert.deepEqual(guitarBeatRows(timeline,0,null).get(1).map(e=>e.start),[0,.75]);
  const state={practiceTrackId:'0',playbackTimeline:timeline,expectedEvents:getPracticeEvents(timeline,'0'),ui:{showNotationFeedback:true}};
  const guide=createPdfBeatGuide(state,{updateBeatGuide(){}},()=>null);
  const at=tick=>guide.sync({history:[]},visit,tick,null,null,true);
  assert.equal(at(0).startTick,0);
  assert.equal(at(960),null);
  assert.equal(at(1920),null);
  assert.equal(at(2880).startTick,2880);
});
