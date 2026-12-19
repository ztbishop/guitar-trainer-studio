import {midiToNoteName} from './note-utils.js';

function name(midi){
  const semitone=Math.round(midi),cents=Math.round((midi-semitone)*100);
  return midiToNoteName(semitone).replace('#','♯')+(cents?(cents>0?'+':'')+cents+'¢':'');
}

// Keep the scale fixed throughout a rise and release. The notch follows
// the current written destination, while the dot follows the MIDI pitch.
export function bendReading({path,step,mode,pitch,base,status,rangeCredit,notesOnly}) {
  if(status==='range')return {route:'Range credit',instruction:'Bend movement unverified'};
  const goal=path[Math.min(step,path.length-1)];
  const start=path[Math.max(0,Math.min(step,path.length-1)-1)];
  const low=Math.min(base,...path),high=Math.max(base,...path);
  const position=value=>Math.max(0,Math.min(100,100*(value-low+0.3)/(high-low+0.6)));
  const route=path.length===1?'Pre-bend to '+name(goal):
    name(step?start:path[0])+' → '+name(step?goal:path[1]);
  if(status==='preview')return {route,instruction:'Target '+name(goal),goal:position(goal)};
  const distance=Math.round((goal-pitch)*100);
  let instruction;
  if(status==='restart')instruction='Pick again on '+name(path[0]);
  else if(status==='incomplete')instruction='Incomplete · pick again';
  else if(status==='released')instruction='Released';
  else if(status==='reached'){
    if(Math.abs(distance)<=25)instruction='✓ Target reached';
    else if(mode==='moderate')instruction='✓ Halfway reached';
    else instruction='✓ Reached · now '+Math.abs(distance)+(distance>0?'¢ flat':'¢ sharp');
  }
  else if(!distance)instruction=notesOnly?'Target note received':'At target';
  else if(!step && !notesOnly)instruction='Start on '+name(path[0]);
  else instruction=(distance<0?'Lower':'Raise')+' by '+Math.abs(distance)+'¢';
  if(rangeCredit)instruction='Range credit · '+instruction;
  return {route,instruction,current:name(pitch),position:position(pitch),goal:position(goal)};
}

// Fit both written pitches on a fixed scale. Unlinked notes still have
// a semitone on either side. Clamp only the dot, never the measured pitch.
export function slideReading({from,goal,pitch,status,inside,cents:limit,notesOnly}) {
  const linked=Number.isFinite(from);
  const low=linked?Math.min(from,goal)-0.5:goal-1;
  const span=linked?Math.abs(goal-from)+1:2;
  const position=value=>Math.min(100,Math.max(0,100*(value-low)/span));
  const scale={route:linked?name(from)+' → '+name(goal):'Slide to '+name(goal),
    goal:position(goal),band:limit/span};
  if(status==='preview')return {...scale,
    instruction:limit?'Target band ±'+limit+'¢':'Target '+name(goal)};
  const cents=Math.round((pitch-goal)*100);
  const offset=cents===0?'Centered':Math.abs(cents)+(cents>0?'¢ sharp':'¢ flat');
  let instruction;
  if(status==='incomplete')instruction='Try again · '+offset;
  else if(status==='released')instruction='Released';
  else if(status==='holding')instruction='Hold · '+offset;
  else if(inside && notesOnly)instruction='Target note received';
  else if(inside)instruction=(status==='reached'?'✓ In tune':!limit || linked?'At target':'Wait for note')+' · '+offset;
  else instruction=(cents>0?'Move lower':'Move higher')+' · '+offset;
  return {...scale,current:name(pitch),instruction,position:position(pitch)};
}

let last=null,expired=null,hideTimer;
export function renderBendFeedback(live,doc=globalThis.document,preview=null,onExpire=null) {
  const panel=doc.getElementById('bend-feedback');
  // Wait can advance while the player is still bending. Keep tracking that
  // string, but never let its release timer mask a new written target.
  if(preview && live && !live.held && live.eventId!==preview.eventId)expired=live;
  const state=live && live!==expired?live:preview;
  if(!panel || last===state)return state;
  last=state;
  clearTimeout(hideTimer);
  panel.hidden=!state;
  if(!state)return null;
  const reading=state.slide?slideReading(state):bendReading(state);
  panel.dataset.kind=state.slide?'slide':'bend';
  panel.dataset.status=state.slide && state.status==='reached' && !state.inside?'drift':state.status;
  doc.getElementById('bend-route').textContent=reading.route;
  doc.getElementById('bend-current').textContent=reading.current??'';
  doc.getElementById('bend-instruction').textContent=reading.instruction;
  const meter=doc.getElementById('bend-meter');
  meter.setAttribute('aria-label',state.slide?'Slide pitch':'Bend pitch');
  if(state.slide)meter.style.setProperty('--slide-limit',reading.band+'%');
  meter.hidden=reading.goal==null;
  meter.setAttribute('aria-hidden',String(Boolean(state.preview)));
  if(!meter.hidden)meter.style.setProperty('--bend-goal',reading.goal+'%');
  if(!meter.hidden && !state.preview){
    meter.style.setProperty('--bend-current',reading.position+'%');
    meter.setAttribute('aria-valuenow',String(Math.round(reading.position)));
    meter.setAttribute('aria-valuetext',reading.current+' · '+reading.instruction);
  }
  if(!state.preview && !['tracking','holding'].includes(state.status))hideTimer=setTimeout(()=>{
    expired=state;
    panel.hidden=true;
    onExpire?.();
  },1400);
  return state;
}
