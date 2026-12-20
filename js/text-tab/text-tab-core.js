// SPDX-License-Identifier: AGPL-3.0-or-later
// Guitar Trainer conversion for pasted, opened and transferred text. No DOM, storage or network.
// Keep every printed column in place. An explicit fret on either side of a
// slide is a target. Repeat punctuation and an inline ending label are not.
export function practiceLine(line){
  return line.replace(/(\|)last one(?=-)/i,'$1--------').replace(/\|\s+x\d+$/i,'|')
    .replace(/(?<=\|):|:(?=\|)|(?<=\d)s(?=\d)/gi,'-');
}

const lengths=new Map([[1,'32nd'],[2,'16th'],[3,'16th'],[4,'eighth'],[6,'eighth'],[8,'quarter'],[12,'quarter']]);

// A printed | . pair marks an eighth and its midpoint in this 3/8 format.
// Accept the complete main score or stay on the explicitly even Wait grid.
// A fret's first digit gives its start. Its centre is used only for the PDF.
export function beatGrid(text,layout,stringCount=6){
  if(layout.some(b=>b.split)||!/\btime:\s*3\/8\s*$/im.test(text))return;
  const lines=text.split(/\r?\n/),bars=[];
  let step;
  for(const {line,left,width,columns} of layout){
    const start=left+.5;
    if(!line)return;
    const marks=Array.from(lines[line-1].slice(start,start+width-1).matchAll(/[|.]/g));
    if(![2,4,6].includes(marks.length)||marks.some(([c],j)=>c!==(j%2?'.':'|')))return;
    const beats=marks.length/2;
    if(beats<3&&!lines.slice(line,line+stringCount).some(s=>s.slice(start,start+width-1).includes('*')))return;
    step??=marks[1].index-marks[0].index;
    if(step<2||step%2)return;
    for(let j=1;j<marks.length;j++){
      const gap=marks[j].index-marks[j-1].index;
      if(gap===step)continue;
      // A two-digit fret can push the next printed beat one column right.
      if(gap!==step+1||!columns.some(x=>!Number.isInteger(x)&&x-1>marks[j-1].index&&x-1<marks[j].index))return;
    }
    const span=beats*4;
    const times=columns.map(column=>{
      const x=Math.floor(column)-1;
      const j=marks.findLastIndex(m=>m.index<=x);
      return j<0?-1:j*2+(x-marks[j].index)*2/step;
    });
    const durations=times.map((t,i)=>(times[i+1]??span)-t);
    if(times[0]!==0||!durations.every(d=>lengths.has(d)))return;
    bars.push({beats,span,times,durations});
  }
  const bpm=Number(text.match(/\bMIDI is (\d+) bpm \(eighth notes\)/i)?.[1]);
  return {bars,tempo:bpm>=40&&bpm<=480?bpm/2:undefined};
}

