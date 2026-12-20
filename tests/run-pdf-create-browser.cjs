// Run with an original PDF and its Audiveris MXL. No installed converter is needed.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createAppServer}=require('../local-web-server.cjs');

(async()=>{
  const [pdf,mxl,tuning='off']=process.argv.slice(2);
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome'});
    const page=await browser.newPage({viewport:{width:1365,height:732}}),errors=[];
    page.setDefaultTimeout(30000);
    const el=s=>page.locator(s),click=s=>el(s).click();
    const analysis=name=>el('#pdf-analysis [data-field="'+name+'"]');
    const review=name=>el('#pdf-highlight-review [data-field="'+name+'"]');
    const openPdf=()=>el('#score-file-input').setInputFiles(pdf);
    const create='#pdf-analysis [data-field=use]';
    const tools=async()=>{
      if(await el('#scores-panel').isHidden())await click('#btn-scores');
      if(await el('#score-pdf-tools').isHidden())await click('[popovertarget=score-pdf-tools]');
    };
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
    page.on('dialog',d=>{errors.push(d.message());console.error(d.message());d.dismiss();});
    await page.addInitScript(()=>{
      const input={id:'trial',name:'Test guitar',addEventListener(_,fn){this.receive=fn;},removeEventListener(){},close(){}};
      window.playNote=pitch=>input.receive({data:new Uint8Array([144,pitch,100]),timeStamp:performance.now()});
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
    });
    let installed=false, posts=0, dpi=null, multiple=false;
    const data=fs.readFileSync(mxl).toString('base64');
    await page.route('**/desktop/homr',r=>r.fulfill({status:404}));
    await page.route('**/desktop/audiveris',r=>{
      if(!installed)return r.fulfill({status:404,body:''});
      if(r.request().method()==='GET')return r.fulfill({json:{desktop:true,installed:true,pageResolution:true}});
      posts++;
      dpi=r.request().headers()['x-guitar-trainer-pdf-dpi'];
      const movements=[{name:'scan.mxl',data}];
      if (multiple) movements.unshift({name:'bad.mxl',data:'dGVzdA=='});
      return r.fulfill({json:{movements}});
    });
    try {
      await page.goto(url);
      await openPdf();
      await analysis('alternate').waitFor();
      assert.equal(await analysis('engine').inputValue(),'browser');
      await analysis('cancel').click();
      installed=true;
      await openPdf();
      assert.equal(posts,0);
      await click(create);
      await analysis('summary').waitFor();
      console.log('Scan',dpi || 'default',await analysis('summary').textContent());
      assert(await analysis('download').isVisible());
      assert(await analysis('start-page').isHidden());
      if (tuning!=='off') assert.match(await analysis('progress').textContent(),/above TAB/);
      await page.setViewportSize({width:390,height:844});
      assert(await el('#pdf-analysis').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      await page.setViewportSize({width:1365,height:732});
      const summary=await analysis('summary').textContent();
      if (await analysis('octave').inputValue()==='lower') {
        await analysis('octave').selectOption('original');
        assert.notEqual(await analysis('summary').textContent(),summary);
        await analysis('octave').selectOption('lower');
      }
      await analysis('tuning').selectOption(tuning);
      await analysis('use').click();
      await review('save').waitFor();
      assert.match(await review('recognized').textContent(),/digital score.*Side by side/);
      console.log('Review',await review('recognized').textContent(),await review('status').textContent());
      const stats=()=>page.evaluate(async()=>{
        const {AppState:s}=await import('/js/app-state.js');
        return [s.currentScoreFile.fileName,s.score.masterBars.length,s.playbackTimeline.measures.length,s.expectedEvents.length,s.expectedEvents[0].pitches,s.currentScoreFile.hash];
      });
      const first=await stats();
      console.log('Practice score',first);
      assert(first[0].endsWith('.musicxml') && first[3]>0);
      assert.equal(posts,1);
      if(tuning!=='off')assert.match(await review('recognized').textContent(),/TAB matched [1-9]\d* of/);
      assert(summary.includes(first[1]+' written measures') && summary.includes(first[2]+' playback visits') && summary.includes(first[3]+' attacks'));
      await review('cancel').click();
      await tools();await click('#pdf-resume-positions');
      await click('#pdf-reuse');
      await review('save').click();
      await el('button.pdf-box').first().waitFor();
      await click('#btn-scores');await click('#library-save');
      await el('.library-score-open').first().waitFor();
      const restored=await page.evaluate(async()=>{
        const {LibraryStore,validateBackup}=await import('/js/library-store.js');
        const {matchingScan}=await import('/js/pdf-practice-score.js');
        const {scores}=await validateBackup(await new LibraryStore().backup());
        const row=scores[0];
        return [!!matchingScan(row,row.pdf.hash),row.fingering?.tuning,!!row.pdf.markers,row.pdf.hash];
      });
      assert(restored[0] && restored[2]);
      assert.equal(restored[3],require('node:crypto').createHash('sha256').update(fs.readFileSync(pdf)).digest('hex'));
      if (tuning!=='off') assert.equal(restored[1],tuning);
      installed=false;
      await page.reload();
      await click('#btn-scores');await el('.library-score-open').first().click();
      await el('button.pdf-box').first().waitFor();
      assert.deepEqual(await stats(),first);
      await tools();await click('#pdf-resume-positions');await click('#pdf-reuse');
      await review('save').waitFor();
      await review('cancel').click();
      assert.equal(posts,1);
      // Confirm Wait can use the generated pitches. No physical device needed.
      assert(await el('#pdf-map').isHidden());
      await page.evaluate(async()=>{window.state=(await import('/js/app-state.js')).AppState;});
      await el('#midi-input-select').evaluate(n=>{n.value='trial';n.dispatchEvent(new Event('change'));});
      await el('input[name=practice-mode][value=wait]').evaluate(n=>{n.checked=true;n.dispatchEvent(new Event('change'));});
      await click('#play-pause-button');
      await page.waitForFunction(()=>state.waitTrainer?.phase==='waiting');
      const tick=await page.evaluate(()=>state.waitTrainer.currentEvent.startTick);
      await page.evaluate(()=>state.waitTrainer.currentEvent.pitches.forEach(playNote));
      await page.waitForFunction(old=>state.waitTrainer.currentEvent.startTick>old,tick);
      await click('#stop-button');
      await el('input[name=practice-mode][value=realtime]').evaluate(n=>{n.checked=true;n.dispatchEvent(new Event('change'));});
      await click('#play-pause-button');
      await page.waitForFunction(()=>state.tickPosition>240 && state.isPlaying);
      await click('#stop-button');
      installed=multiple=true;
      await tools();
      const pick=page.waitForEvent('filechooser');
      await click('#pdf-create-score');
      await analysis('arrange').click();
      await (await pick).setFiles(pdf);
      await el(create).waitFor();
      assert.equal(await el('#pdf-analysis .pdf-alternatives a').count(),4);
      assert.match(await analysis('scanHint').textContent(),/standard notation.*replace/);
      await click(create);
      await analysis('download').waitFor();
      await analysis('movements').selectOption('1');
      await analysis('use').waitFor();
      assert(await analysis('start-page').isVisible());
      assert(await analysis('replace').isVisible());
      await analysis('cancel').click();
      assert.deepEqual(await stats(),first);
      assert.deepEqual(errors,[]);
      console.log('Passed PDF creation, cancellation, scan reuse, library and offline reopen.');
    } catch(e) {
      console.error(await page.evaluate(()=>['pdf-status','pdf-analysis','pdf-attach-status'].map(id=>document.getElementById(id)?.innerText?.slice(0,240))));
      throw e;
    }
  } finally {await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
