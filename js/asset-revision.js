// SPDX-License-Identifier: AGPL-3.0-or-later
// Run before any module. A query on app-bootstrap alone would be lost on
// relative imports. Map each changed module once, including dynamic imports.
(() => {
  const script = new URL(document.currentScript.src);
  const modules = [
    'practice-menu', 'practice-preferences', 'tolerance-help', 'brief-error-controls', 'saved-tolerance-menu', 'tolerance-presets',
    'fretboard-ui', 'fretboard-held-notes', 'workspace-panels', 'app-state', 'wait-controller', 'wait-rake-recovery', 'wait-session', 'wait-chord-gesture', 'realtime-session', 'hex-tracking-spikes',
    'hex-bass-onset', 'ringing-repeat', 'poly-chord-extras', 'practice-engine', 'synth-practice-clock',
    'midi-capture', 'midi-device-preferences', 'midi-router', 'tab-feedback',
    'score-drop', 'pdf-view-layout', 'audio-sync-controls', 'audio-sync-score', 'media-timing-match',
    'app-bootstrap', 'media-controls', 'media-timing-file', 'app-edition', 'pdf-companion', 'pdf-desktop-analysis', 'pdf-editor-layout', 'pdf-highlight-review',
    'pdf-generated-scan', 'pdf-positions', 'pdf-repeat-controls', 'pdf-audiveris', 'pdf-score-positions', 'library-store', 'pdf-practice-score', 'score-image-review',
    'score-images', 'lesson-import', 'text-tab/midi-attacks', 'text-tab/text-tab-core',
    'text-tab/text-tab-editor', 'text-tab/text-tab-guide', 'text-tab/text-tab-import', 'text-tab/text-tab-midi',
    'text-tab/text-tab-directions', 'text-tab/text-tab-review', 'text-tab/text-tab-repair', 'text-tab/text-tab-spacing',
    'text-tab/text-tab-parts', 'text-tab/text-tab-notation', 'text-tab/text-tab-rows',
    'text-tab/text-tab-bends', 'text-tab/text-tab-order', 'text-tab/text-tab-repeats', 'text-tab/text-tab-notes', 'text-tab-library', 'text-tab-dialog'
  ];
  const imports = {};
  for (const name of modules) {
    const url = new URL(name + '.js', script).href;
    imports[url] = url + script.search;
  }
  const map = document.createElement('script');
  map.type = 'importmap';
  map.textContent = JSON.stringify({imports});
  document.head.append(map);
})();
