// Exercise the browser's XML metadata and native import, including replacement.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const xml=require('./tab-doubling-fixture.cjs');

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.evaluate(async()=>{
      window.s=(await import('/js/app-state.js')).AppState;
      const {readTabDoublings}=await import('/js/musicxml-repair.js');
      window.read=xml=>readTabDoublings(new DOMParser().parseFromString(xml,'application/xml').documentElement);
    });
    await page.waitForFunction(()=>s.ui.playerStatus.includes('Choose'));
    const plain=xml.replace('alternate','regular');
    const tab=plain.replace('<clef number="2"><sign>G','<clef number="2"><sign>TAB');
    for (const source of [xml,tab]) assert.equal(await page.evaluate(x=>read(x).length,source),4);
    for (const source of [plain,xml.replace('id="P1"','id="P2"'),xml.replace('<note>','<note print-object="no">'),
        xml.replace('<step>D','<step>E'),xml.replace('<duration>1','<duration>2'),
        xml.replace('<fret>0</fret>',''),xml.replace('<note>','<note><cue/>')]) {
      assert.equal(await page.evaluate(x=>read(x).some(p=>p.pitch===38),source),false);
    }
    for (const [i,source] of [xml,plain,tab].entries()) {
      const name='tab-pair-'+i+'.xml';
      await page.locator('#score-file-input').setInputFiles({name,mimeType:'application/xml',buffer:Buffer.from(source)});
      await page.waitForFunction(n=>s.playerReady && s.currentScoreFile?.fileName===n,name);
      const pitches=await page.evaluate(()=>s.expectedEvents.map(e=>e.pitches));
      const first=source===plain?[38,40,57]:[38,57];
      assert.deepEqual(pitches,[first,[50],[43],first,[50],[43]]);
    }
    assert.deepEqual(errors,[]);
    console.log('Passed notation and TAB pairs, negative controls, repeats and replacement.');
  } finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
