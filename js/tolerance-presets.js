// Practice preferences stay separate from the brief filter saved per MIDI input.
import {DEFAULT_PITCH_SETTLING_MS} from './midi-pitch.js';
const general=Object.freeze({
  pitchSettlingMs:DEFAULT_PITCH_SETTLING_MS,
  groupChordStrums:true, ringingBeforeRake:false, partialAfterRake:false, recoverMissedRake:false,
  heldNoteTolerance:'two', extraStringTolerance:'internal', filterHexSpikes:true,
  filterHexSemitones:false, filterScoreRange:false,
});
export const tolerancePresets=Object.freeze({
  General:general,
  Chords:Object.freeze({...general,heldNoteTolerance:'four',pitchSettlingMs:80,ringingBeforeRake:true,partialAfterRake:true,recoverMissedRake:true,
    extraStringTolerance:'all',filterScoreRange:true}),
  Soloing:Object.freeze({...general,heldNoteTolerance:'off',extraStringTolerance:'off'}),
});
export const presetNames=Object.freeze(Object.keys(tolerancePresets));
const keys=Object.keys(general);

// Keep the input-specific filter out of the practice profiles. Connecting or
// switching profiles must never apply a preset to a device.
export const presetBriefMs=preset=>preset===tolerancePresets.Chords?50:0;

// Show unavailable settings but skip them when matching or applying.
export function applicableValue(state,preset,key){
  if(key==='ignoreBriefErrors')return state.midi.activeInputId?presetBriefMs(preset)>0:undefined;
  const hex=state.inputMode==='hex-6ch';
  if(key==='filterScoreRange'){
    if(state.additionalPracticeTrackIds?.length)return;
    return hex && preset[key];
  }
  if(!hex && (key==='filterHexSpikes' || key==='filterHexSemitones'))return;
  if(state.mode!=='wait' && (key==='ringingBeforeRake' || key==='partialAfterRake' || key==='recoverMissedRake'))return;
  return preset[key];
}

function briefMatches(state,preset){
  const enabled=applicableValue(state,preset,'ignoreBriefErrors');
  return enabled===undefined || (Boolean(state.midi.ignoreBriefErrors)===enabled &&
    (!enabled || state.midi.minErrorMs===presetBriefMs(preset)));
}

export function presetChanges(state,name){
  if(!Object.hasOwn(tolerancePresets,name))return null;
  const preset=tolerancePresets[name],practice={},midi={};
  for(const key of keys){
    const value=applicableValue(state,preset,key);
    if(value!==undefined && value!==state[key])practice[key]=value;
  }
  if(!briefMatches(state,preset)){
    midi.ignoreBriefErrors=applicableValue(state,preset,'ignoreBriefErrors');
    if(midi.ignoreBriefErrors)midi.minErrorMs=presetBriefMs(preset);
  }
  return Object.keys(midi).length || Object.keys(practice).length?{practice,midi}:null;
}

// The Practice summary refreshes during playback. Only build a patch on Apply.
export function matchingPresets(state){
  return presetNames.filter(name=>briefMatches(state,tolerancePresets[name]) && keys.every(key=>{
    const value=applicableValue(state,tolerancePresets[name],key);
    return value===undefined || value===state[key];
  }));
}
