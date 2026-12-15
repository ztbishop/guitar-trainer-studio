// Display preferences and form wiring; native rendering stays in the host.
import {APPEARANCES,applyAppearance} from './appearance.js';
import {AppState} from './app-state.js';
import {saveDisplayPreferences,effectiveChordDiagramPlacement,NOTE_SPACINGS,SCORE_LAYOUTS,SCORE_DISPLAYS,TAB_RHYTHMS} from './display-preferences.js';
import {visibleTab} from './score-display.js';

export function initDisplayControls(onChange,onToolbarChange) {
  const slider=document.getElementById('score-zoom');
  const number=document.getElementById('score-zoom-number');
  const down=document.getElementById('score-zoom-down');
  const up=document.getElementById('score-zoom-up');
  const scroll=document.getElementById('score-auto-scroll');
  const fullscreen=document.getElementById('fullscreen-on-play');
  const hideToolbar=document.getElementById('hide-toolbar-on-play');
  const chordDiagrams=document.getElementById('chord-diagram-placement');
  const chordDiagramHelp=document.getElementById('chord-diagram-help');
  const fretboard=document.getElementById('show-fretboard');
  const appearance=document.getElementById('appearance');
  const noteSpacing=document.getElementById('note-spacing');
  const scoreLayout=document.getElementById('score-layout');
  const scoreDisplay=document.getElementById('score-display');
  const tabRhythm=document.getElementById('tab-rhythm');
  const scoreDisplayHelp=document.getElementById('score-display-help');
  const layoutSummary=document.getElementById('display-layout-summary');
  const tabSummary=document.getElementById('display-tab-summary');
  function sync() {
    slider.value=number.value=String(AppState.ui.zoomPercent);
    down.disabled=AppState.ui.zoomPercent<=50;up.disabled=AppState.ui.zoomPercent>=200;
    scroll.checked=AppState.ui.autoScroll;fullscreen.checked=AppState.ui.fullscreenOnPlay;
    hideToolbar.checked=AppState.ui.hideToolbarOnPlay;
    if(appearance)appearance.value=AppState.ui.appearance;
    if(noteSpacing)noteSpacing.value=AppState.ui.noteSpacing;
    if(scoreLayout)scoreLayout.value=AppState.ui.scoreLayout;
    if(scoreDisplay)scoreDisplay.value=AppState.ui.scoreDisplay;
    if(tabRhythm){tabRhythm.value=AppState.ui.tabRhythm;tabRhythm.disabled=!AppState.score || !visibleTab(AppState);}
    if(scoreDisplayHelp)scoreDisplayHelp.textContent=AppState.score && ['both','tab'].includes(AppState.ui.scoreDisplay) && !visibleTab(AppState)
      ? 'No written tab on these tracks; showing notation.'
      : '';
    const noDiagrams=AppState.scoreHasChordDiagrams===false;
    if(chordDiagrams){chordDiagrams.value=effectiveChordDiagramPlacement(AppState);chordDiagrams.disabled=noDiagrams;}
    if(chordDiagramHelp)chordDiagramHelp.textContent=noDiagrams
      ? 'No chord diagrams in this score.'
      : '';
    if(fretboard)fretboard.checked=AppState.ui.showFretboard;
    if(layoutSummary && scoreLayout?.selectedOptions && noteSpacing?.selectedOptions){
      const layout=scoreLayout.value==='file'?'Book mode':scoreLayout.selectedOptions[0].text;
      layoutSummary.textContent=layout+' · '+noteSpacing.selectedOptions[0].text;
    }
    if(tabSummary && tabRhythm?.selectedOptions && chordDiagrams?.selectedOptions){
      const rhythm=tabRhythm.disabled?'No tab':tabRhythm.selectedOptions[0].text;
      const diagrams=noDiagrams?'No diagrams':chordDiagrams.selectedOptions[0].text;
      tabSummary.textContent=rhythm+' · '+diagrams;
    }
  }
  function zoom(value) {
    if(String(value).trim()!=='' && Number.isFinite(Number(value))) {
      AppState.ui.zoomPercent=Math.max(50,Math.min(200,Number(value)));
      saveDisplayPreferences(AppState);
      onChange();
    }
    sync();
  }
  slider.addEventListener('input',()=>zoom(slider.value));
  number.addEventListener('change',()=>zoom(number.value));
  number.addEventListener('blur',()=>zoom(number.value));
  number.addEventListener('keydown',event=>{if(event.key==='Enter')zoom(number.value);});
  function step(direction) {
    const pending=Number(number.value);
    const value=String(number.value).trim()!=='' && Number.isFinite(pending) ? Math.max(50,Math.min(200,pending)) : AppState.ui.zoomPercent;
    zoom(value+direction*5);
  }
  down.addEventListener('click',()=>step(-1));
  up.addEventListener('click',()=>step(1));
  scroll.addEventListener('change',()=>{AppState.ui.autoScroll=scroll.checked;saveDisplayPreferences(AppState);onChange();sync();});
  fullscreen.disabled=typeof document.documentElement?.requestFullscreen!=='function';
  fullscreen.addEventListener('change',()=>{AppState.ui.fullscreenOnPlay=fullscreen.checked;saveDisplayPreferences(AppState);sync();});
  hideToolbar.addEventListener('change',()=>{
    AppState.ui.hideToolbarOnPlay=hideToolbar.checked;
    saveDisplayPreferences(AppState);
    onToolbarChange?.();
  });
  chordDiagrams?.addEventListener('change',()=>{
    if(AppState.scoreHasChordDiagrams===false){sync();return;}
    AppState.ui.chordDiagramPlacement=chordDiagrams.value;
    saveDisplayPreferences(AppState);
    onChange();
    sync();
  });
  for(const [control,key,choices] of [[appearance,'appearance',APPEARANCES],[noteSpacing,'noteSpacing',NOTE_SPACINGS],[scoreLayout,'scoreLayout',SCORE_LAYOUTS],[scoreDisplay,'scoreDisplay',SCORE_DISPLAYS],[tabRhythm,'tabRhythm',TAB_RHYTHMS]])
    control?.addEventListener('change',()=>{
      if(control.disabled || !choices.includes(control.value)){sync();return;}
      AppState.ui[key]=control.value;applyAppearance(AppState.ui.appearance);saveDisplayPreferences(AppState);onChange();sync();
    });
  sync();
  return {sync};
}
