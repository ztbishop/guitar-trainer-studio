// Exercise the real score, touch targets and transport in a disposable Chrome profile.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');

async function checkOverflow(page) {
  // Each hidden action must occur exactly once in More, including the first pair.
  const actions=[
    ['help','[data-launch-panel="help-popup"]'],
    ['media-sync','[data-open-media-editor]'],
    ['display','[data-launch-panel="display-popup"]'],
    ['audio','[data-launch-panel="audio-popup"]'],
    ['tempo','[data-launch-panel="tempo-popup"]'],
    ['looper','#more-loop-shortcut']
  ];
  const more=page.locator('#btn-more');
  const escape=()=>page.keyboard.press('Escape');
  for(const [width,count] of [[1440,0],[1194,0],[990,0],[989,2],[939,3],[889,4],
    [769,5],[729,6],[621,6],[620,6],[390,6],[320,6],[1194,0]]) {
    await page.setViewportSize({width,height:834});
    await more.waitFor({state:count?'visible':'hidden'});
    const controls=await page.locator('#static-menu button:visible').evaluateAll(items=>items.map(el=>{
      const {left,top,right,bottom,width,height}=el.getBoundingClientRect();
      return {id:el.id,left,top,right,bottom,width,height};
    }));
    for(const b of controls) {
      const context=b.id+' at '+width+'px';
      assert(b.left>=0 && b.right<=width && b.width>=44 && b.height>=44,'touch target '+context);
      assert(controls.every(c=>c===b || b.left>=c.right || b.right<=c.left || b.top>=c.bottom || b.bottom<=c.top),
        'no overlap '+context);
    }
    assert.equal(new Set(controls.map(b=>b.top)).size,width<=620?2:1,'toolbar rows at '+width);
    if(count) {
      await more.press('Enter');
      // CSS sees the new viewport before the browser delivers resize events.
      await page.waitForFunction(n=>[...document.querySelectorAll('#more-popup button')].filter(b=>b.offsetWidth).length===n,count);
    }
    for(const [i,[id,shortcut]] of actions.entries()){
      assert.equal(await page.isVisible('#btn-'+id),i>=count,id+' direct at '+width);
      assert.equal(await page.isVisible('#more-popup '+shortcut),i<count,id+' in More at '+width);
    }
    if(count)await escape();
  }
  // Escape returns to whichever trigger is visible now, even if the panel
  // was opened before the window changed size.
  await page.locator('#btn-audio').press('Enter');
  await page.locator('#audio-popup').waitFor();
  await page.setViewportSize({width:844,height:390});
  await more.waitFor();
  await escape();
  assert(await more.evaluate(el=>el===document.activeElement));
  await more.press('Space');
  await page.locator('#more-popup [data-launch-panel="audio-popup"]').press('Enter');
  await page.locator('#audio-popup').waitFor();
  await page.setViewportSize({width:1194,height:834});
  await more.waitFor({state:'hidden'});
  await escape();
  assert(await page.locator('#btn-audio').evaluate(el=>el===document.activeElement));

  // Without an attached recording, Media Sync opens Load / options as well
  // as the editor. Escape should return to the actual source of that action.
  for(const width of [320,390,1194]) {
    await page.setViewportSize({width,height:834});
    const direct=width===1194;
    const trigger=direct?page.locator('#btn-media-sync'):more;
    if(!direct)await more.press('Enter');
    const open=direct?trigger:page.locator('#more-popup [data-open-media-editor]');
    await open.waitFor();
    await open.press('Enter');
    await page.locator('#media-popup').waitFor();
    const help=await page.locator('#media-options-guide').boundingBox();
    const back=await page.locator('#media-options-back').boundingBox();
    assert(help.x+help.width<=back.x && Math.abs(help.y+help.height/2-back.y-back.height/2)<3,
      'Media Sync help and Back to editor fit in one row at '+width);
    if(!direct)assert(help.width>=44 && help.height>=44,'Media Sync help touch target at '+width);
    await escape();
    assert(await trigger.evaluate(el=>el===document.activeElement),'Media Sync focus at '+width);
    const load=page.getByRole('button',{name:'Load / options',exact:true});
    await load.press('Enter');
    await page.locator('#media-popup').waitFor();
    await escape();
    assert(await load.evaluate(el=>el===document.activeElement),'manual Load / options focus');
    await page.click('#media-close-editor');
  }
}

