import test from 'node:test';
import assert from 'node:assert/strict';
import {WaitController} from '../js/wait-controller.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {pitchGaugePreview} from '../js/pitch-gauge-preview.js';
import {createLivePitchGauge} from '../js/pitch-gauge-live.js';
import {bendReading,slideReading} from '../js/bend-feedback.js';

const event=(i,midi,extra={})=>({id:'e'+i,measureNumber:3+i,playbackMeasureIndex:7+i,
  startTick:i*960,endTick:(i+1)*960,startTimeMs:i*1000,endTimeMs:(i+1)*1000,
  targetEndTimeMs:(i+1)*1000,stringCount:6,staffIndex:0,
  notes:[{id:'n'+i,midi,string:2,fret:midi-59,startTimeMs:i*1000,endTimeMs:(i+1)*1000,...extra}]});
const slide=(from,to)=>[event(0,from),event(1,to,{legatoFrom:{kind:'slide',noteId:'n0'}}),event(2,60)];
const bend=(...bendPath)=>[event(0,64,{bendPath,bendRange:{min:64,max:66}}),event(1,66)];

// Mirror the router's active-key map and the UI's snapshot before grading.
// A second run without the display checks that it changed no session result.
function player(mode,hex,events,{range=0,slideGuitar='standard',bendAccuracy='forgiving',display=true}={}){
  const settings={mode,hex,bendAccuracy,slideGuitar,pitchBendRange:range};
  const channel=hex?2:1,gauge=display?createLivePitchGauge():null;
  const activeNotes=new Map(),state={mode:mode==='realtime'?mode:'wait',expectedEvents:events,
    playerReady:true,isPlaying:mode==='realtime',tickPosition:0,slideGuitar,bendAccuracy,
    midi:{activeNotes,pitchBendRange:range},showBendFeedback:true};
  let wait,session,now=0;
  if(mode==='realtime'){
    session=new RealtimeSession(events,settings);
    session.started=true;session.anchorPosition(0,0);
  }else{
    wait=new WaitController({acquire(){},hold(){},finish(){},release(){},pause(){}},
      view=>{state.waitTrainer=view;},()=>now);
    wait.configure(events,events.at(-1).endTick,hex,false,settings);
    wait.start();session=wait.session;
  }
  const preview=()=>pitchGaugePreview(state,wait?.session.events);
  const read=()=>gauge?.read(state,preview(),session.slides,session.bends.feedback);
  function send(type,at,data){
    now=at;
    const input={type,at,channel,inputMode:hex?'hex-6ch':'single-channel',stringHint:hex?2:null,...data};
    const key=input.channel+':'+input.midi;
    if(type==='note-on'){
      if(hex)activeNotes.clear();
      activeNotes.set(key,input);
      if(!hex)input.channelNoteCount=activeNotes.size;
    }else if(type==='note-off')activeNotes.delete(key);
    const target=gauge && type==='note-on'?preview():null;
    const result=wait?wait.noteOn(input):type==='note-on'?session.noteOn(input,at,1):
      type==='note-off'?session.noteOff(input):session.pitchBend(input);
    gauge?.observe(state,input,target,result,session.slides);
    return read();
  }
  return {state,session,read,report:()=>[session.stats(),session.feedbackHistory()],
    tick(at){now=at;if(wait)wait.advance(at);else session.advance(at,1,at);},
    pick:(midi,at=0)=>send('note-on',at,{midi,velocity:92}),
    off:(midi,at)=>send('note-off',at,{midi}),
    wheel:(bendValue,at,c=channel)=>send('pitch-bend',at,{bendValue,channel:c})};
}

