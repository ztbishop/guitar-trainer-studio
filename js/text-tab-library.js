// SPDX-License-Identifier: AGPL-3.0-or-later
import {fingerprint} from './file-sha256.js';
import {checkIgnored} from './text-tab/text-tab-import.js';
import {orderRanges} from './text-tab/text-tab-order.js';
import {readTabOffer} from './text-tab/text-tab-offer.js';
import {validateMidi} from './text-tab/midi-attacks.js';

const check=ok=>{if(!ok)throw Error('Invalid or missing text TAB source or MIDI attachment.');};
const hashPattern=/^[a-f0-9]{64}$/;
export const maxMidiBytes=12*1024*1024;

export function checkTabMidi(bytes){
  check(bytes instanceof Uint8Array && bytes.length && bytes.length<=maxMidiBytes);
  validateMidi(bytes);
}

// Only the editable source is portable. Never take commands, file handles,
// generated positions or player state from a TAB attachment.
export function checkTabSource(source,score,midis){
  check(source && typeof source==='object' && !Array.isArray(source));
  const {mode,passage,midi,instrument='guitar',ignored=[],order,even,includeGhosts,notesOnly,...fields}=source;
  const sheet=readTabOffer({format:'gts-lesson',version:9,textTab:fields},instrument);
  checkIgnored(ignored,sheet.text.split(/\r\n?|\n/).length);
  check(['written','timed','original'].includes(mode) && typeof passage==='string');
  check(mode==='original'?/\.midi?$/i.test(score.fileName):/\.musicxml$/i.test(score.fileName));
  if(passage){
    check(/^(0|[1-9]\d{0,3}):[1-9]\d{0,3}$/.test(passage));
    const [start,end]=passage.split(':').map(Number);
    check(start<end && end<=3600 && end<=sheet.text.split(/\r\n?|\n/).length);
  }
  const result={...sheet,passage,mode};
  if(notesOnly!==undefined){
    check(notesOnly===true&&mode==='written'&&even===undefined&&includeGhosts===undefined&&order===undefined);
    result.notesOnly=true;
  }
  if(even!==undefined){
    check(even===true&&mode==='written');
    result.even=true;
  }
  if(includeGhosts!==undefined){
    check(even&&includeGhosts===true);
    result.includeGhosts=true;
  }
  if(order!==undefined){
    check(!passage&&!ignored.length&&mode!=='original');
    check(orderRanges(order).reduce((sum,[first,last,times])=>sum+(last-first+1)*times,0)<=12000);
    result.order=order;
  }
  if(instrument!=='guitar')result.instrument=instrument;
  if(ignored.length)result.ignored=ignored.slice();
  if(midi!==undefined){
    check(midi && typeof midi.name==='string' && midi.name.length<=240 && /\.midi?$/i.test(midi.name) &&
      !/[\\/\x00-\x1f]/.test(midi.name));
    if(mode==='original'){
      check(Object.keys(midi).length===1);
      checkTabMidi(score.bytes);
      result.midi={name:midi.name};
    }else{
      check(Object.keys(midi).length===2 && typeof midi.hash==='string' && hashPattern.test(midi.hash) && midis.has(midi.hash));
      result.midi={name:midi.name,hash:midi.hash};
    }
  }else check(mode==='written');
  return result;
}

// MusicXML can be identical for different passages. Scope loops, history
// and attachments to this source and choice before the player opens it.
export async function makeTabAttachment(pair){
  const {midi,...source}=pair.source;
  const original=source.mode==='original';
  let bytes;
  if(midi){
    source.midi={name:midi.name};
    if(!original){
      bytes=midi.bytes;
      checkTabMidi(bytes);
      source.midi.hash=await fingerprint(bytes);
    }
  }
  const textTab=checkTabSource(source,{fileName:pair.fileName,bytes:pair.score},new Set([source.midi?.hash]));
  const copyId=(await fingerprint(new TextEncoder().encode(JSON.stringify(textTab)))).slice(0,32);
  const title=original?pair.title+' - Original MIDI':pair.fileName.replace(/\.musicxml$/i,'');
  return {textTab,bytes,copyId,title};
}

// Prepared lessons carry inert source fields. Build the same library
// attachment as the local editor, bound to the exact score being opened.
export async function readLessonTab(source,score){
  check(source && typeof source==='object' && !Array.isArray(source) && score);
  const {scoreSha256,mode,passage,...fields}=source;
  check(typeof scoreSha256==='string' && hashPattern.test(scoreSha256) && await fingerprint(score.bytes)===scoreSha256);
  const sheet=readTabOffer({format:'gts-lesson',version:9,textTab:fields});
  if(mode==='original'){
    check(!sheet.midi);
    sheet.midi={name:score.fileName,bytes:score.bytes};
  }
  return makeTabAttachment({source:{...sheet,mode,passage},fileName:score.fileName,
    score:score.bytes,title:sheet.title||'Guitar TAB'});
}

export async function readTabAttachment(row,bytes){
  check(row?.textTab);
  const hash=row.textTab.midi?.hash;
  const source=checkTabSource(row.textTab,row,new Set(bytes?[hash]:[]));
  if(source.midi){
    if(hash){
      checkTabMidi(bytes);
      check(await fingerprint(bytes)===hash);
    }
    source.midi.bytes=hash?bytes:row.bytes;
  }
  return source;
}
