// SPDX-License-Identifier: AGPL-3.0-or-later
// A proposal edits a private copy of the complete source. It cannot supply
// notes, disable coverage checks, or mark an arbitrary problem as ignored.
import {importTextTab,tuningChoices,sectionHeading} from './text-tab-import.js';
import {applyCorrection} from './text-tab-review.js';
import {spacingChoice,spacedOctaves,spacedChords,alternateEnding} from './text-tab-spacing.js';
import {restColumns} from './text-tab-directions.js';

const labelled=s=>/^\s*[a-g][#b]?\s*\|.*\|/i.test(s);
const bars=s=>[...s.matchAll(/\|/g)].map(m=>m.index).join(',');
const directions='Play the written music once. Write out repeats for performance order.';
// In rhythm exports a parenthesized continuation can cross a system
// break. Verify every prior fret on its own string before offering a
// hold. Artificial harmonics require a separate musical decision.
function continuationDraft(lines){
  if(!lines.some(s=>/\+ +- +note tied to previous\b/i.test(s))||
      !lines.some(s=>/^\[n\] +- +artificial harmonic\s*$/i.test(s))||
      !lines.some(s=>/^\s*S +- +shift slide\s*$/.test(s))||
      !lines.some(s=>/^\s*= +- .*connecting device for hammers\/pulls\/slides/i.test(s))||
      !lines.some(s=>/^\|.*\(\[\d+\]\)/.test(s)))return;
  const previous=[],changed=[];
  for(let i=0;i<lines.length;i++){
    if(!/^\|.*-.*\|$/.test(lines[i]))continue;
    const block=lines.slice(i,i+6);
    if(block.length!==6||block.some(s=>!/^\|.*-.*\|$/.test(s)||bars(s)!==bars(block[0])))return;
    for(const [j,s] of block.entries()){
      let conflict=false;
      const row=s.replace(/\(\[?\d+\]?\)|\[?\d+\]?/g,token=>{
        const fret=token.match(/\d+/)[0];
        if(!token.startsWith('(')){
          previous[j]=fret;
          return token;
        }
        if(fret!==previous[j]||!/^\((?:\d{1,2}|\[\d{1,2}\])\)$/.test(token)||+fret>24||String(+fret)!==fret)
          conflict=true;
        return '-'.repeat(token.length);
      }).replace(/(?<=\d)S=\|=+(?=\d)/g,token=>token.replace(/[S=]/g,'-'));
      if(conflict)return;
      if(row!==s)changed.push([i+j,row]);
    }
    i+=5;
  }
  return changed;
}

function tupletKey(row){
  if(/^\s*\|-9-\| +- +nonuplet - 9 notes played in the time of 8 notes\s*$/i.test(row))return '9';
  const key=row.match(/^\s*\|-([56])-\| +- +(?:(?:quintuplet|pentuplet|sextuplet|hextuplet) - +)?\1 notes (?:played )?in the time of 4 notes\s*$/i);
  return key?.[1];
}

// A performance instruction sometimes fills a column between two
// systems or a trailing box. Require all six boundaries and a complete
// known instruction. Never treat arbitrary words or numbers as silence.
function directionBox(block){
  const top=block[0];
  for(const m of top.matchAll(/\|([ A-Za-z.-]{4,})(?=\|)/g)){
    const x=m.index+1,end=x+m[1].length;
    if(!block.every(row=>row[x-1]==='|'&&row[end]==='|'))continue;
    const words=block.map(row=>row.slice(x,end)).join(' ').replace(/[- ()]+/g,' ').trim();
    const jump=/^(?:dal segno al coda|D\.C\. al \+|D\.C\. al Fine return to the start and play through to the end|D\.S\. al Coda return to the sign measure \d+ and continue until the Coda symbol end of measure \d+)$/i.test(words);
    if(!jump&&!/^(?:repeat last (?:two|three|four) bars|repeat from measure \d+ to \d+ then jump to measure \d+|D\.C\. (?:Da Capo|(?:sin )?al Fine) return to (?:the )?start and end at Fine(?: measure \d+)?)$/i.test(words))continue;
    if(jump&&block.every(row=>row.slice(end+1).includes('|')&&row.slice(0,x-1).includes('|')))
      return {words,rows:block.map(row=>row.slice(0,x)+' '.repeat(end-x)+row.slice(end))};
    if(!jump&&block.every(row=>/^\|+\s*$/.test(row.slice(end))&&row.slice(0,x-1).includes('|')))
      return {words,rows:block.map(row=>row.slice(0,x))};
  }
}

// Some legends illustrate a trill or an alternate fingering with a second
// copy of an earlier measure. Require both the caption and the numbered
// music above it. Keep every example line visible for approval and on PDF.
function workedExample(lines,i,count,legend){
  if(legend<0||i<=legend||count!==6)return;
  const number=lines[i-1].match(/^\s*(\d+) +\|[| .,]+$/)?.[1];
  if(!number)return;
  const caption=lines.slice(Math.max(legend,i-5),i-1).reverse().find(s=>/measures? +\d/i.test(s));
  if(!caption)return;
  const ornament=caption.match(/(?:^measures? +(\d+)(?:,\d+)? +- +(?:the )?(?:trill|mordent)|eg measure +(\d+)) +- *$/i);
  const variation=caption.match(/^measures? +(\d+)(?:-\d+)?(?: +- .*the open [a-g]\b.*|: .*note .*is often played .*)- *$/i);
  if(!ornament&&!variation)return;
  const target=+(variation?.[1]||ornament[1]||ornament[2]);
  if(target!==+number&&(!variation||target!==+number+1))return;
  const rows=lines.slice(i,i+count);
  if(rows.length!==count||!rows.every((s,k)=>/^\s*(?:[a-g][#b]?)?\|[-\d=hpg*|]+(?: +etc)?\s*$/i.test(s)||
      k===0&&ornament&&/^E-+\|$/i.test(s))||
      labelled(lines[i+count]))return;
  const width=target-Number(number)+1;
  if(rows.some(row=>(row.match(/\|/g)||[]).length>width+1||
      variation&&!row.split('|')[width]))return;
  for(let j=0;j+count<legend;j++){
    const at=lines[j].match(/^(\d+) +\|[ .,|]+$/);
    if(!at||+at[1]>+number)continue;
    const staff=lines.slice(j+1,j+1+count);
    const bar=target- +at[1]+1;
    if(staff.every(row=>labelled(row)&&bars(row)===bars(staff[0])&&row.split('|')[bar])&&
        staff.some(row=>/\d/.test(row.split('|')[bar])))return target;
  }
}

// Some exports draw their symbol key and credits on six strings.
// Recognize the entire diagram and its caption together. Never treat
// everything after a heading as disposable prose.
function explanation(lines,i){
  if(!/^Tablature Explanation:\s*$/i.test(lines[i]))return;
  const start=lines[i+1]?.startsWith('~~')?i+2:i+1;
  if(!/^\s*cx-+\/\s*$/i.test(lines[start]))return;
  const first=start+(lines[start+1]?.trim()?1:2),rows=lines.slice(first,first+6);
  if(rows.length!==6||!/^ *slur +pull +arpeg+iate +hammer +harmonic +bar(?:re)? on\s*$/i.test(lines[first+6]))return;
  const touch=rows[2].match(/<(7|12)>/)?.[1];
  if(!touch)return;
  if(!rows.every((row,j)=>{
    if(row.trimStart()[0]?.toUpperCase()!=='EBGDAE'[j]||/\d[- ]+\d/.test(row))return false;
    const cells=row.trim().replace(/^[EBGDA]-?\|/i,'').replace(/[- ]/g,'').split('|').filter(Boolean);
    // Slur, pull-off, rolled chord, hammer-on and harmonic must
    // appear in caption order, with no additional example notes.
    if(j===2)return /^\*repeat\*\|\d{1,2}\/\d{1,2}\|\d{1,2}p\d{1,2}\|\(\d{1,2}\|\d{1,2}h\d{1,2}\|<(?:7|12)>$/.test(cells.join('|'));
    if(j===3&&cells.shift()!=='**')return false;
    return cells.length===1&&cells[0][0]==='()()()'[j]&&/^\d{1,2}$/.test(cells[0].slice(1));
  }))return;
  return {start,first,touch};
}

export function planRepairs(request,result){
  const {text,instrument,range,ignored}=request;
  if(range||ignored?.length||!result.problems.length)return [];
  const lines=text.split('\n'),count=tuningChoices(instrument)[0].open.length;
  if(lines.length!==result.lines.length)return [];
  // Do not combine arrangements or resolve competing setups by majority.
  if(result.problems.some(p=>/Multiple arrangements|Simultaneous guitar parts|conflicting capo|tuning headers conflict/i.test(p.reason))||
      lines.some(s=>/^\s*(?:2nd (?:version|arrangement)|(?:version|arrangement) 2|\|?\s*gtr II\b)/i.test(s)))return [];
  const flagged=new Set(),locked=new Set(),groups=new Map();
  for(const p of result.problems)for(let i=p.start;i<p.end;i++)flagged.add(i);
  const indices=(i,n)=>Array.from({length:n},(_,j)=>i+j);
  function propose(title,hint,rows,options,recommend=true,scope=''){
    if(rows.some(i=>locked.has(i)))return;
    const key=title+'\n'+scope;
    if(!groups.has(key))groups.set(key,{title,hint,recommend,options:options.map(([label])=>({label,changes:[]}))});
    const group=groups.get(key);
    rows.forEach((line,j)=>{
      const before=lines[line];
      if(options.every(([,after])=>before===after[j]))return;
      locked.add(line);
      options.forEach(([,after],k)=>group.options[k].changes.push({line,before,after:after[j]}));
    });
    return group;
  }
  function suggest(title,hint,start,after){
    return propose(title,hint,indices(start,after.length),[['Use suggestion',after]]);
  }
  const heldRows=count===6&&continuationDraft(lines);
  if(heldRows?.length)propose('Confirm ties and artificial harmonic practice',
    'Check the matching fret on each string. Play both ends of shift slides and hold bracketed continuations. Practice uses only the base fret of each artificial harmonic. The overtone is unspecified.',
    heldRows.map(([i])=>i),[['Use base frets and hold continuations',heldRows.map(([,row])=>row)]],false);
  for(const p of result.problems)if(p.study)
    suggest('Keep the illustrated alternatives on the sheet','Check the numbered examples after the ending. Practice uses the earlier music. The PDF keeps every example.',
      p.start,lines.slice(p.start,p.end).map(row=>'Example only   '+row));
  let scope=0;
  const scopes=lines.map((s,i)=>{
    if(sectionHeading.test(s)||/^\s*(?:guitar|gtr|part|verse|chorus|bridge|solo|intro|outro|tuning|capo|legend)\b/i.test(s))scope=i;
    return scope;
  });
  const harmony=result.problems.some(p=>/^Check the harmonic/.test(p.reason));
  const keyed=new Set();
  const unclear=result.problems.some(p=>/tuning header is unclear/.test(p.reason));
  const standard=tuningChoices(instrument)[0].notes;
  const highFirst=standard.split(' ').reverse().join('');
  const automaticTuning=count===6&&(!request.tuning||request.tuning==='auto');
  const dropD=lines.some(row=>/^\**Drop[- ]D tuning\**\s*$/i.test(row));
  const dropDG=automaticTuning&&lines.some(row=>/^Drop DG Tuning: D G D G B E\s*$/i.test(row));
  const restKey=lines.some(s=>/^\[R WILL APPEAR ON\]\s*$/i.test(s))&&
    lines.some(s=>/^Both e strings .*16th note rest/i.test(s))&&lines.some(s=>/^All strings .*note rest/i.test(s));
  const dotted=lines.some(s=>/when there['’]s a \. add a \d+(?:nd|th) note/i.test(s));
  const standardGuitar=automaticTuning&&lines.some(s=>/^Tuning:\s*Standard \(EADGBE\)\s*$/i.test(s));
  const parenthesized=lines.filter(s=>/^\|.*\d-+\(\d+\)/.test(s)).length>=2&&
    !lines.some(s=>/ghost note|tapped harmonic|hold note/i.test(s));
  if(automaticTuning&&lines.some(s=>/^Tuning: C G C F A D(?:·|$)/i.test(s))&&
      lines.some(s=>/^Tuning: Drop C\s*$/i.test(s))){
    const names=lines.filter(labelled).map(s=>s.trim()[0]).join('').toUpperCase();
    if(/^(?:[DE]AFCGC)+$/.test(names)&&names.includes('DAFCGC')&&names.includes('EAFCGC')){
      const rows=lines.flatMap((s,i)=>/^E\|/i.test(s)&&labelled(s)?[i]:[]);
      const g=propose('Confirm high D throughout','Both tuning instructions say Drop C. Confirm the high string also stays at D in the groups labelled E.',
        rows,[['Use D on the high string',rows.map(i=>'D'+lines[i].slice(1))]],false);
      if(g)g.tuning='C G C F A D';
    }
  }
  const tieKey=lines.some(s=>/^\s*L\s*[-:=]\s*tied note\b/.test(s));
  const plain=row=>/^\s*[-\d][-\d|=hpg*\/\\~L<>]+(?:\||\|\|--)\s*$/.test((row||'').replace(/(?<=\d)S-(?=\d)/g,'--'))&&
    (tieKey||!row.includes('L'));
  const tuplets=new Set(lines.map(tupletKey).filter(Boolean));
  const tenuto=lines.some(row=>labelled(row)&&/-tenuto\.-/i.test(row));
  const legato=lines.some(row=>/^\s*\^ += +pull-off or hammer-on\s*$/i.test(row));
  const gracePairs=lines.filter(row=>labelled(row)&&/\d+g\d+g-/.test(row)).length>=2&&
    !lines.some(row=>/^\s*g\s*[-:= ]/i.test(row)&&!labelled(row));
  const variations=lines.some(row=>/^Left hand fingering variations -\s*$/i.test(row));
  const legend=lines.findIndex(s=>/^Notes (?:and|&) Legend\s*$/i.test(s)||variations&&/^Notes\s*$/i.test(s));
  let starRows=false;
  const held=lines.some(row=>/^\s*={2,}\s*[-:]\s*note held\b/i.test(row));
  const rhythmRow=row=>/^\s*\|[ .|,]*\|\s*$/.test(row);
  const diagram=count===6&&explanation(lines,lines.findIndex(s=>/^Tablature Explanation:\s*$/i.test(s)));
  if(diagram){
    const {start,first,touch}=diagram;
    suggest('Identify the illustrated symbol key','Check the labelled examples below the music. The draft keeps them in the PDF.',
      start,lines.slice(start,first+6).map(row=>row.trim()?'Symbol example   '+row:row));
    if(lines.slice(0,start).some(row=>row.includes('<'+touch+'>'))&&
        new RegExp('on '+touch+'th fret','i').test(lines[first+7])){
      suggest('Confirm the illustrated harmonic','Check that the same symbol in the music means a natural harmonic.',
        first+7,['<'+touch+'> - natural harmonic   '+lines[first+7]]);
      keyed.add(touch);
    }
    const credits=[/^Author:[A-Za-z]+$/, /^Tabby:[A-Za-z]+$/, /^EMail:[\w.]+@[\w.]+$/,
      /^LookMoreClassicalGuitarTabsat:$/, /^https?:\/\/[\w./]+$/, /^Sendyourcommentsandquestions$/];
    const at=lines.findIndex((s,j)=>j>first+7&&/^E-\|-+Author:/i.test(s));
    if(at>0&&credits.every((pattern,j)=>{
      const m=lines[at+j]?.match(/^[a-g]-\|([^|]+)\|(?: \[no longer available\])?\s*$/i);
      return m&&pattern.test(m[1].replaceAll('-',''));
    }))suggest('Keep the credits with the symbol key','Check the six lines of author and contact information.',
      at,lines.slice(at,at+6).map(row=>'Credits   '+row));
  }
  // Replace a conflicting catalogue header only if both the author and
  // repeated complete string sets identify the same alternate tuning.
  if(automaticTuning&&result.problems.some(p=>/^String labels indicate/.test(p.reason))){
    const explicit=lines.some(s=>/^\s*\**Drop[- ]D tuning\**\s*$/i.test(s))?'D A D G B E':
      lines.some(s=>/^\s*D Tuning \(one whole step down\)\s*\(DGCFAD\)\s*$/i.test(s))?'D G C F A D':
      lines.some(s=>/^\s*Tuning\b.*\(DADAAD\)/i.test(s))?'D A D A A D':'';
    const names=lines.map(s=>s.match(/^\s*([a-g][b#]?)\s*\|/i)?.[1]?.toUpperCase()).filter(Boolean);
    if(explicit==='D A D G B E'&&/^(?:EBGDAD)*EBGDAE(?:EBGDAD)*$/.test(names.join(''))&&
        names.length>=18&&/^Tuning: E A D G B E\b/i.test(lines[0])){
      const low=lines.findIndex((s,j)=>j>=5&&/^E\|/i.test(s)&&
        lines.slice(j-5,j).map(row=>row[0]).join('').toUpperCase()==='EBGDA');
      if(low>0){
        const group=propose('Confirm Drop D throughout','The author says Drop D. Confirm the single low E label and standard header should both change to D.',
          [0,low],[['Use Drop D',[lines[0].replace(/E A D G B E/i,explicit),'D'+lines[low].slice(1)]]],false);
        if(group)group.tuning=explicit;
      }
    }
    if(explicit&&names.length>=12&&names.length%6===0&&names.every((v,j)=>v===explicit.split(' ')[5-j%6])){
      for(let j=0;j<lines.length;j++){
        const header=lines[j].match(/^Tuning: [A-G](?: [A-G]){5}(?=·|$)/i);
        if(!header)continue;
        const replacement=[lines[j].replace(header[0],'Tuning: '+explicit)];
        const change=explicit==='D A D A A D'?propose('Confirm DADAAD tuning',
          'Both middle A strings must sound at A3. Practice uses standard concert pitch. Other reference frequencies are unsupported.',
          [j],[['Use D A D A A D',replacement]],false):
          suggest('Match the printed tuning','Check '+explicit+' from low to high against the author’s instructions and every string label.',j,replacement);
        if(change)change.tuning=explicit;
      }
    }
  }
  for(let i=0;i<lines.length;i++){
    const s=lines[i];
    if(automaticTuning&&
        /^\s*(?:low D tuning|tune (?:the )?6th(?: string)? to d|(?:guitar )?tuning\s*-\s*d a d g b e(?: \(re la re sol si mi\))?)\s*$/i.test(s)){
      const group=suggest('Confirm Drop D','Check that the sixth string is tuned to D for this whole arrangement.',i,['Tuning: D A D G B E']);
      if(group)group.tuning='D A D G B E';
    }
    if(/^={2,}\s*-\s*note duration\s*$/i.test(s)&&lines.some(row=>/\|=+\|/.test(row)))
      suggest('Recognize held notes','Check that the equals signs extend the previous note on the same string.',i,[s.replace(/note duration/i,'note held')]);
    if(/^-{3,}\s*-\s*note held, length of note\s*$/i.test(s)&&lines.some(row=>/\d={3,}\|$/.test(row))&&
        lines.some(row=>labelled(row)&&/\|={3,}\|/.test(row)))
      suggest('Confirm the hold symbol','The key shows dashes but the notes extend with equals signs. Check the held notes across bars.',i,[s.replace(/^-+/,'===')]);
    // Express an author's explicit harmonic key in the reader's vocabulary.
    // A bare <7> without supporting evidence is a player decision.
    if(harmony){
      const key=s.match(/^\s*<(5|7|12|19|24|n)>\s*[-:=]\s*(?:(?:natural(?: \(open\))?|open(?: \(natural\))?)(?: \(?(?:double )?octave\)?)? harmonics?|harmonic on the open string)\b/i);
      if(key&&!/\b(?:artificial|pinch|except|not)\b/i.test(s)&&!s.includes('|')){
        const normalized='<'+(key[1].toLowerCase()==='n'?'':key[1])+'> - natural harmonic';
        if(!s.trim().startsWith(normalized)){
          for(const value of key[1].toLowerCase()==='n'?['5','7','12']:[key[1]])keyed.add(value);
          suggest('Clarify the harmonic key','Check the original legend. The score uses the sounding pitch for practice.',i,[normalized+'   '+s.trim()]);
        }
      }
    }
    const block=lines.slice(i,i+count);
    if(block.length===count&&block.every(row=>row.length<=160&&bars(row)===bars(s))){
      const pitchNames=block.map(row=>row[0]).join('').toUpperCase();
      if(pitchNames===highFirst&&block.every(row=>/^[a-g]\*(?:\|\|)?[-*\d][-=*\d<>|]+\|$/i.test(row))&&
          block.some(row=>/\d/.test(row))){
        starRows=true;
        suggest('Restore the opening bar after each label','Check the six matching star separators. Repeat stars inside the music stay in place.',
          i,block.map(row=>row.replace('*',row[2]==='|'?'':'|')));
      }
      if(automaticTuning&&pitchNames===highFirst&&block.every(row=>/^[a-g]  [-\d][-=\dhp|]+\|$/i.test(row))&&
          /^\d+ +\|[ |.]+$/.test(lines[i-1])&&block.some(row=>/\d/.test(row)))
        suggest('Restore bars after the string names','Check the six labels and the columns under the rhythm guide.',i,block.map(row=>row[0]+'|-'+row.slice(3)));
      if(automaticTuning&&pitchNames==='ESGDAE'&&/^s\|/.test(block[1])&&
          block.every(row=>/^[a-gs]\|.*\|$/i.test(row))&&lines.some(row=>/^Tuning: *EADGBE\b/i.test(row))&&
          lines.some((row,j)=>/^E\|/i.test(row)&&lines.slice(j,j+6).map(s=>s[0]).join('').toUpperCase()===highFirst))
        suggest('Check the second string label','The standard tuning and the other rows identify the second string as B.',i+1,['B'+block[1].slice(1)]);
      if(block.every(row=>/^[-\d][-x\d|]+\|$/.test(row))&&block.some(row=>row.includes('x'))&&
          block.some(row=>/\d/.test(row))&&!lines[i-1]?.trim()&&!lines[i+count]?.trim()&&
          [lines[i-2],lines[i+count+1]].every(row=>plain(row)||/^\|[-\d]/.test(row)))
        suggest('Restore bars around the muted notes','Check the muted strings and the positions of the printed frets.',i,block.map(row=>'|'+row));
      if(count===6&&block.every(row=>row.length===s.length&&/^\|.*\|$/.test(row))&&block.some(row=>/\d/.test(row))){
        const dots=(row,j)=>j===2||j===3?'|o|':'| |';
        const left=block.every((row,j)=>row.startsWith(dots(row,j)));
        const right=block.every((row,j)=>row.endsWith(dots(row,j)));
        if(left||right)suggest('Read boxed repeat dots',directions,i,block.map(row=>row.slice(left?2:0,right?-2:undefined)));
      }
    }
    // Aligned spaces in a bare system are gaps. With uneven right
    // margins let the player confirm the columns before padding ends.
    if(standardGuitar&&block.length===6&&block.every(row=>/^[-\d][- \dhp]{4,149}\|$/.test(row))&&
        !/[-\d]\|$/.test(lines[i-1])&&!/[-\d]\|$/.test(lines[i+count])&&block.some(row=>/\d/.test(row))&&
        /^[ A-G#b\damsud]+$/.test(lines[i-1])&&/[A-G]/.test(lines[i-1])){
      const width=Math.max(...block.map(row=>row.length));
      const gaps=row=>[...row.matchAll(/ /g)].map(m=>m.index).join(',');
      if(block.every(row=>width-row.length<=3&&gaps(row)===gaps(s))){
        const after=block.map(row=>'|'+row.slice(0,-1).replaceAll(' ','-').padEnd(width-1,'-')+'|');
        if(block.every(row=>row.length===width))
          suggest('Restore the grid under chord names','Check the high string first. Shared blank columns become dashes.',i,after);
        else propose('Check uneven line endings','Only trailing dashes are added. Confirm the earlier chord columns and check the final notes carefully.',
          indices(i,count),[['Pad the shorter rows',after]],false,i);
      }
    }
    // A caret can sit one row above two alternating frets. Require
    // a grace or trill guide and a complete pair under every caret.
    if(count===6&&block.length===6&&block.some(row=>row.includes('^'))&&
        block.every(row=>bars(row)===bars(s)&&row.endsWith('|')&&row.length<=150)&&
        !lines[i-1]?.includes('|')&&!lines[i+6]?.includes('|')){
      const named=block.every(labelled);
      const guide=lines[i-1]||'';
      const supported=/\bGrace\b|[hp] +[hp] +[hp]/i.test(guide)||/^-Trill-/i.test(s)||
        /trill/i.test(guide.replaceAll(' ',''));
      if(supported&&(named||block.every(row=>/^[-\d]/.test(row)))&&block.every((row,j)=>
          [...row.matchAll(/\^/g)].every(m=>/\d-\d/.test(block[j+1]?.slice(m.index-1,m.index+2))))){
        const after=block.map((row,j)=>(named?'':'|')+row.replace(/^-Trill-/i,'-------')
          .replaceAll('^','-').replace(/[hp]/gi,(c,x)=>block[j+1]?.[x]==='^'?'-':c));
        suggest('Separate trill and grace marks','Check the notes on the row below each caret. Both printed frets stay in the score.',i,after);
      }
    }
    if(dropDG&&/^Drop DG Tuning: D G D G B E\s*$/i.test(s)){
      const g=suggest('Confirm Drop DG','Check the two lowered strings against the printed setup.',i,['Tuning: D G D G B E']);
      if(g)g.tuning='D G D G B E';
    }
    if(dropDG&&block.map(row=>row[0]).join('').toUpperCase()==='EBGDGD'&&
        block.every(row=>/^[a-g]-.*\|/i.test(row)&&bars(row)===bars(s))){
      const plain=block.map(row=>row.replace('-','|'));
      if(plain.some(row=>/\(\d+s?\)/.test(row)))
        propose('Review parenthesized attacks in Drop DG','Check every bracketed fret and slide. This plays each written pitch once, including the bracketed notes.',
          indices(i,count),[['Use written frets',plain.map(row=>row.replace(/\((\d{1,2})(s?)\)/g,
            (_,n,slide)=>'-'+n+(slide?'--':'-')))]],false,i);
      else suggest('Align Drop DG rows','Replace only the opening dash after each label.',i,plain);
    }
    if(block.length===count&&block.every(row=>labelled(row)&&bars(row)===bars(s))){
      if(tenuto&&block.every(row=>/^[a-g]\|\|[-\d|.ph]+(?:tenuto\.-+\|)?$/i.test(row))&&
          block.some(row=>/\.\-/.test(row))){
        const rows=block.map(row=>row.replace(/-tenuto\.-/gi,'---------').replace(/(?<=-)\.(?=-)/g,'-'));
        propose('Check the detached notes and tenuto','Confirm these dots mark articulation. The draft keeps every fret and omits the effect.',
          indices(i,count),[['Play the printed frets',rows]],false);
      }
      if(legato)for(const [j,row] of block.entries()){
        // Keep the two-digit destination over its chord. Only use
        // an empty column on the left, with explicit confirmation.
        const apart=row.replace(/--([3-9])(1\d)\^\1(?=-)/g,(token,a,b,x)=>
          block.every(other=>other[x+1]==='-')&&+b- +a===1?'-'+a+'-'+b+'^'+a:token);
        if(apart!==row)propose('Confirm the quick return','Check the one-fret move and return. The draft moves the first attack one space earlier.',
          [i+j],[['Separate the frets',[apart]]],false);
        const slur=row.replace(/(?<=\d---)\^(?=---\d)/g,'-');
        if(slur!==row)suggest('Keep both slurred notes','Check the hammer-on or pull-off against the key.',i+j,[slur]);
      }
      if(gracePairs&&block.some(row=>/\d+g\d+g-/.test(row)))
        propose('Check the paired g marks','The key does not explain these marks. Confirm both printed pitches should sound once. Check their timing.',
          indices(i,count),[['Play both pitches',block.map(row=>row.replace(/(?<!\d)(\d{1,2})g(\d{1,2})g(?=-)/g,'$1-$2-'))]],false);
      if(restKey){
        const after=restColumns(block,dotted);
        if(after)propose('Confirm vertical rest signs','Check the R columns, stacked fractions, duration dots and repeat marks against the key. Timing is approximate. Play written notes once without the fade.',
          indices(i,count),[['Keep the written attacks',after]],false);
      }
      const chords=spacedChords(block);
      if(chords)suggest('Separate repeated chords','Check the repeated shape against the single chords at both ends. Each pair becomes two attacks.',i,chords);
      const ending=alternateEnding(block);
      if(ending)propose('Practice the alternate ending separately',
        'The last pass replaces the last two chords. This adds the variation as an extra practice bar after the normal ending. It does not perform the substitution.',
        indices(i,count),[['Append the variation',ending]],false,i);
      if(count===6&&block.every(row=>row.length<=180)&&dropD){
        const spaced=spacedOctaves(block);
        if(spaced)suggest('Separate packed octave shapes','Check the paired frets on the G and A strings against each muted D.',i,spaced);
      }
      const after=block.map(row=>row.replace(/\| *(?:\[Repeat\])?\[([2-9]x)\]\s*$/i,'|$1'));
      if(after.some((v,j)=>v!==block[j]))
        suggest('Read bracketed repeat counts',directions,i,after);
      for(let j=0;j<count;j++){
        const row=block[j];
        if(/^[a-g]\| 0[- \d]+\|$/i.test(row)&&block.some(other=>
          [...row.matchAll(/ 0/g)].every(m=>/^1\d$/.test(other.slice(m.index,m.index+2)))))
          suggest('Align open strings under two-digit frets','Check the open notes. Only the empty space before each zero becomes a dash.',i+j,[row.replaceAll(' 0','-0')]);
      }
      if(count===6&&block.some(row=>/(?<!\d)1{7}(?!\d)/.test(row))){
        const split=spacingChoice(block);
        if(split?.octave)
          propose(split.title,split.hint,indices(i,count),[['Use 11, 11, 11, 1',split.after]],false,i);
      }
    }
    if(block.length===count&&block.every(row=>row.length<=150)){
      const example=workedExample(lines,i,count,legend);
      if(example){
        suggest('Keep the example for measure '+example+' on the sheet',
          'Check the caption. Practice uses the earlier written measure once and leaves this alternative in the PDF.',i,
          block.map(row=>'Example only   '+row));
        continue;
      }
    }
    if(locked.has(i)||!block.some((_,j)=>flagged.has(i+j)))continue;
    const ornament=lines[i-1]?.match(/^\s+t +ornament - play (\d{1,2})-\d{1,2}-\1 rapidly\s*$/i);
    if(ornament&&/^\s*-+\d{1,2}-+\s*$/.test(s)&&s.match(/\d+/)[0]===ornament[1]&&!lines[i+1]?.trim())
      suggest('Label the ornament example','Check the single fret in the key. The ornament stays on the sheet.',i,['Example only   '+s]);
    const fragment=s.match(/\|(guitar [1-9]\))\s*$/i);
    if(fragment&&i>0&&/^[^()|]*\([^()|]*\bw\/\s*$/i.test(lines[i-1])&&
        block.length===count&&block.every(row=>labelled(row)&&bars(row)===bars(s))){
      suggest('Rejoin the wrapped guitar instruction','Check that the comment ends above the first string. All frets and repeat counts stay in place.',
        i-1,[lines[i-1].trimEnd()+' '+fragment[1],s.slice(0,fragment.index+1)]);
    }
    if(block.length===count&&block.every(row=>row.length<=150)){
      if(held&&block.every(row=>labelled(row)&&row.length===s.length&&/^[-=|]$/.test(row.at(-1)))){
        // A sustain can run through the barline. Require a consensus
        // boundary, never replace a pitch, and verify every resulting bar.
        const dividers=[...s].flatMap((_,x)=>{
          const col=block.map(row=>row[x]).join('');
          return /^[|=]+$/.test(col)&&col.includes('=')&&col.split('|').length>count/2&&
            block.every(row=>row[x]==='|'||row[x-1]==='='&&(x===row.length-1||row[x+1]==='='))?[x]:[];
        });
        if(dividers.length){
          const fixed=block.map(row=>[...row].map((c,x)=>dividers.includes(x)?'|':c).join(''));
          if(fixed.every(row=>bars(row)===bars(fixed[0])&&row.endsWith('|'))){
            suggest('Restore barlines through held notes','Check the shared boundaries. The equals signs on both sides continue the same note.',i,fixed);
            continue;
          }
        }
      }
      const padded=block.map(row=>row.match(/^([a-g](?:-|[#b]))\|/i));
      if(diagram&&i<diagram.start&&padded.every(m=>m?.[1].endsWith('-'))&&block.every(row=>bars(row)===bars(s))){
        suggest('Align padded string names','Remove one margin dash before each opening bar. Check the tuning.',
          i,block.map(row=>row.replace('-|','|')));
        continue;
      }
      if(padded.every(Boolean)&&padded.some(m=>m[1].includes('-'))&&padded.some(m=>m[1].includes('#'))){
        const pitches=padded.map(m=>m[1].replace('-','').toUpperCase()).reverse().join(' ');
        const rows=block.map(row=>row.replace(/^([a-g])-\|/i,'$1 |'));
        const missing=rows.filter(row=>/={2,}-=$/.test(row));
        const fix=missing.length===1&&rows.every(row=>row.length===s.length&&(row===missing[0]||row.endsWith('|')));
        const aligned=fix?rows.map(row=>row.replace(/=$/,'|')):rows;
        if(aligned.every(row=>bars(row)===bars(aligned[0]))&&tuningChoices(instrument).some(t=>t.notes===pitches))
          suggest(fix?'Restore the final barline and align labels':'Align padded string labels',
            'Keep the sharp and replace label padding with spaces. Check '+pitches+'.'+(fix?' Confirm the final = closes the bar.':''),i,aligned);
      }
      // A short row may have lost its left margin. Only offer a shift
      // when every attack lands on the printed rhythm after the change.
      const guide=lines[i-1]||'';
      if(/^\d+ +E(?: +E)+\s*$/.test(guide)&&block.every(plain)&&!plain(lines[i+count])&&
          block.every(row=>/^[-\d|]+$/.test(row)&&!/\d\d/.test(row))&&block.filter(row=>row.length===s.length-1).length===1){
        const rows=block.map(row=>row.length===s.length-1?'-'+row:row);
        if(rows.every(row=>bars(row)===bars(s)&&[...row.matchAll(/\d/g)].every(m=>guide[m.index]==='E'))&&
            block.some(row=>[...row.matchAll(/\d/g)].some(m=>guide[m.index]!=='E')))
          suggest('Align with the eighth notes','One string is short. Confirm the added dash lines up each note with the rhythm above it.',i,rows.map(row=>'|'+row));
      }
      if(rhythmRow(lines[i-1])&&block.every(row=>/^ -[-\dhp]+$/.test(row))&&
          block.some(row=>/\d/.test(row))&&!/^ -[-\dhp]+$/.test(lines[i+count]||'')){
        const width=Math.max(...block.map(row=>row.length));
        const aligned=block.every(row=>row.length===width&&row.endsWith('-'));
        if(aligned||width<150&&lines[i-1].trim().split('|').length>=5&&block.every(row=>row.length>=width-1&&
            (row.length===width||row.endsWith('-'))&&!/[hp]$/.test(row)))
          suggest('Restore the outside margins','Check the beat guide and the final notes. A short row gets a trailing dash without moving any frets.',i,
            block.map(row=>'|'+row.slice(1).padEnd(width-1,'-').slice(0,aligned?-1:undefined)+'|'));
      }
    }
    if(locked.has(i)||!flagged.has(i)&&!plain(s))continue;
    if(tupletKey(s)||/^\s*\|-3-\| +- +triplrt - 3 notes played in the time of 2 notes\s*$/i.test(s))
      suggest('Identify the rhythm key below the score','Check the printed tuplet definition.',i,['Rhythm key   '+s]);
    if(/^\s*E\s*-\s*8th\s*$/i.test(s)&&/^\s*S\s*-\s*16th\s*$/i.test(lines[i+1])){
      suggest('Identify the rhythm key','These abbreviations describe note lengths below the music.',i,['Eighth note (E)','Sixteenth note (S)']);
    }
    if(/^\s*(?:\|\s*\|-+3-+\|\s+triplets?|\|-n-\| +- +n-tuplets)\s*$/i.test(s)){
      suggest('Identify the tuplet key','Keep this symbol definition separate from the fret rows.',i,['Rhythm key   '+s]);
    }
    if(unclear&&/^\s*tuning\s*:/i.test(s)){
      const field=s.match(/^(\s*tuning\s*:\s*)([a-g ]+?)\s{2,}(signature\s+\d+\/\d+|(?:key|time)\s*:.*)$/i);
      if(field){
        const pitches=field[2].replaceAll(' ','').toUpperCase();
        if(pitches===standard.replaceAll(' ','')&&/^signature/i.test(field[3]))
          suggest('Separate the time signature','Keep the printed tuning and identify the meter separately.',i,[s.replace(/\bsignature\s+/i,'time: ')]);
        if(pitches===highFirst&&lines.slice(i+1).some((row,j)=>labelled(row)&&
            lines.slice(i+j+1,i+j+1+count).map(v=>v.trim()[0]).join('').toUpperCase()===highFirst))
          suggest('Read the tuning low to high','The printed header runs in the same order as the string rows. Check the lowest string.',i,[field[1]+standard+'  '+field[3]]);
      }
    }
    // Only classify a bracketed three as rhythm above a complete system.
    const beat=/^\d+ +\|[ .,|]+$/.test(lines[i+1]);
    const start=i+(beat?2:1);
    const below=lines.slice(start,start+count);
    if(beat&&tuplets.size&&below.length===count&&below.every(labelled)&&/^\s+\|-+[35]-+\|/.test(s)&&
        /^(?:[ +>^vs]|\|-+3-+\||\|-+5-+\|)+$/.test(s)&&(!s.includes('5')||tuplets.has('5'))&&
        lines.some(row=>/^\|-+3-+\| +- +triplet\b/i.test(row)))
      suggest('Identify tuplet guides','Check the rhythm against the key below the music.',i,['Rhythm guide   '+s]);
    if(tuplets.size&&below.length===count&&below.every(labelled)&&/\|-+[569]-+\|/.test(s)&&
        (beat||/^\d+ +[|.]/.test(s))&&/^[ |.,]+$/.test(s.replace(/^\d+ /,'').replace(/\s+\$\s*$/,'')
          .replace(/\|-+3-+\|/g,' ')
          .replace(/\|-+([569])-+\|/g,(token,n)=>tuplets.has(n)?' ':token)))
      suggest('Identify tuplet guides','Check the rhythm against the key below the music.',i,['Rhythm guide   '+s]);
    if(beat&&/^\s{2,}(?:-+6-+ +)+(?:(?:C[ivx]+\.+)|-+6-+)\s*$/i.test(s)&&
        below.length===count&&below.every(row=>/^[a-g]--\|.*\|/i.test(row))&&
        lines.some(row=>/^-+6-+ +\(above the lines\) 6 notes played during 1 beat\s*$/i.test(row)))
      suggest('Identify sextuplet guides','Check the six-note groups against the rhythm key.',i,['Rhythm guide   '+s]);
    if(/\|-+3-+\|/.test(s)&&/^[ .|,]*$/.test(s.replace(/\|-+3-+\|/g,'').replace(/^\s*\d+\s+/,'').replace(/ 1_+ +2_+\s*$/,''))&&
        below.length===count&&(below.every(labelled)||beat&&below.every(row=>/^[a-g][-#]\|/i.test(row))||
          /^\s*\d+ +\|/.test(s)&&below.every(plain)&&!plain(lines[start+count]))){
      suggest('Identify triplet guides','Check that the threes indicate rhythm above the strings. No fret 3 is added.',i,['Rhythm guide   '+s]);
    }
    if(block.length<count||block.some(row=>row.length>150))continue;
    // A right-margin comment after the final double bar can interrupt
    // an otherwise complete unlabelled system.
    if(count===6&&/^\s*\.+and on (?:and|&) on,?\s*$/i.test(lines[i-1])&&
        /\|\| +with other chords *:\)\s*$/i.test(s)){
      const music=block.map(row=>row.slice(0,row.lastIndexOf('|')+1));
      if(music.every(plain)&&music.every(row=>bars(row)===bars(music[0])&&row.endsWith('||'))&&
          block.slice(1).every((row,j)=>row.trimEnd()===music[j+1])&&music.some(row=>/\d/.test(row)))
        suggest('Separate the closing comment','Only the written part is available. Check the ending and any chords the author left unwritten.',
          i,music.map(row=>'|'+row));
    }
    if(count===6&&/^\d+ +1-{3,}\| +2-{3,}\|\s*$/.test(s)&&
        lines.slice(i+1,i+7).length===6&&lines.slice(i+1,i+7).every((row,j)=>
          /^[a-g]-?\|/i.test(row)&&/\|\| +\|/.test(row)&&bars(row)===bars(lines[i+1])&&
          ((j===2||j===3)===/\*\|\| +\|/.test(row))))
      suggest('Identify the two ending brackets','Play the endings in written order unless you apply a repeat order.',i,['Ending guide   '+s]);
    // A repeat key has no frets and two mirrored pairs of stars.
    if(block.every(row=>/^\s*\|(?:\*-+ +-+\*|-+ +-+)\|[^|]*$/.test(row))&&
        block.filter(row=>/^\s*\|\*-+ +-+\*\|/.test(row)).length===2&&
        /^(?:repeat the section(?: 1_+ +(?:only play the first time 2_+ +play on repeat instead of 1_+|play (?:1st|first) time 2_+ +play on repeat))?|1_+ +- play the first time repeat the section +2_+ +- play on the repeat)$/i.test(
          block.map(row=>row.split('|')[2].trim()).filter(Boolean).join(' '))){
      suggest('Label the repeat diagram',directions,i,block.map(row=>'Repeat guide   '+row));
      continue;
    }
    if(count===6&&block.every(row=>/^\s*\|[- *|]+\|[- ]*$/.test(row)&&bars(row)===bars(s))&&
        block.every((row,j)=>j===2||j===3?row.includes('|*')&&row.includes('*|'):!row.includes('*'))&&
        block[2]===block[3]&&/^r?epeat (?:the )?section +1_+ +play the 1st time +2_+ +play on repeat\s*$/i.test(lines[i-1]?.trim()?lines[i-1]:lines[i-2])){
      suggest('Label the repeat diagram',directions,i,block.map(row=>'Repeat guide   '+row));
      continue;
    }
    // An unlabelled system must have matching existing barlines, a
    // common margin and exactly one full set of contiguous strings.
    if(block.every(plain)&&!plain(lines[i-1])&&!plain(lines[i+count])&&
        block.every(row=>row.trimEnd().endsWith('|')===s.trimEnd().endsWith('|'))&&
        block.some(row=>/\d/.test(row))&&block.every(row=>bars(row)===bars(s)&&row.search(/\S/)===s.search(/\S/))){
      const newRows=block.map(row=>row.replace(/^(\s*)/,'$1|').replace(/\|\|--(\s*)$/,'||$1'));
      if(newRows.some(row=>/\dS-\d/.test(row))){
        suggest('Keep both slide frets','Check that S joins two written pitches. The draft preserves both positions without the slide effect.',i,
          newRows.map(row=>row.replace(/(?<=\d)S-(?=\d)/g,'--')));
        continue;
      }
      // A silent bar can end with paired repeat dots. Only their exact
      // vertical shape plus an earlier opening pair confirms the sign.
      const first=block.map(row=>row.split('|')[0]);
      if(count===6&&first.every((part,j)=>j===2||j===3?/^-+\*$/.test(part):/^-+$/.test(part))&&
          lines.slice(0,i).some((row,j)=>/^[gG]\|\|\*/.test(row)&&/^[dD]\|\|\*/.test(lines[j+1]))){
        newRows[2]=newRows[2].replace('*','-');
        newRows[3]=newRows[3].replace('*','-');
        suggest('Close the repeat after a silent bar','Restore opening bars and treat the paired stars as repeat signs. '+directions,i,newRows);
      }else suggest('Add missing opening barlines','Each group has '+count+' aligned rows. Confirm the highest string comes first and verify tuning.',i,newRows);
      continue;
    }
    if(!block.every(row=>/^\s*(?:[a-g][#b]?)?\s*\|.*\|/i.test(row)&&bars(row)===bars(s)))continue;
    const names=block.map(row=>row.split('|')[0].trim().toUpperCase());
    if(names.join('')===standard.replaceAll(' ','')&&names.length===count&&names.every(v=>v.length===1)){
      propose('Reverse low-first strings','Confirm the top row is the low string. This changes which string plays each fret.',indices(i,count),
        [['Reverse string order',block.slice().reverse()]],false);
      continue;
    }
    const missing=names.indexOf('');
    if(missing>=0&&names.every((v,j)=>j===missing||v===highFirst[j])&&
        lines.some(row=>/^\s*tuning:\s*E\s*A\s*D\s*G\s*B\s*E\b/i.test(row))&&count===6&&
        /^ \|/.test(block[missing])){
      suggest('Restore a missing string label','Check the five printed labels against standard tuning.',i+missing,[highFirst[missing]+block[missing].slice(1)]);
    }
    if(!block.every(labelled))continue;
    const box=directionBox(block);
    if(box){
      suggest('Separate the direction “'+box.words+'”',directions,i,box.rows);
      continue;
    }
    const last=s.lastIndexOf('|');
    const tail=block.map(row=>row.slice(last+1).trim()).filter(Boolean).join(' ').replaceAll('_',' ').trim();
    if(/^D\.C\. (?:go to start|al Fine(?: +return to the start +and end at Fine)?)$/i.test(tail)&&
        block.every(row=>row.lastIndexOf('|')===last)){
      suggest('Remove the trailing jump from the grid','The printed instruction returns to the start. '+directions,i,block.map(row=>row.slice(0,last+1)));
      continue;
    }
    const edits=block.map(row=>row.split(''));
    let repeat=false,hold=false;
    for(let x=1;x<s.lastIndexOf('|');x++){
      const col=block.map(row=>row[x]).join('');
      if(count===6&&/^-hold-$/i.test(col)){
        for(let j=1;j<5;j++)edits[j][x]='-';
        hold=true;
      }
      if(count===6&&/^--oo--$/i.test(col)&&(s[x-1]==='|'||s[x+1]==='|')){
        edits[2][x]=edits[3][x]='-';
        repeat=true;
      }
    }
    if(repeat||hold){
      suggest(hold?'Read vertical HOLD instructions':'Treat paired edge dots as repeats',hold?
        'Keep the written attacks and sustain the chord. Check the duration.':directions,i,edits.map(row=>row.join('')));
    }
  }
  // A missing key affects the whole arrangement. Offer a single visible
  // definition on an unused line. Never invent an ornament's repetitions.
  const space=()=>lines.findLastIndex((s,j)=>!s.trim()&&!locked.has(j));
  if((harmony||starRows)&&space()>=0){
    const pairs=new Set(lines.map(s=>s.match(/^\s*((\d)<(1\d)>)\s*[-:=]\s*artificial harmonic\b/i))
      .filter(m=>m&&+m[2]+12===+m[3]).map(m=>m[1]));
    const music=lines.filter(s=>s.includes('|')).join('\n');
    if((music.match(/<12>/g)||[]).length>=2&&!/\d<|<(?!12>)/.test(music)&&
        !lines.some(s=>/harmonic/i.test(s))){
      propose('Confirm octave touches','Check that all bracketed twelves are natural harmonics. Both a fretted 12 and the natural harmonic sound one octave above the open string.',
        [space()],[['Use the octave pitch',['<12> - natural harmonic']]],false);
      keyed.add('12');
    }
    if(/<(?:5|7|12)>/.test(music)&&!/\d<|<(?![57]>|12>)/.test(music)&&
        lines.some(s=>/^\s*<#> *= *harmonic on the #th fret\.?\s*$/i.test(s))&&!lines.some(s=>/artificial harmonic/i.test(s))){
      suggest('Check the harmonic key','Confirm the labelled touches are natural harmonics. Check their sounding pitches.',space(),['<> - natural harmonic']);
      for(const n of ['5','7','12'])keyed.add(n);
    }
    if(pairs.size>=2){
      for(const [token,base,touch] of music.matchAll(/(?<!\d)([1-9]|1[0-2])<(\d\d)>/g)){
        if(+touch!==+base+12||pairs.has(token)||space()<0||lines.some(row=>row.trimStart().startsWith(token+' ')))continue;
        pairs.add(token);
        suggest('Apply the octave harmonic pattern','Check the artificial harmonic examples. Use the upper pitch only for touches exactly 12 frets above the base.',
          space(),[token+' - artificial harmonic']);
      }
    }
    if(!lines.some(s=>/harmonic|^\s*\|?\s*<.*>\s*[-:=]/i.test(s))&&!/\d<|<(?![57]>|12>)/.test(music)&&
        (starRows&&/<(?:5|7|12)>/.test(music)||(music.match(/<(?:5|7|12)>/g)||[]).length>=3&&new Set(music.match(/<(?:5|7|12)>/g)).size>1)){
      propose('Confirm natural harmonics','Check all angle brackets. Touch frets 5, 7 and 12 sound like frets 24, 19 and 12 respectively.',
        [space()],[['Add the natural harmonic key',['<> - natural harmonic']]],false);
      for(const n of ['5','7','12'])keyed.add(n);
    }
  }
  if(space()>=0&&result.problems.some(p=>/^Unsupported mark “t”/.test(p.reason))&&
      !lines.some(s=>/^\s*\|?\s*tr\b|tremolo/i.test(s))&&lines.filter(s=>/\|.*\dtr\d/.test(s)).length>=2)
    propose('Confirm trill notation','Use the first fret once for each trill. The second fret is the upper neighbor. Alternations stay on the sheet.',
      [space()],[['Add the trill key',['tr - trill']]],false);
  // Group one-click choices only within their own section. Never preselect
  // a pitch, suppress an attack, or resolve ambiguous adjacent digits.
  for(const p of result.problems){
    if(parenthesized&&/^Parenthesized fret/.test(p.reason)&&p.end-p.start===count){
      const staff=lines.slice(p.start,p.end);
      if(staff.every(s=>/^\|[-|\d()]+\|$/.test(s))&&staff.some(s=>/(\d+)-+\(\1\)/.test(s))){
        const play=staff.map(row=>row.replace(/\((\d{1,2})\)/g,'-$1-'));
        const hold=staff.map(row=>row.replace(/\(\d{1,2}\)/g,s=>'-'.repeat(s.length)));
        const matches=staff.every(s=>[...s.matchAll(/\((\d{1,2})\)/g)].every(m=>
          s.slice(0,m.index).match(/(\d+)[|-]+$/)?.[1]===m[1]));
        const choices=[['Pick each written fret',play]];
        if(matches)choices.push(['Hold matching notes',hold]);
        propose('Confirm repeated parenthesized notes','Compare the chord and the preceding bar. Choose whether to sound each bracketed note again.',
          indices(p.start,count),choices,false,p.start);
      }
    }
    if(count===6&&p.end-p.start===5&&p.start>0&&!lines[p.start-1].trim()&&
        /^Found 5 string lines/.test(p.reason)&&/^Tuning: D A D G B E\b/im.test(text)){
      const staff=lines.slice(p.start,p.end);
      if(staff.map(s=>s[0]).join('').toUpperCase()==='EBGDD'&&staff.every(s=>labelled(s)&&bars(s)===bars(staff[0]))&&
          staff.slice(2).every(s=>/^[a-g]\|[-|]+\|$/i.test(s))){
        propose('Confirm an empty A string','Check the five rows. This inserts a silent A string between the two empty D strings. Confirm that no notes are missing.',
          indices(p.start-1,6),[['Insert silent A',[...staff.slice(0,4),'A'+staff[4].slice(1),staff[4]]]],false,p.start);
      }
    }
    if(p.end-p.start===count&&/^Unsupported mark “\/”/.test(p.reason)){
      const staff=lines.slice(p.start,p.end),marks=staff.filter(row=>row.includes('/--/'));
      if(marks.length===2&&marks.every(row=>/[-|]\/--\/-/.test(row))&&
          marks.every(row=>[row.indexOf('/'),row.indexOf('/')+3].every(x=>staff.some(s=>/\d/.test(s[x]))))){
        propose('Check slashes under the melody','Confirm these slashes indicate strokes on the frets above. Keep each written melody note once.',
          indices(p.start,count),[['Keep the melody',staff.map(s=>s.replace('/--/','----'))]],false,p.start);
      }
    }
    if(p.end-p.start===count&&(/^Fret (?:sequence|“0\d”)/.test(p.reason)&&!p.correction?.choices?.length||
        lines.slice(p.start,p.end).some(row=>/\/\d{3}~/.test(row))||
        tuplets.has('9')&&/\|-+9-+\|/.test(lines[p.start-1]))){
      const staff=lines.slice(p.start,p.end).map(row=>row.replace(/\| +\(end of solo\)\s*$/i,'|'));
      const split=spacingChoice(staff,lines[p.start-1],tuplets.has('9'));
      if(split)propose(split.title,split.hint,indices(p.start,count),[['Separate frets',split.after]],split.recommend,p.start);
    }
    if(p.end-p.start===count&&/^Numbered bend/.test(p.reason)){
      const staff=lines.slice(p.start,p.end);
      const rests=staff.filter(row=>/\|(?:-+\d+)+-+R(?:-+R)*-+\|{1,2}$/.test(row));
      if(rests.length===2&&rests[0].indexOf('R')===p.column&&
          rests[0].slice(p.column)===rests[1].slice(p.column)&&staff.every(row=>
            rests.includes(row)||/^-+\|{1,2}$/.test(row.slice(p.column)))){
        propose('Check the paired R marks','Confirm the repeated R columns are rests. Practice keeps the preceding chord once.',
          indices(p.start,count),[['Use rests',staff.map(row=>row.slice(0,p.column)+row.slice(p.column).replaceAll('R','-'))]],false,p.start);
      }
    }
    if(p.end-p.start===count&&/^Parenthesized fret/.test(p.reason)&&
        !lines.some(s=>/ghost note|tapped harmonic/i.test(s))){
      const staff=lines.slice(p.start,p.end);
      const rows=staff.map(row=>row.replace(/(?<!\d)(\d{1,2})((?:=+\(\1\))+)/g,
        (_,fret,ties)=>fret+'='.repeat(ties.length)));
      if(rows.some((row,j)=>row!==staff[j]))
        propose('Check the tied frets','Each parenthesized fret matches the preceding note after an equals sign. Check that it rings without another pick.',
          indices(p.start,count),[['Hold the same pitch',rows]],false,p.start);
    }
    if(p.line!==undefined&&/^Unsupported mark “\^”/.test(p.reason)&&
        /[0-9]\^-/.test(lines[p.line].slice(p.column-1,p.column+2))){
      propose('Review the caret after a fret','Use the written attack only if the caret adds an effect without another note.',
        [p.line],[['Keep the starting fret',[lines[p.line].replace(/(?<=\d)\^(?=-)/g,'-')]]],false,scopes[p.line]);
    }
    if(p.line!==undefined&&!locked.has(p.line)&&/^Parenthesized fret/.test(p.reason)&&
        /b\(\d{1,2}\)/i.test(lines[p.line])&&!lines.some(row=>/ghost note/i.test(row))){
      const row=lines[p.line],destinations=new Set();
      const after=row.replace(/(?<!\d)([1-9]|1\d|2[0-3])b\(([1-9]|1\d|2[0-4])\)r?(?=[-|])/gi,(token,a,b)=>{
        if(+b<=+a||+b- +a>3)return token;
        destinations.add(b);
        return a+'b'+'-'.repeat(token.length-a.length-1);
      }).replace(/(?<!\d)(\d{1,2})t(?=-)/gi,(token,n)=>destinations.has(n)?n+'-':token);
      if(after!==row)propose('Confirm parenthesized bend targets','Check that the bracketed fret is a bend destination. Keep the starting attack and any separate tapped fret. The effect stays out of playback.',
        [p.line],[['Use the starting attacks',[after]]],false,p.line);
    }
    if(p.line!==undefined&&!locked.has(p.line)&&/^Parenthesized fret/.test(p.reason)&&
        lines.some(row=>/^\s*\/ *[-:=] *slide up\s*$/i.test(row))){
      const row=lines[p.line],m=row.match(/^(\s*(?:[a-g][#b]?)?\|-*)\((\d{1,2})\)\/(\d{1,2})(?!\d)/i);
      if(m&&m[1].length===p.column&&+m[2]<+m[3]&&+m[3]<=24&&
          [...row.matchAll(/(?<!\d)(\d{1,2})\/(\d{1,2})(?!\d)/g)].filter(t=>t[1]===m[2]&&t[2]===m[3]).length>=2)
        suggest('Confirm the slide from '+m[2]+' to '+m[3],
          'This slide is written out twice on this string. Check that the parenthesized start is also played here.',p.line,
          [row.replace('('+m[2]+')','-'+m[2]+'-')]);
    }
    if(p.line!==undefined&&!locked.has(p.line)&&/^Numbered bend/.test(p.reason)){
      const row=lines[p.line];
      const match=row.match(/(?<!\d)([0-9]|1\d|2[0-3])b([1-9]|1\d|2[0-4])(?=[-|])/i);
      if(match&&match.index+match[1].length===p.column&&+match[2]>+match[1]){
        const after=row.slice(0,p.column)+'-'.repeat(match[2].length+1)+row.slice(p.column+match[2].length+1);
        propose('Review bend '+match[0],'If the second fret is only the bend destination, practice the starting attack once. The draft loses the bend effect.',[p.line],
          [['Use starting fret '+match[1],[after]]],false,scopes[p.line]);
      }
    }
    if(!p.correction||locked.has(p.line))continue;
    const {token,choices}=p.correction;
    if(/^<\d+>$/.test(token)&&keyed.has(token.slice(1,-1)))continue;
    const label=token.trim().replaceAll('&lt;','<').replaceAll('&gt;','>')||token.length+' spaces';
    // If a paste was normalized, a proposed token might no longer match
    // the original characters. Keep the regular manual editor available.
    let options;
    try{options=choices.map(({label},index)=>[label,[applyCorrection(lines[p.line],{...p,line:0},index,false)]]);}
    catch{continue;}
    propose('Review “'+label+'”',p.hint||p.reason,[p.line],options,false,scopes[p.line]+' '+token);
  }
  return [...groups.values()].filter(g=>g.options[0].changes.length);
}

// Always rebuild from the original. Changing a selection never compounds
// the previous preview. No caller can turn a partial score into a full one.
export function previewRepairs(request,groups,selections){
  if(request.range||request.ignored?.length)throw Error('Choose Whole text and restore excluded lines first.');
  const lines=request.text.split('\n');
  let count=0;
  groups.forEach(({options},i)=>{
    const choice=options[selections[i]];
    if(!choice)return;
    for(const {line,before,after} of choice.changes){
      if(lines[line]!==before)throw Error('The source changed. Preview TAB again.');
      lines[line]=after;
      count++;
    }
  });
  const text=lines.join('\n');
  const result=count?importTextTab({...request,text}):null;
  // Declining a setup correction must not silently revert to standard
  // tuning just because the newly readable strings are unlabelled.
  if(result?.exercise&&groups.some(g=>g.tuning&&g.tuning!==result.exercise.tuning))
    throw Error('The draft conflicts with the printed tuning. Confirm the setup or cancel and set Tuning manually.');
  return {text,count,result};
}
