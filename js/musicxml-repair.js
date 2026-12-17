// Reconcile source XML before native import: notation owns rhythms, ties and
// visibility; tab supplies fingering. No renderer, MIDI or grading calls.
import {additionalNavigation} from './musicxml-navigation.js';

const children=(node,name)=>[...node.children].filter(child=>child.localName===name);
const child=(node,name)=>children(node,name)[0];
const value=(node,name,fallback=0)=>Number(child(node,name)?.textContent ?? fallback);
const tones={C:0,D:2,E:4,F:5,G:7,A:9,B:11};

export function describeMusicXmlPart(part,{skipGrace=false}={}) {
  let divisions=1,transpose=0,fifths=0;
  return children(part,'measure').flatMap((measure,bar)=>{
    let cursor=0,lastStart=0,voice='1';const notes=[];
    for(const node of measure.children) {
      if(node.localName==='attributes') {
        divisions=value(node,'divisions',divisions);
        const key=child(node,'key');
        if(key)fifths=value(key,'fifths');
        const trans=child(node,'transpose');
        if(trans)transpose=value(trans,'chromatic')+12*value(trans,'octave-change');
      } else if(node.localName==='backup')cursor-=value(node,'duration')/divisions;
      else if(node.localName==='forward')cursor+=value(node,'duration')/divisions;
      else if(node.localName==='note') {
        if(child(node,'grace')) {
          if(skipGrace)continue;
          throw new Error('Pairing cannot safely reconcile grace notes in this score.');
        }
        const chord=Boolean(child(node,'chord')),start=chord?lastStart:cursor;
        voice=child(node,'voice')?.textContent || (chord?voice:'1');
        if(!chord){lastStart=start;cursor+=value(node,'duration')/divisions;}
        const pitch=child(node,'pitch');
        if(pitch)notes.push({node,bar,start,voice,fifths,duration:value(node,'duration')/divisions,pitch:12*(value(pitch,'octave')+1)+tones[child(pitch,'step')?.textContent]+value(pitch,'alter')+transpose,
          stop:[...node.querySelectorAll('tie, tied')].some(t=>t.getAttribute('type')==='stop'),
          begin:[...node.querySelectorAll('tie, tied')].some(t=>t.getAttribute('type')==='start')});
      }
    }
    return notes;
  });
}

// alphaTab defaults MusicXML trills to a whole step and applies the mark
// to an entire chord. Keep the printed neighbor on the marked pitch only.
function trillStep(note,mark) {
  const offset=mark.getAttribute('trill-step');
  if (offset) return ({half:1,whole:2,unison:0})[offset];
  const pitch=child(note.node,'pitch'), step=child(pitch,'step')?.textContent;
  const next='DEFGABC'['CDEFGAB'.indexOf(step)];
  const accidental=mark.parentElement.querySelector('accidental-mark:not([placement="below"])')?.textContent.trim();
  const order=note.fifths>0 ? 'FCGDAEB' : 'BEADGCF';
  const alter=accidental ? ({sharp:1,flat:-1,natural:0,'double-sharp':2,'flat-flat':-2})[accidental]
    : order.slice(0,Math.abs(note.fifths)).includes(next) ? Math.sign(note.fifths) : 0;
  return tones[next]+(next==='C'?12:0)+alter-tones[step]-value(pitch,'alter');
}

