// Run private full-document examples from disk only. Never fetch missing inputs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {importTextTab} from '../js/text-tab/text-tab-import.js';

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
  const r=importTextTab({title,text:checked(file,sha256).toString('utf8')});
  const counts=totals[source]??={automatic:0,warning:0,required:0};
  assert(Object.hasOwn(counts,r.reviewLevel));
  counts[r.reviewLevel]++;
  if(r.reviewLevel!==level||r.targets!==targets||r.notes!==notes){
    console.log(id,title,level,'→',r.reviewLevel,'targets',targets,'→',r.targets,'notes',notes,'→',r.notes);
    if(level!=='required'&&!r.exercise)losses++;
  }
}
console.table(totals);
assert.equal(totals.ClassTab.automatic+totals.ClassTab.warning+totals.ClassTab.required,100);
assert.equal(losses,0,'Previously playable scores now require correction');
