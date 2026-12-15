import test from 'node:test';
import assert from 'node:assert/strict';
import {beatSegment, completedBeatColor, createPdfBeatGuide, playbackBeat} from '../js/pdf-beat-guide.js';
import {beatInset,printedRestCenters} from '../js/pdf-beat-anchors.js';
import {restPosition} from '../js/pdf-beat-placement.js';
import {WaitSession} from '../js/wait-session.js';
import {RealtimeSession} from '../js/realtime-session.js';

const chord = {
  id:'a', trackId:'0', playbackMeasureIndex:0, startTick:0, endTick:960,
  startTimeMs:0, endTimeMs:500, targetEndTimeMs:500,
  notes:[{id:'a1',midi:60},{id:'a2',midi:64}], pitches:[60,64], isRest:false
};
const note = (midi, at) => ({midi, channel:0, at});

test('PDF live chord feedback prioritizes a held wrong note and follows releases', () => {
  const wait = new WaitSession([chord]);
  wait.noteOn(0, note(60, 1), 1);
  assert.equal(wait.heldFeedbackColor(wait.records[0]), 'correct');
  wait.noteOn(0, note(61, 2), 2);
  assert.equal(wait.heldFeedbackColor(wait.records[0]), 'wrong');
  wait.noteOff(note(61, 3));
  assert.equal(wait.heldFeedbackColor(wait.records[0]), 'correct');
  wait.noteOff(note(60, 4));
  assert.equal(wait.heldFeedbackColor(wait.records[0]), null);
  wait.noteOn(0, note(64, 5), 5);
  assert.equal(completedBeatColor(wait.feedbackHistory()[0]), 'wrong', 'Wait correction retains the error');
  const clean = new WaitSession([chord]);
  clean.noteOn(0, note(60, 1), 1);
  clean.noteOn(0, note(64, 2), 2);
  assert.equal(completedBeatColor(clean.feedbackHistory()[0]), 'correct');
});

test('PDF Realtime results use final misses as well as wrong notes', () => {
  const session = new RealtimeSession([chord]);
  session.started = true;
  session.noteOn(note(60, 0), 0);
  assert.equal(completedBeatColor(session.feedbackHistory()[0]), null);
  session.advance(1000);
  assert.equal(completedBeatColor(session.feedbackHistory()[0]), 'wrong');
});

test('PDF beat geometry caps at the barline and uses grouped heads only as corroboration', () => {
  assert.deepEqual(beatSegment({startTick:120,endTick:200}, {startTick:100,endTick:180}), {start:.25,end:1});
  const rest = {...chord,startTick:960,endTick:1920,isRest:true};
  assert.equal(playbackBeat([chord,rest], 1000), rest);
  const box = {x:0,y:0,w:1,h:1};
  const clef = {x:.05,y:.2,text:'\uE050'};
  const first = {x:.2,y:.2,text:'\uE0A4'};
  const run = {x:.5,y:.2,text:'\uE0A4 \uE0A4',grouped:true};
  assert.equal(beatInset(box, [clef,first,run]), .2);
  assert.equal(beatInset(box, [clef,run]), 0);
  assert.equal(beatInset(box, [clef,{x:.15,y:.2,text:'\uE4E5'},first,run]), 0);
});

test('a fresh attack in the added part replaces a tie, and dropping the part restores the solo guide',()=>{
  const visit={measureNumber:1,playbackMeasureIndex:0,startTick:0,endTick:1920};
  const tied={...chord,notes:[{attack:false,attackNoteId:'origin'}]};
  const other={...chord,trackId:'1',notes:[{attack:true}],endTick:480};
  const state={practiceTrackId:'0',playbackTimeline:{measures:[visit],events:[tied,other]},
    expectedEvents:[],ui:{showNotationFeedback:true}};
  const guide=createPdfBeatGuide(state,{updateBeatGuide(){}},()=>null);
  const current=()=>guide.sync({history:[]},visit,20,null,null,true);
  assert(current().tieOnly);
  state.additionalPracticeTrackIds=['1'];
  assert.equal(current().tieOnly,false);
  assert.equal(current().endTick,480);
  state.additionalPracticeTrackIds=[];
  assert(current().tieOnly);
});

