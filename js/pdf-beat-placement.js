// Presentation only. The digital score supplies the order, pitches and clock.
// Look for evidence at those staff heights, never infer music from the page.
export function guitarNotePosition(midi) {
  // Sounding E3 is on the bottom line of guitar treble notation.
  const pc = midi % 12;
  const step = Math.floor(midi / 12) * 7 + [0,0,1,1,2,3,3,4,4,5,5,6][pc] - 30;
  return [1,3,6,8,10].includes(pc) ? {staff:0, step, alternate:step+1} : {staff:0, step};
}

// Sample a slanted oval at each possible horizontal center. Ignore horizontal
// staff and ledger lines. Compare the core and rim with the surrounding paper
// so both solid and hollow heads stand out more than stems or beams.
export function profile({pixels,width}, staff, step, first, size, scale=1) {
  const g = staff.gap, center = staff.bottom - step * g / 2;
  const samples = [[],[],[]];
  for (let y=Math.round(center-.82*g); y<=center+.82*g; y++) {
    const line = (y-staff.bottom)/g;
    if (Math.abs(line-Math.round(line)) < .115) continue;
    for (let u=Math.ceil(-.85*g); u<=.85*g; u++) {
      const dx=u/(scale*g), dy=(y-center)/(scale*g);
      const r=(dx/.61)**2 + ((dy+.26*dx)/.46)**2;
      const group=r<.28 ? 0 : r<.88 ? 1 : r>1.48 && r<2.28 ? 2 : -1;
      if (group>=0) samples[group].push(y*width+u);
    }
  }
  const values=new Float32Array(size);
  if (samples.some(s=>!s.length)) return values;
  function darkness(x, offsets) {
    let sum=0;
    for (let i=0;i<offsets.length;i++) sum+=pixels[x+offsets[i]];
    return 1-sum/(255*offsets.length);
  }
  for (let i=0;i<size;i++) {
    const x=first+i;
    const core=darkness(x,samples[0]), rim=darkness(x,samples[1]), outside=darkness(x,samples[2]);
    values[i]=Math.max(.36*core+.64*rim,.95*rim-.17*core)-.84*outside;
  }
  return values;
}

function candidates(notes, getRow, first, size) {
  const rows=notes.map(({staff,step,alternate})=>[
    getRow(staff,step), alternate==null ? null : getRow(staff,alternate)
  ]);
  if (rows.some(([primary])=>!primary)) return [];
  const values=new Float32Array(size);
  for (let x=0;x<size;x++) {
    let sum=0, best=0;
    for (const [primary,alternative] of rows) {
      const value=Math.max(primary[x], alternative ? alternative[x]-.045 : 0);
      sum+=value;
      best=Math.max(best,value);
    }
    // Chord heads may be staggered by a second.
    values[x]=.52*best+.48*sum/rows.length;
  }
  const peaks=[];
  for (let x=1;x<size-1;x++) {
    if (values[x]>.20 && values[x]>=values[x-1] && values[x]>values[x+1])
      peaks.push({x:first+x, confidence:values[x]});
  }
  return peaks;
}

// Pick one ordered path through the peaks. Engravers compress long notes,
// so rhythmic distance is only a soft preference. Never force a match.
function sequence(attacks, getRow, left, right, gap, inset) {
  const first=Math.ceil(left+.56*gap), size=Math.floor(right-.46*gap)-first+1;
  if (size<3 || size<(attacks.length-1)*gap) return null;
  const spans=attacks.map(({start},i)=>((attacks[i+1]?.start ?? 1)-start)**.57);
  const unit=(right-left-Math.min((right-left)*.45,inset))/spans.reduce((a,b)=>a+b,0);
  let prior;
  for (const [i,attack] of attacks.entries()) {
    const peaks=candidates(attack.notes,getRow,first,size);
    if (!peaks.length || peaks.length>100) return null;
    for (const p of peaks) {
      if (!prior) {
        p.score=p.confidence-.025*Math.min(12,Math.abs(p.x-left-inset)/gap);
        continue;
      }
      p.score=-Infinity;
      for (const from of prior) {
        if (p.x-from.x<gap*1.04) continue;
        const err=Math.log((p.x-from.x)/(spans[i-1]*unit));
        const score=from.score+p.confidence-.53*Math.min(2.5,err*err);
        if (score>p.score) { p.score=score; p.from=from; }
      }
    }
    prior=peaks;
  }
  let best=-Infinity, last;
  for (const p of prior) {
    const score=p.score-.17*Math.abs(Math.log((right-p.x)/(unit*spans.at(-1))));
    if (score>best) { best=score; last=p; }
  }
  const path=[];
  for (let p=last;p;p=p.from) path.push(p);
  if (path.length!==attacks.length || path.some(p=>p.confidence<.35) ||
      path.reduce((sum,p)=>sum+p.confidence,0)<.75*path.length) return null;
  return path.reverse();
}

