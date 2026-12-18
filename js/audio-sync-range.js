import {printedMeasure} from './printed-measure.js';
import {HOP,SAMPLE_RATE} from './audio-sync-match.js';

export function recordingClock(seconds) {
  if(!Number.isFinite(seconds))return '';
  const ms=Math.round(seconds*1000);
  const fraction=String(ms%1000).padStart(3,'0').replace(/0+$/,'');
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+(fraction?'.'+fraction:'');
}

export function parseRecordingTime(text) {
  const value=text.trim();
  if(!/^\d+(?::\d{1,2}){0,2}(?:\.\d{1,3})?$/.test(value))return NaN;
  const parts=value.split(':').map(Number);
  if(parts.slice(1).some(n=>n>=60))return NaN;
  return parts.reduce((total,n)=>total*60+n);
}

// These limits only crop the recording for a new search. The measure and
// pass choices in createPassageRange below belong to an existing analysis.
export function createRecordingSearch(panel,playhead,onChange) {
  const summary=panel.querySelector('summary');
  const [full,part]=panel.querySelectorAll('[name="media-search"]');
  const get=id=>panel.querySelector('#media-'+id);
  const times=get('search-times'),clock=get('search-clock'),hint=get('search-hint');
  const preview=get('search-preview'),band=preview.firstElementChild;
  let duration=0,bounds=null,notice='';

  function edge(name,label) {
    const input=get('search-'+name),mark=get('mark-'+name);
    // Null follows the recording's actual endpoint, including sub-millisecond
    // precision. Never reparse a rounded clock just because focus changed.
    const field={input,mark,value:null};
    input.onfocus=()=>input.select();
    input.oninput=()=>{
      const time=parseRecordingTime(input.value);
      field.value=name==='end' && time===Math.round(duration*1000)/1000?null:time;
      notice='';onChange();
    };
    input.onblur=()=>{
      if(!Number.isNaN(field.value))input.value=recordingClock(field.value??(name==='start'?0:duration));
    };
    mark.onclick=()=>{
      field.value=playhead();
      input.value=recordingClock(field.value);
      notice=label+' set to '+input.value+'. ';
      onChange();
    };
    return field;
  }
  const start=edge('start','Start'),end=edge('end','End');
  get('search-back').onclick=()=>{panel.open=false;summary.focus();};
  function clear(){
    full.checked=true;
    start.value=end.value=bounds=null;
    notice='';
  }
  full.onchange=()=>{clear();onChange();};
  part.onchange=()=>onChange();

  function updateClock(seconds) {
    if(!panel.open || !part.checked)return;
    const text='Recording at '+recordingClock(seconds)+' / '+recordingClock(duration);
    if(clock.textContent!==text)clock.textContent=text;
  }
  panel.addEventListener('toggle',()=>updateClock(playhead()));

  function sync(length,reason,busy) {
    duration=length;
    full.disabled=busy;
    part.disabled=Boolean(reason || busy);
    times.hidden=preview.hidden=full.checked;
    const from=start.value??0,to=end.value??duration;
    const first=recordingClock(from),last=recordingClock(to);
    if(start.value===null && document.activeElement!==start.input)start.input.value=first;
    if(end.value===null && document.activeElement!==end.input)end.input.value=last;
    let error='';
    if(part.checked){
      if(!Number.isFinite(from) || !Number.isFinite(to))error='Enter minutes and seconds (1:01) or just seconds (61).';
      else if(from>duration || to>duration)error='The recording ends at '+recordingClock(duration)+'. Choose times within it.';
      else if(to<=from)error='End must be later than Start. Move the recording forward or type a later end time.';
    }
    for(const field of [start,end]){
      field.input.disabled=field.mark.disabled=part.disabled;
      const invalid=field.value!==null && (!Number.isFinite(field.value) || field.value>duration);
      field.input.setAttribute('aria-invalid',String(part.checked && (invalid || field===end && to<=from)));
    }
    bounds=part.checked && !error && (from>0 || to<duration)?{start:from,end:to}:null;
    // Show both clocks as soon as Part is selected, even before either limit changes.
    const title='Sync Range · '+(error?'Check times':part.checked?first+'–'+last:'Full recording');
    if(summary.textContent!==title)summary.textContent=title;
    let message='Auto-sync listens to the whole recording. Choose Part of recording to isolate one take. To select score measures, use Review matches → Analyze for review → Refine a continuous passage.';
    if(part.checked){
      band.hidden=Boolean(error || !duration);
      if(!band.hidden){
        band.style.left=100*from/duration+'%';
        band.style.width=100*(to-from)/duration+'%';
      }
      updateClock(playhead());
      const guidance=bounds
        ? 'Click Auto-sync to search only '+first+' to '+last+' (shown in blue). The full recording stays available for playback.'
        : 'Auto-sync still covers the whole recording. Change Start or End by typing a time like 1:01 or pausing and using Set start here or Set end here.';
      message=notice+(error || guidance);
    }
    hint.classList.toggle('search-error',Boolean(error));
    const text=reason || message;
    if(hint.textContent!==text)hint.textContent=text;
    return error;
  }
  return {sync,updateClock,get bounds(){return bounds;},
    reset(){clear();panel.open=false;},
    chooseTimes(){
      panel.open=true;
      if(!part.checked && !part.disabled)part.click();
      (part.checked?start.input:summary).focus();
    }
  };
}

