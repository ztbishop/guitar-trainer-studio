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
  if(!/\btime:\s*3\/8\s*$/im.test(text))return;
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

export function readSystem(rows,line,open){
  const parts=rows.map(r=>r[2].split('|'));
  if(parts.some(row=>row.length!==parts[0].length)||parts[0].length>16)return;
  let left=rows[0][1].length+.5;
  const geometry=[];
  const system=[];
  for(const [j,part] of parts[0].entries()){
    const width=part.length+1;
    // A printed gap between adjacent TAB passages (sometimes marked x4)
    // takes horizontal space on every string but no time in the score.
    if(/^ +$/.test(part)){
      if(!j||j===parts[0].length-1||!parts.every(row=>row[j]===part))return;
      left+=width;
      continue;
    }
    const notes=readBar(parts.map(row=>row[j]),open,columns=>{
      geometry.push({line,left,width,columns});
    });
    if(!notes)return;
    left+=width;
    system.push(notes);
  }
  return {system,geometry};
}

function readBar(rows,open,place){
  if(!rows[0].length||rows.some(row=>row.length!==rows[0].length))return;
  if(rows.every(row=>/^-+$/.test(row))){
    place([]);
    return [];
  }
  const events=new Map();
  for(const [index,row] of rows.entries()){
    for(const match of row.matchAll(/\d+/g)){
      const fret=Number(match[0]),x=match.index;
      if(fret>24||String(fret)!==match[0])return;
      if(!events.has(x))events.set(x,[]);
      const notes=events.get(x),midi=open[open.length-1-index]+fret;
      if(notes.some(n=>n.midi===midi))return;
      notes.push({string:index+1,fret,midi});
    }
  }
  const columns=[...events.keys()].sort((a,b)=>a-b);
  if(!columns.length||columns.length>32)return;
  for(const [i,x] of columns.entries()){
    if(columns[i+1]===x+1&&events.get(x).some(n=>n.fret>=10))return;
  }
  place(columns.map(x=>x+1+(events.get(x).some(n=>n.fret>=10) ? .5 : 0)));
  return columns.map(x=>events.get(x));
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
