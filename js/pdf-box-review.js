// Page proposals are in reading order. Changing their geometry or count is
// reversible until the user accepts the page.
function sameRow(a, b) {
  return Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y) > Math.min(a.h,b.h)*.5;
}

export function editPageBoxes(boxes, index, action, x, drawn) {
  const result=boxes.slice(), box=boxes[index];
  if(action==='draw' && drawn) {
    if(box) result[index]=drawn;
    else {
      const next=result.findIndex(b=>sameRow(b,drawn) ? b.x>drawn.x : b.y+b.h/2>drawn.y+drawn.h/2);
      result.splice(next<0?result.length:next,0,drawn);
    }
  } else if(box && action==='split' && x-box.x>=.005 && box.x+box.w-x>=.005) {
    result.splice(index,1,{...box,w:x-box.x},{...box,x,w:box.x+box.w-x});
  } else if(box && action==='join' && boxes[index+1] && sameRow(box,boxes[index+1])) {
    const next=boxes[index+1], y=Math.min(box.y,next.y);
    result.splice(index,2,{...box,y,w:next.x+next.w-box.x,h:Math.max(box.y+box.h,next.y+next.h)-y});
  } else if(box && action==='remove') result.splice(index,1);
  return result;
}

// Replacing one page may release old numbers for the following page. Reject
// the whole change if any requested number belongs to a different page.
export function replacePageBoxes(saved,page,numbers,proposals) {
  if(numbers.length!==proposals.length || !numbers.length || numbers.some(n=>saved[n] && saved[n].page!==page))return null;
  const result=Object.fromEntries(Object.entries(saved).filter(([,box])=>box.page!==page));
  numbers.forEach((n,i)=>{result[n]=proposals[i];});
  return result;
}

// The selectors use zero-based indexes. Boxes use one-based written positions.
// Only the messages use the printed labels, which can repeat or begin at zero.
export function pageNumberingError(saved,first,proposals,limit,label=String,selection=false) {
  for(const [i,box] of proposals.entries()){
    const number=first+i+1;
    if(number>limit)return 'Page '+box.page+' has boxes past the last written measure ('+label(limit)+').';
    const existing=saved[number];
    if(!existing)continue;
    if(selection)return 'Measure '+label(number)+' is already marked on page '+existing.page+'. Choose an unused starting measure or remove the saved box.';
    if(existing.page!==box.page)return 'Measure '+label(number)+' belongs to page '+existing.page+' and is also proposed on page '+box.page+'.';
  }
  return '';
}

// Validate against earlier pages as well as saved marks. Never return a partial map.
export function planScoreBoxes(saved,{pages,firsts,batch,edited},limit,label=String) {
  const boxes={...saved};
  let count=0;
  for(const [i,group] of pages.entries()){
    const first=firsts[i];
    const error=pageNumberingError(boxes,first,group,limit,label,batch);
    if(error)return {error};
    group.forEach((box,j)=>{
      const number=first+j+1;
      if(!boxes[number] || edited?.has(box))boxes[number]=box;
    });
    count+=group.length;
  }
  return count?{boxes}:{error:'No measure boxes remain. Draw a box or cancel the scan.'};
}

export function printedBoxForVisit(visit,mapping){
  return mapping ? mapping[visit.playbackMeasureIndex] : visit.measureNumber;
}

export function eligiblePdfVisits(visits, number, range, plan, mapping){
  return visits.filter(v=>printedBoxForVisit(v,mapping)===number && (!range || (v.startTick>=range.startTick && v.startTick<range.endTick)) &&
    (!plan || plan.visits.some(p=>v.startTick>=p.startTick && v.startTick<p.endTick)));
}
export function nearestPdfVisit(eligible,tick){
  // Keep the current pass when it is eligible, otherwise prefer the nearest start.
  return eligible.find(v=>tick>=v.startTick && tick<v.endTick) ??
    eligible.reduce((best,v)=>!best || Math.abs(v.startTick-tick)<Math.abs(best.startTick-tick)?v:best,null);
}
export function availableVisit(visits,number,tick,range,plan,mapping=null){
  return nearestPdfVisit(eligiblePdfVisits(visits,number,range,plan,mapping),tick);
}
