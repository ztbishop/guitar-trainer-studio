import {frameTask} from './frame-task.js';

// Wait holds the native player between notes. Its own gate, including
// count-in, determines when the transport offers Pause instead of Play.
export function playbackRunning(state) {
  if(state.mode==='wait' && !state.media.editing) {
    return Boolean(state.countInActive || (state.waitTrainer?.active && state.waitTrainer.phase!=='paused'));
  }
  return Boolean(state.countInActive || state.isPlaying);
}

export function initPlaybackToolbar(state,closeMenus,togglePlayback) {
  const toolbar=document.getElementById('static-menu');
  const play=document.getElementById('play-pause-button');
  const pause=document.getElementById('btn-floating-pause');
  // Keep the sync editor's preview and audition tools available.
  const hideToolbar=()=>state.ui.hideToolbarOnPlay && !state.media.editing && playbackRunning(state);

  function setHidden(hide) {
    if(toolbar.hidden===hide)return;
    const active=document.activeElement;
    const moveFocus=hide ? toolbar.contains(active) || active?.closest('.toolbar-popup') : active===pause;
    if(hide)closeMenus();
    toolbar.hidden=hide;
    pause.hidden=!hide;
    if(moveFocus)(hide?pause:play).focus({preventScroll:true});
  }

  pause.addEventListener('click',()=>{
    // A delayed activation after completion must never restart practice.
    if(pause.hidden || !hideToolbar())return;
    togglePlayback();
    if(!hideToolbar())setHidden(false);
  });

  // Count-in can end just before the worker reports playback. Recheck
  // after the next frame instead of briefly shrinking the score between
  // those events. This defers only the layout, never the pause action.
  const restore=frameTask(frameTask(()=>{
    if(!hideToolbar())setHidden(false);
  }));
  return function syncPlaybackToolbar() {
    if(hideToolbar())setHidden(true);
    else if(toolbar.hidden)restore();
  };
}
