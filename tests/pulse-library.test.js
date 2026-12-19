import test from 'node:test';
import assert from 'node:assert/strict';
import {LibraryStore,LIBRARY_FORMAT,fingerprint,encodeBytes,validateBackup} from '../js/library-store.js';
import {previewCompatibility} from '../js/score-library.js';
import * as at from '../assets/vendor/alphatab/alphaTab.core.mjs';
import {inspectPulseScore} from '../js/alphatab-host.js';
import {setReaderHash} from '../js/score-compatibility.js';
import {registerPulseReader} from '../js/reviewed-pulse.js';

// A synthetic one-bar GP exercises the stock reader, cue scan and generated clicks.
const importer=new at.importer.AlphaTexImporter(),settings=new at.Settings();
importer.initFromString('. 0.1.1',settings);
const score=importer.readScore();
score.masterBars[0].timeSignatureNumerator=8;
score.masterBars[0].timeSignatureDenominator=8;
score.tracks[0].staves[0].bars[0].voices[0].beats[0].text='Written 4/4';
const bytes=new at.exporter.Gp7Exporter().export(score,settings);
const hash=await fingerprint(bytes),reader='a'.repeat(64);
const pulse={version:1,reader,hash,pulse:{bars:[[1,4,4,8,8]],remove:[480,1440,2400,3360]}};
const plain={fileName:'pulse.gp',title:'Rhythm',bytes,hash},file={...plain,scorePulse:pulse};
const copy=()=>({format:LIBRARY_FORMAT,version:6,mediaProfiles:[],folders:[],scores:[
  {id:'one',title:plain.title,fileName:plain.fileName,data:encodeBytes(bytes),hash,scorePulse:structuredClone(pulse)}
]});
const inspect=(b,xml)=>inspectPulseScore(b,xml,at);
test.before(()=>{setReaderHash(reader);registerPulseReader(inspect);});
test.after(()=>{setReaderHash(null);registerPulseReader(null);});

// Model asynchronous request completion and commit only on success.
function fixture(){
  const store=new LibraryStore(null);
  const data=Object.fromEntries(['scores','folders','mediaProfiles','recordingFiles','pdfs'].map(k=>[k,new Map()]));
  store.transaction=async(keys,mode,run)=>{
    const rows=structuredClone(data);
    let failure,value;
    const request=result=>{
      const req={};
      queueMicrotask(()=>req.onsuccess?.({target:{result}}));
      return req;
    };
    const stores=Object.fromEntries(keys.map(k=>[k,{
      getAll:()=>request([...rows[k].values()]),get:key=>request(rows[k].get(key)),
      index:()=>({getAllKeys:hash=>request([...rows[k].values()].filter(row=>row.hash===hash).map(row=>row.id))}),
      put:row=>rows[k].set(row.id,structuredClone(row)),delete:key=>rows[k].delete(key)
    }]));
    run(stores,result=>{value=result;},message=>{failure=Error(message);});
    await new Promise(resolve=>setImmediate(resolve));
    if(failure)throw failure;
    if(mode==='readwrite')Object.assign(data,rows);
    return value;
  };
  return {store,data};
}

test('explicit save snapshots the corrected GP, preserves plain duplicates and detects stale saves',async()=>{
  const {store,data}=fixture();
  const input=structuredClone(file);
  const saving=store.save(input);
  input.bytes[0]=0;input.scorePulse.pulse.remove.length=0;
  const {score}=await saving;
  assert.deepEqual(score.bytes,bytes);
  assert.deepEqual(score.scorePulse,pulse);
  assert.equal((await store.save(file)).duplicate,true);
  assert.equal((await store.save(plain)).duplicate,true);
  assert.deepEqual((await store.getScore(score.id)).scorePulse,pulse);
  assert.equal(data.scores.size,1);
  const changed=fixture();
  let current=0;
  await assert.rejects(changed.store.save(file,{},()=>++current===1),/changed/);
  assert.equal(changed.data.scores.size,0);
  const original=await changed.store.save(plain);
  await changed.store.save(file);
  assert.deepEqual((await changed.store.getScore(original.score.id)).scorePulse,pulse);
});

