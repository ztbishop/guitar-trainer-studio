import assert from 'node:assert/strict';
import test from 'node:test';
import {RealtimeSession} from '../js/realtime-session.js';

// Separate the MIDI clock from the playback position. The repeated chord
// starts 128 ms into its 268 ms opportunity, as in the 23:42 recording.
const start=10000,stroke=268+128;
const pitches=[45,55,60,64],strings=[6,4,3,2];
function repeat(hex,{speed=1,latencyMs=0,errorAt=19,...settings}={}){
  const events=[0,1,2].map(i=>({
    id:'beat'+i,stringCount:6,startTimeMs:i*268*speed,endTimeMs:(i+1)*268*speed,
    notes:pitches.map((midi,j)=>({id:i+'-'+j,midi,string:strings[j]}))
  }));
  const s=new RealtimeSession(events,{hex,latencyMs,groupChordStrums:true,heldNoteTolerance:'three',
    ignoreBriefErrors:true,minErrorMs:100,pitchSettlingMs:80,...settings});
  s.started=true;
  const score=t=>(stroke+t+latencyMs)*speed;
  const key=(j,t,midi,velocity)=>({type:velocity?'note-on':'note-off',at:start+stroke+t,
    channel:hex?strings[j]:1,stringHint:hex?strings[j]:null,midi,velocity});
  const on=(j,t,midi=pitches[j])=>s.noteOn(key(j,t,midi,100),score(t),speed);
  const off=(j,t,midi=pitches[j])=>s.noteOff(key(j,t,midi,0));
  const release=(t,...args)=>s.noteOff(key(0,t,44,0),...args);
  const tick=t=>s.advance((stroke+t)*speed,speed,start+stroke+t);
  for(let j=0;j<4;j++)on(j,j*8-stroke);
  off(0,-25);off(1,-10);
  on(0,0);off(0,11);
  on(0,errorAt,44);on(1,22);
  const held=()=>s.feedbackHistory()[1].supportedHeldNotes.map(n=>n.midi);
  return {s,on,off,release,tick,score,held};
}

