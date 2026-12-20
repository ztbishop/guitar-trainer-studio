// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {importTextTab,restoreTabLines,sectionHeading} from '../js/text-tab/text-tab-import.js';
import {checkTabSource} from '../js/text-tab-library.js';
import {midiAttacks} from '../js/text-tab/midi-attacks.js';
const rows=['e|-0---2-|---3---|','B|-1-----|---0---|','G|-------|-------|','D|-------|-------|','A|-------|-------|','E|-------|-------|'];
const text=rows.join('\n');
const decode=b=>new TextDecoder().decode(b);
const pdfText=bytes=>Array.from(decode(bytes).matchAll(/<([a-f0-9]*)> Tj/gi),
  m=>Buffer.from(m[1],'hex').toString('latin1')).join('\n');

const group=(first,second)=>[...'eBGDAE'].map((name,i)=>
  name+'|'+([first,second][i]??first.replace(/[^|]/g,'-'))+'|').join('\n');

test('only a labelled table of single chord shapes stays out of practice',()=>{
  const shapes=['|--0--|   |--2--|','|--1--|   |--3--|','|--0--|   |--2--|',
    '|--2--|   |--0--|','|--3--|   |--x--|','|--x--|   |--x--|'].join('\n');
  const names='C         D\n',chart=names+shapes;
  const sheet='The chord shapes used here:\n\n'+chart+'\n\n'+chart+'\n\n'+group('-5--');
  const r=importTextTab({text:sheet});
  assert.equal(r.reviewLevel,'warning');
  assert.equal(r.notes,1);
  assert.deepEqual(r.adjustments.map(a=>a.start),[3,11]);
  assert.equal(r.exercise.layout[0].line,18);
  assert.ok(pdfText(r.pdf).includes('|--1--|   |--3--|'));
  assert.equal(importTextTab({text:chart}).targets,2);
  assert.equal(importTextTab({text:'[Chords]\n'+chart.replace('--0--','--0-2')}).targets,3);
  assert.equal(importTextTab({text:'[Chords]\n'+chart}).reviewLevel,'required');
});

test('shared slide dividers, repeat boxes and paired dots preserve columns and attacks',()=>{
  const slide=group('-1|2-').split('\n');
  for(let i=1;i<=3;i++)slide[i]=slide[i].replace('--|--','-1/2-');
  const r=importTextTab({text:slide.join('\n')});
  assert.equal(r.reviewLevel,'warning');
  assert.deepEqual(r.exercise.bars.map(b=>b[0].map(n=>n.fret)),[[1,1,1,1],[2,2,2,2]]);
  assert.equal(r.lines[1],'B|-1/2-|');
  assert.equal(r.adjustments.filter(a=>a.column===4&&a.warning).length,3);
  assert.ok(importTextTab({text:slide.join('\n').replace('D|-1/2','D|-1-2')}).issues.written);
  const repeat=group('3-|--|-5').replace('G|--|--','G|--|x3');
  assert.deepEqual(importTextTab({text:repeat}).exercise.bars.map(b=>b.length),[1,1]);
  const dots=group('-3-||-5-').replace(/([GD])\|---\|\|/g,'$1|---.|');
  assert.equal(importTextTab({text:dots}).targets,2);
  assert.ok(importTextTab({text:dots.replace('.','?')}).issues.written);
});

test('stacks preserve changes of chord, longer open runs and supported two-digit strums',()=>{
  const stack=group('222333','444444').replace('G|------','G|000000');
  const r=importTextTab({text:stack});
  assert.equal(r.reviewLevel,'warning');
  assert.deepEqual(r.exercise.bars.flat().map(c=>c[0].fret),[2,2,2,3,3,3]);
  assert.equal(r.notes,18);
  const repeated=importTextTab({text:group('11111111','9-9-9-9-')});
  assert.deepEqual(repeated.exercise.bars.flat().map(c=>c.map(n=>n.fret)),Array(4).fill([11,9]));
  assert.ok(importTextTab({text:group('11111111','9-9---9-')}).issues.written);
  assert.equal(importTextTab({text:group('9999-13131313')}).targets,8);
  assert.equal(importTextTab({text:group('9999-131313')}).reviewLevel,'required');
  assert.equal(importTextTab({text:group('0-2-3-0-2-3-0-2-3-0-2-3-0235')}).targets,16);
  assert.ok(importTextTab({text:group('0-2-3-0-2-3-0-2-3-0-2-3-0258')}).issues.written);
});

test('recognize marked trills, ghost slides, bend sizes and enharmonic Drop Db labels',()=>{
  const trill=group('--TR--','-353--')+'\nTR=trill';
  assert.deepEqual(importTextTab({text:trill}).exercise.bars.flat(2).map(n=>n.fret),[3,5,3]);
  assert.ok(importTextTab({text:trill.replace('TR=trill','')}).issues.written);
  const ghost=group('5-(8)/(10)-7B(.5)')+'\n()=ghost note\n/ =slide up\nB =bend(assume full bend)';
  assert.deepEqual(importTextTab({text:ghost}).exercise.bars.flat(2).map(n=>n.fret),[5,7]);
  const sharp=['D#','A#','F#','C#','G#','C#'].map(s=>s+'|-0-|').join('\n');
  const r=importTextTab({text:sharp});
  assert.deepEqual(r.exercise.open,[37,44,49,54,58,63]);
  assert.equal(r.lines.join('\n'),sharp);
});

test('corroborated bend shorthand and X between matching frets require a review',()=>{
  const line=group('-4b5p2-');
  assert.equal(importTextTab({text:line}).reviewLevel,'required');
  const repeated=importTextTab({text:[line,line,line,group('-4b54p2-')].join('\n\n')});
  assert.equal(repeated.reviewLevel,'warning');
  assert.deepEqual(repeated.exercise.bars.flat(2).map(n=>n.fret),[4,2,4,2,4,2,4,2]);
  assert.ok(importTextTab({text:[line,line,line,group('-4b53p2-')].join('\n\n')}).issues.written);
  const muted=group('7-X7-','6-X6-').replace('G|-----','G|7-X7-');
  const chord=importTextTab({text:muted});
  assert.equal(chord.reviewLevel,'warning');
  assert.equal(chord.notes,6);
});

test('a complete mute pattern can mark the switch to double digits',()=>{
  const text=group('-7777101077-','-xxxxx-x-xx-').replace('G|------------','G|-55558-8-55-')+'\nx Dead note';
  const r=importTextTab({text});
  assert.equal(r.reviewLevel,'warning');
  assert.deepEqual(r.exercise.bars.flat().map(c=>c.map(n=>n.fret)),
    [[7,5],[7,5],[7,5],[7,5],[10,8],[10,8],[7,5],[7,5]]);
  assert.ok(importTextTab({text:text.replace('1010','1025')}).issues.written);
  assert.ok(importTextTab({text:text.replace('x-x-','x---')}).issues.written);
});

test('separating a leading open string requires matching figures on the same string',()=>{
  const frets=s=>importTextTab({text:group(s)}).exercise.bars.flat(2).map(n=>n.fret);
  assert.deepEqual(frets('0-00-12-012h15'),[0,0,0,12,0,12,15]);
  assert.deepEqual(frets('7-0-7-0-770'),[7,0,7,0,7,7,0]);
  assert.ok(importTextTab({text:group('012h15')}).issues.written);
  assert.ok(importTextTab({text:group('7-0-770')}).issues.written);
});

test('a duplicate or indented label retains the original edit position',()=>{
  for(const prefix of ['e|','  ']){
    const text=prefix+group('-3?--');
    const r=importTextTab({text});
    assert.equal(r.reviewLevel,'warning');
    assert.equal(r.lines.join('\n'),text);
    assert.ok(r.adjustments.some(a=>a.line===0&&a.column===0&&a.length===prefix.length&&a.warning));
    assert.ok(r.adjustments.some(a=>a.line===0&&a.column===text.indexOf('?')&&a.warning));
    const bad=importTextTab({text:text.replace('3?','29')});
    assert.equal(bad.problems[0].column,text.indexOf('3'));
  }
});

test('only interpret explained rests and holds and protect ambiguous decimal numbers',()=>{
  const tab=group('3(3)-R-5-');
  const text=tab+'\n--3(3)-- first note struck, second note sustained for that beat.\n--R-- rest';
  assert.deepEqual(importTextTab({text}).exercise.bars.flat(2).map(n=>n.fret),[3,5]);
  assert.ok(importTextTab({text:tab}).issues.written);
  assert.ok(importTextTab({text:group('-4.5-')+'\n. = palm mute'}).issues.written);
});

test('an optional open string must align with a complete wide fret and agree with the legend',()=>{
  const pickup=group('-(5)-5b-');
  const sheet=[pickup,pickup,group('-(0)-','-10--')].join('\n\n');
  const r=importTextTab({text:sheet});
  assert.equal(r.reviewLevel,'warning');
  assert.deepEqual(r.exercise.bars.at(-1)[0].map(n=>n.fret),[0,10]);
  assert.ok(importTextTab({text:sheet.replace('10','1-')}).issues.written);
  const ghost=importTextTab({text:sheet+'\n(n) Ghost note'});
  assert.deepEqual(ghost.exercise.bars.at(-1)[0].map(n=>n.fret),[10]);
});

