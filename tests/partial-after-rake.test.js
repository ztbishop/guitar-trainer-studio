import test from 'node:test';
import assert from 'node:assert/strict';
import {WaitSession} from '../js/wait-session.js';
import {WaitController} from '../js/wait-controller.js';
import {readPracticePreferences,savePracticePreferences} from '../js/practice-preferences.js';

const pitches=[45,55,60,64,69,72];
const chord=count=>({id:'chord',stringCount:6,notes:pitches.slice(0,count).map((midi,i)=>({id:String(i),string:6-i,midi}))});
const rake={...chord(4),id:'rake',isPercussive:true};
const note=(midi,channel,at)=>({type:'note-on',midi,channel,stringHint:channel,at});
test('a delayed Wait check settles one post-rake chord and preserves the next stroke',()=>{
  for(const chordMode of ['collect','together'])for(const delivery of ['timer','next attack','wrong before deadline','fourth at deadline']){
    const events=[rake,chord(4),{...rake,id:'next rake'}].map((event,i)=>({...event,startTick:i*480}));
    const c=new WaitController({acquire(){},release(){},hold(){},finish(){}});
    c.configure(events,1440,true,false,{partialAfterRake:true,mode:chordMode,heldNoteTolerance:'two',extraStringTolerance:'all'});
    c.start();c.noteOn(note(46,6,0));
    for(let i=0;i<3;i++)c.noteOn(note(pitches[i],6-i,300+i*10));
    if(delivery==='wrong before deadline')c.noteOn(note(63,3,499));
    if(delivery==='fourth at deadline')c.noteOn(note(64,3,500));
    if(delivery==='next attack')assert.equal(c.noteOn(note(49,5,635)).eventId,'next rake');
    c.advance(850);c.advance(900);
    const history=c.session.feedbackHistory();
    if(delivery==='wrong before deadline'){
      assert.equal(c.index,1);assert.equal(history[1].completed,false);continue;
    }
    assert.equal(history[1].completed,true);
    assert.equal(history[1].allHit,delivery==='fourth at deadline');
    assert.equal(history[2].completed,delivery==='next attack');
  }
});
for(const hex of [false,true])for(const chordMode of ['collect','together']){
  test(`larger post-X voicings forgive exactly one missing pitch in ${hex?'Hex':'Poly'} ${chordMode}`,()=>{
    for(const count of [5,6])for(const missing of [0,1,2]){
      const s=new WaitSession([rake,chord(count)],{hex,chordMode,partialAfterRake:true});
      s.noteOn(0,note(40,6,0));
      for(let i=0;i<count-missing;i++)s.noteOn(1,note(pitches[i],hex?6-i:1,300+5*i));
      const result=s.settle(1,500);
      assert.equal(result?.confirmed,missing===1?count-1:undefined);
      assert.equal(s.stats().missed,missing===1?1:0);
      assert.equal(s.feedbackHistory()[1].completed,missing<=1);
      if(missing===1)assert.equal(s.feedbackHistory()[1].unconfirmedMidi,pitches[count-1]);
    }
  });
  test(`partial after X in ${hex?'Hex':'Poly'} ${chordMode}`,()=>{
    for(const scenario of ['partial','wrong','pending wrong','two hits','five pitches','three pitches','full','off','ordinary','split stroke']){
      const target=chord(scenario==='five pitches'?5:scenario==='three pitches'?3:4);
      const s=new WaitSession([scenario==='ordinary'?chord(4):rake,target],{
        partialAfterRake:scenario!=='off',hex,chordMode,ignoreBriefErrors:scenario==='pending wrong'});
      s.noteOn(0,note(40,6,0));
      const count=scenario==='two hits'?2:scenario==='full'?4:3;
      for(let i=0;i<count;i++)s.noteOn(1,note(pitches[i],6-i,300+i*10+(scenario==='split stroke'&&i===2?400:0)));
      if(scenario==='wrong'||scenario==='pending wrong')s.noteOn(1,note(61,3,scenario==='wrong'?345:499));
      const result=s.settle(1,scenario==='split stroke'?920:500);
      if(scenario!=='partial'){assert.equal(result,null,scenario);continue;}
      assert.equal(result.unconfirmedMidi,64);assert.equal(s.stats().correct,4);
      assert.equal(s.stats().missed,1);assert.equal(s.stats().accuracy,80);
      assert.equal(s.feedbackHistory()[1].allHit,false);assert.equal(s.feedbackHistory()[1].completed,true);
      assert.equal(s.settle(1,501),null);
    }
  });
}
test('partial credit starts off and round trips independently of All + Two',()=>{
  let value=null;const storage={getItem:()=>value,setItem:(_,v)=>{value=v;}};
  assert.equal(readPracticePreferences(storage).partialAfterRake,false);
  for(const enabled of [true,false]){
    savePracticePreferences({ui:{},partialAfterRake:enabled,extraStringTolerance:'all',heldNoteTolerance:'two'},storage);
    const settings=readPracticePreferences(storage);
    assert.deepEqual([settings.partialAfterRake,settings.extraStringTolerance,settings.heldNoteTolerance],[enabled,'all','two']);
  }
});

