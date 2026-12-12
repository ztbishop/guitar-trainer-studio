import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewMeasures} from '../js/practice-overview.js';

test('review lists each affected measure visit once in playing order',()=>{
  const events=[4,4,5,4,5,6,7].map((measureNumber,id)=>({
    id,measureNumber,occurrence:id===3 || id===4 ? 2 : 1,notes:[{id:'n'+id}]
  }));
  const trainer={
    history:[{eventId:4,wrongNotes:[{midi:72}]},{eventId:1,wrongCount:2},
      {eventId:5,unconfirmedMidi:65},{eventId:6,pendingErrorCount:1}],
    noteStates:{n0:'missed',n1:'missed',n2:'correct',n3:'missed'}
  };
  assert.deepEqual(reviewMeasures(events,trainer),['4','4 (visit 2)','5 (visit 2)','6']);
  assert.deepEqual(reviewMeasures(events,{history:[],noteStates:{}}),[]);
});
