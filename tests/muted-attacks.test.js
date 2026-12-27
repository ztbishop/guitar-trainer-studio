import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeAlphaTab} from './fretboard-fixtures.js';
import {buildPlaybackTimeline,getPracticeEvents} from '../js/score-playback.js';
import {WaitSession} from '../js/wait-session.js';
import {WaitController} from '../js/wait-controller.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {buildFretboardModel} from '../js/practice-visuals.js';
import {readPracticePreferences,savePracticePreferences} from '../js/practice-preferences.js';

const event=(id,pitches=[45,55,60,64],strings=[6,4,3,2],time=0)=>({id,stringCount:6,startTick:time*1.92,startTimeMs:time,notes:pitches.map((midi,i)=>({id:`${id}:${i}`,midi,string:strings[i],fret:5}))});
const note=(midi,at=0,stringHint=6)=>({type:'note-on',midi,at,stringHint,channel:stringHint});
function realtime(events,options={}){const s=new RealtimeSession(events,options);s.started=true;return s;}

test('native X notes retain notation identity but create one unpitched attack; mixed X notes are optional',()=>{
  const at=nativeAlphaTab(),settings=new at.Settings(),parser=new at.importer.AlphaTexImporter();
  parser.initFromString(String.raw`\tempo 120 . (5.6 5.4 5.3 5.2).4 (5.6 5.4 5.3 5.2).4 (5.6 5.4).4`,settings);
  const score=parser.readScore(),beats=score.tracks[0].staves[0].bars[0].voices[0].beats;
  beats[1].notes.forEach(n=>n.isDead=true);beats[2].notes[0].isDead=true;
  const midi=new at.midi.MidiFile(),gen=new at.midi.MidiFileGenerator(score,settings,new at.midi.AlphaSynthMidiFileHandler(midi));gen.generate();
  const timeline=buildPlaybackTimeline(gen.tickLookup),events=getPracticeEvents(timeline,'0');
  assert.equal(events[1].isPercussive,true);assert.equal(events[1].notes.length,4);assert.deepEqual(events[1].pitches,[]);
  assert.equal(events[2].isPercussive,false);assert.equal(events[2].notes.length,1);
  assert.equal(events[2].mutedStrings.length,1);
  for(const Session of [WaitSession,RealtimeSession]){
    const session=new Session([events[2]],{hex:true});session.started=true;
    const n=note(91,events[2].startTimeMs,events[2].mutedStrings[0]);
    const result=Session===WaitSession?session.noteOn(0,n):session.noteOn(n,events[2].startTimeMs);
    assert.equal(result.type,'ignored-muted-string');assert.equal(session.stats().correct,0);assert.equal(session.stats().wrong,0);
  }
  assert.equal(timeline.events[2].notes.length,2);assert.ok(timeline.events[1].notes.every(n=>n.isDead));
  for(const hex of [false,true]){
    const s=new WaitSession([events[1]],{hex});assert.equal(s.stats().total,1);
    const hit=s.noteOn(0,note(37));assert.equal(hit.complete,true);assert.equal(hit.noteIds.length,4);assert.equal(s.stats().wrong,0);
    const rt=realtime([events[1]],{hex});assert.equal(rt.noteOn(note(79),events[1].startTimeMs).type,'correct');
    assert.equal(rt.stats().total,1);assert.equal(rt.noteOn(note(48),events[1].startTimeMs+5).type,'ignored-strum-tail');
  }
  const model=buildFretboardModel({track:score.tracks[0],currentEvent:events[1]});assert.equal(model.targets.length,0);
});

