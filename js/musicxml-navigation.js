// Conservative MusicXML navigation cases beyond a single, inline sound
// instruction. Return score positions only. The host verifies the reader's
// corresponding signs before applying changes during MIDI generation.
const keys=['segno','coda','tocoda','fine','dacapo','dalsegno'];
const measures=part=>Array.from(part.children).filter(e=>e.localName==='measure');

function edge(node) {
  const bar=node.parentElement;
  if (bar?.localName!=='measure' || node.querySelector('offset') ||
      node.hasAttribute('offset') || node.hasAttribute('time-only')) return;
  const items=Array.from(bar.children);
  const notes=items.filter(e=>['note','forward','backup'].includes(e.localName));
  if (!notes.length) return;
  if (items.indexOf(node)<items.indexOf(notes[0])) return 'start';
  if (items.indexOf(node)>items.indexOf(notes.at(-1))) return 'end';
}

// Printed instructions without sound attributes. Only complete commands
// at barlines qualify. Keep prose, offsets and competing signs native.
function writtenJump(root,bars) {
  if (root.querySelector('repeat,ending,barline > segno,barline > coda,measure > backup,measure > forward')) return;
  const commands=[];
  for (const dir of root.querySelectorAll('direction')) {
    const words=Array.from(dir.querySelectorAll('direction-type > words'),w=>w.textContent).join('')
      .trim().replace(/\s+/g,' ').toLowerCase();
    const signs=dir.querySelectorAll('direction-type > segno,direction-type > coda');
    if (!signs.length && !/\b(?:fine|coda|segno|da capo|dal segno|d\.\s*[cs]\.)/i.test(words)) continue;
    const key=signs[0]?.localName || words;
    const index=bars.indexOf(dir.parentElement);
    if (index<0 || signs.length>1 || (words && signs.length) ||
        edge(dir)!==(signs.length?'start':'end') || dir.querySelector('sound[time-only]')) return;
    commands.push({key,index});
  }
  const pattern=commands.map(c=>c.key).join('|');
  if (pattern==='da capo' && commands[0].index===bars.length-1 && bars.length>1)
    return {jump:commands[0].index,written:true};
  if (pattern==='fine|d.c. al fine' && commands[0].index<commands[1].index)
    return {fine:commands[0].index,jump:commands[1].index,written:true};
  if (pattern==='segno|to coda|d.s. al coda|coda') {
    const [segno,tocoda,jump,coda]=commands.map(c=>c.index);
    if (segno<=tocoda && tocoda<jump && jump<coda) return {segno,tocoda,jump,coda,written:true};
  }
}

// When each sung note has the same complete, numbered set of verses,
// an otherwise unqualified repeat can supply one pass per verse. Decline
// partial lyrics, translations, parallel voices and explicit repeat counts.
function stanzaRepeat(root,bars) {
  const repeats=root.querySelectorAll('barline > repeat');
  if (repeats.length!==1 || repeats[0].getAttribute('direction')!=='backward' ||
      root.querySelector('ending,backup,forward,chord,grace,segno,coda,direction-type > words,lyric[name],lyric[time-only]')) return;
  const last=bars.indexOf(repeats[0].parentElement.parentElement);
  if (last<1) return;
  let count,voice;
  for (const bar of bars.slice(0,last+1)) {
    const notes=Array.from(bar.querySelectorAll('note')).filter(n=>!n.querySelector('rest'));
    if (!notes.length) return;
    for (const note of notes) {
      const rows=Array.from(note.querySelectorAll('lyric'));
      const v=note.querySelector('voice')?.textContent.trim() ?? '1';
      count??=rows.length;
      voice??=v;
      if (count<3 || count>8 || rows.length!==count || voice!==v ||
          rows.some((row,i)=>row.getAttribute('number')!==String(i+1) || !row.querySelector('text')?.textContent.trim() ||
            row.hasAttribute('xml:lang') || row.querySelector('text').hasAttribute('xml:lang'))) return;
    }
  }
  return {stanzas:count,last};
}

