// Synthetic scores only, with a disposable browser profile and a loopback server.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const assert=require('node:assert/strict');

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
      window.scoreReads={getAll:0,openCursor:0,get:0};
      for(const method of Object.keys(window.scoreReads)){
        const read=IDBObjectStore.prototype[method];
        IDBObjectStore.prototype[method]=function(...args){
          if(this.name==='scores')window.scoreReads[method]++;
          return read.apply(this,args);
        };
      }
    });
    await page.goto(base);
    await page.locator('#fretboard-content svg').waitFor();
    const counts=()=>page.evaluate(()=>window.scoreReads);
    assert.deepEqual(await counts(),{getAll:0,openCursor:0,get:0},'startup avoids reading score bodies');
    const start=Date.now();
    await page.locator('#btn-scores').press('Enter');
    await page.waitForFunction(()=>document.querySelectorAll('.library-score-open').length===66);
    console.log('Time from keyboard opening to 66 rows, including 16 MiB of synthetic scores:',Date.now()-start,'ms');
    assert.deepEqual(await counts(),{getAll:0,openCursor:1,get:0});
    await page.locator('#library-search').fill('first-notes');
    await page.locator('.library-score-open').press('Enter');
    await page.locator('.library-loaded-badge').waitFor({state:'attached'});
    await page.waitForFunction(async()=>(await import('/js/app-state.js')).AppState.playerReady);
    if(!await page.locator('#scores-panel').isVisible())await page.locator('#btn-scores').press('Enter');
    await page.locator('#library-search').fill('');
    const reads=await counts();
    assert.equal(reads.getAll,0);
    assert.equal(reads.openCursor,1,'loading a score must not reread the catalog');
    assert.equal(reads.get,1,'a score without attachments needs only one read');
    await page.getByRole('button',{name:'Library tools',exact:true}).click();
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
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
