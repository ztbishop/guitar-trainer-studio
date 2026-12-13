import {resolvePracticeRange} from './practice-range.js';

// A name can change or be reused. The score loader already hashes the original
// bytes, including when a library copy is opened or a file needs conversion.
export const scoreLoopKey=hash=>'gts.scoreLoop.v1.'+hash;

export function saveScoreLoop(hash,timeline,{enabled,startIndex,endIndex},storage) {
  if(!hash || !resolvePracticeRange(timeline,startIndex,endIndex))return false;
  try {
    storage??=window.localStorage;
    if(!enabled && startIndex===0 && endIndex===timeline.measures.length-1) {
      storage.removeItem(scoreLoopKey(hash));
      return true;
    }
    storage.setItem(scoreLoopKey(hash),JSON.stringify({enabled,startIndex,endIndex,steps:timeline.measures.length}));
    return true;
  } catch {return false;}
}

export function readScoreLoop(hash,timeline,storage) {
  if(!hash || !timeline?.measures.length)return null;
  try {
    storage??=window.localStorage;
    const saved=JSON.parse(storage.getItem(scoreLoopKey(hash)));
    if(typeof saved?.enabled!=='boolean' || saved.steps!==timeline.measures.length)return null;
    const {enabled,startIndex,endIndex}=saved;
    // Indices count visits in playback order, so a second pass stays a
    // second pass. Rebuild the exact tick range from the current score.
    const range=resolvePracticeRange(timeline,startIndex,endIndex);
    if(range)return {enabled,startIndex,endIndex,range:enabled?range:null};
  } catch { /* Ignore unreadable, older or damaged entries. */ }
  return null;
}
