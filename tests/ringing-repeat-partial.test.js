import test from 'node:test';
import assert from 'node:assert/strict';
import {RealtimeSession} from '../js/realtime-session.js';
import {WaitController} from '../js/wait-controller.js';

const pitches=[0,69,64,60,55,49,45];
function stroke(issue='clean'){
  const events=[0,1,2].map(i=>({
    id:'c'+i,startTick:i*480,startTimeMs:i*268,endTimeMs:(i+1)*268,stringCount:6,
    practiceBreakBefore:issue==='break' && i===1,
    notes:[6,4,3,2].map(string=>({id:i+'-'+string,string,midi:pitches[string]}))
  }));
  if(issue==='changed')events[1].notes[0].midi++;
  const options={hex:true,groupChordStrums:issue!=='ungrouped',
    extraStringTolerance:issue==='internal'?'internal':'all',heldNoteTolerance:issue==='strict'?'two':'three'};
  const wait=issue==='wait'?new WaitController({acquire(){},hold(){},release(){},finish(){}}):null;
  if(wait){wait.configure(events,1440,true,false,options);wait.start();}
  const s=wait?.session??new RealtimeSession(events,options);
  s.started=true;
  function play(channel,at,velocity=92,midi=pitches[channel]){
    const note={type:velocity?'note-on':'note-off',channel,stringHint:channel,midi,velocity,at};
    return wait?wait.noteOn(note):velocity?s.noteOn(note,at):s.noteOff(note);
  }
  // A full four-note chord, then only the two unwritten strings attack.
  // Relative to the first one, E releases at +3 ms, C at +17 ms and
  // string 5 arrives at +49 ms, as in the 23:14 Fishman recording.
  play(6,0);play(4,20);play(3,29);
  if(issue!=='incomplete')play(2,41);
  if(issue==='prior wrong')play(2,75,100,65);
  if(issue==='released before')play(2,267,0);
  play(1,268,issue==='soft first'?39:83);
  if(issue==='after second')play(5,270,63);
  if(issue==='bent')s.pitchBend({channel:2,bendValue:1024,at:271},271,null,true,271);
  else if(!['released before','incomplete','full'].includes(issue))play(2,271,0);
  if(issue==='only one left')play(4,275,0);
  if(!['one release','full'].includes(issue))play(3,issue==='late release'?289:285,0);
  if(issue==='pause')s.pauseEvidence();
  if(!['after second','single'].includes(issue))play(5,issue==='spread'?329:317,issue==='soft second'?39:63);
  if(issue==='wrong')play(2,328,98,65);
  if(issue==='third')play(5,332);
  if(issue==='short')play(1,346,0);
  play(5,385,0);
  if(issue!=='short')play(1,443,0);
  if(wait)wait.advance(536);
  else s.advance(536,1,536);
  return {s,play,wait};
}

test('Realtime keeps only the verified ringing pitches when two strong extra strings confirm the repeat',()=>{
  const {s,play}=stroke();
  const r=s.records[1],history=s.feedbackHistory()[1];
  assert.deepEqual(r.slots.filter(x=>x.hit).map(x=>x.midi),[45,55]);
  assert.deepEqual(r.slots.filter(x=>x.missed).map(x=>x.midi),[60,64]);
  assert.deepEqual(history.ringingStroke,{strings:[1,5],at:268,partial:true});
  assert.deepEqual(history.supportedHeldNotes.map(x=>[x.midi,x.freshAttack]),[[45,false],[55,false]]);
  assert.equal(history.allHit,false);
  assert.equal(s.stats().correct,6);
  assert.equal(s.stats().missed,2);
  assert.equal(s.stats().wrong,0);
  play(1,536);play(5,571);s.advance(804,1,804);
  assert.equal(s.records[2].slots.some(x=>x.hit),false);
});

test('Realtime credits three surviving notes, and full support still requires all four',()=>{
  for(const [issue,count] of [['one release',3],['full',4]]){
    const {s}=stroke(issue);
    assert.equal(s.stats().supportedHeld,count);
    assert.equal(s.stats().missed,4-count);
    assert.equal(s.feedbackHistory()[1].allHit,count===4);
  }
});

test('A partial repeat requires two strong overlapping attacks and four initially verified keys',()=>{
  for(const issue of ['released before','after second','late release','only one left','bent','pause',
    'soft first','soft second','short','spread','third','single','incomplete','wrong','prior wrong',
    'strict','internal','ungrouped','break','changed','wait']){
    const {s,wait}=stroke(issue);
    assert.equal(s.records[1].ringingStroke,undefined,issue);
    assert.equal(s.records[1].slots.some(x=>x.hit),false,issue);
    if(issue==='wrong')assert.equal(s.stats().wrong,1);
    if(wait)assert.equal(wait.index,1);
  }
});
