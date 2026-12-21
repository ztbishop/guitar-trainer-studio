// SPDX-License-Identifier: AGPL-3.0-or-later
// Orders use the same one-based measure numbers as the editor. Store just
// the approved ranges. Regenerate every visit from the validated source.
import {maxMidiAttacks,maxMidiNotes} from './midi-attacks.js';

const span=(a,b)=>a===b?String(a):a+'-'+b;
export const practiceSize=8;
export function orderRanges(value){
  if(typeof value!=='string'||!value.trim()||value.length>2000)
    throw Error('Enter a measure order of up to 2,000 characters.');
  return value.split(',').map(part=>{
    const match=part.trim().match(/^([1-9]\d{0,4})(?:\s*[-–]\s*([1-9]\d{0,4}))?$/);
    if(!match)throw Error('Separate measures or ranges with commas, for example 1-4, 1-3, 5.');
    const first=+match[1],last=+(match[2]||first);
    if(last<first)throw Error('Each range must run forward. Check '+part.trim()+'.');
    return [first,last];
  });
}

export function previewOrder(exercise,value){
  const {bars,layout,rhythm}=exercise;
  const ranges=orderRanges(value),visits=[];
  let covered=0,targets=0,notes=0;
  for(const [first,last] of ranges){
    if(last>bars.length)throw Error('Use measures 1 through '+bars.length+'.');
    if(first>covered+1)throw Error('Include measure '+(covered+1)+' before moving on to '+first+'.');
    if(visits.length+last-first+1>12000)throw Error('Shorten the repeat order to 12,000 measures or less.');
    for(let n=first;n<=last;n++){
      visits.push(n);
      targets+=bars[n-1].length;
      for(const chord of bars[n-1])notes+=new Set(chord.map(note=>note.midi)).size;
      if(targets>maxMidiAttacks||notes>maxMidiNotes)
        throw Error('Too many repeated notes. Stay within 12,000 targets and 24,000 MIDI notes.');
    }
    covered=Math.max(covered,last);
  }
  if(covered<bars.length)throw Error('Include measure '+(covered+1)+' through the end of the song.');
  const pick=list=>visits.map(n=>list[n-1]);
  const order=ranges.map(([a,b])=>span(a,b)).join(',');
  return {order,targets,exercise:{...exercise,visits,bars:pick(bars),layout:pick(layout),
    rhythm:rhythm&&{...rhythm,bars:pick(rhythm.bars)}}};
}

