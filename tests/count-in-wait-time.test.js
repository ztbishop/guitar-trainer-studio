import test from 'node:test';
import assert from 'node:assert/strict';
import {WaitController} from '../js/wait-controller.js';

test('resuming with a count-in excludes pre-roll from the active Together chord window',()=>{
  let now=0,done,state;
  const controller=new WaitController({acquire(){},hold(){},pause(){},release(){},finish(){},countIn(tick,callback){done=callback;}},next=>state=next,()=>now);
  controller.configure([{id:'chord',startTick:0,notes:[{id:'a',midi:60},{id:'b',midi:64}]}],3840,false,false,{mode:'together',windowMs:200});
  controller.toggle();now=2000;done(true);
  controller.noteOn({type:'note-on',midi:60,at:now});
  now+=50;controller.toggle();now+=1000;controller.toggle();
  now+=2000;done(true);now+=50;
  controller.noteOn({type:'note-on',midi:64,at:now});
  assert.equal(state.phase,'complete');assert.equal(state.results.correct,2);assert.equal(state.results.retries,0);
});

test('Wait distinguishes a pause, paused seek, reset and loop count from each other',()=>{
  for(const play of [true,false]){
    const counts=[];
    const c=new WaitController({acquire(){},hold(){},pause(){},release(){},
      countInOnPlay:()=>play,countInOnResume:()=>!play,
      countIn(tick,done){counts.push(tick);done(true);}});
    c.configure([{id:'a',startTick:0,notes:[{id:'a',midi:60}]},
      {id:'b',startTick:960,notes:[{id:'b',midi:64}]}],1920,false,true,{},true);
    c.toggle(0);c.positionChanged({currentTick:0,isSeek:true});
    assert.deepEqual(counts.splice(0),play?[0]:[]);
    c.toggle();c.toggle();c.positionChanged({currentTick:0,isSeek:true});
    assert.deepEqual(counts.splice(0),play?[]:[0]);
    c.toggle();c.positionChanged({currentTick:960,isSeek:true});
    c.positionChanged({currentTick:960,isSeek:true});
    assert.equal(c.phase,'paused');assert.deepEqual(counts,[]);
    c.toggle();assert.deepEqual(counts.splice(0),play?[960]:[]);
    c.noteOn({type:'note-on',midi:64});
    assert.deepEqual(counts.splice(0),[0],'repeat follows its own count');
    c.stop();c.toggle(0);assert.deepEqual(counts,play?[0]:[]);
  }
});

test('cancelling a Wait count before the first note keeps the Play choice',()=>{
  let done;
  const c=new WaitController({acquire(){},hold(){},pause(){},release(){},
    countInOnPlay:()=>true,countInOnResume:()=>false,countIn(tick,callback){done=callback;}});
  c.configure([{id:'a',startTick:0,notes:[{id:'a',midi:60}]}],960);
  c.toggle();const stale=done;
  c.toggle();c.toggle();stale(true);assert.equal(c.phase,'count-in');
  done(true);c.positionChanged({currentTick:0,isSeek:true});assert.equal(c.phase,'waiting');
  c.toggle();c.toggle();c.positionChanged({currentTick:0,isSeek:true});assert.equal(c.phase,'waiting');
});
