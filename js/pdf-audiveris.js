// Adapted for Guitar Trainer from Piano Trainer Studio 79aad91 (AGPL-3.0), 2026-12-12.
const value = (el, selector) => Number(el?.querySelector(selector)?.textContent ?? NaN);
export const timeKey = fraction => Math.round(fraction * 1e8);

function printedColumns(bar, width, pageFraction, divisions, tabStaff) {
  let time = 0, last = 0;
  const notes = [];
  for (const el of bar.children) {
    if (el.tagName === 'attributes' && el.querySelector('divisions')) divisions = value(el,'divisions');
    const length = (value(el,'duration') || 0) / (4 * divisions);
    if (el.tagName === 'backup') time -= length;
    if (el.tagName === 'forward') time += length;
    if (el.tagName !== 'note' || el.querySelector('grace')) continue;
    if (!el.querySelector('chord')) { last = time; time += length; }
    if (tabStaff && value(el,'staff')===tabStaff) continue;
    if (!el.querySelector('pitch') || el.querySelector('tie[type="stop"], tied[type="stop"]') || !el.hasAttribute('default-x')) continue;
    const x = (Number(el.getAttribute('default-x')) + 6) / width;
    const step = el.querySelector('pitch > step')?.textContent;
    const midi = 12 * (1 + value(el,'pitch > octave')) + 'C D EF G A B'.indexOf(step) + (value(el,'pitch > alter') || 0);
    if (x >= 0 && x <= 1) notes.push({x, midi, t:last});
  }
  const groups = [];
  for (const n of notes.sort((a,b) => a.x-b.x)) {
    if (!groups.length || (n.x-groups.at(-1)[0].x)*pageFraction > 4/820) groups.push([]);
    groups.at(-1).push(n);
  }
  return {divisions, groups};
}

function match(notes, groups) {
  const xs = groups.map(g => (g[Math.floor((g.length-1)/2)].x + g[Math.floor(g.length/2)].x)/2);
  const indices = notes.map((n,i) => {
    if (notes.length === groups.length) return i;
    const scores = groups.map(g => new Set(g.filter(p => Math.abs(p.t-n.t)<1e-7 && n.pitches.has(p.midi)).map(p=>p.midi)).size);
    const best = Math.max(0,...scores), k = scores.indexOf(best);
    return best && scores.lastIndexOf(best) === k ? k : -1;
  });
  const points = notes.map((n,i) => {
    const k = indices[i];
    const ordered = k >= 0 && indices.every((v,j) => v < 0 || j === i || (j < i ? v < k : v > k));
    const point = {t:n.key, x:ordered ? xs[k] : null};
    if (!ordered) {
      // Keep printed columns sharing a pitch, even when OCR misread their rhythm.
      point.candidates = groups.map((group,j) => ({
        x:xs[j], overlap:new Set(group.filter(p => n.pitches.has(p.midi)).map(p => p.midi)).size
      })).filter(c => c.overlap).sort((a,b) => b.overlap-a.overlap ||
        Math.abs(a.x-n.key/1e8)-Math.abs(b.x-n.key/1e8)).map(c => c.x);
    }
    return point;
  });
  // OCR can place a column correctly while misreading every pitch. Offer nearby
  // printed columns for visual review, within half the local note spacing.
  for (const [i,p] of points.entries()) {
    if (p.x !== null) continue;
    const before = points.slice(0,i).findLast(n => n.x !== null) || {t:0,x:0};
    const after = points.slice(i+1).find(n => n.x !== null) || {t:1e8,x:1};
    const scale = (after.x-before.x)/(after.t-before.t);
    const estimate = before.x+(p.t-before.t)*scale;
    const leftStep = p.t-(points[i-1]?.t ?? 0);
    const rightStep = (points[i+1]?.t ?? 1e8)-p.t;
    const nearby = xs.filter(x => x > before.x && x < after.x &&
      x >= estimate-leftStep*scale/2 && x <= estimate+rightStep*scale/2);
    nearby.sort((a,b) => Math.abs(a-estimate)-Math.abs(b-estimate));
    p.candidates = [...new Set([...p.candidates,...nearby])];
  }
  return points;
}

