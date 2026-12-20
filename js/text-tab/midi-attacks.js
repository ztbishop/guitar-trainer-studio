// SPDX-License-Identifier: AGPL-3.0-or-later
// Also embedded in the isolated MuseScore page reader by its build script.
export function validateMidi(data){
  const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
  const tag=offset=>String.fromCharCode(...data.subarray(offset,offset+4));
  if(data.length<14 || tag(0)!=='MThd' || view.getUint32(4)!==6)throw Error('Response is not Standard MIDI.');
  const format=view.getUint16(8),tracks=view.getUint16(10),division=view.getUint16(12);
  if(format>2 || !tracks || !division)throw Error('Invalid MIDI header.');
  let offset=14;
  for(let track=0;track<tracks;track++){
    if(offset+8>data.length || tag(offset)!=='MTrk')throw Error('Missing MIDI track.');
    offset+=8+view.getUint32(offset+4);
    if(offset>data.length)throw Error('Truncated MIDI track.');
  }
  if(offset!==data.length)throw Error('Unexpected MIDI trailing bytes.');
  return {format,tracks,division};
}

function check(ok){if(!ok)throw Error('Unsupported MIDI attack data.');}

export const maxMidiAttacks=12000,maxMidiNotes=24000;

// Printed piano editions can split the two hands between MIDI channels and
// repeat the same meter on both tracks. Keep the 8notes conversion strict.
export function midiAttacks(bytes,{pianoHands=false,onTempo}={}){
  const {format,tracks,division}=validateMidi(bytes);
  check(format<=1&&tracks<=32&&division>=24&&division<32768);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const groups=new Map(),meters=new Map();
  const channels=new Set();
  let notes=0,events=0,endTick=0,cursor=14;
  for(let track=0;track<tracks;track++){
    const end=cursor+8+view.getUint32(cursor+4);
    cursor+=8;
    function byte(){check(cursor<end);return bytes[cursor++];}
    function length(){
      let n=0;
      for(let i=0;i<4;i++){
        const b=byte();
        n=n*128+(b&127);
        if(b<128)return n;
      }
      throw Error('Invalid MIDI event length.');
    }
    let tick=0,status=0,done=false;
    while(cursor<end){
      check(!done&&++events<=200000);
      tick+=length();
      if(bytes[cursor]>=128)status=byte();
      check(status>=128);
      if(status===255){
        const type=byte(),size=length();
        check(cursor+size<=end);
        if(type===81&&onTempo){
          check(size===3);
          onTempo(tick,bytes[cursor]*65536+bytes[cursor+1]*256+bytes[cursor+2]);
        }
        if(type===88){
          const beats=bytes[cursor],unit=2**bytes[cursor+1];
          check(size===4&&beats>=1&&beats<=16&&unit>=2&&unit<=16);
          const prior=meters.get(tick);
          check(!prior||pianoHands&&prior.beats===beats&&prior.unit===unit);
          const span=division*beats*4/unit;
          check(Number.isInteger(span));
          meters.set(tick,{span,beats,unit});
        }
        if(type===47){check(size===0);done=true;}
        cursor+=size;
        status=0;
      }else{
        check(status<240);
        const type=status>>4,a=byte(),b=type===12||type===13?0:byte();
        check(a<128&&b<128);
        if(type===9&&b){
          channels.add(status&15);
          check((status&15)!==9&&channels.size<=(pianoHands?2:1)&&a>=21&&a<=108&&++notes<=maxMidiNotes);
          if(!groups.has(tick))groups.set(tick,[]);
          const keys=groups.get(tick);
          check(keys.length<16&&!keys.includes(a)&&groups.size<=maxMidiAttacks);
          keys.push(a);
        }
        if(type===8||type===9)endTick=Math.max(endTick,tick);
      }
    }
    check(done);
  }
  const entries=[...groups].sort(([a],[b])=>a-b);
  return {entries,meters,division,endTick,notes};
}
