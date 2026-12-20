// SPDX-License-Identifier: AGPL-3.0-or-later
// Written TAB has a single tuning. Keep two explicitly identified guitars
// in printed order, using the lower setup and preserving each note's pitch.
export function guitarParts(lines,lookup){
  const parts=new Map(),headers=new Set();
  let invalid=false;
  for(const [i,line] of lines.entries()){
    const short=line.match(/^\s*G(\d+)--([a-z][^|]*)$/i);
    const name=line.match(/^\s*guitar\s+(\d+)\s*$/i);
    const setup=name&&lines[i+1]?.match(/^\s*tuning:\s*(.+?)\s+capo\s+(\d+)(?:st|nd|rd|th)?\s+fret\s*$/i);
    if(!setup&&!short)continue;
    const id=(short||name)[1];
    const names=setup?[setup[1]]:short[2].trim().replace(/\s*\(low to high\)$/i,'').split('--');
    const tuning=lookup(names[0]),capo=setup?Number(setup[2]):0;
    headers.add(i);
    if(setup)headers.add(i+1);
    if(!tuning||names.some(s=>lookup(s)!==tuning)||capo>24||parts.has(id))invalid=true;
    else parts.set(id,{id,tuning,capo,open:tuning.open.map(n=>n+capo)});
  }
  if(headers.size<2)return;
  const conflict={headers,error:'Check the numbered guitar setups. Select one part and choose its tuning and capo manually.'};
  if(invalid||parts.size>2)return conflict;
  if(parts.size!==2)return;
  const both=[...parts.values()];
  const base=both.find(a=>a.capo<=12&&both.every(b=>a.open.every((m,i)=>m<=b.open[i])));
  if(!base)return conflict;
  if(both[0].open.join()===both[1].open.join())return;
  const melody=lines.join('\n').match(/\bguitar (\d+) plays the melody and guitar (\d+) plays chords\b/i);
  const lead=melody&&parts.get(melody[1]),rhythm=melody&&parts.get(melody[2]);
  const assignments=new Map(),phrases=new Set();
  const unresolved={base,headers,assignments:new Map()};
  const tag=s=>s?.match(/^\s*(?:\[.+?\]\s*)?(?:for\s+)?G(?:uitar\s*)?(\d+)(?=\s|$)/i)?.[1];
  let current,heading;
  for(let i=0;i<lines.length;i++){
    if(headers.has(i))continue;
    const label=tag(lines[i]);
    if(label&&(!melody||!lines[i].includes(melody[0]))){
      heading=parts.get(label);
      if(!heading)return unresolved;
      continue;
    }
    const group=lines.slice(i,i+6);
    if(group.length!==6||!group.every(s=>/^\s*(?:[a-g][#b]?)?[-|].*\|/i.test(s)))continue;
    // Some authors label the part directly below the low string.
    const footer=!heading&&lines[i+6]?.match(/^\s*G(\d+)(?=\s|$)/i)?.[1];
    const phrase=group.join('\n');
    let inferred=false;
    if(heading)current=heading;
    else if(footer)current=parts.get(footer);
    else if(lead&&rhythm){
      if(!current||phrases.has(phrase))current=lead;
      if(current===lead&&isChordChart(group,lines[i-1]))current=rhythm;
      inferred=true;
    }else inferred=true;
    if(!current)return unresolved;
    if(current===lead)phrases.add(phrase);
    assignments.set(i,{part:current,inferred});
    heading=undefined;
    i+=footer?6:5;
  }
  // A single missing label inside an otherwise alternating run.
  // Require a complete labelled pair on both sides of the gap.
  if(!lead){
    const sequence=[...assignments.values()];
    for(let i=2;i<sequence.length-2;i++){
      const [a,b,gap,c,d]=sequence.slice(i-2,i+3);
      if(gap.inferred&&[a,b,c,d].every(item=>!item.inferred)&&
        a.part!==b.part&&a.part===d.part&&b.part===c.part)gap.part=a.part;
    }
  }
  return {base,headers,assignments};
}

function isChordChart(group,caption){
  const names=caption?.trim().split(/\s+/);
  if(!names||names.length<3||!names.every(s=>/^[a-g][#b]?\w*\??$/i.test(s)))return false;
  const columns=new Map();
  for(const s of group)for(const m of s.matchAll(/\d+/g))columns.set(m.index,(columns.get(m.index)||0)+1);
  return columns.size===names.length&&[...columns.values()].every(n=>n>=3);
}
