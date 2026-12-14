import {isPitchedTrack} from './practice-tracks.js';
import {matchingPresets, presetChanges, presetNames, tolerancePresets} from './tolerance-presets.js';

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
  panel.querySelector('summary').textContent=ids.length ? 'Practicing '+(ids.length+1)+' tracks together' : 'Practice additional tracks';
}

function presetLabel(key,value) {
  if (key==='ignoreBriefErrors') return 'Off';
  if (key==='heldNoteTolerance') return value==='two'?'Two notes':'Off';
  if (key==='extraStringTolerance') return {internal:'Skipped strings only',all:'All unwritten strings',off:'Off'}[value];
  if (key==='filterScoreRange' && value) return 'On in Hex';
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
    for (const row of table.tBodies[0].rows) {
      const key=row.dataset.setting;
      row.insertCell().textContent=presetLabel(key,tolerancePresets[name][key]);
    }
    const button=doc.createElement('button');
    button.type='button';
    button.textContent='Apply';
    button.setAttribute('aria-label','Apply '+name);
    button.setAttribute('aria-describedby','midi-apply-note');
    button.addEventListener('click',()=>{
      if (state.media.editing || state.media.returning) return;
      const changes=presetChanges(state,name);
      if (changes) onApply(changes);
    });
    table.tFoot.rows[0].insertCell().append(button);
  }
  doc.getElementById('midi-guide-open').addEventListener('click',()=>{
    guide.showModal();
    syncPracticeMenuSummary(state,doc);
    guide.querySelector('.midi-guide-scroll').scrollTop=0;
  });
}

function syncToleranceGuide(guide,matches,locked) {
  const status=matches.length>1?'General and Comping match in Poly Realtime.':
    matches.length?'Current preset · '+matches[0]:'Custom settings';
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

export function syncPracticeMenuSummary(state, doc = globalThis.document) {
  const summary = doc.getElementById('practice-tolerance-summary');
  if (!summary) return;
  const held = {off: 'Off', one: 'One', two: 'Two', three: 'Three'}[state.heldNoteTolerance] || 'Two';
  const hex = state.inputMode === 'hex-6ch';
  const count = Number(hex && state.extraStringTolerance !== 'off')
    + Number(state.mode==='wait' && state.ringingBeforeRake===true && ['two','three'].includes(state.heldNoteTolerance))
    + Number(state.mode==='wait' && state.partialAfterRake===true)
    + Number(hex && state.filterHexSpikes === true)
    + Number(hex && state.filterHexSemitones === true)
    + Number(!state.additionalPracticeTrackIds?.length && state.filterScoreRange === true)
    + Number(state.allowWrittenBendRanges !== false)
    + Number(state.midi.ignoreBriefErrors === true && Boolean(state.midi.activeInputId));
  const matches=matchingPresets(state);
  const text = `${matches.join(' / ') || 'Custom'} · Held notes: ${held} · ${count} ${count === 1 ? 'option' : 'options'} enabled${hex ? '' : ' · Hex options unavailable'}`;
  if (summary.textContent !== text) summary.textContent = text;
  const guide=doc.getElementById('midi-guide');
  if (guide?.open) syncToleranceGuide(guide,matches,Boolean(state.media.editing || state.media.returning));
}
