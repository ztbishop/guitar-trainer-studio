import test from 'node:test';
import assert from 'node:assert/strict';
import {RealtimeSession} from '../js/realtime-session.js';
import {WaitController} from '../js/wait-controller.js';
import {tolerancePresets} from '../js/tolerance-presets.js';

const pitches=[45,55,60,64],strings=[6,4,3,2];
function chord(i,extra={}){
  return {id:'c'+i,stringCount:6,startTick:i*480,startTimeMs:i*268,endTimeMs:(i+1)*268,
    notes:pitches.map((midi,j)=>({id:i+'-'+j,midi,string:strings[j]})),...extra};
}
function setup(mode,hex,options={},events=[chord(0),chord(1),chord(2),chord(3)]){
  const config={...tolerancePresets.Chords,hex,heldNoteTolerance:'three',...options};
  const wait=mode==='wait'?new WaitController({acquire(){},hold(){},release(){},finish(){}}):null;
  if(wait){
    wait.configure(events,1920,hex,false,config);
    wait.start();
  }
  const s=wait?.session??new RealtimeSession(events,config);
  s.started=true;
  const emit=(j,at,midi=pitches[j],velocity=105)=>{
    const note={type:velocity?'note-on':'note-off',midi,velocity,at,channel:hex?strings[j]:1,stringHint:hex?strings[j]:null};
    return wait?wait.noteOn(note):velocity?s.noteOn(note,at):s.noteOff(note);
  };
  const bend=(j,at,steps)=>{
    const n={type:'pitch-bend',channel:strings[j],bendValue:Math.round(8192*steps/12),at};
    return wait?wait.noteOn(n):s.pitchBend(n,at,null,true,at);
  };
  const off=(j,at,midi)=>emit(j,at,midi,0);
  const advance=t=>wait?wait.advance(t):s.advance(t,1,t);
  const strum=t=>pitches.forEach((_,j)=>emit(j,t+j*10));
  const extra=(string,at,velocity=60,midi=string===5?49:69)=>{
    const n={type:velocity?'note-on':'note-off',channel:string,stringHint:string,at,midi,velocity};
    return wait?wait.noteOn(n):velocity?s.noteOn(n,at):s.noteOff(n);
  };
  return {s,wait,on:emit,off,bend,advance,strum,extra};
}
const hits=r=>r.slots.filter(z=>z.hit).length;

// A rolled chord finishes on the bass. Two earlier pitches and the
// bass then briefly drop out and return before the next stroke.
function rollingReturns(hex,mode,delay=39,options={}){
  const h=setup('wait',hex,{mode,windowMs:200,...options});
  h.on(2,0);h.on(3,2);h.on(1,14);h.off(2,27);h.on(0,35);
  h.on(2,delay);h.off(0,42);h.off(1,42);h.on(0,49);h.on(1,14+delay);
  return h;
}

for(const hex of [true,false])for(const mode of ['collect','together']){
  const label='Wait '+(hex?'Hex ':'Poly ')+mode;
  test(label+' keeps matching returns around the bass on one stroke',()=>{
    for(const delay of [39,40]){
      const h=rollingReturns(hex,mode,delay);
      const r=h.s.records[1];
      assert.equal(hits(r),3);
      assert.ok(r.slots.filter(s=>s.hit).every(s=>s.attackInput.rapidRepeat));
      h.advance(260);
      assert.equal(h.wait.index,1);
      assert.equal(h.s.stats().supportedHeld,0);
      assert.equal(h.s.stats().retries,0);
      for(let j=0;j<4;j++)h.off(j,265+j);
      h.strum(280);
      assert.equal(h.wait.index,2);
      assert.deepEqual(r.slots.map(s=>s.hitAt).sort((a,b)=>a-b),[280,290,300,310]);
      assert.equal(h.s.stats().wrong,0);
    }
  });
  test(label+' keeps isolated picks and limits the extension to grouped returns within 40 ms',()=>{
    for(const h of [rollingReturns(hex,mode,41),rollingReturns(hex,mode,39,{groupChordStrums:false})]){
      assert.equal(h.s.records[1].slots.filter(s=>s.attackInput?.rapidRepeat).length,1);
    }
    const h=setup('wait',hex,{mode});
    h.strum(0);h.off(0,27);h.on(0,39);
    assert.equal(hits(h.s.records[1]),1);
    assert.equal(h.s.records[1].slots.find(s=>s.hit).attackInput.rapidRepeat,undefined);
    const full=rollingReturns(hex,mode);
    full.off(3,55);full.on(3,60);
    assert.equal(full.wait.index,2);
    assert.equal(full.s.stats().supportedHeld,0);
  });
  test(label+' needs a separate rapid pitch to corroborate a 39 ms return on a triad',()=>{
    for(const issue of ['none','gap','no anchor','late','break']){
      const events=[0,1,2].map(i=>chord(i,{notes:chord(i).notes.slice(0,3),
        practiceBreakBefore:i===1 && issue==='break'}));
      const h=setup('wait',hex,{mode},events);
      h.on(0,0);h.on(1,5);
      if(issue==='late')h.on(2,18);
      h.off(0,issue==='gap'?23:27);
      if(issue!=='late')h.on(2,30);
      if(issue!=='no anchor'){h.off(2,34);h.on(2,38);}
      h.on(0,39);
      h.advance(270);
      assert.equal(h.wait.index,issue==='none'||issue==='break'?1:2,issue);
      assert.equal(h.s.stats().retries,issue==='break' && mode==='together'?1:0,issue);
    }
  });
  test(label+' advances on each fresh fast single, dyad and full chord',()=>{
    for(const size of [1,2,4])for(const interval of [20,30,31,39,40,41,60,100]){
      const events=Array.from({length:9},(_,i)=>chord(i,{notes:chord(i).notes.slice(0,size)}));
      const h=setup('wait',hex,{mode},events);
      for(let i=0;i<8;i++){
        const t=i*interval;
        for(let j=0;j<size;j++)h.on(j,t+j);
        assert.equal(h.wait.index,i+1);
        for(let j=0;j<size;j++)h.off(j,t+interval-6+j);
      }
      assert.equal(h.s.stats().supportedHeld,0);
      assert.equal(h.s.stats().wrong,0);
    }
  });
}

