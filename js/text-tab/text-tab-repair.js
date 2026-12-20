// SPDX-License-Identifier: AGPL-3.0-or-later
// A proposal edits a private copy of the complete source. It cannot supply
// notes, disable coverage checks, or mark an arbitrary problem as ignored.
import {importTextTab,tuningChoices,sectionHeading} from './text-tab-import.js';
import {applyCorrection} from './text-tab-review.js';

const labelled=s=>/^\s*[a-g][#b]?\s*\|.*\|/i.test(s);
const bars=s=>[...s.matchAll(/\|/g)].map(m=>m.index).join(',');
const directions='Play the written music once. Write out repeats for performance order.';
function tupletKey(row){
  const key=row.match(/^\s*\|-([56])-\| +- +(?:(?:quintuplet|sextuplet) - +)?\1 notes played in the time of 4 notes\s*$/i);
  return key?.[1];
}

// A performance instruction sometimes fills a column between two
// systems or a trailing box. Require all six boundaries and a complete
// known instruction. Never treat arbitrary words or numbers as silence.
function directionBox(block){
  const top=block[0];
  for(const m of top.matchAll(/\|([ -]{5,})\|/g)){
    const x=m.index+1,end=x+m[1].length;
    if(!block.every(row=>row[x-1]==='|'&&row[end]==='|'))continue;
    const words=block.map(row=>row.slice(x,end)).join(' ').replace(/[- ()]+/g,' ').trim();
    const jump=/^dal segno al coda$/i.test(words);
    if(!jump&&!/^(?:repeat last (?:two|three|four) bars|repeat from measure \d+ to \d+ then jump to measure \d+|D\.C\. (?:Da Capo|al Fine) return to (?:the )?start and end at Fine measure \d+)$/i.test(words))continue;
    if(jump&&block.every(row=>row.slice(end+1).includes('|')&&row[x-2]==='|'))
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
  if(!number||!lines.slice(Math.max(legend,i-5),i-1).some(s=>{
    const caption=s.match(/(?:^measures? +(\d+)(?:,\d+)? +- +the trill|eg measure +(\d+)) +- *$/i);
    return caption&&(caption[1]||caption[2])===number;
  }))return;
  const rows=lines.slice(i,i+count);
  if(rows.length!==count||!rows.every(s=>/^\s*(?:[a-g][#b]?)?\|[-\d=hpg|]+(?: +etc)?\s*$/i.test(s))||
      labelled(lines[i+count]))return;
  for(let j=0;j+count<legend;j++){
    const at=lines[j].match(/^(\d+) +\|[ .,|]+$/);
    if(!at||+at[1]>+number)continue;
    const staff=lines.slice(j+1,j+1+count);
    const bar=+number- +at[1]+1;
    if(staff.every(row=>labelled(row)&&bars(row)===bars(staff[0])&&row.split('|')[bar])&&
        staff.some(row=>/\d/.test(row.split('|')[bar])))return number;
  }
}

export function planRepairs(request,result){
  const {text,instrument,range,ignored}=request;
  if(range||ignored?.length||!result.problems.length)return [];
  const lines=text.split('\n'),count=tuningChoices(instrument)[0].open.length;
  if(lines.length!==result.lines.length)return [];
  // Do not combine arrangements or resolve competing setups by majority.
  if(result.problems.some(p=>/Multiple arrangements|conflicting capo|tuning headers conflict/i.test(p.reason))||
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
  const tieKey=lines.some(s=>/^\s*L\s*[-:=]\s*tied note\b/.test(s));
  const plain=row=>/^\s*[-\d][-\d|=hpg*\/\\~L<>]+(?:\||\|\|--)\s*$/.test((row||'').replace(/(?<=\d)S-(?=\d)/g,'--'))&&
    (tieKey||!row.includes('L'));
  const tuplets=new Set(lines.map(tupletKey).filter(Boolean));
  const legend=lines.findIndex(s=>/^Notes (?:and|&) Legend\s*$/i.test(s));
  const held=lines.some(row=>/^\s*={2,}\s*[-:]\s*note held\b/i.test(row));
  const rhythmRow=row=>/^\s*\|[ .|,]*\|\s*$/.test(row);
  // Replace a conflicting catalogue header only if both the author and
  // repeated complete string sets identify the same alternate tuning.
  if(automaticTuning&&result.problems.some(p=>/^String labels indicate/.test(p.reason))){
    const explicit=lines.some(s=>/^\s*\**Drop[- ]D tuning\**\s*$/i.test(s))?'D A D G B E':
      lines.some(s=>/^\s*D Tuning \(one whole step down\)\s*\(DGCFAD\)\s*$/i.test(s))?'D G C F A D':'';
    const names=lines.map(s=>s.match(/^\s*([a-g][b#]?)\s*\|/i)?.[1]?.toUpperCase()).filter(Boolean);
    if(explicit&&names.length>=12&&names.length%6===0&&names.every((v,j)=>v===explicit.split(' ')[5-j%6])){
      for(let j=0;j<lines.length;j++){
        const header=lines[j].match(/^Tuning: [A-G](?: [A-G]){5}(?=·|$)/i);
        if(!header)continue;
        const change=suggest('Match the printed tuning','Check '+explicit+' from low to high against the author’s instructions and every string label.',
          j,[lines[j].replace(header[0],'Tuning: '+explicit)]);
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
      const key=s.match(/^\s*<(5|7|12|n)>\s*[-:=]\s*(?:(?:natural(?: \(open\))?|open(?: \(natural\))?)(?: \(?(?:double )?octave\)?)? harmonics?|harmonic on the open string)\b/i);
      if(key&&!/\b(?:artificial|pinch|except|not)\b/i.test(s)&&!s.includes('|')){
        const normalized='<'+(key[1].toLowerCase()==='n'?'':key[1])+'> - natural harmonic';
        if(!s.trim().startsWith(normalized)){
          for(const value of key[1].toLowerCase()==='n'?['5','7','12']:[key[1]])keyed.add(value);
          suggest('Clarify the harmonic key','Check the original legend. The score uses the sounding pitch for practice.',i,[normalized+'   '+s.trim()]);
        }
      }
    }
    const block=lines.slice(i,i+count);
    if(locked.has(i)||!block.some((_,j)=>flagged.has(i+j)))continue;
    if(block.length===count&&block.every(row=>row.length<=150)){
      const example=workedExample(lines,i,count,legend);
      if(example){
        suggest('Keep the example for measure '+example+' on the sheet',
          'Check the caption. Practice uses the earlier written measure once and leaves this alternative in the PDF.',i,
          block.map(row=>'Example only   '+row));
        continue;
      }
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
      if(rhythmRow(lines[i-1])&&block.every(row=>/^ -[-\dhp]+-$/.test(row)&&row.length===s.length)&&
          block.some(row=>/\d/.test(row))&&!/^ -[-\dhp]+-$/.test(lines[i+count]||''))
        suggest('Restore the outside margins','Confirm that this beat guide belongs to these aligned strings. Check the bar boundaries.',i,
          block.map(row=>'|'+row.slice(1,-1)+'|'));
    }
    if(locked.has(i)||!flagged.has(i)&&!plain(s))continue;
    if(tupletKey(s))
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
    const beat=/^\d+ +\|[ .|]+$/.test(lines[i+1]);
    const start=i+(beat?2:1);
    const below=lines.slice(start,start+count);
    if(tuplets.size&&below.length===count&&below.every(labelled)&&/\|-+[56]-+\|/.test(s)&&
        (beat||/^\d+ +\|/.test(s))&&/^[ |.]+$/.test(s.replace(/^\d+ /,'').replace(/\s+\$\s*$/,'')
          .replace(/\|-+([56])-+\|/g,(token,n)=>tuplets.has(n)?' ':token)))
      suggest('Identify tuplet guides','Check the rhythm against the key below the music.',i,['Rhythm guide   '+s]);
    if(/\|-+3-+\|/.test(s)&&/^[ .|,]*$/.test(s.replace(/\|-+3-+\|/g,'').replace(/^\s*\d+\s+/,'').replace(/ 1_+ +2_+\s*$/,''))&&
        below.length===count&&(below.every(labelled)||beat&&below.every(row=>/^[a-g][-#]\|/i.test(row))||
          /^\s*\d+ +\|/.test(s)&&below.every(plain)&&!plain(lines[start+count]))){
      suggest('Identify triplet guides','Check that the threes indicate rhythm above the strings. No fret 3 is added.',i,['Rhythm guide   '+s]);
    }
    if(block.length<count||block.some(row=>row.length>150))continue;
    // A repeat key has no frets and two mirrored pairs of stars.
    if(block.every(row=>/^\s*\|(?:\*-+ +-+\*|-+ +-+)\|[^|]*$/.test(row))&&
        block.filter(row=>/^\s*\|\*-+ +-+\*\|/.test(row)).length===2&&
        /^repeat the section(?: 1_+ +(?:only play the first time 2_+ +play on repeat instead of 1_+|play 1st time 2_+ +play on repeat))?$/i.test(
          block.map(row=>row.split('|')[2].trim()).filter(Boolean).join(' '))){
      suggest('Label the repeat diagram',directions,i,block.map(row=>'Repeat guide   '+row));
      continue;
    }
    if(count===6&&block.every(row=>/^\s*\|[- *|]+\|\s*$/.test(row)&&bars(row)===bars(s))&&
        block.every((row,j)=>j===2||j===3?row.includes('|*')&&row.includes('*|'):!row.includes('*'))&&
        block[2]===block[3]&&/^repeat the section +1_+ +play the 1st time +2_+ +play on repeat\s*$/i.test(lines[i-1])){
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
    const tail=block.map(row=>row.slice(last+1).trim()).filter(Boolean).join(' ').replaceAll('_',' ');
    if(/^D\.C\. go to start$/i.test(tail)){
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
  // Group one-click choices only within their own section. Never preselect
  // a pitch, suppress an attack, or resolve ambiguous adjacent digits.
  for(const p of result.problems){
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
