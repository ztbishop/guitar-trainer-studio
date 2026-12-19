import {exportPractice} from './practice-backup.js';
import {editionKey,nextCopyTitle} from './library-copy.js';
import {validateBackup, LIBRARY_FORMAT} from './library-store.js';
import {historySummary, HISTORY_LIMIT} from './practice-history-data.js';

// Keep file-local IDs separate. Only verified score fingerprints join music
// across backups. The combined payload goes through the normal merge validator.
export async function previewGuitarImport(files,store,current,direct=false) {
    const snapshot=await store.listCatalog();
    const local=new Map(snapshot.scores.map(row=>[editionKey(row),row]));
    const read=async payload=>{
        const data=await validateBackup(payload);
        const matches=new Set(data.scores.map(s=>local.get(editionKey(s))).filter(s=>s && !loaded.has(s.id)));
        if(matches.size)await store.transaction(['scores'],'readonly',({scores})=>{
            for(const match of matches)scores.get(match.id).onsuccess=event=>{
                const current=event.target.result;
                if(!current)return;
                const {bytes,recordingHandle,fingeringHandle,...details}=current;
                local.set(editionKey(current),details);
                loaded.add(current.id);
            };
        });
        // Keep only the verified portable data while the user changes selections.
        data.scores=data.scores.map(({bytes,...row},index)=>({...row,data:payload.scores[index].data}));
        data.assets=new Map((payload.pdfs || []).map(p=>[p.hash,p.data]));
        data.tabAssets=new Map((payload.tabMidis || []).map(item=>[item.hash,item.data]));
        delete data.tabMidis;
        delete data.pdfs;
        return data;
    };
    const loaded=new Set(), localProfiles=await store.listProfiles();
    const counts=new Map();
    for(const profile of localProfiles){
        const key=editionKey(profile);
        counts.set(key,(counts.get(key)||0)+1);
    }
    function plan(groups,batches,options) {
        const folders=new Map(), scores=[], mediaProfiles=[], pdfs=new Map(), tabMidis=new Map();
        const practice={version:1,loops:[]}, loops=new Map(), history=new Map();
        const seen=new Map(), profiles=new Map(), replace=new Set(), replaceLoops=new Set(), replaceProfiles=new Set();
        const titles=[...snapshot.scores,...groups.flatMap(g=>g.rows)].map(s=>s.title);
        const sources=new Map();
        for(const batch of batches) {
            const byScore=new Map(), savedLoops=new Map();
            sources.set(batch,{byScore,savedLoops});
            const keys=new Set(batch.data.scores.map(editionKey));
            if(options.profiles) for(const profile of batch.data.mediaProfiles) {
                const key=editionKey(profile);
                if(!byScore.has(key))byScore.set(key,[]);
                byScore.get(key).push(profile);
                if(options.all && !keys.has(key))mediaProfiles.push({...profile,id:'orphan'+mediaProfiles.length});
            }
            const source=batch.practice;
            if(!source)continue;
            if(source.version!==1 || !Array.isArray(source.loops)) { practice.incomplete=true; continue; }
            if(options.loops) {
                if(source.incomplete)practice.incomplete=true;
                for(const loop of source.loops)if(!savedLoops.has(editionKey(loop)))savedLoops.set(editionKey(loop),loop);
            }
            if(options.history && batch.full) {
                if(source.history.length>HISTORY_LIMIT){practice.incomplete=true;continue;}
                for(const item of source.history) {
                    const row=historySummary(item);
                    if(row)history.set(JSON.stringify(row),row);
                    else practice.incomplete=true;
                }
            }
        }
        if(options.history)practice.history=[...history.values()].sort((a,b)=>b.at-a.at).slice(0,HISTORY_LIMIT);
        let added=0, paired=false;
        for(const {batch,destination,rows} of groups) {
            const folder=()=>{
                const key=destination?.name.trim().toLowerCase();
                if(key && !folders.has(key))folders.set(key,{id:'f'+folders.size,name:destination.name});
                return folders.get(key)?.id ?? null;
            };
            if(!rows.length)folder();
            for(const row of rows) {
                const original=editionKey(row), previous=seen.get(original);
                const target=local.get(original) || previous?.row;
                const {byScore,savedLoops}=sources.get(batch);
                const sync=byScore.get(original) || [], loop=savedLoops.get(original);
                const details=[];
                if(target && JSON.stringify(row.textTab)!==JSON.stringify(target.textTab))
                    details.push(!target.textTab?'Incoming editable TAB':!row.textTab?'Existing editable TAB':'Different editable TAB');
                if(sync.length)details.push('Sync profiles · '+sync.length+' incoming, '+(counts.get(original)||0)+' local');
                if(loop){
                    const saved=local.has(original) && exportPractice([target],false).loops[0];
                    details.push(saved ? (JSON.stringify(loop.loop)===JSON.stringify(saved.loop)?'Same loop':'Different loop') : 'Incoming saved loop');
                }
                const match=target && options.resolve(row,target,batch,local.has(original)?null:previous.batch,details);
                if(match?.action==='skip')continue;
                const score={...row,id:'s'+scores.length};
                if(match?.action==='copy'){
                    score.copyId=crypto.randomUUID().replaceAll('-','');
                    score.title=match.copyTitle=nextCopyTitle(row.title,titles);
                    titles.push(score.title);
                }
                const key=editionKey(score), replacing=match?.action==='replace';
                if(replacing)replace.add(scores.length);
                if(!target || match?.action==='copy'){
                    added++;
                    seen.set(key,{row,batch});
                    score.folderId=folder();
                }else score.folderId=null;
                if(!options.pdf) {
                    delete score.pdf;
                    if(score.fingering?.kind==='pdf')delete score.fingering;
                }
                const tabHash=score.textTab?.midi?.hash;
                if(tabHash)tabMidis.set(tabHash,batch.data.tabAssets.get(tabHash));
                if(score.pdf)pdfs.set(score.pdf.hash,batch.data.assets.get(score.pdf.hash));
                if(!options.recordings)delete score.recording;
                delete score.recordingProfileId;
                if(score.pdfRecording)paired=true;
                if(replacing && sync.length){
                    profiles.delete(key);
                    replaceProfiles.add(key);
                }
                if(!profiles.has(key))profiles.set(key,[]);
                for(const profile of sync){
                    const id=score.id+'p'+profiles.get(key).length;
                    profiles.get(key).push({...profile,id,...(match?.action==='copy'?{copyId:score.copyId,scoreName:score.title}:{})});
                    if(score.recording && row.recordingProfileId===profile.id)score.recordingProfileId=id;
                }
                if(loop && (replacing || !loops.has(key))){
                    loops.set(key,{...loop,...(score.copyId?{copyId:score.copyId}:{})});
                    if(replacing)replaceLoops.add(key);
                }
                scores.push(score);
            }
        }
        practice.loops=[...loops.values()];
        for(const list of profiles.values())mediaProfiles.push(...list);
        const tabCount=scores.filter(s=>s.textTab).length;
        const payload={format:LIBRARY_FORMAT,...(tabCount?{tabMidis:[...tabMidis].map(([hash,data])=>({hash,data}))}:{}),
            version:tabCount?8:scores.some(s=>s.copyId)||mediaProfiles.some(p=>p.copyId)?7:scores.some(s=>s.scorePulse)?6:5,
            folders:[...folders.values()],scores,mediaProfiles,practice,
            pdfs:[...pdfs].map(([hash,data])=>({hash,data}))};
        const summary='New scores: '+added+' · Destination folders: '+folders.size+' · '+
            'Incoming profiles: '+mediaProfiles.length+' · Attached PDFs: '+pdfs.size+' · Saved loops: '+practice.loops.length+
            (tabCount?' · Editable TAB sources: '+tabCount:'')+(paired?' · Standalone PDF pairs keep their timing.':'');
        const warning=replaceProfiles.size?'Incoming sync profiles replace the full profile set for each affected song.':'';
        return {payload,summary,warning,decisions:{replace,replaceLoops,replaceProfiles,local,localProfiles}};
    }
    return window.previewTrainerImport(files,{folders:snapshot.folders,current,read,plan,direct,
        extras:[['recordings','Recording references'],['profiles','Sync profiles (include source details)']]});
}
