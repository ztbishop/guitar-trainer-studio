// Read-only pitch display. Standard practice never enters the bottleneck
// grader. Listen to the accepted attack before Wait advances its target.
import {pitchGaugePreview} from './pitch-gauge-preview.js';
import {slideGaugeMode} from './slide-gauge-settings.js';

const practicing=s=>!s.listenOnly && !s.countInActive && !s.media?.editing && !s.media?.returning &&
  (s.mode==='wait'?s.waitTrainer?.active && ['seeking','waiting'].includes(s.waitTrainer.phase):s.isPlaying);

function belongs(target,id){
  return target?.slide && (target.eventId===id || target.startId===id || target.endId===id);
}

export function createSlideGauge(){
  let voice,lastTarget,lastSample,reading;
  function observe(state,input,waitEvents){
    if(state.slideGuitar!=='standard' || !practicing(state)){voice=null;return;}
    if(input.type==='note-on'){
      const target=pitchGaugePreview(state,waitEvents);
      if(!target?.slide || input.channelNoteCount>1){
        if(voice?.input.channel===input.channel)voice=null;
        return;
      }
      voice={input,events:state.expectedEvents,key:input.channel+':'+input.midi,
        target,pitch:input.midi};
      return;
    }
    if(!voice || input.channel!==voice.input.channel)return;
    if(input.type==='note-off' && input.midi===voice.input.midi)voice=null;
    else if(input.type==='pitch-bend' && Number.isFinite(input.bendValue))
      voice.pitch=voice.input.midi+input.bendValue*state.midi.pitchBendRange/8192;
  }

  function read(state,target,live){
    const standard=state.slideGuitar==='standard';
    if(!standard || !practicing(state) || voice && (voice.events!==state.expectedEvents ||
        state.midi.activeNotes.get(voice.key)!==voice.input))voice=null;
    const choice=slideGaugeMode(state);
    if(choice==='off')return null;
    if(standard){
      if(!voice || !target?.slide || !state.midi.pitchBendRange)return null;
      // A single pluck can move through several linked slides. Never
      // carry the wheel to a new, unrelated written attack.
      if(voice.target!==target){
        if(!belongs(target,voice.target.eventId) &&
            !(target.startId && target.startId===voice.target.endId))return null;
        voice.target=target;
      }
    }else{
      if(!live || target && !target.slide)return null;
      if(!target?.startId)return choice==='all'?live:null;
      if(!belongs(target,live.eventId))return null;
    }
    const sample=standard?voice.pitch:live;
    if(lastTarget===target && lastSample===sample)return reading;
    lastTarget=target;lastSample=sample;
    const pitch=standard?voice.pitch:live.pitch;
    // A correct starting pitch does not mean the slide has arrived.
    const atGoal=!standard && live.goal===target.goal;
    reading={...target,preview:false,pitch,held:standard || live.held,
      status:atGoal || !standard && !live.held?live.status:'tracking',
      inside:atGoal?live.inside:Math.abs(target.goal-pitch)*100<=(target.cents || 10)};
    return reading;
  }
  return {observe,read};
}