test('Realtime Poly compares a lone attack after a gap with the previous actual strum',()=>{
  for(const next of [538,551,553,700]){
    const h=setup('realtime',false);
    h.strum(150);
    h.advance(536);
    h.on(0,next);h.advance(next+65);
    assert.equal(hits(h.s.records[1]),0);
    // With the first strum 150 ms late, the expected repeats are at 418 and 686.
    assert.equal(hits(h.s.records[2]),next<552?1:4);
    if(next===538){
      h.on(3,700);h.advance(765);
      assert.equal(hits(h.s.records[2]),4,'a separate later attack can still confirm the repeat');
    }
  }
});

test('Realtime Poly preserves grouped chord pitches through small wheel fluctuations only',()=>{
  for(const [range,wheel,expected] of [[12,24,4],[12,-170,4],[12,-171,3],[48,43,3],[48,42,4],[2,1024,3],[0,1,3]]){
    const h=setup('realtime',false,{pitchBendRange:range});
    for(let j=0;j<4;j++)h.s.noteOn({midi:pitches[j],channel:j+2,at:j*10,velocity:95},j*10);
    for(const [at,bendValue] of [[70,wheel],[80,0],[90,2]]){
      h.s.pitchBend({channel:4,at,bendValue},at,null,true,at);
    }
    h.advance(280);
    assert.equal(hits(h.s.records[1]),0,'wheel messages never count as a strum');
    h.on(0,300);h.advance(360);
    assert.equal(hits(h.s.records[1]),expected,[range,wheel].join('/'));
  }
});

test('Realtime Poly wheel drift cannot restore released keys or hide a sustained wrong fret',()=>{
  for(const issue of ['released','wrong','disabled','shared bend']){
    const h=setup('realtime',false,{groupChordStrums:issue!=='disabled'});
    h.strum(0);
    if(issue==='released')h.off(3,80);
    const bendValue=issue==='shared bend'?683:24;
    h.s.pitchBend({channel:1,at:100,bendValue},100,null,true,100);
    h.on(0,300);
    if(issue==='wrong')h.on(3,310,65);
    h.advance(420);
    assert.equal(hits(h.s.records[1]),['released','wrong'].includes(issue)?3:1,issue);
    assert.equal(h.s.stats().wrong,issue==='wrong'?1:0,issue);
  }
});

// Reorder the last string of a strum so the two observed interruptions
// occur just AFTER Wait selects the next identical chord.
function waitReturn(mode,kind,issue='clean'){
  const next=chord(1,{practiceBreakBefore:issue==='break',mixedTracks:issue==='mixed'});
  if(issue==='changed')next.notes[0].midi++;
  const h=setup('wait',true,{mode,windowMs:200,ignoreBriefErrors:issue!=='counted',minErrorMs:30,
    filterHexSpikes:issue!=='spikes off',groupChordStrums:issue!=='grouping off'},
    [chord(0),next,chord(2,{isPercussive:true}),chord(3)]);
  const j=kind==='wheel'?2:3,m=pitches[j];
  h.on(0,0);h.on(1,3);h.on(j===2?3:2,6);
  h.on(j,9,m,kind==='wheel'?52:33);
  assert.equal(h.wait.index,1);
  if(kind==='wheel'){
    h.bend(j,16,issue==='large'?-1:-0.507);
    assert(!h.s.held.has('3:60'));
    if(issue!=='no off')h.off(j,25);
    if(issue!=='still bent')h.bend(j,27,-0.44);
  }else{
    h.off(j,24);
    h.on(j,28,65,56);h.off(j,issue==='long'?34:33,65);
  }
  if(issue==='pause')h.s.clearInputEvidence();
  const t=issue==='late'?90:kind==='wheel'?29:37;
  if(issue==='new stroke')h.on(0,t-1);
  const result=h.on(j,t,m,issue==='weak'?50:114);
  return {...h,result,j,t};
}
for(const mode of ['collect','together']){
  for(const kind of ['wheel','brief-neighbor']){
    test('Wait '+mode+' keeps a confirmed '+kind+' return with the finished stroke',()=>{
      const h=waitReturn(mode,kind);
      h.advance(250);
      assert.equal(h.wait.index,1);
      assert.equal(hits(h.s.records[1]),0);
      assert.equal(h.s.stats().retries,0);
      assert.equal(h.s.stats().wrong,0);
      assert.equal(h.result.eventId,'c0');
      assert.equal(h.result.trackingSpike.interruption,kind);
      assert.equal(h.s.records[0].slots[h.j].heldRefresh.at,h.t);
      // Another string genuinely starts a repeat. The refreshed string
      // can support it, but the X still requires its own new attack.
      h.on(0,268);h.advance(468);
      assert.equal(h.wait.index,2);
      assert.equal(h.s.records[1].slots[h.j].originAt,h.t);
      h.on(1,536,57);assert.equal(h.wait.index,3);
    });
    test('Wait '+mode+' requires evidence for the '+kind+' return',()=>{
      for(const issue of ['break','changed','mixed','new stroke','spikes off','grouping off','weak','pause','late',
        ...(kind==='wheel'?['large','still bent','no off']:['long','counted'])]){
        const h=waitReturn(mode,kind,issue);
        assert.equal(h.result.trackingSpike?.interruption,undefined,issue);
        assert.equal(h.result.eventId,'c1',issue);
        assert.equal(h.s.records[0].slots[h.j].heldRefresh,undefined,issue);
        if(issue==='new stroke'){
          for(let j=1;j<4;j++)if(j!==h.j)h.on(j,h.t+j);
          assert.equal(h.wait.index,2,issue);
          assert.equal(h.s.stats().supportedHeld,0,issue);
        }
      }
    });
  }
  test('Wait '+mode+' keeps a short release through a small wheel update and accepts a genuine fast chord',()=>{
    for(const full of [false,true]){
      const h=setup('wait',true,{mode,windowMs:200});
      h.strum(0);h.off(3,42);h.bend(3,43,-0.13);h.on(3,48);
      if(full)for(let j=0;j<3;j++){h.off(j,51+j);h.on(j,52+j);}
      assert.equal(h.wait.index,full?2:1);
      h.advance(260);assert.equal(h.wait.index,full?2:1);
      assert.equal(h.s.stats().supportedHeld,0);
    }
  });
  test('Wait '+mode+' a second immediate return cannot borrow a chord or block the next strum',()=>{
    for(const kind of ['wheel','brief-neighbor','rapid']){
      const h=kind==='rapid'?setup('wait',true,{mode}):waitReturn(mode,kind);
      if(kind==='rapid'){h.strum(0);h.off(3,42);h.on(3,48);}
      const j=h.j??3,t=h.t??48;
      h.off(j,t+4);h.on(j,t+10);
      h.advance(260);
      assert.equal(h.wait.index,1,kind);
      assert.equal(h.s.stats().supportedHeld,0,kind);
      h.strum(268);assert.equal(h.wait.index,2,kind);
      assert.equal(h.s.stats().wrong,0,kind);
    }
  });
}

