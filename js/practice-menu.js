import {isPitchedTrack} from './practice-tracks.js';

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

// Display-only summary; saved choices and filter eligibility remain with their owners.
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
  const text = `Held notes: ${held} · ${count} ${count === 1 ? 'option' : 'options'} enabled${hex ? '' : ' · Hex options unavailable'}`;
  if (summary.textContent !== text) summary.textContent = text;
}
