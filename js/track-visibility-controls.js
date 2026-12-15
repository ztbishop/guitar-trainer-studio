// Checkbox presentation only; bootstrap injects the native display action.
import {AppState} from './app-state.js';
import {practiceTrackIds} from './practice-tracks.js';
import {friendlyTrackName,trackId} from './track-visibility.js';

export function initTrackVisibilityControls(onChange) {
  const list=document.getElementById('custom-track-list');
  const panel=document.getElementById('custom-track-selection');
  const summary=document.getElementById('display-tracks-summary');
  const radios=[...document.querySelectorAll('input[name="view-mode"]')];
  let signature='';
  function sync() {
    if(!list || !panel)return;
    panel.hidden=AppState.viewMode!=='custom';
    if(summary)summary.textContent=AppState.viewMode==='custom'?'Custom':AppState.viewMode==='all-tracks'?'All tracks':'Practice tracks only';
    for(const radio of radios){radio.checked=radio.value===AppState.viewMode;radio.disabled=!AppState.playerReady;}
    const practice=practiceTrackIds(AppState);
    const next=JSON.stringify([AppState.tracks.map(t=>[t.index,t.name]),practice,AppState.customTrackIds,AppState.playerReady]);
    if(next===signature)return;
    const focused=list.contains(document.activeElement)?document.activeElement.value:null;
    signature=next;list.replaceChildren();
    for(const [index,track] of AppState.tracks.entries()) {
      const id=trackId(track,index),label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');
      label.className='toggle-row';input.type='checkbox';input.value=id;
      const required=practice.includes(id);
      input.checked=required || AppState.customTrackIds.includes(id);input.disabled=required || !AppState.playerReady;
      text.textContent=`${index+1}. ${friendlyTrackName(track.name)||`Track ${index+1}`}${required?' (practice)':''}`;
      input.addEventListener('change',()=>{
        const ids=AppState.customTrackIds.filter(value=>value!==id);
        if(input.checked)ids.push(id);
        if(!ids.length)ids.push(...practice);
        if(!ids.length){input.checked=true;return;}
        onChange('custom',ids);sync();
      });
      label.append(input,text);list.append(label);
      if(id===focused)input.focus();
    }
  }
  for(const radio of radios)radio.addEventListener('change',()=>{if(radio.checked){onChange(radio.value);sync();}});
  sync();return {sync};
}