export function readSystem(rows,line,open,adjust=()=>{},spill,pairs){
  const parts=rows.map(r=>r[2].split('|'));
  // Use the majority to find an outlier even on the highest string.
  function mismatch(values,reason){
    const common=values.find(v=>values.filter(n=>n===v).length>values.length/2);
    const index=values.findIndex(v=>v!==(common??values[0]));
    if(index<0)return;
    return {line:line+index,reason:reason(values[index],common??values[0])+
      (common===undefined?' Compare with line '+(line+1)+'.':'')};
  }
  const count=mismatch(parts.map(r=>r.length),(n,want)=>
    'Found '+(n+1)+' barlines. Align all '+(want+1)+' vertical bars (|) across the strings.');
  if(count)return count;
  if(parts[0].filter(s=>s.trim()).length>16)return {line,reason:'More than 16 bars on one row. Start a new group of strings at a barline.'};
  const opening=mismatch(rows.map(r=>r[1].length),(_,want)=>
    'Adjust spacing before the opening | to align it at column '+(want+1)+'.');
  if(opening)return {...opening,column:rows[opening.line-line][1].length};
  let left=rows[0][1].length+.5;
  const geometry=[];
  const system=[];
  let aligned=0;
  for(const [j,part] of parts[0].entries()){
    const width=part.length+1;
    const start=left+.5;
    const strings=parts.map(row=>row[j]);
    const unequal=mismatch(strings.map(s=>s.length),(n,want)=>
      'Barline out of place. '+(n<want?'Add ':'Remove ')+Math.abs(n-want)+
      (Math.abs(n-want)===1?' dash':' dashes')+' to line it up at column '+(start+want+1)+'.');
    if(unequal)return {...unequal,column:start+strings[unequal.line-line].length};
    // An aligned double bar is one boundary. Preserve its extra column
    // in the printed copy without inventing a silent measure.
    if(!part.length){
      left+=width;
      continue;
    }
    // A printed gap between adjacent TAB passages (sometimes marked x4)
    // takes horizontal space on every string but no time in the score.
    if(strings.some(s=>/^ +$/.test(s))){
      if(!j||j===parts[0].length-1||!strings.every(s=>s===part))
        return {line:line+strings.findIndex(s=>/^ +$/.test(s)),column:start,reason:'Align the gap between passages on every string. Use dashes for a rest.'};
      adjust(line,start,part.length,'Read adjacent passages once in printed order. Check for chord diagrams or repeats.','warning');
      left+=width;
      continue;
    }
    // A digit printed over a shared divider still belongs to its fret.
    // Restore it after checking widths so later PDF positions stay fixed.
    if(spill?.bar===j)strings[spill.row]+=spill.digit;
    const bar=readBar(strings,open,line,start,adjust,pairs,rows);
    if(bar.reason)return bar;
    aligned+=bar.aligned;
    // Divide dense runs into balanced practice measures. Keep each chord
    // together and cut the PDF box just before the next note's first digit.
    const {notes,columns}=bar;
    const pieces=Math.max(1,Math.ceil(notes.length/32));
    for(let k=0;k<pieces;k++){
      const a=Math.floor(k*notes.length/pieces),b=Math.floor((k+1)*notes.length/pieces);
      const from=k?Math.floor(columns[a])-.5:0;
      const to=k+1<pieces?Math.floor(columns[b])-.5:width;
      if(k){
        const note=notes[a][0],x=Math.floor(columns[a])-1;
        const offset=/\d/.test(strings[note.string-1][x])?0:1;
        adjust(line+note.string-1,start+x+offset,String(note.fret).length,
          'Started a new practice measure here to keep the full run.');
      }
      geometry.push({line,left:left+from,width:to-from,columns:columns.slice(a,b).map(x=>x-from),
        ...(pieces>1&&{split:true,first:k===0,last:k===pieces-1})});
      system.push(notes.slice(a,b));
    }
    left+=width;
  }
  if(!system.length)return {line,reason:'No music between barlines. Write frets or dashes for a rest.'};
  return {system,geometry,aligned};
}

// A stack such as 000 over 222 is three strums. Keep legal frets such
// as 22 intact unless an invalid run at the same columns confirms it.
// Never split a partial overlap, a 25–29 typo or a bend destination.
function compactFrets(tokens,repeated){
  const split=new Set();
  const pairs=tokens.filter(t=>/^[03-9]\d$/.test(t.digits));
  for(const t of tokens){
    const {x,end,digits}=t;
    // A changing run such as 434342 has exactly one legal reading
    // within 0–24. Don't extend that inference to isolated pairs.
    if(digits.length>=4&&!digits.startsWith('0')&&!/^(\d)\1+$/.test(digits)&&!/1\d|2[0-4]/.test(digits)&&
        !tokens.some(o=>o!==t&&o.x<end&&o.end>x)){
      split.add(x);
      continue;
    }
    if(split.has(x)||!(/^[03-9]\d$/.test(digits)||/^(\d)\1{2,}$/.test(digits)))continue;
    const stack=tokens.filter(other=>other.x<end&&other.end>x);
    if(stack.some(o=>o.x!==x||o.end!==end))continue;
    if(stack.length>1){
      if(!stack.every(o=>/^(\d)\1+$/.test(o.digits)))continue;
    }else{
      const sameRow=pairs.some(o=>o.row===t.row&&o!==t);
      const neighbour=tokens.some(o=>o.row===t.row&&o.digits.length===1&&digits.includes(o.digits)&&
        (Math.abs(o.end-x)<=2||Math.abs(o.x-end)<=2));
      // A run of zeros can only be open strings. Other long runs need
      // a matching neighbour. Even pairs of 11 or 22 remain ambiguous.
      if(!/^0+$/.test(digits)){
        if(digits.length>2&&(!neighbour||/^(?:11|22){2,}$/.test(digits)))continue;
        if(!sameRow&&!neighbour&&!repeated?.has(digits))continue;
      }
    }
    split.add(x);
  }
  return split;
}

