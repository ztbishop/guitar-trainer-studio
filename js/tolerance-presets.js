// Practice preferences stay separate from the brief filter saved per MIDI input.
import {DEFAULT_PITCH_SETTLING_MS} from './midi-pitch.js';
const general=Object.freeze({
  pitchSettlingMs:DEFAULT_PITCH_SETTLING_MS,
  allowWrittenBendRanges:true, ringingBeforeRake:false, partialAfterRake:false,
  heldNoteTolerance:'two', extraStringTolerance:'internal', filterHexSpikes:true,
  filterHexSemitones:false, filterScoreRange:false,
});
export const tolerancePresets=Object.freeze({
  General:general,
  Chords:Object.freeze({...general,pitchSettlingMs:80,ringingBeforeRake:true,partialAfterRake:true,
    extraStringTolerance:'all',filterScoreRange:true}),
  Soloing:Object.freeze({...general,heldNoteTolerance:'off',extraStringTolerance:'off'}),
});
export const presetNames=Object.freeze(Object.keys(tolerancePresets));
const keys=Object.keys(general);

// Omit unavailable settings from the menu, comparison and application. Before X
// can become available in this same operation when held notes change to Two.
export function applicableValue(state,preset,key){
  if(key==='ignoreBriefErrors')return state.midi.activeInputId?false:undefined;
  const hex=state.inputMode==='hex-6ch';
  if(key==='filterScoreRange'){
    if(state.additionalPracticeTrackIds?.length)return;
    return hex && preset[key];
  }
  if(!hex && (key==='extraStringTolerance' || key==='filterHexSpikes' || key==='filterHexSemitones'))return;
  if(state.mode!=='wait' && (key==='ringingBeforeRake' || key==='partialAfterRake'))return;
  return preset[key];
}

const briefEnabled=state=>Boolean(state.midi.activeInputId && state.midi.ignoreBriefErrors);
export function presetChanges(state,name){
  if(!Object.hasOwn(tolerancePresets,name))return null;
  const practice={};
  for(const key of keys){
    const value=applicableValue(state,tolerancePresets[name],key);
    if(value!==undefined && value!==state[key])practice[key]=value;
  }
  const disableBrief=briefEnabled(state);
  return disableBrief || Object.keys(practice).length?{practice,disableBrief}:null;
}

// The Practice summary refreshes during playback. Only build a patch on Apply.
export function matchingPresets(state){
  if(briefEnabled(state))return [];
  return presetNames.filter(name=>keys.every(key=>{
    const value=applicableValue(state,tolerancePresets[name],key);
    return value===undefined || value===state[key];
  }));
}
