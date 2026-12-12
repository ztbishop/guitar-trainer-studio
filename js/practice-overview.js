// Read-only projections for the toolbar and Practice. Results always come
// from the active trainer, including its own rules for misses and retries.
import {midiToNoteName} from './note-utils.js';

function label(id,value) {
  const element=document.getElementById(id);
  if(element.textContent!==value)element.textContent=value;
}

export function showMidiConnection(state) {
  const {midi,mode,media}=state;
  const device=midi.availableInputs.find(input=>input.id===midi.activeInputId);
  const waiting=mode==='wait' && !media.editing;
  const text=device ? (midi.activeNotes.size?'MIDI active':'MIDI ready') :
    waiting?'Wait needs MIDI':midi.waitingInputName?'MIDI offline':
    midi.availableInputs.length?'Choose MIDI':midi.supported===false?'MIDI unavailable':'No MIDI input';
  label('toolbar-midi',text);
  const node=document.getElementById('toolbar-midi');
  const status=device?(midi.activeNotes.size?'active':'ready'):'offline';
  if(node.dataset.status!==status)node.dataset.status=status;
  const hint=device ? device.name+' · '+(state.inputMode==='hex-6ch'?'Hex':'Poly') :
    (state.ui.midiStatus || 'Choose a MIDI input')+'. Open Settings for MIDI input.';
  const button=document.getElementById('btn-options');
  if(button.title!==hint)button.title=hint;
}

// Report a written measure once per visit. A missed unison can have multiple
// displayed note IDs, so never derive a new missed count from the drawing.
export function reviewMeasures(events,trainer) {
  const review=new Set();
  const errors=new Set();
  for(const record of trainer.history || []) {
    if(record.wrongCount || record.wrongNotes?.length || record.unconfirmedMidi!=null)errors.add(record.eventId);
  }
  for(const event of events) {
    if(!errors.has(event.id) &&
        !event.notes.some(note=>trainer.noteStates?.[note.id]==='missed'))continue;
    review.add(String(event.measureNumber)+(event.occurrence>1?' (visit '+event.occurrence+')':''));
  }
  return [...review];
}

// Both trainers publish fresh history and note states when results change.
// Avoid rebuilding the review for unrelated MIDI and display updates.
let previousReview;
export function showPracticeOverview(state,trainer,live) {
  const {practiceLoop:loop,expectedEvents}=state;
  const wait=state.mode==='wait';
  const speed=state.score?' '+Math.round(state.playbackSpeed*100)+'%':'';
  const range=loop.enabled?' '+(loop.startIndex+1)+'–'+(loop.endIndex+1):'';
  const listening=state.listenOnly && !state.media.editing;
  label('practice-mode-label',wait?' · Wait':listening?' · Listen':' · Realtime');
  const option=document.getElementById('listen-option'),toggle=document.getElementById('listen-only');
  const hideListen=wait || !state.score || state.media.editing;
  if(option.hidden!==hideListen)option.hidden=hideListen;
  if(toggle.checked!==state.listenOnly)toggle.checked=state.listenOnly;
  document.getElementById('btn-practice').toggleAttribute('data-wait',wait);
  label('tempo-label',speed);
  label('more-tempo-label',speed);
  label('loop-label',range);
  label('more-loop-label',range);
  showMidiConnection(state);

  const results=document.getElementById('practice-results');
  const started=trainer.sessionStarted && trainer.results && !state.media.editing;
  const percent=listening?'Off':started && trainer.results.accuracy!=null ? trainer.results.accuracy+'%' : '—';
  label('toolbar-score-value',percent);
  const button=document.getElementById('toolbar-score-value');
  const title='Practice results · '+percent+(started?(wait
    ? ' · Correct / (correct + wrong attacks + unconfirmed notes)'
    : ' · Correct / (correct + missed + wrong attacks)'):'');
  if(button.title!==title){button.title=title;button.setAttribute('aria-label',title);}
  const hide=!started || live;
  if(results.hidden!==hide)results.hidden=hide;
  const diagnostics=document.getElementById('trainer-error-history');
  if(diagnostics.hidden!==hide)diagnostics.hidden=hide;
  if(!started && diagnostics.childElementCount)diagnostics.replaceChildren();
  if(hide){previousReview=null;return;}

  label('practice-result-score',percent);
  label('practice-result-summary',trainer.summary);
  if(previousReview && previousReview.events===expectedEvents && previousReview.history===trainer.history &&
    previousReview.notes===trainer.noteStates && previousReview.passes===trainer.passHistory)return;
  previousReview={events:expectedEvents,history:trainer.history,notes:trainer.noteStates,passes:trainer.passHistory};
  const measures=reviewMeasures(expectedEvents,trainer);
  label('practice-result-measures',measures.length?'Measures to review · '+measures.join(', '):'');
  const history=document.getElementById('practice-result-history');
  history.replaceChildren();
  diagnostics.replaceChildren();
  let targets;
  for(const record of [...(trainer.passHistory||[]),...(trainer.history||[])]) {
    if(!record.completed || !record.wrongNotes.length)continue;
    targets??=new Map(expectedEvents.map((event,index)=>[event.id,{event,index}]));
    const {event,index}=targets.get(record.eventId) || {};
    const item=document.createElement('li');
    const notes=record.wrongNotes.map(note=>midiToNoteName(note.midi)+' ('+note.midi+')');
    item.textContent='Pass '+record.pass+' • measure '+(event?.measureNumber??'—')+
      ' • occurrence '+(event?.occurrence??1)+' • target '+(index+1)+': '+notes.join(', ');
    history.append(item);
    diagnostics.append(item.cloneNode(true));
  }
}
