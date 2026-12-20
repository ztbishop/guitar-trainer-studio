// SPDX-License-Identifier: AGPL-3.0-or-later
// A file can list multiple complete arrangements at the top, then
// introduce a separate tuning partway through. Never let that setting
// silently change earlier music. A selected arrangement can still load.
export function arrangementBoundary(lines,start,end){
  const versions=new Set();
  let first=-1,setup=-1;
  for(let i=0;i<end;i++){
    const s=lines[i];
    const version=s.match(/^\s*(?:version|arrangement)\s+(\d+)\b/i);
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

export function checkCoverage(groups,layout,diagrams,problems,count){
  const covered=new Set(diagrams);
  for(const {line} of layout)for(let i=0;i<count;i++)covered.add(line+i);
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

// The original reader has already rejected these tokens. Only offer
// same-width alternatives. A neighbouring fret must never get joined.
export function correctionChoices(lines,problems){
  let scope=0;
  const scopes=lines.map((s,i)=>{
    if(/^\s*(?:\[.+\]|(?:guitar|gtr|part|verse|chorus|bridge|solo|intro|outro|tuning|capo|legend)\b)/i.test(s))scope=i;
    return scope;
  });
  const byMark=new Map();
  for(const p of problems){
    const {line,column}=p;
    if(column===undefined||line===undefined)continue;
    const s=lines[line],tail=s.slice(column);
    if(!/[-|]$/.test(s.slice(0,column)))continue;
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
    if(s.slice(i,i+token.length)!==token)throw Error('Preview the edited text before applying this correction.');
    lines[line]=s.slice(0,i)+choices[index].value+s.slice(i+token.length);
  }
  return lines.join('\n');
}
