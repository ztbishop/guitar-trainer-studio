// Disposable Chrome session with three independent, in-memory MusicXML parts and simulated MIDI.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

function fixture() {
  // Treble and bass share E4 on beat three. The bass also enters alone on the offbeat.
  const parts=[
    ['Treble','G',2,[['C4',2],['D4',2],['E4',4]]],
    ['Bass','F',4,[['C3',2],[null,1],['F2',1],['E4',2],['G2',2]]],
    ['Backing','G',2,[['C5',8]]]
  ];
  const note=([key,n])=>'<note>'+(key?'<pitch><step>'+key[0]+'</step><octave>'+key[1]+'</octave></pitch>':'<rest/>')+
    '<duration>'+n+'</duration><type>'+({1:'eighth',2:'quarter',4:'half',8:'whole'})[n]+'</type></note>';
  const xml='<score-partwise version="4.0"><part-list>'+parts.map(([name],i)=>
    '<score-part id="P'+i+'"><part-name>'+name+'</part-name><score-instrument id="I'+i+'"><instrument-name>Piano</instrument-name>'+
    '</score-instrument><midi-instrument id="I'+i+'"><midi-channel>'+(i*2+1)+'</midi-channel><midi-program>1</midi-program></midi-instrument></score-part>'
  ).join('')+'</part-list>'+parts.map(([,sign,line,notes],i)=>
    '<part id="P'+i+'"><measure number="1"><attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time>'+
    '<clef><sign>'+sign+'</sign><line>'+line+'</line></clef></attributes><direction><sound tempo="75"/></direction>'+
    notes.map(note).join('')+'</measure></part>').join('')+'</score-partwise>';
  return {name:'two-hands.musicxml',mimeType:'application/xml',buffer:Buffer.from(xml)};
}

