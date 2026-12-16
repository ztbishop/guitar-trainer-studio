// Read-only preflight. Never change the original file, the player's current
// session, or a saved score's identity to make an import succeed.
import {readGpxNotation} from './gp-cues.js';
import {listZipEntries,extractZipEntryText} from './pdf-mxl.js';

export const REVIEW_KEY='gts.stockReview.v1';
export const REVIEW_FORMAT='guitar-trainer-reader-review';
const digest=/^[a-f0-9]{64}$/;
const integer=(v,max)=>Number.isSafeInteger(v)&&v>0&&v<=max;
const maxRows=5000;
let buildHash=null;
export function setReaderHash(hash){buildHash=hash;}
export function readerHash(){return buildHash;}

export async function readGpif(bytes){
  if(bytes[0]!==80 || bytes[1]!==75 || bytes[2]!==3 || bytes[3]!==4)return readGpxNotation(bytes);
  const buffer=bytes.byteOffset || bytes.byteLength!==bytes.buffer.byteLength ?
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) : bytes.buffer;
  const entries=listZipEntries(buffer).filter(e=>/(^|[\\/])score\.gpif$/i.test(e.fileName));
  if(!entries.length)return null;
  if(entries.length!==1)throw Error('The archive contains multiple GP scores. Open a single score instead.');
  const xml=await extractZipEntryText(buffer,entries[0]);
  if(!xml.trim() || xml.includes('\0'))throw Error('The GP score could not be checked. Keep the original file.');
  return xml;
}

export function legacyFields(xml){
  if(!xml)return [];
  // GP properties and custom elements only. A song lyric or title mentioning
  // a field is not a property. Decode numeric XML references in field names.
  const fields=new Set();
  const plain=xml.replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/g,'');
  for(const match of plain.matchAll(/<(Gts[\w.-]+)\b|<Property\b[^>]*?\bname\s*=\s*["']([^"']+)["']/gi)){
    const name=(match[1]||match[2]).replace(/&#(x[\da-f]+|\d+);/gi,(_,n)=>
      String.fromCharCode(parseInt(n[0].toLowerCase()==='x'?n.slice(1):n,n[0].toLowerCase()==='x'?16:10)));
    if(/^gts/i.test(name))fields.add(name);
  }
  return [...fields];
}

const known=new Set(['GtsSourceArticulation','GtsTappedHarmonicTicks','GtsTiedBend','GtsWrittenVibrato',
  'GtsFallingTie','GtsSlidePlayback','GtsPerformedBarTicks','GtsFineBendMidpoint',
  'GtsGhostReleaseAtBeatEnd','GtsRepeatTieRelease','GtsPinchHarmonicSemitones']);

export const unrecognizedFields=fields=>fields.some(f=>!known.has(f));

export function validateReview(data,reader=buildHash){
  if(data?.format!==REVIEW_FORMAT||data.version!==1||!digest.test(reader)||data.reader!==reader||
      !Array.isArray(data.scores)||data.scores.length>maxRows)throw Error('Choose a compatibility report for the installed reader.');
  const seen=new Set();
  const scores=data.scores.map(({hash,status,alternate,pulse})=>{
    const invalid=()=>{throw Error('Invalid or duplicate score in the compatibility report.');};
    if(typeof hash!=='string'||!digest.test(hash)||seen.has(hash)||!['same','changed','review'].includes(status))invalid();
    seen.add(hash);
    if(alternate!==undefined&&(typeof alternate!=='string'||!digest.test(alternate)||alternate===hash||status==='same'))invalid();
    const row={hash,status};
    if(alternate)row.alternate=alternate;
    if(pulse){
      if(status!=='same'||!Array.isArray(pulse.bars)||!pulse.bars.length||pulse.bars.length>500||
         !Array.isArray(pulse.remove)||pulse.remove.length>5000)invalid();
      const bars=pulse.bars.map(b=>{
        if(!Array.isArray(b)||b.length!==5||!integer(b[0],100000)||
           ![b[1],b[3]].every(n=>integer(n,128))||![b[2],b[4]].every(n=>[1,2,4,8,16,32,64,128].includes(n)))invalid();
        return b;
      });
      if(new Set(bars.map(b=>b[0])).size!==bars.length||pulse.remove.some((n,i)=>
        !integer(n,2147483647)||(i&&n<=pulse.remove[i-1])))invalid();
      row.pulse={bars,remove:pulse.remove};
    }
    return row;
  });
  for(const row of scores)if(row.alternate&&!scores.some(x=>x.hash===row.alternate&&x.status==='same'))
    throw Error('Missing checked score for an alternative.');
  return {format:REVIEW_FORMAT,version:1,reader,scores};
}

export function storedReview(){
  let text;
  try{text=globalThis.localStorage?.getItem(REVIEW_KEY);}catch{return null;}
  if(!text)return null;
  try{
    const stored=JSON.parse(text);
    if(stored.reader===buildHash)return validateReview(stored);
    // When the package changes, approvals and pulse data expire. Keep
    // previously identified risks on hold, without blocking unrelated songs.
    const previous=validateReview(stored,stored.reader);
    return {scores:previous.scores.map(({hash})=>({hash,status:'review'}))};
  }
  catch{throw Error('The saved compatibility report needs review. Replace or remove it in Library backup & restore before opening another score.');}
}

export function classifyScore(hash,xml,report){
  const row=report?.scores.find(x=>x.hash===hash);
  const fields=legacyFields(xml);
  if(unrecognizedFields(fields))return {hash,status:'review',fields};
  if(row?.status==='same')return row;
  if(fields.length||row)return {hash,status:row?.status||'review',alternate:row?.alternate,fields};
  return {hash,status:'unknown'};
}

export function checkScoreCompatibility(hash,xml){
  const info=classifyScore(hash,xml,storedReview());
  if(info.status==='unknown'||info.status==='same')return info;
  const why=info.status==='changed'?'This score plays or grades differently with this reader.':
    'This file needs a compatibility check before practice.';
  const next=info.alternate?' Open the separately verified copy (SHA-256 starts '+info.alternate.slice(0,12)+').':
    ' Use the original Trainer or open a separately verified copy.';
  throw Error(why+next+' The original and its practice history are unchanged.');
}

// A verified alternate can spell a short or extended bar using a different
// meter. Keep the written score intact. Only the click track and count-in
// use the separately verified pulse, never the grading or recording clock.
export function countInView(score,info){
  if(!info?.pulse)return score;
  const masterBars=score.masterBars.slice();
  for(const [number,top,bottom,writtenTop,writtenBottom] of info.pulse.bars){
    const bar=masterBars[number-1];
    if(bar?.timeSignatureNumerator!==writtenTop||bar?.timeSignatureDenominator!==writtenBottom)
      throw Error('The score meter does not match its reviewed pulse.');
    masterBars[number-1]={timeSignatureNumerator:top,timeSignatureDenominator:bottom};
  }
  return {tempo:score.tempo,masterBars};
}

export function applyReviewedPulses(file,info,metronome){
  if(!info?.pulse?.remove.length)return;
  const remove=new Set(info.pulse.remove);
  const keep=e=>e.type!==metronome||!remove.has(e.tick-(file.tickShift||0));
  for(const track of file.tracks){
    const events=track.events;
    if(!events.some(e=>!keep(e)))continue;
    // Keep the event array and MIDI track identities intact.
    let dest=0;
    for(const event of events)if(keep(event))events[dest++]=event;
    events.length=dest;
  }
}
