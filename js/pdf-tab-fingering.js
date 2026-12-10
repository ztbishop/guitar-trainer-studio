import {detectStaves,readPdfRaster} from './pdf-measure-detection.js';

export const pdfTabTunings = {
  standard: [64,59,55,50,45,40],
  'drop-d': [64,59,55,50,45,38]
};

// Read one six-line system at a time. Numbers above the TAB, including
// finger numbers on the notation staff, must never become fret positions.
function systemChords(staff,items,pixels,width) {
  const digits=[], unreadable=[];
  for (const item of items) {
    const {x,y,height,span,tokens}=item;
    const center=x+span/2;
    if (height<staff.gap*.8 || height>staff.gap*1.5 || center<staff.left || center>staff.right) continue;
    const line=(y-height*.34-staff.top)/staff.gap, nearest=Math.round(line);
    if (nearest<0 || nearest>5 || Math.abs(line-nearest)>.24) continue;
    const centers=tokens.length===1 ? [center] :
      printedTokenCenters(pixels,width,x,span,staff.top+nearest*staff.gap,staff.gap,tokens);
    if (centers && centers.every(value=>value>=staff.left && value<=staff.right)) {
      tokens.forEach((token,i)=>digits.push({x:centers[i],string:nearest+1,fret:Number(token)}));
    }
    else {
      unreadable.push({left:x-staff.gap*.45,right:x+span+staff.gap*.45});
      digits.push({x:center}); // Keep a break even if no other string has a note here.
    }
  }
  digits.sort((a,b)=>a.x-b.x);
  const groups=[];
  for (const digit of digits) {
    const {x,string,fret}=digit;
    if (!groups.length || x-groups.at(-1).x>staff.gap*.45) groups.push({x,notes:[]});
    groups.at(-1).notes.push({string,fret});
  }
  return groups.map(({notes,x})=>!unreadable.some(({left,right})=>x>=left && x<=right) &&
    new Set(notes.map(n=>n.string)).size===notes.length ? notes : null);
}

// PDF.js can combine several frets on a string into one text item. Read the
// values from its text and locate each token from ink above/below the string.
export function printedTokenCenters(pixels,width,left,span,line,gap,tokens) {
  const groups=[];
  for(let x=Math.max(0,Math.floor(left));x<Math.min(width,Math.ceil(left+span));x++) {
    let ink=0;
    for(let y=Math.ceil(line-gap*.46);y<=line+gap*.46;y++) {
      if(Math.abs(y-line)>gap*.13 && pixels[y*width+x]<160) ink++;
    }
    if(ink<2) continue;
    const last=groups.at(-1);
    if(last && x-last.end<=gap*.35) {
      if(x>last.end+1) last.digits++;
      last.end=x;
    } else groups.push({start:x,end:x,digits:1});
  }
  if(groups.length!==tokens.length) return null;
  if(groups.some(({start,end,digits},i)=>digits!==tokens[i].length || end-start+1<gap*.2*tokens[i].length ||
      end-start+1>gap*.92*tokens[i].length)) return null;
  return groups.map(group=>(group.start+group.end)/2);
}

export async function readPdfTab(pdf,isCurrent,progress) {
  const systems=[];
  for (let number=1;number<=pdf.numPages;number++) {
    if (!isCurrent()) return null;
    if (number>1) systems.push([]); // Never extend a line-edge match across pages.
    progress(number,pdf.numPages);
    const page=await pdf.getPage(number);
    const text=await page.getTextContent();
    const items=text.items.filter(item=>/^\d{1,2}(?:\s+\d{1,2})*$/.test(item.str?.trim()));
    if (!items.length || !isCurrent()) continue;
    await readPdfRaster(page,(pixels,width,height,{viewport})=>{
      const positioned=items.map(item=>{
        const [x,y]=viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
        return {x,y,span:item.width*viewport.scale,height:item.height*viewport.scale,tokens:item.str.trim().split(/\s+/)};
      }).filter(item=>item.tokens.every(n=>Number(n)<=24));
      for (const staff of detectStaves(pixels,width,height)) {
        if (staff.lines===6) systems.push(systemChords(staff,positioned,pixels,width));
      }
    });
  }
  return systems;
}