// Reanalysis can refill gaps beside manually shifted marks. Keep the user's
// positions and leave conflicting automatic ones open for review.
export function restoreReviewedPositions(points, saved) {
  const previous = new Map(saved.filter(p=>p.x!==null).map(p=>[p.t,p.x]));
  for (const p of points) {
    if (previous.has(p.t)) p.x=previous.get(p.t);
  }
  let right=Infinity;
  for (let i=points.length-1;i>=0;i--) {
    const p=points[i];
    if (previous.has(p.t)) right=p.x;
    else if (p.x!==null && p.x>=right) p.x=null;
  }
  let left=-Infinity;
  for (const p of points) {
    if (p.x===null) continue;
    if (p.x<=left) p.x=null;
    else left=p.x;
  }
}

export function suggestedPositions(points, index) {
  const point = points[index];
  if (point?.x !== null) return [];
  const left = points.slice(0,index).findLast(p => p.x !== null)?.x ?? -1;
  const right = points.slice(index+1).find(p => p.x !== null)?.x ?? 2;
  return (point.candidates || []).filter(x => x > left && x < right);
}

export function notationLayout(doc) {
  const parts = doc.querySelectorAll('score-partwise > part');
  // Audiveris can export a notation + TAB system as two parts, with the lower
  // part explicitly identified as TAB or transcribed as rests.
  const isTab = clef => clef.querySelector('sign')?.textContent.trim()==='TAB';
  const upperClefs = [...(parts[0]?.querySelectorAll('clef') ?? [])];
  const lowerClefs = [...(parts[1]?.querySelectorAll('clef') ?? [])];
  const lowerLayout = parts.length === 2 && parts[0].querySelector('note > pitch') && !upperClefs.some(isTab) &&
    (!parts[1].querySelector('pitch, unpitched') || (lowerClefs.length && lowerClefs.every(isTab))) &&
    [...doc.querySelectorAll('staves')].every(el => Number(el.textContent)===1);
  if (parts.length > 1 && !lowerLayout) throw Error('The export contains '+parts.length+' separate parts. Guitar Trainer needs one identifiable notation part for highlights. You can mark the measures on the PDF instead.');
  if (!parts.length || !doc.querySelector('note[default-x]')) throw Error('Choose an Audiveris MXL for one notation part with printed note positions.');
  let tabStaff;
  if (parts.length===1 && upperClefs.some(isTab)) {
    const staff = clef => Number(clef.getAttribute('number') || 1);
    if (!upperClefs.every(c => isTab(c) ? staff(c)===2 : staff(c)===1) ||
        !upperClefs.some(c=>!isTab(c)) ||
        ![...parts[0].querySelectorAll('note > pitch')].some(p=>value(p.parentElement,'staff')===1) ||
        [...parts[0].querySelectorAll('note > pitch')].some(p=>![1,2].includes(value(p.parentElement,'staff')))) {
      throw Error('This export needs a separate, identifiable standard-notation staff. Use a notation edition or mark the PDF measures yourself.');
    }
    tabStaff = 2;
  }
  const bars = [...parts[0].children].filter(e=>e.tagName==='measure');
  const lowerBars = lowerLayout ? [...parts[1].children].filter(e=>e.tagName==='measure') : null;
  if (lowerBars && (lowerBars.length!==bars.length || bars.some((bar,i) =>
    !!bar.querySelector('print[new-page="yes"]') !== !!lowerBars[i].querySelector('print[new-page="yes"]') ||
    bar.getAttribute('width') !== lowerBars[i].getAttribute('width') ||
    !!bar.querySelector('system-layout') !== !!lowerBars[i].querySelector('system-layout')))) {
    throw Error('The upper and lower parts have different printed measure layouts. Mark the measures on the PDF instead.');
  }
  const singleStaff = ![...parts[0].querySelectorAll('staves, note > staff')].some(el=>Number(el.textContent)>1);
  return {bars,hasTab:!!(lowerLayout || tabStaff),tabStaff,singleStaff};
}

