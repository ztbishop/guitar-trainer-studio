// A wheel message can complete a written connection, never start a phrase.
// Keep the raw Note On as the base even through a chain such as 5h7p5.
import {PITCH_SETTLE_MS} from './midi-pitch.js';

const LANDING_TOLERANCE=0.10; // semitones, independent of written bend ranges

export function singleNote(event,requireString=true) {
  if(!event || event.isPercussive || event.mixedTracks || event.mutedStrings?.length)return;
  const notes=event.notes;
  // A verified MusicXML notation copy can share its TAB note's single slot.
  const note=!requireString && notes.length===1?notes[0]:notes.find(n=>n.string>0);
  if(!note || notes.some(n=>n.isDead || n.bendRange || n.hasVibrato || n.trillMidi!=null ||
      n.tieOriginId!=null || n.tieDestinationId!=null ||
      n!==note && (n.pairedString!==note.string || n.midi!==note.midi)))return;
  return note;
}

export function nextConnection(events,index,source,at) {
  const current=events[index],next=events[index+1];
  if(!next || next.practiceBreakBefore || current.endTick!==next.startTick ||
      !next.notes.some(n=>n.legatoFrom))return null;
  const from=singleNote(current),to=singleNote(next);
  if(!from || !to || to.legatoFrom?.noteId!==from.id || to.string!==from.string ||
      to.midi===from.midi || source.midi!==from.midi)return null;
  return {index:index+1,channel:source.channel,rawMidi:source.rawMidi??source.midi,
    at,from:from.midi,midi:to.midi,kind:to.legatoFrom.kind};
}

export function legatoArrival(link,note,at,range) {
  if(!link || !range || note.channel!==link.channel || !Number.isFinite(at) ||
      at-link.at<=PITCH_SETTLE_MS || !Number.isInteger(note.bendValue) ||
      note.bendValue < -8192 || note.bendValue > 8191)return null;
  const soundingMidi=link.rawMidi+note.bendValue*range/8192;
  if(Math.abs(soundingMidi-link.midi)>LANDING_TOLERANCE)return null;
  return {rawMidi:link.rawMidi,bendValue:note.bendValue,range,soundingMidi,midi:link.midi};
}

// A converter may repeat a pitch-wheel landing as a new MIDI key.
export function isLandingRetrigger(landing,note,at) {
  return landing && note.channel===landing.channel && note.midi===landing.midi &&
    (note.rawMidi??note.midi)===landing.midi && at>=landing.at && at-landing.at<=PITCH_SETTLE_MS;
}