test('Without a verified printed destination, only linked ties without fresh attacks can continue a PDF cursor',()=>{
  const visit={measureNumber:1,playbackMeasureIndex:0,startTick:0,endTick:1920};
  const tied={...chord,notes:[{attack:false,attackNoteId:'original-note'}]};
  const attacked={...chord,notes:[{attack:true,id:'new-note'}]};
  const rest={...chord,isRest:true,notes:[]};
  function tieOnly(events) {
    const state={practiceTrackId:'0',playbackTimeline:{measures:[visit],events},expectedEvents:[],ui:{showNotationFeedback:true}};
    const guide=createPdfBeatGuide(state,{updateBeatGuide(){}},()=>null);
    return !!guide.sync({history:[]},visit,20,null,null,true).tieOnly;
  }
  assert(tieOnly([tied]));
  assert(tieOnly([rest,tied]));
  const hidden={...attacked,notes:[{attack:true,playbackOnly:true}]};
  assert(tieOnly([hidden,tied]));
  assert(tieOnly([{...tied,notes:[...tied.notes,...hidden.notes]}]));
  assert(tieOnly([tied,rest]));
  assert(!tieOnly([rest]));
  assert(!tieOnly([tied,attacked]));
  assert(!tieOnly([attacked,tied]));
  assert(!tieOnly([{...chord,notes:[...tied.notes,...attacked.notes]}]));
  assert(!tieOnly([{...chord,notes:[{attack:false,attackNoteId:null}]}]));
});

test('an ungraded continuation can use a verified three-staff tie in Realtime only',()=>{
  const visit={measureNumber:1,playbackMeasureIndex:0,startTick:0,endTick:1920};
  const linked={...chord,startTick:480,notes:[{attack:false,attackNoteId:'first'}]};
  const unlinked={...linked,notes:[{attack:false,attackNoteId:null}]};
  const events=[linked,unlinked];
  const state={mode:'realtime',practiceTrackId:'0',playbackTimeline:{measures:[visit],events},
    expectedEvents:[],ui:{showNotationFeedback:true}};
  let verified=false, live;
  const reader={
    hasEnsembleTie:(number,start)=>verified && number===1 && start===.25,
    updateBeatGuide(results,segment){assert.equal(results.size,0);live=segment;}
  };
  const guide=createPdfBeatGuide(state,reader,()=> 'wrong');
  const sync=()=>guide.sync({currentEvent:linked,history:[]},visit,480,null,null,true);
  assert.equal(sync().tieOnly,false);
  verified=true;
  assert.equal(sync().tieOnly,true);
  assert.equal(live.tieOnly,true);
  assert.equal(live.color,'active');
  verified=false;
  assert.equal(sync().tieOnly,false,'the cached event must remain unchanged');
  verified=true;
  state.mode='wait';
  assert.equal(sync().tieOnly,false);
  state.mode='realtime';
  state.expectedEvents=[{...chord,startTick:480}];
  assert.equal(sync().tieOnly,false,'a graded attack takes priority');
  state.expectedEvents=[];
  state.playbackTimeline={measures:[visit],events:[...events,{...linked,notes:[{attack:true}]}]};
  assert.equal(sync().tieOnly,false,'any fresh note prevents a display-only tie');
});

