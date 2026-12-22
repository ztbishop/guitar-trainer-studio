// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {importTextTab} from '../js/text-tab/text-tab-import.js';
import {planRepairs,previewRepairs} from '../js/text-tab/text-tab-repair.js';
import {repeatNotice} from '../js/text-tab/text-tab-editor.js';
import {arrangementChoices} from '../js/text-tab/text-tab-review.js';
import {stackedDuet} from '../js/text-tab/text-tab-parts.js';
import {spacingChoice,spacedOctaves,alternateEnding} from '../js/text-tab/text-tab-spacing.js';
import {restColumns} from '../js/text-tab/text-tab-directions.js';

const bare=(n,count=6)=>['--'+n+'----|',...Array(count-1).fill('-------|')].join('\n');
const named=top=>[...'eBGDAE'].map((s,i)=>s+'|'+(i?'-'.repeat(top.length):top)+'|').join('\n');
function preview(text,extra={}){
  const request={text,...extra};
  const before=importTextTab(request);
  const plan=planRepairs(request,before);
  const picks=plan.map(g=>g.recommend?0:-1);
  const trial=previewRepairs(request,plan,picks);
  assert.equal(request.text,text);
  return {request,before,plan,picks,...trial};
}
test('stacked duets require a choice and keep every paired system in one part',()=>{
  const duet=['Duet','Guitar 1','1  |   .   |',named('-1---'),'| guitar 2 |',named('-2---'),
    '','2  |   .   |',named('-3---'),'|          |',named('-4---')].join('\n');
  const d=preview(duet);
  assert.match(d.before.issues.written,/Simultaneous/);
  assert.equal(d.plan.length,0);
  const rows=duet.split('\n');
  assert.ok(!importTextTab({text:duet,range:{start:17,end:rows.length}}).exercise);
  const parts=stackedDuet(rows).choices;
  assert.deepEqual(parts.map(({text})=>importTextTab({text}).exercise.bars.flat(2).map(n=>n.fret)),[[1,3],[2,4]]);
  for(const broken of [rows.slice(0,-1),[...rows,'',...named('-0---').split('\n')],duet.replace('-2---','-2----').split('\n')])
    assert.deepEqual(stackedDuet(broken).choices,[]);
  const shared=duet.replace('Guitar 1','Tuning: EADGBE    Tuning 2: EADGBE').replace('guitar 2','        ');
  assert.equal(stackedDuet(shared.split('\n')).choices.length,2);
  assert.equal(stackedDuet(shared.replace('2: EADGBE','2: DADGBE').split('\n')).choices.length,0);
});
test('three numbered versions need two dividers and independent music',()=>{
  const rule='*'.repeat(20);
  const rows=['1st version - one','2nd version - two','3rd version - three',rule,named('-1-'),rule,rule,
    named('-2-'),rule,rule,named('-3-')].join('\n').split('\n');
  assert.deepEqual(arrangementChoices(rows).map(c=>importTextTab({text:c.text}).exercise.bars[0][0][0].fret),[1,2,3]);
  assert.deepEqual(arrangementChoices(rows.slice(0,-6)),[]);
});
test('a dashed tuning is authoritative and a performance capo does not shift a transcribed key',()=>{
  const low=named('-----').replace(/E\|-----\|$/,'D|--0--|');
  const text='Tuning - D A D G B E\n(transcribed) key: Am\n'+low+'\nSomeone plays this with a capo on the 3rd fret.';
  const r=importTextTab({text});
  assert.equal(r.exercise.tuning,'D A D G B E');
  assert.equal(r.exercise.bars[0][0][0].midi,38);
  assert.equal(r.reviewLevel,'warning');
  assert.equal(importTextTab({text,capo:'3'}).exercise.bars[0][0][0].midi,41);
});
test('keyed rests, ties and harmonic prefixes preserve the intended pitches',()=>{
  const read=(row,key)=>importTextTab({text:named(row)+'\n'+key}).exercise.bars.flat(2).map(n=>n.midi);
  assert.deepEqual(read('-1-r-1-R-2-','r = eighth rest  R = quarter rest'),[65,65,66]);
  assert.deepEqual(read('-5+---5--7+-4-', "If a '+' sign appears after a note then that note is tied to (held on to) the\nnext note."),[69,71,68]);
  assert.deepEqual(read('-<>7---<>-5-','<> NH - natural harmonic'),[83,88]);
  assert.deepEqual(read('-(3)1p--0-','(0)= grace note'),[67,65,64]);
  assert.deepEqual(read('-3^5^3-','^ = pull-off or hammer-on'),[67,69,67]);
  for(const row of ['-<>7-','-5+---5-','-1-r-1-'])assert.ok(!importTextTab({text:named(row)}).exercise);
});
test('vertical waves need a chord and must never consume a bracketed note',()=>{
  const text=[...'eBGDAE'].map((s,j)=>s+'|--'+(j%2?'(':')')+j+'---|').join('\n');
  const r=importTextTab({text});
  assert.equal(r.targets,1);
  assert.equal(r.notes,6);
  assert.ok(!importTextTab({text:text.replace('(3-','(3)')}).exercise);
});
test('packed chords need matching outer notes and a safe cut on every string',()=>{
  const run=n=>'-'+n+'--'+n+n+'--'+n+n+'--'+n;
  const text=[...'eBGDAE'].map((s,j)=>s+'|'+(j<3?run(j?2:5):'-'.repeat(run(5).length))+'|').join('\n');
  const d=preview(text);
  assert.equal(d.result.targets,6);
  assert.deepEqual(d.result.exercise.bars[0].map(c=>c.map(n=>n.fret)),Array(6).fill([5,2,2]));
  assert.equal(preview(text.replace('22--22','12--22')).plan.some(g=>g.title==='Separate repeated chords'),false);
  assert.equal(preview(text.replaceAll('5','2')).plan.some(g=>g.title==='Separate repeated chords'),false);
});
test('a mordent example needs the earlier numbered music and no extra bar',()=>{
  const text='1  |   .   |\n'+named('0----')+'\n\nNotes & Legend\nmeasure 1 - the mordent -\n\n  1 | . |\n'+named('-232-');
  assert.equal(preview(text).result.notes,1);
  for(const bad of [text.replace('measure 1','measure 2'),text.replace('232','232|5')])
    assert.ok(!preview(bad).text.includes('Example only'));
});
test('numbered study examples after the score need approval, a caption and prior music',()=>{
  const score='1  | . |\n'+named('-2---');
  const text=score+'\n\nNotes\n-----\nRight Hand Fingering\n\n1  p i m a\n'+named('-8---');
  const d=preview(text);
  assert.equal(d.before.reviewLevel,'required');
  assert.equal(d.count,6);
  assert.ok(d.text.includes('Example only   e|-8---|'));
  assert.deepEqual(d.result.exercise.bars,importTextTab({text:score}).exercise.bars);
  for(const changed of [text.replace('1  p','3  p'),text.replace('Right Hand Fingering','Next verse'),
      text.replace('Notes','More music'),text.replace('1  p','Chorus\n1  p')])
    assert.equal(preview(changed).count,0);
});
test('linked staves offer only the guitar covering both paired music and the solo',()=>{
  const staff=n=>['|-'+n+'--|',...Array(5).fill('|----|')].join('\n');
  const text=['Gtr I (E A D G B E) - Lead','Gtr II (E A D G B E) - Guitar','Gtr I','  W',staff(2),
    '|','| Gtr II','| W',staff(3),'','Gtr II','  W',staff(4)].join('\n');
  assert.match(importTextTab({text}).issues.written,/Simultaneous/);
  const {choices}=stackedDuet(text.split('\n'));
  assert.deepEqual(choices.map(c=>c.part),[2]);
  assert.deepEqual(importTextTab({text:choices[0].text}).exercise.bars.flat(2).map(n=>n.fret),[3,4]);
  assert.equal(stackedDuet(text.replace('-3--','-3---').split('\n')).choices.length,0);
});
test('an incomplete right edge never moves a final fret to close a bare row',()=>{
  const text='  |  |  |  |  |\n'+[' -1-------12',...Array(5).fill(' ----------')].join('\n');
  const d=preview(text);
  assert.equal(d.result.targets,2);
  assert.deepEqual(d.result.exercise.bars.flat(2).map(n=>n.fret),[1,12]);
  assert.equal(preview(text.replace('-------12','---------12')).count,0);
});
test('unknown harmonic brackets remain a decision and do not override a harmonic key',()=>{
  for(const token of ['<4>','&lt;4&gt;']){
    const text=named('-<4>--').replace('<4>',token);
    const d=preview(text);
    assert.equal(d.count,0);
    assert.equal(d.plan[0].recommend,false);
    assert.equal(previewRepairs(d.request,d.plan,[0]).result.exercise.bars[0][0][0].fret,4);
    assert.equal(preview(text+'\n<4> - natural harmonic').plan.some(g=>g.title.includes('<4>')),false);
  }
});
test('tied continuations across a slide require the same fret and explicit approval',()=>{
  const text=['|--1S=|=2---|','|--[4]|([4])|',...Array(4).fill('|-----|-----|'),
    '+ - note tied to previous','[n] - artificial harmonic','S - shift slide',
    '= - hold bend and connecting device for hammers/pulls/slides'].join('\n');
  const d=preview(text);
  assert.equal(d.count,0);
  assert.match(d.plan[0].title,/Confirm ties/);
  const chosen=previewRepairs(d.request,d.plan,[0]);
  assert.equal(chosen.result.notes,3);
  assert.equal(preview(text.replace('([4])','([3])')).plan.some(g=>g.title.includes('Confirm ties')),false);
});
test('repeat reminders point to the paired end dots on the score only',()=>{
  const lines=['','', 'G|--*-|','D|--*-|','','','G|--*|','D|--*|'];
  const result={lines,exercise:{open:Array(6),layout:[{line:0},{line:0}]}};
  assert.match(repeatNotice(result),/line 3\. Written TAB plays each section once/);
  lines[3]='D|----|';
  assert.equal(repeatNotice(result),'');
});
test('separate an aligned direction without adding repeat attacks or deleting music',()=>{
  const box=label=>named('--4---').split('\n').map((s,i)=>s+(['','repeat','last',label,'bars',''][i]).padEnd(8,'-')+'|').join('\n');
  const d=preview(box('two'));
  assert.equal(d.text,box('two'));
  assert.equal(d.before.notes,1);
  assert.deepEqual(d.before.exercise.bars,importTextTab({text:named('--4---')}).exercise.bars);
  assert.ok(d.before.adjustments.some(a=>a.warning&&a.reason.includes('once')));
  assert.ok(!preview(box('two-5')).before.exercise);
});
test('bare rows under numbered triplets keep all attacks including quiet notes',()=>{
  const d=preview('g - ghost note, play quietly\n2  |--3--|\n'+bare(5).replace('5-','5g'));
  assert.equal(d.count,6);
  assert.ok(d.text.includes('2  |--3--|'));
  assert.deepEqual(d.result.exercise.bars.flat(2).map(n=>n.fret),[5]);
  assert.equal(d.result.reviewLevel,'warning');
  assert.ok(!preview('2  |--3--|\n'+bare(5,5)).result?.exercise);
});
test('match a short row only against printed rhythm and all barlines',()=>{
  const example='54 E  E  E\n'+['---1--2----|','-----------|','-----------|','-----------|','-----------|','--3-------|'].join('\n');
  const good=preview(example);
  assert.equal(good.result.targets,2);
  assert.equal(good.result.notes,3);
  assert.equal(preview(example.replace('--3-------','-3--------')).count,0);
});
test('align padded sharp labels only with a supported tuning and matching boundaries',()=>{
  const text=['e-|--0--|','B-|-----|','F#|--0--|','D-|-----|','A-|-----|','E-|-----|'].join('\n');
  const d=preview(text);
  assert.equal(d.before.exercise.tuning,'E A D F# B E');
  assert.deepEqual(d.before.exercise.bars.flat(2).map(n=>n.midi).sort(),[54,64]);
  assert.equal(d.before.reviewLevel,'warning');
  assert.ok(!preview(text.replace('F#','C#')).before.exercise);
});
test('only trim margin dashes after a closing double bar',()=>{
  assert.equal(preview(bare(3).replace(/\|$/gm,'|--')).count,0);
  assert.equal(preview(bare(3).replace(/\|$/gm,'||--')).result.notes,1);
});
test('multiple bare slide endpoints keep their columns and fret numbers',()=>{
  const d=preview(['--2S-3-|',...Array(5).fill('-------|')].join('\n'));
  assert.deepEqual(d.result.exercise.bars.flat(2).map(n=>n.fret),[2,3]);
  assert.ok(d.text.startsWith('|--2--3-|'));
  assert.equal(preview(d.request.text.replace('2S-3','2S--')).count,0);
});
test('numbered guide brackets above named strings never add a third fret',()=>{
  const text='12 |--3--|    |--3--|\n'+named('--4---5---');
  const r=importTextTab({text});
  assert.equal(r.reviewLevel,'warning');
  assert.equal(r.adjustments[0].line,0);
  assert.deepEqual(r.exercise.bars.flat(2).map(n=>n.fret),[4,5]);
  for(const top of ['|--3--|','  |--3--|','12 |--3-7--|']){
    const other=importTextTab({text:top+'\n'+named('--4---5---')});
    assert.ok(!other.exercise);
  }
});
test('the duration key preserves simultaneous attacks while holding one string',()=>{
  const text=['e|--4===|======|','B|--2---|--7---|',...[...'GDAE'].map(s=>s+'|------|------|'),
    '==== - note duration'].join('\n');
  const r=importTextTab({text});
  assert.equal(r.notes,3);
  assert.equal(r.targets,2);
  assert.ok(r.adjustments.some(a=>a.warning&&a.line===0&&a.column===9));
  assert.ok(!importTextTab({text:text.replace('======','==37==')}).exercise);
});
test('five-note guides need a matching key and named strings',()=>{
  const text='12 |--5--|\n'+named('---0---')+'\n|-5-| - 5 notes played in the time of 4 notes';
  assert.equal(preview(text).before.notes,1);
  assert.ok(!preview(text.replace('5 notes','6 notes')).before.exercise);
});
test('trill examples in the legend need a matching measure and caption before approval',()=>{
  const text='1  |   .   |\n'+named('0----')+'\n\nNotes & Legend\nMeasure 1 - the trill -\n\n  1 | . |\n'+named('-0h2p0-');
  const d=preview(text);
  assert.equal(d.result.notes,1);
  assert.equal(d.count,6);
  assert.ok(d.text.includes('Example only   e|-0h2p0-|'));
  for(const changed of [text.replace('Measure 1','Measure 8'),text.replace('the trill','next section')])
    assert.ok(!preview(changed).result?.exercise);
});
test('a hold crossing a shared boundary can only replace a sustain character',()=>{
  const body=['e|-3=====--|','B|----|--2-|',...[...'GDAE'].map(s=>s+'|----|----|')].join('\n');
  const d=preview(body+'\n=== - note held');
  assert.ok(d.text.includes('e|-3==|==--|'));
  assert.equal(d.result.notes,2);
  assert.equal(preview(body.replace('=====','==1==')+'\n=== - note held').count,0);
});
test('whole draft changes only the listed lines and remains a normal strict import',()=>{
  for(const [instrument,count] of [['guitar',6],['bass4',4],['bass5',5]]){
    const text=['[Intro]',bare(3,count),'[Verse]',bare(4,count)].join('\n');
    const d=preview(text,{instrument});
    assert.equal(d.before.reviewLevel,'required');
    assert.equal(d.plan.length,1);
    assert.equal(d.count,count*2);
    assert.deepEqual(d.result.exercise.bars.flat(2).map(n=>n.fret),[3,4]);
    const expected=text.replace(/^-/gm,'|-');
    assert.equal(d.text,expected);
    assert.deepEqual(d.result.options.written.score,importTextTab({text:expected,instrument}).options.written.score);
    assert.equal(previewRepairs(d.request,d.plan,[-1]).text,text);
    assert.throws(()=>previewRepairs({...d.request,text:text.replace('3','7')},d.plan,d.picks),/changed/);
  }
});
test('no assistance for excerpts, ignored passages, multiple versions or parallel parts',()=>{
  const text=[bare(3),'',bare(4)].join('\n');
  for(const extra of [{ignored:[6]},{range:{start:0,end:6}}]){
    const req={text,...extra};
    assert.deepEqual(planRepairs(req,importTextTab(req)),[]);
    assert.throws(()=>previewRepairs(req,[],[]),/Whole text/);
  }
  for(const prefix of ['Version 2','2nd arrangement','Gtr II (E A D G B E)']){
    assert.equal(preview(prefix+'\n'+text).plan.length,0);
  }
});
test('ambiguous choices stay unset, grouped by section and independent of confirmed layout',()=>{
  const a=named('-<7>---');
  const d=preview(['[Intro]',bare(3),'',a,'',a,'[Bridge]',a].join('\n'));
  assert.equal(d.result.reviewLevel,'required');
  assert.deepEqual(d.picks,[0,-1,-1]);
  assert.equal(d.plan[1].options[1].changes.length,2);
  const one=previewRepairs(d.request,d.plan,[0,1,-1]);
  assert.equal(one.result.reviewLevel,'required');
  const both=previewRepairs(d.request,d.plan,[0,1,0]);
  assert.deepEqual(both.result.exercise.bars.flat(2).map(n=>n.fret),[3,19,19,7]);
});
test('diagram detection requires an explicit caption and cannot discard a printed fret',()=>{
  const chart=['|---  ---|  repeat the section','|---  ---|','|*--  --*|','|*--  --*|','|---  ---|','|---  ---|'].join('\n');
  const source=named('-2----')+'\n\n'+chart;
  const d=preview(source);
  assert.equal(d.before.targets,1);
  assert.equal(d.count,0);
  assert.equal(d.before.printed.join('\n'),source);
  assert.ok(d.before.adjustments.some(a=>a.warning&&a.start===7&&a.end===13));
  for(const t of [source.replace('repeat the section',''),source.replace('*--','*2-')]){
    assert.ok(!preview(t).before.exercise);
  }
});
test('reject unsupported geometry and never infer an open string from one letter o',()=>{
  for(const text of [bare(4,5),bare(4,7),bare(4).replace('----|','---|')]){
    assert.equal(preview(text).count,0);
  }
  const single=preview(named('-o-2-'));
  assert.equal(single.count,0);
  const chord=named('-3---').replace('G|-----','G|o----').replace('D|-----','D|o----');
  assert.deepEqual(preview(chord).result.exercise.bars.flat(2).map(n=>n.fret),[3]);
});
test('setup evidence and labelled harmonics remain visible in the proposed text',()=>{
  const form=preview('Tune 6th to D\n\n'+bare(4));
  assert.equal(form.result.exercise.tuning,'D A D G B E');
  assert.throws(()=>previewRepairs(form.request,form.plan,[-1,0]),/printed tuning/);
  const harmonic=preview(named('-<7>---')+'\n<7> - natural (open) harmonic on the 7th fret');
  assert.equal(harmonic.before.exercise.bars[0][0][0].fret,19);
  assert.equal(harmonic.before.reviewLevel,'warning');
  for(const key of ['<7> - natural (open) harmonic on the 5th fret','<7> - open harmonic except here'])
    assert.ok(!preview(named('-<7>---')+'\n'+key).before.exercise);
  assert.match(harmonic.text,/natural \(open\)/);
  assert.equal(preview(named('-<7>---')+'\n<7> - artificial harmonic').count,0);
});

