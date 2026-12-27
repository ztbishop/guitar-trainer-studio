import test from 'node:test';
import assert from 'node:assert/strict';
import {RealtimeSession} from '../js/realtime-session.js';

// The bass is the only written pitch struck on the repeat. The converter
// reports it for 8 ms, releases it together with the skipped string, then
// reports the bass more strongly after 6 ms. All other pitches stay down.
function play(issue='clean'){
  const notes=[[6,45],[4,55],[3,60],[2,64]];
  const shift=issue==='transposed'?3:0;
  const events=[0,1,2,3].map(i=>({
    id:'beat'+i,stringCount:6,startTimeMs:i*268,endTimeMs:(i+1)*268,
    practiceBreakBefore:i===1 && issue==='break',
    notes:notes.map(([string,midi],j)=>({id:i+'-'+j,string,midi:midi+shift}))
  }));
  if(issue==='change')events[0].notes[2].midi++;
  if(issue==='mixed')events[0].mixedTracks=true;
  if(issue==='ornament')events[1].notes[0].hasVibrato=true;
  const hex=issue!=='poly';
  const s=new RealtimeSession(events,{hex,filterHexSpikes:issue!=='spikes off',
    groupChordStrums:issue!=='grouping off',heldNoteTolerance:issue==='strict'?'two':'three',
    extraStringTolerance:issue==='internal'?'internal':'all'});
  s.started=true;
  const send=(at,string,midi,velocity=100)=>{
    const note={at,midi:midi+shift,channel:hex?7-string:1,stringHint:hex?string:null,
      type:velocity?'note-on':'note-off',velocity};
    return velocity?s.noteOn(note,at):s.noteOff(note);
  };
  const tick=at=>s.advance(at,1,at);
  send(10,2,64);
  if(issue!=='incomplete')send(26,3,issue==='change'?61:60);
  send(38,4,55);
  if(issue==='prior error')send(50,6,44);
  send(60,6,45);
  send(256,6,45,0);
  if(issue==='released')send(257,3,60,0);
  if(issue==='pause')s.pauseEvidence();
  if(issue==='wrong')send(263,6,44);
  const extra=issue==='outside'?1:5;
  if(issue!=='none')send(267,extra,46,issue==='weak'?39:63);
  send(268,6,45,115);
  if(issue!=='unreleased')send(276,extra,46,0);
  if(issue!=='no bass release')send(issue==='long'?284:276,6,45,0);
  const at=issue==='long'?288:issue==='late'?287:282;
  const result=send(at,6,45,issue==='softer'?114:125);
  return {s,result,send,tick};
}

test('a strong re-key with a synchronous skipped-string pulse preserves the real bass attack and its deadline',()=>{
  for(const issue of ['clean','transposed']){
    const {s,result,send,tick}=play(issue);
    const current=s.records[1];
    assert.equal(result.type,'ignored-collected-tone');
    assert.equal(result.freshAttack,false);
    assert.equal(result.trackingSpike.corroboratingString,5);
    assert.equal(current.slots[0].hitAt,268);
    assert.equal(current.slots[0].heldRefresh.at,282);
    // The other unwritten string arrives later. Neither one can be
    // mistaken for a new beat or extend the original decision window.
    send(287,5,49,65);send(314,1,68,21);
    tick(327);assert.equal(s.stats().correct,5);
    tick(328);assert.equal(s.stats().correct,8);
    assert.equal(s.stats().wrong,0);
    assert.equal(s.stats().supportedHeld,3);
    assert.equal(s.records[2].slots.some(slot=>slot.hit),false);
    send(532,2,64,0);send(536,2,64);send(544,3,60,0);send(549,3,60);
    send(555,4,55,0);send(560,4,55);tick(596);
    assert.equal(s.records[2].slots[0].evidence,'held');
    assert.equal(s.records[2].slots[0].originAt,282);
    assert.equal(s.stats().correct,12);
    assert.equal(s.stats().wrong,0);
    assert.equal(send(807,6,45).eventId,'beat3');
  }
});

test('a bass repeat remains charged without an independently verified chord, pulse and very short release',()=>{
  for(const issue of ['change','mixed','ornament','break','prior error','incomplete','wrong',
      'pause','released','long','late','softer','no bass release','none','unreleased','weak',
      'outside','spikes off','grouping off','strict','internal','poly']){
    const {s,tick}=play(issue);
    tick(328);
    const record=s.records[1];
    assert.equal(record.trackingSpikes,undefined,issue);
    assert.ok(record.wrongNotes.some(n=>n.at>=282 && n.midi===45),issue);
  }
});

