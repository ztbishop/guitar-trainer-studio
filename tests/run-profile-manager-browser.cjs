// Isolated Chrome, real library transactions and file transfers.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const server=require('../local-web-server.cjs').createAppServer();
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const page=await browser.newPage(),errors=[];
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.waitForSelector('#fretboard-content svg',{state:'attached'});
    await page.locator('#score-file-input').setInputFiles(require('node:path').join(__dirname,'../assets/demos/first-notes.gp'));
    const folder=await page.evaluate(async()=>{
      const {LibraryStore,fingerprint}=await import('./js/library-store.js');
      window.store=new LibraryStore();
      const folder=await store.createFolder('Studies');
      const bytes=new Uint8Array(await (await fetch('/assets/demos/first-notes.gp')).arrayBuffer()),hash=await fingerprint(bytes);
      const source={kind:'local',label:'Lesson',fileName:'acoustic.wav',size:20,lastModified:1};
      const profile={id:'take',scoreHash:hash,name:'Take A',scoreName:'Old name',durationMs:2000,source,
        points:[0,1].map(i=>({barIndex:0,barOccurence:0,barPosition:i,millisecondOffset:i*2000}))};
      const {score}=await store.save({fileName:'study.gp',title:'Study',bytes},
        {recording:source,profileId:'take',profiles:[profile],file:new File([new Uint8Array(20)],'acoustic.wav')});
      await store.duplicateScore(score.id);
      await store.updateScore(score.id,{title:'Etude',folderId:folder.id});
      await store.saveProfile({...profile,id:'other',name:'Take B'});
      await store.saveProfile({...profile,id:'solo',scoreHash:'a'.repeat(64),name:'Independent',scoreName:'Archive'});
      return folder.id;
    });
    const by=id=>page.locator('#media-'+id);
    const count=n=>page.waitForFunction(n=>document.querySelectorAll('.media-profile-row').length===n,n);
    await page.evaluate(()=>document.querySelector('[data-launch-panel="media-popup"]').click());
    await page.waitForFunction(()=>document.querySelector('#media-profile-select option[value="take"]'));
    await by('profile-select').evaluate(select=>{
      select.value='take';
      select.dispatchEvent(new Event('change'));
    });
    await page.waitForFunction(()=>document.querySelector('#media-profile-name').value==='Take A');
    await page.locator('#media-profiles > summary').click();
    await page.locator('#media-profile-manager > summary').click();
    await count(4);
    const headings=page.locator('.media-profile-list h4');
    assert.equal(await headings.count(),3);
    assert.equal(await by('profile-list').getByText('Current profile',{exact:true}).count(),1);
    assert.equal(await page.getByText('Linked to song',{exact:true}).count(),2);
    await by('profile-sort').selectOption('reverse');
    assert.match(await headings.first().textContent(),/^Study/);
    await by('profile-folder').selectOption('folder:'+folder);
    await count(2);
    await by('profile-search').fill('acoustic.wav');
    await count(2);
    await by('profile-all').click();
    await by('profile-folder').selectOption('missing');
    await count(1);
    assert.match(await by('profile-count').textContent(),/2 hidden/);
    await by('profile-clear').click();
    await by('profile-folder').selectOption('');
    await by('profile-search').fill('Etude');
    await count(2);
    await page.getByLabel('Select Take A',{exact:true}).check();
    await by('profile-all').click();
    await by('profile-search').fill('');
    await by('profile-sort').selectOption('linked');
    const download=page.waitForEvent('download');
    await by('profile-export').click();
    const payload=JSON.parse(await fs.readFile(await (await download).path()));
    assert.deepEqual(payload.profiles.map(p=>p.id).sort(),['other','take']);
    for(const width of [1100,390]){
      await page.setViewportSize({width,height:800});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      if(!await by('popup').isVisible())await page.evaluate(()=>document.querySelector('[data-launch-panel="media-popup"]').click());
      await by('profile-delete').waitFor();
      await by('profile-manager').evaluate(e=>e.scrollIntoView());
      assert(await by('profile-manager').evaluate(e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1));
      if(process.env.PROFILE_SHOT)await page.screenshot({path:process.env.PROFILE_SHOT+width+'.png'});
    }
    await by('profile-delete').click();
    await by('delete-confirm').waitFor();
    assert.match(await by('delete-confirm').textContent(),/Etude/);
    await by('delete-cancel').click();
    const profiles=()=>page.evaluate(()=>store.listProfiles());
    assert.equal((await profiles()).length,4);
    await by('profile-delete').click();
    await by('delete-confirm').waitFor();
    await page.evaluate(async()=>store.saveProfile({... (await store.listProfiles()).find(p=>p.id==='other'),name:'Changed'}));
    await by('delete-confirm-button').click();
    await page.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('links changed'));
    assert.equal((await profiles()).length,4);
    await by('profile-delete').click();
    await by('delete-confirm-button').click();
    await count(2);
    const saved=await page.evaluate(async()=>{
      const {scores}=await store.list();
      const original=scores.find(s=>!s.copyId);
      return {link:original.recordingProfileId,copy:scores.find(s=>s.copyId).recordingProfileId,
        size:(await store.attachments(original.id)).file.size};
    });
    assert.equal(saved.link,'');
    assert.equal(await by('profile-select').inputValue(),'');
    assert(saved.copy);
    assert.equal(saved.size,20);
    await by('profile-transfer').locator('summary').click();
    const file=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    const one=file('one.json',{...payload,profiles:payload.profiles.slice(0,1)});
    await by('profile-file').setInputFiles([one,file('bad.json',{})]);
    await page.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('bad.json'));
    assert.equal((await profiles()).length,2);
    await by('profile-file').setInputFiles([one,file('all.json',payload)]);
    await count(4);
    assert.equal((await profiles()).length,4);
    await by('profile-folder').selectOption('missing');
    await page.locator('.media-profile-row summary').click();
    await page.getByLabel('New name for Independent').fill('Solo');
    await page.getByRole('button',{name:'Save name'}).click();
    await page.getByLabel('Select Solo',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Delete Solo'}).click();
    await by('delete-confirm-button').click();
    await count(0);
    assert.equal((await profiles()).length,3);
    assert.deepEqual(errors,[]);
    console.log('PASS profile grouping, filters, linked editions, selection, export, protected deletion, multi-file import, rename and mobile layout.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
