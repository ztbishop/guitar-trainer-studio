const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
(async()=>{
  const {nativeAlphaTab}=await import('./fretboard-fixtures.js');
  const at=nativeAlphaTab(), settings=new at.Settings(), parser=new at.importer.AlphaTexImporter();
  const measure='0.1.8 2.1.8 3.1.4 5.1.4 7.1.4';
  parser.initFromString('\\title "Spacing comparison" . '+Array(24).fill(measure).join(' | '),settings);
  const score=parser.readScore();
  score.tracks[0].systemsLayout=Array(6).fill(4);
  const bytes=Buffer.from(new at.exporter.Gp7Exporter().export(score,settings));
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome'});
    const page=await browser.newPage({viewport:{width:1280,height:900}});
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.evaluate(async()=>{
      window.api=(await import('./js/alphatab-host.js')).getAlphaTabApi();
      window.renders=0;
      api.postRenderFinished.on(()=>renders++);
    });
    await page.locator('#score-file-input').setInputFiles({name:'spacing.gp',mimeType:'application/octet-stream',buffer:bytes});
    await page.waitForFunction(()=>api.boundsLookup?.isFinished && api.score?.masterBars.length===24);
    async function select(id,value){
      const field=page.locator('#'+id);
      if(await field.inputValue()===value)return;
      const before=await page.evaluate(()=>renders);
      await field.selectOption(value,{force:true});
      await page.waitForFunction(n=>renders>n && api.boundsLookup?.isFinished,before);
    }
    for(const layout of ['fit','file','single']){
      await select('score-layout',layout);
      const selector=page.locator('#note-spacing');
      assert.equal(await selector.isDisabled(),layout==='file');
      if(layout==='file'){
        assert.equal(await selector.inputValue(),'normal');
        assert.equal(await page.evaluate(()=>api.settings.display.stretchForce),1);
      }
      if(layout==='single')assert.equal(await selector.inputValue(),'roomy');
      const results=[];
      for(const spacing of layout==='file'?['normal']:['compact','normal','roomy']){
        await select('note-spacing',spacing);
        const measured=await page.evaluate(()=>{
          const bars=api.score.tracks[0].staves[0].bars;
          const positions=bars.map(b=>b.voices[0].beats.map(e=>api.boundsLookup.findBeat(e).onNotesX));
          const firstLine=positions.findIndex((p,i)=>i && p[0]<=positions[i-1][0]);
          return {bars:firstLine===-1?bars.length:firstLine,beatSpan:Math.round(positions[0].at(-1)-positions[0][0]),layout:api.settings.display.layoutMode};
        });
        results.push(measured);
        console.log(layout,spacing,measured);
        if(layout==='file')assert.equal(measured.bars,4);
      }
      const [compact,normal,roomy]=results;
      if(layout==='fit')assert(compact.bars>normal.bars && normal.bars>roomy.bars);
      if(layout==='single')assert(compact.beatSpan<normal.beatSpan && normal.beatSpan<roomy.beatSpan);
    }
    score.tracks[0].systemsLayout=[];
    const ungrouped=Buffer.from(new at.exporter.Gp7Exporter().export(score,settings));
    await select('score-layout','file');
    await page.locator('#score-file-input').setInputFiles({name:'ungrouped.gp',mimeType:'application/octet-stream',buffer:ungrouped});
    await page.waitForFunction(()=>api.score?.tracks[0].systemsLayout.length===0 && !document.querySelector('#note-spacing').disabled);
    assert.equal(await page.locator('#note-spacing').inputValue(),'roomy');
  } finally {await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
