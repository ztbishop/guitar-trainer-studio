// Run with an unpacked copy of the previous main as the argument.
// Use a real HTTP cache. Playwright request interception disables it.
const {chromium} = require('playwright');
const {createAppServer} = require('../local-web-server.cjs');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

async function run() {
  assert.ok(process.argv[2], 'Pass the path to the previous site');
  const oldSite = createAppServer(path.resolve(process.argv[2]));
  const newSite = createAppServer();
  let site = oldSite;
  const prefix = '/guitar-trainer-studio/';
  const hits = [];
  const host = http.createServer((req, res) => {
    if (!req.url.startsWith(prefix)) return res.writeHead(404).end();
    req.url = req.url.slice(prefix.length - 1);
    if (req.url.startsWith('/desktop/')) return res.writeHead(404).end();
    hits.push(req.url);
    const write = res.writeHead;
    res.writeHead = function(code, headers) {
      headers['Cache-Control'] = /\.(?:m?js|css)(\?|$)/.test(req.url) ? 'public, max-age=600' : 'no-store';
      return write.call(this, code, headers);
    };
    site.emit('request', req, res);
  });
  await new Promise(resolve => host.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + host.address().port + prefix;
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome'});
    const returning = await browser.newPage();
    const errors = [];
    for (const step of ['previous', 'returning', 'fresh']) {
      const page = step === 'fresh' ? await browser.newPage() : returning;
      page.setDefaultTimeout(10000);
      page.on('pageerror', error => errors.push(error.message));
      hits.length = 0;
      await page.goto(url);
      await page.waitForFunction(() => !document.body.inert);
      assert.doesNotMatch(await page.locator('body').innerText(), /Trainer could not start/);
      await page.locator('#fretboard-content svg').first().waitFor({state:'attached'});
      if (step === 'previous') {
        assert.ok(hits.includes('/js/appearance.js'));
      } else {
        // A stable module must come from cache only on the returning visit.
        assert.equal(hits.includes('/js/appearance.js'), step === 'fresh');
        // A stale editor can still boot successfully but omit the new repair choices.
        await page.click('#btn-scores');
        await page.click('#text-tab-open');
        const harmonic = ['e|-<7>---|', ...'BGDAE'.split('').map(s => s + '|-------|')].join('\n');
        await page.fill('#tab-text', harmonic);
        await page.click('#tab-preview');
        await page.click('#tab-repairs > summary');
        await page.locator('#tab-repair-groups select').selectOption('1');
        assert.match(await page.innerText('#tab-repair-outcome'), /Written TAB available/);
        await page.click('#tab-repair-cancel');
        assert.equal(await page.inputValue('#tab-text'), harmonic);
        await page.getByRole('button', {name:'Harmonic pitch 19'}).click();
        assert.equal(await page.inputValue('#tab-text'), harmonic.replace('<7>', '-19'));
        await page.click('#tab-undo-correction');
        assert.equal(await page.inputValue('#tab-text'), harmonic);
        await page.click('#tab-close');
        if (!await page.isVisible('#scores-panel')) await page.click('#btn-scores');
        await page.click('[popovertarget=score-pdf-tools]');
        await page.click('#pdf-create-score');
        await page.locator('#pdf-analysis [data-field=arrange]').waitFor();
        for (const file of ['js/app-bootstrap.js','js/media-controls.js','js/media-timing-file.js','media-sync.css',
          'js/audio-sync-controls.js','js/audio-sync-score.js','js/media-timing-match.js',
          'js/score-drop.js','js/pdf-view-layout.js','menu-controls.css',
          'js/fretboard-ui.js','js/workspace-panels.js','js/wait-session.js','js/wait-chord-gesture.js','js/realtime-session.js','js/hex-tracking-spikes.js',
          'js/library-store.js','js/pdf-companion.js','js/pdf-editor-layout.js',
          'js/text-tab/text-tab-editor.js','js/text-tab/text-tab-import.js',
          'js/lesson-import.js','js/text-tab-dialog.js','js/text-tab/text-tab-notes.js',
          'js/text-tab/text-tab-guide.js',
          'js/text-tab/text-tab-directions.js','js/text-tab/text-tab-review.js',
          'js/text-tab/text-tab-repair.js','js/text-tab/text-tab-rows.js',
          'style.css','assets/styles/text-tab.css']) {
          // An unchanged, versioned stylesheet can legitimately stay cached
          // across a JS-only update. Verify both its active URL and contents.
          const fetched=hits.some(hit => hit.startsWith('/' + file + '?'));
          if(step==='returning' && file.endsWith('.css') && !fetched){
            const href=await page.locator('link[rel="stylesheet"][href^="./'+file+'?"]').evaluate(link=>link.sheet?.href);
            assert.ok(href?.startsWith(url+file+'?'),file);
            const css=root=>fs.readFileSync(path.resolve(root,file),'utf8').replaceAll('\r\n','\n');
            assert.ok(css(process.argv[2])===css(path.resolve(__dirname,'..')),file+' changed without a cache refresh');
          }else assert.ok(fetched,file);
        }
      }
      await page.goto(url + 'assets/pdf-recording.html');
      await page.locator('#pdf-map').waitFor({state:'attached'});
      assert.deepEqual(errors, []);
      console.log(step, 'passed');
      await page.goto('about:blank');
      site = newSite;
    }
  } finally {
    await browser?.close();
    host.close();
    host.closeAllConnections();
  }
}
run().catch(error => {console.error(error); process.exitCode = 1;});
