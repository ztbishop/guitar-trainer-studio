import {printedMeasure} from './printed-measure.js';
import {fingerprint,recordingContentId} from './library-store.js';
import {scoreQueries,passageScore,followTake,suggestionDraft,setPerformanceAnchors} from './audio-sync-score.js';
import {createPassageRange,cropSearchAudio,restoreRecordingTimes} from './audio-sync-range.js';
import {HOP,SAMPLE_RATE} from './audio-sync-match.js';
import {createMissingMeasureForm} from './missing-measure.js';

const MAX_BYTES = 256 * 1024 * 1024;
const sizeError = () => Error('Choose a recording under 256 MiB or a smaller audio copy of the same lesson.');
const largeRecordingIds=new WeakMap();

async function searchAudio(snapshot,bounds,signal) {
  const file=snapshot.file;
  if(file?.size>MAX_BYTES){
    if(!bounds)throw Error('For a local recording over 256 MiB, set an Auto-sync range from the playhead and try again.');
    const {readLargeRecordingRange}=await import('./large-recording-range.js');
    const audio=await readLargeRecordingRange(file,bounds,signal);
    const sourceSha256=snapshot.source.contentId || largeRecordingIds.get(file) || await recordingContentId(file,signal);
    largeRecordingIds.set(file,sourceSha256);
    return {...audio,sourceSha256};
  }
  const bytes=await readRecording(snapshot,signal);
  signal.throwIfAborted();
  const sourceSha256=await fingerprint(bytes);
  signal.throwIfAborted();
  const decoded=await decodeRecording(bytes,snapshot.duration,signal,bounds);
  return {...(bounds?cropSearchAudio(decoded,bounds.start,bounds.end):{samples:decoded}),sourceSha256};
}
async function readRecording({file,url}, signal) {
  if (file) {
    if (file.size > MAX_BYTES) throw sizeError();
    return file.arrayBuffer();
  }
  let response;
  try { response = await fetch(url,{signal}); }
  catch (e) {
    if (signal.aborted) throw e;
    const {readLessonRecording}=await import('./lesson-audio-read.js');
    return readLessonRecording(url,signal,MAX_BYTES);
  }
  if (!response.ok || !response.body) throw Error('The recording host did not provide a readable file.');
  const reader = response.body.getReader(), chunks = [];
  let size = 0;
  try {
    if (Number(response.headers.get('content-length')) > MAX_BYTES) throw sizeError();
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw sizeError();
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  return new Blob(chunks).arrayBuffer();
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
  const title = document.createElement('summary'); title.textContent = 'Suggest sync points from audio';
  const help = document.createElement('p'), status = document.createElement('p');
  help.className = status.className = 'field-help'; status.setAttribute('role','status');
  const rows = document.createElement('div');
  const passage = document.createElement('div');
  const comparisons = document.createElement('details'), compareTitle = document.createElement('summary');
  const compareRows = document.createElement('div');
  comparisons.append(compareTitle,compareRows);
  const start = button('Analyze lesson audio',run);
  const cancel = button('Cancel analysis',() => {
    if (job && result) {
      job.controller.abort(); job = null; cancel.hidden = true; sync();
    } else reset();
    status.textContent = 'Analysis canceled.';
  });
  const apply = button('Review selected takes',()=>openDraft(false));
  const auto=button('Auto-sync',async()=>{
    panel.open=true;
    const analyzed=await run();
    if(analyzed && analyzed===result && analyzed.choices.some(c=>c>=0)){
      const needsListen=analyzed.choices.some((c,i)=>analyzed.matches[i][c]?.sparseFill);
      await openDraft(!needsListen);
    }
  });
  const mode=document.createElement('label'),continuous=document.createElement('input');
  continuous.type='checkbox';continuous.id='media-continuous-music';
  mode.title='Search one uninterrupted performance for matching measures. To estimate any remaining bars, choose Fill gaps with standard sync points after applying the timing.';
  continuous.setAttribute('aria-label','Continuous music');
  mode.append(continuous,'Continuous');
  const autoControls=document.createElement('div');
  autoControls.className='media-auto-controls';
  auto.id='media-auto-sync';autoControls.append(auto,mode);after.append(autoControls);
  let searchStart=null,searchEnd=null;
  const searchRange=document.createElement('details'),rangeTitle=document.createElement('summary');
  searchRange.className='sync-editor-help';searchRange.id='media-search-range';
  const rangeActions=document.createElement('div');rangeActions.className='media-actions';
  const markStart=button('Set start from playhead',()=>changeRange(playhead(),searchEnd));
  const markEnd=button('Set end from playhead',()=>changeRange(searchStart,playhead()));
  const clearRange=button('Clear range',()=>changeRange(null,null));
  const rangeHint=document.createElement('p');rangeHint.className='field-help';
  rangeHint.setAttribute('role','status');
  rangeActions.append(markStart,markEnd,clearRange);
  searchRange.append(rangeTitle,rangeActions,rangeHint);
  function changeRange(start,end){
    searchStart=start;searchEnd=end;
    reset({keepAudio:true});sync();
  }
  function searchBounds(duration){
    if(searchStart===null && searchEnd===null)return null;
    return {start:searchStart??0,end:searchEnd??duration};
  }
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
      if(result.bounds && (start<result.bounds.start || end>result.bounds.end))throw Error('Set both times within the Auto-sync range.');
      if(result.choices.some((c,j)=>c>=0 && (j<i?result.matches[j][c].end>start:result.matches[j][c].start<end)))
        throw Error('These times cross another selected take.');
      result.choices[i]=result.matches[i].push({start,end,manual:true,pinnedStart:true,pinnedEnd:true})-1;
      result.locked[i]=true;draw();sync();
    }
  });
  panel.append(title,help,start,cancel,status,apply,passage,comparisons,manual.box,rows); after.after(searchRange,panel);
  let job = null, result = null, applying = false, cachedAudio = null;
  let modeSource=null,modeScore=null;
  continuous.onchange=()=>{reset({keepAudio:true});sync();};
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
    rows.replaceChildren(); passage.replaceChildren(); status.textContent = ''; apply.hidden = cancel.hidden = true;
    compareRows.replaceChildren(); comparisons.open = false; comparisons.hidden = true;
    start.disabled = false;
  }
  function sync() {
    const now = context();
    if(cachedAudio && !current(cachedAudio.snapshot)) cachedAudio=null;
    if (now.source!==modeSource || now.score!==modeScore) {
      continuous.checked=false;modeSource=now.source;modeScore=now.score;
      searchStart=searchEnd=null;searchRange.open=false;
    }
    if ((job && !current(job.snapshot)) || (result && !current(result.snapshot))) reset();
    let reason = '';
    if (!now.source || !now.timeline || !now.scoreSha256) reason = 'Load a score and recording first.';
    else if (now.source.kind === 'youtube') reason = 'YouTube playback does not expose audio for analysis. Choose a local file or a readable media link.';
    else if (now.trackId == null) reason = 'Choose a practice track first.';
    else if (now.timeline.measures.length > 4096) reason = 'This score exceeds the draft editor limit of 4,096 played measures.';
    else if (now.duration > 45*60) reason = 'For analysis, choose a recording of 45 minutes or less.';
    else if (now.blocked) reason = now.blocked;
    continuous.disabled=Boolean(reason || job || applying);
    const bounds=searchBounds(now.duration);
    const rerun=continuous.checked || Boolean(bounds);
    markStart.disabled=markEnd.disabled=Boolean(reason || job || applying);
    clearRange.disabled=!bounds || Boolean(job || applying);
    const rangeLabel=bounds?'Auto-sync range · '+time(bounds.start)+'–'+time(bounds.end):'Auto-sync range · Full recording';
    if(rangeTitle.textContent!==rangeLabel)rangeTitle.textContent=rangeLabel;
    const invalid=bounds && !(bounds.start>=0 && bounds.start<bounds.end && bounds.end<=now.duration);
    const hint=invalid?'Set the end later than the start within the recording.':'Mark the part of the recording to search. Auto-sync will find the music inside it.';
    if(rangeHint.textContent!==hint)rangeHint.textContent=hint;
    if(!reason && invalid)reason=hint;
    if (!reason && now.dirtyAudio && !rerun) reason='Save the current alignment, set a search range or check Continuous to analyze again.';
    help.textContent = reason || (continuous.checked
      ? 'Follows one performance through tempo changes and holds. Uncertain measures can be timed by hand.'
      : 'Matches the selected practice track. Choose a take for each written pass. Unmapped recording time plays without grading.');
    start.disabled = Boolean(reason || job || applying);
    auto.disabled=start.disabled;auto.hidden=Boolean(now.hasPlan && !(now.canRedoAudio && rerun) ||
      now.hasDraft && !(continuous.checked || bounds && now.canRedoDraft));
    auto.textContent=now.hasDraft || now.canRedoAudio?'Auto-sync again':'Auto-sync';
    auto.title=reason || 'Analyze the recording and use the suggested timing. You can edit it afterward.';
    apply.textContent = now.hasDraft ? 'Replace draft mapping with selected takes' : 'Review selected takes';
    manual.box.inert = rows.inert = passage.inert = comparisons.inert = Boolean(reason || job || applying);
    apply.disabled = Boolean(reason || job || applying || !result?.choices.some(c => c >= 0));
    return !reason;
  }
  async function run() {
    if (job || !sync()) return;
    reset();
    const snapshot = context(), controller = new AbortController();
    const bounds=searchBounds(snapshot.duration);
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
      const analysis = await analyze({bars,score,samples,continuous:continuous.checked},samples,signal,({phase,done,total}) => {
        if (job === task) status.textContent = `${phase} · ${done} of ${total}`;
      });
      check();
      if(bounds)restoreRecordingTimes(analysis,frameOffset,bounds.start,bounds.end);
      else cachedAudio={snapshot,features:analysis.features};
      if (continuous.checked) setPerformanceAnchors(snapshot.timeline,analysis.matches);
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
      status.textContent = found
        ? `Found takes for ${found} of ${matches.length} measure visits. You have ${choices.filter(c => c >= 0).length} selected for draft review. Listen to compare or change takes below.`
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
      takes.forEach((t,j) => select.add(new Option(`${t.sparseFill ? 'Suggested fill' : t.reviewOnly ? 'Possible continuous passage · review' : t.continuous ? 'Continuous performance' : t.betweenMeasures ? 'Matched between synced measures' : t.backward ? 'Matched from next measure' : t.manual ? 'Manually timed' : t.refined ? 'Pinned passage' : 'Take '+(j+1)} · ${time(t.start)}–${time(t.end)}`,String(j))));
      select.value = String(choices[i]); select.disabled = !takes.length;
      const listen = button('Play from take',async () => {
        try { if (current(snapshot)) await preview(takes[choices[i]],i); }
        catch (error) { status.textContent = error.message; }
      });
      const follow = button('Continue this take',() => {
        result.choices = followTake(matches,choices,i,result.locked);
        result.choices.forEach((choice,j) => {if (choice !== choices[j]) result.locked[j] = true;});
        draw(); sync();
      });
      select.onchange = () => {
        choices[i] = Number(select.value); result.locked[i] = true;
        showCount();
        listen.disabled = follow.disabled = choices[i] < 0;
        passage.firstChild?.dispatchEvent(new Event('takeschanged')); drawComparisons(); sync();
      };
      listen.disabled = follow.disabled = choices[i] < 0;
      row.append(label); if (takes.length) row.append(listen,follow);
      else row.append(button('Set measure timing',()=>manual.choose(i+1)));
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
      status.textContent='Set both passage pins within the Auto-sync range.';return;
    }
    const task = {snapshot:r.snapshot,controller:new AbortController()};
    job = task; cancel.hidden = false; sync();
    status.textContent = 'Matching the passage between your pins…';
    try {
      const features = r.features.slice(Math.floor(start/0.04)*12,Math.ceil(end/0.04)*12);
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
        gapSearch:continuous.checked?null:r,scoreSha256:s.scoreSha256,sourceSha256:r.sourceSha256,trackId:s.trackId});
      if (!unchanged()) throw Error('The recording or selection changed. Review the current takes.');
      await review(draft,unchanged,automatic,continuous.checked || Boolean(r.bounds));
      if (result === r) panel.open = false;
    } catch (error) { status.textContent = error.message; }
    finally { applying = false; sync(); }
  }
  reset();
  async function refineStandard(edges,start,end,signal,compare=null) {
    const snapshot=context();
    const bounded=snapshot.file?.size>MAX_BYTES;
    const from=Math.max(0,start-(compare?2:0)),to=Math.min(snapshot.duration,end+(compare?2:0));
    const firstFrame=bounded?Math.floor(Math.ceil(from*SAMPLE_RATE)/HOP):0;
    const check=()=>{
      signal.throwIfAborted();
      if(!current(snapshot))throw Error('The score or recording changed. Choose the two points again.');
    };
    let decoding;
    function getSamples(){
      if(bounded)return decoding??=import('./large-recording-range.js')
        .then(({readLargeRecordingRange})=>readLargeRecordingRange(snapshot.file,{start:from,end:to},signal))
        .then(({samples})=>samples);
      return decoding??=readRecording(snapshot,signal).then(bytes=>{
        check();return decodeRecording(bytes,snapshot.duration,signal);
      });
    }
    async function nativePoints(){
      let features=cachedAudio && current(cachedAudio.snapshot) ? cachedAudio.features : null;
      if(!features){
        const decoded=await getSamples();check();
        const samples=compare?decoded.slice():decoded;
        const analysis=await analyze({featuresOnly:true,samples},samples,signal);
        check();
        features=analysis.features;
        if(!bounded)cachedAudio={snapshot,features};
      }
      const {notes}=passageScore(snapshot.timeline,snapshot.trackId);
      const window=features.slice(Math.max(0,Math.floor(start/0.04)-firstFrame)*12,(Math.ceil(end/0.04)-firstFrame)*12);
      const range={first:0,last:edges.length-2,start,end};
      const response=await analyze({range,score:{edges,notes},features:window,standard:true},window,signal);
      check();return response.points;
    }
    if(!compare)return nativePoints();
    const results=await Promise.allSettled([nativePoints(),compare(snapshot,edges,start,end,getSamples,signal,firstFrame*HOP)]);
    check();
    return results;
  }
  return {sync,reset,refineStandard,get musicRanges(){return musicRanges;},selectScoreBeat(index,fraction){
    if(!result || !panel.open || !current(result.snapshot) || job || applying)return false;
    const take=result.matches[index]?.[result.choices[index]];
    if(!take)return manual.choose(index+1);
    preview(take,index,fraction);
    return true;
  }};
}
