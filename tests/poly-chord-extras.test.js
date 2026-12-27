import test from 'node:test';
import assert from 'node:assert/strict';
import {RealtimeSession} from '../js/realtime-session.js';
import {WaitController} from '../js/wait-controller.js';
import {presetChanges} from '../js/tolerance-presets.js';

const tuning=[64,59,55,50,45,40],pitches=[45,55,60,64];
const chord=i=>({id:'c'+i,startTimeMs:i*268,endTimeMs:(i+1)*268,startTick:i*480,stringCount:6,
  notes:pitches.map((midi,j)=>({id:i+'-'+j,midi,string:[6,4,3,2][j],fret:5}))});

function setup(mode,options={},events=[chord(0),chord(1),chord(2)]){
  const wait=mode!=='realtime';
  const {practice,midi}=presetChanges({mode:wait?'wait':'realtime',inputMode:'single-channel',
    midi:{activeInputId:'test'}},'Chords');
  const config={...practice,...midi,rangeStaves:[{tuning}],mode,windowMs:200,...options};
  const c=wait?new WaitController({acquire(){},release(){},hold(){},finish(){}}):null;
  if(c){c.configure(events,1440,false,false,config);c.start();}
  const s=c?.session??new RealtimeSession(events,config);
  if(!wait)s.started=true;
  function send(midi,at,on=true){
    const n={type:on?'note-on':'note-off',channel:1,velocity:on?90:0,midi,at};
    return wait?c.noteOn(n):on?s.noteOn(n,at):s.noteOff(n,undefined,at,1);
  }
  const off=(m,t)=>send(m,t,false);
  const strum=(at,notes=pitches)=>notes.forEach((m,i)=>send(m,at+i*6));
  const tick=t=>wait?c.advance(t):s.advance(t,1,t);
  return {s,c,send,off,strum,tick};
}

