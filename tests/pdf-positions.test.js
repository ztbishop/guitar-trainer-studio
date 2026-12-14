import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildPdfIndex,pointAt,reviewPoints} from '../js/pdf-attack-index.js';
import {restoreReviewedPositions,suggestedPositions} from '../js/pdf-audiveris.js';
import {matchingScan,quarterTempo} from '../js/pdf-practice-score.js';
import {validPdfMarkers} from '../js/pdf-markers.js';
import {extractMusicXmlFromMxl} from '../js/pdf-mxl.js';
import {LibraryStore,validateBackup,fingerprint} from '../js/library-store.js';

test('review omits only unmarked playback-only attacks with corroborated timing and pitch',()=>{
  const points=[0,25000000,50000000,75000000].map(t=>({t,x:null}));
  const attacks=points.map(p=>({key:p.t,pitches:new Set([60])}));
  const xml={playbackOnly:[{start:.2503,pitches:new Set([60])},
    {start:.5,pitches:new Set([61])},{start:.75,pitches:new Set([60])}]};
  points[3].x=.9;
  assert.equal(reviewPoints(points,attacks,null),points);
  const visible=reviewPoints(points,attacks,xml);
  assert.deepEqual(visible,[points[0],points[2],points[3]]);
  visible[1].x=.6;
  assert.deepEqual(points.map(p=>p.x),[null,null,.6,.9]);
});

const box={page:1,x:.2,y:.3,w:.4,h:.12};
const anchor={source:1,signature:'0=38,57|50000000=54',needsReview:true,box,
  points:[{t:0,x:.25},{t:50000000,x:null,candidates:[.18,.6,.82]}]};
const markers={showBoxes:false,tracks:{0:{enabled:true,anchors:{1:anchor}}}};

function example(secondPitch=54) {
  const measures=[1,2,1].map((measureNumber,i)=>({
    playbackMeasureIndex:i,measureNumber,startTick:i*480,endTick:(i+1)*480
  }));
  const events=[];
  const written={bars:[[],[],[{offset:0,duration:240,notes:[{midi:60}]}]],beats:new Map()};
  function add(i,offset,midi,extra={},trackId='0') {
    const id=String(events.length), startTick=measures[i].startTick+offset;
    events.push({trackId,playbackMeasureIndex:i,sourceBeatId:id,startTick,endTick:startTick+160,
      notes:[{id,sourceBeatId:id,attack:true,midi,...extra}]});
    written.beats.set(id,{offset:offset===320?240:offset,grace:!!extra.grace});
  }
  for(const i of [0,1,2]){
    add(i,0,38);add(i,0,57);add(i,0,66,{},'1');
    add(i,60,55,{grace:true});add(i,100,38,{attack:false});add(i,160,41,{isDead:true});
    add(i,320,i===1?secondPitch:54);
  }
  return {written,timeline:{measures,events,endTick:1440,ticksPerQuarter:960}};
}

test('PDF chord times use the written pickup fraction, selected track and actual repeat tick',()=>{
  const {timeline,written}=example();
  const before=structuredClone(timeline);
  const index=buildPdfIndex(timeline,'0',written,null);
  assert.equal(index.score[0].signature,anchor.signature);
  assert.equal(index.score[0].attacks[1].t,1/16);
  assert.equal(index.sourceFor(3),3);
  assert(index.score[2].skipped);
  const lookup=(v,t)=>pointAt(index,{1:anchor},timeline.measures[v],1,t);
  assert.equal(lookup(0,0).x,.25);
  assert.equal(lookup(2,960).x,.25);
  assert.equal(lookup(0,320),undefined);
  assert.equal(index.visits[2].byTick.get(1280),1);
  assert.equal(index.visits[0].byTick.get(60),undefined);
  const other=buildPdfIndex(timeline,1,written,null);
  assert.equal(pointAt(other,{1:anchor},timeline.measures[0],1,0),undefined);
  assert.deepEqual(timeline,before);
});

test('combined PDF columns include all selected pitches and reject a saved solo anchor',()=>{
  const {timeline,written}=example();
  const combined=buildPdfIndex(timeline,'0,1',written,null);
  assert.equal(combined.score[0].signature,'0=38,57,66|50000000=54');
  assert.equal(combined.score[0].attacks.length,2);
  const visit=timeline.measures[2];
  assert.equal(pointAt(combined,{1:anchor},visit,1,960),undefined);
  const duet={...anchor,signature:combined.score[0].signature};
  assert.equal(pointAt(combined,{1:duet},visit,1,960).x,.25);
  assert(validPdfMarkers({...markers,showBeats:false,groups:{'0,1':{enabled:true,anchors:{1:duet}}}}));
  assert(!validPdfMarkers({...markers,showBeats:1}));
  for (const id of ['0','0,1,1','1,0','0,01','0,x'])
    assert(!validPdfMarkers({...markers,groups:{[id]:markers.tracks[0]}}));
  assert(!validPdfMarkers({...markers,groups:{'0,1':{enabled:true,anchors:{1:{}}}}}));
});

test('expanded repeats require equivalent attacks, and unmapping removes the cursor',()=>{
  for (const [pitch,source] of [[54,1],[55,null]]) {
    const {timeline,written}=example(pitch);
    const index=buildPdfIndex(timeline,0,written,[1,1,null]);
    assert.equal(index.sourceFor(1),source);
    assert.equal(index.sourceFor(2),null);
    assert.equal(pointAt(index,{1:anchor},timeline.measures[1],1,480)?.x,source ? .25 : undefined);
  }
});