test('repeat dots and vertical letters need the surrounding strings',()=>{
  const signs=group('|-3-4-5-').replace(/([BA])\|\|-/g,'$1||o');
  assert.equal(importTextTab({text:signs}).targets,3);
  assert.match(importTextTab({text:signs.replace('o','-')}).issues.written,/repeat dot/);
  const label=group('|---0-').replace('B||--','B||-T').replace('G||--','G||-A').replace('D||--','D||-B');
  assert.equal(importTextTab({text:label}).targets,1);
  assert.ok(importTextTab({text:label.replace('T','3')}).issues.written);
  const hold=group('3-|-------').split('\n');
  for(const [i,word] of ['HOLD','LAST','CHORD'].entries())hold[i+1]=hold[i+1].replace('-------',word.padEnd(7,'-'));
  const r=importTextTab({text:hold.join('\n')});
  assert.deepEqual(r.exercise.bars.map(b=>b.length),[1,0]);
  assert.equal(r.reviewLevel,'warning');
  assert.ok(importTextTab({text:hold.join('\n').replace('LAST','5---')}).issues.written);
});

test('triplet guides stay above complete music, including a vertical tuning instruction',()=>{
  const staff=['D#','A#','F#','C#','G#','C#'];
  const chart=staff.map((s,i)=>s+'|--'+(['','Tune all strings','down one half step.',
    'Then tune low E down','to match the D string.',''][i]).padEnd(25,'-')+'|').join('\n');
  const music=staff.map(s=>s+'|--2---|').join('\n');
  const text='Tuning: Drop Db\n'+chart+'\n\n  |-3-| |-3-|\n  E E E E E E\n'+music;
  const r=importTextTab({text});
  assert.equal(r.reviewLevel,'warning');
  assert.equal(r.notes,6);
  assert.equal(r.exercise.layout[0].line,10);
  assert.ok(importTextTab({text:text.replace('Tune all','Tune 2ll')}).issues.written);
  assert.ok(importTextTab({text:'  |-3-|\n'+music}).issues.written);
});

test('bend sizes, releases and repeated pull-offs preserve only intended attacks',()=>{
  const legend='\n| fb Bend string up\n| hb Half string bend up\n| r Release bend\n| b Bend\n| p Pull-off';
  const tab=group('4fb-|r4--7hbr7-5b(1/4)p2-8p(6)-8p(6)')+legend;
  const r=importTextTab({text:tab});
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[4,7,5,2,8,6,8,6]);
  assert.equal(r.reviewLevel,'warning');
  for(const invalid of [tab.replace('r4','r3'),tab.replace('r7','r6'),group('8p(6)')+legend,
    group('3b5^r4b6')+legend,group('3b5--(4)r3')+legend,group('4b6r-5')+legend])
    assert.ok(importTextTab({text:invalid}).issues.written);
  assert.deepEqual(importTextTab({text:group('3b5^r3b4-5b5.5-7b9--(9)r7')+legend})
    .exercise.bars.flat(2).map(n=>n.fret),[3,5,7]);
});

test('tied notes keep each printed measure and reject mismatched frets',()=>{
  const tied=group('2-|-2-').replace('2-|-2','-2=2-')+'\n| = Tie note to next measure';
  const read=text=>importTextTab({text});
  assert.deepEqual(read(tied).exercise.bars.map(b=>b.length),[1,0]);
  assert.ok(read(tied.replace('=2','=4')).issues.written);
  const long=group('7--|(7)-|(7)-|--9-')+'\n(n) Hold note over bar line';
  assert.deepEqual(read(long).exercise.bars.map(b=>b.length),[1,0,0,1]);
  assert.ok(read(long.replace('(7)','(6)')).issues.written);
});

test('decoded delimiters retain review offsets, including blocked harmonics',()=>{
  const plain=group('3>--7?-')+'\n> = play string then slide down';
  const text=plain.replaceAll('>','&gt;');
  const r=importTextTab({text});
  assert.equal(r.lines.join('\n'),text);
  assert.equal(r.printed.join('\n'),plain);
  const marks=r.adjustments.filter(a=>a.line===0).map(a=>text.slice(a.column,a.column+a.length));
  assert.ok(marks.includes('&gt;')&&marks.includes('?'));
  const bad=importTextTab({text:group('-<4>-').replace('<4>','&lt;4&gt;')});
  assert.equal(bad.problems[0].length,9);
  assert.match(bad.issues.written,/harmonic/);
});

test('declared tunings and complete flat labels keep sounding pitches',()=>{
  const labels=['Eb','Bb','Gb','Db','Ab','Eb'];
  const tab=labels.map(s=>s+'--0-|').join('\n');
  const r=importTextTab({text:tab});
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.midi),[63,58,54,49,44,39]);
  assert.equal(r.reviewLevel,'warning');
  const fixed=importTextTab({text:tab.replaceAll('--0-|','|-0-|').replace('Eb|','E|b')});
  assert.deepEqual(fixed.exercise.bars,r.exercise.bars);
  const down=importTextTab({text:'Tuning: 1 step down\n'+group('0-')});
  assert.equal(down.exercise.bars[0][0][0].midi,62);
  assert.ok(importTextTab({text:'Tuning: Open Db\nTuning: Double Drop D\n'+group('0-')}).issues.written);
  const harmonic=importTextTab({text:"Gtr I (D A D G A C) - 'Lead'\n"+group('0(12)-0(19)|-(0(19))--')+
    '\nn(n) - tapped harmonic\n+ - note tied to previous'});
  assert.deepEqual(harmonic.exercise.bars.flat(2).map(n=>n.midi),[72,79]);
});

test('a count between passages is separate from a dead note and a played fret',()=>{
  const sheet=group('5-|----|3-').replace('G|--|----','G|--|-x3-')+'\nx Dead note';
  const r=importTextTab({text:sheet});
  assert.equal(r.targets,2);
  assert.equal(r.exercise.bars.length,2);
  assert.equal(r.reviewLevel,'warning');
  assert.equal(importTextTab({text:group('-x3-')+'\nx Dead note'}).notes,1);
});

test('preview separates automatic repairs, playable assumptions and blocked music',()=>{
  const clean=group('-3---').replace('B|-----','B|----');
  const r=importTextTab({text:clean});
  assert.equal(r.reviewLevel,'automatic');
  assert.equal(r.lines.join('\n'),clean);
  assert.equal(r.adjustments[0].line,1);
  const warning=importTextTab({text:group('-7?--')});
  assert.equal(warning.reviewLevel,'warning');
  assert.equal(warning.targets,1);
  assert.equal(warning.adjustments.find(a=>a.warning).column,4);
  const bad=importTextTab({text:clean+'\n\n'+group('0235')});
  assert.equal(bad.reviewLevel,'required');
  assert.equal(bad.options.written,undefined);
  assert.equal(bad.playable,1);
  assert.match(bad.issues.written,/sequence.*0235.*dash/);
  assert.ok(bad.pdf.length);
});

test('repeated high frets need corroboration and keep their first-digit positions',()=>{
  const r=importTextTab({text:group('1010-10---','8-8--8----')});
  assert.equal(r.reviewLevel,'warning');
  assert.deepEqual(r.exercise.bars.flat().map(c=>c.map(n=>n.fret)),[[10,8],[10,8],[10,8]]);
  assert.deepEqual(r.exercise.layout[0].columns,[1.5,3.5,6.5]);
  assert.equal(r.adjustments[0].length,4);
  assert.deepEqual(importTextTab({text:group('1515-1313')}).exercise.bars.flat(2).map(n=>n.fret),[15,15,13,13]);
  assert.equal(importTextTab({text:group('434342')}).targets,6);
  for(const run of ['1515','1111','4321','00003','1313-1313'])
    assert.equal(importTextTab({text:group(run)}).reviewLevel,'required',run);
});

test('adjacent labelled systems retain source columns, matching repeats and ending instructions',()=>{
  const sheet=[...'eBGDAE'].map((n,i)=>n+'|'+(i?'---':'-2-')+'|'+(i===2?' x2  ':'     ')+n+'|'+
    (i?'---':'-4-')+'|'+(i===3?' (Play 2 times)':'')).join('\n');
  const r=importTextTab({text:sheet});
  assert.deepEqual(r.exercise.bars.map(b=>b[0][0].fret),[2,4]);
  assert.equal(r.exercise.layout[1].left,sheet.indexOf('e|',1)+1.5);
  assert.equal(r.lines.join('\n'),sheet);
  assert.ok(importTextTab({text:sheet.replace(' x2  G',' x2  B')}).issues.written);
  assert.equal(importTextTab({text:group('2---|x2')}).targets,1);
  assert.equal(importTextTab({text:group('2-x2-')}).reviewLevel,'required');
  assert.equal(importTextTab({text:group('2-x2-')+'\n'+group('-3--')+'(x2)'}).targets,2);
  const dots=group('---||-3-').replace(/([GD])\|---\|\|-/g,'$1|---||o');
  assert.equal(importTextTab({text:dots}).targets,1);
  assert.ok(importTextTab({text:dots.replace('o','-')}).issues.written);
});

test('explicit capo switch preserves pitches on one setup and warns on each affected group',()=>{
  const sheet='Tuning: Standard Capo on 1st fret\n'+group('-2--')+'\nswitch to Capo 3\n'+group('-2--');
  const r=importTextTab({text:sheet});
  assert.equal(r.reviewLevel,'warning');
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>[n.fret,n.midi]),[[2,67],[4,69]]);
  assert.equal(r.adjustments.find(a=>a.warning).line,8);
  assert.equal(r.exercise.capo,1);
  assert.equal(importTextTab({text:sheet,range:{start:8,end:14}}).exercise.bars[0][0][0].midi,69);
  assert.ok(importTextTab({text:sheet.replace('switch to ','')}).issues.written);
  assert.ok(importTextTab({text:sheet.replaceAll('-2--','-22-')}).issues.written);
});

