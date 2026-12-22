// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {importTextTab} from '../js/text-tab/text-tab-import.js';
import {applyCorrection,checkAttacks} from '../js/text-tab/text-tab-review.js';

function group(top,second,labels='eBGDAE'){
  return [...labels].map((name,i)=>name+'|'+([top,second][i]??top.replace(/[^|]/g,'-'))+'|').join('\n');
}
const frets=r=>r.exercise?.bars.flat(2).map(n=>n.fret);

test('labelled touch frets, chord strokes and trill attacks keep the intended columns',()=>{
  const legend='\nx(y) - harmonic - fret x, point to y';
  const touch=group('-7(19)---0(7)---');
  assert.deepEqual(frets(importTextTab({text:touch+legend})),[19,19]);
  assert.equal(importTextTab({text:touch.replace('19','18')+legend}).exercise,undefined);
  const chord=group('-^5-','-^3-').replace('G|----','G|-^2-');
  assert.deepEqual(frets(importTextTab({text:chord})),[5,3,2]);
  assert.equal(importTextTab({text:group('-^5-')}).exercise,undefined);
  const trill=group('-3tr5-')+'\ntr - trill';
  assert.deepEqual(frets(importTextTab({text:trill})),[3]);
  assert.equal(importTextTab({text:trill.replace('tr5','tr9')}).exercise,undefined);
});
test('a second bend ending in the next bar needs the original release fret',()=>{
  const text=group('-7b9r7b-|--r7--3-')+'\nb Bend\nr Release';
  assert.deepEqual(frets(importTextTab({text})),[7,3]);
  assert.equal(importTextTab({text:text.replace('r7--','r6--')}).exercise,undefined);
});

test('labelled articulations preserve the attack columns and require their keys',()=>{
  const read=(top,key='')=>importTextTab({text:group(top)+'\n'+key});
  assert.deepEqual(frets(read('-6b6b6b6b--','b Bend')),[6,6,6,6]);
  assert.deepEqual(frets(read('-6sb---','sb slight\nb Bend')),[6]);
  assert.equal(read('-6sb---').exercise,undefined);
  assert.equal(read('-6b6--','b Bend').reviewLevel,'warning');
  assert.deepEqual(frets(read('-3---|--L---5-','L - tied note')),[3,5]);
  assert.equal(read('-----|--L---5-','L - tied note').exercise,undefined);
  assert.deepEqual(frets(read('-3-{pizz...|...}--5--')),[3,5]);
  assert.equal(read('-3-{pizz.4.}--5--').exercise,undefined);
});
test('only a matching octave touch uses the sounding pitch at the base column',()=>{
  const read=(n,key)=>importTextTab({text:group('-3<'+n+'>--','-0------')+'\n'+key+' - artificial harmonic'});
  const r=read(15,'3<15>');
  assert.deepEqual(frets(r),[15,0]);
  assert.equal(r.targets,1);
  assert.equal(r.reviewLevel,'warning');
  assert.equal(read(14,'3<14>').exercise,undefined);
  assert.equal(read(15,'4<16>').exercise,undefined);
});
test('a final chord held through a whole bar needs matching continuations',()=>{
  const read=second=>importTextTab({text:group('-3===|====',second)});
  const r=read('-2===|====');
  assert.equal(r.targets,1);
  assert.equal(r.exercise.bars.length,2);
  assert.equal(r.reviewLevel,'warning');
  assert.equal(read('-----|----').exercise,undefined);
  assert.equal(read('-----|====').exercise,undefined);
});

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

test('recognize margin directions without losing playable endings or counting timestamps',()=>{
  const plain=group('-4----');
  for(const ending of [' (1:43)',' N.C.']){
    const r=importTextTab({text:plain.replace('|-4----|','|-4----|'+ending)});
    assert.deepEqual(frets(r),[4]);
  }
  const bracket=plain.split('\n').map((s,i)=>s+[' \\','  |','  |PLAY','  |4 TIMES','  |',' /'][i]).join('\n');
  assert.deepEqual(frets(importTextTab({text:bracket})),[4]);
  assert.equal(importTextTab({text:bracket.replace('4 TIMES','4--6--5')}).reviewLevel,'required');
  const cut=plain.replace('-4----|','-4---12');
  assert.deepEqual(frets(importTextTab({text:cut})),[4,12]);
  assert.equal(importTextTab({text:cut.replace('B|------','B|-----6')}).reviewLevel,'required');
  const note=plain+'\n1:20-1:30\n1:30-1:40';
  assert.deepEqual(frets(importTextTab({text:note})),[4]);
});

test('join side-by-side passages only with matching string labels',()=>{
  const text=[...'eBGDAE'].map((name,i)=>name+'|'+(i?'---':'-1-')+'  '+name+'|'+(i?'---':'-5-')+'|').join('\n');
  const r=importTextTab({text});
  assert.deepEqual(frets(r),[1,5]);
  assert.equal(r.reviewLevel,'warning');
  assert.equal(r.lines.join('\n'),text);
  assert.equal(importTextTab({text:text.replace('  B|','  A|')}).reviewLevel,'required');
});

