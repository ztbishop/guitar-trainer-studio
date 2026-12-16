// Isolated Chrome, synthetic silent WAV. Observe the real click output and Tempo button.
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const {createAppServer}=require('../local-web-server.cjs');

function recording() {
  const b=Buffer.alloc(44+44100*2*12);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(44100,24);
  b.writeUInt32LE(88200,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40);return b;
}

(async()=>{
  const server=createAppServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
  try {
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome'});
    const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.locator('#score-file-input').setInputFiles(require('node:path').join(__dirname,'../assets/demos/first-notes.gp'));
    await page.evaluate(async()=>{window.s=(await import('./js/app-state.js')).AppState;});
    await page.waitForFunction(()=>s.playerReady && s.expectedEvents.length && s.playbackTimeline);
    await page.click('#btn-media-sync');
    await page.locator('#media-file').setInputFiles({name:'recording-click.wav',mimeType:'audio/wav',buffer:recording()});
    await page.waitForFunction(()=>s.media.preview && s.playerReady);
    await page.keyboard.press('Escape');
    // Four bars of 4/4, mapped to 1.5–9.5s (a beat every half second).
    for(const [point,time] of [['first','1.5'],['last','9.5']]) {
      await page.locator(`#media-point-list > :${point}-child`).evaluate(control=>control.click());
      await page.locator('#media-point-time').fill(time);
      await page.click('#media-add-point');
    }
    await page.evaluate(()=>{
      window.audio=document.querySelector('#media-audio');
      window.clicks=[];window.pulses=[];
      const button=document.querySelector('#btn-tempo');
      new MutationObserver(()=>{
        if(button.classList.contains('metronome-pulse'))pulses.push(audio.currentTime);
      }).observe(button,{attributes:true,attributeFilter:['class']});
      const outputs=new WeakMap(),connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(target,...args) {
        outputs.set(this,target);
        return connect.call(this,target,...args);
      };
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(when=0,...args) {
        const gain=outputs.get(this);
        const audible=this.context.state==='running' && outputs.get(gain)===this.context.destination &&
          this.buffer.getChannelData(0).some(value=>Math.abs(value)>0.1);
        clicks.push({time:audio.currentTime+Math.max(0,when-this.context.currentTime),gain:audible?gain.gain.value:0});
        return start.call(this,when,...args);
      };
    });
    const change=(selector,value,event='change')=>page.locator(selector).evaluate((control,{value,event})=>{
      if(typeof value==='boolean')control.checked=value;
      else control.value=String(value);
      control.dispatchEvent(new Event(event));
    },{value,event});
    const seek=async time=>{
      await change('#media-seek',time,'input');
      await page.waitForFunction(time=>!audio.seeking && Math.abs(audio.currentTime-time)<0.2,time);
    };
    const through=time=>page.waitForFunction(time=>s.isPlaying && audio.currentTime>=time,time);
    const counts=()=>page.evaluate(()=>[clicks.length,pulses.length]);
    const toggle=()=>page.click('#play-pause-button');
    const pause=async()=>{await toggle();await page.waitForFunction(()=>!s.isPlaying && audio.paused);};
    for(const id of ['on-play','on-resume','after-break'])await change('#count-in-'+id,false);
    await change('#master-volume-number',0);
    await change('#media-volume-number',40);
    await change('#metronome-enabled',true);
    await change('#metronome-volume-percent',50);
    await seek(2.25);await toggle();await through(3.25);await pause();
    assert.deepEqual(await counts(),[0,0],'sync editor preview stays silent');
    await page.click('#media-finish-editing');
    await page.waitForFunction(()=>!s.media.editing && s.playerReady);
    await seek(0.2);await toggle();await through(1);
    assert.deepEqual(await counts(),[0,0],'unmapped intro has no beats');
    await through(3.25);await pause();
    const first=await page.evaluate(()=>({clicks,pulses}));
    assert(first.clicks.length>=3 && first.pulses.length>=3,'music has both sound and a visible pulse with count-ins off');
    assert(first.clicks.every(c=>Math.abs(c.gain-0.2)<1e-5),'50% click × 40% recording, independent of muted synth');
    for(let i=1;i<first.clicks.length;i++) {
      const spacing=first.clicks[i].time-first.clicks[i-1].time;
      assert(Math.abs(spacing-0.5)<0.12,`expected mapped half-second beats, got ${spacing}s`);
    }
    await page.waitForTimeout(650);
    assert.deepEqual(await counts(),[first.clicks.length,first.pulses.length],'Pause stops clicks and visual callbacks');
    await change('#metronome-visual-pulse',false);
    await seek(4.25);await toggle();await through(5.25);
    const [resumed,visual]=await counts();
    assert(resumed>=first.clicks.length+2,'click resumes after a seek');
    assert.equal(visual,first.pulses.length,'visual pulse can be disabled independently');
    await change('#metronome-enabled',false);
    const muted=await counts();
    await through(6.25);
    assert.deepEqual(await counts(),muted,'turning off the metronome stops it during playback');
    await change('#metronome-enabled',true);
    await change('#metronome-visual-pulse',true);
    await through(9.9);
    const outro=await counts();
    assert(outro[0]>muted[0] && outro[1]>muted[1],'enabling mid-play restores both click and pulse');
    await through(10.9);
    assert.deepEqual(await counts(),outro,'unmapped outro stays silent');
    await pause();
    // Change the performance after the first play. One point on beat 3
    // stretches the second half of bar 1, then the next bar speeds up.
    await page.evaluate(()=>document.querySelector('#media-edit-sync').click());
    await page.waitForFunction(()=>s.media.editing);
    for(const [measure,beat,time] of [[0,3,2.2],[1,1,3.7],[2,1,5.3]]) {
      await change('#media-measure',measure);
      await change('#media-beat',beat);
      await page.locator('#media-point-time').fill(String(time));
      await page.click('#media-add-point');
    }
    const markers=await page.evaluate(()=>[
      ...s.media.points.map(p=>p.millisecondOffset),
      ...Array.from(document.querySelectorAll('.media-guide[data-time]'),g=>Number(g.dataset.time))
    ].filter(t=>t<=5300).sort((a,b)=>a-b));
    assert.deepEqual(markers,[1500,1850,2200,2950,3700,4100,4500,4900,5300]);
    await page.click('#media-finish-editing');
    await page.waitForFunction(()=>!s.media.editing && s.playerReady);
    await seek(1.1);
    await page.evaluate(()=>{clicks.length=0;pulses.length=0;});
    await toggle();await through(5.5);await pause();
    const {flexible,visible}=await page.evaluate(()=>({
      flexible:clicks.map(c=>Math.round(c.time*1000)),visible:pulses.map(t=>Math.round(t*1000))
    }));
    assert.equal(flexible.length,markers.length,'one click per beat after changing sync');
    assert.equal(visible.length,markers.length,'one pulse per beat after changing sync');
    for(const [i,ms] of flexible.entries())assert(Math.abs(ms-markers[i])<100,
      `click at ${ms} ms should match the editor marker at ${markers[i]} ms`);
    for(const [i,ms] of visible.entries())assert(Math.abs(ms-markers[i])<100,
      `pulse at ${ms} ms should match the editor marker at ${markers[i]} ms`);
    console.log('Variable beat markers (ms)',markers,'scheduled clicks (ms)',flexible,'pulses (ms)',visible);
    assert.deepEqual(errors,[]);
    console.log('Recording metronome passed: mapped beat timing, volume, pulse, editor, intro/outro, pause, seek and toggle.');
  } finally {await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