test('alternate tuning requires a complete set of matching labels to override Standard',()=>{
  const header='Tuning: Standard\nTuning: E A D E B E\n';
  const sheet=header+group('2--').replace('G|','E|');
  const r=importTextTab({text:sheet});
  assert.equal(r.exercise.tuning,'E A D E B E');
  assert.equal(r.reviewLevel,'warning');
  assert.ok(importTextTab({text:header+group('2--')}).issues.written);
  assert.ok(importTextTab({text:sheet+'\n'+group('2--')}).issues.written);
  assert.equal(importTextTab({text:'Tuning: Half-Step Down and Drop D\n'+group('2--')}).exercise.open[0],37);
});

test('annotated bends, releases, octave touches and slides keep attacks and reject inconsistent targets',()=>{
  const key='\nb Bend\nrb Release bend\nsl Slide\n^ Bend\nr Release';
  for(const [run,expected] of [['7b(9)rb7b(9)rb7-5sl 7',[7,5,7]],['9^(1 1/2)-7^(whole)',[9,7]],
    ['7^9rb7-5(p.o)3',[7,5,3]],['8b10--6r---6h8',[8,6,6,8]]]){
    const r=importTextTab({text:group(run)+key});
    assert.deepEqual(r.exercise?.bars.flat(2).map(n=>n.fret),expected,run);
  }
  for(const run of ['7b(9)rb6','7^9rb8','7b(9)rb7b(8)rb6','7r---','9^(unknown)'])
    assert.equal(importTextTab({text:group(run)+key}).reviewLevel,'required',run);
  const legend='\n| n(n) A.H. (Lower Fret(Higher Fret))';
  const r=importTextTab({text:group('7(19)-7(19--')+legend});
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[19,19]);
  assert.equal(r.reviewLevel,'warning');
  for(const run of ['7(20)','7(19--','13(25)'])assert.ok(importTextTab({text:group(run)+legend}).issues.written);
});

test('mixed opening markers and colon labels before double bars keep every passage',()=>{
  const a=group('3---').replace(/^(\w)\|/gm,'$1:').replace('e:','e-');
  const b=group('-7--').replace(/^(\w)\|/gm,'$1:|');
  const r=importTextTab({text:a+'\n\n'+b});
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[3,7]);
  assert.deepEqual(r.exercise.layout.map(m=>m.line),[0,7]);
  const incomplete=importTextTab({text:a+'\n\n'+b.split('\n').slice(0,4).join('\n')});
  assert.equal(incomplete.reviewLevel,'required');
  assert.equal(incomplete.playable,1);
});

test('repair missing opening bars, a damaged label and unnamed rows without editing the sheet',()=>{
  const basic=group('-2---|-3---');
  for(const sheet of [basic.replace(/^(\w)\|/gm,'$1-'),basic.replace('B|','H|'),
    basic.replace('G|','4|'),basic.replace('G|','B|'),basic.replace(/^\w/gm,'-'),
    basic.replace('e|-2---','e2-----')]){
    const r=importTextTab({text:sheet});
    assert.equal(r.targets,2,sheet);
    assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[2,3]);
    assert.equal(r.lines.join('\n'),sheet);
    assert.ok(r.adjustments.length);
  }
  assert.ok(importTextTab({text:basic.replace('G|-----','B|--5--')}).issues.written);
});

test('retain digits printed on a shared barline and only extend blank strings at a double bar',()=>{
  for(const [row,expected] of [['e|--12--3|',[12,3]],['e|--15---|',[15]],['e|-3-5---|',[3,5]]]){
    const sheet=group('---|---').replace(/^e.+/m,row);
    const r=importTextTab({text:sheet});
    assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),expected);
    assert.equal(r.exercise.layout[1].left,5.5);
    assert.equal(r.lines[0],row);
  }
  const wide=group('-5----').replace(/\|$/gm,'||');
  assert.equal(importTextTab({text:wide.replace('B|------','B|----')}).targets,1);
  assert.ok(importTextTab({text:wide.replace('B|------','B|-3--')}).issues.written);
});

test('staggered wide frets stay successive when there are three starts, with two still ambiguous',()=>{
  const two=group('12---','-10--');
  assert.ok(importTextTab({text:two}).issues.written);
  const r=importTextTab({text:two.replace('G|-----','G|--11-')});
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[12,10,11]);
  assert.equal(r.targets,3);
  assert.equal(r.adjustments.filter(a=>/staggered/.test(a.reason)).length,2);
});

test('alternate labels and a split tuning field agree on the open pitches',()=>{
  const sheet='Tuning: Open D\nTuning:\nDADF#BE [Open D variant]\n'+
    group('-0---').replace('G|-----','F#|0---').replace('E|','D|');
  const r=importTextTab({text:sheet});
  assert.equal(r.exercise.tuning,'D A D F# B E');
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.midi),[64,54]);
  assert.equal(r.targets,1);
});

test('a named chord table stays in the PDF while subsequent music gets its own targets',()=>{
  const table=[...'eBGDAE'].map((s,i)=>(i?'  ':'C:')+s+'---3---    '+(i?'  ':'D:')+s+'---2---|').join('\n');
  const r=importTextTab({text:table+'\n'+group('1--')});
  assert.equal(r.targets,1);
  assert.equal(r.exercise.layout[0].line,6);
  assert.match(pdfText(r.pdf),/C:e---3---/);
  assert.match(r.adjustments[0].reason,/chord shapes/);
  assert.ok(importTextTab({text:table.replace('---3---','--2-3--')+'\n'+group('1--')}).issues.written);
});

test('recognize optional passages, repeated figures, printed holds and explicit techniques',()=>{
  const optional=group('(-3-|-4-)').replaceAll('|----|----|','|(---|---)|');
  assert.equal(importTextTab({text:optional}).targets,2);
  const repeated=group('3-(3-3)').replace('B|-------','B|2-(2-2)');
  assert.equal(importTextTab({text:repeated}).targets,3);
  for(const [phrase,key,frets] of [
    ['-3-(5)-','| (n) Optional note',[3,5]],['-3-[5]-','Play notes in brackets 2nd time',[3,5]],
    ['-}4{-[5]-3tr-','}4{ is Palm mute\n[5] is Artificial Harmony\ntr - Tremolo',[4,5,3]],
    ['-3h5r3-','r is release',[3,5,3]],['-2(hold for 12 beats)-','',[2]],
    ['-5+-7+-12+-','| + Harmonic',[24,19,12]],['-12*-','* is Natural Harmonic',[12]]
  ]){
    const r=importTextTab({text:group(phrase)+'\n'+key});
    assert.deepEqual(r.exercise?.bars.flat(2).map(n=>n.fret),frets,phrase);
    assert.equal(r.adjustments.length>0,true);
  }
  assert.ok(importTextTab({text:group('5+-')}).issues.written);
});

test('repeated strum counts in clear gaps do not create phantom attacks',()=>{
  const sheet=group('-3------4-----','-4------5-----').replace('G|--------------','G|-5-x4---6-x4--');
  const r=importTextTab({text:sheet});
  assert.equal(r.targets,2);
  assert.equal(r.notes,6);
  assert.equal(r.adjustments.length,2);
  assert.ok(importTextTab({text:sheet.replace('x4','--')}).issues.written);
});

test('bend returns match complete fret numbers and pre-bend shorthand needs corroboration',()=>{
  const key='\n| b Bend\n| r Release\n| (n) Ghost note\n| pbr Pre-bend release';
  for(const phrase of ['7b9-9b7','7-b9-','7b--(7)--r7','7b9-r7b9r7','7b9r7-b9r7','7b9-(9)r7']){
    assert.equal(importTextTab({text:group(phrase)+key}).targets,1,phrase);
  }
  const example=group('pbr7p5')+'\n'+group('-r7p5-')+key;
  assert.equal(importTextTab({text:example}).targets,4);
  assert.ok(importTextTab({text:example.replace('pbr7p5','pbr7p4')}).issues.written);
  for(const phrase of ['7b9-9b6','7-b25-','7b--(7)--r6','7b9-r7b9r8']){
    assert.ok(importTextTab({text:group(phrase)+key}).issues.written,phrase);
  }
});

test('two guitar setups share one tuning with original pitches and selectable part decisions',()=>{
  const header='G1--open-D--DADF#AD (low to high)\nG2--standard tuning\n';
  const sheet=header+'[Intro] G1\n'+group('0--')+'\n[Intro] G2\n'+group('0--');
  const r=importTextTab({text:sheet});
  assert.equal(r.exercise.multipleParts,true);
  assert.equal(r.exercise.tuning,'D A D F# A D');
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>[n.fret,n.midi]),[[0,62],[2,64]]);
  assert.equal(r.adjustments.find(a=>/Adjusted frets/.test(a.reason)).start,10);
  assert.equal(r.lines.join('\n'),sheet);
  assert.ok(importTextTab({text:header+group('0--')}).issues.written);
  assert.match(importTextTab({text:sheet.replace('DADF#AD','DADGAD')}).issues.written,/numbered guitar/);
  assert.ok(importTextTab({text:header+'G2\n'+group('24--')}).issues.written);
  const one=importTextTab({text:sheet,range:{start:10,end:16},tuning:'Standard',capo:'0'});
  assert.equal(one.exercise.bars[0][0][0].fret,0);
});

