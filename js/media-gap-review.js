// This row replaces the point controls during review. The recording seek
// bar owns Skip to music, which follows playback rather than this selection.
export function createGapReview({get,seek,fit}) {
  const row=document.createElement('div'),select=document.createElement('select');
  row.id='media-explanation-tools';row.className='media-actions';row.hidden=true;
  select.id='media-explanation-select';select.setAttribute('aria-label','Recording gap to review');
  const button=(id,text,click)=>{
    const node=document.createElement('button');
    node.id='media-'+id;node.type='button';node.textContent=text;
    node.addEventListener('click',click);return node;
  };
  let gaps=[],filled=false;
  const toggle=button('review-gaps','Review gaps',()=>show(row.hidden));
  toggle.hidden=true;get('zoom-toolbar').before(toggle);
  const previous=button('previous-gap','← Previous',()=>step(-1));
  const next=button('next-gap','Next →',()=>step(1));
  const listen=button('listen-explanation','Preview gap',()=>jump(true));
  const focus=button('zoom-gap','Zoom to gap',()=>jump(false));
  const summary=document.createElement('span');
  summary.className='field-help';
  row.append(previous,select,next,listen,focus,summary);
  get('point-tools').before(row);
  const time=ms=>{
    const rounded=Math.round(ms);
    return Math.floor(rounded/60000)+':'+((rounded%60000)/1000).toFixed(3).padStart(6,'0');
  };
  function show(open){
    row.hidden=!open;
    get('point-tools').hidden=open;
    toggle.setAttribute('aria-pressed',String(open && filled));
    toggle.textContent=open?'Edit points':'Review gaps ('+gaps.length+')';
  }
  function update(){
    const gap=gaps[select.selectedIndex];
    previous.disabled=select.selectedIndex<=0;
    next.disabled=select.selectedIndex>=gaps.length-1;
    listen.textContent=gap?.kind==='unmatched-source-rest'||gap?.id?.startsWith('manual-break-')?'Listen to break':
      gap?.label && gap.label!=='Unscored recording gap'?'Listen to explanation':'Preview gap';
  }
  function jump(play){
    const gap=gaps[select.selectedIndex];if(!gap)return;
    const start=Math.max(0,gap.startMs-(filled || gap.endMs-gap.startMs<1000?1500:0));
    if(!play)fit(Math.max(0,gap.startMs-2000),gap.endMs+2000);
    seek(start,play);
  }
  function step(delta){
    select.selectedIndex+=delta;update();jump(false);
  }
  select.addEventListener('change',update);
  function render(plan,filledGaps,description){
    gaps=filledGaps??plan?.intervals??[];
    filled=Boolean(filledGaps);
    toggle.hidden=!filled || !gaps.length;
    select.replaceChildren();
    gaps.forEach((gap,i)=>{
      const title=gap.label || (gap.missing?gap.missing+' estimated '+(gap.missing===1?'measure':'measures'):'Filled gap');
      select.add(new Option((i+1)+'/'+gaps.length+' · '+time(gap.startMs)+' – '+time(gap.endMs)+' · '+title,gap.id??String(i)));
    });
    previous.hidden=next.hidden=gaps.length<2;
    select.hidden=listen.hidden=focus.hidden=!gaps.length;
    summary.textContent=description;
    show(Boolean(plan));update();
  }
  return {row,select,render,get filledGaps(){return filled?gaps:[];},
    setReady(ready){listen.disabled=focus.disabled=!ready;select.disabled=!ready;row.inert=!ready;}};
}
