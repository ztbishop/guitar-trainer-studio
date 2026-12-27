import {printedMeasure} from './printed-measure.js';
import {fingerprint,recordingContentId} from './library-store.js';
import {scoreQueries,passageScore,followTake,suggestionDraft,setPerformanceAnchors} from './audio-sync-score.js';
import {createPassageRange,createRecordingSearch,cropSearchAudio,restoreRecordingTimes} from './audio-sync-range.js';
import {HOP,SAMPLE_RATE} from './audio-sync-match.js';
import {createMissingMeasureForm} from './missing-measure.js';
import {matchExtraTiming} from './media-timing-match.js';

const rawHashBytes = 256 * 1024 * 1024; // Preserve existing recording identities on both sides of this boundary.
const largeRecordingIds=new WeakMap();

export function useBlockDecoder(file,duration){
  return file.size>rawHashBytes || duration>45*60;
}

async function recordingBlob({file,url},signal){
  if(file)return file;
  let response;
  try {response=await fetch(url,{signal});}
  catch(error){
    signal.throwIfAborted();
    const {readLessonRecording}=await import('./lesson-audio-read.js');
    return readLessonRecording(url,signal);
  }
  if(!response.ok)throw Error('The recording host did not provide a readable file.');
  return response.blob();
}

async function searchAudio(snapshot,bounds,signal) {
  const file=await recordingBlob(snapshot,signal);
  signal.throwIfAborted();
  let bytes,sourceSha256;
  if(file.size>rawHashBytes){
    sourceSha256=snapshot.source.contentId || largeRecordingIds.get(file) || await recordingContentId(file,signal);
    largeRecordingIds.set(file,sourceSha256);
  }else{
    bytes=await file.arrayBuffer();
    sourceSha256=await fingerprint(bytes);
  }
  signal.throwIfAborted();
  if(useBlockDecoder(file,snapshot.duration)){
    const {readLargeRecordingRange}=await import('./large-recording-range.js');
    const audio=await readLargeRecordingRange(file,bounds??{start:0,end:snapshot.duration},signal);
    return {...audio,sourceSha256};
  }
  const decoded=await decodeRecording(bytes,snapshot.duration,signal,bounds);
  return {...(bounds?cropSearchAudio(decoded,bounds.start,bounds.end):{samples:decoded}),sourceSha256};
}

export async function decodeRecording(bytes,duration,signal,range=null) {
  const decoder = new OfflineAudioContext(1,1,SAMPLE_RATE);
  let decoded;
  try { decoded = await decoder.decodeAudioData(bytes); }
  catch { throw Error('This browser could not decode the audio track. Try an audio copy with the same start and duration.'); }
  signal.throwIfAborted();
  if (Math.abs(decoded.duration-duration) > 0.35)
    throw Error('The decoded audio and player have different durations. Choose a matching audio copy.');
  // Pick the strongest channel so an empty left channel or phase-cancelled
  // stereo mix cannot turn a usable recording into silence.
  const first=range?Math.ceil(range.start*SAMPLE_RATE):0;
  const last=range?Math.ceil(range.end*SAMPLE_RATE):decoded.length;
  let samples, highest = -1;
  for (let i = 0; i < decoded.numberOfChannels; i++) {
    const channel = decoded.getChannelData(i);
    let energy = 0;
    for (let t = first; t < Math.min(last,channel.length); t += 97) energy += channel[t] ** 2;
    if (energy > highest) { samples = channel; highest = energy; }
  }
  const audio=samples.subarray(0,Math.floor(duration*SAMPLE_RATE));
  // A range search copies just its window before transferring it to the worker.
  return range?audio:audio.slice();
}

function analyze(request,transfer,signal,progress) {
  signal.throwIfAborted();
  const worker = new Worker(new URL('./audio-sync-worker.js',import.meta.url),{type:'module'});
  let cancel;
  return new Promise((resolve,reject) => {
    cancel = () => reject(signal.reason);
    signal.addEventListener('abort',cancel,{once:true});
    worker.onmessage = ({data}) => {
      if (data.error) reject(Error(data.error));
      else if (data.matches || data.points || data.features) resolve(data);
      else progress(data);
    };
    worker.onerror = () => reject(Error('The audio analysis worker could not finish.'));
    worker.postMessage(request,[transfer.buffer]);
  }).finally(() => {signal.removeEventListener('abort',cancel);worker.terminate();});
}

