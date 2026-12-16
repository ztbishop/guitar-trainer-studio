import test from 'node:test';
import assert from 'node:assert/strict';
import {parseScorePulse,checkPulseGrid,checkPulseBinding,hasPulseVerifier,registerPulseReader} from '../js/reviewed-pulse.js';
import {setReaderHash,REVIEW_FORMAT,REVIEW_KEY} from '../js/score-compatibility.js';

const reader='a'.repeat(64),hash='b'.repeat(64);
const bars=[[2,3,4,8,8],[3,7,8,8,8]];
// An extended bar keeps the fourth original beat. The later repeat starts
// off the absolute 960-tick grid. Every visit has its own origin.
const starts=[480,8160],remove=starts.flatMap(t=>[480,1440,2400,3360].map(d=>t+d));
const value={version:1,reader,hash,pulse:{bars,remove}};
const evidence={bars,division:960,visits:[[1,0,480],[2,480,4320],[3,4320,8160],[2,8160,12000]],
  ticks:[0,...Array.from({length:24},(_,i)=>480+i*480)]};

test('the click grid covers every pass relative to its own downbeat',()=>{
  checkPulseGrid(value.pulse,evidence);
  const fail=(change,what)=>{
    const p=structuredClone(value.pulse),e=structuredClone(evidence);
    change(p,e);
    assert.throws(()=>checkPulseGrid(p,e),/metronome/,what);
  };
  fail((p,e)=>e.ticks.splice(19,1),'missing repeat click');
  fail((p,e)=>e.ticks.splice(6,0,e.ticks[6]),'duplicate native click');
  fail((p,e)=>e.ticks.splice(9,0,4230),'off-grid click before the next visit');
  fail((p,e)=>e.ticks[3]++,'displaced click');
  fail((p,e)=>e.visits[1][2]--,'short performed bar');
  fail((p,e)=>e.visits[2][0]=1,'unvisited changed measure');
  fail((p,e)=>e.bars.pop(),'missing first-beat cue');
  fail((p,e)=>e.bars[0][3]=7,'wrong delivered numerator');
  fail((p,e)=>e.division=480,'unsupported tick division');
  fail((p,e)=>p.bars[0][2]=e.bars[0][2]=16,'would require inserting clicks');
  fail(p=>p.remove.splice(3,0,3360),'would cap a long measure');
  fail(p=>p.remove.pop(),'partial correction');
  fail(p=>p.remove.push(13000),'outside changed visits');
  checkPulseGrid({bars:[bars[1]],remove:[]},{...evidence,bars:[bars[1]]});
});

test('only exact, bounded, ordered and nontrivial corrections can cross the wire',()=>{
  const input=structuredClone(value),checked=parseScorePulse(input);
  input.pulse.bars[0][1]=9;input.pulse.remove.pop();
  assert.deepEqual(checked,value);
  assert.throws(()=>checked.pulse.bars[0][1]=9);
  for(const change of [
    o=>o.status='same',o=>o.reader=reader.toUpperCase(),o=>o.hash=[hash],o=>o.version='1',
    o=>o.pulse.file='extra',o=>o.pulse.bars.reverse(),o=>o.pulse.bars=[],
    o=>o.pulse.bars[0]=[1,4,4,4,4],o=>o.pulse.bars[0][2]=3,o=>o.pulse.bars[0][1]=129,
    o=>o.pulse.bars[0][0]=0,o=>o.pulse.bars[1][0]=100001,o=>o.pulse.bars[1][0]=2,
    o=>o.pulse.remove.reverse(),o=>o.pulse.remove.push(2147483648),o=>o.pulse.remove.unshift(0),
    o=>o.pulse.remove.push(o.pulse.remove.at(-1)),o=>o.pulse.remove[1]=2.5,
    o=>delete o.pulse.bars[0],o=>delete o.pulse.remove[2],o=>o.pulse.remove.extra=true,
    o=>o.pulse.remove=Array.from({length:5001},(_,i)=>i+1),
    o=>o.pulse.bars=Array.from({length:501},(_,i)=>[i+1,4,4,8,8])
  ]){
    const bad=structuredClone(value);change(bad);
    assert.throws(()=>parseScorePulse(bad),/metronome/,String(change));
  }
});

test('a correction cannot override a blocked report, stale reader, changed bytes or a marked GP',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;
    registerPulseReader(null);setReaderHash(null);
  });
  setReaderHash(reader);
  assert.equal(hasPulseVerifier(),false);
  registerPulseReader(()=>evidence);
  const row={hash,status:'same',pulse:structuredClone(value.pulse)};
  const report={format:REVIEW_FORMAT,version:1,reader,scores:[row]};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>k===REVIEW_KEY?JSON.stringify(report):null}});
  const xml='<GPIF/>';
  checkPulseBinding(value,hash,xml);
  assert.throws(()=>checkPulseBinding(value,hash,'<GPIF><Property name="GtsFineBendMidpoint"/></GPIF>'));
  assert.throws(()=>checkPulseBinding(value,reader,xml));
  row.pulse.remove.pop();
  assert.throws(()=>checkPulseBinding(value,hash,xml),/disagree/);
  delete row.pulse;
  row.status='changed';
  assert.throws(()=>checkPulseBinding(value,hash,xml),/grades differently/);
  report.reader='f'.repeat(64);
  assert.throws(()=>checkPulseBinding(value,hash,xml),/compatibility check/);
  setReaderHash(report.reader);
  assert.equal(hasPulseVerifier(),false);
  assert.throws(()=>checkPulseBinding(value,hash,xml),/reader/);
});
