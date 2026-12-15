import test from 'node:test';
import assert from 'node:assert/strict';
import {initPlaybackToolbar,playbackRunning} from '../js/playback-toolbar.js';

test('Pause follows Wait gates while the player is silent, and the player during sync preview',()=>{
  const state={media:{editing:false},mode:'wait',isPlaying:false};
  assert.equal(playbackRunning(state),false);
  for(const phase of ['count-in','seeking','waiting','settling','paused','complete']){
    state.waitTrainer={active:phase!=='complete',phase};
    assert.equal(playbackRunning(state),!['paused','complete'].includes(phase),phase);
  }
  state.waitTrainer={phase:'waiting',active:true};
  state.media.editing=true;
  assert.equal(playbackRunning(state),false);
  state.isPlaying=true;
  assert.equal(playbackRunning(state),true);
});

test('floating Pause preserves focus, rides out count-in handoff and cannot restart a finished take',()=>{
  const original=globalThis.document,request=globalThis.requestAnimationFrame;
  const frames=[];
  globalThis.requestAnimationFrame=fn=>frames.push(fn);
  const flush=()=>{while(frames.length)frames.shift()();};
  const button=()=>({focus(){document.activeElement=this;},addEventListener(type,fn){this[type]=fn;}});
  const play=button(),pause={...button(),hidden:true};
  const bar={hidden:false,contains:el=>el===play};
  const elements={'static-menu':bar,'play-pause-button':play,'btn-floating-pause':pause};
  globalThis.document={activeElement:play,getElementById:id=>elements[id]};
  try {
    const state={mode:'realtime',ui:{hideToolbarOnPlay:false},media:{editing:false},countInActive:true,isPlaying:false};
    let closes=0,pauses=0;
    const sync=initPlaybackToolbar(state,()=>closes++,()=>{
      pauses++;
      state.countInActive=state.isPlaying=false;
      sync();
    });
    sync();
    assert(!bar.hidden && pause.hidden);
    state.ui.hideToolbarOnPlay=true;
    sync();
    assert(bar.hidden && !pause.hidden);
    assert.equal(document.activeElement,pause);
    state.countInActive=false;
    sync();
    frames.shift()();
    assert(bar.hidden);
    state.isPlaying=true;
    sync();
    flush();
    assert(bar.hidden && !pause.hidden);
    assert.equal(closes,1);
    pause.click();
    assert.equal(pauses,1);
    assert(!bar.hidden && pause.hidden);
    assert.equal(document.activeElement,play);
    state.isPlaying=state.media.editing=true;
    sync();
    flush();
    assert(!bar.hidden && pause.hidden);
    state.media.editing=false;
    state.listenOnly=true;
    sync();
    assert(bar.hidden && !pause.hidden);
    state.isPlaying=false;
    sync();
    pause.click();
    assert.equal(pauses,1);
    flush();
    assert(!bar.hidden && pause.hidden);
    assert.equal(document.activeElement,play);
  } finally {
    globalThis.document=original;
    globalThis.requestAnimationFrame=request;
  }
});
