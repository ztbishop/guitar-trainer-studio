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

// Keep only the rendered review while the player chooses a new passage. Never
// put old results back into the trainer, its diagnostics or the live score.
let reviewContext;
let paintedReview;
export function clearPracticeReview() {
  if(reviewContext) {
    label('practice-result-title','Practice results');
    document.getElementById('practice-previous-hint').hidden=true;
    label('practice-result-score','');
    label('practice-result-summary','');
    label('practice-result-measures','');
    document.getElementById('practice-result-history').replaceChildren();
  }
  reviewContext=null;
  paintedReview=null;
}

export function showPracticeOverview(state,trainer,live,tempoSummary) {
  const {practiceLoop:loop,expectedEvents}=state;
  const wait=state.mode==='wait';
  const range=loop.enabled?' '+(loop.startIndex+1)+'–'+(loop.endIndex+1):'';
  const listening=state.listenOnly && !state.media.editing;
  const mode=state.media.editing?'Preview':wait?'Wait':listening?'Listen':'Realtime';
  label('practice-mode-label',mode);
  const loopStatus=loop.enabled?(state.media.editing?'paused':range.trim()):'off';
  label('practice-context',state.score?
    mode+(tempoSummary?' · Tempo '+tempoSummary:'')+' · Loop '+loopStatus:'');
  const option=document.getElementById('listen-option'),toggle=document.getElementById('listen-only');
  const hideListen=wait || !state.score || state.media.editing;
  if(option.hidden!==hideListen)option.hidden=hideListen;
  if(toggle.checked!==state.listenOnly)toggle.checked=state.listenOnly;
  const indicator=document.getElementById('status-loop');
  const showLoop=loop.enabled && !state.media.editing;
  if(indicator.hidden===showLoop)indicator.hidden=!showLoop;
  label('loop-label',range);
  label('more-loop-label',range);
  showMidiConnection(state);

  const results=document.getElementById('practice-results');
  const graded=state.score && !listening && !state.media.editing;
  if(reviewContext && (!graded || reviewContext.score!==state.score ||
      reviewContext.track!==state.practiceTrackId || reviewContext.mode!==state.mode))clearPracticeReview();
  const started=graded && trainer.sessionStarted && trainer.results;
  const percent=listening?'Off':started && trainer.results.accuracy!=null ? trainer.results.accuracy+'%' : '—';
  label('toolbar-score-value',percent);
  // The host seeds this field with a placeholder tooltip when a score loads.
  // Let the entire button use the current grading description instead.
  const scoreValue=document.getElementById('toolbar-score-value');
  if(scoreValue.hasAttribute('title'))scoreValue.removeAttribute('title');
  const button=document.getElementById('practice-status');
  if(button.hidden!==!state.score)button.hidden=!state.score;
  const title=['Practice results',mode,percent,tempoSummary,loop.enabled && 'Loop '+loopStatus].filter(Boolean).join(' · ')+(started?(wait
    ? ' · Correct / (correct + wrong attacks + unconfirmed notes)'
    : ' · Correct / (correct + missed + wrong attacks)'):'');
  if(button.title!==title){button.title=title;button.setAttribute('aria-label',title);}
  // A paused Wait seek can briefly enter the next gate, then publish a fresh
  // zero-count session. The previous review remains until the next Play.
  const hasGrade=started && (trainer.results.accuracy!=null || trainer.results.retries || trainer.passHistory?.length);
  const previous=Boolean(!live && reviewContext && !hasGrade);
  const hide=live || (!started && !previous);
  if(results.hidden!==hide)results.hidden=hide;
  const retry=document.getElementById('practice-retry');
  if(retry.hidden!==previous)retry.hidden=previous;
  const diagnostics=document.getElementById('trainer-error-history');
  if(diagnostics.hidden!==(hide || previous))diagnostics.hidden=hide || previous;
  if((!started || previous) && diagnostics.childElementCount)diagnostics.replaceChildren();
  label('practice-result-title',previous?'Previous results':'Practice results');
  const hint=document.getElementById('practice-previous-hint');
  if(hint.hidden!==!previous)hint.hidden=!previous;
  label('result-hint',previous?'':state.media.editing?'Grading is paused during sync preview.':
    listening?'Listen only is on. Turn it off in Practice to grade notes.':
    live?'Pause to review measures or retry.':!hasGrade?'Accuracy appears after the first graded note.':'');
  // Live totals may briefly change during a paused Wait seek. Keep the
  // previous readout with its original passage and tempo in that case.
  const totals=previous?reviewContext.totals:{
    percent,correct:started?trainer.results.correct:0,wrong:started?trainer.results.wrong:0,
    missed:started?trainer.results.missed:0,
    context:['Track '+(Number(state.practiceTrackId)+1),mode,tempoSummary,showLoop && 'Loop'+range].filter(Boolean).join(' · '),
  };
  label('practice-result-score',totals.percent);
  label('practice-result-context',totals.context);
  label('result-missed-label',wait?'Unconfirmed':'Missed');
  for(const key of ['correct','wrong','missed'])label('result-'+key,String(totals[key]));
  if(hide || previous){paintedReview=null;return;}
  label('practice-result-summary',trainer.summary);
  // Both trainers publish fresh history and note states when results change.
  if(paintedReview && paintedReview.events===expectedEvents && paintedReview.history===trainer.history &&
    paintedReview.notes===trainer.noteStates && paintedReview.passes===trainer.passHistory)return;
  paintedReview={events:expectedEvents,history:trainer.history,notes:trainer.noteStates,passes:trainer.passHistory};
  if(hasGrade)reviewContext={score:state.score,track:state.practiceTrackId,mode:state.mode,totals};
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
