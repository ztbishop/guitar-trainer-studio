// Isolated browser, no Web MIDI support. Exercise both reader surfaces.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');

(async()=>{
  const {nativeAlphaTab}=await import('./fretboard-fixtures.js');
  const at=nativeAlphaTab(),settings=new at.Settings(),parser=new at.importer.AlphaTexImporter();
  parser.initFromString(String.raw`\title "Pitch gauge preview" \tempo 90 . 5.2.1 | 7.2.1 | 5.2.1 | 7.2.1`,settings);
  const score=parser.readScore(),first=score.tracks[0].staves[0].bars[0].voices[0].beats[0];
  for(const [offset,value] of [[0,0],[60,4]])first.notes[0].addBendPoint(new at.model.BendPoint(offset,value));
  score.finish(settings);
  const fixture=Buffer.from(new at.exporter.Gp7Exporter().export(score,settings));
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page=await browser.newPage({viewport:{width:1320,height:890}}),errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{value:undefined}));
    const el=id=>page.locator('#'+id),panel=el('bend-feedback'),position=el('pitch-gauge-position');
    const init=async()=>{
      await page.locator('#fretboard-content svg').waitFor({state:'attached'});
      await page.evaluate(async()=>{window.s=(await import('./js/app-state.js')).AppState;});
      await el('count-in-on-play').evaluate(e=>{if(e.checked)e.click();});
    };
    const setPosition=value=>position.evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('change'));},value);
    const placed=value=>page.locator('#bend-feedback[data-placement="'+value+'"]').waitFor();
    const closeMenu=()=>page.keyboard.press('Escape');
    const toggle=id=>el(id).evaluate(el=>el.click());
    const base='http://127.0.0.1:'+server.address().port;
    await page.goto(base);
    await init();
    assert.equal(await position.inputValue(),'near');
    await el('btn-options').click();
    await page.locator('#midi-diagnostics summary').click();
    await el('midi-debug-toggle').check();
    assert.equal(await el('force-pitch-gauges').isChecked(),false);
    await el('force-pitch-gauges').check();
    await closeMenu();
    await el('score-file-input').setInputFiles({name:'bend.gp',mimeType:'application/octet-stream',buffer:fixture});
    await page.waitForFunction(()=>s.playerReady && s.expectedEvents[0]?.notes[0]?.bendPath);
    await el('btn-practice').click();
    await el('listen-only').check();
    await closeMenu();
    assert.ok(await panel.isHidden());
    await el('play-pause-button').click();
    await panel.waitFor();
    assert.equal(await panel.getAttribute('data-kind'),'bend');
    assert.equal(await el('bend-current').innerText(),'Preview');
    assert.ok(await page.locator('.bend-pointer').isHidden());
    assert.match(await el('bend-route').innerText(),/E4 → F♯4/);
    await page.waitForFunction(()=>s.tickPosition>=3840);
    await panel.waitFor({state:'hidden'});
    assert.ok(await page.evaluate(()=>s.isPlaying && s.listenOnly),'ordinary fretted note has no preview');
    await el('stop-button').click();
    await setPosition('bottom-center');
    await page.reload();
    await init();
    assert.equal(await position.inputValue(),'bottom-center');
    assert.ok(await el('force-pitch-gauges').isChecked());
    await el('start-demo').click();
    await page.waitForFunction(()=>s.playerReady && !document.querySelector('#pdf-attach').disabled);
    if(!await el('scores-panel').isVisible())await el('btn-scores').click();
    await page.locator('[popovertarget=score-pdf-tools]').click();
    const [picker]=await Promise.all([page.waitForEvent('filechooser'),el('pdf-attach').click()]);
    await picker.setFiles('docs/examples/First-notes.pdf');
    await el('pdf-find').click();
    await el('pdf-use-score').click();
    await el('pdf-status').filter({hasText:'4 measures marked'}).waitFor();
    await closeMenu();
    await el('btn-practice').click();
    await page.locator('input[name=practice-mode][value=wait]').check();
    await page.locator('.practice-input-filters').evaluate(el=>el.open=true);
    await el('slide-guitar').selectOption('balanced');
    await closeMenu();
    await el('play-pause-button').click();
    await placed('bottom-center');
    assert.equal(await panel.getAttribute('data-kind'),'slide');
    assert.match(await panel.innerText(),/Target band ±25¢/);
    await setPosition('upper-left');
    await placed('upper-left');
    await setPosition('near');
    await placed('below');
    const measure=page.locator('#pdf-pages [data-measure="1"]').first();
    const bar=await measure.boundingBox();
    assert.ok((await panel.boundingBox()).y>bar.y+bar.height);
    await el('pdf-zoom').evaluate(el=>{
      el.value='125';el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'));
    });
    await placed('above');
    const box=await panel.boundingBox();
    assert.ok(box.y+box.height<(await measure.boundingBox()).y);
    for(const id of ['show-slide-feedback','midi-debug-toggle','force-pitch-gauges']){
      await toggle(id);
      await panel.waitFor({state:'hidden'});
      await toggle(id);
      await panel.waitFor();
    }
    assert.deepEqual(await page.evaluate(()=>[s.waitTrainer.phase,s.waitTrainer.currentEventIndex,
      s.waitTrainer.results.correct,s.waitTrainer.results.wrong]),['waiting',0,0,0]);
    await el('stop-button').click();
    await panel.waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('PASS no MIDI: Listen only bend, Wait slide, reader placement, PDF zoom, saved settings and no credit');
  }finally{
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
