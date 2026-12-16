# A safe change of score reader

Trainer now uses unmodified alphaTab 1.9.0. The previous customized app also displayed 1.9.0. Close old tabs and reopen the app after an update so the page and workers use the same build. Keep the previous app, a full pre-upgrade backup and the original browser profile available for recovery.

## New scores with a checked metronome

If a newly received score says **Original metronome and count-in included**, no compatibility report is needed for that adjustment. Choose **Save to Library** to keep it. Opening an identical plain file later does not carry over the previous session’s correction. Open the saved row for the checked version. A timing-only update keeps the active score.

A plain duplicate cannot erase a saved correction. Saving a verified correction for an identical plain entry adds it to that entry. A conflicting correction or a different reader requires review before the file can be used with those settings. Keep your original backup and use the previous app and profile for recovery.

Backups containing corrections use portable version 6, including folder backups. Older versions of Trainer may refuse them. Keep a separate pre-migration backup. A standalone GP download carries the written meter only. Earlier saved versions, marked originals and older sends may still need a trusted report or a new checked copy. Removing a report leaves corrections explicitly saved with scores in place. A metronome check alone does not certify that two practice scores are equivalent.

## Before opening old lessons

1. In the original app choose **Scores → Library backup & restore → Backup Library**. A folder export leaves out history. Keep the full backup, original scores, local audio and video files, and existing browser profile. A library backup preserves links and timing data. It does not copy local recording files or browser permissions.
2. Start the stock app in a separate browser profile on a separate local port. Use HTTPS or localhost. Keep the original app and profile closed during the rehearsal.
3. Select **Preview backup or load compatibility report…** in Library backup & restore and select the backup. Preview does not merge files. It checks actual bytes, flags unsupported GP markings and lists files without a comparison. An uncompared file has no verified match. Run the comparison below for old Guitar Pro material before relying on its timing or practice targets.
4. With a trusted comparison report, use the same command to select the report and confirm. Preview the backup again. The personal report stays in that browser. After changing the reader, repeat the comparison. A report is not included in a library backup.
5. Restore a test copy in a separate profile. Import any checked alternative as a separate score. When both files exist, opening the old entry can offer the verified copy. Confirm the choice only after checking the fingering, sound and notation. The old score retains its loops, practice results and media. Use **Download original file** to recover a stored original even when practice is blocked.
6. Reconnect the exact performance. Older timing, a recording mismatch or a possible release across a break can require listening before grading. Review the initial note, repeat order, any mid-measure anchors, breaks, sustains and final releases. Save a new profile only when satisfied. Keep the prior profile. Leave an uncertain passage or tail outside grading.

## Producing a personal comparison

Use Node 22.13 or newer with a trusted, preserved copy of the customized Trainer. The comparison executes the local code of both readers. Only use your own trusted reference folder. Run from the stock Trainer root, with paths replaced by your own local files.

```powershell
node tools/alphatab/review-library.cjs "C:\path\to\preserved-trainer" "C:\private\library.json" "C:\private\review.json"
```

An optional fourth argument is a local JSON object mapping each original SHA-256 to a path to the proposed Guitar Pro copy, relative to that choices file or absolute. Paths come only from this operator-supplied file. The comparison opens local files read-only and refuses to overwrite an existing output. Use a new output name on each run. Keep all input and output files outside source control. Never accept a report from a stranger. The hashes identify exact files but are not a signature of who produced the report.

The tool compares Guitar Pro practice events by part and together, including pitches, strings, dead notes, bends, grace windows, trills, vibrato, attacks and held ends, tuning, repeats, bar endpoints and tempo. Ambiguous results need review. A verified copy can carry a small correction for the metronome and one-bar count-in when the written meter differs. The pulse is usable only with the specified score hash and reader build. A report never replaces files or moves media or history. It cannot certify tone, appearance, or audible alignment. MIDI, MusicXML, PDFs and uncommon import modes require separate checks.

## Release and recovery

Use the [upgrade checklist](ALPHATAB-UPGRADES.md). Require a complete browser run on the same staged package, hardware checks in both Poly and Hex, Wait chords and sustains, recording sync and cursor at different speeds, speaking breaks, seek, loops, source changes, mobile spacing and print. Check an open tab during an update and a cold start afterwards.

If any wrong pitch, grading change, time shift or profile mix-up occurs, stop. Preserve new work separately. Reopen the entire original app and original profile. If necessary recover the verified full backup into an empty profile and reconnect local files. Merging into an already changed library cannot reverse all changes. Never combine assets from the two readers, even when they share the same version number.
