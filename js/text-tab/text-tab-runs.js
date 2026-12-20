// SPDX-License-Identifier: AGPL-3.0-or-later
// Resolve packed fret numbers before grouping simultaneous attacks. Every
// inferred boundary retains a selectable source token and a review warning.
// A stack such as 000 over 222 is three strums. Keep legal frets such
// as 22 intact unless an invalid run at the same columns confirms it.
// Partial overlaps need independent evidence for the attack columns.
function compactFrets(tokens,repeated){
  const split=new Set();
  const pairs=tokens.filter(t=>/^[03-9]\d$/.test(t.digits));
  for(const t of tokens){
    const {x,end,digits}=t;
    // A short ascending figure starting open in an otherwise entirely
    // low passage. Retain ambiguous leading zeros in isolation for review.
    if(/^0[1-4][2-5][3-7]$/.test(digits)&&runsAreStepwise(digits)&&tokens.length>=12&&
        tokens.every(o=>o===t||o.digits.length===1&&+o.digits<=7&&(o.x>=end||o.end<=x))&&
        [...digits.slice(0,3)].every(d=>tokens.some(o=>o.row===t.row&&o.digits===d))){
      split.add(x);
      continue;
    }
    // A changing run such as 434342 has exactly one legal reading
    // within 0–24. Don't extend that inference to isolated pairs.
    if(digits.length>=4&&!digits.startsWith('0')&&!/^(\d)\1+$/.test(digits)&&!/1\d|2[0-4]/.test(digits)&&
        !tokens.some(o=>o!==t&&o.x<end&&o.end>x)){
      split.add(x);
      continue;
    }
    if(split.has(x)||!(/^[03-9]\d$/.test(digits)||/^(\d)\1{2,}$/.test(digits)))continue;
    const stack=tokens.filter(other=>other.x<end&&other.end>x);
    // A repeated, isolated run of 3s through 9s has just one legal
    // segmentation on a 24-fret instrument. Keep isolated typos blocked.
    if(/^([3-9])\1{3,}$/.test(digits)&&stack.length===1&&
        tokens.some(o=>o.row===t.row&&o!==t&&o.digits===digits)){
      split.add(x);
      continue;
    }
    const exact=stack.filter(o=>o.x===x&&o.end===end);
    // Strummed chords can enter in stages during a fade. Accept a
    // staggered stack only if no participating pair is a legal fret and
    // two strings share a complete run of three or more attacks.
    if(exact.length>=2&&digits.length>=3&&stack.every(o=>/^([3-9])\1+$/.test(o.digits))){
      for(const o of stack)split.add(o.x);
      continue;
    }
    if(/^0+$/.test(digits)&&stack.length>1&&stack.every(o=>o===t||o.digits.length===1)&&
        stack.filter(o=>o.x===end-1).length>=3){
      split.add(x);
      continue;
    }
    // A held row of open-string strums can span two shorter stacks.
    // Require at least three matching rows before sharing its columns.
    if(digits.length>=3&&exact.length>=3&&stack.every(o=>exact.includes(o)||/^0+$/.test(o.digits))&&
        exact.some(o=>/^([03-9])\1+$/.test(o.digits))&&
        exact.every(o=>/^(\d)\1+$/.test(o.digits)||/^(\d)\1{2,}(\d)\2{2,}$/.test(o.digits))){
      split.add(x);
      for(const o of stack)if(/^0+$/.test(o.digits))split.add(o.x);
      continue;
    }
    if(stack.length!==exact.length)continue;
    if(stack.length>1){
      if(!stack.every(o=>/^(\d)\1+$/.test(o.digits)))continue;
    }else{
      const sameRow=pairs.some(o=>o.row===t.row&&o!==t);
      const neighbour=tokens.some(o=>o.row===t.row&&o.digits.length===1&&digits.includes(o.digits)&&
        (Math.abs(o.end-x)<=2||Math.abs(o.x-end)<=2));
      // A run of zeros can only be open strings. Other long runs need
      // a matching neighbour. Even pairs of 11 or 22 remain ambiguous.
      if(!/^0+$/.test(digits)){
        // A repeated single-digit rhythm has a unique legal reading
        // when the same figure is written with separators in this bar.
        if(/^([3-9])\1{2,}$/.test(digits)&&tokens.some(o=>o.row===t.row&&o!==t&&o.digits===digits)&&
            tokens.filter(o=>o.row===t.row&&o.digits===digits[0]).length>=digits.length){
          split.add(x);
          continue;
        }
        if(digits.length>2&&(!neighbour||/^(?:11|22){2,}$/.test(digits)))continue;
        if(!sameRow&&!neighbour&&!repeated?.has(digits))continue;
      }
    }
    split.add(x);
  }
  return split;
}