test('Realtime a tiny wheel excursion preserves only a confirmed re-key, never held credit',()=>{
  for(const issue of ['clean','big bend','stays bent','late','no off','pause','quiet','no support','disabled']){
    const h=setup('realtime',true,{filterHexSpikes:issue!=='disabled'});
    h.on(2,0,60,52);
    if(issue!=='no support')h.on(3,3);
    h.bend(2,7,issue==='big bend'?-1:-0.507);
    assert(!h.s.held.has('3:60'),issue);
    if(issue==='pause')h.s.pauseEvidence();
    const end=issue==='late'?22:16;
    if(issue!=='no off')h.off(2,end);
    if(issue!=='stays bent')h.bend(2,end+2,-0.44);
    const result=h.on(2,end+4,60,issue==='quiet'?50:82);
    h.advance(140);
    assert.equal(h.s.stats().wrong,issue==='clean'?0:1,issue);
    if(issue==='clean'){
      assert.equal(result.trackingSpike.interruption,'wheel');
      assert.equal(h.s.records[0].slots[2].heldRefresh.at,20);
    }
  }
});
test('Realtime a separately forgiven transient can preserve one stronger chord re-key',()=>{
  for(const issue of ['clean','counted','spike off','no grouping','pause','too long','not adjacent',
    'intervening','weak','gap','wrong stays on','no support']){
    const h=setup('realtime',true,{ignoreBriefErrors:issue!=='counted',minErrorMs:30,
      filterHexSpikes:issue!=='spike off',groupChordStrums:issue!=='no grouping'});
    h.on(3,0,64,33);
    if(issue!=='no support')h.on(2,5);
    h.off(3,15);
    const pitch=issue==='not adjacent'?66:65;
    h.on(3,19,pitch,56);
    if(issue!=='wrong stays on')h.off(3,issue==='too long'?25:24,pitch);
    if(issue==='pause')h.s.pauseEvidence();
    if(issue==='intervening'){h.on(3,25,65,38);h.off(3,27,65);}
    const result=h.on(3,issue==='gap'?35:28,64,issue==='weak'?55:114);
    h.advance(120);
    if(issue!=='clean'){
      assert(h.s.stats().wrong>=1,issue);
      assert.equal(result.trackingSpike,undefined,issue);
      continue;
    }
    assert.equal(h.s.stats().wrong,0);
    assert.equal(result.trackingSpike.interruption,'brief-neighbor');
    assert.equal(h.s.records[0].briefErrorDecisions[0].type,'ignored-brief-off-target');
    h.on(0,268);h.on(1,276);h.on(2,283);h.advance(348);
    assert.equal(h.s.records[1].slots[3].originAt,28);
  }
});

test('Realtime uses a played X and a full stroke to confirm a soft interior string on the next repeat',()=>{
  for(const issue of ['clean','still down','one fret','late timer','fast close','faint','short','outer',
    'silence','quiet prior','no prior','different channel','different pitch','irregular','early',
    'single X','late X tail','no X','pause after X','break','wrong','released','two','off','internal','prior incomplete']){
    const events=[chord(0,{isPercussive:true}),chord(1,{practiceBreakBefore:issue==='break'}),chord(2),chord(3)];
    const h=setup('realtime',true,{heldNoteTolerance:issue==='two'?'two':'three',
      groupChordStrums:issue!=='off',extraStringTolerance:issue==='internal'?'internal':'all'},events);
    if(issue!=='no X'){
      h.on(0,0,46);
      if(issue!=='single X')h.on(2,issue==='late X tail'?100:16,61);
      h.off(0,112,46);
      if(issue!=='single X')h.off(2,113,61);
      if(issue==='pause after X')h.s.pauseEvidence();
    }
    if(issue!=='prior incomplete')h.on(0,268);
    const string=issue==='outer'?1:5;
    const priorString=issue==='different channel'?1:string;
    if(issue!=='no prior')h.extra(priorString,268,issue==='quiet prior'?18:79,49);
    h.on(1,274);h.on(2,283);h.on(3,292);
    if(issue!=='no prior')h.extra(priorString,332,0,49);
    const t=issue==='irregular'?581:issue==='early'?490:536;
    const midi=issue==='one fret'?48:issue==='different pitch'?47:49;
    if(issue!=='silence')h.extra(string,t,issue==='faint'?6:16,midi);
    if(issue==='wrong')h.on(2,t+9,61);
    if(issue==='released')h.off(3,t+15);
    if(!['still down','silence'].includes(issue))h.extra(string,t+(issue==='short'?39:50),0,midi);
    if(issue==='fast close')h.s.advance(804,1,t+85);
    else h.advance(issue==='late timer'?851:804);
    const r=h.s.records[2],ok=['clean','still down','one fret','late timer','fast close'].includes(issue);
    assert.equal(Boolean(r.ringingStroke?.timedFromRake),ok,issue);
    assert.equal(hits(r),ok?4:0,issue);
    if(ok)assert.equal(h.s.feedbackHistory()[2].supportedHeldNotes.length,4);
    if(issue==='no X')assert.equal(hits(h.s.records[0]),0);
    if(issue==='wrong')assert.equal(h.s.stats().wrong,1);
    h.advance(1072);assert.equal(hits(h.s.records[3]),0,issue);
  }
});

test('Realtime keeps a short corrected re-key and the rest of its strum on one beat',()=>{
  for(const support of ['before','after','absent']){
    const h=setup('realtime',true);
    h.on(1,125,53,50);h.bend(1,128,1.89);
    if(support==='before')h.on(3,140);
    h.off(1,148,53);h.bend(1,149,0.12);
    const repeat=h.on(1,151);
    assert.equal(repeat.eventId,'c0');
    assert.equal(h.s.stats().wrong,support==='before'?0:1);
    if(support==='absent'){
      h.advance(260);assert.equal(h.s.stats().wrong,1);
      continue;
    }
    if(support==='after')h.on(3,154);
    h.on(2,157);h.on(0,164);
    assert.equal(h.s.records[0].trackingSpikes.length,1);
    assert.deepEqual(h.s.records.map(hits),[4,0,0,0]);
    h.strum(380);
    assert.deepEqual(h.s.records.map(hits),[4,4,0,0]);
    assert.equal(h.s.stats().wrong,0);
  }
});
test('Realtime does not erase a distinct, weak or unsupported second pluck',()=>{
  for(const issue of ['long','weak','late','bent','unconfirmed','filter off','grouping off']){
    const h=setup('realtime',true,{filterHexSpikes:issue!=='filter off',groupChordStrums:issue!=='grouping off'});
    h.on(1,0,55,65);
    h.off(1,issue==='long'?31:24);
    if(issue==='bent')h.bend(1,32,1);
    h.on(1,issue==='late'?46:35,55,issue==='weak'?60:105);
    h.on(2,issue==='unconfirmed'?96:52);h.advance(135);
    assert.equal(h.s.stats().wrong,1,issue);
    assert.equal(h.s.records[0].trackingSpikes,undefined,issue);
  }
});