for(const mode of ['collect','together','realtime'])for(const hex of [true,false]){
  const label=mode+' '+(hex?'Hex':'Poly');
  test(label+' shows individual notes both ways with Ignore bends and keeps identical grades',()=>{
    for(const [from,to] of [[64,66],[66,64]])for(const [kind,options] of [
      ['slide',{}],['slide',{slideGuitar:'balanced'}],['bend',{}],['bend',{bendAccuracy:'accurate'}]
    ]){
      function run(display){
        const score=kind==='slide'?slide(from,to):bend(from,to);
        const p=player(mode,hex,score,{display,...options});
        const first=p.pick(from),still=p.wheel(4096,140);
        if(!hex)p.off(from,260);
        const middle=p.pick(65,270);
        if(!hex)p.off(65,360);
        const last=p.pick(to,370);
        if(display){
          assert.deepEqual([first,still,middle,last].map(v=>v?.pitch),[from,from,65,to]);
          assert.equal(first,still,'ignored wheel does not restart the display');
          assert.equal(last,p.read(),'redraw reuses the reading');
          if(kind==='bend'){
            assert.equal(last.originalVisit,8);
            assert.equal(last.measureNumber,3);
            assert.match(bendReading(last).instruction,/Target note received/);
            assert.equal(bendReading(last).instruction.includes('Range credit'),!!options.bendAccuracy);
            assert.equal(p.session.stats().correct,1);
          }else{
            assert.equal(last.goal,to);
            assert.equal(slideReading(middle).position,50);
            assert.equal(last.inside,true);
            assert.equal(slideReading(last).instruction,'Target note received');
          }
        }
        p.off(to,410);
        return p.report();
      }
      assert.deepEqual(run(true),run(false));
    }
  });
  test(label+' resets the pitch on a replacement key and uses fresh wheel offsets only',()=>{
    for(const events of [bend(64,66),slide(64,66)]){
      const p=player(mode,hex,events,{range:12});
      assert.equal(p.pick(64).pitch,64);
      assert.equal(p.wheel(1024,120,8).pitch,64);
      assert.equal(p.wheel(256,140).pitch,64.375);
      if(!hex)p.off(64,200);
      assert.equal(p.pick(65,210).pitch,65);
      if(hex)p.off(64,220);
      assert.equal(p.wheel(256,340).pitch,65.375);
    }
  });
}

test('stepped bends turn around at the peak and stay separate from a new attack',()=>{
  const p=player('collect',false,bend(64,66,64));
  assert.equal(bendReading(p.pick(64)).route,'E4 → F♯4');
  p.off(64,80);
  assert.equal(bendReading(p.pick(66,90)).route,'F♯4 → E4');
  p.off(66,150);
  assert.match(bendReading(p.pick(65,160)).instruction,/Lower by 100/);
  p.state.showBendFeedback=false;
  assert.equal(p.read(),null);
  p.state.showBendFeedback=true;
  assert.equal(p.read().pitch,65);
  assert.equal(p.off(65,225),null);
  assert.equal(p.pick(66,500),null);
  assert.equal(p.session.stats().correct,2);
});

test('shared Poly keys, disabled gauges, stops and replaced scores cannot supply a stale dot',()=>{
  for(const events of [slide(64,66),bend(64,66)]){
    for(const reason of ['shared','hidden','stopped','replaced']){
      const p=player('realtime',false,events);
      assert.equal(p.pick(64).pitch,64);
      if(reason==='shared'){p.pick(65,120);p.tick(136);}
      if(reason==='hidden'){p.state.showBendFeedback=false;p.state.slideGaugeFretted='off';}
      if(reason==='stopped')p.state.isPlaying=false;
      if(reason==='replaced')p.state.expectedEvents=[...events];
      assert.equal(p.read(),null,reason);
    }
  }
});

for(const mode of ['collect','together','realtime']){
  test(mode+' Poly keeps a stable gauge through connected note overlaps and uses the replacement wheel only',()=>{
    for(const range of [0,12])for(const events of [slide(64,66),bend(64,66)]){
      const p=player(mode,false,events,{range});
      assert.equal(p.pick(64).pitch,64);
      assert.equal(p.pick(65,900).pitch,64,'keep the last unambiguous reading');
      assert.equal(p.wheel(1365,902).pitch,64);
      assert.equal(p.off(64,908).pitch,65);
      assert.equal(p.wheel(256,910).pitch,range?65.375:65);
      p.pick(66,995);
      assert.equal(p.off(65,1010).pitch,66);
      assert.equal(p.session.stats().wrong,0);
      assert.equal(p.session.stats().correct,events[0].notes[0].bendRange?1:2);
    }
  });
}

test('the last Wait bend follows a 15 ms overlap without grading after completion',()=>{
  const p=player('together',false,bend(64,66,64).slice(0,1));
  p.pick(64);
  const report=p.report();
  p.pick(65,200);
  assert.equal(p.off(64,215).pitch,65);
  p.pick(66,350);
  assert.equal(p.off(65,359).pitch,66);
  p.pick(65,500);
  assert.equal(bendReading(p.off(66,510)).route,'F♯4 → E4');
  assert.deepEqual(p.report(),report);
});

test('a bend on the final Wait gate can finish briefly without reopening the completed score',()=>{
  for(const hex of [true,false]){
    const p=player('collect',hex,bend(64,66).slice(0,1));
    assert.equal(p.pick(64).pitch,64);
    assert.equal(p.state.waitTrainer.phase,'complete');
    const score=p.report();
    if(!hex)p.off(64,230);
    assert.equal(p.pick(65,240).pitch,65);
    if(!hex)p.off(65,480);
    assert.equal(p.pick(66,500).pitch,66);
    p.off(66,550);
    assert.equal(p.pick(65,2000),null);
    assert.deepEqual(p.report(),score);
  }
});
