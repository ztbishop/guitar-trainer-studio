// Isolated browser storage, synthetic MIDI and an in-memory silent WAV.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');

function recording() {
  const data=Buffer.alloc(44+44100*2*12);
  data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8);
  data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);
  data.writeUInt32LE(44100,24);data.writeUInt32LE(88200,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);
  data.write('data',36);data.writeUInt32LE(data.length-44,40);return data;
}

async function checkListening(page) {
  const escape=()=>page.keyboard.press('Escape');
  const input=page.waitForEvent('filechooser');
  await page.click('#start-open');
  await (await input).setFiles([]);
  await page.click('#start-demo');
  await page.waitForFunction(()=>s.playerReady && s.score?.title==='First notes');
  assert(!await page.isVisible('#scores-panel'));
  await page.click('#btn-options');
  await page.selectOption('#midi-input-select','test');
  await escape();
  assert.equal(await page.textContent('#toolbar-midi'),'MIDI ready');
  await page.click('#btn-practice');
  await page.uncheck('#count-in-on-play');
  await page.check('#listen-only');
  await escape();
  assert.match(await page.textContent('#play-pause-button'),/Listen/);
  await page.click('#play-pause-button');
  await page.waitForFunction(()=>s.isPlaying && s.tickPosition>100);
  await page.evaluate(()=>sendNote(77));
  await page.waitForFunction(()=>s.tickPosition>1200 && document.querySelector('#toolbar-midi').textContent==='MIDI active');
  assert.equal(await page.textContent('#toolbar-score-value'),'Off');
  assert(await page.evaluate(()=>!s.trainer.sessionStarted && s.trainer.results.accuracy==null && !s.trainer.lastFeedback));
  await page.click('#btn-practice');
  await page.uncheck('#listen-only');
  await escape();
  await page.waitForFunction(()=>!s.isPlaying && !s.listenOnly);
  await page.click('#play-pause-button');
  await page.waitForFunction(()=>s.trainer.results?.missed>0);
  await page.click('#play-pause-button');
  await page.waitForFunction(()=>!s.isPlaying);
  await page.click('#toolbar-score-value');
  await page.waitForSelector('#practice-results[open]');
  assert.match(await page.textContent('#practice-result-measures'),/Measures to review/);
  await page.check('#listen-only');
  await page.check('input[name=practice-mode][value=wait]');
  assert(await page.evaluate(()=>!s.listenOnly && s.mode==='wait'));
  assert(!await page.isVisible('#listen-only'));
  await page.check('input[name=practice-mode][value=realtime]');
  await page.check('#listen-only');
  await escape();
}

async function checkReplacement(page) {
  await page.click('#btn-more');
  await page.click('[data-open-media-editor]');
  await page.locator('#media-file').setInputFiles({name:'sync-test.wav',mimeType:'audio/wav',buffer:recording()});
  await page.waitForFunction(()=>s.media.preview && s.playerReady);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>document.querySelector('#media-point-list').firstElementChild.click());
  await page.locator('#media-point-time').fill('1.038');
  await page.click('#media-add-point');
  await page.waitForFunction(()=>s.media.points[0].millisecondOffset===1038);
  await page.click('#media-close-editor');
  await page.waitForSelector('#media-unsaved');
  const intact=()=>page.evaluate(()=>s.playerReady && s.media.preview &&
    s.media.points[0].millisecondOffset===1038 && s.currentScoreFile.fileName==='first-notes.gp' &&
    !document.querySelector('#play-pause-button').disabled && document.body.classList.contains('has-score'));
  await page.click('#btn-scores');
  for(const name of ['broken.mid','broken.gp']) {
    const alert=page.waitForEvent('dialog');
    const loading=page.locator('#score-file-input').setInputFiles({name,mimeType:'application/octet-stream',buffer:Buffer.from('not music')});
    const warning=await alert;
    assert.equal(warning.type(),'alert');
    await warning.dismiss();
    await loading;
    assert(await intact(),name+' must leave both the score and the recording available');
    assert(!await page.isVisible('#media-replace'));
  }
  await page.getByRole('button',{name:'Demo Scores',exact:true}).click();
  const next=page.locator('[data-demo-score=chords]');
  await next.click();
  await page.waitForSelector('#media-replace[open]');
  assert(await page.evaluate(()=>document.activeElement.value==='cancel'));
  await page.keyboard.press('Escape');
  assert(await intact());
  await next.click();
  await page.click('#media-replace [value="save"]');
  await page.waitForFunction(()=>s.playerReady && s.score?.title==='Easy chords');
  assert(await page.evaluate(()=>!s.listenOnly && !s.media.preview));
  assert(!await page.isVisible('#media-unsaved'));
  const saved=await page.evaluate(async()=>{
    const {LibraryStore}=await import('/js/library-store.js');
    return (await new LibraryStore().listProfiles()).map(p=>p.points[0].millisecondOffset);
  });
  assert.deepEqual(saved,[1038]);
}

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const input={id:'test',state:'connected',name:'Test',type:'input',manufacturer:'Test',
        addEventListener(_,cb){this.cb=cb;},removeEventListener(){},async close(){}};
      window.sendNote=n=>input.cb({data:new Uint8Array([0x90,n,100]),timeStamp:performance.now()});
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.waitForSelector('#fretboard-content svg');
    await page.evaluate(async()=>{window.s=(await import('/js/app-state.js')).AppState;});
    await checkListening(page);
    await checkReplacement(page);
    assert.deepEqual(errors,[]);
    console.log('PASS starter actions, MIDI status, listening, results, rejected files, cancel and saving sync before switching scores');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