// Without neighboring attacks, require several distinct tones at one x
// and a clear lead over any competing chord in the same measure.
function isolatedChord(notes,getRow,first,size,left,right,gap) {
  const rows=notes.map(({step,alternate})=>[step,alternate]
    .filter(s=>s!=null).map(s=>getRow(0,s)));
  if (rows.length<3 || rows.some(row=>row.some(p=>!p))) return null;
  const scores=[];
  let best=0, index;
  for (let i=0;i<size;i++) {
    const x=first+i;
    if (x<left+gap || x>right-gap) continue;
    let sum=0, strong=0;
    for (const row of rows) {
      const value=Math.max(row[0][i],row[1]?.[i] ?? 0);
      sum+=value;
      if (value>.45) strong++;
    }
    const score=sum/rows.length;
    scores.push({x,score});
    if (score>best && strong>=Math.max(3,Math.ceil(rows.length*2/3))) {
      best=score;
      index=x;
    }
  }
  if (best<.46 || scores.some(p=>Math.abs(p.x-index)>=gap && p.score>=best-.16)) return null;
  const center=index+.5-left, radius=.625*gap;
  return [{start:(center-radius)/(right-left),end:(center+radius)/(right-left)}];
}

// box is page-relative. Attacks use measure fractions and zero-based notation
// staff indices. A step is one diatonic step up from that staff's bottom line.
export function locateBeatStrips(page, box, attacks, staffCount=1) {
  if (!attacks?.length || attacks.length>64 || (attacks.length===1 && !attacks[0].verifiedChord) ||
      attacks.some(({start,notes},i)=>!(start>=0 && start<1) || (i && start<=attacks[i-1].start) ||
        !notes?.length || notes.length>24)) return null;
  const {pixels,width,height,staves}=page;
  const left=box.x*width, right=(box.x+box.w)*width;
  const notation=staves.filter(s=>s.lines===5 && s.top>=box.y*height-1 &&
    s.bottom<=(box.y+box.h)*height+1 && s.left<=left+s.gap*2 && s.right>=right-s.gap*2);
  if (notation.length!==staffCount || !notation.length) return null;
  const staff=notation[0], gap=staff.gap;
  if (notation.some(s=>s.gap<7 || s.gap>30 || Math.abs(s.gap-gap)>gap*.2)) return null;
  const first=Math.ceil(left+.56*gap), size=Math.floor(right-.46*gap)-first+1;
  if (first<gap || first+size+gap>=width || size<3) return null;
  const profiles=new Map();
  function getRow(index,step) {
    const s=notation[index];
    if (!s || !Number.isInteger(step) || step < -12 || step > 20) return null;
    const key=index+':'+step;
    if (profiles.has(key)) return profiles.get(key);
    const y=s.bottom-step*s.gap/2;
    // Do not sample other staves, including six-line TAB under the notation.
    if (y<s.gap || y>=height-s.gap ||
        staves.some(t=>t!==s && y+s.gap>=t.top && y-s.gap<=t.bottom)) return null;
    const values=profile(page,s,step,first,size);
    profiles.set(key,values);
    return values;
  }
  if (attacks.length===1) return isolatedChord(attacks[0].notes,getRow,first,size,left,right,gap);
  const inset=(Math.abs(staff.left-left)<1.5*gap?7.8:1.5)*gap;
  const path=sequence(attacks,getRow,left,right,gap,inset);
  if (!path) return null;

  // An unmatched head or implausible jump can signal a different arrangement.
  for (const values of profiles.values()) {
    for (let x=1;x<size-1;x++) {
      if (values[x]>.82 && values[x]>=values[x-1] && values[x]>values[x+1] &&
          path.every((p,i)=>Math.abs(p.x-first-x)>gap*(attacks[i].notes.length>1 || attacks[i].unison ? 1.7 : 1.25))) return null;
    }
  }
  for (let i=1;i<path.length;i++) {
    if (path[i].x-path[i-1].x>Math.max(6*gap,2.5*(right-left)*(attacks[i].start-attacks[i-1].start))) return null;
  }
  const last=path.at(-1).x;
  if (right-last>Math.max(8*gap,(right-left)*(1-attacks.at(-1).start)*1.7)) {
    // Wide blank space at the end of a system is fine if only staff lines remain.
    for (const s of notation) for (let y=s.top;y<=s.bottom;y++) {
      const line=(y-s.top)/s.gap;
      if (Math.abs(line-Math.round(line))<.18) continue;
      for (let x=Math.round(last+gap*2);x<right-gap;x++) if (pixels[y*width+x]<140) return null;
    }
  }
  return path.map(({x},i)=>{
    const lo=i ? (x+path[i-1].x)/2 : left, hi=i+1<path.length ? (x+path[i+1].x)/2 : right;
    const radius=Math.min(gap*.625,x-lo,hi-x);
    return {start:(x-radius-left)/(right-left),end:(x+radius-left)/(right-left)};
  });
}