test('require repeat evidence, keep muted attacks and bend readings reviewable',()=>{
  const counts=group('-3-x4--5-x2-','-1-----3----');
  assert.deepEqual(frets(importTextTab({text:counts})),[3,1,5,3]);
  assert.equal(importTextTab({text:group('-3-x4--5-x2-')}).reviewLevel,'required');
  assert.deepEqual(frets(importTextTab({text:group('-4b(6)r4--')})),[4]);
  assert.equal(importTextTab({text:group('-4b(6)r5--')}).reviewLevel,'required');
  assert.deepEqual(frets(importTextTab({text:group('-4^6--')+'\n^ Bend'})),[4]);
  assert.deepEqual(frets(importTextTab({text:group('-<7>--')+'\n<7>=N.H. (natural harmonic)'})),[19]);
  assert.equal(importTextTab({text:group('-<5>--')+'\n<7>=N.H. (natural harmonic)'}).reviewLevel,'required');
  assert.deepEqual(frets(importTextTab({text:group('-7777--7777-')})),Array(8).fill(7));
  assert.equal(importTextTab({text:group('-7777-')}).reviewLevel,'required');
});

test('a later arrangement cannot silently retune the first one',()=>{
  const passage=group('-3-').replace(/^[A-G]/gmi,'');
  const text=['Version 1 - in G','Version 2 - in F',passage,'Tuning: D standard',passage].join('\n');
  const r=importTextTab({text});
  assert.match(r.issues.written,/Multiple arrangements/);
  assert.equal(r.problems[0].start,8);
  assert.equal(importTextTab({text,range:{start:2,end:8}}).exercise.bars[0][0][0].midi,67);
  assert.equal(importTextTab({text,range:{start:8,end:15}}).exercise.bars[0][0][0].midi,65);
});

test('separate signature fields, triplet guides and explicitly keyed octave harmonics from string rows',()=>{
  const staff=group('-3-5-7-');
  const guide='   |-3-|    cV____\n1  | . | .';
  for(const header of ['Tuning: EADGBE  key sig: C   time sig: 2/4','Tuning: E A D G B E - Time Signature: 3/4']){
    const text=[header,guide,staff,'|-3-| - triplet - 3 notes in the time of 2 notes','D.C. al Coda'].join('\n');
    const r=importTextTab({text});
    assert.deepEqual(frets(r),[3,5,7]);
    assert.ok(r.adjustments.some(a=>/straight through/.test(a.reason)));
    assert.equal(r.reviewLevel,'warning');
    assert.equal(importTextTab({text:text.replace('1  | . | .','')}).reviewLevel,'required');
  }
  assert.deepEqual(frets(importTextTab({text:group('-<12><7>-')+'\n<12> - natural (octave) harmonic\n<7> - natural harmonic'})),[12,19]);
  assert.equal(importTextTab({text:group('-<7>-')+'\n<12> - natural (octave) harmonic'}).reviewLevel,'required');
});

test('only carry a keyed sustain from the same string in a completed system',()=>{
  const hold=group('=====|===--|-4---');
  const text=[group('-5===|====='),hold,'===== - note held'].join('\n');
  const r=importTextTab({text});
  assert.deepEqual(frets(r),[5,4]);
  assert.equal(r.exercise.bars.length,5);
  assert.equal(r.reviewLevel,'warning');
  for(const t of [text.replace('note held','other'),text.replace('-5===','-5---'),text.replace(group('-5===|====='),group('-----|-----','-5===|====='))])
    assert.equal(importTextTab({text:t}).reviewLevel,'required');
});

test('require a fingering key and columns that match notes above',()=>{
  const text=[group('-5---4---2-'), '   1---1   2','   4---4   4','left hand fingering below tab'].join('\n');
  const r=importTextTab({text});
  assert.deepEqual(frets(r),[5,4,2]);
  assert.equal(r.adjustments.filter(a=>a.reason.includes('left-hand')).length,2);
  for(const t of [text.replace('below','above'),text.replace('1---1','1--1-'),text.replace('4---4','4---5')])
    assert.equal(importTextTab({text:t}).reviewLevel,'required');
});

test('optional edits preview the exact choice and preserve later printed columns',()=>{
  for(const [token,values] of [['<7>',['-7-','-19']],['&lt;7&gt;',['-7-','-19']],['[5]',['-5-','-24']],
      ['121-',['1-21','12-1']],['29-',['2-9']],['o',['0']],['  ',['--']]]){
    const text=group('-'+token.replace('&lt;','<').replace('&gt;','>')+'-3-').replace('<7>',token);
    const r=importTextTab({text});
    assert.equal(r.reviewLevel,'required',token);
    const p=r.problems[0];
    assert.deepEqual(p.correction?.choices.map(c=>c.value),values,token);
    for(const [i,value] of values.entries()){
      const updated=applyCorrection(text,p,i,false);
      assert.equal(updated,text.replace(token,value));
      assert.equal(frets(importTextTab({text:updated})).at(-1),3);
    }
  }
  assert.equal(importTextTab({text:group('-29-3-')}).problems[0].correction,undefined);
});
