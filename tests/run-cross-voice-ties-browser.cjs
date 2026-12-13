// Synthetic MusicXML only. Run with Node, Chrome and Playwright.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

function fixture({reverse=true,mode='both',mixed=true,voice='1',restDuration=2,extra='',staff=1}={}) {
  const rest=n=>'<note><rest/><duration>'+restDuration+'</duration><voice>'+n+'</voice><type>half</type></note>';
  const note=(step,v,tie='',chord='')=>'<note>'+chord+'<pitch><step>'+step+'</step><octave>4</octave></pitch><duration>2</duration>'+
    (tie && mode!=='notation' ? '<tie type="'+tie+'"/>' : '')+
    '<voice>'+v+'</voice><type>half</type><staff>'+(v==='2'?staff:1)+'</staff>'+
    (tie && mode!=='sound' ? '<notations><tied type="'+tie+'"/></notations>' : '')+'</note>';
  const start=note('C','2',mode==='stop' || mode==='neither'?'':'start')+rest('2');
  const stop=rest(voice)+note('C',voice,mode==='start' || mode==='neither'?'':'stop')+
    (mixed?note('E',voice,'','<chord/>'):'')+extra;
  return '<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>'+
    '<part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>'+
    (reverse?stop:start)+'<backup><duration>'+(2+restDuration)+'</duration></backup>'+(reverse?start:stop)+'</measure>'+
    '<measure number="2">'+note('C','1')+rest('1')+'</measure></part></score-partwise>';
}

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.evaluate(async()=>{
      window.s=(await import('/js/app-state.js')).AppState;
      const {readCrossVoiceTies}=await import('/js/musicxml-repair.js');
      window.read=xml=>readCrossVoiceTies(new DOMParser().parseFromString(xml,'application/xml').documentElement);
    });
    await page.waitForFunction(()=>s.ui.playerStatus.includes('Choose'));
    const unison='<note><chord/><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>half</type></note>';
    for (const xml of [fixture({extra:unison}),fixture({voice:'2'}),fixture({staff:2}),
        fixture({mode:'start'}),fixture({mode:'stop'}),fixture({restDuration:1}),
        fixture().replace('tied type="stop"','tied type="stop" number="2"'),
        fixture().replace('tie type="start"','tie type="start" time-only="1"'),
        fixture().replace('<step>C</step>','<step>D</step>')]) {
      assert.deepEqual(await page.evaluate(xml=>read(xml),xml),[]);
    }
    const expected=[[0,[60]],[1920,[64]],[3840,[60]]];
    for (const [i,options] of [{},{reverse:false},{mode:'sound'},{mode:'notation',mixed:false},{mode:'neither'}].entries()) {
      const xml=fixture(options),name='tie-'+i+'.musicxml';
      const tied=options.mode!=='neither';
      assert.equal(await page.evaluate(xml=>read(xml).length,xml),tied?1:0);
      await page.locator('#score-file-input').setInputFiles({name,mimeType:'application/xml',buffer:Buffer.from(xml)});
      await page.waitForFunction(name=>s.playerReady && s.currentScoreFile?.fileName===name,name);
      const actual=await page.evaluate(async()=>{
        const {WaitSession}=await import('/js/wait-session.js');
        const {RealtimeSession}=await import('/js/realtime-session.js');
        const events=s.expectedEvents;
        const wait=new WaitSession(events),live=new RealtimeSession(events);
        live.started=true;
        live.finish();
        for(const [index,event] of events.entries()) for (const midi of event.pitches)
          wait.noteOn(index,{type:'note-on',midi,channel:1,at:event.startTimeMs});
        return {starts:events.map(e=>[e.startTick,e.pitches]),correct:wait.stats().correct,missed:live.stats().missed,
          first:events[0].notes[0].durationTicks};
      });
      const starts=!tied?[[0,[60]],[1920,[60,64]],[3840,[60]]]:options.mixed===false?[expected[0],expected[2]]:expected;
      const count=starts.flatMap(e=>e[1]).length;
      assert.deepEqual(actual,{starts,correct:count,missed:count,first:tied?3840:1920});
    }
    assert.deepEqual(errors,[]);
    console.log('Passed cross-voice ties in both XML orders, partial chords, plain reattacks and ambiguous sources.');
  } finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
