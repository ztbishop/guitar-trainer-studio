import test from 'node:test';
import assert from 'node:assert/strict';
import {AppState} from '../js/app-state.js';
import {initMidiRouter,setActiveMidiInput,normalizeMidiMessage} from '../js/midi-router.js';
import {WaitSession} from '../js/wait-session.js';
import {startMidiCapture,stopMidiCapture,captureMidiEvent,captureMidiOutcome,midiCaptureReport,captureStatus,captureFeedbackView,markMidiSnapshot,midiCaptureText,midiCapturePreview,clearMidiCapture,initMidiCaptureControls} from '../js/midi-capture.js';
import {buildWrongFretMarks} from '../js/tab-feedback.js';
import {buildPolyWrongFretMarks} from '../js/poly-feedback.js';

test('router capture exposes short wrong attacks and Wait target transitions in Poly and Hex without altering grading',async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  try {
    for(const inputMode of ['single-channel','hex-6ch']) {
      let receive;
      const input={id:'fishman',name:'Direct Fishman',addEventListener:(type,fn)=>{receive=fn;},removeEventListener:()=>{}};
      Object.defineProperty(globalThis,'navigator',{configurable:true,value:{requestMIDIAccess:async()=>({inputs:new Map([[input.id,input]])})}});
      AppState.mode='wait';AppState.inputMode=inputMode;AppState.midi.singleChannel='any';AppState.midi.hexChannelBase=1;
      AppState.midi.activeInputId='';AppState.midi.hexChannelReverse=false;AppState.ui.loadedFileName='example.gp3';
      const targets=[60,62].map((midi,i)=>({id:`target-${i}`,measureNumber:1,notes:[{id:`n${i}`,midi,string:2,fret:i+1}]}));
      AppState.expectedEvents=targets;
      const session=new WaitSession(targets,{hex:inputMode==='hex-6ch',filterHexSpikes:false});let index=0;
      AppState.waitTrainer={currentEvent:targets[0],phase:'waiting'};
      await initMidiRouter({onMidiEvent:note=>{
        if(note.type==='note-off'){session.noteOff(note);return null;}
        if(note.type!=='note-on')return null;
        const result=session.noteOn(index,note);
        if(result?.complete){index++;AppState.waitTrainer.currentEvent=targets[index]??null;}
        return result;
      }});
      setActiveMidiInput(input.id);AppState.inputMode=inputMode;
      startMidiCapture();const now=performance.now();
      const send=(data,offset)=>receive({data,timeStamp:now+offset});
      send([0x94,60,90],0); // Correct, cursor advances immediately.
      send([0x94,74,18],2); // Short octave error against the new target.
      send([0x84,74,0],5);
      send([0xe4,0,64],6); // Pitch bend never becomes a graded note.
      send([0x94,62,91],20);
      send([0x9f,80,30],21); // Outside Hex range; still useful raw evidence.
      send([0x94,62,90],22); // Held duplicate is still a received attack.
      send([0x94,62,0],23); // Velocity zero is a release.
      stopMidiCapture();
      const report=midiCaptureReport();
      assert.equal(report.inputSummary.received,5);
      assert.equal(report.inputSummary.logged,5);
      assert.equal(report.inputSummary.heldDuplicates,1);
      assert.equal(report.inputSummary.filtered,inputMode==='hex-6ch'?1:0);
      assert.deepEqual(report.inputSummary.channels,[{channel:5,received:4,logged:4},{channel:16,received:1,logged:1}]);
      assert.ok(report.inputSummary.dispatchDelayMs.p95>=0);
      assert.ok(report.inputSummary.handlerToOutcomeMs.max>=0);
      assert.match(midiCaptureText(),/Web MIDI attacks received 5 \| Logged 5/);
      assert.equal(report.events[0].targetBefore.eventId,'target-0');
      assert.equal(report.events[0].targetAfter.eventId,'target-1');
      assert.equal(report.events[1].grading.type,'wrong');
      assert.equal(report.events[1].grading.target.notes[0].midi,62);
      assert.ok(Math.abs(report.events[1].durationMs-3)<1e-6);assert.equal(report.events[2].noteOnSequence,2);
      assert.deepEqual(report.events[1].raw,[0x94,74,18]);assert.equal(report.events[1].device.name,'Direct Fishman');
      assert.equal(report.events[3].grading,null);
      assert.equal(report.events[5].accepted,inputMode==='single-channel');
      assert.equal(session.feedbackHistory()[1].wrongNotes[0].midi,74);
      const control=new WaitSession(targets,{hex:inputMode==='hex-6ch',filterHexSpikes:false});
      control.noteOn(0,{midi:60,channel:5});control.noteOn(1,{midi:74,channel:5});control.noteOn(1,{midi:62,channel:5});
      assert.deepEqual(session.stats(),control.stats());
      report.events[1].raw[0]=0;
      assert.equal(midiCaptureReport().events[1].raw[0],0x94);
      AppState.ui.loadedFileName='changed.gp';assert.equal(midiCaptureReport().score.fileName,'example.gp3');
      clearMidiCapture();
      assert.equal(midiCaptureReport().inputSummary.received,0);
    }
  } finally {
    stopMidiCapture();
    if(original)Object.defineProperty(globalThis,'navigator',original);else delete globalThis.navigator;
  }
});

