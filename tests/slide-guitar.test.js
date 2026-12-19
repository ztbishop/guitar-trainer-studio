import test from 'node:test';
import assert from 'node:assert/strict';
import {WaitController} from '../js/wait-controller.js';
import {RealtimeSession} from '../js/realtime-session.js';
import {slideReading} from '../js/bend-feedback.js';
import {nativeAlphaTab} from './fretboard-fixtures.js';
import {buildPlaybackTimeline,getPracticeEvents} from '../js/score-playback.js';

function music(tex){
  const lib=nativeAlphaTab(),settings=new lib.Settings(),parser=new lib.importer.AlphaTexImporter();
  parser.initFromString('\\tempo 80 . '+tex,settings);
  const bytes=new lib.exporter.Gp7Exporter().export(parser.readScore(),settings);
  const score=lib.importer.ScoreLoader.loadScoreFromBytes(bytes,settings);
  const midi=new lib.midi.MidiFile();
  const generator=new lib.midi.MidiFileGenerator(score,settings,new lib.midi.AlphaSynthMidiFileHandler(midi));
  generator.generate();
  return getPracticeEvents(buildPlaybackTimeline(generator.tickLookup,{tempo:score.tempo}),'0');
}
const plain=music('5.2.4 7.2.4 7.2.4 r.4');
const chain=music('5.2{sl}.4 7.2{ss}.4 5.2.4 5.2.4');
const hammer=music('5.2{h}.4 7.2{h}.4 5.2.4 r.4');
const chord=music('(5.2 5.3).4 r.4 r.2');
const single=music('5.2.4 r.4 r.2');

function player(mode,hex,events=plain,settings={}){
  const channel=hex?2:1,options={mode,hex,slideGuitar:'balanced',...settings};
  const speed=options.speed??1;
  let now=0,wait,session;
  if(mode==='realtime'){
    session=new RealtimeSession(events,options);
    session.started=true;session.anchorPosition(0,0,speed);
  }else{
    wait=new WaitController({acquire(){},hold(){},finish(){},release(){},pause(){}},()=>{},()=>now);
    wait.configure(events,events.at(-1).endTick,hex,false,options);
    wait.start();session=wait.session;
  }
  function send(type,at,data){
    now=at;
    const note={type,channel,at,stringHint:hex?2:null,...data};
    if(wait)return wait.noteOn(note);
    if(type==='note-off')return session.noteOff(note);
    if(type==='pitch-bend')return session.pitchBend(note);
    return session.noteOn(note,session.scoreTime(at),speed);
  }
  return {wait,session,stats:()=>session.stats(),gauge:()=>session.slides.feedback,
    tick(at){now=at;return wait?wait.advance(at):session.advance((at-session.latencyMs)*speed,speed,at);},
    pick:(midi=64,at=0,data={})=>send('note-on',at,{midi,velocity:80,...data}),
    off:(midi,at)=>send('note-off',at,{midi}),
    wheel:(cents,at,data={})=>send('pitch-bend',at,{bendValue:Math.round(cents*8192/(100*(settings.pitchBendRange||12))),...data})};
}

