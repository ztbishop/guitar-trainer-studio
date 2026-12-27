// Isolated Chrome, generated six-bar score and WAV. Replace only the acoustic
// search result so a specific missing measure and a short seam are reproducible.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const at=require('../assets/vendor/alphatab/alphaTab.js');

function exercise(){
  const settings=new at.Settings(),parser=new at.importer.AlphaTexImporter();
  parser.initFromString(String.raw`\tempo 120 . 0.6.1 | 2.6.1 | 3.6.1 | 5.6.1 | 7.6.1 | 8.6.1`,settings);
  const score=Buffer.from(new at.exporter.Gp7Exporter().export(parser.readScore(),settings));
  const rate=8000,wav=Buffer.alloc(44+rate*2*32);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
  return {score, wav};
}

async function timingFiles(page){
  const media=id=>page.locator('#media-'+id),click=id=>media(id).click();
  const points=()=>page.evaluate(()=>s.media.points.map(p=>p.millisecondOffset));
  const original=await points(),src=await media('audio').getAttribute('src');
  const status=media('paste-status');
  const drop=(files,target='timeline')=>media(target).evaluate((node,files)=>{
    const dataTransfer=new DataTransfer();
    for(const [name,text] of files)dataTransfer.items.add(new File([text],name));
    for(const type of ['dragover','drop']){
      const event=new DragEvent(type,{dataTransfer,bubbles:true,cancelable:true});
      node.dispatchEvent(event);
      if(!event.defaultPrevented)throw Error('Unhandled timing '+type);
    }
  },files);
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),click('open-timing')]);
  await picker.setFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from('[[0,1],[3,8],[6,15]]')});
  await status.filter({hasText:'3 sync points'}).waitFor();
  assert.deepEqual(await points(),original,'review before replacing');
  await click('apply-pasted-sync');await click('options-back');
  assert.deepEqual(await points(),[1000,8000,15000]);
  await drop([['replacement.mp4','unused']]);
  await media('replace').locator('[value="cancel"]').click();
  assert.equal(await media('audio').getAttribute('src'),src);
  assert.deepEqual(await points(),[1000,8000,15000]);
  await layout(page,true);
  for(const width of [1152,1200,1279,1280,1351,1366,1441]){
    await page.setViewportSize({width,height:720});
    const row=await media('editor-toolbar').evaluate(toolbar=>{
      const button=toolbar.querySelector('#media-open-timing');
      const height=toolbar.offsetHeight,visible=Boolean(button.offsetWidth);
      button.hidden=true;
      const baseline=toolbar.offsetHeight;
      button.hidden=false;
      return {height,baseline,visible};
    });
    assert.equal(row.visible,width>=1280);
    assert.equal(row.height,row.baseline,'No additional session row at '+width);
  }
  for(const [files,error] of [
    [[['wrong.txt','e|---3---|']],/Soundslice JSON/],
    [[['bad.json','[[0,1],[5,12]]']],/does not match/],
    [[['big.txt','x'.repeat(1000001)]],/1 MB/],
    [[['a.txt',''],['b.json','']],/one .json/],
    [[['long.json','[[0,1],[6,50]]']],/beyond the recording/]
  ]){
    await drop(files);
    await status.filter({hasText:error}).waitFor();
    assert.deepEqual(await points(),[1000,8000,15000]);
    if(files[0][0]==='long.json')assert(await media('fit-sync').isVisible());
    await click('options-back');
  }
  // Simulate a slow local read. The user's newer paste must win.
  await media('timing-file').evaluate(picker=>{
    const file=new File(['[[0,3],[6,16]]'],'slow.json');
    file.text=()=>new Promise(resolve=>{window.finishRead=()=>resolve('[[0,3],[6,16]]');});
    const transfer=new DataTransfer();
    transfer.items.add(file);picker.files=transfer.files;
    picker.dispatchEvent(new Event('change'));
  });
  await page.setViewportSize({width:390,height:800});
  assert(await media('open-timing').isHidden());
  await click('load-options');
  assert(await media('choose-timing').isVisible());
  await media('sync-json').fill('[[0,0],[6,22]]');
  await page.evaluate(()=>window.finishRead());
  assert.equal(await media('sync-json').inputValue(),'[[0,0],[6,22]]');
  await drop([['song.TXT','0 2\n3 7.5\n6 16']],'sync-json');
  await status.filter({hasText:'song.TXT'}).waitFor();
  assert(await media('fit-sync').isHidden());
  assert.equal(await page.locator('#score-drop-notice').textContent(),'');
  assert.deepEqual(await points(),[1000,8000,15000]);
  await click('apply-pasted-sync');await click('options-back');
  assert.deepEqual(await points(),[2000,7500,16000]);
  await page.setViewportSize({width:1366,height:650});
  await click('undo');assert.deepEqual(await points(),[1000,8000,15000]);
  await click('undo');assert.deepEqual(await points(),original);
  assert.equal(await media('audio').getAttribute('src'),src);
  assert(await page.evaluate(()=>!s.isPlaying && s.media.editing));
}

