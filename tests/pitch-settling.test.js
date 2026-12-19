import test from 'node:test';
import assert from 'node:assert/strict';
import {WaitController} from '../js/wait-controller.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {tolerancePresets} from '../js/tolerance-presets.js';
import {createToleranceProfiles,readPracticePreferences} from '../js/practice-preferences.js';

const event=(id,pitches,start=0)=>({id,startTick:start,endTick:start+500,startTimeMs:start,endTimeMs:start+500,
  targetEndTimeMs:start+500,stringCount:6,notes:pitches.map((midi,i)=>({midi,id:id+i,string:[6,4,3,2][i]}))});
const low=event('A',[45]),am7=event('Am7',[45,55,60,64]);
function play(mode,hex,settings={},events=[low]){
  let wait,s,now=0;
  if(mode==='realtime'){
    s=new RealtimeSession(events,{hex,...settings});s.started=true;s.anchorPosition(0,0);
  }else{
    wait=new WaitController({acquire(){},hold(){},pause(){},release(){},finish(){}},()=>{},()=>now);
    wait.configure(events,events.at(-1).endTick,hex,false,{mode,...settings});
    wait.start();s=wait.session;
  }
  const send=(type,at,data)=>{
    now=at;
    const n={type,at,channel:hex?6:1,...data};
    if(hex)n.stringHint=n.channel;
    if(wait)return wait.noteOn(n);
    if(type==='pitch-bend')return s.pitchBend(n);
    if(type==='note-off')return s.noteOff(n);
    return s.noteOn(n,s.scoreTime(at),s.anchor.speed);
  };
  return {s,wait,hit:(midi,at=0,data={})=>send('note-on',at,{midi,velocity:85,...data}),
    release:(midi,at,data={})=>send('note-off',at,{midi,...data}),
    move:(at,bendValue=683,data={})=>send('pitch-bend',at,{bendValue,...data}),
    advance(at){now=at;if(wait)wait.advance(at);else s.advance(s.scoreTime(at),s.anchor.speed,at);}};
}

for(const mode of ['collect','together','realtime'])for(const hex of [false,true]){
  const name=mode+' '+(hex?'Hex':'Poly');
  test(name+' one held attack settles from either side without a visible or scored error',()=>{
    for(const [midi,wheel] of [[44,683],[46,-682]])for(const ms of [40,65,80,100]){
      const h=play(mode,hex,{pitchSettlingMs:ms});
      assert.equal(h.hit(midi).type,'pending-off-target');
      h.advance(ms);
      assert.equal(h.s.stats().wrong,0);
      assert.equal(h.s.liveWrong.size,0);
      assert.equal(h.s.feedbackHistory()[0].wrongNotes.length,0);
      assert.equal(h.s.lastFeedback.type,'pending-off-target');
      const result=h.move(ms,wheel);
      assert.equal(result.type,'pitch-corrected');
      assert.equal(result.correction.attackAt,0);assert.equal(result.correction.at,ms);
      assert.equal(result.correction.rawMidi,midi);assert.equal(result.correction.toMidi,45);
      assert.equal(h.s.stats().correct,1);assert.equal(h.s.stats().wrong,0);
      assert.equal(h.s.pendingErrors.size,0);assert.equal(h.s.held.size,1);
      assert.equal(h.s.records[0].slots[0].hitAt,0);
      assert.equal(h.move(ms+1,wheel),null);
      h.release(midi,ms+2);assert.equal(h.s.held.size,0);
      if(h.wait)assert.equal(h.wait.phase,'complete');
    }
  });
  test(name+' first low string of a chord settles in place and does not consume the next target',()=>{
    const h=play(mode,hex,tolerancePresets.Chords,[am7,event('again',[45],500)]);
    h.hit(44);
    if(hex)h.hit(55,30,{channel:4});
    assert.equal(h.move(68).type,'pitch-corrected');
    if(!hex)h.hit(55,70);
    h.hit(60,80,{channel:hex?3:1});h.hit(64,95,{channel:hex?2:1});
    assert.equal(h.s.stats().correct,4);assert.equal(h.s.stats().wrong,0);
    assert.equal(h.move(100),null);assert.ok(!h.s.records[1].slots[0].hit);
    if(h.wait)assert.equal(h.wait.index,1);
  });
  test(name+' Off, release, late, inaccurate and unrelated wheel changes retain the mistake',()=>{
    for(const scenario of ['off','release','late','partial','other channel','bad range','no wheel','replaced','invalid']){
      const h=play(mode,hex,{pitchSettlingMs:scenario==='off'?0:65,
        pitchBendRange:scenario==='bad range'?2:scenario==='no wheel'?0:12});
      const result=h.hit(44);
      if(['off','no wheel'].includes(scenario))assert.equal(result.type,'wrong');
      if(scenario==='release')h.release(44,10);
      if(scenario==='replaced')h.hit(52,10);
      h.move(scenario==='off'?0:scenario==='late'?66:40,scenario==='partial'?490:scenario==='invalid'?9000:683,
        scenario==='other channel'?{channel:9}:{});
      h.advance(120);
      assert.equal(h.s.stats().correct,0,scenario);
      assert.equal(h.s.stats().wrong,scenario==='replaced'?2:1,scenario);
      assert.equal(h.s.pendingErrors.size,0);
    }
    const h=play(mode,hex,{pitchSettlingMs:100});
    assert.equal(h.hit(45).type,'correct');assert.equal(h.s.stats().correct,1);
  });
  test(name+' independent brief-note threshold never forgives a longer released error',()=>{
    for(const [duration,wrong] of [[29,0],[30,1],[70,1],[110,1]]){
      const h=play(mode,hex,{pitchSettlingMs:80,ignoreBriefErrors:true,minErrorMs:30});
      h.hit(44);h.advance(duration);h.release(44,duration);
      h.move(duration+1);h.advance(200);
      assert.equal(h.s.stats().wrong,wrong);assert.equal(h.s.stats().correct,0);
    }
    const h=play(mode,hex,{pitchSettlingMs:80,ignoreBriefErrors:true,minErrorMs:30});
    h.hit(44);h.advance(64);assert.equal(h.s.liveWrong.size,0);
    assert.equal(h.move(79).type,'pitch-corrected');
    assert.equal(h.s.activeBriefErrors.size,0);
    const longer=play(mode,hex,{pitchSettlingMs:40,ignoreBriefErrors:true,minErrorMs:90});
    longer.hit(44);longer.advance(45);longer.move(50);longer.release(44,70);
    assert.equal(longer.s.stats().correct,0);assert.equal(longer.s.stats().wrong,0);
  });
  test(name+' paused or restarted sessions cannot borrow a correction',()=>{
    const h=play(mode,hex);
    h.hit(44);
    if(h.wait){h.wait.toggle();h.wait.toggle();}
    else{h.s.setRunning(false,10);h.s.setRunning(true,20);}
    h.move(30);assert.equal(h.s.stats().correct,0);assert.equal(h.s.stats().wrong,1);
    if(h.wait)h.wait.newAttemptHere();else h.s.reset();
    h.move(35);assert.equal((h.wait?.session??h.s).stats().wrong,0);
  });
}

