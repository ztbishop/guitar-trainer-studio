import {editionKey} from './library-copy.js';
import {validateBackup, LIBRARY_FORMAT} from './library-store.js';
import {historySummary, HISTORY_LIMIT} from './practice-history-data.js';

// Keep file-local IDs separate. Only verified score fingerprints join music
// across backups. The combined payload goes through the normal merge validator.
export async function previewGuitarImport(files,store,current) {
    const snapshot=await store.listCatalog();
    const local=new Map(snapshot.scores.map(row=>[editionKey(row),row]));
    const read=async payload=>{
        const data=await validateBackup(payload);
        // Keep only the verified portable data while the user changes selections.
        data.scores=data.scores.map(({bytes,...row},index)=>({...row,data:payload.scores[index].data}));
        data.assets=new Map((payload.pdfs || []).map(p=>[p.hash,p.data]));
        delete data.pdfs;
        return data;
    };
    function plan(groups,batches,options) {
        const folders=new Map(), scores=[], mediaProfiles=[], pdfs=new Map(), overlaps=[];
        const practice={version:1,loops:[]};
        const seen=new Map(), loops=new Set(), history=new Map();
        const selected=new Map(batches.map(b=>[b,new Set()]));
        const links=new Map();
        for(const g of groups) for(const score of g.rows) selected.get(g.batch).add(editionKey(score));
        for(const batch of batches) {
            const hashes=selected.get(batch), ids=new Map();
            links.set(batch,ids);
            if(options.profiles) for(const profile of batch.data.mediaProfiles) {
                if(!options.all && !hashes.has(editionKey(profile)))continue;
                const id='p'+mediaProfiles.length;
                ids.set(profile.id,id);
                mediaProfiles.push({...profile,id});
            }
            const source=batch.practice;
            if(!source)continue;
            if(source.version!==1 || !Array.isArray(source.loops)) { practice.incomplete=true; continue; }
            if(options.loops) {
                if(source.incomplete)practice.incomplete=true;
                for(const loop of source.loops) {
                    if(hashes.has(editionKey(loop)) && !loops.has(editionKey(loop))){
                        loops.add(editionKey(loop));practice.loops.push(loop);
                    }
                }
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
            const key=destination?.name.trim().toLowerCase();
            if(key && !folders.has(key))folders.set(key,{id:'f'+folders.size,name:destination.name});
            for(const row of rows) {
                const score={...row};
                score.id='s'+scores.length;
                score.folderId=folders.get(key)?.id ?? null;
                if(!options.pdf) {
                    delete score.pdf;
                    if(score.fingering?.kind==='pdf')delete score.fingering;
                }
                if(score.pdf)pdfs.set(score.pdf.hash,batch.data.assets.get(score.pdf.hash));
                if(!options.recordings)delete score.recording;
                score.recordingProfileId=score.recording ? links.get(batch).get(row.recordingProfileId) : undefined;
                if(score.pdfRecording)paired=true;
                const earlier=seen.get(editionKey(row)), existing=local.get(editionKey(row));
                if(earlier || existing) {
                    const reason=earlier ? 'also in '+(earlier===batch?'this file':earlier.name) : 'already saved as '+existing.title;
                    overlaps.push(row.title+' · '+batch.name+' — '+reason+'. Keep the first version and add missing details.');
                } else added++;
                seen.set(editionKey(row),batch);
                scores.push(score);
            }
        }
        const payload={format:LIBRARY_FORMAT,version:scores.some(s=>s.copyId)||mediaProfiles.some(p=>p.copyId)?7:scores.some(s=>s.scorePulse)?6:5,
            folders:[...folders.values()],scores,mediaProfiles,practice,
            pdfs:[...pdfs].map(([hash,data])=>({hash,data}))};
        const summary='New scores: '+added+' · Matches: '+(scores.length-added)+' · Destination folders: '+folders.size+' · '+
            'Incoming profiles: '+mediaProfiles.length+' · Attached PDFs: '+pdfs.size+' · Saved loops: '+practice.loops.length+
            (paired?' · Standalone PDF pairs keep their timing.':'');
        return {payload,summary,overlaps};
    }
    return window.previewTrainerImport(files,{folders:snapshot.folders,current,read,plan,
        extras:[['recordings','Recording references'],['profiles','Sync profiles (include source details)']]});
}