for(const mode of ['wait','realtime']){
  test(mode+' two separate unwritten strings can time one fully ringing repeat, never two',()=>{
    const h=setup(mode,true);
    h.strum(0);h.extra(5,268);h.extra(1,277);h.extra(5,322,0);h.extra(1,336,0);
    h.advance(357);assert.equal(hits(h.s.records[1]),0);
    h.advance(h.wait?358:536);
    assert.equal(hits(h.s.records[1]),4);
    const result=h.s.feedbackHistory()[1];
    assert.deepEqual(result.ringingStroke,{at:268,strings:[5,1]});
    assert.equal(result.supportedHeldNotes.length,4);
    if(h.wait)assert.equal(h.wait.index,2);
    h.extra(5,539);h.extra(1,553);h.advance(804);
    assert.equal(hits(h.s.records[2]),0);
    assert.equal(h.s.stats().wrong,0);
  });
  test(mode+' guards against accidental brushes and unavailable ringing pitches',()=>{
    for(const issue of ['release','pause','change','break','off','internal','two','prior wrong','wrong',
      'weak','short','same','spread','too many','single','early','pitch change','prior incomplete']){
      const events=[chord(0),chord(1,{practiceBreakBefore:issue==='break'}),chord(2)];
      if(issue==='change')events[1].notes[1].midi++;
      const h=setup(mode,true,{groupChordStrums:issue!=='off',extraStringTolerance:issue==='internal'?'internal':'all',
        heldNoteTolerance:issue==='two'?'two':'three'},events);
      if(issue==='prior wrong')h.on(0,0,46);
      if(issue==='prior incomplete'){h.on(0,0);h.on(1,10);h.on(2,20);}
      else h.strum(5);
      if(issue==='early'){h.extra(5,150);h.extra(1,156);}
      else {
        if(issue==='pause')h.s.clearInputEvidence();
        if(issue==='pitch change')h.bend(2,225,1);
        h.extra(5,268,issue==='weak'?9:50);
        if(issue!=='single')h.extra(issue==='same'?5:1,issue==='spread'?329:279);
        if(issue==='release')h.off(3,289);
        if(issue==='wrong')h.on(3,290,65);
        if(issue==='too many')h.extra(1,291);
        if(issue==='short')h.extra(5,308,0);
      }
      h.advance(363);h.advance(536);
      assert.equal(h.s.records[1].ringingStroke,undefined,issue);
      assert.equal(hits(h.s.records[1]),0,issue);
    }
  });
  test(mode+' only a timed, repeated, distinct interior pulse can stand alone in Realtime',()=>{
    for(const issue of ['clean','different pitch','no prior pulse','too quiet','too short','too long',
      'still on','outside','late','released','fresh','off beat','irregular pulse']){
      const h=setup(mode,true);
      const string=issue==='outside'?1:5;
      h.on(0,0);
      if(issue!=='no prior pulse')h.extra(string,9);
      h.on(1,12);h.on(2,21);h.on(3,32);
      if(issue!=='no prior pulse')h.extra(string,53,0);
      const t=issue==='off beat'?380:issue==='irregular pulse'?318:285,midi=issue==='different pitch'?50:undefined;
      h.extra(string,t,issue==='too quiet'?29:59,midi);
      if(issue==='fresh')h.on(1,t+18);
      if(issue!=='still on')h.extra(string,t+(issue==='too short'?39:issue==='too long'?101:60),0,midi);
      if(issue==='released')h.off(3,t+68);
      h.advance(issue==='late'?700:536);
      const r=h.s.records[1],expected=!h.wait && issue==='clean';
      assert.equal(Boolean(r.ringingStroke),expected,issue);
      if(issue==='fresh')assert.equal(r.slots[1].evidence,'attack');
      else assert.equal(hits(r),expected?4:0,issue);
    }
  });
}
test('Wait gives real notes priority and keeps the next X separate from late plucks',()=>{
  for(const issue of ['late pluck','on boundary','together']){
    const h=setup('wait',true,{mode:issue==='together'?'together':'collect'},[chord(0),chord(1),chord(2,{isPercussive:true}),chord(3)]);
    h.strum(0);h.extra(5,268);h.extra(1,277);
    if(issue==='on boundary')h.on(2,358);
    h.advance(360);
    if(issue==='late pluck'){
      assert.equal(h.wait.index,2);
      assert.equal(h.on(2,370).replacedHeld,true);
      assert.equal(hits(h.s.records[2]),0);
      assert.equal(h.on(1,536).eventId,'c2');
    }else{
      assert.equal(h.wait.index,1);
      assert.equal(h.s.records[1].ringingStroke,undefined);
    }
  }
});

