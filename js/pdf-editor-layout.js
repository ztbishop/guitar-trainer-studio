export function mountPdfEditor(view, companion=false) {
  view.innerHTML = `
          <div class="pdf-tools" id="pdf-toolbar">
            <label>Page <select id="pdf-page"></select></label>
            <button id="pdf-map" type="button" aria-pressed="false">Mark measures</button>
            <span id="pdf-edit" hidden><label><span id="pdf-number-label">Measure</span> <select id="pdf-measure"></select></label>
              <button id="pdf-remove" type="button">Remove box</button>
              <button id="pdf-find" type="button">Find boxes in score</button>
              <button id="pdf-find-page" type="button">Find on this page</button>
              <button id="pdf-find-area" type="button" aria-pressed="false">Find in selected area</button>
              <button id="pdf-select-areas" type="button">Select multiple areas</button>
              <button id="pdf-scan-areas" type="button" hidden>Find measures</button>
              <button id="pdf-undo-area" type="button" hidden>Undo last area</button>
              <span id="pdf-review" hidden><label>Correction <select id="pdf-action">
                <option value="draw">Draw or redraw</option><option value="split">Split at click</option>
                <option value="join">Join with next</option><option value="remove">Remove extra</option>
              </select></label>
              <label id="pdf-replace-label" hidden><input id="pdf-replace" type="checkbox"> Replace saved boxes on this page</label>
              <button id="pdf-use-score" type="button" hidden>Use score boxes</button>
              <button id="pdf-correct-page" type="button" hidden>Correct this page</button>
              <button id="pdf-use" type="button">Use page boxes</button><button id="pdf-cancel" type="button">Cancel</button></span></span>
            <label id="pdf-position" hidden>Jump to <select id="pdf-note"></select></label>
            <details id="pdf-order" hidden><summary>Map repeats and endings</summary>
              <p>Visits count measures in playback order. Link a range of visits to consecutive printed measures.</p>
              <label>From visit <select id="pdf-from"></select></label>
              <label>Through visit <select id="pdf-through"></select></label>
              <label>First printed measure <select id="pdf-first"></select></label>
              <button id="pdf-apply-range" type="button">Map range</button>
              <button id="pdf-unmap" type="button">Leave unmapped</button>
            </details>
          </div>
          <p id="pdf-status" role="status" hidden></p>
          <div id="pdf-scroll" tabindex="0" aria-label="PDF page">
            <div id="pdf-pages"></div>
            <div id="pdf-sheet"><div id="pdf-boxes"></div></div>
          </div>
          ${companion ? `<div class="pdf-zoom-control"><label for="pdf-zoom">PDF zoom</label>
            <input id="pdf-zoom" type="range" min="50" max="200" step="5" />
            <output for="pdf-zoom" id="pdf-zoom-percent"></output>
          </div>` : ''}`;
}