test('capture is opt-in, bounded, restarts cleanly, and records duplicate held attacks without filtering them',()=>{
  stopMidiCapture();
  const note=normalizeMidiMessage({data:[0x90,60,80],timeStamp:performance.now()});
  assert.equal(captureMidiEvent(note),null);
  startMidiCapture();
  const first=captureMidiEvent(note,{accepted:true}),second=captureMidiEvent({...note,at:note.at+1},{accepted:true});
  assert.equal(second.previousHeldSequence,first.sequence);
  captureMidiOutcome(second,null);
  const release=captureMidiEvent({...note,type:'note-off',at:note.at+100},{accepted:true});
  assert.equal(release.noteOnSequence,first.sequence,'held duration stays anchored to the original onset');
  assert.ok(Math.abs(release.durationMs-100)<1e-9,'held duration is 100 ms within floating-point precision');
  for(let i=2;i<10001;i++)captureMidiEvent(note,{accepted:true});
  assert.equal(captureStatus().count,10000);assert.equal(captureStatus().recording,false);
  assert.equal(captureStatus().reason,'Capture limit reached');
  startMidiCapture();assert.equal(captureStatus().count,0);
  assert.equal(captureMidiEvent(note,{accepted:true}).previousHeldSequence,null);
  stopMidiCapture();assert.equal(captureMidiEvent(note),null);
});

test('Realtime reports preserve attack timing and strum decisions for live checks',()=>{
  const {mode,playbackSpeed,trainer,filterHexSemitones}=AppState;
  try {
    Object.assign(AppState,{mode:'realtime',playbackSpeed:0.75,trainer:{...trainer,latencyMs:12},filterHexSemitones:true});
    startMidiCapture();
    for(const decision of [{earlyAfterMute:true,deltaMs:-40},{replacedHeld:true,deltaMs:90}]){
      const note=normalizeMidiMessage({data:[0x90,64,80],timeStamp:performance.now()});
      const row=captureMidiEvent(note,{accepted:true});
      captureMidiOutcome(row,{type:'correct',eventId:null,midi:64,...decision});
      const saved=midiCaptureReport().events.at(-1);
      assert.equal(saved.filterHexSemitones,true);
      assert.equal(saved.playbackSpeed,0.75);
      assert.equal(saved.latencyMs,12);
      for(const [key,value] of Object.entries(decision))assert.equal(saved.grading[key],value);
    }
  } finally {
    stopMidiCapture();
    Object.assign(AppState,{mode,playbackSpeed,trainer,filterHexSemitones});
  }
});