test('Wait uses the played X and two matching short interior pulses only with a complete ringing shape',()=>{
  for(const issue of ['clean','soft','late pluck','short','too soft','still down','too long','pitch drift',
    'off beat','soft off beat','no pulse','quiet prior','one X string','no X','rest','break','unequal',
    'together','released','wrong','fresh','paused','paused after X','off','two','strict','outer']){
    const events=[0,1,2,3].map(i=>chord(i,{endTick:(i+1)*480,isPercussive:i===3 || (i===0 && issue!=='no X')}));
    if(issue==='rest')events[1].endTick--;
    if(issue==='break')events[1].practiceBreakBefore=true;
    if(issue==='unequal')events[0].startTick--;
    const h=setup('wait',true,{mode:issue==='together'?'together':'collect',
      groupChordStrums:issue!=='off',heldNoteTolerance:issue==='two'?'two':'three',
      extraStringTolerance:issue==='strict'?'internal':'all'},events);
    if(issue==='no X')h.strum(0);
    else{
      h.on(0,0,44);
      if(issue!=='one X string')h.on(2,15,59);
      h.off(0,43,44);h.off(2,52,59);
    }
    if(issue==='paused after X')h.s.clearInputEvidence();
    const string=issue==='outer'?1:5;
    h.on(0,254);
    if(issue!=='no pulse')h.extra(string,268,issue==='quiet prior'?35:88);
    h.on(1,274);h.on(2,284);h.on(3,294);
    if(issue!=='no pulse')h.extra(string,336,0);
    const t=issue==='off beat'?585:issue==='soft off beat'?567:536;
    const midi=issue==='pitch drift'?48:undefined;
    h.extra(string,t,issue==='too soft'?9:issue.startsWith('soft')?10:51,midi);
    if(issue==='wrong')h.on(0,t+10,44);
    if(issue==='released')h.off(1,t+15);
    if(issue==='paused')h.s.clearInputEvidence();
    if(issue!=='still down')h.extra(string,t+(issue==='short'?29:issue==='too long'?101:issue==='soft'?33:65),0,midi);
    if(issue==='fresh')h.on(0,t+90);
    h.advance(t+110);
    const ok=['clean','soft','late pluck'].includes(issue);
    assert.equal(Boolean(h.s.records[2].ringingStroke),ok,issue);
    if(ok){
      assert.equal(h.wait.index,3);
      assert.equal(h.s.feedbackHistory()[2].supportedHeldNotes.length,4);
      if(issue==='late pluck')assert.equal(h.on(2,t+120).replacedHeld,true);
      assert.equal(hits(h.s.records[3]),0);
      assert.equal(h.on(1,t+265).eventId,'c3');
    }
    if(issue==='fresh')assert.equal(h.s.records[2].slots[0].evidence,'attack');
  }
});

test('Wait consolidates a faint outer-string retrigger only alongside a strong timed skipped string',()=>{
  for(const issue of ['clean','spikes off','loud','delayed','same pitch','wide','unreleased','missing',
    'four signals','weak','pitch drift','no anchor','wrong','released','late','together']){
    const events=[0,1,2,3].map(i=>chord(i,{endTick:(i+1)*480,isPercussive:i===3}));
    if(issue==='no anchor')events[0].notes[1].midi++;
    const h=setup('wait',true,{filterHexSpikes:issue!=='spikes off',mode:issue==='together'?'together':'collect'},events);
    h.strum(0);
    for(let j=0;j<4;j++)h.off(j,195+j);
    h.on(0,265);h.extra(5,271,66);h.on(1,275);h.on(2,284);h.on(3,296);h.extra(5,337,0);
    const t=issue==='late'?610:536;
    h.extra(1,t-49,issue==='loud'?45:15,68);
    const next=issue==='same pitch'?68:issue==='wide'?71:69;
    h.extra(1,t-(issue==='delayed'?10:22),10,next);
    if(issue!=='unreleased')h.extra(1,t-4,0,next);
    const midi=issue==='pitch drift'?48:49;
    if(issue!=='missing')h.extra(5,t,issue==='weak'?30:74,midi);
    if(issue==='wrong')h.on(0,t+5,44);
    if(issue==='released')h.off(2,t+10);
    if(issue==='four signals')h.extra(1,t+12,15);
    if(issue!=='missing')h.extra(5,t+69,0,midi);
    h.advance(t+89);
    assert.equal(h.s.records[2].ringingStroke,undefined,issue);
    h.advance(t+90);
    assert.equal(Boolean(h.s.records[2].ringingStroke),issue==='clean',issue);
    if(issue==='clean'){
      assert.deepEqual(h.s.records[2].ringingStroke.strings,[1,5]);
      assert.equal(h.on(1,t+245).eventId,'c3');
    }
  }
});

