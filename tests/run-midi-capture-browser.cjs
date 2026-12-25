// Exercise the real recorder controls and Chrome download with synthetic five-string strokes.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage();
    await page.route('http://capture.test/**',async route=>{
      const name=new URL(route.request().url()).pathname;
      if(name==='/'){
        const controls=['start','stop','mark','copy','save','clear','status','report'];
        await route.fulfill({contentType:'text/html',body:controls.map(id=>`<button id="midi-capture-${id}">${id}</button>`).join('')});
      }else if(/^\/js\/[\w-]+\.js$/.test(name)){
        await route.fulfill({path:path.join(__dirname,'..',name)});
      }else await route.abort();
    });
    await page.goto('http://capture.test/');
    const times=await page.evaluate(async()=>{
      const {AppState:s}=await import('/js/app-state.js');
      const c=await import('/js/midi-capture.js');
      const {WaitSession}=await import('/js/wait-session.js');
      const pitches=[45,50,55,59,64];
      const targets=Array.from({length:1000},(_,i)=>({id:'beat-'+i,stringCount:6,
        notes:pitches.map((midi,j)=>({id:i+'-'+j,sourceNoteId:i+'-'+j,midi,string:6-j,fret:5}))}));
      s.mode='wait';s.inputMode='hex-6ch';s.expectedEvents=targets;s.waitChord={mode:'collect',windowMs:175};
      s.heldNoteTolerance='two';c.initMidiCaptureControls();
      const results=[];
      for(const recording of [false,true]){
        const session=new WaitSession(targets,{hex:true,chordWindowMs:175,heldNoteTolerance:'two'});
        let index=0;
        s.waitTrainer={currentEvent:targets[0],phase:'waiting'};
        if(recording)document.querySelector('#midi-capture-start').click();
        const started=performance.now();
        for(let i=0;i<10000;i++){
          const stringIndex=Math.floor(i/2)%5,on=i%2===0;
          const midi=pitches[stringIndex],channel=6-stringIndex;
          const note={type:on?'note-on':'note-off',channel,stringHint:channel,midi,at:started+i*5,
            velocity:on?90:0,raw:[(on?144:128)+channel-1,midi,on?90:0]};
          c.countMidiAttack(note.raw);
          const row=c.captureMidiEvent(note,{accepted:true});
          const outcome=on?session.noteOn(index,note):session.noteOff(note);
          if(outcome?.complete)s.waitTrainer.currentEvent=targets[++index]??null;
          c.captureFeedbackView([],s.waitTrainer);c.captureMidiOutcome(row,outcome);
          if(recording && i===4999){
            document.querySelector('#midi-capture-mark').click();
            s.waitChord={mode:'together',windowMs:150};
          }
        }
        results.push({completed:index,elapsedMs:Math.round(performance.now()-started)});
      }
      return results;
    });
    assert.deepEqual(times.map(t=>t.completed),[1000,1000]);
    const downloadPromise=page.waitForEvent('download');
    await page.locator('#midi-capture-save').click();
    const download=await downloadPromise;
    const text=await readFile(await download.path(),'utf8');
    const report=JSON.parse(text.split('feedback and screenshot snapshots:\n')[1]);
    assert.equal(report.reason,'Capture limit reached');
    assert.equal(report.events.length,10000);
    assert.equal(report.inputSummary.received,5000);
    assert.equal(report.inputSummary.logged,5000);
    assert.equal(report.inputSummary.channels.length,5);
    assert(report.inputSummary.channels.every(c=>c.received===1000 && c.logged===1000));
    assert.equal(report.initialSettings.heldNoteTolerance,'two');
    assert.equal(report.initialSettings.waitChordWindowMs,175);
    assert.equal(report.snapshots[0].afterSequence,5000);
    assert.equal(report.snapshots.at(-1).afterSequence,10000);
    assert.equal(report.snapshots.at(-1).view.target,null);
    for(const [i,row] of report.events.entries()){
      const j=Math.floor(i/2)%5,on=i%2===0;
      assert.equal(row.sequence,i+1);
      assert.deepEqual(row.raw,[(on?144:128)+5-j,[45,50,55,59,64][j],on?90:0]);
      assert.equal(row.waitChordMode,i<5000?'collect':'together');
      assert.equal(row.waitChordWindowMs,i<5000?175:150);
      if(on)assert.equal(row.grading.eventId,'beat-'+Math.floor(i/10));
      else assert.equal(row.noteOnSequence,i);
    }
    console.log({times,bytes:Buffer.byteLength(text),messages:report.events.length});
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