test('a timed slide confirmation belongs to its arrival sample, never to a later release',()=>{
  const saved=AppState.slideGuitar;
  try{
    AppState.slideGuitar='balanced';startMidiCapture();
    const at=performance.now();
    const send=(data,time)=>captureMidiEvent(normalizeMidiMessage({data,timeStamp:time}),{accepted:true});
    const row=send([0xe0,85,74],at);
    captureMidiOutcome(row,null);
    const feedback={type:'legato',channel:1,midi:66,continuation:'slide',freshAttack:false,
      pitch:{bendValue:1365},slide:{result:'reached',sourceAt:at}};
    captureFeedbackView([],{lastFeedback:feedback});
    captureMidiOutcome(send([0x80,64,0],at+80),feedback);
    const [wheel,release]=midiCaptureReport().events;
    assert.equal(wheel.grading.type,'legato');
    assert.equal(wheel.grading.confirmedAfterSequence,1);
    assert.equal(wheel.grading.freshAttack,false);
    assert.equal(wheel.slideGuitar,'balanced');
    assert.equal(release.grading,null);
  }finally{stopMidiCapture();AppState.slideGuitar=saved;}
});

test('capture retains written bend policy and acceptance evidence without changing raw MIDI',()=>{
  const saved={bendAccuracy:AppState.bendAccuracy,allowWrittenBendRanges:AppState.allowWrittenBendRanges,mode:AppState.mode,expectedEvents:AppState.expectedEvents,waitTrainer:AppState.waitTrainer};
  try {
    const target={id:'bend',notes:[{midi:60,string:2,fret:1,sourceNoteId:'bend-note',bendPath:[60,62],bendRange:{min:60,max:62},hasVibrato:true}]};
    AppState.mode='wait';AppState.expectedEvents=[target];AppState.waitTrainer={currentEvent:target};
    for(const enabled of [true,false]) {
      AppState.allowWrittenBendRanges=enabled;AppState.bendAccuracy=enabled?'accurate':'written';startMidiCapture();
      const note=normalizeMidiMessage({data:[0x90,61,80],timeStamp:performance.now()});
      const row=captureMidiEvent(note,{accepted:true});
      captureMidiOutcome(row,{type:'correct',eventId:'bend',midi:61,writtenBendRange:enabled,bendResult:enabled?'range':undefined,acceptedPitch:61.25,noteIds:['bend-note'],continuation:'written-bend'});
      const evidence=midiCaptureReport().events[0];
      assert.equal(evidence.allowWrittenBendRanges,enabled);
      assert.equal(evidence.bendAccuracy,AppState.bendAccuracy);
      assert.deepEqual(evidence.targetBefore.notes[0].bendPath,[60,62]);
      assert.equal(evidence.grading.bendResult,enabled?'range':undefined);
      assert.deepEqual(evidence.targetBefore.notes[0].bendRange,{min:60,max:62});
      assert.equal(evidence.targetBefore.notes[0].hasVibrato,true);
      assert.equal(evidence.grading.writtenBendRange,enabled);
      assert.equal(evidence.grading.acceptedPitch,61.25);
      assert.deepEqual(evidence.grading.noteIds,['bend-note']);
      assert.equal(evidence.grading.continuation,'written-bend');
      assert.deepEqual(evidence.raw,[0x90,61,80]);assert.equal(note.midi,61);
      stopMidiCapture();
    }
  } finally {stopMidiCapture();Object.assign(AppState,saved);}
});

