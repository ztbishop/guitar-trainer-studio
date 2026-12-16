import test from 'node:test';
import assert from 'node:assert/strict';
import {tapProbe} from './right-hand-tap-fixtures.cjs';
import {buildPlaybackTimeline} from '../js/score-playback.js';

const probe=tapProbe(),a=probe.at;
function fixture(){
 const m=a.model,s=new m.Score(),track=new m.Track(),staff=new m.Staff();s.addTrack(track);track.addStaff(staff);staff.stringTuning=new m.Tuning('Test',[64,59,55,50,45,40],false);
 for(let i=0;i<4;i++){
  const master=new m.MasterBar(),bar=new m.Bar(),upper=new m.Voice();
  if(i===1)master.gtsPerformedBarTicks=3360;
  if(i===2){master.timeSignatureNumerator=7;master.timeSignatureDenominator=8;master.gtsPerformedBarTicks=3840;master.isRepeatStart=true;master.repeatCount=2;}
  s.addMasterBar(master);staff.addBar(bar);bar.addVoice(upper);
  function note(v,d,string){const b=new m.Beat(),n=new m.Note();v.addBeat(b);b.duration=d;b.isEmpty=false;n.string=string;n.fret=0;b.addNote(n);return n;}
  for(let j=0;j<(i===1||i===2?7:8);j++){
   const n=note(upper,m.Duration.Eighth,i===0&&j===0?1:2);
   if(i===0&&j===0){n.isLetRing=true;n.gtsFineBendMidpoint=12;n.addBendPoint(new m.BendPoint(0,0));n.addBendPoint(new m.BendPoint(60,1));}
  }
  const lower=new m.Voice();bar.addVoice(lower);
  if(i===2)for(let j=0;j<2;j++)note(lower,m.Duration.Half,3);
  else {const empty=new m.Beat();empty.isEmpty=true;empty.duration=m.Duration.Whole;lower.addBeat(empty);}
 }
 s.finish(new a.Settings());return s;
}
const bent=s=>s.tracks[0].staves[0].bars[0].voices[0].beats[0].notes[0];
function performance(at,s){
 const settings=new at.Settings(),midi=new at.midi.MidiFile(),handler=new at.midi.AlphaSynthMidiFileHandler(midi),g=new at.midi.MidiFileGenerator(s,settings,handler);g.generate();
 const midiEvents=Array.from(midi.tracks[0].events),timeline=buildPlaybackTimeline(g.tickLookup,{tempo:s.tempo});
 return {bars:Array.from(g.tickLookup.masterBars,b=>[b.masterBar.index+1,b.start,b.end]),timeline:timeline.measures.map(b=>[b.startTick,b.endTick]),
  bends:midiEvents.filter(e=>e instanceof at.midi.NoteBendEvent&&e.noteKey===40).map(e=>[e.tick,e.value]),
  midi:midiEvents.flatMap(e=>e instanceof at.midi.NoteOnEvent?[[e.tick,'on',e.noteKey,e.noteVelocity]]:e instanceof at.midi.NoteOffEvent?[[e.tick,'off',e.noteKey]]:[])};
}
test('unmarked playback stays native and custom playback fields are absent from stock GP export',()=>{
 const bytes=probe.gp(fixture()),s=probe.read(bytes),ordinary=probe.read(bytes);bent(ordinary).gtsFineBendMidpoint=0;
 const marked=performance(a,s),plain=performance(a,ordinary);
 assert(plain.bends.some(([tick,value])=>tick===480&&value===2214592512));
 assert(plain.midi.some(e=>e[0]>480&&e[1]==='off'&&e[2]===40));
 assert.deepEqual(plain.midi.filter(e=>e[2]!==40),marked.midi.filter(e=>e[2]!==40));
 const xml=probe.xml(bytes);
 assert.doesNotMatch(xml,/GtsPerformedBarTicks|GtsFineBend/);
 assert.deepEqual(plain.timeline,marked.timeline);
});
