// PDF-first practice adapted from Piano Trainer Studio c86cd29 / 113494a.
// Keep the chosen notation part's layout in the playable file. The fingerprint
// travels with the score through Library and backup without storing a second scan.
import {fingerprint} from './library-store.js';
import {extractMusicXmlFromMxl} from './pdf-mxl.js';
import {notationLayout} from './pdf-audiveris.js';

export function matchingScan(score, hash) {
  if (!hash || !/\.musicxml$/i.test(score?.fileName) || !score.bytes) return null;
  const header=new TextDecoder().decode(score.bytes.subarray(0,128));
  const match=/^<!--GTS-Audiveris-v1 ([0-9a-f]{64}) (single|paired|manual) ([1-9]\d*)-->/.exec(header);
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
  let divisions, meter, previous, jumps=0, tooLong=0;
  for (const bar of part.querySelectorAll('measure')) {
    const number=Number(bar.getAttribute('number'));
    if (previous>0 && number>previous+1) jumps++;
    previous=number;
    const attributes=bar.querySelector('attributes');
    divisions=Number(attributes?.querySelector('divisions')?.textContent) || divisions;
    const time=attributes?.querySelector('time');
    if (time) meter=4*Number(time.querySelector('beats')?.textContent)/Number(time.querySelector('beat-type')?.textContent);
    if (!divisions || bar.getAttribute('implicit')==='yes') continue;
    let clock=0;
    for (const item of bar.children) {
      if (item.localName==='note' && item.querySelector('chord, grace')) continue;
      if (!['backup','forward','note'].includes(item.localName)) continue;
      const length=Number(item.querySelector('duration')?.textContent) || 0;
      clock+=item.localName==='backup' ? -length : length;
      if (clock>(meter || 4)*divisions+.01) {tooLong++;break;}
    }
  }
  const warnings=[];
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
  if (!part.querySelector('time')) warnings.push('No time signature found. Playback assumes 4/4.');
  if (tooLong) warnings.push(tooLong+(tooLong===1?' measure exceeds':' measures exceed')+' the expected length.');
  if (jumps) warnings.push('Check for gaps in the printed measure numbers.');
  return warnings.join(' ');
}

function scanParts(xml) {
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if (doc.querySelector('parsererror') || doc.documentElement.localName!=='score-partwise')
    throw Error('Audiveris did not return a readable partwise score.');
  const parts=[...doc.querySelectorAll('score-partwise > part')];
  const entries=[...doc.querySelectorAll('part-list > score-part')];
  let layout=parts.length===1 ? 'single' : 'manual';
  if (parts.length===2) {
    try { if (notationLayout(doc).hasTab) layout='paired'; }
    catch { /* Separate instrumental parts need their own measure boxes. */ }
  }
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
    choices.push({id,warning:timingWarnings(part),label:(index+1)+' · '+title,lower:!transpose && clefs[0]==='G'});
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
  const marker='<!--GTS-Audiveris-v1 '+hash+' '+scan.layout+' '+page+'-->';
  return new TextEncoder().encode(marker+new XMLSerializer().serializeToString(root));
}

// The user confirms the sounding pitch and selected part before any score load.
export async function preparePracticeScore(dialog,pdf,mxl,signal,open,pages,isolated) {
  const field=name=>dialog.querySelector('[data-field="'+name+'"]');
  const options=field('practice'), use=field('use'), part=field('part'), octave=field('octave');
  const tuning=field('tuning'), info=field('summary'), progress=field('progress');
  const page=field('start-page'), warning=field('timing-warning');
  page.parentElement.hidden=field('movements').parentElement.hidden;
  page.max=String(pages);
  page.value='1';
  const [xml,hash,{previewPracticeScore}]=await Promise.all([
    extractMusicXmlFromMxl(mxl),pdf.arrayBuffer().then(fingerprint),import('./alphatab-host.js')
  ]);
  signal.throwIfAborted();
  const scan=scanParts(xml);
  if (isolated && scan.layout==='single') scan.layout='paired';
  part.replaceChildren(...scan.choices.map(c=>new Option(c.label,c.id)));
  part.disabled=scan.choices.length===1;
  tuning.value='off';
  progress.textContent=(isolated ? 'Scanned notation above TAB. ' : '')+
    'Check the first notes, rhythm and repeats before grading. Only the selected part will open.';
  options.hidden=use.hidden=false;
  use.textContent='Open practice score';
  let file;
  function preview() {
    use.disabled=true;
    file=null;
    try {
      if (!page.checkValidity()) throw Error('Check the starting PDF page.');
      const choice=scan.choices[part.selectedIndex];
      warning.hidden=!choice.warning;
      warning.textContent=choice.warning+' Check the rhythm before grading.';
      const bytes=practiceBytes(scan,choice,octave.value==='lower',hash,page.valueAsNumber);
      const result=previewPracticeScore(bytes);
      info.textContent=result.bars+' written measures · '+result.visits+' playback visits · '+result.attacks+' attacks. First sounding notes are '+result.first.join(' + ')+'.'+
        (result.skipped ? ' Playback skips '+result.skipped+(result.skipped===1?' written measure':' written measures')+'. Check the endings.' : '')+
        (scan.layout==='manual' ? ' Mark boxes around this part to align the PDF.' : '');
      file=new File([bytes],mxl.name.replace(/\.mxl$/i,' - Practice.musicxml'),{type:'application/vnd.recordare.musicxml+xml'});
      use.disabled=false;
    } catch (error) {
      info.textContent='Could not read this part. '+error.message+' Try a different part or correct the MXL in a score editor.';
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
    try { await open(file,{tuning:tuning.value}); }
    catch (error) {
      if (!signal.aborted) {info.textContent=error.message;use.disabled=false;}
    }
  };
  part.onchange();
}
