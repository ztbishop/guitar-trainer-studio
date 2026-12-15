// Isolated Chrome profile. Only the bundled guitar demo, in-memory scores and simulated MIDI.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

function notation() {
  const part=(id,steps)=>'<part id="'+id+'"><measure number="1">'+
    '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time>'+
    '<clef><sign>G</sign><line>2</line></clef></attributes>'+
    [...steps].map(step=>'<note><pitch><step>'+step+'</step><octave>4</octave></pitch>'+
      '<duration>1</duration><type>quarter</type></note>').join('')+'</measure></part>';
  const xml='<score-partwise version="3.1"><part-list>'+
    '<score-part id="P1"><part-name>Melody</part-name></score-part>'+
    '<score-part id="P2"><part-name>Harmony</part-name></score-part></part-list>'+
    part('P1','CDEF')+part('P2','GABC')+'</score-partwise>';
  return {name:'untuned.musicxml',mimeType:'application/xml',buffer:Buffer.from(xml)};
}

function midi() {
  const track=[];
  for(const pitch of [60,62,64,65,67,69,71,72,71,69,67,65,64,62,60,62])
    track.push(0,0x90,pitch,96,96,0x80,pitch,0);
  track.push(0,0xff,0x2f,0);
  const buffer=Buffer.concat([Buffer.from('MThd'),Buffer.from([0,0,0,6,0,0,0,1,0,96]),
    Buffer.from('MTrk'),Buffer.from([0,0,0,track.length]),Buffer.from(track)]);
  return {name:'melody.mid',mimeType:'audio/midi',buffer};
}

