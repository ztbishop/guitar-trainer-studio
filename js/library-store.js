// Original score bytes and folder metadata only; no renderer/trainer dependency.
export const LIBRARY_FORMAT='guitar-trainer-library';
const DATABASE_VERSION=7; // IndexedDB schema only. Portable backup versions are independent.
// Scores and Media Sync open the same database. Share the outstanding request
// so both callers receive a blocked-upgrade message instead of queuing forever.
const opening=new WeakMap();
import {editionKey,copyFields,libraryId,catalogCopy,nextCopyTitle} from './library-copy.js';
import {verifyScorePulse,equalScorePulse,parseScorePulse} from './reviewed-pulse.js';
import {fingerprint} from './file-sha256.js';
import {readerHash} from './score-compatibility.js';
import {checkTabSource,checkTabMidi,readTabAttachment,maxMidiBytes} from './text-tab-library.js';
import {validPdfMarkers} from './pdf-markers.js';
import {exportPractice,restorePractice} from './practice-backup.js';
import {tapPassages,validEstimates} from './pdf-recording-timing.js';
import {validateProfile,validateSource,sourceMatches} from './media-sync.js';
export {fingerprint};
export const SCORE_EXTENSIONS=/\.(gp|gp3|gp4|gp5|gpx|xml|musicxml|mxl|mid|midi)$/i;
const id=()=>crypto.randomUUID();
const name=value=>String(value || '').trim().slice(0,240);

// Autosaving a box must not load all editions of a potentially large file.
function readEdition(scores,hash,copyId,receive) {
  const read=key=>{
    if(!key)return receive(undefined);
    scores.get(key).onsuccess=event=>{
      const row=event.target.result;
      receive(row?.hash===hash && row.copyId===copyId ? row : undefined);
    };
  };
  if(copyId)return read(libraryId({hash,copyId}));
  scores.index('scoreHash').getAllKeys(hash).onsuccess=event=>read(event.target.result.find(key=>!catalogCopy(key).copyId));
}

// Hash every byte in fixed-size blocks so a long video never needs to fit in RAM.
export async function recordingContentId(file,signal) {
  const blockSize=4*1024*1024;
  const digests=new Uint8Array(32*Math.ceil(file.size/blockSize));
  for(let start=0;start<file.size;start+=blockSize){
    signal?.throwIfAborted();
    const bytes=await file.slice(start,start+blockSize).arrayBuffer();
    digests.set(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),32*(start/blockSize));
  }
  return fingerprint(digests);
}
export function encodeBytes(bytes) {
  if(typeof bytes.toBase64==='function')return bytes.toBase64();
  let text='';for(let offset=0;offset<bytes.length;offset+=8192)text+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
  return btoa(text);
}
export function decodeBytes(text) {
  if(typeof text!=='string' || !text.length || text.length%4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text))throw new Error('Invalid score data in backup.');
  if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(text);
  const raw=atob(text),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}

// Corrections belong to GP bytes and to one verified reader. They do not
// confer practice approval and never travel on folders, profiles or titles.
const hasPulse=score=>Object.hasOwn(score,'scorePulse');
const pulseConflict='This score has conflicting metronome settings. Review the original and checked files before trying again.';
const scoreChanged='The score changed. Save again.';
const isGp=name=>typeof name==='string' && name.length<=240 && !/[\\/\x00-\x1f]/.test(name) && /\.gp$/i.test(name);
async function checkedPulse(fileName,bytes,hash,pulse) {
  if(!isGp(fileName) || pulse?.hash!==hash || !bytes.length || bytes.length>12*1024*1024)
    throw Error('The saved metronome settings do not match the GP file. Check this score again.');
  return verifyScorePulse(bytes,pulse);
}

// Compare with the actual row inside the write transaction. Another tab
// could have changed it while the incoming GP was being checked.
function conflicts(existing,incoming) {
  if(!existing || !hasPulse(incoming))return false;
  if(!isGp(existing.fileName) || existing.bytes?.length!==incoming.bytes.length ||
    !incoming.bytes.every((value,index)=>value===existing.bytes[index]))return true;
  if(!hasPulse(existing))return false;
  try{return !equalScorePulse(parseScorePulse(existing.scorePulse),incoming.scorePulse);}
  catch{return true;}
}

