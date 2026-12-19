import {editionKey} from './library-copy.js';
import {MEDIA_PROFILE_FORMAT,parseProfileExport} from './media-sync.js';
import {timingPlanIntervals,INTERVAL_TIMING_FORMAT} from './explanation-timing.js';

const compare=(a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'});
const el=(tag,text)=>{
  const element=document.createElement(tag);
  if(text!=null)element.textContent=text;
  return element;
};

function timingLabel(profile){
  if(!profile.timingPlan)return profile.points.length+' points';
  return timingPlanIntervals(profile.timingPlan).length+
    (profile.timingPlan.format===INTERVAL_TIMING_FORMAT?' recording breaks':' explanation breaks');
}

export function initProfileManager({get,store,action,message,download,refresh,active,removed,renamed}){
  const manager=get('profile-manager'),folder=get('profile-folder'),sort=get('profile-sort');
  const search=get('profile-search'),list=get('profile-list'),selected=new Set();
  let profiles=[],shown=[],library,revision=0,pending=null,review=0;
  const visible=()=>get('popup').getAttribute('aria-hidden')==='false';
  const chosen=()=>profiles.filter(p=>selected.has(p.id));
  const linked=p=>library.scores.get(editionKey(p))?.recordingProfileId===p.id;
  function counts(){
    const hidden=selected.size-shown.filter(p=>selected.has(p.id)).length;
    get('profile-count').textContent=shown.length+' shown · '+selected.size+' selected'+(hidden?' ('+hidden+' hidden by filters)':'');
    get('profile-all').disabled=!shown.length;
    for(const key of ['clear','export','delete'])get('profile-'+key).disabled=!selected.size;
  }
  function row(p){
    const item=el('div'),label=el('label'),check=el('input'),info=el('span');
    item.className='media-profile-row';
    check.type='checkbox';
    check.setAttribute('aria-label','Select '+p.name);
    check.checked=selected.has(p.id);
    check.onchange=()=>{if(check.checked)selected.add(p.id);else selected.delete(p.id);counts();};
    info.append(el('strong',p.name));
    if(linked(p))info.append(el('b','Linked to song'));
    if(active()===p.id)info.append(el('b','Current profile'));
    info.append(el('small',p.source.label+' · '+timingLabel(p)));
    label.append(check,info);
    const rename=el('details'),name=el('input'),save=el('button','Save name'),remove=el('button','Delete');
    name.value=p.name;
    name.maxLength=240;
    name.setAttribute('aria-label','New name for '+p.name);
    save.type=remove.type='button';
    save.onclick=action(async()=>{
      const value=name.value.trim();
      if(!value)throw Error('Enter a profile name.');
      await store.saveProfile({...p,name:value});
      renamed(p.id,value);
      await refresh();
      message('Profile renamed.');
    });
    remove.setAttribute('aria-label','Delete '+p.name);
    remove.onclick=action(()=>confirmDelete([p]));
    rename.append(el('summary','Rename'),name,save);
    item.append(label,rename,remove);
    return item;
  }
  function render(){
    if(!library)return;
    const query=search.value.trim().toLowerCase();
    const names=new Map(library.folders.map(f=>[f.id,f.name]));
    const groups=new Map();
    for(const p of profiles){
      const key=editionKey(p),score=library.scores.get(key);
      const location=score ? (score.folderId?'folder:'+score.folderId:'unfiled') : 'missing';
      if(folder.value && folder.value!==location)continue;
      const title=score?.title || p.scoreName;
      const path=score ? names.get(score.folderId)||'Unfiled' : 'No matching score';
      if(![title,path,p.scoreName,p.name,p.source.label,p.source.fileName,p.source.url,p.source.videoId]
        .join(' ').toLowerCase().includes(query))continue;
      if(!groups.has(key))groups.set(key,{title,path,items:[],linked:false});
      const group=groups.get(key);
      group.items.push(p);
      if(linked(p))group.linked=true;
    }
    const order=sort.value;
    const sorted=[...groups.values()].sort((a,b)=>
      (order==='folder' && compare(a.path,b.path)) ||
      (order==='linked' && Number(b.linked)-Number(a.linked)) ||
      compare(a.title,b.title)*(order==='reverse'?-1:1));
    const fragment=document.createDocumentFragment();
    shown=[];
    for(const group of sorted){
      const block=el('div'),heading=el('h4',group.title);
      heading.append(el('small',group.path));
      block.append(heading);
      group.items.sort((a,b)=>(order==='linked' && Number(linked(b))-Number(linked(a))) || compare(a.name,b.name));
      for(const p of group.items){shown.push(p);block.append(row(p));}
      fragment.append(block);
    }
    if(!shown.length)fragment.append(el('p',profiles.length?'No matching profiles.':'No saved profiles yet.'));
    list.replaceChildren(fragment);
    counts();
  }
  async function update(rows){
    const token=++revision;
    profiles=rows;
    const ids=new Set(rows.map(p=>p.id));
    for(const id of selected)if(!ids.has(id))selected.delete(id);
    library=null;
    if(!manager.open || !visible())return;
    const data=await store.profileLibrary(rows);
    if(token!==revision)return;
    library=data;
    const value=folder.value;
    folder.replaceChildren(new Option('All folders',''),new Option('Unfiled','unfiled'),new Option('No matching score','missing'));
    for(const f of data.folders.sort((a,b)=>compare(a.name,b.name)))folder.append(new Option(f.name,'folder:'+f.id));
    folder.value=value;
    if(folder.selectedIndex<0)folder.value='';
    const size=new TextEncoder().encode(JSON.stringify(rows)).length;
    get('profile-storage').textContent=rows.length+' profiles · '+(size/1024).toFixed(1)+' KB of settings. Recordings are separate.';
    render();
  }
  function cancel(){
    review++;
    pending=null;
    get('delete-confirm').hidden=true;
  }
  async function confirmDelete(rows){
    if(!rows.length)return;
    cancel();
    const token=review,snapshot=await store.profileLibrary(rows);
    if(token!==review || !visible())return;
    const links=rows.map(p=>{
      const score=snapshot.scores.get(editionKey(p));
      return score?.recordingProfileId===p.id ? score.title : null;
    }).filter(Boolean);
    pending={rows,snapshot};
    const warning=get('delete-confirm');
    const names=rows.slice(0,4).map(p=>p.name).join(', ')+(rows.length>4?'…':'');
    warning.firstElementChild.textContent='Delete '+rows.length+' saved '+(rows.length===1?'profile':'profiles')+' ('+names+')? '+
      (links.length?'Saved timing links will be removed from '+links.slice(0,3).join(', ')+(links.length>3?' and '+(links.length-3)+' more songs':'')+'. ':'')+
      (rows.some(p=>p.id===active())?'The current alignment will stay open. ':'')+
      'Scores and recordings will be kept. This cannot be undone.';
    get('delete-confirm-button').textContent=rows.length===1?'Delete profile':'Delete '+rows.length+' profiles';
    warning.hidden=false;
    get('delete-cancel').focus();
    warning.scrollIntoView({block:'nearest'});
  }
  get('delete-cancel').onclick=cancel;
  get('delete-confirm-button').onclick=action(async()=>{
    if(!pending)return;
    const {rows,snapshot}=pending;
    cancel();
    try{
      await store.deleteProfiles(rows,snapshot);
      removed(new Set(rows.map(p=>p.id)));
      message('Deleted '+rows.length+' saved sync '+(rows.length===1?'profile':'profiles')+'. Scores, recordings and current alignment kept.');
    }finally{await refresh();}
  });
  get('delete-profile').onclick=action(()=>confirmDelete(profiles.filter(p=>p.id===active())));
  get('profile-delete').onclick=action(()=>confirmDelete(chosen()));
  get('profile-all').onclick=()=>{for(const p of shown)selected.add(p.id);render();};
  get('profile-clear').onclick=()=>{selected.clear();render();};
  manager.addEventListener('input',cancel);
  get('profile-all').addEventListener('click',cancel);
  get('profile-clear').addEventListener('click',cancel);
  search.oninput=render;
  folder.onchange=sort.onchange=render;
  manager.addEventListener('toggle',action(async()=>{cancel();if(manager.open)await refresh();}));
  new MutationObserver(action(async()=>{
    cancel();
    if(visible())await refresh();
  })).observe(get('popup'),{attributes:true,attributeFilter:['aria-hidden']});

  function transfer(rows){
    if(rows.length)download({format:MEDIA_PROFILE_FORMAT,version:rows.some(p=>p.timingPlan)?2:1,profiles:rows},'guitar-trainer-media-sync.json');
  }
  get('profile-export').onclick=()=>transfer(chosen());
  get('export-profile').onclick=()=>transfer(profiles);
  const picker=get('profile-file');
  get('import-profile').onclick=()=>{picker.value='';picker.click();};
  picker.onchange=action(async()=>{
    const files=[...picker.files],incoming=[];
    if(!files.length)return;
    for(const file of files){
      try{
        if(file.size>10*1024*1024)throw Error('Sync settings backup exceeds 10 MB.');
        incoming.push(...parseProfileExport(JSON.parse(await file.text())));
      }catch(error){throw Error(file.name+' — '+error.message+' No profiles imported.');}
    }
    const added=await store.mergeProfiles(incoming);
    await refresh();
    message('Imported '+added+' new sync profiles from '+files.length+(files.length===1?' file.':' files.')+' Identical settings were skipped.');
  });
  return update;
}
