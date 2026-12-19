import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeAlphaTab} from './fretboard-fixtures.js';
import {buildPlaybackTimeline,getPracticeEvents} from '../js/score-playback.js';
import {WaitController} from '../js/wait-controller.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {FretboardHeldNotes} from '../js/fretboard-held-notes.js';
import {AppState} from '../js/app-state.js';
import {initMidiRouter,setActiveMidiInput} from '../js/midi-router.js';
import {startMidiCapture,stopMidiCapture,midiCaptureReport,captureMidiEvent,captureMidiOutcome} from '../js/midi-capture.js';
import {pitchGaugePreview} from '../js/pitch-gauge-preview.js';
import {createLivePitchGauge} from '../js/pitch-gauge-live.js';
import {slideReading} from '../js/bend-feedback.js';
import {presetChanges,presetNames} from '../js/tolerance-presets.js';

const lib=nativeAlphaTab();
function targets(tex) {
  const settings=new lib.Settings(),parser=new lib.importer.AlphaTexImporter();
  parser.initFromString('\\tempo 80 . '+tex,settings);
  const bytes=new lib.exporter.Gp7Exporter().export(parser.readScore(),settings);
  const score=lib.importer.ScoreLoader.loadScoreFromBytes(bytes,settings);
  const midi=new lib.midi.MidiFile();
  const generator=new lib.midi.MidiFileGenerator(score,settings,new lib.midi.AlphaSynthMidiFileHandler(midi));
  generator.generate();
  return getPracticeEvents(buildPlaybackTimeline(generator.tickLookup,{tempo:score.tempo}),'0');
}
const pair=targets('5.2{h}.4 7.2.4 r.2');
const chain=targets('5.2{h}.4 7.2{h}.4 5.2.4 5.2.4');
const repeatedSlide=targets('5.2{sl}.4 7.2.4 7.2.4 r.4');
const longerSlide=targets('5.2{sl}.4 10.2.4 7.2.4 r.4');
const repeatedMiddle=targets('5.2{sl}.4 7.2.4 6.2.4 r.4');
const cases=[
  ['5.2{sl}.4 7.2.4 r.2','slide',683,1365],
  ['7.2{sl}.4 5.2.4 r.2','slide',-682,-1364],
  ['7.2{ss}.4 5.2.4 r.2','slide',-682,-1364],
  ['5.2{h}.4 7.2.4 r.2','hammer-on',null,1365],
  ['7.2{h}.4 5.2.4 r.2','pull-off',null,-1364],
].map(([tex,...args])=>[targets(tex),...args]);

function harness(mode,hex,events=pair,settings={}) {
  const realtime=mode==='realtime',channel=hex?2:1;
  let now=0,wait,session;
  if(realtime) {
    session=new RealtimeSession(events,{hex,...settings});
    session.started=true;
    session.anchorPosition(0,0);
  }else{
    wait=new WaitController({acquire(){},hold(){},finish(){},release(){},pause(){}},()=>{},()=>now);
    wait.configure(events,events.at(-1).endTick,hex,false,{mode,...settings});
    wait.start();session=wait.session;
  }
  function send(type,at,data) {
    now=at;
    const note={type,channel,at,stringHint:hex?2:null,...data};
    if(wait)return wait.noteOn(note);
    if(type==='note-off')return session.noteOff(note);
    if(type==='pitch-bend')return session.pitchBend(note);
    return session.noteOn(note,session.scoreTime(at),session.anchor.speed);
  }
  return {wait,session,hit:(midi,at=0,data={})=>send('note-on',at,{midi,velocity:90,...data}),
    off:(midi,at)=>send('note-off',at,{midi}),wheel:(bendValue,at,data={})=>send('pitch-bend',at,{bendValue,...data})};
}

test('native practice links require an adjacent changed pitch and identify the performed source',()=>{
  for(const [events,kind] of cases)
    assert.deepEqual(events[1].notes[0].legatoFrom,{kind,noteId:events[0].notes[0].id});
  for(const tex of ['5.2.4 7.2.4','5.2{h}.4 r.4 7.2.4','5.2{ss}.4 r.4 7.2.4',
    '5.2{ss}.4 5.2.4','5.2{sod}.4 3.2.4','5.2{sou}.4 7.2.4'])
    assert.equal(targets(tex)[1].notes[0].legatoFrom,undefined,tex);
  const cross=targets('r.2 r.4 5.2{sl}.4 | 7.2.4 r.4 r.2');
  assert.equal(cross[1].notes[0].legatoFrom.noteId,cross[0].notes[0].id);
});

