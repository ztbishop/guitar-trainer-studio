// Practice action wiring only; session modules own grading and transport policy.
import {AppState} from './app-state.js';
import {initPracticeHistory} from './practice-history.js';

export function initAttemptControls(onReset,selectSuggestion) {
  const toolbarReset=document.getElementById('stop-button');
  const reset=document.getElementById('practice-reset');
  const history=initPracticeHistory(AppState,selectSuggestion);
  const recordResult=()=>history?.();
  reset?.addEventListener('click',()=>{
    if(toolbarReset.disabled)return;
    onReset();
    document.getElementById('play-pause-button').focus({preventScroll:true});
  });
  function sync() {
    recordResult();
    if(reset) {
      const text=AppState.practiceLoop.enabled?'Reset loop':'Reset score';
      if(reset.textContent!==text)reset.textContent=text;
      if(reset.disabled!==toolbarReset.disabled)reset.disabled=toolbarReset.disabled;
    }
  }
  sync();
  return {sync,recordResult,selectSuggestion};
}