test('labelled capo parts preserve a returning melody and leave unrelated conflicting instructions blocked',()=>{
  const intro=group('-2-');
  const setup='guitar 1\nTuning:standard capo 15th fret\nguitar 2\nTuning:standard capo 3rd fret\n';
  const sheet=setup+'guitar 1 plays the melody and guitar 2 plays chords\n'+intro+'\nfor guitar 2\n'+group('-0-')+'\n'+intro;
  const r=importTextTab({text:sheet});
  assert.equal(r.exercise.capo,3);
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>[n.fret,n.midi]),[[14,81],[0,67],[14,81]]);
  assert.ok(importTextTab({text:'Capo: 6\n'+sheet}).issues.written);
  assert.ok(importTextTab({text:setup+intro}).issues.written);
});

test('play and repeat instructions stay in the source without adding attacks',()=>{
  for(const suffix of [' Play 2X',' Play 3 times',' play twice','Repeat throughout',' Repeat',
    ' to transition to the next chord.',' then continue with the verse']){
    const sheet=group('-2-|-3-').replace('\n',suffix+'\n');
    const r=importTextTab({text:sheet});
    assert.equal(r.targets,2,suffix);
    assert.deepEqual(r.exercise.layout.map(b=>b.left),[1.5,5.5]);
    assert.equal(r.lines.join('\n'),sheet);
    assert.match(pdfText(r.pdf),/e\|-2-\|-3-\|/);
    const spot=r.adjustments[0];
    assert.equal(r.lines[spot.line].slice(spot.column,spot.column+spot.length),suffix);
  }
  for(const suffix of [' Play 3',' Play fret 4',' Repeat 3-5',' repeat |--9--|',' 7h9']){
    assert.equal(importTextTab({text:group('2--').replace('\n',suffix+'\n')}).options.written,undefined,suffix);
  }
});

test('a shared closing bar separates prose from notes without swallowing extra frets',()=>{
  const sheet=group('-3-|-7-').split('\n').map((s,i)=>s+[
    ' Notice the slide in the',' last bar.',' x6 to fade',' x3 (with tremolo picking)',
    ' (with tremolo picking)',' [Repeat]'][i]).join('\n');
  const r=importTextTab({text:sheet});
  assert.equal(r.targets,2);
  assert.equal(r.adjustments.length,6);
  assert.equal(r.lines.join('\n'),sheet);
  assert.ok(pdfText(r.pdf).includes('Notice the slide'));
  for(const suffix of [' x3 with 2 notes',' use 7h9',' 5--7',' notes / slides',' 3x 7']){
    assert.equal(importTextTab({text:sheet.replace(' last bar.',suffix)}).options.written,undefined,suffix);
  }
  assert.equal(importTextTab({text:sheet.replace('7-| Notice','7--| Notice')}).options.written,undefined);
});

test('recognize no-capo tuning labels and ignore capo comparison headings only',()=>{
  const none='Tuning: Standard    NO CAPO\n';
  assert.equal(importTextTab({text:none+text}).exercise.capo,0);
  assert.match(importTextTab({text:none+'Capo 4\n'+text}).issues.written,/Conflicting/);
  const labels='Open strings (without capo):    Open strings (with capo):\n';
  assert.equal(importTextTab({text:'Capo on the 3rd fret\n'+labels+text}).exercise.capo,3);
  assert.match(importTextTab({text:'Capo: 2\nCapo on the 3rd fret\n'+labels+text}).issues.written,/Conflicting/);
  assert.deepEqual(importTextTab({text:group('000-6')}).exercise.bars.flat(2).map(n=>n.fret),[0,0,0,6]);
});

test('instructions inside music preserve fret positions and barlines, including held beats',()=>{
  for(const phrase of ['-3--repeat as necessary----2-',' ON THIRD TIME THROUGH---3-2-',
    '-3(hold for 4 beats)---2-','--3--  Play 2X---2-']){
    const r=importTextTab({text:group(phrase)});
    assert.deepEqual(r.exercise?.bars.flat(2).map(n=>n.fret),[3,2],phrase);
    assert.deepEqual(r.exercise.layout[0].columns,[phrase.indexOf('3')+1,phrase.lastIndexOf('2')+1]);
    assert.equal(midiAttacks(r.options.written.practiceMidi).entries.length,2);
  }
  const over=group('3(hold for 4---').replace('\n',' beats)\n');
  assert.equal(importTextTab({text:over}).targets,1);
  const unknown=importTextTab({text:group('2--repeat fret 5--')});
  assert.match(unknown.issues.written,/instruction/);
  assert.equal(unknown.problems[0].length,6);
});

test('a single omitted internal barline needs every other divider to agree',()=>{
  const original=group('-3-|-5-|-7-');
  const reference=importTextTab({text:original});
  for(const gap of ['-',' ']){
    const sheet=original.replace('3-|-5','3-'+gap+'-5');
    const r=importTextTab({text:sheet});
    assert.deepEqual(r.exercise.bars,reference.exercise.bars);
    assert.deepEqual(r.options.written.positions,reference.options.written.positions);
    assert.deepEqual(r.options.written.practiceMidi,reference.options.written.practiceMidi);
    assert.equal(r.lines.join('\n'),sheet);
    const spot=r.adjustments[0];
    assert.deepEqual([spot.line,spot.column,spot.length],[0,5,1]);
    assert.match(spot.reason,/missing barline/);
  }
  for(const sheet of [original.replace('3-|-5','3-6-5'),original.replace('3-|-5','3--|5'),
    original.replace('3-|-5','3---5').replace('---|---','-------'),original.replace('3-|-5-|-7','3---5---7')]){
    assert.equal(importTextTab({text:sheet}).options.written,undefined);
  }
});

test('single spaces separate frets and a slide between labelled mutes has no pitch',()=>{
  const sheet=group('20 20-2','x--/-x-')+'\nx Dead note';
  const r=importTextTab({text:sheet});
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[20,20,2]);
  assert.deepEqual(r.exercise.layout[0].columns,[1.5,4.5,7]);
  assert.deepEqual(r.adjustments.filter(a=>!a.notation).map(a=>[a.line,a.column]),[[0,4],[1,5]]);
  assert.equal(midiAttacks(r.options.written.practiceMidi).entries.length,3);
  assert.equal(importTextTab({text:sheet.split('\nx Dead')[0]}).options.written,undefined);
  assert.equal(importTextTab({text:sheet.replace('x--/-x-','---/---')}).options.written,undefined);
  assert.equal(importTextTab({text:group('20  20')}).options.written,undefined);
});

test('only shared dividers and aligned open right edges are repaired',()=>{
  const original=group('-3-|-5-');
  const letters=original.replaceAll('-|-','-I-');
  const gap=original.replace(/\|$/gm,'');
  for(const sheet of [letters,gap,letters.replace('I','|')]){
    const r=importTextTab({text:sheet});
    assert.deepEqual(r.exercise?.bars.flat(2).map(n=>n.fret),[3,5]);
    assert.equal(r.options.written.positions.measureCount,2);
    assert.equal(r.lines.join('\n'),sheet);
    assert.ok(r.adjustments.length>=5);
  }
  assert.equal(importTextTab({text:original.replace('3','I')}).options.written,undefined);
  assert.equal(importTextTab({text:gap.slice(0,-1)}).options.written,undefined);
  assert.equal(importTextTab({text:original.slice(0,-1)}).options.written,undefined);
});

test('context distinguishes muted strings in strums from isolated marks and possible counts',()=>{
  const chord=group('-3---','-4---').replace('D|-----','D|-X---');
  const r=importTextTab({text:chord});
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[3,4]);
  assert.deepEqual([r.adjustments[0].line,r.adjustments[0].column],[3,3]);
  assert.equal(importTextTab({text:group('x-5','X--')}).targets,1);
  assert.equal(importTextTab({text:group('x-5')+'\n|x   Mute'}).targets,1);
  assert.match(importTextTab({text:group('-x-5')}).issues.written,/Unlabelled/);
  assert.match(importTextTab({text:chord.replace('X-','x4')}).issues.written,/repeat count/);
});

test('palm mutes keep their pitch, ghost techniques require a key and rapid frets need context',()=>{
  const phrase=group('5PM-(3p2p0)-(1b)-7');
  const key='\n| PM   Palm Mute\n|(n) Ghost note';
  const r=importTextTab({text:phrase+key});
  assert.deepEqual(r.exercise?.bars.flat(2).map(n=>n.fret),[5,7]);
  assert.equal(importTextTab({text:phrase}).options.written,undefined);
  assert.equal(importTextTab({text:phrase.replace('3p2p0','3p29')+key}).options.written,undefined);
  assert.equal(importTextTab({text:group('2--222-3')}).targets,5);
  assert.equal(importTextTab({text:group('3--222-3')}).options.written,undefined);
  assert.equal(importTextTab({text:group('2--2222-3')}).options.written,undefined);
});

test('compact strums share attack columns without changing a standalone two-digit fret',()=>{
  const sheet=group('-000-00-22-','-222-22----');
  const r=importTextTab({text:sheet});
  const attacks=r.exercise.bars[0].map(c=>c.map(n=>n.fret));
  assert.deepEqual(attacks,[[0,2],[0,2],[0,2],[0,2],[0,2],[22]]);
  assert.equal(r.lines.join('\n'),sheet);
  assert.equal(midiAttacks(r.options.written.practiceMidi).entries.length,6);
  assert.deepEqual(r.options.written.positions.boxes[1].highlights.points.map(p=>p.x),
    [2,3,4,6,7,9.5].map(n=>n/12));
  assert.deepEqual(r.adjustments.map(a=>[a.line,a.column,a.length]),[[0,3,3],[0,7,2],[1,3,3],[1,7,2]]);
  assert.deepEqual(importTextTab({text:group('11-22','22-11')}).exercise.bars[0].map(c=>c.map(n=>n.fret)),[[11,22],[22,11]]);
});

