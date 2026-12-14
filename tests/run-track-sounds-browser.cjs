const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({headless:true,channel:'chrome'});
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[],bankRequests=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',request=>{
      if(/\.sf[23]$/.test(request.url()))bankRequests.push(new URL(request.url()).pathname);
    });
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.locator('#btn-more').click();
    const tempo=page.locator('[data-launch-panel="tempo-popup"]'),loop=page.locator('#more-loop-shortcut');
    for(const width of [1440,390,1440]) {
      await page.setViewportSize({width,height:900});
      const state=width===390?'visible':'hidden';
      await tempo.waitFor({state});await loop.waitFor({state});
      assert.equal(await page.locator('#btn-tempo').isVisible(),width!==390);
      assert.equal(await page.locator('#btn-looper').isVisible(),width!==390);
      assert(await page.locator('[data-launch-panel="audio-popup"]').isVisible());
      if(width===390) {
        await loop.click();await page.locator('#looper-popup').waitFor();
        await page.keyboard.press('Escape');await page.locator('#btn-more').click();
      }
    }
    await page.locator('[data-launch-panel="audio-popup"]').click();
    await page.locator('#score-file-input').setInputFiles('assets/demos/first-notes.gp');
    await page.waitForFunction(async()=>{
      window.app=(await import('./js/app-state.js')).AppState;
      window.host=await import('./js/alphatab-host.js');
      window.api=host.getAlphaTabApi();
      return app.playerReady && app.playbackTimeline;
    });
    if(!await page.locator('#audio-popup').isVisible()) {
      await page.locator('#btn-more').click();await page.locator('[data-launch-panel="audio-popup"]').click();
    }
    await page.getByText('Track sounds, volume & mute',{exact:true}).click();
    const sound=page.locator('.mixer-sound').first();
    const bank=page.locator('#synth-soundfont'),bankStatus=page.locator('#synth-soundfont-status');
    const highBank='**/GeneralUser-GS.v2.0.3.sf3';
    assert.equal(await bank.inputValue(),'standard');
    assert.equal(bankRequests.length,1);
    assert(bankRequests[0].endsWith('/sonivox.sf2'));
    assert.equal(await sound.locator('option').count(),129);
    const original=await page.evaluate(()=>{
      window.sent=[];
      window.loaded=0;
      api.midiLoaded.on(()=>window.loaded++);
      const load=api.player.loadMidiFile.bind(api.player);
      api.player.loadMidiFile=file=>{
        sent.push(file.events.filter(e=>e.type===alphaTab.midi.MidiEventType.ProgramChange).map(e=>e.program));
        return load(file);
      };
      api.playbackRange={startTick:480,endTick:2880};
      api.isLooping=true;
      api.tickPosition=960;
      return app.tracks[0].playbackInfo.program;
    });
    await page.waitForFunction(()=>Math.abs(app.tickPosition-960)<=3);
    await page.evaluate(()=>{window.timeline=app.playbackTimeline;window.grades=JSON.stringify(app.trainer.results);});
    for(const [index,program] of ['0','4',''].entries()) {
      await sound.selectOption(program);
      await page.waitForFunction(n=>loaded>=n && sent.length===n && Math.abs(api.tickPosition-960)<=3,index+1,{timeout:5000})
        .catch(async error=>{throw new Error(JSON.stringify({program,observed:await page.evaluate(()=>({loaded,count:sent.length,tick:api.tickPosition,appTick:app.tickPosition,params:app.audio.tracks})),errors}),{cause:error});});
      assert.deepEqual(await page.evaluate(()=>[...new Set(sent.at(-1))]),[program===''?original:Number(program)]);
      assert(await page.evaluate(()=>timeline===app.playbackTimeline),'timing retained');
      assert(await page.evaluate(()=>grades===JSON.stringify(app.trainer.results)),'grading retained');
      assert(await page.evaluate(()=>api.isLooping && api.playbackRange.startTick===480 && api.playbackRange.endTick===2880),'loop retained');
    }
    await page.route(highBank,route=>route.fulfill({status:503,body:'Bank temporarily unavailable'}));
    await bank.selectOption('high');
    await bankStatus.filter({hasText:'Could not load the selected sound bank. Try again.'}).waitFor();
    assert.equal(await bank.inputValue(),'standard');
    assert.equal(await page.evaluate(()=>localStorage.getItem('gts.synthSoundFont')),null);
    assert.equal(await page.locator('#play-pause-button').isEnabled(),true);
    await page.unroute(highBank);

    await sound.selectOption('0');
    await page.waitForFunction(()=>sent.length===4 && loaded>=4 && Math.abs(api.tickPosition-960)<=3);
    await page.evaluate(()=>{
      window.decodedBanks=[];
      const loadBank=api.loadSoundFont.bind(api);
      api.loadSoundFont=(bytes,append)=>{
        decodedBanks.push(bytes.byteLength);
        return loadBank(bytes,append);
      };
    });
    await bank.selectOption('high');
    await bankStatus.filter({hasText:'High quality is ready.'}).waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('gts.synthSoundFont')),'high');
    assert.equal(await bank.inputValue(),'high');
    assert.equal(await sound.inputValue(),'0');
    assert.equal(await sound.locator('option').count(),129);
    assert(await page.evaluate(()=>timeline===app.playbackTimeline && grades===JSON.stringify(app.trainer.results) &&
      Math.abs(app.tickPosition-960)<=3 && api.isLooping && api.playbackRange.startTick===480 && api.playbackRange.endTick===2880));
    assert.deepEqual(await page.evaluate(()=>({banks:decodedBanks,midiLoads:sent.length})),{banks:[9126642],midiLoads:4});
    await sound.selectOption('4');
    await page.waitForFunction(()=>sent.length===5 && loaded>=5 && Math.abs(api.tickPosition-960)<=3);
    assert.deepEqual(await page.evaluate(()=>[...new Set(sent.at(-1))]),[4]);
    await page.evaluate(()=>{
      window.audioSamples=0;
      api.player.output.samplesPlayed.on(count=>window.audioSamples+=count);
    });
    await page.keyboard.press('Escape');
    await page.locator('#play-pause-button').click();
    await page.waitForFunction(()=>app.isPlaying && app.tickPosition>1000 && audioSamples>0);
    assert(await sound.isDisabled());
    assert(await bank.isDisabled());
    await page.locator('#play-pause-button').click();
    await page.waitForFunction(()=>!app.isPlaying);
    await page.locator('#score-file-input').setInputFiles('assets/demos/easy-chords.gp');
    await page.waitForFunction(()=>app.playerReady && app.score.title==='Easy chords');
    assert.equal(await sound.inputValue(),'');
    assert.equal(await bank.inputValue(),'high');
    assert.equal(bankRequests.filter(url=>url.endsWith('.sf3')).length,2,'failed request plus successful download');

    await page.reload();
    await page.locator('#score-file-input').setInputFiles('assets/demos/first-notes.gp');
    await page.waitForFunction(async()=>{
      window.app=(await import('./js/app-state.js')).AppState;
      return app.playerReady && app.audio.soundFont==='high';
    });
    assert.equal(bankRequests.filter(url=>url.endsWith('.sf2')).length,1,'reload with High quality skips Standard');
    await page.locator('#btn-more').click();
    await page.locator('[data-launch-panel="audio-popup"]').click();
    await bank.selectOption('standard');
    await bankStatus.filter({hasText:'Standard is ready.'}).waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('gts.synthSoundFont')),'standard');

    const fallback=await browser.newPage();
    fallback.on('pageerror',error=>errors.push(error.message));
    await fallback.addInitScript(()=>localStorage.setItem('gts.synthSoundFont','high'));
    await fallback.route(highBank,route=>route.abort());
    await fallback.goto(`http://127.0.0.1:${server.address().port}`);
    await fallback.locator('#btn-more').click();
    await fallback.locator('[data-launch-panel="audio-popup"]').click();
    await fallback.locator('#synth-soundfont-status').filter({hasText:'High quality could not load. Using Standard.'}).waitFor();
    const fallbackBank=fallback.locator('#synth-soundfont');
    assert.equal(await fallbackBank.inputValue(),'standard');
    await fallback.unroute(highBank);
    await fallbackBank.selectOption('high');
    await fallback.locator('#synth-soundfont-status').filter({hasText:'High quality is ready.'}).waitFor();
    await fallback.locator('#score-file-input').setInputFiles('assets/demos/first-notes.gp');
    await fallback.waitForFunction(async()=>{
      const {AppState}=await import('./js/app-state.js');
      return AppState.playerReady && AppState.audio.soundFont==='high';
    });
    assert.deepEqual(errors,[]);
    console.log('PASS: responsive Audio menu, both native banks, failed download and retry, instrument overrides, retained practice state, subsequent playback, replacement and reload.');
  } finally {
    await browser?.close();await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
