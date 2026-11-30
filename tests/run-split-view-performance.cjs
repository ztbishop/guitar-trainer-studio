// Run with the Arirang folder export and its matching local MP4 as arguments.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer} = require('../local-web-server.cjs');

async function sample(page, milliseconds) {
  return page.evaluate(duration => new Promise(resolve => {
    const video = document.getElementById('media-video');
    const before = video.getVideoPlaybackQuality();
    const startTime = video.currentTime, intervals = [], pages = new Set();
    let previous, start, livePdf = false, nativeScroll = false;
    const notation = document.getElementById('alphatab-wrapper'), initialScroll = notation.scrollTop;
    function frame(time) {
      if (previous !== undefined) intervals.push(time - previous);
      start ??= time;
      previous = time;
      if (!document.getElementById('pdf-view').hidden) {
        const current = document.querySelector('#pdf-pages .pdf-box.current');
        if (current) pages.add(current.closest('[data-page]').dataset.page);
        livePdf ||= Boolean(current?.querySelector('.pdf-beat-mark.live'));
      }
      nativeScroll ||= Math.abs(notation.scrollTop - initialScroll) > 8;
      if (time - start < duration) return requestAnimationFrame(frame);
      const after = video.getVideoPlaybackQuality();
      intervals.sort((a,b)=>a-b);
      resolve({
        elapsedMs:Math.round(time-start), videoSeconds:+(video.currentTime-startTime).toFixed(2),
        videoFrames:after.totalVideoFrames-before.totalVideoFrames,
        droppedFrames:after.droppedVideoFrames-before.droppedVideoFrames,
        p95FrameMs:+intervals[Math.floor(intervals.length*.95)].toFixed(1),
        maxFrameMs:+intervals.at(-1).toFixed(1), pages:[...pages], livePdf, nativeScroll,
        rasterMiB:+([...document.querySelectorAll('#pdf-pages canvas')].reduce((sum,c)=>sum+4*c.width*c.height,0)/1048576).toFixed(1)
      });
    }
    requestAnimationFrame(frame);
  }), milliseconds);
}

(async()=>{
  const [exportFile, videoFile] = process.argv.slice(2);
  const backup = JSON.parse(fs.readFileSync(exportFile));
  const server = createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome'});
    const page = await browser.newPage({viewport:{width:3440,height:1440}});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{window.showOpenFilePicker=undefined;});
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.evaluate(async data=>new (await import('/js/library-store.js')).LibraryStore().merge(data),backup);
    await page.reload();
    await page.locator('#btn-scores').click();
    await page.locator('.library-score-open').click();
    const chooser = page.waitForEvent('filechooser');
    await page.locator('#media-reconnect').click();
    await (await chooser).setFiles(videoFile);
    await page.evaluate(async()=>{window.sessionState=(await import('/js/app-state.js')).AppState;});
    await page.waitForFunction(()=>!document.getElementById('media-listen').disabled);
    if (!await page.evaluate(()=>sessionState.media.preview)) await page.locator('#media-listen').click();
    await page.waitForFunction(()=>sessionState.media.preview && sessionState.media.points?.length===236 && sessionState.playerReady);
    assert.equal(await page.locator('#pdf-pages [data-measure]').count(),145);
    await page.locator('#count-in-on-play').evaluate(el=>{if(el.checked)el.click();});
    const choose = async mode=>{
      await page.locator('#pdf-view-button').click();
      await page.locator('#pdf-view-menu [data-view="'+mode+'"]').click();
    };
    const play = page.locator('#play-pause-button');
    const lastOnPageOne = page.locator('#pdf-pages [data-page="1"] [data-measure]').last();
    for (const mode of ['notation','pdf','split','split','pdf','notation']) {
      await choose('pdf');
      await lastOnPageOne.click();
      await choose(mode);
      await page.waitForTimeout(750);
      await play.click();
      await page.waitForFunction(()=>sessionState.isPlaying && !document.querySelector('#media-video').paused);
      const result = await sample(page,8000);
      console.log(mode,JSON.stringify(result));
      assert.ok(result.videoSeconds>7.5 && result.videoFrames>0);
      if (mode!=='notation') assert.ok(result.livePdf && result.pages.length>=2);
      await play.click();
      await page.waitForFunction(()=>!sessionState.isPlaying);
    }
    await choose('split');
    await play.click();
    const divider = page.locator('#pdf-divider'), rect = await divider.boundingBox();
    const recording = sample(page,4000);
    await page.mouse.move(rect.x+6,rect.y+70);
    await page.mouse.down();await page.mouse.move(rect.x+220,rect.y+70,{steps:45});await page.mouse.up();
    const resize = await recording;
    console.log('resize',JSON.stringify(resize));
    assert.ok(resize.videoSeconds>3.5 && Number(await divider.getAttribute('aria-valuenow'))>50);
    const hasMarks = () => Boolean(document.querySelector('.notation-feedback-overlay [data-state="missed"]')
      && document.querySelector('#pdf-pages .pdf-beat-mark.wrong:not(.live)'));
    await page.waitForFunction(hasMarks);
    const beforeSwitch = await page.locator('#media-video').evaluate(el=>el.currentTime);
    await choose('pdf');
    const zoom=page.getByRole('slider',{name:/PDF zoom/});
    await zoom.focus();await zoom.press('End');
    await choose('split');
    assert.equal(await zoom.inputValue(),'200');
    assert.equal(await page.locator('#score-zoom').inputValue(),'100');
    assert.ok(await page.locator('#media-video').evaluate((el,from)=>!el.paused && el.currentTime>from,beforeSwitch));
    await play.click();
    const first = Number(await lastOnPageOne.getAttribute('data-measure'));
    const loopField = async (id,value)=>page.locator(id).evaluate((el,v)=>{
      el.value=v;el.dispatchEvent(new Event('change'));
    },String(value));
    await page.locator('#practice-loop-enabled').evaluate(el=>el.click());
    await loopField('#practice-loop-start',first);
    await loopField('#practice-loop-end',first+1);
    await page.locator('#stop-button').click();
    await page.waitForFunction(()=>document.querySelector('.loop-shading-overlay rect') && document.querySelector('#pdf-pages .outside-loop'));
    await play.click();
    const currentBox = n=>document.querySelector('#pdf-pages .pdf-box.current')?.dataset.measure===String(n);
    await page.waitForFunction(currentBox,first+1);
    await page.waitForFunction(currentBox,first);
    assert.ok(await page.evaluate(()=>sessionState.isPlaying));
    console.log('Both panes showed retained misses and loop shading. At 200% PDF zoom the loop returned from measure '+(first+1)+' to '+first+'.');
    assert.deepEqual(errors,[]);
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
