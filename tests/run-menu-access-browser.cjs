// Isolated Chrome profile. The test creates a two-bar score and printed page in memory.
const {chromium} = require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const {createAppServer} = require('../local-web-server.cjs');

async function openMappedPage(page) {
  const track = [];
  for (const pitch of [60,62,64,65,67,69,71,72]) track.push(0,0x90,pitch,96,96,0x80,pitch,0);
  track.push(0,0xff,0x2f,0);
  const midi = Buffer.concat([Buffer.from('MThd'),Buffer.from([0,0,0,6,0,0,0,1,0,96]),
    Buffer.from('MTrk'),Buffer.from([0,0,0,track.length]),Buffer.from(track)]);
  const print = await page.context().newPage();
  await print.setContent('<svg width="600" height="120"><path d="M10 40h560 M10 48h560 M10 56h560 M10 64h560 M10 72h560 M10 40v32 M290 40v32 M570 40v32" fill="none" stroke="black"/></svg>');
  const pdf = await print.pdf();
  await print.close();
  await page.locator('#score-file-input').setInputFiles({name:'bars.mid',mimeType:'audio/midi',buffer:midi});
  await page.waitForFunction(()=>!document.getElementById('pdf-attach').disabled);
  await page.locator('#pdf-file').setInputFiles({name:'bars.pdf',mimeType:'application/pdf',buffer:pdf});
  await page.locator('#pdf-find').waitFor();
  assert(!await page.isVisible('#btn-instrument-toggle'),'keep the PDF clear for marking');
  await page.locator('#pdf-find').click();
  await page.locator('#pdf-use-score').click();
  await page.locator('#pdf-pages button.pdf-box.current').waitFor();
}

