import test from 'node:test';
import assert from 'node:assert/strict';
import {WaitController} from '../js/wait-controller.js';
import {onRakeDecision} from '../js/wait-rake-recovery.js';
import {tolerancePresets} from '../js/tolerance-presets.js';

function setup(hex,{count=4,period=250,width=45,mode='collect',enabled=true,edit=()=>{}}={}){
  const pitches=[45,55,60,64,48,69].slice(0,count);
  const notes=pitches.map((midi,j)=>({midi,string:[6,4,3,2,5,1][j],fret:5}));
  const events=[0,1,2,3,4].map(i=>({id:String(i),startTick:i*480,endTick:(i+1)*480,
    startTimeMs:i*268,stringCount:6,isPercussive:i===2,notes:notes.map((n,j)=>({...n,id:i+'-'+j}))}));
  edit(events);
  let view,now=0;
  const c=new WaitController({acquire(){},hold(){},release(){},pause(){},finish(){}},v=>view=v,()=>now);
  c.configure(events,2400,hex,false,{...tolerancePresets.Chords,mode,windowMs:200,recoverMissedRake:enabled});
  c.start();
  function play(at,j,type='note-on',options={}){
    const {midi,string}=notes[j];
    now=at;
    return c.noteOn({at,midi,channel:hex?string:1,stringHint:hex?string:null,type,velocity:90,...options});
  }
  function strum(at,limit=count,offset=0){
    for(let j=0;j<limit;j++)play(at+j*6,j,'note-on',{midi:pitches[j]+offset});
  }
  strum(0);
  for(let j=0;j<count;j++)play(period-30+j*3,j,'note-off');
  strum(period);
  for(let j=0;j<count;j++)play(2*period+width*j/(count-1),j,'note-off');
  assert.equal(c.index,2);
  return {c,play,strum,view:()=>view};
}

for(const hex of [false,true]){
  const input=hex?'Hex':'Poly';
  test(input+' counts one missed X and grades every fresh pitch once in either Wait chord mode',()=>{
    for(const count of [4,5,6])for(const mode of ['collect','together']){
      const {c,play,view}=setup(hex,{count,mode});
      const resolved=[];
      for(let j=0;j<count;j++)onRakeDecision(play(750+j*7,j),r=>resolved.push(r));
      c.advance(849);
      assert.equal(c.index,2);
      c.advance(850);
      assert.equal(c.index,4);
      assert.equal(resolved.length,count);
      assert(resolved.every(r=>r.eventId==='3' && r.type==='correct'));
      const {results,summary,history,noteStates}=view();
      assert.equal(results.correct,3*count);
      assert.equal(results.missed,1);
      assert.equal(results.wrong,0);
      assert.equal(results.pending,count);
      assert.equal(history[2].outcome,'missed-rake');
      assert.equal(history[2].allHit,false);
      assert.match(summary,/Missed X 1/);
      assert.doesNotMatch(summary,/Partial chords/);
      for(let j=0;j<count;j++){
        assert.equal(noteStates['2-'+j],'missed');
        assert.equal(noteStates['3-'+j],'correct');
        assert.equal(c.session.records[3].slots[j].hitAt,750+j*7);
      }
    }
  });
  test(input+' release alone never advances, ordinary X remains immediate',()=>{
    const {c,play}=setup(hex);
    c.advance(600);
    assert.equal(c.index,2);
    assert.equal(play(601,1).type,'correct');
    assert.equal(c.index,3);
    assert.equal(c.session.stats().missed,0);
    const silent=setup(hex);
    silent.c.advance(5000);
    assert.equal(silent.c.index,2);
    assert.equal(silent.c.session.stats().missed,0);
  });
  test(input+' falls back to a real X for ambiguous attacks, slow stops, edited scores and interruptions',()=>{
    const cases=[
      {enabled:false},{count:3},{width:66},{edit:e=>e[3].notes[0].midi++},
      {edit:e=>e[3].practiceBreakBefore=true},{edit:e=>e[2].mixedTracks=true},
      {edit:e=>e[3].startTick++},{edit:e=>e[2].notes.splice(1)},
      {edit:e=>e[1].notes[0].hasVibrato=true},{edit:e=>e[1].endTick--},
      {at:625},{at:1100},{limit:1},{limit:3},{offset:-1},{short:true},{pause:true},{doubleOff:true},
    ];
    for(const args of cases){
      const {c,strum,play}=setup(hex,args);
      if(args.doubleOff){
        play(750,0);play(754,1,'note-off');
        for(let j=1;j<4;j++)play(755+j*6,j);
      }else strum(args.at??750,args.limit,args.offset);
      if(args.short)for(let j=0;j<4;j++)play(835+j,j,'note-off');
      if(args.pause)c.toggle();
      c.advance(1300);
      assert.equal(c.index,3,JSON.stringify(args));
      assert.equal(c.session.stats().missed,0);
      assert(c.session.records[2].slots[0].hit);
    }
  });
  test(input+' ignores stale decisions after a reset and bounds expressive traffic',()=>{
    for(const action of ['restart','reset','stop','flood']){
      const {c,strum}=setup(hex);
      strum(750);
      if(action==='restart')c.restartAt(0);
      if(action==='reset')c.newAttemptHere();
      if(action==='stop')c.stop();
      if(action==='flood')for(let i=0;i<200;i++)c.noteOn({type:'pitch-bend',channel:1,bendValue:0,at:780});
      c.advance(900);
      assert.equal(c.session.stats().missed,0);
      assert.equal(c.index,{restart:0,reset:2,stop:-1,flood:3}[action]);
    }
  });
}
