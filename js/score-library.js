import {editionKey} from './library-copy.js';
import {previewGuitarImport} from './guitar-import.js';
// Library UI owns storage and file intent; loading remains an injected host action.
import {AppState} from './app-state.js';
import {REVIEW_FORMAT,REVIEW_KEY,validateReview,storedReview,classifyScore,readGpif} from './score-compatibility.js';
import {LibraryStore,validateBackup,pdfTimingChanged,fingerprint} from './library-store.js';
import {DEMO_SCORES} from './demo-scores.js';

const RECENT_KEY='gts.recentLibraryScores.v1';
function readRecent() {
  const result=[];
  try {
    const saved=JSON.parse(localStorage.getItem(RECENT_KEY));
    if(Array.isArray(saved))for(const item of saved){
      if(![item?.id,item?.title,item?.folder].every(s=>typeof s==='string' && s.trim() && s.length<=240))continue;
      const {id,title,folder}=item;
      if(!result.some(row=>row.id===id))result.push({id,title,folder});
      if(result.length===3)break;
    }
  } catch { /* Recents are optional when storage is restricted. */ }
  return result;
}

export function libraryTitle(title,fileName) {
  const trimmed=String(title||'').trim();
  return !trimmed || /^untitled(?: song)?$/i.test(trimmed) ? fileName.replace(/\.[^.]+$/,'') : trimmed;
}

function practiceExportMessage({practice}) {
  if(!practice)return '';
  const count=practice.loops.length;
  const history=practice.history?' and '+practice.history.length+' practice attempts':'';
  return ' Includes '+count+' saved loops'+history+'.'+(practice.incomplete?' Some practice data could not be exported.':'');
}

function confirmPdfBackup(backup){
  const changed=backup.scores.filter(row=>{
    const hash=editionKey(row),pair=row.pdfRecording;
    if(!pair)return false;
    const key='gts.pdf.recording.taps.v1.'+hash+'.'+pair.mediaHash;
    try {
      return pdfTimingChanged(pair,{
        boxes:JSON.parse(localStorage.getItem('gts.pdf.recording.boxes.v1.'+hash)) ?? pair.boxes,
        anchors:JSON.parse(localStorage.getItem(key)) ?? pair.anchors,
        estimates:JSON.parse(localStorage.getItem(key+'.audio.v1')) ?? pair.estimates ?? {}
      });
    } catch {return false;} // Storage restrictions should never block exporting the saved library.
  });
  if(!changed.length)return true;
  const title=changed.length===1?'“'+changed[0].title+'”':changed.length+' PDFs';
  return confirmLibraryAction('The measure boxes or timing for '+title+' differ from the library copy. To include your local edits, cancel and choose Save to Library in PDF + recording. Continuing exports the last saved copy.','Export saved copy');
}

// Backup inspection is independent of merge and never opens an actual score.
export async function previewCompatibility(backup,report){
  const {scores}=await validateBackup(backup);
  const names=new Map(scores.map(s=>[s.hash,s.title]));
  const lines=[];
  for(const score of scores){
    let state;
    try{state=classifyScore(score.hash,await readGpif(score.bytes),report);}
    catch{state={status:'review'};}
    const action=state.alternate?(names.has(state.alternate)?
      'Open the checked copy “'+names.get(state.alternate)+'” separately.':
      'Checked copy '+state.alternate.slice(0,12)+' is outside this backup.'):'';
    const label=({changed:'Practice or timing differs',review:'Needs review',same:'Practice checked',unknown:'Uncompared'})[state.status];
    // An embedded correction confirms the click track only. It must never
    // change an unreviewed practice comparison into an approval.
    const metronome=score.scorePulse?' · Checked metronome and count-in included':
      state.pulse?' with a reviewed click pattern':'';
    lines.push({status:state.status,text:score.title+' · '+score.hash.slice(0,12)+' — '+label+
      metronome+(action?' · '+action:'')});
  }
  return lines;
}

function displayPreview(lines){
  const dialog=document.createElement('dialog');
  dialog.className='library-action-dialog reader-preview';
  const title=document.createElement('h2');title.textContent='Backup compatibility';
  dialog.setAttribute('aria-label',title.textContent);
  const summary=document.createElement('p');
  const blocked=lines.filter(row=>['changed','review'].includes(row.status)).length;
  summary.textContent=blocked+' of '+lines.length+' need attention. Uncompared files have no confirmed match. Sound, notation and recording alignment need separate checks. Nothing was imported.';
  const list=document.createElement('ul');
  const order=['changed','review','unknown','same'];
  for(const row of lines.sort((a,b)=>order.indexOf(a.status)-order.indexOf(b.status))){
    const item=document.createElement('li');item.textContent=row.text;list.append(item);
  }
  const close=document.createElement('button');close.textContent='Close';close.type='button';
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.append(title,summary,list,close);document.body.append(dialog);dialog.showModal();
}

