import test from 'node:test';
import assert from 'node:assert/strict';
import {RealtimeSession} from '../js/realtime-session.js';
import {WaitController} from '../js/wait-controller.js';
import {WaitSession} from '../js/wait-session.js';

const pitches=[45,55,60,64],strings=[6,4,3,2];
function chord(i,extra={}){
  return {id:'beat'+i,stringCount:6,startTick:i*480,startTimeMs:i*268,endTimeMs:(i+1)*268,
    notes:pitches.map((midi,j)=>({id:i+'-'+j,midi,string:strings[j]})),...extra};
}
function note(hex,j,at,midi=pitches[j],velocity=90){
  return {type:velocity?'note-on':'note-off',midi,velocity,at,
    channel:hex?strings[j]:1,stringHint:hex?strings[j]:null};
}
function realtime(hex,events,options={}){
  const s=new RealtimeSession(events,{hex,heldNoteTolerance:'two',...options});
  s.started=true;
  return s;
}

test('an ignored leading string may overlap the last X release, but only a verified re-pick opens the chord',()=>{
  for(const issue of ['clean','group off','extra off','no release','late','wrong pitch','intervening',
      'short gap','break','one X string','change','unreleased second','Poly']){
    const hex=issue!=='Poly',x=chord(0,{isPercussive:true});
    const next=chord(1,{practiceBreakBefore:issue==='break'});
    if(issue==='change')next.notes[3].midi++;
    const s=realtime(hex,[x,next],{groupChordStrums:issue!=='group off',
      extraStringTolerance:issue==='extra off'?'off':'all'});
    const play=(j,t,p)=>s.noteOn(note(hex,j,t,p),t);
    const start=issue==='short gap'?145:5;
    if(issue!=='one X string'){
      play(2,start);
      if(issue!=='unreleased second')s.noteOff(note(hex,2,start+40,60,0));
    }
    play(3,start+20);
    assert.equal(s.noteOn({type:'note-on',at:232,channel:1,stringHint:hex?1:null,midi:69,velocity:72},232).eventId,x.id);
    assert.ok(s.records[1].slots.every(z=>!z.hit));
    if(issue!=='no release')s.noteOff(note(hex,3,245,64,0));
    if(issue==='intervening')play(2,246);
    const result=play(3,issue==='late'?264:250,issue==='wrong pitch'?65:64);
    if(issue==='clean'){
      assert.equal(result.eventId,next.id);
      assert.equal(result.earlyAfterMute,true);
      assert.equal(play(2,265).eventId,next.id);
      play(1,278);play(0,295);s.finish();
      assert.equal(s.stats().correct,5);
    }else assert.equal(result.eventId,x.id,issue);
  }
});

test('a corrected Hex string keeps its charge without invalidating the other independently ringing tones',()=>{
  for(const issue of ['clean','off','released','different string','extra','duplicate','late','no correction','no grouping']){
    const s=realtime(true,[chord(0),chord(1)],{heldNoteTolerance:issue==='off'?'off':'three',
      groupChordStrums:issue!=='no grouping',extraStringTolerance:'off',ignoreBriefErrors:false});
    const play=(j,t,p)=>s.noteOn(note(true,j,t,p),t);
    for(let i=0;i<4;i++)play(i,10+i*9);
    s.noteOff(note(true,0,260,45,0));
    if(issue==='released')s.noteOff(note(true,2,263,60,0));
    const input=note(true,0,268,43);
    if(issue==='extra')Object.assign(input,{channel:5,stringHint:5});
    s.noteOn(input,268);
    if(issue!=='no correction' && issue!=='late')play(issue==='different string'?2:0,314,45);
    if(issue==='duplicate')play(0,317);
    s.noteOff({...input,type:'note-off',velocity:0,at:319});
    if(issue==='late')play(0,339);
    s.advance(340,1,340);
    assert.ok(s.stats().wrong>=1,issue);
    assert.equal(s.stats().supportedHeld??0,issue==='clean'?3:issue==='released'?2:0,issue);
  }
});

