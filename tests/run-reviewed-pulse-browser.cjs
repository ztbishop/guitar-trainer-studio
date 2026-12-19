// Disposable local profile. Only an original one-measure exercise is sent.
// Exercise the real score loader, verified reader, MIDI worker and IndexedDB.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

function silentWav(seconds){
  const rate=8000,data=Buffer.alloc(44+rate*2*seconds);
  data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8);
  data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(rate,24);
  data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);
  data.write('data',36);data.writeUInt32LE(data.length-44,40);
  return data;
}

async function exercise(corrected=true){
  const at=await import('../assets/vendor/alphatab/alphaTab.core.mjs');
  const settings=new at.Settings(),parser=new at.importer.AlphaTexImporter();
  parser.initFromString('. 0.1.1',settings);
  const score=parser.readScore();
  if(corrected){
    score.masterBars[0].timeSignatureNumerator=8;
    score.masterBars[0].timeSignatureDenominator=8;
    score.tracks[0].staves[0].bars[0].voices[0].beats[0].text='Written 4/4';
  }
  const data=Buffer.from(new at.exporter.Gp7Exporter().export(score,settings));
  return {hash:createHash('sha256').update(data).digest('hex'),base64:data.toString('base64')};
}

(async()=>{
  const {hash,base64}=await exercise();
  const server=createAppServer(require('node:path').resolve(__dirname,'..'));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/';
  let browser;
  try{
    browser=await chromium.launch({channel:process.env.GTS_BROWSER_CHANNEL||'chrome',headless:true});
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
    await page.goto(url);
    await page.evaluate(async()=>{
      window.s=(await import('/js/app-state.js')).AppState;
      window.store=new (await import('/js/library-store.js')).LibraryStore();
      window.check=await import('/js/score-compatibility.js');
      window.ticks=[];
      document.addEventListener('alphaTab.midiLoad',e=>{
        const file=e.detail;
        ticks.push(file.tracks.flatMap(t=>t.events.filter(x=>x.type===alphaTab.midi.MidiEventType.AlphaTabMetronome)
          .map(x=>x.tick-(file.tickShift||0))).sort((a,b)=>a-b));
      },true);
      window.requestLesson=(payload=null)=>new Promise((resolve,reject)=>{
        const id=crypto.randomUUID();
        const timer=setTimeout(()=>{removeEventListener('message',reply);reject(Error('No receiver reply'));},5000);
        function reply(e){
          if(e.origin!==location.origin || e.source!==window || e.data?.id!==id ||
            e.data.type!==(payload?'gts-lesson-reply':'gts-lesson-capabilities'))return;
          clearTimeout(timer);removeEventListener('message',reply);resolve(e.data);
        }
        addEventListener('message',reply);
        postMessage({type:payload?'gts-lesson-offer':'gts-lesson-capabilities-request',id,payload},location.origin);
      });
    });
    await page.waitForSelector('#fretboard-content svg',{state:'attached'});
    const caps=await page.evaluate(()=>requestLesson());
    assert.deepEqual(caps.lessonVersions,[1,2,3,4,5,6,7,8]);
    const [{reader,capability}]=caps.scorePulses;
    assert.equal(capability,'reviewed-pulse-v1');
    const pulse={bars:[[1,4,4,8,8]],remove:[480,1440,2400,3360]};
    const plain={format:'gts-lesson',version:2,lessonUrl:'https://example.test/lesson',title:'Time',
      score:{fileName:'time.gp',base64},recording:null,keepRecording:false,syncPoints:null};
    const adjusted={...plain,version:7,scorePulse:{version:1,hash,reader,pulse}};
    const send=payload=>page.evaluate(payload=>requestLesson(payload),payload);
    const wait=async hasPulse=>{
      await page.waitForFunction(hasPulse=>s.playerReady && s.currentScoreFile && s.currentScoreFile!==window.before &&
        Boolean(s.currentScoreFile.scorePulse)===hasPulse && !s.isPlaying &&
        document.querySelector('#lesson-import-notice').textContent.includes('Press Play'),hasPulse);
      await page.evaluate(()=>{window.before=s.currentScoreFile;window.clock=s.playbackTimeline;});
    };
    const expected=[0,960,1920,2880];
    const clicks=()=>page.evaluate(()=>ticks.at(-1));
    const intact=()=>page.evaluate(()=>s.currentScoreFile===before && s.playbackTimeline===clock && !s.isPlaying);
    const ok=async payload=>{const response=await send(payload);assert.equal(response.ok,true,response.message);};
    await ok(adjusted);await wait(true);
    assert.deepEqual(await clicks(),expected);
    assert.deepEqual(await page.evaluate(()=>s.currentScoreFile.scorePulse),adjusted.scorePulse);
    assert.equal(await page.evaluate(()=>s.score.masterBars[0].timeSignatureNumerator),8);
    assert.equal(await page.evaluate(async()=>(await store.backup()).scores.length),0);
    assert.equal(await page.evaluate(()=>localStorage.getItem(check.REVIEW_KEY)),null);
    console.log('PASS fresh v7 receipt, original meter retained in the score and no automatic saves');
    for(const change of [
      p=>p.scorePulse.hash='f'.repeat(64),p=>p.scorePulse.pulse.remove.pop(),
      p=>p.scorePulse.pulse.bars[0][1]=3,p=>p.version=2,
      p=>p.scorePulse.pulse.remove.unshift(10),p=>p.scorePulse.approved=true
    ]){
      const bad=structuredClone(adjusted);change(bad);
      assert.equal((await send(bad)).ok,false);
      assert(await intact());
    }
    await page.locator('#library-save').evaluate(button=>button.click());
    await page.waitForFunction(async()=>(await store.backup()).version===6);
    const backup=await page.evaluate(()=>store.backup());
    assert.deepEqual(backup.scores[0].scorePulse,adjusted.scorePulse);
    assert.equal(backup.scores[0].data,base64);
    const result=await page.evaluate(async backup=>{
      const before=await store.list();
      backup.scores[0].scorePulse.pulse.remove[0]=5;
      let refused=false;
      try{await store.merge(backup);}catch{refused=true;}
      return refused && JSON.stringify(before)===JSON.stringify(await store.list());
    },backup);
    assert(result);assert(await intact());
    console.log('PASS malformed offers and corrupt merge leave the active session and saved entry intact');
    await ok(plain);await wait(false);
    assert.equal((await clicks()).length,8,'no pulse inherited on an ordinary replacement');
    const report=pulse=>page.evaluate(({reader,hash,pulse})=>{
      localStorage.setItem(check.REVIEW_KEY,JSON.stringify({format:check.REVIEW_FORMAT,version:1,reader,
        scores:[{hash,status:'same',pulse}]}));
    },{reader,hash,pulse});
    await report({...pulse,remove:[480]});
    assert.equal((await send(adjusted)).ok,false);
    assert(await intact());
    await report(pulse);
    await ok(plain);await wait(false);assert.deepEqual(await clicks(),expected);
    await ok(adjusted);await wait(true);assert.deepEqual(await clicks(),expected);
    await page.evaluate(()=>localStorage.removeItem(check.REVIEW_KEY));
    console.log('PASS replacement, legacy report, conflicting correction refusal and duplicate prevention');

    const recording={url:'https://example.test/clip.wav',label:'Practice clock'};
    const timed={...adjusted,recording,syncPoints:[[0,0,0,0],[1,2,0,0]]};
    const clip={contentType:'audio/wav',body:silentWav(3)};
    await page.route(recording.url,route=>route.fulfill(clip));
    const outside=await send({...timed,syncPoints:[[0,0,0,0],[1,10,0,0]]});
    assert.equal(outside.ok,false);
    assert(await intact());
    const stalled={...recording,url:'https://example.test/stalled.wav'};
    let release;
    const blocked=new Promise(resolve=>{release=resolve;});
    await page.route(stalled.url,async route=>{await blocked;await route.fulfill(clip);});
    try{
      const refusal=await send({...timed,recording:stalled});
      assert.equal(refusal.ok,false);
      assert.match(refusal.message,/timed out/i);
      assert(await intact());
    }finally{release();}
    await ok(timed);await wait(true);
    assert.deepEqual(await clicks(),expected);
    assert.deepEqual(await page.evaluate(()=>s.media.preview && s.media.points.map(p=>p.millisecondOffset)),[0,2000]);
    assert.deepEqual(await page.evaluate(async()=>store.backup().then(b=>b.scores)),backup.scores);
    assert.deepEqual(errors,[]);
    console.log('PASS one Send with score, recording and timing after out-of-range and stalled recordings were declined');

    assert.deepEqual(caps.timingFits,[{capability:'proportional-fit-review-v1',reader}]);
    const fit=(lesson,digest,duration=3)=>{
      const syncPoints=[[0,0.5,0,0],[0,3,240,0],[1,6,0,0]],grid=lesson.scorePulse?.pulse;
      const binding=createHash('sha256').update(JSON.stringify([1,reader,digest,duration,recording.url,
        syncPoints,grid?.bars??null,grid?.remove??null])).digest('hex');
      return {...lesson,version:8,recording,syncPoints,timingFit:{version:1,hash:digest,duration,reader,binding}};
    };
    for(const change of [
      a=>a.version=7,a=>a.version=2,a=>a.timingFit.version=2,a=>a.timingFit.approved=true,
      a=>a.syncPoints[1][1]+=0.1,a=>a.syncPoints[1][3]=1,a=>a.syncPoints[2][0]=2,
      a=>a.syncPoints[2][1]=1,a=>a.timingFit.reader='a'.repeat(64),a=>a.timingFit.hash='f'.repeat(64),
      a=>a.recording.url+='?take=2',a=>a.scorePulse.pulse.remove.pop(),a=>delete a.timingFit
    ]){
      const bad=structuredClone(fit(adjusted,hash));change(bad);
      assert.equal((await send(bad)).ok,false);assert(await intact());
    }
    // A freshly computed binding cannot authorize a missing correction or stale duration.
    for(const bad of [fit(plain,hash),fit(adjusted,hash,2.9),fit(adjusted,hash,7)]){
      assert.equal((await send(bad)).ok,false);assert(await intact());
    }
    const clean=await exercise(false);
    for(const draft of [fit(adjusted,hash),fit({...plain,score:{fileName:'clean.gp',base64:clean.base64}},clean.hash)]){
      await ok(draft);
      await page.waitForFunction(()=>s.playerReady && s.currentScoreFile!==before && s.media.preview &&
        s.media.editing && !document.querySelector('#media-timing-review').hidden);
      const summary=await page.evaluate(()=>({
        pulse:!!s.currentScoreFile.scorePulse,played:s.isPlaying,ms:s.media.points.map(p=>p.millisecondOffset),
        raw:JSON.parse(document.querySelector('#media-sync-json').value),review:document.querySelector('#media-timing-review').innerText,
        disabled:document.querySelector('#media-save-profile').disabled
      }));
      assert.equal(summary.pulse,!!draft.scorePulse);assert(!summary.played&&summary.disabled);
      assert.match(summary.review,/Estimated timing/);assert.deepEqual(summary.raw,draft.syncPoints);
      assert.deepEqual(summary.ms,[250,1500,3000]);
      assert.deepEqual(await page.evaluate(async()=>(await store.backup()).scores),backup.scores);
      await page.locator('#media-timing-review button').click();
      await page.waitForFunction(()=>!s.media.editing&&!s.isPlaying);
      await page.evaluate(()=>{window.before=s.currentScoreFile;window.clock=s.playbackTimeline;});
    }
    assert.deepEqual(errors,[]);
    console.log('PASS explicit review only, actual duration, original points, pulse and plain GP, no implicit approval or save');

    // Discard a pending transfer without approving its fitted timing.
    await ok(fit(adjusted,hash));
    await page.waitForFunction(()=>s.playerReady && s.currentScoreFile!==before && s.media.editing &&
      !document.querySelector('#media-timing-review').hidden);
    await page.evaluate(()=>{window.loaded=s.currentScoreFile;});
    const reset=page.locator('#media-reset-timing');
    await page.locator('#media-load-options').click();
    await reset.click();
    await page.locator('#media-reset-dialog [value=cancel]').click();
    assert.deepEqual(await page.evaluate(()=>s.media.points.map(p=>p.millisecondOffset)),[250,1500,3000]);
    assert(await page.locator('#media-save-profile').isDisabled());
    await page.locator('#media-load-options').click();
    await reset.click();
    await page.locator('#media-reset-dialog [value=reset]').click();
    await page.waitForFunction(()=>s.media.editing && s.media.preview && !s.isPlaying && s.media.points.length===2);
    assert.deepEqual(await page.evaluate(()=>s.media.points.map(p=>p.millisecondOffset)),[0,3000]);
    assert(await page.evaluate(()=>s.currentScoreFile===loaded && !!loaded.scorePulse));
    assert.deepEqual(await clicks(),expected);
    assert.equal(await page.locator('#media-sync-json').inputValue(),'');
    assert(await page.locator('#media-timing-review').isHidden());
    assert(await page.locator('#media-save-profile').isEnabled());
    assert.deepEqual(await page.evaluate(async()=>(await store.backup()).scores),backup.scores);
    assert.deepEqual(errors,[]);
    console.log('PASS reset of unapproved fit clears pasted timing, retains the score and click correction, no automatic save');
  }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
