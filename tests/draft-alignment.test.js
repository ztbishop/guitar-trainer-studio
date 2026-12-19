import test from 'node:test';
import assert from 'node:assert/strict';
import {draftPosition,draftSeekTarget,editDraftPiece,markDraftBreak} from '../js/draft-alignment.js';
import {validateTimingPlan} from '../js/explanation-timing.js';
import {intervalLesson} from './lesson-import-interval-fixture.js';
const timeline={measures:[{measureNumber:1,occurrence:1,startTick:0,endTick:3840},{measureNumber:1,occurrence:2,startTick:3840,endTick:7680}]};
const visit={visit:1,scoreMeasure:1,occurrence:2,originalVisit:2,startSeconds:10,endSeconds:null,anchors:[{offset480:0,seconds:10},{offset480:240,seconds:12}]};
const working=()=>({candidatePlan:{musicalVisits:[structuredClone(visit)],intervals:[]},unresolved:[]});
test('a score click uses the nearest timed pass and interpolates only inside its known anchors',()=>{
 const plan=working().candidatePlan;
 plan.musicalVisits.unshift({...visit,originalVisit:1,occurrence:1,startSeconds:2,endSeconds:6,anchors:[{offset480:240,seconds:3}]});
 assert.equal(draftSeekTarget(plan,timeline,1,0.75,4).time,4.5);
 assert.equal(draftSeekTarget(plan,timeline,1,0.25,12).time,11);
 plan.musicalVisits.shift();
 assert.equal(draftSeekTarget(plan,timeline,2,0.75,12),null);
 plan.intervals.push({kind:'explanation',startSeconds:10.5,endSeconds:11.5});
 assert.equal(draftSeekTarget(plan,timeline,2,0.25,12),null);
});
test('partial candidate tracks only explicit anchor spans, with native repeat identity; no extrapolation across unknown tail',()=>{
 const plan=working().candidatePlan;
 assert.equal(draftPosition(plan,timeline,11).tick,4800);assert.equal(draftPosition(plan,timeline,11).occurrence,2);
 assert.equal(draftPosition(plan,timeline,13).kind,'unresolved');assert.equal(draftPosition(plan,timeline,9).kind,'unresolved');
 plan.musicalVisits.push({...visit,occurrence:1,originalVisit:1});assert.equal(draftPosition(plan,timeline,11).kind,'unresolved');
});
test('whole section moves only its exact known timestamps; unknown stays null; boundary explicitly creates its paired anchor',()=>{
 const w=working(),m=editDraftPiece(w,'music:0','move',11,20);assert.equal(w.candidatePlan.musicalVisits[0].startSeconds,10);
 assert.deepEqual(m.working.candidatePlan.musicalVisits[0].anchors,[{offset480:0,seconds:11},{offset480:240,seconds:13}]);assert.equal(m.working.candidatePlan.musicalVisits[0].endSeconds,null);
 const placed=editDraftPiece(w,'music:0','endSeconds',15.123456789,20).working.candidatePlan.musicalVisits[0];assert.equal(placed.anchors.at(-1).seconds,15.123456789);assert.equal(placed.anchors[1].seconds,12);
 assert.throws(()=>editDraftPiece(w,'music:0','1',9,20),/order/);assert.throws(()=>editDraftPiece(w,'music:0','move',21,20),/outside/);
});
test('no crossing and no scoring projection in explanation/rest or conflicting correspondence',()=>{
 const w=working();w.candidatePlan.intervals=[{kind:'unmatched-source-rest',startSeconds:8,endSeconds:10}];assert.throws(()=>editDraftPiece(w,'music:0','move',9,20),/cross/);
 assert.equal(draftPosition(w.candidatePlan,timeline,9).kind,'unmatched-source-rest');w.candidatePlan.intervals[0].kind='explanation';assert.equal(draftPosition(w.candidatePlan,timeline,9).kind,'explanation');
 w.candidatePlan.musicalVisits[0].originalVisit=null;assert.equal(draftPosition(w.candidatePlan,timeline,11).kind,'unresolved');
 w.candidatePlan.intervals.push({kind:'explanation',startSeconds:14,endSeconds:16});
 assert.throws(()=>editDraftPiece(w,'music:0','endSeconds',15,20),/cross/);
 assert.throws(()=>editDraftPiece(w,'music:0','move',14,20),/cross/);
});
test('malformed intervals stay retained and cannot become editable invented intervals',()=>{
 const w=working();w.candidatePlan.intervals=[null];
 assert.equal(draftPosition(w.candidatePlan,timeline,9).kind,'unresolved');
 assert.throws(()=>editDraftPiece(w,'interval:0','startSeconds',1,20),/no structure/);
 assert.deepEqual(w.candidatePlan.intervals,[null]);
});
test('an explicit break trims adjoining music in one edit, passes strict checks and keeps other intervals',()=>{
 const initial={candidatePlan:intervalLesson().timingPlan,unresolved:[]},snapshot=structuredClone(initial);
 for(const [start,end] of [[7.75,8.2],[7,7.5],[8.5,9]]) {
   const {working:w,key}=markDraftBreak(initial,1,start,end,15);
   const checked=validateTimingPlan(w.candidatePlan);
   assert.equal(checked.musicalVisits[1].anchors.at(-1).seconds,start);
   assert.equal(checked.musicalVisits[2].anchors[0].seconds,end);
   assert.equal(key,'interval:4');
   assert.deepEqual(checked.intervals.filter(i=>i.id!=='manual-break-4'),initial.candidatePlan.intervals);
   const changed=markDraftBreak(w,1,7.8,8.7,15);
   assert.equal(validateTimingPlan(changed.working.candidatePlan).intervals.length,checked.intervals.length);
   assert.deepEqual(initial,snapshot);
 }
});
test('an audio gap can become an explicit unscored break across repeat passes',()=>{
 const plan=intervalLesson().timingPlan;
 plan.recordingId='audio-'+plan.sourceSha256;
 plan.originalPlaybackOrder[4]=4;
 const b=plan.musicalVisits[2];
 b.scoreMeasure=4;b.occurrence=2;
 Object.assign(plan.intervals[4].boundary.after,{scoreMeasure:4,occurrence:2});
 const w=markDraftBreak({candidatePlan:plan,unresolved:[]},1,7.8,8.2,15).working;
 Object.assign(w.candidatePlan.intervals[4],{id:'gap-2',label:'Unscored recording gap'});
 const changed=markDraftBreak(w,1,7.7,8.25,15).working;
 const checked=validateTimingPlan(changed.candidatePlan);
 const item=checked.intervals[4];
 assert.equal(item.label,'Unscored break');
 assert.equal(item.boundary.before.occurrence,2);
 assert.equal(item.boundary.after.occurrence,1);
 assert.equal(draftPosition(checked,timeline,8).kind,'explanation');
});
test('marking a break cannot erase another interval, remove an attack anchor or cross a musical passage',()=>{
 const w={candidatePlan:intervalLesson().timingPlan,unresolved:[]};
 assert.throws(()=>markDraftBreak(w,0,3,5.5,15),/labeled break/);
 assert.throws(()=>markDraftBreak(w,2,9.5,11.5,15),/labeled break/);
 assert.throws(()=>markDraftBreak(w,1,7,7,15),/later end/);
 assert.throws(()=>markDraftBreak(w,1,5,7,15),/both sides/);
 assert.throws(()=>markDraftBreak(w,1,7,16,15),/recording/);
 w.candidatePlan.musicalVisits[1].anchors.splice(1,0,{offset480:400,seconds:7.8});
 assert.throws(()=>markDraftBreak(w,1,7,8,15),/Anchors/);
});
