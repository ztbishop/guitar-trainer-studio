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
    const score = page.locator('button#toolbar-score-value');
    await score.press('Space');
    assert(await focused('#practice-popup *'),'the score shortcut still opens Practice before a session');
    assert(!await page.locator('#practice-results').isVisible());
    assert.equal(await score.getAttribute('aria-expanded'),'true');
    await escape();
    assert(await focused('#toolbar-score-value'));
    await scores.press('Enter');
    await page.locator('button[popovertarget="score-pdf-tools"]').press('Enter');
    await escape();
    assert(await page.locator('#scores-panel').isVisible(),'Escape dismisses the inner popover first');
    await page.locator('#library-new-folder').click();
    await escape();
    assert(await page.locator('#scores-panel').isVisible(),'canceling a library dialog preserves Scores');
    await escape();
    assert(await focused('#btn-scores'));

    await page.locator('#btn-more').press('Enter');
    assert(await focused('#more-popup button'));
    await page.locator('[data-launch-panel="display-popup"]').press('Space');
    assert(await focused('#appearance'));
    await page.locator('#appearance').selectOption('dark');
    await escape();
    assert(await focused('#btn-more'));
    assert.equal(await outline('#btn-more'),'solid');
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
        await page.locator('[data-launch-panel="tempo-popup"]').press('Enter');
        assert(await focused('#tempo-popup, #tempo-popup *'));
        await escape();
        assert(await focused('#btn-more'));
      }
    }
    await page.locator('#btn-tempo').press('Enter');
    await page.setViewportSize({width:800,height:844});
    await page.locator('#btn-tempo').waitFor({state:'hidden'});
    await escape();
    assert(await focused('#btn-more'),'resizing still returns focus to a visible trigger');
    await page.setViewportSize({width:1280,height:844});
    await openMappedPage(page);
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
    assert.equal(await fill(active),'rgba(61, 164, 226, 0.23)');
    await other.evaluate(el=>el.classList.add('outside-loop'));
    assert.equal(await fill(other),'rgba(65, 71, 79, 0.19)');

    await page.locator('#btn-practice').click();
    await page.locator('#count-in-on-play').uncheck();
    await escape();
    await page.locator('#play-pause-button').click();
    await page.waitForFunction(()=>document.getElementById('toolbar-score-value').textContent.includes('%'));
    await score.click();
    assert(await page.locator('#practice-popup').isVisible());
    assert(!await page.locator('#practice-results').isVisible(),'hide the review while playing');
    await escape();
    await page.locator('#play-pause-button').click();
    await page.locator('#practice-results:not([hidden])').waitFor({state:'attached'});
    await score.press('Enter');
    assert(await focused('#practice-results > summary'));
    assert(await page.locator('#practice-results[open]').isVisible());
    await escape();
    assert(await focused('#toolbar-score-value'));
    assert.deepEqual(errors,[]);
    console.log('Toolbar keyboard access, focus, mobile menus, results and Dark PDF measures passed.');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
