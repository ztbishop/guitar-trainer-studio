// SPDX-License-Identifier: AGPL-3.0-or-later
// The draft is inert. No URL, media, rendered markup, commands or score payload.
import {tuningChoices} from './text-tab-import.js';
import {validateMidi} from './midi-attacks.js';

export function readTabOffer(payload,instrument='guitar'){
  const exact=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&
    Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
  if(!exact(payload,['format','version','textTab'])||payload.format!=='gts-lesson'||payload.version!==9)
    throw Error('Choose a supported text TAB draft.');
  const sheet=payload.textTab;
  if(!exact(sheet,['title','text','tuning','capo',...(sheet?.midi?['midi']:[])]))
    throw Error('Unsupported text TAB draft fields.');
  const {title,text,tuning,capo,midi}=sheet;
  if(typeof title!=='string'||title.length>100||/[\x00-\x1f]/.test(title)||
     typeof text!=='string'||text.length>120000||!text.trim()||new TextEncoder().encode(text).length>120000||
     /[\x00-\x08\x0b-\x0c\x0e-\x1f\ufffd]/.test(text))throw Error('Use a plain UTF-8 TAB up to 120 KB.');
  const choices=tuningChoices(instrument);
  if((tuning!=='auto'&&!choices.some(t=>t.notes===tuning))||typeof capo!=='string'||!/^(auto|[0-9]|1[0-2])$/.test(capo))
    throw Error('Choose a supported tuning and capo.');
  const draft={title,text,tuning,capo};
  if(midi){
    if(!exact(midi,['fileName','base64'])||typeof midi.fileName!=='string'||midi.fileName.length>240||
      /[\\/\x00-\x1f]/.test(midi.fileName)||!/\.midi?$/i.test(midi.fileName)||typeof midi.base64!=='string'||
      !midi.base64.length||midi.base64.length>16*1024*1024||midi.base64.length%4||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(midi.base64))throw Error('Choose a valid MIDI file up to 12 MB.');
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(midi.base64):Uint8Array.from(atob(midi.base64),c=>c.charCodeAt(0));
    validateMidi(bytes);
    draft.midi={name:midi.fileName,bytes};
  }
  return draft;
}