// A phrase needs eight consecutive attacks and three different pitch sets.
// In a repeated passage look farther in either direction for that evidence.
const minPhrase=8, maxPhrase=32;
function visitPhrases(keys,visit) {
  const forwardLengths=new Uint8Array(keys.length);
  for (const direction of [1,-1]) {
    for (let origin=0;origin<keys.length;origin++) {
      const distinct=new Set();
      for (let length=1;length<=maxPhrase;length++) {
        const end=origin+direction*(length-1), key=keys[end];
        if (!key) break;
        distinct.add(key);
        if (length<minPhrase || distinct.size<3) continue;
        const start=Math.min(origin,end);
        if (direction===1) forwardLengths[start]=length;
        else if (forwardLengths[start]===length) break;
        visit(keys.slice(start,start+length).join('|'),start,length);
        break;
      }
    }
  }
}

function pitchSet(notes) {
  return [...new Set(notes.map(note=>note.midi))].sort((a,b)=>a-b).join(',');
}

// null records a conflict; undefined means we have not seen a candidate yet.
function recordShape(array,index,shape) {
  const prior=array[index];
  if (prior===undefined) array[index]=shape;
  else if (prior && (!shape || prior.length!==shape.length ||
    prior.some((n,i)=>n.string!==shape[i].string || n.fret!==shape[i].fret))) array[index]=null;
}

export function matchPdfTab(events,systems,tuning) {
  const phrases=new Map(), candidates=new Array(events.length);
  const rows=systems.map(system=>{
    const shapes=system.map(chord=>chord?.map(n=>({...n,midi:tuning[n.string-1]+n.fret}))
      .sort((a,b)=>a.midi-b.midi || a.string-b.string));
    const keys=shapes.map(shape=>shape ? pitchSet(shape) : null);
    return {shapes,keys,repetitive:keys.length>=minPhrase && !keys.includes(null) && new Set(keys).size<3};
  });
  rows.forEach(({shapes,keys},row)=>{
    visitPhrases(keys,(key,start,length)=>{
      let phrase=phrases.get(key);
      if (!phrase) { phrase={shapes:new Array(length),edges:[],locations:0}; phrases.set(key,phrase); }
      phrase.locations++;
      for(let j=0;j<length;j++) recordShape(phrase.shapes,j,shapes[start+j]);

      // A whole line of repeated chords can lack its own distinctive phrase.
      // Only a uniquely located phrase can carry its match over the edge.
      // Check every following attack. Empty rows separate pages.
      if (start===0 && rows[row-1]?.repetitive) phrase.edges.push({row:rows[row-1],step:-1});
      if (start+length===keys.length && rows[row+1]?.repetitive) phrase.edges.push({row:rows[row+1],step:1});
    });
  });
  const midiKeys=events.map(e=>e.isPercussive || e.mutedStrings?.length ? null : pitchSet(e.notes));
  visitPhrases(midiKeys,(key,start,length)=>{
    const phrase=phrases.get(key);
    if (!phrase) return;
    for(let j=0;j<length;j++) recordShape(candidates,start+j,phrase.shapes[j]);
    if (phrase.locations!==1) return;
    for(const {row,step} of phrase.edges) {
      let i=step===1 ? start+length : start-1;
      let j=step===1 ? 0 : row.keys.length-1;
      while(j>=0 && j<row.keys.length && midiKeys[i]===row.keys[j]) {
        recordShape(candidates,i,row.shapes[j]);
        i+=step; j+=step;
      }
    }
  });
  const byNote=new Map();
  let matched=0;
  candidates.forEach((shape,index)=>{
    if (!shape) return;
    const notes=events[index].notes;
    const groups=[...new Set(notes.map(n=>n.midi))].map(pitch=>({
      notes:notes.filter(n=>n.midi===pitch), positions:shape.filter(p=>p.midi===pitch)
    }));
    // One MIDI note can light every printed string for its pitch. Multiple
    // MIDI notes of the same pitch retain their individual feedback IDs.
    if (groups.some(g=>!g.positions.length || (g.notes.length>1 && g.positions.length!==g.notes.length))) return;
    for (const group of groups) {
      if (group.notes.length===1 && group.positions.length>1) {
        const [first,...additionalPositions]=group.positions;
        byNote.set(group.notes[0].id,{...first,additionalPositions});
      } else {
        group.notes.forEach((note,i)=>byNote.set(note.id,group.positions[i]));
      }
    }
    matched++;
  });
  return {byNote,matched,total:events.length};
}