test('Hex tolerance ignores omitted-string notes without crediting their pitches; Strict and Poly still grade them',()=>{
  const chord=event('a');
  for(const create of [opts=>new WaitSession([chord],opts),opts=>realtime([chord],opts)]){
    const hit=(s,n)=>s instanceof RealtimeSession?s.noteOn(n,0):s.noteOn(0,n);
    const tolerant=create({hex:true,extraStringTolerance:'all',pitchSettlingMs:0});
    assert.equal(hit(tolerant,note(45,0,5)).type,'ignored-muted-string');assert.equal(tolerant.stats().correct,0);assert.equal(tolerant.stats().wrong,0);
    assert.equal(hit(tolerant,note(44,1,6)).type,'wrong');
    assert.equal(hit(create({hex:true}),note(48,0,5)).type,'wrong');
    assert.equal(hit(create({hex:false,extraStringTolerance:'all'}),note(48,0,5)).type,'wrong');
    assert.equal(hit(create({hex:true,extraStringTolerance:'all'}),note(48,0,null)).type,'wrong');
  }
});

test('tolerance stays strict for single-note targets and unsupported string layouts',()=>{
  for(const e of [event('a',[45],[6]),{...event('b'),stringCount:7}]){
    const s=new WaitSession([e],{hex:true,extraStringTolerance:'all'});assert.equal(s.noteOn(0,note(48,0,5)).type,'wrong');
  }
});

for(const hex of [false,true])test(`Wait protects the tail of a collected chord across the gate (${hex?'Hex':'Poly'})`,()=>{
  const s=new WaitSession([event('a'),event('b',[47,57,62,65])],{hex});
  s.noteOn(0,note(60,0,3));s.noteOn(0,note(64,30,2));
  s.noteOn(0,note(45,1000,6));assert.equal(s.noteOn(0,note(55,1080,4)).complete,true);
  assert.equal(s.noteOn(1,note(60,1110,3)).type,'ignored-strum-tail');
  assert.equal(s.noteOn(1,note(64,1140,2)).type,'ignored-strum-tail');assert.equal(s.stats().wrong,0);
  assert.equal(s.noteOn(1,note(47,1201,6)).type,'correct');
  assert.equal(s.noteOn(1,note(60,1240,3)).type,'wrong'); // genuine wrong upper tone of the new gesture
});

test('Wait repeated single notes and fresh repeated chords remain immediate; arbitrary wrong pitches are not forgiven',()=>{
  const single=new WaitSession([event('a',[60],[3]),event('b',[60],[3])]);
  single.noteOn(0,note(60,0,3));assert.equal(single.noteOn(1,note(60,20,3)).complete,true);
  const s=new WaitSession([event('a'),event('b')],{hex:true});
  for(const [i,p] of [45,55,60,64].entries())s.noteOn(0,note(p,i*20,[6,4,3,2][i]));
  assert.equal(s.noteOn(1,note(45,80,6)).type,'correct');
  assert.equal(s.noteOn(1,note(61,90,3)).type,'pending-off-target');
});

test('one muted strum advances a controller once, not once per string, then accepts a new pitched gesture',()=>{
  const muted={...event('x'),isPercussive:true};let state;
  const c=new WaitController({acquire(){},hold(){},pause(){},release(){},finish(){}},s=>state=s);
  c.configure([muted,event('b')],1920,true);c.start();
  c.noteOn(note(40,0,6));assert.equal(state.currentEvent.id,'b');
  c.noteOn(note(48,20,4));c.noteOn(note(51,40,3));c.noteOn(note(69,60,2));
  assert.equal(state.results.wrong,0);assert.equal(state.results.correct,1);
  for(const [i,p] of [45,55,60,64].entries())c.noteOn(note(p,100+i*20,[6,4,3,2][i]));
  assert.equal(state.phase,'complete');assert.equal(state.results.correct,5);
});

