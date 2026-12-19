// Use synthetic MIDI and an isolated profile. Optionally pass the original Clair de Lune MXL path.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

const note=(step,ornament='',prefix='')=>'<note>'+prefix+'<pitch><step>'+step+'</step><octave>4</octave></pitch>'+
  (prefix.includes('grace')?'<type>eighth</type>':'<duration>1</duration><type>quarter</type>')+
  (ornament?'<notations><ornaments>'+ornament+'</ornaments></notations>':'')+'</note>';
const trill='<trill-mark/>';
const xml='<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Test</part-name></score-part></part-list>'+
  '<part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>1</fifths></key>'+
  '<time><beats>4</beats><beat-type>4</beat-type></time></attributes><direction><sound tempo="60"/></direction>'+
  note('D','','<grace/>')+note('E',trill)+note('A','','<chord/>')+
  note('B','','<chord/>').replace('<note>','<note print-object="no">')+
  note('C',trill+'<accidental-mark>flat</accidental-mark>')+note('B',trill)+note('G','<trill-mark trill-step="half"/>')+
  '</measure></part></score-partwise>';

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.GTS_BROWSER_CHANNEL || 'chrome',args:['--mute-audio']});
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const input={id:'ornaments',name:'Ornament test',type:'input',state:'connected',
        addEventListener(_,fn){this.receive=fn;},removeEventListener(){},close(){return Promise.resolve();}};
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
      window.playNotes=(...pitches)=>{
        for(const pitch of pitches)for(const status of [0x90,0x80])
          input.receive({data:new Uint8Array([status,pitch,90]),timeStamp:performance.now()});
      };
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.waitForFunction(()=>document.querySelector('#midi-input-select option[value="ornaments"]'));
    await page.evaluate(async()=>{
      window.s=(await import('/js/app-state.js')).AppState;
      const sel=document.querySelector('#midi-input-select');
      sel.value='ornaments';sel.dispatchEvent(new Event('change'));
      document.querySelector('input[name="practice-mode"][value="wait"]').click();
      document.querySelector('#count-in-on-play').click();
    });
    const picker=page.locator('#score-file-input'),play=page.locator('#play-pause-button'),stop=page.locator('#stop-button');
    await picker.setInputFiles({name:'ornaments.musicxml',mimeType:'application/xml',buffer:Buffer.from(xml)});
    await page.waitForFunction(()=>s.playerReady && s.expectedEvents.length>0);
    assert.deepEqual(await page.evaluate(()=>s.expectedEvents.map(e=>[e.gracePitches??[],e.notes.map(n=>[n.midi,n.trillMidi??null])])),
      [[[62],[[64,66],[69,null]]],[[],[[60,61]]],[[],[[71,72]]],[[],[[67,68]]]]);
    await play.click();
    await page.waitForFunction(()=>s.waitTrainer.phase==='waiting');
    assert.deepEqual(await page.evaluate(()=>{
      // B is optional here, then required as the third written attack.
      playNotes(62,71,64,69,66,64,60,61,60,71,72,71,67);
      const {correct,wrong,pending}=s.waitTrainer.results;
      return [correct,wrong,pending];
    }),[5,0,0]);
    await stop.click();
    await page.evaluate(()=>document.querySelector('input[name="practice-mode"][value="realtime"]').click());
    await play.click();
    await page.waitForFunction(()=>s.isPlaying && !s.countInActive && s.tickPosition>=125);
    assert.deepEqual(await page.evaluate(()=>{
      playNotes(71,64,69,66,64,65);
      const {correct,wrong}=s.trainer.results;
      return [correct,wrong];
    }),[2,1]);
    await stop.click();
    console.log('Passed synthetic MIDI, hidden chord tone, key signature, explicit trill-step, accidental, unmarked chord tone, Wait and Realtime.');
    if(process.argv[2]) {
      await picker.setInputFiles(process.argv[2]);
      await page.waitForFunction(()=>s.playerReady && s.playbackTimeline?.measures.length===72);
      const result=await page.evaluate(async()=>{
        const {WaitSession}=await import('/js/wait-session.js');
        const {RealtimeSession}=await import('/js/realtime-session.js');
        const events=s.expectedEvents,measure=events.filter(e=>e.measureNumber===18);
        const stats=[];
        for (const includeGrace of [false,true]) {
          const wait=new WaitSession(events),live=new RealtimeSession(events);
          live.started=true;
          for (const [index,e] of events.entries()) {
            function press(midi,at) {
              const note={midi,channel:1,at};
              wait.noteOn(index,note);live.noteOn(note,at);
              wait.noteOff(note,index);live.noteOff(note);
            }
            if(includeGrace)for(const pitch of e.gracePitches??[])press(pitch,e.graceStartTimeMs);
            for(const pitch of e.pitches)press(pitch,e.startTimeMs);
          }
          live.finish();
          stats.push([wait.stats().correct,wait.stats().wrong,wait.stats().pending,live.stats().correct,live.stats().wrong,live.stats().missed]);
        }
        return {count:events.length,measure:measure.map(e=>e.pitches.length),stats};
      });
      console.log('Clair de Lune',result);
      const clean=[1491,0,0,1491,0,0];
      assert.deepEqual(result,{count:773,measure:[6,6,6,5,6,6],stats:[clean,clean]});
    }
    assert.deepEqual(errors,[]);
  } finally {await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