test('compact runs need supporting notation and must not overlap a wider fret',()=>{
  for(const [run,expected] of [['03--32',[0,3,3,2]],['54-75-55',[5,4,7,5,5,5]],['00h1',[0,0,1]],['3~33-3',[3,3,3,3]]]){
    const r=importTextTab({text:group(run)});
    assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),expected);
    assert.ok(r.adjustments.some(a=>a.reason.includes('adjacent digits')));
  }
  for(const sheet of [group('29-29'),group('33'),group('05'),group('1010'),group('-00-','12--'),
    group('33-','12-'),group('000','-22'),group('22-29')]){
    const r=importTextTab({text:sheet});
    assert.equal(r.options.written,undefined,sheet);
    assert.match(r.issues.written,/Fret/);
  }
});

test('alternate tuning names and corroborated low C generate the requested open pitches',()=>{
  const row=names=>names.split(' ').reverse().map(n=>n.padEnd(2)+'|-0-|').join('\n');
  for(const [name,labels,open] of [
    ['Drop C','C G C F A D',[36,43,48,53,57,62]],['Open D','D A D F# A D',[38,45,50,54,57,62]],
    ['Open D variant','D A D F# B E',[38,45,50,54,59,64]],['Low C','C A D G B E',[36,45,50,55,59,64]]
  ]){
    const r=importTextTab({text:'Tuning: '+name+'\n'+row(labels)});
    assert.deepEqual(r.exercise.open,open);
    assert.deepEqual(midiAttacks(r.options.written.practiceMidi).entries[0][1],open.slice().reverse());
  }
  const low='Tuning: Standard\nTuning... drop low E down to a C\n'+row('C A D G B E');
  const auto=importTextTab({text:low});
  assert.equal(auto.exercise.open[0],36);
  assert.match(auto.adjustments[0].reason,/Low C/);
  assert.equal(importTextTab({text:'Tuning: Drop low E to C\n'+text}).exercise.open[0],36);
  assert.equal(importTextTab({text:low,tuning:'Standard'}).exercise.open[0],40);
  assert.equal(importTextTab({text:'Tuned down 1/2 step\n'+text}).exercise.open[0],39);
  const conflict=importTextTab({text:'Tuning: Open D\n'+row('D A D F# B E')});
  assert.match(conflict.issues.written,/D A D F# B E.*D A D F# A D/);
});

test('a passing capo mention allows an explicit fret but cannot choose a fret on its own',()=>{
  const mention='Easier to play with a capo.\n';
  assert.equal(importTextTab({text:mention+'Capo 5\n'+text}).exercise.capo,5);
  for(const instructions of ['','Capo: No capo\n','Capo 4\nCapo 5\n','Capo: unknown\nCapo 4\n']){
    const r=importTextTab({text:mention+instructions+text});
    assert.equal(r.options.written,undefined);
    assert.match(r.issues.written,/capo/);
  }
});

test('bend destinations and returns in parentheses never generate a ghost or extra pitch',()=>{
  const read=run=>importTextTab({text:group(run)+'\nb Bend\nr Release\n| (n) Ghost note'});
  for(const run of ['7b(9)r(7)','7b(9)~~~r7','7pb(9)r7','7b9r==(7)','7b9-r-7']){
    const r=read(run+'p5');
    assert.deepEqual(r.exercise?.bars.flat(2).map(n=>n.fret),[7,5],run);
    assert.equal(r.adjustments[0].length,run.length);
  }
  for(const run of ['7b(9)r(6)','7b(6)','7b(29)','7b(9)r8','7b9-r-8','7b(09)'])
    assert.equal(read(run).options.written,undefined,run);
  assert.equal(importTextTab({text:group('4br-4br')+'\n| br Bend release'}).targets,2);
  assert.equal(importTextTab({text:group('4br-4br')}).options.written,undefined);
});

test('spaced ghost keys, stacked ghost marks, slides and repeat prose keep their source positions',()=>{
  const key='\n| ( ) Ghost note';
  const original=group('()-3s=1-(0)-(1-1)-','()-(999)----------');
  for(const suffix of [';',' (repeat)',' (Repeat as needed)']){
    const sheet=original.replace('\n',suffix+'\n')+key;
    const r=importTextTab({text:sheet});
    assert.deepEqual(r.exercise?.bars.flat(2).map(n=>n.fret),[3,1]);
    assert.equal(r.lines.join('\n'),sheet);
    const spots=r.adjustments.filter(a=>a.reason.includes('grouped ghost'));
    assert.deepEqual(spots.map(a=>r.lines[a.line].slice(a.column,a.column+a.length)),['(1-1)','(999)']);
  }
  assert.equal(importTextTab({text:original}).options.written,undefined);
  assert.equal(importTextTab({text:group('3-(123)')+key}).options.written,undefined);
  assert.equal(importTextTab({text:group('3-').replace('\n',' (repeat fret 5)\n')}).options.written,undefined);
});

test('long passages retain the last PDF box and MIDI attack beyond 128 measures',()=>{
  const song=Array(40).fill(group(Array(8).fill('-2-').join('|'))).join('\n');
  const r=importTextTab({text:song});
  assert.equal(r.targets,320);
  assert.equal(r.exercise.bars.length,320);
  const {positions,practiceMidi}=r.options.written;
  assert.equal(positions.measureCount,320);
  assert.equal(positions.boxes[320].page,positions.pageCount);
  assert.deepEqual(positions.boxes[320].highlights.points,[{x:.5,t:0}]);
  assert.equal(midiAttacks(practiceMidi).entries.length,320);
  assert.ok(importTextTab({text:song,midi:practiceMidi}).options.timed);
});

test('practice MIDI allows both limits exactly and rejects either individual overflow',()=>{
  const bass=voices=>[...'GDAE'].map((s,i)=>s+'|'+(i<voices?'1-':'--').repeat(60)+'|').join('\n');
  const read=(voices,rows)=>importTextTab({instrument:'bass4',text:Array(rows).fill(bass(voices)).join('\n')});
  const exact=midiAttacks(read(2,200).options.written.practiceMidi);
  assert.equal(exact.entries.length,12000);
  assert.equal(exact.notes,24000);
  assert.match(read(1,201).issues.written,/12,000 targets/);
  const dense=[...'eBGDAE'].map(s=>s+'|'+'1-'.repeat(64)+'|').join('\n');
  const tooMany=importTextTab({text:Array(63).fill(dense).join('\n')});
  assert.match(tooMany.issues.written,/24,000 notes/);
  assert.equal(tooMany.options.written,undefined);
  assert.ok(tooMany.pdf.length);
});

test('repeat instructions and double bars keep the printed columns and never become fret attacks',()=>{
  const original=group('|-1-||-2-|');
  for(const suffix of ['x4','(x2)',' (5 - 3 rep)','  ]',' /']){
    const song=original.replace('\n',suffix+'\n');
    const r=importTextTab({text:song});
    assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[1,2]);
    assert.deepEqual(r.exercise.layout.map(b=>b.left),[2.5,7.5]);
    assert.equal(r.lines.join('\n'),song);
  }
  assert.equal(importTextTab({text:original.replace('\n',' 11\n')}).options.written,undefined);
  assert.equal(importTextTab({text:original.replace('||','|')}).options.written,undefined);
  const diagram=['|--  --|','|O-  -O|','|--  --| Repeat signs','|--  --|','|O-  -O|','|--  --|'].join('\n');
  const dotted=group('-7----').replace(/([BA])\|------/g,'$1|O-----');
  assert.equal(importTextTab({text:dotted+'\n'+diagram}).targets,1);
  assert.equal(importTextTab({text:dotted}).options.written,undefined);
  assert.equal(importTextTab({text:dotted+'\n'+diagram.replace('--','-2')}).options.written,undefined);
});

test('symbol legends allow punctuation, holds, tapped and slid notes, with no invented bend pitches',()=>{
  const key=['| b - bend','| r - Release','| (n)- Ghost note','| x - Dead note','| s Legato slide',
    '| t Tap','| ~ Vibrato','| pbr Pre-bend release','| brb Bend release bend'].join('\n');
  const read=s=>importTextTab({text:group(s)+'\n'+key});
  for(const [s,frets] of [
    ['-x-(/0)-5b7-7r5p3-',[5,3]],['-7br-8b8-',[7,8]],['-4b-4-4r-0-',[4,4,4,0]],
    ['-15b-15~~-r15p13-',[15,15,13]],['-5-b-6-r-5-b-6-|-r-5-3-',[5,3]],
    ['-9b-r|(9)~~-3-',[9,3]],['-7b(1/4 step)-5brb(5)r-',[7,5]],['s7-t9p5--pbr6-7s',[7,9,5,6,7]]
  ]){
    const r=read(s);
    assert.deepEqual(r.exercise?.bars.flat(2).map(n=>n.fret),frets,s);
    assert.equal(r.adjustments.length>0,true);
  }
  for(const bad of ['-7b9-8r7-','-7br9-','-r5p3-','-7-b-9-r-8-','-7b9-9r6-','-7b27-27r7-'])
    assert.equal(read(bad).options.written,undefined,bad);
  assert.equal(importTextTab({text:group('7br-4')+'\nb Bend\nbr Bend & release'}).targets,2);
  assert.equal(importTextTab({text:group('7br-4')+'\nb Bend'}).options.written,undefined);
});

