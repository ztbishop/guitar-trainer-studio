// SPDX-License-Identifier: AGPL-3.0-or-later
// Evidence for shorthand comes from the sheet, never a title or artist.
export function notationKey(lines){
  const key=lines.filter(s=>!s.includes('---')).join('\n');
  const music=lines.filter(s=>s.length<=150&&/^\s*(?:[a-h][#b]?)?\|.*\d.*(?:\||:\s*$)/i.test(s));
  const pairs=new Map(),slideStarts=new Set();
  const bends=new Map();
  let repeatedGroups=0,mutedStrums=0;
  for(const s of music){
    if(/(\d+)-*\(\1-\1\)/.test(s))repeatedGroups++;
    if(/-x-/i.test(s))mutedStrums++;
    for(const [,a,b] of s.matchAll(/(?<!\d)([3-9])-(\d)\/(?=\d)/g))slideStarts.add(a+b);
    for(const [,from,to] of s.matchAll(/(?<!\d)(\d{1,2})b(\d{1,2})(?!\d)/gi)){
      if(+to<=+from||+to>24||+to-+from>2||String(+to)!==to)continue;
      const token=from+'b'+to;
      bends.set(token,(bends.get(token)||0)+1);
    }
    for(const [pair] of s.matchAll(/(?<!\d)[3-9]\d(?!\d)/g))
      pairs.set(pair,(pairs.get(pair)||0)+1);
  }
  const matchedReturns=music.filter(s=>/(?<!\d)(\d{1,2})b\d{1,2}r\1(?!\d)/i.test(s)).length;
  const pullOffs=new Map();
  if(/^\s*\|?\s*p\s*[-=: ]\s*pull[- ]off\b/im.test(key)){
    for(const s of music)for(const [token,a,b] of s.matchAll(/(?<!\d)(\d{1,2})p\((\d{1,2})\)/gi)){
      if(+a>+b&&+a<=24)pullOffs.set(token,(pullOffs.get(token)||0)+1);
    }
  }
  return {
    pullOffs,
    writtenRuns:new Set(Array.from(key.matchAll(/(?<!\d)(1\d|2[0-4])(?:-\1){2,}(?!\d)/g),m=>m[0].replaceAll('-',''))),
    diveD:/^\s*\(D\)\s*=\s*dive bomb\b/im.test(key),
    fingeringD:/^\s*d\s*=\s*digita[cç][aã]o\b/im.test(key),
    implicitReturns:matchedReturns>=3&&bends.size>=2,
    restHash:/^\s*#\s*[-=:]\s*rest\b/im.test(key),
    numberedPrebend:/^\s*\|?\s*pb\s+pre-?bend\b/im.test(key),
    bendStarts:new Set([...bends.keys()].map(s=>s.split('b')[0])),
    repeatedTriples:new Set(music.flatMap(s=>Array.from(s.matchAll(/(?<!\d)([3-9])\1\1(?!\d)/g),m=>m[0]))).size>=3,
    sustainKey:/^\s*=\s*[-:]\s*hold note\b/im.test(key),
    arrowSlide:/<<\s+means slide\b/i.test(lines.join('\n')),
    tappedKey:/^\s*n\(n\)\s*-\s*tapped harmonic\b/im.test(key),
    pinchKey:/^\s*\|?\s*\[n\]\s+(?:-\s*)?art[i]?ficial harmonic\b/im.test(key),
    quarterBends:new Set(music.flatMap(s=>Array.from(s.matchAll(/(?<!\d)(\d{1,2})b\(1\/4\)/gi),m=>m[1]))),
    mutedSlash:/^\s*x\s*-\s*on rhythm slash represents muted slash/im.test(key),
    barTie:/^\s*\|?\s*=\s+tie note to (?:the )?next measure\b/im.test(key),
    exampleBend:/^\s*\|?\s*\d{1,2}b(?:\d{1,2}|\(\d{1,2}\))?\s*=\s*(?:full )?bend\b/im.test(key),
    whammyDip:/whammy dip \(WD\)\s*=\s*dive bomb/i.test(key),
    nh:/^\s*NH\s*=\s*natural harmonic\b/im.test(key),
    trailingSlide:/^\s*(?:&gt;|>)\s*=\s*play string.*slide\b/im.test(key),
    tiedRhythm:/^\s*\+\s*-\s*note tied to previous/im.test(key),
    sizedBends:new Set(Array.from(key.matchAll(/^[ \t]*\|?[ \t]*(fhb|fb|hb)[ \t]+[^\n]*\bbend\b/gim),m=>m[1].toLowerCase())),
    damped:/^\s*\|?\s*x\s+play ['"]?note['"]? with heavy damping\b/im.test(key),
    bendAbbreviations:music.filter(s=>/\dfb~*fr/i.test(s)).length>=2&&music.some(s=>/\dhb/i.test(s)),
    muteRuns:lines.filter(s=>/^[a-g][|-].*xx.*\|/i.test(s)).length>=3&&
      lines.some(s=>/^[a-g][|-].*xx\d.*\|/i.test(s)),
    repeatKey:/^\s*\|\|o\s*-\s*repeat start\b/im.test(key)&&/^\s*o\|\|\s*-\s*repeat end\b/im.test(key),
    repeatedBends:new Set([...bends].filter(([,n])=>n>=3||n>=2&&[...bends.values()].some(count=>count>=3)).map(([s])=>s)),
    bendVibrato:music.filter(s=>/\db~+r(?=-|$)/i.test(s)).length>=2,
    repeatedPickup:music.filter(s=>/\((\d{1,2})\)-+\1b(?=-)/i.test(s)).length>=2,
    hammerCaret:/^\s*\^\s*=\s*(?:hammer\/pull|pull-off or hammer-on)\b/im.test(key),
    plusTie:/^If a '\+' sign appears after a note then that note is tied to \(held on to\) the\s+next note\.\s*$/im.test(key),
    graceFret:/^\s*\(0\)\s*=\s*grace note\s*$/im.test(key),
    pickSlide:/^\s*x\\\s*=\s*pick slide\b/im.test(key),
    percussive:/^\s*x\s*=\s*hit string for percussive\b/im.test(key),
    explainedRest:/^ *-+R-+ +rest\b/im.test(key),
    explainedHold:/^ *-+(\d{1,2})\(\1\)-+ .*second note sustained\b/im.test(key),
    explainedBend:/^ *-+\d{1,2}b\d{1,2}-+ +bend\b/im.test(key),
    dotPalm:/^\s*\.\s*=\s*palm mute\b/im.test(key),
    trill:/^\s*TR\s*=\s*trill\b/im.test(key),
    pinchPH:/\bPH\s*=\s*pinch harmonic\b/i.test(key),
    bendSize:/^\s*B\s*=\s*bend\s*\(assume\b/im.test(key),
    caretVibrato:/^\s*\^\^+\s*=\s*vibrato\b/im.test(key),
    doubleCaret:music.filter(s=>/\d\^\^/.test(s)).length>=3,
    muteFrets:music.filter(s=>/(?<!\d)(\d{1,2})-X\1(?!\d)/i.test(s)).length>=3,
    caret:/^\s*\|?\s*\^\s*(?:=|-)?\s*bend\b/im.test(key),
    pinchStar:/^\s*\|?\s*\*\s*[-:=]?\s*pinch harmonics?\b/im.test(key),
    optionalBass:/\(#\).*\bplayed by bass\b.*optionally/i.test(key),
    starredEnding:/^\s*\*\s*not played before\b/im.test(key),
    strumBraces:music.some(s=>/\^\d+\{/.test(s))&&music.some(s=>/v\d+\{/.test(s)),
    rb:/^\s*\|?\s*rb\s+release bend\b/im.test(key),
    sl:/^\s*\|?\s*sl\s+slide\b/im.test(key),
    grace:/^\s*\|?\s*g\s*(?:=|-)?\s*grace note\b/im.test(key),
    octaveTouch:/\bn\(n\)\s+A\.?H\.?\s*\(lower fret\s*\(higher fret\)\)/i.test(key),
    touches:new Set(music.flatMap(s=>s.match(/\d{1,2}\(\d{2}\)/g)||[])),
    repeatCounts:new Set(lines.flatMap(s=>s.match(/\|\s*\(?(x\d+)\)?\s*$/i)?.[1]?.toLowerCase()||[])),
    bassThumb:music.filter(s=>/^E\|.*\|T\d/.test(s)).length>=2,
    optional:/^\s*\|?\s*\(\s*n?\s*\)\s+optional note/im.test(key),
    bracketRepeat:/\bplay notes? in brackets.*(?:2nd|second) time/i.test(key),
    palmBraces:/\}\d+\{\s+is palm mute/i.test(key),
    tremolo:/^\s*tr\s*[-:= ]\s*trem/im.test(key),
    artificial:/\[\d+\]\s+is artificial harmon/i.test(key),
    harmonic:/^\s*\|?\s*\+\s+(?:natural )?harmonic/im.test(key),
    naturalStar:/^\s*\*\s+is natural harmonic/im.test(key),
    returns:new Set(music.flatMap(s=>Array.from(s.matchAll(/pbr(\d+p\d+)/gi),m=>m[1].toLowerCase()))),
    vibratoV:/^\s*\|?\s*(?:v\s+|\d+v\s*=\s*)vibrato/im.test(key),
    releaseKey:/^\s*r\s+is release/im.test(key),
    impliedBends:/^\s*\|?\s*pb\s+pre-?bend/im.test(key)&&music.some(s=>/(\d+)b\d+r\1(?!\d)/i.test(s)),
    repeatedGroups:repeatedGroups>1,
    repeatedMutes:mutedStrums>=3,
    pairs:new Set([...pairs].filter(([pair,count])=>count>=3||slideStarts.has(pair)).map(([pair])=>pair))
  };
}

// Include optional frets and alternate endings once in written order.
// Strip just their punctuation so their positions remain selectable.
export function readDecorations(body,marks,change,label){
  function replace(pattern,reason,convert,kind){
    body=body.replace(pattern,(all,...args)=>{
      change(args.at(-2),all,reason,kind);
      return convert(all);
    });
  }
  const frets=s=>s.replace(/[^\d]/g,'-');
  if(!marks.ghost&&!marks.hold&&!marks.tappedKey)body=body.replace(/(?<!\d)\d{1,2}p\(\d{1,2}\)/gi,(s,x)=>{
    if(!(marks.pullOffs.get(s)>=2))return s;
    change(x,s,'Included the lower fret of the repeated pull-off. Check whether it should sound.','warning');
    return frets(s);
  });
  // Releases printed on the next line can be a parenthesized copy
  // of the previous attack. Require both a ghost and a release key,
  // plus the same bend start, before skipping its release punctuation.
  if(marks.bend&&marks.ghost&&marks.release){
    body=body.replace(/\((\d{1,2})\)b(\d{1,2})=+\(\1\)r(?![\d(])/gi,(s,a,b,x)=>{
      if(+b<=+a||+b>24||String(+b)!==b)return s;
      change(x,s,'Skipped the bend and matching release between ghost marks. Check the sustained pitch.','warning');
      return '-'.repeat(s.length);
    });
    body=body.replace(/(?<![br])\((\d{1,2})\)r(?:\(\1\))?[\\/]?(?![\d(])/gi,(s,fret,x)=>{
      if(!marks.bendStarts.has(fret))return s;
      change(x,s,'Released a marked ghost without a new attack. Check the preceding bend.','warning');
      return '-'.repeat(s.length);
    });
    body=body.replace(/(?<![\db])(\d{1,2})r(?:\(\1\)(?=p\d)|(?=[=|\\/]|-+\1b|-+(?![-\d(])|$))/gi,(s,fret,x)=>{
      if(!marks.bendStarts.has(fret))return s;
      change(x,s,'Kept the printed fret before a release. Check whether to pick it again.','warning');
      return fret+'-'.repeat(s.length-fret.length);
    });
  }
  if(marks.restHash)replace(/(?<![a-g])#(?=-|\||$)/gi,'Read the rest indicated by the symbol key.',frets);
  if(marks.arrowSlide)replace(/<{1,2}|>>/g,'Kept the slide indicated by the arrows. Check the frets.',frets,'warning');
  if(marks.pinchKey){
    if(marks.bend&&marks.release)body=body.replace(/\[(\d{1,2})\](\d{1,2})r\1(?:b\2-+\(\2\)r\1)?(?!\d)/gi,(s,a,b,x)=>{
      if(+b<=+a||+b>24||String(+b)!==b)return s;
      change(x,s,'Read the harmonic and matching release as a bend. Check the base fret.','warning');
      marks.bent=true;
      return '-'+a+'-'.repeat(s.length-a.length-1);
    });
    replace(/\[(?:\d|1\d|2[0-4])\](?!\d)/g,
      'Used the printed base fret for the pinch harmonic. Check the overtone.',frets,'warning');
  }
  if(marks.tappedKey&&marks.tiedRhythm)body=body.replace(/(?<!\d)(\d{1,2}\(\d{2}\))(-*\|-*)(\(\1\))/g,(s,n,gap,tie,x)=>{
    change(x+n.length+gap.length,tie,'Held the same tapped harmonic over the divider. Check the duration.','warning');
    return n+gap+'-'.repeat(tie.length);
  });
  if(marks.mutedSlash)replace(/(?<=-)x(?=-)/gi,'Read the marked muted stroke without a pitch. Check the rhythm.',frets,'warning');
  replace(/(?<=-)faint:(?=-)/gi,'Kept the volume instruction without adding attacks.',frets);
  if(marks.trailingSlide)replace(/(?<=\d~*)(?:&gt;|>)/g,'Kept the slide off the printed fret.',frets);
  if(marks.whammyDip)replace(/Whammy-Dips?|(?<=\d)WD/gi,
    'Kept the printed fret before the whammy dip. Check the pitch movement.',frets,'warning');
  if(marks.nh)replace(/(?<!\d)(?:5|7|12)NH/gi,
    'Used the sounding pitch for the marked natural harmonic. Check the overtone.',frets,'warning');
  if(marks.bend){
    body=body.replace(/(?<!\d)(\d{1,2})\(1\/4\)(?=p\d)/gi,(s,fret,x)=>{
      if(!marks.quarterBends.has(fret))return s;
      change(x,s,'Matched the quarter bend on this fret elsewhere on the sheet. Check the pitch.','warning');
      return fret+'-'.repeat(s.length-fret.length);
    });
    replace(/(?<=\d)b\((?:1\/[24]|3\/4)\)/gi,'Kept the starting fret of the fractional bend.',s=>'-'.repeat(s.length));
    replace(/(?<!\d)(\d{1,2})b\1\.5(?!\d)/gi,'Played the starting fret once for the half-step bend.',
      s=>s.replace(/b.*/i,v=>'-'.repeat(v.length)),'warning');
  }
  if(marks.bendAbbreviations)replace(/(?<=\d)(?:fb(?:~*fr)?|hb)(?=-|~|$|\|)/gi,
    'Read the repeated fb and hb marks as bends. Check the starting fret and release.',frets,'warning');
  replace(/(?<=\d-+)s+(?=\d)|(?<=\d)s{2,}(?=\d)/gi,
    'Read the s between frets as a slide. Check both attacks.',frets,'warning');
  replace(/\((?:ritardando(?: \*?slow down\*?)?(?: on last time)?|amplifier feedback here|guitar|banjo)\)?(?=-|$)/gi,
    'Kept the performance direction on the sheet without adding notes.',frets,'warning');
  if(marks.muteRuns&&!marks.dead){
    replace(/x{2,}|(?<=-)x(?=-)/gi,'Read the repeated x marks as unpitched strums. Check the rhythm.',frets,'warning');
    for(const [,fret] of body.matchAll(/(?<!\d)(\d)-+x\1(?!\d)/gi)){
      const pattern=new RegExp('(?<=-)x(?='+fret+'(?!\\d))','gi');
      replace(pattern,'Kept the repeated fret after a muted strum. Check the attack.',frets,'warning');
    }
  }
  if(marks.damped)replace(/x+/gi,'Skipped heavily damped notes as indicated by the key. Check the rhythm.',frets,'warning');
  // A size suffix qualifies the preceding fret. Consume a release only
  // if the key defines it and it returns to that same complete fret.
  if(marks.sizedBends.size)body=body.replace(/(?<!\d)(\d{1,2})(fhb|fb|hb)(?:[~-]*\|?[~-]*r(\d+)(fhb|fb|hb)?)?(?!\d)/gi,
    (all,fret,size,back,again,x)=>{
      if(!marks.sizedBends.has(size.toLowerCase())||back&&(!marks.release||back!==fret)||
          again&&!marks.sizedBends.has(again.toLowerCase()))return all;
      marks.bent=true;
      change(x,all,'Used the starting fret for the marked bend. Check the bend and release.','warning');
      return fret+all.slice(fret.length).replace(/[^|]/g,'-');
    });
  if(marks.explainedRest)replace(/(?<=[-)])R(?=-)/g,'Kept the printed rest without an attack. Check the timing.',frets,'warning');
  replace(/\((?:4th|8th|16th|32nd)-rest\)/gi,'Kept the rest on the sheet. Written TAB uses approximate timing.',
    s=>'-'.repeat(s.length),'warning');
  if(marks.repeatedPickup&&!marks.ghost&&!marks.hold&&!marks.octaveTouch)
    replace(/\((\d{1,2})\)(?=-+\1b-)/gi,'Included the repeated pickup before the bend. Check whether to play it.',frets,'warning');
  if(marks.hammerCaret)replace(/(?<=\d)\^(?=\d)/g,'Kept both frets of the marked hammer-on or pull-off.',frets);
  if(marks.pickSlide)replace(/x\\/gi,'Read the labelled pick slide without a pitch target.',frets);
  if(marks.percussive)replace(/x(?!\d)/gi,'Skipped the marked percussive attack. Check the rhythm.',frets,'warning');
  if(marks.bendVibrato&&marks.vibrato)replace(/(?<=\d)b~+r(?=-|$)/gi,
    'Played one attack for the repeated bend, vibrato and release. Check its duration.',frets,'warning');
  if(marks.explainedHold&&!marks.ghost)replace(/(?<!\d)(\d{1,2})(?:-*\(\1\))+(?:-*\|-*\(\1\))?/g,
    'Held the repeated fret as shown in the key. Check the duration.',
    s=>s.replace(/\(\d+\)/g,v=>'-'.repeat(v.length)),'warning');
  if(marks.pinchStar&&marks.bend)replace(/(?<=\d)\*b(?!\d)/gi,
    'Used the starting fret of the pinch harmonic bend. Check the overtone.',frets,'warning');
  if(marks.optionalBass&&!marks.ghost&&!marks.hold&&!marks.octaveTouch)
    replace(/(?<![br])\(\d{1,2}\)/gi,'Included the optional bass fret. Check whether to play it.',frets,'warning');
  if(marks.starredEnding)replace(/\(\d{1,2}(?:-+\d{1,2})+\)\*/g,
    'Included the marked alternate ending once. Check where to omit it.',frets,'warning');
  if(marks.strumBraces)replace(/(?:[\^v]-?)?\d{1,2}\{/g,
    'Kept the fret under the strum mark. Check the attack.',frets,'warning');
  replace(/\(palm-muted\)|(?<=\d~)let-ring/gi,'Kept the performance instruction without adding attacks.',frets);
  if(marks.caret)replace(/(?<=\d)\^(?:-?\^)+(?=-|$)/g,
    'Played the bend once at its starting fret. Check the sustain.',frets,'warning');
  if(marks.caret&&marks.slideOut)replace(/(?<=-)x\\(?=0)/gi,
    'Kept the open string after a muted slide. Check the attack.',frets,'warning');
  if(marks.muteFrets&&!marks.dead)replace(/(?<!\d)(\d{1,2})-X\1(?!\d)/gi,
    'Read the repeated X between matching frets as a mute. Check the strum.',frets,'warning');
  if(marks.doubleCaret&&!marks.caret){
    replace(/(?<=\d)\^{2,}(?:-*\|-*\^+)?/g,
      'Used one attack for the fret under the repeated carets. Check the sustain.',s=>s.replace(/\^/g,'-'),'warning');
    replace(/(?<=\d)_{2,}(?=\d)/g,'Kept the frets on both sides of the connecting line.',frets,'warning');
  }
  if(marks.caretVibrato)replace(/\^+/g,'Kept the marked vibrato without extra attacks.',frets);
  if(marks.ghost)replace(/(?<!\d)(\((\d{1,2})\))(?:-+\1)+-+\(\2(?=-*(?:\||$))/g,
    'Skipped matching ghost notes at the end of the measure. Check the missing parenthesis.',
    s=>s.replace(/./g,'-'),'warning');
  replace(/(?<=\d)\?(?=-|$)/g,'The author questioned this fret. Check its pitch before practicing.',frets,'warning');
  if(!marks.caret&&!marks.bend)replace(/(?<!\d)(\d{1,2})\^\1\^(?:-+\1\^)+(?=-|$)/g,
    'Kept each repeated fret under the accent marks. Check the attacks.',frets,'warning');
  replace(/(?<=\d)\(p\.o\.?\)(?=\d)/gi,'Kept both written frets of the pull-off.',frets);
  if(marks.bassThumb&&label==='E')replace(/(?:^|(?<=\|))T(?=\d)/g,'Kept the written fret after the repeated T fingering mark.',frets,'warning');
  if(marks.artificial)replace(/\[\d{1,2}\]/g,'Practice the base fret of the artificial harmonic. The overtone is unspecified.',frets,'warning');
  if(marks.grace)replace(/(?<=\d)g(?=[\d=-])/gi,'Included the written grace fret. Check its timing.',frets,'warning');
  if(marks.sl)replace(/sl[ -]*(?=\d)/gi,'Kept the printed slide frets.',frets);
  if(marks.caret)replace(/(?<=\d)\^(?:\((?:whole|half|\d(?: \d\/\d)?|\d\/\d)\)|F\^|(?![\d(]))/gi,
    'Play the starting fret of the marked bend. Check the timing.',s=>'-'.repeat(s.length),'warning');
  if(marks.bend)body=body.replace(/(?<!\d)(\d{1,2})\^(\d{1,2})rb\1(?!\d)/gi,(all,a,b,x)=>{
    if(+b<=+a||+b>24||String(+b)!==b)return all;
    marks.bent=true;
    change(x,all,'Played one attack for the bend and matching return.','warning');
    return a+'-'.repeat(all.length-a.length);
  });
  if(marks.rb)replace(/(?<=\d|\))rb(?=\d)/gi,'Read rb as a release to the starting fret.',()=>'-r');
  replace(/(?<=\d)\(x[2-9]\)(?=-*($|\|))/gi,'Kept the repeat count on the sheet. Practice the written notes once.',s=>'-'.repeat(s.length));
  if(marks.naturalStar)replace(/(?<!\d)12\*/g,'Used fret 12 for the octave harmonic.',frets);
  if(marks.harmonic)replace(/(?<!\d)(?:5|7|12)\+(?!\d)/g,'Used the sounding pitch of the natural harmonic (5 → 24, 7 → 19, 12 → 12).',frets,'warning');
  if(marks.vibratoV&&marks.release&&marks.bend)
    replace(/^v+r(?=(\d+)-+\1b\d+r\1(?!\d))/i,'Used the release fret before the repeated bend. Check the attack.',frets);
  if(marks.optional&&!marks.ghost)replace(/\(\d{1,2}\)/g,'Included the optional fret shown in parentheses.',frets);
  if(marks.bracketRepeat)replace(/\[\d{1,2}\]/g,'Included the bracketed repeat note once in written order.',frets);
  if(marks.palmBraces)replace(/\}\d{1,2}\{/g,'Kept the palm-muted fret between braces.',frets);
  if(marks.tremolo)replace(/(?<=\d)tr\b/gi,'Kept one attack for the tremolo mark.',frets);
  if(marks.vibratoV)replace(/(?<=\d)v+/gi,'Kept the fret before the vibrato mark.',frets);
  if(marks.repeatedGroups&&!marks.ghost&&!marks.hold)
    replace(/(?<!\d)(\d{1,2})-*\(\1-\1\)/g,'Included both repeated frets in parentheses. Check the extra attacks.',frets);
  if(marks.releaseKey)replace(/(?<!\d)(\d+)h(\d+)r\1(?!\d)/gi,
    'Kept the hammer-on and the written return to the starting fret.',frets);
  if(marks.repeatedMutes&&!marks.dead)
    replace(/(?<=-)x(?=-)/gi,'Treated the repeated x notation as muted strings. Check the strum.',frets,'warning');
  if(marks.vibrato||marks.ghost)
    replace(/(?<=\d)\^(?=-|$)/g,'Kept the starting fret under the bend mark.',frets);
  return body;
}
