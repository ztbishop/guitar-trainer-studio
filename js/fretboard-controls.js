// Instrument view and display preferences. Navigation is injected by bootstrap.
import {AppState} from './app-state.js';
import {saveDisplayPreferences,FRETBOARD_VIEWS,FRETBOARD_LABELS,INSTRUMENT_VIEWS} from './display-preferences.js';
export function initFretboardControls(onChange,onStep) {
  const get=id=>document.getElementById(id);
  const popup=get('fretboard-options');
  const gear=get('fretboard-settings');
  const offer=get('track-keyboard-offer');
  const trackNote=get('track-keyboard-note');
  let currentTrack,canOffer=false,temporaryKeyboard=false;
  const restore=get('btn-instrument-toggle'),hide=get('fretboard-close'),visible=get('show-fretboard');
  const instrument=()=>temporaryKeyboard?'keyboard':AppState.ui.instrumentView;
  function syncToggle() {
    restore.hidden=visible.checked;
    restore.textContent='Show '+instrument();
  }
  function setVisible(show) {
    visible.checked=show;
    visible.dispatchEvent(new Event('change'));
  }
  hide.addEventListener('click',()=>{
    setVisible(false);
    [restore,get('btn-display'),get('btn-more'),get('btn-floating-pause')]
      .find(button=>button?.offsetWidth)?.focus({preventScroll:true});
  });
  restore.addEventListener('click',()=>{
    setVisible(true);
    hide.focus({preventScroll:true});
    // A short viewport can scroll the whole workspace below the score.
    requestAnimationFrame(()=>{
      if(visible.checked)get('fretboard-container').scrollIntoView({block:'nearest'});
    });
  });
  visible.addEventListener('change',syncToggle);
  syncToggle();
  function setTrack(track,needsKeyboard) {
    if(track!==currentTrack)temporaryKeyboard=false;
    currentTrack=track;
    canOffer=needsKeyboard;
    syncToggle();
  }
  get('show-track-keyboard').addEventListener('click',()=>{
    if(offer.hidden)return;
    // Never write this choice to AppState.ui. Other display settings may
    // be saved while the player is looking at this track.
    temporaryKeyboard=true;
    onChange();
    gear.focus({preventScroll:true});
  });
  function close(){popup.hidePopover?.();popup.hidden=true;gear.setAttribute('aria-expanded','false');}
  function position() {
    const anchor=gear.getBoundingClientRect();
    popup.style.left=Math.max(8,Math.min(anchor.right+6,window.innerWidth-popup.offsetWidth-8))+'px';
    popup.style.top=Math.max(8,Math.min(anchor.bottom-popup.offsetHeight,window.innerHeight-popup.offsetHeight-8))+'px';
  }
  gear.addEventListener('click',()=>{
    if(!popup.hidden){close();return;}
    popup.hidden=false;popup.showPopover?.();gear.setAttribute('aria-expanded','true');
    position();
  });
  window.addEventListener('resize',close);
  function dismiss(){close();gear.focus({preventScroll:true});}
  get('fretboard-options-close').addEventListener('click',dismiss);
  // Dismiss before a toolbar trigger handles its own click and stops propagation.
  document.addEventListener('click',event=>{
    if(!popup.hidden && !get('fretboard-tools').contains(event.target))close();
  },true);
  get('fretboard-tools').addEventListener('keydown',event=>{if(event.key==='Escape')dismiss();});
  function saveInstrument(view) {
    if(!INSTRUMENT_VIEWS.includes(view))return;
    temporaryKeyboard=false;
    AppState.ui.instrumentView=view;
    saveDisplayPreferences(AppState);
    onChange();
  }
  get('instrument-view').addEventListener('change',event=>saveInstrument(event.target.value));
  // A select sends no change event when Keyboard is already displayed.
  get('keep-keyboard').addEventListener('click',()=>{
    saveInstrument('keyboard');
    get('instrument-view').focus({preventScroll:true});
  });
  for(const [id,key,values] of [['fretboard-view','fretboardView',FRETBOARD_VIEWS],['fretboard-labels','fretboardLabels',FRETBOARD_LABELS]]) {
    get(id).addEventListener('change',event=>{
      if(!values.includes(event.target.value))return;
      AppState.ui[key]=event.target.value;
      saveDisplayPreferences(AppState);
      onChange();
    });
  }
  get('fretboard-left').addEventListener('change',event=>{
    AppState.ui.leftHanded=event.target.checked;
    saveDisplayPreferences(AppState);
    onChange();
  });
  get('fretboard-alternates').addEventListener('change',event=>{
    AppState.ui.showAlternatePositions=event.target.checked;saveDisplayPreferences(AppState);onChange();
  });
  get('fretboard-help').addEventListener('click',()=>{
    get('fretboard-local-help').hidden=!get('fretboard-local-help').hidden;
    get('fretboard-help').setAttribute('aria-expanded',String(!get('fretboard-local-help').hidden));
    position();
  });
  get('fretboard-previous').addEventListener('click',()=>onStep(-1));
  get('fretboard-next').addEventListener('click',()=>onStep(1));
  let displayedInstrument;
  return {setTrack,instrument,sync({previous=false,next=false,hasPositions=false}={}) {
    const view=instrument();
    const hideOffer=view!=='fretboard' || !canOffer || hasPositions;
    const hideNote=!temporaryKeyboard;
    if(offer.hidden!==hideOffer)offer.hidden=hideOffer;
    if(displayedInstrument!==view || trackNote.hidden!==hideNote) {
      displayedInstrument=view;
      syncToggle();
      const keyboard=displayedInstrument==='keyboard';
      get('instrument-view').value=displayedInstrument;
      trackNote.hidden=hideNote;
      get('fretboard-content').hidden=keyboard;
      get('keyboard-content').hidden=!keyboard;
      get('fretboard-only-options').hidden=keyboard;
      get('fretboard-only-help').hidden=keyboard;
      get('keyboard-help').hidden=!keyboard;
      if(!popup.hidden)position();
    }
    get('fretboard-view').value=AppState.ui.fretboardView;
    get('fretboard-labels').value=AppState.ui.fretboardLabels;
    get('fretboard-left').checked=AppState.ui.leftHanded;
    get('fretboard-alternates').checked=AppState.ui.showAlternatePositions;
    get('fretboard-left').disabled=!AppState.ui.showFretboard;
    get('fretboard-previous').disabled=!previous;
    get('fretboard-next').disabled=!next;
    if(!AppState.ui.showFretboard)close();
    return view;
  }};
}
