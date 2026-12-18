const assert = require('node:assert/strict');
const {chromium} = require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer} = require('../local-web-server.cjs');
const alphaTab = require('../assets/vendor/alphatab/alphaTab.js');

async function checkLargeRecording(page,score,wav) {
  await page.reload();
  await page.locator('#score-file-input').setInputFiles({name:'excerpt.gp',mimeType:'application/octet-stream',buffer:score});
  await page.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('Score ready'));
  await page.evaluate(base64=>{
    // Valid RIFF metadata padding increases the file size without extending the audio.
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    const block=new Blob([new Uint8Array(1024*1024)]),blocks=Array(340).fill(block);
    const padding=new Uint8Array(8);padding.set([74,85,78,75]);
    new DataView(padding.buffer).setUint32(4,block.size*blocks.length,true);
    new DataView(bytes.buffer).setUint32(4,bytes.length+block.size*blocks.length,true);
    const transfer=new DataTransfer();
    transfer.items.add(new File([bytes,padding,...blocks],'large-lesson.wav',{type:'audio/wav'}));
    const original=Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer=function(){
      if(this.size>256*1024*1024)throw Error('Attempted to read the entire large file');
      return original.call(this);
    };
    const picker=document.querySelector('#media-file');
    picker.files=transfer.files;picker.dispatchEvent(new Event('change'));
  },wav.toString('base64'));
  await page.waitForFunction(()=>!document.querySelector('#media-listen').disabled);
  await page.locator('#media-show-editor').evaluate(el=>{el.checked=true;el.dispatchEvent(new Event('change'));});
  await page.locator('#media-auto-sync').click();
  await page.waitForFunction(()=>document.querySelector('#media-draft-json').value);
  const full=JSON.parse(await page.locator('#media-draft-json').inputValue()).candidatePlan.musicalVisits;
  assert(full.length>=2 && full[0].startSeconds<2 && full.at(-1).endSeconds>14);
  await page.locator('#media-timeline .media-wave').waitFor();
  const range=page.locator('#media-search-range');
  await range.locator('summary').click();
  await range.getByRole('radio',{name:'Part of recording'}).check();
  for(const [edge,time] of [['start',11.51],['end',16.55]]){
    await page.locator('#media-seek').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'));},time);
    await page.waitForFunction(t=>Math.abs(document.querySelector('#media-audio').currentTime-t)<0.02,time);
    const mark=range.getByRole('button',{name:'Mark '+edge});
    assert.match(await mark.getAttribute('title'),/current recording position/);
    await mark.click();
    assert.match(await page.locator('#media-search-hint').innerText(),/set to/);
  }
  await page.locator('#media-auto-sync').click();
  await page.waitForFunction(()=>JSON.parse(document.querySelector('#media-draft-json').value).candidatePlan.musicalVisits[0].startSeconds>=11.51);
  const visits=JSON.parse(await page.locator('#media-draft-json').inputValue()).candidatePlan.musicalVisits;
  assert(visits.length>=2 && visits.every(v=>v.startSeconds>=11.51 && v.endSeconds<=16.55));
  assert(Math.abs(visits[0].startSeconds-12)<0.2 && Math.abs(visits.at(-1).endSeconds-16)<0.2);
  const error=await page.evaluate(async length=>{
    const file=document.querySelector('#media-file').files[0];
    const pcm=new Int16Array(await file.slice(44,length).arrayBuffer());
    const {readLargeRecordingRange}=await import('/js/large-recording-range.js');
    const {samples,frameOffset}=await readLargeRecordingRange(file,{start:1.017,end:16.18},new AbortController().signal);
    let total=0;
    for(let i=0;i<samples.length;i++){
      const at=i+frameOffset*441;
      const expected=at<Math.ceil(1.017*11025)?0:pcm[at]/32768;
      total+=(samples[i]-expected)**2;
    }
    return Math.sqrt(total/samples.length);
  },wav.length);
  assert(error<0.003,'bounded decoding preserves the waveform across consecutive render blocks: '+error);
  // Add 46 minutes before the lesson and search only the final take.
  const delay=46*60;
  await page.evaluate(({base64,delay})=>{
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),header=bytes.slice(0,44);
    const pcm=bytes.subarray(44),silence=new Blob([new Uint8Array(60*11025*2)]);
    const length=pcm.length+delay*11025*2,view=new DataView(header.buffer);
    view.setUint32(4,length+36,true);view.setUint32(40,length,true);
    const transfer=new DataTransfer();
    transfer.items.add(new File([header,...Array(delay/60).fill(silence),pcm],'long-lesson.wav',{type:'audio/wav'}));
    const picker=document.querySelector('#media-file');
    picker.files=transfer.files;picker.dispatchEvent(new Event('change'));
  },{base64:wav.toString('base64'),delay});
  await page.locator('#media-replace [value="discard"]').click();
  await page.waitForFunction(()=>document.querySelector('#media-audio').duration>45*60 && !document.querySelector('#media-listen').disabled);
  await page.locator('#media-show-editor').evaluate(el=>{el.checked=true;el.dispatchEvent(new Event('change'));});
  if(!await range.evaluate(el=>el.open))await range.locator('summary').click();
  assert(await range.getByRole('radio',{name:'Full recording'}).isChecked());
  await range.getByRole('radio',{name:'Part of recording'}).check();
  const lateStart=delay+11.51;
  await page.locator('#media-seek').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'));},lateStart);
  await page.waitForFunction(t=>Math.abs(document.querySelector('#media-audio').currentTime-t)<0.02,lateStart);
  await range.getByRole('button',{name:'Mark start'}).click();
  await page.locator('#media-auto-sync').click();
  await page.waitForFunction(t=>{
    const json=document.querySelector('#media-draft-json').value;
    return json && JSON.parse(json).candidatePlan.musicalVisits[0]?.startSeconds>=t;
  },lateStart);
  const lateVisits=JSON.parse(await page.locator('#media-draft-json').inputValue()).candidatePlan.musicalVisits;
  assert(Math.abs(lateVisits[0].startSeconds-delay-12)<0.2);
}

