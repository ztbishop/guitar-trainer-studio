import test from 'node:test';
import assert from 'node:assert/strict';
import {exportPractice,restorePractice,pdfLoopKey} from '../js/practice-backup.js';
import {scoreLoopKey} from '../js/score-loops.js';
import {HISTORY_KEY,readHistory} from '../js/practice-history-data.js';

const score={hash:'e'.repeat(64)},other={hash:'b'.repeat(64)};
const pdf={hash:'c'.repeat(64),pdfRecording:{mediaHash:'d'.repeat(64),boxes:{1:{},2:{}},
  anchors:[{time:0,measure:1},{time:2,measure:2,end:true}]}};
const key=scoreLoopKey(score.hash),pdfKey=pdfLoopKey(pdf.hash,pdf.pdfRecording.mediaHash);
const loop={enabled:false,startIndex:1,endIndex:2,steps:4};
const timed={first:2,last:2,start:1,end:2};
const history=at=>({at,mode:'wait',title:'Exercise',track:'Guitar',loop:'1–4',speed:100,
  accuracy:50,correct:1,wrong:1,missed:0,scoreHash:score.hash,steps:4,trackId:'0',suggestions:[{startIndex:1,endIndex:2}]});
function memory() {
  const map=new Map();
  return {setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)??null,
    put:(k,v)=>map.set(k,JSON.stringify(v)),get:k=>JSON.parse(map.get(k)??null)};
}

test('full practice export restores loops and history, folder export omits unrelated loops and personal history',()=>{
  const source=memory(),target=memory();
  source.put(key,loop);source.put(pdfKey,timed);source.put(scoreLoopKey(other.hash),loop);
  source.put(HISTORY_KEY,[{...history(10),secret:'private MIDI'},history(9)]);
  const folder=exportPractice([score],false,source);
  assert.deepEqual(folder,{version:1,loops:[{hash:score.hash,loop}]});
  const data=exportPractice([score,pdf],true,source);
  assert.equal(data.loops.length,2);
  assert(!JSON.stringify(data).includes('private MIDI'));
  target.put(HISTORY_KEY,[history(11),history(9)]);
  assert.deepEqual(restorePractice(data,[score,pdf],target),{loopsAdded:2,historyAdded:1,incomplete:false});
  assert.deepEqual(target.get(pdfKey),timed);
  assert.deepEqual(target.get(key),loop);
  assert.deepEqual(target.get(HISTORY_KEY),[history(11),history(10),history(9)]);
  target.put(key,{...loop,enabled:true});
  assert.deepEqual(restorePractice(data,[score,pdf],target),{loopsAdded:0,historyAdded:0,incomplete:false});
  assert.equal(target.get(key).enabled,true);
});

test('merge retains latest 50 distinct attempts including identical totals, old summaries, and no unsafe buttons',()=>{
  const store=memory();
  store.put(HISTORY_KEY,Array.from({length:50},(_,i)=>history(50-i)));
  const old={...history(52),scoreHash:undefined,suggestions:undefined};
  const rows=[old,{...history(51),suggestions:[{startIndex:0,endIndex:9000}]},history(50)];
  assert.equal(restorePractice({version:1,loops:[],history:rows},[],store).historyAdded,2);
  const saved=readHistory(store);
  assert.equal(saved.length,50);
  assert.equal(saved.at(-1).at,3);
  assert.equal(saved[0].suggestions,undefined);
  assert.equal(saved[1].suggestions,undefined);
});

test('invalid data, unlisted scores, mismatched PDF recordings, stale timings and unavailable storage are isolated',()=>{
  const store=memory();
  for(const entry of [{hash:score.hash,loop:{...loop,startIndex:-1}},{hash:other.hash,loop},
    {hash:pdf.hash,mediaHash:score.hash,loop:timed},
    {hash:pdf.hash,mediaHash:pdf.pdfRecording.mediaHash,loop:{...timed,start:0.1}}]){
    const result=restorePractice({version:1,loops:[entry]},[score,pdf],store);
    assert.equal(result.loopsAdded,0);
    assert(result.incomplete);
  }
  const data={version:1,loops:[{hash:score.hash,loop}],history:[history(51)]};
  const blocked={getItem(){return null;},setItem(){throw Error('quota');}};
  assert.deepEqual(restorePractice(data,[score],blocked),{loopsAdded:0,historyAdded:0,incomplete:true});
  assert(exportPractice([score],true,{getItem(){throw Error('denied');}}).incomplete);
  store.put(pdfKey,{first:1,last:2});
  assert.deepEqual(exportPractice([pdf],false,store).loops[0].loop,{first:1,last:2});
});
