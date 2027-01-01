// Isolated profile only; never reloads the owner's browser or changes its library.
const {chromium} = require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createAppServer} = require('../local-web-server.cjs');
(async () => {
  let server, browser;
  try {
    let base = process.argv[2];
    if (!base) {
      server = createAppServer();
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      base = `http://127.0.0.1:${server.address().port}`;
    }
    browser = await chromium.launch({headless:true, channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const context = await browser.newContext({viewport:{width:1440,height:900}});
    const page = await context.newPage(), errors = [], remote = [];
    page.on('pageerror', error => errors.push(error.message));
    // Emulate offline internet access while allowing the local launcher origin.
    await context.route('**/*', route => {
      if (route.request().url().startsWith(base) || /^(blob:|data:)/.test(route.request().url())) return route.continue();
      remote.push(route.request().url()); return route.abort();
    });
    let guideReads = 0;
    await page.route('**/README.md', route => {
      if (++guideReads === 1) return route.fulfill({status:503,body:'Unavailable'});
      return route.continue();
    });
    await page.goto(base);
    await page.locator('#fretboard-content svg').waitFor();
    const snapshot = () => page.evaluate(async () => {
      const {AppState:s} = await import('./js/app-state.js');
      const {LibraryStore} = await import('./js/library-store.js');
      return {ready:s.playerReady, file:s.currentScoreFile?.fileName, title:s.score?.title,
        playing:s.isPlaying, count:s.expectedEvents.length, mode:s.mode,
        scores:(await new LibraryStore().list()).scores.length};
    });
    assert.equal((await snapshot()).scores, 0, 'no automatic first-run import');
    await page.locator('#btn-scores').click();
    assert.deepEqual(await page.locator('.library-folder-open').allTextContents(),['All Scores','Unfiled','Demo Scores']);
    assert.equal(await page.locator('#library-status').textContent(),'');
    const pdfHelp = page.getByRole('link',{name:'Open Built-in PDF tools in a new tab'});
    await page.getByRole('button',{name:'PDF',exact:true}).press('Tab');
    assert(await pdfHelp.evaluate(link=>link===document.activeElement));
    const [pdfGuide] = await Promise.all([page.waitForEvent('popup'),page.keyboard.press('Enter')]);
    await pdfGuide.locator('#guide-content[aria-busy=false] #built-in-pdf-tools').waitFor();
    assert.equal(pdfGuide.url(),base+'/README.html#built-in-pdf-tools');
    assert(await pdfGuide.locator('#built-in-pdf-tools').evaluate(el=>Math.abs(el.getBoundingClientRect().top-20)<10));
    await pdfGuide.close();
    assert(await page.locator('#scores-panel').isVisible());
    assert(await page.locator('#score-pdf-tools').isHidden());
    await page.getByRole('button',{name:'Demo Scores',exact:true}).click();
    assert(await page.locator('#library-import').isDisabled());
    assert(await page.locator('#library-manage-scores').isDisabled());
    await page.locator('#library-search').fill('easy-chords.gp');
    assert.equal(await page.locator('[data-demo-score]:visible').count(),1);
    await page.locator('#library-search').fill('');
    for (const [key,title,count] of [['melody','First notes',15],['chords','Easy chords',7],['picking','Gentle picking',29]]) {
      await page.locator(`[data-demo-score=${key}]`).click();
      await page.waitForFunction(async ({title,count}) => {
        const {AppState:s} = await import('./js/app-state.js');
        return s.playerReady && s.score?.title === title && s.expectedEvents.length === count;
      }, {title,count});
      const s = await snapshot(); assert.equal(s.playing,false); assert.equal(s.scores,0);
      await page.waitForFunction(()=>document.querySelector('#demo-score-status').textContent==='');
    }
    await page.locator('#library-save').click();
    await page.waitForFunction(() => document.querySelector('#library-status').textContent === 'Saved to the library.');
    await page.reload(); await page.locator('#fretboard-content svg').waitFor();
    assert.equal((await snapshot()).scores,1, 'only explicit Save persists');
    await page.locator('#btn-scores').click();
    for(const name of ['Zulu','Alpha']) {
      await page.locator('#library-new-folder').click();
      await page.getByRole('textbox',{name:'Folder name',exact:true}).fill(name);
      await page.getByRole('dialog').getByRole('button',{name:'Save',exact:true}).click();
      await page.waitForFunction(name=>[...document.querySelectorAll('.library-folder-open')].some(e=>e.textContent===name),name);
    }
    assert.deepEqual(await page.locator('.library-folder-open').allTextContents(),['All Scores','Unfiled','Alpha','Zulu','Demo Scores']);
    await page.getByRole('button',{name:'All Scores',exact:true}).click();
    await page.locator('.library-score-open').click();
    await page.waitForFunction(async () => { const {AppState:s} = await import('./js/app-state.js'); return s.playerReady && s.score?.title === 'Gentle picking'; });
    // A missing demo stays recoverable and reports an error rather than saving anything.
    await page.route('**/assets/demos/first-notes.gp', route => route.fulfill({status:404,body:'Missing'}));
    await page.getByRole('button',{name:'Demo Scores',exact:true}).click();
    await page.locator('[data-demo-score=melody]').click();
    await page.locator('#demo-score-status').filter({hasText:'could not be read'}).waitFor();
    assert(!(await page.locator('[data-demo-score=melody]').isDisabled()));
    assert.equal((await snapshot()).scores,1);
    await page.unroute('**/assets/demos/first-notes.gp');
    await page.keyboard.press('Escape');
    assert.equal(guideReads,0,'the app only reads the guide on demand');
    await page.locator('#btn-help').click();
    const quick = page.locator('#quick-start-content');
    await quick.filter({hasText:'could not load'}).waitFor();
    const link = page.locator('#help-popup').getByRole('link',{name:'Full Guide',exact:true});
    assert(await link.isVisible());
    assert.equal(await link.getAttribute('href'),'./README.html');
    assert(await page.locator('#help-popup a[href="./docs/MEDIA-SYNC.html"]').isVisible());
    await page.keyboard.press('Escape');
    await page.locator('#btn-help').click();
    await quick.locator('li').first().waitFor();
    const steps = await quick.locator('li').allTextContents();
    assert.equal(steps.length,5);
    assert.match(steps[2],/open, fret 1, fret 3, fret 1/);
    const overview = await quick.innerText();
    for (const label of ['Gentle picking','Listen only','Wait for Me','Realtime','Guitar Pro','MusicXML','MIDI','PDF','Media Sync']) {
      assert(overview.includes(label),label);
    }
    assert.equal(await quick.locator('h2, table, img').count(),0);
    const midi = quick.getByRole('link',{name:'MIDI connected'});
    assert.equal(await midi.getAttribute('href'),'./README.html#getting-clean-midi-from-a-standard-guitar');
    assert.equal(await midi.getAttribute('target'),'_blank');
    await page.keyboard.press('Escape');
    await page.locator('#btn-help').click();
    const licenseLink = page.locator('#help-popup a[href="README.html#license-and-source"]');
    assert.equal(await licenseLink.getAttribute('target'),'_blank');
    const [licenseGuide] = await Promise.all([context.waitForEvent('page'),licenseLink.click()]);
    await licenseGuide.locator('#license-and-source').waitFor();
    assert.match(await licenseGuide.locator('#license-and-source + p').textContent(), /AGPL/);
    const licenseResponse = await licenseGuide.request.get(`${base}/LICENSE`);
    assert.equal(licenseResponse.status(),200);
    assert.match(await licenseResponse.text(),/GNU AFFERO GENERAL PUBLIC LICENSE/);
    for (const width of [1440,390]) {
      await licenseGuide.setViewportSize({width,height:850});
      await licenseGuide.locator('#license-and-source').scrollIntoViewIfNeeded();
      assert(await licenseGuide.evaluate(() => document.documentElement.scrollWidth <= innerWidth),`license guide overflow at ${width}`);
      await licenseGuide.screenshot({path:path.join(process.env.TEMP || '.',`gts-license-${width}.png`)});
    }
    await licenseGuide.close();
    assert.equal(await link.getAttribute('target'),'_blank');
    const [guide] = await Promise.all([context.waitForEvent('page'),link.click()]);
    guide.on('pageerror', error => errors.push(error.message));
    await guide.waitForLoadState(); await guide.locator('#guide-content h1').waitFor();
    assert.match(await guide.locator('h1').textContent(), /Guitar Trainer Studio/);
    assert.deepEqual(steps,await guide.locator('#quick-start + ol li').allTextContents());
    assert.equal(guideReads,2,'Help retries failures and reuses the loaded section');
    await guide.locator('a[href="#scores-and-your-library"]').click();
    assert.equal(new URL(guide.url()).hash,'#scores-and-your-library');
    assert(await guide.locator('#scores-and-your-library').isVisible());
    assert.equal(await guide.locator('a[href^="#"]').evaluateAll(links => links.filter(link => !document.getElementById(link.hash.slice(1))).length),0,'all contents links resolve');
    // Every relative Markdown link points to an existing file in the checkout.
    const md = fs.readFileSync(path.join(__dirname,'../README.md'),'utf8');
    for (const [,target] of md.matchAll(/\]\(([^)]+)\)/g)) {
      if (!/^(https?:|#)/.test(target)) assert(fs.existsSync(path.resolve(__dirname,'..',target.split('#')[0])),target);
    }
    for (const width of [1440,390]) {
      await guide.setViewportSize({width,height:850});
      assert(await guide.evaluate(() => document.documentElement.scrollWidth <= innerWidth),`guide overflow at ${width}`);
      await page.setViewportSize({width,height:850});
      await page.keyboard.press('Escape');
      await page.locator('#btn-scores').click();
      assert(await page.locator('#scores-panel').evaluate(el => el.scrollWidth <= el.clientWidth + 1),`Scores overflow at ${width}`);
      await page.screenshot({path:path.join(process.env.TEMP || '.',`gts-scores-${width}.png`)});
      await guide.screenshot({path:path.join(process.env.TEMP || '.',`gts-guide-${width}.png`)});
    }
    // The two readers use relative Markdown links on GitHub and formatted
    // chapter links on the site. Follow the actual links at phone width.
    const ready = () => guide.locator('#guide-content[aria-busy=false] h1').waitFor();
    for (const section of ['built-in-pdf-tools','media-sync']) {
      await guide.locator('#contents summary').click();
      await guide.locator(`#contents a[href="#${section}"]`).click();
      assert.equal(new URL(guide.url()).hash,'#'+section);
      assert.equal(await guide.locator('#contents').evaluate(e=>e.open),false);
      assert(await guide.locator('article h2#'+section).isVisible());
    }
    await guide.locator('article a[href="#built-in-pdf-tools"]').click();
    assert(await guide.locator('#mark-measures-and-follow-the-beat').isVisible());
    const sections = await guide.locator('article h2, article h3').evaluateAll(headings=>headings.map(h=>h.id));
    assert.equal(sections[sections.indexOf('media-sync')-1],'optional-desktop-pdf-analysis');
    const [sheet] = await Promise.all([guide.waitForEvent('download'),
      guide.locator('article a[download][href$="/First-notes.pdf"]').click()]);
    assert.equal(sheet.suggestedFilename(),'First-notes.pdf');
    const pdf = fs.readFileSync(await sheet.path());
    assert(pdf.equals(fs.readFileSync(path.join(__dirname,'../docs/examples/First-notes.pdf'))));
    assert(await guide.locator('article img[src$="/pdf-markers.png"]').evaluate(img=>img.naturalWidth>0));
    await guide.locator('article a[href$="#attach-a-pdf-to-a-score"]').click();
    await ready();
    assert.equal(guide.url(),base+'/README.html?guide=reference#attach-a-pdf-to-a-score');
    await guide.locator('#attach-a-pdf-to-a-score').waitFor();
    await guide.goBack();
    await ready();
    await guide.locator('article a[href="#media-sync"]').click();
    await guide.locator('article a[href$="/docs/MEDIA-SYNC.html"]').click();
    await ready();
    assert.equal(guide.url(),base+'/docs/MEDIA-SYNC.html');
    assert.equal(await guide.locator('#contents').evaluate(e=>e.open),false);
    assert.equal(await guide.locator('article img').count(),4);
    assert(await guide.locator('article img').evaluateAll(images=>images.every(img=>img.naturalWidth>0)));
    assert(await guide.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    for (const file of ['Two-bars.gp','Two-bars.wav']) {
      const link = guide.locator(`article a[download][href$="${file}"]`);
      const [download] = await Promise.all([guide.waitForEvent('download'),link.click()]);
      assert.equal(download.suggestedFilename(),file);
      assert(fs.readFileSync(await download.path()).equals(fs.readFileSync(path.join(__dirname,'../docs/examples',file))));
    }
    await guide.locator('#contents summary').click();
    await guide.locator('#contents a[href="#timed-measures"]').click();
    assert.equal(await guide.locator('#contents').evaluate(e=>e.open),false);
    await guide.locator('article .screenshot').last().click();
    assert(await guide.locator('dialog[open] img').isVisible());
    await guide.keyboard.press('Escape');
    assert(await guide.locator('dialog').isHidden());
    await guide.locator('article a').filter({hasText:'More on recording controls'}).click();
    await ready();
    assert.equal(guide.url(),base+'/README.html?guide=recording');
    await guide.locator('article a').filter({hasText:'Start with the illustrated'}).click();
    await ready();
    assert.equal(guide.url(),base+'/docs/MEDIA-SYNC.html');
    await guide.locator('header [data-page=midi]').click();
    await ready();
    assert.equal(guide.url(),base+'/README.html?guide=midi');
    assert(await guide.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await guide.getByRole('link',{name:'Step and Trigger for strumming'}).click();
    assert.equal(new URL(guide.url()).hash,'#step-and-trigger-for-strumming');
    await guide.getByRole('heading',{name:'Step and Trigger for strumming'}).waitFor();
    await guide.locator('article a').filter({hasText:'Adjust MIDI tolerance'}).click();
    await ready();
    assert.equal(guide.url(),base+'/README.html?guide=reference#practice-and-midi-input-tolerance');
    await guide.locator('#practice-and-midi-input-tolerance').waitFor();
    await guide.goto(`${base}/README.html?guide=../AGENTS.md`);
    await ready();
    assert.equal(await guide.locator('h1').innerText(),'Guitar Trainer Studio');
    assert.equal(await guide.locator('header [data-page=player]').innerText(),'Full Guide');
    await guide.getByRole('link',{name:'held notes and muted strums'}).click();
    await ready();
    assert.equal(guide.url(),base+'/README.html?guide=reference#chords--strums');
    await guide.locator('#chords--strums').waitFor();
    await guide.locator('header [data-page=player]').click();
    await ready();
    await guide.locator('#getting-clean-midi-from-a-standard-guitar + p').getByRole('link',{name:'MIDI inputs'}).click();
    await ready();
    assert.equal(guide.url(),base+'/README.html?guide=midi');
    await guide.locator('article a[href="#try-before-you-buy"]').click();
    assert.equal(new URL(guide.url()).hash,'#try-before-you-buy');
    assert.match(await guide.locator('#try-before-you-buy + p + ul').innerText(),/MIDI Guitar 3.*MIDI Bass 3/);
    await guide.locator('article a').filter({hasText:'preview the practice gauges'}).click();
    await ready();
    assert.equal(guide.url(),base+'/README.html?guide=reference#when-the-gauges-appear');
    await guide.locator('#when-the-gauges-appear').waitFor();
    await guide.goto(`${base}/README.html#practice-modes-and-feedback`);
    await ready();
    await guide.locator('#practice-modes-and-feedback').waitFor();
    assert(await guide.locator('#practice-modes-and-feedback').evaluate(el => Math.abs(el.getBoundingClientRect().top - 20) < 10),'initial anchor scroll');
    await guide.route('**/README.md', route => route.fulfill({status:500,body:'Unavailable'}));
    await guide.reload();
    await guide.locator('#guide-content').filter({hasText:'could not load'}).waitFor();

    // Pair the actual guide download with the built-in First notes demo.
    await page.setViewportSize({width:1366,height:768});
    await page.goto(base);
    await page.locator('#btn-scores').click();
    await page.getByRole('button',{name:'Demo Scores',exact:true}).click();
    await page.locator('[data-demo-score=melody]').click();
    await page.locator('#pdf-attach:enabled').waitFor({state:'attached'});
    if (!await page.locator('#scores-panel').isVisible()) await page.locator('#btn-scores').click();
    await page.locator('[popovertarget=score-pdf-tools]').click();
    const [picker] = await Promise.all([page.waitForEvent('filechooser'),page.locator('#pdf-attach').click()]);
    await picker.setFiles({name:sheet.suggestedFilename(),mimeType:'application/pdf',buffer:pdf});
    await page.locator('#pdf-find').click();
    await page.locator('#pdf-use-score').waitFor();
    assert.equal(await page.locator('.pdf-review-boxes .pdf-box').count(),4);
    await page.locator('#pdf-use-score').click();
    await page.locator('#pdf-status').filter({hasText:'4 measures marked'}).waitFor();
    assert(await page.locator('#pdf-show-beats').isChecked());

    // Follow the illustrated lesson with the same public files as the reader.
    await page.goto(base);
    await page.locator('#fretboard-content svg').waitFor();
    // Resolve the module once. Each poll must return the current boolean,
    // never an import promise while the player is still switching sources.
    await page.evaluate(async () => { window.lessonState=(await import('./js/app-state.js')).AppState; });
    await page.locator('#score-file-input').setInputFiles(path.join(__dirname,'../docs/examples/Two-bars.gp'));
    await page.waitForFunction(() => {
      const s=window.lessonState;
      return s.playerReady && s.playbackTimeline?.measures.length===4 && s.currentScoreFile?.fileName==='Two-bars.gp' &&
        document.querySelector('#media-status').textContent.includes('Score ready');
    });
    await page.locator('#btn-media-sync').click();
    await page.locator('#media-popup').waitFor();
    const checkWalkthrough = async (panel) => {
      const help = panel.getByRole('link',{name:'Open the Media Sync guide in a new tab'});
      assert.equal(await help.getAttribute('rel'),'noopener');
      const [walkthrough] = await Promise.all([page.waitForEvent('popup'),help.click()]);
      await walkthrough.locator('#guide-content[aria-busy=false] h1').waitFor();
      assert.equal(walkthrough.url(),base+'/docs/MEDIA-SYNC.html');
      assert(await walkthrough.locator('#which-editor-am-i-looking-at').isVisible());
      await walkthrough.close();
      assert(await panel.isVisible());
    };
    await checkWalkthrough(page.locator('#media-popup'));
    assert.equal(await page.locator('#media-file').inputValue(),'');
    await page.locator('#media-file').setInputFiles(path.join(__dirname,'../docs/examples/Two-bars.wav'));
    await page.locator('#media-popup').waitFor({state:'hidden'});
    await page.waitForFunction(() => {
      const s=window.lessonState;
      return s.playerReady && s.media.preview && !document.querySelector('#media-auto-sync').disabled;
    });
    assert.equal(await page.locator('#media-sync-mode').inputValue(),'lesson');
    await page.locator('#media-auto-sync').click();
    await page.waitForFunction(() => {
      const s=window.lessonState;
      return s.media.timingPlan?.visits.length===4 && s.playerReady &&
        document.querySelector('#media-action-status').textContent.includes('Timing applied');
    });
    const {visits,gaps}=await page.evaluate(() => {
      const plan=window.lessonState.media.timingPlan;
      return {visits:plan.visits.length,gaps:plan.intervals.map(gap=>[gap.startMs,gap.endMs])};
    });
    assert.equal(visits,4);
    assert.equal(gaps.length,1);
    assert(Math.abs(gaps[0][0]-4760)<100 && Math.abs(gaps[0][1]-11960)<100,'The break should match the walkthrough');
    await checkWalkthrough(page.locator('#media-editor'));
    assert(await page.evaluate(() => window.lessonState.media.preview));
    assert.equal(await page.evaluate(() => window.lessonState.media.timingPlan.visits.length),visits);
    await page.locator('#media-save-profile').click();
    await page.locator('#media-dirty').filter({hasText:'Saved profile'}).waitFor();
    await page.locator('#media-finish-editing').click();
    await page.locator('#btn-scores').click();
    await page.locator('#library-save').click();
    await page.locator('#library-status').filter({hasText:'Score, recording and sync timing saved'}).waitFor();
    assert.equal(errors.length,0,errors.join('\n')); assert.equal(remote.length,0,remote.join('\n'));
    console.log('PASS demos, guides, First notes PDF marking, Media Sync help before and after loading, screenshots, downloads, lesson, library save and offline navigation.');
  } finally {
    if (browser) await browser.close();
    if (server) await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {console.error(error);process.exitCode=1;});
