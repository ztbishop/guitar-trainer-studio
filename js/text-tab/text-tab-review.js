// SPDX-License-Identifier: AGPL-3.0-or-later
// A file can list multiple complete arrangements at the top, then
// introduce a separate tuning partway through. Never let that setting
// silently change earlier music. A selected arrangement can still load.
// Require a numbered index and one double rule between each pair.
// Keep each setup and legend local.
export function arrangementChoices(lines){
  const first=lines.slice(0,10).findIndex(s=>/^(?:version 1|1st version) +- +\S/i.test(s));
  if(first<0||!/^(?:version 2|verison 2|2nd version) +- +\S/i.test(lines[first+1]))return [];
  const count=/^(?:version 3|3rd version) +- +\S/i.test(lines[first+2])?3:2;
  const begin=first+count+1;
  if(!/^(?:\*{10,}|~{10,})\s*$/.test(lines[begin-1]))return [];
  const cuts=[];
  for(let i=begin;i<lines.length;i++){
    if(/^(?:version \d|[1-9](?:st|nd|rd|th) version)\b/i.test(lines[i]))return [];
    if(/^\*{10,}\s*$/.test(lines[i])&&/^\*{10,}\s*$/.test(lines[i+1]))cuts.push(i);
  }
  if(cuts.length===count&&lines.slice(cuts.at(-1)+2).every(row=>!row.trim()))cuts.pop();
  if(cuts.length!==count-1)return [];
  const choices=[begin,...cuts.map(x=>x+2)].map((start,i)=>{
    const end=cuts[i]??lines.length;
    return {start,end,label:lines[first+i].trim(),text:lines.slice(start,end).join('\n')};
  });
  return choices.every(c=>c.text.split('\n').filter(row=>/^\s*(?:[a-g][#b]? *)?[-|].*-.*\|/i.test(row)).length>=6)?choices:[];
}

export function arrangementBoundary(lines,start,end){
  const versions=new Set();
  let first=-1,setup=-1;
  for(let i=0;i<end;i++){
    const s=lines[i];
    const version=s.match(/^\s*(?:version|arrangement)\s+(\d+)\b/i)||s.match(/^\s*(\d+)(?:st|nd|rd|th) (?:version|arrangement)\b/i);
    if(version)versions.add(version[1]);
    if(i<start)continue;
    if(/^\s*(?:[a-g][#b]?\s*)?\|(?=.*-).*?\d/i.test(s)){
      if(setup>=0&&versions.size>1)return setup;
      if(first<0)first=i;
    }
    if(first>=0&&/^\s*(?:tuning|capo)\s*[:=]/i.test(s))setup=i;
  }
  return -1;
}

// Inventory the printed strings before the stricter reader can mistake
// an unfamiliar layout for a paragraph.
export function surveyStrings(lines,count,lookup,start,end){
  const groups=[],repairs=new Map();
  const row=s=>s.match(/^([a-g][#b]?)? *([|:-]?[-=0-9|hpbxrsvt~/\\()[\] .^*!?:<>]+)$/i);
  for(let i=start;i<end;){
    const first=i,rows=[];
    while(i<end){
      const m=row(lines[i].trim());
      if(m)m[0]=lines[i].trimEnd();
      if(!m||!/-/.test(m[2])||!/[0-9]|--/.test(m[2])||
          /^\(?\d{1,2}:[0-5]\d\s*-\s*\d{1,2}:[0-5]\d\)?$/.test(m[2]))break;
      rows.push(m);
      i++;
    }
    if(!rows.length){i++;continue;}
    if(rows.length<2||!rows.some(m=>/\d/.test(m[2])))continue;
    groups.push({start:first,end:i});
    if(rows.length%count)continue;
    for(let k=0;k<rows.length;k+=count){
      const block=rows.slice(k,k+count);
      if(!block.every(m=>m[1]&&/^-[\d-]+-$/.test(m[2]))||
          !block.some(m=>/\d/.test(m[2]))||
          !lookup(block.map(m=>m[1]).reverse().join(' ')))continue;
      const left=block[0][0].length-block[0][2].length;
      if(!block.every(m=>m[0].length===block[0][0].length&&m[2].length===block[0][2].length))continue;
      // Reuse only existing margin dashes, so every fret stays at its
      // original text and PDF column, including on subsequent edits.
      repairs.set(first+k,block.map(m=>m[0].slice(0,left)+'|'+m[2].slice(1,-1)+'|'));
    }
  }
  return {groups,repairs};
}

// An appendix can contain perfectly valid systems. Require a separate
// Notes section, a caption describing a variant and a guide referring
// back to music already printed. The player must approve the example.
export function studyExamples(lines){
  const heading=lines.findIndex((s,i)=>/^Notes(?: and Legend)?\s*$/i.test(s)&&/^(?:-{4,}|~{4,})\s*$/.test(lines[i+1]));
  if(heading<7)return [];
  const printed=new Set();
  for(let j=0;j+6<heading;j++){
    const guide=lines[j].match(/^(\d+) *[|.]/);
    if(!guide||!lines.slice(j+1,j+7).every(s=>/^\s*(?:[a-g][#b]?)? *(?:\||-).*\|/i.test(s)))continue;
    const widths=lines[j+1].split('|').filter(s=>/[-=]/.test(s)).length;
    for(let k=0;k<widths;k++)printed.add(+guide[1]+k);
  }
  if(!printed.size)return [];
  const examples=[];
  let technique=false;
  let section=heading;
  for(let i=heading+2;i+5<lines.length;i++){
    const caption=lines[i-1].trim();
    if(/^(?:alternative right hand fingering|variations \(|right hand fingering$|another way of playing )/i.test(caption))technique=true;
    else if(/^(?:legend|(?:verse|chorus|part|movement|section|coda|outro|bridge)\b)/i.test(caption)){
      technique=false;
      section=i;
    }
    const guide=caption.match(/^(\d+)(?:\/(\d+))? +[|.pima]/i);
    if(!guide&&!/^\|[ .|]+$/.test(caption))continue;
    const rows=lines.slice(i,i+6);
    if(!rows.every(row=>/^\s*(?:[a-g][#b]? *)?\|?[-*\d=].*\|\s*$/i.test(row))||
        !rows.some(row=>/\d/.test(row)))continue;
    const context=lines.slice(Math.max(section,i-15),i-1).join(' ');
    const reference=[...context.matchAll(/\bmeasures? +(\d+)(?:,\d+)* +-/gi)].at(-1);
    const number=Number(guide?.[1]??reference?.[1]);
    if(!printed.has(number)||guide?.[2]&&!printed.has(+guide[2]))continue;
    if(technique&&guide||guide?.[2]&&/\b(?:upper|lower) part\b/i.test(context)||
        /\bcombining the last two measures\b/i.test(context)||
        /\bpossible for the last \d+ notes\b/i.test(context)||
        reference&&printed.has(+reference[1])&&/\b(?:edition has|reference vids|the sheet|in the bass|plays measure)\b/i.test(context)){
      examples.push(i);
      i+=5;
    }
  }
  return examples;
}

export function checkCoverage(groups,layout,diagrams,problems,count){
  const covered=new Set(diagrams);
  for(const {line,rowCount} of layout)for(let i=0;i<(rowCount??count);i++)covered.add(line+i);
  for(const p of problems)for(let i=p.start;i<p.end;i++)covered.add(i);
  for(const group of groups){
    for(let line=group.start;line<group.end;){
      if(covered.has(line)){line++;continue;}
      const start=line;
      while(line<group.end&&!covered.has(line))line++;
      problems.push({start,end:line,reason:'Possible TAB outside the score. Check for '+count+
        ' aligned strings and add | before and after the frets on each string.'});
    }
  }
}

// Confirm the pitch calculation and account independently for unambiguous
// source attacks. Compound techniques are interpreted by the notation reader.
export function checkAttacks(strings,system,open){
  const notes=system.flat(2);
  for(const n of notes){
    if(n.midi!==open[open.length-n.string]+n.fret)
      return {row:n.string-1,reason:'Check the sounding pitch against this string and the selected tuning.'};
  }
  // An all-single-digit grid needs no decisions about which side of
  // a wide fret a chord belongs to. Verify whole attacks, including
  // simultaneous unisons, independently from the grouped score.
  const grids=strings.map(s=>s.match(/^\s*(?:[a-g][#b]?)?\s*\|([|\d-]+)\|\s*$/i)?.[1]);
  if(grids.every(g=>g&&g.length===grids[0].length&&!/\d\d/.test(g))){
    const expected=[];
    for(let x=0;x<grids[0].length;x++){
      const chord=grids.flatMap((s,i)=>/\d/.test(s[x])?[i+1+':'+s[x]]:[]);
      if(chord.length)expected.push(chord.join(','));
    }
    const actual=system.flat().map(chord=>chord.map(n=>n.string+':'+n.fret).join(','));
    if(expected.join('|')!==actual.join('|'))
      return {row:0,reason:'Check the chord columns. Practice would change which frets play together.'};
    return;
  }
  for(const [row,line] of strings.entries()){
    const match=line.match(/^\s*(?:[a-g][#b]?)?\s*\|([|\d-]+)\|\s*$/i);
    if(!match)continue;
    const digits=match[1].match(/\d+/g)||[];
    if(digits.some(d=>d.length>2||+d>24||String(+d)!==d))continue;
    const actual=notes.filter(n=>n.string===row+1);
    if(actual.length!==digits.length||actual.some((n,i)=>n.fret!==+digits[i]))
      return {row,reason:'The practice notes differ from the printed frets. Separate adjacent attacks and check the string.'};
  }
}

const ordinals='first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'.split(' ');
export function setupInstruction(line){
  const s=line.trim().replace(/[.!]+$/,'');
  const roman=s.match(/^capo\s*[:=]?\s+([ivx]+)$/i);
  if(roman){
    const capo='I II III IV V VI VII VIII IX X XI XII'.split(' ').indexOf(roman[1].toUpperCase())+1;
    if(capo)return {capo};
  }
  const tune=s.match(/^(?:please )?tune(?:d)?(?: (?:the |your )?guitar)? down (?:a |one |1 )?(half|1\/2|whole|full)(?: a)?[ -]step$/i);
  if(tune)return {tuning:/^(?:half|1\/2)$/i.test(tune[1])?'Half step down':'D standard'};
  if(/^(?:please )?tune(?:d)?(?: (?:the |your )?guitar)? (?:down\b|(?:one|a|1) note lower\b)/i.test(s))
    return {uncertain:true};
  const capo=s.match(/^(?:(?:put|place|use) (?:a |the )?)?capo (?:on|at) (?:the )?(?:fret )?([a-z]+|\d+(?:st|nd|rd|th)?)(?: fret)?$/i);
  if(capo){
    const fret=parseInt(capo[1],10)||ordinals.indexOf(capo[1].toLowerCase())+1;
    if(fret)return {capo:fret};
  }
}

function repairHint(lines,p,count){
  const {reason,start,end,line,column}=p;
  const s=lines[line??start];
  if(/^(Found \d+ string lines|Possible TAB outside)/.test(reason)){
    const rows=lines.slice(start,end);
    if(rows.every(row=>/^ +[1-4][ 1-4-]*$/.test(row)))
      return 'These could be finger numbers. Compare them with the frets above. Use Ignore only if the lines contain no music.';
    if(rows.length===1&&/\|-+3-+\|/.test(s))
      return 'If this marks a triplet above the strings, use Ignore for this guide alone. Keep it if 3 is a fret.';
    const labelled=rows.map(row=>row.match(/^\s*([a-g][#b]?)\s*\|/i)?.[1]);
    if(rows.length<count&&labelled.every(Boolean))
      return 'Found '+labelled.join(' ')+'. Check just above and below for a broken row or blank line. Copy missing strings from the original, including silent ones.';
    return 'Use Show and compare the group with the original. Remove blank lines between strings. Move comments above the group. Keep every string, including silent ones.';
  }
  if(/^Check the ending/.test(reason)){
    const tail=s.slice(column).trim().slice(0,32);
    if(tail)return 'Check “'+tail+'”. If it is an instruction, cut it and paste it above all '+count+' strings. Keep any frets in the row.';
  }
  if(/^Choose the tuning manually/.test(reason))
    return 'Check the printed pitches from low to high. Choose that tuning under Tuning, then preview again.';
  if(/^(Check the string names|String labels indicate|The tuning headers conflict)/.test(reason))
    return 'String rows run high to low. The Tuning menu lists them in reverse. Compare the lowest string with the header first. Separate parts if their tunings differ.';
  if(/^(Conflicting capo|Choose the capo)/.test(reason))
    return 'Compare the pasted header with the author’s instructions. Set Capo manually only if one position applies to the entire selection.';
  if(/^Unsupported mark “\^”/.test(reason))
    return 'Check what ^ means here. If it marks a bend, add “^ Bend” on a separate line for forms like 5^7. For two picked notes use 5-7.';
  if(/^No frets in this bar/.test(reason))
    return 'Check the previous bar for a held note. If nothing is picked here, keep the same width and use dashes for the silent bar. Do not enter the held fret again.';
  if(/^Fret [“s]/.test(reason)&&column!==undefined){
    const digits=s.slice(column,column+p.length);
    if(/^\d{2}$/.test(digits))return 'If these are separate notes, change '+digits+' to '+digits.split('').join('-')+' and remove a nearby dash to keep the next bar aligned.';
    return 'Compare the neighbouring pattern. For example, 1010 may mean 10-10 or 1-0-1-0. Check the other strings before deciding which notes land together.';
  }
  if(/^Check the harmonic/.test(reason))
    return 'Check the legend first. A natural harmonic at 7 sounds like fret 19 on that string. A normal fretted 7 sounds at fret 7.';
  if(/^Space inside/.test(reason))
    return 'For a gap between notes, replace each space with one dash. If a new passage starts here, align its opening | on every string.';
  if(/^Numbered bend/.test(reason))
    return 'Check the legend before changing the whole song. In 7b9 the pick starts on 7. For two separately picked notes write 7-9.';
  if(/bend|release/i.test(reason))
    return 'For a single picked note, keep its starting fret and replace the effect with dashes. For example, 7b9r7 becomes 7----. Check the return fret before editing.';
  if(/^Unsupported mark/.test(reason))
    return 'Check the symbol key. If the mark only changes how a note sounds, replace just that mark with a dash to keep the other strings lined up.';
}

// Only offer choices for rejected tokens, with the same printed width.
// The user decides the musical meaning before the strict reader runs again.
export function correctionChoices(lines,problems,count){
  let scope=0;
  const scopes=lines.map((s,i)=>{
    if(/^\s*(?:\[.+\]|(?:guitar|gtr|part|verse|chorus|bridge|solo|intro|outro|tuning|capo|legend)\b)/i.test(s))scope=i;
    return scope;
  });
  const byMark=new Map();
  for(const p of problems){
    const hint=repairHint(lines,p,count);
    if(hint)p.hint=hint;
    const {line,column}=p;
    if(column===undefined||line===undefined)continue;
    const s=lines[line],tail=s.slice(column);
    // Spend one trailing dash to separate two attacks. No downstream
    // fret or divider moves. Never offer a split through a technique.
    if(/^Fret (?:sequence )?“/.test(p.reason)&&/[-|]$/.test(s.slice(0,column))){
      const digits=tail.match(/^(\d{2,4})-(?=[-|])/i)?.[1];
      if(digits&&digits.length===p.length){
        const choices=[];
        for(let x=1;x<digits.length;x++){
          const pair=[digits.slice(0,x),digits.slice(x)];
          if(!pair.every(d=>/^([0-9]|1\d|2[0-4])$/.test(d)))continue;
          const value=pair.join('-');
          choices.push({label:'Split as '+value,value});
        }
        if(choices.length){
          p.correction={token:digits+'-',choices,spots:[{line,column}]};
          p.hint='If these are two attacks, use the following dash to separate them. Check which notes line up on the other strings.';
          continue;
        }
      }
    }
    if(/^Space inside/.test(p.reason)&&
        /[-|\d]$/.test(s.slice(0,column))&&/^ +(?=[-\d|])/.test(tail)){
      const gap=tail.match(/^ +/)[0];
      p.correction={token:gap,choices:[{label:'Use '+gap.length+' dash'+(gap.length===1?'':'es'),value:'-'.repeat(gap.length)}],spots:[{line,column}]};
      continue;
    }
    if(!/[-|]$/.test(s.slice(0,column)))continue;
    // A touch outside the supported harmonic set has no inferred pitch.
    // Offer the literal fret only as a deliberate player choice.
    const literal=tail.match(/^(?:&lt;|<)([1-9]|1\d|2[0-4])(?:&gt;|>)(?=[-|])/);
    if(literal&&/^Check the harmonic/.test(p.reason)&&!['5','7','12','19','24'].includes(literal[1])&&
        !lines.some(row=>/\b(?:harmonic|harmonics)\b/i.test(row))){
      p.correction={token:literal[0],choices:[{label:'Use ordinary fret '+literal[1],value:'-'+literal[1]+'-'}],spots:[{line,column}]};
      p.hint='Only use an ordinary fret if the brackets do not indicate a harmonic. Otherwise check the sounding pitch and edit manually.';
      continue;
    }
    const bracket=tail.match(/^(?:<(5|7|12)>|\[(5|7|12)\]|&lt;(5|7|12)&gt;)(?=[-|=])/);
    if(bracket&&/^Check the harmonic/.test(p.reason)){
      const fret=bracket[1]||bracket[2]||bracket[3];
      const sounding={5:'24',7:'19',12:'12'}[fret];
      const choices=[{label:'Play fret '+fret,value:'-'+fret+'-'}];
      if(sounding!==fret)choices.push({label:'Harmonic pitch '+sounding,value:'-'+sounding});
      p.correction={token:bracket[0],choices,spots:[{line,column}]};
      p.hint=sounding===fret?'The natural harmonic and fret 12 sound at the same pitch. Check for other meanings in the legend.':
        'If the legend says natural harmonic, touch fret '+fret+'. Practice uses fret '+sounding+' for its sounding pitch. Otherwise confirm a normal fret before editing.';
      continue;
    }
    if(/^Is this a repeat dot/.test(p.reason)&&/^o(?=[-|])/i.test(tail)){
      p.correction={token:tail[0],choices:[{label:'Play open string',value:'0'}],spots:[{line,column}]};
      continue;
    }
    const fret=tail.match(/^\(([0-9]|1\d|2[0-4])\)(?=[-|])/);
    const mute=tail.match(/^x(?=[-|])/i);
    const group=tail.match(/^\(\d+(?:-+\d+)+\)(?=[-|])/);
    const token=(fret||mute||group)?.[0];
    if(!token)continue;
    const key=scopes[line]+'/'+token;
    if(!byMark.has(key))byMark.set(key,[]);
    byMark.get(key).push(p);
  }
  for(const [key,list] of byMark){
    const token=key.split('/')[1],choices=[];
    if(token.startsWith('('))choices.push({label:'Play '+token.slice(1,-1),value:'-'+token.slice(1,-1)+'-'});
    choices.push({label:'No attack',value:'-'.repeat(token.length)});
    const spots=list.map(({line,column})=>({line,column}));
    for(const p of list)p.correction={token,choices,spots};
  }
}

export function applyCorrection(text,problem,index,all){
  const {token,choices,spots}=problem.correction;
  const lines=text.split('\n');
  for(const {line,column} of all?spots:[problem]){
    const s=lines[line];
    let i=0,x=0;
    while(i<s.length&&x<column)x+=s[i++]==='\t'?8-x%8:1;
    let end=i;
    if(!token.trim()){
      while(end<s.length&&x<column+token.length&&/[ \t]/.test(s[end]))x+=s[end++]==='\t'?8-x%8:1;
      if(x!==column+token.length)throw Error('Preview the edited text before applying this correction.');
    }else{
      end+=token.length;
      if(s.slice(i,end)!==token)throw Error('Preview the edited text before applying this correction.');
    }
    lines[line]=s.slice(0,i)+choices[index].value+s.slice(end);
  }
  return lines.join('\n');
}
