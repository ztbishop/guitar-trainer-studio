// node tests/score-collection-browser.cjs <score directory> [new-report.jsonl]
// Open File + real alphaTab render and player, then synthetic Poly attacks on
// the selected practice track. This checks internal consistency, not whether
// the importer faithfully interpreted the source or how the hardware sounds.
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');

const jobs=Number(process.env.GTS_JOBS || 3);
const limit=Number(process.env.GTS_TIMEOUT_MS || 20000);
// Never descend through a symlink or junction in an external collection.
// GTS_PREFIX=24 limits a rerun to filenames starting with 24.
function scores(root) {
  const files=[];
  function visit(dir) {
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
      if(entry.isSymbolicLink())continue;
      const item=path.join(dir,entry.name);
      if(entry.isDirectory())visit(item);
      else if(entry.isFile() && entry.name.startsWith(process.env.GTS_PREFIX || '') &&
        /\.(?:xml|musicxml|mxl|gp[345x]?)$/i.test(entry.name))files.push(item);
    }
  }
  visit(root);
  return files.sort();
}

async function start(page,origin) {
  const context=page.context();
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.origin===origin && route.request().method()==='GET' && !url.pathname.startsWith('/desktop/')
      ? route.continue() : route.abort('blockedbyclient');
  });
  await context.routeWebSocket?.('**/*',socket=>socket.close());
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'requestMIDIAccess',{value:undefined});
  });
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!document.body.inert && window.alphaTab);
  await page.evaluate(async()=>{
    const {AppState}=await import('/js/app-state.js');
    const {getAlphaTabApi}=await import('/js/alphatab-host.js');
    window.probe={state:AppState,getAlphaTabApi};
    getAlphaTabApi().error.on(error=>{probe.failure=error.message || 'alphaTab error';});
  });
}