for(const mode of ['collect','realtime'])test(mode+' Poly needs one voice on the channel throughout the correction',()=>{
  for(const scenario of ['pre-play','before','after']){
    const h=play(mode,false,{},[am7]);
    if(scenario==='before')h.hit(60);
    h.hit(44,5,scenario==='pre-play'?{channelNoteCount:2}:{});
    if(scenario==='after')h.hit(60,10);
    assert.equal(h.move(15),null);h.release(60,20);assert.equal(h.move(30),null);
    h.advance(100);assert.equal(h.s.stats().wrong,1);
    assert.ok(!h.s.records[0].slots[0].hit);
  }
  const h=play(mode,false,{},[am7]);
  h.hit(44);h.hit(55,10,{channel:3});
  assert.equal(h.move(62).type,'pitch-corrected');
  h.release(44,70);h.hit(44,85);h.advance(200);
  assert.equal(h.s.stats().wrong,1,'a later Poly attack cannot inherit the offset');
});

test('Together uses the original attack time and cancels delayed corrections on a new attempt',()=>{
  for(const retry of [true,false]){
    const h=play('together',true,{windowMs:50},[event('pair',[45,55])]);
    h.hit(55,0,{channel:4});h.hit(44,45);h.advance(51);
    assert.equal(h.s.stats().retries,0);
    if(retry)h.hit(55,55,{channel:4});
    h.move(65);
    assert.equal(h.s.stats().correct,retry?1:2);
    assert.equal(h.s.stats().retries,retry?1:0);
    assert.equal(h.s.stats().wrong,retry?1:0);
  }
});

test('Realtime preserves the original latency-adjusted time across the target boundary',()=>{
  const h=play('realtime',false,{latencyMs:20,pitchSettlingMs:80},[low,event('next',[45],500)]);
  h.s.anchorPosition(0,0,0.5);
  h.hit(44,1010);h.advance(1030);
  assert.equal(h.s.stats().missed,0);
  assert.equal(h.move(1078).type,'pitch-corrected');
  h.advance(1090);
  assert.equal(h.s.records[0].slots[0].hit.scoreMs,495);
  assert.ok(!h.s.records[1].slots[0].hit);
  assert.equal(h.s.stats().wrong,0);assert.equal(h.s.stats().missed,0);
});

test('invalid delays use profile defaults, and Off and modified durations survive a profile switch',()=>{
  let value=JSON.stringify({pitchSettlingMs:500,fishmanHexWait:{pitchSettlingMs:'0'}});
  const storage={getItem:()=>value,setItem:(_,v)=>value=v};
  const state={...readPracticePreferences(storage),ui:{},midi:{activeInputId:'g',availableInputs:[{id:'g',name:'Fishman'}]}};
  assert.equal(state.pitchSettlingMs,65);
  const profiles=createToleranceProfiles(state,storage);
  state.pitchSettlingMs=0;state.mode='wait';state.inputMode='hex-6ch';profiles.sync(state);
  assert.equal(state.pitchSettlingMs,80);
  state.pitchSettlingMs=100;profiles.save(state);
  assert.equal(readPracticePreferences(storage).pitchSettlingMs,0);
  assert.equal(JSON.parse(value).fishmanHexWait.pitchSettlingMs,100);
});
