// One audible voice, with elapsed times measured on the player's active
// clock. Score time is sampled at arrival, never at the later confirmation.
import {singleNote} from './legato.js';

const CENTS=Object.freeze({standard:0,precise:15,balanced:25,forgiving:40});
export const APPROACH_MS=200;
const REKEY_GAP_MS=60;
export const slideMode=value=>typeof value==='string' && Object.hasOwn(CENTS,value)?value:'standard';
export const slideCents=value=>CENTS[slideMode(value)];

export function slideTarget(events,index) {
  const note=singleNote(events[index],false);
  if(!note || note.legatoFrom && note.legatoFrom.kind!=='slide')return false;
  // A hammer or pull still starts and lands under the fretted-note rules.
  return !events[index+1]?.notes.some(n=>n.legatoFrom && n.legatoFrom.noteId===note.id && n.legatoFrom.kind!=='slide');
}

export class SlidePractice {
  constructor(mode,range){
    this.mode=slideMode(mode);
    this.cents=slideCents(this.mode);
    this.range=range;
    this.enabled=Boolean(this.cents && range);
    this.clear();
  }
  clear(){this.active=null;this.feedback=null;this.rekey=null;this.credit=null;}
  get pending(){return this.active && !this.active.done?this.active:null;}
  start(record,index,event,input,at,linked,speed=1){
    const span=((event.targetEndTimeMs??event.endTimeMs)-event.startTimeMs)/speed;
    const holdMs=span>0?Math.min(40,Math.max(8,span/4)):40;
    this.active={record,index,input,channel:input.channel,rawMidi:input.rawMidi??input.midi,
      eventId:event.id,measureNumber:event.measureNumber,
      originalVisit:Number.isInteger(event.playbackMeasureIndex)?event.playbackMeasureIndex+1:null,
      target:record.slots[0].midi,linked,at,holdMs,deadline:linked?Infinity:at+APPROACH_MS};
  }
  show(status,held=true){
    const g=this.active;
    this.feedback={status,held,slide:true,goal:g.target,pitch:g.pitch,cents:this.cents,inside:g.inside,
      eventId:g.eventId,measureNumber:g.measureNumber,originalVisit:g.originalVisit};
  }
  sample(value,at,clock,canArrive,sourceAt=at){
    const g=this.active;
    if(!g || g.releasedAt!=null || at<g.at || at<g.lastAt)return;
    g.lastAt=at;
    g.pitch=g.rawMidi+value*this.range/8192;
    // A nominal tolerance boundary can fall between two wheel values.
    g.inside=Math.abs(g.pitch-g.target)*100<=this.cents+50*this.range/8192;
    if(!g.done){
      if(!g.inside)g.arrival=null;
      else if(!g.arrival && at<=g.deadline && canArrive())
        g.arrival={at,sourceAt,...clock,bendValue:value,soundingMidi:g.pitch};
    }
    this.show(g.done?'reached':g.arrival?'holding':'tracking');
  }
  // A stationary converter may only send one sample. A new message is
  // not required. Check the previous sample before accepting a new one.
  decision(at,close=false){
    const g=this.pending;
    if(!g)return;
    if(g.arrival && at-g.arrival.at>=g.holdMs)return 'reached';
    if(close || !g.arrival && at>g.deadline || g.releasedAt!=null && at-g.releasedAt>REKEY_GAP_MS)return 'incomplete';
  }
  // A fresh attempt after a wrong pick is not sufficient evidence of
  // sliding. Require at least one distinct intermediate pitch, strictly
  // approaching the destination within the original 200 ms budget.
  awaitReplacement(at){
    const g=this.pending;
    if(!g || g.linked || g.arrival || at>=g.deadline || !g.intermediate && Math.abs(g.rawMidi-g.target)<2)return false;
    g.releasedAt=at;
    return true;
  }
  replaceKey(note,at,hex,isolated){
    const g=this.pending;
    if(!g || g.linked || g.arrival || !isolated || note.channel!==g.channel ||
        at<g.lastAt || at>g.deadline || (g.releasedAt==null?!hex:at<g.releasedAt || at-g.releasedAt>REKEY_GAP_MS))return;
    const raw=note.rawMidi??note.midi;
    if(raw===g.target && g.intermediate){
      // Let the real destination attack use normal target selection.
      this.active=null;
      return;
    }
    if((raw-g.rawMidi)*(g.target-raw)<=0)return;
    g.intermediate=true;g.rawMidi=raw;g.releasedAt=null;
    this.sample(0,at,null,()=>false);
    return g.index;
  }
  // Some converters replace the sounding key along a written slide. Only
  // follow successive intermediate pitches toward that explicit destination.
  // A release revokes wheel ownership even while a re-key is still possible.
  release(link,note,at){
    if(this.enabled && link?.kind==='slide' && link.channel===note.channel && link.rawMidi===note.midi)
      this.rekey={link,at};
  }
  intermediate(link,note,at,hex,isolated){
    if(!this.enabled)return;
    const previous=this.rekey;
    this.rekey=null;
    const route=hex && link?.channel===note.channel?link:
      previous && at>=previous.at && at-previous.at<=REKEY_GAP_MS?previous.link:null;
    if(!isolated || route?.kind!=='slide' || route.channel!==note.channel ||
        at<route.at || at-(route.rekeyAt??at)>APPROACH_MS)return;
    const rawMidi=note.rawMidi??note.midi;
    const from=route.intermediate??route.from;
    if(!((rawMidi-from)*(route.midi-rawMidi)>0))return;
    return {...route,rawMidi,intermediate:rawMidi,rekeyAt:route.rekeyAt??at};
  }
}