// Keep the worker's feature frames on the original recording's 40 ms grid.
// The partial frame before the start mark contains silence, never excluded audio.
export function cropSearchAudio(decoded,start,end) {
  const first=Math.ceil(start*SAMPLE_RATE);
  const frameOffset=Math.floor(first/HOP);
  const origin=frameOffset*HOP;
  const samples=decoded.slice(origin,Math.ceil(end*SAMPLE_RATE));
  samples.fill(0,0,first-origin);
  return {samples,frameOffset};
}

export function restoreRecordingTimes(analysis,frameOffset,start,end) {
  const offset=frameOffset*HOP/SAMPLE_RATE;
  for(const [i,row] of analysis.matches.entries()){
    const shifted=row.map(source=>{
      const take={...source,start:Math.max(start,offset+source.start),end:Math.min(end,offset+source.end)};
      if(source.interior)take.interior=source.interior.map(a=>({...a,seconds:a.seconds+offset}))
        .filter(a=>a.seconds>take.start && a.seconds<take.end);
      return take;
    });
    analysis.matches[i]=shifted.filter(take=>take.end>take.start);
    analysis.choices[i]=analysis.matches[i].indexOf(shifted[analysis.choices[i]]);
  }
  analysis.featureOffset=frameOffset;
}
// Recording bounds belong to one continuous take, including its written passes.
export function createPassageRange(measures, duration, playhead, selectedTake, refine, notation) {
  const box = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = 'Refine a continuous passage';
  const help = document.createElement('p');
  help.className = 'field-help';
  help.textContent = 'Choose the measures played in one take. Pin the recording time of its first beat and the end of its last measure. Refine each side of a spoken break separately.';
  box.append(legend,help);
  function edge(title, initial, property) {
    const row = document.createElement('div'), bar = document.createElement('select');
    row.className = 'media-actions';
    for (const [i,m] of measures.entries()) bar.add(new Option(`Measure ${printedMeasure(notation,m.measureNumber)} · pass ${m.occurrence}`,String(i)));
    bar.value = String(initial);
    const time = document.createElement('input');
    time.type = 'number'; time.min = '0'; time.max = String(duration); time.step = 'any';
    let pinned = false;
    function useSuggestion() {
      const suggestion = selectedTake(Number(bar.value));
      time.value = suggestion ? String(Number(suggestion[property].toFixed(4))) : '';
    }
    bar.onchange = () => {pinned = false; useSuggestion();};
    time.oninput = () => {pinned = true;};
    box.addEventListener('takeschanged',() => {if (!pinned) useSuggestion();});
    useSuggestion();
    const pin = document.createElement('button');
    pin.type = 'button'; pin.textContent = `Use playhead for ${title.toLowerCase()}`;
    pin.onclick = () => {pinned = true; time.value = String(Number(playhead().toFixed(4)));};
    const which = document.createElement('label'), seconds = document.createElement('label');
    which.append(title+' measure ',bar); seconds.append(title+' time (s) ',time);
    row.append(which,seconds,pin); box.append(row);
    return {bar,time};
  }
  const first = edge('Start',0,'start'), last = edge('End',Math.min(1,measures.length-1),'end');
  const run = document.createElement('button');
  run.type = 'button'; run.textContent = 'Refine points between pins';
  run.onclick = () => refine({first:Number(first.bar.value),last:Number(last.bar.value),
    start:first.time.valueAsNumber,end:last.time.valueAsNumber});
  box.append(run);
  return box;
}