for(const {name,finish,release,tail} of [
  {name:'A2 release and retrigger',finish:7809.9,release:22,tail:[[45,6,28.9],[49,5,47]]},
  {name:'extra fifth string',finish:11627.9,tail:[[49,5,17]]}
])test('Am7 retry before a written X: '+name,()=>{
  const targets=[event('Am7'),{...event('X'),isPercussive:true},event('next')];
  const c=new WaitController({acquire(){},hold(){},pause(){},release(){},finish(){}});
  c.configure(targets,1440,true,false,{mode:'collect',windowMs:200,heldNoteTolerance:'one',extraStringTolerance:'all'});
  c.start();
  // Upper tones arrived on earlier attempts. The reversed stroke finishes on A2.
  c.noteOn(note(55,finish-600,4));c.noteOn(note(60,finish-500,3));
  c.noteOn(note(64,finish-50,2));c.noteOn(note(45,finish,6));
  assert.equal(c.index,1);
  if(release!==undefined)c.noteOn({...note(45,finish+release,6),type:'note-off'});
  for(const [pitch,string,offset] of tail){
    const feedback=c.noteOn(note(pitch,finish+offset,string));
    assert.equal(feedback.type,'ignored-strum-tail');assert.equal(feedback.eventId,'Am7');assert.equal(c.index,1);
  }
  // Start the separate rake one eighth note after the start of the stroke at 112 BPM.
  const rake=finish-50+30000/112;
  assert.equal(c.noteOn(note(49,rake,5)).complete,true);
  for(const [pitch,string,offset] of [[55,4,10],[60,3,20],[64,2,30]])
    assert.equal(c.noteOn(note(pitch,rake+offset,string)).type,'ignored-strum-tail');
  assert.equal(c.index,2);assert.equal(c.session.stats().correct,5);
  assert.equal(c.session.stats().wrong,0);
});

test('Wait Hex keeps an isolated bass return with a completed upstroke before X',()=>{
  for(const issue of ['return','other pitch','other string','long key','long gap','released chord',
    'disabled','ungrouped','pause','break','no release','late','short window','Poly']){
    const c=new WaitController({acquire(){},hold(){},pause(){},release(){},finish(){}});
    const x={...event('X'),isPercussive:true,practiceBreakBefore:issue==='break'};
    c.configure([event('chord'),x,event('after')],1440,issue!=='Poly',false,{
      mode:'collect',windowMs:issue==='short window'?60:200,groupChordStrums:issue!=='ungrouped',
      filterHexSpikes:issue!=='disabled',extraStringTolerance:'all'});
    c.start();
    const hit=(midi,t,string)=>c.noteOn({...note(midi,t,string),velocity:94});
    const off=(midi,t,string)=>c.noteOn({...note(midi,t,string),type:'note-off'});
    hit(64,0,2);hit(60,16,3);hit(55,32,4);hit(45,51,6);
    assert.equal(c.index,1);
    hit(49,61,5);
    if(issue!=='no release')off(45,issue==='long key'?100:issue==='long gap'?70:82,6);
    if(issue==='released chord'){off(64,88,2);off(60,93,3);}
    if(issue==='pause')c.session.clearInputEvidence();
    const result=hit(issue==='other pitch'?44:45,issue==='late'?131:122,issue==='other string'?5:6);
    if(issue==='return'){
      assert.equal(result.type,'ignored-strum-tail');
      assert.equal(c.index,1);
      assert.equal(hit(55,300,4).eventId,'X');
    }
    assert.equal(c.index,2,issue);
  }
});

test('Wait Hex a rapid duplicate after X preserves three distinct notes without filling the bass',()=>{
  for(const issue of ['duplicate','late','different','missing two','filter off','partial off','no grouping','fourth']){
    const c=new WaitController({acquire(){},hold(){},pause(){},release(){},finish(){}});
    c.configure([{...event('X'),isPercussive:true},event('chord'),event('next')],1440,true,false,{
      mode:'collect',windowMs:200,groupChordStrums:issue!=='no grouping',heldNoteTolerance:'four',
      filterHexSpikes:issue!=='filter off',partialAfterRake:issue!=='partial off'});
    c.start();c.noteOn(note(45,0,6));
    c.noteOn(note(64,300,2));c.noteOn(note(55,308,4));
    if(issue!=='missing two')c.noteOn(note(60,317,3));
    c.noteOn({...note(55,322,4),type:'note-off'});
    c.noteOn(note(issue==='different'?56:55,issue==='late'?360:326,4));
    c.advance(499);assert.equal(c.index,1);
    if(issue==='fourth')c.noteOn(note(45,500,6));
    c.advance(580);
    assert.equal(c.index,['duplicate','fourth'].includes(issue)?2:1,issue);
    assert.equal(c.session.stats().missed,issue==='duplicate'?1:0,issue);
  }
});

