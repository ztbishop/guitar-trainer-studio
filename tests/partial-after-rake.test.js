import test from 'node:test';
import assert from 'node:assert/strict';
import {WaitSession} from '../js/wait-session.js';
import {readPracticePreferences,savePracticePreferences} from '../js/practice-preferences.js';

const pitches=[45,55,60,64,69];
const chord=count=>({id:'chord',stringCount:6,notes:pitches.slice(0,count).map((midi,i)=>({id:String(i),string:6-i,midi}))});
const rake={...chord(4),id:'rake',isPercussive:true};
const note=(midi,channel,at)=>({type:'note-on',midi,channel,stringHint:channel,at});
for(const hex of [false,true])for(const chordMode of ['collect','together']){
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
