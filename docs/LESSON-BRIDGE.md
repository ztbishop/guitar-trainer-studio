# Private lesson sender: trainer receiver contract

## Text TAB drafts

When the native editor is available, the receiver advertises version 9 and `textTab: "text-tab-v1"`. The ordinary same-window, same-origin request and reply checks still apply. The only envelope fields are `format: "gts-lesson"`, `version: 9` and `textTab`. The latter contains `title`, `text`, `tuning`, `capo` and optional `midi` with `fileName` and `base64`. The receiver checks allowed values, UTF-8 length, MIDI structure and sizes. It accepts no score, URL field, playback command or positions.

A receipt means the editor received the draft for review. Even with automatic lesson import enabled, the player waits for an explicit Open. Another valid v9 delivery can refresh a still-open, untouched Bridge preview. Local, edited or reopened drafts get a keep/replace choice. An unresolved replacement prompt, active file read, score load or lesson review still blocks competing offers. Other validated lesson types dismiss the editor before their usual review or auto-import, leaving the draft available in memory. Invalid offers leave the editor alone.

Keep the original MIDI separate from positioned practice scores. Once the user opens a passage, **Save to Library** can retain its [editable source](ARCHITECTURE.md#saved-tab-sources). Current Lesson Bridge scans send the full draft through **Send full text to Guitar Trainer**. Instrument, passage and non-music choices are local to the trainer.

For compatibility with older prepared sends, a supported receiver advertises `tabSource: "text-tab-source-v1"`. On a version 2 lesson with a score and no recording or timing, the optional `tabSource` contains the same bounded draft fields plus `scoreSha256`, `passage` and `mode`. A timed score includes the MIDI used for matching. An original MIDI uses its own score bytes. The trainer checks the score digest, source and passage before accepting the offer. The PDF and its automatic positions are optional and checked separately.

## Standard MIDI files

Before offering a MIDI score, require `midiScore: "midi-v1"` and the intended version in `lessonVersions`. Version 2 carries an ordinary score. Version 3 lets the user choose a local recording in the trainer. Both use the existing `score` fields with the original .mid or .midi filename and base64 bytes. A companion PDF requires its own capability.

The receiver checks the 12 MiB size limit, Standard MIDI header and declared track boundaries. It opens the original file through the regular score loader, which converts a copy to MusicXML for notation. The original MIDI bytes and fingerprint remain available for an explicit library save. The normal import preference applies. Playback stays stopped.

## Companion PDF

When the reader is available the receiver advertises `companionPdf: "pdf-v1"`. Require this response before offering an optional top-level `pdf` with exactly `fileName` and `base64`. The filename must end in .pdf and contain no path. The receiver checks the encoded size, PDF header and end marker before accepting up to 12 MiB. Each existing lesson version retains its score, recording and timing checks. A version 2 PDF-only update requires a ready digital score.

Manual review shows the filename. After loading the score and applying any media and timing, the receiver opens the pages through the regular PDF companion reader. If the PDF cannot open, the dialog reports the failure and an opened score remains available. Saving to the library is explicit.

### Direct PDF positions

With the score reader and SHA-256 available, the response includes `pdfPositions: "pdf-positions-v1"` alongside `companionPdf: "pdf-v1"`. Ordinary versions 2 and 3 can include a top-level `pdfPositions` when sending both files. Older PDF receivers can still open the files alone.

The v1 map has `version: 1`, `scoreSha256`, `pdfSha256`, `measureCount`, `pageCount` and `boxes`. Hashes are lowercase hex SHA-256 over the original bytes. Supply one box per written measure, numbered from 1, with a one-based page and top-left fractions `x,y,w,h`. Optional `highlights` has the same measure number in `source`, `enabled: true` and ordered `points`. Each point carries the written attack fraction rounded after multiplication by 100,000,000 in `t` and a horizontal box fraction in `x`. A null x leaves that step unmarked.

The receiver checks the files and counts after opening. Invalid layouts leave ordinary attachment available. Existing local edits, including deliberate clears, take priority. For the selected practice part, each supplied bar must match the receiver’s attack count and times. The trainer builds its own pitch signatures and skips incompatible note rows while retaining valid boxes. The notice reports what was applied. The normal PDF controls, explicit library save and backup format apply. Recording, grading and repeat mapping stay independent.

## Proportional timing review, lesson version 8

A complete performance ending before the recording ends uses its original times and the existing lesson version. For a continuous map exceeding the recording by more than 1 ms, offer a separate review action. Require version 8 in `lessonVersions` and `timingFits: [{capability:"proportional-fit-review-v1",reader}]` for the matching verified reader. A corrected score also requires the version 7 pulse capability. Never retry an unsuccessful fit as a different lesson version.

Send the usual `gts-lesson` fields `format`, `version`, `title`, `lessonUrl`, one GP `score`, direct `recording`, original four-column `syncPoints`, `keepRecording:false` and `timingFit`. Include `scorePulse` only when needed. The resource rules below apply. Versions 1 through 7 reject `timingFit`.

`timingFit` contains exactly `{version:1,reader,hash,duration,binding}`. Use lowercase SHA-256 for the reader bundle and raw GP bytes, and measured seconds for `duration`. Compute `binding` as lowercase SHA-256 of the UTF-8 bytes of the following JavaScript expression. This checks consistency across the transfer.

```js
JSON.stringify([1, reader, hash, duration, new URL(recording.url).href,
  syncPoints, scorePulse?.pulse.bars ?? null, scorePulse?.pulse.remove ?? null])
```

Verify the GP, pulse if present, full performed timeline and playable media before receipt and again on manual acceptance. Require a duration within 1 ms of the prepared value and an actual overrun. Hidden sections, score restarts, missing endpoints, local choices and timing plans are ineligible. Trainer multiplies every timestamp from zero by the measured duration divided by the supplied end time, including any lead-in. The final point lands exactly at the media end. The original JSON remains available in Media Sync. Grading and saving the estimate require **Use checked timing** first. No automatic playback or saving.

## Reviewed metronome and count-in, lesson version 7

Use the existing same-window, same-origin request, offer and reply with a separate request ID for each. The receiver adds 7 to `lessonVersions` and advertises `scorePulses: [{capability:"reviewed-pulse-v1",reader}]` only with the verified reader and native inspector available. The reader identifier is the lowercase SHA-256 of the installed classic bundle. An incompatible or rejected offer must not trigger an automatic retry as another version. Versions 1 through 6 reject a score correction.

A version 7 offer requires exactly `format`, `version`, `title`, `lessonUrl`, a single clean `.gp` score with `fileName` and `base64`, `scorePulse`, and one set of recording fields.

- Continuous timing uses `keepRecording:false`, a direct recording with URL and label, and explicit four-value `syncPoints`. For a score alone both recording and points are null. Hidden or incomplete points, wrong visits and times beyond the recording stop the import. No estimated timing is substituted.
- Independent video uses `recordingMode:"reference-only"` and a recording with URL and label or a local choice. It requires the independent player. No retention or synchronization fields are allowed. A local file is checked after selection and before replacement. The reference remains separate from practice playback and is not saved with the score.

The exact correction is `{version:1,reader,hash,pulse:{bars,remove}}`. The second hash identifies the decoded GP bytes. Each of 1–500 increasing bar rows holds the written bar number, original numerator and denominator, and delivered numerator and denominator. The removal list has 0–5,000 increasing performed ticks before MIDI shift. An empty list can still restore a count-in.

The host inspects a disposable score with the verified reader. It compares every first-beat `Written n/d` line and delivered meter with the complete proposed list. At 960 ticks per quarter each affected visit must have the exact length and unique metronome grid of its delivered meter. The original step must span whole delivered steps. The only permitted removals are all off-grid ticks counted from that visit’s own start. Longer measures keep any additional beats on the original grid. A correction cannot grant a general approval or bypass an unsupported score, blocked comparison, old marker or conflicting report. The sender is responsible for comparing against the original performance. A score hash identifies bytes and does not authenticate the sender.

Verification runs before positive acknowledgment. A direct recording must be readable within the sender's reply window. Chrome can defer loading media in a background tab. For these offers, make Trainer visible before delivery or keep it visible in a separate window. An expired check requires a fresh Send. No partial lesson is accepted. A manual acceptance rechecks the resources. Selecting another file during verification cancels the transfer. Reopening a saved row checks the actual GP again, including the current reader, before changing players. No global report, automatic save or autoplay is involved.

An explicit save can attach the checked value to the exact score. Portable full and folder backups include it on the corresponding score row and use version 6 whenever present. The backup version, lesson protocol and IndexedDB schema are independent. Ordinary GP downloads contain only the original bytes. See [saved scores and recovery](STOCK-READER.md).

## On-demand recording access for untimed imports

After a failed direct recording read, the analyzer posts gts-read-selected-audio-v1 to its own window and origin with the selected URL and a MessagePort. A compatible sender binds assistance to the previously selected URL and exact receiving document. Chunks, cancellation and errors are scoped to the port. The analyzer validates byte counts, recording duration and the active score/track/source before applying the ordinary matching workflow. Existing lesson envelopes and timed imports need no protocol change.

## Independent reference recording, version 6

An explicit simplified-practice choice may send version 6 with recordingMode: "reference-only". Required: format, version, title, lessonUrl, score {fileName,base64}, recording {url,label} or {kind:"local-choice"}, and recordingMode. Extra fields and all syncPoints/timingPlan/draftTiming/keepRecording fields reject, even null. Existing resource policy applies. Capability replies include lesson 6 and recordingModes ["reference-only-v1"] only with the independent player installed. The sender must require both before an offer; no downgrade.

js/practice-reference.js owns independent native media controls and local blob cleanup. It neither estimates alignment nor calls the score/media host. Score Play, Wait, loops, tempo and grading remain score-based; native video controls cannot advance targets. A new score/unload releases the temporary reference. Nothing plays/saves automatically, score saves do not retain the reference, and the existing saved automatic-import preference remains; local choice always needs file review. [Bridge reference-video contract and saved-case evidence](<../../../Lesson Bridge/docs/PRACTICE-REFERENCE-VIDEO.md>).

## Explicit draft receiver

The optional [Draft timing contract](DRAFT-TIMING.md) adds lesson-v5 and exact draft-timing-v1 capability. Bridge must explicitly select this mode; strict v1–v4 imports are never downgraded. Receipt acknowledges review only. No draft Send is authorized by the older capabilities.


## Matched timing interval extension — 2026-11-15

See [the exact matched timing contract](TIMING-MATCH.md) for the separate `musical-visits-and-intervals` version 1 plan and `score-timing-match-v1` capability. It preserves unlabelled source rests as unscored intervals and allows reviewed omissions of independently verified full-rest score measures, including first visits. Existing envelope versions and explanation-plan semantics are unchanged. Bridge remains unmodified here and intentionally blocks these cases until its follow-up integration. Never flatten them into ordinary timing or treat one capability as the other.

## Explanation timing version 4 — 2026-11-15

The [explanation timing contract](EXPLANATION-TIMING.md) defines the exact v4 envelope, independent plan version, capability request/reply, strict fields, recording confirmation, validation, playback behavior and handoff to Bridge. It is separate from the legacy v1–v3 timing recovery below. Version 4 forbids `syncPoints` and never falls back to ordinary alignment. Original bytes and native traversal remain unchanged; a reviewed ordered subset controls this recording only. Source/timing evidence remains Bridge-owned. No extension implementation is included here.

Automatic import defaults on. Settings hides the preference and honors a saved Off choice in this browser. Valid non-local-choice offers bypass review using the same loading/validation pipeline. Local-choice always requires selecting a valid file and clicking Import. With the option off, the compact review uses **Import lesson** as confirmation of the displayed recording, with no extra recording checkbox. Recording ID/native visit numbers remain in closed Details; the main review gives a plain repeat adjustment. These changes need no payload/capability or sender change.

## Ownership and distribution

Owner decision, 2026-10-29: the Chrome extension is private and maintained in the separate **Lesson Bridge** project. This repository ships no extension source, ZIP builder, store listing assets or extension installation guide. Historical commits/releases are unchanged. Do not restore those files or promote the extension in README/Help. Developer references and trainer-side compatibility are intentionally retained. Do not publish or push the separate copied project to this repository.

## Modules retained here

- `js/lesson-import.js` owns the saved automatic-import preference and review dialog, listens for same-window/same-origin messages, validates each offer and orchestrates injected score/media loaders after manual acceptance or under the enabled preference. It waits for matching score bytes/timeline/player readiness and invalidates pending work on unrelated score loads.
- `js/lesson-import-data.js` independently validates versions, URLs, filenames, base64 and a maximum 12 MiB score. It validates Soundslice timing and converts expanded playback occurrences into native flat sync points. It has no native/player calls.
- `lesson-import.css` styles the review and temporary completion notice. `js/app-bootstrap.js` initializes the receiver and forwards score-loading invalidation.
- `js/media-controls.js` owns importLesson, recording retention, shared timeline-ready initialization, stale-source guards and unsaved alignment. It calls the existing host to apply validated imported points before completing a recording replacement. Merely updating editor points leaves native playback on provisional timing: preserve this nonzero-start regression fix. Timing-only updates and manual paste use the existing edit/Undo path.
- `js/alphatab-host.js` remains the only runtime alphaTab integration owner. Receiver changes must not alter native transport, MIDI matching, Wait progression or feedback rules.

An optional GPIF note property carries an explicit ghost pull-off release inside the score bytes. The bundled reader and MIDI generator support it. The sender can verify read/write and playback support before posting the ordinary offer. No receiver payload field, permission, timing validation or review behavior changes. Refresh an already-open trainer tab after updating the bundles.

## Message contract

The sender targets the already open trainer window and posts to its exact origin:

`{type:'gts-lesson-offer', id, payload}`

The id is a string of at most 100 characters. The receiver requires event.source === window and event.origin === location.origin. Its reply is:

`{type:'gts-lesson-reply', id, ok, message}`

An ok reply acknowledges receipt for review or automatic loading, **not** completed import. It is sent before awaiting resource loading, preserving the sender's short reply timeout. A pending/open review or busy import rejects another offer. This protocol is not cryptographic extension authentication. With automatic import off, no loading or remote recording request occurs before the user accepts review. The default-on automatic-import option allows non-local-choice offers to load directly and replace the open score/unsaved alignment; a saved Off choice is preserved. Cancel in a displayed review leaves the loaded session intact. Automatic loading failures open the same attention dialog; strict validation is never bypassed.

Payload:

`{format:'gts-lesson', version:2, title, lessonUrl, score:{fileName,base64}|null, recording:{url,label}|null, syncPoints:SoundsliceArray|null, keepRecording:boolean}`

Version 1 remains accepted and requires a score; its timing requires a recording. Version 2 supports score, recording or timing updates and rejects empty updates. Recording/timing-only imports need a ready score. Timing-only keeps the current recording. keepRecording explicitly retains a recording across a score replacement; embedded backing audio cannot be carried to another score. Guitar Pro and MusicXML remain supported. Ordinary versions 2 and 3 also accept [MIDI scores](#standard-midi-files). The score loader performs the final parsing. The app accepts the URL policy in media-sync.mediaUrl, never executable URL schemes or embedded credentials.

Soundslice points are [playbackBar, recordingSeconds, withinBarPosition=0, hidePlayhead=0]. Positions range 0–480 and map against the native expanded playback measure list, including repeats. The first point starts at bar 0/position 0 but may have nonzero recording time. Positions/times must increase; a complete terminal anchor must match the score’s expanded length. A final bar equal to measure count maps to the last measure end. Hidden-playhead semantics and out-of-duration/mismatched timing are rejected for alignment. Matching length alone does not prove matching music. Since 2026-11-15, rejecting timing alone does not reject otherwise valid score/recording resources; they load with a warning and manual-alignment editor. No protocol version or sender change is required.

## Import lifecycle

After acceptance, scores go through the existing loadScoreFile(File) path. A subsequent score load invalidates pending work. Replacing a recording clears incompatible alignment; valid imported points clear the matched profile ID and remain unsaved. Successful timed and score-only imports close review/editor and return to practice without autoplay. Missing or rejected timing with a recording leaves Media Sync open for manual alignment. A timing-only failure preserves current points, profile identity and Undo history. A newly loaded recording retains its ordinary provisional or matching saved alignment; rejected timing is never rescaled, relabeled or partially applied. Ordinary rejected data remains in the paste field with its reason for reference, subject to bounded evidence limits. Oversized/nested malformed evidence is discarded, but its validation reason is retained. Review-local `timingWarning`/`rejectedSyncPoints` fields are internal results, not new sender fields. A score-only update with unusable timing can still open the score for synth practice. Score/URL/version/security/media-decoding and stale-load failures stay hard failures with partial-state reporting. Library/profile saving remains explicit. Explanation pauses and missing-measure reconciliation are deferred pending an owner example.

## Verification and owner workflow

Run `node --test tests/*.test.js` and `node tests/run-lesson-import-browser.cjs` with the existing Playwright setup (GTS_PLAYWRIGHT_MODULE when needed). The receiver browser test uses an independent test-only postMessage peer, real trainer/native demo score and synthetic seekable WAV. It covers review/origin/schema gates, nonzero playback timing, partial imports, no autoplay/save, manual paste and stale-load cancellation. It does not test the private extension’s permissions or authenticated providers.

The owner must load the unpacked extension from the separate project folder if Chrome previously pointed into this repository; deleting the old source does not redirect Chrome automatically. Keep the existing hosted/local trainer address, normal browser and Live Server/Fishman workflow. Check one Send/review, timing near beginning/middle/end, optional saving and normal Wait/Realtime. Actual permission prompts, provider access, audible alignment and physical MIDI remain separate acceptance work.

## Version 3: choose recording in this trainer

A version-3 offer may use recording:{kind:'local-choice'} instead of a recording URL. No additional recording fields, file paths, base64 or keepRecording:true are accepted with this choice. A score may be supplied; otherwise a ready score is required. Optional timing retains the existing Soundslice validation.

The review displays Choose recording… and disables Import until the user selects a nonempty audio/video file. File validation checks MIME/extension for an audio/video candidate; actual codec/duration validation remains with the existing player. No media file content passes through the sender. The selected File remains in review memory until explicit approval. Cancel leaves the current session unchanged. After approval, the same local loader used by Media Sync attaches the file and applies timing. Profile identity uses the original filename, size and lastModified; profile saving does not store the recording itself.

Ordinary version-1/2 requests remain unchanged. Unsupported older trainers reject version 3 without importing; the private sender must explain that a receiver with version-3 support is needed. Failed imports after approval may leave a successfully loaded score/recording; errors do not promise rollback.


## Equivalent timeline rebuilds during import (2026-11-02)

The receiver snapshots alignment semantics with lessonTimelineKey before awaiting recording load. It compares played measure order/occurrences/indices/tick bounds, tick resolution, total ticks and tempo map instead of native timeline object identity. Equal rebuilds retain imported timing; changed semantics reject. Score-file identity, recording-load generation and player availability remain independent cancellation checks. Points are revalidated against the current timeline and recording duration before native application, with another lifecycle/snapshot check after selection. The receiver avoids autoplay and automatic saving and preserves the original score bytes. The current automatic-import policy and version-4 support above supersede the original mandatory-review/version-1–3 scope without changing these lifecycle guards.

Visual Draft timing uses the existing v5 draft-timing-v1 contract unchanged. Hard-refresh Trainer; no Bridge change is required. Continuous provisional score tracking remains separate from strict activation/grading. See [Draft timing workflow and handoff](DRAFT-TIMING.md#visual-workflow-handoff--2026-11-15).