test('report connects a brief MIDI octave attack to retained fret 25 and a screenshot in both modes',()=>{
  for(const inputMode of ['single-channel','hex-6ch']) {
    AppState.mode='wait';AppState.inputMode=inputMode;
    const target={id:'target',measureNumber:2,notes:[{id:'n',sourceNoteId:'1',midi:60,string:2,fret:1}]};
    const track={staves:[{tuning:[64,59,55,50,45,40]}]},session=new WaitSession([target],{hex:inputMode==='hex-6ch'});
    AppState.expectedEvents=[target];AppState.waitTrainer={currentEvent:target};startMidiCapture();
    const publish=()=>{
      const args={track,events:[target],currentEvent:target,history:session.feedbackHistory(),liveWrongNotes:[...session.liveWrong.values()],inputMode,enabled:true};
      const marks=inputMode==='single-channel'?buildPolyWrongFretMarks(args):buildWrongFretMarks(args);
      captureFeedbackView(marks,{currentEvent:target,results:session.stats(),liveWrongNotes:args.liveWrongNotes});return marks;
    };
    const at=performance.now(),bad=normalizeMidiMessage({data:[0x94,84,20],timeStamp:at},{inputMode,hexChannelBase:1});
    const row=captureMidiEvent(bad,{accepted:true});const result=session.noteOn(0,bad);publish();captureMidiOutcome(row,result);
    assert.equal(row.feedbackAfter[0].fret,25);assert.equal(row.feedbackAfter[0].retained,false);
    const release={...bad,type:'note-off',at:at+3};captureMidiEvent(release,{accepted:true});session.noteOff(release);assert.equal(publish().length,0);
    session.noteOn(0,{...bad,midi:60});const marks=publish();assert.equal(marks[0].retained,true);
    markMidiSnapshot();stopMidiCapture();const report=midiCaptureReport();
    assert.equal(report.snapshots[0].view.marks[0].fret,25);assert.equal(report.snapshots[0].view.marks[0].retained,true);
    assert.ok(Math.abs(report.events[0].durationMs-3)<1e-6);
    assert.match(midiCaptureText(),/MIDI 84.*velocity 20.*duration 3.00ms.*wrong/);
    assert.match(midiCaptureText(),/"label": "Screenshot"/);
    assert.match(midiCaptureText(),/"fret": 25/);
  }
});

test('recording controls generate selectable text and use a copy fallback without Chrome logs',async()=>{
  const oldDocument=globalThis.document,oldNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  const elements=new Map(['start','stop','mark','copy','save','status','report'].map(id=>['midi-capture-'+id,
    {listeners:{},addEventListener(type,fn){this.listeners[type]=fn;},focus(){this.focused=true;},select(){this.selected=true;}}]));
  try {
    globalThis.document={getElementById:id=>elements.get(id)};
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{clipboard:{writeText:async()=>{throw Error('Unavailable');}}}});
    initMidiCaptureControls(()=>captureFeedbackView([],{currentEvent:null}));
    const el=id=>elements.get('midi-capture-'+id);
    el('start').listeners.click();assert.equal(el('stop').disabled,false);
    el('mark').listeners.click();el('stop').listeners.click();assert.equal(el('start').disabled,false);
    assert.match(el('report').value,/Guitar Trainer MIDI and feedback report/);
    assert.match(el('report').value,/Screenshot/);
    await el('copy').listeners.click();assert.equal(el('report').selected,true);
    assert.match(el('report').value,/Complete evidence/);
    assert.match(el('status').textContent,/Ctrl\+C/);
    el('report').listeners.blur();assert.doesNotMatch(el('report').value,/Complete evidence/);
  } finally {
    stopMidiCapture();globalThis.document=oldDocument;
    if(oldNavigator)Object.defineProperty(globalThis,'navigator',oldNavigator);else delete globalThis.navigator;
  }
});