// In the full replay the previous attempt has already supplied low A.
// This upstroke completes on high E, 50 ms before the low A retrigger pair.
function retryBeforeX({hex=true,windowMs=200}={}){
  const c=new WaitController({acquire(){},hold(){},pause(){},release(){},finish(){}});
  c.configure([event('Am7'),{...event('X'),isPercussive:true},event('next')],
    1440,hex,false,{mode:'collect',windowMs,extraStringTolerance:'all'});
  c.start();
  for(const [midi,string,at] of [[55,4,0],[60,3,500],[45,6,1300]]){
    c.noteOn(note(midi,at,string));
    c.noteOn({...note(midi,at+300,string),type:'note-off'});
  }
  c.noteOn(note(64,2400,2));
  assert.equal(c.index,1);
  return c;
}

test('Hex Wait keeps a released low A retrigger and the last extra string with an early-completed upstroke',()=>{
  const c=retryBeforeX();
  for(const [midi,offset,string] of [[60,20,3],[55,38,4],[45,50,6]])
    assert.equal(c.noteOn(note(midi,2400+offset,string)).type,'ignored-strum-tail');
  c.noteOn({...note(45,2472,6),type:'note-off'});
  for(const [midi,at,string] of [[45,2479,6],[49,2497,5]]){
    assert.equal(c.noteOn(note(midi,at,string)).type,'ignored-strum-tail');
    assert.equal(c.index,1);
  }
  assert.equal(c.noteOn(note(49,3055,6)).complete,true);
  assert.equal(c.noteOn(note(40,3083,6)).type,'ignored-strum-tail');
  assert.equal(c.index,2);
  assert.equal(c.session.stats().wrong,0);
  assert.equal(c.noteOn(note(40,3500,6)).type,'wrong');
  assert.equal(c.session.stats().wrong,1);
});

test('a separate X remains immediate unless the last chord tone rapidly repeats after release',()=>{
  for(const kind of ['Poly','no release','other pitch','other channel','unwritten pitch','late onset','late release gap','pause','intervening string']){
    const c=retryBeforeX({hex:kind!=='Poly'});
    const pitch=kind==='unwritten pitch'?46:45;
    c.noteOn(note(pitch,2450,6));
    if(kind==='intervening string')c.noteOn(note(49,2453,5));
    if(kind!=='no release')c.noteOn({...note(pitch,kind==='late release gap'?2460:2472,6),type:'note-off'});
    if(kind==='pause')c.session.clearInputEvidence();
    const attack=note(kind==='other pitch'?46:pitch,kind==='late onset'?2481:2479,kind==='other channel'?5:6);
    assert.equal(c.noteOn(attack).complete,true,kind);
    assert.equal(c.index,2,kind);
  }
});

test('the Hex retrigger extension uses the shorter window, ends on its boundary and cannot chain',()=>{
  for(const windowMs of [50,200]){
    const c=retryBeforeX({windowMs});
    const end=2440+Math.min(60,windowMs);
    c.noteOn(note(45,2440,6));
    c.noteOn({...note(45,2455,6),type:'note-off'});
    assert.equal(c.noteOn(note(45,2470,6)).type,'ignored-strum-tail');
    c.noteOn({...note(45,2486,6),type:'note-off'});
    assert.equal(c.noteOn(note(45,end,6)).complete,true);
    assert.equal(c.index,2);
  }
});