// Prefer explicit playback instructions. Only a few complete written
// commands and unambiguous barline conventions qualify as alternatives.
export function readXmlPlayback(root) {
  if (root.localName!=='score-partwise' || root.querySelector('repeat[times]')) return;
  const parts=children(root,'part');
  const endings=root.querySelectorAll('barline > ending');
  const sounds=root.querySelectorAll('sound[segno],sound[coda],sound[tocoda],sound[fine],sound[dacapo],sound[dalsegno]');
  const extra=additionalNavigation(root,parts,sounds);
  if (extra) return extra;
  if (parts.length!==1) return;
  if (!sounds.length) {
    if (!endings.length) return;
    // Distinguish two independent ending pairs from one continuous group.
    const labels=Array.from(endings,e=>e.getAttribute('number')+':'+e.getAttribute('type'));
    return {paired:labels.join(',')===Array(2).fill('1:start,1:stop,2:start,2:discontinue').join(',')};
  }
  if (endings.length) return;
  const bars=children(parts[0],'measure'), marks={};
  for (const sound of sounds) {
    const node=sound.parentElement, bar=node.parentElement, index=bars.indexOf(bar);
    if (index<0 || node.localName!=='direction' || node.querySelector('offset') ||
        sound.hasAttribute('time-only') || sound.hasAttribute('offset')) return;
    const keys=['segno','coda','tocoda','fine','dacapo','dalsegno'].filter(k=>sound.hasAttribute(k));
    if (keys.length!==1 || marks[keys[0]]) return;
    const key=keys[0], id=sound.getAttribute(key).trim();
    const notes=children(bar,'note');
    if (!id || !notes.length) return;
    const target=key==='segno' || key==='coda';
    const items=Array.from(bar.children), at=items.indexOf(node);
    if (target ? at>=items.indexOf(notes[0]) : at<=items.indexOf(notes.at(-1))) return;
    marks[key]={index,id};
  }
  const {dacapo,dalsegno,segno,tocoda,coda,fine}=marks, jump=dacapo || dalsegno;
  if (!jump || (dacapo ? dacapo.id!=='yes' || dalsegno || segno : dalsegno.id!==segno?.id)) return;
  if (fine ? fine.id!=='yes' || tocoda || coda :
      !tocoda || tocoda.id!==coda?.id || coda.index<=jump.index) return;
  const stop=fine || tocoda;
  if (stop.index<(segno?.index ?? 0) || stop.index>=jump.index) return;
  return {jump:jump.index,segno:segno?.index,fine:fine?.index,tocoda:tocoda?.index,coda:coda?.index};
}

export function readXmlTrills(root) {
  if (root?.localName!=='score-partwise' || !root.querySelector('trill-mark')) return;
  const trills=[];
  for (const [track,part] of children(root,'part').entries()) {
    if (!part.querySelector('trill-mark')) continue;
    for (const n of describeMusicXmlPart(part,{skipGrace:true})) {
      const mark=n.node.querySelector('ornaments > trill-mark');
      if (!mark || n.node.getAttribute('print-object')==='no' || child(n.node,'cue') ||
          child(n.node,'notehead')?.textContent.trim()==='none') continue;
      const step=trillStep(n,mark);
      if (Number.isInteger(step) && step>0) trills.push({
        track,staff:value(n.node,'staff',1)-1,bar:n.bar,start:n.start,pitch:n.pitch,neighbor:n.pitch+step
      });
    }
  }
  return trills;
}

