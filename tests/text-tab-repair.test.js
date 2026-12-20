// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {importTextTab} from '../js/text-tab/text-tab-import.js';
import {planRepairs,previewRepairs} from '../js/text-tab/text-tab-repair.js';
import {repeatNotice} from '../js/text-tab/text-tab-editor.js';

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
  assert.equal(d.text,named('--4---'));
  assert.equal(d.result.notes,1);
  assert.match(d.plan[0].hint,/once/);
  assert.equal(preview(box('two-5')).count,0);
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
  assert.equal(d.result.exercise.tuning,'E A D F# B E');
  assert.deepEqual(d.result.exercise.bars.flat(2).map(n=>n.midi).sort(),[54,64]);
  assert.equal(preview(text.replace('F#','C#')).count,0);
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
test('five-note guides need a matching key and named strings',()=>{
  const text='12 |--5--|\n'+named('---0---')+'\n|-5-| - 5 notes played in the time of 4 notes';
  assert.equal(preview(text).result.notes,1);
  assert.equal(preview(text.replace('5 notes','6 notes')).count,0);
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
  assert.equal(d.result.targets,1);
  assert.equal(d.count,6);
  assert.equal(d.text.replaceAll('Repeat guide   ',''),source);
  for(const t of [source.replace('repeat the section',''),source.replace('*--','*2-')]){
    assert(!preview(t).plan.some(g=>g.title.includes('diagram')));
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
  assert.equal(harmonic.result.exercise.bars[0][0][0].fret,19);
  assert.match(harmonic.text,/natural \(open\)/);
  assert.equal(preview(named('-<7>---')+'\n<7> - artificial harmonic').count,0);
});
