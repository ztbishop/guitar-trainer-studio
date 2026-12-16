// Optional, bounded access to the notation metadata of Guitar Pro 6 files.
// The native reader still owns loading, score validation and playback.
const limit=16*1024*1024,sector=4096;
const tag=(bytes,start=0)=>String.fromCharCode(...bytes.subarray(start,start+4));

function unpack(bytes) {
  if(tag(bytes)==='BCFS')return bytes;
  const size=new DataView(bytes.buffer,bytes.byteOffset,bytes.length).getUint32(4,true);
  if(size<sector || size>limit)return null;
  const raw=new Uint8Array(size);
  let bit=64,offset=0;
  const bits=(count,reverse=false)=>{
    if(bit+count>8*bytes.length)throw Error('Incomplete GPX');
    let value=0;
    for(let i=0;i<count;i++,bit++) {
      const b=(bytes[bit>>3]>>(7-bit%8))&1;
      value|=b<<(reverse?i:count-1-i);
    }
    return value;
  };
  while(offset<size) {
    if(offset===size-1 && bit+3>8*bytes.length)return raw.subarray(0,offset);
    if(bits(1)) {
      const width=bits(4),distance=bits(width,true),length=Math.min(distance,bits(width,true));
      if(distance>offset || !length || offset+length>size)return null;
      raw.copyWithin(offset,offset-distance,offset-distance+length);
      offset+=length;
    } else {
      const length=Math.min(bits(2,true),size-offset);
      if(!length)return offset===size-1 ? raw.subarray(0,offset) : null;
      // GP6 sometimes omits an unused terminal padding byte. Never
      // synthesize it or accept a score sector that depends on it.
      for(let i=0;i<length;i++) {
        if(bit+8>8*bytes.length && offset===size-1)return raw.subarray(0,offset);
        const octet=bits(8);raw[offset++]=octet;
      }
    }
  }
  return raw;
}

export function readGpxNotation(bytes) {
  if(bytes.length<8 || bytes.length>limit || !['BCFZ','BCFS'].includes(tag(bytes)))return null;
  try {
    const data=unpack(bytes);
    if(!data || tag(data)!=='BCFS')return null;
    const fs=new DataView(data.buffer,data.byteOffset+4,data.length-4);
    let text=null;
    for(let i=sector;i+sector<=fs.byteLength;i+=sector) {
      if(fs.getUint32(i,true)!==2)continue;
      const name=data.subarray(i+8,i+8+11);
      if(new TextDecoder().decode(name)!=='score.gpif\0')continue;
      const length=fs.getUint32(i+140,true);
      if(text!==null || !length || length>fs.byteLength)return null;
      const output=new Uint8Array(length),seen=new Set();
      let next=i+148;
      for(let j=0;j<length;j+=sector,next+=4) {
        if(next+4>=i+sector)return null;
        const at=fs.getUint32(next,true)*sector;
        const count=Math.min(length-j,sector);
        if(!at || at===i || at+count>fs.byteLength || seen.has(at))return null;
        seen.add(at);
        output.set(data.subarray(4+at,4+at+count),j);
      }
      if(fs.getUint32(next,true)!==0)return null;
      text=new TextDecoder('utf-8',{fatal:true}).decode(output);
    }
    return text;
  } catch {return null;}
}

