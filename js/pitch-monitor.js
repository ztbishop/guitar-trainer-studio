// A read-only tap on accepted MIDI, independent of practice and score loading.
import {createPitchDiagnostics} from './pitch-diagnostics.js';

const KEY='gts.pitchDisplay';
const opacity=value=>[50,75,100].includes(value)?value:75;
const position=value=>['upper-left','bottom-center'].includes(value)?value:'near';
export function readPitchDisplay(storage){
  let saved;
  try{saved=JSON.parse((storage??globalThis.localStorage)?.getItem(KEY)??'null');}catch{}
  return {warnSteps:saved?.warnSteps!==false,
    gaugeOpacity:opacity(saved?.gaugeOpacity),gaugePosition:position(saved?.gaugePosition)};
}

const messages={
  disconnected:['Choose an input','Select your MIDI input above. No song is needed.'],
  off:['Bends ignored','Choose the pitch-bend range used by your converter to measure movement.'],
  waiting:['Waiting for a note','Pick one string and bend slowly, then release. Mute the other strings. No song is needed.'],
  'notes-only':['Notes only','Try a slow bend on one held note. If you only see new notes, check that your converter sends pitch bends.'],
  unclear:['Keep testing','Repeat the slow bend. Hold partway between two pitches, then release.'],
  stepped:['Semitone steps only','Pitch moved in multiples of 100¢. Check the bend range and try continuous pitch on your converter.'],
  continuous:['Fine pitch detected','MIDI includes pitches between frets. Keep the range matched to your converter.']
};

export function initPitchMonitor(state,refresh){
  const get=id=>document.getElementById(id);
  function label(id,text){
    const el=get(id);
    if(el.textContent!==text)el.textContent=text;
  }
  const test=createPitchDiagnostics(),prefs=readPitchDisplay();
  const warn=get('warn-pitch-steps'),background=get('pitch-gauge-opacity');
  const placement=get('pitch-gauge-position'),reset=get('pitch-test-reset');
  const section=get('midi-diagnostics');
  section.addEventListener('toggle',()=>{
    if(section.open)section.querySelector('summary').scrollIntoView({block:'start'});
  });
  function apply(){
    warn.checked=prefs.warnSteps;
    background.value=String(prefs.gaugeOpacity);
    placement.value=prefs.gaugePosition;
    get('bend-feedback').style.setProperty('--gauge-opacity',prefs.gaugeOpacity+'%');
  }
  apply();
  for(const control of [warn,background,placement])control.addEventListener('change',()=>{
    prefs.warnSteps=warn.checked;
    prefs.gaugeOpacity=opacity(Number(background.value));
    prefs.gaugePosition=position(placement.value);
    apply();
    try{globalThis.localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}
    refresh();
  });
  reset.addEventListener('click',()=>{test.reset();refresh();});

  // Keep the sample across songs and presets until the routing or scale changes.
  let route;
  function render(){
    const {activeInputId,singleChannel,hexChannelBase,hexChannelReverse,pitchBendRange:range}=state.midi;
    const current=JSON.stringify([activeInputId,state.inputMode,singleChannel,hexChannelBase,hexChannelReverse,range]);
    if(current!==route){test.reset();route=current;}
    const sample=test.snapshot();
    const kind=!activeInputId?'disconnected':!range?'off':sample.classification;
    const warning=kind==='stepped' && prefs.warnSteps &&
      (state.slideGuitar!=='standard' || state.bendAccuracy==='accurate');
    state.ui.pitchStepWarning=warning;
    get('pitch-step-warning').hidden=!warning;
    const [status,hint]=messages[kind];
    if(section.dataset.pitch!==kind)section.dataset.pitch=kind;
    label('pitch-resolution',status);
    reset.disabled=!sample.noteCount;
    label('pitch-guidance',sample.ambiguous?'Mute the other strings and pick again to isolate one pitch.':hint);
  }
  return {observe:note=>test.observe(note,state.midi.pitchBendRange),reset:test.reset,render,
    get gaugePosition(){return prefs.gaugePosition;}};
}
