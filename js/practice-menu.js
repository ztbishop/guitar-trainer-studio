import {isPitchedTrack} from './practice-tracks.js';
import {heldNoteLimit} from './held-note-tolerance.js';
import {applicableValue, matchingPresets, presetBriefMs, presetChanges, presetNames, tolerancePresets} from './tolerance-presets.js';
import {initSavedToleranceMenu} from './saved-tolerance-menu.js';
import {initToleranceHelp} from './tolerance-help.js';
import {validPitchSettling} from './midi-pitch.js';
import {slideMode} from './slide-practice.js';
import {slideGaugeKey,slideGaugeMode,slideGaugeSettings} from './slide-gauge-settings.js';
const savedMenus=new WeakMap();

export function initSlideControls(state,changeMode,saveDisplay,doc=globalThis.document){
  const get=id=>doc.getElementById(id);
  const enabled=get('slide-guitar-enabled'),mode=get('slide-guitar');
  const bend=get('show-bend-feedback'),show=get('show-slide-gauge'),gauge=get('slide-gauge');
  const position=get('pitch-gauge-position'),background=get('pitch-gauge-opacity');
  const defaults=slideGaugeSettings();
  function sync(){
    enabled.checked=state.slideGuitar!=='standard';
    enabled.disabled=state.media.editing;
    mode.disabled=enabled.disabled || !enabled.checked;
    const tolerance=enabled.checked?state.slideGuitar:(state.slideChoices.slideGuitar ?? 'balanced');
    if(mode.value!==tolerance)mode.value=tolerance;
    bend.checked=state.showBendFeedback;
    const key=slideGaugeKey(state.slideGuitar),choice=slideGaugeMode(state);
    show.checked=choice!=='off';
    gauge.disabled=!show.checked;
    const visibleChoice=show.checked?choice:(state.slideChoices[key] ?? defaults[key]);
    if(gauge.value!==visibleChoice)gauge.value=visibleChoice;
    position.disabled=background.disabled=!bend.checked && !show.checked;
  }
  function setMode(){
    const value=enabled.checked?slideMode(mode.value):'standard';
    if(value===state.slideGuitar)return;
    if(!enabled.checked)state.slideChoices.slideGuitar=state.slideGuitar;
    changeMode(value);
  }
  function display(event){
    if(event.target===bend)state.showBendFeedback=bend.checked;
    else {
      const key=slideGaugeKey(state.slideGuitar);
      if(!show.checked && state[key]!=='off')state.slideChoices[key]=state[key];
      state[key]=show.checked?gauge.value:'off';
    }
    sync();
    saveDisplay();
  }
  for(const control of [enabled,mode])control.addEventListener('change',setMode);
  for(const control of [bend,show,gauge])control.addEventListener('change',display);
  sync();
  return sync;
}

export function initToleranceChoices(state,profiles,onChange,doc=globalThis.document){
  const rows=[
    ['held-note-tolerance','heldNoteTolerance','off','held-note-setting'],
    ['extra-string-tolerance','extraStringTolerance','off','muted-string-setting'],
    ['pitch-settling-ms','pitchSettlingMs',0,'input-tolerance'],
  ].map(([id,key,off,reason])=>{
    const toggle=doc.getElementById(id+'-enabled'),select=doc.getElementById(id);
    function change(){
      const choice=off===0?Number(select.value):select.value;
      const value=toggle.checked?choice:off;
      if(toggle.disabled || value===state[key] || (off===0 && !validPitchSettling(value)))return;
      onChange(key,value,reason);
    }
    toggle.addEventListener('change',change);
    select.addEventListener('change',change);
    return {toggle,select,key,off};
  });
  return function sync(){
    for(const {toggle,select,key,off} of rows){
      const enabled=state[key]!==off;
      const available=!state.media.editing && !state.media.returning &&
        (key!=='extraStringTolerance' || state.inputMode==='hex-6ch' || state.groupChordStrums);
      toggle.checked=enabled;
      toggle.disabled=!available;
      select.disabled=!available || !enabled;
      const value=String(enabled?state[key]:profiles.choice(key));
      if(select.value!==value)select.value=value;
    }
  };
}

