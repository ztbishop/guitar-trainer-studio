// Disposable Chrome profile and two measures of synthetic MIDI.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');

async function exercise(page) {
  const click=id=>page.locator('#'+id).click();
  const escape=()=>page.keyboard.press('Escape');
  const history=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gts.practiceHistory.v1')||'[]'));
  const track=[];
  for(let pitch=60;pitch<68;pitch++)track.push(0,0x90,pitch,96,96,0x80,pitch,0);
  track.push(0,0xff,0x2f,0);
  const midi=Buffer.concat([Buffer.from('MThd'),Buffer.from([0,0,0,6,0,0,0,1,0,96]),
    Buffer.from('MTrk'),Buffer.from([0,0,0,track.length]),Buffer.from(track)]);
  await page.waitForSelector('#fretboard-content svg');
  await page.evaluate(async()=>{window.s=(await import('/js/app-state.js')).AppState;});
  await page.locator('#score-file-input').setInputFiles({name:'Short exercise.mid',mimeType:'audio/midi',buffer:midi});
  await page.waitForFunction(()=>s.playerReady && s.expectedEvents.length===8);
  await click('btn-options');
  await page.selectOption('#midi-input-select','test');
  await escape();
  await click('btn-tempo');
  await page.uncheck('#count-in-on-play');
  await escape();
  const play=()=>click('play-pause-button');
  async function resetAndPlay(loop=false) {
    const before=await history();
    await click('practice-status');
    assert.equal(await page.textContent('#practice-reset'),loop?'Reset loop':'Reset score');
    await click('practice-reset');
    assert(!await page.isVisible('#results-popup'));
    await page.waitForFunction(()=>!s.isPlaying && !s.countInActive &&
      Math.abs(s.tickPosition-(s.practiceLoop.range?.startTick??0))<3 && !s.trainer.sessionStarted &&
      (s.mode!=='wait'||s.waitTrainer.phase==='idle'));
    assert(await page.evaluate(()=>document.activeElement.id==='play-pause-button'));
    assert.deepEqual(await history(),before,'Reset leaves saved history intact');
    await play();
    assert(!await page.evaluate(()=>s.countInActive),'starting after Reset follows Play');
  }
  await play();
  await page.waitForFunction(()=>s.isPlaying && s.tickPosition>2200);
  await play();
  await page.waitForFunction(()=>!s.isPlaying);
  await play();
  assert(await page.evaluate(()=>s.countInActive),'Resume counts even with Play disabled');
  await resetAndPlay();
  await page.waitForFunction(()=>s.isPlaying && s.tickPosition<1800 && !s.trainer.results.missed);
  await page.evaluate(()=>send(32));
  await page.waitForFunction(()=>!s.isPlaying && s.trainer.sessionCompleted);
  let rows=await history();
  assert.deepEqual(rows.map(r=>[r.mode,r.wrong,r.missed,r.accuracy]),[['realtime',1,8,0]]);
  await resetAndPlay();
  await page.waitForFunction(()=>s.isPlaying && !s.trainer.results.wrong);
  await click('stop-button');
  await click('btn-looper');
  await click('loop-start-up');
  await page.check('#practice-loop-enabled');
  await escape();
  await play();
  await page.waitForFunction(()=>s.isPlaying && s.tickPosition>=s.practiceLoop.range.startTick);
  await page.evaluate(()=>send(64));
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('gts.practiceHistory.v1')).length===2);
  await click('stop-button');
  rows=await history();
  assert.equal(rows[0].mode,'realtime');
  assert.equal(rows[0].loop,'2–2');
  await click('btn-practice');
  await page.check('[name=practice-mode][value=wait]');
  await escape();
  await play();
  const answer=async pitch=>{
    await page.waitForFunction(p=>s.waitTrainer.phase==='waiting' && s.waitTrainer.currentEvent.pitches.includes(p),pitch);
    await page.evaluate(p=>send(p),pitch);
  };
  await answer(64);
  await page.waitForFunction(()=>s.waitTrainer.phase==='waiting');
  await play();
  await page.waitForFunction(()=>s.waitTrainer.phase==='paused');
  await play();
  assert(await page.evaluate(()=>s.countInActive),'Wait Resume counts independently of Play and loop');
  await resetAndPlay(true);
  for(let p=64;p<68;p++)await answer(p);
  await page.waitForFunction(()=>s.waitTrainer.pass===2);
  await click('stop-button');
  rows=await history();
  assert.deepEqual(rows.map(r=>[r.mode,r.loop]),[['wait','2–2'],['realtime','2–2'],['realtime','']]);
  assert.equal(rows[0].correct,4);
  assert.deepEqual(rows[2].suggestions,[{startIndex:0,endIndex:1}]);
  const savedLoop=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gts.scoreLoop.v1.'+s.currentScoreFile.hash)));
  const saved=await savedLoop();
  await click('btn-practice');
  await page.locator('#practice-history summary').click();
  await page.locator('#practice-history-list li').last().locator('button').click();
  await page.waitForFunction(()=>s.practiceLoop.beforeReview && s.tickPosition<3);
  assert(await page.evaluate(()=>s.mode==='wait' && !s.isPlaying && !s.countInActive && s.practiceLoop.startIndex===0));
  assert.deepEqual(await savedLoop(),saved);
  await click('btn-looper');
  await click('undo-suggestion');
  assert(await page.evaluate(()=>!s.practiceLoop.beforeReview && s.practiceLoop.startIndex===1 && s.practiceLoop.enabled));
  await escape();
  await page.locator('#score-file-input').setInputFiles('assets/demos/easy-chords.gp');
  await page.waitForFunction(()=>s.playerReady && s.score.title==='Easy chords');
  assert.deepEqual(await history(),rows);
  await page.reload();
  await page.waitForSelector('#fretboard-content svg');
  await page.setViewportSize({width:320,height:740});
  await click('btn-practice');
  await page.locator('#practice-history summary').click();
  await page.waitForSelector('#practice-history-list li');
  assert.equal(await page.locator('#practice-history-list li').count(),3);
  assert(await page.locator('#practice-history-list li').last().locator('button').isDisabled());
  assert(await page.locator('#practice-popup').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  page.once('dialog',d=>d.dismiss());
  await click('practice-history-clear');
  assert.deepEqual(await history(),rows);
  page.once('dialog',d=>d.accept());
  await click('practice-history-clear');
  assert.deepEqual(await history(),[]);
  assert(!await page.isVisible('#practice-history-clear'));
  assert(await page.isVisible('#practice-history-empty'));
}

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page=await browser.newPage({viewport:{width:1366,height:850}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(9000);
    await page.addInitScript(()=>{
      const input={id:'test',state:'connected',name:'Simulated',type:'input',manufacturer:'Test',
        addEventListener(_,cb){this.cb=cb;},removeEventListener(){},async close(){}};
      window.send=n=>{
        for(const type of [0x90,0x80])input.cb({data:new Uint8Array([type,n,100]),timeStamp:performance.now()});
      };
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    await exercise(page);
    assert.deepEqual(errors,[]);
    console.log('PASS Reset score and Reset loop, graded history, score switch, reload, mobile and clear');
  }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