test('a soft bass returning inside one strum cannot seed a complete skipped chord',()=>{
  for(const issue of ['clean','normal velocity','weaker return','too late','no corroboration','filter off']){
    const s=realtime(true,[chord(0),chord(1)],{heldNoteTolerance:'three',groupChordStrums:true,
      filterHexSpikes:issue!=='filter off'});
    const play=(j,t,v=110)=>s.noteOn(note(true,j,t,pitches[j],v),t);
    play(3,108);play(0,114,issue==='normal velocity'?60:10);
    if(issue!=='no corroboration'){play(2,119);play(1,131);}
    s.noteOff(note(true,0,145,45,0));
    const result=play(0,issue==='too late'?160:158,issue==='weaker return'?39:114);
    if(issue==='clean'){
      assert.equal(result.eventId,'beat0');
      assert.equal(result.type,'ignored-collected-tone');
      s.advance(230,1,230);s.finish();
      assert.equal(s.stats().correct,4);
      assert.equal(s.stats().missed,4);
    }else assert.equal(result.eventId,'beat1',issue);
  }
});

for(const hex of [true,false]){
  const mode=hex?'Hex':'Poly';
  const on=(j,t,m,v)=>note(hex,j,t,m,v);
  const off=(j,t,m)=>note(hex,j,t,m,0);
  const x=chord(0,{isPercussive:true}),am=chord(1);

  test(mode+' Realtime groups a separate early X across the beat and leaves the next chord playable',()=>{
    for(const speed of [0.5,1,1.5]){
      const s=realtime(hex,[chord(0),chord(1,{isPercussive:true}),chord(2)],{latencyMs:12});
      const play=(i,t,p)=>s.noteOn(on(i,t,p),(t+12)*speed,speed);
      for(let i=0;i<4;i++)play(i,i*5);
      for(let i=0;i<4;i++)s.noteOff(off(i,75+i));
      const beat=268/speed;
      const first=play(0,beat-60,40);
      assert.equal(first.eventId,'beat1');
      assert.ok(Math.abs(first.deltaMs+60)<1e-6);
      for(const [i,d] of [[1,-44],[2,-6],[3,12]])
        assert.equal(play(i,beat+d,50+i).type,'ignored-strum-tail');
      for(let i=0;i<4;i++)s.noteOff(off(i,beat+30+i,i?50+i:40));
      for(let i=0;i<4;i++)assert.equal(play(i,2*beat-30+i*9).eventId,'beat2');
      s.finish();
      assert.equal(s.stats().correct,9);
      assert.equal(s.stats().accuracy,100);
    }
  });

  test(mode+' Realtime keeps tails, unfinished chords and breaks out of early X credit',()=>{
    for(const issue of ['missing','tail','too early','pause','break','reset','skip','single','short gap','pending']){
      const a=chord(0),b=chord(1,{isPercussive:true});
      if(issue==='single')a.notes=a.notes.slice(0,1);
      if(issue==='break')b.practiceBreakBefore=true;
      const s=realtime(hex,[a,b],{ignoreBriefErrors:issue==='pending',minErrorMs:100});
      if(issue==='skip')s.records[1].skipped=true;
      for(let i=0;i<a.notes.length-(issue==='missing'?1:0);i++){
        const t=issue==='short gap'?100+i*10:i*10;
        s.noteOn(on(i,t),t);
      }
      if(issue==='tail')s.noteOn(on(3,152,70),152);
      if(issue==='pending')s.noteOn(on(3,138,70),138);
      if(issue==='pause'){s.setRunning(false,81);s.setRunning(true,100);}
      if(issue==='reset'){s.reset();s.started=true;}
      const t=issue==='too early'?207:issue==='pending'?227:228;
      const result=s.noteOn(on(3,t,issue==='missing'?64:69),t);
      assert.equal(result.eventId,'beat0',issue);
      assert.equal(s.records[1].slots[0].hit,null,issue);
      if(issue==='missing')assert.equal(result.type,'correct');
      if(issue==='tail')assert.equal(s.stats().wrong,2);
    }
  });

  test(mode+' Realtime prioritizes an actual late reattack over an early X',()=>{
    const s=realtime(hex,[chord(0),am,chord(2,{isPercussive:true})]);
    for(let i=0;i<4;i++)s.noteOn(on(i,i*8),i*8);
    for(let i=0;i<3;i++){s.noteOff(off(i,120));s.noteOn(on(i,268+i*10),268+i*10);}
    s.advance(335,1,335);
    assert.equal(s.stats().supportedHeld,1);
    s.noteOff(off(3,470));
    assert.equal(s.noteOn(on(3,486),486).replacedHeld,true);
    assert.equal(s.records[2].slots[0].hit,null);
    assert.equal(s.noteOn(on(0,536,42),536).eventId,'beat2');
  });

  test(mode+' Wait confirms ringing repeats after 150 ms without using the next stroke',()=>{
    for(const followingX of [true,false])for(const timer of [true,false]){
      const c=new WaitController({acquire(){},hold(){},release(){},finish(){}});
      c.configure([chord(0),am,chord(2,{isPercussive:followingX})],1440,hex,false,
        {mode:'collect',heldNoteTolerance:'two',windowMs:200});
      c.start();
      for(let i=0;i<4;i++)c.noteOn(on(i,10*i));
      for(let i=0;i<3;i++)c.noteOn(off(i,135));
      for(let i=0;i<3;i++)c.noteOn(on(i,268+i*20));
      c.advance(417);assert.equal(c.index,1);
      if(timer)c.advance(418);
      c.noteOn(off(3,448)); // damp the ringing E in preparation for the next beat
      assert.equal(c.index,2);assert.equal(c.session.stats().supportedHeld,1);
      assert.equal(c.noteOn(on(3,455)).type,'ignored-strum-tail');
      assert.ok(c.session.records[2].slots.every(slot=>!slot.hit));
      assert.equal(c.noteOn(on(0,536)).eventId,'beat2');
      assert.equal(c.session.stats().wrong,0);
    }
  });

  test(mode+' Wait retains the quiet gap, exact boundary and slower chord choices',()=>{
    for(const issue of ['spread','released','exact','together','one','wrong','small','shorter']){
      const a=chord(0),b=chord(1);
      if(issue==='small'){a.notes.pop();b.notes.pop();}
      const c=new WaitController({acquire(){},hold(){},release(){},finish(){}});
      c.configure([a,b,chord(2)],1440,hex,false,{mode:issue==='together'?'together':'collect',
        heldNoteTolerance:issue==='one'?'one':'two',windowMs:issue==='shorter'?125:200});
      c.start();
      for(let i=0;i<a.notes.length;i++)c.noteOn(on(i,i*6));
      for(let i=0;i<a.notes.length-1;i++)c.noteOn(off(i,100));
      for(let i=0;i<a.notes.length-1;i++)c.noteOn(on(i,300+i*(issue==='spread'?60:12)));
      if(issue==='wrong')c.noteOn(on(3,440,65));
      if(issue==='released')c.noteOn(off(3,450));
      if(issue==='exact'){
        assert.equal(c.noteOn(on(3,450)).eventId,'beat1');
        assert.equal(c.session.stats().supportedHeld,0);
        assert.equal(c.index,2);continue;
      }
      if(issue==='shorter'){c.advance(425);assert.equal(c.index,2);continue;}
      const deadline=issue==='spread'?480:500;
      c.advance(deadline-1);assert.equal(c.index,1,issue);
      c.advance(deadline);assert.equal(c.index,['wrong','released'].includes(issue)?1:2,issue);
    }
  });

  test(mode+' Realtime separates a released X from a chord 40 ms early at any speed',()=>{
    for(const speed of [0.5,1,1.5])for(const wrong of [true,false]){
      const s=realtime(hex,[x,am],{latencyMs:12,pitchSettlingMs:0});
      const play=(j,t,p)=>s.noteOn(on(j,t,p),(t+12)*speed,speed);
      assert.equal(play(0,0).eventId,x.id);
      for(let i=1;i<4;i++)assert.equal(play(i,i*10).type,'ignored-strum-tail');
      for(let i=0;i<4;i++)s.noteOff(off(i,40+i*10));
      for(let i=0;i<4;i++){
        const r=play(i,268/speed-40+i*10,wrong && !i?44:pitches[i]);
        assert.equal(r.eventId,am.id);
        assert.equal(r.earlyAfterMute,true);
        assert.ok(Math.abs(r.deltaMs-(-40+i*10))<1e-6);
        assert.equal(r.type,wrong && !i?'wrong':'correct');
      }
      s.finish();
      assert.deepEqual([s.stats().correct,s.stats().wrong,s.stats().missed],wrong?[4,1,1]:[5,0,0]);
    }
  });

  test(mode+' X separation respects recent tails, ringing, rests, breaks, skips and the early window',()=>{
    for(const scenario of ['ringing','bend','tail','early','another X','single','break','section','pause','reset','skipped']){
      const next=chord(1);
      if(scenario==='another X')next.isPercussive=true;
      if(scenario==='single')next.notes=next.notes.slice(0,1);
      if(scenario==='break')next.practiceBreakBefore=true;
      if(scenario==='section')next.practiceSectionStartMs=268;
      const s=realtime(hex,[x,next]);
      s.noteOn(on(0,0),0);
      if(scenario==='bend')s.pitchBend({channel:on(0,0).channel,bendValue:80,at:20});
      else if(scenario!=='ringing')s.noteOff(off(0,20));
      if(scenario==='tail'){
        assert.equal(s.noteOn(on(1,95,58),95).type,'ignored-strum-tail');
        s.noteOff(off(1,100,58));
      }
      if(scenario==='pause'){s.setRunning(false,50);s.setRunning(true,100);}
      if(scenario==='reset'){s.reset();s.started=true;}
      if(scenario==='skipped')s.records[1].skipped=true;
      const t=scenario==='early'?147:170;
      assert.equal(s.noteOn(on(0,t),t).eventId,x.id,scenario);
      assert.ok(next.notes.length && s.records[1].slots.every(slot=>!slot.hit));
    }
  });

  function repeated(second=am){
    const s=realtime(hex,[chord(0),second,chord(2)]);
    for(let i=0;i<4;i++)s.noteOn(on(i,i*10),i*10);
    for(let i=0;i<3;i++)s.noteOff(off(i,95+i*10));
    for(let i=0;i<3;i++)s.noteOn(on(i,268+i*10),268+i*10);
    return s;
  }
  test(mode+' a real E replaces held credit once, independently of the 50 ms clock',()=>{
    for(const phase of [0,10,20,30,40]){
      const s=repeated();
      for(let t=300+phase;t<358;t+=50){
        if(t>=348)break;
        s.advance(t,1,t);
      }
      s.noteOff(off(3,348));
      const r=s.noteOn(on(3,358),358);
      assert.equal(r.type,'correct');
      assert.deepEqual(r.noteIds,['1-3']);
      assert.equal(s.stats().accuracy,100);
      assert.equal(Boolean(r.replacedHeld),phase>=30);
      assert.equal(s.feedbackHistory()[1].supportedHeldNotes.length,0);
      assert.equal(s.records[1].slots[3].hitAt,358);
      s.noteOff(off(3,365));
      assert.equal(s.noteOn(on(3,380),380).type,'wrong');
      assert.equal(s.stats().wrong,1);
    }
  });
  test(mode+' the replaced ringing note still owns its written vibrato',()=>{
    const marked=chord(1);
    marked.notes[3].hasVibrato=true;
    for(const settle of [true,false]){
      const s=repeated(marked);
      if(settle)s.advance(330,1,330);
      s.noteOff(off(3,348));
      assert.equal(s.noteOn(on(3,358),358).type,'correct');
      s.noteOff(off(3,380));
      assert.equal(s.noteOn(on(3,390,65),390).type,'ignored-bend-continuation');
      assert.equal(s.stats().accuracy,100);
    }
  });
  test(mode+' held credit never masks a wrong F or steals a matching early E from the next chord',()=>{
    for(const [t,p,target,type] of [[358,65,1,'wrong'],[430,64,2,'correct']]){
      const s=repeated();
      s.advance(330,1,330);
      s.noteOff(off(3,348));
      const r=s.noteOn(on(3,t,p),t);
      assert.deepEqual([r.eventId,r.type],['beat'+target,type]);
      assert.equal(s.feedbackHistory()[1].supportedHeldNotes.length,1);
    }
  });

  for(const modeName of ['collect','together']){
    function wait(){
      const c=new WaitController({acquire(){},hold(){},finish(){},release(){}});
      c.configure([chord(0),am,chord(2,{isPercussive:true})],1440,hex,false,
        {heldNoteTolerance:'two',mode:modeName,windowMs:200,ringingBeforeRake:true});
      c.start();
      for(let i=0;i<4;i++)c.noteOn(on(i,8*i));
      return c;
    }
    test(mode+' '+modeName+' requires independent evidence to borrow ringing tones',()=>{
      for(const [release,repeat,expected] of [[15,30,1],[15,30.1,2],[14.9,30,2],[null,27,2]]){
        const c=wait();
        if(release!==null)c.noteOn(off(3,24+release));
        c.noteOn(on(3,24+repeat,64,10));
        c.advance(260);
        assert.equal(c.index,expected);
      }
      const c=wait();
      c.noteOn(off(2,29));c.noteOn(off(3,33));
      c.noteOn(on(2,34));c.noteOn(on(3,40));
      c.advance(235);
      assert.equal(c.index,1);
      assert.equal(c.session.stats().supportedHeld,0);
    });
    test(mode+' '+modeName+' preserves a genuine re-strum and the following X',()=>{
      for(const t of [134,268])for(const partial of [true,false]){
        const c=wait();
        c.noteOn(off(3,26));c.noteOn(on(3,31,64,10));c.noteOn(off(3,35));
        if(partial)c.noteOn(off(1,70));
        c.noteOn(on(3,t));c.advance(t+200);
        assert.equal(c.index,2);
        assert.equal(c.session.stats().missed,partial?1:0);
        assert.equal(c.session.stats().supportedHeld,partial?2:3);
        assert.equal(c.noteOn(on(0,t+268,41)).eventId,'beat2');
      }
    });
    test(mode+' '+modeName+' keeps immediate credit for a whole fast chord',()=>{
      const c=wait();
      c.noteOn(off(3,26));c.noteOn(on(3,31));
      for(let j=0;j<3;j++){c.noteOn(off(j,50+j));c.noteOn(on(j,51+j));}
      assert.equal(c.index,2);
      assert.equal(c.session.stats().supportedHeld,0);
    });
  }
}

