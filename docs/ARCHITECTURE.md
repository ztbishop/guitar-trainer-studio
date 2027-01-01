# Guitar Trainer Studio architecture

## Wait recovery after a missed muted stroke

Only WaitController arms `wait-rake-recovery.js` when `recoverMissedRake` is enabled. Require two clean repetitions, a multi-note X and the same plain four- to six-pitch chord on adjacent equal score steps. The observed interval between the two strums sets the pace (100 to 400 ms, 30% tolerance). Each released key must still belong to the previous chord, including any verified refresh. Hex checks strings and Poly checks pitches. Require all releases within 65 ms, a quiet gap on each side and a new stroke on the next step. Pauses and practice breaks clear evidence.

Only that candidate queues MIDI in timestamp order. The full chord must attack within 80 ms (or a shorter Together window) and stay through 100 ms. A release of an expected pitch or buffer overflow falls back to normal X processing. The next input or existing 50 ms clock resolves the queue. A successful recovery records one `missed-rake` using the single-miss path, advances and sends the queued inputs through ordinary grading. Capture and fretboard follow the final decision. Realtime never uses this path.

## Chord confirmation near a beat boundary

Realtime keeps the existing exclusive endpoint for attacks and finalizes on its existing clock. At closing only, a grouped repeat of four or more notes can use up to 5 ms less than the normal 60 ms for checking ringing evidence. The full strum must fit, and speed converts the remaining score span to elapsed milliseconds. A stale clock more than one grouping interval late cannot rescue the chord. No added timer or MIDI queue.

The Realtime Poly wheel path preserves grouped, uncorrected chord keys under 25 cents of absolute deviation with a known bend range. A larger change discards evidence on the affected channel. Returning to center cannot restore it. The existing pitch, bend and slide handlers still receive the messages. When looking across an empty identical repeat in Poly, compare elapsed score time since the earlier chord's first hit with the midpoint between the two expected intervals. A burst closer to the missed repeat gets only its fresh hits.

In Wait Hex, grouping and the tracking filter can keep a bass return with the previous chord before X. Require a matching final attack on string 5 or 6 of a plain chord of at least four notes, key duration and release gap each at most 45 ms, return before 80 ms and within the configured window, and two other original pitches still active from the same 80 ms strum. No moving deadline. After X, a same-key repeat within 30 ms and a release gap of at most 15 ms can refresh a collected pitch without splitting the compact strum used by the one-missing-note rule. The missing pitch stays missed.

## Poly chord repeats and extra pitches

In both sessions, `supportedHeldTone` checks grouped plain repeats of four or more pitches. A compact off-target attack within 80 ms can coexist with verified ringing credit. The wrong pitch still counts unless a separate filter clears it. A neighboring pitch blocks the affected held note. An attack less than 100 ms after a fresh note of the last chord cannot borrow that chord. Fresh attacks stay immediately eligible. Poly still requires a fresh chord pitch and cannot bridge a written X.

`poly-chord-extras.js` implements the existing extra-string choice for grouped Poly. Only validated four- or five-note TAB shapes on six strings qualify. Check the staff tuning, capo, transposition, a single plausible unused string and two fresh chord tones within 60 ms of the pitch. Exclude ambiguous shapes, nearby one-fret mistakes and mixed parts. One missing pitch requires a release within 80 ms and stays missing. Wait can recognize a brush just after advancement without consuming a required next pitch. Decisions run on existing attack, release and settlement paths without a new timer. Feedback history records estimated strings separately in `polyExtraDecisions`. The display-only Poly fret estimate remains independent.

Poly now saves and applies `extraStringTolerance` through the same controls as Hex. Older named presets without that key leave it untouched. In Poly the control is disabled with grouping off. The retained value returns on re-enabling grouping. Hex channel rules are unchanged.

## Chords preset and device preferences

`tolerance-presets.js` supplies four held notes for Chords and a separate 50 ms brief filter for the selected MIDI input. Built-in and saved presets both return practice and MIDI changes to one Apply handler. Only Chords requires the enabled filter at exactly 50 ms. General and Soloing disable it and ignore its remembered duration. Offline matching and Apply skip the filter, while the comparison still displays its value.

The Fishman Hex Wait profile inherits practice defaults only. Changing profiles leaves the device filter alone. Valid saved choices take precedence, including the older `multiple` spelling for Two. A previous profile can now show Custom without any storage change. Named presets remain independent snapshots.

## MIDI tolerance help and availability

Practice and Presets display `pitchSettlingMs` and `filterHexSemitones` consecutively. These controls keep their existing keys and independent timing. `filterHexSpikes` follows them as a separate switch.

`initSlideControls` separates Slide guitar mode changes from display events. A disabled slide mode still maps to `standard` and a hidden slide gauge to `off` in the current fretted or bottleneck preference. Optional `slideChoices` holds validated dropdown values for re-enabling them. These values are outside grading and presets. Both gauge switches refresh display controls immediately. Placement and opacity remain in `gts.pitchDisplay`.

The checkbox and dropdown pairs use the existing grading fields. Unchecked maps to `off` for held notes and extra strings and to zero for pitch settling. `createToleranceProfiles` keeps validated `inactiveChoices` separately in each practice profile for display and re-enabling. This metadata stays out of the grader, preset matching and named presets. The brief filter retains its existing per-input switch and duration. Its dropdown includes a saved integer between 5 ms steps when needed.

The descriptions in `index.html` remain attached to the controls by `aria-describedby`. `tolerance-help.js` reads those descriptions on demand, including the current held-note example and the brief filter’s availability hint. Practice and Presets share a single popup inside the active surface. Help buttons stay outside the control labels, remain usable for disabled settings and never dispatch a preference change.

`applicableValue` still determines which preset values participate in matching and application. The comparison displays unavailable rows in gray, including validated values from a saved preset. An absent saved field shows a dash. The per-input duration stays visible and is editable only with brief filtering enabled on a selected input. The Hex retrigger switch remains `filterHexSpikes`.

## Realtime synth timing and corrected chord tones

