// SPDX-License-Identifier: AGPL-3.0-or-later
// GTS_PLAYWRIGHT_MODULE can point to an existing local Playwright installation.
const assert = require('node:assert/strict');
const {chromium} = require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer} = require('../local-web-server.cjs');

const row=fret=>['e|-'+fret+'-----|',...'BGDAE'.split('').map(s=>s+'|-------|')].join('\n');
const song='[Intro]\n'+row(0)+'\n[Chorus]\n'+row(2);
const tab={name:'Study.TXT',mimeType:'text/plain',buffer:Buffer.from(song)};
const midi={name:'Study.midi',mimeType:'audio/midi',
  buffer:Buffer.from('4d546864000000060000000100604d54726b000000140090405048804000009042501880420000ff2f00','hex')};

async function run(){
  const server=createAppServer();
  let browser;
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
    const page=await browser.newPage({viewport:{width:1360,height:860}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',async d=>{errors.push(d.message());await d.dismiss();});
    page.setDefaultTimeout(8000);
    await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
    await page.waitForFunction(()=>!document.body.inert);
    await page.evaluate(async()=>{window.gs=(await import('./js/app-state.js')).AppState;});
    const open=async()=>{
      if(!await page.isVisible('#scores-panel'))await page.click('#btn-scores');
      await page.click('#text-tab-open');
      await page.waitForSelector('#text-tab-dialog[open]');
    };
    const apply=async()=>{
      const old=await page.evaluate(()=>gs.currentScoreFile?.fileName);
      await page.click('#tab-apply');
      await page.waitForFunction(old=>gs.playerReady && gs.currentScoreFile?.fileName!==old &&
        !document.querySelector('#text-tab-dialog').open && document.querySelector('#pdf-view .pdf-reading-page'),old);
      assert.equal(await page.evaluate(()=>gs.isPlaying),false);
    };
    const drop=async(target,files)=>{
      await page.locator(target).evaluate((element,items)=>{
        const dataTransfer=new DataTransfer();
        for(const {name,mimeType,data} of items)dataTransfer.items.add(new File([Uint8Array.from(data)],name,{type:mimeType}));
        for(const type of ['dragover','drop'])element.dispatchEvent(new DragEvent(type,{dataTransfer,bubbles:true,cancelable:true}));
      },files.map(f=>({...f,data:[...f.buffer]})));
    };

    assert.match(await page.getAttribute('#score-file-input','accept'),/\.txt\b/);
    await page.setInputFiles('#score-file-input',tab);
    await page.waitForFunction(()=>document.querySelector('#tab-section').options.length===3);
    assert.equal(await page.inputValue('#tab-text'),song);
    await page.selectOption('#tab-section',{index:2});
    await page.click('#tab-preview');
    assert.match(await page.innerText('#tab-strings'),/2/);
    assert.equal(await page.getAttribute('#tab-level','data-level'),'automatic');
    assert.equal(await page.isChecked('#tab-written'),true);
    assert.equal(await page.evaluate(()=>!!gs.score),false);
    await apply();
    assert.match(await page.evaluate(()=>gs.currentScoreFile.fileName),/Chorus/);
    console.log('Open File, section preview and player with PDF passed');

    await open();
    assert.equal(await page.inputValue('#tab-text'),song);
    await page.fill('#tab-text',song+'\n[Unsupported]\n'+row('x'));
    await page.locator('#tab-text').evaluate(t=>t.setSelectionRange(t.value.indexOf('e|'),t.value.indexOf('[Chorus]')));
    await page.click('#tab-lines');
    await page.click('#tab-preview');
    assert.match(await page.innerText('#tab-strings'),/0/);
    await apply();
    assert.match(await page.evaluate(()=>gs.currentScoreFile.fileName),/lines 2-7/i);
    console.log('Reopening and isolating six lines passed');

    await drop('#pdf-view',[tab,midi]);
    await page.click('#tab-keep');
    assert.match(await page.inputValue('#tab-text'),/Unsupported/);
    await page.click('#tab-close');
    await drop('#alphatab-wrapper',[midi,tab]);
    await page.click('#tab-replace');
    await page.waitForSelector('#tab-midi-info');
    await page.selectOption('#tab-section',{index:2});
    await page.click('#tab-preview');
    assert.equal(await page.isChecked('#tab-timed'),true);
    await apply();
    assert.match(await page.evaluate(()=>gs.currentScoreFile.fileName),/MIDI rhythm/);
    console.log('Score and PDF drops, keeping a draft and whole-song MIDI on a passage passed');

    await open();
    await page.click('#tab-clear');
    await page.fill('#tab-text',row(3));
    await drop('#tab-text',[midi]);
    await page.waitForSelector('#tab-midi-info');
    await page.click('#tab-preview');
    assert.equal(await page.isDisabled('#tab-timed'),true);
    assert.equal(await page.isDisabled('#tab-apply'),true);
    await page.check('#tab-original');
    await apply();
    assert.match(await page.evaluate(()=>gs.currentScoreFile.fileName),/\.midi?$/i);
    await page.setInputFiles('#score-file-input',[tab,midi]);
    await page.click('#tab-replace');
    await page.waitForFunction(()=>document.querySelector('#tab-section').options.length===3);
    await page.selectOption('#tab-section','');
    await page.click('#tab-preview');
    assert.equal(await page.isChecked('#tab-timed'),true);
    await page.click('#tab-close');
    assert.match(await page.evaluate(()=>gs.currentScoreFile.fileName),/\.midi?$/i);
    assert.deepEqual(errors,[]);
    console.log('Pasting, MIDI mismatch, original MIDI and paired file picker passed');

    await open();
    await page.click('#tab-clear');
    const lines=['Tuning: see strings','[Intro]','eb|-3b---(3)-5\\3--|',
      ...['Bb','Gb','Db','Ab','Eb'].map(s=>s+'|---------------|'),'| (n) ghost note'];
    await page.locator('#tab-text').evaluate((el,lines)=>{
      el.value=lines.join('\n');
      el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertFromPaste'}));
    },lines);
    assert(await page.isChecked('#tab-written'));
    assert(await page.isDisabled('#tab-original'));
    assert(await page.isDisabled('#tab-timed'));
    assert.match(await page.innerText('#tab-counts'),/3 Wait targets.*\nEb Ab Db Gb Bb Eb/);
    assert(await page.isEnabled('#tab-apply'));
    assert(await page.isVisible('#tab-save-midi'));
    assert.match(await page.getAttribute('#tab-save-midi','download'),/practice\.mid$/);
    await page.fill('#tab-text','editing');
    assert.equal(await page.getAttribute('#tab-save-midi','href'),null);
    assert(await page.isDisabled('#tab-apply'));
    await page.click('#tab-close');
    await page.click('#btn-scores');
    for(const width of [1360,390]){
      await page.setViewportSize({width,height:840});
      assert(await page.locator('[popovertarget="score-library-tools"]').evaluate(button=>{
        const [text,arrow]=[...button.children].map(el=>el.getBoundingClientRect());
        return text.width>0 && arrow.x>=text.right && Math.abs((arrow.top+arrow.bottom)-(text.top+text.bottom))<2;
      }));
    }
    assert.deepEqual(errors,[]);
    console.log('Pasted alternate tuning, generated MIDI and library arrow alignment passed');

    await page.setViewportSize({width:1360,height:860});
    await open();
    await page.click('#tab-clear');
    // The isolated repair preview must not change editor text or score
    // availability, even after switching between two interpretations.
    const bare=row(2).split('\n').map(s=>s.slice(2)).join('\n');
    const whole=[bare,'',bare].join('\n');
    await page.fill('#tab-text',whole);
    await page.click('#tab-preview');
    assert(await page.isVisible('#tab-repair-summary'));
    assert.equal(await page.locator('#tab-repairs').evaluate(el=>el.open),false);
    assert.match(await page.innerText('#tab-repair-summary'),/Add missing opening barlines/);
    assert.equal(await page.inputValue('#tab-text'),whole);
    await page.click('#tab-repair-apply');
    assert.equal(await page.inputValue('#tab-text'),whole.replace(/^-/gm,'|-'));
    await page.click('#tab-undo-correction');
    assert.equal(await page.inputValue('#tab-text'),whole);
    await page.click('#tab-repairs > summary');
    await page.waitForSelector('#tab-repair-apply:enabled');
    assert.equal(await page.inputValue('#tab-text'),whole);
    assert(await page.isDisabled('#tab-apply'));
    assert.match(await page.innerText('#tab-repair-outcome'),/12 lines changed.*Written TAB available/);
    await page.click('#tab-repair-groups summary');
    assert.match(await page.innerText('#tab-repair-groups pre'),/Line 13\n− -------\|\n\+ \|-------\|/);
    await page.click('#tab-repair-apply');
    assert.equal(await page.inputValue('#tab-text'),whole.replace(/^-/gm,'|-'));
    assert.match(await page.innerText('#tab-level'),/Assisted draft/);
    assert(await page.isEnabled('#tab-apply'));
    await page.click('#tab-undo-correction');
    assert.equal(await page.inputValue('#tab-text'),whole);
    assert(await page.isDisabled('#tab-apply'));
    await page.click('#tab-clear');
    const harmonic=row('<7>').replace('-----|','---|');
    await page.fill('#tab-text',harmonic);
    await page.click('#tab-preview');
    assert(await page.isHidden('#tab-repair-summary'));
    assert(await page.isHidden('#tab-repair-apply'));
    assert.match(await page.innerText('#tab-problem-count'),/1 with quick edits/);
    assert.match(await page.innerText('#tab-problem-list'),/touch fret 7/);
    await page.setViewportSize({width:360,height:760});
    await page.click('#tab-repairs > summary');
    const pick=page.locator('#tab-repair-groups select');
    assert.equal(await pick.inputValue(),'-1');
    assert(await page.isDisabled('#tab-repair-apply'));
    await pick.selectOption('0');
    await pick.selectOption('1');
    assert.match(await page.innerText('#tab-repair-groups pre'),/\+ e\|--19---\|/);
    assert(await page.locator('#text-tab-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.click('#tab-repair-cancel');
    assert.equal(await page.inputValue('#tab-text'),harmonic);
    await page.click('#tab-guide-start');
    const guide=page.locator('#tab-guide');
    await guide.getByText('Harmonic pitch 19',{exact:true}).click();
    assert.match(await guide.innerText(),/Whole TAB ready/);
    assert.equal(await page.inputValue('#tab-text'),harmonic);
    await guide.getByText('Back',{exact:true}).click();
    await guide.getByText('Cancel',{exact:true}).click();
    assert.equal(await page.inputValue('#tab-text'),harmonic);
    await page.click('#tab-guide-start');
    await guide.getByText('Harmonic pitch 19',{exact:true}).click();
    await guide.locator('summary').click();
    assert(await page.locator('#text-tab-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await guide.getByText('Apply guided draft',{exact:true}).click();
    assert.equal(await page.inputValue('#tab-text'),harmonic.replace('<7>','-19'));
    assert.equal(await page.inputValue('#tab-import-mode'),'notes');
    assert(await page.isEnabled('#tab-apply'));
    await page.click('#tab-undo-correction');
    assert.equal(await page.inputValue('#tab-import-mode'),'standard');
    assert.equal(await page.inputValue('#tab-text'),harmonic);
    await page.setViewportSize({width:1360,height:860});
    assert(await page.isDisabled('#tab-apply'));
    await page.getByRole('button',{name:'Harmonic pitch 19'}).click();
    assert.equal(await page.inputValue('#tab-text'),harmonic.replace('<7>','-19'));
    assert(await page.isEnabled('#tab-apply'));
    await page.click('#tab-undo-correction');
    assert.equal(await page.inputValue('#tab-text'),harmonic);
    assert(await page.isDisabled('#tab-apply'));
    await page.click('#tab-clear');
    const uncertain=['[Verse]',row('(3)').replace('-----|','---|'),row('(3)').replace('-----|','---|'),'[Chorus]',row('5')].join('\n');
    await page.fill('#tab-text',uncertain);
    await page.click('#tab-preview');
    assert(await page.isHidden('#tab-playable'));
    await page.getByText('Play 3 on all 2 lines',{exact:true}).first().click();
    assert.equal(await page.inputValue('#tab-text'),uncertain.replaceAll('(3)','-3-'));
    assert(await page.isEnabled('#tab-apply'));
    await page.click('#tab-undo-correction');
    assert.equal(await page.inputValue('#tab-text'),uncertain);
    assert(await page.isDisabled('#tab-apply'));
    await page.click('#tab-partial summary');
    await page.click('#tab-playable');
    assert.match(await page.innerText('#tab-level'),/Excluded lines/);
    await page.click('#tab-clear');
    const study=['[Study]',...[...'eBGDAE'].map((s,i)=>s+'|'+
      (i===0?'--4---':i===1?'-29---':'------')+'|'+(i?'-'.repeat(72):'4h6-'.repeat(18))+'|')].join('\n');
    await page.fill('#tab-text',study);
    await page.selectOption('#tab-section',{index:1});
    await page.click('#tab-preview');
    assert.match(await page.innerText('#tab-problem-list'),/Line 3, column 4.*29/);
    assert.equal(await page.getAttribute('#tab-level','data-level'),'required');
    await page.locator('#tab-problem-list button').filter({hasText:'Edit'}).click();
    assert.equal(await page.locator('#tab-text').evaluate(t=>t.value.slice(t.selectionStart,t.selectionEnd)),'29');
    await page.keyboard.type('10');
    assert(await page.isHidden('#tab-level'));
    assert(await page.isDisabled('#tab-apply'));
    await page.click('#tab-preview');
    assert(await page.isEnabled('#tab-apply'));
    assert.equal(await page.inputValue('#tab-section'),'0:7');
    assert.match(await page.innerText('#tab-counts'),/3 measures · 37 Wait targets · 38 notes.*chord.*Split/s);
    await page.click('#tab-adjustment-count');
    const adjustments=page.locator('#tab-adjustment-list');
    assert.equal(await page.getAttribute('#tab-level','data-level'),'warning');
    assert.match(await adjustments.locator('div').first().innerText(),/^Check ·/);
    assert.match(await adjustments.innerText(),/Lines 2–7 · Line 2, column 5.*fret 10.*line 3/s);
    assert.match(await adjustments.innerText(),/Started a new practice measure/);
    assert.equal(await adjustments.getByText('Ignore').count(),0);
    const selection=()=>page.locator('#tab-text').evaluate(t=>t.value.slice(t.selectionStart,t.selectionEnd));
    await adjustments.getByText('Show').first().click();
    assert.equal(await selection(),study.replace('29','10').split('\n').slice(1).join('\n'));
    await adjustments.getByText('Edit').first().click();
    assert.equal(await selection(),'4');
    assert(await page.isEnabled('#tab-apply'));
    for(let i=0;i<2;i++){
      await page.click('#tab-next');
      assert.equal((await page.innerText('#tab-strings')).split('\n')[0],'e|'+'4h6-'.repeat(9)+'|');
    }
    assert.equal(await page.inputValue('#tab-text'),study.replace('29','10'));
    await apply();
    assert.equal(await page.evaluate(()=>gs.playbackTimeline.events.flatMap(e=>
      (e.notes||[]).filter(n=>n.attack&&!n.playbackOnly)).length),38);
    assert.deepEqual(errors,[]);
    console.log('Direct fret correction, chord alignment, split previews and player notes passed');

    await open();
    await page.click('#tab-clear');
    await page.fill('#tab-title','Unison');
    const pair=[...[...'eBGDAE'].map((s,i)=>s+'|'+
      (i===0?'-0-x---x--':i===1?'-5--------':'----------')+'|'),'| x deadnote'].join('\n');
    await page.fill('#tab-text',pair);
    await page.click('#tab-preview');
    if(!await adjustments.isVisible())await page.click('#tab-adjustment-count');
    await page.setViewportSize({width:390,height:850});
    assert(await adjustments.evaluate(el=>el.scrollWidth<=el.clientWidth));
    await page.click('#tab-notation-count');
    const muted=page.locator('#tab-notation-list div').filter({hasText:'Skipped a dead note'});
    await muted.locator('select').selectOption({index:1});
    await muted.getByText('Edit').click();
    assert.equal(await selection(),'x');
    assert.equal(await page.locator('#tab-text').evaluate(t=>t.selectionStart),pair.lastIndexOf('x--'));
    await page.keyboard.type('-');
    assert(await page.isHidden('#tab-adjustments'));
    await page.click('#tab-preview');
    assert.equal(await muted.locator('select').count(),0);
    await page.setViewportSize({width:1360,height:860});
    await apply();
    const pitches=await page.evaluate(()=>gs.playbackTimeline.events.flatMap(e=>
      (e.notes||[]).filter(n=>n.attack&&!n.playbackOnly).map(n=>n.midi)));
    assert.deepEqual(pitches,[64,64]);
    assert.deepEqual(errors,[]);
    console.log('Review, individual edits, narrow layout and written unison passed');

    await open();
    await page.click('#tab-clear');
    await page.fill('#tab-title','Long study');
    const system=[...'eBGDAE'].map((s,i)=>s+'|'+Array(6).fill(i?'---':'-2-').join('|')+'|').join('\n');
    await page.fill('#tab-text',Array(26).fill(system).join('\n'));
    await page.click('#tab-preview');
    await apply();
    assert.equal(await page.evaluate(()=>gs.score.masterBars.length),156);
    assert.equal(await page.evaluate(()=>gs.playbackTimeline.events.filter(e=>
      e.notes?.some(n=>n.attack&&!n.playbackOnly)).length),156);
    assert.deepEqual(errors,[]);
    console.log('All 156 measures reached the player with their attacks');

    await open();
    await page.click('#tab-clear');
    await page.fill('#tab-title','Short strums');
    const strums=[...'DAFCGC'].map((s,i)=>s+'|'+(['-000-','-222-'][i]||'-----')+'|').join('\n');
    await page.fill('#tab-text',strums);
    await page.click('#tab-preview');
    if(!await adjustments.isVisible())await page.click('#tab-adjustment-count');
    const compact=adjustments.locator('div').filter({hasText:'Read adjacent digits'});
    await compact.locator('select').selectOption({index:1});
    await compact.getByText('Edit').click();
    assert.equal(await selection(),'222');
    assert.equal(await page.inputValue('#tab-text'),strums);
    await apply();
    assert.deepEqual(await page.evaluate(()=>gs.playbackTimeline.events.flatMap(e=>
      (e.notes||[]).filter(n=>n.attack&&!n.playbackOnly).map(n=>n.midi)).sort()),[59,59,59,62,62,62]);
    assert.deepEqual(errors,[]);
    console.log('Drop C compact chord review and three separate player attacks passed');

    await open();
    await page.click('#tab-clear');
    await page.fill('#tab-title','Repeat instructions');
    const annotated=[...'eBGDAE'].map((s,i)=>s+'|'+(i?'---':'-2-')+'I'+
      (i?'---':'-3-')+'|'+(i===2?' Play 3 times':'')).join('\n');
    await page.fill('#tab-text',annotated);
    await page.click('#tab-preview');
    if(!await adjustments.isVisible())await page.click('#tab-adjustment-count');
    const dividers=adjustments.locator('div').filter({hasText:'capital I'});
    await dividers.getByText('Edit').click();
    assert.equal(await selection(),'I');
    await page.click('#tab-next');
    assert.equal((await page.innerText('#tab-strings')).split('\n')[0],'e|-3-|');
    assert.equal(await page.inputValue('#tab-text'),annotated);
    await apply();
    assert.equal(await page.evaluate(()=>gs.score.masterBars.length),2);
    assert.deepEqual(await page.evaluate(()=>gs.playbackTimeline.events.flatMap(e=>
      (e.notes||[]).filter(n=>n.attack&&!n.playbackOnly).map(n=>n.midi))),[66,67]);
    assert.deepEqual(errors,[]);
    console.log('Barline review, source preservation and repeat counts excluded from playback passed');

    await open();
    await page.click('#tab-clear');
    await page.fill('#tab-title','Two guitars');
    const guitars='G1--open-D--DADF#AD (low to high)\nG2--standard tuning\nG1\n'+
      row(0).replaceAll('|-','--')+'\nG2\n'+row(0);
    await page.fill('#tab-text',guitars);
    await page.click('#tab-preview');
    assert.match(await page.innerText('#tab-counts'),/Two guitar parts/);
    assert.equal((await page.innerText('#tab-strings')).split('\n')[0],'e|-0-----|');
    if(!await adjustments.isVisible())await page.click('#tab-adjustment-count');
    await adjustments.locator('div').filter({hasText:'Adjusted frets'}).getByText('Edit').click();
    assert.equal(await selection(),'e|-0-----|');
    assert.equal(await page.inputValue('#tab-text'),guitars);
    await apply();
    assert.deepEqual(await page.evaluate(()=>gs.playbackTimeline.events.flatMap(e=>
      (e.notes||[]).filter(n=>n.attack&&!n.playbackOnly).map(n=>n.midi))),[62,64]);
    assert.deepEqual(errors,[]);
    console.log('Two guitar setups, original editable lines and shared player tuning passed');
  } finally {
    await browser?.close();
    server.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
