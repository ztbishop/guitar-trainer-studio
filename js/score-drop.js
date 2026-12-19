import { SCORE_EXTENSIONS } from './library-store.js';
import { isScoreImage, prepareScoreImages } from './score-images.js';

export const isTrainerJson = file => /\.json$/i.test(file.name) || (!file.name.includes('.') && file.type==='application/json');

// Callers snapshot files before clearing the input or leaving a drop/paste event.
// A regular PDF keeps its original bytes, including any embedded TAB text.
export async function readScoreSelection(files, cleanPdf=false) {
  if (!files.length) return null;
  if (cleanPdf || files.every(isScoreImage)) return prepareScoreImages(files);
  if (files.length !== 1) throw Error('Choose one score or PDF, or select only PNG, JPEG or WebP pages.');
  return files[0];
}

export function initScoreDrop(openFiles, canOpen, canReview) {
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
  document.addEventListener('drop', event => {
    if (event.defaultPrevented || !hasFiles(event)) return;
    event.preventDefault();
    pane.classList.remove('score-drop-active');
    const files = Array.from(event.dataTransfer.files);
    const directory = Array.from(event.dataTransfer.items).some(item => item.webkitGetAsEntry?.()?.isDirectory);
    if (directory || !files.length) return showHint('Drop one score file or one or more image pages.');
    if (files.every(isScoreImage)) {
      if (!reviewAllowed()) return;
      if (!inPane(event.target) && !event.target.closest?.('#pdf-view')) return showHint('Drop image pages on the score or PDF.');
      showHint('');
      return void openFiles(files);
    }
    if (files.some(file=>/\.txt$/i.test(file.name))) {
      if (!reviewAllowed()) return;
      if (!inPane(event.target) && !event.target.closest?.('#pdf-view')) return showHint('Drop a text TAB on the score or open it from Scores.');
      showHint('');
      return void openFiles(files);
    }
    if (files.some(isTrainerJson)) {
      if (!files.every(isTrainerJson)) return showHint('Drop Trainer JSON files separately from music, PDFs and images.');
      if (!canOpen()) return showHint('Use Scores → Open File to choose another score.');
      if (!inPane(event.target)) return showHint('Drop the file in the empty notation area.');
      if (reviewAllowed()) {showHint('');void openFiles(files);}
      return;
    }
    if (files.length !== 1) return showHint('Drop one score file, a .txt TAB with optional MIDI, or a set of image pages.');
    const file = files[0];
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
      if (inPane(event.target) && canOpen() && reviewAllowed()) {showHint('');return void openFiles(files);}
      return showHint('For a standalone PDF, use Scores → Open File. For a companion PDF, open a score and choose Scores → PDF → Attach PDF or images.');
    }
    if (!SCORE_EXTENSIONS.test(file.name)) {
      if (/^(audio|video)\//.test(file.type) || /\.(mp3|wav|ogg|m4a|mp4|webm)$/i.test(file.name)) {
        return showHint('To add a recording, open a score and choose Media Sync (under More on smaller screens), or use Scores → PDF → PDF + recording.');
      }
      return showHint('Choose a Guitar Pro, MusicXML or MIDI score, or a .txt guitar TAB.');
    }
    if (!canOpen()) return showHint('Use Scores → Open File to choose another score.');
    if (!inPane(event.target)) return showHint('Drop the file in the empty notation area.');
    showHint('');
    if (reviewAllowed()) void openFiles(files);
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
