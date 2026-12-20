// SPDX-License-Identifier: AGPL-3.0-or-later
// Browser-independent import. Inputs and outputs are plain text, typed arrays
// and written positions. The caller owns file access, review and delivery.
import {beatGrid,printableLines,practiceLine,readSystem,tabXml,positionedTabPdf,textPdf} from './text-tab-core.js';
import {midiRhythm,practiceMidi} from './text-tab-midi.js';
import {validateMidi} from './midi-attacks.js';

export const tunings=[
  {name:'Standard',notes:'E A D G B E',open:[40,45,50,55,59,64]},
  {name:'Drop D',notes:'D A D G B E',open:[38,45,50,55,59,64]},
  {name:'Half step down',notes:'Eb Ab Db Gb Bb Eb',open:[39,44,49,54,58,63]},
  {name:'D standard',notes:'D G C F A D',open:[38,43,48,53,57,62]},
  {name:'DADGAD',notes:'D A D G A D',open:[38,45,50,55,57,62]},
  {name:'Open G',notes:'D G D G B D',open:[38,43,50,55,59,62]}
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
  const key=compact(raw);
  return choices.find(t=>key===compact(t.notes)||key===compact(t.name))||
    (/^(halfastepdown|halfstepdowntuning|ebstandard|d#g#c#f#a#d#)$/.test(key.toLowerCase())&&(!key.includes('#')||choices===tunings)?choices[2]:undefined)||
    (/^(standardtuning|estandard)$/i.test(key)?choices[0]:undefined);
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

function settings(lines,tuning,capo,choices,locations,adjustments){
  const headers=new Set(),capos=new Set(),tuningLines=[],capoLines=[];
  for(let [i,line] of lines.entries()){
    // Pasted tuner links are plain text. Read the visible label only.
    if(/^\s*tuning\s*[:=]/i.test(line)){
      const original=line;
      line=line.replace(/·(?=\s*(?:key|capo|time|bpm|difficulty)\s*:)/gi,' ')
        .replace(/\[([a-g#b ,\-]+)\]\(https?:\/\/[^)\s]+\)/i,'$1')
        .replace(/(?<=\S)(?=capo\s*:)/i,' ');
      if(original!==line)adjustments.push({start:i,end:i+1,line:i,column:0,length:0,notation:true,
        reason:'Read the tuning and capo fields separately from the pasted header.'});
    }
    const header=line.match(/^\s*tuning\s*[:=]\s*(.+?)(?=\s*(?:key|capo|difficulty|time|author|bpm)\s*:|\s{2,}\w+:|$)/i);
    if(header){
      tuningLines.push(i);
      headers.add(tuningFor(header[1],choices)||tuningFor(header[1].replace(/\s*\([^()]*\)\s*$/,''),choices));
    }
    const raw=line.replace(/\bda\s+capo\b/ig,'');
    if(/^\s*(?:no\s+)?capo\b|\bcapo\s*[:=\d]|\b(?:use|with)\s+(?:a\s+)?capo\b/i.test(raw)){
      capoLines.push(i);
      const n=raw.match(/\bcapo\b\s*[:=]?\s*(?:on\s+)?(?:fret\s+)?(\d+)(?:st|nd|rd|th)?\b/i);
      capos.add(n?Number(n[1]):/\bno capo\b|\bcapo\s*:\s*none\b/i.test(raw)?0:NaN);
    }
  }
  const fret=capo==='auto'?(capos.size>1?NaN:[...capos][0]??0):Number(capo);
  if(!Number.isInteger(fret)||fret<0||fret>12){
    locations.push(...capoLines);
    throw Error('Choose the capo fret manually, from 0 to 12.');
  }
  const selected=tuning==='auto'?(headers.size===1?[...headers][0]:undefined):tuningFor(tuning,choices);
  const unclear=!selected&&headers.size===1&&tuning==='auto';
  if(!selected&&!unclear&&(tuning!=='auto'||headers.size)){
    locations.push(...tuningLines);
    throw Error('Choose the tuning manually. The tuning headers conflict.');
  }
  if(unclear)locations.push(...tuningLines);
  return {selected,fret,unclear};
}

// Only simplify marks with a clear fret target. Blanking in place keeps
// chord columns, slide endpoints and the original PDF coordinates intact.
function fretRow(line,marks,record){
  const row=practiceLine(line.trimEnd()).match(/^(\s*(?:[a-g][b#]?)?\s*)\|(.+?)\|\|?(?:\s+(?:D\.C\.|(?:x\s*\d+|\d+\s*x),?|\((?:x\s*\d+|\d+\s*x|repeat and fade)\)))?$/i);
  if(!row){
    if(!/^\s*(?:[a-g][b#]?\s*)?\|/i.test(line))return {reason:'Add an opening | before the frets.'};
    const end=line.lastIndexOf('|');
    if(end===line.indexOf('|'))return {reason:'Add a closing | after the frets.',column:line.trimEnd().length,length:0};
    return {reason:'Check the ending. Close the row with | and put comments on a separate line. A repeat can follow as x2.',column:end+1};
  }
  const blank=s=>'-'.repeat(s.length);
  const change=(column,token,reason,notation)=>record(row[1].length+1+column,token.length,reason,notation);
  for(const match of line.matchAll(/(?<=\d)s(?=\d)/gi))record(match.index,1,'Kept both frets of the slide.',true);
  // A labelled bend targets the starting fret only. A matching release
  // may be printed in the next bar on the same string. Keep that barline.
  let body=row[2];
  if(marks.bend)body=body.replace(/(\d+)((?:b\d+)+(?:[~-]*(?:\|[~-]*)?r(\d+))?)/gi,
    (all,start,tail,release,offset)=>{
      const steps=Array.from(tail.matchAll(/b(\d+)/gi),m=>m[1]);
      const target=steps[0];
      if(+target<=+start||+target>24||target!==String(+target)||
        steps.some((step,i)=>step!==(i%2?start:target))||
        release&&(!marks.release||release!==start||steps.length%2===0))return all;
      marks.bent=true;
      change(offset,all,'Play the starting fret once for the bend.');
      return start+tail.replace(/[^|]/g,'-');
    });
  // A labelled hold is a continuation only if the preceding bar on
  // this same string ends on that fret. Leave mismatches for review.
  if(marks.hold&&!marks.ghost)body=body.replace(/\|(-*)\((\d{1,2})\)/g,(all,gap,fret,offset)=>{
    if(body.slice(0,offset).match(/(\d+)b?[-~]*$/i)?.[1]!==fret)return all;
    change(offset+1+gap.length,'('+fret+')','Held the preceding fret across the barline without another attack.');
    return '|'+blank(all.slice(1));
  });
  let offset=-1;
  const cleaned=body.split('|').map(bar=>{
    const base=offset+1;
    offset=base+bar.length;
    if(/^ +(?:x\d+,? *)?$/i.test(bar))return ' '.repeat(bar.length);
    function simplify(pattern,reason,kind='notation'){
      bar=bar.replace(pattern,(s,x)=>{
        if(kind==='muted')marks.muted=true;
        change(base+x,s,reason,kind!=='adjustment');
        return blank(s);
      });
    }
    if(marks.ghost)simplify(/\(\d{1,2}\)/g,'Skipped a ghost note marked in the legend.','muted');
    if(marks.dead)simplify(/x/gi,'Skipped a dead note marked in the legend.','muted');
    simplify(/(?<=[\d-]) (?=-)|(?<=-) (?=\d)/g,'Read a single space as a dash. Fret positions stay in place.','adjustment');
    if(marks.slide)simplify(/(?<=\d-*)s(?=-*\d)/gi,'Kept both frets of the slide.','adjustment');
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
    if(symbol===' ')reason='Space inside a bar. Use dashes between frets to keep the columns aligned.';
    if(symbol==='x')reason='Unlabelled x. Add “x Dead note” on its own line if these notes are muted.';
    if(symbol==='(')reason=marks.ghost?'Check the ghost note. Write the fret in parentheses, for example (7).':
      marks.hold?'Check the held note against the last fret on this string before the barline.':
      'Parenthesized fret. Add “(n) Ghost note” on its own line to skip ghost notes, or write the fret to play.';
    if(symbol==='b'||symbol==='r')reason=!marks.bend?'Numbered bend. Add “b Bend” on its own line if b means bend.':
      !marks.release&&/r\d/i.test(body)?'Add “r Release” on its own line if r means release.':
      'Check the bend. Bend up to a higher fret (up to 24) and return to the starting fret, or write only the starting note.';
    return {reason,column:row[1].length+1+invalid.index};
  }
  if(cleaned!==row[2])marks.simplified=true;
  row[2]=cleaned;
  return row;
}

// Keep a complete list of bad systems. Nothing is silently dropped. Only
// an explicit exclusion can convert a subset of a failed preview.
function parse(lines,tuning,capo,range,choices,report={problems:[]}){
  const count=choices[0].open.length;
  const legend=lines.findIndex(l=>/^Notes & Legend\s*$/i.test(l));
  const main=lines.slice(0,range?.end??(legend<0?lines.length:legend));
  const problem=(start,end,issue)=>report.problems.push({start,end,...(typeof issue==='string'?{reason:issue}:issue)});
  const settingsLines=[];
  let config;
  const adjustments=report.adjustments=[];
  try{config=settings(main,tuning,capo,choices,settingsLines,adjustments);}
  catch(error){
    for(const i of settingsLines)problem(i,i+1,error.message);
    throw error;
  }
  const {selected,fret,unclear}=config;
  // Some clipboards flatten the entire symbol key into one line. Read
  // entries in place so saved selections and ignored lines do not move.
  const key=lines.filter(l=>/^\s*\|?\s*(?:\(n\)|[sxbhrp~\/\\])\s+[a-z]/i.test(l));
  const marks={ghost:key.some(l=>/(?:^|\s|\|)\(n\)\s+ghost note\b/i.test(l)),
    dead:key.some(l=>/(?:^|\s|\|)x\s+(?:dead|muted)\s*note\b/i.test(l)),
    hold:key.some(l=>/(?:^|\s|\|)\(n\)\s+hold note over bar\s*line\b/i.test(l)),
    slide:key.some(l=>/(?:^|\s|\|)s\s+slide\b/i.test(l)),
    bend:key.some(l=>/(?:^|\s|\|)b\s+bend\b/i.test(l)),
    release:key.some(l=>/(?:^|\s|\|)r\s+release\b/i.test(l)),aligned:0};
  const bars=[],layout=[];
  let used=selected,assumed=false;
  // Lyrics, chord charts, headings, separators and legend prose are not
  // string rows. Still report a missing leading bar or unsupported fret.
  function candidate(line){
    // A legend may have no space after the pipe, e.g. "|(n) ghost note".
    // Count rows starting in an ornament or repeat sign as well as frets.
    if(/^\s*\|\s*(?:\(n\)|[^\s|])\s+[a-z]/i.test(line))return false;
    const body=line.match(/^\s*(?:[a-g][b#]?\s*)?\|(.+)/i)?.[1];
    if(body)return /[-=]{2,}|^[-=*\d~(x:\\/hp][^ ]*\|/i.test(body);
    return /^\s*(?:[a-g][b#]?\s*)?---+[-=\d~|/\\hp]*(?:\d|\|)/i.test(line);
  }
  let needsTuning=false;
  function system(start){
    const changes=[];
    const adjust=(line,column,length,reason,notation=false)=>changes.push({start,end:start+count,line,column,length,reason,notation});
    const rows=main.slice(start,start+count).map((s,i)=>fretRow(s,marks,(...args)=>adjust(start+i,...args)));
    const bad=rows.findIndex(r=>r.reason);
    if(bad>=0)return {line:start+bad,...rows[bad]};
    const names=rows.map(r=>r[1].trim()).reverse();
    if(names.some(Boolean)&&!names.every(Boolean))return {line:start+rows.findIndex(r=>!r[1].trim()),
      reason:'Missing string name. Label every string or leave them all unlabelled.'};
    const byStrings=names[0]?tuningFor(names.join(' '),choices):undefined;
    if(unclear&&(!byStrings||byStrings===choices[0]))needsTuning=true;
    if(names[0]&&!byStrings)return 'Check the string names and instrument. Put the highest string first.';
    const current=used||byStrings||choices[0];
    if(byStrings&&byStrings!==current&&tuning==='auto'&&!(selected&&byStrings===choices[0]))
      return 'String labels conflict with the tuning. Choose a tuning or separate the passages.';
    const read=readSystem(rows,start,current.open.map(m=>m+fret),adjust);
    if(read.reason)return read;
    adjustments.push(...changes.sort((a,b)=>a.line-b.line||a.column-b.column));
    marks.aligned+=read.aligned;
    if(!used){used=current;assumed=!byStrings;}
    bars.push(...read.system);
    layout.push(...read.geometry);
    if(bars.length>128)throw Error('Choose a shorter passage of up to 128 measures.');
  }
  for(let line=range?.start??0;line<main.length;){
    if(!candidate(main[line])){line++;continue;}
    const start=line;
    while(line<main.length&&candidate(main[line]))line++;
    const length=line-start;
    if(length%count){
      const hint=length===4||length===5?' Choose the matching bass instrument if needed.':'';
      problem(start,line,'Found '+length+' string lines. Expected groups of '+count+'.'+hint);
      continue;
    }
    for(let i=start;i<line;i+=count){
      const wide=main.slice(i,i+count).findIndex(row=>row.length>150);
      const reason=wide>=0?{line:i+wide,column:150,
        reason:'This TAB is wider than 150 columns. Split all strings at the same barline.'}:system(i);
      if(reason)problem(i,i+count,reason);
    }
  }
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
    aligned:marks.aligned,bent:!!marks.bent,muted:!!marks.muted,
    capo:fret,bars,layout,rhythm:beatGrid(lines.join('\n'),layout,count)};
}

export function checkIgnored(ignored,length){
  if(!Array.isArray(ignored)||ignored.length>length||ignored.some((n,i)=>
    !Number.isInteger(n)||n<0||n>=length||i&&n<=ignored[i-1]))throw Error('Check the ignored lines and preview again.');
}

export function importTextTab({text,title='',instrument='guitar',tuning='auto',capo='auto',midi,range,ignored=[]}){
  if(typeof text!=='string'||!text.trim()||text.length>120000||new TextEncoder().encode(text).length>120000||
     /[\x00-\x08\x0b-\x0c\x0e-\x1f\ufffd]/.test(text))throw Error('Use plain UTF-8 text up to 120 KB.');
  title=title.replace(/[\x00-\x1f]/g,' ').trim().slice(0,100)||(instrument==='guitar'?'Guitar TAB':'Bass TAB');
  const choices=tuningChoices(instrument);
  text=restoreTabLines(text,instrument);
  const lines=printableLines(text);
  if(!lines)throw Error('Keep the text within 3,600 lines.');
  checkIgnored(ignored,lines.length);
  const music=lines.slice();
  for(const i of ignored)music[i]='';
  if(range&&(!Number.isInteger(range.start)||!Number.isInteger(range.end)||range.start<0||range.end>lines.length||range.start>=range.end))
    throw Error('Select a complete passage and preview again.');
  text=lines.join('\n');
  const musicalText=music.join('\n');
  const result={title,lines,options:{},issues:{},problems:[]};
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
  }
  const {bars,layout}=exercise;
  const prefix=title+'\nTuning: '+exercise.tuning+'    Capo: '+exercise.capo+'\n\n';
  result.exercise=exercise;
  result.targets=bars.reduce((n,bar)=>n+bar.length,0);
  result.notes=bars.flat(2).length;
  function practice(rhythm,description){
    const tab={...exercise,rhythm};
    let positions;
    const pdf=positionedTabPdf(tab,prefix,text,map=>{positions=map;});
    if(!positions||positions.measureCount!==layout.length)throw Error('Could not position every measure. Check the TAB rows.');
    result.pdf=pdf;
    return {score:tabXml(tab),practiceMidi:practiceMidi(tab),positions,description,tempo:rhythm?.tempo};
  }
  options.written=practice(exercise.rhythm,exercise.rhythm?'Printed 3/8 beat marks':'Evenly spaced notes');
  if(midi){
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
