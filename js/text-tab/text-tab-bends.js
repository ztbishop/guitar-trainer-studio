// SPDX-License-Identifier: AGPL-3.0-or-later
const blank=s=>'-'.repeat(s.length);

// Preserve the printed width and any intervening barline. Match whole
// frets so a bad release cannot become valid by matching its last digit.
export function readBends(body,marks,change){
  if(marks.underscoreHold&&marks.bend)
    body=body.replace(/(?<!\d)([0-9]|1\d|2[0-3])_{2,}b([1-9]|1\d|2[0-4])(?=[-|]|$)/gi,(s,a,b,x)=>{
      if(+b<=+a)return s;
      marks.bent=true;
      change(x,s,'Held the attack before bending to fret '+b+'. Check the timing.','warning');
      return a+blank(s.slice(a.length));
    });
  // A matching return supplies evidence for the bend even when the
  // destination alone is in parentheses. Never consume a different fret.
  body=body.replace(/(?<!\d)(\d{1,2})b\((\d{1,2})\)r\1(?!\d)/gi,(s,a,b,x)=>{
    if(+b<=+a||+b>24||String(+b)!==b||String(+a)!==a)return s;
    marks.bent=true;
    change(x,s,'Matched a parenthesized bend destination and release. Check for a second pick.','warning');
    return a+blank(s.slice(a.length));
  });
  if(marks.caret)body=body.replace(/(?<!\d)(\d{1,2})\^(\d{1,2})(?!\d)/g,(s,a,b,x)=>{
    if(+b<=+a||+b>24||String(+b)!==b||String(+a)!==a)return s;
    marks.bent=true;
    change(x,s,'Used the starting fret of the bend indicated by the caret key. Check the target.','warning');
    return a+blank(s.slice(a.length));
  });
  // Two forms of the same rising bend in one string can corroborate
  // each other. Keep the divider and make each mark separately editable.
  if(!marks.bend){
    const spaced=new Set(),across=new Set();
    const pattern=/(?<!\d)(\d{1,2})(-b-|\|b)(\d{1,2})(?=-*~)/gi;
    for(const [,a,mark,b] of body.matchAll(pattern)){
      if(+a<+b&&+b<=24&&String(+b)===b)(mark[0]==='|'?across:spaced).add(a+'b'+b);
    }
    if(across.size&&spaced.size)body=body.replace(pattern,(s,a,mark,b,x)=>{
      if(!across.has(a+'b'+b)||!spaced.has(a+'b'+b))return s;
      marks.bent=true;
      change(x,s,'Used the matching bend across the divider. Check the starting fret.','warning');
      return a+mark.replace(/b/i,'-')+blank(b);
    });
  }
  if(!marks.bend&&marks.repeatedBends.size){
    body=body.replace(/(?<!\d)(\d{1,2})b(\d{1,2})(?=p\d|[-|]|$)/gi,(all,a,b,x)=>{
      const returned=b.length===2&&b[1]===a&&+b>24;
      if(!marks.repeatedBends.has(a+'b'+(returned?b[0]:b)))return all;
      marks.bent=true;
      change(x,all,'Read the repeated upward b pattern as a bend. Check the starting fret and return.','warning');
      return a+blank(all.slice(a.length));
    });
  }
  if(marks.bendRelease)body=body.replace(/(?<=\d)br(?![\db(])/gi,(all,x)=>{
    marks.bent=true;
    change(x,all,'Kept the starting fret of a bend and release.');
    return blank(all);
  });
  if(!marks.bend)return body;
  if(marks.release)body=body.replace(/(?<!\d)(\d{1,2})b(\d{1,2})r\1b-*\|-*r\1(?=-|\||$)/gi,(s,a,b,x)=>{
    if(+b<=+a||+b>24||String(+b)!==b)return s;
    marks.bent=true;
    change(x,s,'Kept one attack for a bend, return and second bend across the barline. Check both releases.','warning');
    return a+s.slice(a.length).replace(/[^|]/g,'-');
  });
  if(marks.release)body=body.replace(/(?<!\d)(\d{1,2})(?:b(\d{1,2})r\1)b\2r\1(?!\d)/gi,(s,a,b,x)=>{
    if(+b<=+a||+b>24||String(+b)!==b)return s;
    marks.bent=true;
    change(x,s,'Used one starting pitch for the repeated bend and release. Check for a second pick.','warning');
    return a+blank(s.slice(a.length));
  });
  if(marks.numberedPrebend)body=body.replace(/(?<!\d)(\d{1,2})pb(\d{1,2})(?=-|=|$|\|)/gi,
    (s,a,b,x)=>{
      if(+b<=+a||+b>24||String(+b)!==b||/^[=-]*r/i.test(body.slice(x+s.length)))return s;
      marks.bent=true;
      change(x,s,'Kept the starting fret of the labelled pre-bend. Check the sounding pitch.','warning');
      return a+blank(s.slice(a.length));
    });
  // Repeated bend marks and vibrato before the destination describe
  // one attack. An unnumbered r releases it. Keep a numbered mismatch
  // for the strict return checks below.
  body=body.replace(/(?<!\d)(\d{1,2})(b{2,}|~+b|b)(\d{1,2})(r(?=-|$|\|))?(?!\d)/gi,
    (all,start,b,target,release,x)=>{
      const tail=body.slice(x+all.length);
      if(b.length===1&&!release||release&&!marks.release||+target<=+start||+target>24||
         String(+target)!==target||/^[~=-]*r/i.test(tail))return all;
      if(release&&/^[-~]+(?:\d|\()/.test(tail)&&
          (!marks.repeatedBends.has(start+'b'+target)||tail.match(/^-+(\d+)[bhp]/i)?.[1]!==start))return all;
      marks.bent=true;
      change(x,all,'Kept the starting fret for the marked bend. Check the release and duration.','warning');
      return start+blank(all.slice(start.length));
    });
  // A matching held pitch can be restated in parentheses at the bend
  // or just before a release. Retain the original attack and barline.
  const oneBend=(all,start,x)=>{
    marks.bent=true;
    change(x,all,'Kept one starting attack for the marked bend and return. Check the timing.');
    return start+all.slice(start.length).replace(/[^|]/g,'-');
  };
  if(marks.rb)body=body.replace(/(?<!\d)(\d+)b\((\d+)\)-r\1(?:b\(\2\)-r\1)+(?!\d)/gi,
    (s,a,b,x)=>+b>+a&&+b<=24&&String(+b)===b?oneBend(s,a,x):s);
  if(marks.ghost){
    if(marks.release)body=body.replace(/(?<!\d)(\d+)b[~-]+\(\1\)[~-]*r\1(?!\d)/gi,oneBend);
    body=body.replace(/(?<!\d)(\d+)b\(\1\)(?!r)/gi,oneBend);
    body=body.replace(/(?<!\d)(\d+)-+\(\1\)b\((\d+)\)/gi,
      (s,a,b,x)=>+b>+a&&+b<=24?oneBend(s,a,x):s);
  }
  body=body.replace(/(?<!\d)(\d+)b(\d+)-+\2b\1(?!\d)/gi,
    (s,a,b,x)=>+b>+a&&+b<=24&&String(+b)===b?oneBend(s,a,x):s);
  body=body.replace(/(?<!\d)(\d+)-+b(\d+)(?=-)/gi,
    (s,a,b,x)=>+b>+a&&+b<=24&&String(+b)===b?oneBend(s,a,x):s);
  if(marks.release){
    if(marks.fingeringD)body=body.replace(/(?<!\d)(\d{1,2})b\((\d{1,2})\)(-+)(\d{1,2})(-+d-+\(\2\)r\1)(?!\d)/gi,
      (s,a,b,gap,played,back,x)=>{
        if(+b<=+a||+b>24||String(+b)!==b)return s;
        marks.bent=true;
        change(x,s,'Kept the intervening fret during the bend. Check the fingering and release.','warning');
        return a+blank('b('+b+')')+gap+played+blank(back);
      });
    body=body.replace(/(?<!\d)(\d{1,2})(?:-b\((\d{1,2})\)|b\((\d{1,2})\)r)(?=-|$|\|)/gi,
      (s,a,b,c,x)=>+(b||c)>+a&&+(b||c)<=24&&String(+(b||c))===(b||c)&&
        !/^-[0-9(]/.test(body.slice(x+s.length))?oneBend(s,a,x):s);
    body=body.replace(/(?<!\d)(\d{1,2})b(\d{1,2})\^r\1b(\d{1,2})(?!\d)/gi,
      (s,a,b,c,x)=>+b>+a&&+c>+a&&+b<=24&&+c<=24?oneBend(s,a,x):s);
    body=body.replace(/(?<!\d)(\d{1,2})b(\d{1,2})[~-]+\(\2\)r\1(?!\d)/gi,
      (s,a,b,x)=>+b>+a&&+b<=24?oneBend(s,a,x):s);
    body=body.replace(/(?<!\d)(\d{1,2})-b(\d{1,2})r\1(?!\d)/gi,
      (s,a,b,x)=>+b>+a&&+b<=24?oneBend(s,a,x):s);
    body=body.replace(/(?<!\d)(\d+)b(\d+)-+b\2r\1(?!\d)/gi,
      (s,a,b,x)=>+b>+a&&+b<=24&&String(+b)===b?oneBend(s,a,x):s);
    body=body.replace(/(?<!\d)(\d+)b(\d+)(?:-+\(\2\)r\1|-+\2-*\|r\1|r\1-+b\2r\1|-+r-+pb\2-r-\1|-+r\1b\2r\1)(?!\d)/gi,
      (s,a,b,x)=>+b>+a&&+b<=24&&String(+b)===b?oneBend(s,a,x):s);
    body=body.replace(/(?<!\d)(\d{2})b(\d{2})\1r(?!\d)/gi,
      (s,a,b,x)=>+b>+a&&+b<=24?oneBend(s,a,x):s);
    body=body.replace(/(?<!\d)(\d+)-+(\d+)-+r-+\1(?!\d)/gi,(s,a,b,x)=>{
      if(+b<=+a||+b>24)return s;
      change(x,s,'Kept both printed attacks and treated the release as a return to the first fret.');
      return s.replace(/r-+\d+$/i,blank);
    });
    if(marks.prebend)body=body.replace(/(?<=^-*)r(?=(\d+p\d+))/i,(s,phrase,x)=>{
      if(!marks.returns.has(phrase.toLowerCase()))return s;
      change(x,s,'Matched the pre-bend pull-off elsewhere on the sheet. Check the release fret.');
      return blank(s);
    });
  }
  // A parenthesized destination belongs to the bend, even if the sheet
  // also has a ghost-note legend. Validate before removing any parentheses.
  body=body.replace(/(?<!\d)(\d+)p?b(\(\d+\)|\d+)(?:[~=-]*r[~=-]*(\(\d+\)|\d+))?/gi,
    (all,start,to,back,x)=>{
      if(!all.includes('(')&&!/r[~=-]/i.test(all)&&!(marks.impliedBends&&/pb/i.test(all)))return all;
      const target=to.replace(/[()]/g,'');
      if(+target<=+start||+target>24||target!==String(+target)||
        back&&(!marks.release&&!back.startsWith('(')||back.replace(/[()]/g,'')!==start))return all;
      marks.bent=true;
      change(x,all,'Kept the starting fret of the bend. Check the destination and return.');
      return start+blank(all.slice(start.length));
    });
  if(marks.ghost)body=body.replace(/(?<!\d)(\d+)b[~-]*r(?=\|\(\1\))/gi,(all,start,x)=>{
    marks.bent=true;
    change(x,all,'Released back to the same marked fret across the barline.');
    return start+blank(all.slice(start.length));
  });
  if(marks.release){
    if(marks.rebend)body=body.replace(/(?<!\d)(\d+)brb\(\1\)r(?!\d)/gi,(all,start,x)=>{
      marks.bent=true;
      change(x,all,'Play the bend and repeated release from the same starting fret.');
      return start+blank(all.slice(start.length));
    });
    body=body.replace(/(?<!\d)(\d+)(?:-+b-+\d+[~-]*(?:\|[~-]*)?r-+\1(?!\d))+/gi,(all,start,x)=>{
      for(const [,target] of all.matchAll(/b-+(\d+)/gi))
        if(+target<=+start||+target>24||target!==String(+target))return all;
      marks.bent=true;
      change(x,all,'Play the starting fret once for the bend and return.');
      return start+all.slice(start.length).replace(/[^|]/g,'-');
    });
    // In a held bend the writer may repeat the bent pitch immediately
    // before the matching release. Never consume a different fret.
    body=body.replace(/(?<!\d)(\d+)b(\d+)[~-]+\2r\1(?!\d)/gi,(all,start,target,x)=>{
      if(+target<=+start||+target>24||target!==String(+target))return all;
      marks.bent=true;
      change(x,all,'Treated the repeated bend destination and return as one bend.');
      return start+blank(all.slice(start.length));
    });
    body=body.replace(/(?<!\d)(\d+)b(?:[~-]+\1(?!\d))*[~-]*r(\d+)?/gi,(all,start,release,x)=>{
      if(release&&release!==start)return all;
      marks.bent=true;
      change(x,all,'Kept the starting fret and repeated attacks, without an extra release note.');
      return all.slice(0,all.toLowerCase().lastIndexOf('r')).replace(/b/i,'-')+blank('r'+(release||''));
    });
  }
  // An unnumbered release after intervening attacks can qualify
  // the last printed fret. Never consume a numbered return here.
  if(marks.release)body=body.replace(/(?<=\d)r(?=-|$|\|)/gi,(s,x)=>{
    const bar=body.slice(body.lastIndexOf('|',x)+1,x);
    if(!/\db\d{0,2}-+(?:\d{1,2}-+)*\d{1,2}$/i.test(bar))return s;
    change(x,s,'Kept the fret before the unnumbered release. Check the pitch and attack.','warning');
    return '-';
  });
  return body.replace(/(\d+)((?:b\d+)+(?:[~-]*(?:\|[~-]*)?r(\d+))?)/gi,
    (all,start,tail,release,offset)=>{
      const steps=Array.from(tail.matchAll(/b(\d+)/gi),m=>m[1]);
      const target=steps[0];
      if(+target<+start||+target>24||target!==String(+target)||
        target===start&&(steps.length!==1||release)||
        steps.some((step,i)=>step!==(i%2?start:target))||
        release&&(!marks.release||release!==start||steps.length%2===0))return all;
      marks.bent=true;
      if(target===start)change(offset,all,'The same fret appears on both sides of b. Used one attack. If picked twice, replace b with a dash.','warning');
      else change(offset,all,'Play the starting fret once for the bend.');
      return start+tail.replace(/[^|]/g,'-');
    });
}
