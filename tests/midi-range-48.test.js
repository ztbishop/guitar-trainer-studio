import test from 'node:test';
import assert from 'node:assert/strict';
import {readPitchRange,savePitchRange} from '../js/midi-pitch.js';
import {MidiDevicePreferences,validateMidiSettings} from '../js/midi-device-preferences.js';
import {normalizeMidiMessage} from '../js/midi-router.js';
import {WaitController} from '../js/wait-controller.js';
import {RealtimeSession} from '../js/realtime-session.js';

test('±48 persists globally and per input without changing strict validation or defaults',()=>{
  const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  assert.equal(readPitchRange(storage),12);
  for(const range of [0,2,12,24,48]){
    savePitchRange(range,storage);
    assert.equal(readPitchRange(storage),range);
  }
  assert.equal(readPitchRange({getItem:()=> '48.0'}),12);
  assert.equal(validateMidiSettings({pitchBendRange:'48'}).pitchBendRange,12);
  const device={id:'guitar'},prefs=new MidiDevicePreferences(storage);
  prefs.remember(device,{pitchBendRange:48},true);
  prefs.remember({id:'second'},{pitchBendRange:24});
  const restored=new MidiDevicePreferences(storage);
  assert.equal(restored.resolve([device]).settings.pitchBendRange,48);
  assert.equal(restored.profile({id:'second'}).settings.pitchBendRange,24);
});

const event=(i,midi,extra={})=>({id:'e'+i,startTick:i*960,endTick:(i+1)*960,
  startTimeMs:i*500,endTimeMs:(i+1)*500,targetEndTimeMs:(i+1)*500,stringCount:6,
  notes:[{id:'n'+i,midi,string:2,fret:midi-59,...extra}]});

function play(mode,hex,events,options={}){
  const settings={mode,hex,inputMode:hex?'hex-6ch':'single-channel',pitchBendRange:48,...options};
  let wait,session,now=0;
  if(mode==='realtime'){
    session=new RealtimeSession(events,settings);
    session.started=true;session.anchorPosition(0,0);
  }else{
    wait=new WaitController({acquire(){},hold(){},pause(){},release(){},finish(){}},()=>{},()=>now);
    wait.configure(events,events.at(-1).endTick,hex,false,settings);
    wait.start();session=wait.session;
  }
  function send(at,status,lo,hi){
    now=at;
    const note=normalizeMidiMessage({data:[status+(hex?1:0),lo,hi],timeStamp:at},settings);
    if(wait)return wait.noteOn(note);
    return note.type==='pitch-bend'?session.pitchBend(note):session.noteOn(note,session.scoreTime(at),1);
  }
  return {session,pick:midi=>send(0,0x90,midi,85),wheel:(at,lo,hi)=>send(at,0xe0,lo,hi),
    tick(at){now=at;if(wait)wait.advance(at);else session.advance(session.scoreTime(at),1,at);}};
}

// At ±48 the nearest 14-bit wheel offsets for one and two semitones are 171 and 341.
for(const mode of ['collect','together','realtime'])for(const hex of [false,true]){
  const name=mode+(hex?' Hex':' Poly')+' ±48';
  test(name+' settles a one-fret correction and follows a whole-tone bend and release',()=>{
    const h=play(mode,hex,[event(0,64)]);
    h.pick(63);
    assert.equal(h.wheel(30,43,65).type,'pitch-corrected');
    assert.equal(h.session.stats().wrong,0);
    const bent=event(0,64,{bendPath:[64,66,64],bendRange:{min:64,max:66}});
    assert.equal(play(mode,hex,[bent]).pick(65).type,'correct');
    const b=play(mode,hex,[bent],{bendAccuracy:'accurate'});
    assert.equal(b.pick(64).type,'bend-start');
    b.wheel(150,85,66);
    assert.ok(Math.abs(b.session.bends.feedback.pitch-66)<0.01);
    assert.equal(b.session.stats().correct,0);
    assert.equal(b.wheel(350,0,64).type,'bend-complete');
    assert.equal(b.session.stats().correct,1);
  });
  test(name+' follows signed wheel data through connected notes and slide landings',()=>{
    for(const [from,lo,hi,kind] of [[62,85,66,'hammer-on'],[66,43,61,'pull-off']]){
      const pair=kind=>[event(0,from),event(1,64,{legatoFrom:{noteId:'n0',kind}})];
      const h=play(mode,hex,pair(kind));
      h.pick(from);
      assert.equal(h.wheel(500,lo,hi).continuation,kind);
      const s=play(mode,hex,pair('slide'),{slideGuitar:'precise'});
      s.pick(from);s.tick(40);s.wheel(500,lo,hi);
      s.tick(539);assert.equal(s.session.stats().correct,1);
      s.tick(540);assert.equal(s.session.stats().correct,2);
      assert.equal(s.session.lastFeedback.freshAttack,false);
      assert.equal(s.session.stats().wrong,0);
    }
  });
}
