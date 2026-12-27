import { SCORE_EXTENSIONS } from './library-store.js';
import { isScoreImage, prepareScoreImages } from './score-images.js';
import {validateRecordingFile,validateSoundslice} from './lesson-import-data.js';
import {parseTimingText} from './media-timing-file.js';

export const isTrainerJson = file => /\.json$/i.test(file.name) || (!file.name.includes('.') && file.type==='application/json');
const isPdf = file => /\.pdf$/i.test(file.name) || file.type === 'application/pdf';

// Callers snapshot files before clearing the input or leaving a drop/paste event.
// A regular PDF keeps its original bytes, including any embedded TAB text.
export async function readScoreSelection(files, cleanPdf=false) {
  if (!files.length) return null;
  if (cleanPdf || files.every(isScoreImage)) return prepareScoreImages(files);
  if (files.length !== 1) throw Error('Choose one score or PDF, or select only PNG, JPEG or WebP pages.');
  return files[0];
}

// Recognize a set before dispatching individual files. In particular, a
// MIDI score can have an audio MIME type and must never become the recording.
export function droppedSet(files) {
  const scores=[],pdfs=[],recordings=[],timing=[];
  for(const file of files){
    if(SCORE_EXTENSIONS.test(file.name))scores.push(file);
    else if(isPdf(file))pdfs.push(file);
    else if(/\.(json|txt)$/i.test(file.name))timing.push(file);
    else {
      try{recordings.push(validateRecordingFile(file));}
      catch{ /* Leave unrelated files to the regular score handler. */ }
    }
  }
  if(!recordings.length && !(scores.length && pdfs.length))return null;
  if([scores,pdfs,recordings,timing].some(group=>group.length>1) ||
      scores.length+pdfs.length+recordings.length+timing.length!==files.length)
    throw Error('Drop at most one digital score, one PDF, one recording and one timing file.');
  if(pdfs.length && !scores.length)throw Error('Include a digital score with the PDF or use Scores → PDF → PDF + recording.');
  if(timing.length && !recordings.length)throw Error('Include the matching recording with the timing file.');
  if(files.some(file=>!file.size))throw Error('Choose nonempty files.');
  if(timing[0]?.size>1000000)throw Error('Choose a timing file up to 1 MB.');
  return {score:scores[0],pdf:pdfs[0],recording:recordings[0],timingFiles:timing};
}

// A plain text drop on the score can be TAB. Only take it for Media Sync
// when it contains timing rows. Trainer JSON objects keep their normal route.
async function looksLikeTiming(file){
  if(!file.size || file.size>1000000)return false;
  try{
    validateSoundslice(parseTimingText(await file.text()));
    return true;
  }catch{return false;}
}

