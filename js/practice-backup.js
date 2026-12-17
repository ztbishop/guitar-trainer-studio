import {editionKey,copyFields} from './library-copy.js';
// Optional data alongside the existing portable library format. All storage
// keys are derived from validated score bytes, never supplied by a backup.
import {scoreLoopKey} from './score-loops.js';
import {validPassage} from './practice-suggestions.js';
import {HISTORY_LIMIT,historySummary,readHistory,mergeHistory} from './practice-history-data.js';
import {measureIntervals,recordingLoop,tapPassages} from './pdf-recording-timing.js';

export const pdfLoopKey=(hash,mediaHash)=>'gts.pdf.recording.taps.v1.'+hash+'.'+mediaHash+'.loop.v1';
const keyFor=score=>score.pdfRecording?pdfLoopKey(editionKey(score),score.pdfRecording.mediaHash):scoreLoopKey(editionKey(score));

function cleanLoop(score,value) {
  if(!value || typeof value!=='object')return null;
  const pair=score.pdfRecording;
  if(!pair) {
    const {enabled,startIndex,endIndex,steps}=value;
    return typeof enabled==='boolean' && validPassage(value,steps)?{enabled,startIndex,endIndex,steps}:null;
  }
  const {first,last,start,end}=value;
  if(!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first<1 || last<first ||
      !pair.boxes[first] || !pair.boxes[last])return null;
  if(start===undefined && end===undefined)return {first,last};
  if(!Number.isFinite(start) || !Number.isFinite(end) || start<0 || end<=start)return null;
  // Do not expand arbitrary measure counts from an imported timing file.
  if(tapPassages(pair.anchors).reduce((n,p)=>n+p.count,0)>100000)return null;
  const range=recordingLoop(measureIntervals(pair.anchors,pair.estimates),first,last,(start+end)/2);
  return range && range.start===start && range.end===end?{first,last,start,end}:null;
}

export function exportPractice(scores,includeHistory,storage) {
  const practice={version:1,loops:[]};
  try {
    storage??=globalThis.localStorage;
    if(!storage)return {...practice,incomplete:true};
    for(const score of scores) {
      const raw=storage.getItem(keyFor(score));
      if(!raw)continue;
      let loop;
      try {loop=cleanLoop(score,JSON.parse(raw));} catch { /* Skip a damaged selection. */ }
      if(!loop){practice.incomplete=true;continue;}
      practice.loops.push({...copyFields(score.copyId),hash:score.hash,...(score.pdfRecording?{mediaHash:score.pdfRecording.mediaHash}:{}),loop});
    }
    if(includeHistory)practice.history=readHistory(storage);
  } catch {practice.incomplete=true;}
  return practice;
}

// Called only after IndexedDB commits. Missing or blocked browser storage
// must never roll back the library or prevent an independent row restoring.
export function restorePractice(practice,scores,storage,replaceLoops) {
  const result={loopsAdded:0,historyAdded:0,incomplete:Boolean(practice?.incomplete)};
  if(practice?.version!==1 || !Array.isArray(practice.loops))return {...result,incomplete:true};
  try {storage??=globalThis.localStorage;} catch {return {...result,incomplete:true};}
  const byHash=new Map(scores.map(score=>[editionKey(score),score]));
  const seen=new Set();
  for(const entry of practice.loops) {
    const score=byHash.get(editionKey(entry));
    if(!score || entry?.hash!==score.hash || entry?.copyId!==score.copyId || seen.has(editionKey(score)) || score.pdfRecording?.mediaHash!==entry.mediaHash) {
      result.incomplete=true;
      continue;
    }
    seen.add(editionKey(score));
    try {
      const key=keyFor(score);
      if(!replaceLoops?.has(editionKey(score)) && storage.getItem(key)!=null)continue;
      const loop=cleanLoop(score,entry.loop);
      if(!loop){result.incomplete=true;continue;}
      storage.setItem(key,JSON.stringify(loop));
      result.loopsAdded++;
    } catch {result.incomplete=true;}
  }
  if(practice.history!==undefined) {
    if(!Array.isArray(practice.history) || practice.history.length>HISTORY_LIMIT)return {...result,incomplete:true};
    const rows=practice.history.map(historySummary).filter(Boolean);
    if(rows.length!==practice.history.length)result.incomplete=true;
    if(rows.length)try {result.historyAdded=mergeHistory(storage,rows);} catch {result.incomplete=true;}
  }
  return result;
}
