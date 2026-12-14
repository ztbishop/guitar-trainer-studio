import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceTrackIds,practiceTrackKey,restorePracticeTracks,savePracticeTracks,setPracticeTracks} from '../js/practice-tracks.js';
import {selectedScoreTracks} from '../js/track-visibility.js';
import {historySummary} from '../js/practice-history-data.js';
import {historicalSuggestions,matchesPracticeTrack} from '../js/practice-suggestions.js';

function study() {
  const tracks=[{index:2,name:'Treble'},{index:10,name:'Bass'},{index:11,name:'Drums',staves:[{isPercussion:true}]}];
  return {tracks,currentScoreFile:{hash:'a'.repeat(64)},viewMode:'practice-only'};
}

test('main track and pitched additions are local to the score and survive a file rename',()=>{
  const values=new Map();
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const state=study();
  restorePracticeTracks(state,storage);
  assert.deepEqual(practiceTrackIds(state),['2']);
  setPracticeTracks(state,'10',['2','2','10','11','17']);
  assert.equal(practiceTrackKey(state),'2,10');
  assert.deepEqual(state.playbackTrackIds,['11']);
  savePracticeTracks(state,storage);
  const reopened=study();
  reopened.currentScoreFile.fileName='renamed.xml';
  restorePracticeTracks(reopened,storage);
  assert.deepEqual(practiceTrackIds(reopened),['10','2']);
  assert.deepEqual(selectedScoreTracks(reopened),state.tracks.slice(0,2));
  reopened.viewMode='custom';
  reopened.customTrackIds=['11'];
  assert.deepEqual(selectedScoreTracks(reopened),state.tracks);
  assert.deepEqual(reopened.customTrackIds,['11']);
  setPracticeTracks(reopened,'10');
  assert.deepEqual(selectedScoreTracks(reopened),[state.tracks[1],state.tracks[2]]);
  reopened.currentScoreFile.hash='b'.repeat(64);
  restorePracticeTracks(reopened,storage);
  assert.equal(practiceTrackKey(reopened),'2');
});

test('ignore stale selections and preserve the single part fallback without storage',()=>{
  const state=study();
  for (const raw of ['invalid','[null]', '["9","2"]', '{}']) {
    restorePracticeTracks(state,{getItem:()=>raw});
    assert.equal(practiceTrackKey(state),'2');
  }
  setPracticeTracks(state,'11',['2']);
  assert.deepEqual(practiceTrackIds(state),['11']);
  const blocked={getItem(){throw Error();},setItem(){throw Error();}};
  savePracticeTracks(state,blocked);
  restorePracticeTracks(state,blocked);
  assert.deepEqual(practiceTrackIds(state),['2']);
  state.tracks=[];
  restorePracticeTracks(state,blocked);
  assert.equal(practiceTrackKey(state),null);
  assert.deepEqual(state.playbackTrackIds,[]);
});

test('review links follow the exact group across saved history and never point to a solo',()=>{
  const state=study();
  state.playbackTimeline={measures:[{},{}]};
  state.expectedEvents=[{measureNumber:1,playbackMeasureIndex:0,notes:[{id:'n'}]}];
  setPracticeTracks(state,'10',['2']);
  const suggestions=historicalSuggestions(state,{noteStates:{n:'missed'}},false);
  const row=historySummary({at:1,mode:'realtime',title:'Study',track:'Treble + Bass',loop:'',
    speed:100,correct:1,wrong:0,missed:1,accuracy:50,...suggestions});
  assert.equal(row.trackId,'2,10');
  assert(matchesPracticeTrack(state,row));
  setPracticeTracks(state,'2',['10']);
  assert(matchesPracticeTrack(state,row));
  setPracticeTracks(state,'2');
  assert(!matchesPracticeTrack(state,row));
  assert(!historySummary({...row,trackId:'2,,10'}).trackId);
});