test('a later release before settlement stays missing and a third pick still counts as a duplicate',()=>{
  const short=play();
  short.send(310,3,60,0);short.tick(328);short.tick(536);
  assert.equal(short.s.records[1].slots[2].missed,true);
  assert.equal(short.s.stats().supportedHeld,2);
  const third=play();
  third.send(288,6,45,0);third.send(292,6,45,127);third.tick(330);
  assert.equal(third.s.records[1].trackingSpikes.length,1);
  assert.equal(third.s.stats().wrong,1);
});

// An upper string briefly reports the bass before its own pitch. A later
// independent attack on the low string must not cost a duplicate.
function upperPulse(issue='clean'){
  const notes=[[6,45],[4,55],[3,60],[2,64]];
  const events=[0,1].map(i=>({
    id:'chord'+i,stringCount:6,startTimeMs:i*268,endTimeMs:(i+1)*268,
    notes:notes.map(([string,midi],j)=>({id:i+'-'+j,string,midi}))
  }));
  if(issue==='mixed')events[0].mixedTracks=true;
  if(issue==='ornament')events[0].notes[1].hasVibrato=true;
  const hex=issue!=='poly';
  const s=new RealtimeSession(events,{hex,filterHexSpikes:issue!=='spikes off',
    groupChordStrums:issue!=='grouping off',heldNoteTolerance:'three',extraStringTolerance:'all'});
  s.started=true;
  const send=(at,string,midi,velocity=100)=>{
    const note={at,midi,channel:hex?string:1,stringHint:hex?string:null,
      type:velocity?'note-on':'note-off',velocity};
    return velocity?s.noteOn(note,at):s.noteOff(note);
  };
  send(0,2,64,120);send(15,3,60,110);
  send(19,4,45,49);
  if(issue!=='no release')send(issue==='long'?25:24,4,45,0);
  send(issue==='gap'?35:28,issue==='different string'?3:4,55,issue==='weak upper'?97:107);
  if(issue==='pause')s.pauseEvidence();
  if(issue==='released upper')send(42,4,55,0);
  if(issue==='extra error')send(44,3,62);
  if(hex)send(48,5,49,77);
  if(issue!=='no bass')send(issue==='late'?61:56,issue==='wrong string'?2:6,45,issue==='weak bass'?49:95);
  return {s,send,r:s.records[0]};
}

test('a short upper-string bass pulse yields to a verified low-string attack in the same strum',()=>{
  const {s,r,send}=upperPulse();
  assert.equal(s.stats().correct,4);
  assert.equal(s.stats().wrong,0);
  assert.equal(r.slots[0].hitAt,56);
  assert.equal(r.slots[0].channel,6);
  assert.equal(r.slots[1].hitAt,28);
  assert.equal(r.trackingSpikes.length,1);
  assert.equal(r.trackingSpikes[0].reason,'released-bass-on-upper-string');
  send(240,2,64,0);send(248,3,60,0);send(250,4,55,0);
  send(268,2,64);send(280,3,60);send(291,4,55);s.advance(328,1,328);
  assert.equal(s.records[1].slots[0].evidence,'held');
  assert.equal(s.records[1].slots[0].originAt,56);
  assert.equal(s.stats().correct,8);
  assert.equal(s.stats().wrong,0);
});

test('ordinary pitch grading survives without all three attacks and the intervening short release',()=>{
  const {r}=upperPulse('no bass');
  assert.equal(r.slots[0].channel,4);
  assert.equal(r.slots[0].hitAt,19);
  assert.equal(r.trackingSpikes,undefined);
  for(const issue of ['long','gap','weak upper','different string','weak bass','wrong string',
      'late','no release','released upper','pause','mixed','ornament','spikes off','grouping off','poly']){
    const {r}=upperPulse(issue);
    assert.equal(r.trackingSpikes,undefined,issue);
    assert.ok(r.wrongNotes.some(w=>w.at>=56 && w.midi===45),issue);
  }
  const more=upperPulse();
  more.send(59,6,45,100);
  assert.equal(more.r.wrongNotes.length,1);
  assert.equal(more.r.wrongNotes[0].at,59);
  const error=upperPulse('extra error');
  assert.ok(error.r.wrongNotes.some(w=>w.midi===62));
});
