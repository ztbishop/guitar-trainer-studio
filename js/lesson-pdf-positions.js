// SPDX-License-Identifier: AGPL-3.0-or-later
// Optional display data. The normal score and PDF loaders already hashed
// the original bytes. Never take practice parts or signatures from an offer.
export const positionCapability='pdf-positions-v1';
const fraction=x=>Number.isFinite(x)&&x>=0&&x<=1;
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);

export function lessonPdfLayout(map,scoreHash,pdfHash,count,pages) {
  if (!record(map) || map.version!==1 || !scoreHash || !pdfHash ||
      map.scoreSha256!==scoreHash || map.pdfSha256!==pdfHash ||
      map.measureCount!==count || map.pageCount!==pages || count<1 || count>99999 ||
      !record(map.boxes) || Object.keys(map.boxes).length!==count ||
      Object.keys(map).some(k=>!['version','scoreSha256','pdfSha256','measureCount','pageCount','boxes'].includes(k))) return;
  const boxes={}, highlights={};
  for (let n=1;n<=count;n++) {
    const box=map.boxes[n];
    if (!record(box)) return;
    const {page,x,y,w,h}=box;
    if (!Number.isInteger(page) || page<1 || page>pages || ![x,y,w,h].every(fraction) ||
        !w || !h || x+w>1 || y+h>1) return;
    boxes[n]={page,x,y,w,h};
    if (record(box.highlights)) highlights[n]=box.highlights;
  }
  return {boxes,highlights};
}

// Match each complete written bar to this part's own attack index. A
// rest, tie or changed grouping must never shift the remaining positions.
export function lessonPdfPart({boxes,highlights},index) {
  const anchors={};
  let placed=0;
  for (const [key,guide] of Object.entries(highlights)) {
    const source=Number(key), bar=index.score[source-1];
    if (!bar?.signature || index.sourceFor(source)!==source || guide.source!==source ||
        guide.enabled!==true || !Array.isArray(guide.points) || guide.points.length!==bar.attacks.length) continue;
    const points=[];
    let last=-1, matched=0;
    for (const [i,p] of guide.points.entries()) {
      if (!record(p) || p.t!==bar.attacks[i].key || p.t>=1e8 ||
          (p.x!==null && (!fraction(p.x) || p.x<=last))) break;
      if (p.x!==null) {last=p.x;matched++;}
      points.push({t:p.t,x:p.x});
    }
    if (!matched || points.length!==bar.attacks.length) continue;
    anchors[key]={box:{...boxes[key]},source,signature:bar.signature,needsReview:false,points};
    placed+=matched;
  }
  return {anchors,placed};
}
