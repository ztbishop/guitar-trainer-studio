// SPDX-License-Identifier: AGPL-3.0-or-later
// Stacked duet systems share a measure guide. Require every staff to
// have a partner before offering either complete part. A broken pair
// still blocks a combined score, even when the setups are identical.
export function stackedDuet(lines){
  if(lines.some(s=>/^\| +Gtr II\s*$/i.test(s)))return joinedGuitars(lines);
  if(!lines.some(s=>/\b(?:duet|duo|for (?:two|2) guitars)\b/i.test(s)))return;
  const bridge=s=>/^\s*\| +(?:guitar 2 +)?\|{1,2}\s*$/i.test(s);
  const marker=lines.findIndex(s=>bridge(s)&&/guitar 2/i.test(s));
  const setup=lines.findIndex(s=>/^\s*tuning *:.*\btuning 2 *:/i.test(s));
  if(marker<0&&setup<0)return;
  const bridges=lines.flatMap((s,i)=>bridge(s)?[i]:[]);
  const blocked={line:marker>=0?marker:setup,bridges,choices:[]};
  const heading=lines.findIndex(s=>/^\s*guitar 1\s*$/i.test(s));
  if(marker>=0&&heading<0)return blocked;
  const header=lines[setup]?.match(/^\s*tuning *: *([A-G#b ]+?) +tuning 2 *: *\1\s*$/i);
  if(setup>=0&&!header)return blocked;
  const staffRow=s=>/^\s*(?:[a-g][#b]?)?\|[-=\d*].*\|\s*$/i.test(s);
  const barMap=s=>[...s.trim().matchAll(/\|/g)].map(m=>m.index).join(',');
  const owners=new Map();
  let pairs=0;
  for(let i=0;i<lines.length;i++){
    if(!bridge(lines[i]))continue;
    let j=i;
    while(bridge(lines[j+1]))j++;
    const a=lines.slice(i-6,i),b=lines.slice(j+1,j+7);
    if(i<6||b.length!==6||!a.concat(b).every(staffRow)||
        !a.concat(b).every(s=>barMap(s)===barMap(a[0]))||
        !/^\s*\d+ +\|[ |.]+$/.test(lines[i-7]))return blocked;
    for(let k=0;k<6;k++){
      if(owners.has(i-6+k))return blocked;
      owners.set(i-6+k,1);
      owners.set(j+1+k,2);
    }
    for(let k=i;k<=j;k++)owners.set(k,0);
    pairs++;
    i=j;
  }
  if(!pairs||lines.some((s,i)=>!owners.has(i)&&staffRow(s)&&/\|.*\d.*\|/.test(s)))return blocked;
  return {...blocked,choices:[1,2].map(part=>{
    const copy=lines.flatMap((s,i)=>{
      if(i===heading)return ['Guitar '+part];
      if(i===setup)return ['Tuning: '+header[1],'Guitar '+part];
      return !owners.has(i)||owners.get(i)===part?[s]:[];
    });
    return {part,label:'Guitar '+part+' · '+pairs+' paired systems',text:copy.join('\n')};
  })};
}

// Some exports connect simultaneous staves with a vertical rule and
// print a rhythm guide before each. A separately labelled solo belongs
// only to that part. Offer a part only if it covers the whole piece.
function joinedGuitars(lines){
  const header=lines.findIndex(s=>/^Gtr I \(E A D G B E\) +-/.test(s));
  if(header<0||!/^Gtr II \(E A D G B E\) +-/.test(lines[header+1]))return;
  const bridges=lines.flatMap((s,i)=>s.trim()==='|'?[i]:[]);
  const blocked={line:header,bridges,choices:[]};
  if(!bridges.length||lines.some(s=>/^Gtr III\b|^\s*capo\b/i.test(s)))return blocked;
  const staff=s=>/^\|[-\d(*\[<].*\|\s*$/.test(s);
  const guides=s=>/^\s*[+WHQEST][+WHQEST. ]*$/.test(s);
  const bars=s=>[...s.matchAll(/\|/g)].map(m=>m.index).join(',');
  const owners=new Map([[header,1],[header+1,2]]);
  let active,pairs=0,solo=false;
  for(let i=header+2;i<lines.length;i++){
    if(/^\s*Gtr I{1,2}\s*$/.test(lines[i])){
      active=lines[i].trim()==='Gtr I'?1:2;
      owners.set(i,active);
    }
    if(!staff(lines[i])){
      if(/^\|.*\d.*\|/.test(lines[i]))return blocked;
      continue;
    }
    if(!active||!guides(lines[i-1]))return blocked;
    const first=lines.slice(i,i+6),divider=i+6;
    if(first.length!==6||!first.every(s=>staff(s)&&bars(s)===bars(first[0])))return blocked;
    for(let j=i-1;j<divider;j++)owners.set(j,active);
    if(active===2){
      solo=true;
      i=divider-1;
      continue;
    }
    if(lines[divider]!=='|')return blocked;
    const rhythm=divider+(/^\| +Gtr II\s*$/.test(lines[divider+1])?2:1);
    if(!lines[rhythm]?.startsWith('|')||!guides(lines[rhythm].slice(1)))return blocked;
    const second=lines.slice(rhythm+1,rhythm+7);
    if(second.length!==6||!second.every(s=>staff(s)&&bars(s)===bars(first[0])))return blocked;
    owners.set(divider,0);
    for(let j=divider+1;j<=rhythm+6;j++)owners.set(j,2);
    pairs++;
    i=rhythm+6;
    if(guides(lines[i+1])&&!staff(lines[i+2]))owners.set(i+1,2);
  }
  if(!pairs||pairs!==bridges.length)return blocked;
  return {...blocked,choices:(solo?[2]:[1,2]).map(part=>{
    const text=lines.flatMap((s,i)=>{
      if(!owners.has(i))return [s];
      if(owners.get(i)!==part)return [];
      if(i===header+part-1)return ['Tuning: E A D G B E'];
      if(/^(?:\||\s)*Gtr I{1,2}\s*$/.test(s))return ['Guitar '+part];
      return [s.replace(/^\| +(?=[A-Z+])/,'  ')];
    }).join('\n');
    return {part,text,label:'Guitar '+part+' · '+pairs+' paired systems'+(solo?' plus the solo passages':'')};
  })};
}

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
