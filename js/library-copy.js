// Music fingerprints still identify the bytes for timing and grading.
// A copy suffix scopes only mutable library and practice data.
export function copyFields(copyId) {
    if(copyId===undefined)return {};
    if(typeof copyId!=='string' || !/^[0-9a-f]{32}$/.test(copyId))throw Error('Invalid library copy identity.');
    return {copyId};
}

export function editionKey(row) {
    const hash=row?.hash ?? row?.scoreHash;
    return row?.copyId ? hash+'.'+row.copyId : hash;
}

// The catalog uses key cursors. Including the copy ID in the primary key
// keeps listing lightweight without a schema upgrade or reading file bytes.
export const libraryId=row=>row.copyId?'copy:'+editionKey(row):crypto.randomUUID();
export function catalogCopy(id) {
    return typeof id==='string' && id.startsWith('copy:') ? copyFields(id.split('.')[1]) : {};
}

export function nextCopyTitle(title,titles) {
    const used=new Set(titles.map(s=>s.trim().toLowerCase()));
    const base=title.replace(/ \(Copy \d+\)$/i,'');
    for(let n=1;;n++){
        const suffix=' (Copy '+n+')';
        const value=base.slice(0,240-suffix.length).trimEnd()+suffix;
        if(!used.has(value.toLowerCase()))return value;
    }
}
