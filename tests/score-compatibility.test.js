import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readGpif,legacyFields,classifyScore,checkScoreCompatibility,validateReview,REVIEW_FORMAT,REVIEW_KEY,
  countInView,applyReviewedPulses,setReaderHash} from '../js/score-compatibility.js';
import {previewCompatibility} from '../js/score-library.js';
import {fingerprint} from '../js/library-store.js';
const reader='a'.repeat(64),original='b'.repeat(64),copy='c'.repeat(64);
const pulse={bars:[[1,4,4,7,8]],remove:[120,240]};
const review={format:REVIEW_FORMAT,version:1,reader,scores:[
  {hash:original,status:'changed',alternate:copy},{hash:copy,status:'same',pulse}
]};
test('GP preflight reads the actual bounded archive, independent of filename',async()=>{
  const bytes=readFileSync(new URL('../assets/demos/first-notes.gp',import.meta.url));
  assert.match(await readGpif(bytes),/<GPIF/);
  assert.equal(await readGpif(new Uint8Array([77,84,104,100])),null);
  await assert.rejects(readGpif(bytes.subarray(0,60)),/ZIP/);
  assert.deepEqual(legacyFields('<Title>GtsTie</Title><!-- <GtsTest/> --><Property name="&#71;tsTie"/><GtsPerformedBarTicks>10</GtsPerformedBarTicks>'),['GtsTie','GtsPerformedBarTicks']);
});
test('a wrong reader, duplicate entry, unavailable replacement or bad pulse is rejected',()=>{
  assert.throws(()=>validateReview(review,original));
  for(const scores of [[review.scores[0]],[review.scores[1],review.scores[1]],
    [{hash:copy,status:'same',pulse:{...pulse,remove:[0]}}],
    [{hash:copy,status:'same',pulse:{...pulse,bars:[[1,4,0,7,8]]}}]]){
    assert.throws(()=>validateReview({...review,scores},reader));
  }
  assert.deepEqual(validateReview(review,reader),review);
});
test('unreviewed markings and a changed score cannot reuse the old practice session',t=>{
  const saved=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{if(saved)Object.defineProperty(globalThis,'localStorage',saved);else delete globalThis.localStorage;setReaderHash(null);});
  setReaderHash(reader);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key===REVIEW_KEY?JSON.stringify(review):null}});
  assert.throws(()=>checkScoreCompatibility(original,null),/plays or grades differently/);
  assert.throws(()=>checkScoreCompatibility('f'.repeat(64),'<Property name="GtsNew"/>'),/compatibility check/);
  assert.deepEqual(checkScoreCompatibility(copy,null).pulse,pulse);
  assert.equal(classifyScore('d'.repeat(64),null,review).status,'unknown');
});
test('only approved metronome ticks are removed, regardless of MIDI tick shift',()=>{
  const score={tempo:120,masterBars:[{timeSignatureNumerator:7,timeSignatureDenominator:8}]};
  const track={events:[{type:2,tick:145},{type:7,tick:145},{type:7,tick:265},{type:7,tick:385}]};
  const file={tickShift:25,tracks:[track]};
  applyReviewedPulses(file,{pulse},7);applyReviewedPulses(file,{pulse},7);
  assert.deepEqual(track.events,[{type:2,tick:145},{type:7,tick:385}]);
  assert.equal(countInView(score,{pulse}).masterBars[0].timeSignatureNumerator,4);
  assert.equal(score.masterBars[0].timeSignatureNumerator,7);
  assert.throws(()=>countInView({masterBars:[]},{pulse}),/meter/);
});
test('backup preview recomputes hashes from bytes and leaves its input alone',async()=>{
  const data=Buffer.from([5,6,7]),hash=await fingerprint(data);
  const backup={format:'guitar-trainer-library',version:1,folders:[],scores:[
    {id:'x',title:'Old',fileName:'one.gp',data:data.toString('base64'),hash:copy}]};
  const initial=structuredClone(backup);
  const [row]=await previewCompatibility(backup,{scores:[{hash,status:'changed'}]});
  assert.equal(row.status,'changed');assert.match(row.text,/Practice or timing/);
  assert.deepEqual(initial,backup);
});

test('library comparison distinguishes pitches and windows allowed by written ornaments',async()=>{
  const {gradingTarget}=await import('../tools/alphatab/review-library.cjs');
  const event={startTick:960,notes:[{midi:60,trillMidi:62}],graceStartTick:900,gracePitches:[58]};
  const identity=e=>JSON.stringify(gradingTarget(e));
  assert.equal(identity(event),identity(structuredClone(event)));
  for(const change of [{gracePitches:[57]},{graceStartTick:800},{notes:[{midi:60}]},{notes:[{midi:60,trillMidi:62,hasVibrato:true}]}])
    assert.notEqual(identity(event),identity({...event,...change}));
});
