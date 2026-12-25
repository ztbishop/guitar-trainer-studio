import test from 'node:test';
import assert from 'node:assert/strict';
import {RealtimeSession} from '../js/realtime-session.js';

function setup(options={},change=()=>{}){
  const events=[0,1,2].map(i=>({
    id:'c'+i,startTimeMs:i*268,endTimeMs:(i+1)*268,stringCount:6,
    notes:[45,55,60,64].map((midi,j)=>({id:i+'-'+j,midi,string:[6,4,3,2][j]}))
  }));
  events.forEach(change);
  const s=new RealtimeSession(events,{hex:true,groupChordStrums:true,filterHexSpikes:true,
    heldNoteTolerance:'three',...options});
  s.started=true;
  const on=(string,midi,at,velocity=90)=>s.noteOn({at,channel:s.hex?string:1,
    stringHint:s.hex?string:null,midi,velocity,type:'note-on'},at);
  const off=(string,midi,at)=>s.noteOff({at,channel:s.hex?string:1,
    stringHint:s.hex?string:null,midi,velocity:0,type:'note-off'});
  const advance=t=>s.advance(t,1,t);
  const full=()=>{on(6,45,0);on(4,55,10);on(3,60,20);on(2,64,30);off(6,45,244);};
  const hits=()=>s.records.map(r=>r.slots.filter(x=>x.hit).length);
  return {s,on,off,advance,full,hits};
}

test('a verified bass onset leaves higher pitches to real attacks or ordinary ringing evidence',()=>{
  const {s,on,off,full,hits,advance}=setup();
  full();
  on(6,55,268);on(6,45,306);
  assert.deepEqual(hits(),[4,2,0]);
  assert.equal(off(6,55,309),true);
  assert.deepEqual(hits(),[4,1,0]);
  advance(328);
  assert.deepEqual(hits(),[4,4,0]);
  const r=s.feedbackHistory()[1];
  assert.deepEqual(r.supportedHeldNotes.map(k=>[k.channel,k.midi]),[[4,55],[3,60],[2,64]]);
  assert.equal(r.trackingSpikes[0].reason,'overlapping-bass-onset');
  assert.equal(on(4,55,330).replacedHeld,true);
  assert.equal(s.stats().wrong,0);
});

test('a transient never stands in for an absent pitch or bypasses the selected held limit',()=>{
  for(const [heldNoteTolerance,count] of [['off',1],['two',1],['three',4]]){
    const {s,on,off,full,hits,advance}=setup({heldNoteTolerance});
    full();on(6,64,268);on(6,45,294);off(6,64,298);advance(360);
    assert.equal(hits()[1],count);
    assert.equal(s.records[1].slots[0].channel,6);
  }
  const {s,on,off,full,hits,advance}=setup();
  full();off(4,55,248);
  on(6,55,268);on(6,45,299);off(6,55,302);advance(328);advance(536);
  assert.deepEqual(hits(),[4,3,0]);
  assert.equal(s.records[1].slots[1].missed,true);
});

test('a second settlement cannot exceed the ringing allowance',()=>{
  const {s,on,off,full,advance}=setup({heldNoteTolerance:'two'});
  full();on(6,64,268);advance(328);
  assert.equal(s.stats().supportedHeld,2);
  on(6,45,330);off(6,64,334);advance(390);
  assert.equal(s.stats().supportedHeld,2);
  assert.equal(s.records[1].slots[3].hit,null);
});

test('an overlapping duplicate stays on the current beat in either arrival order',()=>{
  for(const order of ['upper first','bass first','split','upper after bass']){
    const {s,on,off,hits}=setup();
    if(order==='upper first'){
      on(2,64,112);on(3,60,125);on(4,55,136);on(6,55,152);
    }else if(order==='split'){
      on(2,64,112);on(3,60,125);on(6,55,153);on(4,55,155);off(6,55,159);on(6,55,162);
    }else{
      on(6,55,140);
      if(order==='bass first')on(4,55,155);
      on(3,60,162);on(2,64,168);
    }
    on(6,45,176);
    if(order==='upper after bass')on(4,55,178);
    off(6,55,180);
    assert.deepEqual(hits(),[4,0,0],order);
    assert.equal(s.stats().wrong,0);
    assert.equal(s.records[0].slots[1].channel,4);
    assert.equal(s.records[0].slots[1].hitAt,order==='upper first'?136:order==='upper after bass'?178:155);
    assert.equal(s.records[0].slots[0].hitAt,176);
    assert.equal(on(6,45,360).eventId,'c1');
    assert.deepEqual(hits(),[4,1,0]);
  }
});

test('the real upper attack survives an early release without becoming a ringing note',()=>{
  for(const ignoreBriefErrors of [false,true]){
    const {s,on,off,hits}=setup({ignoreBriefErrors,minErrorMs:100});
    on(6,55,45);on(4,55,50);on(3,60,55);on(2,64,61);
    off(4,55,85);on(6,45,93);off(6,55,96);
    assert.deepEqual(hits(),[4,0,0]);
    assert.equal(s.records[0].slots[1].hitAt,50);
    assert.equal(s.records[0].slots[1].channel,4);
    assert.equal(s.held.has('4:55'),false);
    assert.equal(s.stats().wrong,0);
  }
});

test('only the confirmed duplicate can lose its penalty',()=>{
  for(const ignoreBriefErrors of [false,true]){
    const {s,on,off,advance}=setup({ignoreBriefErrors,minErrorMs:100});
    on(4,55,10);on(3,61,14);on(2,64,17);on(6,55,29);on(6,45,48);off(6,55,51);
    advance(268);
    assert.deepEqual(s.wrongNotes.map(n=>n.midi),[61]);
    assert.equal(s.records[0].slots[2].missed,true);
    assert.equal(s.records[0].slots[1].hitAt,10);
  }
});

test('unconfirmed, slow, ambiguous and disabled cases keep ordinary pitch grading',()=>{
  for(const issue of ['no release','released first','late release','long','weak','changed','bend',
    'paused','closed','group off','filter off','Poly','unison','mixed','ornament','unmapped','small']){
    const {s,on,off,advance}=setup({hex:issue!=='Poly',filterHexSpikes:issue!=='filter off',
      groupChordStrums:issue!=='group off'},e=>{
      if(issue==='unison')e.notes.push({...e.notes[1],string:5});
      if(issue==='mixed')e.mixedTracks=true;
      if(issue==='ornament')e.notes[3].hasVibrato=true;
      if(issue==='unmapped')delete e.notes[3].string;
      if(issue==='small')e.notes.pop();
    });
    on(6,55,2);
    if(issue==='released first')off(6,55,20);
    if(issue==='changed')on(6,49,21);
    if(issue==='bend')s.pitchBend({at:20,channel:6,bendValue:1024},20,null,true,20);
    if(issue==='paused')s.pauseEvidence();
    const bassAt=issue==='long'?71:32;
    on(6,45,bassAt,issue==='weak'?39:90);
    if(issue==='closed')advance(268);
    if(!['no release','released first'].includes(issue))off(6,55,bassAt+(issue==='late release'?11:4));
    assert.equal(s.records[0].trackingSpikes,undefined,issue);
    assert.ok(s.records[0].slots.find(n=>n.midi===55).hit,issue);
  }
});