test('Hex gives a separate early chord its newly written string without accepting chord noise',()=>{
  for(const issue of ['bass first','bass last','tail','break','wrong pitch','still omitted']){
    const a=chord(0),b=chord(1);
    if(issue!=='still omitted')b.notes[0]={...b.notes[0],string:5,midi:48};
    if(issue==='break')b.practiceBreakBefore=true;
    const s=realtime(true,[a,b],{extraStringTolerance:'all'});
    for(let i=0;i<4;i++)s.noteOn(note(true,i,i*10),i*10);
    for(let i=0;i<4;i++)s.noteOff(note(true,i,90,pitches[i],0));
    if(issue==='bass last')s.noteOn(note(true,3,214),214);
    if(issue==='tail')s.noteOn({...note(true,0,160,62),stringHint:1,channel:1},160);
    const n={...note(true,0,228,issue==='wrong pitch'?49:issue==='still omitted'?45:48),stringHint:5,channel:5};
    const accepted=issue.startsWith('bass');
    assert.equal(s.noteOn(n,228).type,accepted?'correct':'ignored-muted-string',issue);
    assert.equal(Boolean(s.records[1].slots[0].hit),accepted);
    assert.equal(s.stats().wrong,0);
  }
});

test('Realtime Hex keeps the first chord hit and uses the stronger re-key as the new ringing source',()=>{
  for(const [raw,release,follow] of [[55,5,9],[55,15,41],[55,20,45],[55,15,45],[50,17,21]]){
    const s=realtime(true,[chord(0),chord(1)]);
    s.noteOn(note(true,1,0,raw,65),0);
    if(raw!==55)assert.equal(s.pitchBend({channel:4,bendValue:3413,at:3},3).type,'pitch-corrected');
    s.noteOn(note(true,0,4),4);
    s.noteOff(note(true,1,release,raw,0));
    const repeat=s.noteOn(note(true,1,follow,55,120),follow);
    assert.equal(repeat.type,'ignored-collected-tone');
    assert.equal(repeat.freshAttack,false);
    assert.deepEqual(repeat.noteIds,['0-1']);
    assert.equal(repeat.trackingSpike.reason,'released-chord-retrigger');
    assert.equal(repeat.trackingSpike.releaseGapMs,follow-release);
    assert.deepEqual(s.feedbackHistory()[0].trackingSpikes,[repeat.trackingSpike]);
    assert.equal(s.records[0].slots[1].hit.at,0);
    assert.equal(s.stats().correct,2);
    assert.equal(s.stats().wrong,0);
    for(const i of [2,3])s.noteOn(note(true,i,50+i),50+i);
    for(const i of [0,2,3]){
      s.noteOff(note(true,i,125+i,pitches[i],0));
      s.noteOn(note(true,i,268+i),268+i);
    }
    s.advance(334,1,334);
    assert.equal(s.stats().supportedHeld,1);
    assert.equal(s.records[1].slots[1].originAt,follow);
    assert.equal(s.stats().accuracy,100);
  }
});

