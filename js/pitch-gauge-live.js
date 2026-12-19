// Read-only display of accepted MIDI. A key change supplies a new pitch
// even when the converter's pitch wheel is disabled.
import {slideGaugeMode} from './slide-gauge-settings.js';
import {onOverlapDecision,POLY_OVERLAP_MS} from './poly-overlap.js';

const finishing=s=>s.mode==='wait' && ['settling','complete'].includes(s.waitTrainer?.phase);
const practicing=s=>s.playerReady && !s.listenOnly && !s.countInActive && !s.media?.editing && !s.media?.returning &&
  (s.mode==='wait'?finishing(s) || s.waitTrainer?.active && ['seeking','waiting'].includes(s.waitTrainer.phase):s.isPlaying);

// Wait stops returning continuation results as soon as it credits the last
// note. Let only that bend finish on screen, within the feedback timeout.
function finalBendKey(state,voice,input,overlap=false){
  if(!finishing(state) || !voice?.target.path || voice.target.eventId!==state.waitTrainer.currentEvent?.id ||
      input.midi===voice.input.midi || input.at<voice.started || input.at-voice.started>1400)return false;
  if(!overlap && (voice.releasedAt==null?input.inputMode!=='hex-6ch':
      input.at<voice.releasedAt || input.at-voice.releasedAt>60))return false;
  const {base,path}=voice.target;
  return input.midi>=Math.min(base,...path) && input.midi<=Math.max(base,...path);
}

function belongs(target,id){
  return target?.slide && (target.eventId===id || target.startId===id || target.endId===id);
}

function sample(voice,pitch){
  if(voice.pitch===pitch)return;
  voice.pitch=pitch;
  voice.reading=null;
  // Advance only the visual destination when the reported pitch reaches
  // a turn in a bend-and-release. No progress is sent back to practice.
  const path=voice.target.path;
  if(path && voice.step<path.length-1 && Math.abs(path[voice.step]-pitch)<=0.1)voice.step++;
}

function slideDisplay(target,pitch,live){
  // A correct starting pitch does not mean the slide has arrived.
  const atGoal=live?.goal===target.goal;
  return {...target,preview:false,pitch,held:live?.held??true,
    status:atGoal || live && !live.held?live.status:'tracking',
    inside:atGoal?live.inside:Math.abs(target.goal-pitch)*100<=(target.cents || 10)};
}

function keyDisplay(state,voice,target,choice){
  const written=voice.target;
  let status='tracking';
  if(written.slide){
    if(choice==='off' || choice==='written' && !written.startId)return null;
    // A single pluck may cross several connected slides. Preserve the
    // landing briefly if Wait has already advanced past the destination.
    if(belongs(target,written.eventId) || target?.startId && target.startId===written.endId)
      voice.target=target;
    else if(state.mode==='wait' && voice.input.midi===written.goal)status='landed';
    else return null;
  }else{
    if(!state.showBendFeedback || state.mode!=='wait' && target?.eventId!==written.eventId)return null;
    if(finishing(state))status='landed';
  }
  // A stable identity lets the renderer skip identical frames and keeps
  // an expired landing from reappearing until the next pitch change.
  if(voice.drawn===voice.target && voice.reading?.status===status)return voice.reading;
  voice.drawn=voice.target;
  const {pitch,step,rangeCredit}=voice;
  voice.reading=written.slide?slideDisplay(voice.target,pitch):
    {...written,preview:false,held:true,pitch,step,rangeCredit};
  voice.reading.status=status;
  voice.reading.notesOnly=!state.midi.pitchBendRange;
  return voice.reading;
}

export function createLivePitchGauge(){
  let voice,lastTarget,lastLive,reading;
  function observe(state,input,target,outcome,slides,confirmed=false){
    if(voice && (voice.slides!==slides || voice.events!==state.expectedEvents))voice=null;
    const sameChannel=voice?.input.channel===input.channel;
    if(outcome?.type==='pending-poly-overlap'){
      if(sameChannel)voice.waiting=true;
      onOverlapDecision(outcome,(result,matched)=>observe(state,input,target,result,slides,matched));
      return;
    }
    if(input.type!=='note-on'){
      if(!sameChannel)return;
      if(input.type==='note-off' && input.midi===voice.input.midi){
        voice.releasedAt=input.at??0;
        const next=voice.finalKey;
        if(next && input.at>=next.at && input.at-next.at<=POLY_OVERLAP_MS &&
            state.midi.activeNotes.get(next.channel+':'+next.midi)===next)
          observe(state,next,voice.target,null,slides,true);
      }
      else if(input.type==='pitch-bend' && state.midi.pitchBendRange && Number.isFinite(input.bendValue) &&
          !voice.waiting && voice.releasedAt==null)sample(voice,voice.input.midi+input.bendValue*state.midi.pitchBendRange/8192);
      return;
    }
    // The last Wait bend can outlive the session. No grader is running
    // to resolve its final key changes, so match the release visually.
    if(sameChannel && !outcome && input.channelNoteCount===2 &&
        voice.releasedAt==null && finalBendKey(state,voice,input,true)){
      voice.finalKey=input;voice.waiting=true;return;
    }
    // After immediate range credit the cursor can be on a different note.
    // Use the session's existing continuation decision, including its channel,
    // release-gap and duration checks. Never guess from the next note alone.
    const continuation=outcome?.type==='ignored-bend-continuation';
    const linked=sameChannel && (continuation?voice.target.path && voice.target.eventId===outcome.eventId:
      !outcome && finalBendKey(state,voice,input,confirmed));
    if(linked)target=voice.target;
    else if(continuation)target=null;
    if(!target || input.channelNoteCount>1 && !confirmed){
      if(sameChannel)voice=null;
      return;
    }
    voice={input,events:state.expectedEvents,slides,key:input.channel+':'+input.midi,target,
      started:linked?voice.started:input.at,step:linked?voice.step:target.step,
      rangeCredit:linked?voice.rangeCredit:outcome?.bendResult==='range'};
    sample(voice,input.midi);
  }

  function read(state,target,slides,bend){
    if(voice && (voice.slides!==slides || voice.events!==state.expectedEvents || !practicing(state)))voice=null;
    const held=voice && voice.releasedAt==null && state.midi.activeNotes.get(voice.key)===voice.input;
    const choice=slideGaugeMode(state);
    const live=state.slideGuitar!=='standard' && state.midi.pitchBendRange && choice!=='off'?slides?.feedback:null;
    const nativeBend=state.showBendFeedback?bend:null;
    // Keep real hold, completion and retry feedback when the practice
    // session is tracking the pitch itself.
    if(nativeBend?.held && !live?.held && !(held && voice.target.slide))return nativeBend;
    if(live && (!target || target.slide) && (live.held || !held)){
      if(!target?.startId)return choice==='all'?live:null;
      if(!belongs(target,live.eventId))return null;
      if(lastTarget===target && lastLive===live)return reading;
      lastTarget=target;lastLive=live;
      return reading=slideDisplay(target,live.pitch,live);
    }
    return held?keyDisplay(state,voice,target,choice):nativeBend;
  }
  return {observe,read};
}
