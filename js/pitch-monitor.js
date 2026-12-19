// A read-only tap on accepted MIDI, independent of practice and score loading.
import {createPitchDiagnostics} from './pitch-diagnostics.js';
import {midiToNoteName} from './note-utils.js';

const KEY='gts.pitchDisplay';
const opacity=value=>[50,75,100].includes(value)?value:75;
const position=value=>['upper-left','bottom-center'].includes(value)?value:'near';
export function readPitchDisplay(storage){
  let saved;
  try{saved=JSON.parse((storage??globalThis.localStorage)?.getItem(KEY)??'null');}catch{}
  return {livePitch:saved?.livePitch!==false,warnSteps:saved?.warnSteps!==false,
    gaugeOpacity:opacity(saved?.gaugeOpacity),gaugePosition:position(saved?.gaugePosition),
    forceGauges:saved?.forceGauges===true};
}

const messages={
  disconnected:['Choose an input','Select your MIDI input above. No song is needed.'],
  off:['Bends ignored','Choose the pitch-bend range used by your converter to measure movement.'],
  waiting:['Waiting for a note','Pick one string and bend slowly, then release. Mute the other strings. No song is needed.'],
  'notes-only':['Notes only','Try a slow bend on one held note. If you only see new notes, check that your converter sends pitch bends.'],
  unclear:['Keep testing','Repeat the slow bend. Hold partway between two pitches, then release.'],
  stepped:['Semitone steps only','Pitch moved in multiples of 100¢. Check the bend range and try continuous pitch on your converter.'],
  continuous:['Fine pitch detected','MIDI includes pitches between frets. Check your range with a whole-tone bend of about 200¢.']
};
const name=midi=>midiToNoteName(midi).replace('#','♯');
const signed=value=>value>0?'+'+value:String(value);
const count=(n,label)=>n+' '+label+(n===1?'':'s');

export function initPitchMonitor(state,refresh){
  const get=id=>document.getElementById(id);
  function label(id,text){
    const el=get(id);
    if(el.textContent!==text)el.textContent=text;
  }
  const test=createPitchDiagnostics(),prefs=readPitchDisplay();
  const live=get('live-pitch'),warn=get('warn-pitch-steps'),background=get('pitch-gauge-opacity');
  const placement=get('pitch-gauge-position'),force=get('force-pitch-gauges');
  const panel=get('live-pitch-panel'),dot=get('pitch-dot'),reset=get('pitch-test-reset');
  const section=get('midi-diagnostics');
  section.addEventListener('toggle',()=>{
    if(section.open)section.querySelector('summary').scrollIntoView({block:'start'});
  });
  function apply(){
    live.checked=prefs.livePitch;
    warn.checked=prefs.warnSteps;
    background.value=String(prefs.gaugeOpacity);
    placement.value=prefs.gaugePosition;
    force.checked=prefs.forceGauges;
    get('bend-feedback').style.setProperty('--gauge-opacity',prefs.gaugeOpacity+'%');
    panel.hidden=!prefs.livePitch;
  }
  apply();
  for(const control of [live,warn,background,placement,force])control.addEventListener('change',()=>{
    prefs.livePitch=live.checked;
    prefs.warnSteps=warn.checked;
    prefs.gaugeOpacity=opacity(Number(background.value));
    prefs.gaugePosition=position(placement.value);
    prefs.forceGauges=force.checked;
    apply();
    try{globalThis.localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}
    refresh();
  });
  reset.addEventListener('click',()=>{test.reset();refresh();});

  // A different routing or scale invalidates the sample. Starting a song,
  // changing the practice preset and hiding the readout do not.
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
    label('pitch-resolution',prefs.livePitch || warning?status:'');
    reset.disabled=!sample.noteCount;
    if(!prefs.livePitch)return;
    const {rawMidi,midi,cents,channel,bendValue,soundingMidi,held,ambiguous}=sample;
    const measured=midi!==null && !!range;
    label('pitch-note',midi===null?'—':name(midi));
    label('pitch-offset',!measured?'':!cents?'Centered':Math.abs(cents)+(cents<0?'¢ flat':'¢ sharp'));
    label('pitch-channel',channel?(held?'Held':'Released')+' · Ch '+channel:'');
    dot.hidden=!measured;
    if(measured)dot.style.left=(50+cents)+'%';
    const movement=measured?' · '+signed(Math.round((soundingMidi-rawMidi)*100))+'¢':'';
    label('pitch-movement',ambiguous?'Several notes share this channel':rawMidi===null?'Pick a single note':
      'From '+name(rawMidi)+movement+' · Wheel '+signed(bendValue));
    label('pitch-sample',[count(sample.noteCount,'note'),count(sample.bendCount,'pitch change'),
      range?'Range ±'+range:'Bends ignored'].join(' · '));
    label('pitch-guidance',ambiguous?'Mute the other strings and pick again to isolate one pitch.':hint);
  }
  return {observe:note=>test.observe(note,state.midi.pitchBendRange),reset:test.reset,render,
    get gaugePosition(){return prefs.gaugePosition;},
    get previewGauges(){return state.ui.showMidiDebug && prefs.forceGauges;}};
}
