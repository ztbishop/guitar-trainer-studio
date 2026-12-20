// PDF-first practice adapted from Piano Trainer Studio c86cd29 / 113494a.
// Keep the chosen notation part's layout in the playable file. The fingerprint
// travels with the score through Library and backup without storing a second scan.
import {repairScanOctaves} from './pdf-scan-octaves.js';
import {scanTimingWarning, followScore} from './pdf-generated-scan.js';
import {fingerprint} from './library-store.js';
import {extractMusicXmlFromMxl} from './pdf-mxl.js';
import {notationLayout} from './pdf-audiveris.js';

export function matchingScan(score, hash) {
  if (!hash || !/\.musicxml$/i.test(score?.fileName) || !score.bytes) return null;
  const header=new TextDecoder().decode(score.bytes.subarray(0,128));
  const match=/^<!--GTS-Audiveris-v1 ([0-9a-f]{64}) (single|paired|manual|upper) ([1-9]\d*)-->/.exec(header);
  return match && match[1]===hash ? {layout:match[2],page:Number(match[3])} : null;
}

// OCR may read 104 as "1o4" and export a speed of 1 BPM. Only recover
// a plain quarter-note marking when the numeric prefix agrees with sound.
export function quarterTempo(text,bpm) {
  const raw=text.trim();
  if (!/^\d[0-9oO]{1,2}$/.test(raw) || !/[oO]/.test(raw) || parseInt(raw,10)!==bpm) return null;
  const corrected=Number(raw.replace(/[oO]/g,'0'));
  return corrected>=20 && corrected<=400 ? corrected : null;
}

function timingWarnings(part) {
  const warnings=[scanTimingWarning(part)];
  for (const sound of part.querySelectorAll('sound[tempo]')) {
    const bpm=Number(sound.getAttribute('tempo'));
    if (bpm>=20 && bpm<=400) continue;
    const metronome=sound.parentElement.querySelector('metronome');
    const mark=metronome?.querySelector('per-minute');
    const corrected=mark && metronome.querySelector('beat-unit')?.textContent==='quarter' &&
      !metronome.querySelector('beat-unit-dot') && quarterTempo(mark.textContent,bpm);
    if (corrected) {
      warnings.push('Using '+corrected+' BPM for “'+mark.textContent+'” (scan reported '+bpm+' BPM).');
      sound.setAttribute('tempo',String(corrected));
      mark.textContent=String(corrected);
    } else warnings.push('Unusual tempo of '+bpm+' BPM. Check playback speed.');
  }
  return warnings.filter(Boolean).join(' ');
}

function scanParts(xml) {
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if (doc.querySelector('parsererror') || doc.documentElement.localName!=='score-partwise')
    throw Error('The converter did not return a readable partwise score.');
  const parts=[...doc.querySelectorAll('score-partwise > part')];
  const entries=[...doc.querySelectorAll('part-list > score-part')];
  let layout=parts.length===1 ? 'single' : 'manual';
  if (parts.length===2) {
    try { if (notationLayout(doc).hasTab) layout='paired'; }
    catch {
      // A blank lower part can have inconsistent layout metadata. Only the
      // upper notation is playable. Require independent boxes for that case.
      const upper=parts[0].querySelectorAll('measure'), lower=parts[1].querySelectorAll('measure');
      if (parts[0].querySelector('note > pitch') && !parts[1].querySelector('pitch, unpitched') &&
          upper.length===lower.length && [...upper].every((m,i)=>m.getAttribute('number')===lower[i].getAttribute('number'))) {
        layout='upper';
      }
    }
  }
  if ([...doc.querySelectorAll('attributes > divisions')].some(el=>!(Number(el.textContent)>0)))
    throw Error('Invalid MusicXML timing divisions. Try another converter or a shorter excerpt.');
  const choices=[];
  for (const [index,part] of parts.entries()) {
    const id=part.getAttribute('id'), entry=entries.find(e=>e.getAttribute('id')===id);
    if (!id || !entry || !part.querySelector('note > pitch') || (index && layout==='paired')) continue;
    const clefs=[...part.querySelectorAll('clef > sign')].map(c=>c.textContent.trim());
    // Never feed a duplicate TAB staff to grading. Ambiguous combined voices
    // need correction in Audiveris before they can be opened safely.
    if (clefs.includes('TAB') || clefs.includes('percussion')) continue;
    const title=entry.querySelector('part-name')?.textContent.trim() || 'Part';
    const transpose=part.querySelector('transpose, clef-octave-change');
    const multiStaff=[...part.querySelectorAll('staves')].some(n=>Number(n.textContent)>1);
    choices.push({id,multiStaff,warning:timingWarnings(part),label:(index+1)+' · '+title,lower:!transpose && clefs[0]==='G'});
  }
  if (!choices.length) throw Error('No separate standard-notation part was found. TAB alone cannot supply a practice score.');
  return {doc,choices,layout};
}