test('reimport respects hand-placed marks on both sides of gaps',()=>{
  const points=xs=>xs.map((x,t)=>({x,t}));
  const automatic=points([.1,.2,.3,.4,.5,.6,.7,.8]);
  const saved=points([null,null,.2,null,null,.75,null,null]);
  restoreReviewedPositions(automatic,saved);
  assert.deepEqual(automatic,points([.1,null,.2,.4,.5,.75,null,.8]));
  assert.deepEqual(saved,points([null,null,.2,null,null,.75,null,null]));
});

test('candidate previews respect adjacent positions without changing stored gaps',()=>{
  assert.deepEqual(suggestedPositions(anchor.points,1),[.6,.82]);
  assert.deepEqual(suggestedPositions([...anchor.points,{x:.75}],1),[.6]);
  assert.equal(anchor.points[1].x,null);
  assert(validPdfMarkers(markers));
  for (const bad of [{x:.05},{t:0},{candidates:[1.4]},{t:1e8}]) {
    const copy=structuredClone(markers);
    Object.assign(copy.tracks[0].anchors[1].points[1],bad);
    assert.equal(validPdfMarkers(copy),false);
  }
});

test('mixed v5 backup restores score PDF, MusicXML TAB, markers, repeat visits and recording together',async()=>{
  const bytes=Uint8Array.of(7),hash=await fingerprint(bytes);
  const pdf={fileName:'score.pdf',hash,boxes:{1:box},mapping:[1,1,null],
    markers:{...markers,showBeats:false,tracks:{...markers.tracks,1:{enabled:true,anchors:{}}},
      groups:{'0,1':{enabled:true,anchors:{1:anchor}}}}};
  const fingering={kind:'pdf',hash,tuning:'drop-d'};
  const score={id:'a',title:'Guitar',bytes:Uint8Array.of(9),fileName:'guitar.mxl',pdf,fingering};
  const recording={id:'b',title:'Recording',fileName:'score.pdf',bytes,
    pdfRecording:{boxes:{1:box},mediaHash:hash,mediaName:'take.wav',anchors:[{time:1,measure:1}]}};
  const store=new LibraryStore(null);
  store.list=async()=>({folders:[],scores:[score,recording]});
  store.listProfiles=async()=>[];
  store.transaction=async()=>new Blob([bytes]);
  const backup=await store.backup();
  assert.equal(backup.version,5);
  const result=await validateBackup(backup);
  assert.equal(result.pdfs.size,1);
  assert.deepEqual(result.scores[0].pdf,pdf);
  assert.deepEqual(result.scores[0].fingering,fingering);
  assert.equal(result.scores[1].pdfRecording.anchors[0].time,1);
  const standalone={...backup,scores:[backup.scores[1]]};
  delete standalone.pdfs;
  assert.equal((await validateBackup(standalone)).scores.length,1);
  const broken=JSON.parse(JSON.stringify(backup));
  broken.scores[0].pdf.markers.tracks[0].anchors[1].box.page=-1;
  await assert.rejects(validateBackup(broken),/practice markers/);
  backup.scores[0].fingering={fileName:'guitar.gp',part:0};
  await assert.rejects(validateBackup(backup),/fingering score reference/);
});

test('repair only an unambiguous misread zero in an Audiveris quarter tempo',()=>{
  assert.equal(quarterTempo('1o4',1),104);
  assert.equal(quarterTempo('9O',9),90);
  assert.equal(quarterTempo('1o4',12),null);
  assert.equal(quarterTempo('1',1),null);
  assert.equal(quarterTempo('1o',1),null);
  assert.equal(quarterTempo('1o4-108',1),null);
});

test('practice scan reuse requires the original PDF and survives a renamed file',()=>{
  const hash='a'.repeat(64);
  const bytes=new TextEncoder().encode('<!--GTS-Audiveris-v1 '+hash+' paired 3--><score-partwise/>');
  const file={bytes,fileName:'Renamed.musicxml'};
  assert.deepEqual(matchingScan(file,hash),{layout:'paired',page:3});
  assert.equal(matchingScan(file,'b'.repeat(64)),null);
  assert.equal(matchingScan({...file,bytes:new Uint8Array()},hash),null);
  assert.equal(matchingScan({...file,fileName:'original.mxl'},hash),null);
});

test('a malformed MXL is rejected before scoring or loading a new file',async()=>{
  await assert.rejects(extractMusicXmlFromMxl(new Uint8Array([1,2,3])),/ZIP directory/);
});

test('optional desktop analysis is restricted to the local launcher and same-origin PDF requests',async()=>{
  const {createAppServer}=createRequire(import.meta.url)('../local-web-server.cjs');
  const previous=process.env.GTS_AUDIVERIS;
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port,url=origin+'/desktop/audiveris';
  const headers={'X-Guitar-Trainer':'audiveris','Content-Type':'application/pdf',Origin:origin};
  const post=(extra,body='%PDF-')=>fetch(url,{method:'POST',headers:{...headers,...extra},body});
  try {
    process.env.GTS_AUDIVERIS='no-local-converter';
    assert.equal((await fetch(url)).status,403);
    assert.equal((await (await fetch(url,{headers})).json()).installed,false);
    assert.equal((await post({Origin:'null'})).status,403);
    assert.equal((await post({})).status,503);
    process.env.GTS_AUDIVERIS=process.execPath;
    assert.equal((await (await fetch(url,{headers})).json()).installed,true);
    assert.equal((await post({'X-Guitar-Trainer-PDF-DPI':'301'})).status,400);
    assert.equal((await post({},'invalid')).status,400);
    assert.equal((await fetch(origin+'/desktop-audiveris.cjs')).status,404);
  } finally {
    if (previous===undefined) delete process.env.GTS_AUDIVERIS;
    else process.env.GTS_AUDIVERIS=previous;
    await new Promise(resolve=>server.close(resolve));
  }
});
