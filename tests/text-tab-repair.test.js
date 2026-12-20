// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {importTextTab} from '../js/text-tab/text-tab-import.js';
import {planRepairs,previewRepairs} from '../js/text-tab/text-tab-repair.js';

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
