import {measureRows} from './pdf-row-repair.js';

// Use the printed order, including frames supplied by saved note positions.
// A taller box anywhere on the next row reduces the clear space between rows.
function rowBounds(row) {
  let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity;
  for (const {box} of row) {
    x=Math.min(x,box.x);
    y=Math.min(y,box.y);
    right=Math.max(right,box.x+box.w);
    bottom=Math.max(bottom,box.y+box.h);
  }
  return {page:row[0].box.page,x,y,w:right-x,h:bottom-y};
}

// Index normalized PDF coordinates once per set of reader targets. Actual page
// rectangles change on scroll, zoom and divider moves, even without a new PDF.
export function createPdfGaugeBounds(scroll,pages,targets,placements) {
  const grouped=[],rows=[],byNumber=new Map();
  for (const [number,el] of targets) {
    const box=placements.get(el)?.box;
    if (!box || !pages[box.page-1] || ![box.x,box.y,box.w,box.h].every(Number.isFinite) ||
        box.w<=0 || box.h<=0) continue;
    (grouped[box.page-1]??=[]).push({number,box});
  }
  for (const entries of grouped) {
    if (!entries) continue;
    for (const row of measureRows(entries)) {
      const index=rows.push(rowBounds(row))-1;
      row.forEach(({number,box},i)=>byNumber.set(number,{
        index,box,previous:row[i-1]?.box,next:row[i+1]?.box
      }));
    }
  }
  return number=>{
    const entry=byNumber.get(number);
    if (!entry || !scroll.clientWidth || !scroll.clientHeight) return null;
    const frame=scroll.getBoundingClientRect();
    const viewport={x:frame.left+scroll.clientLeft,y:frame.top+scroll.clientTop,
      width:scroll.clientWidth,height:scroll.clientHeight};
    const visiblePages=new Map();
    function project(box) {
      if (!box) return null;
      let rect=visiblePages.get(box.page);
      if (!rect) {
        rect=pages[box.page-1].node.getBoundingClientRect();
        visiblePages.set(box.page,rect);
      }
      if (!rect.width || !rect.height) return null;
      return {x:rect.left+box.x*rect.width,y:rect.top+box.y*rect.height,
        width:box.w*rect.width,height:box.h*rect.height};
    }
    const active=project(entry.box);
    if (!active || active.x>=viewport.x+viewport.width || active.x+active.width<=viewport.x ||
        active.y>=viewport.y+viewport.height || active.y+active.height<=viewport.y) return null;
    return {viewport,active,previous:project(entry.previous),next:project(entry.next),
      above:project(rows[entry.index-1]),below:project(rows[entry.index+1])};
  };
}