function runsAreStepwise(digits){
  return [...digits].every((d,i)=>!i||d-digits[i-1]>=1&&d-digits[i-1]<=2);
}

// A string of muted attacks can show where a chord changes from one
// digit per fret to two. Require a full bar of these chords, two pitched
// strings, and a legal fret on every attack on every active string.
function mutedStrums(rows,source,start){
  const width=rows[0].length;
  const grid=source.map(r=>r[0].slice(start,start+width)).find((s,i)=>
    /^-+x{3,}(?:x-){2,}x+-+$/i.test(s)&&/^-+$/.test(rows[i]));
  if(!grid)return;
  const columns=Array.from(grid.matchAll(/x/gi),m=>m.index);
  const result=[];
  let active=0,wide=false;
  for(const [row,s] of rows.entries()){
    if(/^-+$/.test(s))continue;
    if(!/^-+$/.test(s.slice(0,columns[0])))return;
    active++;
    for(const [i,x] of columns.entries()){
      const cell=s.slice(x,columns[i+1]);
      if(!/^(?:[0-9]|1\d|2[0-4])-*$/.test(cell))return;
      const digits=cell.replace(/-+$/,'');
      if(digits.length===2)wide=true;
      result.push({row,x,end:x+digits.length,digits});
    }
  }
  if(active>=2&&wide)return result;
}