// Keep the familiar main-track selector. Only show the extra choices when
// there is another pitched part, and preserve keyboard focus while checking.
export function syncExtraPracticeTracks(state) {
  const panel=document.getElementById('practice-extra-tracks');
  if (!panel) return;
  const ids=state.additionalPracticeTrackIds;
  const list=panel.querySelector('#practice-extra-list');
  const focus=list.contains(document.activeElement) ? document.activeElement.value : null;
  list.replaceChildren();
  const primary=state.tracks.find((track,i)=>String(track.index??i)===state.practiceTrackId);
  if (primary && isPitchedTrack(primary)) state.tracks.forEach((track,index)=>{
    const id=String(track.index??index);
    if (id===state.practiceTrackId || !isPitchedTrack(track)) return;
    const row=document.createElement('label'), box=document.createElement('input'), name=document.createElement('span');
    row.className='toggle-row';
    box.type='checkbox'; box.value=id; box.checked=ids.includes(id); box.disabled=!state.playerReady;
    name.textContent=(index+1)+'. '+(track.name?.trim() || 'Track '+(index+1));
    row.append(box,name); list.append(row);
    if (focus===id) box.focus({preventScroll:true});
  });
  panel.hidden=!list.childElementCount;
  panel.querySelector('summary').textContent=ids.length ? (ids.length+1)+' parts' : 'Parts';
}

function presetLabel(key,value,briefMs) {
  if (key==='ignoreBriefErrors' && value && briefMs) return 'On · '+briefMs+' ms';
  if (key==='pitchSettlingMs') return value?value+' ms':'Off';
  if (key==='heldNoteTolerance') return {off:'Off',one:'One note',two:'Two notes',three:'Three notes',four:'Four notes',five:'Five notes'}[value];
  if (key==='extraStringTolerance') return {internal:'Skipped strings only',all:'All unwritten strings',off:'Off'}[value];
  return value?'On':'Off';
}

// Build the comparison from the same values that Apply uses. The explanations
// stay in the markup, in the same order as the individual controls.
export function initToleranceGuide(state,onApply,doc=globalThis.document) {
  const guide=doc.getElementById('midi-guide');
  if (!guide) return;
  const table=guide.querySelector('table');
  for (const name of presetNames) {
    const header=doc.createElement('th');
    header.scope='col';
    header.textContent=name;
    table.tHead.rows[0].append(header);
    for (const row of table.tBodies[0].rows) row.insertCell();
    const button=doc.createElement('button');
    button.type='button';
    button.textContent='Apply';
    button.setAttribute('aria-label','Apply '+name);
    button.setAttribute('aria-describedby','midi-apply-note');
    button.addEventListener('click',()=>{
      if (state.media.editing || state.media.returning) return;
      const changes=presetChanges(state,name);
      if (changes){onApply(changes);saved.preview();}
    });
    table.tFoot.rows[0].insertCell().append(button);
  }
  const saved=initSavedToleranceMenu(guide,state,onApply,presetLabel);
  savedMenus.set(guide,saved);
  initToleranceHelp(doc.getElementById('practice-popup'),guide);
  doc.getElementById('midi-guide-open').addEventListener('click',()=>{
    saved.open();
    guide.showModal();
    syncPracticeMenuSummary(state,doc);
    guide.querySelector('.midi-guide-scroll').scrollTop=0;
  });
}

