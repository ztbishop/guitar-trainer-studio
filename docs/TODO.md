# Guitar Trainer Studio status and to-do

## Classical fingerstyle when hardware is available

- [ ] Compare Córdoba nylon through a single-channel converter with Traveler Hex in Wait and Realtime. See [synthetic Poly findings](DEV-NOTES.md#classical-fingerstyle-on-single-channel-midi). Start with a basic open bass and three quiet treble notes. Save the input report and, if possible, simultaneous dry audio. Count false stops and false advances separately. No new preset or grading change planned until we have captures.

## Pick up here next time — live chord tests

Start with the four-bar Am7 exercise from *The Life of a Fool* at 112 BPM. Select the input first, then apply **Practice → MIDI tolerance → Presets → Chords** in each mode. Check Four ringing notes, grouping on, All unwritten strings and the 50 ms filter. Save any unsaved custom setup under a name before switching.

- [x] **First live results.** The player reported 99% in Fishman Realtime. Reproduced the Fishman Wait jump and analyzed the first direct software Poly Realtime takes. See [replays and remaining limits](DEV-NOTES.md#live-software-poly-and-hex-wait).
- [ ] **Wait repeat boundary.** With the pickup seated, play through the last upstroke of pass one and the first muted stroke of pass two. Check that one strum advances one target. Try deliberate fast partial repeats and fully picked chords in both Wait chord modes. Repeat on a real single-channel Poly input. [Replay results](DEV-NOTES.md#wait-strum-returns-at-the-repeat) cover simulated Poly.
- [ ] **Wait recovery in Hex and Poly.** Apply Chords in Wait and check **Keep going after a missed X**. Compare a normal rake, a stop without a follow-up, a deliberately omitted rake followed by a full repeat, and a late rake after a pause. Look for one missed X with the next chord in sync. Compare with the checkbox off. [Replay evidence](DEV-NOTES.md#wait-recovery-after-a-missed-x) still needs live confirmation.
- [ ] **Fishman Hex retest.** Use Trigger with channel 6 descending. Play all four passes in Wait with natural alternating strokes. Check measure 3, the upstroke before beat 4, for a jump to the chord beyond X. Check for a stall just after X. Try a deliberately quick separate rake, then check Realtime again.
- [ ] **Fishman bend mode comparison.** Compare Trigger and Step on the same short strumming passage with ±12 on both ends and fixed tempo and tolerance. Check repeated chords and muted X strokes for extra or missing new notes. [Setup and MIDI debug steps](MIDI-INPUTS.md#step-and-trigger-for-strumming)
- [ ] **Software Poly retest.** Prioritize Guitarcatcher MIDI. Compare 0 and 70 ms input compensation in Realtime on the same loopback port, then try a slower rake in Wait. Compare simpler and denser shapes with synchronized dry audio if possible. For MIDI Guitar 3 try Legacy, confirm the channel and match bend ranges. Keep expressive captures short and check the report for the message limit.
- [ ] **Deliberate mistakes on both inputs.** In separate takes, skip a chord, skip an X, hold a wrong fret and brush an unwritten string. Note the exact beats. Verify that missing strokes and wrong pitches still count and that a brush cannot fill a missing pitch. On the six-string exercise, pick just one string while five ring and check that the repeat stays incomplete.
- [ ] **Changing chords.** Try a different song with frequent chord changes in both modes. Check that the previous shape cannot supply missing notes of the new chord.

Save a MIDI and feedback report for each take. Label the input or converter, mode, pass, bar and beat of any problem, especially the first stall before later mistakes. Compare with the [replay results and known limitations](DEV-NOTES.md#poly-comping-replay) before adjusting grading again.

## MIDI tolerance menu

- [x] Extend extra-string tolerance to grouped Poly and preserve independent ringing credit in Wait and Realtime. [Replay results](DEV-NOTES.md#poly-comping-replay)
- [x] Update Chords to Four ringing notes and a 50 ms brief-note filter on Apply. Preserve stored profiles and named presets. [Checks and replay](DEV-NOTES.md#chords-preset-for-comping)
- [x] Pair the two pitch correction settings in Practice and Presets. Explain one ringing note and two separate MIDI notes with the same fret example.
- [x] Separate bend and slide grading from gauge display. Retain the fretted and bottleneck choices and disable shared display controls only when both gauges are off.
- [x] Move the brief-note filter's availability hint into ⓘ so the offline menu keeps the same row spacing.
- [x] Remove the two jump buttons and pair adjustable tolerances with checkboxes and inline dropdowns. Keep disabled choices on reload.
- [x] Keep unavailable settings visible in gray. Provide on-demand help for the compact Practice and Presets views and name retriggers on the existing tracking spike switch. [Browser checks](DEV-NOTES.md#compact-midi-tolerance-help)
- [ ] With the physical Connect, compare Practice and Presets offline and after reconnecting. Verify that opening help leaves the attempt and saved choices intact.

## Comping response

- [x] Protect Realtime synth timing during delayed playback updates, report gaps, preserve independently ringing tones through a corrected string, keep TAB error detail separate from credited chord frets and tighten Hex strum recognition. Restore changed MIDI IDs and select a single Connect on first use. [Trigger replays](DEV-NOTES.md#trigger-replays-and-playback-interruptions)
- [ ] Check the physical Connect at startup, after a USB reconnect and after overriding the channel setup. Compare the same Trigger pattern with the usual Windows output and multichannel output, keeping tolerance and tempo fixed. Save reports and note the bar of any audible hitch. Confirm the corrected bass fret stays clear in Realtime and try deliberately skipping a chord and an X.
- [x] Give Poly and Hex the same Wait partial credit before X and Realtime release check. Resolve confirmed Hex bass overlaps and give partial credit only for verified ringing pitches when two extra strings mark a repeat. [Step and Trigger comparisons](DEV-NOTES.md#comping-with-step-and-trigger)
- [ ] Verify live with the pickup. Repeat the Am7 exercise in Trigger with Monitor Hand Position off and the saved tolerances. Check the second stroke in measure 2 in both Wait modes and play the X separately. In Realtime deliberately omit one chord and one X, then play the same section normally. Compare with a true single-channel Poly source. Offline replays and simulated Poly input cannot verify pickup latency or perceived live feedback.
- [x] Protect both Wait chord modes from two confirmed Hex duplicates just after chord completion. Tested fifth-string timing offline and kept single-string recognition exclusive to Realtime. [Wait checks and decision](DEV-NOTES.md#wait-duplicates-and-fifth-string-simulation)
- [ ] On the Fishman retest the repeated Am7 at pass 2 bar 4 beat 3 and pass 3 bar 2 beats 3 and 3-and. Check the following X separately. In Wait One at a time, compare a deliberate repeat with an isolated fifth-string brush, both on and off the beat. Together and Skipped strings only should require a fresh chord pitch. In Realtime inspect pass 3 bar 2 beat 1-and and pass 4 bar 1 beat 3-and. See [the replay results](DEV-NOTES.md#timing-repeated-chords-from-a-skipped-string).
- [x] Confirm a soft interior-string repeat from an earlier multi-string X and a full intervening chord, fix two duplicate penalties and compare logged attacks with browser input. [Replay and timing checks](DEV-NOTES.md#muted-string-timing-in-realtime)
- [ ] Capture another physical Hex run with a simultaneous clean guitar recording. Compare **Web MIDI attacks received** with **Logged**, and inspect the timing of repeats marked `timedFromRake`. Try a deliberate on-beat brush on the skipped string as a negative control.
- [x] Keep short confirmed Hex duplicates with the original strum, recognize a distinct repeat with all pitches verified and let Wait reach X with three confirmed fresh notes and one miss. Keep existing presets and add tolerance shortcuts. [Comping replays and limits](DEV-NOTES.md#repeated-comping-strokes-in-hex)
- [ ] On the Fishman, play Am7 at tempo in both modes with grouping, Three and All unwritten strings. Deliberately skip a repeat, brush only string 5 on the beat, release one chord pitch, then omit an X. Compare Skipped strings only for stricter grading.
- [x] Explain how many notes to strike again on four-note and six-note chords as the player changes the ringing allowance. [Menu checks](DEV-NOTES.md#ringing-note-examples)
- [x] Add Four and Five held notes without changing saved settings. Check verified ringing strings across one played X between identical Hex chords in both modes. [Straight-eighth reports and X comparisons](DEV-NOTES.md#six-string-repeats-and-ringing-notes-after-x)
- [ ] Test Four on repeated six-note chords at fret 5, then play Am7 → X → Am7 with the original Three setting. Compare a natural strum with a deliberately released string and a skipped X.
- [x] Keep a held Hex chord tone through pitch fluctuations within the same semitone in both modes. Compare the two capo recordings with the previous four Realtime takes, including the missing Xs. [Capo evidence](DEV-NOTES.md#realtime-comping-and-click-level)
- [ ] Compare the two straight-eighth scores at fret 5 with the original X exercise on hardware. The capo recordings have missing attacks and the X exercise requires fresh notes after a mute. Keep an actual attack mandatory for X. Verify with audio before attributing those gaps to the pickup.
- [x] Keep independent Realtime ringing credit after a missed repeat or a wrong pitch on another string. Check the timer boundary, input latency sweep and louder synth metronome. [Replay results](DEV-NOTES.md#realtime-comping-and-click-level)
- [ ] Listen to Standard and High quality over a comping track. On the Fishman, compare the MIDI report with simultaneous clean guitar audio for repeated Am7 strums and rakes, including a deliberately skipped beat. Verify that silence and an off-beat brush cannot earn a chord.
- [x] Group repeated strums, recognize supported ringing pitches individually in Realtime, shorten clean Wait decisions and add named browser presets. [Replay and browser checks](DEV-NOTES.md#grouped-strums-and-saved-presets)
- [ ] Retest with the Fishman in both modes at 112 BPM. Compare grouping on and off with Three held notes. Check a natural repeat, a deliberate missing low A, the next X and the E on the B string after X. The faster Wait captures still include strokes without a required pitch.
- [x] Recognize a confirmed rapid Hex chord retrigger without a duplicate Realtime penalty. [Checks and replay results](DEV-NOTES.md#realtime-chord-retriggers)
- [ ] Record an uninterrupted Realtime opening with Hex and Chords, then compare Two and Three held notes. Check `released-chord-retrigger` in the report alongside any genuine double picks.
- [x] Keep the fretboard in place during a strum, confirm supported Wait repeats sooner and separate early Realtime muted strokes from finished chords. [Checks and replay results](DEV-NOTES.md#comping-response)
- [ ] On a connected Fishman, compare the opening of *The Life of a Fool* in both modes with the fretboard visible. Check the first two chords, damp before X, then play through X into the next chord. Repeat with a deliberately wrong chord tone. Confirm the cursor and green markers stay responsive and the mistake still counts.

## Help and downloads

- [x] Show the bundled version for local copies and **Web edition** with optional build details on public sites. Both download labels follow the latest stable release. [Checks](DEV-NOTES.md#edition-and-download-checks)

## PDF repeat corrections

- [x] Add a divider between the two measure ranges on wide screens. [Layout checks](DEV-NOTES.md#counted-text-tab-repeats)
- [x] Preview both ranges above a temporary split view, select the starting PDF box by clicking, restore the previous view on Done and open note positions from Mark measures. [Browser checks](../tests/run-pdf-companion-browser.cjs)
- [x] Show **Correct repeats and endings…** beside Done marking and in Scores → PDF. Preview automatic shifts and support gaps, editing, removal and restore. [Player guide](PLAYER-REFERENCE.md#correct-repeats-and-endings) · [Checks](DEV-NOTES.md#pdf-repeat-corrections)
- [ ] Confirm first and second endings and the precise note cursor on a personal arrangement with a physical MIDI guitar.

## PDF practice sheets and recognition on dev

- [x] Bring over the [Piano handoff](https://github.com/ztbishop/piano-trainer-studio/blob/91e75c7/docs/AUDIVERIS_GUITAR_HANDOFF.md) for PDF menus, pasted images, excerpts, five recent books and favorites, masks, browser homr and installed converters. Keep original TAB, recording-only practice, score pairing, scan reuse and native playback. See [test evidence](DEV-NOTES.md#pdf-practice-sheets-and-recognition).
- [ ] Check a personal multi-track arrangement with saved markings, Fishman input and recording sync. Try the picker, paste and a short scan on physical iPad and Android devices. Chrome touch emulation covers layout and gestures only.
- [ ] Before a public release, verify the hosted reader, download sizes, [matching source and license files](HOMR-DISTRIBUTION.md) and desktop setup on a clean Mac and Windows profile. Revisit GPU acceleration separately after cross-device tests. Keep uncertain TAB and muted X recognition under manual review.

## Stable v1.14

- [x] Prepare the [v1.14 release](releases/v1.14.md) and refresh the cached TAB, score and recording views together. Physical device and personal score checks above remain open.

## Stable v1.13, December 19, 2026

[Release notes](releases/v1.13.md) · [GitHub release](https://github.com/ztbishop/guitar-trainer-studio/releases/tag/v1.13)

- [x] Prepare the text TAB, PDF and image, Media Sync, library, layout and MIDI updates for release. Check automatic beat placement and selecting two separate areas in PDF + recording.
- [ ] Check a personal TAB passage with a Fishman, follow the beat on a marked PDF and listen through a recording break on the usual setup.

## Native text TAB import

- [x] [Guide whole-sheet Notes Only corrections](DEV-NOTES.md#guided-notes-only-corrections) and separate complete drafts from selected versions and guitar parts across 400 saved files.
- [x] [Review the 83 outstanding Notes Only sheets](DEV-NOTES.md#notes-only-ornament-review). Seven more open directly. Preserve note sequences for the previous 317.

- [x] [Refresh incoming TAB previews and simplify effects](DEV-NOTES.md#incoming-tab-previews-and-effects). Protect edits, highlight the disputed text and check how much Notes Only can read before offering it.
- [ ] Verify two successive real sends, the edited-draft choice and a different lesson with the owner’s setup. Compare targetless bends and matching releases in Wait for Me by ear and with Fishman input.

- [x] Let players choose total plays for separate sections and keep counted repeats compact in MusicXML and the PDF. [Implementation and checks](DEV-NOTES.md#counted-text-tab-repeats)
- [ ] Check a personal riff with a physical MIDI guitar, including the transition from the final repeat into the next section.
- [x] [Test a fresh 100 Ultimate Guitar sheets](DEV-NOTES.md#new-ultimate-guitar-sample-on-d8cd449) on a fixed build. Reuse all 400 saved files offline and report the new group separately.
- [x] Add [Notes Only and compare all 400 saved files](DEV-NOTES.md#notes-only-offline-comparison). Preserve Standard and separate written practice, recommended edits and explicit musical choices.

- [x] [Reduce first-pass corrections](DEV-NOTES.md#first-pass-text-tab-import). Keep original lines visible, offer a one-click complete draft after validation and put uncertain decisions first. Recheck repeat previews separately from generated notes.

- [x] [Compare the layout and notation changes with three converters](DEV-NOTES.md#layout-and-notation-comparison). Keep ASCII experimental. Preserve the existing review levels and require explicit decisions for ambiguous notes.
- [x] [Investigate the four ClassTab cases](DEV-NOTES.md#offline-text-tab-and-editor-repairs) where tab2gp5 passed both checks. Add reviewable, optional quick edits for specific marks. Use local files only for song tests (`node tests/run-text-tab-offline.mjs`). Do not batch request Ultimate Guitar.
- [x] [Preview and approve grouped whole-song repairs](DEV-NOTES.md#offline-whole-song-repairs) without relaxing score checks. Replayed the 200 saved files and separated proposed outcomes from untouched imports.
- [x] [Investigate the 13 MIDI differences and retest the same 200](DEV-NOTES.md#repeat-order-and-whole-song-retest). Point out paired repeat signs and recover more aligned groups, holds and rhythm guides.
- [x] Add [approved repeat ranges and Even practice](DEV-NOTES.md#repeat-preview-and-even-practice) with optional simple ghost frets. Keep written order as the default. Preserve source locations, downloads and saved order.
- [x] [Retest the remaining layouts and all 200 saved sheets](DEV-NOTES.md#arrangement-selection-and-offline-import-checks). Separate choices about notes, tuning or complete arrangements from the recommended repair totals.
- [x] [Retest 300 saved sheets offline](DEV-NOTES.md#offline-retest-of-300-text-tabs). Handle stacked duet choices, three arrangements, setup and notation keys, repeated chords and captioned examples.
- [x] [Review 41 MIDI differences and 24 unresolved sheets](DEV-NOTES.md#text-tab-accuracy-review). Separate study examples, check printed returns and offer five more player decisions.
- [x] Add the [independent fret reader](DEV-NOTES.md#independent-fret-reader) and check all 400 local files in both modes. Preserve the 303 previous Notes Only sequences and all Standard scores.
- [ ] Keep Notes Only experimental. Check the guided choices and Undo with a player in Wait for Me. Review the MIDI differences on c017, n048 and n096 and the earlier bass discrepancy in n047. Keep the remaining 31 sheets for targeted checks when the intended music is known.
- [ ] Check bass octaves, trills, alternate endings and dense rows with a player and Fishman input. Evaluate demand for barline editing separately. Even practice needs no manual measure placement.
- [ ] Verify generalization on unseen local songs. Check repeat order, multi-part arrangements, the lowest string of a Drop D repair, undo and saved draft playback with a Fishman. Keep optional pitch decisions separate from recommended repair counts.

- [ ] **First priority** — Keep improving recurring import problems across songs. Preserve editable source marks and avoid guessing pitches or silently dropping music.
- [x] Revisit the same 95 previously sampled TAB versions together. Whole written imports improved from 69 to 95 in the common-build comparison. See the [test notes](DEV-NOTES.md#text-tab-retest-of-95-versions).
- [ ] Review inferred guitar parts and harmonic pitches with a Fishman. Check the printed source against the generated score in Wait for Me.
- [x] [Compare three independent converters](DEV-NOTES.md#text-tab-converter-comparison) on a separate 100-title Ultimate Guitar sample, paired ClassTab references and known pitch sequences.
- [x] Check trailing prose, short blank strings, closing dividers and repeat marks on the [same 100 versions](DEV-NOTES.md#text-tab-review-and-100-song-retest). 73 whole imports, 64 passing the independent source checks.
- [x] Review the nine flagged whole imports and 27 blocked sheets. The [follow-up](DEV-NOTES.md#text-tab-source-review) recovered 17 whole scores and removed chord charts from practice in one existing score.
- [x] Check a fresh 100 without tuning the rules to those songs. Both builds opened the same 47 whole scores. Seven sheets had fewer problem groups.
- [x] [Retest the previous 53 blocked sheets](DEV-NOTES.md#text-tab-notation-retest). Recovered 20 of 28 notation cases and ten other whole scores. Verify sustained notes, muted strokes and tapped harmonics on hardware.
- [ ] Check setup instructions written in prose, unusual pitch lists, missing strings and alternate guitar parts. Explicitly flag ambiguous tuning changes even when the rest of a score is readable. Keep individual corrections editable.
- [x] [Compare complete written imports](DEV-NOTES.md#whole-song-text-tab-review) on the previous and a fresh 100. Keep partial scores and assisted edits out of the whole-song rate. The new sample gained one whole score.
- [x] Offer voluntary whole-song alternatives under **Correction required**. Identify paid editors and leave all transfers to the player.
- [ ] Prioritize recurring row endings and symbol ambiguity. Check section-local keys, multipart setups, repeated corrections, and full coverage on an unseen sample. Confirm the new choices and sounding pitches with a Fishman.
- [ ] Investigate sustained measures and labelled grace notes with independent MIDI. Test optional spacing-based timing against measures with known rhythm and keep the printed positions editable.
- [x] Distinguish three levels in the Written TAB preview and put decisions needing review first.
  - **Automatic** — Apply a clear interpretation and show the affected lines.
  - **Playable with warnings** — Allow practice with reviewable assumptions and make the affected notes easy to edit.
  - **Correction required** — Identify unreadable or conflicting music and explain how to correct it.

- [x] Handle common performance directions, aligned alternate barlines, muted strings in chords and marked ghost techniques. Compare another independent sample of 20 titles.
- [ ] With a Fishman, check a mixed muted chord and the last note before a repeat instruction in Wait for Me.

- [x] Handle compact repeated strums, parenthesized bends, spaced ghost legends, alternate tuning labels and prose around numbered capo instructions. Check a fresh random sample separately.
- [ ] In Wait for Me, confirm three attacks on a compact strum and one attack on a bend with a printed return using physical MIDI.

- [x] Replace the 128-measure cutoff with the practice MIDI limits. Read common repeat markings, bends, tuning descriptions and chord continuations. Retest the same 35 text versions and check 20 more independently.
- [ ] With a Fishman in Wait for Me, play across measures 128–129 and check the last PDF highlight. Listen for extra attacks on bends and held chords.

- [x] Show affected groups and individual locations for automatic adjustments. Keep routine notation details separate. Check common pasted headers, single spaces, labelled slides, held notes and written unisons.

- [x] Import offset chords, repeated bends with a legend and dense rows. Point to unreadable frets and marks with **Edit** in **Review problems**.
- [ ] Try the original pasted guitar sheet with a Fishman in Wait for Me. Check the grouped chords, single bend attacks and the transition between the last two practice measures.

- [x] Keep conversion in Guitar Trainer. Default to Whole text, review suspicious lines, retain ignored lines on the PDF and save exclusions and the guitar or bass choice.
- [ ] Check four- and five-string bass with physical MIDI and verify the pitches and cursor by ear and eye.

- [x] Check the Enter Sandman paste, automatic line recovery, all 15 sections and the saved solo with the shared reader.

- [x] Preserve the full editable source of a prepared lesson through Save to Library. Verify changing sections after a reload with and without MIDI.

- [x] Preview pasted text without MIDI, handle alternate tuning labels and annotated solos, offer practice MIDI, and keep the Library backup & restore arrow beside its label.

- [x] Keep editable TAB with the saved passage, restore optional MIDI and score choices, and include the source in scoped exports and library backups. [Player guide](../README.md#practice-from-text-tab)
- [x] Place PDF before Save to Library in Scores and keep library actions together.

- [x] Support the [native text TAB importer](../README.md#practice-from-text-tab), optional MIDI, passage selection, automatic Wait positions, Open File and drops. Share the JavaScript with the sender and require review of incoming text.
- [ ] Try a selected passage with physical MIDI and listen to the difference between estimated spacing and matched rhythm.

## Direct PDF row splits · 2026-12-18

- [x] Draw multiple rows in **Mark measures**, then split or join boxes directly across pages with immediate progress feedback. Browser checks covered renumbering, earlier saved marks and row repair.
- [ ] Check touch placement on a physical narrow screen and confirm the edited PDF reopens on the owner's device.

## Private lesson import · 2026-12-18

- [x] Accept [file-bound PDF positions](LESSON-BRIDGE.md#direct-pdf-positions) with ordinary paired sends. Disposable Chrome verified all 69 boxes and 821 positions on the six-page Beethoven example.
- [ ] Confirm the installed Chrome profile shows the precise cursor after Send and check recording alignment by ear.

## Private lesson import · 2026-12-17

- [x] Receive [MIDI from Lesson Bridge](LESSON-BRIDGE.md#standard-midi-files), keep the original file and convert it for practice. Local Chrome checks included a companion PDF and replacement of an open score.

## Timing files in Media Sync

- [x] [Attach a PDF after opening the digital score](DEV-NOTES.md#combined-file-drops-and-pdf-marking). Verified separate drops in Chrome and confirmation before replacing an existing PDF.
- [x] [Drop a score, recording, timing and PDF together](MEDIA-SYNC.md#load-your-own-recording) or add a recording and timing to the current score. Support score and PDF pairs, show the amber mark when there are no boxes, and keep the reading view checked during marking. [Verification](DEV-NOTES.md#combined-file-drops-and-pdf-marking)
- [ ] Owner check on the usual display. Open a four-file set, review the gap and finish editing. Check the first PDF box, then try View → Mark measures from Notation.
- [x] Load dropped local recordings and review extra bars in a timing file against the recording. Verified the reported GP, Performance MP4 and timing JSON in isolated Chrome, including saved profile reload. [Checks](DEV-NOTES.md#recording-drops-and-extra-playback-bars)
- [ ] Listen through the proposed gap and estimated ending on the usual laptop. Verify the return to measure 6 and adjust the final blue block if needed.
- [x] [Open or drop timing](MEDIA-SYNC.md#open-a-timing-file), review before applying and keep the toolbar row count unchanged.
- [ ] Owner check with a familiar score and recording. Try a file on the usual laptop, listen across a repeat and check Undo.

## Media Sync editor · 2026-12-18

- [x] Put Sync Range before Mode, then Auto-sync and Review matches. Distinguish the two recording modes from the choice to review matches before applying them.
- [x] Distinguish Full recording from Part of recording, show the times on the Sync Range button as soon as Part of recording is selected and explain where to select score measures after analysis.
- [x] Keep Reset timing visible beside Load / options. Keep ±50 ms beside Move/Stretch and label which point or group will move immediately. Move/Stretch still controls dragging and nudging.
- [x] Explain Mark start and Mark end. Label possible recording times as matches, explain the switch to timed measures and keep one Play/Pause control there.

- [x] Group the session, search and horizontal zoom, and active editing controls in three rows. Keep the playhead next to the timeline. Check normal zoom with a short laptop viewport.
- [x] Fill Continuous timing inside the first and last matched measures, preserve repeat passes and the original matches, and call out possible separate performances. Keep marked breaks intact. See [Media Sync](MEDIA-SYNC.md#continuous-performances-and-lesson-breaks).
- [x] Review filled gaps, switch between timing versions, save and reopen, and mark unscored breaks between timed measures without adding another toolbar button.
- [x] Start with Media Sync closed on a fresh launch or reload. Preserve layout preferences and let imported lessons open the editor for timing review. [Chrome checks](DEV-NOTES.md#media-sync-on-startup)
- [ ] Check readability on the owner's laptop with saved panel sizes and practice the first and last matched bars and a spoken break with the Fishman.

## Connected guitar notes · 2026-12-18

- [x] Allow a 15 ms Poly overlap for written slides, bends and exact hammer-on and pull-off destinations, independent of presets. Preserve the original attack clock and raw report order. Count a wheel landing followed by its replacement key once. [Browser checks and saved replays](DEV-NOTES.md#connected-guitar-notes)
- [ ] In one physical Fishman Poly capture, play 5h7p5 followed by a fresh 5, a marked slide each way, a bend and release, a ringing chord and a deliberate wrong fret. Check `polyOverlap` against 15 ms and confirm each written attack counts once. With separate notes and Ignore bends, expect two correct on a 5 → 6 → 7 slide and one on a Forgiving bend, both with zero wrong.

- [x] Ignore connected passing frets on written slides, including Standard and Ignore bends. Verify stepped bends and releases keep their original credit. [Checks](DEV-NOTES.md#connected-guitar-notes)

- [x] Follow individual MIDI notes on slide and bend gauges with Ignore bends selected. Preserve scoring in Hex and Poly, Wait and Realtime. [Checks](DEV-NOTES.md#pitch-gauge-placement-and-preview)
- [ ] With the Fishman sending individual notes, try a B-string slide up and down and a bend and release with Ignore bends. Check for one dot position per reported note. Repeat with the matching pitch-bend range for finer movement.

- [x] Remember [Slide gauge](PLAYER-REFERENCE.md#when-the-gauges-appear) separately for Standard and slide guitar, preserve the independent bend switch and follow both written pitches without changing grading. [Checks](DEV-NOTES.md#slide-guitar-and-live-feedback)
- [ ] With the Fishman connected and its range matched, play the B-string slides both ways in Standard. Check the dot through the two slides and try hiding the gauge while holding a note.

- [x] Default bend and slide feedback to **Near active measure** in notation and PDF. Save position and [show targets before the first pick](PLAYER-REFERENCE.md#when-the-gauges-appear), including paused notes and offline inputs set to Ignore bends. Retire the force switch and the separate Live pitch meter. [Checks](DEV-NOTES.md#pitch-gauge-placement-and-preview)
- [x] Owner confirmed automatic gauge visibility in the browser with the TriplePlay offline on 2026-12-19.
- [ ] Check live feedback on a crowded line, an end bar and a marked PDF. Try the Fishman in Hex and Poly, Wait and Realtime.

- [x] Support ±48 semitones, [pitch resolution without a song](MIDI-INPUTS.md#check-live-pitch-without-a-song), a semitone warning and adjustable background for both practice gauges. [Checks](DEV-NOTES.md#pitch-check-without-a-score)
- [ ] Compare a slow partial bend in TriplePlay Smooth and Step in Hex and Poly. Confirm actual output ranges and channel routing in Guitarcatcher MPE and MIDI Guitar 3. Check the gauge over dense notation on the player's display.

- [x] Add [Slide guitar](PLAYER-REFERENCE.md#slide-guitar) and optional live feedback to Hex and Poly in Wait and Realtime. Standard preserves the fretted rules. [Replay and test notes](DEV-NOTES.md#slide-guitar-and-live-feedback)
- [ ] Verify with a physical bottleneck in both Fishman modes. Approach a single note from above and below, drift past it, hold it, and try consecutive written slides. Check whether MIDI reports fractional pitches. Revisit the hold and approach times with real slide recordings.

- [x] Add [bend accuracy and live feedback](PLAYER-REFERENCE.md#bends-pre-bends-whammy-and-vibrato) across Hex and Poly in both practice modes. Keep Forgiving as the default and separate both controls from presets. [Replay results](DEV-NOTES.md#bend-accuracy-and-live-feedback)
- [ ] Check bars 7 and 8 on the Fishman in Hex and Poly, Wait and Realtime. In Accurate, stop halfway, try the whole bend and release, then repeat with the gauge hidden. Check Forgiving still advances immediately and the gauge is readable at the preferred zoom.

- [x] Add [pitch settling](PLAYER-REFERENCE.md#midi-tracking) to Hex and Poly in Wait and Realtime. [Compare the preset timings](DEV-NOTES.md#pitch-settling-and-chord-replays) using the saved comping reports.
- [ ] On the physical guitar, try Am7 at 80 ms, a deliberately held wrong fret and a released wrong note. Check Poly with the bass alone and with other strings ringing. Repeat in Realtime and confirm the original pick gets the timing credit.
- [x] Recognize [marked slides, hammer-ons and pull-offs](PLAYER-REFERENCE.md#slides-hammer-ons-and-pull-offs) in Poly and Hex, Wait and Realtime. Preserve written bend ranges. [Replay evidence](DEV-NOTES.md#connected-guitar-notes)
- [ ] On the physical TriplePlay, pick once for each connected pair in both input modes. Check Realtime at a comfortable tempo, a repeated note, a bend and a pre-bend release. In Poly, also try a second string ringing on the same channel.

## Player guides · 2026-12-18

- [x] Label the main link **Full Guide**, keep the [Quick start](../README.md#quick-start) brief and link the MIDI summary to [setup and software trials](MIDI-INPUTS.md#try-before-you-buy). [Guide checks](DEV-NOTES.md#full-guide-and-midi-inputs)
- [x] Start the [player guide](../README.md) with a playable exercise. Link the [MIDI comparison](MIDI-INPUTS.md) and [Media Sync walkthrough](MEDIA-SYNC.md) directly from Help. Keep the full practice and recording references available.
- [x] Use the same Markdown for GitHub and the formatted guides. Include a downloadable score and recording and verify the timing example in Chrome.
- [x] Show the player guide’s Quick start in Help and on the welcome screen. Open the walkthrough directly from either Media Sync editor.
- [x] Give Built-in PDF tools and Media Sync their own Player Guide sections. Include a printable First notes example and make the walkthrough available before loading a recording.
- [x] Link the question mark beside PDF in Scores directly to Built-in PDF tools, even before opening a score.
- [x] Open the Player Guide from MIDI tolerance in Practice without changing the preset or expanding the settings.
- [ ] Confirm the TriplePlay channel check on the physical pickup and try the guided exercise at the usual laptop zoom. Check the published links after the next approved site update.

## Library transfers · 2026-12-17

- [x] Open Manage folders even with no custom folders. Check that Cancel stays on the same line after Select All. Verified in Chrome.
- [x] Align Manage folders, Manage scores, Cancel, Active and the Unfiled move destination with Piano Trainer.
- [ ] Before going live, check both drawers with personal long titles and a saved copy on the usual device.

- [x] Verify that merging a renamed copy does not duplicate sync profiles. Restore missing timing links only for the matching recording and edition. See the library restore review in DEV-NOTES.
- [ ] Check a renamed copy and its selected timing after restoring a personal backup in a spare profile.
- [x] **Phase 1. Flexible exports.** Download Trainer File below the saved music download, Export beside score and folder selection actions, and one compatible JSON per selection. Include saved attachments, markings, loops and recording references and related sync profiles. Keep personal history exclusive to full backups. Verify with the owner's own marked scores on another device.
- [x] **Phase 2. Import preview.** Accept multiple compatible JSON files together. Validate each, allow adding or removing files, explain invalid files and flag overlaps within and across files and the library before writing. Default to everything with optional searchable folder and song checkboxes. Preview totals, include dependencies and preserve locations of existing matches. Keep original folders by default, prefer the current folder for individual files and offer Unfiled, existing or new destinations. Allow advanced per-folder mapping and optional PDF/markings, loops, recording links and profiles and history. Default history on only for a full personal restore.
- [ ] Check Phase 2 with personal backups on a second device. Confirm selected PDF markings and recording links and sync profiles after reopening.
- [x] **Phase 3. Independent song copies.** Give each copy its own title, folder, PDF, markings, loop and recording association and timing profiles. Preserve old libraries and backups. Audit content-based lookups before allowing independent edits. Test editing and deleting one copy without affecting another.
- [ ] Try an independent copy of a personal song. Change its loop and recording timing, reopen both entries and check the original.
- [x] **Phase 4. Conflict management.** Explain differences and offer merge missing information by default, add as a copy (Copy 1, Copy 2…), confirmed replacement or skip. Allow a batch default and per-song overrides. Never replace on title alone.
- [ ] Check Phase 4 using a spare library and a personal backup. Verify numbered copies and reopen a replaced song to check sync timing and PDF markings.
- [x] **Phase 5. Manage all profiles.** Group by song, filter by library folder or no matching score, search and sort, show active links and allow selection, export and confirmed bulk deletion with linked-score warnings. Import multiple profile files. Keep independent profiles accessible without separate profile folders.
- [ ] Try Phase 5 on a spare library. Export two profiles, cancel deletion of a linked profile and verify the song reopens with the expected recording and timing.
- [x] **Phase 6. Direct opening.** Recognize compatible Trainer JSON in Open File and drag and drop. Offer import and opening for one song, or the preview for collections. Preserve normal music and PDF opening.
- [ ] Check a personal Trainer File on another device with Import and open. Verify the saved markings, loop and linked timing after reconnecting the recording.


## Development after v1.12

- [x] Trim either end of a PDF line and open or close a gap between measures. See [score and recording checks](DEV-NOTES.md#pdf-line-edges-and-gaps).

- [x] Resize either edge of a measure or row in Mark measures. See [height checks](DEV-NOTES.md#pdf-box-height).

- [x] Repair a saved row and preview later numbering across page breaks. Detect interrupted TAB strings in the [Tall & Tan page check](DEV-NOTES.md#saved-row-repairs-and-tab-barlines).

- [x] Synchronize side-by-side clicks for measure boxes and note-only PDF markings, including an already-active measure after manual scrolling. See [split navigation checks](DEV-NOTES.md#side-by-side-measure-navigation).

- [x] Hide the automatic import setting and retain saved review choices. Receive optional companion PDFs and switch the menu to **Detach PDF or images** for attached pages. [Browser results](DEV-NOTES.md#companion-pages-in-lesson-imports)
- [ ] Check a real lesson with a companion PDF, recording and timing from the installed sender.

- [x] Rehearse the [player ZIP exclusions](PUBLISHING.md#release-maintenance). The extracted archive retained both launchers, all three working demos, the player guide and vendor notices. The Mac launcher has executable Git permissions and passed Bash syntax checks.
- [ ] Verify the first published ZIP that uses the [archive rules](PUBLISHING.md#release-maintenance).
- [ ] Verify native Mac Terminal minimization and browser handoff from Finder. The [launcher tests](DEV-NOTES.md#reopen-the-local-app-from-its-launcher) cover reopening on the existing server.

- [x] Add [headless collection checks](DEV-NOTES.md#headless-score-collections) for opening, rendering, played measure order and optional MIDI input in both modes.
- [x] Correct LilyPond 45i and twelve other verified repeat and jump routes without editing alphaTab. [Playback recheck](DEV-NOTES.md#musicxml-playback-recheck)
- [x] Open five unmarked UTF-16LE exports, prevent unmeasured buzz rolls from hanging MIDI generation and exclude seven impossible GP pitches from practice. [Results](DEV-NOTES.md#musicxml-playback-recheck)
- [x] Review all 40 remaining cross-app routes. Fix nine Guitar routes with independent evidence, including multi-movement returns, jump placement, printed commands and complete verses. [Evidence and limits](DEV-NOTES.md#playback-order-review)
- [ ] Check saved recording alignment and physical MIDI on affected repeats. Revisit the 29 unresolved cases with a complete edition or a reference performance. Avoid inferring missing repeat closes or conflicting GP jump priorities.

- [x] Preserve [zero-duration and trailing graces](DEV-NOTES.md#graces-with-zero-duration) in Realtime after a seek. Browser and automated checks covered the MuseScore example and the late cutoff.
- [x] Allow players to skip or play explicitly hidden pitches and grace notes at the matching position in Wait and Realtime. [Automated and browser checks](DEV-NOTES.md#playing-hidden-notes-and-graces) covered unrelated wrong notes and cross-staff graces. Physical MIDI acceptance remains open.

- [x] Use `dev` for everyday work and GitHub backups. Protect the live `main` branch with a [pull request rule](PUBLISHING.md#development-and-the-live-site). Each merge needs explicit owner approval.

## Stable v1.12, December 16, 2026

[Release notes](releases/v1.12.md) · [GitHub release](https://github.com/ztbishop/guitar-trainer-studio/releases/tag/v1.12) · [Historical to-do entries](TODO-HISTORY.md)

- [x] Install the official alphaTab 1.9.0 package in the main project. Verify all 17 files and retain a separate customized reference for comparison and recovery. Use the [stock updater](ALPHATAB-UPGRADES.md) for future updates.
- [x] Rehearse historical backups and a larger test library in disposable profiles. Keep the original profile intact when reviewing a recording at a new URL.
- [ ] Before using the current personal library, keep a full backup including practice history and separate copies of local media. Rehearse that backup in a fresh browser profile using [the migration checklist](STOCK-READER.md).
- [ ] Follow up on hardware and listening checks with the released build. Inspect dense labels at phone and print widths, compare expressive playback on adjusted scores and check timing on actual takes.

### Starting over in Media Sync

- [x] [Reset timing](MEDIA-SYNC.md) keeps the score and recording, clears the working alignment after confirmation and preserves saved profiles. Chrome checks covered standard, fitted, explanation, draft and alternate auto-sync timing.
- [ ] Owner check with a familiar recording. Cancel once, then confirm on disposable edits and check that Start and End are the only remaining points.

### Reviewing timing that exceeds a recording

- [x] Accept an explicit [version 8 review request](LESSON-BRIDGE.md#proportional-timing-review-lesson-version-8) or offer a fit in Media Sync for complete continuous timing that ends past the recording. Keep grading paused until the user checks the result. Older sends retain their duration checks.
- [ ] Listen to the beginning, middle and end of any fitted recording before approving its timing. A proportion alone cannot account for edits or breaks.

### Importing a modified score with a recording

- [x] Distinguish a hidden Trainer tab from an unavailable recording. Reject a stalled recording or timing outside the media duration and keep the open lesson. [Verification details](DEV-NOTES.md#recording-verification-december-16-2026)

### Pausing on a repeat

- [x] Keep the current pass and beat when pausing synthesized playback, including in a loop on a later pass. Verify Resume and retained grades with the [repeat regression](DEV-NOTES.md#pausing-on-a-repeat-december-16-2026).

### Launcher startup

- [x] Verify that returning players receive the new TAB quick edits. Chrome passed harmonic repair and undo with two previous site versions cached. See [cached text TAB repairs](DEV-NOTES.md#cached-text-tab-repairs).

- [x] Prevent stale modules from breaking startup when the PDF dialog changes. Verified an upgrade from the previous published site and a fresh visit in Chrome. See [cached startup](DEV-NOTES.md#cached-startup-after-the-pdf-update).

- [x] Check that a failed module load offers a retry and the menus work after reloading, even with MIDI permission pending. See [startup checks](DEV-NOTES.md#launcher-startup-december-16-2026).

### Metronome corrections on received scores

- [x] Verify meter changes, count-in, worker clicks and every repeated visit on receipt and library reopen. Preserve per-file corrections in portable full and folder backups. See [the receiver checks](DEV-NOTES.md#reviewed-metronome-and-count-in-transfers-december-15-2026).
- [ ] Listen to a corrected count-in and a recorded changed measure at full and reduced speed. Compare the first attack with a physical controller and reopen a saved copy. Keep the original installation and backup until these checks pass.

## Recording practice

- [x] Switch between synth and recording from Audio and play a metronome aligned with recorded music. [Implementation and checks](DEV-NOTES.md#recording-metronome-and-source-choice)
- [ ] Listen on a physical iPad and desktop with a familiar recording. Check the first beat with count-in off, the return after a spoken break, a loop and a switch back to Synth audio. Confirm that the timing feels right with the usual MIDI setup.

## Practice toolbar

- [x] Keep Loop the width of one icon when off and show the measure numbers only while the loop is active. Check Media Sync suspension and restoration. [Checks](DEV-NOTES.md#practice-toolbar-and-floating-pause)
- [x] Give desktop and iPad users direct icon controls, move only the tools that no longer fit into **⋯ More**, and offer a saved **Display → Hide toolbar during playback** setting with a floating Pause button. [Implementation and browser checks](DEV-NOTES.md#practice-toolbar-and-floating-pause)
- [ ] On a physical iPad Pro, try landscape and portrait with a score and attached PDF. Tap the monitor or **⋯ More → Display**, enable toolbar hiding and check Pause during count-in, Wait, Realtime and a loop. Check that the reading position and result survive Pause. Repeat with the usual Fishman setup.

## PDF markers and menus

- [x] Follow rests and full silent bars without grading them. Share Reset across results and transport. Move count-ins to Tempo, keep Loop Count-in in Loop and save all choices across songs. Rename Visual feedback and move input latency to Settings. [Checks and replay comparison](DEV-NOTES.md#rest-tracking-and-practice-controls)
- [ ] Confirm audible Play, Resume, recording-break and loop counts with the usual MIDI device. Check the rest cue and first note after a silent measure at normal playing speed.

- [x] Keep the PDF cursor and live guide on sustained chords in Realtime when a shorter voice ends. [Both Clair de Lune editions and guitar song checks](DEV-NOTES.md#pdf-cursor-during-sustained-notes)

- [x] Recognize overprinted fret numbers and muted Xs in paired notation and TAB. Check isolated chords against the upper staff. [All of Me and regression checks](DEV-NOTES.md#overprinted-tab-in-companion-pdfs)

- [x] Match the shared Piano and Guitar PDF controls, remove the two-item submenu, and keep Mark measures visible throughout setup and after clearing. [Reset and review checks](DEV-NOTES.md#consistent-pdf-menus-and-reset)

- [x] Expose both clear actions and full reset, move marker descriptions out of the menu and keep the page selector in the marking toolbar. Introduce automatic markers briefly after initial setup. [Menu checks](DEV-NOTES.md#finding-pdf-controls)
- [ ] Check on the owner's usual reading device that the beat hint is easy to notice and the clear controls are easy to find.

- [x] Offer automatic and manual note placement in mapped measures for all playable formats. Use compact markers, explain grading history and preserve corrections. [Detailed investigation and replay results](DEV-NOTES.md#detailed-investigation-and-replay-results)
- [x] Simplify Display and Audio and clarify library, Media Sync and Settings actions. [Browser checks](DEV-NOTES.md#checks-and-follow-up)
- [ ] On the owner's usual setup, check a passage with muted strokes, pause to review mistakes, then check a second arrangement for any dashed markers that need manual correction.

## MIDI input tolerance, December 14, 2026

- [x] Recheck the five remaining disputed Hex marks outside the thumb passage. Keep a rapid low A repeat with its chord when Wait finishes early. [Replay and controls](DEV-NOTES.md#hex-wait-follow-up-on-five-disputed-fret-marks)
- [ ] On the next Fishman Hex Wait pass of bar one, check that the Am7 upstroke leaves X pending and that the following muted stroke advances once. Watch for a separate fast X being swallowed.
- [x] Separate released X strokes from early chords in Realtime, accept fresh attacks over held credit and guard repeated Wait chords in Hex and Poly. Add the optional Hex one-fret correction and diagnostics. [Investigation, private replay materials and results](DEV-NOTES.md#midi-investigation-and-replay-results)
- [x] Put practice setup and presets first. Rename Comping to Chords, group MIDI controls by purpose and show only relevant options. Keep the [preset comparison](DEV-NOTES.md#midi-tolerance-info) under **Presets…** with Apply buttons, matching columns and a Custom indicator.
- [ ] During normal practice, check [the revised menu](DEV-NOTES.md#practice-menu-and-chords-preset) with Fishman Hex Wait and Poly. Confirm the saved choices return after switching back and the results panel still opens Practice history.
- [ ] Review four live reports from the first bar of *The Life of a Fool*. Compare a normal Fishman Hex Realtime pass with a sustained wrong F on chord two, then a normal Poly Wait pass with a muted stroke six. Leave the new checkbox off by default while evaluating real slips. [Recording instructions](DEV-NOTES.md#next-live-midi-checks)

## Generated practice scores, December 14, 2026

- [x] Label practice generation experimental, flag incomplete scans and retry safe layout failures. Missing music still requires a corrected digital score. [Checks and limits](DEV-NOTES.md#recovering-generated-practice-scores)

- [x] Check the printed page for missing cursor positions when creating a practice score or reusing its scan. [Regression results](DEV-NOTES.md#checking-gaps-in-generated-cursor-drafts)
- [ ] Refresh the private Arirang page-one fixture for `tests/run-pdf-positions-browser.cjs`. The current export has 11 gaps and no suggestion on the first gap. The test expects 28 gaps and a suggestion. [Comparison](DEV-NOTES.md#checking-gaps-in-generated-cursor-drafts)

## Image pages, December 14, 2026

- [x] Import images, review scans and keep untouched PDFs and recording taps intact. [Browser results](DEV-NOTES.md#images-and-scanned-pdfs)
- [ ] Check phone photos of bowed pages and uneven lighting on physical touch devices. Current checks use simulated tilt, shadows and perspective.

## Synth sound bank, December 14, 2026

- [x] Offer Standard (Sonivox) and optional High quality (GeneralUser GS 2.0.3) under **Audio**. Keep Standard as the first-use default and remember successful changes. Include both banks in the ZIP for offline use.
- [x] Refresh instruments when changing banks mid-song. The Chrome reproduction checks drum audio beyond the guitar part and preserves the paused position and results.
- [ ] Retest repeated bank changes on the owner's original score and audio setup.

## PDF ensemble practice

- [x] Group connected ensemble staves into one box per written measure. [Scanner checks](DEV-NOTES.md#ensemble-measure-scanning) cover the violin and piano arrangement, unlabeled staves, independent rows and TAB.
- [x] Follow either or both parts on three aligned printed staves, including a reduced upper staff and display-only ties. [Three-staff checks](DEV-NOTES.md#three-staff-beat-and-cursor-checks) cover one violin and piano edition with and without labels, including the incomplete tie links in measure 1.
- [ ] Compare additional duet editions and scans, especially reordered or omitted parts. Confirm the guide falls back safely when the score and print disagree.

- [x] Match the upper notation, use verified fret numbers to fill gaps and grade duplicate TAB copies once. [Notation and TAB checks](DEV-NOTES.md#notation-and-tab-checks) include Poly and Hex input.
- [ ] Investigate the overfull measure 75 in Arirang. The last note and the next downbeat [share one playback event](DEV-NOTES.md#notation-and-tab-checks). Check other editions before changing the playback clock.

## Visible tracks, December 13, 2026

- [x] Keep every practice track visible, including a single active track and older Custom views. Other tracks can be hidden. [Regression checks](DEV-NOTES.md#visible-practice-tracks) cover selection changes and library reloads.

## Multi-part practice and PDF feedback, December 13, 2026

- [x] Practice several pitched tracks together, remember the selection per score and show the selected staves. Keep PDF measure highlighting available independently of beat and mistake marks. [Node and Chrome checks](DEV-NOTES.md#multi-part-practice-and-pdf-feedback) include separate accompaniment and a part missing from the PDF.
- [ ] Check combined parts with a physical MIDI instrument and a published full score, including a shared pitch, independent backing playback and a PDF with different accompaniment.

## Display and instrument controls, December 13, 2026

- [x] Move **Highlight current measure** into **Display**. Offer **Show fretboard** or **Show keyboard** at the bottom right when the instrument panel is closed. [Chrome checks](DEV-NOTES.md#instrument-shortcut-and-display-settings) cover keyboard access, touch emulation, fullscreen, narrow PDF layouts and saved preferences.

## PDF guides and dark menus, December 13, 2026

- [x] Allow written grace notes and marked trill alternations without penalty. Add optional digital measure shading and lighten PDF boxes. [Checks with synthetic MIDI and Chrome](DEV-NOTES.md#optional-ornaments-and-measure-shading) include *Clair de Lune*, notation and TAB.
- [ ] Check grace timing and trills with a physical MIDI guitar in Poly and Hex, including a following required pitch shared with the trill.

- [x] Exclude explicitly hidden notes from grading, Wait stops and PDF targets. [Measure 26 checks](DEV-NOTES.md#hidden-notes-in-practice) confirmed 15 pitches across two chords in *Clair de Lune*. Physical MIDI acceptance remains pending.
- [x] Restore confirmed MusicXML cross-voice ties for practice. [Measure 61 and full-score checks](DEV-NOTES.md#cross-voice-ties-in-practice) cover Wait, Realtime and PDF feedback. Native accompaniment may still sound a second attack.

- [x] Center compact live and review marks on matched or saved heads. Follow tied beats without adding targets. Make the transparent fullscreen icon easier to see. [Browser checks](DEV-NOTES.md#compact-horizontal-pdf-markers) include *Clair de Lune* and generated notation above TAB.

- [x] Make the vertical PDF cursor work from the checkbox, with or without the beat line. Preserve saved positions and gaps. [Chrome results](DEV-NOTES.md#automatic-vertical-pdf-cursor) include notation above TAB and *Clair de Lune*.
- [x] Follow verified tied heads in Realtime and hold the last line when a tied beat has no confirmed head. [Regression checks](DEV-NOTES.md#automatic-vertical-pdf-cursor) cover ties, fresh attacks and rests.
- [x] Restore readable disabled controls, hints and the MIDI preview in dark menus. [Menu checks](DEV-NOTES.md#dark-menu-contrast) cover desktop and phone layouts.

## PDF measure scanning, December 13, 2026

- [x] Verify the automatic beat line without cursor setup. Fix the single-chord fallback, the active border offset and hidden playback events appearing as missing marks. [Browser results](DEV-NOTES.md#automatic-pdf-beat-line) cover four widths, click placement and older saves.

- [x] Check cursor positions against expected pitches and timing. Recover omitted Audiveris measures when supported by the layout. [Clair de Lune results and limits](DEV-NOTES.md#pitch-and-timing-checks-for-pdf-cursors) include both setup paths.

- [x] Place vertical cursor marks from the digital score or by hand without Audiveris. [Browser results and pending hardware checks](DEV-NOTES.md#vertical-cursor-without-audiveris-2026-12-13) cover estimated positions, partial saves, reopening and playback.

- [x] Use printed MusicXML positions for the beat line and make the fullscreen button transparent while keeping its touch area. [Chrome checks](DEV-NOTES.md#musicxml-beat-placement-2026-12-13) also verified the existing split and join tools.

- [x] Preview MusicXML joins and splits before saving. [Browser checks](DEV-NOTES.md#pdf-measure-scanning-2026-12-13) covered switching drafts, stepping through changes, manual edits, cancellation and reopening.

- [x] Locate the first likely extra or missing divider with MusicXML. [Show issue checks](DEV-NOTES.md#pdf-measure-scanning-2026-12-13) cover the original overcount, a missing divider, correction and cancellation.
- [x] Report the first page past the written score and the final measure label. Identify conflicting measure numbers and pages. Keep invalid drafts unsaved.
- [x] Correct the 91-box scan of the 72-measure *Clair de Lune*. [Scanner and browser checks](DEV-NOTES.md#pdf-measure-scanning-2026-12-13) cover automatic numbering, saving and reopening. Faint scans and other editions still merit visual review.

## Printed note positions, December 12, 2026

- [x] Undo individual note position changes across measures and keep the missing count visible while scrolling. [Browser checks](DEV-NOTES.md#undo-pdf-note-positions)
- [x] Keep Mark measures focused on boxes. Group optional Audiveris setup, import, scan reuse and saved position management under Precise note cursor.
- [x] Align markers to strong five-line notation matches within boxes. Use verified TAB columns to fill gaps and short dashed estimates where uncertain.
- [ ] Check the automatic guide on a physical tablet during playback and verify a fresh local run through **Add note positions… → Audiveris options** (or **Edit note positions…** after saving).

- [x] Use a trusted score for practice. Offer PDF + recording or pairing when opening a PDF, including an empty-stage drop.
- [x] Import Audiveris MXL positions, run optional local analysis and review or reopen saved positions by track. Keep boxes and positions independent. Restore both kinds of PDF in a mixed backup.
- [x] Allow MusicXML and MXL to use the same attached TAB PDF projection as MIDI.
- [x] Follow Auto-advance on click when accepting a suggested note position.
- [x] Keep the PDF review usable with high and low notes, reject crossed marks immediately and save partial reviews.
- [ ] Verify a mixed notation/TAB page with the Fishman in Wait and Realtime, across an ending, a gap and a track change. Check Mac launcher discovery separately.
- [x] Add experimental **Create practice score from PDF** through the desktop launcher. Preview one part, sounding octave and repeat visits before opening. Reuse its layout and optionally match printed TAB on the original PDF.
- [ ] Compare more editions against trusted arrangements, including a pickup, multiple voices and alternate endings. Check pitch, rhythm and repeat order independently of cursor and TAB coverage. Leave automatic repair of missing music out of scope.

- [x] Prototype MIDI fretboard positions from attached digital guitar TAB. Test Arirang, a second digital edition, and image-only TAB.
- [x] Audit the 214 missing Arirang attacks. Recover 195 through text extraction and phrase matching and identify the 19 printed unisons.
- [x] Display the printed unisons on those final 19 attacks and grade each single MIDI pitch once.
- [ ] Try the TAB PDF source during physical guitar practice, including a passage with unmatched attacks.

- [x] Keep the MIDI fingering action on the desktop Scores toolbar and scroll long libraries within their lists. The owner confirmed dual-source practice works.

- [x] Open one dropped Guitar Pro, MusicXML or MIDI file from the empty notation pane and keep the current session on rejected drops.

- [x] Bring a clipped digital measure into view when Wait advances with Auto-scroll enabled. Verified in split view with synthetic MIDI.
- [ ] Confirm measures 8–12 on the owner's external monitor with the original Guitar Pro score, PDF and video.

- [x] Bound companion PDF strips to two measure visits during practice and review only mistakes on pause or completion in PDF and Split.

- [x] Keep live red staff and tab feedback through the following measure in Wait and Realtime, with green near the cursor and full review on pause or completion.
- [x] Limit live staff and tab redraws to the notes around the cursor and restore the attempt on pause or completion. Settle eligible Wait chords when the browser clock check runs late.
- [ ] Confirm live feedback and paused mistake review on a full-length Fishman performance in the owner's usual browser.

- [x] Keep the opening Wait target and idle note preview on the first attack when a synced recording seek lands up to two ticks late.

- [x] Add optional ringing-chord support before X in Wait. One normal Fishman replay recovered both late strokes. Three muted substitutions, the earlier muted take and the clean take kept their original advances. Live acceptance pending.
- [x] Separate two short released rakes before X in Collect, and protect the X after a late Hex chord correction. Eight saved Fishman takes replayed. Live acceptance pending.

- [x] Allow one missing pitch after a completed written rake with at least three different correct pitches. Four-, five- and six-pitch voicings covered in Hex and Poly Wait tests. Live testing of larger chords pending.

- [ ] Run the [software MIDI and Realtime comping comparisons](DEV-NOTES.md#comping-follow-up-for-software-midi-and-realtime--2026-11-30), including the proposed optional partial-chord progression and its deliberately incorrect controls.

- [x] Recover a range-filtered Wait Hex onset when its immediate same-string bend resolves to a pending written pitch. Two Fishman E4s recovered in replay. Live acceptance and separate Realtime timing evidence remain pending.

- [x] Allow a third verified ringing tone with Two on a repeated Wait chord immediately before a written X. Normal and deliberately muted Fishman captures replayed. Live player acceptance pending.

- [x] Retain a later Hex attack on the written string as ringing evidence for a unique chord pitch. Six capture replays completed; live Fishman acceptance pending.

- [x] Apply comping defaults to Fishman Hex Wait and preserve saved choices. Software Poly comparison remains pending.

- [x] Protect a written Wait X from the preceding chord retry. Both Am7 capture transitions replayed with One held note. Physical acceptance of separate rakes at 112 BPM is pending.

- [x] Reduce live MIDI capture overhead and verify a full Chrome download with Wait settings and raw messages. Owner check pending with the Fishman and the reversing jazz strum.

- [x] Book mode (use score line breaks) preserves authored GP row counts or MusicXML new-system breaks shared by the visible tracks. All layouts use the saved note spacing. The opt-in Parchment patch centers naturally sized rows and expands the score surface for long rows. The host follows native measure bounds on bar changes, including backward jumps. Fit to window is the default and the fallback for ungrouped files.

- [x] Remember Compact, Normal or Roomy note spacing for notation and tab.
- [x] Remember the notation/tab layout in Display. Owner reading-comfort check pending for horizontal playback.

Guitar grading, PDF companions, MIDI import, Auto-sync and library recovery are implemented. The current milestone is normal practice with the released features. Physical Fishman response and personal take preferences are optional owner checks. Recording comparisons, browser recovery and fixture coverage can be tested by the project maintainer. The remaining timing ideas below are accuracy research.

- [x] Show notation and a companion PDF side by side with independent zoom and scrolling, a draggable divider, and shared playback, loop and grading feedback. See [the Piano Trainer Studio follow-up prompt](#optional-for-later).
- [x] Find measure boxes inside selected PDF excerpts and number passages across pages in both marking editors.
- [x] Scan several selected PDF areas together and save their measures as one continuous song.
- [x] Keep chord diagrams visible during companion PDF Auto-scroll with a zoom-aware margin and a remembered spacing choice for each PDF.
- [x] Remove the Trainer’s recording size and duration cutoffs from whole-file and ranged Auto-sync, local waveforms, PDF timing comparisons and saved recording times.
- [x] Decode only the selected audio in large local recordings. Checked 0:01–1:01 of the 340 MiB *All of Me* video with the matching score.
- [x] Limit Auto-sync to a recording range set from the playhead while retaining full-video times for the detected music.
- [x] Put the companion PDF switch beside Scores, retain Realtime results on recording Pause, and add independent Play and recording-break count-in choices.
- [x] Correct the slow count on the Arirang folder export and keep the recording count audible when the synth is muted. Verified with Chrome audio measurements.
- [x] Close the November 28 issue list at the owner's request. Wait-mode explanation playback was skipped. The December 17 request superseded the earlier deferral of interior Continuous gap filling.
- [x] Check *The Life of a Fool* across measure 16 with the supplied original timing and downloaded score at desktop and ultrawide widths. See the November 28 development notes.

- [x] Find a first-note PDF guide anchor on image-only system openings with recognizable noteheads.
- [x] Keep Media Sync open when Auto-sync completes.
- [x] Save recording references for standalone PDF entries and remove their legacy media copies.
- [x] Shift a range of standalone PDF taps or clear all taps for the current recording.
- [x] Mark recorded repeats and save standalone PDF/recording pairs to the library.
- [x] Use one shortest-duration strip per companion PDF chord, with one retained chord result.
- [x] Add a timed beat guide to companion PDFs, with live and retained colors controlled by Staff feedback.
- [x] Choose a bundled synth sound for a melodic track in Audio and restore the score's original instrument changes.
- [x] Allow Fill gaps on a continuous performance with unmatched opening or closing measures, and identify the estimated ends in the editor.
- [x] Offer a remembered Fretboard or Keyboard view and verify pitch feedback on the Arirang MIDI with both companion PDF editions.
- [x] Fit the full practice keyboard across desktop and phone panels. [Keyboard layout checks](DEV-NOTES.md#full-width-practice-keyboard) cover edge keys, resizing and access to the controls.
- [x] Review a full PDF scan across page boundaries and accept all pages together.
- [x] Map a range of playback visits to existing printed boxes for repeats, alternate endings and coda jumps. Remember custom repeat mappings with the PDF and its score.
- [x] Save a library score’s loaded recording and sync profiles together and reconnect a moved recording.
- [x] Test a continuous recording’s closing run against a MIDI export with trailing empty measures and compare its selected timings with the Arirang GPX.
- [x] Restore companion PDFs, edited measure boxes and recording references from saved scores. Include PDFs and timing in portable library backups and support reconnecting a missing recording.

- [x] Scroll continuously through PDF pages, follow the saved Auto-scroll setting in both PDF workflows, and return from notation with Show PDF.
- [x] Give companion PDFs the full reading area and reopen the marking toolbar from Scores → PDF.
- [x] Clear all printed boxes for one companion score/PDF pair from the PDF menu.
- [x] Verify that Reset reveals the companion PDF box at the score or loop start after browsing away, and identify unlinked printed measures when clicked.
- [x] Compare PDF-only timing with verified TrueFire timing on a syncopated lesson. Offer per-passage audition, explicit application and restoration. Even spacing remains the default. See DEV-NOTES for the single-note and chord results.

- [ ] Listen to optional per-point comparisons on additional performances. Current timing is the initial choice for each point.

- [x] Refine existing points between two fixed blue timeline markers after Fill gaps, with cached audio and one-step Undo.
- [x] [Compare standard point refinement against saved timing on Connecting Intervals and Low Bass Note](AUTO-SYNC-BASELINE.md#refinement-after-fill-gaps-on-two-saved-lessons). A poor outer pin moved an accurate measure into a break. Test audition or protection for large shifts before broader automatic use.

- [x] Use the strict seven-measure take comparison in lesson Auto-sync and show verified fill groups for listening when the ordinary search has no matches. [Results and player checks](AUTO-SYNC-BASELINE.md#whole-phrase-take-selection-and-searches-with-no-initial-match)

- [x] Use the selected online recording for timing-blind analysis with a compatible lesson sender when the direct read fails.

- [x] Benchmark lesson Auto-sync across 200 archived lesson pages. [Coverage and per-lesson results](AUTO-SYNC-BASELINE.md)
- [x] Test one-sided recovery across the remaining 44 gaps, including projected attacks in marked breaks. [Results and wrong-performance case](AUTO-SYNC-BASELINE.md#partial-recovery-beside-a-recording-break)
- [x] Offer missing-measure takes in audio draft review with a two-second lead-in, explicit selection and undo. Country Shuffle Electric Guitar Rhythm and The Phrygian Mode are the paired controls. Owner listening feedback is pending.
- [x] Test all 65 missing runs and apply the phrase check supported by synced measures on both sides. [Comparison and remaining gaps](AUTO-SYNC-BASELINE.md#recovery-between-two-synced-measures)

- [x] Recover short runs between synced visits in Auto-sync. Checked five saved lesson pairs, Jazz Discovery measures 15–17, recorded explanations and withheld second passes. [Results and limits](DEV-NOTES.md#auto-sync-across-several-missing-measures-november-22-2026)
- [x] Compare neighboring measures to distinguish competing takes. Tested Quartal Harmony, Connecting Intervals and three saved controls. [Results and limits](DEV-NOTES.md#choosing-a-repeated-take-from-its-neighboring-measures)
- [x] Verify chord attacks at the boundaries of a newly selected take. Quartal Harmony measures 8–9 now land within 0.15 seconds of the published boundaries. [Results](DEV-NOTES.md#verifying-bar-lines-after-a-repeated-take-moves)
- [x] Verify a delayed chord attack after a nearly shared bar line. Quartal Harmony’s measure 10 ends within 47 ms of the published time. [Results](DEV-NOTES.md#checking-a-delayed-downbeat-after-a-nearly-shared-bar-line)
- [x] Run a blind comparison on 12 accepted Lesson Bridge pairs from five courses. [Coverage, accuracy and gap overlap](DEV-NOTES.md#blind-auto-sync-comparison-across-five-truefire-courses)
- [x] Recover missed lead phrases and choose chord demonstrations from neighboring measures. Compared 17 saved lessons and three additional held-out recordings. [Results and remaining errors](DEV-NOTES.md#recovering-melodies-and-chord-changes-from-neighboring-measures)
- [x] Tighten late opening chords and extrapolated final chord releases. Compared all selected boundaries on 24 saved lessons. [Results and remaining take errors](DEV-NOTES.md#ringing-chords-at-the-start-and-end-of-a-lesson)
- [x] Check final takes against the preceding chord progression in Chord Scales 1, 5 and 8. Compared 24 saved lessons and timed old and new Auto-sync builds. [Results and limits](DEV-NOTES.md#choosing-the-final-take-from-the-preceding-chord-progression)
- [x] Screen final single-note measures separately against saved reference boundaries. Of 34 eligible archived examples, 16 ended within 250 ms, 12 earlier and 6 later. Investigate audible release evidence before changing the estimator. [Selection and limits](AUTO-SYNC-BASELINE.md#final-single-note-measures)
- [ ] When a lesson draft has missing musical measures between known spoken breaks, test a passage-level fill in the draft reviewer. Use mapped measures on both sides within the same musical passage as pins. Preserve explicit break times and repeat passes, leave ambiguous gaps for review, and compare against reference timing before extending grading.
- [x] Allow a continuous recording's applied audio timing to become a separate set of standard sync points. [Arirang conversion and grading coverage](DEV-NOTES.md#filling-the-gaps-of-a-continuous-performance)
- [x] Reopen the original Arirang score and video and verify that Fill gaps covers measures 69–72 on pass two starting at 2:55.31. The two bounding downbeats agreed with three saved audio alignment estimates within 53 ms. Interior downbeats still vary with the rubato. Listening feel and physical input are separate checks.
- [x] Add Continuous music to Auto-sync for uninterrupted performances. [Arirang and saved lesson comparisons](DEV-NOTES.md#continuous-music-in-media-sync)
- [ ] Listen to the recovered Arirang opening, repeated figures, holds and final chord, and check their grading with a physical MIDI guitar.

- [ ] With a Fishman in Realtime, play the first attack of the ties in Jazz Discovery 98027 measures 8 and 14. Check that the following gap adds zero misses and the next synced attack earns credit.
- [ ] Check measure 2 of Quartal Harmony in Lydian Mode (98109) with a physical MIDI guitar. Let its four notes ring through the break and check the next chord in measure 3.
- [ ] Evaluate per-passage recovery for conflicting time anchors. The reviewer shows the blocking check beside **Use reviewed timing**.

Check Auto-sync on a familiar lesson, then reopen Edit sync and time a missing measure.

Local listening check: audition the backward suggestion for Jazz Discovery measure 2 and check a score click on a familiar repeated pass.

Local acceptance for audio timing: click a missed measure on the score, set its first beat from the video, then check the colors and the following measure in playback.

For a loaded recording, **Use reviewed timing** also offers playback when grading checks fail. The text beside the button describes exactly which behavior is available. Empty mappings can be filled in the draft editor.

The local draft editor can now activate confirmed passages through **Use reviewed timing**. For a draft without a usable passage, check the reason beside the review controls. Zero-length opening rests and reviewed gaps have targeted regression coverage.

The [v1.11 release notes](releases/v1.11.md) describe the December 1, 2026 baseline.

## Practice workflow audit, 2026-12-12

- [x] Protect timing when replacing a score or recording, flag stale PDF backups and preserve a take while preparing a disabled loop.
- [x] Add starter actions, MIDI status, ungraded listening, practice review, keyboard focus handling and transparent printed measures in Dark mode.
- [x] Defer library reads, reduce repeated playback calculations and speed up backup conversion.
- [x] Preserve the current session if a replacement score fails while preparing notation or playback.
- [x] Preview active loop slider drags until release and prevent a recursive seek when switching a later loop to recording.
- [x] Keep the previous breakdown while preparing a retry and show mode, tempo and loop in the compact Practice panel.
- [x] Read the library list through index keys and verify the upgrade with synthetic large files, rollback, backup and restore.
- [x] Add the Guitar Trainer Studio welcome title, demo, recent library shortcuts, MIDI setup and Quick start.
- [x] Offer a temporary keyboard on pitched tracks without usable fretboard positions. Keep the selected instrument preference, timing and grading intact.
- [x] Restore per-score loops and validated standalone PDF recording loops while paused. Keep the range when Loop is off.
- [x] Fit up to three recent entries in the available welcome area. Match Piano's 12px score and PDF corners, 7px instrument corners and single 1px borders.
- [x] Show effective BPM, provide an instrument shortcut and add Retry and a local 50-entry practice history.
- [x] Keep Practice and Tempo labels short, show the active range on Loop and keep results and BPM beside Settings. Reclaim the outer workspace margins.
- [x] Offer temporary review passages in results and matching history entries. Include saved loops in library and folder transfers, with personal history in full backups only.
- [ ] Try a second repeat with Fishman input and confirm the temporary loop and previous selection on a physical tablet.
- [ ] Try saved loops and Retry on a familiar repeated passage with physical MIDI. Check the instrument panel × and restore shortcut, pane edges and PDF taps on a real tablet.
- [ ] Check a real Fishman Connect in Poly and Hex. Listen, switch to graded playback and try a paused loop on a familiar song.
- [ ] Check the smaller toolbar, sync confirmation and PDF controls on a physical touch device.
- [ ] Check the one-time index build, first menu opening and full restore with a large real collection.

## Practice and recording changes in v1.1.0

- Reviewed recording timing can activate when the generated guitar playback proves that a ringing note ends before a spoken passage or exactly at its start.

- Media Sync groups **Time to apply (s)**, **Playhead (s)** and **Use playhead time** together. Zoom in for more beat labels. Save profile keeps edits across sessions.

- Online draft timing opens directly in Media Sync when **Import helper lessons automatically** is enabled. Local recordings still need a file selection.

- **Loop → Speed Trainer** increases Realtime synth speed after a chosen number of completed loops. Try a short loop with Loop Count-in and listen for the next pass’s tempo as it increases. [Tempo and Loop](../README.md#tempo-and-loop)
- **Media Sync → Drag / nudge → Stretch selected section** adjusts a passage against a pinned final marker. On a real recording, listen at the first and last points, then try Undo before saving. [Alignment controls](MEDIA-SYNC.md#alignment)
- **Show timeline below toolbar** gives a left-side video a full-width seek bar. Try seeking into a spoken break and clicking **Skip to music** beside **Edit sync** under the video. The title and Float video are under **ⓘ Recording info**. [Video layout](MEDIA-SYNC.md#video-position)

## Complete and shipped

- **Practice.** Wait and Realtime, count-in, tempo, loops and repeat-aware navigation, retained feedback, and adjustable chord and input tolerances. Written bend ranges default on for Hex and Poly, including affected notes in chords. Both modes grade pitch. [Player guide](../README.md#practice-modes-and-feedback)
- **Score display.** Native notation and TAB, independent feedback and track visibility, fretboard options, appearance, fullscreen, and print. The bundled alphaTab 1.9.0 upgrade is installed and qualified. It includes native layout improvements and preserves the supported repeat-bar, tie, and guitar-technique handling. [Upgrade record](DEV-NOTES.md#installed-alphatab-190--2026-11-20)
- **Library.** Score folders, search and management, original-file downloads, folder export, and browser library backup/merge with saved sync profiles. Keep separate copies of recordings and browser preferences as needed. [Library guide](SCORE-LIBRARY.md)
- **Recording alignment.** Media Sync supports individual and grouped point edits, Undo/Redo, and saved profiles. Verified lesson timing can represent explanations and unscored breaks. Optional Draft timing provides visual preview and editing while review is pending. HTML recording reload retains the score, timing, and paused position. [Media Sync guide](MEDIA-SYNC.md) · [Draft timing](DRAFT-TIMING.md)

The owner previously confirmed basic Hex and Poly input, Wait progression, Realtime feedback, repeat playback, and tempo/loop controls on their setup. The v1.0.2 release checks passed 895 automated tests with eight optional fixture skips, verified the installed vendor files, and covered playback and recovery with synthetic video in Chrome. [Development notes](DEV-NOTES.md#v102-release--2026-11-20) · [Earlier owner confirmations](TODO-HISTORY.md#current-status)

## Still to check in normal use

- [ ] Confirm that scrubbing the owner’s streamed lesson in Realtime, skipping its intro and resuming the later take all work in the normal browser session.

- [ ] In a lesson with repeated pickups, audition two takes and compare the highlighted bar with draft review.

- [x] Rerun blind Auto-sync on the saved *Devil Inside* GPX and recording. It selected 12 visits, including the slower take at 3:20.28. The verse at 4:34 remains unmapped. [TrueFire course, lesson 6, Main Riff Guitar](https://truefire.com/guitar-song-lessons/song-devil-inside/c2690)

- [ ] Try the longer riff search on another previously unmatched lesson. The *Devil Inside* score itself labels 1:11 and 3:20 as demonstrations of the same intro. A time-constrained search located both, and found a weaker candidate for the separately labeled verse at 4:34.56.

- [ ] Try **Suggest sync points from audio** on a familiar guitar lesson with spoken breaks and a repeated demonstration. Compare the preferred take and its measure boundaries with independently supplied Soundslice timing. Listen through one break and confirm practice resumes at the chosen pass.

Use v1.13 in your usual browser with your usual guitar. A few representative passages are enough to make this useful.

- [ ] **Fishman in Wait and Realtime.** Try a short passage with a repeated note, a chord, and a written bend or pre-bend. Check releases, Pause/Resume and a short loop. Compare Hex and Poly if you use both. For a reproducible mismatch, record the measure, input mode, and expected and actual feedback. [MIDI and practice guide](../README.md#getting-clean-midi-from-a-standard-guitar)
- [ ] **A real synced recording.** Listen through a musical passage and a spoken break, seek back to the music, and check that the TAB follows what you hear. If a read error occurs, check **Reload recording** with that source. If you encounter incomplete timing, review one draft and verify or place its missing endpoints by ear. An arrangement that differs from the recording may need a matching score or separate reference video. [Media Sync guide](MEDIA-SYNC.md)
- [x] **Restore a backup in a fresh browser profile.** Chrome restored scores, folders, six sync profiles and a companion PDF with edited boxes. The separate missing-recording check reconnected the file and recovered its original sync points. [Library guide](SCORE-LIBRARY.md)

Mac Finder launch, physical printing, touch layout, and other devices or recording providers can be checked when you use them. Detailed lesson-specific listening notes remain in the [historical checklist](TODO-HISTORY.md).

## Planned Media Sync and PDF work

- [x] **Guitar Trainer automatic timing drafts.** The browser searches three-measure passages, suggests takes in playback order and refines a continuous passage between two user pins. The player can audition alternate takes and leave explanation gaps. [Using timing suggestions](MEDIA-SYNC.md#suggest-sync-points-from-audio)
- [x] Compare pinned passage refinement on three lessons. Trackswitch improved quarter-second accuracy on interrupted lessons. Both matchers found all eight second passes of the continuous exercise. The trainer now offers a local alternate start for audition when its two estimates differ by more than ¼ second. [Passage comparison](DEV-NOTES.md#pinned-passage-comparison-across-three-lessons)
- [ ] Check additional independently timed lessons before adding a trackswitch runtime or changing the automatic selection. Include inaccurate passage pins, speech over guitar, written repeats, and sections where the current timing already sounds right.
- [ ] **Check accuracy on lesson recordings.** Keep reference sync points hidden during prediction. Report whole-lesson results separately from results given approximate passage bounds. On one spoken lesson the tested blind methods missed all 8 stops and 9 restarts at a quarter-second tolerance. With approximate bounds, trackswitch placed 21 of 31 interior starts within that tolerance. String Space placed all 18 starts within it on a separate continuous exercise. Recheck any browser implementation. Consider a local speech detector as a source of gap suggestions and test speech over playing before relying on it. Explicit licensing for String Space's own implementation is pending. [AudioLabs passage matching](https://www.audiolabs-erlangen.de/resources/MIR/FMP/C7/C7S2_SubsequenceDTW.html) · [Sync Toolbox](https://github.com/groupmm/synctoolbox) · [String Space](https://github.com/clark970417-eng/string-space)
- [x] **Offline PDF practice with a companion score.** Attach a local PDF, mark page-relative boxes and follow the current written measure through playback and loops. Both Arirang layouts passed browser checks. Owner acceptance with a physical MIDI instrument remains open.
- [x] Suggest editable PDF boxes per page, group notation with TAB, and use accepted measures for seeking and loop shading. Tested both Arirang layouts and the TrueFire Bernie Song PDF.
- [x] Scan the entire PDF from either marking editor, carry numbering across reviewed pages, and group PDF and library tools in the Scores menu.
- [x] Verify the PDF and Library backup & restore dropdowns open beside their own Scores buttons at desktop and phone widths.
- [x] Correct the four known Arirang divisions, verify both control PDFs against their previous coordinates and allow bounded shared-barline corrections on saved and proposed boxes.
- [ ] Broaden detection checks to skewed scans, piano grand staves and multi-column layouts. [AudioLabs measure-box reference](https://www.audiolabs-erlangen.de/resources/MIR/2019-ISMIR-LBD-Measures)
- [x] **PDF with a local audio or video recording.** Find printed boxes before timing, tap starts and passage ends, correct drift, seek, change tempo and loop a timed passage in ungraded realtime practice.
- [x] Compare PDF audio estimates with even spacing on 18 archived recordings, including marked breaks. Show conservative per-measure suggestions and allow listening before applying.
- [x] Use the pulse near a tap to flag the misleading M10/M11 accents in Chord Scale 7. The reviewer suggests keeping even spacing and adding a closer tap.
- [x] Protect already-close Easy Guitar FYLT M95/M96 and Acoustic Guitar FWYS M10–M12 starts when a steady bass pattern emphasizes an offbeat. Keep Single-Note M26/M27 as controls.
- [ ] Owner listening checks on rubato and repeated takes remain open.
- [x] Use an optional Guitar Pro part for MIDI fretboard practice. Remember its reference through Save to Library. Physical instrument acceptance remains open.
- [x] **Standard MIDI File as a companion.** Local conversion supplies selectable parts, pitches and a measure timeline. Assign any converted measure to a printed rectangle, including multiple measures at the same printed location for expanded repeats.
- [ ] Check real MIDI exports with pickups or missing meter. A box can correct the visual assignment. Correcting a beat or bar boundary inside the converted score would require a change to the score itself.
- [ ] **Evaluate Piano Trainer after the guitar workflow works on real lessons.** Keep audio analysis, timing by playback pass, and PDF page coordinates independent of the renderer. Assess a Piano Trainer adapter for its OSMD score, transport, MIDI import and feedback before planning Media Sync there.

## Optional for later

- **Piano Trainer Studio follow-up.** Guitar Trainer Studio now offers **View → Side by side** for digital notation and a companion PDF.

  **Prompt to use later in Piano Trainer Studio**

  > Add an optional side-by-side practice view for a digital score with an attached companion PDF. First check Piano Trainer Studio's supported score formats, PDF measure mapping and feedback. If a prerequisite is missing, identify it before expanding the work. Use the existing view control, where available, to offer Notation, PDF and Side by side. Put digital notation on the left and the PDF on the right, with an adjustable divider and a scrollbar for each pane. Keep the keyboard and any video in their usual locations.
  >
  > Drive both panes from one playback position, loop and MIDI grading session. Keep the existing notation zoom and put an independent, remembered PDF zoom slider below the PDF in both layouts. With Auto-scroll on, each pane should reveal the current music in its own layout, including on repeats, seeks and loop restarts. Follow printed measures vertically and horizontally and follow the active beat across a measure wider than the PDF pane. With Auto-scroll off, let me browse each pane independently. Preserve piano staff and keyboard feedback and show the PDF's supported feedback at mapped printed measures. Keep single-view practice available on smaller screens.
  >
  > Reuse Piano Trainer's own renderer and playback events. Render PDF pages near the viewport and update feedback overlays as notes change. Compare playback smoothness and memory with single-view practice on a long grand-staff score, including page turns and divider resizing. Check that playing the same passage earns the same result in each view.

- **Follow mode.** Decide whether the score cursor or the accompaniment should follow the player's timing before designing the feature.
- **Other instrument setups and practice tools.** Consider deeper bass and extended-range fretboard support, coordinated score transposition, automatic latency calibration, or scale/chord-tone overlays when a specific workflow calls for them.

For an unusual score or recording, investigate the specific example when it affects practice. Keep the source score and timing evidence so the problem can be reproduced. [Development setup](DEVELOPMENT.md)
