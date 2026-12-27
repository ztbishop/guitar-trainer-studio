import test from 'node:test';
import assert from 'node:assert/strict';
import {pitchGaugePreview as preview} from '../js/pitch-gauge-preview.js';
import {renderBendFeedback} from '../js/bend-feedback.js';
import {createLivePitchGauge} from '../js/pitch-gauge-live.js';
import {WaitController} from '../js/wait-controller.js';
import {buildPlaybackTimeline,getPracticeEvents} from '../js/score-playback.js';

const note=(midi=60,extra={})=>({midi,...extra});
const bend=(...bendPath)=>note(60,{bendPath,bendRange:{min:Math.min(60,...bendPath),max:Math.max(60,...bendPath)}});
function event(i,...notes){
  return {id:'e'+i,measureNumber:3,playbackMeasureIndex:i+5,
    startTick:i*960,endTick:(i+1)*960,targetEndTick:(i+1)*960,
    startTimeMs:i*500,endTimeMs:(i+1)*500,targetEndTimeMs:(i+1)*500,
    notes:notes.map((n,j)=>({id:'n'+i+'.'+j,endTick:(i+1)*960,...n}))};
}
const playback=(...expectedEvents)=>({mode:'realtime',playerReady:true,isPlaying:true,
  expectedEvents,tickPosition:0,trainer:{currentEvent:expectedEvents[0],currentEventIndex:0},
  midi:{pitchBendRange:12},slideGuitar:'standard',
  bendAccuracy:'forgiving',showBendFeedback:true});

test('Standard previews written bends, pre-bends and releases without a measured pitch or grade',()=>{
  const state=playback(event(0,bend(60,62,60)),event(1,bend(62)),event(2,bend(62,60)),event(3,bend(60,59.5)));
  const before=structuredClone(state);
  const rise=preview(state);
  assert.deepEqual(rise,{preview:true,status:'preview',eventId:'e0',measureNumber:3,originalVisit:6,
    base:60,path:[60,62,60],step:1,mode:'forgiving'});
  assert.notEqual(rise.path,state.expectedEvents[0].notes[0].bendPath);
  assert.equal(preview({...state,tickPosition:959.99}),rise);
  assert.deepEqual(state,before);
  const pre=preview({...state,tickPosition:960});
  assert.deepEqual(pre.path,[62]);assert.equal(pre.step,0);
  const release=preview({...state,tickPosition:1920});
  assert.deepEqual(release.path,[62,60]);assert.equal(release.step,1);
  assert.equal(release.originalVisit,8);
  assert.deepEqual(preview({...state,tickPosition:2880}).path,[60,59.5]);
  assert.equal(preview({...state,bendAccuracy:'accurate'}).mode,'accurate');
  assert.equal(preview({...state,showBendFeedback:false,slideGuitar:'balanced'}),null);
  assert.equal(preview({...state,slideGaugeBottleneck:'off',slideGuitar:'balanced'}).eventId,'e0');
});

test('a live reading takes priority until it fades, then the current preview resumes',t=>{
  const elements={};
  const doc={getElementById:id=>elements[id]??={dataset:{},style:{setProperty(){}},setAttribute(){}}};
  const panel=doc.getElementById('bend-feedback'),current=doc.getElementById('bend-current');
  const target=preview(playback(event(0,bend(60,62))));
  const live={status:'reached',held:true,eventId:'prev',slide:true,goal:64,pitch:64,cents:25,measureNumber:2};
  let expire,shown;
  t.mock.method(globalThis,'setTimeout',fn=>{expire=fn;});
  const draw=()=>{shown=renderBendFeedback(live,doc,target,draw);};
  draw();
  assert.equal(shown,live);
  assert.equal(current.textContent,'E4');
  expire();
  assert.equal(shown,target);
  assert.equal(panel.hidden,false);
  assert.equal(current.textContent,'');
  assert.equal(panel.dataset.kind,'bend');
  const playing={...live,status:'tracking'};
  assert.equal(renderBendFeedback(playing,doc,target),playing);
  const finished={...live,held:false};
  assert.equal(renderBendFeedback(finished,doc,target),target,'release immediately reveals the next goal');
  assert.equal(renderBendFeedback(finished,doc),null,'the previous note cannot return on a rest');
  renderBendFeedback(null,doc);
  assert.equal(panel.hidden,true);
});

