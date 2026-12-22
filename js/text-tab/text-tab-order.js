// SPDX-License-Identifier: AGPL-3.0-or-later
// Orders use the same one-based measure numbers as the editor. Store just
// the approved ranges. Regenerate every visit from the validated source.
import {maxMidiAttacks,maxMidiNotes} from './midi-attacks.js';

const span=(a,b)=>a===b?String(a):a+'-'+b;
export const practiceSize=8;
export function orderRanges(value){
  if(typeof value!=='string'||!value.trim()||value.length>2000)
    throw Error('Enter a measure order of up to 2,000 characters.');
  // Counts include the first pass.
  return value.split(',').map(part=>{
    const match=part.trim().match(/^([1-9]\d{0,4})(?:\s*[-–]\s*([1-9]\d{0,4}))?(?:\s*[x×]\s*([1-9]\d{0,4}))?$/i);
    if(!match)throw Error('Use commas between ranges, for example 1-4, 5-8 x12, 9.');
    const first=+match[1],last=+(match[2]||first);
    if(last<first)throw Error('Each range must run forward. Check '+part.trim()+'.');
    const times=Number(match[3]||1);
    if(match[3]&&(times<2||times>12000))throw Error('Choose 2 to 12,000 total plays.');
    return [first,last,times];
  });
}

