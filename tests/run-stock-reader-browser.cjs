// Isolated profiles only. Never contact a provider or import into a real library.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE||'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),vendor=path.join(root,'assets/vendor/alphatab');
const manifest=JSON.parse(fs.readFileSync(path.join(vendor,'vendor-manifest.json'),'utf8').replace(/^\uFEFF/,''));
const reader=manifest.files['alphaTab.js'];
(async()=>{
  const server=createAppServer(root);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const target='http://127.0.0.1:'+server.address().port+'/';
  const browser=await chromium.launch({channel:process.env.GTS_BROWSER_CHANNEL||'chrome',headless:true});
  try{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const demo=fs.readFileSync(path.join(root,'assets/demos/first-notes.gp'));
    const hash=crypto.createHash('sha256').update(demo).digest('hex');
    const file={name:'Example.gp',mimeType:'application/octet-stream',buffer:demo};
    const backup={version:1,format:'guitar-trainer-library',folders:[],scores:[
      {id:'demo',fileName:file.name,title:'Example',data:demo.toString('base64')}]};
    const review={format:'guitar-trainer-reader-review',version:1,reader,scores:[{hash,status:'changed'}]};
    const input=data=>page.locator('#reader-check-file').setInputFiles({
      name:'review.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    // The launcher must stay usable with common filename filters. A failed
    // module anywhere in the graph should offer a retry, never a dead toolbar.
    await page.route('**/fingerprint.js',route=>route.abort('blockedbyclient'));
    await page.route('**/reviewed-pulse.js',route=>route.abort('blockedbyclient'),{times:1});
    await page.goto(target);
    assert.match(await page.getByRole('alert').first().innerText(),/Trainer could not start/);
    assert.equal(await page.evaluate(()=>document.body.inert),false);
    assert.equal(await page.locator('#btn-scores').count(),0);
    await page.getByRole('button',{name:'Try again'}).click();
    await page.waitForFunction(()=>!document.body.inert && window.alphaTab);
    for(const id of ['btn-scores','btn-tempo']){
      const button=page.locator('#'+id);
      await button.click();
      assert.equal(await button.getAttribute('aria-expanded'),'true');
      await page.keyboard.press('Escape');
    }
    await page.evaluate(async()=>{
      window.s=(await import('./js/app-state.js')).AppState;
      window.host=await import('./js/alphatab-host.js');
    });
    const script=await page.evaluate(()=>host.getAlphaTabApi().settings.core.scriptFile);
    assert.match(script,/^blob:/);
    // Simulate a stale server after startup. New workers still use the pinned build.
    let requested=0;
    await page.route('**/alphaTab.js*',r=>{requested++;return r.fulfill({contentType:'text/javascript',body:'throw Error("mixed")'});});
    await page.locator('#score-file-input').setInputFiles(file);
    await page.waitForFunction(()=>s.playerReady&&s.expectedEvents.length>0&&document.querySelector('.at-cursor-bar'));
    await page.evaluate(()=>window.oldSource=s.currentScoreFile);
    await input(review);
    await page.locator('.library-confirm[open] .library-dialog-actions button:last-child').click();
    await page.waitForFunction(()=>localStorage.getItem('gts.stockReview.v1'));
    await input(backup);
    await page.waitForSelector('.reader-preview[open]');
    assert.match(await page.locator('.reader-preview').textContent(),/Practice or timing differs/);
    await page.locator('.reader-preview button').click();
    const rejection=page.waitForEvent('dialog').then(async dialog=>{const message=dialog.message();await dialog.accept();return message;});
    await page.locator('#score-file-input').setInputFiles({...file,name:'renamed.gp'});
    assert.match(await rejection,/plays or grades differently/);
    assert(await page.evaluate(()=>s.currentScoreFile===oldSource&&s.playerReady));
    await page.evaluate(()=>localStorage.removeItem('gts.stockReview.v1'));
    await page.locator('#score-file-input').setInputFiles({...file,name:'copy.gp'});
    await page.waitForFunction(()=>s.playerReady&&s.currentScoreFile.fileName==='copy.gp');
    assert.equal(await page.evaluate(()=>host.getAlphaTabApi().settings.core.scriptFile),script);
    assert.equal(requested,0);
    assert.deepEqual(errors,[]);
    await page.reload();
    assert.match(await page.getByRole('alert').first().innerText(),/reader files have changed/);
    assert.equal(requested,1);
    console.log('PASS blocked import, retry, Scores and Tempo, verified startup, pinned workers, review import, preview, stale score refusal, session retained and broken asset rejection');
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
