// SPDX-License-Identifier: AGPL-3.0-or-later
// Browser-independent import. Inputs and outputs are plain text, typed arrays
// and written positions. The caller owns file access, review and delivery.
import {beatGrid,printableLines,practiceLine,readSystem,tabXml,positionedTabPdf,textPdf} from './text-tab-core.js';
import {midiRhythm,practiceMidi} from './text-tab-midi.js';
import {previewOrder,evenPractice,compactTab} from './text-tab-order.js';
import {noteHeaders,noteGuide,bareGroups,noteConventions,noteRows,stringNumbers,readFretColumns} from './text-tab-notes.js';
import {validateMidi,maxMidiAttacks,maxMidiNotes} from './midi-attacks.js';
import {prepareRows,restoreMargins,identifyGroups,alignLabels,alignParsedRows,chordTable} from './text-tab-rows.js';
import {notationKey,readDecorations} from './text-tab-notation.js';
import {guitarParts,stackedDuet} from './text-tab-parts.js';
import {readBends} from './text-tab-bends.js';
import {arrangementBoundary,arrangementChoices,surveyStrings,studyExamples,checkCoverage,checkAttacks,setupInstruction,correctionChoices} from './text-tab-review.js';
import {readDirections,tuningDiagram,rhythmGuide,fingeringGuide,printedJump,repeatKey,tupletKey} from './text-tab-directions.js';

export const tunings=[
  {name:'Standard',notes:'E A D G B E',open:[40,45,50,55,59,64]},
  {name:'Drop D',notes:'D A D G B E',open:[38,45,50,55,59,64]},
  {name:'Half step down',notes:'Eb Ab Db Gb Bb Eb',open:[39,44,49,54,58,63]},
  {name:'D standard',notes:'D G C F A D',open:[38,43,48,53,57,62],aliases:['1 step down','one step down','whole step down']},
  {name:'DADGAD',notes:'D A D G A D',open:[38,45,50,55,57,62]},
  {name:'Open G',notes:'D G D G B D',open:[38,43,50,55,59,62]},
  {name:'Drop DG',notes:'D G D G B E',open:[38,43,50,55,59,64]},
  {name:'Drop Db',notes:'Db Ab Db Gb Bb Eb',open:[37,44,49,54,58,63],aliases:['Half-step down and Drop D','Drop C#','C# G# C# F# A# D#']},
  {name:'Open Eb',notes:'Eb Bb Eb G Bb Eb',open:[39,46,51,55,58,63],aliases:['Open D#','D# A# D# G A# D#']},
  {name:'Drop C',notes:'C G C F A D',open:[36,43,48,53,57,62]},
  {name:'C# G# D# G# C D#',notes:'C# G# D# G# C D#',open:[37,44,51,56,60,63]},
  {name:'C# standard',notes:'C# F# B E G# C#',open:[37,42,47,52,56,61],aliases:['Db standard','Db Gb B E Ab Db']},
  {name:'Low C',notes:'C A D G B E',open:[36,45,50,55,59,64]},
  {name:'Open D',notes:'D A D F# A D',open:[38,45,50,54,57,62]},
  {name:'Open D variant',notes:'D A D F# B E',open:[38,45,50,54,59,64]},
  {name:'Drop B',notes:'B F# B E G# C#',open:[35,42,47,52,56,61]},
  {name:'EADEBE',notes:'E A D E B E',open:[40,45,50,52,59,64]},
  {name:'Open G with raised bass',notes:'G G D G B D',open:[43,43,50,55,59,62]},
  {name:'Open Db',notes:'Db Ab Db F Ab Db',open:[37,44,49,53,56,61],aliases:['Open Db Major','Open C#','C# G# C# F G# C#']},
  {name:'Double Drop D',notes:'D A D G B D',open:[38,45,50,55,59,62]},
  {name:'DADGAC',notes:'D A D G A C',open:[38,45,50,55,57,60]},
  {name:'DADAAD (two A3 strings)',notes:'D A D A A D',open:[38,45,50,57,57,62]},
  {name:'Third string down a half step',notes:'E A D F# B E',open:[40,45,50,54,59,64]},
  {name:'Sixth string up a half step',notes:'F A D G B E',open:[41,45,50,55,59,64]},
  {name:'Sixth string down a half step',notes:'D# A D G B E',open:[39,45,50,55,59,64],aliases:['Eb A D G B E']},
  {name:'Open E',notes:'E B E G# B E',open:[40,47,52,56,59,64]},
  {name:'CGCGGC (two G3 strings)',notes:'C G C G G C',open:[36,43,48,55,55,60],confirmOctaves:true}
];

const bass4=[
  {name:'Standard',notes:'E A D G',open:[28,33,38,43]},
  {name:'Drop D',notes:'D A D G',open:[26,33,38,43]},
  {name:'Half step down',notes:'Eb Ab Db Gb',open:[27,32,37,42]},
  {name:'D standard',notes:'D G C F',open:[26,31,36,41]}
];
const bass5=[
  {name:'Standard',notes:'B E A D G',open:[23,28,33,38,43]},
  {name:'Drop A',notes:'A E A D G',open:[21,28,33,38,43]},
  {name:'Half step down',notes:'Bb Eb Ab Db Gb',open:[22,27,32,37,42]}
];
export function tuningChoices(instrument='guitar'){
  if(instrument==='guitar')return tunings;
  if(instrument==='bass4')return bass4;
  if(instrument==='bass5')return bass5;
  throw Error('Choose guitar or bass.');
}

