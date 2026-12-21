// Run private full-document examples from disk only. Never fetch missing inputs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {importTextTab} from '../js/text-tab/text-tab-import.js';
import {planRepairs,previewRepairs} from '../js/text-tab/text-tab-repair.js';
import {arrangementChoices} from '../js/text-tab/text-tab-review.js';

const folder=process.argv[2]||join(homedir(),'Documents','ChatGPT','Guitar Trainer','Text TAB tests','layout-200');
const files=JSON.parse(readFileSync(join(folder,'manifest.json'),'utf8'));
assert.equal(files.length,200);
assert.equal(new Set(files.map(f=>f.file)).size,200);

function checked(file,hash){
  const bytes=readFileSync(join(folder,file));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,'Changed local file '+file);
  return bytes;
}
const totals={};
let losses=0;
for(const {id,title,file,sha256,midiSha256,level,targets,notes} of files){
  assert.match(file,/^(Ultimate Guitar\/\d+|ClassTab\/c\d+)\.txt$/);
  const source=file.split('/')[0];
  if(source==='ClassTab')checked(file.slice(0,-4)+'.mid',midiSha256);
  const request={title,text:checked(file,sha256).toString('utf8')};
  const r=importTextTab(request);
  const counts=totals[source]??={automatic:0,warning:0,required:0,assisted:0,remaining:0,choices:0,versions:0};
  assert(Object.hasOwn(counts,r.reviewLevel));
  counts[r.reviewLevel]++;
  if(!r.exercise){
    const groups=planRepairs(request,r);
    // Simulate approval of the proposed defaults only. Never choose an
    // ambiguous pitch or use a MIDI reference to select a better result.
    const draft=previewRepairs(request,groups,groups.map(g=>g.recommend?0:-1));
    if(draft.result?.exercise){
      counts.assisted++;
      assert.ok(draft.result.options.written);
      assert.equal(draft.result.problems.length,0);
      console.log('Assisted',id,draft.count,'lines',draft.result.targets,'targets');
    }else{
      counts.remaining++;
      // Exercise the choice controls separately. A successful first
      // option is evidence of a path through the editor, not accuracy.
      if(groups.some(g=>!g.recommend)&&previewRepairs(request,groups,groups.map(()=>0)).result?.exercise)
        counts.choices++;
      const versions=arrangementChoices(request.text.split('\n')).filter(({text})=>{
        const part={...request,text},score=importTextTab(part);
        if(score.exercise)return true;
        const edits=planRepairs(part,score);
        return previewRepairs(part,edits,edits.map(g=>g.recommend?0:-1)).result?.exercise;
      });
      if(versions.length)counts.versions++;
    }
  }
  if(r.reviewLevel!==level||r.targets!==targets||r.notes!==notes){
    console.log(id,title,level,'→',r.reviewLevel,'targets',targets,'→',r.targets,'notes',notes,'→',r.notes);
    if(level!=='required'&&!r.exercise)losses++;
  }
}
console.log('Assisted and remaining subdivide required. Assisted counts playable drafts, not verified performances.');
console.table(totals);
console.log('Choices and versions are subsets of remaining. Each file counts once per category.');
assert.equal(totals.ClassTab.automatic+totals.ClassTab.warning+totals.ClassTab.required,100);
assert.equal(losses,0,'Previously playable scores now require correction');