export function initScoreLibrary(loadFile,store=new LibraryStore(),captureAttachments=()=>({}),readEditor=()=>({}),editTab) {
  const get=id=>document.getElementById(id);
  const status=get('library-status'),folderList=get('library-folder-list'),list=get('library-list');
  let snapshot={folders:[],scores:[]},activeFolderId='__all__',busy=false;
  let catalogReady=false,refreshNumber=0;
  const managing={folders:false,scores:false},selected={folders:new Set(),scores:new Set()};
  const actions=['library-save','library-import','library-backup','library-restore','library-new-folder'];
  const message=text=>{status.textContent=text;};
  const recentList=get('start-recent-list'),startStatus=get('start-demo-status');
  let recent=readRecent(),openingRecent=false;

  // Only library IDs and display labels go into the welcome screen. Reopening
  // always resolves the current record, including its current attachments.
  function renderRecent() {
    recentList.replaceChildren();
    get('start-recent').hidden=!recent.length;
    for(const {id,title,folder} of recent){
      const button=document.createElement('button');
      button.type='button';button.disabled=busy;
      button.title=title+' · '+folder;
      const name=document.createElement('span'),location=document.createElement('span');
      name.textContent=title;location.textContent=folder;
      button.append(name,location);
      button.addEventListener('click',()=>openSaved(id,true));
      recentList.append(button);
    }
  }
  function updateRecent(next){
    const text=JSON.stringify(next);
    if(text===JSON.stringify(recent))return;
    recent=next;
    try {localStorage.setItem(RECENT_KEY,text);} catch { /* Keep the current session usable. */ }
    renderRecent();
  }
  function recentEntry(id){
    if(!catalogReady)return;
    const score=snapshot.scores.find(row=>row.id===id);
    return score && {id,title:score.title,folder:folderName(score.folderId)};
  }
  function remember(id){
    const item=recentEntry(id) ?? recent.find(row=>row.id===id);
    if(item)updateRecent([item,...recent.filter(row=>row.id!==id)].slice(0,3));
  }
  window.addEventListener('storage',event=>{
    if(event.key!==RECENT_KEY && event.key!==null)return;
    recent=readRecent();renderRecent();
    catalogReady=false;
  });
  window.addEventListener('pdf-library-opened',event=>remember(event.detail));

  function sync() {
    for(const key of actions)get(key).disabled=busy;
    get('library-save').disabled=busy || !AppState.currentScoreFile;
    get('library-search').disabled=busy;
    get('library-search').closest('.library-scores-actions').hidden=managing.scores;
    get('library-new-folder').hidden=managing.folders && snapshot.folders.length>0;
    get('library-import').disabled=busy || activeFolderId==='__demos__';
    for(const button of folderList.querySelectorAll('button'))button.disabled=busy;
    for(const button of list.querySelectorAll('button'))button.disabled=busy;
    for(const button of recentList.children)button.disabled=busy;
    for(const input of [...folderList.querySelectorAll('input'),...list.querySelectorAll('input')])input.disabled=busy;
    for(const kind of ['folders','scores']) {
      const button=get(`library-manage-${kind}`);
      button.disabled=busy || (kind==='scores' && activeFolderId==='__demos__') || !catalogReady;
      button.hidden=managing[kind];
      for(const action of get(`library-${kind}-bulk`).querySelectorAll('button'))
        action.disabled=busy || (kind==='folders' && !snapshot.folders.length && action.dataset.selectAll==='true') || (action.dataset.needsSelection==='true' && !selected[kind].size);
    }
  }

  function visibleScores() {
    const query=get('library-search').value.trim().toLowerCase();
    return snapshot.scores.filter(score=>(activeFolderId==='__all__' || (score.folderId||'')===activeFolderId) &&
      `${score.title} ${score.fileName} ${score.hash||""}`.toLowerCase().includes(query)).sort((a,b)=>a.title.localeCompare(b.title));
  }

  function selectionRow(kind,item,label) {
    const row=document.createElement('label');row.className='library-selection-row';
    const check=document.createElement('input');check.type='checkbox';check.checked=selected[kind].has(item.id);
    const text=document.createElement('span');text.textContent=label;
    if(kind==='scores'){row.dataset.scoreHash=editionKey(item);text.className='library-score-title';}
    check.addEventListener('change',()=>{
      check.checked?selected[kind].add(item.id):selected[kind].delete(item.id);
      renderBulk(kind);sync();
    });
    row.append(check,text);return row;
  }

  async function confirmExport(backup) {
    const current=backup.scores.find(score=>editionKey(score)===editionKey(AppState.currentScoreFile));
    if(current && !current.pdfRecording) {
      const {pdf,timing}=readEditor();
      const markings=item=>JSON.stringify([item?.hash,item?.boxes,item?.mapping,item?.markers]);
      if((timing || (pdf && markings(pdf)!==markings(current.pdf))) &&
          !await confirmLibraryAction('“'+current.title+'” has unsaved PDF or timing edits. Cancel to review and save them first. Continuing exports the last saved copy.','Export saved copy'))return false;
    }
    return confirmPdfBackup(backup);
  }

  async function exportSelection(kind,ids,title) {
    const backup=await store.backup({kind,ids});
    if(!await confirmExport(backup))return;
    const name=title ? (title.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,120)||'Score')+' - Guitar Trainer' : 'guitar-trainer-selected-'+kind;
    download(JSON.stringify(backup),name+'.json');
    message('Exported '+backup.scores.length+' scores and '+backup.mediaProfiles.length+' sync profiles.'+practiceExportMessage(backup));
  }

  function renderBulk(kind) {
    const bar=get(`library-${kind}-bulk`);bar.replaceChildren();bar.hidden=!managing[kind];
    if(!managing[kind])return;
    const count=document.createElement('span');count.textContent=kind==='folders' && !snapshot.folders.length?'No custom folders yet.':`${selected[kind].size} selected`;count.setAttribute('role','status');bar.append(count);
    const add=(label,handler,needsSelection=false)=>{
      const button=document.createElement('button');button.type='button';button.textContent=label;
      button.dataset.needsSelection=String(needsSelection);button.addEventListener('click',handler);bar.append(button);
    };
    const items=kind==='scores'?visibleScores():snapshot.folders;
    const all=items.length>0 && items.every(item=>selected[kind].has(item.id));
    add(all?'Deselect All':'Select All',()=>{
      for(const item of items)all?selected[kind].delete(item.id):selected[kind].add(item.id);
      renderFolders();renderList();
    });
    bar.lastElementChild.dataset.selectAll='true';
    add('Export',()=>run(()=>exportSelection(kind,[...selected[kind]])),true);
    if(kind==='scores')add('Move',()=>run(async()=>{
      const ids=[...selected.scores];if(!ids.length)return;
      const destination=await requestFolder(snapshot.folders,'',`Move ${ids.length} selected scores`);
      if(destination===undefined)return;
      await store.moveScores(ids,destination||null);endManagement();activeFolderId=destination;
      await refresh();message(`Moved ${ids.length} scores to ${folderName(destination)}.`);
    }),true);
    add('Delete',()=>run(async()=>{
      const ids=[...selected[kind]];if(!ids.length)return;
      const text=kind==='folders'
        ?folderDeletionWarning(ids,`Delete ${ids.length} selected ${ids.length===1?'folder':'folders'}?`)
        :`Delete ${ids.length} selected scores from this browser's library? The open score and original files will remain available.`;
      if(!await confirmLibraryAction(text,kind==='folders'?'Delete folders':'Delete scores'))return;
      if(kind==='folders')await store.deleteFoldersAndScores(ids);else await store.deleteScores(ids);
      endManagement();await refresh();message(kind==='folders'?'Selected folders and their saved scores deleted.':`Deleted ${ids.length} saved scores.`);
    }),true);
    bar.lastElementChild.classList.add('is-danger');
    add('Cancel',()=>{
      endManagement();renderFolders();renderList();
      get('library-manage-'+kind).focus();
    });
  }

  function folderDeletionWarning(ids,question) {
    const selectedIds=new Set(ids);
    const count=snapshot.scores.filter(score=>selectedIds.has(score.folderId)).length;
    return `${question} ${count?`This will also delete ${count} saved ${count===1?'score':'scores'} inside. `:''}This cannot be undone. The open score and original disk files will remain available.`;
  }

  async function readScore(id) {
    const score=await store.getScore(id);
    if(!score){
      await refresh();
      throw new Error('This score is no longer in the library.');
    }
    return score;
  }
  function openSaved(id,fromStart=false){
    const output=fromStart?startStatus:status;
    return run(async()=>{
      openingRecent=fromStart;
      if(fromStart)output.textContent='Opening score…';
      let row=await readScore(id);
      if(!row.pdfRecording && !Object.hasOwn(row,'scorePulse')){
        const rule=storedReview()?.scores.find(entry=>entry.hash===row.hash);
        if(rule?.alternate){
          const files=catalogReady?snapshot:await store.listCatalog();
          const copy=files.scores.find(score=>!score.copyId && score.hash===rule.alternate);
          if(copy){
            const confirmed=await confirmLibraryAction(
              'The original may play or grade differently. Open “'+copy.title+'” as a separate checked copy? Frets, techniques, notation or sound can differ. The original keeps its history, loops and recording.',
              'Open checked copy',false);
            if(!confirmed){openingRecent=false;output.textContent='';return;}
            const next=await readScore(copy.id);
            if(next.hash!==rule.alternate||await fingerprint(next.bytes)!==rule.alternate||await fingerprint(row.bytes)!==rule.hash)
              throw Error('This library entry changed. Check the backup again.');
            row=next;
          }
        }
      }
      // Reject a corrupt row before the host attempts to load it. The host
      // verifies the GP, reader, meters and performed clicks on every reopen.
      if(Object.hasOwn(row,'scorePulse') && (row.pdfRecording || !/\.gp$/i.test(row.fileName) ||
          row.scorePulse?.hash!==row.hash || await fingerprint(row.bytes)!==row.hash))
        throw Error('The saved metronome settings no longer match this score. Check the original GP again.');
      const accepted=await loadFile(new File([row.bytes],row.fileName),row);
      if(accepted===false)throw new Error('This score could not be opened.');
      if(!fromStart || !accepted || row.pdfRecording){
        output.textContent='';
        openingRecent=false;
      }
    },output);
  }
  function updateLoadedBadge() {
    list.querySelector('.library-loaded-badge')?.remove();
    const hash=editionKey(AppState.currentScoreFile);
    if(!hash)return;
    for(const button of list.querySelectorAll('[data-score-hash]')){
      if(button.dataset.scoreHash!==hash)continue;
      const badge=document.createElement('span');badge.className='library-loaded-badge';badge.textContent='Active';
      button.querySelector('.library-score-title').after(badge);
      break;
    }
  }

  function renderFolders() {
    folderList.replaceChildren();
    const options=[
      {id:'__all__',name:'All Scores',system:true},
      {id:'',name:'Unfiled',system:true},
      ...snapshot.folders.slice().sort((a,b)=>a.name.localeCompare(b.name)),
      {id:'__demos__',name:'Demo Scores',system:true}
    ];
    for(const folder of options) {
      if(managing.folders && !folder.system) {
        folderList.append(selectionRow('folders',folder,folder.name));continue;
      }
      const row=document.createElement('div');row.className='library-folder-row';
      const open=document.createElement('button');open.type='button';open.className='library-folder-open';
      open.textContent=folder.name;
      if(activeFolderId===folder.id){open.classList.add('is-active');open.setAttribute('aria-current','page');}
      open.addEventListener('click',()=>{activeFolderId=folder.id;managing.scores=false;selected.scores.clear();renderFolders();renderList();});
      row.append(open);
      if(!folder.system) {
        const menu=document.createElement('button');menu.type='button';menu.className='library-row-menu';
        menu.textContent='⋯';menu.setAttribute('aria-label',`Actions for folder ${folder.name}`);
        menu.addEventListener('click',async()=>{
          const action=await showActionMenu(folder.name,[['rename','Rename'],['export','Export folder'],['delete','Delete folder','danger']]);
          if(!action)return;
          await run(async()=>{
            if(action==='rename') {
              const name=await requestText('Rename folder',folder.name,'Folder name');
              if(name===null)return;
              await store.renameFolder(folder.id,name);message(`Folder renamed to ${name}.`);
            } else if(action==='export') {
              const backup=await store.backup(folder.id);
              if(!await confirmExport(backup))return;
              const name=folder.name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,120)||'folder';
              download(JSON.stringify(backup),`guitar-trainer-folder-${name}.json`);
              message(`Folder exported: ${backup.scores.length} scores and ${backup.mediaProfiles.length} sync profiles.`+practiceExportMessage(backup));
              return;
            } else {
              if(!await confirmLibraryAction(folderDeletionWarning([folder.id],`Delete folder “${folder.name}”?`),'Delete folder'))return;
              await store.deleteFolderAndScores(folder.id);
              if(activeFolderId===folder.id)activeFolderId='__all__';
              message('Folder and its saved scores deleted.');
            }
            await refresh();
          });
        });
        row.append(menu);
      }
      folderList.append(row);
    }
    renderBulk('folders');
  }

  function renderList() {
    list.replaceChildren();
    const demos=activeFolderId==='__demos__';
    get('library-demos').hidden=!demos;list.hidden=demos;
    if(demos) {
      const query=get('library-search').value.trim().toLowerCase();let count=0;
      for(const button of get('library-demos').querySelectorAll('[data-demo-score]')) {
        const demo=DEMO_SCORES[button.dataset.demoScore];
        button.hidden=!`${demo.title} ${demo.file}`.toLowerCase().includes(query);
        if(!button.hidden)count++;
      }
      get('library-folder-title').textContent='Demo Scores';
      get('library-score-count').textContent=`${count} ${count===1?'score':'scores'}`;
      renderBulk('scores');sync();return;
    }
    const scores=visibleScores();
    get('library-folder-title').textContent=folderName(activeFolderId);
    get('library-score-count').textContent=`${scores.length} ${scores.length===1?'score':'scores'}`;

    if(!scores.length) {
      const empty=document.createElement('p');empty.className='library-empty-state';
      empty.textContent=!catalogReady?'Loading saved scores…':snapshot.scores.length?'No scores match this view.':'No saved scores yet. Add files or save the current score.';
      list.append(empty);
    }
    for(const score of scores) {
      if(managing.scores){list.append(selectionRow('scores',score,score.title));continue;}
      const row=document.createElement('div');row.className='library-score-row';
      const open=document.createElement('button');open.type='button';open.className='library-score-open';
      open.title=`Open ${score.fileName}`;
      const title=document.createElement('span');title.className='library-score-title';title.textContent=score.title;
      open.append(title);
      open.dataset.scoreHash=editionKey(score);
      const baseName=score.fileName.replace(/\.[^.]+$/,'');
      if(baseName.toLowerCase()!==score.title.toLowerCase()) {
        const fileName=document.createElement('span');fileName.className='library-score-filename';fileName.textContent=score.fileName;
        open.append(fileName);
      }
      open.addEventListener('click',()=>openSaved(score.id));
      const menu=document.createElement('button');menu.type='button';menu.className='library-row-menu';
      menu.textContent='⋯';menu.setAttribute('aria-label',`Actions for ${score.title}`);
      menu.addEventListener('click',async()=>{
        const action=await showActionMenu(score.title,[...(score.hasTextTab&&editTab?[['edit-tab','Edit text TAB…']]:[]),['rename','Rename'],['move','Move'],['copy','Make a copy'],['download','Download original file'],['trainer','Download Trainer File'],['delete','Delete','danger']]);
        if(!action)return;
        await run(async()=>{
          if(action==='rename') {
            const title=await requestText('Rename score',score.title,'Score title');
            if(title===null)return;
            await store.updateScore(score.id,{title,folderId:score.folderId||null});message('Score renamed.');
          } else if(action==='move') {
            const folderId=await requestFolder(snapshot.folders,score.folderId||'');
            if(folderId===undefined)return;
            await store.updateScore(score.id,{title:score.title,folderId:folderId||null});
            activeFolderId=folderId||'';message(`Moved ${score.title} to ${folderName(folderId||'')}.`);
          } else if(action==='edit-tab') {
            const sheet=await store.editableTab(score.id);
            return editTab(sheet);
          } else if(action==='copy') {
            const {copy,practice}=await store.duplicateScore(score.id);
            message('Created “'+copy.title+'”. Open it to edit independently.'+(practice.incomplete?' The saved loop could not be copied.':''));
          } else if(action==='trainer') {
            return exportSelection('scores',[score.id],score.title);
          } else if(action==='download') {
            const row=await readScore(score.id);
            download(row.bytes,row.fileName,'application/octet-stream');
            message(`Downloaded ${row.fileName}.`);
            return;
          } else {
            if(!await confirmLibraryAction(`Delete “${score.title}” from this browser's library? The open score and original file will remain available.`,'Delete score'))return;
            await store.deleteScore(score.id);message('Saved score deleted.');
          }
          await refresh();
        });
      });
      row.append(open,menu);list.append(row);
    }
    updateLoadedBadge();renderBulk('scores');sync();
  }

  function folderName(id) {
    if(id==='__all__')return 'All Scores';
    if(id==='__demos__')return 'Demo Scores';
    if(!id)return 'Unfiled';
    return snapshot.folders.find(folder=>folder.id===id)?.name || 'All Scores';
  }

  async function refresh() {
    const request=++refreshNumber;
    const catalog=await store.listCatalog();
    if(request!==refreshNumber)return;
    snapshot=catalog;catalogReady=true;
    updateRecent(recent.map(item=>recentEntry(item.id)).filter(Boolean));
    for(const kind of ['folders','scores']) {
      const existing=new Set(snapshot[kind].map(item=>item.id));
      for(const id of selected[kind])if(!existing.has(id))selected[kind].delete(id);
    }
    if(activeFolderId && !['__all__','__demos__'].includes(activeFolderId) && !snapshot.folders.some(folder=>folder.id===activeFolderId))activeFolderId='__all__';
    renderFolders();renderList();
  }

  async function run(action,output=status) {
    if(busy)return;
    busy=true;sync();
    try {await action();}
    catch(error){
      if(output===startStatus)openingRecent=false;
      output.textContent=error.message || 'The library action failed.';
    }
    finally {busy=false;sync();}
  }

  function endManagement() {
    managing.scores=managing.folders=false;
    selected.scores.clear();selected.folders.clear();
  }

  for(const kind of ['folders','scores'])get(`library-manage-${kind}`).addEventListener('click',()=>{
    if(kind==='scores' && !visibleScores().length) {
      message('No scores in this view. Check the search, choose another folder or import scores.');return;
    }
    endManagement();managing[kind]=true;
    message('');renderFolders();renderList();
    get('library-'+kind+'-bulk').querySelector('button:enabled').focus();
  });
  get('library-search').addEventListener('input',()=>{selected.scores.clear();renderList();});
  get('library-save').addEventListener('click',()=>run(async()=>{
    const file=AppState.currentScoreFile;if(!file)throw new Error('Open a score first.');
    const folderId=['__all__','__demos__'].includes(activeFolderId)?'':activeFolderId;
    const isCurrent=()=>file===AppState.currentScoreFile;
    const attachments=await captureAttachments();
    if(!isCurrent())throw new Error('The score changed. Save again.');
    const result=await store.save({...file,title:attachments.tab?.title||libraryTitle(AppState.score?.title,file.fileName),folderId:folderId||null},attachments,isCurrent);
    if(isCurrent())await attachments.saved?.();
    await refresh();
    if(!isCurrent())return;
    remember(result.score.id);
    if(attachments.unreviewed)message('Score and recording saved. Review the draft timing or export it to keep your draft.');
    else if(attachments.profileId)message('Score, recording and sync timing saved to the library.');
    else if(attachments.tab)message('Saved with editable text TAB'+(attachments.tab.textTab.midi?' and MIDI':'')+'. Choose ⋯ → Edit text TAB to change passages.');
    else if(file.scorePulse)message('Score saved with its checked metronome and count-in.');
    else if(Object.hasOwn(attachments,'fingering'))message(attachments.fingering?'Score and attachments saved to the library.':'Score saved without a fingering attachment.');
    else message(attachments.pdf || attachments.recording?'Score and attachments saved to the library.':result.duplicate?'This score is already saved in the library.':'Saved to the library.');
  }));
  get('library-new-folder').addEventListener('click',()=>run(async()=>{
    const name=await requestText('New folder','', 'Folder name');if(name===null)return;
    const folder=await store.createFolder(name);endManagement();activeFolderId=folder.id;await refresh();message(`Folder ready: ${folder.name}.`);
  }));
  get('library-import').addEventListener('click',()=>{const input=get('library-import-input');input.value='';input.click();});
  get('library-import-input').addEventListener('change',event=>{
    const files=[...event.target.files];if(!files.length)return;
    const folderId=activeFolderId==='__all__'?'':activeFolderId;
    run(async()=>{
      let added=0,skipped=0,failed=0;
      for(const file of files)try {
        const result=await store.save({fileName:file.name,title:file.name.replace(/\.[^.]+$/,''),bytes:new Uint8Array(await file.arrayBuffer()),folderId:folderId||null});
        result.duplicate?skipped++:added++;
      } catch {failed++;}
      await refresh();message(`Added ${added}; already saved ${skipped}; failed ${failed}.`);
    }).finally(()=>{event.target.value='';});
  });
  get('reader-check')?.addEventListener('click',()=>{
    const input=get('reader-check-file');input.value='';input.click();
  });
  get('reader-check-file')?.addEventListener('change',event=>{
    const file=event.target.files[0];
    if(!file)return;
    void run(async()=>{
      const data=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
      if(data?.format!==REVIEW_FORMAT){
        displayPreview(await previewCompatibility(data,storedReview()));
        return;
      }
      const report=validateReview(data);
      const attention=report.scores.filter(r=>r.status!=='same').length;
      const pulses=report.scores.filter(r=>r.pulse).length;
      if(!await confirmLibraryAction('Only use a report made from your trusted original Trainer. This replaces the local compatibility list for '+report.scores.length+' files. '+attention+' need review and '+pulses+' use checked metronome patterns. Original files, recordings and past results stay separate. Changes apply on the next score load.','Use local report',false))return;
      localStorage.setItem(REVIEW_KEY,JSON.stringify(report));
      message('Report saved in this browser. Choose a backup to preview or reopen a score.');
    });
  });
  get('reader-clear')?.addEventListener('click',()=>run(async()=>{
    if(!await confirmLibraryAction('Removing this list removes only its own metronome corrections. Corrections saved with library scores, original files and recordings stay in place.','Remove local report'))return;
    localStorage.removeItem(REVIEW_KEY);
    message('Local compatibility report removed. Reopen the score to refresh playback.');
  }));
  get('library-backup').addEventListener('click',()=>run(async()=>{
    const backup=await store.backup();
    if(!await confirmExport(backup))return;
    download(JSON.stringify(backup),'guitar-trainer-library.json');
    message(`Library backup downloaded: ${backup.scores.length} scores and ${backup.mediaProfiles.length} sync profiles.`+practiceExportMessage(backup));
  }));
  get('library-restore').addEventListener('click',()=>{const input=get('library-backup-input');input.value='';input.click();});
  get('library-backup-input').addEventListener('change',event=>{
    const files=[...event.target.files];
    event.target.value='';
    if(files.length)void importFiles(files);
  });
  async function importFiles(files,direct=false){
    if(direct && panel.getAttribute('aria-hidden')!=='false')get('btn-scores').click();
    let openId;
    await run(async()=>{
      const preview=await previewGuitarImport(files,store,activeFolderId,direct);
      if(!preview){message('Import cancelled. No library changes.');return;}
      const result=await store.merge(preview.payload,preview.decisions);await refresh();
      if(preview.openAfterImport){
        const key=editionKey(preview.payload.scores[0]);
        openId=snapshot.scores.find(row=>editionKey(row)===key)?.id;
        if(!openId)throw Error('Imported the song but could not find it to open. Check Scores.');
      }
      const practice=result.practice;
      if(practice?.historyAdded)window.dispatchEvent(new Event('practice-history-imported'));
      const summary=practice?` Added ${practice.loopsAdded} loops and ${practice.historyAdded} practice attempts.`:'';
      const warning=practice?.incomplete?' Some practice data was unavailable or could not be restored.':'';
      const reopen=practice?.loopsAdded?' Reopen a score to use its restored loop.':'';
      message(`Library merged: ${result.added} scores added; ${result.skipped} already saved; ${result.profilesAdded} sync profiles added.`+(preview.decisions.replace.size?' Replaced matches: '+preview.decisions.replace.size+'. Reopen the song to see updates.':'')+summary+warning+reopen);
    });
    // Opening a saved song takes the library lock itself.
    if(openId)await openSaved(openId);
  }

  // Open File and the demos work without reading any saved scores. Wait for
  // the first actual menu opening, including keyboard and toolbar shortcuts.
  const panel=get('scores-panel');
  let catalogLoading=false,catalogError='';
  function loadCatalog(){
    if(catalogReady || catalogLoading || panel.getAttribute('aria-hidden')!=='false')return;
    catalogLoading=true;
    refresh().then(()=>{
      if(catalogError && status.textContent===catalogError)message('');
      catalogError='';
    }).catch(error=>{
      catalogError=error.message || 'Could not refresh the library.';
      message(catalogError);
      const empty=list.querySelector('.library-empty-state');
      if(empty)empty.textContent='Saved scores unavailable. You can still use Open File or Demo Scores.';
    }).finally(()=>{catalogLoading=false;});
  }
  renderRecent();renderFolders();renderList();
  new MutationObserver(()=>{
    if(panel.getAttribute('aria-hidden')==='true' && (managing.scores || managing.folders)) {
      endManagement();renderFolders();renderList();
    } else loadCatalog();
  }).observe(panel,{attributes:true,attributeFilter:['aria-hidden']});
  loadCatalog();
  return {sync,importFiles,openFailed(){
    const output=openingRecent?startStatus:status;
    output.textContent='This score could not be opened. Try another score or file.';
    openingRecent=false;
  },scoreLoaded({libraryChanged=false,libraryRow,savedId}={}){
    if(libraryChanged){
      catalogReady=false;
      if(savedId)refresh().then(()=>remember(savedId)).catch(error=>message(error.message));
      else loadCatalog();
    } else {
      if(libraryRow?.id && libraryRow.hash===AppState.currentScoreFile?.hash)remember(libraryRow.id);
      if(openingRecent){startStatus.textContent='';openingRecent=false;}
      updateLoadedBadge();message('');
    }
    sync();
  }};
}