for(const hex of [true,false]){
  const mode=hex?'Hex':'Poly';
  test(mode+' rechecks ringing notes when a brief error ends just before the deadline',()=>{
    const {s,on,release,tick,held}=repeat(hex);
    tick(60);
    // #683 lands in the next early window. #684 clears the previous error
    // at +116 ms, leaving just 4 ms to check the two ringing notes.
    assert.equal(on(0,113).eventId,'beat2');
    // Grouped Poly can already verify the two unaffected pitches at +60.
    // Hex still waits for the release on the conflicting bass string.
    assert.deepEqual(held(),hex?[]:[60,64]);
    assert.equal(s.feedbackHistory()[1].pendingErrorCount,1);
    const clock=s.clockAt;
    assert.equal(release(116),true);
    assert.deepEqual(held(),[60,64]);
    assert.equal(s.clockAt,clock);
    assert.equal(s.held.has((hex?6:1)+':44'),false);
    // Only Hex can confirm that #683 was the return of the very same
    // string while its brief neighbor still sounded.
    assert.equal(s.records[2].slots.filter(slot=>slot.hit).length,hex?0:1);
    assert.equal(s.stats().wrong,0);
    assert.equal(s.feedbackHistory()[1].briefErrorDecisions.at(-1).durationMs,97);
    release(117);
    tick(150);
    assert.equal(s.stats().supportedHeld,2);
    assert.equal(s.stats().missed,0);
  });

  test(mode+' uses the release timestamp without rewinding the playback clock',()=>{
    const {s,tick,release,held}=repeat(hex);
    tick(123);
    assert.equal(s.stats().wrong,1);
    release(116);
    assert.deepEqual(held(),[60,64]);
    assert.equal(s.clockAt,start+stroke+123);
    assert.equal(s.stats().wrong,0);
  });

  test(mode+' release preserves both the error duration limit and the held-note window',()=>{
    for(const [errorAt,end,count,wrong] of [[19,119,0,1],[22,120,2,0],[22,120.1,0,0],[19,59,0,0]]){
      const {s,release,held}=repeat(hex,{errorAt});
      release(end);
      assert.equal(held().length,count,'release at '+end);
      assert.equal(s.stats().wrong,wrong);
    }
  });

  test(mode+' release checks only still-ringing sources and respects the selected allowance',()=>{
    const cut=repeat(hex);
    cut.off(2,82);cut.release(116);
    assert.deepEqual(cut.held(),[64]);
    for(const options of [{heldNoteTolerance:'one'},{heldNoteTolerance:'off'},{ignoreBriefErrors:false}]){
      const {release,held}=repeat(hex,options);
      release(116);
      assert.deepEqual(held(),[]);
    }
    const another=repeat(hex);
    another.on(1,31,56);another.release(116);
    // The second wrong pitch conflicts with the fresh G, not the held C or E.
    assert.deepEqual(another.held(),hex?[]:[60,64]);
    another.tick(135);
    assert.equal(another.s.stats().wrong,1);
    const unrelated=repeat(hex);
    unrelated.off(0,116,43);
    assert.deepEqual(unrelated.held(),[]);
  });

  test(mode+' release respects live score time, disabled grading and finalized targets',()=>{
    for(const speed of [0.5,2]){
      const replay=repeat(hex,{speed,latencyMs:-50,groupChordStrums:false});
      replay.release(116);
      assert.deepEqual(replay.held(),[60,64]);
      const live=repeat(hex,{speed,latencyMs:100});
      live.release(116,undefined,live.score(116),speed);
      assert.deepEqual(live.held(),[60,64]);
      const outside=repeat(hex,{speed,latencyMs:-50});
      outside.release(116,undefined,outside.score(201),speed);
      assert.deepEqual(outside.held(),[]);
    }
    const disabled=repeat(hex);
    disabled.release(116,undefined,null,1);
    assert.deepEqual(disabled.held(),[]);
    const paused=repeat(hex);
    paused.s.setRunning(false,start+stroke+110);
    paused.release(116);
    assert.deepEqual(paused.held(),[]);
    const done=repeat(hex);
    done.tick(141);done.release(116);
    assert.equal(done.s.records[1].finalized,true);
    assert.equal(done.s.stats().missed,2);
    assert.deepEqual(done.held(),[]);
  });
}

test('a bass return overlapping a forgiven neighbor cannot play the next chord by itself',()=>{
  const {s,on,release,tick}=repeat(true);
  on(0,113);release(116);tick(408);
  assert.equal(s.records[1].trackingSpikes.at(-1).reason,'interrupted-bass-return');
  assert.equal(s.records[2].slots.every(x=>x.missed),true);
  assert.equal(s.stats().missed,4);

  const actual=repeat(true);
  actual.on(0,113);actual.release(116);
  actual.on(3,266);actual.on(2,281);actual.on(1,293);actual.tick(340);
  const chord=actual.s.records[2];
  assert.equal(chord.slots.every(x=>x.hit),true);
  assert.equal(chord.slots[0].evidence,'held');
  assert.equal(chord.slots[0].originAt,start+stroke+113);
});

test('keep the following attack without proof of a brief overlapping same-string return',()=>{
  for(const issue of ['spikes off','ungrouped','no ringing','late off','fresh strum','long error','different chord','break']){
    const {s,on,release}=repeat(true,{filterHexSpikes:issue!=='spikes off',groupChordStrums:issue!=='ungrouped',
      heldNoteTolerance:issue==='no ringing'?'off':'three',minErrorMs:issue==='long error'?90:100});
    if(issue==='different chord')s.records[2].slots[1].midi++;
    if(issue==='break')s.records[2].event.practiceBreakBefore=true;
    on(0,issue==='late off'?110:113);
    if(issue==='fresh strum')on(1,115);
    release(116);
    assert.equal(s.records[2].slots[0].evidence,'attack',issue);
    assert.equal(s.records[1].trackingSpikes,undefined,issue);
  }
});
