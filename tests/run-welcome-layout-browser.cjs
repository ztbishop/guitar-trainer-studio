// Real pane sizes in an isolated browser. The synthetic recent IDs are never opened.
const assert = require('node:assert/strict');
const {chromium} = require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer} = require('../local-web-server.cjs');

async function checkFrame(page, selector, radius, pseudo = null) {
  const frame = await page.locator(selector).evaluate((element, pseudo) => {
    const css = getComputedStyle(element, pseudo);
    return [css.borderRadius, css.borderStyle, css.borderWidth, css.borderColor, css.pointerEvents];
  }, pseudo);
  assert.deepEqual(frame.slice(0, 3), [radius + 'px', 'solid', '1px'], selector);
  assert.notEqual(frame[3], 'rgba(0, 0, 0, 0)', selector);
  if (pseudo) assert.equal(frame[4], 'none', 'the border cannot intercept PDF taps');
}

async function checkWelcome(page, width, height, rows) {
  await page.setViewportSize({width, height});
  const recent = page.locator('#start-recent-list button');
  await page.waitForFunction(rows =>
    [...document.querySelectorAll('#start-recent-list button')].filter(b => b.offsetWidth).length === rows, rows);
  assert.equal(await recent.count(), 3, 'resizing never discards older shortcuts');
  const result = await page.locator('#score-empty-state').evaluate(pane => {
    const controls = ['start-open', 'start-demo', 'start-midi', 'start-guide'];
    const visible = controls.every(id => {
      const button = document.getElementById(id);
      const r = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    return [visible, pane.scrollWidth - pane.clientWidth, pane.scrollHeight - pane.clientHeight];
  });
  assert.deepEqual(result, [true, 0, 0], 'visible controls without scrolling at ' + width + '×' + height);
  if (rows) assert(await recent.first().isVisible(), 'keep the newest shortcut first');
}

(async () => {
  const server = createAppServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({headless:true, channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page = await browser.newPage({viewport:{width:1418, height:720}});
    const origin = 'http://127.0.0.1:' + server.address().port;
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    await page.setContent('<p>Printed exercise</p>');
    const pdf = {name:'exercise.pdf', mimeType:'application/pdf', buffer:await page.pdf()};
    await page.addInitScript(() => {
      const titles = Array.from({length:3}, (_, i) => ({id:'item' + i, title:'Exercise ' + i + 'x'.repeat(120), folder:'f'.repeat(110)}));
      localStorage.setItem('gts.recentLibraryScores.v1', JSON.stringify(titles));
      Object.defineProperty(navigator, 'requestMIDIAccess', {value:undefined});
    });
    await page.goto(origin);
    await page.waitForSelector('#fretboard-content svg');
    const layout = await page.evaluate(()=>{
      const score = document.querySelector('.score-stage').getBoundingClientRect();
      const instrument = document.getElementById('fretboard-container').getBoundingClientRect();
      return [score.left, innerWidth - score.right, instrument.top - score.bottom, innerHeight - instrument.bottom];
    });
    assert.deepEqual(layout,[0,0,4,0],'edge-to-edge workspace with a 4px instrument gap');
    for (const [w,h,count] of [[1418,720,3], [1280,640,1], [390,844,3], [320,568,0], [844,390,0], [1418,720,3]]) {
      await checkWelcome(page, w, h, count);
    }
    // Change only the instrument height. The same window must now fit fewer rows.
    const handle = page.locator('#fretboard-container .panel-resizer');
    for (let i=0; i<4; i++) await handle.press('ArrowUp');
    await checkWelcome(page, 1418, 720, 2);
    await handle.press('Home');
    await checkWelcome(page, 1418, 720, 3);
    for (const theme of ['light', 'soft-light', 'dark']) {
      await page.evaluate(theme => {document.documentElement.dataset.appearance = theme;}, theme);
      await checkFrame(page, '.score-stage', 12);
      await checkFrame(page, '#fretboard-container', 7);
      assert.equal(await page.locator('#alphatab-wrapper').evaluate(e => getComputedStyle(e).borderColor),
        'rgba(0, 0, 0, 0)', 'no second border inside a single pane');
    }
    await page.click('#start-demo');
    await page.waitForFunction(() => document.body.classList.contains('has-score') && !document.querySelector('#pdf-attach').disabled);
    await page.click('#fretboard-settings');
    await page.selectOption('#instrument-view', 'keyboard');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#practice-keyboard');
    await checkFrame(page, '#fretboard-container', 7);
    await page.locator('#pdf-file').setInputFiles(pdf);
    await page.waitForSelector('.pdf-reading-page canvas');
    await checkFrame(page, '.score-stage', 12);
    await page.click('#pdf-view-button');
    await page.click('#pdf-view-menu [data-view="split"]');
    await checkFrame(page, '#alphatab-wrapper', 12);
    await checkFrame(page, '#pdf-view', 12, '::after');
    assert.equal(await page.locator('#pdf-view').evaluate(e => e.offsetWidth - e.clientWidth), 0,
      'framing consumes no PDF width');
    assert.equal((await page.locator('#pdf-divider').boundingBox()).width, 12);
    console.log('PASS responsive welcome shortcuts, instrument resizing, themes, notation, keyboard and split PDF frames.');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