test('Realtime permits one weak or adjacent interior pulse with a strong prior, never a missing pitch',()=>{
  for(const issue of ['soft','up','down','both','wider','prior soft','prior short','short','off beat','released',
    'wrong','after close','before close','stale','paused','no clock','compensated']){
    const h=setup('realtime',true,{latencyMs:issue==='compensated'?30:0});
    h.on(0,0);h.extra(5,6,issue==='prior soft'?45:80);h.on(1,12);h.on(2,18);h.on(3,26);
    h.extra(5,issue==='prior short'?50:75,0);
    const t=issue==='off beat'?320:286;
    const midi=issue==='up'||issue==='both'?50:issue==='down'?48:issue==='wider'?51:49;
    h.extra(5,t,['up','down','wider'].includes(issue)?55:32,midi);
    if(issue==='wrong')h.on(0,t+15,44);
    if(issue==='released')h.off(1,t+20);
    h.extra(5,t+(issue==='short'?49:70),0,midi);
    if(['after close','before close','stale','paused','no clock','compensated'].includes(issue)){
      if(issue==='paused')h.s.setRunning(false,500);
      const at=issue==='before close'?535:issue==='stale'?597:550;
      h.s.noteOff({type:'note-off',at,channel:6,stringHint:6,midi:45},undefined,issue==='no clock'?null:at);
      assert.equal(h.s.records[1].finalized,false,issue);
    }
    h.advance(610);
    const ok=['soft','up','down','after close'].includes(issue);
    assert.equal(hits(h.s.records[1]),ok?4:0,issue);
    assert.equal(Boolean(h.s.records[1].ringingStroke),ok,issue);
    if(ok)assert.equal(h.s.feedbackHistory()[1].supportedHeldNotes.length,4);
  }
});
for(const hex of [true,false])for(const mode of ['collect','together']){
  test(`Wait ${hex?'Hex':'Poly'} ${mode} moves on before X with three clean notes and charges the missing fourth`,()=>{
    for(const issue of ['clean','fourth','wrong','short','spread','only two','off','strict','one','no X','break',
        'different','mixed',...(!hex?['unison']:[])]){
      const events=[chord(0),chord(1),chord(2,{isPercussive:issue!=='no X',practiceBreakBefore:issue==='break'}),chord(3)];
      if(!hex)for(const e of events){delete e.stringCount;e.notes.forEach(n=>delete n.string);}
      if(issue==='unison')events[1].notes.push({id:'doubling',midi:60});
      if(issue==='different')events[1].notes[3].midi++;
      if(issue==='mixed')events[1].mixedTracks=true;
      const h=setup('wait',hex,{mode,windowMs:200,ringingBeforeRake:issue!=='off',
        groupChordStrums:issue!=='strict',heldNoteTolerance:issue==='one'?'one':'two'},events);
      h.strum(0);h.off(0,220);h.off(1,230);h.off(2,240);h.off(3,250);
      h.on(0,268);h.on(1,282);
      if(issue!=='only two')h.on(2,issue==='spread'?349:296);
      if(issue==='wrong')h.on(3,315,65);
      if(issue==='short')h.off(2,355);
      h.advance(467);assert.equal(h.wait.index,1,issue);
      if(issue==='fourth')h.on(3,468);
      h.advance(468);
      assert.equal(h.wait.index,['clean','fourth'].includes(issue)?2:1,issue);
      assert.equal(h.s.stats().missed,issue==='clean'?1:0,issue);
      if(issue==='clean'){
        assert.equal(h.s.feedbackHistory()[1].outcome,'partial-before-rake');
        assert.equal(h.s.stats().correct,7);
        h.advance(535);assert.equal(hits(h.s.records[2]),0);
        assert.equal(h.on(1,536).eventId,'c2');
      }
    }
  });
}
for(const mode of ['wait','realtime']){
  test(mode+' a repeated six-note chord needs two new attacks with Four or one with Five',()=>{
    for(const hex of [true,false])for(const [choice,required] of [['three',3],['four',2],['five',1]]){
      for(const count of [0,1,2,3]){
        const events=[0,1,2].map(i=>chord(i,{notes:[45,50,55,60,64,69].map((midi,j)=>({id:i+'-'+j,midi,string:6-j}))}));
        const h=setup(mode,hex,{heldNoteTolerance:choice},events);
        const pick=(j,at)=>{
          const {midi,string}=events[0].notes[j];
          const n={type:'note-on',velocity:98,channel:hex?string:1,stringHint:hex?string:null,midi,at};
          if(h.wait)h.wait.noteOn(n);else h.s.noteOn(n,at);
        };
        for(let j=0;j<6;j++)pick(j,j*8);
        for(let j=0;j<count;j++)pick([0,4,3][j],268+j*18);
        h.advance(368);
        assert.equal(hits(h.s.records[1]),count>=required?6:count,choice+' '+count);
        assert.equal(h.s.stats().wrong,0);
      }
    }
  });
  test(mode+' verifies each ringing Hex string across one X and still requires the next stroke',()=>{
    for(const issue of ['unchanged','X refresh','cut','wrong','bend','changed','break','skip','Poly','off','strict','silent','no X','pause','wrong X pitch','other string']){
      const events=[chord(0),chord(1,{isPercussive:true,practiceBreakBefore:issue==='break'}),chord(2),chord(3)];
      if(issue==='changed')events[2].notes[2].midi=62;
      const h=setup(mode,issue!=='Poly',{heldNoteTolerance:issue==='off'?'off':'three',
        groupChordStrums:issue!=='strict',partialAfterRake:false},events);
      h.strum(0);
      if(issue!=='no X')h.on(0,268,46);
      if(issue==='skip')h.s.records[1].skipped=true;
      if(issue==='X refresh'){
        h.off(3,275);h.on(3,283);h.bend(3,300,0.1);
      }
      if(issue==='wrong X pitch')h.on(3,280,65);
      if(issue==='other string'){h.off(3,275);h.on(2,280,64);}
      if(issue==='cut')h.off(2,320);
      if(issue==='bend'){h.bend(2,325,1);h.bend(2,330,0);}
      if(issue==='pause')h.s.clearInputEvidence();
      h.advance(510);
      assert.equal(hits(h.s.records[2]),0);
      if(issue!=='silent')h.on(0,536);
      if(issue==='wrong')h.on(3,546,65);
      h.advance(636);
      const r=h.s.records[2];
      assert.equal(hits(r)===4,['unchanged','X refresh'].includes(issue),issue);
      if(issue==='cut'||issue==='bend')assert(!r.slots[2].hit);
      if(issue==='wrong X pitch'||issue==='other string')assert(!r.slots[3].hit);
      if(issue==='wrong'){assert(!r.slots[3].hit);assert.equal(h.s.stats().wrong,1);}
      if(issue==='silent')assert.equal(hits(r),0);
      if(issue==='no X' && !h.wait)assert.equal(hits(h.s.records[1]),0);
    }
  });
  test(mode+' a repeated shape after X needs the same string and a distinct strum',()=>{
    const events=[chord(0),chord(1,{isPercussive:true}),chord(2),chord(3)];
    const h=setup(mode,true,{partialAfterRake:true},events);
    h.strum(0);h.on(0,268,46);
    h.on(1,280);h.on(2,292);
    h.advance(510);
    assert.equal(hits(h.s.records[2]),0);
    h.on(0,536);h.on(1,547);h.on(2,558);
    h.advance(mode==='wait'?750:636);
    assert.equal(h.s.records[2].slots[3].evidence,'held');
    assert.equal(h.s.stats().missed,0);
  });
}
for(const hex of [true,false]){
  const input=hex?'Hex':'Poly';
  for(const mode of ['wait','realtime']){
    test(input+' '+mode+' one fresh attack carries three active pitches, silence cannot advance',()=>{
      const h=setup(mode,hex);
      h.strum(0);h.on(1,268);h.advance(362);
      assert.equal(h.s.stats().correct,8);
      assert.equal(h.s.stats().supportedHeld,3);
      h.advance(800);
      assert.equal(h.s.stats().correct,8);
      if(h.wait)assert.equal(h.wait.index,2);
    });
    test(input+' '+mode+' grouping honors limits, breaks, wrong pitches and interrupted evidence',()=>{
      for(const issue of ['off','two','break','wrong','released','pause','change']){
        const events=[chord(0),chord(1,{practiceBreakBefore:issue==='break'}),chord(2)];
        if(issue==='change')events[1].notes[3].midi=65;
        const h=setup(mode,hex,{heldNoteTolerance:['off','two'].includes(issue)?issue:'three',filterScoreRange:false},events);
        h.strum(0);
        if(issue==='released')h.off(3,245);
        if(issue==='pause')h.s.clearInputEvidence();
        h.on(1,268);
        if(issue==='wrong')h.on(3,280,65);
        h.advance(370);
        assert(hits(h.s.records[1])<4,issue);
        if(h.wait)assert.equal(h.wait.index,1,issue);
        if(issue==='wrong')assert.equal(h.s.stats().wrong,1);
      }
    });
  }
  test(input+' Wait late plucks replace borrowed notes once without spending a chord or X',()=>{
    for(const isPercussive of [true,false]){
      const h=setup('wait',hex,{},[chord(0),chord(1),chord(2,{isPercussive}),chord(3)]);
      h.strum(0);h.on(0,268);
      h.advance(357);assert.equal(h.wait.index,1);
      h.advance(358);assert.equal(h.wait.index,2);
      h.off(3,365);
      const late=h.on(3,370);
      assert.equal(late.replacedHeld,true);
      assert.equal(h.s.stats().supportedHeld,2);
      assert.equal(h.s.stats().wrong,0);
      assert.equal(hits(h.s.records[2]),0);
      assert.equal(h.on(3,536).eventId,'c2');
    }
  });
  test(input+' Wait preserves Together timing and the ungrouped option',()=>{
    for(const [options,deadline] of [[{mode:'together',windowMs:200},468],[{groupChordStrums:false},418]]){
      const h=setup('wait',hex,options);
      h.strum(0);h.on(0,268);
      h.advance(deadline-1);assert.equal(h.wait.index,1);
      h.advance(deadline);assert.equal(h.wait.index,2);
    }
  });
  test(input+' Realtime counts only supported pitches even across an incomplete repeat',()=>{
    const h=setup('realtime',hex);
    h.strum(0);h.off(3,240);h.on(1,268);h.advance(333);
    assert.equal(hits(h.s.records[1]),3);
    assert.equal(h.s.lastFeedback.complete,false);
    assert.equal(h.s.stats().supportedHeld,2);
    h.on(3,536);h.advance(605);
    assert.equal(hits(h.s.records[2]),4);
    assert.equal(h.s.stats().missed,1);
    assert.equal(h.s.stats().wrong,0);
  });
  test(input+' Realtime keeps ringing evidence across one missed repeat without crediting silence',()=>{
    for(const issue of ['none','released','two misses','break','wrong','changed','off','limit','pause']){
      const events=[chord(0),chord(1,{practiceBreakBefore:issue==='break'}),chord(2),chord(3)];
      if(issue==='changed')events[0].notes[3].midi=65;
      const h=setup('realtime',hex,{groupChordStrums:issue!=='off',filterScoreRange:false,
        heldNoteTolerance:issue==='limit'?'two':'three'},events);
      h.strum(0);
      if(issue==='released')h.off(3,300);
      if(issue==='wrong')h.on(2,300,62);
      if(issue==='pause')h.s.pauseEvidence();
      const i=issue==='two misses'?3:2;
      h.advance(i*268);
      h.on(0,i*268);h.advance(i*268+65);
      assert.equal(hits(h.s.records[1]),0,issue);
      assert.equal(h.s.records[1].slots.filter(s=>s.missed).length,4,issue);
      assert.equal(hits(h.s.records[i]),issue==='none'?4:issue==='released'?3:1,issue);
    }
  });
  test(input+' Realtime checks ringing notes due before the boundary even if the timer runs just after',()=>{
    for(const issue of ['on time','between ticks','long stall','released','disabled']){
      const h=setup('realtime',hex,{groupChordStrums:issue!=='disabled'});
      h.strum(0);
      h.on(0,440);
      h.advance(490);
      if(issue==='released')h.off(3,495);
      h.advance(issue==='on time'?500:issue==='long stall'?650:540);
      assert.equal(hits(h.s.records[1]),['on time','between ticks'].includes(issue)?4:issue==='released'?3:1,issue);
      assert.equal(hits(h.s.records[2]),0,issue);
      if(issue==='between ticks'){
        assert.equal(h.on(3,545).eventId,'c2');
        assert.equal(h.s.stats().wrong,0);
      }
    }
  });
  test(input+' Realtime can confirm ringing in the final 55–60 ms without extending the beat',()=>{
    for(const speed of [0.5,1,1.5]){
      for(const remaining of [60,58,55,54.9]){
        const h=setup('realtime',hex,{latencyMs:35});
        h.strum(0);
        const at=536/speed-remaining;
        const attack={midi:45,channel:hex?6:1,stringHint:hex?6:null,at,velocity:100,type:'note-on'};
        const r=h.s.noteOn(attack,(at+35)*speed,speed);
        assert.equal(r.eventId,'c1');
        h.s.advance(536-speed,speed,at+remaining-1);
        assert.equal(hits(h.s.records[1]),1);
        h.s.advance(536+5*speed,speed,at+remaining+5);
        assert.equal(hits(h.s.records[1]),remaining>=55?4:1,[speed,remaining].join('/'));
        assert.equal(h.s.records[1].finalized,true);
        assert.equal(hits(h.s.records[2]),0);
      }
    }
  });
  test(input+' Realtime edge confirmation still respects releases, breaks and strict settings',()=>{
    for(const issue of ['release','disabled','strict','break','changed','no stroke','too late','triad']){
      const events=[chord(0),chord(1,{practiceBreakBefore:issue==='break'}),chord(2)];
      if(issue==='changed')events[1].notes[3].midi++;
      if(issue==='triad')for(const e of events)e.notes.pop();
      const h=setup('realtime',hex,{groupChordStrums:issue!=='disabled',
        heldNoteTolerance:issue==='strict'?'off':'three'},events);
      events[0].notes.forEach((_,j)=>h.on(j,j*10));
      if(issue!=='no stroke')h.on(0,480);
      if(issue==='release')h.off(3,526);
      h.advance(issue==='too late'?610:541);
      assert.equal(hits(h.s.records[1]),issue==='no stroke'?0:issue==='release'?3:1,issue);
    }
  });
  test(input+' Realtime separates an early repeat from an incomplete chord and keeps it together',()=>{
    for(const enabled of [true,false]){
      const h=setup('realtime',hex,{groupChordStrums:enabled});
      for(let j=0;j<3;j++)h.on(j,j*12);
      assert.equal(h.on(3,245).eventId,enabled?'c1':'c0');
      for(let j=0;j<3;j++)h.on(j,250+j*12);
      h.advance(395);
      assert.equal(h.s.stats().missed,enabled?1:0);
      assert.equal(h.s.stats().wrong,0);
    }
  });
  test(input+' Realtime re-plucking one held pitch inside a strum replaces it, later picks belong to the next beat',()=>{
    const h=setup('realtime',hex);
    h.strum(0);h.on(0,370);h.advance(430);
    assert.equal(h.on(3,440).replacedHeld,true);
    assert.equal(hits(h.s.records[2]),0);
    assert.equal(h.on(3,536).eventId,'c2');
    assert.equal(h.s.stats().wrong,0);
  });
}

