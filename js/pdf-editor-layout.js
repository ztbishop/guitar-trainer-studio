// Adapted for Guitar Trainer from Piano Trainer Studio 79aad91 (AGPL-3.0), 2026-12-12.
export function mountPdfEditor(view, companion=false) {
  view.innerHTML = `
          <div class="pdf-tools" id="pdf-toolbar">
            <label>Page <select id="pdf-page"></select></label>
            <button id="pdf-map" type="button" aria-pressed="false">Mark measures</button>
            <button type="button" id="pdf-correct" disabled hidden>Correct repeats and endings…</button>
            <button type="button" id="pdf-mark-positions" disabled hidden>Add note positions…</button>
            <span id="pdf-edit" hidden><label><span id="pdf-number-label">Measure</span> <select id="pdf-measure"></select></label>
              <label>Tool <select id="pdf-tool">
                <option value="draw">Draw boxes</option><option value="split">Split at click</option>
                <option value="join">Join with next</option>
              </select></label>
              <span id="pdf-progress" role="status"></span>
              <button id="pdf-remove" type="button">Remove box</button>
              <label hidden>Height <select id="pdf-height-scope"><option value="measure">Measure</option><option value="row">Whole row</option></select></label>
              <button id="pdf-find" type="button">Find boxes in score</button>
              <button id="pdf-repair-row" type="button">Repair a row</button>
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
              <button id="pdf-show-change" type="button" hidden>Show change</button>
              <button id="pdf-toggle-corrections" type="button" hidden>Show original</button>
              <button id="pdf-show-issue" type="button" hidden>Show issue</button>
              <button id="pdf-correct-page" type="button" hidden>Correct this page</button>
              <button id="pdf-use" type="button">Use page boxes</button><button id="pdf-cancel" type="button">Cancel</button></span></span>
            <label id="pdf-position" hidden>Jump to <select id="pdf-note"></select></label>
          </div>
          ${companion ? `
          <section id="pdf-order" hidden aria-labelledby="pdf-order-heading">
            <div class="pdf-order-heading">
              <h2 id="pdf-order-heading">Correct repeats and endings</h2>
              <p id="pdf-order-help">Use only if the music plays correctly but the PDF highlights the wrong measures. Playback won’t change.</p>
              <button type="button" id="pdf-order-done">Done</button>
            </div>
            <p id="pdf-target" hidden></p>
            <div class="pdf-order-fields">
              <div><label for="pdf-from">Digital measures</label>
                <select id="pdf-from" aria-label="First digital measure"></select>
                through <select id="pdf-through" aria-label="Last digital measure"></select></div>
              <div><label for="pdf-first">PDF measures</label>
                <select id="pdf-first" aria-label="First PDF measure"></select>
                through <output id="pdf-last" aria-label="Last PDF measure"></output></div>
              <button type="button" id="pdf-apply-range">Apply correction</button>
              <button type="button" id="pdf-cancel-edit" hidden>Cancel edit</button>
            </div>
            <div class="pdf-order-info">
              <label class="pdf-order-gap"><input type="checkbox" id="pdf-unmap"> These measures don’t appear on my PDF</label>
              <p id="pdf-order-preview" aria-live="polite"></p>
            </div>
            <p id="pdf-order-count" hidden>Digital measures count each pass in playback order. The written bar appears in parentheses when it differs.</p>
            <p id="pdf-order-status" role="status"></p>
            <details id="pdf-order-saved" hidden>
              <summary>Your corrections</summary>
              <ul id="pdf-corrections"></ul>
              <button type="button" id="pdf-restore-order">Remove all repeat corrections</button>
            </details>
          </section>
          <dialog id="pdf-cursor-setup" aria-labelledby="pdf-cursor-heading" aria-describedby="pdf-cursor-help">
            <h2 id="pdf-cursor-heading">Add note positions</h2>
            <p id="pdf-cursor-help"></p>
            <button id="pdf-edit-positions" type="button" hidden>Review saved positions</button>
            <div class="pdf-actions">
              <button id="pdf-from-score" type="button">Find notes automatically</button>
              <button id="pdf-manual" type="button">Place manually…</button>
            </div>
            <button id="pdf-reuse" type="button" hidden>Use existing scan</button>
            <details id="pdf-audiveris-options">
              <summary>Audiveris options</summary>
              <a id="pdf-setup-audiveris" href="README.html#optional-desktop-pdf-analysis" target="_blank" rel="noopener" hidden>Set up Audiveris</a>
              <label hidden><input id="pdf-mask-scan" type="checkbox"> Exclude non-music areas</label>
              <button hidden id="pdf-analyze" type="button">Analyze PDF with Audiveris</button>
              <button id="pdf-import-positions" type="button">Import Audiveris MXL…</button>
              <input id="pdf-position-file" type="file" accept=".mxl" hidden>
            </details>
            <p id="pdf-cursor-status" role="status" hidden></p>
            <button id="pdf-cursor-close" type="button">Close</button>
          </dialog>
          <dialog id="pdf-analysis" aria-labelledby="pdf-analysis-heading">
            <h2 id="pdf-analysis-heading">Analyze PDF with Audiveris</h2>
            <p data-field="progress" role="status"></p>
            <p data-field="pasteHint" hidden>Paste a screenshot here with <kbd>Ctrl+V</kbd> or <kbd>⌘V</kbd>.</p>
            <progress data-field="pages" aria-label="Pages processed" hidden></progress>
            <span data-field="elapsed" hidden></span>
            <div data-field="prepare" hidden>
              <button type="button" data-field="arrange"></button>
              <button type="button" data-field="cleanup"></button>
            </div>
            <section data-field="recent" aria-label="Recent PDFs" hidden></section>
            <section data-field="pairing" class="pdf-option" hidden>
              <h3>Have a matching score?</h3>
              <p data-field="pairHint"></p>
              <div class="pdf-pair-actions">
                <button type="button" data-field="alternate"></button>
                <button type="button" data-field="matching" hidden>Open digital score…</button>
              </div>
            </section>
            <div data-field="recording" class="pdf-option" hidden>
              <button type="button" data-field="playAlong">PDF + recording</button>
              <small>Play along without grading.</small>
            </div>
            <section data-field="converters" class="pdf-option" hidden>
              <h3>Create a score from the PDF</h3>
              <label>Converter <select data-field="engine" aria-describedby="pdf-engine-tip"></select></label>
              <p id="pdf-engine-tip" data-field="tip"></p>
              <div data-field="webInfo" hidden>
                <a href="assets/vendor/web-homr/credits.html" target="_blank" rel="noopener">homr licenses and source</a>
                <button type="button" data-field="removeModels" hidden>Remove cached models</button>
              </div>
              <label><input id="pdf-isolate-tab" type="checkbox" checked> Ignore paired TAB during recognition</label>
              <div class="pdf-exclusion">
                <label><input type="checkbox" data-field="exclude" aria-describedby="pdf-exclusion-hint"> Exclude non-music areas</label>
                <small id="pdf-exclusion-hint">Text and graphics can cause scan errors.</small>
              </div>
              <p data-field="scanHint"></p>
            </section>
            <p data-field="requirements" hidden></p>
            <label hidden>Movement <select data-field="movements"></select></label>
            <fieldset data-field="practice" hidden>
              <legend>Experimental guitar transcription</legend>
              <label hidden>First PDF page of this movement <input type="number" data-field="start-page" min="1" required></label>
              <label>Practice part <select data-field="part"></select></label>
              <label>Sounding pitch <select data-field="octave">
                <option value="lower">Guitar · one octave lower</option>
                <option value="original">As recognized</option>
              </select></label>
              <label>Match printed TAB <select data-field="tuning">
                <option value="off">Off</option>
                <option value="standard">Standard tuning</option>
                <option value="drop-d">Drop D</option>
              </select></label>
              <small>Fretboard matching uses six-line TAB in the original digital PDF.</small>
              <p data-field="summary" role="status"></p>
              <p data-field="timing-warning" hidden></p>
              <strong data-field="replace" hidden>Opening this score replaces your current session.</strong>
            </fieldset>
            <button type="button" data-field="use" hidden>Review movement</button>
            <a data-field="setup" href="README.html#optional-desktop-pdf-analysis" target="_blank" rel="noopener" hidden>Desktop setup instructions</a>
            <a data-field="download" hidden>Save Audiveris MXL</a>
            <details hidden class="pdf-alternatives">
              <summary>Other PDF converters</summary>
              <p hidden data-field="handoff"><button type="button" data-field="savePdf">Download this PDF</button>
                Keep this dialog open. Choose the downloaded PDF in the converter, then return here and choose <strong>Open digital score…</strong> with the resulting MusicXML.</p>
              <p>We recommend <a href="https://www.soundslice.com/sheet-music-scanner/" target="_blank" rel="noopener noreferrer">Soundslice</a> for scanned music. MusicXML export requires a paid plan.</p>
              <p>Other options include <a href="https://pianomi.app/tools/pdf-to-musicxml/" target="_blank" rel="noopener noreferrer">Pianomi</a> for piano, <a href="https://musescore.org/" target="_blank" rel="noopener noreferrer">MuseScore Studio</a> for editing and <a href="https://tabotter.com/pdf-to-guitar-pro/" target="_blank" rel="noopener noreferrer">TabOtter</a> for guitar TAB.</p>
              <p>Guitar Trainer sends nothing to these sites. Some converters ask you to upload your PDF, especially for scans and image-only sheets. Check the notes and rhythm before practicing.</p>
            </details>
            <button type="button" data-field="backToPdf" hidden>Back to PDF</button>
            <button type="button" data-field="cancel">Cancel</button>
            <details data-field="retryOptions" hidden>
              <summary>Try another converter</summary>
              <p data-field="retryHint">Download this result first if you want to keep it. A new scan replaces it using the same pages and exclusions.</p>
              <button type="button" data-field="retry" hidden></button>
              <button type="button" data-field="retrySecond" hidden></button>
            </details>
          </dialog>
          <dialog id="pdf-highlight-review" aria-labelledby="pdf-highlight-heading">
            <div class="pdf-review-scroll">
              <div class="pdf-review-heading">
                <h2 id="pdf-highlight-heading" tabindex="-1" autofocus>Edit note positions</h2>
                <span data-field="track"></span>
              </div>
              <p data-field="recognized" hidden></p>
              <p data-field="skipped" hidden></p>
              <p><span data-field="summary"></span>Click the printed note or chord to set the cursor. Blue lines mark other attacks.</p>
              <div class="pdf-review-selection">
                <div class="pdf-review-measures">
                  <label>Measure <select data-field="bar"></select></label>
                  <button type="button" data-field="previous-bar" aria-label="Previous measure" title="Previous measure (←)">← Previous</button>
                  <button type="button" data-field="next-bar" aria-label="Next measure" title="Next measure (→)">Next →</button>
                </div>
                <div class="pdf-review-attack">
                  <label>Attack <select data-field="attack"></select></label>
                  <button type="button" data-field="missing">Next missing</button>
                </div>
                <div class="pdf-review-gaps">
                  <label title="Click a missing note in the PDF or choose Use suggestion. Moving an existing mark keeps it selected."><input type="checkbox" data-field="auto-next-missing"> Auto-advance after filling a gap</label>
                  <label><input type="checkbox" data-field="auto-suggest"> Show suggestions automatically</label>
                </div>
                <figure class="pdf-review-reference">
                  <figcaption title="Guitar treble clef with sounding pitch names">Guitar part</figcaption>
                  <div data-field="reference-staff"></div>
                </figure>
              </div>
              <button type="button" data-field="picture" aria-label="Place selected attack on this measure"><canvas></canvas><span data-field="markers"></span></button>
              <button type="button" data-field="suggest" hidden>Suggest a position</button>
              <button type="button" data-field="accept" hidden>Use suggestion</button>
              <label>Selected position <input data-field="slider" type="range" min="0" max="1" step=".001"></label>
              <button type="button" data-field="clear">Clear spot</button>
              <p data-field="hint"></p>
            </div>
            <div class="pdf-review-actions">
              <div class="pdf-review-progress" role="status">
                <strong data-field="status"></strong>
                <span data-field="placed" hidden></span>
              </div>
              <div data-field="warning" role="alert" hidden></div>
              <label><input type="checkbox" data-field="enabled"> Show precise note cursor</label>
              <button type="button" data-field="undo" title="Undo the last note position change (Ctrl+Z or ⌘Z)" disabled>Undo</button>
              <button type="button" data-field="save">Save positions</button>
              <button type="button" data-field="cancel">Cancel</button>
            </div>
          </dialog>
          ` : ''}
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