test('recognize stacked markings and exact carries without dropping ambiguous string groups',()=>{
  const chord=group('-4-','-6-');
  const continuation=group('(4)--3-','(6)----');
  const held=importTextTab({text:chord+'\n'+continuation});
  assert.deepEqual(held.exercise.bars.flat(2).map(n=>n.fret),[4,6,3]);
  assert.equal(importTextTab({text:chord+'\n'+continuation.replace('(6)','(5)')}).options.written,undefined);
  assert.equal(importTextTab({text:continuation}).options.written,undefined);
  assert.equal(importTextTab({text:group('5-(5)-7')}).targets,2);
  assert.match(importTextTab({text:group('5-(5-5)')}).issues.written,/Several frets/);
  const duplicate='E|---|\n'+chord;
  const repaired=importTextTab({text:duplicate});
  assert.equal(repaired.exercise.layout[0].line,1);
  assert.equal(repaired.lines.join('\n'),duplicate);
  assert.equal(importTextTab({text:duplicate.replace('E|---','E|-1-')}).options.written,undefined);
  const mute=group('x-2','x--').replace('G|---','G|x--');
  assert.equal(importTextTab({text:mute}).targets,1);
  assert.equal(importTextTab({text:group('x-2')}).options.written,undefined);
  assert.equal(importTextTab({text:group('--no------3','---music---')}).targets,1);
  assert.equal(importTextTab({text:group('--no------3')}).options.written,undefined);
});

test('corroborate tuning notes, preserve manual choices and require review for conflicting parts',()=>{
  const tune=labels=>labels.map((name,i)=>name.padEnd(3)+'|'+(i?'---':'-0-')+'|').join('\n');
  const open=tune(['D#','A#','G','D#','A#','D#']);
  const sheet='Tuning: Standard\nThe tuning is Open D# (D#A#D#GA#D#)\n'+open;
  const r=importTextTab({text:sheet});
  assert.deepEqual(r.exercise.open,[39,46,51,55,58,63]);
  assert.match(r.adjustments[0].reason,/Open Eb/);
  assert.equal(importTextTab({text:sheet,tuning:'Standard'}).exercise.open[5],64);
  assert.equal(importTextTab({text:sheet.replace('D#A#D#GA#D#','unknown')}).options.written,undefined);
  const drop=tune(['eb','Bb','Gb','Db','Ab','Db']);
  assert.equal(importTextTab({text:drop}).exercise.open[0],37);
  assert.equal(importTextTab({text:'Tuning: Standard  Acoustic Guitar\n'+text}).targets,3);
  assert.match(importTextTab({text:'Capo 15\nCapo 3\n'+text}).issues.written,/Conflicting capo/);
});

test('recover offset chords and repeated bends from a flattened sheet without editing the source',()=>{
  const phrase=group('--4----6-','-10---12-');
  const bend=group('-x-(4)-8b10b8b10b8--5-');
  const key='h Hammer on p Pull off / Slide b Bend (n) Ghost note x Dead note';
  const paste=[phrase,bend,'******',key].join(' ').replaceAll('\n',' ');
  const result=importTextTab({text:paste});
  assert.deepEqual(result.problems,[]);
  assert.equal(result.exercise.aligned,2);
  assert.deepEqual(result.exercise.bars.flat().map(chord=>chord.map(n=>n.fret)),[[4,10],[6,12],[8],[5]]);
  assert.equal(result.exercise.bent,true);
  assert.equal(result.exercise.muted,true);
  assert.equal(result.lines.join('\n').replace(/\s/g,''),paste.replace(/\s/g,''));
  assert.ok(pdfText(result.pdf).includes('8b10b8b10b8'));
  assert.equal(result.options.written.positions.boxes[1].highlights.points[0].x,2.5/10);
  assert.equal(importTextTab({text:paste,ignored:[result.lines.indexOf(key)]}).options.written,undefined);
  for(const bad of ['8b10b7','8b10b8b11','8b25b8','8b08b8'])
    assert.match(importTextTab({text:group(bad)+'\nb Bend'}).problems[0].reason,/bend/i);
});

test('dense bars share the printed row while keeping every target, MIDI attack and PDF column',()=>{
  const run='4h6-'.repeat(18);
  const song=group('-2-|'+run+'|-3-','---|'+'7---'.repeat(18)+'|---');
  const r=importTextTab({text:song});
  assert.deepEqual(r.exercise.bars.map(b=>b.length),[1,18,18,1]);
  assert.equal(r.notes,56);
  assert.equal(r.targets,38);
  assert.equal(r.lines.join('\n'),song);
  const {boxes}=r.options.written.positions;
  assert.ok(Math.abs(boxes[2].x+boxes[2].w-boxes[3].x)<1e-9);
  assert.equal(boxes[2].y,boxes[3].y);
  assert.ok(Math.abs(boxes[3].x+boxes[3].w-boxes[4].x)<1e-9);
  const points=[boxes[2],boxes[3]].flatMap(b=>b.highlights.points.map(p=>b.x+p.x*b.w));
  for(const [i,x] of points.entries())assert.ok(Math.abs((x-boxes[2].x)/(boxes[2].w+boxes[3].w)-(1+2*i)/73)<1e-9);
  assert.equal(midiAttacks(r.options.written.practiceMidi).entries.length,38);
  assert.ok(importTextTab({text:song,midi:r.options.written.practiceMidi}).options.timed);
  assert.equal(importTextTab({text:group('1-'.repeat(32))}).exercise.bars.length,1);
  assert.deepEqual(importTextTab({text:group('12-'.repeat(33))}).exercise.bars.map(b=>b.length),[16,17]);
});

test('review identifies the offending line and column and preserves ambiguous blocks for editing',()=>{
  for(const [sheet,reason,line,column] of [
    [group('---29-'),/Fret.*29.*0–24/,0,5],
    [group('-12---','--11--'),/overlap/,1,4],
    [group('--0---','-05---'),/leading zeros/,1,3],
    [group('--5---','-10---'),/same pitch/,1,3],
    [group('-2---','---?-'),/Unsupported mark.*\?/,1,5],
    [group('-3---').replace('e|-3','e|3'),/Barline.*Add 1 dash/,0,6],
    [group('-3---').replace('B|','B |'),/opening/,1,2],
    [group('-x---'),/x Dead note/,0,3],
    [group('7b9--'),/b Bend/,0,3],
    [group('7b9r7')+'\nb Bend',/r Release/,0,3],
    [group('-(5)-'),/Ghost note/,0,3],
    [group('-3---').slice(0,-1),/closing/,5,7]
  ]){
    const r=importTextTab({text:sheet});
    assert.equal(r.options.written,undefined);
    const p=r.problems[0];
    assert.match(p.reason,reason);
    assert.deepEqual([p.start,p.end,p.line,p.column],[0,6,line,column]);
  }
});

test('unisons keep both string positions but use one MIDI pitch and reject extra timing keys',()=>{
  const song=group('--0---','--5---');
  const r=importTextTab({text:song});
  assert.deepEqual(r.exercise.bars[0][0].map(n=>[n.string,n.fret,n.midi]),[[1,0,64],[2,5,64]]);
  assert.equal(r.targets,1);
  assert.deepEqual(midiAttacks(r.options.written.practiceMidi).entries,[[0,[64]]]);
  assert.ok(importTextTab({text:song,midi:r.options.written.practiceMidi}).options.timed);
  const extra=importTextTab({text:group('--0---','--6---')}).options.written.practiceMidi;
  assert.equal(importTextTab({text:song,midi:extra}).options.timed,undefined);
  assert.match(r.adjustments[0].reason,/Same pitch/);
});

test('review positions track the pasted lines and exclude ignored, invalid and unselected systems',()=>{
  const header='Tuning: E A D G B E·Key: C·Capo: 1st fret';
  const music=group('--4--x--7-s-9--8b10b8---2 --','-10-------------------------');
  const song=[header,music,group('-29-x-'),music,'| x deadnote','| s Slide','| b Bend'].join('\n');
  const bad=importTextTab({text:song});
  assert.equal(bad.problems.length,1);
  assert.ok(bad.adjustments.length>1);
  assert.ok(bad.adjustments.every(a=>a.end<=7||a.start>=13));
  const r=importTextTab({text:song,range:{start:1,end:7}});
  assert.equal(r.exercise.capo,1);
  const spots=r.adjustments.map(a=>r.lines[a.line].slice(a.column,a.column+a.length));
  assert.deepEqual(spots,['','4','x','s','8b10b8',' ']);
  assert.ok(r.adjustments.slice(1).every(a=>a.start===1&&a.end===7&&a.line===1));
  assert.equal(r.lines.join('\n'),song);
  const skip=importTextTab({text:song,ignored:Array.from({length:12},(_,i)=>i+1)});
  assert.ok(skip.adjustments.slice(1).every(a=>a.start===13));
  assert.match(importTextTab({text:music+'\nx Dead note\nb Bend'}).issues.written,/Unsupported mark/);
});

test('hold legends only remove matching continuations on the same string',()=>{
  const song=group('---0-|(0)---3-','--11b|(11)----')+'\n| (n) Hold note over bar line';
  const r=importTextTab({text:song});
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[0,11,3]);
  assert.deepEqual(r.adjustments.filter(a=>a.reason.includes('Held')).map(a=>[a.line,a.column,a.length]),[[0,8,3],[1,8,4]]);
  assert.match(importTextTab({text:song.replace('(11)','(12)')}).issues.written,/held note/);
  assert.equal(importTextTab({text:song.split('\n').slice(0,6).join('\n')}).options.written,undefined);
});

