// Run in Chrome against a generated MIDI and matching notation + TAB.
// No recordings, private sheet music, Audiveris installation or MIDI device required.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

async function fixture(page) {
  const track=[];
  for (const pitch of [60,62,64,65]) track.push(0,144,pitch,90,96,128,pitch,0);
  track.push(0,255,47,0);
  const buffer=Buffer.concat([Buffer.from('MThd'),Buffer.from([0,0,0,6,0,0,0,1,0,96]),
    Buffer.from('MTrk'),Buffer.from([0,0,0,track.length,...track])]);
  const midi={name:'spacing.mid',mimeType:'audio/midi',buffer};
  const systems=[80,200].flatMap((top,i)=>Array.from({length:5+i},(_,j)=>'M20 '+(top+8*j)+'h560'));
  const heads=[153,197,245,294].map((x,i)=>{
    const y=92-i*4;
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
    await page.evaluate(async()=>{window.s=(await import('/js/app-state.js')).AppState;});
    await page.waitForFunction(()=>s.ui.playerStatus.includes('Choose'));
    await el('#score-file-input').setInputFiles(midi);
    await page.waitForFunction(()=>s.playerReady && !document.getElementById('pdf-attach').disabled);
    await el('#pdf-file').setInputFiles(pdf);
    await el('#pdf-find').click();
    await el('#pdf-use-score').click();
    await el('#midi-input-select').evaluate(n=>{n.value='demo';n.dispatchEvent(new Event('change'));});
    await el('[name=practice-mode][value=wait]').evaluate(n=>n.click());
    await el('#count-in-on-play').evaluate(n=>{if(n.checked)n.click();});
    await el('#play-pause-button').click();
    await page.waitForFunction(()=>s.waitTrainer?.phase==='waiting');
    for (const n of [60,62,64]) {
      await page.evaluate(pitch=>note(pitch),n);
      await page.waitForFunction(n=>s.waitTrainer?.currentEvent?.pitches[0]!==n,n);
    }
    // The last beat belongs near 49% of the measure. Timing alone puts it at 75–100%.
    const mark='.pdf-box .pdf-beat-mark.live';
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
    assert.equal(await el('.pdf-note-cursor').count(),0);
    assert.equal(await el('#pdf-show-notes').isChecked(),false);
    assert.deepEqual(errors,[]);
    console.log('Passed automatic beat placement, retained feedback, TAB exclusion and phone resize in Wait.');
  } finally { await browser.close(); server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
