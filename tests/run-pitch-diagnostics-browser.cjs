// No score or external port required. Check the actual router, controls and reload.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page=await browser.newPage({viewport:{width:1320,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.addInitScript(()=>{
      const inputs=new Map(['guitar','second'].map(id=>[id,{id,name:'Test '+id,type:'input',state:'connected',
        addEventListener(_,fn){this.receive=fn;},removeEventListener(){this.receive=null;}}]));
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs})});
      window.playMessages=messages=>{
        for(const data of messages)inputs.get('guitar').receive({data:new Uint8Array(data),timeStamp:performance.now()});
      };
    });
    const el=id=>page.locator('#'+id);
    const send=(...messages)=>page.evaluate(messages=>window.playMessages(messages),messages);
    const status=kind=>page.waitForFunction(kind=>document.getElementById('midi-diagnostics').dataset.pitch===kind,kind);
    const toolbar=text=>page.waitForFunction(text=>document.getElementById('toolbar-midi').textContent===text,text);
    const pick=[0x91,64,80],release=[0x81,64,0],wheel=v=>[0xe1,v&127,64+(v>>7)];
    const openSettings=async()=>{
      await el('btn-options').click();
      await page.waitForFunction(()=>document.querySelector('#midi-input-select option[value="guitar"]'));
    };
    const gauges=async()=>{
      await page.keyboard.press('Escape');
      await el('btn-practice').click();
      const filters=page.locator('.practice-input-filters');
      if(!await filters.evaluate(f=>f.open))await filters.locator('summary').first().click();
      assert(await el('pitch-gauges-heading').isVisible());
    };
    await page.goto('http://127.0.0.1:'+server.address().port);
    await openSettings();
    await el('midi-input-select').selectOption('guitar');
    await el('midi-diagnostics').locator('summary').click();
    assert.equal(await page.locator('#live-pitch,#live-pitch-panel,#force-pitch-gauges,#pitch-preview-controls').count(),0);
    assert(await el('warn-pitch-steps').isChecked());
    assert(await el('midi-diagnostics').locator('summary #pitch-resolution').isVisible());
    assert(await el('pitch-guidance').isVisible());
    assert.equal(await el('pitch-guidance').getAttribute('role'),'status');
    assert.equal(await el('wait-hex-bend-range').inputValue(),'12');
    assert.equal(await el('pitch-gauge-opacity').inputValue(),'75');
    assert(!await page.evaluate(async()=>(await import('./js/app-state.js')).AppState.score));
    await status('waiting');
    assert(await el('pitch-test-reset').isDisabled());
    await send(pick);
    await status('notes-only');
    assert(await el('pitch-test-reset').isEnabled());
    await send(wheel(683),wheel(1365),release);
    await status('unclear');
    await send(pick,wheel(-682),wheel(-1364),release,wheel(0));
    await status('stepped');
    await toolbar('MIDI ready');
    assert.equal(await el('pitch-resolution').innerText(),'Semitone steps only');
    await gauges();
    assert(!await el('slide-guitar-enabled').isChecked());
    assert(await el('slide-guitar').isDisabled());
    assert(await el('slide-gauge').isEnabled());
    assert.equal(await el('slide-gauge').inputValue(),'written');
    await el('bend-accuracy').selectOption('accurate');
    await toolbar('Pitch steps');
    await el('bend-accuracy').selectOption('forgiving');
    await toolbar('MIDI ready');
    await el('slide-guitar-enabled').check();
    assert.equal(await el('slide-guitar').inputValue(),'balanced');
    assert.equal(await el('slide-gauge').inputValue(),'all');
    await el('slide-gauge').selectOption('written');
    await toolbar('Pitch steps');
    await el('pitch-gauge-opacity').selectOption('50');
    await page.keyboard.press('Escape');
    await openSettings();
    assert(await el('pitch-step-warning').isVisible());
    await el('warn-pitch-steps').uncheck();
    await toolbar('MIDI ready');
    await status('stepped');
    assert.equal(await el('pitch-resolution').innerText(),'Semitone steps only','muting the warning keeps the indicator');
    await el('warn-pitch-steps').check();
    await toolbar('Pitch steps');
    await send(pick,wheel(120),wheel(225));
    await status('continuous');
    await toolbar('MIDI active');
    await send(release);
    await el('pitch-test-reset').click();
    await status('waiting');
    assert(await el('pitch-test-reset').isDisabled());
    for(const mode of ['single-channel','hex-6ch']){
      await page.locator('input[name=midi-input-mode][value="'+mode+'"]').check();
      await el('wait-hex-bend-range').selectOption('48');
      if(mode==='single-channel')await el('midi-single-channel-select').selectOption('2');
      await send([0x98,66,96],[0xe8,127,65],[0x88,66,0]);
      await status('waiting');
      await send(pick,wheel(42),wheel(128));
      await status('continuous');
      assert.equal(await el('pitch-resolution').innerText(),'Fine pitch detected');
      await send(release);
      await el('wait-hex-bend-range').selectOption('0');
      await status('off');
      assert.equal(await el('pitch-resolution').innerText(),'Bends ignored');
      await el('wait-hex-bend-range').selectOption('48');
      await status('waiting');
      await send(pick,wheel(171),wheel(341),release,pick,wheel(-171),wheel(-341),release);
      await status('stepped');
      await toolbar('Pitch steps');
      await el('midi-input-select').selectOption('second');
      await status('waiting');
      assert.equal(await el('wait-hex-bend-range').inputValue(),'12');
      await el('midi-input-select').selectOption('guitar');
      assert.equal(await el('wait-hex-bend-range').inputValue(),'48');
    }
    await send(pick,wheel(42),wheel(128),release);
    await status('continuous');
    for(const width of [1320,390,320]){
      await page.setViewportSize({width,height:844});
      assert(await el('options-overlay').evaluate(e=>e.scrollWidth<=e.clientWidth),'settings width '+width);
    }
    await el('warn-pitch-steps').uncheck();
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('gts.pitchDisplay'))),
      {warnSteps:false,gaugeOpacity:50,gaugePosition:'near'});
    await page.reload();
    await openSettings();
    await status('waiting');
    assert(!await el('warn-pitch-steps').isChecked());
    assert.equal(await el('pitch-resolution').innerText(),'Waiting for a note');
    assert.equal(await el('wait-hex-bend-range').inputValue(),'48');
    assert.equal(await el('slide-guitar').inputValue(),'balanced');
    assert.equal(await el('slide-gauge').inputValue(),'written');
    assert.equal(await el('pitch-gauge-opacity').inputValue(),'50');
    assert.match(await el('bend-feedback').evaluate(e=>getComputedStyle(e).backgroundColor),/0\.5\)$/);
    assert.deepEqual(errors,[]);
    console.log('PASS no-score pitch resolution, both input modes, range, warnings, reset, opacity, mobile widths and storage');
  }finally{
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