export async function validateBackup(data) {
  if(data?.format!==LIBRARY_FORMAT || ![1,2,3,4,5,6,7,8].includes(data.version) || !Array.isArray(data.folders) || !Array.isArray(data.scores))throw new Error('Choose a supported Guitar Trainer library backup.');
  if(hasPulse(data) || [data.folders,data.mediaProfiles,data.pdfs].some(rows=>Array.isArray(rows) &&
      rows.some(row=>row && hasPulse(row))))throw Error('Metronome settings must belong to a single GP score.');
  if(data.version>=2 && !Array.isArray(data.mediaProfiles))throw new Error('The backup is missing media sync profiles.');
  if(data.version<3 && data.mediaProfiles?.some(p=>Object.hasOwn(p??{},'timingPlan')))throw new Error('Explanation profiles need a version-3 library backup.');
  const mediaProfiles=(data.mediaProfiles || []).map(validateProfile);
  if(new Set(mediaProfiles.map(profile=>profile.id)).size!==mediaProfiles.length)throw new Error('Duplicate sync profile IDs.');
  if(data.version<7 && (mediaProfiles.some(p=>p.copyId) || data.scores.some(s=>s?.copyId!==undefined)))
    throw Error('Independent copies require a version-7 library backup.');
  const folderIds=new Set(),scoreIds=new Set();
  const folders=data.folders.map(folder=>{
    if(!folder || typeof folder.id!=='string' || !folder.id || folderIds.has(folder.id) || !name(folder.name))throw new Error('Invalid or duplicate backup folder.');
    folderIds.add(folder.id);return {id:folder.id,name:name(folder.name)};
  });
  const pdfs=new Map();
  if(data.version===4 || (data.version>=5 && data.pdfs!==undefined)){
    if(!Array.isArray(data.pdfs))throw new Error('Missing PDF attachments.');
    for(const item of data.pdfs){
      const bytes=decodeBytes(item.data);
      if(await fingerprint(bytes)!==item.hash || pdfs.has(item.hash))throw new Error('Invalid PDF attachment fingerprint.');
      pdfs.set(item.hash,new Blob([bytes],{type:'application/pdf'}));
    }
  }
  const tabMidis=new Map(),usedMidis=new Set();
  if(data.version===8){
    if(!Array.isArray(data.tabMidis))throw Error('Missing text TAB MIDI attachments.');
    for(const item of data.tabMidis){
      if(typeof item?.data!=='string'||item.data.length>maxMidiBytes*4/3||tabMidis.has(item.hash))throw Error('Invalid text TAB MIDI attachment.');
      const bytes=decodeBytes(item.data);
      checkTabMidi(bytes);
      if(await fingerprint(bytes)!==item.hash)throw Error('Invalid text TAB MIDI fingerprint.');
      tabMidis.set(item.hash,bytes);
    }
  }else if(data.tabMidis!==undefined)throw Error('Text TAB sources require a version-8 backup.');
  const scores=[],checked=new Map();
  for(const score of data.scores) {
    if(!score || typeof score.id!=='string' || !score.id || scoreIds.has(score.id) || !name(score.title) || !(SCORE_EXTENSIONS.test(score.fileName || '') || data.version>=5 && score.pdfRecording && /\.pdf$/i.test(score.fileName || '')) ||
      (score.folderId!=null && !folderIds.has(score.folderId)))throw new Error('Invalid score metadata in backup.');
    scoreIds.add(score.id);
    if(hasPulse(score) && (data.version<6 || !isGp(score.fileName) || score.pdfRecording || score.data?.length>16*1024*1024))
      throw Error('Reviewed metronome settings require a GP score in a version-6 backup.');
    const pulse=hasPulse(score)?parseScorePulse(score.scorePulse):null;
    const bytes=decodeBytes(score.data);
    const saved={...copyFields(score.copyId),id:score.id,title:name(score.title),fileName:String(score.fileName),folderId:score.folderId || null,bytes,hash:await fingerprint(bytes)};
    if(data.version>=6 && score.hash!==saved.hash)throw Error('The score fingerprint does not match its backup.');
    if(pulse){
      saved.scorePulse=await checkedPulse(saved.fileName,bytes,saved.hash,pulse);
      const earlier=checked.get(saved.hash);
      if(earlier && !equalScorePulse(earlier,saved.scorePulse))throw Error(pulseConflict);
      checked.set(saved.hash,saved.scorePulse);
    }
    if(score.textTab!==undefined){
      if(data.version!==8)throw Error('Text TAB sources require a version-8 backup.');
      saved.textTab=checkTabSource(score.textTab,saved,tabMidis);
      if(saved.textTab.midi?.hash)usedMidis.add(saved.textTab.midi.hash);
    }
    if(score.fingering){
      const {fileName,part}=score.fingering;
      if(!/\.midi?$/i.test(score.fileName) && !(score.fingering.kind==='pdf' && /\.(xml|musicxml|mxl)$/i.test(score.fileName)))throw new Error('Invalid fingering score reference.');
      if(score.fingering.kind==='pdf'){
        const {hash,tuning}=score.fingering;
        if(!score.pdf || hash!==score.pdf.hash || !['standard','drop-d'].includes(tuning))throw new Error('Invalid fingering PDF reference.');
        saved.fingering={kind:'pdf',hash,tuning};
      }else{
        if(typeof fileName!=='string' || !/\.(gp|gpx|gp[345])$/i.test(fileName) ||
          !Number.isSafeInteger(part) || part<0)throw new Error('Invalid fingering score reference.');
        saved.fingering={fileName,part};
      }
    }
    if(data.version>=5 && /\.pdf$/i.test(score.fileName)) saved.pdfRecording=validatePdfRecording(score.pdfRecording);
    if(data.version>=4 && score.pdf){
      const {hash,fileName,boxes}=score.pdf;
      if(!pdfs.has(hash) || !name(fileName) || !boxes || typeof boxes!=='object' || Array.isArray(boxes))throw new Error('Invalid score PDF attachment.');
      validateBoxes(boxes);
      saved.pdf={hash,fileName,boxes};
      if (score.pdf.markers!==undefined) {
        if (!validPdfMarkers(score.pdf.markers)) throw Error('Invalid PDF practice markers.');
        saved.pdf.markers=score.pdf.markers;
      }
      if(score.pdf.mapping!==undefined){
        const mapping=score.pdf.mapping;
        if(!Array.isArray(mapping) || !mapping.length || !mapping.every(n=>n===null || Number.isSafeInteger(n) && n>0))throw new Error('Invalid PDF repeat mapping.');
        saved.pdf.mapping=mapping;
        if(Array.isArray(score.pdf.corrections))saved.pdf.corrections=score.pdf.corrections;
      }
    }
    if(data.version>=4 && score.recording){
      saved.recording=validateSource(score.recording);
      const selected=mediaProfiles.find(p=>p.id===score.recordingProfileId && editionKey(p)===editionKey(saved) && sourceMatches(p.source,saved.recording));
      if(selected)saved.recordingProfileId=selected.id;
    }
    scores.push(saved);
  }
  if(data.version===6 && !checked.size)throw Error('The version-6 backup is missing reviewed metronome settings.');
  if(checked.size && scores.some(s=>checked.has(s.hash) && !isGp(s.fileName)))throw Error(pulseConflict);
  if(usedMidis.size!==tabMidis.size)throw Error('Unreferenced text TAB MIDI attachment.');
  return {folders,scores,mediaProfiles,pdfs,...(data.version===8?{tabMidis}:{})};
}

function validateBoxes(boxes) {
  for(const [number,b] of Object.entries(boxes)){
    if(!/^[1-9]\d*$/.test(number) || !b || !Number.isSafeInteger(b.page) || b.page<1 ||
      ![b.x,b.y,b.w,b.h].every(Number.isFinite) || b.x<0 || b.y<0 || b.w<=0 || b.h<=0 ||
      b.x+b.w>1.000001 || b.y+b.h>1.000001)throw new Error('Invalid PDF measure box.');
  }
}

