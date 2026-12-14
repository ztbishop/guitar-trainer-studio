// Native track IDs are numeric. Keep the first choice for guitar-specific
// tools and a stable, order-independent key for grading, history and PDF maps.
export function practiceTrackIds(state) {
  if (state.practiceTrackId == null) return [];
  return [String(state.practiceTrackId), ...(state.additionalPracticeTrackIds ?? [])];
}

export function practiceTrackKey(state) {
  if (state.practiceTrackId == null) return null;
  if (!state.additionalPracticeTrackIds?.length) return String(state.practiceTrackId);
  return practiceTrackIds(state).sort((a,b)=>Number(a)-Number(b)).join(',');
}

export function isPitchedTrack(track) {
  return !track.isPercussion && (!track.staves?.length || track.staves.some(staff=>!staff.isPercussion));
}

const idOf = (track,index) => String(track.index ?? index);
const storageKey = state => 'gts.practiceParts.' + state.currentScoreFile.hash;

// An older solo choice remains usable even if it is a drum track. Only
// pitched parts can be combined. Keep the backing list in score order.
export function setPracticeTracks(state, primary, extras = []) {
  const ids=state.tracks.map(idOf);
  const index=ids.indexOf(String(primary));
  if (index < 0) return false;
  state.practiceTrackId=ids[index];
  const requested=new Set(Array.isArray(extras)?extras:[]);
  state.additionalPracticeTrackIds=isPitchedTrack(state.tracks[index]) ?
    ids.filter((id,i)=>i!==index && requested.has(id) && isPitchedTrack(state.tracks[i])) : [];
  state.playbackTrackIds=ids.filter(id=>id!==state.practiceTrackId && !state.additionalPracticeTrackIds.includes(id));
  return true;
}

export function restorePracticeTracks(state, storage) {
  const first=state.tracks[0];
  if (!first) {
    state.practiceTrackId=null;
    state.additionalPracticeTrackIds=[];
    state.playbackTrackIds=[];
    return;
  }
  if (state.currentScoreFile?.hash) {
    try {
      storage ??= globalThis.window?.localStorage;
      const saved=JSON.parse(storage?.getItem(storageKey(state)) ?? 'null');
      if (Array.isArray(saved) && typeof saved[0]==='string' && setPracticeTracks(state,saved[0],saved.slice(1))) return;
    } catch { /* The selection can always be changed in memory. */ }
  }
  setPracticeTracks(state,idOf(first,0));
}

export function savePracticeTracks(state, storage) {
  if (!state.currentScoreFile?.hash || state.practiceTrackId==null) return;
  try {
    storage ??= globalThis.window?.localStorage;
    storage?.setItem(storageKey(state), JSON.stringify(practiceTrackIds(state)));
  } catch { /* Private browsing or unavailable storage. */ }
}
