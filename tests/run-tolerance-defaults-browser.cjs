// Isolated fresh/returning profiles; no owner storage, browser or physical MIDI.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');

async function checkPresetSwitching(browser,base){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addInitScript(()=>{
    const input={id:'test-hex',manufacturer:'Fishman',name:'TriplePlay',type:'input',state:'connected',
      addEventListener(){},removeEventListener(){}};
    Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
    if(localStorage.getItem('gts.midiDevices'))return;
    localStorage.setItem('gts.midiDevices',JSON.stringify({version:1,lastInput:input,profiles:[{device:input,
      settings:{inputMode:'hex-6ch',hexChannelBase:6,hexChannelReverse:true,pitchBendRange:24,latencyMs:25,minErrorMs:65}}]}));
  });
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const guide=page.locator('#midi-guide'),open=page.locator('#midi-guide-open');
  const button=name=>guide.getByRole('button',{name:'Apply '+name});
  const active=()=>guide.locator('thead th[aria-current=true]').allTextContents();
  const settings=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gts.midiDevices')).profiles[0].settings);
  const practice=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gts.practicePreferences')));
  const firstLoad=async()=>{
    await page.locator('#fretboard-content svg').waitFor();
    await page.waitForFunction(()=>document.getElementById('midi-input-select').value==='test-hex');
    await page.locator('#btn-practice').click();
  };
  await page.goto(base);
  await firstLoad();
  const device=await settings();
  await page.locator('input[name=practice-mode][value=wait]').check();
  await open.click();
  assert.deepEqual(await active(),['Comping']);
  const previous=await practice();
  // A matching preset must not reset even when activated via keyboard.
  const attempt=await page.evaluateHandle(async()=>(await import('./js/app-state.js')).AppState.waitTrainer);
  await button('Comping').focus();await page.keyboard.press('Enter');
  assert(await page.evaluate(async prior=>(await import('./js/app-state.js')).AppState.waitTrainer===prior,attempt));
  await button('Soloing').click();
  assert(await page.evaluate(async prior=>(await import('./js/app-state.js')).AppState.waitTrainer!==prior,attempt));
  await attempt.dispose();
  assert.deepEqual(await active(),['Soloing']);
  assert.equal(await page.locator('#held-note-tolerance').inputValue(),'off');
  assert(!(await page.locator('#partial-after-rake').isChecked()));
  assert(!(await page.locator('#ringing-before-rake').isChecked()));
  assert.equal(await page.locator('#extra-string-tolerance').inputValue(),'off');
  assert(!(await page.locator('#filter-score-range').isChecked()));
  const saved=await practice();
  assert.deepEqual({...saved,fishmanHexWait:null},{...previous,fishmanHexWait:null});
  assert.equal(saved.fishmanHexWait.heldNoteTolerance,'off');
  assert(await button('Soloing').evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Escape');
  assert(await open.evaluate(el=>el===document.activeElement));
  assert(await page.locator('#practice-popup').isVisible());
  await page.reload();await firstLoad();await open.click();
  assert.deepEqual(await active(),['Soloing']);
  await button('Comping').focus();await page.keyboard.press('Enter');
  assert.deepEqual(await active(),['Comping']);
  assert(await page.locator('#partial-after-rake').isChecked());
  assert(await page.locator('#ringing-before-rake').isChecked());
  assert(await page.locator('#filter-score-range').isChecked());
  await page.keyboard.press('Escape');
  await page.locator('.practice-input-filters > summary').click();
  await page.locator('#ignore-brief-errors').check();
  await page.locator('#filter-hex-semitones').check();
  assert.match(await page.locator('#practice-tolerance-summary').textContent(),/^Custom/);
  await open.click();
  assert.deepEqual(await active(),[]);
  assert.match(await page.locator('#midi-guide-current').textContent(),/Custom/);
  await button('General').click();
  assert.deepEqual(await active(),['General']);
  assert(!(await page.locator('#filter-hex-semitones').isChecked()));
  assert(!(await page.locator('#ignore-brief-errors').isChecked()));
  assert.equal(await page.locator('#extra-string-tolerance').inputValue(),'internal');
  assert.equal(await page.locator('#held-note-tolerance').inputValue(),'two');
  assert.deepEqual(await settings(),device);
  await page.keyboard.press('Escape');
  await page.locator('input[name=practice-mode][value=realtime]').check();
  await open.click();
  assert.deepEqual(await active(),['General']);
  await button('Comping').click();
  assert.deepEqual(await active(),['Comping']);
  assert.equal((await practice()).partialAfterRake,false);
  assert.equal((await practice()).fishmanHexWait.extraStringTolerance,'internal');
  assert.equal((await practice()).extraStringTolerance,'all');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('#btn-options').click();
  await page.locator('input[name=midi-input-mode][value=single-channel]').check();
  await page.keyboard.press('Escape');
  await page.locator('#btn-practice').click();
  await open.click();
  assert.deepEqual(await active(),[]); // Fret filtering from the Hex comping choice is still on.
  await button('Soloing').click();
  assert.deepEqual(await active(),['Soloing']);
  assert.equal((await practice()).extraStringTolerance,'all');
  assert.equal((await practice()).filterScoreRange,false);
  await button('General').click();
  assert.deepEqual(await active(),['General','Comping']);
  assert.equal((await practice()).extraStringTolerance,'all');
  assert.deepEqual(errors,[]);
  await context.close();
}

(async()=>{
  const server=createAppServer();let browser;
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  try {
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    for(const returning of [false,true]) {
      const context=await browser.newContext({viewport:{width:1440,height:1000}});
      if(returning)await context.addInitScript(()=>{
        if(!localStorage.getItem('gts.practicePreferences'))localStorage.setItem('gts.practicePreferences',JSON.stringify({heldNoteTolerance:'one',extraStringTolerance:'off',feedback:{inferPolyMistakes:false,showTabMistakes:false}}));
      });
      const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
      for(const reload of [false,true]) {
        if(reload)await page.reload();else await page.goto(base);
        await page.locator('#fretboard-content svg').waitFor();
        assert.equal(await page.locator('#held-note-tolerance').inputValue(),returning?'one':'two');
        assert.equal(await page.locator('#extra-string-tolerance').inputValue(),returning?'off':'internal');
        assert(await page.locator('#filter-hex-spikes').isChecked());
        assert(!await page.locator('#filter-hex-semitones').isChecked());
        assert(await page.locator('#filter-hex-semitones').isDisabled());
        assert(!(await page.locator('#filter-score-range').isChecked()));
        assert(await page.locator('#allow-written-bend-ranges').isChecked());
        assert(!(await page.locator('#allow-written-bend-ranges').isDisabled()));
        assert(!(await page.locator('#ignore-brief-errors').isChecked()));
        assert.equal(await page.locator('#minimum-error-ms').inputValue(),'30');
        assert(await page.locator('#show-notation-feedback').isChecked());assert(await page.locator('#show-tab-circles').isChecked());
        assert.equal(await page.locator('#show-tab-mistakes').isChecked(),!returning);
        assert.equal(await page.locator('#infer-poly-mistakes').isChecked(),!returning);
      }
      if(!returning) {
        for(const [width,height] of [[1440,900],[390,844],[320,568]]) {
          await page.setViewportSize({width,height});
          await page.locator('#btn-practice').click();
          const filters=page.locator('.practice-input-filters');
          assert(!await filters.evaluate(el=>el.open));
          assert(await page.locator('#practice-tolerance-summary').textContent().then(s=>s.includes('Held notes: Two')));
          const guide=page.locator('#midi-guide'), opener=page.getByRole('button',{name:'Info about MIDI input tolerance'});
          const body=guide.locator('.midi-guide-scroll');
          const before=await page.evaluate(()=>localStorage.getItem('gts.practicePreferences'));
          assert(await opener.isVisible());
          await opener.focus();await page.keyboard.press('Enter');
          assert(await guide.isVisible());
          assert(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.offsetHeight<=innerHeight));
          assert(await body.evaluate(el=>el.scrollWidth<=el.clientWidth+1),`Guide overflow ${width}`);
          assert.deepEqual(await guide.locator('thead th').allTextContents(),['Setting','General','Comping','Soloing']);
          const labels=await filters.locator('.practice-filter-option > label').allTextContents();
          const rows=await guide.getByRole('rowheader').allTextContents();
          assert.equal(rows.length,labels.length);
          labels.forEach((label,i)=>assert(rows[i].trim().startsWith(label.trim()),label));
          assert.match(rows.at(-1),/30 ms minimum error duration/);
          assert.deepEqual(await guide.locator('tbody tr').nth(3).locator('td').allTextContents(),['Two notes','Two notes','Off']);
          assert.deepEqual(await guide.locator('thead th[aria-current="true"]').allTextContents(),['General','Comping']);
          for(const name of ['General','Comping','Soloing']){
            const button=guide.getByRole('button',{name:'Apply '+name});
            assert.equal(await button.isDisabled(),name!=='Soloing');
            assert(await button.evaluate(el=>{
              const bounds=el.getBoundingClientRect();
              return bounds.left>=0 && bounds.right<=innerWidth && bounds.bottom<=innerHeight && bounds.height>=44;
            }),`Apply ${name} outside the popup at ${width}`);
          }
          assert.equal(await guide.locator('input,select').count(),0);
          await body.evaluate(el=>{el.scrollTop=el.scrollHeight;});
          assert(await guide.getByRole('button',{name:'Close'}).evaluate(el=>el.getBoundingClientRect().top>=0));
          await page.keyboard.press('Escape');
          await guide.waitFor({state:'hidden'});
          assert(await opener.evaluate(el=>document.activeElement===el));
          assert(!await filters.evaluate(el=>el.open));
          await page.locator('.practice-input-filters > summary').click();
          assert.match(await page.locator('.practice-filter-intro').textContent(),/MIDI misses a note or picks up an extra string/);
          await opener.click();
          assert.equal(await body.evaluate(el=>el.scrollTop),0);
          await guide.getByRole('button',{name:'Close'}).click();
          assert(!await guide.isVisible());
          assert(await filters.evaluate(el=>el.open));
          assert(await page.locator('#practice-popup').isVisible());
          assert.equal(await page.evaluate(()=>localStorage.getItem('gts.practicePreferences')),before);
          assert.match(await page.locator('#poly-estimate-help').textContent(),/not detected fingering/);
          assert(await page.locator('#practice-popup').evaluate(el=>el.scrollWidth<=el.clientWidth+1),`Practice overflow ${width}`);
          await page.keyboard.press('Escape');
          await page.locator('#btn-more').click();await page.locator('[data-launch-panel="help-popup"]').click();
          assert.match(await page.locator('#help-popup').textContent(),/Practice → MIDI input tolerance/);
          assert(await page.locator('#help-popup').evaluate(el=>el.scrollWidth<=el.clientWidth+1),`Help overflow ${width}`);
          await page.keyboard.press('Escape');
          // Reset disclosure state for the next viewport without changing preferences.
          await page.locator('.practice-input-filters').evaluate(el=>{el.open=false;});
        }
      }
      await page.locator('#btn-practice').click();
      await page.locator('.practice-input-filters').evaluate(el=>{el.open=true;});
      await page.locator('#allow-written-bend-ranges').uncheck();
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('gts.practicePreferences')).allowWrittenBendRanges),false);
      await page.reload();await page.locator('#fretboard-content svg').waitFor();
      assert(!(await page.locator('#allow-written-bend-ranges').isChecked()));
      assert.equal(await page.locator('#held-note-tolerance').inputValue(),returning?'one':'two');
      assert.deepEqual(errors,[]);await context.close();
    }
    await checkPresetSwitching(browser,base);
    console.log('PASS: All three presets, Custom, device and profile persistence, keyboard access, both disclosure states and three viewport sizes.');
  } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
