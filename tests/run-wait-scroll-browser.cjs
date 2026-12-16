const assert = require('node:assert/strict');
const {chromium} = require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer} = require('../local-web-server.cjs');

(async () => {
  const {nativeAlphaTab} = await import('./fretboard-fixtures.js');
  const at = nativeAlphaTab(), settings = new at.Settings(), parser = new at.importer.AlphaTexImporter();
  parser.initFromString('\\title "Wait scrolling" . ' + Array(32).fill('0.1.2 2.1.2').join(' | '), settings);
  const score = Buffer.from(new at.exporter.Gp7Exporter().export(parser.readScore(), settings));
  const server = createAppServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    for (const [view, follow] of [['notation', true], ['split', false], ['split', true]]) {
      const page = await browser.newPage({viewport:{width:1320, height:720}});
      let pdf;
      if (view === 'split') {
        await page.setContent('<p>Companion score</p>');
        pdf = await page.pdf();
      }
      await page.addInitScript(() => {
        const input = {id:'scroll-test', name:'Test MIDI', type:'input', state:'connected',
          addEventListener(_, fn) { this.receive = fn; }, removeEventListener() {}};
        Object.defineProperty(navigator, 'requestMIDIAccess', {value:async () => ({inputs:new Map([[input.id, input]])})});
        window.playTarget = () => {
          const pitch = state.waitTrainer.currentEvent.notes[0].midi;
          for (const status of [0x90, 0x80]) input.receive({data:new Uint8Array([status, pitch, 96]), timeStamp:performance.now()});
        };
      });
      await page.goto('http://127.0.0.1:' + server.address().port);
      await page.locator('#fretboard-content svg').waitFor({state:'attached'});
      await page.locator('#score-file-input').setInputFiles({name:'rows.gp', mimeType:'application/octet-stream', buffer:score});
      await page.evaluate(async () => {
        window.state = (await import('/js/app-state.js')).AppState;
        window.api = (await import('/js/alphatab-host.js')).getAlphaTabApi();
      });
      await page.waitForFunction(() => state.playerReady && api.boundsLookup?.isFinished && document.querySelector('#midi-input-select option[value="scroll-test"]'));
      if (view === 'split') {
        await page.locator('#pdf-file').setInputFiles({name:'companion.pdf', mimeType:'application/pdf', buffer:pdf});
        await page.locator('#pdf-view-button').click();
        await page.locator('#pdf-view-menu [data-view="split"]').click();
      }
      await page.evaluate(() => {
        const midi = document.querySelector('#midi-input-select');
        midi.value = 'scroll-test';
        midi.dispatchEvent(new Event('change'));
        document.querySelector('input[name="practice-mode"][value="wait"]').click();
        document.querySelector('#count-in-on-play').click();
        document.querySelector('#highlight-current-measure').click();
        window.pane = document.querySelector('#alphatab-wrapper');
      });
      await page.evaluate(follow => {
        const option = document.querySelector('#score-auto-scroll');
        if (option.checked !== follow) option.click();
      }, follow);
      await page.locator('#play-pause-button').click();
      await page.waitForFunction(() => state.waitTrainer.phase === 'waiting');
      await page.evaluate(() => { pane.scrollTop = 0; });
      // Track changes and pane resizing can briefly invalidate the native layout.
      const destination = await page.waitForFunction(() => api.boundsLookup?.isFinished &&
        api.score.masterBars.find(bar => api.boundsLookup.findMasterBarByIndex(bar.index)?.visualBounds.y >
          pane.scrollTop + pane.clientHeight)?.index);
      const target = await destination.jsonValue();
      for (let i = 0; i < target * 2; i++) {
        await page.evaluate(() => playTarget());
        await page.waitForFunction(index => state.waitTrainer.currentEventIndex === index &&
          state.waitTrainer.phase === 'waiting', i + 1);
      }
      // Wait for native cursor placement independently of the scroll result.
      await page.waitForFunction(target => {
        const expected = api.boundsLookup.findMasterBarByIndex(target).visualBounds;
        const cursor = pane.querySelector('.at-cursor-bar').getBoundingClientRect();
        return Math.abs(cursor.top - document.querySelector('#alphatab-container').getBoundingClientRect().top - expected.y) < 2;
      }, target);
      assert.equal(await page.evaluate(()=>getComputedStyle(pane.querySelector('.at-cursor-bar')).backgroundColor),
        'rgba(61, 164, 226, 0.13)');
      if (follow) {
        await page.waitForFunction(() => {
          const bar = pane.querySelector('.at-cursor-bar').getBoundingClientRect();
          const area = pane.getBoundingClientRect();
          return pane.scrollTop > 0 && bar.top >= area.top && bar.bottom <= area.bottom;
        }, null, {timeout:4000});
      } else {
        assert.equal(await page.evaluate(() => pane.scrollTop), 0);
      }
      assert.equal(await page.evaluate(() => state.isPlaying), false);
      console.log(view, 'Wait at measure', target + 1, 'with auto-scroll', follow, 'and notation scrollTop', await page.evaluate(() => pane.scrollTop));
      await page.close();
    }
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
