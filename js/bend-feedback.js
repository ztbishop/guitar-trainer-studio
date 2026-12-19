import {midiToNoteName} from './note-utils.js';

function name(midi){
  const semitone=Math.round(midi),cents=Math.round((midi-semitone)*100);
  return midiToNoteName(semitone).replace('#','♯')+(cents?(cents>0?'+':'')+cents+'¢':'');
}

// Keep the scale fixed throughout a rise and release. The notch follows
// the current written destination, while the dot follows the MIDI pitch.
export function bendReading({path,step,mode,pitch,base,status}) {
  if(status==='range')return {route:'Range credit',instruction:'Bend movement unverified'};
  const goal=path[Math.min(step,path.length-1)];
  const start=path[Math.max(0,Math.min(step,path.length-1)-1)];
  const low=Math.min(base,...path),high=Math.max(base,...path);
  const position=value=>Math.max(0,Math.min(100,100*(value-low+0.3)/(high-low+0.6)));
  const distance=Math.round((goal-pitch)*100);
  const route=path.length===1?'Pre-bend to '+name(goal):
    name(step?start:path[0])+' → '+name(step?goal:path[1]);
  let instruction;
  if(status==='restart')instruction='Pick again on '+name(path[0]);
  else if(status==='incomplete')instruction='Incomplete · pick again';
  else if(status==='released')instruction='Released';
  else if(status==='reached'){
    if(Math.abs(distance)<=25)instruction='✓ Target reached';
    else if(mode==='moderate')instruction='✓ Halfway reached';
    else instruction='✓ Reached · now '+Math.abs(distance)+(distance>0?'¢ flat':'¢ sharp');
  }
  else if(!step)instruction='Start on '+name(path[0]);
  else instruction=(distance<0?'Lower':'Raise')+' by '+Math.abs(distance)+'¢';
  return {route,instruction,current:name(pitch),position:position(pitch),goal:position(goal)};
}

let last=null,hideTimer;
export function renderBendFeedback(state,doc=globalThis.document) {
  const panel=doc.getElementById('bend-feedback');
  if(!panel || last===state)return;
  last=state;
  clearTimeout(hideTimer);
  panel.hidden=!state;
  if(!state)return;
  const reading=bendReading(state);
  panel.dataset.status=state.status;
  doc.getElementById('bend-route').textContent=reading.route;
  doc.getElementById('bend-current').textContent=reading.current??'';
  doc.getElementById('bend-instruction').textContent=reading.instruction;
  const meter=doc.getElementById('bend-meter');
  meter.hidden=reading.position==null;
  if(!meter.hidden){
    meter.style.setProperty('--bend-current',reading.position+'%');
    meter.style.setProperty('--bend-goal',reading.goal+'%');
    meter.setAttribute('aria-valuenow',String(Math.round(reading.position)));
    meter.setAttribute('aria-valuetext',reading.current+' · '+reading.instruction);
  }
  if(state.status!=='tracking')hideTimer=setTimeout(()=>{panel.hidden=true;},1400);
}
