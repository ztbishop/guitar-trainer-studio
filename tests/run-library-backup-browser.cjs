// Actual backup/download/import controls in isolated browser profiles only.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
(async()=>{
 const server=createAppServer();let browser;
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try {
  browser=await chromium.launch({headless:true,channel:'chrome'});
  const source=await browser.newPage(),target=await browser.newPage();
  const url=`http://127.0.0.1:${server.address().port}`;
  await source.goto(url);await target.goto(url);
  await source.evaluate(async()=>{
   const {LibraryStore}=await import('./js/library-store.js');const store=new LibraryStore();
   const a=await store.createFolder('Lessons'),b=await store.createFolder('Jazz');await store.createFolder('Empty folder');
   for(const [i,folderId] of [a.id,b.id,null].entries()) {
    const {score}=await store.save({title:'Renamed score '+i,fileName:'original-'+i+'.gp',bytes:new Uint8Array([1,2,255,i]),folderId});
    localStorage.setItem('gts.scoreLoop.v1.'+score.hash,JSON.stringify({enabled:true,startIndex:i,endIndex:3,steps:4}));
    if(!i)localStorage.setItem('gts.practiceHistory.v1',JSON.stringify([{
      title:'Private study',track:'Guitar',at:100,mode:'wait',loop:'1–4',correct:9,wrong:1,missed:0,accuracy:90,speed:100,
      scoreHash:score.hash,trackId:'0',steps:4,suggestions:[{startIndex:0,endIndex:2}]
    }]));
    for(const [j,source] of [
     {kind:'local',label:'Local take',fileName:'take.mp4',size:12345,lastModified:123456},
     {kind:'youtube',label:'Online take',videoId:'abcdefghijk'}
    ].entries())await store.saveProfile({id:`profile-${i}-${j}`,scoreHash:score.hash,scoreName:score.title,name:'Take '+j,source,durationMs:12000,layout:'left',points:[
     {barIndex:0,barOccurence:0,barPosition:0,millisecondOffset:350},
     {barIndex:1,barOccurence:1,barPosition:0.5,millisecondOffset:4321.25},
     {barIndex:3,barOccurence:0,barPosition:1,millisecondOffset:12000}
    ]});
   }
  });
  await source.reload();await source.locator('#btn-scores').click();
  await source.getByRole('button',{name:'Library backup & restore',exact:true}).click();
  const downloaded=source.waitForEvent('download');await source.locator('#library-backup').click();
  const buffer=await fs.readFile(await (await downloaded).path());
  const backup=JSON.parse(buffer);assert.equal(backup.folders.length,3);assert.equal(backup.scores.length,3);assert.equal(backup.mediaProfiles.length,6);
  assert.equal(backup.practice.loops.length,3);
  assert.equal(backup.practice.history[0].suggestions[0].endIndex,2);
  const canonical=data=>({
   folders:data.folders.map(f=>f.name).sort(),
   scores:data.scores.map(s=>({title:s.title,fileName:s.fileName,data:s.data,folder:data.folders.find(f=>f.id===s.folderId)?.name||null})).sort((a,b)=>a.fileName.localeCompare(b.fileName)),
   profiles:data.mediaProfiles.map(({id,...p})=>p).sort((a,b)=>(a.scoreHash+a.name).localeCompare(b.scoreHash+b.name))
  });
  // Row downloads retain original names/bytes; folder exports share the library format.
  await source.getByRole('button',{name:'Actions for Renamed score 0',exact:true}).click();
  const originalDownload=source.waitForEvent('download');
  await source.getByRole('dialog').getByRole('button',{name:'Download original file',exact:true}).click();
  const original=await originalDownload;
  assert.equal(original.suggestedFilename(),'original-0.gp');
  assert.deepEqual(await fs.readFile(await original.path()),Buffer.from([1,2,255,0]));
  const exportFolder=async name=>{
   await source.getByRole('button',{name:'Actions for folder '+name,exact:true}).click();
   const pending=source.waitForEvent('download');
   await source.getByRole('dialog').getByRole('button',{name:'Export folder',exact:true}).click();
   return fs.readFile(await (await pending).path());
  };
  const folderBuffer=await exportFolder('Lessons'),folderBackup=JSON.parse(folderBuffer);
  const folderId=backup.folders.find(f=>f.name==='Lessons').id;
  const expectedFolder={...backup,folders:backup.folders.filter(f=>f.id===folderId),scores:backup.scores.filter(s=>s.folderId===folderId)};
  expectedFolder.mediaProfiles=backup.mediaProfiles.filter(p=>expectedFolder.scores.some(s=>s.hash===p.scoreHash));
  assert.deepEqual(canonical(folderBackup),canonical(expectedFolder));
  assert.equal(folderBackup.practice.loops.length,1);
  assert.equal(folderBackup.practice.loops[0].hash,folderBackup.scores[0].hash);
  assert(!('history' in folderBackup.practice));
  assert(!folderBuffer.includes('Private study'));
  const empty=JSON.parse(await exportFolder('Empty folder'));
  assert.equal(empty.folders.length,1);assert.equal(empty.scores.length,0);assert.equal(empty.mediaProfiles.length,0);
  const exportJSON=async button=>{
   const [file]=await Promise.all([source.waitForEvent('download'),button.click()]);
   const data=JSON.parse(await fs.readFile(await file.path()));
   assert(!('history' in data.practice));
   assert.equal(data.practice.loops.length,data.scores.length);
   assert.equal(data.mediaProfiles.length,2*data.scores.length);
   const check=await browser.newPage();await check.goto(url);
   const restored=await check.evaluate(async data=>{
    const store=new (await import('./js/library-store.js')).LibraryStore();
    await store.merge(data);return store.backup();
   },data);
   assert.deepEqual(canonical(restored),canonical(data));await check.close();
   return data;
  };
  await source.getByRole('button',{name:'Actions for Renamed score 0',exact:true}).click();
  const single=await exportJSON(source.getByRole('button',{name:'Download Trainer File'}));
  assert.deepEqual(canonical(single),canonical(expectedFolder));
  for(const kind of ['scores','folders']){
   if(kind==='folders')await source.setViewportSize({width:390,height:840});
   const manage=source.getByRole('button',{name:'Manage '+kind,exact:true});
   await manage.click();
   const button=source.locator('#library-'+kind+'-bulk').getByText('Export',{exact:true});
   assert(await button.isDisabled());
   const labels=kind==='scores'?['Renamed score 0','Renamed score 2']:['Lessons','Empty folder'];
   for(const label of labels)await source.locator('.library-selection-row').filter({hasText:label}).click();
   const data=await exportJSON(button);
   assert.deepEqual(data.folders.map(f=>f.name).sort(),kind==='scores'?['Lessons']:['Empty folder','Lessons']);
   assert.deepEqual(data.scores.map(s=>s.title).sort(),kind==='scores'?labels:['Renamed score 0']);
   await source.locator('#library-'+kind+'-bulk').getByRole('button',{name:'Cancel'}).click();
   assert(await manage.isVisible());
  }
  await source.setViewportSize({width:1280,height:800});
  // A partial restore excludes history and unrelated sync settings.
  const partial=await browser.newPage();await partial.goto(url);await partial.locator('#btn-scores').click();
  await partial.getByRole('button',{name:'Manage folders'}).click();
  const emptyTools=partial.locator('#library-folders-bulk');
  for(const name of ['Select All','Export','Delete'])assert(await emptyTools.getByText(name,{exact:true}).isDisabled());
  await emptyTools.getByText('Cancel',{exact:true}).click();
  await partial.locator('#library-backup-input').setInputFiles({name:'all.json',mimeType:'application/json',buffer});
  const preview=partial.locator('dialog.trainer-import');
  await preview.locator('[data-import]:enabled').waitFor();
  assert(await preview.getByLabel(/Personal history/).isChecked());
  await preview.getByLabel('Choose songs and folders').check();
  await preview.getByText('Deselect all',{exact:true}).click();
  await preview.getByLabel('Renamed score 0',{exact:true}).check();
  assert(!await preview.getByLabel(/Personal history/).isChecked());
  await preview.getByText('Advanced options').click();
  await preview.getByLabel('Saved loops').uncheck();
  await preview.locator('[data-import]').click();
  await partial.waitForFunction(()=>document.querySelector('#library-status').textContent.startsWith('Library merged:'));
  const restored=await partial.evaluate(async()=>new (await import('./js/library-store.js')).LibraryStore().backup());
  assert.deepEqual(canonical(restored),canonical(expectedFolder));
  assert.equal(restored.practice.loops.length,0);assert.equal(restored.practice.history.length,0);
  await partial.close();
  const folderTarget=await browser.newPage();await folderTarget.goto(url);await folderTarget.locator('#btn-scores').click();
  await folderTarget.locator('#library-backup-input').setInputFiles({name:'folder.json',mimeType:'application/json',buffer:folderBuffer});
   await folderTarget.locator('dialog.trainer-import [data-import]').click();
  await folderTarget.waitForFunction(()=>document.querySelector('#library-status').textContent.startsWith('Library merged:'));
  const restoredFolder=await folderTarget.evaluate(async()=>new (await import('./js/library-store.js')).LibraryStore().backup());
  assert.deepEqual(canonical(restoredFolder),canonical(expectedFolder));await folderTarget.close();
  console.log('PASS: original row download is byte-exact; folder JSON includes only member scores/related profiles, supports empty folders and restores through Import Library.');
  await target.locator('#btn-scores').click();
  const restore=async()=>{
   await target.evaluate(()=>document.querySelector('#library-status').textContent='');
   await target.locator('#library-backup-input').setInputFiles({name:'backup.json',mimeType:'application/json',buffer});
   await target.locator('dialog.trainer-import [data-import]').click();
   await target.waitForFunction(()=>document.querySelector('#library-status').textContent.startsWith('Library merged:'));
  };
  const snapshot=()=>target.evaluate(async()=>new (await import('./js/library-store.js')).LibraryStore().backup());
  // Force a write abort after scheduling the merge. Neither store should change.
  assert(await target.evaluate(async data=>{
    const {LibraryStore}=await import('./js/library-store.js');
    const store=new LibraryStore(),transaction=store.transaction.bind(store);
    store.transaction=(names,mode,run)=>transaction(names,mode,(stores,done)=>run(stores,result=>{
      done(result);stores.scores.transaction.abort();
    }));
    try {await store.merge(data);return false;}catch {
      return !(await new LibraryStore().list()).scores.length && !localStorage.getItem('gts.practiceHistory.v1') &&
        !localStorage.getItem('gts.scoreLoop.v1.'+data.practice.loops[0].hash);
    }
  },backup));
  await restore();assert.deepEqual(canonical(await snapshot()),canonical(backup));
  await target.reload();assert.deepEqual(canonical(await snapshot()),canonical(backup));
  // IndexedDB assigns new row IDs, so compare loop ownership by fingerprint.
  const practiceByHash=({practice})=>({...practice,loops:[...practice.loops].sort((a,b)=>a.hash.localeCompare(b.hash))});
  assert.deepEqual(practiceByHash(await snapshot()),practiceByHash(backup));
  await target.evaluate(hash=>localStorage.setItem('gts.scoreLoop.v1.'+hash,
    JSON.stringify({enabled:false,startIndex:2,endIndex:3,steps:4})),backup.practice.loops[0].hash);
  // A merge keeps newer metadata, and preserves distinct sync-point versions.
  await target.evaluate(async()=>{
   const store=new (await import('./js/library-store.js')).LibraryStore();const data=await store.backup();
   await store.updateScore(data.scores[0].id,{title:'Newer local name',folderId:null});
   const profile=data.mediaProfiles[0];profile.points[1].millisecondOffset+=100;await store.saveProfile(profile);
  });
  await target.locator('#btn-scores').click();await restore();
  let merged=await snapshot();assert.equal(merged.scores.length,3);assert(merged.scores.some(s=>s.title==='Newer local name' && !s.folderId));
  assert.equal(merged.mediaProfiles.length,7);
  await target.locator('#library-backup-input').setInputFiles([]);await restore();
  assert.deepEqual(canonical(await snapshot()),canonical(merged));
  assert.equal(merged.practice.loops.find(item=>item.hash===backup.practice.loops[0].hash).loop.enabled,false);
  assert.equal((await snapshot()).practice.history.length,1);
  const legacy={...backup};delete legacy.practice;
  await target.evaluate(async data=>new (await import('./js/library-store.js')).LibraryStore().merge(data),legacy);
  assert.deepEqual(practiceByHash(await snapshot()),practiceByHash(merged));
  const limited=await browser.newPage();
  await limited.goto(url);
  await limited.locator('#btn-scores').click();
  await limited.evaluate(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value) {
      if(key.startsWith('gts.scoreLoop.') || key==='gts.practiceHistory.v1')throw new DOMException('Full','QuotaExceededError');
      return write.call(this,key,value);
    };
  });
  await limited.locator('#library-backup-input').setInputFiles({name:'backup.json',mimeType:'application/json',buffer});
   await limited.locator('dialog.trainer-import [data-import]').click();
  await limited.waitForFunction(()=>document.querySelector('#library-status').textContent.includes('could not be restored'));
  assert.equal(await limited.evaluate(async()=> (await new (await import('./js/library-store.js')).LibraryStore().list()).scores.length),3);
  await limited.close();
  console.log('PASS practice loops, private history, deduplicated merge, local conflicts and restricted storage');
  // Standalone transfer remains available, but starts collapsed beside management.
  await source.keyboard.press('Escape');
  await source.evaluate(()=>document.querySelector('[data-launch-panel="media-popup"]').click());
  const transfer=source.locator('#media-profile-transfer');
  assert(!await transfer.isVisible());
  await source.locator('#media-profiles > summary').click();
  assert.equal(await transfer.getAttribute('open'),null);
  assert.equal(await source.locator('#media-export-profile').isVisible(),false);
  assert(await transfer.textContent().then(text=>text.includes('Backup Library already includes')));
  await transfer.locator('summary').click();
  const profilesDownload=source.waitForEvent('download');await source.locator('#media-export-profile').click();
  const profilesBuffer=await fs.readFile(await (await profilesDownload).path());
  assert.equal(JSON.parse(profilesBuffer).profiles.length,6);
  await target.keyboard.press('Escape');
  await target.evaluate(()=>document.querySelector('[data-launch-panel="media-popup"]').click());
  await target.locator('#media-profiles > summary').click();
  await target.locator('#media-profile-transfer summary').click();
  const chooser=target.waitForEvent('filechooser');await target.locator('#media-import-profile').click();
  await (await chooser).setFiles({name:'profiles.json',mimeType:'application/json',buffer:profilesBuffer});
  await target.waitForFunction(()=>document.querySelector('#media-status').textContent.startsWith('Imported 0 new sync profiles'));
  assert.deepEqual(canonical(await snapshot()),canonical(merged));
  console.log('PASS: profile transfer starts collapsed; expanding enables export/import with unchanged duplicate handling.');
  console.log('PASS: real backup download/import restores empty folders, renamed titles, memberships, unfiled scores, exact bytes and six complete sync profiles; reload, duplicate merge, newer metadata and distinct sync edits preserved.');
 } finally {await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
