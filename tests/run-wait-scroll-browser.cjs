const assert = require('node:assert/strict');
const {chromium} = require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer} = require('../local-web-server.cjs');

// Use a saved measure box on page one and only saved note positions on page two.
async function seedMarks(page, pdf) {
  await page.evaluate(async bytes => {
    const {fingerprint}=await import('/js/library-store.js');
    const {buildPdfIndex}=await import('/js/pdf-attack-index.js');
    const {pdfWrittenPart}=await import('/js/alphatab-host.js');
    const track=String(state.practiceTrackId);
    const bar=buildPdfIndex(state.playbackTimeline,track,pdfWrittenPart(track)).score[23];
    const box={page:1,x:.15,y:.2,w:.5,h:.12};
    const anchor={box:{...box,page:2},source:24,signature:bar.signature,needsReview:false,
      points:bar.attacks.map((a,i)=>({t:a.key,x:(i+1)/(bar.attacks.length+1)}))};
    const markers={showBoxes:true,tracks:{[track]:{enabled:true,anchors:{1:{...anchor,source:1,box},24:anchor}}}};
    const hash=await fingerprint(new Uint8Array(bytes));
    localStorage.setItem('gts.pdf.v1.'+state.currentScoreFile.hash+'.'+hash,JSON.stringify({boxes:{1:box,2:{...box,page:2,y:.45},3:{...box,page:2,y:.65},7:{...box,page:2,y:.85}},markers}));
  },Array.from(pdf));
}