function display(events){
  return {playerReady:true,expectedEvents:events,slideGuitar:'standard',
    mode:'realtime',isPlaying:true,tickPosition:events[0].startTick,
    midi:{activeNotes:new Map(),pitchBendRange:12}};
}

test('written slides span both attacks, with no route across an omitted note or clipped loop',()=>{
  const events=targets('r.2 r.4 5.2{ss}.4 | 7.2.4 r.4 r.2');
  const state=display(events),[a,b]=events;
  for(const tickPosition of [a.startTick,b.startTick,b.endTick-1]){
    const target=pitchGaugePreview({...state,tickPosition});
    assert.equal(target.from,64);assert.equal(target.goal,66);
    assert.equal(target.measureNumber,tickPosition<b.startTick?1:2);
    assert.equal(slideReading(target).route,'E4 → F♯4');
  }
  assert.equal(pitchGaugePreview({...state,tickPosition:b.endTick}),null);
  assert.equal(pitchGaugePreview({...state,practiceLoop:{range:{startTick:a.startTick,endTick:b.startTick}}}),null);
  assert.equal(pitchGaugePreview({...state,tickPosition:b.startTick,practiceLoop:{range:{startTick:b.startTick,endTick:b.endTick}}}),null);
  assert.equal(pitchGaugePreview({...state,expectedEvents:[a,{...b,practiceBreakBefore:true}]}),null);
  const wait={...state,mode:'wait',waitTrainer:{active:true,phase:'waiting',currentEvent:a}};
  assert.equal(pitchGaugePreview(wait,[a,{...b,practiceBreakBefore:true}]),null);
  for(const tex of ['5.2.4 7.2.4','5.2{h}.4 7.2.4','5.2{sod}.4 3.2.4','5.2{sou}.4 7.2.4']){
    const unlinked=display(targets(tex));
    for(const e of unlinked.expectedEvents){
      unlinked.tickPosition=e.startTick;
      assert.equal(pitchGaugePreview(unlinked),null);
      assert.equal(pitchGaugePreview({...unlinked,slideGuitar:'balanced',slideGaugeBottleneck:'written'}),null);
    }
  }
});

test('unmarked notes require All, and a shared Poly channel cannot supply the pitch dot',()=>{
  const state=display(targets('5.2.4 7.2.4')),gauge=createLivePitchGauge();
  assert.equal(pitchGaugePreview(state),null);
  state.slideGaugeFretted='all';
  const target=pitchGaugePreview(state);
  assert.equal(target.goal,64);
  const input={type:'note-on',midi:64,channel:1,channelNoteCount:1};
  state.midi.activeNotes.set('1:64',input);
  gauge.observe(state,input,target);
  assert.equal(gauge.read(state,target).pitch,64);
  gauge.observe(state,{type:'note-on',midi:60,channel:1,channelNoteCount:2},target);
  gauge.observe(state,{type:'pitch-bend',channel:1,bendValue:690});
  assert.equal(gauge.read(state,target),null);
  state.slideGaugeFretted='off';
  assert.equal(pitchGaugePreview(state),null);
  state.slideGuitar='precise';
  assert.equal(pitchGaugePreview(state).cents,15);
  state.slideGaugeBottleneck='written';
  assert.equal(gauge.read(state,pitchGaugePreview(state),{feedback:{pitch:64,goal:64}}),null);
});