test('a Hex repeat entirely inside the normal guard leaves the original X boundary intact',()=>{
  const c=retryBeforeX();
  c.noteOn(note(45,2420,6));
  c.noteOn({...note(45,2442,6),type:'note-off'});
  assert.equal(c.noteOn(note(45,2449,6)).type,'ignored-strum-tail');
  assert.equal(c.noteOn(note(49,2460,5)).complete,true);
});

test('a third attack cannot extend X protection from a previous retrigger',()=>{
  const c=retryBeforeX();
  for(const [start,end] of [[2420,2442],[2449,2464]]){
    assert.equal(c.noteOn(note(45,start,6)).type,'ignored-strum-tail');
    c.noteOn({...note(45,end,6),type:'note-off'});
  }
  assert.equal(c.noteOn(note(45,2472,6)).complete,true);
  assert.equal(c.index,2);
});

test('after a chord, elapsed time alone never spends an X; captured Poly attacks advance it once',()=>{
  // Local chord transitions reconstructed from the two software reports.
  // The reports identify the incoming attack, but not the player's pick stroke.
  for(const {stroke,rake} of [
    {stroke:[[64,10604.1,1],[60,10631.2,1],[55,10658.2,1],[45,10719.2,1]],rake:[73,10802.1,1]},
    {stroke:[[64,9424.9,2],[60,9454.8,3],[55,9477.9,4],[45,9535.8,6]],rake:[67,9628.9,9]}
  ]){
    const targets=[event('chord'),{...event('X'),isPercussive:true},event('next')];
    let time=0;
    const c=new WaitController({acquire(){},hold(){},pause(){},finish(){},release(){}},()=>{},()=>time);
    c.configure(targets,1440,false,false,{mode:'collect',windowMs:200,heldNoteTolerance:'three',ignoreBriefErrors:true,minErrorMs:100});
    c.start();
    function send([pitch,at,channel]){
      time=at;
      return c.noteOn({type:'note-on',midi:pitch,channel,at});
    }
    stroke.forEach(send);
    assert.equal(c.index,1);
    c.advance(rake[1]);assert.equal(c.index,1);
    assert.equal(send(rake).complete,true);assert.equal(c.index,2);
    c.advance(rake[1]+500);assert.equal(c.index,2);
  }
});

test('the Wait chord-to-X guard ends at the smaller of 60 ms and the chord window',()=>{
  for(const windowMs of [50,200]){
    const s=new WaitSession([event('a'),{...event('x'),isPercussive:true}],{chordWindowMs:windowMs});
    for(const [i,p] of [45,55,60,64].entries())s.noteOn(0,note(p,i*8));
    const boundary=24+Math.min(windowMs,60);
    assert.equal(s.noteOn(1,note(49,boundary-1)).type,'ignored-strum-tail');
    assert.equal(s.noteOn(1,note(49,boundary)).complete,true);
  }
});

for(const hex of [false,true])test(`Realtime finishes an active chord before a nearby matching future note (${hex?'Hex':'Poly'})`,()=>{
  const s=realtime([event('a',[60,64],[3,2],1000),event('b',[64],[2],1080)],{hex});
  s.noteOn(note(60,1000,3),1000);assert.equal(s.noteOn(note(64,1050,2),1050).eventId,'a');
  assert.equal(s.noteOn(note(64,1080,2),1080).eventId,'b');assert.equal(s.stats().correct,3);
});

test('short legitimate notes are not rejected or delayed in either mode',()=>{
  const events=[event('a',[60],[3],0),event('b',[60],[3],70)];
  const w=new WaitSession(events),r=realtime(events);
  assert.equal(w.noteOn(0,note(60,0,3)).complete,true);w.noteOff(note(60,10,3));assert.equal(w.noteOn(1,note(60,70,3)).complete,true);
  assert.equal(r.noteOn(note(60,0,3),0).type,'correct');r.noteOff(note(60,10,3));assert.equal(r.noteOn(note(60,70,3),70).type,'correct');
});