async function checkTabletTaps(page,checkPause,restored) {
  const tap=selector=>page.locator(selector).tap();
  assert(await page.evaluate(()=>matchMedia('(pointer:coarse) and (hover:none)').matches));
  for(const [width,height,theme] of [
    [834,1194,'light'],[1194,834,'light'],[1024,1366,'soft-light'],[1366,1024,'soft-light'],
    [1032,1376,'dark'],[1376,1032,'dark']
  ]) {
    await page.setViewportSize({width,height});
    const buttons=page.locator('#static-menu button:visible');
    assert(await buttons.evaluateAll(items=>items.every(item=>{
      const r=item.getBoundingClientRect();
      return r.width>=44 && r.height>=44 && r.left>=0 && r.right<=innerWidth &&
        r.top===items[0].getBoundingClientRect().top &&
        item.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    })),'single accessible touch row at '+width);
    if(width===834) {
      await tap('#btn-more');
      const shortcuts=page.locator('#more-popup button:visible');
      assert.equal(await shortcuts.count(),4);
      assert(await shortcuts.evaluateAll(items=>items.every(b=>b.offsetHeight>=44)));
      await tap('#more-popup [data-tool=display]');
    } else {
      assert(await page.isHidden('#btn-more'));
      await tap('#btn-display');
    }
    const preference=page.locator('label:has(#hide-toolbar-on-play)');
    await preference.waitFor();
    assert((await preference.boundingBox()).height>=44);
    await page.selectOption('#appearance',theme);
    await page.touchscreen.tap(width-8,height-12);
    await preference.waitFor({state:'hidden'});
    await page.waitForFunction(expected=>{
      const result=getComputedStyle(document.getElementById('practice-status'));
      return document.documentElement.dataset.appearance===expected &&
        [...document.querySelectorAll('#btn-scores,#pdf-view-button,#btn-practice,#btn-options')].every(button=>{
          const style=getComputedStyle(button);
          return style.backgroundColor===result.backgroundColor && style.color===result.color &&
            style.borderTopColor===result.borderTopColor;
        }) &&
        [...document.querySelectorAll('#stop-button,#btn-tempo,#btn-audio,#btn-display,#btn-media-sync,#btn-help,#btn-more')].every(button=>{
          const style=getComputedStyle(button);
          return style.borderTopColor===result.borderTopColor && style.backgroundColor==='rgba(0, 0, 0, 0)';
        });
    },theme);
    if(theme==='dark')assert.equal(await page.locator('.fullscreen-corners').evaluate(el=>getComputedStyle(el).color),'rgb(244, 248, 253)');
    await tap('#play-pause-button');
    await checkPause();
    await tap('#btn-floating-pause');
    await restored();
    assert(await page.evaluate(()=>!s.isPlaying && !s.countInActive));
  }
  await page.setViewportSize({width:1194,height:834});
}

