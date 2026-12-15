// Run in Chrome against a generated MIDI and matching notation + TAB.
// No recordings, private sheet music, Audiveris installation or MIDI device required.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

async function fixture(page,tie=false) {
  const track=[];
  for (const pitch of [60,62,64,65]) track.push(0,144,pitch,90,96,128,pitch,0);
  track.push(0,255,47,0);
  const buffer=Buffer.concat([Buffer.from('MThd'),Buffer.from([0,0,0,6,0,0,0,1,0,96]),
    Buffer.from('MTrk'),Buffer.from([0,0,0,track.length,...track])]);
  const midi={name:'spacing.mid',mimeType:'audio/midi',buffer};
  const systems=[80,200].flatMap((top,i)=>Array.from({length:5+i},(_,j)=>'M20 '+(top+8*j)+'h560'));
  const heads=(tie?[153,197,245]:[153,197,245,294]).map((x,i)=>{
    const y=tie && i===1 ? 92 : 92-i*4;
    return '<g transform="translate('+x+' '+y+')"><ellipse rx="5" ry="3.6" transform="rotate(-15)"/>'+
      '<path d="M4 0v-25" stroke="black"/></g>';
  });
  await page.setContent('<style>@page{size:600px 800px;margin:0}body{margin:0}</style><svg width="600" height="280">'+
    '<path stroke="black" fill="none" d="'+systems.join(' ')+' M20 80V240 M580 80V240"/>'+
    heads.join('')+'<text x="315" y="217">0   2   0   1</text></svg>');
  return [midi,{name:'spacing.pdf',mimeType:'application/pdf',buffer:await page.pdf({preferCSSPageSize:true})}];
}

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:880}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const [midi,pdf]=await fixture(page);
    await page.addInitScript(()=>{
      const input={id:'demo',name:'Test guitar',addEventListener(_,fn){this.receive=fn;},removeEventListener(){},close(){}};
      window.note=pitch=>input.receive({data:new Uint8Array([144,pitch,96]),timeStamp:performance.now()});
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    const el=q=>page.locator(q);
    async function loadPair(score=midi,sheet=pdf) {
      await page.evaluate(async()=>{window.s=(await import('/js/app-state.js')).AppState;});
      await page.waitForFunction(()=>s.ui.playerStatus.includes('Choose'));
      await el('#score-file-input').setInputFiles(score);
      await page.waitForFunction(()=>s.playerReady && !document.getElementById('pdf-attach').disabled);
      await el('#pdf-file').setInputFiles(sheet);
    }
    async function tools() {
      if(await el('#scores-panel').isHidden())await el('#btn-scores').click();
      if(await el('#score-pdf-tools').isHidden())await el('[popovertarget=score-pdf-tools]').click();
    }
    const notes=el('#pdf-show-notes'),cursor=el('.pdf-note-cursor');
    async function checkPosition(expected){
      await page.waitForFunction(x=>{
        const mark=document.querySelector('.pdf-note-cursor');
        if(!mark)return false;
        const box=mark.getBoundingClientRect(), paper=mark.closest('.pdf-reading-page').getBoundingClientRect();
        return box.width>0 && Math.abs((box.x+box.width/2-paper.x)*600/paper.width-x)<2;
      },expected,{timeout:6000});
    }
    const mark='.pdf-box .pdf-beat-mark.live';
    async function checkStrip(x,selector=mark) {
      await page.waitForFunction(({x,selector})=>{
        const el=document.querySelector(selector);
        if(!el)return false;
        const r=el.getBoundingClientRect(),paper=el.closest('.pdf-reading-page').getBoundingClientRect();
        const scale=600/paper.width;
        return Math.abs((r.left+r.width/2-paper.left)*scale-x)<2 && Math.abs(r.width*scale-10)<1.5;
      },{x,selector},{timeout:4000});
    }
    const capture=async name=>{
      if(process.env.GTS_PDF_CURSOR_SCREENSHOTS)await page.screenshot({
        path:require('node:path').join(process.env.GTS_PDF_CURSOR_SCREENSHOTS,name+'.png')
      });
    };
    await loadPair();
    await el('#pdf-find').click();
    assert(await notes.isDisabled());
    await el('#pdf-use-score').click();
    assert.match(await el('#pdf-status').innerText(),/Beat markers.*Scores → PDF/);
    await tools();
    assert(await notes.isEnabled());
    assert(!await notes.isChecked());
    const menuActions=el('#score-pdf-tools button:visible');
    assert.deepEqual(await menuActions.evaluateAll(nodes=>nodes.map(b=>b.id)),[
      'pdf-start-marking','pdf-start-order','pdf-resume-positions',
      'pdf-clear-boxes','pdf-clear-notes','pdf-forget','pdf-attach','pdf-cleanup','pdf-create-score',
      'open-pdf-recording','score-print'
    ]);
    assert.equal(await el('#score-pdf-tools #pdf-page, #pdf-marker-controls small:visible').count(),0);
    assert(await el('#pdf-show-beats').getAttribute('aria-description'));
    for(const id of ['clear-boxes','clear-notes','forget'])assert(await el('#pdf-'+id).isVisible());
    assert(await el('#pdf-clear-notes').isDisabled(),'An automatic cursor has no saved positions to clear');
    await notes.check();
    await capture('menu');
    await el('#btn-scores').click();
    await el('#midi-input-select').evaluate(n=>{n.value='demo';n.dispatchEvent(new Event('change'));});
    await el('[name=practice-mode][value=wait]').evaluate(n=>n.click());
    await el('#count-in-on-play').evaluate(n=>{if(n.checked)n.click();});
    await el('#play-pause-button').click();
    await page.waitForFunction(()=>s.waitTrainer?.phase==='waiting');
    await checkPosition(153);
    await checkStrip(153);
    await capture('first');
    for (const [n,x] of [[60,197],[62,245],[64,294]]) {
      await page.evaluate(pitch=>note(pitch),n);
      await page.waitForFunction(n=>s.waitTrainer?.currentEvent?.pitches[0]!==n,n);
      await checkPosition(x);
    }
    // The last beat belongs near 49% of the measure. Timing alone puts it at 75–100%.
    await checkStrip(294);
    await checkStrip(153,'.pdf-beat-mark.correct:not(.live)');
    await page.waitForFunction(q=>{
      const el=document.querySelector(q);
      if (!el) return false;
      const box=el.parentElement.getBoundingClientRect();
      const x=(el.getBoundingClientRect().left-box.left)/box.width;
      return x>.45 && x<.50;
    },mark,{timeout:6000});
    const center=()=>el(mark).evaluate(m=>{
      const box=m.parentElement.getBoundingClientRect(), r=m.getBoundingClientRect();
      return (r.left+r.width/2-box.left)/box.width;
    });
    assert.ok(Math.abs(await center()-.49)<.01);
    const previous=el('.pdf-box .pdf-beat-mark.correct:not(.live)');
    assert.equal(await previous.count(),3);
    assert.ok(await previous.last().evaluate(m=>{
      const box=m.parentElement.getBoundingClientRect();
      return (m.getBoundingClientRect().left-box.left)/box.width<.42;
    }));
    await page.setViewportSize({width:390,height:844});
    await checkStrip(294);
    await checkStrip(153,'.pdf-beat-mark.correct:not(.live)');
    assert.ok(Math.abs(await center()-.49)<.01);
    const shift=await previous.first().evaluate(m=>{
      const box=m.parentElement, active=m.getBoundingClientRect();
      if(!box.classList.contains('current'))return null;
      box.classList.remove('current');
      const other=m.getBoundingClientRect();
      box.classList.add('current');
      return Math.abs(active.left-other.left)+Math.abs(active.right-other.right);
    });
    assert.ok(shift!==null && shift<.1,'The active measure border must not move a matched strip');
    await checkPosition(294);
    await tools();
    const showBeats=el('#pdf-show-beats');
    await showBeats.uncheck();
    await notes.uncheck();
    assert(await el('button.pdf-box.current').isVisible());
    assert.equal(await el('.pdf-beat-mark:visible').count(),0);
    assert.equal(await cursor.count(),0);
    await notes.check();
    await checkPosition(294);
    await el('#pdf-show-boxes').uncheck();
    assert(await showBeats.isDisabled());
    assert(await el(mark).isHidden());
    await checkPosition(294);
    await notes.uncheck();
    assert.equal(await cursor.count(),0);
    await notes.check();
    await checkPosition(294);
    await capture('phone-menu');
    await page.setViewportSize({width:320,height:640});
    assert(await el('#score-pdf-tools').evaluate(menu=>menu.scrollWidth<=menu.clientWidth+1));
    assert(await el('#pdf-clear-controls').evaluate(group=>{
      const [boxes,notes,reset]=[...group.children].map(button=>button.getBoundingClientRect());
      return boxes.top===notes.top && boxes.right<=notes.left && reset.top>=boxes.bottom && reset.bottom<=innerHeight;
    }));
    await capture('small-menu');
    await page.setViewportSize({width:390,height:844});
    await page.keyboard.press('Escape');
    if(await el('#scores-panel').isVisible())await el('#btn-scores').click();
    await capture('phone');
    // Only the preference survives. Reopening rescans the original page.
    await page.reload();
    await loadPair();
    await el('button.pdf-box').waitFor();
    assert(await notes.isChecked());
    assert(!await el('#pdf-show-boxes').isChecked());
    await tools();
    assert.equal(await el('#pdf-resume-positions').innerText(),'Add note positions…');
    assert(await el('#score-pdf-tools').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await el('#pdf-resume-positions').click();
    assert(await el('#pdf-manual').isEnabled());
    assert.equal(await el('#pdf-from-score').innerText(),'Find notes automatically');
    assert(await el('#pdf-cursor-setup').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await el('#pdf-from-score').click();
    const field=name=>el('#pdf-highlight-review [data-field="'+name+'"]');
    await field('summary').waitFor();
    assert.match(await field('summary').innerText(),/Found 4 positions/,'MIDI can use printed staff matches');
    await field('cancel').click();
    await tools();
    assert.equal(await el('#pdf-resume-positions').innerText(),'Add note positions…');
    await el('#pdf-resume-positions').click();
    await el('#pdf-manual').click();
    assert(await field('save').isDisabled());
    await field('picture').click();
    await field('save').click();
    // A saved first note and three deliberately open spots supersede the match.
    await page.setViewportSize({width:1280,height:880});
    await el('#midi-input-select').evaluate(n=>{n.value='demo';n.dispatchEvent(new Event('change'));});
    await el('#play-pause-button').click();
    await page.waitForFunction(()=>s.waitTrainer?.phase==='waiting');
    await checkPosition(300);
    await tools();
    await el('#pdf-show-boxes').check();
    assert(!await showBeats.isChecked(),'Beat feedback choice survives a score reload');
    await showBeats.check();
    await checkStrip(300);
    await notes.uncheck();
    await checkStrip(300);
    await notes.check();
    await el('#btn-scores').click();
    await page.evaluate(()=>note(61));
    await page.evaluate(()=>note(60));
    await page.waitForFunction(()=>s.waitTrainer?.currentEvent?.pitches[0]===62);
    await cursor.waitFor({state:'detached'});
    await checkStrip(300,'.pdf-beat-mark.wrong:not(.live)');
    await el('#play-pause-button').click();
    await checkStrip(300,'.pdf-beat-mark.wrong:not(.live)');
    await tools();
    const grade=await page.evaluate(()=>s.waitTrainer.results);
    await showBeats.uncheck();
    assert.equal(await el('.pdf-beat-mark:visible').count(),0);
    await showBeats.check();
    await checkStrip(300,'.pdf-beat-mark.wrong:not(.live)');
    assert.deepEqual(await page.evaluate(()=>s.waitTrainer.results),grade);
    assert(await el('#pdf-clear-notes').isEnabled());
    await capture('saved-menu');
    page.once('dialog',d=>d.dismiss());
    await el('#pdf-clear-notes').click();
    await tools();
    assert(await el('#pdf-clear-notes').isEnabled());
    assert(await notes.isChecked());
    page.once('dialog',d=>d.accept());
    await el('#pdf-clear-notes').click();
    assert(await el('#pdf-start-marking').isVisible());
    assert(await notes.isEnabled() && !await notes.isChecked());
    assert.equal(await cursor.count(),0);
    await tools();
    assert(await el('#pdf-clear-notes').isDisabled());
    assert(await el('#pdf-clear-boxes').isEnabled());
    assert(await showBeats.isChecked());
    page.once('dialog',d=>d.dismiss());
    await el('#pdf-clear-boxes').click();
    assert.equal(await el('button.pdf-box').count(),1);
    await tools();
    page.once('dialog',d=>d.accept());
    await el('#pdf-clear-boxes').click();
    assert.equal(await el('button.pdf-box').count(),0);
    assert(await showBeats.isDisabled());
    assert(await el('#pdf-show-boxes').isDisabled());
    assert(await el('#pdf-start-marking').isVisible());
    assert(await el('#pdf-toolbar').isHidden());
    assert(await el('#pdf-forget').isDisabled());
    assert.deepEqual(await page.evaluate(()=>s.waitTrainer.results),grade);
    if(await el('#scores-panel').isVisible())await el('#btn-scores').click();
    await page.reload();
    await loadPair();
    await el('#pdf-view .pdf-reading-page canvas').first().waitFor();
    assert(await el('#pdf-toolbar').isHidden(),'Do not prompt to mark a deliberately cleared PDF again');
    await tools();
    await el('#pdf-start-marking').click();
    await el('#pdf-find').waitFor();
    await el('#pdf-find').click();
    await el('#pdf-use-score').click();
    await el('#pdf-view-button').click();
    await el('#pdf-view-menu [data-view="notation"]').click();
    await tools();
    await el('#pdf-start-marking').click();
    await el('#pdf-find').click();
    await el('#pdf-use-score').waitFor();
    await tools();
    page.once('dialog',d=>d.dismiss());
    await el('#pdf-forget').click();
    assert(await el('#pdf-use-score').isVisible(),'Cancel keeps the scan under review');
    page.once('dialog',d=>d.accept());
    await el('#pdf-forget').click();
    assert(await el('#pdf-toolbar').isHidden());
    assert(await el('#pdf-start-marking').isVisible());
    assert(await el('#pdf-forget').isDisabled());
    await capture('cleared-menu');
    await el('#btn-scores').click();
    // Two attacks, a tie destination and a rest. A mismatched printed
    // destination keeps the previous line without adding a practice target.
    const print=await browser.newPage();
    const [,tiedPage]=await fixture(print,true);
    await print.close();
    for(const enabled of [true,false]) for(const tieX of [171,360]){
      const xml='<score-partwise version="4.0"><defaults><page-layout><page-width>600</page-width></page-layout></defaults>'+
        '<part-list><score-part id="P1"><part-name>Guitar '+enabled+'</part-name></score-part></part-list>'+
        '<part id="P1"><measure number="1" width="560"><attributes><divisions>1</divisions>'+
        '<time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>'+
        '<direction><sound tempo="72"/></direction>'+
        '<note default-x="127"><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><tie type="start"/><type>quarter</type><notations><tied type="start"/></notations></note>'+
        '<note default-x="'+tieX+'"><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><tie type="stop"/><type>quarter</type><notations><tied type="stop"/></notations></note>'+
        '<note default-x="219"><pitch><step>E</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type></note>'+
        '<note><rest/><duration>1</duration><type>quarter</type></note></measure></part></score-partwise>';
      await page.reload();
      await loadPair({name:'tie-'+tieX+'.musicxml',mimeType:'application/xml',buffer:Buffer.from(xml)},tiedPage);
      await el('#pdf-find').click();
      await el('#pdf-use-score').click();
      await tools();
      await notes.setChecked(enabled);
      await el('#btn-scores').click();
      await el('[name=practice-mode][value=realtime]').evaluate(n=>n.click());
      await el('#count-in-on-play').evaluate(n=>{if(n.checked)n.click();});
      assert.equal(await page.evaluate(()=>s.expectedEvents.length),2,'A tied head adds no attack');
      if(enabled) await checkPosition(153);
      await el('#play-pause-button').click();
      await checkStrip(153);
      for(const [quarter,x] of [[1,tieX===171?197:153],[2,245],[3,null]]){
        await page.waitForFunction(q=>s.isPlaying && s.tickPosition>(q+.1)*s.playbackTimeline.ticksPerQuarter,quarter,{timeout:7000});
        if(!await notes.isChecked()) await cursor.waitFor({state:'detached',timeout:1000});
        else if (x==null) {
          const rest=el('.pdf-note-cursor.rest.approximate');
          await rest.waitFor({timeout:1000});
          const position=await rest.evaluate(node=>parseFloat(node.style.left)*6);
          assert(position>245 && position<580,'A rest without a matching symbol stays inside the remaining bar');
          await checkStrip(position,mark+'.active.approximate');
          assert.equal(await page.evaluate(()=>s.expectedEvents.length),2,'The rest adds no target');
        } else await checkPosition(x);
        if(x!=null) await checkStrip(x);
        if(quarter===1) {
          assert(await el(mark+'.active').isVisible(),'A tied beat stays neutral');
          if(enabled && tieX!==171) {
            await notes.evaluate(n=>n.click());
            await checkStrip(x);
            assert.equal(await cursor.count(),0);
          }
        }
        assert(await page.evaluate(q=>s.tickPosition<(q+1)*s.playbackTimeline.ticksPerQuarter,quarter));
      }
      await el('#stop-button').click();
      assert.equal(await el('.pdf-note-cursor.rest').count(),0);
    }
    // Count across an opening bar of silence, even with the strip hidden.
    const staff='M20 80h560 M20 88h560 M20 96h560 M20 104h560 M20 112h560 M20 80v32 M300 80v32 M580 80v32';
    const restPage=await browser.newPage();
    await restPage.setContent('<style>@page{size:600px 800px;margin:0}body{margin:0}</style>'+
      '<svg width="600" height="200"><path stroke="black" fill="none" d="'+staff+'"/>'+
      '<rect x="155" y="88" width="10" height="4"/><ellipse cx="355" cy="92" rx="6" ry="4"/></svg>');
    const sheet={...pdf,name:'rest.pdf',buffer:await restPage.pdf({preferCSSPageSize:true})};
    await restPage.close();
    const score='<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part></part-list>'+
      '<part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time>'+
      '<clef><sign>G</sign><line>2</line></clef></attributes><note><rest measure="yes"/><duration>4</duration><type>whole</type></note></measure>'+
      '<measure number="2"><note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><type>whole</type></note></measure></part></score-partwise>';
    await page.reload();
    await loadPair({name:'rest.musicxml',mimeType:'application/xml',buffer:Buffer.from(score)},sheet);
    await el('#pdf-find').click();
    await el('#pdf-use-score').click();
    await tools();
    await notes.check();
    await showBeats.uncheck();
    await el('#btn-scores').click();
    await el('#play-pause-button').click();
    const rest=el('.pdf-note-cursor.rest.approximate');
    await rest.waitFor({timeout:5000});
    const first=await rest.evaluate(node=>parseFloat(node.style.left));
    await page.waitForFunction(()=>s.tickPosition>s.playbackTimeline.ticksPerQuarter*2.5);
    const second=await rest.evaluate(node=>parseFloat(node.style.left));
    assert(first>3 && second>first+10 && second<50);
    assert(await el(mark).isHidden());
    assert.equal(await page.evaluate(()=>s.expectedEvents.length),1);
    await rest.waitFor({state:'detached',timeout:4000});
    assert(await page.evaluate(()=>s.isPlaying && s.tickPosition>=s.playbackTimeline.ticksPerQuarter*4));
    await el('#stop-button').click();
    assert.deepEqual(errors,[]);
    console.log('Passed automatic beat and note cursors over notation + TAB, Wait, resize, independent toggles, reopen, saved gaps, Realtime ties and rests.');
  } finally { await browser.close(); server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