for(const mode of ['realtime','collect','together']){
  test(mode+' recognizes only corroborated Poly brushes in the chosen scope',()=>{
    for(const [scope,wrong] of [['all',0],['internal',1],['off',2]]){
      const {s,send,strum,tick}=setup(mode,{extraStringTolerance:scope});
      send(49,0);send(68,6);strum(10);tick(100);
      assert.equal(s.stats().correct,4);
      assert.equal(s.stats().wrong,wrong);
      assert.equal(s.liveWrong.size,wrong);
      assert.equal(s.feedbackHistory()[0].polyExtraDecisions?.length??0,2-wrong);
      assert.equal(s.pendingErrors.size,0);
    }
  });

  test(mode+' recognizes a trailing upper string without spending another beat',()=>{
    const {s,send,strum,tick}=setup(mode,{ignoreBriefErrors:false});
    strum(0);send(69,25);tick(245);
    assert.equal(s.stats().wrong,0);
    assert.equal(s.stats().correct,4);
    assert.equal(s.feedbackHistory()[0].polyExtraDecisions[0].estimatedString,1);
    assert.equal(s.records[1].burst,null);
  });

  test(mode+' requires an actual brief release for one missing pitch, and never fills it',()=>{
    for(const [length,wrong] of [[49,0],[50,0],[80,0],[81,1]]){
      const {s,send,off,strum,tick}=setup(mode);
      send(49,0);strum(5,pitches.slice(1));tick(48);off(49,length);tick(120);
      assert.equal(s.stats().wrong,wrong);
      assert.equal(s.stats().correct,3);
      assert.ok(!s.records[0].slots[0].hit);
    }
  });

  test(mode+' keeps ambiguous or unsupported evidence and genuine mistakes chargeable',()=>{
    for(const options of [{groupChordStrums:false},{rangeStaves:[]},{rangeStaves:[{tuning:[64,58,...tuning.slice(2)]}]}]){
      const {s,send,strum,tick}=setup(mode,options);
      send(68,0);strum(10);tick(130);assert.equal(s.stats().wrong,1);
    }
    for(const pitch of [44,46,54,56,59,61,63,65,72]){
      const {s,send,strum,tick}=setup(mode);
      send(pitch,0);strum(10);tick(130);assert.equal(s.stats().wrong,1);
    }
    for(const start of [55,61]){
      const {s,send,strum,tick}=setup(mode);
      send(49,0);strum(start);tick(140);assert.equal(s.stats().wrong,1,'needs two fresh notes within 60 ms');
    }
  });

  test(mode+' keeps the penalty for another pitch and credits verified ringing notes independently',()=>{
    const {s,strum,off,send,tick}=setup(mode,{extraStringTolerance:'off'});
    strum(0);off(45,245);send(45,268);send(72,280);tick(330);tick(480);
    assert.equal(s.stats().wrong,1);
    assert.equal(s.stats().supportedHeld,3);
    assert.equal(s.stats().correct,8);
  });

  test(mode+' checks tuning, voicing and one estimate per unused string',()=>{
    const five=chord(0);
    five.notes.push({id:'fifth',midi:50,string:5,fret:5});
    const h=setup(mode,{},[five,chord(1)]);
    h.send(68,0);h.send(69,6);h.strum(12,[...pitches,50]);h.tick(100);
    assert.equal(h.s.stats().wrong,1);
    assert.equal(h.s.stats().correct,5);
    assert.equal(h.s.feedbackHistory()[0].polyExtraDecisions.length,1);
    for(const change of [{mixedTracks:true},{stringCount:7},{mutedStrings:[1]},
      {notes:chord(0).notes.slice(0,3)},{notes:chord(0).notes.map(n=>({...n,fret:undefined}))}]){
      const e={...chord(0),...change};
      const {send,strum,tick,s}=setup(mode,{},[e,chord(1)]);
      send(68,0);strum(10,e.notes.map(n=>n.midi));tick(100);
      assert.equal(s.stats().wrong,1);
    }
    const ambiguous=setup(mode,{rangeStaves:[{tuning:[64,59,55,50,64,40]}]});
    ambiguous.send(68,0);ambiguous.strum(10);ambiguous.tick(100);
    assert.equal(ambiguous.s.stats().wrong,1);
  });

  test(mode+' keeps deliberate substitutions and never borrows across a mute',()=>{
    for(const ms of [65,120])for(const pitch of pitches)for(const offset of [-2,-1,1,2]){
      const {send,off,strum,tick,s}=setup(mode);
      send(pitch+offset,0);strum(10,pitches.filter(m=>m!==pitch));off(pitch+offset,ms);tick(150);
      assert.equal(s.stats().wrong,1);
      assert.equal(s.stats().correct,3);
    }
    const {s,send,strum,off,tick}=setup(mode,{},[chord(0),{...chord(1),isPercussive:true},chord(2)]);
    strum(0);send(49,268);off(49,320);off(45,500);send(45,536);tick(605);tick(725);
    assert.equal(s.records[2].slots.filter(z=>z.hit).length,1);
    tick(740);
    assert.ok(!s.records[2].slots.some(z=>z.hit && z.evidence==='held'));
  });

  test(mode+' does not borrow a neighboring wrong fret, a released pitch, or a late tail',()=>{
    for(const issue of ['neighbor','release','tail','no ringing','ungrouped']){
      const {s,strum,off,send,tick}=setup(mode,{heldNoteTolerance:issue==='no ringing'?'off':'four',
        groupChordStrums:issue!=='ungrouped'});
      const start=issue==='tail' && mode==='realtime'?130:0;
      strum(start);
      const t=issue==='tail'?start+90:268;
      off(45,t-5);if(issue==='release')off(55,t-4);
      send(45,t);if(issue==='neighbor'||issue==='ungrouped')send(54,t+5);
      tick(t+65);tick(t+205);
      const r=s.records[1];
      assert.ok(!r.slots.every(z=>z.hit),issue);
      if(issue==='neighbor'||issue==='release')assert.ok(!r.slots[1].hit);
      if(issue==='tail')assert.equal(s.stats().supportedHeld??0,0);
    }
  });
}

test('Wait lets a required next pitch through even when it fits the previous chord as a brush',()=>{
  const next={...chord(1),notes:[{id:'next',midi:69,string:1,fret:5}]};
  const {s,send,strum}=setup('collect',{},[chord(0),next,chord(2)]);
  strum(0);send(69,28);
  assert.equal(s.stats().correct,5);
  assert.equal(s.feedbackHistory()[0].polyExtraDecisions,undefined);
});
