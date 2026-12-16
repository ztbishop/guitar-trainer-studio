// A correction is evidence about one clean GP, never permission to open it.
// The native reader lives in alphatab-host. Backups use the same checks as Send.
import {readerHash,readGpif,legacyFields,checkScoreCompatibility} from './score-compatibility.js';
import {fingerprint} from './file-sha256.js';

const error=()=>{throw Error('The metronome and count-in do not match this score. Prepare the modified GP again.');};
const digest=s=>typeof s==='string' && /^[0-9a-f]{64}$/.test(s);
const positive=(n,max)=>Number.isSafeInteger(n) && n>0 && n<=max;
const denominator=n=>positive(n,128) && (n&(n-1))===0;
const exact=(obj,keys)=>obj && typeof obj==='object' && !Array.isArray(obj) &&
  Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k));
const list=(a,min,max)=>Array.isArray(a) && a.length>=min && a.length<=max &&
  Object.keys(a).length===a.length && Array.from(a.keys()).every(i=>Object.hasOwn(a,i));

export function parseScorePulse(value){
  if(!exact(value,['version','reader','hash','pulse']) || value.version!==1 ||
    !digest(value.reader) || !digest(value.hash) || !exact(value.pulse,['bars','remove']))error();
  const {bars,remove}=value.pulse;
  if(!list(bars,1,500) || !list(remove,0,5000))error();
  const checked=bars.map((row,i)=>{
    if(!list(row,5,5))error();
    const [bar,n,d,top,bottom]=row;
    if(!positive(bar,100000) || (i && bar<=bars[i-1][0]) || !positive(n,128) || !positive(top,128) ||
      !denominator(d) || !denominator(bottom) || (n===top && d===bottom))error();
    return Object.freeze([...row]);
  });
  if(remove.some((t,i)=>!positive(t,2147483647) || (i && t<=remove[i-1])))error();
  const pulse=Object.freeze({bars:Object.freeze(checked),remove:Object.freeze([...remove])});
  return Object.freeze({version:1,reader:value.reader,hash:value.hash,pulse});
}

const equalPulse=(a,b)=>JSON.stringify(a.bars)===JSON.stringify(b.bars) &&
  JSON.stringify(a.remove)===JSON.stringify(b.remove);
export function equalScorePulse(a,b){
  return a===b || Boolean(a && b && a.version===b.version && a.reader===b.reader &&
    a.hash===b.hash && a.pulse && b.pulse && equalPulse(a.pulse,b.pulse));
}

// Only the generated MIDI can establish the grid. The written cue confirms
// the original meter but cannot supply missing events or shorten a long bar.
export function checkPulseGrid(pulse,{bars,visits,ticks,division}){
  if(division!==960 || JSON.stringify(bars)!==JSON.stringify(pulse.bars))error();
  const changed=new Map(pulse.bars.map(row=>[row[0],row]));
  const seen=new Set();
  let cursor=0,previousEnd=0,removed=0;
  for(const [number,start,end] of visits){
    if(!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start<previousEnd || start>=end)error();
    previousEnd=end;
    if(!changed.has(number))continue;
    seen.add(number);
    const [,,d,top,bottom]=changed.get(number),step=3840/bottom,original=3840/d;
    if(end-start!==top*step || original%step!==0)error();
    while(cursor<ticks.length && ticks[cursor]<start)cursor++;
    for(let tick=start;tick<end;tick+=step){
      if(ticks[cursor++]!==tick)error();
      if((tick-start)%original!==0 && pulse.remove[removed++]!==tick)error();
    }
    if(cursor<ticks.length && ticks[cursor]<end)error();
  }
  if(seen.size!==changed.size || removed!==pulse.remove.length)error();
}

let inspect=null,verifiedReader=null;
export function registerPulseReader(read){
  inspect=read;
  verifiedReader=read?readerHash():null;
}
export function hasPulseVerifier(){
  return typeof inspect==='function' && digest(verifiedReader) && verifiedReader===readerHash();
}

export function checkPulseBinding(checked,hash,gpif){
  if(!hasPulseVerifier() || readerHash()!==checked.reader)
    throw Error('This metronome correction needs verification with the installed reader. Prepare the lesson again.');
  if(checked.hash!==hash || !gpif || legacyFields(gpif).length)error();
  const info=checkScoreCompatibility(hash,gpif);
  if(info.pulse && !equalPulse(info.pulse,checked.pulse))
    throw Error('The compatibility report and this metronome correction disagree. Review the original file.');
}