function practiceBytes(scan, choice, lower, hash, page) {
  const root=scan.doc.documentElement.cloneNode(true);
  for (const node of root.querySelectorAll('part-list > part-group, part-list > score-part, part')) {
    if (node.localName==='part-group' || node.getAttribute('id')!==choice.id) node.remove();
  }
  if (lower) {
    // Use MusicXML transposition so the written notes stay where they were.
    // Adjust existing transpositions too if the user explicitly requests it.
    const part=root.querySelector('part');
    let attributes=part.querySelector('measure')?.querySelector('attributes');
    if (!attributes) {
      attributes=root.ownerDocument.createElement('attributes');
      part.querySelector('measure').prepend(attributes);
    }
    if (!attributes.querySelector('transpose')) {
      const transpose=root.ownerDocument.createElement('transpose');
      const chromatic=root.ownerDocument.createElement('chromatic');
      chromatic.textContent='0';
      transpose.append(chromatic);
      attributes.append(transpose);
    }
    for (const transpose of part.querySelectorAll('transpose')) {
      const octave=transpose.querySelector('octave-change') || root.ownerDocument.createElement('octave-change');
      octave.textContent=String(Number(octave.textContent || 0)-1);
      if (!octave.parentNode) transpose.append(octave);
    }
  }
  // homr provides no Audiveris page coordinates. Never offer scan reuse for it.
  const marker=hash ? '<!--GTS-Audiveris-v1 '+hash+' '+scan.layout+' '+page+'-->' : '';
  return new TextEncoder().encode(marker+new XMLSerializer().serializeToString(root));
}

// The user confirms the sounding pitch and selected part before any score load.
export async function preparePracticeScore(dialog,pdf,mxl,signal,open,pages,isolated,{engine,label,warning:scanWarning,multiple}) {
  const field=name=>dialog.querySelector('[data-field="'+name+'"]');
  const options=field('practice'), use=field('use'), part=field('part'), octave=field('octave');
  const tuning=field('tuning'), info=field('summary'), progress=field('progress');
  const page=field('start-page'), warning=field('timing-warning');
  page.parentElement.hidden=!multiple || engine!=='audiveris';
  page.max=String(pages);
  page.value='1';
  const audiveris=engine==='audiveris';
  const [xml,hash,{previewPracticeScore}]=await Promise.all([
    audiveris ? extractMusicXmlFromMxl(mxl) : mxl.text(),audiveris ? pdf.arrayBuffer().then(fingerprint) : null,import('./alphatab-host.js')
  ]);
  signal.throwIfAborted();
  const repaired=repairScanOctaves(xml);
  const scan=scanParts(repaired.xml);
  if (isolated && scan.layout==='single') scan.layout='paired';
  part.replaceChildren(...scan.choices.map(c=>new Option(c.label,c.id)));
  part.disabled=scan.choices.length===1;
  tuning.value='off';
  progress.textContent=label+' · '+(isolated ? 'Scanned notation above TAB. ' : '')+
    'Check pitches, rhythm and repeats. Only the selected part will open. '+followScore;
  options.hidden=use.hidden=false;
  use.textContent=multiple?'Open movement as score':'Open practice score';
  let file;
  function preview() {
    use.disabled=true;
    file=null;
    try {
      if (!page.checkValidity()) throw Error('Check the starting PDF page.');
      const choice=scan.choices[part.selectedIndex];
      const octaveHint=choice.multiStaff && octave.value==='lower'
        ? 'For piano, set Sounding pitch to “As recognized” to keep the written octave.' : '';
      warning.textContent=[scanWarning,repaired.warning,choice.warning,octaveHint].filter(Boolean).join(' ');
      warning.hidden=!warning.textContent;
      const bytes=practiceBytes(scan,choice,octave.value==='lower',hash,page.valueAsNumber);
      const result=previewPracticeScore(bytes);
      info.textContent=result.bars+' written measures · '+result.visits+' playback visits · '+result.attacks+' attacks. First sounding notes are '+result.first.join(' + ')+'.'+
        (result.skipped ? ' Playback skips '+result.skipped+(result.skipped===1?' written measure':' written measures')+'. Check the endings.' : '')+
        (scan.layout==='manual' ? ' Mark boxes around this part to align the PDF.' : '');
      file=new File([bytes],mxl.name.replace(/\.(mxl|musicxml)$/i,' - Practice.musicxml'),{type:'application/vnd.recordare.musicxml+xml'});
      use.disabled=false;
    } catch (error) {
      info.textContent='Could not read this part. '+error.message+' Try a different part or correct the export in a score editor.';
    }
  }
  part.onchange=()=>{
    octave.value=scan.choices[part.selectedIndex].lower ? 'lower' : 'original';
    preview();
  };
  page.onchange=octave.onchange=preview;
  use.onclick=async()=>{
    if (!file || signal.aborted || !page.reportValidity()) return;
    use.disabled=true;
    try { await open(file,{tuning:tuning.value,engine}); }
    catch (error) {
      if (!signal.aborted) {info.textContent=error.message;use.disabled=false;}
    }
  };
  part.onchange();
}