(async()=>{
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.GTS_BROWSER_CHANNEL || 'chrome',args:['--mute-audio']});
    const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true}),errors=[];
    page.setDefaultTimeout(12000);
    page.on('pageerror',error=>errors.push(error.message));
    await page.route(/^https?:/,r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await page.addInitScript(()=>{
      const input={id:'parts',name:'Multipart MIDI',type:'input',state:'connected',
        addEventListener(_,fn){this.receive=fn;},removeEventListener(){},close(){return Promise.resolve();}};
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([[input.id,input]])})});
      window.strike=(...pitches)=>{
        for(const pitch of pitches)for(const status of [0x90,0x80])
          input.receive({data:new Uint8Array([status,pitch,90]),timeStamp:performance.now()});
      };
    });
    await page.goto(origin);
    const el=id=>page.locator('#'+id),close=()=>page.keyboard.press('Escape');
    const panel=async name=>{
      await el('btn-more').click();
      await page.locator('[data-launch-panel="'+name+'-popup"]').click();
    };
    const practice=()=>el('btn-practice').click();
    const play=()=>el('play-pause-button').click(),stop=()=>el('stop-button').click();
    await el('btn-options').click();
    await el('midi-input-select').selectOption('parts');
    await close();
    await panel('display');
    await el('highlight-current-measure').check();
    await close();
    assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('gts.practicePreferences')).feedback.highlightCurrentMeasure));
    await el('score-file-input').setInputFiles(fixture());
    await page.waitForFunction(async()=>{
      window.s=(await import('/js/app-state.js')).AppState;
      window.api=(await import('/js/alphatab-host.js')).getAlphaTabApi();
      return s.playerReady && s.expectedEvents.length && api.boundsLookup?.isFinished;
    });
    const events=()=>page.evaluate(()=>s.expectedEvents.map(e=>[e.startTick,e.pitches]));
    const treble=[[0,[60]],[960,[62]],[1920,[64]]];
    assert.deepEqual(await events(),treble);
    assert.deepEqual(await page.evaluate(()=>api.tracks.map(t=>t.index)),[0]);
    assert(await page.evaluate(()=>s.playSelectedTrack && s.playOtherTracks));
    await page.evaluate(()=>{
      const mute=api.changeTrackMute.bind(api);
      window.muted=[];
      api.changeTrackMute=(tracks,value)=>{
        for(const track of tracks)muted[track.index]=value;
        return mute(tracks,value);
      };
    });
    const extra=el('practice-extra-tracks');
    const bass=extra.locator('input[value="1"]');
    const openParts=async()=>{
      await practice();
      if(!await extra.evaluate(node=>node.open))await extra.locator('summary').click();
      assert(await el('practice-popup').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    };
    await openParts();
    assert.equal(await extra.locator('input[value="0"]').count(),0);
    await bass.check();
    assert(await el('filter-score-range').isDisabled() && await el('show-tab-mistakes').isDisabled());
    await el('practice-count-in').locator('summary').click();
    await el('count-in-on-play').uncheck();
    await close();
    const both=[[0,[48,60]],[960,[62]],[1440,[41]],[1920,[64]],[2880,[43]]];
    assert.deepEqual(await events(),both);
    assert.deepEqual(await page.evaluate(()=>s.playbackTrackIds),['2']);
    await page.waitForFunction(()=>api.tracks.length===2 && api.boundsLookup?.isFinished &&
      api.tracks.every(t=>api.boundsLookup.findBeat(t.staves[0].bars[0].voices[0].beats[0])));
    const staves=await page.evaluate(()=>api.tracks.map(t=>({
      index:t.index, y:api.boundsLookup.findBeat(t.staves[0].bars[0].voices[0].beats[0]).realBounds.y
    })));
    assert.deepEqual(staves.map(t=>t.index),[0,1]);
    assert(staves[0].y<staves[1].y,'The selected staves should occupy separate rows on the digital score');
    await panel('display');
    await el('display-tracks').locator('summary').click();
    await el('view-custom-tracks').check();
    assert.equal(await el('display-tracks-summary').textContent(),'Custom');
    const visible=id=>el('custom-track-list').locator('input[value="'+id+'"]');
    for(const id of ['0','1'])assert(await visible(id).isChecked() && await visible(id).isDisabled());
    await visible('2').check();
    await page.waitForFunction(()=>api.tracks.length===3 && api.boundsLookup?.isFinished);
    assert.deepEqual(await events(),both,'Displaying the accompaniment must not add a grading target');
    await el('view-practice-only').check();
    await close();
    await panel('audio');
    await el('play-selected-track-toggle').uncheck();
    assert.deepEqual(await page.evaluate(()=>muted),[true,true,false]);
    await el('play-selected-track-toggle').check();
    await el('play-other-tracks-toggle').uncheck();
    assert.deepEqual(await page.evaluate(()=>muted),[false,false,true]);
    await el('play-other-tracks-toggle').check();
    assert.deepEqual(await page.evaluate(()=>muted),[false,false,false]);
    await close();
    assert.deepEqual(await events(),both,'Mixer choices must not change the graded notes');

    const mode=async value=>{
      await practice();
      await page.locator('input[name="practice-mode"][value="'+value+'"]').check();
      await close();
    };
    const results=()=>page.evaluate(()=>{
      const {correct,wrong,missed,pending,total}=(s.mode==='wait'?s.waitTrainer:s.trainer).results;
      return [correct,wrong,missed,pending,total];
    });
    await el('fretboard-settings').click();
    await el('instrument-view').selectOption('keyboard');
    await close();
    await mode('wait');
    await play();
    await page.waitForFunction(()=>s.waitTrainer.phase==='waiting');
    for(const pitch of [48,60])await page.locator('#practice-keyboard [data-target][data-midi="'+pitch+'"]').waitFor();
    await page.evaluate(()=>strike(60));
    assert.deepEqual(await results(),[1,0,0,5,6]);
    assert.equal(await page.evaluate(()=>s.waitTrainer.currentEvent.startTick),0,'Wait must still require the bass');
    await page.evaluate(()=>strike(48,62,41,64,43));
    assert.deepEqual(await results(),[6,0,0,0,6],'The E4 unison requires one strike');
    await stop();
    await mode('realtime');
    await play();
    for(const [tick,pitches] of both) {
      await page.waitForFunction(t=>s.isPlaying && !s.countInActive && s.tickPosition>t,tick);
      await page.evaluate(notes=>strike(...notes),pitches);
    }
    assert.deepEqual(await results(),[6,0,0,0,6]);
    await stop();

    // Changing the practice set must not carry over the previous attempt's grades.
    await page.setViewportSize({width:390,height:844});
    await mode('wait');
    await play();
    await page.waitForFunction(()=>s.waitTrainer.phase==='waiting');
    await page.evaluate(()=>strike(60));
    await openParts();
    await bass.uncheck();
    await close();
    await page.waitForFunction(()=>api.tracks.length===1 && api.boundsLookup?.isFinished);
    assert.deepEqual(await events(),treble);
    assert.deepEqual(await page.evaluate(()=>s.playbackTrackIds),['1','2']);
    assert(await page.evaluate(()=>!s.waitTrainer.active && !s.isPlaying));
    assert.deepEqual(await results(),[0,0,0,3,3]);
    await mode('realtime');
    await play();
    await page.waitForFunction(()=>s.isPlaying && !s.countInActive && s.tickPosition>0);
    await page.evaluate(()=>strike(60));
    await openParts();
    await bass.check();
    assert(await el('filter-score-range').isDisabled() && await el('show-tab-mistakes').isDisabled());
    await close();
    assert.deepEqual(await events(),both);
    await page.waitForFunction(()=>!s.isPlaying);
    // The current position is retained, so earlier notes may already have passed.
    const [correct,wrong,missed,pending,total]=await results();
    assert.deepEqual([correct,wrong,missed,pending],[0,0,0,total]);
    await page.reload();
    await el('score-file-input').setInputFiles('assets/demos/first-notes.gp');
    await page.waitForFunction(async()=>{
      window.s=(await import('/js/app-state.js')).AppState;
      return s.playerReady && s.expectedEvents.length;
    });
    assert(await el('highlight-current-measure').isChecked(),'Highlighting should follow the browser to a different score');
    assert.deepEqual(await page.evaluate(()=>s.additionalPracticeTrackIds),[]);
    await practice();
    assert(await extra.isHidden(),'A single-track score needs no extra practice checkboxes');
    await close();

    // Restore the saved duet after changing scores, then promote its bass to a solo.
    await el('score-file-input').setInputFiles(fixture());
    await page.waitForFunction(()=>s.playerReady && s.currentScoreFile?.fileName==='two-hands.musicxml');
    assert.deepEqual(await events(),both);
    await openParts();
    assert(await bass.isChecked());
    await el('practice-track-select').selectOption('1');
    assert(await el('filter-score-range').isEnabled() && await el('show-tab-mistakes').isEnabled());
    await close();
    assert.deepEqual(await events(),[[0,[48]],[1440,[41]],[1920,[64]],[2880,[43]]]);
    assert.deepEqual(await page.evaluate(()=>s.additionalPracticeTrackIds),[]);
    await page.reload();
    await el('score-file-input').setInputFiles(fixture());
    await page.waitForFunction(async()=>{
      window.s=(await import('/js/app-state.js')).AppState;
      return s.playerReady && s.expectedEvents.length;
    });
    assert.equal(await el('practice-track-select').inputValue(),'1');
    assert.deepEqual(await page.evaluate(()=>s.additionalPracticeTrackIds),[]);
    console.log('Passed separate treble and bass, offbeat and unison grading, mixer, narrow selection and global measure highlighting.');
    assert.deepEqual(errors,[]);
  } finally {await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