for(const mode of ['collect','together','realtime'])for(const hex of [true,false]){
  const label=mode+' '+(hex?'Hex':'Poly');
  const noFilters={pitchBendRange:0,pitchSettlingMs:0,filterHexSpikes:false,
    filterHexSemitones:false,ignoreBriefErrors:false};
  test(label+' passes through fret 6 on a marked slide with Ignore bends and still requires the landing',()=>{
    for(const [events,kind] of cases)for(const slideGuitar of ['standard','balanced']){
      if(kind!=='slide')continue;
      const h=harness(mode,hex,events,{...noFilters,slideGuitar});
      const [from,to]=events.map(e=>e.notes[0].midi);
      assert.equal(h.hit(from).type,'correct');
      if(!hex)h.off(from,680);
      const step=h.hit(65,690);
      assert.equal(step.type,'ignored-slide-intermediate');
      assert.equal(step.eventId,events[1].id);
      assert.equal(h.session.slides.pending,null);
      assert.equal(h.session.stats().wrong,0);
      assert.equal(h.session.stats().correct,1);
      assert.equal(h.session.held.size,0);
      assert.equal(h.wheel(to>from?8191:-8192,730),null);
      assert.ok(!h.session.records[1].slots[0].hit);
      h.off(65,740);
      assert.equal(h.hit(to,755).type,'correct');
      assert.equal(h.session.stats().correct,2);
      assert.equal(h.session.stats().wrong,0);
    }
  });
  test(label+' follows several connected frets and can switch from notes to wheel input',()=>{
    const h=harness(mode,hex,longerSlide,noFilters);
    h.hit(64);
    for(const [pitch,at] of [[65,110],[66,355],[67,490],[68,710]]){
      h.off(pitch-1,at-4);
      assert.equal(h.hit(pitch,at).type,'ignored-slide-intermediate');
    }
    h.off(68,750);
    assert.equal(h.hit(69,755).type,'correct');
    assert.equal(h.session.stats().wrong,0);
    const mixed=harness(mode,hex,cases[0][0],{...noFilters,pitchBendRange:12});
    mixed.hit(64);mixed.off(64,670);
    assert.equal(mixed.hit(65,680).type,'ignored-slide-intermediate');
    assert.equal(mixed.wheel(683,770).type,'legato');
    assert.equal(mixed.session.stats().correct,2);
    assert.equal(mixed.session.stats().wrong,0);
  });
  test(label+' protects only connected, isolated pitches strictly toward a written slide destination',()=>{
    const missingStart=harness(mode,hex,cases[0][0],noFilters);
    assert.equal(missingStart.hit(65).type,'wrong');
    for(const reason of ['unmarked','hammer','pull','gap','channel','opposite','overshoot','overlap','break','pause']){
      const events=structuredClone(reason==='hammer'?pair:reason==='pull'?cases.at(-1)[0]:cases[0][0]);
      if(reason==='unmarked')delete events[1].notes[0].legatoFrom;
      if(reason==='break')events[1].practiceBreakBefore=true;
      const h=harness(mode,hex,events,noFilters),from=events[0].notes[0].midi;
      h.hit(from);
      if(reason==='pause'){
        if(h.wait){h.wait.toggle();h.wait.toggle();}
        else{h.session.setRunning(false,100);h.session.setRunning(true,200);}
      }
      h.off(from,reason==='gap'?635:690);
      const input=reason==='channel'?{channel:3}:reason==='overlap'?{channelNoteCount:2}:{};
      const note=reason==='opposite'?63:reason==='overshoot'?67:65;
      assert.equal(h.hit(note,700,input).type,'wrong',reason);
      assert.equal(h.session.stats().wrong,1,reason);
    }
    const reversed=harness(mode,hex,longerSlide,noFilters);
    reversed.hit(64);reversed.off(64,490);
    assert.equal(reversed.hit(67,500).type,'ignored-slide-intermediate');
    reversed.off(67,690);
    assert.equal(reversed.hit(66,700).type,'wrong');
    if(mode==='realtime'){
      const late=harness(mode,hex,repeatedMiddle,noFilters);
      late.hit(64);late.off(64,1499);
      const next=late.hit(65,1500);
      assert.equal(next.type,'correct');
      assert.equal(next.eventId,repeatedMiddle[2].id);
      assert.equal(late.session.stats().missed,1);
    }
  });
  test(label+' fretted gauge follows the raw key through both slide directions without changing credit',()=>{
    for(const [events,kind,mid,end] of cases){
      if(kind!=='slide')continue;
      const h=harness(mode,hex,events),state=display(events),gauge=createLivePitchGauge();
      const [a,b]=events,channel=hex?2:1,from=a.notes[0].midi,goal=b.notes[0].midi;
      if(h.wait){
        state.mode='wait';
        state.waitTrainer={active:true,phase:'waiting',currentEvent:a};
      }
      const pick={type:'note-on',channel,midi:from};
      state.midi.activeNotes.set(channel+':'+from,pick);
      gauge.observe(state,pick,pitchGaugePreview(state));
      assert.equal(h.hit(from).type,'correct');
      if(h.wait)state.waitTrainer.currentEvent=b;
      else state.tickPosition=b.startTick;
      const target=pitchGaugePreview(state);
      const start=slideReading(gauge.read(state,target));
      assert.equal(target.goal,goal);
      assert.equal(target.from,from);
      assert.equal(start.position<start.goal,from<goal);
      const move={type:'pitch-bend',channel,bendValue:mid};
      gauge.observe(state,{...move,channel:7});
      assert.equal(gauge.read(state,target).pitch,from);
      gauge.observe(state,move);
      assert.ok(Math.abs(slideReading(gauge.read(state,target)).position-50)<0.2);
      assert.equal(h.wheel(mid,909),null);
      assert.equal(h.session.stats().correct,1);
      gauge.observe(state,{...move,bendValue:end});
      assert.ok(gauge.read(state,target).inside);
      state.slideGaugeFretted='off';
      assert.equal(gauge.read(state,target),null);
      assert.equal(h.wheel(end,946).type,'legato');
      assert.equal(h.session.stats().correct,2);
      assert.equal(h.session.stats().wrong,0);
      state.slideGaugeFretted='written';
      gauge.observe(state,{type:'note-off',midi:from,channel});
      assert.equal(gauge.read(state,target),null);
    }
  });
  test(label+' grades only the landing pitch for each marked connection',()=>{
    for(const [events,kind,intermediate,endpoint] of cases){
      const h=harness(mode,hex,events);
      const from=events[0].notes[0].midi,to=events[1].notes[0].midi;
      assert.equal(h.hit(from).type,'correct');
      if(intermediate)assert.equal(h.wheel(intermediate,909),null);
      assert.equal(h.wheel(endpoint,920,{channel:7}),null);
      const result=h.wheel(endpoint,946);
      assert.equal(result.type,'legato');assert.equal(result.continuation,kind);
      assert.equal(result.freshAttack,false);assert.equal(result.pitch.rawMidi,from);
      assert.equal(result.midi,to);assert.deepEqual(result.noteIds,[events[1].notes[0].id]);
      assert.equal(h.session.feedbackHistory()[1].legato,kind);
      assert.equal(h.wheel(endpoint,970),null);
      assert.equal(h.session.stats().correct,2);assert.equal(h.session.stats().wrong,0);
      if(h.wait)assert.equal(h.wait.phase,'complete');
      else assert.equal(result.deltaMs,196);
    }
  });

  test(label+' follows a return to center but does not carry into a repeated note',()=>{
    const h=harness(mode,hex,chain,{allowWrittenBendRanges:false});
    h.hit(64);
    assert.equal(h.wheel(1365,750).continuation,'hammer-on');
    assert.equal(h.wheel(0,1500).continuation,'pull-off');
    assert.equal(h.wheel(0,2250),null);assert.equal(h.session.stats().correct,3);
    h.off(64,2260);assert.equal(h.hit(64,2270,{velocity:1}).type,'correct');
    assert.equal(h.session.stats().correct,4);
  });

  test(label+' one landing cannot also spend a repeated note via an immediate re-key',()=>{
    const h=harness(mode,hex,chain);
    h.hit(64);h.wheel(1365,750);h.off(64,755);
    assert.equal(h.hit(66,760).type,'ignored-legato-retrigger');
    assert.equal(h.wheel(-1364,1500).continuation,'pull-off');
    h.off(66,1510);
    assert.equal(h.hit(64,1520).type,'ignored-legato-retrigger');
    assert.equal(h.session.stats().correct,3);assert.equal(h.session.stats().wrong,0);
    h.off(64,1530);
    assert.equal(h.hit(64,2250).type,'correct');
  });

  test(label+' respects device range, release, new input, pause and fresh attacks',()=>{
    for(const [range,value] of [[2,8191],[12,1365],[24,683]]){
      const h=harness(mode,hex,pair,{pitchBendRange:range});h.hit(64);
      assert.equal(h.wheel(value,40),null);
      assert.equal(h.wheel(value,750).type,'legato');
    }
    for(const scenario of ['disabled','wrong range','release','replacement','pause','wrong pitch']){
      const h=harness(mode,hex,pair,{pitchBendRange:scenario==='disabled'?0:scenario==='wrong range'?2:12});
      h.hit(scenario==='wrong pitch'?63:64);
      if(scenario==='release')h.off(64,200);
      if(scenario==='replacement')h.hit(65,500);
      if(scenario==='pause'){
        if(h.wait){h.wait.toggle();h.wait.toggle();}
        else{h.session.setRunning(false,200);h.session.setRunning(true,300);}
      }
      assert.equal(h.wheel(1365,750),null,scenario);
      assert.equal(Boolean(h.session.records[1].slots[0].hit),false);
      if(h.wait && scenario==='wrong pitch')assert.equal(h.hit(64,760).type,'correct');
      const attack=h.hit(66,780);
      if(!hex && ['disabled','wrong range'].includes(scenario)){
        // The first key is still held. After 15 ms this must grade as a fresh attack.
        assert.equal(attack.type,'pending-poly-overlap');
        if(h.wait)h.wait.advance(796);else h.session.advance(796,1,796);
        assert.equal(h.session.lastFeedback.type,'correct');
        assert.equal(h.session.records[1].slots[0].hitAt,780);
      }else assert.equal(attack.type,'correct',scenario);
    }
  });

  test(label+' leaves unmarked, ambiguous and expressive notes on the ordinary grading path',()=>{
    for(const change of [
      ([,b])=>delete b.notes[0].legatoFrom,
      ([,b])=>b.notes[0].legatoFrom.noteId='another occurrence',
      ([,b])=>b.practiceBreakBefore=true,
      ([a])=>a.notes[0].bendRange={min:64,max:66},
      ([,b])=>b.notes[0].bendRange={min:66,max:68},
      ([a])=>a.notes[0].hasVibrato=true,
      ([a])=>a.notes[0].tieDestinationId='tie',
      ([,b])=>b.notes.push({...b.notes[0],id:'chord',midi:70,string:1}),
      ([,b])=>b.notes.push({...b.notes[0],id:'unison',string:1}),
    ]){
      const events=structuredClone(pair);change(events);
      const h=harness(mode,hex,events);h.hit(64);
      assert.equal(h.wheel(1365,750),null);assert.equal(h.session.stats().correct,1);
    }
  });
}

