// Adapted for Guitar Trainer from Piano Trainer Studio 79aad91 (AGPL-3.0), 2026-12-12.
import {midiToNoteName} from './note-utils.js';

// Show the selected chord on a guitar treble clef, with sounding pitch labels.
// As elsewhere in Guitar Trainer, chromatic pitches use sharp names.
export function renderGuitarReference(host, notes) {
  host.replaceChildren();
  const pitches=[...new Set(notes.map(n=>n.midi))].sort((a,b)=>a-b);
  if (pitches.length && pitches.every(m=>m>=28 && m<=96)) {
    renderStaff(host,pitches.map(midi=>{
      const name=midiToNoteName(midi);
      return {name, accidental:name.includes('#')?'♯':'',
        step:Math.floor(midi/12)*7+'CDEFGAB'.indexOf(name[0])};
    }));
  }
  const labels=new Set();
  for (const {midi,string,fret} of notes) {
    const line=document.createElement('div');
    line.textContent=midiToNoteName(midi);
    if (string>0 && fret>=0 && fret!=null) line.append(' · String '+string+' · '+(fret ? 'Fret '+fret : 'Open'));
    // Two staves can share a pitch. Keep distinct string and fret labels.
    if (labels.has(line.textContent)) continue;
    labels.add(line.textContent);
    host.append(line);
  }
}

function svgElement(tag, attributes) {
  const element = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attributes)) element.setAttribute(key,value);
  return element;
}

const y = step => (28-step)*3.5;
function renderStaff(host,notes) {
  const steps = notes.map(n=>n.step);
  const top = Math.min(-44,...notes.map(n=>y(n.step)-(n.accidental ? 17 : 7)));
  const bottom = Math.max(16,...notes.map(n=>y(n.step)+(n.accidental ? 11 : 7)));

  // Leave enough width for the widest sign in each accidental column (including double flats).
  const accidentalColumns = [], headSteps = [];
  const heads = [...notes].sort((a,b)=>a.step-b.step).map(note=>{
    let lane = headSteps.findIndex(last=>note.step-last>1);
    if (lane<0) lane=headSteps.length;
    headSteps[lane]=note.step;
    let column;
    if (note.accidental) {
      column = accidentalColumns.find(c=>note.step-c.lastStep>=7);
      if (!column) {
        column = {width:0};
        accidentalColumns.push(column);
      }
      column.lastStep = note.step;
      column.width = Math.max(column.width,note.accidental.length*13+3);
    }
    return {note,lane,column};
  });
  const headX = Math.max(86,38+accidentalColumns.reduce((sum,c)=>sum+c.width,0));
  let signX = headX-8;
  for (const column of accidentalColumns) {
    column.x = signX;
    signX -= column.width;
  }
  const lastHeadX = headX+(headSteps.length-1)*8;
  const width = Math.max(138,lastHeadX+18);
  const svg = svgElement('svg',{
    viewBox:'0 '+top+' '+width+' '+(bottom-top), role:'img',
    'aria-label':'Digital score pitches: '+notes.map(n=>n.name).join(', '), fill:'currentColor'
  });
  host.append(svg);
  function line(x1, x2, height, opacity) {
    svg.append(svgElement('line',{x1,x2,y1:height,y2:height,stroke:'currentColor','stroke-opacity':opacity}));
  }
  for (const step of [38,36,34,32,30]) line(3,width-3,y(step),.62);
  const treble = svgElement('g',{transform:'translate(16 '+y(32)+')'});
  treble.append(svgElement('path',{
    d:'M 1 16 C 3 17 4 15 3.5 12 L -1 -16 Q -2 -25 2 -29 Q 7 -22 2 -16 C -1 -11 -10 -6 -9 1 C -8 10 5 11 7 3 C 9 -5 -1 -8 -4 -2 Q -6 2 -2 4',
    fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round'
  }),svgElement('circle',{cx:.5,cy:15,r:2.2}));
  svg.append(treble);
  const octave=svgElement('text',{x:16,y:12,'text-anchor':'middle','font-size':9});
  octave.textContent='8';
  svg.append(octave);
  const ledgerSteps = new Set();
  for (const step of steps) {
    for (let s=40;s<=step;s+=2) ledgerSteps.add(s);
    for (let s=28;s>=step;s-=2) ledgerSteps.add(s);
  }
  for (const step of ledgerSteps) line(headX-8,lastHeadX+8,y(step),1);
  for (const {note,lane,column} of heads) {
    const cy = y(note.step);
    const x = headX+lane*8;
    if (column) {
      const sign = svgElement('text',{x:column.x,y:cy+(note.accidental[0]==='♯'?6:4),'text-anchor':'end',
        'font-family':'Georgia, serif','font-size':20});
      sign.textContent = note.accidental;
      svg.append(sign);
    }
    svg.append(svgElement('ellipse',{cx:x,cy,rx:4.8,ry:3.1,transform:'rotate(-18 '+x+' '+cy+')','data-pitch':note.name}));
  }
}