export function initScoreDrop(openFiles, canOpen, canReview, currentScore, openSet) {
  const pane = document.getElementById('alphatab-wrapper');
  const notice = document.getElementById('score-drop-notice');
  let noticeTimer;
  const hasFiles = event => event.dataTransfer?.types.includes('Files');
  const inPane = target => target instanceof Node && pane.contains(target);
  const reviewAllowed = () => canReview() && !document.querySelector('dialog[open]');
  function showHint(message) {
    clearTimeout(noticeTimer);
    notice.textContent = message;
    notice.classList.toggle('is-visible', Boolean(message));
    if (message) noticeTimer = setTimeout(() => showHint(''), 5000);
  }

  document.addEventListener('dragover', event => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    pane.classList.toggle('score-drop-active', inPane(event.target) && canOpen());
  });
  pane.addEventListener('dragleave', event => {
    if (!inPane(event.relatedTarget)) pane.classList.remove('score-drop-active');
  });
  let dropRequest=0;
  document.addEventListener('drop', async event => {
    if (event.defaultPrevented || !hasFiles(event)) return;
    event.preventDefault();
    pane.classList.remove('score-drop-active');
    const files = Array.from(event.dataTransfer.files);
    const directory = Array.from(event.dataTransfer.items).some(item => item.webkitGetAsEntry?.()?.isDirectory);
    const request=++dropRequest;
    if (directory || !files.length) return showHint('Drop one score file or one or more image pages.');
    if(!reviewAllowed())return;
    const panel=event.target.closest?.('#media-editor,#media-popup,#media-player-panel');
    const score=currentScore(),single=files.length===1?files[0]:null;
    try{
      // Route the PDF before Media Sync can interpret a single file as timing.
      if(single && isPdf(single)){
        showHint('');
        if(score)return await openSet({pdf:single},showHint);
        if(inPane(event.target) && canOpen())return void openFiles(files);
        return showHint('Drop the PDF in the empty notation area or use Scores → Open File.');
      }
      let set=droppedSet(files);
      // Before replacing a score or recording, reject unrelated TAB or
      // library data. Score length and duration checks belong to review.
      if(set?.timingFiles.length){
        const valid=await looksLikeTiming(set.timingFiles[0]);
        if(request!==dropRequest || score!==currentScore() || !reviewAllowed())return;
        if(!valid)return showHint('Choose a valid timing file with this recording. Drop TAB or Trainer JSON separately.');
      }
      if(!set && (panel || single && /\.timesync\.(json|txt)$/i.test(single.name)))set={timingFiles:files};
      if(!set && score && single && /\.(json|txt)$/i.test(single.name)){
        const timing=await looksLikeTiming(single);
        if(request!==dropRequest || score!==currentScore() || !reviewAllowed())return;
        if(timing)set={timingFiles:files};
      }
      if(set){
        if(!set.score && !score)return showHint('Open a score first or drop it with the recording.');
        showHint('');
        await openSet(set,showHint);
        return;
      }
    }catch(error){return showHint(error.message);}
    if (files.every(isScoreImage)) {
      if (!inPane(event.target) && !event.target.closest?.('#pdf-view')) return showHint('Drop image pages on the score or PDF.');
      showHint('');
      return void openFiles(files);
    }
    if (files.some(file=>/\.txt$/i.test(file.name))) {
      if (!inPane(event.target) && !event.target.closest?.('#pdf-view')) return showHint('Drop a text TAB on the score or open it from Scores.');
      showHint('');
      return void openFiles(files);
    }
    if (files.some(isTrainerJson)) {
      if (!files.every(isTrainerJson)) return showHint('Drop Trainer JSON files separately from music, PDFs and images.');
      if (!canOpen()) return showHint('Use Scores → Open File to choose another score.');
      if (!inPane(event.target)) return showHint('Drop the file in the empty notation area.');
      showHint('');
      return void openFiles(files);
    }
    if (files.length !== 1) return showHint('Drop one score file, a .txt TAB with optional MIDI, or a set of image pages.');
    const file = files[0];
    if (!SCORE_EXTENSIONS.test(file.name)) {
      if (/^(audio|video)\//.test(file.type) || /\.(mp3|wav|ogg|m4a|mp4|webm)$/i.test(file.name)) {
        return showHint('Choose a nonempty audio or video file.');
      }
      return showHint('Choose a Guitar Pro, MusicXML or MIDI score, or a .txt guitar TAB.');
    }
    if (!canOpen()) return showHint('Use Scores → Open File to choose another score.');
    if (!inPane(event.target)) return showHint('Drop the file in the empty notation area.');
    showHint('');
    void openFiles(files);
  });
  document.addEventListener('paste', event => {
    if (event.defaultPrevented || !reviewAllowed() || event.target.isContentEditable ||
        event.target.closest?.('input, textarea, select, [role="textbox"]')) return;
    const files = Array.from(event.clipboardData?.files ?? []);
    if (!files.length || !files.every(isScoreImage)) return;
    event.preventDefault();
    showHint('');
    void openFiles(files);
  });
}
