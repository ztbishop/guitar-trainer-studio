// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {importTextTab} from '../js/text-tab/text-tab-import.js';
import {previewOrder,suggestOrder} from '../js/text-tab/text-tab-order.js';
import {midiAttacks} from '../js/text-tab/midi-attacks.js';
import {checkTabSource} from '../js/text-tab-library.js';

function group(top,others={}){
  return [...'eBGDAE'].map((s,i)=>s+'|'+(others[i]??(i?top.replace(/[^|]/g,'-'):top))+'|').join('\n');
}
const melody=group('-1--|-2--|-3--');
test('a restored margin keeps PDF columns, end dots and the full repeated passage',()=>{
  const opening=group('--1--',{2:'*----',3:'*----'});
  const ending=group('--2--',{2:'----*',3:'----*'}).split('\n').map(row=>row.slice(2)).join('\n');
  const text=opening+'\n\n'+ending;
  const r=importTextTab({text});
  assert.equal(r.reviewLevel,'warning');
  assert.equal(r.printed.join('\n'),text);
  assert.equal(r.targets,2);
  const bar=r.exercise.layout[1];
  assert.equal(bar.left+bar.columns[0],2.5);
  assert.ok(r.adjustments.some(a=>a.line===7&&a.column===0&&a.warning));
  const order=suggestOrder(r.exercise,r.printed).value;
  assert.equal(order,'1-2, 1-2');
  assert.deepEqual(importTextTab({text,order}).exercise.bars,[...r.exercise.bars,...r.exercise.bars]);
  assert.ok(!importTextTab({text:ending}).exercise);
  assert.ok(!importTextTab({text:text+'\n-----|'}).exercise);
  assert.ok(!importTextTab({text:text.replace('--2--|','--2-|')}).exercise);
});
const pitches=r=>midiAttacks(r.options.written.practiceMidi).entries.map(e=>e[1]);
test('an approved order copies the same chords and revisits the original PDF positions',()=>{
  const base=importTextTab({text:melody});
  const preview=previewOrder(base.exercise,'1–2, 1, 3');
  assert.equal(preview.targets,4);
  assert.deepEqual(pitches(base),[[65],[66],[67]]);
  const result=importTextTab({text:melody,order:preview.order});
  assert.deepEqual(pitches(result),[[65],[66],[65],[67]]);
  assert.deepEqual(result.pdf,base.pdf);
  const {boxes}=result.options.written.positions;
  assert.equal(boxes[1].x,boxes[3].x);
  assert.equal(boxes[3].highlights.source,3);
  assert.equal(result.targets,4);
  const timed=importTextTab({text:melody,order:preview.order,midi:result.options.written.practiceMidi});
  assert.ok(timed.options.timed);
  assert.equal(importTextTab({text:melody,order:preview.order,midi:base.options.written.practiceMidi}).options.timed,undefined);
});
test('missing, reversed, out-of-range and oversized orders fail before practice',()=>{
  const {exercise}=importTextTab({text:melody});
  for(const value of ['','2,1-3','1,3','1-2','1-4','3-1','0','1.5','1-3,','1-3x3','1-3,'.repeat(600)])
    assert.throws(()=>previewOrder(exercise,value));
  assert.throws(()=>importTextTab({text:melody,range:{start:0,end:6},order:'1-3'}),/whole song/);
  const dense=importTextTab({text:group('1-'.repeat(32))}).exercise;
  assert.throws(()=>previewOrder(dense,'1,'.repeat(375)+'1'),/12,000/);
});
test('paired signs, written endings, D.C. al Fine and explicit row counts produce editable proposals',()=>{
  const printed='      1___ 2___\n'+group('----|----|----',{1:'--1-|--2-|--3-',2:'*---|---*|----',3:'*---|---*|----'});
  const plan=text=>{
    const r=importTextTab({text});
    assert.ok(r.exercise,r.issues.written);
    return suggestOrder(r.exercise,r.printed);
  };
  assert.equal(plan(printed).value,'1-2, 1, 3');
  assert.equal(plan(melody+' x3').value,'1-3, 1-3, 1-3');
  assert.equal(plan('Fine.\n'+melody+'\n\n'+group('---1--')+'\nD.C. al Fine.').value,'1-4, 1-3');
  assert.equal(plan(melody).value,'1-3');
  assert.match(plan(printed+'\nThe MIDI does not play the repeats.').hint,/omits repeats/);
});
test('a Fine inside a row needs an aligned double bar and an explicit return',()=>{
  const text='1 |   Fine |   .\n'+group('-1----||-2-----')+'\n\n'+group('--0--');
  const plan=s=>{
    const r=importTextTab({text:s}),original=s.split('\n');
    original[original.length-2]+='|_D.C._al_Fine';
    return suggestOrder(r.exercise,r.printed,original).value;
  };
  assert.equal(plan(text),'1-3, 1');
  assert.equal(plan(text.replaceAll('||','|-')),'1-3');
  assert.equal(plan(text.replace('Fine','    ')),'1-3');
});
test('a printed itinerary must cover the whole score and agree with its numbered systems',()=>{
  const plan=(s,order)=>{
    const r=importTextTab({text:s+'\n'+order});
    assert.ok(r.exercise,r.issues.written);
    return suggestOrder(r.exercise,r.printed);
  };
  const music='0  | . |\n'+group('-1--|-2--')+'\n\n2  | . |\n'+group('-3--|-4--');
  const order='The order of play is measures 0-2, 1-2, 3.';
  assert.equal(plan(music,order).value,'1-3, 2-3, 4');
  assert.equal(plan(music.replace('2  |','3  |'),order).value,'1-4');
  for(const bad of [order+' (?)',order+'\n'+order,'Order of play: 0-1, 0-1, 3','Order of play: 0-3, 2-5'])
    assert.equal(plan(music,bad).value,'1-4');
});
test('explicit movement returns play the named section once without its internal repeats',()=>{
  const music='Movement I - Allegro - time: 3/4\n'+melody+'\n\nMovement II - Andante - time: 2/4\n'+group('-4-')+
    '\n\nMovement III - Allegro (without repeating the sections)';
  const plan=text=>{
    const r=importTextTab({text});
    return suggestOrder(r.exercise,r.printed).value;
  };
  assert.equal(plan(music),'1-4, 1-3');
  assert.equal(plan(music.replace('III - Allegro','III - Presto')),'1-4');
  assert.equal(plan(music.replace('without repeating','repeating')),'1-4');
});
test('a counted repeat needs a paired end and the count near that double bar',()=>{
  const print=group('----|----|',{1:'--1-|--2-|',2:'*---|---*|',3:'*---|---*|'});
  const plan=text=>{
    const r=importTextTab({text});
    return suggestOrder(r.exercise,r.printed).value;
  };
  assert.equal(plan(' Q  Q   3x H\n'+print),'1-2, 1-2, 1-2');
  assert.equal(plan(' 3x H\n'+print),'1-2, 1-2');
});
test('numbered sign and Coda need corroborating printed symbols at both destinations',()=>{
  const music='$\n1  | . |\n'+group('-1--')+'\n\n+\n2  | . |\n'+group('-2--')+
    '\n\n             Coda\n3  | . | . |\n'+group('-3--||-4--')+'\nD.S.\nal Coda\n'+
    '$ - (start of measure 1) segno - sign\n+ - (end of measure 2) Coda symbol';
  const plan=text=>{
    const r=importTextTab({text});
    assert.ok(r.exercise,r.issues.written);
    return suggestOrder(r.exercise,r.printed).value;
  };
  assert.equal(plan(music),'1-3, 1-2, 4');
  assert.equal(plan(music.replace('\n+\n','\n\n')),'1-4');
  assert.equal(plan(music.replace('end of measure 2','end of measure 9')),'1-4');
});
test('Even practice keeps every chord together and breaks dense bars into small measures',()=>{
  const text=group('-12'.repeat(39),{1:'-10'.repeat(39)});
  const w=importTextTab({text});
  const r=importTextTab({text,even:true,order:'1-2,1-2'});
  assert.equal(r.targets,78);
  assert.equal(r.notes,156);
  assert.ok(r.exercise.bars.every(b=>b.length<=8));
  assert.deepEqual(r.exercise.bars.flat(),[...w.exercise.bars.flat(),...w.exercise.bars.flat()]);
  assert.equal(pitches(r).length,78);
  assert.ok(pitches(r).every(c=>c.length===2));
  assert.equal(r.options.written.positions.measureCount,r.exercise.bars.length);
  for(const box of Object.values(r.options.written.positions.boxes))
    assert.ok(box.highlights.points.every(p=>p.x>=0&&p.x<=1));
  const long=group(Array(18).fill('-3-').join('|'));
  assert.equal(importTextTab({text:long,even:true}).targets,18);
  assert.equal(importTextTab({text:group('-29---'),even:true}).exercise,undefined);
});
test('simple ghost frets stay optional and never turn a bend target into another attack',()=>{
  const text=group('-3---5--(7)x--',{5:'-(0)(2)-------'})+'\n(n) Ghost note\nx Dead note';
  const raw=importTextTab({text,even:true});
  const plus=importTextTab({text,even:true,includeGhosts:true});
  assert.equal(raw.notes,2);
  assert.equal(plus.notes,5);
  assert.deepEqual(plus.pdf,raw.pdf);
  const bend=group('-3b(5)--')+'\n(n) Ghost note\nb Bend';
  assert.equal(importTextTab({text:bend,even:true,includeGhosts:true}).notes,1);
});
test('saved practice settings are validated and kept separate from original MIDI',()=>{
  const source={title:'Test',text:melody,tuning:'auto',capo:'auto',mode:'written',passage:'',even:true,includeGhosts:true,order:'1-3,2'};
  const check=extra=>checkTabSource({...source,...extra},{fileName:'Test.musicxml'},new Set());
  assert.deepEqual(check({}),source);
  for(const extra of [{order:'three'},{order:'1-99999'},{passage:'0:6'},{ignored:[0]},{even:undefined},{mode:'timed'},{includeGhosts:1}])
    assert.throws(()=>check(extra));
});
