// Native GP import/rendering/transport with an isolated profile and synthetic MIDI.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');

(async()=>{
  const {nativeAlphaTab}=await import('./fretboard-fixtures.js');
  const at=nativeAlphaTab(),settings=new at.Settings(),parser=new at.importer.AlphaTexImporter();
  parser.initFromString(String.raw`\title "Written bend browser fixture" \tempo 120 . (1.2 2.3).1 | (2.2 2.3).1 | (1.2 2.3).1 | (1.2 2.3).1 | (1.2 2.3).1`,settings);
  const score=parser.readScore(),beats=score.tracks[0].staves[0].bars.map(b=>b.voices[0].beats[0]);
  for(const [i,curve] of [[[0,0],[60,4]],[[0,4],[60,4]],[[0,4],[60,0]]].entries())
    for(const [offset,value] of curve)beats[i].notes[0].addBendPoint(new at.model.BendPoint(offset,value));
  for(const [offset,value] of [[0,0],[30,-4],[60,2]])beats[3].addWhammyBarPoint(new at.model.BendPoint(offset,value));
  beats[4].notes[0].vibrato=at.model.VibratoType.Slight;
  score.finish(settings);
  const fixture=Buffer.from(new at.exporter.Gp7Exporter().export(score,settings));
  const server=createAppServer();let browser;
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const context=await browser.newContext({viewport:{width:1440,height:1000}});
    await context.addInitScript(()=>{
      const input={id:'written-bends-test',name:'Synthetic bend input',type:'input',state:'connected',
        addEventListener(_,f){this.receive=f;},removeEventListener(){this.receive=null;},close(){return Promise.resolve();}};
      window.sendBendMidi=(data,timeStamp=performance.now())=>input.receive({data:new Uint8Array(data),timeStamp});
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
    });
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    const load=async()=>{
      await page.waitForFunction(()=>document.querySelector('#midi-input-select option[value="written-bends-test"]'));
      await page.evaluate(()=>{const c=document.querySelector('#midi-input-select');c.value='written-bends-test';c.dispatchEvent(new Event('change'));});
      await page.locator('#score-file-input').setInputFiles({name:'written-bends.gp',mimeType:'application/octet-stream',buffer:fixture});
      await page.evaluate(async()=>{window.bendState=(await import('./js/app-state.js')).AppState;});
      await page.waitForFunction(()=>bendState.playerReady && bendState.expectedEvents.length===5);
      await page.waitForFunction(()=>document.querySelector('.at-surface svg') && document.querySelector('#fretboard-content svg'));
    };
    const allow=async enabled=>{
      await page.locator('#btn-practice').click();
      await page.locator('.practice-input-filters').evaluate(el=>{el.open=true;});
      await page.locator('#bend-accuracy').selectOption(enabled?'forgiving':'written');
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>bendState.allowWrittenBendRanges),enabled);
    };
    const result=()=>page.evaluate(()=>{const t=bendState.mode==='wait'?bendState.waitTrainer:bendState.trainer;return {correct:t.results.correct,wrong:t.results.wrong,index:t.currentEventIndex,feedback:t.lastFeedback?.type};});
    const play=async (mode,startTick=960)=>{
      await page.waitForFunction(()=>bendState.playerReady);
      await page.locator('#play-pause-button').click();
      await page.waitForFunction(mode=>!bendState.countInActive && (mode==='wait'?bendState.waitTrainer.active && bendState.waitTrainer.phase==='waiting':bendState.isPlaying),mode);
      if(mode==='realtime')await page.waitForFunction(tick=>bendState.tickPosition>=tick,startTick);
    };
    const note=async(hex,index,pitch,release=false)=>page.evaluate(({hex,index,pitch,release})=>{
      const n=bendState.expectedEvents[0].notes[index],channel=hex?6-n.string:0;
      sendBendMidi([(release?0x80:0x90)+channel,pitch,release?0:100]);
    },{hex,index,pitch,release});
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.locator('#fretboard-content svg').waitFor({state:'attached'});await load();
    assert.equal(await page.locator('#bend-accuracy').inputValue(),'forgiving','new profile defaults on');
    const metadata=await page.evaluate(()=>bendState.expectedEvents.map(e=>e.notes.map(n=>({midi:n.midi,range:n.bendRange??null,vibrato:n.hasVibrato}))));
    assert.deepEqual(metadata.slice(0,3).map(notes=>notes[0].range),[{min:60,max:62},{min:61,max:63},{min:60,max:62}]);
    assert.deepEqual(metadata[3].map(n=>n.range),[{min:58,max:61},{min:55,max:58}]);
    assert.equal(metadata[4][0].vibrato,true);assert.equal(metadata[4][0].range,null);
    await allow(false);await page.reload();await load();
    assert.equal(await page.locator('#bend-accuracy').inputValue(),'written','off persists through reload and score load');
    await allow(true);await page.reload();await load();
    assert.equal(await page.locator('#bend-accuracy').inputValue(),'forgiving','on persists through reload and score load');

    const configure=async(mode,hex)=>{
      const practice=mode==='realtime'?'realtime':'wait';
      await page.locator('#stop-button').click();
      await page.evaluate(({practice,mode,hex})=>{
        for(const [name,value] of [['practice-mode',practice],['midi-input-mode',hex?'hex-6ch':'single-channel'],...(practice==='wait'?[['wait-chord-mode',mode]]:[])]) {
          const c=document.querySelector(`input[name="${name}"][value="${value}"]`);c.checked=true;c.dispatchEvent(new Event('change'));
        }
        if(mode==='together'){const c=document.querySelector('#wait-chord-window');c.value='1000';c.dispatchEvent(new Event('change'));}
      },{practice,mode,hex});
      return practice;
    };
    for(const mode of ['collect','together','realtime'])for(const hex of [false,true]) {
      const practice=await configure(mode,hex);
      await allow(true);await play(practice);
      await note(hex,0,62);
      let state=await result();assert.equal(state.correct,1);assert.equal(state.wrong,0);
      await page.waitForFunction(()=>document.querySelector('.notation-feedback-overlay .target-notehead[data-state="correct"]'));
      assert.equal(await page.locator('.fretboard-marker-target[data-state="correct"]').count(),1,'written fret receives green credit');
      assert.equal(await page.locator('.fretboard-marker-played').count(),0,'sounding bend does not invent a shifted physical fret');
      if(practice==='wait')assert.equal(state.index,0,'partner remains required before advancing');
      await note(hex,1,57);
      state=await result();assert.equal(state.correct,2);assert.equal(state.wrong,0);
      if(practice==='realtime')await page.waitForFunction(()=>bendState.tickPosition>=3840);
      else await page.waitForFunction(()=>bendState.waitTrainer.currentEventIndex===1);
      // The next target asks for C#. Re-keying the still-associated bend to C#
      // is its continuation, not a fresh next-target attack or a new mistake.
      await page.evaluate(hex=>{
        const n=bendState.expectedEvents[0].notes[0],channel=hex?6-n.string:0;
        sendBendMidi([0x80+channel,62,0]);sendBendMidi([0x90+channel,61,100]);
      },hex);
      state=await result();assert.equal(state.correct,2,'bend tail does not complete the following target');
      assert.equal(state.wrong,0);assert.equal(state.feedback,'ignored-bend-continuation');
      await page.locator('#stop-button').click();await allow(false);await play(practice);
      await note(hex,0,62);state=await result();
      assert.equal(state.correct,0,'off keeps exact base-pitch grading');assert.equal(state.wrong,1);
      console.log(`PASS ${mode} ${hex?'Hex':'Poly'}: endpoint credits one written chord tone, native target stays green without a shifted fret ring, partner remains required, bend tail stays with its origin, Off rejects endpoint.`);
    }
    await page.locator('#stop-button').click();
    const solo=new at.importer.AlphaTexImporter();
    solo.initFromString(String.raw`\title "Bend feedback" \tempo 100 . 5.2.1 | 7.2.1`,settings);
    const melody=solo.readScore(),first=melody.tracks[0].staves[0].bars[0].voices[0].beats[0].notes[0];
    for(const [offset,value] of [[0,0],[60,4]])first.addBendPoint(new at.model.BendPoint(offset,value));
    melody.finish(settings);
    await page.locator('#score-file-input').setInputFiles({name:'solo.gp',mimeType:'application/octet-stream',
      buffer:Buffer.from(new at.exporter.Gp7Exporter().export(melody,settings))});
    await page.waitForFunction(()=>bendState.playerReady && bendState.expectedEvents.length===2);
    await page.locator('#btn-practice').click();
    await page.locator('input[name=practice-mode][value=wait]').check();
    await page.locator('.practice-input-filters').evaluate(el=>{el.open=true;});
    await page.locator('#bend-accuracy').selectOption('accurate');
    await page.keyboard.press('Escape');
    await play('wait');
    const gauge=page.locator('#bend-feedback');
    await gauge.waitFor({state:'visible'});
    assert.match(await gauge.innerText(),/Target F♯4/);
    assert.ok(await gauge.locator('.bend-pointer').isHidden());
    assert.equal((await result()).correct,0);
    await note(true,0,64);
    await gauge.locator('.bend-pointer').waitFor();
    assert.match(await gauge.innerText(),/Raise by 200/);
    const wheel=value=>page.evaluate(value=>sendBendMidi([0xe4,value&127,64+(value>>7)]),value);
    await wheel(683);
    await page.waitForFunction(()=>document.querySelector('#bend-instruction').textContent.includes('100'));
    assert.equal((await result()).correct,0);
    await page.locator('#show-bend-feedback').evaluate(el=>el.click());
    await gauge.waitFor({state:'hidden'});
    await wheel(1365);
    assert.equal((await result()).correct,1);
    assert.equal((await result()).index,1);
    assert(await gauge.isHidden());
    await page.locator('#show-bend-feedback').evaluate(el=>el.click());
    await gauge.waitFor({state:'visible'});
    assert.match(await gauge.innerText(),/Target reached/);
    await note(true,0,64,true);
    await wheel(0);
    await page.locator('#stop-button').click();
    await gauge.locator('.bend-pointer').waitFor({state:'hidden'});
    console.log('PASS Accurate waits for the endpoint, displays pitch and cents and scores with feedback hidden.');
    const select=(id,value)=>page.locator('#'+id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('change'));},value);
    // The solo bend and first slide both run E4 → F♯4. Include Poly converters
    // that report each new fret just before releasing the previous one.
    const stepped=async kind=>{
      const inputs=[{},{overlap:true}];
      if(kind==='bend' || !await page.locator('#slide-guitar-enabled').isChecked())
        inputs.push({overlap:true,range:12});
      inputs.push({hex:true});
      for(const mode of ['realtime','collect'])for(const {hex=false,overlap=false,range=0} of inputs){
        const practice=await configure(mode,hex);
        await select('wait-hex-bend-range',String(range));
        const label=kind+' '+practice+' '+(hex?'Hex':overlap?'Poly overlap':'Poly')+' range '+range;
        assert.equal(await page.evaluate(()=>bendState.midi.pitchBendRange),range);
        await play(practice,120);
        const sample=(...messages)=>page.evaluate(async({channel,messages})=>{
          const trainer=()=>bendState.mode==='wait'?bendState.waitTrainer:bendState.trainer;
          const at=Math.floor(performance.now());
          let wrongDuring=0;
          for(const [status,key,value,delay=0] of messages){
            sendBendMidi([status+channel,key,value],at+delay);
            wrongDuring=Math.max(wrongDuring,trainer().results.wrong);
          }
          const feedback=trainer().lastFeedback?.type;
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const {correct,wrong}=trainer().results;
          const panel=document.querySelector('#bend-feedback');
          const dot=panel.querySelector('.bend-pointer').getBoundingClientRect();
          const meter=panel.querySelector('#bend-meter').getBoundingClientRect();
          return {correct,wrong,wrongDuring,feedback,kind:panel.dataset.kind,pitch:panel.querySelector('#bend-current').textContent,
            x:dot.width>0?Math.round(dot.left-meter.left):null};
        },{channel:hex?4:0,messages});
        const samples=[await sample([0x90,64,100]),await sample([0xe0,0,66])];
        for(const key of [65,66]){
          // Approach the written landing shortly before its onset and play
          // the destination on the score clock, independent of frame rate.
          if(kind==='slide' && practice==='realtime')await page.waitForFunction(
            offset=>bendState.tickPosition>=bendState.expectedEvents[1].startTick+offset,key===65?-120:0);
          // Fixed MIDI timestamps exercise the exact 15 ms boundary without
          // depending on the host timer or waiting between message deliveries.
          const on=[0x90,key,100],off=[0x80,key-1,0];
          if(overlap)samples.push(await sample(on,[...off,key===65?8:15]));
          else samples.push(await sample(...(hex?[]:[off]),on));
        }
        assert.deepEqual(samples.map(s=>s.pitch),['E4',range?'E4+38¢':'E4','F4','F♯4'],label);
        assert.ok(samples.every(s=>s.kind===kind && s.x!==null),label+' visible pointer');
        const [start,wheel,mid,end]=samples.map(s=>s.x);
        if(range)assert.ok(start<wheel && wheel<mid,label+' still follows wheel before overlap');
        else assert.equal(wheel,start,label+' ignores wheel');
        assert.ok(start<mid && mid<end,label+' pointer travels in two steps');
        if(!overlap)assert.equal(samples[2].feedback,kind==='slide'?'ignored-slide-intermediate':'ignored-bend-continuation',label+' passing F4');
        assert.deepEqual(samples.map(s=>s.correct),[1,1,1,kind==='slide'?2:1],label+' only written attacks earn credit');
        assert.ok(samples.every(s=>!s.wrongDuring),label+' no transient wrong note before release');
        assert.deepEqual(samples.map(s=>s.wrong),[0,0,0,0],label+' no wrong note during movement');
        if(kind==='bend' && practice==='wait')
          assert.equal((await result()).index,1,'Forgiving advances while the bend still sounds');
        await note(hex,0,66,true);
        assert.equal((await result()).wrong,0,label+' no wrong note after release');
        await page.locator('#stop-button').click();
        await gauge.locator('.bend-pointer').waitFor({state:'hidden'});
      }
      await select('wait-hex-bend-range','12');
      console.log('PASS '+kind+' follows individual notes in Hex and Poly, Wait and Realtime, including 8 and 15 ms Poly overlaps. F4 earns no credit or penalty.');
    };
    await page.locator('#count-in-on-play').evaluate(el=>{if(el.checked)el.click();});
    await select('bend-accuracy','forgiving');
    await stepped('bend');
    await select('bend-accuracy','accurate');
    const slide=new at.importer.AlphaTexImporter();
    slide.initFromString(String.raw`\title "Slide guitar" \tempo 100 . 5.2{sl}.4 7.2{sl}.4 5.2.2`,settings);
    await page.locator('#score-file-input').setInputFiles({name:'slide.gp',mimeType:'application/octet-stream',
      buffer:Buffer.from(new at.exporter.Gp7Exporter().export(slide.readScore(),settings))});
    await page.waitForFunction(()=>bendState.playerReady && bendState.expectedEvents.length===3);
    const slideSetting=page.locator('#slide-gauge');
    const setGauge=async value=>{
      await page.locator('#show-slide-gauge').evaluate((box,on)=>{if(box.checked!==on)box.click();},value!=='off');
      if(value!=='off')await select('slide-gauge',value);
    };
    assert.equal(await slideSetting.inputValue(),'written');
    await play('wait');
    await page.locator('#bend-route').filter({hasText:'E4 → F♯4'}).waitFor();
    await note(true,0,64);
    await gauge.locator('.bend-pointer').waitFor();
    await page.waitForFunction(()=>bendState.waitTrainer.currentEventIndex===1);
    await wheel(683);
    await page.locator('#bend-instruction').filter({hasText:'100¢ flat'}).waitFor();
    assert.equal((await result()).correct,1);
    await setGauge('off');
    await gauge.waitFor({state:'hidden'});
    await page.waitForFunction(()=>performance.now()-bendState.midi.activeNotes.get('5:64').at>60);
    await wheel(1365);
    await page.waitForFunction(()=>bendState.waitTrainer.currentEventIndex===2);
    const landedAt=await page.evaluate(()=>performance.now());
    assert.equal((await result()).correct,2);
    await setGauge('written');
    await page.locator('#bend-route').filter({hasText:'F♯4 → E4'}).waitFor();
    await wheel(683);
    await page.locator('#bend-instruction').filter({hasText:'100¢ sharp'}).waitFor();
    // Each new connection has its own 60 ms pitch-settling window.
    await page.waitForFunction(at=>performance.now()-at>60,landedAt);
    await wheel(0);
    await page.waitForFunction(()=>bendState.waitTrainer.results.correct===3);
    assert.equal((await result()).wrong,0);
    await note(true,0,64,true);
    await page.locator('#stop-button').click();
    console.log('PASS Standard follows both written slides from one attack and keeps grading with the gauge off.');
    await stepped('slide');
    await page.locator('#btn-practice').click();
    await page.locator('.practice-input-filters').evaluate(el=>{el.open=true;});
    assert(!await page.locator('#slide-guitar-enabled').isChecked());
    await page.locator('#slide-guitar-enabled').check();
    assert.equal(await page.locator('#slide-guitar').inputValue(),'balanced');
    assert.equal(await slideSetting.inputValue(),'all');
    assert.equal(await page.locator('#bend-accuracy').inputValue(),'accurate');
    await page.locator('#show-bend-feedback').uncheck();
    await page.keyboard.press('Escape');
    await play('wait');
    await gauge.waitFor({state:'visible'});
    assert.match(await gauge.innerText(),/E4 → F♯4/);
    assert.ok(await gauge.locator('.bend-pointer').isHidden());
    await page.evaluate(()=>{
      sendBendMidi([0x94,62,92]);sendBendMidi([0xe4,0,74]); // +1.875 semitones
    });
    await page.waitForFunction(()=>bendState.waitTrainer.currentEventIndex===1);
    await gauge.locator('.bend-pointer').waitFor();
    assert.match(await gauge.innerText(),/E4 → F♯4/);
    await wheel(2048);
    await page.locator('#bend-instruction').filter({hasText:'Move higher · 100¢ flat'}).waitFor();
    assert.match(await gauge.innerText(),/100¢ flat/);
    assert.equal((await result()).correct,1);
    await setGauge('off');
    await gauge.waitFor({state:'hidden'});
    await wheel(2731);
    await page.waitForFunction(()=>bendState.waitTrainer.currentEventIndex===2);
    assert(await gauge.isHidden());
    await setGauge('written');
    await wheel(2048);
    await page.locator('#bend-instruction').filter({hasText:'Move lower · 100¢ sharp'}).waitFor();
    assert.match(await gauge.innerText(),/100¢ sharp/);
    await wheel(1365);
    await page.waitForFunction(()=>bendState.waitTrainer.results.correct===3);
    assert.equal((await result()).wrong,0);
    await page.locator('#stop-button').click();
    await gauge.locator('.bend-pointer').waitFor({state:'hidden'});
    console.log('PASS Slide guitar grades a single pick through an approach and two marked slides with independent live feedback.');
    await stepped('slide');
    await page.locator('#slide-guitar-enabled').evaluate(box=>box.click());
    const hammerPull=new at.importer.AlphaTexImporter();
    hammerPull.initFromString(String.raw`\title "Hammer and pull" \tempo 100 . 5.2{h}.4 7.2{h}.4 5.2.4 5.2.4`,settings);
    await page.locator('#score-file-input').setInputFiles({name:'hammer-pull.gp',mimeType:'application/octet-stream',
      buffer:Buffer.from(new at.exporter.Gp7Exporter().export(hammerPull.readScore(),settings))});
    await page.waitForFunction(()=>bendState.playerReady && bendState.expectedEvents.length===4);
    for(const mode of ['collect','realtime'])for(const input of ['notes','wheel','neighbor']){
      const practice=await configure(mode,false),label=practice+' Poly 5h7p5 '+input;
      await select('wait-hex-bend-range',input==='wheel'?'12':'0');
      await play(practice,120);
      let held=64;
      await note(false,0,held);
      for(const index of [1,2]){
        if(practice==='realtime')await page.waitForFunction(
          i=>bendState.tickPosition>=bendState.expectedEvents[i].startTick,index);
        if(input==='wheel' && index===2){
          await page.waitForFunction(()=>performance.now()-bendState.midi.activeNotes.get('1:66').at>60);
          await page.evaluate(()=>sendBendMidi([0xe0,43,53])); // -2 semitones at ±12
        }else{
          const to=input==='neighbor'?65:[64,66,64][index];
          const beforeRelease=await page.evaluate(({from,to})=>{
            const at=Math.floor(performance.now());
            sendBendMidi([0x90,to,100],at);
            const {correct,wrong}=(bendState.mode==='wait'?bendState.waitTrainer:bendState.trainer).results;
            sendBendMidi([0x80,from,0],at+15);
            return [correct,wrong];
          },{from:held,to});
          held=to;
          assert.deepEqual(beforeRelease,[index,input==='neighbor'?1:0],label+' only the exact destination waits for release');
        }
        const {correct,wrong}=await result();
        assert.deepEqual([correct,wrong],input==='neighbor'?[1,1]:[index+1,0],label+' step '+index);
        if(input==='neighbor')break;
      }
      await note(false,0,held,true);
      await page.locator('#stop-button').click();
    }
    console.log('PASS Poly 5h7p5 in Wait and Realtime accepts 15 ms overlaps with Ignore bends, follows a wheel pull-off and grades the intervening fret normally.');
    assert.deepEqual(errors,[]);
    console.log('PASS written bend metadata and real UI on/off persistence across reloads and score loads.');
  } finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
