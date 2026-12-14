import {validPassage} from './practice-suggestions.js';

export const HISTORY_KEY='gts.practiceHistory.v1';
export const HISTORY_LIMIT=50;
const count=n=>Number.isSafeInteger(n) && n>=0;

// Rebuild summaries from known fields. Legacy rows have no passage identity
// and remain readable without guessing a match from their title.
export function historySummary(row) {
  if(!row || !count(row.at) || !Number.isFinite(new Date(row.at).getTime()) ||
     !['wait','realtime'].includes(row.mode) ||
     ![row.title,row.track,row.loop].every(s=>typeof s==='string' && s.length<=160) ||
     ![row.speed,row.correct,row.wrong,row.missed,row.accuracy].every(count) ||
     row.accuracy>100)return null;
  const {at,mode,correct,wrong,missed,accuracy,title,track,speed,loop,scoreHash,trackId,steps,suggestions}=row;
  const summary={at,mode,correct,wrong,missed,accuracy,title,track,speed,loop};
  if(typeof scoreHash==='string' && /^[a-f0-9]{64}$/.test(scoreHash) &&
      typeof trackId==='string' && trackId.length<=4096 && /^\d{1,12}(,\d{1,12})*$/.test(trackId) &&
      Array.isArray(suggestions) && suggestions.length>0 && suggestions.length<=3 &&
      suggestions.every(range=>range && validPassage(range,steps))) {
    Object.assign(summary,{scoreHash,trackId,steps,suggestions:suggestions.map(({startIndex,endIndex})=>({startIndex,endIndex}))});
  }
  return summary;
}

export function readHistory(storage=localStorage) {
  const raw=storage.getItem(HISTORY_KEY);
  let rows;
  try{rows=JSON.parse(raw);}catch{return [];}
  return Array.isArray(rows)?rows.slice(0,HISTORY_LIMIT).map(historySummary).filter(Boolean):[];
}

export function mergeHistory(storage,incoming) {
  const current=readHistory(storage);
  const keys=new Set();
  const merged=[];
  for(const row of [...current,...incoming]) {
    const key=JSON.stringify(row);
    if(keys.has(key))continue;
    keys.add(key);
    merged.push(row);
  }
  const newest=merged.sort((a,b)=>b.at-a.at).slice(0,HISTORY_LIMIT);
  const added=newest.filter(row=>!current.includes(row)).length;
  if(added || newest.length!==current.length)storage.setItem(HISTORY_KEY,JSON.stringify(newest));
  return added;
}