test('PDF clean results hide on pause, refresh on mapped repeat, and clear on loop or staff toggle', () => {
  const visits = [0,1,2].map(i=>({measureNumber:i+1,playbackMeasureIndex:i,startTick:i*1920,endTick:(i+1)*1920}));
  const events = [chord,{...chord,id:'b',playbackMeasureIndex:2,startTick:3840,endTick:4800}];
  const state = {playbackTimeline:{measures:visits,events},practiceTrackId:'0',expectedEvents:events,ui:{showNotationFeedback:true}};
  let rendered, active;
  const guide = createPdfBeatGuide(state, {updateBeatGuide(results, segment){rendered=results;active=segment;}}, ()=> 'correct');
  const trainer = {sessionStarted:true,history:[]};
  const sync = (i,tick,playing=true,loop) => guide.sync(trainer,visits[i],tick,[1,2,1],loop,playing);
  sync(0,0);
  assert.equal(active.color,'correct');
  trainer.history = [{eventId:'a',completed:true,allHit:true,wrongCount:0}];
  sync(0,1000);
  sync(0,1000,false);
  assert.equal(rendered.size,0);
  sync(0,1000);
  assert.equal(rendered.get(1).get('a').color,'correct');
  sync(2,3840);
  assert.equal(active.number,1);
  assert.equal(rendered.has(1),false);
  trainer.history.push({eventId:'b',completed:true,allHit:false,wrongCount:0});
  sync(2,4900);
  assert.equal(rendered.get(1).get('b').color,'wrong');
  trainer.history = [];
  sync(2,3840,true,new Set([1]));
  assert.equal(rendered.has(1),false);
  trainer.history = [{eventId:'b',completed:true,allHit:true,wrongCount:0}];
  sync(2,4900);
  state.ui.showNotationFeedback = false;
  sync(2,3840);
  assert.equal(active.color,'active');
  assert.equal(rendered.size,0);
  state.ui.showNotationFeedback = true;
  sync(2,4900);
  assert.equal(rendered.size,0);
});

for (const mode of ['wait','realtime']) test('PDF shows two visits live and reviews only graded mistakes in '+mode,()=>{
  const visits=Array.from({length:5},(_,i)=>({playbackMeasureIndex:i,startTick:i*1920,endTick:(i+1)*1920}));
  const events=visits.map((v,i)=>({...chord,...v,endTick:v.startTick+960,id:'beat'+i}));
  const state={mode,practiceTrackId:'0',playbackTimeline:{measures:visits,events},expectedEvents:events,ui:{showNotationFeedback:true}};
  const trainer={sessionStarted:true,history:[]};
  let visible,active;
  const guide=createPdfBeatGuide(state,{updateBeatGuide(marks,segment){visible=marks;active=segment;}},()=>null);
  const sync=(i,playing)=>guide.sync(trainer,visits[i],visits[i].startTick,[1,2,1,4,5],null,playing);
  for(let i=0;i<4;i++){
    trainer.currentEvent=events[i];sync(i,true);
    trainer.history.push({eventId:events[i].id,completed:true,allHit:i!==3,wrongCount:i===0?1:0});
    if(i===1)assert.equal(visible.get(1).get('beat0').color,'wrong');
    if(i===2){assert.equal(visible.has(1),false);assert.equal(visible.get(2).get('beat1').color,'correct');}
  }
  trainer.currentEvent=events[4];sync(4,true);
  assert.deepEqual([...visible.keys()],[4]);
  trainer.phase='paused';sync(4,false);
  assert.deepEqual([...visible.keys()],[1,4],'earlier mistake survives a clean repeat on the same printed box');
  assert.equal(active,null);
  const unfinished={eventId:events[4].id,completed:false,allHit:false,wrongCount:0,pendingErrorCount:1};
  trainer.history.push(unfinished);sync(4,false);assert.equal(visible.has(5),false);
  unfinished.wrongCount=1;sync(4,false);assert.equal(visible.has(5),true);
  trainer.phase='waiting';sync(4,true);assert.deepEqual([...visible.keys()],[4]);
  trainer.sessionCompleted=true;sync(4,false);assert.deepEqual([...visible.keys()],[1,4,5]);
});

