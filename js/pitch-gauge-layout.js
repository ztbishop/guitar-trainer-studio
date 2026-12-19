import {frameTask} from './frame-task.js';

const right=r=>r.x+r.width;
const bottom=r=>r.y+r.height;
const center=r=>r.x+r.width/2;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const overlaps=(a,b)=>a.x<right(b) && right(a)>b.x && a.y<bottom(b) && bottom(a)>b.y;
const pad=6;

// All inputs are in viewport pixels. Test only the current row and its two
// immediate neighbors. The readers supply row extents, never page pixels.
export function nearMeasure(bounds,size,controls=[],printed=false){
  if(!bounds)return null;
  const {active,previous,next,above,below,viewport}=bounds;
  const {width,height}=size;
  if(!active || !overlaps(active,viewport) || !(width>0 && height>0))return null;
  const left=viewport.x+pad,last=right(viewport)-width-pad;
  const top=viewport.y+4,low=bottom(viewport)-height-4;
  if(left>last || top>low)return null;
  function candidate(target,y,placement,min=left,max=last){
    if(min>max || y<top || y>low)return null;
    const box={x:clamp(center(target)-width/2,min,max),y,width,height,placement};
    if(controls.some(r=>overlaps(box,r)))return null;
    return box;
  }
  // Printed boxes often stop at the staff. Reserve room for the 14px beat
  // markers and nearby tempo, tuning or chord text without scanning a page.
  const headroom=bar=>printed?clamp(bar.height/6,16,64):0;
  const bottomSpace=below?below.y-pad-headroom(below):bottom(viewport);
  const topSpace=above?bottom(above)+pad:viewport.y;
  const under=bottom(active)+pad,over=active.y-height-pad-headroom(active);
  // A short last line can leave an empty area under a longer line. Use
  // that space only within the neighboring row's known vertical extent.
  const x=clamp(center(active)-width/2,left,last);
  const beside=row=>row && (x>=right(row)+pad || x+width+pad<=row.x);
  const clear=((under+height<=bottomSpace || beside(below) && under+height<=bottom(below)) &&
      candidate(active,under,'below')) ||
    ((over>=topSpace || beside(above) && over>=above.y) && candidate(active,over,'above'));
  if(clear)return clear;

  // Try the next bar, then the previous one at a line end. A small bar may not span the
  // gauge, so clamp away from the active bar while retaining the neighbor.
  for(const [placement,bar] of [['next',next],['previous',previous]]){
    if(!bar || !overlaps(bar,viewport) || bar.y>=bottom(active) || bottom(bar)<=active.y)continue;
    const minY=Math.max(top,topSpace),maxY=Math.min(low,bottomSpace-height);
    if(minY>maxY)continue;
    const y=clamp(bar.y+(bar.height-height)/2,minY,maxY);
    const box=placement==='previous'
      ?candidate(bar,y,placement,left,Math.min(last,active.x-width-pad))
      :candidate(bar,y,placement,Math.max(left,right(active)+pad),last);
    if(box && overlaps(box,bar))return box;
  }
  return null;
}

export function initPitchGaugeLayout(notationBounds,pdf){
  const panel=document.getElementById('bend-feedback'),stage=panel.parentElement;
  const notation=document.getElementById('alphatab-wrapper');
  const pdfView=document.getElementById('pdf-view'),pdfScroll=document.getElementById('pdf-scroll');
  const controls=[stage.querySelector('.score-overlay-controls'),document.getElementById('btn-instrument-toggle')];
  let measure,visit,position;
  function place(){
    if(panel.hidden)return;
    let box=null;
    if(position!=='upper-left'){
      const frame=stage.getBoundingClientRect(),size=panel.getBoundingClientRect();
      const x=frame.left+stage.clientLeft,y=frame.top+stage.clientTop;
      const avoid=controls.map(el=>el.getBoundingClientRect()).filter(r=>r.width && r.height);
      const view=pdf.pitchGaugeView;
      if(position==='bottom-center'){
        const lowerEdge=view && pdfScroll.clientHeight?pdfScroll.getBoundingClientRect().bottom:y+stage.clientHeight;
        box={x:x+(stage.clientWidth-size.width)/2,y:lowerEdge-size.height-12,
          width:size.width,height:size.height,placement:'bottom-center'};
        for(const control of avoid)if(overlaps(box,control))box.y=control.y-size.height-pad;
        if(box.y<y)box=null;
      }else if(Number.isInteger(measure)){
        if(view!=='pdf')box=nearMeasure(notationBounds(measure),size,avoid);
        if(view && !box)box=nearMeasure(pdf.pitchGaugeBounds(measure,visit),size,avoid,true);
      }
      if(box){
        panel.style.left=Math.round(box.x-x)+'px';
        panel.style.top=Math.round(box.y-y)+'px';
      }
    }
    if(!box){
      panel.style.removeProperty('left');
      panel.style.removeProperty('top');
    }
    panel.dataset.placement=box?.placement??'upper-left';
  }
  const invalidate=frameTask(place);
  const observer=new ResizeObserver(invalidate);
  for(const element of [panel,stage,notation,pdfScroll,...controls])observer.observe(element);
  for(const pane of [notation,pdfScroll])pane.addEventListener('scroll',invalidate,{passive:true});
  pdfView.addEventListener('pdf-layout-change',invalidate);
  return {invalidate,update(feedback,choice){
    if(!feedback){measure=visit=position=null;return;}
    // Pitch updates can arrive hundreds of times per second. Reuse the
    // position until the written anchor, layout or display setting changes.
    if(measure===feedback.measureNumber && visit===feedback.originalVisit && position===choice)return;
    measure=feedback.measureNumber;
    visit=feedback.originalVisit;
    position=choice;
    place();
  }};
}
