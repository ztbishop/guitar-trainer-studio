// Exercise score replacement, native playback ranges and the paused cursor in a fresh profile.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');

(async()=>{
  const {repeatFixture,longLoopFixture}=await import('./media-repeat-fixtures.js');
  const repeat=repeatFixture().bytes,long=longLoopFixture();
  const server=createAppServer();let browser;
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page=await browser.newPage({viewport:{width:1418,height:720}}),errors=[];
    page.on('pageerror',error=>errors.push(error.stack||error.message));
    page.setDefaultTimeout(9000);
    async function start() {
      await page.goto('http://127.0.0.1:'+server.address().port);
      await page.locator('#fretboard-content svg').waitFor();
      await page.evaluate(async()=>{
        window.s=(await import('./js/app-state.js')).AppState;
        window.h=await import('./js/alphatab-host.js');
      });
    }
    async function open(name,bytes) {
      await page.evaluate(()=>{window.previous=s.currentScoreFile;});
      await page.locator('#score-file-input').setInputFiles({name,mimeType:'application/octet-stream',buffer:Buffer.from(bytes)});
      await page.waitForFunction(()=>s.currentScoreFile && s.currentScoreFile!==previous && s.playerReady && s.expectedEvents.length);
    }
    const edit=(first,last,enabled)=>page.evaluate(({first,last,enabled})=>{
      for(const [id,value] of [['practice-loop-start',first],['practice-loop-end',last],['practice-loop-enabled',enabled]]) {
        if(value===undefined)continue;
        const input=document.getElementById(id);
        if(typeof value==='boolean')input.checked=value;else input.value=value;
        input.dispatchEvent(new Event('change'));
      }
    },{first,last,enabled});
    const snapshot=()=>page.evaluate(()=>{
      const loop=s.practiceLoop,api=h.getAlphaTabApi();
      return [loop.startIndex+1,loop.endIndex+1,loop.enabled,Boolean(api.playbackRange),s.expectedEvents.length,
        s.isPlaying,s.countInActive,loop.countIn,Boolean(loop.speedTraining)];
    });
    const counts=()=>page.evaluate(()=>[s.countInOnPlay,s.countInOnResume,s.countInAfterBreak,s.practiceLoop.countIn]);
    await start();
    await open('one.gp',repeat);
    assert.deepEqual(await counts(),[true,true,true,false]);
    await page.evaluate(()=>{for(const id of ['count-in-on-resume','count-in-after-break'])document.getElementById(id).click();});
    await edit(3,4,true);
    assert.equal(await page.locator('#loop-count-in').isChecked(),false,'first use has no repeat count');
    await page.evaluate(()=>document.getElementById('loop-count-in').click());
    assert(await page.evaluate(()=>s.practiceLoop.countIn));
    await open('one.gp',long);
    assert.deepEqual(await counts(),[true,false,false,true],'all count-ins belong to the app across different scores');
    assert.deepEqual(await snapshot(),[1,48,false,false,48,false,false,true,false]);
    await edit(40,42);
    await start();
    await open('renamed.gp',repeat);
    assert.deepEqual(await counts(),[true,false,false,true],'count-ins persist after reload independent of the saved loop');
    assert.deepEqual(await snapshot(),[3,4,true,true,2,false,false,true,false]);
    assert.match(await page.locator('#loop-enabled-notice').textContent(),/restored.*3–4/);
    await page.waitForFunction(()=>Math.abs(s.tickPosition-s.playbackTimeline.measures[2].startTick)<3);
    assert.equal(await page.evaluate(()=>s.playbackTimeline.measures[s.practiceLoop.startIndex].occurrence),2);
    assert(await page.locator('#loop-count-in').isChecked(),'reload preserves the count independently of range');
    await page.evaluate(()=>document.getElementById('loop-count-in').click());
    await edit(undefined,undefined,false);
    await open('long.gp',long);
    assert.deepEqual(await snapshot(),[40,42,false,false,48,false,false,false,false]);
    await edit(undefined,undefined,true);
    await open('repeat.gp',repeat);
    assert.deepEqual(await snapshot(),[3,4,false,false,5,false,false,false,false]);
    await open('long.gp',long);
    assert.deepEqual(await snapshot(),[40,42,true,true,3,false,false,false,false]);
    const visible=()=>page.waitForFunction(()=>{
      const a=document.querySelector('#alphatab-wrapper').getBoundingClientRect();
      const b=document.querySelector('.at-cursor-beat').getBoundingClientRect();
      return b.height>0 && b.top>=a.top-2 && b.bottom<=a.bottom+2 && Math.abs(s.tickPosition-s.practiceLoop.range.startTick)<3;
    });
    await visible();
    await page.evaluate(()=>document.querySelector('#score-auto-scroll').click());
    await start();
    await open('long.gp',long);
    assert.deepEqual(await snapshot(),[40,42,true,true,3,false,false,false,false]);
    assert.equal(await page.evaluate(()=>s.ui.autoScroll),false);
    await visible();
    await open('repeated.gp',repeat);
    await page.evaluate(async()=>{
      const {LibraryStore}=await import('./js/library-store.js');
      const store=new LibraryStore();
      const data=await store.backup();
      data.practice.history=[{at:Date.now(),title:'Repeated exercise',track:'Guitar',mode:'realtime',loop:'',
        speed:100,correct:4,wrong:1,missed:0,accuracy:80,scoreHash:s.currentScoreFile.hash,
        trackId:String(s.practiceTrackId),steps:5,suggestions:[{startIndex:2,endIndex:4}]}];
      await store.merge(data);
    });
    await page.click('#btn-tempo');
    await page.fill('#playback-speed-percent','80');
    await page.press('#playback-speed-percent','Enter');
    await page.keyboard.press('Escape');
    await page.click('#btn-practice');
    await page.click('#practice-history summary');
    await page.click('#practice-history-list button');
    await page.waitForFunction(()=>s.practiceLoop.beforeReview && Math.abs(s.tickPosition-s.playbackTimeline.measures[2].startTick)<3);
    assert.equal(await page.evaluate(()=>s.playbackSpeed),0.8);
    assert.deepEqual(await snapshot(),[3,5,true,true,3,false,false,false,false]);
    assert.equal(await page.evaluate(()=>s.expectedEvents[0].occurrence),2);
    await start();
    await open('repeated.gp',repeat);
    assert.deepEqual(await snapshot(),[3,4,false,false,5,false,false,false,false]);
    assert.deepEqual(errors,[]);
    console.log('PASS shared loop count, per-score Loop on/off, repeat visit, rename, reload, different content, native range, targets and distant cursor');
  } finally {await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