test('Realtime keeps unconfirmed repeats and actual mistakes, even with the spike filter on',()=>{
  for(const issue of ['Poly','disabled','single','alone','different channel','other pitch','different string',
    'quiet','equal','unreleased','long','late','gap','pause','interrupted','chain','unison','trill','mixed','vibrato']){
    const a=chord(0),hex=issue!=='Poly';
    if(issue==='single')a.notes=[a.notes[1]];
    if(issue==='unison')a.notes.push({id:'more',string:5,midi:55});
    if(issue==='trill')a.notes[1].trillMidi=57;
    if(issue==='mixed')a.mixedTracks=true;
    if(issue==='vibrato')a.notes[1].hasVibrato=true;
    const s=realtime(hex,[a],{filterHexSpikes:issue!=='disabled',pitchSettlingMs:0});
    s.noteOn(note(hex,1,0,55,80),0);
    if(!['single','alone'].includes(issue))s.noteOn(note(hex,0,4),4);
    const release=issue==='long'?21:issue==='late'?20:10;
    if(issue!=='unreleased')s.noteOff(note(hex,1,release,55,0));
    if(issue==='pause')s.pauseEvidence();
    if(issue==='interrupted')s.noteOn(note(hex,1,12,49),12);
    if(issue==='chain'){
      assert.equal(s.noteOn(note(hex,1,12,55,95),12).type,'ignored-collected-tone');
      s.noteOff(note(hex,1,15,55,0));
    }
    const at=issue==='late'?46:issue==='gap'?41:25;
    const input=note(hex,1,at,issue==='other pitch'?54:55,issue==='quiet'?79:issue==='equal'?80:120);
    if(issue==='different channel')input.channel=5;
    if(issue==='different string')input.stringHint=5;
    const result=s.noteOn(input,at);
    assert.equal(result.type,'wrong',issue);
    assert.equal(result.trackingSpike,undefined,issue);
  }
});

