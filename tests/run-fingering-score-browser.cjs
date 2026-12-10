// Pass a local Arirang MIDI and its matching Drop D GPX. Uses an isolated profile.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

(async()=>{
  const [midi,gp]=process.argv.slice(2);
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({headless:true,channel:'chrome'});
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const input={id:'test',name:'Synthetic MIDI',addEventListener(_,fn){this.receive=fn;},removeEventListener(){},close(){}};
      window.note=pitch=>input.receive({data:new Uint8Array([144,pitch,100]),timeStamp:performance.now()});
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.waitForFunction(()=>document.querySelector('#midi-input-select option[value="test"]'));
    await page.locator('#midi-input-select').evaluate(el=>{el.value='test';el.dispatchEvent(new Event('change'));});
    await page.locator('#score-file-input').setInputFiles(midi);
    await page.evaluate(async()=>{window.s=(await import('/js/app-state.js')).AppState;});
    await page.waitForFunction(name=>s.currentScoreFile?.fileName===name && s.playerReady && s.expectedEvents.length===1695,path.basename(midi));
    await page.locator('#btn-scores').click();
    await page.locator('#fingering-tools-button').click();
    // Supply an actual serializable file handle through the normal picker callback.
    await page.evaluate(async({name,base64})=>{
      const dir=await navigator.storage.getDirectory(),handle=await dir.getFileHandle(name,{create:true});
      const stream=await handle.createWritable();await stream.write(Uint8Array.from(atob(base64),ch=>ch.charCodeAt(0)));await stream.close();
      window.showOpenFilePicker=async()=>[handle];
    },{name:path.basename(gp),base64:fs.readFileSync(gp).toString('base64')});
    const matched=()=>page.waitForFunction(()=>document.querySelector('#fingering-status').textContent.includes('1640 of 1695'));
    await page.evaluate(()=>{window.primary=s.score;window.midiTargets=()=>JSON.stringify(s.expectedEvents.map(e=>[e.startTick,e.endTick,e.pitches]));window.originalTargets=midiTargets();});
    await page.locator('#fingering-attach').click();await matched();
    assert.deepEqual(await page.evaluate(()=>({sameScore:s.score===window.primary,sameEvents:midiTargets()===originalTargets})),{sameScore:true,sameEvents:true});
    assert.equal(await page.locator('.fretboard-marker-target[data-string="6"][data-fret="0"]').count(),1);
    await page.keyboard.press('Escape');
    if (!await page.locator('#library-save').isVisible()) await page.locator('#btn-scores').click();
    await page.locator('#library-save').click();
    await page.waitForFunction(()=>document.querySelector('#library-status').textContent.includes('attachments saved'));
    const backup=await page.evaluate(async()=>new (await import('/js/library-store.js')).LibraryStore().backup());
    assert.deepEqual(backup.scores[0].fingering,{fileName:path.basename(gp),part:0});
    assert(!('fingeringHandle' in backup.scores[0]));
    await page.reload();
    await page.locator('#btn-scores').click();await page.locator('.library-score-open').first().click();await matched();
    await page.evaluate(async()=>{window.s=(await import('/js/app-state.js')).AppState;
      const mode=document.querySelector('input[name="practice-mode"][value="wait"]');mode.checked=true;mode.dispatchEvent(new Event('change'));});
    await page.locator('#play-pause-button').click();
    await page.waitForFunction(()=>s.waitTrainer?.phase==='waiting');
    await page.evaluate(()=>note(38));
    await page.waitForFunction(()=>document.querySelector('.fretboard-marker-target[data-state="correct"][data-string="6"][data-fret="0"]'));
    await page.evaluate(()=>note(57));
    await page.waitForFunction(()=>s.waitTrainer.currentEvent?.startTick>0);
    await page.locator('#stop-button').click();
    await page.evaluate(()=>{const mode=document.querySelector('input[name="practice-mode"][value="realtime"]');mode.checked=true;mode.dispatchEvent(new Event('change'));});
    await page.locator('#play-pause-button').click();
    await page.waitForFunction(()=>s.isPlaying && s.tickPosition>240 && document.querySelector('.fretboard-marker-target'));
    await page.locator('#stop-button').click();
    await page.locator('#btn-scores').click();await page.locator('#fingering-tools-button').click();
    await page.locator('#fingering-remove').click();
    assert.equal(await page.locator('.fretboard-marker-target').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Arirang fingering attachment, MIDI identity, library restore, Wait feedback, Realtime and removal passed.');
  } finally {await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
