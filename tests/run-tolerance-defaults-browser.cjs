// Isolated fresh/returning profiles; no owner storage, browser or physical MIDI.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');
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
          assert.deepEqual(await guide.getByRole('columnheader').allTextContents(),['Starting points','Comping','Soloing']);
          const labels=await filters.locator('.practice-filter-option > label').allTextContents();
          const rows=await guide.getByRole('rowheader').allTextContents();
          assert.equal(rows.length,labels.length);
          labels.forEach((label,i)=>assert(rows[i].trim().startsWith(label.trim()),label));
          assert.match(rows.at(-1),/30 ms minimum error duration/);
          assert.deepEqual(await guide.locator('tbody tr').nth(3).locator('td').allTextContents(),['Two notes','Off']);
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
    console.log('PASS: Tolerance defaults and saved choices persist. Info compares comping and soloing for each setting, opens from either disclosure state and keeps focus and layout intact at three viewport sizes.');
  } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
