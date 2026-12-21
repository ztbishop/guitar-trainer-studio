// SPDX-License-Identifier: AGPL-3.0-or-later
// Expand complete columns, never just one row. A separator cannot cut
// through a chord's other fret or a technique on another string.
function separate(rows,cuts){
  return rows.map(row=>cuts.reduceRight((s,x)=>s.slice(0,x)+'-'+s.slice(x),row));
}

// The same note or chord bookends a run of doubled strokes.
// Require an impossible fret per stroke on top. A lower 22 can
// only split with the matching pattern across the entire bar.
export function spacedChords(rows){
  if(rows.length!==6||rows.some(s=>s.length>180))return;
  const cuts=[];
  for(const m of rows[0].matchAll(/\|(-[3-9](?:--[3-9]{2}){2,}--[3-9])(?=\|)/g)){
    const left=m.index+1,right=left+m[1].length;
    const next=[...m[1].matchAll(/\d\d/g)].map(pair=>left+pair.index+1);
    if(rows.every(s=>/^-([0-9])(?:--\1\1){2,}--\1$/.test(s.slice(left,right))||
        next.every(x=>/^(?:[-=][-=\d]|\d[-=])$/.test(s.slice(x-1,x+1)))))
      cuts.push(...next);
  }
  if(cuts.length)return rows.map(row=>cuts.reduceRight((s,x)=>s.slice(0,x)+(s[x-1]==='='&&s[x]!=='-'?'=':'-')+s.slice(x),row));
}

// Standard octave shapes on G and A have a two-fret offset. Require
// a muted D at the start of every pair, and literal digits on both
// strings. Never supply a missing digit from the other string.
export function spacedOctaves(rows){
  if(rows.map(row=>row[0]).join('').toUpperCase()!=='EBGDAD')return;
  const cuts=[];
  for(const m of rows[2].matchAll(/(?<!\d)\d{3,10}(?!\d)/g)){
    const x=m.index,end=x+m[0].length;
    if(![0,1,5].every(i=>/^-+$/.test(rows[i].slice(x,end))))return;
    const muted=rows[3].slice(x,end);
    if(!/^x(?:-x)+-?$/i.test(muted))return;
    for(let j=x;j<end;j+=2){
      const hi=rows[2].slice(j,Math.min(end,j+2)),lo=rows[4].slice(j,Math.min(end,j+2)).replace(/-$/,'');
      if(!/^\d{1,2}$/.test(lo)||+hi!==+lo+2||+hi>24)return;
      if(j>x)cuts.push(j);
    }
  }
  if(cuts.length)return separate(rows,cuts);
}

// The printed final variation is an extra example, not a repeat order.
// Keep all pitches and offer it as a separate practice bar only by choice.
export function alternateEnding(rows){
  if(rows.length!==6)return;
  const x=rows[0].lastIndexOf('|')+1;
  if(x<2||!rows.every(s=>s.lastIndexOf('|')===x-1))return;
  const tails=rows.map(s=>s.slice(x).trimEnd());
  const guide=tails[3].match(/^but last time play +(-*x(?:-+x)+)$/i);
  if(!guide||!/^instead of last two chords$/i.test(tails[5].trim())||tails[0]||tails[1])return;
  const offset=tails[3].length-guide[1].length;
  const high=tails[2].slice(offset),low=tails[4].slice(offset);
  if(![2,4].every(i=>!tails[i].slice(0,offset).trim())||!/^(\d{1,2}-+)+\d{1,2}~?$/.test(high)||
      !/^(\d{1,2}-+)+\d{1,2}~?$/.test(low)||high.length!==low.length||guide[1].length>high.length)return;
  return rows.map((row,i)=>row.slice(0,x)+([,,high,guide[1],low][i]||'').padEnd(high.length,'-')+'|');
}

