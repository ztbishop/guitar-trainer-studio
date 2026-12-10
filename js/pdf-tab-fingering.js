import {detectStaves,readPdfRaster} from './pdf-measure-detection.js';

export const pdfTabTunings = {
  standard: [64,59,55,50,45,40],
  'drop-d': [64,59,55,50,45,38]
};

// Read one six-line system at a time. Numbers above the TAB, including
// finger numbers on the notation staff, must never become fret positions.
function systemChords(staff,digits) {
  const groups=[];
  for (const digit of digits) {
    const {x,y,height,fret}=digit;
    if (height<staff.gap*.8 || height>staff.gap*1.5 || x<staff.left || x>staff.right) continue;
    const line=(y-height*.34-staff.top)/staff.gap, nearest=Math.round(line);
    if (nearest<0 || nearest>5 || Math.abs(line-nearest)>.24) continue;
    if (!groups.length || x-groups.at(-1).x>staff.gap*.45) groups.push({x,notes:[]});
    groups.at(-1).notes.push({string:nearest+1,fret});
  }
  return groups.map(({notes})=>new Set(notes.map(n=>n.string)).size===notes.length ? notes : null);
}

export async function readPdfTab(pdf,isCurrent,progress) {
  const systems=[];
  for (let number=1;number<=pdf.numPages;number++) {
    if (!isCurrent()) return null;
    progress(number,pdf.numPages);
    const page=await pdf.getPage(number);
    const text=await page.getTextContent();
    const items=text.items.filter(item=>/^\d{1,2}$/.test(item.str?.trim()) && Number(item.str)<=24);
    if (!items.length || !isCurrent()) continue;
    await readPdfRaster(page,(pixels,width,height,{viewport})=>{
      const digits=items.map(item=>{
        const [left,y]=viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
        return {x:left+item.width*viewport.scale/2,y,height:item.height*viewport.scale,fret:Number(item.str)};
      }).sort((a,b)=>a.x-b.x);
      for (const staff of detectStaves(pixels,width,height)) {
        if (staff.lines===6) systems.push(systemChords(staff,digits));
      }
    });
  }
  return systems;
}

// Index eight consecutive whole attacks. Repeated printed phrases can serve
// any playback visit, but conflicting string assignments cancel that position.
export function matchPdfTab(events,systems,tuning) {
  const length=8, phrases=new Map(), candidates=new Array(events.length);
  const pitchKey=notes=>notes.map(note=>note.midi).sort((a,b)=>a-b).join(',');
  function windows(keys,visit) {
    for (let i=0;i+length<=keys.length;i++) {
      const run=keys.slice(i,i+length);
      if (!run.includes(null) && new Set(run).size>=3) visit(run.join('|'),i);
    }
  }
  for (const system of systems) {
    const shapes=system.map(chord=>chord?.map(n=>({...n,midi:tuning[n.string-1]+n.fret}))
      .sort((a,b)=>a.midi-b.midi || a.string-b.string));
    windows(shapes.map(shape=>shape?pitchKey(shape):null),(key,start)=>{
      const existing=phrases.get(key);
      if (!existing) { phrases.set(key,shapes.slice(start,start+length)); return; }
      for (let j=0;j<length;j++) {
        if (existing[j]?.some((note,k)=>note.string!==shapes[start+j][k].string)) existing[j]=null;
      }
    });
  }
  windows(events.map(e=>e.isPercussive || e.mutedStrings?.length ? null : pitchKey(e.notes)),(key,start)=>{
    const phrase=phrases.get(key);
    if (!phrase) return;
    for (let j=0;j<length;j++) {
      const shape=phrase[j], index=start+j, prior=candidates[index];
      if (prior===undefined) candidates[index]=shape;
      else if (!shape || prior?.some((note,k)=>note.string!==shape[k].string)) candidates[index]=null;
    }
  });
  const byNote=new Map();
  let matched=0;
  candidates.forEach((shape,index)=>{
    if (!shape) return;
    const notes=events[index].notes.slice().sort((a,b)=>a.midi-b.midi);
    notes.forEach((note,i)=>byNote.set(note.id,shape[i]));
    matched++;
  });
  return {byNote,matched,total:events.length};
}
