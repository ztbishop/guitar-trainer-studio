import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceReview,historicalSuggestions,matchesPracticeTrack} from '../js/practice-suggestions.js';

const events=Array.from({length:20},(_,id)=>({
  id,playbackMeasureIndex:id,measureNumber:id%10+1,occurrence:id<10?1:2,notes:[{id:'n'+id}]
}));
const state={expectedEvents:events,currentScoreFile:{hash:'f'.repeat(64)},practiceTrackId:'0',playbackTimeline:{measures:events}};

test('rank overlapping review windows, clip endpoints, and keep repeat visits distinct',()=>{
  const history=[{eventId:0,wrongCount:3},{eventId:2,wrongCount:2},{eventId:6,unconfirmedMidi:61},
    {eventId:10,wrongCount:4},{eventId:15,pendingErrorCount:1},{eventId:19,wrongCount:2}];
  const result=practiceReview(events,{history,noteStates:{n6:'missed'}},20);
  assert.deepEqual(result.suggestions,[{startIndex:0,endIndex:3},{startIndex:9,endIndex:11},{startIndex:18,endIndex:19}]);
  assert.deepEqual(result.measures,['1','3','7','1 (visit 2)','10 (visit 2)']);
  assert.deepEqual(practiceReview(events,{noteStates:{n8:'missed'}},20).suggestions,[{startIndex:7,endIndex:9}]);
  assert.deepEqual(practiceReview(events,{},20).suggestions,[]);
});

test('Wait loop suggestions use only the finished pass and match score bytes, track and traversal',()=>{
  const trainer={pass:3,passHistory:[{pass:1,eventId:4,wrongCount:3},{pass:2,eventId:13,unconfirmedMidi:60}],
    history:[{eventId:0,wrongCount:1}],noteStates:{n0:'missed'}};
  const row=historicalSuggestions(state,trainer,true);
  assert.deepEqual(row.suggestions,[{startIndex:12,endIndex:14}]);
  assert(matchesPracticeTrack(state,row));
  assert(!matchesPracticeTrack(state,{...row,trackId:'1'}));
  assert(!matchesPracticeTrack(state,{...row,scoreHash:'a'.repeat(64)}));
  assert(!matchesPracticeTrack(state,{...row,steps:19}));
  assert.deepEqual(historicalSuggestions({...state,currentScoreFile:null},trainer,true),{});
});