const compact=s=>s.replace(/[\s,-]/g,'').toUpperCase();
export const sectionHeading=/^\s*\[([^\]]{1,65})\]\s*(?:\(play\s+x\d+\))?\s*$/i;
function tuningFor(raw,choices){
  const key=compact(raw.trim().replace(/^dropped(?=[ -])/i,'Drop').replace(/\s+tuning$/i,''));
  // A written tuning can contain both a name and its open strings.
  for(const t of choices)if(key===compact(t.name+t.notes))return t;
  return choices.find(t=>key===compact(t.notes)||key===compact(t.name)||t.aliases?.some(alias=>key===compact(alias)))||
    (/^(halfastepdown|halfstepdowntuning|ebstandard|d#g#c#f#a#d#)$/.test(key.toLowerCase())&&(!key.includes('#')||choices===tunings)?choices[2]:undefined)||
    (/^(standardtuning|estandard)$/i.test(key)||choices===tunings&&/^standard(?:acoustic|electric)?guitar$/i.test(key)?choices[0]:undefined);
}
// Some clipboard formats replace every line break in a <pre> with a
// space. Only rebuild complete runs of named strings. Leave fret
// columns alone, including multi-bar rows and side-by-side passages.
export function restoreTabLines(text,instrument='guitar'){
  const choices=tuningChoices(instrument),size=choices[0].open.length;
  if(text.length>120000||!text.includes('|'))return text;
  function unfold(line){
    const strings=[...line.matchAll(/(?<!\S)([a-g][b#]?)\|(?=[-=*\d~\\/])/gi)];
    if(!strings.length||strings.length%size)return line;
    const out=[];
    function prose(s){
      // Keep spacing between chord names. Separate headings, dividers,
      // annotations ending in a pipe, and individual legend entries.
      for(const part of s.split(/(\[[^\]]{1,65}\](?:\s*\(play\s+x\d+\))?)(?!\()|(\*{5,})|(?<=\S\|)\s{2,}|\s(?=\|\s+\S+\s+\w)/i)){
        if(part?.trim())out.push(part.trim());
      }
    }
    prose(line.slice(0,strings[0].index));
    for(let i=0;i<strings.length;i+=size){
      const group=strings.slice(i,i+size);
      if(!tuningFor(group.map(m=>m[1]).reverse().join(' '),choices))return line;
      const rows=group.map((m,j)=>line.slice(m.index,strings[i+j+1]?.index).trimEnd());
      const last=rows[size-1].match(/^[a-g][b#]?\|\S+\|(?:\s+(?:x\d+,?\s+)?\|\S+\|)*(?:\s+(?:x\d+,?|\(repeat and fade\)))?/i);
      if(!last)return line;
      out.push(...rows.slice(0,size-1),last[0],'');
      prose(rows[size-1].slice(last[0].length));
    }
    return out.join('\n').trimEnd();
  }
  const restored=text.replace(/[^\r\n]+/g,unfold);
  return restored!==text&&restored.length<=120000&&new TextEncoder().encode(restored).length<=120000?restored:text;
}

function settings(lines,tuning,capo,choices,locations,adjustments,parts){
  const headers=new Set(),capos=new Set(),tuningLines=[],capoLines=[],declarations=new Set();
  if(parts){
    if(parts.error){
      locations.push(...parts.headers);
      throw Error(parts.error);
    }
    headers.add(parts.base.tuning);
    capos.add(parts.base.capo);
    tuningLines.push(...parts.headers);
    capoLines.push(...parts.headers);
  }
  const capoMentions=[],switches=[];
  const absoluteFrets=/\bnothing is (?:tabbed|written) relative to (?:a |the )?capo\b/i.test(lines.join(' ').replace(/\s+/g,' '));
  let seenMusic=false,relativeDrop=false;
  for(let [i,line] of lines.entries()){
    if(parts&&parts.headers.has(i))continue;
    const dashed=line.match(/^\s*tuning\s+-\s+([a-g][b#]?(?: +[a-g][b#]?){3,5})\s*$/i);
    const instruction=dashed?{tuning:dashed[1]}:setupInstruction(line);
    if(instruction?.uncertain&&tuning==='auto'){
      locations.push(i);
      throw Error('The author asks for a lower tuning. Choose the intended tuning manually before practice.');
    }
    if(instruction?.tuning&&tuning==='auto'){
      const named=tuningFor(instruction.tuning,choices);
      tuningLines.push(i);
      if(!named){
        locations.push(i);
        throw Error('Choose a tuning for this instrument that matches the printed instruction.');
      }
      headers.add(named);
      adjustments.push({start:i,end:i+1,line:i,column:0,length:line.length,warning:true,
        reason:'Read the tuning instruction as '+named.notes+'. Check the open strings.'});
      continue;
    }
    if(instruction?.capo&&capo==='auto'){
      capoLines.push(i);
      capos.add(instruction.capo);
      adjustments.push({start:i,end:i+1,line:i,column:0,length:line.length,warning:true,
        reason:'Read the capo instruction as fret '+instruction.capo+'. Check the setup.'});
      continue;
    }
    const guitar=line.match(/^\s*Gtr [IVX]+ \(([a-g][#b]?(?: [a-g][#b]?){5})\)\s*-/i);
    if(guitar&&choices===tunings){
      tuningLines.push(i);
      headers.add(tuningFor(guitar[1],choices));
    }
    // Pasted tuner links are plain text. Read the visible label only.
    if(/^\s*tuning\s*[:=]/i.test(line)){
      const original=line;
      line=line.replace(/·(?=\s*(?:key|capo|time|bpm|difficulty)\s*:)/gi,' ')
        .replace(/^\s*tuning:\s*capo\s+(\d+)(?:st|nd|rd|th)?\s+fret\.?\s*$/i,'Capo: $1')
        .replace(/\s+capo\s+(?=(?:on\s+)?\d)/i,'  Capo: ')
        .replace(/\[([a-g#b ,\-]+)\]\(https?:\/\/[^)\s]+\)/i,'$1')
        .replace(/([a-z#)])\s+no capo\s*$/i,'$1  Capo: None')
        .replace(/(?<=\S)(?=capo\s*:)/i,' ');
      if(original!==line)adjustments.push({start:i,end:i+1,line:i,column:0,length:0,notation:true,
        reason:'Read the tuning and capo fields separately from the pasted header.'});
    }
    const declared=line.match(/^\s*(?:the )?tuning is (.+?)\s*\(([^()]+)\)\s*$/i);
    if(declared){
      const named=tuningFor(declared[1],choices);
      if(named&&named===tuningFor(declared[2],choices))declarations.add(named);
    }
    if(choices===tunings&&/^\s*tuning[.:\s]+drop (?:the )?low e (?:wa+y )?(?:down )?to (?:a )?c[.! ]*$/i.test(line)){
      declarations.add(tuningFor('Low C',choices));
      continue;
    }
    if(choices===tunings&&/^\s*tuned down (?:1\/2|half(?: a)?) step[.! ]*$/i.test(line)){
      headers.add(tuningFor('Half step down',choices));
      tuningLines.push(i);
      if(tuning==='auto')adjustments.push({start:i,end:i+1,line:i,column:0,length:line.length,
        reason:'Used the half-step-down tuning instruction. Check the open strings.'});
    }
    if(/^\s*tuning\s*[:=]\s*$/i.test(line)){
      const next=lines[i+1]?.match(/^\s*([a-g#b ]+?)\s*\[([^\]]+)\]\s*$/i);
      const named=next&&tuningFor(next[2],choices);
      if(named&&named===tuningFor(next[1],choices)){
        declarations.add(named);
        continue;
      }
    }
    const header=line.match(/^\s*tuning\s*[:=]\s*(.+?)(?=\s*(?:key|capo|difficulty|time|author|bpm)\s*:|\s+(?:-\s+)?(?:key|time) sig(?:nature)?\s*:|\s{2,}\w+:|$)/i);
    if(header){
      tuningLines.push(i);
      const field=header[1].replace(/^both guitars\s+/i,'').replace(/\uFEFF/g,'');
      const drop=field.match(/^drop d (?:and |plus )?(?:a )?(?:1\/2|half) step(?: down)?\s*\(([^)]+)\)$/i);
      if(drop&&choices===tunings&&tuningFor(drop[1],choices)?.name==='Drop Db'){
        headers.add(tuningFor(drop[1],choices));
        relativeDrop=true;
      }else headers.add(tuningFor(field,choices)||tuningFor(field.replace(/\s*\([^()]*\)\s*$/,''),choices));
    }
    // Comparison headings describe string labels, not capo settings.
    const raw=line.replace(/\bda\s+capo\b/ig,'').replace(/\((?:with|without) (?:a )?capo\)\s*:/ig,'');
    if(/\|.*\d.*\|/.test(line))seenMusic=true;
    const move=raw.match(/^\s*switch to capo (\d{1,2})\s*$/i);
    if(move&&seenMusic&&!parts&&capo==='auto'&&capos.size===1&&+move[1]>=[...capos][0]&&+move[1]<=12){
      switches.push({line:i,fret:+move[1]});
      continue;
    }
    if(/^\s*(?:no\s+)?capo\b|\bcapo\s*[:=\d]|\b(?:use|with)\s+(?:a\s+)?capo\b/i.test(raw)){
      if(seenMusic&&capo==='auto'&&/\bplays (?:this|it) with a capo on the \d+(?:st|nd|rd|th) fret\b/i.test(raw)&&
          lines.some(s=>/\(transcribed\)\s+key\s*:/i.test(s))){
        adjustments.push({start:i,end:i+1,line:i,column:0,length:line.length,warning:true,
          reason:'Kept the transcribed key. The capo describes a performance. Choose that capo manually to match the performer.'});
        continue;
      }
      if(absoluteFrets&&capo==='auto'&&capos.size===1&&capos.has(0)&&/\bwith a capo at \d/i.test(raw)&&
          !/^\s*(?:tuning|capo)\b/i.test(raw)){
        adjustments.push({start:i,end:i+1,line:i,column:0,length:line.length,warning:true,
          reason:'Used no capo because the sheet says the frets are not relative to a capo. Check the suggested alternatives.'});
        continue;
      }
      // A passing mention in prose does not contradict a numbered capo.
      if(/\bwith a capo[.! ]*$/i.test(raw)&&!/\bcapo\b.*\bcapo\b/i.test(raw)){
        capoMentions.push(i);
        continue;
      }
      capoLines.push(i);
      const n=raw.match(/\bcapo\b\s*[:=]?\s*(?:(?:on|at)\s+)?(?:the\s+)?(?:fret\s+)?(\d+)(?:st|nd|rd|th)?\b/i);
      capos.add(n?Number(n[1]):/\bno capo\b|\bcapo\s*:\s*none\b/i.test(raw)?0:NaN);
    }
  }
  if(capoMentions.length){
    if(![...capos].some(n=>n>0)){
      capoLines.push(...capoMentions);
      capos.add(NaN);
    }else if(capo==='auto'&&capos.size===1){
      for(const i of capoMentions)adjustments.push({start:i,end:i+1,line:i,column:0,length:lines[i].length,
        reason:'Used the numbered capo instruction elsewhere on the sheet.'});
    }
  }
  const fret=capo==='auto'?(capos.size>1?NaN:[...capos][0]??0):Number(capo);
  if(!Number.isInteger(fret)||fret<0||fret>12){
    locations.push(...capoLines);
    if(lines.some(s=>/\babsolute\b.*\bnot relative to (?:the )?capo\b/i.test(s)))
      throw Error('This sheet uses absolute fret numbers. Check for open strings before choosing capo 0 to keep the printed pitches.');
    if(capos.size>1&&!capos.has(NaN))throw Error('Conflicting capo instructions. Select one guitar part and choose its capo fret manually (0–12).');
    throw Error('Choose the capo fret manually, from 0 to 12.');
  }
  // A generic catalog header can accompany a more precise transcription.
  // Only prefer the latter when all six printed labels corroborate it.
  if(choices===tunings&&!parts&&tuning==='auto'&&headers.size===1&&headers.has(tuningFor('Open G',choices))&&
      lines.some((s,i)=>/^\s*tuning - low e up to g\s*$/i.test(s)&&/^\s*a down to (?:the )?same g\s*$/i.test(lines[i+1]))){
    declarations.add(tuningFor('Open G with raised bass',choices));
  }
  if(!parts&&tuning==='auto'&&headers.size===2&&!headers.has(undefined)){
    // A catalog may name Open D while the author explicitly lowers
    // the same interval pattern a half step. Check both sets of labels.
    const base=headers.has(choices[0])?choices[0]:[...headers].find(h=>h.name==='Open D');
    const alternate=[...headers].find(h=>h!==base);
    const names=alternate.notes.split(' ').reverse();
    const labelled=notes=>lines.some((s,i)=>notes.every((name,j)=>
      lines[i+j]?.match(/^\s*([a-g][#b]?)\s*\|/i)?.[1].toUpperCase()===name.toUpperCase()));
    if(base&&(base===choices[0]||alternate.name==='Open Db')&&
        labelled(names)&&!labelled(base.notes.split(' ').reverse())){
      headers.delete(base);
      for(const i of tuningLines)adjustments.push({start:i,end:i+1,line:i,column:0,length:lines[i].length,warning:true,
        reason:'Two tunings were listed. Used '+alternate.notes+' from the matching string labels. Check before playing.'});
    }
  }
  const selected=tuning==='auto'?(headers.size===1?[...headers][0]:
    !headers.size&&declarations.size===1?[...declarations][0]:undefined):tuningFor(tuning,choices);
  const unclear=!selected&&headers.size===1&&tuning==='auto';
  if(!selected&&!unclear&&(tuning!=='auto'||headers.size)){
    locations.push(...tuningLines);
    const options=[...headers].filter(Boolean).map(t=>t.notes);
    if(tuning==='auto'&&options.length>1)
      throw Error('The tuning headers conflict ('+options.join(' or ')+'). Choose the intended tuning or select one passage.');
    throw Error('Choose the tuning manually. The tuning headers conflict.');
  }
  if(unclear)locations.push(...tuningLines);
  return {selected,fret,switches,unclear,relativeDrop,declared:declarations.size===1?[...declarations][0]:undefined};
}

const blank=s=>'-'.repeat(s.length);

function fretRow(line,marks,record,continued){
  const row=practiceLine(line).match(/^(\s*(?:[a-g][b#]?)?\s*)\|(.+?)\|\|?$/i);
  if(!row){
    if(!/^\s*(?:[a-g][b#]?\s*)?\|/i.test(line))return {reason:'Add an opening | before the frets.'};
    const end=line.lastIndexOf('|');
    if(end===line.indexOf('|'))return {reason:'Add a closing | after the frets.',column:line.trimEnd().length,length:0};
    return {reason:'Check the ending. Close the row with | and put comments on a separate line. A repeat can follow as x2.',column:end+1};
  }
  const change=(column,token,reason,notation)=>record(row[1].length+1+column,token.length,reason,notation);
  for(const match of line.matchAll(/(?<=\d)s(?=\d)/gi))record(match.index,1,'Kept both frets of the slide.',true);
  let body=readDecorations(row[2],marks,change,row[1].trim());
  // Use only a labelled touch exactly one octave above its fretted
  // base. Keep the base width until the chord columns have been read.
  if(marks.artificialPairs.size)body=body.replace(/(?<!\d)(\d{1,2})<(\d{2})>/g,(token,base,touch,x)=>{
    if(!marks.artificialPairs.has(token))return token;
    (row.harmonics??=new Map()).set(row[1].length+1+x,+touch);
    change(x,token,'Used the labelled artificial harmonic one octave above the base fret. Check the sounding pitch.','warning');
    return base+blank(token.slice(base.length));
  });
  if(marks.tieL)body=body.replace(/(?<=\d(?:-+|-*\|-*))L(?=[-|]|$)/g,(s,x)=>{
    change(x,s,'Held the previous note through the L in the key. Check the duration.','warning');
    return '-';
  });
  if(marks.quietG)body=body.replace(/(?<=\d)g(?=[-|]|$)/g,(s,x)=>{
    change(x,s,'Kept the note marked g because the key asks for a quiet attack.','warning');
    return '-';
  });
  body=body.replace(/\{pizz\.{2,}(?:\|\.+)?\}/gi,(s,x)=>{
    change(x,s,'Kept the pizzicato direction on the sheet. Check the articulation.','warning');
    return s.replace(/[^|]/g,'-');
  });
  row.writtenRuns=marks.writtenRuns;
  if(marks.pointHarmonic)body=body.replace(/(?<!\d)(\d{1,2})\((\d{1,2})\)/g,(all,base,touch,x)=>{
    const fret=all==='0(7)'?19:+touch;
    if(all!=='0(7)'&&(+base+12!==fret||fret>24||String(+base)!==base))return all;
    (row.harmonics??=new Map()).set(row[1].length+1+x,fret);
    change(x,all,'Used the sounding pitch from the harmonic key. Check the touch fret and base position.','warning');
    return base+blank(all.slice(base.length));
  });
  if(marks.trillPair)body=body.replace(/(?<!\d)(\d{1,2})tr(\d{1,2})(?=[-|]|$)/g,(s,a,b,x)=>{
    if(+b>24||+b<=+a||+b- +a>2||String(+b)!==b)return s;
    change(x,s,'Practice the main trill note once. The alternation with fret '+b+' stays on the sheet.','warning');
    return a+blank(s.slice(a.length));
  });
  if(marks.diveD)body=body.replace(/(?<=\d-*)\(D\)/g,(s,x)=>{
    change(x,s,'Kept the labelled dive bomb on the sheet. Check the pitch effect after the attack.','warning');
    return '---';
  });
  if(marks.prefixHarmonic)body=body.replace(/(?<=[-|]|^)<>-?(5|7|12)(?=[-|]|$)/g,(token,n,x)=>{
    const gap=token.length-n.length;
    (row.harmonics??=new Map()).set(row[1].length+1+x+gap,({5:24,7:19,12:12})[n]);
    change(x,token,'Used the natural harmonic key before the touch fret. Check the sounding pitch.','warning');
    return '-'.repeat(gap)+n;
  });
  if(marks.naturalBrackets||marks.naturalAngles)body=body.replace(/\[(5|7|12)\]|<(5|7|12|19|24)>/g,(all,square,angle,x)=>{
    if(+angle>12&&(!marks.naturalAngles?.has(+angle)||/\d/.test(body[x-1])))return all;
    if(!marks.naturalBrackets&&(square||!marks.naturalAngles.has(+angle)))return all;
    const fret=square||angle;
    (row.harmonics??=new Map()).set(row[1].length+2+x,({5:24,7:19,12:12,19:19,24:24})[fret]);
    change(x,all,'Used the sounding pitch for the labelled natural harmonic. Check the touch fret.','warning');
    return '-'+fret+'-';
  });
  if(marks.bendCaret)body=body.replace(/(?<!\d)(\d{1,2})b\^(\d{1,2})(?!\d)/gi,(s,a,b,x)=>{
    if(+a>=+b||+b>24)return s;
    marks.bent=true;
    change(x,s,'Used the starting fret for the bend shown in the key. Check the destination.','warning');
    return a+blank(s.slice(a.length));
  });
  if(marks.bend)body=body.replace(/(?<!\d)(\d{1,2})b(\d{1,2})-+\(\2\)r\1(?!\d)/gi,(s,a,b,x)=>{
    if(+a>=+b||+b>24)return s;
    marks.bent=true;
    change(x,s,'Matched the held bend target and release to the starting fret. Check for a second pick.','warning');
    return a+blank(s.slice(a.length));
  });
  if(marks.prebendKey)body=body.replace(/(?<=-)pb(?=\d{1,2}(?:-|$))/gi,(s,x)=>{
    change(x,s,'Used the written fret for the pre-bend. Check the sounding pitch.','warning');
    return '--';
  });
  if(marks.repeatedTriples)for(const m of body.matchAll(/(?<!\d)([3-9])\1\1(?!\d)/g))
    (row.trills??=new Set()).add(row[1].length+1+m.index);
  if(/\b0[1-9]0\b.*\b0[1-9]0\b/.test(body))row.openFigure=true;
  if(marks.caret)for(const m of row[2].matchAll(/(?<!\d)([3-9])(\^\([\d /]+\))\1\1\2/g))
    (row.doubleAttack??=new Set()).add(row[1].length+1+m.index+1+m[2].length);
  if(marks.bend)body=body.replace(/(?<=\d)B\((?:full|[01]?\.5|\.25)\)/gi,(s,x)=>{
    change(x,s,'Kept the bend size on the sheet without adding another attack. Check the bend.','warning');
    return blank(s);
  });
  if(marks.octaveTouch||marks.tappedKey)body=body.replace(/(?<!\d)(\d{1,2})\((\d{2})(?:\)|(?=-))/g,(all,base,touch,x)=>{
    if((+touch!==+base+12&&!(marks.tappedKey&&+touch===+base+19))||+touch>24||String(+base)!==base)return all;
    if(!all.endsWith(')')&&!marks.touches.has(all+')'))return all;
    change(x,all,marks.tappedKey?'Used the tapped harmonic pitch. Check the touch fret.':
      'Used the octave pitch of the artificial harmonic. Check the touch fret.','warning');
    (row.harmonics??=new Map()).set(row[1].length+1+x,+touch);
    return base+blank(all.slice(base.length));
  });
  body=body.replace(/(?<=\d) (?=\(\d+\))/g,(s,x)=>{
    change(x,s,'Kept the space before the parenthesized fret in its printed column.');
    return '-';
  });
  if(marks.slightBend)body=body.replace(/(?<=\d)sb(?=-|\||$)/gi,(s,x)=>{
    marks.bent=true;
    change(x,s,'Kept the attack of a labelled slight bend. Check the pitch effect.','warning');
    return '--';
  });
  if(marks.bend)body=body.replace(/(?<![\db])(\d{1,2})b(?:\1b){2,}(?=[-|]|$)/gi,(s,fret,x)=>{
    marks.bent=true;
    change(x,s,'Kept each repeated bend on the same fret. Check the number of attacks.','warning');
    return s.replace(/b/gi,'-');
  });
  if(marks.pickKey)body=body.replace(/(?<=\d)tp(?=[-|]|$)/gi,(s,x)=>{
    change(x,s,'Kept one written attack for tremolo picking. Check the repetitions.','warning');
    return '--';
  });
  if(marks.underscoreHold)body=body.replace(/(?<=\d)_{2,}(?=[-|\d]|$)/g,(s,x)=>{
    change(x,s,'Held the preceding note. Check the duration and any repeated pick.','warning');
    return blank(s);
  });
  if(marks.plusTie&&!marks.harmonic)body=body.replace(/(?<!\d)(\d{1,2})\+(-*)(\d{1,2})(?!\d)/g,(s,a,gap,b,x)=>{
    if(+a>24||+b>24||String(+a)!==a||String(+b)!==b)return s;
    const tie=a===b;
    change(x,s,tie?'Held the tied fret without a second attack. Check the duration.':
      'The pitches differ under this tie. Kept both frets. Check the connection.','warning');
    return a+'-'+gap+(tie?blank(b):b);
  });
  if(marks.graceFret&&!marks.ghost&&!marks.hold)body=body.replace(/\((\d{1,2})\)(?=\d{1,2}p-)/g,(s,n,x)=>{
    change(x,s,'Included the marked grace note before the pull-off. Check its timing.','warning');
    return '-'+n+'-';
  });
  if(marks.restKey)body=body.replace(/(?<=-)r(?=-)/gi,(s,x)=>{
    change(x,s,'Read the rest from the key. Check its duration in playback.','warning');
    return '-';
  });
  body=readBends(body,marks,change);
  if(marks.slide)body=body.replace(/(?<=\d)s (?=\d)/gi,(s,x)=>{
    change(x,s,'Kept the two written slide frets in their original columns.','warning');
    return '--';
  });
  body=body.replace(/(?<=\d\|)~+(?=-)/g,(s,x)=>{
    change(x,s,'Continued the vibrato across the barline without another attack.','warning');
    return blank(s);
  });
  if(!marks.ghost&&!marks.hold)body=body.replace(/(?<!\d)(\d{1,2})(?:h?b)?[~-]+\(\1\)/gi,(all,fret,x)=>{
    const at=all.indexOf('(');
    change(x+at,all.slice(at),'Treated the same fret in parentheses as a continuation. Check the timing.','warning');
    return all.slice(0,at)+blank(all.slice(at));
  });
  // A labelled hold is a continuation only if the preceding bar on
  // this same string ends on that fret. Leave mismatches for review.
  if((marks.hold||marks.tiedRhythm||marks.letRing)&&!marks.ghost)body=body.replace(/\|(-*)\((\d{1,2})\)/g,(all,gap,fret,offset)=>{
    // Each preceding continuation must itself validate. The first
    // mismatch remains in the body and blocks the whole group.
    const before=body.slice(0,offset);
    if((before.match(/(\d+)b?[-~]*$/i)||before.match(/\((\d+)\)[-~]*$/))?.[1]!==fret)return all;
    change(offset+1+gap.length,'('+fret+')','Held the preceding fret across the barline without another attack.',marks.hold?false:'warning');
    return '|'+blank(all.slice(1));
  });
  let offset=-1;
  const cleaned=body.split('|').map(bar=>{
    const base=offset+1;
    offset=base+bar.length;
    if(/^ +(?:x\d+,? *)?$/i.test(bar))return ' '.repeat(bar.length);
    if(/^=+-*$/.test(bar)&&
        (marks.sustainKey&&base>0&&/\d=+$/.test(body.slice(0,base-1))||
        (marks.heldKey||marks.chordHold===base)&&(/\d=+(?:\|=+)*\|$/.test(body.slice(0,base))||
          row.harmonics?.size&&/<(?:5|7|12)>=+(?:\|=+)*\|$/.test(row[2].slice(0,base))||
          continued&&/^(?:=+\|)*$/.test(body.slice(0,base))))){
      change(base,bar,'Continued the preceding note without another attack. Check the duration.','warning');
      return blank(bar);
    }
    if(/^[ -]+$/.test(bar)&&bar.includes(' ')){
      const x=bar.indexOf(' ');
      change(base+x,bar.slice(x),'Completed the empty string with dashes up to the barline.');
      return blank(bar);
    }
    function simplify(pattern,reason,kind='notation'){
      bar=bar.replace(pattern,(s,...args)=>{
        const x=args.at(-2);
        if(kind==='muted')marks.muted=true;
        change(base+x,s,reason,kind!=='adjustment');
        return blank(s);
      });
    }
    if(marks.bend)simplify(/(?<=\d)b\((?:\d+|\d+\/\d+) steps?\)/gi,'Kept the starting fret of a bend marked in steps.','adjustment');
    if(marks.prebend)simplify(/pbr(?=\d)/gi,'Kept the printed fret of the pre-bend release.','adjustment');
    if(marks.ghost){
      if(marks.includeGhosts)bar=bar.replace(/(?<=^|[-x)])\(([0-9]|1\d|2[0-4])\)(?=[-x(]|$)/gi,(s,fret,x)=>{
        change(base+x,s,'Included this parenthesized ghost fret as a practice note. Check the optional part.','warning');
        return '-'+fret+'-';
      });
      if(marks.slideOut)simplify(/(?:\(\d{1,2}\)[\\/])+\(\d{1,2}\)[\\/]?/g,
        'Skipped slides between marked ghost notes.','muted');
      simplify(/(?<![br])\([\\/]?\d{1,2}(?:[\\/]\d{1,2})?\)/gi,'Skipped a ghost note marked in the legend.','muted');
      simplify(/(?<![br])\((?:(\d)\1{2,}|\d(?:-\d)+)\)/gi,
        'Skipped grouped ghost notes marked in the legend.','adjustment');
      simplify(/(?<![br])\((?:[0-9]|1\d|2[0-4])(?:b|(?:[hp](?:[0-9]|1\d|2[0-4]))+)\)/gi,
        'Skipped the parenthesized technique marked as a ghost note.','adjustment');
    }
    if(marks.palm)simplify(/(?<=\d-*)PM(?=-|$)/gi,'Kept the pitch of the palm-muted fret.');
    if(marks.vKey)simplify(/(?<=\d)v+(?=-|$)/gi,'Kept the fret under the vibrato mark.','adjustment');
    else if(marks.possibleVibrato)bar=bar.replace(/(?<=\d)v(?=-|$)/g,(s,x)=>{
      change(base+x,s,'Kept the printed fret and read repeated trailing v marks as vibrato. Check the effect.','warning');
      return '-';
    });
    if(marks.upKey)bar=bar.replace(/(?<=\d)BU(?=-|$)/gi,(s,x)=>{
      marks.bent=true;
      change(base+x,s,'Used the starting pitch of the bend up. Check the bend.','warning');
      return blank(s);
    });
    if(marks.trillCaret)simplify(/(?<=\d)\^{2,}(?=-|$)/g,'Kept the base pitch under the trill. Check the ornament.','adjustment');
    simplify(/(?<=\d)\([hp]\)(?=\d)/gi,'Kept both frets of the hammer-on or pull-off.','adjustment');
    simplify(/\((?:palm mute|sustain|tremolo pick)\)/gi,'Kept the playing instruction without adding a note.','adjustment');
    if(marks.dotPalm&&!/\d\.+\d/.test(bar))simplify(/\.+/g,'Read the marked dots as palm muting.','adjustment');
    if(marks.trill)simplify(/TR/g,'Kept the trill instruction on the sheet without adding attacks.','adjustment');
    if(marks.pinchPH)simplify(/\(PH\)/gi,'Kept the base fret of the pinch harmonic.','adjustment');
    if(marks.scrape)simplify(/x\\+/gi,'Skipped a pick scrape marked in the legend.','muted');
    if(marks.dead)simplify(/(?<=x-*)[\\/](?=-*x)/gi,'Read a slide between muted strings without adding a pitch.','adjustment');
    if(marks.dead&&marks.slideOut)simplify(/(?<=x)[\\/](?=-|$)/gi,'Kept the slide off a muted string without adding a pitch.','adjustment');
    if(marks.dead)simplify(/x/gi,'Skipped a dead note marked in the legend.','muted');
    simplify(/(?<=[\d~hp-]) (?=[\d~\/-])|^ (?=[\d-])|(?<=[\d-]) $/gi,'Read a single space as a dash. Fret positions stay in place.','adjustment');
    simplify(/(?<=\d)s(?==+\d)/gi,'Kept the frets on both sides of the slide.');
    if(marks.slide)simplify(/(?<=\d-*)s(?=-*\d)|(?<=\d)s(?=-*$)|(?<=^-*)s(?=\d)/gi,'Kept the written slide frets.','adjustment');
    if(marks.tap)simplify(/t(?=\d)/gi,'Kept the tapped fret.');
    if(marks.vibrato)simplify(/~+/g,'Kept vibrato without an extra attack.');
    if(marks.bendSize)simplify(/(?<!\d)B(?=-|$)/g,'Kept the printed bend direction.','adjustment');
    // Do not treat a bend destination such as 7b9 as a second attack.
    if(/\d/.test(bar)){
      simplify(/(?<=\d)(?:h?-*b)(?!\d)/gi,'Play the starting fret once for the bend.','adjustment');
      simplify(/(?<=-)(?:full|hold)(?=-)/gi,'Kept the fret without adding an attack for the instruction.');
      simplify(/[~\\/]+/g,'Kept the written frets without adding attacks for slide or vibrato marks.');
    }
    return bar;
  }).join('|');
  const invalid=cleaned.replace(/(^|\|) +(?=\||$)/g,blank).match(/[^0-9=hp*|\-]/i);
  if(invalid){
    const symbol=invalid[0].toLowerCase();
    let reason='Unsupported mark “'+invalid[0]+'”. Replace it with a dash or write the fret to play.';
    if(symbol==='o')reason='Is this a repeat dot or an open string? Pair repeat dots beside a double bar, or write 0 to play an open string.';
    if(symbol==='<'||symbol==='['){
      const token=cleaned.slice(invalid.index).match(/^(?:<\d{1,2}>|\[\d{1,2}\])/);
      if(token)return {reason:'Check the harmonic or bracketed fret. Replace the whole mark with the fret for the pitch to practice.',
        column:row[1].length+1+invalid.index,length:token[0].length};
    }
    if(symbol===' ')reason='Space inside a bar. Use dashes between frets to keep the columns aligned.';
    if(symbol==='x')reason=/^x\d/i.test(cleaned.slice(invalid.index))?
      'Is this a repeat count? Move it after the closing | for a repeat, or add “x Dead note” on its own line for a mute followed by a fret.':
      'Unlabelled x. Add “x Dead note” on its own line if these notes are muted.';
    if(symbol==='('&&/b/i.test(cleaned[invalid.index-1]||''))reason='Check the bend destination and release. Use a higher target fret and return to the original fret.';
    else if(symbol==='(')reason=/^\(\d+(?:-+\d+)+\)/.test(cleaned.slice(invalid.index))?
      'Several frets are grouped in parentheses. Replace the parentheses with dashes to play the frets, or replace the entire group with dashes to skip it.':
      marks.ghost?'Check the ghost note. Write the fret in parentheses, for example (7).':
      marks.hold?'Check the held note against the last fret on this string before the barline.':
      'Parenthesized fret. Add “(n) Ghost note” on its own line to skip ghost notes, or write the fret to play.';
    if(symbol==='b'||symbol==='r')reason=!marks.bend?'Numbered bend. Add “b Bend” on its own line if b means bend.':
      !marks.release&&/r\d/i.test(body)?'Add “r Release” on its own line if r means release.':
      symbol==='r'?'Release without a matching bend. Check the starting fret on this string or write the note to play.':
      'Check the bend. Bend up to a higher fret (up to 24) and return to the starting fret, or write only the starting note.';
    const instruction=cleaned.slice(invalid.index).match(/^(?:repeat|play|beat|time|hold|palm)\b/i);
    if(instruction)return {reason:'Move the instruction onto a separate line. Replace its letters and spaces with dashes to keep the frets aligned.',
      column:row[1].length+1+invalid.index,length:instruction[0].length};
    return {reason,column:row[1].length+1+invalid.index};
  }
  if(cleaned!==row[2])marks.simplified=true;
  if(marks.nh)for(const m of line.matchAll(/(?<!\d)(5|7|12)NH/gi))
    (row.harmonics??=new Map()).set(m.index,({5:24,7:19,12:12})[m[1]]);
  if(marks.harmonic)for(const m of line.matchAll(/(?<!\d)(5|7|12)\+(?!\d)/g))
    (row.harmonics??=new Map()).set(m.index,({5:24,7:19,12:12})[m[1]]);
  row[2]=cleaned;
  return row;
}

// A repeat-sign diagram is safe to distinguish from music only when the
// entire block is a named key, contains no frets and has mirrored dots.
function repeatDiagram(lines,start,count){
  const group=lines.slice(start,start+count);
  return group.length===count&&group.some(s=>/\|\s+repeat signs\s*$/i.test(s))&&
    group.every(s=>/^\s*\|[O-]+ +[-O]+\|(?:\s+repeat signs)?\s*$/i.test(s))&&
    group.filter(s=>/\|O-+ +-+O\|/.test(s)).length===2;
}

function readSharedMarks(strings,marks,record,previousChord){
  const blank=(i,x,n,reason,kind)=>{
    const s=strings[i];
    strings[i]=s.slice(0,x)+'-'.repeat(n)+s.slice(x+n);
    record(i,x,n,reason,kind);
  };
  readDirections(strings,marks,blank);
  // A repeated stroke count sits in an empty column across the entire
  // chord. A single x followed by a fret is still ambiguous.
  if(!marks.dead)for(const [i,s] of strings.entries()){
    const counts=[...s.matchAll(/(?<=-)x[2-9](?=-)/gi)];
    if(counts.length<2&&!marks.groupRepeat)continue;
    for(const m of counts){
      const left=s.slice(0,m.index).split('|').at(-1);
      if(!/\d-+$/.test(left)||!strings.every((line,j)=>i===j||line.slice(m.index,m.index+2)==='--'))continue;
      // Confirm a preceding strum pattern on more than one string.
      if(strings.filter(line=>/\d-+$/.test(line.slice(0,m.index))).length<2)continue;
      blank(i,m.index,2,'Kept the chord repeat count on the sheet. Play the written attacks once.','warning');
    }
  }
  if(marks.slideOut)for(let x=0;x<strings[0].length;x++){
    const muted=strings.flatMap((s,i)=>/^x[\\\/](?:-|[|])/i.test(s.slice(x))?[i]:[]);
    if(muted.length<2||!strings.every((s,i)=>muted.includes(i)||s.slice(x,x+2)==='--'))continue;
    for(const i of muted)blank(i,x,2,'Read the stacked muted slides as unpitched. Check the rhythm.','warning');
  }
  // Two pairs of dots at the same bar edges indicate a repeat.
  for(const m of strings[0].matchAll(/\|[^|]+\|/g)){
    const left=m.index+1,right=m.index+m[0].length-2;
    if(right<=left||!strings.every(s=>s[left-1]==='|'&&s[right+1]==='|'))continue;
    const dots=strings.flatMap((s,i)=>/[.´]/.test(s[left])&&s[right]===s[left]?[i]:[]);
    if(dots.length!==2||strings[dots[0]][left]!==strings[dots[1]][left])continue;
    for(const i of dots)for(const x of [left,right])
      blank(i,x,1,'Read the paired repeat dots. Play the written notes once.','warning');
  }
  if(strings.some(s=>/\/\/ +pickslide +\/\//i.test(s))&&
      strings.every(s=>/^[a-g]\|-+(?:\/\/ +(?:pickslide +)?\/\/-+)?\|$/i.test(s))){
    strings.forEach((s,i)=>{
      if(!s.includes('//'))return;
      blank(i,s.indexOf('|')+1,s.length-s.indexOf('|')-2,'Kept the labelled pick slide as an unpitched gap.');
    });
  }
  if(!marks.dead&&strings.every(s=>/\|(?:--|x[2-9])\|$/i.test(s))&&
     strings.filter(s=>/\|x[2-9]\|$/i.test(s)).length===1&&strings.every(s=>s.length===strings[0].length)){
    strings.forEach((s,i)=>{
      if(!s.endsWith('--|'))record(i,s.length-3,2,'Read the final repeat count as an instruction. Play the preceding music once.');
      strings[i]=s.slice(0,-3);
    });
  }
  // A complete parenthesized chord at the left edge can carry across a
  // line break. Require every string and fret of the last attack to agree.
  if(!marks.ghost&&(previousChord?.length>1||marks.tiedRhythm&&previousChord?.length===1)){
    const held=strings.map(s=>s.match(marks.tiedRhythm?/^(?:[a-g][#b]?)?\s*\|-?(\(\d{1,2}\))/i:
      /^[a-g][#b]?\s*\|(\(\d{1,2}\))/i)?.[1]);
    if((marks.tiedRhythm||held.filter(Boolean).length===previousChord.length)&&
       held.every((token,i)=>!token||previousChord.some(n=>n.string===i+1&&token==='('+n.fret+')'))){
      held.forEach((token,i)=>{
        if(token)blank(i,strings[i].indexOf(token),token.length,'Continued the preceding chord without another attack. Check the timing.',marks.tiedRhythm?'warning':undefined);
      });
    }
  }
  // In a repeated parenthesized pickup pattern, a marked open string
  // can sit on top of an otherwise complete chord. Leave isolated
  // parentheses and conflicting symbol keys for manual correction.
  if(marks.repeatedPickup&&!marks.ghost&&!marks.hold&&!marks.octaveTouch){
    strings.forEach((s,i)=>{
      for(const {index:x} of s.matchAll(/(?<=-)\(0\)(?=-)/g)){
        if(!strings.some((other,j)=>i!==j&&/^(?:1\d|2[0-4])$/.test(other.slice(x,x+2))&&
            !/\d/.test(other[x-1])&&!/\d/.test(other[x+2])))continue;
        strings[i]=strings[i].slice(0,x)+'-0-'+strings[i].slice(x+3);
        record(i,x,3,'Included the marked open string over the chord. Check whether to play it.','warning');
      }
    });
  }
  // An instruction printed across two strings in otherwise empty space.
  for(let i=0;i<strings.length-1;i++){
    const ordinal=strings[i].match(/(?<=-)\d(?:st|nd|rd|th)(?=-)/i);
    if(i>0&&ordinal&&/^verse-/i.test(strings[i+1].slice(ordinal.index))){
      const x=ordinal.index;
      const notes=strings[i-1].slice(x-1).match(/^\((\d-\d)\)-/);
      if(notes&&!marks.ghost&&!marks.hold){
        blank(i,x,3,'Kept the verse number as an instruction.');
        blank(i+1,x,5,'Kept the verse label as an instruction.');
        const top=strings[i-1];
        strings[i-1]=top.slice(0,x-1)+'-'+notes[1]+'-'+top.slice(x+4);
        record(i-1,x-1,5,'Included the parenthesized verse notes once. Check the ending.','warning');
      }
    }
    const x=strings[i].search(/(?<=-)no(?=-)/i),y=strings[i+1].search(/(?<=-)music(?=-)/i);
    if(x<0||y<0||Math.abs(y-x)>2)continue;
    const a=Math.min(x,y),b=Math.max(x+2,y+5);
    if(strings.every(s=>/^-+$/.test(s.slice(a,b).replace(/no|music/i,'-')))){
      blank(i,x,2,'Kept the “no music” instruction as a gap.');
      blank(i+1,y,5,'Kept the “no music” instruction as a gap.');
    }
  }
  // Repeated xN in gaps immediately following stacks of frets is a
  // strum count. An isolated mark can still be a mute followed by a fret.
  strings.forEach((s,i)=>{
    const counts=Array.from(s.matchAll(/(?<=-)x[2-9](?=-)/gi));
    if(counts.length===1&&marks.repeatCounts.has(counts[0][0].toLowerCase())){
      const x=counts[0].index;
      if((!marks.dead||/^-+\|+$/.test(s.slice(x+2))&&strings.every(row=>/^-+\|+$/.test(row.slice(x+2))))&&
          strings.some(row=>/\d/.test(row.slice(row.indexOf('|')+1,x)))&&
          strings.every((row,j)=>j===i||row.slice(x,x+2)==='--'))
        blank(i,x,2,'Matched the repeat count elsewhere on the sheet. Play the written notes once.',marks.dead?'warning':undefined);
    }
    if(marks.dead||counts.length<2||!counts.every(({index:x,0:token})=>token===counts[0][0]&&
        strings.filter(row=>/\d/.test(row[x-2])).length>=3&&
        strings.every((row,j)=>j===i||row.slice(x,x+2)==='--')))return;
    for(const {index:x} of counts)blank(i,x,2,'Read the repeat count after the chord. Play the chord once.');
  });
  // A chord or stack of mutes gives an x context. Keep isolated marks
  // and possible counts such as x4 available for review.
  for(let x=0;x<strings[0].length;x++){
    const symbols=strings.map(s=>s[x]);
    if(marks.ghost&&symbols.filter(c=>c==='(').length>=2&&strings.every(s=>['()','--'].includes(s.slice(x,x+2)))){
      symbols.forEach((c,i)=>{if(c==='(')blank(i,x,2,'Skipped stacked empty ghost marks with no printed fret.');});
    }
    if(marks.repeatDots&&symbols.filter(c=>c==='O').length===2&&
      strings.every(s=>s[x-1]==='|'||s[x+1]==='|')){
      symbols.forEach((c,i)=>{if(c==='O')blank(i,x,1,'Read paired dots as a repeat sign. Play the written part once.');});
    }
    if(symbols.filter(c=>c==='.').length===2&&symbols.every(c=>c==='.'||c==='-')&&
        strings.every(s=>s.slice(x+1)==='||')){
      symbols.forEach((c,i)=>{if(c==='.')blank(i,x,1,'Read paired dots at the final double bar as a repeat.');});
    }
    if(!marks.dead&&symbols.every(c=>/^[xX\d-]$/.test(c))){
      const mutes=symbols.filter(c=>/^x$/i.test(c)).length;
      const frets=symbols.filter(c=>/\d/.test(c)).length;
      if(mutes>=2||mutes&&frets>=2)symbols.forEach((c,i)=>{
        if(/^x$/i.test(c)&&(!/\d/.test(strings[i][x+1])||mutes>=3&&
            symbols.every((mark,j)=>!/^x$/i.test(mark)||/\d/.test(strings[j][x+1]))))
          blank(i,x,1,'Read the x in this strum as a muted string with no pitch target.',
            /\d/.test(strings[i][x+1])?'warning':undefined);
      });
    }
  }
}

// Keep a complete list of bad systems. Nothing is silently dropped. Only
// an explicit exclusion can convert a subset of a failed preview.
function parse(lines,tuning,capo,range,choices,report={problems:[]}){
  const count=choices[0].open.length;
  const legend=lines.findIndex(l=>/^Notes & Legend\s*$/i.test(l));
  const main=lines.slice(0,range?.end??(legend<0?lines.length:legend));
  const problem=(start,end,issue)=>report.problems.push({start,end,...(typeof issue==='string'?{reason:issue}:issue)});
  const settingsLines=[];
  const duet=count===6&&stackedDuet(lines);
  if(duet&&(!range||duet.bridges.some(i=>range.start<i&&range.end>i+1))){
    const reason=duet.choices.length?'Simultaneous guitar parts share these measures. Choose one complete part before practice.':
      'Simultaneous guitar parts have unclear boundaries or tunings. Separate the guitars and check each setup before practice.';
    problem(duet.line,duet.line+1,reason);
    throw Error(reason);
  }
  const boundary=(!range&&arrangementChoices(lines)[0]?.end) || arrangementBoundary(main,range?.start??0,main.length);
  if(boundary>=0){
    const reason='Multiple arrangements share this file. Select one complete version with its tuning and capo before practice.';
    problem(boundary,boundary+1,reason);
    throw Error('Check line '+(boundary+1)+'. '+reason);
  }
  let config;
  const adjustments=report.adjustments=[];
  const parts=choices===tunings&&tuning==='auto'&&capo==='auto'?guitarParts(lines,s=>tuningFor(s,choices)):undefined;
  try{config=settings(report.notesOnly?noteHeaders(main,adjustments):main,tuning,capo,choices,settingsLines,adjustments,parts);}
  catch(error){
    for(const i of settingsLines)if(i<main.length)problem(i,i+1,error.message);
    throw error;
  }
  const {selected,fret,unclear,declared}=config;
  // Some clipboards flatten the entire symbol key into one line. Read
  // entries in place so saved selections and ignored lines do not move.
  const key=lines.map(l=>l.replace(/^\s*\|?\s*\(\s+\)\s+(?=ghost note\b)/i,'() ')
    .replace(/^\s*\|?\s*(\(n?\)|x\\+|br|[stxbhrp~\/\\])(?:\s*[-:=]\s*|\s+)(?=[a-z])/i,'$1 '))
    .filter(l=>/^(?:\(n?\)|x\\+|br|[stxbhrp~\/\\]) [a-z]/i.test(l));
  const marks={includeGhosts:report.includeGhosts,ghost:key.some(l=>/(?:^|\s|\|)\(n?\)\s+ghost note\b/i.test(l)),
    dead:key.some(l=>/(?:^|\s|\|)x\s+(?:(?:dead|muted)\s*(?:note|string)\b|mute[d]?\s*$)/i.test(l)),
    palm:lines.some(l=>/^\s*\|?\s*pm\s+Palm[- ]mut(?:e|ing)\b/i.test(l)),
    scrape:key.some(l=>/^x\\+ pick scrape\b/i.test(l)),
    tap:key.some(l=>/^t tap\b/i.test(l)),
    vibrato:key.some(l=>/^~ vibrato\b/i.test(l)),
    hold:key.some(l=>/(?:^|\s|\|)\(n\)\s+hold note over bar\s*line\b/i.test(l)),
    slide:key.some(l=>/(?:^|\s|\|)s\s+(?:legato )?slide\b/i.test(l)),
    slideOut:key.some(l=>/^[\\/] slide (?:up|down)\b/i.test(l)),
    bend:key.some(l=>/(?:^|\s|\|)b\s+bend\b/i.test(l)),
    bendRelease:key.some(l=>/^br bend (?:& |and )?release\b/i.test(l)),
    release:key.some(l=>/(?:^|\s|\|)r\s+(?:bend )?(?:release|relase)\b|^br bend (?:& |and )?release\b/i.test(l)),
    prebend:lines.some(l=>/^\s*\|?\s*pbr\s+pre-?bend release\b/i.test(l)),
    rebend:lines.some(l=>/^\s*\|?\s*brb\s+bend release bend\b/i.test(l)),aligned:0};
  const bars=[],layout=[];
  const diagrams=new Set();
  for(let i=0;i<lines.length;i++){
    if(/^\s*\|[-O]/.test(lines[i])&&repeatDiagram(lines,i,count)){
      for(let j=0;j<count;j++)diagrams.add(i+j);
    }
  }
  marks.repeatDots=diagrams.size>0;
  const tuplets=new Set(lines.map(tupletKey).filter(Boolean));
  for(let i=0;i<main.length;i++){
    if(i>=(range?.start??0)&&/^\s*(?:d\.?\s*c\.?|da capo)\s+al\s+coda\s*\.?\s*$/i.test(main[i])){
      adjustments.push({start:i,end:i+1,line:i,column:0,length:main[i].length,warning:true,
        reason:'D.C. al Coda sends you back to the start. Practice plays straight through. Write out the return and jump to the coda for that order.'});
    }
    if(i>=count&&/^\s*(?:\|-+\d+x-+\|\s*)+$/i.test(main[i])&&
        main.slice(i-count,i).every(s=>/^\s*[a-g][#b]?\s*\|/i.test(s))){
      diagrams.add(i);
      if(i>=(range?.start??0))adjustments.push({start:i,end:i+1,line:i,column:0,length:main[i].length,
        reason:'Kept the repeat counts below the strings. Play each passage once.',warning:true});
      continue;
    }
    if(/^\s*\|[- *]/.test(main[i])&&repeatKey(main,i,count)){
      for(let j=0;j<count;j++)diagrams.add(i+j);
      if(i>=(range?.start??0))adjustments.push({start:i,end:i+count,line:i,column:0,length:main[i].length,
        reason:'Kept the repeat symbol key on the PDF. Check the repeat order before playing.',warning:true});
      i+=count-1;
      continue;
    }
    const guide=report.notesOnly&&noteGuide(main,i,count);
    if(guide){
      for(let k=0;k<guide;k++)diagrams.add(i+k);
      if(i>=(range?.start??0))adjustments.push({start:i,end:i+guide,line:i,column:0,length:main[i].length,
        reason:!/\d/.test(main[i])?'Blank dividers stay on the PDF. Check the nearby strings.':
          'Kept the repeated beat count above the strings on the PDF. Check the first notes.',warning:true});
      i+=guide-1;
      continue;
    }
    if(rhythmGuide(main,i,count,tuplets)){
      diagrams.add(i);
      if(i>=(range?.start??0))adjustments.push({start:i,end:i+1,line:i,column:0,length:main[i].length,
        reason:'Kept the rhythm guide above the strings without adding fret targets. Check the timing.',warning:true});
      continue;
    }
    if(count===6&&selected?.name==='Drop Db'&&tuningFor(tuningDiagram(main.slice(i,i+count))||'',choices)===selected){
      for(let j=0;j<count;j++)diagrams.add(i+j);
      if(i>=(range?.start??0))adjustments.push({start:i,end:i+count,line:i,column:0,length:main[i].length,warning:true,
        reason:'Kept the tuning instructions on the PDF. Check the Drop Db open strings before playing.'});
      continue;
    }
    if(diagrams.has(i)||!chordTable(main,i,count,diagrams))continue;
    for(let j=0;j<count;j++)diagrams.add(i+j);
    if(i>=(range?.start??0))adjustments.push({start:i,end:i+count,line:i,column:0,length:main[i].length,warning:true,
      reason:'Kept the named chord shapes on the PDF as a fingering chart. Check the following TAB for the rhythm.'});
  }
  Object.assign(marks,notationKey(lines));
  marks.fractionBend=lines.some(s=>/\bbend down behind (?:the )?nut\b/i.test(s));
  marks.printedTrill=lines.some(s=>/^\s*\|?\s*tr\s+trill\b/i.test(s));
  marks.pointHarmonic=lines.some(s=>/^\s*x\(y\) *[-:=] *harmonic *- *fret x, *point to y\s*$/i.test(s));
  marks.trillPair=lines.some(s=>/^\s*tr\s*[-:=]\s*trill\b/i.test(s));
  marks.pickKey=lines.some(s=>/^\s*\|?\s*tp\s*[-:=]?\s*tremolo pick(?:ing)?\s*$/i.test(s));
  marks.underscoreHold=lines.some(s=>/(?:^|\|\s*\(\s*)_{2,}\s*=\s*hold note\s*\)?\s*$/i.test(s));
  marks.strumDots=lines.some(s=>/chord with the "\.\.".*means to strum that chord/i.test(s));
  marks.tieL=lines.some(s=>/^\s*L\s*[-:=]\s*tied note\b/.test(s));
  marks.slightBend=marks.bend&&lines.some(s=>/^\s*\|?\s*sb\s+slight(?: bend)?\s*$/i.test(s));
  marks.quietG=lines.some(s=>/^\s*\(?(?:the )?g(?: after some notes means| *[-:=]) "?ghost"? notes?,? (?:please )?play (?:them )?quietly\)?\s*$/i.test(s));
  marks.artificialPairs=new Set();
  for(const s of lines){
    const key=s.match(/^\s*((\d|1[0-2])<(\d{2})>)\s*[-:=]\s*artificial harmonic\b/i);
    if(key&&+key[2]+12===+key[3])marks.artificialPairs.add(key[1]);
  }
  marks.vKey=lines.some(s=>/^\s*\|?\s*v\s*[-:=]?\s*vibrato\b/i.test(s));
  marks.possibleVibrato=!lines.some(s=>/^\s*\|?\s*v\b/i.test(s))&&
    main.filter(s=>s.includes('|')&&/\dv[-|]/.test(s)).length>=2;
  marks.letRing=lines.some(s=>/^\s*let ring throughout[.! ]*$/i.test(s));
  if(lines.some(s=>/\bslide between (?:the )?chord changes\b/i.test(s))&&
      main.filter(s=>/\ds[- ]+\d/.test(s)).length>=2)marks.slide=true;
  const angles=new Set();
  const mixedHarmonics=lines.some(s=>/^\s*<(?:5|7|12|19|24|n)>.*\b(?:artificial|pinch|except|not)\b/i.test(s));
  for(const s of lines){
    const key=s.match(/^\s*\|?\s*<\s*(5|7|12|19|24)?\s*>\s*[-:=]?\s*(?:N\.H\.\s*\()?natural harmonics?\b/i)||
      s.match(/^\s*<(12)>\s*[-:=]\s*natural \(octave\) harmonic\b/i);
    if(key)for(const n of key[1]?[+key[1]]:[5,7,12])angles.add(n);
    else if(!mixedHarmonics){
      const natural=s.match(/^\s*<(5|7|12|19|24|n)>\s*[-:=]\s*(?:(?:natural(?: \(open\))?|open(?: \(natural\))?)(?: \(?(?:double )?octave\)?)? harmonics?|harmonic on the open string)(?:,? (?:on the |left hand )?(\d+)(?:th|nd|rd) fret(?: \(pointing with 4th finger of left hand\))?)?\s*$/i);
      if(natural&&(!natural[2]||natural[2]===natural[1]))
        for(const n of +natural[1]?[+natural[1]]:[5,7,12])angles.add(n);
    }
  }
  if(angles.size)marks.naturalAngles=angles;
  marks.prefixHarmonic=lines.some(s=>/^\s*<> +NH +- +natural harmonic\s*$/i.test(s));
  marks.upKey=lines.some(s=>/^\s*\|?\s*bu\s*[-:=]?\s*bend up\b/i.test(s));
  marks.trillCaret=!marks.caret&&lines.some(s=>/^\s*\^+\s*[-:=]\s*trill\b/i.test(s));
  marks.bendCaret=lines.some(s=>/^\s*\|?\s*b\^\s*[-:=]?\s*bend\b/i.test(s));
  marks.naturalBrackets=!marks.artificial&&!marks.pinchKey&&lines.some(s=>
    /(?:\bthese must all be|\[n\]\s*[-:=]?|^)\s+natural harmonics?\b/i.test(s));
  marks.prebendKey=lines.some(s=>/^\s*\|?\s*pb\s*[-:=]?\s*pre-bend\b/i.test(s));
  if(!marks.bend&&marks.implicitReturns){
    marks.bend=marks.release=true;
    const line=main.findIndex((s,i)=>i>=(range?.start??0)&&/\db\d/i.test(s));
    if(line!==-1)adjustments.push({start:line,end:line+1,line,column:0,length:main[line].length,warning:true,
      reason:'Read b and r as bends and releases from repeated matching returns. Check the attacks.'});
  }
  if(marks.explainedBend||marks.exampleBend)marks.bend=true;
  if(marks.rb)marks.release=true;
  if(marks.impliedBends)marks.bend=marks.release=true;
  if(marks.bend&&!marks.release&&!lines.some(s=>/^\s*\|?\s*r\s+[\w-]/i.test(s))){
    const returns=main.filter(s=>s.includes('|')&&/(?<!\d)(\d{1,2})b(\d{1,2})r\1(?=[p\\/-])/.test(s));
    if(returns.length>=3){
      marks.release=true;
      const line=main.indexOf(returns[0]);
      adjustments.push({start:line,end:line+1,line,column:0,length:returns[0].length,warning:true,
        reason:'Read r as release because the same starting frets return after several labelled bends. Check the picked notes.'});
    }
  }
  const repairs=new Map();
  const survey=surveyStrings(lines,count,s=>tuningFor(s,choices),range?.start??0,range?.end??lines.length);
  for(const [start,block] of survey.repairs){
    if(start+count>main.length)continue;
    main.splice(start,count,...block);
    repairs.set(start,block.map((s,i)=>[i,s.indexOf('|'),s.lastIndexOf('|')-s.indexOf('|')+1,
      'Restored the outside barlines from matching string names and margins. Check the measure boundaries.','warning']));
  }
  restoreMargins(main,count,range?.start??0,diagrams,repairs,names=>tuningFor(names,choices));
  const named=identifyGroups(main,choices[0].notes,(start,i,...args)=>{
    if(!repairs.has(start))repairs.set(start,[]);
    repairs.get(start).push([i,...args]);
  },names=>tuningFor(names,choices));
  const fingeringKey=lines.some(s=>/^\s*(?:right hand fingering above tab +)?left hand fingering(?: \(lhf\))? below (?:the )?tab\b/i.test(s))||
    [1,2,3,4].every((n,i)=>lines.some(s=>s.trim().toLowerCase()===n+' - '+['index','middle','ring','little'][i]+' finger'));
  marks.restKey=lines.some(s=>/^\s*r *= *eighth? rest +R *= *quarter rest\s*$/.test(s));
  marks.arpUp=lines.some(s=>/^\s*\^ +[-:=] +arpeggio up\s*$/i.test(s));
  marks.heldKey=lines.some(s=>/^\s*={2,}\s*[-:]\s*(?:length of note, )?note held\b/i.test(s)||/^={2,}\s*-\s*note duration\s*$/i.test(s));
  if(lines.some(s=>/^\s*g\s*[-:=]\s*\(measures? [\d, ]+\)\s*-?\s*grace note\b/i.test(s)))marks.grace=true;
  let used=selected,assumed=false,targets=0,midiNotes=0,previousChord,previousStrings;
  // Lyrics, chord charts, headings, separators and legend prose are not
  // string rows. Still report a missing leading bar or unsupported fret.
  function candidate(line){
    if(report.notesOnly&&/^\s*[a-g][#b]?\s*(?:\+[-\d].*--|\|[-\d]+$|-[\d-]+$)/i.test(line))return true;
    if(/^\s*-+\|\s*(?:guitar|gtr|bass|riff|verse|chorus|solo)\s*\d*\s*\|-+\s*$/i.test(line))return false;
    if(/^\s*\|[a-z][a-z .,'&()-]+\|\s*$/i.test(line)&&/[a-z]{3}/i.test(line))return false;
    // A legend may have no space after the pipe, e.g. "|(n) ghost note".
    // Count rows starting in an ornament or repeat sign as well as frets.
    if(/^\s*\|\s*(?:\(n\)|[^\s|])\s+[a-z]/i.test(line))return false;
    const body=line.match(/^\s*(?:[a-g][b#]?\s*)?\|(.+)/i)?.[1];
    if(body)return /[-=]{2,}|^\|?[-=*\d~(x:\\/hpst].*\||^\|o[-=].*\|/i.test(body);
    if(/^\s*[a-g][b#]?:\|?[-*\d].*--.*\|/i.test(line))return true;
    return /^\s*(?:[a-g][b#]?\s*)?---+[-=\d~|/\\hp]*(?:\d|\|)/i.test(line);
  }
  let needsTuning=false;
  function system(start){
    const changes=[];
    let offsets;
    const adjust=(line,column,length,reason,kind)=>changes.push({start,end:start+count,line,
      column:column+(offsets?.[line-start]||0),length,reason,
      notation:kind===true,warning:kind==='warning'});
    const record=(i,...args)=>adjust(start+i,...args);
    for(const args of repairs.get(start)||[])record(...args);
    let source=main.slice(start,start+count);
    const jump=printedJump(source);
    if(jump){
      adjust(start,jump.x,source[0].length-jump.x,'Kept “'+jump.words+'” on the sheet. Written TAB plays once. Check the repeat order.','warning');
      source=jump.rows;
    }
    offsets=alignLabels(source,record);
    function issue(problem){
      if(problem.column!==undefined)problem.column+=offsets[problem.line-start];
      return problem;
    }
    marks.groupRepeat=source.some(s=>/\|\s*x\s*[2-9]$/i.test(s));
    const strings=prepareRows(source.map((s,i)=>s.slice(offsets[i])),record,marks);
    // A final sustained chord can be written without a key. Require
    // two matching continuations and still check each string separately.
    const tails=strings.map(s=>s.slice(s.indexOf('|')+1).match(/(?<=\d>?={2,}\|)={2,}\|+$/)).filter(Boolean);
    marks.chordHold=tails.length>=2&&tails.every(t=>t.index===tails[0].index)?tails[0].index:null;
    readSharedMarks(strings,marks,record,previousChord);
    previousChord=undefined;
    const rows=strings.map((s,i)=>fretRow(s,marks,(...args)=>adjust(start+i,...args),
      previousStrings&&s.split('|',1)[0]===previousStrings[i].split('|',1)[0]&&
      /\d>?=+\|(?:=+\|)*$/.test(previousStrings[i])));
    const bad=rows.findIndex(r=>r.reason);
    if(bad>=0)return issue({line:start+bad,...rows[bad]});
    if(marks.trill)for(let i=1;i<count;i++){
      for(const m of strings[i].matchAll(/(?<!\d)(\d)(\d)\1(?!\d)/g)){
        if(+m[2]<=+m[1]||strings[i-1].slice(m.index+1,m.index+3)!=='TR')continue;
        (rows[i].trills??=new Set()).add(m.index);
      }
    }
    const names=rows.map(r=>r[1].trim()).reverse();
    if(names.some(Boolean)&&!names.every(Boolean))return {line:start+rows.findIndex(r=>!r[1].trim()),
      reason:'Missing string name. Label every string or leave them all unlabelled.'};
    const byStrings=names[0]?tuningFor(names.join(' '),choices):undefined;
    // Override a generic Standard header only when a tuning instruction
    // and the complete set of printed string labels agree.
    const override=!bars.length&&tuning==='auto'&&declared&&declared===byStrings&&declared!==selected&&
      (selected===choices[0]||selected?.name+' variant'===declared.name||
       selected?.name==='Open G'&&declared.name==='Open G with raised bass');
    if(override){
      adjust(start,0,rows[0][1].trim().length,'Used '+declared.name+' from the tuning note and matching string labels. Check the tuning before playing.','warning');
    }
    if(unclear&&(!byStrings||byStrings===choices[0]))needsTuning=true;
    if(names[0]&&!byStrings)return 'Check the string names and instrument. The printed tuning reads '+names.join(' ')+
      ' from low to high. Put the highest string first and check any repeated labels.';
    const current=override?declared:used||byStrings||choices[0];
    if(tuning==='auto'&&(current.confirmOctaves||byStrings?.confirmOctaves))return 'Confirm the tuning for the two G strings. Choose CGCGGC only if both are G3.';
    const assignment=parts&&parts.assignments.get(start);
    if(parts&&!assignment)return 'Label this passage with its guitar number or choose one tuning and capo manually.';
    if(config.relativeDrop&&tuning==='auto'&&current.name==='Drop Db'&&byStrings?.name==='Drop D'){
      adjust(start,0,rows[0][1].length,'Used Drop D lowered a half step as specified in the tuning note. Check the open pitches.','warning');
    }else if(byStrings&&byStrings!==current&&byStrings!==assignment?.part.tuning&&tuning==='auto'&&!(selected===current&&byStrings===choices[0]))
      return 'String labels indicate '+byStrings.notes+' but the tuning is '+current.notes+'. Choose the intended tuning or separate the passages.';
    const spill=alignParsedRows(rows,record);
    // If only a trailing vibrato spills past the shared final bar,
    // shorten that decoration without moving any attack or internal bar.
    for(const [i,row] of rows.entries()){
      if(!/\d~\|\s*$/.test(strings[i])||!/\d-$/.test(row[2])||!rows.every(r=>r===row||r[2].length+1===row[2].length))continue;
      record(i,row[1].length+row[2].length,1,'Aligned the final bar after the vibrato. Check the last note.','warning');
      row[2]=row[2].slice(0,-1);
    }
    const open=current.open.map(m=>m+fret);
    const move=config.switches.findLast(m=>m.line<start);
    const offset=move?move.fret-fret:0;
    const read=readSystem(rows,start,assignment?.part.open||open,adjust,spill,marks.pairs,report.even);
    if(read.reason)return issue(read);
    const discrepancy=checkAttacks(source,read.system,assignment?.part.open||open);
    if(discrepancy)return {line:start+discrepancy.row,reason:discrepancy.reason};
    if(offset){
      for(const note of read.system.flat(2)){
        note.fret+=offset;
        note.midi+=offset;
        if(note.fret+fret>24)return {line:start+note.string-1,reason:'The capo change would put a note above fret 24. Check the capo and written frets.'};
      }
      adjust(start,0,strings[0].length,'Capo changes to '+move.fret+' on line '+(move.line+1)+'. Keep capo '+fret+
        ' and play '+offset+(offset===1?' fret':' frets')+' higher here. Check the score.','warning');
    }
    if(assignment){
      const {part,inferred}=assignment;
      for(const note of read.system.flat(2)){
        note.fret=note.midi-open[count-note.string];
        if(note.fret<0||note.fret+fret>24)return {line:start+note.string-1,
          reason:'Guitar '+part.id+' exceeds fret 24 on the shared setup. Select the part and set its tuning and capo.'};
      }
      adjust(start,0,strings[0].length,(inferred?'Inferred guitar ':'Used guitar ')+part.id+
        ' ('+part.tuning.name+', capo '+part.capo+'). '+(part===parts.base?'Kept the written frets.':'Adjusted frets for the shared tuning and capo.')+
        ' Check the part and positions.','warning');
    }
    if(!used||override){used=current;assumed=!byStrings;}
    append(read,changes,start,strings,source);
  }
  function append(read,changes,start,strings,source){
    adjustments.push(...changes.sort((a,b)=>a.line-b.line||a.column-b.column));
    marks.aligned+=read.aligned;
    bars.push(...read.system);
    layout.push(...read.geometry);
    previousChord=read.system.at(-1).at(-1);
    previousStrings=strings;
    if(fingeringKey&&source.length===count)for(let i=start+count;i<Math.min(main.length,start+count*2-1);i++){
      if(!fingeringGuide(main[i],source))break;
      diagrams.add(i);
      adjustments.push({start:i,end:i+1,line:i,column:0,length:main[i].length,warning:true,
        reason:'Read the numbers aligned below the frets as left-hand fingering. Check the finger changes.'});
    }
    // Bound the actual MIDI output, independent of printed barlines or
    // how many practice measures a dense run needs.
    for(const bar of read.system){
      targets+=bar.length;
      for(const chord of bar)midiNotes+=new Set(chord.map(n=>n.midi)).size;
    }
    if(targets>maxMidiAttacks||midiNotes>maxMidiNotes)
      throw Error('Choose a shorter passage. Practice MIDI supports up to 12,000 targets and 24,000 notes.');
  }
  // A practice example after the ending needs explicit review even
  // when its numeric columns could be read as another passage.
  const appendix=report.notesOnly?main.findIndex((s,i)=>i>=count&&/^\s*(?:Notes(?: and Legend)?|Legend)\s*$/i.test(s)):-1;
  // A star can be a repeat dot in one system and a harmonic in
  // another. Simplifying a different system cannot resolve that pitch.
  marks.octaveStar=report.notesOnly&&lines.some(s=>/\*\s*[-:=]?\s*(?:natural )?harmonics?\b/i.test(s));
  if(report.notesOnly)Object.assign(marks,noteConventions(lines,main));
  const starHarmonics=marks.octaveStar&&!marks.keyedStars&&
    main.some(s=>/\d\*|\*\d/.test(s.replace(/(?<!\d)12\*/g,'---')));
  // Accept attacks directly from printed columns. Do not route this
  // result through fretRow, readSystem or any barline reconstruction.
  function columns(start,end,plain=false,issue){
    if(parts||unclear||declared||config.switches.length||starHarmonics||appendix>=0&&start>=appendix)return;
    const source=lines.slice(start,end);
    const rows=noteRows(source,marks,end-start===count?previousStrings:undefined);
    if(!rows)return;
    const full=end-start===count;
    const named=!!rows.labels[0];
    const byStrings=named&&full?tuningFor([...rows.labels].reverse().join(' '),choices):undefined;
    if(full&&named&&!byStrings)return;
    const current=used||byStrings||choices[0];
    if(tuning==='auto'&&(current.confirmOctaves||byStrings?.confirmOctaves))return;
    if(byStrings&&byStrings!==current&&tuning==='auto'&&!(selected===current&&byStrings===choices[0]))return;
    const strings=full?source.map((_,i)=>i+1):stringNumbers(rows.labels,current);
    if(!strings)return;
    if(!full)rows.reasons.add((strings.length===1?'Only string '+strings[0]+' is':
      'Only strings '+strings.join(', ')+' are')+' shown. Check that the other strings are silent.');
    const changes=[];
    const adjust=(line,column,length,reason,kind)=>changes.push({start,end,line,column,length,reason,warning:kind==='warning'});
    const open=current.open.map(m=>m+fret);
    const read=readFretColumns(rows,start,open,strings,adjust);
    if(read.reason)return read;
    const printed=Array(count).fill('');
    strings.forEach((n,i)=>printed[n-1]=source[i]);
    const discrepancy=checkAttacks(printed,read.system,open);
    if(discrepancy)return {line:start+strings.indexOf(discrepancy.row+1),reason:discrepancy.reason};
    if(!plain||rows.reasons.size){
      if(!rows.reasons.size)rows.reasons.add('Read the printed fret columns. Check the chords and note order.');
      const message='Notes Only · '+[...rows.reasons].join(' ');
      if(issue?.column!==undefined&&issue.line>=start&&issue.line<end)
        adjust(issue.line,issue.column,issue.length??1,message,'warning');
      else adjust(start,0,source[0].length,message,'warning');
      report.simplifiedGroups=(report.simplifiedGroups||0)+1;
    }
    if(!used){used=current;assumed=!named||!full;}
    append(read,changes,start,full?source:undefined,source);
    return true;
  }
  if(report.notesOnly)for(const start of bareGroups(main,count,range?.start??0))named.add(start);
  for(let line=range?.start??0;line<main.length;){
    if(diagrams.has(line)||!candidate(main[line])&&!named.has(line)){line++;continue;}
    let start=line;
    while(line<main.length&&!diagrams.has(line)){
      if(named.has(line))line+=count;
      else if(candidate(main[line]))line++;
      else break;
    }
    // Some sheets copy the empty lowest string above a full named group.
    // Only accept an exact duplicate, never drop a fretted seventh row.
    const groupStart=start;
    if(line-start===count+1&&main[start]===main[line-1]&&/^[a-g][b#]?\|[-|]+$/i.test(main[start])){
      const names=main.slice(start+1,line).map(s=>s.match(/^([a-g][b#]?)\|/i)?.[1]);
      if(names.every(Boolean)&&tuningFor(names.reverse().join(' '),choices)){
          diagrams.add(start++);
      }
    }
    const length=line-start;
    if(length%count){
      const attempt=report.notesOnly&&length<count&&columns(start,line);
      if(attempt===true)continue;
      previousStrings=undefined;
      previousChord=undefined;
      if(attempt?.column!==undefined){
        problem(start,line,attempt);
        continue;
      }
      const hint=length===4||length===5?' Choose the matching bass instrument if needed.':
        length===7&&count===6?' Check for an extra line or a seven-string arrangement. Only remove a line if you know it is not part of the music.':'';
      problem(start,line,'Found '+length+' string lines. Expected groups of '+count+'.'+hint);
      continue;
    }
    for(let i=start;i<line;i+=count){
      const block=main.slice(i,i+count);
      const wide=block.findIndex(row=>row.length>150);
      // The regular reader also accepts stars as repeat dots. Do not let
      // that interpretation turn a labelled touch into an ordinary fret.
      const touch=marks.keyedStars||starHarmonics?block.findIndex(row=>/\d\*|\*\d/.test(row)):-1;
      // Straight fret columns need no notation parser. For richer TAB
      // preserve known techniques when the full reader understands them.
      if(report.notesOnly&&wide<0&&!repairs.has(i)&&block.every(s=>/^[a-g]?\|[-\d]+\|$/i.test(s)&&
          !/\d\d\d/.test(s)&&s.length===block[0].length)&&columns(i,i+count,true)===true)continue;
      let reason=wide>=0?{line:i+wide,column:150,
        reason:'This TAB is wider than 150 columns. Split all strings at the same barline.'}:
        touch>=0?{line:i+touch,column:block[touch].search(/(?<=\d)\*|\*(?=\d)/),
          reason:'Check the starred harmonic. Confirm the touch fret and its sounding pitch before practice.'}:system(i);
      if(reason&&report.notesOnly&&wide<0){
        const attempt=columns(i,i+count,false,reason);
        if(attempt===true)continue;
        if(attempt?.column!==undefined&&reason.column===undefined)reason=attempt;
      }
      if(reason){
        previousStrings=undefined;
        previousChord=undefined;
        problem(i===start?groupStart:i,i+count,reason);
      }else if(groupStart!==start){
        adjustments.push({start:groupStart,end:line,line:groupStart,column:0,length:1,reason:'Skipped a duplicate empty string above the complete group.'});
      }
    }
  }
  if(!range&&count===6)for(const start of studyExamples(lines)){
    problem(start,start+count,{study:true,reason:'This looks like an example of earlier measures in the notes. Confirm whether it belongs after the ending.'});
  }
  checkCoverage(survey.groups,layout,diagrams,report.problems,count);
  if(needsTuning){
    for(const i of settingsLines)problem(i,i+1,'Choose the tuning manually. The tuning header is unclear.');
  }
  const playable=!needsTuning&&bars.some(bar=>bar.length);
  if(report.problems.length){
    report.playable=playable?new Set(layout.map(b=>b.line)).size:0;
    const first=report.problems[0];
    throw Error('Check line '+((first.line??first.start)+1)+'. '+first.reason);
  }
  if(!playable)throw Error('Paste '+count+' strings, high to low, with frets between barlines. Chord names alone are a reference.');
  return {open:used.open,tuning:used.notes,assumed,fromLabels:unclear,simplified:!!marks.simplified,
    aligned:marks.aligned,bent:!!marks.bent,muted:!!marks.muted,multipleParts:!!parts,
    capo:fret,bars,layout,rhythm:report.notesOnly?undefined:beatGrid(lines.join('\n'),layout,count)};
}

export function checkIgnored(ignored,length){
  if(!Array.isArray(ignored)||ignored.length>length||ignored.some((n,i)=>
    !Number.isInteger(n)||n<0||n>=length||i&&n<=ignored[i-1]))throw Error('Check the ignored lines and preview again.');
}

// Some web exports spell a printed slide or harmonic delimiter as an
// HTML entity. Decode just these two plain-text symbols for alignment
// and printing. Map every selection back to the untouched editor text.
function printedSymbols(lines){
  const offsets=new Map();
  const printed=lines.map((s,i)=>{
    if(!/&(?:lt|gt);/.test(s))return s;
    const columns=[];
    offsets.set(i,columns);
    let row='';
    for(let j=0;j<s.length;){
      columns.push(j);
      const token=s.slice(j,j+4);
      if(token==='&lt;'||token==='&gt;'){
        row+=token==='&lt;'?'<':'>';
        j+=4;
      }else row+=s[j++];
    }
    columns.push(s.length);
    return row;
  });
  function restore(spot){
    const columns=offsets.get(spot.line);
    if(!columns||spot.column===undefined)return;
    const x=spot.column,at=columns[x];
    if(at===undefined)return;
    const end=columns[x+(spot.length??1)];
    if(end!==undefined&&(spot.length!==undefined||end-at>1))spot.length=end-at;
    spot.column=at;
  }
  return {printed,restore};
}

export function importTextTab({text,title='',instrument='guitar',tuning='auto',capo='auto',midi,range,ignored=[],order,even=false,includeGhosts=false,notesOnly=false}){
  if(notesOnly){
    even=true;
    includeGhosts=false;
    if(order!==undefined)throw Error('Use Standard import to apply a repeat order.');
  }
  if(typeof text!=='string'||!text.trim()||text.length>120000||new TextEncoder().encode(text).length>120000||
     /[\x00-\x08\x0b-\x0c\x0e-\x1f\ufffd]/.test(text))throw Error('Use plain UTF-8 text up to 120 KB.');
  title=title.replace(/[\x00-\x1f]/g,' ').trim().slice(0,100)||(instrument==='guitar'?'Guitar TAB':'Bass TAB');
  const choices=tuningChoices(instrument);
  text=restoreTabLines(text,instrument);
  const lines=printableLines(text);
  if(!lines)throw Error('Keep the text within 3,600 lines.');
  checkIgnored(ignored,lines.length);
  const {printed,restore}=printedSymbols(lines);
  const music=printed.slice();
  for(const i of ignored)music[i]='';
  if(range&&(!Number.isInteger(range.start)||!Number.isInteger(range.end)||range.start<0||range.end>lines.length||range.start>=range.end))
    throw Error('Select a complete passage and preview again.');
  text=printed.join('\n');
  const musicalText=music.join('\n');
  const result={title,lines,options:{},issues:{},problems:[],reviewLevel:'required'};
  if(notesOnly)result.notesOnly=true;
  if(even)result.even=true;
  if(even&&includeGhosts)result.includeGhosts=true;
  const {options,issues}=result;
  if(midi){
    if(!(midi instanceof Uint8Array)||midi.length>12*1024*1024)throw Error('Choose a MIDI file up to 12 MB.');
    validateMidi(midi);
    options.original={score:midi,description:'Original timing and repeats · Reference PDF only'};
  }
  let exercise;
  try{exercise=parse(music,tuning,capo,range,choices,result);}
  catch(error){
    issues.written=error.message;
    if(midi)issues.timed='MIDI timing needs a readable TAB.';
    result.pdf=textPdf(title+'\n\n'+text);
    return result;
  }finally{
    result.problems.forEach(restore);
    result.adjustments?.forEach(restore);
    correctionChoices(lines,result.problems,choices[0].open.length);
  }
  result.printed=printed;
  if(order!==undefined){
    if(range||ignored.length)throw Error('Restore the whole song before applying repeats.');
    const trial=previewOrder(exercise,order);
    result.writtenExercise=exercise;
    result.order=trial.order;
    result.sections=trial.sections;
    exercise=trial.exercise;
  }
  if(even){
    result.writtenExercise??=exercise;
    exercise=evenPractice(exercise);
  }
  const {bars,layout}=exercise;
  const prefix=title+'\nTuning: '+exercise.tuning+'    Capo: '+exercise.capo+'\n\n';
  result.exercise=exercise;
  result.reviewLevel=result.adjustments.some(a=>a.warning)?'warning':'automatic';
  result.targets=bars.reduce((n,bar)=>n+bar.length,0);
  result.notes=bars.flat(2).length;
  function practice(rhythm,description){
    const performed={...exercise,rhythm};
    const tab=compactTab(performed,result.writtenExercise,result.sections);
    if(tab.starts)description+=' · Counted repeats';
    else if(result.sections?.length)description+=' · Separate passes to preserve MIDI timing';
    let positions;
    const pdf=positionedTabPdf(tab,prefix,text,map=>{positions=map;});
    if(!positions||positions.measureCount!==tab.layout.length)throw Error('Could not position every measure. Check the TAB rows.');
    result.pdf=pdf;
    return {score:tabXml(tab),practiceMidi:practiceMidi(performed),positions,description,tempo:rhythm?.tempo};
  }
  options.written=practice(exercise.rhythm,notesOnly?'Notes Only · experimental, estimated timing':
    even?'Even practice · up to 8 targets per measure':exercise.rhythm?'Printed 3/8 beat marks':'Evenly spaced notes');
  if(midi&&even)issues.timed=notesOnly?'Use Standard import to match MIDI timing.':'Turn off Even practice to match MIDI timing.';
  if(midi&&!even){
    let rhythm;
    try{rhythm=midiRhythm(exercise,musicalText,midi);}
    catch{
      // A passage can also use a whole-song MIDI, but only after every
      // attack matches the full score and the source rows agree exactly.
      if(range){
        try{
          const full=parse(music,tuning,capo,undefined,choices);
          const first=full.layout.findIndex(b=>b.line===layout[0].line&&b.left===layout[0].left);
          const slice=list=>list.slice(first,first+bars.length);
          if(first>=0&&JSON.stringify(slice(full.layout))===JSON.stringify(layout)&&
             JSON.stringify(slice(full.bars))===JSON.stringify(bars)){
            const matched=midiRhythm(full,musicalText,midi);
            rhythm={...matched,bars:slice(matched.bars)};
          }
        }catch{ /* Keep Written TAB and the unmodified MIDI available. */ }
      }
      if(!rhythm)issues.timed='The MIDI did not match this passage or the complete TAB, or its timing is unsupported. Check the tuning, capo and arrangement.';
    }
    if(rhythm)options.timed=practice(rhythm,'MIDI rhythm matched');
  }
  return result;
}
