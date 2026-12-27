import test from 'node:test';
import assert from 'node:assert/strict';
import {readPracticePreferences,createToleranceProfiles} from '../js/practice-preferences.js';
import {matchingPresets,presetChanges,tolerancePresets} from '../js/tolerance-presets.js';
import {availableTolerance,currentTolerance,savedToleranceChanges,changeSavedTolerance,readSavedTolerances} from '../js/saved-tolerance-presets.js';

function storage(raw=null){
  return {getItem:()=>raw,setItem:(_,s)=>{raw=s;}};
}
function setup(){
  return {...tolerancePresets.Chords,mode:'wait',inputMode:'hex-6ch',ui:{},
    midi:{activeInputId:'usb',availableInputs:[{id:'usb',name:'TriplePlay'}],ignoreBriefErrors:true,minErrorMs:95}};
}

test('grouping belongs to all built-ins, custom edits stay local to the active profile',()=>{
  const store=storage(),state=setup();
  Object.assign(state,readPracticePreferences(store),{mode:'wait'});
  const profiles=createToleranceProfiles(state,store);
  profiles.sync(state);
  state.midi.minErrorMs=50;
  assert.deepEqual(matchingPresets(state),['Chords']);
  state.groupChordStrums=false;
  assert.deepEqual(matchingPresets(state),[]);
  for(const name of Object.keys(tolerancePresets))assert.equal(presetChanges(state,name).practice.groupChordStrums,true);
  profiles.save(state);
  assert.equal(readPracticePreferences(store).groupChordStrums,true);
  const restored=createToleranceProfiles(readPracticePreferences(store),store);
  restored.sync(state);
  assert.equal(state.groupChordStrums,false);
});

test('Four and Five persist independently in the Fishman profile, general settings and named presets',()=>{
  const state=setup(),store=storage(),saved=storage();
  state.heldNoteTolerance='four';
  const profiles=createToleranceProfiles(state,store);
  profiles.sync(state);
  state.heldNoteTolerance='five';
  profiles.save(state);
  const general=readPracticePreferences(store);
  assert.equal(general.heldNoteTolerance,'four');
  const loaded=createToleranceProfiles(general,store);
  state.heldNoteTolerance='three';
  loaded.sync(state);
  assert.equal(state.heldNoteTolerance,'five');
  for(const value of ['four','five']){
    assert.equal(changeSavedTolerance(value,{heldNoteTolerance:value},saved),null);
    assert.equal(readSavedTolerances(saved).at(-1).values.heldNoteTolerance,value);
  }
  assert.equal(tolerancePresets.Chords.heldNoteTolerance,'four');
});

test('save and delete are explicit, do not overwrite names, and do not change live settings',()=>{
  const state=setup(),store=storage();
  state.heldNoteTolerance='two';
  const values=currentTolerance(state);
  assert.equal(changeSavedTolerance(' Chords ',values,store).length>0,true);
  assert.ok(changeSavedTolerance('  ',values,store));
  assert.equal(changeSavedTolerance(' My set ',values,store),null);
  assert.ok(changeSavedTolerance('MY SET',{heldNoteTolerance:'off'},store));
  const [preset]=readSavedTolerances(store);
  assert.equal(preset.name,'My set');
  assert.equal(savedToleranceChanges(state,preset.values),null);
  state.heldNoteTolerance='three';state.midi.minErrorMs=55;state.midi.ignoreBriefErrors=false;
  assert.deepEqual(savedToleranceChanges(state,preset.values),
    {practice:{heldNoteTolerance:'two'},midi:{ignoreBriefErrors:true,minErrorMs:95}});
  assert.equal(changeSavedTolerance(preset.name,null,store),null);
  assert.deepEqual(readSavedTolerances(store),[]);
  assert.equal(state.heldNoteTolerance,'three');
});

test('missing, invalid, unsupported and hidden settings do not replace current choices',()=>{
  const data={version:1,presets:[null,{name:'Chords',values:{groupChordStrums:false}},
    {name:'Old',values:{retired:true,heldNoteTolerance:'many',partialAfterRake:'false',extraStringTolerance:'all',
      pitchSettlingMs:40,ignoreBriefErrors:true,minErrorMs:200,filterScoreRange:true,ringingBeforeRake:true}},
    {name:'old',values:{groupChordStrums:false}},{name:'Empty',values:{retired:true}}]};
  const presets=readSavedTolerances(storage(JSON.stringify(data)));
  assert.equal(presets.length,1);
  const state=setup();state.midi.activeInputId='';state.inputMode='single-channel';state.mode='realtime';
  state.additionalPracticeTrackIds=['2'];
  state.extraStringTolerance='off';
  const active={pitchSettlingMs:40,extraStringTolerance:'all'};
  assert.deepEqual(availableTolerance(state,presets[0].values),active);
  assert.deepEqual(savedToleranceChanges(state,presets[0].values),{practice:active,midi:{}});
  assert.equal(currentTolerance(state).extraStringTolerance,'off');
  assert.equal(savedToleranceChanges(state,{pitchSettlingMs:state.pitchSettlingMs}),null);
  assert.equal(currentTolerance(state).filterHexSpikes,undefined);
  assert.equal(currentTolerance(state).groupChordStrums,true);
  for(const raw of ['{invalid',JSON.stringify({...data,version:99})]){
    const store=storage(raw);
    assert.throws(()=>changeSavedTolerance('New',currentTolerance(state),store));
    assert.equal(store.getItem(),raw);
  }
});
