// Browser-local recipes, independent of live preferences and library backups.
import {applicableValue,presetNames,tolerancePresets} from './tolerance-presets.js';
import {validPitchSettling} from './midi-pitch.js';
import {validHeldNoteTolerance} from './held-note-tolerance.js';
import {validBriefErrorMs} from './brief-error-filter.js';

export const SAVED_TOLERANCE_KEY='gts.savedTolerancePresets';
const version=1;
const nameKey=name=>name.toLowerCase();
const keys=Object.keys(tolerancePresets.General);
const validName=name=>typeof name==='string' && name.trim().length>0 && name.length<=48 &&
  !/[\u0000-\u001f]/.test(name) && ![...presetNames,'Custom'].some(n=>nameKey(n)===nameKey(name.trim()));

// New settings need an explicit valid value. Never fill holes in old recipes
// with today's defaults or copy arbitrary properties into the application.
function clean(values){
  const result={};
  if(!values || typeof values!=='object')return result;
  for(const key of keys){
    const value=values[key];
    const valid=key==='heldNoteTolerance'?validHeldNoteTolerance(value):
      key==='extraStringTolerance'?['off','internal','all'].includes(value):
      key==='pitchSettlingMs'?validPitchSettling(value):typeof value==='boolean';
    if(valid)result[key]=value;
  }
  if(typeof values.ignoreBriefErrors==='boolean'){
    result.ignoreBriefErrors=values.ignoreBriefErrors;
    if(result.ignoreBriefErrors && validBriefErrorMs(values.minErrorMs))result.minErrorMs=values.minErrorMs;
  }
  return result;
}

export function currentTolerance(state){
  const values=clean({...state,ignoreBriefErrors:state.midi.ignoreBriefErrors,minErrorMs:state.midi.minErrorMs});
  return availableTolerance(state,values);
}

export function availableTolerance(state,values){
  const result=clean(values);
  for(const key of keys){
    if(applicableValue(state,tolerancePresets.General,key)===undefined)delete result[key];
  }
  if(!state.midi.activeInputId){
    delete result.ignoreBriefErrors;
    delete result.minErrorMs;
  }
  return result;
}

export function savedToleranceChanges(state,values){
  const practice={},midi={};
  for(const [key,value] of Object.entries(availableTolerance(state,values))){
    if(key==='ignoreBriefErrors' || key==='minErrorMs'){
      if(value!==state.midi[key])midi[key]=value;
    }else if(value!==state[key])practice[key]=value;
  }
  return Object.keys(practice).length || Object.keys(midi).length?{practice,midi}:null;
}

export function readSavedTolerances(storage=globalThis.localStorage){
  const raw=storage.getItem(SAVED_TOLERANCE_KEY);
  if(raw===null)return [];
  const data=JSON.parse(raw);
  if(data?.version!==version || !Array.isArray(data.presets))throw Error('Unsupported preset data');
  const presets=[],names=new Set();
  for(const item of data.presets){
    if(!validName(item?.name))continue;
    const name=item.name.trim(),values=clean(item.values);
    if(names.has(nameKey(name)) || !Object.keys(values).length)continue;
    names.add(nameKey(name));
    presets.push({name,values});
  }
  return presets;
}

export function changeSavedTolerance(name,values,storage=globalThis.localStorage){
  if(!validName(name))return 'Choose a name of 1–48 characters different from the built-in names.';
  name=name.trim();
  const presets=readSavedTolerances(storage);
  const index=presets.findIndex(item=>nameKey(item.name)===nameKey(name));
  if(values===null){
    if(index<0)return 'That saved preset is no longer available.';
    presets.splice(index,1);
  }else{
    if(index>=0)return 'That name is already used. Choose another name.';
    const settings=clean(values);
    if(!Object.keys(settings).length)return 'There are no available settings to save.';
    presets.push({name,values:settings});
  }
  storage.setItem(SAVED_TOLERANCE_KEY,JSON.stringify({version,presets}));
  return null;
}