const time = seconds => {
  const hundredths=Math.round(seconds*100);
  return `${Math.floor(hundredths/6000)}:${((hundredths%6000)/100).toFixed(2).padStart(5,'0')}`;
};
const button = (label,handler) => {
  const node = document.createElement('button');
  node.type = 'button'; node.textContent = label; node.addEventListener('click',handler);
  return node;
};

export function createAudioSuggestions({after,context,playhead,preview,review}) {
  const panel = document.createElement('details');
  panel.id = 'media-audio-suggestions'; panel.className = 'sync-editor-help';
  const title = document.createElement('summary'); title.textContent = 'Review matches';
  title.title='Listen to possible matches for each measure and choose which ones to edit.';
  const help = document.createElement('p'), status = document.createElement('p');
  help.className = status.className = 'field-help'; status.setAttribute('role','status');
  const rows = document.createElement('div');
  rows.className='media-match-list';
  const passage = document.createElement('div');
  function optionalTool(label,content){
    const box=document.createElement('details'),summary=document.createElement('summary');
    summary.textContent=label;box.append(summary,content);
    return box;
  }
  const refineTool=optionalTool('Refine a continuous passage',passage);
  const comparisons = document.createElement('details'), compareTitle = document.createElement('summary');
  const compareRows = document.createElement('div');
  comparisons.append(compareTitle,compareRows);
  const start = button('Analyze for review',run);
  start.title='Find possible matches without changing your current timing.';
  const cancel = button('Cancel analysis',() => {
    if (job && result) {
      job.controller.abort(); job = null; cancel.hidden = true; sync();
    } else reset();
    status.textContent = 'Analysis canceled.';
  });
  const apply = button('Open timed measures editor',()=>openDraft(false));
  apply.id='media-open-matches';
  const auto=button('Auto-sync',async()=>{
    panel.open=true;
    const analyzed=await run();
    if(analyzed && analyzed===result && analyzed.choices.some(c=>c>=0)){
      const needsListen=analyzed.choices.some((c,i)=>analyzed.matches[i][c]?.sparseFill);
      await openDraft(!needsListen);
    }
  });
  const mode=document.createElement('select');
  mode.id='media-sync-mode';mode.setAttribute('aria-label','Auto-sync mode');
  mode.add(new Option('Lesson','lesson'));
  mode.add(new Option('Continuous','continuous'));
  mode.title='Lesson keeps speech and breaks unscored. Continuous fills gaps between the first and last matched measures of one performance.';
  const modeField=document.createElement('label'),modeCaption=document.createElement('span');
  modeField.className='media-sync-mode-field';
  modeCaption.textContent='Mode';modeField.append(modeCaption,mode);
  auto.id='media-auto-sync';
  const searchRange=after.querySelector('#media-search-range');
  const search=createRecordingSearch(searchRange,playhead,()=>{
    // Opening the time fields alone leaves the current take choices intact.
    const valid=sync(),bounds=search.bounds;
    if(result && (!valid || result.bounds?.start!==bounds?.start || result.bounds?.end!==bounds?.end)){
      reset({keepAudio:true});sync();
    }
  });
  const manual=createMissingMeasureForm({
    measures:()=>result.snapshot.timeline.measures,notation:()=>result.snapshot.notation,playhead,
    visit:number=>{
      const take=result.matches[number-1]?.[result.choices[number-1]];
      return take && {startSeconds:take.start,endSeconds:take.end};
    },
    save(number,start,end){
      if(!result || !current(result.snapshot) || !sync() || job || applying)return;
      const i=number-1;
      if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>result.snapshot.duration)
        throw Error('Set the first beat and a later end within the recording.');
      if(result.bounds && (start<result.bounds.start || end>result.bounds.end))throw Error('Set both times inside the section chosen for Auto-sync.');
      if(result.choices.some((c,j)=>c>=0 && (j<i?result.matches[j][c].end>start:result.matches[j][c].start<end)))
        throw Error('These times cross another selected match.');
      result.choices[i]=result.matches[i].push({start,end,manual:true,pinnedStart:true,pinnedEnd:true})-1;
      result.locked[i]=true;draw();sync();
    }
  });
  const missingTool=optionalTool('Time a missing measure',manual.box);
  function chooseMissing(number){
    missingTool.open=true;
    return manual.choose(number);
  }
  const actions=document.createElement('div');
  actions.className='media-actions media-match-actions';
  actions.append(start,cancel,apply,status);
  panel.append(title,help,actions,refineTool,comparisons,missingTool,rows);
  searchRange.after(modeField,auto,panel);
  let job = null, result = null, applying = false, cachedAudio = null;
  let modeSource=null,modeScore=null;
  mode.onchange=()=>{reset({keepAudio:true});sync();};
  let musicRanges=null;

  function current(snapshot) {
    const now = context();
    return now.source === snapshot.source && now.score === snapshot.score &&
      now.trackId === snapshot.trackId && now.generation === snapshot.generation;
  }
  function reset({keepAudio=false}={}) {
    if(!keepAudio) cachedAudio=null;
    job?.controller.abort(); job = result = null;
    musicRanges=null;manual.box.hidden=true;
    refineTool.hidden=missingTool.hidden=true;
    refineTool.open=missingTool.open=false;
    rows.replaceChildren(); passage.replaceChildren(); status.textContent = ''; apply.hidden = cancel.hidden = true;
    compareRows.replaceChildren(); comparisons.open = false; comparisons.hidden = true;
    start.disabled = false;
  }
  function sync() {
    const now = context();
    if(cachedAudio && !current(cachedAudio.snapshot)) cachedAudio=null;
    if (now.source!==modeSource || now.score!==modeScore) {
      mode.value='lesson';modeSource=now.source;modeScore=now.score;
      search.reset();
    }
    if ((job && !current(job.snapshot)) || (result && !current(result.snapshot))) reset();
    let reason = '';
    if (!now.source || !now.timeline || !now.scoreSha256) reason = 'Load a score and recording first.';
    else if (now.source.kind === 'youtube') reason = 'YouTube playback does not expose audio for analysis. Choose a local file or a readable media link.';
    else if (now.trackId == null) reason = 'Choose a practice track first.';
    else if (now.timeline.measures.length > 4096) reason = 'This score exceeds the draft editor limit of 4,096 played measures.';
    else if (now.blocked) reason = now.blocked;
    mode.disabled=Boolean(reason || job || applying);
    const searchError=search.sync(now.duration,reason,Boolean(job || applying));
    if(!reason)reason=searchError;
    if (!reason && (now.hasPlan && !now.canRedoAudio || now.hasDraft && !now.canRedoDraft))
      reason='Keep the imported timing or reset timing before starting a new analysis.';
    help.textContent = reason || (result
      ? 'Each row shows one pass through a measure. Preview each possible match in the recording, then choose one or leave the measure unmapped.'
      : (mode.value==='continuous'?'Continuous fills gaps between the first and last matches. ':'Lesson keeps speech and breaks unscored. ')+
        'Analyze for review lets you listen and choose matches before changing your timing.');
    start.disabled = Boolean(reason || job || applying);
    auto.disabled=start.disabled;
    auto.textContent=now.hasDraft || now.canRedoAudio?'Auto-sync again':'Auto-sync';
    const fitRange=document.getElementById('media-zoom-range');
    fitRange.hidden=!search.bounds;
    auto.title=reason || 'Analyze the recording and use the suggested timing. You can edit it afterward.';
    apply.textContent = now.hasDraft ? 'Update timed measures' : 'Open timed measures editor';
    apply.title=now.hasDraft?'Replace the draft with these matches. Undo restores the previous draft.':
      'Turn selected matches into editable measure blocks. Check their start and end times before applying them.';
    manual.box.inert = rows.inert = passage.inert = comparisons.inert = Boolean(reason || job || applying);
    apply.disabled = Boolean(reason || job || applying || !result?.choices.some(c => c >= 0));
    return !reason;
  }
  async function run() {
    if (job || !sync()) return;
    reset();
    const snapshot = context(), controller = new AbortController();
    const bounds=search.bounds;
    const task = {snapshot,controller}; job = task;
    const {signal} = controller;
    const check = () => {signal.throwIfAborted(); if (!current(snapshot)) throw Error('Score, practice track or recording changed. Analyze again.');};
    cancel.hidden = false; sync();
    try {
      const bars = scoreQueries(snapshot.timeline,snapshot.trackId);
      const score = passageScore(snapshot.timeline,snapshot.trackId);
      if (!score.notes.length) throw Error('This track has no pitched notes to match. Choose another track.');
      status.textContent = 'Reading recording audio…';
      const {samples,frameOffset,sourceSha256}=await searchAudio(snapshot,bounds,signal); check();
      status.textContent = 'Listening for pitch patterns…';
      const analysis = await analyze({bars,score,samples,continuous:mode.value==='continuous'},samples,signal,({phase,done,total}) => {
        if (job === task) status.textContent = `${phase} · ${done} of ${total}`;
      });
      check();
      if(bounds)restoreRecordingTimes(analysis,frameOffset,bounds.start,bounds.end);
      else cachedAudio={snapshot,features:analysis.features};
      if (mode.value==='continuous') setPerformanceAnchors(snapshot.timeline,analysis.matches);
      result = {snapshot,sourceSha256,score,bounds,...analysis,locked:bars.map(() => false)};
      draw();
      const r = result;
      passage.replaceChildren(createPassageRange(snapshot.timeline.measures,snapshot.duration,playhead,
        i => r.matches[i][r.choices[i]],refine,snapshot.notation));
      return r;
    } catch (error) { if (job === task) status.textContent = error.message; }
    finally { if (job === task) { job = null; cancel.hidden = true; sync(); } }
  }
  function draw() {
    const {matches,choices,snapshot} = result;
    rows.replaceChildren();
    passage.firstChild?.dispatchEvent(new Event('takeschanged'));
    drawComparisons();
    const found = matches.filter(t => t.length).length;
    function showCount() {
      musicRanges=choices.flatMap((c,i)=>c<0?[]:[{startMs:matches[i][c].start*1000,endMs:matches[i][c].end*1000}]);
      manual.refresh();
      refineTool.hidden=false;
      missingTool.hidden=manual.box.hidden;
      status.textContent = found
        ? `Matched ${found} of ${matches.length} measures including repeats · ${choices.filter(c => c >= 0).length} selected. `+
          'In the editor, adjust where each measure starts and ends before applying the timing.'
        : 'Analyze found 0 suggested sync points. The timeline still shows its previous alignment. You can try another practice track or pin a passage you recognize below.';
    }
    showCount();
    apply.hidden = !found;
    if (!found) return;
    for (const [i,takes] of matches.entries()) {
      const m = snapshot.timeline.measures[i], row = document.createElement('div');
      row.className = 'media-actions';
      const label = document.createElement('label'), select = document.createElement('select');
      label.append(`Measure ${printedMeasure(snapshot.notation,m.measureNumber)} · pass ${m.occurrence} `,select);
      select.add(new Option(takes.length ? 'Leave unmapped' : 'No match','-1'));
      takes.forEach((t,j) => {
        const source=t.sparseFill ? 'Suggested fill' : t.reviewOnly ? 'Possible continuous passage · review' :
          t.continuous ? 'Continuous performance' : t.betweenMeasures ? 'Matched between synced measures' :
          t.backward ? 'Matched from next measure' : t.manual ? 'Manually timed' : t.refined ? 'Pinned passage' : '';
        select.add(new Option(`Match ${j+1}${source?' · '+source:''} · ${time(t.start)}–${time(t.end)}`,String(j)));
      });
      select.value = String(choices[i]); select.disabled = !takes.length;
      const listen = button('Preview match',async () => {
        try { if (current(snapshot)) await preview(takes[choices[i]],i); }
        catch (error) { status.textContent = error.message; }
      });
      listen.title='Play just this measure in the recording and follow it on the score.';
      const follow = button('Follow this performance',() => {
        result.choices = followTake(matches,choices,i,result.locked);
        let changed=0;
        result.choices.forEach((choice,j) => {if (choice !== choices[j]) {result.locked[j] = true;changed++;}});
        draw(); sync();
        const updated=rows.children[i];
        updated.querySelector('.media-follow').focus({preventScroll:true});
        const feedback=document.createElement('span');feedback.className='field-help';feedback.setAttribute('role','status');
        updated.append(feedback);
        feedback.textContent=changed ? `Updated ${changed} following ${changed===1?'measure':'measures'}.` :
          'No changes. No further clear matches to select.';
      });
      follow.className='media-follow';
      follow.title='Select the following measures as long as there is one clear match directly after the last. Keeps your manual choices.';
      select.onchange = () => {
        rows.querySelector('[role="status"]')?.remove();
        choices[i] = Number(select.value); result.locked[i] = true;
        showCount();
        listen.disabled = follow.disabled = choices[i] < 0;
        passage.firstChild?.dispatchEvent(new Event('takeschanged')); drawComparisons(); sync();
      };
      listen.disabled = follow.disabled = choices[i] < 0;
      row.append(label); if (takes.length) row.append(listen,follow);
      else row.append(button('Set measure timing',()=>chooseMissing(i+1)));
      rows.append(row);
    }
  }
  function drawComparisons() {
    const {snapshot,matches,choices} = result;
    compareRows.replaceChildren();
    for (let i = 1; i < choices.length; i++) {
      const left = matches[i-1][choices[i-1]], right = matches[i][choices[i]];
      if (!right?.passageKey || left?.passageKey !== right.passageKey ||
          !(right.alternateStart > left.start && right.alternateStart < right.end)) continue;
      const row = document.createElement('div');
      row.className = 'media-actions';
      const measure = snapshot.timeline.measures[i];
      row.append(`Measure ${printedMeasure(snapshot.notation,measure.measureNumber)} · pass ${measure.occurrence} `);
      const listen = (name,seconds) => button(name+' '+time(seconds),async () => {
        try {if (current(snapshot)) await preview({start:seconds,end:right.end},i);}
        catch (error) {status.textContent = error.message;}
      });
      const use = button('Use alternate start',() => {
        if (applying || job || !sync() || !current(snapshot)) return;
        const old = right.start;
        left.end = right.start = right.alternateStart;
        right.alternateStart = old;
        draw(); sync();
        status.textContent = `Measure ${printedMeasure(snapshot.notation,measure.measureNumber)}, pass ${measure.occurrence} now starts at ${time(right.start)}. Both passage pins are fixed.`;
        comparisons.querySelector('summary').focus();
      });
      row.append(listen('Hear selected',right.start),listen('Hear alternate',right.alternateStart),use);
      compareRows.append(row);
    }
    const count = compareRows.childElementCount;
    comparisons.hidden = !count;
    compareTitle.textContent = `Compare alternate measure starts (${count})`;
  }
  async function refine(range) {
    if (job || applying || !result || !sync()) return;
    const r = result, {first,last,start,end} = range;
    if (first > last || !Number.isFinite(start) || !Number.isFinite(end) ||
        start < 0 || end <= start || end > r.snapshot.duration) {
      status.textContent = 'Choose measures in playback order and enter a start and a later end within the recording.';
      return;
    }
    if(r.bounds && (start<r.bounds.start || end>r.bounds.end)){
      status.textContent='Set both passage pins inside the section chosen for Auto-sync.';return;
    }
    const task = {snapshot:r.snapshot,controller:new AbortController()};
    job = task; cancel.hidden = false; sync();
    status.textContent = 'Matching the passage between your pins…';
    try {
      const firstFrame=r.featureOffset??0;
      const features = r.features.slice(Math.max(0,Math.floor(start/0.04)-firstFrame)*12,(Math.ceil(end/0.04)-firstFrame)*12);
      const {points,alternatives} = await analyze({range,score:r.score,features},features,task.controller.signal);
      if (job !== task || result !== r || !current(r.snapshot)) return;
      const passageKey = Symbol();
      for (let i = first; i <= last; i++) {
        const takes = r.matches[i].filter(t => !t.refined);
        r.choices[i] = takes.length;
        r.locked[i] = true;
        takes.push({start:points[i-first],end:points[i-first+1],refined:true,pinnedStart:i===first,pinnedEnd:i===last,
          passageKey,alternateStart:alternatives[i-first]});
        r.matches[i] = takes;
      }
      draw(); status.textContent = 'Passage selected with both pins fixed. '+(comparisons.hidden
        ? 'Listen to the result, then review the draft.' : 'Listen to the alternate measure starts below before reviewing the draft.');
    } catch (error) {if (job === task) status.textContent = error.message;}
    finally {if (job === task) {job = null; cancel.hidden = true; sync();}}
  }
  async function openDraft(automatic) {
    if (!sync() || !result || applying) return;
    const r = result, s = r.snapshot;
    const choices = [...r.choices];
    const unchanged = () => result === r && current(s) && choices.every((choice,i) => r.choices[i] === choice);
    applying = true; sync();
    try {
      const draft = await suggestionDraft({measures:s.timeline.measures,matches:r.matches,choices,
        gapSearch:mode.value==='continuous'?null:r,scoreSha256:s.scoreSha256,sourceSha256:r.sourceSha256,trackId:s.trackId});
      if (!unchanged()) throw Error('The recording or selection changed. Review the current matches.');
      if(await review(draft,unchanged,automatic,mode.value==='continuous')===false)return;
      if (result === r) panel.open = false;
    } catch (error) { status.textContent = error.message; }
    finally { applying = false; sync(); }
  }
  reset();
  async function refineStandard(edges,start,end,signal,compare=null) {
    const snapshot=context();
    const from=Math.max(0,start-(compare?2:0)),to=Math.min(snapshot.duration,end+(compare?2:0));
    const check=()=>{
      signal.throwIfAborted();
      if(!current(snapshot))throw Error('The score or recording changed. Choose the two points again.');
    };
    let decoding;
    async function readAudio(){
      const file=await recordingBlob(snapshot,signal);check();
      if(useBlockDecoder(file,snapshot.duration)){
        const {readLargeRecordingRange}=await import('./large-recording-range.js');
        return {...await readLargeRecordingRange(file,{start:from,end:to},signal),bounded:true};
      }
      const samples=await decodeRecording(await file.arrayBuffer(),snapshot.duration,signal);
      return {samples,frameOffset:0,bounded:false};
    }
    function getAudio(){return decoding??=readAudio();}
    async function nativePoints(){
      let features=cachedAudio && current(cachedAudio.snapshot) ? cachedAudio.features : null;
      let firstFrame=0;
      if(!features){
        const audio=await getAudio();check();
        const samples=compare?audio.samples.slice():audio.samples;
        const analysis=await analyze({featuresOnly:true,samples},samples,signal);
        check();
        features=analysis.features;firstFrame=audio.frameOffset;
        if(!audio.bounded)cachedAudio={snapshot,features};
      }
      const {notes}=passageScore(snapshot.timeline,snapshot.trackId);
      const window=features.slice(Math.max(0,Math.floor(start/0.04)-firstFrame)*12,(Math.ceil(end/0.04)-firstFrame)*12);
      const range={first:0,last:edges.length-2,start,end};
      const response=await analyze({range,score:{edges,notes},features:window,standard:true},window,signal);
      check();return response.points;
    }
    if(!compare)return nativePoints();
    const alternative=getAudio().then(audio=>compare(snapshot,edges,start,end,()=>audio.samples,signal,audio.frameOffset*HOP));
    const results=await Promise.allSettled([nativePoints(),alternative]);
    check();
    return results;
  }
  async function reviewTiming(bars,timingText,stillCurrent){
    if(job || applying || !sync())throw Error(help.textContent || 'Wait for the current analysis to finish.');
    const snapshot=context(),controller=new AbortController(),{signal}=controller;
    const task={snapshot,controller};
    const unchanged=()=>job===task && current(snapshot) && stillCurrent();
    job=task;sync();
    try{
      const {samples,sourceSha256}=await searchAudio(snapshot,null,signal);
      if(!unchanged())return;
      const {features}=await analyze({featuresOnly:true,samples},samples,signal);
      if(!unchanged())return;
      const queries=scoreQueries(snapshot.timeline,snapshot.trackId);
      const {matches,note}=matchExtraTiming(bars,queries,features,snapshot.duration);
      const draft=await suggestionDraft({measures:snapshot.timeline.measures,trackId:snapshot.trackId,
        scoreSha256:snapshot.scoreSha256,sourceSha256,matches,choices:matches.map(()=>0),timingText});
      if(!unchanged())return;
      if(await review(draft,unchanged,false,false)===false)return;
      panel.open=false;
      return note;
    }finally{if(job===task){job=null;sync();}}
  }
  return {sync,reset,refineStandard,reviewTiming,
    get searchRange(){return search.bounds;},updateClock:search.updateClock,chooseTimes:search.chooseTimes,
    get musicRanges(){return panel.open?musicRanges:null;},selectScoreBeat(index,fraction){
    if(!result || !panel.open || !current(result.snapshot) || job || applying)return false;
    const take=result.matches[index]?.[result.choices[index]];
    if(!take)return chooseMissing(index+1);
    preview(take,index,fraction);
    return true;
  }};
}
