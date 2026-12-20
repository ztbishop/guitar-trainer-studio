// SPDX-License-Identifier: AGPL-3.0-or-later
// Work on a copy. Every retained character stays in its printed column so
// the PDF and the editor can still point at the original mark.
// Work from complete sets of named strings. A damaged label on its own
// is never evidence that a string can be discarded or invented.
export function identifyGroups(lines,standard,record){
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
    const labels=rows.map(s=>s.match(/^([A-H][#b]?|\d)(?=[-: |\d])/i)?.[1].toUpperCase());
    const wrong=labels.flatMap((v,i)=>v===expected[i]?[]:[i]);
    if(wrong.length>1||labels.includes(undefined)||rows.some(s=>!s.includes('|')))continue;
    const first=rows[0].indexOf('|'),last=rows[0].lastIndexOf('|');
    const change=(i,x,n,replacement,reason)=>{
      const s=rows[i];
      rows[i]=s.slice(0,x)+replacement+s.slice(x+n);
      record(start,i,x,n,reason,/\d/.test(s.slice(x,x+n))?'warning':false);
    };
    if(wrong.length){
      const i=wrong[0],label=labels[i];
      if(first!==1||!rows.every(s=>s[1]==='|'&&s.trimEnd().replace(/\|\|$/,'|').length===rows[0].trimEnd().replace(/\|\|$/,'|').length))continue;
      if(label==='H'&&expected[i]==='B'){
        change(i,0,1,'B','Read H as B natural in the string names.');
      }else if((/^\d$/.test(label)||label===labels[i-1]&&!/\d/.test(rows[i].slice(1)))&&count===6){
        change(i,0,1,expected[i],'Used the string position and the other five labels to read this as '+expected[i]+'. Check the tuning.');
      }else continue;
    }
    // Interpret mixed separators only with matching labels and edges.
    if(rows.every(s=>/^.[-: ]\S/.test(s)&&s.lastIndexOf('|')===last)&&last>2&&
        rows.some(s=>/\d/.test(s))){
      for(let i=0;i<count;i++)change(i,1,1,'|','Restored the opening barline after the string name.');
    }else if(rows.filter(s=>s[1]==='|').length===count-1&&rows.every(s=>s.lastIndexOf('|')===last)){
      const i=rows.findIndex(s=>s[1]!=='|');
      const m=rows[i].match(/^[a-g](\d{1,2})-(?=-)/i);
      if(m)change(i,1,m[1].length+1,'|'+m[1],'Restored the opening bar before the first fret. Check its timing.');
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
export function chordTable(lines,start,count){
  const top=lines[start];
  if(!top.includes(':')||start+count>lines.length)return false;
  const cells=top.trim().split(/\s+/);
  if(cells.length<2||!cells.every(s=>/^[A-G][#b]?\w*:[a-g][#b]?-+\(?(\d{1,2}|x)\)?-+\|?$/i.test(s)))return false;
  return lines.slice(start+1,start+count).every(line=>{
    const row=line.trim().split(/\s+/);
    return row.length===cells.length&&row.every(s=>/^[a-g][#b]?-+\(?(\d{1,2}|x)\)?-+\|?$/i.test(s));
  });
}

function endingInstruction(s){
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
  const words=tail.trim().replace(/^(?:x\d+|\d+x)\s+/i,'');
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

export function prepareRows(strings,record){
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
  const last=strings[0].lastIndexOf('|');
  const sharedEnd=strings.every(s=>s.lastIndexOf('|')===last);
  const rows=strings.map((s,i)=>instructions(s,sharedEnd,(...args)=>record(i,...args)));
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
  restoreDivider(rows,record,true);
  return rows;
}