test('Realtime holds a tied chord during a rest in one voice until the last voice ends', () => {
  const visit = {measureNumber:13,playbackMeasureIndex:0,startTick:0,endTick:4320};
  const tied = {...chord,startTick:2880,notes:[{attack:false,attackNoteId:'origin'}]};
  const rest = {...chord,startTick:3360,endTick:4320,isRest:true,notes:[]};
  const events = [3360,3840,3600].map(endTick=>({...tied,endTick}));
  events.push({...tied,endTick:4320,notes:[{playbackOnly:true}]},rest);
  const state = {mode:'realtime',playbackTimeline:{measures:[visit],events},
    practiceTrackId:'0',expectedEvents:[],ui:{showNotationFeedback:true}};
  let active;
  const guide = createPdfBeatGuide(state, {updateBeatGuide(results,segment){
    assert.equal(results.size,0);
    active=segment;
  }}, ()=>assert.fail('a continuation has no grade'), ()=>assert.fail('ties and rests have no saved attack'));
  const sync=tick=>guide.sync({history:[]},visit,tick,null,null,true);
  for (const tick of [2880,3360,3600,3839]) {
    assert.equal(sync(tick).tieOnly,true);
    assert.deepEqual(active,{number:13,start:2880/4320,end:3360/4320,tieOnly:true,color:'active'});
  }
  assert.equal(sync(3840).isRest,true,'a genuine rest takes over immediately');
  assert.equal(active.start,3360/4320);
  assert.equal(active.rest.count,1);
  assert.equal(active.rest.before.tieOnly,true);
  const strips=new Map([[0,{start:.83,end:.87}]]);
  const estimate=restPosition({width:.04,strips},active,()=>null);
  assert(estimate.estimated && estimate.x>.85 && estimate.x<1,'missing tie heads cannot drag the rest behind the last verified note');
});

test('Realtime pairs consecutive printed rests in order and bounds estimates by the saved attacks',()=>{
  const visit={measureNumber:1,playbackMeasureIndex:0,startTick:0,endTick:3840};
  const rest={...chord,isRest:true,notes:[]};
  const next={...chord,id:'b',startTick:2880,endTick:3840};
  const events=[chord,{...rest,startTick:960,endTick:1920},{...rest,startTick:1920,endTick:2880},next];
  const state={mode:'realtime',playbackTimeline:{measures:[visit],events},practiceTrackId:'0',
    expectedEvents:[chord,next],ui:{showNotationFeedback:true}};
  let active;
  const guide=createPdfBeatGuide(state,{updateBeatGuide(marks,segment){active=segment;assert.equal(marks.size,0);}},
    ()=>assert.fail('a rest has no grade'),(v,n,tick)=>{
      assert([0,2880].includes(tick),'rest cannot use a saved attack slot');
      return {x:tick===0 ? .35 : .7};
    });
  const glyph=(x,y=.5)=>({x,y,text:'\uE4E5'});
  const box={x:0,y:.2,w:1,h:.6};
  const rests=printedRestCenters(box,[glyph(.2),glyph(.26,.1),glyph(.41),glyph(.41,.6),glyph(.64),glyph(.9)],.04);
  assert.deepEqual(rests,[.2,.41,.64,.9]);
  const sample=(tick,symbols)=>{
    guide.sync({history:[]},visit,tick,null,null,true);
    assert.equal(active.color,'active');
    return restPosition({width:.04,rests:symbols},active,beat=>beat.head);
  };
  assert.deepEqual(sample(960,rests),{x:.41});
  assert.deepEqual(sample(1920,rests),{x:.64});
  const first=sample(960,[.41]),second=sample(1920,[.41]);
  assert(first.estimated && second.estimated);
  assert(.35<first.x && first.x<second.x && second.x<.7);
  assert.equal(guide.sync({history:[]},visit,1920,null,null,false).isRest,true);
  assert.equal(active,null,'pausing removes the live rest marker');
  state.mode='wait';
  assert.equal(guide.sync({history:[]},visit,1920,null,null,true),undefined,'Wait never asks for a rest');
  assert.equal(active,null);
});

