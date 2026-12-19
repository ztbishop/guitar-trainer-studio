import test from 'node:test';
import assert from 'node:assert/strict';
import {WaitController} from '../js/wait-controller.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {bendReading} from '../js/bend-feedback.js';

const bend=(bendPath=[64,66])=>({midi:64,bendPath,bendRange:{min:Math.min(64,...bendPath),max:Math.max(64,...bendPath)}});
const target=(i,...notes)=>({id:'target'+i,startTick:i*1920,endTick:(i+1)*1920,
  startTimeMs:i*1000,endTimeMs:(i+1)*1000,targetEndTimeMs:(i+1)*1000,stringCount:6,staffIndex:0,
  notes:notes.map((n,j)=>({id:'n'+i+':'+j,string:j+2,fret:5,startTimeMs:i*1000,endTimeMs:(i+1)*1000,...n}))});
function harness(mode,hex,bendAccuracy,events=[target(0,bend()),target(1,{midi:66})],options={}){
  const channel=hex?2:1,settings={mode,bendAccuracy,hex,...options};
  let now=0,session,wait;
  if(mode==='realtime'){
    session=new RealtimeSession(events,settings);
    session.started=true;session.anchorPosition(0,0);
  }else{
    wait=new WaitController({acquire(){},hold(){},finish(){},release(){},pause(){}},()=>{},()=>now);
    wait.configure(events,events.at(-1).endTick,hex,false,settings);
    wait.start();session=wait.session;
  }
  function send(type,at,data){
    now=at;
    const input={type,channel,at,stringHint:hex?2:null,...data};
    if(wait)return wait.noteOn(input);
    if(type==='note-off')return session.noteOff(input);
    if(type==='pitch-bend')return session.pitchBend(input);
    return session.noteOn(input,session.scoreTime(at),session.anchor.speed);
  }
  return {session,wait,record:session.records[0],gauge:()=>session.bends.feedback,
    pick:(midi=64,at=0,data={})=>send('note-on',at,{midi,velocity:90,...data}),
    off:(at,midi=64)=>send('note-off',at,{midi}),
    move:(semitones,at,data={})=>send('pitch-bend',at,{bendValue:Math.round(semitones*8192/12),...data})};
}

for(const mode of ['collect','together','realtime']){
  test(mode+' Poly accepts short overlaps throughout a written bend and release without consuming another note',()=>{
    for(const [accuracy,pitchBendRange] of [['forgiving',12],['forgiving',0],['accurate',0],['moderate',0],['written',0]]){
      const h=harness(mode,false,accuracy,[target(0,bend([64,66,64])),target(1,{midi:65})],{pitchBendRange});
      h.pick();
      let previous=64;
      for(const [midi,at] of [[65,205],[66,450],[65,720],[64,955]]){
        assert.equal(h.pick(midi,at,{channelNoteCount:2}).type,'pending-poly-overlap');
        assert.equal(h.session.stats().wrong,0);
        h.off(at+15,previous);
        assert.equal(h.session.lastFeedback.type,'ignored-bend-continuation');
        previous=midi;
      }
      assert.equal(h.session.stats().correct,1);
      assert.equal(h.session.stats().wrong,0);
      h.off(975,64);
      assert.equal(h.pick(65,1100).type,'correct');
    }
  });
  test(mode+' Poly keeps sustained notes, outside pitches, chords and strict bend requirements independent',()=>{
    const run=(events,accuracy='forgiving')=>harness(mode,false,accuracy,events,{pitchSettlingMs:0});
    const long=run();
    long.pick();long.pick(65,500,{channelNoteCount:2});long.off(516);
    assert.equal(long.session.stats().wrong,1);
    const out=run();out.pick();
    assert.equal(out.pick(67,550,{channelNoteCount:2}).type,'wrong');
    const chord=run([target(0,bend(),{midi:66})]);
    chord.pick();
    assert.equal(chord.pick(66,20,{channelNoteCount:2}).type,'correct');
    assert.equal(chord.session.stats().correct,2);
    const strict=run(undefined,'accurate');
    assert.equal(strict.pick().type,'bend-start');
    assert.equal(strict.pick(66,200,{channelNoteCount:2}).type,'pending-poly-overlap');
    strict.off(210);
    assert.equal(strict.session.stats().correct,0);
    assert.equal(strict.record.bendResult,'pending');
  });
}