test('overlapping bend and slide readings share one panel and resume after an ambiguous chord',()=>{
  const elements={};
  const doc={getElementById:id=>elements[id]??={dataset:{},style:{setProperty(){}},setAttribute(){}}};
  const panel=doc.getElementById('bend-feedback');
  const landing=note(67,{string:2,legatoFrom:{noteId:'n0.0',kind:'slide'}});
  const chord=event(1,{...bend(60,62),string:3},landing);
  const slide={eventId:'e1',slide:true,held:true,status:'tracking',pitch:66,goal:67,cents:25};
  const bendLive={eventId:'e1',held:true,status:'tracking',base:60,path:[60,62],step:1,pitch:61};
  for(const mode of ['wait','realtime']){
    const state={...playback(event(0,note(65,{string:2})),chord),mode,tickPosition:960,slideGuitar:'balanced',
      waitTrainer:{active:true,phase:'waiting',currentEvent:chord,currentEventIndex:1}};
    const target=preview(state);
    assert.equal(target,null,'no single target to preview on the chord');
    const gauge=createLivePitchGauge();
    for(const [slideInput,bendInput,kind] of [[null,bendLive,'bend'],[slide,bendLive,'slide'],[null,bendLive,'bend']]){
      const live=gauge.read(state,target,{feedback:slideInput},bendInput);
      renderBendFeedback(live,doc,target);
      assert.equal(panel.hidden,false);
      assert.equal(panel.dataset.kind,kind);
    }
    renderBendFeedback(null,doc,target);
    assert.equal(panel.hidden,true);
  }
});

test('Slide guitar uses the live tolerances and changes targets at the next onset',()=>{
  const state=playback(event(0,note(60)),event(1,note(64,{legatoFrom:{noteId:'n0.0',kind:'slide'}})));
  assert.equal(preview(state),null);
  for(const [slideGuitar,cents] of [['precise',15],['balanced',25],['forgiving',40]]){
    state.slideGuitar=slideGuitar;
    const first=preview(state);
    assert.deepEqual(first,{preview:true,status:'preview',eventId:'e0',measureNumber:3,originalVisit:6,
      slide:true,goal:60,cents});
    assert.equal(preview({...state,tickPosition:200,showBendFeedback:false}),first);
    assert.equal(preview({...state,tickPosition:960}).goal,64);
    assert.equal(preview({...state,slideGaugeBottleneck:'off'}),null);
    assert.equal(preview({...state,midi:{pitchBendRange:0}}),first);
  }
});

test('Wait follows the active gate during a seek or pause and suppresses count-in and completion',()=>{
  const state={...playback(event(0,note(60)),event(1,bend(60,62))),mode:'wait',isPlaying:false};
  const wait=new WaitController({hold(){},pause(){},finish(){},release(){},acquire(){}},
    view=>{state.waitTrainer=view;},()=>100);
  wait.configure(state.expectedEvents,1920);
  assert.equal(preview(state),null);
  wait.start();
  assert.equal(preview(state),null);
  wait.noteOn({type:'note-on',midi:60,channel:1,velocity:90,at:5});
  assert.equal(state.waitTrainer.phase,'seeking');
  const second=preview(state);
  assert.equal(second.eventId,'e1');
  wait.positionChanged({currentTick:960,isSeek:true});
  assert.equal(state.waitTrainer.phase,'waiting');
  assert.equal(preview(state),second);
  wait.toggle();
  assert.equal(preview(state),second);
  wait.toggle();
  assert.equal(preview(state),second);
  for(const phase of ['count-in','settling','complete'])
    assert.equal(preview({...state,waitTrainer:{...state.waitTrainer,phase}}),null);
  wait.stop();
  assert.equal(preview(state),null);
});

test('Wait uses the projected note after omitted visits and respects a clipped written path',()=>{
  const state={...playback(event(0,note()),event(1,note()),event(2,bend(60,62))),mode:'wait',isPlaying:false};
  const currentEvent=structuredClone(state.expectedEvents[2]);
  state.waitTrainer={active:true,phase:'waiting',currentEvent,currentEventIndex:1};
  assert.equal(preview(state).eventId,'e2');
  delete currentEvent.notes[0].bendPath;
  assert.equal(preview(state),null);
});

test('Realtime and Listen only hide on rests, count-in, editing and loop exits',()=>{
  for(const listenOnly of [false,true]){
    const state={...playback(event(0,bend(60,62)),event(2,bend(62,60))),listenOnly};
    assert.equal(preview(state).eventId,'e0');
    for(const patch of [{playerReady:false},{media:{editing:true}},{media:{returning:true}},
      {countInActive:true},{tickPosition:960},{tickPosition:1919},{tickPosition:2880}])
      assert.equal(preview({...state,...patch}),null);
    state.trainer.sessionCompleted=true;
    assert.equal(Boolean(preview(state)),listenOnly);
    state.trainer.sessionCompleted=false;
    state.practiceLoop={enabled:true,range:{startTick:1920,endTick:2880}};
    assert.equal(preview(state),null);
    state.tickPosition=1920;
    assert.equal(preview(state).eventId,'e2');
    state.tickPosition=2880;
    assert.equal(preview(state),null);
    state.tickPosition=1920;
    assert.equal(preview(state).originalVisit,8);
  }
});

