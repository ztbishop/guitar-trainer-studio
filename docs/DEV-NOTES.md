For the active checklist, see [Current status and to-do](TODO.md). Older entries record decisions, test evidence, and pending work as of their dates.

## Pitch-bend and latency help

Settings shows the range-matching instruction with expandable details and puts Realtime only in the latency label. The [Fishman setup guide](MIDI-INPUTS.md#step-and-trigger-for-strumming) explains how to distinguish a new MIDI note from a held pitch change. Keep ±12 on both ends for the planned mode comparison. The existing captures show extra attacks but do not establish whether pitch fluctuations caused them or whether a smaller matched range would help.

Node 24 passed 1,921 tests with five optional fixtures skipped. Isolated Chrome checked keyboard and pointer help, four Settings widths, saved input values, and navigation to the new MIDI guide section. The browser checks used synthetic MIDI.

The [Fishman setup guide](MIDI-INPUTS.md#choose-a-fishman-bend-mode) recommends Trigger with Forgiving for occasional written bends, Auto for mixed songs, and Smooth with Moderate or Accurate for bend practice. All three use ±12 on both ends.

## Classical fingerstyle on single-channel MIDI

Exploratory test at `36a9330`. Synthetic note messages went through the MIDI router and actual Wait controller or Realtime session. Targets were constructed directly, with each tremolo attack written separately. No audio detection, score import, browser rendering or pickup was tested. No app changes.

All 2,250 clean runs completed with every attack matched to its intended target. Five patterns × three modes (One at a time, Together 200 ms, Realtime) × five spacings × ten timing seeds × three treble velocities (1, 12, 42 against bass 115). Each run had 32 targets. Used Soloing with a 30 ms brief filter, 25 ms input delay and independent timing variation up to 14% of spacing capped at 15 ms. Moving melody over a bass held for 3.6 steps, thumb plus three repeated treble notes, arpeggios and single-note repeats used 50, 65, 80, 100 and 125 ms spacing. Four-note rolls spanned 110 ms with 300–700 ms between chords.

Separate controls at 125 ms spacing unless noted below.

- Cutting the sustained bass short still scored 100%. This checks written attacks, not sustain technique. Releasing and retriggering the bass once per four steps added eight wrong notes to 40 correct in the moving melody (83% in either mode).
- Losing the middle treble pick in the second tremolo group left one Realtime miss (31/32). Continuing without correcting in Wait left 16 targets pending. Delaying the previous release until 5 ms after the next same-pitch onset produced the same issue. The router suppressed the onset as a held duplicate. Stopping and supplying the missing note 90 ms late completed the exercise in both modes.
- Conversely, a 10 ms treble attack followed by another 10 ms attack on the same pitch 15 ms after the first onset could fill the next omitted tremolo target in both modes. The first pitch had released. Compare real retrigger spacing before considering a filter. A global lockout could suppress intentional picking.
- A 30 ms brief filter removed a 12 ms stray note. It also removed the extra penalty for a 24 ms wrong replacement, though the intended pitch still went missing. Start with Soloing unchanged and compare a custom filter only if needed.
- At 65 ms spacing with 70 ms artificial delay and ±10 ms variation, Realtime averaged 43.3% over 20 seeds and 100% with matching compensation. At 80, 100 and 125 ms spacing both scored 100%. These are synthetic conditions, not a recommended latency value.
- At 500 ms spacing, a 200 ms roll passed Together and a 225 ms roll exceeded its window. One at a time and Realtime accepted both. A written open high E played on string 2 instead passed pitch grading in both modes even in Hex.

Live follow-up can start slowly. Compare a ringing low string with a deliberately shortened one, three quiet repeated treble plucks with one deliberately omitted, and a rolled chord. Check input onsets and releases first. Compare an alternate TAB fingering in Hex and Poly. Repeat with a real two-voice score and check ties, separately written attacks and tremolo shorthand individually.

## Wait strum returns at the repeat

After reseating the pickup, the December 28 19:30 Am7 Hex take reported three pitches again after 39, 14 and 39 ms. The final upstroke of pass one spent the first target of pass two. The next real rake then looked like a fret error. Extending every 30 ms check to 40 ms also blocked intentional partial repeats. Kept the original limit for isolated picks and added a [corroborated Wait check](ARCHITECTURE.md#wait-chord-duplicates) under existing strum grouping and ringing controls. No new timer, preset or Realtime change.

Compared 12 Hex Wait recordings, their 12 single-channel simulations and eight Realtime recordings (including Guitarcatcher and the captured MIDI Guitar 3 portion) at five offsets for each of 10, 16 and 50 ms updates. Only the 19:30 take changed. In all 15 trials the next actual strum got the downbeat, and the following X lined up. Hex went from 98% to 99% with one earlier missed pitch remaining. Simulated Poly went from 89–90% to 95–96%. Replay uses logged input and interpolated Realtime score timing. A shared channel cannot reproduce a software converter's tracking.

Across Hex and Poly with both Wait chord modes, 648 single-note and 2,592 full-chord runs of 12 strokes each advanced immediately at intervals from 20 to 150 ms. All 2,856 partial-repeat cases retained baseline behavior, including the existing Poly separation rule. In 1,660 simulated duplicate groups the trainer neither advanced twice nor charged a retry. A deliberate partial re-pick with the same timing can still look like a duplicate. Live checks remain open.

## Timing repeated chords from a skipped string

The three December 28 takes matched Chords in the applicable mode. Neither Wait take used missed-X recovery. Kept the presets and saved profiles unchanged. The new evidence requires separate Hex string channels. Poly still uses pitch evidence. Wait reuses the 90–150 ms repeat check. Realtime also checks the closed beat before a release can remove a verified key between updates.

Replayed 24 private Am7 reports with Chords before and after the change, using five offsets at each of 10, 16 and 50 ms. Realtime score time is interpolated from reported attacks. The December 28 Realtime take went from 404 correct, 12 misses and two extras (97%) to 412, four and two (99%). Both fully missed chords recovered. The long Wait take recognized both missing pulses, with 416 correct and one wrong instead of 415 correct, one missed and one wrong. Both round to 100%. The player stopped to realign in that recording, so later alignment still needs live testing. The stopped Wait excerpt advanced through 80 targets instead of 78, including the separate X and next chord. The December 22 20:06 Hex take improved from 89% to 90%. Other results held, including Guitarcatcher (72–74%) and the captured MIDI Guitar 3 portion (69%, 235 targets pending).

Simulated 80 qualifying pulses and 1,800 negative controls including missing keys, short brushes, timing errors, pauses and wrong chords. All positive cases qualified and no negative case earned the inferred repeat. At the five recent problem points, removing the stroke or injecting a release or wrong pitch blocked it in 205 variants. A deliberate brush reproducing the same timing, key and duration while every chord pitch rings remains indistinguishable from a strum. Live validation is pending.

## Wait recovery after a missed X

Enabled in Chords for Wait only. Older profiles keep recovery off until selected. Saved recipes without this key leave the current choice alone. A release cannot score or advance X. The next distinct full chord can establish a miss. The 100 ms observation period starts on that stroke and resolves on input or the next practice clock tick. Normal attacks have no new delay.

Using Chords and the 50 ms brief filter, the 06:28 Fishman Wait excerpt improved from 92% and nine wrong notes to 99% with 112 correct, zero wrong and one missed X at measure 3 beat 4. The result held at ten offsets of the 50 ms clock. Seven more Fishman Wait recordings and two earlier Poly Wait excerpts were unchanged. Replaying eleven Hex and two software Poly Realtime performances as Wait, plus collapsing the nineteen Hex streams to one channel, produced no further changes. These simulations do not establish live Poly performance.

In each input mode, 58 of 60 synthetic silent Xs recovered. Two fast returns fell inside the 100 ms quiet guard. Across both modes none of 600 silence, single-note, partial, wrong or short-stroke controls triggered recovery. In an intentionally difficult splice of 51 previously X-graded attacks after synthetic stops, an 80 ms check accepted one Hex and two collapsed Poly examples as returning chords. Checking for early or duplicate releases through 100 ms kept all 102 as X. These are MIDI labels, without independent audio confirmation. A late sustained full chord can be indistinguishable from the intended repeat. Keep the live comparison on the checklist.

## Live software Poly and Hex Wait

Replayed private Am7 reports at 112 BPM against the trainer using the original settings, interpolating score time between recorded attack timestamps. The baseline matched both software snapshots including pending counts. At a 10 ms clock and zero compensation, Guitarcatcher moved from 309 correct, 107 missed and 30 extra (69%) to 328, 88 and 30 (74%). The 19 recovered notes were ringing. MIDI Guitar 3 moved from 97, 84 and 11 (51%) to 131, 50 and 10 (69%). Its 10,000-message cap included 5,033 wheel and 4,714 pressure messages. The recording stopped with 235 targets pending. Neither replay scored the unrecorded remainder. The report used ±12. Interpreting the same wheel data at ±48 gave 63%. Match the actual output range.

At five offsets each for 10, 16 and 50 ms clocks, Guitarcatcher gave 72–74% and MIDI Guitar 3 gave 69%. At 70 ms input compensation the 10 ms replays gave 76% and 71%. At 120 ms several likely attacks after X went to X. Keep compensation device-specific. Removing one observed stroke group at a time (150 ms alignment estimate, paired releases removed) left 11 of 143 groups with some credit and none with full credit at 0 ms. Six had partial credit at 70 ms. Group assignment is an estimate. Three older Trigger controls stayed at 98%, 100% and 99% with Chords.

Guitarcatcher reported all four pitches in each of the 32 groups following X. Median first chord pitch was 140 ms after the score, median spread 76 ms. MIDI Guitar 3 reported low A in one of 14 such groups and in 12 of the next 14 downbeat positions including the opening chord. No synchronized audio was captured. A converter delay cannot be separated from playing, strum direction or monitoring here. Removing all low C events experimentally gave 77% and 70%. Guitarcatcher's 17 low Cs lasted 63–113 ms. MIDI Guitar 3's three penalized low Cs lasted 224–256 ms and lacked a concurrent fresh low A. Keep these chargeable. Pitch alone cannot identify a brush, wrong fret or conversion error.

Hex Wait first diverged on pass 1, bar 3, beat 3-and. The bass completed the chord at 11,539 ms and reappeared at 11,610 ms, consuming X ahead of the cluster at 11,788 ms. After protecting X, a quick duplicate at 17,497 ms exposed a separate burst reset after a later X. Preserving the original group restored one advance for each of 47 observed strokes at five offsets for each 5, 10, 16 and 50 ms clock. Replay rose from 97% to 99% with one missing bass pitch and no extras. Six older Wait excerpts kept their advance counts and scores. Live acceptance remains open in [the checklist](TODO.md).

Node 24 passed 1,894 tests with five external-fixture skips. The isolated Chrome guide and demo checks passed. The grading changes use existing message and playback callbacks. In a local timing comparison of the Realtime changes, median processing for a whole replay moved from 17.4 to 15.6 ms for Guitarcatcher and 12.6 to 13.7 ms for the MIDI Guitar 3 excerpt. These are offline processing costs. Live input and audio latency still need a hardware check.

## Poly comping replay

Compared with `ff2bac5` using the Chords preset. In 22 private Fishman captures, simulated Poly collapsed note channels and omitted per-string wheel data. Across three Trigger takes Realtime rose from 63.98% to 90.50% at a 10 ms replay interval. Missing pitches fell from 216 to 47 and extra penalties from 365 to 79. A 50 ms clock at five offsets gave 87.80–88.64%. Hex stayed at 98.64%. Across all 16 Realtime takes including deliberate controls, simulated Poly rose from 58.28% to 73.91%. The six Wait excerpts advanced 87 times compared with 74 and counted 123 extras compared with 179. Live removal of a penalty can change subsequent gates, unlike a retrospective estimate.

Removing 288 separate pitched strokes one by one left eight with partial credit and none with full credit. One removed X picked up a neighboring attack. All 32 synthetic one- and two-fret substitutions lasting 65 or 120 ms were penalized. Simulated ghost pitches plus dropping 10% or 20% of expected attacks over five seeds averaged 72.05% and 62.51% respectively. These are stress tests, not measurements of a software converter.

Seven original October Wait reports used Poly through a loopback input. The two comping excerpts rose from 79% to 90% and 87% to 88% at a 5 ms replay interval. Both advanced the same number of times. The identified slow MIDI Guitar 3 take stayed at 88%. The other three music takes stayed at 100%, 42% and 90%. A piano control remained unchanged. No extra-string estimate removed an error in these seven reports. The actual converter cannot be identified from the port name alone. No native Poly Realtime capture was found.

Node passed 1,884 tests with six skips. Isolated Chrome verified controls, preset matching, saved choices and help. Hardware and live software input checks remain open.

## Chords preset for comping

Chords now allows four ringing notes on repeats. Applying it with a MIDI input selected enables Ignore brief off-target notes at 50 ms in Wait and Realtime. Existing practice and input choices stay in place until Apply. General, Soloing and the grading rules are unchanged.

Replaying 22 private captures with the new preset reproduced the comparison. Across three Trigger takes, combined Realtime results rose from 87.24% to 98.64% in Hex and from 49.07% to 63.98% in simulated Poly. The six-string exercise scored 95% and 91% respectively. The Poly simulation merged channels and omitted per-string bends. These results describe the recorded signals and cannot establish what a real Poly input or the player would do. With five strings still ringing, a simulated single fresh note fell short on a six-note repeat with Four and earned full credit with Five.

Isolated Chrome checked the comparison, device settings, keyboard use and reload at desktop and phone widths. A custom Five / 65 ms preset survived applying Chords and restored its original values. The Node suite passed 1,859 tests with six skipped. Live pickup verification remains open.

## Pitch correction labels

Practice and Presets now put **Allow held notes to settle into pitch** beside **Forgive quick wrong-fret retriggers**. Their ⓘ popups use the same fret 4 to fret 5 example. The first handles a held note changing pitch. The second checks a release and a stronger new chord note on one Hex string. The dropdown only changes the first window. The grading and gauge headings remain separate. No settings or grading rules changed.

An overlap check used a simultaneous slide landing and bend in Wait and Realtime. The ambiguous chord had no preview. Injecting both held readings into the display selected one at a time and the same panel returned to showing a bend after the slide ended. Isolated Chrome also handled 200 synthetic display updates without a second panel or errors. Physical pickup behavior remains unverified.

## Bend and slide menu

Slide guitar and Show slide gauge now have separate checkboxes and remembered dropdown values. Standard fretted playing and hidden gauges keep their previous meanings. Both gauges share the indented placement and background settings. The chord and tracking sections retain their order, including the adjacent before and after X controls and the pair of Hex tracking filters.

Chrome checks with synthetic MIDI cover saved preferences, shared control availability, gauge visibility during play and unchanged bend and slide results in Wait and Realtime. Physical pickup acceptance remains pending.

## Consistent tolerance controls

The brief-note filter used to show an extra paragraph while MIDI was offline or Media Sync was open. The same guidance now appears inside ⓘ. The browser check verifies adjacent filter rows and opens the disabled control’s help without a MIDI input.

The two jump buttons looked like additional settings. The three section headings remain. Held notes, extra strings and pitch settling now use checkboxes with adjacent values. The brief-note duration uses the same layout, with units in each choice and the explanation under ⓘ. It offers 5–100 ms in 5 ms steps and preserves previously typed values between steps. Grading and preset defaults are unchanged.

Automated coverage includes restoring disabled choices per practice profile, old durations, custom presets, touch and keyboard help and narrow screens. Physical MIDI confirmation remains open.

## Combined file drops and PDF marking

**Separate PDF drop after opening a score.** The previous single-file handler redirected the player to the PDF menu even after combined drops were available. A PDF dropped alone now attaches directly. Chrome opened the reported Guitar Pro score, then its two-page PDF, with the same score still loaded and Mark measures visible. The [drop regression](../tests/run-score-drop-browser.cjs) also checks an invalid PDF, cancelling or accepting replacement, and attaching during Media Sync without closing the timeline. The Node suite passed 1,902 checks with five optional fixtures skipped. Physical Explorer and MIDI checks remain separate.

The [combined drop](MEDIA-SYNC.md#load-your-own-recording) uses the current score when no score is included. A new digital score accompanied by a PDF or recording goes through the usual replacement checks. One recording can travel with a timing file in either order. File order does not imply musical order. The player still reviews the supplied timing before applying it. A standalone score still needs an empty notation pane for drag and drop.

Isolated Chrome opened the reported GP, matching PDF, Performance MP4 and timing JSON together, starting with the JSON. The timeline appeared, the suggested break remained at 10.86–17.84 seconds and accepting the timing gave 42 measures. Finish editing revealed the marking tools. Canceling another drop kept the accepted timing. A replacement without the PDF opened its own review.

[Browser drop checks](../tests/run-score-drop-browser.cjs) also covered replacing a different score, both Media Sync surfaces, recording and timing drops with the editor closed, ambiguous sets, an unrelated TAB, the amber dot, all three checked views and saved boxes. Keyboard checks at 390 and 1366 pixels verified that the View shortcut returns to Notation. The dot clears on accepting the first boxes. The shortcut preserves a scan already in progress.

Node 24 with Playwright passed 1,855 tests with five external fixture skips, including all 24 four-file orderings. Separate Chrome checks passed for the PDF companion, menu access, media editor, Trainer JSON, guide demos and cache upgrade from origin/main. Owner listening and marking on the usual display remain open.

## Compact MIDI tolerance help

The older comparison hid rows by input and practice mode, so players looking for the brief-note and retrigger controls could see neither. Both views now show the ten settings in the same order. The individual controls also have help for all six bend and slide choices. Hover or focus previews help, and click or tap pins it. Escape dismisses help first. Grading, saved keys, preset values and timing are unchanged.

Automated checks cover the compact layout, disabled rows, dynamic held-note examples, touch, keyboard and pointer help, preset application and channel controls with simulated ports. A separate isolated Chrome check saved and restored an enabled 50 ms brief filter. This is a UI check only. Physical Connect acceptance is pending.

## Recording drops and extra playback bars

The Media Sync drop handler treated a recording as a timing file. The reported timing array was valid, but the GP played 42 measures and the array reached bar 44. The local editor now offers [Match timing to recording](MEDIA-SYNC.md#open-a-timing-file) for a longer sequence with every downbeat. It looks for one extra passage. A proposal needs pitch evidence in at least four measures and mean agreement of at least 0.55 on the selected track. This is a heuristic for review. Opening the file alone leaves the alignment unchanged.

Isolated Chrome reproduced both failures and then loaded the same GP, Performance MP4 and timing JSON through browser drops. Both timing pickers worked. The proposed gap ran from 10.86 to 17.84 seconds after measure 5. Measure 6 retained all three interior anchors. The last measure started at 105.94 seconds with an estimated end at 108.36. Accepting the draft, saving a profile and reloading the same files restored identical anchors across all 42 measures. The source files stayed outside Git. Owner listening through the gap and final note remains open.

Node 24 with Playwright passed 1,854 tests with five external fixture skips. Syntax and whitespace checks passed. Chrome covered [recording drops, replacement cancellation and timing review](../tests/run-media-editor-browser.cjs), saved timing, lesson import, score and Trainer JSON drops, guides and the cache upgrade from origin/main. The cache check originally expected new requests for unchanged stylesheets. It now verifies the active versioned stylesheet and compares both files with normalized line endings when Chrome reuses a cached copy. Updated scripts still require fresh requests.

## Trigger replays and playback interruptions

Compared with `d66a555` using 22 distinct private MIDI and feedback reports. Replayed accepted messages in order with the original timestamps and logged attack positions, interpolating the clock between attacks. Checked grouping both ways on six schedules. All 20 older recordings, including six Wait excerpts, retained their scores and progress at the recorded settings. The owner identified the two newer takes as Trigger. Both used Three held notes, All unwritten strings, grouping, Hex spike and written-range filters, 0 ms latency and brief filtering off.

| Hand monitoring | Accuracy before → after | Correct of 416 | Missed | Extras | Full pitched chords of 96 | X of 32 |
| --- | --- | --- | --- | --- | --- | --- |
| Off | 92% → 95% | 398 → 410 | 18 → 6 | 16 → 16 | 83 → 90 | 32 |
| On | 92% → 97% | 396 → 415 | 20 → 1 | 14 → 13 | 85 → 95 | 32 |

**What looked all red.** Both final snapshots at pass 4, bar 1, beat 3 (tick 48000) contain three missed notes and an accepted bass with a retained TAB error on top. The upper strings were down for 519 or 532 ms. The reported bass moved from fret 3 to 5 after 46 ms or fret 4 to 5 after 38 ms. The error on the corrected string blocked all held support. Replaying the new rules in isolated Chrome gave all four notes credit and kept only the extra fret detail beside the bass. This happened independently of the clock interruption. Twelve originally empty chords in three older takes (21:16, 23:14, 23:40) had fresh input only on string 5 or strings 1 and 5. No nearby reversal exceeded 23 ms there. Those reports do not establish which strings were physically picked.

**Timing.** In the second new take near pass 4, bar 2, beat 4, the tick and attack deltas imply about 11 ms of progress over 153 ms. From message 2337 to 2343 the input timestamps increased 20 ms while grading time moved back 123 ms. A persistent shift of this size was absent from the other take and the older Realtime comparisons. Playback, driver and scheduling causes cannot be distinguished here. A separate X boundary error absorbed early pitches on the following strum. The [clock and chord fixes](ARCHITECTURE.md#realtime-synth-timing-and-corrected-chord-tones) are independent. Reconstructing the last reported anchors from the logged attack positions removed backward steps between ordered attacks. This produced the same scores as using logged positions with the grading changes alone. The historical reports lack a full playback callback trace.

**Sensitivity checks.** Across 77 timer phases at 10, 17 and 50 ms the two new results were stable. Turning on the existing brief filter gave 98% and 99% at 30 ms, then 99% and a rounded 100% at 50 ms. At 50 ms the second take still had one missed pitch and one extra. Removing each of 256 stroke groups in turn, retaining releases, left no omitted pitched chord fully credited. Two got partial credit from adjacent attacks and one omitted X received a neighboring attack. These three cases also occurred before this change. A fourth case previously credited a whole omitted chord from a weak bass re-key. The updated filter kept it with its original strum. The group boundaries in these stress tests are inferred.

**Settings.** The earlier Trigger report used a different browser ID for the same Connect label and had brief filtering on at 100 ms. Both recent reports had the per-device defaults of off and 30 ms. A built-in preset switches the filter off but preserves the duration. Reports cannot distinguish a new profile from a manual edit, storage change or reset. [Device restoration](ARCHITECTURE.md#midi-input-restoration-and-connect-startup) covers renumbering and carries tolerance to new inputs. Built-in presets remain unchanged. Physical pickup and audio-output comparisons are pending.

**Verification.** Node 24 passed 1,852 tests with five optional local fixture checks skipped. Isolated Chrome checks covered the two new takes and four earlier reports, simulated Connect inventory and manual overrides, preset switching, guide navigation and Media Sync practice. The browser logged all 1,530 and 1,362 Note On messages received in the new takes before channel selection. The original median times from listener entry to result were 0.3 and 0.5 ms. The updated checks add no waiting period. Offline timing cannot measure pickup latency or audible output delay.

## Comping with Step and Trigger

Compared the [four grading changes](ARCHITECTURE.md#comping-evidence-in-poly-and-hex) with `4e7e010` using 20 distinct private reports. Replayed the accepted MIDI messages in recorded order at their original timestamps. Realtime uses the logged attack positions and interpolates playback between them. No latency shift or manual note edits were applied to the score comparison. Grouping on and off were checked on six clock schedules. The 16 older takes kept the same scores, progress and held counts. The four below used grouping, Three held notes, All unwritten strings and a 100 ms brief filter. The player confirmed Trigger for 23:42. Utility settings are not in the MIDI file.

| Report UTC | Accuracy before → after | Correct | Missed | Extras | Completely missed pitched chords |
| --- | --- | --- | --- | --- | --- |
| 23:14 Realtime | 90% → 90% | 376 → 378 | 40 → 38 | 2 → 2 | 1 → 0 |
| 23:15 Wait excerpt | 97% → 95% | 34 → 38 | 0 → 1 | 1 → 1 | 0 → 0 |
| 23:40 Realtime, Step | 93% → 94% | 390 → 395 | 26 → 21 | 2 → 2 | 2 → 2 |
| 23:42 Realtime, Trigger | 95% → 99% | 401 → 413 | 15 → 3 | 4 → 2 | 0 → 0 |

The Wait excerpt advanced through 12 targets instead of 10. It now counts one missed pitch on the second strum of measure 2, reaches X before its real stroke and accepts the following chord. Accuracy covers only graded notes. The first nine advances were unchanged on the reference replay. All three Realtime runs still recognized all 32 X strokes. The 23:14 partial chord retains A and G. Step still has two ambiguous repeats. One sent only string 5 without the matching previous signal. The other sent only strings 1 and 5 after a chord that itself used held credit.

Trigger improved from 85 to 93 complete pitched chords out of 96. The remaining misses were two released upper notes and a bass note where MIDI reported a neighboring fret. Two extra attacks remained. For event 684 the brief error ended 116 ms after the strum, leaving 4 ms to recheck ringing pitches. The new scores and counts held across all 77 timer offsets at 10, 17 and 50 ms. The baseline Trigger score varied between 95% and 96%.

**Overcredit check.** Removed the Note Ons of each of the 128 Trigger strokes one group at a time, retaining clock positions and releases. The baseline gave some credit to four absent chords. A first revision let an overlapping bass return start one missing chord. Requiring new evidence after that return brought the final result to zero credit on all 96 omitted chords and 32 omitted X strokes. This is a negative control for this take only. Synthetic tests exercise both Poly and Hex, strict settings, deliberate wrong pitches, release boundaries and adjacent beats. Replays cannot establish exactly what the player sounded acoustically.

**Timing.** No added timer or widened attack window. Local Node measurements used the four recent reports, 10 warm-ups and 30 measured passes per build in each of three runs. Median of the three 95th percentiles per MIDI message was 12.9 → 14.5 microseconds for Realtime and 5.8 → 5.1 microseconds for Wait. These measure session processing only. Hardware, drawing and audible feedback need live testing. Isolated Chrome replay checked the practice engine, Wait controller, loaded module revisions and published totals. The private recordings and replay tools stay outside the repository.

## Wait duplicates and fifth-string simulation

In the original 21:16 Realtime examples, Wait already ignored the duplicate while collecting a chord. Moving the affected string to the end of the same strum reproduced an early advance in **both** Wait chord modes. One case involved a short pitch wobble and the other a separately forgiven 5 ms neighboring note. With three ringing pitches, one stroke advanced twice on `a868557`. Each now advances once with four hits, no retries and no extra notes. A subsequent real repeat still works. Tests also cover another immediate duplicate, a fast full strum, a practice break, lost input evidence, disabled filters, weak returns and the next written X. See [Wait chord duplicates](ARCHITECTURE.md#wait-chord-duplicates).

Replayed all 16 distinct reports with grouping on and off on six timer schedules. The recorded decisions, scores, progress and held counts in the replay comparison matched the earlier build. The two original stalls remain unexplained by these duplicate patterns. With grouping on the 21:16 Realtime replay remains at 97%. Wait percentages only cover attempts graded so far.

| Wait report (UTC) | Advances with grouping on, before and after | Accuracy on graded notes |
| --- | ---: | ---: |
| 19:04 | 32 | 99% |
| 19:06 | 35 | 98% |
| 19:08 | 36 | 97% |
| 21:20 | 8 | 96% |
| 21:22 | 14 | 100% |

**Offline experiment only.** Tested two One at a time rules using the preceding four evenly spaced targets, actual stroke timing, a full fresh chord, four still-active strings and a separate fifth-string signal. The stricter rule required a matching prior pulse and a clear release. The looser rule also accepted softer or still-active signals after a played multi-string X. Neither helped any of the five original Wait takes across all 77 offsets of 10, 17 and 50 ms clocks. The only isolated fifth-string signal in those takes was #71 at 19:08, using 110 ms gaps to group attacks. The low A released after 80 ms, before the 90 ms decision. Other chord attacks followed about 110 ms after #71.

Removing only the high E attack and release #266 and #269 from 21:22 made a controlled fifth-only example. The stricter rule restored one advance (13 to 14) across all 77 schedules. In seven separate trials with two simulated lead-in strokes before recorded 21:16 fragments, the strict rule accepted one and the looser rule accepted all seven. The loose rule rejected the 3,234 combinations of seven fragments, six deliberate errors and 77 schedules. Errors included a missing attack, a 90 ms shift each way, an outer string, a released chord tone and a wrong pitch. Both rules accepted an exactly timed brush on just the muted string on every schedule. The looser rule also accepted a stuck signal.

The local Node 24 microbenchmark timed 50 warmed batches of 800 eligible evaluations with setup subtracted. Median batch times were about 0.004–0.005 ms per successful check. The decision itself waited 90–139 ms on a normal simulated stroke. These are separate from live browser and pickup latency. **Leave this rule out of Wait.** There was no demonstrated gain on unaltered Wait input and an unintended brush could move the cursor. No experimental processing ships.

Node passed 1,801 tests, with five external fixture checks skipped. Isolated Chrome checked both Wait modes through the MIDI router's normalization with the recorded Hex mapping, the module revision, tolerance settings and both guide viewers. The first browser fixture used the opposite string mapping. Repeating it with base 6 and reverse enabled matched the reports. Physical pickup acceptance remains open.

## Muted string timing in Realtime

The owner confirmed that the pick crosses the muted fifth string on the repeated pitched chords. In the 21:16 UTC report, separating raw attacks at gaps of at least 110 ms gave 128 groups for 128 written strokes. The 32 X onsets averaged 111.9 BPM against a 112 BPM score. Of the 96 pitched groups, string 5 registered on 93, string 6 on 65, string 4 on 62, string 3 on 52 and string 2 on 62. An attack on the skipped string is useful timing evidence. It cannot establish the other pitches.

The six soft strokes with all four pitches still verified occurred within 33 ms of the midpoint between neighboring X onsets. The [new Realtime check](ARCHITECTURE.md#recognizing-a-repeated-hex-stroke) uses only the earlier X and full chord. It does not wait for the next X. The other blank chord had no active low A. The [duplicate fixes](ARCHITECTURE.md#realtime-chord-retriggers) preserve a short physical release after a 0.507-semitone wheel change and across a separately forgiven 5 ms neighboring note. The original held key still ends when pitch leaves its range.

| 21:16 replay with grouping on | Correct | Missed | Extras | Fully red chords | Score |
| --- | --- | --- | --- | --- | --- |
| Previous build 66fb31d | 379 | 37 | 2 | 7 | 91% |
| Duplicate fixes only | 380 | 36 | 0 | 7 | 91% |
| Including the six inferred repeats | 404 | 12 | 0 | 1 | 97% |

The 404 include 131 held pitches. All 32 X strokes still registered. The twelve misses comprise one blank chord and eight single pitches. This score measures agreement under the selected tolerances. It cannot establish physical playing accuracy. All 15 other reports and every grouping-off replay matched 66fb31d across six clock schedules. All 77 offsets of 10, 17 and 50 ms timers gave 404/12/0 for this take. Altering each of the six strokes separately to omit the attack or earlier X, release a required note, play a wrong fret, use the outer string or shift the strike 90 ms either way blocked full credit in each case. An exactly timed brush can still mimic a deliberate strum. Skipped strings only disabled all six recoveries.

All 572 logged attacks during playback received a decision. Among those attacks, median browser timestamp to listener delay was 13.2 ms, with 95% within 33.9 ms. From listener entry to outcome the corresponding figures were 1.5 and 2.3 ms. Input compensation of 0, 25, 50 and 100 ms gave 97%, 97%, 95% and 91%. The new export compares raw listener and logged attack counts on future recordings. Existing reports cannot prove delivery before that listener or isolate the pickup. Keep the physical input and clean audio comparison open.

Node 24 with Playwright passed 1,789 tests. Five optional external fixture tests were skipped. Isolated Chrome checked MIDI capture and download at the 10,000-message limit (5,000 raw attacks and 5,000 logged), tolerance controls, Realtime timing, both guide viewers and offline demos. Reviewed the MIDI and media guides. No preset, latency preference or Wait timing changed.

## Repeated comping strokes in Hex

The [recognition rules](ARCHITECTURE.md#recognizing-a-repeated-hex-stroke) address four cases. Realtime can confirm a short duplicate even when the other string arrives later. Such a duplicate stays with its strum instead of starting the next repeated chord early. Both modes can recognize a very specific new stroke while every written pitch is still active. Wait can reach a mute after three clean fresh notes in a repeated four-note chord with the fourth charged as a miss.

Replayed 16 distinct December 22 MIDI reports against `72090ce` and the update with original note times and no additional latency compensation. Reconstructed Realtime score time at each attack from the recorded target and offset and interpolated between attacks. Compared grouping on and off at 10 ms and five phases of a 50 ms timer. Times are UTC. The table keeps grouping **on** and the original Three setting in both columns. Older saved results can differ from this baseline. No private recordings are in the repository.

| Take | Before | After | What changed |
| --- | --- | --- | --- |
| 21:08 Realtime | 86% | 95% | 374 → 398 hits, 17 → 2 extra penalties, 5 → 2 completely missed chords. This report was recorded with grouping off and still scores 67% with it off. |
| 21:16 Realtime | 84% | 91% | 362 → 379 hits, 13 → 2 extra penalties, 9 → 7 completely missed chords. Both recent takes kept 32 of 32 X strokes. |
| 21:20 Wait | 7 targets | 8 targets | Reaches bar two. The missing E on the second stroke counts as a miss. Accuracy changes from 100% to 96%. |
| 21:22 Wait | 13 targets | 14 targets | A separate pair on strings 5 and 1 confirms one repeat. The last chord now advances to the next X. |

These four outcomes matched across all six schedules. Of eleven grouped Realtime replays six improved and five retained their rounded score. The two earlier capo takes at 20:23 and 20:26 varied by up to two hits across timer phases with no change to rounded percentages. The 20:38 six-string take stayed at 93% with Three. Recovering a duplicate on the opening chord exposed four eligible ringing notes on the repeat. The trainer declines to choose three arbitrarily, costing three previously awarded hits. Four produced 95% and Five 98%. The straight Am7 take at 20:40 reached 95% on all three choices. No saved preference or preset changed.

On the 21:16 fourth pass, bar four, beat three, all four pitches were still active. String 5 repeated the previous brief strike at the same pitch, in time. The trainer marks the pitches as held. Removing that strike, weakening it to velocity 20, changing its pitch, ending one held pitch or inserting a wrong fret prevented that credit in modified copies. Removing the next X attacks left the X missed. In the 21:22 replay, dropping either extra attack removed the inferred stroke. A deliberate brush that sends the same messages remains indistinguishable. The six weak lone attacks and one incomplete preceding chord in the 21:16 take still leave seven blank chords. MIDI cannot establish what was audible.

Practice keeps all controls and the Presets entry. MIDI tracking and Bend and slide gauges have shortcuts. The current combination of mode, grouping, held allowance and extra strings determines the example. Node 24 with Playwright passed 1,786 tests with five external fixtures skipped. Isolated Chrome checks covered preset switching, keyboard use and small screens, pitch diagnostics, Realtime windows, menus, both guide viewers and offline demos. Physical Fishman acceptance is pending.

## Ringing note examples

Renamed the setting to **Allow notes to keep ringing on repeated chords** in Practice and the preset comparison. The text below the selector shows the minimum number of notes to strike again on four-note and six-note chords. Off asks for every note. Wait with Two explains the existing allowance before X. The browser regression covers all six settings, saved preset preview and application, and mode changes. Grading, preset values and saved selections are unchanged.

## Six-string repeats and ringing notes after X

On 2026-12-22 the 20:38 six-string recording reproduced 719 hits, 49 misses and one extra note, or 93%. On pass four, bar two, the second half of beat three had new A2 and E4 attacks 36 ms apart. Four matching strings stayed on. Three was selected, so none of the four could be chosen without guessing which string to exclude. The other seven strokes were complete. The same chord was green on passes two and three. Captured feedback for the fourth visit shows two correct and four pending, followed by those four misses in the final snapshot. There is no recorded loss of a correct hit on that visit. The log does not contain every screen frame.

| Same recording | Three | Four | Five |
| --- | --- | --- | --- |
| Six strings | 719/768, 93% | 731/768, 95% | 748/768, 97% |
| Am7 at 20:40 | 481/512, 93% | 481/512, 93% | 481/512, 93% |

The fractions count hits out of written targets. The percentages also charge one extra in the first recording and three in the second. Four and Five both gave all 192 targets on the final six-string pass. The four-note Am7 recording already got all 256 targets in its last two passes. The player chose to keep the existing selection.

The player also wants the same chord to retain verified ringing notes after a muted stroke. With grouping on and Three selected, replaying the original X exercise changed the 20:23 and 20:26 capo takes from 86% to 92% and 82% to 91%. The 20:35 split take rose from 81% to 88%. For its three upper chord pitches, the halves went from 138 to 144 and 122 to 141 hits out of 144 each. No additional Xs were awarded. The earlier Realtime takes from pass two, from the start, all downstrokes and at 20:06 scored 93%, 93%, 87% and 88%. Wait advanced 32, 35 and 32 positions with 99%, 98% and 98%. These are replays with estimated clocks between recorded input events. The physical guitar still needs a check with deliberate mutes and skipped strokes.

## Realtime comping and click level

The 2026-12-22 20:06 UTC Am7 report reproduced at 358 hits, 58 misses and seven extra notes. The four passes earned 103, 97, 84 and 74 hits out of 104. The percentage by the BPM was speed. The MIDI report measured 85% accuracy. Thirty of 32 rakes registered. On the other two, four releases arrived without a new attack. Each missed X colors four written notes and costs one target.

Independently grouping raw Note Ons by gaps over 110 ms and fitting a 112 BPM pulse placed all 421 selected playing attacks on their logged targets. Median first-attack offsets were 127, 124, 121 and 135 ms past the score clock by pass. This comparison includes the player and the audio path. It cannot measure pickup latency. The 428 selected attacks including those after playback each had a matching octave copy on channels 11–16. Six repeats had only the skipped fifth string, with the nearest other attack at least 201 ms away. Another chord had no attack. No MIDI report can establish the acoustic performance.

Swept Realtime input compensation from 0 to 200 ms in 5 ms steps through the recorded grader. The original 85% held through 75 ms, fell to 84% at 100 ms and to 77% at 150 ms. Moving raw input timestamps earlier against a uniform fitted clock also never exceeded 85%. No offset improved the revised 88% either. Kept the existing latency preference and the requirement for a new attack on X and a new chord pitch on a repeat.

On the 20:06 take the revised grader recovers ten notes after an empty repeat and five on channels unaffected by a wrong pitch. A separate boundary fix prevents a slow timer from missing a held-note decision that already fit inside the beat. Replays used recorded attack offsets, interpolation, a final pending-error flush, the existing Three held notes and grouping enabled. A 10 ms clock and five phases of a 50 ms clock now agree on all six totals. The three Wait reports still gave 32, 35 and 32 advances and 99%, 97% and 98%.

| Realtime recording | Before | After | Correct | Missed | Extra |
| --- | --- | --- | --- | --- | --- |
| Alternating from pass 2 | 93% | 93% | 295 | 17 | 4 |
| Alternating from start | 91% | 92% | 389 | 27 | 5 |
| Downstrokes | 86% | 87% | 362 | 54 | 1 |
| Am7 at 20:06 | 85% | 88% | 373 | 43 | 7 |
| Capo 5 at 20:23 | 78% | 86% | 361 | 55 | 6 |
| Capo 5 with fretboard hidden at 20:26 | 72% | 82% | 345 | 71 | 4 |

The player strummed all six strings without muting against the same score with Xs. The two capo reports contained 1,245 and 798 pitch-wheel messages. Previously even a tiny nonzero movement removed a ringing source. Keeping grouped Hex pitches within the same semitone recovered 30 of the 32 additional hits in the first capo take. The 507 and 423 selected attacks during playback fell into 126 and 125 estimated strokes, with six separate strings reporting new attacks on only ten and five strokes. Every playing Note On matched the independently estimated beat. The missed Xs at positions 23 and 127 in the first capo take and 91 in the second had no new attack. The other two empty positions in the second were pitched chords. Hiding the fretboard coincided with a median Note On handler time of 1.5 ms versus 2.0 ms, but these are separate performances. No evidence here attributes the missing signals to visual rendering.

The old score still requires fresh attacks after X. Of the remaining 55 and 71 missed targets, 28 and 35 came directly after X. Changing just the score to four-note Am7 eighths without Xs gave 91% and 89% in simulation. Requiring six fresh or supported pitches on every stroke gave 86% and 77% with the Three limit. These are different exercises. Both private Guitar Pro files were exported and read back with 128 targets at 112 BPM. The two capo tests did not verify clean muted strokes or establish latency from the physical pick.

Rendered the full exercise at maximum master and click levels with both bundled sound banks. Subtracting a render without the click confirmed gains of 2.5× and 5×. The mixed peaks were 0.948 Standard and 0.644 High quality with no clipped samples on this score. The isolated Chrome checks cover bank switches, mute and recording synchronization. Actual listening and physical Fishman acceptance remain open. The reports, practice file and interactive timing review stay private.

## Grouped strums and saved presets

On 2026-12-22 the player reported improved slow Wait practice, stalls at tempo and low Realtime scores with alternating and downstrokes. Replayed six distinct private Fishman Hex reports through the actual controllers and the 112 BPM Am7 practice timeline. Kept the saved Three held notes, 80 ms settling and other options fixed. With grouping off the original scores and logged attack decisions reproduced. With grouping on, the updated sessions gave these results.

| Realtime take | Accuracy | Correct | Missed | Extra |
| --- | --- | --- | --- | --- |
| Alternating from pass 2 | 76% → 93% | 244 → 293 | 68 → 19 | 9 → 4 |
| Alternating from start | 85% → 91% | 360 → 385 | 56 → 31 | 10 → 5 |
| Downstrokes from start | 75% → 86% | 320 → 360 | 96 → 56 | 10 → 1 |

Across the takes, 13 estimated strums had messages assigned to different targets before and none after, using 110 ms gaps to estimate physical strokes. The 19 duplicate penalties disappeared and ten out-of-chord penalties remained. The downstroke pass still missed 47 E4 targets. MIDI cannot establish whether those strings sounded acoustically. The score clock used recorded note offsets and interpolation between attacks at 10 ms steps. Five 50 ms clock offsets also gave 93%, 91% and 86% after rounding.

Wait advanced 32 → 32, 32 → 35 and 32 → 32 positions across approximately 32, 39 and 40 groups of attacks. The displayed 99%, 97% and 98% stayed unchanged. The median for repeats completed with held credit fell from 176 ms to 106 ms. In faster A an extra soft note trailing X no longer started a chord. A later stroke still had only an unwritten pitch. In faster B the low A ended about 30 ms before G arrived. Without another low A the gate correctly stayed put. This is a remaining limitation when following a player who continues after a missed beat.

Synthetic alternating and downstroke takes at 112 BPM with small timing variations and 40, 95 and 145 ms offsets earned all 416 targets in both modes with releases, without intervening releases and with one fresh attack plus three active pitches on repeats. Removing one pitch on one repeat left just that miss in Realtime. Wait could still fall behind. The new regression tests cover grouped notes, re-plucks, incomplete repeats, deliberate errors, custom profiles, field validation and stale data. Isolated Chrome checked preview, save, reload, apply, cancel and delete, capture and help navigation. Physical acceptance remains open. Recordings and the practice score remain private.

## Realtime chord retriggers

The nine archived Wait takes were replayed in Realtime at 112 BPM. A simulation artifact in the earlier comparison put the seventh stroke about 0.0000000000002 ms before its onset when subtracting the clock offset. Reusing the exact score time for a stroke placed on its beat corrected this. The original clock gave 84% before and 87% after the [retrigger filter](ARCHITECTURE.md#realtime-chord-retriggers). With exact onsets, the Chords preset gave 206 correct, 28 missed and 10 extra attacks before, then 208 correct, 26 missed and three extra attacks after, or **84% to 88%**. A 1 ms later start gave the same counts. The seven duplicate penalties were stronger same-string repeats 9–41 ms after the credited attack. One followed a wheel correction. Keeping the new ringing source also recovered two hits in a later repeat.

Of the 26 remaining misses, 22 pitches were already sounding on the correct channel as the stroke began. One released 6 ms later. Three held notes recovered 15 of the 26, bringing accuracy to 94%. Of the other four pitches absent at the start, one had an out-of-range raw onset and a wheel movement to the expected note. Wait recovers this case and Realtime currently does not. Three had no matching attack. All three remaining penalties were brief one-fret approaches. The optional quick correction filter with Three held notes gave 95%. Neither the captures nor this selected replay can establish physical fingering or separate omitted picks from converter behavior.

In the wider 29-take Wait replay, 145 of 148 fresh completions advanced on the final attack. The earlier 158 ms median measured only 65 held or partial decisions. In the nine exact-onset Realtime replays, the median from first credited attack to held credit was 79 ms across 17 chords using a 50 ms clock. Realtime keeps moving during these checks.

The [strum tests](../tests/midi-strums.test.js) cover timing, velocity, score position, releases, earlier pitch corrections, independent channels, opt-out and deliberate repeat controls. Five full-song simulations including deliberate errors retained identical totals against dev `a8a719a`. All 29 Wait takes retained the same outcomes. Node passed 1,733 tests with five external fixture skips. Live pickup verification remains open.

## Comping response

The [fretboard and chord changes](ARCHITECTURE.md#comping-response) keep the player's settings and pitch grading. The neck stays attached while individual green marks and played rings change. The two timing changes address different cases. Wait can confirm a fully supported repeat before the player damps it. Realtime can separate an early muted stroke or a newly written Hex string from the previous chord.

Both dev `baedc8b` and the updated trainer used the same 112 BPM Jazz Guitar part with 493 strokes, including 125 muted beats, and 1,627 required attacks. A seeded player (72) alternated strum direction, varied spacing and velocity and used the written pitches with open-string signals for X. Direct session tests supplied scheduled timestamps with up to 39 ms of variation either side of the chosen start. The Chords preset in Hex gave the following results.

| Direct test | Before | After | Correct / wrong / missed after |
| --- | ---: | ---: | ---: |
| Wait, One at a time | 100% | 100% | 1,627 / 0 / 0 |
| Realtime around the beat | 94% | 100% | 1,627 / 0 / 0 |
| Realtime shifted 20 ms early | 86% | 100% | 1,627 / 0 / 0 |
| Realtime shifted 40 ms early | 79% | 97% | 1,609 / 32 / 18 |

Around the beat, all 88 earlier penalties came from X attacks assigned to a chord. None remained. At 20 ms early two individual messages still went to a neighboring target despite a perfect score. At 40 ms early the safeguards still rejected some strokes. Poly with Three held notes scored 100%, 100% and 97% on the same Realtime shifts.

In 29 archived Fishman Hex opening-bar Wait replays, Chords with One at a time, 200 ms and a 50 ms timer kept 213 advances and 18 penalties. Some takes include retries and deliberate errors. The median delay after the last credited attack for 65 held or partial decisions fell from 206 to 158 ms. In a separate Am7 repeat with three fresh notes, damping the ringing E at 180 ms previously stalled Wait and charged the following X. All three strokes now advance without a penalty.

Nine of those recordings had exactly eight well-aligned strokes each. Grouping used a 110 ms gap. Moving each group to the song tempo preserved the spacing of the strings. With five 50 ms timer phases, all 360 Wait advances remained aligned. Median time left before the next stroke grew from 29 to 77 ms for the 125 held or partial decisions with a following stroke. Cases with less than 40 ms left fell from 90 to 12.

These selected Wait inputs also provided a simulated Realtime comparison. Pooled accuracy with Chords went from 84% to 84% on the beat, 77% to 80% at 20 ms early and 69% to 76% at 40 ms early. Seven four-note chords with only one credited pitch accounted for 21 of the 27 on-beat misses. Three held notes raised the new on-beat score to 90% but can mask a missed reattack. The recordings and score remain private. A connected pickup and the player's normal browser still need a live check.

Isolated Chrome used a simulated Hex input at 1440 × 900 with Beat + Bar visible. For the first 32 strokes the sender used an independent clock in Wait and followed the native transport in Realtime, aiming 32 ms after each onset with up to 25 ms variation. These tests used fresh browser defaults in each mode. Median message handling fell from 22.4 to 1.3 ms in both modes, close to the new hidden-fretboard result of 1.1 ms. The 95th percentile from scheduled send to listener fell from 146 to 20 ms in Wait and from 111 to 27 ms in Realtime. The sender shares the main thread. These timings include browser scheduling and exclude pickup latency.

The full visible Wait pass received all 1,627 attacks. Realtime had 1,614 correct, 13 missed and 16 wrong in a run where the sender started over a second behind playback. A repeat received all 1,627 without errors. Both runs took about 135 seconds. The sender waits for playback to start and samples 350 ms after the last message. Use the direct test above to compare grading independently of startup timing.

A further comparison used five seeds (72 to 76). With a 40 ms early start, scores rose from 76–79% to 95–98%. In a separate centered test, the player raised the second attack by one semitone every 16 targets, starting with the first and leaving X alone. The number of altered chords penalized stayed at 127 of 135. Each of the 29 original Wait takes also retained its sequence of fresh, held and partial outcomes and its penalty count.

Node passed 1,730 tests with five external fixture skips. Chrome checked desktop and phone fretboards, sizing, scrolling and release feedback, Wait scrolling in notation and split views, Realtime pitch windows, guide navigation and the cache upgrade from origin/main. The [strum regressions](../tests/midi-strums.test.js) cover timing boundaries, pauses, tail protection and genuine errors with synthetic pitches.

## Open and drop timing in Media Sync

The [timing picker](MEDIA-SYNC.md#open-a-timing-file) and file drops open the existing review field. Players can check a Soundslice array or plain bar and seconds pairs before applying them. The shortcut appears at 1280 CSS pixels and wider for ordinary point editing. Narrower windows use the same picker under Load / options. At laptop widths the source buttons keep their names and omit the redundant Playback label.

Isolated Chrome checked file selection, drops on the timeline and text field, a slow read superseded by typing, invalid and oversized files, duration and Fit handling, Undo and unchanged recording identity. The session row kept its height around both laptop breakpoints with unsaved changes. The 390 px layout retained the options picker. Media review, profile reload, the guide demos and the cache upgrade from origin/main passed. The three affected guide screenshots use the two-bar demo. Node passed 1,717 tests with six skips. Owner listening and normal browser checks remain open.

## Guided Notes Only corrections

The [offline comparison](../tests/run-text-tab-offline.mjs) reran all 400 saved sheets. Standard retained 238 direct and 43 recommended drafts. Notes Only retained all 324 previous ordered note sequences. Margin brackets outside closed bars and matching ghost starts before labelled slides can be ignored with a warning. Neither alone completed another file.

| Saved set | Direct | Recommended edits | Guided whole sheet | Selected version or guitar | Manual review |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ultimate Guitar first | 70 | 5 | 14 | 0 | 11 |
| ClassTab first | 66 | 20 | 4 | 8 | 2 |
| ClassTab second | 73 | 13 | 5 | 9 | 0 |
| Ultimate Guitar latest | 75 | 2 | 5 | 0 | 18 |
| Total | 284 | 40 | 28 | 17 | 31 |

Each file counts once. Direct includes warnings. The 28 whole-sheet choices include 20 previously reachable with detailed edits. The guide adds explicit answers on bends, slide digits, harmonics, tuning and capo. The 17 selections retain a complete arrangement or part chosen by the player. No result depends on ignoring failed groups. The harness tries simulated answers and stops at a playable path. Selected answers still require listening and confirmation. All 45 paths passed Apply, Undo and a comparison of the headless Chrome player’s attack groups against the exercise. Generated MIDI and PDF measure checks passed on all playable drafts.

A separate ordered comparison with the saved ClassTab MIDI for nine guided whole sheets matched simultaneous pitch sets with skips allowed on both sides. Six matched at least 89% of written groups. Check c017 (213/294), n048 (67/556) and n096 (108/258) with a player. The reference for n048 begins a semitone above the printed tuning. Raising the draft just for comparison matched 481/556. The actual import keeps the printed pitches. Check artificial harmonics and held notes on n096, which explicitly offers base frets. Timing, repeated attacks and musical intent remain unverified.

After trying the guide, the first remaining issue involved layout or endings on 10 files, notation on 12, fret digits on 4 and tuning or setup on 5. Several have multiple problems. Avoid blanket symbol removal that could turn repeats or bend targets into notes. Owner acceptance with a physical MIDI guitar and Wait for Me is pending.

## Notes Only ornament review

Reviewed the 83 remaining files from the [incoming preview checks](#incoming-tab-previews-and-effects). The [offline comparison](../tests/run-text-tab-offline.mjs) checks the saved hashes, generated MIDI attack groups, PDF measure counts and agreement with Standard. The files stayed on disk. No new catalog requests.

| Saved set | Standard direct | Standard assisted | Notes Only direct | Notes Only assisted | Notes Only remaining |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ultimate Guitar first | 62 | 6 | 70 | 5 | 25 |
| ClassTab first | 62 | 23 | 66 | 20 | 14 |
| ClassTab second | 71 | 13 | 73 | 13 | 14 |
| Ultimate Guitar latest | 43 | 1 | 75 | 2 | 23 |
| Total | 238 | 43 | 284 | 40 | 76 |

Direct includes warnings. Assisted counts additional complete drafts after approving recommended edits. All 317 earlier Notes Only drafts retained their ordered note groups. Seven more opened directly. They cover articulation words, recurring trill and grace patterns, matching bend returns, labelled releases and keyed natural harmonics. Headless Chrome loaded all seven and matched 3,832 attack groups to the generated exercises. An independent check of printed fret sequences accounted for 5,158 notes, allowing for bend targets, ghosts, directions and harmonic pitches.

The three new ClassTab drafts have separate reference MIDI. An ordered comparison of simultaneous pitch sets matched 249 of 267 written targets on c012, 371 of 428 on n047 and 256 of 286 on n073. The comparison permits skips in both sequences, so it cannot verify timing or repeated attacks. Check trill repetitions, strummed chords and the bass line in n047. At lines 70–75 the text places four attacks on the A string while the reference pitches are five semitones higher. The trainer follows the printed string. The other four additions lack reference MIDI. Listen for bend returns and harmonic pitches with a player.

First outstanding problem after recommended edits, counting each file once, was notation or effects on 22, versions or parts on 17, fret digits on 13, tuning or string setup on 12 and layout or endings on 12. Choosing the first manual options in a separate trial opened 20 of these files. Those choices still need confirmation and are excluded from the totals.

## Incoming TAB previews and effects

The receiver previously declined a new offer while the TAB editor was open. It now refreshes an untouched incoming preview in place. A replacement choice hides the inactive editor until the player decides. Local and edited drafts remain protected. Accepted non-TAB lessons dismiss the editor without discarding the draft. [Headless handoff checks](../tests/run-lesson-import-browser.cjs) cover successive offers, keeping or replacing edits, invalid input, regular lesson review and reopening.

The editor highlights the offending text and offers Notes Only when the alternate preview can recover a group. Its message distinguishes full coverage from remaining problems. The [column reader checks](../tests/text-tab-notes.test.js) cover bend prefixes, targetless bends, held releases, punctuation, chord alignment, original PDF lines and ambiguous targets. A separate example from the owner opened in headless Chrome with all 15 groups, 217 Wait targets and 33 practice measures. The generated PDF retained all 124 source lines. The six simplified groups need musical review.

The [400-file offline comparison](../tests/run-text-tab-offline.mjs) reproduced the [previous totals](#independent-fret-reader). Standard opened 238 directly and 43 more after recommended corrections. Notes Only opened 277 directly and 40 more after corrections. Separate before/after comparisons found identical ordered note groups across those 317 drafts. The catalog sample gained no additional whole sheets. Performance accuracy still needs a player check. The full Node suite passed with six skips. Headless TAB, Library, lesson, guide and cached upgrade checks passed. Live sender and physical MIDI checks remain pending.

## Stable v1.14

[Release notes](releases/v1.14.md) cover the changes since v1.13, including earlier website updates. The [upgrade test](../tests/run-cache-upgrade-browser.cjs) uses the unchanged appearance module to check reuse. The library module now has a revision and must refresh with the editor.

## Undo PDF note positions

The [position review](../js/pdf-highlight-review.js) supports Undo and Ctrl+Z or ⌘Z across measures in the current draft. The [suggestions test](../tests/run-pdf-positions-browser.cjs) with `--suggestions` checks restoring estimates, ignoring an empty clear, undoing accepted suggestions across measures and saving corrected positions. The [companion PDF test](../tests/run-pdf-companion-browser.cjs) places marks manually, follows auto-advance, undoes back to an empty draft and verifies Cancel resets history. Checked the taller dialog and the missing count above the action buttons at desktop and phone widths in Chrome. No physical device or fresh Audiveris scan was used.

## Counted text TAB repeats

The [importer](../README.md#practice-from-text-tab) lets players choose total plays for a selection, named section or written range. See [how a repeat is stored and rendered](ARCHITECTURE.md#native-text-tab). Only applied orders affect practice.

[Order tests](../tests/text-tab-order.test.js) cover printed counts, the full practice MIDI sequence, PDF positions, separate adjacent sections, Even practice subdivisions, differing MIDI timing and stored limits. The [library browser test](../tests/run-text-tab-library-browser.cjs) covers selected lines, named sections, overlapping ranges, phone width, PDF pass selection and reopening the editable source. A four-measure import with measures 2–3 played twelve times produced four written bars and 26 performed bars. In isolated Chrome, simulated Wait and Realtime grading each accepted all 26 attacks. Adjacent sections and a twelve-pass whole song also followed the requested sequence. The existing offline regression replayed 400 local inputs. This checks import consistency, without assessing musical accuracy by ear or physical MIDI hardware.

The [companion PDF check](../tests/run-pdf-companion-browser.cjs) also passed. At 1280 px a vertical divider separates the two range selectors. At 320 px the stacked fields omit it.

## PDF repeat corrections

[Correct repeats and endings](PLAYER-REFERENCE.md#correct-repeats-and-endings) changes PDF highlights while the digital score keeps its own playback order. [Storage and offset rules](ARCHITECTURE.md#pdf-repeat-corrections) preserve older assignments and let players undo a correction without clearing their boxes or markers.

The full Node run passed 1,700 tests with six skips, including [range and legacy cases](../tests/pdf-repeat-controls.test.js). In isolated Chrome the [companion PDF regression](../tests/run-pdf-companion-browser.cjs) checked both entry points, side-by-side preview, picking a PDF box without seeking, returning to marking, the note positions shortcut, a 320 px layout, automatic continuation, editing, a gap, removal, restore and a portable library round trip. A Wait test moved the active beat to a different PDF box and toggled beat feedback. Restoring the order brought the manually placed cursor back with its original saved positions. Beat placement, standalone PDF + recording and the guide/demo checks also passed. Personal scores, physical MIDI and mobile hardware remain untested.

## Edition and download checks

The [edition module](ARCHITECTURE.md#browser-cache-across-deployments) keeps the displayed version independent of the latest GitHub download. Use [the edition test](../tests/app-edition.test.js) for local addresses, public hosts, missing metadata and the release link. The full Node suite passed. The menu check now verifies the local version and skips the hidden web disclosure when opening sections.

In isolated Chrome, the local launcher showed its bundled version. The same files served under a simulated GitHub Pages origin showed **Web edition**, and **Build details** revealed the active revision. Checked keyboard access, narrow and desktop layouts, the guides and offline navigation. Verified the GitHub redirect independently. Public deployment and physical device testing were outside this check.

## Independent fret reader

Notes Only can now read targets directly from the printed columns. It can follow unbarred text, short labelled groups with a unique string mapping, clear count guides, matching setup instructions and more bend, hold and strum patterns. The preview shows the affected lines. Realtime spacing is estimated. Keep the option experimental and use Wait for Me for player checks.

The disk-only retest covered the same 400 saved sheets and checked all saved hashes, including 200 MIDI files. Direct includes warnings. Assisted counts only additional whole sheets after approving recommended edits. Each file counts once within each mode.

| Saved set | Standard direct | Standard assisted | Notes Only direct | Notes Only assisted | Previous Notes Only total | New total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Ultimate Guitar first | 62 | 6 | 68 | 5 | 72 | 73 |
| ClassTab first | 62 | 23 | 65 | 20 | 85 | 85 |
| ClassTab second | 71 | 13 | 71 | 13 | 84 | 84 |
| Ultimate Guitar latest | 43 | 1 | 73 | 2 | 62 | 75 |
| Total | 238 | 43 | 277 | 40 | 303 | 317 |

All 281 Standard outputs retained their bar, MusicXML and MIDI hashes. The 303 previously playable Notes Only files retained identical ordered string, fret and pitch groups. Local headless previews agreed across both modes, including assisted apply and undo. Native rendering reached the final measure. Wait positions and pitches, generated MIDI attacks and PDF measure boxes matched the generated exercises, including 77,657 Notes Only targets. Physical Fishman acceptance is still pending.

All 14 additions are Ultimate Guitar sheets without independent MIDI. A separate check located 6,248 isolated frets in order on their strings within the printed groups, with no labelled fretted rows outside those groups. A first comparison miscounted a divider as a string. Checking by group and string resolved the discrepancy. Check omitted strings, alternate tuning, packed attacks, trills and bend returns by ear. All 169 ClassTab comparisons were unchanged. Written order reached 90% pitch-group similarity on 77, with 75 more reaching it using suggested Standard repeats and 17 still below in both orders.

Among the remaining 83 files, 41 opened in separate trials requiring explicit musical choices, setup, a version or a part. These are outside the whole-sheet totals. Of the latest 25 unresolved by default, one opened after confirming a split fret pair. Overall 42 files still lacked a tested path. This is a development sample, with no new catalog requests.

## Notes Only offline comparison

Standard remains the default. Notes Only retries complete rejected groups, reports the affected lines and uses even spacing in written order. The original text stays editable. Retain this as an experimental Wait option. The latest Ultimate Guitar set still falls short of 70 complete drafts per 100. Pause further exception tuning unless a player supplies better evidence.

The offline runner checked hashes for all 400 text files and 200 ClassTab MIDI files. Direct includes warnings. Assisted means a complete draft after one simulated approval of recommended edits. The two modes overlap.

| Saved set | Standard direct | Standard assisted | Notes Only direct | Notes Only assisted | Additional complete drafts |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ultimate Guitar original | 62 | 6 | 67 | 5 | 4 |
| ClassTab original | 62 | 23 | 64 | 21 | 0 |
| ClassTab second | 71 | 13 | 71 | 13 | 0 |
| Ultimate Guitar latest | 43 | 1 | 61 | 1 | 18 |
| Total | 238 | 43 | 263 | 40 | 22 |

All 281 Standard scores retained identical bars, MusicXML and practice MIDI hashes. Both modes preserved the same string, fret and pitch groups for these files. Three previously assisted files opened directly in Notes Only. Of the 97 remaining files, 23 produced a score after explicit notation choices, three after a setup choice and 17 after choosing a version or part. These 43 trials are separate from complete drafts. No tested path opened the last 54. Four of Standard’s 47 manual trials now open directly with matching attacks.

Local native rendering reached the final bar. Wait events, generated MIDI attacks and PDF measure counts matched the generated exercises across 68,005 Standard targets and 72,252 Notes Only targets. Local headless Chrome reproduced both previews for all 400, with assisted apply and undo. Independent checks of isolated numeric frets on the Ultimate Guitar drafts found no missing anchors after distinguishing a triplet guide from string lines. These checks cannot prove intended chords, effects, tuning or song order. No independent MIDI was available for the 22 additional drafts.

Of 169 playable ClassTab files, 77 reached 90% pitch-group sequence similarity with saved MIDI in written order. Testing proposed repeat routes in Standard raised the number reaching that threshold in either order to 152. The same 17 still need review. The comparison uses the longest common subsequence of simultaneous pitch sets divided by the average sequence length. It does not score timing or establish which arrangement is correct. One blocked multi-version file has a MIDI with trailing bytes, outside the 169. Physical Fishman playback remains unverified.

## New Ultimate Guitar sample on d8cd449

Selected 100 previously untested public text TAB versions from a shuffled pool of 208 candidates on catalog pages 42, 48, 55, 61 and 69 ordered by total hits (seed 812207). Excluded previously seen IDs and normalized titles. The collection used serial public requests without a login, at least 25 seconds apart for individual sheets and 90 seconds between groups of 25. No block or rate limit occurred. Future runs use the private copies under `Text TAB tests/ultimate-guitar-100-d8cd449`. Keep song data and the per-title report outside Git.

The fixed reader opened 33 directly and 10 with warnings. One complete draft opened after approval. The previous development set of 100 Ultimate Guitar files reached 62 directly including warnings and 68 after approval. This draw samples a different part of the catalog. Keep the two sets separate when measuring changes.

Of the remaining 56, one opened with the muffled-note reading offered by the editor. Two more opened with an explicit standard tuning confirmed by both headers. These last two were separate manual trials outside the default offline runner. Of the 53 still blocked, first issues involved 22 layouts or barlines, 12 notation marks, 10 playing techniques, seven setup or string labels and two packed fret sequences. A file can have further issues.

The offline runner verified the saved hashes and replayed all 400 inputs. Headless Chrome reproduced the 100 new previews and the draft, undo and choice checks. Native rendering through the end, Wait positions and pitches, generated MIDI and PDF measure counts passed on the 44 direct or recommended scores, covering 10,646 written targets and 18,288 notes. Six offered repeat previews. These checks measure internal consistency. No independent reference recordings or physical MIDI tests were used.

## First pass text TAB import

Replayed all 300 local files against `e77ca4e` with 200 saved MIDI references. First pass includes warnings. The 68 new first-pass scores all carry warnings, with the original text available in the editor. The remaining 42 recommended drafts require one explicit click, with line review and individual choices still available.

| Source | Previous first pass | Clear | Warning | New first pass | Recommended draft | Further choices | Blocked |
|---|---:|---:|---:|---:|---:|---:|---:|
| Ultimate Guitar | 60 | 33 | 29 | 62 | 6 | 16 | 16 |
| Original ClassTab | 35 | 19 | 43 | 62 | 23 | 13 | 2 |
| Newest ClassTab | 32 | 15 | 56 | 71 | 13 | 15 | 1 |
| Total | 127 | 67 | 128 | 195 | 42 | 44 | 19 |

The same 237 exercises kept identical bars, MusicXML and practice MIDI. Tuning, capo, repeat proposals, Even practice counts and all reference comparisons stayed unchanged. The optional-order comparison still reaches 90% for 152 of 169. The 17 differences and 19 blocked sources remain open. A source audit accounted for the labelled diagrams, numbered rhythm guides, measure numbers inside jumps and padded sharp labels separately from fret attacks. Across 18 files, reusing margin dashes keeps 1,322 measure positions aligned with the original text where the previous draft added a column.

Headless Chrome checked every import, both application paths and undo on all 42 complete drafts, plus 57 variants across 44 other sources. The previous cached site, library round trip and player preview passed. Confirm physical Wait input at a restored margin and across a return with the Fishman. These are repeat tests on known material. They cannot establish an unseen-song success rate.

## Text TAB accuracy review

Compared with `df13623` offline. All 300 saved texts and 200 MIDI references matched their saved hashes. First pass means opening the original text, including openings with warnings. The newest 100 first produced 25 first-pass results and 29 recommended drafts on `1031c14`. The later 84 included 33 first-pass results and 51 drafts. Four previously immediate imports across both ClassTab batches now require review of appended examples.

| Source | Automatic | With warnings | Recommended draft | Subtotal | Further choices | Blocked |
|---|---:|---:|---:|---:|---:|---:|
| Ultimate Guitar | 33 | 27 | 8 | 68 | 16 | 16 |
| Original ClassTab | 19 | 16 | 50 | 85 | 13 | 2 |
| Newest ClassTab | 15 | 17 | 52 | 84 | 15 | 1 |
| Total | 67 | 60 | 110 | 237 | 44 | 19 |

The same 237 still yield scores before discretionary choices. In 227 the exercise bars, MusicXML and practice MIDI remained identical. The other ten kept every pre-appendix bar unchanged after approving the study examples. The five extra decisions cover a choice of arrangement with a repaired margin, an arrangement with octave markings, one continuous guitar part, literal bracketed frets and artificial harmonic practice. These trials establish that a score can open. An alternative version may be incomplete and practicing the lower frets of artificial harmonics can differ substantially from the recording.

Of 169 comparable scores, 77 reached 90% ordered pitch-group similarity in written order and a further 75 with the optional order preview. The better of the two rose from 128 to 152 with no decrease for any individual score. Three written-only comparisons dropped 1.3 to 2.1 percentage points after excluding examples that also occur in repeated passages. All three exceeded 94% with the proposed passes. Of the original 41 differences, two crossed the threshold in written order and 22 more with proposed passes. The other 17 include rolled or separated chords, ornaments, ambiguous returns and different passages. Keep written pitch and order unless the player approves changes. This comparison cannot verify tempo, attack timing or articulation. No MIDI reference was used to choose notes or passes in the importer.

Offline Chrome checked 300 previews, applied and undid 110 recommended batches and exercised 57 variants across 44 other files. Native score checks included rendering through the last bar and comparing Wait positions, frets and pitches. Cached upgrade, library and Mayer checks passed. Physical MIDI, sound and musical interpretation still need player review.

## Offline retest of 300 text TABs

Compared the current reader with `1031c14` using 300 saved texts and 200 local MIDI references. The original 153 playable results from the first 200 kept identical exercise bars, MusicXML and practice MIDI. One now carries a warning. In the newer set, 32 more files opened and two previously counted duets now require part selection. That moves the new set from 54 to 84 before manual choices.

| Saved source | Automatic | With warnings | Recommended repairs | Subtotal | Further choices | Unresolved |
|---|---:|---:|---:|---:|---:|---:|
| Ultimate Guitar | 33 | 27 | 8 | 68 | 15 | 17 |
| ClassTab original | 21 | 17 | 47 | 85 | 12 | 3 |
| ClassTab additional | 15 | 18 | 51 | 84 | 12 | 4 |
| Total | 69 | 62 | 106 | 237 | 39 | 24 |

The 39 include 24 optional readings, one capo choice, 11 files with at least one usable arrangement and three duets with both parts individually playable. These checks simulated choices. Another version can still fail, and a proposed reading may be musically wrong. No excerpt, ignored passage or original MIDI fallback counted. `node tests/run-text-tab-offline.mjs` checks saved hashes and preview totals from the original and, when present, additional private folder. Its version counter uses recommended repairs only. The separate manual checks also exercised the capo choice and one more version with a harmonic decision.

Corrected an overlooked Drop D header and separated a performer's capo from the printed transcription. Checked both parts of three stacked duets. For the two previously combined duets, aligning the selected parts by printed columns matched 38 of 40 and 51 of 51 reference pitch groups. Two written low E frets differed from the MIDI. Kept the source. Of the 169 ClassTab results in the subtotal, 128 reached 90% similarity in written or proposed repeat order. This compares ordered pitch groups using twice the longest common subsequence divided by the combined lengths. It cannot verify rhythm, articulation, fingering or author intent. The reader never consults this statistic to choose pitches or passes.

Offline checks rendered the subtotal through the final bar, compared native Wait events with the generated string, fret and pitch groups, and checked Even practice and proposed repeats. Headless Chrome covered 300 previews, 106 assisted drafts with undo and 51 individual selection paths. Library, cache upgrade and dense Wait playback checks passed. The regression suite passed 1,675 tests with five optional fixture checks skipped. Physical Fishman input and listening checks remain open. Keep private files and individual results outside Git.

## Arrangement selection and offline import checks

Rechecked all 200 private texts from disk. The original 146 generated exercises, MusicXML files and practice MIDI files stayed identical. Seven more files opened using evidence in the sheet, including a wrapped direction, keyed tremolo and held bends, labelled harmonics, triplet and trill guides and symbol examples. Recommended edits still require approval.

| Saved source | Automatic | With warnings | Recommended repairs | Total | Further review |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ultimate Guitar | 33 | 27 | 8 | 68 | 32 |
| ClassTab | 22 | 16 | 47 | 85 | 15 |
| Combined | 55 | 43 | 55 | 153 | 47 |

Of the 47, 19 generated complete practice drafts with unselected choices simulated, one more needed a manual capo setting and seven contained two versions. Each version was tested separately. Eleven versions opened directly or with recommended edits and three needed further choices. That leaves 20 files without a tested complete path. The 27 choice-dependent files are outside the recommended total. A different reading could change pitches, attacks, tuning or endings.

The disk runner checks saved input hashes. Additional offline checks used native rendering through the final measure, Wait events, MIDI pitches, strings and frets, PDF positions, Even practice and an isolated headless editor. Four newly recovered files had reference MIDI. Written attack sequence agreement was 87%, 95%, 92% and 59% respectively. The last rose to 86% with proposed repeats. The comparison uses ordered pitch groups and can differ with repeats, ornamentation or arrangement. This checks consistency and flags differences for listening. Physical MIDI, musical accuracy and success on new songs remain unverified.

## Repeat preview and Even practice

Retested the same private 200 texts from disk with `node tests/run-text-tab-offline.mjs` and separate headless and native score checks. Kept all 137 existing exercise, MusicXML and practice MIDI hashes unchanged. Recovered nine additional songs. Improvements include keyed trills and harmonics, stacked strokes, matched bend releases, boxed counts, held notes crossing dividers and captioned fingering or trill examples in the legend. Examples require review against a numbered earlier measure and stay visible on the PDF.

| Source | Automatic | Warnings only | Added with approval | Whole written scores | Blocked |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ultimate Guitar | 33 | 26 | 6 | 65 | 35 |
| ClassTab | 22 | 16 | 43 | 81 | 19 |
| Combined | 55 | 42 | 49 | 146 | 54 |

Approval was simulated once for recommended repairs only. Four additional explicit decisions remain outside the totals. All 200 previews ran headlessly, including apply and undo of the 49 drafts. Checked all playable songs in Even practice and all 46 proposed repeat orders. Compared the predicted visits against native score events, generated MIDI, PDF position counts and final rendered measure. Among the 29 suggested orders with reference MIDI, 28 improved [ordered pitch-group agreement](#layout-and-notation-comparison), 24 reached 90% and eight matched exactly. One sheet explicitly says its MIDI omits repeats. Suggestions are optional. The 17 other orders have no MIDI reference.

A separate personal file produced 225 Wait targets and 333 notes. Even practice retained them in 33 shorter measures. Including its 36 ghost frets and approving the marked repeat produced 266 targets and 412 notes in 39 measures. Checked the final target and saved library reload in isolated Chrome. Physical MIDI, audible timing and unseen songs remain pending. Neither private inputs nor personal exports are shipped.

## Repeat order and whole-song retest

Ran `node tests/run-text-tab-offline.mjs` on the same 200 local texts and verified the stored hashes, including the 100 companion MIDI files. No song downloads. The approval column simulates accepting the suggested edits once. It excludes four additional drafts that need explicit decisions. This is a development sample.

| Source | Automatic | Warnings only | Added with approval | Whole written scores | Blocked |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ultimate Guitar | 33 | 24 | 5 | 62 | 38 |
| ClassTab | 22 | 14 | 39 | 75 | 25 |
| Combined | 55 | 38 | 44 | 137 | 63 |

All 116 previous exercise, MusicXML and practice MIDI hashes matched. The 21 gains include four unedited imports and 17 assisted drafts. Checked 8,939 note starts against source rows across 406 new systems, accounting for marked ghost notes, harmonic pitches, measure numbers in jump instructions and the one-attack interpretation of a repeated bend fret. That check verifies the chosen reading. It cannot confirm a second pick, timing or the intended sound.

Of the 13 previously flagged assisted ClassTab songs, four matched the MIDI pitch groups exactly and six more reached 90% or higher after separately simulating likely printed repeats and returns. One starting repeat was inferred. Three remained below 90%, with differences in bass entries, octaves and chord grouping. Of the 18 new ClassTab gains, nine reached 90% in written order (three exact). Six of the other nine reached 90% under candidate repeat orders. The three new Ultimate Guitar gains have no reference MIDI. See [the metric](#layout-and-notation-comparison). These comparisons did not change the imports.

For all 137 playable results checked final measure rendering, Wait events, string, fret, pitch, practice MIDI, PDF positions and adjustment ranges. Headless Chrome checked all 200 previews and applied and undid all 44 assisted drafts. Tested the cached upgrade from `95caed0`. Listening, physical Fishman checks and testing new local material remain pending.

## Offline whole-song repairs

Tested the same 200 private local files with `node tests/run-text-tab-offline.mjs`. Applied the preselected groups once to a temporary draft of each blocked sheet. No reference MIDI, manual pitch choices, exclusions or passages influenced these results. This is a development sample and simulates approval. Player confirmation and an unseen local sample remain pending.

| Files | Automatic | Warnings only | Added by recommended edits | Total opened | Still blocked |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ultimate Guitar | 33 | 22 | 4 | 59 | 41 |
| ClassTab | 21 | 13 | 23 | 57 | 43 |
| Combined | 54 | 35 | 27 | 116 | 84 |

The 89 unedited scores preserved exercise notes, MusicXML and practice MIDI hashes. For all 116 checked native rendering to the final measure, Wait events, string, fret and pitch, generated MIDI, PDF counts and adjustment ranges. For the 27 additions, independently compared 9,360 starts in order per string across 301 written systems, interpreting repeated digits and natural harmonic pitches. Timing, chord grouping and intended repeats remain separate concerns. Four additional files could open with explicit choices. They remain in the blocked count.

Of the 23 assisted ClassTab drafts, ten reached 90% ordered pitch-group agreement with local MIDI, including five exact matches. In four more, all written pitch groups appeared in order with extra groups in the MIDI. The other nine need closer comparison. See [the metric](#layout-and-notation-comparison). The four new Ultimate Guitar scores have no reference MIDI. An apparent duet gain was excluded because sequential parts can misrepresent simultaneous playing.

Headless Chrome checked the 200 previews and applied and undid all 27 additions. The cache upgrade test exercised the repair selector and cancellation from `1bb3b0e`. The source files and personal reports remain outside Git.

## Cached startup after the PDF update

With scripts and styles cached from main at `93aff4f`, the new page ran an old bootstrap that queried the removed PDF choice dialog. Chrome stopped before the toolbar was usable. The [upgrade test](../tests/run-cache-upgrade-browser.cjs) reproduced that failure before the change. With the revised URLs it passed the previous, returning and fresh visits under a site subdirectory. It checks the fretboard, PDF chooser, recording editor and changed asset requests, and verifies that an unchanged module is still served from cache on return. No player data needs clearing.

## Cached text TAB repairs

A returning Chrome visitor with assets cached from `a56b36f` received the new instructions but missed the harmonic quick edit for `<7>`. The revision now includes both the directions and review dependencies. The [upgrade test](../tests/run-cache-upgrade-browser.cjs) checks the actual repair and undo, the four TAB module requests, the PDF chooser and recording setup. Chrome passed returning and fresh visits using baselines `a56b36f` and `93aff4f`. The offline sample retained 89 playable scores, including 35 with warnings.

## Offline text TAB and editor repairs

Replayed all 200 private inputs against `ddd583a` with no network requests for songs, selections, exclusions or edits. Reused the saved tab2gp5 results. Applied the idea of identifying a complete system separately from surrounding guides. No converter dependency or imported code. See the [original comparison](#layout-and-notation-comparison) for the pitch-group metric.

| ClassTab piece | Trainer now | tab2gp5 | What changed |
| --- | ---: | ---: | --- |
| Bartók, Children's Song | 100% | 100% | Separate tuning and key signature |
| Tisserand, Romanza | 98.5% | 97.7% | Read the octave harmonic key and triplet guide |
| Bosch, Lamento | 100% | 99.5% | Separate triplet guides and the legend from strings |
| Koshkin, Amphion | 100% | 96.0% | Verify left-hand fingering rows and a sustained harmonic across systems |

Ultimate Guitar remained at 55 whole scores (33 automatic, 22 warnings). ClassTab went from 28 to 34 (21 automatic, 13 warnings). All 83 retained scores preserved exercise notes, MusicXML and practice MIDI. Three existing imports gained warnings. Native rendering through the final measure, practice string, fret and pitch, generated MIDI, PDF counts and adjustment ranges passed on all 89 scores.

All six gains passed the basic fret screen. The other two gains were Zenamon's Calmo (100%) and Hayden's Birthday Waltz (73.8%). The waltz plays once in printed order and now warns about D.C. al Coda. Romanza includes a printed A-string fret 1 where the reference plays MIDI 48. The text takes precedence. The ClassTab count reaching 90% went from 20 to 25. Exact ordered pitch matches went from 9 to 13. Timing, performance effects and hardware remain unverified.

Of 111 blocked files, 99 had at least one new hint or an available edit and 36 had quick edits (previously five files). Replayed all 108 individual choices separately from the original draft. Each changed its target and reran the reader. Only two files could open from a single choice. These trials do not validate player intent or count toward the unedited totals.

## Layout and notation comparison

For repeat tests run `node tests/run-text-tab-offline.mjs`. The private fixture folder is `Documents/ChatGPT/Guitar Trainer/Text TAB tests/layout-200` under the owner's home directory. An alternate local folder can be passed as the first argument. It holds the 200 texts, 100 reference MIDIs, manifest and comparison results outside Git. The runner checks file hashes and reports preview and note count differences. It does not repeat the separate converter or playback checks. Stop on missing data. Do not batch request Ultimate Guitar for retests or new draws.

Compared the previous draw of 100 public Ultimate Guitar text versions with the same files on `cc5f9ed`. All prior preview levels reproduced. Ultimate Guitar rate-limited new listings. For a separate draw, shuffled eligible [ClassTab](https://www.classtab.org/) text files with matching MIDI filenames, excluding the earlier ClassTab sample (Python seed 9377). The styles differ. The second sample tests generalization to classical arrangements. Both builds used the full text without selections, edits, exclusions or input MIDI.

| Sample | Before | Now | Automatic | Warnings | Required | Wait targets | Note starts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Previous Ultimate Guitar | 39 | 55 | 33 | 22 | 45 | 10,626 | 16,032 |
| Fresh ClassTab | 28 | 28 | 24 | 4 | 72 | 6,071 | 8,039 |

Side-by-side strings, margins, repeat directions and corroborated ornaments recovered 16 whole imports. The 67 retained scores kept identical exercise notes, MusicXML and practice MIDI. One initial ClassTab gain joined two versions of Bach BWV 846 with different setups. Added a version boundary check and repeated both sets. That file now requires a selection. Headless Chrome checked all preview levels and all 83 accepted scores through the final measure, including practice events, generated MIDI, PDF counts and review ranges. Physical input remains pending.

| Reader | Ultimate Guitar opened / screened | ClassTab opened / screened | ClassTab ≥90% MIDI | Both ClassTab checks | Exact pitch groups |
| --- | ---: | ---: | ---: | ---: | ---: |
| Trainer | 55 / 55 | 28 / 28 | 20 | 20 | 9 |
| [tab2gp5](https://github.com/woody6402/tab2gp5/tree/7e72e550035b9d2d4bb288cdfe2034be90bcaf03) | 91 / 35 | 84 / 33 | 24 | 17 | 6 |
| [Stan15 TAB2XML](https://github.com/Stan15/TAB2XML/tree/16e869b901247f16d4383711d885674374f4a3c4) | 88 / 13 | 88 / 7 | 2 | 0 | 1 |
| [alborzdev TAB2XML](https://github.com/alborzdev/TAB2XML/tree/0c56dd12b1cb19b71a68343ea316cad32701b425) | 17 / 2 | 0 / 0 | 0 | 0 | 0 |

Used the Python CLI with PyGuitarPro 0.11 and Java guitar readers and writers headlessly, adapting Stan15 GUI severity and resource paths. All passed a control. Counted native renders with pitched practice events. The basic screen checks clear isolated frets in order per string, a loose digit-count ceiling and available Ultimate Guitar tuning and capo. Ordered non-percussion MIDI pitch groups use twice the longest common subsequence divided by combined lengths. Repeats and arrangements can differ, timing is excluded and a pass cannot establish every note. Four blocked pieces passed both checks via tab2gp5. Investigate those patterns separately before considering opt-in repair previews. No third-party code or song files bundled.

The offline replay reproduced all 200 levels and counts. Node passed 1,626 tests with five skipped. Isolated Chrome passed the guides and text TAB workflow. The library check missed the timed radio selection once after restore while running alongside the importer test. It passed twice in isolation. Watch for recurrence.

## Whole song text TAB review

The previous 100 public Ultimate Guitar text versions reproduced all 100 preview levels on `b16ebd7`. The new draw used PowerShell seed 901220 on 479 public candidates from pages 30, 32 and 34–41, excluding prior IDs and normalized titles from the 95 and three 100-song samples and the original pasted example. Kept both importer versions fixed for that comparison. Each saw identical text, including available catalog setup. No edits, selections, excluded lines, outside converters or supplied MIDI contributed to the counts.

| Set | Whole before | Whole now | Automatic | With warnings | Required | Wait targets | Note starts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Previous 100 | 33 | 47 | 29 | 18 | 53 | 9,578 | 15,790 |
| Fresh 100 | 38 | 39 | 32 | 7 | 61 | 6,700 | 10,274 |

Fifteen previous failures opened. Light My Fire now asks for a manual tuning because the author requests a lower setup without specifying an unambiguous interval. The fresh gain was Deathmetal, with capo on the first fret. All 70 retained whole scores preserved exercise notes, MusicXML and practice MIDI. Reported groups changed from 529 to 474 and from 452 to 470 respectively. The separate coverage check can flag additional rows on already blocked sheets.

Headless Chrome matched all 200 preview levels. For the 86 whole scores, checked native rendering through the last measure, string, fret and pitch groups in practice, MIDI attacks, PDF measure counts and adjustment bounds. A separate scan of the included source rows matched 26,064 ordered note starts per string under the assumed tuning, capo and interpretations of repeated digits, holds, harmonics and bend destinations. The checks cannot establish every passage, technique, intended repeat or performance timing. The 45 synthetic margin cases covered guitar and both bass string counts. Check the before/after choices and pitch response on the owner's browser and Fishman. No source sheets were added to the distribution.

## PDF practice sheets and recognition

Ported the [Piano workflow at 91e75c7](https://github.com/ztbishop/piano-trainer-studio/tree/91e75c7) on December 20, 2026. **Open PDF or images…** precedes cleanup. Attach appears only with a score. Pairing and **PDF + recording** are separate choices. Local engine detection covers new scores, retries and Audiveris positions. The standard-notation converters share the prepared pages and return to Guitar’s part, pitch, tuning and playback preview. Only Audiveris supplies reusable layout. See [architecture](ARCHITECTURE.md#creating-a-practice-score-from-a-pdf) and [practice sheet checks](HOMR-DISTRIBUTION.md#practice-sheet-checks).

- Node 24 ran 1,621 tests with 1,616 passing, five private-fixture skips and no failures. Guide and scan-cleanup checks passed. Chrome covered the guide and demo downloads, image drops and paste, whole-book selection and suggestions, undo, page breaks, 320–1280 px layouts, recent list eviction, independent zoom, multi-page masking, cursor setup recovery, canceled matching selection, exact pairing and library backup. A 264-page synthetic book needed 297,459 bytes to reach the last page.
- The bundled First notes PDF produced four measures and 15 attacks with browser homr, installed official homr 1.0.0 and Audiveris. Desktop retries received identical masked copies. The saved PDF matched the input hash. Browser tests used a simulated HTTPS subdirectory, cancellation, cache reuse, corruption and removal. A private guitar lesson also opened with 20 measures using partial model downloads. Counts alone do not establish transcription accuracy.
- With a private Bach PDF and existing Audiveris export, matching found 561 of 561 attacks, including after score creation and review. The original first page had 206 text items containing digits and the new sheet had none. Keep the original for embedded frets. Suggestions found five passages there and grouped synthetic five-line, six-line and paired examples correctly.
- Chrome regressions checked Wait and Realtime cursors, suggestion acceptance, saved positions and offline reopen, recording sync, sparse taps, repeat mapping, loops, companion save and restore. Physical devices, fresh installs and live hosting remain [pending](TODO.md#pdf-practice-sheets-and-recognition-on-dev). No personal music is included.

## Text TAB notation retest

Re-fetched the 100 previous fresh public Ultimate Guitar TAB versions by ID. The baseline from `8ea01f7` reproduced all 100 preview levels with 47 whole scores and 493 problem groups. The same inputs, without manual edits or exclusions, now produced 77 whole scores (44 Automatic and 33 Playable with warnings), 17 additional playable selections and six with no verified six-line passage. Problem groups fell to 209. The earlier 47 retained identical exercise notes, MusicXML and practice MIDI. The new rules recovered the following sheets, grouped by their first previous error.

| Previous blocker | Whole scores recovered | Previously blocked |
| --- | ---: | ---: |
| Symbols and techniques | 20 | 28 |
| Tuning or capo | 3 | 10 |
| Number of strings | 3 | 6 |
| Layout | 2 | 6 |
| Fret spacing | 2 | 3 |

The basic check rose from 46 to 73. Four scores needed a closer look because of packed strums, repaired separators, adjacent passages or bends across dividers. A second source scan matched all 36,260 note starts by ordered string, fret and pitch using the stated readings of repeats, ties, bends, harmonics and tuning. The 77 scores have 21,144 Wait targets. Checks included native rendering, practice notes, MIDI attack groups, PDF highlight counts, adjustment bounds, isolated headless Chrome previews and five Show and Edit selections. This does not verify timing or musical intent by ear. Check dense passages, capo settings and harmonic targets on the owner's browser and Fishman.

For a separate test, shuffled public Ultimate Guitar text TAB listings from pages 9, 13, 17, 21, 25, 29, 31 and 33 with PowerShell seed 831220. Excluded prior titles and IDs from the 95 and both previous 100-song draws, plus the initial pasted example. Passed over unavailable entries. The same frozen importer and baseline both opened the same 33 whole sheets with identical generated scores and practice MIDI. The current previews showed 28 Automatic and five Playable with warnings. An additional 54 allowed an isolated passage and 13 had no verified passage. No new whole imports were demonstrated on this draw.

On the fresh 100, problem groups fell from 631 to 529 across eight sheets. Four gained practice targets through Use playable rows, including Slither (919 to 1,007) and Samba Pa Ti (now 385). This option explicitly skips flagged groups. Of the 67 blocked sheets, 53 generated a score with that option and 18 had just one problem group. First problems on the baseline were notation (34), tuning or capo (11), string count (9), layout (7) and fret spacing (6).

Both versions passed 31 basic source checks on fresh sheets. The direct scan matched 11,905 written starts on all 33, using standard tuning where no clear setting was detected. **Light My Fire needs a tuning check.** Its author asks for a lower tuning in prose on lines 43, 581 and 840. The importer uses standard tuning. A fret match under that assumption leaves the intended pitch unresolved. The checks also cannot establish performance timing, repeats, or whether a written bend should be picked again. No song text or external converter code is in the repository.

## Text TAB source review

The same 100 Ultimate Guitar versions and source byte counts reproduced 73 whole scores on `299ed58`. After the changes, 90 opened whole (43 Automatic and 47 Playable with warnings) with 23,603 Wait targets. Nine of the remaining ten opened a selected six-line passage. Blind has extra strings. All 73 previous whole imports still opened. For 72, the practice events and exported MusicXML and practice MIDI were unchanged. In Angeles, three reference charts had contributed 66 extra notes. They now stay on the PDF with a warning.

The original basic source check rose from 64 to 77. It looks for at least one clear fret, checks the order of those frets per string, compares total notes against a rough source count and checks the catalog tuning and capo. The 13 flags include all nine previously flagged songs. A separate line-by-line reconstruction checked the ordered string, fret and pitch for each of those nine (3,815 note starts) and the four additional flags (5,212 starts). All matched the stated interpretations. This required distinguishing chord shapes, held frets, packed strums and adjacent systems, adjusting the capo mid-song and using two printed tunings that differ from the catalog. The author of Timro Maya questions a fret on line 48. Its warning remains. These are interpretations of written attacks, without an independent recording or timing reference.

The fresh draw used 100 distinct public Ultimate Guitar text TAB titles on catalog pages 7, 11, 15, 19, 23 and 27, shuffled with PowerShell seed 581220. Excluded the previous 195 titles and versions and the original pasted example. One unavailable entry was passed over. The importer stayed fixed during evaluation.

| Sample of 100 | Whole on `299ed58` | Whole now | Automatic | With warnings | Passed basic check now | Passage only | No verified passage |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 73 | 90 | 43 | 47 | 77 | 9 | 1 |
| Fresh | 47 | 47 | 42 | 5 | 46 | 41 | 12 |

The fresh set retained the same whole scores, MusicXML, practice MIDI and 46 basic passes. An independent per-string scan matched the 20,903 written starts on all 47, using the catalog tuning, capo, marked ghost notes and the starting pitch of each bend. The basic counter missed the final chord after a repeat in All The Small Things. In Happy Birthday, the shorter version omits the author's optional note. The preview describes that as a continuation. A check of written starts cannot distinguish a hold from an omitted optional attack.

Seven fresh songs had fewer problem groups (564 to 493 in total). Misery Business accounts for 60 of the 71 fewer groups. No fresh whole-song improvement was demonstrated. First blockers were symbols or techniques (28), tuning or capo (10), string count (6), layout (6) and fret spacing (3). Eleven sheets had just one problem group. For the next comparison keep a new sample separate from songs used to develop rules.

Checked the preview state and available actions for all 200 in isolated headless Chrome. Show and Edit selected original chart, strum, optional and questioned marks in three songs. Loaded and rendered whole MusicXML scores and the sampled passages with bundled alphaTab. Compared practice string, fret, pitch, MIDI attack groups, PDF measure and highlight counts, and checked whole-score adjustment bounds. Check timing, dense rows and warning edits with a Fishman. No outside converter or fallback runs during import.

## Text TAB review and 100-song retest

Retested the [converter comparison](#text-tab-converter-comparison) sample by version ID with the same source byte counts and no manual corrections or exclusions. The importer from `0362393` reproduced the 42 whole imports. Those 42 retained identical exercise notes, MusicXML and practice MIDI bytes. The revised importer opened 73 whole sheets with 14,986 practice targets. Of the other 27, 26 produced a playable six-line passage when selected separately. No More Tears still needed editing even for a passage.

| Preview | Whole imports | Passed basic source checks |
| --- | ---: | ---: |
| Automatic | 43 | 43 |
| Playable with warnings | 30 | 21 |
| Correction required | 0 | 0 |

Isolated headless Chrome matched all 100 preview states and checked counts and button availability. Native rendering and ordered practice notes including string and fret, MIDI attacks, PDF measure and highlight counts and review offsets were checked on whole scores. The source comparison reused the original note ceilings and metadata and rescanned unambiguous frets. Seven sheets had slightly more checkable frets in this scan. All earlier whole imports still passed. Nine new whole scores need review. Two used alternate tunings, one shifted capo, five exceeded the estimated note count and one had no independently readable group. These flags can reflect limitations of the comparison itself, including gaps between passages, corrected opening bars and compact chords.

Adopted more tolerant handling of layout, repeated digits and labelled ornaments while retaining original source locations and explicit failures. No external converter code or song data was added. This is a development sample. The checks cannot establish faithful timing, technique or coverage of every passage. Some dense measures triggered compression warnings at 900 pixels. Check readability, warning edits and capo changes on the owner's browser and Fishman.

## Text TAB converter comparison

On development build `55d3221`, a separate sample used 100 public Ultimate Guitar text TAB titles from catalog pages 6, 8, …, 28. The draw used PowerShell Get-Random seed 551220 and excluded previously tested titles and versions. One multi-song collection was replaced by the next eligible individual song. All four tools received the same unedited visible text with tuning, key and capo fields where available. The earlier 95 were development examples and their pass rate did not carry over to fresh material.

| Converter | Opened in practice out of 100 | Passed basic source checks out of 100 | Exact synthetic controls out of 16 | Separate ClassTab sample at ≥90% MIDI agreement out of 100 |
| --- | ---: | ---: | ---: | ---: |
| Guitar Trainer | 42 | 42 | 15 | 18 |
| [tab2gp5](https://github.com/woody6402/tab2gp5/tree/7e72e550035b9d2d4bb288cdfe2034be90bcaf03) | 87 | 21 | 2 | 22 |
| [Stan15 TAB2XML](https://github.com/Stan15/TAB2XML/tree/16e869b901247f16d4383711d885674374f4a3c4) | 89 | 14 | 9 | 4 |
| [alborzdev TAB2XML](https://github.com/alborzdev/TAB2XML/tree/0c56dd12b1cb19b71a68343ea316cad32701b425) | 12 | 2 | 7 | 0 |

Opened required a file that loaded, rendered and produced pitched practice targets in the bundled alphaTab engine. External tests used default Python CLI settings with PyGuitarPro 0.11 and local headless Java drivers in guitar mode with the projects’ own parsers and writers. The basic check required unambiguous dash- or bar-delimited frets to appear in order on their strings, no more note starts than printed digits could explain, and agreement with displayed tuning and capo. One sheet had no checkable six-string groups. Repeats, optional passages and tuning interpretations can cause false alarms. Missing ornaments and timing errors can go undetected.

All 42 whole trainer imports passed score, PDF and MIDI checks across 7,074 targets. Isolated Chrome previews agreed on all 100. Another 46 sheets yielded at least one playable group when tested separately. Only the trainer passed on 26 sheets. At least one outside tool passed on 10 that the trainer blocked. Investigate the differences before adopting any fallback. For instance, on Despacito the two alternatives that passed disagreed on attack count. On 53 sheets tab2gp5 exceeded the estimated printed note count. It can write separate attacks when splitting a duration. Stan15 missed clear frets on 67 sheets. Synthetic tests confirmed extra attacks and a missing section. Reviewing comments and dash spacing on copies recovered two blocked titles in an exploratory trial.

The independent [ClassTab archive](https://www.classtab.org/) sample used 100 distinct titles with matching MIDI filenames. Compare ordered groups of simultaneous pitches, excluding MIDI percussion. Agreement was twice the length of the longest common subsequence divided by the sum of the two sequence lengths. This comparison is sensitive to repeats and arrangement and ignores duration. One Stan15 playback attempt hit a memory limit. Of 25 whole trainer imports, 18 reached 90% versus 15 for tab2gp5 on those same 25. The latter reached 90% on seven additional pieces. Trials on copies with labelled grace notes and sustained bars recovered six pieces, five above 90%. In eight exact pitch matches, using column spacing between known first and last attack times per measure reduced mean absolute placement error from 2.17% to 0.13% of that span across 901 interior attacks. This small test did not estimate tempo or measure boundaries.

No third-party converter or source sheets were added to the trainer. These results describe automated checks. Actual playing, interpretation and timing still need musician review.

## Text TAB retest of 95 versions

The same public text and header for each of 95 previously sampled Ultimate Guitar versions went through the importer before and after these changes. On `2225783`, 69 opened in full, 22 had a playable passage and four needed review throughout. All 95 now produce Written TAB without manual exclusions. All 69 previous successes retained their target counts. No source sheets are distributed with the tests.

Checks covered 2,275 groups of strings, 4,482 practice measures, 38,846 targets and 56,560 written notes. The bundled alphaTab renderer opened the generated MusicXML. The playback timeline and practice MIDI pitches agreed with the parser, PDF highlight counts matched targets, and a separate scan checked for unmapped string rows. This measures internal consistency on a known sample. Timing, part choices, repeats and techniques still need musical review.

All 95 previews enabled Open practice score in isolated headless Chrome. Synthetic checks covered editing original lines, opening the score, verifying both guitar pitches in playback and saving and reopening editable sources. Node passed 1,586 tests with five optional skips. The original pasted example also parsed all 11 string groups with 225 targets.

The fixes cover damaged labels, dividers, staggered notes, repeated shorthand, performance directions, chord references and guitar setups. Review the two-part assignments in *Even Flow* and *No Surprises* in particular. The parts play in sequence. Check the sounding pitches for natural harmonics and the base notes for artificial harmonics. Physical MIDI acceptance remains open.

## Text TAB priorities and test history

The owner prioritized recurring import issues and deferred the three review levels in the [checklist](TODO.md#native-text-tab-import). Earlier checks of 95 distinct versions across three builds totaled 57 full scores, 31 partial imports and seven with no playable passage found. Those totals are historical.

The parser now restores one missing internal barline over a dash or space when every other boundary agrees. A single space can separate frets, and a slide between labelled muted marks adds no pitch. Synthetic tests checked the original source, review locations, PDF positions and MIDI attacks. Node passed 1,576 tests with five optional skips. Syntax, isolated Chrome import and guide checks passed. Physical MIDI checks remain open.

## Text TAB comments and whole-passage review

The importer now uses the shared closing bar to separate trailing prose from music. Recognized repeat instructions and hold counts stay on the PDF without adding pitches. Aligned capital I dividers, shared open row endings, muted strings in chords, labelled palm mutes and ghost techniques have synthetic coverage. The importer still requires all selected groups to pass. An unresolved mark blocks the whole passage unless the player edits or excludes it. Practice grading is unchanged.

Selected 20 new titles randomly from 178 eligible public text versions on catalog pages 9–12. Excluded all 75 earlier titles. Both 28442ab and the first pass produced nine complete scores, seven with playable passages and four needing review throughout. After using the new sample to refine trailing comments, repeated zeros and capo metadata, the same versions produced 13 complete, five partial and two requiring review throughout. This second result is specific to the development sample. The nine previous complete scores retained their target counts. All 4,338 targets across the 13 final whole scores matched the automated playback and position checks.

Node passed 1,574 tests with five optional skips. Syntax checks and isolated Chrome import, library and guide checks passed. The browser test selected the original capital I for editing, retained the source text and confirmed a repeat count added no attacks. Musical interpretation, listening and physical MIDI checks remain open.

## Compact strums and a fresh text TAB sample

Used small synthetic examples of the previous warning patterns for development. The importer separates supported adjacent frets, keeps each attack in its printed column and lists the source digits in automatic adjustments. Added Drop C, Low C and two Open D choices. The parser now distinguishes parenthesized bend destinations from ghost notes, reads additional repeat and ghost markings, and accepts a prose mention of a capo alongside a numbered instruction. Conflicting pitches and uncertain numbers still need review.

Compared eb3df15 with the update on 20 new public text versions randomly drawn from 192 eligible titles on catalog pages 5–8. Excluded earlier titles and deferred all 55 earlier song retests. Full written imports rose from five to six, with 2,092 matching practice targets. The other 14 each had at least one independently playable passage. One previously blocked sheet gained four of five named sections through Drop C. Six partial imports had one flagged group. Six songs had row-ending warnings. Check comments and repeat instructions in and after the strings in a future pass, including the case where a letter in prose gets reported as a bend. No external song text is stored in the project.

Node passed 1,567 tests with five optional skips. Syntax, isolated Chrome import, library and guide checks passed. The editor selected the original compact digits, and the player received three Drop C chord attacks. Listening and physical MIDI checks remain open. These tests check score and practice consistency. Transcription accuracy remains unverified.

## Long text TAB passages and common notation

Removed the 128-measure cutoff. Practice MIDI still limits a passage to 12,000 attack times and 24,000 distinct note starts. Double barlines, repeat counts, muted stacks, corroborated tuning labels and several common bend and continuation forms now have automated coverage. The text and PDF retain the original marks. Ambiguous releases, grouped frets and conflicting capos still need a decision.

Replayed the same 35 public text versions against ed011db and this change. Full written imports rose from 18 to 30, passage-only results fell from 11 to four and six requiring review throughout fell to one. All five original versions still passed. On a separate random sample of 20 other versions, full imports rose from seven to eight. Eight more had playable passages and four needed review throughout. Repeated problems included tuning labels, compact fret numbers, bends and parentheses. Keep testing new samples separately from the examples used to make fixes.

For whole sheets, the background checks compared native score rendering and practice pitches to the parsed notes, counted PDF boxes, highlights and practice MIDI starts, and checked source coverage. Separate passages needed a loadable score with matching practice target counts. These checks cannot establish the intended musical interpretation. No third-party songs are included in the repository.

Node passed 1,561 tests with five optional skips. Syntax checks and isolated Chrome import, library and guide tests passed. The player loaded 156 measures, a 320-measure conversion retained its last PDF highlight and MIDI attack, and the MIDI limits passed at the exact boundary. Listening and physical MIDI checks across measure 128 are pending.

## Reviewing automatic text TAB adjustments

Practice preview lists the affected string groups and lets the player select an occurrence by line and column. Show selects the whole group. Edit selects the source mark. Routine notation has a separate list. The source and PDF keep the original frets.

Five randomly sampled text versions from the Ultimate Guitar Tab catalog all needed review on the initial paste. Testing the patterns separately covered middle-dot header separators, isolated spaces, labelled slides, compact dead-note legends, same-string holds across barlines and explicit unisons. No third-party song files were added. The original five full sheets were not rerun against the final code.

Node 24 passed 1,555 tests with five optional skips. Background Chrome checks covered narrow screens, individual edits, unison positions, library restore and the supplied paste. Its six main review entries include the repeated bend and the split run. All 225 saved highlights and 333 notes still matched. Listening and physical MIDI checks remain open.

## Automatic text TAB corrections and pinpoint editing

Recovered flattened symbol keys, right-aligned chords, alternating repeated bends and runs longer than 32 targets. The editor reports adjustments and offers **Edit** for remaining problems. **Show** and **Ignore** still act on whole groups. The practice score uses one attack per bend chain and keeps the original notation in the editable sheet and PDF.

In isolated Chrome the supplied two-line paste opened all 11 groups as 12 practice measures. The loaded score matched the manually corrected copy across all 225 targets and 333 notes. The saved PDF had all 225 highlights and the restored editable source retained the original fret columns. Synthetic tests cover rejected overlaps, bad frets, missing legends, MIDI and split measure positions. Node 24 passed 1,552 tests with five optional skips. Physical MIDI and listening checks remain open.

## Stable v1.13 preparation · 2026-12-19

The owner approved all pending dev changes for main and requested the next stable release as Latest. The [release notes](releases/v1.13.md) cover printed music, automatic markers, editable text TAB, Media Sync, library transfers, practice feedback and layout. Close older tabs and keep a full backup before opening library schema 7.

The PDF row tool's display rule overrode its hidden state during multi-area selection. In PDF + recording this wrapped the toolbar after the first area and shifted the page by 34 pixels in the 1280 × 900 check. Restricting the rule to visible controls restored both selections. The recording test now checks the hidden tool as well as both detected measures.

Node 24 with Playwright on the module path passed 1,549 tests with five optional external lesson cases skipped. Syntax checks passed for the 82 changed application and launcher scripts. Chrome exercised text TAB editing and restore, library copies, PDF beat markers, recording areas, timing controls, demos and guide links in isolated profiles. The PDF position editor used the self-contained suggestions case. Physical MIDI and listening checks remain open.

## Full Guide and MIDI inputs

December 19, 2026. Help links to the [Full Guide](../README.md), [MIDI inputs](MIDI-INPUTS.md) and [Media Sync](MEDIA-SYNC.md). Quick start covers First notes, practice modes, formats and playing with a recording. The MIDI summary keeps existing section links. Device setup, software trials and the owner’s playing comparisons are together in MIDI inputs.

The Node suite and isolated Chrome checks covered guide links, Help retry, First notes, its PDF, Media Sync and the MIDI tolerance shortcut. Checked Help at 320 and 1366 pixels. No physical MIDI, converter trial or live site verification.

## Guitar and bass text TAB review · 2026-12-19

The native editor owns all conversion for paste, file drop, Open File and Lesson Bridge drafts. New drafts use Whole text. Review problems locates possible music that failed parsing. Users can exclude or restore individual ranges and retain the full sheet. Library saves preserve instrument and exclusions with the editable source.

The converter tests now live here. Local Chrome checks opened four- and five-string bass through the player, including low E (MIDI 28) and low B (23). Review, restore, editing above an excluded block and reopening saved exclusions passed. A synthetic handoff from the supplied Enter Sandman text produced 57 measures, 554 targets and all 15 sections. No live provider or hardware test.

## Recover pasted TAB lines · 2026-12-19

The shared reader recovered the supplied two-line Enter Sandman paste. In temporary Chrome, practice MIDI and the loaded score agreed on 700 notes. The cursor followed all 554 Wait targets with simulated input. A reconstructed site handoff offered 15 sections. The 22-measure solo reopened with 201 targets after saving and reloading. The live site, physical input and audible playback were not verified.

## Editable source with prepared TAB · 2026-12-18

The [lesson receiver](LESSON-BRIDGE.md#text-tab-drafts) now accepts an optional source with a version 2 TAB score. The player keeps the current import preference and explicit library save. In temporary Chrome profiles, a full song and its selected chorus reopened with the same source. Changing the passage saved a separate entry. Written practice with a linked MIDI, timed practice and original MIDI restored the selected mode and file after reload. These checks used saved public examples and simulated delivery in a local browser, without live site or physical MIDI testing.

## Play pasted TAB without MIDI · 2026-12-18

A paste previews automatically. The shared reader recognizes consistent alternate string labels when the header is unclear and preserves fret columns while simplifying techniques. Written and matched scores offer practice MIDI. In disposable Chrome, a 295-line example based on the saved half-step-down sheet opened 49 printed measures. The downloaded MIDI and trainer agreed on 520 notes, and simulated Wait followed all 513 targets. Timing was estimated. The exact user clipboard and physical input were unavailable. The Scores backup arrow stayed beside its label across seven viewport widths.

## Editable TAB in the library · 2026-12-18

**Save to Library** stores the text and settings used to open the passage. The row menu restores them through **Edit text TAB…**. A different section or source gets a separate edition. Original MIDI uses its playable bytes. Written and timed passages can share a single attached MIDI. [Storage and backup changes](ARCHITECTURE.md#saved-tab-sources)

Disposable Chrome checks covered reopening after reload, copying via a simulated clipboard, editing, restoring all three modes in a fresh profile, shared MIDI cleanup, invalid attachments and the existing library migration and backup flows. The PDF menu precedes Save to Library and stayed on screen from 360 to 1,360 pixels. No installed library, physical MIDI device or live site was used.

## Native text TAB · 2026-12-18

Open File and drops accept one text TAB and optional MIDI. Scores also opens the retained draft for paste and passage selection. The sender can offer full text for review. Conversion uses the shared modules in `js/text-tab/`. The in-app help, [guide](../README.md#practice-from-text-tab) and [receiver notes](LESSON-BRIDGE.md#text-tab-drafts) cover this path.

Disposable Chrome checks passed for selection, editing, drops, changing passages, matching and mismatched MIDI, original MIDI and review without autoplay. A saved Aguado text/MIDI pair produced 27 measures and 117 simulated Wait targets at 66 BPM. The saved half-step-down chorus opened with eight measures and 51 targets. Hardware and audible checks remain open.

## Direct PDF row edits · 2026-12-18

In a companion PDF, **Tool** switches between drawing, splitting and joining. Three manually drawn rows became six saved boxes and then five after a join in disposable Chrome. The [scroll and repair check](../tests/run-wait-scroll-browser.cjs) covers direct edits across page boundaries, gaps, note review and the older row preview. Each edit updates the browser copy. Library persistence uses the existing attachment rules. Recording-only mapping is unchanged.

## Direct PDF positions · 2026-12-18

The [lesson receiver](LESSON-BRIDGE.md#direct-pdf-positions) accepts optional measure boxes and precise attack positions for the exact score and PDF. Earlier receivers can still take the files alone. Markings are editable and remain in memory until the user saves or edits them.

A disposable Chrome profile replayed the saved 8notes Beethoven example. All 69 measures and 821 note or chord positions matched the stored practice index after explicit Save to Library. Reload and reopen retained the cursor. Checks covered each of six pages and the last measure. A separate timed Send retained all 70 offsets. Playback stayed stopped. Focused receiver and PDF tests and the lesson import browser checks passed. Installed-profile testing, audible alignment and hardware remain open.

## MIDI tolerance help in Practice · 2026-12-18

The question mark links directly to [Practice and MIDI input tolerance](../README.md#practice-and-midi-input-tolerance). Isolated Chrome tested keyboard and pointer access at 1440, 390 and 320 pixels. The guide opened at the heading, the settings stayed collapsed, the presets dialog stayed closed and preferences were unchanged. No grading or MIDI handling changed.

## Pitch check without a score

The player wanted to check fine pitch before opening a song. The [pitch resolution indicator](MIDI-INPUTS.md#check-live-pitch-without-a-song) works without Play and keeps its classification after release. The device range can reach ±48 semitones. Both score gauges start enabled with a 75% background. The shortcut in MIDI tolerance explains when they appear. Standard keeps slide guitar off on first use. Balanced is the recommended way to enable it. Bend accuracy stays Forgiving. [Implementation and evidence thresholds](ARCHITECTURE.md#live-pitch-diagnostics)

In an isolated Chrome profile, replaying the supplied TriplePlay report before loading a score produced 14 attacks, 11 nonzero pitch changes and **Semitone steps only** at ±12. Remapping the accepted events to a single Poly channel gave the same result. This observation cannot identify the device setting.

`node tests/run-pitch-diagnostics-browser.cjs` covers scoreless routing, status transitions, warnings, control persistence, reset and narrow layouts. The written bend and tolerance browser checks cover both practice modes, independent feedback and presets. Node regressions exercise ±48 in Poly and Hex for both Wait chord settings and Realtime. The local guide checks cover both viewers, links and screenshots. Physical MIDI, DAW routing and readability over a player’s own score remain open.

## Pitch gauge placement and preview

2026-12-19. [Both gauges](PLAYER-REFERENCE.md#when-the-gauges-appear) now show individual MIDI notes even with Ignore bends selected. A new note resets the pitch before any fresh wheel offsets. The gauge follows linked changes after immediate Wait credit and reports **Target note received** for a note-only landing. Range credit remains unverified movement. No changes to input routing, grading or preferences.

`tests/pitch-gauge-live.test.js` compares scores and feedback histories with the display present and absent in Hex and Poly, both Wait chord settings and Realtime. It covers upward and downward steps, a bend and release, the final Wait note, key changes mixed with wheel messages and ambiguous input. In isolated Chrome, `tests/run-written-bends-browser.cjs` measured the dot at E4, F4 and F♯4 on a Forgiving bend and written slides in Standard and Balanced. A wheel message between notes left the dot still with Ignore bends. These checks used simulated MIDI. The physical TriplePlay check remains open.

2026-12-19. The owner wants the written target on screen as soon as the note is due, before the first pick. This supersedes the debug-only preview. The separate Live pitch meter and force switch were removed. The pitch resolution indicator and step warning remain. [Near active measure](PLAYER-REFERENCE.md#when-the-gauges-appear) is the saved first-use position for both readers. A direct MIDI setup guide link appears at the top of the README. [Implementation](ARCHITECTURE.md#pitch-gauge-placement-and-preview)

The owner's offline TriplePlay profile exposed a second gate. Ignore bends was selected on the disabled range control. Reproducing that setting hid the targets in measures 1, 3 and 7. The score now supplies the targets independently of MIDI range and transport movement. Verified in the owner's Chrome profile with the B-string exercise and MIDI offline. The first slide target appeared before Play and clicking measure 7 showed the bend target below TAB. The owner confirmed the gauges work on 2026-12-19. No device settings were changed.

Node checks cover same-line neighbors, clipped targets, repeated visits, placement caching and held versus released feedback. `node tests/run-pitch-gauges-browser.cjs` covers an offline converter, unavailable Web MIDI, Realtime and Listen only, a slide target in Wait, stored controls, PDF zoom and untouched Wait results. The written bend and diagnostic browser checks use simulated input. Physical MIDI verification remains open. The Hex chord fixture now uses MIDI `timeStamp` so the simulated error deadline works even when the test process has been running over a second.

## Slide guitar and live feedback

2026-12-19. [Slide gauge](PLAYER-REFERENCE.md#when-the-gauges-appear) replaces the slide checkbox. Standard defaults to Written slides only. Precise, Balanced and Forgiving share All eligible notes by default. Each group also offers Off. The existing bend checkbox remains independent and on by default. Changing visibility preserves the current attempt and all grading settings.

With the TriplePlay offline, the B-string exercise in Standard showed the rising and falling routes only in measures 3 and 4. Measures 1, 2, 5 and 6 stayed clear. Measures 7 and 8 kept their bend targets. The native GP and simulated MIDI checks cover both slide directions, both Wait chord choices and Realtime in Poly and Hex. Browser checks cover a one-pick chain, changes during practice, saved preferences and the PDF reader. Physical slide tracking still needs a player check.

2026-12-18. Standard keeps existing fretted behavior. The three optional tolerances are 15, 25 and 40 cents on either side of an eligible single pitch. Slide guitar and its visible-by-default gauge save separately from presets and both bend choices. No per-song or multi-string slide grading in this stage. [Implementation](ARCHITECTURE.md#slide-guitar)

In the supplied B-string MIDI report, the rising and falling slides reached their destinations about 946 and 941 ms after the first picks. The intermediate steps lasted about 37 and 32 ms. Each destination arrived in one wheel sample. This motivated a 40 ms hold that can complete on the practice clock, shorter on fast notes. The 200 ms approach applies to picked notes. Linked destinations can take longer.

In isolated Chrome the B-string replay with Balanced slides and Accurate bends earned 14/14 with zero wrong notes in Hex and Poly, Wait and Realtime. The four extra picks after marked connections were removed. Poly used the recorded Hex messages on one channel and Realtime used the score clock. A separate GP fixture reached three notes with one synthetic pick, including a slide-in, an upward slide with feedback hidden and a downward slide with feedback visible. Automated tests check boundaries, crossings, isolation, arrival timing, brief errors, re-keying and preset independence. The original recording contains nearly whole-semitone steps. A physical bottleneck check remains open.

## Bend accuracy and live feedback

2026-12-18. Forgiving remains the first-use behavior. Moderate, Accurate and Written note only are shared across inputs and modes. An old opt-out in either practice profile migrates to Written note only. Changing accuracy clears the attempt. Hiding the gauge does not change results. MIDI presets neither set nor compare the two choices. See [grading and lifecycle](ARCHITECTURE.md#written-bend-accuracy-and-feedback).

In isolated Chrome, the supplied B-string score and recorded MIDI reached 14 of 14 targets with zero wrong notes in Accurate across Wait and Realtime, Hex and Poly. The replay removed the four extra picks after marked connections, remapped the Hex recording to a single channel for Poly, and scheduled the Realtime messages against native playback. Bars 7 and 8 produced one bend completion each, E4 to F♯4 and F♯4 back to E4. Wait showed 200 cents, 100 cents and the target in both directions. This is recorded and simulated input. Physical acceptance remains open.

The automated checks cover both Wait chord settings, movement in both directions, early release and retry, ties and recording clocks, clipping, isolation, fine pitches, preset independence and display-only changes. The GP browser fixture also verifies scoring while the gauge is hidden. No owner recordings are bundled.

## Pitch settling and chord replays

December 18, 2026. The player reported low E fret 5 briefly registering as fret 4 during comping. In the November 30 Hex Wait recording, MIDI changed G♯2 to A2 on the held note after 62 ms. The earlier trainer could already remove this error when it was the final chord tone. The new control delays the error display and covers earlier chord tones as well. [Player instructions](PLAYER-REFERENCE.md#midi-tracking)

Replayed the [49 archived Wait reports](#midi-investigation-and-replay-results) at their recorded timestamps and a 5 ms clock, varying the settling window within each of the three presets. The original reports contain 51,739 messages and 4,282 accepted attacks. The table shows penalties and cursor advances with Chords. Applying both Wait X options to Poly here differs from the October comparison below.

| Window | November Hex, 29 takes | October Hex, 13 takes | October Poly, 7 takes |
| --- | --- | --- | --- |
| Off | 42 / 188 | 485 / 440 | 196 / 115 |
| 40 ms | 21 / 209 | 296 / 531 | 196 / 115 |
| 65 ms | 18 / 213 | 296 / 531 | 196 / 115 |
| 80 ms | 18 / 213 | 295 / 531 | 196 / 115 |
| 100 ms | 18 / 213 | 295 / 531 | 196 / 115 |

Chords uses 80 ms. Against the previous trainer with the same other Hex settings, one take advanced a chord 1.372 seconds sooner after a 68 ms B2 to C3 correction. The other Hex takes kept their advance times and penalties. At 100 ms a separate 95 ms correction moved a single note earlier, then the recorded re-pick counted against the next target. No further net improvement. General and Soloing use 65 ms to preserve the 62 ms correction. At 40 ms each lost one November advance compared with 65 ms. Recordings followed the old cursor, so later penalties alone cannot establish intent.

In 18 simulated Realtime chord transitions, 65 and 80 ms each yielded 70/72 chord tones, 17 complete chords and seven penalties, both on time and 40 ms early. The saved Poly reports contained no full one-fret wheel correction. Isolated Chrome with a simulated MIDI input verified Am7 in both modes and both input formats using the 62 ms correction, with the Poly bass isolated before the other strings. All four checks credited 4/4 with no interim wrong mark or final penalty. [Automated tests](../tests/pitch-settling.test.js) include overlap, boundaries, retries and releases. Physical acceptance remains open.

## Connected guitar notes

2026-12-19. A Poly hammer-on or pull-off can now overlap its source by up to 15 ms at the exact destination. A direct new key could already earn credit, but an overlapping pair could interrupt the next wheel movement. A converter reporting a wheel landing again as an overlapping note could also spend the following written attack. Wait and Realtime now recognize that same landing once on written slides, hammer-ons and pull-offs.

Chrome with synthetic MIDI passed 5h7p5 in Wait and Realtime with 15 ms overlaps, Ignore bends, a wheel return at ±12 and a deliberate wrong fret. [Session tests](../tests/legato.test.js) cover both Wait choices, Realtime, all three presets, ringing strings, chords, the 15 ms and 60 ms limits and a repeated destination.

Against `21a9f6f`, all 49 saved Wait takes (42 Hex and seven Poly loopback) kept the same results and advance times across General, Chords and Soloing. The deliberate wrong fret still registered. All four full muted controls still waited under Chords. The B-string Hex report with four extra picks removed scored 14/14 with zero wrong. So did the single-channel simulation with 15 ms overlaps, both as separate notes with Ignore bends and as notes following wheel arrivals. Realtime used score timing. With Accurate at ±12 and only separate notes, both bends still required pitch movement. Physical Fishman Poly timing remains unmeasured.

2026-12-19. Poly now accepts the new MIDI note up to 15 ms before the old note ends on a written slide or bend. This supplements the existing 60 ms gap in the opposite order. It applies in Wait and Realtime, including Ignore bends, with no preset or new preference. The 15 ms value is a design choice. The earlier B-string report was Hex with wheel messages and did not measure Poly overlaps.

Chrome with synthetic MIDI verified the score and dot across 8 ms and 15 ms overlaps, release-first input and Hex replacements. Session tests check the 15 ms boundary, a late release, a missing release, extra pitches, both slide directions, bend releases, strict accuracy, speed and latency at a Realtime boundary, pause and raw report timestamps. The last Wait bend also has a display-only test after completion. A physical Poly capture remains open.

2026-12-19. With Ignore bends and incidental filters off, a simulated B-string 5 → 6 → 7 produced two correct and one wrong on a written slide in Hex and Poly, Wait and Realtime. A written bend already produced one correct and zero wrong. The slide now scores two correct and zero wrong. Connected passing frets are neutral even in Standard with the gauge hidden. The separate slide guitar approach and hold rules, written bend ranges and accuracy choices are unchanged.

The native score tests cover both directions, longer slides, mixed notes and wheel data, late Realtime input, wrong directions, missing starts, breaks and ambiguous channels. Bend tests cover a stepped rise and release at all four accuracy settings with Ignore bends. The Chrome exercise checked the moving dot and the score in Standard and Balanced for slides and Forgiving for bends. These were synthetic messages. A physical Fishman check remains open.

December 18, 2026. The owner reported needing a second pick in both Hex and Poly. The Hex Wait capture shows two-step slides and single-step hammer-on and pull-off changes. At ±12, all four destinations arrived within 0.002 semitone of the target. The old trainer accepted the channel and waited for a fresh attack in each case.

The original capture reproduced all 92 channel decisions and cursor transitions before the change. Removing the four extra picks and their associated messages in memory left the earlier Wait grading at 8/14. Chrome with the revised trainer credited 14/14 with zero errors, using four connected destinations and keeping two independent written bend credits. The Poly replay used the same accepted bytes remapped to one channel. The Realtime replays used the score clock. These are simulated browser inputs. Physical acceptance of the fix and a separate Poly recording remain open.

[Regression tests](../tests/legato.test.js) cover both Wait choices, Realtime, Hex and Poly, overlap, pitch ranges, short changes, returns to center, timing and expression guards. No private recording or score is bundled.

## PDF help in Scores · 2026-12-18

The question mark beside PDF opens [Built-in PDF tools](../README.md#built-in-pdf-tools) in a new tab before a score is loaded. The dropdown still opens the PDF commands. Chrome checked the four- and five-action library layouts, keyboard access and a touch tap at 320 pixels using the project subdirectory. The guide scrolled to the heading and the dropdown worked on return. Node reported 1,211 passes and five optional fixture skips. The published site awaits its next approved update.

## Built-in PDF tools and Media Sync in the Player Guide · 2026-12-18

The [PDF section](../README.md#built-in-pdf-tools) pairs a downloadable page with First notes. It covers marking measures, reading beat feedback, correcting note positions and playing along with just a PDF and recording. Optional desktop analysis comes last. [Media Sync](../README.md#media-sync) has its own contents entry and links to the illustrated lesson. Load / options now opens the same walkthrough as the editor via the question mark beside its heading.

Isolated Chrome downloaded the example, opened the demo, attached the sheet and accepted four detected measures. The screenshot uses simulated MIDI in Wait for Me. Chrome also opened the walkthrough before and after loading audio, retained the working timing, and verified the source picker at 320, 390 and 1366 pixels. The toolbar and editor checks passed. Node reported 1,211 passes and five optional fixture skips. The live site and physical MIDI remain separate checks.

## Quick start and help inside Media Sync · 2026-12-18

Help and the welcome shortcut now read Quick start from the [player guide](../README.md). The toolbar tips remain under Practice and display. The question mark beside Media Sync opens the [walkthrough](MEDIA-SYNC.md) in another tab from both editors. Updated all four editor screenshots.

Isolated Chrome compared the steps with the formatted guide, retried a failed read and kept keyboard focus on the welcome shortcut’s heading. Opening the walkthrough preserved the sample lesson’s four matched measures and allowed saving afterward. The layout check now waits for a ready score before attaching audio. It passed at seven desktop sizes from 1280 × 600 to 1920 × 970. Node reported 1,211 passes and five optional fixture skips. Check the links on the live site after the next approved update.

## Illustrated player and Media Sync guides · 2026-12-18

The [player guide](../README.md) starts with First notes and covers MIDI setup, feedback, tolerance, practice and library basics. The [input comparison](MIDI-INPUTS.md) keeps the owner’s playing notes. TriplePlay multichannel mode starts with high E on channel 1. The trainer’s base field refers to low E, so the illustrated channel order uses reverse with base 6. The [Media Sync walkthrough](MEDIA-SYNC.md) uses an original score and synthetic recording with two passes and an interruption. The longer player and timing references remain linked. Future user-facing changes include a guide review in AGENTS.md.

The hosted and local readers share Markdown with GitHub. Verified relative Markdown targets, Help anchors and launcher assets. Chrome checked guide navigation and screenshot display at desktop and phone widths, including local simulation of the project subdirectory. Two runs downloaded both example files, matched four played measures with a gap from 4.76 to 11.96 seconds and saved the score, recording and timing in an isolated library. The browser check waits for timing to be applied before inspecting the result. Menu access passed. Node reported 1,211 passes and five optional fixture skips. Physical MIDI testing and checking the published site after approval remain open.

## Media Sync on startup

On 2026-12-18, Chrome reproduced an empty launch in preview mode after closing a tab with Media Sync open. Guitar Trainer now ignores the old `showEditor` setting and leaves it out of layout saves.

Isolated Chrome checked a new tab, reload, saved editor height, video and fretboard preferences, and a layout saved by earlier versions. The [practice check](../tests/run-sync-practice-browser.cjs) covered Realtime and Wait with simulated MIDI. The [lesson import check](../tests/run-lesson-import-browser.cjs) kept ready lessons in practice and opened the editor for missing or rejected timing. The layout checks passed at 1280 and 390 pixels. The installed lesson sender and physical MIDI were outside these checks.

## Media Sync match review and timing controls · 2026-12-18

Mark start and Mark end copy the playhead into the search limits. Review matches now distinguishes score passes from candidate recording times. Preview match plays one measure. Follow this performance reports how many later choices changed. Refining a passage and timing a missing measure remain available above the list. Open timed measures editor explains the replacement of working timing when prompted to save. Timed measures keeps Play/Pause and resumes in place. The analysis modes remain Lesson and Continuous.

The point row puts Time to apply next to Add or Update. The ±50 ms controls stay beside Move/Stretch because they apply that setting immediately to existing timing. The label shows the selected point time or the group action. The recording format, scoring and matching algorithms are unchanged.

Local Chrome passed the point and group edits, canceling replacement, draft review, Play/Pause, saved timing, audio search and 100 media layout checks. Seven desktop sizes included 1280 × 600 at normal zoom. In the first 53.806 seconds of the local All of Me example, Continuous matched 30 of 32 measures, filled two interior gaps and kept the two outside measures unscored. Match rows also fit at 390 px. Musical accuracy still needs a listening check. Node passed 1,210 tests with five optional fixture skips. The separate private saved-draft browser check had syntax coverage only. Owner laptop and Fishman acceptance remain open.

## Review matches and Move/Stretch · 2026-12-18

The Media Sync toolbar now says Review matches. Move/Stretch immediately precedes the two nudge buttons and stays there when expanded in Chrome. The settings open underneath. On short laptop screens the waveform becomes slightly shorter while the menu is open. Match selection, draft timing, playback and profile handling are unchanged.

Chrome verified the order and waveform with Move/Stretch open and closed at seven viewport sizes including 1280 × 600. The group editing and saved timing checks passed. A separate tutorial run confirmed the per-measure choices, the prompt before replacing unsaved points, and the identical pause-in-place behavior of Stop and Pause. The working folder's Node suite passed 1,210 tests with five optional skips. The owner's saved laptop layout remains to be checked.

## Original MIDI through the private lesson receiver · 2026-12-17

Added [MIDI support](LESSON-BRIDGE.md#standard-midi-files) for ordinary version 2 and local recording choice version 3. Both filename extensions use the existing MIDI converter. The original file remains the active score source. The 99 receiver tests passed. The full Node run had 1,210 passes, five skipped saved-lesson cases and no failures.

Disposable Chrome with the local trainer and Lesson Bridge loaded a local MIDI file and both community and official playback MIDI from simulated MuseScore pages. The trainer reported ready, retained the original bytes, showed six playable measures for the site fixture and attached the selected PDF. Playback stayed stopped. Live provider access and audible playback were outside this check.

## Sync Range label before editing times · 2026-12-17

Part of recording now shows the start and end times immediately. Previously the button said Full recording until the search covered a shorter interval. The hint explains that one time has to change to narrow the scan. The recording and saved timing are unchanged.

Chrome reproduced the old label before the fix. The editor checks passed on an isolated rerun after a recording load timed out during parallel checks. The tutorial example showed both timestamps at 1280 × 600, retained them after Back to points and restored the full label on request. The Node suite passed 1,208 tests with five optional fixture skips.

## Sync Range · 2026-12-17

The editor now labels the recording time control Sync Range. Timestamps identify the take even when a tutorial repeats the same bars. Review takes → Analyze for review → Refine a continuous passage still handles specific score measures and repeat passes. No changes to matching or saved timing.

The longer label and two millisecond timestamps could push zoom onto a fourth row during Continuous review. Compact spacing keeps the controls together on laptops. Chrome covered the full, selected and invalid states, plus switching back to points. The Node suite passed 1,208 tests with five optional fixture skips. The owner's saved panel sizes remain a local check.

## Choosing the recording time for Auto-sync · 2026-12-17

Search replaces Range. Full recording is the default. Part of recording shows editable start and end clocks, the current recording position and a blue strip showing the selected time. Set start here and Set end here copy the current position and confirm the result. Invalid times explain the problem and block analysis. The controls temporarily replace the point row so the waveform stays visible. Back to points keeps the selection. Fit selection only changes zoom.

The initial scan matches the practice track against the chosen part of the recording. The measure and repeat selectors are in Review takes → Refine a continuous passage after analysis. Opening the time boxes preserves manual take choices. Changing the limits clears earlier suggestions and leaves applied timing in place.

Chrome verified typed and copied times, invalid entries, changing recordings, cancellation, manual take choices and passage refinement. The waveform fit at 1280 × 600 with Search open and after applying timing. A 0:00–1:01 search on a tutorial matched 30 of 32 played measures, filled two gaps and left both outside measures unscored. The editor, group adjustment and audio browser checks and 100 Media Sync UI checks passed. The Node suite passed 1,208 tests with five optional fixture skips. Readability with the owner's saved layout and physical MIDI remain owner checks.

## Auto-sync toolbar order · 2026-12-17

Range, Mode, Auto-sync and Review takes now appear in that order. Auto-sync uses the highlighted button. Analyze for review lets the player choose candidates before applying them. Both actions use the same two modes. The matching algorithms and playback behavior are unchanged.

Chrome verified keyboard order, stationary controls when opening either panel and the full waveform at 1280 × 600 after a ranged Continuous scan. A 320 px viewport kept the review panel within the page width. The editor, real audio analysis and group adjustment browser checks passed. The full Node suite passed 1,207 tests with five optional fixture skips. The owner's usual laptop setup remains to be checked.

## Finding Reset timing and Move/Stretch · 2026-12-17

Reset timing now appears next to Load / options, including during timed-measure review. The original entry inside Load / options remains available. Both use the same confirmation. The point row labels its menu Move/Stretch and shows the active group action when one is selected.

Verified the three rows and waveform at 1280 × 600 in isolated Chrome with the recording from the review. Cancel kept the Continuous alignment. Reset left Start and End at the recording limits, with the score and recording loaded. The editor, profile review and group adjustment browser checks passed, including saved profile preservation. The full Node suite passed 1,207 tests with five optional fixture skips. Owner device checks are pending.

## Media Sync on laptops and Continuous timing · 2026-12-17

The editor now shows session actions, analysis with horizontal zoom, then tools for the active edit just above the timeline. Gap review takes the place of point tools. The options panel has a return button and holds Reset timing. The timed-measure editor offers a collapsible Mark unscored break tool below the chart. Marking both edges is one undoable change. The original draft and supplied labels remain intact.

Continuous applies interpolation after matching and also when selected on existing Auto-sync matches with no point version yet. It keeps only the span between the first and last matched measures. A possible jump between performances asks for a narrower range, permission to fill or separate timing. Lesson / takes keeps the former manual conversion that can estimate missing score ends. See [the workflow](MEDIA-SYNC.md#continuous-performances-and-lesson-breaks) and [playback details](ARCHITECTURE.md#optional-audio-based-sync-suggestions).

In an isolated Chrome profile the 16:20 recording from the review had a jump from 0:43.6 to 14:25.5 on a full Continuous scan. The editor flagged it. Searching the first 61 seconds matched 30 of 32 score visits. The result ran from 0.800 to 51.827 seconds with both interior seams filled. Switching the earlier Lesson / takes result for that same range to Continuous filled all eight of its gaps immediately. No personal recordings or generated screenshots are in the changes.

Chrome showed the whole timeline at 1366 × 650 at normal zoom, with a 305 px editor content area and the timeline starting 148 px down. The layout test also checks 1280 × 720, 1440 × 800, 1536 × 864 and 1920 × 970. At 1280 × 600 both editors fit their charts. A smaller saved height or phone can still require scrolling. The draft import notice can briefly cover a corner of the chart.

Automated checks passed with 1,207 Node tests and five optional external-fixture skips, plus the 100 checks in `tests/media-layout.html`. That page caught a one-pixel pointer offset at the timeline border. Its toolbar check now covers both Media Sync entry points. `tests/run-media-editor-browser.cjs` controls the worker response to reproduce missing visits, a jump and a tiny seam. The recording picker timed out intermittently during repeated page loads in early test runs. With a listener to check file selection the full scenario passed three successive runs. Separate Chrome scripts exercised real audio analysis, reviewed timing and pulse, lesson imports, drafts, group edits, recording seeks, loops, repeated measures and practice with simulated MIDI. Physical Fishman input and the owner's usual laptop settings remain to be checked.

## Library controls · 2026-12-17

Manage folders now opens the full toolbar on the first click even with only built-in views. New Folder and Cancel remain available. Verified the empty drawer and the populated toolbar with Select All and Deselect All in Chrome, including a 320px viewport. Owner confirmation on the usual device remains pending.

Compared both drawers in isolated Chrome sessions. Guitar now follows Piano for folder order, Manage folders and Manage scores, Cancel, empty-folder guidance and Active while selecting. Switching modes or closing the panel clears selections. Completed moves and deletions bring back individual menus. Moving a single score to Unfiled opens that view. Keep the download label specific to what each trainer stores.

Browser checks cover the drawer, exports, imports and independent copies. Personal library acceptance remains open.

## Direct Trainer Files · 2026-12-17

Phase 6 adds a single-song open action to the import preview reached from Open File and empty-pane drops. Opening follows the library commit so the saved song remains available even if rendering fails.

In isolated Chrome, `tests/run-trainer-file-browser.cjs` checks invalid JSON content, cancellation, multiple files, collections, narrow-screen controls, opening a dropped song, Skip, opening the numbered copy and importing without switching. It also checks opening a standalone PDF and recording pair with a reconnect prompt. Personal libraries and hardware remain untested.

## Library restore review · 2026-12-17

Reproduced duplicate timing profiles when merging a renamed copy and a missing preferred profile link after restoring a deleted profile. Both cases passed after preserving the profile’s saved score name during normal import and restoring a missing link from the mapped profile ID. Existing duplicates remain for manual review. Chrome coverage in tests/run-library-copies-browser.cjs also checks that an existing local choice wins and different recordings stay unlinked. Personal libraries and physical hardware remain untested.

## Manage all profiles · 2026-12-17

Phase 5 uses library folders and edition identities to group profiles. Selection survives filtering and shows the hidden count. Confirming deletion checks for changes since review and clears only the selected timing links. Separate profile import accepts several files together.

Isolated Chrome coverage in `tests/run-profile-manager-browser.cjs` includes renamed songs, independent copies, missing scores, current and linked labels, selection across filters, selected JSON, cancellation, stale deletion rollback, recording retention, mixed invalid and valid imports, duplicate handling, rename and individual deletion. Checked desktop and narrow layouts. Personal recordings and physical hardware remain untested.

## Library import conflicts · 2026-12-17

Phase 4 adds batch decisions and per-song overrides for matching music. Merge stays the default. Copies are numbered automatically. Replacement requires confirmation and keeps the existing folder. Skip excludes the song and its associated data. History remains an independent library option.

Isolated Chrome checks in `tests/library-import-browser.cjs` cover mixed decisions, cancellation, confirmed replacement, numbered copies, unrelated music with the same title and narrow screens. `tests/run-library-copies-browser.cjs` checks PDF markings, loops and recording links and sync profiles on copied and replaced songs. Personal backups and hardware remain untested.

## Independent copies · 2026-12-17

Choose **⋯ → Make a copy** beside a saved song. The new entry appears in the same folder with a name such as *Study (Copy 1)*. Open it before editing. It starts with the saved PDF, markings and loop. You can rename, move, edit or delete either entry independently. Guitar also copies the recording link and saved sync profiles, including separate timing for PDF and recording pairs. Audio and video files stay on the device. Reconnect local recordings when transferring a copy. Backups containing independent copies require a trainer with copy support. Earlier backups still import. Use **Download Trainer File** to transfer one edition.

Disposable Chrome checks in tests/run-library-copies-browser.cjs cover actual score opening, separate loops, profile selection, local file retention, PDF marking changes, standalone pairing replacement, repeat import and deletion. Personal library and hardware checks remain open.

## Library import preview · 2026-12-17

Phase 2 adds a combined review before Import. The preview retains the current merge rules. Independent copies and replacement remain separate work. Chrome checks in `tests/library-import-browser.cjs` cover invalid files, adding and removing sources, cancellation, overlaps, filtered songs, folder mapping, mobile layout and keeping the local folder on repeat import. The backup checks cover partial sync profiles, loop exclusion, history defaults and restricted storage. Personal libraries and hardware remain untested.

## Selected library exports · 2026-12-17

Choose **Download Trainer File** in a saved song’s ⋯ menu for one JSON file. For a collection, use **Manage scores** or **Manage folders** and choose **Export**. Each download keeps the selected music, folder names, saved PDFs and markings, loops and linked recording details and saved sync profiles, without the recordings themselves. Only **Backup Library** includes personal practice history. Restore with **Import Library (Merge)** in Guitar Trainer.

Disposable Chrome checks exercised all three downloads and restored each into a fresh library. The backup test checks unfiled music, loops, related profiles, empty folders and omission of history. Owner verification with personal files remains open.


## PDF line edges and gaps

In **Mark measures**, drag either end of a printed line or tap a shared divider to open a gap. The arrows move independently until the edges touch again. This works with a companion score and in **PDF + recording**.

In isolated Chrome, the [score test](../tests/run-wait-scroll-browser.cjs) checked a canceled draft, repeated key presses, a drag with **Whole row** selected, neighboring boxes and saved note positions. The [recording test](../tests/run-pdf-recording-browser.cjs) checked unchanged taps and both edges and a gap after library reopen. With First notes at 390 px, canceling a simulated touch drag restored the box. After trimming the time signature, the Wait for Me marker lined up with the first E at 1366 px. Physical touchscreen use remains unverified.

## PDF box height

The owner confirmed the **Whole row** control during local testing.

The [editor regression](../tests/run-wait-scroll-browser.cjs) exercises a single bottom drag, a whole-row drag, keyboard adjustments, cancellation and unchanged barlines. In isolated Chrome sessions at 1360 and 390 pixels wide, a page 5 test shortened measures 65–68 of Tall & Tan to the notation staff. One bottom drag restored coverage of the TAB staff. All other 76 boxes stayed unchanged. Physical touchscreen use remains unverified.

## Saved row repairs and TAB barlines

Both scanners originally found 62 boxes in the six-page Tall & Tan score. Interrupted TAB lines and a dense line of chords prevented staff pairing. Page 5 yielded one, four, one and one boxes. Checking the staff margins and corroborating outer barlines recovered four measures in every row. Both trainers produced the same 80 boxes across six pages, and the corresponding printed number was found in each region. The source PDF stays local.

In isolated desktop and phone-width Chrome sessions, the row editor repaired the original 62-box scan to 80 using splits on the rows beginning at printed measures 41, 49, 57, 65, 69 and 73. The owner's saved map was not accessed. The [split-view regression](../tests/run-wait-scroll-browser.cjs) checks cancellation, splits, joins, a score-limit error and both directions of renumbering across a page break. A pre-existing gap protects a later box. The [raster regression](../tests/pdf-measure-detection.test.js) includes interrupted TAB strings, a misleading ledger line and a missing closing stroke.

## Side-by-side measure navigation

Isolated Chrome checked page changes in both directions using a 32-measure score, a first-page measure box and saved note positions on page two. The check repeats clicks after manually scrolling away, with playback Auto-scroll on and off. It also checks automatic Wait scrolling separately with simulated MIDI. See [the browser regression](../tests/run-wait-scroll-browser.cjs).

## Companion pages in lesson imports

The [receiver contract](LESSON-BRIDGE.md#companion-pdf) adds optional PDF bytes. The hidden preference defaults on and honors saved manual review. The lesson browser regression checks an invalid PDF, review, score plus PDF, recording and timing, and detachment with the same timing points. The explanation review check covers saved settings and local recordings. The companion suite covers saved markings and recording restoration.

Isolated Chrome also checked sender-to-receiver delivery using simulated extension permissions, byte-identical library save, cancellation, saved detach, a PDF-only update and PNG detachment at 1200 and 390 pixels. The Node suite passed 1,190 checks with five optional skips. Live provider, audible and physical MIDI acceptance remain separate.

## Reopen the local app from its launcher

Both platform launchers can reopen the same localhost address with Enter while the server is running. The console still accepts C then Enter to copy that address, and Ctrl+C stops the server. See [local setup](../README.md#download-for-local-and-offline-practice).

Run `node --test tests/guide-launchers.test.js` to check that the console requests the original URL after Enter, a Mac minimization request occurs only on initial success, the clipboard command still works, and busy ports fail cleanly. The opener and Mac automation are simulated.

The Windows batch file started a real minimized console on a temporary port. Sending Enter requested the same localhost address twice. The default-browser opener was intercepted, and isolated Chrome loaded the trainer at that address. The full Node suite passed 1,189 tests with six skipped. The Mac launcher passed Bash syntax checks. Native Finder and Terminal behavior remain pending.

## Player ZIP contents

The [archive rules](PUBLISHING.md#release-maintenance) keep regression files, experiments and findings in the repository and omit them from source downloads. The candidate ZIP retained both launchers, three demos, the formatted guide and unchanged license and source records. The Mac launcher is executable in Git and passed Bash syntax checks. All six launcher and guide tests passed. Chrome opened all three demos and the guide from the extracted local ZIP. Native macOS launching and verification of the first published ZIP remain open.

## Playback order review

A file-by-file check of the remaining 40 differences found 11 scores with correctable playback order. Guitar changed nine, Piano changed three, including one common Coda correction. Each change has a written or reference route independent of comparing the apps. The 29 other differences include 14 unclosed repeats, 10 GP direction or ending conflicts and five unclear XML cases. Keep the two native interpretations when resolving them would require guessing which passes or commands the player intended.

- The [MuseScore reference](https://github.com/musescore/MuseScore/blob/2ee8a343fe02dd85b088aad4838013e32920f278/src/importexport/musicxml/tests/data/testDSalCodaMisplaced_ref.mscx) assigns the Segno to bar 2 and To Coda to 3. Both encodings now return from 10 to 2, then go from 3 to 11.
- OSMD test_repeat_jumps_at_measure_start uses the preceding barline for a jump before beat one, including a sound in the second part. The route is 1, 2, 1, 3, 1, 4. The score authors specify 26 visits for test_repeat_endings_of_several_passes, 32 for test_repeat_jumps_at_repeat_signs and 26 for test_repeat_movements. Each movement restarts its own numbering. In the last section of the repeat-sign study the local D.S. lacks a Segno. The author's intended fallback repeats the local passage once.
- The two Braille studies print complete return instructions. The split-words study prints Da Capo across style runs. The three-verse study has three complete numbered lyrics on every note before a single unqualified backward repeat. This last rule is an interpretation when no explicit count is supplied. The reader leaves partial lyrics, tagged translations and explicit counts alone.

The [browser regression](../tests/run-musicxml-repeats-browser.cjs) checks generated MIDI pitches, the native tick cache, scoring, sync regeneration, preview and restored notation. All 40 scores opened again. Guitar credited 1,246 attacks per mode with zero wrong. Reopening all 1,010 MusicXML and MXL inputs changed only the nine expected routes. All 29,204 required attacks per mode passed. The Node suite passed 1,188 with five optional fixture skips. Physical MIDI, listening and personal recording alignment still need separate checks.

## MusicXML playback recheck

The second December 16 scan opened 1,545 of 1,548 files with stock alphaTab 1.9.0. Only the three unsupported GP headers failed. Of these scores, 156 had no selected-track targets and 1,389 graded all 44,385 required attacks per mode. There were no grading mismatches. The optional pass accepted 375 graces and 32 hidden pitches in Wait, 384 graces and 74 hidden pitches in Realtime. The [initial run](#headless-score-collections) below records the baseline.

All five previously rejected unmarked UTF-16LE files opened. The empty buzz roll in testBuzzRoll.xml produced repeated zero-length events at tick 1920 in the stock generator. The fallback now plays one sustained attack per unmeasured buzz. A separate Chrome test counts note-on ticks for both buzz rolls and a measured tremolo. The three unassigned percussion notes and four over-range pitches are excluded from grading. Both modes credited the other 58 and 16 attacks in those files.

The [playback adapter](ALPHATAB-UPGRADES.md#musicxml-playback-adapter) changed 13 routes.

- LilyPond 45i now visits 1, 2, 3, 3, 4, 1, 5, 5, 6, 7. All ten attacks earn credit in each mode. 45d now has all 28 visits across eight endings. 45e repeats bars 8 and 9. The earlier unnumbered endings in 45e still differ from Piano Trainer.
- MuseScore testVolta1 and testVolta2 now make 13 and 9 visits. testDCalFine stops at measure 2 on the return. testDSalCoda jumps from measure 3 to 11 on the return.
- Six OSMD examples use the explicit Fine or Coda signs. They include the German and French instructions, the Coda after a repeat, the overlapping chord symbols in 1689 and two other Fine examples.

Forty cross-app route differences remain, down from 52. These include incomplete excerpts, text-only or conflicting directions, empty endings and GP conversion differences. Disagreement alone cannot establish the correct route. The adapter deliberately leaves ambiguous forms to the native reader.

`node tests/run-musicxml-repeats-browser.cjs` exercises first open, replacement, regenerated MIDI, sync updates, preview, model restoration, both grading modes and malformed sign controls. The Node suite passed 1,188 tests with five optional saved-file checks skipped. Hardware MIDI, listening and existing personal recording alignments remain unverified.

## Headless score collections

December 16, 2026. Run `node tests/score-collection-browser.cjs "path/to/scores" "new-report.jsonl"` from the repository with Node 22+, Playwright and Chrome. Keep third-party inputs and reports outside the public app. The [collection test](../tests/score-collection-browser.cjs) starts a temporary loopback server, opens each file through the real picker and waits for a rendered score, bounds and player timeline. It keeps the default practice track and leaves optional notation and TAB pairs separate. It runs synthetic Poly attacks through Wait and Realtime sessions at each performed group. It repeats eligible scores with additional hidden and grace attacks. Chord pitches stay down together to avoid simulating a bend continuation on the next string.

Use `GTS_PREFIX` to select a filename prefix, `GTS_JOBS` for concurrency (default 3) or `GTS_TIMEOUT_MS` for each input (default 20000). Omit the report argument for standard output. A successful exit indicates the scan finished. Check both the baseline `status` and the separate `optional` result. Conflicts with required notes and attacks beyond the active session are listed separately. The report records the first 100 visited measure numbers and the complete visit count. Matching the reader's own targets cannot establish musical accuracy. These tests do not measure live timing, listen to output or use real MIDI devices.

| External source | Files | Opened | Required attacks credited per mode |
|---|---:|---:|---:|
| [LilyPond 2.26](https://lilypond.org/doc/v2.26/input/regression/musicxml/collated-files.html) | 161 | 161 | 1,953 |
| [alphaTab 1.9.0 GP3–8](https://github.com/CoderLine/alphaTab/tree/v1.9.0/packages/alphatab/test-data) | 220 | 220 | 12,160 |
| [MuseScore GP and bends](https://github.com/musescore/MuseScore/tree/2ee8a343fe02dd85b088aad4838013e32920f278/src/importexport/guitarpro/tests) | 318 | 315 | 2,959 |
| [MuseScore XML inputs](https://github.com/musescore/MuseScore/tree/2ee8a343fe02dd85b088aad4838013e32920f278/src/importexport/musicxml/tests/data) | 310 | 305 | 3,886 |
| [OSMD 3.0.0](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/tree/7194ae69ccaf2f333f6c1ea1940ac2ab21aefc06/test/data) | 503 | 503 | 20,691 |
| [MusicXML.com XML and MXL pairs](https://www.musicxml.com/music-in-musicxml/example-set/) | 36 | 36 | 2,286 |

Of 1,548 files, 1,540 opened, 155 had no practice targets on the selected track and two had invalid pitches. The 20 LilyPond files without targets contained only rests. The 1,383 graded scores credited 43,935 required pitches in each mode. Across 90 scores with eligible optional input, Wait accepted another 375 grace and 32 hidden pitches and Realtime accepted 384 grace and 74 hidden pitches without changing the grades. Ten other files had only overlapping or out-of-session optional candidates.

Three MuseScore GP probes contain intentionally unsupported headers. Five MuseScore XML inputs (testBuzzRoll, testInferCodaII, testInferSegnoII, testInferredCrescLines and testInferredTempoText) use UTF-16LE without a byte order mark. The stock importer accepted all five after adding the mark to in-memory copies. The original files remain unchanged. Two GP files rendered but exposed MIDI values outside 0–127, −1 in all-percussion.gp and 148 in high-pitch.gp3. Whether these can stall a real Wait session remains open.

LilyPond 45i exposes a repeat issue independent of grading. Both the stock reader and Trainer visit 1, 2, 3, 5, 6, 7. The written nested repeats and endings call for 1, 2, 3, 3, 4, 1, 5, 5, 6, 7, also observed in Piano Trainer. The simple repeat with two endings (45b) correctly visits 1, 2, 1, 3, 4. Keep this separate from the optional note fix.

## Graces with zero duration

December 16, 2026. In MuseScore's `testCueGraceNotes.xml`, the reader assigns the F sharp in measure 11 a start and end at tick 38,400. Realtime counted the exact onset as late. Seeking into that passage also dropped the grace in measure 12 because both were stored with the final required target several measures earlier. Realtime now checks each optional pitch at its own onset, using the existing short late allowance when there is no positive duration. Wait had already completed.

Isolated Chrome with simulated MIDI after a seek ignored F sharp at tick 38,403 and F natural at 42,130. G natural at 38,403 still counted as an error. Poly and Hex session tests confirmed the exact onset and the late cutoff at normal and reduced speed, the earlier positive-duration end and a seek past the onset. LilyPond 24a through 24h still passed. Syntax checks and 1,185 Node tests passed with six optional skips. Physical MIDI and listening remain untested.

## Playing hidden notes and graces

December 16, 2026. A one-measure MusicXML exercise with printed C4 and G4 scored 100% when the player left out hidden D4. Playing D4 on its own beat reduced the result to 67% in both Realtime and Wait. A hidden chord member and a note with a null notehead behaved the same way. Playing a written grace without a principal on its own staff could also add an error. The [practice rules](ARCHITECTURE.md#printed-practice-targets) now keep those pitches optional at their own positions.

Isolated Chrome with simulated MIDI scored 100% when the player skipped the extra notes or played the hidden chord tone, isolated hidden pitch, null notehead and grace. Both a visible and a hidden grace were checked. Adding unrelated F sharp still scored 67%. On [LilyPond 24e](https://lilypond.org/doc/v2.26/input/regression/musicxml/collated-files.html), both modes scored 100% with or without the three cross-staff grace pitches and 67% for the unrelated pitch. The ornament and cross-voice tie browser checks passed.

The stock reader and synthetic Wait and Realtime sessions on LilyPond 24a through 24h gave 28 of 28 required pitches in each mode and input layout, with zero wrong notes. Wait ends at the last required target. Six trailing grace inputs fell outside its active session. The [focused tests](../tests/hidden-notes.test.js) also cover the required pitch taking priority, other tracks, seeks, loops and projected media timing. Syntax checks passed. The full Node suite passed 1,184 tests with six optional skips. Physical guitar input and listening remain untested.

## Development and production branches — 2026-12-16

Created `dev` at stable v1.12 (`69a6924`) and switched the normal project folder to track `origin/dev`. The owner limited routine pushes to `dev`. [AGENTS.md](../AGENTS.md) requires explicit approval for each merge into `main`. GitHub returned active pull request, deletion and force-push protections for `main`, with no bypass actors and no rules on `dev`. The [publishing guide](PUBLISHING.md) describes how the sole maintainer can approve a live update without a second reviewer.

GitHub's public default and the Pages source remain `main`. The branch setup changes no application files, release tags, local server settings or browser data.

## Stable release v1.12 — 2026-12-16

The owner selected a stable release after the stock migration in `93f2ee3`. The [release notes](releases/v1.12.md) cover the changes since v1.11, backup compatibility and remaining listening and device checks. The release update affects version metadata, project guidance and the shared player guide. The runtime and verified stock assets are unchanged from the migration checks below. The existing GitHub Pages site follows the root of `main`.

## Stock alphaTab 1.9.0 on local main, December 16, 2026

The official installer replaced the customized reader after a rehearsal with the previous bundle. The archive passed SHA-512 verification. All 17 installed files matched the upstream SHA-256 record, and the previous files and manifest matched the preserved reference. Future updates use [stock qualification](ALPHATAB-UPGRADES.md) without patch replay. The reader change makes no automatic library migration. See [backup and recovery](STOCK-READER.md).

**Recording links.** A replacement URL could change a saved link and its associated profiles while the replacement timing was still awaiting review. The reconnect path now keeps that review in the open session. The browser test verifies that opening and approving the review both preserve the stored link and profiles. Explicitly saving the approved timing creates a separate profile, reopens the new URL and retains the original profile. A verified local file with a new name can still reconnect directly.

**Browser checks.** The stock reader loads asynchronously. Tests for multiple parts, score display and Reset now wait for the active score and renderer before checking preferences, drawing or scroll position. Qualification includes those checks and the PDF companion recording test. A repeat test timed out when a new seek followed the paused UI state. The test now waits for the worker's seek event and matching native and Trainer positions on each pass. Six consecutive three-pass runs passed, including reduced speed and a loop on the last visit.

The installation rehearsal passed 26 Chrome suites. The expanded qualification then passed all 30 suites in a single clean run on the final code, including the repeat and recording link checks. The separate GPX and PDF fingering comparison agreed on all 1,640 shared attacks. The PDF placement editor passed the suggestions check. The optional private scan creation and full page comparison require matching Audiveris exports that were unavailable for this run.

**Local evidence.** The full Node run passed 1,181 tests with all optional inputs present. A separate historical run passed 105 tests and two tapping probes on the customized build. The offline transfer replay passed 151 offers without loading a compatibility report, covering 27,439 Wait groups and 633 timing points. Full and folder backups reopened six checked scores. Two older exports passed isolated restoration, re-export and duplicate checks. A test library round trip retained 305 scores, 42 recording profiles, 187 loops and 50 practice records. Restore success alone does not establish equivalent playback for each file.

**Owner feedback and limits.** The owner reported successful synth repeat playback, chord and sustain checks in the trial. In one first-performance recording, the supplied timing diverged from the embedded click near a short measure. No lesson-specific timing override was shipped. Older scores may require review or a separate checked copy. Dense labels can still overlap on narrow screens and in print. The automated checks used isolated profiles, generated recordings and simulated MIDI. The current personal library, listening on the final build and physical controller checks remain separate.

## Reset timing, December 16, 2026

**Reset timing** in the Media Sync toolbar discards working timing after confirmation. Cancel is the default. Reset leaves an editable Start and End because the playback engine needs two points. It preserves the recording and score and detaches the selected profile. Existing profiles keep their names, timing and library links.

Isolated Chrome tests used generated recordings. They checked saved points and a new save after reset, an unapproved proportional fit with corrected clicks, restoration of both repeat passes from explanation timing, an applied draft, a playing unresolved draft and alternate auto-sync alignments. Cancellation preserved edits. Actual listening and physical MIDI checks remain separate.

## Proportional timing review, December 16, 2026

A sender can supply the original points of a complete performance through an existing lesson version. Extra recording after the last point is valid. When the timing runs long, a separate version 8 request can open an editable estimate in Media Sync. A rejected ordinary timing map can also qualify for the explicit editor action.

Chrome checks in `run-reviewed-pulse-browser.cjs` covered plain and corrected GP scores, changed inputs and duration, rejection without replacing a session and review without automatic saving. `run-media-review-browser.cjs` shortened a 16-second map to 12 seconds, including the introduction and a fractional point. It checked manual edits, undo, redo, switching to synth and back, approval and saving a separate profile. Legacy import and explanation playback checks passed. These tests use generated audio. Actual musical alignment needs listening.

## Recording verification, December 16, 2026

Chrome deferred the first media request while the destination tab was hidden. An isolated two-tab test reproduced this with a local MP4. The same probe received data after the tab became visible. Waiting for metadata or seeking at that point could not start the request. Trainer keeps the existing deadlines and all recording and timing checks. Its timeout now distinguishes a hidden tab, a missing duration and missing playback data.

The receiver tests cover late events, a stalled transfer and a valid retry. The Chrome test sends a generated GP, a WAV and two timing points together. Timing past the end of the WAV and a stalled response leave the previous session intact. No test media or provider URLs are included.

In a separate live check, the updated sender showed the previously hidden Trainer tab before its single offer. The corrected score, online video and first-performance timing opened together. Trainer confirmed the original click and count-in and remained paused. Seeking showed the expected measures. There was no new listening or MIDI test.

The full Node run passed 1,171 tests. The nine optional cases passed in the separate fixture run. The reviewed-score, ordinary import and synchronized practice browser suites passed. One concurrent synthetic playback run missed the expected cursor advance on Resume. Two isolated repetitions passed at full and reduced speed, including recording seek, four clicks at the changed meter, retained timing after reopening, and switching playback sources.

## Pausing on a repeat, December 16, 2026

Both the customized and stock readers could return to the first pass when the user paused on the second. A loop limited to the second pass could instead return to its beginning. Trainer now keeps the beat on the intended pass with a single seek through the public player API. The official alphaTab files are unchanged.

The new automated checks reproduced the failure before the fix. The host regression covers immediate and delayed seeks, a queued worker position, retained grading, Resume and deliberate navigation. The Chrome repeat suite checks a three-pass GP at full and reduced speed, including a loop on pass three, and keeps the existing recording and jump cases. A separate local replay checked six repeated measures at both speeds, both seven-click count-ins and a saved copy. The Node suite passed 1,170 tests. All nine optional cases passed in a separate fixture run. No physical controller or listening acceptance is implied.

## Launcher startup, December 16, 2026

A failed static import could leave an unresponsive page showing Checking MIDI. We reproduced that by blocking the previous checksum module in Chrome. The original browser's failure was not captured. Renamed the SHA-256 module to `file-sha256.js` to describe its purpose and avoid a potential filename conflict. The checksum function is unchanged. The page now catches import failures, offers Try again and waits for the toolbar to be wired before enabling it. A pending MIDI prompt does not hold the controls.

Automated checks in disposable Chrome covered an interrupted module request, successful retry, Scores and Tempo, a rejected reader mismatch, the toolbar and both lesson receiver suites. On the running candidate launcher, two passes opened Scores, Tempo, Practice, Settings and Help and loaded First Notes through Open File while MIDI permission stayed pending. The Node suite passed 1,170 tests with nine optional skips.

## Reviewed metronome and count-in transfers, December 15, 2026

Added lesson v7 for a clean GP with a locally verified correction. Existing direct, independent reference, manual and automatic paths retain their review choices. A pending check is superseded as soon as a different score is requested. Continuous timing must fit the selected performance before acceptance and on the active player. Save to Library retains the verified settings on that score. Backups that carry them use portable v6. See [receiver contract](LESSON-BRIDGE.md) and [migration and recovery](STOCK-READER.md).

Automated checks used empty browser profiles, generated media, simulated input and the unmodified stock reader. All 151 offers passed with no imported report, including six v7 deliveries. The comparison covered 27,439 Wait groups and 633 exact anchors. Six in-memory renders matched the reference with clicks enabled. A second-pass loop exposed a final native position 11 ticks beyond its range. The projected cursor stays within the loop while grading receives the unmodified event. Direct and local independent video, older receiver fallback, explicit saves, full and folder restore, duplicate upgrades, corrupt data and conflicting reports were checked separately.

This work did not switch installations. Actual listening with the selected performance, physical Poly and Hex, real-profile recovery and the earlier notation and synthesis checks remain open.

## Stock alphaTab trial, December 15, 2026

Implemented a verified official package path without local patch replay. Removed runtime prototype overrides. The old regression cases remain executable against a separate hash-verified customized reader. The stock audio queue can finish creating an already cancelled source before immediately stopping and disconnecting it. Test the released state and a clean restart after Pause.

The app can inspect a backup, recognize a private comparison report, stop unsafe file loads before replacing a lesson, and open a verified alternative by explicit choice. Score identities, recordings, history and loops remain separate. Reviewed pulse data restores the metronome and count-in where an alternative changes the written signature. Book layout permits stretched short rows. Mixed taps use string labels. A verified bend shape uses standard custom bend points. Repeat proof accepts a marked sounding donor under the existing structural checks.

A regression reproduced a note arriving just as a recorded passage paused for a count-in. The provider updates less often than the local audio clock. A live sample must wait for the transport at this boundary when a count-in is due. The interval browser test plays one note during the count and another on resumption. Only the latter earns credit. The timing fingerprint also binds the approved breaks and the grading allowances for written ornaments. Both the backup preview and the host inspect GPX notation with the same bounded reader.

Browser and offline checks covered reader integrity, older scores, independent alternatives, a backup round trip, live worker rendering, click output, Wait, Realtime, loops, source changes, first-note boundaries and timing review. Playback testing used synthetic media and injected inputs. The no-install qualification passed official asset checks, installer and rollback tests, 1,149 active Node tests and 25 Chrome suites. The nine skipped external-fixture cases passed in a separate run. The preserved customized reference passed its 105 historical tests. The dense text probe still reports overlap at phone and print widths. Real audio, controller and final release acceptance remain pending. See [the rehearsal](STOCK-READER.md) and [upgrade inventory](ALPHATAB-UPGRADES.md).


## Recording metronome and source choice

December 15, 2026. The external media player bundled with alphaTab 1.9.0 produces no audible metronome during playback. The trainer now uses the score's generated beats and the recording's sync points to schedule its existing click sample and visual pulse in Realtime practice. Finish editing to hear the click. It skips unmapped intros, marked breaks and outros. Wait keeps its independent pulse. All 17 files in the alphaTab manifest matched their recorded hashes. The [upgrade checklist](ALPHATAB-UPGRADES.md) covers the beat events and playback checks.

The Audio menu now offers Synth audio and Recording using the same source controls as Media Sync. Switching pauses playback and starts a new Realtime attempt. Testing found that the replacement player could lose the active loop while the toolbar continued showing it. The host now restores the range after the player is ready. Sync points stay in place.

The Node suite passed 1,223 tests with 10 skips and no failures. Both bundled builds supplied the expected beats through subdivisions, repeated rests and a meter change. Automated Chrome checks covered audible sample output and gain with a silent test recording, speed, seeking, pause, marked spoken breaks, count-ins, repeats, editor behavior, switching both ways with a loop and returning to the synth. The Audio controls were also checked with keyboard navigation, simulated tablet touch and all three themes.

For variable tempo, the Chrome test edits the first measure at beat 3 after an initial play. All nine audio cues and visual pulses followed the editor markers as beat spacing changed from 350 to 750 to 400 ms. Continuous playback now schedules the first downbeat ahead to allow for output latency. The test uses a generated recording and measures scheduled Web Audio events, so it cannot establish speaker timing by ear.

Pending owner checks include listening for alignment on desktop and iPad with a familiar recording, trying the return from a spoken break and checking Fishman MIDI practice after a source switch. Remote video timing was not verified.

## Practice toolbar and floating Pause

December 15, 2026. The owner chose the icon layout with a labeled folder, Practice, results and Settings. On desktop and landscape iPad Pro, Audio, Display, Media Sync and Help open directly. The ellipsis appears only for overflow. Its entries follow the visible icons when resizing or returning from playback. Settings still reports the MIDI connection. The unsaved warning follows Media Sync into More.

In Light, Soft Light and Dark, the labeled controls use the results button's navy fill. The other icons use the same thin outline over the toolbar color. Play stays blue. Brighter MIDI lights, a blue metronome pulse and a pale fullscreen icon in Dark keep those indicators visible during practice.

Loop now expands only for an enabled range. Media Sync preview hides that range until practice resumes. In touch simulations at all six tablet sizes, Loop grew from 44 px to about 61 px for measures 1–4 and returned to 44 px when disabled. A four-digit range fit without changing the overflow menu. The View menu still marks the selected layout.

**Display → Hide toolbar during playback** starts off. It frees the header area for the existing score and leaves a blue Pause button beside fullscreen. Pausing keeps the current attempt, and finishing a piece restores the toolbar. The Media Sync editor retains its own tools. The two-frame handoff check avoids a toolbar flash between a count-in and native playback. An extra keyboard check found that Escape after opening an empty sync editor returned to Practice. It now returns to the direct control, More or Load / options as appropriate.

Node 24 passed 1,218 tests with 10 skips and no failures. The [toolbar regression](../tests/run-toolbar-browser.cjs) used isolated Chrome with touch and no hover. It exercised 834 × 1194, 1024 × 1366 and 1032 × 1376 and their landscape orientations. It checked 44 px touch targets, one-row layout, direct and overflow access, keyboard focus, saved preferences, count-in, Realtime, simulated MIDI Wait, fullscreen Listen and automatic restoration. The [menu checks](../tests/run-menu-access-browser.cjs) included a mapped PDF, active loop and dark appearance. [Recording checks](../tests/run-sync-practice-browser.cjs) covered preview and practice. The remaining affected browser scripts passed for audio, score display, lesson review, multipart practice, MIDI tolerance, keyboard visibility, the guide, practice results and sync warnings.

Physical iPad, Fishman Connect and listening checks remain open. These results describe browser automation.

## Rest tracking and practice controls

December 15, 2026. The owner confirmed that the previous hold fix looked good in Piano Trainer on piano and violin. The follow-up adds neutral PDF rest cues to both apps. A matched rest gets a solid line. A timing estimate gets a dashed line, which moves across an entirely silent measure. Held notes and tied continuations retain priority. Wait still asks for the next playable note. No rest creates a grade, note position or MIDI target.

### Replay checks in isolated Chrome

Compared with `a5e3ec0` at starts and ends in each selected Guitar Trainer part. Each number counts sampled playback positions showing a vertical line. Repeats and held notes count. These are display checks, not a count of mistakes or notes played.

| Score and part | Before | After | New rest cues |
| --- | ---: | ---: | ---: |
| Clair de Lune, solo | 804/807 | 807/807 | 3 |
| Clair de Lune, violin only | 318/345 | 343/345 | 25 |
| Clair de Lune, piano in duet | 772/775 | 775/775 | 3 |
| Clair de Lune, both parts | 807/810 | 810/810 | 3 |
| All of Me | 147/172 | 172/172 | 25 |
| The Life of a Fool | 486/494 | 486/494 | 0 |

Every previously visible position stayed in place. Two grace notes in the violin part (measures 18 and 70) and eight unplaced muted strokes in *The Life of a Fool* still have no vertical line. These are separate from rests. In *All of Me*, 11 new positions matched symbols and 14 used timing. In Piano Trainer, automatic and saved points both gained three rest cues in each edition of *Clair de Lune* without changing prior attack positions or simulated feedback.

### Controls and verification

Play, Resume and After recording breaks default on. Loop Count-in stays in Loop and defaults off in Guitar. The browser saves all four globally for this trainer under `gts.practicePreferences`. An older combined start choice initializes Play and Resume. Saved values, including an off choice for recording breaks, take precedence. Loop ranges and their enabled state remain score-specific. Results Reset shares toolbar Reset and stays stopped. The separate clear-at-position action and automatic Retry are gone from the menus. Visual feedback remains in Practice. MIDI input latency is in Settings and remains device-specific.

The full Node suite passed 1,217 checks with nine skips. Isolated Chrome covered Realtime, Wait, pause, seek, recording gaps, loop repeats, count choices across score changes and reload, result reset and history, phone menus, PDF rests and a moving whole-bar cue. No physical MIDI device or listening test was used. Check a real recording after an intro and after a manual pause, then try one repeat with Loop Count-in off.

## PDF cursor during sustained notes

December 14, 2026. The owner confirmed the updated *All of Me* PDF looked good, then reported a disappearing cursor in *Clair de Lune* in Piano Trainer. Reproduced with the violin ignored and saved positions in the eight-page arrangement. Piano now holds the line while the practiced chord sounds through inactive or hidden entries. The owner subsequently checked piano and violin and said both looked good.

Guitar had a separate cause. The end of the shortest voice in a chord also ended the live marker even when another selected voice still sounded. Keep the shortest span for feedback width and use the longest simultaneous voice for the live display. A later note takes over permanently. True rests still clear the precise line. No changes to grading, MIDI, playback timing or saved points.

Compared the current display against `69cb28f` in isolated Chrome at event starts and endings. In *Clair de Lune*, the solo score recovered the held positions in measures 13 and 18. The violin and piano arrangement recovered measure 13 with piano selected, and 13, 18 and 70 with both parts selected. No previous attack position changed. No cursor was held through a full rest. The 172 checks in *All of Me* and 494 in *The Life of a Fool* were identical before and after, including the existing unplaced Xs.

Syntax checks and the PDF beat placement browser test passed. The full Node run had 1,212 passes, 10 skips and no failures. These checks covered the digital playback timeline. No physical guitar or MIDI device was used for this update.

## Overprinted TAB in companion PDFs

December 14, 2026. The owner saw unexpected marks above the staff and many gaps in **Add note positions** on *All of Me*. The live preview found 12 of 72 pitched starts. It was canceled without saving. The PDF draws the first 8 twice at the same height, about 0.085 mm apart. Identical pairs of fret numbers and Xs looked like conflicting entries on a string. The problem also affected measures without muted strokes. When matching failed, the guide used dashed timing estimates.

The guide and editor now recognize repeated overprinting on paired notation and TAB. The first measure contains four pitched attacks and two muted strokes. The tied 9 adds no attack. Muted strokes can receive a marker but do not occupy editable pitch slots. The last pitched measure, 23, has just one chord. Both the TAB pitches and a unique chord on the upper staff must confirm it. Saved corrections still take priority. No MIDI, grading, timing or fingering import changes.

### Before and after in isolated Chrome

Compared against `5d4893f` using the same private score/PDF pairs. The table counts starts with matched positions across playback, including repeats and Xs. The number of editable positions counts pitched starts in the printed music only. Reopening the saved reviews kept all 72 pitched positions in *All of Me* and all 368 in *The Life of a Fool*.

| Song and input | Before | After | Playback starts checked |
| --- | ---: | ---: | ---: |
| All of Me, Guitar Pro | 16 | 114 | 114 |
| The Life of a Fool, GP5 | 485 | 485 | 493 |
| Bernie, GP5 | 203 | 204 | 217 |
| Chopin Nocturne, MXL | 555 | 555 | 555 |
| Chopin Nocturne, Guitar Pro | 346 | 346 | 543 |
| Chopin Nocturne, MIDI | 309 | 309 | 586 |
| Arirang Fantasy, MXL and TAB | 1,693 | 1,693 | 1,694 |
| Arirang Fantasy, MXL and scanned PDF | 1,675 | 1,675 | 1,694 |
| Clair de Lune, solo MXL | 773 | 773 | 773 |
| Clair de Lune, violin, piano and combined selections | 1,781 | 1,781 | 1,781 |

Counting each printed start once, *All of Me* went from 12 to 72 of 72 pitched positions and from zero to 10 of 10 muted strokes. Across the other 8,336 playback starts, 8,335 had identical results. The one gain was the B-flat 6/9 chord in *Bernie*, measure 81, visually checked on page 7. No existing matched position moved or disappeared. Compared pitches, onset times, guide, cursor and simulated feedback. Existing gaps include eight muted strokes in *The Life of a Fool* and the known Arirang measure 75 boundary. The test used simulated playback and did not score a live performance.

The full Node suite passed with 1,210 passes and 10 skips. In particular, the tests check distinct repeated notes, separate Xs, conflicting digits, small width rounding errors on multi-digit frets and ambiguous single chords. The scores and test outputs remain private. A live check on the owner's setup is still pending.

## Consistent PDF menus and reset

December 14, 2026. The owner reported that clearing markings started the measure editor and made **Mark measures** disappear. Both trainers now keep that action at the top of the PDF menu. The shared buttons use the same names and order. Scan cleanup and practice score creation are direct actions. Guitar adds PDF + recording and Print / Save PDF at the bottom.

Both individual clears and the full reset leave the menu open. Reset keeps the PDF attached and returns to reading on page one. First attachment still opens setup. An empty saved map is recognized on reopen. Returning to Mark measures from a scan in progress keeps the review intact. Canceling a clear preserves the draft. Clearing saved positions still applies to the selected practice part in Guitar. Reset covers every part.

Isolated Chrome checks covered direct controls, cancellation and confirmation, re-entry from notation and a pending review, cleared maps on reload, explicit marking after reset, and library and media persistence. Checked desktop and mobile layout, score drop and menu keyboard access. Guitar's Node suite passed with 1,207 passes and 10 skips. No live hardware or fresh Audiveris conversion was exercised.

## Finding PDF controls

December 14, 2026. The owner found the clear commands hard to locate and the two descriptions beneath the marker checkboxes distracting. **Scores → PDF** now shows **Clear measure boxes…**, **Clear note positions…** and **Reset all PDF markings…** together. The first two keep repeat mappings. Clearing saved positions affects the current practice selection only. **Beat markers & feedback** hides automatic marks without deleting anything. The checkbox labels have hover and screen reader descriptions.

Reading uses scrolling. The page selector stays in the marking toolbar for corrections and in the separate PDF + recording workspace. After the first boxes, a brief message introduces beat markers and points to the PDF menu. Hidden feedback and scan warnings take priority.

In isolated Chrome, checked the controls at 320, 390 and 1280 pixels, canceled and confirmed both individual clear actions, checked full reset and library persistence, and verified scroll tracking and page corrections. The beat placement, companion PDF, menu access, score drop and position suggestion checks passed. The full Node run had 1,207 passes, 10 skips and no failures. No new physical MIDI or Audiveris conversion was run. Owner feedback on how easy it is to find the controls remains open.

## PDF markers and menus

December 14, 2026. The long feedback bars were timing intervals drawn when a printed position was missing. The reader now draws a short dashed estimate there. A solid marker follows a saved or matched position. **Beat markers & feedback** explains the blue current beat and green and red results above measures. Pause or finish for the full mistake history. The precise vertical cursor remains independent.

**Scores → PDF → Add note positions…** becomes **Edit note positions…** once positions exist. Offer **Find notes automatically** and **Place manually…** directly. Keep Audiveris available separately. For any playable score with matching mapped measures, use written spacing when present and try the printed staff when it is absent. Keep existing corrections, leave unresolved gaps open for review and commit the draft only on **Save positions**. Standalone PDFs with audio have no score notes to match.

### Detailed investigation and replay results

Checked the owner's *The Life of a Fool* GP5 and matching PDF in an isolated browser. Muted strokes occurred in 63 of 64 measures and blocked the previous pitch comparison. Counting a chord as one pitched start, the previous automatic reader matched 0 of 368. Ignoring muted-only columns for the staff pitch comparison recovered 271. Checking whole measures against the printed TAB supplied the remaining 97. Saved all 368 and repeated the search, which retained them all.

| Printed starts | Matched | Approximate |
| --- | ---: | ---: |
| Pitched notes and chords | 368 | 0 |
| Muted strokes | 117 | 8 |
| Total | 485 | 8 |

All starts matched in 60 of 64 measures. Of 485 matches, 467 were within two PDF points of their printed fret column. The largest difference was about 4.43 points. Visual inspection of measure 14 showed a staggered chord with its notehead left of the TAB center. In measure 6, both muted strokes and all six pitched starts aligned after saving. These figures measure coverage and relative placement in one edition. They do not establish that every match is correct.

Separately replayed 49 owner Wait recordings (42 Hex, 7 Poly) with General, Chords and Soloing. Grading results matched the previous build for every preset. No changes to MIDI filtering or grading. The recordings and music remain outside the repository.

### Checks and follow-up

- Guitar regression suite passed with 1,207 passing, 10 skipped and no failures. Browser checks covered PDF beat placement and companion reading, score drop and position suggestions. A MIDI example placed all four unevenly spaced starts. Checked manual review, ties, paused mistakes, independent switches and saved gaps.
- Checked menu access, library sizing, backup and catalog, score display, multipart practice, track sounds, guide demos, media groups and MIDI settings in Chrome. Included desktop and phone widths and dark mode. Volume controls come first. Display groups related choices. Media Sync names the loaded item. Settings separates recording from diagnostics. Library selection, import and backup have distinct actions.
- Pending owner checks include a tablet, a fresh Audiveris run and reading markers during live playing. [Active checklist](TODO.md#pdf-markers-and-menus)

## Practice menu and Chords preset

December 14, 2026. [Player guide](../README.md#practice-and-midi-input-tolerance) · [Implementation notes](ARCHITECTURE.md#practice-menu-and-presets)

The owner approved moving track, mode and MIDI choices ahead of feedback and history. **Presets…** replaces **Info** so players can find Apply while MIDI tolerance is collapsed. **Chords** is the new name for Comping, covering strumming, rhythm guitar and jazz comping. The preset values, separate Fishman Hex Wait preferences and grading rules are unchanged.

The private `MIDI preset comparison 2026-12-14.md` and `Replay MIDI presets 2026-12-14.mjs` sit beside the [earlier research](#midi-investigation-and-replay-results). The comparison used `58446e0`, where Chords was labelled Comping. It replays the owner's saved Wait performances. It provides no evidence about Realtime or a dedicated solo performance.

**Replay check.** Reran the private comparison on the new code with the same 5 ms clock. Across 42 Hex and 7 Poly recordings, every result for all three presets matched the earlier report after accounting for the name change. This checks that the menu update preserved grading. It does not measure a further improvement in detection.

**Reset and Wait.** The keyboard browser check caught a synth clock update 10.7 ms after the reset position, moving the cursor from tick 1 to 21 while stopped. Switching from Realtime to Wait could then skip the first note. The host now ignores non-seek synth updates while stopped. The host test reproduces that event order and checks that deliberate seeks and playback still work. The browser test checks the opening note and the following wrong and correct notes.

**Automated checks.** Node reported 1,204 passed, 10 skipped and no failures. Syntax checks passed for all 19 changed scripts. Eleven isolated Chrome checks passed, covering presets and saved profiles with simulated MIDI, keyboard navigation, narrow screens, Wait, multiple parts, playback, loops, review, history and the guide. At 1280 × 720 the bundled demo's Practice menu fit without scrolling in Realtime and both Wait chord modes with the sections collapsed. Expanded controls and the comparison fit horizontally at 390 and 320 pixels.

**Owner check pending.** In a normal session, compare the active preset in Fishman Hex Wait and Poly, then switch back. Check that hidden choices return, that only Together shows the chord window and that **History** in the results panel opens the saved attempts. No new recording is required for the menu check.

## MIDI tolerance Info

December 14, 2026. **Practice → ⓘ Info** beside **MIDI input tolerance** now offers [General, Comping and Soloing](../README.md#practice-and-midi-input-tolerance). Apply changes the available settings together, pauses practice and clears current results. Opening the guide and reapplying a match preserve the attempt. This supersedes the earlier read-only comparison. First-use defaults and grading rules are unchanged.

The menu and popup show actual matches or **Custom** after manual edits. Poly Realtime can match General and Comping simultaneously, since the differences depend on Hex or Wait. Preserve unavailable controls, the separate Fishman Hex Wait preferences and the saved minimum error duration. All presets switch brief filtering off for the selected device. [Implementation notes](ARCHITECTURE.md#midi-strums-and-repeated-chords)

`tests/tolerance-presets.test.js` covers availability, manual changes and switching profiles. The full suite passed with 1,201 tests and nine skips. `tests/run-tolerance-defaults-browser.cjs` passed in isolated Chrome at 1440, 390 and 320 pixels wide. It checks keyboard access, scrolling, the three buttons, manual changes and saved choices. Simulated Fishman and Poly checks verified profile separation and the saved 65 ms duration after disabling the brief filter. Physical verification is still open. On the next normal practice session, check the highlight after switching modes or reconnecting. No special recording is needed.

## MIDI investigation and replay results

December 14, 2026. [Implementation notes](ARCHITECTURE.md#midi-strums-and-repeated-chords) · [Player guide](../README.md#practice-and-midi-input-tolerance) · [Live checks](#next-live-midi-checks)

**Private research materials.** The detailed investigation and replay results are in `MIDI replay findings 2026-12-14.md` in the owner's local Guitar Trainer research folder under Documents/ChatGPT. That report describes the original experiments. The tables below cover the implemented changes. The owner's own play tests are also available for analysis. There are 49 original *Guitar Trainer MIDI and feedback report* text captures in the owner's private chat attachments. All were recorded in Wait, with 42 Fishman Hex takes and seven older Poly loopback takes. The loopback name alone cannot identify the converter.

The private companion `Replay MIDI 2026-12-14.mjs` beside the report indexes those specific attachments. Run it with Node from the project root, optionally with `--details` for per-take times. It depends on local retention of those attachments and the matching GP5 and GPX scores in Downloads. No personal captures, attachment identifiers, scores or device data are included here. Keep new labelled reports privately with the research materials.

**Method.** Rechecked 51,739 raw messages against the current MIDI interpretation, with no type, channel, pitch or string discrepancies. Replayed 4,282 accepted attacks and the corresponding releases and pitch-wheel events with original timestamps, recorded channel decisions, held duplicates excluded and a simulated 5 ms Wait clock. Used the first practice track of *The Life of a Fool* and *Christmas Time Is Here*, starting at the recorded target. The comparison uses standardized settings. The original performances followed an older cursor. A later penalty after the paths diverge cannot establish the player's intent.

### Hex Wait follow-up on five disputed fret marks

December 14, 2026. The private reports `MIDI checks against playing notes 2026-12-14.md`, `Thumb strum investigation 2026-12-14.md` and `Five Hex fret marks 2026-12-14.md` are beside the original research. These use the player's comments and retained fret marks. A single mark can represent several MIDI attacks. The original 18 disputed marks had fallen to 13 before this follow-up. Eight came from thumb strumming. Of the other five, one cleared with this fix, leaving 12 of 18 overall. The recordings establish what MIDI sent. They cannot prove the physical fret or the player's intent.

The earlier isolated chord-to-X test ended the Am7 on low A. In the full November 30 replay, collected pitches let the chord finish 50 ms earlier. The low A at message 93 then released and repeated 29 ms after onset, outside the ordinary guard. Message 97 incorrectly satisfied X. Hex Wait now keeps that pair and message 99 with the chord. The next stroke at 111 satisfies X and the open E at 119 stays with that stroke. All eight steps still finish. A very fast separate muted stroke with the same retrigger pattern could still need another attack.

Compared with `05bb4cb`, only this take changed in 49 Wait replays at the standardized settings. In the first bar of the 29 November reports, penalties fell from 20 to 18 with brief filtering off. Only one of those two penalties was a player-disputed fret mark. The other 48 takes retained their progression and penalties. The acknowledged wrong fret remained red, and all four deliberate muted substitutions still required a pitched follow-up. Changing the replay clock from 5 ms to 1 or 10 ms preserved these checks. The tests in `tests/muted-attacks.test.js` cover early completion, separate attacks and the time limits. Live Fishman acceptance is pending.

The duration setting at 50 ms clears another disputed mark but also clears a simulated 49.9 ms wrong bass note and a penalty on a deliberate mute. At 80 ms it clears a second disputed mark and loses all the mute penalties, though the cursor still waits. Leave the duration default off. Reassigning a previously credited chord pitch on a later bend also produced extra mistakes downstream. No changes to pitch interpretation, settings or Poly.

### Wait results

The original comparison below used `4af00d4` and `05bb4cb` before the Hex follow-up above. The 29 November 30 Fishman takes cover the first eight strokes of *The Life of a Fool*. Replays used One at a time, 200 ms, Two held notes, All unwritten strings, both X options, written range, Hex spikes and written bend ranges on, ±12 semitones and brief filtering off. Each row changes one setting from the updated setup. Completing the bar includes retries and partial credit. A smaller penalty count can also reflect forgiven real mistakes.

| Fishman Hex Wait | Penalties | Cursor advances | Reached all 8 of 8 strokes |
| --- | ---: | ---: | ---: |
| Before | 20 | 213 | 19/29 |
| Updated, original settings | 20 | 213 | 19/29 |
| Forgive quick one-fret corrections | 14 | 213 | 19/29 |
| Ignore brief errors at 30 ms | 10 | 213 | 19/29 |
| Ignore brief errors at 60 ms | 8 | 213 | 19/29 |
| One held note | 32 | 163 | 2/29 |
| Three held notes | 20 | 214 | 19/29 |
| Both X options off | 23 | 203 | 14/29 |
| Discard velocity ≤20 in replay only | 17 | 211 | 18/29 |

The optional one-fret rule removed six penalties in five takes (30%) with all 29 cursor sequences, seven partials and 111 held credits unchanged. The wrong pitches lasted 5.9–17 ms before a stronger correct pitch arrived 9.9–21 ms from the first onset. Some could be real slips, so this option starts off. The 30 ms filter already covered all six. Combining them still gave ten penalties. Both final normal takes reached eight. All four owner-labelled muted substitutions kept Wait on the overdue chord until a later pitched stroke. To locate them privately, look for November 30 at 21:48:47 UTC (stroke two) and 23:17:52, 23:18:19 and 23:18:41 UTC (stroke six).

The original study reported 215 advances with Three held notes. The new repeated-chord guard reduced this to 214 in the 21:18:13 UTC take. The number of finished bars stayed the same. This take would be useful for future review of aggressive held-note settings.

| October tests | Hex advances / penalties (13 takes) | Poly advances / penalties (7 takes) |
| --- | ---: | ---: |
| Before | 531 / 300 | 115 / 199 |
| Updated, original settings | 531 / 296 | 115 / 199 |
| Ignore brief errors at 30 ms | 531 / 287 | 115 / 159 |
| Ignore brief errors at 60 ms | 531 / 255 | 115 / 115 |
| Discard velocity ≤20 in replay only | 445 / 452 | 104 / 199 |

The October comparison used the same Hex setup. Poly ran without the X options or range filtering. The one-fret switch had no effect here. At the original settings the new repeated-chord guard changed one of 49 progressions. On October 16 at 23:10:31 UTC, C and E fired again after only 16–17 ms. The fifth Am7 waited for a separate stroke at 6,189 ms instead of advancing at 5,190 ms. In Poly, a single take contributed 132 of 199 penalties and the 30 ms filter changed one take's held timing despite identical total advances.

**Decision on quiet notes.** Keep soft required notes eligible. The velocity trial removed only Note Ons of 20 or less and retained all releases. Poly lost 11 advances for no reduction in penalties. October Hex lost 86. Try the existing duration filter at 30 ms for distracting brief errors. Keep brief filtering off for a baseline and when checking fast mistakes.

### Simulated Realtime results

Nine November Wait takes had eight groups separated by at least 110 ms between attacks and a separate Wait completion in each. Replayed both X → Am7 pairs per take on a synthetic 268 ms beat interval at full speed, zero latency adjustment, All unwritten strings and written range on. Preserved within-stroke message spacing. The counts exclude the X. No actual Realtime recordings were available.

| Fishman Hex simulation | Chord pitches credited | Full chords | Extra penalties |
| --- | ---: | ---: | ---: |
| Before, on time | 70/72 | 17/18 | 7 |
| Before, 40 ms early | 18/72 | 0/18 | 2 |
| Updated, on time | 70/72 | 17/18 | 7 |
| Updated, 40 ms early | 70/72 | 17/18 | 7 |

The early strums now receive the same treatment as the on-time controls, including five additional penalties previously absorbed by the X. Check whether any are unwanted live. In synthetic repeated Am7 tests with the top E 90 ms behind the bass, the old score varied between 89% and 100% across five grading-clock offsets. All five now score 100% in both modes. A wrong F, an extra repeat and separate Hex unisons remain distinguishable.

**Independent reference for future work.** [Guitar-TECHS](https://guitar-techs.github.io/) and its [Zenodo dataset](https://zenodo.org/records/14963133) provide Fishman TriplePlay Connect examples. The original investigation checked 56 chord and ten technique MIDI files (9,597 attacks). The quick one-semitone replacement pattern appeared 27 times in 18 chord files from one player and zero times in the other player's chord files or the technique set. These annotations may be edited. Use the paired audio to investigate possible squeak or overtone sources before extending the rule. MIDI alone cannot establish their cause.

Automated coverage includes `tests/midi-strums.test.js`, the capture and preference suites and the isolated Chrome checks for MIDI settings, tolerance defaults, capture and Realtime windows. A replaced held note keeps written vibrato treatment across clock offsets. The settings guide opens with keyboard or pointer, closes with Escape or Close and leaves choices intact at desktop and phone widths. The Node suite with Playwright available passed 1,192 tests with nine skips and no failures. Browser MIDI was synthetic. Physical acceptance is pending.

### Next live MIDI checks

Refresh the app and load *The Life of a Fool*. Start a fresh **Settings → MIDI & practice diagnostics → Start recording** before each pass. Play the first bar straight through without following a stalled cursor or retrying. Pause and choose **Stop → Save text report** after each. Label the converter and intentional variation. Leave brief filtering off for all four.

1. **Fishman Hex Realtime, normal.** Two held notes. Turn on **Forgive quick one-fret corrections** in Realtime for both Hex passes. Let Am7 ring and strum naturally after both written Xs. Check for missed chord starts or a false extra E.
2. **Fishman Hex Realtime, wrong F.** On the second Am7, play fret 6 on the B string instead of fret 5 and let it ring. Expect a wrong note.
3. **Preferred Poly converter, Wait, normal.** Use One at a time, 200 ms and Two held notes. Play Am7, Am7, X, Am7, Am7, Am7, X, Am7. Check for one advance per stroke.
4. **Poly Wait, extra mute.** Mute stroke six instead of Am7, keeping the written X on seven. Wait should still need the missing chord. The final pitched stroke can move it again.

For an unexplained recurring sound, a short clean audio sample paired with its MIDI report would help. The trainer captures MIDI only.

## Recovering generated practice scores

Run `node --test tests/pdf-scan-layout.test.js tests/pdf-scan-octaves.test.js`. Retry only after a layout failure. Require increasing integer labels starting at 1 and ending at the detected box count, at least 80% coverage, no gap longer than two measures, matching page breaks and widths within 14%. Check cancellation, scan reuse, original downloads, saving and offline reopen. Never infer missing notes or grade by marker count.

December 14, 2026. Chrome replayed six recorded Audiveris 5.11 exports for solo Clair de Lune, Arirang and Chopin. Clair de Lune opened with unfinished octave warnings at 33 and 53 and skipped measure numbers 30 and 31. Its draft covered 508 of 522 indexed positions. The full Chopin scan produced 230 of 236 positions with a pitchless lower part. For piano, select **As recognized** to check the untransposed octave. All previously usable drafts retained their markers. Independent digital score and PDF comparisons retained all 4,716 baseline events. These checks used saved exports without a fresh desktop scan or hardware.

## Checking gaps in generated cursor drafts

Run `node --test tests/pdf-column-match.test.js` for ordering, conflicting and estimated centers, printable margins, unreadable pages and cancellation. Compare the same Audiveris export and original PDF before and after a change. Check every existing position and playback event, then cancel the first draft, reuse the scan, save and reopen offline.

December 14, 2026. Chrome tests replayed Audiveris 5.11 exports. On the six-page Arirang scan, coverage rose from 1,039 to 1,044 of 1,049 positions. On the eight-page edition, masking TAB gave 991 of 991, up from 985. Leaving TAB in the scan gave 266 of 271, up from 265, with many attacks outside the usable draft. Chopin with TAB masked improved from 277 to 279 of 282. Unmasked Chopin and solo Clair de Lune still needed manual boxes. All previous positions, prompts and playback events were unchanged. The additional markers lined up with visible noteheads on visual inspection. Counts measure draft coverage. Transcribed pitches and rhythms can still be wrong.

With separately supplied MXL and PDF pairs, all 4,716 simulated events matched the baseline across solo Clair de Lune (773 starts), Chopin and both Arirang editions, including existing gaps. No physical MIDI device or audio output was tested.

The private `run-pdf-positions-browser.cjs` case expects 28 gaps and an available first suggestion. With a fresh Audiveris 5.11 export of Arirang page one, both the original and updated builds had 11 gaps and no first suggestion. A separate comparison using those observations found identical saved points (170 of 181 placed) and passed offline reopen, Wait and Realtime checks. The standalone `--suggestions` test passed.

## Images and scanned PDFs

December 14, 2026. Isolated Chrome checks with the same score files in both trainers.

- The original *Clair de Lune* retained 72 boxes and all 773 checked automatic note starts. The violin arrangement retained 72 boxes with 278 violin, 730 piano and 773 combined starts shown in each trainer.
- Both Arirang editions retained all 145 boxes. On the eight-page tablature edition, independent reference positions matched 1,695 of 1,695 Piano starts and 1,693 of 1,694 Guitar starts. The previously unmatched Guitar start remains. On the six-page image-only edition, the no-change cleanup path returned the original file byte for byte.
- First pages of solo *Clair de Lune* and Arirang with TAB were rendered as PNG, JPEG tilted 1° and faded WebP tilted −2°. Each import produced 17 and 23 boxes respectively. A separately prepared 1° scanned PDF of each page went from zero detected boxes to 17 and 23 after cleanup. These checks count measure boxes. They do not establish perfect note recognition in photos.
- The tests exposed two problems. A printed frame could look like the edge of a page. Cropping now requires darker material outside all four edges. Re-encoding a level image-only PDF reduced precise cursor coverage, so a review with no effective edits keeps the original file.

`node --test tests/score-image-cleanup.mjs` exercises real Canvas sampling in Chrome. `node tests/run-score-drop-browser.cjs` covers drop, paste guards, multi-page import, reviewing an unchanged attachment and declining an edited replacement. Opening a first-page PNG of *Clair de Lune* through local Audiveris produced a 17-measure practice score and attached one page. Recognition accuracy was not graded. Isolated Chrome also checked saving the original and cleaned recording pairs with separate taps. [Workflow](../README.md#photos-and-scans)

## Synth sound bank

December 14, 2026. **More → Audio** offers **Standard (Sonivox)** and **High quality (GeneralUser GS 2.0.3)**. Standard is the first-use choice. Both banks ship in the ZIP. The browser requests the 9,126,642-byte High quality bank when selected or when restoring that preference. The site serves the file with the app. The pinned bank and its license are recorded in the [third-party notices](LICENSING.md#generaluser-gs-203).

The [native regression](../tests/sound-banks.test.js) decoded 128 General MIDI programs and a standard snare in both banks with both bundles. It confirmed the two jazz-guitar samples differ. [Isolated Chrome](../tests/run-track-sounds-browser.cjs) covered the initial request, switching before and after opening a score, a failed download and retry, startup fallback, per-track instrument changes, active playback, paused cursor, loop and results retention, and preference restoration through score replacement and a page reload. The sync-practice and safe-replacement browser regressions also passed. Listening through the owner's audio setup remains pending.

The owner reported silence after switching High → Standard → High during pauses. The Chrome reproduction used a generated guitar and drum score and measured the worker's audio samples after the guitar dropped out. The old host produced silence in the drum-only measures. alphaTab kept the previous bank's channel preset indexes when it replaced the samples. The host now reloads the existing synth MIDI so the channels select the new bank's presets and waits for restoration of the paused position. The same Chrome sequence then produced drum audio with the paused position and practice results preserved. Owner acceptance on the original score is pending.

## Notation and TAB checks

December 14, 2026. In isolated Chrome sessions, open the guitar MXL and matching PDF, accept the boxes, enable the precise cursor and leave saved marks empty. Compare each playback start against the corresponding upper notehead on the correct page and bar. The Chopin Nocturne improved from 459 to 555 of 555 centered placements, including nine split attacks after graces. The eight-page Arirang improved from 1,618 to 1,693 of 1,694 including repeats. Live, precise and feedback centers agreed for these matches. The review saved 546 and 1,314 editable columns respectively. The image-only Arirang covered 1,675 starts without an independent position reference.

Arirang measure 75 contains nineteen sixteenths in 9/8. Its last note coincides with the following downbeat in the player. There is no separate verified position or feedback there. Both editions of *Clair de Lune* retained the same automatic placements, including the three practice selections for violin and piano.

Wait advanced with one B3 in Chopin and one D2 and A3 chord in Arirang in both Poly and Hex using simulated MIDI. The latter file declares a standard low string while both staves specify D2 on open-string notes. All 155 extra E2 requirements disappeared, leaving the other pitches and event times intact. Hex kept the 19 genuine distinct-string unisons. Native audio may still reflect the source tuning. Physical MIDI and audio output remain unchecked.

Run `node --test tests/*.test.js`, then the Chrome checks `tests/run-tab-doublings-browser.cjs`, `tests/run-pdf-beat-placement-browser.cjs`, `tests/run-pdf-companion-browser.cjs` and `tests/run-pdf-positions-browser.cjs --suggestions`. The [TAB tests](../tests/pdf-tab-beats.test.js) also reject wrong pitches, ambiguous digits and changed times.

## Ensemble measure scanning

In isolated Chrome profiles the eight-page violin and piano arrangement of *Clair de Lune* went from 63 boxes to 72 across 28 systems. The page totals were 14, 11, 8, 6, 8, 9, 11 and 5. All 44 internal dividers were within one pixel of a printed piano barline on a 1440 px raster. Removing non-music text from a disposable PDF copy left every box unchanged. Against the preceding commit, the six-page solo edition and four fixture PDFs (repeat, excerpts, piano entrances and wide measure) retained identical coordinates.

## Three-staff beat and cursor checks

After a fresh scan of the eight-page arrangement in isolated Chrome, the live strip, simulated feedback mark and precise cursor all landed within half a corresponding notehead’s width for 278/278 violin, 730/730 piano and 773/773 combined attack times. The largest horizontal center error across the three guides was under 0.8 PDF points. The independent reference used printed PDF noteheads matched to MusicXML pitches and times. It excluded tie continuations and grace notes. These checks drove each onset directly. A separate Wait for Me run used simulated MIDI for the first ten targets per selection and advanced to the eleventh with no wrong notes.

With and without printed labels, the Realtime strip and cursor followed 40/40 violin, 15/15 piano and 8/8 combined tie-only positions. In measure 1 the piano’s two lower notes lack playback links at the first continuation. A verified printed tie now keeps the display moving when all notes continue and there is no graded target. No tie-only onset or accompaniment-only attack added a target or colored feedback. Simulated all-miss reviews contained exactly 278, 730 and 773 marks. [Guide tests](../tests/pdf-beat-guide.test.js) protect fresh attacks, Wait mode and the fallback for missing evidence.

The old guide used timing alone on this arrangement. Measures 2 and 4 include small hollow violin heads grouped with neighboring heads. The other part confirms their horizontal alignment only when the active staff also has matching ink. No printed names are needed. [Placement tests](../tests/pdf-beat-placement.test.js) cover reduced staves, faint heads and contrary evidence. [MusicXML checks](../tests/pdf-xml-beats.cjs) cover both part orders and invalid layouts. The complete placement result applies to this aligned edition. Other engravings and physical MIDI input still need separate checks.

### Solo and TAB comparisons

Compared with fb8b777, the six-page solo *Clair de Lune* and a generated notation and TAB example retained the same live, feedback and cursor centers, with 773/773 and 12/12 starts inside the corresponding printed heads. For real notation and TAB, the Chopin Nocturne guitar arrangement retained 459 direct positions across 555 starts. The eight-page Arirang arrangement retained 1,618 direct positions across 1,694 starts including repeats. A separate boundary event in measure 75 showed a cursor without a direct match or a feedback mark in both versions. These guitar counts measure coverage. They do not verify each center against the printed music.

## Full-width practice keyboard

December 13, 2026. The arrows and gear share the resize row with a dark close button. The keyboard fills the remaining width and height, including when the player drags the panel taller. Fretboard and recording controls retain their existing layout.

Isolated Chrome checks with the violin and piano arrangement of *Clair de Lune* covered 320, 390, 844 and 1420 px widths, dragging, keyboard resizing, reset, close and restore. The keyboard offer test covers temporary and saved views and simulated MIDI feedback. It timed out on a Wait target during concurrent runs and passed independently. The welcome layout, fretboard and media UI checks also passed at desktop and phone sizes. Hardware MIDI and physical touch input remain untested.

## Visible practice tracks

December 13, 2026. Custom previously protected only multi-part practice. It now includes and locks every active practice track. The stored per-song selection remains available when a track leaves practice. The existing Practice tracks only and All tracks modes are unchanged.

The visibility and practice Node tests cover older saved choices. The score-display and multipart-practice Chrome checks cover keyboard toggles, retained Wait credit, grading and the mixer. On the supplied *Clair de Lune* MXL, MIDI and a Guitar Pro export, isolated Chrome confirmed one violin staff, two piano staves or all three across 72 measures. Custom could hide either unassigned instrument and kept assigned parts visible after a library reload. The seven-track Guitar Pro fixture also passed solo, combined and reload checks. Practice tests used simulated MIDI.

## Multi-part practice and PDF feedback

December 13, 2026. [Multi-part practice](../tests/run-multipart-practice-browser.cjs) covered separate treble and bass staves, a shared pitch, backing audio, changing parts during an attempt, restoring a selection by score, and digital measure shading across scores. Wait and Realtime each expected six strikes at five onsets. [Grading checks](../tests/multi-part-grading.test.js) included repeated playback, Poly and Hex input and a silent attempt.

On a generated two-staff PDF, the automatic guides followed 2 of 2 treble onsets, 3 of 3 bass onsets and 4 of 4 combined onsets. With bass omitted from the print, the precise cursor skipped the unmatched note. These small examples do not establish accuracy on other arrangements. [PDF checks](../tests/run-pdf-beat-placement-browser.cjs) cover separate saved positions, measure-only viewing and paused feedback. Turn off **Beat line and feedback** and **Precise note cursor** if the PDF only agrees at measure boundaries.

Node passed 1,132 tests with nine skips. Isolated Chrome checks passed for multi-part practice, practice history, tolerance defaults, score display, keyboard options, menus, PDF beat placement and companion PDFs. History and keyboard checks timed out during concurrent runs and passed individually without code changes. Physical MIDI hardware, a tablet and Audiveris were not exercised.

## Instrument shortcut and Display settings

December 13, 2026. The instrument panel’s × and the lower-right **Show fretboard** or **Show keyboard** button share the existing Display switch. The toolbar now uses its 1060 px threshold for Tempo and Loop regardless of the instrument. **More → Display → Highlight current measure** keeps the saved choice and the separate PDF settings.

In isolated Chrome, [keyboard checks](../tests/run-keyboard-offer-browser.cjs) covered temporary and saved views, keyboard focus, visibility after reload and simulated MIDI. [Menu checks](../tests/run-menu-access-browser.cjs) covered widths from 320 to 1280 px, PDF marking, zoom and a narrow 80/20 split. The first narrow split check caught the button crossing the divider. Giving the button explicit start and end grid lines fixed it. [Display](../tests/run-score-display-browser.cjs), [Wait scrolling](../tests/run-wait-scroll-browser.cjs), [welcome layout](../tests/run-welcome-layout-browser.cjs) and [guide](../tests/run-guide-demos-browser.cjs) checks passed. Additional touch emulation verified a 44 px target, Tempo and Loop at 1100 px, and restoring the instrument in fullscreen at 844 × 390. Node passed 1,121 tests with nine skips. A physical tablet and MIDI guitar remain untested.

## Optional ornaments and measure shading

December 13, 2026. The [ornament tests](../tests/ornaments.test.js) cover Poly, Hex, native and worker round trips, timing, held pitches, simultaneous voices, projected playback and wrong notes. Run `node tests/run-ornaments-browser.cjs` with an optional path to the original *Clair de Lune* MXL. Chrome exercised synthetic MIDI on marked trills with key changes, explicit intervals, accidentals and unmarked chord tones. Feeding the loaded events through Wait and Realtime sessions with and without the measure 18 grace yielded 773 starts and 1,491 correct pitches in both cases, with no errors. These are practice targets, not a measure of PDF pixel accuracy.

Chrome checked [notation and TAB](../tests/run-score-display-browser.cjs), [Wait scrolling](../tests/run-wait-scroll-browser.cjs), [menus](../tests/run-menu-access-browser.cjs) and [PDF placement](../tests/run-pdf-beat-placement-browser.cjs). The existing native bar cursor takes a borderless 13% fill on request. The independent PDF measure uses 14%, with unchanged note markers. The *Clair de Lune* pair yielded 72 boxes across six pages. Checked split view and the control at 390 and 1400 px. Physical MIDI, tablet and listening checks remain open.

## Hidden notes in practice

On December 13, 2026, the original *Clair de Lune* MXL exposed 102 explicitly invisible notes through alphaTab. Ninety-six duplicated pitches at visible starts. The other six formed a hidden roll in measure 26. Keeping the full playback timeline and filtering the practice groups reduced the score from 780 to 774 starts, including the printed grace note.

In isolated Chrome with the PDF attached, measure 26 counted 15 misses and two red marks with no input. The [previous comparison](#compact-horizontal-pdf-markers) recorded 21 misses and eight marks. Simulated Wait input on the two printed chords scored 15/15 and advanced to measure 27. Digital-only practice produced the same counts. A library save from `6d0d5b4` reopened with the old eight-point anchor projected to two editable positions. Its manual mark at x = 0.201 survived, and saving the unchanged review preserved the original anchor. The Node suite passed with 1,111 tests and nine skips. The companion PDF and beat placement browser tests passed. Physical MIDI and tablet checks remain open.

The fullscreen button now has a 1 px outline and a 16% white fill. Its resting icon remains at 75% opacity.

## Cross-voice ties in practice

A separate issue occurred at measure 61 in the same edition. A visible C-flat 4 on staff 2 ties from voice 8 at tick 1440 to voice 6 at 2880 within the measure. The XML stop precedes the start in document order. Neither note retained a native tie link. Before the cross-voice correction, Wait required a fresh MIDI 59 attack even after holding the preceding note for 1.8 seconds. Playing the 18 required pitches left one slot open. Releasing and striking that pitch again reached 19/19. Realtime recorded one extra miss.

After the correction, Chrome with simulated MIDI in both notation and PDF views scored 18/18 in Wait and Realtime. Wait advanced to measure 62 with the key held or released. Silence yielded 18 misses. Five green marks appeared in Wait and no red marks after clean Realtime playback. A custom position at x = 0.86 from `6d0d5b4` survived reopening and saving. Across 72 measures, the expected event list matched all 774 printed starts including the grace note and all 1,492 required pitches in the independent XML comparison. The full-score comparison checked practice requirements. The separate PDF checks below cover rendered positions.

The original MIDI output still has both MIDI 59 attacks if the track is audible. The fix leaves native playback untouched. Run `node tests/run-cross-voice-ties-browser.cjs` for the two source orders, separate sound and notation ties, ambiguous sources, partial chords and genuine reattacks. `node --test tests/hidden-notes.test.js` also checks an adjacent barline and an omitted predecessor.

## Compact horizontal PDF markers

On December 13, 2026, Chrome playback at 200% through measures 1–17 of *Clair de Lune* checked 97 attacks and eight tie-only heads with the vertical cursor enabled and disabled. All 105 horizontal centers were within two PDF points. With both guides on, their centers differed by less than 0.014 points. Marker widths ranged from 6.19 to 6.32 points. Review showed 97 red strips for 276 missed pitches and no additional tie marks. Saved positions also passed through measure 17.

A separate no-input jump to measure 26 at 200% reproduced a grading issue in both `f1e0013` and this update. The two printed chords accounted for 15 missed pitches. Six hidden playback notes added six misses. Both versions showed 21 misses and eight red strips. The six adjacent timing strips over blank space kept identical centers and widths. Measure 18 also matched the baseline, with 36 missed pitches across seven attacks including the visible grace note. Tied continuations added no graded events.

`node tests/run-pdf-beat-placement-browser.cjs` covers generated notation plus TAB, saved edits, active and completed feedback, pause review, a confirmed tie and a missing tie head. Desktop and phone checks use 1280 and 390 pixel widths. `node tests/run-menu-access-browser.cjs` checks that the fullscreen control retains a transparent background and border at 75% resting opacity and reaches full opacity on hover.

## Automatic vertical PDF cursor

On December 13, 2026, isolated Chrome checks used accepted boxes and Precise note cursor without Audiveris or saved positions. On *Clair de Lune* the cursor matched 773/773 printed attacks within two PDF points at 1440 × 910 and 390 × 844, with the horizontal guide both on and off. The first two targets were also checked in Realtime and Wait. A separate Realtime run at 200% through measures 1–17 matched 97/97 attacks and 8/8 tie-only heads within 0.38 PDF points. That earlier tie check measured the vertical line. See [the horizontal marker checks](#compact-horizontal-pdf-markers) for the later change.

On eight pages of *Arirang Fantasy* with notation above TAB, the automatic cursor covered 1,619 of 1,694 playback events (1,258 of 1,315 distinct measure/onset pairs). The separate page-one check against printed Bravura noteheads found 180 of 181 positions within 0.736 PDF points, with one missing in measure 16. The other pages have coverage counts only.

`node tests/run-pdf-beat-placement-browser.cjs` checks a generated MIDI and notation + TAB PDF. It covers four printed attacks in Wait, both switches, resizing, reopening and a partial manual save with gaps. The backup round trip in `tests/pdf-positions.test.js` includes the checkbox-only preference. A separate two-measure legacy save retained the first measure's point and gaps while matching the second measure automatically.

The same browser test plays a generated MusicXML bar with notation above TAB in Realtime. The cursor moved to a printed tied C5, held its previous position when the continuation did not match, advanced on E5 and cleared on a rest. Both variants kept two graded attacks. `tests/pdf-beat-guide.test.js` checks mixed voices and broken ties. This behavior depends on the player's tie links. In this fixture, alphaTab recognized a `tied` notation element alongside `tie` and treated a lone `tie` element as a fresh attack. Physical guitar MIDI and touch checks remain open.

## Dark menu contrast

On December 13, 2026, isolated Chrome checks at 1440 × 930 and 390 × 844 covered Scores, View, Practice, Tempo, Loop, More, Settings, results, fretboard options, nested menus and sample dialogs. The rendered text check included disabled and secondary labels, metronome off and on, the library search and Loaded badge, and the MIDI capture preview. `node tests/run-menu-access-browser.cjs` guards the contrast of Tempo, Loop and the MIDI report.

## Automatic PDF beat line

On December 13, 2026, isolated Chrome profiles opened the six-page *Clair de Lune* PDF and matching MXL. Only **Find boxes in score → Use score boxes** was needed. No Audiveris analysis or saved positions were used. After each page scan, compare the center of the rendered strip in PDF coordinates with [the printed attack reference](#pitch-and-timing-checks-for-pdf-cursors). Count one start per note or chord within two PDF points of any participating head.

| Viewport width | Before (`9ad7741`) | After |
| --- | ---: | ---: |
| 1440 px | 772/773 | 773/773 |
| 720 px | 771/773 | 773/773 |
| 600 px | 771/773 | 773/773 |
| 390 px | 566/773 | 773/773 |

The old strips covered all the heads. Measure 72 used a broad timing interval for a lone chord, and the active box border shifted centers toward the middle of the measure. Full Realtime playback at 200% and 1440 px passed 773/773 with a maximum error of 1.11 PDF points. Rests, ties, grace notes and playback-only events are outside the printed attack count.

In a separate cursor review, **Next missing** originally stepped through six hidden notes of a rolled chord in measure 26. Clicking the second chord again violated ordering. Confirmed two editable chord starts, no false gaps, two real gaps cleared and filled across measures, automatic selection, confirmation and reopening. A save from the previous build with an extra manual position also survived rescan, save and reload. Physical MIDI, tablets and other editions remain separate checks.

Run `node --test tests/pdf-beat-placement.test.js tests/pdf-positions.test.js`, `node tests/run-pdf-beat-placement-browser.cjs`, `node tests/run-pdf-positions-browser.cjs --suggestions` and `node tests/run-pdf-companion-browser.cjs` for checks without private files.

## Pitch and timing checks for PDF cursors

Run `node --test tests/pdf-column-match.test.js` and `node tests/run-pdf-companion-browser.cjs` for chord order, repeated pitches, omissions, changed clefs, accidentals, unseen playback events and projection across a brace.

Tested the same six-page *Clair de Lune* PDF, matching MXL and a fresh local Audiveris 5.11.0 export before and after the change. The baseline used the previous committed code in an isolated Chrome profile. For each of 773 printed note or chord starts, the check compared the draft x coordinate to the nearest participating notehead center at that written time, within two PDF points. The reference paired the original MusicXML notes with individual PDF glyphs extracted separately from the app. Chords count once. This checks placement on one edition, not transcription or grading accuracy.

| Positions within tolerance | Before | After |
| --- | ---: | ---: |
| Place notes from score | 621 | 773 |
| Import Audiveris with marked boxes | 143 | 773 |
| Import Audiveris without boxes | No review | 773 |

The export omitted measures 30 and 31. The old importer shifted the remaining music and ended at 70. The improved importer with the final score/PDF position check disabled for diagnosis placed 519 within tolerance and left 254 printed gaps. Normal review placed all 773 within 1.12 PDF points with two estimates from the score alone and one with Audiveris. Audiveris still produced 69 measure warnings about differences in pitches or timing. Guitar also has six unprinted playback events in measure 26, which stayed blank.

Checked cancel, save, reopen, Realtime movement through the first three attacks and both orders of combining saved marks. Physical MIDI, tablet, D.C. al Coda playback and other editions were not part of this comparison.

## Vertical cursor without Audiveris, 2026-12-13

Run `node tests/run-pdf-companion-browser.cjs` for manual placement and partial saves, plus the shared `tests/pdf-xml-beats.cjs` cases for estimates, unreadable pages, saved marks and collisions. Run `node tests/run-pdf-positions-browser.cjs --suggestions` for the suggestion controls.

With *Clair de Lune* in isolated Chrome sessions at 1440 and 390 pixels, both trainers proposed 621 positions in 60 of 72 measures. Of those, 564 aligned directly with PDF notehead centers and 57 used MusicXML spacing. Checked cancellation, phone correction, save, reopen and Realtime cursor movement through the first three attacks. This was a coordinate check, without individual proofreading, a live Audiveris comparison, physical tablet or MIDI hardware. Guitar left 158 of 779 attacks open. The vertical cursor uses the selected track’s attack index, so its coverage can differ from the horizontal guide. An image-only piano study also passed manual placement and reopen.

## MusicXML beat placement, 2026-12-13

The browser regression in `tests/pdf-xml-beats.cjs` checks chords, a second voice, a leading rest, ties, a brace and rejection of conflicting layouts. In local Chrome tests with *Clair de Lune*, the MusicXML comparison matched 59 of 72 measures. The first sounding strip was within one pixel of the printed head at a 1440-pixel page width. Other measures retained the existing guide. Individual notes were not all proofread. Also split and rejoined a box and checked transparent fullscreen entry and exit at 1366 and 390 pixels. Physical tablet and MIDI checks remain open. Run the checks with `node tests/run-pdf-companion-browser.cjs`.

## PDF measure scanning, 2026-12-13

In isolated Chrome profiles at 1440 and 390 pixels, replaying the earlier *Clair de Lune* scan produced 19 proposed joins. All 72 resulting rectangles matched the current detector. Removing the divider before measure 32 from a test scan produced a split within 2.2 pixels of the printed line at a 1440-pixel page width. Checked navigation through all 19 changes, comparing drafts, manual editing, cancellation, acceptance and reopening. The current detector already finds all 72 boxes for this PDF, so it offers no corrections on a normal scan.

`tests/run-pdf-companion-browser.cjs` checks a PDF with a surplus divider at a quarter of the row and a real one at the midpoint. It compares the corrected and raw previews, checks the overflow warning, edits the raw draft and verifies cancellation and acceptance separately. `tests/pdf-scan-hints.test.js` covers protected pages, uncertain matches, retained PDF coordinates and multiple corrections per row.

**Show issue** compares whole-score box counts with the written MusicXML layout and refreshes after corrections. In disposable Chrome profiles at 1440 and 390 pixels, the old detector from `689a0f4` reproduced 91 boxes and the new guide located the first extra divider inside measure 20 on page 2, row 1. Joining the pair moved the marker to the next excess divider. With the current detector, joining 31 and 32 on page 3 marked the missing barline before 32. Splitting restored all 72 boxes and cleared the hint. Checked correction after resizing, cancellation and the Audiveris setup menu. No transcription was requested.

Run `node --test tests/pdf-scan-hints.test.js` for the first mismatch, printed labels, neighboring strokes and layout fallbacks. `tests/run-pdf-companion-browser.cjs` covers the missing divider, jump and repair on generated MusicXML and PDF files.

The original six-page *Clair de Lune* scan produced 91 boxes. With the original detector, Chrome showed the new warning at desktop and phone widths identifying page 5 and the last written measure (72). This is where numbering overflowed. The false boundaries were on pages 2–4. The editor now also identifies duplicate assignments, keeps an occupied excerpt disabled after scanning and leaves corrections available while saving is blocked.

The revised detector rejects aligned stems, keeps a trailing key change with the preceding double bar and recognizes opening repeat dots on a five-line staff or a pair. The repeat check was adapted from Piano Trainer Studio under the same license. In Chrome the updated scan matched the MXL on all 29 rows, with **17, 13, 10, 10, 11, 11** measures per page. The 43 internal dividers were within 2.5 pixels of the written width predictions on a 1440-pixel raster. Accepted at phone width, reopened the files and sought measures 18, 36, 42, 72 and 1. The music stays local.

A crop without the left brace on page 2 went from two separate staff boxes to three correctly divided measures. On Piano Trainer’s two-page repeat study the opening page went from three boxes to two. The image-only Arirang Fantasy page retained all 23 notation and TAB boxes at the same coordinates.

Run `node --test tests/pdf-measure-detection.test.js tests/pdf-companion.test.js` for barlines, cropped systems, independent rows, notation with TAB, labels and conflicts. The Chrome companion and PDF + recording checks passed. These checks do not establish recognition quality on every edition or physical tablet behavior.

## Companion PDF guide and cursor setup, 2026-12-12

The default horizontal beat strip now uses the practice track and printed noteheads in confirmed boxes when timing alone misses the print. Six-line TAB is excluded. The matcher keeps the old timing guide if the evidence is weak or repeated visits conflict. It chooses the same placement method for all attacks in a measure so neighboring strips stay in order, and respects short chords before rests. It runs locally on nearby pages without Audiveris, new saved data or changes to grading.

Scores → PDF → Practice markers separates the optional vertical cursor from Mark measures. Set up note cursor becomes Edit note positions when the track has usable positions. Review, analyze, import, reuse and clear are in that dialog. Existing saved positions, box editing, repeat mappings and standalone PDF recording work as before.

Local comparison in Chrome, counting a printed center within half a staff space of the horizontal strip as a hit, included fallback measures. Arirang Fantasy improved from 1,110 to 1,290 of 1,297 checked positions on the mixed notation/TAB edition and from 190 to 227 of 229 on selected scanned measures. Four additional Guitar Pro arrangements improved from 469 to 638 of 821 positions in measures independently checked against matching printed TAB columns. One previously covered TAB center fell just outside the strip but within tolerance. Masking the TAB after staff detection had no effect on these placements. A muted-note piece kept the original guide in all 64 boxes. These are local samples, not guarantees for other editions. No private music is included in the tests.

Node passed 1,079 tests with 9 skipped. Chrome checks included the generated uneven-spacing fixture, retained feedback and phone resizing, both 145-box editions, repeat jumps, PDF recording, manual MXL import, saved positions, creation and scan reuse. The new fixture runs with `node tests/run-pdf-beat-placement-browser.cjs` and Playwright with Chrome. MIDI was simulated and recognition used saved output. Physical Fishman, tablet and fresh launcher analysis checks remain open.

## Practice review and library transfers, 2026-12-12

Practice results and new History summaries offer up to three passages in playback order. Review reuses the normal loop and seek controls, waits for Play and keeps the original loop until the player explicitly saves the new one. Active Speed Trainer progression stops at the current tempo. History checks the file hash, track and traversal length before offering a jump. Older summaries have no measure data. Grading is unchanged.

Library transfers carry saved loops for included scores and matched PDF recordings. Only full backups carry personal history, including summaries for files outside the library. Restore merges practice data after the library write succeeds, keeps local loops and retains the newest 50 distinct summaries. A storage warning lets the user know when the scores imported but practice data could not be saved.

Node checks passed on changed modules and tests. The suite passed 1,075 tests with 9 skipped. Browser checks covered review and history with simulated MIDI, repeated visits, loop edits, menu access, narrow layouts, PDF recording cues, backup merges, blocked storage and failed transactions. Physical Fishman and tablet checks remain open.

## Practice status and results, 2026-12-12

Practice opens setup. Tempo opens the speed and BPM controls. The new button beside Settings shows mode and accuracy above speed and BPM, including during pauses and loops. The Loop button carries its measure range. When Loop moves into More, a small arrow beside the mode indicates an active loop. The results panel offers a breakdown, Retry and access to the same saved history as Practice. A paused Wait seek can briefly publish empty totals. The previous review now retains both the numbers and the passage they describe.

Removing the outer workspace padding and using a 4px gap gave the demo a 1430 × 472 score pane at a 1430 × 724 viewport. The fretboard stayed 188px high. Existing pane borders, split dividers and instrument padding remain in place.

Node passed 1,070 tests with nine skipped. Isolated Chrome checks covered toolbar fit with a mapped PDF and active loop from 320 to 1280px, keyboard access, the welcome layout, instrument switching, live and previous results, listening, Retry, history, Speed Trainer and synced recordings. A history run timed out entering Wait. A separate run passed. Physical tablet and Fishman Connect checks are pending.

## Saved loops, practice history and responsive practice controls, 2026-12-12

The owner requested the Piano practice improvements and matching pane corners. Guitar now restores one range and the Loop switch per original score. The saved position counts passes through repeats. Renamed copies keep the same selection. Unrelated scores start with their own settings. Changing synth or recording sources does not reapply a saved selection. Standalone PDF and recording pairs keep their own bounds and enable only an exact match for the timed passage. Restoring either type leaves playback paused. Loop Count-in and Speed Trainer still reset on load.

The welcome screen keeps three recent library shortcuts in storage and adapts the visible count to the actual score area. Isolated Chrome showed all three plus the setup buttons at 1418×720, two after increasing instrument height and one at 1280×640. The smallest tested panes kept the primary actions and hid the list. Before and after measurements matched for sheet music, the PDF, the split divider and the keyboard. Score and PDF corners use 12px, both instrument views use 7px and the 1px frames stay within the existing layout.

Practice results offer a fresh start or loop retry. The last 50 completed attempts and loop passes with graded input stay in this browser, separately from the three welcome shortcuts. An attempted zero is recorded. Playback with no graded input, listening and pauses are skipped. Tempo shows effective BPM alongside the percentage, including the independent Wait pulse. The landscape instrument toggle shares the Display preference.

Node passed 1,070 tests with nine skipped and no failures. The new score loop, welcome layout and practice history Chrome checks use isolated profiles. A long score exposed a native seek acknowledgement before the cursor moved. The restored loop now reveals the destination using the printed bar bounds. Both auto-scroll choices, the second pass of a repeat, disconnected storage in unit tests, PDF recording reopen, loop sliders, Speed Trainer, compact menus, Retry, score replacement, guide demos and synthetic MIDI practice were checked. A keyboard-offer run timed out under concurrent load. Two subsequent runs passed. Check on a physical tablet and with Fishman Connect in Poly and Hex before marking hardware acceptance complete.

## Temporary keyboard for tracks without fret positions, 2026-12-12

The owner approved a quiet, optional in-panel keyboard offer. A full-track check looks for pitched attacks and usable fret positions as practice targets are built. Matching PDF or Guitar Pro positions suppress the suggestion. The existing neck and live rings remain available on tuned tracks. No popup opens and no view change occurs on load.

**Show keyboard instead** applies to the selected track object only. Other display saves leave the original preference intact. The gear reports **This track only** and offers **Make default** because reselecting an already displayed Keyboard in a menu sends no change event. The popup is slightly wider to fit the instrument name on phones. Switching views keeps playback, targets and grading intact.

The keyboard continues to show practice pitches without an octave offset. In local checks a standard guitar low E in Guitar Pro had written pitch E3 and practice pitch E2. Generated piano and guitar MIDI files retained identical pitches on import. The existing playback pitch control is independent.

Node passed 1,063 tests with nine skips and zero failures. Isolated Chrome checks used generated MusicXML and MIDI, a matching Guitar Pro companion and a bundled demo. They covered keyboard and pointer activation, 320 and 390 pixel layouts, attachment removal, navigation, Realtime playback, synthetic Wait feedback, track changes, a new score and saved preferences. The existing fretboard tests now wait for the loaded score and resized layout before measuring. The media fixture sends Escape from the focused element and confirms replacement of its own edited test recording. Desktop and phone layouts passed 100 and 99 checks respectively and 56 fretboard geometry cases each. Physical MIDI and touch acceptance remain open.

## Welcome screen and practice audit follow-up, 2026-12-12

The owner requested a Guitar Trainer Studio title and a welcome screen similar to the supplied Piano Trainer Studio screenshot. The screen now offers Open score or PDF, Try a demo, up to three recent library items, Set up MIDI guitar and Quick start. The guide puts the first five steps ahead of PDF details. Keyboard users can open the two panels and return with Escape. The history begins with new library opens and saves and includes standalone PDFs. Only saved IDs and labels are kept locally. No Piano Trainer files changed.

Replacement scores render in a second native player while the original remains live. The host waits up to 60 seconds for layout, MIDI and playback readiness, then checks the timeline and asks about unsaved alignment. A canceled, failed or superseded load discards the candidate. A successful load promotes its rendered element. This uses extra memory during the handoff. See [alphaTab upgrade checks](ALPHATAB-UPGRADES.md#replacement-score-loading).

Enabled loop sliders preview both endpoints until release. This avoids repeated practice resets. A separate recording regression exposed a recursive seek when the external player initially reported tick zero for a loop beginning late in the score. Correction now waits for the recording player. Practice keeps a previous breakdown visible while a retry is prepared and summarizes mode, speed and loop on smaller screens. Grading, MIDI interpretation and saved display defaults are unchanged.

The library now uses IndexedDB schema 6 and two key cursors for the catalog. The browser builds the indexes once. Older builds requesting version 5 cannot open the updated database at the same origin. The backup format is unchanged. In an isolated Chrome comparison of 64 synthetic scores, half filed, a warm-up and five alternating reads gave median catalog times of 47.8 ms versus 4.9 ms for 16 MiB and 207.9 ms versus 9.0 ms for 64 MiB. The row metadata matched. These measurements exclude the upgrade, rendering the menu and opening scores.

**Automated checks.** Node 24 passed 1,061 tests with nine skips and zero failures. Syntax and whitespace checks passed. Isolated Chrome checks covered phone and desktop layouts, keyboard shortcuts, drag and drop, saved history, restricted storage, blocked upgrade and retry, rollback, backup and restore. Practice checks covered an interrupted render, an injected failure after native layout, preserving unsaved timing and a paused grade, cancel, save and playback after replacement. Other checks covered Realtime and Wait review, simulated MIDI and touch, loop previews and repeated passages, switching recordings, PDFs and attachments, lesson import, track sounds, quick pauses and long-score audio delivery.

**Pending local checks.** Test the Fishman Connect in Poly and Hex, listen through an actual recording switch, drag the sliders on a physical touchscreen and measure upgrade and restore with a backed-up real collection. No owner acceptance or version change is implied.

## Experimental practice score from PDF, 2026-12-12

Piano Trainer's handoff at 79aad91 and creation work at c86cd29, 59ec47a and 113494a informed the launcher, preview and scan reuse flow. Guitar keeps PDF + recording and trusted score attachment. A PDF never starts recognition on its own. Use the desktop launcher with Audiveris installed, confirm a movement, part and sounding octave, then check playback before grading. The separate unmodified MXL download remains available for external correction. No release or alphaTab bundle change.

Real Windows Audiveris trials with two local editions of Arirang Fantasy and a trusted Guitar Pro arrangement. Files are private and excluded from the repository. These counts describe one piece, not an accuracy benchmark.

| Input | Written bars | Performed visits | Attacks |
| --- | ---: | ---: | ---: |
| Trusted GPX | 145 | 180 | 1694 |
| Six pages of notation at automatic 160 DPI | 142 | 177 | 1375 |
| Eight paired pages, original scan | 145 | 162 | 808 |
| Eight paired pages, notation isolated | 142 | 169 | 1188 |

The paired edition improved from 21 to 869 Drop D fretboard matches against each scan's own attacks. Just whitening TAB merged measures. Trimming the connecting barlines in the temporary copy restored the first page's 23 measures. Two omitted measures also lost printed breaks. The importer recovered the row positions using widths and original staff counts. It did not insert the missing music. The preview flags numbering gaps, unusually long measures, missing meter and suspicious tempos. A plain quarter marking read as 1o4 was exported as 1 BPM, stalling count-in. Recover the zero only when the numeric prefix agrees with an implausible playback speed, and disclose the change.

The first chord sounded D2 + A3 after the guitar octave choice. At the same playback visit index and offset, exact pitch sets matched 997 trusted attacks on the six-page edition and 292 on the isolated paired edition. This strict comparison loses alignment after missed bars and repeats. A well-aligned cursor is insufficient evidence for grading. Prefer a trusted arrangement when available.

Node passed 1,050 tests with nine skips. Chrome exercised live six-page launcher recognition, then replayed actual exports through `tests/run-pdf-create-browser.cjs` for confirmation, cancellation, octave, movement recovery, original PDF hash, TAB, backup, offline reopen, scan reuse, simulated MIDI Wait and Realtime. A synthetic three-part example verified choosing the second notation part alone and rejecting TAB-only input. Also checked the existing paired cursor and suggestion flows, score drops, companion restore and standalone recording room. Physical Fishman, Mac launcher and further repertoire remain to verify.

## Advancing after Use suggestion, 2026-12-12

The PDF review now handles **Use suggestion** like a click on the print. Auto-advance moves only after a successful gap fill. Automatic previews remain independent. Test with `node tests/run-pdf-positions-browser.cjs --suggestions`. The Chrome test failed before the change and passed afterward with same-measure and cross-measure gaps, auto-advance off, the final gap and saved coordinates. The Node suite passed 1,048 tests with nine skips.

## Saving partial PDF reviews and seeing ledger notes, 2026-12-12

The original editor allowed a misplaced click to cross a neighboring attack and auto-advance. Save later returned to the first attack in that measure with a warning below the crop, leaving the dialog open. Gaps alone saved successfully. Guitar now checks clicks and slider moves before changing the draft, leaves the selection and previous placement intact on a conflict, and keeps the warning beside Save. Reanalysis drops automatic positions that would cross retained marks. Review adds vertical room around short staff crops without changing horizontal click coordinates or stored boxes.

In Chrome, checked both full Arirang editions with Audiveris 5.11. The six-page notation-only PDF ran at 160 DPI. It yielded 142 review rows and 394 gaps for the test GPX. After 27 simulated placements, measure 33 attack 4 showed 367 gaps. A crossed click stayed on attack 4. Save closed the dialog, reopen retained 367 gaps, a valid placement saved and reopened with 366. The eight-page score with TAB also saved and reopened. This exercises draft persistence, not recognition accuracy. Check the bar alignment against the digital score when working with different editions.

Regression coverage in tests/pdf-positions.test.js and tests/run-pdf-positions-browser.cjs includes reimport collisions, click and slider order, preview geometry, partial save and recall. Node passed 1,048 tests with nine skips. Hardware was not involved.

### Piano Trainer follow-up

At Piano commit 79aad91, reproduced the same save issue with the actual Piano review module and a synthetic three-attack measure in Chrome. Mark the first and last positions, click left of the first for the middle attack, then save. The dialog stays open and selects attack one. Clear the middle position and saving works. For a port compare js/pdf-highlight-review.js (place, showBar and save), js/pdf-audiveris.js (retain manual corrections on reimport), js/pdf-editor-layout.js and style.css. Test short single-staff crops separately from grand staves. Piano was unchanged.

## Printed guitar cursor and TAB matching, 2026-12-12

Adapted [Piano Trainer’s Audiveris handoff](https://github.com/ztbishop/piano-trainer-studio/blob/79aad91be247e1da42851655e5c187aefc619d7d/docs/AUDIVERIS_GUITAR_HANDOFF.md) at 79aad91. Relevant Piano history includes b65139d and 8d79ceb for importing and local recognition, f475ae8 and e8e307b for mixed systems and the cursor, 7228058 and 7996f5f for independent controls and reopening, a8978ab, 377a0fc and 81750c for review navigation, pitches and suggestions. Adapted 59ec47a to preserve Guitar's recording room. Left c86cd29 practice conversion out. Guitar's digital TAB extraction and unisons (2e184aa, f32296c, 7e31753) now also project onto MusicXML. It reads embedded fret numbers and checks matching pitches separately from Audiveris. No change to the Audiveris executable.

Automated evidence on Windows with Chrome and Audiveris 5.11, using a private matching Arirang Fantasy set. Run `node tests/run-pdf-positions-browser.cjs score.xml score.pdf page-one.mxl` with the trusted XML, eight-page PDF and layout export of page one. The first 23 measures placed 153 of 181 attacks with 28 gaps. A separate GPX run against the same page placed 151 within four PDF points of their printed notehead centers and two farther away. Review is essential. Whole-score digital TAB matched 1,693 of 1,694 XML attacks and 1,695 of 1,695 MIDI attacks. These counts measure different features.

Also checked a two-track MXL with identical part names, real local analysis, manual import, offline edits, cancel, movement recovery, synthetic Wait/Realtime input, independent marker settings, PDF + recording, drop handling, saved library and backup restore. The Node run passed 1,047 tests with nine skips. Physical MIDI and Mac launcher checks are pending. No private songs or generated exports are included.

## Practice workflow audit, 2026-12-12

The first screen opens files and First notes directly. Settings reports MIDI availability and activity. Practice shows results after pause or completion. Listen only is an explicit, temporary Realtime choice. Disabled-loop edits no longer interrupt practice. Active loop changes and dragging on the score retain the existing behavior.

Replacement files are read and parsed while the existing score is usable. Manual replacements check for unsaved timing, including after leaving the sync editor. Lesson import keeps its existing review and automatic import settings. PDF timing still requires Save to Library for backups. Dark mode preserves the transparency of printed measure buttons.

The library reads its catalog on first use, retains only list fields and fetches selected scores by ID. Plain scores need a single read. The existing database format is unchanged. Backup conversion uses native byte helpers where available and a typed-array fallback. The Realtime clock reuses totals within a single update. Unchanged synth ticks reuse feedback history. The fretboard reuses beat selections within a track and loop.

The shorter Reset fixture fit on one line in Chrome with the cursor already visible. The same scroll-distance assertion failed before and after these updates. Gentle picking at 150% spans multiple systems and exercises the original Reset assertions in both scroll modes.

Browser coverage includes `run-practice-workflow-browser.cjs`, `run-menu-access-browser.cjs`, `run-library-catalog-browser.cjs` and updated PDF recording and sync scenarios. Tests use disposable storage and synthetic input. Physical Fishman and touch acceptance remain open. No vendor, grading-rule or version changes.

In a local Node comparison, 300 simulated synth clock updates at 10 ms intervals on 5,120 evenly spaced attacks produced the same 24 misses and 5,096 pending notes. Totals ran 300 times instead of 600. History rebuilt 24 times instead of 300. These counts cover silent, regular playback only. Chrome also exercised held notes, active playing, score replacement and a mobile PDF chooser with a generated PDF and a matching demo.

Chrome took a median of 58 ms to merge a one-score backup with 4 MiB of synthetic score bytes, down from 315 ms across three trials per version. Each trial used a new score in a temporary library and included reading an in-memory File, parsing JSON, validating, hashing and committing to IndexedDB. This excludes the picker, disk access, catalog repaint and any score rendering. Actual collections still need measurement. The automated suite passed 1,060 tests with nine skipped. The original paired MusicXML and GPX comparison files were unavailable for the separate browser comparison.

## Written unisons on the PDF fretboard, 2026-12-09

The owner requested every printed string when the TAB doubles a single MIDI pitch. The current target and previews now show each written position. They share the original note ID for feedback. Conflicting printed shapes still leave the attack blank. Wait and Realtime continue to grade the original MIDI events.

On Arirang in Drop D, the PDF now covers all 1,695 attacks, including the 19 written unisons. All 1,640 attacks also matched by the GPX agreed on every position. In a Chrome Wait session at MIDI measure 100, one D3 lit open string 4 and fret 5 on string 5. Wait stayed on the chord until G2 arrived, then advanced. Realtime session tests checked one correct credit out of one for a doubled target in both Poly and Hex. Chopin retained its prior 501 matches, and both image-only tests kept the Guitar Pro source. Physical MIDI acceptance is pending.

## Arirang TAB fingering coverage, 2026-12-09

A staged rerun compared every MIDI attack with the prototype in `2e184aa`. Locating separate fret numbers inside grouped PDF text recovered 115 attacks. Longer distinctive phrases within one printed system recovered 32. Following a unique phrase into a repetitive line on the same page recovered 24. Using a doubled pitch to identify the surrounding passage recovered 24 neighboring attacks with exact pitch counts. The staged counts attribute each recovery once.

The result was 1,676 of 1,695 attacks. All 1,481 previous fingerings were preserved. All 1,640 GPX matches agreed on the complete printed fingering, and the PDF supplied another 36. Each of the 19 blanks had one extra printed string doubling a MIDI pitch. For example, at MIDI measure 100 the PDF gives D3 on open string 4 and string 5 fret 5 while the MIDI contains one D3. Both printed digits are visible in the engraving.

The Chopin comparison retained all 501 earlier positions and the same six differences from Guitar Pro. The Chrome checks covered Arirang measure 11, the repeat at MIDI measure 65, Wait with synthetic MIDI, Realtime, library reopening, and image-only fallback. The full Node suite passed 1,041 tests with nine skips. Hardware acceptance of the PDF source remains open.

## MIDI fretboard from attached TAB, 2026-12-09

The optional source reads embedded digits in each six-line system with the existing local PDF renderer. It accepts Standard and Drop D tuning. A matching phrase stays within one system. The earlier Arirang experiment allowed phrases to cross systems and used a different staff detector.

Chrome tested the attached-PDF menu with the original MIDI timing, saved and reopened each pairing, validated its backup, and switched back to Guitar Pro. Arirang in Drop D supplied 1,481 of 1,695 complete attacks. Guitar Pro supplied 1,640. All 1,480 shared attacks agreed on every string and fret. The opening chord displayed open string 6 and fret 2 on string 3, and Realtime playback advanced with targets visible.

Chopin’s *Nocturne Op. 9, No. 2* for solo guitar supplied 501 of 586 attacks from the standard-tuned TAB. Guitar Pro supplied 451. Of 440 shared attacks, 434 agreed. For example, at MIDI tick 5760 the PDF prints an open second string over fret 6 on string 4. Guitar Pro gives the same upper pitch at fret 4 on string 3. These counts compare editions and do not establish accuracy for all six differences.

An image-only copy of Arirang’s opening page and a handwritten guitar TAB scan both produced the scan fallback and kept the active Guitar Pro source. Run `node tests/run-pdf-tab-fingering-browser.cjs MIDI TAB-PDF GUITAR-PRO TUNING SCAN-PDF` with local files. The owner’s earlier physical acceptance covers the Guitar Pro companion. Physical practice with the new PDF source is pending.

The browser check also verified Arirang’s four-note attack in MIDI measure 11, the open sixth string on the repeat in MIDI measure 65, and Wait progression on the opening chord with synthetic MIDI input. The Node suite passed 1,037 tests with nine skips.
## Scores menu with a MIDI file, 2026-12-09

The owner confirmed MIDI timing with Guitar Pro fretboard positions in practice and reported a second scrollbar in Scores. The fixed four-column action row wrapped Library tools when Fingering score appeared. The row now fits the visible actions, and the desktop lists shrink to the space below the controls. The Chrome library-height check loads and saves a MIDI file, scrolls to the last of 66 scores, and checks that the menu header stays in place at 1435 × 729, 1024 × 650 and 1920 × 1400.

## Opening a score by dropping a file, 2026-12-05

The empty notation pane accepts one digital score. Chrome desktop automation sent filesystem drag events with local Guitar Pro, MusicXML and MIDI files. It checked unsupported types, PDF and recording guidance, multiple files, drops outside the pane, recovery after invalid MIDI, protection of an open score, replacement through Open File, and no automatic playback or library save. The empty-state link also remained visible at 390 px. Run `node tests/run-score-drop-browser.cjs` with Playwright and Chrome available. The Node suite passed 1,031 tests with nine skips. A physical File Explorer mouse drag remains a manual check.

## Empty score panel, 2026-12-05

The startup message points to Scores and demos, explains standalone and companion PDFs with recording sync, and links piano players using MusicXML directly to Piano Trainer Studio. Checked the centered layout at 1280 × 720 with the fretboard visible and followed the link to the piano app. The Node regression suite passed.

## Wait notation auto-scroll, 2026-12-01

Wait advances with paused seeks. alphaTab places its cursor on these seeks and skips playback scrolling. The companion PDF follows the trainer independently, which explains how the two panes could show different rows. Wait now asks alphaTab to reveal a clipped measure after its cursor has been placed.

Isolated Chrome 158 runs with a generated Guitar Pro score and synthetic MIDI reproduced the clipping with no PDF (measure 19) and in split view (measure 12). The fix showed the full measure in both layouts and honored disabled Auto-scroll in split view. The browser read the local app files through request interception because this environment blocks loopback connections. The Node suite passed 1,028 checks and skipped nine. One launcher HTTP check was blocked by that same connection restriction. The original video lesson and physical MIDI setup still need owner confirmation.

## Stable release v1.11 — 2026-12-01

The owner requested release numbers in hundredths. The previous v1.1.0 corresponds to 1.10 under that convention. The new version string and annotated tag use 1.11 and v1.11. [Release notes](releases/v1.11.md)

## Guitar Pro fingering with a MIDI score, December 9, 2026

Arirang’s Drop D GPX supplied written positions for 1,640 of 1,695 MIDI attacks in the integrated browser check. This measures coverage. The selected edition supplies the fingerings. Run `tests/run-fingering-score-browser.cjs` with the Arirang MIDI and matching Drop D GPX. Physical guitar acceptance remains open.

## Companion PDF mistake review — 2026-12-01

PDF and Split keep a single 14 px strip above each graded beat in the current and preceding playback measures. Pausing or finishing projects red mistakes and misses across the attempt. A clean repeat can replace the live color while its earlier mistake remains available for review.

An isolated Chrome rendering check used the Arirang score, its 145 printed boxes and synthetic grading snapshots for 1,694 targets. Both layouts peaked at 36 live strips and ended playback with 12, compared with 1,314 at the end of the earlier unbounded test. The mid-song pause showed 190 red strips and no green ones. Resume restored the local window, and completion showed 376 red segments. Late-song synchronous guide updates measured about 0.3 ms at the 95th percentile in both layouts. This measures feedback rendering separately from hardware MIDI and audible latency.

The Arirang recording browser regression passed page turns, resizing during playback and the two-page loop at 200% PDF zoom. Chrome reported zero dropped video frames across its six eight-second samples. The Node suite passed 1,029 tests with nine skipped. PDF-specific checks cover both practice modes, a counted wrong note on a paused partial chord, pending errors, repeated printed bars, reset and the Staff feedback switch.

## Two measures of live mistake feedback — 2026-12-01

Wait and Realtime display red staff and tab mistakes through the following playback measure. Green feedback keeps its short window around the cursor. The display uses playback visits so a repeated written bar or a bar of rests advances the history window correctly. Pausing and finishing still restore the full attempt.

The comparison uses the same 136-second `fvjgfr-002.gp5` performance on the previous and updated display, with score feedback on in isolated Chrome. It sends two wrong pitches on different strings on selected chords, releases them and plays the written chord. Each run sends 4,448 MIDI messages. Wait uses All + Two. Realtime follows the native playback clock using its normal Hex profile.

All four runs completed 493/493 targets with 1,627 required hits, 212 wrong pitches and zero misses. The per-target outcomes and recorded wrong pitches and strings matched exactly. Over the last 12 targets, the 95th-percentile delay from scheduled MIDI input to handler entry went from 6.6 to 8.9 ms in Wait and from 13.0 to 6.5 ms in Realtime. Each condition ran once. These are browser scheduling measurements with synthetic input.

Separate browser checks in both modes confirmed that opening-measure wrong noteheads and fret numbers remained in measure two, cleared in measure three and returned on pause. The Node suite passed 1,027 tests with nine skipped. Physical Fishman playability remains an owner check.

## Long-song score feedback and delayed Wait checks — 2026-11-30

The first fix reused the SVG for unchanged written notes and left all historical colors visible. With the same headless Chrome protocol and score as the November 30 baseline below, Wait completed 493/493 and Realtime improved from 300/489 to 451/489. That left 38 incomplete Realtime targets. The live display now limits both mark construction and SVG work to the cursor area, including an arriving early note and the just-played target. Pause and completion restore the full attempt. All three score feedback categories stayed on throughout. No MIDI settings or grading windows were adjusted.

Wait uses the stroke timestamps to settle eligible ringing and post-X chords even if a browser check runs late. The controller checks overdue credit before routing a subsequent MIDI message. New regressions cover a wrong pitch within the window, a fresh fourth pitch at its edge, a qualifying held pitch released on either side of the deadline, Together retry expiry and the next rake advancing only once.

Replayed the two 23:30–23:31 normal Fishman takes and four deliberate mute controls with All + Two and both X options. With a 5 ms simulated clock, the normal takes completed eight strokes each. At a 350 ms clock interval the previous revision completed six and four respectively. The updated controller completed eight on each cadence. All six captures produced identical per-target completion, outcome and unconfirmed pitch at both cadences on the updated code. The muted takes retained their earlier mistakes. This exercises actual recorded MIDI and synthetic browser delays.

Final display, same 136-second GP5, 4,024 synthetic MIDI messages per run, score feedback on and capture off. Delivery p95 measures scheduled input to entry into the MIDI listener. Review showed 2,012 staff marks after completion in both modes.

| Mode | Complete targets | Delivery p95 across the song | Delivery p95 over last 12 targets | Previous last 12 |
| --- | --- | --- | --- | --- |
| Wait | 493/493 | 6.3 ms | 16.9 ms | 41.5 ms |
| Realtime | 491/493, including 489/489 after startup | 8.9 ms | 10.2 ms | 142.5 ms |

This Realtime run scheduled the opening from the first positive playback position and synchronized once more before target five. Two opening strokes were attributed to an earlier chord when the sender was about 300 ms ahead of the native playback position. The same 489 targets as the previous baseline then ran independently on wall-clock time through song end. Individual session timings vary. The physical pickup and audio output latency were outside these measurements.

In a second independent-clock run, cueing the opening four targets from native playback earned all four. The run finished at 469/493, with 16.8 ms delivery p95 over the last 12 targets. Starting at target 215, several inputs were graded against the preceding target when they reached it just before the written onset. These two runs show much lower late-song dispatch delay and variation between independent playback and input clocks.

In a separate playback-paced Realtime control, the sender scheduled each new stroke 35 ms into its target on the current native clock, retaining the same 4 ms string spacing and 85 ms releases. All 493 targets and all 1,627 required attacks were correct. Every Note-On was attributed to its intended target. Delivery p95 was 10.9 ms over the first 12 targets and 13.1 ms over the last 12. This run checks the app's ability to grade a performance following its transport. The independent-clock runs above test a different timing condition.

A separate Chrome check injected an incorrect fretted note, played eight targets and paused. The earlier wrong notehead, fret number and mistake list entry all returned. Resuming restored the live view and retained exactly one graded mistake. The existing Chrome score-display and Realtime Hex/Poly timing regressions passed. The Node suite passed 1,026 tests with nine skipped. The six changed application modules passed syntax checks. The owner's physical Fishman and browser preferences were untouched.

## Wait and Realtime processing latency — 2026-11-30

Tested revision 3f29a18 in isolated headless Chrome on localhost with fvjgfr-002.gp5, a 1440 × 900 viewport, default visual feedback and a simulated Fishman Hex port. The page sent the written chords through the normal MIDI listener on an absolute wall-clock schedule, spacing strings 4 ms apart and releasing each after 85 ms. Written X strokes sent arbitrary pitches. Delay below means elapsed time between scheduled input and listener entry. Handler time includes synchronous feedback work. Animation-frame gaps indicate main-thread availability. None measures physical string-to-screen latency.

| Full-length run, capture off | Targets completely hit by the end of input | First 12 targets, delivery p95 | Last 12 targets, delivery p95 | Handler p95 | Longest frame gap |
| --- | --- | --- | --- | --- | --- |
| Wait, 4,024 messages | 493/493 | 7.9 ms | 41.5 ms | 16.6 ms | 118 ms |
| Realtime, 3,992 messages | 300/489 | 7.4 ms | 142.5 ms | 32.1 ms | 879 ms |
| Realtime, same input, score-feedback overlay update bypassed in test page | 489/489 | 6.4 ms | 5.2 ms | 2.9 ms | 21 ms |

The third run used a browser request override to make only the host's setNotationFeedback return immediately. Grading, transport, feedback history construction and the virtual fretboard continued running. Every injected Note-On was attributed to its intended target. The initial 13 unplayed slots in both anchored tests precede the fifth target. This comparison isolates the score-overlay path as the first performance fix to pursue. Each full-length condition was run once.

Realtime input started on the fifth target, synchronized once to the running playback clock, then continued at score tempo independently. In the long run the scheduled input reached about 136 s while native playback reported about 117 s. Some inputs were graded against earlier targets. The test demonstrates divergence under load and cannot apportion all of it between browser audio scheduling, the transport and MIDI dispatch. Headless playback and a player following audible playback can behave differently. Starting directly from the Play click also gave misleading misses in a short run. After anchoring to running playback, the 96-target control graded 96/96 with capture off and on (delivery p95 6.4 ms in both). Wait finished 48/48 in both short runs.

Eight actual Wait capture reports contained 1,480 messages, including 334 accepted Note-Ons. For those attacks the recorded dispatch p95 was 11.5 ms (maximum 33.4 ms), and handler p95 was 4.6 ms (maximum 6.3 ms). At the previously investigated low-A correction, the G♯ attack and bend arrived at the app 3.5 ms and 0.7 ms after their MIDI timestamps. The 62 ms gap between those messages was already in the incoming stream.

Two isolated session checks reproduced grading sensitivity. With the same three post-X chord attacks and partial credit enabled, the first settlement check at 59 ms past the deadline succeeded and one at 61 ms past the deadline stalled. In Realtime a note stamped at 250 ms within a target ending at 268 ms was correct when processed before finalization. Advancing the clock to 280 ms before delivering that same note produced a miss on the original target and a wrong note on the next.

With the same score loaded, alternately updating the active target for 18 frames measured the synchronous notation mark build and overlay update. Median time went from 0.6 ms with 48 overlay elements to 7.1 ms with 1,960, and back to 0.4 ms with 48. This excludes later browser layout and paint. Reuse historical marks and coalesce visual updates while retaining per-message MIDI timestamps. Verify the same long runs, accuracy, held-note deadlines and adjacent-target ownership before changing tolerances.

## Fishman Hex Wait defaults — 2026-11-30

The comping profile uses All + Two, both X options, written-range and spike filtering, and written bend ranges. The latest successful replays used brief-error filtering off and ±12 semitones. Keep those device defaults and the 30 ms threshold. Browser choices are authoritative, including false values from older preference snapshots. Profile selection and saved edits are covered by switch and reload tests. Physical device acceptance remains pending.

## Wait chord and rake handoff — 2026-11-30

Eight Fishman reports were replayed through WaitController with their score targets, recorded MIDI times, All + Two, both X options enabled and a 5 ms clock. In the 23:30:57 take, the corrected A2 finished the second Am7 at 4016.8 ms, 62 ms after the G♯2 onset. The stray G3 at 4075.8 ms fell inside the tail interval measured from confirmation. The actual rakes advanced at 4243.8 and 5457.8 ms. Both recent normal takes finished all eight strokes. The earlier difficult normal take and clean control also completed the measure.

On the 23:17:52 deliberate mute, Collect formerly combined two rakes to finish Am7 at 5602.2 ms. All three accepted notes in the first rake had released after 12–52 ms. They now expire as a group at the next stroke. Only the final pitched strum completes Am7, at 5919.2 ms. Both other deliberate stroke-6 mutes and the earlier stroke-2 mute also waited for the pitched strum. Muting that actually produces a complete pitched chord in MIDI can still look like a valid strum.

After a written X, partial credit now scales to chords with four or more distinct pitches and exactly one missing. Synthetic Hex and Poly tests cover 3/4, 4/5 and 5/6 in Collect and Together. Isolated Chrome verified the renamed checkboxes and preference reload. Full suite passed 1,021 tests with nine skipped. Live use of the revised handoff and larger voicings remains pending.

Arirang opening in Wait, November 30: isolated Chrome loaded the exported GPX, companion PDF and matching MP4. At the opening, the recording seek reported tick 2 for the attack at tick 0. The previous one-tick lookup skipped to F♯ at tick 240 when Play started. The corrected preview and Wait lookup use the existing two-tick seek tolerance. The regression covers both accepted offsets, a later deliberate position, and closely spaced distinct onsets.

## Ringing chords before a written rake — 2026-11-30

Added a separate Wait checkbox, off by default, with capture and browser persistence. In the 23:05:35 Fishman take of fvjgfr-002, the G3 released 6.1 ms into stroke 5. With All + Two, the Hex overlap check completed stroke 5 at 4.960 s. Stroke 6 earned partial credit at 5.250 s for fresh E4 and ringing A2 and C4. G3 was marked missed. The next rake spent the X at 5.365 s and the final Am7 completed at 5.692 s. Six targets completed with the option off and eight with it on.

On/off replays of the three 23:17–23:18 deliberate stroke-6 mutes had identical advances. The first still pooled C4, G3 and A2 from one mute with E4 from the next at 5.602 s. In the other two the final pitched stroke completed the overdue Am7. The earlier labeled mute and clean controls also retained their advances. A trial allowing three fresh pitches before X falsely accepted two of the three new mutes. That trial was discarded. Checks used the captured score targets, input settings and MIDI timing with a 5 ms simulated clock. Live Fishman acceptance and a software Poly comparison are pending.

Isolated Chrome verified first-use off and restoration after reload independently of the post-X option. Full suite on Node 24 passed 1,014 tests with nine skipped.

## Optional three-of-four after a written rake

Implemented for Wait Hex and Poly with a default-off browser preference. With All + Two, the 22:14 Fishman take completed the post-rake chord at 4.894 s with three confirmed pitches instead of waiting for the next stroke at 4.965 s. Final progress remained six of eight. Adding a 60 ms wrong bass G-sharp at 4.720 s to the same input produced one penalty and zero partials. The clean take retained all eight advances; the third take retained seven. The deliberate mute still failed the second Am7; later in that take the option accepted a separate post-X partial. Controller replays used the supplied GP5 and a 5 ms clock. Synthetic Hex/Poly tests cover both Wait modes and excluded cases. Isolated Chrome verified the checkbox is off by default, disabled in Realtime, and restored after reload. Full suite: 1,009 passed, nine skipped.

## Comping follow-up for software MIDI and Realtime — 2026-11-30

Keep the owner's Fishman comparison at All + Two. In the 22:14 UTC take, the bass A2 released at 4.408 s, before the written X at 4.431 s. The post-rake Am7 supplied E4, C4 and G3; the next A2 arrived at 4.965 s. Looking back across X could only recover a historical A2, not a still-held one. In the 22:15:27 take the stalled pre-X upstroke had no fresh required attack. These are different failure modes.

| Behavior | Current scope | What to check next |
| --- | --- | --- |
| Separate a completed pitched chord from its trailing notes before a written X; allow a third verified held tone before X when Two is selected | Wait, Hex and Poly | Test the same normal and deliberately muted strokes with software conversion in standard Poly. Realtime uses playback windows; inspect which beat owns each attack before considering a port. |
| Refresh held evidence when a unique pitch later arrives on its written string; rescue a range-filtered onset from a prompt measured bend on that string | Wait Hex | For Realtime Hex, replay attacks and bends near adjacent beat boundaries with the real playback clock. Standard Poly cannot establish physical string identity from the shared channel. |
| Allow written bend ranges | Wait and Realtime pitch matching | A bend marking on the score defines acceptable pitches. The Hex onset correction above instead interprets incoming MIDI for an ordinary written pitch. |

Candidate for replay only: an optional Wait MIDI tolerance for Hex and Poly could advance a four-pitch chord after a written X on three distinct correct fresh pitches from one stroke, with one pitch unconfirmed. Retain wrong-note feedback and report partial completion separately from full credit. Compare a complete voicing, an omitted bass, a wrong bass substitution and a muted substitution. Missing MIDI and a genuinely omitted note can look identical. Consider an off-by-default, editable localStorage preference after validation. Realtime already progresses on its clock; any scoring change is a separate decision.

## Recover early bends on range-filtered Wait Hex attacks — 2026-11-30

With All + Two and written-range filtering enabled, replay of fvjgfr-002 recovered MIDI 74 to 64 after 2.1 ms and 75 to 64 after 1.1 ms on string 2. Using the recorded settings and a 5 ms controller clock, take 1 improved from seven to eight completed strokes and take 2 from four to five. The clean control retained all eight advances. On the deliberately muted take, an additional partial correction (49 to 55) occurred on the following rake, but neither rake completed Am7. The five cursor advances and one wrong penalty matched the baseline. Channel pitch alone cannot identify playing technique. Realtime would need timing-window tests on actual captures; ordinary Poly channel bends cannot identify a physical string. Suite: 1,004 passed, nine skipped.

## Repeated Wait chord immediately before X — 2026-11-30

Two permits up to three verified ringing tones for this transition. Replayed the supplied GP5 and four Fishman captures using their All + Two settings and a 5 ms simulated clock. The latest normal runs improved from 5 to 6 and 6 to 8 completed strokes. On the second, the upstroke settled at 5.463 s and the subsequent rake advanced the X at 5.577 s. The earlier clean control retained all eight original advances. For the deliberately muted substitution, both versions kept the second Am7 open through the two muted strokes until the pitched attack at 4.626 s. This is one labeled mute control. Physical acceptance remains pending. Regression suite: 1,001 passed, nine skipped.

## Written-string ringing evidence in Wait — 2026-11-30

The Fishman first sent G3 on string 3 for 15 ms, then G3 on written string 4 for 697 ms. Wait now retains the latter as ringing evidence for the unique G3 slot. All six before/after replays used the supplied GP5, recorded settings including All + Two, and a simulated 5 ms clock. The affected normal take completed its second Am7 at 9.219 s, before the rake at 9.343 s, and improved from four to five completed strokes. The clean normal take completed eight on identical advances. The deliberately muted substitution and following rake left the chord open until 4.626 s in both versions. Three earlier controls kept the same advances. No personal captures were added. Suite: 999 passed, 9 skipped. Physical acceptance is pending.

## Fishman comping upstrokes and candidate defaults — 2026-11-30

Three Hex takes of fvjgfr-002 used All extra strings, Two held notes and One at a time / 200 ms. On the second written stroke, take 1 reattacked C4 while A2 and G3 still rang. E4 had released. Take 3 reattacked E4 while A2, G3 and C4 still rang. In both takes other onsets came from omitted strings 1 and 5. The second physical upstroke (fourth written stroke) was spent finishing the overdue second target in both.

Replay using the recorded settings reproduced 5, 8 and 4 completed targets. An in-memory comparison allowed up to Three held notes only before a written X, retaining the existing requirement for identical repeated chords and still-held evidence. Results were 5, 8 and 7. In take 3 the second target settled about 515 ms after the first message, before the first rake's attack at 640 ms. Take 1 still lacked E4 evidence. A muted attack at the expected pitch with the same held evidence remains ambiguous. Before offering broader recognition, compare deliberate muted substitutions and omitted chord tones alongside clean upstrokes.

Candidate first-use settings for Fishman Hex comping are All extra strings and Two held notes. Three is an experiment. One at a time / 200 ms, spike and written-range filters on, written bend ranges on, brief errors on at 30 ms and ±12 bend range describe the tested setup; these captures do not independently establish optimal values for those controls. Future first-use changes must remain user-editable and honor saved localStorage choices, including per-input settings. Standard Poly software conversion supplies pitch without reliable string identity; evaluate it separately before choosing shared defaults. Runtime grading and defaults were not changed in this investigation.

## Wait chord-to-X handoff — 2026-11-30

Two isolated transitions from the owner's first measure of fvjgfr-002 reproduced through MIDI normalization and the Wait controller. The capture contained per-event MIDI tolerances, including One held note. Replay assumed Collect and 200 ms because this report omitted those two settings. Previously #97 (A2 retrigger 28.9 ms after #93) and #251 (extra fifth-string note 17 ms after #247) each consumed a written X. Both now leave the cursor on the X, including the subsequent fifth-string tail at #99. No capture files are included. Regression tests place a separate rake one eighth note later at 112 BPM and verify one advance. Live acceptance remains pending. The earlier incomplete pitched upstrokes require their own evidence and grading decision.

## MIDI capture during dense chords — 2026-11-30

Capture now copies full feedback history only for snapshots, reuses target descriptions and throttles the live counter. Large reports use compact JSON and retain their readable event listing. The starting settings summary and individual events include MIDI tolerance, Wait chord mode and window. The last routed message at the limit gets its outcome and final snapshot.

The isolated Chrome check in `tests/run-midi-capture-browser.cjs` exercises the recorder controls and real Wait session. It compares 1,000 synthetic five-string chords with recording off and on, downloads the full 10,000-message text report, parses its JSON and checks every raw message plus target decisions, release links and a settings change. Physical Fishman playability remains an owner check.

November 30 display wording: Book mode (use score line breaks) appears in Display, the README and Help. The existing saved option uses the same preference value, and Fit to window remains the first-use default.

Book mode preserves authored GP row counts or MusicXML new-system breaks shared by the visible tracks. All layouts use the saved note spacing. The opt-in Parchment patch centers naturally sized rows and expands the score surface for long rows. The host follows native measure bounds on bar changes, including backward jumps. Fit to window is the default and the fallback for ungrouped files.

November 30 browser prototype: actual 20-measure GPX grouping 1/4/4/4/4/3, equal 490 px margins on its opening row, and two-axis playback following at 620 px including loop restart. The same browser test also accepts a local MXL and compares every rendered row start with the imported explicit breaks.

November 30 MusicXML playback check: Chrome opened the Recuerdos de la Alhambra guitar tab MXL at a 390 px viewport with Roomy spacing. Playback panned at measures 2 and 4 and returned left and moved down at measure 3. Loops 1–4 and 2–4 restored the starting horizontal and vertical offsets. Keep the same left alignment when a follow-up cursor reveal revisits the first measure on a line. Each of the first four measures exceeded the 344 px score pane, so some beats passed its right edge while the view held steady within the measure.

November 29 browser follow-up: the original 0.75/1/1.5 spacing presets produced identical five-measure rows on the mixed eighth/quarter-note fixture. Compact now reduces engraving padding and rhythmic spacing ratio. With forces of 0.55/1/1.85, isolated Chrome at 1280 pixels fits six/five/three measures on the first row. Four authored measures still fill each row in file layout. Normal preserves the bundled default. The preference and host tests cover restoration and rerendering. Visual comfort on the owner’s scores remains a local check.

The November 29 score layout selector remembers Fit to window, Single line or Use file’s line breaks. Single line uses native OffScreen follow at measure boundaries. Check reading comfort on a narrow screen and during loop restarts.

## Side-by-side practice with the Arirang score, November 29, 2026

**View** beside **Scores** offers Notation, PDF and Side by side when a companion is attached. The divider previews its position during a drag and commits the new pane widths on release. The companion's footer zoom slider works in either PDF layout. Notation keeps the Display menu zoom. Existing users start with their old zoom value in both controls. Grading, loop playback and the recording clock continue to use one practice session.

Isolated desktop Chrome at 3440 × 1440 opened the owner's Arirang folder export with its Guitar Pro score, 145 printed boxes and 236 sync points. It reconnected the Yenne Lee MP4. The benchmark played the same passage across the first PDF page turn twice per layout, eight seconds per run, at 100% zoom. Chrome reported zero dropped video frames in all six runs. The 95th-percentile animation frame interval was 8.5 ms in each run. At the end of the passage, the PDF canvas pixel buffers occupied about 17.4 MiB in split view and 47.5 MiB in PDF-only view. These figures measure PDF canvas pixels only.

Dragging and releasing the divider during a separate four-second playback sample produced an 83 ms longest animation interval and zero dropped video frames. Switching views during playback kept the video advancing. Both panes showed retained missed notes and loop shading. With notation at 100% and the PDF at 200%, the recording loop crossed the page boundary from measure 28 into 29 and returned to 28. Reproduce with `node tests/run-split-view-performance.cjs "<Arirang folder export>" "<matching MP4>"` using the project's Playwright setup.

The companion browser suite checks the view menu at 320–1280 px, divider dragging and keyboard limits, independent zoom values, and horizontal beat following inside an oversized measure in both PDF layouts. With Auto-scroll off it checks that horizontal and vertical browsing positions hold through playback. The standalone PDF + recording browser suite also passed. The Node suite passed 994 tests with nine optional skips. Physical Fishman response and the owner's usual monitor and browser zoom remain local acceptance checks.

## Combine selected PDF passages, November 29, 2026

Both marking editors support **Select multiple areas**. Rectangles stay visible while browsing and can be undone before scanning. The combined preview numbers passages in page order and uses drawing order within each page. Corrections update the rest of the song from one starting measure. Cancel discards the draft and Use area boxes saves the reviewed markings together.

Isolated Chrome checked a two-page selection drawn in reverse page order, undo, overlap handling, correction controls, saved-number conflicts, score overflow, cancellation and reopening the accepted markings. In PDF + recording, selecting the first and fifth bars of one page produced two consecutive measures for tapping.

## Detect measures in a selected PDF area, November 29, 2026

**Mark measures → Find in selected area** scans one dragged rectangle on the current printed page. Each selection has its own review and first measure number. Accepting advances the measure selector for the next passage. The reviewer prevents assigning an area over an existing measure number. The same tool serves companion PDFs and PDF + recording. For a new PDF-only excerpt, clear **Find measure boxes on open** before opening the file.

The Chrome fixture places a narrow exercise beside a longer staff, with a caption and another system farther down the page. The checks cover blank selections, narrow-area detection at the original printed position, cancellation, adding two passages on one page, continuing on another page and protecting a previously mapped measure.

In a new PDF + recording session, selecting the first bar of a five-bar exercise produced one marked box and one available measure for tapping. Both PDF browser suites passed. The Node suite passed 994 tests with nine skips.

## Companion PDF Auto-scroll and chord diagrams, November 29, 2026

The old companion scroll margin stopped growing at 80 CSS pixels. The Standard setting now reserves 15% of the rendered page width above the measure when space allows. Compact uses 6% and Extra uses 24%. The choice takes effect at the current measure with Auto-scroll on and persists for this PDF in this browser. The margin uses the existing printed page and leaves the saved measure boxes and beat strips in place.

Isolated Chrome opened the original *All of Me* Guitar Pro score and TAB PDF. At an 800-pixel reading width, Reset left 120 pixels above the first box. The C/E, C6 and E7 names and their full diagrams were visible. A 1045-pixel reading width left 157 pixels. The exact layout on the owner's monitor remains a local visual check.

Chrome regression checks covered all three settings, a short reading pane, manual scrolling with Auto-scroll off, reopening two PDF editions with the same filename, and standalone PDF + recording playback.

## Recording size and duration limits removed, November 29, 2026

Auto-sync can search a whole recording or a selected range regardless of its file size or duration. Large direct links download to a browser Blob, which the same decoder reads in blocks. The optional lesson sender transfer still checks the received byte count against the announced size. Local waveforms, PDF timing comparisons and pin refinement can work on longer files. Timing maps and profiles accept timestamps past 24 hours. YouTube’s embedded player supplies playback and manual timing. Auto-sync requires a readable recording of the performance.

In isolated Chrome the complete 340 MiB *All of Me* recording returned the same 31 selected visits through the local file picker and a direct HTTP URL. The audio-sync browser regression built a waveform and searched the full padded 340 MiB fixture. It also placed the known final take after minute 46 in a longer recording. The Node suite passed 994 tests with nine optional fixture skips, including a 27-hour profile round trip for local, URL and YouTube sources. The PDF recording and lesson import browser regressions passed.

## Large local videos in ranged Auto-sync, November 29, 2026

The initial range implementation checked the size of the entire file before decoding. A range search on a large local file now reads the selected audio packets, resamples short blocks, and uses the library's chunked file identification. Smaller files and direct-link analysis keep their existing decoder.

An isolated Chrome session opened the 356,573,195-byte *All of Me* MP4 (16:20) with its matching GP score. The playhead marked 0:01–1:01. Auto-sync selected 29 measure visits spanning 1.00–51.79 seconds. The test rejected any attempt to read the whole video into one array. This verifies the reported file and range. The detected musical timing has not been checked by ear. The Node suite passed 993 tests with nine optional fixture skips.

The repeatable Chrome regression uses a padded 340 MiB WAV with known notes. It checks the whole-file message, selects the correct take by its original timestamps and compares the decoded waveform to the original samples across an eight-second render boundary.

## Optional recording range for Auto-sync, November 28, 2026

Media Sync accepts a start mark, an end mark, or both from the current recording playhead. The analyzer searches inside the marks and timestamps its matches on the full recording. Changing the marks clears the current search suggestions. The existing alignment stays available until a new result is applied.

In isolated Chrome, the Arirang folder export reopened with its original MP4. The playhead set a range of 5.53–26.71 seconds. Continuous Auto-sync proposed 12 measure visits between 7.37 and 26.19 seconds, with every within-measure anchor inside the range. This checks the search limits and timestamp conversion. The repeated-phrase browser fixture separately verified known musical boundaries near 12 and 16 seconds with a competing performance elsewhere in the file. It also checked a reversed range, preserving the prior alignment after searching silence, and resetting the range when loading another source. The Node suite passed 993 tests with nine optional fixture skips.

## Realtime recording count-in correction, November 28, 2026

The owner closed the full issue list after reviewing the fixes and browser checks. Items 6 and 7 were skipped. Wait advances to the next musical target, and **Fill gaps with standard sync points** remains available in Edit sync for continuous performances.

The Arirang folder export reproduced the slow count with its original GPX, saved 236-point alignment and matching local video. The opening 0.1875 of a measure takes 1.386 seconds in the recording. Extending that interval to four beats produced a 7.39-second count. Chrome measured playback starting 7.69 seconds after Play. With the correction the four clicks were spaced 577 ms apart at the written 104 BPM and the video started after 2.53 seconds. All four transients were measured at the browser audio output.

Realtime recording clicks previously used the synth master volume, so muting the synth also silenced the count. The recording and metronome volume controls now set the click level for that source. The full-recording Chrome regression checks each click with the synth muted and verifies both ordinary mapped tempo and the written-tempo fallback. Speaker output on the owner's system remains a listening check.

## Companion score switch and synced practice, November 28, 2026

The companion PDF switches to notation and back from one button beside Scores. Isolated Chrome checked both directions at 320, 390, 800 and 1280 CSS pixels, including keyboard activation. The previous overlay could cover the music.

The previous recording transport reproduced the Realtime Pause report on *The Life of a Fool*. Pausing in measure 17 cleared 72 accumulated misses. The updated transport retained all 72 through Pause and Resume with the same score and original timing. The recording playhead is retained during the native beat seek, and the provider's acknowledgement of Pause no longer issues a second native Pause. The sync-practice browser test also exercises earned correct notes and retained staff color in synth and recording practice.

Practice now remembers count-in on Play or Resume (on by default) and count-in when Realtime music follows a recording break (off by default). The Realtime click follows the local timing and speed. The explanation browser test exercises one count on the downbeat with both options enabled, a resumed partial passage with Play count disabled, two consecutive explanations leading to one count, existing loop counts and Wait progression.

The Node suite passed 992 tests with nine optional fixture skips. The PDF companion, sync practice, full recording, explanation and lesson import browser checks used isolated Chrome profiles. Audible count-in feel and Fishman input remain owner checks.

The supplied original timing for TrueFire lesson 32682 contains three standard anchors. Measure 1 starts at 10.410579 seconds, measure 64 at 147.833399, and the score ends at 149.986548. Standard sync interpolates all 64 measures. An isolated Chrome session received the downloaded GP5 and those anchors through the lesson receiver. A different local video supplied the clock and left-side video layout. At 1440 × 900 and 3840 × 1600 the native cursor stayed visible at sampled measures 15–18, 20, 24, 28 and 32. Both layouts scrolled during playback. The owner's streamed video, monitor settings, physical input and an alternate Auto-sync analysis remain separate checks. [Original lesson timing](https://d2xkd1fof6iiv9.cloudfront.net/soundslice/slices/961/32682_sync.json)

## Image-only companion PDF beat anchors, November 27, 2026

The reader uses the existing staff raster detector when a page exposes no text. Filled noteheads at stem tips supply an anchor when later heads corroborate it in the first measure of a five-line staff. The original image-only Arirang PDF is the test case. Raster inspection returned candidates in 36 of 40 systems. Chrome verified opening measures 1, 4, 7 and 11, and retained the regular measure box alignment on measure 2. The full Node suite passed. The full measure box still provides highlighting and seeking.

## Auto-sync editor stays open, November 27, 2026

Automatic application keeps Media Sync open, with grading paused until Finish editing. Timing that still needs review stays in the draft editor.

## Reference-only standalone PDF recordings, November 27, 2026

PDF + recording saves its PDF, timing, and optional browser file handle. The library automatically removes the old media copies belonging to PDF entries the next time it opens. The original file remains on disk. A renamed or moved file can be reselected and matched by content. A browser that supplies no handle asks for the recording again on reopen. Chrome verified the legacy cleanup, a saved file handle, and reopening and reconnecting without a media copy. The full Node suite passed.

## Bulk standalone PDF tap corrections, November 27, 2026

Shift or clear taps supports reassignment of a printed measure range across all passes while retaining timestamps. Clear all taps confirms removal of anchors and reviewed timing for the open pair. PDF measure boxes stay available. Chrome verified shifting a repeat tap, canceling a clear, and clearing all taps while preserving the boxes. The timing test covers repeated passes, unchanged timestamps, and rejection of an unmapped destination.

## Standalone PDF recording workflow, November 27, 2026

A repeat boundary records both the final measure of the first pass and the first measure of the repeat at the playhead. Save to Library stores the pair on this device. Back to trainer keeps the PDF and recording visible with sync controls hidden, and Edit sync restores the controls. Closing practice pauses playback and retains the loaded pair in the page. Library backups retain the PDF and timing for reconnecting the local recording. Chrome verified the repeat control, continued playback after hiding sync controls, and library reopening after clearing the temporary file-pair timing. Unit checks covered shared-timestamp repeat intervals and backup validation.

## Mixed-duration companion PDF chords, November 27, 2026

The active and historical strips use the shortest sounding beat at a shared onset. The next sounding onset takes over from any sustaining voice. The existing chord grade supplies one historical strip, with red for any error or miss. A regression covers Realtime and Wait, an overlapping rest, one retained red chord result, and the end of a sustained voice. The full Node suite and local Chrome companion PDF suite passed. At 100% zoom, the Arirang TAB capture showed the shorter opening strip in measure 11.

## Companion PDF beat guide, November 27, 2026

The companion PDF projects alphaTab playback events onto the mapped printed visit. The active strip is 14 px high. Staff feedback controls its live colors and retained grading marks. Recognized printed first notes inset the strip, and auto-scroll reserves up to 80 px above the measure.

Chrome exercised the Arirang MIDI and eight-page TAB PDF. Measures 1 and 11 aligned to the first printed note, and measure 11 had about 80 px of headroom at 100% zoom in the desktop pane. The Chrome capture showed its high fingerings and triplet markings fully visible. The generated PDF used the full-box fallback. Browser checks also covered the mapped repeat and loop Reset. Automated grading checks covered held-note color priority and release, a partial Realtime chord, a Wait correction, and clearing results on repeat, loop restart, and Staff toggle. Physical Fishman input is pending.

## Stable v1.1.0, November 25, 2026

The owner approved v1.1.0 for GitHub and the hosted trainer. The release adds PDF practice, MIDI file import, recording Auto-sync, keyboard feedback, loop speed training and library attachment recovery. The release check passed 984 Node tests with nine skipped. Physical MIDI response remains an owner check. [Release notes](releases/v1.1.0.md)

## Instrument settings popup, November 25, 2026

The × beside the instrument selector closes settings and returns focus to the gear. Chrome checks covered the fretboard and keyboard at desktop and phone widths, including pointer and keyboard dismissal.

## Black-key note labels, November 25, 2026

Active black keys on the practice keyboard show their pitch and feedback symbol in dark text on a white background. In Chrome, expected F#3, correct G#3, wrong A#3 and held C#4 had separate labels at desktop widths. Narrow panels displayed all four names in the existing feedback strip. All 88 keys fit at each of the four tested widths.

## Companion PDF repeats and endings, November 25, 2026

Scores → PDF → Map repeats and endings links a run of playback visits to consecutive printed measures or leaves the selected visits unmapped. Native written-measure order remains the default. After clicking a box shared by multiple eligible visits, Score visit lets the player choose a pass. Repeat edits follow the same per-score, per-PDF storage and library backup workflow as measure boxes.

In disposable Chrome sessions, the Arirang MIDI and eight-page TAB PDF yielded 145 boxes. Linking visits 41–48 to printed measures 33–40 made playback jump from 40 to 33. Both passes of measure 33 were selectable. Reset with a loop on visits 41–48 revealed printed measure 33 and shaded boxes outside that passage. Reopening the saved library entry restored the pass choices, and importing its backup in a fresh session reproduced the full mapping, including an unmapped visit. The standalone PDF + recording check also passed. The Node suite passed 984 tests with nine skipped.

## Library recording restoration and whole-score PDF review, November 25, 2026

Save to Library now saves the recording and its usable sync profiles in the same transaction as a new or updated score. The active profile is selected on reopening. Disposable Chrome restored unsaved point edits after a resave, recovered identical bytes under a different filename, rejected different bytes with the original name and size, and reopened a replacement URL with its original points. The file-input fallback reopened from device storage. The audio-sync browser check saved both a reviewed plan and its continuous points and verified that saving retained the decoded audio used for refinement.

Full-score scans now open a scrollable overview with optional page correction and one acceptance action. An Arirang MIDI and its eight-page TAB PDF produced 145 boxes in the preview and in the applied mapping at desktop and phone widths. Removing a proposed measure shifted the next page while a later page with an explicit start retained its numbering. Cancel discarded those edits. Existing single-page correction, missing-media recovery and PDF library backup also passed in disposable Chrome. The Node suite passed 983 tests with nine skipped.

## Roadmap verification, November 24, 2026

Continuous Auto-sync on the original Arirang MP4 found the D-major chord attack at 355.00 seconds and its fade at 359.28. The MIDI places it inside measure 181, followed by measure 182 without a new attack. The original MIDI selection for measure 178 started at 355.40, already in that chord. Searching the ordered pitches before the chord placed measures 180 and 181 at 349.02 and 351.38 seconds. The same note attacks in the GPX alignment project to 349.08 and 351.43 seconds. These timings are comparisons with another alignment, not independently labeled downbeats. The previous 178 candidate remains available and unselected. The other 115 existing MIDI selections and their anchors, and all 148 GPX selections and anchors, retained their times. Measure 179 has an off-downbeat first attack, and the final empty measure has no independent audio boundary.

The keyboard formerly scrolled a strip with a minimum 30px white key. Disposable Chrome with the Arirang MIDI showed all 52 white and 36 black keys, A0 through C8, at 390, 700, 1000 and 1440 CSS pixels. Scroll width equaled visible width at all four sizes.

Repeating Continuous Auto-sync on the same MP4 with the PDF detached produced identical MIDI downbeats and interior timing. The GPX with its repeat order produced 148 matched visits out of 180, including the final written measure 145. The MIDI import's final four bars had 8, 12, 5 and 0 new practice attacks respectively. The GPX final bar had one. The analyzer reads the selected digital track's pitches and score timing independently of printed boxes.

With the Arirang MIDI, marked TAB PDF and performance MP4, the last audio match was MIDI measure 178 of 182. The old Fill gaps command rejected both ordinary and Continuous results. Disposable Chrome sessions now produced 115 and 193 standard points respectively, preserving all 90 and 171 matched downbeats and interior anchors exactly. In Continuous mode the release of measure 78 and the downbeat of 86 coincided at 2:32.30. Conversion kept the downbeat and identified measures 79–85 for listening. Both modes estimated the score end at 5:58.245. These are interpolated or estimated times, with no independent performance reference for those bars. Restoring timed measures, switching back and finishing the edit returned to the PDF with all 145 markings.

Forget markings was checked with both Arirang editions mapped in one disposable browser. Cancel preserved both mappings. Confirming on the library-saved TAB pair cleared its 145 boxes, reopened the editor at measure 1, and left the saved PDF attached. Reopening the original PDF restored its 145 boxes. Both PDFs also passed the Realtime keyboard check for D2 correct, A3 expected and A♯3 wrong.

Disposable Chrome sessions opened the Arirang MIDI with the six-page original and eight-page TAB PDF. In Wait mode the keyboard outlined D2 and A3. Synthetic MIDI D2 earned a green check while A3 stayed expected. A♯3 showed a red cross until release. Playing A3 completed the chord and advanced the target to F♯3, with two correct and one wrong attack recorded. Reload restored Keyboard, and selecting Fretboard restored the neck. This check used synthetic MIDI input.

Companion PDF reading now uses the full score pane. Scores → PDF provides page selection, notation switching, note navigation after a box click, and entry to marking. Done marking and accepting a whole-score scan return to reading. Isolated Chrome checks cover both transitions, score and loop Reset, note seeking, library reopening and the separate PDF + recording room.

Companion PDF navigation was checked in separate Chrome sessions with the Arirang MIDI and both the six-page original and eight-page TAB PDF. After browsing to the last page with the playhead already at its destination, Reset revealed measure 1 or the loop start at measure 40. With auto-scroll off, the last page stayed visible. Temporarily removing the first score visit while retaining its printed box produced the unlinked-measure message. Restoring the visit allowed a click from measure 2 back to measure 1.

Isolated Chrome reran library backup/merge, companion PDF recovery and missing-recording reconnection. Both the saved markings and original timing came back. The audio-sync browser check also exercised repeat selection, gaps, alternate starts and Undo. The targeted audio, tie-boundary and PDF-spacing suite passed 61 checks with three optional skips.

Fresh blind runs used the original local scores and videos. On *Devil Inside*, the selected passages began at 1:11.64, 3:20.28 and 6:04.36. The verse labeled 4:34 had no selected measures. On *Arirang*, Continuous music and Fill gaps mapped the second pass of measures 69–72 between 175.314 and 182.227 seconds. The interpolated starts for measures 70, 71 and 72 were 177.042, 178.771 and 180.499 seconds. Three earlier audio alignments gave ranges of 177.12–177.44, 178.80–178.88 and 180.24–180.32 seconds respectively. These comparisons establish coverage and highlight possible interior drift. They do not establish exact performed downbeats or physical MIDI response.

The *Devil Inside* GPX explicitly labels its intro with both 1:11 and 3:20, the verse with 4:34 and the outro with 6:04. A separate four-bar pitch comparison searched 70–73, 199–202 and 270–278 seconds around those first three cues. It sampled the expected pitch class at 20% and 60% of each written note across tempo multipliers from 0.625 to 1.5. Its best starts were 71.64, 200.28 and 274.56 seconds. The mean pitch-feature values were 0.559, 0.646 and 0.452. The verse result is a timing suggestion informed by the printed cue and has no independent downbeat reference. The public Auto-sync output still leaves it open.

The owner retired exact-string/fret grading from the roadmap. Both input modes continue to grade pitch.

## Track sounds and responsive More menu, November 24, 2026

Audio offers the bundled melodic presets grouped by instrument family. The host sends the selected bank and program to the synth for both channels, including later program changes. Choosing Score instrument restores each original event. Selections follow the lifetime of the track's mute and volume settings. More exposes Tempo and Loop when the toolbar collapses. The isolated Chrome regression exercises both layouts and the native synth path. Listening through the owner's audio setup remains a manual check.

## Library attachments, November 24, 2026

Save to Library captures the currently attached companion PDF and links the selected recording. IndexedDB schema 3 stores PDF blobs by SHA-256, with independent boxes for each score. Local recordings use a read-only file handle where supported and metadata for reconnecting. Save profile remains the action for edited media timing. Library backup version 4 carries the PDF bytes, box mappings, recording references and saved profiles. File handles stay local.

The isolated Chrome exercise saves a two-page PDF with a MIDI score and a linked WAV, edits a barline, reopens the score, removes the WAV, and checks the saved timing. Importing in a fresh browser context restores the marked PDF, prompts to reconnect the recording, and recovers the original sync points after it is selected. The automated picker supplies a real browser file handle. The operating system's picker and permission prompts still need owner acceptance.

## Whole-score PDF detection and the Scores menu, November 24, 2026

Both marking editors offer Find boxes in score, with single-page detection for targeted repairs. Use score boxes saves the remaining proposals together and preserves hand-marked boxes. Use page boxes accepts the current page and opens the next detected page. Blank pages are reported and consume no measure numbers. Cancel discards the remaining proposals.

In isolated Chrome the original Arirang PDF yielded 28, 29, 20, 14, 32 and 22 boxes across its six pages. The TAB edition yielded 23, 23, 17, 14, 10, 19, 22 and 17 across eight pages. Both restored 145 mappings after reopening. The two-page companion test covers starting from page two, preserving a hand-drawn measure, advancing numbering and accepting the whole score.

The Scores action row keeps Open File and Save to Library visible. PDF groups attachment, standalone recording, returning to an attached PDF and printing. Library tools groups backup and merge import. Browser checks cover desktop row count, narrow-screen menus, keyboard dismissal and the backup round trip.

The first placement check only required the dropdown to stay on screen. Chrome could satisfy it with the PDF list at viewport coordinates (0, 4) while its button was at (965, 130). The toolbar now measures the triggering button when each popover opens and on resize or scroll. The browser regression checks both menus against their own button edges on desktop and phone.

## Steady accompaniment in PDF tap review, November 24, 2026

With taps at Easy Guitar FYLT M94 and M98, the bass attacks suggested for M95/M96 fell about 0.46–0.48 s after the evenly spaced starts, roughly a quarter of a bar. Both the practice and playalong entries showed the same error. In Acoustic Guitar FWYS M9–M13, the suggested M10–M12 attacks were 0.21–0.23 s after even spacing, roughly an eighth of a bar. Both bass envelopes repeated at the half-bar and whole-bar periods implied by the taps. That repetition was weak on Single-Note Rhythmic Ideas M25–M28.

The reviewer keeps the even starts when a neighboring pair shows a nearly constant displacement and the local bass rhythm supports the tapped tempo. It searches within 5% of that tempo using the same period for both repetition checks. The comparison takes only the recording, tap times and bar count. Interior reference times are used to evaluate the predictions afterward. With reference endpoint taps rounded to milliseconds, Easy Guitar M95/M96 went from 422/368 ms absolute error to 54/88 ms. Acoustic Guitar M10–M12 went from 223/241/219 ms to 10/30/10 ms. Single-Note M26/M27 retained their 187/76 ms results.

The before-and-after Chrome replay checked all 200 saved entries against revision `c485c4b`. The 198 entries with continuous test passages supplied 3,167 withheld starts. Exactly seven recommendations changed (five printed measures across three recordings), all closer to the reference. All 2,802 starts already within 100 ms using even spacing stayed in place. Thirteen of the remaining 14 audio moves improved timing. Octave Shapes M10 still worsened by 22 ms. With simulated ±120 ms tap offsets, only the same seven recommendations changed and all seven improved. Across 368 deliberately break-spanning starts (370 with offset taps), the recommendations matched the prior revision. The standard workflow still requires a marked end and restart around a spoken break.

Additional tests on 34 recordings used three-, five- and six-bar passages. They also protected later offbeat accents in the Acoustic Guitar playalong around M89–M94. Every recommendation changed by this check improved on the archived timing in those tests. Stop tuning against isolated small errors on this archive. Revisit the reviewer if an independent performance exposes an audible, recurring issue.

## PDF tap review on Chord Scale 7, November 24, 2026

In the saved recording, M9 starts at 44.203 s, M10 at 46.937 s, M11 at 49.907 s, M12 at 52.871 s and M13 at 63.295 s. Measuring from M9 to M13 spreads the unusually long M12 across four bars. The old reviewer assigned the bass attacks at 49.916 and 54.296 s to M10 and M11. The first of those attacks agrees with the reference for M11. The recording has an earlier bass attack around 47.02 s and another around 52.82 s, consistent with a faster pulse from the start tap.

The worker checks for an intervening bass attack halfway from the tap to the proposed start and a strong continuation one more such interval later. It checks either end of the tapped passage. When both interpretations fit it holds back the two suggested changes and the reviewer prompts for an additional tap. Full audio estimates remain available for listening. With just M9 and M13 tapped, even spacing puts M10/M11 2039/3842 ms late. In a second test, a tap at the reference start of M12 reduced those errors to 155/74 ms. The app received only the recording and the taps for each run.

On the original 18 recordings plus 13 additional saved recordings, the standard four-bar comparison changed only those two starts across 613 interior measures. All eight earlier improvements remained, including M26/M27 on Single-Note Rhythmic Ideas. Simulated tap offsets of ±120 ms also changed only those two Chord Scale 7 starts relative to the previous version. Three-, five- and six-bar tap spacing on the same recordings produced identical old and new recommendations. Isolated Chrome checked the Chord Scale 7 message with its video and a generated PDF layout, and the M26/M27 recommendations with the publisher PDF and video. Synthetic regression fixtures cover both tap directions and isolated competing accents.

The wider replay inspected all 200 archived entries and ran the old and new workers' estimation code on identical locally decoded samples using only passage endpoint times and measure count. Of these, 198 had eligible continuous passages, one had only a deliberately unmarked break trial and one had no eligible interval. Across 3,167 continuous interior starts, only Chord Scale 7 M10/M11 changed, both with rounded reference endpoints and with simulated ±120 ms tap offsets. All available raw audio estimates matched the previous version. Across 368 deliberately break-spanning starts (370 with offset taps), recommendations also matched the previous version.

With rounded endpoints, the new reviewer recommended 21 moves on continuous passages. Thirteen were closer to the archived reference and eight were farther away. Seven of those eight had started within 100 ms using even spacing. Those errors also occurred in the previous version, on the two Easy Guitar FYLT recordings at M95/M96 and the Acoustic Guitar FWYS playalong at M10–M12. The eighth was Octave Shapes M10, where absolute error grew by 22 ms. References include both original timing and reviewed draft timing.

## PDF-only audio timing review on Single-Note Rhythmic Ideas, November 24, 2026

### Follow-up on keeping even spacing

The PDF reviewer recommends a move only when neighboring interior measures have strong bass attacks supporting similar shifts and their evenly spaced times lack a strong accent. A single isolated accent proved misleading in Connecting Intervals. Testing the rule on seven other recordings and then ten more included Low Bass Note, Connecting Intervals, Right Hand Technique, Shuffle in E, Chord Scales, Quartal Harmony and other exercises. References include reviewed draft timing as well as original timing. The test used two rounded reference endpoint taps per passage, usually four measures apart. Interior timing was withheld and the estimator received only audio, tap times and a measure count. No playable score was loaded.

Across 344 interior starts on 18 recordings, the reviewer suggested 10 moves. Eight reduced the absolute timing error. All 265 starts initially within 100 ms kept even spacing. On Single-Note Rhythmic Ideas, M15 stayed 6 ms late and M26/M27 improved to 187/76 ms absolute error. On the 17 additional recordings, six of eight changes improved timing. Chord Scale 5 M10/M11 improved from 477/216 ms to 6/3 ms. Chord Scale 7 M10/M11 worsened from 2039/3842 ms to 2979/4389 ms. The reviewer keeps all audio estimates available for manual comparison.

With synthetic tap offsets of ±120 ms, 9 of 11 moves improved timing and all 226 starts originally within 100 ms stayed in place. The rule no longer recommended moving M26 and M27 in this trial. Nineteen explicitly marked breaks stayed unmapped, including the 116-second Right Hand Technique breakdown. Deliberately spanning short unmarked breaks left 18 of 24 even estimates inside annotated gaps. The rule suggested zero changes there. Users should tap both sides of a spoken break.

Reproduce with `node tools/experiments/benchmark-pdf-spacing.mjs full.json path/to/id.pcm [...]` using local 11025 Hz float32 mono recordings, with optional `--offset-taps` before the baseline path. The generated Chrome fixture exercises both listening choices, mixed suggestions, tap preservation, persistence and restore.

### Original comparison

Isolated Chrome opened the publisher’s three-page PDF and the cached demonstration video for TrueFire lesson 101209. The room received only the PDF, recording, and sparse endpoint taps rounded to milliseconds. Controlled taps used the verified reference’s endpoints to isolate estimation error. The six test ranges were M1–5, 5–8, 9–13, 13–16, 25–28 and 29–32, each within one continuous printed example. All 14 interior times were withheld from analysis. The browser saved predictions before the test compared them with the archived timing. No GPX or MIDI was opened in the room. To reproduce the numerical experiment, run `tools/experiments/benchmark-pdf-taps.mjs` with the recording’s 11025 Hz mono float32 PCM and the private baseline JSON.

Audio improved 3 of 14 starts. Median absolute error went from 65 ms with interpolation to 400 ms with audio. In the chord example, M26 and M27 improved from 449 and 544 ms to 187 and 76 ms. In the syncopated example, M15 went from 6 ms late to 1285 ms early. A development check limiting shifts to 125 ms still worsened median error to 71 ms. An exploratory four-beat pulse model improved median error to 56 ms but increased mean and worst error. Neither variant is part of the app. The audio comparison is optional per passage and requires a separate action to change the active timing.

The printed staff-system counts were 2/2/2/2, 2/2/2/2/2/2 and 2/2/4/2/2. The browser reproduced all 32 boxes. All stayed within the score area, clear of the photo banners, title and copyright footers. Inspection covers this publication and these pages. Chrome checks also covered listening, applying, reopening and restoring on the original Arirang pair and a generated WAV. The Practice menu and PDF recording room explain the playable-score requirement for scoring and Wait mode.

## Continuous PDF scrolling and Arirang tap experiment, November 24, 2026

Both PDF workflows scroll across page boundaries. The score pane has a Show PDF button after Show notation. Chrome checks covered switching back, marking on a scrolled-to page, seeking and loop shading, playback crossing pages, and manual browsing with follow disabled. The original six-page Arirang PDF and MP4 also exercised saved auto-scroll off/on, sparse taps, correction and looping without a playable score.

The offline experiment in `tools/experiments/pdf-tap-audio.py` takes mono float32 PCM at 11025 Hz. Approximate downbeat references for measures 1–17 come from the printed bass line and corresponding bass attacks in the recording. Each trial gives the estimator just two endpoint times and a measure count. These controlled taps simulate a user tapping the boundaries. The references have not been independently verified by a musician.

| Pinned measures | Held-out starts | Largest absolute error, even spacing | Nearby attack | Sequence of attacks |
| --- | --- | ---: | ---: | ---: |
| 1 and 5 | 2–4 | 0.57 s | 0.05 s | 0.05 s |
| 5 and 9 | 6–8, including the slowdown | 2.32 s | 2.45 s | 0.04 s |
| 8 and 10 | 9, after the hold | 1.49 s | 1.93 s | <0.01 s |
| 10 and 14 | 11–13 | 0.10 s | 0.02 s | 0.02 s |
| 14 and 17 | 15–16 | 0.15 s | 0.02 s | 0.02 s |

The sequence search rewards bass and broadband attacks and allows uneven bar lengths. Holding out the whole interior from measures 1–9 gave a worst error of about 0.05 s. Moving the M5 tap 0.18 s late and the M9 tap 0.18 s early gave a worst interior error of 0.04 s. Widening the pins to measures 1–17 increased the worst error to 0.78 s. This is a single performance with prominent bass downbeats. The experiment runs outside the app. The shipped tap editor still interpolates.

## PDF measure detection and navigation, November 24, 2026

Standalone realtime check: an isolated Chrome session opened the original six-page Arirang PDF through the main file picker and selected the 375.30-second MP4. It found 145 measure boxes. No playable score was loaded. Test taps at 1.36 and 7.98 seconds for measures 1 and 3 estimated measure 2 at 4.67. Pinning it and changing the pin to 4.80 moved its seek target. A measure 2 loop returned to that point during playback, including after a speed change from 50% to 150%. Reopening the pair restored the taps. The chosen points exercise the editor and transport. They are not an independently verified transcription of the performance. The generated PDF/WAV fixture exercises the same workflow with audio only.

Follow-up on the notation-only Arirang: on pages 1, 3 and 5 the side of stacked meter digits following a double bar passed the vertical-line test. On the last line of page 6 a tie joined both sides of a genuine bar. The detector now compares ink widths between staff lines near a preceding bar and accepts a brief crossing on an otherwise straight stroke. The final Chrome comparison added one division and removed the three extras. All other divisions matched the earlier run. The original now has 145 boxes with the expected count on every staff line. The Arirang TAB edition's 145 rectangles and Bernie Song's 128 rectangles matched the saved geometry exactly across all pages.

The editor now lets the player move a shared edge within its two boxes, before or after accepting a page. A Chrome regression moved a proposed divider by keyboard, dragged a saved divider past its limit and verified the clamped position after reattachment. It also checked that an explicit page replacement could not take a measure assigned to another page.

The detector ran in Chrome on all 25 local pages. Compared by printed staff system, the eight-page Arirang notation/TAB PDF matched all 145 expected box counts. The eleven-page TrueFire Bernie Song matched all 128. The six-page notation-only Arirang produced 147 boxes for 145 written measures. Three systems had one extra division each and the final system had one missing division. Counts check the divisions per system. They do not establish the exact pixel placement of every boundary.

In the trainer, Chrome accepted the opening page and sought to measure 3 with each of the original Arirang PDF + GPX, the Arirang TAB PDF + MIDI, and Bernie Song PDF + GP5. An independent two-page browser regression covers manual drawing, detection, splitting and rejoining a box, persistence, note seeking, page turns during playback and loop shading. Physical MIDI and owner review of box comfort at practice zoom remain open.

## Local PDF companions and MIDI

An isolated Chrome check opened the eleven-page Bernie Song PDF with its matching TrueFire GP5. Marked boxes kept their normalized positions at 150% zoom and after resizing. Playback returned from the second measure to the first using the normal Loop menu. Reopening identical files restored boxes. A different companion started with its own empty mapping. The local Arirang GPX loaded with 180 playback visits and Drop D tuning.

A Standard MIDI File imported with 11 playback measures, 44 targets, preserved source bytes and no string tuning. Wait displayed F4 beside the PDF and credited a simulated MIDI F4 attack. A notation-only MusicXML also supplied pitch targets without string tuning. The generated two-page regression in `tests/run-pdf-companion-browser.cjs` also checks automatic page turns and reattachment.

With the Arirang GPX, the six-page original highlighted the second measure on its notation staff. The eight-page Soundslice print highlighted notation and TAB together. Both showed D2 + A3 at the start of that measure, and reattaching the original restored its own boxes. The matching MIDI also followed the first two marked measures with the Soundslice PDF. Its conversion yielded 182 linear bars and 1,695 practice targets, compared with 145 written GPX bars, 180 playback visits and 1,694 targets. Both had 180 visits with attacks. The first difference in the sequence of pitch groups per visit was visit 74. A MIDI export and a repeat-aware GPX can therefore require different box assignments even for the same print. These were isolated browser checks of the opening, not a full manual mapping of the piece. Physical MIDI acceptance remains open.

An optional local comparison in the standard editor now retains current timing until the user applies a choice. Browser checks cover capability discovery, unchecked defaults, audition and a one-step undo. On Connecting Intervals the comparison moved measure 21 from 520.553 to 520.802 seconds against a published start of 520.838, preserving every other point. Audible owner acceptance is pending.

## Refining standard points after Fill gaps

The standard editor accepts a first and a later blue marker. The second click refines the existing points inside that recording interval using the selected practice track. One Undo restores the whole edit. Draft passage refinement keeps its two measure dropdowns, now above the take list.

An isolated Chrome check loaded the owner's local Arirang GPX and video, ran continuous Auto-sync and converted the result with Fill gaps. Selecting markers at 91.347 and 111.829 seconds moved 11 interior points. All 225 other points kept their exact values, the recording needed no further decoding and Undo restored all 236. This checks editing behavior. Listening acceptance for those timing changes is pending.

## Phrase takes and sparse fills in lesson Auto-sync

The stricter take comparison and the fill search are now connected to the browser worker. Normal lesson Auto-sync may choose a better supported take. Fill proposals open in the draft reviewer, where Use reviewed timing activates them. Real-button checks included R&B Fill 1, Chord Scale 6 and Easy Guitar Playalong. [Comparison and limitations](AUTO-SYNC-BASELINE.md#whole-phrase-take-selection-and-searches-with-no-initial-match)

## Online audio for an untimed send

Auto-sync first tries the recording URL. On a fetch failure it can read the same selected recording through a compatible sender and run its usual analysis. This supersedes the separate local-copy picker below. Local recordings still use the ordinary media loader. A live isolated Chrome test sent the original Phrygian Mode GPX and selected video URL with no timing, using test-profile site grants. The direct read failed, the extension supplied the recording in memory, 24 of 25 visits were selected and measure 23 appeared at 4:59.69. The actual linked video remained loaded.

## Linked video playback and local audio analysis

The cached Phrygian Mode test used a local MP4. The archived TrueFire media redirect answered a one-byte request from the localhost origin with an allow-origin header, and its CDN returned partial content without that header. The analyzer now offers a matching local file on link read failures, preserving the linked playback source and retrying the original Analyze or Auto-sync action. Reference timing labels alone do not establish that speech occurs. Verified in isolated Chrome on the live Phrygian Mode URL: retrying with its cached MP4 retained the remote video and reproduced the 4:59.69 suggestion for measure 23. The synthetic link test also rejected a shorter copy and resumed successfully with the matching file.

## Auditioning missing measures in an audio draft

The reviewer shows each proposed measure and repeat pass alongside its alternative recording times. Play with lead-in starts two seconds before a take and ends at its boundary. Use this take inserts it through the manual measure editor’s interval and undo handling. One-click Auto-sync users can reach the retained review through Edit sync and Edit timed measures. A saved timing profile stores the accepted visits. Exported draft work also retains the unchosen suggestions. Owner listening feedback is pending.

## Recovering only the music beside a break

A blind benchmark on 200 archived pages compared independent forward and backward recovery from current Auto-sync placements. The candidate-confirmed rule recovered The Phrygian Mode measure 23 without covering its breakdown, but also selected a passage 443.69 s late on Country Shuffle Electric Guitar Rhythm. This remains an offline experiment. [Method, attack counts and controls](AUTO-SYNC-BASELINE.md#partial-recovery-beside-a-recording-break)

## Filling missing phrases in lesson recordings

Compared seven variants over all 200 archived lesson pages. The shipped rule added 94 placements on the 197 comparable pages, with 91 within 250 ms at both ends. Existing endpoints stayed fixed and the new placements added zero overlap with labeled breaks. [Results, limits and replay commands](AUTO-SYNC-BASELINE.md#recovery-between-two-synced-measures)

## Blind Auto-sync benchmark across archived Lesson Bridge lessons

Auto-sync ran on all 200 identified lesson pages with the reference timing withheld. Across 197 duration-checked recordings, it placed 3,568 of 5,235 timed measure visits. Both endpoints were within 250 ms on 2,249 visits. See the [baseline, owner-checked examples and per-lesson results](AUTO-SYNC-BASELINE.md).

## Continuous checkbox in the Media Sync toolbar

The Continuous checkbox sits beneath Auto-sync and uses the browser's blue checkmark control. The owner reports that the converted Arirang timing tracked the performance closely, with slight drift on a few notes during within-measure tempo changes. The whole-performance conversion is specific to applied audio-generated timing. Drafts received with marked explanations retain those breaks.

## Filling the gaps of a continuous performance

The owner spot-checked the recovered Arirang opening and timing through the end. The resulting draft still omitted 32 visits and had ten gaps between adjacent mapped measures. A local Chrome test converted its 148 mapped visits to 236 standard points. All matched downbeats and interior anchors retained their recording times. The musical boundaries remained 1.32 and 359.28 seconds. All 1,694 expected practice events across the expanded 180 visits became available. The test added a point at beat two of a previously omitted visit, saved the standard profile, restored the original draft and switched back with the edit intact.

The conversion estimates the timing of the missing music. The longest previously unmapped run was about 6.91 seconds starting at 2:55.31. Owner listening through the interpolated runs and physical MIDI grading are pending.

## Continuous music in Media Sync

Added a checkbox beside Auto-sync for single performances. In a local Chrome run on Yenne Lee’s *Arirang Fantasy*, the ordinary scan selected 127 of 180 measure visits. Continuous music selected 148, with 23 additional candidates available to audition. Mapped time increased from 248.3 to 301.7 seconds. Measures 1, 2 and 3 started at 1.32, 4.75 and 7.94 seconds. The estimated last chord ran from 5:55.00 to 5:59.28. The draft carried 67 interior attack anchors across 40 visits. These are analyzer estimates. A reference timing file was unavailable for this performance.

With the box unchecked, the saved comparison of 24 lessons returned identical take candidates and choices, including all 458 previously selected visits. On Carry My Name, 35 of 40 placed visits were within 0.25 seconds of the reference at both ends in each mode. Chrome also exercised rerunning Auto-sync from an accepted audio draft. Automated regressions cover a held note, a silent gap, written tempo changes and review-only choices. Listening and physical MIDI verification on Arirang are pending.

## Continuous performance trial with rubato

A local browser run on a 6:15 solo guitar performance placed 127 of 180 repeat-expanded visits. The GPX imported as a single classical guitar track with low D (MIDI 38). The first two measures contain the same notes. All candidates retained for those two measures were later than the selected M3 at 7.94 s. Backward recovery skips rows that already have candidates. Interior recovery also expects the local duration to fit both neighbors to within 15%, which can be too restrictive for rubato. The resulting draft omitted 53 visits and had another 12 gaps between consecutive mapped measures.

A local experiment followed the full written order with flexible timing, using three different pitch and time resolutions. Without supplied sync points, all three proposed both edges within 250 ms of each other for 41 of the 53 missing visits. For M33 on its first pass the starts ranged from 82.64 to 82.68 s and the ends from 84.40 to 84.48 s. This is agreement between related estimates. The performance has no verified timing reference. In particular, the unpinned estimates ended around 345 s despite further musical attacks around 355 s. Inspecting the actual low-D and A attacks also gave better opening landmarks (about 1.3 and 4.75 s) than relying on the repeated pitch pattern alone. On Carry My Name, 36 of the 39 visits where the experiments agreed within 400 ms had both edges within 250 ms of its independent reference.

The proposed next step is an explicit **Continuous performance** draft option. Use credible score/recording landmarks on either side of each uncertain passage, follow local tempo and check note attacks across the passage. Allow leading and trailing video time and score rests. Check the first attack, final chord and repeated passages separately. Changing the mapped duration of a hold does not create another gradable attack. Keep conflicting regions available for audition and manual pins. Before enabling additional grading, verify sampled downbeats from a rubato performance, within-measure alignment through holds, and regression coverage for lessons with speech and multiple takes. This trial changed no shipped playback or matcher behavior.

## Choosing the final take from the preceding chord progression

Compared one-click Auto-sync with `af8c809` using the original scores and recordings. The matcher received no reference times. The earlier matcher could prefer adjacent bar candidates in a later demonstration while overlooking another performance of the same chord changes closer to the preceding scored phrase. On Chord Scale 1 the jump began at measure 8. On Chord Scales 5 and 8 the whole second variation moved to a later demonstration and displaced the final variation too.

| Final measure | Previous recording time | Updated recording time | Accepted Lesson Bridge time | Absolute start / end error |
| --- | --- | --- | --- | --- |
| Chord Scale 1, M10 | 230.228–233.840 s | 54.200–57.840 s | 54.168–57.780 s | 32 / 60 ms |
| Chord Scale 5, M24 | 163.827–167.680 s | 128.680–131.657 s | 128.720–131.847 s | 40 / 190 ms |
| Chord Scale 8, M16 | 132.307–136.400 s | 111.720–115.040 s | 111.743–115.145 s | 23 / 105 ms |

Across the three lessons, 26 previously placed visits changed performances. Both boundaries moved closer on all 26. Measure 16 of Chord Scale 5 was also recovered. It starts at 97.44 s and the draft stops following the chord at 100.00 s. The reference extends that measure to 107.85 s. The counts with both boundaries within 250 ms rose from 0 to 3, 2 to 17 and 6 to 14 respectively. No mapped time overlapped a reference interval labeled explanation in these three lessons. Combined overlap with unmatched source rests increased from zero to 0.42 s at the edges. The 21 other saved browser controls retained every selected visit and endpoint, including the ringing chords from the preceding update.

Chrome never requested the new search module before Auto-sync. On the three target recordings (158–239 s), three paired runs per lesson alternated the old and new builds. Median time from clicking Auto-sync to receiving the worker's choices, including local media decoding, was 1.57 → 1.64 s, 1.74 → 1.73 s and 0.99 → 1.03 s respectively. These are local timings with ordinary run-to-run variation. Future search changes should repeat the same load check, per-lesson timing and boundary comparison. Streaming download time and other devices were not benchmarked.

## Ringing chords at the start and end of a lesson

Compared the one-click browser matcher with `5b68fac` on the 20 previously tested lessons and four more saved Open D recordings (Chord Scales 1, 5, 7 and 8). Chrome received only the original score and recording. The accepted Lesson Bridge timing supplied the reference after analysis. Both the raw selections and the measure visits used by the draft editor were compared.

| Lesson and boundary | Previous | Updated | Reference | Absolute error before → after |
| --- | ---: | ---: | ---: | ---: |
| Chord Scale 2, first attack | 19.640 s | 18.800 s | 18.758 s | 882 → 42 ms |
| Chord Scale 2, final release | 155.177 s | 155.560 s | 155.660 s | 483 → 100 ms |
| Chord Scale 1, first attack | 17.640 s | 15.560 s | 15.451 s | 2,189 → 109 ms |

In Chord Scale 2 the opening pitch match landed inside a chord already ringing. The final strum sequence estimated the release from the preceding tempo while the recorded chord persisted under another sound. Within a short window the matcher now checks for an earlier attack that develops into the same sustained chord. At an extrapolated ending it can follow the fading chord through brief masking until it observes the chord disappear. An experiment that reconsidered existing final matches moved Quartal Harmony's already accurate ending. The shipped release check applies only to a freshly extrapolated final chord.

Across 457 selected measure visits, all interior points and selected visit identities stayed the same. Only the three boundaries above moved. In Chord Scale 2 all 21 visits remain selected and 15 now have both boundaries within 250 ms (previously 13). Chord Scale 7's final estimate stayed within 164 ms. Chord Scales 1, 5 and 8 still select a later occurrence for their final measure. Those errors need better take selection. These are automated recording and reference comparisons. Saved profiles are not rewritten.

## Recovering melodies and chord changes from neighboring measures

The November 23 blind rerun gave Auto-sync the original scores and recordings. It used the accepted Lesson Bridge plans only to score the finished choices. The prior benchmark at `31a1d1e` supplied the baseline. A measure visit passes the boundary check when both its start and end are within 250 ms of the reference.

| Case | Placed before → after | Both boundaries within 250 ms before → after |
| --- | ---: | ---: |
| Carry My Name solo | 13 → 40 of 41 | 7 → 35 |
| Chord Scale 2 | 20 → 21 of 21 | 4 → 13 |
| Chord Scale 6 | 21 → 22 of 24 | 5 → 8 |
| Harlito | 15 → 19 of 25 | 10 → 14 |
| All 12 baseline lessons | 211 → 244 of 279 | 135 → 179 |

In Carry My Name, ten independently selected downbeats agreed on a tempo while the original search missed much of the lead over the backing track. The new search recovered all 40 sounding visits. The silent opening measure stayed unmapped. At measure 25, the GPX calls for an F-sharp bent up a whole step. The recording contains the initial pitch and sustained higher pitch. The draft moved that measure from 41.47 seconds to 48.47 seconds against the reference's 48.48. Measures 25–27 had all been over two seconds early. The largest remaining endpoint error is the last release at 0.52 seconds early.

Chord Scale 2 has several chord sequences with the same ringing D and A. Matching the changing voices and the series of strums corrected measures 8–10 and 13, recognized the held chord across measure 17, and moved measures 18–21 to the later demonstration. Measure 18 now starts at 144.480 seconds against 144.534, previously 110.866. All 21 visits were placed, 19 starts were within 250 ms and all starts were within one second. The recording still overlaps intervals marked as unmatched source rests by 0.80 seconds, down from 19.94. The first downbeat is 0.88 seconds late and the last release is 0.48 seconds early. A draft remains editable where the played release and the written duration differ.

Compared each old and new selected endpoint for the 12 lessons and checked the normalized visits used by the draft editor. All previously placed visits remained and none of their start or end errors increased. Overlap with labeled explanations stayed at 5.98 seconds across the sample. Eight of the 12 lessons retained all endpoints. The five earlier controls (Connecting Intervals, Low Bass Note, Quartal Harmony, Jazz Discovery ii–V–I and Devil Inside) also retained every selection and endpoint in separate one-click browser runs.

After freezing the changes, repeated the old and new browser runs on three additional accepted lessons. Chord Scale 4 improved from 16/20 to 20/20 visits, and from two to eight with both boundaries within 250 ms. Its unmatched-rest overlap fell from 1.94 to 0.02 seconds. Twelve-Eight Wave and Workout 5 Play-Along retained their selections and times. These are automated timing comparisons. The references can contain a duration judgment for a ringing chord or a rest. No listening or physical MIDI acceptance was assumed.

## Blind Auto-sync comparison across five TrueFire courses

On November 23, 2026, the published trainer code at `4f94bc0` ran one-click Auto-sync on 12 score/recording pairs from five courses outside the previous five-lesson test set. Lesson Bridge had 95 original-score pairs accepted by its native timing check. For 58 of those, a manifest named for the lesson contained a recording link. All 12 selected links returned playable MP4 files directly. The test checked the original score hash, compact plan hash, timing-file hash for the selected manifest recording, and recording duration (within two seconds of rounded metadata). Isolated Chrome loaded the original score and recording, used the default practice track and saved the worker's selections. The reference plan was used to evaluate those selections by score measure and repeat occurrence. This is a deliberately varied sample, so its percentages should not be extrapolated to the full catalog.

| Lesson | Reference visits | Placed | Both boundaries within 250 ms | Starts over 2 s off |
| --- | ---: | ---: | ---: | ---: |
| Major & Minor Chord Barre (49458) | 13 | 13 | 5 | 2 |
| Chord Scale 2 (49465) | 21 | 20 | 4 | 8 |
| Chord Scale 6 (49473) | 24 | 21 | 5 | 5 |
| Groove 90 (87761) | 20 | 19 | 16 | 0 |
| Harlito (87764) | 25 | 15 | 10 | 0 |
| Bends, Slides & Vibrato (97220) | 15 | 8 | 4 | 2 |
| Carry My Name solo (97237) | 41 | 13 | 7 | 3 |
| Workout 2 lesson (97313) | 24 | 22 | 17 | 1 |
| Workout 2 play-along (97314) | 17 | 15 | 8 | 0 |
| Workout 10 play-along (97333) | 19 | 16 | 13 | 0 |
| The Ionian Mode (98098) | 26 | 24 | 23 | 0 |
| Soloing With the Ionian Mode (98099) | 34 | 25 | 23 | 0 |
| **Total** | **279** | **211** | **135** | **21** |

167 starts and 150 ends were within 250 ms. Across 68 omitted visits, only three had an available candidate within 250 ms of the reference start. Across all 279 visits, 101 had no such candidate in the worker's final list and 11 had one that the default selection missed. Candidate generation and retention are therefore the first places to investigate. For Carry My Name, 28 visits were omitted. Fourteen had sounding score probes and empty candidate lists. Another eleven had candidates whose starts were all outside tolerance, two had close alternatives, and one had no sounding probes.

Selected spans overlapped 5.98 seconds labeled as explanations and another 19.94 seconds labeled as unmatched source rests. Those labels are from Bridge. An unmatched source rest does not identify the audio as speech. On Chord Scale 2, measure 18 started at 110.87 seconds against the reference's 144.53 seconds, in a long unmatched source rest. Use that passage to test whether support on both sides of a long break justifies the selected take. Across the two written-repeat play-alongs, 14 of 15 later occurrences were placed, 13 starts were within 250 ms, and no selected midpoint landed in a different numbered occurrence of the same measure. This check cannot identify an extra demonstration inside unscored time.

The next experiment should trace where the correct phrase disappears in Carry My Name and test a wider candidate search before changing selection thresholds. Compare coverage, boundary error and gap overlap together. Keep lessons from additional courses out of tuning for an independent check. Private recordings, reference plans and per-visit captures stay in the local test workspace.

## Checking a delayed downbeat after a nearly shared bar line

In Quartal Harmony (98109), the two selected estimates almost touched at the end of measure 10 (124.024 seconds) and start of measure 11 (124.056 seconds). The previous check skipped gaps below 0.16 seconds. The tail of measure 10 still agreed with the written final chord shortly before that estimate, and the expected sustained chord of measure 11 had a stronger attack at 124.400 seconds. After the two context searches move both visits, a small positive gap before a single sustained chord can use the same attack check. This additional check searches 0.16 to 0.50 seconds after the proposed downbeat and requires evidence for both chords.

Blind Auto-sync moved the shared boundary to 124.400 seconds against the publisher’s 124.447, reducing error from 423 ms to 47 ms. Quartal Harmony’s measures 8 and 9 retained both endpoints, and measure 10 still begins at 121.520 seconds. Only the end of 10 and the start of 11 moved. The end of 11 remains 1.39 seconds early. Connecting Intervals, Low Bass Note, ii–V–I Major Scale and Devil Inside retained every selected visit and endpoint. Tested the original GPX/video pairs in isolated Chrome and added a synthetic delayed-downbeat regression alongside the local recording check.

Keep Quartal Harmony as a focused regression for repeated takes, sustained chords and spoken gaps. A listening pass through measures 8–11 can check how the boundaries feel in practice. For further tuning, first compare lessons from other courses. The saved Lesson Bridge original-timing inventory supplies 95 native-accepted pairs with local scores and matching saved plan hashes. The plans include 29 pairs with repeat visits and 72 with marked gaps. Those figures describe reference pairs. The scan found no standalone lesson recordings inside the Bridge evidence folder. Each new blind run needs the same playable recording and version as its saved reference. Use accepted pairs to measure coverage, exact repeat-visit selection, boundary error and explanation overlap. Keep a set of different courses out of tuning and include review-only examples separately to exercise uncertain timing.

## Verifying bar lines after a repeated take moves

Quartal Harmony (98109) measure 8 has one written chord. The ordinary scan selected a short match at 58.900 seconds during an explanation. The seven-measure route also carried the chord near the new measure 9, while the five-measure route omitted measure 8. After a contested take moves, the worker can use this longer candidate if a separate local candidate overlaps its start and the audio confirms the written chords at both ends. For nearby consecutive moved bars, the worker checks for the last chord of the first bar at the old cutoff and uses the next downbeat attack as their shared boundary when the provisional gap is 0.16 to 0.50 seconds. The attack check requires a sustained energy rise and agreement with the expected chord in the practice track’s register. The prior takes remain available.

Blind Auto-sync moved measure 8’s start from 58.900 to 111.120 seconds (publisher 111.262, 142 ms early). Measure 9 runs from 115.960 to 121.520 seconds (publisher 116.049 to 121.638, 89 ms and 118 ms early). The previous end of measure 9 was 120.829 seconds. Measure 10 starts on the shared boundary and keeps its previous end. The new take no longer overlaps the publisher’s explanation intervals. The method anchors attacks and does not classify speech within an otherwise timed measure.

Isolated Chrome applied one-click Auto-sync from the original GPX/video pairs with the published timing withheld. Quartal Harmony changed only measures 8–10. Connecting Intervals, Low Bass Note, the ii–V–I Major Scale lesson, and Devil Inside kept every selected visit and both endpoints. Synthetic regressions cover an unsupported preceding chord, an attack with the wrong pitch, and a longer gap. The optional Quartal Harmony recording regression checks all three boundaries against the publisher. Physical MIDI and audible playback remain local checks.

## Choosing a repeated take from its neighboring measures

The original three-measure scan and both gap recovery passes still produce the first draft. When that pitch-based route has an internal omission and competing takes, the worker also searches five- and seven-measure windows in the practice track’s pitch range. Both searches use the GPX playback order and decoded recording. Adjacent visits must agree on a different performance before either longer search can change a choice. An isolated hit or a passage supported only by the same single-bar guesses supplies no vote. The final selection weights these agreements in playback order, keeps ordinary timing where the performances coincide and retains every original take for review.

On Quartal Harmony in Lydian Mode (98109), simply adding five- or seven-measure windows over the whole mix kept measure 9 at 60.760 seconds. Searching the instrument register with single-window replacement gave 117.020 seconds with five measures and 116.211 seconds with seven. The combined selection used 116.211–120.829 seconds. TrueFire gives 116.049–121.638. The start is 163 ms late and the end is 809 ms early. Of 45 visits, 35 are now selected and 26 starts are within 250 ms of the publisher (previously 22 selected and zero within 250 ms). Two selected midpoints are outside their intended visits, including measure 8 in a published explanation. Summed overlap of selected measures with published breaks fell from 16.41 seconds to 1.40 seconds, all in measure 8.

On Connecting Intervals (87755), unconstrained replacement with five measures lost three previously quarter-second starts and seven measures lost two. The combined selection preserves all 18 formerly quarter-second starts. Measure 9 moved from 377.267 to 416.232 seconds (reference 416.270), and measure 10 moved from 379.367 to 421.680 (reference 421.953). Measures 13–15 lose their conflicting selections. All other starts and ends, including 26, are unchanged. Selected visits went from 30 to 27, starts within 250 ms from 18 to 19, and starts within one second from 21 to 23. None of the 27 selected midpoints lies in a published explanation. Measure 24 extends 1.41 seconds into a published break in both versions.

Isolated Chrome ran one-click Auto-sync with the original five GPX/video pairs and no publisher timing supplied. Reviewed timing applied on all five. Every selected visit and both endpoints remained identical on Low Bass Note (17), the ii–V–I Major Scale lesson (18), and Devil Inside (12). Counts refer to these recordings, which informed development. Optional local regression tests replay the saved Quartal Harmony and Connecting Intervals worker inputs. Listening and physical MIDI were outside this comparison.

## Auto-sync across several missing measures, November 22, 2026

Auto-sync uses the end of the previous selected visit and the start of the next as pins for up to four missing visits. Both neighboring tempos must fit the duration within 15%. The existing pinned passage matcher places interior bar lines. Each estimated bar must stay within 20% of its relative score duration at the passage tempo and independently match the pitches in its register. Short articulations can qualify through at least four onset probes spanning the bar. A failed bar leaves the whole run open. This pass preserves existing selections and competing takes.

Five original GPX/video pairs ran in isolated Chrome with the production worker. Only Jazz Discovery 98027 gained selections (15 to 18 of 20). The new starts for measures 15–17 were 74.653, 76.767 and 78.953 seconds. Relative to the publisher these were 175 ms late, 51 ms early and 87 ms early. The end at 81.267 seconds was 48 ms early. The 175 ms offset comes from the existing end of measure 14. The start of 18 also remained fixed. One-click Auto-sync activated practice. Simulated MIDI scored all 113 attacks, including 6, 6 and 9 in the recovered bars.

Connecting Intervals (30 selected), Low Bass Note (17), Quartal Harmony (22) and Devil Inside (12) retained their prior selections and times. Across the first three and Jazz Discovery, withholding runs of two to four previously selected visits recovered 51 of 124 overlapping test windows. All 51 fell in the published visits, including 21 second-pass windows on Low Bass Note. Recovery by lesson was 18/27 for Jazz Discovery, 33/39 for Low Bass Note, 0/37 for Connecting Intervals and 0/21 for Quartal Harmony. Overlapping windows are correlated. Zero of 102 test windows crossing a documented break and zero of 4,671 constructed opportunities within publisher-unscored intervals were filled. These checks exercise the combined tempo, score and audio gates. They do not classify all unscored audio as speech. Quartal Harmony still selects an earlier take for measure 9. Sparse chord passages and incorrect outer pins need separate evidence.

The original recording for the older Breaking Down 7th Arpeggios benchmark was absent from its saved fixture. A fresh run on that pair and physical MIDI/listening checks remain open. The optional tests in `tests/audio-sync-saved-passages.test.js` replay Jazz Discovery and a withheld Low Bass Note second pass when the local worker captures are available. Generated regression audio covers accepted and rejected runs without those files.

## Matching a measure between two synced measures, November 22, 2026

On Jazz Discovery Vol. 2 lesson 98027 the original browser worker selected 14 of 20 visits. Measure 9 had three plausible takes elsewhere in the recording. It had no candidate between the end of measure 8 and the start of measure 10, which was itself found by the previous-measure search. The old search skipped occupied candidate lists and did not revisit this new pair of neighbors. The mix also favors other pitches over the guitar part during measure 9.

The worker now checks isolated holes after the backward pass. Both neighbors must predict a duration within 15% of their respective local tempos. A second FFT over the gap tests the written pitch sequence in the track’s register with a five-semitone margin. The same pitch evidence checks used by the backward pass must succeed, including support in both halves and a better match than a sustained harmony. This pass adds a take at the two existing boundaries and keeps earlier choices and alternatives.

With GPX and MP4 alone, Auto-sync selected measure 9 at 60.7533–62.9840 s. TrueFire’s separately retrieved reference gives 60.7250–63.0502 s. Chrome Realtime credited all 92 attacks in 15 selected visits, including the four new attacks in measure 9. The remaining unscored interval added zero wrong notes from injected MIDI. A separate manual two-pin replay over measures 15–17 gave internal starts of 76.767 and 78.953 s, 51 and 87 ms early. That three-measure result comes from the existing refiner.

Connecting Intervals, Low Bass Note, and Quartal Harmony kept their former 30, 17 and 22 automatic selections. Across all four lessons, withholding one selected measure with two selected neighbors recovered 11 of 54. All 11 midpoints fell in the reference visit. Zero of 453 tempo-matched challenges drawn from publisher-unscored audio passed. These controls cover sampled recordings. They do not establish general speech detection. Quartal Harmony’s selected measure 9 is a separate take-selection issue (60.76 s selected, 116.05 s in the reference). Physical MIDI and listening remain owner checks.

## Reviewed let-ring and expressive releases, November 22, 2026

The original GPX and saved timing for Quartal Harmony in Lydian Mode – Comping Practice Session (98109) reproduced the expressive-hold warning. Four notes marked let-ring in measure 2 reach the break at 25.807 s. The next synced chord starts at 38.431 s. The reviewed plan kept all 45 measure visits.

In local Chrome with the original MP4, synthetic MIDI earned all 328 note targets across 87 attack times. A deliberately wrong pitch in each of the seven ungraded intervals produced zero penalties. A second run held the four notes until measure 3 and earned all four attacks on both sides of that break. A separate generated-score regression covers a written bend and its pitch range. The real-score regression accepts the private fixture through `GTS_QUARTAL_GPX` and `GTS_QUARTAL_PLAN`. Local listening and physical guitar input remain owner checks.

Jazz Discovery 98027, November 22. Fresh Auto-sync using the saved GPX and MP4 produced 14 timed visits and 88 guitar attacks. Chrome Realtime playback with synthetic MIDI credited all 88. The tied attacks at 60.563 s (measure 8) and 74.444 s (measure 14) retained their score pitches. Each attack window ended at its mapped passage boundary, at 60.753 and 74.653 s respectively. MIDI deliberately sent in both recording gaps added zero errors. Score tracking and grading resumed after both gaps. Physical MIDI and a listening check remain owner acceptance.

Other routes to playback-only timing include a missing endpoint, a recording time outside the file, overlapping music or contradictory anchors, an invalid repeat/pass assignment, or an unverified silent omission. A score or recording identity mismatch prevents applying the timing. A gap on its own does not prevent grading placed attacks.

Blind rerun of the production worker on the same GPX and recording hashes with the saved measure/pass timings withheld. Connecting Intervals kept 30 of 40 selections. Each unselected row already had alternatives. Low Bass Note kept 17 of 19 selections. Neither lesson gained a backward suggestion. On Connecting Intervals seven existing selections had midpoints in a different reference visit, including 14 and 15. On Low Bass Note all 17 midpoints landed in the expected visit.

With each preceding bar hidden in turn and the analyzer’s own next downbeat held fixed, Connecting Intervals recovered 2 of 29 opportunities (38 and 39, starts 0.14 and 0.26 s late). Low Bass Note recovered 16 of 17, including all eight second passes. Second-pass start errors ranged from 0.57 s early to 0.49 s late. None of these 18 recovered spans intersected a reference gap or landed on another take by midpoint. This measures recovery when the following downbeat has been selected. It does not measure general speech detection.

Jazz Discovery 98027 in Chrome: the opening score measure is silent. Measure 2 scored 0.499 in the single-bar search (minimum 0.78). The opening three-bar phrase scored 0.469 (minimum 0.52). A bounded backward pitch search proposed 44.701 s to 47.207 s. This is an audio-derived estimate. Clicking notes in measures 2 and 3 sought the recording in both review and local reviewed playback.

Chrome check with Jazz Discovery lesson 98027: analysis left measure 2 open and placed measure 3 at 47.2067 s. Clicking measure 2 in the score selected its timing form. Inserting a test start, undoing and redoing preserved later measure times. The video seek bar showed mapped coverage during selection, review and reviewed playback. The test start was chosen to exercise editing.

## Automatic timing on a riff lesson

The *Devil Inside* intro had a known music start but no labeled explanation interval. Skip now uses musical coverage. In Chrome, the player jumped from 0:12.5 to 1:11.64 while paused and from an internal gap to 3:20.28 during playback. Pausing that second take previously snapped the recording to the first take. The host now retains recording time across native Pause and resume with a timing plan. A simulated read error exercised Play-triggered reload. The intermittent failure in the owner’s original tab remains unconfirmed.

A separate browser check reproduced a misleading pre-review audition. At 71.85 seconds, the selected take belonged to the opening pickup while the ordinary recording cursor was on the second written bar, pass 2. Take auditions now project the chosen visit from its proposed recording bounds and stop at its end.

The earlier eight timestamp comparisons did not test score labels or full coverage. The GPX marks its opening riff bar as a pickup. The next printed measure is 1. In draft playback the cursor reached the correct first two bars but the editor showed M1 and M2. Media Sync now labels them M0 and M1. The section marked 4:34 has no selected passage. Draft review describes this audio as unmapped.

On November 22, the original automatic search returned zero candidates for a 415.92-second riff lesson. The single-bar scores peaked at 0.677 against a 0.78 cutoff. The best opening three-bar alignment scored 0.485 against 0.52. A fallback now compares pitch at the expected note times over four sounding measures and tests each measure against its own average pitch profile. Written rests preserve the spacing to the next note. Whole silent visits receive no suggested points.

Chrome loaded the GPX and MP4 with no pins, printed time cues, or reference timing supplied to the matcher. Review opened a draft with 12 selected sounding visits. Four opening starts and four outro starts compared with independently supplied Soundslice entries each differed by less than 60 ms. The other four starts belong to a slower take at 200.28 seconds with no corresponding reference entries. The score expands to 40 visits while the timing file has 16 entries including boundaries. Several written passes share a riff. The eight comparisons verify timing for those passages, while pass attribution and full-lesson alignment still require listening. This lesson informed development of the fallback.

## Pinned passage comparison across three lessons

With the correct passage and exact outer pins, the existing browser matcher, trackswitch and equal spacing respectively placed 16/17, 17/17 and 17/17 interior starts within 250 ms on a repeated guitar exercise. Both matchers placed all eight second-pass starts within that tolerance across seven pin settings. On two interrupted lessons the exact-pin counts were 18/31, 21/31 and 18/31, and 48/56, 50/56 and 18/56. Errors use all reference interior starts as the denominator. Pins came from reference passage boundaries; these are assisted refinement results.

A second original browser alignment works at written tempo and can sustain a score or recording frame across a longer pause. When it offers a materially different interior boundary the player can hear either start and change the shared edge of two adjacent selected measures. Both passage pins remain fixed. Trials with timing penalties and local smoothing gave mixed results. The UI retains the existing automatic choice. Chrome checks cover listening, selection changes and handing the adjusted pair to the draft editor.

## Passage timing drafts — 2026-11-22

Media Sync searches up to three played measures at once and ranks candidates in playback order. The continuous-passage editor pins both recording edges and uses an original pitch-and-attack alignment to propose the interior points. No external matcher code or model is bundled.

Synthetic regressions cover independent takes, ordered repeats, silence, explanation gaps and a tempo change inside exact pins. The Chrome workflow exercises playhead pins, invalid ranges, a repeated take, review, undo, accepted gap playback, local files, readable links and denied reads.

## Audio sync suggestions — 2026-11-21

Implemented an original browser matcher using pitch-class passage search. Local analysis proposes candidate times for each native measure occurrence. The lesson owner chooses takes and reviews gaps before activating the timing. No external library or service is required. [AudioLabs passage-search background](https://www.audiolabs-erlangen.de/resources/MIR/FMP/C7/C7S2_AudioMatching.html)

`node --test tests/audio-sync.test.js` exercises known-time synthesized phrases, slower and extra takes, written repeat order, gaps and no-match inputs. `node tests/run-audio-sync-browser.cjs` covers local files, direct URLs, denied reads, cancellation, auditions, take selection, draft undo and reviewed playback in Chrome. Real lesson accuracy remains an owner listening check.

## Activating a reviewed passage

The owner can now accept a draft directly after listening. The action states whether the result grades placed measures, follows the reviewed cursor with grading off, or plays a recording with no mapped measures. The local playback choice retains the timestamps and opens paused. The original evidence and working draft remain available for export. Incoming verified plans still require native validation.

Use reviewed timing can activate individually placed GPX passages after review. Gaps have no practice targets. Fill 1 exposed a second blocker when its first measure consumed zero ticks. The reader now recognizes its explicit silent pickup, and the native clock uses the next played measure at tick zero. A browser check clicked Use reviewed timing and Play with both a newly prepared draft and the earlier passage suggestions.

## Recording timing with repeat signs and an open final endpoint

The score adapter now reads qualified one-bar and paired two-bar donors, including ordinary pick direction. Replayed notes supply positive attacks and local release evidence when the donor is fully bounded. Unsupported donor effects and genuine ties across a recording break retain the recording guard. The draft editor can place a missing last endpoint at the loaded media duration on explicit request. Native simile tests cover both donors, malformed pairs and positive attacks. These are application changes outside the bundled alphaTab reader.

## Bakersfield draft timing review

The timing compiler accepts an explicitly omitted first pickup with zero native ticks and full silence across all staves. The native score adapter recognizes ordinary vibrato on a fully traced within-measure tie. Cross-break ties and unproved holds retain their guards. Both changes live in Trainer application code. The bundled alphaTab and its updater require no patch. Regression coverage is in score-rests and tie-hold-boundary.

## Generated let-ring releases at recording breaks — 2026-11-20

A private two-guitar lesson reproduced a disabled **Use reviewed timing** after review notices were cleared. The Electric guitar released G3 and E3 exactly at the start of the final spoken breakdown. The hold estimator had extended both notes to later attacks. Trainer now uses uniquely paired generated MIDI releases for otherwise plain let-ring notes and reciprocal ties that end within the same measure. The two-guitar draft activated with all 51 visits through Scan, Send, Clear reviewed notices and Use reviewed timing in isolated Chrome with silent test audio. Regressions use generated scores and include late or missing releases, overlapping pitches, immediate reattacks, pedal and cross-break ties.

## Media Sync editor layout — 2026-11-20

The editable field is labeled **Time to apply (s)**. It and the live playhead show seconds to three decimal places. Timeline labels prioritize the current measure and repeat pass, with extra beat detail when space allows. Waveform availability appears in the timeline and recording failures share the recovery row with Reload recording. Profile state sits beside Save.

## Helper draft import preference — 2026-11-20

Online draft imports now honor the automatic import checkbox and enter paused Media Sync review directly. Disabled automatic import and local recording choices retain the confirmation dialog.

## Speed Trainer and proportional sync edits — 2026-11-20

The Loop menu labels the step **Speed increase (%)**. A value of 5 takes playback from 60% to 65% of the score tempo.

Speed Trainer lives inside Loop and uses the existing Realtime synth transport. The selected range repeats at the target until the player stops. Wait retains its independent metronome tempo. Media Sync adds one Drag / nudge choice for stretching the selected timestamps against their final marker. Undo and Redo cover the entire edit. Both features are opt-in and use the existing score and profile formats.

The Node suite passed 898 tests with eight optional fixture skips. Isolated Chrome checks used a generated score to exercise continuous looping and measure actual count-in click intervals, and a generated recording to check drag, nudge, fixed endpoints, no-crossing limits, cancellation, Undo/Redo and narrow-screen layout. Listening with the owner’s guitar and recording remains pending.

## Compact video controls and optional full-width recording timeline — 2026-11-20

Recording info beside Edit sync reveals the full title and Float video. The saved **Show timeline below toolbar** setting also works for audio-only recordings and hidden video panels. With the video visible, Skip to music stays beside Edit sync for either timeline position. The strip disappears on unload and score change. Local acceptance is to seek through a familiar lesson with the video on the left, check Skip to music, and reopen the app with the same browser.

## v1.0.2 release — 2026-11-20

Owner requested committing/pushing the local Trainer changes and a new release with simple public notes, superseding the earlier local-only publication hold. The stable release was published on November 20, 2026 at commit `7cfa56c`. It includes the current qualified alphaTab 1.9.0, native layout and practice fixes, visual draft/explanation timing, independent reference recording and media recovery. Lesson Bridge remains unchanged; no private score/media/capture files are included. Git attributes retain verified vendor LF bytes and upstream patch context. [GitHub release](https://github.com/ztbishop/guitar-trainer-studio/releases/tag/v1.0.2)

Validation: the Node suite passes 895 tests with eight optional external-fixture skips; no failures. All 17 installed vendor file hashes match the manifest. The retained 1.9.0 qualification report records all gates passing and installed-file verification. The documented long synthetic-video browser check passes review, explanation seeking, Wait silence, terminal read-error reporting, paused reload and explicit resume. Its short variant raced past a seek assertion and was replaced by the documented longer fixture. Changed application modules pass syntax checks; whitespace checks pass with original vendor/patch context preserved. This release check does not replay the private catalog. Hardware and provider/audible acceptance remain separate.

## Installed alphaTab 1.9.0 — 2026-11-20

Installed the verified npm release through the updater following the representative qualification. The original Root 6 example headings remain readable across 74 native-GPX and generated-GP screen/print views. At 390 px / 75% TAB the edges of two headings share one antialias pixel at 48/255 coverage, matching unmodified 1.9. Native layout preserves the score order in Hummingbird. Its accepted draft traverses 78 measures and Wait completes all 585 target groups, including 42 chords, with 700 score notes and 72 tie destinations. The test deliberately submitted an incorrect note and an incomplete chord to verify that Wait held the gate.

Both verified-sync originals (90741/64204) pass. The host prevents 1.9's synchronous seek notification from recursively requesting the same omitted-bar position, and discards obsolete pending audio starts after Pause. The saved repeat and tapped-chord GPX controls pass, including native print and renderer worker. The previous spacing workaround stays removed.

The ten portable Basic exports account for 2,175 main-note occurrences and 330 connected ties. Their 1,571 Wait groups complete in Trainer. Five files retain TAB, five use standard pitch notation with source positions as text. The classic/core and stock suite has 66 passing comparisons. Three older marked Basic files, the two saved harmonic pitches, the short bar/zero-midpoint bend, and the terminal tied clock retain their earlier readback. The worker suite checks both score transfer and MIDI start offsets, including refusal of mixed binary score schemas.

The old string-line gap renderer patch retired. The other registered behaviors now live in four coordinated replay files. The [updater guide](ALPHATAB-UPGRADES.md#qualifying-19-and-later-releases) lists each one, the release command and rollback. Headless Chrome and simulated MIDI cover application behavior. Audible alignment and a physical MIDI instrument were outside this run.

Qualification evidence in the private Lesson Bridge checkout is under `dist/alphatab-qualification/1.9.0-T1hZkL/report.json`. The updater wrote its backup location there. The complete staged exercise checks, per-reader musical comparisons, browser results and installation hash comparison belong to this run.

## Native score layout restored before the 1.9.0 upgrade — 2026-11-20

Removed the November 5 annotation layout adapter and its label-based minimum score width. Hummingbird 101143 exposed 26 backwards rendered transitions across 18 measures in the controlled comparison. The model and performance advanced in score order. A mid-bar chord label registered a beat's spacing before earlier beats registered. Native screen and print layout now handle labels. Dense annotation overlap can recur on 1.8.4.

Passed 108 screen cases and three native print previews on synthetic late labels, Hummingbird GPX, and the saved 98063 Soundslice GP. Across desktop and narrow widths, four zoom levels, and staff/TAB views, principal beats render in written order and exact labels, MIDI, timelines, score clocks and ties pass readback. All 585 Hummingbird Wait targets finish with synthetic MIDI both standalone and with accepted draft timing. Seventy-one targeted reader, score display and simile checks pass. Vendor assets and the helper keep their pinned versions.

A muted isolated replay of the actual TrueFire video traversed all 78 measures with reviewed timing. The earlier 18 backward cursor jumps fell to zero, without backward score ticks or recording seeks. The native renderer worker, tapped-note positions and print control also passed. Audible alignment and physical MIDI were outside these checks.

The official updater verified and extracted the 1.9.0 package in PrepareOnly, then stopped at the TAB string-gap patch's changed context. Stock 1.9.0 annotation placement substantially improved 98063 in isolated tests. It still misreads marked pitches in 91151 and 94723, drops 95578's zero midpoint and exact short clock, and truncates 97232's terminal clock. Port or replace each remaining behavior only after complete readback and playback evidence. [Upgrade checkpoint](ALPHATAB-UPGRADES.md)

## Draft acceptance and recording read recovery — 2026-11-17

Clear reviewed notices now sits beside Use reviewed timing above the draft timeline, with readiness guidance and automatically opened issues. Acknowledgement retains all timestamps, original evidence and strict compilation; a genuinely invalid boundary still blocks acceptance. The owner's accepted Right Hand Technique video was inspected read-only: Chrome reported a terminal network-read error at 179.77 s, outside its buffered ranges, while native/UI still showed Pause. This was Realtime with looping off, not a prohibition on gray explanation regions.

HTML media errors now remain visible with Reload recording. The explicit retry keeps the source, accepted timing, score and position; clears obsolete pending seeks; rechecks timing against the loaded duration; and stays paused until Play. Terminally failed media cannot report playing or accept queued seeks. Retry failures/cancellation retain timing; shorter media cannot silently clamp the playhead. No auto retry, autoplay, save, source change or vendor patch.

68 targeted Node tests pass, two optional saved fixtures skip; existing draft and new isolated audio/long-video browser checks pass, including invalid-boundary refusal, exact score/plan retention and controlled error recovery. The older explanation browser harness stops before media at a stale versions 1–5 assertion versus the existing 1–6 receiver; no harness cleanup or catalog replay. Real provider retry/audible/hardware acceptance remains unverified. Preserve unsaved alignment before refreshing the owner page; it was left unchanged. [Use, evidence and limits](<../../../Lesson Bridge/docs/DRAFT-REVIEW-PLAYBACK.md>).

## Shared native repeat-bar batch complete — 2026-11-17

Native repeat-bar batch complete: 81421 and 81459/81460 now work directly from their original GPX files with complete Wait targets. That is three lesson references / two distinct recovered originals. Tapped/hammer notes, independent voices, let-ring guidance and internal tied sustains are retained. All actual notes and native playback remain unchanged; no alphaTab patch was added. 81421 retains 644 written notes / zero ties and now has 1508 performed targets / 852 Wait groups. 81459 and 81460 share the unchanged 1675-note / 69-tie original, now with 2597 targets / 1681 groups. Newly recovered repeat music is 16 attacks in 81421 and 55 note occurrences including eight tied continuations / 47 attacks in the shared original. No new capture-generated score is claimed.

score-playback.js now qualifies every complete native donor voice, ignores actual empty padding voices (including voice zero), accepts native empty or explicit full-rest repeat placeholders, and retains tap/hammer/let-ring flags on the untouched source. Reciprocal tie and hammer/pull endpoints must belong to the qualified same-string voice/bar, with exact contiguous tie clocks. Per-visit aliases isolate internal ties; voice-specific event keys preserve simultaneous unisons and independent releases. Playback visits still come entirely from native tickCache, including chains, repeat entry, endings and skipped bars. Normal events, native recording-silence/ambiguous-hold evidence and grading policy remain exact. practice-engine.js now includes the concrete blocker and Soundslice/expanded-GP recovery guidance when proof fails.

Native original MIDI/SMF traces remain exact, including note lengths, bends, controllers, programs, tempos and meters. Independent observation of original native donor calls proves all added note/attack counts, pitches, positions, performed clocks and full written tied releases. Temporary literal all-voice GP witnesses match complete notation/target grids, not replacement audio: materializing let-ring may change native release behavior, so original playback is the authority. Source bytes and complete source models remain unchanged. Twenty affected/control reader cases plus 32 Soundslice cases pass classic/core/both worker codecs. 97826 retains 214 targets/56 groups; ordinary 49482 repeats retain their complete previous arrays.

Thirteen actual isolated headless local imports pass: five raw GPX references, seven retained Soundslice routes and the normal Soundslice multi-voice/tap/hammer simile control. All 8024 available Wait groups complete; actual repeated cursor IDs and active fretboard pitches/positions match the performed bar. Separate real WaitController checks complete all 2589 gates/seeks across 81421/81459/97826. Seventy-seven targeted tests pass, two optional recording-plan fixtures skip; final 28 simile controls pass, including empty-first-voice, unisons, let-ring ties, alternate endings, explicit-rest placeholders and missing/cross-boundary endpoint refusals. No live provider, owner screen, hardware or audible acceptance is inferred.

No affected saved original still needs a practice fallback. Ties/hammer pointers leaving the donor voice/bar, continuation-only repeats, unknown expressive pitch/duration transforms and unproved clocks stay guarded with clear fallback guidance; native audio does not provide a missing required attack. Existing capture practice alternatives remain verified. All other ledger rows and recording pairs retain their dated evidence. The owner’s bounded batch is exhausted; no new investigation, video sync, catalog QA, version, vendor or publishing change. Hard-refresh Trainer and use the original GPX. [Consolidated report and limits](<../../../Lesson Bridge/docs/NATIVE-REPEAT-RECOVERY.md>).

## Saved repeat bars and Soundslice option checks — 2026-11-17

The requested small follow-up checked native GPX 81421, 81459, 49482 and the retained 97826 control, plus seven current Soundslice routes across six saved captures. All eleven actual local imports pass their intended outcome: nine complete practice imports and two explicit native guards. All 3794 available Wait groups complete with synthetic correct input. Four reader paths per case (44 cases) preserve complete notes, pitch/string/fret, tuning/capo, attack groups, tied destinations/releases and source models.

The two additional simile originals exceed the existing bounded host proof: 81421 has tapped donor notes; 81459 combines polyphonic let-ring donors and chained/ending contexts. Their unchanged native scores still load, but practice is deliberately guarded rather than offering incomplete repeated targets. The live local import keeps the expanded-score explanation visible. Their complete Soundslice Wait-only routes remain available: 81421 has 657 notes/0 ties/371 groups; 81459 has 1730 notes/77 ties/934 groups. 49482’s ordinary repeat sections retain the exact previous full timeline and targets (2251 written notes/191 ties; 3454 performed targets/924 groups). 97826 retains 214 targets/56 groups.

Actual popup/helper/Send/review/import checks pass explicit Wait download/open, Prepare’s automatic practice fallback, normal GP, written-order GP, practice MusicXML, all-part and explicitly selected-part practice. The seven generated route timelines remain exactly equal under the frozen previous and current host. Five retained GP outputs also have exact prior GPIF after normalizing only regenerated object IDs and an export title; model/target hashes remain exact. Source reader proofs and full actual import readbacks cover every included note and tie. All-parts keeps both 97232 parts; selecting part 2 explicitly omits part 1.

This is verification/documentation only: app/converter/vendor/receiver/grading/version and packaging inputs remain unchanged. No hardware, audible, installed-provider-permission or live-provider acceptance is inferred from isolated headless Chrome/fixture transport. No catalog or video sync work. A local harness expectation about disabled Prepare after opening a downloaded file was corrected; no production change. Current ledgers qualify the two native guards without changing recording evidence or other rows. [Detailed sample and usable options](<../../../Lesson Bridge/docs/REPEAT-SAMPLE-QA.md>). This targeted task is at its stopping point.

## Native GPX simile practice projection — 2026-11-17

The owner explicitly authorized this shared receiving change using saved 97826, with no catalog or video-sync work. The untouched original now exposes all 214 performed notes / 56 Wait groups instead of 135 / 42. Fourteen native simple similes contribute 79 recovered note occurrences. The loaded score still has its exact original 135 written notes, zero ties, tuning, chord metadata and repeat symbols; native playback and all vendor bundles are unchanged.

score-playback.js resolves bounded simple/chained native donors read-only. Targets belong to the actual performed measure/visit; sourceBeatId points to its repeat placeholder. Occurrence-scoped note aliases prevent ties or feedback from borrowing the donor's earlier occurrence; canonical donor IDs are retained separately. Plain reciprocal ties contained entirely in a donor bar sustain once per visit. Unsupported double/expressive/cross-bar/multivoice or unproved-clock shapes yield a selected-track practice issue, and practice-engine.js keeps its expanded-score explanation through cursor/state updates. This affects target coverage, not pitch grading. Native recording-silence and ambiguous-hold evidence stays conservative and exact.

Five reader paths (classic/core/both worker codecs/stock) match every attack, position and release in the independently verified expanded witness; native MIDI onsets/pitches match all 214 targets. All 56 groups complete real WaitSession with synthetic input. Six ordinary originals retain byte-identical serialized timelines and practice arrays, including real tie/clock and harmonic controls. Focused tests: 69 pass, two optional saved recording-plan fixtures skipped; the final 21 simile tests pass after widening the internal-tie worker coverage. Actual isolated headless local Bridge→Trainer import loads exact original bytes, builds 56 engine groups, shows six active notes at repeat bar 10, anchors its actual placeholder and preserves paused/unsaved score-only import. Provider/Chrome transport is fixture-backed; no owner's screen, live permissions, hardware or audible acceptance is claimed.

Hard-refresh Trainer and open/send the original GPX normally. No expanded copy is required for this supported case. The original's C-symbol/G-note contradiction at bars 31/32 remains as written; the earlier explicit expanded GP additionally carries warnings. The source-only Soundslice conversion remains guarded. No version, vendor patch, protocol, extension package or publication change. [Host contract and upgrade checks](NATIVE-SIMILE-PRACTICE.md); [coordinated source evidence](<../../../Lesson Bridge/docs/NATIVE-SIMILE-PRACTICE.md>).

## Approved marked node-4 tapped harmonic — 2026-11-17

The owner explicitly authorized the shared node-4 reader extension and both projects' updater/dev notes. Stringed native Tap/node 4 now selects the captured +4 interval only with numeric GtsTappedHarmonicTicks=-2. It retains source fret/type/node, native duration and whammy. Unmarked node 4 and other marker values stay native +28; earlier tap/pinch, fixed-duration and ordinary GP paths remain unchanged. No receiver protocol, host adapter, grading, recording timing or version change.

Both complete prepared lessons 94723/94724 pass actual local imports, preserving all 295 notes, 38 ties and 257 Wait groups. Eight classic/core/worker comparisons and full source/release checks pass. Normal/SMF MIDI and GP re-export prove exactly one corrected pitch (86 to 62) per file; all other notes, clocks, durations, ties and whammy events remain exact. Twenty-six prior prepared exports retain bytes/reports and eleven unmarked originals retain full native/target hashes. The original GPX files remain unmodified/native (86 on that harmonic); the prepared generated route carries the corrected captured pitch.

Trainer targeted regression: 42 pass, including node-4 marked/unmarked, malformed markers, repeats, ties/chord partners, clone/GP/worker and MIDI/SMF controls. Coordinated source checks pass 193 with two optional skips. Current actual Send checks reject old classic/core, missing/mixed/cached core, altered proof and a marked second part; ordinary scores avoid the extra harmonic core probe. Forty-nine retained Send/focus checks pass; one stale older worker-focus mock reproduces the same failure with the frozen pre-change transfer and is separately documented. The actual helper/receiver imports pass. Chrome/provider transport is mocked; no hardware, live-provider, audible or video-sync acceptance is inferred.

The new MPL source patch alphaTab-tap-node-four.patch is registered after all prior patches: 43 total. Pristine official 1.8.4 classic/core replay matches qualified plan/manifest hashes; offline updater maintenance passes integrity/version/hash/context/asset/license/check-only/install/backup/rollback gates. Integrated source notices, licensing and updater obligations are updated together. A separate source-extension package matches all 57 entries and CRCs. Versions, licenses, unrelated work and old timing/native baselines remain. No catalog replay, commit/push or publication was performed. Hard-refresh Trainer to load both current readers.

[Complete coordinated evidence, use and remaining limits](<../../../Lesson Bridge/docs/NODE4-HARMONIC-RECOVERY.md>). The saved source inventory now has 499 complete generated routes across 500 captures; 97826 alone retains unspecified slash voicing. Its original GPX remains a separate native route.

## Consolidated offline practice regression — 2026-11-17

The complete saved practice corpus passes: 419 capture-generated score routes and 252 distinct original GPX/GP files representing 289 lesson/file references. Classic, core, classic-worker and core-worker readbacks preserve complete native pitches, string/fret, tuning/capo, clocks and ties; 2684 reader/worker cases pass. Real Trainer WaitSession with synthetic correct Poly input completes 79613 generated-score groups and 51782 original-file groups. All 364 qualified explicit Wait exports separately pass source/native/full-release readback. Other explicit Wait guards retain complete normal/native-grace/written-order score routes; no parts are silently dropped. No new runtime, reader, grading or vendor changes were needed.

Three retained GP5 fingerprints (20930/20963/20978) predated the approved nonadjacent grace-sustain fix. Replaying the frozen older timeline reproduces each old hash exactly. Current native tie endpoints prove four longer, correct releases; every other pitch, note, attack, tie and clock is unchanged. The practice baseline records are reconciled with that proof; this is not a new repair. Other 285 retained original comparisons are exact. Original recording-timing statuses/evidence remain unchanged and were not revalidated. No provider requests, live browser, audible alignment or hardware test occurred.

The user will continue additional courses: use targeted per-course GPX and Soundslice checks next and defer another consolidated run until a meaningful batch or shared runtime change. [Full offline result and limits](<../../../Lesson Bridge/docs/CONSOLIDATED-PRACTICE-REGRESSION.md>).

## Countrified marked-course transfer audit — 2026-11-17

All seven Countrified Rock Guitar Guidebook marked lessons have complete generated practice scores and readable original GPX files. The coordinated source fixes one narrowly proved v2 orphan start before an explicit different-fret hammer handoff at an exact barline, recovering 48993 with all 230 notes/21 actual connected ties retained. It reports the one unconnected start mark; provider playback and the native original confirm no tie there. No destination, attack or pitch is removed. Strict/default/timing qualification remains unchanged.

Fifteen actual local imports pass: all seven originals untimed, all five available original drafts, two Soundslice practice imports and normal Soundslice timing for 48990 with 18 supplied/applied points. Draft activation stays disabled. Full original bytes, notes, tuning/capo, clocks and tie links compare exactly; the course retains 1714 notes/57 ties. 72 source Node checks pass (two optional skips); nine exact practice controls and classic/core/stock readbacks pass. No Trainer runtime, alphaTab, receiver/grading/protocol/version change. Original timing still has zero accepted/five draft-only/two guarded pairs; the Soundslice ordinary-timing result is a separate route. Current source inventory: 419 complete generated scores; original timing 95 accepted/143 draft-only/50 blocked across 288 pairs. No full-catalog, live-audio or hardware acceptance is claimed. [Complete course evidence and options](<../../../Lesson Bridge/docs/COUNTRIFIED-COURSE-AUDIT.md>).

## Open D original GPX coverage completed — 2026-11-17

All 13 marked-course GPX originals now pass actual local Trainer untimed imports, expanding the initial two-file coverage. Original bytes, all 6703 notes/519 ties, source tuning/capo, native beat clocks and complete tie links compare exactly after import. Nine original timing routes pass native validation; 49467 needs draft review because its supplied timing lacks the final sounding endpoint. The three performances (49482/49487/49494) retain original untimed/manual imports; source-witness grammar prevents verified recording sync. An additional timed-original import (49458) and draft-review import (49467) pass, with draft activation paused and no autoplay/save. The two earlier originals have identical native fingerprints.

This completion changes documentation/evidence only; no new Trainer/runtime/reader/grading/protocol/version change. Both original GPX and generated practice availability are 13/13; earlier generated-score results remain valid. Overall source inventory stays 412 complete generated scores; original timing is now 95 accepted/138 draft-only/48 blocked across 281 pairs. Other courses were not replayed. The earlier two-original limitation is superseded. [Complete GPX status and scope](<../../../Lesson Bridge/docs/OPEN-D-GPX-AUDIT.md>).

## Open D marked-course practice audit — 2026-11-17

All 13 Soundslice-marked lessons in Acoustic Coffeehouse: Open D now provide complete generated practice scores; three new performance recoveries retain 4523 notes/452 ties. Full course proof retains 6703 notes/519 ties. The first ten captures use Open D; performances explicitly capture tuning one semitone lower with capos 3/0/5. The coordinated source preserves all tuning, capo, pitch/string/fret, attacks and ties while allowing the explicit v2 fretted TAB geometry to retain its captured piano sound preset and writing known navigation signs as guidance. Practice visits each written bar once, without jumps or recording sync. No instrument or tuning is guessed from the course title.

Five actual local imports pass: three recovered practice scores with full Wait/release checks, generated explanation/Skip for 49473, and original GPX timing for 49469. All nine classic/core/stock readbacks match; 32 source tests and 13 exact practice controls pass. The browser harness had confused same-string/same-pitch notes at one onset in different voices; matching source measure/voice/beat resolves that false duration failure without weakening any sustain assertion. The receiver was already correct: no Trainer runtime, reader, alphaTab, grading, protocol or version change. No live audible or hardware acceptance is inferred. The owner requested a bounded practice-first audit, excluding 37 unmarked lessons and deferring catalog replay. Current source inventory: 412 complete generated-score IDs; original timing 87 accepted/137 draft-only/46 blocked across 270 pairs. [Course baseline and verified options](<../../../Lesson Bridge/docs/OPEN-D-COURSE-AUDIT.md>).

## Jazz Discovery Vol. 3 held-out transfer audit — 2026-11-17

All 25 course GPX originals read in the unchanged Trainer; 22 of 24 paired originals pass recording-timing compilation. Original 98100 has musical correspondence differences and 98109 retains an ambiguous boundary hold; original drafts/untimed import remain separate from verified activation. Both can use the generated Soundslice timed score instead. The coordinated source now recognizes explicitly labelled literal full-measure rests without optional fr metadata, preserving native silence, music/ties and supplied boundaries. All 24 generated timing routes pass; 6302 notes and 1021 ties remain. Existing 24 practice GP and 18 practice XML routes are unchanged.

Seven actual local Trainer imports pass across original timing/draft, generated explanation/Skip, practice GP/XML, including earlier successful 87753. Eight older generated preparations and seven original results compare exactly; 55 source Node checks pass, one optional skip. The owner confirmed live extension video/timing access separately; fixture media do not establish audible alignment or hardware acceptance. No Trainer runtime, reader, alphaTab, grading, protocol or version changes. Retained source inventory is now 399 complete capture-generated scores; original timing totals are 86 accepted/137 draft-only/45 blocked across 268 pairs. Earlier rows were retained, not replayed. Defer long regressions until several unfamiliar courses, as requested. [Source baseline, lesson table and limits](<../../../Lesson Bridge/docs/JAZZ-DISCOVERY-3-AUDIT.md>).

## Original bend-timing batch — 2026-11-17

The coordinated source’s timing-only finite-bend witness and mapped bend/whammy curve checks recover four accepted original timing routes (46636/46643/46653/46663) and 19 explicit draft-review routes. All 23 affected local Trainer imports passed before pause; resume finished reconciliation/documentation without repeating them or catalog QA. Original bytes, 704 notes/171 tied continuations and all musical events remain intact. Source/original curve differences are retained as unresolved draft alternatives, with activation/grading paused. No pitch, note, attack, tie or endpoint is removed to fit a recording.

All 35 original native musical fingerprints/features and five prior timing controls remain unchanged. 125 distinct source Node checks pass, five optional skips; eight Python checks pass. The existing receiver/native timing validation remains final authority. No Trainer runtime/alphaTab/host/grading/protocol/version change was needed. Reconciled inventory: 64 accepted, 135 draft-only, 45 strict/draft-blocked original pairs, out of 244; 375 saved complete generated practice-score routes remain. Only 35 affected rows were freshly replayed; other pair evidence is retained. This batch is complete, overall recording synchronization is not. Next recommended phase is held-out unfamiliar-course material when supplied. [Source evidence and remaining limits](<../../../Lesson Bridge/docs/ORIGINAL-BEND-TIMING.md>). No publication or live-provider/audible/physical MIDI acceptance is claimed.

## Original navigation timing batch — 2026-11-16

The coordinated source fixes shared traversal qualification for exact opening pickup markers, initial implicit repeats and existing GP-validated jump/terminal-ending profiles. Strict source music, endpoint/order and native sustain/omission guards remain. Ten original-score pairs now prepare and import explicit v5 drafts: 20970, 81419, 95562, 95576, 97196, 97200, 97212, 97222, 98086 and 98089. All original bytes, 4572 notes/127 tied continuations and native musical fingerprints are retained; unresolved issues remain and timing activation/recording grading stay paused. No new strict timing is accepted.

All 31 investigated originals retain exact native event hashes/features; five prior controls keep their plan hashes and musical events. Fifteen actual Trainer imports pass, including the strict and genuine let-ring draft controls. 133 distinct source Node tests pass, five optional skips; eight final Python checks pass after one transient host-aborted loopback connection. This Trainer runtime/reader/host/grading/protocol/version is unchanged. Source inventory now has 60 accepted, 116 draft-only, 68 strict/draft-blocked pairs; 375 complete generated practice-score routes remain. Only 31 original rows are freshly replayed; other pair evidence remains dated. Overall timing work is not complete: the next largest remaining group is 35 bend contexts. [Source batch and remaining work](<../../../Lesson Bridge/docs/ORIGINAL-NAVIGATION-TIMING.md>). No publication or provider/audio/physical MIDI acceptance is claimed.

## Final coordinated fallback QA — 2026-11-16

The current local sender/receiver combination passes 33 saved browser checks across 19 lessons, including 27 actual imports. Verified flows include strict/draft originals, generated explanation/optional skip, complete GP/selected parts, independent URL/local video with active Wait, partial passages/omissions, qualified XML and explicit untimed manual alignment. One session moves timed GP → XML → passage → reference passage → full GP without stale anchors/reference or changed musical events. No autoplay/save or note/tie removal. The final test compares musical events rather than regenerated IDs/omitted expression metadata. No receiver/reader/host/grading/runtime fix was required.

117 source Node checks pass (three named optional skips), 89 Trainer receiver/media checks pass and nine Python checks pass. The source inventory retains 375 complete generated-score IDs with unchanged capture hashes; no fresh whole-catalog conversion replay is claimed. Retained original-timing audit: 60 accepted, 106 draft-only, 78 strict/draft-blocked pairs, out of 244. These limits do not mean unavailable practice scores. XML expressiveness and conservative passage boundary limitations remain documented. All requested checklist features have qualified implementations; manual timing repair and broader notation support remain evidence-led follow-ups. No new score/sync count, version, package build or publication. No live provider/audible/physical MIDI acceptance inferred. [Final source QA matrix and remaining limits](<../../../Lesson Bridge/docs/FINAL-FALLBACK-QA.md>). This reconciliation is at its stopping point.

## Qualified source practice MusicXML — 2026-11-16

The coordinated source now supplies explicit practice MusicXML only after complete per-part source-proved GP/XML signature equality. This unchanged receiver handles it through ordinary v2 score-only import and exact existing reader proofs. Default display is rhythmic TAB, written bars once, no recording anchors; actual pitch elements, source tuning/string/fret, chord attacks and ties remain. Native expression is omitted with supported written guidance. Existing independent reference-video v6 is separate.

Two actual local XML imports (87750, 98074) preserve 433 notes, one tie, 426 Wait groups, every source pitch/position and full sustain endpoint; offered/loaded XML bytes match, no autoplay/timing. Three reserved expressive cases stay XML-blocked, with GP recovery intact. A 95578 retry preserves earlier GP preparation. A two-part chord/tie reader regression passes. 38 source Node and four focused Python checks pass. Initial string-number mapping and non-guitar HTTP fixture assumptions were corrected without reader changes. No alphaTab/receiver runtime/grading/version change, no new complete-song or verified-sync count; no live provider/audio/physical MIDI acceptance inferred. [Source MusicXML contract and evidence](<../../../Lesson Bridge/docs/PRACTICE-MUSICXML.md>). Restart the visible source helper/reload Bridge; this Trainer needs no new runtime update for this task. This bounded task is at its stopping point.

## Explicit source passage practice — 2026-11-16

The coordinated private source now prepares an explicitly selected original written-measure range with included/omitted ranges in the offer and score titles. All source parts remain by default; explicitly selected parts name omitted parts. Tied cut-edge bars, similes, missing meters and unsupported source content are conservatively guarded. No note/tie flags are removed to force a cut. The existing practice GP/reader proofs and score-only version-2 receiver remain unchanged; optional reference video uses the existing independent v6 route.

Actual local imports of 87750 measures 2–15 and 95578 measures 2–9 preserve all 95 notes, 11 connected ties, 72 Wait groups, source pitches/positions and full sustained endpoints. Loaded bytes equal offered bytes; no timing/autoplay. The loaded title itself discloses omissions. Tested 97232 tie-boundary cut stays blocked. A two-part reader regression retains both tied parts; 39 targeted source tests pass. Range edits invalidate Send. No receiver runtime, alphaTab, grading, protocol or version changes; no new complete-song or verified-sync count. No live provider/audio/physical MIDI acceptance inferred. [Source passage contract and evidence](<../../../Lesson Bridge/docs/PARTIAL-PASSAGE.md>). This task is at its stopping point.

## Source blocker reporting — 2026-11-16

The coordinated private source now displays independent attempted conversion/timing/practice failures and the fallback actually verified. Score-only or independent-reference practice, normal untimed manual alignment, pending choices and full failure are distinguished. Individually verified parts disclose omitted others; partial passages are not promised. Report changes do not alter GP bytes, source proofs, notes, ties, timing, readiness or this receiver runtime.

Five saved controls and three actual local imports retain 1773 notes, 80 ties and 1415 performed Wait groups, full sustained endpoints, source positions and exact applied anchors for the timed case. 97222’s missing endpoint and 95578’s unsupported timed bend retain complete score-only practice. 82233 remains a normal timing mismatch; 87750/98074 retain success. 39 targeted source tests and isolated restoration/stale-state controls pass. No new reader/grading/protocol/version change, new score recovery or new synchronized lesson; no live provider/audio/physical MIDI acceptance inferred. [Source reporting contract and evidence](<../../../Lesson Bridge/docs/BLOCKER-REPORTING.md>). This task is at its stopping point.

## Source capability-based timing recovery — 2026-11-16

The coordinated private source now chooses timed-practice recovery by the existing strict exporter’s complete source/native musical proof and repeat order rather than its first normal-error string. All timing boundaries/endpoints remain mandatory. This Trainer runtime, reader and grading are unchanged; existing version-2 validation still owns final timing application. Three actual local imports preserve full notes/pitches/attacks/ties/releases and complete Wait groups: 87750 retains its exact active media anchors; 97222 (missing endpoint) and 95578 (unsupported timed bend) remain score-only. Two normal controls retain their behavior. 82 source Node tests pass, two optional skips, plus isolated UI error/summary-independent recovery and refusal controls. No new saved synchronized lesson or practice-score count is claimed; 375 complete-score routes remain. No provider/audible/physical MIDI acceptance, version change or publication. [Source contract and evidence](<../../../Lesson Bridge/docs/CAPABILITY-TIMING-RECOVERY.md>). This bounded task is at its stopping point.

## Independent reference recording with practice scores — 2026-11-16, local only

Owner-authorized coordinated sender/receiver change adds strict lesson-v6 with recordingMode reference-only and the independently advertised reference-only-v1 capability. Both score and recording are required; timing, draft/plan, retention and extra fields reject. Resource bounds and versions 1–5 remain. Saved automatic-import preference stays intact; local-choice still requires a file and Import. Older receivers receive no offer from the updated sender. No recording bytes or paths cross the sender.

New js/practice-reference.js uses existing HTML/YouTube player handlers with independent controls beneath the score. It has no score state, native host, transport, MIDI or grading dependency. It does not call mediaControls.importLesson or create provisional alignment. Video play, pause, seeking and rate follow its own player; score Play/Wait/loops/tempo remain separate. Nothing plays or saves automatically. The reference is temporary, unloaded on a new score or explicit Unload, with local blob revocation. Saving a score does not retain it. A recording load failure leaves any successfully opened score available through the existing import failure notice.

Six actual local popup/helper/Send/import cases cover saved 95578 linked/local media, 97218 tremolo, and 97232 both parts/each part. All 1985 unique source notes, 181 ties and 1384 Wait attack groups, string/fret/tuning/capo and full sustained endpoints survive; offered and loaded GP bytes match. A real generated MP4 verifies video dimensions, no autoplay, independent play/seek, score Reset, unload/new-score cleanup. Final both-part 97232 also starts this app's actual Wait controller: it leaves video paused, and video playback leaves the active Wait target and score ticks unchanged. The rendered score/reference UI was inspected. Saved 20930 is a normal-score negative control, not forced into practice conversion.

89 targeted receiver/schema/media tests pass; 61 Bridge tests pass plus one existing optional skip. Exact schema/capability, no timing fallback, unsupported/spoofed destination, permission decline, full score proofs, explicit/reversible choice, saved preference, mandatory local-file review and v1–5/media regressions are covered. Initial browser assertions used realtime trainer state instead of waitTrainer; the corrected active-Wait check passes. Source helper/converter and all alphaTab bundles/42 registered patches are unchanged. No version/publication or installed-provider/live YouTube/audible/physical MIDI acceptance is claimed. The saved score inventory remains 375 complete; this adds an unsynchronized reference option, not verified sync. Reload the private sender and hard-refresh this Trainer to try it. [Bridge reference-video contract and saved-case evidence](<../../../Lesson Bridge/docs/PRACTICE-REFERENCE-VIDEO.md>). This bounded task is at its stopping point.

## Generated Soundslice explanations and existing optional skip — 2026-11-16, local only

The coordinated source project now supplies qualified generated music-only GP scores with this application's existing version-4 explanation plan, without requiring an original GP file. Five reserved saved cases (87753/87754/87755/98063/98064) retain all 1328 written notes and 11 ties across 209 musical visits and 63 labelled explanation intervals. Thirty source/readback/worker/native-compiler checks preserve actual notes/ties and practice targets. Actual local popup/helper/Send/import and optional Skip to music clicks pass for all five; seeking reaches the next verified timestamp and leaves native practice timelines unchanged. No autoplay/save. Source readiness also probes this exact loaded reader/pure compiler before offering the lesson; duration/import validation stays here.

No receiver runtime, grading, media-control or alphaTab change was needed. The existing Recording/Media Sync Skip to music control is optional and visible during a verified explanation. It seeks to the next musical visit without deleting or relabelling any score notes/ties. Commentary is source-evidenced complete silence; ordinary rests, labels on music and long recording gaps never become explanations. A final explanation cannot invent another music section.

Three reserved saved cases (20926/20935/20951) lack final timing endpoints and remain guarded, while their existing score-only exports remain separate; explicit untimed recovery is checked. New source scope is a strict single-stringed-staff witness with verified musical navigation; unknown grace/expressive/multi-part/jump contexts remain guarded. Original-file preparation and prior v1–3/Wait/normal routes remain independent. Retained original workflow checks pass import, local choice, capabilities, invalidation and explicit without-timing. Original saved comparisons preserve two prepared plans and two existing mismatch guards exactly. 170 source Node tests pass (four optional skips), five final Python tests pass. [Bridge saved-source explanation/skip evidence](<../../../Lesson Bridge/docs/SOUNDSLICE-EXPLANATION-RECOVERY.md>).

Reload Bridge/restart its visible helper, select the captured Soundslice score and matching recording/timing, keep explanation-aware timing on, Prepare/Send and review. Choose Recording in Trainer and use Skip to music during a break, either in the player panel or Media Sync. The existing 375 saved score routes are unchanged; only five explanation timing routes were newly qualified. Generated native expression may differ; no new installed-provider/audible/physical MIDI acceptance or version/publication claim.

## Approved terminal multi-part clock — 2026-11-16, local only

The owner explicitly approved the shared terminal-measure extension. Both complete 97232 parts now import: 338 notes, 104 ties, 225 Wait groups and every source pitch/position/attack/release. The final chord sustains 4320 ticks, followed by its explicit 120-tick rest. The GtsPerformedBarTicks=4440 marker is checked against a final written 4/4 measure, 1–8 single-staff guitar parts with one sounding voice each, exact native lengths 3840–4440 and maximum 4440, tied/rest overflow and no navigation/repeat/swing/free-time/simile ambiguity. Shorter companion events keep their durations. Unmarked GP never enters this branch. Classic/core, GPIF import/export and worker JSON preserve the marker; Bridge checks loaded classic and cached core before a prepared offer. No grading, host or recording-timing changes.

Twelve full per-part source/reader/worker checks, three actual local Prepare/Send/Trainer imports, and old/mixed/missing/cached-reader refusal controls pass. Fifty-two earlier complete practice timelines remain identical except newly available first-part choice metadata. Three ordinary original GPX files compare identically pre/post in classic/core: model pitches/notes/ties/curves/clocks and exact standard MIDI bytes. Native unmarked controls retain nominal timing; malformed marker/shape controls reject. 106 Bridge tests pass and 55 Trainer tests pass, two optional skips in each suite. New terminal reader tests cover GP/worker/re-export, normal/SMF MIDI, reversed parts, actual full tie/rest and invalid shapes. Native fixture note-registration order and SMF-handler assumptions were corrected in the test harness.

All 42 registered patches replay from saved verified upstream to exact classic/core hashes; updater maintenance passes. The MPL source patch, manifest/hash records, notices and both updater documents are updated. Version stays 1.8.4, application stays 1.0.1. All 375 saved IDs now have a complete capture-generated route; only 97232 route evidence was refreshed and recording timing was not rerun. [Bridge terminal evidence and inventory](<../../../Lesson Bridge/docs/TERMINAL-PART-RECOVERY.md>). Hard-refresh Trainer, reload source bridge and restart its visible helper. Keep all parts, Prepare/Send, review and choose Wait; hold the final tie. Native expression and score-only written-order limits remain disclosed. No live-provider/audible/physical MIDI acceptance, commit or publication. Earlier pending-approval notes below are historical.

## Terminal multi-part overfull diagnosis — 2026-11-16, local only

97232’s first part ends with a 3840-tick chord, a 480-tick tied continuation and a 120-tick rest in written 4/4; the second part occupies 3840 ticks. Saved source rational clocks confirm 4440/3840. A diagnostic source-guard bypass yields all native model notes but this current reader’s final tick lookup ends at 3840. Trainer practice loses the tied continuation, so the bypass is not a successful recovery.

An ignored isolated terminal-measure clock candidate passes both-part GP reimport through the unchanged Trainer practice module: 338 notes, 104 ties, 225 Wait groups and every root’s complete release. The final first-part chord sustains for 4320 ticks and its rest ends at 4440. No notes, attacks or ties are removed or altered. The proposed extension must qualify complete source extents, preserve shorter companion parts and reject old/mixed receivers. This is diagnostic proof only; no production reader/host/grading change has been applied. Full classic/core/worker/MIDI/browser/updater qualification and bounded guards remain after separate authorization. [Bridge proposal and isolated evidence](<../../../Lesson Bridge/docs/TERMINAL-PART-RECOVERY.md>).

Inventory remains 374 complete generated scores plus one complete selected part; the first part is not promoted. Both projects’ notes and inventory record the blocker and isolated proof. No new live-provider, audible, physical MIDI, publication or version acceptance.

## Written navigation, tied pickup and trill practice acceptance — 2026-11-16, local only

Both saved captures 95582/95586 now generate complete practice scores through the source bridge and actual local Trainer imports: all 2105 notes, 288 actual ties and 1083 Wait groups retain their sounding pitches, positions, attacks and full releases. The existing reader supports native first-bar anacrusis; source qualification now preserves 95582’s explicitly marked 960-tick tied pickup instead of inserting a nominal gap. Known v3 navigation is validated and omitted for written-bars-once practice. The captured plain tro:1 note retains visible Trill guidance and its single base-note Wait target; no unspecified auxiliary pitch/attack is added.

107 source tests pass (two optional skips), 14 full reader/worker checks pass, and 50 prior complete Trainer practice timelines/reports are unchanged. No Trainer runtime, reader, grading or protocol changes were needed. Inventory is 374 complete generated scores and one complete selected-part route (97232); none remains saved-score-only. Other 373 route rows retain earlier provenance; this is not a fresh whole-catalog timing audit. [Bridge evidence and current inventory](<../../../Lesson Bridge/docs/DIRECTIONS-ORNAMENT-RECOVERY.md>).

The imported other-chat QA suggestions are reconciled in [the status checklist](<../../../Lesson Bridge/docs/FALLBACK-QA-STATUS.md>). General practice XML, simplified-score plus unsynchronized video, broader timed capability selection and comprehensive blocker/passage recovery remain separate product work. This batch is complete locally. Reload source bridge/restart its visible helper, review and choose Wait. Written bars once, ties held, trill instruction followed independently; no recording anchors. Live provider, physical MIDI and audible acceptance remain separate. No version bump or publication.

## Approved short 12/8 clock and bend valley — 2026-11-16, local only

The owner explicitly approved both shared reader fixes after the isolated proposal. Classic/core preserve marked internal 12/8 measures of exactly 5520 ticks with a single matching voice, keeping written meter and full boundary ties. GPIF zero bend midpoints are now present data, and interior valleys remain native Custom curves instead of losing their middle pitch. Ordinary monotonic bends and unmarked nominal measure clocks retain native behavior. No grading, recording timing, receiver protocol or host change was needed.

95578 now imports as a complete capture-generated score: 1328 notes, 69 ties, 943 Wait groups, complete releases and bend targets. Together with 95567/95572 the three actual local Prepare/Send/Import checks preserve 5885 notes, 495 ties and 2749 groups. Nineteen supported full reader/worker checks pass; stock's 95578 clock mismatch is an explicit negative. Old/mixed/missing/cached reader controls send nothing; independent clock/valley and second-part valley cases pass. Forty-nine prior complete reports/timelines are identical against the prior reader.

146 Trainer tests pass (two optional skips), including new classic/core GP/worker/re-export, repeats, normal/SMF MIDI, zero midpoint, complete 1680-tick sustain, malformed clocks and ordinary controls. 255 Bridge tests pass (two optional skips). All 41 registered patches replay from verified upstream to exact hashes; updater maintenance passes. Two new MPL patches, manifest and qualified plan hashes, source notices and mandatory future alphaTab instructions are recorded. Version stays 1.8.4; application stays 1.0.1.

Inventory: 372 complete generated, one selected-part-only (97232), two saved-score-only (95582 directions / 95586 tro); none without a verified saved route. Only the three requested route rows were refreshed, with older evidence provenance retained for the rest. [Bridge evidence and current inventory](<../../../Lesson Bridge/docs/TIE-CLOCK-RECOVERY.md>). Hard-refresh Trainer/reload Bridge/restart its visible helper, review and choose Wait. Written bars once, ties held without another attack, no recording sync. Live provider, audible and physical MIDI acceptance remain separate. No commit, push or publication; earlier pending-authorization notes below are historical.

## Shared source tie-start recovery and short-bar diagnosis — 2026-11-16, local only

The coordinated source fix now produces complete 95567/95572 practice scores. This unchanged Trainer imports both through actual local Prepare/Send/Import and retains all 4557 notes, 426 connected ties, 1806 Wait groups and complete sustained releases. Five source start marks have no connected destination before the next different-fret attack; saved provider kernels and native-original comparison confirm independent attacks. Every actual note/attack/tie remains. No Trainer runtime, grading, host or vendor patch was changed in this batch.

Fourteen full reader/worker checks and 55 source regression controls pass. Forty-seven earlier complete Trainer practice timelines remain identical. Current inventory: 371 complete capture-generated scores, one selected complete part (97232), three saved-score-only (95578/95582/95586), none without a verified saved route. Only three inventory rows were refreshed; other evidence keeps its original provenance.

95578 remains production-blocked. Its internal 12/8 bar occupies 5520 ticks, creating a nominal-clock tie gap in native GP. Once that is isolated, a separate reader loss discards a zero midpoint and flattens a bend valley (+1 to 0 to +0.5). A staged candidate preserves 1328 notes, 69 ties, 943 Wait groups and complete releases through this application's practice normalizer. That feasibility proof is not a production qualification; the separate reader changes require explicit authorization, classic/core/browser regression checks and alphaTab patch/updater registration. The earlier bend-task statement that its bends passed did not reach this complete-readback failure. [Bridge evidence and isolated proposal](<../../../Lesson Bridge/docs/TIE-CLOCK-RECOVERY.md>).

Reload Bridge/restart its visible helper to try the two repaired scores, then review and choose Wait. Written bars once, ties held without another attack; source tempo/swing/repeats and recording sync are omitted. Physical MIDI, audio and live-provider acceptance remain separate. No commit, publication or version bump.

## Shared harmonic pitches and alphaTab updater obligations — 2026-11-16, local only

The owner explicitly authorized the bounded shared reader extension for captured pinch harmonics after native GP could not preserve 91151’s sounding pitch and source TAB together, and required instructions for future alphaTab updates. All three requested IDs now provide complete capture-generated practice scores: 91151 plus the identical bass captures 97125/97126. Across the three IDs, all 803 notes, 106 ties and 685 Wait groups remain; two unique scores contain 424 notes, 56 ties and 362 groups.

Natural node 7 at fret 7 retains native open-string +19, producing the bass chord MIDI 52/57/62 with its two tied continuations. For captured Pinch/node 5, `GtsPinchHarmonicSemitones` numeric 5 selects the source +5 interval while retaining type/node/fret/ties/vibrato. Source A-string fret 12 therefore sounds MIDI 62; an ordinary unmarked GP still sounds native MIDI 81. Other types/nodes and malformed marker values keep native interpretation. This is a source-marked shared rule, never a lesson-ID override. No grading or recording-validation change.

The classic/core patch includes model/clone, GPIF read/write and worker codecs. Bridge’s prepared Send checks both readers and refuses old/missing/stale-cached/mixed installations without an offer. Hard-refresh Trainer, reload Bridge and restart its visible helper. Affected downloaded GP files require this reader; stock players may play those pinch notes differently. Wait visits written bars once and omits recording anchors/repeats/source tempo, as disclosed.

Evidence: three actual local Trainer Prepare/Send/import cases, all source pitches/notes/attacks/full tied releases, 19 complete supported reader/worker checks and two expected stock incompatibility controls. The saved provider kernel independently confirms pitch. Complete 91151 normal/SMF event traces change only its two fresh pinch keys from 81 to 62, preserving every time, length, count and other pitch. Forty-four earlier practice reports/timelines remain exact. The related Trainer suite has 50 passes; Bridge has 267 focused Node passes/two optional skips plus three Python checks. Native tests include both worker codecs, malformed values, repeated ties, normal/SMF MIDI, GP re-export and ordinary controls.

The new patch is registered in `tools/alphatab/patches.json`, manifests/hashes and MPL source notices. The full 39-patch updater stack reproduces the exact qualified classic/core hashes from pristine 1.8.4; updater maintenance tests pass conflict/hash/version/integrity/missing-file/rollback controls. Both [the upgrade checklist](ALPHATAB-UPGRADES.md) and [updater README](../tools/alphatab/README.md) now require preservation and regression of this marker when changing alphaTab. Do not retire it merely because an upstream import succeeds.

The current saved inventory has 369 complete generated scores, one selected-part-only and five saved-score-only, with no remaining ID lacking a verified saved route. Only the three harmonic rows were refreshed; recording readiness and the other 372 rows retain their prior evidence. [Bridge harmonic evidence and current inventory](<../../../Lesson Bridge/docs/HARMONIC-RECOVERY.md>). Private artifacts remain in Bridge’s ignored `dist/harmonic-recovery-20261116`. Live provider, audible and physical MIDI acceptance are separate. No app/vendor version bump, commit or publication.

## Shared bend practice acceptance and inventory reconciliation — 2026-11-16, local only

The owner authorized the six remaining bend cases and coordinated dev notes. Bridge’s practice-only source qualification now handles bounded v2/v3 returning/held bends, the evidenced v3 octave semi-harmonic and an explicit returning tied grace. Five of the requested six complete; 95578 retains an independent 240-tick gap between a short bar and a tied continuation. Its saved GPX remains readable. No source note, attack or tie was removed or fabricated.

Reconciliation found four additional recoveries from the same rule: 215/239/251/95583. The nine complete Wait scores retain 5259 notes, 370 ties and 3586 Wait groups. Five are newly available capture-generated routes (95554/95555/95563/95573/95583); 215/218/239/251 already had normal or explicit native-grace routes. This adds no new verified recording sync and makes no newly scoreless-lesson claim.

Trainer runtime, grading, receiver and vendor files were unchanged in this batch. Existing enabled written bend ranges accept the written range rather than grade the exact contour; tied continuations sustain without another attack. The existing nonadjacent grace fix is required for 218. Source frets/tuning/capo and native octave semi-harmonic pitch survive. Wait exports omit repeat/jump traversal, recording anchors, source tempo and swing; native expression and short-grace timing remain disclosed.

Evidence: 63 full source/native/worker checks across Bridge, Trainer classic/core and stock readers; nine real local Trainer download/reopen/import cases and five prepared-practice Send/import cases; every Wait attack and full release; initial bend-pitch acceptance and outside-range rejection. Old/stale receiver support, disabled ranges and altered proofs remain guarded. Thirty-five earlier reports and complete Trainer timelines remain identical. Provider/Chrome transport is mocked, while actual helper conversion and Trainer import run. Physical MIDI/audio and installed-provider acceptance were not tested.

The full saved inventory now has 366 complete capture-generated scores, one complete selected part with another blocked, five readable-saved-score-only cases and three with no verified saved route (375 IDs total). All 305 Wait exports pass actual Trainer notes/ties/attacks/releases and all 244 saved score files import; saved-file provenance and source equivalence are separate. Recording timing remains the separately dated earlier audit. The next shared investigation is two non-octave harmonic patterns in 91151 and 97125/97126 (the latter share one capture). [Bridge evidence and reconciled inventory](<../../../Lesson Bridge/docs/BEND-FAMILY-RECOVERY.md>). Private evidence lives in Bridge’s ignored dist/bend-family-recovery-20261116. No app build/version/cache change, commit or publication.

## Shared nonadjacent grace-tie sustain — 2026-11-16, local only

The owner authorized continuing the nonadjacent grace-tie family with saved captures and coordinated fixes. Lesson Bridge now qualifies complete explicit Wait scores for 20930/20963/20978: 664 original notes, four ties and 281 Wait groups are retained. These lessons already had normal conversion routes; this adds three repaired practice fallbacks, not three newly playable lessons. A fourth structurally affected capture, 218, remains blocked by a separate source bend context.

The same-string grace origin is explicitly tied to the group's main note while a different string plays an intervening grace. Bridge's consecutive-slot source check rejected this valid connection. Native GP retained the written tie, but the full receiving proof exposed Trainer's equivalent consecutive-slot restriction: the first practice note ended at 1980 instead of its complete tied release at 2400 in the development case.

`score-playback.js` now retains that sustain only when reciprocal native tie pointers, identical pitch/string/fret, one voice/bar and a complete played grace group in the same occurrence prove it. Both on-beat and before-beat groups qualify: Wait output uses the former; the saved normal GP5 exports use the latter. Every intervening grace must use other strings and the same grace kind. Missing playback events, rests, mixed kinds, expressive ambiguity, a same-string reattack or a repeat jump cannot bridge the gap. Native notes, ties, generated playback and attack flags are unchanged. Only the actual root's sustained release/duration and destination linkage are corrected. Recording-plan safety evidence remains unchanged; no vendor patch or grading-rule change.

Prepared practice Send now checks the selected Trainer's actual cached playback module before offering such a score. The old, stale or missing module offers nothing and requests an update/refresh. This detached check changes no score, transport, preferences or storage. Ordinary v2 review/no-autoplay/no-autosave behavior remains. Manual local-file imports keep their existing general behavior.

Acceptance: all three explicit Wait download/reopen/Send/import flows pass every source note/tie, all 281 Wait groups and full sustained releases in the actual Trainer. Twenty-one full-source reader/worker checks cover Bridge, Trainer classic/core and stock pinned readers. Forty-two before/after comparisons cover both Wait GP and retained normal GP5 across these variants, preserving all note/attack/native tie/written-event data and timing safety evidence. The 21 Wait variants overlap and are not double-counted. Thirty-two previous complete practice reports and full Trainer timelines remain identical; eight independent guards remain identical. Bridge focused tests: 227 pass/two optional fixture skips; Trainer: 47 pass/two optional fixture skips (including 13 new sustain tests). Three Python dispatch checks pass. Old/stale/missing receiver and tied-second-part no-send checks pass.

Private evidence remains in Bridge's ignored `dist/nonadjacent-grace-recovery-20261116`; its `docs/NONADJACENT-GRACE-RECOVERY.md` records the frozen split, source semantics, initial failed sustain proof and corrected explicit-download browser route. The saved GP5 files are normal-export comparison evidence, not newly downloaded originals. New retained tests are `tests/nonadjacent-grace-tie.test.js` here and the Bridge source/capability/comparison tools. Both projects' dev notes, TODO and architecture are updated. A new local Bridge package matches all 57 source entries because pre-Send code changed. No application/helper/extension version, vendor, permission, commit, push, release or deployment change.

Hard-refresh Trainer, reload Bridge and restart its visible helper. In Wait, hold the first grace through the other-string grace and its tied main continuation, while striking the other main-note string as written. Explicit Wait uses written bars once without recording sync/source tempo/swing/repeats. Normal conversion remains available. Physical MIDI, audible playback and live provider alignment remain unverified. This family is at its stopping point.

## Shared tremolo and beam practice acceptance — 2026-11-16, local only

The owner authorized the remaining tremolo/unknown-beam family using saved captures and coordinated developer notes. Lesson Bridge now generates complete practice scores for 97218 (Ice & Fire / Solo) and 97230 (Laurel / Melody). All 432 source notes, 89 required repeated note occurrences and 65 ties survive; actual Trainer imports pass all 353 Wait groups. Groove Shop now has 25/26 complete all-part capture conversions plus 97232's complete explicitly selected second part. Its overfull first part remains guarded.

The existing native reader retains tremolo shorthand, but the practice normalizer exposes only one attack per written beat. An isolated original-GPX probe confirmed this shortfall. Rather than changing receiver grading or adding a vendor patch, the separate source-side practice exporter materializes the five proved tremolo beats into 12, 8, 4, 8 and 12 explicit chord attacks. Full duration, chord/string/fret identity, surrounding ties and later tuplet indices are retained. The first repetition is labelled Tremolo (written attacks); no native tremolo sign remains to repeat those notes again. Wait expects every displayed repetition. Native shorthand in other original imports is unchanged and is not newly certified as complete tremolo grading.

The beam case contains exact v3 `__beam__:1` on `grace:1`, a scalar unconsumed by the saved provider event reader. Bridge preserves the complete grace note and its slide, using native beam appearance. It does not ignore other unknown beam/note fields. Tied/expressive/alternating tremolos, unsupported contexts and source ambiguity remain guarded. These are score-only practice recoveries: no new recording sync, source tempo/swing/repeat promise or strict-timing bypass.

Acceptance: two real popup/helper/Send/Trainer imports pass with exact loaded bytes, no recording/sync, no autoplay and all Wait groups exercised. Fourteen full-score readbacks cover Bridge, Trainer classic/core, stock pinned readers and three classic-worker JSON roundtrips per score. Every pitch/string/fret/chord, tie, clock, sustained endpoint and the beam-associated grace slide matches. The independent tremolo oracle uses tiny kernels extracted from a hash-checked saved provider file, not production expansion counts. Thirty earlier successful practice reports/proofs and eleven independent guards remain identical. Focused Node checks: 208 pass, two optional fixture checks skipped, zero failures; 19 new family tests included.

Private evidence remains in Bridge's ignored `dist/tremolo-beam-recovery-20261116`. Its `docs/TREMOLO-BEAM-RECOVERY.md` records the source contract and stopping point. Reproduction uses the existing helper/browser runners and new `tools/verify-tremolo-beam-readback.cjs`; no private source material is copied into this project. Both projects' dev notes are updated. Trainer runtime, grading, vendor and receiver code are unchanged. Restart the visible Bridge helper/reload Bridge to activate; installed permissions, live provider alignment, audible playback and hardware MIDI remain unverified. No version, package, commit, push, release or deployment change. This family is at its stopping point.

## Shared native grace-tie acceptance — 2026-11-16, local only

The owner authorized continuing the source-side pre-bent grace/tie family and updating both projects. Eight complete generated Wait scores now pass actual Trainer import: 94338, 95546, 95550, 95559, 95565, 95717, 97226 and 97253. The two Groove Shop cases were previously blocked capture conversions; the other six gain an additional verified fallback, not six newly playable lessons. All 4,714 written notes and 587 source ties remain, and all 2,901 required Wait attack groups pass. Tied continuations are held, never counted as fresh attacks.

No Trainer runtime, grading, vendor or receiver change was required. The current native model already retains contiguous grace ties and explicit constant integral pre-bends into the following release. Bridge now permits these only through its separate score-only practice proof, retaining source connection/attack-order checks and complete native readback. Native 120-tick grace timing is disclosed and can differ from provider timing; no new rhythm substitution was needed for these eight scores. Strict original timing and timed practice do not inherit the recovery. Known written 8va in 97253 remains visible while sounding string/fret pitches are unchanged. Dangling grace ties are explicitly rejected rather than removed as ordinary hammer annotations.

Acceptance: eight actual popup/helper/Send/Trainer browser cases pass with exact loaded bytes, no recording/sync, no autoplay and every Wait attack tested. Fifty-six full readbacks cover Bridge, Trainer classic/core, stock pinned reader and classic-worker JSON roundtrips. All raw note counts and both tie endpoints match exactly; complete sustained releases match the raw oracle. Explicit initial pre-bent pitches pass the actual Wait range matcher; outside-range pitches fail. Twenty-two earlier saved practice routes retain identical complete reports and proof signatures. Coordinated focused Node tests passed 279 checks (two unrelated optional saved fixtures skipped); the final expanded grace-family suite passes 16 checks.

The 19 affected saved captures were frozen before changing rules. Development used 97226/20930/95550, with the other 16 reserved. Seven complete scores passed the first shared candidate; an independently exposed 97253 octave-sign guard was then proved separately. Eleven remaining Wait guards concern nonadjacent ties, other unsupported bends, a dangling source tie or unknown note data; existing normal/native-grace/original routes remain separate. No raw tie was silently removed from any accepted score.

Private evidence is retained in the separate Bridge project's ignored `dist/grace-tie-recovery-20261116`. Its `docs/GRACE-TIE-RECOVERY.md` records the route table, source semantics and stopping point. Retained reproduction uses `tools/audit-practice-parts.cjs`, `tests/run-practice-parts-browser.cjs`, and new `tools/verify-grace-tie-readback.cjs`; no lesson data is copied here.

The owner's TAB-only question is design guidance: a usable simplified TAB score must retain proved notes/chords/ties and readable disclosed rhythm; verified video synchronization is separate, and unknown pitch/attack/sustain data cannot be blindly stripped. No new TAB mode or hidden receiver bypass was implemented. Both projects' dev notes are updated. Reload Bridge/restart its visible helper to activate. Actual installed permissions, provider audio and physical MIDI remain untested. No package input, version, commit, push, release or deployment change. This contiguous grace/pre-bend batch is at its stopping point.

## Shared practice-part and short-grace imports — 2026-11-16, local only

The owner authorized coordinated follow-up to the saved fallback QA and timing audit. Lesson Bridge now qualifies complete source parts independently, keeps all parts when combined readback passes, and requires explicit part selection when another part remains blocked. Four saved captures retain both parts (97198/97206/97214/97224); 97232 accepts only explicitly selected part 2 while the overfull part 1 stays guarded. Two further complete scores (97202/97234) retain every grace/main note through disclosed approximate short-note notation. No lesson-ID exception, trimming, missing attack or tie removal is used.

The existing Trainer runtime, reader, practice logic and receiver needed no changes. Bridge preflight now verifies every included part in the exact loaded Trainer reader, including each part's bend-range capability and proof. The ordinary lesson-v2 score-only offer remains unchanged. Actual Trainer import retains all included notes, chord groups, original source positions, tuning/capo, tie links and sustained endpoints. The existing practice-track selector chooses among the retained parts; the fallback never silently substitutes an accompaniment. No recording or sync is attached to these Wait scores, no playback starts, and no automatic saving occurs.

For the two short-grace cases, native 120-tick grace allocation would erase a following 120-tick main note. The separate practice exporter writes a labelled ordinary 60-tick grace followed by the 60-tick main note, preserves following ties, and discloses approximate rhythm. Normal conversion and strict timing witnesses retain their earlier guard. This is not a new timing or technique-grading rule.

Seventeen isolated browser cases pass: 13 imported multi-part/selected-part outputs, two correct no-offer guards, and two imported short-grace scores. Actual popup, production helper and Trainer import are exercised with mocked Chrome/provider transport. Every included note/tie and every Wait attack is verified in the receiving application, with exact offered/loaded bytes and paused playback. The targeted selected-part source-change/download check additionally confirms no stale partial Send after changing scores and independent score download. All original source hashes remain exact. Three evaluation cases were reserved before their rules changed and passed without individual exceptions.

Coordinated checks: 265 focused Node tests pass (two unrelated optional fixtures skip), 19 Python tests pass, and 15 previously accepted saved captures retain identical complete reports/signatures. Private manifests, full source witnesses, generated outputs, browser logs and source-matching package verification remain in the private Bridge ignored `dist/track-recovery-20261116`; no lesson material is copied here. Retained reproduction tools are Bridge's `tools/audit-practice-parts.cjs` and `tests/run-practice-parts-browser.cjs`; the detailed report is its `docs/PRACTICE-PARTS-RECOVERY.md`.

Trainer runtime/vendor/version and all existing local edits remain untouched. No owner screen, physical MIDI, audible provider media or installed permission acceptance is inferred. Reload the local extension and restart its visible helper to activate. Remaining source grace-tie, tremolo, unknown beam and overfull-part guards are explicit. No commit, push, release or deployment; this coordinated batch is at its stopping point.

## Shared finite carry audit across saved lessons — 2026-11-16, local only

The owner requested a wide net after 97483 rather than lesson-specific patches. The coordinated saved-input audit covers 375 lessons and 244 original/timing pairs (207 distinct original files). The earlier within-bar tie rule also recovers saved 98064. This follow-up fixes the same false-hold family in 98063: a completed ordinary cross-bar tie and a plain vibrato note were both extended to a later attack despite known finite releases. It adds no lesson-ID rule or vendor patch.

`score-playback.js` now keeps a bounded pending ordinary-tie chain per native track/staff/voice/string while visiting the actual performed bars. Each continuation requires reciprocal native pointers, exact pitch/string/fret, actual native membership, finite positive clocks, the expected next tick and contiguous written/performed bar order. A completed chain discharges only its own provisional ambiguous carry. Repeat jumps, missing origins/destinations, altered/malformed evidence and expressive/let-ring contexts cannot do so. Native practice events still carry the complete tied sustain; the unchanged timing compiler rejects any real tie spanning an inserted recording break.

The pinned native `_getNoteDuration` establishes that standalone ordinary vibrato does not extend note duration. The normalizer therefore accepts its finite native release only for known vibrato enum values and otherwise plain non-tied native notes with full clock/membership evidence. Let-ring, bends, slides, grace/dead notes, fermatas, custom playback marks and unsupported effects retain their guards. Written vibrato and the existing practice gesture metadata are unchanged. No grading duration, note, TAB position, score byte or native MIDI path is edited.

All 244 original native practice event arrays are exactly equal to the pre-wide normalizer, including pitches, attacks, ties and timing. The frozen coordination batch now has 60 accepted original plans versus 39 at its start, with all 39 old plans unchanged. Most gains come from separate Bridge v2/metadata/empty-boundary fixes; the new Trainer-native gain is 98063. The remaining fully matched native hold guards are 81400/81403 with let-ring across recording breaks; both retain explicit ungraded draft recovery. No earlier guard was removed just to match a count.

Verification: **89 focused Trainer Node tests pass without skips**, including saved 97483 and 98063 through classic/core and worker score readbacks, completed cross-bar ties, actual cross-break rejection, repeat-jump negatives, known/unknown vibrato, and retained receiver/draft/profile/practice checks. Across the coordinated project, 299 Bridge/component checks pass with two optional unrelated saved fixtures skipped, and 18 Python checks pass. All **50 isolated Bridge-to-Trainer browser cases pass**: 21 newly timed originals, 25 newly prepared explicit drafts, two earlier timed controls and both genuine let-ring guards through draft review. Exact original bytes, full plans/text, note counts, paused playback, inactive unresolved timing and no automatic saving are checked. Silent media and mocked Chrome/provider transport do not establish real provider/audio/MIDI acceptance.

Private frozen inventory, first pass, per-family results, exact event comparisons, complete logs and route lists remain in the existing private Bridge ignored `dist/wide-timing-readiness-20261116` directory; no lesson captures/recordings are copied into this repository. Retained tests use optional `GTS_FINITE_CARRY_GPX`/`GTS_FINITE_CARRY_PLAN` for 98063 alongside the earlier 97483 settings. Bridge retains the reusable inventory/native-plan and import audit runners. Original scores, generated witnesses, verified timing and draft-only repairs are counted separately. The earlier unrelated short-target interval-browser timeout remains separately documented; it was not rerun or used to weaken playback tests in this batch.

Developer docs, TODO, timing contract and dependency inventory are updated. Hard-refresh local Trainer and recheck timing in Bridge; the broader coordinated helper changes also require its normal reload/start workflow. This saved-input audit is at its stopping point. No owner-screen takeover, version bump, new alphaTab patch, commit, push, release or deployment.


## Finite native ties at recording breaks — 2026-11-16, local only

**97483's original GPX now passes native timing validation and normal v4 import.** The supplied unchanged `tlppcte-008.gpx` retains 16 measures, 131 notes, 128 attacked notes and three tied continuations. All 16 musical visits, six explanations, two unlabelled source-rest intervals, the internal anchor and the supplied 203.2908670000003-second musical endpoint survive unchanged. No score or timing rewrite is required and the lesson no longer needs draft recovery for this rejection. The owner authorized Trainer edits for this follow-up; no Bridge runtime, vendor bundle or protocol changed.

Root cause: `score-playback.js:nativeSilenceEvidence` treated every native tie pointer/destination as ambiguous expressive carry, extending it until another attack on the same string/voice or the native score ending. In this file, the three ordinary within-measure chains actually release at native ticks 19,200, 46,080 and 49,920. The old detached hold ranges instead ended at 20,160, 52,560 and 61,440. The latter included an open-ended range and falsely crossed inserted recording time. Existing normalized practice events already had the correct finite tied durations; those events did not need repair.

The normalizer now proves a plain tie chain's finite release only when the entire reciprocal chain belongs to the same native bar and voice, has contiguous positive clocks within the visited bar, and preserves pitch/string/fret. Each linked note/beat must belong to the actual native arrays. The proof is bounded, cycle checked and local to each performed bar. Grace/dead notes, missing/changed pointers, pitch/string/clock disagreements, cross-bar/repeat-jump links and any existing expressive/let-ring mark keep the conservative ambiguity guard. Unbounded techniques are never discharged by an ordinary rest or unrelated voice/string. `explanation-timing.js` and its checks against actual cross-break sustain are unchanged.

The supplied score's **entire normalized event array is exactly equal before and after**; notes, attacks, source ties, duration endpoints, tuning/TAB and practice clocks are preserved. Only the false ambiguous-hold evidence disappears. Original bytes and the strict recording plan remain exact. The native classic/core readers and worker score roundtrip retain all targets and tie endpoints. Synthetic positives cover full/partial-bar tied release, independent chord notes and repeated visits; negatives cover broken reciprocal/missing native membership/cyclic links, changed pitch/string/clocks, grace, expression and real cross-break ties. The retained 87753 plan still has all 77 visits, 20 explanations and 106 original timing values.

Verification: **86 focused Node checks pass, no skips**, spanning native silence/ties, interval/explanation compilation, practice normalization/projection, draft validation/alignment, profiles and receiver schemas. The focused browser runner `run-tie-hold-browser.cjs` passes the supplied original and a synthetic finite-tie/rest-omission control after cache-bypassing refresh. The real receiver imports exact original bytes/plan, remains paused, saves nothing automatically, classifies all eight recording breaks correctly and reaches the final musical visit. The private case also executes the existing Bridge native-preflight function against this Trainer successfully. The retained explanation browser passes imports, seeks/holds, Realtime, loops, Wait, saved-profile/synth restoration and duration rejection.

The broader existing interval browser passed import/native-rest proof and paused boundary/seek checks, then timed out at its short Realtime target (`run-interval-browser.cjs:133`). Its no-tie fixture has an exactly identical complete timeline under the old and new normalizers; the prior visual-draft entry already records a short-attack race in that runner. This was kept as a separate harness limitation, without editing unrelated playback or repeating the whole run. Syntax and task whitespace checks pass. No whole suite/catalog replay, owner-screen control, live provider audio/video or physical MIDI acceptance is claimed.

Private inputs, before snapshots, task diff, exact event/readback/plan evidence and complete logs are retained outside this distributable repository in the existing Lesson Bridge ignored `dist/trainer-hold-97483-20261116` folder. Tests read optional external `GTS_HOLD_GPX`/`GTS_HOLD_PLAN`; no lesson bytes or private captures are added here. The earlier private Bridge investigation's documented hold blocker is superseded by this receiver fix. Existing user edits and history are preserved. No version bump, commit, push, release or deployment.

To try the fix: hard-refresh the local Trainer, choose **Advanced → Check timing again** in Bridge, then **Send selected lesson**. Review/use the original score and matched video as usual. Confirm audible alignment around the tied phrase endings in the owner's normal setup; no draft activation or manual retiming should be required for this particular rejection. This bounded task is at its stopping point.


## Visual draft alignment — 2026-11-15, local only

Validation: focused draft/receiver/strict-contract Node checks pass; isolated visual draft browser checks cover moving score/playhead, main transport, boundary/internal/whole dragging, numeric edits, synthetic MIDI isolation, export/reopen and strict activation. The four saved examples pass with exact original bytes and timestamps. Ordinary, interval and original explanation browser regressions pass. A concurrent interval run missed a short attack; it passed run alone. A saved-score assertion raced past a short musical span; the focused check now uses explicit half-speed playback and waits for a drawn cursor. Syntax and whitespace checks pass. No full suite/catalog replay. Provider audio/video, streaming seeks and hardware remain untested.


Supersedes the earlier draft per-passage recording-only Preview workflow. Added pure draft-alignment projection/edits and a visual draft-timeline UI; reused the existing v5 draft contract and immutable work-file archive. Known anchor spans project onto an amber native-geometry score overlay through alphatab-host.showDraftPosition without touching native transport, score clocks or grading callbacks. Unknown endpoints and overlaps remain untracked. Main Preview/Reset route to the draft recording while active. Whole versus point edits show affected timestamps, preserve other sections, reject crossings, and create a terminal anchor only on an explicit endpoint edit. Suggestions require an explicit native occurrence choice. No vendor edits, Bridge changes or publication.

Focused saved controls: original 97322/97326 highlight movement and missing endpoints; explicit 97311 mapping remains ungraded; precise 97330 remains normal verified v4. Silent local media fixtures do not prove provider/audible correspondence. See DRAFT-TIMING.md for workflow and unchanged Bridge handoff.

# Development notes

## Explicit Draft timing recovery — 2026-11-15

Verification: 82 focused draft/receiver/schema tests pass with all four supplied saved controls enabled (no skips). Saved 97311 retains ambiguous excerpt evidence; 97322/97326 retain unanchored sounding tails. Saved original 97330 compiles unchanged against its native traversal at 64.42666666666666 s, retaining final anchor 64.20852700000009 s and 18 musical visits/1 explanation. Isolated synthetic draft browser passes explicit review, exact original bytes/evidence, recording-only preview, missing/range diagnostics, Undo/Redo/export and strict activation without autoplay/save. Existing interval, full explanation and ordinary-import browser regressions pass. Syntax/whitespace pass. No catalog replay or audible/MIDI claim.

Added an optional draft-only editor under a separate strict lesson-v5 envelope and draft-timing-v1 capability; old payloads never become drafts implicitly. Immutable incoming evidence/raw timing text and an editable working plan stay separate. Draft imports always review, load exact score/recording paused, and open Media Sync without provisional mapping. All draft recording grading stays disabled until all declared issues and full existing strict compilation pass and the owner chooses Use reviewed timing. This conservatively retains useful sections for inspection/listening rather than permitting partial graded excerpts. No first-sounding omission loophole is introduced for 97311.

Passage times/anchors and advanced correspondence JSON can be edited with Undo/Redo/restore. Missing endpoints/unmapped native visits/out-of-duration timestamps remain visible. Bounded recording-only listening does not drive score time or grade. No fit/rescale/clamp action was added. Explicit export/reopen retains exact supplied text, evidence and both candidate versions; normal Save profile is unavailable while unresolved. Original evidence remains exportable after activation. [Exact contract and limitations](DRAFT-TIMING.md). No host/vendor change in this task, no Bridge edit or catalog replay; publication hold remains.


## Matched timing intervals and silent score omissions — 2026-11-15

Owner authorized Trainer-only support for the proposed broader matches in private Bridge's TIMING-MATCH handoff, with no commit/push/deploy or catalog replay. The implemented [exact contract](TIMING-MATCH.md) adds `musical-visits-and-intervals` v1 under the existing strict v4 envelope, separately advertised as `score-timing-match-v1`. Required `intervals` distinguish explicit explanations from `unmatched-source-rest`; required `scoreOmissions` identify ordered native full-rest visits separately from reviewed repeat omissions. All original visits are accounted for once. Only verified silent omissions can remove first occurrences; repeat correction rules and the old explanation format remain unchanged.

The native normalizer reads every original track/staff/voice to establish complete explicit-rest coverage and detached ambiguous-hold ranges, independent of visibility, muting or practice track. New-format compilation requires affirmative complete hold evidence and its actual ranges array, plus exact true full-rest proof for omissions. Sounding/dead/grace material, incomplete structure, pedal/simile mechanisms and ambiguous ties/expressive carry cannot prove silence. Marked holds ending at a new attack are still ambiguous if an inserted interval delays that attack. These conservative checks do not alter ordinary grading durations, notation, original bytes or synthesized traversal. Host adapter dependencies are recorded in ALPHATAB-UPGRADES; no vendor bundle changed.

Media controls show neutral Unscored break / Listen to break actions alongside explicit explanations. Compiled intervals retain their kinds; every nonmusic region suspends grading, while Wait and loops use retained musical visits. Full plans persist in existing media-v2/library-v3 backups and recompile with native silence/hash/identity/duration checks when applied. Import validates again against the current native timeline after async media load and checks final active-plan identity before reporting ready, preventing a concurrent Synth selection from producing false success. Saved automatic-import behavior, local-file review, no autoplay and explicit saving are preserved. Bridge itself remains unchanged and needs a separate capability-gated integration before it can Send these matches.

Paused native score navigation into an omitted visit now projects both recording and cursor to the next retained visit, or the final held boundary for trailing omissions. Only actual omitted coordinates redirect; ordinary native final endpoints retain their behavior. Native redirects reuse positioning without issuing another Pause/Play during Stop. Explicit recording scrubs retain their requested time for matching delayed native callbacks, including held cursors, with the existing short expiry; score clicks, Stop and new Wait gates clear obsolete intent. Provider time keeps advancing normally. These fixes were driven by focused browser failures and confirmed with both helper seeks and native score-tick positioning.

Final verification: 173 focused Node checks pass with the external 87753 positive control enabled, retaining exactly 77 music visits, 20 explanations, 106 times and only original-visit omissions 50–53. This set covers new strict schema/partitions/64 source-and-score-blank combinations, classic/core/worker full-rest evidence, incomplete/unsupported evidence, expressive holds, all legacy receiver versions, profiles/backups, native normalization, grading and loops. Changed modules and runners pass syntax checks; diff whitespace is clean. The final exact code passes isolated `run-interval-browser.cjs`, full `run-explanation-browser.cjs`, and `run-lesson-import-browser.cjs`: original bytes/traversal, both interval kinds, retained ordinary rest, unclassified tail, paused native omissions, Reset, final loops, Wait/Realtime, save/restore, actual-duration/sounding-omission rejection and concurrent Synth activation rejection. Legacy browser expectation for an invalid local replacement was corrected to the already-implemented selection-cleared/Import-disabled behavior. No catalog replay, vendor changes, commit, push or deployment. Real provider/audible/MIDI acceptance awaits Bridge's separate integration.

## Lesson import default and collapsed settings — 2026-11-15

Owner revised the initial opt-in choice: automatic helper imports now start On, while a saved On/Off choice remains authoritative. `lesson-import.js` treats exact stored `false` as Off and missing/invalid/inaccessible storage as the first-use On default. Checkbox changes persist to the existing localStorage key; initialization does not overwrite a saved choice. The Lesson imports card is now native Details, collapsed on page load and expandable without changing the preference. This supersedes the default-off policy in the earlier entry below. Import validation, local-file selection, paused playback and explicit saving are unchanged. Work remains local with no commit/push/deployment.

Verification: 51 focused dialog/v4 checks pass. Isolated Chrome confirms fresh On, hidden collapsed content with a compact summary-only height, expansion, saved Off and On surviving reload, and existing manual/automatic import behavior. The legacy review runner now explicitly sets Off so its manual-review scenarios remain intentional; its syntax is checked without a broad playback rerun. Application/test syntax and whitespace checks pass. Normal owner-browser acceptance remains pending.

## Optional automatic lesson import — 2026-11-15

Owner authorized automatic import and requested a separate prompt for Bridge to bring the Trainer tab/window forward. Added the saved, default-off **Import helper lessons automatically** control under Settings → Lesson imports. Only the exact stored `true` at `gts.lessonImport.auto` enables bypass; storage failure preserves the changed choice for this session. Non-local-choice offers across supported versions enter the existing loader directly. Local-choice retains file selection and Import. The setting explains replacement of the current score/unsaved alignment; changing it affects future offers, not an import already underway.

Receipt is acknowledged before awaiting resource loads, avoiding the sender's short response timeout. Busy/reviewing guards still reject overlapping offers. Automatic loading has a persistent progress notice, closes without a modal on success, and opens the existing attention dialog on failure. Initial schema/hash/capability rejection remains a negative sender reply, without loading resources. Strict v4/native traversal/actual duration/original-byte checks, legacy timing recovery, no autoplay and no automatic saving remain unchanged. Lesson 87753's 77 musical visits / 20 explanations and sole original-visit omissions 50–53 are unchanged. No host, grading or private Bridge source changes were needed for this task.

Verification: 59 focused dialog/legacy/v4 Node tests pass, plus changed-module/runner syntax and diff whitespace checks. Isolated Chrome passes UI opt-in and persistence after reload, early acknowledgement while a synthetic online recording is held back, automatic import with exact original bytes/native order/plan, no review/autoplay/autosave, unchanged local-file approval, and hard rejection of too-short actual media with a visible attention dialog. No full-suite or private lesson catalog replay; owner testing of normal Send remains pending. Files stay local under the explicit no-commit/push/deployment hold. Bridge already activates its matched tab; the requested separate prompt covers focusing its window and neutral delivery wording without changing the protocol.

## Compact explanation import review — 2026-11-15

Owner confirmed 87753 works and requested fewer clicks, locally in Trainer only. V4 review now shows labeled lesson/score/recording values, musical/explanation counts and a plain repeat sentence. For 87753 it says to skip the second pass of measures 46–49; exact omitted original visits 50–53 and recording ID remain in closed optional Details. Clicking Import lesson accepts the displayed online recording directly. Local-choice requires a valid file, then the same Import action; the additional confirmation checkbox is removed. Invalid local-file replacement cannot reuse a previously selected file. Cancel still changes no resources.

This supersedes the earlier checkbox requirement, without changing any schema, capability, original bytes, preparation, actual-duration/native-traversal validation, playback, grading or storage path. Nothing autoplays or saves automatically. Bridge files were read only as workflow evidence and were not edited. Its current implemented workflow supersedes the old unchecked-Advanced-option proposal. Original lesson acceptance is owner-reported; new focused review checks are recorded separately below. No commit/push/deployment is authorized for this update.

Verification: focused dialog/schema checks pass for one-click online acceptance, local-file gating and invalid replacement, Cancel, closed technical details, exact score/plan forwarding, strict failure paths and 87753 repeat wording. The complete external 87753 evidence test still passes. Isolated Chrome review-only checks actually import an online URL backed by intercepted synthetic WAV, verify no recording request before Import, native score/plan preservation and no autoplay/save. Desktop and 390 px phone reviews were visually checked; actions fit without horizontal overflow. No full playback or private catalog replay was needed for this presentation-only change.

## Explanation timing receiver — 2026-11-15

Owner supplied the private Bridge handoff and authorized trainer implementation if sound, explicitly without commit/push/deploy. Reference-only evidence confirms the original 72-bar GPX has 81 native visits while source music has 77; second occurrences of GP 46–49 (original visits 50–53) are the sole reviewed omission. All 20 explanation intervals and 106 supplied times survive. Original bytes, engraving and native timeline stay unchanged. Final music ends at 648.3715609999994 seconds; the remaining tail is unclassified. See [exact contract and Bridge handoff](EXPLANATION-TIMING.md).

The pure plan module validates strict versions, byte/recording binding, original native order, ordered subsequence/occurrences, complete anchors and internal coverage. Cross-boundary ties/sustain reject; unchanged internal ties remain valid. Source/timing hashes identify Bridge's normalized inputs; Trainer checks their syntax but cannot re-hash absent source data. Actual media duration is validated before activation. Receiver v4 requires score, recording ID and plan, forbids legacy syncPoints, displays repeat correction and requires matching-recording confirmation. Exact capability is `explanation-timing-v1`.

The host temporarily uses original-clock identity sync points at every native occurrence and tempo change, translating recording time/native seeks through the separate plan. Native generation adds its own terminal point: a 1 ms virtual-clock duration guard prevents terminal 0/0 conversion, without changing recording or plan times. An inverse nonfinite seek is recovered only at the known final endpoint. Explicit plan seeks notify grading even when the held native tick is unchanged; a captured recording-time change distinguishes the manual seek from delayed Pause acknowledgements. It restores original sync state on return to synth. Media Sync provides Preview listening and Skip to music, and marks plan timing read-only. Complete plan profiles use media-sync backup v2/library backup v3. Hash initialization follows score-byte identity, not recording-load generation; stale loads recheck generation before player selection. Nothing autoplays or saves automatically.

Practice projections preserve event identity and exclude only omitted visits. Commentary gates input even with loops on, bounds musical grading windows and clears transient held/bend evidence while preserving results. Wait remains silent and targets only music. Loops clip omitted endpoints or reject wholly omitted ranges. Existing tolerances remain unchanged. Evidence includes full external-lesson validation, focused synthetic placement/traversal/precision/tie/grading tests, legacy/v4 review tests, and isolated Chrome native transport using a repeated synthetic score, silent WAV and synthetic MIDI. Audible lesson alignment and physical input remain owner checks. Work stays local under the publication hold.

Final validation: all 723 Node tests pass with the supplied external lesson enabled; 14 changed application modules pass syntax checks and the diff passes whitespace checks. The complete unmodified explanation browser runner passes intro/interior/consecutive/ending positioning, first attack after Preview→Finish→scrub, Skip preserving earned results, native first/final-measure loops and count-in, Wait, synth restoration, no autosaves, explicit profile save/restore and too-short v4 rejection without fallback. Existing sync/practice and legacy lesson-import browser runners pass. The first suite attempt hit a sandbox loopback denial in the launcher-server test; its authorized rerun and the final complete suite pass. These are automated fixtures, not a replay of the owner's private lesson catalog.

## Timing fallback and group sync movement — 2026-11-15

Owner authorized loading valid score/video when imported timing fails, plus Move all / Move selected section while retaining no crossing. The receiver now separates timing rejection from resource validation; malformed order/values, hidden-playhead timing, score-length mismatch and recording-duration mismatch leave valid resources available with the sync editor open. Ordinary rejected timing is retained in the paste field for reference, never applied or rescaled. Timing-only rejection preserves current points/history/profile identity. New recordings use the existing provisional or matching-profile alignment. Source/version/URL/native decoding and stale-generation/timeline checks remain hard failures. Explanation pauses and missing-measure remapping are deferred pending an example; no private Lesson Bridge changes.

Drag / nudge defaults to Move one point. All shifts every anchor; Section includes its chosen first/last saved anchors and keeps the others fixed. A shared delta is clamped at recording zero/end or 1 ms from fixed neighbors, preserving internal spacing. No stretching or locked target is needed. Both default endpoints at recording edges leave All with no movement room; help explains individual boundary adjustment. Drag, 50 ms buttons and 10/100 ms keyboard nudges use the scope. Group commits have one Undo entry, blocked/cancelled gestures none. Source disposal cancels pointer capture; Undo/Redo are disabled/guarded during dragging; old snapshots cannot overwrite replacement alignment. Scope resets on resource/target-set changes and is not persisted. Existing timestamp Add/Update/Delete remain per point.

Validation: all 683 Node tests pass; focused Chrome import and group controls pass using the bundled demo and generated WAV, including URL/local timing failures, retained timing, no autoplay/save, clamps, group Undo/Redo, cancellation and replacing media during pointer capture. Import-timeline regression passes unchanged/equivalent versus changed score/tempo/structure guards. The existing sync/practice Chrome runner passes Realtime/Wait, editor transitions, native seeks and extreme-zoom dragging. Its raw mouse actions now scroll their targets into view and assert click visibility; the added controls had exposed a clipped-coordinate assumption, not a failed seek. Desktop/390 px phone screenshots were inspected; controls wrap without page overflow. Syntax and whitespace checks pass. No vendor/host adapter, app version or release changes. Owner still needs a known real timing failure, audible preview and normal browser/MIDI acceptance; automated checks did not replay a private song collection.

## Written bend ranges — 2026-11-15

Owner authorized guitar-specific note acceptance for bends, pre-bends and whammy, including chords. **Allow written bend ranges** starts on for fresh and earlier preferences, persists independently, and uses the existing pause/clear-results change behavior. Off restores original exact onset matching. Existing MIDI tolerance defaults, practice timing, pitch-only grading and native score/playback behavior remain unchanged.

Written base pitch and the performed tie chain's curve range can satisfy each affected note. Fine ranges are not rounded out to the next semitone. Simultaneous bend/whammy curves are combined at shared time points; overlapping chord ranges retain separate requirements and can reassign earlier accepted attacks so strum order does not prevent completion. One attack still fills one requirement. Broad whammy ranges are forgiving by design; acceptance does not verify endpoint, direction, shape, duration or technique quality.

Vibrato does not widen a new note's pitch requirement. Continuous pitch-wheel messages never create attacks. An always-on bounded guard associates a unique released pitch change with a previously accepted expressive note within 60 ms after release; Hex also recognizes an unreleased same-channel replacement. Its lifetime uses the source duration at playback speed, with a 200 ms minimum and one-second fallback. Vibrato re-keys must stay within one semitone of the accepted base. The guard never widens the initial pitch requirement and remains active with range acceptance off. Contradictory attacks and expired Together attempts discard the associated evidence. This can still mistake exceptionally quick separate notes for continuation. Pause, seeks/new sessions and configuration discard gesture evidence; raw MIDI remains available in capture alongside the setting, range and acceptance evidence. Visual acceptance stays attached to the written note without inventing a detected physical fret.

Validation: all 671 Node tests pass, including native classic/core curve normalization and 91 grading cases. Isolated Chrome passes the new written-bend runner in all six practice/input combinations, tolerance defaults/persistence/desktop-phone layout, and existing Realtime written-window/late-chord feedback checks. Changed modules pass syntax checks and git diff whitespace checks. The sandbox blocked the local-server test's loopback connection; it passed with the full suite outside that network restriction. Physical Fishman/Poly acceptance remains pending; compare bends, pre-bends, releases, fine bends, whammy, vibrato, chord order, ties and fast separate attacks in both practice modes. README.md documents the policy; README.html fetches that source through the existing local guide renderer and needs no generated copy. No vendor bundle or host adapter changed, so this task does not alter the alphaTab upgrade inventory. No version bump or release.

## Publish pending alphaTab work — 2026-11-14

Owner explicitly authorized committing and pushing the pending trainer-side alphaTab work so GitHub matches the local project. This checkpoint includes the existing classic/core adaptations, their 38 registered source patches, regression tests, exact hashes/source notices, upgrade inventory and patch-preserving updater. AlphaTab stays pinned at 1.8.4; Guitar Trainer stays at 1.0.1. No private Lesson Bridge files, version bump, tag or release.

Publication checks: all 563 Node tests pass; all 17 vendor-manifest file hashes match; the complete registered patch chain reproduces both installed bundles byte-for-byte from the recorded pristine upstream hashes; offline updater tests pass the patch/context/version/hash gates and rollback scenarios. Previously recorded browser and supplied-export playback evidence remains applicable to these unchanged bundles. Pending audible lesson, recording and physical Fishman checks below remain pending.

## Recording editor playhead — 2026-11-10

Live lesson 87750 inspection reproduced 592.809947 -> 569.236210 seconds when opening Edit sync, with identical anchors. Native Pause's score-beat seek caused the rewind. A separate seek produced Chrome's FFmpegDemuxer data-source error, readyState 1 and seeking=true; reloading the same video restored readiness. This does not establish every intermittent stall's cause.

Realtime editor setup now leaves pausing to the host's position-protected transition. The existing native handler guard retains recording time on entry and on exit without a loop; explicit loop restoration and deliberate seeks retain their behavior. No score, anchors, media source, vendor bundle or version changes. The extended full-recording regression failed before the fix (0.42 -> 2 seconds) and passes afterward. All 563 Node tests, syntax checks, full-recording, sync-practice and loop/media-repeat Chrome checks pass. Real lesson post-refresh and Fishman acceptance remain pending. See [evidence and adapter inventory](RECORDING-PLAYBACK.md).

## Preserve swung connected-grace targets

The classic and core readers retain both written voices and correct the practice and tied release clocks around the marked graces in Hands-on Fingerstyle 95717. Lesson Bridge verifies the selected reader before offering the prepared GP.

## Preserve the written 6/8 whole-note clock

The matching classic and core reader case retains the written meter and complete 3,840-tick note in Hands-on Fingerstyle 95712. The saved score has 38 played bars. Its recording anchors extend to position 39, so it uses explicit Send without timing.

## Preserve tapped harmonic practice pitch

The pitch-only tap marker survives GP and worker score readback. Rock Sauce Lead 248 keeps node 7 on low-E fret 10 and exposes MIDI 57 to practice. Note duration and expressive playback follow native GP.

## Preserve marked on-beat rock grace and written effects

Prepared Rock Sauce Lead 254 preserves the written effects and the captured attacks, releases and bends across three passes. The marked whammy, vibrato and tied slide-out signs can stay visible without adding pitch changes. Classic and core keep the markers through GP and worker readback.

## Preserve fractional rock slides and bends

Prepared Rock Sauce Lead 221 keeps fractional slide approaches, separate hammer and pull-off attacks, both bend curves, and the silent repeat close. Classic and core preserve the fractional ticks and overlapping MIDI 52 events across the worker score and MIDI codecs.

## Preserve sampled rock restart and releases

Prepared Rock Sauce Lead 239 keeps the legato attacks, staccato, written tie and silent repeat close. The marked bend restarts with a 300 ms sample offset on all three passes. Classic and core readers preserve the profile through GP and worker readback.

## Preserve compact blues bends and articulation

Prepared Freestyle Blues 95570 keeps the short fine bend, separate legato and pull-off samples, swung hammer handoff and staccato releases. The classic and core readers preserve the profile through GP and worker readback. Standard MIDI retains native playback.

## Preserve sampled blues slides and releases

Prepared Freestyle Blues 95557 retains the written slides, exact sampled attacks and independent releases on both passes. The classic and core readers preserve the MIDI 59 overlap on separate channels. Standard MIDI retains native playback.

## Preserve terminal falls and sampled triplets

Prepared Pedal Steel 46659 keeps its 480-tick raised attack and 4,800-tick falling restart on each pass. The first ending and silent last bar both keep the exact release. Classic, core and worker transport have synthetic regression coverage.

## Preserve straight paired bends and sampled legato

Prepared Pedal Steel 46657 keeps the sampled slides, separate paired bend curves and written vibrato ties. Classic and core readers and worker transport have synthetic regression coverage.

## Preserve long vibrato rises and swung quarter dyads

Prepared Pedal Steel 46658 keeps both vibrato signs and the continuous bend through its tie. The plain partner releases at the barline. The four quarter-note dyads and the matching long 8va rise profile have classic, core and worker regression coverage.

## Preserve swung dyad releases and sampled slides

Prepared Pedal Steel 46665 keeps the two independent releases and fresh dyad attacks on both passes. It preserves the captured 300 ms falling restart, seven written 8va beats, and the long rise. The classic and core readers and the worker codec have synthetic regression coverage.

## Preserve sampled approaches after a pre-bent release

Prepared Pedal Steel 46638 releases through the written tie, plays the short approach and reattacks the destination separately. It preserves the other upward slide samples and independent paired releases. The classic/core and worker-score checks cover both passes and native MIDI.

## Preserve swung reattacks and staccato dyads

Prepared Pedal Steel 46647 keeps the 8va signs and written ties. The marked string releases before its zero-offset reattack and rises through the following bar; the independent hammer starts 200 ms into its sample. The classic/core and worker-score checks cover both repeat passes and native MIDI.

## Preserve sampled hammer attacks and independent chord releases

Prepared Pedal Steel 46651 keeps the four written hammer/pull pairs and both paired bends. The marked destinations attack on time with the captured 200 ms sample offset; the other strings retain their independent releases and pitch curves on each pass. The classic/core and worker-score checks passed.

## Preserve captured tapped-harmonic pitch and release

Prepared Pedal Steel 46662 keeps all 17 written taps, including the two vibrato signs. Both reader bundles and the worker score codec preserve the sounding notes and the exact releases on both repeat passes. Ordinary GP tap playback is unchanged.

## Preserve a pre-bent release and fresh legato attack across a barline

Prepared Pedal Steel 46654 plays the raised pre-bent attack and the separate legato target on both passes. Both local readers preserve the written ties, the full release curve and the final release in the silent bar.

## Preserve a held rise through a terminal first ending

Prepared Pedal Steel 46663 plays the full one-semitone rise through its written tie and vibrato signs. The release on the second pass falls inside the silent trailing bar. Classic and core playback verify both played successors.

## Preserve sampled legato attacks and mixed swing clocks

Prepared Soundslice scores can retain written legato and ties while reproducing fresh attacks, short palm-muted samples and two kinds of tied chord exits. The internal playback clock preserves the 640/1,280-tick eighth and dotted quarter. Both local bundles and worker readback preserve the written notation; native MIDI is unchanged.

## Play marked short swing bends and cross-bar releases

Internal playback uses the verified 320- and 640-tick rises, quarter-length staccato and continuous raised release into the played successor. The local classic and core readers preserve the written notation and standard MIDI behavior.

## Preserve written vibrato on a held rise

The qualified rise plays one continuous one-semitone ramp through two marked vibrato continuations. The chord partner releases at the end of the attack beat. Classic and core tests check both repeat visits and the native MIDI path.

## Preserve rising and staggered bend restarts

The reader plays the verified 300 ms restarts after the original rises and keeps the written continuations quiet. The focused control checks both repeat visits, GPIF, worker readback and native MIDI.

## Preserve paired falling bends through their legato exits

The reader carries both falling bend restarts through the written ties. A two-semitone exit plays an intermediate 200 ms sample, and a one-semitone exit attacks its target directly. Focused tests cover the note marker, worker readback, both repeats and native MIDI.

## Play source staccato and sampled slide exits

Both reader bundles preserve the written marks while playing the verified release and sampled exits. Focused checks exercise GPIF, worker readback, repeat visits, the fresh slide target and native MIDI. The upgrade inventory registers the patch.

## Match the swung standalone chord bend

Both reader bundles play the qualified standalone rise with the captured curve. The focused regression checks GP and worker readback, the chord partner, both repeats, the existing tied path and native MIDI. The upgrade inventory registers the patch.

## Play a pre-bent release across the written tie

The classic and core bundles use one raised sample and a continuous release for the qualified Lesson Bridge shape. The focused check exercises GP and worker readback, both repeat passes, swung playback, and native MIDI. The upgrade inventory registers the patch and regression.

## Preserve written vibrato with captured playback

The marked GP path keeps the vibrato signs on the held peak and steady dyad. Both reader bundles preserve the marks through GP and worker readback while keeping the source pitch curves, attacks and releases. The upgrade inventory registers the new patch and regression.

## Restart the sample at a falling tied bend

The marked GP path plays a separate 300 ms sample restart and a falling pitch curve while retaining the written tie. The two-pass test covers the worker codecs, the same-key release order, and the bundled SoundFont cursor. Both bundles are registered in the upgrade inventory.

## Preserve sampled legato approaches

The new marked profile schedules both approach strings and their fresh targets on each repeat. The internal NoteOn event carries an optional sample offset through the worker codec. TinySoundFont starts the approach notes inside the loaded sample loop. Ordinary notes keep the original sample start. Both bundles are covered by the upgrade inventory and a synthetic two-pass test.

## Use performed swing for marked tied bends

Both alphaTab bundles use the performed tail length for qualified swung releases and play a tied peak as one attack with a ramp in each direction. The existing GP marker and written hold are preserved. The upgrade inventory registers the clock and peak patch after the original tied-bend patch.

## Play marked bends across their full tie

The classic and core alphaTab bundles retain `GtsTiedBend` through GP import, re-export and worker transport. A verified rise extends across the sounded tie while written hold points remain in the score. Tests cover attacks, release, repeat visits, chord partners and native fallback. The [upgrade inventory](ALPHATAB-UPGRADES.md) registers the patch and its regressions.

## Preserve the exact release of a marked repeat-ending tie

The pinned alphaTab 1.8.4 classic and core bundles keep the written tie and pull-off while ending the marked second pass 30 ticks earlier. Both audited scores preserve every other MIDI event and practice bar clock. Synthetic checks cover GP re-export, worker score transport, both bundle paths, and the native fallback for unsupported clocks. The [upgrade inventory](ALPHATAB-UPGRADES.md) records the reapplicable patch and regression.

## Preserve explicit directional-slide playback in imported GP

The pinned alphaTab 1.8.4 classic and core bundles retain and honor two separately qualified slide playback profiles. Both saved scores match the provider's 17 changed note commands across the outgoing chord and tied slide-ins, preserve all 45 score visits, and leave other MIDI events and practice clocks unchanged. The regression exercises GP read/write, classic/core playback, worker transport, native unmarked playback and standard MIDI file export. The [upgrade inventory](ALPHATAB-UPGRADES.md) registers the source patch, search anchors and upgrade tests. The app version and timing validation are unchanged.

## Preserve explicit fine-bend playback and internal GP bar lengths

The receiver retains two separately gated GP properties through the native reader, writer and worker codec. A marked fine bend keeps the written quarter-tone and let-ring marks while its MIDI playback uses the verified full-semitone ramp and earlier release. The supported internal measure clock keeps the meter as printed and must match the decoded voices. Saved readback and synthetic repeat/codec regressions check the affected events and clocks. Ordinary GP playback and recording validation use their existing rules. Both dependency patches and exact bundle hashes are recorded in the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Preserve local alphaTab fixes during upgrades

The [upgrade inventory](ALPHATAB-UPGRADES.md) records the three bundled patches and three host adaptations, their upstream search anchors, and regressions for future versions. The updater applies patches in staging, requires a qualified version and exact bundle hashes before installation, and retains uninstalled candidates for porting. The currently pinned alphaTab and application runtime are unchanged.

## Preserve explicit ghost pull-off releases in imported GP

The pinned alphaTab reader and playback bundles now honor an explicit note property that limits a qualified ghost pull-off to its written duration while retaining the let-ring marking. Synthetic tests verify GP read and re-export, worker score serialization, classic and module playback, and unchanged unmarked notes. Two saved scores were replayed locally against the prior reader: twelve releases per score changed from 1,200 to 240 ticks. Other MIDI events and repeat visits stayed the same. This does not change recording validation. The app version and lesson payload versions stay the same.

## Combined GitHub update — 2026-11-07

Owner authorized committing and pushing all pending Guitar Trainer changes to the configured `main` branch. This combines the local recording picker, import timeline rebuild fix, custom track visibility, Realtime recording seeks and intro/outro handling, score text spacing, and per-note right-hand tapping. The local-only notes in the entries below describe their original implementation checkpoints. The app version stays 1.0.1; no tag, release or separate deployment is part of this update. Lesson Bridge and private test artifacts are outside the commit.

Final combined verification: all 526 Node tests pass with the saved right-hand-tapping controls. Fresh isolated Chrome runs pass lesson import, equivalent timeline rebuilds, sync practice and full recording playback. The same code also passed the display, text spacing and per-note tapping browser checks below. These checks do not establish audible provider alignment or physical MIDI acceptance.

## Receiver-only per-note right-hand tapping — 2026-11-07

Reused Lesson Bridge's mixed-tap recovery review, saved synthetic loss witnesses and six original GPX examples read-only. The previous receiver reproduced the known failure: it broadened one note's `Tapped` property to a whole chord on re-export even though MIDI was identical. The six saved cases cover 45 source mixed chords, 56 marked notes and 62 unmarked partners; two cases reference the same saved GPX. No new course, converter run or timing qualification was needed.

Patched the pinned alphaTab 1.8.4 classic and module bundles in place. GPIF `Tapped` now maps to `Note.isRightHandTapped`, with exact note/beat clones, score serialization and GP writer round trips. Legacy `Beat.tap` still denotes the whole beat. `LeftHandTapped` and its connection rules are independent. Normal staff/TAB display a native T beside each selected note of a mixed chord; close marks stagger, same-row stringed staff notes get a string number, and print uses the same layout. Single/all-note taps retain the familiar beat T. No score annotation, note, timing or playback changes, broad dependency upgrade, new format support or new app control.

Receiver acceptance: **526 Node tests pass**, including 28 targeted cases with all six saved examples. Raw GPIF from actual exported archives, model/cloned flags and JSON/worker serialization match exact note masks. Connection endpoints, pitches, note events (attacks/releases and velocities), and every repeated measure visit match the pre-patch receiver and untapped controls. Synthetic witnesses cover plain, tie, hammer, pull-off, shift and legato slide, including deliberately unsafe repeat entry/exit controls whose existing receiver behavior is preserved, not certified for conversion. Isolated installed Chrome confirmed selected note geometry and exact staff/TAB/print marks for all six originals and two synthetic scores, zoom/view changes, and a real renderer-worker round trip. Existing score display and 111-case text layout/print regressions pass. Visually inspected synthetic and private screen/print evidence in ignored `dist/right-hand-tap-2026-11-07`; no physical or audible acceptance implied.

All 17 vendor hashes match the manifest, the MPL patch reverse-checks against the installed files, and JavaScript syntax and Git whitespace checks pass. Only the two runtime bundles are adapted; worker/worklet entry points, other formats and existing local work stay intact. Private input bytes are unchanged. No staging, commit, push, version change or publication. Lesson Bridge's converter and guards were not edited.

Exact dependent Lesson Bridge task, separately authorized: replace `beat.tap = e.notes.some(n => n.tap)` in `integrations/soundslice/tools/soundslice/export-gp.cjs` with source-identity-checked `note.isRightHandTapped = Boolean(sourceNote.tap)` on each corresponding native note, using a writer that supports the flag and leaving `Beat.tap` false for note-specific input. Independently inspect exported GPIF for each selected and unselected partner and qualify the patched destination's exact marks, native connections and playback on the saved controls/candidates. Establish a compatible receiver before narrowing only the mixed-tap rejection in `gp_export.py`; a bare 1.8.4 version is insufficient. Keep native-grace opt-in and every unrelated notation/timing guard. The receiver repair alone does not unlock any currently guarded Bridge conversion.

## Owner-confirmed text layout — 2026-11-06

Owner confirms “i confirmed it looks fine now” after the local text-spacing fix. Recorded visual acceptance with no remaining annotation, section-heading or chord-name overlap reported; no further renderer change is warranted. The owner did not specify exact score/view/zoom coverage or confirm printing, audible synchronization or physical Fishman feedback. Fishman was previously reported not ready, so those acceptance checks remain separate and pending.

The attempted live inspection earlier this day ended before opening either score: Windows Computer Use could not confidently identify Chrome's current URL and stopped the turn. It produced no new visual/print/hardware evidence or source changes. Previous automated results remain the 2026-11-05 baseline; the owner's new confirmation adds visual acceptance only. This entry and TODO are documentation-only; checked the diff for whitespace without rerunning runtime tests. Existing local changes are preserved; Lesson Bridge remains read-only. No staging, commit, push, version change or publication.

## Display-only score text spacing — 2026-11-05

Owner authorized a focused receiver fix, with Lesson Bridge read-only and no commit/publication. Read its latest text-overlap DEV-NOTES entry and private `dist/text-layout-2026-11-05/probe.cjs`/reports; reused the already-saved GPX and Soundslice GP externally. Existing dirty receiver work (including imports, recording behavior and Custom tracks) is preserved. No private fixture, converter or extension source was added here.

`alphatab-host.js` installs a feature-checked adapter only for bundled alphaTab 1.8.4. It wraps glyph text using font measurements, reserves at least 1.35 font-size line height, and gives beat text, section headings and chord names separate native effect bands. Native springs reserve a bounded readable label width; final alignment rewraps within the actual measure/adjacent-label cells. Chord names retain centering within their cells. Explicit newlines/blank lines survive and oversized words split without truncation. Model strings, sections/chords, pitches, string/fret positions, ties and clocks are untouched. Composite chord diagrams remain native.

Wrapping without minimum spacing initially produced unreadable columns in a dense synthetic measure. Native springs improve this; a 480-unscaled-pixel minimum canvas for labeled scores also prevents native fitting from squeezing a single measure excessively at phone widths/high zoom. It scales with zoom and uses the existing panel's horizontal scrolling, without page overflow. No measures-per-line control, score rewriting or general engraving changes were needed. The trainer-owned SVG engine uses the main-thread native renderer so screen and native print share the adapter; `core.useWorkers` and native synth/audio workers stay enabled. Unknown library versions fall back to native rendering. Vendor SHA-256 remains `8f0ef8e742fbfe81ca7fab08bea35ec2462b794867259632a8091c76b07c1a66`.

Verification: 498 Node tests pass. New `run-text-layout-browser.cjs` passes 108 screen cases and three native print previews for saved GPX, Soundslice-derived GP and an original dense two-track GP fixture: widths 390/600/1600, zoom 75/100/150/200, notation/TAB/both. No target-label bounding-box intersections are detected; screenshots including GPX print and phone/high-zoom views were inspected. The disabled-adapter control at 600px/100% reproduces 147 synthetic, 23 GPX and 20 GP target-label intersections. Bounding boxes screen for collisions, not exact ink intersections or universal engraving correctness. Existing title/credit, tuning-label and footer intersections remain recorded separately, rather than hidden or counted as fixed.

Each final screen case compares exact model text/note/tie/clock snapshots, generated MIDI bytes and native repeat/tempo-aware playback timelines to unchanged source/native baselines. Nonlinear synthetic timing and all supplied Soundslice anchors plus intermediate tick/time round-trips remain identical. Each source also starts/pauses native synth playback. External score bytes are checked unchanged. Existing `run-score-display-browser.cjs`, `run-sync-practice-browser.cjs`, `run-realtime-windows-browser.cjs`, `run-full-recording-browser.cjs` and `run-import-timeline-browser.cjs` pass (last with the external converted GP and synthetic audio). Syntax and whitespace checks pass. Browser automation needed ordinary localhost access after sandbox Chrome returned `ERR_NETWORK_ACCESS_DENIED`. An exploratory unadapted print control stalled and was canceled; the final disabled-adapter control is explicitly screen-only, while all three adapted native print previews pass. Private output/screenshots/logs and before-task file snapshots stay in ignored receiver `dist/text-layout-2026-11-05`.

Limitations/acceptance: main-thread layout can be less responsive on very large scores; tested render/check cycles were under 200 ms on this machine, not a performance guarantee. Very narrow/high-zoom scores need horizontal scrolling. Other fonts/browsers, actual print destinations, audible provider alignment and physical Fishman input remain owner checks. No live/hardware acceptance is claimed. No staging, commit, push, version/tag, release or deployment; Lesson Bridge remains read-only.

Recommended next prompt: “Review the local text-spacing fix in my normal Live Server/browser with the saved GPX and Soundslice GP. Check my usual zoom, printing, audible sync and Fishman feedback; investigate only any remaining annotation/section/chord-name collision I report. Keep Lesson Bridge read-only and do not commit or publish.”

## Lesson import survives equivalent timeline rebuilds — 2026-11-02

Owner explicitly authorized coordinated Lesson Bridge / Guitar Trainer work after trimmed Acoustic Jimi import reported “Lesson import was superseded by a score/source change”; full-video mode was reported working. This task remains local-only; the standing publishing workflow is not invoked. Existing dirty files (including full recording, seeks, Custom tracks and receiver work) are preserved.

The post-recording-load guard in media-controls.importLesson compared playbackTimeline object identity. A controlled equivalent rebuild during media loading reproduced the reported error with the owner's already-converted trimmed GP. Normal fresh and replacement imports passed in the isolated fixture. This establishes the equivalent-rebuild failure mode, not proof of which native event triggered the owner's screenshot; native midiLoaded can rebuild the timeline without changing score identity.

lesson-import-data.lessonTimelineKey snapshots timing semantics before asynchronous loading: ticks per quarter, total ticks, ordered played measures/occurrences/indices/tick bounds and tempo-map ticks/BPM/time. Equivalent objects pass; changed repeat mapping, timing, tempo, missing data and in-place mutation do not. media-controls preserves score identity, load-generation and player checks, compares the snapshot after recording load and again after selection, and validates imported points against the current timeline before applying them to the native host. No count-in, rendering, MIDI grading, Wait, source score bytes, sync timestamps or protocol change. This does not simply remove the supersession guard.

New run-import-timeline-browser.cjs uses the real app/native score/media and a generated WAV. Its controlled route rebuilds equivalent or changed timelines and replaces score identity to verify acceptance versus cancellation. GTS_TRIMMED_SCORE optionally reads a private trimmed GP from outside this repository; no private notation/media is copied into fixtures. Coverage includes fresh/existing recording import, exact nonzero anchors, active playback using the imported start, no autoplay/save, and rejection of changed structure/tempo/score. Existing receiver/browser regressions remain applicable. The new test failed before the production change and passed afterward.

Validation: all 496 Node tests pass, plus new run-import-timeline-browser.cjs with the external private trimmed GP and existing run-lesson-import-browser.cjs, run-sync-practice-browser.cjs and run-full-recording-browser.cjs. Syntax and diff whitespace checks pass. The new browser test verifies native Play uses the imported nonzero start after an equivalent rebuild; changed structure/tempo/score still reject. Browser audio/timing are synthetic. No claim of actual TrueFire audible sync or physical-device acceptance; owner should refresh the trainer and retry the trimmed import. Existing local modifications remain unstaged, with no commit/push/version/release/deployment.

## Whole recording with score-bounded Realtime grading — 2026-11-02

Owner confirmed the recording stopped at the last measure and approved trainer-side continuation, outside-score timeline shading, unchanged Wait/loops and original-file preservation. Implemented the boundary projection module, host continuation/completion callback and native Pause-position protection, grading guards outside the score, and waveform/slider shading with Before/After synced music notices. Existing Custom, lesson-import and earlier seek changes remain intact. No Lesson Bridge, provider, source score or sync-anchor modification.

Validation: all 495 Node tests pass, including nonlinear/repeated-score boundaries and outside grading/completed-summary/reentry cases. New run-full-recording-browser.cjs uses a bundled original GP demo, generated in-memory 8-second WAV and synthetic practice events in isolated installed Chrome. It verifies a 2–4 second music interval within the recording, introduction/outro grading suppression, natural completion with continuing playback, retained final results/recording position through Pause/Resume, seeking back, file completion, exact coincident score/file end and native looping. Initial development check caught native Pause snapping the outro back into the score; the final handler guard passes that check. Existing run-sync-practice-browser.cjs passes editor preview, Realtime seeking, Wait gates, loop restoration, repeats and phone layout.

Inspected the new waveform shading and completed-score screenshots outside the repository. Browser evidence is real Chrome with synthetic local audio/input; it is not actual TrueFire video/YouTube, audible sync or physical Fishman acceptance. Original files/anchors and existing grading inside the mapped score remain unchanged. No commit, push, release or deployment.


## Realtime recording seek continuity — 2026-11-02

Owner approved the focused correction after reviewing the cause: seekMediaTime preserved playback only during sync editing and explicitly paused ordinary Realtime practice. Its resume condition now includes active Realtime, retaining the existing native tick/provider seek and clock update path. Paused playback does not autoplay; Wait outside editing remains silent. No matching, progression, feedback, deliberate-seek result-reset or loop policy change. Preserved all existing uncommitted Custom/lesson-import work; no commit/push.

Evidence: extended run-sync-practice-browser.cjs failed before the fix with “playing Realtime seek must keep playing”. It passes afterward in isolated installed Chrome using an in-memory local WAV and synthetic MIDI. Checks cover forward/backward shared recording-slider seeks, media time continuing to advance, already-paused seeks, playing sync-editor seeks even with Wait selected, existing silent Wait gates, editor exit, repeats and phone layout. All 492 Node tests pass; syntax and diff checks pass. This is actual Chrome with synthetic input/local audio, not physical Fishman, audible listening or real video/YouTube acceptance.


## Custom visible tracks — 2026-11-02

Owner approved Custom-only scope and explicitly requested local changes with no commit/push. Preserved the 11 pre-existing modified files covering lesson import and related documentation/AGENTS; added new sections to shared documentation without replacing that work. No private Lesson Bridge/UltimateGuitar edits. Root README remains user-facing.

Added track-visibility.js and track-visibility-controls.js, with host/bootstrap/state/score-display integration and bounded checklist styling. Display changes use a dedicated native renderTracks path, leaving active practice selection, audio state, matching, Wait progression and feedback rules intact. Mode plus Custom membership saves per original-byte SHA-256; original bytes and names remain available. Custom can hide the practice track. Fresh Custom starts from the current practice track; invalid saved membership falls back safely. Names recognized as provider-wrapped Chords/Strumming are display-projected, including native labels, without merging score content. Existing chord placement remains independent.

Evidence: 492 Node tests pass. The first sandboxed run had one localhost EACCES environment failure in the existing server test; the full suite passed with localhost access. Expanded run-score-display-browser.cjs passed in isolated installed Chrome with synthetic MIDI: partial Wait result retention, unchanged practice/cursor/audio and no mixer/transport calls on Custom edits, last-checkbox protection, retained keyboard focus, completed native aligned measure bounds across both tracks, custom reload, existing print/themes/rhythm checks. Automated Chrome is not physical MIDI or audible acceptance.

Also ran a read-only isolated installed-Chrome smoke on the user's supplied GP (7 tracks, 213 measures; 8 chord shapes and 183 chord beats on Chords only). Lead Guitar + Chords selected correctly, original wrapped name remained retrievable, a different demo used fallback view, and reopening restored membership without changing default practice-track selection. Desktop/390px screenshots were inspected outside the repository; no page overflow. The private score was never copied into fixtures or saved to the library. The UG webpage could not be retrieved; no claim is made about its current UI.

Pending owner acceptance is documented in DEVELOPMENT.md. Chord overlay remains deferred. No version bump, commit, push or publication.


## Choose a local recording during lesson review — 2026-10-30

Owner explicitly authorized coordinated Lesson Bridge and Guitar Trainer changes, with no push or publication. Trainer started clean at the existing stable 1.0.1 lineage. No version/tag change, commit, push, release or deployment was performed; hosted copies remain unchanged.

Receiver accepts version 3 recording:{kind:'local-choice'}, rejecting paths, bytes, extra local-choice fields and conflicting retention. Versions 1/2 and ordinary URL sends remain supported. The review provides a file picker, selected filename/size and disabled Import until a valid nonempty audio/video file is chosen. Selecting/canceling a file does not load media or modify the current session; invalid replacement selection keeps the previous choice. Review cancellation, unrelated score load and completion release the pending File.

After acceptance, media-controls.importLesson routes the trainer-local File through existing loadRecording with original name/size/lastModified. Existing blob lifetime, local playback, waveform limits, profile identity, timing validation and host.applyMediaSyncPoints remain authoritative. No recording bytes or path pass through the extension. Missing timing opens manual alignment; unsupported media/timing reports partial import state without claiming rollback. Existing no-autoplay and optional saving behavior is retained.

Validation: all 488 Node tests passed (two new receiver/file validation tests). Extended isolated Chrome receiver runner passed native file chooser opening, no mutation before approval, picker/review cancellation, invalid choice retention, score-plus-local recording, recording-only updates, nonzero start playback, silent Wait, no automatic save, out-of-duration timing and stale-score invalidation, alongside legacy imports. Review screenshot inspected. Changed JS syntax and git diff --check passed. Actual user codecs, audible alignment and physical MIDI remain owner checks. No private extension source or installation/promotion material was added to the trainer distribution.


## v1.0.1 backup guidance and tall lists — 2026-10-30

Owner authorized stable v1.0.1. Added a concise browser-only backup warning and expanded README/Help guidance for automatic storage cleanup, private browsing, regular external backups and restoration. Long folder/score lists can grow on tall desktop viewports; short-list minimums and laptop limits remain unchanged.

Verification: 486 Node regressions pass; isolated Chrome checked 65 folders/scores at 1920x1400, empty/filtered lists, 1440x900 laptop limits and 390x700 narrow overflow, plus guide/demo desktop/phone checks. Tall-list screenshot inspected. Browser test syntax and diff whitespace checks pass. Normal owner browser/storage and physical MIDI were untouched. Publication verified: release commit d3649be7621cecc479a4b272011dc4bfad0c34ff and annotated tag v1.0.1 were pushed; remote peeled tag matches. GitHub confirms https://github.com/ztbishop/guitar-trainer-studio/releases/tag/v1.0.1 is latest, nondraft and non-prerelease. This documentation follow-up preserves the fixed release tag.


## Stable v1.0.0 — 2026-10-29

Owner confirmed v1.0.0 stable on 2026-10-29. Starting tree was clean at cda6c99 on main. GitHub currently lists Beta v0.0.4; v1.0.0 is unused locally/remotely. Update version metadata, current instructions, README and publishing guidance, preserve historical beta records, and publish a new annotated tag and nondraft/non-prerelease release. Release validation passed: 486 Node regressions; isolated Chrome guide/demo desktop/phone checks, themes/native views/rhythm/Wait feedback and black-ink print checks, library/profile/folder download and restore checks, and Realtime written-span/late-chord checks with synthetic Poly and Hex input. Diff whitespace is clean. No physical Fishman, actual printer/PDF destination, Mac launcher or provider-wide acceptance was performed in this release run. Publication verified: release commit 00d725aa4e46875d93864dc3320c33106a283998 and annotated v1.0.0 tag 958d2f5ec873643b893e4814faf9402959687292 were pushed. GitHub confirms https://github.com/ztbishop/guitar-trainer-studio/releases/tag/v1.0.0 is nondraft, non-prerelease and latest, with ZIP/tar source links. Remote peeled tag matches the tested commit. Earlier tags/releases are unchanged. This documentation follow-up does not move the fixed release tag.


## Score download and folder export — 2026-10-29

Added Download original file and Export folder. Folder exports preserve saved library titles, folder membership and all related saved sync profiles using the existing JSON format; scores download in their original format without conversion. Files, recordings and preferences are not altered.

Verification: 486 Node tests pass, including folder hash filtering, empty/missing folders and unchanged full backups. Isolated Chrome exercised row downloads (exact bytes/original filename), folder export excluding unrelated scores/profiles, empty folder export and Import Library restoration. Existing full-library/profile-transfer checks also pass. Syntax and diff whitespace checks pass. Normal browser/download-location acceptance remains for the owner; physical MIDI is outside this library-only change.


## Open File button styling — 2026-10-29

Fixed Open File visual mismatch using scoped menu CSS: shared soft border plus matching hover shadow/lift and active press. Isolated Chrome compared computed border, background, shadow and transform against Backup Library at rest and on hover in Light, Soft Light and Dark; all matched. Clicking Open File still raised the native file chooser. Diff whitespace passes. No application JavaScript, storage or MIDI change; normal-browser acceptance remains pending.


## Profile transfer grouping — 2026-10-29

Moved standalone profile import/export into an initially collapsed Transfer sync profiles only section with a note that Scores → Backup Library already includes saved profiles. Manage all profiles and Delete profile remain outside the transfer section. No runtime or storage changes; app preferences remain excluded from backups. Verification: isolated Chrome confirmed collapsed controls, the backup note, actual profile download/file-chooser import and duplicate handling. The full library backup round-trip browser check also passes. Diff whitespace and browser test syntax checks pass; no application JavaScript changed. Owner normal-browser review remains pending; physical MIDI testing is not applicable to this markup-only change.


## Backup verification and library space — 2026-10-29

Verified backup/import using the actual UI controls and isolated browser databases: three folders (including empty), three renamed scores (including Unfiled), and six saved sync profiles round-trip exactly for meaningful data and survive reload. Identical scores retain newer local names/folders on merge; changed sync versions coexist, and a repeated import adds no duplicates. This is verification of existing merge behavior, not a promise to overwrite an existing library with backup metadata. Recordings and preferences remain excluded.

Moved Current score to the Scores header, removed Tracks in current score and increased desktop list space. Isolated Chrome demo/library checks and desktop/phone screenshots pass; 485 Node tests pass. Normal owner profile and physical MIDI were not touched. Owner visual acceptance remains pending.


## Scores library refinement — 2026-10-29

Moved demos into the third fixed library view, retained alphabetical user folders, moved search into the action header, and removed routine open messages. Empty/Untitled/Untitled song titles use the filename on initial Save to Library. No storage migration, native rendering, MIDI, grading or transport changes. Verification: all 485 Node regression tests pass; changed JavaScript syntax and diff whitespace checks pass. Isolated Chrome verified fixed navigation and alphabetical user folders, demo filename search, disabled demo management/import, all three native demo loads, explicit save/reopen, recoverable load errors, and desktop 1440px / phone 390px fit. Screenshots were inspected. The normal browser/server/profile was untouched; owner acceptance with their library remains pending. No physical MIDI test was needed for these library-only changes.


## Initial neck and theme stylesheet repair — 2026-10-29

Owner reported a narrow neck until dragging its divider, and Dark giving pale notation on white while other surfaces stayed light. Read-only requests to the owner's running localhost:8081 confirmed index.html referenced appearance.css but that URL returned 404. The old server retained its startup allowlist. Move the unchanged theme stylesheet to assets/styles/appearance.css and use the pre-existing assets allowance; do not restart/replace the owner's server. At implementation time that server was no longer reachable, so compatibility was verified using an isolated pre-theme launcher loaded from preserved commit 1f8042f.

For initial sizing, add a normal-neck-height floor to the width-cap input and defer ResizeObserver repaint to the next animation frame after workspace sizing. This addresses sensitivity to transient short measurements and observer delivery; the exact owner's lesson load sequence was not reproduced. Preserve the ultrawide cap, centering, saved height/automatic mode, small-screen scrolling, all feedback and MIDI/Wait rules. No new runtime module.

Verification: 484 Node tests pass, including the startup-height floor and relocated stylesheet serving. Isolated legacy-server Chrome checks all theme backgrounds and dark toolbar; initial load, attached side-by-side video layout, score replacement and reload settle without divider interaction. At 1580 px width automatic/190 px saved panels render 1360/1376 px necks; at 3820 px width a saved 300 px panel renders 2256 px, with equal side margins and unchanged stored sizes. The video fixture supplies finite metadata and bypasses decoding; it is not video/audio acceptance. Earlier MediaRecorder fixture attempts lacked usable metadata and were replaced. The existing theme/feedback/print browser suite also passes, including persisted appearance, black print ink and phone layout. Syntax/whitespace checks pass; the repaired laptop neck screenshot was inspected. Owner still needs to reload the normal browser and retry the actual lesson; physical Fishman and actual PDF/printer checks remain separate.


## Appearance themes — 2026-10-29

Owner approved saved Light, Soft Light and Dark under Display → Appearance, with Light default and black-on-white printing. This supersedes earlier deferral. appearance.js owns theme validation/root selection and palettes; appearance.css owns app/feedback colors. Runtime native color conversion and print override stay in alphatab-host.js. Display persistence/bootstrap/control wiring use the existing lifecycle. No changes to matching, Realtime timing, Wait progression, chord/score-view independence or feedback rules; no version bump.

All 483 Node tests pass. Isolated Chrome checks three score backgrounds/native colors, unchanged partial Wait results after synthetic correct/wrong attacks, distinct feedback stroke categories with at least 3:1 contrast against each paper color, persisted Dark after reload, phone overflow after native resize settles, and all-black native print ink from every theme. OS print dialogs are suppressed only in automation. Actual correct-note/tab highlights, native cursor, dark menus, Soft Light and clean print screenshots were inspected. Additional menu review covers Audio, Scores, Settings and Display plus returning to native black notation in Light. An initial browser check found the new CSS missing from the launcher's allowlist; fixed and added serving coverage. Native phone reflow requires settling before measuring overflow. Syntax/whitespace checks pass. Owner's normal browser, Live Server and hardware settings were untouched; real-world comfort, physical Fishman and actual Save PDF/printer acceptance remain pending.


## Fret inlay emphasis — 2026-10-29

Owner approved slightly larger/brighter neutral dots, extra emphasis on octave doubles and bold 12/24 labels; dark mode is explicitly deferred. Ordinary radius changes from 4 to 5 and physical octave radius to 6. Neutral fill changes from #b0bac5/.65 opacity to #c2c8ce/.85. Relative octave labels use weight 700. Existing capo placement, orientation, neck sizing, note feedback, MIDI/Wait behavior and native alphaTab are unchanged; no new modules or settings.

All 481 Node tests pass, plus module syntax and diff whitespace checks. Isolated Chrome with the original Easy chords demo verifies double-dot count/radius at physical 12/24, ordinary radius and bold labels; screenshots were captured at 1440×900 and 3820×1550 and the rendered neck inspected. Blue targets remain visually distinct from the gray inlays. Physical display/zoom acceptance and Fishman checks remain pending; the owner's browser/Live Server were untouched.


## Ultrawide fretboard proportions — 2026-10-29

Owner approved capping the neck relative to panel height and centering it. A local projection in fretboard-ui.js supplies a maximum requested width of eight times usable panel height to the existing geometry/fit code; workspace-panels.css supplies automatic inline SVG margins. Minimum readable fret widths still permit horizontal scrolling on narrow screens. Full-width panel, saved heights, orientation, markers, MIDI matching, Wait and native alphaTab are unchanged. No new module or preference.

Verification: 481 Node tests pass; module syntax and diff whitespace checks pass. Isolated Chrome using the original Easy chords demo measured a centered 1360×170 neck at 3820×1550 (equal 1177 px content margins), a 1334×170 neck at 1440×900, and a scrollable 784×170 neck at 390×844 with no vertical clipping. Reloading a saved 300 px manual panel height expanded the ultrawide neck to 2256 px. Ultrawide and laptop screenshots were inspected. Physical LG/browser zoom and Fishman acceptance remain pending; the user's browser and Live Server were not changed.


## Compact menus — 2026-10-29

Owner approved removing three Display helper paragraphs, Loop instructions, two Tempo explanations and Audio helper copy, moving Reset to 100% beside BPM arrows, and using five equal Scores action columns. Routine tempo/pitch status is now empty; explicit input errors and playback-readiness failures remain. Display retains short unavailable-tab/diagram explanations only. No new modules or changes to playback, MIDI, grading, Wait, saved preferences or native alphaTab behavior. Detailed user guidance stays in README.

Verification: all 481 Node tests pass; changed JS syntax and whitespace checks pass. Isolated Chrome with the original First notes demo checked all five menus at 1440/768/390 pixels for horizontal overflow, desktop reset placement and the five-button row. Invalid tempo/pitch messages remain visible and pitch reset clears the error. Desktop screenshots were inspected. An initial ad-hoc layout probe used an incorrect Scores ID, then manually exposed panels without native popup placement; those probe attempts were discarded and checks rerun through actual toolbar actions. Normal browser zoom/visual acceptance and physical Fishman testing remain pending. No user browser or Live Server configuration was touched.


## Score display, rhythm and Print / Save PDF — 2026-10-29

Implemented the owner's approved Display choices and independent saved tab rhythm, with chord diagram placement unchanged. Tab-only structured scores can show standard notation; staffs without complete written string/fret data keep notation rather than guessed tablature. Score Default restores imported visibility. Automatic rhythm follows native alphaTab behavior; explicit Show includes bars/beams. Disabling the selector without visible tab retains its preference. New score-display.js owns metadata projection, score-print-controls.js owns print UI; native settings/render/print remain in alphatab-host.js. ARCHITECTURE records interactions and README explains player use.

Native Print / Save PDF opens a clean full-score print view for the visible tracks and current display choices. It excludes app grading overlays and retains the live session; popup blocking produces actionable status. No changes to MIDI matching, timing forgiveness, Wait progression, feedback rules, vendor assets, Live Server or version metadata.

Verification: all 481 Node tests pass on Node 24.14.0 with localhost access for the server fixture. The isolated Chrome runner passes native views/rhythm, independent diagrams, preserved partial Wait results and overlay alignment, clean native print popup, blocked-popup messaging, saved reload, notation-only fallback and phone overflow. The original generated multi-track fixture required unique native IDs across tracks; this test-fixture correction does not alter runtime code. Screenshots of Display and the native print view were inspected. The print runner suppresses only the OS dialog, so actual Save as PDF output, physical printing, normal-browser popup handling and Fishman acceptance remain pending. No user browser or hardware configuration was changed.

## Realtime written-span forgiveness — 2026-10-29

Owner confirmed Realtime-only scope and approved accepting attacks throughout each written target span, retaining early grace and allowing chord tones to accumulate within that span. Earlier fixed 160 ms late/60 ms chord-spread behavior is superseded. Current unfinished pitches take precedence over early repeated occurrences; only the immediate upcoming onset can receive 120 ms early credit. Exact end boundaries belong to the next target/rest. No arbitrary additional late grace extends into rests. Invalid/missing written durations retain a bounded legacy fallback.

Changes are confined to pure timing/session projection, target end metadata and recording-time projection. Native alphaTab transport/rendering, MIDI normalization and tolerance/correction rules, Wait, score colors, fretboard missed-target suppression and held-note gesture evidence remain intact. Widened explicit chord collection deliberately permits slower strums/arpeggiation within the target, not across later attacks. No new runtime modules, saved preferences or version bump. README and in-app timing help explain the user behavior; ARCHITECTURE records responsibilities/interactions. Piano Trainer was read for comparison only and was not modified.

Verification: focused timing regressions and isolated Chrome/native transport tests pass. Chrome uses a generated original score, ephemeral localhost server/profile and synthetic Poly/Hex MIDI: silent targets remain pending well beyond 160 ms, misses appear in notation after the written end, and late chord attacks more than 60 ms apart produce green score/fretboard feedback with no wrong penalty. The original new native repeat fixture repeated both written bars; its expected attack count was corrected to match the actual native repeat structure. Three earlier Stage 3 assertions were updated only where the approved timing policy superseded them. Final verification: all 478 Node tests pass on Node 24.14.0 with localhost networking enabled for the server fixture. Syntax checks pass for all four changed runtime modules, the changed Stage 3 test and both new test files; git diff --check passes. The existing isolated run-sync-practice-browser.cjs suite also passes Synth/Recording editor-exit grading restoration, repeated-pass selection, persistence, Wait gates and phone layout.

Pending owner acceptance: hard-refresh the normal Live Server browser; try slow quarter/half notes and deliberately late strums, watch without input, then test early notes, repeated pitches, fast passages, rests, loops and recording sync at several tempos with Fishman. Check unchanged Wait chord modes. Automated synthetic MIDI is not evidence of real pickup latency, audio alignment or physical tracking quality.

## Fretboard missed-target display — 2026-10-29

Owner approved the narrow proposal to suppress only missed-note red on the virtual fretboard. buildFretboardModel now projects missed targets as expected/blue without editing shared note states. Native score feedback/history, miss counts, matching, Wait progression, green collected-tone feedback, completed-with-errors states and played-ring attribution/release remain unchanged. No new modules or preferences. README stays player-facing; FRETBOARD and ARCHITECTURE document the boundary for future maintainers.

Focused verification: 17 fretboard tests pass on Node 24.14.0, including real Realtime no-input/partial-chord misses for Poly/Hex, independent wrong rings, score miss marks and record/result immutability. All 470 Node regressions pass. The initial restricted run passed 469 but the launcher HTTP test could not connect to localhost (EACCES); the complete suite passed with approved local networking. Syntax checks for both changed application modules and the changed test, plus git diff --check, pass. Physical Fishman and normal-browser visual acceptance remain pending: watch a Realtime playthrough without input, deliberately miss notes, play/release wrong notes, and verify green partial chords in Wait One at a time/Together. Live Server and the owner's browser were not changed.

## Private extension separation — 2026-10-29

Owner approved removal of extension distribution while explicitly retaining Send selected lesson reception. Verified all 24 removed tracked extension/store/tool/test files have byte-identical counterparts in the separate Music File Chrome Extension project before removal. The trainer receiver, schema, CSS, bootstrap wiring and media import behavior remain unchanged. Only customer-facing timing label text changes; README/Media Sync no longer promote the extension.

Receiver tests no longer import extension source: extension-only unit cases are removed and the native browser runner uses a test-only protocol peer. Current boundary/contract is in LESSON-BRIDGE.md and AGENTS.md. Earlier extension implementation/store entries below are historical evidence, not current distribution instructions; store publication is cancelled for this repository. Old commits/releases are preserved.

Validation: all 469 remaining Node tests pass on Node 24; the initial restricted run could not connect to its localhost fixture (EACCES), and the permitted rerun passed. The isolated Chrome receiver suite passes review/origin/schema gates, nonzero native playback alignment, timed/partial imports, paste validation/Undo, no autoplay/save, silent Wait and stale-load cancellation. Both changed test files pass node --check; git diff --check passes. Removed tests exclusively exercised extension implementation; app validation/timing coverage remains. Normal Chrome must load the separate extension folder if it previously used this repository; installed-extension/provider/Fishman acceptance is pending. No app version/tag/release or deployment-setting changes. Routine push still triggers the configured Pages update.

## First-use permission send survives popup closure — 2026-10-28

Owner confirms the extension loads/works, but first Send requests access and then does nothing; reopening/retrying works after grants persist. Code inspection confirms all prior Send work lived in the dismissible popup. Chrome documents automatic popup closure on outside focus; the exact owner's prompt dismissal sequence is not directly reproduced. Moved Send into `send-worker.js` and `send-job.js`; no trainer app files changed. Worker starts permission request directly in the incoming click-message event before storage awaits, rejects concurrent sends and owns download/delivery even if the response recipient disappears. Only this extension's popup sender is accepted. Decline stops before downloads. Matching remains exact origin/path with exactly one app tab. Score/timing downloads run concurrently within the existing 25-second request window, keeping work bounded between extension API calls. Delivery is one-shot, with no automatic retries. App review/save/autoplay rules are unchanged.

The manifest now declares the module worker and minimum Chrome 116 (permission-prompt lifetime support). Only short send status is stored in chrome.storage.session; URL-bearing errors are replaced before storing. A restarted worker reports an interrupted pending send rather than replaying it. Selection/score/timing stay only in memory until completion. Popup restores the latest status on reopen. Preview/Test/Inspect remain popup-scoped. Privacy, README, module responsibilities and store disclosures now distinguish this on-demand worker from background browsing monitoring. ZIP allowlist includes both worker modules. Source folder stays the unpacked installation; dist is only the generated store archive.

Verification: all 480 Node tests pass on Node 24. New worker regression explicitly destroys the reply recipient while approval is pending, then verifies one delivery/focus and reopened status; also covers immediate permission invocation, decline/no download, duplicate in-flight Send, foreign sender rejection, missing/duplicate destination and no replay after restart. Existing synthetic popup browser runner passes through the shared send job with mocked Chrome APIs. A fresh isolated real Chrome process loaded the unpacked extension using the test-only Extensions.loadUnpacked API and started send-worker.js from the actual popup; this checks packaging/startup, not approval of a real permission prompt. Syntax and whitespace checks pass; rebuilt ZIP byte comparisons verify its files against source. Normal browser/Live Server and Fishman were not touched. Owner still needs one fresh-grant/decline check in normal Chrome. No store upload/submission, app version/tag or grading/MIDI changes.

References: [popup lifecycle](https://developer.chrome.com/docs/extensions/develop/ui/add-popup), [Chrome service-worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle).

## Lesson Bridge timing repair and unlisted submission kit — 2026-10-28

Owner authorized the four readiness items and reported Blue Nova v32690 importing markers near 7.932 seconds but playing from zero. Preserved and incorporated the pre-existing 128-pixel icon/manifest, NOTICE and packaging script work. Read-only inspection confirmed the open TrueFire page/player identifies course 961, lesson 32690 and offers a GPX-labelled score link. User supplied the numeric timing; no third-party score/media bytes or private signed URLs were added to the repository.

Reproduced the bug with the existing native-app import runner: expected [1000,8000,11000] ms but active playback held [0,12000], while editor points had been assigned. loadRecording had already activated Recording with provisional points, making the subsequent selectRecording a no-op. The replacing-recording import now calls host.applyMediaSyncPoints before assigning editor state/finishing. Native update/repositioning remains unchanged; no additional seek workaround, host/vendor edit, MIDI matching, Wait progression or performance-feedback change. Blue Start/late-measure/End triangles are real anchors; lighter guides are interpolated. The red editing seconds field intentionally remains independent and is not a missing-import indicator.

Extension hardening: timing inspection streams through fetchBytes with its existing omit-credentials/reject-redirect/10-second policy; serialized scanner has a bounded manifest reader. Both stop at 1,000,000 bytes. Both TrueFire redirect route forms now resolve absolute permission destinations and redact encoded paths. No permission expansion. Privacy/use guidance, listing copy and disclosure justifications, original CC0 demo reviewer page and startup JPEG are prepared. Packaging includes only extension files, privacy, icons, NOTICE and LICENSE; fixed the existing script's missing System.IO.Compression assembly load under Windows PowerShell. See LESSON-BRIDGE-STORE.md for submission and acceptance; no store upload/submission or version/tag change.

Validation: 479 Node tests pass on Node 24, including the supplied 64-measure Blue Nova numeric mapping, streaming byte cap/cancellation and both redirect forms. Extension-popup browser suite passes (Chrome APIs mocked). Native-app import browser suite passes imported active anchors, three editor markers, actual Play at the nonzero offset, independent red selection, timing-only/retained imports, rejection/Undo/Redo, no autoplay and silent Wait. The runner now uses seekable HTTP-range WAV responses; its old fixture exposed a zero-length seekable range, so direct Play assertions previously could not verify seeking. Paste-control navigation was updated for the current Load/options menu. Existing sync/practice browser suite passes native editor restoration, repeated-measure navigation, synthetic MIDI feedback, Wait gates and responsive/layout persistence. Syntax/whitespace checks pass. Local browser network restrictions required permitted isolated reruns; normal owner browser/Live Server were untouched. Startup JPEG inspected; ZIP built and contents verified separately.

Actual installed Chrome grant/decline, hosted/local destination permissions, signed-in current Blue Nova import/audible alignment, and physical Fishman acceptance remain pending. Owner opened the Chrome developer dashboard: existing item hflflkmlpeipbjefllldmapaehainknb is Draft version 0.2.0, last updated October 25; it predates these changes. Listing description/category/language/icon/screenshots were still empty on inspection. No dashboard fields were changed. Both the trainer app (timing fix) and extension (hardening/privacy) must be updated; uploading only the extension does not update a local trainer copy.

## Triangle navigation follows the chosen pass — 2026-10-28

Owner approved replacing triangle reveal-only behavior with seeking, matching sheet clicks while preserving the red recording-time selection. Estimated and saved triangles now seek the mapped occurrence through existing recording/host paths. Saved-point drags remain alignment edits; only plain clicks use the new target seek. A native sheet click cancels unfinished timeline seeks, retains native repeat handling, and displays its resulting pass in the existing selector/highlight. Recording is selected if needed, as for waveform seeking; no new automatic playback is introduced.

Verification: 476 Node tests pass; isolated Chrome covers guide/saved-anchor seeking with unchanged red seconds, native sheet clicks, Add/Update, fine zoom/drag and practice restoration. A repeated MusicXML fixture checks that the second-pass triangle seeks its second occurrence without changing typed seconds. Original-song/listening/Fishman acceptance remains pending. Documentation and in-app help supersede the older no-seek explanation; unrelated extension work is preserved.

## Reset cursor follow — 2026-10-28

Owner reported Reset moved the cursor but did not follow it until Play. stop lacked the explicit paused reveal used by loop selection. Added an auto-scroll-gated immediate/layout-delayed reveal plus a native worker reset-position acknowledgement reveal. No forced seek or playback is added. Validation: 476 Node tests pass, with host checks for paused Reset, asynchronous acknowledgement, loop start and auto-scroll off. tests/run-reset-browser.cjs uses an isolated Chrome profile and real native worker with a scrollable bundled fixture: Reset reveals the cursor without Play; auto-scroll off preserves the viewport. Syntax and whitespace checks pass. Owner's original long score/recording and physical Fishman acceptance remain pending; existing extension changes are untouched.

## Score selection in the sync editor — 2026-10-28

Owner approved separate score target, black playback position and red recording-time selection. Native score clicks now select the corresponding sync target and Add/Update action, preserving native seeking and red time. Repeat occurrence follows native seeking; fractional onsets receive a temporary selected triangle. Zoomed timelines reveal the target.

Triangle clicks already avoided transport seeks. Inspection found waveform-seek reveal requests could remain queued across a subsequent target choice; target reveal now cancels the pending acknowledgement reveal and scheduled cursor-reveal generations. This addresses a possible competing scroll, not a proven reproduction of every reported random jump. The blue native cursor still represents the black playhead and may differ from the chosen score target.

Validation: 476 Node tests pass, including repeated/fractional source-beat projection. Isolated Chrome passes actual notation clicks, selected triangles, preserved red time, Add/Update, triangle no-seek, extreme zoom and existing practice restoration/synthetic MIDI/Wait checks. Original long score/recording, audible playback and physical Fishman acceptance remain pending. Unrelated extension work is preserved.

## Media ruler and compact editor — 2026-10-28

Owner reports improved media sync but blurred timestamps at high zoom. The previous SVG expanded to hundreds of thousands of pixels; browser raster limits could degrade text despite counter-scaling. The new viewport-sized sticky SVG uses a logical-width spacer and moving viewBox. Ruler spacing uses round time intervals; only visible ticks and markers are drawn. Scroll redraws reuse guide projections and do not rebuild the point list. Waveform sampling stays bounded by visible width and existing decoded data. No measured cross-device performance claim is made.

Removed repeated measure/time/status prose from the main editor; fields remain authoritative, one compact preview/playhead line remains, long guidance moves into the existing options disclosure, and bottom errors/confirmations remain visible. New/reset editor height is 320 px; existing saved heights are preserved. Opening an empty editor also opens Load/options; reopening an attached recording goes directly to the editor. Native alphaTab, source/profile formats, grading, MIDI and Wait rules are unchanged. Unrelated extension packaging work is preserved.

Automated verification: 475 Node tests pass, including adaptive ruler precision/count and updated default-size tests. Isolated headless Chrome exercises a 1280×720 editor, maximum 256× zoom, horizontal scrolling, unique millisecond labels, viewport-sized SVG and accurate click-to-time mapping and sync-point dragging, empty/loaded reopening, existing practice restoration, synthetic MIDI grading and Wait gates. Laptop and extreme-zoom screenshots were inspected. This is automated browser evidence, not owner/Fishman or audible playback acceptance; long YouTube recording and normal-browser laptop acceptance remain pending.

## Launchers prefer localhost — 2026-10-28

Owner requested both Windows and Mac launchers display the IP but open localhost after verified YouTube origin-dependent behavior. Changed the shared local-web-server.cjs browser URL only: binding stays 127.0.0.1 and the validated/default port is used in all output/open/copy paths. Startup prints both localhost URL and loopback IP/port, explaining which to use for YouTube. Both wrappers continue calling the same server with --open. README explains separate browser storage and deliberate Backup/Import transfer; no data is moved automatically. Existing extension packaging changes remain untouched. Verification: all 474 Node tests pass with Node 24, shared-server syntax and diff whitespace checks pass. A real temporary server on an unused custom port printed the expected localhost URL plus 127.0.0.1 IP/port, and an HTTP request through localhost returned the app successfully; the test server was stopped without touching Live Server. Existing clipboard tests use the localhost URL and fake clipboard processes. Actual Mac Finder/default-browser and Windows double-click/clipboard acceptance remains separate.

## All Of Me origin-dependent YouTube result — 2026-10-28

Further investigation identifies a concrete condition, superseding the earlier unresolved diagnosis for current loading. YouTube's normal watch-page player response for EmeenSNRGBc reports status OK and playableInEmbed:true. Its embedded_player_response under PLAYER_VARS instead returns previewPlayabilityStatus UNPLAYABLE with only “This video is unavailable” when embedded from http://127.0.0.1:8081. Both official youtube.com and youtube-nocookie.com embed hosts reproduce that failure; the same-creator control 2K_sBujnYfo returns OK. A direct navigation to /embed without a parent/referrer returned 153 for both and is not valid evidence about this 150 failure.

Controlled in-memory parent pages (no deployed files or altered repository code) change only the parent address: http://localhost:8081 returns preview status OK for EmeenSNRGBc, and a test page at the existing https://ztbishop.github.io origin also returns OK. Actual current Guitar Trainer on the existing Live Server via http://localhost:8081 then loads the supplied All-Of-Me-ChM.gp and exact failing video successfully in two fresh isolated Chrome runs. An explicit Preview click reports playing:true and a recording clock advancing to approximately 2168 ms. No API origin spoofing, credentials, browser settings, vendor changes or alternate video were used. Owner's normal browser/server remained untouched. This is load/clock evidence, not listening or Fishman acceptance.

Conclusion: the current failure is reproducibly dependent on the numeric-IP embedding origin for this video, not a global disabled-embedding flag. YouTube does not expose the internal policy/reason for that origin distinction, or its history, so do not attribute it to a creator decision/copyright claim or assert which address the owner used previously. Recommend opening the same Live Server at localhost:8081 and loading the original file/link there. localhost and 127.0.0.1 have separate browser libraries/preferences; existing data stays at its original address, with existing Backup Library/Import Library for deliberate transfer. No automatic redirect or storage migration is added. Documentation-only update; diff check and actual browser observations are the relevant verification.


## YouTube comparison and owner correction — 2026-10-28

Owner reports EmeenSNRGBc worked before the two recent updates, then confirms rxsEDmdtRrY works in the current normal browser. Treat the historical working behavior as owner evidence; an isolated code-150 response does not establish when or why that behavior changed. The earlier recommendation to switch recordings was premature as a diagnosis of the reported regression.

Read-only comparisons used git-show response overrides on the same Live Server origin, without checking out/replacing files or changing the owner's Chrome profile. Full-app tests of pre-update bd1945a and current cf569bf both failed for EmeenSNRGBc in isolated Chrome: old code disposed the iframe on zero duration, while current code waited and surfaced code 150. A second controlled comparison used a visible 640×360 player with only each revision's media-player.js, excluding score, sync UI, automatic source selection and hidden-panel effects. EmeenSNRGBc produced code 150 with both adapters, and YouTube's own iframe displayed “This video is unavailable”. rxsEDmdtRrY loaded with both adapters at 2,257,000 ms. No autoplay or credential/settings changes were used.

Conclusion limited to tested conditions: the recent two updates are not necessary to trigger this failure; current YouTube loading works for the owner-confirmed control video. The cause of the change from the owner's earlier successful EmeenSNRGBc session remains unestablished. Do not claim the owner changed embedding permissions, that this link never worked, or that these tests reproduce the earlier normal-browser session. No further runtime change is justified by this comparison. Documentation-only follow-up; no new runtime tests required.


## YouTube metadata readiness — 2026-10-28

Reproduced against the owner's existing Live Server (127.0.0.1:8081) in fresh isolated Chrome using the supplied All-Of-Me-ChM.gp directly from its private disk location and EmeenSNRGBc YouTube link. Before the change, onReady arrived with getDuration=0; the app reported “Choose a recording with a known duration” and disposed the iframe before the actual provider result. The score loaded successfully. No private score bytes or screenshots are committed, and the owner's normal browser/profile/server were not changed.

Fix: wait for positive finite duration after iframe readiness, under the existing bounded loading deadline; clean up polling on success/error/disposal and ignore late/repeated readiness. Do not autoplay to acquire metadata. After the fix, the supplied link returned YouTube code 150 (embedding refused) in isolated Chrome. This is a provider response, not a claim that the video fails on youtube.com or in every browser/account. Earlier owner link c-cCNW73Qv0 loaded successfully with Recording selected and the native score player ready. Error 101/150 now gives a specific explanation and suggests another video/local recording. Official error meanings: https://developers.google.com/youtube/iframe_api_reference#onError.

Added delayed-metadata, cancellation/late-ready and provider-error/late-ready Node regressions. Validation passed: all 474 Node tests, the existing isolated Chrome sync/practice regression runner, changed-module syntax checks and diff whitespace review. Actual listening and physical Fishman tests remain pending. Preserve existing extension packaging work.

## Media sync usability and duration guard — 2026-10-27

Preserved pre-existing extension-store packaging edits (manifest, icons, NOTICE and packaging script). No score/media bytes are committed. The screenshot's generic error can be produced when YouTube revises its duration by a fraction of a second: validatePoints checks the untouched End anchor too. Added a bounded adapter guard and mocked-provider regression (2078 → 2077.7 seconds, Start at 47.038). This demonstrates and fixes that mechanism, not a confirmed reproduction with the owner's exact YouTube session. Material duration changes still reach validation; out-of-range user points remain rejected.

Loaded recordings now select Recording through the existing native host path without autoplay. Copy playhead only fills the seconds field; Add/Update saves it and pauses. Arrow steps are 0.01 s; typed 0.001 s precision remains supported. Purple score selection and red time selection occupy separated lanes. Zoom is adjacent/sticky; Paste sync points is under Load/options. The unused fretboard is temporarily hidden during editing and restored according to saved preferences, freeing laptop space without overwriting panel choices. README and MEDIA-SYNC document this workflow.

Validation: all 471 Node regressions pass with Node 24. Initial sandbox runs could not connect to localhost; rerun with approved local networking passed. Existing isolated Chrome native/synthetic-MIDI checks passed. Extended checks cover automatic selection without autoplay, typed millisecond preservation across target selection, Add/Update, copy without saving, zoom and 1280×720 layout, plus existing Realtime feedback/Wait/restoration and phone checks. A test initially assumed zoom reset between loads; corrected the test to explicitly Fit before checking a 120% zoom. Final extended Chrome runner passed; 1280×720 screenshot visually reviewed with full timeline and controls visible. All 471 tests passed again after panel changes; changed-module syntax and diff whitespace checks passed. Real YouTube/provider/listening and Fishman acceptance remain pending.

## Deferred MusicXML presentation fidelity investigation — 2026-10-26

Owner requested investigation of chord-frame finger numbers, simultaneous above/below direction words and slash-chord bass in Soundslice Tool exports, then explicitly chose to record the findings for a possible later revisit. **Investigation only; implementation is deferred.** No importer adapter, annotation overlay, numbered-diagram renderer, native/vendor change, upgrade or synthetic regression was added. Existing unfinished extension-store packaging changes were present and remain outside this documentation update. README needs no feature announcement because behavior has not changed.

Dependency evidence: assets/vendor/alphatab/vendor-manifest.json pins @coderline/alphatab 1.8.4. The official npm latest endpoint also returned 1.8.4 during this investigation. Current upstream develop source was inspected, not installed; it still lacks per-string chord-frame finger storage and the relevant harmony bass handling. Recheck versions/source if revisiting; neither a future fix nor upgrade compatibility is established. The existing documented vendor string-line guard is unrelated and was not changed.

Confirmed limitations in the pinned engine:

- MusicXmlImporter._parseHarmonyFrame reads frame strings, frets, first fret and barres but ignores frame-note/fingering. model.Chord has no per-string finger-number collection. Its showFingering flag does not establish support for storing/rendering these source labels; ChordDiagramGlyph renders fret/open/muted indicators and filled dots, without source finger numerals. Import-only data repair cannot make the native diagram draw them.
- _parseDirection retains one pending _nextBeatText string; later words can overwrite earlier words before the next beat. The model exposes one Beat.text field and TextEffectInfo uses an above-staff text band. The importer does not preserve source above/below placement as independent annotations. TextGlyph supports multiline text, but joining strings alone would not restore original placement. Offset/staff/voice anchoring would also need independent verification.
- _parseHarmony reads root/kind/degrees/frame and ignores bass. Slash-bass text could plausibly be restored through the supported chord-name model, without modifying note pitches or grading. Correct source-to-beat/chord matching, accidentals, repeated chord definitions and paired-part import still require original synthetic regressions.

Local verification used existing files in the owner's separate Soundslice Tool/private folder, read directly without copying them into this repository: life-of-a-fool-visible-frames-DIAGNOSTIC.musicxml (272 frame finger labels), lesson7-checked.musicxml (concurrent upper/lower direction words), and Soundslice engine validation/01 - Let It Snow.musicxml (six harmony bass entries). A fresh isolated Chrome profile and this app's loopback server exercised normal Open File and Keep separate. Native chord/model inspection confirmed absent finger-number storage and omitted slash bass. Actual trainer SVG text in Lesson 7 showed the lower instruction above the score and omitted the simultaneous upper instruction. One initial inspection assumed every staff had a chord map; the corrected null-safe read completed. This is automated model/DOM/SVG evidence, not proof of faithful engraving, listening, physical MIDI or an implemented fix. No private score, signed URL, capture, generated lesson fixture or screenshot was committed.

Proposed continuation, **not approved or implemented**: first use original synthetic MusicXML to test a narrowly scoped slash-bass adapter and preservation of direction/frame metadata. An app-owned presentation layer would need a separate feasibility trial for numbered diagrams and true above/below annotation lanes; public native model fields alone do not provide these layouts. Keep runtime native integration in js/alphatab-host.js and parsing/projection separate. Do not patch the vendor bundle, infer fingers, relabel unsupported placement as supported, add musical events or alter grading. Check ordinary and paired imports, offset/voice/staff anchoring, original/library bytes, zoom, wrapping, track visibility, native redraw and chord-display choices. Compare generated targets/timing before and after, then verify actual rendered results with synthetic fixtures and the local private diagnostics. Layout collisions and exact publisher engraving remain unresolved risks.

References inspected: [official npm latest metadata](https://registry.npmjs.org/@coderline%2Falphatab/latest), upstream [MusicXmlImporter](https://github.com/CoderLine/alphaTab/blob/develop/packages/alphatab/src/importer/MusicXmlImporter.ts), [Chord model](https://github.com/CoderLine/alphaTab/blob/develop/packages/alphatab/src/model/Chord.ts), [Beat model](https://github.com/CoderLine/alphaTab/blob/develop/packages/alphatab/src/model/Beat.ts) and [ChordDiagramGlyph](https://github.com/CoderLine/alphaTab/blob/develop/packages/alphatab/src/rendering/glyphs/ChordDiagramGlyph.ts). These develop links can change; the pinned local source is the reproducible baseline. For this follow-up, review documentation/diff whitespace only; no runtime change requires a new regression or hardware test run.

## Guitar Trainer Lesson Bridge naming — 2026-10-24

Started from clean main f620285. Owner approved making the app association explicit. Chrome manifest name/action tooltip and popup document title now say Guitar Trainer Lesson Bridge; popup h1 shows Guitar Trainer with a smaller Lesson Bridge line beneath, styled in popup.css. Current README/setup naming, architecture and TODO updated. Folder, extension identity/storage, protocol, permissions, versions and trainer/MIDI/Wait/feedback behavior remain unchanged; no new module or migration.

Verification: existing five extension Node checks and the isolated popup browser runner pass, including scan/copy/preferences/top/lower Send/error behavior. Popup screenshot visually reviewed; diff whitespace checks pass. This display-only change did not require new tests or repeating native/MIDI checks. Chrome APIs are mocked; owner should reload the unpacked extension to confirm its installed name, tooltip and popup heading in normal Chrome.

## Lesson Bridge top Send and app icon — 2026-10-24

Started from clean main eddaa53; owner approved the proposed shortcut and existing-icon reuse. Added a second Send selected lesson button beside Scan with a wrapping action row, preserving the lower button. Both bind directly to one sendLesson handler so Chrome permission requests still originate from the actual click gesture. Shared disabled state prevents concurrent scan/send; the top shortcut starts disabled and stays disabled after a failed rescan. Existing selectors, payload, review and lower send-status output remain. Packaged byte-identical app icon PNGs at 16/32/48/192 pixels under the extension's own icons directory and declared extension/action icons in its manifest, keeping unpacked installation self-contained. No new module, artwork, permissions, app/native/MIDI/Wait/feedback behavior or version change.

Verification: all 471 Node tests, popup syntax and diff whitespace checks pass. Existing manifest checks confirm PNG dimensions, exact equality to source artwork and action icon paths. Isolated popup browser checks pass initial gating, adjacent top buttons at the normal width, actual Send through the upper button, both buttons/Scan disabled while permission is pending, both restored after success and stale-send prevention after scan failure; lower-button transfer coverage remains. Popup screenshot visually reviewed. Chrome APIs are mocked: normal installed Chrome toolbar/icon presentation and actual upper-button provider transfer remain owner acceptance. Reload the unpacked extension in chrome://extensions; no trainer/hardware behavior was changed, and physical MIDI was not retested for this popup-only update.

## Methods discovery and selective lesson updates — 2026-10-24

Started from clean main at 043cd1b. Owner approved manual asset assignment/testing and asked to fix automatic Methods discovery too. Read-only signed-in inspection found Methods /l34943 embeds legacy app-shell courseid=1069/lessonid=34884, so its navigation ID cannot identify the manifest. The exposed player manifest provides MP4/HLS and sync, while visible downloads contain PDF/chart and MP3 jamtrack, with no supported score. Scanner now resolves both legacy/current player parameter forms, matches observed manifest identity and filters stale lesson resources. Standard lesson /v matching remains. No signed URLs or authentication are committed.

Popup adds manual all-candidate/custom URL/score filename/timing JSON choices, bounded score-header/timing checks and silent native/YouTube previews. YouTube discovery feeds the app's existing player. Schema v2 permits selected component updates while v1 remains accepted. Ready current score is required for partial updates. Timing-only validates before ordinary edit, retains score/source/profile identity and supports Undo; changed score/recording clears old alignment. Explicit retention reattaches an external/local/YouTube recording across a new score, with embedded backing rejected. Review, generation cancellation, optional saving and no autoplay remain. No alphaTab runtime, MIDI matching, Wait, grading, feedback, build/server or permissions change; app/extension versions unchanged.

Verification: all 471 Node tests pass. Isolated popup browser checks pass standard and Methods player identity/stale filtering, automatic Methods recording/timing defaults with no false PDF score, manual all-candidate/custom URL/filename selection, header/timing tests, metadata/YouTube previews and transfer, plus prior copy/redaction/preferences/error coverage. Chrome permission/storage/transfer APIs are mocked; fixtures are synthetic. One added fixture initially omitted its timing endpoint and failed Send; adding that synthetic endpoint resolved the test. Real app/native browser checks pass timing-only resource identity/no-media-reload, rejected duration preserving anchors, recording-only replacement clearing old alignment, explicit retention across new score, plus existing full import/paste/review/cancellation/Wait checks. Existing sync/practice browser checks pass native editor-exit restoration, synthetic MIDI feedback, Wait gates and layout persistence.

Syntax and whitespace checks pass. Visual popup review caught label display styling overriding hidden custom fields; an explicit hidden rule and browser visibility assertions fix that, with the popup runner passing again. Pending: owner reloads unpacked extension, hard-refreshes app and checks actual signed-in standard/Methods selection and playback, matching existing score for PDF-only lessons, manual choices, audible timing across the arrangement, optional saving and physical Fishman Realtime/Wait. No general cross-origin frame scanning, internal notation conversion, XML extraction/merging or store publication was implemented. README, architecture, TODO, setup and Media Sync notes record the continuation path.

## Hosted Lesson Bridge destination default — 2026-10-24

Follow-up from clean main f7c0cc9: owner requests explicit `/index.html` guidance beside the target field. Updated popup hint with emphasis plus README/setup guide and architecture/TODO. No JavaScript, validation, matching, storage, version or practice behavior change. Existing isolated popup browser checks and diff whitespace review pass; normal extension text acceptance requires reload. Existing directory/index.html aliases remain supported rather than adding a new restriction.

Started from clean main at 13d0b47. Owner requests the hosted app `/index.html` URL as default and persistent user overrides. Updated only popup target initialization/input saving plus placeholder/help; existing chrome.storage.local remains the persistence owner (not the trainer webpage's localStorage). Valid saved addresses, including earlier localhost choices, win over first-use default. Valid edits save on input even before any Send; malformed/incomplete input does not overwrite the last valid choice. Invalid stored values/storage-read failure fall back to the hosted URL; delayed reads cannot overwrite current edits. No app runtime, permissions, protocol/version, MIDI matching, Wait or feedback changes.

Validation: isolated Chrome popup runner passes first-use hosted default, a valid localhost edit saved without sending and restoration across popup reload; existing scan/resource-copy/timing/transfer checks continue to pass. Extension storage is mocked with a persistent per-test backing store; this tests preference wiring without touching the owner's profile. Changed extension/runner syntax and whitespace checks pass. Actual extension reload/custom-address persistence remains owner acceptance; this update neither verifies nor changes the hosted site's deployment.

## Manual timing copy/paste — 2026-10-24

Started from clean main at e590fbf. Owner requests copying detected sync points separately and pasting them after adding a video, then also asks for copying any discovered asset link. Successful extension timing inspection now exposes the complete normalized JSON array and Copy sync points independently of score discovery. Every candidate also has Copy link for its full original URL/access parameters; the normal display stays redacted. Clipboard writes are gesture-triggered; failure selects the complete readonly JSON/link field for manual copy. Nothing is copied until the user clicks. No new extension permissions, persisted data, version or protocol changes.

Added a closed Paste sync points disclosure to the existing Media Sync editor. media-controls validates the bounded JSON through the existing pure Soundslice conversion against current score/timeline and recording duration, then calls ordinary edit. This retains score/recording identity, host/session alignment-reset behavior, unsaved status and Undo/Redo; no auto-save/autoplay or grading/Wait changes. Invalid JSON, mismatched endpoint and over-duration points leave prior alignment untouched. Paste text/status clear on recording disposal/score replacement. No new module or cross-origin scanning capability is introduced. README/architecture/MEDIA-SYNC/LESSON-BRIDGE/TODO document usage and boundaries.

Verification: all 468 Node tests and changed-module/runner syntax/whitespace checks pass. Isolated extension/app browser checks pass timing-only discovery/copy, all 20 points beyond the 12-point preview, Copy link on every candidate, retention of full URL access parameters, clipboard-blocked JSON/link selection fallback, prerequisite gating, rejected JSON/mismatch/duration preserving native alignment, valid application and Undo/Redo without score/recording replacement. Existing synthetic MIDI/media practice restoration also passes. Copy/paste controls were visually reviewed in isolated screenshots. An initial optional screenshot capture targeted the closed paste disclosure; the runner's capture was moved after opening/applying and the rerun passed. Clipboard and Chrome extension APIs are mocked in the popup runner; real OS clipboard/permissions and owner lesson copy/paste acceptance remain pending.

## Practice-ready import completion and partial-import questions — 2026-10-24

Started from clean main at eff6c87. Owner confirms TrueFire transfer worked and supplies review/success screenshots; they request automatic Finish editing and fewer popups. This upgrades the tested lesson's import from pending to owner-confirmed, without assuming all-measure audible alignment or physical MIDI. The receiver still requires its one replacement review, then closes automatically on success with a six-second nonblocking status notice instead of a second dialog. Errors remain visible. Valid timed imports use the existing media-controls.finishEditing path; score-only completion closes any retained editor too. Recording without real timing keeps manual alignment open. Imported points remain unsaved, Recording stays selected, practice mode is retained and playback does not start. No extension/protocol/version/native-host/evaluator/Wait/feedback change.

Owner also asks about incomplete resource sets, Dropbox and Teachable frames. Current protocol requires a score and uses new-score clearing semantics; recording/timing-only replacement of existing components is not implemented. These limits plus future Keep current/Replace and permissioned frame-scan investigations are documented in LESSON-BRIDGE.md/TODO rather than expanding this UX fix. A cross-origin notice is not evidence that timing does or does not exist. Paid personal Soundslice tools do not by themselves establish publisher embed data access. No Teachable URL has been inspected in this change.

Validation: all 468 Node tests and changed-module/runner syntax/whitespace checks pass. The updated real-app import runner passes automatic dialog/editor closure, Play readiness/focus, retained native timing/unsaved state, no autoplay/library/profile writes, score-only completion, missing-timing manual editing and preserved silent Wait mode. Existing review/error/cancellation/mismatch coverage remains. The existing sync/practice browser runner also passes native editor-exit restoration, synthetic MIDI feedback, Wait gates and phone/layout persistence. An isolated ready-to-practice screenshot was visually reviewed. Normal-browser revised completion/Fishman acceptance remains pending. No running owner browser/server was changed.

## Lesson Bridge selected import — 2026-10-24

Owner confirmed GP5/video/timing resources from the installed extension for All About Me — Playalong, course 961/lesson 32684, then authorized implementing transfer. The preceding non-Soundslice overview scan was explicitly discarded. Read-only network verification returned the three timing points `[[0,9.905581],[95,199.885199],[96,201.86074400000066]]` and a complete 205.806-second HLS playlist. The actual player manifest also exposes encoded MP4 sd/mediaurl routes; classification now recognizes them and the popup prefers MP4. Soundslice metronome assets, malformed timing and other-lesson timing are excluded. No signed URLs, original score/media bytes or credentials are committed. Started from clean main at 39e817a.

Added extension transfer.js, app lesson-import-data.js/lesson-import.js and isolated lesson-import.css; updated scanner/popup/media-controls/bootstrap and launcher stylesheet allowlist. LESSON-BRIDGE.md documents every new module, protocol, interaction and failure boundary; README is player-facing. Extension prototype is 0.2.0; app remains Beta v0.0.4 with no new release/tag/store publication. No alphaTab-host/vendor, MIDI evaluator, Wait progression, feedback or preference rules changed.

The extension fetches selected score bytes (12 MB cap) and optional timing (1 MB cap) after explicit host grants, remembers only the app address and posts a versioned payload via isolated script injection into one exact matching existing app tab. The app validates independently and requires visible replacement review before opening score or contacting recording hosts. Its same-window/origin message checks are not cryptographic sender authentication. Cancellation leaves current work intact; acceptance follows ordinary score-load replacement/reset semantics. Recording/alignment failure reports partial state with any opened score retained. No auto-save/autoplay. Imported alignment uses native expanded measure occurrences and complete endpoint/duration checks; unsupported hide-playhead flags fail to manual alignment. Generation/score guards prevent old imports attaching to new scores/sources. Existing media editor exit restores practice through native host wiring.

Verification: all 468 Node tests pass, including malformed/unsafe payloads, bounded downloads/HTML sign-in rejection, encoded MP4/filtering, repeat/ending/DC/DS conversion and terminal/fraction/duration/unsupported semantics. Isolated Chrome popup tests pass with mocked extension APIs and synthetic network resources, including selection/download/payload serialization and other-lesson timing filtering. The real-app import runner passes using native bundled GP bytes, a synthetic WAV and actual one-shot delivery: origin/schema/review/Cancel/concurrent-offer gates, no premature recording fetch, native score/media/three-anchor mapping, no library/profile writes or autoplay, wrong-length timing recovery, score-only load and superseding file selection during pending media. Existing run-sync-practice-browser.cjs passes Synth/Recording editor-exit restoration, loops/cursor/targets, synthetic MIDI feedback, Wait gates and saved layout/phone checks. The sandbox blocked the initial real-app runner's localhost connection; the permitted rerun passed. Syntax/whitespace checks pass; isolated popup and app-review screenshots were visually reviewed.

These synthetic checks do not verify Chrome's real optional permission UI, signed-in TrueFire score download/MP4 redirect access, audible alignment through all 96 performance measures, expiring-link reopening or Fishman hardware. Owner discovery confirmation is distinct from pending full automatic import acceptance. Reload the unpacked extension and hard-refresh the app before testing; use the actual Live Server/launcher address and one matching open app tab. No changes to the owner's running server/browser were made.

## Lesson Bridge discovery prototype — 2026-10-24

Owner approved the recommended discovery-first workflow after discussing Chrome-only support, unpacked installation and later private Chrome Web Store distribution. Started from clean main at 5f8b50b. Added the separate `extensions/lesson-bridge` Manifest V3 popup and `docs/LESSON-BRIDGE.md`; root README remains player-facing. No changes to app JavaScript, native alphaTab, MIDI matching, Wait, feedback, preferences, Live Server or launcher. No app version/tag/release/store publication. Extension version 0.1.0 identifies this independent prototype.

Scanner takes an explicit bounded page/same-origin-frame snapshot, exposed inline URL declarations and existing resource names; TrueFire alone can read an observed same-origin manifest or construct its known endpoint from exposed numeric player IDs. Classification handles encoded TrueFire GP5 redirects and Guitar Pro/MusicXML/media/timing candidates without fetching score bytes. Popup displays text-only results with redacted URL parameters and no persistence. Inspect timing requests optional HTTPS-host access and validates Soundslice arrays; redirected/private/sign-in-required responses can fail and no timing is matched to a score. Chrome retains granted optional host access until revoked; popup results themselves are ephemeral. No background/sniff-all listener or extension-to-app receiver.

Historical user-confirmed evidence is limited to a playable TrueFire URL and the first anchor around 10.41 seconds for lesson 32682. The retrieved prior chat included GP5, HLS/MP4 and sync JSON resources; current authenticated extraction and end-to-end alignment are pending. Owner also asked about Soundslice-only lessons: detect supported score files when exposed, but paid personal Soundslice tools do not automatically grant publisher-slice export; internal notation conversion remains a separate unimplemented investigation. The reported Claude forum workflow is unverified.

Validation: all 462 Node tests pass (459 existing plus three discovery/timing/manifest regressions), including the original GP5 redirect and timing points, deduplication, unsafe URL rejection, redacted query display, malformed timing and candidate limits. The initial sandbox run passed 461 and blocked the existing localhost-server test with EACCES; a permitted rerun passed all 462. Isolated Chrome checks in `tests/run-lesson-bridge-browser.cjs` exercise the real scanner against synthetic same-/cross-origin frames and a mocked TrueFire manifest, then the actual popup modules with mocked Chrome APIs: candidate review, timing permission decline/no request, grant/preview, safe text rendering, empty results and error retry. Syntax and diff whitespace checks pass. Actual unpacked Chrome installation, optional-host grant/decline, current TrueFire DOM/manifest and real score/media access remain owner acceptance; synthetic/browser tests cannot establish these or physical Fishman behavior.

## Beta v0.0.4 preparation and GitHub Pages guidance — 2026-10-24

Owner explicitly requested publishing Beta v0.0.4 after the licensing update, lifting the previous documentation/licensing hold. Started from clean main at 2325573, matching origin/main. Verified v0.0.4 unused locally/remotely and no prior GitHub Releases. Existing local v0.0.3 is historical and absent remotely; preserve it and all other tags rather than retargeting or pushing unrelated tags. Updated version.json/current guidance to 0.0.4, saved docs/releases/v0.0.4.md as the release body and added docs/PUBLISHING.md for license verification, owner-controlled visibility and main/root Pages setup. Root .nojekyll prepares static hosting without Jekyll; no workflow/build/runtime module or MIDI/Wait/feedback/native alphaTab changes.

GitHub's license API confirms GNU Affero General Public License v3.0 (AGPL-3.0); README/LICENSING.md additionally specify the application's or-later grant and exceptions. No license picker/settings change is required. Repository remains private at preparation; a private release stays restricted. Visibility and Pages activation are separate owner steps. The expected Pages URL is documented as unverified, not presented as an already running site. README remains version-free player guidance and explains named release Source code (zip) downloads.

Release checks: all 459 Node regressions pass. Isolated Chrome desktop/phone guide/demo/license/source navigation, offline runtime assets, explicit library save/reopen, anchors/fallback and no-page-error checks pass. Isolated Windows PowerShell updater tests pass for notices/hashes, integrity failure, missing runtime/license rejection and rollback. Official alphaTab 1.8.4 CheckOnly passes without installation; all seventeen installed manifest hashes verify; the documented TypeScript patch applies to the original upstream file. A first repeated patch check targeted the already-patched scratch fixture; restoring its original scratch source made the check pass, without repository changes. Host/server/browser-runner syntax and diff whitespace checks pass. No runtime files or vendor bytes changed for this release. Publication follows the reviewed release commit; the final tag/prerelease result is recorded below after verification.

Pending acceptance: owner changes visibility when ready, checks license/source/release links while signed out, enables Pages, then checks hosted assets/playback, browser library import, Help links and real Fishman Wait/Realtime. Public deployment, hardware/listening, provider and Mac launcher acceptance are not inferred from these automated checks. Previous normal real-guitar owner acceptance remains recorded separately.

Publication verified: release commit 7deb130917375f8497bd484b2a34b063e7a56e34 pushed to origin/main; new annotated v0.0.4 tag c109ab06cf3d277f1ec3d4a9cc0681b88c5ffc6d pushed without changing older tags. GitHub Release [Beta v0.0.4](https://github.com/ztbishop/guitar-trainer-studio/releases/tag/v0.0.4) is published, not a draft, and marked prerelease. Remote peeled tag matches the release commit. The tagged root license is recognized as AGPL-3.0, and the tag includes root LICENSE, dependency notices/source patch and .nojekyll. Repository remains private and Pages has not been enabled by this task. This documentation follow-up records publication without moving the fixed release tag.

## AGPL application license and preserved dependency notices — 2026-10-24

Owner approved licensing updates after reviewing Piano Trainer Studio's AGPL v3 and alphaTab's MPL 2.0. Started from clean main. Added the unchanged GNU AGPL v3 text as root LICENSE (copied from Piano Trainer) and an explicit AGPL-3.0-or-later application grant in README/docs/LICENSING.md. Third-party scope is explicit: alphatab-host.js contains native-method compatibility adaptations and retains MPL-2.0; the combined AGPL distribution uses MPL section 3.3 additional distribution while preserving MPL source rights. The host change is a notice header only. No MIDI matching, Wait progression, performance feedback, native alphaTab behavior, preferences or vendor runtime changes.

Restored seven original notices/provenance files from the official alphaTab 1.8.4 npm archive after matching its SHA-512 against the existing manifest: root LICENSE/LICENSE.header, Bravura OFL/FAQ/font log and Sonivox LICENSE/README. Added full Apache-2.0 text and integrated MIT/BSD copyright/terms, retaining Marked MIT and CC0 demos. Final hash verification found the previously documented native TabBarRenderer.collectSpaces guard in alphaTab.js (2026-10-19); its manifest still held the original package hash. Preserved the existing runtime bytes, recorded the actual installed hash plus original upstream hash/modification metadata, and added the corresponding MPL TypeScript patch/source instructions. All other runtime assets match upstream. New notice files use LF attributes to preserve upstream bytes/hashes on checkout. No runtime reinstallation or upgrade performed.

docs/LICENSING.md owns source links, inventory, redistribution/maintenance duties and limits; the root README remains player-facing. Help exposes License & Source with copyright, redistribution and no-warranty wording. The optional launcher now serves root LICENSE and plain-text extensions, retaining its existing allowlist/containment checks. The alphaTab updater requires/hashes seven notices with its ten runtime assets; fixture tests verify preservation, notice hashes and missing-license rejection before replacement. Future updates must also review the external integrated notices/source links; automation cannot establish legal compatibility or underlying sample rights.

Validation: all 459 Node regressions pass, including real HTTP license/notice access and private-path rejection. Windows PowerShell 5.1 isolated updater tests pass for check-only, complete install/backup/notice hashes, bad integrity, missing runtime/license rejection and rollback. Real official 1.8.4 -CheckOnly passes without replacing the vendor bundle. All seventeen corrected manifest entries verify against installed runtime/notice bytes; all ten runtime files remain identical to the starting Git checkpoint. The TypeScript patch applies to the exact upstream 1.8.4 file. Changed host/server/browser-runner syntax and git diff --check pass. Isolated offline-internet Chrome checks pass for the License & Source new-tab link, AGPL section, served full license, desktop/phone fit, demos/save/reopen, guide anchors/fallback and no page errors. Phone licensing screenshot visually reviewed. Initial sandbox runs blocked loopback access; reruns with loopback permission passed. The browser runner's stale broad Help selector was narrowed to the actual guide link after an initial selector timeout; no app fix was needed.

Limits: this records upstream Sonivox licensing/provenance, not independent clearance of each sample. Public hosting must expose matching source; the repository remains private. Owner should hard-refresh Help, open License & Source and verify license/source links in the normal browser; hosted access and physical Fishman/listening/Mac acceptance were not established by these checks. No version bump, tag, release, repository visibility change or Pages activation; baseline remains 0.0.3 and release hold remains. Routine commit/push follows standing authorization.

## Owner-tested MIDI options and demo links — 2026-10-24

Owner explicitly requested removing the TriplePlay not-every-model/configuration disclaimer and recording their successful use with occasional mistakes, better than software in their tests. Updated README experience cells for MG3 (usable, occasional extras, some chords benefit from a rake) and MiGiC Poly (tested, can work in Wait with feedback hidden to reduce distraction, many extra attacks/wrong notes); NX and other alternatives remain untested. Replaced the now-inaccurate all-other-setups-untested introduction. Added demo links verified at jam.live/downloads and migic.com/poly on 2026-10-24. State the personal-test scope once and retain explicit hiding-versus-grading/detection and One at a time-versus-Together-window distinctions. No runtime JavaScript, modules, settings, MIDI/Wait/feedback rules, alphaTab, version/tag/release changes. Started from clean Git.

Earlier read-only capture comparison in this chat supports the owner's report without proving physical playing accuracy: normalized accepted notes replayed through current WaitController at 80ms brief-error tolerance/range on, matching every recorded target. Earlier MG3 and MiGiC both reached 84 correct at the same target; MG3 replay counted 8 wrong (91%), MiGiC 84 (50%). The new MG3 capture hit the 10,000-message cap at measure 9 before the owner's acknowledged measure-10 mistake; for the same first 55 accepted notes, current MG3 counted 3 wrong (95%) versus MiGiC 45 (55%). MiGiC had 111 immediate same-pitch release/retrigger pairs versus zero in the new MG3 capture. These are separate performances and capture-segment app scores, not a controlled tracker benchmark or proof that the physical attacks were wrong. Personal capture files are not copied into the repository; no performance-score numbers are advertised in the README.

Validation: all 459 Node regressions and git diff --check pass. Isolated Chrome at 1440px/390px verifies all eight table rows, updated TriplePlay/MG3/MiGiC experience, removal of the old per-model/Neither tested wording, both manufacturer demo link targets and contained sideways table scrolling without page overflow/errors. No JavaScript changed, so no module syntax check is required. Temporary server/profile preserve the owner's browser/Live Server/storage. Owner wording review remains separate from automated verification; physical experience above is owner-reported. Hard-refresh the guide's MIDI appendix to review.

## MIDI requirement upfront and TriplePlay family naming — 2026-10-24

Owner requested simplifying the setup product label to Fishman TriplePlay across its variants and making clear near the beginning of README/Quick Help that guitar input must be MIDI, not ordinary guitar audio. Started from clean Git. Updated the opening README paragraph, first-session step, clean-input introduction and MG3 routing wording; added the requirement directly below Help's heading. Explain that the app does not listen to microphone/interface audio or perform audio-to-MIDI conversion, and that score browsing/playback work without MIDI while recognition/grading/Wait need it. Setup/comparison option labels use the family name; specific Connect owner-use evidence remains qualified. This does not alter separate recording/media playback features. No JavaScript, modules, MIDI/Wait/grading/alphaTab/defaults or version/tag/release changes.

Validation: all 459 Node regressions and git diff --check pass. Isolated Chrome at 1440px/390px confirms the explicit requirement is Help's first paragraph and near the top of the rendered README, the setup and table use Fishman TriplePlay family labels, no horizontal Help/guide overflow and no page errors. Phone Help screenshot visually reviewed. No application JavaScript changed, so no module syntax check is required. Checks use a disposable browser profile/temporary loopback server and preserve the owner's Live Server/browser/storage. Owner wording/appearance acceptance remains separate; hard-refresh Help/the guide to review. No new physical MIDI claim.

## MIDI input options appendix — 2026-10-24

Owner requested a comparison chart in a README appendix with the two current examples and a clear disclaimer for untested alternatives, then asked whether MiGiC is software and comparable to MIDI Guitar 3. Added source-linked rows for TriplePlay/Connect, MIDI Guitar 3, MIDI Bass 3, MiGiC NX/Poly, Submarine SubSix, BOSS GK-5/GK-5B + GM-800, Sonuus G2M V3 and REAPER ReaTune. MiGiC NX/Poly are software; Poly's advertised chord support is not verified quality/parity. Do not infer bass capability for MiGiC or broad app bass acceptance. Connect/MG3 owner use is distinguished from untested alternatives; source features/routing are not compatibility certification. Omit prices to avoid a stale buying guide. Standalone guide.css gives table cells a 140px minimum within existing horizontal scrolling after phone visual review showed cramped columns; README explains sideways scrolling. No runtime module/guide renderer, MIDI/Wait/grading or deferred feature implementation; version/tag/release hold remains.

Primary sources checked 2026-10-24 and linked in README: Fishman support; jam.live MG3/MB3 product pages (ordinary audio interface input and MIDI/MPE); migic.com/products/guitar-midi and /poly (NX mono, Poly advertised chords); submarinepickup.com/pages/compare (SubSix six audio outputs, not MIDI); boss.info/us/products/gm-800 (compatible divided pickups, Serial GK and MIDI output); sonuus.com/products_g2m_spec.html (guitar/bass modes and five-pin MIDI; overview indexed as monophonic, direct overview fetch timed out); reaper.fm/guides/ReaEffectsGuide.pdf (ReaTune MIDI events on pitch changes, not evidence of repeated-attack/low-bass suitability). General extra routing requirements are explained without claiming a tested configuration. No devices/software were bought or configured.

Validation: all 459 Node regressions and git diff --check pass. Isolated Chrome at 1440px/390px verifies eight source-linked rows/four columns, both local appendix links, initial heading hash navigation and no page overflow/errors. After visual review, final checks confirm minimum readable cell widths and sideways table scrolling on phones while the outer page remains fitted; desktop/phone screenshots reviewed. No JavaScript changed, so no module syntax check is required. Browser checks use a disposable profile and temporary loopback server without owner browser/Live Server/storage access. Owner wording review, listening and physical compatibility of alternative setups remain unverified; hard-refresh the guide and open Appendix: MIDI input options to review.

## Tracking-related feedback and optional simpler visuals — 2026-10-24

Owner approved making the connection explicit between conversion errors, correctly played notes appearing wrong/unrecognized, and optionally hiding distracting tablature feedback. Added plain-language guidance to README Reading the feedback and Quick Help, naming existing independent Tab highlights, Incorrect fret numbers and Poly estimates controls. Distinguish visual simplification from setup/tolerance adjustment: hiding cues does not change grading/Wait progression, repair detection or supply missing notes. Started from clean Git; no JavaScript, controls/defaults, storage, MIDI, grading, alphaTab or new modules. Version/tag/release hold remains.

Validation: all 459 Node regression tests and git diff --check pass. Isolated Chrome at 1440px/390px verifies the guidance in scrollable Help and the rendered guide's Reading the feedback section, no horizontal overflow and no page errors; the wording names the actual controls (Tab feedback highlights, Incorrect fret numbers, Estimate incorrect frets (Poly)). No JavaScript changed, so no module syntax checks are required. The temporary server/profile preserve the owner's Live Server/browser/storage. Owner wording/appearance acceptance remains separate; hard-refresh and review Help or the guide. No physical MIDI effectiveness claim or changed feedback behavior.

## MIDI options, clean-input setup and chord tracking advice — 2026-10-24

Owner requested user-friendly README/Quick Help guidance for standard guitars, Fishman TriplePlay and MIDI Guitar 3, gain/gate setup, incoming conversion errors and slower raking for troublesome polyphonic chords. Started from clean Git. Added a discoverable README section with manufacturer links and a short Help reminder linking to its local guide anchor. Distinguish upstream converter input gain/gate from app output volume, hex pickup sensitivity/fit from combined audio tracking, standard Poly MIDI from MPE/verified Hex, and received wrong versus missing notes. Slower rake is an optional practical trial, not a proven universal tracker improvement; One at a time permits it without a limit, Together still enforces its selected window, and Realtime still grades timing. No automatic tuning, tolerance/default changes, new modules, MIDI matching, Wait progression, feedback or alphaTab changes. Version/release hold remains.

Sources checked 2026-10-24: Fishman support https://fishman.com/tripleplay-support/ and Utility guide https://fishman.com/wp-content/uploads/2025/01/TriplePlayUtility-UserGuide.pdf (indexed Sensitivities guidance: target meter range and pickup height; direct PDF fetch exceeded browser-tool size limit). Jam Origin https://jam.live/modules/modules/ (standard tracker: actual tuning, interface gain before tracker Input, Gate threshold/responsiveness) and https://jam.live/products/MG3/ (ordinary audio interface input, standard MIDI/MPE and imperfect pitch tracking). Generic clean-signal/gate checks are practical setup suggestions, not fixed manufacturer values or a promise of error-free tracking. No third-party settings were changed or physical effectiveness tested.

Validation: all 459 Node regression tests and git diff --check pass. Isolated Chrome at 1440px and 390px verifies More → Help, scrolling to the reminder, its separate-tab local guide link, the new heading/TOC anchor, manufacturer link targets and no horizontal overflow. Phone Help and desktop guide screenshots visually reviewed; no app page errors. No application JavaScript changed, so no module syntax check is required. Browser checks use a disposable profile and temporary loopback server, preserving the owner's browser/Live Server/storage. Owner wording review and actual Fishman/MIDI Guitar setup effectiveness remain separate; hard-refresh, follow the setup link and compare one adjustment at a time with a familiar passage.

## Beat + Bar first-use default — 2026-10-24

Started from clean Git. Owner approved the recommended fretboard defaults and requested aligning the app where necessary. Only view differed: switched initial app-state, HTML selection and display-preference read/save fallback from Beat to Beat + Bar. Existing saved views remain authoritative. Visibility on, note labels, alternates off, left-handed off and automatic sizing already match; all fretboard options and manual sizing already persist through their existing display/workspace storage owners. No new runtime module/storage schema, grading, preview logic, MIDI, Wait or alphaTab changes. Root README, FRETBOARD, AGENTS, architecture and TODO record the decision. Version/tag/release hold remains in effect.

Validation: all 459 Node regressions pass, including updated first-use/invalid-field fallback expectations and existing independent saved view/label/alternate/visibility/orientation/sizing coverage. app-state.js and display-preferences.js pass node --check; git diff --check passes. Isolated Chrome profiles verify fresh Beat + Bar/note-label/alternate-off/visible/right-handed/automatic defaults, and separately saved Beat and Next with fret labels, alternates on, hidden neck, left-handed orientation and manual 240px height. State and controls agree after two demo score loads and reloads; no page errors. The first browser probe checked controls before preference restoration finished; correcting its startup wait produced the stated results without further application changes. Checks use a temporary loopback server and disposable browser storage, leaving the owner's Live Server/browser/preferences untouched. Physical MIDI and owner appearance acceptance remain separate; hard-refresh and review the saved choice, or use a fresh profile to see the new default.

## Native audio startup cancellation and standing Git authorization — 2026-10-24

Owner requested routine agent-managed commits/pushes and version/release handling; then explicitly held the next version/tag/release pending documentation work. AGENTS.md now authorizes committing/pushing completed verified updates with descriptive changes/validation, preserving unrelated edits, and reporting the commit/push result. Explicit version requests follow the separate metadata/tag/GitHub Release workflow; beta means prerelease, ambiguous numbers/status require clarification, routine pushes never imply a release, and no history rewriting/deployment is implied. Confirmed v0.0.3 already exists. This supersedes older owner-only publishing instructions; version.json remains 0.0.3.

Owner also confirms normal real-guitar practice checks are complete and proposes wider beta testing by TriplePlay/MIDI Guitar users. They report the USB unplug freeze across other Web MIDI sites; close the app-specific investigation as a known cross-site limitation, preserve the technical history and avoid claiming a fix or a proven native cause. Individual untested platform/provider/edge-case acceptance is not inferred from general approval.

Investigation: run-fast-pause-browser.cjs deliberately delays AudioWorklet addModule after native Play. Before the fix, Pause reproducibly raises InvalidStateError from bundled AlphaSynthWebAudioOutputBase.pause (stop called before start). Native worklet startup also lacked cancellation after Pause/destruction. Added a version/signature-guarded compatibility installer in alphatab-host.js, retaining native base allocation, processor/message/sample behavior and Pause cleanup while invalidating async starts and disconnecting unstarted nodes without stop(). Vendor bytes, grading, native transport seek policy, MIDI matching, Wait and performance feedback remain unchanged. No new runtime module. Architecture documents dependencies and upgrade checks.

Validation: all 459 Node regressions pass on Node 24.14.0, including five new native-class lifecycle cases for pre-start Pause, old/new restart ordering and native sample delivery, destruction, failed/obsolete loads and compatibility upgrade guards. The new isolated Chrome runner first failed against the original app with the exact stop-before-start InvalidStateError, then passed delayed startup → Pause/Reset/score replacement → release → normal playback/Pause, with no page errors or late source/worklet nodes. Existing sync-practice browser checks pass without their former worklet-ready wait: repeated Synth/Recording editor exits, restored native loops/cursor/shading, synthetic MIDI staff/tab/fretboard feedback, silent Recording Wait, placement persistence and phone layout. Changed application/test JavaScript syntax checks and git diff --check pass. The runners use isolated profiles/temporary servers, bundled demo scores and controlled worklet loading/synthetic MIDI; no owner browser, Live Server, hardware or storage is touched. Owner listening/physical MIDI validation of this particular startup edge case remains separate. Hard-refresh, try Play then a quick Pause/Reset and resume a familiar score; normal sound/cursor and retained Pause results should continue as before.

## Manual downloads and menu scope — 2026-10-24

Started from clean Git after the owner approved the read-only proposal. Added a static Downloads & releases link in More → Help & Guide, opening the repository releases page in a separate tab. The root README now explains releases versus the main-branch ZIP and manual local updating: back up the browser library, retain recordings/original files, stop the old server, extract the whole update separately, keep the previous copy, reuse the same browser profile/address/port and verify a familiar score. README.html renders the same Markdown without a separate content update.

Owner decision: retain Settings for MIDI device configuration and Practice for session/feedback options. LED hardware and automatic version checking remain deferred; no Piano Trainer edits. The link adds no GitHub startup request or version comparison. No runtime module, version bump, native alphaTab/MIDI/session/Wait/performance-feedback change, commit, tag, push or deployment. Architecture records static link/guide ownership and version.json as the future single app version source if version display/checking is separately scoped.

Validation: all 454 Node regression tests pass on Node 24.14.0; git diff --check passes. The initial sandboxed suite could not connect to its temporary localhost test server (EACCES); the permitted rerun outside that restriction passed in full. Isolated headless Chrome at 1440px and 390px verifies the actual More/Help path, release anchor destination, separate-tab navigation with null opener, guide rendering and update-section hash navigation, and no horizontal Help/guide overflow or page errors. Desktop guide and phone Help screenshots were visually reviewed. GitHub navigation was intercepted with a local response: this verifies the outgoing URL/new-tab behavior, not live GitHub availability, published release contents or a real download. Browser checks used their own temporary loopback server/profile and left the owner's Live Server/browser/storage untouched. No application JavaScript changed, so module syntax checks were unnecessary.

Owner acceptance: hard-refresh the normal Live Server browser, open More → Help & Guide, scroll if needed and open Downloads & releases; review the full guide's Updating your local copy section. Confirm the live releases page opens. An actual update/library restore and physical Fishman/browser session remain untested here; automated checks do not establish those outcomes.

## Paused loop reveal and media repeat/jump evidence — 2026-10-24

Owner approved after read-only investigation; Git was clean. applyPracticeLoop moved the native cursor but lacked the one-time viewport reveal already used by media seeking. Generalized that existing host helper as revealScoreCursor and shared its pending tick/frame generation with enabled loop changes. Reveal runs immediately after seeking and again on matching native acknowledgement, with deferred native cursor bounds, native forced scrolling when enabled and existing bounded viewport fallback when playback Auto-scroll is off. Changing/disabling ranges, source return and loading another score cancel obsolete requests. No Play/count-in, grading, Wait progression, MIDI matching, vendor or version changes.

Existing expanded native playback timeline and bar-occurrence media mapping were already repeat-aware. Added shared synthetic native fixtures plus five explicit Node cases for repeats, alternate endings, D.C. al Coda (1,2,3,4,1,2,5,6), D.S. al Coda (1,2,3,4,2,3,5,6) and D.C. al Fine (1,2,3,4,1,2). They compare native sync ticks/times/occurrences against each anchor, round-trip nonlinear media mapping and midpoint interpolation. No repeat parser or production mapping changes were needed. Browser runner imports those generated GP bytes through the app and uses real HTML audio playback with a synthetic silent WAV clock.

Validation: 454 Node tests pass; host harness now checks deferred reveal without playback and cancellation on score replacement. Isolated browser verifies a 48-bar score with start sliders, typed measures, rapid edits and unchanged-start end-range edits in Synth/Recording × Auto-scroll on/off without Play/count-in/grading. For all five musical forms, it checks paused seeks to every occurrence and continuous recording/cursor traversal through every visit after normal count-in. Existing sync editor/source transition browser regressions, syntax/whitespace and final results are recorded below. Physical Fishman, audible synchronization, provider-specific behavior and arbitrary imported score directions remain separate acceptance limits.

Owner local checks: hard-refresh the normal Live Server browser. Enable a loop, choose a distant start using its slider/measure field and change the end; cursor should become visible without Play or count-in, while gray shading remains. Repeat upward/backward, with playback Auto-scroll off, and with Recording selected. Then align/listen to a familiar repeated/Coda piece whose recording follows the same form; check each return/pass and jump. Add anchors for timing differences as needed. The app cannot make a recording that omits a written repeat follow a different musical arrangement automatically. Saved preferences, practice rules, commits and publishing remain unchanged.

Final checks: the existing isolated sync-practice browser runner also passes (repeated source/editor transitions, restored loops, staff/tab/fretboard synthetic MIDI feedback, silent Recording Wait, placement persistence and phone width). Syntax checks for changed application/test modules and git diff --check pass. Long-score reveal checks explicitly wait for native cursor bounds to identify the selected written measure, avoiding a false pass on an earlier still-visible cursor during asynchronous layout.

## Explicit sync preview exit and Left video default — 2026-10-24

Started from clean Git. Owner confirmed fretboard targets return after closing sync editor and approved clarifying the transition. Read-only baseline reproduced absent targets/loop shading while editing, restoration after closing, and Realtime synthetic pitch acceptance; all 448 baseline Node tests passed. No independent grading failure with editor closed was established. This change makes the existing editor/practice boundary visible, preserving native alphaTab and MIDI/session rules.

media-controls owns the new Finish editing / Return to practice button and shared × handler. Both close/persist editor visibility, pause preview via existing host.setMediaEditing, retain source/alignment, prepare fresh practice and focus Play; saving a profile remains explicit. Bootstrap labels main transport Preview while editing; inline help explains suspended targets/feedback/loops and source-button behavior. Loop controls reject editing/restoration intents and explain why; valid saved ranges remain. First-use/missing profile placement is Left; valid saved Above/Below/Left/Right survive. README and subsystem/architecture contracts updated. No new runtime modules, vendor/version changes, commits or publishing.

Owner acceptance after hard refresh in normal Live Server/browser:
1. Enable a short loop. Open Media Sync, load your video and update Start/End. Preview should play freely; no grading/targets/shading is expected while editing.
2. Select Synth audio, then Finish editing / Return to practice. Playback should pause, the button should say Play, fretboard targets and outside-loop gray shading should return, and the cursor should lie inside the loop. Press Play: only synth audio should sound; play correct/wrong notes and check score, staff/tab and fretboard feedback.
3. Repeat with Recording left selected when finishing. Press Play: recording/cursor should follow alignment, correct/wrong MIDI should grade, and looping should stay in the chosen section. A brief loading pause on source switch is expected; a stuck disabled Play, frozen cursor, absent restored shading/targets, unexpected autoplay, both sources sounding, or persistent absence of grading after Play are failures. Record the source, editor state and steps if one occurs.
4. In Wait after finishing, playback should remain silent/paused until MIDI solves each target; video can step with targets. Reopen/finish a few times and switch sources again.
5. Fresh/private profile defaults video Left. Existing saved placement should remain; change placement and reload to verify persistence. Saved sync profiles can restore their own placement. Hardware, audible alignment/provider behavior and owner appearance remain pending.

Validation: 449 Node regressions pass (including suspended Loop intent/choice preservation and valid/missing profile placement); changed JS/browser runner syntax and git diff --check pass. Isolated Chrome runner verifies Synth → Recording → Synth transitions repeatedly after endpoint edits, retained selected source/alignment, paused exit, native cursor inside restored range and gray shading, correct synthetic MIDI plus staff/tab/fretboard marks with either source. Recording preview plays in Wait while editing; after finishing, Wait keeps it paused/muted and requires MIDI to advance. Checks cover fresh Left, saved Above/Right after reload, persisted closed editor, × behavior and 390px page width; desktop/phone screenshots inspected. The runner uses generated silent WAV and synthetic MIDI, not real video/audio listening or Fishman.

Test pacing limitation: native worker Playing can precede AudioWorklet startup. An initial test paused immediately at that notification and exposed bundled alphaTab's InvalidStateError on stopping a not-yet-started source. Final checks await actual native output startup before Pause and pass without page errors. No vendor patch or native transport change was added; extremely fast Play/Pause during audio initialization is not claimed fixed by this UI change. This is distinct from the originally reported editor-visible suspension.

## Tolerance defaults and clearer setup guidance — 2026-10-24

Owner approved first-use Two held notes and Skipped strings only for Hex after discussing preferred tolerance/feedback settings. Updated application initial state, preference read/save fallbacks, initial HTML and invalid-state menu summary consistently. Valid saved choices remain authoritative; legacy allowMutedStringNoise:false explicitly preserves Off (true still maps to All). Session evaluators, eligibility, MIDI normalization, Wait progression, feedback rules and native transport are unchanged. All four feedback choices remain on; spikes stay on and range/brief filters stay off with 30 ms per-device duration.

README now treats tolerance as a useful setup check, explains the new defaults and trade-offs and records the owner's Two/Skipped/spikes-on/range-on/brief-on-at-60 ms setup as optional. General/per-device persistence is explained. Help adds one reminder; the expanded tolerance intro points to tracking errors/stalled repeats without a badge or extra closed-menu clutter. Poly helper text says estimated positions, not detected fingering, and suggests switching off for simpler feedback. Documentation reflects current behavior without advertising deferred features.

Validation: 448 Node regressions pass, including earlier saved One/Off, independent feedback/filter preservation, partial/invalid preference defaults and legacy disabled tolerance. Existing all-mode recognition and migration matrices pass with the new UI-default expectations; no algorithm modifications. Isolated browser/syntax/whitespace results follow in the handoff. Physical Fishman/MIDI Guitar and owner appearance/listening acceptance remain pending; saved personal choices are not overwritten.

Final checks: changed modules and browser runner pass node --check; git diff --check passes. The isolated Chrome runner verifies fresh Two/Skipped controls, all four feedback choices on, unchanged spike/range/brief defaults and 30 ms duration; a returning profile retains saved One/Off and disabled feedback across reload. Practice/Help guidance fits at 1440px/390px without horizontal overflow or page errors. No actual MIDI/clipboard/browser-profile changes or physical hardware acceptance claimed.

## Alternate-guide contrast — 2026-10-24

Owner approved clearer alternate-position styling. Replaced 55% group opacity with independent 70% pale-blue dashed stroke (1.8px, previously 1.5px) and 90% brighter label text. Radius, 12px text size, dark fill and render priority remain; no settings, MIDI, grading, transport or tab-feedback changes. README remains accurate with its existing dashed-guide description; no player workflow changed. Repository was clean before this pass.

Validation: 447 Node tests and the existing native preview/alternate preference browser checks pass. Unobstructed desktop/phone screenshots inspected; dashed guides remain separate from blue current/gold future markers. Browser-runner syntax and whitespace checks pass. Owner contrast/readability acceptance remains pending after hard-refresh, especially at manually reduced heights. No commits, pushes or version changes.

## Clear replayed collected-tone fretboard rings — 2026-10-24

Owner reports that correctly collected Wait chord tones leave purple rings after advancement if replayed before completing the chord. Supplied report confirms Poly/Wait: original C#3/A#3/E4 attacks are correct (sequences 4/124/423), new attacks for those pitches are ignored-collected-tone (1287/1300/1306), and A4 completes the chord/advances (1967). The display tracker remembered only original correct/onset-corrected attacks, so released/replayed held objects had no attribution. Extended remember with a read-only event/note-state context from bootstrap; an ignored-collected-tone replay links only to existing accepted IDs on its own event/interpreted pitch. No additional credit, errors, synthetic releases, tolerance or score feedback changes. Current chord feedback stays visible until advancement; replay identities then hide as accepted tails in both Poly/Hex.

Validation: 447 Node tests pass, including two replays during actual Collect/Together sessions × Poly/Hex, no record/stat/held-state mutation, no extra credit/error, strict missing-credit/wrong/filter rejection and a four-tone sequence derived from the supplied capture's pitches/channels/times. The personal report/score are not copied into the repository; this is an isolated pattern reproduction, not a whole-performance accuracy claim. Isolated Live Server synthetic-MIDI browser checks now release/replay a collected tone twice before chord completion, verifying zero leftover rings, unchanged correct/wrong counts and raw held-note retention in Poly/Hex, plus existing Realtime, genuine wrong-ring and paused/replay checks. Syntax/whitespace checks pass. README/FRETBOARD/architecture updated. Physical Fishman/MIDI Guitar and owner appearance acceptance remain pending; hard-refresh and repeat the described chord sequence locally.

Screenshot contrast feedback: the visible purple circles are held-input rings. Alternate guides are deliberately faint/dashed; their labels are difficult to distinguish in this crop. Recommended slightly brighter guide labels while retaining subdued dashed circles; no contrast/style change was made as part of this focused replay fix. Earlier uncommitted fretboard/guide work was preserved; no commits, pushes, tags, vendor or version changes.

## Measure preview continuity and alternate-position guides — 2026-10-24

Owner approved both display improvements and relevant README guidance. Beat + Bar now adds the next playback onset when its current measure runs out of future onsets; the next occurrence then shows its full bar as before. The shared next-onset selection follows native repeats and wraps enabled loops for both bar/next modes. It keeps rests empty and does not invent a song-end beat. Added saved showAlternatePositions boolean (off by default) and one popup checkbox. Exact current-target pitches project faint dashed blue candidates through existing tuning/capo/transposition arithmetic and current displayed range. Written targets/context win overlaps; live rings render above. Guides remain neutral and omit finger labels rather than guessing. No octave substitution, matching, session, Wait progression, score feedback, native vendor or transport changes.

Updated README's feedback/fretboard sections with boundary previews, alternate-position use/limits and accepted-tail/paused-ring behavior. Technical ownership and interactions are recorded in ARCHITECTURE.md/FRETBOARD.md. Previous uncommitted held-tail work was preserved; no staging, commits, tags, pushes or version changes.

Validation: 441 Node regressions pass, including new boundary/rest/voice/repeat/loop/end cases, exact-pitch/capo deduplication, guide neutrality/finger absence and saved toggle validation. Changed modules/runner pass syntax and whitespace checks. Isolated Live Server Chrome imports a native two-bar repeated GP fixture and verifies last-beat single-onset preview, full-bar restoration, actual repeat order, enabled-loop return, song-end absence, neutral alternate rendering, blank alternate finger labels, saved on/off choice and unchanged target/stat/state snapshots. Desktop/phone screenshots reviewed. Existing geometry passes 56 scenarios at desktop/phone; app/media checks pass 98 desktop and 97 phone cases. Synthetic MIDI Wait/Realtime × Poly/Hex retains accepted-tail hiding, genuine wrong rings, paused exploration and release/replay. Physical Fishman/MIDI Guitar, listening and owner appearance acceptance remain pending; hard-refresh and review boundary/loop transitions and alternate guides locally.

## Hide accepted held-note tails on the fretboard — 2026-10-24

Owner approved suppressing the clutter of previously accepted held notes across all possible Poly positions, extended to Hex, while explicitly preserving genuine wrong-note rings and preventing any new errors. Fresh paused exploration should remain visible; accepted tails should not reappear merely on Pause. Added FretboardHeldNotes display provenance keyed by raw held Note-On object identity and accepted outcome IDs. Prior-target accepted tails are omitted only from the fretboard's input projection; their MIDI/session held evidence is unchanged. Current-target/held-credit feedback stays visible. A release/reattack has a new object and cannot inherit hiding. Fresh ungraded attacks project neutral purple ahead of stale last-feedback colors; existing live wrong attribution is preserved. No new input filtering, synthetic release, error attribution, grading or tab-feedback policy.

Bootstrap extracts its existing neck projection into renderPracticeFretboard and records provenance only after the evaluator returns. If Wait already published synchronously, only the fretboard receives a follow-up paint; staff/tab marks are not repainted by this new path. The pure builder gains only the display-copy neutral flag. New module ownership/interactions are documented in ARCHITECTURE.md. The repository was clean at start; newer player guide/demo/launcher work was read and preserved. No root README, native vendor, session logic, persisted preference, version, commit, tag or push changes.

Validation: 438 Node tests pass, including actual Collect/Together/Realtime session matrices in both input modes, unchanged records/stats/held evidence/notation marks, accepted-with-errors tails, release/replay identity, successful onset correction, current held credit and neutral ungraded same-pitch input. Initial sandbox run blocked the newer loopback-server test (EACCES); the full suite passed with approved local-network access. Changed modules/runner pass syntax and whitespace checks. Isolated synthetic-MIDI Live Server Chrome checks pass Wait/Realtime × Poly/Hex: accepted tails vanish while raw notes remain held, correct count stays unchanged and wrong remains zero; deliberate wrong notes retain red possible-position/Hex rings; paused fresh input adds no errors, and released/replayed pitches remain visible. Browser readiness polling uses initialized synchronous app state so MIDI is sent only after count-in/native gate readiness. Existing fretboard geometry passes 56 scenarios at desktop/phone; existing app/media checks pass 98 desktop and 97 phone cases. Physical Fishman/MIDI Guitar, listening and owner appearance acceptance remain pending; test sustained correct/wrong tails, pause/replay and repeated-chord tolerance locally.

## Player guide wording — 2026-10-24

Owner requested removing the app version from README to avoid drift and questioned Node.js and the deferred-feature sentence. Removed the app version and the exact-position/Follow nonimplementation sentence. The existing player-facing pitch-grading explanation remains. Clarified Node.js is the runtime for the included launchers only; hosted use and another local server do not need it. README.html consumes this same Markdown automatically. No runtime, server, MIDI or grading changes. Documentation diff/whitespace checked; no additional hardware acceptance or regression run needed for this wording-only change.

## Beginner guide, optional demos and local ZIP launchers — 2026-10-24

Owner approved a beginner-friendly root README and formatted browser view, concise in-app help with a full-guide link, optional demos and one Launchers folder for Windows/Mac. The prior root README was tracked across many commits, not a duplicate of a docs README; it mixed history/agent instructions with user guidance and retained superseded Wait-only tolerance claims. Replaced it with current player guidance, preserving developer entry points through DEVELOPMENT.md, architecture, TODO, existing subsystem docs and standing AGENTS.md. Hosted use is described without inventing a deployment address. ZIP download points to the repository's existing main branch.

README.html renders that same Markdown with local Marked 15.0.12 (license/provenance retained), dedicated guide CSS and a small renderer/anchor/failure module. No remote runtime request is needed. More → Help & Guide stays compact, explains key menu locations and opens the full guide in another tab. Scores includes a collapsed Try a demo score section and guide shortcut. Three original four-measure standard-tuning GP exercises (First notes, Easy chords, Gentle picking) ship with editable AlphaTex sources, CC0 reuse notes and an optional native generation tool. Demo UI invokes the existing host loader with an ordinary File; no first-run JSON import, browser-storage seeding, automatic save or transport/grading changes.

Launchers contains Windows .bat and Mac .command files calling a dependency-free Node 22+ server. It binds only 127.0.0.1:8081, opens the default browser after successful listen, handles unavailable ports and serves allowlisted app/guide assets with containment and MIME checks. GTS_PORT is optional; consistent origins preserve existing library/preferences. Mac script LF endings are enforced. Node installation is needed before offline launch; local sounds/guide/demos and local user files are bundled/offline-capable, while YouTube/direct online sources still require connectivity. Live Server and the owner's usual browser/Fishman setup remain available.

Automated verification: all 427 Node tests pass (423 existing plus four native-demo/HTTP regressions); syntax and whitespace checks pass. Native alphaTab imports each GP with one six-string notation/tab track and four measures, renders SVG, generates MIDI and produces 15/7/29 practice targets. HTTP checks exercise actual local requests, GET/HEAD, workers/fonts, demos/guide and blocked traversal/private paths/methods. The initial sandboxed HTTP run could not connect to localhost (EACCES); execution with the required localhost permission passed. Isolated browser and launcher evidence follows below. No physical MIDI, audible playback, Mac execution, Windows shell security/Explorer prompt or owner appearance acceptance is claimed. Version remains 0.0.3; no commits/tags/pushes/deployment.

Final evidence: 429 Node regressions pass, adding actual CLI invalid/occupied-port error checks and injected native clipboard success/failure/missing-tool/pipe-error cases without touching the owner's clipboard. Owner asked for a copyable address: the launcher prints localhost and offers C then Enter using clip.exe/pbcopy in interactive terminals, confirms copying and falls back to manual selection. Isolated Chrome checks open all demos through actual buttons, verify ready native targets/no automatic playback/no library seed, explicitly save/reload/reopen one, exercise recoverable missing-demo errors, open Help's guide in a new tab, resolve every contents anchor/relative file link, check initial deep-link scrolling and readable fetch failure, and confirm desktop/390px layouts without horizontal overflow. Remote requests are blocked and none are attempted; no page errors. Desktop/phone screenshots reviewed. A small demo-disclosure margin and three-column button layout keep it separate from the existing library. Actual Windows/Mac launcher shell/clipboard interactions, Mac execute/security permissions, offline listening and physical Fishman input remain owner/platform acceptance checks.

## Scale full neck into manually shortened frame — 2026-10-24

Owner clarified that shrinking vertically should shrink the fretboard rather than hide strings behind a scrollbar. Added pure fretboardFit to select a proportional scale and reflow horizontal geometry as needed; the renderer now responds to container height as well as width. All strings, labels, markers and capo scale together (never above natural size), preserving round circles. Horizontal scrolling remains; vertical scrolling is replaced by fitting. Unscaled SVG metadata keeps workspace automatic sizing independent of the current manual scale, so double-click/Home returns to normal readability. Existing manual height/mode persistence and MIDI/session/feedback rules are unchanged. Prior uncommitted work preserved; no stage/history/version/publishing operations.

Validation: 423 Node tests pass; pure fit coverage checks narrow/wide and short/tall dimensions, scrollbar allowance and equal axis scaling. Isolated Chrome/Live Server verifies actual manual drag/keyboard shrink, smaller round circles, retained saved height after reload, all strings fitting within the viewport, no vertical overflow and automatic reset restoring scale=1. Existing geometry passes 56 cases at desktop/phone widths; app/media checks pass 98 desktop and 97 phone cases. Short-frame screenshot inspected. Standalone fixture regression caught unconstrained content height feeding back into scaling; fitting now applies only in the resizable app frame. Browser runner also waits for fixture initialization before clicking Run. Syntax/whitespace checks pass. Owner hard-refresh/visual and physical MIDI/listening acceptance remain pending.

## Snug automatic frame and saved manual resizing — 2026-10-24

Owner found the full-neck content floor too restrictive and approved trimming padding while restoring manual height control. Replaced the unconditional floor with automatic/manual modes in workspace-panels. First use fits content; old numeric saved heights restore as manual, while new fretboardAutoHeight metadata explicitly saves the mode alongside existing numeric sizes. Pointer dragging and Up/Down choose manual mode with a 144px control floor; double-click/Home/global layout reset choose automatic. Automatic fitting follows neck height/width without overwriting stored numeric sizes. Only horizontal overflow gets a scrollbar allowance. Fretboard frame padding drops from 16px/8px to 12px/4px; circles/text/string spacing and all MIDI/practice logic remain unchanged. Existing uncommitted Display and frame work was preserved; no staging/history/version/publishing operations.

Validation: 422 Node regressions pass, including mode compatibility, compact automatic geometry and independent saved sizes. Changed workspace module/browser runner pass syntax checks. Isolated Chrome/Live Server verifies actual divider dragging and keyboard shrink below automatic height, manual mode/height persistence after reload, vertical scrolling for the deliberate smaller size, double-click returning to automatic fit and automatic fit restoring after another reload. Existing all-profile no-overflow checks apply in automatic mode. Geometry passes 56 cases at desktop/phone widths; app/media checks pass 98 desktop and 97 phone cases. Desktop/phone screenshots inspected; marker dimensions remain 20px circles/12px text. Owner normal-browser appearance, physical MIDI and listening acceptance remain pending.

## Fit the fretboard frame to its neck — 2026-10-23

Owner requested enough frame height to avoid its vertical scrollbar when enabled. workspace-panels now derives a content floor from the renderer's explicit SVG height, measured frame chrome and an 18px horizontal-scroll allowance, with a 144px tools floor and existing 400px ceiling. Optional dynamic floors in fitPanelSizes prevent viewport fitting/small saved preferences from compressing the neck. Automatic fitting does not save or overwrite preferences; larger saved heights and manual persistence remain. A child-list observer recalculates on neck replacement/track changes. Removed the legacy ID-specific 32vh CSS cap, which browser measurements exposed while testing twelve strings. Outer workspace scrolling retains the existing score minimum on short screens. No renderer/MIDI/practice-rule or visibility/orientation storage changes.

Existing staged Display-cleanup changes were preserved; only working files were edited, with no staging/unstaging, commits, tags, pushes or version bump. Tests cover six/twelve-string content floors, compact tools, constrained available height and immutable saved sizes. Browser coverage seeds a saved 140px frame and checks fitting without vertical overflow for 1/4/5/6/7/8/12 strings and desktop/phone widths, while preserving that stored preference. Existing media/UI keyboard-size checks now compare the saved decrement to the actual starting frame height rather than the superseded fixed 190px assumption. Final verification is recorded below; owner hard-refresh/appearance and physical MIDI acceptance remain pending.

Validation: 421 Node regressions pass; changed JavaScript syntax and whitespace checks pass. Isolated Chrome/Live Server no-vertical-overflow checks pass on frame, content and neck scroller for all seven native profiles and at 1440/800/390 widths, with the saved 140px choice retained. Existing geometry passes 56 scenarios at desktop and phone widths; existing app/media checks pass 98 desktop and 97 phone cases. No physical MIDI/listening claim.

## Remove duplicate Display fretboard controls — 2026-10-23

Owner requested removing Display's left-handed checkbox and Fretboard help because the neck popup already provides them, while preserving functionality/storage. Popup orientation now directly updates existing ui.leftHanded, saves with existing display-preferences and repaints; it no longer depends on dispatching an event through the removed checkbox. Removed obsolete Display/bootstrap queries and dedicated CSS. Show virtual fretboard remains in Display. Consolidated full help guidance and the live fretboard-help-status readout into the popup Help section. Storage schema/key/default, hidden-neck orientation retention, help toggle, rendering and all MIDI/practice rules remain unchanged. Git was clean at start.

Validation: 420 Node tests and changed-module/browser-runner syntax checks pass; whitespace check passes. The isolated Live Server runner verifies that duplicate Display elements are absent, popup orientation saves and restores after reload, hide/show retains the saved choice, and popup help exposes live status. Existing geometry passes 56 scenarios at desktop/phone widths; app/media checks pass 98 desktop and 97 phone cases. Owner visual and physical MIDI acceptance remain pending; hard-refresh, inspect Display, then use gear → Left-handed/Help and reload. No version, commits or pushes.

## Fretboard readability and capo cue — 2026-10-23

Owner approved larger markers/text, stable vertical neck sizing during horizontal compression, sparse fret labels and a visible capo cue. Sparse labels start at 0, omitting 1 unless it is a current target. Targets/context enlarge from 16px to 20px and text from 10px to 12px; held rings become 24px and string spacing becomes 24px. Geometry reserves readable cells before distributing remaining width using the taper, then horizontally scrolls at its minimum. Explicit SVG pixel/viewBox dimensions prevent whole-neck scaling. ResizeObserver redraws the last display model on actual container-width changes and retains scroll, including right-edge anchoring for mirrored resizing. A Capo N badge uses existing nonzero staff capo and mirrors with the string labels. Sounding pitches, capo-relative fret numbers and physical inlay rules are untouched.

Existing geometry/UI modules retain their responsibilities; ARCHITECTURE.md documents the optional width arguments, pure sparse-label helper, resize observer lifecycle/signature and scroll interactions. No new preference, fade, vendor dependency, native transport, matching, Wait progression or feedback rule. Git was clean before this pass. No version, commit, tag or push changes.

Validation: 420 Node regressions pass, including new stable-height/cell/mirroring/sparse-label coverage; changed modules pass syntax checks. Isolated Live Server Chrome checks actual round 20px circles, 12px labels, invariant neck height and sparse labels at 1440/800/390 widths, nonzero capo, all native string-count tracks, saved controls and paused navigation. Existing geometry harness passes 56 scenarios at desktop/phone; existing app/media harness passes 98 desktop and 97 phone checks. Screenshots reviewed for six-string capo layout. Physical Fishman/MIDI Guitar, listening, real-file capo conventions and owner appearance acceptance remain pending; hard-refresh and review windows/orientation/scrolling and high/low fret labels locally.

Screenshot inspection caught workspace-panels.css's old phone-only 1200px minimum producing SVG letterboxing despite round-marker checks. Removed that override and panel-height SVG stretching, excluded close-button padding from geometry width, and strengthened browser checks to compare rendered width against SVG attributes and confirm the mirrored nut stays visible across resize. The final phone screenshot shows the readable neck with capo/string labels at its right edge; horizontal scrolling exposes higher frets. Syntax and whitespace checks pass.

## Fretboard previews, labels and paused browsing — 2026-10-23

Owner authorized local fretboard viewing modes, label choices, controls and paused navigation. Beat/Note names remain defaults; Beat + Next Beat/Beat + Bar and Fret numbers/Finger numbers/None save independently in existing display localStorage. Finger mode uses only explicit imported leftHandFinger, with T for thumb and blank when missing. Existing startup/pre-Play work is preserved. Git was clean when implementation began (the previously reviewed changes had already become baseline); no user changes were discarded.

Current targets keep blue and existing green/red pitch-based states, with readable labels and small correctness accents. Future positions are gold outlines; past bar positions are faint neutral without historical result colors. Current/future/past position overlap is deduplicated. Poly green accepts alternate neck positions just as existing pitch grading does; live held rings keep existing possible-position/Hex-string rules and release lifecycle. All four Score feedback preferences remain independent. No new string/fret grading or Poly inference policy.

New fretboard-context owns pure occurrence-aware track/range/context/step selection and label formatting; fretboard-controls owns the popup, controls and injected navigation. Native finger data is retained by score-playback; practice-visuals builds display positions, fretboard-ui renders them, and display-preferences validates/saves choices. Bootstrap coordinates the existing session reset paths and a transient browsing tick. Host-only seekPausedTick pauses, cancels count-in and seeks without Play. Arrows include rests/ties as display positions, clear current attempt/held evidence and remain paused; normal Play/count-in starts practice again. Enabled loops bound both context and stepping; sync editing disables arrows. Detailed ownership/interactions are in ARCHITECTURE.md and FRETBOARD.md.

Validation: 418 Node tests pass, including native Guitar Pro export/import of explicit thumb/little-finger data through the real normalized timeline, context priority, rest/subdivision selection, repeated-measure occurrence separation, range limits and all saved view/label combinations. Changed application modules and browser runner pass node --check; git diff --check passes. Isolated headless Chrome uses the owner's existing Live Server without changing the normal browser/profile or MIDI devices. Checks cover actual modes/labels, blank missing fingers, persistence after reload, mirrored orientation, all seven native string-count tracks, paused arrow navigation from active Wait/Realtime, loop endpoints, sync-editing gates and responsive popup. Existing geometry harness passes 56 scenarios at desktop and phone widths; existing media/app UI harness passes 98 desktop and 97 phone checks. Desktop/phone screenshots were inspected, including six-string/capo layout. No automated listening/physical MIDI claim.

The loop-boundary browser check caught an arrow using an obsolete browsing tick after a loop seek; origin selection now validates the browsing tick against the actual current position. The check passes after correction. Initial sandboxed browser navigation to localhost was blocked; the same isolated check passed with approved local-network access. No changes to Live Server, browser workflow, alphaTab vendor assets, MIDI matching, Wait progression or performance attribution. No new dependency/build step, scales, finger inference, version bump, commits, tags or pushes.

Pending owner acceptance: hard-refresh the usual browser; inspect all views and labels with representative tabs (including actual fingering if present), Poly alternate-position acceptance, Hex mapping, partial Wait chords, wrong-ring release, repeats/loops, arrow pause/count-in and synced recording alignment/listening. Automated tests cannot establish Fishman/MIDI Guitar performance, driver behavior or subjective appearance.

## Pre-Play fretboard target preview — 2026-10-23

Owner approved blue expected-note preview before Play. Wait's idle controller intentionally has no currentEvent; the fretboard previously consumed that null and remained unlit until Play. A pure fretboardDisplayEvent helper now keeps the existing session target when present, otherwise selects the first range-filtered expected attack at/after the current tick (existing one-tick tolerance), only before a session starts. Bootstrap passes this event only to the fretboard builder, using empty note states for the idle preview so it stays blue. Session state, active grading targets, score feedback, MIDI acceptance, transport and timing remain unchanged. No idle fallback during sync editing or after a started/completed session without a current target. Paused current targets retain normal correctness colors; X-only targets still have no invented fret positions.

Validation: 413 Node tests pass, including preview selection across rests/range boundaries, empty/end cases, pause priority, editing/completion gates and no input mutation. Both changed application modules pass syntax checks; whitespace check passes. Isolated Live Server native GP fixture checks verify Wait and Realtime first-target geometry before Play, seven selected-track previews, unstarted/nonplaying sessions, enabled-loop preview and Wait paused target retention. Loop checks allow existing one-tick native seek rounding. Actual owner score appearance, physical MIDI and listening remain pending. No native renderer, transport, grading, preference, version, commit or push changes.

## Startup fretboard — 2026-10-23

Owner requested a standard six-string neck before selecting music. Bootstrap passes noScore from the absence of AppState.score into the pure fretboard model builder. Only no-score/no-track display uses standard tuning [64,59,55,50,45,40], zero capo/transposition and the existing 24-fret layout. This does not create a track or grading targets. Loaded track/staff tuning, count, capo and transposition retain priority; invalid/percussion tracks do not receive a guessed guitar. Saved hidden and left-handed choices remain authoritative. Existing uncommitted Settings changes were preserved.

Validation: 412 Node tests pass, including fallback scope and track replacement; both changed application modules pass node --check and git diff --check passes. Isolated Live Server Chrome verifies a visible startup SVG neck, all seven native fixture track string counts (1/4/5/6/7/8/12), hidden preference on reload and mirrored startup with saved left-handed choice. No page errors. The initial browser check incorrectly waited for a zero-height SVG line to be visible; rerunning against the SVG itself passed. Owner startup/loaded-score appearance and physical MIDI acceptance remain pending. No native renderer, transport, grading, MIDI profile, version, commit or push changes.

## Settings text trim — 2026-10-23

Owner approved removing redundant connected-mode and profile-saving lines and shortening the Hex mapping. renderMidiUi now hides only known routine listening/receiving/mode confirmations when an input is active; waiting, None, unsupported/access errors and unrecognized statuses remain visible. Full status remains in diagnostics. Removed the main-view profile-saving line; Device settings help still explains per-device persistence and selecting an input before edits. Mapping now reads Channels, lowest → highest string followed by the actual channel sequence; dropdown bounds/validation are unchanged. This supersedes the earlier main-view profile-label decision. No MIDI routing, saving, grading or rendering changes.

Validation: 411 Node tests and changed bootstrap/browser-runner syntax pass. Isolated synthetic-device browser checks pass with assertions for hidden connected/mode confirmations, removed saving line, exact shortened sequence, visible waiting/None statuses and the existing persistence/reconnect/responsive checks. git diff --check passes. Owner hard-refresh/visual acceptance and physical MIDI remain pending. Existing uncommitted Settings work was preserved; no commits or pushes.

## Settings layout and per-device preference audit — 2026-10-23

Owner authorized the Settings tidy-up and asked to verify per-device Poly/Hex, MIDI channel/base/order persistence and late preferred-device arrival before the first score. Audit found these already implemented in midi-device-preferences.js/midi-router.js and wired through saveActiveMidiSettings in the actual control handlers. Existing Node coverage exercises separate profiles, reload, unique identity fallback, missing preferred input, first-note mapping and None/manual-selection priority. No reproduced storage/router defect; no routing, reconnect or profile-schema rewrite was needed. Automatic return already works independently of score loading, including after initial startup; it waits for the remembered device and never substitutes loopback. Selecting another input or None replaces that preference.

Settings previously allowed changing device controls without an active input, when no profile could be saved. Mode/channel/base/order/bend controls now disable in that state, and a short line identifies the selected device whose settings save, or asks the owner to select an input. The menu uses one reading column, compact aligned channel/bend rows, vertical Poly/Hex choices and the visible resulting Hex sequence. Removed redundant headings and moved duplicate status/support readouts into collapsed diagnostics; the primary connection/error status remains visible below Input device. Expanded device help retains browser/address persistence, reconnect/None, identity and bend details. All existing IDs/handlers and diagnostics/capture tools remain. Grading, score rendering, native transport, vendor assets, versions and Live Server/browser workflow are unchanged.

Validation: 411 Node tests pass; bootstrap and the new browser runner pass node --check; git diff --check passes. tests/run-midi-settings-browser.cjs runs against Live Server with an externally available Playwright package (GTS_PLAYWRIGHT_MODULE) and isolated headless Chrome; no project runtime dependency added. Its synthetic ports verify actual UI handlers, remembered missing-device arrival before any score, restored Hex 6/reverse mapping before use, edits to Hex base 10/bend 24 and Poly channel 3, independent mode/base/order/bend/channel restoration on switching and page reload, explicit selection priority, None cancelling later return, disabled unsaved controls, keyboard disclosure and four widths (1440/800/620/390). No page errors or horizontal popup overflow; desktop/phone screenshots visually reviewed. The owner's real ports, storage and normal browser were not used. Actual Fishman/MIDI Guitar persistence, device-ID stability, hotplug/driver behavior, loaded-score visual review and listening remain owner acceptance. No commits or pushes.

## Practice menu tidy-up — 2026-10-23

Owner approved the proposed menu organization. Practice now orders track/mode/conditional Wait controls, Score feedback, collapsed MIDI input tolerance, collapsed Realtime timing adjustment, then Clear practice results. Mode radios remain vertical. All four feedback switches remain independent, with Poly estimates beneath Incorrect fret numbers. Dropdown rows align on desktop and stack on narrow screens; Hex-only options have small badges. Short explanations retain essential trade-offs, while expanded How these settings work preserves the full held-note, extra-string/X and filter policies. Native details/summary supports mouse, touch and keyboard; no hover-only help. Tuning disclosures start closed on page load and remain open through ordinary UI repaints; their open state is not persisted.

A display-only summary reports the saved held-note allowance and enabled, available optional filters, excluding Hex-only settings in Poly and brief-error filtering without a selected input. It identifies unavailable Hex options without changing their saved values. Existing control IDs, handlers, preferences/defaults, grading, MIDI normalization, alphaTab rendering/transport, vendor assets and Live Server workflow remain unchanged.

Validation: 411 Node regression tests pass on Node 24; js/app-bootstrap.js and js/practice-menu.js pass node --check; git diff --check passes. An isolated Chrome context against the existing Live Server verifies initial collapse, desktop feedback visibility/order, Enter-to-expand, live summary updates, disclosures surviving repaints, saved Two/range/Wait Together 250 ms choices, independent feedback retention after reload, brief-error entry/arrow/hide behavior through the synthetic-input fixture, and no horizontal popup overflow at 1440/800/620/390 widths. Screenshots reviewed at desktop and phone sizes; no page errors. The initial sandboxed Edge launch failed before loading the app; isolated Chrome checks then completed outside that restriction. These checks did not use the owner's normal browser profile or physical MIDI. Loaded-score owner visual acceptance, Fishman/MIDI Guitar, actual Hex/Poly device switching and listening remain pending. No version change, commits or pushes.

## Explicit held-note limits — 2026-10-21

Owner requested bounded One / Two / Three choices because unlimited Multiple is too forgiving with MIDI Guitar. Dropdown retains Off and first-use One. Shared recognition enforces a maximum of 1/2/3 pending held-note slots per repeated chord, with at least one fresh required attack in every case. Two and Three retain the prior refreshed-tone/corrective-strum evidence and continued carryover rules. One, same-chord checks, releases, timing windows and X behavior remain unchanged. Saved legacy multiple migrates to two; valid explicit choices persist independently of other preferences. No unlimited runtime option remains.

Validation: all-mode Poly/Hex regression matrix checks each cap with one, two or three fresh tones in a four-note chord; preference tests cover legacy migration, round trips and invalid values. Final suite/syntax/whitespace results appear in handoff. Physical MIDI/browser acceptance remains pending: owner should hard-refresh and try Two on the repeated MIDI Guitar passage, then compare One/Three and confirm saved choice after reload. No version, native renderer, commits or pushes.


## Multiple held-note refresh correction — 2026-10-21

Owner authorized fixing Multiple after the E7 stall in the 16:14 capture. Prior exact-onset checks rejected a correct previous-chord tone refreshed in its protected strum tail. Multiple also required all already-collected tones to originate in the latest short gesture, defeating Wait Collect correction across several attempts.

Wait now records separate heldRefresh evidence for an unambiguous correct pitched-tail attack or a replay of an already-collected correct tone, only with Multiple enabled. Original credited hitAt and score credit are unchanged. Shared eligibility uses that real attack's channel/time for Multiple; still-held identity must match exactly. Multiple requires at least one fresh required tone in the bounded gesture, without requiring every previously collected tone to be freshly recollected in that same gesture. One/Off retain their former rules. Expired Together attempts and new credited attacks clear stale refresh evidence. Same-chord signatures, release/replacement checks, Hex channel/string safeguards, wrong-note blocking and X/single exclusions remain. No UI/default/preference, MIDI normalization, native rendering, X-tail or X-completion changes.

Validation: 404 Node tests pass, including Poly/Hex tail-refresh support in both Wait chord modes, released-note rejection, corrective gestures and no extra score credit. Read-only replay of the supplied GP5/capture through sequence 4183 allows the stalled second E7 to settle at 19.120 seconds (one real fresh tone plus three still-held pitches), using the E4 tail refresh at 18.903 seconds. The following all-X target still has no credit. This isolated replay does not establish how the owner would play after earlier advancement; no new overall accuracy claim. Existing Realtime/mode/filter/X regressions pass. Changed module syntax and whitespace checks pass. Fresh normal Live Server/Fishman/MIDI Guitar acceptance remains pending. No personal capture files added, commits, pushes, version or tag changes.


## Lightweight MIDI recording readout — 2026-10-21

Owner reports progressively slow Settings opening, delayed cursor jumps and difficulty retrieving captures. Prior start/stop clearing restored responsiveness. Fix diagnostics before further held-note/X acceptance: the report textarea now contains only a bounded preview (last 12 messages and three snapshot labels). Complete evidence remains in memory; full cached text serialization happens only on explicit Copy/Save, never Stop or the 10,000-message limit. Clipboard failure temporarily exposes selectable full text and restores the preview on blur. Clear recording discards capture rows, snapshots, held-message links, metadata and cached text without touching practice/MIDI/session state. Start retains its existing replace behavior. UI help explains preview versus export and unsaved clearing.

Bootstrap no longer performs a full trainer/score paint on every bend/controller message without a grading outcome; raw capture and synchronous routing/grading stay intact. Note-on/off events, grading outcomes and Wait controller publications retain existing rendering. This reduces unnecessary feedback projection/cloning under dense traffic without changing tolerance or X semantics. The live Chrome tab is not accessible through this chat; no attempt was made to reload it or claim its unsaved capture was recovered.

Validation: 400 Node tests pass. New 10,000-message UI test verifies zero full JSON serializations through auto-stop, a preview below 4 KB, all 10,000 raw messages retained, full Copy contents, and Clear cleanup. Tests also verify temporary manual-copy fallback returns to preview and fresh recordings discard stale held links. Separate Live Server browser confirms Settings/diagnostics startup and Start/Stop preview behavior; actual long Fishman/MIDI Guitar sessions and loaded-score responsiveness remain pending. Physical claims about Multiple eligibility and apparent X skips remain unconfirmed without a fresh responsive capture. No version/native renderer/vendor changes, commits or pushes.


## MIDI tolerance across practice modes — 2026-10-21

Owner authorized a shared Allow held notes in repeated chords control: Off / One note (default) / Multiple notes. It applies to Poly/Hex, Realtime and both Wait chord choices. Only consecutive identical pitched chords qualify; all required pitches must be supplied by fresh attacks or still-held evidence, and at least one required attack must be fresh. One does not chain inferred tones; Multiple can carry original held attacks through successive identical chords. Released/replaced notes, wrong-note gestures, first/new chords, X targets and singles cannot earn held credit. Hex retains distinct-channel and six-string mapping checks; Poly compares pitch slots without inventing strings. Diagnostics preserve held-credit provenance and freshAttack:false.

wait-chord-gesture owns shared eligibility. Wait settles after its bounded late-note check; Together uses its configured window, settling before expiry. Realtime settles inside its existing timing window after its real-time chord grouping interval. Fresh attacks retain immediate credit. Pause clears held evidence; Wait/Realtime active clocks exclude paused time for duration checks. Seek, loop/session reset and new attempts clear tolerance evidence.

RealtimeSession extends the pure WaitSession evaluator to reuse range, confirmed Hex spike/retrigger, brief-error and onset-bend processing while overriding timed target selection, grading, completion and stats. No native API/UI calls are added. Original-target errors, raw-release identity and bounded corrections remain traceable. Realtime pending brief errors are excluded until their minimum duration; releases can reconcile a prior decision on its original target. Finish holds the final result briefly for outstanding decisions, with a bounded engine timer cancelled on session replacement. Realtime capture returns actual grading outcomes.

All existing MIDI input tolerance controls now apply in Realtime and both Wait chord modes. Input-specific eligibility remains: string-based tolerance and confirmed tracking spikes require Hex; written-range and brief-error filters support Poly/Hex. Existing saved choices/defaults remain; heldNoteTolerance validates off/one/multiple and defaults to one. Brief settings remain per input. Control changes pause and clear results in both sessions; UI no longer labels these filters Wait-only. Written-X semantics remain unchanged.

Validation: all 398 Node tests pass, including late-window onset correction after miss finalization. All changed application modules pass node --check; git diff --check passes. Automated scenarios cover all six practice/input combinations, Off/One/Multiple, continued provenance, no attack/no credit, releases, wrong pitches, changed chords, X/single exclusions, non-unit speed, pause clocks, range/brief coexistence, original-target reconciliation, confirmed spikes, onset bends and preference migration. Isolated Live Server browser confirmed menu startup, Realtime availability, choice changes and persistence across reload. WebMIDI permission was unavailable in that browser; actual Fishman/browser acceptance remains pending. No native renderer/vendor/transport changes, version bump, commits or pushes.


## Continued active TriplePlay disconnect freeze — 2026-10-20

Started with clean Git status. docs/README.md is absent; root README and current guidance apply. Owner reports complete Chrome freeze after removing active TriplePlay despite October 16 guards. Earlier fake-port tests proved bounded application work, not native USB stability. The router still explicitly closed the disconnected port; catching a promise cannot prevent native hangs.

The router now skips close for disconnected inputs in selection and initialization cleanup. Connected switching/None still releases the former input once with no waits/retries. Listener epochs invalidate before detachment. Saved settings, reconnect policy, held-note clearing and capture/grading remain unchanged. This supersedes earlier close-on-disconnect wording. Native alphaTab rendering, transport, version and Live Server are untouched.

366 Node tests pass on Node 24.14.0, plus syntax and whitespace checks. Four added tests cover dead-port close avoidance including initialization before notification, callbacks during detach, inactive removal and connected close exceptions/rejections/unresolved promises. Existing storm/cycle tests now require zero closes on disconnected ports. This does not simulate a native deadlock or establish physical acceptance. Installed Chrome executable reports 155.0.8059.85; no running Chrome session was closed or changed. See MIDI-DISCONNECT.md for sources and pending hardware checks. No commits/pushes.

## Correct paired-source ties/visibility and ask on every open — 2026-10-20

Owner found hidden upper chords in measures 39–40 and could not reconsider an earlier merge. The previous approach incorrectly treated tab visibility/ties as authoritative: this XML hides tab continuations and omits their ties while notation explicitly carries them. Earlier 447/447 synthetic replay was self-consistent with the faulty imported targets, not evidence of source fidelity. It is superseded by this audit. Earlier notes describing saved choices and tab-authoritative rhythms are historical.

Owner approved asking on every qualifying XML open and reconciling original notation structure with tab fingering. The host now ignores old merge keys; the picker clears its value so opening the same File again triggers change. DOM-only musicxml-repair.js rebuilds selected tab parts from original notation, preserving voices/rhythms/visible notes/chord symbols/ties, taking fingering from matching tab onsets/pitches and preserving chain-origin fingering on ties. Explicit tied-number identifiers avoid native MusicXML lookup comparing transposed prior notes to untransposed incoming notes. Pitched instrument references are omitted only in rebuilt parts to avoid native percussion-articulation interpretation; guitar part headers remain. Invalid/ambiguous reconciliation falls back to original separate parts with an explanation. Native ScoreLoader reparses the rebuilt in-memory XML; original library/file bytes remain unchanged. MIDI/session rules and opaque-black voice colors are unchanged.

Automated evidence: 362 Node tests and changed-module syntax pass. Isolated headless Edge with Live Server checked original-source parity for all 447 note entries, including 30 tie destinations; 417 fresh note slots in 223 targets match GPX pitch/onsets within 3-tick triplet rounding. Measures 39–44 have visible tied upper chords, with only the fresh bass attack at measure starts. Native SVG rendering succeeds at 900/1800px. Correct fresh-only input gives 100%, zero wrong/missed notes in all six Poly/Hex × Wait Collect/Together/Realtime configurations. Actual app tests seed the legacy saved merge key, open the identical XML three times, choose Combine/Keep separate/Combine, confirm prompts and native player readiness each time, and verify 417 fresh notes plus visible/tied measure-39 upper notes. These browser/model tests do not establish audible or physical Fishman acceptance. Original-source inputs are passed externally to the tracked harness rather than copied into the repository.

## Opaque black musical voices — 2026-10-20

After reviewing native voice differentiation, owner explicitly approved rendering all musical voices black. alphatab-host.js now initializes native display.resources.mainGlyphColor and secondaryGlyphColor to #000000 for every score, including all-track view. This supersedes the earlier gray-voice audit's decision to retain the default gray appearance. Separate voices, native rhythms/sustain, practice targets, MIDI and green/red feedback overlays are unchanged. Native settings deserialization and the existing regression suite verify compatibility; normal Live Server visual/physical MIDI acceptance remains pending.

## Paired import secondary-voice and grading audit — 2026-10-20

Owner reports the combine import appears to work, then supplied a screenshot with black upper chords and gray moving bass notes around measures 37–44. Inspection confirms native alphaTab renders voice index 0 with mainGlyphColor (black) and later voices with secondaryGlyphColor (black at alpha 100/255, about 39%). This is musical voice differentiation, not percussion, inactive targets or grading state. The retained tab notes in these voices are pitched (isPercussion=false, isDead=false). Native colors remain unchanged.

Read-only replay of the owner's exact repaired XML through native MIDI generation and buildPlaybackTimeline/getPracticeEvents produced 225 attack groups and 447 required note slots, with zero percussive groups. Correct synthetic input earned 447 correct, zero wrong/missed and 100% in all six configurations: Poly/Hex × Wait Collect, Wait Together and Realtime. Wait feedback projections published 447 correct source-note marks in each configuration, including the secondary voice. This is normalized MIDI/session evidence, not raw USB/Fishman or browser overlay acceptance. Native notation and tab share the retained notes; they are not separately graded copies. A synthetic two-voice regression now checks both voice inclusion, pitched interpretation, all six grading combinations and feedback projection without depending on the owner's Downloads file. No application behavior changes were required.

## Paired MusicXML import choice — 2026-10-20

Owner approved automatic detection on opening MusicXML with an explicit combine choice, retaining one practice track. The supplied Sibelius XML actually has two grouped Guitar parts, each with 447 notes/52 measures. Its notation notes have incorrect native percussion-articulation interpretations; comparison therefore reads their written octave/tone, not native realValue. The tab imports usable sounding pitches. Native group-merge settings did not combine this file. Soundslice's GPX has one track; no missing pitches relative to the XML tab, but changed fingering, sustain, triplet rounding and a moved measure-24 C7 symbol mean it is not an exact reference conversion.

The host checks explicit partwise groups in .xml/.musicxml; compressed .mxl and other formats retain their existing path. The pure musicxml-pairing module requires exactly two grouped, same-name, single-staff non-drum parts, one notation-only and one six-string tab-only, matching note counts and aligned note onsets (3-tick tolerance), with at least 99% pitch agreement. It rejects unavailable/conflicting chord destinations and larger ensembles. It reports pitch, tie and material duration discrepancy measures. In Four on six these are 38 and 45. Combining deliberately chooses tab notes/ties/durations, including its disputed measure-38 pitch and measure-45 shorter sustain; it does not infer a musical correction. Chord symbols come from the notation part at their original beat positions. Other source-only annotations are not merged.

musicxml-pairing-controls presents an explicit modal with Keep separate initially focused; Escape also keeps separate. No candidate means no prompt. Both decisions persist in localStorage under gts.musicxmlPair.v1 plus original-byte SHA-256 and original pair indices. Reopening unchanged bytes in the same browser/address repeats the choice, including library reopening. These decisions are browser preferences, not library backup metadata; there is no manual pairing/review UI in this increment. Clearing the corresponding preference key resets a decision. Original bytes are always retained for library storage and fingerprints. Bulk imports remain storage-only. The host uses native ScoreLoader then passes the repaired native Score to the ordinary API load path, before rendering/MIDI generation. Grading/session/MIDI modules are untouched.

Validation: 361 Node tests pass, including repair preservation, negative matching cases, disclosed duration differences, native SVG rendering and MIDI generation. The supplied XML was also read-only tested directly: one repaired track, 67 chord transfers, native SVG at 900/1800px and MIDI generation without errors. One local Node measurement was ~53 ms native parsing and ~1.5 ms comparison; DOM parsing, digest and interactive browser time were not measured. Live Server modal/persistence/listening and physical Fishman acceptance remain pending. No version/Git publishing changes.

## Optional brief off-target duration tolerance — 2026-10-20

Owner approved a forgiving Wait-only filter after reviewing MG3 capture counts, then refined it to exempt correct notes from duration rejection. Practice → MIDI input tolerance now includes Ignore brief off-target notes, default off. When enabled, Minimum error duration appears with typed integer entry 5–100 ms and 5 ms arrow steps. Initial duration 30 ms. brief-error-controls.js owns UI validation/sync, captures the clicked value before synchronous stop repaint, and calls bootstrap to stop/reset Wait, save active-device settings and reconfigure. No selected input disables the control with explanatory text. Both settings live in validated gts.midiDevices profiles, independent of global practice settings. Switching/reconnecting/reloading devices restores each profile; turning off retains duration. Old profiles default off/30 without a storage-version bump.

WaitSession still grades correct pitches and percussive targets immediately. Off-target attacks enter pending state with their original record, inferred display metadata, raw channel/pitch and timestamp; they add no score penalty or red feedback until active duration reaches the threshold. Matching releases strictly before the threshold remove them and record ignored-brief-off-target. Sustained/unknown-release attacks count once at or after threshold via the existing controller clock or next MIDI message. Pending note-off matching uses raw channel/pitch (also in Poly), so rotating MPE channels are not treated as physical strings. Histories suppress pending entries from wrong-note projection; noteStatesFromRecords likewise excludes pending errors. Hex bend/spike reconciliation shares removeWrong so counted/pending penalties cannot double-decrement.

Errors remain on their original target even after correct-note advancement or Together retry. Pause freezes active duration; releases while paused use the frozen time. A pending error at the final gate temporarily enters settling until its release or threshold resolves, then finalizes/archives the pass, avoiding dropped loop errors. Correct-note credit is immediate; only final completion/loop handoff may wait for the remaining short window and clock service. Resets/seeks/device changes create new sessions and discard prior pending results consistently with existing reset behavior. Delayed release processing can reconcile a prematurely clock-counted short onset within the current session using the original event timestamp. Native alphaTab transport/layout and Realtime grading are unchanged.

This is explicit tolerance, not reliable ghost-note detection: genuine brief wrong notes are forgiven; ghost notes at the required pitch still earn credit. Raw MIDI capture remains unchanged and now includes ignoreBriefErrors/minErrorMs, initial pending-off-target outcomes and separately recorded briefErrorDecisions in snapshots/history. Missing releases do not imply a short note. Other filters keep their own meanings and saved behavior.

Validation: 358 Node tests pass. New coverage includes Poly/Hex boundaries, immediate short correct notes, sustained/unknown-release handling, channel identity, original-target attribution, Together retry, final/loop settling, pause/release clocks, delayed timestamped releases, reset isolation, Hex bend/spike coexistence, raw evidence, per-device persistence/migration defaults, UI repaint safety, arrow bounds and invalid typing. The supplied 8,495-message MG3 recording was replayed through the actual MIDI router and WaitController, with clock service: all 8,495 messages delivered, every recorded target identity matched, 84 correct attacks preserved, wrong penalties 32→14 and captured-segment accuracy 72→86%. 18 ignored decisions match retrospective counts. No personal capture is committed. Synthetic browser fixture tests actual controls and menu markup without changing saved input settings; numeric typing and arrows verified visually. Normal browser/provider hardware acceptance remains pending. No commits, version bump or deployment.


## Measure-1 C3 precursor/retrigger attributed to measure 2 — 2026-10-19

The 48-message capture reports both tolerance settings true. #13 at 8477.7 ms is channel-6 MIDI 48/C3 (fret 8), velocity 10, accepted as the final single note of measure 1. #15 releases it at 8512.7 ms (35 ms duration). #17 retriggers MIDI 48 at 8519.7 ms, velocity 119, 42 ms after onset / 7 ms after release, and is graded against measure 2's C#3/fret 9 chord. It lasts 454 ms; correct C#3 arrives at 10030.7 ms, before the remaining chord notes. No measure-2 notes preceded #17. This is not an unchanged held note or stale Note-Off generating a grade: it is a separate raw Note-On after a release. The previous strum-tail rule protects multi-note/X gesture tails; this previous target is a single. Neither the existing within-target wrong-onset rule nor the ±5 range rule covers this adjacent target-boundary case.

Added acceptedSinglePrecursor/confirmedPreviousOnset pure policy to hex-tracking-spikes.js. A correctly completed unique written single on its mapped string at velocity ≤20 may anchor one same-channel/string/raw/interpreted-pitch retrigger at ≥2× velocity, after a captured release ≤70 ms, ≤60 ms from onset and ≤20 ms from release. Only the immediately following target can use it, and any pitch required there remains a normal attack. Same-channel intervening attacks consume the anchor; noncentral bends, pause/inactive attacks and session replacement invalidate it. No generated credit, ignored held-note requirement or general previous-pitch grace period is introduced. Other string attacks need not invalidate the narrow matched identity. The heuristic is part of the existing optional Wait Hex confirmed-spike filter; Poly and Realtime remain unchanged.

WaitSession records ignored-previous-onset plus a trackingSpikes reason and previousEventId; raw messages remain intact. The strong retrigger never becomes held support or a pending bend-correction attack. Existing accepted target timing stays immediate. UI summary/help now mentions stronger retriggers.

342 tests pass, including exact 35/42/7 ms pattern, negative timing/velocity/string/pitch/filter/Poly cases, required repeated notes, intervening attacks/bends, target boundaries and pause. Actual router/controller replay delivers all 24 configured-channel messages from 48 raw rows, matches every recorded target identity, retains 9 accepted notes and ends at attack:5760; filter off gives one wrong/90%, on gives zero wrong/100% for this short captured segment only. Native hardware timing/playing intent is not established by replay. Syntax/whitespace checks pass; owner Live Server/Fishman check remains pending. No personal capture committed or native alphaTab/transport/version changes.


## Practice filter checkbox repaint fix — 2026-10-19

Owner could not change either newly added filter and reported the menu layout as unusable. Both change handlers read input.checked after waitController.stop(), whose publish() synchronously invokes renderTrainerUi() and resets the element from the old AppState value. Capture enabled before any transport/state publishing, as the existing muted-string handler already did. Both true→false and false→true now survive stop/pause/configure/render. No filtering or grading rules changed.

practice-input-filters spans the setup grid; each checkbox and aria-describedby explanation is grouped in one row with mode labels. Technical thresholds move into How these filters differ. This fixes the label/help interleaving in the two-column parent. Disabled options are visibly dimmed; existing Wait/Hex/media availability rules remain.

328 tests pass. New tests execute the actual handler bodies with stop/pause/configure callbacks that repaint checked from state. Syntax/whitespace checks pass. In a separate in-app browser at existing Live Server, range was checked and unchecked successfully and the grouped menu was visually inspected. No WebMIDI in that test browser, so live Hex interaction is not claimed. Owner's normal browser and Fishman session were not operated. Suggested commit: Fix Practice filter toggles and group tolerance settings.


## Christmas MIDI artifact audit and score-range tolerance — 2026-10-19

The owner disputes measure-5 A-string fret 12, measure-10 B-string fret 3 and repeated-measure-5 G-string fret 23. Raw capture rows #119/#313/#433 contain those MIDI pitches, respectively 57/62/78; the app did not infer the raw pitch. Physical fingering is not established by MIDI. #119 has velocity 10 and lasts 1125.1 ms on string 5 while the target is string 1/fret 5. The previous filter requires a unique written pitch on the reported string and a release ≤70 ms, so it cannot remove this event. #313 lasts 2 ms at velocity 114, followed by required MIDI 63 at velocity 116 after 6 ms; it fails the earlier softness/distance bounds. #433 lasts 4 ms at velocity 40, followed by required MIDI 65 at velocity 83 after 13 ms; it fails the earlier velocity cap. No broad hand-position safeguard existed. Earlier blanket claims were inaccurate; narrow historical entries below are superseded only by the explicitly described extensions here.

hex-tracking-spikes.js retains the original ≤20 velocity/≤70 ms/≥9 semitone/≤200 ms/2× velocity rule and adds a separate released-onset rule: duration ≤5 ms, next correct same-channel written tone ≤20 ms after onset, equal or stronger velocity, same target and retry. This is heuristic reconciliation with explicit reason metadata; no unconditional short-note rejection, octave folding or generated attack. Genuine shorter correct notes still count immediately. Provisional wrong marks can appear before confirmation. Strict projection tests disable tolerance explicitly.

Owner approved a separate score-range option, default off, for Wait Hex and Poly. score-range-filter.js validates tuning/capo/transposition against every target's string/fret/pitch, excludes written open strings from the fretted-shape bounds, expands the shape by five frets in each direction and permits open-string pitches. Hex checks only the configured reported string; Poly ignores only if every possible string lies outside. Written target pitches always pass. Percussive targets, absent/invalid fingering, unsupported tuning metadata and unknown Hex string mapping fail open. Input outside this optional range gets ignored-score-range, no credit/penalty, with an explicit written-score basis and tested positions. This does not read TriplePlay software hand-position information or make Poly position detection claims. It can hide genuine distant mistakes. Preference changes stop/reconfigure Wait and clear results; Realtime is unchanged.

Verification: 326 tests, changed-module syntax and whitespace checks pass. Full supplied GPX timeline + actual MIDI router/WaitController replay preserves 452 source messages, delivers all 226 configured-channel messages and reaches attack:35040 with 88 accepted notes. Confirmed-artifact filter on/range off yields 8 wrong; the original capture had 10 after its existing first-note correction. Range-enabled replay of every captured target identity yields 7 wrong, with zero target mismatches: it ignores rows #1/#119/#433 on range grounds; #313 is reconciled as the short transient. Other nearby/longer errors stay counted. Raw bytes and original outcomes remain evidence; diagnostics now include both filter settings and range reason. No personal capture/score is added to Git. Normal browser/Fishman acceptance remains pending; Live Server, native alphaTab, version and Git publishing are unchanged.


## GPX blank-system rendering fix — 2026-10-19

The supplied Christmas Time Is Here GPX reproduced a native 1.8.4 TabBarRenderer.collectSpaces exception: pitched notes with string=-1/fret=-1 index outside the tab staff-line spaces array. The exception aborts painting a whole system while playback/feedback can continue. A one-line vendor guard skips only nonexistent line-gap entries; it does not invent fingering or edit score/playback/grading data. Initial lazy-loading suspicion was disproven by direct native rendering; lazy loading remains unchanged. The same alphaTab.js is loaded by the browser and renderer worker, so a main-thread-only compatibility patch would not cover the worker.

309 Node tests pass, including a synthetic 32-bar native SVG regression at 900/1800px with an unassigned-string pitched note in bar 18 and final-system coverage. The supplied GPX renders all 32 bars (11/7 chunks respectively); no personal score was added to the repository. Vendor syntax and whitespace checks pass. Browser/Fishman visual acceptance remains pending. Preserve this narrow patch when updating vendor assets until upstream handles the case; the regression should catch replacement by an affected bundle.


## Confirmed Wait Hex tracking spikes — 2026-10-16

Owner authorized the previously discussed narrow spike rule. Latest capture isolated measure-2 channel-4 MIDI 65 velocity 10, released after 45.1 ms then expected 56 after 192.1 ms; measure-7 channel-4 MIDI 76 velocity 10, released after 58.9 ms then expected 55 after 62.9 ms. The latter also receives an onset bend that updates the wrong sounding pitch to 75; its raw release remains 76. Measure-6 adjacent errors are velocity 127 and about 450 ms; they remain mistakes. Measure-5 velocity-77 / four-semitone error and measure-8 adjacent errors also fail this rule.

hex-tracking-spikes.js defines conservative evidence bounds: wrong onset velocity 1–20, distance at least nine semitones from the unique written tone on that mapped string, captured matching raw Note-Off within 70 ms, next same-channel attack within 200 ms on the same target and Together retry, correct pitch and at least twice the velocity. No release, missing mapping/velocity/time, intervening same-channel attack, changed target/retry, sustained/loud/adjacent error or soft follow-up cannot qualify. WaitSession grades immediately, then reconciles only that retained wrong entry after confirming the whole pattern. It never alters a raw message, synthesizes a correct note, changes a target, adds a fret cap or rejects short correct notes. A provisional red mark can appear until correction. Existing bend correction can update the candidate's wrong entry; a bend-corrected entry cannot be removed twice.

Practice has an independent saved Filter confirmed tracking spikes (Wait Hex) checkbox, default on, disabled outside Wait Hex. Changing it stops Wait and clears its results. This is optional tolerance using configured Hex string identity; Poly including ordinary MIDI Guitar 3 input and Realtime remain unchanged. Pause clears candidates; new attempts/seeks/loops/reconfiguration get fresh sessions. Controller release timestamps now use the same pause-adjusted clock as attacks. Diagnostics retain original wrong rows and raw bytes, add trackingSpike to the confirming outcome and trackingSpikes to retained history/snapshots. No physical fret claim is made.

Validation: 308 Node tests pass, including 23 new spike/preference cases for captured patterns, negative guards, bends, target/retry boundaries, pause/clock reset, raw evidence, and short/high written notes. Existing diagnostic short-error test explicitly disables tolerance to retain its strict capture/control comparison. Changed application modules pass syntax and whitespace checks. Physical Live Server/Chrome/Fishman acceptance is pending: hard-refresh, retry the passage with the checkbox on, compare off if needed, and deliberately play a neighboring wrong fret. Existing uncommitted MIDI-device preference changes are preserved. No alphaTab/native transport, version, Piano Trainer or Git publishing changes.


## Per-device MIDI setup and late USB selection — 2026-10-16

Owner requested saved TriplePlay Poly/Hex/channel/reverse setup and automatic selection when connected after startup. New validated browser profiles save input mode, channel, Hex base/reverse, bend range and latency. First use defaults to None. A remembered input is awaited rather than substituting loopback; explicit None cancels waiting and retains profiles. Selecting another input makes it preferred. Restoring a profile precedes listener attachment and normal session reset. The device ID is primary; a unique name/manufacturer match can migrate the last-used profile if the browser changes its ID. Ambiguous matches require manual selection. Blocked/malformed storage does not prevent MIDI use, but cannot guarantee persistence across reloads. Global Practice preferences stay independent.

Validation: 285 Node tests pass, with six new tests covering persistence/validation, identity fallback, multiple devices, late plug, reload, reconnect, explicit None and restored routing on the first message. Existing 10,000-notification storms and 100 reconnect cycles still pass. Changed application modules pass syntax checks and Git whitespace checks. Normal Chrome/Fishman hardware acceptance is pending; no browser restart, Live Server change, grading rule change, Piano Trainer edit, version bump or Git publishing. Suggested local check: configure TriplePlay once, reload connected, then reload unplugged and connect later; verify settings, None cancellation and paused unplug/replug responsiveness.


## USB hotplug and duplicate UI work — 2026-10-16

Owner reports full Chrome hangs around updates, then identifies unplugging TriplePlay USB as a possible shared trigger. Investigation found app-side hotplug weaknesses and redundant UI work, not a reproduced full-browser crash. midi-router previously rebuilt UI for every MIDI state notification, notified during partial listener switching, did not explicitly close its old implicitly opened port, and could refresh repeatedly for unchanged/output connection events. Browser/driver fault attribution remains unconfirmed. W3C documents implicit opening when attaching a MIDIMessageEvent listener and connection-state notifications: https://www.w3.org/TR/webmidi/ .

The router now filters disconnected ports, compares input inventory/selected-object identity, ignores output-only and unchanged notifications, and performs one completed device transition. A listener epoch/source guard ignores stale queued messages after detach. Selected input identity remains preferred across disconnect; it is rebound once on return, without automatically selecting another available input. Unknown replacement IDs can be chosen in the existing input selector. Old owned ports close once without waiting/retry; rejected closes are contained. Initialization detaches old callbacks and epochs prevent older permission completions from replacing newer sessions. An existing port selected again during reinitialization is not closed after reopening. Unsupported/failed requests clear stale input UI state.

onStateChange now supplies a reason. Message activity no longer triggers an extra trainer match refresh/full score redraw before its actual grading callback. frame-task.js coalesces only device/debug DOM work; input, capture and grading are synchronous. Bootstrap caches channel/device dropdown options and suppresses intermediate device-transition paints while still publishing state. WaitController publishes either the partial result or the next completed gate, rather than both; bootstrap avoids repainting that result a second time. Non-publishing bend/release paths still refresh trainer/fretboard feedback. Captures continue receiving synchronous score projections; no grading/timing inference was changed.

Report text is revision-cached after evidence changes, and JSON serialization reads the internal plain-data tree without first cloning the entire recording. Public midiCaptureReport objects retain copy isolation. Start/stop, new rows, releases, outcomes and snapshots invalidate correctly. At the capture limit, automatic text generation waits for the last row's outcome instead of serializing twice around that MIDI callback. This reduces avoidable allocation/large-text work; it does not establish that report generation caused the observed USB hang.

Validation: 279 Node tests pass. Fake Web MIDI ports reproduce implicit-open/close notifications, 10,000 repeated disconnect/unchanged/output events, 100 unplug/replug cycles, stale listeners, late access results and 5,000 immediate MIDI events with one queued UI frame. A solved Wait gate publishes once. Recording tests verify report caching, revision invalidation, copy isolation and no whole-tree clone during text generation. Changed modules pass syntax and whitespace checks. No physical USB disconnection or full Chrome crash was reproduced here, and no user browser/Live Server was closed or replaced. Owner should hard-refresh, test paused USB removal/reconnection first, then active Wait and recording if stable. If the full-browser freeze persists, the native Chrome/USB layer remains a possibility requiring separate evidence. Extreme tracking-spike rules remain pending; no grading/version/Piano/native-alphaTab changes or Git publishing.

## Fix stale bend offsets on the first Am7 — 2026-10-16

Owner cannot pass the first chord after pitch-bend changes. The 274-message capture shows three correct / 26 wrong, with raw G3 (55) interpreted as 62 from cached +4779 (+7 semitones), and raw E4 (64) interpreted as 54 from cached -6826 (-10 semitones). There are no channel-4/2 bend messages in this recording: those values predate the captured attempts. The agent's previous broad channel-state interpretation introduced this regression; this is not evidence the owner missed the chord. The first strum contains raw A2, C4, G3 and E4 within 58.1 ms, plus a separate brief raw F4 spike on channel 3.

midi-pitch.js now distinguishes cached channel bend diagnostics from applicable onset corrections. noteOn records an active raw base/time. Only a bend observed within 60 ms of that active onset anchors an applied correction. A repeated identical raw base can inherit that observed correction, preserving the prior C#4-plus-bend-to-D4 behavior. Changing raw base removes the anchor. Releases end active onset eligibility without by themselves discarding a valid exact-base repeat anchor. A late or unassociated bend revokes it. A new WaitSession resets pitch state, including new attempts, starts, loops and reconfiguration; pause clears it too. This supersedes the previous entry's cross-session/pause bend-state persistence. A bare cached bend never transposes a new onset. No score expectation is used to choose the offset.

This intentionally bounds pitch interpretation to observed attack corrections for the current Fishman workflow. It is not complete expressive MIDI bend support; articulation remains deferred. Pure interpreter output/capture pitch metadata distinguish applied bendValue from observed channelBendValue. Wait fretboard projection uses the same anchored interpreter. Saved ±12 range, raw router messages, native alphaTab behavior, short-note acceptance, genuine wrong-pitch grading, Poly and Realtime are unchanged. No extreme-fret filter was added.

Validation: 273 Node tests pass. New cases reproduce the captured first Am7, seed unrelated +7/-10 offsets, exercise changed-base isolation and late/unassociated updates, and verify resets preserve the chosen range. Existing same-timestamp/delayed E7 and Bm corrections, exact-base repeats and raw releases still pass. A read-only replay of the actual captured raw bytes through initMidiRouter and WaitController, seeded with the two stale bend messages before Play, advances on E at 3408.1 ms after A at 3350 ms: four correct and one separate raw F4 spike error. No whole-performance accuracy claim is made. Changed-module syntax and whitespace checks pass. Normal browser/Fishman acceptance still needs a fresh attempt after hard refresh. No personal capture added, version change or Git publishing.

## Wait Hex Note-On plus pitch-bend correction — 2026-10-16

The latest 2,684-message report reaches 97% with nine held-note supports. Owner disputes E7 red fret 8 and asks about measure-7 fret 26. Measure-2 E7 receives D#4 (63) plus -682 pitch bend at the same timestamp; with ±12 sensitivity this is approximately D4 (62), the required fret 7. Bm7b5 in measures 2/4 similarly receives C#4 (61) then +683 after 28/46 ms, producing D4. Measure-4 E7 receives D#4 with centered bend and no compensating update, so the capture does not establish a corrected D4 there. Measure-7 channel 4 E5 has velocity 10 / 55 ms and later G3, consistent with a tracking spike but not proof of a physical fret. No blanket extreme-fret filter exists. Dispatch delay median/95th/max was 4.5/13/27.4 ms, handler 95th/max 5.7/11.4 ms; these do not establish upstream message loss.

Owner confirms ±12 semitones, without a confirmed bend mode. Fishman's official Host guide documents matching pitch-bend ranges and ±12 presets: https://www.fishman.com/wp-content/uploads/2025/07/TriplePlay-Host-User-Guide.pdf (pitch range pp. 35–36 and hardware presets p. 55). The app previously graded only the raw Note-On pitch. New midi-pitch.js separately owns per-channel bend interpretation: raw MIDI + signed bend * range / 8192, rounded to a semitone for existing pitch grading. WaitSession consumes it; raw router normalization/capture remains unchanged. This is scoped to Wait Hex, not broader articulation grading or Poly/Realtime.

Wait initially grades immediately. If a bend arrives within 60 ms of an initially wrong, still-held onset, its interpretation may be reconciled on the original target. A corrected required pitch removes that onset's wrong count, live error and retained wrong-pitch entry, then credits only an unfilled required slot. Other corrected pitches retain one penalty and update their pitch detail. Repeated updates do not add attacks. A historically completed target can be cleaned up without advancing the current target. Released attacks, paused eligibility and updates beyond 60 ms cannot be reused. Already-accepted attacks are not regraded as later expressive bends; bends create no new attacks. This narrow initial stabilization is not a generic short-note rejection or guessed string/fret correction.

The controller shares pitch state across normal session restarts/loops and pauses; reconfiguration recreates it. Raw Note-Off identities release their interpreted held/live-error keys. MIDI settings expose saved Wait pitch-bend range: ±12 on first use per owner confirmation, ±2, ±24 or Ignore bends. Setting changes clear Wait results. The fretboard's Wait Hex held-note projection uses the same pure pitch interpreter; notation/tab continue consuming session results. Capture keeps original raw bytes and initial decisions, adds per-onset pitch metadata and pitch-corrected/pitch-updated outcomes, and snapshots retain correction histories. It never rewrites the recorded input or pretends a new physical attack occurred.

Validation: 269 Node tests pass. Cases cover both observed correction signs, independent channels/ranges, same-timestamp and delayed reconciliation, persistent bends, raw releases, no double advancement, completed-history correction, pause/resume, late/unbent/released/disabled-range errors, still-wrong pitch updates, short notes, saved-range validation and preserved capture evidence. Isolated replays of the supplied measure-2 E7 and measure-2/4 Bm7b5 sequences finish cleanly; uncorrected measure-4 E7 retains two received wrong pitches. No whole-performance accuracy claim from replaying input against altered target advancement. Syntax/whitespace checks pass; actual browser/Fishman acceptance remains pending. No native alphaTab/Live Server/transport, extreme-spike filtering, Piano, version or Git publishing changes.

## Raw-input audit and conservative repeated Hex chords — 2026-10-16

Owner reports striking every chord string despite repeated stalls. Latest 486-message report exactly reproduces 72 correct, five wrong, 94%. The raw capture contains no fresh E4 on several second strums; earlier E4 remains reported held across them. The final C4 was released and followed only by pitch bend, not a fresh C4 attack. This is evidence at the browser listener capture boundary, not proof of a skipped physical string or a fault in the Fishman device. Replaying all recorded raw bytes through the actual router preserves 486/486 messages, with 243 selected-channel deliveries and zero ignored-held-duplicate decisions. No reproducible app-side loss was found; live upstream delivery cannot be established from this replay.

Owner authorized revising chord recognition. New wait-chord-gesture.js is a pure eligibility rule for Wait Collect / One at a time only. On a consecutive identical six-string Hex chord of at least three distinct slots, all but one tone must have fresh accepted attacks on distinct channels in the current bounded gesture. The final tone can be supported by its still-held, actually attacked slot from the previous completed chord, on a different channel. Its original onset must still be current. No support from an inferred prior tone, released/replaced/bent pitch, new chord, X target, Poly, Together, skipped target, multi-missing chord or already-completed target. This remains pitch grading; it adds no exact-position requirement.

Settlement waits min(200 ms, chord window) from gesture start and 60 ms quiet after the last considered note. Existing 50 ms Wait updates settle it within 60 ms of that boundary; old gestures cannot settle after a delayed timer. A genuine wrong note blocks support for that gesture, and a real fourth tone still completes immediately. Session held evidence clears on pause/restart/new attempt and changes with release or noncentral bend. Completed supported notes add chord credit but no invented MIDI message: lastFeedback uses supported-held-tone, history carries freshAttack:false and supportedHeldNotes, results count supportedHeld, diagnostics say reattack unverified, and capture snapshots retain the support list. Help discloses the rule. It does not verify a physical reattack and cannot solve a released note with no fresh pitch evidence.

Capture additionally records receivedTimeMs, dispatchDelayMs (listener-entry time versus MIDI timestamp) and handlerDurationMs (through grading/feedback capture entry). These can expose browser/app backlog in a fresh report; they do not measure pickup latency or prove message loss. Raw routing, normalization and held-duplicate suppression are unchanged.

Validation: 255 Node tests pass, with recording-on/off raw routing, release/velocity-zero/filter/duplicate/bend preservation, delayed controller progression, independent evidence labels, non-chaining, late wrong fret, unchanged full-chord immediacy and mode/layout guards. Changed application modules pass syntax checks and whitespace checks. Isolated target-pair replays resolve all three held-E stalls; the final released-C stall remains pending as intended. No new overall percentage is inferred from replaying the old performance against altered advancement. Actual Live Server/Fishman acceptance remains pending; owner should repeat normal strums, record diagnostics and check a deliberate upper-string error. If the released-C case persists, a separate Fishman-side monitor comparison is needed to locate the missing fresh input. No native alphaTab/Realtime/deferred-feature/Piano changes, version bump or publishing.

## Wait correction penalties and changing-pitch X tails — 2026-10-16

Owner authorized this grading correction after a read-only diagnosis. The latest 1,636-message capture exactly reproduced 260 correct / 58 wrong (82%) through the prior engine. Its mutually exclusive penalty groups were 32 omitted-string inputs, 19 repeats on required strings and seven other wrong-pitch inputs on required strings. Hex noise tolerance was off; enabling it in the prior-engine replay gave 91%. The owner's measure-4 error was received F#4 on string 2 (fret 7 versus expected F4/fret 6). Correct B/A/D reattacks during correction also incurred penalties.

Wait now returns ignored-collected-tone without adding credit, wrong count or wrong-pitch history when a required pitch is already collected. Same-channel Hex repeats cannot fill another unison slot; a distinct channel remains necessary. Together expiry runs first, so a fresh attempt still requires the full chord within its window. Genuine wrong pitches and their retained feedback remain intact; Realtime is unchanged.

The previous X tail guard ended when any seen channel/pitch repeated, allowing a brief changing estimate on string 3 to seed the following pitched target. Percussive tails now ignore the whole burst, including repeated/changing identities. A 60 ms quiet gap (shared chordGroupingMs), or reattack of the starting channel in Hex / starting pitch in Poly at least 60 ms after gesture start, ends the guard. Its existing maximum 200 ms / shorter configured window still bounds it. Pitched-tail rules and ordinary single-note targets are unchanged. This is a bounded gesture heuristic, not a duration filter or reliable physical-strum detector.

Validation: 243 Node tests pass, including synthetic versions of the supplied sequences, multiple X targets, reversed strums, fast singles, unisons, Together expiry and retention of the genuine fret-7 error after replayed correct tones. Application syntax and whitespace checks pass. Existing tests that expected duplicate penalties were updated to the authorized behavior. Replaying the old full capture after changing target advancement diverges: the owner played against the old cursor, and some strums lack required MIDI tones. It cannot establish a new overall percentage. Fresh Fishman/browser acceptance remains pending. No personal capture/score files were added; no native alphaTab, MIDI normalization, UI, preference default, version, Git publishing or deferred-feature changes.

## Muted attacks and chord handoff — 2026-10-16

Owner supplied fvjgfr-002.gp5 and a 628-message TriplePlay capture. Read-only replay reproduced all 149 graded attacks and 43 wrong attacks. Eight of the first 32 targets were all-X beats incorrectly requiring four pitches. Measure-3/4 wrong upper notes followed advancement partway through the preceding strum (35 ms and 28–53 ms). Fret 26 was derived from received F#4 on channel/string 6 (velocity 10, 66 ms), not proof of that physical fret.

score-playback retains isDead/stringCount. Mixed targets require only pitched notes; an all-X target retains its written identities but shares one unpitched attack slot. Any fresh accepted Note-On satisfies it in Hex/Poly, Wait/Realtime. Muted strums producing no MIDI still cannot advance Wait. No duration/velocity cutoff or hand-reach inference is introduced. The fretboard does not prescribe an X note's stored fret. Diagnostics label muted targets; Hex fret captions describe a MIDI interpretation.

Wait groups the final gesture of a completed chord and ignores its not-yet-seen previous chord tones at the following gate, within at most 200 ms from gesture start (or the shorter configured chord window). Repeated channel identity in Hex / pitch identity in Poly starts a new gesture; singles have no guard. All-X tails use the same guard. This bounded heuristic needs hardware acceptance, especially fast arpeggios and reversed strums. Realtime keeps compensated playback windows and favors remaining tones of a started chord within its existing 60 ms grouping tolerance over a nearby occurrence. Ordinary repeated-note matching remains intact.

Practice exposes saved Allow muted-string noise (Hex), off = Strict. Enabled six-string chord targets ignore omitted-string input without crediting required tones from that input. Required-string errors, unknown mappings, single notes, other string counts and Poly stay strict. Tolerance necessarily forgives intentional extra notes on omitted strings. Setting changes pause/reset results; score loads retain the choice. Native rendering, input normalization, media sync and Live Server workflow are unchanged.

Validation: 235 Node tests pass. Isolated Chrome loaded the owner's GP5 with simulated Hex MIDI and verified omitted-string ignoring, two pitched chords, an all-X strum advancing once without wrong-note pollution, and preference restoration. This caught and corrected a checkbox value overwritten by a synchronous render in its change callback. Actual Fishman/audio and strum/tolerance acceptance remain pending. Personal GP5/report data was not added to the repository.

## Independent score target selection — 2026-10-15

Owner clarified that choosing a measure after locating a recording time must not discard that time. Guide/measure/beat/saved-marker/point-list clicks now change only the score target. selectPoint has an explicit preserveTime option for these UI actions; internal point edits still set their adjusted recording time. A simple saved-marker click no longer seeks; only actual drag motion enters the existing edit/audition flow. Waveform seeking, Add/Update, playhead copy and 50 ms audition remain unchanged.

The host's revealMediaScoreTarget scrolls the score viewport using public rendered master-bar bounds, without assigning native tickPosition, changing provider time, toggling playback or changing Auto-scroll. The native cursor continues to represent playback. This supersedes older measure-click-seeks behavior and enables either selection order. Source/profile formats, grading and normal Live Server/browser/Fishman workflow are retained.

Validation: 224 Node tests, 100 desktop / 99 phone actual-app checks and 17 native/storage checks pass. New cases check guide/beat selection preserves paused audio, selected seconds and native tick, and changing measures during playback retains the selected 1.500-second location. Real mouse checks cover existing marker clicks without replacing recording selection, followed by running/paused drags. An existing phone loop-bypass assertion now waits for the native seek acknowledgement instead of racing it. Syntax/whitespace checks pass; representative MP3/video/Fishman acceptance remains local. No commit/tag/version/deployment changes.

## Paired red alignment indicators — 2026-10-15

Owner chose matching red for the selected measure and selected recording time. Changed only the selected-time stroke/pointer color to the existing target red (#dc2626), retaining its dotted pattern. Playhead remains charcoal (#1e293b); saved/estimated point colors remain blue. Updated current help/guide wording. No interaction, timing, grading or persistence changes. The 224 Node regression tests pass; browser color acceptance remains local.

## Audition from each adjusted point — 2026-10-14

Owner clarified that 50 ms nudges must audition the selected anchor's new recording time, rather than retaining the provider's position after native sync remapping. nudge now snapshots running state, commits the bounded point, then uses the existing guarded recording seek at that point's new absolute time. Playing adjustments continue from there; paused adjustments seek there and stay paused. The time selection and marker remain synchronized. Keyboard step sizes remain unchanged, with asynchronous seek errors handled through the existing UI error path. This supersedes the earlier keep-playing-without-restarting audition behavior.

Validation: 224 Node tests, 98 desktop / 97 phone actual-app checks and 17 native/storage checks pass. New cases move a selected anchor at 1.650 seconds while playback is at 3 seconds, then verify audition from 1.700; the opposite button seeks from 5 seconds to the marker at 1.650. Paused adjustment stays paused at the marker. Syntax/whitespace checks pass; owner MP3/video/Fishman acceptance remains local. Prior workspace changes retained; no commit/tag/version/deployment change.

## Fixed selected recording time and explicit point creation — 2026-10-14

Owner found playhead capture surprising after click-to-audition: the Add action saved a later time than the clicked location. Selected seconds now remain fixed on seeks, typed entry, point selection and adjustments; playback never overwrites the field. A dashed blue recording-time indicator remains stationary while the dark playhead advances, with both times reported in the existing status row. Add sync point / Update sync point is determined by the target's score position and is the only form action that creates/updates a point. It uses selected seconds and pauses. The existing second button is now Use playhead time, which only copies playback time into the selection; it does not seek, pause, save or create an Undo step. Controls remain compact, with the main action grouped beside Selected time. This supersedes prior playhead-default capture and the separate typed-time upsert.

Validation: 224 Node tests, 96 desktop / 95 phone actual-app checks and 17 native/storage checks pass. New scenarios verify selecting 1.500 seconds during playback, listening past 1.900, then saving exactly 1.500; typed-time saving; context-sensitive Add/Update labels; a stationary noninteractive indicator; and playhead copy without editing or pausing. Real-pointer running/paused drag tests still pass. Syntax/whitespace checks pass; representative MP3/provider/Fishman acceptance remains local. Existing profile formats, source support, ungraded editing and native integration are unchanged.

## Drag-release audition and Start label — 2026-10-14

Owner refined the preceding drag behavior: capture running state before moving an anchor, pause during actual movement, then seek and resume from the placed recording time on release if previously running. A paused drag remains paused; canceled drags do not auto-resume. The resume request is applied only after existing source/seek-generation checks and only while the editor remains active. Explicit Align/typed capture still pause. syncPointLabel now labels the actual opening score position Start, complementing End without renaming intermediate/repeated anchors. Existing source, grading and profile behavior remain intact.

Validation: 224 Node tests, 91 desktop / 90 phone app checks and 17 native/storage browser checks pass. Additional real-pointer tests at both widths confirm paused motion and resume from the placed time for running drags, plus seek-without-starting for paused drags. Syntax/whitespace checks pass; actual MP3/provider/Fishman acceptance remains local. No commit/tag/version/deployment changes.

## Explicit ungraded sync editor — 2026-10-14

Owner approved suspending scoring/Wait/loops whenever the editor is open, retaining one main transport and restoring paused practice on close. AppState.media.editing is ephemeral visibility state, separate from source selection and saved practice mode. UI/bootstrap and grading entry points exclude editing from MIDI, elapsed-time and completion grading; feedback uses an empty display projection. Paused completion also cannot finalize an earlier Realtime attempt. This supersedes the previous always-graded-open-editor workflow while retaining graded external media when closed.

Host suspends native range/loop/count-in while editing and restores current saved loop choices on exit. Wait controller is paused before entry and reconfigured on exit; no practice preference is overwritten. Explicit seeks preserve running preview, and provider reports no longer toggle the transport. Paused provider samples update the clock without entering alphaTab's playback/completion path. Native cursor reveal remains separate from grading.

Saved-marker clicks preserve playback; a three-pixel movement threshold identifies a drag and pauses it. Capture/typed alignment pause. Buttons immediately nudge the saved point 50 ms with playback retained; keyboard behavior remains unchanged. Labels distinguish actual score End from last-measure starts/intermediate beats and repeat passes. Existing profiles, native vendor assets, pitch grading rules and Live Server/browser/Fishman workflow remain intact. Validation and local acceptance are recorded in TODO.

Endpoint browser checks reproduced premature completion when the native tick conversion rounded a position one tick before End up to the endpoint. During editing only, cursor updates retain a four-tick margin below the score end, while provider seeking/playback retains the actual requested recording time. This lets the owner audition an outro after a moved End point. Provider seek is applied after the native tick seek so native inverse mapping cannot overwrite it. No bundled code changed.

Validation: 224 Node tests, 91 desktop / 90 phone app checks and 17 native/storage checks pass. Real mouse checks cover guide/saved-marker/waveform seeks retaining playback and actual drags pausing, in both widths. Added checks exercise ungraded Wait preview, 50 ms anchor updates during playback, suspension/restoration of practice loops/count-in, auditioning past End, paused-endpoint completion suppression and normal Realtime/Wait operation when closed. Syntax/whitespace checks pass. Actual Fishman, audible timing and representative TrueFire/local-video/YouTube acceptance remain local; no commit/version/tag/deployment change.

## No-waveform timeline hint — 2026-10-14

Owner confirmed the target/playhead workflow works, including a TrueFire video URL. Kept online waveform generation unchanged. Without decoded peaks, renderWaveform now displays a faint baseline/divider plus a short seeking hint in the existing recording area. The message stays centered in the visible viewport through zoom/scroll, uses a shorter variant in narrow panels, and intercepts no pointer events. Pending local decoding says Building waveform; actual peaks replace the fallback. No fake sound data, additional panel height, media processing or native/grading changes. Real TrueFire visual acceptance remains local.

## Fixed sync target versus recording playhead — 2026-10-14

Owner approved measure/marker clicks selecting an alignment target and seeking the recording/native sheet together, with waveform clicks seeking both while retaining the target. The editor now displays that fixed measure/beat alongside current recording time above the point controls. Red selection lines end above the waveform; its moving playhead is dark and starts below the measure strip. Main transport never changes the target or saves points. Capture is renamed **Align selected measure here**; typed time remains the explicit alternative. Seconds follows playback until typed, survives Play/Pause once typed, and refills on deliberate seeking. Removed implicit guide double-click creation so exploration cannot silently add points. Existing profile/schema/source support and grading rules remain unchanged.

alphatab-host reveals the cursor after explicit media seeks and their native position acknowledgement. It calls public scrollToCursor when a native handler is enabled; alphaTab ScrollMode.Off has no handler, so its rendered cursor is revealed within the score viewport only. No temporary settings changes, preference writes or page-wide scroll. Normal playback retains saved Auto-scroll. Source generations guard asynchronous seek/selection completion. Pending owner checks remain in TODO.

Validation: 221 Node tests, 79 desktop / 78 phone actual-app checks and 17 native/storage browser checks pass. New browser evidence covers measure-label seeking, waveform target retention/time filling, independent indicator geometry/colors, no implicit double-click creation, Play/Pause target/typed-time retention and paused cursor reveal with Auto-scroll off. Syntax/whitespace checks pass. Live Server/Fishman, audible alignment and real video/YouTube acceptance remain pending; no version, commit, tag or deployment change.

## Readable media timeline zoom — 2026-10-14

Fixed a display-only SVG scaling error: label font size previously shrank vertically with zoom, while waveform strokes widened with the timeline and smeared neighboring samples. Labels now counter-scale horizontally only; waveform and playhead strokes retain screen width. The waveform still redraws the visible detailed envelope on zoom/scroll. Crowded measure text yields to saved/selected anchors, leaving all guide arrows and interaction targets intact. Time labels sit clear of the bottom edge. No sync points, profile data, transport, grading or native score behavior change.

Added actual-browser regression checks at 516% for label height, waveform redraw/non-scaling strokes, label collisions and time-axis bounds. All 221 Node tests and the app harness (69 desktop / 68 phone checks) pass; desktop zoom screenshot visually inspected. The supplementary pointer/profile/provider smoke runner intermittently times out restoring Synth after capture; its preceding real pointer dragging, profile restore, zoom and capture checks pass. This change does not touch that restoration path. A representative real MP3 remains the local visual acceptance check.

## Shared recording transport and grading — 2026-10-14

Owner explicitly brought graded recording playback into scope: Realtime must use the selected audio/video source, Wait must remain silent while video follows its targets, Tempo percentage must control media, and Media Sync must appear only in More. Removed the unsolicited top-toolbar shortcut and duplicate recording Play/speed controls. The optional panel now houses video; audio-only sources use the editor timeline. Source switches retain the current Tempo percentage, with unsupported provider speeds rejected before changing state. This supersedes earlier listening-only/no-grading requirements and source-specific speed restoration.

media-practice.js projects existing expected attacks through flat sync points into recording milliseconds without altering notes/pitch rules or original score timeline. practice-engine uses provider clock samples and limited interpolation, freezing during buffering/pause. Bootstrap no longer bypasses Realtime/Wait MIDI handling or disables Practice/Tempo with media selected. Wait uses the existing native target seeks, pausing/muting recording audio; an independent audio context supports its native click/count-in with external output selected. Source/alignment changes rebuild the Realtime attempt. No string-grading or other deferred features were added.

Fixed paused waveform seeking by adding an explicit native seekMediaTime operation; audio and native tick cursor are positioned together. Guide/point hit rectangles now cover only the arrowhead strip, so clicks in the waveform body reach seeking. YouTube cued seeks no longer wait for Play to apply; potentially autoplaying seeks are muted and paused, with main Play restoring the selected volume. Real provider acceptance remains pending.

Owner chose playhead time as the default point method. Add / update point now captures the recording playhead and pauses, creating or updating the chosen measure/beat. One visually grouped seconds field/Use typed time provides the alternative. Removed the separate Use playhead action. Repeated identical updates do not add Undo steps.

Validation: 221 Node tests, syntax and whitespace checks pass. Actual isolated Chrome app checks pass 65 desktop / 64 phone scenarios, including native cursor/audio seek while paused, Tempo-linked recording speed, MIDI pitch acceptance against real audio at 50% speed, and Wait target/media advancement through a fake MIDI port while audio stays paused/muted. Additional pointer/profile/waveform checks pass. Physical Fishman, audible alignment, representative video codecs and YouTube provider behavior remain owner acceptance; automation does not establish them. Existing user changes retained; no commit/tag/version/publishing changes.

## Discoverable compact sync controls — 2026-10-14

Owner feedback supersedes the first unified editor's layout: adding points was hidden behind guide double-click/capture, the source labels and point chips were confusing, and profile/utility rows forced scrolling. Restored a visible Add point that creates the chosen measure/beat at its estimated recording time for dragging; an existing position is selected without duplication. Use playhead time is explicitly an alternative that captures/pauses; a single inline Apply time saves typed seconds. Removed the second update action/Fine adjustment disclosure and grouped the time field with 10 ms nudges. Point controls appear above the waveform so the essential actions remain visible in the compact desktop panel.

Renamed sources MIDI practice/Use recording, Fit to Show whole recording, and waveform retry to Retry waveform inside Load/options. Source loading, profile naming/picking, point-list duplication and utilities live in that secondary popup; Save/unsaved state stay directly on the editor toolbar. Point-list labels now read Start/End or Measure/beat → time, with repeats shown only when needed. Existing native transport, profiles, media sources, resizing/preferences and grading remain unchanged.

Validation: 217 Node tests pass; actual app browser checks pass 59 desktop / 58 phone scenarios. New assertions cover estimated-time Add, selecting existing points, and desktop Add/playhead/Apply/Save being within the panel without scrolling. Real-pointer drag, profile restoration, waveform, playback and URL checks also pass in an isolated Chrome browser. Owner MP3/video/YouTube/touch and Fishman acceptance remain pending; previous uncommitted work preserved, no version or Git publishing changes.

## Unified Media Sync editor — 2026-10-14

Owner approved adopting the Playground's visual alignment workflow while retaining visible local video, direct media URLs, separate recording panels and managed profiles. Inspected its React/Docusaurus source; implemented the interaction independently in existing build-free modules. Direct Media Sync toolbar/More actions toggle the editor. Source loading and profile picker/name/save moved into it; panel settings and profile management stay secondary. Practice/Recording select existing host modes without autoplay or overwriting visibility preferences; main Play/Pause remains the transport. This supersedes the earlier Listen/reveal/editor-separate contract.

Added estimated measure/beat guides with repeat passes, explicit activation, immediate current-time capture/upsert with pause, fine typed time editing, bounded drag preview, 10 ms nudges/100 ms Shift-arrow adjustment, twenty-percent magnifier zoom with focus retention/Fit, seeking and timeline follow. The old SVG drawing used centered aspect-ratio scaling while dragging used full element width; padded preserveAspectRatio=none coordinates now agree with pointer motion. Automatic local waveform envelopes retain stereo transients at approximately millisecond resolution and reduce only visible columns for rendering. Size/duration limits, decoder failure fallback and source-generation guards remain. Existing flat points and profiles need no migration; unsaved changes stay visible. Switching sources/profiles still requires explicitly saving first.

Extended browser playback uncovered stalled seeks after rapid native updates. HTML handlers now buffer playable data, avoid identical assignments and coalesce seeks until the current seek finishes; the latest requested target is retained. Known audio files/embedded audio use a dedicated audio element outside the optional picture panel. Video/YouTube handlers and native integration remain separate. No grading/vendor/version/commit/publishing changes; previous uncommitted work preserved.

The expanded editor uses a 400 px first-use/reset preferred height, while preserving all saved heights. Smaller viewports still fit the panels and provide internal scrolling; owners with an older compact preference can resize or reset it.

Validation: 217 Node tests and module syntax checks pass. Actual app harness: 56 checks at 1280 × 720 and 390 × 844 in isolated Chrome, including real recording-time advancement, capture/upsert, visibility/reload, resizing, menus and score switching. Additional real-pointer checks at both sizes cover four consecutive opposing drags, profile save/restoration in disposable browser storage, automatic waveform, guide double-click activation, main playback/capture pause and direct media URL loading. These browser checks use a separate temporary server/browser and do not change the owner's Live Server/browser storage. Physical Fishman, audible alignment, representative MP3/video codecs, YouTube buffering and touch acceptance remain pending.

## Workspace panel cleanup and UX review — 2026-10-14

Owner requested direct closing, resizing/persistence and broader app QA. Added recording/editor/fretboard × controls, a direct Edit sync shortcut, menu dismissal and recording reveal on Listen, independent bounded auxiliary-panel sizes, keyboard/pointer dividers and reset actions. Fretboard close uses Display's existing change handler and keeps orientation. Viewport fitting preserves preferred sizes while allowing accessible scrolling when the available space cannot hold all panels. Collapsed editor instructions and explanatory fretboard empty state reduce menu trips and ambiguity.

QA caught missing onScoreLoading/onScoreLoadError forwarding in the host callback registration: switching from the XML fixture to GP retained the prior recording and markers. Connected the callbacks and added a real UI regression. The 209 Node tests pass; browser scope/evidence and remaining hardware acceptance are recorded in UX-REVIEW.md. No version, vendor, grading or publishing change.

## Piano-style folder deletion — 2026-10-14

Owner requested matching Piano Trainer after asking about folder contents. Read its single/bulk deletion handlers: both confirm deletion of the folder and contained saved scores, offering Cancel; there is no keep-in-Unfiled choice. Guitar now matches these semantics in its existing in-page dialogs. The warning includes the affected score count, irreversible-library-change text and original/open-file scope. Cancel is focused and Escape dismisses without storage calls. Single/bulk deletion uses a shared atomic folders/scores transaction, ignores system and nonexistent folder IDs, and leaves sync profiles and loaded score state available. Earlier folder-removal-to-Unfiled entries are superseded for UI deletion; legacy retention store methods remain for existing callers/tests. Started with prior task edits present and preserved them.

Validation: 207 Node tests, changed-module syntax checks and whitespace checks pass. New storage regressions verify selected-folder contents deleted while other folders, Unfiled, bytes and nonexistent-folder records remain. Owner Live Server Cancel/confirm acceptance remains pending.

## Scores header spacing — 2026-10-14

Moved Add File(s) to the scores header immediately before Manage, and grouped the count beside the active folder name on the left. Search now spans its full row. Header groups wrap on narrow screens or long folder names. Existing element IDs, import handlers and singular/plural count formatting are retained. Reviewed the HTML/CSS diff and checked whitespace; owner browser layout acceptance remains pending.

## Chord placement fallback without changing preferences — 2026-10-14

Validation: all 203 regression tests, changed-module syntax checks and git diff --check pass. Automated evidence includes preserving the stored placement after an automatic fallback and a zoom save, then restoring it for a mixed score. Browser appearance acceptance remains pending.

Only a loaded score with zero chord diagram shapes temporarily uses Score Default. The host checks all tracks/staves and chord definitions for string/fret data; the imported showDiagram flag alone is insufficient because name-only GP entries can have that flag set. Mixed scores retain the saved placement whenever at least one diagram shape exists. AppState.scoreHasChordDiagrams is transient; AppState.ui.chordDiagramPlacement remains the preferred value serialized by the existing Display storage writer. The shared effective-placement helper supplies the host and selector, so saving zoom or another viewing preference cannot save the fallback accidentally. Display shows Score Default and disables this selector while no diagrams exist, explaining that the saved preference applies to scores with diagrams. Score load resynchronizes the selector and restores the preference when diagrams return. Source stylesheet defaults are restored exactly, with no vendor changes. Targeted native host and UI/storage checks pass; Live Server appearance acceptance remains pending.

## Persistent chord-diagram placement — 2026-10-13

Display now has a **Chord diagrams** selector in the agreed order: **Score Default**, **Above Chord**, **Top of Score**, **Off**. The selection persists in `gts.displayPreferences`. Score Default restores the current score's original native alphaTab stylesheet values for global top/inline diagrams and per-track top placement; a new score captures its own defaults before the user's saved override is applied. Above Chord uses alphaTab's in-score diagram rendering at chord beats; Top of Score enables the native deduplicated diagram area and clears per-track top restrictions for a consistent global choice; Off hides both diagram renderings without removing chord names. alphaTab remains the rendering/engraving owner. No score bytes, grading, MIDI, playback transport or deferred features change. Automated tests cover preference round-trip/validation, each override and restoration. Live Server visual checks remain for the owner.

## Relink sync profiles to recovered local media — 2026-10-13

Selecting a saved profile for the current score and choosing a local recording now explicitly relinks that profile when the file name, size or modified date changed. This preserves existing sync points through drive recovery/renaming; the changed file metadata is saved to the selected profile after its points pass validation against the active score measures/repeats and media duration. Profiles from another score or source type are rejected, and a failed validation surfaces an error without applying invalid points. Automatic profile matching still uses existing local metadata until the user explicitly relinks. No recording bytes are stored and no score, alphaTab or grading behavior changed. Added matching-policy regressions; browser acceptance remains pending.

## Scores library menu cleanup — 2026-10-13

Reorganized Scores using the Piano Trainer library as a UI reference while keeping Guitar Trainer's IndexedDB schema and native alphaTab load path. Open, save, backup and merge are grouped at the top; Add File(s) remains a multi-file library import. A folder pane sits beside the score list, and folder/score three-dot menus expose rename, move and delete actions in native dialogs. Removed duplicate loaded-file, playback-status and position statistics. Kept a compact Current score title and collapsed Tracks in current score controls. The selected folder is the destination for saves/imports; All Scores targets Unfiled. Current library matches receive a Loaded badge. No grading, media profiles, score bytes, alphaTab rendering or transport behavior changed. Local browser layout and import/save acceptance remains to be checked.

## Ignore duplicate Note-On while a pitch is held — 2026-10-13

The supplied MIDI capture showed the same channel-4 E4 Note-On twice, 27 ms apart, with no Note-Off until about 1.28 seconds after the second message. The owner confirmed they held the note. `midi-router.js` now suppresses a repeated Note-On for an already-held channel/pitch before it reaches either Wait or Realtime grading. The duplicate remains visible in the optional MIDI capture report as `ignored-held-duplicate`; the original onset remains the start of the reported hold duration. A matching Note-Off releases the gate, so a later attack counts normally. This blocks the observed held-note from satisfying the next repeated-pitch target and does not add a wrong-note penalty. Router and capture regressions are automated; the owner still needs to check keyboard and Fishman behavior in Live Server/browser, especially deliberate repeated notes and Hex channel releases.

## Cursor shade and width refinement — 2026-10-13

Lightened the broad blue beat cursor to a softer sky blue and halved its CSS pseudo-element width to better match the Piano Marvel reference. The horizontal edge fade and vertical soft fade remain. The overlay stays above alphaTab's native cursor wrapper, so note feedback retains its contrast. This is a CSS-only appearance refinement; native cursor geometry/positioning and all practice behavior are unchanged. Automated checks pass; Live Server visual acceptance remains local.

## Blue beat cursor and distinct correctness feedback — 2026-10-13

Changed the broad faded beat cursor from green to blue so green consistently signals correct notes. Removed blue expected-notehead outlines from the staff; the cursor locates the active beat and the written notation shows the expected pitches. Raised the SVG feedback overlay above alphaTab's cursor wrapper (`z-index: 1001` over the native wrapper's `1000`) so green correct and red error marks remain legible where they cross the cursor. Active correct tab marks use a darker, more opaque green fill with no border to preserve fret readability. The alphaTab cursor implementation/position, score model, grading and MIDI history are unchanged. All 201 tests pass; local visual/Fishman acceptance remains pending.

## Active correct tablature feedback — 2026-10-13

Restored green tab feedback only for correct notes in the active practice target. It uses the compact translucent, borderless mark shape used for red errors. Historical correct fret numbers remain unmarked; red error feedback remains retained as before. The existing tab feedback visibility choice now controls both red errors and active correct marks. The written score still retains its correct-note history. `buildNotationMarks` tags the active occurrence for display only; grading, MIDI records and alphaTab behavior are unchanged. Updated the in-app label and legend plus the current tab contract. Validation and subsequent cursor/overlay refinements are recorded above.

## Cleaner tablature feedback — 2026-10-13

Removed blue expected and green correct outlines from tablature so they no longer stack around chord fret numbers. Staff feedback remains unchanged. The tab highlight preference now controls only red error-state marks, rendered as vertically snug, upward-shifted translucent rounded fills without a solid border; incorrect fret-number detail remains independent. The broad green beat band has horizontal fades, uses an alphaTab-scale-compensated CSS pseudo-element, and no longer has a skinny center fill. Native cursor dimensions/positioning, score renderer and transport stay untouched. The in-app legend distinguishes staff, tab, cursor and fretboard colors. Poly attribution rules, grading and MIDI records did not change. All 201 Node tests, changed-module syntax checks and `git diff --check` pass; visual/browser/Fishman owner acceptance remains pending.

## Audio menu pitch-control cleanup — 2026-10-13

Grouped the semitone input and short Reset button in one responsive row. Replaced the repetitive live pitch explanation with a concise status (`Pitch: written` or signed semitones) and one static scope note. No behavior or audio routing changed. Desktop/phone appearance acceptance remains with the owner.

## Synth playback pitch offset — 2026-10-13

Replaced the disabled playback-offset placeholder with a whole-semitone -12 to +12 control and reset action in Audio. `pitch-controls.js` owns the form; `alphatab-host.js` calls alphaTab 1.8.4 `changeTrackTranspositionPitch` for every loaded track and reapplies the selected offset when the player becomes ready. The value resets on score load. This only shifts synthesized score sound: written score/tab, media output, MIDI grading targets/results and score position do not change. Audio now has separate saved Synth master volume and Synced media volume controls; the latter routes to the loaded HTML media or YouTube player and applies to subsequent recordings. The pitch control is not a system-wide output processor. Full written-score transposition by semitones/key remains deferred because tab positions and practice targets require coordinated changes. No vendor files or Piano Trainer code changed. Automated coverage includes independent volume persistence/routing and all-track pitch routing without practice-state changes; owner audible/browser/Fishman acceptance remains pending. Media pitch shift for MP3/video/YouTube was not implemented.

## Media & Sync listening/alignment — 2026-10-13

Verification: 200 Node tests, 17 isolated native/IndexedDB checks, 15 actual app UI checks and the existing 12 library browser checks pass. Generated WAV/WebM playback and saved-profile restore were checked; owner supplied YouTube screenshots during implementation. Actual app frames at 1280 × 720 and 390 × 844 verify side-by-side placement and phone stacking with no horizontal overflow (390px body/scroll width). Native restoration tests also catch initial zero-position messages resetting Wait history; expected aborted Play errors on Pause/Return are suppressed and current errors still surface. Audio timing, physical Fishman and Chrome PiP remain owner acceptance.

Owner authorized media work after discussing the Playground, online/local video, layout and saved profiles. Git started clean with owner-installed alphaTab 1.8.4. Added local audio/video, direct URLs, explicit YouTube iframe and embedded GP audio. alphatab-host.js owns all native calls; media-sync.js owns validated points/profiles, media-player.js browser/provider playback and optional waveform decoding, and media-controls.js editor/layout/storage intents. Listening is labeled separately; bootstrap withholds MIDI grading, practice-clock and Wait callbacks while media controls timing. Grading modules and the original practice timeline are unchanged. Return restores cursor/speed/source sync data and paused Wait settings. Recreated-worker initial zero-position messages are withheld until the saved seek acknowledgement, preventing accidental result resets. Click caches tied to old audio contexts are invalidated.

IndexedDB schema v2 adds profiles while preserving scores/folders. Profiles contain original score hash and source identity/points, not recordings or waveforms. Current-score picker and all-profile search/rename/confirmed-delete/size list accompany standalone export/import and library backup v2; v1 score backups remain readable. Video has an independent grid region, saved placement/resize/visibility and narrow-screen stacking. Owner screenshots demonstrated YouTube loading/playback but requested side-placement guidance and an explanation of disabled Float; grouped Recording/Layout cards and contextual floating help now address that feedback.

Browser testing found the official 1.8.4 worker loadedMidiInfo getter calling itself. A guarded, idempotent host compatibility fix returns its cached field for that exact defect; vendor files/manifest hashes remain intact. Node tests cover profiles/repeats/source identity/backup compatibility/native sync data and the guard. Isolated browser checks cover migration/native mapping/half-speed/restoration/paused Wait retention; actual app UI checks cover injection/point edits/undo/redo/listening/Return. Full audible/Chrome/Fishman acceptance remains local. No TrueFire automation, desktop-player bridge, graded-media timing, version bump, commits/tags/push/deployment or Piano edits. See MEDIA-SYNC.md.

## Repository alphaTab updater — 2026-10-13

Owner supplied the original fixed-version downloader ZIP and requested a reusable updater run from the repository. Added optional tools/alphatab launcher, PowerShell script, instructions and isolated maintenance tests. Registry latest stable is suggested interactively; exact stable versions and noninteractive CheckOnly are supported. One versioned npm tarball is checked against registry SHA-512 integrity; extracted package/version headers and 10 required assets are verified before moving the previous vendor directory to an ignored backup and installing the prepared directory. Matching alphaTab.core.mjs is included for the worker/worklet modules, correcting the old downloader's incomplete module set. A tracked vendor-manifest.json is produced only on installation; temporary data/backups are ignored. Interrupted downloads never replace assets; a failed installation move attempts rollback. No runtime UI, grading, MIDI, media sync, app version or Git publishing changes.

Evidence: real alphaTab 1.8.4 package verified with Windows PowerShell 5.1 in CheckOnly, leaving installed 1.8.1 untouched. Fixture checks latest suggestion, no-install mode, full install/backup/manifest, integrity rejection, missing core rejection and simulated installation failure with restored bundle. Existing 189 regression tests pass. Actual upgrade and browser/Fishman acceptance remain owner actions; after installation, record the new version and acceptance evidence before committing/pushing. See tools/alphatab/README.md.

## Fretboard first-use defaults — 2026-10-13

Owner requested Show virtual fretboard on and left-handed off for first use, retaining both in localStorage. Updated AppState and readDisplayPreferences defaults together. Existing boolean validation/save/restore remains unchanged: a saved false for visibility is respected, and a saved true for orientation is respected. No storage migration or forced override of existing preferences. 189 regression tests pass, including empty/malformed/inaccessible storage and saved opposite/default choices. Supersedes earlier default-off fretboard guidance; no native/MIDI/grading changes.

## Compact fretboard and relocated help — 2026-10-13

Owner requested removing explanatory text from the neck and correcting double inlays. Panel now contains only its scrollable SVG, retaining accessible labels and functional fret/string/note labels. Display → Fretboard help contains the legend, pitch-position limitations, capo/physical-fret explanation, range/scroll guidance and model-specific status/out-of-range pitches. Bootstrap passes the help status element to the renderer. No preference, MIDI, grading or native alphaTab changes.

String spacing decreases from 24 to 20 units, target/played radii from 9/12 to 8/10 and padding from 18px to 8px vertically. Removed heading/paragraph/disclosure space and reduced SVG top/bottom margins. Double inlays use symmetric string gaps near quarter points: on six strings, 2–3 and 4–5; one/two-string necks use a single available center. Capo-aware fret selection and mirroring remain intact.

189 regression tests pass; geometry covers counts 1–12 and renderer verifies text relocation, unsupported tuning and out-of-range help. 56 real-DOM cases pass at 1280 × 720 and 390 × 844. Native six-string panel measures about 170px, seven-string 190px at laptop size, with no vertical scroll. Phone seven-string panel is 200px including its horizontal scrollbar, with no vertical/document horizontal overflow. Native relocated help and left-handed phone scroll-to-nut checked. Physical MIDI/owner appearance acceptance remain local; no commits/version/publishing changes.


## Score-defined fretboard — 2026-10-13

At the final status check, earlier menu/library changes were already in HEAD; the working diff contains this fretboard pass. Replaced six-string rendering gate with selected-staff tuning length, without instrument-name checks. Added physical fret spacing, inside-cell note centers, nut, capo-aware inlays, pitch-based string widths, note-name targets and mirrored left-handed geometry. Long necks retain readable high-fret cells via horizontal scrolling; feedback retains scroll position. Played rings preserve accepted chord tones and all held wrong pitches using existing session evidence, without new grading decisions. Six-channel hints apply only on six-string tracks; other counts explicitly display possible pitch positions.

188 regression tests pass, including native multi-track GP import, existing Wait/Realtime acceptance, geometry through fret 36, renderer/state/release checks and tuning/capo/transposition. Synthetic native fixtures cover 1/4/5/6/7/8/12 strings and regenerate locally. 56 real-DOM browser scenarios pass on desktop and 390px phones. Native app imported the fixture and drew each selected track's correct string count. Physical Fishman, representative real files and owner visual acceptance remain pending. See FRETBOARD.md for boundaries and repeatable checks.

Owner suggested optional inference similar to tablature estimates. Discussed conservative unambiguous-target inference and marker label choices as follow-ups; neither added in this rendering pass. Pitch-only rings remain clearly labeled possible positions. Grading, native alphaTab, MIDI settings, Piano, deferred features, version and publishing are unchanged.


## Display cleanup and persistence — 2026-10-13

Owner approved shorter Auto-scroll during playback wording, tighter section spacing, indented left-handed orientation and collapsed Fretboard help. Orientation disables while the virtual fretboard is hidden without clearing its choice. display-preferences.js validates gts.displayPreferences: zoom (50–200), autoScroll, fullscreenOnPlay, showFretboard, leftHanded and viewMode. First-use defaults remain 100%, auto-scroll on, fullscreen/fretboard/left-handed off and practice-only. Restore happens before UI/native startup; changes persist through existing control intents. Native score loading no longer forces practice-only. Fullscreen preference restoration never requests fullscreen; the existing ready-player Play gesture still does. No changes to audio persistence, MIDI, grading or vendor behavior.

Validation: 175 tests pass, including Display defaults/round-trip/invalid or inaccessible storage, retained orientation while disabled and native score-load view retention. Changed JS modules pass syntax checks. Live Server checked all six settings across reloads, All tracks across native two-track score reopening, hide/show orientation retention, no fullscreen on reload and Fretboard help. Laptop 1280 × 720 shows the collapsed menu without scrolling; phone 390 × 844 has no page/popup horizontal overflow after correcting the indented row width. QA choices restored to first-use defaults. Physical orientation/fullscreen-on-Play acceptance remains in the owner's browser; hard-refresh and verify preferences there. Existing uncommitted changes preserved; no commit/version/publishing changes.

## Audio master label — 2026-10-13

Audio uses a content-sized label column and a non-wrapping Master volume (%) label. Phone layout retains the existing full-row label above the slider/number. Live Server visually checked desktop and phone 390 × 844; phone label is one line with no page/popup horizontal overflow. CSS-only change; audio behavior and persistence unchanged. Existing uncommitted changes preserved. Diff whitespace check passes; the prior 172-test result remains the latest regression evidence.

## Compact Practice menu — 2026-10-13

Owner approved hiding inactive Wait chord controls in Realtime, shorter radio descriptions and less permanent timing help. practice-wait-controls wraps the existing chord choices/window/status and is hidden through chord-controls.js sync in Realtime, shown in Wait. The controls keep their saved state and existing disabled/window behavior. Detailed collection/window, pause/retry and setting-change effects now live in a collapsed Chord timing help disclosure; the Together status retains a short window reminder. Practice-specific gaps/divider padding shrink without reducing 44px control targets. Feedback stays vertical with Poly directly visible. Native alphaTab, grading, preference data and transport behavior are unchanged.

Validation: 172 tests and changed-module syntax checks pass. Live Server confirmed hide/show on mode changes, Together/275 ms surviving a Realtime round trip, collect disabling the window and the timing-help disclosure. At laptop 1280 × 720, Realtime shows all four feedback choices and their short help without scrolling, while the final Clear practice results row still needs a little scrolling. Phone 390 × 844 has no page/popup horizontal overflow and Wait controls stack. Existing uncommitted changes preserved; no version/commit/publishing changes. Owner should hard-refresh and review Realtime/Wait in the normal laptop browser.

## Persistent Practice preferences — 2026-10-13

Owner requested all four Score feedback switches checked on first use, including Poly fret estimates, and persistence for each switch and Wait chord choice. Owner selected remembering the last Practice mode with Realtime on first use. practice-preferences.js reads/writes only mode, four feedback booleans and Wait chord mode/window under gts.practicePreferences. First-use chord defaults remain collect (One at a time)/200 ms. Restore precedes UI/native initialization; actual preference changes save through existing handlers. Scores do not reset these preferences. Invalid fields fall back individually, and blocked/quota storage leaves the current session usable. Estimates stay conservative display guidance and do not change pitch grading or claim detected string positions. This supersedes earlier default-off inference and session-only feedback documentation.

Validation: 172 tests pass, including saved false/true choices, enums/window validation, malformed/unavailable storage and exclusion of results/unrelated display state. Changed modules pass syntax checks. Live Server verified first-use defaults, all four unchecked choices plus Wait/Together/275 ms after reload, preservation on native saved-score load, and checked feedback plus Wait/One at a time in a fresh browser tab. Owner should hard-refresh the usual browser, change choices, then reopen to verify their own preferences. No version/commit/publishing changes.

## Practice menu composition follow-up — 2026-10-13

Owner approved removing the single-checkbox Poly disclosure and retaining vertically stacked feedback controls. Track selection now comes first across the menu width, followed by Practice mode; Wait chord choices sit beside their window on wider screens and stack on phones. The existing disabled chord-window input now dims its entire label/help when unavailable. Poly estimates appear directly beneath Incorrect fret numbers with a slight indent and short dependency help; the longer explanation stays in Feedback colors and positions. Existing control IDs, default-off inference, independent feedback switches and grading/native alphaTab behavior are retained.

Started from clean Git status. 169 regression tests pass. Live Server verified the visible default-off Poly checkbox and existing chord-window gating (Wait Together enabled; One at a time/Realtime disabled). Desktop, phone 390 × 844 and tablet 768 × 1024 inspected; phone/tablet have no document or popup horizontal overflow. No hardware behavior changed; owner can hard-refresh and review the menu in the usual browser. No commit/version/publishing changes.

## Practice/Display, Audio and score library — 2026-10-13

Started from clean main tracking origin/main after reading standing instructions/current docs. Referenced Piano Trainer menus/library without editing it. Shortened labels and moved occasional timing/Poly/help controls into disclosures, preserving independent feedback and native Display behavior. Chord-window edits now commit on Enter/blur and suppress unchanged pause/reset intents. No grading, matching, MIDI filtering, transport scheduling, vendor, version or Git publishing changes.

Native alphaTab masterVolume/changeTrackVolume/changeTrackMute implement Audio. Saved master percentage also scales independent Wait/count-in gain, including active count-in edits. Track settings reset on score load; overlapping MIDI channels share a row because native audio cannot distinguish them. Any enabled member permits shared sound, while explicit row Mute wins. Mixer edits do not seek or reset grades.

library-store.js stores original bytes and metadata in guitarTrainerLibrary IndexedDB; score-library.js handles UI and injects loadScoreFile. Only successful scoreLoaded establishes the current file for Save; file reads have a generation guard. Version-1 JSON backups use base64 bytes, SHA-256 content deduplication and validated atomic merge. Existing metadata survives imports; removing folders keeps scores. No conversion or new runtime dependencies/build step. See SCORE-LIBRARY.md for usage and origin/storage boundaries.

Validation: 169 automated tests pass, including native mixer intent and Wait/count-in gains alongside prior grading/transport checks. 12 real IndexedDB browser checks pass against an isolated temporary database: binary backups, duplicate/additive merge, invalid import, folder removal, persistence and fresh restore. Live Server UI checked two-track MusicXML, saved-score reopening after reload, folder creation, rename/move/search, actual backup download/reimport, master/track controls, Wait choices and native zoom/all-track display/fretboard. Physical Fishman, audible balance, broader GP/MXL files, fullscreen/quota and owner hardware acceptance remain pending.

Follow-up UI verification: bulk import reported one saved file, one duplicate and one unsupported file; invalid-version backup import preserved the library. Phone 390 × 844, tablet 768 × 1024 and desktop 1280 × 900 layouts had no document horizontal overflow. Chord-window Enter/blur commits and master-volume reload persistence were verified. Added explicit light search-field styling after the preview exposed its inherited dark native input. Library deletions use keyboard-accessible in-page HTML dialogs (Cancel focused) after a native JavaScript confirmation stalled the preview browser. This changes confirmation presentation only; storage deletion semantics remain the same. A fresh Live Server preview subsequently verified Cancel and Escape preserve both QA scores, and confirming Delete removes only the selected disposable QA copy with a success message; no browser prompt remains blocked.

## Owner-confirmed Fishman adjustment — 2026-10-12

Owner observed brief ghost notes in Fishman's app when using a thumbnail, with fewer errors using a pick. Moving Fishman's Play Style toward Finger fixed things overall in the owner's testing. This is hardware/software-setting acceptance reported by the owner, not an automated diagnosis; TriplePlay Realtime remains untested. No application grading or filtering change is needed. Owner also confirmed the historical fret-number spacing is fixed.

Keep the diagnostic recorder for later use. It defaults off and collects no messages or feedback snapshots while off; recording is bounded and stays in page memory until copied/saved or refreshed. Existing 166-test result remains the latest automated evidence; this follow-up changes documentation only.

## MIDI and feedback text recording — 2026-10-12

Added opt-in Start/Stop recording, Mark screenshot, Copy report and Save text report in Settings → MIDI & practice diagnostics. The readonly text block contains a readable message timeline followed by complete JSON evidence in the same .txt report; no Chrome logs are needed. Capture records normalized raw channel bytes before filtering, pitches/channels/velocities, paired durations, duplicate held attacks, device/configuration, score/tuning context, target before/after and returned grading outcome. It also records relevant feedback projections after messages and up to 100 timestamped screenshot/stop snapshots with current target, visibility, results, live mistakes and overlay marks. Capture stays in page memory, defaults off, replaces the previous run on Start, and caps at 10,000 messages. No uploads, score-file content, saved preferences, filtering or grading changes. The accepted historical-number left nudge and native spacing are preserved.

Validation: 166 tests pass, including routed Hex/Poly Wait evidence, 3ms octave attacks tied to retained fret 25, screenshot snapshots, limits and selectable-text clipboard fallback. Browser Start/Mark/Stop report generation and compact controls checked without physical MIDI. The cause of the owner's unexpected historical errors remains unconfirmed; TriplePlay Realtime has not been tested. Owner should hard-refresh, record a short Wait passage, pause at unexpected feedback, mark/take a screenshot, stop and copy/save the report; use separate Hex/Poly recordings.

## Historical fret-number horizontal nudge — 2026-10-12

Historical wrong fret numbers now sit 2px left of their previous position at 100% zoom (scaled with score zoom), closer to the right edge of the corresponding tab outline. Their vertical alignment, live numbers, Hex/Poly inference, grading and native score spacing are unchanged. This is a small horizontal adjustment, with no collision hiding, stacking or padding.

Validation: 162 automated tests and module syntax/diff checks pass. Owner browser acceptance remains pending: hard-refresh and compare retained numbers with live feedback at normal and enlarged zoom.

## Toolbar touch detection and remaining binary selectors — 2026-10-11

Owner's comparison showed toolbar buttons still taller than Piano. The cause was `any-pointer: coarse`: a secondary touchscreen enlarged desktop buttons to 44px. Toolbar sizing now uses the primary pointer (`pointer: coarse`), so mouse-driven layouts use Piano's 36px minimum height and 7px/13px padding even with a touchscreen attached. Touch-driven layouts retain 44px targets; shared popup touch sizing and responsive thresholds remain unchanged.

Display mode (Practice only/All tracks) and MIDI input source (Single channel/Hexaphonic) now use visible native radio groups. Host enable/sync paths update both display radios on loading/track changes; bootstrap reads the checked choice. Input radios retain MIDI availability gating, channel-section visibility and existing note/result reset behavior. No grading or device-routing semantics change. Prior uncommitted work preserved.

Validation: 162 tests and changed-module syntax checks pass. Browser inspected desktop dimensions at 36px with primary fine/secondary coarse input, and verified unloaded Display/MIDI availability. Physical Fishman switching and loaded-score track visibility remain owner checks.

## Visible choices, Display and reverse Hex — 2026-10-11

Preserved preceding uncommitted menu work. Owner confirmed responsive collapse; thresholds remain unchanged. Toolbar text is 14px with coarse-pointer targets retained. Practice modes and Wait chord options use radio groups with shorter help; diagnostics remain collapsed in Settings. Independent feedback controls and default-off Poly inference are preserved.

Display controls use display-controls.js; alphatab-host.js applies native scale and Continuous/Off scroll mode, rerendering only for zoom changes. Numeric zoom commits on change/blur/Enter; arrows include pending typed values. Fullscreen-on-Play requests document fullscreen within the start/resume user click when the player is ready, before following unchanged transport handling. These preferences remain session-only.

Latest owner instruction supersedes the earlier reverse-within-block proposal: higher strings count downward from the lowest-string base. Valid bases are 6–16 reversed and 1–11 forward. Direction changes preserve a valid base or clamp it to the nearest valid base; the UI shows all six channels. Filtering and normalization share channelToStringHint. Setting changes clear holds/results through the existing boundary; pitch grading stays unchanged. Six-string Hex mapping remains separate from visual mirroring.

Validation: 162 regression tests pass, including reversed routing/releases, radio gating, native display settings and zoom editing. Browser preview verifies controls and phone fit without horizontal overflow. Loaded-score zoom/scroll/fullscreen and physical Fishman direction remain owner acceptance. No version bump, commit or deployment.

## Menu organization and Piano toolbar — 2026-10-11

Owner approved the reviewed menu plan. Started from clean Git status. Read the local PianoApp toolbar stylesheet and library source without editing Piano: toolbar reference uses 36px desktop buttons/8px corners, 1060px Tempo/Loop collapse, 960px percentage hiding and 620px stacking; its scores/folders use IndexedDB rather than localStorage. Guitar retains 44px coarse-pointer toolbar targets and shared popup control sizing. Popup top/max-height follows actual toolbar height, including phone wrapping.

Recomposed menus in index.html and menu-controls.css while retaining control IDs and existing bootstrap/host wiring. Practice owns visual switches; Display owns track visibility and fretboard orientation; Audio owns existing selected/backing playback toggles. Live trainer feedback/history moved into a closed-by-default Settings diagnostics disclosure; the MIDI event toggle remains within it. The existing attempt reset is a small **Clear practice results** action with position-preservation help. Basic Help content now explains the guitar workflow.

Scores retains Open File and metadata; library controls are disabled in an expandable future section. Audio volume/mixer/output, playback offset/full score transpose and Media & Sync are explicitly unavailable. No new storage, sound selection, pitch/grading changes, media integration, expanded fretboard, Follow or virtual piano implementation. Future storage: IndexedDB scores/folders, localStorage small preferences, downloadable backups including score/media sync profiles. Audio-only offset must not claim capo/down-tuning grading support. Native sync/transposition capabilities need coordinated app behavior in separate tasks.

Validation: 160 regression tests pass, node --check for toolbar-ui.js and git diff --check pass. Browser preview via existing 127.0.0.1 Live Server checks compact menus, tablet collapse, phone stacking, Settings diagnostics and Media shortcut. No horizontal overflow in inspected layouts. Preview browser cannot access MIDI; physical Fishman, touch ergonomics and loaded-score listening remain owner acceptance. No version change, commits, tags, pushes or deployment.

## Loop activation feedback — 2026-10-11

Owner confirmed the preceding Loop changes worked, then approved keeping native drag-to-loop with a persistent enabled indicator and an activation-only notice. Started with the preceding Loop work uncommitted and preserved it. Loop and its More shortcut now remain highlighted while enabled; collapsed toolbars show a loop marker on More. Dragging from loop off shows "Loop enabled: measures…" as a nonblocking status notice for three seconds. Further drags while enabled update the range silently; disabling, score replacement or another range edit clears stale notices. No transport, grading, defaults or persistence changes.

Validation: 160 regression tests pass, including activation-only messaging, timer cleanup and enabled indicators. Changed application modules pass syntax checks. Local browser loaded the actual Four On Six GP3, dragged measures 2–3 to enable, observed notice expiry with the menu closed and highlight retained, then dragged 3–4 without a notice. At 768 × 1024, More showed its loop marker and highlighted shortcut; disabling cleared indicators. Normal Live Server/browser, physical tablet and Fishman acceptance remain local. No commits, tags, version changes or publishing.

## Piano-style Loop menu and count-in — 2026-10-11

Started from clean Git status. Replaced the old card/dropdown/Apply Loop form with the compact Piano reference, reusing menu-controls.css control dimensions, native sliders, plain number fields and horizontal down/up arrows. Arrows step by one; crossing start/end pushes the other endpoint. Updates apply immediately and keep the previous pause/reset boundary. Both loop switches default off on page/score load and remain session-only; disabled Loop Count-in retains its choice for re-enabling during that score. Measure values follow generated playback order rather than conflating repeat occurrences; repeated scores show the written measure/occurrence labels.

Verified bundled alphaTab provides isLooping, playbackRange, countInVolume, native mouse selection and public rendering bounds, but no default player menu. Realtime continues to use native tick-range playback. Native continuous loops do not rerun their count-in. The app therefore schedules a shared one-bar pre-roll from its already rendered native AlphaSynth/Sonivox click, before starting/resuming either mode. It uses the starting measure's meter and effective tempo (Wait's fixed reference BPM), saved metronome volume even when metronome is off, and a cancellation generation. A saved volume of zero mutes count-in too. Initial/resume Play always counts in; repeat pre-roll is opt-in. Repeat count-in lets the native range finish/rewind, then starts native playback after pre-roll; otherwise isLooping remains enabled. Main score playback and Realtime grading stay paused during pre-roll. Wait adds a count-in phase, ignores attacks until ready, and excludes pre-roll from resumed Together active time. No grading formula or timing calibration changes.

Native beat dragging is handled via beatMouseDown/Move/Up, after alphaTab produces its tick selection. Expand that range to complete playback measures, synchronize the menu, and enable looping. This avoids custom pointer/hit testing. Single clicks restore the app's enabled range instead of silently clearing it; host seek callbacks reject outside ticks and return to loop start. Mouse selection inherits native repeat resolution; the menu remains available for explicitly choosing another occurrence. Gray shading is a separate pointer-transparent SVG generated from native master-bar bounds, refreshed after rendering and range changes. Written measures used by any selected occurrence remain unshaded; an occurrence cannot have its own separate score rectangle. Shading never filters targets or changes grades.

Validation: 159 regression tests pass, including native selection wiring, outside-seek confinement, crossing endpoints, real native click samples/pre-roll, cancellation and obsolete callbacks, loop count-in on/off, meter/tempo, shading, and resumed partial-chord active time. Changed JS modules pass syntax checks. Hidden browser check loaded the actual 200 BPM GP3; native dragging selected measures 2–3, outside clicking returned to 1,200ms, initial Wait pre-roll became a waiting gate, Pause/resume showed fresh pre-roll, Reset cancelled it, and Realtime one-bar loops showed repeat pre-roll. 1280-wide, 768 × 1024 and 390 × 844 Loop layouts had no horizontal overflow; tablet arrows measured 44 × 44 and sliders 44px high. Native soundfont/score assets, normal Live Server/Fishman workflow and vendor remain unchanged. MIDI permission was unavailable in the test browser. Owner listening, physical tablet, live Fishman loops and zoom/track-overlay acceptance are pending; browser smoke evidence does not establish precise audible onset alignment. No commit/tag/version/push/deployment or Piano project changes.

## Piano-style Tempo and shared menu CSS — 2026-10-11

Owner rejected the oversized touch layout and provided the Piano Tempo screenshot as the visual reference, allowing horizontal arrows. Replaced the stacked arrows with down/up pairs beside the numeric field, reduced visible slider thumbs to 24px (28px for touch), and restored compact aligned rows, plain bold number boxes, a flatter light panel and a smaller corner radius. Interaction rows remain 44px high and touch arrows remain 44 × 44; native sliders, validation, linked BPM/speed, saved volume, metronome timing and grading are unchanged. This supersedes the preceding tall-row/44px-visible-thumb design, not touch support.

Added menu-controls.css after style.css. Its top-level popup variables centralize spacing, padding, field/arrow dimensions, slider sizes, borders and colors. Shared rules serve all existing popup shell/card/form spacing and future sliders. Reusable menu-content/row/number/steppers/option classes now compose Tempo; number-group widths derive from the shared component dimensions. Menu-specific composition is separated at the bottom. Future menu refinements should reuse these styles instead of reconfiguring control appearance; existing complex forms keep their layouts until their own refinement. Removed old duplicated Tempo rules from style.css. No output/MIDI features, version bump or Piano project edits.

Validation: 152 regression tests pass. Browser checks at 1440 × 900, 768 × 1024 and 390 × 844 showed no horizontal Tempo overflow; wide/tablet popup height is 458px with 44px rows. Loaded the supplied 200 BPM GP3, tested speed-up/down and slider/volume linkage; Settings still opens with its existing controls. Captured the revised menu for owner review. Browser is touch-capable; physical tablet dragging/tapping and Firefox appearance remain owner acceptance. Changes began from clean Git status; commits/tags/pushes remain owner actions.

## Tempo touch targets and slider handles — 2026-10-11

Owner requested tablet-friendly Tempo controls, emphasizing the slider grab handles. Added CSS scoped to `any-pointer: coarse`, including hybrid tablets: 44-pixel visible slider thumbs and input height, 44 × 44 stacked arrows, 44-pixel Reset/checkbox label rows, 16px numeric text, and narrow-screen row wrapping. Firefox and WebKit have corresponding thumb/track rules; native range input handling and all BPM/speed/metronome behavior stay unchanged. Fine-pointer-only desktop keeps its compact controls. No version/tag changes, grading edits or deferred features.

Browser evidence: temporary previews forced each pointer-style branch without changing the app's runtime modules. Touch layout checked at 768 × 1024, 1024 × 768 and 390 × 844, with no horizontal overflow and vertical scrolling available as needed. All six arrows measured 44 × 44 and both ranges measured 44px high. With the actual 200 BPM GP3 loaded, speed-up then slider decrement produced 104%/208 BPM; metronome/volume controls enabled normally. Fine-pointer desktop checked at 1440 × 900: arrows remained 30 × 20. Preview files were removed. Existing 152 regression tests pass; no new implementation-mirroring tests added for this CSS-only change. Physical finger dragging, taps, portrait/landscape scrolling and numeric keyboard behavior remain tablet acceptance; hard-refresh before checking on the owner's usual device/browser.

## Beta v0.0.3 checkpoint — 2026-10-11

Owner accepted the Tempo/metronome update for now, committed it as `ee33aae`, and explicitly requested preparing Beta v0.0.3. Updated `version.json`, README, AGENTS, TODO and the architecture baseline to 0.0.3. README now records the latest 152-test evidence rather than the earlier 149-test count. Earlier dated entries and tags remain historical records.

This checkpoint includes the compact linked BPM/speed menu, independent Wait metronome, pulse timing/restart fixes, 75% default volume and saved volume preference. General acceptance of the checkpoint does not establish full speaker-alignment or Fishman/browser acceptance. Realtime latency calibration and deferred features remain outside this update.

Validation for this metadata/documentation-only change: parsed version.json and checked the diff for whitespace errors and consistent current version references. No runtime files changed; the preceding runtime verification remains 152 passing tests. Commit, creation of the `v0.0.3` tag, push and deployment remain owner actions; the tag did not exist when this update began.

## Metronome timing/restart fix and saved volume — 2026-10-11

The supplied Wes Montgomery - Four On Six.gp3 was parsed with the bundled alphaTab importer: its initial tempo is 200 BPM, with two 200 BPM automations in bar 1 and no other tempo changes. The previous 120 BPM display was a fallback; this check does not establish that earlier native playback was at 120.

Owner reported visual pulse preceding audible click, erratic Wait pulse, and Wait audio becoming silent after option/pause/restart use. Native playback events report samples as an output block is processed, before the speaker output timestamp. Realtime pulses now account for the event's position within the processed block and map to the browser audio output timestamp, with reported output/base latency as fallback. Queued pulses cancel on pause, seek, disable and mode exit. This follows the browser timestamp contract: https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp.

Wait no longer loops a live secondary ScriptProcessor synth. The host renders one click using bundled native AlphaSynth/Sonivox, then schedules copies on the main player's Web Audio clock. Audio sources and visual pulses share each scheduled beat; stop cancels both. Restart uses fresh sources and no old circular-buffer counters. UI refreshes, volume changes and cursor/loop movement do not restart the clock; BPM changes do. Stalled scheduling skips missed clicks instead of a burst. Latest desired state still governs completion of asynchronous font loading. No changes to native score playback, grading, input routing, output selection or deferred features.

Default volume is now 75%. Valid volume changes (including 0) save as gts.metronomeVolumePercent. Startup restores a valid saved 0–100 value before displaying controls; missing/invalid/inaccessible storage falls back to 75. Metronome enable remains off at startup, visual pulse remains session-only. Storage belongs to the browser origin: localhost and 127.0.0.1 can retain different preferences.

Realtime grading review (read-only): the evaluator anchors to native playback notifications at their receipt time and interpolates MIDI timestamps. Manual MIDI latency compensation exists, but speaker output latency is not automatically applied to grading. A note played to delayed audible backing can appear late. Record this for a separately scoped browser/Fishman timing/calibration check; do not change grading as part of this metronome task.

Automated evidence: 152 tests pass, including real bundled click samples, late font-load cancellation, six pause/restart cycles, fixed 200 BPM scheduling, stalled-tab skip, muted visual beats, pulse/audio cancellation, output timestamp mapping and storage validation/failure. Changed modules pass Node syntax checks. Background browser smoke check loaded the actual GP3, verified 200 BPM/75% initial volume, Realtime and Wait pulses, Wait pause/resume, and 65% surviving reload with metronome off. Test browser did not have MIDI permission; physical Fishman and speaker listening remain owner acceptance. Check audible/visual alignment in both modes, repeated option/mode toggles and restarts, and volume retention using your usual Live Server address. No Git publishing or version changes.


## Tempo menu and independent Wait metronome — 2026-10-11

Implemented the owner's Piano-style reference with compact BPM/speed rows, linked sliders/number boxes, reset, and stacked arrows snapping to the next/previous multiple of five. Direct typing is not forced to a multiple; numeric edits commit on change, Enter or blur. Native playback speed remains 25–200% and scales the original tempo map. Realtime displays current effective BPM; speed/BPM edits retain the existing pause/reset rule.

Added native alphaTab metronome volume and beat-event-driven button pulse. Defaults are off/25%/visual pulse checked, stored in AppState for this page session only. Dependent controls are disabled/grayed when off; zero volume permits a visual-only pulse. Accent is a disabled "Not implemented yet" placeholder; no MIDI Out or new localStorage behavior.

During implementation the owner clarified that Wait's click must run independently at the set tempo. This supersedes the earlier proposal to disable tempo/metronome in Wait and Stage 5's old speed-disabled instructions. Wait latches the source BPM upon mode entry (or score readiness), then scales that reference by the shared speed percentage; advancing/seeking/looping the score does not alter its rate. Wait BPM/speed edits keep the attempt running and preserve results/partial chords. Realtime keeps native tempo changes and the previous pause/reset path. Grading formulas and Wait stepping remain unchanged.

The host creates a second native AlphaSynth with a looping rest-only score and the same bundled Sonivox font for Wait; it never seeks/plays the practice score. Native ScriptProcessor output needs at least two 4096-frame buffers to request samples; a browser check exposed silence with a 100ms buffer. Corrected to 400ms and strengthened the regression to exercise native output callbacks and nonzero click samples, rather than a simulated sample-request pump alone. The secondary synth pauses on manual Pause, Reset, completion, mode exit or score replacement; solved notes/loop passes do not restart it. Its pulse uses played-sample events. The main native renderer, transport and assets are preserved.

Validation: 149 tests pass, including original grading/transport regressions plus tempo-map linkage, five-step behavior, invalid input, numeric commits, defaults, volume/pulse gating, fixed Wait BPM, native audio buffering/events, cursor independence and mode exit. All changed application modules pass syntax checks. In a separate local browser tab, loaded a temporary two-tempo MusicXML score; checked direct 90 BPM → 75%, 103 → 105 stepping, metronome enable, actual running Wait pulse at a stationary cursor, live BPM change and Pause cleanup. Desktop and 390px layouts were visually inspected. That test browser did not have MIDI permission; Fishman acceptance and listening quality remain owner checks. The owner's normal browser/Live Server setup was preserved. No commits, tags, pushes, output routing, deferred feature implementation or version change.

Local acceptance: hard-refresh the normal Live Server page, listen to the click at 25% and other volumes, test visual pulse on/off, and verify Realtime follows tempo changes. In Wait, leave a target unsolved, then solve notes across tempo changes and loops: click stays at the set BPM. Change BPM with a partial chord/error history; confirm retention, Pause/Resume, Reset and completion stop/start behavior. Load another score and check controls/readiness, independent of the old score's metronome.

## Direct local Codex workflow and beta baseline — 2026-10-11

The owner now uses Codex with direct access to this project folder. Added root README.md with startup, capabilities, checks, and task handoff guidance, plus AGENTS.md with standing instructions. Preserve VS Code Live Server and the owner's normal browser for WebMIDI testing with a Fishman Connect; no build-system or application behavior change is part of this cleanup.

Future changes should update relevant TODO, development notes, and architecture documentation, run appropriate checks, and provide a brief result, local testing instructions, and suggested commit description. The owner retains commits, tags, pushes, and deployment unless explicitly requested. Use separate chats for major tasks and one active coding chat per shared folder; durable guidance belongs in project files. Earlier ChatGPT history is in **Guitar Trainer**, but access/full transcript inheritance is not assumed.

Retain **Beta v0.0.2** as the existing development checkpoint. The local annotated `v0.0.2` tag identifies commit `0049770` and describes the completed Hex/Poly visual feedback. That commit's v0.0.1 message is historical; `version.json` was aligned from `0.0.2-trainer-midi-foundation` to `0.0.2`. No new release, commit, tag, push, or deployment was performed.

Baseline checks pass: 142 automated tests and syntax checks for all 23 application modules. Hardware/browser acceptance remains pending as documented in TODO. Older dated entries and stage notes are retained as history; ZIP delivery instructions and superseded feedback/control decisions no longer direct current work.

## Plain inferred fret numbers — 2026-10-10

User's screenshot showed dashed numeric badges resembling extra scored frets. Removed the inferred-number badge border. Both Hex and inferred Poly feedback now use plain red numbers with the existing translucent backing, native tab font size and side placement. No tilde or numeric badge outline is drawn. The inference checkbox/help/status and SVG title retain the distinction; expected-note highlights are separate from the numeric feedback and unchanged. This supersedes the dashed-badge presentation in the preceding font update.

142 tests pass after applying the changed-files ZIP. Locally verify live and retained inferred numbers appear without borders while expected-note highlights still follow their separate switch. Inference, scoring, releases, native layout and transport are unchanged. Apply after the fret-font update; no version/tag change or deferred/Piano Trainer work.

## Fret feedback size and compact inferred numbers — 2026-10-10

User requested larger Hex/Poly fret numbers closer to the expected on-score frets and questioned the wide tilde prefix. Feedback now uses alphaTab's configured tablature font size (14px by default, previously 12px), scaled with the score, for both live and retained Hex/Poly numbers. Badge height/width follow the selected font and full digit count; custom native font sizes are supported. Native score layout and original fret glyphs are unchanged.

Removed the **~** prefix from inferred Poly numbers. Their translucent badge has a dashed red border, and its tooltip identifies the estimated fret on the expected string. Hex badges keep their existing borderless appearance. Updated help/status text explains the distinction. The inference checkbox, attribution, scoring and release/history rules are unchanged.

142 tests pass, including default and custom tab font sizes, three score scales, compact inferred double-digit width, host rendering without a prefix, and prior live/retained inference/Hex checks. Browser/physical MIDI acceptance remains local. Apply the changed-files ZIP after the Visual Feedback/fret-number update. Locally compare feedback size against written frets at normal zoom and test dense chords, double digits, resize/zoom and dashed inferred badges. No version/tag bump or deferred/Piano Trainer work.

## Unified Staff control and actual inferred fret numbers — 2026-10-10

User requested a single Piano Trainer-style Staff checkbox and reported that inference never displayed a fret number. The prior Poly increment implemented only inferred target highlights; it did not render numeric fret estimates. This increment supplies those numbers and supersedes the earlier no-Poly-fret-detail limitation.

Display's Viewer card is now **Visual Feedback**. Staff and Tabs are separated with a divider. The single **Staff: Highlight correct / incorrect notes** control replaces all three notation options and controls target colors/current guidance plus live and retained wrong-pitch noteheads together. Removed the two obsolete UI/state switches and their filtering. Practice's textual mistake review stays available independently of visual visibility. Tab labels are now **Tabs: Highlight correct / incorrect notes**, **Tabs: Show incorrect fret numbers**, and **Tabs: Infer incorrect frets for non-hex pickups**. The last option defaults off, retains its conservative display-only attribution, and does not enable string grading.

`buildPolyWrongFretMarks` in poly-feedback.js derives an estimated fret from a genuine received-wrong MIDI pitch and the uniquely associated expected note's scored string/tuning/capo/transposition. It builds temporary projected records only, reusing tab-feedback's existing score validation, latest-per-string policy and native side placement. It never attaches an invented detected string to actual MIDI/history. Numeric estimates are prefixed with **~** (for example **~12**) and titled as inferred on the expected string. Geometry allows room for the prefix and full digits. Live estimates disappear on release and retained estimates remain after target completion; Wait and Realtime are supported. The fret-number and inference switches must both be on for Poly numbers. Staff and tab-circle visibility remain independent.

Single-note targets work because their sole pending written note is eligible immediately. Chords work when all but one required written note have already been accepted at the wrong attack. Multiple remaining notes, duplicate written unisons, wrong-first ambiguous chord attacks, unavailable/inconsistent score positions and inferred frets outside 0–36 remain omitted. There is still no nearest-pitch assignment or retrospective guessing. All actual pitch history and scoring survive toggling; Realtime accepted tones remain green, and corrected Wait errors can retain their existing optional inferred summary.

142 tests pass, including actual single-note/chord sessions to native fret geometry across four tab profiles and three scales, ~12 width/rendering, live release and retained estimates in both modes, invalid score mapping/ambiguity/repeat suppression, host visibility with Staff/circles off, and all prior Hex/scoring/transport checks. Browser/physical MIDI acceptance remains local. Apply this changed-files ZIP after the previous Poly update. Locally verify the new labels/grouping, toggle the single Staff control, then enable both tab fret switches and test one wrong single note and a chord with one correct tone before a wrong tone. Confirm ~ numbers disappear on release, return as retained history after correction, and remain hidden in ambiguous chord cases. No version/tag bump, deferred features or Piano Trainer edits.

## Poly correct-tone feedback and optional inference — 2026-10-10

User approved implementing confirmed-green Poly feedback and placing **Infer Poly mistake positions** with the Display feedback options. This supersedes all earlier whole-chord-red Poly summaries. Correct Poly pitches stay green on notation and their corresponding written tab frets by default, including completed Wait chords. Actual received wrong pitches remain in live/retained notation history and Practice review; no scoring or transport rule changes.

Inference defaults off and is a display-only preference for the page session. `poly-feedback.js` captures a candidate only when exactly one unhit/unmissed slot with exactly one written note ID remains at the wrong attack. Sessions attach `inferredNoteIds` to genuine wrong-pitch records irrespective of visibility, so toggling can review the same stored evidence without rescoring. Multiple pending pitches, duplicate written unisons, duplicate required attacks and out-of-window inputs do not invent an association. This is a remaining-note hypothesis, not proof of intended pitch or physical string. A wrong attack arriving before the other correct tones remains unassigned; later corrections do not retrospectively guess its intent.

When enabled, only the associated written note/fret gets an inferred red overlay. Live markers release independently. Wait preserves that one note's inferred error summary after completion, with clean tones green. Realtime accepted notes always stay green; pending/missing notes can carry an inferred red overlay, while ordinary misses still turn red after their deadline without requiring inference. Ambiguous cases retain actual pitch history but no guessed target circles. Tab inferred circles are dashed and SVG titles identify inference; notation uses existing filled target feedback. This increment does not derive guessed Poly wrong-fret numbers. Existing notation master and tab-circle switches independently hide their category; live/history notation switches still govern actual played-pitch noteheads, not target colors.

Validation: 139 tests pass, including unique/ambiguous attribution, release, repeats, default-off/toggle invariance, duplicate/unison handling, Wait Pause/new attempt, Realtime correction/miss behavior, host redraw/visibility, and native overlay geometry across five profiles and three scales. Hex per-string feedback remains covered. Browser/physical MIDI acceptance remains local. Apply this changed-files ZIP after the chord-feedback update. Test a dyad with correct first tone then wrong second tone, release/correction with inference off/on, wrong-first ambiguous input, a three-tone chord with several pending pitches, Realtime deadlines, and Pause/Resume. No version/tag bump, deferred features, Piano Trainer changes or menu restructuring.

## Hex chord completion by detected string — 2026-10-10

User confirmed live circles work and clarified completed chord behavior: a clean lower tone must remain green when the higher tone had mistakes. This supersedes earlier whole-chord-red rules for configured Hex input. Wait now retains each slot's written string and publishes completed error colors only for slots whose string has a received-wrong-pitch record. Realtime tab summaries use the same per-string rule; Realtime standard notation retains its existing hit/missed colors. Poly or unknown/invalid string metadata keeps the conservative whole-target summary. Errors on a detected string absent from the written target retain history/fret detail without accusing clean written tones. This is display attribution, not strict-position grading or an inferred intended pitch.

The measure 83 case was tested using both correct pitches on MIDI channel 4 in Wait and Realtime. Both are accepted, remain green, produce 100% accuracy and zero wrong-fret labels. This passed even against the previous version: there is no channel-mismatch rejection to remove. The supplied screenshot's retained fret 17 therefore cannot be explained by those two correct attacks alone; the original score/MIDI sequence is needed if it recurs. Do not erase genuine earlier wrong-pitch history just because all required tones were eventually satisfied. No special completion exception or scoring change was added.

131 tests pass. New regressions exercise measure 85's Bb dyad and measure 83's D dyad through normalized MIDI, Wait controller publication and Realtime finalization; three chord regressions fail against the prior update. Native tab geometry now verifies two green tones plus one red completed-error tone across four profiles and three scales. Browser/physical MIDI acceptance remains local. Apply this changed-files ZIP after the live-circles update. No version/tag bump, menu restructuring, deferred features or Piano Trainer changes.

## Live Hex circles and notation-toggle clarification — 2026-10-10

User reported delayed red tab outlines and apparently duplicate notation/history options. Source inspection confirmed that the notation switch is a master for all notation geometry, while history controls only retained actual-wrong-pitch noteheads. No duplicated rendering path was removed. Renamed the master to **Show all notation feedback**, and the two detail controls to **Notation: show held wrong pitches** / **Notation: show completed mistake history**, with explanatory help. IDs/state and defaults remain compatible. All remain in Display pending deferred menu cleanup.

`buildTabErrorTargets` now also projects active received-wrong records onto pending written frets on their configured Hex strings, in both modes. Already accepted chord tones remain green; a wrong pitch on a string with no pending written fret does not invent an expected-note association. The red circle is string feedback, not strict-position grading. It is independent of notation live/history and tab-fret switches, and clears independently on note-off. Completed targets retain the existing whole-target red summary. Realtime attribution follows the session's event IDs; current repeat occurrences suppress old written feedback. Poly live fret/circle inference stays deferred, with existing completed summaries unchanged.

127 automated tests pass (124 baseline plus three new regressions). Two active-circle regressions failed against the uploaded implementation before the fix. Native alphaTab integration exercises partial chord green/red/blue states, release, completion, four tab profiles and three scales without mutating native score frets. Existing transport, history, geometry and visibility checks pass. No Chromium executable is available here; physical Fishman/browser acceptance remains local. Apply the changed-files ZIP over the uploaded project, retaining relative paths. No version/tag change, deferred features, Piano Trainer changes, or menu restructuring.

## Side fret feedback and independent display switches — 2026-10-10

Live and retained Hex wrong-fret numbers now share the same position beside their detected string, with no connector lines or placement routing. The latest wrong fret per string remains after completion in Wait and Realtime. Double digits remain visible at 12px scaled with the score. Native score spacing and pitch grading are unchanged. Dense adjacent targets may overlap; users can hide fret details independently while keeping circles.

Display now groups three default-on switches: **Show notation feedback**, **Show tab feedback (circles)** and **Show tab feedback (frets)**. Each affects only its overlay category. Existing live/history notation controls remain. No Practice menu reorganization or string verification is introduced. 124 tests pass, including independent host visibility, pointer-free retained rendering and six-string side geometry at three scales.


## Remove mandatory string setup — 2026-10-10

User explicitly rejected the check-string button and its feedback gate. Removed its UI, runtime import/wiring, MIDI interception and verification state. Configured Hex channels now enable live/retained fret numbers immediately; **Show mistakes on tab** remains the display option. No verification flag, saved setup, checkbox or calibration is required or consulted. Existing channel-base mapping and score tuning/capo/transposition validation remain. Poly positional inference is still deferred. Native spacing stays restored. The old standalone setup helper/tests are inactive historical code; no browser module imports it.

124 tests pass, including normalized Hex MIDI → Wait live/retained geometry and Realtime feedback without verification. The user's Four On Six GP3 was imported and its first target exercised end-to-end: live and retained fret 12 both produced visible geometry without setup. This decision supersedes all earlier mandatory setup/verification requirements for tab feedback; optional future strict-position grading remains separate.


## Tab setup usability and native spacing correction — 2026-10-10

The user's Four On Six GP3 reproduced the spacing regression: native first-system notation-to-tab gap is 56 units; the prior 108-unit padding raised it to 164. Removed all custom staff padding. Retained markers now use at most two compact rows in native inter-staff space, trying neighboring horizontal placements with pointers before allowing overlap in extremely dense feedback. No empty six-row lane is reserved. Live two-digit visibility remains unchanged.

The guided-check button was disabled during active practice, preventing the user from reaching the required verification. It now stays enabled for a selected Hex device; clicking pauses via the existing Wait/Realtime pause path and starts the guide, preserving grading. Display shows a clear status when Hex selection or string verification is needed. Fret feedback still requires completed physical-string/channel verification; Poly is not guessed. Native rendering of the supplied song was inspected with live 16 and retained 12. 122 tests pass, including a running-practice setup-button regression. Physical MIDI setup/feedback acceptance remains local.


## Live/retained tab lanes and Realtime feedback — 2026-10-10

Latest user agreement supersedes the earlier disappearing-history and collision-omission rules. Live wrong frets are 12px, translucent-backed, directly on the detected string beside the target; no pointer, and no suppression for crowding or double digits. Retained detail is the last wrong fret per detected string/target in a six-row lane above the tab, with a thin string pointer. Native alphaTab display padding reserves the lane, increasing vertical score spacing. Retained collisions try another row; extreme density may overlap within the lane, a deliberate prototype limitation requiring local acceptance. Native black frets remain unchanged; live overlap is temporary and intentional.

`string-setup.js` replaces the manual checkbox with a guided **Check string setup** action, low-to-high channel checks, and browser-storage verification keyed by MIDI device ID/base channel. The Display **Show mistakes on tab** switch defaults on and controls live/retained numbers independently of string setup and notation-history visibility. Setup must be run paused; its attacks do not grade, while releases still clear prior live errors. Saved configurations can be restored; recheck after external hardware-routing changes.

`RealtimeSession` now stores target-attributed received-wrong pitch/channel/string records, independently released live markers and finalized history. `practice-engine.js` publishes them and handles releases while paused. Existing timing attribution, accuracy and notation correct/missed colors remain unchanged. Finalized Realtime wrong-pitch targets now retain a red tab outline, even with detail hidden, so errors remain marked in place. Duplicate required tones/out-of-time attacks do not fabricate wrong-fret positions; Poly string inference and strict-position grading remain deferred. Wrong-pitch notation and Practice review now consume both modes' histories. `tab-feedback.js` owns occurrence-aware latest-per-string projection and geometry; the alphaTab host owns SVG badges/pointers and native padding. All feedback follows score scale. See STAGE-8-TAB.md for behavior/acceptance. 121 tests pass; native SVG visual checks completed; physical MIDI testing remains local.


## Temporary Hex tab detail — 2026-10-10

`tab-feedback.js` implements display-only Wait wrong-fret markers. MIDI settings now include a manually confirmed **String mapping checked** checkbox. It defaults off, is not persisted, and clears on input-device, input-mode, or base-channel changes. Verify every physical string using MIDI Debug before enabling; configured channels or MPE alone are not verification.

The adapter accepts only six-string non-percussion tuning, valid capo/sounding transposition, and expected notes whose MIDI agrees with their written fret. It derives one latest active wrong fret per detected string (0–36), using occurrence-specific live records. Native alphaTab reverses string numbering relative to trainer events; geometry converts explicitly. It prefers the expected fret on that string as the horizontal anchor, otherwise the target column, and projects onto the detected string's native tab line. A small red number with a white background sits to the right; original black frets remain unchanged. Native fret bounds, bar edges, inter-string spacing and badge collisions gate placement; crowded/unsupported cases omit the badge. No retained wrong-fret list is painted.

Release updates the live markers independently; completion removes them and preserves existing red/green expected-target outlines. Existing live-errors and score-feedback visibility controls apply. Pause/Resume, grading, full pitch history, Poly behavior and Piano Trainer are unchanged. This increment is Wait-only, not Realtime wrong-note attribution or strict-position grading. Poly inference remains deferred; a future experiment may start with ±1 fret and require a unique remaining assignment, but must not treat inference as detected position.

Validation: 110 automated tests; native tab geometry across Default/ScoreTab/Tab/TabMixed and zoom, all six detected-string lines, capo/transposition, latest-active selection, release/completion gates and collision omission. Native SVG visual check confirms expected black frets remain readable. Physical MIDI and Chrome local acceptance remain required; see STAGE-8-TAB.md.


Use TODO.md for current status and priorities, ARCHITECTURE.md for module boundaries, and STAGE-1 through STAGE-8 for implementation and validation details. Update these files in future packages so project decisions survive a new chat.

## 2026-10-10 — Keep every mistake in its target cursor column

User screenshot showed wrong pitches from the second target spread left across the correctly played first target. The prior collision-avoidance columns made target ownership unclear. User prefers vertical overlap within the original cursor space. Removed all sideways collision offsets: every wrong notehead uses its target anchor's horizontal center, with accidentals at one fixed adjacent position. Ledger lines remain centered at that same target. Live and retained feedback use the same rule; repeated identical pitches still share one dot and full attack details remain in Practice.

Same-line enharmonic mistakes and their accidentals can overlap; this is an explicit readability tradeoff chosen to preserve target identity, not a reason to shift markers to nearby beats. Filled expected-note feedback, tab outlines, spelling, grading and transport behavior are unchanged. 105 tests pass, including assertions for all notehead/accidental horizontal positions and retained errors at a second target. Local dense-cluster acceptance remains pending.

## 2026-10-10 — Notation feedback: played-pitch noteheads and explicit accidentals

User approved a notation-first visual increment based on Piano Trainer screenshots. Replace the on-score wrong-pitch text with separate red noteheads at the played pitch's actual staff line/space, horizontally anchored to the target. Keep live held notes disappearing on release and retained mistakes reappearing on target completion. Color expected standard-notation noteheads with filled green/red overlays instead of rectangular outlines; keep blue current-target guidance and original tab outlines. Completed Wait targets with any received wrong pitch remain red even when finally solved correctly.

The user delegated accidental presentation. Decision: explicit accidentals, including naturals, on these supplemental feedback notes, even when present in the key signature. This avoids reliance on the key/earlier score accidentals without changing native notation or accidental state. Spelling prefers tones supplied by the local bar's key signature, then its sharp/flat direction (Bb in Bb major, A# in a sharp key). MIDI cannot uniquely determine enharmonic intent. No Poly string/fret inference or new Hex tab markers were added.

`notation-feedback.js` owns pure spelling/projection and native-bounds overlay geometry. The host passes the current engraving metrics/zoom and renders SVG ellipses, vector accidentals and ledger lines without modifying the score. Staff projection follows the bundled native five-line treble/bass/alto/tenor conventions, beat/clef ottava and display transposition. It is verified against already-rendered original noteheads; unsupported or inconsistent geometry omits wrong dots instead of guessing. Same-line/adjacent mistakes use compact leftward columns, one dot per distinct pitch, while the detailed MIDI attack history remains complete in Practice.

105 tests pass. Native reference-note comparisons cover 60 clef/key/zoom combinations, sounding/display transposition, capo and octave marks; prior lifecycle, transport, loop and history tests remain passing. Host redraw/toggle tests now assert notehead/accidental groups and preserved tab outlines. Native SVG visual QA was rendered to PNG and inspected. A Chromium executable was unavailable, so actual Chrome/worker/physical MIDI acceptance remains local. See STAGE-8-NOTATION.md. All transport/reset/Pause guards and New attempt here behavior are preserved.

## 2026-10-10 — Realtime Pause protection without predicted beats

User reported Realtime still clears on Pause after the first follow-up. That fix relied on guessing the API's current cursor beat from the host's last received tick. Those can differ because worker position delivery and native cursor rendering are asynchronous. Added regression coverage invokes the actual bundled native Pause handler with a cursor beat different from the received position; it fails against the previous host. A second regression reproduces a queued non-seek backward position update clearing results while already paused; it fails against the previous engine.

Manual Pause now immediately freezes app-side grading and marks one pending native Pause seek, without guessing its destination. The acknowledgement reanchors without clearing results. Play, stopped events and deliberate score mouse-down clear unused protection, so a later user seek is not swallowed. Non-seek backward updates while paused reanchor without starting a new attempt; explicit seeks and backward playback while running retain reset semantics. Native alphaTab cursor/audio behavior is unchanged. New attempt here remains available and Play/Resume remains retention-preserving.

99 tests pass, with both new regression scenarios demonstrated failing against the previous implementation and passing now. Tests also cover native synchronous and worker-style Pause delivery, intentional score clicks after a pause without a snap, Reset, completion/replay and all existing Wait/new-attempt behavior. No browser/physical-MIDI validation has been performed here; this correction still needs user acceptance with the original failing setup. Deliver only the eight files changed since New attempt here, including the updated project notes.

## 2026-10-10 — New attempt at current position

User agreed to preserve Play/Resume retention and add an explicit **New attempt here** action in Practice. It clears grading, outlines, and Wait live/retained/pass history without moving the cursor or changing running/paused state. Wait retains the active gate (including an outstanding cursor acknowledgement), clears partial chord hits/retries and resets its Together clock; prior targets are skipped for this new attempt. Realtime rebuilds results at the current tick and reanchors its clock, so it can continue immediately when already playing. Existing reset/seek/loop behavior and score formulas remain unchanged. At a completed/end position the action clears the summary in place; Play still follows the existing completed replay behavior.

`attempt-controls.js` owns the button wiring/readiness only; bootstrap routes the intent and clears stale held MIDI display; the engine/controller own the session reset. The action is disabled until the native player and practice targets are ready. 98 tests pass, including 4 new tests for paused partial Together chords, clearing previous loop-pass review, in-flight gate preservation, Realtime running/paused continuation, and button readiness. Local browser/MIDI acceptance is still required. Deliver only this update's changed/new files and a git commit description.

## 2026-10-10 — Realtime Pause beat-snap correction

User confirmed Wait retains its percentage but reported Realtime still clears on Pause. The bundled full AlphaTabApi `_onPlayerStateChanged` seeks to the current beat start for a non-stopped Paused event. This can move backward from mid-beat and was absent from the earlier synth-only test. The host now identifies the expected one-shot Pause seek using the rendered tracks and native tick lookup, marks it `isPauseSnap`, and keeps input paused. The engine reanchors the clock/cursor without clearing results, percentage, or note states. Native beat snapping is preserved; deliberate seeks, Reset, loop rewinds and completed replay retain their reset rules. No UI or scoring formula changes.

94 tests pass. The host regression invokes the bundled API's actual Pause handler mid-beat with a mixed 50% score and covers both synchronous seek-before-state and worker-style state-before-seek delivery. Engine regression verifies retained mixed results, ignored paused attacks, Resume and subsequent explicit seek reset. Browser/physical MIDI acceptance remains pending: pause mid-beat several times in Realtime, including within a loop, resume, and confirm Reset clears the score. Deliver only files changed since the Stage 8 ZIP, with a git commit description.

## 2026-10-10 — Stage 8 retention and first Wait feedback increments

Inspected the bundled native synthesizer: ordinary Pause changes player state without seeking; no failing ordinary Pause sequence was reproduced by the baseline tests. The prior engine nevertheless reset on every `isSeek` notification. Stage 8 preserves unchanged-position seek acknowledgements through Pause/Resume, while actual seeks/loop rewinds still reset. A native integration test also exposed/covered Finished → automatic rewind → Paused; the final summary now survives that rewind until replay. No claim is made that all hardware causes of the user's original report have been reproduced.

Wait now stores received wrong pitches by event occurrence, retains them through completion/expiry/Pause, and uses one completed-with-errors outcome for every note in an error chord. Original score/tab content is untouched. Live errors release independently by channel/pitch, including while paused, and clear on completion. Current/latest occurrences own written-score overlays; previous loop passes retain review history while new pass scoring stays fresh.

First notation increment uses red actual pitch-name/MIDI text at native standard-notation target bounds, live while held and retained after completion. Display can hide live labels or history independently. Practice lists completed mistakes by pass/measure/occurrence/target. Precise staff notehead glyphs and verified-Hex temporary fret labels remain explicit next increments: do not guess glyph y from unlaid-out accidental-helper values or equate configured channels/MPE with verified physical strings. The latest TODO specification is still the final intended behavior.

Percentage formulas are unchanged. Duplicate attacks of an already-collected required pitch retain the previous wrong-attack penalty, but are not received-wrong pitches and do not enter pitch history or turn solved targets red. Together timeouts remain retries without wrong/missed penalties. This distinction is documented rather than silently changing scoring.

93 tests pass, including native synth transport integration and native SVG bounds across supported profiles/zoom, host redraw/visibility, independent releases, chords, retries, resets and occurrence/pass isolation. Browser alignment and physical MIDI remain pending; see STAGE-8.md for local checks and limits. Deferred features and Piano Trainer are untouched.

## 2026-10-08 — Stage 7 Wait chord options

The deferred Together / Collect notes option is implemented for Wait. Collect remains the default for continuity. Together starts a real-millisecond window on the first correct chord attack, default 200 ms and configurable 50–1000 ms. Expiry clears provisional hits and increments one retry, without wrong/missed penalties. A late pitch may start the next attempt. Wrong pitches retain their normal penalty and do not start/extend the window.

Pause excludes elapsed paused time and ignores input, preserving an in-window partial chord. Single-note targets remain immediate. Loop/session resets preserve selected settings but clear attempt state. Realtime retains its prior 60 ms chord grouping and timing windows. Preferences remain page-session only.

79 automated tests pass, including strict window boundaries, idle expiry, retry scoring, unisons, multiple channels, pause, loop/settings reset, and form validation. Keyboard/guitar browser testing remains pending.

## 2026-10-08 — Stage 6 user check and marker recommendation

User confirmed blue/green feedback while testing with a MIDI piano. This confirms those colors work locally, not complete fretboard/hex/resize validation. Recommendation: keep outlines for tabs to preserve fret-number readability; consider Piano Trainer-style dots on standard notation later. Logged in TODO; no marker-style change is included in Stage 7.

## 2026-10-08 — Stage 6 visual feedback implemented

Native alphaTab note bounds (core.includeNoteBounds) are used for blue current-target, green accepted, and red dashed missed-note outlines over staff/tab notation. Original renderer elements are not recolored or rewritten. Overlays are non-interactive and rebuilt after native post-render completion. Current repeat occurrences override old results on shared written notes.

Display now exposes notation feedback, virtual fretboard, and left-handed orientation toggles. Six-string fretboard targets use scored string/fret; played markers show possible pitch positions for single-channel input or configured channel-derived string positions for hex. The selected staff's tuning, capo, and pitch transposition are used. Exact-position grading remains deferred.

Stage 5 tempo/loop behavior was user-confirmed before this stage. The deferred Tempo/Loop menu refinement remains in TODO.md. Stage 6 has 66 passing tests, including actual alphaTab note IDs/tuning/repeats and scaled native bounds, mocked overlay redraw/toggle behavior, grading resets, and fretboard DOM output. Actual Chrome alignment/scroll/resize and physical MIDI visual testing are pending.

## 2026-10-08 — Stage 5 implemented, local validation pending

Tempo now sets a 25–200% multiplier on native alphaTab playback speed, preserving score tempo changes. Loop selects inclusive start/end measure occurrences in generated playback order. Applying changes pauses practice and resets results.

Realtime repeats the native tick range and grades only attacks in that range. Wait immediately wraps its scoped target list, with native accompaniment still paused. Each pass has fresh grading; no cumulative session score is implemented. Loading a new score clears the selected loop. Speed remains a session setting; persistence across page reloads is deferred.

56 tests pass, including bundled synthesizer half-speed looping with future attacks excluded, Realtime scoped grading/reset, Wait wraparound, host setting restoration, and form validation. Chrome UI/audio and physical MIDI validation are pending. The chord-timing option remains deferred.

## 2026-10-08 — Wait Mode correction validated

The initial Stage 4 transport played each interval between solved targets. The user observed repeated-note attempts and backing-track catch-up. The correction removes timed playback between targets, keeps accompaniment paused, and accepts attacks before the native cursor seek acknowledgement.

User feedback: corrected Wait Mode works. Correct chord pitches can be collected with a break between them. This is the implemented behavior, not a duration requirement.

47 automated tests passed in the corrected package, including native synthesizer cursor stepping without Play, chord collection, long notes/gaps, seek acknowledgement, and pause/reset. User confirmation is a local functional check, not complete coverage of every score, hardware mode, or browser condition.

## 2026-10-08 — Chord timing recommendation, deferred

Recommendation: retain the stable Collect notes behavior for now; add a Together / Collect notes practice setting later. Together should use a forgiving attack window suitable for guitar strums, initially proposed at about 200 ms and adjustable after testing. Exact simultaneity is not the desired rule.

The supplied PianoApp ZIP uses per-note `hit` flags and advances when all expected notes are hit. Note-off does not clear those flags. The current GitHub code could not be retrieved, so this comparison applies only to that supplied ZIP.

This note records a recommendation for later development. No chord timing option has been implemented. See TODO.md for proposed behavior and unresolved scoring choices.
## Bulk library management — 2026-10-14

Started from clean Git. Read PianoApp/js/scores-ui.js as a reference without editing Piano Trainer. Added independent folder/score Manage modes with native checkboxes, counts, Select All/Deselect All and Done. Score selections clear on search/folder navigation; system folders remain navigation-only. Ordinary rows retain three-dot menus. Folder removal keeps Guitar Trainer's existing Unfiled behavior; bulk score deletion leaves the loaded score, original disk files and sync profiles intact. Dialogs confirm removals and select move destinations; one IndexedDB transaction applies each bulk action. Temporary UI selections do not use localStorage.

Validation: 205 Node tests pass, including bulk move metadata/byte preservation, invalid destination rejection, unselected-record retention and folder removal preserving scores. Changed JavaScript syntax checks pass. Live Server layout, keyboard and real IndexedDB UI acceptance remain pending; no browser or physical MIDI acceptance claimed.


## Long-score clipped audio — 2026-11-13

Read the three supplied Arirang GPX/GP/XML exports without copying them into fixtures or library storage. Reversing the registered patches in an ignored investigation folder reconstructed pristine alphaTab 1.8.4 with both recorded upstream SHA-256 hashes. Pristine and patched classic readers generated identical normalized note commands and remaining MIDI events for each supplied file (2,924 GPX/GP notes; 2,957 XML notes). The issue reproduced in isolated installed Chrome as audio-buffer starvation. A five-second CPU profile identified repeated full-score record searches in Realtime feedback history and future-target held-note checks, rather than altered vendor note timing. The initial GPX replay advanced only 1.877 seconds in five wall seconds, with 1,186 empty worklet blocks. Indexed record lookup and bounded settlement removed that bottleneck; browser-frame visual coalescing provides further room for native audio delivery while retaining every grading update. Private evidence stays in ignored dist/arirang-investigation. The original 160-bar regression and all three supplied exports cover opening and late-score playback; audible/browser/Fishman acceptance remains an owner check.

Validation: all 563 Node tests and changed-module syntax checks pass. The new original long-score runner fails against the pre-fix Realtime module (1.109 seconds advanced in 4.060 wall seconds; 1,109 empty versus 384 filled blocks). With the final fix, both synthetic checkpoints and all six supplied-file checkpoints have zero steady-playback empty blocks and essentially real-time clock progress. No version bump, vendor replacement or private Lesson Bridge edit. Existing pending vendor work is preserved separately.

Final isolated Chrome checks also pass Realtime written windows/late chord feedback in Poly and Hex, sync-practice/editor transitions and recording seeks, full-recording intro/outro/loop/Pause/Resume, and fast-Pause cancellation. These use synthetic MIDI/media and do not establish audible or physical Fishman acceptance.
