// Real app/alphaTab/media with synthetic score/WAV, one-shot delivery and isolated profile.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const timingRows=points=>points.map(([bar,time,position=0,hide=0])=>[bar,time,position,hide]);
function wav() {
  const data=Buffer.alloc(44+22050*2*12);data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8);
  data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(22050,24);
  data.writeUInt32LE(44100,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(data.length-44,40);return data;
}
(async()=>{
  const server=createAppServer();let browser;
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    // Test-only protocol peer: exercise the receiver without private extension code.
    function deliverLesson(payload) {
      return new Promise(resolve=>{
        const id=crypto.randomUUID();
        const finish=result=>{clearTimeout(timer);window.removeEventListener('message',receive);resolve(result);};
        const receive=event=>{
          if(event.source===window && event.origin===location.origin && event.data?.type==='gts-lesson-reply' && event.data.id===id)
            finish({ok:event.data.ok===true,message:String(event.data.message || '')});
        };
        const timer=setTimeout(()=>finish({ok:false,message:'Receiver timed out.'}),4000);
        window.addEventListener('message',receive);
        window.postMessage({type:'gts-lesson-offer',id,payload},location.origin);
      });
    }
    const base=`http://127.0.0.1:${server.address().port}`;
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const context=await browser.newContext({viewport:{width:1360,height:900}});
    // This runner covers explicit review; the default-on path has its own checks.
    await context.addInitScript(()=>localStorage.setItem('gts.lessonImport.auto','false'));
    let mediaRequests=0;
    await context.route('https://recording.test/**',route=>{
      mediaRequests++;const bytes=wav(),range=route.request().headers().range?.match(/bytes=(\d+)-(\d*)/);
      const start=range?Number(range[1]):0,end=range?.[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1;
      return route.fulfill({status:range?206:200,contentType:'audio/wav',body:bytes.subarray(start,end+1),headers:{'Access-Control-Allow-Origin':'*','Accept-Ranges':'bytes',...(range?{'Content-Range':`bytes ${start}-${end}/${bytes.length}`}:{})}});
    });
    const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(base);await page.locator('#lesson-import-dialog').waitFor({state:'attached'});
    assert.equal(await page.locator('#media-apply-pasted-sync').isDisabled(),true);
    await page.evaluate(async()=>{window.lessonState=(await import('./js/app-state.js')).AppState;});
    await page.waitForSelector('#fretboard-content svg',{state:'attached'});
    const scorePath=path.join(__dirname,'../assets/demos/first-notes.gp');
    const printPage=await context.newPage();
    await printPage.setContent('<h1>Printed lesson</h1>');
    const pdf={fileName:'printed-lesson.pdf',base64:(await printPage.pdf()).toString('base64')};
    await printPage.close();
    const payload={format:'gts-lesson',version:1,title:'Synthetic lesson',lessonUrl:'https://truefire.com/lesson/v32684',
      score:{fileName:'imported-lesson.gp',base64:fs.readFileSync(scorePath).toString('base64')},
      recording:{url:'https://recording.test/clip.wav',label:'Synthetic lesson'},syncPoints:[[0,1],[3,8],[4,11]]};
    const offer=p=>page.evaluate(deliverLesson,p);
    const sheet=body=>[...'eBGDAE'].map((s,i)=>s+'|'+(i?'-'.repeat(body.length):body)+'|').join('\n');
    const draft=(title,text)=>({format:'gts-lesson',version:9,textTab:{title,text,tuning:'auto',capo:'auto'}});
    const first=draft('Solo',sheet('-b8---r8b--8brb--')+'\n| b Bend\n| r Release');
    const next=draft('Encore',sheet('-7---5-'));
    assert.equal((await offer(first)).ok,true);
    await page.waitForSelector('#tab-problem-list button');
    assert.equal(await page.innerText('#tab-problem-list mark'),'b8');
    await page.locator('#tab-problem-list button').filter({hasText:'Edit'}).click();
    assert.equal(await page.locator('#tab-text').evaluate(t=>t.value.slice(t.selectionStart,t.selectionEnd)),'b8');
    await page.locator('#tab-problem-list button').filter({hasText:'Use Notes Only'}).click();
    assert.equal(await page.inputValue('#tab-text'),first.textTab.text);
    assert.equal(await page.innerText('#tab-adjustment-list mark'),'b8');
    assert.match(await page.innerText('#tab-counts'),/2 Wait targets/);
    assert.equal((await offer(next)).ok,true,'a second TAB should reach the open editor');
    assert.equal(await page.inputValue('#tab-import-mode'),'standard');
    assert.equal(await page.isVisible('#tab-adjustments'),false);
    assert.equal(await page.inputValue('#tab-title'),'Encore');
    assert.equal(await page.isEnabled('#tab-apply'),true);
    await page.fill('#tab-title','Keep my edits');
    await page.locator('#text-tab-dialog').evaluate(d=>d.scrollTop=d.scrollHeight);
    assert.equal((await offer(first)).ok,true);
    assert.equal(await page.isVisible('#tab-import'),false);
    assert.equal((await offer(next)).ok,false,'the keep/replace choice stays with its offer');
    await page.click('#tab-keep');
    assert.equal(await page.isVisible('#tab-import'),true);
    assert.equal(await page.inputValue('#tab-title'),'Keep my edits');
    assert.equal((await offer(first)).ok,true);
    await page.click('#tab-replace');
    assert.equal(await page.inputValue('#tab-title'),'Solo');
    assert.match(await page.innerText('#tab-simplify-note'),/whole TAB/);
    await page.click('#tab-use-notes');
    assert.equal(await page.isEnabled('#tab-apply'),true);
    assert.equal((await offer(draft('Bad',''))).ok,false);
    assert.equal(await page.inputValue('#tab-text'),first.textTab.text);
    const mixed=sheet('-b8---r8b--8brb--')+'\n'+sheet('-7b9r6---')+'\n| b Bend\n| r Release';
    assert.equal((await offer(draft('Two groups',mixed))).ok,true);
    assert.match(await page.innerText('#tab-simplify-note'),/still need review/);
    await page.click('#tab-use-notes');
    assert.equal(await page.isDisabled('#tab-apply'),true);
    assert.equal(await page.locator('#tab-problem-list mark').count(),1);
    assert.equal(await page.inputValue('#tab-text'),mixed);
    assert.equal((await offer(first)).ok,true);
    assert.equal((await offer({...payload,version:99})).ok,false);
    assert.equal(await page.isVisible('#text-tab-dialog'),true);
    assert.equal(await page.locator('#lesson-import-dialog').isVisible(),false);
    // Wrong-origin/frame messages must not trigger review.
    await page.evaluate(p=>window.dispatchEvent(new MessageEvent('message',{data:{type:'gts-lesson-offer',id:'spoof',payload:p},origin:'https://other.test',source:window})),payload);
    assert.equal(await page.locator('#lesson-import-dialog').isVisible(),false);
    assert.equal((await offer(payload)).ok,true);
    assert.equal(await page.isVisible('#text-tab-dialog'),false);
    assert.equal((await offer(payload)).ok,false,'pending review cannot be overwritten');
    assert.equal(await page.evaluate(()=>lessonState.currentScoreFile),null,'offering does not load');
    assert.equal(mediaRequests,0,'no remote media contacted before review');
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    await page.evaluate(()=>document.querySelector('#text-tab-open').click());
    assert.equal(await page.inputValue('#tab-text'),first.textTab.text);
    await page.click('#tab-close');
    assert.equal(await page.evaluate(()=>lessonState.currentScoreFile),null);
    assert.equal((await offer({...payload,pdf:{...pdf,base64:btoa('bad')}})).ok,false);
    assert.equal((await offer({...payload,pdf})).ok,true);
    assert.match(await page.locator('#lesson-import-dialog').innerText(),/printed-lesson\.pdf/);
    await page.getByRole('button',{name:'Import lesson',exact:true}).click();
    await page.locator('#lesson-import-notice').filter({hasText:'Lesson ready.'}).waitFor({timeout:35000});
    assert.equal(await page.locator('#lesson-import-dialog').isVisible(),false,'successful review closes itself');
    const actual=await page.evaluate(async()=>{
      const {LibraryStore}=await import('./js/library-store.js');const store=new LibraryStore();
      return {file:lessonState.currentScoreFile.fileName,playing:lessonState.isPlaying,editing:lessonState.media.editing,
        points:lessonState.media.points,measures:lessonState.playbackTimeline.measures.length,scores:(await store.list()).scores.length,profiles:(await store.listProfiles()).length};
    });
    assert.equal(actual.file,'imported-lesson.gp');assert.equal(actual.playing,false);assert.equal(actual.editing,false);
    assert.equal(actual.measures,4);assert.equal(actual.scores,0);assert.equal(actual.profiles,0);
    assert.deepEqual(actual.points.map(p=>p.millisecondOffset),[1000,8000,11000]);
    assert.equal(actual.points.at(-1).barPosition,1);
    assert.equal(await page.locator('#play-pause-button').evaluate(el=>el===document.activeElement),true);
    assert(await page.locator('#pdf-view').isVisible());
    assert.equal(await page.locator('#pdf-attach').textContent(),'Detach PDF or images');
    await page.locator('#btn-scores').click();
    await page.locator('button[popovertarget="score-pdf-tools"]').click();
    await page.locator('#pdf-attach').click();
    await page.locator('#pdf-view').waitFor({state:'hidden'});
    assert.equal(await page.locator('#pdf-attach').textContent(),'Attach PDF or images…');
    assert(await page.locator('#pdf-attach').isEnabled());
    assert.deepEqual(await page.evaluate(()=>lessonState.media.points),actual.points);
    await page.keyboard.press('Escape');
    if(await page.locator('#btn-scores').getAttribute('aria-expanded')==='true')await page.locator('#btn-scores').click();
    if(process.env.GTS_IMPORT_SCREENSHOT)await page.screenshot({path:process.env.GTS_IMPORT_SCREENSHOT,fullPage:true});
    assert.equal(await page.locator('#media-dirty').textContent(),'Unsaved changes');
    assert.equal(await page.locator('#media-editor').isVisible(),false,'import automatically finishes editing');
    assert.equal(await page.locator('#play-pause-button').textContent(),'▶ Play');
    await page.locator('#btn-media-sync').click();
    assert.equal(await page.locator('#media-timeline [data-point]').count(),3,'editor retains all imported anchors');
    assert.equal(await page.locator('#media-point-time').inputValue(),'0.000','independent red time selection is not an imported anchor');
    await page.locator('#media-finish-editing').click();
    await page.locator('#play-pause-button').click();
    await page.waitForFunction(()=>!document.querySelector('#media-audio').paused,{timeout:15000});
    const startTime=await page.locator('#media-audio').evaluate(el=>el.currentTime);
    assert(startTime>=0.95 && startTime<3,`Play uses the imported one-second start, not the provisional zero-second alignment (actual ${startTime})`);
    await page.locator('#play-pause-button').click();
    // Timing failures preserve valid resource imports and lead to explicit repair.
    for(const [syncPoints,reason] of [
      [[[0,1],[96,11]],/does not match/],
      [[[0,1],[4,11,0,1]],/hides/],
      [[[0,5],[4,4]],/increase/],
      [[[0,1],[4,13]],/beyond the recording/],
    ]) {
      const requestsBefore=mediaRequests;
      assert.equal((await offer({...payload,syncPoints})).ok,true);
      if(reason.source==='increase')assert.match(await page.locator('#lesson-import-dialog').innerText(),/manual alignment/,'malformed timing is disclosed before import');
      await page.getByRole('button',{name:'Import lesson',exact:true}).click();
      await page.locator('#lesson-import-notice').filter({hasText:'Imported timing was not applied'}).waitFor({timeout:35000});
      assert.match(await page.locator('#lesson-import-notice').innerText(),reason);
      assert(mediaRequests>requestsBefore,'valid recording still loads despite rejected timing');
      assert.equal(await page.evaluate(()=>lessonState.currentScoreFile.fileName),'imported-lesson.gp');
      assert.equal(await page.locator('#media-audio').getAttribute('src'),'https://recording.test/clip.wav');
      assert.equal(await page.locator('#lesson-import-dialog').isVisible(),false);
      assert.equal(await page.locator('#media-editor').isVisible(),true);
      assert.equal(await page.evaluate(()=>lessonState.media.editing && !lessonState.isPlaying),true);
      assert.equal(await page.locator('#media-audio').evaluate(el=>el.paused),true);
      assert.deepEqual(timingRows(JSON.parse(await page.locator('#media-sync-json').inputValue())),timingRows(syncPoints),'rejected timing values remain available for repair');
    }
    // Score-only path deliberately omits media/timing and never starts playback.
    await offer({...payload,recording:null,syncPoints:null});await page.getByRole('button',{name:'Import lesson',exact:true}).click();
    await page.locator('#lesson-import-notice').filter({hasText:'Lesson ready.'}).waitFor({timeout:35000});
    assert.equal(await page.evaluate(()=>lessonState.isPlaying),false);
    assert.equal(await page.locator('#lesson-import-dialog').isVisible(),false);
    // A recording with no real timing still requires manual alignment.
    await offer({...payload,syncPoints:null});await page.getByRole('button',{name:'Import lesson',exact:true}).click();
    await page.locator('#lesson-import-notice').filter({hasText:'Add alignment'}).waitFor({timeout:35000});
    assert.equal(await page.locator('#lesson-import-dialog').isVisible(),false);
    assert.equal(await page.evaluate(()=>lessonState.media.editing),true);
    await page.locator('[data-launch-panel="media-popup"]').click();
    await page.locator('#media-paste-sync summary').click();
    const previous=await page.evaluate(()=>JSON.stringify(lessonState.media.points));
    for(const value of ['not JSON','[[0,1],[96,11]]','[[0,1],[4,13]]']) {
      await page.locator('#media-sync-json').fill(value);await page.locator('#media-apply-pasted-sync').click();
      assert.equal(await page.evaluate(()=>JSON.stringify(lessonState.media.points)),previous,'invalid pasted data preserves the current alignment');
      assert((await page.locator('#media-paste-status').innerText()).length>0);
    }
    const recordingUrl=await page.locator('#media-audio').getAttribute('src');
    await page.locator('#media-sync-json').fill('[[0,2],[3,9],[4,11]]');await page.locator('#media-apply-pasted-sync').click();
    await page.locator('#media-paste-status').filter({hasText:'Sync points applied'}).waitFor();
    assert.deepEqual(await page.evaluate(()=>lessonState.media.points.map(p=>p.millisecondOffset)),[2000,9000,11000]);
    assert.equal(await page.locator('#media-audio').getAttribute('src'),recordingUrl);
    assert.equal(await page.evaluate(()=>lessonState.currentScoreFile.fileName),'imported-lesson.gp');
    await page.keyboard.press('Escape');
    await page.locator('#media-undo').click();assert.equal(await page.evaluate(()=>JSON.stringify(lessonState.media.points)),previous);
    await page.locator('#media-redo').click();
    assert.deepEqual(await page.evaluate(()=>lessonState.media.points.map(p=>p.millisecondOffset)),[2000,9000,11000]);
    assert.equal(await page.locator('#media-dirty').textContent(),'Unsaved changes');
    if(process.env.GTS_PASTE_SCREENSHOT){await page.locator('[data-launch-panel="media-popup"]').click();await page.locator('#media-paste-sync').screenshot({path:process.env.GTS_PASTE_SCREENSHOT});await page.keyboard.press('Escape');}
    await page.locator('#media-finish-editing').click();
    // Automatic completion must retain Wait mode and leave the recording silent.
    await page.evaluate(()=>{const input=document.querySelector('input[name="practice-mode"][value="wait"]');input.checked=true;input.dispatchEvent(new Event('change'));});
    await offer(payload);await page.getByRole('button',{name:'Import lesson',exact:true}).click();
    await page.locator('#lesson-import-notice').filter({hasText:'Lesson ready.'}).waitFor({timeout:35000});
    assert.equal(await page.evaluate(()=>lessonState.mode),'wait');
    assert.equal(await page.evaluate(()=>lessonState.media.editing),false);
    assert.equal(await page.evaluate(()=>lessonState.isPlaying),false);
    assert.equal(await page.locator('#media-audio').evaluate(el=>el.muted && el.paused),true);
    // Partial offers update only selected components, without reloading the native score.
    const partial={...payload,version:2,score:null,recording:null,keepRecording:true,syncPoints:[[0,2],[3,9],[4,11]]};
    await page.evaluate(()=>{window.retainedScore=lessonState.currentScoreFile;window.retainedTimeline=lessonState.playbackTimeline;});
    const beforePartial=mediaRequests;
    await offer(partial);await page.getByRole('button',{name:'Import lesson',exact:true}).click();
    await page.locator('#lesson-import-notice').filter({hasText:'Lesson ready.'}).waitFor();
    assert.equal(mediaRequests,beforePartial,'timing-only does not reload media');
    assert.equal(await page.evaluate(()=>lessonState.currentScoreFile===retainedScore && lessonState.playbackTimeline===retainedTimeline),true);
    assert.deepEqual(await page.evaluate(()=>lessonState.media.points.map(p=>p.millisecondOffset)),[2000,9000,11000]);
    for(const syncPoints of [[[0,1],[4,13]],[[0,5],[4,4]],[[0,1],[4,11,0,1]]]) {
      const requestsBefore=mediaRequests;
      await offer({...partial,syncPoints});await page.getByRole('button',{name:'Import lesson',exact:true}).click();
      await page.locator('#lesson-import-notice').filter({hasText:'Imported timing was not applied'}).waitFor();
      assert.deepEqual(await page.evaluate(()=>lessonState.media.points.map(p=>p.millisecondOffset)),[2000,9000,11000],'invalid timing preserves alignment');
      assert.equal(mediaRequests,requestsBefore,'timing-only fallback does not reload recording');
      assert.equal(await page.evaluate(()=>lessonState.currentScoreFile===retainedScore && lessonState.media.editing && !lessonState.isPlaying),true);
      assert.deepEqual(timingRows(JSON.parse(await page.locator('#media-sync-json').inputValue())),timingRows(syncPoints));
      assert.equal(await page.locator('#lesson-import-dialog').isVisible(),false);
    }
    await offer({...partial,recording:{url:'https://recording.test/replacement.wav',label:'Replacement'},syncPoints:null});
    await page.getByRole('button',{name:'Import lesson',exact:true}).click();
    await page.locator('#lesson-import-notice').filter({hasText:'Add alignment'}).waitFor();
    assert.equal(await page.evaluate(()=>lessonState.currentScoreFile===retainedScore),true);
    assert.equal(await page.evaluate(()=>lessonState.media.editing),true);
    assert.equal(await page.locator('#media-audio').getAttribute('src'),'https://recording.test/replacement.wav');
    assert.notDeepEqual(await page.evaluate(()=>lessonState.media.points.map(p=>p.millisecondOffset)),[2000,9000,11000],'replacing a recording clears old alignment');
    await offer({...partial,score:payload.score,syncPoints:payload.syncPoints});
    await page.getByRole('button',{name:'Import lesson',exact:true}).click();
    await page.locator('#lesson-import-notice').filter({hasText:'Lesson ready.'}).waitFor({timeout:35000});
    assert.equal(await page.locator('#media-audio').getAttribute('src'),'https://recording.test/replacement.wav','explicit retention reattaches recording to new score');
    assert.equal(await page.evaluate(()=>lessonState.media.editing),false);
    // Choose local recording inside the trainer review: no media bytes in the offer.
    const localOffer={...payload,version:3,recording:{kind:'local-choice'},keepRecording:false};
    await page.evaluate(()=>{window.beforeLocal={score:lessonState.currentScoreFile,points:JSON.stringify(lessonState.media.points),src:document.querySelector('#media-audio').src};});
    const beforeLocalRequests=mediaRequests;
    await offer(localOffer);
    assert.equal(await page.getByRole('button',{name:'Import lesson',exact:true}).isDisabled(),true);
    assert.equal(await page.locator('#lesson-local-recording').isVisible(),true);
    const picker=page.waitForEvent('filechooser');await page.locator('#lesson-choose-recording').click();
    await (await picker).setFiles({name:'local-take.wav',mimeType:'audio/wav',buffer:wav()});
    await page.locator('#lesson-recording-name').filter({hasText:'local-take.wav'}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Import lesson',exact:true}).isDisabled(),false);
    await page.locator('#lesson-recording-file').setInputFiles([]);
    assert.match(await page.locator('#lesson-recording-name').innerText(),/local-take.wav/,'canceling replacement picker retains selection');
    await page.locator('#lesson-recording-file').setInputFiles({name:'notes.txt',mimeType:'text/plain',buffer:Buffer.from('not media')});
    await page.locator('#lesson-import-dialog [role=status]').filter({hasText:'Choose an audio or video file'}).waitFor();
    assert.equal(await page.locator('#lesson-recording-name').innerText(),'No recording selected.');
    assert.equal(await page.getByRole('button',{name:'Import lesson',exact:true}).isDisabled(),true,'an invalid replacement cannot reuse the previously valid file');
    assert.equal(await page.evaluate(()=>lessonState.currentScoreFile===beforeLocal.score && JSON.stringify(lessonState.media.points)===beforeLocal.points && document.querySelector('#media-audio').src===beforeLocal.src),true,'selection alone leaves current lesson unchanged');
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal(await page.evaluate(()=>lessonState.currentScoreFile===beforeLocal.score && document.querySelector('#media-audio').src===beforeLocal.src),true,'cancel review preserves current lesson');
    await offer(localOffer);assert.equal(await page.getByRole('button',{name:'Import lesson',exact:true}).isDisabled(),true,'canceled local file is not reused');
    await page.locator('#lesson-recording-file').setInputFiles({name:'local-take.wav',mimeType:'audio/wav',buffer:wav()});
    if(process.env.GTS_LOCAL_IMPORT_SCREENSHOT)await page.screenshot({path:process.env.GTS_LOCAL_IMPORT_SCREENSHOT});
    await page.getByRole('button',{name:'Import lesson',exact:true}).click();
    await page.locator('#lesson-import-notice').filter({hasText:'Lesson ready.'}).waitFor({timeout:35000});
    assert.equal(mediaRequests,beforeLocalRequests,'local recording does not contact a provider');
    assert.match(await page.locator('#media-audio').getAttribute('src'),/^blob:/);
    assert.equal(await page.locator('#media-recording-label').innerText(),'local-take.wav');
    assert.deepEqual(await page.evaluate(()=>lessonState.media.points.map(p=>p.millisecondOffset)),[1000,8000,11000]);
    assert.equal(await page.evaluate(()=>lessonState.isPlaying),false);
    assert.equal(await page.locator('#media-audio').evaluate(el=>el.paused && el.muted),true,'local import retains silent Wait');
    assert.equal(await page.evaluate(async()=>{const {LibraryStore}=await import('./js/library-store.js');const store=new LibraryStore();return (await store.list()).scores.length+(await store.listProfiles()).length;}),0,'local import never saves automatically');
    await page.evaluate(()=>{const input=document.querySelector('input[name="practice-mode"][value="realtime"]');input.checked=true;input.dispatchEvent(new Event('change'));});
    await page.locator('#play-pause-button').click();await page.waitForFunction(()=>!document.querySelector('#media-audio').paused,{timeout:15000});
    const localStart=await page.locator('#media-audio').evaluate(el=>el.currentTime);assert(localStart>=0.95 && localStart<3,'local recording uses imported nonzero start');
    await page.locator('#play-pause-button').click();
    // Recording-only requests reuse the ready score; no timing leaves manual alignment.
    await page.evaluate(()=>{window.localScore=lessonState.currentScoreFile;});
    await offer({...localOffer,score:null,syncPoints:null});
    await page.locator('#lesson-recording-file').setInputFiles({name:'second-take.wav',mimeType:'audio/wav',buffer:wav()});
    await page.getByRole('button',{name:'Import lesson',exact:true}).click();
    await page.locator('#lesson-import-notice').filter({hasText:'Add alignment'}).waitFor();
    assert.equal(await page.evaluate(()=>lessonState.currentScoreFile===localScore && lessonState.media.editing),true);
    await offer({...localOffer,score:null,syncPoints:[[0,1],[4,13]]});
    await page.locator('#lesson-recording-file').setInputFiles({name:'short-take.wav',mimeType:'audio/wav',buffer:wav()});
    await page.getByRole('button',{name:'Import lesson',exact:true}).click();
    await page.locator('#lesson-import-notice').filter({hasText:'Imported timing was not applied'}).waitFor();
    assert.equal(await page.locator('#lesson-import-dialog').isVisible(),false);
    assert.equal(await page.evaluate(()=>lessonState.currentScoreFile===localScore && lessonState.media.editing && !lessonState.isPlaying),true);
    assert.equal(await page.locator('#media-recording-label').innerText(),'short-take.wav');
    assert.match(await page.locator('#media-audio').getAttribute('src'),/^blob:/);
    assert.equal(await page.locator('#media-audio').evaluate(el=>el.paused),true);
    assert.deepEqual(timingRows(JSON.parse(await page.locator('#media-sync-json').inputValue())),timingRows([[0,1],[4,13]]));
    // New score selection invalidates a pending local-file review.
    await offer(localOffer);await page.locator('#lesson-recording-file').setInputFiles({name:'obsolete.wav',mimeType:'audio/wav',buffer:wav()});
    await page.locator('#score-file-input').setInputFiles(scorePath);
    await page.waitForFunction(()=>lessonState.currentScoreFile?.fileName==='first-notes.gp' && lessonState.playerReady);
    assert.equal(await page.locator('#lesson-import-dialog').isVisible(),false);
    // A later file selection cancels a pending media load; its anchors cannot leak.
    let started,release;
    const requested=new Promise(resolve=>{started=resolve;});
    const replacement=new Promise(resolve=>{release=resolve;});
    await context.route('https://recording.test/slow.wav',async route=>{
      started();await replacement;
      await route.fulfill({contentType:'audio/wav',body:wav()}).catch(()=>{});
    });
    await offer({...payload,recording:{url:'https://recording.test/slow.wav',label:'Slow fixture'}});
    await page.getByRole('button',{name:'Import lesson',exact:true}).click();await requested;
    try {
      await page.locator('#score-file-input').setInputFiles(scorePath);
      await page.waitForFunction(()=>lessonState.currentScoreFile?.fileName==='first-notes.gp' && lessonState.playerReady);
    } finally {release();}
    await page.locator('#lesson-import-dialog [role=status]').filter({hasText:'did not finish'}).waitFor();
    assert.equal(await page.evaluate(()=>lessonState.media.preview),false,'obsolete recording cannot attach to replacement score');
    assert.deepEqual(errors,[]);
    console.log('Lesson import browser checks passed: valid native score/media/timing import, Realtime/Wait completion, nonzero timing, review gates, no autoplay/save, structural/hidden/nonmonotonic/duration timing recovery, original rejected timing retained, timing-only alignment preservation, local-file recovery, manual paste/Undo and stale-load cancellation. Authenticated provider/hardware acceptance remains separate.');
  } finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
