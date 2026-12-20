// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {importTextTab} from '../js/text-tab/text-tab-import.js';
import {applyCorrection,checkAttacks} from '../js/text-tab/text-tab-review.js';

function group(top,second,labels='eBGDAE'){
  return [...labels].map((name,i)=>name+'|'+([top,second][i]??top.replace(/[^|]/g,'-'))+'|').join('\n');
}
const frets=r=>r.exercise?.bars.flat(2).map(n=>n.fret);

test('all 45 combinations of chorus margins and string counts retain both sections',()=>{
  for(const [instrument,labels] of [['guitar','eBGDAE'],['bass4','GDAE'],['bass5','GDAEB']]){
    for(const n of [1,2,3]){
      const verse=group('--3--5--',null,labels);
      const chorus=group('-'.repeat(n)+'8--9--',null,labels);
      const read=s=>importTextTab({instrument,text:verse+'\n[Chorus]\n'+s});
      const ref=read(chorus);
      for(const s of [chorus,chorus.replace(/\|$/gm,''),chorus.replace(/(?<=[a-z])\|/gi,''),
          chorus.replaceAll('|',''),chorus.replaceAll('|',' ')]){
        const r=read(s);
        assert.deepEqual(frets(r),[3,5,8,9]);
        assert.deepEqual(r.options.written.score,ref.options.written.score);
        assert.deepEqual(r.options.written.practiceMidi,ref.options.written.practiceMidi);
        assert.ok(r.lines.join('\n').endsWith(s.trimEnd())||r.lines.join('\n').includes(s));
        if(!s.includes('|'))assert.equal(r.reviewLevel,'warning');
      }
    }
  }
});

test('an incomplete second block, unknown technique or notes after the key cannot disappear',()=>{
  const verse=group('-2--');
  const bare=group('--4--').replaceAll('|','');
  for(const s of [bare.slice(0,-1),bare.replace('4','4?'),bare.replace('D','A'),bare.split('\n').slice(0,5).join('\n'),
      'Notes & Legend\n'+group('-4--')]){
    const r=importTextTab({text:verse+'\n\n'+s});
    assert.equal(r.reviewLevel,'required',s);
    assert.equal(r.options.written,undefined);
  }
});

test('corroborate tuning descriptions and stop on conflicts or ambiguous pitch instructions',()=>{
  const text=group('-3--').replace(/^[A-G]/gmi,'');
  for(const [header,midi] of [['Tune down a whole step',65],['Tune down half a step',66],['Tune down a half-step',66],
    ['Put the capo on fret 2',69],['Place a capo on the second fret',69]]){
    const r=importTextTab({text:header+'\n'+text});
    assert.equal(r.reviewLevel,'warning',header);
    assert.equal(r.exercise.bars[0][0][0].midi,midi);
  }
  for(const header of ['Tune the guitar one note lower on standard tuning','Tuning: E A D G B E\nTune down one whole step']){
    const sheet=header+'\n'+text;
    assert.equal(importTextTab({text:sheet}).reviewLevel,'required');
    assert.equal(importTextTab({text:sheet,tuning:'D standard'}).exercise.bars[0][0][0].midi,65);
  }
  assert.equal(importTextTab({text:'Capo: 1\nPlace a capo on the second fret\n'+text}).reviewLevel,'required');
});

test('proposed edits stay in the matching section and leave other tokens and columns untouched',()=>{
  const phrase=group('-(7)--5-');
  const text=['[Intro]',phrase,phrase,'[Verse]',phrase].join('\n');
  const r=importTextTab({text});
  assert.equal(r.problems[0].correction.spots.length,2);
  assert.equal(applyCorrection(text,r.problems[0],0,false),text.replace('(7)','-7-'));
  const edit=applyCorrection(text,r.problems[0],1,true);
  assert.equal(edit,text.replace('(7)','---').replace('(7)','---'));
  const next=importTextTab({text:edit});
  assert.equal(next.problems.length,1);
  assert.deepEqual(frets(importTextTab({text:applyCorrection(edit,next.problems[0],0,false)})),[5,5,7,5]);
  assert.throws(()=>applyCorrection(text.replace('(7)','(9)'),r.problems[0],0,true));
});

test('validate printed chord columns, order and pitch independently',()=>{
  const source=group('-1--','-2--').split('\n');
  const a={string:1,fret:1,midi:65},b={string:2,fret:2,midi:61};
  const test=system=>checkAttacks(source,system,[40,45,50,55,59,64]);
  assert.equal(test([[[a,b]]]),undefined);
  assert.match(test([[[a],[b]]]).reason,/chord/);
  assert.match(test([[[a,{...b,midi:63}]]]).reason,/pitch/);
});

test('packed pairs need matching chord evidence and labelled techniques keep sounding pitches',()=>{
  assert.equal(importTextTab({text:group('-1010--')}).reviewLevel,'required');
  const chords=importTextTab({text:group('-1010--1010-','--8-8---8-8-')});
  assert.equal(chords.targets,4);
  assert.deepEqual(frets(chords),[10,8,10,8,10,8,10,8]);
  assert.deepEqual(frets(importTextTab({text:group('-[5]-[7]-[12]-')+'\nThese must all be natural harmonics.'})),[24,19,12]);
  assert.equal(importTextTab({text:group('-[7]-')}).reviewLevel,'required');
  assert.deepEqual(frets(importTextTab({text:group('-5b6r5b6r5-')+'\nb Bend\nr Release'})),[5]);
  assert.deepEqual(frets(importTextTab({text:group('-12b^13-')+'\nb^ Bend'})),[12]);
  assert.deepEqual(frets(importTextTab({text:group('-4(h)5--')})),[4,5]);
  assert.deepEqual(frets(importTextTab({text:group('-3---')+'\n  |--4x--|'})),[3]);
});
