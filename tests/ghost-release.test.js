import test from 'node:test';
import assert from 'node:assert/strict';
import {tapProbe,performance,connections} from './right-hand-tap-fixtures.cjs';

const probe=tapProbe(),a=probe.at;
function fixture(){
 const m=a.model,score=new m.Score(),master=new m.MasterBar(),track=new m.Track(),staff=new m.Staff(),bar=new m.Bar(),voice=new m.Voice();
 score.addMasterBar(master);score.addTrack(track);track.addStaff(staff);
 staff.stringTuning=new m.Tuning('Test',[64,59,55,50,45,40],false);
 staff.addBar(bar);bar.addVoice(voice);
 for(const [i,string,fret] of [[0,1,5],[1,1,0],[2,2,0],[3,1,0]]){
  const beat=new m.Beat(),note=new m.Note();voice.addBeat(beat);beat.duration=m.Duration.Sixteenth;beat.isEmpty=false;
  note.string=string;note.fret=fret;note.isHammerPullOrigin=i===0;note.isGhost=i===1;note.isLetRing=i===1;
  note.ghostReleaseAtBeatEnd=i===1;beat.addNote(note);
 }
 score.finish(new a.Settings());return score;
}
const destination=s=>s.tracks[0].staves[0].bars[0].voices[0].beats[1].notes[0];
function releases(at,score){
 const midi=new at.midi.MidiFile(),handler=new at.midi.AlphaSynthMidiFileHandler(midi),add=handler.addNote.bind(handler),notes=[];
 handler.addNote=(track,tick,length,key,velocity,channel)=>{notes.push([track,tick,length,key,velocity,channel]);add(track,tick,length,key,velocity,channel);};
 new at.midi.MidiFileGenerator(score,new at.Settings(),handler).generate();return notes;
}
test('unmarked or inapplicable properties do not change ordinary let-ring playback',()=>{
 const marked=probe.read(probe.gp(fixture())),note=destination(marked);note.isGhost=false;
 const expected=releases(a,marked);note.ghostReleaseAtBeatEnd=false;
 assert.deepEqual(releases(a,marked),expected);
 const ordinary=probe.read(probe.gp(marked));assert.equal(destination(ordinary).ghostReleaseAtBeatEnd,undefined);
 assert.doesNotMatch(probe.xml(probe.gp(ordinary)),/GtsGhostReleaseAtBeatEnd/);
});