// A standard head spans about 1.25 staff spaces. Keep widths relative to the
// full box so zooming or changing the current measure cannot shift a marker.
export function noteheadWidth(box,bar,page) {
  const staff=page?.staves.find(s=>s.lines===5 && s.top>=box.y*page.height-1 &&
    s.bottom<=(box.y+box.h)*page.height+1 && s.left<=box.x*page.width+2*s.gap &&
    s.right>=(box.x+box.w)*page.width-2*s.gap);
  if (staff?.gap>0) return 1.25*staff.gap/(page.width*box.w);
  if (bar?.pageWidth>0) return 12.5/(bar.pageWidth*box.w);
  return .01/box.w;
}

export function adjustedBeatStrip(width,match) {
  if (!match) return null;
  const x=match.x ?? (match.start+match.end)/2;
  const limit=match.x==null ? match.end-match.start : match.maxWidth ?? 1;
  const radius=Math.min(width/2,limit/2,x,1-x);
  return radius>0 ? {start:x-radius,end:x+radius} : null;
}

// Only a one-to-one run of printed rests between known boundaries is
// precise. Otherwise use the time between neighbouring notes. A full bar
// counts across the box even if it contains just one centred rest symbol.
export function restPosition({width,rests=[],strips},{start,end,rest},match) {
  const {progress,before,after,index,count}=rest;
  const margin=Math.min(.1,width/2);
  if (progress!=null) return {x:margin+(1-2*margin)*Math.max(0,Math.min(1,progress)),estimated:true};
  const prev=before && match(before), next=after && match(after);
  const center=head=>head.x ?? (head.start+head.end)/2;
  let left=prev ? center(prev) : 0, right=next ? center(next) : 1;
  let from=prev ? before.start : 0, to=next ? after.start : 1;
  if ((!before || prev && !prev.estimated) && (!after || next && !next.estimated)) {
    const candidates=rests.filter(x=>x>left+margin/2 && x<right-margin/2);
    if (candidates.length===count && candidates[index]!=null) return {x:candidates[index]};
  } else {
    // An unlocated tie can hold the previous note. Keep the estimate
    // inside the last verified heads even when its neighbours are missing.
    for (const [time,strip] of strips ?? []) {
      if (!strip || strip.estimated) continue;
      if (!prev && time<start && time>=from) {from=time;left=center(strip);}
      if (!next && time>=end && time<=to) {to=time;right=center(strip);}
    }
  }
  if (!(left<right && from<to)) return {x:(start+end)/2,estimated:true};
  const position=((start+end)/2-from)/(to-from);
  const x=left+(right-left)*position;
  const pad=Math.min(margin,(right-left)/4);
  return {x:Math.max(left+pad,Math.min(right-pad,x)),estimated:true};
}

// Keep a timing estimate compact, even for a whole note. Neighbouring
// matches give a better estimate for e.g. a muted stroke in a swung bar.
// Never feed the result back to the cursor, saved points or grading.
export function approximateBeatStrip({width,inset=0,strips},{start,end}) {
  let left=0, right=1, x0=inset, x1=1;
  for (const [time,strip] of strips ?? []) {
    if (!strip || strip.estimated) continue;
    const x=(strip.start+strip.end)/2;
    if (time<start && time>=left) {left=time;x0=x;}
    if (time>start && time<=right) {right=time;x1=x;}
  }
  const x=x1>x0 ? x0+(x1-x0)*(start-left)/(right-left) : inset+(1-inset)*start;
  const span=Math.min(width,(end-start)*(1-inset));
  const edge=Math.max(0,Math.min(1-span,x-span/2));
  return {start:edge,end:edge+span};
}