function syncToleranceGuide(guide,matches,locked) {
  const status=matches.length?'Current preset · '+matches.join(' / '):'Custom settings';
  const current=guide.querySelector('#midi-guide-current');
  if (current.textContent===status && guide.dataset.locked===String(locked)) return;
  guide.dataset.locked=String(locked);
  current.textContent=status;
  guide.querySelector('#midi-apply-note').textContent=locked?'Finish sync editing to apply presets.':
    'Applying a preset pauses practice and clears results.';
  const table=guide.querySelector('table');
  presetNames.forEach((name,i)=>{
    const active=matches.includes(name);
    for (const row of table.rows) row.cells[i+1].classList.toggle('is-current',active);
    table.tHead.rows[0].cells[i+1].setAttribute('aria-current',String(active));
    // Keep focus inside the modal even when the pressed button becomes current.
    table.tFoot.rows[0].cells[i+1].firstElementChild.setAttribute('aria-disabled',String(active || locked));
  });
}

function heldNoteHelp(state,wait,hex){
  const limit=heldNoteLimit(state.heldNoteTolerance);
  if(!limit)return 'Strike every note again, whether the chord has four notes or six.';
  const words=['','one','two','three','four','five'];
  const four=Math.max(1,4-limit),six=Math.max(1,6-limit);
  if(hex && limit>=3 && state.groupChordStrums && state.extraStringTolerance==='all' &&
      (!wait || state.waitChord?.mode==='collect')){
    const signal=wait?'two extra strings struck together':'two extra strings or a skipped string struck again in rhythm';
    return 'On a four-note chord, strike one note again. If all four still ring, '+signal+
      ' can also signal the beat. On a six-note chord, strike at least '+words[six]+'.';
  }
  const example=`On a four-note chord, strike at least ${words[four]} ${four===1?'note':'notes'} again. `+
    `On a six-note chord, strike at least ${words[six]}. All remaining notes must still be ringing.`;
  return wait && limit===2?example+' In Wait, a third note can keep ringing just before a muted strum (X).':example;
}

// Refresh the examples on manual changes, preset application and profile switches.
function syncPracticeOptions(state,panel,wait,hex,multi){
  const context=[wait,hex,multi,Boolean(state.midi.activeInputId),state.heldNoteTolerance,
    state.groupChordStrums,state.extraStringTolerance,state.waitChord?.mode].join('/');
  if(panel.dataset.practiceContext===context)return;
  panel.dataset.practiceContext=context;
  const help=panel.querySelector('#held-note-help');
  const explanation=heldNoteHelp(state,wait,hex);
  if(help.textContent!==explanation)help.textContent=explanation;
  panel.querySelector('#practice-input-label').textContent=state.midi.activeInputId?(hex?'Hex':'Poly'):'MIDI offline';
  for(const row of panel.querySelectorAll('#midi-guide tr[data-setting]')){
    const key=row.dataset.setting;
    row.classList.toggle('is-unavailable',applicableValue(state,tolerancePresets.General,key)===undefined);
    presetNames.forEach((name,i)=>{
      const preset=tolerancePresets[name];
      const value=key==='ignoreBriefErrors'?presetBriefMs(preset)>0:applicableValue(state,preset,key) ?? preset[key];
      row.cells[i+1].textContent=presetLabel(key,value,presetBriefMs(preset));
    });
  }
}

export function syncPracticeMenuSummary(state, doc = globalThis.document) {
  const wait=state.mode==='wait', hex=state.inputMode==='hex-6ch';
  const multi=Boolean(state.additionalPracticeTrackIds?.length);
  const panel=doc.getElementById('practice-popup');
  if(panel)syncPracticeOptions(state,panel,wait,hex,multi);

  const matches=matchingPresets(state);
  const update=(key,text)=>{
    const summary=doc.getElementById('practice-'+key+'-summary');
    if(summary && summary.textContent!==text)summary.textContent=text;
  };
  update('tolerance',matches.join(' / ') || 'Custom');
  update('feedback',[state.ui.showNotationFeedback && 'Staff',state.ui.showTabCircles && 'Tab',
    !multi && state.ui.showTabMistakes && 'Frets'].filter(Boolean).join(' · ') || 'Off');
  const guide=doc.getElementById('midi-guide');
  if (guide?.open) {
    syncToleranceGuide(guide,matches,Boolean(state.media.editing || state.media.returning));
    savedMenus.get(guide)?.sync();
  }
}
