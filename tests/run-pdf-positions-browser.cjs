// Pass trusted Arirang XML, the eight-page mixed PDF (or just page 1), and
// an Audiveris 5.11 MXL for page 1. No installed converter or device required.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createAppServer}=require('../local-web-server.cjs');

(async()=>{
  const [score,pdf,mxl]=process.argv.slice(2), server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome'});
    const page=await browser.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const input={id:'trial',name:'Test guitar',addEventListener(_,fn){this.receive=fn;},removeEventListener(){},close(){}};
      window.playNote=pitch=>input.receive({data:new Uint8Array([144,pitch,100]),timeStamp:performance.now()});
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
    });
    await page.goto(url);
    const el=s=>page.locator(s), click=s=>el(s).click();
    const field=name=>el('#pdf-highlight-review [data-field="'+name+'"]');
    // Run with --suggestions to exercise the real editor without private scores.
    if (score==='--suggestions') {
      await el('#pdf-highlight-review').waitFor({state:'attached'});
      await page.evaluate(async()=>{
        const {highlightReview}=await import('/js/pdf-highlight-review.js');
        const row=number=>({
          number,estimated:new Set([1]),box:{page:1,x:.1,y:.2,w:.4,h:.1},labels:new Map(),
          referenceNotes:new Map([[0,[]],[1,[]],[2,[]]]),
          points:[{t:0,x:null,candidates:[.2]},{t:1,x:.5},{t:2,x:null,candidates:[.8]}]
        });
        const pdf={getPage:()=>({getViewport:({scale})=>({width:800*scale,height:1100*scale}),
          render:()=>({promise:Promise.resolve(),cancel(){}})})};
        highlightReview(document.querySelector('#pdf-highlight-review'))([row(1),row(2)],pdf,String,
          rows=>{window.accepted=rows.map(r=>r.points.map(p=>p.x));},1);
      });
      const selection=async()=>[await field('bar').inputValue(),await field('attack').inputValue()];
      assert(await field('undo').isDisabled());
      await field('attack').selectOption('1');
      assert.match(await field('attack').locator('option:checked').innerText(),/estimated/);
      await field('clear').click();
      await field('clear').click();
      await field('undo').click();
      assert(await field('undo').isDisabled(),'clearing an empty spot takes no undo step');
      assert.match(await field('attack').locator('option:checked').innerText(),/estimated/);
      assert.equal(await field('slider').inputValue(),'0.5');
      await field('attack').selectOption('0');
      await field('auto-suggest').check();
      await field('auto-next-missing').check();
      await field('accept').click();
      assert.deepEqual(await selection(),['1','2']);
      assert.equal(await field('placed').innerText(),'Marked measure 1, attack 1.');
      assert.match(await field('status').innerText(),/3 missing positions · 1 in this measure/);
      assert(await field('accept').isVisible());
      await field('accept').click();
      assert.deepEqual(await selection(),['2','0']);
      await page.keyboard.press('Control+z');
      assert.deepEqual(await selection(),['1','2']);
      assert.match(await field('status').textContent(),/3 missing/);
      await field('undo').click();
      assert.deepEqual(await selection(),['1','0']);
      assert(await field('undo').isDisabled());
      await field('accept').click();
      await field('accept').click();
      await field('auto-next-missing').uncheck();
      await field('accept').click();
      assert.deepEqual(await selection(),['2','0']);
      await field('missing').click();
      await field('auto-next-missing').check();
      await field('accept').click();
      assert.deepEqual(await selection(),['2','2']);
      assert.equal(await field('placed').innerText(),'Marked measure 2, attack 3.');
      assert.equal(await field('status').innerText(),'All positions placed.');
      assert(await field('missing').isDisabled());
      await field('save').click();
      assert.deepEqual(await page.evaluate(()=>window.accepted),[[.2,.5,.8],[.2,.5,.8]]);
      assert.deepEqual(errors,[]);
      console.log('Passed suggestion acceptance, next gap, measure change, opt-out and last gap.');
      return;
    }
    const tools=async()=>{
      if(await el('#scores-panel').isHidden()) await click('#btn-scores');
      if(await el('#score-pdf-tools').isHidden()) await click('[popovertarget=score-pdf-tools]');
    };
    const cursor=async saved=>{
      await tools();
      assert.equal(await el('#pdf-resume-positions').textContent(),saved?'Edit note positions…':'Add note positions…');
      assert.equal(await el('#pdf-show-notes').isDisabled(),!saved);
      assert(await el('#score-pdf-tools').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      assert(await el('#pdf-clear-notes').isVisible());
      assert.equal(await el('#pdf-clear-notes').isEnabled(),saved);
      await click('#pdf-resume-positions');
      assert(await el('#pdf-cursor-setup').isVisible());
      assert(await el('#pdf-cursor-setup').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      assert.equal(await el('#pdf-edit-positions').isVisible(),saved);
    };
    const state=()=>page.evaluate(async()=>{window.state=(await import('/js/app-state.js')).AppState;});
    const identity=()=>page.evaluate(()=>JSON.stringify(state.expectedEvents.map(e=>[e.startTick,e.endTick,e.pitches])));
    const markers=()=>page.evaluate(async()=>{
      const {LibraryStore,validateBackup}=await import('/js/library-store.js');
      return (await validateBackup(await new LibraryStore().backup())).scores[0].pdf.markers;
    });
    await state();
    await el('#score-file-input').setInputFiles(pdf);
    const picking=page.waitForEvent('filechooser');
    await click('#pdf-analysis [data-field=alternate]');
    await (await picking).setFiles(score);
    await el('#pdf-map').waitFor();
    assert.equal(await el('#pdf-toolbar').getByText(/Audiveris/).count(),0);
    const original=await identity();
    await click('#btn-scores');
    await click('#fingering-tools-button');
    assert(await el('#fingering-attach').isHidden());
    await el('#fingering-tuning').selectOption('drop-d');
    await click('#fingering-use-pdf');
    await page.waitForFunction(()=>!document.querySelector('#fingering-use-pdf').disabled);
    const status=await el('#fingering-status').textContent();
    console.log(status);
    assert.match(status,/Written positions for (181|1693) of 1694 score attacks/);
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:360,height:740});
    await cursor(false);
    await page.keyboard.press('Escape');
    assert(await el('#pdf-cursor-setup').isHidden());
    assert(await el('#btn-scores').evaluate(b=>document.activeElement===b));
    await page.setViewportSize({width:1440,height:900});
    await cursor(false);
    await el('#pdf-position-file').setInputFiles({name:'broken.mxl',mimeType:'application/octet-stream',buffer:Buffer.from('bad')});
    await el('#pdf-cursor-status').filter({hasText:'Could not import note positions'}).waitFor();
    assert(await el('#pdf-cursor-setup').isVisible());
    const picked=page.waitForEvent('filechooser');
    await click('#pdf-import-positions');
    await (await picked).setFiles(mxl);
    await field('save').waitFor();
    assert.equal(await field('bar').locator('option').count(),23);
    assert.match(await field('status').textContent(),/28 missing/);
    assert.match(await field('reference-staff').textContent(),/String 6 · Open/);
    assert.equal(await field('auto-suggest').isChecked(),false);
    assert.equal(await field('auto-next-missing').isChecked(),false);
    await field('cancel').click();
    assert.equal(await el('[data-measure]').count(),0);
    let live=false;
    await page.route('**/desktop/audiveris',r=>{
      const data=fs.readFileSync(mxl).toString('base64');
      if(!live)return r.fulfill({status:404,body:''});
      if(r.request().method()==='GET')return r.fulfill({json:{desktop:true,installed:true}});
      return r.fulfill({json:{movements:[{name:'bad.mxl',data:'dGVzdA=='},{name:'valid.mxl',data}]}});
    });
    await cursor(false);
    assert(await el('#pdf-analyze').isHidden());
    assert(await el('#pdf-import-positions').isVisible());
    await click('#pdf-cursor-close');
    live=true;
    await cursor(false);
    await click('#pdf-analyze');
    await click('#pdf-analysis [data-field=use]');
    await el('#pdf-analysis [data-field=download]').waitFor();
    await el('#pdf-analysis [data-field=movements]').selectOption('1');
    await click('#pdf-analysis [data-field=use]');
    await field('save').waitFor();
    await page.setViewportSize({width:390,height:844});
    assert(await el('#pdf-highlight-review').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    await page.setViewportSize({width:1440,height:900});
    await field('auto-suggest').check();
    await field('missing').click();
    await el('#pdf-highlight-review .suggestion').waitFor();
    // A click or slider move crossing another attack must not poison a long
    // draft, auto-advance, or prevent saving the remaining gaps.
    await field('auto-next-missing').check();
    await field('bar').selectOption({value:'1'});
    await field('attack').selectOption({index:1});
    const originalX=await field('slider').inputValue();
    await field('picture').click({position:{x:2,y:45}});
    const ratio=await field('picture').locator('canvas').evaluate(c=>c.width/c.height);
    assert(ratio>2 && ratio<3,'Include ledger notes above and below the first staff');
    assert(await field('save').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight));
    assert.match(await field('warning').textContent(),/attack 2 after attack 1/);
    assert.equal(await field('attack').inputValue(),'1');
    await field('slider').evaluate(e=>{e.value='1'; e.dispatchEvent(new Event('input'));});
    assert.match(await field('warning').textContent(),/attack 2 before attack 3/);
    assert.equal(await field('attack').inputValue(),'1');
    assert.equal(await field('slider').inputValue(),originalX);
    await field('auto-next-missing').uncheck();
    await field('missing').click();
    assert(await field('warning').isHidden());
    await el('#pdf-highlight-review .suggestion').waitFor();
    await field('save').click(); // A preview must stay missing.
    assert(await el('#pdf-highlight-review').isHidden());
    await el('.pdf-note-cursor').waitFor();
    const first=await el('.pdf-note-cursor').evaluate(n=>n.style.left);
    assert.equal(await el('button.pdf-box').count(),23);
    await click('#btn-scores');
    await click('#library-save');
    await el('.library-score-open').first().waitFor();
    const saved=await markers();
    const points=Object.values(saved.tracks[0].anchors).flatMap(a=>a.points);
    assert.equal(points.length,181);
    assert.equal(points.filter(p=>p.x===null).length,28);
    assert.equal(await identity(),original);
    const backup=await page.evaluate(async()=>{
      const {LibraryStore}=await import('/js/library-store.js');
      return new LibraryStore().backup();
    });
    const restored=await browser.newPage();
    await restored.goto(url);
    const copy=await restored.evaluate(async data=>{
      const {LibraryStore}=await import('/js/library-store.js');
      const store=new LibraryStore();
      await store.merge(data);
      return (await store.backup()).scores[0].pdf.markers;
    },backup);
    assert.deepEqual(copy,saved);
    await restored.close();
    console.log('Automatic positions',points.length-28,'of',points.length);
    await cursor(true);
    await click('#pdf-from-score');
    await field('save').waitFor();
    assert.match(await field('summary').innerText(),/Kept 153 saved/);
    await field('clear').click();
    await field('cancel').click();
    assert.deepEqual(await markers(),saved,'A local draft leaves Audiveris marks and suggestions untouched');
    await cursor(true);
    await click('#pdf-edit-positions');
    await field('missing').click();
    await field('accept').click();
    await field('bar').selectOption('1');
    await field('attack').selectOption('1');
    await field('clear').click();
    await field('save').click();
    await tools();
    for(const [boxes,notes] of [[false,true],[false,false],[true,false],[true,true]]) {
      await el('#pdf-show-boxes').setChecked(boxes);
      await el('#pdf-show-notes').setChecked(notes);
      assert.equal(await el('#pdf-pages').evaluate(n=>n.classList.contains('hide-measure-boxes')),!boxes);
      assert.equal(await el('.pdf-note-cursor').count(),Number(notes));
    }
    assert.equal((await markers()).tracks[0].anchors[1].points[1].x,null);
    live=false;
    await page.reload();
    await state();
    await click('#btn-scores');await el('.library-score-open').first().click();
    await el('.pdf-note-cursor').waitFor();
    await page.waitForFunction(s=>document.querySelector('#fingering-status').textContent===s,status);
    assert.equal(await identity(),original);
    await el('#midi-input-select').evaluate(n=>{n.value='trial';n.dispatchEvent(new Event('change'));});
    await el('input[name=practice-mode][value=wait]').evaluate(n=>{n.checked=true;n.dispatchEvent(new Event('change'));});
    await click('#play-pause-button');
    await page.waitForFunction(()=>state.waitTrainer?.phase==='waiting');
    await page.evaluate(()=>{playNote(38);playNote(57);});
    await page.waitForFunction(()=>state.waitTrainer.currentEvent.startTick===240);
    await el('.pdf-note-cursor').waitFor({state:'detached'});
    await page.evaluate(()=>playNote(54));
    await page.waitForFunction(()=>state.waitTrainer.currentEvent.startTick===480);
    await el('.pdf-note-cursor').waitFor();
    assert.notEqual(first,await el('.pdf-note-cursor').evaluate(n=>n.style.left));
    await click('#stop-button');
    await cursor(true);await click('#pdf-edit-positions');
    await field('bar').selectOption('1');
    await field('attack').selectOption('1');
    await field('picture').click({position:{x:250,y:50}});
    await field('save').click();
    await el('input[name=practice-mode][value=realtime]').evaluate(n=>{n.checked=true;n.dispatchEvent(new Event('change'));});
    await click('#play-pause-button');
    await page.waitForFunction(x=>state.tickPosition>240 && state.isPlaying && document.querySelector('.pdf-note-cursor')?.style.left!==x && document.querySelector('.pdf-note-cursor'),first);
    await click('#stop-button');
    await tools();
    page.on('dialog',d=>d.accept());
    await click('#pdf-clear-boxes');
    assert.equal(await el('button.pdf-box').count(),0);
    await el('.pdf-note-cursor').waitFor();
    assert.equal(await el('.pdf-note-cursor').evaluate(n=>n.style.left),first);
    await tools();await click('#pdf-clear-notes');
    assert.equal(await el('.pdf-note-cursor').count(),0);
    await cursor(false);await click('#pdf-cursor-close');
    assert.deepEqual(errors,[]);
    console.log('Passed PDF-first pairing, review, movement recovery, marker controls, offline reopen, Wait gaps and Realtime.');
  } finally {await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