test('Realtime gives a written early repeat priority over Hex spike filtering',()=>{
  const s=realtime(true,[chord(0),chord(1)]);
  s.noteOn(note(true,0,126),126);
  s.noteOn(note(true,1,130,55,60),130);
  s.noteOff(note(true,1,145,55,0));
  const result=s.noteOn(note(true,1,150,55,120),150);
  assert.equal(result.eventId,'beat1');
  assert.equal(result.type,'correct');
  assert.equal(s.stats().correct,3);
});

test('Hex held unison requires an independent channel for each reattack',()=>{
  const events=[0,1].map(i=>chord(i,{notes:[...chord(i).notes,{id:i+'-4',midi:64,string:1}]}));
  for(const channel of [1,2]){
    const s=realtime(true,events);
    for(let i=0;i<4;i++)s.noteOn(note(true,i,i*10),i*10);
    s.noteOn({...note(true,3,40),channel:1,stringHint:1},40);
    for(let i=0;i<4;i++){
      s.noteOff(note(true,i,130+i,undefined,0));
      s.noteOn(note(true,i,268+i*10),268+i*10);
    }
    s.advance(330,1,330);
    assert.equal(s.stats().supportedHeld,1);
    s.noteOff({...note(true,3,340,64,0),channel,stringHint:channel});
    const r=s.noteOn({...note(true,3,350),channel,stringHint:channel},350);
    assert.equal(r.type,channel===1?'correct':'wrong');
    assert.equal(s.stats().supportedHeld??0,channel===1?0:1);
  }
});

