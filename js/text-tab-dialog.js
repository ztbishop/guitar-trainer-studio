// SPDX-License-Identifier: AGPL-3.0-or-later
import {setupTabEditor} from './text-tab/text-tab-editor.js';
import {makeTabAttachment} from './text-tab-library.js';
import {fingerprint} from './file-sha256.js';

// The editor keeps its source while the player switches between passages.
// Only a still-open, untouched Bridge preview is replaceable without asking.
export function initTextTab({closeMenu,openScore,busy}){
  const get=id=>document.getElementById(id);
  const dialog=get('text-tab-dialog'),apply=get('tab-apply'),message=get('tab-message');
  const incoming=get('tab-incoming'),panel=get('tab-import');
  let selected=null,waiting=null,opening=false,bridgePreview;
  const editor=setupTabEditor(get,{
    dropTarget:dialog,
    select(pair){
      selected=pair;
      apply.disabled=!pair;
      apply.textContent=pair?.positions?'Open practice score':pair?'Open original MIDI':'Open practice score';
    }
  });

  function hideIncoming(){
    waiting=null;
    incoming.hidden=true;
    panel.inert=false;
  }
  function load(source,fromBridge){
    hideIncoming();
    bridgePreview=undefined;
    dialog.scrollTop=0;
    if(Array.isArray(source)){
      void editor.load(source);
    }else{
      editor.setSheet(source);
      editor.preview(source.mode,source.order);
      if(fromBridge)bridgePreview=editor.snapshot();
    }
  }
  function show(source,{fromBridge=false}={}){
    const replacing=fromBridge&&dialog.open;
    if(busy()||opening||editor.reading||document.querySelector(replacing?'dialog[open]:not(#text-tab-dialog)':'dialog[open]'))
      throw Error('Finish the current action before opening a text TAB.');
    closeMenu();
    if(!replacing){
      hideIncoming();
      bridgePreview=undefined;
      dialog.showModal();
    }
    dialog.scrollTop=0;
    if(!source){get('tab-text').focus();return;}
    if(editor.hasDraft()&&!(replacing&&bridgePreview&&editor.matches(bridgePreview))){
      waiting={source,fromBridge};
      const name=Array.isArray(source)?source.map(f=>f.name).join(' + '):source.title;
      get('tab-incoming-name').textContent=name||'New text TAB';
      panel.inert=true;
      incoming.hidden=false;
      get('tab-keep').focus();
    }else load(source,fromBridge);
  }
  get('tab-replace').onclick=()=>{if(waiting)load(waiting.source,waiting.fromBridge);};
  get('tab-keep').onclick=()=>{hideIncoming();get('tab-text').focus();};
  // close events are queued and may arrive after the next offer.
  dialog.addEventListener('close',()=>{if(!dialog.open)hideIncoming();});
  dialog.addEventListener('cancel',event=>{if(opening)event.preventDefault();});
  get('tab-close').onclick=()=>dialog.close();
  const copy=get('tab-copy');
  let resetCopy;
  copy.onclick=async()=>{
    const input=get('tab-text');
    if(!input.value){input.focus();return;}
    try{
      await navigator.clipboard.writeText(input.value);
      copy.textContent='Copied';
      clearTimeout(resetCopy);
      resetCopy=setTimeout(()=>{copy.textContent='Copy text';},1800);
    }catch{
      input.focus();
      input.select();
      message.textContent='Full TAB selected. Use Copy on your device.';
    }
  };
  get('text-tab-open').onclick=()=>{
    try{show();}catch(error){alert(error.message);}
  };
  apply.onclick=async()=>{
    const pair=selected;
    if(!pair||opening||waiting)return;
    if(busy()){message.textContent='Wait for the current score to finish opening.';return;}
    opening=true;
    get('tab-close').disabled=true;
    panel.inert=true;
    message.textContent='Opening score…';
    try{
      const tab=await makeTabAttachment(pair);
      const file=new File([pair.score],pair.fileName);
      const companion=new File([pair.pdf],pair.pdfName,{type:'application/pdf'});
      const positions=pair.positions&&{version:1,...pair.positions,
        scoreSha256:await fingerprint(pair.score),pdfSha256:await fingerprint(pair.pdf)};
      if(pair!==selected||busy())throw Error('The selection changed. Preview your passage again.');
      const accepted=await openScore(file,{companion,positions,tab,isCurrent:()=>selected===pair});
      if(accepted===false)throw Error('The file could not be opened. Check the preview and try another passage.');
      message.textContent='';
      if(accepted)dialog.close();
    }catch(error){message.textContent=error.message||'Could not open this passage.';}
    finally{opening=false;panel.inert=false;get('tab-close').disabled=false;}
  };
  return {show,get busy(){return opening||editor.reading||!!(dialog.open&&waiting);},
    suspend(){
      if(!dialog.open)return;
      if(this.busy)throw Error('Finish the text TAB action first.');
      dialog.close();
    }};
}
