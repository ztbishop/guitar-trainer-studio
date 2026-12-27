import {availableTolerance,changeSavedTolerance,currentTolerance,readSavedTolerances,savedToleranceChanges} from './saved-tolerance-presets.js';

// Selecting a saved recipe only previews it. Use the same explicit Apply
// action and attempt reset as the built-in columns.
export function initSavedToleranceMenu(guide,state,onApply,label){
  const get=id=>guide.querySelector('#'+id);
  const select=get('saved-tolerance'),save=get('save-tolerance'),remove=get('delete-tolerance');
  const editor=get('edit-tolerance'),name=get('tolerance-name'),status=get('saved-tolerance-status');
  const table=guide.querySelector('table'),doc=guide.ownerDocument;
  const heading=doc.createElement('th'),footer=table.tFoot.rows[0].insertCell();
  heading.textContent='Saved';heading.scope='col';
  table.tHead.rows[0].append(heading);
  const cells=Array.from(table.tBodies[0].rows,row=>row.insertCell());
  const column=[heading,...cells,footer];
  for(const cell of column){cell.className='saved-column';cell.hidden=true;}
  const apply=doc.createElement('button');
  apply.type='button';apply.textContent='Apply';
  apply.setAttribute('aria-label','Apply saved preset');
  apply.setAttribute('aria-describedby','midi-apply-note');
  footer.append(apply);
  let presets=[],deleting=false,lastContext='',unavailable=false;
  const selected=()=>presets.find(p=>p.name===select.value);
  const locked=()=>state.media.editing || state.media.returning;
  function preview(message){
    const preset=selected(),visible=Boolean(preset);
    const values=preset?.values ?? {};
    const available=availableTolerance(state,values);
    const changes=savedToleranceChanges(state,available);
    const matches=visible && Object.keys(available).length>0 && !changes;
    table.classList.toggle('preview-saved',visible);
    for(const cell of column){
      cell.hidden=!visible;
      cell.classList.toggle('is-current',matches);
    }
    heading.setAttribute('aria-current',String(matches));
    for(const cell of cells){
      const key=cell.parentElement.dataset.setting;
      cell.textContent=values[key]===undefined?'—':key==='ignoreBriefErrors' && values[key] && values.minErrorMs?
        'On · '+values.minErrorMs+' ms':label(key,values[key]);
    }
    save.disabled=unavailable || !editor.hidden || Boolean(locked());
    remove.disabled=!visible || !editor.hidden || Boolean(locked());
    select.disabled=!presets.length || !editor.hidden;
    apply.setAttribute('aria-disabled',String(!changes || Boolean(locked()) || !editor.hidden));
    const note=visible?(matches?'Matches current settings.':'Preview only. Choose Apply to use these settings.')+
      ' A dash leaves that setting unchanged.':'Save the current tolerance settings in this browser.';
    status.textContent=message || (unavailable?'Saved presets could not be read. Built-in presets are still available.':note);
  }
  function refresh(choice,message){
    editor.hidden=true;
    try{presets=readSavedTolerances();unavailable=false;}
    catch{presets=[];unavailable=true;}
    select.replaceChildren(new Option(presets.length?'Choose a preset…':'No saved presets',''));
    for(const preset of presets)select.add(new Option(preset.name,preset.name));
    select.value=choice || '';
    preview(message);
  }
  function edit(del){
    deleting=del;
    editor.hidden=false;
    name.value='';name.disabled=del;name.hidden=del;
    editor.querySelector('label').hidden=del;
    const question=get('delete-tolerance-question');
    question.hidden=!del;
    question.textContent=del?'Delete “'+select.value+'” from this browser?':'';
    editor.querySelector('[type=submit]').textContent=del?'Delete':'Save';
    preview(del?'Your active settings will stay as they are.':'Save the current settings, including only the available options.');
    (del?get('cancel-tolerance'):name).focus();
  }
  function cancel(){
    editor.hidden=true;preview();(deleting?remove:save).focus();
  }
  save.addEventListener('click',()=>edit(false));
  remove.addEventListener('click',()=>edit(true));
  get('cancel-tolerance').addEventListener('click',cancel);
  guide.addEventListener('cancel',event=>{
    if(!editor.hidden){event.preventDefault();cancel();}
  });
  editor.addEventListener('submit',event=>{
    event.preventDefault();
    if(locked() || editor.hidden)return;
    const choice=deleting?select.value:name.value.trim();
    try{
      const error=changeSavedTolerance(choice,deleting?null:currentTolerance(state));
      if(error){status.textContent=error;if(!deleting)name.focus();return;}
      refresh(deleting?'':choice,deleting?'Deleted the saved preset. Current settings are unchanged.':'Saved “'+choice+'” in this browser.');
      (deleting?save:select).focus();
    }catch{status.textContent='Browser storage is unavailable. Your presets have not been changed.';}
  });
  select.addEventListener('change',()=>preview());
  apply.addEventListener('click',()=>{
    const preset=selected();
    if(!preset || locked() || !editor.hidden)return;
    const changes=savedToleranceChanges(state,preset.values);
    if(changes)onApply(changes);
    preview();
  });
  return {
    open(){refresh(select.value);},
    sync(){
      const context=[state.mode,state.inputMode,state.additionalPracticeTrackIds?.length,state.midi.activeInputId,locked()].join('/');
      if(context!==lastContext){lastContext=context;preview();}
    },
    preview,
  };
}