// Exercise row repair using the visible editor, including cancellation, a page
// break and an existing gap before a correctly numbered later passage.
async function checkRowRepair(page,readBoxes) {
  const el=id=>page.locator('#pdf-'+id);
  const row=async()=>{
    await el('repair-row').click();
    await page.getByRole('dialog').getByRole('button',{name:/^Row 1 ·/}).click();
  };
  const split=async()=>{
    const box=page.locator('#pdf-boxes .pdf-box').first();
    await box.scrollIntoViewIfNeeded();
    const b=await box.boundingBox();
    await page.mouse.click(b.x+b.width/2,b.y+b.height/2);
  };
  await el('page').selectOption('1');
  const first=page.getByRole('slider',{name:'Move start of measure 1',exact:true});
  const before=await readBoxes();
  const handle=edge=>page.locator('#pdf-boxes [data-height-edge$="-'+edge+'"]').first();
  await row();await split();
  await el('action').selectOption('draw');
  const draft=page.locator('#pdf-boxes .pdf-box').first();
  const last=page.getByRole('slider',{name:'Move end of measure 2',exact:true});
  const originalWidth=(await draft.boundingBox()).width;
  const lastBox=page.locator('#pdf-boxes .pdf-box').last();
  const rightWidth=(await lastBox.boundingBox()).width;
  await last.press('ArrowLeft');
  assert((await lastBox.boundingBox()).width<rightWidth);
  assert.equal((await draft.boundingBox()).width,originalWidth);
  await first.press('ArrowRight');
  assert((await draft.boundingBox()).width<originalWidth);
  assert.deepEqual(await readBoxes(),before,'a draft start must not change saved boxes');
  const divider=page.locator('#pdf-boxes .pdf-barline');
  const gapEnd=page.locator('[data-gap-edge="end"]');
  const gapStart=page.locator('[data-gap-edge="start"]');
  await divider.press('Enter');
  await gapEnd.press('ArrowLeft');
  assert(await gapEnd.evaluate(el=>el===document.activeElement));
  assert.deepEqual(await readBoxes(),before,'a gap preview must not change saved boxes');
  const originalHeight=(await draft.boundingBox()).height;
  await handle('bottom').press('ArrowDown');
  assert((await draft.boundingBox()).height>originalHeight);
  assert.deepEqual(await readBoxes(),before,'a height preview must not change saved boxes');
  assert.match(await el('status').textContent(),/2 later boxes move from 2–3 to 3–4/);
  await el('cancel').click();
  assert.deepEqual(await readBoxes(),before);
  await row();await split();
  await el('measure').selectOption('32');
  assert(await el('use').isDisabled(),'block overflow before saving');
  await el('measure').selectOption('1');
  await el('use').click();
  const forward=await readBoxes();
  assert.deepEqual(forward[3],before[2]);
  assert.deepEqual(forward[4],before[3]);
  assert.deepEqual(forward[7],before[7]);
  assert.equal(await el('height-scope').inputValue(),'measure');
  async function drag(control,dx,dy) {
    await control.scrollIntoViewIfNeeded();
    const b=await control.boundingBox();
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
    await page.mouse.down();
    await page.mouse.move(b.x+b.width/2+dx,b.y+b.height/2+dy,{steps:4});
    await page.mouse.up();
  }
  await drag(handle('bottom'),0,12);
  const single=await readBoxes();
  assert(single[1].h>forward[1].h);
  assert.equal(single[1].y,forward[1].y);
  assert.deepEqual(single[2],forward[2]);
  await el('height-scope').selectOption('row');
  await drag(handle('bottom'),0,8);
  const aligned=await readBoxes();
  assert(aligned[1].h>single[1].h);
  assert.equal(aligned[2].h,aligned[1].h);
  await handle('top').press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  assert(await handle('top').evaluate(el=>el===document.activeElement));
  const taller=await readBoxes();
  for (const n of [1,2]) {
    assert(taller[n].y<aligned[n].y);
    assert(Math.abs(taller[n].y+taller[n].h-aligned[n].y-aligned[n].h)<1e-8);
    assert.equal(taller[n].x,forward[n].x);
    assert.equal(taller[n].w,forward[n].w);
  }
  for (const n of [3,4,7]) assert.deepEqual(taller[n],forward[n]);
  // Whole row affects height only. The first start must leave the divider fixed.
  assert.equal(await page.locator('.pdf-start-handle').count(),1);
  assert.equal(await page.locator('.pdf-end-handle').count(),1);
  await first.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  assert(await first.evaluate(el=>el===document.activeElement));
  const nudged=await readBoxes();
  const width=(await el('sheet').boundingBox()).width;
  assert(Math.abs((nudged[1].x-taller[1].x)*width-2)<1e-8);
  await drag(first,10,0);
  const moved=await readBoxes();
  assert(moved[1].x>nudged[1].x);
  assert(Math.abs(moved[1].x+moved[1].w-taller[1].x-taller[1].w)<1e-8);
  for (const n of [2,3,4,7]) assert.deepEqual(moved[n],taller[n]);
  await drag(last,-10,0);
  const trimmed=await readBoxes();
  assert.equal(trimmed[2].x,moved[2].x);
  assert(trimmed[2].w<moved[2].w);
  for (const n of [1,3,4,7]) assert.deepEqual(trimmed[n],moved[n]);
  await divider.click();
  assert.deepEqual(await readBoxes(),trimmed,'a tap alone must not save a gap');
  await drag(gapStart,12,0);
  const gap=await readBoxes();
  assert(gap[2].x>trimmed[2].x);
  assert(Math.abs(gap[2].x+gap[2].w-trimmed[2].x-trimmed[2].w)<1e-8);
  for(const n of [1,3,4,7])assert.deepEqual(gap[n],trimmed[n]);
  await drag(gapEnd,-8,0);
  assert((await readBoxes())[1].w<gap[1].w);
  await drag(gapStart,-40,0);
  assert.equal(await divider.count(),1);
  const closed=await readBoxes();
  assert(Math.abs(closed[1].x+closed[1].w-closed[2].x)<1e-8);
  await el('height-scope').selectOption('measure');
  await row();
  await el('action').selectOption('join');
  await split();
  assert.match(await el('status').textContent(),/2 later boxes move from 3–4 to 2–3/);
  await el('use').click();
  const joined=await readBoxes();
  assert.deepEqual(Object.keys(joined),Object.keys(before));
  assert.equal(joined[1].x,moved[1].x);
  assert(Math.abs(joined[1].x+joined[1].w-trimmed[2].x-trimmed[2].w)<1e-8);
  for (const n of [2,3,7]) assert.deepEqual(joined[n],before[n]);
  // Direct edits work on any drawn row, persist immediately and keep the
  // current tool when moving between pages. No scan or row picker required.
  await el('tool').selectOption('split');
  await split();
  assert.match(await el('progress').textContent(),/Saved in this browser · 5 boxes/);
  assert.deepEqual((await readBoxes())[3],before[2]);
  await el('page').selectOption('2');
  assert.equal(await el('tool').inputValue(),'split');
  await split();
  const multiple=await readBoxes();
  assert.equal(Object.keys(multiple).length,6);
  assert.deepEqual(multiple[5],before[3]);
  assert.deepEqual(multiple[7],before[7]);
  assert.equal(await el('review').isVisible(),false);
  await el('tool').selectOption('join');
  await split();
  await el('page').selectOption('1');
  await split();
  assert.deepEqual(Object.keys(await readBoxes()),Object.keys(before));
  await el('tool').selectOption('draw');
  await el('map').click();
}

