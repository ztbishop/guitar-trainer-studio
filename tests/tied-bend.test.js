import test from 'node:test';
import assert from 'node:assert/strict';
import { tapProbe } from './right-hand-tap-fixtures.cjs';

const probe = tapProbe(), a = probe.at;

function fixture() {
  const m = a.model, score = new m.Score(), track = new m.Track(), staff = new m.Staff();
  score.addTrack(track);
  track.addStaff(staff);
  staff.stringTuning = new m.Tuning('Test', [64,59,55,50,45,40], true);
  for (let i = 0; i < 2; i++) {
    const master = new m.MasterBar(), bar = new m.Bar(), voice = new m.Voice(), beat = new m.Beat();
    master.timeSignatureNumerator = 4;
    master.timeSignatureDenominator = 4;
    master.isRepeatStart = i === 0;
    master.repeatCount = i === 1 ? 2 : 0;
    score.addMasterBar(master);
    staff.addBar(bar);
    bar.addVoice(voice);
    voice.addBeat(beat);
    beat.duration = m.Duration.Whole;
    const note = new m.Note(), partner = new m.Note();
    note.string = 1;
    note.fret = 7;
    note.gtsTiedBend = i === 0;
    note.isTieDestination = i === 1;
    note.addBendPoint(new m.BendPoint(0, i === 0 ? 0 : 4));
    note.addBendPoint(new m.BendPoint(60, 4));
    partner.string = 2;
    partner.fret = 4;
    beat.addNote(note);
    beat.addNote(partner);
  }
  score.finish(new a.Settings());
  return score;
}

const first = score => score.tracks[0].staves[0].bars[0].voices[0].beats[0].notes[0];

function playback(library, score, smf = false) {
  const handler = new library.midi.AlphaSynthMidiFileHandler(new library.midi.MidiFile(), smf);
  const attacks = [], bends = [];
  handler.addNote = (_track, tick, length, pitch) => attacks.push([tick, length, pitch]);
  handler.addNoteBend = (_track, tick, _channel, pitch, value) => bends.push([tick, pitch, value]);
  const generator = new library.midi.MidiFileGenerator(score, new library.Settings(), handler);
  generator.generate();
  return { attacks, bends, visits:Array.from(generator.tickLookup.masterBars, bar => bar.masterBar.index) };
}

test('a non-hold continuation, standard MIDI and unmarked GP use native bend events', () => {
  const score = probe.read(probe.gp(fixture())), origin = first(score);
  const stock = playback(a, score, true);
  origin.gtsTiedBend = false;
  assert.deepEqual(playback(a, score), stock);
  origin.tieDestination.bendPoints[1].value = 2;
  const changed = playback(a, score);
  origin.gtsTiedBend = true;
  assert.deepEqual(playback(a, score), changed);
});