function validatePdfRecording(pair) {
  if(!pair || !/^[a-f0-9]{64}$/.test(pair.mediaHash) || !name(pair.mediaName) ||
     !pair.boxes || typeof pair.boxes!=='object' || Array.isArray(pair.boxes) || !Array.isArray(pair.anchors))
    throw new Error('Invalid PDF recording timing.');
  validateBoxes(pair.boxes);
  const anchors=[], seen=new Set();
  for(const a of pair.anchors){
    const key=a && a.time+':'+Boolean(a.end);
    if(!a || !Number.isSafeInteger(a.measure) || a.measure<1 || !Number.isFinite(a.time) || a.time<0 ||
       seen.has(key))throw new Error('Invalid PDF recording tap.');
    seen.add(key);
    anchors.push({measure:a.measure,time:a.time,end:Boolean(a.end)});
  }
  anchors.sort((a,b)=>a.time-b.time || Number(b.end)-Number(a.end));
  const estimates={};
  for(const p of tapPassages(anchors)){
    const starts=pair.estimates?.[p.id];
    if(validEstimates(p,starts))estimates[p.id]=starts.slice();
  }
  return {boxes:pair.boxes,anchors,estimates,mediaHash:pair.mediaHash,mediaName:name(pair.mediaName)};
}

// Standalone PDF practice keeps a working copy for the current browser.
// Only the explicitly saved snapshot is portable in a library backup.
export function pdfTimingChanged(saved,{boxes,anchors,estimates}) {
  const sameEntries=(left,right)=>Object.keys(left).length===Object.keys(right).length &&
    Object.keys(left).every(key=>JSON.stringify(left[key])===JSON.stringify(right[key]));
  return !saved || !sameEntries(saved.boxes,boxes) || !sameEntries(saved.estimates ?? {},estimates) ||
    anchors.length!==saved.anchors.length || anchors.some((a,i)=>{
      const b=saved.anchors[i];
      return a.time!==b.time || a.measure!==b.measure || Boolean(a.end)!==Boolean(b.end);
    });
}

