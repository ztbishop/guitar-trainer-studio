// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {importTextTab} from '../js/text-tab/text-tab-import.js';
import {checkTabSource} from '../js/text-tab-library.js';
import {midiAttacks} from '../js/text-tab/midi-attacks.js';

function sheet(top,second,labels='eBGDAE'){
  return [...labels].map((name,i)=>name+'|'+([top,second][i]||'-'.repeat(top.length))+'|').join('\n');
}
const read=(text,extra={})=>importTextTab({text,notesOnly:true,...extra});
const frets=r=>r.exercise.bars.flat().map(c=>c.map(n=>n.fret));

test('Notes Only retries a failed system in place and keeps the surrounding chords and source',()=>{
  const intro=sheet('-2----','-3----'),end=sheet('-0----');
  const text=[intro,sheet('-3^5---','-1-----'),end].join('\n');
  assert.equal(importTextTab({text}).exercise,undefined);
  const r=read(text);
  assert.equal(r.simplifiedGroups,1);
  assert.equal(r.reviewLevel,'warning');
  assert.equal(r.lines.join('\n'),text);
  const spot=r.adjustments.find(a=>a.reason.startsWith('Notes Only'));
  assert.deepEqual([spot.start,spot.end,spot.warning],[6,12,true]);
  assert.deepEqual(frets(r),[[2,3],[3,1],[5],[0]]);
  assert.equal(midiAttacks(r.options.written.practiceMidi).entries.length,4);
  assert.equal(r.options.written.positions.measureCount,r.exercise.bars.length);
  assert.deepEqual(read(intro).exercise.bars,importTextTab({text:intro}).exercise.bars);
});

test('preserve attack order across long runs, bends and holds without extra targets',()=>{
  const text=sheet('-7b9r7b9r7--3^5---2====(2)====(2)--'+'6-'.repeat(17));
  const r=read(text);
  assert.deepEqual(frets(r).flat(),[7,3,5,2,...Array(17).fill(6)]);
  assert.ok(r.exercise.bars.every(bar=>bar.length<=8));
  assert.equal(r.exercise.even,true);
  const midi=r.options.written.practiceMidi;
  const withMidi=read(text,{midi});
  assert.equal(withMidi.options.timed,undefined);
  assert.match(withMidi.issues.timed,/Standard/);
  assert.throws(()=>read(text,{order:'1'}),/Standard/);
  assert.deepEqual(frets(read(sheet('--4^--4r---')+'\n| r Release')),[[4]]);
  assert.deepEqual(frets(read(sheet('-3^5---',null,'GDAE'),{instrument:'bass4'})),[[3],[5]]);
});

test('bar separators and comments can change layout but cannot conceal another passage',()=>{
  const plus=sheet('--7--|--5---','--8--|------').replaceAll('------------','-----|------')
    .replaceAll('|','+').replace(/\+$/gm,'-');
  assert.deepEqual(frets(read(plus)),[[7,8],[5]]);
  const mixed=sheet('--7--','--8--').replace(/^([eE])\|(.+)\|$/gm,'$1+$2+');
  assert.deepEqual(frets(read(mixed)),[[7,8]]);
  assert.deepEqual(frets(read(sheet('-3^5-- > 12x--'))),[[3],[5]]);
  assert.equal(read(sheet('-7*---')+'\n'+sheet('-3^5--')+'\n* = natural harmonics').exercise,undefined);
  const text=sheet('-3^5---').replace('e|-3^5---|','e|-3^5---| play twice');
  assert.deepEqual(frets(read(text)),[[3],[5]]);
  assert.equal(read(text.replace('play twice','play --7--')).exercise,undefined);
  assert.equal(read(sheet('-2----')+'\nNotes\n-----\n'+text).exercise,undefined);
});

test('unresolved pitch and incomplete strings block the whole draft',()=>{
  for(const token of ['29','0012','1234','<7>','7*','7b5','7b9r6','7^(9)','5=(3)','x2x3','x2','lyrics']){
    const r=read(sheet('-0----')+'\n'+sheet('-3^5---'+token+'--'));
    assert.equal(r.exercise,undefined,token);
    assert.ok(r.pdf&&r.issues.written);
  }
  assert.equal(read(sheet('-3^5---').split('\n').slice(1).join('\n')).exercise,undefined);
  assert.equal(read(sheet('-3^5---',null,'eBGDAG')).exercise,undefined);
});

test('library saves Notes Only as a written draft and rejects inconsistent options',()=>{
  const source={title:'Study',text:sheet('-3^5---'),tuning:'auto',capo:'auto',mode:'written',passage:'',notesOnly:true};
  const check=extra=>checkTabSource({...source,...extra},{fileName:'Study.musicxml'},new Set());
  assert.deepEqual(check({}),source);
  for(const extra of [{notesOnly:1},{order:'1'},{even:true},{includeGhosts:true},{mode:'timed'}])
    assert.throws(()=>check(extra));
});
