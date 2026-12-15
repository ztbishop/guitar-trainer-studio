const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const assert=require('node:assert/strict');
(async()=>{
 const server=createAppServer();let browser;
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try {
  browser=await chromium.launch({headless:true,channel:'chrome'});
  const page=await browser.newPage({viewport:{width:1920,height:1400}});
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.locator('#btn-scores').click();
  const sizes=()=>page.evaluate(()=>{
   const rect=id=>{const e=document.querySelector(id),r=e.getBoundingClientRect();return {height:r.height,bottom:r.bottom,client:e.clientHeight,scroll:e.scrollHeight};};
   return {panel:rect('#scores-panel'),scores:rect('#library-list'),folders:rect('#library-folder-list')};
  });
  const short=await sizes();assert(short.scores.height<450,'empty list stays compact');
  async function checkDropdowns(){
    const labels=['PDF','Library backup & restore'];
    if(await page.locator('#fingering-tools-button').isVisible()) labels.push('Fingering score ▾');
    for(const name of labels){
      const button=page.getByRole('button',{name,exact:true});
      await button.click();
      await page.waitForFunction(()=>document.querySelector('.score-action-list:popover-open')?.style.top);
      const trigger=await button.boundingBox();
      const menu=await page.locator('.score-action-list:popover-open').boundingBox();
      const gap=menu.y-(trigger.y+trigger.height);
      const leftOffset=menu.x-trigger.x;
      const rightOffset=menu.x+menu.width-trigger.x-trigger.width;
      const needsViewportClamp=trigger.x+menu.width>page.viewportSize().width-4 && trigger.x+trigger.width-menu.width<4;
      const aligned=needsViewportClamp ? Math.abs(menu.x-4)<=1 : Math.min(Math.abs(leftOffset),Math.abs(rightOffset))<=2;
      assert(gap>=-1 && gap<=8 && aligned,
        name+' dropdown should touch its button edge: '+JSON.stringify({trigger,menu}));
      assert(menu.x>=0 && menu.x+menu.width<=page.viewportSize().width);
      await page.keyboard.press('Escape');
    }
  }
  const actions=page.locator('.scores-menu-content > .scores-library-actions > :visible');
  const tops=await actions.evaluateAll(nodes=>nodes.map(node=>Math.round(node.getBoundingClientRect().top)));
  assert.equal(tops.length,4);assert.equal(new Set(tops).size,1);
  await checkDropdowns();
  await page.getByRole('button',{name:'PDF',exact:true}).press('Enter');
  assert(await page.locator('#open-pdf-recording').isVisible());
  assert(await page.locator('#pdf-attach').isDisabled());
  await page.keyboard.press('Escape');
  assert(await page.locator('#open-pdf-recording').isHidden());
  assert(await page.locator('#scores-panel').isVisible());
  assert(await page.locator('.library-backup-warning').isVisible());
  await page.evaluate(async()=>{
   const store=new (await import('./js/library-store.js')).LibraryStore();
   for(let i=0;i<65;i++){
    const folder=await store.createFolder('Folder '+String(i).padStart(2,'0'));
    await store.save({title:'Song '+i,fileName:'song-'+i+'.gp',bytes:new Uint8Array([1,2,i]),folderId:folder.id});
   }
  });
  await page.reload();await page.locator('#btn-scores').click();
  await page.waitForFunction(()=>document.querySelectorAll('.library-score-open').length===65);
  const tall=await sizes();assert(tall.scores.height>800,'long list grows beyond old 620px ceiling');
  assert(tall.panel.bottom<1400,'menu stays inside tall viewport');
  assert(tall.panel.scroll<=tall.panel.client+1,'header stays outside scrolling lists');
  assert(tall.scores.scroll>tall.scores.client && tall.folders.scroll>tall.folders.client);
  await page.screenshot({path:require('node:path').join(process.env.TEMP||'.','gts-library-tall.png')});
  await page.setViewportSize({width:1440,height:900});await page.waitForTimeout(150);
  const laptop=await sizes();assert(laptop.scores.height<=512,'laptop retains previous 55vh ceiling plus padding');
  assert(laptop.panel.bottom<=900);assert(laptop.scores.scroll>laptop.scores.client);
  await page.locator('#score-file-input').setInputFiles({
    name:'exercise.mid',mimeType:'audio/midi',
    buffer:Buffer.from('4d546864000000060000000100604d54726b0000000c00903c6060803c0000ff2f00','hex')
  });
  await page.waitForFunction(()=>!document.querySelector('#fingering-tools-button').hidden);
  if(await page.locator('#scores-panel').isHidden()) await page.locator('#btn-scores').click();
  await page.locator('#library-save').click();
  await page.waitForFunction(()=>document.querySelectorAll('.library-score-open').length===66);
  for(const viewport of [{width:1435,height:729},{width:1024,height:650},{width:1920,height:1400}]){
    await page.setViewportSize(viewport);
    const rows=await actions.evaluateAll(nodes=>nodes.map(node=>node.offsetTop));
    assert.equal(rows.length,5);assert.equal(new Set(rows).size,1,'all five MIDI actions share one desktop row');
    const {panel,scores}=await sizes();
    assert(panel.scroll<=panel.client+1,'only the lists should scroll in the desktop Scores menu');
    assert(scores.scroll>scores.client && scores.client>=58,'score list can scroll');
    await page.locator('.library-score-open').last().scrollIntoViewIfNeeded();
    assert.equal(await page.locator('#scores-panel').evaluate(el=>el.scrollTop),0);
  }
  await checkDropdowns();
  await page.setViewportSize({width:1440,height:900});
  await page.locator('#library-search').fill('No matching song');
  assert((await sizes()).scores.height<450,'short filtered score list retains its minimum');
  await page.setViewportSize({width:390,height:700});await page.waitForTimeout(150);
  assert(await page.locator('#scores-panel').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'narrow menu has no horizontal overflow');
  await checkDropdowns();
  console.log('PASS: scrollable libraries, four- and five-action desktop layouts, MIDI dropdowns and narrow layout.');
 } finally {await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