test('clipboard rows recover sections, linked tuning and capo while retaining all printed symbols',()=>{
  const single=rows.map((s,i)=>s+(i===2?' x12':'')).join(' ');
  const paste='Tuning: [E A D G B E](https://example.test/tuner)Key: EmCapo: No capo\n'+
    '[Intro]   '+single+'    PM---|   [Riff] (play x2)   G5       D5   '+single;
  const restored=restoreTabLines(paste);
  assert.equal(restored.replace(/\s/g,''),paste.replace(/\s/g,''));
  assert.equal(restoreTabLines(restored),restored);
  const lines=restored.split('\n');
  const headings=lines.filter(s=>sectionHeading.test(s));
  assert.deepEqual(headings,['[Intro]','[Riff] (play x2)']);
  assert.ok(lines.includes('G5       D5'));
  const full=importTextTab({text:paste});
  assert.equal(full.exercise.capo,0);
  assert.equal(full.exercise.tuning,'E A D G B E');
  assert.equal(full.options.written.positions.measureCount,4);
  assert.equal(full.targets,6);
  const part=importTextTab({text:paste,range:{start:lines.indexOf(headings[1]),end:lines.length}});
  assert.deepEqual(part.exercise.bars,full.exercise.bars.slice(2));
  assert.equal(part.options.written.positions.boxes[1].y,full.options.written.positions.boxes[3].y);
  assert.equal(importTextTab({text:paste.replace('No capo','2')}).exercise.capo,2);
  for(const broken of [single.replace('G|','H|'),single.replace('B|','A|'),single.slice(0,single.lastIndexOf(' E|'))])
    assert.equal(restoreTabLines(broken),broken);
});

test('a bend legend allows numbered bends with same-string releases but no destination or release attacks',()=>{
  const phrase='-7b9r7-12b14-|-r12---5-';
  const song=['eBGDAE'.split('').map((n,i)=>n+'|'+(i?phrase.replace(/[^|]/g,'-'):phrase)+'|').join('\n'),
    '| h   Hammer-on','| p   Pull-off','| b   Bend','| r   Release'].join('\n');
  const r=importTextTab({text:song});
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[7,12,5]);
  assert.deepEqual(midiAttacks(r.options.written.practiceMidi).entries.map(([,p])=>p[0]),[71,76,69]);
  assert.equal(r.options.written.positions.boxes[2].highlights.points[0].x,8/10);
  for(const bad of ['7b9r8','7b6r7','7b9r6'])
    assert.equal(importTextTab({text:song.replace('7b9r7',bad)}).options.written,undefined);
  for(const bad of [song.replace('Bend','Other'),song.replace('Release','Other'),song.replace('r12','r11')])
    assert.equal(importTextTab({text:bad}).options.written,undefined);
});

test('side-by-side passages keep the second bar aligned and never play repeat counts',()=>{
  const paired='eBGDAE'.split('').map((s,i)=>s+(i?'|---|':'|-0-|')+(i===2?' x4, ':'     ')+
    (i?'|---|':'|-2-|')+(i===2?' x4,':''));
  const ending=rows.map((s,i)=>s+(i===3?' (repeat and fade)':''));
  const page=[...paired,...ending].join('\n');
  const r=importTextTab({text:page});
  assert.equal(r.targets,5);
  const {boxes,measureCount}=r.options.written.positions;
  assert.equal(measureCount,4);
  assert.equal(boxes[2].y,boxes[1].y);
  assert.ok(Math.abs((boxes[2].x-boxes[1].x)*612-60)<1e-8);
  assert.equal(importTextTab({text:page.replace(' x4, ',' x4,')}).options.written,undefined);
});

test('plain six-string TAB needs no page, links or MIDI and keeps its geometry across pages',()=>{
  const full=['MIDI: https://example.test/no-request.mid','[Intro]',text,'\n'.repeat(58),'[Verse]',text].join('\n');
  const result=importTextTab({text:full});
  assert.deepEqual(Object.keys(result.options),['written']);
  assert.equal(result.targets,6);
  assert.equal(result.notes,10);
  assert.equal(result.exercise.tuning,'E A D G B E');
  const {positions,score}=result.options.written;
  assert.equal(positions.measureCount,4);
  assert.equal(positions.boxes[3].page,2);
  assert.deepEqual(positions.boxes[1].highlights.points,[{x:2/8,t:0},{x:6/8,t:50000000}]);
  assert.equal((decode(score).match(/<chord\/>/g)||[]).length,4);
  assert.match(decode(result.pdf),/^%PDF/);
});

test('labels, tuning overrides and capo preserve relative frets and concert MIDI pitches',()=>{
  const low=text.replace('E|-------','D|-0-----');
  const auto=importTextTab({text:'Capo: 2nd fret\r\n'+low});
  assert.equal(auto.exercise.tuning,'D A D G B E');
  assert.deepEqual(auto.exercise.bars[0][0].map(n=>n.midi),[66,62,40]);
  assert.match(decode(auto.options.written.score),/<capo>2<\/capo>/);
  const custom=importTextTab({text:'Tuning: Drop D\nCapo: unknown\n'+text,capo:'0',tuning:'Eb Ab Db Gb Bb Eb'});
  assert.equal(custom.exercise.bars[0][0][0].midi,63);
  assert.equal(custom.exercise.capo,0);
  const blank=importTextTab({text:rows.map(r=>r.slice(1)).join('\n')});
  assert.equal(blank.exercise.assumed,true);
  assert.equal(blank.options.written.positions.boxes[1].highlights.points.length,2);
});

test('reject unsupported lines as a whole while keeping a safe reference PDF',()=>{
  for(const invalid of [text+'\n'+text.replace('2','x'),text.replace('0---2','0--2'),text.replace('0---2','0---29'),
    'Capo: unknown\n'+text,'Tuning: unknown\n'+text,'[Chorus]\nG Am D',text.slice(0,-1)]){
    const r=importTextTab({text:invalid});
    assert.equal(r.options.written,undefined);
    assert.ok(r.issues.written);
    assert.match(decode(r.pdf),/^%PDF/);
  }
  for(const bad of ['','\0', 'a\n'.repeat(3601),'é\n'.repeat(42000)])assert.throws(()=>importTextTab({text:bad}));
});

test('MIDI stays unmodified and a different arrangement never receives the written positions',()=>{
  const short=rows.map(s=>s.slice(0,10).replace('1','-')).join('\n');
  const midi=Buffer.from('4d546864000000060000000100604d54726b000000140090405048804000009042501880420000ff2f00','hex');
  const r=importTextTab({text:short,midi});
  assert.equal(r.options.original.score,midi);
  assert.equal(r.options.original.positions,undefined);
  const points=key=>r.options[key].positions.boxes[1].highlights.points;
  assert.equal(points('written')[1].t,50000000);
  assert.equal(points('timed')[1].t,75000000);
  assert.equal(points('written')[1].x,points('timed')[1].x);
  assert.deepEqual(midiAttacks(r.options.timed.practiceMidi).entries,[[0,[64]],[360,[66]]]);
  assert.deepEqual(midiAttacks(r.options.written.practiceMidi).entries,[[0,[64]],[240,[66]]]);
  assert.equal(r.options.original.practiceMidi,undefined);
  const mismatch=importTextTab({text:short,midi,capo:1});
  assert.equal(mismatch.options.timed,undefined);
  assert.match(mismatch.issues.timed,/tuning/);
  assert.ok(mismatch.options.written);
  assert.equal(mismatch.options.original.score,midi);
  assert.throws(()=>importTextTab({text,midi:Uint8Array.of(1)}),/MIDI/);
});

test('a selected row borrows timing only from a complete match with the same source bars',()=>{
  const midi=Buffer.from('4d546864000000060000000100604d54726b000000140090405048804000009042501880420000ff2f00','hex');
  const row=fret=>['e|-'+fret+'-----|',...'BGDAE'.split('').map(s=>s+'|-------|')].join('\n');
  const song='[Intro]\n'+row(0)+'\n[Chorus]\n'+row(2);
  const range={start:7,end:14};
  const cut=importTextTab({text:song,midi,range});
  assert.equal(cut.targets,1);
  assert.equal(cut.options.timed.positions.measureCount,1);
  assert.equal(cut.options.timed.tempo,120);
  assert.equal(cut.options.original.score,midi);
  assert.match(decode(cut.options.timed.score),/<fret>2<\/fret>/);
  const mismatch=importTextTab({text:song.replace('0','3'),midi,range});
  assert.equal(mismatch.options.timed,undefined);
  assert.ok(mismatch.options.written);
});

test('a chorus keeps both ends of a slide, the rest box and its position on the full PDF',()=>{
  const chorus=['e|-2s4---|-------|','B|-------|-------|',...rows.slice(2)].join('\n');
  const song=['[Intro]',text,'[Chorus]',chorus,'[Solo]',text.replace('0','b')].join('\n');
  assert.equal(importTextTab({text:song}).problems.length,1);
  const cut=importTextTab({text:song,range:{start:7,end:14}});
  assert.deepEqual(cut.exercise.bars.flat(2).map(n=>n.fret),[2,4]);
  assert.equal(cut.options.written.positions.boxes[2].highlights,undefined);
  assert.match(decode(cut.options.written.score),/<rest measure="yes"/);
  assert.ok(cut.options.written.positions.boxes[1].y>0.15);
  assert.throws(()=>importTextTab({text:song,range:{start:10,end:999}}),/passage/);
});

test('chord sheets can supply explicitly fretted intro rows without turning chord names into attacks',()=>{
  const intro=text.replace('G|-------|','G|:-----:|').replace('E|-------|-------|','E|-------|-------| x3');
  const {exercise:sheet}=importTextTab({text:'Title\n[Intro]\n'+intro+'\n[Verse]\nEm D C',tuning:'E A D G B E'});
  assert.equal(sheet.bars.length,2);
  assert.equal(sheet.bars.flat().length,3);
});