for(const mode of ['collect','together','realtime'])test(mode+' optional one-fret correction is limited to strong, prompt Hex chord replacements',()=>{
  function trial(changes={}){
    const {hex=true,enabled=true,initial=54,duration=17,delay=21,velocity=100,release=true,
      other=false,score={},brief=false}=changes;
    const events=[chord(0,score)],options={filterHexSemitones:enabled,filterHexSpikes:false,ignoreBriefErrors:brief};
    const s=mode==='realtime'?realtime(hex,events,options):new WaitSession(events,{hex,chordMode:mode,...options});
    const play=n=>mode==='realtime'?s.noteOn(n,n.at):s.noteOn(0,n);
    play(note(hex,1,0,initial,70));
    if(release)s.noteOff(note(hex,1,duration,initial,0),0);
    const result=play(note(hex,other?2:1,delay,55,velocity));
    return [s.stats().wrong,result.trackingSpike?.reason];
  }
  for(const opts of [{},{initial:56},{duration:20,delay:25,velocity:98},{duration:15,delay:25}])
    assert.deepEqual(trial(opts),[0,'quick-semitone-correction']);
  for(const opts of [{hex:false},{enabled:false},{initial:53},{duration:20.1},{delay:25.1},
    {duration:10,delay:21},{velocity:97},{release:false},{other:true},{score:{gracePitches:[57]}},
    {score:{mixedTracks:true}},{score:{notes:[chord(0).notes[1]]}},{score:{notes:[...chord(0).notes,{string:5,midi:48,trillMidi:50}]}},
    {score:{notes:[...chord(0).notes,{string:5,midi:48,bendRange:{min:48,max:50}}]}}])
    assert.deepEqual(trial(opts),[1,undefined],JSON.stringify(opts));
  assert.deepEqual(trial({score:{gracePitches:[54],graceStartTimeMs:0,targetEndTimeMs:268}}),
    [0,undefined],'a written grace note stays an ornament');
  assert.deepEqual(trial({brief:true}),[0,undefined],'brief release was already forgiven');
});