- `practice-engine.js` keeps native position, seek and speed handling authoritative. `SynthPracticeClock` starts guarding projections after two nearby moving synth reports. It caps the input and expiry timer estimates at 40 real ms past the latest report, scaled once for speed. Ordered MIDI estimates cannot fall back behind an earlier input during recovery. A genuinely earlier timestamp can still be evaluated earlier. A timer cannot raise that floor. Latency is applied downstream once. Pause, seek, speed and session changes clear the guard. Media Sync uses its own clock. No extra wait or timer runs on a pick.
- Opt-in reports store at most 64 timing samples plus totals in `synthClock`. A 50 ms interval or difference between elapsed time and speed-adjusted progress triggers a sample. The sample includes the tick, relative callback time and preceding message count. `synthTiming` on an adjusted input preserves the original and applied score estimates before latency correction. These are playback and browser observations, without an independent measurement of audible output.
- In grouped Realtime Hex, a charge on one required string no longer disqualifies the other independently held strings when a fresh attack corrected that same string and is still sounding in this burst. The wrong pitch remains subject to the selected filters. Duplicates and unrelated errors still block support. `tab-feedback.js` leaves a correct Realtime chord fret clear when the window closes. The separate wrong fret and staff pitch use the existing feedback switches.
- A compact multi-string X may have one remaining key when an ignored string of the following plain chord arrives. Require a gap of at least 100 ms, a lead within 60 ms of the next chord, four or more pitches and a release followed by an exact re-pick of that last key within 30 ms of the lead. Only the ignored lead may still be down. The re-pick and subsequent notes use ordinary grading in the open window. A release alone cannot satisfy an X or start the chord.
- Existing grouped Hex spike filtering checks for a stronger bass re-key on a fully supported repeat with a synchronized short inner-string pulse. A fleeting bass pitch on an upper string can yield to the real bass only after its release, the stronger correct upper pitch and the actual stronger bass inside one strum. A very soft first bass attack can exceed 30 ms only inside the existing 45 ms total, with a gap of at most 15 ms, a fourfold velocity increase and two corroborating attacks. These checks use true channel evidence, never Poly display guesses. [Replay checks and limitations](DEV-NOTES.md#trigger-replays-and-playback-interruptions)

## MIDI input restoration and Connect startup

`midi-device-preferences.js` validates up to 64 version 1 profiles under `gts.midiDevices`. It matches the port ID with normalized name and manufacturer. A changed ID can migrate on reconnect or manual selection if a single saved profile and a single connected port share that identity. Recycled IDs with different labels keep separate profiles. A new input inherits the most recently used brief filter and duration. Routing, latency and pitch range stay device-specific. General practice preferences and Fishman Hex Wait remain separate.

Settings uses a native disclosure for pitch-bend help. The selected range scales incoming pitch-bend values in the pitch interpreter and gauges. The MIDI source controls when it sends a separate Note On, including TriplePlay Trigger’s semitone retriggers. Input latency compensates the Realtime clock and has its longer help under Device settings help.

Only the initial inventory can select a single musical Fishman Connect or TriplePlay Connect as a fallback, excluding control and secondary ports. This applies on first use or if an old Connect preference cannot be resolved. New Connect selections through this fallback use Hex descending from channel 6. A known device keeps its saved settings. An explicit None, another preferred input even if offline, or multiple candidate ports block the fallback. Later inventory changes only restore the preferred device. The router attaches listeners after restoration. This updates the [original device preference rules](#midi-device-preferences--2026-10-16).

## Comping evidence in Poly and Hex

The [comping replay checks](DEV-NOTES.md#comping-with-step-and-trigger) cover four changes. They use existing tolerance choices, separate attack and held evidence, and the existing session clock.

- **Wait before X.** In either chord mode, grouping plus Count ringing notes before X with at least Two held notes permits two fresh pitches and one uninterrupted ringing pitch, or three fresh pitches, on a clean four-note repeat. Both Poly and Hex use `cleanRepeatBeforeRake` in `wait-chord-gesture.js`. The previous identical chord must be complete. The new attacks must fall within 80 ms and remain active for at least 80 ms. Hex also checks their distinct channels and written strings. Partial completion waits for the existing chord window, records one miss and leaves the following X untouched. A real fourth pitch or full verified support has priority.
- **Realtime on release.** The clock and the release path share `RealtimeSession.checkHeld`. A Note Off that actually clears a brief error can reconsider just that open chord after key cleanup. Use the pause-adjusted input time and the playback position at the message, with latency applied once. Direct session callers can derive the position from the previous corrected attack and speed. A disabled playback position, pause or closed record prevents reconsideration. No transport advance or new timer runs on release. Poly and Hex both enforce the original settling deadline and the total ringing allowance across repeated checks.
- **Partial Hex repeat.** `ringing-repeat.js` snapshots four independently verified live keys on the first ignored string under the existing grouped All unwritten strings rule. Two nonadjacent extra attacks of velocity 40 or more must pass the normal stroke, timing and duration checks. Realtime can retain the two or three unchanged keys if the others emitted Note Off within 20 ms of the first attack and before the second. Released notes stay missed. No single extra string, inferred previous stroke or Wait gate can use this fallback.
- **Hex bass overlap.** With grouping and spike filtering, `hex-bass-onset.js` checks a plain four-to-six-note chord with a unique lowest note on string 5 or 6. A high signal must match another chord pitch at least nine semitones above it. The same channel must attack the written bass at velocity 40 or higher, with the high signal ending within 10 ms after the bass starts and 70 ms of its own onset. A single short interruption cannot extend that deadline. During the overlap between identical beats, the duplicate stays on the current compact stroke. Only confirmation removes its charge. A true upper-string attack keeps its timestamp even if it has already stopped. Without one, the upper slot still needs its own attack or normal held support.

For a short bass attack followed immediately by a one-fret error, the existing Hex retrigger evidence can also identify a return on the same channel. The brief filter must actually forgive that error within 5 ms of the return, all within 120 ms of the first pick. A second string must corroborate the original strum. If the return was alone in the early window of the next identical chord, it refreshes the previous source instead of starting a new stroke. A new strum still needs independent evidence. These two string-specific checks are unavailable on a shared Poly channel. No visual estimate supplies grading evidence.

## Wait chord duplicates

In Wait only, `markStrumReturns` checks grouped repeats of identical plain chords with at least three pitches and ringing enabled. The previous chord must have fresh attacks in one strum of at most 80 ms. A pitch released within 30 ms that returns within 15 ms of release and 40 ms of onset can join a different pitch returning within the ordinary 30 ms limit. Both returns must arrive within 20 ms of completing the prior chord. Each matches the previous pitch and channel, so shared-channel Poly needs no inferred string. Practice breaks stop this check.

The pitches still count individually. These returns alone cannot borrow held notes to complete the next chord. A full new chord still completes immediately. When a Together window ends with only these confirmed returns, clear them without charging a retry. The check runs on existing Wait inputs and deadlines. Realtime overrides `grade` and keeps its existing timing.

Both sessions share the [brief release evidence](#realtime-chord-retriggers) in `WaitSession`. A narrow wheel excursion can still end a ringing pitch. The separately observed release can identify a stronger return on that same string. An adjacent note can bridge the release only after the brief error filter actually forgave it. Another attack on that channel consumes the evidence. Clearing the input, pausing or starting over clears it.

While collecting a chord, Wait already ignores a pitch it has credited. Once the cursor moves, `waitChordRetrigger` checks only the completed chord and its immediate identical successor in grouped Hex with spike filtering and ringing enabled. Both must be plain chords. The next chord must still be empty for a confirmed interrupted attack to return to the previous chord. The same release, velocity and neighboring string checks as Realtime apply. This refreshes the previous ringing source without a new hit, retry or timer. One further rapid release and return can neither refresh it again nor turn a rapid hit into support for the whole chord. A fresh complete strum still advances immediately.

The [fifth-string simulation](DEV-NOTES.md#wait-duplicates-and-fifth-string-simulation) stays outside the app. Wait has no new rhythm estimator or polling loop. A single skipped string cannot advance a pitched chord in Wait.

## Recognizing a repeated Hex stroke

`ringing-repeat.js` can confirm the timing of one repeat when no new chord pitch arrived. It requires grouped six-string Hex, All unwritten strings, a held allowance of at least the chord size minus one and at least four distinct written pitches. Both targets must be the same plain shape with no written mutes, errors, skips or intervening break. Every pitch must have been attacked on the previous target in an 80 ms strum and remain active on its credited string, channel and onset. A stop, pitch change, pause or new attempt breaks that evidence. No inferred stroke can seed another.

- Retain at most three ignored attacks and flag overflow. Track raw releases separately from pitch tracking. The next stroke must begin 150–600 ms after the preceding chord's last pitch. Two nonadjacent extra strings need distinct channels, velocity at least 10, onsets within 60 ms and 30 ms of overlap.
- Wait One at a time can use a single interior pulse after a played multi-channel X and a full four-note chord. Require adjacent equally spaced score steps, four verified active attacks, and a matching skipped pitch and channel in the full chord (velocity ≥60 for 40–100 ms). Measure the player's interval from X to the previous pulse (180–400 ms). Require the repeat within 40 ms of that interval for velocity ≥40 lasting 40–100 ms, or within 20 ms for velocity 10–39 lasting 30–100 ms.
- The only three-signal exception needs the Hex tracking filter. Two faint (≤20) outer-string reports one semitone apart within 35 ms must precede a strong interior pulse within 60 ms. The second outer key must have released. Time the repeat from the interior pulse. In this case a clean matching chord before the full chord can also establish the rhythm. Neither outer signal alone supplies credit.
- Wait One at a time checks this pair after 90 ms and through 150 ms. Late matching pitches can replace their held credit through 150 ms. Together never uses this inference. Separately, `missingBeforeRake` allows grouped Hex Wait with Count ringing notes before X and at least Two to finish an identical four-note repeat after the normal window. Require three distinct fresh correct strings within 80 ms, each still active for at least 80 ms. A fourth pitch on the deadline takes priority. Charge one miss otherwise. The next X requires a separate attack.
- Realtime keeps the whole target window available for chord pitches. At closure the stroke normally must be 90–400 ms old and match the prior onset interval within 80 ms at playback speed. A single interior string normally needs the same raw pitch and channel on the previous full strum, within 20 ms of its span. Require velocities of at least 30 then 40, durations of 20–100 then 40–100 ms, 150 ms of separation after release and a repeat interval on that string within 40 ms of the written spacing.
- For four ringing notes, two pulses lasting 50–100 ms and a previous velocity ≥60 allow either a matching pitch at velocity ≥30 or one semitone of drift at velocity ≥40 on the skipped string. When a written pitch releases just after the beat ends, check a single already released pulse before removing that key. Use the corrected window end and reject a clock more than 60 ms late. Leave finalization to the next normal update.
- For a four-note repeat only, `followsRake` checks three equally spaced targets in Realtime. Require a played multi-string X within 80 ms, then a clean complete chord after at least 150 ms of quiet, then the identical shape. The same interior string must register on both chord strokes, with no more than one semitone of variation. Require an earlier key at velocity 40 or higher lasting 40–100 ms and released at least 150 ms earlier. The new key must reach velocity 10 and last 40 ms. Both spacings and the full interval from X must each be within 40 ms of the score at playback speed. Require 60 ms before the window closes and an age of 60–400 ms at settlement. Only this case carries `timedFromRake`. There is no lookahead, inferred X, extra timer or change to Wait.
- History and the MIDI report keep the pitches as held support and identify the timing evidence with `ringingStroke`. This is an inference. An intentional extra-string brush with identical timing is indistinguishable. Choosing Skipped strings only prevents this kind of credit.

## Held notes on larger chords and after a mute

`practice-menu.js` uses the saved allowance to show the minimum number of notes to strike again on four-note and six-note chords. The examples refresh on a selection, preset or profile change. Wait also explains the existing exception for Two before X. This display reads `heldNoteLimit` without writing preferences or changing the session.

The stored held-note choices now include Four and Five. `held-note-tolerance.js` shares the limits and validation across grading, practice preferences, the Fishman Wait profile and named presets. The existing Two default, explicit saved choices, built-in recipes and pre-X exception for Two remain unchanged. Every repeat needs a fresh chord pitch except for the [verified Hex stroke](#recognizing-a-repeated-hex-stroke). When the number of verified candidates exceeds the allowance, the trainer does not arbitrarily choose which strings to mark green.

With grouping and held credit enabled, Hex compares the two plain chords on either side of a single played X. The pitches and written strings must match. A previously credited string can stay active or be struck again at the same pitch and position during the first 80 ms of the mute. The key must still be held when checked. The next chord needs a separate fresh attack at least 100 ms after the first X attack and 60 ms after its last string. No credit crosses a skipped or missed X, a break, a change of shape or two successive mutes. This check supplies ringing evidence only. It cannot satisfy X itself or grade an extra string as a required pitch. Wait gives full verified support priority over the existing partial-after-X fallback. Poly keeps the existing mute boundary.

## Realtime repeats and synth metronome

- In both modes `WaitSession.rememberHeldNote` flags grouped plain Hex chords when held credit is enabled. An ordinary wheel update keeps its original onset only while the raw key plus the configured bend offset stays strictly within half a semitone of the credited pitch. This also checks a return to center after a corrected onset. A pitch change or Note Off removes the evidence. Wheel movement alone cannot recreate it. The pitch-settling criteria for a fresh attack are unchanged.
- **Group notes from the same strum** keeps the existing `groupChordStrums` setting. Realtime with Two or Three held notes can trace a still-active pitch across one empty repeat of the identical plain chord. The empty beat keeps all its misses. A wrong attack on that intervening beat, a practice break, a skipped target, X or a changed shape blocks this lookup. A fresh credited pitch on the current beat and the original live MIDI key are still required.
- On a grouped Hex repeat, an incorrect pitch on a required string with a missing target leaves that miss and the wrong note intact. The other channels can supply independently verified held pitches. An unrelated extra note still blocks support. Wait rules and Poly pitch matching are unchanged.
- A Realtime timer tick can pass both the 60 ms held-note decision and the written boundary. The burst records its latency-adjusted score time. Check a still-active source on that tick only when the full settling interval fit inside the window, the record is still open and both clock checks are within their 60 ms limits. Attack selection and finalization deadlines stay unchanged.
- `alphatab-host.js` multiplies the native Realtime synth metronome level by 2.5 for Standard or 5 for High quality. The selected bank is rechecked after changes and fallback. The existing 0–100% control and preferences stay unchanged. Count-in, Wait and recording clocks use their original sample gain. See [the sound bank checks](ALPHATAB-UPGRADES.md#qualifying-19-and-later-releases).

## Grouped strums and saved presets

All three built-in recipes set `groupChordStrums` on. The separate saved held-note limit remains authoritative. The practice profile, active Fishman Hex Wait profile and MIDI report carry the switch. Low-level session callers can omit it to reproduce legacy captures. No normalizer, transport, display or playback clock changes are required.

- `wait-chord-gesture.js` checks consecutive identical plain chord shapes. It excludes mixed parts, ornaments, unisons, skipped events, breaks and X. Each borrowed pitch needs its own credited source still active at the original onset, with a separate channel from the fresh attacks in Hex. A previously incomplete chord can supply verified pitches. Realtime can keep a verified subset within the selected limit. Wait still needs a full set for full credit. The two special partial X options retain their own deadlines.
- For a clean four-or-more-note Wait repeat in One at a time with Two or Three, a burst spanning up to 80 ms can settle at the later of 90 ms from its start and 30 ms from its last note. The next existing input or timer checks the decision. An exact-boundary input gets first chance. Through 150 ms from the start, capped by the collection deadline, a late matching attack can replace held evidence on the previous stroke once. Together uses its saved window.
- In an overlap of consecutive identical chords, Realtime recognizes a new stroke within 60 ms before the next onset after at least 100 ms of quiet and more than 120 ms from the prior burst start. Nearby messages follow its target within 80 ms of the first message. Existing windows still close at their written boundary. A close re-pluck can replace held credit or confirm a same-string retrigger on the current beat. With Hex spike filtering, a faint tail at the X boundary is limited to velocity 20, 120 ms from the start and 80 ms since the last string. Realtime additionally requires an unwritten string from a multi-note stroke.
- The Hex retrigger rule below also accepts two maximum-velocity signals when grouped, with the first lasting at most 15 ms and a gap of at most 10 ms. An independently credited neighboring string can confirm a short re-key up to 60 ms later if the re-key is still active. The penalty stays unless confirmed. A measured onset correction can resolve a range-filtered Realtime pitch on its own string, or move a temporary chord-tone assignment within 20 ms to an unfilled written pitch within 0.10 semitone. Pitch settling must be enabled.
- `saved-tolerance-presets.js` keeps a separate versioned list under `gts.savedTolerancePresets`. It validates names and known option values, skips unavailable or missing fields and refuses to overwrite unreadable or unsupported formats. Library exports and imports never touch this key. `saved-tolerance-menu.js` previews the selected recipe alongside the frozen built-ins. Only applying an actual difference invokes the practice reset and preference writer. An active brief filter includes its duration on the selected input. Feedback, latency, slides and bends remain separate.

## Realtime chord retriggers

With **Filter confirmed tracking spikes** enabled, Realtime Hex checks for a released chord tone reported twice on one channel. The filter needs a unique credited pitch on the same written string and channel, a gap of at most 30 ms and a stronger exact pitch within 45 ms of the original attack. With grouping off, the first note must release within 20 ms and a corrected first onset must be within 0.10 semitone. With grouping on these limits are 30 ms and 0.125 semitone. Wheel movement below half a semitone between release and replacement preserves the short release. Mixed parts, grace groups, trills, vibrato, bends and ambiguous unisons are excluded.

During overlapping identical grouped chords, a candidate within the current 80 ms stroke stays on the current beat so its duplicate cannot pull the rest of the strum forward. Another credited pitch on a different channel must confirm it within 60 ms, including when that string arrives later. Until then the duplicate remains chargeable. A separate early strum keeps its ordinary window.

In grouped Hex Realtime, `retriggerKeys` keeps physical release evidence separate from held credit. A wheel excursion from 0.50 to under 0.55 semitone still ends ringing support. An exact key released within 20 ms can be paired with a stronger re-key once the wheel is back under half a semitone. A second case retains the earlier release across one adjacent pitch lasting at most 5 ms. The brief filter must actually have forgiven that note. Gaps on either side must be at most 10 ms and the replacement must exceed both velocities. Both paths require the usual corroboration and timing checks. New input on that channel, pauses and resets clear pending evidence.

While recording, `midi-router.js` counts positive-velocity Note Ons at the selected Web MIDI listener before normalization. On export, `midi-capture.js` compares the 16 channel counters with logged attacks before grading. The additive `inputSummary` includes channel filtering, held duplicate counts and timing percentiles. Handler timing ends at outcome entry, before feedback copying. Neither clock measures the converter or transit before the browser timestamp.

The session keeps the original hit and timing, refreshes its ringing source for Two or Three held notes and records `released-chord-retrigger` in the tracking history. The second attack returns `ignored-collected-tone` for the existing fretboard and capture paths. It cannot start a chain. No timer was added. [Replay evidence](DEV-NOTES.md#realtime-chord-retriggers)

## Comping response

The fretboard reads its content size at first render and after resize. Without ResizeObserver it measures on each render. A change to the available size, string count, tuning, capo, fret range or orientation replaces the neck. Otherwise the viewport and SVG stay attached. Independent layers update alternate positions, context, targets (including compact fret numbers) and played rings. The panel observer watches viewport replacement and visibility, so feedback inside the SVG no longer triggers workspace sizing. MIDI processing remains synchronous and independent of painting.

For One at a time with Two or Three held notes and four or more pitch slots, `heldSettleAt` allows a clean repeated chord to finish at the later of 150 ms from the first attack or 60 ms from the last. A shorter saved window still applies. `supportedHeldTone` checks the same pitches, ringing sources and fresh evidence as before. Partial credit keeps the original deadline. A late string in the original window can still belong to the completed stroke. Together, the pitch correction timer and Realtime held timing are unchanged.

Realtime still gives a pending pitch to the current target. When the current chord is complete, a separate attack at least 100 real ms after the last attack can start an adjacent X up to 60 real ms early. Pending errors and a replacement for held credit take precedence. Subsequent notes in the same rake belong to X across its onset. The existing release rule handles X into the following chord. For a Hex chord change, an exact pitch on a previously omitted string can enter the next chord during early grace when the stroke is separate or already started. Practice breaks and skipped targets prevent both transfers. Pausing or resetting clears the attack evidence. [Checks and replay results](DEV-NOTES.md#comping-response)

## Browser cache across deployments

The main page and PDF + recording load `js/asset-revision.js` before their first module. Its import map uses the script URL to resolve paths under the site directory and applies its revision query to changed modules, including nested imports. The text TAB editor, importer, directions, review and repair modules share the revision so the available corrections match the editor instructions. Each module has one URL per document. Unchanged files and browser homr model storage remain reusable. See [publishing checks](PUBLISHING.md#development-and-the-live-site).

The Help & Guide panel uses [app-edition.js](../js/app-edition.js) to display **Web edition** and the active module revision under **Build details** on public hosts. On loopback, private networks and local hostnames, it reads the bundled `version.json` without blocking startup. Missing metadata leaves **Local edition**. Both download labels use the GitHub `/releases/latest` redirect. No startup request checks GitHub. Keep current release numbers out of player instructions.

## PDF repeat corrections

[PDF repeat corrections](../js/pdf-repeat-controls.js) use one-based positions in playback order and consecutive PDF box IDs. Each explicit range sets the offset from its last written measure for subsequent bars, so written jumps retain their direction and size. A passage absent from the PDF reduces the offset by its length. Out-of-range destinations have no highlight. The next explicit PDF assignment sets its own offset. Overlapping changes split existing ranges, preserving untouched portions.

The correction toolbar temporarily requests split view without changing the saved view or leaving measure marking. It previews the selected bars using alphaTab’s existing notation bounds and the PDF reader’s marked boxes. Layout changes refresh the preview. A PDF box click selects the start of a draft assignment without seeking. Only applied changes update the order.

The existing `mapping` array remains authoritative. Optional `corrections` records preserve the selected bounds in local storage, library entries and backups. On load, use them only if replay reproduces every saved destination. Otherwise group the differences as local overrides so old assignments stay intact until edited. The digital timeline, sound, grading and box coordinates are independent of these corrections. The standalone PDF + recording editor continues to use its own timing controls.

## Release distribution

`version.json` identifies the release. The browser and both local launchers serve the same static modules. [Text TAB sources](#saved-tab-sources) use the existing library with an updated schema. The companion PDF editor and PDF + recording share controls, but direct row splitting and joining belong to the companion editor. Its layout rules must respect the controls’ hidden state during recording setup and area selection.

## Native text TAB

`node tests/run-text-tab-offline.mjs` reads private manifests and verifies the hashes without network requests. The original 200 mixed inputs, 100 additional ClassTab sheets and 100 additional Ultimate Guitar sheets have separate result rows by source and batch. The new Ultimate Guitar folder is optional and joins the default replay only once its full manifest exists. Manual tuning trials and independent musical checks stay outside the automated import counts.

`restoreMargins` in `text-tab-rows.js` uses existing padding after a full set of recognized labels. A leading dash can become an opening bar on the parser copy when a complete group has matching dividers. The printed source and fret columns stay unchanged. Repeat preview recognizes the same margin at the start of a validated bar. `text-tab-directions.js` reads captioned repeat keys, bracketed rhythm guides and precisely bounded printed jumps. Adjustments point to the original text. A jump never activates a repeat automatically.

When every repair group is recommended, the editor tests the combined draft once. Only a successful whole-song exercise enables the collapsed Apply button. The same check and apply handler serve the expanded review. Optional choices start on Keep original and appear first. Cancel resets the suggestions. Source edits invalidate the trial and applying a draft keeps the original available for immediate undo.

The whole-source preview and repair planner share `studyExamples`. A Notes appendix needs an identifiable earlier measure, six TAB lines and evidence of a separate interpretation or exercise. The player must approve keeping these lines as examples in the PDF. A labelled second guitar can span paired and solo systems when each pairing checks out. In that case only the continuous part is offered. Literal frets, octave readings and artificial harmonic practice stay optional.

`suggestOrder` checks printed orders against measure guides and translates a pickup numbered zero. It can also suggest counted repeats, signed returns, endings and named movements. The editor runs proposed ranges through the same coverage, length and event checks as manual ranges before use. These suggestions never replace written order on import. External MIDI similarity is a test measurement only.

For a blocked whole source, `arrangementChoices` requires a two- or three-entry index with a double divider between each pair of scores. The editor shows line ranges and lets the player replace the draft with one complete arrangement. It rebuilds the section list and reparses from scratch so the other setup and legend cannot affect it. The original remains available for immediate undo. Mixed versions never count as a successful whole-file import.

`stackedDuet` distinguishes simultaneous guitars from consecutive passages. It checks a duet heading, part labels or matching tuning headers, a shared measure guide, six strings on each side of every divider and matching barlines. An unmatched pair blocks the combined score. The editor keeps one chosen guitar from every pair, with the shared directions and setup. The normal reader and repair checks run again on that draft.

The notation reader checks stacked strokes against the chord and uses local keys for rests, ties, grace frets and prefixed natural harmonics. A reported performance capo after the music does not override a marked transcription key. Recommended splits of repeated chords require an invalid top fret, matching single attacks on both ends and safe separation across the other strings. Captioned variations and ornaments need an earlier numbered measure before the planner can label them as examples. The optional return to Fine can follow a mark touching an internal double bar. Written order stays the default.

`text-tab-spacing.js` inserts separators across complete systems. Aligned octave shapes require matching digits and muted strings. A bracketed descending run needs a rhythm key and a continuous staircase of attacks. Other compact readings, tuning conflicts, vertical rests and alternate endings require explicit choices. The repair preview shows the changed text before the normal reader checks it. No MIDI reference selects a repair.

The repair planner checks whole groups when even one string is flagged. It can propose restoring margins, lining up padded labels, separating rhythm guides and moving recognized jump instructions out of the playable grid. A short string needs supporting rhythm columns before a shift is offered. The reader checks labelled ties against the preceding attack on that string. A final sustained chord without a key needs at least two matching continuations. An explicitly keyed octave touch keeps the written onset column while using the sounding pitch.

`text-tab-order.js` proposes one-based ranges from printed systems, counts and a limited set of endings and returns. The editor can consult the pre-repair rows for a removed jump or dots. Only approval changes the sequence. Ranges must introduce every written measure in order and stay within the repeat, attack and MIDI note limits. The importer makes a new list of visits referencing the validated chords, printed rhythm and source boxes. The MIDI matcher requires the approved sequence and cannot unfold it again. Original MIDI is independent.

The [repeat controls](../js/text-tab/text-tab-repeats.js) use a single draft for selected lines, named sections and the advanced order. A stored range like `2-3 x12` counts all twelve passes. `compactTab` writes independent ranges as MusicXML barlines and uses the same written bars for the PDF positions. Practice MIDI, target totals and timing checks use the complete performance. Legacy orders, jumps and differing per-pass MIDI timing keep their expanded layout. The pass indicator uses the existing playback timeline and current Wait event.

Even practice subdivides the approved sequence before MusicXML and PDF generation. It removes the rhythm grid and splits long measures at attack boundaries, up to eight targets per measure. Each subdivision carries its written measure number and source columns. The optional ghost setting includes simple frets only with a ghost key. Pitch interpretation, chord grouping and the coverage checks still run before subdivision. Generated MusicXML, MIDI and PDF positions use the same resulting exercise. The source attachment carries the optional order and practice settings in the copy identity. It never stores a second copy of the unfolded text.

Notes Only is an opt-in written import. `text-tab-notes.js` can extract attacks directly from fret columns without passing through the measure reader. It preserves column positions when masking decorations, counts, bend destinations and holds. Plain groups go directly to the column reader. Richer groups retain the existing notation interpretation when available. Rejected groups can use independent extraction without rewriting the text or reconstructing barlines. Both routes share chord grouping, tuning checks, source coverage and output limits. Unresolved groups still block the whole exercise.

[`text-tab-guide.js`](../js/text-tab/text-tab-guide.js) builds a reversible sequence of Notes Only questions for whole sheets without excluded lines. A version or guitar part must be selected explicitly before resolving its setup. Equivalent repair choices share an answer across passages. Separate answers remain available in the detailed editor. Each round rebuilds and reimports the draft through the existing planner, with a five-round limit for cascading text edits. A successful result requires a complete exercise. A blocked result can point back to a line or keep intermediate edits for further review. The editor owns Apply, Undo and invalidation when a new source arrives. The offline test explores bounded choices and reports selected versions and parts separately.

On a failed Standard preview the editor checks Notes Only once without MIDI to identify recoverable groups and distinguish a complete selection from partial progress. The player chooses the mode. Column masking handles targetless bends, matching returns and isolated decorations in recognized strings. A conflicting release or unknown digit sequence still requires review. Error samples and Edit share the original printed coordinates. The [lesson receiver](LESSON-BRIDGE.md) reuses the open editor for incoming drafts and defers to a replacement prompt when the editable state has changed.

`noteConventions` looks for repeated ornament patterns and explicit harmonic keys before the fallback reads individual groups. The column reader keeps the width of a printed harmonic until chord grouping has finished, then applies the sounding fret through the existing harmonic map. Matching bend returns can refer to the previous complete group on the same string. Review warnings describe the simplified effects. The [offline harness](../tests/run-text-tab-offline.mjs) checks generated MIDI pitches and PDF measure counts against each complete Notes Only draft.

Short labelled groups must identify exactly one ordered set of strings in the selected tuning. Notes use the physical string numbers while `rowCount` in the layout keeps the PDF box, coverage checks and editor preview on the actual printed lines. Even practice subdivides at attack boundaries after extraction. A written Library attachment may set `notesOnly: true` instead of order, Even practice or ghost settings. MIDI rhythm is unavailable in this mode. Original MIDI remains a separate option.

Offline MIDI comparisons never choose repairs or repeat routes. They can highlight differences in arrangement, pitch and grouping, but cannot adjudicate a player's intended arrangement.

For a blocked full document, `text-tab-repair.js` proposes nonoverlapping changes to whole source lines. It groups matching layout repairs and offers explicit decisions for uncertain marks within sections. Excerpts, exclusions and known competing arrangements are ineligible. Each trial starts from the same source, checks the original lines and passes the proposed text through `importTextTab`. Trial results stay separate from practice, grading, downloads and storage. Approval edits the draft in one undoable operation and reruns the editor preview. The normal exercise remains the single input for MusicXML, practice MIDI and PDF positions. Manual changes or new previews clear the undo snapshot.

The three outcomes share one parser. Clear notation is automatic. Supported interpretations with musical consequences are reviewable warnings. Conflicts require correction. The editor offers optional draft replacements for some unresolved symbols, including an open string, bracketed pitches, gaps and adjacent frets with a spare dash. The same parser checks the edited text before enabling Written TAB. There is no permissive playback or grading mode.

The reader distinguishes tuning from key and time signatures. A triplet needs a legend entry or rhythm context. Fingering rows need an explicit key and digits aligned under written notes. A keyed hold can continue across a system boundary only with sustain marks extending from a preceding note on that string. A D.C. al Coda direction warns about written order.

The experimental importer checks for multiple numbered versions with a new setup between groups before assigning a common tuning. A selection can isolate one arrangement. The row reader joins matching labels across a shared gap and extends silent margins around a final fret without shifting notes. The notation reader looks for corroboration in the legend, neighbouring strings or written examples before interpreting compact runs, repeat counts, holds and ornaments. These interpretations use the existing source review. No external converter is in the practice path.

`text-tab-review.js` scans the selected source for likely strings separately from the strict reader, including text after a legend. It can restore the outside margins of a complete named block without shifting digits. The coverage check compares those runs with parsed rows, recognized diagrams and reported problems. The attack check verifies pitch against the active open strings, reconstructs simple single-digit chord columns and checks ordered frets on plain rows. More complex notation still depends on the technique and run readers. This is a safeguard against omissions, not a proof of musical intent.

Setup instructions supplement the existing header, part and string evidence. Explicit manual settings take priority. The editor proposes fixed-width draft changes for certain unresolved marks, grouped by identical token and section. It reruns the importer after each choice and keeps one undo snapshot until the next edit or preview. Confirmed choices save as edited source. Automatic interpretations leave the source intact. Excerpts and exclusions are labelled separately. External options are passive help links with no automatic conversion or transfer.

`text-tab-directions.js` checks marks across strings before reading individual frets. Vertical labels, free-time dividers, held chords, boxed repeat counts, rhythm guides and tuning diagrams need supporting layout or legend evidence. `text-tab-bends.js` handles bend destinations and releases. `text-tab-notation.js` collects sheet-level evidence and interprets ornaments, including marked rests, named bend sizes and harmonic touches. Uncertain attacks carry a warning. Conflicting frets and incomplete groups can still require correction.

The importer keeps original lines for storage and selection. It converts only literal `&lt;` and `&gt;` to single characters in the plain text used for parsing, the measure excerpt and the PDF. Column maps translate both problems and adjustments back to the source after parsing. A flat or sharp label must belong to a complete known tuning before its opening delimiter can be repaired. Alternate setups use the existing tuning choices and the same MIDI and pitch checks.

`importTextTab` returns a `reviewLevel` for Written TAB. A failed parse stays `required` even when an independent MIDI file is available. A successful parse is `warning` if any adjustment needs checking, otherwise `automatic`. The editor groups changes by string group, severity and reason, sorts warnings first and keeps individual source selections. Editing invalidates the status until the next preview. The status is recomputed on import and has no effect on grading.

The importer uses the printed column layout for review, including repeated high frets, side-by-side passages and labelled octave touches. Empty gaps take no time. A higher explicit capo switch after written music is represented by increasing the subsequent score frets and pitches on the initial setup. Check the physical fret limit and keep original PDF positions. Conflicting headers still require a choice unless a specific tuning and the complete set of printed labels corroborate each other.

The [converter comparison](DEV-NOTES.md#text-tab-converter-comparison) used external tools only in an isolated test directory. They add no runtime dependencies. Keep file generation, native playback, source coverage and musical agreement as distinct checks. A practice timeline can be internally consistent even if a converter omitted a passage.

`js/text-tab/text-tab-rows.js` prepares a copy of each complete string group before per-string parsing. It checks aligned dividers, shared right edges and recognizable verbal instructions. A single missing internal divider can replace a dash or space when all other boundaries agree. Internal replacements preserve fret columns and record original positions for review. Source lines remain available to the PDF and editor. An unresolved group still blocks the selected passage until the user edits or excludes it. Grading and MIDI matching are independent of these formatting rules.

`text-tab-runs.js` checks overlapping digits before the bar reader forms chords. Aligned stacks, consistent changes between single and double digits, muted strum columns, matching figures and labelled trills can identify individual attacks. Standalone legal fret numbers keep their original meaning. Inferred splits carry review warnings. The original run remains selectable, and the separate starts feed score, MIDI and PDF highlights. Unsupported sequences still block Written TAB.

An offset per string maps edits back to the source after removing a duplicated label or aligning an indented string. Verified tables of named shapes under a chord heading and aligned fingering examples embedded in prose stay on the PDF with a review warning. Shape cells must contain at most one position per string. An unreadable group cannot be dropped to obtain a whole score. No song IDs, external services or secondary decoder enter this path.

Labelled bends are checked before ghost-note removal so a parenthesized destination or return cannot hide a mismatch. Tuning choices supply the importer, editor and saved source validation. Low C and Drop C have distinct open pitches, as do the two Open D choices.

Text TAB shares the MIDI reader’s ceilings of 12,000 attack times and 24,000 note starts. The parser counts each chord once and its distinct pitches separately across the selected passage. Printed measure count no longer limits the passage. Aligned double barlines consume PDF columns without adding time. The per-row and source size checks remain in place.

The importer checks vertical marks across the string group before interpreting individual strings. It recognizes stacked mutes, paired repeat dots with a diagram and a parenthesized continuation matching the previous chord. Bend handling keeps the starting attack and validates numbered returns. A named alternate tuning can override a standard header in automatic mode when the explicit pitch list and printed strings agree.

`text-tab-rows.js` also checks complete sets of labels, missing opening bars, chord tables and digits crossing a common divider. Each repair points back to the source. `text-tab-notation.js` collects evidence from legends and repeated patterns. Optional passages and alternate endings are included once. A printed natural harmonic marked with + at 5, 7 or 12 uses its sounding fret after grouping by printed width. An unspecified artificial harmonic uses the base fret. These are practice approximations.

With both controls on automatic, `text-tab-parts.js` can recognize two numbered guitars with separate setups. It associates groups with part labels and flags inferred assignments in the adjustment list. The score uses one declared setup low enough for both parts. Convert each pitch back to a fret on its original string, checking the physical fret limit. Parts follow source order. The source, preview excerpt and PDF keep the printed positions. Unresolved capo conflicts still need a manual choice.

The native importer restores complete named string groups before section selection, PDF layout and score generation. Saved passages use those same line numbers. Legend-backed bend destinations and matching releases take no additional attack. Aligned repeat gaps between adjacent blocks take horizontal space only.

The reader recognizes a flattened symbol key without inserting lines. An alternating bend chain between the same two frets keeps only its starting attack. Single-digit frets sharing the second column of a two-digit fret join its chord. Overlapping two-digit frets and offset unisons require review. Explicit unisons retain both MusicXML positions and share one key in generated MIDI and matching. The existing pitch grading is unchanged. Bars over 32 attacks split into balanced practice measures at attack boundaries. Each measure carries its own PDF box and relative points on the original line. The preview adds visual barlines only. Printed 3/8 timing requires unsplit bars, while MIDI matching still checks the full attack sequence.

The parser records practice adjustments only for accepted systems and interpreted headers. It keeps the original group, line, column and span for each occurrence. The editor groups them by system and reason, with routine notation in a separate list. Locations are recomputed on preview and never stored in library attachments. A hold legend permits matching continuations on the same string across a printed barline. An isolated space beside a dash preserves one column.

Review keeps the whole string group as the exclusion range. A separate zero-based line, expanded column and optional length direct **Edit** to the source characters. **Show** retains the whole-group selection. A text change invalidates the previous generated files until the next preview.

`js/app-bootstrap.js` routes a text file with optional MIDI from Open File or `js/score-drop.js` into `js/text-tab-dialog.js`. The same editor handles pasted text and [reviewed draft offers](LESSON-BRIDGE.md#text-tab-drafts). Raw text is an editor input. The library, PDF matching picker and player still receive a supported score file.

`js/text-tab/` owns the editor, draft validation, TAB parser, MIDI matching and MusicXML, MIDI and PDF writers. Conversion runs locally in Guitar Trainer. Lesson Bridge sends the full source and optional MIDI only. The selected instrument determines the string count, open pitches, score staff and MIDI program.

Practice ranges and review problems use zero-based source line numbers with an exclusive end. Before parsing, ignored lines become empty strings in a separate copy, including for tuning, beat and MIDI checks. The original supplies the PDF. The PDF writer tracks wrapped lines and keeps each playable group on one page. An unreadable group blocks Written TAB until the user corrects it, changes the passage or chooses an exclusion. The editor tracks exclusions on unchanged prefixes and suffixes when lines move.

An explicit Open sends the chosen score and PDF through the existing score loader. The editor fingerprints both files for positioned practice scores. The ready handler passes positions to the PDF companion only for the same load. An original MIDI has no automatic highlights. Unsaved drafts stay in memory. Run `node tests/run-text-tab-browser.cjs` and `node tests/run-score-drop-browser.cjs` for the editor and file entry points.

### Saved TAB sources

For an older prepared [TAB lesson](LESSON-BRIDGE.md#text-tab-drafts), `lesson-import.js` checks that the score has no recording or timing and calls `readLessonTab` before accepting. The source is bound to the score bytes, then passed to the existing load as a library attachment. It stays separate from any open editor draft and is saved only on request.

`js/text-tab-library.js` validates the editor snapshot captured when the player opens a passage. `app-bootstrap.js` holds it for that specific loaded file. Only Save to Library persists it. The music hash and a source-derived copy ID scope the edition, so two passages with identical score bytes can have independent practice data. The row menu opens a new editable draft. Ordinary playback loads the saved bytes directly. Optional instrument and sorted, unique ignored line numbers distinguish saved variants. Default guitar and empty exclusions are omitted to preserve existing library identities.

IndexedDB schema 7 adds a sparse TAB mode index for the catalog, a MIDI reference index and `tabMidis` keyed by file fingerprint. An original MIDI score supplies its own bytes. Deleting or replacing the last reference releases a separate MIDI. Portable library version 8 includes the source settings and only MIDI attachments used by the exported scores. The validator checks the text, line range, mode and MIDI files before merge. Older libraries remain readable and exports without TAB sources retain their existing formats. Run `node tests/run-text-tab-library-browser.cjs` for the save, edit and restore workflow.

## Player guides and screenshots

[README.md](../README.md) is the player’s starting point. [Media Sync](MEDIA-SYNC.md) follows the two-bar example in `docs/examples`. The [MIDI comparison](MIDI-INPUTS.md), [player reference](PLAYER-REFERENCE.md) and [recording reference](MEDIA-SYNC-REFERENCE.md) hold the longer setup, PDF, practice and timing material. All player-facing Markdown uses relative source links for GitHub.

The two entry pages, `README.html` and `docs/MEDIA-SYNC.html`, share `guide.css`, bundled Marked and `js/readme-guide.js`. The renderer looks up trusted chapters in a fixed map. It resolves links and images relative to each Markdown file, maps player chapters to formatted pages, preserves section links and makes the example files downloadable. Supplemental chapters use the main viewer’s `guide` parameter. The same code builds section navigation, applies the saved appearance and enlarges screenshots. It waits for images before scrolling to an initial section. The launcher already serves these files. No build or download of a renderer is needed.

The toolbar question mark, compact Help shortcut and welcome screen share one Help panel. `index.html` holds the Full Guide, MIDI inputs and Media Sync links outside the loaded section so they work even if the Quick start request fails. Keep device setup in [MIDI inputs](MIDI-INPUTS.md) and preserve the shorter [MIDI summary](../README.md#getting-clean-midi-from-a-standard-guitar) and its existing section links. On first open, `js/toolbar-ui.js` loads the bundled Markdown parser and renders the `## Quick start` section of `README.md` up to the next level-two heading. Keep that heading stable. Section links open in the formatted player guide. The panel reuses a successful load and retries a failed read on reopening. Both Media Sync editors share a direct link to the formatted walkthrough in a separate tab.

The player guide’s level-two headings put Built-in PDF tools and Media Sync in the contents. The First notes PDF in `docs/examples` pairs with the bundled demo. The local launcher serves it as `application/pdf`. The Media Sync source picker and editor use the same help link style and walkthrough URL.

In Scores, the PDF dropdown and the Built-in PDF tools link share one grid cell. The button still anchors the popover. The separate link and both Media Sync links use the same `.guide-help` styling and open a new tab.

The MIDI tolerance help link targets `README.html#practice-and-midi-input-tolerance`. It sits outside the expandable summary and the presets dialog so following it leaves both controls and the practice settings alone.

Keep existing Help and PDF setup anchors stable. The guide launcher tests check relative Markdown targets and public files. The Chrome guide test covers cross-page navigation, mobile contents, downloads and analysis of the published sample.

## Media Sync profile management

The profile manager in `js/profile-manager.js` owns grouping, search, selection, individual and batch controls, confirmation and profile JSON transfer. Media controls still own the active alignment, selector and pending profiles. Opening the manager reads folder names and matching score details by edition key. This keeps independent profiles visible and avoids a second folder hierarchy. LibraryStore rechecks each selected profile and its saved link in one write transaction before deleting profiles and clearing affected recordingProfileId fields. Recording files and working timing stay intact. Multi-file import validates the complete batch before one existing mergeProfiles transaction.

## Independent song copies

The verified music hash remains the timing and reader identity. A validated copy ID extends it for mutable data in library-copy.js. New primary keys carry the suffix for lightweight catalog reads. Original rows retain their old keys. Copy creation clones the saved row, local recording entry and related profiles with fresh profile IDs in one transaction, then copies the saved loop. The PDF asset is shared by hash while markings, local drafts and timing belong to each edition. Version 7 preserves independent copies. Ordinary backups keep the earlier formats.

## Direct Trainer File opening

The Open File picker and empty-pane drops route JSON through scoreLibrary.importFiles and the existing validated preview. After commit, the refreshed catalog resolves the planned edition by music hash and copy identity. The importer releases the library lock before openSaved handles the digital score or standalone PDF pair. Only an explicit **Import and open** click on a validated single-song file requests opening. Skip, deselection, validation failures and collections suppress the action. The normal library restore entry point remains import-only.

## Library import preview

The importer changes a sync profile’s score name only when creating a new copy. Reusing the saved metadata preserves profile signature equality across song renames. When the local recording lacks a valid profile ID, Merge can reconnect the validated, remapped profile for that edition and matching source. A current local choice wins.

The dialog keeps decisions outside the JSON and asks for confirmation before submitting replacements. Each override binds to the incoming row and its match. The adapter reads details for catalog matches, assigns fresh edition keys for copies and remaps loops, recording references and profile IDs. The write transaction verifies replacement targets and affected profile sets against the preview, checks the music bytes and releases retired PDFs after score writes. Replaced standalone pairs invalidate working timing caches. Practice data is written after the library transaction. No new backup version is needed.

The native dialog in `js/library-import.js` owns the file list, search, selection, destinations and inclusion options. Text from backups uses DOM text nodes. New choices invalidate pending previews. The adapter in `js/guitar-import.js` validates each source, remaps folder and profile IDs, and filters assets, profiles and loops by selected fingerprints. LibraryStore revalidates the combined payload before one atomic library write. Practice storage follows the commit. No backup format or database version change.

## Selected library exports

LibraryStore.backup filters scores before gathering related profiles by score fingerprint, PDF assets, loops and backup version. The library checks the open editor for unsaved PDF or timing changes when its score is included. A score selection carries its referenced folders. A folder selection retains explicitly selected empty folders. Missing selections fail before download. The complete backup and existing single-folder calls retain their formats.


## Side-by-side navigation

For side-by-side navigation, the alphaTab host reports the transport tick after a single score click and loop clamping. The PDF reader resolves the tick through the visit mapping. A PDF click resolves an eligible visit before the host reveals its written bar. Explicit clicks can reveal an already-active measure with playback Auto-scroll disabled. Saved note frames supply the reading target when a measure has no box.

## PDF row repairs

For direct PDF marking, `js/pdf-row-repair.js` locates the one saved box containing a click and applies the existing page edit and row numbering rules. It rejects overlapping hits, numbering gaps inside a row and changes past the last measure. `js/pdf-companion.js` commits each valid split or join through the existing storage path and flags affected note positions for review. Scan suggestions and the single-row preview still wait for explicit acceptance.

Line edges and height controls use the same vertical overlap test as the repair picker in `pdf-row-repair.js`. The outside handles move one edge each. Tapping a shared divider temporarily separates the handles. A gap persists as space between the two saved rectangles. Bringing the edges back within the barline tolerance restores a shared handle. Beat estimates use the new widths. The editor passes only the current page's visible boxes to `pdf-barline-controls.js`. The handle previews geometry in the overlay and submits one change for all affected boxes on release. Direct edits use normal box persistence. Scan and repair drafts keep edits pending until acceptance.

The editor starts a draft from one row of saved boxes. The repair planner numbers the edited row, shifts adjacent later numbers, and stops shifting when a gap accommodates the change. It checks the score limit and earlier boxes before saving. Reviewed notes retain their score keys and physical frames. Changed keys flag existing anchors for review. New scans of interrupted TAB systems can use matching five- and six-line staff margins and shared vertical strokes.

## Local launcher

`local-web-server.cjs` binds to loopback and keeps the localhost browser address for YouTube and browser storage. With `--open`, it opens the browser only after listening and reuses that URL for Enter in the interactive console. Windows starts a minimized console. The Mac launcher passes its Terminal device so the server can minimize that window after the initial browser handoff when it has one tab.

## MusicXML playback and practice targets

`musicxml-encoding.js` identifies UTF-16 XML declaration bytes. It adds a missing byte order mark only to a temporary reader buffer. Hashes, library entries and downloads keep the input bytes. Pairing, metadata and PDF layout read text in the detected encoding.

`musicxml-repair.js` reads explicit navigation signs and their order. `musicxml-navigation.js` checks the source for barline positions, complete printed commands, consecutive movement numbering and repeated verses. It returns written bar indices and marker data without calling the player. The [host adapter](ALPHATAB-UPGRADES.md#musicxml-playback-adapter) checks the native score and applies supported corrections during MIDI and sync generation. Native ticks drive the player, preview, loops, cursor, recording alignment and grading. Existing alignments made on a different performed route may need review. The adapter does not rewrite saved recording profiles.

`score-playback.js` keeps the native timeline for playback and filters the practice projection to integer MIDI pitches from 0 to 127. This keeps playable chord members. An all-muted group still takes a single unpitched stroke. Wait, Realtime, Poly and Hex use the same eligible targets.

## Timing files in Media Sync

`score-drop.js` handles the main window, editor, video and options panel in one place. A single PDF goes to the current score before Media Sync checks for timing. The companion confirms PDF replacement and uses the existing score and timeline. With no score, dropping a PDF on empty notation still offers the PDF choices.

Combined drops are checked for one file per role and valid timing syntax before requesting a replacement. A MIDI file counts as a score even with an audio MIME type. Outside Media Sync, plain text and generic JSON dropped with a score already open need recognizable timing rows to reach the editor. Other TAB and Trainer JSON follow their existing paths. Scores → Open File recognizes the specific .timesync.json suffix before Trainer JSON import.

`media-controls.js` waits for the current score’s timeline and profile lookup, uses the recording picker’s replacement and profile logic, then sends the timing file to `media-timing-file.js` for review. Cancellation, load failure or a different score or recording stops that sequence. A newer read, manual input or replaced point set supersedes a pending timing read. Timing files are limited to 1 MB.

The field accepts Soundslice arrays and plain playback-bar/seconds pairs. The latter use the same zero-based performed measure order. File review checks against the current timeline and duration without editing. Apply and explicit Fit revalidate through the existing point and timing review paths in `media-controls.js`. Timed measures, drafts and bounded Continuous alignments keep their existing editing restrictions. Profile transfer remains separate.

For local audio or video and a longer consecutive map, explicit **Match timing to recording** reuses the audio worker’s pitch features. `media-timing-match.js` tests one contiguous extra passage, considering the last downbeat as either the end or a final start. It compares the selected track at the supplied times, including interior anchors. Only an editable draft is proposed. The draft retains the original timing text and binds the result to the score and recording. The normal reviewed timing path handles acceptance, gaps and saving. Strict sync point validation and lesson delivery are unchanged.

## Resetting timing in Media Sync

After confirmation, `media-controls.js` keeps the current player, recording source and score. It uses `defaultPoints` for just the start and end of the entire performed score. It leaves an active explanation plan through the normal synth transition before reselecting the same player. A reset cannot finish on a different score or recording.

Reset clears both working alignments, draft evidence, timing review, pasted points, suggestions and edit history. The new alignment starts in paused preview without a profile ID. The first edit marks it unsaved. Auto-sync is available immediately. Saving creates a separate profile. There is no profile lookup, library write or media reload during reset.

## Reviewing a proportional timing adjustment

`lesson-import-data.js` resolves the original continuous timing against the performed measures before shortening the time offsets. This keeps the same repeat visits and positions within bars. `reviewed-pulse.js` checks the version 8 request, score and playable recording before receipt. The actual player must confirm the duration again.

`media-controls.js` keeps the original JSON in the editor and places fitted points under the existing timing review controls. Editing and switching sources preserve the review requirement. Approval and saving are separate actions. This path leaves explanation plans, draft intervals, existing profiles and the score unchanged.

## Checking a recording before accepting a corrected score

When an existing library recording is reconnected, `media-controls.js` checks the saved alignment against the new source. A pending review prevents the immediate library relink, which would also change the source of existing profiles. Approval enables practice in memory. An explicit library save associates a new profile with the replacement recording and retains the earlier profile.

For a version 7 offer with a direct recording, `reviewed-pulse.js` probes a separate media element. It requires a finite duration, playable data and, for synchronized lessons, valid timing against both the score and that duration. The three-second probe fits inside the 3.8-second offer check and the sender's four-second reply window. Chrome may defer the initial network request for a hidden tab. Trainer reports that condition on timeout and disposes of the probe. A late event cannot accept the offer or replace the open lesson. The sender can avoid the delay by making the destination visible before the offer.

## Pausing synthesized playback on a repeat

On a manual Realtime or Listen pause, `js/alphatab-host.js` remembers the active later visit and loop before the worker responds. Stock alphaTab 1.9.0 can seek to the first performance of the written beat. The host checks that the timeline and loop still match and looks for the corresponding beat start in the remembered visit, allowing one tick for native rounding. It redirects once before the loop boundary check. Only the final position reaches practice as a pause, preserving grades and the Resume count-in choice.

Recorded playback retains its separate recording clock. Wait, score clicks, explicit navigation and Reset do not use this correction.

## Startup and recovery

The page imports the bootstrap module inside an error handler so a missing dependency can be reported even if no app code ran. Controls stay inactive through reader verification and toolbar setup. They unlock before the browser asks for MIDI access. A failed import or verification replaces the inactive controls with an alert and a reload button. Reloading starts normal verification again.

## Reviewed score pulses

A v7 lesson carries its own score-scoped correction. `js/reviewed-pulse.js` validates the envelope, file binding, full meter and visit evidence, and the exact removal list. `js/alphatab-host.js` supplies the inspector after startup and rechecks the original GP at load. The receiver and library share that verifier and the byte hash in `js/file-sha256.js`. The app passes a frozen correction with its own request. Cancellation and replacement do not leave a pending global value.

The score’s normal compatibility decision still controls whether it can open. Only a validated pulse reaches the metronome filter and count-in view. The current file separately holds the versioned value for explicit storage. Both initial and prepared-worker MIDI paths filter clicks before recording scheduling. A native synth block can finish beyond a looping range. Trainer bounds the visible playhead and forwards the original block tick and time for grading.

Portable backup v6 stores an optional score field without changing the database schema. The store rehashes the bytes, checks the reader and compares duplicates before any merge writes. No general compatibility report is embedded. [Protocol and validation](LESSON-BRIDGE.md#reviewed-metronome-and-count-in-lesson-version-7).

## Stock reader and saved-score compatibility

The installed reader is the official alphaTab 1.9.0 package. Earlier implementation entries describing customized GP properties, renderer patches or prototype overrides refer to the preserved historical build. The [upgrade inventory](ALPHATAB-UPGRADES.md) lists the current checks for those behaviors. The updater verifies the archive, installs the complete asset directory and retains the previous directory for rollback. Installing the reader does not open a browser library or rewrite saved scores.

The host loads one same-origin manifest and verifies the official classic bundle with SHA-256 before executing it. A tab retains a single blob URL for the classic script, renderer, synthesizer and audio worklet. The music font has an explicit base directory. The app never swaps alphaTab prototypes. The updater stages the complete asset set together and checks every file.

The import preflight in js/score-compatibility.js uses the original bytes and optional per-browser report. It rejects unsupported or changed files before initial play or replacement. Report keys are scoped to the reader hash. The library offers a separately checked copy by its own identity. No history, media or timing is transferred across score hashes. The offline comparison is in tools/alphatab/review-library.cjs. See [stock reader rehearsal](STOCK-READER.md).

The host supplies reviewed pulse corrections to native MIDI before player loading and to count-in calculations. These do not change target ticks, performance tempo or score meters. The GP cue projection and Book sizing live in js/gp-cues.js and js/book-layout.js. Saved timing has a separate fingerprint of the score, grading targets, ornaments, clock, recording, anchors and reviewed breaks. Reopening the same checked alignment preserves its approval. Unverified plans stay in review. The recording metronome suppresses collapsed, attack-free measures without shortening the performance. A live recording sample can place the first note accurately between provider updates. With a count-in after a break, grading waits for the host to resume.


## Recording metronome and playback source

The Audio panel and Media Sync editor share the source transitions in `js/media-controls.js`. The selected source follows the player, including loading, failure and return to synth. The host restores a missing practice range after the new recording player is ready and the app has checked for omitted measures. Audio can switch sources without changing the editor layout.

`js/alphatab-host.js` snapshots the generated metronome ticks when moving to external playback. `js/recording-metronome.js` maps those ticks through the validated sync anchors or compiled musical visits, excluding omitted measures and beats beyond the active loop. It queues short stretches of Web Audio from provider position samples, recalculating for playback speed. The recording clock remains authoritative. Editing, count-in, buffering, Pause and seeking cancel queued clicks and visual pulses. Wait and synth retain their own clocks. [Upgrade checks](ALPHATAB-UPGRADES.md)

The trainer caches beat times until the alignment or practice range changes. Each interval between adjacent sync points has its own rate, including points within a measure. Continuous playback can cue an upcoming downbeat ahead of time to allow for audio output latency. With a passage count-in enabled, the scheduler holds that beat until the player reaches the entrance and resumes.

## Practice toolbar and overflow

`assets/toolbar.css` defines the local vector icons, reserves space for the grade and MIDI connection, and keeps 44 px touch targets when touch is the primary pointer. Loop uses the standard icon width until its range is active. `activeLoopLabel` in `js/practice-range.js` keeps the toolbar, overflow and results indicators consistent while Media Sync suspends a loop.

The two trainers use the same toolbar design. Guitar opens Media Sync where Piano opens Transpose. The folder keeps its label until space gets tight. Below 990 px, Help and Media Sync move into **⋯ More** together, then Display, Audio, Tempo and Loop in that order. Only the smallest widths (620 px and below) use two rows.

`js/toolbar-ui.js` pairs direct controls and overflow entries by `data-tool`. It reads actual visibility on resize, toolbar restoration and menu opening. A panel keeps its current state when its button moves, and Escape returns to the visible control. `js/media-controls.js` owns both Media Sync entry points and the unsaved reminders. Loop retains the selected measures in its menu and an active indicator in the results when collapsed.

`js/playback-toolbar.js` uses the same running state as Play/Pause, including count-in and Wait's silent input gates. The display preference `ui.hideToolbarOnPlay` defaults off in `gts.displayPreferences` and is independent of fullscreen. Hiding the header closes popups and expands the existing reader. The floating control pauses through the normal transport, with focus restored to Play. A brief recheck at count-in handoff avoids flashing the toolbar while waiting for the native player. Media Sync keeps its preview tools visible. No score redraw, new timing source or MIDI handling is required.

## Detaching companion pages

The PDF controller switches the Scores menu action when a companion file opens, including images converted to PDF. Detaching resets the reader, invalidates pending PDF work and clears PDF-derived TAB fingering. For a matching saved pair, the library asks for confirmation, checks the score and PDF fingerprints again in a transaction and releases the PDF after its last reference. The digital score, recording and timing stay available. Standalone PDF recording practice uses its own picker.

## PDF marker placement and feedback

[Direct lesson positions](LESSON-BRIDGE.md#direct-pdf-positions) enter through the ordinary PDF attachment after score and media checks. `lesson-pdf-positions.js` checks both original file hashes, counts and boxes. `pdf-positions.js` matches written times against the current practice index and builds native anchors. Existing local markings take precedence. No automatic library write or separate persistence format is involved.

December 14, 2026. The reader and editor can use playable score events across supported formats. Measure mapping connects the score to the print. When written layout is missing, `js/pdf-beat-mapping.js` provides a pitch and timing sequence for the staff match. The staff comparison excludes muted-only attacks. `js/pdf-tab-beats.js` can fill gaps from a complete, ordered TAB match in standard or Drop D tuning. Verified muted columns may anchor the display without consuming a pitched editor slot or changing playback or grading.

For a paired five-line staff and six-line TAB, the guide checks for overprinting before grouping frets. Two separate pairs must repeat a single fret number or X on the same baseline and at the same size, with a horizontal offset under a tenth of the string spacing. Each pair contributes one symbol. The complete measure must still agree with the selected part. For a single chord without written spacing, require at least three distinct pitches, a complete TAB match and a unique upper-staff match within one staff space of the fret column. These rules affect display and review only. The separate fingering importer still receives the original text.

`js/pdf-companion.js` distinguishes adding and editing positions. Automatic and manual review share the draft and save path. `js/pdf-score-positions.js` preserves existing points and respects their order. **Beat markers & feedback** controls visible live and review marks. **Precise note cursor** is a separate display preference. [Investigation and validation](DEV-NOTES.md#detailed-investigation-and-replay-results)

## Practice menu and presets

`index.html` and `menu-controls.css` put the main track, optional Parts selector and paired mode choices at the top of Practice. Mode-specific controls follow immediately. Wait shows the chord window only with Together. Realtime offers Listen only for a loaded score. MIDI tolerance, Visual feedback and Practice history follow. Settings groups the device-specific Realtime latency with the input. Tempo owns the count-in controls for Play, Resume and recording breaks. The History shortcut in `toolbar-ui.js` must open and reveal the history section even when other sections are expanded.

Practice groups Chords & strums, MIDI tracking, Bend and slide grading, and Bend and slide gauges. Unavailable options stay visible in gray. The four Visual feedback choices remain independent of grading. Opening help or comparing presets leaves the current attempt intact.

- `tolerance-presets.js` defines General, Chords and Soloing and the eligibility rules shared by matching and Apply. `practice-preferences.js` uses General and Chords as the general and Fishman Hex Wait defaults. Chords is the former Comping preset. No preset identifier is stored, so existing settings need no migration.
- `practice-menu.js` builds the comparison and derives matches from current values, including the selected input's brief filter. Pitch settling distinguishes Chords from General even in Poly Realtime. If no preset matches, the menu shows Custom.
- `toolbar-ui.js` opens Practice at the top for setup. Results → History explicitly scrolls down and focuses the expanded history heading.
- `alphatab-host.js` ignores late synth clock updates after a native Stopped event. It still accepts explicit seeks while stopped. This preserves the reset position when switching from Realtime to Wait without changing note or timing tolerances.
- `app-bootstrap.js` applies changed values together through the existing pause, input clearing and session reset path. It saves choices through the current profile and disables brief filtering through the active device preferences only if needed. Realtime skips the X flags. Wait can set Two held notes and enable the before-X option together. Poly skips Hex controls and selects fret filtering off. Multiple practice tracks leave that setting untouched. A matching button ignores activation. [Menu checks](DEV-NOTES.md#practice-menu-and-chords-preset)

## MIDI strums and repeated chords

Both input modes grade pitch. The router still forwards quiet attacks and releases. No velocity threshold, string-position grading or Poly display estimate participates in these changes. See [replay evidence and live checks](DEV-NOTES.md#midi-investigation-and-replay-results).

- In `realtime-session.js`, a completed X normally keeps the rest of the rake. An immediate pitched chord with multiple attack slots can take over inside its existing early window after every raw X key has released, no held input remains and at least 100 real ms have elapsed since the last X attack. A pitch-wheel change alone cannot signal release. The choice holds for the rest of the early strum, including wrong pitches. Pauses, resets and practice breaks clear this evidence. A long mute tail can still block early handoff.
- Normal assignment has priority, including the next eligible pitch. An exact attack that would otherwise be extra can replace one non-bend held credit on the open Realtime target. This replaces its timing and source without adding a hit. Hex unisons keep independent channels. A second repeat has no held credit left to replace.
- In Wait, `wait-session.js` remembers short releases by channel in Hex and by channel and pitch in Poly. A matching reattack within 30 ms of the original onset and 15 ms of release can still earn a pitch. If all fresh evidence consists of such repeats from the preceding identical chord, `wait-chord-gesture.js` withholds automatic ringing credit. An actual re-strum on that pitch can start a new collection window. Evidence clears on pauses, breaks and new attempts.
- Before a written X, `chordTailBeforeRake` normally keeps attacks with the completed chord for 60 ms or the shorter chord window. In Hex Wait a chord tone on a channel new to that strum can arrive near the end of this interval. If the next graded attack crosses the boundary and repeats that tone on the same channel within the 30/15 ms release limits above, both raw and interpreted pitches must match. The same guard then runs once from the first of those two attacks. Further attacks cannot extend it. The X still requires a separate attack. Pausing clears the extra evidence. Realtime and Poly keep their previous timing.
- `filterHexSemitones` defaults off in both general and Fishman Hex Wait profiles. It shares the per-channel candidate in `hex-tracking-spikes.js` with the independent spike filter. It requires a wrong pitch exactly one semitone away, released within 20 ms, and a newly credited exact written pitch on the same channel, string, target and retry within 25 ms of onset and 10 ms of release, with at least 1.4 times the original velocity. Both raw pitches must agree with their interpreted notes. Single notes, mixed-track targets, grace groups, trills and marked bends are excluded. The rule removes only a still-recorded error and never supplies a pitch.
- Opt-in MIDI reports retain the switch, the `quick-semitone-correction` reason and Realtime speed, latency, signed milliseconds from the graded target (`deltaMs`), early transfer from X (`earlyAfterMute`) and replacement of ringing credit (`replacedHeld`). Negative deltas are early.

## Image import and cleanup

`js/score-images.js` prepares image batches and explicitly selected scans locally. It loads the dialog in `js/score-image-review.js` and pixel processing in `js/score-image-cleanup.js` on demand. Ordinary PDFs bypass cleanup. An unchanged PDF retains its original bytes. Changed pages use the approved corner coordinates, rotation and contrast settings to make a single image-only PDF for the existing reader, library or optional desktop conversion. No score timing or marker format changes. The PDF + recording room uses the same attachment path and binds taps to the resulting PDF. [Checks](DEV-NOTES.md#images-and-scanned-pdfs)

## Synth sound bank

`audio-controls.js` restores `gts.synthSoundFont` and saves successful changes. Standard uses bundled Sonivox. The original Playground GeneralUser GS 2.0.3 file is a separate local asset loaded on demand. `alphatab-host.js` caches the bytes for the page and loads them into each synth, including a prepared score and the synth recreated after leaving a recording. On a paused score, the host reloads the existing synth MIDI after the new bank is ready so alphaTab replays the instrument and drum selections against the new presets. The mixer path restores the sync map, channel mix, pitch, loop range and paused position. It waits for the range and final seek acknowledgements and suppresses the worker's intermediate resets in the practice controllers. The host-scheduled Wait and count-in click uses its prerecorded sample.

## Multi-part practice

`js/practice-tracks.js` restores the main track and additional pitched parts by score fingerprint in `gts.practiceParts.<SHA-256>`. Main-track ordering is retained for guitar tuning, fingering and recording alignment. A numeric, sorted key identifies the practiced set in history, suggestions and PDF markers. Existing solo keys remain valid. Normal loading and prepared replacements restore the same selection before choosing rendered tracks. Practice-only shows all practiced parts. Custom always includes every active practice track without overwriting the saved visibility list.

`getPracticeEvents` groups selected attacks at the same playback tick. Each note keeps its source ID, track and staff. Both modes use the same pitch requirements for a shared unison. Distinct strings within one part retain the existing Hex behavior. No single fret range or inferred wrong fret applies across several parts. The audio mixer still groups tracks sharing channels. The keyboard reads the whole selection and the fretboard projects the main track.

The digital highlight preference is global under `gts.practicePreferences.feedback.highlightCurrentMeasure`. PDF measure visibility and `showBeats` are per score/PDF pair. Saved positions and cursor visibility are separate for solos in `markers.tracks` and combinations in `markers.groups`. The [automatic beat guide](#automatic-beat-guide) can compare one or both aligned parts with two or three printed staves. A different part count or conflicting placement keeps the measure map and timing fallback. [Checks](DEV-NOTES.md#multi-part-practice-and-pdf-feedback)

## Optional ornaments and measure shading

`alphatab-host.js` reads MusicXML trill metadata with `musicxml-repair.js` and keeps it beside cross-voice links for the loaded score. Combined tracks fall back to native metadata because original part indices may change. `score-playback.js` keeps grace beats in the native timeline, attaches their pitches to the principal, and excludes those beats from graded attacks. The PDF guide and attack mapper skip the same grace beats. Native guitar bends keep their own rules.

`ornament-rules.js` runs on otherwise unmatched input. Wait allows the immediately preceding trill to finish for up to its duration or one second, whichever is shorter, until the new target starts. Realtime uses the score clock, including projected media time, and allows the written neighbor during the trill. A neighbor permits one return to a struck main note. The ordinary attack matcher has priority, and ignored ornaments add no credit, held evidence or errors. Plain text supplies no neighbor pitch.

**Display → Highlight current measure** keeps the original `highlightCurrentMeasure` key in `gts.practicePreferences` and its off-by-default behavior. The checkbox styles alphaTab’s existing bar cursor behind the beat cursor for notation and TAB. PDF controls keep their own state. [Verification](DEV-NOTES.md#optional-ornaments-and-measure-shading)

## Printed practice targets

`score-playback.js` retains hidden notes, attacks and tie chains in the playback timeline. Native visibility and the explicit null notehead identify playback-only notes. `getPracticeEvents` removes those notes before grouping chords and defining Realtime windows and Wait stops. Track display settings, missing layout bounds and PDF recognition never determine eligibility. The PDF reader omits hidden notes from printed guides and the position editor. A verified older signature that included hidden notes can supply the saved visible positions by written time. Reviewing unrelated bars preserves the original marks.

For selected tracks, `getPracticeEvents` keeps separate optional pitches and performed onsets for hidden attacks and grace beats. The adjacent visible targets carry an intervening onset so it survives clipping either endpoint. This also covers graces on another staff or before a rest with no graded principal. Hidden grace pitches join the principal in practice while the original playback fields remain available for recording fingerprints.

Required pitches take priority. In Wait, an optional pitch belongs to the current chord, a grace group starting with that chord, or the preceding gap until the first required hit. The previous chord can finish within the chord window. A seek excludes earlier gaps. Realtime checks each optional onset against the attempt's start time even when the adjacent printed attack was skipped. The exact pitch must fall within the speed-adjusted early and late limits. A positive beat duration shortens the late limit at the beat's end. A grace with no duration keeps the short late allowance. `media-practice.js` clips these onsets to the loop and continuous music section and maps them to recording time. [Checks](DEV-NOTES.md#playing-hidden-notes-and-graces)

`musicxml-repair.js` compares explicit tie starts and stops by written time in the source MusicXML. `alphatab-host.js` retains those candidates only for the corresponding open file, including MXL, and discards them when parts are combined and reindexed. The timeline restores a missing cross-voice link only with unique, visible, same-pitch notes on the same staff, matching native written timing and adjacent playback ticks on that visit. Existing native links take precedence. The repair changes detached practice notes. Native engraving, MIDI and accompaniment stay unchanged.

## Creating a practice score from a PDF

The Scores menu, Open File, paste and drag paths meet in `js/app-bootstrap.js`. The picker and results share the analysis dialog in `pdf-desktop-analysis.js`. PDF + recording still uses its dedicated frame. Original PDF bytes remain available for embedded fret extraction. `pdf-recent-books.js` keeps starred and five recent unstarred sources, page and zoom in a separate browser database. The Library and backup schema are unchanged.

`score-excerpts.js` owns selection, undo and sheet state. Its view, layout and render modules handle accessible controls, normalized rectangles, system suggestions and raster output. `score-images.js` supports local PDF.js range reads, photo review and PDF writing. The sheet is image-only. Exclusions retain page dimensions. Optional paired-TAB isolation uses `pdf-notation-scan.js` after manual masks. Retries share the prepared input. Only the original selected sheet supplies attachment bytes and identity.

`pdf-browser-homr.js` runs the same-origin reader in a disposable CPU worker. `pdf-homr-pages.js` checks page structure and assembles MusicXML. A blocked page gets one retry at lower resolution. See [distribution, attribution and updates](HOMR-DISTRIBUTION.md). The loopback launcher shares one cancellable job between Audiveris and official homr. Desktop actions require a successful capability probe. Installing or updating the Python CLI does not update the browser package.

`pdf-practice-score.js` previews a single pitched part, octave and tuning before normal alphaTab loading. Only Audiveris practice exports carry the versioned layout comment keyed to the original PDF. Its positions can be reused after save or restore. Browser and official homr use normal measure placement and cursor tools. TAB matching remains a display aid.

## Vertical cursor from the digital score

Checking Precise note cursor reuses the in-memory matches from [the automatic beat guide](#automatic-beat-guide). `js/pdf-positions.js` gives saved measures priority, including blank points and stale signatures. Other measures use the selected track's onset within the current visit. `js/pdf-reading-pages.js` draws the center of the corresponding match even if the user has hidden the horizontal guide. A timing interval alone cannot produce a cursor. A pending onset lets the first Wait target appear when the page scan finishes. Changing targets or clearing the cursor cancels it. The existing per-track `enabled` flag with an empty `anchors` object stores the preference without saving any automatic positions.

For Realtime playback, `js/pdf-beat-guide.js` identifies tie-only beats when every sounding voice has a linked continuation and no new attack. The reader reuses its page raster to check printed tie heads at their MusicXML onsets. In a three-staff duet, a verified printed tie can fill in a missing playback link for that display frame only. All selected sounding notes must be continuations and the practice timeline must contain no target at that tick. A verified continuation moves the line. Otherwise the line can stay where it was. A full rest, seek, pause or unmatched new attack ends the hold. Ties never add a saved position or a graded event.

In Realtime, `pdf-beat-guide.js` groups silent beats between sounding notes, giving a sustained voice priority. `pdf-beat-placement.js` uses aligned rest symbols only if the number and order between known anchors agree. Otherwise the reader estimates within that gap. In a silent measure the playback tick determines the moving position. The dashed line and neutral strip share the estimate. These are temporary display cues. They never become editor points, Wait prompts or graded attacks.

For mixed durations at the same onset, `js/pdf-beat-guide.js` keeps the shortest `endTick` for feedback geometry. Realtime display can continue until `displayEndTick`, the end of the longest simultaneous selected voice capped at the next sounding onset. A rest in another voice cannot interrupt it. An older held note cannot reclaim the cursor after a later attack.

`js/pdf-score-positions.js` builds an optional vertical cursor draft from marked measures and the player’s written attack times. It reads PDF text once per needed page and reuses the MusicXML beat match. The review flags estimates until corrected or saved. Incompatible mappings are skipped. A new candidate cannot cross a saved position. Closing setup invalidates pending reads. Manual placement uses the same editor, save path and marker format. The review keeps a history of changed positions in the open draft, including the original estimate flag and missing count. Undo restores one edit and selects its measure and attack. The saved marker format is unchanged. The active track’s attack signature and compatible repeat mapping determine which saved positions can be reused. For a compatible score layout, `js/pdf-attack-index.js` omits unmarked playback-only events from review when the onset and pitches agree with explicitly hidden XML notes and no visible attack shares that onset. The original points stay in playback order for saving and tick lookup. A custom repeat map keeps manual placement available and disables automatic MusicXML proposals.

`js/pdf-column-match.js` aligns Audiveris columns in order by chord pitch overlap and onset. Competing alignments leave gaps with review candidates. `js/pdf-omr-layout.js` projects from page coordinates, allows for braces and courtesy changes, and cross-checks the proposed positions against the paired score and PDF. Recovering omitted bars requires a full numeric span, compatible widths and independently verified boxes. It excludes custom mappings and TAB imports. Previously saved positions take priority.

For a practice score created from this same scan, `scanGapReader` in `js/pdf-score-positions.js` reads only pages with gaps and caches one page. It uses printable width for the draft and leaves the score layout and attack keys intact. After saved positions are restored, `fillScanGaps` accepts a detected center strictly between neighboring positions. It rejects estimated centers and disagreements over half a notehead wide. The scan cannot confirm its own missing measures. Custom mappings and separately imported files skip this pass.

`js/pdf-scan-octaves.js` removes octave starts with no possible later stop on the same part, staff and number only in generated working copies. The original download stays intact. `js/pdf-generated-scan.js` reports scan warnings and retries a layout error only on a matching full scan without existing boxes or custom mappings. `js/pdf-scan-layout.js` checks the independent PDF detections against measure labels, printable widths and page starts. It keeps the generated score’s ordinal keys and leaves missing bars out of the draft. A separate blank lower part is eligible only when its measure labels agree with the playable upper part.

## Automatic beat guide

`js/pdf-xml-beats.js` groups visible written notes by onset within each part and retains staff, pitch, alteration, transposition, clef and spacing. `js/pdf-pitch-match.js` projects from the right barline, checks onset against the player and looks for noteheads at the written staff height. A printed clef can override the source clef. The matcher checks individual PDF glyphs or the grayscale pixels around the expected head. At least 70% of columns need independent support. A lone attack requires direct evidence. Estimates require two confirmed neighbors or other confirmed attacks in the same measure. If staff geometry is unavailable, the previous rhythm and spacing checks still apply. The horizontal strips remain temporary. The companion loads the layout once when opening the PDF, including saved attachments. Custom repeat mappings keep the track-based guide.

For two aligned MusicXML parts, `pairedXmlBeats` checks part IDs, stable staff counts, measure widths and durations. It maps local staff numbers into score order. A single staff paired with a grand staff requires three five-line staves inside the PDF box. On a reduced upper staff, the measured spacing helps check octave shifts. A faint hollow head at the end of a PDF text run requires ink at the selected pitch and a verified head at the same time and column in the other part. The matcher keeps the selected head’s position. For staggered chords it picks the verified head nearest the median predicted center. These three-staff checks never infer a cursor from a lone guitar staff or an estimated position. [Validation](DEV-NOTES.md#three-staff-beat-and-cursor-checks)

The horizontal strip needs only a companion PDF, its boxes and the digital score. `js/pdf-beat-mapping.js` groups attacks by onset and checks repeated visits against the same printed box. `js/pdf-beat-placement.js` searches a five-line staff at the expected guitar pitches. For a verified notation and TAB pair, the matcher can align a grace-delayed principal with its written chord, retain displaced unisons and test an isolated chord against multiple printed pitches. The editor shares the performed clock only where the written keys and pitches agree.

`js/pdf-tab-beats.js` checks the explicit staff layout and matching pitch sets at every onset. `js/pdf-tab-digits.js` supplies fret columns to the PDF fingering reader and the guide. Only a complete sequence of chords in one supported tuning with compatible times, spacing and existing anchors can fill gaps. Ambiguous starts use a short dashed timing estimate. Positions are display data.

Separately, `readTabDoublings` in `js/musicxml-repair.js` checks paired MusicXML entries. `js/score-playback.js` verifies native times, durations and fingering on each visit. The detached timeline can correct an open-string conflict of up to a whole tone when both written copies agree. `js/attack-rules.js` shares a grading slot between copies and keeps separate Hex strings. `js/pdf-attack-index.js` recognizes the exact prior pitch signature on the same source to preserve saved marks. The native player, tuning and score file stay unchanged.

`js/pdf-reading-pages.js` centers live and review markers on matched noteheads. Compatible saved points take priority by playback visit and tick, independent of the vertical cursor switch. Markers span 1.25 staff spaces, limited by close neighbors and box edges. Width falls back to 12.5 MusicXML tenths or one percent of the page when no staff is detectable. Unmatched attacks and rests get a short dashed estimate at the timing onset, allowing for the clef inset. Ties use their verified head or hold the previous marker in the neutral active color. A seek clears the hold. Nearby pages are processed one at a time, yielding between batches of measures. The reader reuses the grayscale page for image-only insets, releases the pixels and keeps normalized results in memory across zoom changes. Changing the page, boxes or score data invalidates stale work. This pass saves no positions and changes neither the practice sessions nor playback.

## Printed note positions

Scores → PDF → Practice markers opens the optional Precise note cursor dialog in `js/pdf-editor-layout.js`. `js/pdf-positions.js` handles setup, scan reuse and managing saved positions for the current track separately from marking measures. Manual imports and launcher exports share the bounded MXL reader, layout matcher and draft editor. The optional local launcher routes same-origin requests to `desktop-audiveris.cjs` for one temporary recognition job at a time. Hosted and Live Server sessions can import manually. The recording room has no recognition or graded cursor.

`pdfWrittenPart` supplies plain written beats for the selected track. `js/pdf-attack-index.js` groups simultaneous attacks, retains actual playback ticks for every visit and checks mapped printed bars against the written onset and pitch signature. A consistent octave difference may inform layout matching only. Conflicting visits, stale signatures, missing points and unmapped visits suppress the cursor. This path never edits pitch, repeat order, the Wait session or playback.

`js/pdf-audiveris.js` uses upper notation geometry where detectable above six-line TAB. Measure boxes can still span both staves. Each accepted position retains its own frame and normalized coordinate. `js/pdf-highlight-review.js` edits a draft, with a guitar reference staff and optional string/fret labels. The editor pads only the vertical preview area to show ledger notes. The original horizontal span still maps clicks and saved marks. Only left-to-right placements can enter the draft. Clicking the print and accepting a suggestion share the same optional advance to the next gap. Previewing a suggestion leaves the draft untouched. Reimport preserves reviewed marks and leaves conflicting automatic matches blank. The page reader projects the current attack independently of the beat guide's visibility. The attachment stores per-track anchors and visibility plus shared box visibility. Local recall and library backups validate these through `js/pdf-markers.js`. Version 5 can carry companion PDFs alongside standalone recording rows.

In the desktop Scores menu, CSS gives each visible top action an equal-width column. The folder and score lists share the space available below the menu controls and scroll independently. Phones retain a stacked library layout. In Dark, `assets/styles/appearance.css` uses muted text on unavailable menu labels and controls so group and control opacity do not compound.

Dropping a single score or PDF on the empty notation pane uses the picker’s open path. A digital score accompanied by a PDF or recording can also replace the current score. `app-bootstrap.js` carries the attachments with the native load request and consumes them once when both the timeline and player are ready. With a recording, the sync editor hides the attached PDF until editing ends. A new unmarked PDF opens in marking mode. Existing mappings and deliberately cleared pairs keep their usual behavior.

`pdf-companion.js` updates the View warning on PDF load, box changes and detach. The amber dot means zero saved measure boxes. Suggestions do not count. `pdf-view-layout.js` keeps the selected reading view separate from the visible pane while marking. View → Mark measures and the Scores shortcut share the same action. From Notation, finishing or accepting the marks restores notation unless the player explicitly chose a different view.

The alphaTab host handles digital score following for Wait. After a target seek reaches the native player and its cursor layout completes, the host compares the rendered measure with the notation pane's visible area. With Auto-scroll enabled, it delegates a clipped measure to the active layout's scroll handler. A new seek supersedes queued work. Wait grading and the companion PDF follow their own target updates.

The companion PDF shares one beat guide between PDF and Split. Live results use the current and previous playback visit, with the current visit taking priority on a reused printed box. Paused and completed review projects recorded wrong attacks and finalized misses across the attempt, merging identical printed segments on repeats. The guide reuses visible strip geometry across updates. Each strip sits above its box at 14 CSS pixels.

During active practice, `scoreFeedbackWindow` keeps correct marks near the cursor and extends red staff and tab history through the current and previous playback measure visits. A still-held wrong attack keeps its existing live feedback. The visit index follows repeats and uses the playback timeline during rests. Pause and completion project the full attempt and expose the mistake list. Capture snapshots retain the displayed marks and the trainer's full grading evidence. The alphaTab host reconciles staff and tab feedback by written note ID. It reuses each unchanged note's SVG and native geometry across MIDI and cursor updates. Separate drawing layers preserve the order of highlights, fret numbers and wrong pitches. Native score layout and display visibility changes invalidate the drawing.

Wait judges a collected stroke once its MIDI-time chord window has elapsed. The next active clock check can finish an eligible chord even when the browser runs late. If another MIDI message arrives first, Wait checks the preceding stroke before applying that message. An attack exactly at the window boundary can still complete the chord. Together still requires the original attempt to qualify within its configured window. Realtime uses its own clock and settlement cutoff.

Practice preferences store a separate fishmanHexWait tolerance profile in localStorage. Device name or manufacturer, Hex input and Wait mode select it. Legacy global fields seed the profile where present. Switching context restores its settings before session configuration. Device-specific bend range and brief-error controls use MIDI device storage.

Wait start, an idle new attempt, and the idle note preview share the two-tick tolerance used to acknowledge native seeks. An exact onset takes precedence over a nearby earlier attack.

Wait's ringingBeforeRake preference permits a partial immediately before a written X on an identical four-pitch repeat with Two or Three held notes. The gesture must supply exactly one fresh correct pitch and two verified held pitches. A pending or counted wrong note blocks the option. WaitSession preserves the missing pitch and the two held sources in history and MIDI capture, using the existing partial scoring and score marks. Full matches take priority. The post-X preference is independent.

For the preceding repeat in the same run, Hex can verify one tone at the start of the stroke. Its source on the written string must match the previous credited onset and release within 10 ms of the new burst. Wait retains the release on that burst, clears it on a replacement attack on the channel, and records the release time when used. The other two held sources must still be live. This exception cannot bridge a practice break. Realtime uses its original recognition rules.

WaitSession settles optional post-rake partials after the chord window. The preceding all-X record must have completed, with no practice break. Four or more distinct pitch slots are required. Every pitch except one must have a matching attack in the same burst. Pending or counted off-target attacks block settlement. History and capture retain the number confirmed and the missing pitch. The summary gives the latest partial's actual count. The Fishman Hex Wait profile enables this preference on first use.

Before a written X, Collect checks for a clipped strum on a repeated pitched chord. All collected hits must belong to one burst, include two overlapping attacks and have matching releases within 80 ms of their onsets. A new burst after the collection window and at least 60 ms of silence from those notes starts a fresh attempt. This preserves ordinary one-at-a-time collection and sustained chord tones.

Pitch settling is a practice preference, separate from per-device wheel range and brief errors. `pitchSettlingMs` accepts 0, 40, 65, 80 or 100 real milliseconds. General and Soloing use 65, Chords uses 80. A missing stored choice inherits the profile default. Zero disables onset correction without disabling marked connections or written bend ranges. [Replay evidence](DEV-NOTES.md#pitch-settling-and-chord-replays)

`WaitSession` and `RealtimeSession` keep an isolated one-semitone error pending while its raw note is held. The measured pitch must reach the destination within 0.10 semitone by the deadline. Both modes grade by pitch. Poly requires exclusive channel use, including keys down before Play, and never saves a pitch offset for the next attack. Release, replacement, overlap, retry and session boundaries cancel that opportunity. The optional brief filter uses its own release threshold. A short settling window alone never forgives a release.

The original attack time determines eligibility and Realtime latency. A pending pitch can finish after the attack window without reopening it to new attacks. A Together retry invalidates the previous attempt. When a correction completes a chord, the tail guard for the following X starts at confirmation time. Wider Hex corrections retain their 60 ms maximum, shortened by stricter settings. Marked connections retain their independent 60 ms guards.

Wait Hex can retain a range-filtered attack in its per-channel onset map while the original target and Together attempt remain current. Within the selected window capped at 60 ms, a measured pitch matching a pending slot on the written string can enter normal attack grading at its original timestamp, including strum-tail checks. Release and replacement invalidate the onset. The capture keeps the raw range decision and records the subsequent pitch correction. Realtime keeps its existing target-window treatment for range-filtered attacks.

Wait's Two setting has an effective cap of three verified ringing tones when the next attack group is all-X and there is no intervening practice break. The shared settlement check still requires an identical completed previous chord, a fresh matching gesture and live held evidence for every missing tone. Realtime uses its configured cap. The exception is derived during settlement and is never written into the player's preferences.

Wait's Two/Three held-note policy can refresh the ringing source of an already credited pitch from a different Hex channel when the new attack maps to its written string and the chord contains exactly one slot for that pitch. The original graded attack keeps its identity. Settlement verifies the refreshed channel, pitch and onset are still held before supporting a consecutive identical chord.

When a fresh attack completes a multi-pitch Wait target immediately before a written all-X target, Wait attributes attacks within the next 60 ms (or the shorter configured chord window) to the completed stroke. The interval starts at completion. See the [December 14 Hex retrigger exception](#midi-strums-and-repeated-chords). The next eligible attack can satisfy the X. Completions via settled held-note support retain their existing timing.

The MIDI recorder keeps score-target descriptions by event object for the current capture. It retains the latest published feedback for marked, stopped and limit snapshots, copying the relevant feedback marks for each individual message. The live count refreshes at most five times per second during input plus immediate control and limit updates. Export includes the initial tolerance settings and the effective values on each message, including Wait chord mode and window.

Book mode (use score line breaks) preserves authored GP row counts or MusicXML new-system breaks shared by the visible tracks. All layouts use the saved note spacing. Trainer measures the widest authored row and gives the stock renderer a shared width. Short rows can stretch to fill it. The host follows native measure bounds on bar changes, including backward jumps. A forced reveal of the first measure on a line uses the same left alignment as entering the line during playback. Fit to window is the default and the fallback for ungrouped files.

The host applies the saved notation/tab spacing preset through native stretch force, rhythmic spacing ratio and engraving padding whenever it applies the score layout.

The alphaTab host resolves the saved score layout for the visible tracks. Single line uses native horizontal layout and measure-edge scrolling. File grouping uses native Parchment when the model carries row counts or a distinguishable default. Common explicit breaks alone use Page layout. With neither row counts nor common breaks, a model default of three is treated as ungrouped.

Whole-recording and ranged Auto-sync share the same local, embedded and readable URL analysis path. The browser fetches a direct recording into a Blob. Large or long inputs open the primary audio track with Mediabunny's seekable Blob reader. Eight-second offline audio renders place decoded packets at their original times, resample to the matcher rate and preserve channel separation for energy selection. The analysis identifier uses the library's block-based recording fingerprint across the entire file, cached for the selected File. Smaller recordings retain their existing raw SHA-256 identifier. Pin refinement and PDF passage comparisons also read the needed interval. Local waveform drawing accumulates peak bins progressively for large or long recordings and cancels on replacement. Ranged searches retain their features on a relative frame index so a late start does not allocate storage for the preceding hours.

Audio suggestions can limit matching to a playhead-defined range scoped to the loaded score and recording. The decoder chooses a channel using energy inside that range. The worker receives only the selected samples, with leading silence up to one analysis frame to align the feature grid. The controller translates takes and interior recording anchors back to the original recording clock for preview, refinement, draft review and saved timing. The source fingerprint covers the entire file. A ranged feature set belongs to that search result. Full-recording refinement acquires full features separately.

The companion PDF controller chooses Notation, PDF or Side by side in the top toolbar. The view layout keeps both original scroll containers mounted and makes the notation inert only in PDF-only view. In split mode, a grid divides the score area independently of the recording and instrument panels. Dragging moves a guide until release, then the two readers resize once. All modes share the loaded score, pending PDF edits, playback clock, loop and practice session. Opening Media Sync temporarily shows notation and closing it restores the selected layout.

Notation and companion PDF zoom are separate browser display preferences. Older preferences initialize PDF zoom from the saved notation value. The PDF footer updates only the PDF reader on slider release. Page canvases stay limited to nearby pages. PDF auto-scroll uses mapped boxes on both axes. For an oversized measure the active beat strip provides the horizontal destination, including in Wait. With Auto-scroll off, neither a new measure nor a new beat changes the PDF scroll position.

Practice preferences store separate Play and Resume switches, initially on. Older settings supply the combined choice for both. A pause selects Resume unless a seek, reset or new score starts a fresh run. Wait tracks its paused gate separately. The Realtime recording-break switch starts on. The independent loop repeat switch starts off. Loop Count-in persists separately from the score’s range and enabled state. The alphaTab host pauses the provider while counting, scales the Realtime click interval to the local score-to-recording mapping and speed, and holds the recording time across native Pause acknowledgements. A forward clock crossing from a gap into music can request one count at the start of the passage. The independent editor preview continues to use its audition transport.

The recording count uses the local mapped pulse up to twice the written beat duration. Longer stretches use the score tempo at the start position. Playback speed applies once in either case. Realtime recording clicks use the recording and metronome volume controls. The host decodes the bundled Sonivox click once and schedules it on the audio clock for both count-in and the Wait metronome.

The Audio mixer groups tracks by shared channels. The alphaTab host indexes generated MIDI program and bank changes on the first sound override, retains their original values, and reloads the synth MIDI when the user selects a sound. It keeps the score model, cached traversal and grading timeline intact. The responsive toolbar checks each overflow trigger's visibility when layout changes to determine which shortcuts appear in More.

The Scores dropdowns use native popovers. `js/toolbar-ui.js` positions each open list in viewport coordinates from its trigger, including when the Scores panel scrolls or the window resizes.

Auto-sync can apply ready timing while Media Sync remains open. The editor retains its grading pause until the user chooses Finish editing.

## Practice controls and score replacement

`js/practice-suggestions.js` groups graded errors by playback visit. Each affected onset contributes a one-measure margin on both sides. Overlapping passages combine before ranking the top three. A completed Wait loop reads only the previous pass in the published feedback history. The live grade, note states and timing remain owned by the trainers. History buttons check the original file hash, practice track and traversal length before using a stored range.

`js/loop-controls.js` keeps the pre-review bounds and enable flag on the current loop. Suggested ranges follow the normal paused range and recording projection path, with Speed Trainer stopped at the current tempo. Automatic writes are suppressed until the player saves the temporary range or returns to the previous loop. Loading a fresh score replaces the entire loop object.

`js/practice-backup.js` adds an optional versioned practice section to the portable library. Both export paths include only persisted loops matching the exported content. PDF selections require the recording identity and an exact timed passage for active loops. Full exports include the global history. After IndexedDB commits, import derives loop keys from verified scores and applies missing selections. `js/practice-history-data.js` filters summary fields, removes exact duplicates and retains the newest 50. Older files omit this section. Blocked browser storage produces a warning without reversing the library transaction.

`js/practice-overview.js` projects the current mode and grade into the status button beside Settings. The existing tempo controller supplies speed and effective BPM. Loop shows its own range, with a compact indicator in status when the toolbar collapses. The results panel shows live totals and only builds measure and note details for paused or completed attempts. A previous review keeps its original totals and passage context across seeks. `js/toolbar-ui.js` handles the separate results panel and opens the existing Practice history from its History button.

The workspace fills the available width. Its 4px row gap separates the score from the instrument. `js/workspace-panels.js` reads the CSS gap when fitting panels around the minimum score height. Instrument padding, resize handles and the split pane divider are independent of this gap.

`js/score-loops.js` stores the enabled flag, playback indices and traversal length under the existing original file hash. Loading a score arms a single restore when the native player is ready. An enabled range uses the normal range and recording projection path. A disabled selection restores only the fields. Accepted edits update browser storage. Count-in, speed training and grades stay outside the saved loop. The standalone PDF player keys its selection by both file identities and rechecks the timed passage before enabling a saved take. Neither path starts playback.

The results action shares the toolbar Reset path. It clears the attempt and held input, cues the score or active loop and waits for Play. `js/practice-history.js` reads published totals at completion and records the previous Wait pass when a loop rolls over. Realtime publishes before any Speed Trainer increase and requests a UI refresh after late errors settle. The list retains up to 50 completed attempts with graded input. It excludes MIDI messages, score contents, listening and incomplete takes. These summaries and loops are local to the browser origin and separate from library data.

The welcome screen uses size queries on the empty notation pane so manual sizing also changes how many recent entries fit. Both instrument views share a single frame. The score and split layout reuse their original border boxes. PDF frames inside split and standalone views ignore pointer input and take no layout space. The instrument panel’s × and the score’s restore button dispatch the same Display visibility change. `fretboard-controls.js` uses the actual instrument name, including a temporary keyboard. `pdf-view-layout.js` measures the zoom bar so the shortcut stays above it and moves to the notation pane in a narrow split. The shortcut stays hidden during PDF marking and sync editing. The tempo panel supplies the same percentage and rounded BPM to the toolbar, More and compact practice summary.

`js/practice-overview.js` projects connection, mode, tempo, loop range and results from existing state. The pause and completion review uses trainer history and missed note states. Listen only is temporary Realtime state. A toggle pauses playback and resets the attempt. Targets continue to follow the player while the grading clock and note handlers skip the take. The next score or mode change clears the switch. No preference or pitch rule changes.

Loop controls keep disabled-loop endpoints separate from applying a range. Realtime publishes totals once per synchronous update. Each synth clock tick still checks for held support, pending errors and expired targets. Unchanged ticks reuse the previous history and note colors. Recording playback, MIDI changes, seeks and resets retain full updates. A weak map caches the fretboard beat list by event array, track and loop endpoints. Browsing finds the target in playback order using binary search.

During retry preparation, Practice keeps the rendered breakdown and a reference to its score, track and mode. Navigating the score, stepping on the fretboard or choosing a loop can reset the live attempt while the previous breakdown remains visible. Playback, reset, clear, changed practice settings or a different score invalidate the review. No results are written to storage or fed back into grading. In the compact layout, the Practice panel also reports mode, tempo and loop state.

For an enabled loop, `loop-controls.js` previews pointer motion locally and sends one changed range on release. Canceling, losing capture or replacing the timeline discards the preview. Keyboard control and direct score selection stay immediate. Native loop correction ignores premature zero-tick seeks during external player initialization.

For a replacement score, the host prepares another native player in a hidden layout of the current width. It waits for rendered notation, the generated MIDI, the playback timeline and player readiness before asking Media Sync for permission to switch. Failure, timeout, cancellation or supersession discards this player. Until the switch the original player, grade, attachments and editor history are intact. During a successful handoff, the host moves the prepared notation into view, retires the original player and binds live events. This briefly requires memory for two scores and players. First loads use the original single-player path. See [native adapter checks](ALPHATAB-UPGRADES.md#replacement-score-loading).

The welcome screen reuses the file picker, First notes demo, Settings and Help. The library caches up to three saved IDs with display titles and folder labels in local storage. Successful opens and saves update this list. Standalone PDF practice reports successful opens and saves to the parent. Selecting a shortcut loads the current library record and attachments by ID. Catalog refresh reconciles labels and removes missing shortcuts.

The Scores menu defers its catalog read until opened. IndexedDB schema 6 joins two key cursors on score ID for title, filename, hash and folder membership. Only the one-time index build needs to examine existing score rows. Writes maintain the indexes transactionally. Backup and restore still use full content. PDF + recording compares local timing with the last explicit library save, including before backup when the local data is available.

## Optional fingering for MIDI and MusicXML

MIDI and MusicXML (including MXL) support PDF fingering. The Guitar Pro companion remains MIDI-only. The attached-PDF option uses the existing PDF.js document and six-line staff detector. When a text item contains multiple fret numbers, `js/pdf-tab-fingering.js` separates them only if the bands of ink beside the string confirm each token’s location and digit count. An unreadable run interrupts matching. The controls cache the printed columns for the open document and rematch when the practice part or tuning changes.

The reader compares ordered phrases of 8–32 attacks with at least three distinct pitch combinations. A uniquely matched phrase at a system’s edge can locate the contiguous attacks on an adjacent repetitive system on the same page. All pitches and candidate fingerings must agree. When the print doubles a single MIDI note, each written position carries that note’s feedback ID in the fretboard projection. If the MIDI has multiple notes of the same pitch, their counts must match the printed positions for individual assignment. Practice sessions use the original digital score events. The library stores the PDF fingerprint and tuning alongside the attachment. Reopening derives the positions again.

The host reads the secondary Guitar Pro score with a separate MIDI generator and playback lookup. Fingering controls match full, repeat-expanded practice events by ordered chords, then match sufficiently distinctive runs across displaced barlines. The cached projection uses primary note IDs and the guitar part’s tuning and capo for fretboard display. Loops and browsing reuse the same full-score match. The MIDI player, grading and keyboard use the primary events. Library rows retain the companion filename, part and available file handle. Backup carries the filename and part for reconnection.

## PDF practice and MIDI file import

The private [lesson receiver](LESSON-BRIDGE.md#standard-midi-files) advertises `midiScore: "midi-v1"`. It checks the outer version (2 or 3) and MIDI header and track boundaries before queuing a score. The same file loader handles Bridge and local MIDI. The playback timeline must be ready and the active file must match the incoming name and bytes before the receiver attaches any PDF or reports success.

The companion PDF reader calculates vertical scroll space from the rendered page width. It limits that space to the printed area above the measure and the room left in the viewport after fitting the box. Playback and Reset share this calculation. The Scores menu stores the reading preference in local storage by PDF fingerprint, independently of measure geometry and library backups.

A companion PDF defaults to the written measure of each playback visit. An optional array on the PDF attachment assigns each zero-based playback visit a one-based printed box number or null. The PDF projection, click-to-seek, pass selection, loop shading and Reset use this mapping. The playback timeline, media sync points and MIDI grading keep their original visit identities. Existing geometry-only attachments use the written order. The standalone PDF + recording room continues to use its measure taps.

The companion beat guide selects normalized alphaTab events by playback visit. Wait uses its current grading gate. The guide uses the shortest sounding beat at a shared onset and caps its span at the next sounding onset or barline. Live and completed strips share that geometry. The grouped grading event supplies one result for the whole chord. The reader caches PDF text extraction per nearby page and uses a confirmed first notehead as a separate horizontal anchor. If an image-only page has no glyphs to extract, the reader uses the existing page raster and staff detection to identify a corroborated stem and notehead in the first box of a system. The full measure box remains the click target. Grading history supplies wrong and missed outcomes, and the grader's held input supplies the active color. The guide keeps transient marks by printed box and visit and uses the saved Staff feedback setting.

Full-score box detection keeps a draft for every page. The overview draws all suggested rectangles over the virtualized page canvases. Correct this page uses the existing geometry editor. Changes to box counts flow forward to pages without an explicit first measure. Applying checks the complete mapping against the written score and existing markings before writing it.

Both PDF editors can also detect one or more selected rectangles. PDF.js draws each area into a translated, clipped canvas at the normal detection scale. Staff detection uses the full page width to estimate printed staff spacing. The detector converts proposals back to page-relative coordinates and groups them by page, retaining selection order within each page. Multi-area review uses one starting measure and renumbers subsequent pages when a correction changes the box count. Acceptance validates the entire consecutive range against saved measures before one save. Selection rectangles are transient.

Save to Library commits the score, its selected recording reference, and both available alignment profiles in one IndexedDB transaction. A browser file handle takes precedence for local recordings. A File from the fallback picker is stored separately by score ID so listing scores and exporting a backup avoid reading recording bytes. Replacement and deletion release that copy. A local recording identity uses SHA-256 over the ordered SHA-256 digests of fixed 4 MiB blocks. Reconnecting an identical file updates the link and matching profiles together. Online relocation uses explicit confirmation and the saved profile duration.

The instrument panel uses the shared display preference `instrumentView`. When `#keyboard-content` is visible, `workspace-panels.css` places the existing controls alongside the resize handle above the keys. The keyboard fills the remaining panel space. This also covers the temporary keyboard offer without changing the fretboard or recording editor layout. Its keyboard projects the selected practice event, per-note credit, held input and live wrong pitches independently of string positions and PDF geometry. The same MIDI router and Wait/Realtime graders drive both views.

`needsKeyboardOffer` checks the selected part across the full playback timeline when practice targets are rebuilt. It uses the same tuning, string and fret limits as the neck renderer. Missing positions at an individual beat or within a loop never trigger a new suggestion. Matched fingering from a companion score or TAB PDF suppresses the offer. `fretboard-controls.js` keeps a temporary keyboard choice scoped to the selected track object. The effective view drives both the gear and rendering. Only explicit menu choices update the stored instrument preference.

White keys share the keyboard width equally and black keys straddle their white-key divisions. The narrow layout groups active pitch labels under the keys.

When two neighboring estimates shift by nearly the same amount, the PDF reviewer checks up to four surrounding bars of bass attacks. Strong repetition at both half-bar and full-bar intervals near the tapped tempo supports keeping even spacing. This check runs on candidate pairs during audio review. The listener can still audition every audio estimate.

The PDF timing worker returns the full set of audio estimates and a conservative set for review. A suggested move requires a strong local bass attack, weak attacks at the evenly spaced start, and a neighboring interior start supporting a similar shift in the same direction. For pairs beside either tap, the worker also checks for an intervening bass attack and a strong continuation of that faster pulse. If the two rhythms compete, the reviewer keeps even spacing for that pair and suggests adding a tap. Passages with just one interior start always recommend even spacing. The reviewer can still audition the full set. Only an explicit apply action writes timing.

Opening a PDF through the score picker opens the standalone PDF + recording document in a modal, also available directly from Scores. It mounts the same page renderer and box editor as the companion workflow. Automatic discovery runs sequentially on first open. The recording document owns its native media element and realtime loop. The dialog retains its iframe when closed and pauses its media. Back to trainer hides sync controls inside the playback view. The library stores PDF bytes and timing with the score row with an optional local recording handle. IndexedDB schema 5 deletes old recording copies belonging to standalone PDF entries and preserves their metadata. Browsers without file handles reconnect through the file picker. Version 5 backups carry the PDF and timing and can reconnect to the source recording. Box keys use the PDF fingerprint. Tap keys additionally use a recording identity derived from file length and small samples at each end. Before an explicit library save, the browser stores geometry and timestamps for the file pair.

`pdf-recording-timing.js` interpolates written measure starts between recording-time taps. A marked passage end closes the final measure and leaves a gap until the next start. A recorded repeat writes the first pass end and repeated start at one timestamp, ordered end first. Loops require consecutive timed measures in one span of recording time. Bulk shifts change anchor measure numbers within an inclusive range and validate destination boxes before applying. Clearing writes an empty anchor list so the library fallback cannot restore cleared taps. Derived timing is recalculated after either action. Playback rate changes the media clock's speed while preserving all stored times.

In PDF + recording, an explicit comparison decodes the selected media locally and passes only the chosen passage samples to a browser worker. The worker searches for a sequence of attacks between the two fixed endpoints. The room stores accepted interior times separately from taps, keyed to both endpoint measures, times and end-marker state. A changed or split passage falls back to interpolation. Seek, highlighting and loops share the resulting intervals. Comparison supports 2–16 measures over at most 90 seconds per passage in recordings of any length.

`js/pdf-companion.js` shares a continuous page stack with the PDF + recording room. `js/pdf-reading-pages.js` reserves each page’s actual aspect ratio and renders nearby canvases on demand with the bundled PDF.js worker. Distant pages release their canvas memory. A whole-score review displays boxes on every page. The editable overlay follows the selected correction page. PDF + recording reads the trainer’s saved zoom and auto-scroll settings.

For a playable score with a companion PDF, Reset passes the destination tick to the reader. With auto-scroll enabled, the reader looks up its written measure and reveals its box even when the playback measure has stayed the same.

The companion reader follows scrolling in reading mode. The page selector stays in the marking toolbar and reflects the current page when marking starts. The standalone recording room keeps its own on-page controls. The PDF menu exposes separate box, position and full reset actions. `js/pdf-positions.js` checks saved anchors for the current practice selection independently of automatic beat visibility. `js/pdf-companion.js` briefly introduces beat markers after the first measure boxes when the guide is enabled. Scan notices take precedence.

**Reset all PDF markings** saves an empty box map through the same score/PDF fingerprint pair and matching library attachment used for individual box edits. A missing map starts measure setup on first attachment. An empty saved map opens in reading mode. The menu keeps **Mark measures** visible throughout setup and after a clear. Re-entering the editor reuses any pending scan. The three clear commands keep the menu open so the player can choose the next step. Standalone PDF + recording retains its own initial scan behavior.

The companion measure overlay reads the repeat-expanded timeline and existing practice target. Its normalized rectangles use the written measure number, so repeated visits reuse the box. Direct file sessions cache rectangles under fingerprints of both files. Save to Library stores a PDF blob by content hash and marks the score row with its chosen edition and boxes. Deleting the last reference releases the blob. Library reopening waits for the active score and timeline before restoring attachments. Local recording handles stay in IndexedDB. The portable reference identifies the recording, and the separate saved profile owns its sync points. Opening Media Sync temporarily exposes the interactive native score. The Loop menu uses the same transport in both views.

Opening a MIDI invokes `js/midi-score-import.js` on demand. The standalone webmscore worker returns MusicXML for the host's native score loader, then terminates. The library and media sync retain the original MIDI identity. The virtual fretboard uses its existing tuning and written position requirements. Expected pitch names in the PDF use the trainer's current event and Wait note states.

Both PDF workflows load `pdf-measure-detection.js` on demand. Discovery rasterizes one page at a time at a bounded resolution independent of display zoom. The detector compares strokes on notation and TAB. On two five-line staves, it prefers barlines spanning the gap and checks separated strokes for note stems. Two distinct connecting bars can identify a pair without its left brace. Detection uses no digital measure count.

For three or more five-line staves the scanner follows a continuous opening stroke, checks for another shared vertical stroke and uses the adjacent pair with the most connecting bars. Interior dividers require support on every staff. Boxes span the group in print order. The scanner leaves attached notation and TAB pairs on the previous path. Instrument names and practice assignments are irrelevant to this geometry.

`pdf-scan-hints.js` compares the whole-score draft with page breaks, system breaks and widths from one complete part in the original MusicXML. The companion reads MXL through the existing bounded extractor. It retains matching PDF edges and only proposes joins or splits when the remaining dividers agree, with at least one confirmed interior divider on that page. Pages with saved markings stay untouched. The first unresolved mismatch gets an advisory marker. Page scans, excerpts and PDF + recording bypass this comparison.

`js/pdf-scan-review.js` prepares both drafts once and handles comparison, change markers and navigation. Manual edits keep the selected draft. The companion applies the same numbering checks and explicit acceptance path to either version. Markers and alternative drafts stay out of saved data.

`pdf-box-review.js` validates the whole draft for both preview and save. It checks each page against saved boxes, earlier proposals and the written score length. The message uses the printed label, while the mapping keeps one-based written positions. PDF + recording extends the available numbers as needed. Page corrections renumber later unpinned pages. Single-page replacement checks assignments on other pages.

The shared barline control pins the pair's outside edges and clamps each inside width in page coordinates. Clicking a saved box uses the trainer's paused seek on an eligible playback visit. The note selector uses actual practice attacks. Loop shading uses the union of written measures visited by the enabled range.

The standard pin editor can compare optional candidate timings before committing a point edit. Only a local trainer probes for that capability. All review choices are temporary and use the existing recording audition and Undo paths.

Standard point refinement retains recording pitch features in memory when switching between an audio plan and continuous points. It maps the selected repeat-aware score positions to written score times, aligns that interval in the audio worker and commits the interior time changes through the standard editor’s validated Undo history. Selecting another score, recording or practice track invalidates the analysis. A restored profile can lazily extract features from its recording.

In lesson mode, the Auto-sync worker uses the surrounding seven measures to rank competing takes after pinned gap recovery. If the ordinary search returns no candidates, it searches the practice track’s sounding notes through written rests and verifies each four-measure group against the rest of the recording. The Auto-sync button opens these fill proposals as an editable draft for listening before activation.

A failed direct audio read can request the selected recording over a same-window MessageChannel. A compatible sender binds its offer to the recording and trainer document selected for an untimed send. The receiver limits bytes, validates chunks, cancels stale requests and uses the normal duration check and matcher.

Lesson audio drafts use normalized selected visits as fixed pins for an optional missing-measure search. The draft builder loads this search on demand. Suggestions and alternative performances live in draft evidence, or in working draft data after replacing a mapping. The practice timeline changes only when the reviewer inserts a take and applies the draft.

Media Sync projects selected audio takes, editable draft coverage and accepted visits onto the video seek bar. The analyzer and its reviewer share a manual measure form keyed by expanded score visit. Adding a visit in review updates adjacent gap references and goes through draft undo history.

Reviewed recording practice projects attacks into each continuous group of synced measures. Recording hit windows and note endpoints stop at the end of that group. Tied continuations have no attack target. Reviewed passages also keep synced attacks when a let-ring or expressive release is uncertain at a cut. If carry from an earlier note makes a no-attack rest unprovable, the reviewed plan leaves that visit unmapped. Synth practice still uses the complete written tie chain. Reviewed passages may omit measures. External verified timing retains its own validation.

## Optional audio-based sync suggestions

`audio-sync-controls.js` places Sync Range, Mode, Auto-sync and Review matches in keyboard and visual order. Auto-sync and Analyze for review share one search with the same range and mode. Only the decision to apply the suggested choices immediately differs. Review matches offers one row per score pass, a bounded Preview match and Follow this performance for successive unambiguous matches. The optional passage and missing measure forms expand above the list. Opening the timed measures editor creates a working draft, with the existing replacement warning for unsaved edits and Undo for updates to a draft. On browsers that support `::details-content`, the panels expand beneath the controls without moving their summaries. Small screens can wrap the row.

`createRecordingSearch` in `audio-sync-range.js` takes seconds from the recording clock or parses typed seconds and clock times. Mark start and Mark end copy the recording position and announce the selected clock without starting analysis. The Sync Range summary follows the selected option. Part of recording shows the two clocks even when they cover the whole file. Only a valid, narrower interval supplies bounds to analysis and both Fit selection controls. While Sync Range is open, its controls occupy the point row. Back to points closes the panel and retains the limits. Invalid entries block both analysis actions. The editor preserves typed text during playback, keeps the unrounded media duration for a default end, and resets to Full recording on a score or source change. A different search clears previous match suggestions while applied timing stays in place. The initial query covers the selected practice track in playback order. After analysis, `createPassageRange` selects measure passes for refinement within the searched audio.

The three rows in `index.html` and `media-sync.css` group session actions, analysis and horizontal zoom, then the active point, gap or boundary controls. The top-row Reset timing and its Load / options counterpart share one readiness check and confirmation handler. The ±50 ms buttons sit beside Move/Stretch. Their label displays the current point time or active group. Dragging and nudging share the Move/Stretch scope and start at the stored offsets. Use playhead copies a time into the field beside Add or Update. Only that action applies it. Timed measures has one Play/Pause toggle that keeps the paused position. `media-gap-review.js` replaces the point row during review. `media-timeline.js` resolves anchors once per redraw, indexes them by measure and occurrence, and calculates the same bounded zoom window for the waveform and draft chart. `draft-timeline.js` keeps the advanced tools below the chart. `markDraftBreak` in `draft-alignment.js` adjusts both music edges through the existing validated edit path in one undo operation. It can replace an automatic gap between visits. Labeled intervals, rests and interior anchors are protected.

`continuous-alignment.js` keeps the first and last matched visits of a single performance. The controller uses it after Continuous analysis, on acceptance of reviewed takes, and when switching existing audio matches to Continuous. A jump much longer than expected at the neighboring tempos requires a range or an explicit choice before joining. `continuousSyncPoints` with edge estimation disabled preserves interior anchors and prefers the next downbeat at a shared tick. A missing visit with no intervening time is interpolated from the preceding distinct anchor. The separate manual Fill gaps action in Lesson can estimate missing score ends from the nearest performance tempo. Imported plans and marked breaks are excluded from conversion.

The editable points compile into a reviewed plan with contiguous visits, including repeats. The host receives this plan for transport and grading. This keeps estimates inside the played span and excludes unmatched score ends. `filledGapTimes` projects the highlighted areas and preview times through the current boundaries after every edit, undo and redo. A Continuous profile retains the playable timingPlan plus the original audio matches and sparse points under `continuous`. Both enter the alignment fingerprint. On load the controller rechecks score and recording identity and requires the rebuilt plan to agree with the saved one. Ordinary profiles keep their original format and fingerprint. Comparing the two versions keeps separate point history, selection, profile identity and unsaved state. Save profile writes the active version. Save to Library can write both applied versions.

In lesson mode the final audio-worker stage snapshots the selected takes. For a gap between them, `audio-sync-pinned-phrases.js` compares the written duration with the local tempo and checks that an additional selected measure within four visits on each side agrees with the extrapolated timing. Only then does it compare the audio pitch classes with the score through successive three-bar windows. It appends a candidate for every missing visit together, preserving existing choices and pins.

Both analysis actions pass the selected analysis mode to the worker. Only Continuous imports `audio-sync-continuous.js`. It starts with the existing take choices, aligns the score with the recording between neighboring matched measure boundaries and checks the opening and final sustained harmony independently. Two score-to-audio paths must agree on bar boundaries. The worker checks pitch changes, sounding harmony and repeated attacks before selecting a recovered visit. Weaker candidates require manual selection.

For a held closing chord followed by empty bars, `audio-sync-ending.js` checks its recorded onset and release against the final sounding bar. Within a bounded window after a preceding match, it compares the ordered changes in amplitude at the written MIDI pitches using two lengths of score context, one including the first overtone. Both must agree on distinct downbeat attacks and surrounding notes before timing the last two sounding bars. An earlier unprotected automatic choice wholly inside that chord can stay available as an alternate. Manual pins, other matches, and the empty trailing bars retain their assignments.

A selected visit may carry up to two interior note attacks where the measured timing departs from a straight line between bar lines. The score adapter converts their score times to ticks. Match preview, seeking and the resulting draft use those interior anchors. In Lesson, unselected visits remain outside grading.

The Auto-sync worker loads `audio-sync-chord-takes.js` on demand with its other search modules. It recognizes scores that repeat a progression with changes in chord voicing or strum rate. When earlier measure candidates suggest a skipped demonstration after an established opening, it checks candidate passages in score order against strum attacks and the pitch features already computed. The search is bounded to a five-minute recording window. A complete alternative needs corroborating measure candidates and audible changes in the written order. The worker applies the variations together and keeps the previous takes available in the editor.

`audio-sync-ringing.js` inspects short recording windows around a selected opening chord or a final release extrapolated by the chord sequence matcher. It uses the score's held pitches, recorded pitch classes and changes in amplitude. An earlier opening remains available as a new draft choice alongside the original estimate. A final extension requires a recognizable chord tail and an observed exit. Both checks run during initial Auto-sync and leave interior measure boundaries intact.

For a sparse draft, `audio-sync-steady.js` looks for a tempo and offset supported by downbeats across the score. It checks the recorded attacks for a consistent offset and searches each proposed bar in the practice track’s pitch range. Consecutive bars need local pitch evidence and nearby corroborating pins. An upward bend held through a bar can use its written starting pitch followed by a sustained target pitch. `audio-sync-chord-sequence.js` checks fragmented passages of evenly spaced strums by discounting pitches common to every chord and aligning the changing voices to recorded attacks. A competing take with nearly equal support keeps the existing selection. A chord held across the final bar line can use the preceding strums and continued pitch evidence there. Both searches run only on the initial draft, retain prior takes as alternatives and use the existing draft editor.

After gap recovery, `audio-sync-context.js` can compare two longer pitch searches when an incomplete route contains competing takes. Both five- and seven-measure searches use register-limited recording features and repeat-expanded score order. Consecutive agreeing visits can vote for a different take. The final ordered selection reuses matching original times, leaves incompatible visits open and keeps earlier candidates available for editing. `audio-sync-boundaries.js` uses local chord attacks to verify short gaps within newly selected passages and recover a preceding sustained chord when the ordinary and longer scans provide compatible candidates. After both visits change takes, a delayed attack on a single sustained chord can correct a nearly shared boundary using pitch evidence from both sides.

After passage selection and the single-bar backward search, the worker checks one to four missing visits between selected neighbors. For a run, their recording boundaries pin a local alignment. Every bar must independently match the practice track’s changing pitches. The worker adds the entire passage only after all its bars pass. The original takes and their boundaries stay available. This stage consumes decoded samples, score pitches and repeat-expanded visit times. A future companion-score/PDF or Piano Trainer adapter can supply those inputs independently of its renderer. PDF page boxes, OSMD cursor mapping and polyphonic piano validation remain separate tasks.

Skip navigation uses the ordered timed visits or the ordinary first score anchor. The draft editor caches unambiguous music spans on each edit. Navigation uses the active recording transport and preserves grading across a timed-plan gap.

Preview match plays only the selected span while the editor is open. Its score overlay uses the chosen measure visit and time bounds. The ordinary recording cursor is hidden and its clock updates resume after the audition.

Media Sync uses the printed bar label for display in the timeline, matcher and draft review. An unnumbered opening pickup is shown as 0. The underlying score measure and repeat visit keep their existing identities.

The `js/audio-sync-*.js` modules own score queries, spectral analysis, the background worker and take selection. The worker combines single-measure matches with three-measure subsequence dynamic time warping. Playback-order ranking can skip visits and recording gaps. The controls retain pitch features for the current analysis so a new worker can refine a selected passage between exact recording pins using pitches and changes in pitch strength. Workers terminate on completion or cancellation. A written repeat has one row per native visit. Extra takes are alternatives for those rows. Accepted gaps and points use the existing editable draft and undo history.

To remove the feature, revert the audio-suggestions commit, including its editor hooks and tests. Previously accepted mappings use the same timing profile format as other reviewed lessons.

When both original searches return no candidates, the worker calls `audio-sync-rhythm.js`. It compares four sounding measures at several steady tempos across at most eight visits, samples pitches during notes, and retains their rhythmic spacing across rests. Each sounding bar must independently exceed its background pitch agreement. Identical queries reuse results and a fixed work budget bounds the scan. The existing take selection and draft review handle these proposals.

After pinned refinement, the worker also aligns recording frames to a pitch-and-attack reference sampled at written tempo. Both alignments use bounded matrices. A difference above 250 ms can produce a review option inside the two neighboring selected measures. The suggestion UI binds that option to the same refinement and updates both sides of the interior boundary together. The choice and alternate times are temporary; the draft receives only the reviewed visits and anchors.

**Use reviewed timing** is an explicit local choice. A draft can grade fully bounded visits that pass the native validator, including a complete prefix ahead of an open tail. A claimed silent edge can instead remain unplaced. When grading still fails, the main transport plays the recording and uses the same display-only cursor as draft review. This keeps MIDI grading paused and permits playback with an empty score mapping. Reopening Media Sync restores the editable draft.

A locally reviewed draft may use the `reviewed-musical-passages` timing format when playback visits or recording spans are unplaced. Trainer validates score identity, native occurrences, anchors, recording duration and holds at cuts before entering playback. An internal recording gap has no score visit or graded events. Local recording profiles can retain the reviewed plan. Incoming verified lesson plans use the strict compiler.

See [Current status and to-do](TODO.md) for the shipped baseline and pending real-world checks. Dated sections here describe the contracts and decisions at each implementation stage.

The helper import preference applies to online draft lessons after capability and score identity checks. The draft editor owns review and activation. Local recording offers require the import dialog to select a file.

For recording timing, the host binds the MIDI file from alphaTab’s midiLoad event to its playback lookup. The validator pairs note events for the same track, channel, pitch and performed attack. For an otherwise plain let-ring note or an in-measure reciprocal tie, an independently released note can end at the boundary. Written and generated durations must agree on which side of the break the release occurs. Pedals, overlapping MIDI notes, immediate same-string reattacks at the cut and unresolved expressive marks retain the conservative hold check.

The Media Sync editor keeps the editable timestamp independent of the live recording clock. Guide labels use available screen space and selection priority. All original marker hit areas remain available for selection.

## Loop speed training and sync section stretching

`speed-trainer.js` tracks completed passes on the current practice loop. Bootstrap receives the native Finished event for continuous loops and for loops with count-in. It finishes grading the outgoing pass and sets the next speed before the host schedules clicks. A deliberate seek into the middle of a pass excludes that partial pass from speed progression. Pause keeps completed passes. Reset and loop edits restart the progression. The Loop form is available during Realtime synth practice with an enabled range.

`media-timeline.js` calculates both uniform group moves and proportional stretches from the gesture’s original recording times. Stretch pins the last point and bounds compression using the shortest existing interval. `media-controls.js` uses the same result for drag previews, committed drags, buttons and keyboard nudges. Each commit uses ordinary validated sync points and the editor’s existing history and profile format.

## Recording timeline placement

`media-controls.js` stores `wideTimeline` with the existing `gts.mediaLayout` preferences. It moves the recording clock, seek input and contextual skip button between the video panel and a row below the toolbar. Both placements use the same source clock, timing map and seek handlers. Recording info is a temporary disclosure in the video panel and closes when the video is hidden or replaced.

## Reviewed draft actions and explicit media reload — 2026-11-17

The alphaTab maintenance command runs outside the browser. Trainer uses native layout, guards synchronous echoes of omitted-bar seeks and cancels obsolete queued audio starts. Saved marked GP scores use a matched classic/core worker schema. [Updater and compatibility details](ALPHATAB-UPGRADES.md).

`draft-controls.js` owns both acknowledgement and acceptance above `draft-timeline.js`; it compares the current candidate through the existing full compiler with/without stored notices for guidance only. Acceptance still requires the unchanged full report. `media-player.js` treats terminal HTML errors as nonplaying and suppresses obsolete seeks; an explicit bounded/cancellable reload restores the same source's playhead and controls without autoplay. `media-controls.js` preserves visible failure state outside the editor, pauses native transport on error, and revalidates the unchanged plan/anchors against the reloaded duration before clearing recovery state. No protocol, validator, native host, score/reader, grading or persistence-contract change. [Detailed contract](<../../../Lesson Bridge/docs/DRAFT-REVIEW-PLAYBACK.md>).

## Shared literal-donor repeat projection — 2026-11-17

The read-only score-playback simile projection now proves all complete native donor voices, empty padding, tapped/hammer notes, let-ring annotations and exact reciprocal within-bar tied sustains. Native empty and full-rest repeat placeholders are accepted without treating either as recording-silence evidence. Actual tickCache visits determine played endings/order; actual placeholder beat IDs anchor the cursor. Visit-scoped note aliases and voice-specific event IDs preserve unisons and independent targets. Boundary-dependent or missing connections remain explicit selected-track guards, with concrete fallback guidance in practice-engine. Native score/music/MIDI, ordinary timeline arrays, grading and recording safety remain unchanged. [Contract](NATIVE-SIMILE-PRACTICE.md).

## Native simile performed-target projection — 2026-11-17

score-playback.js now proves bounded simple/chained native donor voices before projecting their notes into the actual repeat-bar visit. The score remains read-only. Actual placeholder beat IDs anchor cursor/seek data; occurrence-scoped note aliases isolate ties/feedback, with canonical donor IDs recorded separately. Plain reciprocal within-bar ties remain sustained. Unsupported shapes block partial practice on that selected track with a persistent expanded-score explanation. Native audio/MIDI, ordinary non-simile arrays, recording silence/hold validation and grading policy remain unchanged. [Detailed host contract and limits](NATIVE-SIMILE-PRACTICE.md).

## Marked native-duration tap node 4 — 2026-11-17

The existing GtsTappedHarmonicTicks=-2 GPIF/clone/worker contract now admits stringed Tap/node exactly 4 as a captured +4 interval in Note.harmonicPitch. Unmarked and other node-4 marker values retain native +28; earlier nodes and fixed-duration profiles are unchanged. Native duration, whammy, tie release and grading remain on their existing paths. The prepared-source capability check verifies actual classic/core pitch/identity/whammy and refuses old/mixed/cached readers before an offer. No new codec key, receiver version or playback repair. [Qualified reader patch and tests](ALPHATAB-UPGRADES.md); [coordinated evidence](<../../../Lesson Bridge/docs/NODE4-HARMONIC-RECOVERY.md>).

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

## Independent reference recordings

Strict lesson-v6 recordingMode reference-only requires score plus URL or local-choice recording and forbids syncPoints (including null), timingPlan, draftTiming, keepRecording and extra fields. The receiver advertises lesson 6 and recordingModes [reference-only-v1] only when its independent controller is installed. Existing same-window/origin checks, resource limits, byte/timeline readiness, saved automatic-import preference and mandatory local-file review apply. There is no legacy downgrade or estimated alignment.

app-bootstrap initializes practice-reference.js and injects it into lesson-import.js. The controller owns only an independent HTML/YouTube player, DOM panel and local blob lifetime. It does not consume AppState, alphaTab host, score transport, alignment or grading APIs. Import loads the unchanged score first, then the independent recording; ordinary mediaControls.importLesson is not called. Score-loading invalidation and explicit Unload stop/release it. Temporary reference media is not persisted in score/profile saves. Native controls do not affect score Play/Wait/loops/tempo. No alphaTab or existing v1–5 contract change. [Bridge reference-video contract and saved-case evidence](<../../../Lesson Bridge/docs/PRACTICE-REFERENCE-VIDEO.md>).

## Generated-source explanation plans

The existing strict v4 explanation receiver also accepts a source-generated GP whose music and ties were qualified independently. Its file is hash-bound to a musical-visits-and-explanations plan; the receiver need not infer whether bytes came from an original download or a converter. Native score/timeline, duration, traversal, hold-boundary and recording validation remain mandatory. Source ready-state checks may invoke the loaded reader/pure compiler without app state writes. Existing optional Skip to music seeks from a verified interval to its before-visit start; it does not mutate score notes/ties or practice targets, and it never acts automatically. No runtime/contract/alphaTab change. [Bridge saved-source explanation/skip evidence](<../../../Lesson Bridge/docs/SOUNDSLICE-EXPLANATION-RECOVERY.md>).

## Validated terminal multi-part extent

Numeric GtsPerformedBarTicks=4440 activates a bounded terminal 4/4 clock extension in classic/core. Score.finish validates actual final native voice lengths across 1–8 single-staff guitar/bass tracks, one sounding voice each, minimum nominal 3840, maximum exactly 4440 and only tied continuations/rests after nominal end. Repeat/navigation/swing/free-time/anacrusis/simile ambiguity rejects. Existing clock profiles retain their validation. The common terminal clock retains shorter companion events without padding, and the native timeline reaches the complete tied release and rest. GPIF and worker codecs carry the marker; unmarked files retain native timing. Source complete-part proofs and cached-core capability verification precede prepared Send. No grading/protocol/host change. [Bridge terminal evidence and inventory](<../../../Lesson Bridge/docs/TERMINAL-PART-RECOVERY.md>). [Future port requirements](ALPHATAB-UPGRADES.md).

## Pending terminal-measure extent proposal

The current native GP tick lookup uses nominal duration for the final 4/4 measure even if native voices contain a longer tied tail. The complete 97232 source demonstrates that reading all model notes does not prove Trainer retains the whole sustain. An isolated proposal carries a validated terminal extent through the existing explicit-clock property, preserving each part’s note durations under one maximum included-part terminal clock. This is not installed support; separate authorization and classic/core/worker/native/receiver qualification remain required. [Bridge proposal and isolated evidence](<../../../Lesson Bridge/docs/TERMINAL-PART-RECOVERY.md>).

## Native tied pickups and written trill instructions

The existing GP first-bar anacrusis reader preserves exact opening duration and printed meter. Source practice qualification can use it for a v3 explicitly marked single-voice pickup with matched outgoing ties, verifying every source note, clock and complete sustained endpoint. Qualified source navigation is omitted in written-bars-once practice. Plain tro:1 may be preserved as visible written guidance with the source scheduler’s base-note Wait target; this application does not infer unspecified auxiliary repetitions from text. No receiver/runtime/grading/protocol change. [Bridge evidence and current inventory](<../../../Lesson Bridge/docs/DIRECTIONS-ORNAMENT-RECOVERY.md>).

## Exact short measures and native bend valleys

The approved classic/core reader extensions preserve numeric GtsPerformedBarTicks=5520 only for an internal 12/8 measure with one matching 5520-tick voice, retaining existing no-anacrusis/free-time/swing/direction/simile guards and prior clock shapes. GPIF import/export and worker serialization retain the explicit clock. Native note/tie durations remain unchanged; the final 240-tick note and following 1440-tick tied continuation form one 1680-tick sustain.

GPIF bendMiddleValue uses a null check, preserving explicit zero. Note.finish retains three-point valleys and four-point duplicate-middle valleys as Custom; ordinary monotonic reduction and missing-midpoint handling stay native. The resulting native MIDI and practice bend range preserve the interior sounding pitch, original fret and all ties. The source sender qualifies complete captures and probes both loaded classic and cached core clock/curve behavior before a prepared offer. No new wire protocol, grading rule or host adapter. [Upgrade anchors and mandatory checks](ALPHATAB-UPGRADES.md). [Bridge evidence and current inventory](<../../../Lesson Bridge/docs/TIE-CLOCK-RECOVERY.md>). Earlier isolated-proposal statements below are superseded.

## Nonconnecting source tie-start qualification

Explicit source practice export can account for plain v3 tie-start marks immediately followed by a different-fret same-string attack without a destination. The resulting native score retains both attacks and every genuine connected tie; the source verifier records each nonconnecting mark. This application's receiver, ordinary tie semantics and complete sustained-release validation are unchanged. A separate 95578 short-clock/bend-valley candidate remains isolated pending reader authorization; do not infer support from its diagnostic score. [Bridge evidence and isolated proposal](<../../../Lesson Bridge/docs/TIE-CLOCK-RECOVERY.md>).

## Explicit captured pinch harmonic pitch

The authorized `GtsPinchHarmonicSemitones` GPIF/worker property has one supported numeric value, 5. Only native Pinch/node 5 consumes it to select +5 rather than the physical-node +24 interval. Ordinary unmarked notes, incompatible types/nodes and invalid values remain native. The getter supplies the same sounding pitch to standard MIDI and practice; source frets, native ties and engraving identity stay intact. Classic/core, cloning, GP re-export and both worker codecs must be ported together. The prepared Bridge checks both receiving readers; no new grading or timing contract. [Upgrade anchors and mandatory regressions](ALPHATAB-UPGRADES.md). [Bridge harmonic evidence and current inventory](<../../../Lesson Bridge/docs/HARMONIC-RECOVERY.md>).

## Source-qualified extended bend practice

Bridge may export bounded native returning/held bends, octave semi-harmonics and qualified returning grace ties through the existing score-only receiver. Native note positions, sounding octave, attacks and ties remain intact; existing written-range proof and Wait support qualify them. Exact expressive contour grading is not introduced. The receiver runtime and timing validation are unchanged in this batch. A short-bar tie gap still blocks capture conversion in 95578; file readability does not certify source equivalence or recording alignment. [Bridge evidence and reconciled inventory](<../../../Lesson Bridge/docs/BEND-FAMILY-RECOVERY.md>).

## Played nonadjacent grace sustains

The practice normalizer now extends a fresh grace attack across other-string graces only through reciprocal native tie pointers within one voice/bar and a complete same-occurrence played group. Native on-beat/before-beat kinds must agree throughout. It verifies unchanged pitch/string/fret, exact performed group clocks and every intermediate event; repeat jumps, missing events, rests, same-string reattacks and expressive ambiguity cannot inherit the sustain. Ordinary contiguous ties retain their behavior. Native score/playback and recording timing evidence are untouched; normalized root duration/release and destination linkage now represent the complete explicit sustain. The Bridge may probe this cached pure module before a prepared score-only v2 offer; no app state changes. [Contract and qualification](DEV-NOTES.md#shared-nonadjacent-grace-tie-sustain--2026-11-16-local-only).

## Source-expanded tremolo and native grace beaming

The current practice normalizer counts one attack for a native tremolo-marked beat. Source-qualified Bridge Wait exports may instead write every proved tremolo repetition as an ordinary exact-duration chord/note, retaining every source position and surrounding tie. The ordinary score-only v2 receiver and existing readback signatures then verify the expanded attacks; no new protocol, grading rule or vendor patch is required. Native tremolo shorthand in unrelated imports is unchanged. Qualified grace-beam metadata affects appearance only; the complete grace/slide is retained. Strict timing and recording synchronization do not inherit these recoveries. [Evidence and boundaries](DEV-NOTES.md#shared-tremolo-and-beam-practice-acceptance--2026-11-16-local-only).

## Source-verified native grace ties

The current native reader and practice normalizer represent a contiguous grace origin and its tied main continuation without another attack, retaining the full chain release and written bend range. Source-side practice qualification may now admit explicit constant integral v3 pre-bends after complete source/native proof; no new receiver envelope, grading rule or vendor patch is required. Written 8va is a display change in the stringed native model, with `realValue` determined by tuning/capo/string/fret. Qualified grace practice sends no recording/sync, and strict timing witnesses remain separate. Nonadjacent or dangling source ties are not inferred or removed. [Acceptance and exact source counts](DEV-NOTES.md#shared-native-grace-tie-acceptance--2026-11-16-local-only).

## Verified multi-part practice imports

The existing receiver accepts ordinary score-only lesson-v2 offers containing multiple native tracks; its practice-track selector determines the practiced part. The sender now supplies a detached proof for every included source part and verifies complete notes/ties, bar-clock/attack digests and written bend ranges through this application's current native reader and pure practice modules before offering the score. Missing second-part proof cannot be treated as first-part success. Explicitly selected exports contain one complete source part with disclosed omissions; they never imply a complete arrangement or recording synchronization. Short grace rhythm may be visibly materialized as ordinary short notes in an explicitly disclosed practice copy; the runtime continues to grade its actual written attacks/ties normally. No new application protocol, reader patch or grading behavior is required. [Qualification and limits](DEV-NOTES.md#shared-practice-part-and-short-grace-imports--2026-11-16-local-only).

# Guitar Trainer Studio Architecture

## Proved finite native carry at recording breaks

`score-playback.js` separates uncertain expressive carry from known finite native release. Within-bar ordinary tie proof uses reciprocal links, actual native membership and exact pitch/string/fret/clocks. Cross-bar proof tracks each actual performed occurrence in a bounded per-track/staff/voice/string chain; only the expected contiguous written/performed destination can discharge that chain's provisional hold. Repeat jumps, absent/malformed links and expressive context remain ambiguous. Known standalone vibrato is duration-neutral in the pinned native duration code and is finite only with complete non-tied native clock/membership evidence and no other effect. No note/event, native sound, grading duration or wire format is changed. The compiler still uses the original complete sustained spans to reject true cross-break ties. [Saved audit and controls](DEV-NOTES.md#shared-finite-carry-audit-across-saved-lessons--2026-11-16-local-only).

## Optional draft recovery

Visual alignment uses `draft-alignment.js` for pure candidate span projection and reversible edits, and `draft-timeline.js` for one timeline, continuous transport, exact numeric/drag scopes and explicit occurrence choices. `alphatab-host.showDraftPosition` positions the shared blue playback marker using native beat bounds; no synth seeking, callbacks, score mutation or provisional timing-plan activation occurs. Candidate display is distinct from the strict compiler and from both grading engines.

`draft-timing.js` validates bounded detached evidence and inspects a working candidate without executing incomplete timing. A new lesson-v5 envelope/capability keeps existing strict contracts separate. `draft-controls.js` owns optional Media Sync edit history, missing/range diagnostics, exact original-evidence archive and explicit work-file transfer. Media controls load drafts with deferred native selection and no provisional mapping, route continuous draft recording playback to a display-only score projection, and keep editing/grading gates until full strict compile plus explicit activation succeeds. All draft grading is withheld; partial verified-section grading is deferred. See [contract](DRAFT-TIMING.md).


## Matched timing interval extension

The separate [interval contract](TIMING-MATCH.md) uses the existing strict lesson-v4 envelope with `musical-visits-and-intervals` v1, independently gated by `score-timing-match-v1`. The old explanation format is preserved. `explanation-timing.js` validates either strict raw shape; new plans keep their `intervals` kinds and separate `scoreOmissions`. All original native visits must partition exactly into retained visits, reviewed later-repeat omissions, and verified silent omissions. Only the latter can remove a first occurrence. Compilation requires native full-rest evidence across all score tracks/voices and rejects sounding or ambiguous held/tied material; sender claims and empty practice targets are insufficient.

Compiled plans expose all nonmusic blocks through `intervals`, with `explanations` retaining the explanation-only subset. `planPositionAtTime` returns the actual interval kind and `interval` reference; `explanation` remains available for explicit commentary. The host uses these generic boundaries to hold the cursor without extending notes. Existing grading gates already suspend all nonmusic regions, and practice projections/loops retain only selected visits. Media controls use neutral unscored-break labels and listen/skip actions. Original-format plans persist in existing profile/library versions and recompile against loaded native evidence on use. No timestamp inference, original-byte mutation, auto saving or autoplay is introduced.

## Explanation-aware recording timing

The receiver reads `gts.lessonImport.auto` at startup. A saved `false` keeps manual review. Otherwise validated offers open automatically. Settings hides this preference. Local recording selection still requires review. Receipt precedes loading, and playback and saving remain manual. [Optional companion PDF and transfer checks](LESSON-BRIDGE.md#companion-pdf).

With automatic import turned off, the Import action itself confirms the displayed recording; there is no separate recording checkbox. Local-choice always requires a valid file and Import, even with automatic import on. The compact resource summary and repeat adjustment are presentation only. Optional closed Details retain technical recording ID/omitted visits. Automatic import allows valid offers to replace the open score/unsaved alignment; turning it off restores review without interrupting an import already underway.

The [v4 contract](EXPLANATION-TIMING.md) keeps original bytes/native traversal, musical recording visits and explanation intervals separate. `explanation-timing.js` owns pure validation and immutable projection into original ticks. The lesson receiver owns strict versions, score-byte hash review, recording confirmation and capability negotiation. Media controls own actual-duration validation, recording selection, read-only plan inspection/listen/skip and full profile persistence. Source inference and Bridge implementation remain outside this project.

Only `alphatab-host.js` maps actual recording time to the original native musical clock and native seeks back to recording time. Temporary identity sync points cover every native occurrence/tempo change. A 1 ms virtual-duration guard keeps native's generated terminal conversion finite; actual recording/plan times are unchanged. Explicit recording seeks notify practice even at unchanged held ticks. Original synth sync data is restored on exit. No lesson plan is flattened into ordinary points. `AppState.media.timingPlan` holds the compiled plan during recording playback; saved profiles hold its raw plan without a points field.

`media-practice.js` projects retained events, using separate onset/end times at explanation boundaries. Sections split at commentary/omissions. The engine gates commentary regardless of loops, settles prior windows and clears transient input evidence while preserving completed results; Realtime windows respect section bounds. Wait clears the same evidence when changing sections and creates no explanation targets. Bootstrap reconciles loops with retained visits. Normalization and tolerance defaults remain independent. Cross-boundary ties/sustain are guarded before activation; unchanged contiguous ties remain musical. See the upgrade inventory for native-adapter regressions.

## Timing fallback and group sync movement — 2026-11-15

`lesson-import-data.js` validates score/recording/schema boundaries independently of timing usability. Timing-only validation errors become internal `timingWarning` and a bounded detached `rejectedSyncPoints` value; the existing sender protocol stays unchanged. `lesson-import.js` discloses warnings in review and completion, passes them to the media controller and distinguishes manual-alignment completion from hard resource/stale-load failure. A score-only update can still complete for synth practice.

`media-controls.js:importLesson` catches only the synchronous timing conversion and duration-validation steps. Score identity, media generation and `lessonTimelineKey` guards remain outside those catches. Valid points reach the existing host before practice completion. Rejected timing leaves the editor open with a reason and evidence in the paste field; a timing-only failure does not replace points or history. Loading a new recording retains its ordinary provisional/matched-profile map. It does not infer missing bars, stretch supplied times or introduce explanation pauses. Rejected data never enters saved profiles.

`media-timeline.js:boundedAnchorShift` computes one delta for a contiguous anchor-index interval, bounded by adjacent fixed times with 1 ms separation and the recording edges. `media-controls.js` owns temporary movement scope/section state, previews all included arrows and commits one validated points array through the existing edit/Undo/host path. Point identities (bar/occurrence/position) reset scope when targets change; timestamp-only edits preserve it. Pointer capture has a disposal cleanup, generation/points-snapshot guards, and guarded Undo/Redo so stale drags cannot overwrite newer alignment. Highlighting is display-only. Existing native host mapping, preview/grading policy and profile schema remain unchanged. See MEDIA-SYNC and DEV-NOTES for behavior/evidence.

## Connected guitar notes · 2026-12-18

`poly-overlap.js` defers a single Poly attack for up to 15 ms of MIDI time when it can replace one isolated key on the same channel in a written slide, bend, hammer-on or pull-off. Hammer-ons and pull-offs require the exact destination. A matching release confirms the pair. The session then processes a zero-gap release and replacement at the original attack time. The router retains both raw timestamps and the true key count. A third attack, the new key ending first or a timeout resumes normal grading. Pause, reset and section changes discard pending evidence. Hex and MIDI tolerance presets are independent.

Wait completes a gate once when the replacement settles. Realtime retains the original score clock, latency and speed and defers window finalization while the pair is unresolved. A shared pitch wheel cannot identify movement during the overlap. The gauge, fretboard and optional capture follow the decision on the original Note On. The capture includes `polyOverlap.confirmed` and `elapsedMs`. A short overlap cannot establish an Accurate bend by itself. [Checks](DEV-NOTES.md#connected-guitar-notes)

`score-playback.js` records a detached `legatoFrom` on the destination of a reciprocal hammer/pull or Shift/Legato slide. Its source ID belongs to the performed occurrence. Native beat adjacency and performed tick continuity exclude rests and skipped sources. The original note identities, timing, playback and required targets are unchanged.

`legato.js` checks adjacent single pitches on the same written string and follows the MIDI channel of a credited attack. Physical string matching is never required. The session checks raw active voices, including Poly keys held before Play via the router’s channel count. Another onset on the channel, a matching release or a session boundary cancels wheel ownership. This evidence is independent of the ringing-chord map, which can clear at the first wheel step.

The shared Wait and Realtime attack handler retains explicit slide links and all Poly hammer-on and pull-off links even at zero pitch-bend range. `SlidePractice.intermediate` recognizes isolated, strictly directional slide steps on the original channel. Poly accepts a release within 60 ms before the next key or a confirmed overlap. Hex also accepts a direct replacement. Each `ignored-slide-intermediate` updates the raw key and clears replaced Hex held evidence without filling a slot, logging a wrong note or enabling bottleneck grading. The destination must still be pending. Realtime checks window expiry before selecting an attack so a late passing pitch cannot mask a subsequent written note. Bend continuations still use `BendGestures`.

After a written legato landing by pitch wheel, `creditLegato` retains the original MIDI key. `isLandingRetrigger` recognizes a new key at the landed pitch on that channel within 60 ms of arrival. If the original key still sounds, its release must also meet the 15 ms limit. The existing `ignored-legato-retrigger` result protects the next written attack and establishes the replacement key as the base for a further connection.

After the 60 ms settling interval, one sample within 0.10 semitone of the linked target can earn one `legato` credit. Wait requires its current target. Realtime uses the arriving message’s playback or recording clock, speed, latency and normal target selection. Ambiguous chords, expressive ranges, vibrato, ties and practice breaks stay excluded. The capture distinguishes wheel credit from an attack. Display feedback follows the written target without claiming a new physical fret. The per-device range control applies to either input mode.

## Live pitch diagnostics

`js/midi-pitch.js` validates the disabled setting and ±2, ±12, ±24 and ±48 semitones for both the original range key and `js/midi-device-preferences.js`. The selected device’s range is authoritative. The default remains ±12. MPE channels from a regular pickup can rotate between notes, so use Poly and listen to Any unless there is a fixed string mapping.

`js/app-bootstrap.js` sends accepted events to `js/pitch-diagnostics.js` through `js/pitch-monitor.js` before the practice and editing checks. No score, clock or transport is required. For one held key per channel, the classifier derives movement from signed wheel × range / 8192. Shared Poly voices suspend that channel’s reading. Hex replaces the prior key. The pitch resolution indicator keeps its result after release. Messages without a held key cannot add evidence. Input, channel mapping, mode (Hex or Poly), range changes and Reset discard the sample. No diagnostic action updates the active keys, grading session or capture.

The indicator considers up to 32 recent distinct observations. It ignores offsets under 12 cents from center and collapses near duplicates within the same category and attack. At least four observations, all within 4 cents of the semitone grid and covering at least two different absolute step sizes, suggest steps. Two observations at least 12 cents from that grid and at least 8 cents apart indicate fine pitch. Other movement stays inconclusive. The test describes received wheel data at the configured range. A mismatch or a short performance can mislead it. It cannot measure the acoustic string.

The MIDI frame update renders the resolution indicator. `gts.pitchDisplay` stores the warning switch (default on), gauge background opacity and position. Legacy `livePitch` and `forceGauges` values are ignored. The 75% background is shared by the two score gauges and leaves text and markers opaque. The toolbar warning requires a stepped sample plus slide guitar or Accurate bends. Preferences stay separate from tolerance presets. [Player test](MIDI-INPUTS.md#check-live-pitch-without-a-song) · [Verification](DEV-NOTES.md#pitch-check-without-a-score)

## Pitch gauge placement and preview

Live feedback carries the written measure and original playback visit so a held Forgiving bend stays anchored when Wait advances. `pitch-gauge-layout.js` defaults to `near`. It tries below the full staff and TAB, above, then the next and previous measures on the same line. Upper left is the fallback. Upper left and bottom center are also fixed choices. Split view prefers notation. The alphaTab host supplies zoomed bar and system bounds. The PDF reader maps repeats to printed measures and indexes the saved boxes by row once per set of targets. It leaves extra room for printed labels without reading page pixels.

The renderer reuses placement for successive readings on the same measure and visit. Scroll, resize, native render and PDF layout changes schedule a new position at most once per frame. `pitch-gauge-preview.js` projects eligible written targets from the active Wait gate or the score cursor, including paused selections and Listen only. The target requires no MIDI state or pitch range. Each gauge control applies to both the target and the played reading. Only live feedback supplies a pitch dot. A held reading keeps priority when Wait advances. A released reading yields immediately to a different target. This display never sends MIDI, submits an attempt or changes transport. [Checks](DEV-NOTES.md#pitch-gauge-placement-and-preview)

For an explicit shift or legato slide, the preview checks `nextConnection` at each end. Both notes must be in the same practice passage. The scale spans both pitches, with the line at the destination. The ten-cent fretted landing cue is visual only. In slide guitar mode the gauge uses the existing session pitch and the selected tolerance. Reaching the starting note does not turn the destination green.

`pitch-gauge-live.js` projects the accepted MIDI key onto either gauge. The UI captures the preview before grading because Wait can advance immediately. A fresh isolated key starts at its own MIDI pitch. Subsequent wheel samples add offsets on that channel only when a range is set. Ignore bends leaves the key visible. A released or superseded key, shared Poly channel or replaced session cannot supply a wheel reading. Session feedback retains hold, retry and completion states. The separate key display never changes a practice record.

When a converter sends a bend as separate notes, the existing `ignored-bend-continuation` result identifies the original target. A display-only step follows the turning points of a bend and release. After the last Wait gate closes there are no more grading results. Only that last bend can continue on screen within 1.4 seconds, on the original channel and within the written range. The gauge accepts a 60 ms gap, a confirmed 15 ms Poly overlap or direct Hex key replacement. [Verification](DEV-NOTES.md#pitch-gauge-placement-and-preview)

## Slide guitar

`slide-practice.js` tracks a solo approach and its first in-band sample. `slideGuitar` defaults to Standard, which bypasses this grading path. Precise, Balanced and Forgiving allow 15, 25 and 40 cents plus half a MIDI wheel step.

`gts.practicePreferences` stores `slideGaugeFretted` (default `written`), `slideGaugeBottleneck` (default `all`) and `showBendFeedback` (default true) independently. The three bottleneck tolerances share one display choice. A legacy `showSlideFeedback: false` restores `off` for bottleneck playing, the only mode where the old checkbox was available. Display choices apply across inputs and practice modes, stay outside MIDI tolerance presets and never reset an attempt.

An isolated pick has 200 active milliseconds to arrive. A linked slide follows the written route from `nextConnection` without that deadline. The raw sounding key remains the reference for wheel movement through a chain. Marked hammer-ons and pull-offs retain the original rule. Distinct directional MIDI re-keys can be intermediate evidence. On a marked slide, Poly allows a gap of at most 60 ms or a confirmed overlap of at most 15 ms. An unmarked run needs an intermediate step within the original approach budget. A release immediately ends wheel ownership. New attempts, pause and practice boundaries clear evidence.

The sessions confirm a held sample on the player clock before the next message or during periodic advance. The hold is 40 ms, shortened to one quarter of the target span on fast notes with an 8 ms floor. Leaving the band before confirmation restarts the hold. Wait advances once. Realtime checks the latency-adjusted arrival against normal target selection, keeps that timestamp through confirmation, and allows an off-pitch lead-in up to 200 ms before an eligible upcoming note. A failed picked approach is one wrong attempt. An unreached linked destination consumes no extra attack.

`bend-feedback.js` shares one score overlay between the two independent live displays. It shows the written goal, sounding pitch, signed direction and tolerance band. Session history records arrival and cents. MIDI capture associates confirmed movement with its original sample even if no second message arrives. [Validation](DEV-NOTES.md#slide-guitar-and-live-feedback)

## Written bend accuracy and feedback

`written-bends.js` sums finger and whammy curves at their joint breakpoints. It preserves the inclusive fractional `bendRange` including the base, plus a separate ordered path of the initial pitch, turning points and destination. `score-playback.js` attaches `bendPath` to the required attack of each valid performed tie chain. A late bend starts from the base. A pre-bend starts at its first written height. Repeats cannot inherit a different ending. `media-practice.js` projects the sounding end through recording timing and drops the path if a section or loop truncates it.

`bend-matching.js` and `attack-rules.js` retain one-attack/one-slot assignment. Overlapping ranges can reassign earlier attacks, and Poly unisons use the intersection of their written requirements. Forgiving grades the inclusive range immediately. Written note only uses base-pitch matching. With either choice the live display is advisory.

`bend-practice.js` tracks an isolated marked note per channel. Moderate and Accurate hold its slot open until the same attack supplies the ordered pitches. The starting pitch may settle within 60 ms, independently of ordinary pitch settling. Accurate checks a margin of 25 cents or one quarter of the leg, whichever is smaller. Moderate needs at least half the first written excursion and measures a reversal from the achieved peak capped at the written one. Held pre-bends use a single target. Chords, merged voices, unsupported paths and insufficient or disabled wheel ranges retain range grading and report unverified movement. Without a wheel message on an otherwise eligible bend the stricter modes cannot verify travel.

Wait leaves a pending bend open until completion, release or interruption. Realtime uses the original attack time for timing credit and the latency-adjusted score or recording clock for the deadline. A tie may outlast the onset window. Deferred records never hold up later targets. Releasing early leaves a retry in Wait or an unfilled slot in Realtime. Playback resets, pause and new attacks clear tracking evidence. Wheel movement never supplies a new attack or a cached offset for the next pick.

`bend-gestures.js` retains accepted expressive-note identity separately from grading and the router's raw held notes. Continuous pitch-wheel messages never become attacks. Vibrato alone does not widen initial pitch matching. A unique released pitch change may be ignored as continuation for at most 60 ms after release; Hex also permits unreleased same-channel replacement. The lifetime uses source duration divided by playback speed (minimum 200 ms, fallback one second); vibrato re-keys stay within one semitone of the base. This always-on guard never widens initial matching, including when range acceptance is off. Contradictory input and Together expiry revoke the corresponding ownership. The bounded heuristic can also merge exceptionally quick separate attacks. Pause/inactive input and session replacement clear gesture evidence. Recognized continuations cannot fill another chord slot or advance a later target merely by crossing its pitch.

`practice-preferences.js` stores `bendAccuracy` and `showBendFeedback` outside the preset and Fishman profiles. They default to Forgiving and visible. An older explicit opt-out in either profile migrates to Written note only. `allowWrittenBendRanges` remains a derived compatibility flag. Changing accuracy resets the attempt. Toggling the display only changes the projection. `bend-feedback.js` draws the latest pitch and goal on an animation frame without moving the score or supplying grading evidence. Capture includes accuracy, written path, range and completion evidence.

## Recording editor transitions — 2026-11-10

Opening Edit sync delegates Realtime pausing to `setMediaEditing`, not the Wait transport callback. Before native Pause, the host's existing `nativeMediaHandler` guard captures the recording playhead and redirects delayed beat-snap seeks to it. Closing without an active practice range retains the same protection through loop-setting restoration; restoring an explicit loop still seeks its start. No-op editor updates retain the guard; explicit Play and seek intents release it. This changes transport only, never score or alignment data. See [adapter inventory and evidence](RECORDING-PLAYBACK.md).

## Swung connected graces

Explicitly marked GP grace chords retain the native 120-tick grace duration and the qualified swung beat and tie clocks. Marker 32 survives GPIF and worker readback. Only the marked upper-voice neighborhood changes in the internal player. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Whole note in written 6/8

An explicit `GtsPerformedBarTicks` marker keeps an internal written 6/8 bar at 3,840 ticks when its only sounding event is a fretted whole note. The GPIF and worker codecs already carry this value. The reader validates the marked bar at score finalization. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP tap practice pitch

`GtsTappedHarmonicTicks` value `-2` uses the captured tap pitch and native GP duration. The written string, fret, node and ties stay in the score. Lesson Bridge checks the selected reader before sending the marked GP. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP tapped harmonics

`GtsTappedHarmonicTicks` is limited to the prepared tapped-harmonic profile. It keeps the original tap type, fret, decimal node and vibrato signs. Its sounding interval is the integer part of the node, and its bounded duration comes from the performed repeat and swing clock. The tie tails stay silent. Unmarked tap notes still use alphaTab’s native harmonic mapping. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP on-beat rock grace

`GtsSourceArticulation` kinds 28–31 select verified sampled attacks and bend curves, written-only whammy, written-only vibrato, and written-only tied slide-outs. Other notes and standard MIDI use native playback. The native grace sign remains visible and the marked playback uses the captured 76.8-tick attack. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP fractional rock slides

`GtsSourceArticulation` kind 27 preserves the written slide and bend marks while scheduling fractional approaches, separate hammer and pull-off attacks, and the source bend curves. The approach crossing into bar 4 uses the secondary channel for the MIDI 52 that overlaps a sustained note. Standard MIDI retains native playback. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP sampled rock restart

`GtsSourceArticulation` kind 26 preserves the written legato, staccato, tie and bend marks while scheduling the verified separate attacks, shortened releases and fresh 300 ms sample. The silent repeat close still occupies its whole bar on all three passes. Standard MIDI retains native playback. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP compact blues

`GtsSourceArticulation` kind 25 retains the written notation and opts qualified Freestyle Blues events into sampled attacks, shortened releases and source-rate bends. The swung hammer correction also updates the beat lookup to the played boundary. Standard MIDI retains native playback. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP sampled blues

`GtsSlidePlayback` kind 4 keeps the written slides and separately schedules the qualified samples, staccato and swung releases. The reader checks the played successor at the cross-bar shift. It uses the track’s second channel for the one sampled step that shares the plain partner’s MIDI pitch. Standard MIDI retains native playback. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP terminal falls

`GtsSourceArticulation` kinds 23–24 preserve a qualified 300 ms falling restart at a skipped ending and the sampled triplet hammer and pull-off. The player checks the actual successor before letting the fall finish in the silent final bar. Standard MIDI retains native playback. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP straight paired bends

`GtsSourceArticulation` kinds 20–22 preserve qualified straight legato samples and fresh targets into a written vibrato dyad. The tied bend player handles the marked cross-bar release and two independent short rises. Standard MIDI retains native playback. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP long vibrato rises

A qualified `GtsWrittenVibrato` rise preserves both signs while the tied-bend player emits a single continuous rise. The swung full-bar profile also preserves the plain partner release. Four marked quarter-note dyads use the same rate curve. Standard MIDI retains native playback. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP swung dyad releases

`GtsSourceArticulation` kinds 16–19 qualify a tied dyad with independent sampled slides and two marked swing clocks. The bent release and the overlapping sample use distinct channels. Written ties and 8va signs stay in the score. Standard MIDI retains native playback. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP pre-bent approaches

`GtsSourceArticulation` kinds 14–15 preserve the short sampled approaches in the verified v2 straight-eighth profile. The marked pre-bent release follows the played successor and ends before its independent target attack. The two raised notes of a qualified 8va dyad can release independently through their written ties. Unmarked scores and standard MIDI retain native playback. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP swung reattacks

`GtsSourceArticulation` kinds 11–13 preserve qualified short staccato dyads, the start of a fresh bend sample within a written tie, and an independent sampled hammer across the barline. The reader checks the actual played successor before applying either cross-bar technique. GP beat ottava keeps the 8va display separate from sounding pitch. Unmarked scores and standard MIDI retain native playback. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Captured GP hammer attacks and chord releases

`GtsSourceArticulation` kind 10 starts the qualified hammer/pull destination 200 ms into the sample without changing its notated attack or release. The neighboring string can retain an independent pre-bent release across its written tie. Paired pre-bends can fall independently through a written dyad. Unmarked scores and standard MIDI retain native playback. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Marked GP tied bends

`GtsTiedBend` marks a verified one- or two-semitone rise or peak. Playback validates the contiguous tie, played successors and swing clocks, then schedules the sample-rate curve through the performed release. Written hold points survive GP export and worker transport. Unmarked GP and standard MIDI use native bend generation. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

The terminal held rise extends through a written first ending on pass one and into the silent final bar on pass two. The marked GP keeps all three written vibrato continuations. The reader checks both permitted successors and uses the same 5,120-tick curve and release.

A marked paired release sustains the pre-bent note through two written holds. The adjacent legato string attacks again at the barline. Both notes end at the same tick, which falls inside the silent final bar on the skipped-ending pass.

`GtsFallingTie` keeps the written tie and reuses those performed-clock checks. It schedules the first attack and release, then starts a fresh note 300 ms into the sample and falls back to the base pitch. A prebent origin uses the raised sample key from the first attack. A same-key restart releases the first voice before starting the next.

`GtsWrittenVibrato` preserves the native vibrato sign on a qualified steady dyad or held tail of a tied peak or rise. Internal MIDI follows the verified source curve without a separate vibrato oscillation. Unmarked scores and standard MIDI use native vibrato.

A qualified `GtsTiedBend` pre-bent release uses one raised sample and a continuous note-level pitch ramp through its written tie in internal playback. The ordinary reader and standard MIDI paths retain native behavior. This is separate from the falling tie that needs a fresh sample.

A marked triplet release can continue into a written whole-note tie. The reader requires the played bar successor. The existing markers also carry short sample-rate rises and the quarter-length staccato on qualified swing eighths.

Qualified source articulation markers preserve fresh attacks under written legato, short palm-muted samples, paired exits with separate per-string behavior and a held bend over a mixed swing clock. The reader follows the played successor and leaves standard MIDI on the native path.

The marked standalone one-semitone chord rise in swung 3/4 uses the captured sample-rate ramp over a half note. Its partner remains plain. The separate tied rise in swung 3/4 uses the existing marked tie path. Unmarked scores and standard MIDI keep native playback.

Marked source articulation keeps the GP staccato, descending slide and legato tie notation. Internal playback uses the verified quarter-length swung staccato, 200 ms exit samples and a fresh attack at the tied slide target. The standard MIDI path uses native playback.

The paired falling exit uses source articulation value 4 on each marked bend. The existing falling path schedules the 300 ms restart and the verified legato exit. Target attacks follow the performed order, including a verified next bar at a repeat boundary.

Marked restarted bends can carry the captured rise across a written continuation or delay a fall until the performed restart point. The reader preserves the written chain and validates the played bar successor. The standalone chord controls use the captured sample-rate curve.

`GtsSlidePlayback` profile 3 preserves the written legato chord. It carries the approach sample offset through internal worker MIDI into the SoundFont voice and allows a fresh attack on both slide targets. Native score playback and standard MIDI retain their existing paths outside the marked profile.

## Explicit GP repeat-ending tie releases

The pinned classic and core bundles retain the optional `GtsRepeatTieRelease` GPIF note property through import, export, cloning, and the worker score codec. A marked pull-off tie keeps its written destination and its first-ending release. The MIDI generator looks up the next bar that actually plays and scales the carry by that bar's duration when the verified second ending plays. It builds the successor map on demand for marked playback. The 1/8 carry gives 240 ticks in the first ending and 210 in the second. Standard MIDI and unmarked scores use native releases. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Explicit GP directional-slide playback

The pinned classic and core bundles carry the optional GPIF note property `GtsSlidePlayback` through import, re-export, note cloning and the worker score codec. Value 1 plays a qualified staccato outgoing chord with discrete slide notes and the verified shortened plain partners. Value 2 adds two notes before a qualified tied slide-in and keeps the native target attack and held release. The fractional ticks run through alphaTab's internal MIDI transport. Unmarked notes and standard MIDI file export use native generation. The app's import, timing validation and score layout do not change. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Explicit GP fine bends and internal bar clocks

The pinned classic and core bundles carry two optional GPIF properties across import, re-export and the worker score codec. `GtsFineBendMidpoint` keeps the exact written midpoint while ordinary half-semitone model endpoints still drive engraving. The MIDI generator uses the verified sampled playback-rate ramp and written release only for the marked, isolated eighth-note bend. `GtsPerformedBarTicks` sets a supported internal bar's playback length. `Score.finish` rejects a marker that disagrees with the written meter or actual voice lengths; the pickup and ordinary meter paths stay separate. The existing playback timeline, seek, repeat, loop and recording validation consume the corrected native clocks. See the [upgrade inventory](ALPHATAB-UPGRADES.md).

## Explicit GP ghost pull-off release

The pinned alphaTab classic and core bundles retain the optional note property `GtsGhostReleaseAtBeatEnd` through GPIF, note cloning and the score codec used by the worker. The property preserves ghost, pull-off and let-ring notation. Native playback skips the extra let-ring sustain only on an explicitly marked ghost pull-off to an open string with a same-bar fretted origin and no outgoing tie or slide. Unmarked GP files and other notation use the existing rules. See the bundled [source patch](licenses/alphaTab-ghost-release.patch).

## Note-specific Guitar Pro right-hand tapping — 2026-11-07

The pinned alphaTab 1.8.4 classic and module bundles carry a bounded dependency patch. The GPIF reader stores `Tapped` on `Note.isRightHandTapped`, rather than reducing it to `Beat.tap`. Note/beat cloning and the native score codec preserve the flag, including worker structured-clone transport. `Gp7Exporter` writes a note's own `Tapped` property; legacy `Beat.tap` still writes the whole beat. `LeftHandTapped` and its connection lookup and symbols are independent. GP3–5 legacy beat effects, AlphaTex and MusicXML import behavior are unchanged.

An entirely tapped beat retains the familiar T above the chord. A mixed chord gets a native on-note T beside each selected visible staff notehead and TAB fret, with no whole-beat T. The glyph reserves horizontal space and clears the selected TAB string line under the mark. On the staff, close labels stagger and same-row stringed notes add a string number. Printing uses the same native layout. Slash/numbered views that do not display individual noteheads are outside the mixed-chord rendering scope. No note text, source file, playback, grading, synchronization or application integration changes.

See the bundled [source patch](licenses/alphaTab-note-tap.patch) and manifest for provenance. The receiver supports an already-correct GPX/GP mask; it does not enable Lesson Bridge's current whole-beat writer or relax any source or timing guard.

## Native score and label layout — 2026-11-20

Trainer uses alphaTab's native SVG engine for screen and print layout. The November 5 text adapter was rolled back after a chord-label spacing reservation registered a later beat too early and moved it left of earlier beats in the same measure. Native label placement and measure spacing now apply at every zoom. The adapter's label-dependent minimum canvas width is removed.

The score model, source annotations, MIDI, practice targets and timing plans are independent of this rollback. The native 1.8.4 renderer may crowd labels on dense scores. Keep labels available and use the native 1.9 placement as an upgrade candidate, subject to the full reader compatibility checklist. The browser regression checks principal beat order and full musical signatures in staff, TAB, combined display and print.

## Full recording outside the synced score — 2026-11-02

media-score-range.js owns pure score-to-recording boundary projection, region classification (before/music/after), and the fullRecordingPractice gate. It uses the existing repeat-aware sync mapping at score tick zero/endTick; it does not infer spoken content, label internal gaps, add blank measures or alter anchors/bytes. Full-recording practice applies only to non-looping Realtime on the selected recording. Wait, explicit practice loops, synth playback and editor preview retain their prior transport policies.

alphatab-host.js keeps external provider time authoritative but clamps native output position to the score boundaries (endTick minus four ticks for native rounding). The recording itself is never clamped. A per-pass mediaScoreFinished latch emits onMediaScoreFinished once at the mapped score end; bootstrap finalizes Realtime results with expectRewind:false because this completion does not rewind or stop native transport. Entering the music again rearms completion; normal explicit seek/reset rules remain. Provider ended notifications also finalize when the file and score end coincide between 50 ms samples.

Outside-score Pause snapshots recording time. A narrow handler Proxy intercepts native asynchronous Pause beat-snap seekTo calls while that position is protected, preserving the actual video position. Resume, explicit timeline/score seeks, Reset, loop changes, source/alignment changes, editor changes and Wait acquisition clear protection. The provider handler retains ownership of decoding, play/pause and rate/volume; no vendor API is patched. Stop retains existing score-start semantics.

practice-engine.js uses the pure outsideRecordingScore predicate to withhold grading advances, note-on and pitch-bend scoring before/after the mapped score. Note-off cleanup and pending-error finalization remain available. Completed results survive outside-score Resume; returning into the music follows existing seek/reset behavior. finishRealtimeSession defaults to its old rewind expectation for native completion; only the new host boundary callback opts out. All matching/tolerance/feedback rules inside the music remain unchanged.

media-controls.js shades before/after ranges in its waveform and recording seek control and displays a region notice. Shading follows current sync mapping and recording duration, including zoom, and does not mark internal rests/gaps. media-sync.css supplies theme-aware slider colors and waveform shading. No new preferences, profile schema, dependency, import protocol or score-format conversion.


## Preserve Realtime playback on recording seeks — 2026-11-02

alphatab-host.js:seekMediaTime now preserves an active transport when either Realtime practice or sync editing is running. Previously only editing qualified, so the shared seekRecording path (media slider, waveform and target/anchor clicks) explicitly paused Realtime. The host continues to map recording time to native ticks, seek the provider, update the media clock and reveal the score cursor. Already-paused seeks remain paused; Wait outside editing remains silent. Explicit-seek grading/reset semantics, loops, MIDI matching and sync-anchor editing are unchanged. No new module or provider API change.


## Custom visible tracks — 2026-11-02

Visible tracks supports practice-only/all-tracks/custom independently of audio. The [practice selection](#multi-part-practice) sets the minimum visible set even for a single part. track-visibility.js owns pure selectedScoreTracks/validTrackIds projections in source order, narrow provider-label normalization, retained original names in a WeakMap (originalTrackNames), and per-song localStorage under gts.trackVisibility.<SHA-256>. Only mode and selected track IDs are saved. Names/short names on the parsed display model are projected once; original byte paths and original-name metadata remain intact. No chord, note, rhythm, timing or MIDI data is copied between tracks.

alphatab-host.js computes the existing library-store fingerprint from original bytes before native load, with scoreLoadGeneration checks after hashing and before load. Hash failure permits session-only display. Successful scoreLoaded restores validated visibility after default practice-track initialization, before playerReady applies the native track render. A saved Custom set does not select the practice track. Missing/invalid IDs fall back to the practice track; first Custom use starts with the current practice track. Global gts.displayPreferences retains the legacy practice-only/all-tracks fallback for unseen songs; Custom itself is song-specific. Browser storage errors do not break score loading. Preferences are browser-origin-local and excluded from library backup/export.

track-visibility-controls.js owns Custom radios/checklist, readiness, the practice marker, keyboard focus retention, and the at-least-one constraint. Bootstrap injects applyVisibleTracks and composes its sync with existing display controls. This dedicated host intent saves preferences and calls native renderTracks without invoking mixer, transport or trainer foundation resets. Practice changes retain existing grading reset rules and leave Custom membership alone. score-display.js delegates its visible-track lookup to the same pure projection so tab-rhythm availability agrees with rendering; native printing uses the same selected native tracks. Native alphaTab supplies shared measure layout and feedback bounds. menu-controls.css bounds checklist height and wraps labels.

Chord diagram placement remains the existing independent stylesheet preference. The Chords staff is rendered alongside selected guitar staffs; a cross-track chord overlay remains deferred. No new runtime dependency, vendor modification or build step. Tests: track-visibility.test.js and expanded run-score-display-browser.cjs; see DEVELOPMENT.md and DEV-NOTES.md for evidence and remaining hardware acceptance.


## Choose a local recording during lesson review — 2026-10-30

lesson-import-data.js supports protocol versions 1/2/3. Only version 3 accepts recording:{kind:'local-choice'}, with no additional fields or keepRecording:true. validateRecordingFile checks a trainer-selected nonempty media Blob/File; the receiver never accepts local recording bytes or filesystem paths from a sender.

lesson-import.js owns the review-local File, Choose recording button and Import readiness. A user gesture opens the native picker; selecting a file does not call loaders. The accepted local request becomes an internal {kind:'local',file,label} recording. Cancel, unrelated score changes and final completion clear pending selection. media-controls.importLesson routes that internal object to existing loadRecording({kind:'local',label,fileName,size,lastModified},file), preserving local identity and all timing/native-host ownership. Protocol acknowledgement still only means review queued.

Versions 1/2 remain compatible; older trainers reject version 3 before applying it. No native alphaTab, MIDI, Wait, grading, library schema or app version change. This coordinated implementation is local-only under the owner's explicit no-push/no-publication instruction.


## v1.0.1 backup guidance and tall lists — 2026-10-30

index.html adds a persistent, non-modal backup reminder below the library actions. README.md supplies both Markdown and rendered Help guidance about browser cleanup and external JSON backups. menu-controls.css increases only the list max-height at viewport widths >=761px and heights >=1000px, reserving toolbar plus 300px for menu controls/margins. Existing list minimums and laptop/narrow rules remain unchanged; long lists scroll independently. No runtime modules, preference/storage changes, native rendering or MIDI behavior changes.


## Stable v1.0.0 — 2026-10-29

The owner authorized v1.0.0 as the first stable release. version.json remains the single runtime version source; current AGENTS guidance and README agree. docs/releases/v1.0.0.md supplies the GitHub release body. No runtime architecture, storage schema, MIDI/Wait behavior or native integration changes are introduced by the release preparation. Historical beta entries and tags remain intact. Publication does not change repository visibility or Pages configuration.


## Score download and folder export — 2026-10-29

score-library.js adds Download original file to stored score actions and Export folder to user folder actions. The existing download helper accepts a MIME type; original files use application/octet-stream and stored bytes/filename, while backup exports retain application/json. Folder filenames use a safe prefixed label.

LibraryStore.backup(folderId) restricts folders/scores by the requested ID and profiles by member score hashes; a missing folder errors instead of exporting the entire library. An empty folder is retained with empty score/profile arrays. With no argument, full-library behavior remains unchanged, including profiles whose scores are not currently saved. Folder exports use the existing version-2 library schema and ordinary atomic merge path, with no migration or new importer. System views have no folder export action. No alphaTab conversion, MIDI, playback or grading change.


## Open File button styling — 2026-10-29

The Scores Open File control remains a label wrapping the native file input. menu-controls.css gives its button-like span the same soft border, hover shadow/lift and active press styles as neighboring buttons. This scoped override resolves the menu sizing rule suppressing the span hover shadow; theme rules still apply. No runtime or file-loading changes.


## Profile transfer grouping — 2026-10-29

index.html groups the existing media-export-profile, media-import-profile and media-profile-file controls in the initially closed media-profile-transfer details element, separate from Manage all profiles. Profile transfer handlers live in profile-manager.js. Existing IDs, profile JSON format and library backup contents are unchanged. Preferences remain excluded.


## Backup verification and library space — 2026-10-29

The Scores header now contains the existing score-title element; the duplicate track-list DOM and bottom current-score card are removed. Native host track-list rendering already guards absent elements, so practice track selection and native behavior require no changes. Desktop folder/score list height limits reclaim the former footer space; narrow-screen rules remain in place.

run-library-backup-browser.cjs exercises the actual backup download and import file input in separate isolated Chrome contexts with real IndexedDB. It compares normalized backups (excluding generated IDs/timestamps), including empty folders, memberships, unfiled scores, renamed titles, exact binary bytes, local/YouTube source identity and repeated-bar/fractional sync points. It verifies reload persistence, existing-name/folder precedence, distinct sync edits and duplicate reimport. Merge semantics and storage format are unchanged.


## Scores library refinement — 2026-10-29

score-library.js owns All Scores and Unfiled followed by sorted stored folders and Demo Scores. Folder and score management are mutually exclusive. Empty folder management keeps New Folder and Cancel available and disables actions requiring folders. Closing the drawer clears selections. Normal and selection rows use the same edition key for the Active badge. Demo Scores is a virtual view, never an IndexedDB folder or backup entry. Existing demo-scores.js loading remains injected through the host; its static buttons now occupy the scores pane and search matches their title/filename. Add Files and score management are disabled in this view; Save to Library routes to Unfiled. libraryTitle applies the filename fallback only when initially saving an empty or exact case-insensitive Untitled/Untitled song title; existing names and original score bytes remain unchanged. Routine load status clears; errors and action confirmations remain. The compact accessible search wraps on narrow screens.


## Initial neck layout and running-launcher theme repair — 2026-10-29

Theme CSS now lives at assets/styles/appearance.css, an existing allowed subtree in pre-theme launchers. index.html loads that path; no new top-level server allowlist entry is needed. An already-running Node server retains its old allowlist even while serving updated HTML/JS, which previously produced pale native ink on a white page when /appearance.css returned 404. The native palette and black-on-white print logic are unchanged.

fretboard-geometry.js:fretboardWidth caps requested width at eight times the larger of the normal string-layout height and usable panel height, bounded by available width. This normal-height floor prevents short startup measurements from horizontally compressing the neck. Existing vertical fitting still uses the actual panel height, preserves circular markers and leaves saved sizing untouched. fretboard-ui.js coalesces ResizeObserver repaint into requestAnimationFrame after workspace sizing instead of mutating SVG within resize delivery; reinitialization cancels stale frames. The existing signature avoids redundant renders. No grading, transport, preference-schema or alphaTab changes.

The developer-only run-layout-repair-browser.cjs loads the pre-theme launcher implementation from preserved commit 1f8042f while serving current workspace files. It requires Git history and Playwright. It checks the old rejected root path, accepted asset path, native themes, initial and reloaded necks, saved manual heights and side-by-side video layout using a finite HTML video-metadata fixture. The fixture checks load/layout wiring, not media decoding or playback.


## Saved Appearance themes — 2026-10-29

Owner now authorizes Light, Soft Light and Dark, superseding earlier dark-mode deferral. New appearance.js owns accepted values, normalization, root data-appearance projection and plain native score color palettes. It imports no native API. display-preferences.js validates/saves ui.appearance independently under gts.displayPreferences; missing/invalid values use Light. Bootstrap restores the root theme before toolbar/native startup; display-controls.js saves changes and calls the existing display refresh without resetting results.

alphatab-host.js converts palette values to native Color objects, initializes renderer resources from the saved theme, and updates the six native score colors on theme changes. Its existing render path rebuilds bounds/feedback while retaining session state. Soft Light retains Light ink on #eceff1 paper; Dark uses #e8edf2 ink on #20262e paper with muted staff/bar colors. Native print receives a separate all-black resource override for all six color fields; its standalone white preview never inherits app CSS or changes live theme/settings. No inversion filter, vendor edit or engraving change.

New appearance.css loads last and owns theme variables, remaining explicit surface/control overrides, score paper, dark timeline/fret labels and brighter blue/green/red score-feedback styles. Fretboard neck/marker color meanings are unchanged. local-web-server.cjs explicitly allows this new root stylesheet; hosted/Live Server usage still needs no build. Tests cover preference normalization/persistence, native palette conversion, stylesheet serving and Chrome theme switching with retained partial Wait results, feedback contrast and actual native black-ink print previews. No new grading/MIDI/session module or behavior.


## Fret inlay emphasis — 2026-10-29

fretboard-ui.js draws ordinary inlays at radius 5 and physical octave double inlays at radius 6 (formerly radius 4 for both). Existing capo-aware physical placement and symmetric string-gap geometry remain intact. Relative fret labels at positive multiples of 12 receive fretboard-octave-label; style.css gives these weight 700 and sets all inlays to neutral #c2c8ce at .85 opacity. Note markers still render above the inlays. No new module, preference, grading or native alphaTab change; dark mode remains deferred.


## Centered fretboard width cap — 2026-10-29

fretboard-ui.js limits the requested neck width to min(available content width, usable panel height × 8) before invoking the existing geometry/fit helpers. Both geometry and fit receive the capped width, preventing fit from re-expanding the neck across an ultrawide viewport. Existing readable minimum fret-cell width and small-screen horizontal scrolling take precedence. workspace-panels.css centers the SVG using automatic inline margins, which collapse when it overflows. The panel remains full width; existing ResizeObserver responds to height/width changes and saved automatic/manual sizing remains owned by workspace-panels.js. No new module, setting, grading or alphaTab behavior is introduced.


## Compact toolbar menus — 2026-10-29

index.html omits routine Display, Loop, Tempo and Audio instructional paragraphs; README retains user guidance. display-controls.js writes only contextual unavailable-tab/diagram explanations to the existing described-by targets. tempo-controls.js and pitch-controls.js clear routine status while retaining validation/readiness failure messages. menu-controls.css collapses empty status elements, places speed reset beside BPM arrows on desktop (stacking on phones), and uses five equal Scores action columns with the existing narrow-screen two-column fallback. No modules added, preference changes, grading changes or native alphaTab changes. This supersedes earlier descriptions of always-visible helper text.


## Score display, tab rhythm and printing — 2026-10-29

`score-display.js` owns a pure staff-visibility projection. A WeakMap captures original standard/tab/slash/numbered flags once per staff, so Score Default restores the imported layout after overrides. Explicit views request standard notation, tablature or both; tab requires tuning and usable written string/fret data for every note, and unsupported staffs retain notation. No fingering is inferred. Cached capability and flags are display metadata; pitch, duration, timeline, MIDI and session results are untouched. Visible-track helpers drive rhythm-control availability.

`display-preferences.js` validates and persists independent `ui.scoreDisplay` (score-default/both/tab/notation) and `ui.tabRhythm` (automatic/show/hide) under the existing storage key. First use is score-default/automatic. `display-controls.js` saves intents, explains fallback and disables rhythm when no visible staff has tab without clearing the preference. Existing chord diagram preferences and stylesheet projection remain independent.

`alphatab-host.js` alone maps rhythm choices to native TabRhythmMode Automatic/ShowWithBars/Hidden and applies visibility before initial rendering and on display changes. Native rendering supplies rhythm suppression with notation and recomputes bounds for existing feedback overlays. The display callback resynchronizes controls after track/view changes. No transport/session reset is added.

`score-print-controls.js` owns Scores-menu readiness, click/status and popup-failure messaging, with the native action injected by bootstrap. Host `printScore` uses alphaTab's separate print renderer for current visible tracks, explicitly starting at bar 1 with no bar-count limit. Native printing opens the browser dialog and carries score/rhythm/chord settings; app feedback, fretboard and media overlays are absent. The live session is unchanged. Browser Save as PDF is the export route; no PDF library or score-byte rewrite is introduced. Bootstrap coordinates load/readiness callbacks.

Coverage: `tests/score-display.test.js` exercises native-model views/rhythm, fallback/default restoration and persistence. `tests/run-score-display-browser.cjs` uses an original generated two-track score, isolated Chrome and synthetic MIDI to check UI, Wait feedback, native clean printing, popup blocking, reload persistence and phone overflow. Real browser print destinations and physical MIDI remain owner acceptance.

## Realtime written-span timing — 2026-10-29

Owner approved replacing fixed onset-only grading with written target spans, including spread chord attacks. `score-playback.js:getPracticeEvents` publishes `targetEndTimeMs` from the existing `targetEndTick` (written group end capped at the next required onset). The tempo map supplies both onset and end; ties still require only their original attack and do not extend this target opportunity through continuation-only beats.

`practice-timing.js:realtimeHitWindow` owns the pure window policy: 120 real milliseconds of early grace, a half-open written deadline capped at the next required onset, and the old bounded 160 ms fallback only for absent/zero/invalid duration. `realtimeWindowExpired` supplies identical boundaries to reset/seek skipping, matching, held-evidence settlement and miss finalization. Playback speed scales early/fallback milliseconds, while written duration already lives in the selected playback clock. Exact boundaries belong to the next target/rest.

`realtime-session.js` assigns one input to one target: current pending pitch first, otherwise only the immediately upcoming onset within early grace, otherwise existing wrong-note attribution. Completing the upcoming target early never opens a farther target early. Explicit chord attacks no longer have a 60 ms first-to-last limit. The existing 60 ms burst evidence and `supportedHeldTone` policy remain conservative and unchanged; widening explicit attacks does not widen automatic held-note credit. Normalized input, correction/filter rules, channel/unison semantics and Wait are unchanged.

`media-practice.js:practiceEvents` projects onset, written end and capped target end into recording time through the same sync map, including nonlinear segments. It clips target ends to the active practice range in either clock without modifying original expected events. Synth events without a range keep their original identity. `practice-engine.js` continues applying latency consistently to input and clock advancement; no native transport or host changes.

`tests/realtime-windows.test.js` covers duration/fallback, speed, latency, rests, repeated pitches, fast early overlap, multi-voice caps, native repeats/ties and synth/recording loop endpoints. `tests/run-realtime-windows-browser.cjs` owns isolated Chrome/native rendering/transport checks with synthetic Poly/Hex input; it creates and closes its own ephemeral server/profile. No owner browser or hardware is used. Historical Stage 3 fixed-window and tight-chord policies are superseded only for Realtime.

## Fretboard missed-target display — 2026-10-29

`practice-visuals.js` keeps shared `noteStatesFromRecords` and `buildNotationMarks` unchanged. Only `buildFretboardModel` maps a current target's `missed` state to display state `expected` (blue). It does not mutate published states or session records. Bootstrap still supplies the same target and held-input evidence; context/advancement and the separate played-ring projection are unchanged. Correct and completed-with-errors targets retain their existing states. `fretboard-ui.js` consumes this model and describes the revised behavior accessibly; index.html owns matching help. No new module, setting, storage migration, alphaTab integration or grading/Wait/MIDI change.

`tests/fretboard.test.js` exercises real Realtime session misses with no input and partial chord input in Poly/Hex, checking score marks, unchanged records/results, blue missed targets and independent held wrong/released rings. Existing green chord, native import and completed-with-errors renderer checks remain in place. See DEV-NOTES for verification and pending hardware acceptance.

## Private extension / retained receiver — 2026-10-29

The extension is maintained outside this distribution in the owner’s Music File Chrome Extension project. Extension source, packaging, store materials and extension-only tests are absent here. Keep this separation in future updates; no customer-facing installation or store promotion.

The app retains js/lesson-import.js, js/lesson-import-data.js and lesson-import.css, initialized and invalidated by app-bootstrap.js. They validate untrusted versioned offers, show explicit review, and orchestrate existing score/media loaders. media-controls.importLesson retains nonzero timing application through host.applyMediaSyncPoints, source-generation checks, optional recording retention and practice-ready completion. Manual timing paste shares soundslicePoints and the ordinary Undo path. alphaTab remains owned solely by alphatab-host.js; MIDI/Wait/feedback rules are unchanged.

See [receiver contract and acceptance](LESSON-BRIDGE.md) for message fields, responsibilities and failure semantics. tests/lesson-import.test.js tests app validation/conversion; tests/run-lesson-import-browser.cjs now supplies a test-only protocol peer rather than importing private extension code.

## Triangle navigation follows the chosen pass — 2026-10-28

This supersedes the earlier triangle-no-seek decision. media-controls.seekSelectedTarget derives a performance tick from the selected expanded measure occurrence and fractional beat, projects it through mediaTimeAtTick, and uses seekRecording with preserveTime. Unsaved guide clicks seek immediately; saved anchor clicks seek on pointer release only if no drag occurred. Existing drag editing/resume behavior stays intact. The shared recording-seek path selects Recording when necessary and retains its generation/source guards and host cursor reveal. Native score clicks invalidate unfinished timeline seeks and keep the native occurrence selection. Red seconds, profiles, MIDI/grading and Wait rules are unchanged; selection alone never saves an anchor.

## Reset cursor follow — 2026-10-28

alphatab-host.stop now queues a cursor reveal for the native playback range start (or zero) before native Stop, and requests a layout-delayed reveal immediately and on matching worker position acknowledgement. The shared reveal helper accepts followOnly for Reset; both queued and acknowledged reveals honor auto-scroll off without changing the preference. Waveform and explicit loop reveals retain their existing behavior. Native Stop remains responsible for transport/reset position; grading, Wait and source handling are unchanged.

## Score selection in the sync editor — 2026-10-28

The native beatMouseUp handler in alphatab-host.js emits onMediaScoreTarget only for a completed single score click during media editing, after native seeking. media-timeline.js scoreTargetForBeat matches source beat and nearest native playback tick to preserve repeat occurrences and fractional positions. Bootstrap routes this to media-controls.scoreTargetSelected, which selects the form/anchor, updates Add/Update and reveals the timeline target without changing recording seconds or seeking again. Playback events, waveform seeks and score drags do not emit this intent. timelineGuides accepts an optional fractional/bar-end target for a temporary selected triangle; it never creates saved points.

revealMediaScoreTarget invalidates pending app cursor reveals from earlier waveform seeks before scrolling to the chosen measure. It never moves the native cursor. Triangle/form target selection continues to preserve both recording-time selections. No grading, Wait, matching or profile-format changes.

## Viewport media ruler and compact editor — 2026-10-28

`media-controls.js` now keeps the SVG at viewport width, using a zero-height wide spacer for horizontal scroll extent and a sticky SVG with a moving viewBox. Logical time coordinates remain -12..1012; pointer seek, drag deltas and playback scrolling use the virtual recording width (viewport width × zoom). Labels/markers retain screen-sized geometry. Scroll redraws are animation-frame coalesced, reuse cached timelineGuides and avoid rebuilding the point list; only visible guides/anchors and waveform columns are emitted. This supersedes the recording-wide SVG sizing in earlier geometry notes and avoids browser raster-size blur at extreme zoom.

`media-timeline.js` adds pure timelineRuler: choose 1/2/5 × powers-of-ten millisecond intervals for approximately 90 px spacing, emit only visible ticks, and format precision from the interval (up to milliseconds). `media-sync.css` owns sticky viewport/spacer/tick presentation. No profile format, native playback, matching or grading changes.

Editor opening reuses the toolbar's existing Load/options popup action when no player is attached and no load is busy; otherwise focus goes to the point action. Field guidance moves to the existing options disclosure. The editor keeps one preview/playhead summary and hides only generic editing reminders from the lower action status, preserving confirmations/errors. `workspace-panels.js` changes the media editor first-use/reset preference from 400 to 320 px; saved manual heights and viewport fitting remain authoritative. Fretboard hiding/restoration is unchanged.

## Launchers prefer localhost — 2026-10-28

local-web-server.cjs remains the shared runtime for both platform wrappers. It still binds only 127.0.0.1, but constructs the browser URL with localhost and the validated effective GTS_PORT (8081 by default). The same URL is printed, opened after successful listen, and passed to the existing copyAddress path. Startup separately identifies the loopback IP/port. Wrapper comments explain the shared behavior. Existing file allowlisting, errors, clipboard commands, browser launch and Live Server independence remain intact. No redirect, storage migration, new module, runtime trainer/MIDI change or version bump.

## YouTube metadata readiness — 2026-10-28

youtubeMediaPlayer in js/media-player.js now distinguishes iframe onReady from recording metadata readiness. After onReady, a 100 ms timer waits for a finite positive getDuration before resolving handler.ready and capturing durationMs. The existing 20-second load deadline covers both phases. Success, cancellation and provider errors clean up both timers; late/repeated onReady cannot recreate them. No play/seek request is used to force metadata. media-controls still owns loading, failure disposal, alignment and automatic source selection through the native host. Errors 101/150 explain embedded-playback refusal and suggest another recording. No new module, provider bypass, storage, MIDI, grading or Wait behavior change.

## Media sync editing polish — 2026-10-27

media-player.js keeps YouTube's last positive duration stable when new metadata differs by at most 1000 ms, including a temporary zero. Larger changes remain visible to validation. This prevents fractional duration revisions from invalidating an unchanged terminal anchor during edits; it does not relax validatePoints or permit user-entered times beyond the stable recording extent. HTML media duration behavior is unchanged. Actual provider reproduction remains pending.

media-controls.js selects loaded local, URL, YouTube and embedded recordings through the existing selectRecording/beginMediaPlayback path after alignment/profile readiness, without autoplay. The internal loading flag permits this transition while external load controls stay busy. edit applies native validation before committing local points/history. Existing host APIs, source restoration, grading and Wait semantics remain unchanged.

index.html/media-sync.css distinguish purple score-target and red recording-time lanes with a divider, explain Copy playhead versus Add/Update, and use 0.01-second input steps while retaining typed millisecond precision. Zoom sits immediately above the timeline and sticks to the editor scroll viewport. Paste/help move to Load/options; header labels are compact. workspace-panels.js excludes the temporarily hidden fretboard from fitting during sync editing; CSS hides it without changing stored visibility, orientation or size. Body class observation restores sizing on editor exit. No new module or storage schema.

## MusicXML presentation fidelity boundary — investigated/deferred 2026-10-26

The pinned alphaTab 1.8.4 importer/model does not retain chord-frame finger numerals, independent above/below direction-word placement or harmony bass in chord names. Investigation and private local model/SVG evidence are recorded in DEV-NOTES.md; no new module, runtime adapter, rendering layer or dependency change was implemented. A future repair must keep native runtime integration in js/alphatab-host.js, separate source presentation metadata from practice data, preserve original/library bytes and grading, and use original synthetic fixtures for public tests. Restoring slash bass through the chord-name model is a candidate; numbered diagrams and separate annotation lanes need additional presentation support and layout validation. Ordinary multiline Beat.text is not equivalent to faithful above/below placement. Revisit only under a new explicit scope; do not silently patch vendor files or claim a stable upgrade resolves these losses.

## Beta v0.0.4 and static hosting preparation — 2026-10-24

The owner explicitly authorized Beta v0.0.4 after licensing, superseding the earlier release hold. version.json remains the single version metadata source; AGENTS/current development guidance record the new baseline. docs/releases/v0.0.4.md is the saved release body, and docs/PUBLISHING.md owns GitHub license verification, visibility/Pages instructions and release maintenance. README explains player-facing release ZIP selection without embedding a version number. Root .nojekyll makes branch-root Pages publish the committed static tree; it does not introduce a build, deployment workflow or runtime module. Native alphaTab, MIDI matching, Wait progression and feedback behavior are unchanged. Tag/release publication does not change repository visibility or enable hosting. A main-based Pages site tracks later pushes independently of fixed release tags. Verification, publication and pending hosted/Fishman acceptance are distinct in DEV-NOTES.md.

## Application and dependency licensing — 2026-10-24

Original application code/docs/artwork are AGPL-3.0-or-later as stated in root LICENSE plus docs/LICENSING.md, with explicit third-party exceptions. alphatab-host.js contains native-method compatibility adaptations and is marked MPL-2.0; the combined AGPL distribution uses MPL section 3.3 additional distribution without removing MPL rights. Vendor runtime bytes remain unchanged. Original demos retain CC0; imported user media/scores retain their rights.

docs/LICENSING.md owns the scope, dependency inventory, exact upstream source links, distribution duties and maintenance instructions; docs/licenses holds Apache text and integrated MIT/BSD notices. README owns player-friendly license/source navigation, inherited by README.html through readme-guide.js. index.html Help exposes License & Source, copyright and warranty/redistribution notices. The launcher allowlists root LICENSE and serves extensionless license files/.txt as text so this path works offline as well as on Live Server; containment and private-path checks remain intact.

The alphaTab updater now extracts and requires seven notice/provenance files alongside ten runtime assets before replacing the vendor directory; all seventeen receive manifest hashes. Its isolated fixture verifies complete notice installation/hashes and missing-license rejection without changing the real bundle. Dependency upgrades must also review the separate integrated-library notices and versioned source references; package verification alone is not a licensing review. No new runtime module, MIDI/Wait/feedback/native transport behavior, schema or build step. Beta stays 0.0.3; next tag/release and repository visibility/hosting remain on hold. Verification and limits are recorded in DEV-NOTES.md.

## Owner-tested MIDI comparison results — 2026-10-24

README appendix experience now reflects owner confirmation: TriplePlay works successfully with occasional tracking mistakes and was more reliable than software in their tests; MG3 is usable with occasional extras and some chords benefit from a gentle rake; MiGiC Poly can support Wait with distracting visuals hidden but produces many extra attacks/wrong pitches. NX and remaining alternatives stay untested. Remove the per-model TriplePlay disclaimer at the owner's request; do not turn the personal comparison into a universal benchmark. Demo links are external manufacturer pages, not bundled downloads. Explicitly retain visibility-versus-grading/detection and One at a time-versus-Together distinctions. This supersedes earlier appendix status descriptions without introducing runtime/MIDI/grading modules or changes.

## Explicit MIDI input requirement and TriplePlay naming — 2026-10-24

README opening/setup text and the first paragraph of index.html Quick Help explicitly state that recognition/grading/Wait require incoming MIDI, with audio-to-MIDI conversion performed externally. The app has no microphone/audio-interface recognition path; recording playback/sync is distinct from performance input. Scores/playback remain available without MIDI. Player-facing option labels use the Fishman TriplePlay family name; the appendix retains Connect-specific owner-use evidence rather than implying all variants were tested. This is content only: no runtime modules, input routing, recording/media, alphaTab, grading or default changes.

## MIDI options comparison appendix — 2026-10-24

README.md owns a source-linked comparison appendix, linked from its TOC and clean-input setup section; README.html continues to render the same Markdown through the existing guide renderer. guide.css adds a 140px minimum cell width within its existing horizontally scrollable table, keeping columns readable on phones without widening the page; this standalone stylesheet does not affect the app. The appendix distinguishes owner-used Connect/MIDI Guitar 3 setups from untested alternatives, MIDI converters from SubSix multichannel audio, mono/poly claims, routing requirements and unverified bass support. This is a documentation comparison, not a device support registry, purchase endorsement or tested-quality ranking. No hardware autodetection, MIDI adapter, bass mapping, settings, runtime module or grading changes are introduced; all existing integration boundaries remain.

## Tracking-related feedback guidance — 2026-10-24

README.md's Reading the feedback section and index.html Quick Help now explicitly connect upstream tracking errors to correctly played notes appearing wrong or unrecognized. They identify the existing independent Tab highlights, Incorrect fret numbers and Poly estimates controls as optional visual simplification. Hiding them neither changes grading/Wait progression nor recovers missing input; setup/tolerance guidance remains separate. This is explanatory content only: no controls, defaults, storage, feedback projection, session logic, MIDI or alphaTab behavior changed and no new module was introduced.

## External MIDI setup guidance — 2026-10-24

README.md owns player-facing hardware/software options, clean-input setup, tracking limitations and deliberate slower-rake advice; README.html renders the same source. index.html Help provides a brief reminder and a local guide anchor. Manufacturer links distinguish TriplePlay pickup fit/per-string sensitivity from MIDI Guitar 3 interface gain, tracker Input/Gate and actual tuning; they are examples, not automatic device configuration or a universal preset. Ordinary audio/MPE input is not treated as verified Hex string identity. Wait One at a time versus Together-window and Realtime timing advice reflects existing behavior, not new matching rules. Diagnostics and tolerance controls keep their existing owners. No runtime module, MIDI routing, grading, feedback, preferences, alphaTab or transport change.

## First-use fretboard view — 2026-10-24

`display-preferences.js` now defaults/falls back to internal `bar` (Beat + Bar), matching app-state.js and the initial index.html selector. Existing validation still accepts saved `beat`, `next` and `bar` without rewriting valid choices. Note labels, alternates off, visible neck, right-handed orientation and automatic sizing already match the owner's defaults. `fretboard-controls.js` continues to save view/labels/alternates/orientation through `gts.displayPreferences`; Display owns visibility and workspace-panels.js separately persists size/automatic mode in `gts.workspacePanelSizes`. Score loading and hiding the panel do not reset preferences. No schema migration, new module, preview algorithm, session/grade/MIDI or alphaTab changes; earlier Beat first-use descriptions are historical.

## Cancel pending native audio startup and publishing workflow — 2026-10-24

`alphatab-host.js` owns `installAlphaTabAudioStartupCompatibility`, called by the existing `installAlphaTabCompatibility` before constructing the API. The bundled classic-script alphaTab 1.8.4 AudioWorklet output creates a BufferSource synchronously but starts it only after async module loading; native Pause previously stopped an unstarted source and left that callback alive. The compatibility installer gates on `meta.version` plus the known native startup method signature, is idempotent per prototype, and leaves other/newer implementations and ScriptProcessor/media outputs unchanged. Bundled vendor bytes remain untouched.

The guarded Worklet play method retains native base source allocation, module URL (`settings.core.scriptFile` for this app's classic bundle), processor options, bound message handler and pending sample delivery. A per-output WeakMap identifies each startup; Pause removes that identity, disconnects an unstarted source without calling invalid stop(), then delegates native Pause for worklet/message cleanup. Started sources still use native stop/disconnect. Completion checks the startup identity and context before creating/connecting nodes, so pause, restart, destroy or source replacement invalidates obsolete work. Current load failures clean up and log; obsolete rejections cannot cancel a newer start. This intentionally depends on the pinned native output fields; a vendor upgrade requires reviewing the guard and running the native lifecycle/browser tests rather than applying this shim blindly. No practice state, grading, MIDI normalization, alphaTab cursor/seek policy or Wait progression is changed.

`tests/audio-startup.test.js` owns native-class lifecycle regressions; `tests/run-fast-pause-browser.cjs` owns deterministic delayed-worklet browser reproduction and recovery checks. The existing sync-practice browser runner removes its former worklet-ready wait. See DEV-NOTES for before/after evidence and actual validation.

AGENTS.md now records standing owner authorization for descriptive commits and normal pushes after verified updates. Routine updates do not create versions/tags/releases. Explicit version/release requests use the separately documented release workflow, with ambiguity resolved before publication. Existing v0.0.3 already exists; retain version.json at 0.0.3 and hold new versions/tags/releases pending the owner's documentation update. These instructions supersede older dated owner-only publishing descriptions.

## Manual downloads and menu scope — 2026-10-24

Owner approved retaining Settings for MIDI device configuration and Practice for session/feedback choices. LED hardware integration and automatic app version checking remain deferred. No Piano Trainer changes are included.

`index.html` owns the static Downloads & releases anchor in Help & Guide. It opens the repository's `/releases` page in a separate tab with `rel="noopener"`; it does not query GitHub, compare versions, download automatically or touch session state. The general releases page remains usable before the first release and avoids assuming `/releases/latest` exists. `README.md` owns player-facing manual-update instructions and the existing main-branch ZIP fallback. `README.html` and `js/readme-guide.js` continue to render that same guide locally; no new module or guide build step is introduced.

Keep `version.json` at the current 0.0.3 baseline for this change. If app version display/checking is separately approved later, use that file as the single app version source, updated for published versions rather than every push. Main-branch ZIPs can contain unpublished changes. Browser library/preferences remain tied to browser profile and origin; replacing app files does not migrate storage between hostnames or ports. Native alphaTab, MIDI routing, Wait progression and grading/feedback owners are unchanged. Actual checks and owner acceptance are recorded in DEV-NOTES.md.

## Paused loop reveal and repeat/jump media evidence — 2026-10-24

`alphatab-host.js` now shares revealScoreCursor between explicit media seeks and applied practice-loop ranges. applyPracticeLoop still pauses native transport, applies native range/loop settings and seeks to the start; it additionally schedules one destination reveal, repeated on the matching playerPositionChanged acknowledgement. cursorRevealTick records that pending destination and cursorRevealGeneration cancels obsolete frame callbacks, disabled-loop choices, source return and score replacement. Two animation frames allow native cursor bounds to update. With Auto-scroll on, native scrollToCursor forces the reveal; with it off, the existing bounded score-viewport fallback reveals the rendered cursor without changing preferences or scrolling the outer page. No interval-based following, playback, grading or count-in changes; restoration suppresses reveals until ready. No new runtime modules.

`score-playback.js` continues to consume alphaTab tickLookup.masterBars in performed order, retaining written measure + occurrence + monotonic playback tick. `media-sync.js` resolves barIndex/barOccurence/barPosition against that expanded sequence; repeated visits never share a recording time by written measure alone. Tests now explicitly cover ordinary repeats, alternate endings, D.C. al Coda, D.S. al Coda and D.C. al Fine through actual native GP generation/import, native sync points, nonlinear per-visit mapping, paused seeks and continuous recording traversal. This adds evidence, not a custom repeat/jump parser. Recordings must follow the score's native recognized form.

`tests/media-repeat-fixtures.js` owns synthetic native score/GP exports and expected forms shared by `media-repeats.test.js` and `run-loop-media-repeats-browser.cjs`. The browser runner owns its temporary server/profile/in-memory WAV and checks long-score paused range reveals in both sources/auto-scroll states, rapid and same-position range edits, per-visit media seeks and actual recording-clock traversal. Existing sync editor/practice regressions remain separate. See DEV-NOTES for final evidence and physical/listening limits.

## Explicit sync preview exit and Left video default — 2026-10-24

`media-controls.js` adds Finish editing / Return to practice, sharing the editor close handler with ×. It hides/persists the editor, calls the existing host.setMediaEditing(false) through renderLayout, and focuses main Play without starting playback or changing the selected source. Existing bootstrap afterEdit callbacks prepare fresh sessions; the host retains native pause/range/count-in restoration. Current unsaved alignment is retained, not implicitly saved. Main transport text/accessible labels in app-bootstrap.js distinguish Preview from Play; editor help states that targets, grading and loops are suspended even with Synth audio selected.

`loop-controls.js` gates both inputs and injected intents during media.editing or media.returning. It explains suspension/restoration while preserving the saved enabled range/count-in and existing native host ownership. No MIDI, matching, feedback projection or Wait progression changes. `media-controls.js` first-use layout and media-sync.js invalid/missing profile layout fallback are Left; valid existing preferences and profile layouts still win. No storage schema changes or new runtime modules.

`tests/run-sync-practice-browser.cjs` starts/closes its own loopback server and isolated Chrome profile; uses bundled native demo import, in-memory WAV and synthetic MIDI to check source/editor transitions, native range/shading/cursor, staff/tab/fretboard grading, Wait gating and placement persistence. See DEV-NOTES for actual results and pending physical/video acceptance. Existing media restoration is asynchronous: playerReady and the saved seek acknowledgement must complete before normal input is used; no new transport path is introduced.

## MIDI tolerance first-use defaults and setup guidance — 2026-10-24

`practice-preferences.js` now defaults heldNoteTolerance to two and extraStringTolerance to internal (Skipped strings only). `app-state.js`, initial HTML selections, save-validation fallbacks and the display-only practice-menu summary agree. Existing validated stored choices always win, including One/Off. Legacy allowMutedStringNoise booleans now explicitly map true→all and false→off, so a previously disabled choice is not replaced by the new first-use default. Missing/invalid fields use the new defaults; no migration rewrites valid preferences or session/grading algorithms.

Tracking spikes stay on; written-range and per-device brief-note filtering stay off, with unchanged 30 ms duration. All four independent feedback preferences stay on at first use. README records setup advice, first-use defaults, risks and the owner's optional more-tolerant setup; Help and the expanded tolerance section add a brief pointer without a badge. Poly helper text distinguishes estimated positions from detected fingering. Existing eligibility, pause/reset, persistence ownership, native transport and MIDI matching remain unchanged. `run-tolerance-defaults-browser.cjs` covers fresh/returning UI and reload/phone layouts in isolated profiles.

## Alternate-guide paint contrast — 2026-10-24

style.css applies alternate opacity independently: pale-blue circle stroke uses 0.7 opacity/1.8px width, while 12px labels use brighter pale blue at 0.9 opacity. Group-wide opacity is removed so text can be clearer than the outline and the dark fill masks underlying strings. Dashed shape, marker radius, render order, view models and all feedback/grading ownership remain unchanged. The existing preview browser runner optionally saves unobstructed screenshots after closing the popup for visual review.

## Collected-tone replay display provenance — 2026-10-24

`FretboardHeldNotes.remember` additionally consumes the evaluator's existing ignored-collected-tone outcome. Bootstrap supplies read-only expected events and the current session note-state snapshot; the helper resolves only that outcome's event and interpreted pitch to already accepted note IDs (correct/completed-with-errors). It links the new raw held object to those IDs without modifying outcomes, slots, scores, MIDI held state or source data. Repeated release/replays therefore retain display attribution across target advancement. Missing event/credit is not inferred; wrong/pending/filter/strum-tail outcomes are not promoted to acceptance. Original correct/onset-correction and paused-input handling remain unchanged. This is specific to replay outcomes the evaluator already forgives; Realtime error rules are untouched.

## Measure continuity and alternate-position projection — 2026-10-24

`fretboard-context.js` now accepts `{loop}` in fretboardContext. Next-onset selection uses the filtered native playback event sequence and wraps to its first onset only for enabled loops. Bar mode appends that single next onset (all simultaneous voices) only when its current playback-measure context contains no future onset. Past positions remain neutral; entering the next occurrence selects its own full bar. Rests/ties are not converted into required attacks. Bootstrap supplies the existing loop-enabled state; no native transport or grading events are changed.

`app-state.js`/`display-preferences.js` own boolean `ui.showAlternatePositions`, default false, validated and saved independently under existing gts.displayPreferences. `fretboard-controls.js` wires one local checkbox. `practice-visuals.js` computes exact pitch-minus-open-string fret candidates from current supported written targets only, within its already-selected display range; it deduplicates by string/fret after written target/context priority. This computation ignores note correctness and MIDI input mode, never supplies finger data and never changes score/session notes. Alternatives cannot widen the neck or add attack requirements.

`fretboard-ui.js` renders alternatives before written context/targets and live rings, using a distinct faint dashed-blue style and accessible explanation. Alternate guides cannot inherit green/red states. Correctness, live wrong rings, accepted-tail suppression and tab feedback retain their existing owners. README is updated as the player guide; this section and FRETBOARD.md retain technical semantics/limitations. Native repeat/loop/end browser coverage is in tests/run-fretboard-preview-browser.cjs (isolated profile, in-memory native GP fixture, optional GTS_PLAYWRIGHT_MODULE/GTS_BROWSER_CHANNEL/GTS_SCREENSHOT_DIR and base URL). Pure tests cover rests, simultaneous voices, exact pitches, capo/tuning, deduplication, neutral colors, unavailable fingers and independent preference storage.

## Held-tail fretboard display provenance — 2026-10-24

New `fretboard-held-notes.js` owns display-only `FretboardHeldNotes`: a WeakMap links the router's actual held Note-On object to the accepted outcome's event/note IDs and interpreted pitch; a WeakSet marks fresh ungraded attacks. It consumes existing `correct`/successful `pitch-corrected` outcomes after grading, never writes raw MIDI, session records, outcomes or note states, and never classifies errors. Exact object identity prevents release/reattack or same-pitch/channel input from borrowing earlier acceptance. Onset correction resolves the raw held object via the existing correction metadata. Weak keys expire with released/reset router objects rather than accumulating performance history.

Before projecting fretboard input, `visible` suppresses known accepted attacks from a prior target only while their note IDs retain accepted result states. Current-target attacks, explicitly credited held pitches, unclassified input and existing live wrong attribution remain visible. Result reset invalidates old attribution through the existing note-state snapshot; release/new attacks have distinct identities. Ungraded attacks are copied into the visual projection with `fretboardUngraded`, and practice-visuals uses neutral played state ahead of stale lastFeedback colors (existing live wrong attribution still wins). Raw input is not mutated. This affects Poly and Hex equally; only their existing possible-position/string-mapping geometry differs.

Bootstrap now isolates the unchanged fretboard build/render path in `renderPracticeFretboard`. The router callback remembers display provenance after the existing evaluator returns. Wait can synchronously publish/advance before returning its outcome; in that case bootstrap refreshes only the fretboard after remembering, avoiding a second score/tab feedback paint or any extra session operation. Ordinary trainer paints use the same helper; hidden fretboards still accumulate provenance so revealing one is consistent. Editing retains existing ungraded presentation guards. Score/tab mark builders, capture, matching, Wait progression and held-note tolerance are unchanged.

`tests/fretboard-held-notes.test.js` uses actual Wait Collect/Together and Realtime sessions in Poly/Hex, checking no mutation of records/stats/held evidence/tab marks, fresh object identity, accepted-with-errors tails, wrong-ring preservation, correction identity, current held credit and paused neutral input. `tests/run-fretboard-held-browser.cjs` injects synthetic MIDI into an isolated Live Server browser using a single-track native GP fixture and exercises real bootstrap/DOM behavior in both practice modes/input layouts. No physical device/profile is touched; Playwright remains an optional test dependency (`GTS_PLAYWRIGHT_MODULE`, `GTS_BROWSER_CHANNEL`, optional base URL).

## Player guide, optional demos and ZIP launchers — 2026-10-24

Player-guide policy: omit the app version number and deferred-feature inventory from README; explain current pitch grading where relevant. Node.js is required by the optional bundled launcher server, not browser runtime or existing Live Server use. README.html inherits these content changes from the same Markdown source.

The root README.md is the beginner-facing guide and single content source for GitHub and README.html. Technical setup/checks are indexed in DEVELOPMENT.md; dated technical history stays here, in DEV-NOTES and TODO. README.html loads only local assets: guide.css, pinned/licensed Marked 15.0.12 and js/readme-guide.js. The script fetches the trusted repository README, renders headings with stable IDs for its plain headings, honors initial deep links and provides a readable failure message. It never receives uploaded Markdown. Keep content links usable in GitHub and the local guide. Help & Guide remains a brief quick start and opens the full formatted guide in a separate tab; it does not navigate the practice tab.

js/demo-scores.js owns a fixed three-entry original score catalog, same-origin fetch, transient busy state and status/error text. Bootstrap initializes it with the existing loadScoreFile injection. The module converts bundled bytes into an ordinary File; alphatab-host.js remains the only runtime alphaTab integration. Native load callbacks refresh score/library controls as for an ordinary user file. No first-run storage migration, JSON seeding, automatic save/play or special MIDI/grading behavior is introduced. Explicit Save to Library uses existing score-library/library-store ownership and original bytes. assets/demos includes CC0 originals, editable AlphaTex source and generated GP files; tools/generate-demo-scores.cjs is offline authoring tooling using bundled alphaTab, never runtime code.

local-web-server.cjs is an optional Node 22+ static server for extracted ZIPs, separate from app runtime and the owner's Live Server. Launchers/Guitar Trainer - Windows.bat and Guitar Trainer - Mac.command resolve the project root and call it with --open. It binds to loopback only, defaults to port 8081 (GTS_PORT override), opens the default browser after successful listen and reports startup/port errors without opening a different server. Static GET/HEAD routes are allowlisted with decoded-path and realpath containment checks; JS, native worker/worklet/font and guide assets retain correct content types. No dependencies, build, LAN hosting, helper integration or installation are added. The Mac launcher has LF enforced by .gitattributes; executable permissions/security prompts remain platform acceptance items. Local/hosted/Live Server origins keep separate existing IndexedDB/localStorage; a stable hostname/port is important.

Runtime scoring, Wait progression, feedback interpretation, MIDI normalization and native transport are unchanged. tests/guide-launchers.test.js verifies actual HTTP routing and native import/SVG/MIDI/practice targets; tests/run-guide-demos-browser.cjs uses an isolated browser/library and blocks remote requests to check local/offline flows. Detailed commands and platform limits are in DEVELOPMENT.md; final evidence is recorded in DEV-NOTES.

The local server also owns the interactive launcher URL-copy action: C then Enter invokes clip.exe on Windows or pbcopy on Mac through stdin, without a shell or browser clipboard permission. It prints success or a manual-copy fallback and leaves server/playback unaffected. Tests inject clipboard processes without modifying the real clipboard. The address is localhost for this computer, not a LAN IP.

## Scale the neck into shorter manual frames — 2026-10-24

Pure `fretboardFit` in fretboard-geometry computes one scale <= 1 from available width/height and horizontal-scrollbar allowance. Horizontal layout can reflow at the inverse scale to use the frame width while keeping circles/text undistorted. `fretboard-ui` includes available height in its model/size signature and applies this fit only within the bounded `.fretboard-panel`; unconstrained standalone render fixtures retain natural sizing rather than feeding their own content height back into layout. The existing ResizeObserver handles both dimensions. Physical geometry and grading data are unchanged.

SVG `viewBox` retains logical geometry; pixel width/height apply the same scale. `data-natural-width`/`data-natural-height` retain unscaled dimensions and `data-scale` records display scale. workspace-panels uses natural dimensions to calculate automatic fit, preventing a scaled short frame from becoming the new automatic default. Current sparse-label selection uses rendered width; right-edge anchoring accounts for height-driven pixel-width changes. The neck scroller suppresses vertical overflow after fitting, and browser tests verify the strings actually fit, not just that a scrollbar is hidden. Existing height/mode localStorage is unchanged.

## Automatic versus manual fretboard frame — 2026-10-24

`workspace-panels.js` replaces the unconditional content floor with explicit automatic/manual modes. Pure `fretboardPanelHeight` (renamed from fretboardPanelMinimum) computes automatic fit from neck height, measured frame chrome and optional horizontal-scrollbar allowance; `usesAutomaticFretboardHeight` reads mode compatibility. `gts.workspacePanelSizes` retains existing numeric panel fields and adds `fretboardAutoHeight`: absent numeric fretboard preference means automatic first use, legacy numeric preferences mean manual, and an explicit boolean takes precedence. Storage failures retain in-memory operation.

Automatic fit uses its computed height as both desired and minimum; it does not retain the old fixed 190px default as extra padding. Horizontal overflow reserves at least 18px (or measured native scrollbar thickness); otherwise it reserves zero. Manual mode uses the stored size and a 144px tools floor, permitting vertical scrolling. Drag/Up/Down selects manual mode; double-click/Home and global layout reset select automatic mode. Existing viewport fitting/media panel sizing remain. Automatic calculations never rewrite stored numeric preferences. `workspace-panels.css` trims only fretboard top/bottom padding (12px/4px). The native score, neck geometry, labels, marker size, transport and MIDI/session rules are unchanged. This supersedes the prior unconditional minimum documented below.

## Fretboard frame content minimum — 2026-10-23

`workspace-panels.js` owns fitting the frame without changing fretboard geometry or grading. Pure `fretboardPanelMinimum` reserves SVG height, measured panel padding/borders, 18px for horizontal scrolling and at least 144px for local tools, within the existing 400px ceiling. `fitPanelSizes` accepts optional per-panel minimums: the effective desired height is at least the current content floor, and constrained screens cannot shrink below it. Stored preferred heights are neither overwritten nor migrated by automatic fitting. Larger saved preferences remain authoritative above the floor; drag/keyboard/reset still use existing persistence.

The workspace MutationObserver also watches fretboard-content child replacement, so startup/load/track changes recalculate the minimum from the renderer's explicit SVG height. Existing workspace resize/visibility observers handle enable/reveal and viewport changes. `workspace-panels.css` removes the overriding 32vh fretboard cap; the existing outer workspace scrolling and score minimum handle short screens. Orientation, help, rendering, MIDI and transport remain independent. Browser checks seed a small saved preference, assert no vertical overflow in frame/content/neck scroller for all fixture string counts and responsive widths, and confirm auto fitting leaves the saved preference unchanged.

## Fretboard popup owns orientation/help — 2026-10-23

Display's duplicate orientation checkbox and help disclosure are removed; Show virtual fretboard remains. `fretboard-controls.js` now writes `AppState.ui.leftHanded`, calls the existing `saveDisplayPreferences`, and invokes the injected repaint directly. It no longer dispatches through the deleted Display checkbox. `display-controls.js` and bootstrap no longer query/wire that checkbox. The preference key/schema/default and render model are unchanged; hidden-neck choices are retained. Full help guidance and `fretboard-help-status` move into the popup's existing help disclosure, preserving `fretboard-ui`'s live status target and Help's existing toggle/reposition behavior. Obsolete Display-only styles are removed. This supersedes older orientation-forwarding descriptions.

## Fretboard readability and resize projection — 2026-10-23

`fretboard-geometry.js` accepts an optional available width in geometry/fret-wire/note-center helpers. Width is clamped to `160 + 26 × maxFret`; each cell reserves 24px and distributes remaining space with the exponential taper. Vertical geometry depends only on string count (24px spacing), not viewport. Pure `fretNumberVisible` selects all labels at comfortable widths or 0/landmarks/final/current targets when compressed. These are display coordinates, never score or MIDI fret transforms.

`fretboard-ui.js` uses explicit equal SVG pixel/viewBox dimensions so markers/text stay round and readable. A single ResizeObserver watches the container; its callback redraws the last model only when the model/available-width signature changes. Initialization disconnects the former observer, avoiding duplicate ownership. Feedback redraws retain scroll; width changes in left-handed mode preserve right-edge distance using the previous viewport width. Hidden/zero-width containers use fallback geometry until observed at a usable width. The renderer adds a mirrored nonzero-capo badge from existing model metadata. No app state, persistence, native alphaTab, normalization or session behavior changes.

Available width excludes container padding reserved for the close control. `workspace-panels.css` no longer forces SVG height to panel height or overrides phone minimum width to 1200px; geometry owns SVG dimensions while the existing panel/scroll container owns clipping and resizing. Browser checks compare rendered dimensions to SVG attributes as well as measuring markers, so SVG letterboxing cannot mask a conflicting stylesheet rule.

`tests/fretboard-readability.test.js` covers invariant height, minimum cell widths, round-marker coordinate geometry, mirroring and sparse-label exceptions. The existing isolated browser runner additionally measures actual 20px round circles/12px text and unchanged SVG height at 1440/800/390 widths, checks sparse labels/capo and runs existing geometry/app UI regressions.

## Fretboard previews, labels and paused browsing — 2026-10-23

- `fretboard-context.js` is a pure display/timeline adapter: filters selected-track native events by enabled playback range; selects next-onset or same-playback-measure context; finds adjacent distinct onset ticks across voices; formats explicit fret/finger/blank label choices. It never changes sessions, scoring, MIDI or native state. Written `nextBeat` links alone are not used for repeat navigation.
- `score-playback.js` now retains native `leftHandFinger` on normalized notes (unknown = -2). Imported fingering travels with existing note/beat identities through grouped practice events. No matching, attacks or tie rules change.
- `practice-visuals.js` accepts display-only context events and label mode. It resolves supported positions using the current staff, deduplicates context positions with current > future > past priority, and extends geometry through fret 36 where needed. Historical noteStates are never applied to context. Current targets still consume existing pitch-based session states; alternate-position Poly acceptance remains green. Played-note projections retain their existing separate behavior.
- `fretboard-ui.js` renders context before targets and held rings. Labels remain readable beside small correctness accents; finger mode never invents missing data. `fretboard-controls.js` owns the local popup, validated preference changes, help, orientation forwarding to the existing Display handler, and injected navigation callbacks. Native popover positioning avoids clipping in the short panel; outside click/Escape/resize dismiss it. It does not import alphaTab or grade MIDI.
- `display-preferences.js` validates/saves independent `fretboardView` (`beat`/`next`/`bar`) and `fretboardLabels` (`notes`/`frets`/`fingers`/`none`). Missing/invalid values default to beat/notes; saved visibility/orientation and score feedback remain independent. `app-state.js` carries matching first-use values.
- Bootstrap injects navigation and builds preview context from `playbackTimeline`, not grading targets. Arrow browsing stops/configures existing Wait state, pauses native transport, clears held MIDI and resets Realtime through existing lifecycle owners. Host-only `seekPausedTick` cancels count-in, pauses and sets native ticks without Play. A transient browsing tick selects native rests/ties for display without creating grading targets. It is used only while still at that position and paused, cleared on Play/foundation rebuild, and superseded by later score/loop seeks. Normal native seek acknowledgements update existing controllers. No new Wait progression or feedback-attribution rules are introduced.

`tests/fretboard-context.test.js` covers pure context/range/priority/persistence/fingering, including actual bundled-native Guitar Pro fingering round-trip. `tests/run-fretboard-browser.cjs` uses an isolated browser against existing Live Server, imports the public native fixture, exercises real controls/navigation and runs the older geometry/media UI harnesses. It accepts `GTS_PLAYWRIGHT_MODULE`, optional `GTS_BROWSER_CHANNEL`, base URL argument and optional `GTS_SCREENSHOT_DIR`; these are test dependencies only. Physical MIDI/listening acceptance remains separate.

## Idle fretboard target preview — 2026-10-23

practice-visuals.js exports fretboardDisplayEvent, a pure display selector. Bootstrap uses it only for the fretboard: prefer trainer.currentEvent; before a session starts, fall back to the first expected attack at/after tickPosition. Expected events already honor the practice range. Idle previews use empty correctness states. Editing blocks the preview, and started/completed sessions with no target do not acquire a fallback. No session/grading targets or transport state are written; score overlays continue to consume the actual trainer target.

## Startup fretboard fallback — 2026-10-23

buildFretboardModel accepts an explicit noScore display flag supplied by bootstrap from !AppState.score. Only when that flag is true and no track exists does it use a local standard six-string tuning; no state/track/expected events are fabricated. Loaded/unsupported tracks retain existing tuning validation and message behavior. Rendering, visibility/orientation preferences and grading owners are unchanged.

## Settings status text — 2026-10-23

The primary MIDI status now hides known routine confirmations only while an input is active; exceptional/unknown, waiting, no-input and access-error statuses remain visible. Diagnostics retain the full status. The main-view profile label is removed; persistence guidance stays in Device settings help. Hex mapping text reports the channel sequence without explaining automatically enforced dropdown bounds. Device controls/IDs, persistence and routing remain unchanged.

## Settings composition and profile feedback — 2026-10-23

index.html/menu-controls.css give Settings a single device/mode reading column with responsive channel/bend rows and native help/diagnostics disclosures. Existing control IDs remain; MIDI support and the duplicate status readout move into diagnostics, while the primary status/error line remains visible. renderMidiUi identifies the selected device profile and disables Settings mode/channel/base/order/bend edits without an active input, preventing changes that cannot be saved to a device. Existing handlers retain their owners and saveActiveMidiSettings calls.

The per-device audit confirmed existing MidiDevicePreferences/router behavior: separate validated mode/channel/base/reverse/bend/latency profiles, remembered-input return even before score loading, no substitute device, and explicit None/manual selection priority. No router, persistence schema, score-loading, transport or grading changes. tests/run-midi-settings-browser.cjs exercises actual handlers with synthetic ports in an isolated browser, including late arrival and reload; physical acceptance remains separate.

## Practice menu composition — 2026-10-23

See [Practice menu and presets](#practice-menu-and-presets) for the current order and placement of settings. Native details/summary provides keyboard/touch-accessible disclosure; existing control IDs, help associations, conditional Wait/duration controls and event handlers are retained. Long tolerance policies remain in inline help. Disclosure openness is transient DOM state and is not rewritten by trainer renders or saved as a preference.

js/practice-menu.js owns only the compact tolerance summary. Bootstrap refreshes it from AppState during renderTrainerUi; it counts available optional filters (Hex extra-string/spike choices only with Hex, brief errors only with a selected input) and reports held-note allowance separately. It never writes application state, storage, MIDI or session results and never calls alphaTab. Existing owners retain preference persistence, eligibility, pause/reset and grading behavior. Automated and pending physical acceptance evidence is in DEV-NOTES.md.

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

## Disconnected MIDI cleanup policy — 2026-10-20

This supersedes October 16 close-on-disconnect wording below. midi-router invalidates its listener epoch before detachment, clears held notes and drops its binding on physical removal without calling close on the disconnected port. Browser/driver removal owns native teardown; JavaScript promise catches cannot contain native deadlocks. Connected selection changes/None still close the former owned input once without await/retry. Initialization uses the same state gate and retains protection against closing a rebound port. Saved profiles and automatic reconnect remain unchanged. Tests cover application lifecycle only; see MIDI-DISCONNECT.md for context and physical acceptance.

## Native voice colors and paired-score grading

Native alphaTab defaults to black first-voice and translucent gray secondary-voice glyphs. Owner decision 2026-10-20 overrides both mainGlyphColor and secondaryGlyphColor to opaque black in alphatab-host.js initialization for all scores/tracks, including paired imports. Native voice structure is preserved; custom green/red correctness overlays keep their independent colors. score-playback.js includes attacks from every voice of the selected track and groups simultaneous onsets into one practice target. Staff notation and tab render the same retained note identities, rather than forming independent grading streams. practice-visuals.js projects their session results back to source-note IDs. Voice color has no role in MIDI matching, target eligibility or correctness. The paired-import two-voice regression checks this interaction through native MIDI lookup, Wait/Realtime evaluation and source-note feedback publication.

## Optional paired MusicXML import — 2026-10-20

alphatab-host.js owns format gating, browser DOM inspection of explicit MusicXML part groups and native model parsing. Only opening uncompressed .xml/.musicxml invokes detection, including library reopen; bulk library imports do not. Non-MusicXML, compressed .mxl and files without qualifying groups retain native loading. Every qualifying open asks explicitly; legacy gts.musicxmlPair.v1 localStorage keys are ignored, with no new decision storage. The host preserves original pendingScoreFile bytes. Score-load generation guards and cancellation of a pending pairing dialog prevent stale asynchronous choices from loading an older score. app-bootstrap.js clears the file-picker value after capturing its File so selecting identical bytes again triggers a fresh open.

musicxml-pairing.js is a pure native-model adapter with no alphaTab API/DOM/storage access. findNotationTabPairs validates a narrow two-part pairing, compares written notation pitches against tab sounding pitches and returns initial-import discrepancies without mutation. It is a candidate screen, not proof of musical fidelity. After XML reconciliation and native reimport, combineNotationTabPair enables both views, removes the redundant notation track and reindexes tracks. Its chord-transfer support is retained for model-level callers; the application XML path already includes source chord symbols. It never combines grading targets from two parts.

musicxml-repair.js owns DOM-only original-source reconciliation, with no alphaTab API/MIDI/grading access. describeMusicXmlPart tracks divisions, transposition, backup/forward, chord onsets and voice-specific raw tie starts/stops. rebuildPairedMusicXml clones the document, matches notation notes to tab fingering by measure/onset/sounding pitch, and rebuilds selected tab parts from notation structure with tab tuning/clef. It retains source visibility, rhythms, voices, ties and symbols. Tied notes inherit their chain's original fingering; explicit tied-number IDs bypass native transposed-origin lookup errors. Pitched-note instrument references are omitted in rebuilt parts to avoid native percussion-articulation classification; part headers still define instrument playback. Missing fingering, orphan ties, unsupported grace notes or unmatched pitches fail closed to original separate parts. The host reparses through native ScoreLoader before its ordinary load path. This extra parse happens only after Combine is chosen. No vendor patch or grading-rule change is introduced.

musicxml-pairing-controls.js owns the modal and explicit choice/cancellation only. No arbitrary manual merge or multi-part grading is implemented. tests/musicxml-repair-browser.html checks original raw source notes/ties independently of imported expectations, native SVG/MIDI, GPX attack parity and six session configurations. tests/run-musicxml-repair-browser.cjs runs it with external source paths and tests actual app Combine/Keep separate/Combine reopening, including an old saved decision. It requires Live Server and an available Playwright/browser runtime; neither is an app runtime dependency.

## Per-device brief-error duration tolerance — 2026-10-20

brief-error-filter.js owns duration validation/defaults; brief-error-controls.js owns the visible checkbox and conditional number/arrow UI. midi-device-preferences validates ignoreBriefErrors (false initially) and minErrorMs (30 initially; integer 5–100), midi-router saves/restores them with each active input profile, and bootstrap passes them only to WaitController/WaitSession. Global practice preferences and Realtime behavior are independent.

WaitSession stores pending wrong entries in their original record with pending=true, tracked separately from counted wrongs. pendingErrors drives threshold maturation; activeBriefErrors retains onset/release identity for timestamp-based release reconciliation. Correct grading/progression remains immediate. Pending entries are excluded from public wrong histories and note-state projections. Raw-channel/raw-pitch releases below threshold remove a pending/counted duration-managed entry without credit; flushPendingErrors counts it once at threshold. Existing Hex corrections share removeWrong, preventing negative/double penalties. briefErrorDecisions records both counted and forgiven outcomes; capture rows retain raw data and selected duration settings.

WaitController services pending errors through its existing clock even after target advancement. Pause/release uses active time. When a final correct target has outstanding pending errors, phase=settling holds pass finalization until durations resolve; native seek acknowledgements preserve that phase, and loop history is archived only afterward. Stop/new attempt/configure/seek lifecycle still replaces sessions. Browser control tests use a clearly marked synthetic-input fixture with no persisted device changes. No extra native alphaTab integration or background scheduling service is introduced.


## Accepted-single precursor tracking — 2026-10-19

WaitSession.singlePrecursors is a bounded per-channel map of soft correctly completed single-note attacks, separate from wrong-onset spike candidates. Matching raw releases update anchors. Pure helpers in hex-tracking-spikes.js validate one same-identity stronger retrigger across one target boundary (velocity ≤20 then ≥2×, release ≤70 ms, onset gap ≤60 ms, release gap ≤20 ms). Required pitches on the new target bypass this tolerance. Same-channel attacks consume anchors; noncentral bends and Wait pause/inactive reset clear them. Recreated sessions clear state for loops/seeks/new attempts. An ignored-previous-onset earns no credit/penalty and adds an explicit trackingSpikes record with previousEventId; it does not create held support. Enabled only by the existing Wait Hex filterHexSpikes preference. Normal held-note releases, MIDI routing, native transport and Poly/Realtime are unchanged.


## Practice filter UI synchronization — 2026-10-19

bootstrap filter change handlers capture checked before invoking stop/pause, because WaitController.publish synchronously calls renderTrainerUi and restores form values from AppState. State is then updated, saved, configured and rendered. tests/practice-filter-controls.test.js exercises the real handlers against this reentrant repaint. Menu grouping belongs to index.html/menu-controls.css; each tolerance setting keeps its label and description together in a full-width parent group with expandable detailed policy text. Filtering semantics and availability rules are unchanged.


## Optional score range and released-onset tolerance — 2026-10-19

score-range-filter.js is pure score-geometry policy, called by WaitSession after Hex onset interpretation and before grading. It validates native tuning/capo/transposition against target notes; current nonzero written frets define the shape, expanded by ±5 with open strings separately allowed. Written target pitches always pass. Hex uses the reported string; Poly tests every possible string without attaching inferred physical identity. Missing/inconsistent geometry fails open. The optional filterScoreRange preference defaults false, is restored independently, and travels through bootstrap → WaitController → WaitSession with the selected track's staves. An ignored event earns no credit/penalty and cannot become held evidence; its raw event and explicit written-score range stay in midi-capture. This is Wait-only score-based tolerance, not a physical hand-position limit or strict fingering grading.

hex-tracking-spikes.js also confirms a second pattern besides the original soft/distant rule: wrong onset released ≤5 ms and replaced ≤20 ms after onset by the unique written same-string pitch at equal/greater velocity. Candidates remain channel-, target- and retry-bound and are removed on intervening same-channel attacks/pause/session replacement. Corrections retain a reason in trackingSpikes. The original correct-onset path stays immediate. UI help describes both policies; diagnostics include filterHexSpikes/filterScoreRange so future reports identify the policy actually selected. See MIDI-ARTIFACT-AUDIT-2026-10-19.md for captured evidence and limitations.


## Native tab rendering compatibility — 2026-10-19

Bundled assets/vendor/alphatab/alphaTab.js has a narrow TabBarRenderer.collectSpaces guard: emit a fret-number staff-line gap only when the indexed string line exists. GPX can contain pitched notes without string/fret assignments; indexing an absent line previously aborted the system paint. This patch covers both main-thread and worker rendering without score mutation or inferred fingering. All native layout, lazy loading, repeat transport and app grading remain unchanged. tests/native-tab-render.test.js exercises later/final systems through the actual renderer. Retain or reassess the guard on vendor updates.


## Confirmed tracking-spike reconciliation — 2026-10-16

hex-tracking-spikes.js is a pure candidate/confirmation policy (velocity ≤20, release ≤70 ms, distance ≥9 semitones, correct follow-up ≤200 ms and ≥2× velocity). WaitSession owns a bounded per-channel candidate map with references to original wrong entries and original target/retry. It always grades first and can remove exactly one penalty only after a captured raw release and the next correct same-channel attack on that same target/retry. Mapped written-string pitch establishes distance/confirmation, without making general grading position-based. Intervening attacks consume candidates; optional filterHexSpikes gates use in Hex only. Bend updates can edit the same entry, but removal requires it still exist. Pause clears candidates; session lifecycle resets them. Releases share the controller's pause-adjusted attack clock.

practice-preferences owns the independent validated filterHexSpikes boolean (first-use on), bootstrap wires its Wait-Hex-only toggle and existing stop/reconfigure path, and app-state carries the choice. Realtime, Poly, MIDI routing and native alphaTab do not filter input. feedbackHistory.trackingSpikes, confirming outcome.trackingSpike and capture snapshots expose reconciliation while original raw onset/wrong evidence stays intact. This supersedes historical statements that no spike filter exists. A brief provisional wrong mark is possible; no buffering or synthetic attack is used.


## MIDI device preferences — 2026-10-16

midi-device-preferences.js owns versioned, validated browser storage under gts.midiDevices: up to 64 profiles keyed by WebMIDI input ID and a last-selected identity (null means None). Profiles contain inputMode, singleChannel, hexChannelBase, hexChannelReverse, pitchBendRange and latencyMs. Exact ID wins; only the last-selected device can migrate automatically through a unique name/manufacturer match. This is browser/origin-local persistence, with safe in-memory operation when storage is unavailable.

midi-router saves the outgoing profile, restores the incoming profile before attaching its listener, and publishes the completed transition so bootstrap resets/configures existing sessions with restored settings. Controls save edits immediately through saveActiveMidiSettings; latency display reflects restored values. Inventory refresh waits for the persisted selection, including startup before USB insertion, with no first-device/loopback fallback. None clears automatic selection without deleting profiles. waitingInputName exposes a pending return to the device selector; its disabled placeholder allows choosing None even while no inputs are connected. Existing listener/access epochs, stale message guards and bounded detach/close behavior remain intact. No grading or native alphaTab behavior changes. This supersedes the older ID-only/manual-reselect guidance below.

## MIDI lifecycle and UI scheduling — 2026-10-16

midi-router owns connected input inventory, selected/preferred input identity and listener/access epochs. It ignores output-only or structurally unchanged connection notifications, filters disconnected ports, detaches/closes its former owned port once and rejects stale queued callbacks. Preferred input IDs survive unplugging; another device is not silently substituted. Reinitialization detaches prior handlers and late permission completions are ignored. If the same physical port is rebound during initialization, deferred old-port cleanup does not close the new binding. close failures are contained without retry loops. Availability/selection notifications publish after the transition completes, not from clearActiveMidiNotes mid-switch.

Router onStateChange supplies message/device/inventory/settings reasons. Bootstrap schedules only device/debug DOM work through frame-task.js and skips the redundant pre-grading full trainer refresh on ordinary messages. MIDI callbacks and capture remain synchronous. WaitController publishes the next gate once on completion; bootstrap tracks publication revisions to avoid drawing the same result again. Device resets suppress intermediate Wait DOM paints while preserving state updates. Cached dropdown options are rebuilt only when inventory/channel choices change. Native alphaTab timing, rendering ownership and grading decisions are unchanged.

midi-capture revision-caches formatted report text, invalidating on mutations to serialized evidence. Its internal reportData tree can be stringified synchronously without a full clone; the exported object API still clones to protect evidence. Capture-limit UI waits for the final grading outcome before generating text. These reduce repeated DOM/allocation work, but do not prove the cause of a reported full-browser USB-disconnect hang. Physical Chrome/Fishman acceptance remains pending.

## Onset-bound bend applicability and lifecycle — 2026-10-16

This supersedes the broad bend-state interpretation/persistence in the preceding implementation below. MidiPitchState keeps raw channel bends for diagnostics separately from active raw onsets and applicable correction anchors. noteOn binds channel/rawMidi/time; bend can anchor an applied value only within 60 ms of that active onset. interpret uses the anchor only for its own rawMidi. An exact raw-base repeat can reuse it; a changed base or late/unassociated bend removes it. Raw Note-Off ends active eligibility but preserves an already observed repeat anchor. Raw bend values alone cannot transpose a new base note. This is bounded attack correction, not a full MIDI expression model.

WaitSession construction resets its shared interpreter, so starts/new attempts/loops/configuration begin without inherited offsets; pause/paused attacks reset it as well. The chosen range remains unchanged. Session-local correction history, raw message preservation and original-target reconciliation remain intact. Applied bendValue and diagnostic channelBendValue are reported separately. The renderer uses the same anchored interpretation and has no grading authority. No alphaTab/native transport, Poly or Realtime changes.

## Wait Hex sounding-pitch interpretation — 2026-10-16

midi-pitch.js is the pure per-channel bend interpreter and saved range validator. WaitSession calls it for Hex Note-Ons; existing raw routing/channel acceptance/duplicate suppression remains in midi-router. Interpreted MIDI is round(rawMidi + bendValue * range / 8192). MIDI settings expose independently saved ±2/±12/±24 or Ignore, with owner-confirmed ±12 on first use. This affects Wait Hex only; playback pitch, score targets, Poly and Realtime are unchanged.

WaitController shares a MidiPitchState with session instances across start/loop/new-attempt actions and Pause/Resume; configure recreates it for changed score/input/settings. WaitSession retains channel-local attack identity/index/time and initial feedback. A bend within 60 ms can reconcile only an initially wrong still-held onset, on that onset's original record. If the resulting pitch is required, its old wrong count/history/live marker is removed before normal slot matching; otherwise the same single error's pitch is updated. Correction bypasses previous-target tail suppression and avoids adding another burst attack. It restores the current tail if editing history and cannot advance a different current gate. Raw releases clear corrected keys, old overlapping releases do not cancel newer attack identities, pause clears eligibility, and late bends invalidate held support without producing attacks. Already accepted onsets are not regraded for later expressive movement; full articulation grading remains deferred.

Capture rows retain raw input and initial decisions, with per-onset pitch interpretation, correction payloads and snapshot pitchCorrections. A false initial red mark may appear briefly until the follow-up correction arrives. History retains rawMidi/fromMidi/toMidi/range/bend/time and whether the interpreted note matches a requirement. Wait Hex fretboard held projections use the same interpreter; score overlays consume corrected session history. These display projections do not grade input. No extreme-fret, low-velocity or short-duration rejection is part of this change.

## Repeated Hex chord evidence — 2026-10-16

wait-chord-gesture.js owns pure eligibility for one supported held tone in a consecutive identical pitched chord. WaitSession owns held channel/pitch onset evidence, per-slot attack/held provenance and settlement; WaitController.advance invokes settlement using its existing pause-adjusted 50 ms clock and the same gate-completion path as received attacks. Routing remains raw normalization/filtering/held-duplicate suppression: it never manufactures a Note-On. Realtime is unchanged.

Scope is Collect/One at a time, six-string Hex, at least three slots, exactly one pending tone and all other tones freshly hit on distinct channels within min(200 ms, configured window). Matching prior/current MIDI+written-string signatures constrain repeated-chord recognition; fresh attack grading remains pitch-based. The prior tone must have actual-attack provenance, its original channel/pitch onset must remain held, and its channel must differ from the fresh ones. An inferred tone cannot support another occurrence. Releases, replacement pitches and noncentral bend invalidate evidence. Pause, session replacement, seeks, loops and new attempts clear it. Together, Poly, new chord shapes, muted targets and ordinary singles retain their attack rules.

Settlement waits the full bounded gesture window and at least chordGroupingMs quiet. The existing clock must service the decision within another chordGroupingMs; delayed/stale callbacks cannot create credit. Wrong pitches in a gesture prevent support. Fully attacked chords keep immediate progression. Supported slots count toward recognized chord correctness, with evidence='held'; feedbackHistory.supportedHeldNotes explicitly records freshAttack:false, stats.supportedHeld counts them and diagnostics disclose the distinction. Capture snapshots preserve the support list separately from raw events. This is conservative chord recognition, not independent detection of each string's reattack.

midi-router records listener-entry performance time before normalization; midi-capture stores receivedTimeMs, dispatchDelayMs and handlerDurationMs for an opt-in capture. These are browser/app timing diagnostics, not pickup or end-to-end latency. Existing capture remains before channel/held-duplicate filtering. Replay can verify every delivered byte and decision through this boundary but cannot establish whether a live physical strike generated or delivered a message upstream.

## Wait collected tones and percussive gesture boundary — 2026-10-16

WaitSession returns ignored-collected-tone for already-collected required pitches without adding credit, penalties or wrong-pitch history. Hex channel identity still prevents one channel from filling multiple same-pitch slots. Together expiry precedes duplicate handling and preserves its existing full-chord retry behavior. Real wrong pitches, stored feedback and Realtime grading are unchanged. This supersedes older statements that Wait duplicate required tones retain penalties.

Percussive tail state additionally retains lastAt and firstIdentity. Within the existing min(200 ms, configured chord window) bound, all X-tail messages remain ignored, including changing pitches on repeated channels. A quiet gap of TimingDefaults.chordGroupingMs (60 ms), or a repeated starting identity at least that long after the start, ends the guard. Hex identity is channel; Poly identity is pitch. Pitched tails retain the previous seen-identity/pitch rules. Sessions/seeks/loops reset the guard as before; the controller's pause-adjusted clock remains authoritative. This bounded heuristic can still merge exceptionally rapid gestures; hardware acceptance is pending. Rendering, alphaTab transport and MIDI normalization do not participate in this decision.

## Muted attack semantics and scoped tolerance — 2026-10-16

score-playback preserves isDead/stringCount, removes optional X notes from mixed practice groups, and flags all-X groups as isPercussive while retaining native source IDs. attack-rules builds shared Wait/Realtime slots: all-X groups have one wildcard slot covering their written notes. Native score/timeline data stays intact. practice-visuals omits dead-note frets from prescribed fretboard targets.

WaitSession owns a bounded previous-strum tail guard based on the final gesture's seen channel/pitch identities; WaitController keeps immediate cursor gating. Guard state resets with sessions/seeks/loops and uses the existing pause-adjusted clock. No generic single-note delay or short-note rejection is applied. Realtime favors an in-progress chord within its existing grouping window when matching overlapping occurrences; wildcard slots belong only to the nearest timed occurrence.

Superseded 2026-10-21: extraStringTolerance is off/internal/all, default off; legacy allowMutedStringNoise true migrates to all. Bootstrap passes scope to both sessions and pauses/clears results on changes. Shared ignoresMutedString always forgives explicit mutedStrings on supported six-string Hex targets, independently of scope and pitched-note count. Required pitched strings take priority. Optional unwritten-string tolerance requires two distinct pitched strings; internal uses their strict interior span, all includes outer strings. Ignored input cannot fill a required slot. Poly and unknown mappings cannot receive string-specific forgiveness. All-X targets still require one fresh arbitrary attack in either MIDI mode. This is not exact-position grading. Diagnostics retain scope/muted metadata and raw messages. Other filters remain independent.

## Independent score and recording selection — 2026-10-15

UI target selection preserves the selected recording-time field and never calls seekRecording. Saved marker click and drag diverge after the movement threshold; only an actual drag edits/seeks. The host reveals a chosen score target using boundsLookup.findMasterBarByIndex and bounded viewport scrolling, without native transport/cursor changes. Native tick/provider time continue to represent playback, while Measure/Beat is the independent edit target. Internal edit/nudge paths still update selected time and audition the saved point.

## Alignment indicator colors — 2026-10-15

CSS pairs the solid red measure target with a dotted red selected-time indicator. The moving playhead remains solid charcoal. This presentation change does not affect marker coordinates, interaction, grading or saved points.

## Absolute seek after point adjustment — 2026-10-14

media-controls.nudge commits the bounded point, then calls seekRecording with its new millisecondOffset and the prior running state. This final absolute seek overrides any relative provider movement caused by native updateSyncPoints, reusing source/seek generation guards and paused/playing preservation. No new host, grading or profile behavior is introduced.

## Fixed selected recording time — 2026-10-14

media-controls uses the Selected time field as the single explicit form-time value; the provider ticker updates only playback/status, never that selection. Seeks, typed input, point selection and point nudges/dragging update a separate noninteractive dashed SVG marker. renderPoints rebuilds it from the selected seconds, preserving selection through zoom/scroll/render. The Add/Update label derives from the target score position via anchorIndex; the one upsert path uses form seconds and pauses. Use playhead time copies provider time only. Profile data, native host boundaries and grading are unchanged; this replaces the prior live-default/typed-time split.

## Drag-release preview — 2026-10-14

media-controls snapshots playback state at anchor pointer-down. Actual movement pauses playback; successful pointer-up commits the bounded point and passes a resume request through seekRecording's existing source/generation guards. It seeks before resuming and resumes only in active sync editing when originally running. Paused/canceled drags do not start playback. syncPointLabel uses actual first score position for Start and final score position for End, independent of saved-list ordering.

## Sync editor preview state — 2026-10-14

media-controls projects editor visibility to ephemeral AppState.media.editing through host.setMediaEditing. Bootstrap pauses Wait before entry, gates practice callbacks/MIDI/clock, displays neutral feedback, and configures a fresh paused practice attempt on exit. practice-engine additionally guards direct entry points and rejects paused completion. Saved mode/preferences and external-source grading when closed are unchanged.

The host alone changes native range/loop/count-in/volume. Editing ignores Wait for audible playback and bypasses loop clamping; closing restores saved loop/mode behavior. Explicit media seeks retain playing state; paused samples never enter the native completion path. Provider notifications report state without initiating transport toggles. Saved-marker click versus drag uses a movement threshold. Anchor nudges use a preservePlayback option; explicit alignment/dragging pause. syncPointLabel distinguishes End, measures, fractional beats and repeats without changing profile points.

For editing beyond a mapped score endpoint, native cursor samples stop four ticks before End to account for alphaTab tick rounding; actual provider/clock time remains unrestricted within the recording. Provider seeking follows native tick seeking so a clamped score position cannot overwrite the requested recording time. Normal graded playback retains native completion behavior.

## Missing waveform presentation — 2026-10-14

media-controls.renderWaveform projects a noninteractive SVG baseline/divider and viewport-centered seeking hint when a recording has no decoded peaks. It refreshes on zoom/scroll and decoder state changes, then is replaced by actual peaks. Markers, playhead, timestamps and seek handlers are unchanged; no remote processing or synthetic waveform is introduced.

## Fixed media alignment target — 2026-10-14

media-controls keeps target Measure/Beat independent of the provider playhead. Timeline number/arrow clicks and measure fields select then seek; waveform seeking never changes target. Target status reads both positions; target lines occupy SVG y16–31 and the dark playhead y33–84. Explicitly typed seconds remain stable through transport; otherwise the field follows provider time, with deliberate seeks refilling it. Only explicit align/typed actions, anchor drags and nudges edit points (guide double-click creation removed). No profile migration or grading changes.

The host's explicit seekMediaTime schedules a one-time cursor reveal after UI positioning/seek acknowledgement. Public native scrollToCursor handles enabled scrolling; the rendered native beat cursor provides a bounded viewport reveal with ScrollMode.Off. Saved Auto-scroll and playback following are unchanged. Reveal/seek generation guards cancel obsolete work on source replacement/restoration.

## Media timeline screen geometry — 2026-10-14

The padded SVG time coordinate remains unchanged. media-controls counter-scales label text along X only, preserving font height as the timeline widens. It suppresses colliding measure text in screen coordinates, prioritizing selected/saved anchors while retaining guide hit targets. Visible waveform columns are reprojected from the detailed envelope on zoom/scroll; CSS non-scaling strokes prevent zoom from thickening the waveform/playhead. Time labels remain inside the SVG bottom edge. These are display projections only; sync points, native seeks and grading are unchanged.

## Shared media practice clock and native seek — 2026-10-14

Latest owner scope includes Realtime grading with external media. AppState.media.preview remains the internal flag for external source selection; it no longer means ungraded listening. media-practice.js projects attack onsets via existing flat sync points and exposes provider-clock interpolation, bounded to 100 ms and stopped during pause/buffering. practice-engine uses these projections only for Realtime timing; original expected events, note IDs/pitches and playback timeline are retained. Bootstrap routes MIDI/position/state callbacks in either source, suppressing them only during asynchronous source restoration. Source/alignment edits reset the Realtime attempt.

alphatab-host.js remains the only runtime native boundary. seekMediaTime explicitly sets media time and native tick position while paused. Shared Tempo updates handler rate/native speed together; rejected provider rates leave AppState unchanged. Source switches retain current Tempo percentage. Wait uses native paused target seeks with the recording muted; a separate click context supports its existing count-in/metronome when external output lacks a synth context. Media clock/sync-point state clears on source restoration or score change. YouTube's adapter applies cued seeks immediately, guarding seek-triggered autoplay until main Play.

The Media Sync button opens the editor from the toolbar or ⋯ More. The optional panel contains video/scrubbing, with no duplicate transport or rate selector. Audio-only playback uses the editor timeline. Add / update point captures the actual playhead; grouped Use typed time is the alternative upsert. Arrowhead-only selection hit regions allow waveform-body seeking. Existing saved profiles and visibility preferences remain compatible. This supersedes earlier listening-only architecture and estimated-time Add behavior below.

## Compact sync editor follow-up — 2026-10-14

The owner superseded the first unified layout. media-controls.js now keeps source/profile fields in media-popup; only mode choices, Save/status, zoom, inline point tools and waveform remain in the main editor. Add point projects the selected measure/beat via mediaTimeAtTick/pointTick and upserts only after explicit activation; an existing position is selected rather than modified by Add. Use playhead time and Apply time share the existing validated upsert path; the separate selected-update action was removed. Inline seconds/nudges and point controls precede the waveform. Popup point chips are a secondary selection aid, not another synchronization mechanism. Native calls, grading, flat point/profile formats and preference ownership are unchanged.

## Unified Media Sync workspace — 2026-10-14

media-controls.js moves existing source/mode/profile controls into the editor while retaining their IDs and storage handlers. Direct toolbar/More actions toggle editor visibility; secondary media-popup retains layout and profile management. Practice/Recording select the existing host modes; selection does not autoplay or alter panel visibility. Main transport retains existing native calls and practice-state restoration. This supersedes the earlier Listen/reveal contract.

media-timeline.js projects repeat-aware beat guides from the existing playback timeline and flat points, maps padded SVG coordinates, bounds anchor moves, preserves zoom focus and reduces detailed waveform envelopes to visible columns. Guides do not change grading or become saved anchors until explicitly activated. media-controls owns capture, selection, pointer preview, keyboard nudges and zoom. SVG preserveAspectRatio=none avoids the old centered-drawing/rect-width mismatch; endpoint padding preserves hit targets. Source changes invalidate waveform work. media-player.js decodes a bounded detailed multi-channel envelope; no raw audio or waveform enters profiles. Existing flat sync point/profile formats and alphatab-host.js runtime boundary remain unchanged.

Known audio/embedded sources use a dedicated HTML audio element outside the optional video panel. HTML media readiness waits for playable data; rapid native seeks coalesce until the current seek finishes, retaining the last requested target. Handler disposal removes seek listeners and pending work. The expanded editor's first-use/reset preferred height is 400 px; existing saved heights and viewport fitting remain intact.

## Workspace panel lifecycle — 2026-10-14

workspace-panels.js owns bounded editor/fretboard size preferences (`gts.workspacePanelSizes`), pointer/keyboard dividers and viewport fitting. workspace-panels.css uses a flexible vertical workspace with scroll fallback below minimum usable sizes; preferred sizes survive fitting to smaller viewports. The fretboard renderer targets a separate content element so its close/resize controls survive rendering. Unsupported tracks show a short explanation. `gts.mediaLayout` remembers video panel visibility. Fretboard visibility uses the existing Display change handler. Toolbar exposes its existing close operation for Listen. No sizing code calls alphaTab or grading.

The host forwards supplied onScoreLoading/onScoreLoadError callbacks during registration, fixing omitted lifecycle notifications that could retain old media on a new score. Browser regression covers ordinary score switching after alignment editing.

## Media listening, alignment and profiles — 2026-10-13

- media-sync.js validates sources, repeat-aware FlatSyncPoints and profile JSON and creates tempo-aware initial alignment. It has no player or grading calls. media-player.js owns HTML/YouTube handlers and optional waveform decoding; third-party scripts load only on explicit source loading.
- media-controls.js owns source/editor/profile UI, generation guards, undo/redo, passive SVG timeline, object-URL lifetimes and injected host intents. `gts.mediaLayout` stores video placement, divider proportion, video visibility and timeline placement. The editor starts closed and ignores a legacy `showEditor` value. Explicit user actions and lesson imports that require timing review can still open it. The skip button follows video-panel visibility independently of the seek bar layout. Recordings are not stored; optional waveform generation is limited to short/small local files.
- library-store.js migrates guitarTrainerLibrary to schema v2 with mediaProfiles keyed by id. Profiles match original score SHA-256 and source metadata. A user-selected local profile can explicitly relink to a recovered file with changed metadata; its points validate against the loaded score timeline and media duration before the profile source is updated. Library backup v2 includes profiles; v1 remains readable. Merge validates before an atomic additive transaction, remapping/deduplicating profiles. Standalone sync backups use their own v1 format. Score/profile deletion is independent.
- alphatab-host.js snapshots practice cursor/speed/source sync/Wait settings, selects EnabledExternalMedia and restores EnabledSynthesizer. AppState.media.preview/returning gate bootstrap grading/clock/Wait notifications; initial recreated-worker zero positions are withheld through the restore seek acknowledgement. The original timeline/formulas are retained. Count-in/Wait click caches are invalidated when native output contexts change. Listening has no synth mix, metronome or count-in; scored stretched-media timing is separately deferred.
- A narrow host guard fixes the 1.8.4 worker's recursive loadedMidiInfo getter using its cached field, leaving correct versions untouched and vendor files immutable. Asset URLs resolve relative to the host module for consistent root-app/browser-harness loading.
- media-sync.css uses separate score/video grid regions, saved responsive placement/divider controls and narrow-screen stacking without modifying native score geometry. HTML-video PiP works where supported; YouTube floating has contextual help. TrueFire/extension/native-app automation remains absent.

## Optional vendor maintenance — 2026-10-13

tools/alphatab is repository maintenance tooling, independent of browser runtime. The updater resolves this checkout from its own path, downloads an explicit stable @coderline/alphatab package (latest suggested when omitted), checks SHA-512 registry integrity and staged asset/version completeness, then replaces assets/vendor/alphatab with rollback on installation-move failure. It installs the UMD library plus complete matching core/worker/worklet modules, Bravura fonts and Sonivox soundfont. vendor-manifest.json records version/source/integrity and per-file SHA-256 hashes. Tool-local .work/.backups are ignored; backups retain the full prior directory until manually removed. The tool never runs Git mutations, changes app version/state or edits application modules. alphatab-host.js remains the sole native runtime boundary and Live Server remains build-free. Tooling verification does not establish acceptance of an installed alphaTab upgrade; this task leaves 1.8.1 installed.

## Fretboard first-use defaults — 2026-10-13

AppState.ui and display-preferences.js both default showFretboard to true and leftHanded to false. Existing gts.displayPreferences booleans override these defaults independently; no migration resets saved false visibility or true orientation. This supersedes older Display defaults without changing persistence, native rendering or grading.

## Compact fretboard/help ownership — 2026-10-13

initFretboard accepts a Display help status element alongside the neck container. renderFretboard projects explanatory/model status there while the neck container contains only its accessible SVG/scroll wrapper. index.html owns static Display help text. fretboard-geometry.js owns compact string spacing and symmetric inlay gap positions; six-string double inlays are between 2–3 and 4–5. Rendering still consumes existing model/session evidence and never changes MIDI, native score geometry, grading or preferences.


## Score-defined fretboard — 2026-10-13

practice-visuals.js projects selected-staff tuning length, capo/transposition, tab targets, accepted note states and live wrong-note evidence into the neck model. Arbitrary usable tuning counts are supported; six-channel hints restrict positions only for six-string tracks. Pitch-only output enumerates possible positions without new inference or grading. fretboard-geometry.js owns equal-temperament wire spacing, distinct note centers, adaptive width and left-handed reflection. fretboard-ui.js consumes this model for SVG neck/inlays/strings/markers and preserves scroll during feedback. Bootstrap passes existing liveWrongNotes so multiple held wrong pitches remain red. No alphaTab integration or MIDI/session rules moved. See FRETBOARD.md for tests and limits; original Stage 6 six-string restrictions are superseded for this visual only.


## Display preferences — 2026-10-13

Scores without any diagram shape data temporarily use Score Default (2026-10-14). alphatab-host.js detects diagram data across the loaded score and publishes transient AppState.scoreHasChordDiagrams; display-preferences.js derives an effective placement for the host and UI without mutating the preferred AppState.ui.chordDiagramPlacement. The storage writer still saves only that preferred value. Mixed scores with at least one shape retain the preference. Bootstrap resynchronizes Display after score load; the fallback selector is disabled with contextual help. This restores source stylesheet settings exactly and does not modify native engraving or vendor assets.

display-preferences.js owns validated gts.displayPreferences localStorage data for zoom, auto-scroll, fullscreen-on-Play, chord-diagram placement, view mode, fretboard visibility and left-handed orientation. bootstrap restores before control/native startup; display-controls.js persists zoom/scroll/fullscreen/chord placement, bootstrap persists view/fretboard intents. Orientation availability follows visibility without clearing orientation. alphatab-host.js's native track initialization keeps AppState.viewMode instead of overwriting it. Native zoom/render/scroll, chord-diagram stylesheet rendering and gesture-based fullscreen remain alphaTab/native behavior; placement can follow each score's saved defaults or globally select in-score, top-of-score or hidden diagrams. Persistence never starts playback or fullscreen. Preferences exclude track identities, audio, scores and results. This supersedes prior session-only Display persistence notes.

## Compact Practice composition — 2026-10-13

chord-controls.js synchronizes visibility of the practice-wait-controls wrapper with AppState.mode, hiding it in Realtime without clearing or rewriting saved settings. Existing chord enablement/commits and native/grade intents remain unchanged. index.html keeps detailed timing guidance in a collapsed disclosure and menu-controls.css reduces Practice-only spacing while preserving touch-target heights and phone stacking.

## Persistent Practice preferences — 2026-10-13

practice-preferences.js owns validated localStorage data under gts.practicePreferences: Practice mode, four independent Visual feedback booleans and Wait chord mode/window. bootstrap restores these before wiring controls and native initialization; existing UI intents save after setting state. Score-load handling keeps them. First-use defaults are Realtime, collect/200 ms and all feedback on, superseding older default-off Poly guidance. Reads tolerate malformed/inaccessible storage and invalid fields; writes tolerate storage failures. Session results, MIDI, track selection, other Display preferences and transport state are excluded. No preference read invokes playback, grading or alphaTab.

## Library and mixer boundaries — 2026-10-13

- library-store.js owns IndexedDB transactions, original-byte fingerprints, versioned backup validation/serialization and atomic additive merge. guitarTrainerLibrary v1 has folders/scores keyed by id; scores carry title/fileName/folderId/hash/original Uint8Array bytes. Imported ids remap and content deduplicates without replacing existing metadata. This is separate from score-playback.js's parsed timeline and Piano storage.
- score-library.js owns the Scores panel: top-level open/save/backup/merge actions, folder navigation, search, multi-file import, per-item action dialogs and the compact loaded-score context. Parsing is an injected loadScoreFile intent. AppState.currentScoreFile is populated only on successful native scoreLoaded from pending original bytes; loading clears it and stale asynchronous reads are guarded. Bulk imports parse only on opening. No alphaTab rendering or trainer logic here.
- audio-controls.js owns saved master-volume preference/form state and connected groups of overlapping native primary/secondary MIDI channels. AppState.audio.tracks holds session percentages/mutes keyed by group indices; scoreLoaded resets the mix. Backups exclude preferences/results.
- alphatab-host.js remains the native boundary for masterVolume/changeTrackVolume/changeTrackMute. Mixer edits apply without rerender/seek/grade reset. Practice/backing gates combine with group Mute; any enabled member permits a shared group. Independent Wait/count-in gain multiplies by master. count-in.js exposes gain-only setVolume on its cancellation function, retaining timing/cancellation behavior.
- Practice/Display changes affect labels/composition/disclosures. chord-controls.js adds Enter/blur commits and ignores unchanged intents; WaitSession matching is unchanged. See SCORE-LIBRARY.md for workflows, browser-origin boundaries and acceptance. No build/vendor/deferred-feature changes.
- Practice composition follow-up puts track selection first and exposes the existing Poly checkbox directly under incorrect fret numbers. Responsive CSS places the chord window beside Wait choices and dims unavailable fields; chord-controls.js retains its existing enablement rules. This is markup/CSS only, with the same IDs and feedback/grading intents.

## MIDI and feedback text recording — 2026-10-12

Added opt-in Start/Stop recording, Mark screenshot, Copy report and Save text report in Settings → Record MIDI & feedback. The readonly text block contains a readable message timeline followed by complete JSON evidence in the same .txt report; no Chrome logs are needed. Capture records normalized raw channel bytes before filtering, pitches/channels/velocities, paired durations, duplicate held attacks, device/configuration, score/tuning context, target before/after and returned grading outcome. It also records relevant feedback projections after messages and up to 100 timestamped screenshot/stop snapshots with current target, visibility, results, live mistakes and overlay marks. Capture stays in page memory, defaults off, replaces the previous run on Start, and caps at 10,000 messages. No uploads, score-file content, saved preferences, filtering or grading changes. The accepted historical-number left nudge and native spacing are preserved.

Validation: 166 tests pass, including routed Hex/Poly Wait evidence, 3ms octave attacks tied to retained fret 25, screenshot snapshots, limits and selectable-text clipboard fallback. Browser Start/Mark/Stop report generation and compact controls checked without physical MIDI. The cause of the owner's unexpected historical errors remains unconfirmed; TriplePlay Realtime has not been tested. Owner should hard-refresh, record a short Wait passage, pause at unexpected feedback, mark/take a screenshot, stop and copy/save the report; use separate Hex/Poly recordings.

## Historical fret-number horizontal nudge — 2026-10-12

Historical wrong fret numbers now sit 2px left of their previous position at 100% zoom (scaled with score zoom), closer to the right edge of the corresponding tab outline. Their vertical alignment, live numbers, Hex/Poly inference, grading and native score spacing are unchanged. This is a small horizontal adjustment, with no collision hiding, stacking or padding.

Validation: 162 automated tests and module syntax/diff checks pass. Owner browser acceptance remains pending: hard-refresh and compare retained numbers with live feedback at normal and enlarged zoom.

## Menu follow-up boundaries — 2026-10-11

Display mode and MIDI input source are native radio groups. Host UI synchronization enables/selects display radios; bootstrap dispatches the same existing display/input intents. Toolbar touch enlargement depends on the primary pointer rather than any available pointer, avoiding oversized buttons on desktop touchscreen systems. Popup touch controls and collapse thresholds remain unchanged.

`display-controls.js` owns zoom/scroll/fullscreen form state. `alphatab-host.js` applies native scale and scroll mode, rerendering only for scale changes. Bootstrap requests fullscreen on a ready player's start/resume gesture, then follows existing transport handling. Preferences stay in AppState for the page session.

Practice and Wait chord modes are named native radio groups; chord-controls.js gates chord inputs while WaitSession owns matching. Reverse Hex (`midi.hexChannelReverse`) is input normalization, independent of mirroring: lowest string uses base and subsequent strings use base−1 through base−5. Valid bases are 6–16 reversed or 1–11 forward. Router filtering and normalized hints share channelToStringHint; pitch grading is unchanged.

## Loop/count-in contract — 2026-10-11

- loop-controls.js owns the persistent enabled highlight on Loop and its More shortcut, plus a More marker when the toolbar collapses. Bootstrap routes native drag selections through transport-controls to selectByDrag. Only an off-to-on drag shows the nonblocking, polite status notice for three seconds; subsequent enabled drags stay silent. Disabling/loading or further range edits clear stale notices. Presentation uses menu-controls.css and does not change native selection, transport or grading.
- transport-controls.js composes loop-controls.js and tempo-controls.js. Loop controls issue validated playback-order range intents; both sliders/number fields are linked, arrows step by one and crossed endpoints push the other endpoint. Bootstrap owns pause/reset/session configuration. Loop CSS composition reuses menu-controls.css; no independent slider/spacing design.
- AppState.practiceLoop contains enabled/countIn/startIndex/endIndex/range. Both switches start off and reset on score load; no localStorage. Full song is the initial range choice. An enabled range constrains seeks; native mouse dragging expands native beat selections to whole playback measures and enables that range. Runtime native calls/events remain in alphatab-host.js.
- Native isLooping/playbackRange handle continuous Realtime repeats. Repeat count-in instead leaves isLooping false and restarts native playback after its finished/rewind sequence plus a pre-roll. Wait loops its existing filtered target list; accompaniment remains paused. No grade-formula change.
- count-in.js computes a one-bar timing plan and schedules the cached native click on the shared Web Audio context. Meter comes from the starting written measure, Realtime BPM from the source tempo map × speed, Wait BPM from its fixed reference. Volume uses the saved metronome percentage independently of the enable switch. Play/Resume and loop pre-roll have independent switches. Synced Realtime also uses the local recording tempo. Host generations cancel stale preparation/completion on pause/reset/mode/range/score changes; AppState.countInActive keeps native cleanup callbacks from starting Realtime grading during pre-roll. Existing manual latency policy is unchanged.
- WaitController accepts an injected countIn operation and a loopCountIn setting. The count-in phase blocks note acceptance and independent metronome activity; completed pre-roll opens the normal gate. Its duration is excluded from Together chord active time. Repeated passes bypass pre-roll when unchecked. No alphaTab or audio dependency in the controller.
- loop-visuals.js projects excluded written measures to native bounds and expands native tick selections to full playback measures. The host draws a passive, pointer-transparent SVG, clears it during rendering and redraws after layout/range changes. Repeated written bars are visible whenever any selected occurrence uses them. Loop off/full selection produces no shading. Visual geometry never changes grading or MIDI interpretation.

## Tempo/metronome contract — 2026-10-11

- `js/tempo-controls.js` owns BPM/speed/volume validation and presentation, five-step buttons, control availability, and the short visual pulse. It reads the normalized tempo map, dispatches injected intents and never calls alphaTab or grades MIDI. Numeric commits keep precise state separate from rounded display values.
- `menu-controls.css`, loaded after style.css, is the shared menu design source: the .toolbar-popup variables define padding, gaps, control dimensions, number/arrow sizes, slider track/thumb sizes and colors. All popup shells and existing card/form groups inherit common spacing and form heights; new/refined menus reuse .menu-content, .menu-row, .menu-number, .menu-steppers and .menu-option. Tempo-specific composition remains at the bottom of this file. Horizontal arrow pairs keep rows 44px tall; range inputs are 44px high with 24px visible thumbs, increasing only to 28px on coarse-pointer devices. Touch arrows are 44 × 44 (fine-pointer arrows 32 × 44); narrow rows wrap. Both WebKit and Firefox retain native input behavior. Previous duplicated Tempo CSS in style.css was removed. Avoid copying these design values per menu; reuse the classes or override a shared variable for a justified layout difference.
- `js/transport-controls.js` composes Tempo and occurrence-aware Loop controls (see current Loop contract above). `AppState.metronome` owns startup defaults (off, volume 75%, visual pulse true); tempo-preferences.js validates/restores/saves volume only in localStorage. Downbeat accent is only an explicitly disabled UI placeholder. MIDI output is absent.
- Realtime BPM is current score tempo × native playback speed; editing BPM derives that same multiplier, preserving the source tempo map. Bootstrap retains the existing Realtime pause/reset path. Wait tempo edits apply the multiplier without resetting/pausing the Wait attempt.
- Wait latches a reference score BPM on mode entry/score readiness. Its effective BPM is reference × speed and does not follow subsequent cursor movement, source tempo changes, note solving or loop rewinds. The click runs only for an active, non-paused Wait session; accompaniment stays paused and no grading event comes from it.
- `js/alphatab-host.js` is the sole alphaTab boundary. Main playback retains native metronome volume/filter/events. Visual callbacks map the native event within its processed audio block to the speaker output timestamp (latency fallback), canceling pending pulses on pause/seek/disable/mode exit. In Wait, `metronome-clock.js` schedules copies of the bundled AlphaSynth/Sonivox click on the active audio context with matching visual callbacks. It cancels sources/timers on stop, skips stale beats after stalls, and never seeks or grades the score. Repeated UI sync/volume updates leave beat phase intact. BPM changes restart the independent clock. Async preparation consults the latest state. Errors disable the metronome and surface player status.
- Rendering, MIDI normalization, grade formulas, and deferred features are unchanged. Browser smoke checks cover desktop/narrow layout and actual Wait pulse; automated coverage includes the native output buffer and click samples. Physical Fishman and audible acceptance remain pending.

## Current maintenance contract — 2026-10-11

Root README.md describes running and checking the app; AGENTS.md records standing agent instructions. This remains a static browser app using bundled alphaTab and WebMIDI, edited directly in the local project folder and served through VS Code Live Server in the owner's normal browser with a Fishman Connect. This documentation/version cleanup introduces no runtime or build-system changes.

Current baseline: **Beta v0.0.3**, with `version.json` value `0.0.3`; owner creation of the `v0.0.3` tag follows the version-update commit. The previous `v0.0.2` tag remains a historical checkpoint. This metadata update introduces no runtime or architectural changes. Git publishing and deployment remain owner actions unless requested. Project documentation is the durable handoff between chats; earlier ChatGPT **Guitar Trainer** history is optional context if accessible.

Current feedback contract: one Staff visibility control; independent tab feedback highlights and incorrect fret numbers; saved conservative Poly inference enabled on first use; no mandatory Hex string-check gate. Staff feedback draws green correct history and red mistakes; thin blue expected-note outlines are omitted. The narrower, faded light-blue cursor marks the active beat. Tab draws compact translucent red error marks and darker green correct marks for the active target only, above the cursor; historical correct tab frets remain unmarked. Numeric Hex/Poly feedback is plain red at the native tab font size beside the score string, with translucent backing and no prefix/border/pointer or custom spacing. Both input modes grade pitch; strict-position grading remains deferred. Historical entries below preserve earlier designs and validation results, not current instructions where superseded.

## Dated implementation history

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

## Active Hex tab outlines and notation control scope — 2026-10-10

`tab-feedback.js` now prepares live `tab-error` marks with state `wrong` for pending expected frets on strings identified by active received-wrong Hex events. It consumes published live errors, note states and occurrence history; it does not grade, alter MIDI, or infer Poly positions. Accepted chord tones retain green. Completed error summaries take precedence, independent note releases remove only the live marks, and current repeat occurrences override older feedback. Realtime can retain attribution to an earlier event until finalization, using session event IDs.

Bootstrap calls this projection in both modes independently of the wrong-fret-number switch. Existing `notation-feedback.js` geometry limits `tab-error` to native tab bounds and suppresses the corresponding normal outline, so there is one red outline without recoloring standard notation. CSS adds solid red for live `wrong`; missed/done states retain their prior styles. alphaTab owns all layout and transport; scoring and native spacing remain unchanged.

Notation visibility remains a master plus two detail filters: **Show all notation feedback** hides expected note colors and actual played-pitch overlays; held/history toggles select only those mistake noteheads under the master. Tab circles/frets are separate categories, and full internal history survives every visibility change. UI labels/help clarify this existing contract. 127 automated tests pass; native geometry is covered across four tab profiles and three scales. Browser/physical MIDI acceptance remains pending.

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


## Overview

The original v1 design goals are retained below. See [Current status and to-do](TODO.md) for shipped features and [Development notes](DEV-NOTES.md) for verification history.

Guitar Trainer Studio should be a sibling app to Piano Trainer Studio, not an instrument mode inside it.
The app should preserve native alphaTab features wherever possible and layer custom trainer logic on top.

### Core split

**alphaTab owns**
- score loading
- notation/tab rendering
- zoom and layout
- track rendering and track visibility
- playback transport and playback timing
- per-track mute / solo / volume behavior
- repeat and ending playback behavior

**Custom app code owns**
- MIDI input normalization
- single-channel vs hex MIDI interpretation
- practice track selection
- correctness and scoring
- realtime / wait-for-me mode behavior
- fretboard rendering and overlays
- saved preferences and app-specific UI

## Cleaner tablature feedback — 2026-10-13

The alphaTab host still uses native bounds for custom feedback but filters expected/correct tab outlines; staff notehead feedback remains intact. The independent tab highlight preference now gates red error-state targets only. Those marks use compact, upward-shifted translucent rounded fills without a border, snug to native fret bounds. A CSS pseudo-element widens the visible green beat band with a horizontal fade on both sides and replaces the narrow center fill, compensating alphaTab's cursor scaling without changing its native bounds, timing or positioning. Fret-number overlays remain independently controlled. The in-app legend distinguishes staff, tab, cursor and fretboard colors. No grading, MIDI/history, Poly inference, native score rendering or transport behavior changes. 201 Node tests and changed-module syntax checks pass; visual/browser/Fishman acceptance remains pending.

## Menu organization — 2026-10-11

index.html composes existing controls without changing their IDs or business logic. Practice contains mode/track/timing and visual-feedback switches; Display contains visible-track scope and existing custom six-string fretboard controls; Audio contains selected/backing playback switches. Settings hosts a closed native details disclosure for MIDI/practice diagnostics and full retained history. Clear practice results is the renamed existing attempt action, preserving position and playing/paused state. Help supplies basic setup guidance.

menu-controls.css owns the popup layouts. toolbar-ui.js publishes measured toolbar height for popup positioning. See [Practice toolbar and overflow](#practice-toolbar-and-overflow) for the current toolbar rules. All alphaTab integration remains in alphatab-host.js.

Library, mixer/output and Media & Sync were future destinations and are now implemented. The Audio menu supports a synthesized-score playback offset from -12 to +12 semitones through alphaTab's native per-track channel transposition; `pitch-controls.js` owns the form and `alphatab-host.js` owns the native call. It resets for each newly loaded score and does not change written score/tab or practice expectations/results. Separate saved Synth master and Synced media volumes are owned by `audio-controls.js`; `media-controls.js` applies the media value to loaded local/direct/embedded HTML media and YouTube playback. Full score transposition by semitones or key remains deferred: alphaTab's staff transposition offset changes pitch for notation/playback but does not rewrite guitar string/fret fingering, and practice targets must remain aligned with the chosen transposed notes. A playback-only offset never updates trainer expectations. Generalizing the custom fretboard to score-defined string counts is separate from extending six-channel positional input mapping. No Follow/virtual piano implementation is planned in this menu pass.

## Module responsibilities

### `js/app-state.js`
- Source of truth for app session state, user preferences, selected tracks, and trainer mode.
- Holds normalized data shared across modules.
- Must not contain renderer logic or correctness rules.

### `js/alphatab-host.js`
- Owns all alphaTab integration.
- Initializes alphaTab, loads files, reads track data, updates rendering settings, and forwards playback events.
- Must be the only module that talks directly to alphaTab APIs.

### `js/midi-router.js`
- Owns MIDI device setup and note event normalization.
- Tracks held channel/pitch pairs and suppresses duplicate Note-On messages until the matching Note-Off; it records no grading decision, and forwards the release and next fresh attack normally.
- Emits normalized note-on/note-off events for the practice engine.
- Must not decide whether an event is correct.

### `js/practice-engine.js`
- Owns trainer correctness logic, scoring, and active-target management.
- Reads expected note events from the selected practice tracks.
- Consumes normalized MIDI input and playback position updates.

### `js/score-playback.js`
- Normalizes alphaTab's generated playback occurrences, including repeats and endings.
- Exposes required attack groups and tempo conversion helpers; tied continuations do not become new attacks.

### `js/practice-range.js` and `js/transport-controls.js`
- Practice-range validates measure occurrence selections and filters attacks by onset within the selected tick range.
- Transport-controls owns Tempo/Loop form wiring and invokes bootstrap actions. All alphaTab speed/range operations remain in alphatab-host.
- AppState.practiceLoop records the applied range. Realtime uses native looping; Wait loops its filtered target list without starting score playback.

### Realtime transport retention
- alphatab-host freezes app-side playing state on manual Pause and forwards one-shot `isPauseSnap` metadata for the native Pause seek; it does not predict the cursor beat from delayed playback ticks. Play, stopped events and score mouse-down clear unused protection. practice-engine reanchors the Pause position without resetting grades and retains results through non-seek position rollback while paused.
- practice-engine preserves grades on unchanged-position native seek acknowledgements and the non-loop Finished → rewind → Paused sequence; actual seeks, loop passes, explicit resets and completed replay start fresh grading.

### `js/attempt-controls.js`
- Owns Practice → New attempt here button wiring/readiness only. Bootstrap routes the intent to `newRealtimeAttemptHere` or `WaitController.newAttemptHere` and clears held MIDI display.
- Session modules clear results/feedback at the current position without issuing transport calls; preserve running/paused state and exclude earlier targets. Wait clears partial chord/retry/live/history/pass data while retaining the gate and any outstanding cursor acknowledgement.

### `js/realtime-session.js`
- Owns attack matching, chord timing, misses, and scoring for Realtime.
- Receives normalized events and clock values without directly calling alphaTab.

### `js/wait-session.js` and `js/wait-controller.js`
- WaitSession collects required attacks and computes untimed results. It stores occurrence-specific wrong-pitch attack history and live channel/pitch errors separately from retry/duplicate-required penalties; note-off removes only the corresponding live error.
- WaitController owns target progression and manual pause state through injected transport operations.
- A completed target immediately seeks to the next target while native playback remains paused. No duration requirement or backing playback is used.
- Collect notes accumulates pitches without a time limit. Together uses a configurable active-time attack window, expires incomplete attempts, and keeps retries separate from wrong-note scoring. WaitController subtracts paused time from the MIDI/controller clock.
- WaitController publishes history/live feedback and archives completed pass records for review, preserving grading/history through Pause/Resume and clearing live markers at target completion.
- Loop completion starts a fresh Wait pass; Realtime native loop seeks reset grading for the next pass. Score loading clears section selection, while playback speed is retained for the session.

### `js/practice-timing.js`
- Owns timing thresholds and helper rules such as early/late windows and chord grouping tolerance.
- Keeps timing math out of rendering and UI files.
- Validates Wait chord setting limits; Realtime retains its separate existing chord tolerance.

### `js/chord-controls.js`
- Owns Wait chord-setting form wiring and validation feedback. Bootstrap pauses/resets the Wait session when settings change.

### `js/fretboard-ui.js`
- Owns visual neck rendering and display overlays.
- Renders expected notes, played notes, and correctness feedback.
- Must not contain correctness rules.

### `js/practice-visuals.js`
- Converts published grading records into per-note display states and resolves repeat occurrences onto written source-note IDs.
- Prepares six-string target and possible played positions using score tuning/capo, without enforcing string correctness.
- Prepares occurrence-aware live/retained wrong-pitch records separately from target red/green summaries and identifies supported standard-notation bounds; it never guesses Poly frets.
- Maps prepared marks to native note bounds supplied by the host. Current occurrence feedback takes priority over earlier results for the same written note.

### `js/notation-feedback.js`
- Owns pure wrong-pitch spelling and notation-overlay geometry. Host supplies native note bounds, stave profile, zoom and engraving metrics; this module never calls alphaTab.
- Chooses spelling using the local bar key signature. Explicit vector accidentals (including naturals), notehead-sized red dots and ledger lines show wrong pitches without long score text. All wrong pitches use the target anchor’s single horizontal cursor column, with a fixed adjacent accidental position. Same-line/neighboring pitches may overlap; never spread them horizontally into other targets. Repeated identical pitches share a dot, while Practice retains the complete attack history.
- Projects sounding MIDI to displayed pitch with beat/clef ottava and staff display transposition, using native five-line treble/bass/alto/tenor staff coordinates. Checks the projection against actual rendered original notehead bounds and omits unsupported/inconsistent wrong-note geometry. Never uses the native accidental helper's unregistered-pitch fallback or mutates renderer/model accidental state.
- Returns native staff notehead and tab target bounds; the host filters historical clean targets, draws compact active-correct green and error-red tab marks, then renders SVG after native post-render completion. Grading/lifecycle stay in Wait/Realtime modules.

### `js/tab-feedback.js` and `js/poly-feedback.js`
- Tab-feedback projects live/completed Hex errors to expected strings and validates sounding pitch, tuning/capo/transposition, and native tab bounds before deriving wrong-fret display geometry. Accepted clean tones retain their mode-specific green feedback; unknown Hex string metadata uses conservative target summaries.
- Poly-feedback captures an association only when one pending slot with one written note remains at the wrong attack. It prepares optional inferred target/fret overlays from genuine wrong-pitch records, without changing grading or attaching an invented detected string to stored MIDI/history. Ambiguous attacks remain unassigned.
- The host renders these pure projections through independent Staff, tab highlight, and fret-number visibility settings. Numeric estimates use the same native font-size/side geometry as Hex numbers; SVG titles and the inference control explain their estimated status. `js/string-setup.js` is inactive historical code, not a runtime prerequisite.

### `js/toolbar-ui.js`
- Owns menu wiring and user controls.
- Updates state and dispatches intents to other modules.
- Must not contain trainer or alphaTab business logic.

### `js/score-library.js`
- Owns file-browser and score-library behavior.
- Folder UI deletion now matches Piano Trainer (2026-10-14): a Cancel-first warning precedes deleting selected folders and their contained saved scores through library-store.js's atomic `deleteFoldersAndScores` transaction. The loaded score and sync profiles are independent. This supersedes UI removal-to-Unfiled behavior below; legacy storage retention methods remain available.
- Scores-pane header composition groups folder title/count separately from Add File(s)/Manage actions; existing IDs retain their handlers. Search spans its own full row, and CSS wraps header groups at narrow widths.
- Owns transient independent folder/score Manage modes and selection sets. Search/folder changes clear score selection; bulk controls appear only while managing. `library-store.js` owns atomic bulk moves/deletes and folder removal that retains scores in Unfiled. These operations do not change loaded score state, sync profiles or display preferences.
- Can later mirror the Piano Trainer Studio library model.

### `js/app-bootstrap.js`
- Owns startup wiring.
- Initializes modules in the correct order and attaches cross-module events.

## Data flow

1. User loads a score.
2. `alphatab-host.js` loads the file and exposes track data.
3. `app-state.js` stores available tracks and the current practice/playback selections.
4. Practice selects a main track and optional additional pitched tracks. Audio selects playback independently.
5. `alphatab-host.js` mutes/unmutes tracks and forwards playback position updates.
6. `score-playback.js` normalizes the generated timeline; `practice-engine.js` selects expected events for the configured practice scope.
7. `midi-router.js` emits normalized user input events.
8. Bootstrap routes input to the Realtime engine or Wait controller/session. Those modules evaluate correctness.
9. Bootstrap prepares visual data through practice-visuals.js. Fretboard-ui renders the neck, while alphatab-host places non-interactive staff feedback and compact tab error marks at native note bounds. These displays do not grade input.

## Key rules

- Only `alphatab-host.js` may talk directly to alphaTab.
- Never mix MIDI parsing with correctness logic.
- Never let UI files decide whether a note is correct.
- Never let fretboard rendering own trainer rules.
- Practice logic should operate on normalized score data and normalized MIDI data.
- V1 should allow exactly one practice track.
- V1 should support zero or more playback tracks.
- Drum tracks may be playable as backing tracks later, but should not be valid practice tracks in v1.

## MIDI modes

### Single-channel MIDI
- Typically provides pitch and timing only.
- Does not reliably identify string or fret.
- Best paired with `Pitch Only` correctness.

### Hex 6-channel MIDI
- Maps one channel per string.
- Can provide string identity when configured correctly.
- Enables `Exact Position` correctness.

## Correctness modes

### Pitch Only
- Accept if pitch and timing match.
- Best for single-channel input or looser practice.

### Exact Position
- Accept only if pitch, string, and position requirements match.
- Best for hex MIDI and fretboard-specific practice.
- Planned: current hex handling distinguishes same-pitch attacks by channel, but does not yet enforce the required string/fret position.

## Recommended v1 scope

### Keep in v1
- alphaTab rendering
- track selection
- app playback
- realtime mode
- wait-for-me mode
- virtual fretboard
- left-handed display option
- single-channel and hex MIDI input modes
- pitch-only and exact-position correctness modes

### Defer
- follow-me mode
- MIDI import
- LED integration
- live scale recommendation overlays
- chord-tone theory overlays
- advanced articulation grading
- bass / 7-string / alternate tuning depth beyond basic architecture support

## Future extensions

- Alternate tunings and capo-aware fretboard transforms
- Bass mode
- Scale / chord-tone overlays
- LED hardware integration
- Deeper alphaTab preference persistence
- More advanced track practice combinations


## Equivalent timeline rebuilds during import (2026-11-02)

The receiver snapshots alignment semantics with lessonTimelineKey before awaiting recording load. It compares played measure order/occurrences/indices/tick bounds, tick resolution, total ticks and tempo map instead of native timeline object identity. Equal rebuilds retain imported timing; changed semantics reject. Score-file identity, recording-load generation and player availability remain independent cancellation checks. Points are revalidated against the current timeline and recording duration before native application, with another lifecycle/snapshot check after selection. This receiver repair is local and preserves review, no autoplay/save, protocol versions 1/2/3 and source-byte ownership.


## Long-score audio delivery — 2026-11-13

RealtimeSession rebuilds an event-ID record index on reset, so feedback history does not repeatedly search the entire score. Held-note settlement visits only windows that have opened and not expired; future onset windows stop the scan. Bootstrap processes every native playback-position update for grading but combines clock-driven visual projections into one browser-frame paint. MIDI, seeks, Wait and explicit controls retain immediate painting. No vendor or host-adapter changes; native audio/transport and pitch-grading rules remain intact. Run the long-score audio regression when qualifying alphaTab upgrades.
