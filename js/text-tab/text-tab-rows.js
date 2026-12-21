// SPDX-License-Identifier: AGPL-3.0-or-later
// A labelled staff establishes the order for following groups. Reuse
// only existing margin characters so PDF and editor columns stay put.
export function restoreMargins(lines,count,start,diagrams,repairs,knownTuning){
  const bars=row=>[...row.matchAll(/\|/g)].map(m=>m.index).join(',');
  const adjacent=i=>!diagrams.has(i)&&/^\s*[-\d].*\|/.test(lines[i]);
  let named=false;
  for(let i=start;i+count<=lines.length;i++){
    if(diagrams.has(i))continue;
    const first=lines[i];
    if(/^[a-g][#b -]?\|/i.test(first)){
      const block=lines.slice(i,i+count);
      const names=block.map(row=>row.match(/^([a-g][#b]?)[ -]?\|.*\|/i)?.[1]);
      if(!names.every(Boolean)||!knownTuning(names.reverse().join(' ')))continue;
      named=true;
      if(block.some(row=>/^[a-g]#\|/i.test(row))&&
          block.every(row=>/^[a-g][#-]\|/i.test(row)&&bars(row)===bars(first))){
        const edits=[];
        block.forEach((row,j)=>{
          if(row[1]!=='-')return;
          lines[i+j]=row[0]+' '+row.slice(2);
          edits.push([j,1,1,'Read the padding beside the sharp string name as a space. Check the tuning.','warning']);
        });
        if(edits.length)repairs.set(i,edits);
      }
      i+=count-1;
      continue;
    }
    if(!named||!/^-[\dx-]/.test(first)||adjacent(i-1)||adjacent(i+count))continue;
    const block=lines.slice(i,i+count);
    if(!block.every(row=>/^-[-\dx|=hpg*\/\\~L<>]+\|\s*$/.test(row)&&bars(row)===bars(first))||
        !block.some(row=>/\d/.test(row)))continue;
    block.forEach((row,j)=>{lines[i+j]='|'+row.slice(1);});
    repairs.set(i,block.map((_,j)=>[j,0,1,'Restored the opening bar at the aligned left margin. Check that the string order follows the labelled group.','warning']));
    i+=count-1;
  }
}

// Work on a copy. Preserve columns inside each string and track prefix
// offsets so the editor can still point at the original mark.
// Work from complete sets of named strings. A damaged label on its own
// is never evidence that a string can be discarded or invented.
export function identifyGroups(lines,standard,record,knownTuning){
  const starts=new Set();
  const expected=standard.split(' ').reverse();
  const count=expected.length;
  for(let start=0;start+count<=lines.length;start++){
    if(lines[start].startsWith('-|')&&lines.slice(start,start+count).every(s=>/^-\|.*\|$/.test(s))){
      for(let i=0;i<count;i++){
        lines[start+i]=' '+lines[start+i].slice(1);
        record(start,i,0,1,'Read the dash before the barline as an unnamed string.');
      }
      starts.add(start);
      start+=count-1;
      continue;
    }
    if(!/^[a-g][#b]?[-: |\d]/i.test(lines[start]))continue;
    const rows=lines.slice(start,start+count);
    // Flat or sharp names sometimes use a dash as their opening bar.
    // A misplaced accidental can also appear just after the bar. Require
    // a known complete tuning and exactly aligned right edges.
    const labelsWithAccidentals=rows.map(s=>s.match(/^([a-g])(?:([#b])[|-]|\|([#b])(?=-))/i));
    if(labelsWithAccidentals.every(Boolean)&&rows.some(s=>s[2]!=='|')&&
        rows.every(s=>s.lastIndexOf('|')>2&&s.lastIndexOf('|')===rows[0].lastIndexOf('|'))&&
        knownTuning?.(labelsWithAccidentals.map(m=>m[1]+(m[2]||m[3])).reverse().join(' '))){
      labelsWithAccidentals.forEach(([token,name,accidental,after],i)=>{
        if(token[2]==='|')return;
        record(start,i,0,3,'Aligned the accidental and opening bar with the full tuning. Check the string name.','warning');
        lines[start+i]=name+(accidental||after)+'|'+rows[i].slice(3);
      });
      starts.add(start);
      start+=count-1;
      continue;
    }
    const labels=rows.map(s=>s.match(/^([A-H][#b]?|\d)(?=[-: |\d])/i)?.[1].toUpperCase());
    const wrong=labels.flatMap((v,i)=>v===expected[i]?[]:[i]);
    if(wrong.length>1||labels.includes(undefined)||rows.some(s=>!s.includes('|')))continue;
    const first=rows[0].indexOf('|'),last=rows[0].lastIndexOf('|');
    const change=(i,x,n,replacement,reason,warning=false)=>{
      const s=rows[i];
      rows[i]=s.slice(0,x)+replacement+s.slice(x+n);
      record(start,i,x,n,reason,warning||/\d/.test(s.slice(x,x+n))?'warning':false);
    };
    if(wrong.length){
      const i=wrong[0],label=labels[i];
      const width=s=>s.trimEnd().replace(/\s*\(\d{1,2}:[0-5]\d\)$/,'').replace(/\|\|$/,'|').length;
      if(first!==1||!rows.every(s=>s[1]==='|'&&width(s)===width(rows[0])))continue;
      if(label==='H'&&expected[i]==='B'){
        change(i,0,1,'B','Read H as B natural in the string names.');
      }else if((/^\d$/.test(label)||label===labels[i-1]&&!/\d/.test(rows[i].slice(1))||
          label===labels[i+1]&&/^[A-G]\|[-|]+\|$/i.test(rows[i])&&!knownTuning?.([...labels].reverse().join(' ')))&&count===6){
        change(i,0,1,expected[i],'Used the string position and the other five labels to read this as '+expected[i]+'. Check the tuning.',true);
      }else continue;
    }
    // Interpret mixed separators only with matching labels and edges.
    if(rows.every(s=>/^(?:.[-:]|. [^\s|])/.test(s)&&s.lastIndexOf('|')===last)&&last>2&&
        rows.some(s=>/\d/.test(s))){
      for(let i=0;i<count;i++)change(i,1,1,'|','Restored the opening barline after the string name.');
    }else if(rows.filter(s=>s[1]==='|').length===count-1&&rows.every(s=>s.lastIndexOf('|')===last)){
      const i=rows.findIndex(s=>s[1]!=='|');
      const m=rows[i].match(/^[a-g](\d{1,2})-(?=-)/i);
      if(m)change(i,1,m[1].length+1,'|'+m[1],'Restored the opening bar before the first fret. Check its timing.');
      else if(rows[i][1]==='-')change(i,1,1,'|','Restored the opening barline from the other strings.');
    }
    if(!rows.every(s=>s[1]==='|'))continue;
    rows.forEach((s,i)=>{lines[start+i]=s;});
    starts.add(start);
    start+=count-1;
  }
  return starts;
}

// A table of named shapes, each with a single finger position per
// string. Do not classify passages with multiple attacks as diagrams.
export function chordTable(lines,start,count,diagrams){
  const top=lines[start];
  if(start+count>lines.length)return false;
  // An inline Chords label and one aligned column per chord name.
  if(/^\s*chords:\s+[a-g][#b]?\|/i.test(top)){
    const labels=lines[start-1]?.trim().split(/\s+/);
    if(!labels||labels.length<2||!labels.every(s=>/^[a-g][b#]?(?:m|maj|sus)?\d*$/i.test(s)))return false;
    const positions=s=>Array.from(s.matchAll(/\d+|x/gi),m=>m.index);
    const columns=positions(top);
    return columns.length===labels.length&&lines.slice(start,start+count).every((s,i)=>
      /^[a-g][b#]?\|[-x\d]+\|$/i.test((i?s:s.replace(/^\s*chords:/i,'')).trim())&&
      positions(s).join()===columns.join());
  }
  // Some charts put the names above a row of individual shapes.
  // Require an explicit chart heading (or a preceding verified chart),
  // one name per cell and the same aligned columns on every string.
  if(/^\s*(?:[a-g][b#]?)?\|/i.test(top)&&top.includes(' ')){
    const names=lines[start-1]?.trim().replace(/\s+\(alt\)/gi,'').split(/\s+/);
    if(!names||names.length<2||!names.every(s=>/^[a-g][a-z\d#/*+)\]]*$/i.test(s)))return false;
    let prior=start-2;
    while(prior>=0&&!lines[prior].trim())prior--;
    if(!diagrams?.has(prior)&&!/(?:^\s*\[?chords\]?:?\s*$|\bchord shapes\b)/i.test(lines[prior]))return false;
    const columns=Array.from(top.matchAll(/\|[^|]*\|/g),m=>m.index);
    return columns.length===names.length&&lines.slice(start,start+count).every(s=>{
      const boxes=Array.from(s.matchAll(/\|[^|]*\|/g));
      return boxes.length===columns.length&&boxes.every((m,j)=>m.index===columns[j])&&
        s.trim().split(/\s+/).every(cell=>/^(?:[a-g][b#]?)?\|-+(?:\(?(\d{1,2}|x)\)?-+)?\|$/i.test(cell));
    });
  }
  // Two fingering examples embedded in a paragraph, one position per
  // cell. Do not let the indented bottom strings become a partial TAB.
  if(/^\s*note:\s/i.test(top)&&/\bchords?\b|over|instead/i.test(top)){
    const columns=Array.from(top.matchAll(/\|-+(?:\d{1,2}-+)?\|/g),m=>m.index);
    return columns.length===2&&lines.slice(start,start+count).every(s=>{
      const cells=Array.from(s.matchAll(/\|-+(?:\d{1,2}-+)?\|/g));
      return cells.length===2&&cells.every((m,j)=>m.index===columns[j])&&s.split('|').length===5;
    });
  }
  if(!top.includes(':'))return false;
  const cells=top.trim().split(/\s+/);
  if(cells.length<2||!cells.every(s=>/^[A-G][#b]?\w*:[a-g][#b]?-+\(?(\d{1,2}|x)\)?-+\|?$/i.test(s)))return false;
  return lines.slice(start+1,start+count).every(line=>{
    const row=line.trim().split(/\s+/);
    return row.length===cells.length&&row.every(s=>/^[a-g][#b]?-+\(?(\d{1,2}|x)\)?-+\|?$/i.test(s));
  });
}

function endingInstruction(s){
  if(/^(?:N\.C\.|\(\d{1,2}:[0-5]\d\)|\(\)\s*=\s*optional|\(\s*_+\s*=\s*hold note\s*\))$/i.test(s))return true;
  if(/^(?:repeat|reapeat) \d+ times?$/i.test(s)||/^now play riff \d+ (?:over again|\d+ times?)$/i.test(s))return true;
  if(/^(?:\d+\s+times?|x\d+\.5|\(x\d+ and fade around the last \d+\)|PM)$/i.test(s))return true;
  if(/^(?:B\(full\)|\(shake slide\)|verse starts with riff #\d+,?)$/i.test(s))return true;
  if(/^\((?:let ring\b[a-z ]*|play \d+ times?|don't play [a-z# ']+)\)$/i.test(s))return true;
  if(/^(?:overlapping|in verse \d+,?|x? *\*fig\d+|~+)$/i.test(s))return true;
  if(/^(?:let ring|strum|end[.!]?|\{(?:distorted|clean)\}|\(repeat x\d+\))$/i.test(s))return true;
  if(/^(?:;|D\.C\.|(?:x\s*\d+|\d+\s*x),?|\((?:x\s*\d+|\d+\s*x|repeat(?: and fade| as needed)?|\d+(?:\s*-\s*\d+)*\s+reps?)\))$/i.test(s))return true;
  if(/^(?:play|repeat)(?:\s+(?:once|twice|thrice|\d+\s*(?:x|times?)|x\s*\d+|throughout|as (?:needed|necessary)|until fade))?[.!]?$/i.test(s))return true;
  return /^\[repeat\]$/i.test(s);
}

function trailingComment(tail){
  // Only after a shared closing bar. A leading repeat count can introduce
  // a comment, but leave any other numbers or TAB-like marks for review.
  if(!/^\s/.test(tail))return false;
  const words=tail.trim().replace(/^(?:\(x\d+\)|x\d+|\d+x)\s+/i,'')
    .replace(/^(?:repeat|play)\s+-\s+/i,'');
  if(/^(?:<[- ]*palm mute|[_]+)$/i.test(words))return true;
  if(/^(?:<< means slide|~ *= *vibrato\??|[a-z]+'[a-z]+|part)$/i.test(words))return true;
  if(/^(?:---this \d+(?:st|nd|rd|th) variation of|riff \d+ is played every|\d+(?:st|nd|rd|th) repetition\.)$/i.test(words))return true;
  if(/^\*? *(?:the first time only|otherwise the|hold) [a-g][#b]?5 [a-z ]+(?:beat \d+)?\.?$/i.test(words))return true;
  if(/^(?:variation|the [a-g][#b]?m?\d+(?:th)? is)$/i.test(words))return true;
  if(/^(?:[a-g][#b]?\* |the first \d+ chords? )[a-z ]+$/i.test(words))return true;
  if(/^\*\s*=\s*[a-z ]+$/i.test(words))return true;
  return /^[a-z (),.'!?]+$/i.test(words)&&/[a-z]{2,}/i.test(words)&&
    (/\s/.test(words)||/[.!?]$/.test(words));
}

function instructions(line,sharedEnd,record){
  let s=line.trimEnd();
  const end=s.lastIndexOf('|');
  if(end<=s.indexOf('|'))return s;
  const tail=s.slice(end+1);
  if(tail&&(endingInstruction(tail.trim())||/^\s+[\]\/]$/.test(tail)||sharedEnd&&trailingComment(tail))){
    record(end+1,tail.length,'Kept the ending instruction on the sheet. Play the written part once.',true);
    s=s.slice(0,end+1);
  }
  // A hold can straddle a printed barline. Its beat count is never a fret.
  s=s.replace(/(?<=\d-*)\(hold(?: for \d+(?:-*\|)? beats?)?\)|\(roll pick (?:up|down) strings?\)/gi,(token,x)=>{
    record(x,token.length,'Kept the written notes without adding an attack for the instruction.');
    if(token.includes('|')&&x+token.length===s.length)return '-'.repeat(token.indexOf('|'))+'|';
    return token.replace(/[^|]/g,'-');
  });
  if(/^\s*(?:\d+x|x\d+)$/i.test(tail))s=s.replace(/ +play(?=-+\|$)/i,(token,x)=>{
    record(x,token.length,'Read the repeat count after the barline.');
    return '-'.repeat(token.length);
  });
  return s.replace(/(?<=[-|]) *(?:two-times|repeat as (?:necessary|needed)|on (?:the )?(?:first|second|third|fourth) time through|play (?:twice|\d+\s*(?:x|times?))) *(?=[-|])/gi,
    (token,x)=>{
      record(x,token.length,'Kept the performance instruction on the sheet without adding notes.');
      return (s[x-1]==='|'&&s[x+token.length]==='|'?' ':'-').repeat(token.length);
    });
}

// Repair just one missing internal barline. Every other divider must
// agree, including the opening and closing edges. Never replace a note.
function restoreDivider(rows,record,beforeNotation=false){
  const positions=rows.map(s=>Array.from(s.matchAll(/\|/g),m=>m.index));
  const longest=positions.reduce((a,b)=>a.length>=b.length?a:b);
  const incomplete=positions.findIndex(p=>p.length!==longest.length);
  if(incomplete<0||longest.length<3||positions[incomplete].length!==longest.length-1)return;
  if(!positions.every((p,i)=>i===incomplete||p.join()===longest.join()))return;
  const existing=positions[incomplete];
  const missing=longest.filter(x=>!existing.includes(x));
  if(missing.length!==1)return;
  const [x]=missing,s=rows[incomplete];
  if(x===longest[0]||x===longest.at(-1)||s[x-1]==='|'||s[x+1]==='|')return;
  if(beforeNotation&&s[x]!==' ')return;
  if(!['-',' ','h','H','p','P'].includes(s[x])){
    if(/\d/.test(s[x-1])&&/\d/.test(s[x])&&!/\d/.test(s[x-2]+s[x+1])&&+s.slice(x-1,x+1)<=24){
      record(incomplete,x-1,2,'Kept both digits of the fret crossing the barline in the preceding measure.');
      rows[incomplete]=s.slice(0,x)+'|'+s.slice(x+1);
      return {row:incomplete,bar:longest.indexOf(x)-1,digit:s[x]};
    }
    const fret=s.slice(x).match(/^(\d{1,2})-(?=-)/);
    if(fret&&s[x-1]==='-'){
      record(incomplete,x,fret[1].length+1,'Restored a barline before the fret using the following dash. Check its timing.');
      rows[incomplete]=s.slice(0,x)+'|'+fret[1]+s.slice(x+fret[0].length);
    }
    return;
  }
  record(incomplete,x,1,'Restored a missing barline aligned on all the other strings.');
  rows[incomplete]=s.slice(0,x)+'|'+s.slice(x+1);
}

export function alignParsedRows(rows,record){
  // A sharp or flat can occupy the first dash of an otherwise aligned
  // string. Use the other opening columns without moving any digits.
  const short=rows.find(r=>/^[a-g]$/i.test(r[1]));
  if(short&&rows.every(r=>/^[a-g][#b]?$/i.test(r[1])&&r[1].length+r[2].length===1+short[2].length)){
    rows.forEach((r,i)=>{
      if(r[1].length!==2)return;
      record(i,0,3,'Aligned a two-character string name with the other strings.');
      r[1]=r[1][0];
      r[2]='-'+r[2];
    });
  }
  // Shorter empty strings at a final double bar can be extended with
  // silence. Never stretch a fretted row or move an internal barline.
  const width=Math.max(...rows.map(r=>r[2].length));
  if(rows.every(r=>!r[2].includes('|'))&&rows.filter(r=>r[2].length===width-1).length===rows.length-1){
    const i=rows.findIndex(r=>r[2].length===width);
    if(rows[i][2].endsWith('---')){
      record(i,rows[i][1].length+width,1,'Aligned the extra trailing dash with the other strings. Check the final beat.','warning');
      rows[i][2]=rows[i][2].slice(0,-1);
    }
  }else if(rows.every(r=>!r[2].includes('|'))&&
      (rows.every(r=>r[0].endsWith('||'))||rows.filter(r=>r[2].length===width).length===rows.length-1)){
    rows.forEach((r,i)=>{
      if(r[2].length>=width||!/^-+$/.test(r[2]))return;
      record(i,r[1].length+1+r[2].length,r[0].endsWith('||')?2:1,'Extended the empty string to the shared final bar.');
      r[2]=r[2].padEnd(width,'-');
    });
  }
  const printed=rows.map(r=>r[1]+'|'+r[2]+'|');
  const spill=restoreDivider(printed,record);
  rows.forEach((r,i)=>{r[2]=printed[i].slice(r[1].length+1,-1);});
  return spill;
}

function edgeDirections(strings,record){
  if(strings.length!==6)return strings;
  const end=strings[0].trimEnd().length-1;
  if(strings.every((s,i)=>s.trimEnd().length===end+1&&s.endsWith(' '+'repeat'[i]+'|'))){
    return strings.map((s,i)=>{
      record(i,end-2,2,'Read the vertical repeat instruction. Play the passage once.');
      return s.slice(0,end-2)+'--|';
    });
  }
  // A drawn bracket with the tip outside the last barline. Limit the
  // text at its tip to prose so a further passage cannot disappear.
  const arrow=['\\|','-|\\','-|-\\','-|-/','-|/','/|'];
  if(!strings.every((s,i)=>{
    const tail=s.trimEnd().slice(end-1);
    return s.lastIndexOf('|')===end&&tail.startsWith(arrow[i])&&
      (tail===arrow[i]||[2,3].includes(i)&&/^[a-z\[][\w '.,&-]*$/i.test(tail.slice(4))&&!tail.slice(4).includes('--'));
  }))return strings;
  return strings.map((s,i)=>{
    record(i,end-1,s.length-end+1,'Kept the arrow and directions outside the music. Play the passage once.');
    return s.slice(0,end-1)+'-|';
  });
}

// Drop a duplicated prefix or accidental indentation only if the other
// strings agree on both edges. Return offsets for subsequent edits.
export function alignLabels(strings,record){
  return strings.map((s,i)=>{
    const duplicate=/^([a-g])\|\1\|/i.test(s);
    const shift=duplicate?2:s.match(/^ +(?=[a-g]\|)/i)?.[0].length;
    if(!shift||!strings.every((row,j)=>i===j||row[1]==='|'&&row.trimEnd().length===s.trimEnd().length-shift))return 0;
    record(i,0,shift,duplicate?'Removed a duplicate string label. Check the first fret.':
      'Aligned the indented string with the other strings. Check the timing.','warning');
    return shift;
  });
}

// Read a right-hand repeat bracket as a unit. The closing bar must be
// present across the whole group. Don't clip a second passage or a
// last-time variation with frets to the right of the first passage.
function bracketedDirections(strings,record){
  for(const m of strings[0].matchAll(/\|\s*[\\|]/g)){
    const end=m.index+1;
    if(end<=strings[0].indexOf('|')+1||!strings.every(s=>s[end-1]==='|'))continue;
    const tails=strings.map(s=>s.slice(end).trim());
    if(!(tails[0]==='\\'&&tails.at(-1)==='/'||tails[0]==='\\'&&tails.at(-1)==='|'||
        tails[0]==='|'&&tails.at(-1)==='/'))continue;
    const inner=tails.slice(1,-1);
    if(!inner.every(s=>s.startsWith('|')))continue;
    const label=inner.map(s=>s.slice(1).trim()).filter(Boolean).join(' ');
    if(label&&!/^(?:play |repeat )?(?:\d+ times?|x\d+|\d+x)$/i.test(label))continue;
    return strings.map((s,i)=>{
      record(i,end,s.length-end,'Kept the repeat bracket on the sheet. Play the written music once.','warning');
      return s.slice(0,end);
    });
  }
  return strings;
}

export function prepareRows(strings,record,marks){
  strings=bracketedDirections(strings,record);
  // Side-by-side systems may restart all the string labels in the
  // middle of the grid. Use the shared whitespace as a bar boundary.
  for(const m of strings[0].matchAll(/ {2,}[a-g](?=[|-])/gi)){
    const x=m.index,n=m[0].length;
    if(x<=strings[0].indexOf('|')||!strings.every(s=>/^[a-g]\|/i.test(s)&&
        s.slice(x,x+n).toLowerCase()===' '.repeat(n-1)+s[0].toLowerCase()&&s[x+n]===strings[0][x+n]))continue;
    strings=strings.map((s,i)=>{
      record(i,x,n,'Joined matching sets of string labels in written order. Check the passage boundary.','warning');
      return s.slice(0,x)+'|'.repeat(n)+s.slice(x+n);
    });
  }
  // A parenthetical stage direction can wrap down the right margin.
  // Require a shared last bar and an entire balanced, word-only sentence.
  const edge=strings[0].lastIndexOf('|');
  if(edge>strings[0].indexOf('|')&&strings.every(s=>s.lastIndexOf('|')===edge)){
    const tails=strings.map(s=>s.slice(edge+1).trim());
    const prose=tails.filter(s=>s&&!/^\d+x$/i.test(s));
    const comment=prose.join(' ').replace(/\b\d+(?:st|nd|rd|th)\b/ig,'ordinal');
    if(/^\([a-z][a-z ,.'!?-]*\)$/i.test(comment)&&prose.length>1){
      strings=strings.map((s,i)=>{
        if(tails[i])record(i,edge+1,s.length-edge-1,'Kept the wrapped comment after the shared barline. Check the directions.','warning');
        return s.slice(0,edge+1);
      });
    }
  }
  strings=edgeDirections(strings,record);
  // Some exports use a colon as a free-time barline. A repeat colon
  // next to a pipe is already handled by practiceLine.
  for(const {index:x} of strings[0].matchAll(/:/g)){
    if(x<=strings[0].indexOf('|')||!strings.every(s=>s[x]===':'&&s[x-1]!=='|'&&s[x+1]!=='|'))continue;
    strings.forEach((s,i)=>{
      record(i,x,1,'Used the shared colon as a barline. Check the free timing.','warning');
      strings[i]=s.slice(0,x)+'|'+s.slice(x+1);
    });
  }
  strings=strings.map((s,i)=>s.replace(/[–—‒]/g,(mark,x)=>{
    if(x<s.indexOf('|')||x>s.lastIndexOf('|'))return mark;
    record(i,x,1,'Read a typographic dash as one TAB column.');
    return '-';
  }));
  // Some authors use a capital I as a divider on every string. Require
  // the full stack so letters in prose cannot introduce extra measures.
  for(let x=strings[0].indexOf('|')+1;x<strings[0].length;x++){
    if(!strings.every(s=>s[x]==='I'||s[x]==='|'))continue;
    strings.forEach((s,i)=>{
      if(s[x]!=='I')return;
      record(i,x,1,'Read the aligned capital I as a barline.');
      strings[i]=s.slice(0,x)+'|'+s.slice(x+1);
    });
  }
  // A slide can occupy the printed divider. Keep both frets on their
  // respective sides when every other row confirms this boundary.
  for(let x=strings[0].indexOf('|')+1;x<strings[0].lastIndexOf('|');x++){
    const bars=strings.filter(s=>s[x]==='|').length;
    if(bars<strings.length/2||bars===strings.length||
        !strings.every(s=>s[x]==='|'||/^\d[\\/]\d$/.test(s.slice(x-1,x+2))))continue;
    strings.forEach((s,i)=>{
      if(s[x]==='|')return;
      record(i,x,1,'Kept the slide across the shared barline. Check both frets.','warning');
      strings[i]=s.slice(0,x)+'|'+s.slice(x+1);
    });
  }
  const last=strings[0].lastIndexOf('|');
  const sharedEnd=strings.every(s=>s.lastIndexOf('|')===last);
  const rows=strings.map((s,i)=>instructions(s,sharedEnd,(...args)=>record(i,...args)));
  rows.forEach((s,i)=>{
    const tail=s.match(/\s{2,}fades? (?:completely )?out\.?$/i);
    if(!tail||!rows.every((row,j)=>i===j||row.length===tail.index))return;
    record(i,tail.index,tail[0].length,'Kept the fade instruction after the last printed beat.');
    rows[i]=s.slice(0,tail.index);
  });
  // A dot can take the place of one pipe in a double bar. Require
  // paired dots inside the staff and intact double bars on other rows.
  for(let x=0;x<rows[0].length;x++){
    if(rows.filter(s=>s[x]==='.').length!==2||rows[0][x]!=='|'||rows.at(-1)[x]!=='|'||
        !rows.every(s=>s[x]==='.'||s[x]==='|')||
        ![-1,1].some(offset=>rows.every(s=>s[x+offset]==='|')))continue;
    rows.forEach((s,i)=>{
      if(s[x]!=='.')return;
      record(i,x,1,'Read the paired dots as part of the double bar. Play the passage once.');
      rows[i]=s.slice(0,x)+'|'+s.slice(x+1);
    });
  }
  if(!marks?.dead)for(const [i,s] of rows.entries()){
    for(const {index:x} of s.matchAll(/(?<=\|)x[2-9](?=\|.)/gi)){
      if(!rows.every((row,j)=>i===j||row.slice(x-1,x+3)==='|--|'))continue;
      record(i,x,2,'Read the repeat between passages. Play each passage once.');
      rows.forEach((row,j)=>{rows[j]=row.slice(0,x)+'  '+row.slice(x+2);});
    }
  }
  // Two labelled systems can share a line. Verify the gap and the
  // repeated string names on every row before removing the second label.
  for(const m of rows[0].matchAll(/\|( +(?:x\d+ *)?[a-g][#b]?)(?=\|)/gi)){
    const x=m.index+1,n=m[1].length;
    if(!rows.every(s=>{
      const label=s.match(/^\s*([a-g][#b]?)\s*\|/i)?.[1];
      const repeated=s.slice(x,x+n).match(/^ +(?:x\d+ *)?([a-g][#b]?)$/i)?.[1];
      return label&&label===repeated&&s[x-1]==='|'&&s[x+n]==='|';
    }))continue;
    rows.forEach((s,i)=>{
      record(i,x,n,'Read the repeated string name at the next passage.');
      rows[i]=s.slice(0,x)+' '.repeat(n)+s.slice(x+n);
    });
  }
  // Parentheses spanning the whole staff delimit an optional passage.
  // Keep its frets, including those on otherwise empty strings.
  for(const {0:pair,index:x} of rows[0].matchAll(/\([^()]+\)/g)){
    const y=x+pair.length-1;
    if(!pair.includes('|')||!rows.every(s=>s[x]==='('&&s[y]===')')||!rows.some(s=>/\d/.test(s.slice(x,y))))continue;
    rows.forEach((s,i)=>{
      record(i,x,pair.length,'Included the passage in parentheses across all strings.');
      rows[i]=s.slice(0,x)+'-'+s.slice(x+1,y)+'-'+s.slice(y+1);
    });
  }
  // A shared open right edge is common. Only close it when all strings
  // have the same width and the final segment contains actual music.
  const end=rows[0].lastIndexOf('|'),width=rows[0].length;
  if(end>=0&&end<width-1&&rows.every(s=>s.length===width&&s.lastIndexOf('|')===end&&
    /^[\d~hpb^()\\/=x-]+$/i.test(s.slice(end+1)))&&rows.some(s=>/\d/.test(s.slice(end+1)))&&
    rows.some(s=>s.slice(end+1).includes('--'))){
    rows.forEach((s,i)=>{
      record(i,width,0,'Closed the final measure at the shared end of the strings.');
      rows[i]=s+'|';
    });
  }
  // One final fret can occupy the margin normally used by a pipe.
  // Extend only blank tails on its neighbours, never move the attack.
  const right=Math.max(...rows.map(s=>s.length))-1;
  const past=rows.findIndex(s=>/\d\|?$/.test(s)&&s.length===right+1);
  if(past>=0&&rows.every((s,i)=>i===past||s.endsWith('---|')&&s.length===right+Number(!rows[past].endsWith('|')))&&
      rows.every(s=>s.indexOf('|')===rows[0].indexOf('|'))&&rows[past].includes('|')){
    const open=!rows[past].endsWith('|');
    if(open){
      record(past,right+1,0,'Closed the bar after the final fret at the edge of the strings. Check its timing.','warning');
      rows[past]+='|';
    }
    rows.forEach((s,i)=>{
      if(i===past)return;
      record(i,s.length-1,1,'Extended the silent margin to include the last printed fret. Check the timing.','warning');
      rows[i]=s.slice(0,-1)+'-|';
    });
  }
  restoreDivider(rows,record,true);
  return rows;
}