test('an off-pitch Hex attack leaves only its own target missing on a grouped Realtime repeat',()=>{
  for(const issue of ['one string','unwritten','disabled','only wrong']){
    const h=setup('realtime',true,{groupChordStrums:issue!=='disabled',filterScoreRange:false,
      extraStringTolerance:'off',pitchSettlingMs:0});
    h.strum(0);
    if(issue!=='only wrong')h.on(0,268);
    if(issue==='unwritten')h.s.noteOn({type:'note-on',midi:50,channel:5,stringHint:5,at:280,velocity:96},280);
    else h.on(2,280,61);
    h.advance(340);
    assert.equal(h.s.stats().supportedHeld??0,issue==='one string'?2:0,issue);
    assert.equal(h.s.stats().wrong,1,issue);
    assert.equal(Boolean(h.s.records[1].slots[2].hit),false,issue);
    h.advance(536);
    assert.equal(h.s.stats().missed,issue==='one string'?1:issue==='only wrong'?4:3,issue);
  }
});

for(const mode of ['wait','realtime']){
  test(mode+' grouped Hex chords retain small pitch fluctuations without creating attacks',()=>{
    for(const issue of ['steady','bend','release','disabled','corrected','reset']){
      const h=setup(mode,true,{groupChordStrums:issue!=='disabled'});
      const corrected=['corrected','reset'].includes(issue);
      if(corrected){
        h.on(3,0,65);h.bend(3,6,-1);
        for(let j=0;j<3;j++)h.on(j,10+j*10);
      }else h.strum(0);
      h.bend(3,110,corrected?-0.92:0.14);
      h.bend(3,180,corrected?-1.08:-0.33);
      if(issue==='release')h.off(3,200);
      if(issue==='bend'){h.bend(3,200,0.6);h.bend(3,215,0);}
      if(issue==='reset')h.bend(3,200,0);
      assert.equal(h.s.stats().correct,4,issue);
      h.on(0,268);h.advance(368);h.advance(430);
      assert.equal(hits(h.s.records[1])===4,issue==='steady'||issue==='corrected',issue);
      assert.equal(h.s.stats().wrong,0,issue);
    }
  });
  test(mode+' a fast Hex pitch correction moves a single onset without creating another hit',()=>{
    for(const issue of ['valid','late','disabled','release','bend','wrong pitch','disabled settling']){
      const h=setup(mode,true,{groupChordStrums:issue!=='disabled',pitchSettlingMs:issue==='disabled settling'?0:80});
      h.on(1,0,45);
      if(issue==='release')h.off(1,3,45);
      const moved=h.bend(1,issue==='late'?40:8,issue==='bend'?9.7:issue==='wrong pitch'?9:10);
      assert.equal(h.s.stats().correct,1,issue);
      assert.equal(h.s.records[0].slots[1].evidence==='attack',issue==='valid',issue);
      if(issue==='valid'){
        assert.equal(moved.type,'pitch-corrected');
        h.on(0,27);h.on(2,38);h.on(3,51);
        assert.equal(h.s.stats().correct,4);
        assert.equal(h.s.stats().wrong,0);
      }
    }
  });
}
test('Wait keeps quiet Hex rake tails off the next chord without ignoring a normal attack',()=>{
  for(const velocity of [10,95]){
    const h=setup('wait',true,{},[chord(0,{isPercussive:true}),chord(1),chord(2)]);
    h.on(0,0,50);h.on(3,43);
    const result=h.on(0,104,45,velocity);
    assert.equal(result.type,velocity===10?'ignored-strum-tail':'correct');
    h.strum(265);h.advance(400);
    assert.equal(h.wait.index,2);
  }
});
test('Realtime short Hex re-keys need another chord string, including when it arrives later',()=>{
  for(const issue of ['before','after','alone','late','long','different','unreleased','disabled','lower','pause']){
    const h=setup('realtime',true,{groupChordStrums:issue!=='disabled',pitchSettlingMs:0});
    h.on(1,0,55,127);
    if(issue==='before')h.on(0,4);
    if(issue!=='unreleased')h.off(1,issue==='long'?18:9);
    h.on(1,issue==='long'?24:15,issue==='different'?56:55,issue==='lower'?110:127);
    if(issue==='pause')h.s.pauseEvidence();
    if(!['before','alone'].includes(issue))h.on(0,issue==='late'?90:27);
    h.advance(200);
    assert.equal(h.s.stats().wrong,['before','after'].includes(issue)?0:1,issue);
  }
});

