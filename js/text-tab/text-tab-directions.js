// SPDX-License-Identifier: AGPL-3.0-or-later
// Directions can be spread over several strings. Only consume text
// in a shared measure when every cell is accounted for. The source
// keeps its original width and the editor can select the exact marks.
export function readDirections(strings,marks,blank){
  const top=strings[0],end=top.length-2;
  // Only accept a trailing count or a complete wrapped direction in
  // otherwise empty columns. Leave numbers in the music untouched.
  if(strings.every(s=>s.length===top.length&&s.endsWith('|'))){
    strings.forEach((s,i)=>{
      const label=s.match(/(?:\*{3}play sequence [1-9] once|\*ring out\*)(?=-*\|$)/i);
      if(label&&/\d/.test(s.slice(0,label.index))&&strings.every((row,j)=>i===j||
          /^-+$/.test(row.slice(label.index,label.index+label[0].length))))
        blank(i,label.index,label[0].length,/sequence/i.test(label[0])?
          'Left the sequence jump on the sheet. Check the order and add the referenced measures for playback.':
          'Let the preceding notes ring. Check the duration.','warning');
      const count=s.match(/ +[xX] +([2-9])-+\|$/);
      if(count&&/\d-+$/.test(s.slice(0,count.index))&&
          strings.every((row,j)=>j===i||/^-+\|$/.test(row.slice(count.index))))
        blank(i,count.index,count[0].length-1,'Kept the ×'+count[1]+' direction on the sheet. Practice this passage once.','warning');
      const start=s.match(/\(sometimes (?:he|she|they)-+\|$/i);
      if(!start||i+2>=strings.length)return;
      const parts=strings.slice(i,i+3).map(row=>row.slice(start.index,-1));
      if(!/^-*slides? (up|down)-*$/i.test(parts[1])||!/^-*here\)-*$/i.test(parts[2])||
          !strings.every((row,j)=>j>=i&&j<=i+2||/^-+\|$/.test(row.slice(start.index))))return;
      parts.forEach((part,j)=>blank(i+j,start.index,part.length,'Kept the optional slide instruction on the sheet. Check the ending.','warning'));
    });
  }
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
    // A vertical wavy line precedes a chord. Never unwrap an actual
    // parenthesized fret, even if several strings share the same mark.
    const wave=/^-*[()]{4,}-*$/.test(column)&&column.split('(').length>=3&&column.split(')').length>=3&&
      strings.every(s=>s[x]==='-'||/[-|]/.test(s[x-1])&&/^\d{1,2}[-|]/.test(s.slice(x+1)));
    const arrow=marks.arpUp&&/^-*\^{3,}-*$/.test(column)&&strings.every(s=>s[x]==='-'||s[x-1]==='-'&&s[x+1]==='-')&&
      strings.filter(s=>s[x]==='^'&&/\d/.test(s[x+2])).length>=3;
    if(wave||arrow){
      strings.forEach((s,i)=>{
        if(s[x]!=='-')blank(i,x,1,'Kept the rolled chord as one target. Check the strum direction and timing.','warning');
      });
      continue;
    }
    if(marks.strumDots&&strings.every(s=>s.slice(x,x+2)==='..'&&/\d-+$/.test(s.slice(0,x))&&s[x+2]==='-'))
      strings.forEach((_,i)=>blank(i,x,2,'Kept one chord for the free strum. Check the rhythm.','warning'));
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

// This style spells fractions vertically between four R marks. A
// horizontal 18 outside those exact columns must still be a fret.
export function restColumns(rows,dotted){
  if(rows.length!==6||rows.map(s=>s[0]).join('').toUpperCase()!=='EBGDAE')return;
  const end=rows[0].lastIndexOf('|');
  const grid=rows.map(s=>s.slice(0,end+1).split(''));
  const tails=rows.map(s=>s.slice(end+1));
  const fade=tails.join(' ')==='R EF PA ED AE T';
  if(!fade&&tails.some(s=>s.trim()))return;
  let changed=fade;
  const column=x=>grid.map(row=>row[x]).join('');
  for(let x=2;x<end;x++){
    const c=column(x);
    if(c==='RR1/RR'&&column(x+1)==='RR/4RR'){
      for(const row of grid)row[x]=row[x+1]='-';
      changed=true;
    }else if(['RR18RR','RRRRRR','R----R','RR---R'].includes(c)){
      for(const row of grid)row[x]='-';
      changed=true;
    }
  }
  if(column(2)==='-o--o-'&&column(end-1)==='-o--o-'){
    for(const j of [1,4])grid[j][2]=grid[j][end-1]='-';
    changed=true;
  }
  const after=grid.map(row=>{
    const s=row.join('');
    if(!dotted)return s;
    return s.replace(/(?<=\d)\.(?=[-|])/g,()=>{changed=true;return '-';});
  });
  const last=rows[0].lastIndexOf('|',end-1);
  const words=after.map(s=>s.slice(last+1,end).replace(/^-+|-+$/g,'')).filter(Boolean).join(' ');
  if(/^the next (?:two|three|four) bars [a-z ]{0,60}switch guitars[a-z '’]{0,60}\.$/i.test(words))
    return after.map(s=>s.slice(0,last+1));
  if(changed)return after;
}

// Printed triplet brackets and palm-mute guides can be mistaken for
// extra strings. Require a corresponding rhythm row or complete staff.
export function rhythmGuide(lines,i,count){
  const s=lines[i];
  if(/^\s{2,}(?:\|-?3-?\|\s*)+$/.test(s)&&/^\d+ +[WHQEST][WHQEST. ]+$/.test(lines[i+1])&&
      i+count+1<lines.length&&lines.slice(i+2,i+2+count).every(row=>/^[a-g]\|.*\|$/i.test(row))&&
      lines.some(row=>/^\s*\|-+3-+\| +[-:=] +triplet\s*$/i.test(row)))return true;
  if(/^\s{2,}(?:\\-+[36]-+\/\s*)+$/.test(s)&&i>count&&/^\d+ +\|[ |.]+$/.test(lines[i-count-1])&&
      lines.slice(i-count,i).every(row=>/^[a-g]\|.*\|$/i.test(row)&&row.length>=s.trimEnd().length))return true;
  if(/^\s{2,}(?:\|-+[36]-+\|\s*)+$/.test(s)&&
      /^\s*(?:\d+\s+)?[WHQEST]\.?(?: +[WHQEST]\.?){2,}\s*$/.test(lines[i+1])&&
      i+count+1<lines.length&&lines.slice(i+2,i+2+count).every(row=>/^\|.*\|$/.test(row)))return true;
  if(/^\d+ +\|[| .*-]*\|-+3-+\|[| .*-]*$/.test(s)&&i+count<lines.length&&
      lines.slice(i+1,i+1+count).every(row=>/^[a-g][#b]?\|.*\|/i.test(row))&&
      lines.some(row=>/^\s*\|-+3-+\|\s*[-:=]\s*triplet\b/i.test(row)))return true;
  // A bracketed 3 alone could be a fret. Require the legend entry or
  // a numbered beat guide followed by a complete labelled system.
  if(/^\s*\|-+3-+\|\s*(?:[-:=]\s*triplet\b[^|]*|triplet\s*)$/i.test(s))return true;
  if(/^\s{2,}(?:\|-+3-+\|\s*)+(?:c[ivx]+_+|(?:pima )?F\.|C\d+_+ +(?:\|-+3-+\|\s*)+)?$/i.test(s)){
    const guide=i+(/^\s*(?:C\d+ +\.+\s*)+$/i.test(lines[i+1])?2:1);
    if(/^\s*\d+\s*\|[ .,|]+$/.test(lines[guide]?.replace(/\barp\b/gi,' '))&&guide+count<lines.length&&
        lines.slice(guide+1,guide+count+1).every(row=>/^\s*[a-g][#b]?\|.*\|/i.test(row)))return true;
  }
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
