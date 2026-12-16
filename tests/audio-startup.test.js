import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeAlphaTab} from './fretboard-fixtures.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(t) {
  const loads=[],sources=[],worklets=[],logged=[];
  const previous=globalThis.AudioWorkletNode,log=console.error;
  t.after(()=>{globalThis.AudioWorkletNode=previous;console.error=log;});
  console.error=(...args)=>logged.push(args);
  globalThis.AudioWorkletNode=class {
    constructor(){this.messages=[];this.port={addEventListener(){},removeEventListener(){},start(){},postMessage:event=>this.messages.push(event)};worklets.push(this);}
    connect(){this.connected=true;}
    disconnect(){this.connected=false;this.disconnected=true;}
  };
  const at=nativeAlphaTab({AudioWorkletNode:globalThis.AudioWorkletNode,AbortController});
  const context={state:'running',sampleRate:44100,destination:{},
    audioWorklet:{addModule(url){return new Promise((resolve,reject)=>loads.push({url,resolve,reject}));}},
    createBuffer(){return {};},
    createBufferSource(){const source={connect(){},disconnect(){this.disconnected=true;},start(){this.started=true;},
      stop(){assert.equal(this.started,true,'never stop an unstarted source');this.stopped=true;}};sources.push(source);return source;},
    close(){this.state='closed';},
  };
  const output=new at.synth.AlphaSynthAudioWorkletOutput({core:{scriptFile:'/bundled/alphaTab.js'},player:{positionUpdateIntervalInMilliseconds:50}});
  output.context=context;
  return {at,output,context,loads,sources,worklets,logged};
}

test('queued native worklet cleans up a pending Pause, isolates restart and releases after destruction',async t=>{
  const {output,loads,sources,worklets,context}=fixture(t);
  // Exercise the native queue with controlled asynchronous module delivery.
  output.play();await settle();assert.equal(loads.length,1);
  output.pause();output.play();loads[0].resolve();await settle();
  // Stock drains the pending start before the queued stop. No stale output
  // may remain connected while the replacement module is loading.
  assert.equal(sources.length,1);assert.equal(sources[0].stopped,true);
  assert.equal(worklets[0].disconnected,true);assert.equal(loads.length,2);
  loads[1].resolve();await output._operations;
  assert.equal(sources.length,2);assert.equal(sources[1].started,true);
  assert.equal(worklets.length,2);output.pause();await output._operations;
  assert.equal(sources[1].stopped,true);assert.equal(output._worklet,null);
  output.play();await settle();output.destroy();await output._operations;
  loads[2].resolve();await settle();assert.equal(context.state,'closed');
  assert.equal(sources.length,2);assert.equal(worklets.length,2);
});
test('failed queued worklet load permits retry without leaving a source',async t=>{
  const {output,loads,sources}=fixture(t);
  output.play();await settle();loads[0].reject(new Error('test unavailable'));await output._operations;
  assert.equal(sources.length,0);
  output.play();await settle();loads[1].resolve();await output._operations;
  assert.equal(sources[0].started,true);output.pause();await output._operations;assert.equal(output.source,null);
});