async function checkPlayback(page) {
  const toolbar=page.locator('#static-menu'),pause=page.locator('#btn-floating-pause');
  const play=page.locator('#play-pause-button'),setting=page.locator('#hide-toolbar-on-play');
  const escape=()=>page.keyboard.press('Escape');
  const checkPause=async()=>{
    await pause.waitFor();
    assert(await toolbar.isHidden());
    assert(await pause.evaluate(button=>{
      const b=button.getBoundingClientRect(),fullscreen=document.getElementById('btn-score-fullscreen').getBoundingClientRect();
      return b.width>=44 && b.height>=44 && b.top>=0 && b.left>=0 && b.bottom<=innerHeight &&
        b.right<=fullscreen.left && button.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
    }),'floating Pause is reachable beside fullscreen');
  };
  const restored=async()=>{
    await toolbar.waitFor();
    assert(await pause.isHidden());
    assert(await play.isVisible());
  };
  const load=async()=>{
    await page.click('#start-demo');
    await page.waitForFunction(async()=>{
      window.s=(await import('/js/app-state.js')).AppState;
      return s.playerReady && s.expectedEvents.length>1;
    });
    // Native track selection can briefly disable transport again after the
    // first playerReady. Keyboard press, unlike tap, does not wait for enabled.
    await play.click({trial:true});
    await restored();
  };

  await load();
  await checkOverflow(page);
  assert(!await setting.isChecked(),'first use');
  await play.tap();
  await page.waitForFunction(()=>s.countInActive);
  await restored();
  await play.tap();
  await page.waitForFunction(()=>!s.countInActive);
  await page.locator('#btn-display').tap();
  await setting.check();
  assert(!await page.isChecked('#fullscreen-on-play'));
  await escape();
  await page.reload();
  await load();
  assert(await setting.isChecked(),'the option survives a reload and score load');
  assert(await page.evaluate(()=>!document.fullscreenElement));
  await checkTabletTaps(page,checkPause,restored);
  const height=()=>page.locator('.score-stage').evaluate(el=>el.clientHeight);
  const before=await height();
  await play.press('Enter');
  await page.waitForFunction(()=>s.countInActive);
  await checkPause();
  assert(await pause.evaluate(el=>el===document.activeElement));
  assert(await height()>before,'hiding the bar makes the score pane taller');
  await page.keyboard.press('Space');
  await restored();
  assert(await play.evaluate(el=>el===document.activeElement));
  assert(await page.evaluate(()=>!s.countInActive && !s.isPlaying));

  await page.click('#btn-tempo');
  await page.uncheck('#count-in-on-play');
  await page.uncheck('#count-in-on-resume');
  await escape();
  await play.tap();
  await page.waitForFunction(()=>s.isPlaying && s.tickPosition>400 && s.trainer.results?.missed>0);
  await checkPause();
  await page.setViewportSize({width:390,height:844});
  await checkPause();
  await pause.tap();
  await restored();
  assert(await page.isVisible('#btn-more'));
  assert(await page.evaluate(()=>!s.isPlaying && s.tickPosition>400 && s.trainer.results.missed>0),
    'Pause keeps position and grades');
  await page.setViewportSize({width:1194,height:834});
  await page.click('#stop-button');
  await page.click('#btn-options');
  await page.selectOption('#midi-input-select','toolbar-test');
  await escape();
  await page.click('#btn-practice');
  await page.check('input[name=practice-mode][value=wait]');
  await escape();
  await play.tap();
  await page.waitForFunction(()=>s.waitTrainer.phase==='waiting');
  await checkPause();
  await page.evaluate(()=>playTarget());
  await page.waitForFunction(()=>s.waitTrainer.phase==='waiting' && s.waitTrainer.currentEventIndex===1);
  await pause.tap();
  await restored();
  assert(await page.evaluate(()=>s.waitTrainer.phase==='paused' && s.waitTrainer.results.correct===1));
  await play.tap();
  await page.waitForFunction(()=>s.waitTrainer.phase==='waiting');
  assert(await page.evaluate(()=>s.waitTrainer.currentEventIndex===1 && s.waitTrainer.results.correct===1));
  await checkPause();
  await pause.tap();
  await restored();
  await page.click('#btn-practice');
  await page.check('input[name=practice-mode][value=realtime]');
  await page.check('#listen-only');
  await escape();
  await page.click('#btn-display');
  await page.check('#fullscreen-on-play');
  await escape();
  await play.tap();
  await page.waitForFunction(()=>s.listenOnly && s.isPlaying && document.fullscreenElement);
  await checkPause();
  await pause.tap();
  await restored();
  assert(await page.evaluate(()=>Boolean(document.fullscreenElement)),'Pause leaves fullscreen intact');
  await page.evaluate(()=>document.exitFullscreen());
  await page.click('#btn-display');
  await page.uncheck('#fullscreen-on-play');
  await escape();
  await page.click('#btn-practice');
  await page.uncheck('#listen-only');
  await escape();

  // A tiny score runs to completion without seeking or mocking the player.
  const midi=Buffer.from('4d546864000000060000000100604d54726b0000001400903c6060803c0000903e6060803e0000ff2f00','hex');
  await page.locator('#score-file-input').setInputFiles({name:'complete.mid',mimeType:'audio/midi',buffer:midi});
  await page.waitForFunction(()=>s.playerReady && s.currentScoreFile?.fileName==='complete.mid');
  await play.tap();
  await checkPause();
  await page.waitForFunction(()=>s.trainer.sessionCompleted && !s.isPlaying);
  await restored();
  await page.click('#btn-display');
  await setting.uncheck();
  await escape();
  await page.reload();
  await page.locator('#fretboard-content svg').waitFor();
  assert(!await setting.isChecked(),'the saved off choice also survives a reload');
}

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.GTS_BROWSER_CHANNEL || 'chrome',headless:true});
    const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:1194,height:834}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(10000);
    await page.addInitScript(()=>{
      const input={id:'toolbar-test',name:'Test MIDI',type:'input',state:'connected',
        addEventListener(_,fn){this.receive=fn;},removeEventListener(){},async close(){}};
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
      window.playTarget=()=>{
        const pitch=s.waitTrainer.currentEvent.notes[0].midi;
        for(const event of [0x90,0x80])input.receive({data:new Uint8Array([event,pitch,96]),timeStamp:performance.now()});
      };
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    await checkPlayback(page);
    assert.deepEqual(errors,[]);
    console.log('PASS icon toolbar, progressive overflow, touch targets, keyboard focus, saved hide option, count-in, Realtime, Wait, fullscreen Listen, Pause and natural completion.');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
