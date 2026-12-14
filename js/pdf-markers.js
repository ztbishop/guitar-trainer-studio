// Positions live independently of clickable boxes. A change to a barline,
// removal of a box, or a different practice part cannot move an accepted mark.
const fraction=x=>Number.isFinite(x) && x>=0 && x<=1;
const record=x=>x && typeof x==='object' && !Array.isArray(x);

export function validPdfMarkers(data) {
  if (!record(data) || typeof data.showBoxes!=='boolean' || !record(data.tracks)) return false;
  if (data.showBeats!==undefined && typeof data.showBeats!=='boolean') return false;
  if (data.groups!==undefined && !record(data.groups)) return false;
  for (const id of Object.keys(data.tracks)) if (!/^(0|[1-9]\d*)$/.test(id)) return false;
  for (const key of Object.keys(data.groups ?? {})) {
    const ids=key.split(',');
    if (ids.length<2 || ids.some((id,i)=>!/^(0|[1-9]\d*)$/.test(id) ||
        !Number.isSafeInteger(Number(id)) || i>0 && Number(id)<=Number(ids[i-1]))) return false;
  }
  for (const part of [...Object.values(data.tracks),...Object.values(data.groups ?? {})]) {
    if (!record(part) || typeof part.enabled!=='boolean' || !record(part.anchors)) return false;
    for (const [number,a] of Object.entries(part.anchors)) {
      if (!/^[1-9]\d*$/.test(number) || !record(a) || !Number.isSafeInteger(a.source) || a.source<1 ||
          typeof a.signature!=='string' || !a.signature || typeof a.needsReview!=='boolean' ||
          !Array.isArray(a.points) || !a.points.length || !record(a.box)) return false;
      const {page,x,y,w,h}=a.box;
      if (!Number.isSafeInteger(page) || page<1 || ![x,y,w,h].every(fraction) || !w || !h ||
          x+w>1.000001 || y+h>1.000001) return false;
      let time=-1, last=-1;
      for (const p of a.points) {
        if (!record(p) || !Number.isSafeInteger(p.t) || p.t<=time || p.t>=1e8 ||
            (p.x!==null && (!fraction(p.x) || p.x<=last)) ||
            (p.candidates!==undefined && (!Array.isArray(p.candidates) || !p.candidates.every(fraction)))) return false;
        time=p.t;
        if (p.x!==null) last=p.x;
      }
    }
  }
  return true;
}