// Tie stops can precede their starts in document order when a backup changes
// voice. Match written time and pitch, never the order of the XML elements.
// A native note must still corroborate each endpoint on the performed visit.
export function readCrossVoiceTies(root) {
  if (root?.localName!=='score-partwise' || !root.querySelector('tie[type="stop"], tied[type="stop"]')) return [];
  const result=[], parts=children(root,'part');
  const ids=children(child(root,'part-list') ?? root,'score-part').map(p=>p.getAttribute('id'));
  if (parts.length!==ids.length || new Set(ids).size!==ids.length) return [];
  for (const [track,part] of parts.entries()) {
    if (!ids[track] || ids[track]!==part.getAttribute('id')) continue;
    const groups=new Map();
    for (const n of describeMusicXmlPart(part,{skipGrace:true})) {
      const el=n.node;
      if (el.getAttribute('print-object')==='no' || child(el,'cue') ||
          child(el,'notehead')?.textContent.trim()==='none') continue;
      n.staff=value(el,'staff',1)-1;
      const key=[n.bar,n.staff,n.pitch].join(':');
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(n);
    }
    for (const notes of groups.values()) for (const stop of notes) {
      if (!stop.stop || !stop.voice || !(stop.start>=0 && stop.duration>0)) continue;
      const origins=stop.start===0 ? groups.get([stop.bar-1,stop.staff,stop.pitch].join(':')) : notes;
      if (!origins) continue;
      const adjacent=origins.filter(n=>stop.start===0 ? n.begin : Math.abs(n.start+n.duration-stop.start)<1e-8);
      if (adjacent.length!==1) continue;
      const start=adjacent[0];
      if (!start.begin || !(start.start>=0 && start.duration>0) || !start.voice || start.voice===stop.voice) continue;
      // Unisons, alternative endings marked with time-only and conflicting
      // tie numbers need more evidence than these two written positions.
      const ambiguous=(n,group)=>group.some(other=>n!==other && Math.abs(n.start-other.start)<1e-8) ||
        n.node.querySelector('tie[time-only]');
      if (ambiguous(start,origins) || ambiguous(stop,notes)) continue;
      const number=(n,type)=>n.node.querySelector('tied[type="'+type+'"]')?.getAttribute('number') ?? '1';
      if (number(start,'start')!==number(stop,'stop')) continue;
      const endpoint=n=>({bar:n.bar,start:n.start,duration:n.duration});
      result.push({track,staff:stop.staff,pitch:stop.pitch,from:endpoint(start),to:endpoint(stop)});
    }
  }
  return result;
}

// Some MusicXML parts write the same music twice, once as ordinary notes
// and again with explicit string/fret positions. Keep only exact, unique
// pairs, retaining unisons on distinct strings.
export function readTabDoublings(root) {
  if (root?.localName!=='score-partwise' || !root.querySelector('staff-details')) return [];
  const ids=children(child(root,'part-list') ?? root,'score-part').map(p=>p.getAttribute('id'));
  const parts=children(root,'part'), pairs=[];
  if (parts.length!==ids.length || new Set(ids).size!==ids.length) return pairs;
  for (const [track,part] of parts.entries()) {
    if (!ids[track] || ids[track]!==part.getAttribute('id')) continue;
    const details=part.querySelector('staff-details[number="2"]');
    if (!details || value(details,'staff-lines')!==6 || children(details,'staff-tuning').length!==6 ||
        part.querySelector('staves')?.textContent.trim()!=='2' ||
        part.querySelectorAll('staff-details[number="2"]').length!==1 ||
        !(child(details,'staff-type')?.textContent.trim()==='alternate' ||
          part.querySelector('clef[number="2"] > sign')?.textContent.trim()==='TAB')) continue;
    const groups=new Map();
    for (const n of describeMusicXmlPart(part,{skipGrace:true})) {
      const el=n.node;
      if (el.getAttribute('print-object')==='no' || child(el,'cue') ||
          child(el,'notehead')?.textContent.trim()==='none' || el.querySelector('harmonic, bend') ||
          !(n.start>=-1e-8 && n.duration>0 && Number.isInteger(n.pitch) && n.pitch>=0 && n.pitch<=127)) continue;
      // Tuplets preceding a backup can leave a fractional rounding residue.
      const key=[n.bar,Math.round(n.start*1e8),n.duration,n.pitch].join(':');
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(n);
    }
    for (const notes of groups.values()) {
      const staff=notes.filter(n=>value(n.node,'staff',1)===1);
      const tab=notes.filter(n=>value(n.node,'staff')===2);
      if (!staff.length || staff.length!==tab.length || notes.length!==staff.length*2 ||
          notes.some(n=>n.stop!==staff[0].stop || n.begin!==staff[0].begin)) continue;
      const positions=tab.map(n=>{
        const tech=n.node.querySelector('notations > technical');
        if (!tech || !child(tech,'fret')?.textContent.trim()) return;
        const string=value(tech,'string'),fret=value(tech,'fret');
        if (!Number.isInteger(string) || string<1 || string>6 || !Number.isInteger(fret) || fret<0) return;
        const line=details.querySelector('staff-tuning[line="'+(7-string)+'"]');
        if (!line) return;
        const open=12*(value(line,'tuning-octave')+1)+tones[child(line,'tuning-step')?.textContent]+value(line,'tuning-alter');
        if (Number.isInteger(open)) return {string,fret,open};
      });
      if (positions.some(p=>!p) || new Set(positions.map(p=>p.string)).size!==positions.length) continue;
      const {bar,start,duration,pitch}=staff[0];
      pairs.push({track,bar,start,duration,pitch,positions});
    }
  }
  return pairs;
}