async function checkSplitClicks(page) {
  for (const number of [24,1]) {
    const button=page.getByRole('button',{name:'Go to measure '+number,exact:true});
    for (let i=0;i<2;i++) {
      await page.evaluate(n=>{pane.scrollTop=n===1 ? pane.scrollHeight : 0;},number);
      await button.click();
      await page.waitForFunction(n=>{
        const bounds=api.boundsLookup.findMasterBarByIndex(n-1).visualBounds;
        const top=document.querySelector('#alphatab-container').getBoundingClientRect().top+bounds.y;
        const area=pane.getBoundingClientRect();
        return top>=area.top-1 && top+bounds.h<=area.bottom+1 &&
          Math.abs(state.tickPosition-state.playbackTimeline.measures[n-1].startTick)<=3;
      },number,{timeout:5000});
    }
    const position=await page.evaluate(n=>{
      const scroll=document.querySelector('#pdf-scroll');
      scroll.scrollTop=n===1 ? scroll.scrollHeight : 0;
      const beat=api.score.tracks[0].staves[0].bars[n-1].voices[0].beats[0];
      const b=api.boundsLookup.findBeat(beat).realBounds;
      const origin=document.querySelector('#alphatab-container').getBoundingClientRect();
      return [origin.left+b.x+b.w/2,origin.top+b.y+b.h/2];
    },number);
    await page.mouse.click(...position);
    await page.waitForFunction(n=>{
      const target=document.querySelector('#pdf-pages button[data-measure="'+n+'"]').getBoundingClientRect();
      const area=document.querySelector('#pdf-scroll').getBoundingClientRect();
      return target.top>=area.top-1 && target.bottom<=area.bottom+1;
    },number);
  }
}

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
        await page.setContent('<p>Companion score</p><p style="break-before:page">Page two</p>');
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
        await seedMarks(page,pdf);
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
      if (view === 'split') {
        await checkSplitClicks(page);
        await page.locator('#btn-scores').click();
        await page.locator('button[popovertarget="score-pdf-tools"]').click();
        await page.locator('#pdf-start-marking').click();
        const markings=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(
          Object.keys(localStorage).find(key=>key.startsWith('gts.pdf.v1.')))));
        const original=await markings();
        await checkRowRepair(page,async()=>(await markings()).boxes);
        const saved=await markings();
        const anchors=Object.values(saved.markers.tracks)[0].anchors;
        const previous=Object.values(original.markers.tracks)[0].anchors;
        assert.deepEqual(anchors[1],{...previous[1],needsReview:true});
        assert.deepEqual(anchors[24],previous[24]);
      }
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
