// Real stock renderer, print and GPIF round-trip through Trainer's file input.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');
const {tapProbe,witness}=require('./right-hand-tap-fixtures.cjs');
const probe=tapProbe(),{at}=probe;

function valley() {
  const parser=new at.importer.AlphaTexImporter();
  parser.initFromString('. 15.1.2 -.1.2',new at.Settings());
  const score=parser.readScore(),[first,second]=score.tracks[0].staves[0].bars[0].voices[0].beats.map(b=>b.notes[0]);
  for(const [note,x,y] of [[first,0,0],[first,60,2],[second,0,2],[second,15,1]])note.addBendPoint(new at.model.BendPoint(x,y));
  return probe.pack(probe.write(score).replace('BendMiddleValue"><Float>37.5','BendMiddleValue"><Float>12'));
}

(async()=>{
  const server=createAppServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome',headless:true});
    const errors=[],p=await browser.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(15000);
    await p.goto('http://127.0.0.1:'+server.address().port);
    await p.evaluate(async()=>{
      window.host=await import('./js/alphatab-host.js');
      window.state=(await import('./js/app-state.js')).AppState;
      const openForPrint=window.open.bind(window);
      window.open=(...args)=>{const popup=openForPrint(...args);popup.print=()=>{popup.printRequested=true;};return popup;};
    });
    await p.waitForFunction(()=>Boolean(host.getAlphaTabApi()));
    async function load(name,bytes) {
      await p.locator('#score-file-input').setInputFiles({name,mimeType:'application/octet-stream',buffer:Buffer.from(bytes)});
      await p.waitForFunction(name=>state.currentScoreFile?.fileName===name && state.playerReady &&
        host.getAlphaTabApi().boundsLookup?.isFinished,name);
      const saved=await p.evaluate(()=>Array.from(state.currentScoreFile.bytes));
      assert.deepEqual(Buffer.from(saved),Buffer.from(bytes),'retain exact original bytes');
    }
    // A missing midpoint, a duplicated ID or a changed source fret cannot
    // prove the cue. The optional annotation path must leave those alone.
    const mixed=witness(probe,{scope:'pair'});
    const checks=await p.evaluate(async ({bytes,xml})=>{
      const {gpCues}=await import('./js/gp-cues.js');
      const score=alphaTab.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(bytes),new alphaTab.Settings());
      const badFinger=xml.replace(/<Fret>[^<]*<\/Fret>/g,'<Fret>99</Fret>');
      const duplicate=xml.replace(/<Note id="[^"]+">/g,'<Note id="x">');
      return [xml,badFinger,duplicate].map(value=>gpCues(value,score).length);
    },{bytes:Array.from(mixed.bytes),xml:mixed.xml});
    assert.deepEqual(checks,[1,0,0]);
    const rendered=()=>document.body.textContent.includes('Tap str 1+2');
    await load('mixed.gp',mixed.bytes);
    const tap=await p.evaluate(()=>{
      const api=host.getAlphaTabApi(),beat=state.score.tracks[0].staves[0].bars[0].voices[0].beats[3];
      return {worker:api.renderer.instance.constructor.name,text:beat.text,tap:beat.tap};
    });
    assert.deepEqual(tap,{worker:'AlphaTabWorkerScoreRenderer',text:'Tap str 1+2',tap:false});
    await p.waitForFunction(rendered);
    for(const view of ['tab','notation','both']){
      await p.evaluate(view=>{
        const api=host.getAlphaTabApi();
        state.ui.scoreDisplay=view;
        return new Promise(resolve=>{const off=api.postRenderFinished.on(()=>{off();resolve();});host.applyScoreDisplay();});
      },view);
      await p.waitForFunction(rendered);
    }
    const [print]=await Promise.all([p.waitForEvent('popup'),p.evaluate(()=>host.printScore())]);
    await print.waitForFunction(()=>window.printRequested===true);
    assert(await print.evaluate(rendered),'native print retains tapped strings');
    await print.close();
    await load('same.gp',witness(probe,{scope:'all'}).bytes);
    assert(await p.evaluate(()=>state.score.tracks[0].staves[0].bars[0].voices[0].beats[3].tap),'all strings retain conventional T');
    const source=valley();
    const withoutMiddle=probe.pack(probe.xml(source).replace('<Property name="BendMiddleValue"><Float>12</Float></Property>',''));
    await load('absent.gp',withoutMiddle);
    assert.equal(await p.evaluate(()=>state.score.tracks[0].staves[0].bars[0].voices[0].beats[1].notes[0].bendPoints.length),2);
    await load('continued.gp',source);
    const actual=await p.evaluate(()=>{
      const n=state.score.tracks[0].staves[0].bars[0].voices[0].beats[1].notes[0];
      return {type:n.bendType,shape:n.bendPoints.map(pt=>[pt.offset,pt.value]),groups:state.expectedEvents.length};
    });
    assert.deepEqual(actual,{type:at.model.BendType.Custom,shape:[[0,2],[7.5,0],[7.5,0],[7.5,0],[15,1]],groups:1});
    assert.deepEqual(errors,[]);
    console.log('PASS mixed tapped strings in stock worker, notation, TAB and print, continued release and immutable GP bytes.');
  } finally {await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
