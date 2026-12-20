// SPDX-License-Identifier: AGPL-3.0-or-later
// A proposal edits a private copy of the complete source. It cannot supply
// notes, disable coverage checks, or mark an arbitrary problem as ignored.
import {importTextTab,tuningChoices,sectionHeading} from './text-tab-import.js';
import {applyCorrection} from './text-tab-review.js';

const labelled=s=>/^\s*[a-g][#b]?\s*\|.*\|/i.test(s);
const bars=s=>[...s.matchAll(/\|/g)].map(m=>m.index).join(',');
const directions='Play the written music once. Write out repeats for performance order.';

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
  for(let i=0;i<lines.length;i++){
    const s=lines[i];
    if(count===6&&(!request.tuning||request.tuning==='auto')&&
        /^\s*(?:tune (?:the )?6th(?: string)? to d|(?:guitar )?tuning\s*-\s*d a d g b e(?: \(re la re sol si mi\))?)\s*$/i.test(s)){
      const group=suggest('Confirm Drop D','Check that the sixth string is tuned to D for this whole arrangement.',i,['Tuning: D A D G B E']);
      if(group)group.tuning='D A D G B E';
    }
    if(/^={2,}\s*-\s*note duration\s*$/i.test(s)&&lines.some(row=>/\|=+\|/.test(row)))
      suggest('Recognize held notes','Check that the equals signs extend the previous note on the same string.',i,[s.replace(/note duration/i,'note held')]);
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
    if(!flagged.has(i)||locked.has(i))continue;
    if(/^\s*E\s*-\s*8th\s*$/i.test(s)&&/^\s*S\s*-\s*16th\s*$/i.test(lines[i+1])){
      suggest('Identify the rhythm key','These abbreviations describe note lengths below the music.',i,['Eighth note (E)','Sixteenth note (S)']);
    }
    if(/^\s*\|\s*\|-+3-+\|\s+triplets?\s*$/i.test(s)){
      suggest('Identify the triplet key','Keep this symbol definition separate from the fret rows.',i,['Rhythm key   '+s]);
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
    // Numbered beat guides can contain bracketed threes. Keep the guide
    // visible on the sheet and require a complete named system below it.
    if(/\|-+3-+\|/.test(s)&&/^\s*(?:\d+\s+)?[| .,\d-]+$/.test(s)&&
        !s.replace(/\|-+3-+\|/g,'').replace(/^\s*\d+\s+/,'').match(/[\d-]/)&&
        i+count<lines.length&&lines.slice(i+1,i+1+count).every(labelled)){
      suggest('Identify triplet guides','Check that the threes indicate rhythm above the strings. No fret 3 is added.',i,['Rhythm guide   '+s]);
    }
    const block=lines.slice(i,i+count);
    if(block.length<count||block.some(row=>row.length>150))continue;
    // A repeat key has no frets and two mirrored pairs of stars.
    if(block.every(row=>/^\s*\|(?:\*-+ +-+\*|-+ +-+)\|[^|]*$/.test(row))&&
        block.filter(row=>/^\s*\|\*-+ +-+\*\|/.test(row)).length===2&&
        /^repeat the section(?: 1_+ +only play the first time 2_+ +play on repeat instead of 1_+)?$/i.test(
          block.map(row=>row.split('|')[2].trim()).filter(Boolean).join(' '))){
      suggest('Label the repeat diagram',directions,i,block.map(row=>'Repeat guide   '+row));
      continue;
    }
    // An unlabelled system must have matching existing barlines, a
    // common margin and exactly one full set of contiguous strings.
    const bare=row=>/^\s*[-\d][-\d|=hpg*\/\\~]+\|\s*$/i.test(row||'');
    if(block.every(bare)&&!bare(lines[i-1])&&!bare(lines[i+count])&&
        block.some(row=>/\d/.test(row))&&block.every(row=>bars(row)===bars(s)&&row.search(/\S/)===s.search(/\S/))){
      const newRows=block.map(row=>row.replace(/^(\s*)/,'$1|'));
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
