// SPDX-License-Identifier: AGPL-3.0-or-later
// Work on a copy. Every retained character stays in its printed column so
// the PDF and the editor can still point at the original mark.
function endingInstruction(s){
  if(/^(?:;|D\.C\.|(?:x\s*\d+|\d+\s*x),?|\((?:x\s*\d+|\d+\s*x|repeat(?: and fade| as needed)?|\d+(?:\s*-\s*\d+)*\s+reps?)\))$/i.test(s))return true;
  if(/^(?:play|repeat)(?:\s+(?:once|twice|thrice|\d+\s*(?:x|times?)|x\s*\d+|throughout|as (?:needed|necessary)|until fade))?[.!]?$/i.test(s))return true;
  return /^\[repeat\]$/i.test(s);
}

function trailingComment(tail){
  // Only after a shared closing bar. A leading repeat count can introduce
  // a comment, but leave any other numbers or TAB-like marks for review.
  if(!/^\s/.test(tail))return false;
  const words=tail.trim().replace(/^(?:x\d+|\d+x)\s+/i,'');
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
  s=s.replace(/(?<=\d)\(hold(?: for \d+(?:-*\|)? beats?)?\)/gi,(token,x)=>{
    record(x,token.length,'Kept the held note once. Check its duration.');
    if(token.includes('|')&&x+token.length===s.length)return '-'.repeat(token.indexOf('|'))+'|';
    return token.replace(/[^|]/g,'-');
  });
  return s.replace(/(?<=[-|]) *(?:repeat as (?:necessary|needed)|on (?:the )?(?:first|second|third|fourth) time through|play (?:twice|\d+\s*(?:x|times?))) *(?=[-|])/gi,
    (token,x)=>{
      record(x,token.length,'Kept the performance instruction on the sheet without adding notes.');
      return (s[x-1]==='|'&&s[x+token.length]==='|'?' ':'-').repeat(token.length);
    });
}

// Repair just one missing internal barline. Every other divider must
// agree, including the opening and closing edges. Never replace a note.
function restoreDivider(rows,record){
  const positions=rows.map(s=>Array.from(s.matchAll(/\|/g),m=>m.index));
  const longest=positions.reduce((a,b)=>a.length>=b.length?a:b);
  const incomplete=positions.findIndex(p=>p.length!==longest.length);
  if(incomplete<0||longest.length<3||positions[incomplete].length!==longest.length-1)return;
  if(!positions.every((p,i)=>i===incomplete||p.join()===longest.join()))return;
  const existing=positions[incomplete];
  const missing=longest.filter(x=>!existing.includes(x));
  if(missing.length!==1)return;
  const [x]=missing,s=rows[incomplete];
  if(x===longest[0]||x===longest.at(-1)||!['-',' '].includes(s[x])||s[x-1]==='|'||s[x+1]==='|')return;
  record(incomplete,x,1,'Restored a missing barline aligned on all the other strings.');
  rows[incomplete]=s.slice(0,x)+'|'+s.slice(x+1);
}

export function prepareRows(strings,record){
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
  // A shared open right edge is common. Only close it when all strings
  // have the same width and the final segment contains actual music.
  const end=rows[0].lastIndexOf('|'),width=rows[0].length;
  if(end>=0&&end<width-1&&rows.every(s=>s.length===width&&s.lastIndexOf('|')===end&&
    /^[\d-]+$/.test(s.slice(end+1)))&&rows.some(s=>/\d/.test(s.slice(end+1)))&&
    rows.some(s=>s.slice(end+1).includes('--'))){
    rows.forEach((s,i)=>{
      record(i,width,0,'Closed the final measure at the shared end of the strings.');
      rows[i]=s+'|';
    });
  }
  restoreDivider(rows,record);
  return rows;
}