export function readRuns(rows,line,start,adjust,pairs,source){
  const runs=rows.flatMap((s,row)=>Array.from(s.matchAll(/\d+/g),m=>
    ({row,x:m.index,end:m.index+m[0].length,digits:m[0]})));
  if(runs.some(t=>t.digits.length>=8)){
    const grid=mutedStrums(rows,source,start);
    if(grid){
      for(const t of runs)if(t.digits.length>2)adjust(line+t.row,start+t.x,t.digits.length,
        'Matched the strums to the muted string. Check where two-digit frets begin.','warning');
      return grid;
    }
  }
  // Keep the original first-digit positions of repeated high frets.
  // An isolated 1010, or a stack of identical single digits, is
  // insufficient evidence. Look for a matching neighbour or pattern.
  const doubled=runs.filter(t=>/^(1\d|2[0-4])\1+$/.test(t.digits));
  const varied=doubled.filter(t=>t.digits[0]!==t.digits[1]);
  const pattern=new Set(varied.map(t=>t.digits.slice(0,2))).size>=2;
  // Equal counts of repeated single and double digits on the same
  // string, for example eight 9s followed by eight 13s.
  const transitions=new Set();
  for(const t of varied){
    const other=runs.find(u=>u.row===t.row&&u.end+1===t.x&&u.digits.length*2===t.digits.length&&
      /^([3-9])\1{3,}$/.test(u.digits));
    if(other&&!runs.some(u=>u.row!==t.row&&u.x<t.end&&u.end>other.x)){
      transitions.add(t);
      transitions.add(other);
    }
  }
  const tokens=runs.flatMap(t=>{
    // Two equal low digits before a pull-off, e.g. 55p4, cannot be a
    // single legal fret. Keep 11 and 22 intact.
    const pull=rows[t.row].slice(t.end).match(/^p(\d)(?!\d)/i);
    if(pull&&/^([3-9])\1$/.test(t.digits)&&+pull[1]<+t.digits[0]){
      adjust(line+t.row,start+t.x,2,'Separated the repeated fret before the pull-off. Check the attacks.','warning');
      return [...t.digits].map((digits,i)=>({row:t.row,x:t.x+i,end:t.x+i+1,digits}));
    }
    // Repeated open strings followed without spacing by a hammer-on.
    // Require both the open pattern and the starting fret elsewhere
    // on this row, so an isolated leading zero still needs correction.
    const lead=t.digits.match(/^(0+)([1-9]|1\d|2[0-4])$/);
    if(lead&&t.digits.length>2&&/^h\d/i.test(rows[t.row].slice(t.end))&&
        runs.some(u=>u.row===t.row&&u.digits===lead[2])&&runs.some(u=>u.row===t.row&&u.digits==='00')){
      adjust(line+t.row,start+t.x,t.digits.length,'Separated the open strings before the hammer-on. Check the attacks.','warning');
      return [...lead[1],lead[2]].map((digits,i)=>({row:t.row,x:t.x+i,end:t.x+i+digits.length,digits}));
    }
    if(/^([3-9])\1(?:0)$/.test(t.digits)&&rows[t.row].split(t.digits[0]+'-0').length>=3){
      adjust(line+t.row,start+t.x,3,'Matched the repeated fret and open string in this bar. Check the attacks.','warning');
      return Array.from(t.digits,(digits,i)=>({row:t.row,x:t.x+i,end:t.x+i+1,digits}));
    }
    if(transitions.has(t)&&!doubled.includes(t)){
      adjust(line+t.row,start+t.x,t.digits.length,'Matched the number of strums before the higher fret. Check the attacks.','warning');
      return Array.from(t.digits,(digits,i)=>({row:t.row,x:t.x+i,end:t.x+i+1,digits}));
    }
    if(!doubled.includes(t))return t;
    const fret=t.digits.slice(0,2);
    const nearby=runs.some(u=>u.row===t.row&&u.digits===fret&&
      (Math.abs(t.x-u.end)<=2||Math.abs(u.x-t.end)<=2));
    // A lower string with a single fret every other column gives a
    // stride for long ambiguous runs of 1s. Require the entire span.
    const stride=t.digits.length>=8&&rows.some((row,i)=>i!==t.row&&
      /^(?:(?:\d-)+|(?:-\d)+)$/.test(row.slice(t.x,t.end)));
    const repeatedStack=varied.some(u=>u!==t&&u.digits===t.digits&&u.row===t.row&&
      runs.some(v=>v.row===t.row&&v.digits===fret))&&
      doubled.some(u=>u.row!==t.row&&u.x===t.x&&u.end===t.end);
    // Compare 10,10 with 1,0,1,0 against a neighbouring string. Require
    // the same repeated chord twice with one partner per two columns.
    const partner=varied.includes(t)&&rows.some((row,i)=>{
      if(i===t.row)return false;
      const shape=row.slice(t.x,t.end);
      return /^(?:(\d)-(?:\1-)+|-(\d)(?:-\2)+)$/.test(shape)&&
        varied.some(u=>u!==t&&u.row===t.row&&u.digits===t.digits&&row.slice(u.x,u.end)===shape);
    });
    const spelled=source[t.row].writtenRuns?.has(t.digits);
    if(!nearby&&!pattern&&!stride&&!partner&&!spelled&&!transitions.has(t)&&!repeatedStack&&
        !varied.some(u=>u!==t&&u.x===t.x&&u.end===t.end))return t;
    if(runs.some(u=>u!==t&&u.x<t.end&&u.end>t.x&&u.digits.length>1&&
        (!doubled.includes(u)||u.x!==t.x||u.end!==t.end)))return t;
    adjust(line+t.row,start+t.x,t.digits.length,'Read repeated pairs as fret '+fret+'. Check the number of attacks.','warning');
    return Array.from({length:t.digits.length/2},(_,i)=>({row:t.row,x:t.x+i*2,end:t.x+i*2+2,digits:fret}));
  });
  const split=compactFrets(tokens,pairs);
  for(const t of tokens){
    const {row,x,digits}=t;
    const s=source[row];
    t.compact=split.has(x)||s.trills?.has(start+x)||s.doubleAttack?.has(start+x)||
      s.openFigure&&/^0[1-9]0$/.test(digits)||
      /^(0[2-9])\1{3,}0$/.test(digits)&&!tokens.some(o=>o.row!==row&&o.x<t.end&&o.end>x);
  }
  return tokens;
}
