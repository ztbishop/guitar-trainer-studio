import test from 'node:test';
import assert from 'node:assert/strict';
import {createPracticeHistory} from '../js/practice-history.js';

function freshHistory(t) {
  const store=new Map(),key='gts.practiceHistory.v1';
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>store.get(k),setItem:(k,value)=>store.set(k,value),removeItem:k=>store.delete(k)
  }});
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'localStorage',old);
    else delete globalThis.localStorage;
  });
  const results={correct:2,wrong:1,missed:1,total:3,accuracy:50};
  const state={mode:'realtime',playerReady:true,score:{title:'Study'},playbackSpeed:0.8,media:{},
    practiceLoop:{enabled:false},tracks:[{index:0,name:'Guitar'}],practiceTrackId:'0',
    trainer:{sessionStarted:true,sessionCompleted:true,results},
    waitTrainer:{sessionStarted:true,sessionCompleted:false,lastPassResults:null,results}};
  return {state,store,key,history:createPracticeHistory()};
}

test('practice history keeps settled graded attempts once, without raw score data or unplayed misses',t=>{
  const {state,store,key,history}=freshHistory(t);
  state.trainer.sessionCompleted=false;
  assert.equal(history.record(state),false); // Pause
  assert.equal(store.has(key),false);
  state.trainer.sessionCompleted=true;
  state.currentScoreFile={bytes:new Uint8Array([42]),hash:'private'};
  assert.equal(history.record(state),true);
  state.trainer.results={...state.trainer.results};
  assert.equal(history.record(state),false); // a subsequent frame
  const [{at,...row}]=createPracticeHistory().refresh();
  assert(Number.isFinite(at));
  assert.deepEqual(row,{mode:'realtime',title:'Study',track:'Guitar',loop:'',speed:80,correct:2,wrong:1,missed:1,accuracy:50});
  history.clear();
  assert.equal(history.record(state),false); // Clear must survive later repaints
  assert.equal(store.has(key),false);
  for(const overrides of [{listenOnly:true},{media:{editing:true}},{playerReady:false},
    {trainer:{...state.trainer,results:{correct:0,wrong:0,missed:3,total:3,accuracy:0}}}]){
    assert.equal(createPracticeHistory().record({...state,...overrides}),false);
  }
  assert.equal(store.has(key),false);
  const attempted={...state.trainer,results:{correct:0,wrong:1,missed:3,total:3,accuracy:0}};
  assert.equal(createPracticeHistory().record({...state,trainer:attempted}),true);
  assert.equal(history.refresh()[0].accuracy,0);
});

test('a loop records each completed Wait pass once, even if the same totals repeat, and caps storage',t=>{
  const {state,history}=freshHistory(t);
  state.mode='wait';
  state.practiceLoop={enabled:true,startIndex:3,endIndex:6};
  for(let index=1;index<=52;index++){
    state.score.title='Song '+index;
    state.waitTrainer.lastPassResults={...state.waitTrainer.results};
    assert.equal(history.record(state),true);
    assert.equal(history.record(state),false);
  }
  const rows=history.refresh();
  assert.equal(rows.length,50);
  assert.equal(rows[0].title,'Song 52');
  assert.equal(rows[0].loop,'4–7');
  assert.equal(rows.at(-1).title,'Song 3');
  state.waitTrainer.lastPassResults=null;
  state.practiceLoop.enabled=false;
  state.waitTrainer.sessionCompleted=true;
  assert.equal(history.record(state),true);
  assert.equal(history.refresh()[0].loop,'');
});

test('history tolerates malformed and restricted storage and retains fallback results in memory',t=>{
  const {state,store,key,history}=freshHistory(t);
  store.set(key,'bad json');
  assert.deepEqual(history.refresh(),[]);
  history.record(state);
  const [row]=history.refresh();
  store.set(key,JSON.stringify([null,{...row,at:'2026-10-10'},{...row,accuracy:101},row]));
  assert.deepEqual(history.refresh(),[row]);
  localStorage.setItem=()=>{throw Error('full');};
  const session=createPracticeHistory();
  state.score.title='New score';
  session.record(state);
  assert(session.temporary);
  assert.deepEqual(session.refresh().map(item=>item.title),['New score','Study']);
  assert.deepEqual(history.refresh(),[row]);
  session.clear();
  assert.deepEqual(session.refresh(),[]);
  localStorage.getItem=localStorage.removeItem=()=>{throw Error('denied');};
  const blocked=createPracticeHistory();
  blocked.record(state);
  assert(blocked.temporary);
  assert.equal(blocked.refresh().length,1);
  blocked.clear();
  assert.deepEqual(blocked.refresh(),[]);
});
