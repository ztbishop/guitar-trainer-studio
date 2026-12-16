// Real native worker/cursor in isolated Chrome; no owner storage or MIDI.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
  const server=createAppServer();let browser;
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    browser=await chromium.launch({headless:true,channel:'chrome'});
    const page=await browser.newPage({viewport:{width:800,height:600}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    // The shorter multistring fixture can fit on one system, with its cursor
    // already visible at the bottom. Exercise a real move between systems.
    await page.locator('#score-file-input').setInputFiles(path.join(__dirname,'../assets/demos/gentle-picking.gp'));
    await page.evaluate(async()=>{
      window.resetHost=await import('./js/alphatab-host.js');
      window.resetState=(await import('./js/app-state.js')).AppState;
    });
    await page.waitForFunction(()=>!document.body.inert && resetState.playerReady &&
      resetState.playbackTimeline && resetHost.getAlphaTabApi()?.boundsLookup?.isFinished);
    await page.evaluate(()=>{
      const api=resetHost.getAlphaTabApi();
      window.initialBounds=api.boundsLookup;
      const c=document.querySelector('#score-zoom');c.value='150';c.dispatchEvent(new Event('input'));c.dispatchEvent(new Event('change'));
    });
    await page.waitForFunction(()=>{
      const bounds=resetHost.getAlphaTabApi().boundsLookup;
      return resetState.ui.zoomPercent===150 && bounds!==initialBounds && bounds?.isFinished;
    });
    for(const follow of [true,false]) {
      await page.evaluate(follow=>{const c=document.querySelector('#score-auto-scroll');c.checked=follow;c.dispatchEvent(new Event('change'));},follow);
      await page.evaluate(()=>{const api=resetHost.getAlphaTabApi();api.tickPosition=resetState.playbackTimeline.measures.at(-1).startTick;});
      await page.waitForTimeout(500);
      const before=await page.evaluate(()=>{const w=document.querySelector('#alphatab-wrapper');w.scrollTop=w.scrollHeight;return w.scrollTop;});
      assert(before>await page.locator('#alphatab-wrapper').evaluate(el=>el.clientHeight),'fixture must scroll more than one viewport');
      await page.locator('#stop-button').click();
      await page.waitForFunction(()=>resetState.tickPosition<3 && !resetState.isPlaying);
      await page.waitForTimeout(500);
      const after=await page.evaluate(()=>document.querySelector('#alphatab-wrapper').scrollTop);
      if(follow){
        assert(after<before-10,'Reset reveals the beginning without Play');
        assert(await page.evaluate(()=>{const w=document.querySelector('#alphatab-wrapper').getBoundingClientRect(),c=document.querySelector('.at-cursor-beat').getBoundingClientRect();return c.top>=w.top-2 && c.top<w.bottom;}),'reset cursor is visible');
      }
      else assert(Math.abs(after-before)<2,'Reset preserves viewport with auto-scroll off');
    }
    assert.deepEqual(errors,[]);console.log('PASS native Reset reveals immediately; auto-scroll off retains viewport; playback stays paused');
  } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
