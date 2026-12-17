# Score library and audio controls

Implemented 2026-10-13. Keep using VS Code Live Server; no build or helper is required.

## Scores

- **Recently opened** uses `gts.recentLibraryScores.v1` for up to three saved IDs, titles and folder labels. No file bytes, handles, local paths or unsaved filenames are stored in this history. There is no startup catalog query. Choosing a shortcut fetches the saved row and uses the normal attachment and PDF flows. A refreshed catalog reconciles moved, renamed and deleted entries. History is local to the browser and excluded from backups.
- **IndexedDB schema 6** builds `catalog` on `[title, fileName, hash]` and `folder` on `folderId`. Unfiled scores have no folder index key. List reads join the two sets of keys by primary key in one transaction. The browser builds the indexes once over existing rows, then maintains them on edits, including imports and deletes. Portable backup formats are unchanged. If an older tab blocks the upgrade, close it and reopen Scores. Builds that explicitly request schema 5 cannot reopen schema 6 at the same origin.

- **Try a demo score** (2026-10-24) opens one of three bundled original CC0 exercises through the same native host path as Open File. This does not start playback or add it to the browser library; choose Save to Library explicitly. Files/sources/provenance are in assets/demos. There is no first-run library import. The adjacent guide link opens README.html in a separate tab. See DEVELOPMENT.md for optional Windows/Mac ZIP launchers; each website/launcher/Live Server origin still has its own library.

- **Open File**, **Save to Library**, **Backup Library**, and **Import Library (Merge)** are grouped at the top of Scores. Open File loads Guitar Pro (`.gp`, `.gp3`, `.gp4`, `.gp5`, `.gpx`) or MusicXML (`.xml`, `.musicxml`, `.mxl`) through native alphaTab; opening does not automatically save it.
- **Add File(s)** accepts multiple score files and saves them without opening them. New files go into the selected folder; with All Scores selected, they go to Unfiled. Native parsing happens when a saved score opens.
- The folder pane filters the score list. **New Folder** creates a single-level folder. The folder three-dot menu renames or deletes it. Deletion warns how many saved scores inside will also be deleted, with Cancel focused by default. Confirming deletes the folder and its contents; Cancel or Escape preserves them. This matches Piano Trainer's behavior (2026-10-14). Search matches title or filename.
- Click a saved title to open it. Its three-dot menu renames, moves, or deletes it. Deletion asks for confirmation and does not unload the current score or delete the original disk file. Ordinary file saves match the original by content. Make a copy creates a separate edition with its own attachments, loop, profile IDs and editable timing.
- **Manage** in either pane shows selection checkboxes and bulk actions. Scores support Select All, Move and Delete; folders support Select All and Delete (including their saved scores after a warning). All Scores and Unfiled cannot be deleted. Select All uses the current view; changing search or folder clears score selection. **Done** clears that pane's selection and returns to ordinary browsing. Deletion asks for confirmation; bulk writes are atomic. These temporary selections are not saved. To retain a folder's contents, move its scores to Unfiled before deleting the folder. Original disk files, the currently open score and sync profiles remain available.
- The compact **Current score** area identifies the single score alphaTab has loaded. **Tracks in current score** stays collapsed until needed; playback position and player status are shown by the player controls rather than duplicated in Scores.

The library belongs to this browser profile and origin (scheme, hostname, port). localhost, 127.0.0.1, another Live Server port and the published site have separate libraries. Browser data clearing/eviction or private browsing can remove it. Keep downloaded backups outside browser storage.

## Backup and import

Save to Library updates an existing score’s recording and saves its current sync profile together with any alternate timed-measure or continuous-points profile in the editor. A file selected without a reusable browser handle is kept in device-local IndexedDB. A missing recording keeps its timing. Reconnect recording accepts an identical local copy, including under a new name, or a replacement URL confirmed to be the same performance.

**Backup Library** exports folders, titles, filenames, original score bytes and saved sync profiles. Version 4 includes companion PDFs, per-score measure geometry and recording references. Version 5 supports standalone PDF and recording pairs. Version 6 supports reviewed metronome settings and version 7 preserves independent copies. Import accepts versions 1–7 and validates library entries before one atomic write. Merging adds missing attachments to existing scores and preserves existing choices. A local recording handle belongs to this browser and is excluded from every export.

The optional practice section carries saved selections for the exported scores. Full exports also include up to 50 personal history summaries, including review ranges for newer attempts. Folder exports omit personal history. Merge preserves local loop settings, including disabled ranges, and keeps the newest 50 distinct summaries. Older backups leave these choices alone. Browser storage failures show a warning after the library transaction completes.

Backups exclude recordings, waveforms, raw MIDI events, in-progress grades, MIDI configuration and audio/display preferences. Imported score bytes remain unchanged. alphaTab owns parsing and rendering.

## Audio

- **Synth master volume** covers native score playback/metronome and independent Wait metronome/count-in, including edits during count-in. Its percentage persists in localStorage. Zero silences synthesized output without stopping transport or visual pulses. It does not control Fishman's own sounds or external software audio.
- **Synced media volume** independently controls local files, direct media URLs, embedded score recordings and YouTube playback. It persists in localStorage and applies when another recording is loaded. YouTube's own player controls remain available as well.
- **Play practice track / Play backing tracks** preserve existing Realtime routing. Wait accompaniment stays paused.
- **Track sounds, volume & mute** adjusts native track-channel playback. While synth playback is paused, choose a melodic preset or restore **Score instrument**. Percussion keeps its kit. Volume defaults to 100% of the score's mix. Track settings reset on score load and survive practice-track/view/mode changes. Explicit Mute overrides the playback switches.
- Tracks sharing primary/secondary MIDI channels have one mixer row, including transitive overlaps. Native alphaTab cannot distinguish their audio. If practice/backing switches disagree in a shared row, it plays when any member is enabled; row Mute wins.

Practice keeps independent Staff feedback, tab highlights and incorrect fret numbers. All four feedback switches, including the direct Poly estimates checkbox, start checked and retain each choice in localStorage. Practice mode also remembers your last choice (Realtime on first use), along with Wait chord choice/window (One at a time/200 ms on first use). MIDI timing adjustment and feedback explanations remain disclosures. Display keeps native zoom/scroll/fullscreen, track visibility and the existing six-string fretboard. Pitch matching/grading is unchanged.

## Verification

Run `node --test tests/*.test.js` (201 passing tests on 2026-10-13). Open tests/library-browser.html through Live Server and click **Run library checks** for 12 real IndexedDB checks; these use/remove a separate temporary database and leave the saved library untouched. Tests cover original bytes, validation-before-write, duplicate/additive merge, folder removal, persistence, restoration, channel grouping, native mixer calls, independent synth/media volume and Wait/count-in synth master gain without grading changes.

Owner acceptance remains: save/reopen actual GP/MXL scores, listen while adjusting master/track controls, check both modes with Fishman and test fullscreen/tablet controls. Preview/automated checks do not establish physical MIDI, audible balance, quota handling or every native score format.