test('a whole bar of silence advances through the box and rewinds with the loop without inventing attacks',()=>{
  const visit={measureNumber:3,playbackMeasureIndex:0,startTick:400,endTick:2400};
  const events=[{...chord,startTick:400,endTick:2400,isRest:true,notes:[]}];
  const state={mode:'realtime',practiceTrackId:'0',expectedEvents:[],ui:{showNotationFeedback:false}};
  let active;
  const guide=createPdfBeatGuide(state,{updateBeatGuide(marks,segment){active=segment;assert.equal(marks.size,0);}},
    ()=>assert.fail('silent bar cannot be scored'));
  const sync=tick=>guide.sync({history:[]},visit,tick,null,new Set([3]),true);
  const sample=tick=>{
    assert.equal(sync(tick).isRest,true);
    assert.equal(active.number,3);
    const head=restPosition({width:.06,rests:[.5]},active);
    assert(head.estimated && head.x>0 && head.x<1);
    return head.x;
  };
  state.playbackTimeline={measures:[visit],events};
  const first=sample(400),middle=sample(1400),last=sample(2399);
  assert(first<middle && middle<last);
  assert.equal(sample(400),first);
  state.playbackTimeline={measures:[visit],events:[]};
  assert.equal(sync(1400),null,'absence of a matched event cannot prove a rest');
  assert.equal(active,null);
  visit.isFullRest=true;
  assert.equal(sample(1400),middle,'a verified empty measure may have no individual beats');
  assert.equal(state.expectedEvents.length,0);
});

test('Realtime keeps a saved position while another voice sustains under a grace note', () => {
  const visit = {measureNumber:18,playbackMeasureIndex:0,startTick:0,endTick:4320};
  const short = {...chord,startTick:1440,endTick:2040};
  const long = {...short,endTick:2160,trackId:'1'};
  const grace = {...short,startTick:2040,endTick:2160,grace:true};
  const events = [short,long,grace];
  const state = {mode:'realtime',playbackTimeline:{measures:[visit],events},
    practiceTrackId:'0',additionalPracticeTrackIds:['1'],expectedEvents:[short],ui:{showNotationFeedback:true}};
  const head = {x:.4,maxWidth:.2};
  let active;
  const guide = createPdfBeatGuide(state, {updateBeatGuide(results,segment){active=segment;}},
    ()=> 'correct', (v,n,tick)=>tick===short.startTick ? head : null);
  const sync=tick=>guide.sync({history:[]},visit,tick,null,null,true);
  assert.equal(sync(2040).startTick,1440,'the cursor still looks up the original attack');
  assert.deepEqual(active,{number:18,start:1440/4320,end:2040/4320,color:'correct',head});
  assert.equal(sync(2160),null);
  state.additionalPracticeTrackIds=[];
  assert.equal(sync(2040),null,'a grace on its own supplies no position');
});

test('PDF uses one shortest segment per mixed-duration chord in Realtime and Wait', () => {
  const visit = {measureNumber:1,playbackMeasureIndex:0,startTick:0,endTick:1920};
  const long = {...chord, endTick:1920};
  const short = {...chord, id:'upper', endTick:480};
  const next = {...chord, id:'next',startTick:600,endTick:960};
  const rest = {...chord,id:'rest',startTick:120,endTick:240,isRest:true};
  const timeline = {measures:[visit],events:[long,short,rest,next]};
  const graded = {eventId:long.id,completed:true,allHit:false,wrongCount:1};
  for (const mode of ['realtime','wait']) {
    const state = {mode,playbackTimeline:timeline,practiceTrackId:'0',expectedEvents:[long,next],ui:{showNotationFeedback:true}};
    let active, marks;
    const guide = createPdfBeatGuide(state, {updateBeatGuide(results, segment){active=segment;marks=results.get(1);}}, ()=> 'correct');
    const trainer = {currentEvent:long,sessionStarted:true,history:[]};
    guide.sync(trainer,visit,150,null,null,true);
    assert.deepEqual(active,{number:1,start:0,end:.25,color:'correct'});
    trainer.currentEvent = next;
    trainer.history = [graded];
    guide.sync(trainer,visit,600,null,null,true);
    assert.deepEqual(active,{number:1,start:.3125,end:.5,color:'correct'});
    assert.deepEqual([...marks.values()],[{start:0,end:.25,color:'wrong'}]);
    if (mode === 'realtime') {
      guide.sync(trainer,visit,1000,null,null,true);
      assert.equal(active,null,'the sustained voice does not bring back the earlier beat');
    }
  }
});