// Compare omission with a second pass that adds optional pitches. Use
// the actual score clock in Realtime and each open gate in untimed Wait.
async function grade() {
  const {WaitSession}=await import('/js/wait-session.js');
  const {RealtimeSession}=await import('/js/realtime-session.js');
  const {state:s}=window.probe;
  const events=s.expectedEvents, timeline=s.playbackTimeline;
  const validMidi=midi=>Number.isInteger(midi) && midi>=0 && midi<=127;
  const info={
    unsupportedPitches:timeline.events.reduce((n,e)=>n+e.notes.filter(note=>note.attack &&
      !e.grace && !note.playbackOnly && !note.isDead && !validMidi(note.midi)).length,0),
    measures:s.score.masterBars.length, visits:timeline.measures.length, tracks:s.tracks.length,
    track:s.practiceTrackId, events:events.length, targets:0,
    route:timeline.measures.slice(0,100).map(m=>m.measureNumber),routeTruncated:timeline.measures.length>100,
    graces:timeline.events.filter(e=>e.grace).length,
    hidden:timeline.events.reduce((n,e)=>n+e.notes.filter(note=>note.playbackOnly).length,0),
    keptSeparate:probe.keptSeparate
  };
  if(!info.measures || !info.visits)return {...info,status:'error',error:'No performed measures'};
  if(!events.length)return {...info,status:'no-targets'};
  const {attackAssignment}=await import('/js/bend-matching.js');
  // One unpitched stroke per fully muted group.
  const pitches=e=>e.isPercussive ? [60] : e.pitches;
  for(const [i,e] of events.entries()) {
    if(!Number.isFinite(e.startTimeMs) || i>0 && e.startTimeMs<=events[i-1].startTimeMs)
      return {...info,status:'error',error:'Invalid onset at group '+i};
    for(const midi of pitches(e)) {
      if(!validMidi(midi))return {...info,status:'error',error:'Invalid MIDI target '+midi+' at group '+i};
      info.targets++;
    }
  }

  // Read optional attacks independently of the practice groups. Collapse
  // simultaneous Poly unisons and leave ties and dead strings alone.
  const selected=new Set([s.practiceTrackId,...s.additionalPracticeTrackIds].map(String));
  const extra=new Map();
  for(const e of timeline.events) {
    if(!selected.has(e.trackId))continue;
    for(const n of e.notes) {
      if((e.grace || n.playbackOnly) && n.attack && !n.isDead) {
        extra.set(e.startTick+':'+n.midi,{midi:n.midi,tick:e.startTick,time:e.startTimeMs,
          kind:e.grace?'grace':'hidden'});
      }
    }
  }
  const clean=result=>result.total===info.targets && result.correct===info.targets &&
    !result.missed && !result.wrong && !result.pending;
  function replay(additions=[]) {
    const wait=new WaitSession(events),live=new RealtimeSession(events);
    live.started=true;
    const stats=()=>({grace:0,hidden:0,required:0,afterEnd:0,invalid:0,unexpected:0});
    const w=stats(),r=stats();
    function check(counts,a,feedback) {
      counts[a.kind]++;
      if(!feedback?.type?.startsWith('ignored-')) {
        counts.unexpected++;
        counts.first??={tick:a.tick,midi:a.midi,kind:a.kind,type:feedback?.type??'no result'};
      }
    }
    function playOptional(a,i) {
      if(!validMidi(a.midi) || !Number.isFinite(a.time)) {w.invalid++;r.invalid++;return;}
      // A written unison or an eligible bend belongs to the normal matcher.
      // Don't send it twice. A fully muted stroke accepts every pitch.
      const note={midi:a.midi,at:a.time,channel:1};
      const required=(record,event)=>event?.isPercussive || record && attackAssignment(record.slots,note);
      if(i===events.length)w.afterEnd++;
      else if(required(wait.records[i],events[i]))w.required++;
      else {
        // Wait jumps straight to the next gate and uses wall time only for
        // gesture tolerance. Retain the same 400 ms strokes as the omission pass.
        const input={...note,at:(i+1)*400-Math.min(399,events[i].startTimeMs-a.time)};
        check(w,a,wait.noteOn(i,input));
        wait.noteOff(input,i);
      }
      if(a.tick>=timeline.endTick)r.afterEnd++;
      else {
        const record=live.selectTarget(note,a.time,1);
        if(required(record,record?.event))r.required++;
        else {
          check(r,a,live.noteOn(note,a.time));
          live.noteOff(note);
        }
      }
    }
    let next=0;
    for(const [i,e] of events.entries()) {
      while(next<additions.length && additions[next].tick<=e.startTick)playOptional(additions[next++],i);
      // Keep the whole chord down. Releasing a bent string before its
      // partner arrives can look like a single-channel bend continuation.
      const chord=pitches(e).map(midi=>({
        wn:{midi,channel:1,at:(i+1)*400},rn:{midi,channel:1,at:e.startTimeMs}
      }));
      for(const {wn,rn} of chord) {
        wait.noteOn(i,wn);
        live.noteOn(rn,rn.at);
      }
      for(const {wn,rn} of chord) {
        wait.noteOff(wn,i);
        live.noteOff(rn);
      }
    }
    while(next<additions.length)playOptional(additions[next++],events.length);
    live.finish();
    const waitResults=wait.stats(),realtimeResults=live.stats();
    const ok=info.targets && clean(waitResults) && clean(realtimeResults) &&
      !w.unexpected && !r.unexpected && !w.invalid && !r.invalid;
    const skipped=additions.length && !w.grace && !w.hidden && !r.grace && !r.hidden;
    return {status:!ok?'grading':skipped?'skipped':'ok',waitResults,realtimeResults,wait:w,realtime:r};
  }
  const baseline=replay();
  info.wait=baseline.waitResults;
  info.realtime=baseline.realtimeResults;
  info.status=baseline.status;
  if(extra.size)info.optional={candidates:extra.size,...replay([...extra.values()].sort((a,b)=>a.tick-b.tick))};
  return info;
}

