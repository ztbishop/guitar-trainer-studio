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

test('unmeasured bends and decorations simplify in place, with no extra release attacks',()=>{
  const text=sheet('------------------5----','-b8--r8b--8----8---7z--')
    +'\n'+sheet('-10b(hold)---8brb--r8---5brbr---7b9r(7)p5---')
    +'\n'+sheet('-8---r(8)p6--13b----r13--(15)b---')+'\n| b Bend\n| r Release';
  const r=read(text);
  assert.equal(importTextTab({text}).exercise,undefined);
  assert.equal(r.lines.join('\n'),text);
  assert.deepEqual(frets(r).flat(),[8,8,8,5,7,10,8,5,7,5,8,6,13,15]);
  const printed=[...new TextDecoder().decode(r.pdf).matchAll(/<([a-f0-9]*)> Tj/g)]
    .map(m=>Buffer.from(m[1],'hex').toString('latin1'));
  assert.equal(printed.slice(-r.lines.length).join('\n'),text);
  assert.ok(r.adjustments.some(a=>a.warning&&a.line===1&&a.column===3&&/extra marks/.test(a.reason)));
  assert.ok(r.adjustments.some(a=>a.warning&&/matching releases/.test(a.reason)));
  assert.deepEqual(frets(read(sheet('-5!--7?--8---','-4---6---9---'))),[[5,4],[7,6],[8,9]]);
  for(const token of ['7b9r(6)','7b9---b9','7??9','7q9','7b---r6','7---x3','8---r(7)p6','7---word---8'])
    assert.equal(read(sheet('-3^5---'+token+'--')).exercise,undefined,token);
});

test('Notes Only leaves articulation words on the page and keeps repeated ornament pitches in column order',()=>{
  const text=[sheet('-4--tenuto.---7--'),sheet('-3tr5--4g6g---'),sheet('-2tr3--2g1g---')].join('\n');
  assert.equal(importTextTab({text}).exercise,undefined);
  const r=read(text);
  assert.equal(r.lines.join('\n'),text);
  assert.deepEqual(frets(r).flat(),[4,7,3,5,4,6,2,3,2,1]);
  assert.equal(r.simplifiedGroups,3);
  for(const effect of ['trill','grace','articulation'])
    assert.ok(r.adjustments.some(a=>a.warning&&a.reason.includes(effect)));
  assert.equal(read(sheet('-4g6g---')).exercise,undefined);
  assert.equal(read(text+'\ng = ghost').exercise,undefined);
  assert.equal(read(text.replace('2tr3','2tr8')).exercise,undefined);
  assert.equal(read(sheet('-4--tenuto2---7--')).exercise,undefined);
});

test('Notes Only checks bend endpoints on the same string, including across rows',()=>{
  const key='\n| r Release';
  const turn=sheet('-7^|(8)7--3^5--');
  assert.deepEqual(frets(read(turn)),[[7],[3],[5]]);
  assert.deepEqual(frets(read(sheet('-3^5--24r---')+key)),[[3],[5],[24]]);
  const start=sheet('-11b(13)---')+'\n';
  assert.deepEqual(frets(read(start+sheet('-(13)b11--9---')+key)),[[11],[9]]);
  assert.deepEqual(frets(read(sheet('-11b(13)-(13)-(13)r11p9--')+key)),[[11],[9]]);
  assert.deepEqual(frets(read(sheet('-11b(13)---9--(13)r11p9--')+key)),[[11],[9],[11],[9]]);
  for(const bad of [turn.replace('(8)7','(8)6'),sheet('-7b(9)-(9)r6-'),sheet('-7b(9)-(10)r7-'),
    start+sheet('--3^5--','-(13)b11--9---')])assert.equal(read(bad+key).exercise,undefined,bad);
});

