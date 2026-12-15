// Isolated browser storage, bundled demos and simulated MIDI only.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');

async function checkReview(page) {
  const click=id=>page.locator('#'+id).click();
  const escape=()=>page.keyboard.press('Escape');
  const text=id=>page.locator('#'+id).textContent();
  const review=()=>page.evaluate(()=>['practice-result-score','practice-result-summary','practice-result-measures',
    'practice-result-history','practice-result-context','result-correct','result-wrong','result-missed'].map(id=>
    document.getElementById(id).textContent));
  const play=()=>click('play-pause-button');
  const pausedRealtime=async()=>{
    await play();
    await page.waitForFunction(()=>s.isPlaying && s.trainer.results?.missed>0);
    await play();
    await page.waitForFunction(()=>!s.isPlaying && !document.getElementById('practice-results').hidden);
  };
  const beat=bar=>page.evaluate(index=>{
    const atom=api.score.tracks[0].staves[0].bars[index].voices[0].beats[0];
    const bounds=api.boundsLookup.findBeat(atom).realBounds;
    const origin=document.getElementById('alphatab-container').getBoundingClientRect();
    return [origin.left+bounds.x+bounds.w/2,origin.top+bounds.y+bounds.h/2];
  },bar);
  const prior=async expected=>{
    await page.waitForFunction(()=>document.getElementById('practice-result-title').textContent==='Previous results');
    assert(await page.locator('#practice-retry').evaluate(button=>button.hidden),'no retry of the previous passage after seeking');
    assert.deepEqual(await review(),expected);
    assert.equal(await text('toolbar-score-value'),'—');
    assert.equal(await text('trainer-error-history'),'');
  };
  const cleared=async()=>{
    assert.equal(await text('practice-result-measures'),'');
    assert.equal(await text('practice-result-history'),'');
    assert.equal(await page.locator('#practice-results').evaluate(el=>el.hidden),true);
  };

  await click('start-demo');
  await page.waitForFunction(()=>s.playerReady && api.boundsLookup?.isFinished);
  await click('btn-options');
  await page.selectOption('#midi-input-select','test');
  await escape();
  await click('btn-practice');
  await page.click('#practice-count-in > summary');
  await page.uncheck('#count-in-on-play');
  await escape();
  await pausedRealtime();
  const first=await review();
  assert.equal(first[0],'0%');
  assert.match(first[2],/Measures to review/);
  await page.mouse.click(...await beat(1));
  await page.waitForFunction(()=>!s.trainer.sessionStarted);
  await prior(first);
  await page.mouse.move(...await beat(0));
  await page.mouse.down();
  await page.mouse.move(...await beat(1),{steps:8});
  await page.mouse.up();
  await page.waitForFunction(()=>s.practiceLoop.enabled);
  await prior(first);
  await page.setViewportSize({width:375,height:812});
  await click('btn-practice');
  await page.locator('#practice-context').waitFor();
  assert.match(await text('practice-context'),/Realtime · Tempo 100% · \d+ BPM · Loop 1–2/);
  assert(await page.locator('#practice-popup').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await click('practice-status');
  assert(await page.isVisible('#practice-previous-hint'));
  assert(await page.isVisible('#status-loop'));
  assert.match(await text('tempo-label'),/100% · \d+ BPM/);
  assert(await page.locator('#results-popup').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gts.scoreLoop.v1.'+s.currentScoreFile.hash)));
  const original=await stored();
  await page.locator('#result-suggestions button').first().click();
  assert(!await page.isVisible('#results-popup'));
  assert(await page.evaluate(()=>s.practiceLoop.beforeReview && !s.isPlaying && !s.countInActive &&
    s.playbackSpeed===1 && s.mode==='realtime' && document.activeElement.id==='play-pause-button'));
  assert.deepEqual(await stored(),original);
  await click('btn-more');
  await click('more-loop-shortcut');
  await click('loop-end-up');
  assert.deepEqual(await stored(),original);
  await click('save-suggestion');
  assert.equal((await stored()).endIndex,2);
  await click('loop-end-down');
  await escape();
  await click('btn-practice');
  await click('new-attempt-here');
  await cleared();
  await escape();
  await page.setViewportSize({width:1366,height:850});
  await page.locator('#status-loop').waitFor({state:'hidden'});
  assert.match(await text('btn-looper'),/Loop 1–2 ▾/);
  await click('btn-looper');
  await page.uncheck('#practice-loop-enabled');
  await escape();
  await pausedRealtime();
  const paused=await review();
  await click('fretboard-next');
  await prior(paused);
  await click('stop-button');
  await cleared();

  const lastBar=await page.evaluate(()=>s.playbackTimeline.measures.length-1);
  await page.mouse.click(...await beat(lastBar));
  await page.waitForFunction(()=>s.tickPosition>=s.playbackTimeline.measures.at(-1).startTick-2);
  await play();
  await page.waitForFunction(()=>!s.isPlaying && s.trainer.sessionCompleted);
  const finished=await review();
  assert.match(finished[1],/Missed [1-9]/);
  await page.mouse.click(...await beat(1));
  await prior(finished);
  await click('btn-practice');
  await page.check('[name=practice-mode][value=wait]');
  await cleared();
  await escape();
  await click('stop-button');
  const pausedWait=async()=>{
    await play();
    await page.waitForFunction(()=>s.waitTrainer.phase==='waiting');
    await page.evaluate(()=>{
      const target=s.waitTrainer.currentEvent.pitches[0];
      sendNote(target+1);
      sendNote(target);
    });
    await page.waitForFunction(()=>s.waitTrainer.results.correct>0 && s.waitTrainer.phase==='waiting');
    await play();
    await page.waitForFunction(()=>s.waitTrainer.phase==='paused');
  };
  await pausedWait();
  const second=await review();
  assert.match(second[3],/measure 1/);
  await page.mouse.click(...await beat(1));
  await prior(second);
  await click('fretboard-next');
  await prior(second);
  await play();
  await page.waitForFunction(()=>s.waitTrainer.phase==='waiting');
  await cleared();
  assert.equal(await page.evaluate(()=>s.waitTrainer.results.wrong),0);
  await click('stop-button');
  await pausedWait();
  await click('fretboard-next');
  await prior(second);
  await click('btn-practice');
  await page.check('[name=wait-chord-mode][value=together]');
  await cleared();
  await escape();
  await click('stop-button');
  await pausedWait();
  await click('fretboard-next');
  await prior(second);
  await page.locator('#score-file-input').setInputFiles('assets/demos/easy-chords.gp');
  await page.waitForFunction(()=>s.playerReady && s.score.title==='Easy chords');
  await cleared();
  await page.setViewportSize({width:320,height:800});
  await click('btn-practice');
  assert.match(await text('practice-context'),/Wait · Tempo 100% · \d+ BPM · Loop off/);
  assert(await page.locator('#practice-popup').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
}

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page=await browser.newPage({viewport:{width:1366,height:850}}),errors=[];
    page.setDefaultTimeout(9000);
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{
      const input={id:'test',state:'connected',name:'Test',type:'input',manufacturer:'Test',
        addEventListener(_,cb){this.cb=cb;},removeEventListener(){},async close(){}};
      window.sendNote=n=>{
        for(const type of [0x90,0x80])input.cb({data:new Uint8Array([type,n,100]),timeStamp:performance.now()});
      };
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.waitForSelector('#fretboard-content svg');
    await page.evaluate(async()=>{
      window.s=(await import('/js/app-state.js')).AppState;
      window.api=(await import('/js/alphatab-host.js')).getAlphaTabApi();
    });
    await checkReview(page);
    assert.deepEqual(errors,[]);
    console.log('PASS Realtime and Wait review, native seek and drag, phone summary, retry, reset and clearing');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
