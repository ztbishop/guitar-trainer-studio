// Isolated profile, local generated audio, demo score and a simulated old alignment.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

function wav(){
  const hz=8000,bytes=Buffer.alloc(44+hz*2*12);
  bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);
  bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(hz,24);bytes.writeUInt32LE(hz*2,28);
  bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(bytes.length-44,40);
  return {name:'practice.wav',mimeType:'audio/wav',buffer:bytes};
}
(async()=>{
  const server=createAppServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.GTS_BROWSER_CHANNEL || 'chrome',headless:true});
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    async function openScore(){
      await page.goto('http://127.0.0.1:'+server.address().port);
      await page.waitForSelector('#fretboard-content svg',{state:'attached'});
      await page.locator('#score-file-input').setInputFiles(path.join(__dirname,'../assets/demos/first-notes.gp'));
      await page.evaluate(async()=>{
        window.s=(await import('/js/app-state.js')).AppState;
        window.store=new(await import('/js/library-store.js')).LibraryStore();
      });
      await page.waitForFunction(()=>s.playerReady && s.expectedEvents.length &&
        document.querySelector('#media-status').textContent.includes('Score ready'));
    }
    await openScore();
    assert(await page.locator('#media-reset-timing').isDisabled());
    assert(await page.locator('#media-editor-reset-timing').isDisabled());
    const attach=async()=>{
      await page.locator('#media-file').setInputFiles(wav());
      try {await page.waitForFunction(()=>s.media.preview && s.playerReady,null,{timeout:10000});}
      catch(error){
        console.error(errors,await page.evaluate(()=>({status:document.querySelector('#media-status').textContent,
          ready:s.playerReady,preview:s.media.preview,editing:s.media.editing})));
        throw error;
      }
    };
    const click=id=>page.locator('#media-'+id).evaluate(e=>e.click());
    const detach=async()=>{await click('unload');await page.waitForFunction(()=>!s.media.preview && s.playerReady && !document.querySelector('#media-audio').src);};
    await attach();await click('save-profile');
    await page.waitForFunction(()=>document.querySelector('#media-profile-select').options.length===2);
    const saved=await page.evaluate(async()=>(await store.listProfiles())[0]);
    assert.match(saved.alignmentHash,/^[a-f0-9]{64}$/);
    await detach();await attach();
    assert(await page.evaluate(()=>!s.media.editing),'same score and recording under an equivalent clock');
    assert.equal(await page.locator('#media-profile-select').inputValue(),saved.id);
    await detach();
    await page.evaluate(async saved=>{
      delete saved.alignmentHash;
      await store.saveProfile(saved);
    },saved);
    await openScore();
    await attach();
    const pending=async()=>assert(await page.evaluate(()=>s.media.editing && !s.isPlaying &&
      !document.querySelector('#media-timing-review').hidden && document.querySelector('#media-save-profile').disabled));
    await pending();
    await click('finish-editing');await pending();
    await click('show-editor');await pending();
    await click('practice');await page.waitForFunction(()=>!s.media.preview && !s.media.editing && s.playerReady);
    await click('listen');await page.waitForFunction(()=>s.media.preview && s.playerReady);await pending();
    await page.getByRole('button',{name:'Use checked timing'}).click();
    assert(await page.evaluate(()=>!s.media.editing));
    await click('save-profile');
    await page.waitForFunction(()=>document.querySelector('#media-profile-select').options.length===3);
    const all=await page.evaluate(async()=>store.listProfiles());
    const {alignmentHash,...original}=saved;
    assert.deepEqual(all.find(p=>p.id===saved.id),original,'keep the historical profile unchanged');
    assert.equal(all.find(p=>p.id!==saved.id).alignmentHash,alignmentHash);
    console.log('PASS saved timing readback, unbound review, synth return, explicit approval and separate profiles');

    const visits=await page.evaluate(()=>s.playbackTimeline.measures.length);
    const paste=rows=>page.locator('#media-sync-json').evaluate((input,rows)=>{
      input.value=JSON.stringify(rows);input.dispatchEvent(new Event('input',{bubbles:true}));
      return !document.querySelector('#media-fit-sync').hidden;
    },rows);
    const points=()=>page.evaluate(()=>s.media.points.map(p=>p.millisecondOffset));
    const before=await points();
    for(const invalid of [
      [[0,0],[visits,8]],[[0,0],[visits,12]],[[0,0],[visits+1,16]],
      [[0,0],[visits,16,0,1]],[[0,0],[0,3,240],[0,4],[visits,16]]
    ])assert.equal(await paste(invalid),false);
    const raw=[[0,2],[0,4,240],[visits,16]];
    assert(await paste(raw));
    await click('apply-pasted-sync');
    assert.match(await page.locator('#media-paste-status').textContent(),/beyond the recording/);
    assert.deepEqual(await points(),before,'the normal Apply action never compresses the map');
    await click('fit-sync');await pending();
    const fitted=[1500,3000,12000];
    assert.deepEqual(await points(),fitted);
    assert.match(await page.locator('#media-timing-review').textContent(),/16\.000 s.*12\.000 s.*75%/);
    assert.equal(await page.locator('#media-profile-select').inputValue(),'');
    assert.equal(await page.locator('#media-sync-json').inputValue(),JSON.stringify(raw));
    await click('undo');await pending();assert.deepEqual(await points(),before);
    await click('redo');await pending();assert.deepEqual(await points(),fitted);
    await page.locator('#media-measure').evaluate(select=>{select.value='0';});
    await page.locator('#media-beat').evaluate(input=>{input.value='1';input.dispatchEvent(new Event('change'));});
    await click('nudge-right');await pending();
    const adjusted=[1550,3000,12000];
    assert.deepEqual(await points(),adjusted);
    await click('finish-editing');await pending();
    await click('practice');await page.waitForFunction(()=>!s.media.preview && !s.media.editing && s.playerReady);
    assert(await page.locator('#media-save-profile').isDisabled());
    await click('listen');await page.waitForFunction(()=>s.media.preview && s.playerReady);
    await pending();assert.deepEqual(await points(),adjusted);
    assert.equal(await page.locator('#media-sync-json').inputValue(),JSON.stringify(raw));
    assert.deepEqual(await page.evaluate(()=>store.listProfiles()),all);
    await page.getByRole('button',{name:'Use checked timing'}).click();
    assert(await page.evaluate(()=>!s.media.editing && !s.isPlaying));
    assert.deepEqual(await page.evaluate(()=>store.listProfiles()),all,'approval does not save a profile');
    await click('save-profile');
    await page.waitForFunction(()=>document.querySelector('#media-profile-select').options.length===4);
    const updated=await page.evaluate(()=>store.listProfiles());
    for(const old of all)assert.deepEqual(updated.find(p=>p.id===old.id),old);
    const added=updated.find(p=>!all.some(old=>old.id===p.id));
    assert.deepEqual(added.points.map(p=>p.millisecondOffset),adjusted);
    assert.deepEqual(errors,[]);
    console.log('PASS explicit proportional fit, original JSON, edit history, source switches and approval before saving a separate profile');

    const dialog=page.locator('#media-reset-dialog');
    const reset=()=>page.locator('#media-editor-toolbar').getByRole('button',{name:'Reset timing'}).click();
    await click('edit-sync');
    await page.evaluate(()=>{
      window.loaded={score:s.currentScoreFile,recording:document.querySelector('#media-audio').currentSrc};
    });
    await reset();
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    assert.deepEqual(await points(),adjusted);
    assert.equal(await page.locator('#media-profile-select').inputValue(),added.id);
    await page.locator('#media-more-tools > summary').click();
    await page.locator('#media-move-scope').selectOption('stretch');
    assert.equal(await page.locator('#media-more-tools > summary').innerText(),'Stretch section');
    await reset();
    await dialog.locator('button[value=reset]').click();
    await page.waitForFunction(()=>s.media.points.length===2 && s.playerReady && s.media.editing && !s.isPlaying);
    assert.deepEqual(await points(),[0,12000]);
    assert(await page.evaluate(()=>loaded.recording && loaded.score===s.currentScoreFile &&
      loaded.recording===document.querySelector('#media-audio').currentSrc && !s.media.timingPlan));
    assert.equal(await page.locator('#media-profile-select').inputValue(),'');
    assert.equal(await page.locator('#media-move-scope').inputValue(),'point');
    assert.equal(await page.locator('#media-more-tools > summary').innerText(),'Move/Stretch');
    for(const id of ['undo','redo','delete-profile'])assert(await page.locator('#media-'+id).isDisabled());
    assert.deepEqual(await page.evaluate(()=>store.listProfiles()),updated);
    await page.locator('#media-nudge-right').click();
    assert.deepEqual(await points(),[50,12000]);
    await page.locator('#media-save-profile').click();
    await page.waitForFunction(()=>document.querySelector('#media-profile-select').options.length===5);
    const after=await page.evaluate(()=>store.listProfiles());
    for(const profile of updated)assert.deepEqual(after.find(p=>p.id===profile.id),profile);
    const copy=after.find(p=>!updated.some(old=>old.id===p.id));
    assert.deepEqual(copy.points.map(p=>p.millisecondOffset),[50,12000]);
    await click('practice');
    await page.waitForFunction(()=>!s.media.preview && s.playerReady);
    await page.locator('#media-load-options').click();
    await page.locator('#media-reset-timing').click();
    await dialog.locator('button[value=reset]').click();
    await page.waitForFunction(()=>s.media.preview && s.playerReady && s.media.editing && !s.isPlaying &&
      !document.querySelector('#media-reset-timing').disabled);
    assert.deepEqual(await points(),[0,12000]);
    assert.deepEqual(await page.evaluate(()=>store.listProfiles()),after);
    assert.notEqual(await page.locator('#media-profile-name').inputValue(),copy.name);
    assert.deepEqual(errors,[]);
    console.log('PASS reset from saved and synth sessions, cancel, edit and save as a new profile without changing originals');
  } finally {await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
