// Observe accepted router events without a score, grading state or string mapping.
// These limits describe the received signal at the selected bend range. They
// cannot establish the converter's settings or what the player actually did.
const HISTORY=32, GRID_CENTS=4, FRACTION_CENTS=12, DISTINCT_CENTS=8;

function recordPitch(history,id,semitones) {
  const cents=100*semitones,level=Math.round(semitones);
  if(Math.abs(cents)<FRACTION_CENTS)return;
  const distance=Math.abs(cents-level*100);
  const step=distance<=GRID_CENTS,fractional=distance>=FRACTION_CENTS;
  // Repeated levels and small wheel variations on a held note count once.
  if(history.some(s=>s.id===id && s.step===step && s.fractional===fractional &&
    Math.abs(s.cents-cents)<DISTINCT_CENTS))return;
  history.push({cents,level,step,fractional,id});
  if(history.length>HISTORY)history.shift();
}

function summarize(history,noteCount,bendCount) {
  const steps=history.filter(s=>s.step),fractions=history.filter(s=>s.fractional);
  let classification=!noteCount?'waiting':!bendCount?'notes-only':'unclear';
  // One clear off-grid reading suspends the warning. A fixed detuning could
  // produce that value repeatedly, so look for a second distinct value.
  // Repeated one-fret corrections alone are weak evidence for stepped output.
  if(fractions.length>=2){
    const values=fractions.map(s=>s.cents);
    if(Math.max(...values)-Math.min(...values)>=DISTINCT_CENTS)classification='continuous';
  }else if(steps.length>=4 && steps.length===history.length &&
    new Set(steps.map(s=>Math.abs(s.level))).size>=2)classification='stepped';
  return {classification,stepCount:steps.length,fractionalCount:fractions.length};
}

export function createPitchDiagnostics() {
  const held=new Map(),history=[];
  let last=null,range=null,noteCount=0,bendCount=0;
  function reset(){
    held.clear();history.length=0;
    last=range=null;noteCount=bendCount=0;
  }
  function focus(voice){
    // Keep the most recently played or moved channel last in insertion order.
    if(last===voice)return;
    held.delete(voice.channel);
    held.set(voice.channel,voice);
    last=voice;
  }
  function observe(note,semitones){
    const {channel,type,midi,bendValue}=note??{};
    if(!Number.isInteger(channel) || channel<1 || channel>16 ||
      !Number.isFinite(semitones) || semitones<0)return false;
    const changed=range!==null && range!==semitones;
    if(changed)reset();
    range=semitones;
    let voice=held.get(channel);
    if(type==='pitch-bend'){
      if(voice?.rawMidi==null || !Number.isInteger(bendValue) || bendValue< -8192 ||
        bendValue>8191 || voice.bendValue===bendValue)return changed;
      voice.bendValue=bendValue;
      if(bendValue!==0){
        bendCount++;
        recordPitch(history,voice.keys.get(voice.rawMidi),bendValue*range/8192);
      }
      focus(voice);
      return true;
    }
    if(!Number.isInteger(midi) || midi<0 || midi>127)return changed;
    if(type==='note-on'){
      if(voice?.keys.has(midi))return changed;
      // Mirror the router's replacement of the previous key in Hex mode.
      // In Poly a key held before diagnostics opened can also share the wheel.
      if(!voice || note.inputMode==='hex-6ch')voice={channel,keys:new Map(),unknown:0};
      voice.keys.set(midi,++noteCount);
      if(Number.isInteger(note.channelNoteCount))
        voice.unknown=Math.max(0,note.channelNoteCount-voice.keys.size);
    }else if(type==='note-off' && voice){
      if(!voice.keys.delete(midi)){
        if(!voice.unknown)return changed;
        voice.unknown--;
      }
      if(!voice.keys.size && !voice.unknown){
        held.delete(channel);
        // Keep the final measured pitch until a new note or explicit reset.
        // A wheel reset after release has no voice and cannot overwrite it.
        if(last===voice && held.size)last=[...held.values()].at(-1);
        return true;
      }
    }else return changed;
    voice.rawMidi=voice.keys.size===1 && !voice.unknown?voice.keys.keys().next().value:null;
    voice.bendValue=0;
    focus(voice);
    return true;
  }
  function snapshot(){
    const rawMidi=last?.rawMidi??null,bendValue=rawMidi==null?null:last.bendValue;
    const soundingMidi=rawMidi==null?null:rawMidi+bendValue*range/8192;
    const midi=soundingMidi==null?null:Math.round(soundingMidi);
    const cents=midi==null?null:Math.round((soundingMidi-midi)*100)||0;
    return {rawMidi,soundingMidi,midi,cents,bendValue,channel:last?.channel??null,
      held:held.size>0,ambiguous:held.size>0 && rawMidi==null,noteCount,bendCount,
      ...summarize(history,noteCount,bendCount)};
  }
  return {observe,reset,snapshot};
}