(async()=>{
  const server = createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const context = await browser.newContext({viewport:{width:1280,height:800}});
    const page = await context.newPage();
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{value:undefined}));
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    let filePrompts = 0;
    page.on('filechooser',()=>filePrompts++);
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.locator('#btn-scores[aria-expanded="false"]').waitFor();
    const focused = selector=>page.evaluate(s=>document.activeElement.matches(s),selector);
    const outline = selector=>page.locator(selector).evaluate(el=>getComputedStyle(el).outlineStyle);
    const escape = ()=>page.keyboard.press('Escape');
    const scores = page.locator('#btn-scores');
    await scores.click();
    assert.equal(await focused('#score-file-input'),false,'a pointer click does not focus Open File');
    await escape();
    for (const key of ['Space','Enter']) {
      await scores.press(key);
      assert(await focused('#score-file-input'));
      assert.equal(await outline('.file-picker[for="score-file-input"] .button-like'),'solid');
      assert.equal(await scores.getAttribute('aria-expanded'),'true');
      await escape();
      assert(await focused('#btn-scores'));
      assert.equal(await scores.getAttribute('aria-expanded'),'false');
    }
    assert.equal(filePrompts,0,'opening a menu must not activate its first control');
    const score = page.locator('#practice-status');
    assert(await score.isHidden(),'no empty score readout on the welcome screen');
    await scores.press('Enter');
    await page.locator('button[popovertarget="score-pdf-tools"]').press('Enter');
    await escape();
    assert(await page.locator('#scores-panel').isVisible(),'Escape dismisses the inner popover first');
    await page.locator('#library-new-folder').click();
    await escape();
    assert(await page.locator('#scores-panel').isVisible(),'canceling a library dialog preserves Scores');
    await escape();
    assert(await focused('#btn-scores'));

    await page.locator('#btn-display').press('Space');
    assert(await focused('#appearance'));
    await page.locator('#appearance').selectOption('dark');
    assert(await page.isVisible('#score-zoom') && await page.isVisible('#show-fretboard'));
    assert(await page.isHidden('#score-layout') && await page.isHidden('#view-custom-tracks'));
    await page.locator('#display-layout > summary').press('Space');
    await page.selectOption('#note-spacing','roomy');
    assert.match(await page.textContent('#display-layout-summary'),/Roomy/);
    await page.selectOption('#note-spacing','normal');
    await page.locator('#display-layout > summary').press('Space');
    await escape();
    assert(await focused('#btn-display'));
    assert.equal(await outline('#btn-display'),'solid');
    for (const width of [390,1280]) {
      await page.setViewportSize({width,height:844});
      await page.locator('#fretboard-settings').click();
      assert(await page.locator('#fretboard-options').isVisible());
      await page.locator('#btn-practice').click();
      assert(!await page.locator('#fretboard-options').isVisible());
      assert(await page.locator('#practice-popup').isVisible());
      await escape();
      assert(await focused('#btn-practice'));
      if (width===390) {
        await page.locator('#btn-more').press('Space');
        assert(await focused('#more-popup button'));
        await page.locator('[data-launch-panel="tempo-popup"]').press('Enter');
        assert(await focused('#tempo-popup, #tempo-popup *'));
        await escape();
        assert(await focused('#btn-more'));
      }
    }
    await page.locator('#btn-tempo').press('Enter');
    const assertReadable = async selector=>{
      const {opacity,contrast} = await page.locator(selector).evaluate(el=>{
        // Compare the label against the first solid panel or control behind it.
        const lightness = color=>color.match(/[\d.]+/g).slice(0,3).map(x=>x/255)
          .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
          .reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
        let opacity=1;
        for(let n=el;n;n=n.parentElement){
          const style=getComputedStyle(n);
          opacity*=Number(style.opacity);
          if(style.backgroundColor.startsWith('rgb(')){
            return {opacity,contrast:(lightness(getComputedStyle(el).color)+.05)/(lightness(style.backgroundColor)+.05)};
          }
        }
      });
      assert.equal(opacity,1,'avoid fading dark menu labels in '+selector);
      assert(contrast>=4.5,'low dark menu text contrast in '+selector);
    };
    for(const selector of ['#metronome-volume-label','#metronome-visual-label','#volume-up:disabled','#metronome-volume-percent:disabled']){
      await assertReadable(selector);
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('#btn-tempo').waitFor({state:'hidden'});
    await escape();
    assert(await focused('#btn-more'),'resizing still returns focus to a visible trigger');
    await page.setViewportSize({width:1280,height:844});
    await page.click('#btn-options');
    assert(await page.isHidden('#midi-capture-start'));
    await page.click('#midi-capture > summary');
    await assertReadable('#midi-capture-report');
    await page.click('#midi-capture-start');
    await page.click('#midi-capture > summary');
    assert.equal(await page.innerText('#midi-capture-summary'),'Recording');
    await page.click('#midi-capture > summary');
    await page.click('#midi-capture-stop');
    assert.equal(await page.innerText('#midi-capture-summary'),'Report ready');
    await page.click('#midi-capture-clear');
    assert.equal(await page.innerText('#midi-capture-summary'),'');
    assert(await page.isHidden('#midi-debug-toggle'),'Technical diagnostics stay separate from recording');
    await escape();
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:720});
      const fits=async selector=>assert(await page.locator(selector).evaluate(el=>el.scrollWidth<=el.clientWidth+1),
        selector+' fits horizontally at '+width);
      for(const name of ['display','audio','help']){
        if(width===1280)await page.click('#btn-'+name);
        else {
          await page.click('#btn-more');
          await page.click('[data-launch-panel="'+name+'-popup"]');
        }
        const selector='#'+name+'-popup';
        if(name==='help'){
          assert(await page.locator('#help-popup a[href="./README.html"]').isVisible());
          assert.equal(await page.innerText('#app-version-display'),'Version: '+require('../version.json').version);
          assert.equal(await page.innerText('#app-releases-link'),'Download latest release');
          assert(await page.isHidden('#app-build-details'));
        }
        await fits(selector);
        const sections=page.locator(selector+' .menu-section:not([hidden]) > summary');
        for(const heading of await sections.all())await heading.click();
        await fits(selector);
        for(const heading of await sections.all())await heading.click();
        await escape();
      }
    }
    await page.setViewportSize({width:1280,height:844});
    await page.click('#fretboard-close');
    const restore=page.locator('#btn-instrument-toggle');
    await restore.waitFor();
    await openMappedPage(page);
    const fullscreen=page.locator('#btn-score-fullscreen');
    await page.mouse.move(0,0);
    assert.deepEqual(await fullscreen.evaluate(el=>{
      const s=getComputedStyle(el);
      return [s.opacity,s.backgroundColor,s.borderTopColor,s.borderTopWidth,s.borderTopStyle];
    }),['0.75','rgba(255, 255, 255, 0.16)','rgba(22, 78, 124, 0.56)','1px','solid']);
    await fullscreen.hover();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#btn-score-fullscreen')).opacity==='1');
    await page.mouse.move(0,0);
    assert.match(await page.innerText('#btn-practice'),/Practice/);
    assert.match(await page.getAttribute('#btn-tempo','aria-label'),/Tempo/);
    assert.match(await page.getAttribute('#btn-looper','aria-label'),/Loop/);
    await page.click('#btn-tempo');
    assert(!await page.isChecked('#metronome-enabled'));
    assert(await page.locator('#metronome-volume-percent').isEnabled(),'count-in volume works without the ongoing metronome');
    const counts=page.locator('#tempo-popup input[id^="count-in-"]:checked');
    const selected=await counts.evaluateAll(inputs=>inputs.map(input=>input.id));
    for(const id of selected) await page.locator('#'+id).uncheck();
    assert(await page.locator('#metronome-volume-percent').isDisabled(),'no active click source');
    for(const id of selected) await page.locator('#'+id).check();
    await page.check('#metronome-enabled');
    await assertReadable('#metronome-volume-label');
    await assertReadable('#metronome-visual-label');
    await page.uncheck('#metronome-enabled');
    await escape();
    const loopWidth=async()=> (await page.locator('#btn-looper').boundingBox()).width;
    assert.equal(await loopWidth(),(await page.locator('#btn-tempo').boundingBox()).width);
    assert.equal(await page.textContent('#loop-label'),'');
    await page.click('#btn-looper');
    await assertReadable('#loop-count-in-label');
    await page.check('#practice-loop-enabled');
    await escape();
    const tempo = await page.innerText('#tempo-label');
    assert.match(tempo,/100% · \d+ BPM/);
    for (const [width,height] of [[320,640],[390,844],[480,320],[621,375],[667,375],
      [768,480],[844,390],[1024,768],[1100,768],[1280,844]]) {
      await page.setViewportSize({width,height});
      const stacked=await page.evaluate(()=>document.getElementById('btn-scores').getBoundingClientRect().bottom<=
        document.getElementById('play-pause-button').getBoundingClientRect().top);
      assert.equal(stacked,width<=620,'only narrow screens use a second toolbar row at '+width+'px');
      assert(await score.isVisible());
      await page.waitForFunction(()=>{
        const button=document.querySelector('#btn-instrument-toggle');
        const r=button.getBoundingClientRect();
        const zoom=document.querySelector('.pdf-zoom-control').getBoundingClientRect();
        return r.bottom<=zoom.top && r.top>=0 && button===document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      });
      assert.equal(await page.innerText('#tempo-label'),tempo);
      const showLoop=await page.isVisible('#btn-looper');
      assert.equal(await page.isVisible('#status-loop'),!showLoop);
      if(showLoop) {
        assert.match(await page.innerText('#btn-looper'),/\d+–\d+/);
        assert(await loopWidth()>44);
        assert(await page.locator('#btn-looper').evaluate(b=>b.scrollWidth<=b.clientWidth));
      }
      const fits = await page.evaluate(()=>{
        const buttons = [...document.querySelectorAll('#static-menu button')].filter(b=>b.offsetWidth)
          .map(b=>b.getBoundingClientRect());
        return buttons.every(a=>a.left>=0 && a.right<=innerWidth && buttons.every(b=>
          a===b || a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top));
      });
      assert(fits,'toolbar fits with PDF View and a loop at '+width+'px');
      if(width>620)assert(await page.locator('#static-menu').evaluate(el=>el.offsetHeight<80),'single row at '+width+'px');
    }
    await page.click('#btn-looper');
    await page.uncheck('#practice-loop-enabled');
    await escape();
    assert.equal(await loopWidth(),44);
    assert.equal(await page.textContent('#loop-label'),'');
    assert.equal(await page.textContent('#more-loop-label'),'');
    await score.press('Space');
    assert(await focused('#practice-result-title'));
    assert(!await page.locator('#practice-results').isVisible());
    assert(await page.locator('#practice-reset').isEnabled());
    assert.equal(await score.getAttribute('aria-expanded'),'true');
    await page.click('#results-close');
    assert(await focused('#practice-status'));
    const active = page.locator('#pdf-pages button.pdf-box.current');
    const other = page.locator('#pdf-pages button.pdf-box:not(.current)');
    const fill = button=>button.evaluate(async el=>{
      await Promise.all(el.getAnimations().map(animation=>animation.finished));
      return getComputedStyle(el).backgroundColor;
    });
    assert.equal(await page.locator('html').getAttribute('data-appearance'),'dark');
    assert.equal(await fill(other),'rgba(0, 0, 0, 0)');
    await other.hover();
    assert.equal(await fill(other),'rgba(0, 0, 0, 0)');
    assert.equal(await fill(active),'rgba(61, 164, 226, 0.14)');
    assert.equal(await page.locator('#pdf-resume-positions').textContent(),'Add note positions…');
    // The notation preference is independent of the printed measure box in all views.
    await page.click('#pdf-view-button');
    await page.click('#pdf-view-menu [data-view="split"]');
    await page.setViewportSize({width:390,height:844});
    const divider=page.locator('#pdf-divider');
    await divider.press('End');
    await page.waitForFunction(()=>document.querySelector('#btn-instrument-toggle').getBoundingClientRect().right <
      document.querySelector('#pdf-divider').getBoundingClientRect().left);
    await restore.click();
    assert(await page.isChecked('#show-fretboard'));
    await page.setViewportSize({width:1280,height:844});
    const bar=page.locator('#alphatab-wrapper .at-cursor-bar');
    await bar.waitFor();
    assert.equal(await fill(bar),'rgba(0, 0, 0, 0)');
    await page.click('#btn-display');
    await page.check('#display-popup #highlight-current-measure');
    await escape();
    assert.equal(await fill(bar),'rgba(61, 164, 226, 0.13)');
    assert.equal(await fill(active),'rgba(61, 164, 226, 0.14)');
    await page.click('#pdf-view-button');
    await page.click('#pdf-view-menu [data-view="pdf"]');
    await other.evaluate(el=>el.classList.add('outside-loop'));
    assert.equal(await fill(other),'rgba(65, 71, 79, 0.19)');

    await page.locator('#btn-tempo').click();
    await page.locator('#count-in-on-play').uncheck();
    await escape();
    await page.locator('#btn-practice').click();
    assert(await page.locator('#count-in-on-play').isHidden());
    assert.match(await page.locator('#practice-score-feedback > summary').textContent(),/Visual feedback/);
    // Leave enough controls expanded to push History below the visible panel.
    assert(await page.locator('#show-notation-feedback').isHidden());
    await page.locator('#practice-score-feedback > summary').click();
    assert(await page.locator('#show-notation-feedback').isVisible());
    await page.locator('.practice-input-filters > summary').click();
    await escape();
    await page.locator('#play-pause-button').click();
    await page.waitForFunction(()=>document.getElementById('toolbar-score-value').textContent.includes('%'));
    await score.click();
    assert(await page.locator('#results-popup').isVisible());
    assert.match(await page.innerText('#result-hint'),/Pause/);
    assert(!await page.locator('#practice-results').isVisible(),'hide the review while playing');
    await escape();
    await page.locator('#play-pause-button').click();
    await page.locator('#practice-results:not([hidden])').waitFor({state:'attached'});
    await score.press('Enter');
    assert(await focused('#practice-result-title'));
    assert.equal(await page.innerText('#tempo-label'),tempo);
    assert(await page.locator('#practice-results').isVisible());
    assert.equal(await page.textContent('#practice-result-score'),await page.textContent('#toolbar-score-value'));
    assert(Number(await page.textContent('#result-missed'))>0);
    await page.click('#result-breakdown summary');
    assert(await page.isVisible('#practice-result-summary'));
    await escape();
    assert(await focused('#practice-status'));
    await score.click();
    await page.click('#results-history');
    assert(await focused('#practice-history summary'));
    assert(await page.isVisible('#practice-history[open]'));
    assert(await page.locator('#practice-history summary').evaluate(el=>{
      const header=el.getBoundingClientRect(),panel=el.closest('#practice-popup').getBoundingClientRect();
      return header.top>=panel.top-1 && header.bottom<=panel.bottom+1;
    }),'Results → History reveals the focused heading even with other settings expanded');
    assert(!await page.isVisible('#results-popup'));
    await escape();
    await page.locator('#btn-practice').click();
    assert.equal(await page.locator('#practice-popup').evaluate(el=>el.scrollTop),0,
      'opening Practice normally returns to setup after visiting History');
    assert.deepEqual(errors,[]);
    console.log('Toolbar keyboard access, focus, mobile menus, results and Dark PDF measures passed.');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
