const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
(async()=>{
  const {nativeAlphaTab}=await import('./fretboard-fixtures.js');
  const at=nativeAlphaTab(), settings=new at.Settings(), parser=new at.importer.AlphaTexImporter();
  const measure='0.1.8 2.1.8 3.1.4 5.1.4 7.1.4';
  parser.initFromString('\\title "Spacing comparison" . '+Array(24).fill(measure).join(' | '),settings);
  const score=parser.readScore();
  score.tracks[0].systemsLayout=Array(6).fill(4);
  const bytes=Buffer.from(new at.exporter.Gp7Exporter().export(score,settings));
  const server=createAppServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome'});
    const page=await browser.newPage({viewport:{width:1280,height:900}});
    await page.goto('http://127.0.0.1:'+server.address().port);
    page.on('pageerror',error=>console.error(error.message));
    await page.evaluate(async()=>{window.host=await import('./js/alphatab-host.js');});
    await page.waitForFunction(()=>Boolean(host.getAlphaTabApi()));
    await page.evaluate(async()=>{
      window.api=host.getAlphaTabApi();
      window.state=(await import('./js/app-state.js')).AppState; window.renders=0;
      api.postRenderFinished.on(()=>renders++);
    });
    await page.locator('#score-file-input').setInputFiles({name:'spacing.gp',mimeType:'application/octet-stream',buffer:bytes});
    await page.waitForFunction(()=>state.playerReady && api.boundsLookup?.isFinished && api.score?.masterBars.length===24);
    async function select(id,value){
      const field=page.locator('#'+id);
      if(await field.inputValue()===value)return;
      const before=await page.evaluate(()=>renders);
      await field.selectOption(value,{force:true});
      await page.waitForFunction(n=>renders>n && api.boundsLookup?.isFinished,before);
    }
    for(const layout of ['fit','file','single']){
      await select('score-layout',layout);
      const selector=page.locator('#note-spacing');
      assert.equal(await selector.isDisabled(),false);
      const results=[];
      for(const spacing of ['compact','normal','roomy']){
        await select('note-spacing',spacing);
        await page.waitForTimeout(150);
        const measured=await page.evaluate(()=>{
          const bars=api.score.tracks[0].staves[0].bars;
          const positions=bars.map(b=>b.voices[0].beats.map(e=>api.boundsLookup.findBeat(e).onNotesX));
          const firstLine=positions.findIndex((p,i)=>i && p[0]<=positions[i-1][0]);
          return {bars:firstLine===-1?bars.length:firstLine,beatSpan:Math.round(positions[0].at(-1)-positions[0][0]),layout:api.settings.display.layoutMode};
        });
        results.push(measured);
        console.log(layout,spacing,measured);
        if(layout==='file')assert.equal(measured.bars,4);
      }
      const [compact,normal,roomy]=results;
      if(layout==='fit')assert(compact.bars>normal.bars && normal.bars>roomy.bars);
      if(layout!=='fit')assert(compact.beatSpan<normal.beatSpan && normal.beatSpan<roomy.beatSpan);
    }
    await select('score-layout','file');
    const groups=()=>api.score.tracks[0].staves[0].bars.map(b=>
      api.boundsLookup.findBeat(b.voices[0].beats[0]).barBounds.masterBarBounds
    ).filter(b=>b.isFirstOfLine).map(b=>b.index);
    async function loadFixture(input,expected){
      await page.evaluate(()=>{window.oldBounds=api.boundsLookup;window.oldScore=api.score});
      await page.locator('#score-file-input').setInputFiles(input);
      await page.waitForFunction(()=>{window.api=host.getAlphaTabApi();return state.playerReady && api.score!==oldScore && api.boundsLookup!==oldBounds && api.boundsLookup?.isFinished && api.boundsLookup.findBeat(api.score.tracks[0].staves[0].bars[0].voices[0].beats[0])?.barBounds.masterBarBounds.index===0;});
      await page.evaluate(()=>api.postRenderFinished.on(()=>renders++));
      assert.deepEqual(await page.evaluate(groups),expected);
    }
    const xmlBars=Array.from({length:9},(_,i)=>'<measure number="'+(i+1)+'">'+
      ([4,7].includes(i)?'<print new-system="yes"/>':'')+
      (i===0?'<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>':'')+
      '<note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>'.repeat(4)+'</measure>').join('');
    const xml='<score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part></part-list><part id="P1">'+xmlBars+'</part></score-partwise>';
    await loadFixture({name:'explicit.musicxml',mimeType:'application/xml',buffer:Buffer.from(xml)},[0,4,7]);
    if(process.env.GTS_BOOK_XML){
      const imported=at.importer.ScoreLoader.loadScoreFromBytes(require('node:fs').readFileSync(process.env.GTS_BOOK_XML),settings);
      const breaks=[...imported.tracks[0].lineBreaks].filter(i=>i>0);
      assert(breaks.length);
      await loadFixture(process.env.GTS_BOOK_XML,[0,...breaks]);
      console.log('MusicXML authored rows verified',breaks.length+1);
      if(process.env.GTS_BOOK_XML_LOOP){
        await page.setViewportSize({width:390,height:760});
        // A measured Book surface may keep its width when only the wrapper resizes.
        await page.waitForFunction(()=>innerWidth===390 && api.boundsLookup?.isFinished);
        assert.deepEqual(await page.evaluate(groups),[0,...breaks]);
        await page.evaluate(()=>{
          const wrapper=document.getElementById('alphatab-wrapper');
          const handler=api.customScrollHandler;
          const onBeat=handler.onBeatCursorUpdating;
          window.musicXmlScroll=[];
          handler.onBeatCursorUpdating=(beat,...args)=>{
            onBeat(beat,...args);
            const bar=beat.barBounds.masterBarBounds;
            musicXmlScroll.push({
              measure:bar.index+1,left:wrapper.scrollLeft,top:wrapper.scrollTop,
              barLeft:bar.visualBounds.x,barRight:bar.visualBounds.x+bar.visualBounds.w,
              paneWidth:wrapper.clientWidth,beatX:beat.onNotesX,
            });
          };
        });
        assert.equal(await page.locator('#note-spacing').inputValue(),'roomy');
        assert.equal(await page.locator('#score-auto-scroll').isChecked(),true);
        async function playLoop(start){
          await page.evaluate(start=>{
            musicXmlScroll.length=0;
            for(const [id,value] of [['practice-loop-start',start],['practice-loop-end',4]]){
              const field=document.getElementById(id);
              field.value=value;
              field.dispatchEvent(new Event('change',{bubbles:true}));
            }
            const enabled=document.getElementById('practice-loop-enabled');
            if(!enabled.checked)enabled.click();
          },start);
          assert.equal(await page.evaluate(()=>api.isLooping),true);
          await page.locator('#play-pause-button').click();
          await page.waitForFunction(start=>musicXmlScroll.some((entry,index)=>
            entry.measure===start && musicXmlScroll[index-1]?.measure===4),start,{timeout:30000});
          await page.locator('#play-pause-button').click();
          await page.waitForFunction(()=>!state.isPlaying);
          const moves=await page.evaluate(()=>musicXmlScroll);
          for(let index=1;index<moves.length;index++){
            const previous=moves[index-1],current=moves[index];
            if(current.measure===previous.measure)assert.deepEqual([current.left,current.top],[previous.left,previous.top]);
          }
          return moves;
        }
        const moves=await playLoop(1);
        const barEntries=moves=>moves.filter((move,index)=>move.measure!==moves[index-1]?.measure);
        const entries=barEntries(moves);
        const [first,second,third,fourth,restart]=entries;
        console.log('MusicXML playback at 390 px',entries);
        assert.deepEqual(entries.slice(0,5).map(move=>move.measure),[1,2,3,4,1]);
        for(const [leading,trailing] of [[first,second],[third,fourth]]){
          assert(trailing.barRight>leading.left+leading.paneWidth,'the next measure needs horizontal room');
          assert(trailing.left>leading.left && trailing.left<=trailing.barLeft &&
            trailing.barLeft<trailing.left+trailing.paneWidth,'pan to the start of the next measure');
          assert.equal(trailing.top,leading.top,'stay on the same line when panning');
        }
        assert(third.left===0 && third.top>second.top,'return left and move down to the next line');
        assert(restart.left===first.left && restart.top===first.top,'restore the loop start on both axes');
        console.log('Measures with beats beyond the right edge',
          [...new Set(moves.filter(move=>move.beatX>move.left+move.paneWidth).map(move=>move.measure))]);
        const midLine=barEntries(await playLoop(2));
        assert.deepEqual(midLine.slice(0,4).map(move=>move.measure),[2,3,4,2]);
        assert(midLine[0].left>0 && midLine[3].left===midLine[0].left && midLine[3].top===midLine[0].top,
          'restore the sideways offset when the loop starts within a line');
        console.log('MusicXML restart at measure 2',midLine[3]);
        await page.setViewportSize({width:1280,height:900});
      }
    }
    {
      // Keep a loop across a line break in the public, synthetic test run.
      score.tracks[0].systemsLayout=[1,4,4,4,4,4,3];
      const demo={name:'book.gp',mimeType:'application/octet-stream',
        buffer:Buffer.from(new at.exporter.Gp7Exporter().export(score,settings))};
      await loadFixture(process.env.GTS_BOOK_GP || demo,process.env.GTS_BOOK_GP ? [0,1,5,9,13,17] : [0,1,5,9,13,17,21]);
      const margins=await page.evaluate(()=>{const row=api.boundsLookup.findBeat(api.score.tracks[0].staves[0].bars[0].voices[0].beats[0]).barBounds.masterBarBounds.staffSystemBounds.realBounds;return [row.x,api.container.width-row.x-row.w];});
      console.log('Short Book row margins',margins);
      assert(margins[0]>=0 && margins[1]>=-1,'short rows stay within the measured score surface');
      await page.setViewportSize({width:620,height:700});
      await page.waitForTimeout(500);
      await page.evaluate(()=>{
        const wrapper=document.getElementById('alphatab-wrapper');
        const follow=api.customScrollHandler;
        window.moves=[];
        const onBeat=follow.onBeatCursorUpdating;
        follow.onBeatCursorUpdating=(beat,...args)=>{
          onBeat(beat,...args);
          const b=beat.barBounds.masterBarBounds;
          moves.push({bar:b.index,left:wrapper.scrollLeft,top:wrapper.scrollTop,line:b.isFirstOfLine});
        };
        const bars=api.score.masterBars;
        const ticks=api.tickCache;
        api.playbackRange={startTick:ticks.getMasterBar(bars[1]).start,endTick:ticks.getMasterBar(bars[6]).start-1};
        api.tickPosition=api.playbackRange.startTick;
        api.isLooping=true;
        api.playbackSpeed=2;
        api.play();
      });
      await page.waitForFunction(()=>moves.some((m,i)=>i && m.bar===1 && moves[i-1].bar===5),null,{timeout:35000});
      const moves=await page.evaluate(()=>{api.pause();return window.moves;});
      const entries=moves.filter((m,i)=>!i || m.bar!==moves[i-1].bar);
      console.log('Playback bar transitions',entries);
      assert(entries.some(m=>m.bar>1 && m.bar<5 && m.left>0),'pan on overflow');
      assert(entries.some(m=>m.bar===5 && m.left===0),'new line starts at left');
      const restart=entries.findIndex((m,i)=>i && m.bar===1 && entries[i-1].bar===5);
      assert(entries[restart].left===0 && entries[restart].top<entries[restart-1].top,'loop returns left and up');
      assert(entries.find(m=>m.bar===5).top>entries.find(m=>m.bar===4).top,'advance down on a new line');
      for(let i=1;i<moves.length;i++)if(moves[i].bar===moves[i-1].bar)assert.equal(moves[i].left,moves[i-1].left);
    }
    score.tracks[0].systemsLayout=[];
    const ungrouped=Buffer.from(new at.exporter.Gp7Exporter().export(score,settings));
    await select('score-layout','file');
    await page.locator('#score-file-input').setInputFiles({name:'ungrouped.gp',mimeType:'application/octet-stream',buffer:ungrouped});
    await page.waitForFunction(()=>{window.api=host.getAlphaTabApi();return api.score?.tracks[0].systemsLayout.length===0 && !document.querySelector('#note-spacing').disabled;});
    assert.equal(await page.locator('#note-spacing').inputValue(),'roomy');
    assert.equal(await page.evaluate(()=>api.settings.display.layoutMode),0);
  } finally {await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