for(const hex of [false,true])for(const chordMode of ['collect','together']){
  test(`one attack and two ringing pitches before X in ${hex?'Hex':'Poly'} ${chordMode}`,()=>{
    for(const scenario of ['partial','off','one held allowed','three fresh','wrong','pending wrong','no X','break','full']){
      const events=[chord(4),chord(4),scenario==='no X'?chord(4):{...rake,practiceBreakBefore:scenario==='break'}];
      const s=new WaitSession(events,{hex,chordMode,ringingBeforeRake:scenario!=='off',
        heldNoteTolerance:scenario==='one held allowed'?'one':'two',ignoreBriefErrors:scenario==='pending wrong'});
      const input=(i,at)=>note(pitches[i],hex?6-i:1,at);
      for(let i=0;i<4;i++)s.noteOn(0,input(i,i*5));
      if(scenario!=='full')s.noteOff(input(0,250),1);
      s.noteOn(1,input(3,300));
      if(scenario==='three fresh'){s.noteOn(1,input(1,305));s.noteOn(1,input(2,310));}
      if(scenario.includes('wrong'))s.noteOn(1,note(46,hex?6:1,490));
      // Only a fully supported repeat can finish early. A missing tone
      // retains the entire window for a real attack, including before X.
      const deadline=scenario==='full' && chordMode==='collect'?450:500;
      assert.equal(s.settle(1,deadline-1),null);
      const result=s.settle(1,deadline);
      if(scenario==='full'){assert.equal(result.type,'supported-held-tone');continue;}
      if(scenario!=='partial'){assert.equal(result,null,scenario);continue;}
      assert.equal(result.type,'partial-before-rake');
      assert.equal(result.unconfirmedMidi,45);
      assert.equal(s.stats().missed,1);
      assert.equal(s.feedbackHistory()[1].supportedHeldNotes.length,2);
      assert.equal(s.settle(1,505),null);
      assert.equal(s.records[2].slots[0].hit,false);
      assert.equal(s.noteOn(2,note(42,1,600)).complete,true);
    }
  });
}

test('a just-released Hex tone supports only the preceding repeat in the run to X',()=>{
  for(const scenario of ['at onset','late release','earlier release','new attack','poly','no X','practice break','disabled']){
    const events=[chord(4),chord(4),{...chord(4),practiceBreakBefore:scenario==='practice break'},scenario==='no X'?chord(4):rake];
    const s=new WaitSession(events,{hex:scenario!=='poly',ringingBeforeRake:scenario!=='disabled',heldNoteTolerance:'two'});
    for(let i=0;i<4;i++)s.noteOn(0,note(pitches[i],6-i,i*5));
    if(scenario==='earlier release')s.noteOff(note(55,5,299),1);
    s.noteOn(1,note(45,6,300));
    if(scenario!=='earlier release')s.noteOff(note(55,5,scenario==='late release'?311:306),1);
    if(scenario==='new attack')s.noteOn(1,note(56,5,307));
    const result=s.settle(1,500);
    if(scenario==='at onset'){
      assert.equal(result.type,'supported-held-tone');
      assert.equal(s.held.has('5:55'),false);
      assert.equal(s.stats().missed,0);
    }else assert.equal(result,null,scenario);
  }
});

test('Collect separates clipped strums before X and preserves sustained or individually collected notes',()=>{
  for(const hex of [false,true])for(const kind of ['clipped','sustained','individual','outside handoff']){
    const s=new WaitSession([chord(4),chord(4),kind==='outside handoff'?chord(4):rake],{hex});
    const input=(i,at)=>note(pitches[i],hex?6-i:1,at);
    for(let i=0;i<4;i++)s.noteOn(0,input(i,i*4));
    const gap=kind==='individual'?66:15;
    for(let i=0;i<3;i++){
      s.noteOn(1,input(i,300+i*gap));
      if(kind==='individual')s.noteOff(input(i,320+i*gap),1);
    }
    if(kind!=='individual'){
      for(let i=0;i<3;i++)s.noteOff(input(i,350+i*gap+(kind==='sustained'?90:0)),1);
    }
    const last=s.noteOn(1,input(3,650));
    assert.equal(last.complete,kind!=='clipped',kind);
    if(kind==='clipped'){
      assert.equal(s.records[1].slots.filter(slot=>slot.hit).length,1);
      for(let i=0;i<3;i++)s.noteOn(1,input(i,660+i*10));
      assert.ok(s.records[1].slots.every(slot=>slot.hit));
    }
  }
});