export class LibraryStore {
  constructor(factory=globalThis.indexedDB){this.factory=factory;this.dbPromise=null;}
  async open() {
    if(!this.factory)throw new Error('This browser cannot store a score library. Open File still works.');
    if(this.dbPromise)return this.dbPromise;
    if(opening.has(this.factory))return opening.get(this.factory);
    const request=this.factory.open('guitarTrainerLibrary',DATABASE_VERSION);
    this.dbPromise=new Promise((resolve,reject)=>{
      let blocked=false;
      request.onupgradeneeded=event=>{
        for(const store of ['folders','scores','mediaProfiles','pdfs','recordingFiles','tabMidis'])if(!request.result.objectStoreNames.contains(store))request.result.createObjectStore(store,{keyPath:'id'});
        const scores=request.transaction.objectStore('scores');
        if(!scores.indexNames.contains('tabMidiHash'))scores.createIndex('tabMidiHash','textTab.midi.hash');
        if(!scores.indexNames.contains('tabMode'))scores.createIndex('tabMode','textTab.mode');
        if(!scores.indexNames.contains('pdfHash'))scores.createIndex('pdfHash','pdf.hash');
        if(!scores.indexNames.contains('scoreHash'))scores.createIndex('scoreHash','hash');
        // IndexedDB builds these from existing rows once, then updates them in
        // the same transaction as each score write or deletion. A null folder
        // is not an index key, so keep membership separate from the list fields.
        if(!scores.indexNames.contains('catalog'))scores.createIndex('catalog',['title','fileName','hash']);
        if(!scores.indexNames.contains('folder'))scores.createIndex('folder','folderId');
        if(event.oldVersion>0 && event.oldVersion<5){
          const files=request.transaction.objectStore('recordingFiles');
          scores.openCursor().onsuccess=e=>{
            const cursor=e.target.result;
            if(!cursor)return;
            if(cursor.value.pdfRecording)files.delete(cursor.primaryKey);
            cursor.continue();
          };
        }
      };
      request.onerror=()=>{
        opening.delete(this.factory);
        this.dbPromise=null;
        if(request.error?.name==='VersionError')reject(new Error('This library needs a newer Guitar Trainer. Refresh the page or open the latest version.'));
        else reject(request.error || new Error('Could not open the score library.'));
      };
      request.onblocked=()=>{
        blocked=true;
        reject(new Error('Close other Guitar Trainer tabs, then reopen Scores to finish updating your library.'));
      };
      request.onsuccess=()=>{
        opening.delete(this.factory);
        const db=request.result;
        // A blocked request can still complete once the old tab closes.
        if(blocked){db.close();this.dbPromise=null;return;}
        db.onversionchange=()=>{db.close();this.dbPromise=null;};
        resolve(db);
      };
    });
    opening.set(this.factory,this.dbPromise);
    return this.dbPromise;
  }
  async transaction(stores,mode,run) {
    const db=await this.open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(stores,mode);let result;
      const fail=message=>{reject(Error(message));tx.abort();};
      tx.oncomplete=()=>resolve(result);tx.onabort=tx.onerror=()=>reject(tx.error || new Error('Could not save library changes. Check browser storage space.'));
      try {run(Object.fromEntries(stores.map(key=>[key,tx.objectStore(key)])),value=>{result=value;},fail);}
      catch(error){tx.abort();reject(error);}
    });
  }
  list() {
    return this.transaction(['folders','scores'],'readonly',(stores,done)=>{
      const result={folders:[],scores:[]};
      for(const key of ['folders','scores'])stores[key].getAll().onsuccess=event=>{result[key]=event.target.result;done(result);};
    });
  }
  async listCatalog() {
    // Key cursors never materialize score bytes, file handles or PDF markings.
    // Join only after both cursors finish in the same consistent snapshot.
    const membership=new Map(),editable=new Set(),catalog={folders:[],scores:[]};
    await this.transaction(['folders','scores'],'readonly',({folders,scores})=>{
      folders.getAll().onsuccess=event=>{catalog.folders=event.target.result;};
      const readKeys=(index,visit)=>{
        scores.index(index).openKeyCursor().onsuccess=event=>{
          const cursor=event.target.result;
          if(!cursor)return;
          visit(cursor.primaryKey,cursor.key);
          cursor.continue();
        };
      };
      readKeys('catalog',(id,[title,fileName,hash])=>catalog.scores.push({id,title,fileName,hash,...catalogCopy(id)}));
      readKeys('folder',(id,folderId)=>membership.set(id,folderId));
      scores.index('tabMode').getAllKeys().onsuccess=e=>{for(const id of e.target.result)editable.add(id);};
    });
    for(const score of catalog.scores){
      score.folderId=membership.get(score.id) ?? null;
      if(editable.has(score.id))score.hasTextTab=true;
    }
    return catalog;
  }
  async editableTab(id){
    const row=await this.getScore(id);
    const hash=row?.textTab?.midi?.hash;
    return readTabAttachment(row,hash?await this.tabMidi(hash):undefined);
  }
  tabMidi(hash){
    return this.transaction(['tabMidis'],'readonly',({tabMidis},done)=>{
      tabMidis.get(hash).onsuccess=e=>done(e.target.result?.bytes);
    });
  }
  getScore(id) {
    return this.transaction(['scores'],'readonly',({scores},done)=>{
      scores.get(id).onsuccess=event=>done(event.target.result);
    });
  }
  listProfiles() {return this.transaction(['mediaProfiles'],'readonly',({mediaProfiles},done)=>{mediaProfiles.getAll().onsuccess=event=>done(event.target.result);});}
  saveProfile(profile) {const checked=validateProfile(profile);return this.transaction(['mediaProfiles'],'readwrite',({mediaProfiles})=>mediaProfiles.put(checked));}
  profileLibrary(profiles) {
    return this.transaction(['folders','scores'],'readonly',({folders,scores},done)=>{
      const result={scores:new Map(),folders:[]};
      folders.getAll().onsuccess=e=>{result.folders=e.target.result;done(result);};
      for(const [key,p] of new Map(profiles.map(p=>[editionKey(p),p]))){
        readEdition(scores,p.scoreHash,p.copyId,score=>{
          if(!score)return;
          const {id,title,folderId,recordingProfileId}=score;
          result.scores.set(key,{id,title,folderId,recordingProfileId});
        });
      }
    });
  }
  // Recheck the exact selection and the links shown in the warning before
  // committing. A changed profile or newly linked song needs a fresh review.
  deleteProfiles(profiles,library) {
    return this.transaction(['scores','mediaProfiles'],'readwrite',({scores,mediaProfiles},done,fail)=>{
      const ids=new Set(profiles.map(p=>p.id));
      const changed='Profiles or song links changed. Reopen Manage all profiles and review the selection.';
      for(const p of profiles){
        mediaProfiles.get(p.id).onsuccess=e=>{
          if(JSON.stringify(e.target.result)!==JSON.stringify(p))return fail(changed);
          mediaProfiles.delete(p.id);
        };
      }
      for(const [key,p] of new Map(profiles.map(p=>[editionKey(p),p]))){
        readEdition(scores,p.scoreHash,p.copyId,score=>{
          const before=library.scores.get(key);
          if(before?.id!==score?.id || before?.title!==score?.title ||
              before?.recordingProfileId!==score?.recordingProfileId)return fail(changed);
          if(score && ids.has(score.recordingProfileId)){
            score.recordingProfileId='';
            scores.put(score);
          }
        });
      }
    });
  }
  async deleteProfile(profileId) {
    const profiles=(await this.listProfiles()).filter(p=>p.id===profileId);
    return this.deleteProfiles(profiles,await this.profileLibrary(profiles));
  }
  async mergeProfiles(profiles) {
    const checked=profiles.map(validateProfile);
    return this.transaction(['mediaProfiles'],'readwrite',({mediaProfiles},done)=>{
      mediaProfiles.getAll().onsuccess=event=>{
        const keys=new Set(event.target.result.map(profile=>profileSignature(profile)));let added=0;
        for(const profile of checked)if(!keys.has(profileSignature(profile))) {mediaProfiles.put({...profile,id:id()});keys.add(profileSignature(profile));added++;}
        done(added);
      };
    });
  }
  async duplicateScore(scoreId) {
    const {source,copy}=await this.transaction(['scores','mediaProfiles','recordingFiles'],'readwrite',(stores,done,fail)=>{
      const request=stores.scores.get(scoreId);
      request.onsuccess=()=>{
        const source=request.result;
        if(!source)return fail('This saved score was deleted.');
        const copy={...source,copyId:id().replaceAll('-',''),createdAt:Date.now()};
        copy.id=libraryId(copy);
        // Get titles from the metadata index without loading every score.
        const titles=[];
        stores.scores.index('catalog').openKeyCursor().onsuccess=e=>{
          const cursor=e.target.result;
          if(cursor){titles.push(cursor.key[0]);cursor.continue();return;}
          copy.title=nextCopyTitle(source.title,titles);
          stores.recordingFiles.get(source.id).onsuccess=event=>{
            if(event.target.result)stores.recordingFiles.add({...event.target.result,id:copy.id});
          };
          stores.mediaProfiles.getAll().onsuccess=event=>{
            if(source.recordingProfileId)copy.recordingProfileId='';
            for(const profile of event.target.result) {
              if(editionKey(profile)!==editionKey(source))continue;
              const cloned={...profile,id:id(),copyId:copy.copyId,scoreName:copy.title};
              stores.mediaProfiles.add(validateProfile(cloned));
              if(profile.id===source.recordingProfileId)copy.recordingProfileId=cloned.id;
            }
            stores.scores.add(copy);
            done({source,copy});
          };
        };
      };
    });
    const practice=exportPractice([source],false);
    for(const loop of practice.loops)loop.copyId=copy.copyId;
    return {copy,practice:restorePractice(practice,[copy])};
  }
  async save(input,attachments={},isCurrent=()=>true) {
    const {title,fileName,folderId=null,hash:expectedHash}=input;
    if(!input.bytes?.length || !SCORE_EXTENSIONS.test(fileName))throw new Error('Choose a supported, nonempty score file.');
    const bytes=new Uint8Array(input.bytes),corrected=hasPulse(input);
    const pulse=corrected?parseScorePulse(input.scorePulse):null;
    const hash=await fingerprint(bytes);
    if(expectedHash!==undefined && expectedHash!==hash)throw Error(scoreChanged);
    const checked={bytes,hash};
    if(corrected)checked.scorePulse=await checkedPulse(fileName,bytes,hash,pulse);
    if(!isCurrent())throw Error(scoreChanged);
    const tab=attachments.tab;
    if(tab && (!tab.copyId || input.copyId!==tab.copyId))throw Error('The text TAB changed. Open it again.');
    const profiles=(attachments.profiles || []).map(validateProfile);
    if(profiles.some(p=>p.scoreHash!==hash || p.copyId!==input.copyId || !sourceMatches(p.source,attachments.recording)))throw new Error('The recording or score changed. Save again.');
    return this.transaction(['scores','folders','pdfs','mediaProfiles','recordingFiles','tabMidis'],'readwrite',(stores,done,fail)=>{
      const write=()=>{
        readEdition(stores.scores,hash,input.copyId,duplicate=>{
          if(!isCurrent())return fail(scoreChanged);
          if(corrected && checked.scorePulse.reader!==readerHash())return fail('The score reader changed. Check the GP again.');
          if(input.copyId && !duplicate && !tab)return fail('This copy was deleted. Reopen a saved score.');
          if(conflicts(duplicate,checked))return fail(pulseConflict);
          const score=duplicate || {id:libraryId(input),...copyFields(input.copyId),title:name(title)||name(fileName),fileName:String(fileName),bytes,folderId,hash,createdAt:Date.now()};
          if(tab){
            if(duplicate?.textTab && JSON.stringify(duplicate.textTab)!==JSON.stringify(tab.textTab))
              return fail('The saved TAB changed. Reopen it before saving.');
            score.textTab=tab.textTab;
            if(tab.bytes)stores.tabMidis.put({id:tab.textTab.midi.hash,bytes:tab.bytes});
          }
          const addPulse=corrected && !hasPulse(score);
          if(addPulse)score.scorePulse=checked.scorePulse;
          const previous=score.pdf?.hash;
          if(attachments.pdf){
            const {hash,file,boxes,mapping}=attachments.pdf;
            stores.pdfs.put({id:hash,blob:file});
            score.pdf={hash,fileName:file.name,boxes};
            if(mapping)score.pdf.mapping=mapping;
            if(attachments.pdf.corrections)score.pdf.corrections=attachments.pdf.corrections;
            if(attachments.pdf.markers)score.pdf.markers=attachments.pdf.markers;
            if(score.fingering?.kind==='pdf' && score.fingering.hash!==hash){
              delete score.fingering;delete score.fingeringHandle;
            }
          }
          if(attachments.recording){
            for(const p of profiles)stores.mediaProfiles.put(p);
            if(attachments.file)stores.recordingFiles.put({id:score.id,file:attachments.file});
            else stores.recordingFiles.delete(score.id);
            const keepProfile=attachments.unreviewed && sourceMatches(score.recording,attachments.recording);
            score.recording=attachments.recording;
            score.recordingHandle=attachments.handle || null;
            score.recordingProfileId=attachments.profileId || (keepProfile && score.recordingProfileId) || '';
          }
          if(Object.hasOwn(attachments,'fingering')){
            if(attachments.fingering){
              score.fingering=attachments.fingering;
              score.fingeringHandle=attachments.fingeringHandle || null;
            }else{
              delete score.fingering;delete score.fingeringHandle;
            }
          }
          if(!duplicate || tab || addPulse || attachments.pdf || attachments.recording || Object.hasOwn(attachments,'fingering'))stores.scores.put(score);
          if(previous && previous!==score.pdf.hash)releasePdf(stores,previous);
          done({score,duplicate:Boolean(duplicate)});
        });
      };
      if(folderId)stores.folders.get(folderId).onsuccess=event=>{if(!event.target.result)throwTransactionError(stores.scores,'The destination folder no longer exists.');else write();};
      else write();
    });
  }
  async savePdfRecording(pdf,handle,pair,confirmReplacement,copyId) {
    if(!/\.pdf$/i.test(pdf.name) || !pdf.size)throw new Error('Choose a PDF and recording first.');
    const bytes=new Uint8Array(await pdf.arrayBuffer()),hash=await fingerprint(bytes);
    const pdfRecording=validatePdfRecording(pair);
    const save=replaceHash=>this.transaction(['scores','recordingFiles'],'readwrite',({scores,recordingFiles},done,fail)=>{
      readEdition(scores,hash,copyId,previousCopy=>{
        if(copyId && !previousCopy)return fail('This PDF copy was deleted.');
        const score=previousCopy || {id:id(),title:pdf.name.replace(/\.pdf$/i,''),fileName:pdf.name,bytes,hash,folderId:null,createdAt:Date.now()};
        const previous=score.pdfRecording;
        if(previous && previous.mediaHash!==pdfRecording.mediaHash && previous.mediaHash!==replaceHash){
          done({conflict:previous});
          return;
        }
        scores.put({...score,pdfRecording,recordingHandle:handle || null});
        recordingFiles.delete(score.id);
        done({id:score.id});
      });
    });
    // Never hold an IndexedDB transaction open during a user decision. Check
    // the previous recording again in case another tab updated this PDF.
    let result=await save();
    if(result.conflict){
      if(!await confirmReplacement?.(result.conflict.mediaName))return null;
      result=await save(result.conflict.mediaHash);
      if(result.conflict)throw new Error('The saved recording changed. Check the PDF and save again.');
    }
    return result.id;
  }
  reconnectPdfRecording(scoreId,mediaHash,handle) {
    return this.transaction(['scores'],'readwrite',({scores})=>{
      scores.get(scoreId).onsuccess=e=>{
        const score=e.target.result;
        if(score?.pdfRecording?.mediaHash===mediaHash)scores.put({...score,recordingHandle:handle});
      };
    });
  }
  createFolder(value) {
    const trimmed=name(value);if(!trimmed)throw new Error('Enter a folder name.');
    return this.transaction(['folders'],'readwrite',({folders},done)=>{
      folders.getAll().onsuccess=event=>{
        const existing=event.target.result.find(folder=>folder.name.toLowerCase()===trimmed.toLowerCase());
        const folder=existing || {id:id(),name:trimmed};if(!existing)folders.put(folder);done(folder);
      };
    });
  }
  updateScore(scoreId,patch) {
    return this.transaction(['scores','folders'],'readwrite',(stores)=>{
      stores.scores.get(scoreId).onsuccess=event=>{
        const score=event.target.result;if(!score){throwTransactionError(stores.scores);return;}
        const update=()=>{stores.scores.put({...score,title:name(patch.title)||score.title,folderId:patch.folderId ?? null});};
        if(patch.folderId)stores.folders.get(patch.folderId).onsuccess=folder=>{if(folder.target.result)update();else throwTransactionError(stores.scores);};
        else update();
      };
    });
  }
  attachments(scoreId){
    return this.transaction(['scores','pdfs','recordingFiles'],'readonly',({scores,pdfs,recordingFiles},done)=>{
      scores.get(scoreId).onsuccess=event=>{
        const row=event.target.result;
        if(!row)return;
        const result={recording:row.recording,handle:row.recordingHandle,profileId:row.recordingProfileId};
        if(row.fingering)Object.assign(result,{fingering:row.fingering,fingeringHandle:row.fingeringHandle});
        done(result);
        if(row.recording?.kind==='local' && !row.recordingHandle)
          recordingFiles.get(scoreId).onsuccess=e=>{result.file=e.target.result?.file;};
        if(row.pdf)pdfs.get(row.pdf.hash).onsuccess=e=>{result.pdf={...row.pdf,blob:e.target.result?.blob};};
      };
    });
  }
  async detachPdf(scoreHash,pdfHash,confirmRemoval,copyId) {
    const saved=await this.transaction(['scores'],'readonly',({scores},done)=>{
      readEdition(scores,scoreHash,copyId,done);
    });
    if(saved?.pdf?.hash!==pdfHash)return true;
    if(!confirmRemoval(saved.title))return false;
    return this.transaction(['scores','pdfs'],'readwrite',(stores,done,fail)=>{
      stores.scores.get(saved.id).onsuccess=event=>{
        const score=event.target.result;
        if(score?.hash!==scoreHash || score.pdf?.hash!==pdfHash)
          return fail('The saved attachment changed. Reopen the score.');
        delete score.pdf;
        if(score.fingering?.kind==='pdf'){
          delete score.fingering;
          delete score.fingeringHandle;
        }
        stores.scores.put(score);
        releasePdf(stores,pdfHash);
        done(true);
      };
    });
  }
  updatePdfBoxes(scoreHash,pdfHash,boxes,mapping,markers,copyId,corrections){
    return this.transaction(['scores'],'readwrite',({scores})=>{
      readEdition(scores,scoreHash,copyId,score=>{
        if(score?.pdf?.hash===pdfHash){
          score.pdf.boxes=boxes;
          if(markers)score.pdf.markers=markers;else delete score.pdf.markers;
          if(mapping)score.pdf.mapping=mapping;else delete score.pdf.mapping;
          if(corrections)score.pdf.corrections=corrections;else delete score.pdf.corrections;
          scores.put(score);
        }
      });
    });
  }
  updateRecordingLink(scoreId,previous,recording,handle,file,profileId){
    return this.transaction(['scores','mediaProfiles','recordingFiles'],'readwrite',({scores,mediaProfiles,recordingFiles})=>{
      scores.get(scoreId).onsuccess=e=>{
        const row=e.target.result;
        if(!row || !sourceMatches(previous,row.recording))return;
        scores.put({...row,recording,recordingHandle:handle,recordingProfileId:profileId});
        if(file && !handle)recordingFiles.put({id:scoreId,file});
        else recordingFiles.delete(scoreId);
        mediaProfiles.getAll().onsuccess=event=>{
          for(const profile of event.target.result)
            if(editionKey(profile)===editionKey(row) && sourceMatches(profile.source,previous))mediaProfiles.put({...profile,source:recording});
        };
      };
    });
  }
  deleteScore(scoreId){return this.deleteScores([scoreId]);}
  deleteScores(ids) {
    return this.transaction(['scores','pdfs','recordingFiles','tabMidis'],'readwrite',stores=>{
      for(const scoreId of new Set(ids))stores.scores.get(scoreId).onsuccess=event=>{
        stores.scores.delete(scoreId);
        stores.recordingFiles.delete(scoreId);
        if(event.target.result?.textTab?.midi?.hash)releaseTabMidi(stores,event.target.result.textTab.midi.hash);
        if(event.target.result?.pdf)releasePdf(stores,event.target.result.pdf.hash);
      };
    });
  }
  moveScores(ids,folderId=null) {
    const selected=new Set(ids);
    return this.transaction(['scores','folders'],'readwrite',({scores,folders})=>{
      const move=()=>{scores.getAll().onsuccess=event=>{
        for(const score of event.target.result)if(selected.has(score.id))scores.put({...score,folderId:folderId||null});
      };};
      if(folderId)folders.get(folderId).onsuccess=event=>{if(event.target.result)move();else throwTransactionError(scores);};
      else move();
    });
  }
  deleteFolders(ids) {
    const selected=new Set(ids);
    return this.transaction(['scores','folders'],'readwrite',({scores,folders})=>{
      scores.getAll().onsuccess=event=>{
        for(const score of event.target.result)if(selected.has(score.folderId))scores.put({...score,folderId:null});
        for(const folderId of selected)folders.delete(folderId);
      };
    });
  }
  deleteFolderAndScores(folderId) {return this.deleteFoldersAndScores([folderId]);}
  deleteFoldersAndScores(ids) {
    const selected=new Set(ids.filter(folderId=>typeof folderId==='string' && folderId && folderId!=='__all__'));
    return this.transaction(['scores','folders','pdfs','recordingFiles','tabMidis'],'readwrite',({scores,folders,pdfs,recordingFiles,tabMidis})=>{
      folders.getAll().onsuccess=event=>{
        const existing=new Set(event.target.result.filter(folder=>selected.has(folder.id)).map(folder=>folder.id));
        scores.getAll().onsuccess=event=>{
          for(const score of event.target.result)if(existing.has(score.folderId)){
            scores.delete(score.id);
            recordingFiles.delete(score.id);
            if(score.textTab?.midi?.hash)releaseTabMidi({scores,tabMidis},score.textTab.midi.hash);
            if(score.pdf)releasePdf({scores,pdfs},score.pdf.hash);
          }
          for(const folderId of existing)folders.delete(folderId);
        };
      };
    });
  }
  renameFolder(folderId,value) {
    if(!name(value))throw new Error('Enter a folder name.');
    return this.transaction(['folders'],'readwrite',({folders})=>{
      folders.get(folderId).onsuccess=event=>{if(event.target.result)folders.put({...event.target.result,name:name(value)});else throwTransactionError(folders);};
    });
  }
  // Removing a folder keeps its scores in Unfiled.
  deleteFolder(folderId) {
    return this.transaction(['scores','folders'],'readwrite',({scores,folders})=>{
      scores.getAll().onsuccess=event=>{for(const score of event.target.result)if(score.folderId===folderId)scores.put({...score,folderId:null});folders.delete(folderId);};
    });
  }
  async backup(scope=undefined) {
    let {folders,scores}=await this.list();
    let mediaProfiles=await this.listProfiles();
    if(scope!==undefined) {
      const {kind,ids}=typeof scope==='string'?{kind:'folders',ids:[scope]}:scope;
      const selected=new Set(ids);
      if(!selected.size || !['scores','folders'].includes(kind))throw Error('Select scores or folders to export.');
      const byFolder=kind==='folders';
      scores=scores.filter(score=>selected.has(byFolder?score.folderId:score.id));
      const folderIds=byFolder?selected:new Set(scores.map(score=>score.folderId).filter(Boolean));
      folders=folders.filter(folder=>folderIds.has(folder.id));
      if(folders.length!==folderIds.size)throw Error('A selected folder no longer exists.');
      if(!byFolder && scores.length!==selected.size)throw Error('A selected score no longer exists.');
      const hashes=new Set(scores.map(editionKey));
      mediaProfiles=mediaProfiles.filter(profile=>hashes.has(editionKey(profile)));
    }
    const corrected=scores.some(hasPulse);
    if(corrected)for(const score of scores){
      if(await fingerprint(score.bytes)!==score.hash)throw Error('A saved score fingerprint has changed. Check the original file before exporting.');
      if(hasPulse(score))score.scorePulse=await checkedPulse(score.fileName,score.bytes,score.hash,score.scorePulse);
    }
    const withTab=scores.some(s=>s.textTab),tabMidis=[];
    for(const hash of new Set(scores.map(s=>s.textTab?.midi?.hash).filter(Boolean))){
      const bytes=await this.tabMidi(hash);
      if(!bytes||await fingerprint(bytes)!==hash)throw Error('A text TAB MIDI attachment changed during backup. Please retry.');
      tabMidis.push({hash,data:encodeBytes(bytes)});
    }
    const attachments=scores.some(s=>s.pdf || s.recording);
    const pdfs=[];
    for(const hash of new Set(scores.filter(s=>s.pdf).map(s=>s.pdf.hash))){
      const blob=await this.transaction(['pdfs'],'readonly',({pdfs},done)=>{pdfs.get(hash).onsuccess=e=>done(e.target.result?.blob);});
      if(!blob)throw new Error('A PDF attachment changed during backup. Please retry.');
      pdfs.push({hash,data:encodeBytes(new Uint8Array(await blob.arrayBuffer()))});
    }
    return {format:LIBRARY_FORMAT,...(withTab?{tabMidis}:{}),version:withTab?8:scores.some(s=>s.copyId)||mediaProfiles.some(p=>p.copyId)?7:corrected?6:scores.some(s=>s.pdfRecording)?5:attachments?4:mediaProfiles.some(p=>p.timingPlan)?3:2,exportedAt:new Date().toISOString(),folders,mediaProfiles,...(attachments || scores.some(s=>s.pdfRecording)?{pdfs}:{}),
      practice:exportPractice(scores,scope===undefined),
      scores:scores.map(({bytes,recordingHandle,fingeringHandle,...score})=>({...score,data:encodeBytes(bytes)}))};
  }
  async merge(data,decisions) {
    // Validate every entry before starting the single atomic write transaction.
    const incoming=await validateBackup(data);
    const practiceScores=[],resetTiming=new Map();
    const result=await this.transaction(['scores','folders','mediaProfiles','pdfs','recordingFiles','tabMidis'],'readwrite',(stores,done,fail)=>{
      const folderRequest=stores.folders.getAll(),scoreRequest=stores.scores.getAll(),profileRequest=stores.mediaProfiles.getAll();let folders,scores,profiles;
      const merge=()=>{
        if(!folders || !scores || !profiles)return;
        const folderMap=new Map(),byHash=new Map(scores.map(score=>[editionKey(score),score]));let added=0,skipped=0;
        // No writes, including profiles, until duplicate corrections agree.
        for(const score of incoming.scores)if(hasPulse(score)){
          if(score.scorePulse.reader!==readerHash())return fail('The score reader changed. Check the GP again.');
          if(conflicts(byHash.get(editionKey(score)),score))return fail(pulseConflict);
        }
        // Decisions come from this preview only, never from the backup.
        if(decisions){
          const unchanged=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
          for(const index of decisions.replace){
            const key=editionKey(incoming.scores[index]);
            const current=byHash.get(key);
            const {bytes,recordingHandle,fingeringHandle,...details}=current || {};
            if(!unchanged(current && details,decisions.local.get(key)) ||
                (current && (bytes.length!==incoming.scores[index].bytes.length ||
                !incoming.scores[index].bytes.every((value,i)=>value===bytes[i]))))
              return fail('The library changed. Open the import preview again.');
          }
          const affected=p=>decisions.replaceProfiles.has(editionKey(p));
          if(!unchanged(profiles.filter(affected),decisions.localProfiles.filter(affected)))
            return fail('Sync profiles changed. Open the import preview again.');
          for(const profile of profiles.filter(affected))stores.mediaProfiles.delete(profile.id);
          profiles=profiles.filter(p=>!affected(p));
        }
        for(const folder of incoming.folders) {
          let target=folders.find(item=>item.name.toLowerCase()===folder.name.toLowerCase());
          if(!target){target={id:id(),name:folder.name};folders.push(target);stores.folders.put(target);}
          folderMap.set(folder.id,target.id);
        }
        const profileIds=new Map(),bySignature=new Map(profiles.map(p=>[profileSignature(p),p.id]));
        let profilesAdded=0;
        for(const profile of incoming.mediaProfiles){
          const signature=profileSignature(profile);
          if(!bySignature.has(signature)){
            const newId=id();stores.mediaProfiles.put({...profile,id:newId});
            bySignature.set(signature,newId);profilesAdded++;
          }
          profileIds.set(profile.id,bySignature.get(signature));
        }
        const profileKeys=new Set([...profiles.map(p=>p.id),...profileIds.values()]);
        const retired=new Set(),retiredMidis=new Set(),writtenMidis=new Set();
        for(const [index,score] of incoming.scores.entries()) {
          const key=editionKey(score), existing=byHash.get(key);
          const replace=existing && decisions?.replace.has(index);
          if(replace){
            existing.title=score.title;
            if(score.textTab){
              if(existing.textTab?.midi?.hash)retiredMidis.add(existing.textTab.midi.hash);
              delete existing.textTab;
            }
            if(score.recording && sourceMatches(score.recording,existing.recording) && !decisions.replaceProfiles.has(key)){
              existing.recording=score.recording;
              delete score.recording;
            }
            if(score.pdf){
              if(existing.pdf && existing.pdf.hash!==score.pdf.hash){
                retired.add(existing.pdf.hash);
                if(existing.fingering?.kind==='pdf')delete existing.fingering;
              }
              delete existing.pdf;
            }
            if(score.recording){
              if(!sourceMatches(score.recording,existing.recording)){
                stores.recordingFiles.delete(existing.id);
                delete existing.recordingHandle;
              }
              delete existing.recording;
            }
            if(decisions.replaceProfiles.has(key)){
              existing.recordingProfileId=profileIds.get(score.recordingProfileId)||'';
            }
            if(score.pdfRecording){
              if(score.pdfRecording.mediaHash!==existing.pdfRecording?.mediaHash)delete existing.recordingHandle;
              delete existing.pdfRecording;
              resetTiming.set(key,score.pdfRecording.mediaHash);
            }
            if(score.fingering){
              if(existing.fingering?.fileName!==score.fingering.fileName)delete existing.fingeringHandle;
              delete existing.fingering;
            }
          }
          const addPulse=hasPulse(score) && existing && !hasPulse(existing);
          const addPdf=score.pdf && !existing?.pdf,addRecording=score.recording && !existing?.recording;
          // Restore a missing timing choice only for the same edition and recording.
          // The validator already checked the incoming profile against both.
          const link=profileIds.get(score.recordingProfileId);
          const restoreLink=link && existing && !profileKeys.has(existing.recordingProfileId) &&
            sourceMatches(existing.recording,score.recording);
          const addPdfRecording=score.pdfRecording && !existing?.pdfRecording;
          // A duplicate can keep a newer local recording or edited timing.
          if(data.practice && (!score.pdfRecording || addPdfRecording ||
              existing.pdfRecording.mediaHash===score.pdfRecording.mediaHash))
            practiceScores.push(addPdfRecording?score:existing??score);
          const addFingering=score.fingering && !existing?.fingering &&
            (score.fingering.kind!=='pdf' || addPdf || existing?.pdf?.hash===score.fingering.hash);
          const addTab=score.textTab && !existing?.textTab;
          if(existing && !addTab && !replace && !restoreLink && !addPulse && !addPdf && !addRecording && !addPdfRecording && !addFingering){skipped++;continue;}
          const row=existing || {...score,id:libraryId(score),folderId:folderMap.get(score.folderId)||null,createdAt:Date.now()};
          if(addPulse)row.scorePulse=score.scorePulse;
          if(addTab){
            row.textTab=score.textTab;
            const hash=row.textTab.midi?.hash;
            if(hash&&!writtenMidis.has(hash)){
              stores.tabMidis.put({id:hash,bytes:incoming.tabMidis.get(hash)});
              writtenMidis.add(hash);
            }
          }
          if(addPdf){
            stores.pdfs.put({id:score.pdf.hash,blob:incoming.pdfs.get(score.pdf.hash)});
            row.pdf=score.pdf;
          }
          if(addPdfRecording)row.pdfRecording=score.pdfRecording;
          if(addFingering)row.fingering=score.fingering;
          if(addRecording)row.recording=score.recording;
          if(addRecording || restoreLink)row.recordingProfileId=link || '';
          stores.scores.put(row);byHash.set(editionKey(row),row);
          if(existing)skipped++;else added++;
        }
        for(const hash of retired)releasePdf(stores,hash);
        for(const hash of retiredMidis)releaseTabMidi(stores,hash);
        done({added,skipped,profilesAdded});
      };
      folderRequest.onsuccess=event=>{folders=event.target.result;merge();};scoreRequest.onsuccess=event=>{scores=event.target.result;merge();};
      profileRequest.onsuccess=event=>{profiles=event.target.result;merge();};
    });
    if(data.practice!==undefined)result.practice=restorePractice(data.practice,practiceScores,undefined,decisions?.replaceLoops);
    for(const [key,mediaHash] of resetTiming)try{
      const taps='gts.pdf.recording.taps.v1.'+key+'.'+mediaHash;
      for(const cache of [taps,taps+'.audio.v1','gts.pdf.recording.boxes.v1.'+key])localStorage.removeItem(cache);
    }catch{if(result.practice)result.practice.incomplete=true;}
    return result;
  }
}
function releaseTabMidi({scores,tabMidis},hash){
  scores.index('tabMidiHash').count(hash).onsuccess=e=>{if(!e.target.result)tabMidis.delete(hash);};
}
function releasePdf({scores,pdfs},hash){
  scores.index('pdfHash').count(hash).onsuccess=e=>{if(!e.target.result)pdfs.delete(hash);};
}
function profileSignature({id:profileId,...profile}) {return JSON.stringify(profile);}
function throwTransactionError(store){store.transaction.abort();}