test('confirmed natural harmonics use sounding pitches after grouping by printed fret widths',()=>{
  const text=sheet('-5*---7*---12*---','--3---5----9-----')+'\n* = natural harmonics';
  const r=read(text);
  assert.deepEqual(frets(r),[[24],[3],[19,5],[12,9]]);
  assert.ok(r.adjustments.some(a=>a.warning&&/sounding pitch/.test(a.reason)));
  assert.deepEqual(midiAttacks(r.options.written.practiceMidi).entries.map(e=>e[1]),[[88],[62],[83,64],[76,68]]);
  assert.equal(read(text+'\n* = repeat').exercise,undefined);
  assert.equal(read(text.replace('5*','9*')).exercise,undefined);
  const held=sheet('-3^5--<7>|(7)--9---')+'\n| <> Natural harmonic\n| (n) Hold note over bar line';
  assert.deepEqual(frets(read(held)),[[3],[5],[19],[9]]);
  assert.equal(read(held.replace('(7)','(6)')).exercise,undefined);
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

test('independent fret columns need no bars, time signature or equal divider counts',()=>{
  const text=['---3----','--------','---4----','--------','--------','-----0--'].join('\n');
  const r=read(text);
  assert.deepEqual(frets(r),[[3,4],[0]]);
  assert.equal(r.exercise.layout[0].rowCount,6);
  assert.equal(r.exercise.rhythm,undefined);
  const broken=sheet('--3|--5--','--0---7--');
  assert.deepEqual(frets(read(broken)),[[3,0],[5,7]]);
  assert.equal(importTextTab({text:broken}).exercise,undefined);
});

test('named strings identify missing rows without shifting notes or PDF boxes',()=>{
  const partial='e|--5---|\nG|--7---|\nA|--0---|';
  const text=partial+'\n\n'+sheet('-1----');
  const r=read(text),boxes=Object.values(r.options.written.positions.boxes);
  assert.deepEqual(r.exercise.bars.flat()[0].map(n=>[n.string,n.midi]),[[1,69],[3,62],[5,45]]);
  assert.equal(boxes[0].h*2,boxes[1].h);
  assert.match(r.adjustments[0].reason,/strings 1, 3, 5/);
  assert.deepEqual([r.adjustments[0].start,r.adjustments[0].end],[0,3]);
  assert.equal(r.lines.join('\n'),text);
  assert.equal(importTextTab({text}).exercise,undefined);
  assert.deepEqual(frets(read('G|--0---1---|')),[[0],[1]]);
  for(const bad of ['E|--0---|','|--5---|\n|--0---|','B|--5---|\nB|--0---|','G|--29--|']){
    assert.equal(read(text+'\n\n'+bad).exercise,undefined,bad);
  }
});

test('headers, repeated counts and separators preserve printed frets and setup',()=>{
  const text='Tuning: E A D G B E·Capo: 1st fret\nTuning: Standard; Capo on 1st fret\n\n'+
    '---------|\n---------|\n\n--1--2--3--4--1--2--3--4--\n\n'+sheet('-2---');
  const r=read(text);
  assert.equal(r.exercise.capo,1);
  assert.equal(r.exercise.bars.flat(2)[0].midi,67);
  assert.equal(r.targets,1);
  assert.equal(r.lines.join('\n'),text);
  assert.equal(read('Tuning: 1/4 step down\n'+sheet('-2---')).exercise,undefined);
  assert.equal(read('Tuning: Drop D\nTuning: Standard\n'+sheet('-2---')).exercise,undefined);
  const override='Tuning: D A D G B E·Capo: No capo\nThe tuning is actually: DADGBD\n';
  const changed=read(override+sheet('-0----',null,'DBGDAD'));
  assert.equal(changed.exercise.tuning,'D A D G B D');
  assert.equal(changed.exercise.bars.flat(2)[0].midi,62);
  assert.equal(read(override+sheet('-0----',null,'eBGDAD')).exercise,undefined);
});

test('repeated strums, held bends and trills require supporting evidence',()=>{
  assert.deepEqual(frets(read(sheet('-3333-','-2222-'))),Array(4).fill([3,2]));
  assert.equal(read(sheet('-3^5--1111---')).exercise,undefined);
  assert.equal(read(sheet('-3^5--7tr9---')).exercise,undefined);
  assert.deepEqual(frets(read(sheet('-3^5--7tr9---')+'\n| tr Trill')),[[3],[5],[7],[9]]);
  assert.deepEqual(frets(read(sheet('-3^5--7b9___9r7---'))),[[3],[5],[7]]);
  assert.deepEqual(frets(read(sheet('-(b12)r11---3^5---'))),[[11],[3],[5]]);
});

test('library saves Notes Only as a written draft and rejects inconsistent options',()=>{
  const source={title:'Study',text:sheet('-3^5---'),tuning:'auto',capo:'auto',mode:'written',passage:'',notesOnly:true};
  const check=extra=>checkTabSource({...source,...extra},{fileName:'Study.musicxml'},new Set());
  assert.deepEqual(check({}),source);
  for(const extra of [{notesOnly:1},{order:'1'},{even:true},{includeGhosts:true},{mode:'timed'}])
    assert.throws(()=>check(extra));
});
