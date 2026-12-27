const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer} = require('../local-web-server.cjs');

(async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'gts-score-drop-'));
  const server = createAppServer();
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const home = 'http://127.0.0.1:' + server.address().port + '/';
    browser = await chromium.launch({channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page = await browser.newPage();
    const client = await page.context().newCDPSession(page);
    const gp = path.resolve(__dirname, '../assets/demos/first-notes.gp');
    const midi = path.join(dir, 'exercise.MID');
    const xml = path.join(dir, 'exercise.musicxml');
    const pdf = path.join(dir, 'handout.pdf');
    const audio = path.join(dir, 'take.mp3');
    const unknown = path.join(dir, 'notes.unknown');
    const invalidMidi = path.join(dir, 'invalid.mid');
    await fs.writeFile(midi, Buffer.from('4d546864000000060000000100604d54726b0000000c00903c6060803c0000ff2f00','hex'));
    await fs.writeFile(xml, '<score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure></part></score-partwise>');
    for (const file of [pdf, audio, unknown, invalidMidi]) await fs.writeFile(file, 'unused');
    const png = path.join(dir, 'page-1.png'), jpg = path.join(dir, 'page-2.jpg');
    await page.setContent('<svg width="640" height="150"><path d="M20 40h600 M20 48h600 M20 56h600 M20 64h600 M20 72h600 M20 40v32 M320 40v32 M620 40v32" fill="none" stroke="black"/></svg>');
    await page.screenshot({path:png});
    await page.screenshot({path:jpg});
    const scan = {name:'exercise.pdf', mimeType:'application/pdf', buffer:await page.pdf()};
    const review = page.locator('dialog.score-image-review');
    const action = name => review.locator('[data-field="'+name+'"]');
    const pasteImage = selector => page.evaluate(async selector => {
      const canvas = document.createElement('canvas');
      const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/webp'));
      const clipboardData = new DataTransfer();
      clipboardData.items.add(new File([blob],'paste.webp',{type:'image/webp'}));
      const paste = new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true});
      document.querySelector(selector).dispatchEvent(paste);
      return paste.defaultPrevented;
    },selector);
    const notice = page.locator('#score-drop-notice');
    async function openEmpty() {
      await page.goto(home);
      await page.evaluate(async () => { window.testState = (await import('./js/app-state.js')).AppState; });
      await page.waitForFunction(() => testState.ui.playerStatus.includes('Choose'));
      assert.match(await page.locator('#score-empty-state').innerText(), /Drop Guitar Pro, MusicXML, MIDI, PDF, Trainer JSON or a \.txt TAB with optional MIDI/);
    }
    async function drop(files, selector = '#alphatab-wrapper') {
      const box = await page.locator(selector).boundingBox();
      const point = {x:box.x + box.width/2, y:box.y + box.height/2};
      // The protocol response can precede the page's drop handler on a busy machine.
      await page.evaluate(() => {
        window.dropComplete = new Promise(resolve => document.addEventListener('drop', () => resolve(true), {once:true}));
      });
      for (const type of ['dragEnter', 'dragOver', 'drop']) {
        await client.send('Input.dispatchDragEvent', {type, ...point, data:{items:[], files, dragOperationsMask:1}});
      }
      await page.evaluate(() => window.dropComplete);
    }
    async function assertLoaded(file) {
      await page.waitForFunction(filename => testState.playerReady && testState.currentScoreFile?.fileName === filename, path.basename(file));
      assert.equal(await page.locator('#score-empty-state').isVisible(), false);
    }
    await openEmpty();
    const tab = path.join(dir, 'study.txt');
    await fs.writeFile(tab, 'e|-0-|\nB|---|\nG|---|\nD|---|\nA|---|\nE|---|');
    for (const files of [[tab], [tab, midi]]) {
      await drop(files);
      await page.waitForFunction(() => document.querySelector('#tab-text').value.startsWith('e|-0-|'));
      assert.equal(await page.isVisible('#tab-midi-info'), files.length===2);
      assert.equal(await page.evaluate(() => !!testState.currentScoreFile), false);
      await page.click('#tab-clear');
      await page.click('#tab-close');
    }
    await drop([pdf]);
    await page.locator('#pdf-analysis [data-field=alternate]').waitFor();
    assert.match(await page.locator('#pdf-analysis [data-field=alternate]').textContent(),/Open digital score/);
    assert.match(await page.locator('#pdf-analysis [data-field=use]').textContent(),/experimental/i);
    assert(await page.locator('#pdf-attach').isHidden());
    assert.equal(await pasteImage('body'),false,'paste does not interrupt a modal');
    await page.locator('#pdf-analysis [data-field=cancel]').click();
    assert.equal(await pasteImage('#library-search'),false,'paste leaves text fields alone');
    assert.equal(await pasteImage('body'),true);
    await action('result').locator('canvas').waitFor();
    await action('cancel').click();
    await review.waitFor({state:'detached'});
    await drop([jpg,png]);
    await action('result').locator('canvas').waitFor();
    assert.deepEqual(await action('pages').locator('button').evaluateAll(buttons=>buttons.map(b=>b.title)),['page-2.jpg','page-1.png']);
    await action('down').click();
    assert.equal(await action('pages').locator('button').first().getAttribute('title'),'page-1.png');
    await action('build').click();
    await page.locator('#pdf-analysis [data-field=cancel]').click();
    await page.locator('#pdf-cleanup-file').setInputFiles(scan);
    await action('warning').waitFor();
    await action('result').locator('canvas').waitFor();
    await action('cancel').click();
    await review.waitFor({state:'detached'});
    for (const [files, expected] of [
      [[audio], 'recording'], [[unknown], 'Guitar Pro'],
      [[midi, gp], 'one score file'], [[png, gp], 'one score file'], [[pdf, jpg], 'one score file']
    ]) {
      await drop(files);
      assert.ok((await notice.innerText()).includes(expected));
      assert.equal(page.url(), home);
      assert.ok(await page.locator('#score-empty-state').isVisible());
      assert.equal(await page.locator('#pdf-recording-room').evaluate(room => room.open), false);
    }
    await drop([gp], '#btn-scores');
    assert.match(await notice.innerText(), /empty notation area/);
    const failed = page.waitForEvent('dialog');
    await Promise.all([drop([invalidMidi]), failed.then(dialog => dialog.dismiss())]);
    await drop([gp]);
    await assertLoaded(gp);
    // Two separate drops must keep the original Guitar Pro session.
    const sheet=path.resolve(__dirname,'../docs/examples/First-notes.pdf');
    await page.evaluate(()=>{window.loadedScore=testState.currentScoreFile;});
    await drop([pdf]);
    await notice.filter({hasText:'Could not attach'}).waitFor();
    await drop([sheet]);
    await page.locator('#pdf-find').waitFor();
    assert(await page.isHidden('#pdf-analysis'));
    assert(await page.evaluate(()=>loadedScore===testState.currentScoreFile));
    const replacementPdf=path.join(dir,'replacement.pdf');
    await fs.writeFile(replacementPdf,scan.buffer);
    const cancel=page.waitForEvent('dialog').then(async dialog=>{
      const message=dialog.message();
      await dialog.dismiss();
      assert.match(message,/Replace .*First-notes.pdf/);
    });
    await Promise.all([drop([replacementPdf],'#pdf-view'),cancel]);
    assert(await page.isVisible('#pdf-find'));
    const originalPage=await page.locator('#pdf-page option').first().elementHandle();
    page.once('dialog',dialog=>dialog.accept());
    await drop([replacementPdf],'#btn-scores');
    await page.waitForFunction(option=>!option.isConnected,originalPage);
    assert(await page.evaluate(()=>loadedScore===testState.currentScoreFile));
    for (const file of [gp, midi, xml]) {
      await openEmpty();
      await drop([file]);
      await assertLoaded(file);
      await drop([file === gp ? midi : gp]);
      assert.match(await notice.innerText(), /choose another score/);
      await assertLoaded(file);
    }
    await page.locator('#score-file-input').setInputFiles(gp);
    await assertLoaded(gp);
    await drop([png,jpg]);
    await action('build').click();
    await page.locator('#pdf-analysis [data-field=alternate]').click();
    const pageCount = () => page.locator('#pdf-page option').count();
    await page.locator('#pdf-page option').nth(1).waitFor({state:'attached'});
    await page.locator('#btn-scores').click();
    await page.locator('button[popovertarget=score-pdf-tools]').click();
    await page.locator('#pdf-cleanup').click();
    await action('warning').waitFor();
    await action('reset').click();
    const unchanged = page.waitForEvent('dialog').then(async dialog => {
      const message = dialog.message();
      await dialog.accept();
      return message;
    });
    await action('build').click();
    assert.match(await unchanged,/No page adjustments/);
    assert.equal(await pageCount(),2,'unchanged scan keeps the attachment');
    await page.locator('#pdf-cleanup').evaluate(button=>button.click());
    await action('remove').click();
    const replacement = page.waitForEvent('dialog').then(async dialog => {
      const message = dialog.message();
      await dialog.dismiss();
      return message;
    });
    await action('build').click();
    assert.match(await replacement,/measure boxes.*note positions/);
    assert.equal(await pageCount(),2,'declining replacement keeps both pages');
    await page.locator('#pdf-file').setInputFiles(png);
    await action('build').click();
    await page.waitForFunction(()=>document.querySelector('#pdf-page').length===1);
    await assertLoaded(gp);
    assert.equal(await page.evaluate(() => testState.isPlaying), false);
    assert.equal(await page.evaluate(async () => {
      const {LibraryStore} = await import('./js/library-store.js');
      return (await new LibraryStore().list()).scores.length;
    }), 0);
    // Real file drops, including shuffled sets and replacing a loaded score.
    const wav=path.resolve(__dirname,'../docs/examples/Two-bars.wav');
    const other=path.resolve(__dirname,'../docs/examples/Two-bars.gp');
    const timing=path.join(dir,'take.timesync.json'), text=path.join(dir,'marks.txt');
    await fs.writeFile(timing,'[[0,1],[2,5],[4,15]]');
    await fs.writeFile(text,'0 0.5\n4 14');
    const media=id=>page.locator('#media-'+id);
    const visibleReview=async name=>{
      await media('paste-status').filter({hasText:name}).waitFor();
      assert(await media('editor').isVisible());
      assert(await page.evaluate(()=>testState.media.preview && testState.media.editing && !testState.isPlaying));
    };
    await openEmpty();
    await drop([timing,wav]);
    assert.match(await notice.innerText(),/score first/);
    await drop([timing,wav,sheet,gp],'#btn-scores');
    await visibleReview('take.timesync.json');
    await assertLoaded(gp);
    assert(await page.locator('#pdf-view').isHidden());
    await media('options-back').click();
    await media('finish-editing').click();
    await page.locator('#pdf-find').waitFor();
    const toggle=page.locator('#pdf-view-button');
    const amber=()=>toggle.evaluate(button=>getComputedStyle(button,'::after').backgroundColor==='rgb(255, 189, 85)');
    assert(await amber());
    await page.click('#pdf-map');
    const checked=()=>page.locator('#pdf-view-menu [aria-pressed=true]').evaluateAll(nodes=>nodes.map(el=>el.dataset.view));
    for(const mode of ['notation','split','pdf']){
      await toggle.click();
      await page.click('#pdf-view-menu [data-view="'+mode+'"]');
      await toggle.click();
      await page.click('#pdf-view-mark');
      await page.locator('#pdf-find').waitFor();
      assert.deepEqual(await checked(),[mode]);
      assert.equal(await page.isVisible('#pdf-divider'),mode==='split');
      await page.click('#pdf-map');
      assert.deepEqual(await checked(),[mode]);
      assert.equal(await page.isHidden('#pdf-view'),mode==='notation');
    }
    await toggle.click();
    await page.click('#pdf-view-mark');
    await page.click('#pdf-find');
    await page.click('#pdf-use-score');
    assert.equal(await amber(),false);
    await drop([wav,timing],'#pdf-view');
    await visibleReview('take.timesync.json');
    await media('options-back').click();
    await media('finish-editing').click();
    await drop([text],'#btn-scores');
    await visibleReview('marks.txt');
    await media('apply-pasted-sync').click();
    await media('options-back').click();
    await drop([other,wav,audio,timing]);
    assert.match(await notice.innerText(),/at most one digital score/);
    await drop([other,wav,tab],'#btn-scores');
    await notice.filter({hasText:'valid timing file'}).waitFor();
    assert(await media('replace').isHidden());
    await assertLoaded(gp);
    await drop([other,wav,timing],'#btn-scores');
    await media('replace').locator('[value=cancel]').click();
    await assertLoaded(gp);
    assert.deepEqual(await page.evaluate(()=>testState.media.points.map(p=>p.millisecondOffset)),[500,14000]);
    await drop([timing,other,wav],'#btn-scores');
    await media('replace').locator('[value=discard]').click();
    await visibleReview('take.timesync.json');
    await assertLoaded(other);
    assert.doesNotMatch(await page.textContent('#pdf-attach'),/Detach/);
    await drop([wav,text],'#media-source-card');
    await visibleReview('marks.txt');
    await media('options-back').click();
    await drop([timing,wav],'#media-timeline');
    await visibleReview('take.timesync.json');
    await media('options-back').click();
    await drop([replacementPdf],'#media-timeline');
    await notice.filter({hasText:'PDF attached'}).waitFor();
    assert(await media('editor').isVisible());
    assert(await page.isHidden('#pdf-view'));
    await media('finish-editing').click();
    await page.locator('#pdf-find').waitFor();
    await assertLoaded(other);
    await drop([gp,sheet],'#btn-scores');
    await assertLoaded(gp);
    await page.locator('#pdf-view').waitFor();
    assert(await media('editor').isHidden());
    assert(await page.isHidden('#pdf-find'),'Previously marked PDF opens for reading');
    assert.equal(await amber(),false);
    await drop([wav],'#btn-scores');
    await media('editor').waitFor();
    assert.equal(await media('popup').isVisible(),false);
    console.log('Passed recording, timing, PDF and score sets, replacement, View shortcut and saved boxes.');
    await page.setViewportSize({width:390, height:844});
    await openEmpty();
    assert.ok(await page.locator('#score-empty-state a').isVisible());
    await page.locator('#score-file-input').setInputFiles([png,jpg]);
    await action('result').locator('canvas').waitFor();
    assert(await review.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    await action('cancel').click();
    console.log('Passed digital score drops, image pages, protected paste, scan review, replacement cancellation and phone picker.');
  } finally {
    await browser?.close();
    server.close();
    await fs.rm(dir, {recursive:true, force:true});
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
