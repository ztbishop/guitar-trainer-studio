const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE||'playwright'),{createAppServer}=require('../local-web-server.cjs'),at=require('../assets/vendor/alphatab/alphaTab.js'),assert=require('node:assert/strict'),fs=require('node:fs');
const long=Boolean(process.env.GTS_LONG_EXPLANATION),duration=long?366:16,musicTime=long?82:1.2,gapTime=long?179.8:4.2,outroTime=long?350:14.3;
function wav(){const b=Buffer.alloc(44+8000*2*duration);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40);return b;}
(async()=>{
 const {intervalLesson}=await import('./lesson-import-interval-fixture.js'),settings=new at.Settings(),p=new at.importer.AlphaTexImporter();p.initFromString('\\tempo 120 . r.1 | 0.6.1 | r.1 | 2.6.1 | r.1 | 3.6.1 | r.1',settings);const bytes=Buffer.from(new at.exporter.Gp7Exporter().export(p.readScore(),settings)),original=intervalLesson({local:true,scoreBytes:bytes}),{timingPlan,...rest}=original;
 if(long){const from=[0,1,3,4,5,6,8,10,11,13,14],to=[0,81,90.28159100000042,100,190,206,212,218,220,226,340],map=t=>to[from.indexOf(t)];for(const v of timingPlan.musicalVisits){v.startSeconds=map(v.startSeconds);v.endSeconds=map(v.endSeconds);for(const a of v.anchors)a.seconds=map(a.seconds);}for(const v of timingPlan.intervals){v.startSeconds=map(v.startSeconds);v.endSeconds=map(v.endSeconds);}}
 const draft={format:'draft-recording-timing',version:1,scoreSha256:timingPlan.scoreSha256,recordingId:original.recording.id,originalPlaybackOrder:timingPlan.originalPlaybackOrder,originalTimingText:'[[0,0],[1,13]]',matchingEvidence:{lesson:'review acknowledgement and explanation seek'},candidatePlan:structuredClone(timingPlan),unresolved:[{originalVisit:null,reason:'Trainer timing check: Explanation timing: Invalid After boundary fields.'}]},payload={...rest,version:5,draftTiming:draft};
 const server=createAppServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser,page;const errors=[],trace=[];const record=async label=>{const state=await page.evaluate(()=>({time:window.media.currentTime,paused:window.media.paused,playing:s.isPlaying,ready:s.playerReady,mode:s.mode,editing:s.media.editing,preview:s.media.preview,tick:s.tickPosition,button:document.querySelector('#play-pause-button').textContent,status:document.querySelector('#media-action-status').textContent}));trace.push({label,...state});console.log(label,JSON.stringify(state));};
 try{
 browser=await chromium.launch({headless:true,channel:'chrome'});page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForSelector('#lesson-import-dialog',{state:'attached'});await page.evaluate(async()=>{window.s=(await import('./js/app-state.js')).AppState;window.host=await import('./js/alphatab-host.js');window.media=document.querySelector('#media-audio');});
 await page.evaluate(payload=>window.postMessage({type:'gts-lesson-offer',id:'review-playback',payload},location.origin),payload);await page.waitForFunction(()=>document.querySelector('#lesson-import-dialog').open);await page.locator('#lesson-recording-file').setInputFiles(process.env.GTS_VIDEO?{name:'review.webm',mimeType:'video/webm',buffer:await require('./review-video.cjs')(page,duration)}:{name:'review.wav',mimeType:'audio/wav',buffer:wav()});await page.getByRole('button',{name:'Import lesson',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('#lesson-import-dialog').open);await page.locator('#media-draft-timing').waitFor();if(process.env.GTS_VIDEO)await page.evaluate(()=>window.media=document.querySelector('#media-video'));
 if(!process.env.GTS_BASELINE_TRANSPORT){assert(await page.locator('#media-draft-clear-notices').isVisible(),'Acknowledgement must be visible next to acceptance');assert(await page.locator('#media-draft-use').isEnabled());const positions=await page.locator('#media-draft-use').evaluate(e=>({accept:e.getBoundingClientRect().toJSON(),clear:document.getElementById('media-draft-clear-notices').getBoundingClientRect().toJSON()}));assert(Math.abs(positions.accept.y-positions.clear.y)<100,'Review actions belong together');await page.locator('#media-draft-clear-notices').click();}
 else{await page.getByText('Add a passage or anchor',{exact:true}).click();await page.locator('#media-draft-clear-notices').click();}
 assert(await page.locator('#media-draft-use').isEnabled());
 if(!process.env.GTS_BASELINE_TRANSPORT){
   if(long){
     const before=await page.locator('#media-draft-json').inputValue();
     await page.waitForFunction(()=>parseInt(document.querySelector('#media-draft-zoom').textContent,10)>200);
     const chart=await page.locator('#media-draft-timeline').boundingBox();
     for(const slot of ['music:0','music:3']){
       const rect=await page.locator('#media-draft-timeline rect[data-piece="'+slot+'"]').boundingBox();
       assert(rect.x>=chart.x && rect.x+rect.width<=chart.x+chart.width,'Both music edges fit on opening');
     }
     const first=page.locator('#media-draft-timeline path[data-piece="music:0"]').first();
     const width=(await first.boundingBox()).width;
     await page.locator('#media-draft-fit-recording').click();
     assert.equal(await page.locator('#media-draft-zoom').innerText(),'100%');
     assert(Math.abs((await first.boundingBox()).width-width)<1,'Zoom keeps handles at a usable size');
     await page.locator('#media-draft-fit-music').click();
     assert.equal(await page.locator('#media-draft-json').inputValue(),before);
   }
   const advanced=page.locator('#media-draft-json').locator('..');await advanced.locator('summary').click();
   const invalid={candidatePlan:structuredClone(timingPlan),unresolved:draft.unresolved};invalid.candidatePlan.intervals[2].boundary.after={visit:999};
   await page.locator('#media-draft-json').fill(JSON.stringify(invalid));await page.locator('#media-draft-preview').click();await page.locator('#media-draft-clear-notices').click();assert(await page.locator('#media-draft-use').isEnabled(),'Reviewed playback remains available');assert.match(await page.locator('#media-draft-review-status').textContent(),/Grading is off/i);
   await page.locator('#media-draft-undo').click();await page.locator('#media-draft-undo').click();assert(await page.locator('#media-draft-use').isEnabled());await advanced.locator('summary').click();
   if(process.env.GTS_DRAFT_REVIEW_SCREENSHOT)await page.locator('#media-draft-timing').screenshot({path:process.env.GTS_DRAFT_REVIEW_SCREENSHOT});
 }
 assert.deepEqual(JSON.parse(await page.locator('#media-draft-json').inputValue()).candidatePlan,timingPlan,'Acknowledgement changes no timestamp');await page.locator('#media-draft-use').click();await page.waitForFunction(()=>s.media.preview&&s.media.timingPlan&&!s.media.editing&&s.playerReady);await record('accepted');
 const mode=async value=>page.evaluate(value=>{const e=document.querySelector(`input[name="practice-mode"][value="${value}"]`);e.checked=true;e.dispatchEvent(new Event('change'));},value);
 const seek=async time=>{await page.locator('#media-seek').evaluate((e,time)=>{e.value=String(time);e.dispatchEvent(new Event('input',{bubbles:true}));},time);await page.waitForFunction(time=>Math.abs(window.media.currentTime-time)<.1,time);};
 const play=async label=>{await page.locator('#play-pause-button').click();await page.waitForFunction(()=>s.isPlaying&&!window.media.paused,null,{timeout:4000}).catch(async e=>{await record(label+' failed');throw e;});await record(label);};
 if(process.env.GTS_VIDEO){
   await seek(gapTime);
   const skip=page.locator('#media-video-actions > #media-edit-sync + #media-player-skip-explanation');
   for(const wide of [true,false]){
     await page.locator('#media-wide-timeline').evaluate((box,wide)=>{box.checked=wide;box.dispatchEvent(new Event('change'));},wide);
     await skip.waitFor({state:'visible',timeout:3000});
     const editBox=await page.locator('#media-edit-sync').boundingBox(),skipBox=await skip.boundingBox();
     assert(skipBox.x>=editBox.x+editBox.width-1 && Math.abs(skipBox.y-editBox.y)<5,'Skip to music is directly right of Edit sync');
   }
 }
 await mode('realtime');await seek(musicTime);await play('music play');await page.waitForTimeout(180);await seek(gapTime);await record('running seek into explanation');
 if(await page.locator(process.env.GTS_VIDEO?'#media-video':'#media-audio').evaluate(e=>e.paused))await play('resume explanation');
 await page.waitForFunction(time=>window.media.currentTime>time+.25,gapTime,{timeout:4000});await page.locator('#play-pause-button').click();await page.waitForFunction(()=>!s.isPlaying);await play('pause/resume explanation');
 await page.locator('#stop-button').click();await page.waitForFunction(()=>!s.isPlaying);await seek(gapTime);await play('start from paused explanation');await page.waitForFunction(time=>window.media.currentTime>time+.25,gapTime,{timeout:4000});
 await page.locator('#stop-button').click();await page.waitForFunction(()=>!s.isPlaying);await seek(outroTime);await play('start from trailing gray region');await page.waitForFunction(time=>window.media.currentTime>time+.2,outroTime,{timeout:4000});
 await page.locator('#stop-button').click();await page.waitForFunction(()=>!s.isPlaying);await mode('wait');await seek(gapTime);await page.locator('#play-pause-button').click();await page.waitForFunction(()=>s.waitTrainer.active);assert(await page.locator(process.env.GTS_VIDEO?'#media-video':'#media-audio').evaluate(e=>e.paused&&e.muted));await record('Wait remains intentionally silent');await page.locator('#stop-button').click();await mode('realtime');await seek(gapTime);await play('Realtime resumes after Wait');
 if(process.env.GTS_VIDEO)for(const time of long?[110,179.8,160,189]:[4.1,4.6,4.3,4.8]){
   const slider=page.locator('#media-seek');await slider.scrollIntoViewIfNeeded();const box=await slider.boundingBox();await slider.click({position:{x:8+(box.width-16)*time/duration,y:box.height/2}});const target=Number(await slider.inputValue());
   await page.waitForFunction(time=>Math.abs(window.media.currentTime-time)<.3,target,{timeout:4000});await page.waitForFunction(time=>window.media.currentTime>time+.25,target,{timeout:4000});await record('gray slider click '+time);
 }
 // Reproduce the observed terminal read error independently of a private URL.
 await page.evaluate(()=>{Object.defineProperty(media,'error',{configurable:true,value:{code:2,message:'Synthetic read fault'}});Object.defineProperty(media,'seeking',{configurable:true,value:true});media.dispatchEvent(new Event('error'));});
 await page.waitForFunction(()=>!s.isPlaying);await page.locator('#media-reload-recording').waitFor({state:'visible'});assert.match(await page.locator('#media-recording-recovery').textContent(),/read.*data/);await record('terminal read error pauses native transport');
 const failedTime=await page.evaluate(()=>media.currentTime);
 await page.locator('#play-pause-button').click();await page.waitForTimeout(150);assert(await page.evaluate(()=>!s.isPlaying&&media.paused),'A failed Play retry must leave transport paused');
 await page.locator('#media-seek').evaluate((e,time)=>{e.value=String(time);e.dispatchEvent(new Event('input',{bubbles:true}));},gapTime);assert(await page.locator('#media-recording-recovery').isVisible(),'Seeking must not dismiss an unresolved recording failure');
 await page.evaluate(()=>{delete media.error;delete media.seeking;});await page.locator('#media-reload-recording').click();await page.waitForFunction(()=>document.querySelector('#media-recording-recovery').hidden,null,{timeout:10000});
 assert(await page.evaluate(()=>media.paused&&!s.isPlaying),'Reload never autoplays');assert(Math.abs(await page.evaluate(()=>media.currentTime)-failedTime)<.05,'Reload keeps recording position');await record('explicit reload retains paused playhead');await play('play after read-error recovery');await page.waitForFunction(time=>media.currentTime>time+.25,failedTime,{timeout:4000});
 assert.deepEqual(await page.evaluate(()=>[...s.currentScoreFile.bytes]),[...bytes]);assert.deepEqual(await page.evaluate(()=>s.media.timingPlan.plan),timingPlan);assert.deepEqual(errors,[]);console.log('PASS draft review visibility, unchanged timing checks, accepted explanation seeks, restart, outro and Wait isolation');
 }catch(e){if(page)await record('failure');console.error(e);process.exitCode=1;}
 finally{if(process.env.GTS_DRAFT_REVIEW_OUT)fs.writeFileSync(process.env.GTS_DRAFT_REVIEW_OUT,JSON.stringify({pass:!process.exitCode,trace,errors},null,2));await browser?.close();await new Promise(r=>server.close(r));}
})();
