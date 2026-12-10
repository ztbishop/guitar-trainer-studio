// Pass a local MIDI, TAB PDF, matching Guitar Pro file, tuning, and an image-only PDF.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

(async()=>{
  const [midi,pdf,gp,tuning='standard',scan]=process.argv.slice(2);
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome'});
    const page=await browser.newPage(), errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{
      const input={id:'trial',name:'Test guitar',addEventListener(_,fn){this.receive=fn;},removeEventListener(){},close(){}};
      window.playNote=pitch=>input.receive({data:new Uint8Array([144,pitch,100]),timeStamp:performance.now()});
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.locator('#score-file-input').setInputFiles(midi);
    await page.evaluate(async()=>{window.state=(await import('/js/app-state.js')).AppState;});
    await page.waitForFunction(name=>state.currentScoreFile?.fileName===name && state.playerReady && state.expectedEvents.length,path.basename(midi));
    const identity=()=>page.evaluate(()=>JSON.stringify(state.expectedEvents.map(e=>[e.startTick,e.endTick,e.pitches])));
    const original=await identity();
    async function openTools(){
      if(await page.locator('#scores-panel').isHidden()) await page.locator('#btn-scores').click();
      if(await page.locator('#fingering-tools').isHidden()) await page.locator('#fingering-tools-button').click();
    }
    async function attachPdf(file){
      await page.locator('#pdf-file').setInputFiles(file);
      await page.waitForFunction(()=>!document.querySelector('#fingering-use-pdf').disabled &&
        document.querySelector('#scores-panel').classList.contains('hidden'));
    }
    await openTools();await attachPdf(pdf);await openTools();
    await page.locator('#fingering-tuning').selectOption(tuning);
    await page.locator('#fingering-use-pdf').click();
    await page.waitForFunction(()=>!document.querySelector('#fingering-use-pdf').disabled);
    const status=await page.locator('#fingering-status').textContent();
    console.log(status);
    assert.equal(await identity(),original);
    const comparison=await page.evaluate(async({pdfData,gpData,tuning})=>{
      const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
      const lib=await import('/assets/vendor/pdfjs/build/pdf.min.mjs');
      const task=lib.getDocument({data:bytes(pdfData),standardFontDataUrl:'/assets/vendor/pdfjs/standard_fonts/'});
      try {
        const {readPdfTab,matchPdfTab,pdfTabTunings}=await import('/js/pdf-tab-fingering.js');
        const systems=await readPdfTab(await task.promise,()=>true,()=>{});
        const result=matchPdfTab(state.expectedEvents,systems,pdfTabTunings[tuning]);
        const {readFingeringScore}=await import('/js/alphatab-host.js');
        const {getPracticeEvents}=await import('/js/score-playback.js');
        const {matchFingeringScore,projectFingeringEvent}=await import('/js/fingering-score.js');
        const score=readFingeringScore(bytes(gpData)), track=score.tracks[0];
        const ref=matchFingeringScore(state.expectedEvents,getPracticeEvents(score.timeline,track.index),track);
        let shared=0,agree=0,printedUnisons=0;
        const differences=[];
        for(const event of state.expectedEvents){
          const displayed=map=>projectFingeringEvent(event,map).notes;
          if(displayed(result.byNote).length>event.notes.length) printedUnisons++;
          if(!event.notes.every(n=>ref.byNote.has(n.id)&&result.byNote.has(n.id))) continue;
          shared++;
          const shape=map=>displayed(map).map(p=>[p.string,p.fret].join('/')).sort().join(',');
          if(shape(ref.byNote)===shape(result.byNote)) agree++;
          else differences.push({measure:event.measureNumber,tick:event.startTick,pdf:shape(result.byNote),gp:shape(ref.byNote)});
        }
        const firstAttack=bar=>state.expectedEvents.find(e=>e.measureNumber===bar)?.notes.map(n=>{
          const pos=result.byNote.get(n.id);
          return pos ? [pos.string,pos.fret] : null;
        }).sort((a,b)=>(a?.[0]??0)-(b?.[0]??0));
        return {total:result.total,pdf:result.matched,gp:ref.matched,shared,agree,differences,printedUnisons,
          bar11:firstAttack(11),bar65:firstAttack(65)};
      } finally {await task.destroy();}
    },{pdfData:fs.readFileSync(pdf).toString('base64'),gpData:fs.readFileSync(gp).toString('base64'),tuning});
    console.log(comparison);
    if(comparison.pdf){
      assert(status.includes(comparison.pdf+' of '+comparison.total));
      await page.keyboard.press('Escape');await page.locator('#library-save').click();
      await page.waitForFunction(()=>document.querySelector('.library-score-open'));
      const saved=await page.evaluate(async()=>{
        const {LibraryStore,validateBackup}=await import('/js/library-store.js');
        const backup=await new LibraryStore().backup();
        const [row]=(await validateBackup(backup)).scores;
        return {hashMatches:row.fingering.hash===row.pdf.hash,tuning:row.fingering.tuning,pdfs:backup.pdfs.length};
      });
      assert.deepEqual(saved,{hashMatches:true,tuning,pdfs:1});
      await page.reload();await page.locator('#btn-scores').click();await page.locator('.library-score-open').first().click();
      await page.waitForFunction(expected=>document.querySelector('#fingering-status').textContent===expected,status);
      await page.evaluate(async()=>{window.state=(await import('/js/app-state.js')).AppState;});
      assert.equal(await identity(),original);
      if(tuning==='drop-d' && path.basename(midi).includes('Arirang')){
        assert.equal(comparison.printedUnisons,19);
        assert.equal(comparison.pdf,comparison.total);
        assert.deepEqual(comparison.bar11,[[1,2],[2,0],[3,0],[6,5]]);
        assert.deepEqual(comparison.bar65,[[6,0]]);
        for(const [s,f] of [[6,0],[3,2]]) assert.equal(await page.locator('.fretboard-marker-target[data-string="'+s+'"][data-fret="'+f+'"]').count(),1);
        await page.locator('#midi-input-select').evaluate(el=>{el.value='trial';el.dispatchEvent(new Event('change'));});
        await page.locator('input[name="practice-mode"][value="wait"]').evaluate(el=>{el.checked=true;el.dispatchEvent(new Event('change'));});
        await page.locator('#play-pause-button').click();
        await page.waitForFunction(()=>state.waitTrainer?.phase==='waiting' && state.waitTrainer.currentEvent?.startTick===0);
        await page.evaluate(()=>playNote(38));
        await page.waitForFunction(()=>document.querySelector('.fretboard-marker-target[data-string="6"][data-state="correct"]'));
        await page.evaluate(()=>playNote(57));
        await page.waitForFunction(()=>state.waitTrainer.currentEvent?.startTick>0);
        await page.locator('#stop-button').click();
        const doubledTick=await page.evaluate(async()=>{
          const e=state.expectedEvents.find(e=>e.measureNumber===100 && e.pitches.includes(43) && e.pitches.includes(50));
          (await import('/js/alphatab-host.js')).seekPausedTick(e.startTick);
          return e.startTick;
        });
        await page.locator('#play-pause-button').click();
        await page.waitForFunction(t=>state.waitTrainer?.phase==='waiting' && state.waitTrainer.currentEvent.startTick===t,doubledTick);
        await page.evaluate(()=>playNote(50)); // D3 sounds once; both printed positions get credit.
        await page.waitForFunction(()=>[[4,0],[5,5]].every(([s,f])=>document.querySelector(
          '.fretboard-marker-target[data-string="'+s+'"][data-fret="'+f+'"][data-state="correct"]')));
        assert.equal(await page.evaluate(()=>state.waitTrainer.currentEvent.startTick),doubledTick);
        await page.evaluate(()=>playNote(43));
        await page.waitForFunction(t=>state.waitTrainer.currentEvent?.startTick>t,doubledTick);
        await page.locator('#stop-button').click();
        await page.locator('input[name="practice-mode"][value="realtime"]').evaluate(el=>{el.checked=true;el.dispatchEvent(new Event('change'));});
        await page.locator('#play-pause-button').click();
        await page.waitForFunction(()=>state.tickPosition>240 && state.isPlaying && document.querySelector('.fretboard-marker-target'));
        await page.locator('#stop-button').click();
      }
    }
    if(scan){
      await openTools();await page.locator('#fingering-file').setInputFiles(gp);
      await page.waitForFunction(()=>document.querySelector('#fingering-status').textContent.includes(' · Written positions for') &&
        document.querySelector('#fingering-status').textContent.match(/\.gp[x345]? ·/i));
      await attachPdf(scan);await openTools();await page.locator('#fingering-use-pdf').click();
      await page.waitForFunction(()=>!document.querySelector('#fingering-use-pdf').disabled);
      assert.match(await page.locator('#fingering-status').textContent(),/No readable fret numbers.*Guitar Pro part is still active/);
      console.log('Image-only PDF declined; prior Guitar Pro source retained.');
    }
    assert.deepEqual(errors,[]);
  } finally {await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