// An omitted first measure can take the entire system or page break with it.
// Recover only its printed row, never its music. Require a numbering gap at
// the right margin, overflowing widths and matching rows in the original PDF.
async function missingRowStarts(bars,pw,firstPage,readSystems) {
  const starts=new Map();
  let page=firstPage, row=0, x, right;
  for (const [i,bar] of bars.entries()) {
    const print=bar.querySelector('print');
    if (i && print?.getAttribute('new-page')==='yes') {page++;row=0;}
    const width=Number(bar.getAttribute('width'));
    if (print?.querySelector('system-layout')) {
      row++;
      x=value(print,'system-margins > left-margin');
      right=pw-value(print,'system-margins > right-margin');
    } else if (i && x+width>pw && Math.abs(x-right)<pw*.005 &&
        Number(bar.getAttribute('number'))>Number(bars[i-1].getAttribute('number'))+1) {
      const systems=await readSystems(page);
      if (!systems.length || row>systems.length) break;
      const newPage=row===systems.length;
      if (newPage) {page++;row=0;}
      row++;
      let end=i+1, span=width;
      while (end<bars.length && !bars[end].querySelector('print > system-layout'))
        span+=Number(bars[end++].getAttribute('width'));
      x=right-span;
      starts.set(i,{newPage,x});
    }
    x+=width;
  }
  return starts;
}

