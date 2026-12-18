// Synthetic scores only, with a disposable browser profile and a loopback server.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const assert=require('node:assert/strict');

// Simulate an old, still-open trainer that does not handle versionchange.
async function checkUpgrade(browser,base){
  const context=await browser.newContext();
  try {
    const legacy=await context.newPage();
    await legacy.goto(base+'/README.md');
    await legacy.evaluate(async()=>{
      const {fingerprint}=await import('/js/library-store.js');
      const first=new Uint8Array([0,255,1]),second=new Uint8Array([0,255,2]);
      const print=new Uint8Array([0,255,3]);
      const hashes=await Promise.all([first,second,print].map(fingerprint));
      await new Promise((resolve,reject)=>{
        const request=indexedDB.open('guitarTrainerLibrary',5);
        request.onupgradeneeded=()=>{
          const create=name=>request.result.createObjectStore(name,{keyPath:'id'});
          const scores=create('scores');
          scores.createIndex('pdfHash','pdf.hash');
          scores.createIndex('scoreHash','hash');
          create('folders').put({id:'lessons',name:'Lessons'});
          create('mediaProfiles');
          create('pdfs').put({id:hashes[2],blob:new Blob([print])});
          create('recordingFiles').put({id:'a',file:new File(['audio'],'one.wav')});
          scores.put({id:'a',title:'Same title',fileName:'lesson.gp',hash:hashes[0],folderId:'lessons',bytes:first,
            pdf:{hash:hashes[2],fileName:'lesson.pdf',boxes:{}},
            recording:{kind:'local',label:'one.wav',fileName:'one.wav',size:5,lastModified:12345}});
          scores.put({id:'b',title:'Same title',fileName:'lesson.gp',hash:hashes[1],folderId:null,bytes:second});
        };
        request.onsuccess=()=>{window.oldLibrary=request.result;resolve();};
        request.onerror=()=>reject(request.error);
      });
    });
    const page=await context.newPage();
    await page.goto(base);
    // The stock reader is verified asynchronously after navigation. Wait
    // for Trainer to wire the menus before sending the upgrade keystroke.
    await page.locator('#fretboard-content svg').waitFor({state:'attached'});
    await page.locator('#btn-scores').press('Enter');
    await page.locator('#library-status').filter({hasText:'Close other Guitar Trainer tabs'}).waitFor();
    await page.keyboard.press('Escape');
    await legacy.close();
    // Wait behind the original blocked request, without asking for a new upgrade.
    const version=await page.evaluate(()=>new Promise((resolve,reject)=>{
      const request=indexedDB.open('guitarTrainerLibrary');
      request.onsuccess=()=>{resolve(request.result.version);request.result.close();};
      request.onerror=()=>reject(request.error);
    }));
    assert.equal(version,6);
    await page.locator('#btn-scores').press('Enter');
    await page.waitForFunction(()=>document.querySelectorAll('.library-score-open').length===2);
    assert.equal(await page.locator('#library-status').textContent(),'');
    await page.getByRole('button',{name:'Lessons',exact:true}).click();
    assert.equal(await page.locator('.library-score-open').count(),1);
    await page.getByRole('button',{name:'Unfiled',exact:true}).click();
    assert.equal(await page.locator('.library-score-open').count(),1);
    await page.evaluate(async()=>{
      const {LibraryStore,validateBackup}=await import('/js/library-store.js');
      const store=new LibraryStore();
      async function compare(step){
        const {scores}=await store.listCatalog();
        const expected=(await store.list()).scores.map(({id,title,fileName,folderId,hash})=>({id,title,fileName,folderId,hash}));
        const rows=items=>items.map(r=>[r.id,r.title,r.fileName,r.hash,r.folderId]).sort();
        if(JSON.stringify(rows(scores))!==JSON.stringify(rows(expected)))throw Error('Catalog mismatch after '+step);
      }
      await compare('v5 upgrade');
      const attachments=await store.attachments('a');
      if(await attachments.file.text()!=='audio' || new Uint8Array(await attachments.pdf.blob.arrayBuffer())[2]!==3)
        throw Error('Migration lost a PDF or a recording.');
      const backup=await store.backup();
      if(backup.version!==4 || (await validateBackup(backup)).scores[0].bytes.join()!=='0,255,1')
        throw Error('Portable backup changed during migration.');
      await store.updateScore('b',{title:'Renamed',folderId:'lessons'});
      await compare('rename');
      await store.moveScores(['a','b'],null);
      await compare('move to Unfiled');
      await store.moveScores(['a','b'],'lessons');
      await compare('move to folder');
      await store.deleteFolders(['lessons']);
      await compare('remove folder and keep contents');
      const original=await store.getScore('a');
      let aborted=false;
      try {
        await store.transaction(['scores'],'readwrite',({scores})=>{
          scores.put({...original,title:'Discarded edit'}).onsuccess=()=>scores.transaction.abort();
        });
      } catch {aborted=true;}
      if(!aborted || (await store.getScore('a')).title!==original.title)throw Error('Expected rollback.');
      await compare('transaction rollback');
      await store.deleteScores(['a','b']);
      await compare('bulk delete');
      await store.merge(backup);
      await store.merge(backup);
      await compare('restore and duplicate merge');
      const folder=(await store.listCatalog()).folders[0];
      await store.deleteFolderAndScores(folder.id);
      await compare('delete folder and contents');
      if((await store.listCatalog()).scores.length!==1)throw Error('Unfiled score should remain.');
    });
    console.log('PASS: blocked v5 upgrade and retry, attachments, rollback, rename, move, delete, restore and merge.');
  } finally {await context.close();}
}

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({headless:true,channel:'chrome'});
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const base='http://127.0.0.1:'+server.address().port;
    await page.goto(base+'/README.md');
    await page.evaluate(async()=>{
      const {LibraryStore}=await import('/js/library-store.js');
      const store=new LibraryStore();
      await store.createFolder('Studies');
      const bytes=new Uint8Array(256*1024);
      for(let i=0;i<64;i++){
        bytes[0]=i;
        await store.save({fileName:'fixture-'+i+'.gp',title:'Fixture '+i,bytes});
      }
      const demo=await fetch('/assets/demos/first-notes.gp');
      await store.save({fileName:'first-notes.gp',title:'First notes',bytes:new Uint8Array(await demo.arrayBuffer())});
      const pdf=new File(['example'],'exercise.pdf');
      const pair={boxes:{1:{page:1,x:.1,y:.1,w:.8,h:.2}},anchors:[{time:1,measure:1}],estimates:{},mediaHash:'a'.repeat(64),mediaName:'one.wav'};
      const id=await store.savePdfRecording(pdf,null,pair);
      const other={...pair,mediaHash:'b'.repeat(64),mediaName:'two.wav'};
      const cancelled=await store.savePdfRecording(pdf,null,other,()=>false);
      if(cancelled!==null || (await store.getScore(id)).pdfRecording.mediaName!=='one.wav')throw Error('Cancelled replacement lost the original recording.');
      const changed=await store.savePdfRecording(pdf,null,other,name=>name==='one.wav');
      const row=await store.getScore(id);
      if(changed!==id || row.pdfRecording.mediaName!=='two.wav')throw Error('Confirmed replacement did not update the original entry.');
      localStorage.setItem('gts.pdf.recording.taps.v1.'+row.hash+'.'+other.mediaHash,JSON.stringify([{time:2,measure:1}]));
      const catalog=await store.listCatalog();
      if(catalog.scores.some(row=>Object.keys(row).some(k=>!['id','hash','title','fileName','folderId'].includes(k))))throw Error('Catalog retained score content.');
    });
    await page.addInitScript(()=>{
      window.scoreReads={getAll:0,openCursor:0,get:0,openKeyCursor:0};
      for(const proto of [IDBObjectStore.prototype,IDBIndex.prototype])for(const method of Object.keys(window.scoreReads)){
        const read=proto[method];
        proto[method]=function(...args){
          if((this.objectStore ?? this).name==='scores')window.scoreReads[method]++;
          return read.apply(this,args);
        };
      }
    });
    await page.goto(base);
    await page.locator('#fretboard-content svg').waitFor();
    const counts=()=>page.evaluate(()=>window.scoreReads);
    assert.deepEqual(await counts(),{getAll:0,openCursor:0,get:0,openKeyCursor:0},'startup avoids reading score bodies');
    const start=Date.now();
    await page.locator('#btn-scores').press('Enter');
    await page.waitForFunction(()=>document.querySelectorAll('.library-score-open').length===66);
    console.log('Time from keyboard opening to 66 rows, including 16 MiB of synthetic scores:',Date.now()-start,'ms');
    assert.deepEqual(await counts(),{getAll:0,openCursor:0,get:0,openKeyCursor:2},'catalog reads index keys only');
    await page.locator('#library-search').fill('first-notes');
    await page.locator('.library-score-open').press('Enter');
    await page.locator('.library-loaded-badge').waitFor({state:'attached'});
    await page.waitForFunction(async()=>(await import('/js/app-state.js')).AppState.playerReady);
    if(!await page.locator('#scores-panel').isVisible())await page.locator('#btn-scores').press('Enter');
    await page.locator('#library-search').fill('');
    const manage=kind=>page.getByRole('button',{name:'Manage '+kind,exact:true});
    await manage('scores').click();
    assert.equal(await page.locator('.library-selection-row .library-loaded-badge').innerText(),'Active');
    await page.locator('#library-scores-bulk').getByText('Select All',{exact:true}).click();
    await manage('folders').click();
    assert(await page.locator('#library-scores-bulk').isHidden());
    const singleRow=()=>page.locator('#library-folders-bulk button').evaluateAll(buttons=>buttons.length===4 && buttons.every(b=>
            b.offsetWidth>0 && b.scrollWidth<=b.clientWidth+1 &&
            b.offsetTop===buttons[0].offsetTop));
    assert(await singleRow());
    await page.locator('#library-folders-bulk').getByText('Select All',{exact:true}).click();
    assert(await singleRow());
    await page.keyboard.press('Escape');
    await page.locator('#btn-scores').press('Enter');
    await manage('folders').waitFor();
    assert.equal(await page.locator('.library-selection-row').count(),0);
    assert.equal(await page.locator('.library-loaded-badge').innerText(),'Active');
    const reads=await counts();
    assert.equal(reads.getAll,0);
    assert.equal(reads.openCursor,0);
    assert.equal(reads.openKeyCursor,2,'loading a score must not reread the catalog');
    assert.equal(reads.get,1,'a score without attachments needs only one read');
    await page.getByRole('button',{name:'Library backup & restore',exact:true}).click();
    await page.locator('#library-backup').click();
    const dialog=page.getByRole('dialog').filter({hasText:'Export saved copy'});
    await dialog.waitFor();
    assert.match(await dialog.textContent(),/exercise/);
    await dialog.getByRole('button',{name:'Cancel'}).click();
    await page.evaluate(async()=>{
      const {LibraryStore}=await import('/js/library-store.js');
      const store=new LibraryStore();
      const row=(await store.listCatalog()).scores.find(row=>row.fileName.endsWith('.pdf'));
      const pair=(await store.getScore(row.id)).pdfRecording;
      if(pair.anchors[0].time!==1)throw Error('Export must not replace saved timing.');
      const key='gts.pdf.recording.taps.v1.'+row.hash+'.'+pair.mediaHash;
      if(JSON.parse(localStorage.getItem(key))[0].time!==2)throw Error('Export must not overwrite working taps.');
    });
    assert.deepEqual(errors,[]);
    console.log('PASS: deferred catalog, keyboard open and search, loaded badge, recording replacement and stale PDF backup warning.');
    await checkUpgrade(browser,base);
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
