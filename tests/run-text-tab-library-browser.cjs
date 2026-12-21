// SPDX-License-Identifier: AGPL-3.0-or-later
// Two disposable browser profiles. No network, installed library or MIDI device.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const row=fret=>['e|-'+fret+'-----|',...'BGDAE'.split('').map(s=>s+'|-------|')].join('\n');
const text='[Intro]\n'+row(0)+'\n[Chorus]\n'+row(2);
const midi=Buffer.from('4d546864000000060000000100604d54726b000000140090405048804000009042501880420000ff2f00','hex');
const server=createAppServer();
(async()=>{
  let browser,page;
  const errors=[];
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    const start=async fresh=>{
      if(fresh){
        page=await browser.newPage({viewport:{width:1360,height:850}});
        await page.route(/^https?:/,r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
        page.setDefaultTimeout(8500);
        page.on('pageerror',e=>errors.push(e.message));
      }
      await page.goto(origin+'/index.html');
      await page.waitForFunction(()=>!document.body.inert);
      await page.evaluate(async()=>{
        window.gs=(await import('./js/app-state.js')).AppState;
        window.store=new (await import('./js/library-store.js')).LibraryStore();
      });
    };
    const scores=async()=>{
      if(!await page.isVisible('#scores-panel'))await page.click('#btn-scores');
    };
    const edit=async label=>{
      await scores();
      await page.locator('.library-score-row').filter({hasText:label}).locator('.library-row-menu').click();
      await page.getByRole('button',{name:'Edit text TAB…'}).click();
      if(await page.isVisible('#tab-replace'))await page.click('#tab-replace');
      await page.waitForSelector('#tab-apply:enabled');
    };
    const apply=async()=>{
      const prev=await page.evaluate(()=>gs.currentScoreFile?.copyId);
      await page.click('#tab-apply');
      await page.waitForFunction(prev=>!document.querySelector('#text-tab-dialog').open &&
        gs.playerReady && gs.currentScoreFile?.copyId && gs.currentScoreFile.copyId!==prev &&
        document.querySelector('#pdf-view .pdf-reading-page'),prev);
    };
    const save=async count=>{
      await scores();
      await page.click('#library-save');
      await page.waitForFunction(n=>document.querySelectorAll('.library-score-row').length===n &&
        !document.querySelector('#library-save').disabled,count);
    };
    const backup=()=>page.evaluate(()=>store.backup());
    await start(true);
    await page.setInputFiles('#score-file-input',[
      {name:'Two parts.txt',mimeType:'text/plain',buffer:Buffer.from(text)},
      {name:'Study.mid',mimeType:'audio/midi',buffer:midi}
    ]);
    await page.waitForSelector('#tab-midi-info');
    await page.selectOption('#tab-tuning','E A D G B E');
    await page.selectOption('#tab-capo','0');
    await page.selectOption('#tab-section',{index:2});
    await page.click('#tab-preview');
    assert(await page.isChecked('#tab-timed'));
    await apply();
    assert.equal((await backup()).scores.length,0);
    // Editing the closed-over draft before Save must not change the score snapshot.
    await scores();
    await page.click('#text-tab-open');
    await page.fill('#tab-text','unrelated draft');
    await page.click('#tab-close');
    await save(1);
    const first=await backup();
    assert.equal(first.version,8);
    assert.equal(first.tabMidis[0].data,midi.toString('base64'));
    assert.equal(first.scores[0].textTab.text,text);
    assert.equal(first.scores[0].textTab.passage,'7:14');
    assert(first.scores[0].pdf?.boxes);
    const original=first.scores[0];
    await start(false);
    await edit('Chorus');
    assert.equal(await page.inputValue('#tab-text'),text);
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,
      value:{writeText:async value=>{window.copied=value;}}}));
    await page.click('#tab-copy');
    assert.equal(await page.evaluate(()=>window.copied),text);
    assert(await page.isChecked('#tab-timed'));
    await page.fill('#tab-text',text.replace('2','3'));
    assert(await page.isDisabled('#tab-apply'));
    assert.equal(await page.inputValue('#tab-section'),'7:14');
    await page.fill('#tab-text',text);
    await page.click('#tab-preview');
    assert.equal(await page.inputValue('#tab-section'),'7:14');
    assert.equal(await page.inputValue('#tab-tuning'),'E A D G B E');
    assert.equal(await page.inputValue('#tab-capo'),'0');
    assert(await page.isChecked('#tab-timed'));
    assert.equal(await page.innerText('#tab-midi-name'),'Study.mid');
    assert.equal(await page.evaluate(()=>!!gs.score),false);
    await page.locator('#tab-text').evaluate(t=>t.setSelectionRange(t.value.indexOf('e|'),t.value.indexOf('[Chorus]')));
    await page.click('#tab-lines');
    await page.click('#tab-preview');
    await page.check('#tab-written');
    await apply();
    await save(2);
    const second=await backup();
    assert.equal(second.tabMidis.length,1);
    assert.deepEqual(second.scores.find(s=>s.id===original.id),original);
    console.log('Saved source is immutable, editable after reload and shares its MIDI across passages');

    await edit('lines 2-7');
    assert(await page.isChecked('#tab-written'));
    assert.equal(await page.inputValue('#tab-section'),'1:7');
    const modified=text.replace('[Chorus]','[Reprise]');
    await page.fill('#tab-text',modified);
    assert.equal(await page.inputValue('#tab-section'),'1:7');
    await page.click('#tab-preview');
    await page.check('#tab-written');
    await apply();
    await save(3);
    const third=await backup();
    const edited=third.scores.find(s=>s.textTab.text===modified);
    const prior=second.scores.find(s=>s.textTab.mode==='written');
    assert.equal(edited.hash,prior.hash);
    assert.notEqual(edited.copyId,prior.copyId);
    await page.click('#text-tab-open');
    await page.check('#tab-original');
    await apply();
    await save(4);
    const fourth=await backup();
    const performance=fourth.scores.find(s=>s.textTab.mode==='original');
    assert.equal(performance.data,midi.toString('base64'));
    assert.equal(performance.textTab.midi.hash,undefined);
    const one=await page.evaluate(id=>store.backup({kind:'scores',ids:[id]}),performance.id);
    assert.equal(one.tabMidis.length,0);
    assert.equal(one.scores.length,1);
    console.log('Edits with identical music save separately. Original MIDI is its own source');

    await page.getByRole('button',{name:'Library backup & restore',exact:true}).click();
    const download=page.waitForEvent('download');
    await page.click('#library-backup');
    const buffer=await fs.readFile(await (await download).path());
    await start(true);
    await scores();
    await page.setInputFiles('#library-backup-input',{name:'Backup.json',mimeType:'application/json',buffer});
    await page.click('dialog.trainer-import [data-import]:enabled');
    await page.waitForFunction(()=>document.querySelector('#library-status').textContent.startsWith('Library merged:'));
    const restored=await backup();
    assert.equal(restored.scores.length,4);
    assert.deepEqual(restored.tabMidis,fourth.tabMidis);
    for(const s of fourth.scores)assert.deepEqual(restored.scores.find(r=>r.copyId===s.copyId).textTab,s.textTab);
    await edit('Original MIDI');
    assert(await page.isChecked('#tab-original'));
    assert.equal(await page.inputValue('#tab-text'),modified);
    await page.click('#tab-close');
    await edit('Chorus');
    assert(await page.isChecked('#tab-timed'));
    assert.equal(await page.inputValue('#tab-text'),text);
    await page.click('#tab-close');
    console.log('Backup and restore through review preserved all modes and text');
    await page.evaluate(async()=>{
      const copy=data=>JSON.parse(JSON.stringify(data));
      const data=await store.backup();
      for(const change of [
        d=>d.tabMidis.splice(0),
        d=>d.tabMidis[0].hash='0'.repeat(64),
        d=>d.scores[0].textTab.passage='7:999',
        d=>d.scores[0].textTab.text='\0',
        d=>d.scores[0].textTab.mode='play'
      ]){
        const bad=copy(data); change(bad);
        let rejected=false;
        try{await store.merge(bad);}catch{rejected=true;}
        if(!rejected)throw Error('Invalid attachment accepted');
      }
      const row=data.scores.find(s=>s.textTab.mode==='timed');
      const {copy:clone}=await store.duplicateScore(row.id);
      await store.deleteScores(data.scores.map(s=>s.id));
      if(!(await store.editableTab(clone.id)).midi.bytes.length)throw Error('Premature MIDI deletion');
      const folder=await store.createFolder('Drafts');
      await store.moveScores([clone.id],folder.id);
      await store.deleteFolderAndScores(folder.id);
      if(await store.tabMidi(row.textTab.midi.hash))throw Error('Orphan MIDI');
    });
    assert.deepEqual(errors,[]);
    console.log('Malformed imports blocked and the last reference releases its MIDI');
    await start(true);
    await page.setInputFiles('#score-file-input',{name:'Plain.txt',mimeType:'text/plain',buffer:Buffer.from(text)});
    await page.waitForFunction(()=>document.querySelector('#tab-section').options.length===3);
    await page.selectOption('#tab-section','');
    await page.click('#tab-preview');
    await apply();
    await save(1);
    const plain=await backup();
    assert.deepEqual(plain.tabMidis,[]);
    await start(false);
    await edit('Plain');
    assert.equal(await page.inputValue('#tab-section'),'');
    assert(await page.isDisabled('#tab-original'));
    assert(await page.isChecked('#tab-written'));
    console.log('Whole text without MIDI reopens as written');
    await page.click('#tab-close');
    await start(true);
    await scores();
    await page.click('#text-tab-open');
    const bass=names=>[...names].map((s,i)=>s+'|'+(i===0?'----2-':i===names.length-1?'-0----':'------')+'|').join('\n');
    const readAttacks=()=>page.evaluate(()=>gs.playbackTimeline.events.flatMap(e=>
      (e.notes||[]).filter(n=>n.attack&&!n.playbackOnly).map(n=>n.midi)));
    const four=bass('GDAE'),bad=four.replace('2-','29');
    const sheet=['[Intro]',four,'[Break]',bad,'[Chorus]',four].join('\n');
    await page.fill('#tab-title','Bass study');
    await page.fill('#tab-text',sheet);
    await page.selectOption('#tab-instrument','bass4');
    assert.equal(await page.inputValue('#tab-section'),'');
    assert(await page.isDisabled('#tab-apply'));
    assert.match(await page.innerText('#tab-problem-list'),/Lines 7–10/);
    await page.locator('#tab-problem-list button').first().click();
    assert.equal(await page.locator('#tab-text').evaluate(t=>t.value.slice(t.selectionStart,t.selectionEnd)),bad);
    await page.click('#tab-ignore');
    assert.equal(await page.inputValue('#tab-text'),sheet);
    assert.match(await page.innerText('#tab-counts'),/2 measures · 4 Wait targets/);
    assert.equal((await page.innerText('#tab-strings')).split('\n').length,4);
    assert(!await page.isVisible('#tab-review'));
    await page.fill('#tab-text','Notes\n'+sheet);
    await page.click('#tab-preview');
    await page.click('#tab-ignored-count');
    assert.match(await page.innerText('#tab-ignored-list'),/Lines 8–11/);
    await page.click('#tab-restore-all');
    assert(await page.isDisabled('#tab-apply'));
    await page.click('#tab-partial summary');
    await page.click('#tab-playable');
    await apply();
    assert.deepEqual(await readAttacks(),[28,45,28,45]);
    await save(1);
    await start(false);
    await edit('Bass study');
    assert.equal(await page.inputValue('#tab-text'),'Notes\n'+sheet);
    assert.equal(await page.inputValue('#tab-instrument'),'bass4');
    assert.equal(await page.inputValue('#tab-section'),'');
    assert.match(await page.innerText('#tab-ignored-count'),/4 lines/);
    await page.click('#tab-ignored-count');
    await page.locator('#tab-ignored-list button').last().click();
    assert(await page.isDisabled('#tab-apply'));
    await page.locator('#tab-problem-list button').last().click();
    assert(await page.isChecked('#tab-written'));
    await page.click('#tab-clear');
    await page.fill('#tab-text',bass('GDAEB'));
    await page.selectOption('#tab-instrument','bass5');
    assert.equal((await page.innerText('#tab-strings')).split('\n').length,5);
    await apply();
    assert.deepEqual(await readAttacks(),[23,45]);
    console.log('Bass pitches, whole text, problem review, non-music, saved exclusions and restore passed');
    await scores();
    await page.click('#text-tab-open');
    await page.click('#tab-clear');
    await page.selectOption('#tab-instrument','guitar');
    const exercise=row(0)+'\n'+row(2).replace('E|-------|','E|-(3)---| x2')+'\n(n) Ghost note';
    await page.fill('#tab-title','Repeat study');
    await page.fill('#tab-text',exercise);
    await page.check('#tab-even');
    await page.check('#tab-ghosts');
    await page.click('#tab-order summary');
    assert.equal(await page.inputValue('#tab-order-input'),'1-2, 2');
    await page.fill('#tab-order-input','2');
    assert(await page.isDisabled('#tab-order-apply'));
    await page.click('#tab-order-cancel');
    assert.match(await page.innerText('#tab-counts'),/3 Wait targets/);
    await page.click('#tab-order summary');
    await page.click('#tab-order-apply');
    assert.match(await page.innerText('#tab-counts'),/5 Wait targets/);
    await apply();
    assert.deepEqual(await readAttacks(),[64,66,43,66,43]);
    await save(2);
    await start(false);
    await edit('Repeat study');
    assert.equal(await page.inputValue('#tab-text'),exercise);
    assert(await page.isChecked('#tab-even')&&await page.isChecked('#tab-ghosts'));
    assert.match(await page.innerText('#tab-counts'),/5 Wait targets/);
    await page.click('#tab-order summary');
    await page.click('#tab-order-reset');
    assert.match(await page.innerText('#tab-counts'),/3 Wait targets/);
    console.log('Repeat preview, reset and saved Even practice with optional ghost frets passed');
    await page.click('#tab-clear');
    const rough=row(3).replace('3-----','3^5---');
    await page.fill('#tab-title','Fallback study');
    await page.fill('#tab-text',rough);
    await page.click('#tab-preview');
    assert(await page.isDisabled('#tab-apply'));
    await page.selectOption('#tab-import-mode','notes');
    assert.match(await page.innerText('#tab-level'),/1 simplified string group/);
    assert.match(await page.innerText('#tab-adjustment-list'),/Notes Only/);
    assert(!await page.isVisible('#tab-even-settings'));
    assert(!await page.isVisible('#tab-order'));
    assert.equal(await page.inputValue('#tab-text'),rough);
    await apply();
    assert.deepEqual(await readAttacks(),[67,69]);
    await save(3);
    await start(false);
    await edit('Fallback study');
    assert.equal(await page.inputValue('#tab-text'),rough);
    assert.equal(await page.inputValue('#tab-import-mode'),'notes');
    await page.selectOption('#tab-import-mode','standard');
    assert(await page.isDisabled('#tab-apply'));
    await page.selectOption('#tab-import-mode','notes');
    await page.click('#tab-clear');
    assert.equal(await page.inputValue('#tab-import-mode'),'standard');
    const fewer='e|--5---|\nG|--7---|\nA|--0---|';
    await page.fill('#tab-text',fewer+'\n\n'+row(2));
    await page.selectOption('#tab-import-mode','notes');
    assert.match(await page.innerText('#tab-adjustment-list'),/Only strings 1, 3, 5/);
    assert.equal(await page.innerText('#tab-strings'),fewer);
    await page.locator('#tab-adjustment-list button').first().click();
    assert.equal(await page.locator('#tab-text').evaluate(t=>t.value.slice(t.selectionStart,t.selectionEnd)),fewer);
    await page.click('#tab-next');
    assert.equal((await page.innerText('#tab-strings')).split('\n').length,6);
    console.log('Notes Only preview, loading, editable Library copy and reset passed');
    assert.deepEqual(errors,[]);
  } catch(e){
    console.error(e);
    if(page)console.error(await page.evaluate(()=>['library-status','tab-message','tab-counts'].map(id=>document.getElementById(id)?.textContent)),errors);
    process.exitCode=1;
  } finally {
    await browser?.close();server.close();
  }
})();
