import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeAlphaTab} from './fretboard-fixtures.js';
import * as core from '../assets/vendor/alphatab/alphaTab.core.mjs';

const banks=[
  ['Standard','../assets/vendor/alphatab/soundfont/sonivox.sf2'],
  ['High quality','../assets/soundfonts/GeneralUser-GS.v2.0.3.sf3'],
];
const programs=Array.from({length:128},(_,i)=>i);

for(const [bundle,library] of [['classic',nativeAlphaTab()],['core',core]]) {
  test(`${bundle} synth decodes all General MIDI instruments and the standard kit in both banks`,()=>{
    const file=new library.midi.MidiFile();
    for(const program of programs)file.addEvent(new library.midi.ProgramChangeEvent(0,program,0,program));
    file.addEvent(new library.midi.NoteOnEvent(0,128,9,38,100));
    file.addEvent(new library.midi.NoteOffEvent(0,256,9,38,0));
    const idle={on:()=>{}};
    const player=new library.synth.AlphaSynth({
      sampleRate:44100,ready:{on:fn=>fn()},sampleRequest:idle,samplesPlayed:idle,
      open(){},resetSamples(){},stop(){},
    },500);
    player.loadMidiFile(file);
    const guitarSamples=[];
    for(const [name,path] of banks) {
      let ready=false,loadError;
      const offReady=player.readyForPlayback.on(()=>{ready=true;});
      const offError=player.soundFontLoadFailed.on(error=>{loadError=error;});
      ready=false; // The ready event can replay the state of the previous bank.
      player.loadSoundFont(Uint8Array.from(readFileSync(new URL(path,import.meta.url))),false);
      offReady();
      offError();
      assert.ifError(loadError);
      assert(ready,`${name} must finish decoding the requested samples`);
      const presets=player.synthesizer.presets;
      for(const program of programs) {
        const preset=presets.find(value=>value.bank===0 && value.presetNumber===program);
        assert(preset?.regions.some(region=>region.samples.length),`${name} missing program ${program}`);
      }
      const drums=presets.find(value=>value.bank===128 && value.presetNumber===0);
      assert(drums?.regions.some(region=>region.loKey<=38 && region.hiKey>=38 && region.samples.length),
        `${name} missing the standard snare`);
      const guitar=presets.find(value=>value.bank===0 && value.presetNumber===26);
      guitarSamples.push(guitar.regions.find(region=>region.samples.length).samples.slice(0,1024));
    }
    assert.notDeepEqual(...guitarSamples);
  });
}