test('Realtime recovers a filtered onset only on its live string, with a precise in-time correction',()=>{
  for(const issue of ['valid','disabled','other pitch','released','too late','detuned','finalized']){
    const event=chord(0);
    for(const note of event.notes)note.fret=5;
    const h=setup('realtime',true,{groupChordStrums:issue!=='disabled',
      rangeStaves:[{tuning:[64,59,55,50,45,40]}]},[event,chord(1)]);
    assert.equal(h.on(3,0,74).type,'ignored-score-range');
    h.on(2,2);
    if(issue==='released')h.off(3,4,74);
    if(issue==='finalized')h.advance(270);
    const result=h.bend(3,issue==='too late'?62:8,issue==='other pitch'?-9:issue==='detuned'?-9.7:-10);
    assert.equal(result?.type==='pitch-corrected',issue==='valid',issue);
    assert.equal(hits(h.s.records[0]),issue==='valid'?2:1,issue);
    assert.equal(h.s.records[0].burst.lastAt,2);
  }
});

test('Realtime a faint extra string at the X boundary cannot take the following mute',()=>{
  for(const issue of ['faint','strong','disabled','separate']){
    const h=setup('realtime',true,{filterHexSpikes:issue!=='disabled'},[chord(0),chord(1,{isPercussive:true}),chord(2)]);
    h.strum(175);
    const result=h.s.noteOn({type:'note-on',channel:5,stringHint:5,at:issue==='separate'?320:270,
      midi:45,velocity:issue==='strong'?109:10},issue==='separate'?320:270);
    assert.equal(hits(h.s.records[1]),issue==='faint'?0:1,issue);
    if(issue==='faint'){
      assert.equal(result.eventId,'c0');
      assert.equal(h.on(2,410,52).eventId,'c1');
      assert.equal(hits(h.s.records[1]),1);
    }
  }
});

test('Two ringing notes can receive individual credit when a third pitch is absent',()=>{
  const h=setup('realtime',true,{heldNoteTolerance:'two'});
  h.strum(0);h.off(3,248);h.on(1,268);h.advance(359);
  assert.equal(h.s.stats().supportedHeld,2);
  h.advance(536);assert.equal(h.s.stats().missed,1);
});