async function run() {
  const {sampleRate,lessonSamples} = await import('./audio-sync-fixture.js');
  const pcm = lessonSamples(), wav = Buffer.alloc(44+2*pcm.length);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length-8,4); wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(sampleRate,24); wav.writeUInt32LE(2*sampleRate,28);
  wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34); wav.write('data',36);
  wav.writeUInt32LE(2*pcm.length,40);
  pcm.forEach((v,i) => wav.writeInt16LE(Math.round(v*32767),44+i*2));
  const settings = new alphaTab.Settings(), parser = new alphaTab.importer.AlphaTexImporter();
  parser.initFromString(String.raw`\tempo 120 . \ro 0.6.4 3.6.4 7.6.4 2.6.4 | \rc 2 10.6.4 5.6.4 8.6.4 12.6.4`,settings);
  const gp = Buffer.from(new alphaTab.exporter.Gp7Exporter().export(parser.readScore(),settings));
  const server = createAppServer();
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    const errors = []; page.on('pageerror',e => errors.push(e.message));
    let comparisonEnabled=false,comparisonRequests=0;
    const actualComparison=process.env.GTS_TEST_COMPARISON_ORIGIN;
    if(actualComparison){
      await page.route('**/js/passage-comparison.js',async route=>{
        const response=await route.fetch();
        await route.fulfill({response,body:(await response.text()).replace('http://127.0.0.1:8766',actualComparison)});
      });
    }
    await page.route((actualComparison||'http://127.0.0.1:8766')+'/passage/**',async route=>{
      if(!comparisonEnabled)return route.abort();
      if(route.request().method()==='POST')comparisonRequests++;
      if(actualComparison)return route.continue();
      if(route.request().method()==='GET')return route.fulfill({json:{trackswitch:true}});
      const buffer=route.request().postDataBuffer(),length=buffer.readUInt32LE(0);
      const header=JSON.parse(buffer.subarray(4,4+length));
      assert(buffer.length>length+4 && header.notes.length>0);
      await route.fulfill({json:{points:header.edges.map(e=>header.start+e/header.edges.at(-1)*(header.end-header.start))}});
    });
    await page.addInitScript(()=>{
      window.pointWorkerCalls=[];
      window.Worker=class extends Worker {
        postMessage(data,...rest){
          if(data?.standard || data?.featuresOnly || data?.bars)window.pointWorkerCalls.push(data.standard?'pins':data.featuresOnly?'features':'search');
          return super.postMessage(data,...rest);
        }
      };
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.locator('#score-file-input').setInputFiles({name:'lesson.gp',mimeType:'application/octet-stream',buffer:gp});
    await page.waitForFunction(async () => {
      window.s = (await import('./js/app-state.js')).AppState;
      return s.playerReady && s.expectedEvents.length;
    });
    await page.waitForFunction(() => document.querySelector('#media-status').textContent.includes('Score ready'));
    await page.waitForTimeout(700); // Let the native selected-track regeneration settle.
    await page.locator('#media-file').setInputFiles({name:'lesson.wav',mimeType:'audio/wav',buffer:wav});
    await page.waitForFunction(() => s.media.preview && s.playerReady);
    await page.locator('#media-show-editor').evaluate(box => {box.checked=true;box.dispatchEvent(new Event('change'));});
    const panel = page.locator('#media-audio-suggestions');
    const toggle = panel.locator(':scope > summary');
    await page.locator('#media-point-time').fill('0.100');
    await page.locator('#media-add-point').click();
    await toggle.click();
    await panel.evaluate(node => {
      const actions = node.querySelectorAll('button');
      actions[0].click(); actions[1].click();
    });
    assert.match(await panel.innerText(),/canceled/);
    await panel.getByRole('button',{name:'Analyze for review'}).click();
    const selects = panel.locator('label').filter({hasText:/^Measure \d/}).locator('select');
    async function selectTakeNear(row,seconds) {
      const value = await selects.nth(row).locator('option').evaluateAll((options,target) => {
        const found = options.find(o => {
          const parts = o.textContent.match(/· (\d+):(\d+\.\d+)–/);
          return parts && Math.abs(60*Number(parts[1])+Number(parts[2])-target)<0.15;
        });
        return found?.value;
      },seconds);
      assert(value !== undefined,`Missing take near ${seconds}s`);
      await selects.nth(row).selectOption(value);
    }
    await selects.nth(3).waitFor();
    assert.notEqual(await selects.nth(0).inputValue(),'-1');
    assert.match(await selects.nth(0).locator('option:checked').innerText(),/^Match 1/);
    assert.match(await panel.innerText(),/one pass through a measure/);
    await selects.nth(0).selectOption('-1');
    await panel.locator('summary').filter({hasText:'Time a missing measure'}).click();
    const missing=panel.getByRole('group',{name:'Time a missing measure'});
    await missing.getByLabel('Missing measure and pass').selectOption('1');
    await missing.getByLabel('Start (s)').fill('0.81');
    await missing.getByLabel('End (s)').fill('2.65');
    await missing.getByRole('button',{name:'Add timed measure'}).click();
    assert.match(await selects.nth(0).locator('option:checked').innerText(),/Manually timed/);
    // Inspecting the search options without changing the times preserves
    // the takes currently under review, including manual assignments.
    const options=page.locator('#media-search-range');
    await options.locator('summary').click();
    await options.getByRole('radio',{name:'Part of recording'}).check();
    await options.getByRole('radio',{name:'Full recording'}).check();
    await options.locator('summary').click();
    assert.match(await selects.nth(0).locator('option:checked').innerText(),/Manually timed/);
    await selectTakeNear(0,0.8);
    await panel.getByRole('button',{name:'Follow this performance'}).nth(0).click();
    assert.equal(await selects.nth(1).inputValue(),'0',await panel.innerText());
    assert.match(await panel.locator('.media-match-list [role=status]').innerText(),/Updated|No changes/);
    await selectTakeNear(2,12);
    await panel.getByRole('button',{name:'Follow this performance'}).nth(2).click();
    await panel.getByText('Preview match').nth(2).click();
    await page.waitForFunction(() => document.querySelector('#media-audio').currentTime > 11.7);
    await page.waitForFunction(()=>document.querySelector('#draft-score-cursor')?.dataset.originalVisit==='3' &&
      document.body.classList.contains('media-take-audition') && getComputedStyle(document.querySelector('.at-cursor-beat')).visibility==='hidden');
    await page.waitForFunction(()=>!document.body.classList.contains('media-take-audition'));
    assert(await page.locator('#media-audio').evaluate(el=>el.paused && Math.abs(el.currentTime-14)<0.3));
    const refineToggle=panel.locator('summary').filter({hasText:'Refine a continuous passage'});
    await refineToggle.click();
    const range = panel.getByRole('group',{name:'Refine a continuous passage'});
    await range.getByLabel('Start measure').selectOption('2');
    await range.getByLabel('End measure').selectOption('3');
    await range.getByText('Use playhead for start').click();
    assert(Number(await range.getByLabel('Start time (s)').inputValue()) > 11);
    await range.getByLabel('Start time (s)').fill('12.013');
    await range.getByLabel('End time (s)').fill('11');
    await range.getByText('Refine points between pins').click();
    await panel.getByText(/enter a start and a later end/).waitFor();
    await range.getByLabel('End time (s)').fill('16.006');
    await range.getByText('Refine points between pins').click();
    await panel.getByText(/both pins fixed/).waitFor();
    await panel.getByText('Open timed measures editor').click();
    const replacement=page.locator('#media-replace');
    await replacement.waitFor();
    assert.match(await replacement.innerText(),/selected matches will replace your current timing/);
    await replacement.locator('[value=cancel]').click();
    assert.equal(await page.locator('#media-point-time').inputValue(),'0.100');
    await panel.getByText('Open timed measures editor').click();
    await replacement.locator('[value=discard]').click();
    await page.locator('#media-draft-timing').waitFor();
    assert(await page.evaluate(() => s.media.editing && !s.media.preview));
    const plan = JSON.parse(await page.locator('#media-draft-json').inputValue()).candidatePlan;
    await page.waitForFunction(()=>document.querySelector('#media-seek').style.backgroundImage.includes('linear-gradient'));
    assert.deepEqual(plan.originalPlaybackOrder,[1,2,1,2]);
    assert(plan.intervals.some(i => i.startSeconds < 5 && i.endSeconds > 11));
    assert.equal(plan.musicalVisits[2].startSeconds,12.013);
    assert.equal(plan.musicalVisits[3].endSeconds,16.006);
    assert(Math.abs(plan.musicalVisits[3].startSeconds-14)<0.15);
    // Reconsider an instructor take after hearing the draft. Use the draft's
    // existing Undo history to restore the first selection.
    await toggle.click();
    await selectTakeNear(2,7);
    await panel.getByRole('button',{name:'Update timed measures'}).click();
    const draftJSON = page.locator('#media-draft-json');
    await page.waitForFunction(() => JSON.parse(document.querySelector('#media-draft-json').value).candidatePlan.musicalVisits[2].startSeconds < 8);
    await page.locator('#media-draft-undo').click();
    assert.deepEqual(JSON.parse(await draftJSON.inputValue()).candidatePlan,plan);
    await page.locator('#media-draft-use').click();
    await page.waitForFunction(() => s.media.preview && s.media.timingPlan?.visits.length === 4);
    await page.locator('#media-show-editor').evaluate(box=>{box.checked=true;box.dispatchEvent(new Event('change'));});
    const convert=page.locator('#media-continuous-points');
    await convert.click();
    await page.waitForFunction(()=>s.media.points?.length>=5 && !s.media.timingPlan);
    await page.locator('#btn-scores').click();
    await page.locator('#library-save').click();
    await page.waitForFunction(()=>document.querySelector('#library-status').textContent.includes('sync timing saved'));
    const library=await page.evaluate(async()=>new (await import('/js/library-store.js')).LibraryStore().backup());
    assert.equal(library.mediaProfiles.length,2);
    const timedId=library.mediaProfiles.find(p=>p.timingPlan).id;
    assert.ok(library.mediaProfiles.find(p=>p.id===library.scores[0].recordingProfileId).points.length>=5);
    await page.keyboard.press('Escape');
    const readPoints=()=>page.evaluate(()=>s.media.points);
    const end=(await readPoints()).length-1;
    const pin=i=>page.locator(`#media-timeline [data-point="${i}"] rect`).click();
    await pin(end-1);
    await page.locator('#media-nudge-right').click();
    const before=await readPoints(), calls=await page.evaluate(()=>window.pointWorkerCalls.length);
    async function refinePoints(){
      const tools=page.locator('#media-more-tools');
      if(!await tools.evaluate(el=>el.open))await tools.locator('summary').click();
      await page.locator('#media-refine-points').click();
    }
    await refinePoints();
    await pin(end-2);await pin(end-1);
    assert.match(await page.locator('#media-refine-hint').innerText(),/at least one point/);
    await pin(end);
    await page.waitForFunction(()=>document.querySelector('#media-refine-hint').textContent.includes('Undo restores'));
    const after=await readPoints();
    assert.notEqual(before[end-1].millisecondOffset,after[end-1].millisecondOffset);
    assert.deepEqual(after,before.map((p,i)=>i===end-1?{...p,millisecondOffset:after[i].millisecondOffset}:p));
    assert.deepEqual(await page.evaluate(i=>window.pointWorkerCalls.slice(i),calls),['pins']);
    await page.locator('#media-undo').click();
    assert.deepEqual(await readPoints(),before);
    await page.locator('#media-redo').click();
    assert.deepEqual(await readPoints(),after);
    const compareBox=page.getByLabel('Compare with Trackswitch (experimental)');
    assert.equal(await compareBox.isVisible(),false);
    comparisonEnabled=true;
    await refinePoints();
    await compareBox.waitFor();assert.equal(await compareBox.isChecked(),false);
    await compareBox.check();await pin(end-2);await pin(end);
    const comparison=page.locator('#media-point-comparison');
    await comparison.waitFor({timeout:120000});
    const choice=comparison.getByLabel('Timing to keep for this point');
    assert.deepEqual(await readPoints(),after);
    assert.equal(await choice.inputValue(),'0');
    assert.match(await choice.innerText(),/Trackswitch/);
    await choice.selectOption('2');
    await comparison.getByText('Hear selected').click();
    await page.waitForFunction(()=>!document.querySelector('#media-audio').paused);
    assert.deepEqual(await readPoints(),after);
    await comparison.getByText('Apply chosen timing').click();
    assert.equal(comparisonRequests,1);
    const compared=await readPoints();
    assert.deepEqual(compared.filter((_,i)=>i!==end-1),after.filter((_,i)=>i!==end-1));
    if(compared[end-1].millisecondOffset!==after[end-1].millisecondOffset){
      await page.locator('#media-undo').click();assert.deepEqual(await readPoints(),after);
    }
    const edited=await readPoints();
    await convert.click();
    await page.waitForFunction(()=>s.media.timingPlan?.visits.length===4);
    await page.locator('#media-edit-timed-measures').click();
    await page.locator('#media-draft-use').waitFor();
    assert.deepEqual(JSON.parse(await draftJSON.inputValue()).candidatePlan,plan);
    await page.locator('#media-draft-use').click();
    await page.waitForFunction(()=>s.media.preview && s.media.timingPlan?.visits.length===4 && s.media.editing);
    await page.locator('#media-save-profile').click();
    await page.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('profile saved'));
    // Reset must also detach an alternate alignment. Neither it nor the
    // active timed measures may replace the profiles linked to the library.
    await convert.click();
    await page.waitForFunction(()=>s.media.points?.length>=5 && !s.media.timingPlan && !document.querySelector('#media-reset-timing').disabled);
    assert.deepEqual(await readPoints(),edited,'Reopening timed measures preserves the alternate point edits');
    const snapshot=()=>page.evaluate(async()=>new (await import('/js/library-store.js')).LibraryStore().backup());
    const prior=await snapshot();
    await page.locator('#media-load-options').click();
    await page.locator('#media-reset-timing').click();
    await page.locator('#media-reset-dialog [value=reset]').click();
    await page.waitForFunction(()=>s.media.points?.length===2 && s.media.editing && !s.isPlaying && !document.querySelector('#media-reset-timing').disabled);
    assert(await convert.isHidden());
    assert(await page.locator('#media-edit-timed-measures').isHidden());
    assert.equal(await page.locator('#media-profile-select').inputValue(),'');
    const retained=await snapshot();
    assert.deepEqual(retained.mediaProfiles,prior.mediaProfiles);
    assert.deepEqual(retained.scores,prior.scores);
    console.log('PASS reset clears both working alignments and keeps saved library links and profiles.');

    // Reload the recording to discard the in-memory audio analysis.
    const priorAudioUrl=await page.locator('#media-audio').getAttribute('src');
    await page.locator('#media-file').dispatchEvent('change');
    await page.waitForFunction(url=>s.media.preview && s.playerReady && document.querySelector('#media-audio').src!==url &&
      /Saved alignment restored|Recording selected/.test(document.querySelector('#media-status').textContent),priorAudioUrl);
    await page.locator('#media-profile-select').evaluate((select,id)=>{select.value=id;select.dispatchEvent(new Event('change'));},timedId);
    await page.waitForFunction(()=>document.querySelector('#media-status').textContent.includes('Saved alignment restored'));
    await convert.click();
    await page.waitForFunction(()=>s.media.points?.length>=5 && !s.media.timingPlan);
    const restoredCalls=await page.evaluate(()=>window.pointWorkerCalls.length);
    await refinePoints();
    await pin(end-2);await pin(end);
    await page.waitForFunction(()=>/Undo restores|already match/.test(document.querySelector('#media-refine-hint').textContent));
    assert.deepEqual(await page.evaluate(i=>window.pointWorkerCalls.slice(i),restoredCalls),['features','pins']);
    await convert.click();
    await page.waitForFunction(()=>s.media.timingPlan?.visits.length===4);
    await page.locator('#media-edit-timed-measures').click();
    await page.locator('#media-draft-use').waitFor();
    assert.deepEqual(JSON.parse(await draftJSON.inputValue()).candidatePlan.musicalVisits,plan.musicalVisits);
    await page.locator('#media-draft-use').click();
    await page.waitForFunction(()=>s.media.preview && s.media.editing && s.media.timingPlan?.visits.length===4);
    await page.locator('#media-finish-editing').click();
    await page.waitForFunction(()=>s.media.preview && !s.media.editing);
    const skipMusic=page.locator('#media-player-skip-explanation'), mainPlay=page.locator('#play-pause-button');
    const scrubTo=seconds=>page.locator('#media-seek').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'));},seconds);
    await scrubTo(0);
    await skipMusic.click(); // Audio-only, with both video and wide timeline hidden.
    await page.waitForFunction(t=>Math.abs(document.querySelector('#media-audio').currentTime-t)<0.025,plan.musicalVisits[0].startSeconds);
    assert(await page.locator('#media-audio').evaluate(el=>el.paused));
    await scrubTo(8);
    await skipMusic.click();
    await mainPlay.click();
    await page.waitForFunction(()=>document.querySelector('#media-audio').currentTime>12.3);
    await mainPlay.click();
    await page.waitForTimeout(150);
    const paused=await page.locator('#media-audio').evaluate(el=>el.currentTime);
    assert.ok(paused>12.2 && paused<14,'Pause must retain the second take');
    await mainPlay.click();
    await page.waitForFunction(t=>document.querySelector('#media-audio').currentTime>t+.2,paused);
    await mainPlay.click();
    // The same phrase occurs elsewhere in the video. Only the selected take
    // should reach draft review, with its original recording times.
    await page.locator('#media-show-editor').evaluate(box=>{box.checked=true;box.dispatchEvent(new Event('change'));});
    const search=page.locator('#media-search-range');
    await search.locator('summary').click();
    const full=search.getByRole('radio',{name:'Full recording'});
    const part=search.getByRole('radio',{name:'Part of recording'});
    const from=search.locator('#media-search-start'),to=search.locator('#media-search-end');
    assert(await full.isChecked());
    assert(await from.isHidden());
    await part.check();
    assert.equal(await from.inputValue(),'0:00');
    const originalEnd=await to.inputValue();
    await to.fill('1:01');
    await search.getByText(/The recording ends at/).waitFor();
    assert(await page.locator('#media-auto-sync').isDisabled());
    await to.fill('1:60');
    assert.equal(await to.getAttribute('aria-invalid'),'true');
    assert(await panel.getByText('Analyze for review',{exact:true}).isDisabled());
    await to.fill('16.55');await to.blur();
    assert.equal(await to.inputValue(),'0:16.55');
    assert.match(await search.locator('summary').innerText(),/0:00–0:16.55/);
    assert(await search.locator('#media-search-preview span').isVisible());
    await full.check();
    await part.check();
    assert.equal(await to.inputValue(),originalEnd);
    const seekForRange=async seconds=>{
      await page.locator('#media-seek').evaluate((slider,value)=>{
        slider.value=String(value);slider.dispatchEvent(new Event('input'));
      },seconds);
      await page.waitForFunction(value=>Math.abs(document.querySelector('#media-audio').currentTime-value)<0.02,seconds);
    };
    await seekForRange(11.51);
    await search.getByRole('button',{name:'Mark start'}).click();
    await search.getByText(/Start set to 0:11.51/).waitFor();
    await search.getByRole('button',{name:'Mark end'}).click();
    await search.getByText(/End must be later than Start/).waitFor();
    await seekForRange(9);
    await search.getByRole('button',{name:'Mark end'}).click();
    assert(await page.locator('#media-auto-sync').isDisabled());
    assert.equal(await to.inputValue(),'0:09');
    await to.fill('0:16.55');
    assert.equal(await to.getAttribute('aria-invalid'),'false');
    assert.match(await search.locator('summary').innerText(),/0:11.51–0:16.55/);
    await page.locator('#media-auto-sync').click();
    // This rerun would replace the manually refined point copy too.
    await page.locator('#media-replace [value="cancel"]').click();
    assert.deepEqual(JSON.parse(await draftJSON.inputValue()).candidatePlan.musicalVisits,plan.musicalVisits);
    await page.locator('#media-auto-sync').click();
    await page.locator('#media-replace [value="discard"]').click();
    await page.waitForFunction(()=>{
      const visits=JSON.parse(document.querySelector('#media-draft-json').value).candidatePlan.musicalVisits;
      return visits.length>=2 && visits.every(v=>v.startSeconds>=11.51 && v.endSeconds<=16.55);
    });
    const limited=JSON.parse(await draftJSON.inputValue()).candidatePlan;
    assert.equal(limited.sourceSha256,plan.sourceSha256);
    assert(Math.abs(limited.musicalVisits[0].startSeconds-12)<0.2);
    assert(Math.abs(limited.musicalVisits.at(-1).endSeconds-16)<0.2);
    await page.waitForFunction(()=>!document.querySelector('#media-search-range').open);
    await search.locator('summary').click();
    await full.check();
    assert.match(await search.locator('summary').innerText(),/Full recording/);
    await part.check();
    await seekForRange(0.55);
    await search.getByRole('button',{name:'Mark end'}).click();
    await page.locator('#media-auto-sync').click();
    await panel.getByText(/Analyze found 0 suggested sync points/).waitFor();
    assert.deepEqual(JSON.parse(await draftJSON.inputValue()).candidatePlan,limited);
    // Exercise the link reader independently of local File access. A player
    // can load a URL even when a separate scripted fetch fails.
    let deny = true;
    // A separate take holds the fourth note for three seconds. Both measures
    // still appear once; the audible second downbeat is 4.5 seconds in.
    const {phrases} = await import('./audio-sync-fixture.js');
    const linkWav = Buffer.alloc(wav.length + Math.ceil(7*sampleRate)*2);
    wav.copy(linkWav);
    linkWav.writeUInt32LE(linkWav.length-8,4); linkWav.writeUInt32LE(linkWav.length-44,40);
    let onset = pcm.length;
    for (const [i,pitch] of phrases.flat().entries()) {
      const length = Math.round((i===3 ? 3 : 0.5)*sampleRate);
      for (let n = 0; n < length; n++) {
        const sample = Math.sin(2*Math.PI*440*2**((pitch-69)/12)*n/sampleRate)*14000;
        linkWav.writeInt16LE(Math.round(sample),44+(onset+n)*2);
      }
      onset += length;
    }
    const mediaUrl = 'http://127.0.0.1:'+server.address().port+'/assets/test-lesson.wav';
    await page.route(mediaUrl,route => {
      if (route.request().resourceType() === 'fetch' && deny) return route.abort('accessdenied');
      return route.fulfill({contentType:'audio/wav',body:linkWav});
    });
    await page.evaluate(url => {
      const kind = document.querySelector('#media-source-kind'); kind.value='url'; kind.dispatchEvent(new Event('change'));
      document.querySelector('#media-url').value=url; document.querySelector('#media-load-link').click();
    },mediaUrl);
    await page.locator('#media-replace [value="discard"]').click();
    await page.waitForFunction(() => document.querySelector('#media-audio').src.endsWith('test-lesson.wav') && s.playerReady && s.media.preview && !s.media.timingPlan);
    assert.match(await search.locator('summary').textContent(),/Full recording/);
    await page.locator('#media-show-editor').evaluate(box => {box.checked=true;box.dispatchEvent(new Event('change'));});
    if(!await panel.evaluate(el=>el.open))await toggle.click();
    await panel.getByRole('button',{name:'Analyze for review'}).click();
    await panel.getByText(/did not provide audio access/).waitFor();
    assert.equal(await panel.getByRole('button',{name:'Analyze a local copy…'}).count(),0);
    deny = false;
    await panel.getByRole('button',{name:'Analyze for review'}).click();
    await selects.nth(3).waitFor();
    await selectTakeNear(2,7);
    for (let i=0;i<4;i++) await selects.nth(i).selectOption('-1');
    await refineToggle.click();
    await range.getByLabel('Start measure').selectOption('0');
    await range.getByLabel('End measure').selectOption('1');
    await range.getByLabel('Start time (s)').fill('17');
    await range.getByLabel('End time (s)').fill('23.5');
    await range.getByText('Refine points between pins').click();
    await panel.getByText('Compare alternate measure starts (1)').click();
    await panel.getByText('Hear alternate').click();
    await page.waitForFunction(()=>document.querySelector('#media-audio').currentTime > 21.3);
    await panel.getByText('Use alternate start').click();
    await selects.nth(1).selectOption('-1');
    assert.equal(await panel.getByText(/Compare alternate measure starts/).isVisible(),false);
    await selects.nth(1).selectOption({label:await selects.nth(1).locator('option').last().textContent()});
    await panel.getByText('Open timed measures editor').click();
    await page.locator('#media-draft-timing').waitFor();
    const placed = JSON.parse(await draftJSON.inputValue()).candidatePlan.musicalVisits;
    assert.equal(placed.length,2);
    assert.equal(placed[0].startSeconds,17); assert.equal(placed[1].endSeconds,23.5);
    assert(Math.abs(placed[1].startSeconds-21.5)<0.15);
    assert.equal(placed[0].endSeconds,placed[1].startSeconds);
    await checkLargeRecording(page,gp,wav);
    assert.deepEqual(errors,[]);
    console.log('Chrome passed local and direct-link audio, bounded take searches, silent ranges, source changes, cancel/retry, written repeats, undo, unscored gaps and pinned passage refinement.');
  } finally {
    await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => {console.error(error);process.exitCode=1;});