export function spacingChoice(rows,guide,nonuplet){
  if(rows.length!==6||rows.some(s=>s.length>180))return;
  const bars=s=>[...s.matchAll(/\|/g)].map(m=>m.index).join(',');
  const layout=bars(rows[0]);
  if(!layout||!rows.every(s=>bars(s)===layout))return;
  const runs=rows.flatMap((s,i)=>[...s.matchAll(/\d+/g)].map(m=>({i,x:m.index,n:m[0]})));
  const returns=runs.filter(({i,x,n})=>n.length===3&&n.endsWith(rows[i][x-2])&&rows[i][x-1]==='/'&&
    +n.slice(0,2)<=24&&+n.slice(0,2)>+n[2]&&rows[i][x+3]==='~'&&
    rows.every((s,j)=>i===j||s.slice(x,x+3)==='---'));
  if(returns.length&&returns.every(r=>r.i===returns[0].i&&r.n===returns[0].n)){
    const n=returns[0].n;
    return {title:'Review the slide to '+n.slice(0,2)+' and back to '+n[2],
      hint:'Confirm the final digit is a return to the original fret. Practice uses a new attack there.',
      after:separate(rows,returns.map(r=>r.x+2)),recommend:false};
  }
  // A bracket over a descending scale can cover just the tail. Split
  // all strings in the staircase together, including legal 10 or 20.
  const bracket=nonuplet&&guide?.match(/\|-+9-+\|\s*$/);
  if(bracket&&rows.map(s=>s.slice(0,2)).join('').toUpperCase()==='E|B|G|D|A|E|'){
    const end=rows[0].lastIndexOf('|');
    const chain=runs.filter(r=>r.x>=bracket.index-5&&r.x<end);
    const open=[64,59,55,50,45,40];
    let last=Infinity;
    const cuts=[];
    const scale=chain.length>=4&&chain[0].x<=bracket.index&&chain.at(-1).x+chain.at(-1).n.length===end&&
      chain.every(({i,x,n},k)=>{
        const prev=chain[k-1];
        if(prev&&(prev.i+1!==i||prev.x+prev.n.length!==x))return false;
        if(!/^[1-4]{1,2}0$/.test(n)||!rows.every((s,j)=>i===j||/^[-=]+$/.test(s.slice(x,x+n.length))))return false;
        for(let j=0;j<n.length;j++){
          const pitch=open[i]+Number(n[j]);
          if(pitch>=last||last!==Infinity&&last-pitch>3)return false;
          last=pitch;
          if(j)cuts.push(x+j);
        }
        return true;
      });
    if(scale&&end-chain[0].x>=9)return {title:'Separate the descending run',
      hint:'Check each step down to an open string under the nonuplet. This reads 10 as 1 then 0, and 20 as 2 then 0.',
      after:separate(rows,cuts),recommend:true};
  }
  // An odd number of ones over four octave shapes leaves the last
  // attack uncertain. Keep the literal final 1 unless corrected by hand.
  for(const {i,x,n} of runs){
    if(n!=='1111111'||rows[i][x+7]!=='-'||rows[i+1]?.slice(x,x+8)!=='x-x-x-x-'||
        rows[i+2]?.slice(x,x+8)!=='9-9-9-9-'||
        !rows.every((s,j)=>j>=i&&j<=i+2||/^-{8}$/.test(s.slice(x,x+8))))continue;
    return {octave:true,title:'Check the last octave shape',hint:'The printed digits give 11, 11, 11, 1. If the last fret should also be 11, edit it after splitting.',
      after:separate(rows,[x+2,x+4,x+6]),recommend:false};
  }
  const crowded=runs.filter(({n})=>n.length>=3||/^0\d$/.test(n)||+n>24);
  if(!crowded.length)return;
  const cuts=[];
  for(const {i,x,n} of crowded){
    if(!/^[0-9]{2,5}$/.test(n)||!/^[-|]$/.test(rows[i][x-1])||
        !/^[-=|]$/.test(rows[i][x+n.length]))return;
    for(let j=1;j<n.length;j++){
      if(!rows.every((s,k)=>i===k||/^[-=]$/.test(s[x+j-1])||/^[-=]$/.test(s[x+j])))return;
      cuts.push(x+j);
    }
  }
  if(cuts.length!==new Set(cuts).size)return;
  const label=crowded.map(r=>r.n).join(', ');
  return {title:'Separate '+label+' into single frets',
    hint:'Check each digit against the music. Every digit becomes a separate note, including any leading open string. Check the shifted rhythm.',
    after:separate(rows,cuts.sort((a,b)=>a-b)),recommend:false};
}
