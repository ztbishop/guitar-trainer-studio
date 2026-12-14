import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../assets/vendor/alphatab/alphaTab.core.mjs';
import {AppState} from '../js/app-state.js';
import {buildPlaybackTimeline,getPracticeEvents} from '../js/score-playback.js';
import {buildExpectedEventsFromPracticeTrack,updateActiveTargetsFromPlayback} from '../js/practice-engine.js';
import {noteStatesFromRecords,buildNotationMarks} from '../js/practice-visuals.js';
import {WaitSession} from '../js/wait-session.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {fretboardBeats} from '../js/fretboard-context.js';
import {attackSlots} from '../js/attack-rules.js';

const note=(pitch,tie='',hidden=false)=>'<note'+(hidden?' print-object="no"':'')+'>'+
  '<pitch><step>'+pitch[0]+'</step><octave>'+pitch[1]+'</octave></pitch><duration>1</duration>'+
  (tie?'<tie type="'+tie+'"/>':'')+'<type>quarter</type>'+
  (tie?'<notations><tied type="'+tie+'"/></notations>':'')+'</note>';
const names=['Treble','Bass','Backing'];
const parts=[
  [note('C4')+note('D4','start'), note('D4','stop')+note('F4')],
  [note('C4')+note('G3'), note('A3')+note('B3','',true)],
  [note('G5')+note('F5'), note('E5')+note('D5')],
];
const source='<score-partwise version="4.0"><part-list>'+
  names.map((name,i)=>'<score-part id="P'+i+'"><part-name>'+name+'</part-name></score-part>').join('')+'</part-list>'+
  parts.map(([a,b],i)=>'<part id="P'+i+'"><measure number="1"><attributes><divisions>1</divisions><time><beats>2</beats><beat-type>4</beat-type></time></attributes>'+
    '<barline location="left"><repeat direction="forward"/></barline>'+a+'</measure><measure number="2">'+b+
    '<barline location="right"><repeat direction="backward" times="2"/></barline></measure></part>').join('')+'</score-partwise>';

function example() {
  const settings=new core.Settings();
  const score=core.importer.ScoreLoader.loadScoreFromBytes(new TextEncoder().encode(source),settings);
  const generator=new core.midi.MidiFileGenerator(score,settings,new core.midi.AlphaSynthMidiFileHandler(new core.midi.MidiFile()));
  generator.generate();
  return {tracks:score.tracks,timeline:buildPlaybackTimeline(generator.tickLookup,{score,tempo:120})};
}
const input=(midi,at,channel=1)=>({type:'note-on',midi,at,channel});

test('Wait and Realtime grade both parts once per pitch and retain both printed unison notes',()=>{
  const {timeline}=example();
  const events=getPracticeEvents(timeline,'0,1');
  const pass=[[60],[55,62],[57],[65]];
  assert.deepEqual(events.map(e=>e.pitches),[...pass,...pass]);
  assert.deepEqual(events[0].notes.map(n=>n.trackId),['0','1']);
  assert.equal(new Set(events.map(e=>e.id)).size,8);
  assert.deepEqual(getPracticeEvents(timeline,'0').map(e=>e.pitches),[[60],[62],[65],[60],[62],[65]]);
  assert(timeline.events.every(e=>e.notes.every(n=>!Object.hasOwn(n,'trackId'))),'source events unchanged');
  for(const hex of [false,true]) {
    const wait=new WaitSession(events,{hex});
    const rt=new RealtimeSession(events,{hex}); rt.started=true;
    for(const [i,e] of events.entries()) {
      for(const [j,midi] of e.pitches.entries()) {
        const at=e.startTimeMs+j*10, played=input(midi,at,j+1);
        assert.equal(wait.noteOn(i,played).complete,j===e.pitches.length-1);
        assert.equal(rt.noteOn(played,at).type,'correct');
      }
    }
    rt.finish();
    for(const session of [wait,rt]) {
      assert.equal(session.stats().total,10);
      assert.equal(session.stats().correct,10);
      assert.equal(session.stats().wrong,0);
      const marks=buildNotationMarks(events,events[0],noteStatesFromRecords(session.records));
      assert.equal(marks.filter(mark=>mark.active && mark.state==='correct').length,2);
    }
    const silent=new RealtimeSession(events,{hex});silent.started=true;silent.finish();
    assert.equal(silent.stats().missed,10);
  }
});

test('loops, keyboard browsing, and the repeat-bar guard follow the whole selection',()=>{
  const {tracks,timeline}=example();
  const range={startTick:1920,endTick:3840};
  Object.assign(AppState,{tracks,playbackTimeline:timeline,practiceTrackId:'1',additionalPracticeTrackIds:['0'],
    practiceLoop:{enabled:true,range},tickPosition:1920});
  const expected=buildExpectedEventsFromPracticeTrack();
  assert.deepEqual(expected.map(e=>e.pitches),[[57],[65]]);
  assert.equal(updateActiveTargetsFromPlayback(2880).notes[0].trackId,'0');
  assert.deepEqual(new Set(fretboardBeats(timeline,'0,1',range).map(e=>e.trackId)),new Set(['0','1']));
  timeline.similePracticeIssues=[{trackId:'2',measureNumber:5}];
  assert.equal(buildExpectedEventsFromPracticeTrack().length,2);
  timeline.similePracticeIssues.push({trackId:'0',measureNumber:6});
  assert.deepEqual(buildExpectedEventsFromPracticeTrack(),[]);
  updateActiveTargetsFromPlayback(2880);
  assert.match(AppState.trainer.status,/Track 1/);
  assert.match(AppState.trainer.summary,/Repeat bar 6/);
  assert.equal(getPracticeEvents(timeline,'1').length,6);
});

test('mixed Hex unisons keep distinct strings within a single track, without an extra attack for doubling',()=>{
  const group={mixedTracks:true,notes:[
    {id:'first',trackId:'0',midi:64,string:1},
    {id:'doubled',trackId:'1',midi:64,string:3},
    {id:'second',trackId:'0',midi:64,string:2},
  ]};
  assert.deepEqual(attackSlots(group,true,false).map(slot=>slot.noteIds),[['first','doubled'],['second']]);
  assert.equal(attackSlots(group,false,false).length,1);
});

test('an intervening attack on another track closes the earlier window and keeps its grace optional',()=>{
  const {timeline}=example();
  const first=timeline.events.find(e=>e.trackId==='0');
  first.endTick=2880;
  timeline.events=timeline.events.filter(e=>e.trackId!=='0' || e.startTick!==960);
  const grace=timeline.events.find(e=>e.trackId==='1');
  grace.grace=true;
  const principal=timeline.events.find(e=>e.trackId==='1' && e.startTick===960);
  principal.gracePitches=[53];principal.graceStartTick=800;
  const events=getPracticeEvents(timeline,'0,1');
  assert.equal(getPracticeEvents(timeline,'0')[0].targetEndTick,2880);
  assert.equal(events[0].targetEndTick,960);
  assert.equal(events[0].notes.length,1);
  const wait=new WaitSession(events);
  assert.equal(wait.noteOn(1,input(53,420)).type,'ignored-ornament');
  assert.equal(wait.stats().wrong,0);
  assert.equal(wait.noteOn(1,input(65,440)).type,'wrong');
  assert.equal(wait.noteOn(1,input(55,500)).type,'correct');
  assert.equal(wait.stats().wrong,1);
});