export function rebuildPairedMusicXml(document,pairs) {
  const copy=document.cloneNode(true),parts=children(copy.documentElement,'part');
  // Resolve original indices before any native tracks are removed/reindexed.
  for(const {notation,tab} of pairs) {
    const source=parts[notation.index],target=parts[tab.index];
    const replacement=source.cloneNode(true);replacement.setAttribute('id',target.getAttribute('id'));
    const sourceNotes=describeMusicXmlPart(replacement),tabNotes=describeMusicXmlPart(target);
    if(sourceNotes.length!==tabNotes.length)throw new Error('The paired parts have different note counts.');
    const available=new Map();
    for(const note of tabNotes) {
      const key=`${note.bar}:${note.start}:${note.pitch}`;
      const bucket=available.get(key)||[];bucket.push(note);available.set(key,bucket);
    }
    const held=new Map();let tieNumber=1;
    for(const note of sourceNotes) {
      const bucket=available.get(`${note.bar}:${note.start}:${note.pitch}`);
      if(bucket?.length>1)throw new Error(`Ambiguous same-pitch fingering in measure ${note.bar+1}.`);
      const match=bucket?.shift();
      if(!match)throw new Error(`The parts cannot be safely paired in measure ${note.bar+1}.`);
      const technical=match.node.querySelector('notations > technical');
      if(!technical || !child(technical,'string') || !child(technical,'fret'))throw new Error(`Missing fingering in measure ${note.bar+1}.`);
      const tieKey=`${note.voice}:${note.pitch}`;
      const chain=note.stop?held.get(tieKey):{fingering:technical,number:String(tieNumber++)};
      if(!chain)throw new Error(`Unresolved sustained note in measure ${note.bar+1}.`);
      if(note.begin)held.set(tieKey,chain);else held.delete(tieKey);
      // Pitched instrument references trigger alphaTab's percussion articulation
      // path. The part header still supplies the guitar playback instrument.
      for(const instrument of children(note.node,'instrument'))instrument.remove();
      let notations=child(note.node,'notations');
      if(!notations){notations=copy.createElement('notations');note.node.append(notations);}
      for(const existing of children(notations,'technical'))existing.remove();
      notations.append(chain.fingering.cloneNode(true));
      // Explicit tie IDs avoid the native importer's pitch lookup comparing an
      // already transposed origin with a not-yet-transposed destination.
      for(const tied of children(notations,'tied'))tied.remove();
      for(const type of [...(note.stop?['stop']:[]),...(note.begin?['start']:[])]){
        const tied=copy.createElement('tied');tied.setAttribute('type',type);tied.setAttribute('number',chain.number);notations.append(tied);
      }
    }
    // Retain the tab's tuning and clef; all musical timing/visibility stays with
    // the notation source, including separate voices in the ending measures.
    for(const attributes of replacement.querySelectorAll('attributes')) {
      for(const details of children(attributes,'staff-details'))details.remove();
      for(const clef of children(attributes,'clef'))clef.remove();
    }
    const firstAttributes=replacement.querySelector('measure > attributes');
    const tabAttributes=target.querySelector('measure > attributes');
    if(!firstAttributes || !tabAttributes)throw new Error('Missing guitar staff attributes.');
    for(const node of tabAttributes.children)if(['clef','staff-details'].includes(node.localName))firstAttributes.append(node.cloneNode(true));
    target.replaceWith(replacement);
  }
  return copy;
}
