import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const file = new URL('../assets/vendor/alphatab/alphaTab.js', import.meta.url);
const source = fs.readFileSync(file, 'utf8');
const end = source.lastIndexOf('});');
const context = vm.createContext({ process, console, TextEncoder, TextDecoder, Map });
vm.runInContext(source.slice(0, end) + 'exports.probe={TinySoundFont,Hydra,ByteBuffer,JsonConverter};' + source.slice(end), context);
const a = context.alphaTab, m = a.model;
const { TinySoundFont, Hydra, ByteBuffer, JsonConverter } = a.probe;

test('the stock synth starts all notes at the sample start', () => {
  const hydra = new Hydra();
  const soundFont = fs.readFileSync(new URL('../assets/vendor/alphatab/soundfont/sonivox.sf2', import.meta.url));
  hydra.load(ByteBuffer.fromBuffer(Uint8Array.from(soundFont)));
  for (const [key, milliseconds, expected] of [[70,200,0],[71,200,0],[65,300,0],[75,0,0]]) {
    const synth = new TinySoundFont(44100);
    synth.loadPresets(hydra, new Set([27]), new Set(), false);
    synth.channelSetPresetNumber(0, 27);
    const note = new a.midi.NoteOnEvent(0, 0, 0, key, 75, milliseconds);
    synth.processMidiMessage(JsonConverter.jsObjectToMidiEvent(structuredClone(JsonConverter.midiEventToJsObject(note))));
    assert.equal(synth._voices.find(v => v.playingKey === key).sourceSamplePosition, expected);
  }
});
