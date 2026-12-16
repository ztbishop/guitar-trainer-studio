import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../assets/vendor/alphatab/alphaTab.core.mjs';
import {tapProbe} from './right-hand-tap-fixtures.cjs';
import {buildPlaybackTimeline,getPracticeEvents} from '../js/score-playback.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {practiceEvents} from '../js/media-practice.js';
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
function example(at,worker=false,source=xml) {
  const settings=new at.Settings();
  let score=at.importer.ScoreLoader.loadScoreFromBytes(new TextEncoder().encode(source),settings);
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

const input=(midi,at)=>({type:'note-on',midi,channel:1,at});

for(const hex of [false,true]) {
  test('hidden chord tones and isolated onsets are neutral only where written, Hex='+hex,()=>{
    const events=getPracticeEvents(example(core),'0');
    const wait=new WaitSession(events,{hex}), live=new RealtimeSession(events,{hex});
    live.started=true;
    function play(index,midi,at,type) {
      const n=input(midi,at);
      assert.equal(wait.noteOn(index,n).type,type);
      assert.equal(live.noteOn(n,at).type,type);
      wait.noteOff(n,index);live.noteOff(n);
    }
    play(0,64,0,'ignored-ornament');
    assert.equal(wait.held.size+live.held.size,0);
    play(0,60,10,'correct');
    play(0,67,20,'correct');
    play(1,71,30,'ignored-ornament'); // Last string after Wait moved.
    play(1,62,events[0].endTimeMs,'ignored-ornament');
    play(1,65,events[0].endTimeMs*2,'ignored-ornament');
    assert.equal(wait.stats().pending,1);
    assert.equal(live.stats().pending,1);
    play(1,64,events[1].startTimeMs-100,'wrong'); // Old chord.
    play(1,66,events[1].startTimeMs-50,'wrong'); // Unrelated pitch.
    play(1,69,events[1].startTimeMs,'correct');
    live.finish();
    for (const s of [wait,live]) {
      const {correct,wrong,missed,pending}=s.stats();
      assert.deepEqual([correct,wrong,missed,pending],[3,2,0,0]);
    }
  });

  test('a required unison wins over an optional hidden pitch, Hex='+hex,()=>{
    const timeline=example(core);
    const hiddenNote=timeline.events[0].notes.find(n=>n.playbackOnly);
    hiddenNote.midi=60;
    const events=getPracticeEvents(timeline,'0');
    const wait=new WaitSession(events,{hex}),live=new RealtimeSession(events,{hex});
    live.started=true;
    assert.equal(wait.noteOn(0,input(60,0)).type,'correct');
    assert.equal(live.noteOn(input(60,0),0).type,'correct');
  });

  test('visible and hidden grace notes can be played or omitted, Hex='+hex,()=>{
    for(const attr of ['',hidden]) {
      const source=xml.replace('<note><pitch><step>A','<note'+attr+'><grace/><pitch><step>G</step><octave>4</octave></pitch>'+
        '<type>eighth</type></note><note><pitch><step>A');
      const timeline=example(probe.at,true,source);
      const events=getPracticeEvents(timeline,0);
      assert.deepEqual(events.map(e=>e.pitches),[[60,67],[69]]);
      assert.deepEqual(events[1].gracePitches,[67]);
      for(const include of [false,true]) {
        const wait=new WaitSession(events,{hex}),live=new RealtimeSession(events,{hex});
        live.started=true;
        for(const [index,event] of events.entries()) {
          if(index && include) {
            const grace=input(67,event.graceStartTimeMs);
            assert.equal(wait.noteOn(index,grace).type,'ignored-ornament');
            assert.equal(live.noteOn(grace,grace.at).type,'ignored-ornament');
            wait.noteOff(grace,index);live.noteOff(grace);
          }
          for(const pitch of event.pitches) {
            const n=input(pitch,event.startTimeMs);
            wait.noteOn(index,n);live.noteOn(n,n.at);
            wait.noteOff(n,index);live.noteOff(n);
          }
        }
        live.finish();
        for(const session of [wait,live])assert.equal(session.stats().accuracy,100);
      }
    }
  });
}

const graceNote=(step,staff=2)=>'<note><grace/><pitch><step>'+step+'</step><octave>4</octave></pitch>'+
  '<type>16th</type><staff>'+staff+'</staff></note>';
const twoStaves=xml.slice(0,xml.indexOf('<note')).replace('</attributes>','<staves>2</staves></attributes>')+
  graceNote('D')+graceNote('F')+note('A').replace('</note>','<staff>1</staff></note>')+
  '<note><rest/><duration>3</duration><type>half</type><dot/><staff>1</staff></note>'+
  '<backup><duration>4</duration></backup><note><rest measure="yes"/><duration>4</duration><voice>2</voice><staff>2</staff></note>'+
  '</measure></part></score-partwise>';

test('a cross-staff grace group remains optional without a principal on that staff',()=>{
  const timeline=example(core,false,twoStaves),events=getPracticeEvents(timeline,0);
  assert.deepEqual(events.map(e=>[e.startTick,e.pitches]),[[0,[69]]]);
  const graces=timeline.events.filter(e=>e.grace);
  assert.deepEqual(graces.map(e=>e.startTick),[0,60]);
  for(const hex of [true,false]) {
    const wait=new WaitSession(events,{hex}),live=new RealtimeSession(events,{hex});
    live.started=true;
    for(const grace of graces) {
      const n=input(grace.notes[0].midi,grace.startTimeMs);
      assert.equal(wait.noteOn(0,n).type,'ignored-ornament');
      assert.equal(live.noteOn(n,n.at).type,'ignored-ornament');
    }
    assert.equal(wait.stats().pending,1);
    assert.equal(live.stats().pending,1);
    assert.equal(wait.noteOn(0,input(69,80)).type,'correct');
    assert.equal(live.noteOn(input(69,80),80).type,'correct');
  }
});

test('a grace before a hidden principal keeps its own optional onset on the selected track',()=>{
  const grace=graceNote('B',1).replace('<note>','<note'+hidden+'>');
  const timeline=example(core,false,xml.replace(note('D',hidden),grace+note('D',hidden)));
  const beat=timeline.events.find(e=>e.grace),events=getPracticeEvents(timeline,0);
  const wait=new WaitSession(events),live=new RealtimeSession(events);
  live.started=true;
  const n=input(71,beat.startTimeMs);
  assert.equal(wait.noteOn(1,n).type,'ignored-ornament');
  assert.equal(live.noteOn(n,n.at).type,'ignored-ornament');
  beat.trackId='1';
  assert.equal(new WaitSession(getPracticeEvents(timeline,0)).noteOn(1,n).type,'wrong');
});

test('a zero-duration grace after the final required target still has a bounded onset after seeking',()=>{
  const event={id:'first',startTimeMs:0,endTimeMs:500,notes:[{id:'c',midi:60}],optionalAttacks:[
    {midi:66,startTimeMs:2000,endTimeMs:2000},
    {midi:65,startTimeMs:2500,endTimeMs:2550}
  ]};
  for(const hex of [false,true]) {
    const session=new RealtimeSession([event],{hex});
    function press(midi,at) {
      const n=input(midi,at),result=session.noteOn(n,at,0.5);
      session.noteOff(n);
      return result.type;
    }
    session.reset(2000,0.5);session.started=true;
    assert.equal(press(66,2000),'ignored-ornament');
    assert.equal(press(66,2079),'ignored-ornament');
    assert.equal(press(66,2080),'wrong');
    assert.equal(press(65,2500),'ignored-ornament');
    assert.equal(press(67,2500),'wrong');
    assert.equal(press(65,2550),'wrong');
    session.reset(2001,0.5);session.started=true;
    assert.equal(press(66,2002),'wrong');
  }
});

test('a seek, loop or media projection bounds isolated hidden attacks',()=>{
  const timeline=example(core),events=getPracticeEvents(timeline,0);
  const seek=new WaitSession(events);
  seek.skipBefore(1,1920);
  assert.equal(seek.noteOn(1,input(62,0)).type,'wrong');
  assert.equal(seek.noteOn(1,input(65,10)).type,'ignored-ornament');
  const state={expectedEvents:events,playbackTimeline:timeline,media:{preview:true,
    points:[{barIndex:0,barOccurence:0,barPosition:0,millisecondOffset:1000},
      {barIndex:0,barOccurence:0,barPosition:1,millisecondOffset:5000}]}};
  const projected=practiceEvents(state);
  const live=new RealtimeSession(projected);live.started=true;
  const play=(ms,speed=1)=>live.noteOn(input(62,ms),ms,speed).type;
  assert.equal(play(500),'wrong'); // The original synth time.
  assert.equal(play(1900,0.5),'wrong'); // Beyond the speed-adjusted early window.
  assert.equal(play(2000),'ignored-ornament');
  assert.equal(play(2160),'wrong');
  const loop=practiceEvents({...state,expectedEvents:[events[1]],practiceLoop:{range:{startTick:1920,endTick:3840}}});
  const wait=new WaitSession(loop);
  assert.equal(wait.noteOn(0,input(62,0)).type,'wrong');
  assert.equal(wait.noteOn(0,input(65,10)).type,'ignored-ornament');
  assert.deepEqual(events[1].optionalAttacks.map(h=>h.midi),[62,65]);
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