function readBar(rows,open,line,start,adjust,pairs,source){
  const events=new Map();
  const runs=rows.flatMap((s,row)=>Array.from(s.matchAll(/\d+/g),m=>
    ({row,x:m.index,end:m.index+m[0].length,digits:m[0]})));
  // Keep the original first-digit positions of repeated high frets.
  // An isolated 1010, or a stack of identical single digits, is
  // insufficient evidence. Look for a matching neighbour or pattern.
  const doubled=runs.filter(t=>/^(1\d|2[0-4])\1+$/.test(t.digits));
  const varied=doubled.filter(t=>t.digits[0]!==t.digits[1]);
  const pattern=new Set(varied.map(t=>t.digits.slice(0,2))).size>=2;
  const tokens=runs.flatMap(t=>{
    if(!doubled.includes(t))return t;
    const fret=t.digits.slice(0,2);
    const nearby=runs.some(u=>u.row===t.row&&u.digits===fret&&
      (Math.abs(t.x-u.end)<=2||Math.abs(u.x-t.end)<=2));
    if(!nearby&&!pattern&&
        !varied.some(u=>u!==t&&u.x===t.x&&u.end===t.end))return t;
    if(runs.some(u=>u!==t&&u.x<t.end&&u.end>t.x&&u.digits.length>1&&
        (!doubled.includes(u)||u.x!==t.x||u.end!==t.end)))return t;
    adjust(line+t.row,start+t.x,t.digits.length,'Read repeated pairs as fret '+fret+'. Check the number of attacks.','warning');
    return Array.from({length:t.digits.length/2},(_,i)=>({row:t.row,x:t.x+i*2,end:t.x+i*2+2,digits:fret}));
  });
  const split=compactFrets(tokens,pairs);
  let aligned=0;
  for(const {row,x,digits} of tokens){
    const compact=split.has(x);
    if(compact)adjust(line+row,start+x,digits.length,
      'Read adjacent digits as separate frets, one per column. Check the attacks.','warning');
    else if(digits.length>2)return {line:line+row,column:start+x,length:digits.length,
      reason:'Fret sequence “'+digits+'” is unclear. Insert a dash between each attack, keeping the strings aligned. Use frets 0–24.'};
    else if(+digits>24||String(+digits)!==digits)return {line:line+row,column:start+x,length:digits.length,
      reason:'Fret “'+digits+'” is invalid. Use 0–24 without leading zeros. Separate successive frets with a dash.'};
    for(const [offset,token] of (compact?[...digits]:[digits]).entries()){
      const fret=Number(token),midi=open[open.length-1-row]+fret;
      if(!events.has(x+offset))events.set(x+offset,[]);
      events.get(x+offset).push({string:row+1,fret,midi});
    }
  }
  if(!events.size&&!rows.every(row=>/^-+$/.test(row)))
    return {line,reason:'No frets in this bar. Add a fret or use only dashes on every string for a rest.'};
  const columns=[],notes=[];
  // Three or more successive two-digit starts make a staggered run.
  // Preserve the first-digit order instead of combining them into chords.
  const wideAt=x=>events.get(x)?.some(n=>n.fret>=10);
  for(const x of [...events.keys()].sort((a,b)=>a-b)){
    const chord=events.get(x);
    if(!chord)continue;
    const wide=chord.some(n=>n.fret>=10);
    const next=events.get(x+1);
    const separate=wide&&next&&(wideAt(x+1)&&(wideAt(x-1)||wideAt(x+2)||chord.length>1||events.size>=4)||
      chord.length>1&&next.some(n=>chord.some(o=>n.midi===o.midi)));
    if(separate){
      for(const n of next)adjust(line+n.string-1,start+x+1,String(n.fret).length,
        'Kept the staggered fret as a separate attack. Check the timing.','warning');
    }else if(wide&&next){
      const overlap=next.find(n=>n.fret>=10);
      if(overlap)return {line:line+overlap.string-1,column:start+x+1,length:2,
        reason:'Two-digit frets overlap. Line up their first digits for a chord or separate them for successive notes.'};
      const anchor=chord.find(n=>n.fret>=10);
      for(const n of next)adjust(line+n.string-1,start+x+1,1,
        'Grouped with fret '+anchor.fret+' on line '+(line+anchor.string)+' as one chord.','warning');
      // A single digit printed above either digit of a wide fret belongs
      // to the same attack. Retain the original string order and pitches.
      chord.push(...next);
      chord.sort((a,b)=>a.string-b.string);
      events.delete(x+1);
      aligned++;
    }
    for(const n of chord){
      // Resolve octave and fifth harmonics after grouping by printed
      // digit width. Their sounding frets can take an extra column.
      const fret=source[n.string-1].harmonics?.get(start+x+(next?.includes(n)?1:0));
      if(fret!==undefined){
        n.midi+=fret-n.fret;
        n.fret=fret;
      }
    }
    for(const [i,n] of chord.entries()){
      const other=chord.findIndex(note=>note.midi===n.midi);
      if(other===i)continue;
      // Preserve explicit unisons on distinct strings. Never infer one
      // from staggered frets, which could be two separate attacks.
      if(next?.includes(n)!==next?.includes(chord[other]))return {
        line:line+n.string-1,column:start+x+(next.includes(n)?1:0),length:String(n.fret).length,
        reason:'Offset frets have the same pitch. Align their first digits for a unison or separate the attacks.'};
      adjust(line+n.string-1,start+x+(next?.includes(n)?1:0),String(n.fret).length,
        'Same pitch as line '+(line+chord[other].string)+'. Both strings stay in the score and count as one pitch.');
    }
    columns.push(x+1+(wide ? .5 : 0));
    notes.push(chord);
  }
  return {columns,notes,aligned};
}

