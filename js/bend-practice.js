// Track pitch across one sounding attack. A wheel message can resolve that
// attack, but never creates a new one or supplies another chord member.
import {PITCH_SETTLE_MS} from './midi-pitch.js';

export function bendAccuracy(value,legacy=true) {
  return ['forgiving','moderate','accurate','written'].includes(value)?value:
    legacy===false?'written':'forgiving';
}

function tolerance(path,i) {
  const span=Math.abs(path[i]-path[i===0?1:i-1]);
  return path.length===1?0.25:Math.min(0.25,span/4);
}

function observe(g,pitch,at) {
  const {path,step,mode}=g;
  g.pitch=pitch;
  if(step===path.length)return;
  const target=path[step];
  if(step===0){
    // Range and written-only grades are already settled. Show the
    // destination even when the player picked partway through the bend.
    if(!g.strict && path.length>1){
      g.step=1;
      return observe(g,pitch,at);
    }
    // Some converters send the pre-bent pitch just after the raw note.
    if((g.strict && at-g.at>PITCH_SETTLE_MS) || Math.abs(pitch-target)>tolerance(path,0))return;
  }else if(mode==='moderate'){
    const start=path[step-1],sign=Math.sign(target-start);
    // Measure the first leg from the written start. On a reversal, use
    // the actual peak, capped at the written one. Neither a dip in the
    // wrong direction nor a repeated midpoint can supply the return.
    if(step===1)g.from=start;
    else if(sign*(pitch-g.from)<0)g.from=pitch;
    if(sign*(g.from-start)<0)g.from=start;
    const distance=sign*(target-g.from);
    if(distance<=0 || sign*(pitch-g.from)+g.range/8192<distance/2)return;
  }else if(Math.abs(pitch-target)>tolerance(path,step))return;
  g.from=pitch;
  g.step++;
}

export class BendPractice {
  constructor(mode,range) {
    this.mode=mode;this.range=range;this.clear();
  }
  clear(){
    for(const g of this.active?.values()??[])if(g.pending)g.record.bendResult='incomplete';
    this.active=new Map();this.feedback=null;
  }
  pending(record){
    for(const g of this.active.values())if(g.record===record && g.pending)return true;
    return false;
  }
  show(g,status) {
    const {path,step,mode,pitch,base}=g;
    this.feedback={path,step,mode,pitch,base,status,held:this.active.get(g.input.channel)===g,...g.origin};
  }
  start(record,slot,source,input,credit,at,isolated,correcting,event=record.event) {
    const mode=this.mode,range=this.range,raw=input.rawMidi??input.midi;
    // Forgiving can move the cursor before the player finishes the bend.
    const origin={eventId:record.eventId,measureNumber:event?.measureNumber,
      originalVisit:Number.isInteger(event?.playbackMeasureIndex)?event.playbackMeasureIndex+1:null};
    const path=source?.bendPath;
    const strict=mode==='moderate' || mode==='accurate';
    const end=[source?.endTimeMs,record.event?.targetEndTimeMs,record.event?.endTimeMs]
      .find(t=>Number.isFinite(t) && (!record.event || t>record.event.startTimeMs));
    for(const [channel,g] of this.active)if(g.slot===slot)this.active.delete(channel);
    if(!isolated || !range || !path?.length || !Number.isInteger(input.channel) || (record.event && end==null) ||
        path.some(p=>!Number.isFinite(p) || Math.abs(p-raw)>range)){
      if(strict){
        this.feedback={status:'range',mode,...origin};
        record.bendResult='range';
      }
      return false;
    }
    const g={mode,strict,range,raw,path,base:slot.midi,step:0,at,record,slot,input,credit,end,origin};
    // A saved Hex offset on a repeated raw pitch is not fresh movement.
    observe(g,correcting?input.soundingMidi??raw:raw,at);
    g.pending=strict && g.step<path.length;
    this.active.set(input.channel,g);
    if(strict)record.bendResult=g.pending?'pending':'reached';
    this.show(g,g.step===path.length?'reached':'tracking');
    return g.pending;
  }
  sample(note,at,scoreMs) {
    const g=this.active.get(note.channel);
    if(!g || !Number.isFinite(at) || at<g.at)return;
    if(Number.isFinite(scoreMs) && scoreMs>=g.end){this.end(note.channel);return;}
    const pitch=g.raw+note.bendValue*g.range/8192;
    observe(g,pitch,at);
    const reached=g.step===g.path.length;
    this.show(g,reached?'reached':g.pending && !g.step && at-g.at>PITCH_SETTLE_MS?'restart':'tracking');
    if(!reached || !g.pending)return;
    g.pending=false;
    g.record.bendResult='reached';
    return g;
  }
  end(channel,raw) {
    const g=this.active.get(channel);
    if(!g || raw!=null && g.raw!==raw)return;
    this.active.delete(channel);
    if(g.pending)g.record.bendResult='incomplete';
    if(this.feedback?.eventId===g.record.eventId)
      this.show(g,g.step===g.path.length?'reached':g.pending?'incomplete':'released');
    return g.pending;
  }
  expire(scoreMs) {
    for(const [channel,g] of this.active)if(scoreMs>=g.end || scoreMs===Infinity)this.end(channel);
  }
}