for(const mode of ['collect','together','realtime']){
  const play=(events=cases[0][0],options={})=>harness(mode,false,events,
    {pitchBendRange:0,pitchSettlingMs:0,ignoreBriefErrors:false,...options});
  const tick=(h,at)=>h.wait?h.wait.advance(at):h.session.advance(at,1,at);
  test(mode+' Poly connects 5h7p5 at the original attack times with Ignore bends or a wheel return',()=>{
    for(const gap of [0,8,15])for(const pitchBendRange of [0,12]){
      const h=play(chain,{pitchBendRange});
      h.hit(64);
      assert.equal(h.hit(66,750,{channelNoteCount:2}).type,'pending-poly-overlap');
      tick(h,750+gap);
      assert.equal(h.session.stats().correct,1);
      h.off(64,750+gap);
      assert.equal(h.session.records[1].slots[0].hitAt,750);
      if(pitchBendRange){
        assert.equal(h.wheel(-1365,1500).continuation,'pull-off');
      }else{
        assert.equal(h.wheel(-1365,1490),null);
        assert.equal(h.hit(64,1500,{channelNoteCount:2}).type,'pending-poly-overlap');
        h.off(66,1500+gap);
      }
      assert.equal(h.session.records[2].slots[0].hitAt,1500);
      assert.equal(h.session.stats().correct,3);
      assert.equal(h.session.stats().wrong,0);
      assert.ok(!h.session.records[3].slots[0].hit);
    }
  });
  test(mode+' Poly counts a wheel landing and its overlapping replacement key only once',()=>{
    for(const events of [chain,repeatedSlide]){
      const h=play(events,{pitchBendRange:12});
      h.hit(64);
      for(let i=1;i<events.length-1;i++){
        const from=events[i-1].notes[0].midi,to=events[i].notes[0].midi,at=i*750;
        assert.equal(h.wheel(to>from?1365:-1365,at).type,'legato');
        assert.equal(h.hit(to,at+10,{channelNoteCount:2}).type,'pending-poly-overlap');
        h.off(from,at+25);
        assert.equal(h.session.lastFeedback.type,'ignored-legato-retrigger');
        assert.equal(h.session.stats().correct,i+1);
        assert.equal(h.session.stats().wrong,0);
      }
      const repeat=events.at(-1).notes[0].midi,at=(events.length-1)*750;
      h.off(repeat,at-100);
      assert.equal(h.hit(repeat,at).type,'correct');
      assert.equal(h.session.stats().correct,events.length);
    }
  });
  test(mode+' Poly keeps the 60 ms retrigger and 15 ms overlap limits independent of presets',()=>{
    const state={mode:mode==='realtime'?mode:'wait',inputMode:'single-channel',midi:{}};
    for(const name of presetNames)for(const [delay,overlap] of [[60,15],[61,10],[10,16]]){
      const h=play(chain,{...presetChanges(state,name).practice,pitchBendRange:12});
      h.hit(64);
      assert.equal(h.wheel(1365,750).continuation,'hammer-on');
      const key=h.hit(66,750+delay,{channelNoteCount:2});
      assert.equal(key.type,delay<=60?'pending-poly-overlap':'wrong',name);
      h.off(64,750+delay+overlap);
      const connected=delay<=60 && overlap<=15;
      assert.equal(h.session.stats().wrong,connected?0:1,name);
      assert.equal(h.wheel(-1365,1500)?.continuation,connected?'pull-off':undefined,name);
    }
  });
  test(mode+' Poly keeps wrong frets, chords and ambiguous hammer-on or pull-off overlaps on normal grading',()=>{
    for(const [events,kind] of cases){
      if(kind==='slide')continue;
      const [from,to]=events.map(e=>e.notes[0].midi);
      const wrong=play(events);
      wrong.hit(from);
      assert.equal(wrong.hit(65,750,{channelNoteCount:2}).type,'wrong');
      wrong.off(from,755);
      assert.equal(wrong.session.stats().wrong,1);
      for(const reason of ['unmarked','chord','additional voice','channel','already ringing']){
        const copy=structuredClone(events);
        if(reason==='unmarked')delete copy[1].notes[0].legatoFrom;
        if(reason==='chord')copy[1].notes.push({...copy[1].notes[0],id:'partner',midi:70,string:1});
        const h=play(copy);
        h.hit(from,0,{channelNoteCount:reason==='already ringing'?2:1});
        const attack=h.hit(to,750,{channelNoteCount:reason==='additional voice'?3:2,channel:reason==='channel'?2:1});
        assert.equal(attack.type,'correct',reason);
        assert.equal(attack.complete,reason!=='chord',reason);
        if(reason==='chord')assert.equal(h.hit(70,757,{channelNoteCount:3}).complete,true);
      }
    }
    const h=play(chain,{pitchBendRange:12});
    h.hit(64);
    h.hit(66,750,{channelNoteCount:2});
    h.off(64,765.1);
    assert.equal(h.session.stats().correct,2);
    assert.equal(h.wheel(-1365,1500),null,'a long overlap cannot establish a single wheel voice');
    assert.equal(h.session.stats().correct,2);
  });
  test(mode+' Poly waits up to 15 ms for the old key on both passing and landing notes',()=>{
    for(const [events,kind] of cases)for(const gap of [0,8,15]){
      if(kind!=='slide')continue;
      const h=play(events),[from,to]=events.map(e=>e.notes[0].midi);
      h.hit(from);
      assert.equal(h.hit(65,700,{channelNoteCount:2}).type,'pending-poly-overlap');
      tick(h,700+gap);
      assert.equal(h.session.stats().wrong,0);
      h.off(from,700+gap);
      assert.equal(h.session.lastFeedback.type,'ignored-slide-intermediate');
      assert.equal(h.hit(to,750,{channelNoteCount:2}).type,'pending-poly-overlap');
      assert.equal(h.session.stats().correct,1);
      h.off(65,750+gap);
      assert.equal(h.session.records[1].slots[0].hitAt,750);
      assert.equal(h.session.stats().correct,2);
      assert.equal(h.session.stats().wrong,0);
      if(h.wait)assert.equal(h.wait.phase,'complete');
    }
  });
  test(mode+' Poly resolves a sustained overlap, another attack or the new key releasing first as normal input',()=>{
    for(const reason of ['timeout','late','new off','third']){
      const h=play();
      h.hit(64);h.hit(65,700);
      if(reason==='timeout')tick(h,716);
      if(reason==='late')h.off(64,715.1);
      if(reason==='new off')h.off(65,706);
      if(reason==='third')h.hit(63,705,{channelNoteCount:3});
      assert.equal(h.session.overlap,null);
      assert.equal(h.session.stats().wrong,reason==='third'?2:1);
      tick(h,740);
      assert.equal(h.session.stats().correct,1);
    }
    for(const reason of ['channel','opposite','third','hammer','paused']){
      const h=play(reason==='hammer'?pair:cases[0][0]);
      h.hit(64);
      if(reason==='paused'){
        h.hit(65,680);
        if(h.wait){h.wait.toggle();h.wait.toggle();}
        else{h.session.setRunning(false,685);h.session.setRunning(true,690);}
        assert.equal(h.session.overlap,null);
        h.off(64,690);
        assert.equal(h.session.stats().wrong,0);
      }else{
        const extra=reason==='channel'?{channel:2}:reason==='third'?{channelNoteCount:3}:{};
        assert.equal(h.hit(reason==='opposite'?63:65,700,extra).type,'wrong',reason);
      }
    }
  });
  test(mode+' Poly overlapping replacements keep the real slide guitar hold and reject an ambiguous wheel',()=>{
    const h=play(cases[0][0],{slideGuitar:'balanced',pitchBendRange:12});
    h.hit(64);tick(h,50);
    h.hit(65,700);h.wheel(1365,705);h.off(64,710);
    assert.equal(h.session.stats().correct,1);
    h.hit(66,750);h.off(65,765);
    tick(h,789);assert.equal(h.session.stats().correct,1);
    tick(h,790);assert.equal(h.session.stats().correct,2);
    assert.equal(h.session.stats().wrong,0);
  });
}