function pitch(midi,prefix=''){
  const pc=midi%12,step='CCDDEFFGGAAB'[pc];
  const field=(name,n)=>'<'+prefix+name+'>'+n+'</'+prefix+name+'>';
  return field('step',step)+([1,3,6,8,10].includes(pc)?field('alter',1):'')+field('octave',Math.floor(midi/12)-1);
}

// A stretched interval can exceed a single dotted note. Fill the remaining
// time with rests so the next onset stays exact without another Wait attack.
function midiDurations(interval){
  const parts=[];
  for(const [n,type] of [[64,'whole'],[32,'half'],[16,'quarter'],[8,'eighth'],[4,'16th'],[2,'32nd'],[1,'64th']]){
    while(interval>=n){
      const dot=n>1&&interval>=n*1.5;
      const duration=dot?n*1.5:n;
      parts.push({duration,type,dot});
      interval-=duration;
    }
  }
  return parts;
}

export function tabXml({bars,open,rhythm,capo=0}){
  const bass=open.length<6,instrument=bass?'Electric Bass':'Guitar';
  const title='TAB'+(rhythm?.midi?' - MIDI rhythm':rhythm?' - printed rhythm':' - evenly spaced Wait practice');
  let xml='<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><work><work-title>'+title+
    '</work-title></work><part-list><score-part id="P1"><part-name>'+instrument+'</part-name>'+
    '<score-instrument id="P1-I1"><instrument-name>'+instrument+'</instrument-name></score-instrument>'+
    '<midi-instrument id="P1-I1"><midi-channel>1</midi-channel><midi-program>'+(bass?34:25)+'</midi-program></midi-instrument>'+
    '</score-part></part-list><part id="P1">';
  for(const [i,bar] of bars.entries()){
    xml+='<measure number="'+(i+1)+'">';
    const grid=rhythm?.bars[i],beats=grid?.beats??(bar.length||8);
    if(!i||beats!==(rhythm?.bars[i-1].beats??(bars[i-1].length||8))||grid?.unit!==rhythm?.bars[i-1]?.unit){
      xml+='<attributes><divisions>'+(rhythm?.midi?16:grid?8:2)+'</divisions><time><beats>'+beats+'</beats><beat-type>'+(grid?.unit??8)+'</beat-type></time>';
      if(!i)xml+='<clef><sign>TAB</sign><line>'+(open.length-1)+'</line></clef><staff-details><staff-lines>'+open.length+'</staff-lines>'+
        open.map((m,j)=>'<staff-tuning line="'+(j+1)+'">'+pitch(m,'tuning-')+'</staff-tuning>').join('')+
        (capo?'<capo>'+capo+'</capo>':'')+'</staff-details>';
      xml+='</attributes>';
    }
    if(!i&&rhythm?.tempo)xml+='<direction><direction-type><metronome><beat-unit>quarter</beat-unit>'+
      '<per-minute>'+rhythm.tempo+'</per-minute></metronome></direction-type><sound tempo="'+rhythm.tempo+'"/></direction>';
    if(!bar.length)xml+='<note><rest measure="yes"/><duration>8</duration><voice>1</voice><type>whole</type></note>';
    for(const [k,notes] of bar.entries()){
      const d=grid?.durations[k]??1;
      const parts=rhythm?.midi?midiDurations(d):[{duration:d,type:grid?lengths.get(d):'eighth',dot:grid&&d%3===0}];
      for(const [index,{duration,type,dot}] of parts.entries()){
        const length='<duration>'+duration+'</duration><voice>1</voice><type>'+type+'</type>'+(dot?'<dot/>':'');
        if(index)xml+='<note><rest/>'+length+'</note>';
        else for(const [j,note] of notes.entries()){
          xml+='<note>'+(j?'<chord/>':'')+'<pitch>'+pitch(note.midi)+'</pitch>'+length+
            '<notations><technical><string>'+note.string+'</string><fret>'+note.fret+'</fret></technical></notations></note>';
        }
      }
    }
    xml+='</measure>';
  }
  return new TextEncoder().encode(xml+'</part></score-partwise>');
}

