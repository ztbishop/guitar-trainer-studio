// Run with Node and Playwright. Both input files are generated in memory.
const {chromium} = require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const {createAppServer} = require('../local-web-server.cjs');

function twoBarMidi() {
  const track = [];
  for (const pitch of [60,62,64,65,67,69,71,72]) {
    track.push(0, 0x90, pitch, 96, 96, 0x80, pitch, 0);
  }
  track.push(0, 0xff, 0x2f, 0);
  return Buffer.concat([Buffer.from('MThd'), Buffer.from([0,0,0,6,0,0,0,1,0,96]),
    Buffer.from('MTrk'), Buffer.from([0,0,0,track.length]), Buffer.from(track)]);
}

(async () => {
  const server = createAppServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({channel:process.env.GTS_BROWSER_CHANNEL || 'chrome', headless:true});
    const page = await browser.newPage();
    const staff='<svg width="600" height="90"><path d="M10 20h560 M10 28h560 M10 36h560 M10 44h560 M10 52h560 M10 20v32 M570 20v32" fill="none" stroke="black"/></svg>';
    const chord='<svg width="90" height="104" style="display:block"><text x="12" y="15">A7</text><path d="M12 24h42v42H12z M26 24v42 M40 24v42 M12 38h42 M12 52h42" fill="none" stroke="black"/></svg>';
    await page.setContent('<div>'+staff+'</div><div style="break-before:page;padding-top:180px">'+chord+staff+'</div>');
    const pdf = {name:'exercise.pdf', mimeType:'application/pdf', buffer:await page.pdf()};
    const extraStaff=staff.replace('M570 20v32','M150 20v32 M290 20v32 M570 20v32');
    await page.setContent('<div>'+staff+'</div><div style="break-before:page;padding-top:180px">'+extraStaff+'</div>');
    const extraPdf={...pdf,name:'extra.pdf',buffer:await page.pdf()};
    const system=(x,y,w)=>'<path fill="none" stroke="black" d="'+
      Array.from({length:5},(_,i)=>'M'+x+' '+(y+i*6)+'h'+w).join(' ')+
      ' M'+x+' '+y+'v24 M'+(x+w)+' '+y+'v24"/>';
    const mixedPage='<svg width="600" height="320">'+system(20,80,370)+system(445,80,125)+
      '<text x="25" y="165">A different exercise</text>'+system(25,225,550)+'</svg>';
    await page.setContent('<style>@page{size:600px 800px;margin:0}body{margin:0}</style>'+mixedPage+
      '<div style="break-before:page">'+mixedPage+'</div>');
    const excerptPdf={...pdf,name:'exercises.pdf',buffer:await page.pdf({preferCSSPageSize:true})};
    const midi = {name:'exercise.mid', mimeType:'audio/midi', buffer:twoBarMidi()};
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.evaluate(async () => {window.practiceState = (await import('/js/app-state.js')).AppState;});
    await page.waitForFunction(() => practiceState.ui.playerStatus.includes('Choose'));
    await require('./pdf-xml-beats.cjs')(page);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const openPdfMenu=async()=>{
      await page.locator('#btn-scores').click();
      await page.locator('button[popovertarget="score-pdf-tools"]').click();
    };
    const readPage=async number=>{
      assert(await page.locator('#pdf-page').isHidden());
      await page.locator('#pdf-scroll').evaluate((pane,n)=>{pane.scrollTop=n===1?0:pane.scrollHeight;},number);
      await page.waitForFunction(n=>document.querySelector('#pdf-page').value===String(n),number);
    };
    const markMeasures=async()=>{
      await openPdfMenu();
      await page.locator('#pdf-start-marking').click();
      assert.ok(await page.locator('#pdf-toolbar').isVisible());
      assert.ok(await page.locator('#pdf-toolbar #pdf-page').isVisible());
    };
    const loadPair = async (name=midi.name, attachment=pdf) => {
      // The old score now stays ready until the replacement passes validation.
      // This scenario also reopens the same filename with a different PDF.
      await page.evaluate(()=>{window.previousScore=practiceState.currentScoreFile;});
      await page.locator('#score-file-input').setInputFiles({...midi,name});
      await page.waitForFunction(() => practiceState.currentScoreFile!==window.previousScore &&
        practiceState.playerReady && !document.querySelector('#pdf-attach').disabled);
      const loaded = await page.evaluate(() => ({
        bars:practiceState.playbackTimeline.measures.length, pitches:practiceState.expectedEvents.map(e => e.pitches[0]),
        bytes:practiceState.currentScoreFile.bytes.length
      }));
      assert.deepEqual(loaded, {bars:2, pitches:[60,62,64,65,67,69,71,72], bytes:midi.buffer.length});
      await page.locator('#pdf-file').setInputFiles(attachment);
      await page.waitForFunction(() => !document.querySelector('#pdf-view').hidden && document.querySelector('.pdf-reading-page canvas'));
    };
    // This score expects a second measure on page two. The generated PDF has
    // only one box there, so the first missing barline is halfway across.
    const note='<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note>';
    const xml='<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part></part-list>'+
      '<part id="P1"><measure number="1" width="200"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>'+note+'</measure>'+
      '<measure number="2" width="100"><print new-page="yes"/>'+note+'</measure>'+
      '<measure number="3" width="100">'+note+'</measure></part></score-partwise>';
    await page.locator('#score-file-input').setInputFiles({name:'layout.musicxml',mimeType:'application/xml',buffer:Buffer.from(xml)});
    await page.waitForFunction(()=>practiceState.playerReady && !document.querySelector('#pdf-attach').disabled);
    await page.locator('#pdf-file').setInputFiles(pdf);
    await page.locator('#pdf-find').click();
    await page.locator('#pdf-use-score').waitFor();
    assert.match(await page.locator('#pdf-status').innerText(),/Page 2, row 1 .*missing divider before measure 3/);
    // The same command returns to a pending review without restarting it.
    await openPdfMenu();
    assert(await page.locator('#pdf-start-order').isDisabled());
    await page.locator('#pdf-start-marking').click();
    assert(await page.locator('#pdf-use-score').isVisible());
    assert.ok(await page.locator('#pdf-use-score').isEnabled());
    await page.locator('#pdf-show-issue').click();
    assert.equal(await page.locator('#pdf-page').inputValue(),'2');
    await page.locator('#pdf-correct-page').click();
    const marker=page.locator('.pdf-scan-issue');
    assert.equal(await marker.getAttribute('data-kind'),'missing');
    await page.locator('#pdf-action').selectOption('split');
    const spot=await marker.boundingBox();
    await page.mouse.click(spot.x+spot.width/2,spot.y+spot.height/2);
    assert.equal(await marker.count(),0);
    assert.ok(await page.locator('#pdf-show-issue').isHidden());
    await page.locator('#pdf-cancel').click();
    // With a real midpoint for comparison, the surplus stroke at 25%
    // can be joined. Compare, edit the original, cancel and scan afresh.
    await page.locator('#pdf-file').setInputFiles(extraPdf);
    await page.waitForFunction(()=>document.querySelector('#pdf-page').value==='1');
    const compare=page.locator('#pdf-toggle-corrections'), change=page.locator('#pdf-show-change');
    const preview=page.locator('.pdf-review-boxes .pdf-box');
    await page.locator('#pdf-find').click();
    await page.locator('#pdf-use-score').waitFor();
    assert.ok(await change.isVisible(),await page.locator('#pdf-status').innerText());
    assert.equal(await preview.count(),3);
    await change.click();
    assert.match(await page.locator('#pdf-status').innerText(),/removed divider inside measure 2/);
    await compare.click();
    assert.equal(await preview.count(),4);
    assert.ok(await page.locator('#pdf-use-score').isDisabled());
    assert.match(await page.locator('#pdf-status').innerText(),/Page 2 has boxes past the last written measure \(3\)/);
    await page.locator('#pdf-show-issue').click();
    await page.locator('#pdf-correct-page').click();
    await page.locator('#pdf-action').selectOption('join');
    const firstBox=await page.locator('#pdf-boxes .pdf-box').first().boundingBox();
    await page.mouse.click(firstBox.x+firstBox.width/2,firstBox.y+firstBox.height/2);
    await page.locator('#pdf-use').click();
    assert.equal(await preview.count(),3);
    assert.ok(await compare.isHidden());
    await page.locator('#pdf-cancel').click();
    assert.equal(await page.locator('#pdf-pages button[data-measure]').count(),0);
    await page.locator('#pdf-find').click();
    await change.waitFor();
    await compare.click();
    await compare.click();
    await page.locator('#pdf-use-score').click();
    assert.equal(await page.locator('#pdf-pages button[data-measure]').count(),3);
    assert.equal(await page.locator('.pdf-scan-change').count(),0);
    await markMeasures();
    await page.locator('#pdf-mark-positions').click();
    assert(await page.locator('#pdf-cursor-setup').isVisible());
    await page.locator('#pdf-cursor-close').click();
    await page.locator('#pdf-tool').selectOption('split');
    await page.locator('#pdf-correct').click();
    assert(await page.locator('#pdf-divider').isVisible());
    assert(await page.locator('#pdf-sheet').isHidden());
    assert(await page.locator('#pdf-toolbar').isHidden());
    assert(await page.locator('#pdf-restore-order').isHidden());
    const order=page.locator('#pdf-order');
    assert.match(await order.innerText(),/Use only if the music plays correctly/);
    const beforePreview=await page.evaluate(()=>practiceState.tickPosition);
    await page.locator('#pdf-from').selectOption('2');
    await page.locator('#pdf-through').selectOption('3');
    await page.waitForFunction(()=>document.querySelectorAll('.pdf-repeat-bar').length===2);
    assert.equal(await page.locator('.pdf-repeat-selected').count(),2);
    await page.locator('#pdf-through').selectOption('2');
    await page.locator('#pdf-pages button[data-measure="1"]').click();
    assert.equal(await page.locator('#pdf-first').inputValue(),'1');
    assert.equal(await page.evaluate(()=>practiceState.tickPosition),beforePreview);
    if(process.env.GTS_PDF_SCREENSHOT)await page.screenshot({path:process.env.GTS_PDF_SCREENSHOT+'-desktop.png'});
    assert.equal(await page.locator('#pdf-last').innerText(),'1');
    assert.match(await page.locator('#pdf-order-preview').innerText(),/digital measure 3 will show PDF measure 2/);
    await page.locator('#pdf-apply-range').click();
    const pair=()=>page.evaluate(()=>JSON.parse(localStorage[Object.keys(localStorage).find(k=>k.startsWith('gts.pdf.v1.') && JSON.parse(localStorage[k]).mapping)]));
    assert.deepEqual((await pair()).mapping,[1,1,2]);
    assert(!await page.locator('#pdf-order-saved').evaluate(e=>e.open));
    await page.locator('#pdf-order-saved summary').click();
    await order.getByRole('button',{name:/^Edit Digital/}).click();
    await page.locator('#pdf-unmap').check();
    assert(await page.locator('#pdf-first').isDisabled());
    await page.locator('#pdf-apply-range').click();
    assert.deepEqual((await pair()).mapping,[1,null,2]);
    await page.locator('#pdf-order-done').click();
    assert(await page.locator('#pdf-divider').isHidden());
    assert.equal(await page.locator('#pdf-tool').inputValue(),'split');
    assert.equal(await page.locator('.pdf-repeat-bar').count(),0);
    assert(await page.locator('#pdf-map').isVisible());
    await page.locator('#pdf-map').click();
    await openPdfMenu();
    await page.locator('#pdf-start-order').click();
    await page.setViewportSize({width:320,height:700});
    assert(await order.evaluate(d=>d.scrollWidth<=d.clientWidth && d.getBoundingClientRect().right<=innerWidth));
    if(process.env.GTS_PDF_SCREENSHOT)await page.screenshot({path:process.env.GTS_PDF_SCREENSHOT});
    await page.locator('#pdf-order-saved summary').click();
    await order.getByRole('button',{name:/^Remove Digital/}).click();
    assert(await page.locator('#pdf-restore-order').isHidden());
    await page.locator('#pdf-order-done').click();
    await page.setViewportSize({width:1280,height:720});
    assert(await page.locator('#pdf-map').isHidden());
    // Single-note measures have no confirmed spacing. Mark just one by
    // hand and ensure that reopening a draft preserves it without analysis.
    const cursorSetup=async()=>{
      await openPdfMenu();
      await page.locator('#pdf-resume-positions').click();
      await page.locator('#pdf-manual').click();
      await page.locator('#pdf-highlight-review').waitFor();
    };
    const field=name=>page.locator('#pdf-highlight-review [data-field="'+name+'"]');
    await cursorSetup();
    assert.equal(await field('bar').locator('option').count(),3);
    assert(await field('save').isDisabled());
    assert(await field('undo').isDisabled());
    await field('auto-next-missing').check();
    await field('picture').click();
    await field('picture').click();
    assert.equal(await field('bar').inputValue(),'3');
    if(process.env.GTS_PDF_SCREENSHOT){
      const dialog=page.locator('#pdf-highlight-review');
      await dialog.screenshot({path:process.env.GTS_PDF_SCREENSHOT+'-undo.png'});
    }
    await page.setViewportSize({width:375,height:740});
    assert.match(await field('status').innerText(),/1 missing position · 1 in this measure/);
    assert(await field('status').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
    assert.equal((await field('undo').boundingBox()).y,(await field('save').boundingBox()).y);
    if(process.env.GTS_PDF_SCREENSHOT){
      await page.locator('#pdf-highlight-review').screenshot({path:process.env.GTS_PDF_SCREENSHOT+'-undo-mobile.png'});
    }
    await field('undo').click();
    await page.setViewportSize({width:1280,height:720});
    assert.equal(await field('bar').inputValue(),'2');
    assert(await field('save').isEnabled());
    await page.keyboard.press('Control+z');
    assert.equal(await field('bar').inputValue(),'1');
    assert(await field('save').isDisabled());
    assert(await field('undo').isDisabled());
    await field('auto-next-missing').uncheck();
    await field('picture').click();
    await field('cancel').click();
    await cursorSetup();
    assert(await field('save').isDisabled(),'Cancel discards a manual draft');
    assert(await field('undo').isDisabled());
    await field('picture').click();
    await field('save').click();
    await page.locator('.pdf-note-cursor').waitFor();
    await markMeasures();
    assert.equal(await page.locator('#pdf-mark-positions').innerText(),'Edit note positions…');
    await page.locator('#pdf-map').click();
    await openPdfMenu();
    const markers=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('gts.pdf.v1.'))
      .map(k=>JSON.parse(localStorage[k]).markers).find(m=>m && Object.keys(m.tracks).length));
    const beforeCorrection=await markers();
    assert(beforeCorrection);
    await page.locator('#pdf-start-order').click();
    await page.locator('#pdf-first').selectOption('2');
    await page.locator('#pdf-apply-range').click();
    assert.deepEqual((await pair()).mapping,[2,3,null]);
    assert.deepEqual(await markers(),beforeCorrection);
    await page.locator('#pdf-order-done').click();
    await page.locator('[name=practice-mode][value=wait]').evaluate(n=>n.click());
    await page.locator('#play-pause-button').click();
    const shifted=page.locator('[data-measure="2"].current .pdf-beat-mark.live');
    await shifted.waitFor();
    assert(await page.locator('.pdf-note-cursor').isHidden());
    await openPdfMenu();
    await page.locator('#pdf-show-beats').uncheck();
    assert(await shifted.isHidden());
    await page.locator('#pdf-show-beats').check();
    assert(await shifted.isVisible());
    await page.locator('#pdf-start-order').click();
    page.once('dialog',d=>d.accept());
    await page.locator('#pdf-order-saved summary').click();
    await page.locator('#pdf-restore-order').click();
    await page.locator('#pdf-order-done').click();
    await page.locator('.pdf-note-cursor').waitFor();
    assert.deepEqual(await markers(),{...beforeCorrection,showBeats:true});
    await page.locator('#stop-button').click();
    await page.locator('[name=practice-mode][value=realtime]').evaluate(n=>n.click());
    await cursorSetup();
    assert.equal(await field('markers').locator('i.selected').count(),1);
    assert.match(await field('status').textContent(),/2 missing/);
    await field('cancel').click();
    assert.equal(await page.locator('#pdf-pages button[data-measure]').count(),3);
    await loadPair(midi.name,excerptPdf);
    const areaButton=page.locator('#pdf-find-area'),useArea=page.getByRole('button',{name:'Use area boxes'});
    const draft=page.locator('#pdf-boxes .pdf-box');
    const dragArea=async(x,y,w,h)=>{
      const sheet=page.locator('#pdf-sheet');
      await sheet.evaluate((el,{y,h})=>{
        const pane=document.querySelector('#pdf-scroll'),rect=el.getBoundingClientRect();
        pane.scrollTop+=rect.top+(y+h/2)*rect.height/800-pane.getBoundingClientRect().top-pane.clientHeight/2;
      },{y,h});
      const rect=await sheet.boundingBox();
      await page.mouse.move(rect.x+x*rect.width/600,rect.y+y*rect.height/800);
      await page.mouse.down();
      await page.mouse.move(rect.x+(x+w)*rect.width/600,rect.y+(y+h)*rect.height/800);
      await page.mouse.up();
    };
    await areaButton.click();
    await dragArea(15,133,230,45);
    await page.waitForFunction(()=>document.querySelector('#pdf-status').textContent.includes('No measures found'));
    await dragArea(430,64,156,57);
    await useArea.waitFor();
    assert.equal(await draft.count(),1);
    const firstGeometry=await draft.evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top),parseFloat(el.style.width)]);
    assert.ok(Math.abs(firstGeometry[0]-445/6)<1 && Math.abs(firstGeometry[2]-125/6)<1);
    assert.ok(firstGeometry[1]>8 && firstGeometry[1]<11);
    await page.locator('#pdf-cancel').click();
    assert.equal(await draft.count(),0);
    await areaButton.click();await dragArea(430,64,156,57);await useArea.click();
    assert.equal(await page.locator('#pdf-measure').inputValue(),'2');
    await areaButton.click();await dragArea(15,205,570,70);await useArea.click();
    assert.equal(await draft.count(),2);
    await page.locator('#pdf-remove').click();
    await page.locator('#pdf-page').selectOption('2');
    await areaButton.click();await dragArea(15,205,570,70);await useArea.waitFor();
    await page.locator('#pdf-measure').selectOption('1');
    assert.ok(await useArea.isDisabled(),'an area cannot take a saved measure number');
    await page.locator('#pdf-measure').selectOption('2');await useArea.click();
    await page.locator('#pdf-map').click();
    assert.deepEqual(await page.locator('#pdf-pages button[data-measure]').evaluateAll(els=>
      els.map(el=>[el.dataset.measure,el.closest('[data-page]').dataset.page])),[['1','1'],['2','2']]);
    const batchPdf={...excerptPdf,buffer:Buffer.concat([excerptPdf.buffer,Buffer.from('\n% Batch edition\n')])};
    await loadPair(midi.name,batchPdf);
    const selectAreas=page.getByRole('button',{name:'Select multiple areas'});
    const scanAreas=page.locator('#pdf-scan-areas'),acceptBatch=page.locator('#pdf-use-score');
    await selectAreas.click();
    assert.ok(await scanAreas.isDisabled());
    await page.locator('#pdf-page').selectOption('2');
    await dragArea(15,205,570,70);
    await dragArea(25,210,530,45);
    assert.equal(await page.locator('.pdf-selected-area').count(),1);
    await page.locator('#pdf-page').selectOption('1');
    await dragArea(15,133,230,45);
    await page.getByRole('button',{name:'Undo last area'}).click();
    assert.equal(await page.locator('.pdf-selected-area').count(),1);
    await dragArea(430,64,156,57);
    await scanAreas.click();await acceptBatch.waitFor();
    const numbered=page.locator('.pdf-review-boxes .pdf-box');
    assert.deepEqual(await numbered.allTextContents(),['1','2']);
    await page.locator('#pdf-measure').selectOption('2');
    assert.ok(await acceptBatch.isDisabled());
    assert.match(await page.locator('#pdf-status').textContent(),/Page 2 has boxes past the last written measure \(2\)/);
    await page.locator('#pdf-measure').selectOption('1');
    assert.ok(await acceptBatch.isEnabled());
    await page.locator('#pdf-correct-page').click();
    await page.getByRole('button',{name:'Review selected areas'}).click();
    await acceptBatch.click();
    await loadPair(midi.name,batchPdf);
    const positions=await page.locator('#pdf-pages button[data-measure]').evaluateAll(els=>
      els.map(el=>[el.dataset.measure,el.closest('[data-page]').dataset.page,parseFloat(el.style.left)]));
    assert.deepEqual(positions.map(row=>row.slice(0,2)),[['1','1'],['2','2']]);
    assert.ok(positions[0][2]>70 && positions[1][2]<10);
    await markMeasures();
    await areaButton.click();await dragArea(430,64,156,57);await useArea.waitFor();
    assert.ok(await useArea.isDisabled(),'a saved measure blocks acceptance as soon as the scan finishes');
    assert.match(await page.locator('#pdf-status').textContent(),/Measure 1 is already marked on page 1/);
    await page.locator('#pdf-cancel').click();
    await selectAreas.click();
    await dragArea(430,64,156,57);await scanAreas.click();await acceptBatch.waitFor();
    assert.ok(await acceptBatch.isDisabled());
    assert.match(await page.locator('#pdf-status').textContent(),/Measure 1 is already marked on page 1/);
    await page.locator('#pdf-cancel').click();
    assert.equal(await page.locator('.pdf-selected-area, .pdf-review-boxes').count(),0);
    await loadPair();
    assert.equal(await page.locator('#pdf-page option').count(), 2);
    for (const pageNumber of [1,2]) {
      if(pageNumber===2) {
        await page.locator('#pdf-scroll').evaluate(el=>{el.scrollTop=el.scrollHeight;});
        await page.waitForFunction(()=>document.querySelector('#pdf-sheet').parentElement.dataset.page==='2');
        await page.locator('#pdf-page').selectOption('2');
      }
      if(pageNumber===2) {
        await page.locator('#pdf-find').click();
        await page.locator('#pdf-use-score').waitFor();
        assert.equal(await page.locator('#pdf-page').inputValue(),'1');
        await page.locator('#pdf-cancel').click();
        await page.locator('#pdf-page').selectOption('2');
        await page.locator('#pdf-find-page').click();
        await page.locator('#pdf-use').waitFor();
        const proposed=page.locator('#pdf-boxes .pdf-box');
        assert.equal(await proposed.count(),1);
        await page.locator('#pdf-action').selectOption('split');
        await proposed.first().scrollIntoViewIfNeeded();
        const box=await proposed.first().boundingBox();
        await page.mouse.click(box.x+box.width/2, box.y+box.height/2);
        assert.equal(await proposed.count(),2);
        assert.equal(await page.locator('#pdf-use').isDisabled(),true);
        await page.locator('#pdf-action').selectOption('join');
        await page.mouse.click(box.x+box.width/4, box.y+box.height/2);
        assert.equal(await proposed.count(),1);
        await page.locator('#pdf-use').click();
        continue;
      }
      const rect = await page.locator('#pdf-sheet').boundingBox();
      await page.mouse.move(rect.x + 20, rect.y + 25);
      await page.mouse.down(); await page.mouse.move(rect.x + 180, rect.y + 80); await page.mouse.up();
    }
    await page.locator('#pdf-map').click();
    assert.equal(await page.locator('#pdf-page').inputValue(), '1');
    assert.ok(await page.locator('#pdf-toolbar').isHidden());
    const toggle=page.locator('#pdf-view-button');
    const chooseView=async mode=>{
      await toggle.click();
      await page.locator('#pdf-view-menu [data-view="'+mode+'"]').click();
    };
    for(const width of [320,390,800,1280]) {
      await page.setViewportSize({width,height:850});
      const initial=await toggle.boundingBox();
      await chooseView('notation');
      assert.ok(await page.locator('#pdf-view').isHidden());
      assert.ok(await page.locator('#alphatab-wrapper').isVisible());
      const final=await toggle.boundingBox(),score=await page.locator('#alphatab-wrapper').boundingBox();
      assert.ok(final.x===initial.x && final.width===initial.width && Math.abs(final.y-initial.y)<=2,
        'the same toolbar space switches both ways');
      assert.ok(final.y+final.height<=score.y && final.x>=0 && final.x+final.width<=width);
      const clear=await toggle.evaluate(el=>{
        const box=el.getBoundingClientRect();
        return [box.left+4,box.right-4].every(x=>document.elementFromPoint(x,box.y+box.height/2)===el);
      });
      assert.ok(clear,'both edges of the switch are accessible at width '+width);
      await toggle.press('Enter');
      await page.locator('#pdf-view-menu [data-view="pdf"]').press('Enter');
      assert.ok(await page.locator('#pdf-view').isVisible());
    }
    await chooseView('split');
    await openPdfMenu();
    await page.locator('#pdf-start-order').click();
    await page.locator('#pdf-order-done').click();
    assert(await page.locator('#pdf-divider').isVisible());
    const divider=page.locator('#pdf-divider'),notation=page.locator('#alphatab-wrapper');
    const left=await notation.boundingBox(),right=await page.locator('#pdf-view').boundingBox();
    assert.ok(left.x+left.width<right.x && Math.abs(left.width-right.width)<=1);
    const handleBox=await divider.boundingBox();
    await page.mouse.move(handleBox.x+6,handleBox.y+50);
    await page.mouse.down();await page.mouse.move(handleBox.x+126,handleBox.y+50,{steps:8});
    assert.equal((await notation.boundingBox()).width,left.width,'dragging only moves the guide');
    await page.mouse.up();
    assert.ok((await notation.boundingBox()).width>left.width+110);
    await divider.press('Home');assert.equal(await divider.getAttribute('aria-valuenow'),'20');
    await divider.press('End');assert.equal(await divider.getAttribute('aria-valuenow'),'80');
    await divider.press('ArrowLeft');assert.equal(await divider.getAttribute('aria-valuenow'),'75');
    await chooseView('pdf');
    const resetButton=page.locator('#stop-button');
    const waitForResetBox=number=>page.waitForFunction(number=>{
      const box=document.querySelector('#pdf-pages .current'),rect=box?.getBoundingClientRect();
      const frame=document.querySelector('#pdf-scroll').getBoundingClientRect();
      return box?.dataset.measure===String(number) && rect.top>=frame.top && rect.bottom<=frame.bottom &&
        !practiceState.isPlaying;
    },number);
    // Browse away while already at the reset destination, first without a loop and then with one.
    await readPage(2);
    await resetButton.click();await waitForResetBox(1);
    await page.locator('#practice-loop-enabled').evaluate(el=>el.click());
    await page.locator('#practice-loop-start').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('change'));});
    await resetButton.click();await waitForResetBox(2);
    await readPage(1);
    await resetButton.click();await waitForResetBox(2);
    const scrollSpace=page.getByLabel('Space above staff');
    const measureSpace=()=>page.locator('#pdf-pages .current').evaluate(el=>{
      const rect=el.getBoundingClientRect(),pane=document.querySelector('#pdf-scroll');
      return {above:rect.top-pane.getBoundingClientRect().top, bottom:rect.bottom-pane.getBoundingClientRect().top,
        height:pane.clientHeight,width:el.closest('[data-page]').getBoundingClientRect().width};
    });
    await openPdfMenu();
    assert.equal(await scrollSpace.inputValue(),'standard');
    const standard=await measureSpace();
    assert.ok(standard.above>=standard.width*.15-1 && standard.bottom<=standard.height+1);
    await scrollSpace.selectOption('compact');
    const compact=await measureSpace();
    assert.ok(compact.above<standard.above);
    await scrollSpace.selectOption('extra');
    const extra=await measureSpace();
    assert.ok(extra.above>standard.above && extra.bottom<=extra.height+1);
    await page.evaluate(()=>{practiceState.ui.autoScroll=false;});
    await scrollSpace.selectOption('standard');
    assert.deepEqual(await measureSpace(),extra);
    await scrollSpace.selectOption('extra');
    await page.evaluate(()=>{practiceState.ui.autoScroll=true;});
    const shortPane=await page.addStyleTag({content:'#pdf-scroll {max-height:150px}'});
    await scrollSpace.selectOption('compact');await scrollSpace.selectOption('extra');
    const short=await measureSpace();
    assert.ok(short.above>=0 && short.above<extra.above && Math.abs(short.bottom-short.height)<=1);
    await shortPane.evaluate(el=>el.remove());
    await page.keyboard.press('Escape');await page.keyboard.press('Escape');
    // Restore the default loop bounds for the later controls checks.
    await page.locator('#practice-loop-start').evaluate(el=>{el.value='1';el.dispatchEvent(new Event('change'));});
    await page.locator('#practice-loop-enabled').evaluate(el=>el.click());
    await page.getByRole('button',{name:'Go to measure 2',exact:true}).click();
    const missingVisit=await page.evaluate(()=>{
      const timeline=practiceState.playbackTimeline,media=practiceState.media;
      const first=document.querySelector('#pdf-pages [data-measure="1"]'),status=document.querySelector('#pdf-status');
      try {
        practiceState.playbackTimeline={...timeline,measures:timeline.measures.filter(v=>v.measureNumber!==1)};
        first.click();const synth=status.textContent;
        practiceState.media={...media,preview:true};
        first.click();return [synth,status.textContent];
      } finally {practiceState.playbackTimeline=timeline;practiceState.media=media;}
    });
    assert.deepEqual(missingVisit,['This printed measure isn’t linked to a score measure.','This measure has no timing in the active recording.']);
    await page.getByRole('button',{name:'Go to measure 1',exact:true}).click();
    await waitForResetBox(1);
    await chooseView('split');
    for(let i=0;i<5;i++)await divider.press('ArrowLeft');
    const pdfZoom=page.locator('#pdf-zoom');
    const setZoom=(control,value)=>control.evaluate((el,value)=>{
      el.value=String(value);el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'));
    },value);
    await setZoom(pdfZoom,200);
    assert.equal(await page.locator('#score-zoom').inputValue(),'100');
    const pageWidth=()=>page.locator('#pdf-pages').evaluate(el=>el.offsetWidth);
    const wide=await pageWidth();
    await setZoom(page.locator('#score-zoom'),120);
    assert.equal(await pageWidth(),wide);
    assert.equal(await page.locator('#pdf-zoom-percent').textContent(),'200%');
    const savedZoom=await page.evaluate(()=>JSON.parse(localStorage.getItem('gts.displayPreferences')).ui);
    assert.deepEqual([savedZoom.zoomPercent,savedZoom.pdfZoomPercent],[120,200]);
    await setZoom(page.locator('#score-zoom'),100);
    const second=page.locator('#pdf-pages [data-measure="2"]');
    const playButton=page.locator('#play-pause-button');
    await page.locator('#count-in-on-play').evaluate(el=>{if(el.checked)el.click();});
    for(const mode of ['pdf','split']){
      await chooseView(mode);
      assert.equal(await pdfZoom.inputValue(),'200');
      await second.evaluate(el=>el.click());
      const startX=await page.locator('#pdf-scroll').evaluate(el=>el.scrollLeft);
      assert.ok(await second.evaluate(el=>el.offsetWidth>document.querySelector('#pdf-scroll').clientWidth));
      await playButton.click();
      await page.waitForFunction(start=>{
        const pane=document.querySelector('#pdf-scroll'),mark=pane.querySelector('[data-measure="2"] .pdf-beat-mark.live');
        const beat=mark?.getBoundingClientRect(),left=pane.getBoundingClientRect().left;
        return pane.scrollLeft>start+20 && beat && beat.left>=left-1 && beat.right<=left+pane.clientWidth+1;
      },startX);
      await resetButton.click();
    }
    await page.locator('#score-auto-scroll').evaluate(el=>el.click());
    await second.evaluate(el=>el.click());
    await page.locator('#pdf-scroll').evaluate(el=>{el.scrollLeft=0;el.scrollTop=0;});
    await playButton.click();
    await page.waitForFunction(()=>practiceState.tickPosition>practiceState.expectedEvents[6].startTick);
    assert.deepEqual(await page.locator('#pdf-scroll').evaluate(el=>[el.scrollLeft,el.scrollTop]),[0,0]);
    await resetButton.click();
    await page.locator('#score-auto-scroll').evaluate(el=>el.click());
    await setZoom(pdfZoom,100);
    await waitForResetBox(1);
    const scroll=page.locator('#pdf-scroll');
    await page.evaluate(()=>{practiceState.ui.autoScroll=false;});
    await scroll.evaluate(el=>{el.scrollTop=el.scrollHeight;});
    await page.waitForFunction(()=>document.querySelector('#pdf-page').value==='2');
    await page.getByRole('button',{name:'Go to measure 2',exact:true}).click();
    await scroll.evaluate(el=>{el.scrollTop=0;});
    await page.waitForFunction(()=>document.querySelector('#pdf-page').value==='1');
    assert.equal(await page.locator('#pdf-pages .current').getAttribute('data-measure'),'2');
    await page.getByRole('button',{name:'Go to measure 1',exact:true}).click();
    await page.evaluate(()=>{practiceState.ui.autoScroll=true;});
    await page.locator('#play-pause-button').click();
    const fallbackGuide=page.locator('#pdf-pages [data-measure="1"] .pdf-beat-mark.live');
    await fallbackGuide.waitFor();
    const fallback=await fallbackGuide.evaluate(mark=>({
      width:mark.getBoundingClientRect().width/mark.parentElement.getBoundingClientRect().width,
      outline:getComputedStyle(mark).outlineStyle,
      inset:getComputedStyle(mark.parentElement).getPropertyValue('--pdf-beat-inset'),
      height:mark.getBoundingClientRect().height,
      background:getComputedStyle(mark).backgroundColor
    }));
    // Subpixel scroll positions can produce a 13.999996px DOMRect in Chrome.
    assert.ok(Math.abs(fallback.height-14)<.01);
    assert.equal(fallback.inset,'');
    assert.ok(fallback.width>0 && fallback.width<.1,'unmatched beats have compact markers');
    assert.equal(fallback.outline,'dashed');
    assert.equal(fallback.background,'rgba(14, 86, 157, 0.23)');
    await page.waitForFunction(() => document.querySelector('#pdf-page').value === '2' && document.querySelector('#pdf-pages .current'));
    await page.locator('#play-pause-button').click();
    const otherPdf={...pdf,buffer:Buffer.concat([pdf.buffer,Buffer.from('\n% Another edition\n')])};
    await loadPair(midi.name,otherPdf);
    assert.equal(await page.locator('#pdf-scroll-space').inputValue(),'standard');
    await loadPair();
    assert.equal(await page.locator('#pdf-scroll-space').inputValue(),'extra');
    assert.equal(await page.locator('#pdf-map').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('#pdf-pages .current').count(), 1);
    await readPage(2);
    await page.getByRole('button',{name:'Go to measure 2',exact:true}).click();
    await page.waitForFunction(()=>Math.abs(practiceState.tickPosition-practiceState.playbackTimeline.measures[1].startTick)<=1);
    await openPdfMenu();await page.locator('#pdf-note').selectOption({index:2});
    await page.waitForFunction(()=>Math.abs(practiceState.tickPosition-practiceState.expectedEvents[5].startTick)<=1 && !practiceState.isPlaying);
    await page.locator('#practice-loop-enabled').evaluate(el=>el.click());
    await page.locator('#practice-loop-end').evaluate(el=>{el.value='1';el.dispatchEvent(new Event('change'));});
    await readPage(2);
    await page.locator('button.outside-loop').waitFor();
    await page.locator('#practice-loop-enabled').evaluate(el=>el.click());
    assert.equal(await page.locator('button.outside-loop').count(),0);
    // Re-scan page one with two proposed boxes. Measure two initially
    // belongs to page two, so a replacement must protect that assignment.
    await markMeasures();
    await page.locator('#pdf-page').selectOption('1');
    // Keep a hand-drawn first bar and recover a missing second page in one scan.
    await page.locator('#pdf-measure').selectOption('2');
    await page.locator('#pdf-remove').click();
    const digest=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
    const pairKey='gts.pdf.v1.'+digest(midi.buffer)+'.'+digest(pdf.buffer);
    const savedBoxes=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),pairKey);
    const manual=(await savedBoxes())[1];
    await page.locator('#pdf-find').click();
    await page.locator('#pdf-use-score').click();
    assert.deepEqual((await savedBoxes())[1],manual);
    assert.equal((await savedBoxes())[2].page,2);
    assert.equal(await page.locator('#pdf-pages button[data-measure]').count(),2);
    assert.ok(await page.locator('#pdf-toolbar').isHidden());
    await markMeasures();
    await page.locator('#pdf-find').click();
    await page.locator('#pdf-use-score').waitFor();
    assert.ok(await page.locator('#pdf-use').isHidden());
    assert.equal(await page.locator('[data-page="2"] .pdf-review-boxes .pdf-box').textContent(),'2');
    await page.locator('#pdf-scroll').evaluate(el=>{el.scrollTop=el.scrollHeight;});
    await page.waitForFunction(()=>document.querySelector('#pdf-sheet').parentElement.dataset.page==='2');
    assert.equal(await page.locator('#pdf-page').inputValue(),'2');
    await page.locator('#pdf-correct-page').click();
    assert.equal(await page.locator('#pdf-boxes .pdf-box').textContent(),'2');
    await page.locator('#pdf-action').selectOption('split');
    await page.locator('[data-page="2"] #pdf-boxes .pdf-box').click({force:true});
    assert.ok(await page.locator('#pdf-use-score').isDisabled());
    assert.match(await page.locator('#pdf-status').textContent(),/Page 2 has boxes past the last written measure \(2\)/);
    await page.getByRole('button',{name:'Review whole score'}).click();
    const warning=await page.locator('#pdf-status').textContent();
    assert.match(warning,/Page 2 has boxes past the last written measure \(2\)/);
    assert.doesNotMatch(warning,/to save/);
    await page.locator('#pdf-page').selectOption('1');
    assert.equal(await page.locator('[data-page="2"] .pdf-review-boxes .pdf-box').count(),2);
    await page.locator('#pdf-cancel').click();
    await page.locator('#pdf-page').selectOption('1');
    const splitFirstPage=async()=>{
      await page.locator('#pdf-find-page').click();
      await page.locator('#pdf-use').waitFor();
      const rect=await page.locator('#pdf-boxes .pdf-box').first().boundingBox();
      await page.locator('#pdf-action').selectOption('split');
      await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
      await page.locator('#pdf-action').selectOption('draw');
      await page.locator('#pdf-replace').check();
    };
    await splitFirstPage();
    assert.ok(await page.locator('#pdf-use').isDisabled());
    assert.match(await page.locator('#pdf-status').textContent(),/Measure 2 belongs to page 2 and is also proposed on page 1/);
    await page.locator('#pdf-cancel').click();
    await page.locator('#pdf-measure').selectOption('2');
    await page.locator('#pdf-remove').click();
    await page.locator('#pdf-page').selectOption('1');
    await splitFirstPage();
    const handle=page.getByRole('slider',{name:'Move barline before measure 2'});
    await handle.focus();
    const initial=Number(await handle.getAttribute('aria-valuenow'));
    await handle.press('ArrowRight');
    assert.ok(Number(await handle.getAttribute('aria-valuenow'))>initial);
    await page.locator('#pdf-use').click();
    const pos=await handle.boundingBox();
    await page.mouse.move(pos.x+pos.width/2,pos.y+pos.height/2);await page.mouse.down();
    await page.mouse.move(pos.x+1500,pos.y);await page.mouse.up();
    assert.equal(await handle.getAttribute('aria-valuenow'),await handle.getAttribute('aria-valuemax'));
    const maximum=await handle.getAttribute('aria-valuenow');
    await loadPair('exercise.midi');await markMeasures();
    assert.equal(await handle.getAttribute('aria-valuenow'),maximum);
    // Supply a real cloneable browser file handle through the picker. The
    // isolated test can remove this WAV without touching the user's files.
    await page.evaluate(async()=>{
      const directory=await navigator.storage.getDirectory();
      window.makeRecording=async()=>{
        const handle=await directory.getFileHandle('practice.wav',{create:true});
        const bytes=new Uint8Array(44+8000*2*6),v=new DataView(bytes.buffer);
        const tag=(offset,s)=>bytes.set(new TextEncoder().encode(s),offset);
        tag(0,'RIFF');v.setUint32(4,bytes.length-8,true);tag(8,'WAVE');tag(12,'fmt ');
        v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
        v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);
        tag(36,'data');v.setUint32(40,bytes.length-44,true);
        const writer=await handle.createWritable();await writer.write(bytes);await writer.close();return handle;
      };
      const picked=await makeRecording();window.showOpenFilePicker=async()=>[picked];
      document.querySelector('#media-choose-file').click();
    });
    await page.waitForFunction(()=>!document.querySelector('#media-save-profile').disabled);
    // Save once, then edit and save this same library score again without using Save profile.
    await page.locator('#btn-scores').click();
    await page.locator('#library-save').click();
    await page.waitForFunction(()=>document.querySelector('#library-status').textContent.includes('sync timing saved'));
    const firstProfile=await page.locator('#media-profile-select').inputValue();
    await page.evaluate(()=>{
      document.querySelector('#media-sync-json').value='[[0,0.25],[1,3],[2,5.5]]';
      document.querySelector('#media-apply-pasted-sync').click();
    });
    await page.locator('#library-save').click();
    await page.waitForFunction(()=>!document.querySelector('#library-save').disabled);
    await page.keyboard.press('Escape');
    // A subsequent box correction must be in the portable backup too.
    await handle.focus();await handle.press('ArrowLeft');
    const backup=await page.evaluate(async()=>new (await import('/js/library-store.js')).LibraryStore().backup());
    assert.equal(backup.version,4);assert.equal(backup.pdfs.length,1);
    assert.equal(backup.pdfs[0].data,pdf.buffer.toString('base64'));
    assert.deepEqual(backup.scores[0].pdf.boxes,await savedBoxes());
    assert.equal(backup.scores[0].recording.fileName,'practice.wav');
    assert.equal(backup.scores.length,1);assert.equal(backup.mediaProfiles.length,1);
    assert.equal(backup.scores[0].recordingProfileId,firstProfile);
    assert.deepEqual(backup.mediaProfiles[0].points.map(p=>p.millisecondOffset),[250,3000,5500]);
    assert.equal(Object.hasOwn(backup.scores[0],'recordingHandle'),false);
    const openSaved=async()=>{
      await page.reload();await page.locator('#btn-scores').click();await page.locator('.library-score-open').click();
      await page.locator('#pdf-pages button[data-measure="2"]').waitFor();
    };
    await openSaved();
    await page.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('Saved alignment restored'));
    const wav=await page.evaluate(async()=>{
      const dir=await navigator.storage.getDirectory(),file=await (await dir.getFileHandle('practice.wav')).getFile();
      const bytes=Array.from(new Uint8Array(await file.arrayBuffer()));
      await dir.removeEntry(file.name);return bytes;
    });
    await openSaved();
    await page.locator('#media-reconnect').waitFor();
    assert.deepEqual(await page.evaluate(async()=>new (await import('/js/library-store.js')).LibraryStore().listProfiles()),backup.mediaProfiles);
    const filenameOnly={name:'input.wav',mimeType:'audio/wav',buffer:Buffer.from(wav)};
    const saveCurrent=async()=>{
      await page.locator('#btn-scores').click();
      await page.locator('#library-save').click();
      await page.waitForFunction(()=>!document.querySelector('#library-save').disabled && document.querySelector('#library-status').textContent.includes('sync timing saved'));
      await page.keyboard.press('Escape');
    };
    await page.locator('#media-file').setInputFiles(filenameOnly);
    await page.waitForFunction(()=>document.querySelector('#media-recording-label').textContent==='input.wav' && !document.querySelector('#media-save-profile').disabled);
    await saveCurrent();await openSaved();
    await page.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('Saved alignment restored'));
    assert.equal(await page.locator('#media-recording-label').textContent(),'input.wav');
    const url=new URL('/test-recording.wav',page.url()).href,newUrl=new URL('/moved.wav',page.url()).href;
    let unavailable=false;
    await page.route(url,route=>route.fulfill(unavailable?{status:404}:{contentType:'audio/wav',body:filenameOnly.buffer}));
    await page.route(newUrl,route=>route.fulfill({contentType:'audio/wav',body:filenameOnly.buffer}));
    await page.evaluate(url=>{
      document.querySelector('#media-source-kind').value='url';
      document.querySelector('#media-url').value=url;
      document.querySelector('#media-load-link').click();
    },url);
    await page.waitForFunction(url=>document.querySelector('#media-recording-label').textContent===url && !document.querySelector('#media-save-profile').disabled,url);
    await page.evaluate(()=>{
      document.querySelector('#media-sync-json').value='[[0,0.5],[1,2.5],[2,5.75]]';
      document.querySelector('#media-apply-pasted-sync').click();
    });
    await saveCurrent();await openSaved();
    await page.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('Saved alignment restored'));
    assert.equal(await page.locator('#media-url').inputValue(),url);
    const readLibrary=()=>page.evaluate(async()=>new (await import('/js/library-store.js')).LibraryStore().backup());
    const beforeMove=await readLibrary();
    const prior=beforeMove.mediaProfiles.find(p=>p.id===beforeMove.scores[0].recordingProfileId);
    assert.equal(prior.source.url,url);
    unavailable=true;await openSaved();
    await page.locator('#media-reconnect').click();
    await page.locator('#media-url').fill(newUrl);
    page.once('dialog',dialog=>dialog.accept());await page.locator('#media-load-link').click();
    // A new URL changes the recording fingerprint. Reconnecting brings the
    // points back for review, even when the recording duration is unchanged.
    await page.locator('#media-timing-review').waitFor();
    assert(await page.locator('#media-save-profile').isDisabled());
    assert.equal(await page.locator('#media-profile-select').inputValue(),'');
    const pending=await page.evaluate(async()=>{
      const {AppState:s}=await import('./js/app-state.js');
      return [s.media.editing,s.isPlaying,s.media.points.map(p=>p.millisecondOffset)];
    });
    assert.deepEqual(pending,[true,false,[500,2500,5750]]);
    const verifyUnchanged=async()=>{
      const snapshot=await readLibrary();
      assert.equal(snapshot.scores[0].recording.url,url);
      assert.equal(snapshot.scores[0].recordingProfileId,prior.id);
      assert.deepEqual(snapshot.mediaProfiles,beforeMove.mediaProfiles);
    };
    await verifyUnchanged();
    await page.getByRole('button',{name:'Use checked timing'}).click();
    await verifyUnchanged();
    await saveCurrent();
    await openSaved();
    await page.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('Saved alignment restored'));
    assert.equal(await page.locator('#media-url').inputValue(),newUrl);
    const linked=await readLibrary();
    const online=linked.mediaProfiles.find(p=>p.id===linked.scores[0].recordingProfileId);
    assert.deepEqual(linked.mediaProfiles.find(p=>p.id===prior.id),prior);
    assert.notEqual(online.id,prior.id);
    assert.equal(online.source.url,newUrl);assert.deepEqual(online.points.map(p=>p.millisecondOffset),[500,2500,5750]);
    // Import into an empty browser. Its old handles and local markup cache are absent.
    const fresh=await browser.newPage();await fresh.goto(page.url());
    await fresh.evaluate(async backup=>new (await import('/js/library-store.js')).LibraryStore().merge(backup),backup);
    await fresh.reload();await fresh.locator('#btn-scores').click();await fresh.locator('.library-score-open').click();
    await fresh.locator('#pdf-pages button[data-measure="2"]').waitFor();
    await fresh.locator('#media-reconnect').waitFor();
    await fresh.evaluate(async bytes=>{
      const dir=await navigator.storage.getDirectory(),picked=await dir.getFileHandle('practice.wav',{create:true});
      bytes[50]^=1;
      const writer=await picked.createWritable();await writer.write(Uint8Array.from(bytes));await writer.close();
      window.showOpenFilePicker=async()=>[picked];
    },wav);
    await fresh.locator('#media-reconnect').click();
    await fresh.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('differs from the saved recording'));
    await fresh.evaluate(async bytes=>{
      const dir=await navigator.storage.getDirectory(),picked=await dir.getFileHandle('moved.wav',{create:true});
      const writer=await picked.createWritable();await writer.write(Uint8Array.from(bytes));await writer.close();
      window.showOpenFilePicker=async()=>[picked];
    },wav);
    await fresh.locator('#media-reconnect').click();
    await fresh.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('Saved alignment restored'));
    const profiles=await fresh.evaluate(async()=>new (await import('/js/library-store.js')).LibraryStore().listProfiles());
    assert.deepEqual(profiles[0].points,backup.mediaProfiles[0].points);
    await fresh.locator('#btn-scores').click();
    await fresh.locator('button[popovertarget="score-pdf-tools"]').click();
    // Save a correction in the restored library and verify its range survives a portable backup.
    await fresh.locator('#pdf-start-order').click();
    await fresh.locator('#pdf-from').selectOption('2');
    await fresh.locator('#pdf-first').selectOption('1');
    await fresh.locator('#pdf-apply-range').click();
    await fresh.locator('#pdf-order-done').click();
    const withRepeat=await fresh.evaluate(async()=>new (await import('/js/library-store.js')).LibraryStore().backup());
    assert.deepEqual(withRepeat.scores[0].pdf.mapping,[1,1]);
    assert.deepEqual(withRepeat.scores[0].pdf.corrections,[{from:2,through:2,first:1}]);
    const restored=await browser.newPage();
    await restored.goto(page.url());
    await restored.evaluate(async data=>new (await import('/js/library-store.js')).LibraryStore().merge(data),withRepeat);
    await restored.reload();
    await restored.locator('#btn-scores').click();
    await restored.locator('.library-score-open').click();
    await restored.locator('#pdf-pages button[data-measure="1"]').waitFor();
    await restored.locator('#btn-scores').click();
    await restored.locator('button[popovertarget="score-pdf-tools"]').click();
    await restored.locator('#pdf-start-order').click();
    await restored.locator('#pdf-order-saved summary').click();
    assert.match(await restored.locator('#pdf-corrections').innerText(),/Digital 2 → PDF 1/);
    await restored.close();
    await fresh.locator('#btn-scores').click();
    await fresh.locator('button[popovertarget="score-pdf-tools"]').click();
    const forget=async accept=>{
      fresh.once('dialog',dialog=>accept?dialog.accept():dialog.dismiss());
      assert(await fresh.locator('#pdf-forget').isVisible());
      await fresh.locator('#pdf-forget').click();
      assert(await fresh.locator('#pdf-start-marking').isVisible());
      assert(await fresh.locator('#pdf-toolbar').isHidden());
    };
    await forget(false);
    assert.equal(await fresh.locator('#pdf-pages button[data-measure]').count(),2);
    await forget(true);
    assert(await fresh.locator('#pdf-forget').isDisabled());
    assert(await fresh.locator('#pdf-clear-boxes').isDisabled());
    await fresh.locator('#pdf-start-marking').click();
    await fresh.locator('#pdf-find').waitFor();
    assert.equal(await fresh.locator('#pdf-page').inputValue(),'1');
    assert.equal(await fresh.locator('#pdf-measure').inputValue(),'1');
    const cleared=await fresh.evaluate(async()=>new (await import('/js/library-store.js')).LibraryStore().backup());
    assert.deepEqual(cleared.scores[0].pdf.boxes,{});
    assert.deepEqual(cleared.pdfs,backup.pdfs);
    assert.deepEqual(cleared.mediaProfiles,profiles);
    const counts=await fresh.evaluate(async backup=>{
      const store=new (await import('/js/library-store.js')).LibraryStore();
      const [original]=(await store.list()).scores;
      const input={title:'Second score',fileName:'second.gp',bytes:new Uint8Array([1,2])};
      const {pdf}=await store.attachments(original.id);
      const {score:other}=await store.save(input,{pdf:{hash:pdf.hash,file:new File([pdf.blob],pdf.fileName),boxes:{}}});
      const count=()=>store.transaction(['pdfs'],'readonly',({pdfs},done)=>{pdfs.count().onsuccess=e=>done(e.target.result);});
      const values=[await count(),(await store.backup()).pdfs.length];
      await store.deleteScore(original.id);values.push(await count());
      await store.deleteScore(other.id);values.push(await count());
      await store.merge({...backup,version:2,scores:backup.scores.map(({pdf,recording,...s})=>s)});
      await store.merge(backup);
      const [restored]=(await store.list()).scores;
      values.push((await store.attachments(restored.id)).pdf.blob.size);
      return values;
    },backup);
    assert.deepEqual(counts,[1,1,1,0,pdf.buffer.length]);
    await fresh.close();
    assert.deepEqual(errors, []);
    console.log('Passed whole-score preview and correction, library resave, local file and URL reopen, and missing, renamed and replacement recording checks.');
    if(process.env.GTS_PDF_TEST_MIDI && process.env.GTS_PDF_TEST_PDF){
      const real=await browser.newPage({viewport:{width:1440,height:900}});
      await real.goto(page.url());
      await real.locator('#score-file-input').setInputFiles(process.env.GTS_PDF_TEST_MIDI);
      await real.waitForFunction(()=>!document.querySelector('#pdf-attach').disabled);
      await real.locator('#pdf-file').setInputFiles(process.env.GTS_PDF_TEST_PDF);
      await real.locator('#pdf-find').click();
      await real.locator('#pdf-correct-page').waitFor();
      const pages=await real.locator('#pdf-page option').count();
      const preview=real.locator('.pdf-review-boxes .pdf-box'),count=await preview.count();
      assert.ok(pages>1 && count>pages);
      for(const width of [1440,390]){
        await real.setViewportSize({width,height:844});
        await real.locator('#pdf-page').selectOption(String(pages));
        await real.locator('#pdf-correct-page').click();
        assert.ok(await real.locator('#pdf-boxes .pdf-box').count()>0);
        await real.getByRole('button',{name:'Review whole score'}).click();
        assert.equal(await preview.count(),count);
        assert.ok(await real.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
      }
      if(pages>=3){
        const firstLabel=n=>real.locator('[data-page="'+n+'"] .pdf-review-boxes .pdf-box').first().textContent();
        const second=Number(await firstLabel(2)),third=Number(await firstLabel(3));
        await real.locator('#pdf-page').selectOption('3');await real.locator('#pdf-correct-page').click();
        await real.locator('#pdf-measure').selectOption(String(third+1));
        await real.getByRole('button',{name:'Review whole score'}).click();
        await real.locator('#pdf-page').selectOption('1');await real.locator('#pdf-correct-page').click();
        await real.locator('#pdf-action').selectOption('remove');
        const remove=real.locator('#pdf-boxes .pdf-box').first();
        await remove.scrollIntoViewIfNeeded();const r=await remove.boundingBox();
        await real.mouse.click(r.x+r.width/2,r.y+r.height/2);
        await real.getByRole('button',{name:'Review whole score'}).click();
        assert.equal(Number(await firstLabel(2)),second-1);assert.equal(Number(await firstLabel(3)),third+1);
        await real.locator('#pdf-cancel').click();await real.locator('#pdf-find').click();
        await real.locator('#pdf-correct-page').waitFor();
        assert.equal(await preview.count(),count);
      }
      await real.locator('#pdf-use-score').click();
      assert.equal(await real.locator('#pdf-pages button[data-measure]').count(),count);
      console.log('Verified '+count+' boxes across '+pages+' pages at 1440 and 390 pixels.');
      if(process.env.GTS_PDF_TEST_RASTER_ARIRANG){
        const anchor=n=>real.locator('#pdf-pages button[data-measure="'+n+'"]');
        for(const [number,minimum,maximum] of [[1,24,29],[4,20,26],[7,18,24],[11,34,42]]){
          const box=anchor(number);
          await real.waitForFunction(n=>parseFloat(document.querySelector('#pdf-pages [data-measure="'+n+'"]').style.getPropertyValue('--pdf-beat-inset'))>0,number);
          const inset=await box.evaluate(el=>parseFloat(el.style.getPropertyValue('--pdf-beat-inset')));
          assert.ok(inset>=minimum && inset<=maximum,`Arirang measure ${number} raster inset: ${inset}`);
        }
        assert.equal(await anchor(2).evaluate(el=>el.style.getPropertyValue('--pdf-beat-inset')),'');
        console.log('Verified first-note anchors on original Arirang measures 1, 4, 7 and 11.');
      }
      if(process.env.GTS_PDF_TEST_ARIRANG_REPEATS){
        await real.setViewportSize({width:1600,height:1100});
        const staffFeedback=real.locator('#show-notation-feedback');
        await staffFeedback.evaluate(el=>{el.checked=false;el.dispatchEvent(new Event('change'));});
        const arirangBox=n=>real.locator('#pdf-pages button[data-measure="'+n+'"]');
        for(const number of [1,11]){
          const box=arirangBox(number);
          if(number===11) await box.evaluate(el=>{
            const pane=document.querySelector('#pdf-scroll');
            pane.scrollTop+=el.getBoundingClientRect().top-pane.getBoundingClientRect().top-5;
          });
          await box.evaluate(el=>el.click());
          await real.waitForFunction(n=>document.querySelector('#pdf-pages .current')?.dataset.measure===String(n),number);
          await real.waitForFunction(n=>parseFloat(document.querySelector('#pdf-pages [data-measure="'+n+'"]').style.getPropertyValue('--pdf-beat-inset'))>0,number);
          await real.locator('#play-pause-button').click();
          const guide=box.locator('.pdf-beat-mark.live.active');
          await guide.waitFor();
          const geometry=await guide.evaluate(mark=>{
            const box=mark.parentElement.getBoundingClientRect();
            const pane=document.querySelector('#pdf-scroll').getBoundingClientRect();
            const strip=mark.getBoundingClientRect();
            return {inset:strip.left-box.left,headroom:box.top-pane.top,height:strip.height};
          });
          assert.ok(geometry.inset>5);
          assert.ok(Math.abs(geometry.height-14)<.01);
          if(number===11) assert.ok(geometry.headroom>=75,`measure 11 headroom: ${geometry.headroom}`);
          console.log('Arirang measure '+number+' guide geometry',geometry);
          if(number===11 && process.env.GTS_PDF_GUIDE_SCREENSHOT)
            await real.screenshot({path:process.env.GTS_PDF_GUIDE_SCREENSHOT});
          await real.locator('#play-pause-button').click();
          await real.waitForFunction(()=>!document.querySelector('.pdf-beat-mark.live'));
        }
        await staffFeedback.evaluate(el=>{el.checked=true;el.dispatchEvent(new Event('change'));});
        await real.setViewportSize({width:1440,height:900});
        const pdfMenu=async()=>{
          await real.locator('#btn-scores').click();
          await real.locator('button[popovertarget="score-pdf-tools"]').click();
        };
        const mapRange=async(a,b,n)=>{
          await real.locator('#pdf-from').selectOption(String(a));
          await real.locator('#pdf-through').selectOption(String(b));
          if(n!==null)await real.locator('#pdf-first').selectOption(String(n));
          await real.locator('#pdf-unmap').setChecked(n===null);
          await real.locator('#pdf-apply-range').click();
        };
        const box=n=>real.getByRole('button',{name:'Go to measure '+n,exact:true});
        await real.locator('#btn-scores').click();await real.locator('#library-save').click();
        await real.waitForFunction(()=>!document.querySelector('#library-save').disabled);
        await real.keyboard.press('Escape');await pdfMenu();await real.locator('#pdf-start-order').click();
        await mapRange(41,48,33);await mapRange(182,182,null);
        await real.locator('#pdf-order-done').click();
        await box(40).click();await real.locator('#play-pause-button').click();
        await real.waitForFunction(()=>document.querySelector('#pdf-pages .current')?.dataset.measure==='33',null,{timeout:10000});
        await real.locator('#play-pause-button').click();
        await box(33).click();await pdfMenu();
        assert.equal(await real.locator('#pdf-pass option').count(),2);
        assert.equal(await real.locator('#pdf-pass').inputValue(),'40');
        await real.locator('#pdf-pass').selectOption('32');
        await real.waitForFunction(async()=>{
          const s=(await import('/js/app-state.js')).AppState;
          return Math.abs(s.tickPosition-s.playbackTimeline.measures[32].startTick)<=1;
        });
        const saved=await real.evaluate(async()=>new (await import('/js/library-store.js')).LibraryStore().backup());
        const order=saved.scores[0].pdf.mapping;
        assert.deepEqual(order.slice(40,48),[33,34,35,36,37,38,39,40]);
        assert.deepEqual([order[48],order[63],order[64],order[181]],[41,56,57,null]);
        const restored=await browser.newPage();
        await restored.goto(real.url());
        const restoredOrder=await restored.evaluate(async backup=>{
          const store=new (await import('/js/library-store.js')).LibraryStore();
          await store.merge(backup);
          const [score]=(await store.list()).scores;
          return (await store.attachments(score.id)).pdf.mapping;
        },saved);
        assert.deepEqual(restoredOrder,order);await restored.close();
        await real.reload();await real.locator('#btn-scores').click();await real.locator('.library-score-open').click();
        await box(33).click();await pdfMenu();
        assert.equal(await real.locator('#pdf-pass option').count(),2);
        await real.keyboard.press('Escape');await real.keyboard.press('Escape');
        await real.locator('#practice-loop-enabled').evaluate(el=>el.click());
        await real.locator('#practice-loop-end').evaluate(el=>{el.value='48';el.dispatchEvent(new Event('change'));});
        await real.locator('#practice-loop-start').evaluate(el=>{el.value='41';el.dispatchEvent(new Event('change'));});
        await real.locator('#stop-button').click();
        await real.waitForFunction(()=>document.querySelector('#pdf-pages .current')?.dataset.measure==='33');
        assert.equal(await box(33).evaluate(el=>el.classList.contains('outside-loop')),false);
        assert.equal(await box(41).evaluate(el=>el.classList.contains('outside-loop')),true);
        console.log('Verified Arirang playback 40 → 33, both visit choices, library repeat mapping, and Reset into a second-pass loop.');
      }
      await real.close();
    }
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
