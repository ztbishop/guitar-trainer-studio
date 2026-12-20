// SPDX-License-Identifier: AGPL-3.0-or-later
// Evidence for shorthand comes from the sheet, never a title or artist.
export function notationKey(lines){
  const key=lines.filter(s=>!s.includes('---')).join('\n');
  const music=lines.filter(s=>s.length<=150&&/^\s*(?:[a-h][#b]?)?\|.*\d.*\|/i.test(s));
  const pairs=new Map();
  let repeatedGroups=0,mutedStrums=0;
  for(const s of music){
    if(/(\d+)-*\(\1-\1\)/.test(s))repeatedGroups++;
    if(/-x-/i.test(s))mutedStrums++;
    for(const [pair] of s.matchAll(/(?<!\d)[3-9]\d(?!\d)/g))
      pairs.set(pair,(pairs.get(pair)||0)+1);
  }
  return {
    caret:/^\s*\|?\s*\^\s*(?:=|-)?\s*bend\b/im.test(key),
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
    vibratoV:/^\s*\|?\s*v\s+vibrato/im.test(key),
    releaseKey:/^\s*r\s+is release/im.test(key),
    impliedBends:/^\s*\|?\s*pb\s+pre-?bend/im.test(key)&&music.some(s=>/(\d+)b\d+r\1(?!\d)/i.test(s)),
    repeatedGroups:repeatedGroups>1,
    repeatedMutes:mutedStrums>=3,
    pairs:new Set([...pairs].filter(([,count])=>count>=3).map(([pair])=>pair))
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
