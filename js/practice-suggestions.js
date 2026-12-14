import {practiceTrackKey} from './practice-tracks.js';
// Read published feedback only. Visits are positions in the performed score,
// so a mistake on the second pass never sends the player back to the first.
export function validPassage({startIndex,endIndex}={},steps) {
  return Number.isSafeInteger(steps) && Number.isSafeInteger(startIndex) && Number.isSafeInteger(endIndex) &&
    startIndex>=0 && endIndex>=startIndex && endIndex<steps;
}

export function practiceReview(events,trainer,steps) {
  const measures=new Set(),errors=new Map(),passages=[];
  for(const record of trainer.history || []) {
    const wrong=record.wrongCount || record.wrongNotes?.length || 0;
    if(wrong || record.unconfirmedMidi!=null)errors.set(record.eventId,{wrong,partial:record.unconfirmedMidi!=null});
  }
  for(const event of events) {
    const error=errors.get(event.id);
    // Several displayed notes can represent one missed unison. Count a
    // missed onset once for ranking, including an unconfirmed Wait chord.
    const missed=error?.partial || event.notes.some(note=>trainer.noteStates?.[note.id]==='missed');
    if(!error && !missed)continue;
    measures.add(String(event.measureNumber)+(event.occurrence>1?' (visit '+event.occurrence+')':''));
    const index=event.playbackMeasureIndex;
    if(!Number.isInteger(index) || index<0 || index>=steps)continue;
    const startIndex=Math.max(0,index-1),endIndex=Math.min(steps-1,index+1);
    const weight=(error?.wrong || 0)+Number(missed);
    const previous=passages.at(-1);
    if(previous && previous.endIndex>=startIndex) {
      previous.endIndex=Math.max(previous.endIndex,endIndex);
      previous.weight+=weight;
    } else passages.push({startIndex,endIndex,weight});
  }
  const suggestions=passages.sort((a,b)=>b.weight-a.weight || a.startIndex-b.startIndex)
    .slice(0,3).map(({startIndex,endIndex})=>({startIndex,endIndex}));
  return {measures:[...measures],suggestions};
}

export function historicalSuggestions(state,trainer,previousPass) {
  const scoreHash=state.currentScoreFile?.hash,steps=state.playbackTimeline?.measures.length;
  if(!scoreHash || !steps || state.practiceTrackId==null)return {};
  const events=state.expectedEvents;
  // Wait publishes the finished pass after entering a new gate. Read only
  // the tail belonging to that pass, never the new gate's note states.
  const feedback=previousPass ? {history:trainer.passHistory.slice(-events.length)
    .filter(record=>record.pass===trainer.pass-1)} : trainer;
  const {suggestions}=practiceReview(events,feedback,steps);
  return suggestions.length?{scoreHash,trackId:practiceTrackKey(state),steps,suggestions}:{};
}

export function matchesPracticeTrack(state,row) {
  return Boolean(row.scoreHash && row.scoreHash===state.currentScoreFile?.hash &&
    row.trackId===practiceTrackKey(state) && row.steps===state.playbackTimeline?.measures.length);
}

export function renderSuggestions(container,ranges,select,disabled=false) {
  container.replaceChildren();
  container.hidden=!ranges.length;
  if(!ranges.length)return;
  const label=document.createElement('span');
  label.textContent='Loop to review';
  container.append(label);
  for(const range of ranges) {
    const {startIndex,endIndex}=range;
    const text=startIndex===endIndex?String(startIndex+1):(startIndex+1)+'–'+(endIndex+1);
    const button=document.createElement('button');
    button.type='button';
    button.textContent='↻ '+text;
    button.disabled=disabled;
    button.title='Try a temporary loop at '+text+' in playback order. Your saved loop stays unchanged.';
    button.setAttribute('aria-label','Loop to review '+text+' in playback order');
    button.addEventListener('click',()=>select(range));
    container.append(button);
  }
  if(container.id==='result-suggestions') {
    const hint=document.createElement('small');
    hint.textContent='Try a passage without changing your saved loop.';
    container.append(hint);
  }
}