test('Realtime preserves a Poly landing across the window end, including speed and latency',()=>{
  const h=harness('realtime',false,repeatedMiddle,{pitchBendRange:0,latencyMs:30});
  h.session.anchorPosition(0,0,0.5);
  h.hit(64,30);
  h.hit(66,3020,{channelNoteCount:2}); // adjusted score time 1495, window ends at 1500
  h.session.advance(1501,0.5,3032);
  assert.equal(h.session.stats().missed,0);
  h.off(64,3035);
  const slot=h.session.records[1].slots[0];
  assert.equal(slot.hitAt,3020);
  assert.equal(slot.hit.scoreMs,1495);
  assert.equal(slot.hit.deltaMs,1490);
  assert.equal(h.session.stats().correct,2);
  assert.equal(h.session.stats().wrong,0);
});

test('Poly capture keeps raw timing and attributes deferred grading to the original attack',()=>{
  const h=harness('collect',false,cases[0][0],{pitchBendRange:0});
  startMidiCapture();
  try{
    for(const [at,midi,off] of [[0,64],[700,65],[711,64,true],[750,66],[765,65,true]]){
      const input={type:off?'note-off':'note-on',at,channel:1,midi,velocity:off?0:90,
        raw:[off?128:144,midi,off?0:90],channelNoteCount:!off && at?2:1};
      const row=captureMidiEvent(input,{accepted:true,receivedAt:at});
      captureMidiOutcome(row,h.wait.noteOn(input));
    }
    const rows=midiCaptureReport().events;
    assert.deepEqual(rows.map(r=>r.at),[0,700,711,750,765]);
    assert.deepEqual(rows.map(r=>r.grading?.type),['correct','ignored-slide-intermediate',undefined,'correct',undefined]);
    assert.equal(rows[0].durationMs,711);
    assert.equal(rows[1].channelNoteCount,2);
    assert.equal(rows[1].polyOverlap.elapsedMs,11);
    assert.equal(rows[3].polyOverlap.confirmed,true);
  }finally{stopMidiCapture();}
});