// Only propose aligned, mirrored repeat dots. A single star can mean a
// harmonic. Ambiguous jumps stay visible for manual review.
export function suggestOrder({layout,open},lines,beforeRepair=lines){
  const sections=[],warnings=new Set();
  let start,fine,dc=false,ambiguous=false,rowStart=1;
  for(const [i,{line,left,width,split}] of layout.entries()){
    const n=i+1,strings=lines.slice(line,line+open.length);
    const x=Math.floor(left),y=Math.floor(left+width);
    const paired=at=>{
      const dots=strings.flatMap((s,j)=>/^[*o.]$/i.test(s[at])?[j]:[]);
      return dots.length===2&&dots[0]>0&&dots[0]+dots[1]===open.length-1&&
        strings[dots[0]][at]===strings[dots[1]][at];
    };
    if(!split&&strings.every(s=>s[x]==='|'&&s[y]==='|')){
      const begin=paired(x+1)||strings.every(s=>s[x+1]==='-')&&paired(x+2);
      // The repair for a silent opening bar replaces its dots with
      // dashes. Verify the original pair and the restored margin.
      const silent=x===0&&open.length===6&&strings.every((s,j)=>
        /^\|-+\|\|/.test(s)&&beforeRepair[line+j]===s.slice(1,y-1)+(j===2||j===3?'*':'-')+s.slice(y));
      const end=paired(y-1)||strings.every(s=>s[y-1]==='-')&&paired(y-2)||silent;
      if(begin){
        if(start)ambiguous=true;
        start=n;
      }
      const previous=sections.at(-1);
      const second=previous?.end===i&&previous.through<i;
      if(end&&!second){
        if(!start&&!sections.length){
          warnings.add('Check the assumed start at measure 1.');
          start=1;
        }
        if(!start)ambiguous=true;
        else{
          let through=n;
          // Recognize adjacent single-measure endings only when both
          // brackets start on their corresponding printed boundaries.
          const next=layout[i+1];
          for(const guide of beforeRepair.slice(Math.max(0,line-3),line)){
            const ending=guide.match(/1_+\s+2_+/);
            if(!ending||next?.line!==line)continue;
            if(Math.abs(ending.index-x)<=1&&Math.abs(guide.indexOf('2_',ending.index)-next.left)<=1.5&&start<n){
              through=n-1;
              warnings.add('Check first and second endings. The second pass skips the first ending.');
            }
          }
          sections.push({start,end:n,through});
        }
        start=undefined;
      }
    }
    // A Fine inside a system belongs to the double bar it touches.
    // Skip unanchored text and require a return at the end of the score.
    const guide=lines[line-1]||'';
    if(!split&&strings.every(s=>s.slice(y,y+2)==='||')){
      const inline=/^\s*\d+ +\|/.test(guide)&&!/\bFine\.?\s*$/i.test(guide)?guide:'';
      const below=lines[line+open.length]||'';
      const aligned=[inline,/^\s*Fine\b/i.test(below)?below:''].some(s=>
        [...s.matchAll(/\bFine\b/gi)].some(m=>m.index<=y&&m.index+4>=y));
      if(aligned){
        if(fine)ambiguous=true;
        fine=n;
      }
    }
    if(layout[i+1]?.line!==line){
      const counts=new Set(strings.map(s=>s.match(/\|\s*x([2-9])\s*$/i)?.[1]).filter(Boolean));
      if(counts.size){
        if(counts.size!==1||start||sections.at(-1)?.end>=rowStart)ambiguous=true;
        else{
          const times=Number([...counts][0]);
          sections.push({start:rowStart,end:n,through:n,times});
          warnings.add('A trailing count repeats the entire string group. Check where it starts.');
        }
      }
      rowStart=n+1;
      if(/\bFin(?:e)?\.?\s*$/i.test(lines[line-1])){
        if(fine)ambiguous=true;
        fine=n;
      }
      if(n===layout.length)dc=beforeRepair.slice(line,line+open.length+1).some(s=>
        /\bD\.\s*C\.(?:\s*al Fine\.?)?\s*$/i.test(s)||/\|-+D\.C\.-+\(Da-Capo\)-+\|/i.test(s)||
        /\|[-_ ]*D\.C\.[-_ ]+(?:sin[-_ ]+)?al[-_ ]+Fine[-_ |]*$/i.test(s));
    }
  }
  if(beforeRepair.some(s=>/\b(?:D\.\s*S\.|Dal Segno|Coda|D\.\s*C\.|Da Capo)|\b[12]_+|\|\s*x\d+\s*$/i.test(s)))
    warnings.add('Check jumps, endings and counts against the sheet. Edit any missing passes.');
  const written=span(1,layout.length);
  if(beforeRepair.some(s=>/\bMIDI (?:does not play|omits|skips) (?:the )?repeats\b/i.test(s)))
    warnings.add('The sheet says its MIDI omits repeats. Keep written order to follow that recording.');
  if(start===1&&dc&&fine&&!sections.length){
    warnings.add('The opening repeat has no closing dots. Check that D.C. is the only return.');
    start=undefined;
  }
  if(ambiguous||start)return {value:written,hint:'Repeat signs overlap or are incomplete. Enter the passes manually.'};
  const parts=[];
  let from=1;
  for(const {start,end,through,times=2} of sections){
    parts.push(span(from,end));
    for(let j=1;j<times;j++)parts.push(span(start,through));
    from=end+1;
  }
  if(from<=layout.length)parts.push(span(from,layout.length));
  if(dc&&fine){
    parts.push(span(1,fine));
    warnings.add('The return to Fine plays once through measure '+fine+'.');
  }
  const value=parts.join(', ');
  if(value.length>2000)return {value:written,hint:'Too many repeat signs. Enter shorter ranges manually.'};
  const hint=value===written?'Enter repeats manually.':'Suggested from the printed signs. Check each pass before applying.';
  return {value,hint:[hint,...warnings].join(' ')};
}

// Slice validated attack groups, never individual chord tones. Positions
// are relative to the original printed bar, even on a repeated visit.
export function evenPractice(source){
  const bars=[],layout=[],visits=[];
  for(const [i,bar] of source.bars.entries()){
    const box=source.layout[i],{columns,width,left}=box;
    const boundary=k=>Math.floor(columns[k])-.5;
    for(let a=0;a<Math.max(1,bar.length);a+=practiceSize){
      const b=Math.min(a+practiceSize,bar.length);
      const from=a?boundary(a):0,to=b<bar.length?boundary(b):width;
      bars.push(bar.slice(a,b));
      visits.push(source.visits?.[i]??i+1);
      layout.push({...box,left:left+from,width:to-from,columns:columns.slice(a,b).map(x=>x-from),
        split:true,first:!a&&box.first!==false,last:b===bar.length&&box.last!==false});
    }
  }
  return {...source,bars,layout,visits,rhythm:undefined,even:true};
}
