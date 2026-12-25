// SPDX-License-Identifier: AGPL-3.0-or-later
import {groupFretColumns} from './text-tab-core.js';

// Match setup descriptions without changing the saved or printed source.
// The ordinary setup checker must still agree on pitch and capo.
export function noteHeaders(lines,adjustments){
  const correction=lines.find(s=>/^\s*(?:the )?tuning is actually:\s*[a-g]{6}\s*$/i.test(s));
  const tuning=correction?.split(':')[1].trim().toUpperCase();
  const labels=lines.map(s=>s.match(/^\s*([a-g][b#]?)\s*\|.*-/i)?.[1].toUpperCase()).filter(Boolean);
  const confirmed=tuning&&labels.length>=6&&labels.length%6===0&&labels.every((name,i)=>name===tuning[5-i%6]);
  return lines.map((line,i)=>{
    let normalized=line;
    if(/^\s*tuning\s*:/i.test(line)){
      normalized=line.replace(/;\s*capo on (\d+)(?:st|nd|rd|th) fret$/i,'  Capo: $1')
        .replace(/\s+CAPO FIRST FRET!?\s*$/i,'  Capo: 1')
        .replace(/:\s*standard (?:e|ebgdae)\s*$/i,': Standard')
        .replace(/:\s*Eb\s*$/i,': Half step down')
        .replace(/:\s*e b g d a d \(drop d\)\s*$/i,': Drop D');
      if(confirmed&&i===0)normalized=normalized.replace(/^Tuning: [A-G](?: [A-G]){5}(?=·|$)/,'Tuning: '+tuning);
    }
    const corrected=line.match(/^\s*(?:the )?tuning is actually:\s*([a-g]{6})\s*$/i);
    if(corrected)normalized='Tuning: '+corrected[1];
    if(normalized!==line)adjustments.push({start:i,end:i+1,line:i,column:0,length:line.length,
      warning:true,reason:'Read the setup as '+normalized.trim()+'. Check the tuning and capo.'});
    return normalized;
  });
}

// A line of numbers can be a count above the TAB. Only recognize a
// complete repeated count next to a labelled group. Never suppress a
// single isolated fretted row.
export function noteGuide(lines,i,count){
  const s=lines[i];
  const groupAt=start=>start+count<=lines.length&&lines.slice(start,start+count)
    .every(row=>/^\s*[a-g][b#]?\s*\|/i.test(row));
  if(/^\s*(?:-{2,}|\|-+\|)\s*$/.test(s)&&groupAt(i+1)&&
      !/^\s*[-|].*-/.test(lines[i-1]||''))return 1;
  if(/^\s*-{8,}\|?\s*$/.test(s)&&!lines[i-1]?.trim()&&
      /^\s*-{8,}\|?\s*$/.test(lines[i+1])&&!lines[i+2]?.trim())return 2;
  if(/^\s*-+1-+2-+3-+4-+(?:1-+2-+3-+4-+)+\s*$/.test(s)){
    const start=i+(lines[i+1]?.trim()?1:2);
    if(groupAt(start))return 1;
  }
  return 0;
}

// Unbarred sheets often omit every divider, even on the empty
// strings. Inventory those rows as a unit, without counting headings.
export function bareGroups(lines,count,from){
  const starts=new Set();
  for(let i=from;i+count<=lines.length;i++){
    if(!/^\s*(?:[a-g][b#]?\s*)?-/i.test(lines[i]))continue;
    const block=lines.slice(i,i+count);
    if(!block.some(row=>/\d/.test(row))||!block.every(row=>/^\s*(?:[a-g][b#]?\s*)?-[-\d=\\/~|hpvxb() ]+$/i.test(row)))continue;
    const named=block.every(row=>/^\s*[a-g]/i.test(row));
    if(!named&&(!block.every(row=>/^\s*-/.test(row))||block.some(row=>row.length!==block[0].length)))continue;
    starts.add(i);
    i+=count-1;
  }
  return starts;
}

// Only infer a convention when the same pattern occurs on independent
// string lines. An isolated ornament or a conflicting key needs review.
export function noteConventions(lines,main){
  const strings=main.filter(s=>/^(?:[a-g][#b]?\s*)?\|.*-/i.test(s.trimStart()));
  const repeated=pattern=>strings.filter(s=>pattern.test(s)).length>=2;
  const pairedGrace=repeated(/\dg\d{1,2}g-/)&&
    !lines.some(s=>/^\s*\|?\s*g\s*[-:= ]\s*[a-z]/i.test(s));
  const pairedTrill=repeated(/\dtr\d/)&&
    !lines.some(s=>/^\s*\|?\s*tr\b|tremolo/i.test(s));
  // Asterisk is also a repeat sign or a pinch harmonic. Require a
  // specific key and corroborating touch positions before using it.
  const stars=new Set(strings.flatMap(s=>[...s.matchAll(/(\d+)\*/g)].map(m=>m[1])));
  const keyedStars=stars.size>=2&&[...stars].every(n=>['5','7','12'].includes(n))&&
    lines.some(s=>/^\s*\|?\s*\*\s*[-:=]?\s*natural harmonics?\.?\s*$/i.test(s))&&
    !lines.some(s=>/^\s*\|?\s*\*\s*[-:=]?\s*(?!natural\b)[a-z]|\*\d/i.test(s));
  return {pairedGrace,pairedTrill,keyedStars};
}

// Work only inside a recognized string, after numbered bends are resolved.
// Preserve offsets for chord alignment and for the printed reference.
function simplifyEffects(body,blank,warn,numbered){
  const bend=token=>{
    warn('Used the written fret for bends without a target. Check the starting pitch.');
    return blank(token);
  };
  // In a line with explicit destinations, a later b9 could be a
  // continuation of 7b9. Do not turn the destination into a new attack.
  if(!numbered)body=body.replace(/(?<![^ -])b(?=\d{1,2}(?!\d))/gi,bend);
  body=body.replace(/(?<=[\d)])b(?:rb)*r?(?:\(hold\))?(?=[- ~hp/\\]|$)/gi,bend);
  // A spaced release only sustains the previous fret on this string.
  // Leave an unmatched release visible to the ambiguity check below.
  let last;
  body=body.replace(/(?<![^ ~-])r(?:\((\d+)\)|(\d+))|\d+/gi,(token,paren,plain)=>{
    if(!paren&&!plain){last=token;return token;}
    if((paren||plain)!==last)return token;
    warn('Held matching releases once. Check any re-picked notes.');
    return blank(token);
  });
  // Decorative punctuation and isolated unknown letters on a string.
  // Never split a number, swallow prose, or guess o/0, repeats or harmonics.
  return body.replace(/[!?,;@↑↓]+|[acdefgijklmnquwyz]/gi,(token,i,s)=>{
    const before=s[i-1]||'-',after=s[i+token.length]||'-';
    if(!/[-\d~ ]/.test(before)||!/[-~ ]/.test(after))return token;
    warn('Ignored extra marks on the strings. Check the printed effects.');
    return blank(token);
  });
}

// A parenthesized pitch followed by a release can continue a bend
// across the end of a row. Only pair exact endpoints on the same string.
function bendReturns(body,previous,blank,warn){
  return body.replace(/(?<![^ ~-])\((\d{1,2})\)(?:-+\(\1\))*([rb])(\d{1,2})(?!\d)/gi,
    (token,up,mark,base,x)=>{
      if(+up<=+base||+up>24||+up-+base>2||String(+base)!==base||String(+up)!==up)return token;
      const left=body.slice(0,x);
      const before=/^[- ~]*$/.test(left)?previous:left;
      const pair=new RegExp('(?<!\\d)'+base+'b\\('+up+'\\)','i');
      if(new RegExp(pair.source+'[-| ~]*$','i').test(before)){
        warn('Held the bend through its matching return. Check the release across rows.');
        return blank(token);
      }
      if(mark.toLowerCase()!=='r'||!pair.test(before))return token;
      warn('Used the release fret for a separate pre-bend. Check the starting pitch.');
      return base+blank(token.slice(base.length));
    });
}

// Keep original column offsets. A bar, a blank or a masked technique
// can separate two attacks but never contributes a beat or a measure.
export function noteRows(lines,marks,previous){
  if(lines.some(s=>s.length>150))return;
  const rows=lines.map(row=>row.match(/^(\s*(?:[a-g][#b]?)?\s*)([|+-])(.+)$/i));
  if(rows.some(r=>!r||r[1].length!==rows[0][1].length))return;
  if(!rows.every(r=>r[1].trim())&&!rows.every(r=>!r[1].trim()))return;
  const reasons=new Set(),bodies=[],sources=[];
  const warn=text=>reasons.add(text);
  const blank=token=>'-'.repeat(token.length);
  // Angled margin brackets span several strings outside closed bars.
  // A slash inside a bar (or a lone slash) could still be a slide.
  const tails=rows.map(r=>r[3].slice(r[3].lastIndexOf('|')+1).trim()).filter(Boolean);
  const bracket=tails.length>=3&&/^[\\/]$/.test(tails[0])&&tails.every(t=>t===tails[0]);
  const plus=rows.some(r=>r[2]==='+');
  if(plus){
    const bars=s=>[...s.matchAll(/[+|]/g)].map(m=>m.index).join(',');
    if(!rows.every(r=>r[2]!=='-'&&bars(r[3])===bars(rows[0][3])))return;
    warn('Read aligned + signs as barlines. Check the chord columns.');
  }else if(!rows.every(r=>r[2]===rows[0][2]))return;
  for(const [i,[,label,edge,raw]] of rows.entries()){
    const rest=plus?raw.replace(/\+$/,'|'):raw;
    const last=rest.lastIndexOf('|');
    let body=rest;
    if(last>=0&&!/^[-=]*\d[\d\-~hp/\\]*$/i.test(rest.slice(last+1))){
      const tail=rest.slice(last+1).trim();
      // Never cut off an unterminated measure or a second set of notes.
      if(bracket&&tail===tails[0]){
        warn('Left the margin bracket outside the final bars on the sheet.');
      }else if(/^(?:\(?x\s*\d+\)?(?:\s+\([a-z ]+\))?|\[\(\.\) staccato'd note\])$/i.test(tail)){
        warn('Check the ending and annotations. Repeats play once.');
      }else if(/^(?:\d+ beats? rest[ a-z]*|<-+\s*\(\d+\) second time)$/i.test(tail)){
        warn('Check the ending. Printed rests and alternate endings are not expanded.');
      }else if(tail&&!/^[-:.*]+$/.test(tail)){
        if(/[-=]{2,}|[-=]\d|\d[-=]|^\d|\d[hpsb/\\]+\d|^[hpsb/\\]+\d/i.test(tail)||
            !/^(?:[x×]\s*\d+$|\(?[a-z]{2,}\b|\.{2,}[a-z]|[/\\]\s*=)/i.test(tail))return;
        warn('Check directions after the final bar. Repeats play once.');
      }
      body=rest.slice(0,last);
    }else if(!/[-=]/.test(rest))return;
    if(plus)body=body.replace(/\+/g,'-');
    body=body.replace(/\s+\(?x\s*\d+\)?\s*(?:\(listen to song for timing\))?\s*$/i,token=>{
      warn('A repeat count is printed here. Play the written notes once.');
      return blank(token);
    });
    body=body.replace(/ +<-+$/,blank);
    body=body.replace(/ +> +[1-9]\d?x-*$/i,token=>{
      warn('Check the repeat count. This group plays once.');
      return blank(token);
    }).replace(/ +>-+$/,blank);
    body=body.replace(/(?<![^ -])(?:tenuto|staccato|legato|let ring|ring out|vibrato|sustain)\.?(?=[ -]|$)/gi,token=>{
      warn('Kept the frets and left articulation instructions on the sheet.');
      return blank(token);
    });
    body=body.replace(/[–—]|\((?:let ring|hold|sustain|vibrato)\)|\[silent\]|\\vib\b|\btriols\b|\blet ring\b|\(pick[- ]slide\)|\^hold\b/gi,token=>{
      warn('Check the spacing and sustain against the printed line.');
      return blank(token);
    });
    const harmonics=new Map();
    sources.push({harmonics});
    if(marks.hold&&!marks.ghost)body=body.replace(/<(\d{1,2})>(\|-*)\(\1\)/g,(all,n,gap)=>{
      if(!marks.naturalAngles?.has(+n))return all;
      warn('Held the labelled harmonic across the bar without another attack.');
      return '<'+n+'>'+gap+blank('('+n+')');
    });
    // Resolve the pitch after grouping by the printed width of the fret.
    body=body.replace(/(?<!\d)(?:<(5|7|12|19|24)>|(5|7|12)\*)(?!\d)/g,(token,angle,star,x)=>{
      if(angle&&!marks.naturalAngles?.has(+angle)||star&&!marks.keyedStars)return token;
      const n=angle||star;
      harmonics.set(rows[0][1].length+1+x+Number(!!angle),({5:24,7:19,12:12,19:19,24:24})[n]);
      warn('Used the sounding pitch for labelled natural harmonics. Check the touch positions.');
      return (angle?'-':'')+n+'-';
    });
    if(marks.octaveStar)body=body.replace(/(?<!\d)12\*/g,()=>{
      warn('Used the octave pitch at fret 12. Check the marked harmonics.');
      return '12-';
    });
    if(!body||/[<>\[\]{}#%]|\d\*|\*\d/.test(body))return;
    if(/\|/.test(body)||edge!=='|'||last<0)warn('Check the chord columns. Printed bars were ignored here.');
    body=body.replace(/\|/g,'-');
    if(marks.fractionBend&&/\^/.test(body))body=body.replace(/(?<!\d)1\/2(?!\d)/g,token=>{
      warn('The half-step bend amount has no separate target. Check the bend.');
      return blank(token);
    });
    if(marks.bend||marks.bendRelease){
      body=body.replace(/(?<!\d)(\d{1,2})br\1(?!\d)/gi,(token,n)=>{
        warn('Played the bend and matching release at the starting fret once.');
        return n+blank(token.slice(n.length));
      }).replace(/(?<=\d)fb(?=[-~]|$)/gi,blank);
    }
    if(marks.release&&/\)\s*[rb]\d/i.test(body)){
      const prior=previous?.[i];
      body=bendReturns(body,prior?.startsWith(label+'|')?prior:'',blank,warn);
    }
    // Release, then bend again on the same string. Collapse a separated
    // return only when it agrees with both printed endpoints.
    body=body.replace(/(?<!\d)(\d{1,2})b(\d{1,2})(?:_+\2|[-_]+)r\1(?:b\2)?(?!\d)/gi,(token,n,target)=>{
      if(+target<=+n||+target>24)return token;
      warn('Held a bend through its return. Check the printed release.');
      return n+blank(token.slice(n.length));
    });
    // A pre-bend followed by its written release has a known base
    // fret. Keep its position at the start, not at the release column.
    body=body.replace(/\(b(\d{1,2})\)r(\d{1,2})(?!\d)/gi,(token,target,n)=>{
      if(+target>24||+target<=+n||+target-+n>2||String(+n)!==n)return token;
      warn('Played the pre-bend at its release fret. Check the starting pitch.');
      return n+blank(token.slice(n.length));
    });
    if(marks.pairedGrace||marks.pairedTrill)body=body.replace(/(?<!\d)(\d{1,2})(tr|g)(\d{1,2})(g?)(?=[- ~]|$)/g,(all,a,mark,b,end)=>{
      const trill=mark==='tr';
      if(trill&&(!marks.pairedTrill||end||+b<=+a))return all;
      if(!trill&&(!marks.pairedGrace||!end))return all;
      if(+a>24||+b>24||String(+a)!==a||String(+b)!==b)return all;
      if(Math.abs(+b- +a)>2||+b===+a)return all;
      warn(trill?'Played both frets of repeated trill figures once. Check the alternation.':
        'Played both frets in paired g marks once. Check the grace notes.');
      return a+blank(mark)+b+blank(end);
    });
    if(marks.printedTrill)body=body.replace(/(?<=\d)tr(?=\d)/gi,()=>{
      warn('Played both written trill frets once. Check the alternation.');
      return '--';
    });
    // A caret alone can also mean a slur. Require the full excursion
    // and an explicit return to the same fret, even across a divider.
    if(!marks.trillCaret&&!marks.fractionBend)body=body.replace(/(?<!\d)(\d{1,2})\^-?\((\d{1,2})\)\1(?!\d)/g,(all,n,up)=>{
      if(+up<=+n||+up>24||+up-+n>2||String(+up)!==up)return all;
      warn('Played the caret bend once at the starting fret. Check the printed return.');
      return n+blank(all.slice(n.length));
    });
    // A bend destination is a pitch to reach, not a new picked fret.
    // Mask only complete chains and only releases back to the base.
    const numbered=/\db\(?\d/i.test(body);
    body=body.replace(/(?<!\d)(\d{1,2})((?:[bB](?:\(\d{1,2}\)|\d{1,2})(?!\d)(?:[rR](?:\(\d{1,2}\)|\d{0,2})(?![\d(]))?)+)/g,
      (token,base,chain)=>{
        for(const m of chain.matchAll(/([br])\(?(\d*)/gi)){
          if(!m[2])continue;
          const n=+m[2];
          if(String(n)!==m[2]||n>24||(/b/i.test(m[1])?n<=+base:n!==+base))return token;
        }
        warn('Bends use the starting fret. Check releases and repeated bends.');
        return base+blank(chain);
      });
    if(marks.release)body=body.replace(/(?<!\d)(\d{1,2})(\^-+\1r)(?!\d)/gi,(_,n,release)=>{
      warn('A bend and matching release play once at the starting fret.');
      return n+blank(release);
    });
    // Explicit ties such as 2====(2)==(2) sustain one attack.
    body=body.replace(/(?<!\d)(\d{1,2})((?:=+\(\1\))+)/g,(_,n,ties)=>{
      warn('Matching frets joined by = are held once.');
      return n+blank(ties);
    });
    body=simplifyEffects(body,blank,warn,numbered);
    if(marks.release)body=body.replace(/(?<!\d)(\d{1,2})r(?=[- ~]|$)/gi,(all,n)=>{
      warn('Used the written fret for a release without a destination. Check the pitch.');
      return n+'-';
    });
    if(/[br]\(?\d|\dr|[x×]\s*\d|\d+\s*x\s*$|[=^]-*\(/i.test(body))return;
    body=body.replace(/(?<=-)L(?=-)/g,()=>{
      warn('Treated L between dashes as a hold. Check the sustained notes.');
      return '-';
    });
    if(marks.ghost&&marks.slide)body=body.replace(/(?<!\d)(\d{1,2})([~-]+)\(\1\)(?=s\d)/gi,(token,n,gap)=>{
      warn('Kept the slide destination and skipped its matching ghost start.');
      return n+gap+blank('('+n+')');
    });
    if(/[()]/.test(body)){
      if(marks.ghost||marks.hold||marks.tappedKey)return;
      body=body.replace(/\((\d{1,2})\)/g,(_,n)=>{
        warn('Parenthesized frets are played. Check for ties or optional notes.');
        return '-'+n+'-';
      });
      if(/[()]/.test(body))return;
    }
    if(/[xX]/.test(body))warn('Muted x marks have no pitched target.');
    // Handle printed effects without accepting arbitrary prose or
    // treating a technique count, fraction or timestamp as a note.
    if(/[^-\d ~^=.\x60/\\hpsvtxb_*r]/i.test(body)||/\d\.\d/.test(body))return;
    if(/[br]~+\d/i.test(body.replace(/(\d{1,2})b~+\1(?=h\d)/gi,blank)))return;
    if(/[^\d-]/.test(body))warn('Check the printed frets. Effects and spacing are simplified.');
    bodies.push(body);
  }
  const labels=rows.map(r=>r[1].trim().toUpperCase());
  const start=rows[0][1].length+1;
  if(new Set(bodies.map(b=>b.length)).size>1)warn('Uneven string lengths. Check which notes play together.');
  return {labels,start,bodies,reasons,sources};
}

// A shortened group has to identify a unique set of strings in the
// current tuning. No inferred pitches for unlabelled partial systems.
export function stringNumbers(labels,tuning){
  const names=tuning.notes.toUpperCase().split(' ').reverse();
  const possible=[];
  function match(start,strings){
    if(strings.length===labels.length){possible.push(strings);return;}
    for(let i=start;i<names.length;i++){
      if(names[i]===labels[strings.length])match(i+1,[...strings,i+1]);
    }
  }
  match(0,[]);
  return possible.length===1?possible[0]:undefined;
}

export function readFretColumns(rows,line,open,strings,adjust){
  const {bodies,start,reasons}=rows;
  const events=new Map();
  const issue=(row,x,length,reason)=>({line:line+row,column:start+x,length,reason});
  const runs=bodies.map(s=>[...s.matchAll(/\d+/g)]);
  for(const [row,sequence] of runs.entries()){
    for(const token of sequence){
      const digits=token[0],x=token.index;
      let attacks=[digits];
      if(digits.length>2||+digits>24||String(+digits)!==digits){
        // A simultaneous run with no possible two-digit fret establishes
        // the strum count for matching repeated shapes on adjacent strings.
        const partner=digits.length>=3&&runs.some(other=>other.some(t=>t.index===x&&t[0].length===digits.length&&
          /^([03-9])\1{2,}$/.test(t[0])));
        const repeated=digits.length===2&&/^([3-9])\1$/.test(digits)&&sequence.filter(t=>t[0]===digits[0]).length>=3;
        if(partner&&(/^(.)\1+$/.test(digits)||digits.length>=6&&/(\d)\1{3}/.test(digits))||
            repeated||digits.length>=4&&/^[03-9]+$/.test(digits)){
          attacks=[...digits];
          reasons.add('Read packed strums one column at a time. Check the number of attacks.');
        }else return issue(row,x,digits.length,'Fret sequence “'+digits+'” is unclear. Separate the attacks with dashes and check the other strings.');
      }
      for(const [k,n] of attacks.entries()){
        const string=row+1,fret=+n,midi=open[open.length-strings[row]]+fret;
        if(!events.has(x+k))events.set(x+k,[]);
        events.get(x+k).push({string,fret,midi});
      }
    }
  }
  if(!events.size)return {line,reason:'No pitched frets found. Check the strings or mark the group as non-music.'};
  const group=groupFretColumns(events,line,start,adjust,rows.sources);
  if(group.reason)return group;
  for(const chord of group.notes)for(const note of chord)note.string=strings[note.string-1];
  const width=Math.max(...bodies.map(s=>s.length))+1;
  const geometry=[{line,left:start-.5,width,columns:group.columns,rowCount:bodies.length}];
  return {system:[group.notes],geometry,aligned:group.aligned};
}
