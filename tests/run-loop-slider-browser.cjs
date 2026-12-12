// Native range controls and the real player in an isolated Chrome profile.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');

(async()=>{
  const {longLoopFixture}=await import('./media-repeat-fixtures.js');
  const server=createAppServer();let browser;
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true}),errors=[];
    page.on('pageerror',e=>errors.push(e.stack || e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.locator('#fretboard-content svg').waitFor();
    await page.locator('#score-file-input').setInputFiles({name:'drag.gp',mimeType:'application/octet-stream',buffer:Buffer.from(longLoopFixture())});
    await page.waitForFunction(async()=>{
      window.s=(await import('./js/app-state.js')).AppState;
      return s.currentScoreFile?.fileName==='drag.gp' && s.playerReady && s.expectedEvents.length===48;
    });
    await page.locator('#btn-looper').click();
    await page.locator('#practice-loop-enabled').check();
    await page.keyboard.press('Escape');
    await page.locator('#play-pause-button').click();
    await page.waitForFunction(()=>s.isPlaying && !s.countInActive && s.tickPosition>50);
    await page.locator('#btn-looper').click();
    await page.evaluate(()=>{
      // Applying the range replaces practiceLoop, including a full reset of
      // targets. Count replacements to catch duplicate native change events.
      let loop=s.practiceLoop;
      window.applied=[];
      Object.defineProperty(s,'practiceLoop',{get(){return loop;},set(value){loop=value;applied.push([value.startIndex,value.endIndex]);}});
      window.eventsBefore=s.expectedEvents;
    });
    const start=page.locator('#loop-start-slider'),end=page.locator('#loop-end-slider');
    const a=await start.boundingBox(),b=await end.boundingBox();
    const y=a.y+a.height/2;
    await page.mouse.move(a.x+9,y);await page.mouse.down();
    await page.mouse.move(a.x+a.width*.48,y,{steps:15});
    const draft=Number(await start.inputValue());
    assert(draft>2 && draft<47);
    assert.equal(await page.locator('#practice-loop-start').inputValue(),String(draft));
    assert(await page.evaluate(()=>s.isPlaying && eventsBefore===s.expectedEvents && applied.length===0));
    await page.mouse.move(a.x+a.width*.48,y-60);
    await page.mouse.up();
    await page.waitForFunction(()=>!s.isPlaying);
    assert.deepEqual(await page.evaluate(()=>applied),[[draft-1,47]]);
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:x?[{x,y:b.y+b.height/2}]:[]});
    for(const finish of ['Cancel','End']) {
      await touch('Start',b.x+b.width-10);
      await touch('Move',b.x+b.width*.87);
      await touch('Move',b.x+b.width*.70);
      const next=Number(await end.inputValue());
      assert(next>draft && next<47);
      assert.equal(await page.locator('#practice-loop-end').inputValue(),String(next));
      assert.equal(await page.evaluate(()=>applied.length),1);
      await touch(finish);
      if(finish==='Cancel'){
        assert.equal(await end.inputValue(),'48');
        assert.equal(await page.evaluate(()=>applied.length),1);
      } else assert.deepEqual(await page.evaluate(()=>applied.at(1)),[draft-1,next-1]);
    }
    await end.press('ArrowRight');
    assert.equal(await page.evaluate(()=>applied.length),3);
    assert(await page.evaluate(()=>applied[2][1]===applied[1][1]+1));
    assert.deepEqual(errors,[]);
    console.log('PASS active loop preview, mouse release outside the slider, touch cancel and release, keyboard step');
  } finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
