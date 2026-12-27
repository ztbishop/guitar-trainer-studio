export function initToleranceHelp(panel,guide){
  const doc=panel.ownerDocument;
  const tip=doc.createElement('div');
  tip.id='tolerance-explanation';
  tip.setAttribute('role','tooltip');
  tip.setAttribute('popover','manual');
  tip.hidden=true;
  let active=null,pinned=false,timer;
  function close(){
    clearTimeout(timer);
    if(!active)return;
    active.removeAttribute('aria-describedby');
    active.setAttribute('aria-expanded','false');
    active=null;pinned=false;
    tip.hidePopover?.();
    tip.hidden=true;
  }
  function leave(){
    clearTimeout(timer);
    if(!pinned)timer=setTimeout(close,160);
  }
  function show(button,help){
    clearTimeout(timer);
    if(active===button)return;
    close();
    active=button;
    (guide.open?guide:panel).append(tip);
    tip.textContent=help.textContent;
    tip.hidden=false;
    tip.showPopover?.();
    button.setAttribute('aria-describedby',tip.id);
    button.setAttribute('aria-expanded','true');
    position();
  }
  function position(){
    // Leave the column of info buttons free so the next one is reachable.
    const b=active.getBoundingClientRect(),gap=4;
    const right=innerWidth-b.right, useLeft=b.left>=right;
    tip.style.maxWidth=Math.max(180,Math.max(b.left,right)-gap-8)+'px';
    const left=useLeft?b.left-gap-tip.offsetWidth:b.right+gap;
    const top=b.bottom+gap+tip.offsetHeight<=innerHeight-8?b.bottom+gap:b.top-tip.offsetHeight-gap;
    tip.style.left=Math.max(8,Math.min(left,innerWidth-tip.offsetWidth-8))+'px';
    tip.style.top=Math.max(8,top)+'px';
  }
  function addButton(container,help,title){
    const button=doc.createElement('button');
    button.type='button';
    button.className='tolerance-info';
    button.setAttribute('aria-label','About '+title);
    button.setAttribute('aria-expanded','false');
    button.addEventListener('pointerenter',event=>{
      if(event.pointerType==='mouse' && !pinned)show(button,help);
    });
    button.addEventListener('pointerleave',leave);
    button.addEventListener('focus',()=>show(button,help));
    button.addEventListener('blur',()=>{if(active===button)close();});
    button.addEventListener('click',()=>{
      if(active===button && pinned){close();return;}
      show(button,help);pinned=true;
    });
    container.append(button);
  }
  // The control's accessible description is also the help shown in Presets.
  for(const help of panel.querySelectorAll('.practice-input-filters .field-help[hidden]')){
    const option=help.parentElement;
    const key=option.dataset.filter;
    const title=option.querySelector('label').textContent.trim();
    addButton(option,help,title);
    if(key)addButton(guide.querySelector('tr[data-setting="'+key+'"] th'),help,title);
  }
  tip.addEventListener('pointerenter',()=>clearTimeout(timer));
  tip.addEventListener('pointerleave',leave);
  doc.addEventListener('pointerdown',event=>{
    if(active && !active.contains(event.target) && !tip.contains(event.target))close();
  },true);
  doc.addEventListener('keydown',event=>{
    if(active && event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}
  },true);
  panel.querySelector('.practice-input-filters').addEventListener('toggle',close);
  guide.addEventListener('close',close);
  panel.addEventListener('scroll',event=>{
    if(!active || event.target===tip)return;
    // A pending scroll can finish just after focus or pointer entry.
    const bounds=event.target.getBoundingClientRect(),b=active.getBoundingClientRect();
    if((active===doc.activeElement || active.matches(':hover')) && b.bottom>bounds.top && b.top<bounds.bottom)position();
    else close();
  },true);
  window.addEventListener('resize',close);
}
