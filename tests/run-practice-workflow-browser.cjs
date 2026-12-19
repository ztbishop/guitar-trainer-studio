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

async function checkWelcome(page) {
  assert.equal(await page.textContent('.score-empty-title span'),'Guitar Trainer Studio');
  assert.match(await page.textContent('.score-empty-title'),/Start practicing/);
  assert(!await page.isVisible('#start-recent'));
  for(const [width,height] of [[320,568],[812,375],[1366,768]]) {
    await page.setViewportSize({width,height});
    assert(await page.locator('#score-empty-state').evaluate(el=>el.scrollWidth<=el.clientWidth));
    for(const [trigger,target] of [['start-guide','quick-start'],['start-midi','midi-input-select']]) {
      await page.locator('#'+trigger).press('Enter');
      await page.waitForFunction(id=>document.activeElement.id===id,target);
      if (trigger==='start-guide') {
        await page.locator('#quick-start-content li').first().waitFor();
        assert(await page.locator('#help-popup').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        assert.equal(await page.evaluate(()=>document.activeElement.id),target);
      }
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>document.activeElement.id),trigger);
    }
    assert(!await page.evaluate(()=>s.score || s.isPlaying));
  }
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
  await page.click('#btn-tempo');
  await page.uncheck('#count-in-on-play');
  await escape();
  await page.click('#btn-practice');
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
  await page.click('#practice-status');
  await page.waitForSelector('#practice-results');
  assert.match(await page.textContent('#practice-result-measures'),/Measures to review/);
  await page.evaluate(async()=>{
    const host=await import('/js/alphatab-host.js');
    window.original={api:host.getAlphaTabApi(),file:s.currentScoreFile,results:s.trainer.results,
      tick:s.tickPosition,timeline:s.playbackTimeline};
    // Hold a real replacement at its final render callback, then supersede it.
    const Native=window.alphaTab.AlphaTabApi;
    window.alphaTab.AlphaTabApi=class extends Native {
      constructor(...args){
        super(...args);
        window.alphaTab.AlphaTabApi=Native;
        this.postRenderFinished.trigger=()=>{window.waitingForRender=true;};
      }
      destroy(){window.disposed=true;super.destroy();}
    };
  });
  const picker=page.locator('#score-file-input');
  await picker.setInputFiles(require('node:path').resolve(__dirname,'../assets/demos/easy-chords.gp'));
  await page.waitForFunction(()=>window.waitingForRender);
  const alert=page.waitForEvent('dialog');
  const loading=picker.setInputFiles({name:'invalid.mid',mimeType:'audio/midi',buffer:Buffer.from('broken')});
  await (await alert).dismiss();
  await loading;
  assert(await page.evaluate(async()=>{
    const host=await import('/js/alphatab-host.js');
    return window.disposed && !document.querySelector('.score-load-stage') &&
      original.api===host.getAlphaTabApi() && original.file===s.currentScoreFile &&
      original.results===s.trainer.results && s.trainer.results.missed>0 &&
      original.tick===s.tickPosition && original.timeline===s.playbackTimeline;
  }));
  await page.click('#btn-practice');
  await page.check('#listen-only');
  await page.check('input[name=practice-mode][value=wait]');
  assert(await page.evaluate(()=>!s.listenOnly && s.mode==='wait'));
  assert(!await page.isVisible('#listen-only'));
  await page.check('input[name=practice-mode][value=realtime]');
  await page.check('#listen-only');
  await escape();
}

async function checkReplacement(page) {
  await page.click('#btn-media-sync');
  await page.locator('#media-file').setInputFiles({name:'sync-test.wav',mimeType:'audio/wav',buffer:recording()});
  await page.waitForFunction(()=>s.media.preview && s.playerReady);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>document.querySelector('#media-point-list').firstElementChild.click());
  await page.locator('#media-point-time').fill('1.038');
  await page.click('#media-add-point');
  await page.waitForFunction(()=>s.media.points[0].millisecondOffset===1038);
  await page.click('#media-close-editor');
  await page.waitForSelector('#media-unsaved');
  await page.setViewportSize({width:390,height:844});
  await page.waitForSelector('#media-unsaved-more');
  await page.click('#btn-more');
  assert(await page.isVisible('#media-unsaved-menu'));
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:1366,height:768});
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
  await page.evaluate(()=>{
    const Native=window.alphaTab.AlphaTabApi;
    window.alphaTab.AlphaTabApi=class extends Native {
      constructor(...args){
        super(...args);
        window.alphaTab.AlphaTabApi=Native;
        this.postRenderFinished.on(()=>{
          window.renderedTitle=this.score?.title;
          this.error.trigger(new Error('Injected late render failure'));
        });
      }
      destroy(){window.failedPlayerDisposed=true;super.destroy();}
    };
  });
  await next.click();
  await page.waitForFunction(()=>document.querySelector('#demo-score-status').textContent.includes('Injected late render failure'));
  assert(await intact());
  assert(!await page.isVisible('#media-replace'));
  assert(await page.evaluate(async()=>{
    const host=await import('/js/alphatab-host.js');
    return window.renderedTitle==='Easy chords' && window.failedPlayerDisposed &&
      original.api===host.getAlphaTabApi() && original.file===s.currentScoreFile &&
      !document.querySelector('.score-load-stage') && !document.querySelector('#media-undo').disabled;
  }));
  await next.click();
  await page.waitForSelector('#media-replace[open]');
  assert(await page.evaluate(()=>document.activeElement.value==='cancel'));
  await page.keyboard.press('Escape');
  await page.waitForSelector('.score-load-stage',{state:'detached'});
  assert(await intact());
  await next.click();
  await page.click('#media-replace [value="save"]');
  await page.waitForFunction(()=>s.playerReady && s.score?.title==='Easy chords');
  assert.equal(await page.locator('#alphatab-container').count(),1);
  assert.equal(await page.locator('.score-load-stage').count(),0);
  assert(await page.evaluate(()=>!s.listenOnly && !s.media.preview));
  assert(!await page.isVisible('#media-unsaved'));
  const saved=await page.evaluate(async()=>{
    const {LibraryStore}=await import('/js/library-store.js');
    return (await new LibraryStore().listProfiles()).map(p=>p.points[0].millisecondOffset);
  });
  assert.deepEqual(saved,[1038]);
  await page.keyboard.press('Escape');
  await page.click('#play-pause-button');
  await page.waitForFunction(()=>s.isPlaying && s.tickPosition>300 && s.timePositionMs>0);
  await page.click('#play-pause-button');
  await page.waitForFunction(()=>!s.isPlaying);
  assert(await page.evaluate(async()=>{
    const host=await import('/js/alphatab-host.js');
    const api=host.getAlphaTabApi();
    return api!==original.api && api.score===s.score && api.boundsLookup &&
      s.currentScoreFile.fileName==='easy-chords.gp' && s.expectedEvents.length>0;
  }));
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
    await checkWelcome(page);
    await checkListening(page);
    await checkReplacement(page);
    assert.deepEqual(errors,[]);
    console.log('PASS welcome shortcuts, MIDI status, listening, results, superseded load, failed render, cancel and saving sync before switching scores');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