test('Hex tolerance preference persists independently and invalid values use the first-use default',()=>{
  let value=null;const store={getItem:()=>value,setItem:(key,v)=>value=v};
  assert.equal(readPracticePreferences(store).extraStringTolerance,'internal');
  savePracticePreferences({mode:'wait',ui:{},waitChord:{mode:'collect',windowMs:200},extraStringTolerance:'all'},store);
  assert.equal(readPracticePreferences(store).extraStringTolerance,'all');
  value=JSON.stringify({extraStringTolerance:'true'});assert.equal(readPracticePreferences(store).extraStringTolerance,'internal');
});

for(const hex of [false,true])test(`Wait keeps changing and repeated X pitches out of the following chord (${hex?'Hex':'Poly'})`,()=>{
  const s=new WaitSession([{...event('x'),isPercussive:true},event('a')],{hex});
  assert.equal(s.noteOn(0,note(40,0,6)).complete,true);
  // One muted gesture: a brief pitch estimate changes to a required chord tone.
  for(const n of [note(45,12,5),note(61,24,3),note(60,43,3),note(64,49,2),note(55,71,4)]) {
    assert.equal(s.noteOn(1,n).type,'ignored-strum-tail');
  }
  assert.equal(s.records[1].slots.some(slot=>slot.hit),false);
  assert.equal(s.stats().wrong,0);
  // A quiet 60 ms gap ends this X gesture even before the 200 ms upper bound.
  for(const [i,p] of [45,55,60,64].entries())s.noteOn(1,note(p,131+i*15,[6,4,3,2][i]));
  assert.equal(s.records[1].slots.every(slot=>slot.hit),true);
  assert.equal(s.stats().correct,5);assert.equal(s.stats().wrong,0);
});

test('Hex X handoff accepts a fresh reversed strum and expires at the configured bound',()=>{
  const targets=[{...event('x'),isPercussive:true},event('a')];
  const s=new WaitSession(targets,{hex:true});
  s.noteOn(0,note(64,0,2));s.noteOn(1,note(60,20,3));s.noteOn(1,note(55,40,4));
  assert.equal(s.noteOn(1,note(64,70,2)).type,'correct');
  for(const [i,p] of [60,55,45].entries())s.noteOn(1,note(p,80+i*10,[3,4,6][i]));
  assert.equal(s.stats().correct,5);
  const bounded=new WaitSession(targets,{hex:true,chordWindowMs:50});
  bounded.noteOn(0,note(40,0,6));bounded.noteOn(1,note(61,45,3));
  assert.equal(bounded.noteOn(1,note(60,51,3)).type,'correct');
});

for(const hex of [false,true])test(`one X gesture cannot solve a second X target; a fast fresh single still works (${hex?'Hex':'Poly'})`,()=>{
  const x={...event('x'),isPercussive:true};
  const s=new WaitSession([x,{...x,id:'x2'},event('single',[60],[3])],{hex});
  s.noteOn(0,note(40,0,6));
  for(const n of [note(60,15,3),note(61,30,3),note(60,45,3)])assert.equal(s.noteOn(1,n).type,'ignored-strum-tail');
  assert.equal(s.stats().correct,1);
  assert.equal(s.noteOn(1,note(40,110,6)).complete,true);
  assert.equal(s.noteOn(2,note(60,180,3)).complete,true);
  assert.equal(s.stats().correct,3);assert.equal(s.stats().wrong,0);
});