test('two indexed arrangements have independent tuning and legend scopes',()=>{
  const rule='*'.repeat(24);
  const one='Tuning: E A D G B E\n'+named('-7---');
  const two='Tuning: D A D G B E\n'+named('-9---').replace('E|','D|');
  const rows=['Tune','1st version - first','2nd version - second',rule,one,rule,rule,two,rule,rule];
  const text=rows.join('\n'),choices=arrangementChoices(text.split('\n'));
  assert.match(importTextTab({text}).issues.written,/Multiple arrangements/);
  assert.equal(choices.length,2);
  assert.deepEqual(choices.map(c=>importTextTab(c).exercise.open[0]),[40,38]);
  assert.equal(choices[0].text,one);
  assert.equal(choices[1].text,two+'\n'+rule+'\n'+rule);
  assert.deepEqual(arrangementChoices(text.replace(two,'notes only').split('\n')),[]);
  assert.deepEqual(arrangementChoices((text+'\n'+two).split('\n')),[]);
  assert.deepEqual(arrangementChoices(text.replace('2nd version','another idea').split('\n')),[]);
});
test('a wrapped comment and keyed tremolo leave every written attack in the draft',()=>{
  const text='Duet (play along w/\n'+named('-4tp--').replace('4tp--|','4tp--|guitar 1)')+'\n| tp tremolo pick';
  const r=preview(text);
  assert.equal(r.result.targets,1);
  assert.equal(r.text.split('\n')[0],'Duet (play along w/ guitar 1)');
  assert(!preview(text.replace('w/','with')).plan.length);
  assert(!preview(text.replace('guitar 1)','guitar 1) 7')).plan.length);
  assert(!preview(text.replace('| tp tremolo pick','')).result.exercise);
});
test('empty count columns preserve written notes and never hide frets on other strings',()=>{
  const text=named('-9--- X 6-');
  const r=importTextTab({text});
  assert.equal(r.targets,1);
  assert(r.adjustments.some(a=>a.warning&&a.reason.includes('×6')));
  assert(!importTextTab({text:text.replace('B|----------','B|-------1--')}).exercise);
  const keyed=named('-15__b17--')+'\nb Bend\n__ = Hold Note';
  assert.deepEqual(importTextTab({text:keyed}).exercise.bars.flat(2).map(n=>n.fret),[15]);
  assert(!importTextTab({text:keyed.split('\n__')[0]}).exercise);
  assert(!importTextTab({text:keyed.replace('b17','b12')}).exercise);
});
test('keyed octave touches sound at their named frets and unkeyed symbols stay optional',()=>{
  const r=preview(named('-<19>--<24>--')+'\n<19> - natural (open) harmonic\n<24> - natural (open) harmonic');
  assert.deepEqual(r.before.exercise.bars.flat(2).map(n=>n.fret),[19,24]);
  assert(!importTextTab({text:named('-<19>--<24>--')}).exercise);
  const d=preview(named('-<12>--<5>--<7>-')+'\n');
  assert.deepEqual(d.picks,[-1]);
  assert.deepEqual(previewRepairs(d.request,d.plan,[0]).result.exercise.bars.flat(2).map(n=>n.fret),[12,24,19]);
  const tr=preview(named('-3tr5---')+'\n\n'+named('-5tr6--'));
  assert.deepEqual(tr.picks,[-1]);
  assert.equal(previewRepairs(tr.request,tr.plan,[0]).result.targets,2);
});
test('a narrow run only expands with its whole grid, including the other strings',()=>{
  const rows=named('--031--').split('\n');
  rows[1]='B|--0-2--|';
  const d=spacingChoice(rows);
  assert(!d.recommend);
  assert.equal(d.after[0],'e|--0-3-1--|');
  assert.equal(d.after[1],'B|--0---2--|');
  assert.equal(importTextTab({text:d.after.join('\n')}).targets,3);
  rows[1]='B|--12---|';
  assert(!spacingChoice(rows));
  const octave=['e|------|','B|------|','G|131614|','D|x-x-x-|','A|111412|','D|------|'];
  assert.equal(spacedOctaves(octave)[2],'G|13-16-14|');
  octave[4]='A|111413|';
  assert(!spacedOctaves(octave));
});
test('only a descending staircase matched to a rhythm guide gets a recommended split',()=>{
  const rows=['E|10-----------|','B|--310--------|','G|-----20------|','D|-------320---|','A|----------320|','E|-------------|'];
  const guide='      |---9---|';
  const d=spacingChoice(rows,guide,true);
  assert(d.recommend);
  const result=importTextTab({text:d.after.join('\n')});
  assert.deepEqual(result.exercise.bars.flat(2).map(n=>n.midi),[65,64,62,60,59,57,55,53,52,50,48,47,45]);
  assert(!spacingChoice(rows,guide,false)?.recommend);
  rows[2]='G|-----02------|';
  assert(!spacingChoice(rows,guide,true)?.recommend);
});
test('vertical fractions require complete rest columns and leave adjacent frets intact',()=>{
  const rows=['e|--R--18-|','B|--R-----|','G|--1-----|','D|--8-----|','A|--R-----|','E|--R-----|'];
  const result=restColumns(rows,false);
  assert.equal(result[0],'e|-----18-|');
  assert(!restColumns(rows.map(s=>s.replace('8-----','9-----')),false));
  assert(!importTextTab({text:rows.join('\n')}).exercise);
});
test('a side ending requires its full caption and stays a separate choice',()=>{
  const ends=['','','                   12--14--16~','but last time play -x---x---x','                   10--12--14~','    instead of last two chords'];
  const rows=named('-5-6-').split('\n').map((s,j)=>s+ends[j]);
  const draft=preview(rows.join('\n')+'\nx Dead note');
  assert.deepEqual(draft.picks,[-1]);
  assert.equal(previewRepairs(draft.request,draft.plan,[0]).result.targets,5);
  rows[1]+='5';
  assert(!alternateEnding(rows));
});
test('grace guides and shared chord gaps preserve the printed columns',()=>{
  const text=['   Grace','---^----|','--3-1---|','--------|','--------|','--------|','--0-----|'].join('\n');
  assert.deepEqual(preview(text).result.exercise.bars.flat().map(c=>c.map(n=>n.fret)),[[3,0],[1]]);
  assert(!preview(text.replace('3-1','3--')).plan.some(g=>g.title.includes('grace')));
  const lines=['Tuning: Standard (EADGBe)','   G    C','--3--- ---0---|','--0--- ---1---|',
    '------ -------|','------ -------|','------ ---3---|','--3--- -------|'];
  assert.equal(preview(lines.join('\n')).result.targets,2);
  lines[2]='--3--- ---0-----|';
  const uneven=preview(lines.join('\n'));
  assert.deepEqual(uneven.picks,[-1]);
  assert.equal(previewRepairs(uneven.request,uneven.plan,[0]).result.targets,2);
  lines[2]='--3---- --0-----|';
  assert(!preview(lines.join('\n')).plan.some(g=>g.title.includes('uneven')));
});
test('a captioned technique chart must match the examples without extra frets',()=>{
  const diagram=['Tablature Explanation:','   cx-----/','E|----||----|----|-(3-|----|----|',
    'B|----||----|----|-)2-|----|----|','G|*-repeat-*||2/5-|4p2-|-(4-|2h4-|<7>-|',
    'D|*--*||----|----|-)5-|----|----|','A|----||----|----|-(4-|----|----|',
    'E|----||----|----|-)3-|----|----|','Slur Pull Arpegiate Hammer Harmonic Barre on'].join('\n');
  const text=named('--3---')+'\n\n'+diagram;
  const offered=source=>preview(source).plan.some(g=>g.title.includes('illustrated symbol'));
  assert(offered(text));
  assert(!offered(text.replace('4p2-','4p2-5')));
  assert(!offered(text.replace('Slur','Song')));
});
