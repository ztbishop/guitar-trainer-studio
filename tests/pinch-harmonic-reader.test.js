import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const bundle=new URL('../assets/vendor/alphatab/alphaTab.js',import.meta.url);
const code=fs.readFileSync(bundle,'utf8'),end=code.lastIndexOf('});'),ctx=vm.createContext({process,console,Map,TextEncoder,TextDecoder});
vm.runInContext(code.slice(0,end)+'exports.pinchProbe={JsonConverter,NoteCloner,GpifParser,GpifWriter};'+code.slice(end),ctx);
const a=ctx.alphaTab,{JsonConverter,NoteCloner,GpifParser,GpifWriter}=a.pinchProbe,m=a.model;
const coreFile=new URL('../assets/vendor/alphatab/alphaTab.core.mjs',import.meta.url);
const core=coreFile?await import(coreFile):null;
function fixture(marked=5){
 const s=new m.Score(),t=new m.Track(),st=new m.Staff();s.addTrack(t);t.addStaff(st);t.playbackInfo.program=30;st.stringTuning=new m.Tuning('Standard',[64,59,55,50,45,40],false);
 for(let i=0;i<2;i++){const mb=new m.MasterBar(),b=new m.Bar(),v=new m.Voice(),e=new m.Beat(),n=new m.Note();mb.isRepeatStart=i===0;mb.repeatCount=i===1?2:0;s.addMasterBar(mb);st.addBar(b);b.addVoice(v);v.addBeat(e);e.duration=m.Duration.Whole;n.string=2;n.fret=12;n.harmonicType=m.HarmonicType.Pinch;n.harmonicValue=5;n.gtsPinchHarmonicSemitones=marked;n.isTieDestination=i===1;n.vibrato=m.VibratoType.Slight;e.addNote(n);if(!i){const other=new m.Note();other.string=6;other.fret=5;e.addNote(other);}}
 s.finish(new a.Settings());return s;
}
const bytes=s=>new a.exporter.Gp7Exporter().export(s,new a.Settings());
const load=(lib,b)=>lib.importer.ScoreLoader.loadScoreFromBytes(b,new lib.Settings());
function verify(lib,s,pitch){const bars=s.tracks[0].staves[0].bars,origin=bars[0].voices[0].beats[0].notes[0],dest=bars[1].voices[0].beats[0].notes[0];assert.equal(dest.tieOrigin,origin);for(const n of [origin,dest]){assert.equal(n.realValue,pitch);assert.equal(n.fret,12);assert.equal(n.harmonicType,lib.model.HarmonicType.Pinch);assert.equal(n.harmonicValue,5);assert.equal(n.vibrato,lib.model.VibratoType.Slight);}for(const smf of [false,true]){const midi=new lib.midi.MidiFile(),handler=new lib.midi.AlphaSynthMidiFileHandler(midi,smf),notes=[];handler.addNote=(_t,tick,length,key)=>notes.push([tick,length,key]);const g=new lib.midi.MidiFileGenerator(s,new lib.Settings(),handler);g.generate();assert.deepEqual(notes.sort(),[[0,7680,pitch],[0,3840,69],[7680,7680,pitch],[7680,3840,69]].sort());}}
test('invalid worker markers and markers on other native harmonic types/nodes stay native',()=>{for(const value of [0,4,5.5,-5,NaN,Infinity,'5',true]){const s=fixture();for(const b of s.tracks[0].staves[0].bars)b.voices[0].beats[0].notes[0].gtsPinchHarmonicSemitones=value;const worker=JsonConverter.jsObjectToScore(structuredClone(JsonConverter.scoreToJsObject(s)),new a.Settings());verify(a,worker,81);}for(const [type,node,pitch]of [[m.HarmonicType.Natural,5,69],[m.HarmonicType.Pinch,12,69],[m.HarmonicType.Tap,5,81],[m.HarmonicType.None,5,57]]){const s=fixture();for(const b of s.tracks[0].staves[0].bars){const n=b.voices[0].beats[0].notes[0];n.harmonicType=type;n.harmonicValue=node;assert.equal(n.realValue,pitch);}}});
test('unmodified GP roundtrip retains the native pinch harmonic on each part',()=>{for(const api of [a,core])verify(api,load(api,bytes(fixture())),81);});
