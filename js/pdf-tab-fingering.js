import {detectStaves,readPdfRaster} from './pdf-measure-detection.js';

import {systemChords} from './pdf-tab-digits.js';
export {pdfTabTunings,printedTokenCenters} from './pdf-tab-digits.js';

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
        if (staff.lines===6) systems.push(systemChords(staff,positioned,pixels,width).map(group=>group.notes));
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
