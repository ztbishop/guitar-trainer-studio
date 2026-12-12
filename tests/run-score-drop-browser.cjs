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
    const unknown = path.join(dir, 'notes.txt');
    const invalidMidi = path.join(dir, 'invalid.mid');
    await fs.writeFile(midi, Buffer.from('4d546864000000060000000100604d54726b0000000c00903c6060803c0000ff2f00','hex'));
    await fs.writeFile(xml, '<score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure></part></score-partwise>');
    for (const file of [pdf, audio, unknown, invalidMidi]) await fs.writeFile(file, 'unused');
    const notice = page.locator('#score-drop-notice');
    async function openEmpty() {
      await page.goto(home);
      await page.evaluate(async () => { window.testState = (await import('./js/app-state.js')).AppState; });
      await page.waitForFunction(() => testState.ui.playerStatus.includes('Choose'));
      assert.match(await page.locator('#score-empty-state').innerText(), /Drop a Guitar Pro/);
    }
    async function drop(files, selector = '#alphatab-wrapper') {
      const box = await page.locator(selector).boundingBox();
      const point = {x:box.x + box.width/2, y:box.y + box.height/2};
      for (const type of ['dragEnter', 'dragOver', 'drop']) {
        await client.send('Input.dispatchDragEvent', {type, ...point, data:{items:[], files, dragOperationsMask:1}});
      }
    }
    async function assertLoaded(file) {
      await page.waitForFunction(filename => testState.playerReady && testState.currentScoreFile?.fileName === filename, path.basename(file));
      assert.equal(await page.locator('#score-empty-state').isVisible(), false);
    }
    await openEmpty();
    await drop([pdf]);
    await page.locator('#pdf-open-choice').waitFor();
    assert.equal(await page.locator('#pdf-open-choice button').first().getAttribute('value'),'score');
    assert.match(await page.locator('#pdf-open-choice [value=create]').textContent(),/experimental/i);
    assert.equal(await page.locator('#pdf-open-choice [value=attach]').isVisible(),false);
    await page.locator('#pdf-open-choice [value=cancel]').click();
    for (const [files, expected] of [
      [[audio], 'recording'], [[unknown], 'Guitar Pro'],
      [[midi, gp], 'one score file']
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
    assert.equal(await page.evaluate(() => testState.isPlaying), false);
    assert.equal(await page.evaluate(async () => {
      const {LibraryStore} = await import('./js/library-store.js');
      return (await new LibraryStore().list()).scores.length;
    }), 0);
    await page.setViewportSize({width:390, height:844});
    await openEmpty();
    assert.ok(await page.locator('#score-empty-state a').isVisible());
    console.log('Chrome score drops passed for Guitar Pro, MIDI and MusicXML, rejected drops, loaded-score protection and picker replacement.');
  } finally {
    await browser?.close();
    server.close();
    await fs.rm(dir, {recursive:true, force:true});
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