for(const mode of ['collect','realtime'])test(mode+' Poly rejects ambiguous wheel ownership even after the extra string releases',()=>{
  for(const overlap of ['pre-play','before','after']){
    const h=harness(mode,false);
    if(overlap==='before')h.hit(62,0);
    h.hit(64,10,overlap==='pre-play'?{channelNoteCount:2}:{});
    if(overlap==='after')h.hit(62,30);
    assert.equal(h.wheel(1365,750),null);
    h.off(62,780);assert.equal(h.wheel(1365,800),null);
    assert.equal(h.hit(66,900).type,'correct');
  }
  const h=harness(mode,false);h.hit(62,0,{channel:3});h.hit(64,10);
  assert.equal(h.wheel(1365,750).type,'legato','a separate channel is independent');
});

test('Realtime uses arrival time with speed, latency, half-open windows, skipped notes and resets',()=>{
  for(const at of [1399,1400,1640,3020]){
    const h=harness('realtime',false,pair,{latencyMs:20});
    h.session.anchorPosition(0,0,0.5);h.hit(64,20);
    const hit=h.wheel(1365,at);
    if(at<1400||at>=3020)assert.equal(hit,null);
    else assert.equal(hit.deltaMs,at-1520);
  }
  const h=harness('realtime',true);h.hit(64);
  h.session.advance(1500);assert.equal(h.wheel(1365,800),null);
  h.session.reset(750);h.session.started=true;h.session.anchorPosition(0,0);
  assert.equal(h.wheel(1365,800),null);
});