// Do not infer a tapped string from pitch or finger position. Only an explicit
// GPIF flag on a note with matching written coordinates can select it.
const children=(node,name)=>Array.from(node?.children||[]).filter(item=>item.localName===name);
const one=(node,name)=>{
  const nodes=children(node,name);
  return nodes.length===1 ? nodes[0] : null;
};
const refs=(node,name)=>one(node,name)?.textContent.trim().split(/\s+/)??[];
function idMap(root,name){
  const map=new Map();
  for(const node of children(one(root,name+'s'),name)){
    const id=node.getAttribute('id');
    if(!id || map.has(id))return null;
    map.set(id,node);
  }
  return map;
}
function noteProperties(node) {
  const result=new Map();
  for(const prop of children(one(node,'Properties'),'Property')) {
    const key=prop.getAttribute('name');
    if(result.has(key))return null;
    result.set(key,prop);
  }
  return result;
}
function numeric(props,name,type='Float') {
  const value=one(props.get(name),type)?.textContent.trim();
  return value ? Number(value) : NaN;
}
function matchNote(source,beat) {
  const props=noteProperties(source);
  if(!props)return null;
  const string=numeric(props,'String','String')+1,fret=numeric(props,'Fret','Fret');
  const match=beat.notes.filter(n=>n.string===string && n.fret===fret);
  return match.length===1 ? {note:match[0],props,tap:!!one(props.get('Tapped'),'Enable')} : null;
}

export function gpCues(xml,score) {
  if(!xml || xml.length>limit || typeof DOMParser==='undefined' || /<!DOCTYPE/i.test(xml))return [];
  const root=new DOMParser().parseFromString(xml,'application/xml').documentElement;
  if(root?.localName!=='GPIF')return [];
  const bars=idMap(root,'Bar'),voices=idMap(root,'Voice'),beats=idMap(root,'Beat'),notes=idMap(root,'Note');
  const masters=children(one(root,'MasterBars'),'MasterBar');
  if(!bars || !voices || !beats || !notes || masters.length!==score.masterBars.length)return [];
  const staves=score.tracks.flatMap(t=>Array.from(t.staves)),result=[];
  for(const [bi,master] of masters.entries()) {
    const ids=refs(master,'Bars');
    if(ids.length!==staves.length)continue;
    for(const [si,id] of ids.entries()){
      const staff=staves[si],bar=staff.bars[bi];
      if(!bar || !staff.tuning?.length || staff.isPercussion)continue;
      for(const [vi,v] of refs(bars.get(id),'Voices').entries()){
        const voice=bar.voices[vi],list=refs(voices.get(v),'Beats');
        if(!voice || list.length!==voice.beats.length)continue;
        for(const [index,ref] of list.entries()){
          const beat=voice.beats[index];
          if(!beat.tap && !beat.notes.some(n=>n.bendPoints?.length===2))continue;
          const noteIds=refs(beats.get(ref),'Notes');
          if(!noteIds.length || noteIds.length!==beat.notes.length)continue;
          const matched=noteIds.map(key=>matchNote(notes.get(key),beat));
          if(matched.some(m=>!m) || new Set(matched.map(m=>m.note)).size!==matched.length)continue;
          const strings=matched.filter(m=>m.tap).map(m=>staff.tuning.length+1-m.note.string);
          if(beat.tap && !beat.slap && !beat.pop && strings.length && strings.length<matched.length &&
            strings.every(s=>Number.isInteger(s) && s>=1 && s<=staff.tuning.length)) {
            result.push({beat,strings:strings.sort((a,b)=>a-b)});
          }
          for(const {note,props} of matched) {
            const points=note.bendPoints;
            if(points?.length!==2 || !one(props.get('Bended'),'Enable') || !note.isContinuedBend)continue;
            const [start,end]=points;
            const value=numeric(props,'BendMiddleValue');
            const offset=numeric(props,'BendMiddleOffset1');
            // Repeated, explicit sub-quarter-tone midpoint at the baseline
            // of a continued release. An absent midpoint is not a valley.
            if(start.offset===0 && start.value> end.value && end.value>0 &&
              numeric(props,'BendOriginValue')===25*start.value &&
              numeric(props,'BendDestinationValue')===25*end.value &&
              numeric(props,'BendDestinationOffset')*.6===end.offset &&
              offset>0 && offset*.6<end.offset && offset===numeric(props,'BendMiddleOffset2') &&
              value>=0 && value<25)result.push({note,offset:offset*.6});
          }
        }
      }
    }
  }
  return result;
}