for(const hex of [false,true])test(`Wait chord correction ignores collected tones but retains a genuine wrong fret (${hex?'Hex':'Poly'})`,()=>{
  const s=new WaitSession([event('bm',[47,57,62,65])],{hex});
  for(const [i,p] of [47,57,62].entries())s.noteOn(0,note(p,i*30,[6,4,3][i]));
  const wrong=s.noteOn(0,note(66,100,2)); // fret 7 instead of fret 6 on string 2
  assert.equal(wrong.type,'pending-off-target');assert.equal(wrong.wrongPitch,true);
  for(const [i,p] of [47,57,62].entries())assert.equal(s.noteOn(0,note(p,1000+i*30,[6,4,3][i])).type,'ignored-collected-tone');
  assert.equal(s.noteOn(0,note(65,1100,2)).complete,true);
  assert.equal(s.stats().wrong,1);assert.equal(s.stats().correct,4);
  assert.equal(s.feedbackHistory()[0].outcome,'completed-with-errors');
  assert.equal(s.feedbackHistory()[0].wrongNotes[0].midi,66);
});

test('Together still expires incomplete chords before accepting replayed tones',()=>{
  const s=new WaitSession([event('a')],{hex:true,chordMode:'together',chordWindowMs:100});
  s.noteOn(0,note(45,0,6));assert.equal(s.noteOn(0,note(45,50,6)).type,'ignored-collected-tone');
  assert.equal(s.noteOn(0,note(45,101,6)).type,'correct');
  assert.equal(s.stats().retries,1);assert.equal(s.stats().correct,1);assert.equal(s.stats().wrong,0);
});

for(const mode of ['Wait','Realtime'])test(mode+' separates written X forgiveness from extra-string scope',()=>{
  const chord={...event('mixed',[48,55],[6,3]),mutedStrings:[5]};
  const create=(e,scope,hex=true)=>mode==='Wait'?new WaitSession([e],{hex,extraStringTolerance:scope,pitchSettlingMs:0}):realtime([e],{hex,extraStringTolerance:scope,pitchSettlingMs:0});
  const hit=(s,n)=>mode==='Wait'?s.noteOn(0,n):s.noteOn(n,0);
  for(const scope of ['off','internal','all']) {
    const s=create(chord,scope);
    assert.equal(hit(s,note(61,0,5)).type,'ignored-muted-string');
    assert.equal(s.stats().correct,0);assert.equal(s.stats().wrong,0);
    assert.equal(hit(s,note(49,1,6)).type,'wrong');
    assert.equal(hit(create(chord,scope),note(61,0,4)).type,scope==='off'?'wrong':'ignored-muted-string');
    assert.equal(hit(create(chord,scope),note(61,0,1)).type,scope==='all'?'ignored-muted-string':'wrong');
    const x=create({...event('x'),isPercussive:true},scope,false);
    assert.equal(x.stats().correct,0);assert.equal(hit(x,note(91,0,null)).type,'correct');
    assert.equal(x.stats().correct,1);
    assert.equal(hit(create(chord,scope,false),note(61,0,5)).type,'wrong');
    assert.equal(hit(create(chord,scope),note(61,0,null)).type,'wrong');
    const single={...event('single',[48],[6]),mutedStrings:[5]};
    assert.equal(hit(create(single,scope),note(61,0,5)).type,'ignored-muted-string');
    assert.equal(hit(create(single,scope),note(61,0,4)).type,'wrong');
    const unison=event('unison',[48,48],[3,3]);
    assert.equal(hit(create(unison,scope),note(61,0,4)).type,'wrong');
  }
});

test('legacy tolerance migrates without overriding a saved new choice',()=>{
  const load=value=>readPracticePreferences({getItem:()=>JSON.stringify(value)}).extraStringTolerance;
  assert.equal(load({allowMutedStringNoise:true}),'all');
  assert.equal(load({allowMutedStringNoise:false}),'off');
  assert.equal(load({allowMutedStringNoise:true,extraStringTolerance:'internal'}),'internal');
  for(const scope of ['off','internal','all']){
    let value;const store={getItem:()=>value,setItem:(k,v)=>value=v};
    savePracticePreferences({mode:'wait',ui:{},waitChord:{mode:'collect',windowMs:200},extraStringTolerance:scope},store);
    assert.equal(readPracticePreferences(store).extraStringTolerance,scope);
  }
});
