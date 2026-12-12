// Exercise welcome-screen shortcuts in a disposable library with bundled exercises.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const assert=require('node:assert/strict');

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const base='http://127.0.0.1:'+server.address().port;
    await page.goto(base+'/README.md');
    await page.setContent('<h1>Practice</h1>');
    const pdf=await page.pdf();
    const {thirdId}=await page.evaluate(async data=>{
      const {LibraryStore,fingerprint}=await import('/js/library-store.js');
      const store=new LibraryStore(),folder=await store.createFolder('Lessons');
      const bytes=async file=>new Uint8Array(await (await fetch('/assets/demos/'+file)).arrayBuffer());
      const print=new File([Uint8Array.from(data)],'print.pdf',{type:'application/pdf'});
      await store.save({fileName:'easy-chords.gp',title:'Second',folderId:folder.id,bytes:await bytes('easy-chords.gp')},
        {pdf:{file:print,hash:await fingerprint(await print.arrayBuffer()),boxes:{1:{page:1,x:.1,y:.1,w:.8,h:.2}}}});
      const {score}=await store.save({fileName:'gentle-picking.gp',title:'Third',bytes:await bytes('gentle-picking.gp')});
      await store.save({fileName:'bad.mid',title:'Broken',bytes:new Uint8Array([1,2,3])});
      await store.savePdfRecording(print,null,{mediaHash:'b'.repeat(64),mediaName:'exercise.wav',boxes:{1:{page:1,x:.1,y:.1,w:.8,h:.2}},anchors:[]});
      return {thirdId:score.id};
    },[...pdf]);
    await page.addInitScript(()=>{
      window.reads=[];
      for(const proto of [IDBObjectStore.prototype,IDBIndex.prototype])for(const key of ['get','getAll','openCursor','openKeyCursor']){
        const original=proto[key];
        proto[key]=function(...args){
          if((this.objectStore ?? this).name==='scores')window.reads.push(key);
          return original.apply(this,args);
        };
      }
    });
    const recent=page.locator('#start-recent-list button');
    const history=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gts.recentLibraryScores.v1')) ?? []);
    const titles=async()=>(await history()).map(item=>item.title);
    const menu=async()=>{if(!await page.locator('#scores-panel').isVisible())await page.locator('#btn-scores').click();};
    const open=async title=>{
      await menu();
      await page.locator('.library-score-open').filter({hasText:title}).click();
    };
    const ready=title=>page.waitForFunction(async title=>{
      const {AppState}=await import('/js/app-state.js');
      return AppState.playerReady && AppState.score?.title===title && !document.getElementById('library-save').disabled;
    },title);
    await page.goto(base);
    await page.waitForSelector('#fretboard-content svg');
    assert.equal(await recent.count(),0);
    const original=await (await page.request.get(base+'/assets/demos/first-notes.gp')).body();
    await page.locator('#score-file-input').setInputFiles({name:'private-unsaved.gp',mimeType:'application/octet-stream',buffer:original});
    await ready('First notes');
    assert.deepEqual(await history(),[],'opening an unsaved file never creates a recent shortcut');
    await menu();await page.click('#library-save');
    await page.waitForFunction(()=>document.querySelector('#library-status').textContent==='Saved to the library.');
    assert.deepEqual(await titles(),['First notes']);
    await open('Second');await ready('Easy chords');
    await page.locator('#pdf-view').waitFor();
    await open('Third');await ready('Gentle picking');
    await open('Broken');
    await page.waitForFunction(()=>document.querySelector('#library-status').textContent.length>0);
    assert.deepEqual(await titles(),['Third','Second','First notes'],'failed imports leave history intact');
    await open('print');
    const room=page.frameLocator('#pdf-recording-room iframe');
    await room.locator('#pdf-view').waitFor();
    await page.getByRole('button',{name:'Return to trainer'}).click();
    assert.deepEqual(await titles(),['print','Third','Second']);
    assert((await history()).every(entry=>Object.keys(entry).sort().join()==='folder,id,title'));
    await page.reload();await recent.first().waitFor();
    assert.deepEqual(await page.evaluate(()=>window.reads),[],'rendering recent links needs no database reads');
    await recent.last().press('Enter');
    await ready('Easy chords');
    await page.locator('#pdf-view').waitFor();
    assert.deepEqual(await titles(),['Second','print','Third'],'same entry moves to front and restores its attachment');
    await menu();
    for(const [action,value] of [['Actions for Second','Renamed'],['Actions for folder Lessons','New folder name']]){
      await page.getByRole('button',{name:action,exact:true}).click();
      await page.getByRole('dialog').getByRole('button',{name:'Rename',exact:true}).click();
      await page.getByRole('dialog').getByRole('textbox').fill(value);
      await page.getByRole('dialog').getByRole('button',{name:'Save',exact:true}).click();
      await page.waitForFunction(value=>document.querySelector('#start-recent-list').textContent.includes(value),value);
    }
    await page.evaluate(async id=>{
      const {LibraryStore}=await import('/js/library-store.js');
      await new LibraryStore().deleteScore(id);
    },thirdId);
    await page.reload();await recent.first().waitFor();
    assert.deepEqual(await recent.first().locator('span').allTextContents(),['Renamed','New folder name']);
    await recent.last().click();
    await page.locator('#start-demo-status').filter({hasText:'no longer in the library'}).waitFor();
    assert.deepEqual(await titles(),['Renamed','print'],'stale shortcuts are removed');
    await recent.last().click();
    await room.locator('#pdf-view').waitFor();
    assert.deepEqual(await titles(),['print','Renamed'],'a recent standalone PDF opens its original practice room');
    await page.getByRole('button',{name:'Return to trainer'}).click();
    await menu();
    await page.getByRole('button',{name:'Actions for Renamed',exact:true}).click();
    await page.getByRole('dialog').getByRole('button',{name:'Delete',exact:true}).click();
    await page.getByRole('dialog').getByRole('button',{name:'Delete score',exact:true}).click();
    await page.waitForFunction(()=>document.querySelectorAll('#start-recent-list button').length===1);
    assert.deepEqual(await titles(),['print']);
    await page.addInitScript(()=>{
      for(const method of ['getItem','setItem']){
        const original=Storage.prototype[method];
        Storage.prototype[method]=function(key,...args){
          if(key==='gts.recentLibraryScores.v1')throw Error('Storage blocked');
          return original.call(this,key,...args);
        };
      }
    });
    await page.reload();await page.waitForSelector('#fretboard-content svg');
    assert.equal(await recent.count(),0);
    await open('First notes');await ready('First notes');
    assert.deepEqual(errors,[]);
    console.log('PASS: recent library shortcuts, metadata only, save, ordering, attachments, PDF room, stale entries and unavailable storage.');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
