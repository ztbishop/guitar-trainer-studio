import { SCORE_EXTENSIONS } from './library-store.js';

export function initScoreDrop(openFile, canOpen) {
  const pane = document.getElementById('alphatab-wrapper');
  const notice = document.getElementById('score-drop-notice');
  let noticeTimer;
  const hasFiles = event => event.dataTransfer?.types.includes('Files');
  const inPane = target => target instanceof Node && pane.contains(target);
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
    if (!hasFiles(event)) return;
    event.preventDefault();
    pane.classList.remove('score-drop-active');
    const { files, items } = event.dataTransfer;
    if (files.length !== 1 || items[0]?.webkitGetAsEntry?.()?.isDirectory) {
      return showHint('Drop one score file at a time.');
    }
    const file = files[0];
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
      if (inPane(event.target) && canOpen()) {showHint('');return void openFile(file);}
      return showHint('For a standalone PDF, use Scores → Open File. For a companion PDF, open a score and choose Scores → PDF → Attach PDF.');
    }
    if (!SCORE_EXTENSIONS.test(file.name)) {
      if (/^(audio|video)\//.test(file.type) || /\.(mp3|wav|ogg|m4a|mp4|webm)$/i.test(file.name)) {
        return showHint('To add a recording, open a score and choose More → Media Sync, or use Scores → PDF → PDF + recording.');
      }
      return showHint('Choose a Guitar Pro, MusicXML or MIDI score.');
    }
    if (!canOpen()) return showHint('Use Scores → Open File to choose another score.');
    if (!inPane(event.target)) return showHint('Drop the file in the empty notation area.');
    showHint('');
    void openFile(file);
  });
}
