// Isolated library, including real score opening and saved profiles.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const server=require('../local-web-server.cjs').createAppServer();
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage(),errors=[];
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/README.md');
    await page.setContent('<h1>Exercise</h1>');
    const pdf=await page.pdf();
    await page.goto(base);
    await page.waitForSelector('#fretboard-content svg');
    const original=await page.evaluate(async data=>{
      const {LibraryStore,fingerprint}=await import('./js/library-store.js');
      window.store=new LibraryStore();
      window.state=(await import('./js/app-state.js')).AppState;
      const bytes=new Uint8Array(await (await fetch('/assets/demos/first-notes.gp')).arrayBuffer());
      const hash=await fingerprint(bytes);
      const {score}=await store.save({fileName:'exercise.gp',title:'Exercise',bytes});
      const source={kind:'local',label:'Take',fileName:'take.wav',size:50,lastModified:1};
      await store.saveProfile({id:'take',scoreHash:hash,name:'Take',scoreName:'Exercise',durationMs:3000,source,
        points:[0,1].map(i=>({barIndex:0,barOccurence:0,barPosition:i,millisecondOffset:i*3000}))});
      const print=new File([Uint8Array.from(data)],'exercise.pdf',{type:'application/pdf'});
      window.printFile=print;
      window.boxes={1:{page:1,x:.1,y:.1,w:.8,h:.2}};
      return score.id;
    },[...pdf]);
    const menu=async()=>{if(!await page.locator('#scores-panel').isVisible())await page.click('#btn-scores');};
    const open=async title=>{
      await menu();
      await page.evaluate(()=>window.old=state.currentScoreFile);
      await page.getByText(title,{exact:true}).and(page.locator('.library-score-title')).click();
      await page.waitForFunction(()=>state.currentScoreFile && state.currentScoreFile!==old && state.playerReady);
    };
    const edit=async value=>page.evaluate(value=>{
      const input=document.getElementById('practice-loop-end');
      input.value=value;input.dispatchEvent(new Event('change'));
    },value);
    const copy=async(title,n)=>{
      await menu();
      await page.getByRole('button',{name:'Actions for '+title,exact:true}).click();
      await page.getByRole('button',{name:'Make a copy',exact:true}).click();
      await page.getByText('Exercise (Copy '+n+')',{exact:true}).first().waitFor();
    };
    await open('Exercise');
    await edit(1);
    await copy('Exercise',1);
    await open('Exercise (Copy 1)');
    await page.waitForFunction(()=>document.querySelector('#media-profile-select').options.length===2);
    assert.equal(await page.evaluate(()=>state.practiceLoop.endIndex),0);
    await edit(2);
    await page.evaluate(async()=>{
      const {fingerprint}=await import('./js/library-store.js');
      const pdf={file:printFile,hash:await fingerprint(await printFile.arrayBuffer()),boxes};
      const profile=(await store.listProfiles()).find(p=>p.copyId);
      if(!profile || profile.copyId!==state.currentScoreFile.copyId || profile.id==='take')throw Error('Wrong profile');
      await store.saveProfile({...profile,name:'Copy timing'});
      const {score}=await store.save(state.currentScoreFile,{pdf,profileId:profile.id,recording:profile.source,
        file:new File([new Uint8Array(50)],'take.wav')});
      if(!score.copyId)throw Error('Saved over original');
    });
    await copy('Exercise (Copy 1)',2);
    const check=await page.evaluate(async original=>{
      const {scores}=await store.list(),one=scores.find(s=>s.title.endsWith('1)')),two=scores.find(s=>s.title.endsWith('2)'));
      const file=(await store.attachments(two.id)).file;
      await store.updatePdfBoxes(two.hash,two.pdf.hash,{},null,null,two.copyId);
      const scoped=await store.backup({kind:'scores',ids:[two.id]});
      const backup=await store.backup();
      return {backup,scoped,bytes:file?.size,original:await store.getScore(original),one:await store.getScore(one.id),two:await store.getScore(two.id)};
    },original);
    assert(!check.original.pdf && !check.original.recording);
    assert.equal(check.bytes,50);
    assert(check.one.pdf.boxes[1]);assert.deepEqual(check.two.pdf.boxes,{});
    assert.notEqual(check.one.recordingProfileId,check.two.recordingProfileId);
    assert.equal(check.scoped.mediaProfiles.length,1);assert.equal(check.scoped.practice.loops.length,1);
    assert.equal(check.backup.practice.loops.length,3);
    await open('Exercise');
    assert.equal(await page.evaluate(()=>state.practiceLoop.endIndex),0);
    const target=await browser.newPage();await target.goto(base);
    await target.click('#btn-scores');
    const payload={name:'copies.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(check.backup))};
    await target.locator('#library-backup-input').setInputFiles(payload);
    await target.locator('dialog [data-import]').click();
    await target.waitForFunction(()=>document.querySelector('#library-status').textContent.startsWith('Library merged:'));
    const restored=await target.evaluate(async data=>{
      const store=new (await import('./js/library-store.js')).LibraryStore();
      const repeat=await store.merge(data);
      const all=await store.backup();
      const one=all.scores.find(s=>s.title.endsWith('1)'));
      await store.deleteScore(one.id);
      return {repeat,all,after:await store.backup()};
    },check.backup);
    assert.equal(restored.repeat.added,0);assert.equal(restored.repeat.profilesAdded,0);
    assert.equal(restored.all.scores.length,3);assert.equal(restored.all.mediaProfiles.length,3);
    assert.equal(restored.all.practice.loops.length,3);
    assert.equal(restored.after.scores.length,2);assert.equal(restored.after.pdfs.length,1);
    const update=structuredClone(check.scoped);
    update.scores[0].pdf.boxes=check.one.pdf.boxes;
    update.practice.loops[0].loop.endIndex=0;
    update.mediaProfiles[0].name='New timing';
    const transfer=async action=>{
      await target.locator('#library-backup-input').setInputFiles({...payload,buffer:Buffer.from(JSON.stringify(update))});
      await target.locator('[data-policy] select').selectOption(action);
      if(action==='replace')target.once('dialog',d=>d.accept());
      await target.locator('[data-import]').click();
      await target.waitForFunction(()=>document.querySelector('#library-status').textContent.startsWith('Library merged:'));
      return target.evaluate(async()=>new (await import('./js/library-store.js')).LibraryStore().backup());
    };
    const skipped=await transfer('skip');
    assert(!skipped.mediaProfiles.some(p=>p.name==='New timing'));
    const copied=await transfer('copy');
    const fresh=copied.scores.find(s=>s.title==='Exercise (Copy 1)');
    assert(fresh.pdf.boxes[1]);
    assert.equal(copied.mediaProfiles.find(p=>p.copyId===fresh.copyId).id,fresh.recordingProfileId);
    assert.equal(copied.practice.loops.find(l=>l.copyId===fresh.copyId).loop.endIndex,0);
    const replaced=await transfer('replace');
    assert.equal(replaced.mediaProfiles.length,copied.mediaProfiles.length);
    assert.equal(replaced.mediaProfiles.find(p=>p.copyId===check.two.copyId).name,'New timing');
    assert(replaced.scores.find(s=>s.copyId===check.two.copyId).pdf.boxes[1]);
    assert.equal(replaced.practice.loops.find(l=>l.copyId===check.two.copyId).loop.endIndex,0);
    // A title change must not rewrite the profile's original score name on
    // repeat import. Deleting just that profile leaves the recording saved.
    update.scores[0].title='Renamed edition';
    const repeated=await transfer('merge');
    const forEdition=data=>data.mediaProfiles.filter(p=>p.copyId===check.two.copyId);
    const link=data=>data.scores.find(s=>s.copyId===check.two.copyId).recordingProfileId;
    assert.equal(forEdition(repeated).length,1);
    await target.evaluate(async id=>{
      const store=new (await import('./js/library-store.js')).LibraryStore();
      await store.deleteProfile(id);
    },link(repeated));
    const repaired=await transfer('merge');
    assert.equal(forEdition(repaired).length,1);
    assert.equal(link(repaired),forEdition(repaired)[0].id);
    assert.notEqual(link(repaired),link(repeated));
    update.mediaProfiles[0].name='Another timing';
    const preserved=await transfer('merge');
    assert.equal(forEdition(preserved).length,2);
    assert.equal(link(preserved),link(repaired));
    await target.evaluate(async id=>{
      const store=new (await import('./js/library-store.js')).LibraryStore();
      await store.deleteProfile(id);
    },link(preserved));
    update.scores[0].recording.fileName=update.mediaProfiles[0].source.fileName='different.wav';
    const unrelated=await transfer('merge');
    assert.equal(link(unrelated),'');
    const pairTest=await page.evaluate(async()=>{
      const pair={mediaHash:'a'.repeat(64),mediaName:'one.wav',boxes,anchors:[]};
      const id=await store.savePdfRecording(printFile,null,pair);
      const {copy}=await store.duplicateScore(id);
      const folder=await store.createFolder('Copies');
      await store.updateScore(copy.id,{title:'Alternate',folderId:folder.id});
      const next={...pair,mediaHash:'b'.repeat(64),mediaName:'two.wav',boxes:{}};
      await store.savePdfRecording(printFile,null,next,()=>true,copy.copyId);
      const original=await store.getScore(id);
      await store.deleteScore(id);
      const scoped=await store.backup(folder.id);
      const bad=structuredClone(scoped);
      bad.scores[0].copyId='invalid';
      let rejected=false;
      try{await store.merge(bad);}catch{rejected=true;}
      return {original,scoped,rejected};
    });
    assert(pairTest.rejected);
    assert.equal(pairTest.original.pdfRecording.mediaName,'one.wav');
    assert.equal(pairTest.scoped.scores[0].title,'Alternate');
    assert.equal(pairTest.scoped.scores[0].pdfRecording.mediaName,'two.wav');
    assert.deepEqual(errors,[]);
    console.log('Independent score copies, loops, PDF markings, profiles, audio, scoped backup, repeated restore and deletion passed.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