for(const mode of ['collect','together','realtime'])for(const hex of [false,true]){
  const name=mode+(hex?' Hex':' Poly');
  const play=(events,options)=>player(mode,hex,events,options);
  test(name+' keeps Standard, disabled wheel, hammer/pull, chord and bend grading separate',()=>{
    for(const options of [{slideGuitar:'standard'},{pitchBendRange:0},{slideGuitar:'invalid'}]){
      const h=play(plain,options);
      assert.equal(h.pick().type,'correct');assert.equal(h.gauge(),null);
    }
    const h=play(hammer);
    assert.equal(h.pick().type,'correct');
    assert.equal(h.wheel(200,750).continuation,'hammer-on');
    assert.equal(h.wheel(0,1500).continuation,'pull-off');
    assert.equal(h.gauge(),null);
    const c=play(chord);
    assert.equal(c.pick().type,'correct');assert.equal(c.gauge(),null);
    const bent=structuredClone(single);
    Object.assign(bent[0].notes[0],{bendRange:{min:64,max:66},bendPath:[64,66]});
    const b=play(bent,{bendAccuracy:'accurate'});
    assert.equal(b.pick().type,'bend-start');assert.equal(b.gauge(),null);
    assert.equal(b.wheel(200,400).type,'bend-complete');
    assert.equal(play(bent).pick(65).type,'correct');
  });
  test(name+' applies cents to fresh sounding pitch, including nominally correct keys',()=>{
    for(const [slideGuitar,cents] of [['precise',15],['balanced',25],['forgiving',40]]){
      for(const sign of [1,-1])for(const offset of [-1,1]){
        const h=play(plain,{slideGuitar});
        assert.equal(h.pick().type,'slide-start');
        h.wheel(sign*(cents+offset),12);h.tick(250);
        assert.equal(h.stats().correct,offset<0?1:0);
        assert.equal(h.stats().wrong,offset>0?1:0);
      }
    }
  });
  test(name+' 200 ms inclusive slide-in, 40 ms hold, both directions, one attack only',()=>{
    for(const sign of [1,-1]){
      const h=play(plain,{pitchSettlingMs:0});
      h.pick(64-3*sign);h.wheel(100*sign,50);h.wheel(200*sign,180);
      assert.equal(h.stats().wrong,0);
      h.wheel(280*sign,200);h.tick(239);
      assert.equal(h.stats().correct,0);assert.equal(h.stats().wrong,0);
      h.tick(240);
      assert.equal(h.stats().correct,1);assert.equal(h.stats().wrong,0);
      assert.equal(h.session.records[0].slots[0].hitAt,200);
      assert.equal(h.session.feedbackHistory()[0].slide.offsetCents,-20*sign);
      h.wheel(300*sign+200,780);h.tick(900);
      assert.equal(h.stats().correct,1,'unmarked next note still needs a pick');
      const late=play();
      late.pick(64-3*sign);late.wheel(300*sign,201);late.tick(280);
      assert.equal(late.stats().correct,0);assert.equal(late.stats().wrong,1);
    }
  });
  test(name+' crossing, overshoot, stable re-entry and vibrato use the right arrival',()=>{
    const h=play();
    h.pick(63);h.wheel(100,25);h.wheel(150,61);h.tick(90);
    assert.equal(h.stats().correct,0);
    h.wheel(115,130);h.wheel(89,135);h.tick(170);
    assert.equal(h.session.records[0].slots[0].hitAt,130);
    h.wheel(135,185);h.wheel(60,200);h.tick(270);
    assert.equal(h.stats().wrong,0);assert.equal(h.stats().correct,1);
    const skipped=play();
    skipped.pick(63);skipped.wheel(100,20);skipped.wheel(145,50);skipped.tick(250);
    assert.equal(skipped.stats().correct,0);assert.equal(skipped.stats().wrong,1);
  });
  test(name+' marked chain follows a single key past 200 ms, without inventing another pick',()=>{
    const h=play(chain);
    h.pick();h.wheel(100,909);h.wheel(180,946);h.tick(985);
    assert.equal(h.stats().correct,1);h.tick(986);
    assert.equal(h.stats().correct,2);
    assert.equal(h.session.lastFeedback.type,'legato');
    assert.equal(h.session.lastFeedback.continuation,'slide');
    h.wheel(95,1450);h.wheel(0,1520);h.tick(1580);
    assert.equal(h.stats().correct,3);assert.equal(h.stats().wrong,0);
    h.wheel(0,2300);h.tick(2380);
    assert.equal(h.stats().correct,3);
    assert.equal(h.session.feedbackHistory()[2].slide.rawMidi,64);
  });
  test(name+' intermediate Note Ons must be linked, short, directional and on the same channel',()=>{
    const h=play(chain);h.pick();h.off(64,708);
    assert.equal(h.pick(65,721).type,'ignored-slide-intermediate');
    h.off(65,745);h.pick(66,755);h.tick(800);
    assert.equal(h.stats().wrong,0);assert.equal(h.stats().correct,2);
    const lost=play(chain);lost.pick();lost.off(64,620);
    assert.notEqual(lost.pick(65,750).type,'ignored-slide-intermediate');
    lost.tick(1000);assert.equal(lost.stats().wrong,1);
    const opposite=play(chain);opposite.pick();opposite.off(64,700);
    assert.notEqual(opposite.pick(63,720).type,'ignored-slide-intermediate');
    opposite.tick(950);assert.equal(opposite.stats().wrong,1);
  });
  test(name+' release before dwell, wrong channels, pause and overlap never grant credit',()=>{
    const h=play();
    h.pick(62);h.wheel(200,100,{channel:5});h.tick(150);
    assert.equal(h.stats().correct,0);
    h.wheel(200,155);h.off(62,194);h.wheel(200,210);h.tick(300);
    assert.equal(h.stats().correct,0);assert.equal(h.stats().wrong,1);
    const exact=play();
    exact.pick(62);exact.wheel(200,100);exact.off(62,140);
    assert.equal(exact.stats().correct,1);
    const paused=play();paused.pick(62);paused.wheel(200,15);
    if(paused.wait)paused.wait.toggle();else paused.session.setRunning(false,20);
    paused.tick(400);assert.equal(paused.stats().correct,0);assert.equal(paused.gauge(),null);
    if(!hex){
      const ambiguous=play();ambiguous.pick(62,0,{channelNoteCount:2});ambiguous.wheel(200,20);
      ambiguous.tick(250);assert.equal(ambiguous.stats().correct,0);
      const overlap=play();overlap.pick(62);overlap.wheel(200,20);overlap.pick(57,30);overlap.wheel(200,65);
      overlap.tick(310);assert.equal(overlap.stats().correct,0);
    }
  });
  test(name+' brief errors can forgive a short release without supplying a hit',()=>{
    const h=play(plain,{ignoreBriefErrors:true,minErrorMs:30});
    h.pick(62);h.off(62,25);h.tick(270);
    assert.equal(h.stats().wrong,0);assert.equal(h.stats().correct,0);
    h.pick(62,300);h.off(62,330);h.tick(550);
    assert.equal(h.stats().wrong,1);
  });
  test(name+' unmarked re-keys need an actual intermediate step inside the same approach',()=>{
    for(const direction of [-1,1]){
      const h=play(),first=64-2*direction,middle=64-direction;
      h.pick(first);h.off(first,50);
      assert.equal(h.pick(middle,66).type,'ignored-slide-intermediate');
      h.off(middle,97);h.pick(64,115);h.tick(160);
      assert.equal(h.stats().correct,1);assert.equal(h.stats().wrong,0);
      const retry=play();retry.pick(first);retry.off(first,50);retry.pick(64,65);retry.tick(120);
      assert.equal(retry.stats().correct,1);assert.equal(retry.stats().wrong,1);
      const late=play();late.pick(first);late.off(first,100);late.pick(middle,125);late.off(middle,190);
      late.pick(64,205);late.tick(250);
      assert.equal(late.stats().wrong,1);
      const stale=play();stale.pick(first);stale.off(first,80);stale.wheel(200*direction,100);
      stale.tick(155);assert.equal(stale.stats().correct,0);assert.equal(stale.stats().wrong,1);
    }
  });
  test(name+' an unrelated channel cannot cancel the held pitch',()=>{
    const h=play();
    h.pick(62);h.wheel(200,50);h.pick(57,64,{channel:5});h.tick(155);
    assert.equal(h.stats().correct,1);assert.equal(h.stats().wrong,1);
  });
}
test('Realtime can start a slide before early grace but arrival still needs the normal window',()=>{
  const target=structuredClone(single);
  target[0].startTimeMs=500;target[0].endTimeMs=1250;target[0].targetEndTimeMs=1250;
  const h=player('realtime',false,target);
  h.pick(62,300);h.wheel(200,490);h.tick(540);
  assert.equal(h.stats().correct,1);assert.equal(h.stats().wrong,0);
  assert.equal(h.session.records[0].slots[0].hit.deltaMs,-10);
  const early=player('realtime',false,target);
  early.pick(62,300);early.wheel(200,330);early.tick(540);
  assert.equal(early.stats().correct,0);
  const exact=player('realtime',false,target);
  assert.equal(exact.pick(64,300).type,'wrong');
});
test('a final Realtime hold can finish after the last periodic tick',()=>{
  const h=player('realtime',true,single);
  h.pick(62,680);h.tick(700);h.wheel(200,705);h.session.finish(750);
  assert.equal(h.stats().correct,1);assert.equal(h.stats().missed,0);
});
test('a slow tied bend can finish on the same message that confirms a different slide',()=>{
  const notes=structuredClone(plain);
  Object.assign(notes[0].notes[0],{endTimeMs:1350,bendRange:{min:64,max:66},bendPath:[64,66]});
  const h=player('realtime',true,notes,{bendAccuracy:'accurate'});
  h.pick();h.pick(66,750,{channel:3});h.wheel(200,795);
  assert.equal(h.stats().correct,2);assert.equal(h.stats().missed,0);
});
test('Hex fret filtering allows a wide slide-in and still ignores an unrelated distant note',()=>{
  for(const mode of ['collect','realtime']){
    const options={filterScoreRange:true,rangeStaves:[{tuning:[64,59,55,50,45,40]}]};
    const h=player(mode,true,single,options);
    h.pick(71);h.wheel(-700,140);h.tick(200);
    assert.equal(h.stats().correct,1);assert.equal(h.stats().wrong,0);
    const untouched=player(mode,true,single,options);
    untouched.pick(71);untouched.tick(250);
    assert.equal(untouched.stats().correct,0);assert.equal(untouched.stats().wrong,0);
  }
});
test('Realtime uses compensated arrival time, preserves an in-time hold and rejects the next boundary',()=>{
  for(const speed of [.5,1,1.5])for(const offset of [-1,0]){
    const h=player('realtime',true,single,{speed,latencyMs:30});
    const at=750/speed+30+offset;
    h.pick(62,at-100);h.wheel(200,at);h.tick(at+45);
    assert.equal(h.stats().correct,offset===-1?1:0);
    assert.equal(h.stats().missed,offset===0?1:0);
    if(offset===-1)assert.ok(Math.abs(h.session.records[0].slots[0].hit.deltaMs-(at-30))<1e-6);
  }
});
test('fast notes shorten the hold, and slower playback restores it',()=>{
  const notes=structuredClone(single);
  notes[0].targetEndTimeMs=80;
  for(const speed of [.5,1,2]){
    const h=player('realtime',false,notes,{speed});
    h.pick(63);h.wheel(100,5);h.tick(5+20/speed-1);
    assert.equal(h.stats().correct,0);h.tick(5+20/speed);
    assert.equal(h.stats().correct,1);
  }
});
test('live display follows signed cents and distinguishes waiting, holding and confirmed grades',()=>{
  const h=player('collect',false);
  h.pick(62);
  assert.match(slideReading(h.gauge()).instruction,/higher.*200.*flat/);
  h.wheel(230,100);assert.match(slideReading(h.gauge()).instruction,/lower.*30.*sharp/);
  h.wheel(180,120);assert.match(slideReading(h.gauge()).instruction,/Hold/);
  h.tick(160);assert.match(slideReading(h.gauge()).instruction,/In tune/);
  assert.equal(h.gauge().held,true);
  h.off(62,180);
  assert.equal(h.gauge().held,false);
});