function download(data,fileName,type='application/json') {
  const url=URL.createObjectURL(new Blob([data],{type}));
  const link=document.createElement('a');link.href=url;link.download=fileName;link.addEventListener('click',event=>event.stopPropagation());document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}

function showActionMenu(title,items) {
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog');dialog.className='library-action-dialog';
    const heading=document.createElement('h2');heading.textContent=title;
    const actions=document.createElement('div');actions.className='library-dialog-actions';
    const finish=value=>{dialog.close();dialog.remove();resolve(value);};
    for(const [value,label,danger] of items) {
      const button=document.createElement('button');button.type='button';button.textContent=label;
      if(danger)button.classList.add('is-danger');
      button.addEventListener('click',()=>finish(value));actions.append(button);
    }
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.addEventListener('click',()=>finish(null));
    actions.append(cancel);dialog.addEventListener('click',event=>{event.stopPropagation();if(event.target===dialog)finish(null);});
    dialog.addEventListener('cancel',event=>{event.preventDefault();finish(null);});
    dialog.append(heading,actions);document.body.append(dialog);dialog.showModal();actions.querySelector('button')?.focus();
  });
}

function requestText(title,value,labelText) {
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog');dialog.className='library-action-dialog';
    const heading=document.createElement('h2');heading.textContent=title;
    const label=document.createElement('label');label.className='library-dialog-label';label.textContent=labelText;
    const input=document.createElement('input');input.type='text';input.maxLength=240;input.value=value;label.append(input);
    const actions=document.createElement('div');actions.className='library-dialog-actions';
    const finish=result=>{dialog.close();dialog.remove();resolve(result);};
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.addEventListener('click',()=>finish(null));
    const save=document.createElement('button');save.type='button';save.textContent='Save';save.addEventListener('click',()=>{if(!input.value.trim()){input.setCustomValidity('Enter a name.');input.reportValidity();return;}finish(input.value.trim());});
    input.addEventListener('input',()=>input.setCustomValidity(''));
    actions.append(cancel,save);dialog.addEventListener('click',event=>{event.stopPropagation();if(event.target===dialog)finish(null);});
    dialog.addEventListener('cancel',event=>{event.preventDefault();finish(null);});
    dialog.append(heading,label,actions);document.body.append(dialog);dialog.showModal();input.focus();input.select();
  });
}