export async function importPositions(xml, {boxes, score, first, firstPage, pages, sourceFor, readTabSystems, scanLayout}) {
  const doc = new DOMParser().parseFromString(xml,'application/xml');
  if (doc.querySelector('parsererror')) throw Error('The MXL does not contain readable MusicXML.');
  const {bars,hasTab:paired,tabStaff,singleStaff} = notationLayout(doc);
  const hasTab=paired || scanLayout==='paired';
  if (bars.length === score.length) {
    first = 1;
    firstPage = boxes[1]?.page ?? (scanLayout ? firstPage : 1);
  }
  if (first+bars.length-1 > score.length) throw Error('Audiveris found '+bars.length+' measures. The open score has '+(score.length-first+1)+' measures available from the selected start. Check the starting measure and movement.');
  const layout = doc.querySelector('defaults > page-layout');
  const pw = value(layout,'page-width')-value(layout,'left-margin')-value(layout,'right-margin');
  const ph = value(layout,'page-height')-value(layout,'top-margin')-value(layout,'bottom-margin');
  const rows = [], pending = [];
  let sounding=0, octaveUp=0, skipped=0;
  let page = firstPage, left, top, bottom, divisions = 1;
  const systemCounts = new Map();
  const systems=new Map();
  const readSystems=n=>{
    if (!systems.has(n)) systems.set(n,readTabSystems(n));
    return systems.get(n);
  };
  const recovered=scanLayout==='paired' ? await missingRowStarts(bars,pw,firstPage,readSystems) : new Map();
  if (hasTab) {
    let printedPage=firstPage;
    for (const [i,bar] of bars.entries()) {
      if (i && (bar.querySelector('print[new-page="yes"]') || recovered.get(i)?.newPage)) printedPage++;
      if (recovered.has(i) || bar.querySelector('print > system-layout')) systemCounts.set(printedPage,(systemCounts.get(printedPage) || 0)+1);
    }
  }
  let systemIndex = -1, tabSystems;
  for (const [i,bar] of bars.entries()) {
    const number = first+i, print = bar.querySelector('print');
    if (i && (print?.getAttribute('new-page')==='yes' || recovered.get(i)?.newPage)) { page++; systemIndex=-1; tabSystems=undefined; }
    if (recovered.has(i)) {
      systemIndex++;
      left=recovered.get(i).x;
    } else if (print?.querySelector('system-layout')) {
      systemIndex++;
      left = value(print,'system-margins > left-margin');
      const firstY = value(print,'top-system-distance');
      top = Number.isFinite(firstY) ? firstY : bottom + value(print,'system-distance');
      bottom = top + (singleStaff ? 40 : 80 + value(print,'staff-distance'));
    }
    const width = Number(bar.getAttribute('width'));
    if (!(width>0)) throw Error('This export is missing a printed measure width.');
    let box = boxes[number], clickBox;
    if (hasTab) tabSystems ??= await readSystems(page);
    if (!box) {
      if (scanLayout==='manual') throw Error('This scan contains several parts. Mark measure boxes around your part before reusing the scan.');
      const aspect = pages[page-1];
      let y = Math.max(0,(top-16)/ph), end = Math.min(1,(bottom+17)/ph);
      if (hasTab) {
        if (tabSystems.length!==systemCounts.get(page) || !tabSystems[systemIndex]) {
          throw Error('Could not line up the notation above the TAB on page '+page+'. Use Find boxes or draw the measures on this page, then import the MXL again.');
        }
        ({y,end} = tabSystems[systemIndex]);
      }
      box = {page,x:left/pw,y,w:width/pw,h:end-y};
      if (hasTab) clickBox={...box,h:tabSystems[systemIndex].bottom-y};
      if (!(Math.abs(aspect/(pw/ph)-1)<0.035 && box.x>=0 && box.w>0 && box.x+box.w<=1.000001 && box.h>0)) {
        throw Error('Mark the measure boxes on this PDF first. Its page layout could not be aligned with this export.');
      }
    }
    left += width;
    const source = sourceFor(number);
    const result = printedColumns(bar,width,box.w,divisions,tabStaff);
    divisions = result.divisions;
    if (!source) { skipped++; continue; }
    const {attacks,signature}=score[source-1];
    // Keep the original hit target, including the lower TAB. Restrict the
    // review crop and cursor to the upper staff when it can be identified.
    if (hasTab && box.page===page && tabSystems.length===systemCounts.get(page)) {
      const system=tabSystems[systemIndex];
      if (system && system.y>=box.y && system.end<=box.y+box.h)
        box={...box,y:system.y,h:system.end-system.y};
    }
    if (attacks.length===result.groups.length) attacks.forEach((a,i)=>{
      for (const {midi} of result.groups[i]) {
        if (a.pitches.has(midi)) sounding++;
        if (a.pitches.has(midi-12)) octaveUp++;
      }
    });
    pending.push({number,source,box,clickBox,attacks,result,signature});
  }
  // Some exports use sounding pitches, others the written guitar octave.
  // Evidence changes column matching only. Never transpose the playable score.
  const shift=octaveUp>=3 && octaveUp>sounding*2 ? 12 : 0;
  for (const {number,source,box,clickBox,attacks,result,signature} of pending) {
    const notes=shift ? attacks.map(a=>({...a,pitches:new Set([...a.pitches].map(n=>n+shift))})) : attacks;
    const points = match(notes,result.groups);
    const saved = box.highlights;
    if (saved?.source === source && saved.signature===signature) {
      restoreReviewedPositions(points,saved.points);
    }
    const needsReview = result.groups.length !== notes.length || notes.some((note,k) => {
      const group = result.groups[k];
      return group.some(p=>Math.abs(p.t-note.t)>1e-7 || !note.pitches.has(p.midi)) ||
        new Set(group.map(p=>p.midi)).size !== note.pitches.size;
    });
    if (points.length) rows.push({number,box:{page:box.page,x:box.x,y:box.y,w:box.w,h:box.h},clickBox,source,signature,points,needsReview});
  }
  if (!rows.length) throw Error(skipped ? 'Check Map repeats and endings. Each printed measure needs a matching set of attacks.' : 'There are no pitched attacks on the selected practice track in this selection.');
  return {rows,skipped};
}
