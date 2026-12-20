// SPDX-License-Identifier: AGPL-3.0-or-later
import {midiAttacks} from './midi-attacks.js';

// Single-track practice MIDI. The same groups and grid feed MusicXML and
// the PDF cursor. Do not invent a meter for evenly spaced fret columns.
export function practiceMidi({bars,rhythm,open}){
  const division=480,track=[];
  const micros=Math.round(60000000/(rhythm?.tempo||120));
  let gap=0;
  function event(...bytes){
    const delta=[gap&127];
    while((gap>>>=7))delta.unshift(128|(gap&127));
    track.push(...delta,...bytes);
  }
  event(0xff,0x51,3,micros>>>16,(micros>>>8)&255,micros&255);
  event(0xc0,open.length<6?33:24);
  for(const [index,bar] of bars.entries()){
    const grid=rhythm?.bars[index];
    const marker=new TextEncoder().encode('Measure '+(index+1));
    event(0xff,6,marker.length,...marker);
    if(!bar.length)gap+=division*4;
    for(const [i,chord] of bar.entries()){
      // A written unison has two string positions but one MIDI key.
      const pitches=new Set(chord.map(note=>note.midi));
      for(const pitch of pitches)event(0x90,pitch,88);
      gap=grid?grid.durations[i]*division/(rhythm.midi?16:8):division/2;
      for(const pitch of pitches)event(0x80,pitch,0);
    }
  }
  event(0xff,0x2f,0);
  const bytes=new Uint8Array(22+track.length);
  bytes.set([77,84,104,100,0,0,0,6,0,0,0,1,division>>>8,division&255,77,84,114,107]);
  new DataView(bytes.buffer).setUint32(18,track.length);
  bytes.set(track,22);
  return bytes;
}

const mismatch='The linked MIDI could not be matched to the complete TAB. Choose Written TAB for positions or MIDI for the original performance.';
function check(ok){if(!ok)throw Error(mismatch);}

// Try written order first. Only unfold paired repeat signs and an explicit
// return to Fine. Never search for a plausible fragment in a different song.
function visits({bars,layout,open,visits:approved},lines,count){
  const written=bars.map((_,i)=>i);
  const size=order=>order.reduce((n,i)=>n+bars[i].length,0);
  if(size(written)===count)return written;
  check(!approved); // An explicit order already includes every requested pass.
  const order=[];
  let start,fine,dc=false;
  for(const [i,{line,left,width}] of layout.entries()){
    const strings=lines.slice(line,line+open.length);
    const marks=x=>strings.filter(s=>s[x]==='*').length;
    if(marks(left+.5)>=2){
      check(start===undefined);
      start=i;
    }
    order.push(i);
    if(marks(left+width-1.5)>=2){
      check(start!==undefined);
      order.push(...written.slice(start,i+1));
      start=undefined;
    }
    if(layout[i+1]?.line!==line){
      if(/\bFin(?:e)?\.\s*$/i.test(lines[line-1])){
        check(fine===undefined);
        fine=i;
      }
      if(strings.some(s=>/\bD\.C\.\s*$/i.test(s))){
        check(i===bars.length-1);
        dc=true;
      }
    }
  }
  check(start===undefined);
  if(size(order)===count)return order;
  check(dc&&fine!==undefined);
  order.push(...written.slice(0,fine+1));
  check(size(order)===count);
  return order;
}

// Some legends spell out an optional grace fret as "5g3" on the
// corresponding string. A simultaneous extra MIDI pitch is only allowed
// when that example gives both pitches. Never add it to the Wait chord.
function graceNotes({open},lines){
  const notes=new Set();
  const legend=lines.findIndex(s=>/^Notes & Legend\s*$/i.test(s));
  for(let i=legend+1;legend>=0&&i<lines.length;i++){
    const measure=lines[i].match(/^measure (\d+) .*\bgrace note\b/i)?.[1];
    if(!measure)continue;
    let j=i+1;
    while(j<lines.length&&!lines[j].trim())j++;
    if(lines[j]?.trim().split(/\s+/)[0]!==measure)continue;
    for(let s=0;s<open.length;s++){
      const example=lines[j+s+1];
      if(!/^[A-G]b?\|/i.test(example))break;
      for(const [,from,to] of example.matchAll(/(\d+)g(\d+)/g)){
        notes.add([measure,s+1,open[open.length-1-s]+Number(from),Number(to)].join('/'));
      }
    }
  }
  return notes;
}

function grid(durations){
  const times=[];
  let span=0;
  for(const d of durations){
    check(Number.isInteger(d)&&d>0&&d<=128);
    times.push(span);
    span+=d;
  }
  // Keep the exact inter-attack distances, including short pickups and
  // stretched endings. Express each printed span in the coarsest fitting unit.
  const unit=[8,16,32,64].find(u=>Number.isInteger(span*u/64));
  const beats=span*unit/64;
  check(beats<=64);
  return {times,durations,span,beats,unit};
}

export function midiRhythm(exercise,text,bytes){
  // No onset to establish the start of an entirely empty printed bar.
  check(exercise.bars.every(bar=>bar.length));
  const tempos=new Map();
  let midi;
  try{
    midi=midiAttacks(bytes,{pianoHands:true,onTempo(tick,value){
      check(value&&(!tempos.has(tick)||tempos.get(tick)===value));
      tempos.set(tick,value);
    }});
  }catch{throw Error(mismatch);}
  const {entries,division,meters,endTick}=midi;
  const lines=text.split(/\r?\n/),graces=graceNotes(exercise,lines);
  const order=visits(exercise,lines,entries.length);
  const tempo=Math.round(60000000/(tempos.get(0)??500000));
  check(tempo>=20&&tempo<=240);
  const bars=[],seenGrace=new Map();
  let pos=0,lastUsed=0;
  for(const i of order){
    const notes=exercise.bars[i],line=exercise.layout[i].line;
    const durations=[];
    for(const [k,chord] of notes.entries()){
      const [tick,keys]=entries[pos];
      check(chord.every(n=>keys.includes(n.midi)));
      if(keys.length!==new Set(chord.map(n=>n.midi)).size){
        const extra=keys.filter(key=>!chord.some(n=>n.midi===key));
        const measure=lines[line-1]?.trim().split(/\s+/)[0];
        const grace=chord.map(n=>[measure,n.string,extra[0],n.fret].join('/')).find(key=>graces.has(key));
        const column=i+'/'+k;
        check(extra.length===1&&exercise.layout[i-1]?.line!==line&&grace&&
          (!seenGrace.has(grace)||seenGrace.get(grace)===column));
        seenGrace.set(grace,column);
      }
      pos++;
      if(bars[i])continue;
      lastUsed=tick;
      const next=entries[pos]?.[0];
      // The final release is not a barline. Prefer a known written ending,
      // otherwise use the last meter if it fits, then the release itself.
      let d=(next-tick)*16/division;
      if(next===undefined){
        const written=exercise.rhythm?.bars[i];
        const span=written?written.span*2:meters.size===1?meters.get(0)?.span*16/division:undefined;
        const remaining=span-durations.reduce((a,b)=>a+b,0);
        d=remaining>0?remaining:(endTick-tick)*16/division;
      }
      durations.push(d);
    }
    if(!bars[i])bars[i]=grid(durations);
  }
  // A later rallentando on a skipped return need not affect the written pass.
  for(const [tick,value] of tempos)if(tick<=lastUsed)check(Math.round(60000000/value)===tempo);
  return {bars,tempo,midi:true};
}