test('pasted alternate tuning uses consistent string names, with the original notation aligned through the solo',()=>{
  const row=phrase=>['eb','Bb','Gb','Db','Ab','Eb'].map((s,i)=>
    s+'|'+(i?'-'.repeat(phrase.length):phrase)+'|').join('\n');
  const song=['Tuning: confirm with the tab','[Intro]',row('2-3/5\\4---'),'[Solo]',
    row('8b--hold--(8)---x-5h7p5~~~'),'| (n) ghost note','| x dead note'].join('\n');
  const r=importTextTab({text:song,range:{start:0,end:17}});
  assert.equal(r.exercise.fromLabels,true);
  assert.equal(r.exercise.tuning,'Eb Ab Db Gb Bb Eb');
  assert.equal(r.exercise.simplified,true);
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[2,3,5,4,8,5,7,5]);
  assert.equal(r.options.written.positions.boxes[2].highlights.points[1].x,19/27);
  assert.deepEqual(midiAttacks(r.options.written.practiceMidi).entries.map(([,keys])=>keys[0]),[65,66,68,67,71,68,70,68]);
  assert.deepEqual(Object.keys(r.options),['written']);
  for(const invalid of [song.replace('8b--','8b10'),song.replace('ghost note','other'),song.replace('Bb|','D|'),
    song.replace('confirm with the tab','Drop D'),song.replace('dead note','other')]){
    assert.equal(importTextTab({text:invalid}).options.written,undefined);
  }
  assert.equal(importTextTab({text:song.replace('confirm with the tab','D# G# C# F# A# D#')}).exercise.fromLabels,false);
  assert.equal(importTextTab({text:song.replace('confirm with the tab','Eb Ab Db Gb Bb EbKey: C')}).exercise.fromLabels,false);
});

test('practice MIDI keeps chords, capo, silent bars and printed beat durations',()=>{
  const song=rows.map(line=>line.replace('|---','|-------|---')).join('\n');
  const written=importTextTab({text:song,capo:'2'}).options.written;
  assert.deepEqual(midiAttacks(written.practiceMidi).entries,[[0,[66,62]],[240,[68]],[2400,[69,61]]]);
  const printed=['Time: 3/8','   | . | . | .',...'eBGDAE'.split('').map((name,i)=>name+'|'+(i?'-------------':'-0-----2-4---')+'|')].join('\n');
  const timed=importTextTab({text:printed}).options.written;
  assert.match(timed.description,/Printed/);
  assert.deepEqual(midiAttacks(timed.practiceMidi).entries,[[0,[64]],[360,[66]],[480,[68]]]);
});

test('flag damaged groups once, keep later music and wrap long prose on the full PDF',()=>{
  const intro='non-music '.repeat(33);
  const bad=text.replace('0---2','0--29');
  const song=[intro,text,'[Break]',bad,'[Solo]',text].join('\n');
  const result=importTextTab({text:song});
  assert.equal(result.options.written,undefined);
  assert.equal(result.playable,2);
  assert.deepEqual(result.problems.map(p=>[p.start,p.end]),[[8,14]]);
  const ignored=[8,9,10,11,12,13];
  const cut=importTextTab({text:song,ignored});
  assert.equal(cut.options.written.positions.measureCount,4);
  assert.match(pdfText(cut.pdf),/0--29/);
  assert.match(pdfText(cut.pdf),/non-music/);
  assert.ok(cut.options.written.positions.boxes[3].y>cut.options.written.positions.boxes[1].y);
  assert.equal(cut.notes,10);
  for(const list of [[-1],[1,1],[3,2],[150],['1']])
    assert.throws(()=>importTextTab({text:song,ignored:list}));
});

test('exclude a problematic header without hiding the complete sheet or expanding repeats',()=>{
  const song='Capo: unknown\n'+text+' x12';
  assert.equal(importTextTab({text:song}).problems[0].start,0);
  const good=importTextTab({text:song,ignored:[0]});
  assert.equal(good.targets,3);
  assert.match(pdfText(good.pdf),/Capo: unknown/);
  assert.match(pdfText(good.pdf),/x12/);
});

for(const [instrument,names,low] of [['bass4','GDAE',28],['bass5','GDAEB',23]]){
  test(instrument+' keeps low open pitches, string numbers, cursor boxes and saved settings',()=>{
    const count=names.length;
    const text='Study\n'+[...names].map((s,i)=>s+'|'+(i===0?'----2-':i===count-1?'-0----':'------')+'|').join('\n');
    assert.equal(importTextTab({text}).options.written,undefined);
    const good=importTextTab({text,instrument});
    const {practiceMidi,score,positions}=good.options.written;
    assert.deepEqual(midiAttacks(practiceMidi).entries.map(([,notes])=>notes),[[low],[45]]);
    assert.match(decode(score),new RegExp('<staff-lines>'+count+'</staff-lines>'));
    assert.match(decode(score),new RegExp('<string>'+count+'</string>'));
    assert.equal(positions.boxes[1].highlights.points.length,2);
    assert.equal(positions.boxes[1].h,13*count/842);
    assert.ok(importTextTab({text,instrument,midi:practiceMidi}).options.timed);
    const saved={text,instrument,ignored:[0],title:'Study',tuning:good.exercise.tuning,capo:'auto',mode:'written',passage:''};
    const check=fields=>checkTabSource({...saved,...fields},{fileName:'Study.musicxml'},new Set());
    assert.deepEqual(check({}),saved);
    for(const extra of [{instrument:'bass6'},{ignored:[88]},{ignored:'0'},{tuning:'E A D G B E'}])
      assert.throws(()=>check(extra));
  });
}

function studyMidi(groups){
  // 96 ticks per quarter, tempo 80, one track. Each group gives the
  // duration until the next onset followed by all simultaneous pitches.
  const data=[0,255,81,3,11,113,176];
  for(const [duration,...pitches] of groups){
    for(const n of pitches)data.push(0,144,n,80);
    for(const [i,n] of pitches.entries())data.push(i?0:duration,128,n,0);
  }
  data.push(0,255,47,0);
  return Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,0,96,77,84,114,107,0,0,data.length>>8,data.length&255,...data]);
}

const study=['Study','MIDI: https://www.classtab.org/study.mid','tuning: E A D G B E','1',
  'E|-0---2---3-|','B|-1---------|','G|-----------|','D|-----------|','A|-----------|','E|-----------|','Notes & Legend'].join('\n');
const studyNotes=[[72,60,64],[24,66],[48,67]];

test('compact symbol keys, prose and chord names stay on paper without blocking the TAB',()=>{
  const sheet=[text,'--- Verse 2 ---','Em D G','|(n) ghost note','|x dead note','|/ slide up','|h hammer on'].join('\n');
  assert.equal(importTextTab({text:sheet}).targets,3);
  const bad=importTextTab({text:'Tuning: E A D G B E\nCapo: unclear\n'+sheet});
  assert.deepEqual(bad.problems.map(p=>p.start),[1]);
  const unclear=importTextTab({text:'Tuning: unclear\nCapo: 2\n'+sheet});
  assert.deepEqual(unclear.problems.map(p=>p.start),[0]);
  assert.ok(importTextTab({text:'Tuning: unclear\nCapo: 2\n'+sheet,ignored:[0]}).options.written);
});

test('matched MIDI preserves chords, written columns and short rests between attacks',()=>{
  const {written,timed,original}=importTextTab({text:study,midi:studyMidi(studyNotes)}).options;
  const points=p=>p.positions.boxes[1].highlights.points;
  assert.match(decode(timed.score),/<sound tempo="80"/);
  assert.deepEqual(points(timed).map(p=>p.t),[0,50000000,66666667]);
  assert.deepEqual(points(timed).map(p=>p.x),points(written).map(p=>p.x));
  assert.deepEqual(points(written).map(p=>p.t),[0,33333333,66666667]);
  assert.equal(original.positions,undefined);
  const stretched=importTextTab({text:study,midi:studyMidi([[54,60,64],[24,66],[48,67]])}).options.timed;
  assert.match(decode(stretched.score),/<rest\/><duration>1<\/duration><voice>1<\/voice><type>64th/);
  assert.deepEqual(points(stretched).map(p=>p.t),[0,42857143,61904762]);
  for(const groups of [
    [[72,64],...studyNotes.slice(1)],[[72,60,64,67],...studyNotes.slice(1)],
    [studyNotes[0],studyNotes[2],studyNotes[1]],studyNotes.slice(0,2),studyNotes.concat(studyNotes),
    [[71,60,64],...studyNotes.slice(1)]
  ]){
    assert.equal(importTextTab({text:study,midi:studyMidi(groups)}).options.timed,undefined);
  }
});

test('fold paired repeats and D.C. to Fine, checking later visits and a documented grace pitch',()=>{
  const text=study.replace('\n1\n','\n1  |   . Fin.\n').replace('G|-----------|','G|*---------*|')
    .replace('D|-----------|','D|*---------*|').replace('Notes & Legend',[
      '2','E|-5-|','B|---|','G|---| D.C.','D|---|','A|---|','E|---|','Notes & Legend',
      'measure 1 - optional grace note','1  |','E|-0-3g2-3-|'].join('\n'));
  const part=[studyNotes[0],[24,66,67],studyNotes[2]];
  let visits=[...part,...part,[48,69],...part];
  const print=importTextTab({text,midi:studyMidi(visits)}).options.timed;
  assert.equal(print.positions.measureCount,2);
  assert.equal((decode(print.score).match(/<pitch>/g)||[]).length,5);
  assert.equal(print.positions.boxes[1].highlights.points.length,3);
  visits[visits.length-2]=[24,66,68];
  assert.equal(importTextTab({text,midi:studyMidi(visits)}).options.timed,undefined);
});