test('a connected pitch updates the written note without inventing a physical fret',()=>{
  const h=harness('collect',true);h.hit(64);
  const result=h.wheel(1365,750),view=new FretboardHeldNotes(),held={channel:2,midi:64};
  const states={[pair[1].notes[0].id]:'correct'};
  assert.equal(view.remember({type:'pitch-bend',channel:2},result,new Map([['2:64',held]])),true);
  assert.equal(view.creditedPitch(held,states),66);
  assert.deepEqual(view.visible([held],{noteStates:states}),[]);
});

test('Poly includes a key held before Play and records the actual wheel credit after a clean retry',async t=>{
  const input={id:'poly',name:'Test Poly',addEventListener(_,receive){this.receive=receive;},removeEventListener(){}};
  const original=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  t.after(()=>{
    stopMidiCapture();
    if(original)Object.defineProperty(globalThis,'navigator',original);
    else delete globalThis.navigator;
  });
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
    requestMIDIAccess:async()=>({inputs:new Map([[input.id,input]])})}});
  const {wait}=harness('collect',false);
  wait.stop();
  AppState.mode='wait';AppState.expectedEvents=pair;
  await initMidiRouter({onMidiEvent:note=>wait.noteOn(note)});
  setActiveMidiInput(input.id);
  const send=(timeStamp,...data)=>input.receive({timeStamp,data});
  send(0,144,60,90);
  wait.start();startMidiCapture();
  send(100,144,64,90);send(200,128,60,0);send(850,224,85,74);
  assert.equal(wait.session.stats().correct,1);
  send(900,128,64,0);send(901,224,0,64);
  wait.restartAt(0);
  send(1000,144,64,90);send(1750,224,85,74);
  stopMidiCapture();
  assert.equal(wait.session.stats().correct,2);
  const rows=midiCaptureReport().events;
  assert.equal(rows[0].channelNoteCount,2);assert.equal(rows[2].grading,null);
  assert.equal(rows.at(-2).channelNoteCount,1);
  const last=rows.at(-1);
  assert.deepEqual(last.raw,[224,85,74]);assert.equal(last.grading.freshAttack,false);
  assert.equal(last.grading.type,'legato');assert.equal(last.grading.continuation,'hammer-on');
  assert.equal(last.grading.target.notes[0].legatoFrom.kind,'hammer-on');
});