export function previewOrder(exercise,value){
  const {bars,layout,rhythm}=exercise;
  const ranges=orderRanges(value),visits=[];
  let covered=0,targets=0,notes=0;
  for(const [first,last,times] of ranges){
    if(last>bars.length)throw Error('Use measures 1 through '+bars.length+'.');
    if(first>covered+1)throw Error('Include measure '+(covered+1)+' before moving on to '+first+'.');
    if(visits.length+(last-first+1)*times>12000)throw Error('Shorten the repeat order to 12,000 measures or less.');
    for(let pass=0;pass<times;pass++)for(let n=first;n<=last;n++){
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
  const order=ranges.map(([a,b,times])=>span(a,b)+(times>1?' x'+times:'')).join(',');
  return {order,targets,sections:countedSections(ranges),exercise:{...exercise,visits,bars:pick(bars),layout:pick(layout),
    rhythm:rhythm&&{...rhythm,bars:pick(rhythm.bars)}}};
}

// A simple order walks the written music once with independent repeats.
// Jumps and overlapping ranges stay in the advanced editor.
function countedSections(ranges){
  let next=1;
  const sections=[];
  for(const [first,last,times] of ranges){
    if(first!==next)return null;
    if(times>1)sections.push({first,last,times});
    next=last+1;
  }
  return sections;
}

export function sectionOrder(sections,length){
  const parts=[];
  let next=1;
  for(const {first,last,times} of sections){
    if(first<next)throw Error('These sections overlap. Choose separate measures or use Advanced playback order.');
    if(first>next)parts.push(span(next,first-1));
    parts.push(span(first,last)+' x'+times);
    next=last+1;
  }
  if(next<=length)parts.push(span(next,length));
  return parts.join(', ');
}

// PDF positions and MusicXML share a single written layout. Keep every
// performed attack for MIDI and grading, even when the score is compact.
export function compactTab(performed,written,sections){
  if(!sections?.length)return performed;
  const base=performed.even?evenPractice(written):written;
  const starts=new Set(),ends=new Map(),indices=[];
  let writtenIndex=0,playedIndex=0;
  const rhythm=performed.rhythm;
  const bar=i=>base.visits?.[i]??i+1;
  for(const {first,last,times} of sections){
    while(bar(writtenIndex)<first){indices.push(playedIndex++);writtenIndex++;}
    const start=writtenIndex;
    while(writtenIndex<base.bars.length&&bar(writtenIndex)<=last){
      indices.push(playedIndex++);
      writtenIndex++;
    }
    const size=writtenIndex-start;
    starts.add(start);
    ends.set(writtenIndex-1,times);
    const next=playedIndex+size*(times-1);
    // A different performance on a later pass needs its own written bar.
    if(rhythm?.midi)for(let i=playedIndex;i<next;i++){
      const current=rhythm.bars[i].durations,prior=rhythm.bars[i-size].durations;
      if(current.length!==prior.length||current.some((d,j)=>d!==prior[j]))return performed;
    }
    playedIndex=next;
  }
  while(playedIndex<performed.bars.length)indices.push(playedIndex++);
  return {...base,starts,ends,rhythm:rhythm&&{...rhythm,bars:indices.map(i=>rhythm.bars[i])}};
}

// Translate an author's explicit itinerary only when the printed
// measure numbers agree with the imported systems, including pickups.
// Use the same coverage and output limits as a typed order.
function authorOrder(exercise,lines){
  const {layout}=exercise;
  if(!exercise.bars||!layout.length||layout.some(w=>w.split))return;
  const orders=lines.flatMap(s=>{
    const m=s.trim().match(/^(?:the )?order of play(?: in the MIDI)? *(?:is |:|-) *(?:measures +)?([\d ,–-]+)\.?$/i);
    return m?[m[1].trim()]:[];
  });
  if(orders.length!==1||orders[0].length>2000)return;
  const offset=orders[0].startsWith('0-')?1:0;
  let guides=0;
  for(const [i,w] of layout.entries()){
    if(layout[i-1]?.line===w.line)continue;
    const number=lines[w.line-1]?.match(/^ *(\d+) *(?=[|.])/);
    if(!number)continue;
    if(+number[1]+offset!==i+1)return;
    guides++;
  }
  if(guides<2||!offset&&/(?:^|[ ,-])0(?:$|[ ,-])/.test(orders[0]))return;
  const value=orders[0].replace(/\d+/g,n=>String(+n+offset));
  try{
    const trial=previewOrder(exercise,value);
    if(trial.exercise.visits.length>layout.length)return {value:trial.order.replaceAll(',',', '),
      hint:'Suggested from the printed order of play. '+(offset?'Practice measure 1 is the printed pickup 0. ':'')+
        'Check the passes before applying.'};
  }catch{/* Incomplete directions cannot override the repeat signs. */}
}

// A written movement can be referenced again by its full name instead
// of printing the music twice. Require consecutive headings, a unique
// earlier score for every return and explicit instructions about repeats.
function movementReturns(layout,lines){
  const names=new Map(),returns=[];
  let previous;
  const numbers=['I','II','III','IV','V','VI','VII','VIII'];
  let index=0;
  for(const [line,s] of lines.entries()){
    const m=s.trim().match(/^Movement ([IVX]+) - (.+?)( - time: *\d+\/\d+| \(without repeating the sections\))$/i);
    if(!m)continue;
    if(m[1]!==numbers[index++])return;
    const name=m[2].trim().toLowerCase();
    if(/time/i.test(m[3])){
      const first=layout.findIndex(w=>w.line>line)+1;
      if(!first||returns.length||names.has(name)||previous&&first<=previous.first)return;
      if(previous)previous.last=first-1;
      previous={first,last:layout.length};
      names.set(name,previous);
    }else{
      const part=names.get(name);
      if(!part||line<=layout.at(-1).line)return;
      returns.push(span(part.first,part.last));
    }
  }
  if(returns.length&&names.size>=2&&names.values().next().value.first===1)return returns;
}

// A labelled return needs both an instruction and a destination.
// Printed numbers can restart or split over rows, so only translate
// against a consistent run of numbered systems.
function signedReturn({layout,open},lines,sections){
  const numbered=layout.flatMap(({line},i)=>{
    if(layout[i-1]?.line===line)return [];
    const guide=lines[line-1]?.replace(/^O +\|/,'0 |').match(/^\s*(\d+) +[|.]/);
    return guide?[{index:i+1,number:+guide[1]}]:[];
  });
  if(numbered.length<2||numbered[0].index!==1)return;
  const offset=1-numbered[0].number;
  if(offset!==0&&offset!==1)return;
  const consistent=numbered.every(({index,number})=>index===number+offset);
  const end=layout.length,last=layout.at(-1);
  const above=({line})=>lines.slice(Math.max(0,line-3),line);
  const double=w=>lines[w.line].slice(Math.floor(w.left+w.width)).startsWith('||');
  const fromKey=regex=>{
    const matches=lines.map(s=>s.match(regex)).filter(Boolean);
    return matches.length===1?+matches[0][1]+offset:undefined;
  };
  const start=fromKey(/^\s*\$ +[-:=] +\(start of measure (\d+)\) +segno\b/i);
  const stop=fromKey(/^\s*\+ +[-:=] +\(end of measure (\d+)\) +Coda symbol\b/i);
  if(consistent&&start&&stop&&start<=stop&&stop<end&&!sections.length&&
      above(layout[start-1]).some(s=>s.includes('$'))&&above(layout[stop-1]).some(s=>s.includes('+'))){
    const jumps=layout.flatMap((w,i)=>{
      if(!double(w)||i+1<=stop||i+1>=end||!above(w).some(s=>/\bCoda\b/i.test(s)))return [];
      const box=lines.slice(w.line,w.line+open.length+2).join(' ').replace(/[- ]+/g,' ');
      return /\bD\.S\. al Coda\b/i.test(box)?[i+1]:[];
    });
    if(jumps.length===1)return [span(1,jumps[0]),span(start,stop),span(jumps[0]+1,end)];
  }
  // An explicitly numbered return to Fine can follow a split bar.
  const fine=fromKey(/^repeat measures 1 to (\d+), ending at Fin(?:e)?\.? *$/i);
  if(fine>offset&&fine<end&&!sections.length&&double(layout[fine-1])&&
      numbered.filter(w=>w.index<=fine).every(w=>w.index===w.number+offset)&&
      /\$/.test(lines[last.line-1])&&/\bFin(?:e)?\b/i.test(lines[layout[fine-1].line+open.length]))
    return [span(1,end),span(1+offset,fine)];
  // A performance note may explicitly describe the MIDI's shorter
  // itinerary as a return from the sign to the first Coda mark.
  if(!sections.length&&numbered[0].number===0){
    const description=lines.join('\n').match(/not repeated \(as in the MIDI[^)]*\)[^\n]*\n[^.\n]*with order of play 0-(\d+), 1-(\d+), (\d+)-(\d+)\./i);
    if(description&&consistent){
      const [,turn,to,resume,final]=description.map(Number);
      if(to>=1&&to<turn&&turn+1===resume&&final+1===end&&double(layout[turn])&&
          above(layout[1]).some(s=>s.includes('$'))&&above(layout[to]).some(s=>s.includes('+'))&&
          above(layout[resume]).some(s=>s.includes('+')))
        return [span(1,turn+1),span(2,to+1),span(resume+1,end)];
    }
  }
  if(!consistent||sections.length!==1)return;
  const [section]=sections;
  if(section.times!==2)return;
  const {start:first,end:close,through}=section;
  const finish=fromKey(/^Fine +[-:=] +\(measure (\d+)\) +end\b/i);
  if(start&&start<first&&finish===close+1&&through===close-1&&finish<=end&&
      /\bD\.S\. +al Fine\b/i.test(lines.slice(layout[close].line+open.length,layout[close].line+open.length+2).join(' ')))
    return [span(1,close),span(first,through),String(finish),span(start,through),span(finish,end)];
  if(first===1&&through===close&&close<end-1&&above(layout[close-1]).some(s=>/^\s*CODA\|\s*$/i.test(s))&&
      above(layout[end-2]).some(s=>/^\s*D\.? C\.? al CODA\s*$/i.test(s))&&double(layout[end-2])&&
      above(last).some(s=>/^\s*CODA\s*$/i.test(s)))return [span(1,close),span(1,close),span(close+1,end-1),span(1,close),String(end)];
}

// Only propose aligned repeat dots. A single star can mean a harmonic.
// Ambiguous jumps stay visible for manual review.
export function suggestOrder(exercise,lines,beforeRepair=lines){
  const {layout,open}=exercise;
  const explicit=authorOrder(exercise,beforeRepair);
  if(explicit)return explicit;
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
    // The reader can reuse a left margin dash as the opening bar.
    // Dots and internal bars keep their original printed columns.
    const margin=x===0&&strings.every(s=>s[0]==='-');
    if(!split&&strings.every(s=>(margin||s[x]==='|')&&s[y]==='|')){
      const begin=paired(x+1)||strings.every(s=>s[x+1]==='-')&&paired(x+2);
      // The repair for a silent opening bar replaces its dots with
      // dashes. Verify the original pair and the restored margin.
      const silent=x===0&&open.length===6&&strings.every((s,j)=>
        /^\|-+\|\|/.test(s)&&beforeRepair[line+j]===s.slice(1,y-1)+(j===2||j===3?'*':'-')+s.slice(y));
      const inset=open.length===6&&strings.every((s,j)=>s.slice(y-2,y+2)===(j===1||j===3?'*-||':'--||'));
      const end=paired(y-1)||strings.every(s=>s[y-1]==='-')&&paired(y-2)||silent||inset;
      if(begin){
        const prev=layout[i-1];
        if(start&&prev&&/^\(\d+\) +\./.test(lines[line-1])&&strings.every((_,j)=>
            lines[prev.line+j].slice(Math.floor(prev.left+prev.width)).startsWith('||'))&&
            /^\s*0 +\./.test(lines[layout[0].line-1])&&start===1&&sections.length===0){
          sections.push({start,end:i,through:i});
          start=n;
          warnings.add('Check the first repeat at the pickup shared between sections.');
        }else if(start&&exercise.bars&&sections.length===1&&sections[0].start===1&&
            sections[0].end===start-1&&sections[0].end===layout.length-i&&i>=start+3&&
            layout[i-1].line!==line&&sections[0].end>=4&&
            exercise.bars.slice(0,4).every((bar,j)=>bar.length&&JSON.stringify(bar)===JSON.stringify(exercise.bars[i+j]))){
          warnings.add('The returning opening theme repeats its start dots inside an open repeat. Check that the outer repeat is intended.');
        }else if(start)ambiguous=true;
        start??=n;
      }
      const previous=sections.at(-1);
      const second=previous?.end===i&&previous.through<i;
      if(end&&!second){
        if(inset&&!start&&previous?.inset){
          start=previous.end+1;
          warnings.add('Check the start after the preceding double bar.');
        }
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
          const count=beforeRepair[line-1]?.match(/ +([1-9]\d{0,4})x(?= +[WHQEST]\b| *$)/);
          const times=count&&+count[1]>=2&&paired(y-1)&&strings.every(s=>s[y+1]==='|')&&
            Math.abs(count.index+count[0].length-y)<=2?+count[1]:2;
          if(times>2)warnings.add('Check the printed count of '+times+' passes.');
          sections.push({start,end:n,through,times,inset});
        }
        start=undefined;
      }
    }
    // A Fine inside a system belongs to the double bar it touches.
    // Skip unanchored text and require a return at the end of the score.
    const guide=lines[line-1]||'';
    if(!split&&strings.every(s=>s.slice(y,y+2)==='||')){
      const inline=/^\s*\d+ +\|/.test(guide)&&!/\bFin(?:e)?\.?\s*$/i.test(guide)?guide:'';
      const below=lines[line+open.length]||'';
      const aligned=[inline,/^\s*Fine\b/i.test(below)?below:''].some(s=>
        [...s.matchAll(/\bFin(?:e)?\b/gi)].some(m=>m.index<=y&&m.index+5>=y));
      if(aligned){
        if(fine)ambiguous=true;
        fine=n;
      }
    }
    if(layout[i+1]?.line!==line){
      const counts=new Set();
      const readCount=text=>{
        const match=text?.trim().match(/^(?:[x×]\s*([1-9]\d{0,4})|([1-9]\d{0,4})\s*[x×]|(?:repeat|play)\s+([1-9]\d{0,4})\s+times?)[.!]?$/i);
        const times=match&&Number(match[1]||match[2]||match[3]);
        if(times>=2)counts.add(times);
      };
      for(const s of strings)if(s.includes('|'))readCount(s.slice(s.lastIndexOf('|')+1));
      readCount(lines[line+open.length]);
      if(counts.size){
        const prior=sections.at(-1);
        if(counts.size!==1||start)ambiguous=true;
        else if(prior?.end===n&&prior.through===n){
          const times=[...counts][0];
          if(prior.times>2&&prior.times!==times)ambiguous=true;
          else prior.times=times;
        }else if(prior?.end>=rowStart)ambiguous=true;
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
  if(start===1&&!sections.length&&!ambiguous&&!dc&&layout.length>1&&warnings.size===0&&
      lines[layout[0].line].slice(0,Math.floor(layout[0].left)+1).endsWith('||')&&
      lines[layout.at(-1).line].trimEnd().endsWith('||')){
    sections.push({start,end:layout.length,through:layout.length});
    warnings.add('Only the opening repeat is marked. Confirm a second pass through the whole piece.');
    start=undefined;
  }
  if(start&&sections.length>=2&&exercise.bars&&layout.length-start>=2&&
      beforeRepair.some(s=>/^Measures? \d+-\d+ are the same as measures? /i.test(s)&&
        s.includes(' '+start+'-'+(layout.length-1)+'.'))){
    const ending=exercise.bars.slice(start-1,-1);
    const matching=sections.filter(s=>s.end-s.start+1===ending.length&&s.end===s.through&&
      ending.every((bar,j)=>JSON.stringify(bar)===JSON.stringify(exercise.bars[s.start-1+j])));
    if(matching.length>=2){
      sections.push({start,end:layout.length-1,through:layout.length-1});
      warnings.add('The last theme matches earlier repeats. Confirm that the final measure plays only once.');
      start=undefined;
    }
  }
  if(ambiguous||start)return {value:written,hint:'Repeat signs overlap or are incomplete. Enter the passes manually.'};
  const jump=signedReturn(exercise,beforeRepair,sections);
  if(jump)return {value:jump.join(', '),hint:'Suggested from the marked return. Check the jump, ending and final measures before applying.'};
  const parts=[];
  let from=1;
  for(const {start,end,through,times=2} of sections){
    if(through===end){
      if(from<start)parts.push(span(from,start-1));
      parts.push(span(start,end)+' x'+times);
    }else{
      parts.push(span(from,end));
      parts.push(span(start,through)+(times>2?' x'+(times-1):''));
    }
    from=end+1;
  }
  if(from<=layout.length)parts.push(span(from,layout.length));
  if(dc&&fine){
    parts.push(span(1,fine));
    warnings.add('The return to Fine plays once through measure '+fine+'.');
  }
  const returns=movementReturns(layout,beforeRepair);
  if(returns){
    parts.push(...returns);
    warnings.add('The named movements return without internal repeats. Check the boundaries.');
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
