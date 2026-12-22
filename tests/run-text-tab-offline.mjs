// Run private full-document examples from disk only. Never fetch missing inputs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {importTextTab} from '../js/text-tab/text-tab-import.js';
import {guideTab} from '../js/text-tab/text-tab-guide.js';
import {midiAttacks} from '../js/text-tab/midi-attacks.js';
import {planRepairs,previewRepairs} from '../js/text-tab/text-tab-repair.js';
import {arrangementChoices} from '../js/text-tab/text-tab-review.js';
import {stackedDuet} from '../js/text-tab/text-tab-parts.js';

const root=join(homedir(),'Documents','ChatGPT','Guitar Trainer','Text TAB tests');
const folders=process.argv.slice(2);
if(!folders.length){
  folders.push(join(root,'layout-200'));
  const newer=join(root,'unseen-100-1031c14');
  if(existsSync(newer))folders.push(newer);
  const guitar=join(root,'ultimate-guitar-100-d8cd449');
  if(existsSync(join(guitar,'manifest.json')))folders.push(guitar);
}
const totals={},fallback={},seen=new Set();
for(const folder of folders)run(folder);
console.log('Assisted and remaining subdivide required. These are playable drafts, not verified performances.');
console.table(totals);
console.log('Choices, versions and duets are subsets of remaining. Each file counts once per category.');
console.log('Notes Only includes the same files. Added counts complete drafts unavailable in Standard even with recommended repairs.');
console.table(fallback);
console.log('Guided and selected are additional playable drafts with simulated answers. Selected uses one version or guitar. Added excludes selections.');

// Find a possible path, never a verdict on which answer sounds right.
// Give each complete arrangement its own bounded search.
function guided(step,budget={left:48},depth=0){
  if(--budget.left<0||depth>24)return;
  if(step.kind==='ready')return step;
  for(const choice of step.options||[]){
    const success=guided(choice.next(),step.kind==='part'?undefined:budget,depth+1);
    if(success)return success;
    if(!budget.left)break;
  }
}

function checkNotesOnly(source,request,standard,id){
  const counts=fallback[source]??={direct:0,assisted:0,guided:0,selected:0,remaining:0,added:0};
  let selected=false;
  const input={...request,notesOnly:true};
  let result=importTextTab(input);
  if(result.exercise)counts.direct++;
  else{
    const plans=planRepairs(input,result);
    const draft=previewRepairs(input,plans,plans.map(g=>g.recommend?0:-1));
    if(draft.result?.exercise){
      counts.assisted++;
      result=draft.result;
    }else{
      const start=guideTab(input),path=guided(start);
      if(path){
        assert.ok(!path.request.ignored?.length&&!path.request.range);
        selected=start.kind==='part';
        counts[selected?'selected':'guided']++;
        result=path.result;
      }else counts.remaining++;
    }
  }
  if(standard){
    assert.deepEqual(result.exercise?.bars.flat(),standard.bars.flat(),'Notes Only changed Standard attacks for '+id);
  }else if(result.exercise&&!selected)counts.added++;
  if(result.exercise){
    assert.ok(result.options.written&&!result.problems.length);
    assert.ok(result.exercise.bars.every(bar=>bar.length<=8));
    const {practiceMidi,positions}=result.options.written;
    const expected=result.exercise.bars.flat().map(chord=>[...new Set(chord.map(n=>n.midi))]);
    assert.deepEqual(midiAttacks(practiceMidi).entries.map(([,keys])=>keys),expected,'Practice MIDI attacks for '+id);
    assert.equal(positions.measureCount,result.exercise.bars.length,'PDF measure count for '+id);
    assert.equal(result.adjustments.filter(a=>a.warning&&a.reason.startsWith('Notes Only')).length,result.simplifiedGroups||0);
  }
}

function run(folder){
  const files=JSON.parse(readFileSync(join(folder,'manifest.json'),'utf8'));
  const newClassical=files.some(f=>/^n\d+$/.test(f.id));
  const newGuitar=files.every(f=>f.file==='Ultimate Guitar/'+f.id+'.txt');
  assert.equal(files.length,newClassical||newGuitar?100:200);
  assert.equal(new Set(files.map(f=>f.file)).size,files.length);

  function checked(file,hash){
    const bytes=readFileSync(join(folder,file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,'Changed local file '+file);
    return bytes;
  }
  let losses=0;
  for(const {id,title,file,sha256,midiSha256,level,targets,notes} of files){
    assert.match(file,/^(Ultimate Guitar\/\d+|ClassTab\/[cn]\d+)\.txt$/);
    assert.equal(seen.has(file),false);
    seen.add(file);
    const source=newGuitar?'Ultimate Guitar new':newClassical?'ClassTab new':file.split('/')[0];
    if(source.startsWith('ClassTab'))checked(file.slice(0,-4)+'.mid',midiSha256);
    const request={title,text:checked(file,sha256).toString('utf8')};
    const r=importTextTab(request);
    let standard=r.exercise;
    let reviewedAppendix=false;
    const counts=totals[source]??={automatic:0,warning:0,required:0,assisted:0,remaining:0,choices:0,versions:0,duets:0};
    assert(Object.hasOwn(counts,r.reviewLevel));
    counts[r.reviewLevel]++;
    if(!r.exercise){
      const groups=planRepairs(request,r);
      // Simulate approval of the proposed defaults only. Never choose an
      // ambiguous pitch or use a MIDI reference to select a better result.
      const draft=previewRepairs(request,groups,groups.map(g=>g.recommend?0:-1));
      if(draft.result?.exercise){
        standard=draft.result.exercise;
        counts.assisted++;
        assert.ok(draft.result.options.written);
        assert.equal(draft.result.problems.length,0);
        if(r.problems.every(p=>p.study)){
          const heading=r.lines.findIndex(s=>/^Notes(?: and Legend)?\s*$/i.test(s));
          const original=importTextTab({...request,range:{start:0,end:heading}});
          assert.ok(heading>0&&original.exercise);
          assert.deepEqual(draft.result.exercise.bars,original.exercise.bars);
          reviewedAppendix=true;
        }
        console.log('Assisted',id,draft.count,'lines',draft.result.targets,'targets');
      }else{
        counts.remaining++;
        // Exercise the choice controls separately. A successful first
        // option is evidence of a path through the editor, not accuracy.
        if(groups.some(g=>!g.recommend)&&previewRepairs(request,groups,groups.map(()=>0)).result?.exercise)
          counts.choices++;
        const lines=request.text.split('\n'),duet=stackedDuet(lines);
        const versions=(duet?.choices||arrangementChoices(lines)).filter(({text})=>{
          const part={...request,text},score=importTextTab(part);
          if(score.exercise)return true;
          const edits=planRepairs(part,score);
          return previewRepairs(part,edits,edits.map(g=>g.recommend?0:-1)).result?.exercise;
        });
        if(duet){
          if(versions.length&&versions.length===duet.choices.length)counts.duets++;
        }else if(versions.length)counts.versions++;
      }
    }
    checkNotesOnly(source,request,standard,id);
    if(level&&(r.reviewLevel!==level||r.targets!==targets||r.notes!==notes)){
      console.log(id,title,level,'→',r.reviewLevel,'targets',targets,'→',r.targets,'notes',notes,'→',r.notes);
      if(level!=='required'&&!r.exercise&&!reviewedAppendix)losses++;
    }
  }
  assert.equal(files.filter(f=>f.file.startsWith('ClassTab/')).length,newGuitar?0:100);
  assert.equal(losses,0,'Previously playable scores now require correction');
}
