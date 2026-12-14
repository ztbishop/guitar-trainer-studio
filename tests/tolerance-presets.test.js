import test from 'node:test';
import assert from 'node:assert/strict';
import {matchingPresets,presetChanges} from '../js/tolerance-presets.js';
import {readPracticePreferences,createToleranceProfiles} from '../js/practice-preferences.js';

function setup(mode='wait',inputMode='hex-6ch'){
  return {...readPracticePreferences({getItem:()=>null}),mode,inputMode,
    midi:{activeInputId:'usb',availableInputs:[{id:'usb',name:'TriplePlay'}],ignoreBriefErrors:false,minErrorMs:65}};
}
function apply(state,name){
  const change=presetChanges(state,name);
  assert.ok(change);
  Object.assign(state,change.practice);
  if(change.disableBrief)state.midi.ignoreBriefErrors=false;
  assert.equal(presetChanges(state,name),null);
  assert(matchingPresets(state).includes(name));
}

test('General and Comping agree with the existing first-use profiles, including switching back from Soloing',()=>{
  const state=setup();
  const profiles=createToleranceProfiles(state,{getItem:()=>null});
  assert.deepEqual(matchingPresets(state),['General']);
  profiles.sync(state);
  assert.deepEqual(matchingPresets(state),['Comping']);
  apply(state,'Soloing');
  assert.equal(state.heldNoteTolerance,'off');
  assert.equal(state.extraStringTolerance,'off');
  assert(!state.ringingBeforeRake && !state.partialAfterRake && !state.filterScoreRange);
  apply(state,'Comping');
  assert(state.ringingBeforeRake && state.partialAfterRake && state.filterScoreRange);
  assert.equal(state.extraStringTolerance,'all');
  assert.equal(state.heldNoteTolerance,'two');
  apply(state,'General');
  assert.equal(state.heldNoteTolerance,'two');
  assert.equal(state.extraStringTolerance,'internal');
  assert(!state.ringingBeforeRake && !state.partialAfterRake && !state.filterScoreRange);
});

test('Poly skips string options and Realtime preserves both Wait choices',()=>{
  const state={...setup('realtime','single-channel'),filterHexSemitones:true,filterHexSpikes:false,
    extraStringTolerance:'all',ringingBeforeRake:true,partialAfterRake:true};
  assert.deepEqual(matchingPresets(state),['General','Comping']);
  apply(state,'Soloing');
  assert(state.ringingBeforeRake && state.partialAfterRake);
  state.mode='wait';
  assert.deepEqual(matchingPresets(state),[]);
  apply(state,'General');
  assert(!state.ringingBeforeRake && !state.partialAfterRake);
  apply(state,'Comping');
  assert(state.ringingBeforeRake && state.partialAfterRake && !state.filterScoreRange);
  assert.equal(state.extraStringTolerance,'all');
  assert(state.filterHexSemitones && !state.filterHexSpikes);
  assert.deepEqual(matchingPresets(state),['Comping']);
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
  for(const key of ['filterHexSpikes','allowWrittenBendRanges','filterHexSemitones']){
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
