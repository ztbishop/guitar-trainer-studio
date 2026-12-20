// SPDX-License-Identifier: AGPL-3.0-or-later
// Directions can be spread over several strings. Only consume text
// in a shared measure when every cell is accounted for. The source
// keeps its original width and the editor can select the exact marks.
export function readDirections(strings,marks,blank){
  const top=strings[0],end=top.length-2;
  // An equals sign can stand in for a barline in a tie. Check every
  // other divider and both complete fret numbers before removing the
  // repeated attack. A mismatched destination stays an error.
  if(marks.barTie)strings.forEach((s,i)=>{
    for(const m of s.matchAll(/(?<!\d)(\d{1,2})=\1(?!\d)/g)){
      const x=m.index+m[1].length;
      if(!strings.every((other,j)=>i===j||other[x]==='|'))continue;
      blank(i,x,m[1].length+1,'Held this fret across the shared barline. Check the duration.','warning');
      strings[i]=strings[i].slice(0,x)+'|'+strings[i].slice(x+1);
    }
  });
  if(strings.every(s=>s.length===top.length&&s.endsWith('-*|'))){
    strings.forEach((_,i)=>blank(i,end,1,'Kept the star at the end of all strings as a section mark.'));
  }
  // A slide-in drawn above the first chord can occupy otherwise
  // empty rows. Require the stacked strokes and a real attack below.
  strings.forEach((s,i)=>{
    const stroke=s.match(/^[a-g][b#]?\|-+(\*\/)-+\|/i);
    if(!stroke||!strings[i+1])return;
    const x=s.indexOf('*');
    if(strings[i+1].slice(x,x+2)!=='/-'||!strings.slice(i+2).some(row=>/^-+\d/.test(row.slice(x))))return;
    blank(i,x,2,'Kept the slide-in above the chord without an extra pitch. Check the attack.','warning');
    blank(i+1,x,1,'Kept the slide-in above the chord without an extra pitch. Check the attack.','warning');
  });
  for(const {index:x} of top.matchAll(/\|/g)){
    if(!strings.every(s=>s[x]==='|'))continue;
    const next=top.indexOf('|',x+1);
    if(next<=x+1||!strings.every(s=>s.indexOf('|',x+1)===next))continue;
    const cells=strings.map(s=>s.slice(x+1,next));
    // A count in a box of its own has no musical duration, even on
    // sheets that also define x as a dead note.
    const count=cells.findIndex(s=>/^-+(?:x[2-9](?:[- ]+then)?|[2-9]x[- ]+then)-+$/i.test(s));
    if(count!==-1&&x>top.indexOf('|')&&next<top.lastIndexOf('|')&&
        cells.every((s,i)=>i===count||/^-+$/.test(s))){
      blank(count,x+1,cells[count].length,'Read the boxed repeat count between passages. Play both once.','warning');
      strings.forEach((s,i)=>{strings[i]=s.slice(0,x+1)+' '.repeat(next-x-1)+s.slice(next);});
      continue;
    }
    if(!cells.every(s=>/^[a-z -]+$/i.test(s)))continue;
    const words=cells.map(s=>s.replace(/^-+|-+$/g,'').trim());
    const phrase=words.filter(Boolean).join(' ').toLowerCase();
    const hold=/^hold (?:last |previous )?chord$/.test(phrase);
    if(!hold&&!/^(?:and then )?play from (?:the )?beginning of (?:intro|outro|verse|chorus)(?: part)? and repeat section$/.test(phrase))continue;
    words.forEach((word,i)=>{
      if(word)blank(i,x+1+cells[i].indexOf(word),word.length,hold?
        'Held the previous chord without a new attack. Check the duration.':
        'Left the repeat direction on the sheet. Practice each passage once.','warning');
    });
  }
  // The paired dots can straddle the centre pair or sit on the next
  // strings out. Never read an isolated o as a repeat or an open string.
  for(let x=1;x<top.length-1;x++){
    const column=strings.map(s=>s[x]).join('');
    if(/^(?:[-^]+|[-!]+)$/.test(column)&&column.replaceAll('-','').length>=3&&
        strings.every(s=>s[x]==='-'||/[-|]/.test(s[x-1])&&/\d/.test(s[x+1]))){
      strings.forEach((s,i)=>{
        if(s[x]!=='-')blank(i,x,1,'Kept the frets after the stacked chord strokes. Check the strum direction.','warning');
      });
      continue;
    }
    if(/^\^{3,}$/.test(column)||marks.tiedRhythm&&/^-*!{3,}-*$/.test(column)){
      if(strings.every(s=>s[x]==='-'||/\d/.test(s[x+1])))strings.forEach((s,i)=>{
        if(s[x]!=='-')blank(i,x,1,'Read the stacked marks as a chord strum. Check the attack.','warning');
      });
    }
    if(column.includes('.')&&/^-*\.-*$/.test(column)){
      const i=column.indexOf('.');
      if(/\d-+$/.test(strings[i].slice(0,x))&&
          strings.every(s=>/^-+\|+$/.test(s.slice(x+1))))
        blank(i,x,1,'Treated the final dot after the notes as punctuation. Check the ending.','warning');
    }
    if(/^-+TAB-+$/.test(column)&&strings.every(s=>/^\|{1,2}-+$/.test(s.slice(s.indexOf('|'),x)))){
      for(let i=column.indexOf('T');i<=column.indexOf('B');i++)blank(i,x,1,'Read the vertical TAB label before the first note.');
    }
    const dots=strings.flatMap((s,i)=>/^[.o]$/i.test(s[x])?[i]:[]);
    if(dots.length!==2||!dots[0]||dots[0]+dots[1]!==strings.length-1||
        strings[dots[0]][x]!==strings[dots[1]][x])continue;
    const double=strings.every(s=>s.slice(x+1,x+3)==='||')||x>=2&&strings.every(s=>s.slice(x-2,x)==='||');
    const single=strings.every(s=>s[x-1]==='|')||strings.every(s=>s[x+1]==='|');
    if(!double&&!(single&&(marks.repeatKey||top.includes('||')&&/o/i.test(column))))continue;
    if(!strings.every((s,i)=>dots.includes(i)||s[x]==='-'||marks.repeatKey&&s[x]==='='))continue;
    for(const i of dots)blank(i,x,1,'Read the paired dots beside a bar as a repeat. Play the passage once.');
  }
}

// Printed triplet brackets and palm-mute guides can be mistaken for
// extra strings. Require a corresponding rhythm row or complete staff.
export function rhythmGuide(lines,i,count){
  const s=lines[i];
  if(/^\s{2,}(?:\|-+[36]-+\|\s*)+$/.test(s)&&
      /^\s*(?:\d+\s+)?[WHQEST]\.?(?: +[WHQEST]\.?){2,}\s*$/.test(lines[i+1])&&
      i+count+1<lines.length&&lines.slice(i+2,i+2+count).every(row=>/^\|.*\|$/.test(row)))return true;
  if(/^\d+ +\|[| .*-]*\|-+3-+\|[| .*-]*$/.test(s)&&i+count<lines.length&&
      lines.slice(i+1,i+1+count).every(row=>/^[a-g][#b]?\|.*\|/i.test(row))&&
      lines.some(row=>/^\s*\|-+3-+\|\s*[-:=]\s*triplet\b/i.test(row)))return true;
  // A bracketed 3 alone could be a fret. Require the legend entry or
  // a numbered beat guide followed by a complete labelled system.
  if(/^\s*\|-+3-+\|\s*[-:=]\s*triplet\b[^|]*$/i.test(s))return true;
  if(/^\s{2,}(?:\|-+3-+\|\s*)+(?:c[ivx]+_+)?$/i.test(s)&&
      /^\s*\d+\s+\|[ .,|]+$/.test(lines[i+1])&&i+count+1<lines.length&&
      lines.slice(i+2,i+2+count).every(row=>/^\s*[a-g][#b]?\|.*\|/i.test(row)))return true;
  if(/^\s*\|-+ PM -+\|\s*$/i.test(s)&&i+count<lines.length&&
      lines.slice(i+1,i+1+count).every(row=>/^[a-g][|-].*\|/i.test(row)&&row.lastIndexOf('|')===s.lastIndexOf('|')))return true;
  if(/^\s*(?:\|-*3-*\|?[ \t]*)+\|\s*$/.test(s)){
    if(/^\s*\+?[whqest](?:\.* +\+?[whqest]){2,}/i.test(lines[i+1]))return true;
    // A bracket above a blank spacer and a fully labelled staff.
    if(/^\s{2,}\|/.test(s)&&lines[i+1]!==undefined&&!lines[i+1].trim()&&i+count+1<lines.length&&
        lines.slice(i+2,i+2+count).every(row=>/^[a-g][#b]?\|/i.test(row)))return true;
  }
  if(/^\|(?:-+\|)+$/.test(s)&&/^\s*w\/Rhy Fig \d+ x\d+\s*$/i.test(lines[i-1])&&
      lines[i+1]!==undefined&&!lines[i+1].trim())return true;
  return /^\s*\|\s+PM[-| PM]+$/i.test(s)&&i+count<lines.length&&
    lines.slice(i+1,i+1+count).every(row=>/^[a-g][#b]?\|.*\|/i.test(row));
}

// Fingering guides can contain small horizontal lines between digits.
// Require a key, a completed staff and a played fret at every digit.
export function fingeringGuide(s,strings){
  if(!/^ {2,}[1-4](?:-+[1-4]| +[1-4]){2,} *$/.test(s)||!s.includes('-'))return false;
  const fingers=[...s.matchAll(/\d/g)];
  return [0,1].some(offset=>fingers.every(m=>strings.some(row=>/\d/.test(row[m.index+offset]))));
}

// A tuning diagram can look like six measures of notes. Accept only a
// prose-only instruction with matching tuning labels. Leave numbers,
// frets, mixed labels and unknown instructions for review.
export function tuningDiagram(rows){
  if(rows.length!==6||!rows.every(s=>/^[a-g][#b]?\|-+[a-z .-]*-+\|$/i.test(s)&&s.length===rows[0].length))return;
  const words=rows.map(s=>s.split('|')[1]).join(' ').replace(/[- ]+/g,' ').trim();
  if(!/^tune all strings down (?:one |a )?half step\.? then tune low e down to match the d string\.?$/i.test(words))return;
  return rows.map(s=>s.split('|')[0]).reverse().join(' ');
}