test('large report text is cached until evidence changes and serializes without cloning the full capture',()=>{
  startMidiCapture();
  const note=normalizeMidiMessage({data:[0x90,60,100],timeStamp:performance.now()});
  const row=captureMidiEvent(note,{accepted:true});
  const original=JSON.stringify,clone=globalThis.structuredClone;let serializations=0;
  try {
    JSON.stringify=(...args)=>{serializations++;return original(...args);};
    globalThis.structuredClone=()=>{throw Error('Text serialization should not clone the whole evidence tree');};
    const first=midiCaptureText();assert.equal(midiCaptureText(),first);assert.equal(serializations,1);
  }finally{JSON.stringify=original;globalThis.structuredClone=clone;}
  captureMidiOutcome(row,{type:'correct',midi:60});
  assert.match(midiCaptureText(),/"type": "correct"/);
  const release=captureMidiEvent({...note,type:'note-off',at:note.at+20},{accepted:true});captureMidiOutcome(release,null);
  assert.match(midiCaptureText(),/duration 20.00ms/);
  stopMidiCapture();assert.match(midiCaptureText(),/"recording": false/);
  const report=midiCaptureReport();report.events[0].raw[0]=0;
  assert.equal(midiCaptureReport().events[0].raw[0],0x90,'the exported object still owns independent copies');
});



test('capture-limit UI stays bounded and never serializes full evidence until Copy',async()=>{
  const oldDocument=globalThis.document,oldNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  const elements=new Map(['start','stop','mark','copy','save','clear','status','report'].map(id=>['midi-capture-'+id,
    {listeners:{},addEventListener(type,fn){this.listeners[type]=fn;},focus(){},select(){}}]));
  const stringify=JSON.stringify;let serialized=0,copied='';
  try{
    globalThis.document={getElementById:id=>elements.get(id)};
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{clipboard:{writeText:async text=>{copied=text;}}}});
    initMidiCaptureControls();clearMidiCapture();startMidiCapture();
    JSON.stringify=(...args)=>{serialized++;return stringify(...args);};
    const started=performance.now();
    for(let i=0;i<10000;i++){
      const row=captureMidiEvent({type:'pitch-bend',midi:null,channel:1,at:started+i,raw:[224,0,64],bendValue:0},{accepted:true});
      captureMidiOutcome(row,null);
    }
    assert.equal(captureStatus().reason,'Capture limit reached');assert.equal(serialized,0);
    const preview=elements.get('midi-capture-report').value;
    assert.ok(preview.length<4096);assert.match(preview,/#10000 /);assert.doesNotMatch(preview,/#1 /);
    assert.equal(midiCaptureReport().events.length,10000);
    await elements.get('midi-capture-copy').listeners.click();assert.equal(serialized,1);
    assert.match(copied,/#1 /);assert.match(copied,/#10000 /);assert.match(copied,/Complete evidence/);
    assert.equal(elements.get('midi-capture-report').value,preview,'successful Copy leaves preview bounded');
    elements.get('midi-capture-clear').listeners.click();assert.equal(captureStatus().count,0);
    assert.equal(midiCaptureReport().snapshots.length,0);assert.equal(midiCaptureReport().startedAt,null);
    assert.equal(elements.get('midi-capture-report').value,'');assert.equal(elements.get('midi-capture-copy').disabled,true);
  }finally{JSON.stringify=stringify;clearMidiCapture();globalThis.document=oldDocument;if(oldNavigator)Object.defineProperty(globalThis,'navigator',oldNavigator);else delete globalThis.navigator;}
});

test('clear discards held-message links and preview while a fresh recording retains raw data',()=>{
  startMidiCapture();const note=normalizeMidiMessage({data:[0x90,60,90],timeStamp:performance.now()});
  captureMidiEvent(note,{accepted:true});clearMidiCapture();assert.equal(captureMidiEvent(note),null);assert.equal(midiCapturePreview(),'');
  startMidiCapture();const row=captureMidiEvent(note,{accepted:true});assert.equal(row.previousHeldSequence,null);
  assert.deepEqual(row.raw,[0x90,60,90]);stopMidiCapture();assert.match(midiCapturePreview(),/#1 /);clearMidiCapture();
});