test('ambiguous and ineligible attacks do not produce slide or bend instructions',()=>{
  const blocked=[event(0),event(0,note(),note(64)),event(0,bend(60,62),note(64)),
    event(0,note(60,{hasVibrato:true})),event(0,note(60,{trillMidi:61})),
    event(0,note(60,{tieDestinationId:'tie'})),event(0,note(60,{isDead:true})),
    event(0,note(60,{bendRange:{min:60,max:62}})),event(0,bend(60,NaN)),event(0,bend(60)),
    ...[{mixedTracks:true},{mutedStrings:[1]},{isPercussive:true},{grace:true},{isRest:true}]
      .map(flags=>({...event(0,bend(60,62)),...flags}))];
  for(const candidate of blocked)assert.equal(preview({...playback(candidate),slideGuitar:'balanced'}),null);
  for(const kind of ['hammer-on','pull-off']){
    const dest=note(62,{legatoFrom:{noteId:'n0.0',kind}});
    const state={...playback(event(0,note()),event(1,dest)),slideGuitar:'balanced'};
    assert.equal(preview(state),null);
    assert.equal(preview({...state,tickPosition:960}),null);
  }
});

test('the written target follows the cursor without a MIDI device or a usable range',()=>{
  for(const mode of ['wait','realtime'])for(const isPlaying of [false,true]){
    const state={...playback(event(0,note()),event(1,bend(60,63))),mode,isPlaying,slideGuitar:'balanced'};
    for(const midi of [undefined,{pitchBendRange:0,waitingInputName:'TriplePlay Connect'},{pitchBendRange:2}]){
      assert.equal(preview({...state,midi}).goal,60);
      assert.deepEqual(preview({...state,midi,tickPosition:960}).path,[60,63]);
      assert.equal(preview({...state,midi,tickPosition:1920}),null);
    }
  }
});

test('a late tied bend stays with its performed attack and disappears if the loop cuts the tie',()=>{
  const source=(id,origin)=>{
    const beat={id,index:0,absolutePlaybackStart:id*960,isRest:false,
      voice:{index:0,bar:{index:id,staff:{index:0,track:{index:0},tuning:[40,45,50,55,59,64]}}}};
    beat.notes=[{id:'n'+id,beat,realValue:60,string:2,fret:1,
      bendPoints:origin?[{offset:0,value:0},{offset:60,value:4}]:null,
      isTieDestination:!!origin,tieOrigin:origin?.notes[0]}];
    return beat;
  };
  const root=source(0),tail=source(1,root);
  const timeline=buildPlaybackTimeline({masterBars:[root,tail,root,tail].map((beat,index)=>({
    masterBar:{index:beat.voice.bar.index},start:index*960,end:(index+1)*960,tempoChanges:[],
    firstBeat:{end:960,nextBeat:null,highlightedBeats:[{beat,playbackStart:0}]},
  }))});
  const state=playback(...getPracticeEvents(timeline,'0'));
  const first=preview(state);
  assert.deepEqual(first.path,[60,62]);
  assert.equal(preview({...state,tickPosition:1600}),first);
  const repeat=preview({...state,tickPosition:1920});
  assert.equal(repeat.measureNumber,1);
  assert.equal(repeat.originalVisit,3);
  assert.notEqual(first.eventId,repeat.eventId);
  state.practiceLoop={enabled:true,range:{startTick:0,endTick:960}};
  assert.equal(preview(state),null);
});

test('synced playback suppresses previews outside music and across an explanation cut',()=>{
  const state=playback(event(0,bend(60,62)));
  const visit={startTick:0,endTick:960,startMs:100,endMs:600,
    anchors:[{tick:0,timeMs:100},{tick:960,timeMs:600}]};
  state.media={preview:true,clock:{timeMs:0},timingPlan:{visits:[visit],startMs:100,endMs:600,
    segments:[{kind:'music',visit,startMs:100,endMs:600}]}};
  assert.equal(preview(state),null);
  state.media.clock.timeMs=125;
  assert.equal(preview(state).eventId,'e0');
  state.expectedEvents=[event(0,{...bend(60,62),endTick:1920})];
  assert.equal(preview(state),null);
  state.media.clock.timeMs=600;
  assert.equal(preview(state),null);
  const resumed={startTick:960,endTick:1920,startMs:1100,endMs:1600,
    anchors:[{tick:960,timeMs:1100},{tick:1920,timeMs:1600}]};
  state.media.timingPlan={visits:[visit,resumed],startMs:100,endMs:1600,
    segments:[...state.media.timingPlan.segments,
      {kind:'explanation',startMs:600,endMs:1100,interval:{kind:'explanation',boundary:{after:{visit:1}}}},
      {kind:'music',visit:resumed,startMs:1100,endMs:1600}]};
  assert.equal(preview(state),null);
  // A clipped tie must not reappear after a spoken explanation.
  state.media.clock.timeMs=1100;
  state.tickPosition=960;
  assert.equal(preview(state),null);
  state.expectedEvents.push(event(1,bend(62,60)));
  assert.equal(preview(state).eventId,'e1');
});

test('a late seek needs logarithmic event lookups even without a current target index',()=>{
  const state=playback();
  let reads=0;
  state.expectedEvents=new Proxy({length:100000},{get(target,key){
    if(key==='length')return target.length;
    assert.ok(++reads<30);
    return event(Number(key),bend(60,62));
  }});
  state.trainer.currentEventIndex=-1;
  state.tickPosition=95000*960;
  assert.equal(preview(state).eventId,'e95000');
});
