// Decide row geometry from common MusicXML breaks or Guitar Pro bar counts.
// Never edit track.lineBreaks: those are also used by Fit, export and print.
export function bookRows(score,tracks) {
  const count=score.masterBars.length;
  const source=tracks.length===1 ? tracks[0] : score;
  const explicit=source.systemsLayout?.some(n=>n>0) || (source.defaultSystemsLayout>0 && source.defaultSystemsLayout!==3);
  const starts=new Set([...(tracks[0]?.lineBreaks||[])].filter(i=>i>0 && i<count &&
    tracks.every(track=>track.lineBreaks?.has(i))));
  const rows=[];
  for(let i=0;i<count;) {
    const desired=explicit ? (source.systemsLayout?.[rows.length] ?? source.defaultSystemsLayout) : count;
    if(!Number.isInteger(desired) || desired<1)return null;
    const first=i++;
    while(i<count && i-first<desired && !starts.has(i))i++;
    rows.push([first,i]);
  }
  return {rows,explicit};
}

// At stock Parchment scale every bar receives a proportional share of
// remaining space. Measure unwrapped bars first so a dense one has room.
export function bookWidth(plan,score,tracks,measure,scale) {
  const staff=tracks[0]?.staves?.[0];
  let widest=0;
  for(const [start,end] of plan.rows) {
    let weight=0,content=0,natural=0;
    for(let i=start;i<end;i++) {
      const width=measure(i);
      if(!(width>0) || !Number.isFinite(width))return 0;
      const ratio=tracks.length===1 && tracks[0].staves.length===1
        ? staff.bars[i].displayScale : score.masterBars[i].displayScale;
      const share=ratio>0 && Number.isFinite(ratio) ? ratio : 1;
      weight+=share;
      natural+=width;
      content=Math.max(content,width/share);
    }
    widest=Math.max(widest,plan.explicit ? weight*content : natural);
  }
  // Leave horizontal room for title padding, repeated clefs and key/time
  // signatures that appear only after wrapping into separate systems.
  const width=Math.ceil(widest+120*scale);
  // Keep extreme or corrupt layout hints out of the DOM.
  return Number.isFinite(width) && width<=100000 ? width : 0;
}