function soundMarks(parts,sounds) {
  const marks=[];
  for (const sound of sounds) {
    const node=sound.parentElement.localName==='direction'?sound.parentElement:sound;
    const bar=node.parentElement;
    const side=edge(node);
    const attrs=keys.filter(k=>sound.hasAttribute(k));
    if (!side || attrs.length!==1 || sound.hasAttribute('time-only') || sound.hasAttribute('offset') ||
        !parts.includes(bar.parentElement)) return;
    const key=attrs[0], id=sound.getAttribute(key).trim();
    if (!id || (['fine','dacapo'].includes(key) && id!=='yes')) return;
    marks.push({index:measures(bar.parentElement).indexOf(bar),key,id,side});
  }
  return marks;
}

// A sound at the start of a measure can mean "leave the previous bar".
// Conversely a Segno after a complete final beat targets the next bar.
function boundaryCoda(root,parts,bars,marks) {
  if (marks.length!==4 || parts.length>2 || parts.some(p=>measures(p).length!==bars.length)) return;
  const {segno,tocoda,dalsegno,coda}=Object.fromEntries(marks.map(m=>[m.key,m]));
  if (!segno || !tocoda || segno.id!==dalsegno?.id || tocoda.id!==coda?.id ||
      tocoda.side!=='start' || coda.side!=='start') return;
  if (segno.side==='end') {
    if (parts.length!==1 || dalsegno.side!=='end' || root.querySelector('repeat,ending,backup,forward')) return;
    const m=bars[segno.index];
    const times=root.querySelectorAll('attributes > time'), divisions=root.querySelectorAll('attributes > divisions');
    if (times.length!==1 || divisions.length!==1 || m.getAttribute('implicit')==='yes') return;
    const ticks=Number(divisions[0].textContent)*4*Number(times[0].querySelector('beats')?.textContent)/
      Number(times[0].querySelector('beat-type')?.textContent);
    const written=Array.from(m.querySelectorAll('note')).reduce((sum,n)=>sum+
      (n.querySelector('chord,grace')?0:Number(n.querySelector('duration')?.textContent)),0);
    if (!(ticks>0) || written!==ticks) return;
  } else if (dalsegno.side!=='start' || dalsegno.index!==coda.index) return;
  const target=segno.index+Number(segno.side==='end'), stop=tocoda.index-1;
  const jump=dalsegno.index-Number(dalsegno.side==='start');
  if (target<=stop && stop<jump && jump<coda.index)
    return {original:marks,segno:target,tocoda:stop,jump,coda:coda.index};
}

// Only accept complete movements numbered 1..N. A pickup, missing number,
// mixed sequence or any time-qualified direction keeps stock playback.
function movements(bars,marks) {
  const sections=[];
  for (const [i,bar] of bars.entries()) {
    if (bar.getAttribute('number')==='1') sections.push({from:i,length:0,marks:[]});
    const section=sections.at(-1);
    if (!section || bar.getAttribute('number')!==String(++section.length)) return;
  }
  if (sections.length<2 || sections.some(s=>s.length<2)) return;
  for (const mark of marks) {
    if (mark.side!==(['coda','segno'].includes(mark.key)?'start':'end')) return;
    const section=sections.find(s=>s.from<=mark.index && mark.index<s.from+s.length);
    section.marks.push(mark);
  }
  return {sections,original:marks};
}

export function additionalNavigation(root,parts,sounds) {
  if (!parts.length || root.querySelector('repeat[times],repeat[after-jump],sound[forward-repeat],sound[time-only]')) return;
  const bars=measures(parts[0]);
  if (!sounds.length) return parts.length===1 ? writtenJump(root,bars) ?? stanzaRepeat(root,bars) : undefined;
  const marks=soundMarks(parts,sounds);
  if (!marks) return;
  if (parts.length===1 && bars.slice(1).some(m=>m.getAttribute('number')==='1')) return movements(bars,marks);
  return boundaryCoda(root,parts,bars,marks);
}
