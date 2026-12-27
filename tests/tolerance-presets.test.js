import test from 'node:test';
import assert from 'node:assert/strict';
import {applicableValue,matchingPresets,presetChanges,tolerancePresets} from '../js/tolerance-presets.js';
import {readPracticePreferences,createToleranceProfiles} from '../js/practice-preferences.js';

function setup(mode='wait',inputMode='hex-6ch'){
  return {...readPracticePreferences({getItem:()=>null}),mode,inputMode,
    midi:{activeInputId:'usb',availableInputs:[{id:'usb',name:'TriplePlay'}],ignoreBriefErrors:false,minErrorMs:65}};
}
function apply(state,name){
  const change=presetChanges(state,name);
  assert.ok(change);
  Object.assign(state,change.practice);
  Object.assign(state.midi,change.midi);
  assert.equal(presetChanges(state,name),null);
  assert(matchingPresets(state).includes(name));
}

test('Fishman Wait takes chord defaults without changing the input filter until Apply',()=>{
  const state=setup();
  const profiles=createToleranceProfiles(state,{getItem:()=>null});
  assert.deepEqual(matchingPresets(state),['General']);
  profiles.sync(state);
  assert.equal(state.heldNoteTolerance,'four');
  assert.equal(state.midi.ignoreBriefErrors,false);
  assert.deepEqual(matchingPresets(state),[]);
  assert.deepEqual(presetChanges(state,'Chords'),{practice:{},midi:{ignoreBriefErrors:true,minErrorMs:50}});
  apply(state,'Chords');
  apply(state,'Soloing');
  assert.equal(state.midi.ignoreBriefErrors,false);
  assert.equal(state.midi.minErrorMs,50);
  assert.equal(state.heldNoteTolerance,'off');
  assert.equal(state.extraStringTolerance,'off');
  assert(!state.recoverMissedRake && !state.ringingBeforeRake && !state.partialAfterRake && !state.filterScoreRange);
  apply(state,'Chords');
  assert(state.recoverMissedRake && state.ringingBeforeRake && state.partialAfterRake && state.filterScoreRange);
  assert.equal(state.extraStringTolerance,'all');
  assert.equal(state.heldNoteTolerance,'four');
  assert.equal(state.midi.ignoreBriefErrors,true);
  assert.equal(state.midi.minErrorMs,50);
  apply(state,'General');
  assert.equal(state.midi.ignoreBriefErrors,false);
  assert.equal(state.midi.minErrorMs,50);
  assert.equal(state.heldNoteTolerance,'two');
  assert.equal(state.extraStringTolerance,'internal');
  assert(!state.recoverMissedRake && !state.ringingBeforeRake && !state.partialAfterRake && !state.filterScoreRange);
});

test('Chords matches only 50 ms on a selected input, offline Apply never writes a device',()=>{
  for(const mode of ['wait','realtime'])for(const input of ['single-channel','hex-6ch']){
    const state=setup(mode,input);
    state.midi.activeInputId='';
    const original=structuredClone(state.midi);
    apply(state,'Chords');
    assert.deepEqual(state.midi,original);
    state.midi.activeInputId='usb';
    state.midi.ignoreBriefErrors=true;
    assert.deepEqual(matchingPresets(state),[]);
    apply(state,'Chords');
    assert.equal(state.heldNoteTolerance,'four');
    assert.equal(state.midi.minErrorMs,50);
    assert.equal(state.midi.ignoreBriefErrors,true);
    state.midi.minErrorMs=45;
    assert.deepEqual(matchingPresets(state),[]);
    state.midi.minErrorMs=50;
    assert.deepEqual(matchingPresets(state),['Chords']);
  }
});

test('Poly applies the extra-string scope, skips Hex filters and preserves Wait options in Realtime',()=>{
  const state={...setup('realtime','single-channel'),filterHexSemitones:true,filterHexSpikes:false,
    extraStringTolerance:'all',ringingBeforeRake:true,partialAfterRake:true};
  assert.deepEqual(matchingPresets(state),[]);
  apply(state,'Chords');
  assert.equal(state.pitchSettlingMs,80);
  assert.equal(state.extraStringTolerance,'all');
  assert.deepEqual(matchingPresets(state),['Chords']);
  apply(state,'Soloing');
  assert.equal(state.extraStringTolerance,'off');
  assert(state.ringingBeforeRake && state.partialAfterRake);
  state.mode='wait';
  assert.deepEqual(matchingPresets(state),[]);
  apply(state,'General');
  assert.equal(state.extraStringTolerance,'internal');
  assert(!state.recoverMissedRake && !state.ringingBeforeRake && !state.partialAfterRake);
  apply(state,'Chords');
  assert(state.recoverMissedRake && state.ringingBeforeRake && state.partialAfterRake && !state.filterScoreRange);
  assert.equal(state.extraStringTolerance,'all');
  assert(state.filterHexSemitones && !state.filterHexSpikes);
  assert.deepEqual(matchingPresets(state),['Chords']);
});

test('the Chords comparison distinguishes an available Off setting from a hidden control',()=>{
  const state=setup('realtime','single-channel');
  const value=key=>applicableValue(state,tolerancePresets.Chords,key);
  assert.equal(value('ignoreBriefErrors'),true);
  assert.equal(value('filterScoreRange'),false);
  assert.equal(value('extraStringTolerance'),'all');
  for(const key of ['filterHexSpikes','filterHexSemitones','ringingBeforeRake','partialAfterRake','recoverMissedRake']){
    assert.equal(value(key),undefined,key);
  }
  state.midi.activeInputId='';
  state.additionalPracticeTrackIds=['2'];
  state.mode='wait';
  state.inputMode='hex-6ch';
  assert.equal(value('ignoreBriefErrors'),undefined);
  assert.equal(value('filterScoreRange'),undefined);
  assert.equal(value('filterHexSemitones'),false);
  assert.equal(value('ringingBeforeRake'),true);
});

test('only the enabled brief filter affects matching, with the saved duration preserved',()=>{
  const state=setup();
  state.midi.ignoreBriefErrors=true;
  assert.deepEqual(matchingPresets(state),[]);
  apply(state,'General');
  assert.equal(state.midi.minErrorMs,65);
  assert.equal(state.midi.ignoreBriefErrors,false);
  state.midi.ignoreBriefErrors=true;
  state.midi.activeInputId='';
  assert.deepEqual(matchingPresets(state),['General']);
  apply(state,'Soloing');
  assert.equal(state.midi.ignoreBriefErrors,true);
});

test('manual changes are Custom until values match again, with multi-track range left untouched',()=>{
  const state=setup();
  state.additionalPracticeTrackIds=['2'];
  state.filterScoreRange=true;
  assert.deepEqual(matchingPresets(state),['General']);
  for(const key of ['filterHexSpikes','filterHexSemitones']){
    state[key]=!state[key];
    assert.deepEqual(matchingPresets(state),[]);
    apply(state,'General');
  }
  apply(state,'Soloing');
  assert.equal(state.filterScoreRange,true);
  state.additionalPracticeTrackIds=[];
  assert.deepEqual(matchingPresets(state),[]);
  state.filterScoreRange=false;
  assert.deepEqual(matchingPresets(state),['Soloing']);
  assert.equal(presetChanges(state,'Custom'),null);
});
