// Practice action wiring only; session modules own grading and transport policy.
import {AppState} from './app-state.js';
import {initPracticeHistory} from './practice-history.js';

export function initAttemptControls(onNewAttempt,onRetry,selectSuggestion) {
  const button=document.getElementById('new-attempt-here');
  const retry=document.getElementById('practice-retry');
  const history=initPracticeHistory(AppState,selectSuggestion);
  const recordResult=()=>history?.();
  const enabled=()=>!AppState.listenOnly && AppState.playerReady && AppState.expectedEvents.length>0;
  const canRetry=()=>enabled() && !AppState.media.editing && !AppState.media.returning &&
    !AppState.countInActive && !AppState.isPlaying && (AppState.mode==='wait' ?
      ['paused','complete'].includes(AppState.waitTrainer?.phase) : AppState.trainer.sessionStarted);
  button?.addEventListener('click',()=>{if(enabled())onNewAttempt();});
  retry?.addEventListener('click',()=>{
    if(retry.hidden || !canRetry())return;
    onRetry();
    document.getElementById('play-pause-button').focus({preventScroll:true});
  });
  function sync() {
    recordResult();
    if(button)button.disabled=!enabled();
    if(retry) {
      const text=AppState.practiceLoop.enabled?'Retry loop':'Retry from start';
      if(retry.textContent!==text)retry.textContent=text;
      const disabled=!canRetry();
      if(retry.disabled!==disabled)retry.disabled=disabled;
    }
  }
  sync();
  return {sync,recordResult,selectSuggestion};
}
