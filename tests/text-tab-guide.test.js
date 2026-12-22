// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {guideTab} from '../js/text-tab/text-tab-guide.js';
import {importTextTab} from '../js/text-tab/text-tab-import.js';

function sheet(top,second,labels='eBGDAE'){
  return [...labels].map((name,i)=>name+'|'+([top,second][i]||'-'.repeat(top.length))+'|').join('\n');
}
const guide=text=>guideTab({text});
const frets=step=>step.result.exercise.bars.flat().map(c=>c[0].fret);

test('one decision covers matching passages and can be tried again without changing the sheet',()=>{
  const text=[sheet('-<7>----'),sheet('-<7>----')].join('\n');
  const input=Object.freeze({text,even:true,includeGhosts:true});
  const first=guideTab(input);
  assert.equal(first.kind,'choice');
  assert.equal(first.options[0].changes.length,2);
  const harmonic=first.options[1].next();
  assert.equal(harmonic.kind,'ready');
  assert.deepEqual(frets(harmonic),[19,19]);
  assert.deepEqual(frets(first.options[0].next()),[7,7]);
  assert.equal(harmonic.request.notesOnly,true);
  assert.equal(harmonic.request.even,false);
  assert.equal(harmonic.request.includeGhosts,false);
  assert.equal(input.text,text);
  for(const settings of [{ignored:[0]},{range:{start:0,end:6}}])
    assert.throws(()=>guideTab({text,...settings}),/Whole text/);
});

test('a complete version is chosen explicitly and never joined to the other version',()=>{
  const rule='*'.repeat(24);
  const text=['Tune','1st version - first','2nd version - second',rule,sheet('-7---'),rule,rule,sheet('-9---'),rule,rule].join('\n');
  const first=guide(text);
  assert.equal(first.kind,'part');
  assert.deepEqual(first.options.map(o=>frets(o.next())),[[7],[9]]);
});

test('conflicting capo positions and nonstandard tunings require confirmation',()=>{
  const capo=guide('Capo: 2nd fret\nCapo: 3rd fret\n'+sheet('-3----'));
  assert.equal(capo.kind,'setup');
  assert.deepEqual(capo.options.map(o=>o.next().result.exercise.capo),[2,3]);
  const paired=sheet('-3----',null,'CGGCGC');
  for(const text of [paired,'Tuning: C G C G G C\n'+sheet('-3----')]){
    const choice=guide(text);
    assert.equal(choice.kind,'setup');
    assert.deepEqual(choice.options[0].next().result.exercise.open,[36,43,48,55,55,60]);
  }
  const open=guide('Tuning: E B E G# B E\n'+sheet('-3----','-2----','EBGEBE'));
  assert.equal(open.kind,'setup');
  const step=open.options[0].next();
  assert.deepEqual(step.result.exercise.open,[40,47,52,56,59,64]);
  assert.equal(step.result.exercise.bars[0][0].length,2);
});

test('bend decisions distinguish returns, attacks and conflicting targets',()=>{
  const key='\n| b Bend\n| br Bend release';
  const bend=guide(sheet('-14br12--')+key);
  assert.equal(bend.kind,'choice');
  assert.deepEqual(bend.options.map(o=>frets(o.next())),[[14,12],[14]]);
  const spaced=guide(sheet('-5-B-6-----R5B6R5B6R5P3--')+'\n| B bend\n| R release');
  assert.equal(spaced.kind,'choice');
  assert.deepEqual(frets(spaced.options[0].next()),[5,3]);
  const typo=guide(sheet('-10b12r10-10b12r12-')+key);
  assert.equal(typo.kind,'choice');
  assert.deepEqual(frets(typo.options[0].next()),[10,10]);
  assert.equal(guide(sheet('-10b12r12-')+key).kind,'blocked');
});

test('margin brackets and labelled ghost slide starts preserve source and destination',()=>{
  const frame=sheet('-3--').split('\n').map(s=>s+' /').join('\n');
  const slide=sheet('-3~-(3)s8---')+'\n| () ghost note\n| s slide';
  for(const [text,expected] of [[frame,[3]],[slide,[3,8]]]){
    const step=guide(text);
    assert.equal(step.kind,'ready');
    assert.equal(step.request.text,text);
    assert.deepEqual(frets(step),expected);
  }
  assert.equal(importTextTab({text:slide.replace('(3)','(4)'),notesOnly:true}).exercise,undefined);
});

test('a crowded slide can be split only with confirmation and without competing rest notation',()=>{
  const first=guide(sheet('----/32-'));
  assert.equal(first.kind,'choice');
  assert.deepEqual(frets(first.options[0].next()),[3,2]);
  const rest=guide('R means rest\n'+sheet('----/48-'));
  assert.ok(!rest.options?.some(o=>o.label==='Play 4 then 8'));
});

test('a manual correction cannot silently drop a passage or manufacture a pitch',()=>{
  const text=[sheet('--5--'),sheet('---101210---'),sheet('--2--')].join('\n');
  const step=guide(text);
  assert.equal(step.kind,'blocked');
  assert.equal(step.result.exercise,undefined);
  assert.equal(step.request.text,text);
});