for(const mode of ['collect','together','realtime'])for(const hex of [false,true]){
  const name=mode+(hex?' Hex':' Poly');
  const practice=(level,path,options)=>harness(mode,hex,level,path?[target(0,bend(path))]:undefined,options);
  test(name+' Ignore bends keeps re-keyed passing frets with the original bend through the release',()=>{
    for(const accuracy of ['forgiving','moderate','accurate','written']){
      const h=harness(mode,hex,accuracy,[target(0,bend([64,66,64])),target(1,{midi:65})],
        {pitchBendRange:0,ignoreBriefErrors:false,filterHexSpikes:false,filterHexSemitones:false});
      assert.equal(h.pick(64).type,'correct');
      let last=64;
      for(const [pitch,at] of [[65,200],[66,425],[65,600],[64,740]]){
        if(!hex)h.off(at-5,last);
        assert.equal(h.pick(pitch,at).type,'ignored-bend-continuation');
        assert.equal(h.session.stats().correct,1);
        assert.equal(h.session.stats().wrong,0);
        last=pitch;
      }
      h.off(770,64);
      assert.equal(h.pick(65,1000).type,'correct');
      assert.equal(h.session.stats().correct,2);
    }
  });
  test(name+' keeps immediate range credit and tracks a held note after the gate',()=>{
    for(const midi of [64,65,66]){
      const h=harness(mode,hex,'forgiving',[
        {...target(0,bend()),measureNumber:3,playbackMeasureIndex:7},
        {...target(1,{midi:66}),measureNumber:4,playbackMeasureIndex:8}]);
      assert.equal(h.pick(midi).type,'correct');
      if(h.wait)assert.equal(h.wait.index,1);
      assert.equal(h.move(66-midi,210),null);
      assert.equal(h.gauge().status,'reached');
      assert.equal(h.gauge().measureNumber,3);
      assert.equal(h.gauge().originalVisit,8);
      assert.equal(h.gauge().held,true);
      h.off(230,midi);
      assert.equal(h.gauge().held,false);
      assert.equal(h.session.stats().correct,1);
    }
    assert.equal(practice('written').pick(66).type,'wrong');
    assert.equal(practice('written').pick().type,'correct');
  });
  test(name+' requires ordered movement, then credits just the original pick',()=>{
    const h=practice('accurate');
    assert.equal(h.pick().type,'bend-start');
    assert.equal(h.session.stats().correct,0);
    assert.equal(h.move(2,10,{channel:4}),null);
    assert.equal(h.move(1.74,400),null);
    assert.equal(h.record.bendResult,'pending');
    assert.equal(h.move(2.28,450),null);
    const reached=h.move(1.76,650);
    assert.equal(reached.type,'bend-complete');assert.equal(reached.freshAttack,false);
    assert.equal(h.record.bendResult,'reached');
    assert.equal(h.record.slots[0].hitAt,0);
    assert.equal(h.move(2,710),null);
    assert.equal(h.session.stats().correct,1);
    if(h.wait)assert.equal(h.wait.index,1);
    h.off(720);
    assert.equal(h.pick(66,730).type,'ignored-bend-continuation');
    assert.equal(h.session.stats().correct,1);
  });
  test(name+' Moderate needs halfway in the written direction and a separate return',()=>{
    for(const sign of [1,-1]){
      const h=practice('moderate',[64,64+2*sign,64]);
      h.pick();h.move(-2*sign,10);h.move(0,30);
      assert.equal(h.gauge().step,1);
      h.move(.96*sign,40);assert.equal(h.gauge().step,1);
      h.move(sign,100);assert.equal(h.gauge().step,2);
      assert.equal(h.move(sign,130),null);
      h.move(2*sign,150);assert.equal(h.move(1.2*sign,200),null);
      assert.equal(h.move(sign,250).type,'bend-complete');
    }
  });
  test(name+' pre-bends, releases, fine bends and wrong starts',()=>{
    const release=practice('accurate',[66,64]);
    release.pick(66);assert.equal(release.move(-2,660).type,'bend-complete');
    const held=practice('accurate',[66]);
    held.pick();assert.equal(held.move(2,20).type,'bend-complete');
    const down=practice('accurate',[66,64]);
    down.pick();down.move(2,40);
    assert.equal(down.move(0,750).type,'bend-complete');
    const fine=practice('accurate',[64,64.5]);
    fine.pick();assert.equal(fine.move(.3,140),null);
    assert.equal(fine.move(.4,150).type,'bend-complete');
    const wrong=practice('accurate');
    wrong.pick(66);wrong.move(-2,110);wrong.move(0,200);
    assert.equal(wrong.session.stats().correct,0);
    assert.equal(wrong.gauge().status,'restart');
  });
  test(name+' early release, stale wheel data and reset cannot give credit',()=>{
    const h=practice('accurate');
    h.pick();h.move(1,40);h.off(50);
    assert.equal(h.gauge().status,'incomplete');
    assert.equal(h.move(2,60),null);assert.equal(h.record.bendResult,'incomplete');
    h.pick(64,100);assert.equal(h.move(2,230).type,'bend-complete');
    const reset=practice('accurate');reset.pick();
    if(reset.wait)reset.wait.stop();else reset.session.setRunning(false,40);
    assert.equal(reset.move(2,50),null);
    assert.equal((reset.wait?.session??reset.session).bends.feedback,null);
  });
  test(name+' disabled tracking, unavailable paths and ambiguous notes use range credit',()=>{
    for(const [event,settings,input] of [
      [target(0,bend()),{pitchBendRange:0}],
      [target(0,{...bend(),bendPath:undefined})],
      [target(0,bend([64,68])),{pitchBendRange:2}],
      [target(0,bend(),{midi:57})],
      [target(0,bend(),bend([66,64]))],
      [target(0,bend()),{}, {channelNoteCount:2}],
    ]){
      const h=harness(mode,hex,'accurate',[event],settings);
      assert.equal(h.pick(65,0,input).type,'correct');
      assert.equal(h.record.bendResult,'range');
      assert.equal(h.gauge().status,'range');
      assert.equal(h.move(1,100),null);
      assert.equal(h.session.stats().correct,1);
    }
  });
}