async function layout(page,points){
  for(const [width,height] of [[1366,650],[1280,600],[1280,720],[1440,800],[1441,800],[1536,864],[1920,970]]){
    await page.setViewportSize({width,height});
    const bounds=await page.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const panel=document.querySelector('#media-editor .panel-content');
      const rect=id=>document.querySelector('#media-'+id).getBoundingClientRect();
      const row=(...ids)=>{
        const centers=ids.map(rect).map(r=>r.top+r.height/2);
        return Math.min(...centers)>0 && Math.max(...centers)-Math.min(...centers)<3;
      };
      const workflow=['search-range > summary','sync-mode','auto-sync','audio-suggestions > summary'];
      const edits=['playhead-time','apply-time','point-time','add-point','remove-point','move-summary','nudge-left','nudge-right','undo','redo'];
      return {scroll:panel.scrollTop,overflow:panel.scrollWidth-panel.clientWidth,
        waveform:rect('timeline').bottom,limit:Math.min(innerHeight,panel.getBoundingClientRect().bottom),
        distance:rect('timeline').top-rect(document.querySelector('#media-more-tools').open?'move-scope':'playhead-time').bottom,
        session:row('editor-guide','load-options','editor-reset-timing','save-profile','finish-editing') &&
          rect('editor-guide').right<=rect('load-options').left,
        ordered:workflow.every((id,i)=>!i || rect(workflow[i-1]).right<=rect(id).left),
        alignment:row(...workflow,'zoom-out','timeline-zoom','zoom-in','zoom-fit'),
        point:row(...edits) && rect('nudge-left').left-rect('move-summary').right<16 &&
          edits.every((id,i)=>!i || rect(edits[i-1]).right<=rect(id).left),
        hidden:rect('point-tools').height===0};
    });
    const label=width+' × '+height+': '+JSON.stringify(bounds);
    assert(bounds.scroll===0 && bounds.overflow<=1 && bounds.waveform>0 && bounds.waveform<=bounds.limit+1,label);
    assert(bounds.session && bounds.alignment && bounds.ordered,label);
    assert(points?bounds.point && bounds.distance>=0 && bounds.distance<26:bounds.hidden,label);
  }
  await page.setViewportSize({width:1366,height:650});
}

