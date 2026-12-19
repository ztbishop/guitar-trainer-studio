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
  assert(await page.locator('#midi-latency-ms').isDisabled());
  assert(await page.locator('#wait-chord-window').isHidden());
  await page.locator('input[name=wait-chord-mode][value=together]').check();
  assert(await page.locator('#wait-chord-window').isVisible());
  await page.locator('input[name=wait-chord-mode][value=collect]').check();
  assert(await page.locator('#wait-chord-window').isHidden());
  await page.keyboard.press('Escape');
  await page.locator('#btn-more').click();
  await page.locator('[data-launch-panel="tempo-popup"]').click();
  assert(await page.locator('#count-in-after-break').isHidden());
  await page.locator('#count-in-on-play').uncheck();
  assert(await page.locator('#count-in-on-resume').isChecked());
  await page.keyboard.press('Escape');
  await page.locator('#btn-practice').click();
  await page.locator('#practice-score-feedback > summary').click();
  assert(await page.locator('#infer-poly-mistakes').isHidden());
  await page.locator('#show-tab-circles').uncheck();
  assert.equal(await page.locator('#practice-feedback-summary').textContent(),'Staff · Frets');
  await page.locator('.practice-input-filters').evaluate(el=>{el.open=true;});
  await page.locator('#bend-accuracy').selectOption('accurate');
  await page.locator('#show-bend-feedback').uncheck();
  const slide=page.locator('#slide-guitar'),gauge=page.locator('#slide-gauge');
  assert.equal(await slide.inputValue(),'standard');
  assert.equal(await gauge.inputValue(),'written');
  await gauge.selectOption('all');
  assert.equal(await slide.inputValue(),'standard');
  await slide.selectOption('balanced');
  assert.equal(await gauge.inputValue(),'all');
  await gauge.selectOption('off');
  assert(!await page.locator('#show-bend-feedback').isChecked());
  await open.click();
  const labels=await page.locator('.practice-filter-option:not([hidden]) > label').allTextContents();
  const rows=await guide.getByRole('rowheader').allTextContents();
  assert.equal(rows.length,9);
  const settling=page.locator('#pitch-settling-ms');
  assert.equal(await settling.inputValue(),'80');
  assert.deepEqual(await guide.locator('[data-setting="pitchSettlingMs"] td').allTextContents(),['65 ms','80 ms','65 ms']);
  labels.forEach((label,i)=>assert(rows[i].trim().startsWith(label.trim()),label));
  assert.match(await guide.locator('[data-setting="ignoreBriefErrors"]').textContent(),/30 ms minimum error duration/);
  assert.deepEqual(await active(),['Chords']);
  const previous=await practice();
  // A matching preset must not reset even when activated via keyboard.
  const attempt=await page.evaluateHandle(async()=>(await import('./js/app-state.js')).AppState.waitTrainer);
  await button('Chords').focus();await page.keyboard.press('Enter');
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
  assert.equal(saved.bendAccuracy,'accurate');
  assert.equal(saved.showBendFeedback,false);
  assert.equal(saved.fishmanHexWait.bendAccuracy,undefined);
  assert.equal(saved.slideGuitar,'balanced');
  assert.equal(saved.slideGaugeFretted,'all');
  assert.equal(saved.slideGaugeBottleneck,'off');
  assert.equal(saved.showSlideFeedback,undefined);
  assert.equal(saved.fishmanHexWait.slideGuitar,undefined);
  assert.equal(saved.fishmanHexWait.slideGaugeFretted,undefined);
  assert.equal(saved.fishmanHexWait.slideGaugeBottleneck,undefined);
  assert.deepEqual({...saved,fishmanHexWait:null},{...previous,fishmanHexWait:null});
  assert.equal(saved.fishmanHexWait.heldNoteTolerance,'off');
  assert(await button('Soloing').evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Escape');
  assert(await open.evaluate(el=>el===document.activeElement));
  assert(await page.locator('#practice-popup').isVisible());
  await page.reload();await firstLoad();
  assert.equal(await page.locator('#bend-accuracy').inputValue(),'accurate');
  assert(!await page.locator('#show-bend-feedback').isChecked());
  assert.equal(await slide.inputValue(),'balanced');
  assert.equal(await gauge.inputValue(),'off');
  assert(!await page.locator('#count-in-on-play').isChecked());
  assert(await page.locator('#count-in-on-resume').isChecked());
  await open.click();
  assert.deepEqual(await active(),['Soloing']);
  await button('Chords').focus();await page.keyboard.press('Enter');
  assert.deepEqual(await active(),['Chords']);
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
  assert(await page.locator('#midi-latency-ms').isEnabled());
  assert.equal(await page.locator('#midi-latency-ms').inputValue(),'25');
  assert(await page.locator('#partial-after-rake').isHidden());
  assert(await page.locator('#ringing-before-rake').isHidden());
  assert(await page.locator('#extra-string-tolerance').isVisible());
  await open.click();
  assert.equal(await guide.getByRole('rowheader').count(),7);
  assert.deepEqual(await active(),['General']);
  await button('Chords').click();
  assert.deepEqual(await active(),['Chords']);
  assert.equal((await practice()).partialAfterRake,false);
  assert.equal((await practice()).fishmanHexWait.extraStringTolerance,'internal');
  assert.equal((await practice()).extraStringTolerance,'all');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('#btn-options').click();
  await page.locator('input[name=midi-input-mode][value=single-channel]').check();
  await page.keyboard.press('Escape');
  await page.locator('#btn-practice').click();
  await page.locator('#practice-score-feedback > summary').click();
  assert(await page.locator('#infer-poly-mistakes').isVisible());
  assert(!(await page.locator('#show-tab-circles').isChecked()));
  assert(await page.locator('#extra-string-tolerance').isHidden());
  await open.click();
  assert.equal(await guide.getByRole('rowheader').count(),4);
  assert.equal(await settling.inputValue(),'80');
  assert.deepEqual(await active(),[]); // Fret filtering from the Hex Chords choice is still on.
  await button('Soloing').click();
  assert.deepEqual(await active(),['Soloing']);
  assert.equal((await practice()).extraStringTolerance,'all');
  assert.equal((await practice()).filterScoreRange,false);
  await button('General').click();
  assert.deepEqual(await active(),['General']);
  assert.equal((await practice()).extraStringTolerance,'all');
  await page.keyboard.press('Escape');
  assert.equal(await settling.inputValue(),'65');
  await settling.selectOption('0');
  assert.equal((await practice()).pitchSettlingMs,0);
  assert.equal((await practice()).fishmanHexWait.pitchSettlingMs,65);
  await page.reload();await firstLoad();
  await page.locator('.practice-input-filters > summary').click();
  assert.equal(await settling.inputValue(),'0');
  await settling.selectOption('100');
  assert.equal((await practice()).pitchSettlingMs,100);
  // Both choices follow the player from Hex Wait to Poly Realtime, even
  // after applying presets, reloading and changing the slide tolerance.
  assert.equal(await gauge.inputValue(),'off');
  await slide.selectOption('standard');
  assert.equal(await gauge.inputValue(),'all');
  await slide.selectOption('precise');
  assert.equal(await gauge.inputValue(),'off');
  await gauge.selectOption('written');
  await slide.selectOption('forgiving');
  assert.equal(await gauge.inputValue(),'written');
  await slide.selectOption('standard');
  assert.equal(await gauge.inputValue(),'all');
  assert(!await page.locator('#show-bend-feedback').isChecked());
  assert.equal(await page.locator('#bend-accuracy').inputValue(),'accurate');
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
        assert.equal(await page.locator('#bend-accuracy').inputValue(),'forgiving');
        assert(!(await page.locator('#bend-accuracy').isDisabled()));
        assert(await page.locator('#show-bend-feedback').isChecked());
        assert.equal(await page.locator('#slide-gauge').inputValue(),'written');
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
          assert.equal(await page.locator('#practice-tolerance-summary').textContent(),'General');
          assert.equal(await page.locator('#practice-popup #midi-latency-ms, #practice-popup #count-in-on-play, #new-attempt-here').count(),0);
          assert(await page.locator('#practice-wait-controls').isHidden());
          const guide=page.locator('#midi-guide'), opener=page.getByRole('button',{name:'MIDI tolerance presets'});
          const body=guide.locator('.midi-guide-scroll');
          const before=await page.evaluate(()=>localStorage.getItem('gts.practicePreferences'));
          const help=page.getByRole('link',{name:'Open MIDI tolerance in the Player Guide in a new tab'});
          const box=await help.boundingBox(), presets=await opener.boundingBox();
          assert(box.width>=44 && box.height>=44 && box.x+box.width<=presets.x,'separate help target at '+width);
          const [reader]=await Promise.all([page.waitForEvent('popup'),width===1440?help.press('Enter'):help.click()]);
          const section=reader.locator('#guide-content[aria-busy=false] #practice-and-midi-input-tolerance');
          await section.waitFor();
          assert.equal(reader.url(),base+'/README.html#practice-and-midi-input-tolerance');
          assert(await section.evaluate(el=>Math.abs(el.getBoundingClientRect().top-20)<10));
          await reader.close();
          assert(!await filters.evaluate(el=>el.open));
          assert(await guide.isHidden());
          assert(await opener.isVisible());
          await opener.focus();await page.keyboard.press('Enter');
          assert(await guide.isVisible());
          assert(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.offsetHeight<=innerHeight));
          assert(await body.evaluate(el=>el.scrollWidth<=el.clientWidth+1),`Guide overflow ${width}`);
          assert.deepEqual(await guide.locator('thead th').allTextContents(),['Setting','General','Chords','Soloing']);
          const labels=await filters.locator('.practice-filter-option:not([hidden]) > label').allTextContents();
          const rows=await guide.getByRole('rowheader').allTextContents();
          assert.equal(rows.length,labels.length);
          labels.forEach((label,i)=>assert(rows[i].trim().startsWith(label.trim()),label));
          assert.equal(rows.length,3,'Poly Realtime includes pitch settling without a device');
          assert.deepEqual(await guide.locator('[data-setting="heldNoteTolerance"] td').allTextContents(),['Two notes','Two notes','Off']);
          assert.deepEqual(await guide.locator('[data-setting="filterScoreRange"] td').allTextContents(),['Off','Off','Off']);
          assert.deepEqual(await guide.locator('thead th[aria-current="true"]').allTextContents(),['General']);
          for(const name of ['General','Chords','Soloing']){
            const button=guide.getByRole('button',{name:'Apply '+name});
            assert.equal(await button.isDisabled(),name==='General');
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
          await page.locator('#practice-score-feedback > summary').click();
          assert.match(await page.locator('#practice-score-feedback > summary').textContent(),/Visual feedback/);
          assert(await page.locator('#infer-poly-mistakes').isVisible());
          assert(await page.locator('#practice-popup').evaluate(el=>el.scrollWidth<=el.clientWidth+1),`Practice overflow ${width}`);
          await page.keyboard.press('Escape');
          await page.locator('#btn-options').click();
          assert(await page.locator('#options-overlay #midi-latency-ms').isVisible());
          assert(await page.locator('#options-overlay').evaluate(el=>el.scrollWidth<=el.clientWidth+1),`Settings overflow ${width}`);
          await page.keyboard.press('Escape');
          if(await page.locator('#btn-tempo').isVisible())await page.locator('#btn-tempo').click();
          else {
            await page.locator('#btn-more').click();
            await page.locator('[data-launch-panel="tempo-popup"]').click();
          }
          for(const [id,checked] of [['on-play',true],['on-resume',true],['after-break',true]]){
            const option=page.locator('#tempo-popup #count-in-'+id);
            assert(await option.isVisible());assert.equal(await option.isChecked(),checked);
          }
          assert(await page.locator('#tempo-popup').evaluate(el=>el.scrollWidth<=el.clientWidth+1),`Tempo overflow ${width}`);
          await page.keyboard.press('Escape');
          if(await page.isVisible('#btn-help'))await page.click('#btn-help');
          else {
            await page.click('#btn-more');
            await page.click('[data-launch-panel="help-popup"]');
          }
          assert.match(await page.locator('#help-popup').textContent(),/Practice → MIDI tolerance/);
          assert(await page.locator('#help-popup').evaluate(el=>el.scrollWidth<=el.clientWidth+1),`Help overflow ${width}`);
          await page.keyboard.press('Escape');
          // Reset disclosure state for the next viewport without changing preferences.
          await page.locator('#practice-popup details[open]').evaluateAll(items=>items.forEach(el=>{el.open=false;}));
        }
      }
      await page.locator('#btn-practice').click();
      await page.locator('.practice-input-filters').evaluate(el=>{el.open=true;});
      await page.locator('#bend-accuracy').selectOption('written');
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('gts.practicePreferences')).bendAccuracy),'written');
      await page.reload();await page.locator('#fretboard-content svg').waitFor();
      assert.equal(await page.locator('#bend-accuracy').inputValue(),'written');
      assert.equal(await page.locator('#held-note-tolerance').inputValue(),returning?'one':'two');
      assert.deepEqual(errors,[]);await context.close();
    }
    await checkPresetSwitching(browser,base);
    console.log('PASS: All three presets, Custom, device and profile persistence, keyboard access, both disclosure states and three viewport sizes.');
  } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