for(const mode of ['collect','realtime']){
  test(mode+' Hex requires fresh pre-bend evidence after an earlier onset correction',()=>{
    const h=harness(mode,true,'accurate',[target(0,{midi:66}),target(1,bend([66]))]);
    h.pick();h.move(2,20);h.off(150);
    assert.equal(h.session.stats().correct,1);
    assert.equal(h.pick(64,1000).type,'bend-start');
    assert.equal(h.session.stats().correct,1);
    assert.equal(h.move(2,1020).type,'bend-complete');
  });
  test(mode+' Hex clears the correction offset after bending from a corrected attack',()=>{
    const h=harness(mode,true,'accurate',[target(0,bend()),target(1,{midi:63})]);
    h.pick(63);assert.equal(h.move(1,20).type,'bend-start');
    assert.equal(h.move(3,200).type,'bend-complete');
    h.off(300,63);
    assert.equal(h.pick(63,1000).type,'correct');
    assert.equal(h.session.stats().wrong,0);
  });
  test(mode+' a second voice cancels pending Poly movement on its channel',()=>{
    const h=harness(mode,false,'accurate');
    h.pick();h.move(1,50);h.pick(57,100);
    assert.equal(h.move(2,160),null);
    assert.equal(h.record.bendResult,'incomplete');
    assert.equal(h.session.stats().correct,0);
  });
}
test('Realtime follows the tie past the next onset, honoring latency and playback speed',()=>{
  for(const speed of [.5,1,1.5]){
    const h=harness('realtime',true,'accurate',[target(0,{...bend(),endTimeMs:2000}),target(1,{midi:57})],{latencyMs:30});
    h.session.anchorPosition(0,0,speed);
    h.pick(64,50);
    h.session.advance(1000,speed);
    assert.equal(h.record.finalized,false);
    assert.equal(h.pick(57,1000/speed+30,{channel:3}).type,'correct');
    assert.equal(h.move(2,1995/speed+30).deltaMs,20);
    assert.equal(h.session.stats().correct,2);
    assert.equal(h.record.finalized,true);
  }
});
test('Realtime closes an incomplete bend at its end, Wait allows slow bends',()=>{
  const timed=harness('realtime',true,'accurate');
  timed.pick();timed.session.advance(400);timed.session.advance(1000);
  assert.equal(timed.move(2,1001),null);
  assert.equal(timed.record.slots[0].missed,true);
  assert.equal(timed.record.bendResult,'incomplete');
  const wait=harness('together',true,'accurate');
  wait.pick();assert.equal(wait.move(2,6000).type,'bend-complete');
});
test('live gauge shows direction, cents and the next written destination',()=>{
  const h=harness('collect',false,'accurate',[target(0,bend([64,66,64]))]);
  h.pick();h.move(1,150);
  const up=bendReading(h.gauge());
  assert.match(up.instruction,/Raise by 100/);assert.ok(up.position<up.goal);
  h.move(2,320);
  const down=bendReading(h.gauge());
  assert.match(down.instruction,/Lower by 200/);assert.ok(down.position>down.goal);
  h.move(0,710);
  assert.match(bendReading(h.gauge()).instruction,/Target reached/);
  assert.match(bendReading({status:'range'}).instruction,/unverified/);
});
