import {AppState} from './app-state.js';
import {briefErrorMs,validBriefErrorMs} from './brief-error-filter.js';

export function initBriefErrorControls(onChange,doc=globalThis.document) {
  const toggle=doc.getElementById('ignore-brief-errors');
  const duration=doc.getElementById('minimum-error-ms');
  const status=doc.getElementById('brief-error-availability');
  let previousExtra;
  function change(){
    const minErrorMs=Number(duration.value);
    if(toggle.disabled || !validBriefErrorMs(minErrorMs))return;
    onChange({ignoreBriefErrors:toggle.checked,minErrorMs});
    sync();
  }
  toggle.addEventListener('change',change);
  duration.addEventListener('change',change);
  function sync(){
    const ms=briefErrorMs(AppState.midi.minErrorMs);
    // Older versions accepted typed values such as 37 ms. Never round them.
    const extra=ms%5?ms:null;
    if(previousExtra!==extra){
      previousExtra=extra;
      const options=[];
      for(let n=5;n<=100;n++){
        if(n%5 && n!==extra)continue;
        const option=doc.createElement('option');
        option.value=String(n);
        option.textContent=n+' ms';
        options.push(option);
      }
      duration.replaceChildren(...options);
    }
    toggle.checked=AppState.midi.ignoreBriefErrors===true;
    toggle.disabled=AppState.media.editing || AppState.media.returning || !AppState.midi.activeInputId;
    duration.disabled=toggle.disabled || !toggle.checked;
    if(duration.value!==String(ms))duration.value=String(ms);
    status.textContent=!AppState.midi.activeInputId?'Select a MIDI input in Settings to adjust the brief note filter.':AppState.media.editing?'Close the sync editor to use practice filters.':'';
  }
  sync();return {sync};
}