async function checkOffer(page) {
  const click=id=>page.locator('#'+id).click();
  const escape=()=>page.keyboard.press('Escape');
  const offer=page.locator('#track-keyboard-offer');
  const button=offer.locator('#show-track-keyboard');
  const keyboard=page.locator('#practice-keyboard');
  const instrument=page.locator('#instrument-view');
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gts.displayPreferences')).ui.instrumentView);
  const load=async file=>{
    await page.locator('#score-file-input').setInputFiles(file);
    await page.waitForFunction(name=>s.playerReady && s.currentScoreFile?.fileName===name && s.expectedEvents.length,
      typeof file==='string'?file.split('/').at(-1):file.name);
  };
  const choose=async view=>{
    await click('fretboard-settings');
    await instrument.selectOption(view);
    await escape();
  };
  const offered=async()=>{
    await button.waitFor();
    assert.match(await button.innerText(),/Show keyboard instead/i);
    assert.equal(await instrument.inputValue(),'fretboard');
    assert(!await keyboard.isVisible(),'the suggestion must wait for a choice');
  };
  const temporary=async()=>{
    await keyboard.waitFor();
    assert(!await offer.isVisible());
    assert.equal(await instrument.inputValue(),'keyboard');
    assert.equal(await page.locator('#track-keyboard-note').evaluate(el=>el.hidden),false);
    assert.equal(await saved(),'fretboard');
    assert.equal(await keyboard.locator('.piano-key').count(),88);
  };
  const checkKeyboardLayout=async()=>{
    await keyboard.scrollIntoViewIfNeeded();
    assert(await keyboard.evaluate(el=>{
      const panel=el.closest('#fretboard-container'),frame=panel.getBoundingClientRect(),keys=el.getBoundingClientRect();
      const first=el.firstElementChild.getBoundingClientRect(),last=el.lastElementChild.getBoundingClientRect();
      const controls=panel.querySelectorAll('.fretboard-tools > button,#fretboard-close,.panel-resizer');
      return Math.abs(first.left-frame.left-panel.clientLeft)<1 &&
        Math.abs(last.right-first.left-panel.clientWidth)<1 && Math.abs(keys.bottom-frame.bottom+1)<1 &&
        keys.height>=80 && [...controls].every(control=>{
          const r=control.getBoundingClientRect();
          return r.bottom<=keys.top && r.left>=frame.left && r.right<=frame.right &&
            control.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
        });
    }),'the keys fill the panel and every control is reachable above them');
  };
  const target=pitch=>keyboard.locator('[data-target][data-midi="'+pitch+'"]').waitFor();
  const init=async()=>{
    await page.waitForSelector('#fretboard-settings');
    await page.evaluate(async()=>{window.s=(await import('/js/app-state.js')).AppState;});
  };
  await init();
  assert(!await offer.isVisible(),'no track at startup');
  await click('btn-options');
  await page.selectOption('#midi-input-select','test');
  await escape();
  await click('btn-tempo');
  await page.uncheck('#count-in-on-play');
  await escape();
  // Save an explicit fretboard preference so an accidental write cannot hide behind a default.
  await click('fretboard-settings');
  await page.selectOption('#fretboard-labels','frets');
  await escape();
  assert.equal(await saved(),'fretboard');
  await load(notation());
  assert(await page.evaluate(()=>s.tracks.length===2 && s.tracks.every(t=>!t.staves[0].tuning?.length)));
  await offered();
  for(const width of [390,320]) {
    await page.setViewportSize({width,height:812});
    await page.waitForFunction(()=>document.getElementById('btn-scores').getBoundingClientRect().bottom<=
      document.getElementById('play-pause-button').getBoundingClientRect().top);
    assert(await offer.evaluate(el=>{
      const panel=el.closest('#fretboard-container').getBoundingClientRect();
      const box=el.getBoundingClientRect(),control=el.querySelector('button'),b=control.getBoundingClientRect();
      return box.left>=panel.left-1 && box.right<=panel.right+1 && box.top>=panel.top-1 && box.bottom<=panel.bottom+1 &&
        b.left>=0 && b.right<=innerWidth && b.top>=0 && b.bottom<=innerHeight &&
        el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1 &&
        control.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
    }),'the prompt fits and the button is reachable at '+width+'px');
  }
  await button.press('Space');
  await temporary();
  await checkKeyboardLayout();
  assert(await page.evaluate(()=>document.activeElement.id==='fretboard-settings' && !s.isPlaying));
  await target(60);
  await click('fretboard-next');
  await target(62);
  await click('fretboard-previous');
  await target(60);
  await choose('fretboard');
  await offered();
  await button.press('Enter');
  await temporary();
  const toggle=page.locator('.score-stage #btn-instrument-toggle');
  const close=page.locator('#fretboard-close');
  assert.equal(await page.locator('#static-menu #btn-instrument-toggle').count(),0);
  assert(!await toggle.isVisible());
  await page.setViewportSize({width:844,height:390});
  const scoreHeight=()=>page.locator('.score-stage').evaluate(el=>el.clientHeight);
  const beforeHide=await scoreHeight();
  assert(!await toggle.isVisible());
  await close.press('Space');
  assert(await toggle.evaluate(el=>el===document.activeElement));
  assert.equal(await toggle.textContent(),'Show keyboard');
  assert(!await page.isChecked('#show-fretboard'));
  assert(await scoreHeight()>beforeHide);
  await toggle.press('Enter');
  await page.waitForFunction(()=>document.getElementById('fretboard-container').getBoundingClientRect().bottom<=innerHeight+1);
  assert(!await toggle.isVisible());
  assert(await close.evaluate(el=>el===document.activeElement));
  await temporary();
  await checkKeyboardLayout();
  await page.setViewportSize({width:390,height:812});
  await click('btn-more');
  await page.locator('#more-tempo-label').waitFor();
  assert.match(await page.textContent('#more-tempo-label'),/100% · \d+ BPM/);
  await escape();
  await page.setViewportSize({width:1366,height:850});
  assert(!await toggle.isVisible());
  // Saving an unrelated display choice must not accidentally persist the temporary view.
  await click('btn-display');
  await page.uncheck('#score-auto-scroll');
  await page.uncheck('#show-fretboard');
  await escape();
  assert.equal(await toggle.innerText(),'Show keyboard');
  await toggle.click();
  assert(await page.isChecked('#show-fretboard'));
  await temporary();
  await click('btn-practice');
  await page.selectOption('#practice-track-select','1');
  await escape();
  await offered();
  await button.click();
  await target(67);
  await temporary();

  await load(midi());
  await offered();
  // A matching attachment supplies positions even though the primary MIDI
  // still has no tuning. Removing it should restore the original suggestion.
  const {nativeAlphaTab}=await import('./fretboard-fixtures.js');
  const at=nativeAlphaTab(),settings=new at.Settings(),parser=new at.importer.AlphaTexImporter();
  parser.initFromString('\\tuning E4 B3 G3 D3 A2 E2 . 1.2.4 3.2.4 0.1.4 1.1.4 | 3.1.4 5.1.4 7.1.4 8.1.4 | 7.1.4 5.1.4 3.1.4 1.1.4 | 0.1.4 3.2.4 1.2.4 3.2.4',settings);
  const buffer=Buffer.from(new at.exporter.Gp7Exporter().export(parser.readScore(),settings));
  await page.locator('#fingering-file').setInputFiles({name:'melody.gp',mimeType:'application/octet-stream',buffer});
  await page.waitForSelector('#fretboard-content .fretboard-marker-target');
  assert(!await offer.isVisible());
  await click('btn-scores');
  await click('fingering-tools-button');
  await click('fingering-remove');
  await escape();
  await offered();
  await click('play-pause-button');
  await page.waitForFunction(()=>s.isPlaying && s.trainer.results?.missed>0);
  const before=await page.evaluate(()=>({tick:s.tickPosition,missed:s.trainer.results.missed}));
  await button.click();
  await temporary();
  await page.waitForFunction(old=>s.isPlaying && s.tickPosition>old.tick && s.trainer.results.missed>=old.missed,before);
  await click('stop-button');
  // Reset completes in the native worker. Wait needs the first beat's position.
  await page.waitForFunction(()=>!s.isPlaying && Math.abs(s.tickPosition-s.expectedEvents[0].startTick)<=2);
  await click('btn-practice');
  await page.check('[name=practice-mode][value=wait]');
  await escape();
  await click('play-pause-button');
  await page.waitForFunction(()=>s.waitTrainer.phase==='waiting');
  await target(60);
  await page.evaluate(()=>send(0x90,61));
  await keyboard.locator('[data-midi="61"][data-state="wrong"]').waitFor();
  await page.evaluate(()=>{send(0x80,61);send(0x90,60);});
  await target(62);
  assert(await page.evaluate(()=>s.waitTrainer.results.correct===1 && s.waitTrainer.results.wrong===1));
  await page.evaluate(()=>send(0x80,60));
  await click('stop-button');
  await temporary();

  const guitar='assets/demos/first-notes.gp';
  await load(guitar);
  await page.waitForSelector('#fretboard-content svg');
  assert.equal(await page.locator('#fretboard-content .fretboard-string').count(),6);
  assert(!await offer.isVisible());
  assert.equal(await instrument.inputValue(),'fretboard');
  await choose('keyboard');
  assert.equal(await saved(),'keyboard');
  await checkKeyboardLayout();
  const resize=page.locator('#fretboard-container .panel-resizer');
  const startHeight=await keyboard.evaluate(el=>el.clientHeight);
  await resize.press('ArrowUp');
  assert.equal(await keyboard.evaluate(el=>el.clientHeight),startHeight+10);
  await checkKeyboardLayout();
  await resize.press('Home');
  await page.reload();
  await init();
  await load(guitar);
  await keyboard.waitFor();
  assert.equal(await instrument.inputValue(),'keyboard');
  assert.equal(await page.locator('#track-keyboard-note').evaluate(el=>el.hidden),true);
  assert(!await offer.isVisible());
  await choose('fretboard');
  await load(notation());
  await offered();
  await button.click();
  await temporary();
  await click('fretboard-settings');
  await click('keep-keyboard');
  assert.equal(await saved(),'keyboard');
  assert(!await page.isVisible('#track-keyboard-note'));
  assert.equal(await page.evaluate(()=>document.activeElement.id),'instrument-view');
  await escape();
  await load(guitar);
  await keyboard.waitFor();
  assert.equal(await instrument.inputValue(),'keyboard');

  await page.setViewportSize({width:667,height:375});
  await click('fretboard-close');
  assert.equal(await toggle.textContent(),'Show keyboard');
  await page.reload();
  await toggle.waitFor();
  assert.equal(await toggle.textContent(),'Show keyboard');
  await toggle.click();
  await keyboard.waitFor();
  await choose('fretboard');
  assert(!await toggle.isVisible());
  await close.click();
  assert.equal(await toggle.innerText(),'Show fretboard');
  await toggle.click();
  await page.waitForSelector('#fretboard-content svg');
}

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page=await browser.newPage({viewport:{width:1366,height:850}}),errors=[];
    page.setDefaultTimeout(9000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const input={id:'test',state:'connected',name:'Test',type:'input',manufacturer:'Test',
        addEventListener(_,cb){this.cb=cb;},removeEventListener(){},async close(){}};
      window.send=(type,pitch)=>input.cb({data:new Uint8Array([type,pitch,100]),timeStamp:performance.now()});
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    await checkOffer(page);
    assert.deepEqual(errors,[]);
    console.log('PASS keyboard offer, mobile layout, track and score scope, playback, Wait feedback and stored choice');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