export function printableLines(text){
  const lines=text.replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—−]/g,'-')
    .replaceAll('♭','b').replaceAll('♯','#').split(/\r\n?|\n/);
  if(lines.length>3600)return;
  return lines.map(line=>line.split('\t').reduce((s,part,i)=>
    i?s+' '.repeat(8-s.length%8)+part:part,''));
}

// Only wrap the printed copy. Source line numbers for selection, metadata,
// ignored ranges and MIDI matching always refer to the editable sheet.
export function textPdf(text,onPage,systems=[]){
  const source=text.split('\n'),lines=[],starts=[];
  for(const line of source){
    starts.push(lines.length);
    if(!line.length)lines.push('');
    for(let col=0;col<line.length;col+=150)lines.push(line.slice(col,col+150));
  }
  const blocks=new Map(systems.map(({start,size})=>[starts[start],size]));
  const width=Math.max(84,...lines.map(line=>line.length));
  const size=Math.min(10,Math.floor(5500/(width*.6))/10);
  const pages=[];
  for(let i=0;i<lines.length;){
    let end=Math.min(lines.length,i+60);
    if(end<lines.length){
      const gap=lines.slice(i+40,end).findLastIndex(line=>!line.trim());
      if(gap>=0)end=i+41+gap;
      for(let j=end-5;j<end;j++){
        if(j+blocks.get(j)>end){end=j;break;}
      }
    }
    onPage?.({page:pages.length+1,start:i,end,advance:size*.6,starts});
    const data=lines.slice(i,end).map(line=>Array.from(line,c=>{
      const code=c.charCodeAt(0);
      return (code>31&&code<=255?code:63).toString(16);
    }).join('')).map(hex=>'<'+hex+'> Tj T*').join('\n');
    pages.push('BT /F '+size+' Tf 13 TL 30 805 Td\n'+data+'\nET\n');
    i=end;
  }
  const objects=['<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(4+i*2)+' 0 R').join(' ')+'] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>'];
  for(const stream of pages){
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F 3 0 R >> >> /Contents '+
      (objects.length+2)+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
  }
  let pdf='%PDF-1.4\n';
  const offsets=[];
  for(const [i,obj] of objects.entries()){
    offsets.push(String(pdf.length).padStart(10,'0')+' 00000 n \n');
    pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';
  }
  const count=objects.length+1,offset=pdf.length;
  pdf+='xref\n0 '+count+'\n0000000000 65535 f \n'+offsets.join('')+
    'trailer\n<< /Size '+count+' /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n';
  return new TextEncoder().encode(pdf);
}

export function positionedTabPdf(exercise,prefix,text,positions){
  const printable=prefix+text,rhythm=exercise.rhythm;
  const offset=prefix.split('\n').length-1;
  const map={boxes:{},measureCount:exercise.bars.length,pageCount:0};
  const size=exercise.open.length;
  const systems=exercise.layout.map(({line})=>({start:offset+line,size}));
  const bytes=textPdf(printable,({page,start,end,advance,starts})=>{
    map.pageCount=page;
    for(const [index,{line,left,width,columns}] of exercise.layout.entries()){
      const row=starts[offset+line];
      if(row<start||row+size>end)continue;
      // Courier text starts at (30,805) on a 612 x 842 point page.
      // Baselines are 13 points apart. Centre each box on the active strings.
      const grid=rhythm?.bars[index];
      const points=columns.map((x,j)=>({x:x/width,t:Math.round((grid?grid.times[j]/grid.span:j/columns.length)*1e8)}));
      map.boxes[index+1]={page,x:(30+left*advance)/612,y:(26+(row-start)*13)/842,
        w:width*advance/612,h:13*size/842,...(points.length&&{highlights:{source:index+1,enabled:true,points}})};
    }
  },systems);
  if(Object.keys(map.boxes).length===map.measureCount)positions(map);
  return bytes;
}