async function open(page,file) {
  await page.evaluate(()=>{
    probe.previous=probe.state.currentScoreFile;
    probe.keptSeparate=0;
    probe.failure=null;
  });
  await page.locator('#score-file-input').setInputFiles(file);
  await page.waitForFunction(name=>{
    if(probe.failure)throw Error(probe.failure);
    const keep=document.querySelector('dialog[open][aria-label="Combine notation and tab?"] button');
    if(keep){probe.keptSeparate++;keep.click();return false;}
    const s=probe.state,api=probe.getAlphaTabApi();
    return s.currentScoreFile!==probe.previous && s.currentScoreFile?.fileName===name &&
      s.playerReady && s.playbackTimeline && api.score===s.score && api.boundsLookup?.isFinished &&
      !!document.querySelector('#alphatab-wrapper .at-surface-svg');
  },typeof file==='string' ? path.basename(file) : file.name);
  return page.evaluate(grade);
}

// The watchdog lives in Node, so blocked JS in a renderer cannot suspend it.
async function bounded(task,ms,reason) {
  let timer;
  try {
    const expired=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error(reason)),ms);
    });
    return await Promise.race([task,expired]);
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  if(!process.argv[2] || !Number.isInteger(jobs) || jobs<1 || jobs>12 ||
      !Number.isInteger(limit) || limit<1 || limit>3600000)
    throw Error('Expected a score directory, GTS_JOBS from 1 to 12 and GTS_TIMEOUT_MS from 1 to 3600000.');
  const root=fs.realpathSync(process.argv[2]), files=scores(root);
  if(!files.length)throw Error('No MusicXML or Guitar Pro files found.');
  const out=process.argv[3]?fs.openSync(process.argv[3],'wx'):null;
  const server=createAppServer();
  let browser,next=0,done=0;
  const counts={},optional={};
  try {
    await new Promise((resolve,reject)=>server.on('error',reject).listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome',args:['--mute-audio']});
    async function worker() {
      // Reuse the normal score-replacement path. Retire each isolated
      // context periodically and after failures so one bad file can't stall the rest.
      let page,uses=0;
      while(next<files.length) {
        const file=files[next++],started=Date.now();
        let row,onError,dialog;
        if(!page) {
          page=await browser.newPage({serviceWorkers:'block',acceptDownloads:false});
          page.setDefaultTimeout(Math.max(30000,limit));
          await bounded(start(page,origin),30000,'Could not start Trainer in 30 seconds');
          uses=0;
        }
        try {
          const failure=new Promise((_,reject)=>{
            onError=error=>reject(error);
            dialog=d=>{reject(Error(d.message()));d.dismiss().catch(()=>{});};
            page.on('pageerror',onError);
            page.on('dialog',dialog);
          });
          row=await bounded(Promise.race([open(page,file),failure]),limit,'Collection timeout');
        } catch(error) {
          row={status:error.message==='Collection timeout' || error.name==='TimeoutError'?'timeout':'error',
            error:error.message.slice(0,600)};
        } finally {
          page.off('pageerror',onError);
          page.off('dialog',dialog);
        }
        const line=JSON.stringify({file:path.relative(root,file).split(path.sep).join('/'),ms:Date.now()-started,...row})+'\n';
        if(out===null)process.stdout.write(line);else fs.writeFileSync(out,line);
        counts[row.status]=(counts[row.status]??0)+1;
        if(row.optional)optional[row.optional.status]=(optional[row.optional.status]??0)+1;
        if(++done%50===0)console.error(done+'/'+files.length,counts,'optional',optional);
        if(++uses===30 || ['error','timeout'].includes(row.status)) {
          await bounded(page.context().close(),5000,'Slow context cleanup').catch(error=>console.error(error.message));
          page=null;
        }
      }
    }
    await Promise.all(Array.from({length:Math.min(files.length,jobs)},worker));
    console.error(done+'/'+files.length,counts,'optional',optional);
  } finally {
    if(out!==null)fs.closeSync(out);
    await browser?.close();
    server.close();
  }
}
module.exports={start,open};
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