function requestFolder(folders,currentId,title='Move score') {
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog');dialog.className='library-action-dialog';
    const heading=document.createElement('h2');heading.textContent=title;
    const label=document.createElement('label');label.className='library-dialog-label';label.textContent='Move to';
    const select=document.createElement('select');
    const options=[{id:'',name:'Unfiled'},...folders.slice().sort((a,b)=>a.name.localeCompare(b.name))];
    for(const folder of options){const option=document.createElement('option');option.value=folder.id;option.textContent=folder.name;select.append(option);}
    select.value=currentId;label.append(select);
    const actions=document.createElement('div');actions.className='library-dialog-actions';
    const finish=value=>{dialog.close();dialog.remove();resolve(value);};
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.addEventListener('click',()=>finish(undefined));
    const move=document.createElement('button');move.type='button';move.textContent='Move';move.addEventListener('click',()=>finish(select.value));
    actions.append(cancel,move);dialog.addEventListener('click',event=>{event.stopPropagation();if(event.target===dialog)finish(undefined);});
    dialog.addEventListener('cancel',event=>{event.preventDefault();finish(undefined);});
    dialog.append(heading,label,actions);document.body.append(dialog);dialog.showModal();select.focus();
  });
}

function confirmLibraryAction(message,action,danger=true) {
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog');dialog.className='library-action-dialog library-confirm';
    const title=document.createElement('h2');title.textContent=action;
    const text=document.createElement('p');text.textContent=message;
    const actions=document.createElement('div');actions.className='library-dialog-actions';
    const finish=value=>{dialog.close();dialog.remove();resolve(value);};
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.autofocus=true;
    const confirm=document.createElement('button');confirm.type='button';confirm.textContent=action;
    if(danger)confirm.classList.add('is-danger');
    cancel.addEventListener('click',()=>finish(false));confirm.addEventListener('click',()=>finish(true));
    dialog.addEventListener('click',event=>{event.stopPropagation();if(event.target===dialog)finish(false);});
    dialog.addEventListener('cancel',event=>{event.preventDefault();finish(false);});
    actions.append(cancel,confirm);dialog.append(title,text,actions);document.body.append(dialog);dialog.showModal();cancel.focus();
  });
}