function requireCurrent(current){
  if(!current())throw Error('Another score or recording was selected. Send this lesson again.');
}
async function verify(input,value,current){
  const checked=parseScorePulse(value);
  if(!hasPulseVerifier() || checked.reader!==readerHash())
    throw Error('This metronome correction needs verification with the installed reader. Prepare the lesson again.');
  if(!(input instanceof Uint8Array) || input.length>12*1024*1024 ||
     input[0]!==80 || input[1]!==75 || input[2]!==3 || input[3]!==4)error();
  const bytes=new Uint8Array(input);
  const hash=await fingerprint(bytes);
  requireCurrent(current);
  if(hash!==checked.hash)error();
  const gpif=await readGpif(bytes);
  requireCurrent(current);
  checkPulseBinding(checked,hash,gpif);
  const evidence=inspect(bytes,gpif);
  checkPulseGrid(checked.pulse,evidence);
  return {checked,timeline:evidence.timeline,gpif};
}

export async function verifyScorePulse(bytes,value){
  const {checked,gpif}=await verify(bytes,value,()=>true);
  checkPulseBinding(checked,checked.hash,gpif);
  return checked;
}

// Verify that the selected performance is readable without disturbing the
// playing source. Independent local files do not exist until the user picks one.
async function checkRecording(lesson,localFile,timeline,current){
  const {recording,syncPoints}=lesson;
  const reference=lesson.recordingMode==='reference-only';
  if(!recording || (recording.kind==='local-choice' && !localFile))return;
  const {soundslicePoints,fittedSoundslicePoints}=await import('./lesson-import-data.js');
  requireCurrent(current);
  if(!reference)soundslicePoints(syncPoints,timeline);
  const {htmlMediaPlayer}=await import('./media-player.js');
  requireCurrent(current);
  const url=localFile?URL.createObjectURL(localFile):recording.url;
  const video=document.createElement('video');
  let player,timeout;
  try{
    player=htmlMediaPlayer(video,url);
    // The sending document has a short acknowledgement deadline. Fail
    // closed if the resource cannot be checked, never assume a duration.
    await Promise.race([player.ready,new Promise((_,reject)=>{
      // Chrome can defer even the first network request until the tab is visible.
      timeout=setTimeout(()=>{
        if(document.hidden)return reject(Error('Recording verification timed out while Trainer was in the background. Keep Trainer visible in a separate window and send again.'));
        reject(Error(video.readyState===0
          ? 'Recording verification timed out before the duration was available. Check the link and try again.'
          : 'The recording duration loaded but playback data did not arrive in time. Check the recording and try again.'));
      },3000);
    })]);
    requireCurrent(current);
    const duration=player.backingTrackDuration;
    if(!Number.isFinite(duration) || duration<=0 || duration>86400000)
      throw Error('This lesson needs a recording with a known duration of up to 24 hours.');
    if(lesson.timingFit)fittedSoundslicePoints(syncPoints,timeline,duration,lesson.timingFit.duration);
    else if(!reference)soundslicePoints(syncPoints,timeline,duration);
  }finally{
    clearTimeout(timeout);
    player?.destroy();
    if(localFile)URL.revokeObjectURL(url);
  }
}

// A fit is bound to the exact GP, reader, original points and measured
// recording. A score that carries a written meter cue still needs its pulse.
export async function verifyFitOffer(lesson,current){
  const {timingFit:fit,score,scorePulse,recording,syncPoints}=lesson;
  const pulse=scorePulse?.pulse;
  const binding=[fit.version,fit.reader,fit.hash,fit.duration,recording.url,syncPoints,pulse?.bars??null,pulse?.remove??null];
  if(!hasPulseVerifier() || fit.reader!==readerHash() ||
     await fingerprint(new TextEncoder().encode(JSON.stringify(binding)))!==fit.binding)
    throw Error('The score, reader, recording or timing changed. Prepare the fit again.');
  requireCurrent(current);
  if(scorePulse)return verifyPulseOffer(lesson,current);
  const bytes=score.bytes;
  if(bytes[0]!==80 || bytes[1]!==75 || bytes[2]!==3 || bytes[3]!==4 || await fingerprint(bytes)!==fit.hash)
    throw Error('The score does not match this timing fit.');
  requireCurrent(current);
  const gpif=await readGpif(bytes);
  const check=()=>{
    requireCurrent(current);
    if(!hasPulseVerifier() || fit.reader!==readerHash() || !gpif || legacyFields(gpif).length ||
       checkScoreCompatibility(fit.hash,gpif).pulse)throw Error('Prepare this score again with the verified reader and original click.');
  };
  check();
  const evidence=inspect(bytes,gpif);
  if(evidence.bars.length)throw Error('The metronome correction is missing from the timing fit.');
  await checkRecording(lesson,null,evidence.timeline,current);
  check();
}

export async function verifyPulseOffer(lesson,current,localFile=null){
  const {checked,timeline,gpif}=await verify(lesson.score.bytes,lesson.scorePulse,current);
  requireCurrent(current);
  await checkRecording(lesson,localFile,timeline,current);
  requireCurrent(current);
  checkPulseBinding(checked,checked.hash,gpif);
  return checked;
}
