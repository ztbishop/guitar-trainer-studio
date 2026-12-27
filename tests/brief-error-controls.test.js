import test from 'node:test';
import assert from 'node:assert/strict';
import {AppState} from '../js/app-state.js';
import {initBriefErrorControls} from '../js/brief-error-controls.js';

function harness(){
  const toggle={addEventListener(_,fn){this.change=fn;}};
  const duration={...toggle,replaceChildren(...options){this.options=options;}};
  const status={};
  const nodes={'ignore-brief-errors':toggle,'minimum-error-ms':duration,'brief-error-availability':status};
  const doc={getElementById:id=>nodes[id],createElement:()=>({})};
  Object.assign(AppState.midi,{activeInputId:'mg',ignoreBriefErrors:false,minErrorMs:30});
  const {sync}=initBriefErrorControls(settings=>{
    sync(); // Stopping playback repaints before the new value is stored.
    Object.assign(AppState.midi,settings);
  },doc);
  return {toggle,duration,status,sync};
}

test('brief duration dropdown follows the checkbox and preserves the chosen value across repaints',()=>{
  const {toggle,duration}=harness();
  assert(duration.disabled);
  assert.deepEqual(duration.options.map(option=>option.textContent),Array.from({length:20},(_,i)=>(i+1)*5+' ms'));
  toggle.checked=true;toggle.change();
  assert.equal(AppState.midi.ignoreBriefErrors,true);
  assert.equal(duration.disabled,false);
  duration.value='50';duration.change();
  assert.equal(AppState.midi.minErrorMs,50);
  toggle.checked=false;toggle.change();
  assert(duration.disabled);
  assert.equal(duration.value,'50');
  assert.equal(AppState.midi.ignoreBriefErrors,false);
});

test('previously typed millisecond values survive without rounding or leaking across inputs',()=>{
  const {toggle,duration,status,sync}=harness();
  Object.assign(AppState.midi,{ignoreBriefErrors:true,minErrorMs:37});sync();
  assert.equal(duration.value,'37');
  assert.equal(duration.options[7].textContent,'37 ms');
  toggle.checked=false;toggle.change();
  assert.equal(AppState.midi.minErrorMs,37);
  Object.assign(AppState.midi,{activeInputId:'other',minErrorMs:65});sync();
  assert.equal(duration.value,'65');
  assert.equal(duration.options.length,20);
  AppState.midi.activeInputId='';sync();
  assert(toggle.disabled && duration.disabled);
  assert.match(status.textContent,/Select a MIDI input/);
});