(async()=>{
  const {score,wav}=exercise(),server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page=await browser.newPage({viewport:{width:1366,height:650}}),errors=[];
    const url='http://127.0.0.1:'+server.address().port+'/';
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
    await page.route('**/js/audio-sync-worker.js',route=>route.fulfill({contentType:'text/javascript',body:`
      self.onmessage=({data})=>{
        if(data.featuresOnly){
          const features=new Float32Array(25*12*32);
          [4,6,0,0,7,9,11,0].forEach((pitch,i)=>{
            for(let frame=i*50;frame<(i+1)*50;frame++)features[12*frame+pitch]=1;
          });
          return self.postMessage({features});
        }
        if(!data.continuous || data.bars.length!==6)return self.postMessage({error:'Expected six bars in Continuous mode.'});
        // Full scan picks another take 22 seconds later. A 16-second
        // search window keeps the fifth measure of the initial take.
        const start=data.samples.length>20*11025?28:8;
        const matches=[[],[{start:2,end:4}],[{start:4.12,end:6}],[],[{start,end:start+2}],[]];
        self.postMessage({matches,choices:matches.map(row=>row.length?0:-1)});
      };`}));
    const media=id=>page.locator('#media-'+id),click=id=>media(id).click();
    const times=()=>page.evaluate(()=>s.media.timingPlan.visits.map(v=>[v.originalVisit,v.startMs,v.endMs]));
    const expected=t=>[[2,2000,t],[3,t,6000],[4,6000,8000],[5,8000,10000]];
    const continuous=()=>page.waitForFunction(()=>s.media.preview && s.playerReady && s.media.editing &&
      s.media.timingPlan?.visits.length===4 && !document.querySelector('#media-nudge-right').closest('[hidden]'));
    async function load(dropRecording=false){
      await page.goto(url);
      await page.evaluate(async()=>{window.s=(await import('./js/app-state.js')).AppState;});
      await page.locator('#score-file-input').setInputFiles({name:'exercise.gp',mimeType:'application/octet-stream',buffer:score});
      await page.waitForFunction(()=>s.playerReady && s.playbackTimeline?.measures.length===6 &&
        document.querySelector('#media-status').textContent.includes('Score ready'));
      await page.locator('#btn-media-sync').click();
      await media('popup').waitFor();
      await media('file').evaluate(el=>el.addEventListener('change',()=>el.dataset.selected=el.files[0]?.name));
      if(dropRecording){
        await media('source-card').evaluate((node,base64)=>{
          const dataTransfer=new DataTransfer();
          dataTransfer.items.add(new File([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],'exercise.wav'));
          node.dispatchEvent(new DragEvent('drop',{dataTransfer,bubbles:true,cancelable:true}));
        },wav.toString('base64'));
      }else await media('file').setInputFiles({name:'exercise.wav',mimeType:'audio/wav',buffer:wav});
      await page.waitForFunction(()=>s.media.preview && s.playerReady && !document.querySelector('#media-listen').disabled,null,{timeout:12000}).catch(async error=>{
        console.error('Loading recording',await page.evaluate(()=>({
          status:document.querySelector('#media-status').textContent,ready:s.playerReady,preview:s.media.preview,
          popup:document.querySelector('#media-popup').className,selection:document.querySelector('#media-file').dataset.selected,
          dialog:document.querySelector('dialog[open]')?.id,source:document.querySelector('#media-audio').src,
          dirty:document.querySelector('#media-dirty').textContent
        })),errors);
        throw error;
      });
      await media('popup').waitFor({state:'hidden'});
    }
    await load(true);
    await timingFiles(page);
    await load(true);
    const file={name:'exercise.timesync.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(Array.from({length:8},(_,i)=>[i,2*i])))};
    await page.locator('#score-file-input').setInputFiles(file);
    await media('match-timing').waitFor();
    assert(await media('apply-pasted-sync').isHidden());
    await click('options-back');
    await media('timing-file').setInputFiles(file);
    await media('paste-status').filter({hasText:'score plays 6'}).waitFor();
    await click('match-timing');
    await media('draft-review-status').filter({hasText:'4.00 to 8.00'}).waitFor();
    assert.equal(await page.evaluate(()=>Boolean(s.media.timingPlan)),false);
    await click('draft-use');
    await page.waitForFunction(()=>s.playerReady && s.media.timingPlan?.visits.length===6);
    assert.deepEqual(await page.evaluate(()=>s.media.timingPlan.intervals.map(i=>[i.startMs,i.endMs])),[[4000,8000]]);
    await load();
    assert.equal(await media('editor-view').innerText(),'Sync points');
    assert.equal(await media('sync-mode').locator('option:checked').innerText(),'Lesson');
    assert.match(await media('nudge-label').innerText(),/^Nudge point/);
    assert.equal(await media('more-tools').locator('summary').innerText(),'Move/Stretch');
    await layout(page,true);
    await click('move-summary');
    await media('move-scope').selectOption('stretch');
    assert.equal(await media('nudge-label').innerText(),'Stretch section');
    await layout(page,true);
    await media('move-scope').selectOption('point');
    await click('move-summary');
    const positions=()=>page.locator('#media-alignment-tools > details > summary, #media-sync-mode, #media-auto-sync')
      .evaluateAll(nodes=>nodes.map(node=>Math.round(node.getBoundingClientRect().left)));
    const closed=await positions();
    for(const id of ['search-range','audio-suggestions']){
      const toggle=media(id).locator(':scope > summary');
      await toggle.click();
      assert.deepEqual(await positions(),closed,'Opening '+id+' keeps the workflow controls in place');
      await toggle.click();
    }
    const range=media('search-range');
    assert.equal(await range.locator('summary').innerText(),'Sync Range · Full recording');
    await range.locator('summary').click();
    await range.getByRole('radio',{name:'Part of recording'}).check();
    assert.equal(await range.locator('summary').innerText(),'Sync Range · 0:00–0:32');
    assert(await media('zoom-range').isHidden(),'The initial times still span the entire recording');
    await click('search-back');
    assert.equal(await range.locator('summary').innerText(),'Sync Range · 0:00–0:32');
    await range.locator('summary').click();
    await media('search-start').focus();
    await media('search-end').focus();
    assert.equal(await media('search-start').inputValue(),'0:00');
    await media('search-end').fill('0:00');
    assert.equal(await range.locator('summary').innerText(),'Sync Range · Check times');
    await media('search-end').fill('0:16');
    await layout(page,false);
    await click('search-back');
    assert(await media('point-tools').isVisible());
    assert.match(await range.locator('summary').innerText(),/0:00–0:16/);
    await range.locator('summary').click();
    await media('search-end').fill('0:32');
    assert.equal(await range.locator('summary').innerText(),'Sync Range · 0:00–0:32');
    await range.getByRole('radio',{name:'Full recording'}).check();
    assert.equal(await range.locator('summary').innerText(),'Sync Range · Full recording');
    await click('search-back');
    await click('load-options');await page.locator('#media-view-options > summary').click();
    await media('wide-timeline').check();await click('options-back');
    assert.equal(await media('sync-mode').inputValue(),'lesson');
    await media('sync-mode').selectOption('continuous');
    await click('auto-sync');
    await media('jump-review').waitFor();
    await click('keep-gaps');
    assert(await media('jump-review').isHidden());
    await media('sync-mode').selectOption('continuous');
    await media('jump-review').waitFor(); // reuses existing matches immediately
    await click('fill-jump');await continuous();
    assert.deepEqual(await times(),[[2,2000,4120],[3,4120,6000],[4,6000,28000],[5,28000,30000]],'Fill anyway joins the entire span');
    await click('finish-editing');
    await load();
    await media('sync-mode').selectOption('continuous');
    await click('auto-sync');
    await media('jump-review').waitFor();
    await click('choose-range');assert(await range.evaluate(el=>el.open));
    assert(await range.getByRole('radio',{name:'Part of recording'}).isChecked());
    assert.equal(await range.locator('summary').innerText(),'Sync Range · 0:00–0:32');
    assert.equal(await media('search-start').inputValue(),'0:00');
    await click('keep-gaps');
    await page.waitForFunction(()=>s.media.timingPlan?.visits.length===3 && s.playerReady);
    assert.deepEqual(await times(),[[2,2000,4000],[3,4120,6000],[5,28000,30000]],'Different takes stay separate');
    await media('sync-mode').selectOption('continuous');
    if(!await range.evaluate(el=>el.open))await range.locator('summary').click();
    await media('seek').evaluate(el=>{el.value=16;el.dispatchEvent(new Event('input'));});
    await page.waitForFunction(()=>Math.abs(document.querySelector('#media-audio').currentTime-16)<.02);
    await range.getByRole('button',{name:'Mark end'}).click();
    assert.equal(await media('search-end').inputValue(),'0:16');
    assert.equal(await range.locator('summary').innerText(),'Sync Range · 0:00–0:16');
    if(await range.evaluate(el=>el.open))await range.locator('summary').click();
    const zoom=async()=>parseInt(await media('timeline-zoom').textContent(),10);
    await click('zoom-range');const rangeZoom=await zoom();assert(rangeZoom>100);
    await click('auto-sync');await continuous();
    assert.deepEqual(await times(),expected(4120),'Both gaps close and unmatched outer measures stay unscored');
    await layout(page,true);
    // A selection with milliseconds should still leave room for the zoom tools
    // once the extra Continuous review actions appear.
    await range.locator('summary').click();
    await media('search-start').fill('0:01.234');
    await media('search-end').fill('0:16.567');
    await click('search-back');
    await layout(page,true);
    await click('zoom-fit');assert.equal(await zoom(),100);
    assert.equal(await page.locator('#media-timeline .media-filled-gap').count(),2);
    const originalTime=await media('point-time').inputValue();
    await click('review-gaps');
    assert.equal(await media('explanation-select').locator('option').count(),2);
    assert(await media('point-tools').isHidden());
    await click('next-gap');assert(await media('next-gap').isDisabled());assert(await zoom()>rangeZoom);
    await click('previous-gap');assert(await media('previous-gap').isDisabled());
    await click('review-gaps');assert(await media('point-tools').isVisible());
    assert.equal(await media('point-time').inputValue(),originalTime);
    await click('zoom-music');assert(await zoom()>rangeZoom);
    await page.locator('#media-timeline [data-point="1"] rect').click();
    assert.match(await media('nudge-label').innerText(),/Nudge point · 4\.120 s/);
    await click('nudge-right');assert.deepEqual(await times(),expected(4170));
    assert.match(await media('nudge-label').innerText(),/Nudge point · 4\.170 s/);
    await click('undo');assert.deepEqual(await times(),expected(4120));
    await click('redo');assert.deepEqual(await times(),expected(4170));
    await click('continuous-points');
    await page.waitForFunction(()=>s.media.timingPlan?.visits.length===3 && s.playerReady);
    assert.deepEqual(await times(),[[2,2000,4000],[3,4120,6000],[5,8000,10000]]);
    assert.equal(await media('editor-view').innerText(),'Timed measures');
    await layout(page,false);
    await click('edit-timed-measures');
    assert(await media('open-timing').isHidden());
    assert(await media('choose-timing').isDisabled());
    assert(await media('editor-reset-timing').isVisible());
    await click('draft-use');
    await page.waitForFunction(()=>s.media.preview && s.media.editing && s.playerReady && s.media.timingPlan?.visits.length===3);
    await click('continuous-points');await continuous();
    assert.deepEqual(await times(),expected(4170),'Reviewing the original preserves the edited copy');
    await click('save-profile');
    await page.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('profile saved'));
    assert.equal(await media('dirty').textContent(),'Saved profile','Unchanged review does not dirty the original');
    await click('finish-editing');
    assert.deepEqual(await page.evaluate(async()=>{
      const {practiceEvents}=await import('/js/media-practice.js');
      return practiceEvents(s).map(e=>e.playbackMeasureIndex+1);
    }),[2,3,4,5]);
    await load();await continuous();
    assert.deepEqual(await times(),expected(4170),'Saved timing reopens with the same limits and point edits');
    await click('load-options');await media('profiles').locator('summary').first().click();
    await media('profile-select').selectOption('');await click('options-back');
    assert(await media('continuous-points').isVisible(),'New profile retains comparison with the original');
    await click('continuous-points');
    await page.waitForFunction(()=>s.media.timingPlan?.visits.length===3 && s.playerReady);
    assert.deepEqual(await times(),[[2,2000,4000],[3,4120,6000],[5,8000,10000]]);
    await click('edit-timed-measures');
    const mark=media('draft-break');
    await mark.locator('summary').click();
    await mark.locator('select').selectOption('0');
    await mark.getByLabel('Break start (s)').fill('3.9');
    await mark.getByLabel('Break end (s)').fill('4.25');
    await click('draft-mark-break');await click('draft-use');
    await page.waitForFunction(()=>s.media.preview && s.playerReady && s.media.timingPlan?.visits.length===3);
    assert.deepEqual(await times(),[[2,2000,3900],[3,4250,6000],[5,8000,10000]]);
    assert.equal(await page.evaluate(()=>s.media.timingPlan.intervals[0].label),'Unscored break');
    assert.deepEqual(errors,[]);
    console.log('PASS timing files, laptop layout, fit views, long jump, bounded Continuous, retained edits, grading, profile reload and manual break');
  }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