test('full and folder v6 include only their own corrections, retain profiles and standalone PDF timing',async()=>{
  const {store,data}=fixture(),folder=await store.createFolder('Practice');
  const recording={kind:'url',url:'https://example.com/test.wav',label:'Take'};
  const profile={id:'p',name:'Test',durationMs:2000,source:recording,scoreHash:hash,points:[0,1].map(p=>({
    barIndex:0,barOccurence:0,barPosition:p,millisecondOffset:p*2000}))};
  await store.save({...file,folderId:folder.id},{recording,profiles:[profile],profileId:profile.id});
  const other=await store.createFolder('Other'),pdf=Uint8Array.of(1,2,3);
  const pdfRecording={mediaName:'tempo.wav',mediaHash:'f'.repeat(64),boxes:{1:{page:1,x:.1,y:.2,w:.4,h:.5}},
    anchors:[{measure:1,time:1,end:false}],estimates:{}};
  data.scores.set('pdf',{id:'pdf',title:'PDF',fileName:'music.pdf',bytes:pdf,hash:await fingerprint(pdf),folderId:other.id,pdfRecording});
  const full=await store.backup(),part=await store.backup(folder.id);
  assert.equal(full.version,6);assert.equal(part.version,6);
  assert.equal((await store.backup(other.id)).version,5);
  assert.equal(part.scores.length,1);
  assert.deepEqual(part.scores[0].scorePulse,pulse);
  assert.equal(part.mediaProfiles.length,1);
  assert.equal(Object.hasOwn(part.practice,'history'),false);
  assert.deepEqual((await validateBackup(full)).scores[1].pdfRecording,pdfRecording);
  const [preview]=await previewCompatibility(part,null);
  assert.equal(preview.status,'unknown','a correction is not a practice approval');
  assert.match(preview.text,/metronome and count-in/);
  const target=fixture().store;
  await target.save(plain);
  const result=await target.merge(JSON.parse(JSON.stringify(full)));
  assert.equal(result.added,1);assert.equal(result.skipped,1);
  assert.equal((await target.merge(full)).added,0);
  const restored=await target.backup(),gp=restored.scores.find(s=>s.hash===hash);
  assert.deepEqual(gp.scorePulse,pulse);
  assert.equal(restored.mediaProfiles.length,1);
  assert.equal(gp.recordingProfileId,restored.mediaProfiles[0].id);
  const old=copy();old.version=2;delete old.scores[0].scorePulse;
  await target.merge(old);
  assert.deepEqual((await target.getScore(gp.id)).scorePulse,pulse);
});

test('invalid, unsupported or stale corrections reject before preview or merge writes',async()=>{
  const store=new LibraryStore(null);
  let writes=0;
  store.transaction=()=>{writes++;};
  for(const version of [1,2,3,4,5]){
    const backup={...copy(),version,pdfs:[]};
    await assert.rejects(store.merge(backup),/metronome/);
    delete backup.scores[0].scorePulse;
    assert.equal((await validateBackup(backup)).scores.length,1);
  }
  for(const mutate of [
    row=>delete row.scorePulse,row=>row.scorePulse=null,row=>row.scorePulse.hash='a'.repeat(64),
    row=>row.hash='b'.repeat(64),row=>row.fileName='music.mid',row=>row.data=encodeBytes(bytes.slice(1)),
    row=>row.scorePulse.approved=true,row=>row.scorePulse.pulse.bars[0][1]=5,
    row=>row.scorePulse.pulse.remove.pop(),row=>row.scorePulse.reader='b'.repeat(64)
  ]){
    const backup=copy();
    mutate(backup.scores[0]);
    await assert.rejects(store.merge(backup));
    await assert.rejects(previewCompatibility(backup,null));
  }
  const mixed=copy();
  const duplicate={...mixed.scores[0],id:'two',fileName:'music.mid'};
  delete duplicate.scorePulse;
  mixed.scores.unshift(duplicate);
  await assert.rejects(store.merge(mixed),/conflicting/);
  await assert.rejects(store.merge({...copy(),scorePulse:pulse}),/single GP/);
  assert.equal(writes,0);
  const saved=fixture();
  await saved.store.save(file);
  setReaderHash('b'.repeat(64));
  try{
    await assert.rejects(saved.store.backup(),/reader/);
    await assert.rejects(saved.store.merge(copy()),/reader/);
  }finally{setReaderHash(reader);}
  saved.data.scores.values().next().value.bytes[0]=0;
  await assert.rejects(saved.store.backup(),/fingerprint/);
});

test('a conflicting duplicate aborts before metadata or practice data can change',async()=>{
  const {store,data}=fixture();
  const {score}=await store.save(file);
  const row=data.scores.get(score.id);
  row.scorePulse.approved=true;
  await assert.rejects(store.merge(copy()),/conflicting/);
  delete row.scorePulse.approved;
  row.scorePulse.pulse.remove.pop();
  const before=structuredClone(data);
  const backup=copy();
  backup.folders.push({id:'new',name:'Incoming'});
  backup.scores[0].folderId='new';
  await assert.rejects(store.merge(backup),/conflicting/);
  await assert.rejects(store.save(file,{recording:{kind:'url',url:'https://example.com/new.wav'}}),/conflicting/);
  assert.deepEqual(data,before);
});
