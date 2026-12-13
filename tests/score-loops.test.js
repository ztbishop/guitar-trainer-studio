import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readScoreLoop,saveScoreLoop} from '../js/score-loops.js';

const timeline={measures:[1,2,1,3].map((measureNumber,i)=>({measureNumber,startTick:i*100,endTick:(i+1)*100}))};
const selection={enabled:true,startIndex:2,endIndex:3,countIn:true,speedTraining:{completed:3},range:{startTick:1,endTick:9}};
function memory() {
  const map=new Map();
  return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};
}
test('score loops retain a repeat visit and rebuild the range without carrying training or count-in',()=>{
  const store=memory();
  saveScoreLoop('a',timeline,selection,store);
  assert.deepEqual(readScoreLoop('a',timeline,store),{
    enabled:true,startIndex:2,endIndex:3,range:{startTick:200,endTick:400}
  });
  assert.equal(readScoreLoop('b',timeline,store),null);
  saveScoreLoop('a',timeline,{...selection,enabled:false,endIndex:2},store);
  assert.deepEqual(readScoreLoop('a',timeline,store),{enabled:false,startIndex:2,endIndex:2,range:null});
  saveScoreLoop('a',timeline,{...selection,enabled:false,startIndex:0},store);
  assert.equal(readScoreLoop('a',timeline,store),null);
});
test('missing fingerprints, changed traversal, corrupt bounds and unavailable storage are safe',()=>{
  const store=memory();
  saveScoreLoop('a',timeline,selection,store);
  assert.equal(readScoreLoop('a',{measures:timeline.measures.slice(1)},store),null);
  for(const item of ['{',...[
    {enabled:1},{startIndex:4},{startIndex:2.5},{endIndex:6},{endIndex:0},{startIndex:-1}
  ].map(edit=>JSON.stringify({...selection,steps:4,...edit}))])
    assert.equal(readScoreLoop('a',timeline,{getItem:()=>item}),null);
  const blocked={getItem(){throw Error();},setItem(){throw Error();}};
  saveScoreLoop('a',timeline,selection,blocked);
  assert.equal(readScoreLoop('a',timeline,blocked),null);
  saveScoreLoop(null,timeline,selection,store);
  assert.equal(readScoreLoop(null,timeline,store),null);
});
