# Guitar Trainer Studio player reference

[Start with the Full Guide](../README.md) · [Compare MIDI inputs](MIDI-INPUTS.md) · [Sync audio or video](MEDIA-SYNC.md)

Use this reference when you need the details of a particular control.

- [Scores and library management](#scores-and-your-library) · [PDFs, scans and printed tab](#if-you-only-have-a-pdf) · [Saving and transferring music](#managing-saved-scores)
- [Practice results](#practice-modes-and-feedback) · [Slide guitar](#slide-guitar) · [Bends and vibrato](#bends-pre-bends-whammy-and-vibrato) · [Input tolerance](#practice-and-midi-input-tolerance)
- [Tempo and loops](#tempo-and-loop) · [Display and fretboard](#display-and-the-fretboard) · [Audio and recordings](#audio-and-recordings)
- [Local launchers](#download-for-local-and-offline-practice) · [Updates](#updating-your-local-copy) · [Troubleshooting](#troubleshooting)

## Scores and your library

**Recently opened** remembers up to three library scores or PDFs in this browser. The welcome screen shows the newest ones that fit above your instrument. The full library is always available in **Scores**. Opening a file from disk only adds a shortcut if you save it to the library.

When you switch scores, the current score stays open until the replacement has rendered and its player is ready. If the new file fails, you can keep practicing or continue editing your recording timing.

**Scores → Open File** accepts Guitar Pro (`.gp`, `.gp3`, `.gp4`, `.gp5`, `.gpx`), MusicXML (`.xml`, `.musicxml`, `.mxl`), Standard MIDI Files (`.mid`, `.midi`) and guitar or bass text TAB (`.txt`, optionally paired with one `.mid` or `.midi`). MIDI opens through a bundled MIDI-to-MusicXML converter. Select the part to grade in **Practice**. MIDI supplies pitches and rhythm. For written string and fret positions, use a companion with tablature.

### Text TAB and optional MIDI

Text TAB import is **experimental**. Check the first and last notes of each section against the original. Side-by-side groups with matching string labels can play in written order. Review the highlighted joins, holds and repeat marks. If **Multiple arrangements** appears, highlight one complete version including its setup, choose **Use selected lines** and check the tuning and capo again.

**Whole text** is selected for new songs. Choose the instrument for six-string guitar or four- or five-string bass. Enter strings from highest to lowest. If a paste loses its line breaks, the editor can restore complete groups of named strings. Include the legend to identify numbered bends and releases. Check **Practice preview** for the reason a score is unavailable. **Written TAB** works without MIDI. Each printed passage plays once, including repeated sections written out again.

If you receive a text TAB draft, review the passage and any attached MIDI before choosing **Open practice score**. Sending another TAB while the first preview is still open replaces an untouched incoming preview. For an edited or local draft, choose **Keep current draft** or **Use new TAB**. A different type of lesson closes the editor. You can reopen the draft from **Scores → Import text TAB** in the same session.

For two or three listed arrangements with clear dividers, look for **Use version 1**, **Use version 2** or **Use version 3**. Each button shows the source lines. Check the credits, tuning and capo for the arrangement you want.

For a duet printed as matching pairs of six strings, choose **Practice Guitar 1** or **Practice Guitar 2** to follow that guitar across the entire piece. If only Guitar 2 also has the solo sections, the editor offers that part alone. A MIDI recording of both parts may have extra notes. Use **Written TAB** to practice your part alone. If the pairings or tunings are unclear, separate the parts in the text first.

Either choice replaces the draft. Its PDF and saved copy contain only the selected music. Use **Undo last TAB correction** immediately to restore the original. Keep the original file for trying another part later.

Review proposed changes to repeated chords and numbered examples after the music. If you approve the examples, they stay on the PDF and playback stops at the written ending. Check the string labels and the first and last notes of each repaired passage. A rolled chord can appear as one Wait target. Check the repeat preview against the printed order, including any pickup numbered 0, returns to Fine and jumps to a Coda. Practice measures start at 1.

Leave uncertain harmonics unchanged until you know what to play. Choose an ordinary fret only if the brackets have a different meaning in that TAB. Practicing the fretted part of an artificial harmonic can sound an octave below the recording.

When **Whole-song repairs ready** appears, the editor has already tested a complete draft. Check the proposed changes, tuning, capo and note counts. Choose **Apply repairs to draft** to accept them in one step or **Review or change repairs** to inspect individual lines. The text stays unchanged until you apply the draft.

**Preview whole-song repairs** appears when the full text is blocked and the editor finds changes it can propose. Choose **Whole text** and restore excluded lines first. Choices that need your input appear first. Each optional group starts on **Keep original**. For example, splitting `031` plays three notes starting with an open string. Use it only if the zero really is a note. A suggested harmonic may sound higher than the printed touch fret. Trills and tremolo picking can use one main attack. When offered, an appended alternate ending is a separate practice bar. Check the original before practicing a full performance.

1. Open the repair preview. Check each group and expand its line count to see every original and replacement line. Choose **Keep original** to leave a group out. Some changes, such as choosing a fret or reversing strings, require an explicit choice.
2. Check the proposed tuning, capo, targets and notes. Verify that repeated sections and simultaneous parts will play in the order you want. A playable preview can still differ from a recording. **Cancel** resets the choices and keeps your original text.
3. Choose **Apply repairs to draft** to update the editor. If more problems remain, **Apply edits and keep reviewing** changes only the draft. Continue with the first remaining issue. **Undo last TAB correction** reverses the entire last batch immediately.
4. Check **Written TAB** and the marked lines before opening the practice score. Saved scores use the edited draft. Keep a copy of the original text for later comparison.

**Preview repeat order** appears in **Standard** mode when **Whole text** is playable without excluded lines. Each section plays once until you apply an order.

1. In **TAB text**, highlight one or more complete groups of strings and click **Repeat section…**. To pick a named section such as Chorus, click **Repeat section…** without highlighting any lines, then choose the section. You can also enter a first and last written measure.
2. Set **Total plays** to include the first pass. For example, if you set measures 2–3 to **12**, the player plays measure 1, plays 2 and 3 twelve times, then continues to 4. Choose **Add repeat**. You can **Edit** or **Remove** a range or add another separate section.
3. Check the proposed order and total practice measures, then choose **Apply order**. Choose **Written TAB** and **Open practice score**. MusicXML shows the repeated section once with repeat signs. During practice, **Pass 3 of 12** tells you where you are. The PDF follows the same lines each time.
4. Choose **Use written order** to clear an applied order. **Cancel** discards pending changes. Editing the source or changing the passage resets the order. **Save to Library** keeps the applied order with the score.

Check suggestions from printed counts, repeat dots, first and second endings and returns to Fine. For jumps, open **Advanced playback order**. Use the preview’s written numbers, which can differ from the author’s numbering. For example, `1-4, 1-3, 5-8` skips the first ending at 4 on the second pass. Include each written measure in sequence at least once. Check nested repeats and codas manually.

Practice MIDI includes all passes. **Original MIDI** stays unchanged. Advanced jumps and passes with different matched MIDI timing can require separate written measures. The editor checks the full performance against its limits of 12,000 measures, 12,000 targets and 24,000 MIDI notes.

**Even practice for Wait mode** spaces the recognized attacks evenly, with at most eight targets per practice measure. Each chord stays together. The repeat preview uses written measure numbers before this extra split. Select **Wait for Me** to play at your pace. Realtime uses estimated timing. Turn off Even practice for MIDI timing or supported printed rhythm.

If the legend defines ghost notes, **Include simple ghost frets marked in the legend** lets you play individual parenthesized numbers such as `(5)`. Check optional bass notes against the song. Muted strings, bend destinations, holds and complex ghost techniques can still be skipped or simplified. Neither option fills in missing music or resolves unclear frets.

For a sheet that still needs corrections, keep **Whole text** and choose **Import mode → Notes Only (experimental)**. The reader can follow fret columns without matching barlines. A short group with clear labels can still play. For example, `e`, `G` and `A` in standard tuning identify strings 1, 3 and 5. Check that the omitted strings really are silent. A lone `E` is ambiguous, so add the missing string lines to show which E you mean.

In **Review problems**, look for a highlighted mark in the short line sample. **Edit** selects that spot in the text. After typing, choose **Preview TAB**. **Show** selects the strings together. **Ignore** skips the entire group, including its notes.

When **Use Notes Only** appears, it switches the whole current selection at once. Read the message above the button to see whether any issues will remain. This keeps the original text and reference PDF. In **Review adjustments**, check the simplified groups first. For example, `b8` can play as fret 8 and `8b---r8` can play once. A release to a different fret still needs review. Check tuning, capo, repeated digits and chord alignment before playing.

Notes Only leaves instructions such as `tenuto` on the page. A bend written as `7^(8)7` plays once at fret 7. For recurring ornaments such as `3tr5` or `4g6g`, check whether both printed frets should sound once. The preview does not recreate the full trill or the timing of grace notes. A natural harmonic may show its sounding pitch in practice, so compare the touch position with the original PDF. If a star could mean a repeat or a different effect, check the symbol key before choosing a fret.

For help with an unresolved sheet, select **Whole text**, restore any excluded lines and choose **Preview TAB**. When **Guide me in Notes Only** appears, it asks one question at a time. For example, with `14br12`, pick **Play 14 then 12** only if 12 is a separate attack. Use **Play only 14** if the bend and return belong to the same note. Confirm any tuning or capo choice applies throughout the music.

Open **Compare edits** to check every affected line. Matching passages can share one answer. If they need different answers, **Cancel** and use the individual edits. **Back** changes an earlier choice. Neither changes the original draft. For multiple versions or guitar parts, select one complete part. Only that selection will appear in the new draft and PDF.

Review the tuning, target count and changes before choosing **Apply guided draft**. **Undo last TAB correction** immediately restores the prior text, setup and import mode. If you see **Manual edit needed**, check the line shown. **Apply edits and keep reviewing** keeps your changes so far. The remaining issues still need attention before whole-song practice.

Choose **Wait for Me** for this mode. Notes Only plays in written order with up to eight evenly spaced notes or chords per practice measure. Realtime rhythm is approximate. Switch to **Standard** for the repeat preview, ghost setting or MIDI timing. Saving the written score to Library remembers the mode. **Clear** resets the editor to Standard.

When reviewing suggestions, check that a number above the strings marks rhythm, that any added dash aligns the notes with the beat, and that the lowest string matches the printed tuning. A held note should have one attack. If you see the same fret on both sides of a bend mark, such as `6b6`, the preview uses one attack. Change it to `6-6` for two plain picks.

**Review problems** gives a reason for each flagged group of strings. Choose **Edit** to jump to the problem in **TAB text**. When the importer can identify a specific fret or symbol, it selects it for replacement. For example, if you meant fret 2 followed by fret 9 instead of `29`, type `2-9` and remove one nearby dash to keep the barlines aligned. Click **Preview TAB** to check again. **Show** selects the whole group. **Ignore** leaves that group out of practice.

**Quick edits** are optional. Each button changes the draft and previews it again. Use **Undo last TAB correction** immediately to reverse that change. Further edits or settings changes clear that undo. Check the tuning and capo against the author's directions, especially when a part uses a different setup.

- For `(7)`, check the legend before choosing **Play 7** or **No attack**. Review the listed lines before applying the same choice throughout a section.
- For `<7>`, choose **Harmonic pitch 19** only for a natural harmonic. Touch fret 7 to play it. The score uses fret 19 to represent the sounding pitch. **Play fret 7** means an ordinary fretted note.
- For `29-`, **Split as 2-9** uses the dash to separate two picked notes. Check the other strings for chord alignment. **Play open string** turns a letter o into zero. Keep repeat dots separate from open strings.
- For missing rows, compare the group with the original before adding anything. Keep silent strings. Check triplet guides above the strings and finger numbers below them. For **D.C. al Coda**, enter the return and ending in **Preview repeat order**.

**Other ways to open the whole song** lists alternatives. Open an existing Guitar Pro or MusicXML score directly when available. Guitar Pro 8 and TablEdit are paid editors. The links never send your text. Review a site's privacy terms before choosing to upload anything. Check a converted score for missing passages, extra notes, tuning and rhythm.

**Automatic** means Written TAB is available. Expand **Review automatic adjustments** to inspect repairs. **Playable with warnings** puts decisions that may affect the music first under **Review adjustments**, marked **Check**. **Correction required** blocks Written TAB for the current selection. A valid **Original MIDI** can still play separately.

**Show** highlights all the strings in the group. When a change occurs several times, choose the line and column in the list before clicking **Edit**. This selects the original mark for correction. Click **Preview TAB** again to refresh the list. Routine details such as skipped muted notes appear in **Other notation**, or **Review notation** when there are no other changes.

Check the number of strums when digits run together. For example, `22` alone means fret 22, but `22` over `44` can mean two strums. To make two strums explicit, write `2-2` over `4-4` and keep all the barlines aligned. A question mark after a fret prompts you to check the pitch.

Recognized tables of named chord shapes stay on the PDF and add no practice notes. If you meant to play those shapes in sequence, write the frets as a passage under a section heading such as **Verse** and preview again.

An explicit switch to a higher capo can be played with the original capo in place. For example, a move from capo 1 to capo 3 raises later score frets by two. The PDF keeps the printed frets. Follow the score if you keep the original capo. Check the tuning and capo before playing.

A single-digit fret lined up with either digit of a two-digit fret forms a chord. To play them separately, move one fret clear of the other using dashes. Two strings explicitly playing the same pitch together stay in the score and count as one pitch. A bar with more than 32 targets becomes shorter practice measures with separate highlights on the same printed row.

Keep the symbol key even if the paste puts it all on one line. With a `b Bend` legend, a chain such as `7b9b7b9b7` takes one attack at fret 7. With a hold legend, a matching parenthesized fret at the next barline takes no new attack. The PDF keeps the original marks.

With a matching symbol key, `5b(1/4)` starts at fret 5 and `2=2` over a shared barline can hold a single note into the next measure. Paired dots beside a double bar indicate a repeat. Use the digit `0` for an open string. Check **Review adjustments** when a muted strum, bend release or harmonic might change what you need to play.

If a web copy spells a symbol as `&lt;` or `&gt;`, the measure preview and PDF display the angle bracket. **Edit** selects the original text. When the tuning list, printed strings or written instructions disagree, check the **Tuning** choice before practice. The choices include Double Drop D, Open Db and DADGAC. Read any tuning changes written in prose, even if a score opens.

Check the adjustments when a repeated fret or a matching chord in parentheses is read as a hold. To play it again, replace the parentheses with dashes and preview. Two stacked `x` marks or one `x` aligned with at least two frets can indicate muted strings. A palm-muted fret marked `PM` with a legend still has a pitch target.

Put a count such as `x12`, `16x`, `Repeat 8 times` or `Play 12 times` after the closing barline or on the line immediately below the strings. Check the suggested range. A trailing count can cover the entire group of strings. A double barline adds no rest. The importer can recognize capital `I` marks aligned across the strings and close a final measure when all strings end together.

Check **Review automatic adjustments** for a single missing barline restored from the other strings or a space between frets read as a dash. A slide between two explicitly muted notes adds no pitch target. One unresolved group blocks the whole selected passage. For partial practice, **Practice an incomplete score → Use playable rows** skips every flagged group, including any music in it. Check **Excluded lines** and restore any music you want to correct.

When you see `000` stacked above `222`, the importer reads three strums. A lone `22` still means fret 22. In `1010-10`, the nearby 10 supports three attacks on fret 10. A lone `1010` needs an edit. Check **Review adjustments** for digits read as separate notes. Choose **Edit** to select the original digits. To make successive notes explicit, put dashes between them and keep all barlines aligned. With a bend legend, `7b(9)r(7)` has one attack at fret 7.

If two parts give different capo instructions, select the part you want and set its capo manually. Compare the pitches shown in **Tuning** with your guitar. **Low C** lowers only the sixth string. **Drop C** lowers the other strings too. **Open D** and **Open D variant** have different top two strings. The importer also recognizes **Drop Db** and **Open Eb** (Open D#).

A long passage can span more than 128 measures. If it exceeds 12,000 targets or 24,000 MIDI notes, select a shorter passage. Each chord counts as one target and can contain several pitches.

To exclude other text, highlight it and click **Mark as non-music**. This applies to entire lines. Expand the non-music list to **Restore** one range or **Restore all lines**. Excluded lines stay in the editable text and full PDF, including lines outside the chosen passage. Only included music gets practice targets. Changing an excluded line can return it to practice, so preview after editing.

Drop a `.txt` file on the empty score, an open score or a PDF, or choose **Scores → Open File**. Select the MIDI with it in either order. To paste instead, open **Scores → Import text TAB**. You can add or remove MIDI in the editor.

Pasting starts a preview. **Written TAB** works without a MIDI file. The other two options need a supplied MIDI. Use **Download practice MIDI** to save the notes generated for this passage. Play the starting pitch of bends and both endpoints of slides. The reader skips ghost and dead notes when the legend identifies them. Check the tuning shown in the preview, especially when the importer used string labels.

Pick a heading or highlight complete groups of strings and click **Use selected lines**. Check tuning and capo, then click **Preview TAB**. Choose **Written TAB** for printed 3/8 beats or estimated spacing, or **TAB with MIDI rhythm** for a verified match to the passage or full song. **Open practice score** loads MusicXML with automatic measure and note positions on the full text PDF. **Original MIDI** opens the full MIDI with a reference PDF. It keeps the original timing and repeats.

To keep the song for later, open a passage and choose **Scores → Save to Library**. The saved score includes the editable sheet, optional MIDI and your passage, tuning, capo and timing settings. A draft you haven't saved lasts until reload or close. The saved source includes your instrument and lines marked as non-music.

Choose **⋯ → Edit text TAB…** on a saved song to restore its source. If the editor already has a draft, choose **Use new TAB** to load the saved song or **Keep current draft** to keep working. Edit directly or use **Copy text** for the entire song. After an edit, preview and open the passage before saving again. A different passage or changed source saves as a separate entry. Opening the original entry still plays the original passage.

A Trainer File or backup includes the full text and any source MIDI, including material outside the selected passage. **Download original file** downloads just the playable score. [Text format and limits](../README.md#practice-from-text-tab)

## If you only have a PDF

Drop a PDF and digital score together to pair them for grading. You can include [a recording and timing file](MEDIA-SYNC.md#load-your-own-recording) in the same drop. When opening the PDF separately, choose **Open digital score…** or, if the right score is already open, **Attach to current score**.

An amber dot on **View** means there are no measure boxes. **View → Mark measures** opens the same tools as **Scores → PDF → Mark measures**. The checkmark stays on **Notation**, **PDF** or **Side by side**. From **Notation**, choose **Done marking** to return to the digital score.

For **Wait mode or pitch grading**, use a digital score that tells the trainer which notes to expect and when. First check whether the publisher offers the same arrangement as Guitar Pro, MusicXML or MIDI. If the PDF has printed standard notation, try [Create practice score (experimental)](#create-practice-score-from-pdf-experimental). You can select an exercise first and compare converters without uploading your book.

### Make a practice sheet

1. Choose **Scores → PDF → Open PDF or images…**. Choose files, **Start a blank sheet**, or paste a screenshot with **Ctrl+V** or **⌘V**. For photos, review the pages or choose **Arrange original images…**. To fix a tilt or faint print after opening a PDF, use **Clean up scanned pages…**.
2. For a book, choose **Select and arrange excerpts…**. Enter a page number. Drag around the music, including clefs, key signatures and both ends of the staff. Each selection appears in the preview. Move it or drag its edges on the source. Try **Suggest passages** to pick complete systems. On small screens switch between **Source** and **Preview**.
3. Turn pages, paste more screenshots or use **Add images…**. Zoom in before taking a screenshot for more detail. The sheet fits it automatically. Select a passage to change **Size**, move it up or down or start a **New page**. Adjust **Spacing** or try **Match staves** for different scales.
4. **Download PDF** saves a copy. **Use PDF** lets you pair it with a score, open **PDF + recording** or try recognition. A new sheet contains images. Keep the original digital PDF if you want to match embedded TAB fret numbers.

The picker keeps five recent PDFs and your starred **Favorites** in this browser. Select a title to resume selecting at the last page and zoom. **Forget** removes the local copy. Limited storage can restrict a copy to this tab. These books are separate from library backups. Save the assembled sheet or the paired score to keep your work.

### Other PDF converters

Expand **Other PDF converters**. For scanned notation we recommend [Soundslice](https://www.soundslice.com/sheet-music-scanner/). MusicXML export requires a paid plan. Choose **Download this PDF**, upload it yourself if you want to use the service, then return to **Open digital score…** with the result. Guitar Trainer sends nothing to these sites.

- For **guitar TAB with standard notation above it**, try TabOtter first. It reads strings and frets from the TAB and rhythm from the notation staff. Review any measures it flags for fitted rhythm, then download the Guitar Pro (`.gp5`) file. [TabOtter PDF to Guitar Pro](https://tabotter.com/pdf-to-guitar-pro/)
- For **standard notation exported from notation software**, try Pianomi for a MusicXML export. It is designed for piano scores. If you use it for guitar, check the sounding octave against a known note. [Pianomi PDF to MusicXML](https://pianomi.app/tools/pdf-to-musicxml/)
- For **conversion and editing**, try [MuseScore Studio](https://musescore.org/). Compare the converted score against the print, correct any errors and export MusicXML.
- For **scanned standard notation**, Audiveris can recognize the page locally. Review and correct the result in its editor, then export MusicXML. [Audiveris](https://github.com/Audiveris/audiveris)

Open the GP5 or MusicXML directly with **Scores → Open File**. A separate MIDI file is optional. Compare playback with the print, especially where a bass note sustains under faster notes or a repeat changes the playing order. To read the original page during practice, choose **Scores → PDF → Attach PDF or images…**.

For **ungraded play-along with a recording**, open the PDF, choose **PDF + recording** and sync its measures to your audio or video. [Practice with a printed PDF](#practice-with-a-printed-pdf)

### Use Guitar Pro fingering with MIDI

Open the MIDI, then choose **Scores → Fingering score → Attach Guitar Pro file…**. Select the Guitar Pro arrangement and, for a file with multiple eligible parts, choose **Guitar part**. The status shows how many MIDI attacks have matching positions. In **Fretboard** view, blue targets and previews use those written strings and frets. Unmatched attacks have no written marker. MIDI supplies timing, pitches and practice grades in Realtime and Wait.

Choose **Save to Library** to remember the companion file reference and part with this MIDI. If the browser needs the file again, use **Reconnect Guitar Pro file…**. To undo the pairing, choose **Remove fingering score** and save again.

### Use an attached TAB PDF for MIDI or MusicXML fretboard positions (prototype)

1. Open the MIDI or MusicXML (including MXL) and select the guitar part in **Practice**. Choose **Scores → PDF → Attach PDF or images…** and open the matching digital TAB. You can skip marking measure boxes for this feature.
2. Open **Scores → Fingering score**, select the printed **TAB PDF tuning** (Standard or Drop D), and click **Use attached TAB PDF**. Check the count of matched notes and chords. If very few match, check the part, tuning and sounding octave.
3. Practice in **Fretboard** view. Each matched chord shows the printed strings and frets. The digital score supplies the timing and grades. **Save to Library** remembers the choice and tuning with the attached PDF.

The prototype reads embedded fret numbers on six-line guitar TAB. It checks complete chords in sequence and leaves uncertain attacks blank. Image-only scans, capo arrangements and other tunings are outside this prototype. With MIDI you can also select **Attach Guitar Pro file…** for those scores or when you want greater coverage.

If the TAB shows the same pitch on two strings and the MIDI has one note at that pitch, the fretboard shows both written positions. Playing the pitch once gives credit for that MIDI note and lights both targets. Wait still requires the other pitches in the chord.

To return to the digital score, choose **Scores → PDF → Detach PDF or images**. If the same PDF is saved with this score, confirm to remove the link from its library entry. Other scores keep their copies. Reattaching the same file restores markings remembered in this browser.

### Photos and scans

1. Open the matching digital score. Under **Scores → PDF**, choose **Attach PDF or images…** and select one or more PNG, JPEG or WebP pages. You can also paste a screenshot or drop images onto the score. If you open images first, choose a matching score after review or try recognition.
2. For a tilted or faint PDF, choose **Scores → PDF → Clean up scanned PDF…**. This reviews the attached file or opens a picker when there is no attachment. Open a clean digital PDF normally to keep its embedded music and text.
3. Compare **Original** and **PDF preview**. Drag the four corners onto the paper edges or use the arrow keys. Adjust rotation and **Boost contrast** as needed. **Reset to original** turns off corrections for that page. **Auto cleanup** tries them again. Drag pages into order or use **Up** and **Down**. Pages you skip get automatic cleanup.
4. Choose **Use PDF**. Canceling leaves the attachment alone. If nothing changed, the original PDF and its markings stay in use. Changes create an image-only copy. Confirm replacement, then mark measures, note positions and repeats on the new pages. For **PDF + recording**, tap the downbeats again. A prepared image has no embedded fret numbers for the TAB fingering tool.

Processing stays in the browser. Automatic leveling looks for staff lines within 12° of horizontal. A dark background around all four edges helps the crop detector. Contrast correction converts to grayscale. Curved pages, glare and missing strokes may require a clearer photo. New copies have a 3,200-pixel limit on the long edge and a 100 MB file limit. Use smaller batches for long books.

## Practice with a printed PDF

Open a PDF with **Scores → Open File** or drop it on the empty score. Choose **PDF + recording** for ungraded play-along, **Open digital score…** to pick a Guitar Pro, MusicXML or MIDI file and attach the PDF, or **Attach to current score** when a score is ready. Choose **Create practice score (experimental)** for on-device recognition. Opening a PDF never starts recognition automatically.

1. Choose **PDF + recording**. The trainer finds the printed measure boxes across its pages. Use **Mark measures** to check the result. To mark just an excerpt in a new PDF, open **Scores → PDF → PDF + recording…**, clear **Find measure boxes on open** before choosing the file, then use **Find in selected area**. You can also draw individual boxes by hand.
2. Choose **Open audio or video…** and play the recording. Click **Tap measure start** on a downbeat. The measure selector advances after each tap. To skip from measure 1 to measure 5, choose 5 and tap when you hear it. The trainer estimates measures 2–4 between those taps.
3. Add a tap at a previously estimated measure wherever a hold or tempo change causes drift. To correct a saved tap, choose it under **Adjust taps and mark breaks**, then enter seconds or use the playhead. Before an explanation, select the last played measure and **Mark end of selected measure**. Tap the next downbeat after the break.
4. Click a timed box to seek. Select the first and last measures and choose **Loop section**. The loop needs a later downbeat or a marked end. For a repeated passage, seek near the desired take first. **Tempo** adjusts playback from 25% to 200%.

Reopening the same PDF and recording restores your selection. If the loop was active and the timing still matches, the recording waits at that passage until you press Play.

Under **Shift or clear taps**, select a range and enter **1** if the taps were assigned one measure too early, or **-1** if they were one measure too late. The recording times stay in place. Use **Clear all taps** to start over for this pair. The PDF measure boxes stay in place.

If even spacing drifts during a slowdown, open **Compare audio timing between taps**. Choose one uninterrupted passage and click **Find audio estimates**. Each interior measure shows **Keep even spacing** or **Try audio**. Listen to either start. When the suggestions are mixed, **Use suggested starts** moves only the measures marked **Try audio**. Choose **Use all audio estimates** if you hear that they fit better throughout. **Restore even spacing** undoes the choice for that passage. Your taps stay fixed. For a spoken break, mark the end of the last measure and tap the first start after the break.

If the reviewer says the accents fit two possible rhythms, tap a measure start you recognize inside the passage. For example, tapping the start of a long held measure keeps its extra time from shifting the estimates for the preceding measures.

For a recorded repeat of measures 35–45, tap the first start of measure 35. Pause exactly where the second pass begins, then open **Mark a repeat**, choose **45** as the end of the first pass and **35** as the restart, and click **Mark repeat at playhead**. Tap measure 46 when the second pass ends. Add more taps where either pass drifts.

Choose **Save to Library** to reopen the PDF and timing from Scores. After correcting taps, boxes or timing, choose **Save to Library** again before making a backup. **Save time** changes the working copy. If the trainer detects differences when you export, you can cancel and save the latest timing or export the older saved copy. Saving a different recording with the same PDF replaces its library pairing after confirmation.

**Hide sync controls** leaves playback open. **Edit sync** brings the controls back. **Return to trainer** pauses the recording and closes PDF practice. Reopen **Scores → PDF → PDF + recording…** to resume that session. Library backups carry the PDF and saved timing. The trainer can reopen the recording with permission if your browser supplies a file reference. Choose the recording again if the file moved, you changed browsers or no reference is available.

You can also reopen the same two files to restore the taps and any reviewed passage timing. The browser saves box positions and timing. PDF practice and the optional audio comparison run in the hosted app using your local files. For Wait mode and pitch grading, use the playable-score workflow below.

### Attach a PDF to a score

Use a PDF with any playable score for the original page layout. With MIDI or MusicXML, a digital TAB PDF can also supply fretboard positions under **Fingering score**.

1. Open the playable score, then choose **Scores → PDF → Attach PDF or images…**. For a lesson with a downloadable PDF, select the saved PDF from your device.
2. Choose **Find boxes in score** to preview the whole PDF. Scroll or jump to any page. If a box needs work, choose **Correct this page**, make your edits, then choose **Review whole score**. Later pages renumber automatically unless you set their **First measure** explicitly. **Use score boxes** saves all pages in one click. **Cancel** discards the draft. Existing markings are kept unless you edit them. **Find on this page** can replace the markings on one page.
3. **Use score boxes** returns you to the reading view. If you drew the boxes by hand, choose **Done marking**. Click a mapped measure to pause there. After clicking, use **Scores → PDF → Jump to** to choose a note or chord within that measure. The blue box follows the current measure. When Loop is on, a light gray shade marks measures outside its range. Unmarked measures still play and grade.
4. To edit again, choose **Scores → PDF → Mark measures**. Drag **↔** at either end of a line to leave out a clef, signatures or extra markings. Keep every note and rest inside the boxes. Dragging **↔** between two measures moves the shared barline. Choose **Done marking**.
5. To rebuild an already mapped page, choose **Find on this page**, check **First measure**, then select **Replace saved boxes on this page → Use page boxes**. If an earlier page had an extra division, check the first measure on each subsequent page. The editor blocks replacement if a number belongs to another page.

For a soloist above a piano or another group of three or more five-line staves, the scanner looks for a common opening line and aligned barlines. A single measure box can span all the instruments, even when you practice just one. Printed instrument names are optional. If the opening line is missing or unclear, check the preview for stacked boxes. You can use **Select multiple areas** to scan just the piano rows.

If **Use score boxes** is disabled, check the message above the PDF. It names conflicting measures and pages or shows where numbering first passes the last written measure. An extra division may be on an earlier page. Compare the first number on each line with the digital score and use **Correct this page** where the numbering first goes wrong.

When the PDF and MusicXML or MXL layout agree, the preview automatically joins boxes divided by a stray line and splits boxes at likely missing barlines. Green marks show the changes. Choose **Show change**, then **Next change** to visit each one. **Show original** and **Show corrections** switch between drafts and remember your place. Once you change a box or set a first measure, comparison closes to protect your edits. **Use score boxes** saves the displayed draft. **Cancel** discards it.

For remaining mismatches, **Show issue** jumps to the first likely extra or missing divider. Choose **Correct this page**. For an extra divider select **Join with next** and click the box on the left. For a missing divider select **Split at click** and click the printed barline near the orange guide. Each edit refreshes the hint. A wider highlight means you should check the whole row or page.

Automatic corrections use print breaks and measure widths in the digital score. They apply only to whole-score scans and skip pages with saved boxes. Different editions can disagree. Check each proposed change against the printed page. The usual numbering checks still apply without layout data. No Audiveris setup is needed.

### Correct repeats and endings

**Skip this if the PDF already follows the music.** Most scores handle repeats automatically. If you hear the wrong ending or a missing repeat, check the digital score. PDF corrections only change which measure lights up.

Suppose the PDF has four measures and a repeat after measure 2. Your MIDI file plays six measures because it writes out both passes. The PDF should follow **1, 2, 1, 2, 3, 4**. Mark each of the four PDF measures once.

1. Pause where the highlight goes wrong. Choose **Scores → PDF → Correct repeats and endings…** or use the button beside **Done marking** after saving the boxes. The controls open above the digital score and PDF, temporarily showing both side by side.
2. Set **Digital measures** to **3** through **4**. The first number counts measures as you hear them, including each pass. When the score uses repeat signs, the list also identifies the written bar and pass where needed.
3. Click measure **1** on the PDF or choose **1** under **PDF measures**. The end fills in as **2**. Check that the preview says digital measure 5 will show PDF measure 3.
4. Compare the blue highlights on both sides. The panes scroll to the selected measures. You can scroll each side independently. Clicking a PDF box here only selects it for the preview.
5. Choose **Apply correction**. The following measures shift automatically up to the next correction. **Done** returns to your previous view and discards any unapplied selection. If you opened the controls during marking, you can now draw and resize boxes again.

For a different ending, select the same start and end for a single measure and choose the PDF box for that ending.

If the digital score starts with two empty measures missing from the PDF, select digital measures 1 through 2 and check **These measures don’t appear on my PDF**. Apply the correction and the first PDF box will match digital measure 3. If only the PDF has extra measures, leave them unboxed and resume marking at the next measure that plays.

You can turn **Beat markers & feedback** on before or after correcting repeats. The markers follow the corrected boxes. For the precise cursor, correct repeats before placing or importing note positions when possible. Existing positions stay saved, but the cursor can skip a position if the music assigned to that box changes. Check both passes after a correction.

Once you’ve applied a change, expand **Your corrections** to **Edit** or **Remove** one assignment. **Remove all repeat corrections** puts the PDF back in the digital score’s original order and keeps your boxes and note positions. To jump to another pass without changing any assignments, click a repeated box and choose **Scores → PDF → Playback pass**. **Jump to** selects a note within that pass.

With a companion PDF attached, use **View** beside **Scores** to choose **Notation**, **PDF**, or **Side by side** at the current practice position. Side by side puts notation on the left and the PDF on the right, each with its own scrollbars. Drag the divider and release it to resize the panes. You can also focus the divider and use the left and right arrow keys. Both panes follow the same playback, practice results and loop.

**To leave a gap between measures**, tap their shared **↔** in **Mark measures**. Drag **←** or **→** away from the printed change. Move either edge back until the boxes touch to close the gap. With a keyboard, focus **↔**, press **Enter**, then use **Tab** to switch edges and the arrow keys to adjust them. The measure numbers and recording taps stay the same.

You can do this after scanning the whole score or in **Correct this page → Draw or redraw** before accepting it. The digital score supplies the timing. A printed key or tempo change can take up space in the beat estimate. If it sits **inside** one measure, use **Edit note positions…** or **Add note positions…** to place individual notes.

In **Mark measures**, leave **Height** on **Measure** to resize one box, or choose **Whole row** to align an entire row. Drag the blue **↕** handle on the top or bottom edge. For example, pull the bottom down to include TAB. The opposite edge, barlines and measure numbers stay in place. For fine adjustments, focus the handle and press **↑** or **↓**. Saved boxes update on release. During a preview, use **Draw or redraw** to adjust the draft before accepting it.

**To mark several rows by hand**, open **Mark measures** and leave **Tool** on **Draw boxes**. Drag one rectangle around each whole line, top to bottom. Include every staff and TAB line that belongs together. Switch **Tool** to **Split at click** and click each printed barline inside a rectangle. You can keep splitting on another row or page. To remove a divider, choose **Join with next** and click the box on its left.

The count beside **Tool** confirms each saved change in this browser. **In memory** means browser storage could not be confirmed. Check the numbers before choosing **Done marking**. Consecutive boxes shift as you split or join, even across pages. Use **Save to Library** to keep the score and attachment together.

For a preview before changing saved boxes, choose **Repair a row**, then select a saved row on the current page. Choose **Split at click** and click each missing divider inside its box. To remove a divider, choose **Join with next** and click the box to its left. Check **First measure** and the preview before **Save row repair**. Later consecutive boxes shift across page breaks. A gap can absorb the change and keep later numbers in place. **Cancel** discards the draft.

Automatic beat strips use the corrected boxes when you return to practice. Saved note positions keep their original score measure and page coordinates. Affected saved positions are marked for review. Custom repeat assignments keep their existing score-to-print links.

In **Side by side**, click a digital measure to bring its marked PDF region into view. Click the printed measure to return to it in the digital score. This works even when the measure is already active, when only saved note positions mark the PDF, or when playback Auto-scroll is off.

Use **Display → Notation zoom** for the digital score and the **PDF zoom** slider below the printed page for the companion. The browser remembers both percentages. With **Auto-scroll** on, the PDF follows the current marked measure down the page and sideways as needed. If a measure is wider than the pane, it follows the active beat across the measure. Turn Auto-scroll off to browse each pane freely. Scroll to another page while reading. The **Page** selector is on the **Mark measures** toolbar for scanning and corrections.

For guitar notation above TAB, keep both staves in each measure box. When a MusicXML or MXL part gives the same notes on both staves, **Beat markers & feedback**, **Precise note cursor** and **Find notes automatically** follow the upper notation. Readable fret numbers can help confirm missing positions. Verification supports standard and Drop D tuning without changing your instrument settings. Saved corrections still take priority.

**To mark one excerpt in either PDF workflow**, open **Mark measures**, choose a page, then choose **Find in selected area**. Drag around the complete staff or staff-and-TAB system, including the barlines at both ends. Review the proposed boxes, set **First measure**, then choose **Use area boxes**.

**To combine several excerpts into one song**, choose **Mark measures → Select multiple areas**. Draw a separate rectangle around each passage, using the page selector or scrolling between pages. The trainer follows printed page order. Within a page, draw rectangles in the order you want to play them. **Undo last area** removes the most recent rectangle. Choose **Find measures in … areas**, check the continuous numbering from **Selection starts at**, then choose **Use area boxes** to save the song’s markings together. **Correct this page** lets you fix a missed or extra barline before saving.

For a companion PDF, **Scores → PDF → Space above staff** controls how much of the page stays visible above the highlighted measure when Auto-scroll follows it. **Standard** leaves room for chord names and diagrams. Choose **Extra** for taller markings or **Compact** to see more of the music below. The browser remembers your choice for each PDF. On a short screen, the highlighted measure gets priority.

During playback, a short blue mark above the box marks the current beat or chord. For a MusicXML or MXL file with printed note positions, the horizontal guide checks rhythm and spacing against the PDF. The guide can follow either part or both together when two aligned parts occupy two or three printed staves, such as violin above a piano grand staff. The parts must appear in score order. Printed instrument names are optional. If a part is missing or the layout differs, use the dashed timing estimate or review positions manually. When the score and PDF agree, the guide centers the mark on each new note or chord, including unevenly spaced passages. With **Measure box** and **Beat markers & feedback** checked, this happens automatically after you accept the measure boxes. A single chord can anchor the marker when its printed position is verified.

For Guitar Pro, MIDI and scores without print spacing, the trainer looks for notes on the five-line staff. A muted strum (X) can appear between two chords without interrupting the search. When a digital PDF has notation above TAB, the trainer can also use readable fret numbers and X marks if the whole measure matches the selected part. The reader recognizes PDFs that draw the same fret number or X twice to make it bolder. A measure with just one chord needs a matching chord on the upper staff as well. This works with standard or Drop D tuning. For multiple parts, automatic placement needs a compatible printed layout.

The blue, green and red markers are about one notehead wide. **A dashed outline means the position is approximate.** A saved position takes priority, even with **Precise note cursor** off. Tied beats use the printed continuation or keep the previous marker when possible. They stay blue and add no new practice target.

With **Practice → Visual feedback → Staff feedback** enabled, correct held notes turn the strip green and a held wrong note takes priority in red. In PDF and Split views, the current and previous measures show green strips for correct beats and red strips for mistakes or misses. Pause or finish to see only the red strips across the attempt. Resume to return to the two-measure view. Reset or turning Staff feedback off clears the colored results from the PDF.

Choose **Scores → Save to Library** with the companion PDF attached. If you already saved the MIDI or other playable score before attaching the PDF, choose **Save to Library** again. This updates the existing library entry with the PDF and its current measure boxes. Do the same whenever you replace the PDF with a different edition.

Once the PDF is saved with the score, **measure boxes, saved note positions and repeat corrections save automatically**. They travel with a library backup. For a session opened directly from files, reattaching the same pair recalls its local markings and repeat corrections.

To start over, choose **Scores → PDF → Reset all PDF markings…** and confirm the two filenames. This clears measure boxes, saved positions for every track and repeat corrections for that score and PDF. The PDF stays attached on page 1. The menu stays open with **Mark measures** at the top. Choose it when you want to draw or scan again. Reopening a cleared pair keeps it in reading mode.

### Place notes without Audiveris

With a playable score and its PDF attached, mark the measures. Under **Scores → PDF → Practice markers**, enable **Measure box** and **Beat markers & feedback** for the horizontal marks. **Precise note cursor** adds a vertical line at matched notes and works independently. During Realtime playback, the line follows verified ties and stays on a chord while one voice continues, even when another voice rests. A new note takes priority. During rests the line moves to a recognizable rest symbol or shows a dashed estimate. It travels across a fully silent bar to help you count. Rests add no practice targets or grades. If the automatic positions look right, skip **Add note positions**. Save a review to keep manual corrections or filled gaps.

Choose **Scores → PDF → Add note positions…**, or **Edit note positions…** if you already saved marks. Once you’ve marked a measure, the same shortcut is available in **Mark measures** beside **Correct repeats and endings…**. These tools work with all supported playable score formats. A PDF paired only with a recording uses measure taps instead.

- **Find notes automatically** searches the marked measures. Check the draft against the PDF. A clear five-line staff and matching part give the best results. The small reference staff shows the expected notes and may look different from your PDF. Check positions labeled **estimated** before saving.
- **Place manually…** opens the editor without scanning. Select a measure and a note or chord, then click its position in the preview. **Next missing** finds a gap. You can also use these controls to correct an automatic match.
- **Save positions** accepts a partial draft. The cursor skips gaps. With a matching MusicXML layout, the editor skips unmarked playback notes that have no printed position, such as the extra notes of a rolled chord. **Cancel** leaves the previous save alone. Run **Find notes automatically** again to fill gaps around saved marks, including those from Audiveris. To move a saved mark, select it and click the correct position.

Neither option runs Audiveris. If you have no boxes yet, Audiveris can propose boxes and positions together.

### Optional desktop PDF analysis

When a matching score is open, the review uses its pitches and timing to check the Audiveris transcription. It can recover skipped measure numbers when the score layout and PDF boxes agree. An export warning means the recognized music differs from the score, even when the cursor is in the right place. Repeated visits reuse the printed position. If the editions take different routes, check **Correct repeats and endings…**.

Open the matching digital score and PDF, choose your part in **Practice** and check the measure numbering and repeats. Choose **Scores → PDF → Add note positions… → Audiveris options**. If you already saved marks, start with **Edit note positions…**.

- **Analyze PDF with Audiveris** runs on your computer. Install [Audiveris](https://github.com/Audiveris/audiveris) separately and restart Guitar Trainer with its included launcher. The launcher processes every page (up to 100 MB). Choose **Exclude non-music areas** before analysis to hide text or graphics from the scan. Measure boxes alone do not limit recognition. You can follow progress, cancel or choose a movement if prompted. If automatic setup fails, set the GTS_AUDIVERIS environment variable to the executable path before starting the launcher.
- **Import Audiveris MXL…** also works on the website and Live Server. Open the same PDF in Audiveris, transcribe and export the book as compressed MusicXML (.mxl) with page layout. Import that export (up to 32 MB) here. An ordinary score export may lack the printed coordinates.

The count above **Save positions** shows how many marks are missing overall and in the current measure. It stays visible when you scroll through the preview.

Use **Undo** beside **Save positions** (Ctrl+Z or ⌘Z) to reverse a placement, move, accepted suggestion or **Clear spot**. One slider drag counts as one change. Undo returns to the affected measure and attack, even after auto-advance. You can keep undoing back to the start of this editing session. Saving or closing the editor ends the session.

In **Edit note positions**, compare the selected chord with the print. Click its position to move the vertical line. Use **Next missing** for gaps. **Auto-advance after filling a gap** moves to the next missing position when you fill a gap by clicking the print or choosing **Use suggestion**. Moving an existing mark, using the slider and filling the final gap keep the selection in place. A confirmation above **Save positions** shows which attack changed and how many gaps remain. With **Show suggestions automatically** also on, the next suggestion appears if one is available. Both start off. Check the alignment even where a line is already present. Place notes from left to right. If a position would cross another line, the editor keeps the previous position and shows which attack conflicts. To remove one mark, select its measure and attack, then choose **Clear spot** beside **Selected position**. You can save with gaps. **Save positions** accepts the draft. Cancel discards it. Return with **Scores → PDF → Edit note positions… → Review saved positions** without running recognition again.

When a PDF includes different accompaniment or leaves out a part, check that the printed measures line up with the score. In **Scores → PDF → Practice markers**, keep **Measure box** on and turn off **Beat markers & feedback** and **Precise note cursor**. That hides the beat and the green and red strips, including paused results. Grades and saved positions stay intact.

Under **Scores → PDF**, uncheck **Beat markers & feedback** to hide the marks above the music without erasing anything. They appear automatically during practice once measures are marked. Two buttons let you clear saved markings separately.

- **Clear measure boxes…** removes the rectangles and the automatic beat markers that depend on them. Saved note positions and repeat corrections stay in place.
- **Clear note positions…** removes saved positions for the current practice selection and turns off its precise cursor. Measure boxes and automatic beat markers remain. Check **Precise note cursor** to resume automatic placement.

Boxes are shared. Each solo track and each combination of practice tracks has its own saved note positions and cursor switch. The cursor skips gaps and incompatible repeat visits. On combined systems the cursor follows standard notation above the TAB. To see fret numbers on the fretboard, use **Use attached TAB PDF** separately.

These highlight tools leave the open score's notes, timing and repeats alone.

### Create practice score from PDF (experimental)

Choose **Scores → PDF → Open PDF or images…**. On **Use this PDF**, choose a converter. The readers attempt standard notation. They cannot recover accurate string choices or muted X notes from TAB alone.

- **homr in this browser** runs on supported HTTPS or localhost pages, including Live Server. The first scan downloads about 190 MB, including 160 MB of cached models. Start with a short passage. **Remove cached models** frees that model storage. [Licenses and source](../assets/vendor/web-homr/credits.html)
- **Official homr** is the first choice with the local launcher. The trainer checks for a Guitar installation, then the one installed by Piano Trainer and other available installations. To install or update Guitar’s copy, install Python 3.12 and Node.js 22 or newer. Open **Launchers → Set up homr.bat** on Windows or **Set up homr.command** on Mac. Choose 1 for the tested 1.0.0 package or 2 for the latest compatible stable release. Allow the model download to finish. Reopen the PDF with the Guitar Trainer launcher. For a custom installation, set GTS_HOMR to its absolute executable path and update it separately.
- Try **Audiveris** if notes or rhythms are missing, or if you want to reuse print positions. [Install Audiveris](#optional-desktop-pdf-analysis) separately. Desktop options appear only when the local launcher detects them. You can still import an existing Audiveris MXL for positions on the website.

1. Choose **Create practice score (experimental)**. **Ignore paired TAB during recognition** masks consistently paired six-line TAB automatically. If detection is uncertain, the reader gets both staves. Use **Exclude non-music areas** to draw over headers, diagrams or TAB by hand, then choose **Start recognition**. Only the temporary scan changes.
2. Choose the movement and its starting PDF page if prompted. Pick the notation part you play. Check the first sounding notes. Guitar normally sounds one octave below written treble notation. Choose **As recognized** if the scan already has the correct octave.
3. Check written measures, playback visits including repeats, and warnings about timing or unfinished octave markings. In **Practice score ready**, use **Download MusicXML** or **Download MXL** to keep the export before using **Try another converter**. Retrying replaces the result using the same prepared pages. **Close** leaves the current score in place. If recognition fails, use **Back to PDF** to revise your selection.
4. For digital six-line TAB with readable fret numbers, optionally choose **Standard tuning** or **Drop D** under **Match printed TAB**. This adds matching string and fret positions to the fretboard. This PDF matching tool alone cannot supply the practice score or repair missed notes, rhythms or repeats.
5. Choose **Open practice score** to load the selected part and attach the original print. For homr, mark measures and use **Find notes automatically** or **Place manually…**. For Audiveris, review and save the cursor positions. If needed, mark the measures around your part and choose **Use existing scan** in the note cursor setup dialog. **Save to Library** keeps the generated score with its PDF for later use without another scan.

If an octave marking has no end, the trainer can ignore it in the practice copy and flag the affected measures. Check the pitches there. If the scan layout fails, the trainer can use boxes detected on the original page when measure numbers, widths and page breaks agree. Skipped numbers can indicate missing music. The trainer keeps those gaps and asks you to mark boxes manually if the alignment is uncertain.

When you create a practice score with Audiveris or choose **Use existing scan**, the trainer looks for printed noteheads to fill gaps in the review. It keeps existing positions and leaves uncertain matches open for you to check. Review the draft before saving. A filled gap does not correct the pitch or rhythm in the transcription.

Follow the **digital score** for Wait mode and grading. Use **View → Side by side** to compare it with the PDF. Check for skipped measures and errors in pitches, rhythm and repeats, especially with multiple voices and sustained bass. A cursor line can match the scan even when the music is wrong. For errors in the music, correct the export in a score editor and open the corrected digital file.

## Managing saved scores

- **Open File** opens a score for this session. It does not save it automatically.
- To replace an open score, choose **Open File**. For a standalone PDF, choose **Open File** and select the PDF. To attach one to your digital score, use **Scores → PDF → Attach PDF or images…**.
- **Save to Library** keeps a browser copy of the open score.
- With the recording loaded, choose **Save to Library** to save its source and current sync points together. Choose it again after editing to update the same score. Opening the library score reloads its recording and selected timing profile. For a local file the trainer remembers the file handle when available. Browsers that supply only the file keep a device-local copy on save, which uses browser storage. Online recordings reopen from the saved URL.
- If the recording is unavailable, choose **Reconnect recording** beside the score. A moved or renamed local copy can restore the saved points when its contents match. For a changed URL, confirm that it plays the same performance. Unresolved drafts can be exported from the reviewer.
- **PDF** groups the PDF practice and print commands. **Library backup & restore** contains Backup Library and Import Library (Merge).
- **Import to library…** saves one or more files to the library without opening them. Files go into the selected folder, or Unfiled when All Scores is selected.
- Click a saved score to open it. Its three-dot menu offers Rename, Move, **Download original file**, and Delete. Download keeps the original filename and format (such as `.gp5` or MusicXML); it does not convert the score or include sync profiles.
- Choose **⋯ → Make a copy** beside a saved song. The new entry appears in the same folder with a name such as *Study (Copy 1)*. Open it before editing. It starts with the saved PDF, markings and loop. You can rename, move, edit or delete either entry independently. Guitar also copies the recording link and saved sync profiles, including separate timing for PDF and recording pairs. Audio and video files stay on the device. Reconnect local recordings when transferring a copy. Backups containing independent copies require a trainer with copy support. Earlier backups still import. Use **Download Trainer File** to transfer one edition.
- Open a Guitar Trainer JSON file with **Scores → Open File** or drop it into the empty notation area. For one song, choose **Import and open** to save it and start practicing, or **Import** to leave the current score open. If you choose **Add as a copy**, the new copy opens. Collections and multiple JSON files use the library preview. Choose JSON files separately from music, PDFs and images.
- With **Import Library (Merge)**, select one or more Trainer Files or library backups. Use **Add files** or remove a file before importing. The preview checks each file and shows overlaps. Remove invalid files to continue. To restore a subset, choose **Choose songs and folders**, then **Deselect all** and search. A folder checkbox selects its entire folder. **Select matches** affects just the search results.
- **Destination** applies to new songs. Keep the original folders, choose Unfiled or an existing folder, or create a folder. A one-song file without history defaults to the open folder. **Advanced options** lets you map individual folders and exclude attached PDFs and markings, saved loops, recording references, or sync profiles. Profiles include source details. Standalone PDF and recording pairs keep their timing. History can include unrelated songs and defaults on only for one complete backup with Everything selected.
- **Matching songs** sets a choice for all matches in the library and across selected files. Open **Review overlaps** to compare entries, preview names and change individual choices. Changing the batch choice resets individual choices. A title alone never identifies a match.
  - **Merge missing information** is the default. Keep the saved song or first selected version and fill missing details.
  - **Add as a copy** keeps both versions. The incoming song gets the first available name such as *Study (Copy 1)* or *Study (Copy 2)* in the import destination.
  - **Replace existing** asks for confirmation. It keeps the song in its folder and updates its title and included details where supplied. Incoming sync profiles replace the matched song’s entire set of profiles. Reconnect local recordings if needed. Reopen the song after importing.
  - **Skip** ignores the matched song. Library history is a separate option. **Cancel** leaves the library unchanged.
- Choose **Download Trainer File** in a saved song’s ⋯ menu for one JSON file. For a collection, use **Manage scores** or **Manage folders** and choose **Export**. Each download keeps the selected music, folder names, saved PDFs and markings, loops and linked recording details and saved sync profiles, without the recordings themselves. Only **Backup Library** includes personal practice history. Restore with **Import Library (Merge)** in Guitar Trainer.
- Choose **Export folder** from a folder’s three-dot menu to download its scores, saved loops and related sync profiles. Restore it with **Import Library (Merge)**. Folder exports omit personal practice history, recordings and app preferences.
- **Manage scores** and **Manage folders** let you select multiple items. Choose **Cancel** to return to the individual menus. Deleting a folder also deletes its saved scores after confirmation. Original files on your computer are unaffected.
- **Backup Library** downloads saved scores, folders, companion PDFs with measure boxes and saved note positions, recording references and saved sync profiles. Each distinct PDF appears once. Local recording bytes and file permissions stay on your device. After importing on another device, reconnect the original recording. By default **Import Library (Merge)** keeps existing attachments and adds missing ones to matching scores. Identical sync profiles are skipped and different sync versions are retained. Merge can restore a missing timing link when the saved recording matches. It keeps an existing timing choice.

- Full backups also include saved loops for library scores and PDF + recording pairs, plus your latest 50 saved practice summaries. These can include the names of pieces opened outside the library. Use a folder export when sharing a collection without your practice history.

- By default import keeps local loop choices and fills in missing ones. Reopen the score to use an imported loop. A PDF loop also needs the matching recording and timing. History merges by date, skips duplicate entries and keeps the newest 50. Older backups leave your existing practice data alone. If the browser cannot store practice data, Scores warns you and the library import still stands.

Open **Media Sync → Load / options → Saved profiles → Manage all profiles** to search by song, recording or profile. Filter by a score folder, **Unfiled** or **No matching score**. Select individual profiles or **Select shown**, then export or delete the selection. Selections persist across filters. Check the hidden count before confirming deletion. [Managing sync profiles](MEDIA-SYNC.md#managing-sync-profiles)

For a separate transfer of sync settings, open **Media Sync → Load / options → Saved profiles → Transfer sync profiles only**. Export profiles includes all saved profiles, without scores or recordings. Import profiles accepts multiple profile JSON files together and skips identical settings. You do not need a separate profile export when using Backup Library.

**Keep backups outside your browser.** The library belongs to this browser profile and website address. The hosted site, local launcher, and Live Server can have separate libraries. Even `localhost` and `127.0.0.1`, or different ports, are separate. Clearing browser data can remove saved scores and sync profiles. Browsers can also remove site storage automatically when space is low or under inactivity/cleanup policies; private browsing is temporary. Use **Backup Library** regularly, especially after saving scores or editing sync profiles, and keep the downloaded JSON outside the browser. Restore it with **Import Library (Merge)**. Full backups include saved sync profiles and practice history. Recordings, MIDI settings and display preferences stay on the device.

Some uncompressed MusicXML files contain separate, closely matching notation and tab guitar parts. When offered **Combine notation and tab**, you can combine them for practice or keep them separate. The original file is not changed. The app asks each time; compressed `.mxl` uses its normal import path.

The first time you use the updated library, the browser builds an index so it can list your scores without reading every file. If prompted, close other Guitar Trainer tabs and reopen **Scores**. Use the updated app at that address afterward. Older builds may be unable to open the updated library.

The current score appears beside the Scores heading; choose its practice track in Practice. All Scores and Unfiled come first, followed by your folders in alphabetical order and then Demo Scores. Search by title or filename beside Import to library…. If an opened score is titled “Untitled” or “Untitled song”, Save to Library uses its filename instead. You can rename library entries without changing the original file.

### Included demos

Scores → **Demo Scores** offers three original, four-measure exercises in standard six-string tuning:

- **First notes:** a slow single-note melody on the top three strings.
- **Easy chords:** Em, Am and C, including repeated chords. Try Wait's One at a time before Together.
- **Gentle picking:** individual notes through Em and Am shapes.

Opening a demo replaces the current open score just like opening another file. It does not start playback or add anything to your library. Choose Save to Library if wanted. The demos are available offline and are offered under CC0; see [demo source and reuse details](../assets/demos/README.md).

## Practice modes and feedback

In **Practice**, choose a track and mode at the top. Options for that mode appear directly below it. Use **Presets…** next to **MIDI tolerance** to [compare playing styles](#practice-and-midi-input-tolerance). Expand **Visual feedback** to choose which marks to see. The count-in controls are in **Tempo**.

Once a score is loaded, the status button beside **Settings** shows your mode and accuracy above the playback speed and BPM. Select it for **Practice results**. You can check live totals as you play. Pause or finish a take to see measures to review and open **Breakdown** for details. Repeated measures show their visit number when needed.

Choose **Reset score** or **Reset loop** in the results panel to clear this attempt and return to the beginning of the score or loop. Playback waits for **Play**. To continue the same attempt, pause and press **Play** again.

**History** in the results panel or **Practice → Practice history** shows the last 50 completed graded attempts and loop passes with MIDI input. Each entry includes the song, track, time, mode and result. Pausing, listening and playing back without input leave history unchanged. **Clear history** removes these summaries from this browser and leaves your scores, saved loops and current results intact.

**Loop to review** offers up to three passages after you pause or finish. A mistake in measure 5 can give you a loop from 4 through 6 so you can practice entering and leaving the measure. Overlapping passages combine. The most mistakes come first. Numbers follow playback order, including repeats. Open **Breakdown** to check the written measures and visits.

Choose a passage to cue it, then press **Play** when ready. The mode and current tempo stay the same. Choosing a suggestion ends active Speed Trainer progression. You can adjust the temporary range without losing your saved loop. In **Loop**, choose **Save this loop** to keep the new selection or **Return to previous loop** to undo it. Reopening the score also discards temporary changes.

New History entries can reopen suggestions when the original score and same set of practice tracks are loaded. Older entries remain summaries.

Choose a measure or adjust a loop to try again. **Previous results** keeps the last breakdown visible while you prepare. Your next attempt starts with a fresh grade. Playing again, clearing the attempt, switching scores or changing practice modes clears the previous breakdown. On smaller screens, **Practice** also shows your mode, tempo and loop.

You may play or skip written grace notes. For a marked trill, play the main pitch once. You can alternate with its indicated neighbor without penalty during the trill. Wait allows a brief finish after advancing. If the next chord needs that pitch, it counts toward the chord. Ordinary notes, including fast passages in MIDI files, still count when the file has no ornament marking.

Some scores include hidden playback notes to reproduce the sound of a rolled chord or an extra voice. You can play or skip those pitches in the selected part without penalty. In Realtime, play them near their written onset. In Wait, play them with their chord or between the two printed attacks where they occur. The printed notes still count. Changing which tracks or staves you display keeps your practice targets the same.

When a MusicXML tie continues in a different voice on the same staff, both modes can recognize the continuation even when it appears earlier in the file. Play the new pitches in that chord. The built-in player may still sound the held pitch again.

### Realtime

**Listen only** plays the score without grading, even with a MIDI device connected. Changing this option pauses playback and clears the current results. It turns off when you switch to Wait or load another score.

The score moves at the selected tempo. Realtime gives you the current written note or chord span to play the required pitches, up to the next required attack or the written end/rest, whichever comes first. Pitches can also arrive up to 120 ms early for the immediately upcoming target. If both targets need the same pitch, an unfinished current target usually gets it first. **Group notes from the same strum** can recognize a separate new stroke close to a repeated beat. See [Chords & strums](#chords--strums) for muted beats. Missed notes turn red on the score only after their opportunity closes and still affect your result.

Chord tones can arrive separately anywhere within that span; they do not need to fit a tight strum window. Repeated notes still need fresh attacks, except for the existing held-note tolerance described below. Wrong pitches still count as mistakes. Slow down in Tempo and work on a smaller Loop if needed.

### Wait

The app waits for the required pitches. The two optional X settings can let you move on with one recorded miss. Score accompaniment stays paused. Select **Wait for Me** to see **Wait chords** in Practice.

- **One at a time** collects the required notes without a time limit. This is the default.
- **Together** shows the chord window (200 ms on first use). Play the required attacks within that time. Switching back to **One at a time** hides the window and remembers the duration.

**Allow notes to keep ringing on repeated chords** sets how many notes can carry over when you strum the same chord again. Check the box and choose One through Five, or uncheck it to require every note again. Two is the initial choice. The examples under ⓘ update to show how many notes to strike again on four-note and six-note chords. See [Chords & strums](#chords--strums).

In Wait mode, **Two** allows a third verified ringing tone when the repeated chord leads directly into a written muted strum (X). The X still needs its own fresh attack for credit.

With **Count ringing notes before X**, Wait can move on when MIDI reports one new note and two still ringing in a repeated four-note chord before a mute. With grouping on, Poly and Hex also accept two new notes and one still ringing, or three new notes. Strike the new notes together and keep them sounding through the chord window. Wait gives the fourth pitch its full window and marks it missed if it never arrives and isn't ringing. Choose at least Two held notes to use this option. Give X its own stroke.

Written muted **X** beats need a fresh MIDI attack for credit. If MIDI misses the stroke, [Keep going after a missed X](#chords--strums) can help Wait follow a repeated chord. In mixed chords, pitched notes remain required.

### Slides, hammer-ons and pull-offs

In **Wait for Me** and **Realtime**, both Poly and Hex can follow a held note to the next pitch of a marked slide, hammer-on or pull-off. For example, pick fret 5 on the B string and slide to fret 7. If your converter sends pitch changes, the trainer can credit fret 7 without another pick.

**If the converter sends separate notes**, a written slide from 5 to 7 can arrive as 5 → 6 → 7. Fret 6 earns no credit or penalty. You still need fret 7. This also works going down, in Standard or [slide guitar](#slide-guitar), even with **Ignore bends** or the gauge off. Each passing note must move closer to the written destination on the same channel.

**For a written hammer-on or pull-off**, aim directly for the destination. In 5h7p5 the trainer expects 5 → 7 → 5. Fret 6 gets normal grading. If the converter reports the same landing first as a pitch change and immediately afterward as a MIDI note, the trainer can count it once. A repeated 5 written after the pull-off still needs its own attack.

**Poly timing** allows the new note to start up to **15 ms** before the previous note ends on a written slide, bend, hammer-on or pull-off. Keep to one sounding string on the channel. Longer overlaps and additional ringing notes use normal grading. When the previous note ends first, slides and bends allow up to 60 ms between connected notes. Realtime keeps the original start time. This works with every MIDI tolerance preset and with **Ignore bends**. Hex can replace a note directly on its string channel.

- Under **Settings → Pitch-bend range**, match the device, for example **±12 semitones**. **Ignore bends** disables this way of following the pitch. Your [bend accuracy](#bends-pre-bends-whammy-and-vibrato) stays a separate choice.
- Play the first pitch correctly. Keep it sounding until the second pitch arrives. In Poly, mute other strings before you start. A pitch-bend message on a shared channel cannot tell the trainer which of two ringing notes moved. In Realtime, reach the second pitch in its usual timing window.
- The score must link consecutive single notes on one string. A plain slur, a slide-out with no landing note, a tie, a chord or a bend marking alone won't trigger this. Very fast pitch changes in the first 60 ms can still require a new note. The trainer can group a new note with the same pitch change if it arrives within 60 ms of reaching the destination. A correct result confirms the pitch regardless of fingering.

If Wait stalls, check that the score includes the link and the device sends pitch changes or a new note. Use **Settings → Record MIDI & feedback** to save a short report. A pitch change marked `legato` earned the second note. An `ignored-slide-intermediate` entry shows a passing fret. An `ignored-legato-retrigger` entry means the landing already counted. Search the full report for `polyOverlap` to see whether a brief overlap was confirmed and how many milliseconds elapsed before the decision.

### Slide guitar

Open **Practice → MIDI tolerance → Bend and slide grading**. Check **Slide guitar** to practice bottleneck playing. The first time you turn it on, the dropdown starts at **Balanced**. After that it remembers your last choice. This applies across songs in Hex and Poly, Wait and Realtime. Switching it pauses practice and clears the current results. Changing presets or Bend accuracy leaves your slide choices alone.

| Setting | What counts |
| --- | --- |
| **Slide guitar** unchecked (default) | Keep the usual fretted-note rules, including marked slides. |
| **Precise** | Within 15 cents above or below the target. |
| **Balanced** | Within 25 cents above or below the target. |
| **Forgiving** | Within 40 cents above or below the target. |

A semitone is 100 cents. For example, an F♯ that reads 20 cents flat is inside Balanced and Forgiving. In Precise, move a little higher.

- **Single notes** — Pick on pitch or approach from either direction. Reach the target within 200 ms of the pick, even when the score has no slide marking. Give each new unlinked note its own pick.
- **Marked slides** — Keep the first note ringing and glide through the intermediate frets. You can follow several consecutive written slides on one pick. The 200 ms limit applies to the initial approach. In Wait, take your time reaching each linked note. In Realtime, arrive during its playing window. The arrival time determines the timing result.
- **Hold briefly** — Stay inside the band for 40 ms, less on fast notes. This helps distinguish a landing from a passing pitch. Once you earn the note, vibrato won't take the credit away.
- **Live feedback** — The line is the target, the green band is your slide guitar tolerance and the dot follows your MIDI pitch. Follow **Move higher** or **Move lower** toward the line. [Show slide gauge](#when-the-gauges-appear) changes which notes show feedback without affecting the score.

Match **Settings → Pitch-bend range** to your converter for slide guitar intonation and hold checks. With a range selected, the trainer can also group a quick run of separate notes toward an unmarked target. Two separate picks alone do not establish an unmarked slide. **Ignore bends** skips the intonation and hold checks. Passing frets on a written slide still count as part of the movement. In Poly, mute other strings on the same channel.

Chords, written bends, hammer-ons and pull-offs keep their own grading. Uncheck **Slide guitar** for ordinary fretted playing.

### When the gauges appear

Open **Practice → MIDI tolerance → Bend and slide gauges**. To see marked slides while playing normally, leave **Slide guitar** unchecked under grading. Check **Show slide gauge** and select **Written slides only**. You can change the gauge during a song without pausing or resetting your score.

| Show slide gauge | When it appears |
| --- | --- |
| **Written slides only** | A marked slide connects two pitches. This is the Standard default. |
| **All eligible notes** | Single notes suitable for pitch tracking, including written slides. This is the default for Precise, Balanced and Forgiving slide guitar. |
| Unchecked | Hide the slide gauge. Bend feedback stays independent. |

Standard remembers its own choice. The three slide guitar tolerances share a second saved choice. Both apply to Hex and Poly in Wait and Realtime. **Show bend gauge** saves separately and starts on. The two gauges share a single display. If a chord combines a bend and a slide, you may see no preview or only one live reading.

Select either end of a written slide or let playback reach it. The gauge shows both pitches **before you pick**, for example **E4 → F♯4**. The line marks the destination. The dot moves toward it as you slide up or down. A slide into or out of an unspecified pitch has no pair of written pitches to display. If Wait advances while you are bending, the gauge keeps following the held note.

Under **Practice → MIDI tolerance → Bend and slide gauges**, **Gauge position** starts at **Near active measure** for both gauges. In notation and marked PDFs, look below the measure, under the TAB if shown. If space is tight, the trainer tries above the measure, then over the next measure on the same line, then the previous one. It falls back to the upper left if none fit or the measure is unavailable. In split view it tries notation first. Choose **Upper left** or **Bottom center** for a fixed position if the gauge covers printed directions or other music.

The indented **Gauge position** and **Gauge background** settings apply to both gauges. They stay visible in gray when both gauges are off. Turn on either gauge to adjust them. Try **50%** for more visible music, **75%** (default) for a balance or **100%** for a solid background. These choices save in this browser. Hiding a gauge or changing its background preserves the grade.

**To try it without a guitar**, check **Slide guitar** and select **Balanced**. Check **Show slide gauge** and select **All eligible notes**. Open the *First notes* demo and look under the first measure before pressing Play. Use **Realtime → Listen only** to watch the targets during playback without recording misses.

The target stays available with **MIDI offline**. During practice, both gauges follow individual MIDI notes even with **Settings → Pitch-bend range → Ignore bends** selected. For example, if a B-string slide from fret 5 to 7 sends three notes, the dot steps from E4 through F4 to F♯4. **Target note received** means the MIDI note matches the destination. Separate notes alone cannot show how sharp or flat you are between frets.

If the dot stays on the first note, the converter may be reporting the rest of the movement through pitch-bend messages. Match the range to the converter to see those changes too. A new MIDI note resets the dot to that note. Gauge movement alone never earns credit or suppresses a wrong note.

![Slide target below the first measure of the First notes PDF before playing a note](images/pitch-gauge-preview.png)

Showing a target never awards credit or moves Wait forward. To check whether your MIDI input sends fine pitch changes without loading a score, see [pitch resolution](MIDI-INPUTS.md#check-live-pitch-without-a-song).

### Bends, pre-bends, whammy and vibrato

Choose **Practice → MIDI tolerance → Bend and slide grading → Bend accuracy**. The same choice applies to Hex and Poly in Wait and Realtime. Changing accuracy pauses practice and clears the current results. Switching MIDI presets leaves both bend controls alone.

| Bend accuracy | What counts for a written C to D bend |
| --- | --- |
| **Forgiving** (default) | C, C♯, D or any pitch between C and D counts immediately. |
| **Moderate** | Start on C and bend at least halfway to D, reaching C♯ or higher. |
| **Accurate** | Start on C and reach D within 25 cents, a quarter of a semitone. Fine bends use a smaller margin. |
| **Written note only** | Pick the written base pitch, C. This restores the old checkbox’s off setting. |

In **Moderate** and **Accurate**, keep the same note ringing. For a pre-bend that releases, start high and come down. For a bend and release, go up and then back down. Moderate checks at least half the movement in each direction. Accurate checks each written destination in order. A held pre-bend needs just its starting pitch. The trainer follows written whammy changes too. It checks pitch and order, without judging the shape or speed of your hand movement.

**Wait** gives you time to finish. If you let go early, pick again. In **Realtime**, pick on time and finish before the written note ends, including any tie. The timing result uses your original pick.

**Show bend gauge** starts on. The dot follows your pitch and the line marks the current goal. The readout tells you how far to raise or lower the note. There are 100 cents in a semitone. The gauge can keep following a Forgiving bend after the score advances. Hide it at any time without changing your score.

For movement tracking, match **Settings → Pitch-bend range** to your converter. Use one sounding note per channel. If the device sends only fresh notes, choose **Forgiving**. If you see **Range credit**, the trainer could check the pitch but could not verify movement. This happens for chords, overlapping voices at the start, a bend cut short by a loop or a range setting that cannot track the bend, including **Ignore bends**. Each chord tone still needs its own credit. A fine bend halfway from C to C♯ does not admit C♯ as a starting note.

Vibrato alone keeps the original pitch requirement. Moving through a bend or vibrato cannot earn the next note. If the converter reports a written bend and release as 5 → 6 → 7 → 6 → 5, the trainer can group the connected notes within the written range with the original bend. This earns one credit with **Forgiving**, even with **Ignore bends** selected. Look for `ignored-bend-continuation` in the MIDI report. Very quick separate notes can look similar, especially in Poly.

### Reading the feedback

Enable **Display → Highlight current measure** for a light blue background behind the beat cursor in notation and TAB. It starts off and stays saved across scores. For the printed PDF, use the independent switches under **Scores → PDF**.

- The light-blue score cursor shows the current beat.
- Staff feedback uses green for correct notes and red for mistakes. In Wait and Realtime, green stays near the cursor. Red noteheads and tab mistakes stay visible through the following measure. Pause or finish the song to review the whole attempt.
- Tab shows green correct frets on the active target and red errors. Original written frets remain intact; incorrect fret numbers appear beside them where supported.
- The fretboard uses blue targets, green correct notes and red mistakes. Missed notes stay blue until the target moves on, so watching a Realtime playthrough does not flash unplayed targets red. Misses still appear on the score and count in your results. Incorrect notes you play keep their red rings until release. Optional upcoming-note views use gold outlines; earlier positions in the bar are faint.

Accepted notes still ringing from an earlier target stop drawing extra fretboard rings after you advance, including tones replayed while completing a Wait chord; they do not become mistakes. Genuine wrong-note rings remain visible, and fresh notes played while paused appear in neutral purple.

Expand **Practice → Visual feedback** to adjust **Staff feedback**, **Tab highlights**, **Incorrect fret numbers** and **Estimate incorrect frets (Poly)**. All four start on and are saved independently. The estimate option appears in Poly. It needs incorrect fret numbers enabled and one unambiguous remaining written note. The position is a suggestion because Poly cannot detect your fingering.

Hiding feedback leaves grading and Wait progression unchanged. If a correctly played note appears wrong or goes unrecognized, check your MIDI setup and **Practice → MIDI tolerance**.

## Settings and other menus

The folder opens **Scores**. The blue triangle starts or resumes practice. The button beside it resets your attempt to the beginning of the score or loop. **View** appears when a companion PDF is available.

Hover over an icon to see its name. The metronome opens **Tempo**, the arrows open **Loop**, the speaker opens **Audio**, the monitor opens **Display**, the clapperboard opens **Media Sync** and the question mark opens **Help & Guide**. On smaller screens, look under **⋯ More** for any missing tools. The folder still opens Scores when its label disappears.

## Practice and MIDI input tolerance

In **Practice**, choose a **Main track**. For separate treble and bass tracks, open **Parts** and check the other part. The control appears when the score has another pitched part and shows the total when you select extra parts. One piano track containing both staves includes both automatically.

Wait and Realtime grade the selected parts together. Play shared pitches once when they start together. Changing parts pauses practice and starts a new attempt. Choosing a different main track clears the extra choices. This browser remembers the selection by score file. The keyboard follows all selected parts. The fretboard, fingering tools and recording alignment use the main track. Fret range filtering and incorrect fret numbers resume when you return to a single track.

**Audio → Play practice tracks** controls the selected parts. **Play backing tracks** controls the rest. Parts sharing a MIDI channel still share its mixer controls.

The **MIDI tolerance** row shows the current preset or **Custom**. Choose **Presets…** to compare settings without expanding the individual controls. Click **Apply** under a preset to switch. **Changing presets pauses practice and clears the current results.** Opening the comparison or choosing a preset that already matches leaves your attempt alone.

Hover over ⓘ or focus it with Tab for an explanation in either view. Click or tap to keep it open. Press Escape or select ⓘ again to dismiss it. Gray rows still offer help. Presets skip those rows when you apply them.

To keep your own settings, open **Presets…** and choose **Save current…**. Enter a new name and select **Save**. Only settings available in the current mode are saved. When brief-note filtering is on, its duration is included for use with the selected input. The preset leaves your input selection, latency, bend and slide choices alone.

Choose a name in **My presets** to preview the **Saved** column. A dash means the setting will stay as it is. Select **Apply** under **Saved** to use it. Adjusting a control leaves the saved copy and all built-in presets intact. To remove a saved copy, select its name, choose **Delete…** and confirm. Your active settings stay in place.

Named presets live in this browser profile at this site address. Library backups exclude them. Clearing site data removes them. Older presets leave new options unchanged.

| Preset | Good for | Pitch settling | Held notes | Extra chord strings | X options in Wait | Written fret range |
| --- | --- | --- | --- | --- | --- | --- |
| **General** | Mixed playing and fingerstyle | 65 ms | Two | Skipped strings only | Off | Off |
| **Chords** | Rhythm guitar, jazz comping and muted strums | 80 ms | Four | All unwritten strings | On | On in Hex |
| **Soloing** | Melodies, scales and strict chord drills | 65 ms | Off | Off | Off | Off |

With a MIDI input selected, **Apply** under **Chords** turns on **Ignore brief off-target notes** at **50 ms** for that input in both Wait and Realtime. A quick mistake can disappear along with a tracking glitch. **General** and **Soloing** turn the filter off and keep its duration. If you applied Chords while offline, select your input and apply Chords again to set the filter.

All three turn on **Group notes from the same strum** and leave the bend and slide settings unchanged. In Hex they filter confirmed tracking spikes and turn off **Forgive quick wrong-fret retriggers**.

The highlighted column matches the available settings. Applying a preset in Poly skips Hex controls and turns off fret filtering. Realtime leaves the three Wait-only X options alone. In Poly Realtime, Chords allows a little longer for pitch to settle than General. With several practice tracks selected, the unavailable fret-range setting stays unchanged.

Fishman and TriplePlay inputs in Hex Wait start with the Chords practice settings. Other setups start with General. The browser remembers these two sets of practice choices separately. The brief filter belongs to the MIDI input and starts off with 30 ms selected. Changing modes preserves that filter. You may see **Custom** if your filter or previously saved choices differ from the preset. The pitch-bend range starts at ±12 semitones. Match the converter’s actual range, including ±48 for outputs that use it. [Choose a device setup](MIDI-INPUTS.md#choose-a-setup-for-your-playing)

Expand **MIDI tolerance** for chord settings. Scroll to **MIDI tracking** for pitch and noise filters, then **Bend and slide grading** for playing rules and **Bend and slide gauges** for visual feedback. Check a box to enable a tolerance. Unchecking it keeps the selected value visible in gray for next time. Switching modes grays out unavailable settings and keeps your choices for next time.

### Chords & strums

Start with **Chords**. Under **Allow notes to keep ringing on repeated chords**, the preset selects **Four notes**. Green marks can appear separately as MIDI reports each string. On a four-note repeat, Three, Four and Five all let one fresh note complete the chord if the other three are still ringing. Every beat still needs a new stroke.

On a **six-note chord**, Three needs at least three new notes, Four needs two and Five needs one. Try Four first for full strums. Five can accept a single picked note if the other five are still ringing. If more notes need to carry over than your limit allows, the trainer waits for more new notes. In Realtime, those unconfirmed notes turn red when the beat ends.

**Group notes from the same strum** lets you strum without stopping each string first. You still need a new attack. For example, on a repeated Am7 with Three held notes, a fresh G can complete the chord if A, C and E are still active. If E has ended, Realtime can count A, C and G and leave E missing. A later pluck in the same stroke can replace a ringing note once without an extra penalty. Turn this option off for deliberately spread chords or if the trainer groups two quick picks. Uncheck **Allow notes to keep ringing on repeated chords** to require a new attack on every pitch.

**Quick repeats in Wait for Me.** A pickup can report several notes twice during one strum. With grouping and ringing on, Wait checks for that pattern on repeated chords of three or more notes. If one pitch repeats within 30 ms, another returning within 40 ms can belong to the same stroke. Those notes still count individually. They cannot complete the next chord using ringing notes alone. Single notes and fully picked chords count immediately. For very fast partial repeats, compare the passage with grouping off.

**Poly repeats in Wait and Realtime.** With grouping and ringing enabled, an extra pitch during a repeated chord of four or more notes can count as an error while the other verified ringing pitches keep their credit. A pitch one fret away from a missing note blocks ringing credit for that note. If the next strum starts less than 100 ms after a fresh note of the previous chord, you need fresh attacks for the repeat. This keeps a late string from completing a second chord. Fully played chords can still register immediately.

**Extra strings in Poly.** With grouping on, the trainer estimates brushes on four- and five-note chords in six-string TAB. At least two fresh chord notes must arrive within 60 ms of the extra pitch. That pitch must fit one unused string near the written shape or on an open string. If one chord pitch is missing, the extra note must also end within 80 ms. The missing pitch stays uncredited. An intentional extra note can sound the same as a brush to MIDI. Choose **Skipped strings only** to check outer strings too, or switch off **Ignore extra chord strings** for stricter practice. Turning off grouping grays out this control in Poly and keeps your selection.

**Wait for Me → One at a time** can confirm a compact repeated chord of four or more notes after 90 ms with grouping on and at least Two held notes allowed. It checks every required pitch and briefly keeps late strings with the completed stroke. A full set of fresh notes still advances immediately. You still have unlimited time to pick missing notes. **Together** keeps your chosen window.

If **Wait for Me** jumps two chords on one strum, leave **Group notes from the same strum** and **Filter tracking spikes and retriggers** on. In both Wait modes, a Hex pickup can report the last string twice after a small pitch wobble. When the trainer confirms a duplicate, it keeps that note with the chord you just finished. This also works when **Ignore brief off-target notes** already filtered out a split-second neighboring pitch between the two signals.

**Am7 → X → Am7** is an example of the same chord returning after a mute. In Hex with grouping on, play the X and then strum Am7 again. If the pickup still reports the same pitches on the same strings, they can count up to your held-note limit. This works in Wait and Realtime. A string that stops needs to sound again. A different chord after X needs its own notes. Poly cannot verify individual strings across X.

With **Hex** and grouping on, small pitch fluctuations on a held chord note can keep its credit in both modes. Releasing the string or bending it into another pitch ends that support.

**When only extra strings register in Hex.** Sometimes you strum Am7 again and the pickup reports new attacks only on strings outside the written chord. With grouping on, **Three notes** or more and **All unwritten strings**, the trainer can recognize one repeat if you just played the full chord and every pitch is still ringing on its original string. This cannot bridge an X or count two repeats in a row.

- **Wait, One at a time** can recognize two separated extra strings struck together. In an evenly spaced **X → full chord → same four-note chord** pattern, a short sound on the skipped string alone can also signal the repeat. Wait follows your playing speed. The X must register on multiple strings, and the same skipped string must have sounded clearly at the same pitch in the full chord. All four chord pitches must still be ringing.
- With **Filter tracking spikes and retriggers** on, Wait can group two faint signals from one outer string when a strong skipped string also repeats in time. Two clean, evenly spaced full chords can establish the rhythm in this case. **Together** still needs a fresh chord note.
- **Realtime** checks the rhythm against the score. A strong strike on a skipped string can mark the beat when the same string sounded briefly at that pitch in the previous strum. For four ringing pitches, a strong previous strum can also support a softer signal or a one-fret wobble on that skipped string. A played multi-string X before the full chord can help confirm a soft signal too. The skipped string supplies timing only. The written chord pitches must still match.
- **Partial credit in Realtime** is possible if two extra strings sound clearly together and all four chord notes were ringing when the stroke began. If one or two stop in the first 20 ms before the second attack, only the pitches that keep ringing can earn credit. A brush on one string alone cannot earn this partial credit.
- An accidental brush can sound the same to MIDI. Select **Skipped strings only** to require a new chord note while still forgiving extra strings inside the chord.

In **Realtime** with grouping on and at least Two held notes allowed, a missed repeat can still leave notes ringing for the next strum of the same chord. The missed beat stays missed. In Poly, a late note closer to the missed stroke can earn its own pitch without filling the next chord. For grouped chords of four or more notes, small pitch fluctuations under 25 cents can keep ringing credit in Poly. Match the trainer’s pitch-bend range to the converter.

In Hex, if one required string sends a wrong pitch and then the right one in the same strum, the other verified ringing strings can keep their credit. The extra pitch can still count as an error. With **Incorrect fret numbers** on, look beside the credited fret for the earlier mistake.

In **Wait for Me** with Hex strum grouping and **Filter tracking spikes and retriggers** on, a brief return of the same bass note can stay with the chord you just finished while the other strings ring. Give the next X its own stroke. If an intentional fast bass-only rake gets absorbed, compare with the filter off.

**Realtime** can recognize a separate muted **X** up to 60 ms early after a completed chord when at least 100 ms separates the attacks. One missed rake can turn several Xs red but counts as one miss. Releasing strings alone cannot confirm a rake. In grouped Hex, the next chord can start slightly early even if its first unwritten string overlaps the end of the X. The last ringing string from the X must release and sound its written pitch again within that new stroke. In Hex, a string left out of one chord can start the next chord early when its pitch matches.

- **Ignore extra chord strings** covers gaps between written strings with **Skipped strings only**. **All unwritten strings** also covers outer strings. Hex uses the string channel. Poly uses the estimate described above. Neither supplies a missing pitch.
- **Count ringing notes before X** can give partial credit for a repeated chord just before a mute in Wait. Choose at least Two held notes to enable it.
- **Keep going after a missed X** helps when MIDI goes silent on a muted stroke. Play the same four- to six-note chord twice, mute, then play the chord again, all evenly spaced. If every pitch stops together on the muted beat and the full chord returns on time, Wait marks X missed once and grades that chord. Stopping alone never advances the score. Only a possible recovery gets a 100 ms check to distinguish a short rake from a ringing chord. A late rake that sounds exactly like a sustained chord can still fool it. Turn this off for strict practice or if you often pause before X. It applies to standard fretted playing.
- **Allow one missing note after X** applies to the first chord after a written muted strum in Wait. Play the whole chord. If MIDI hears all but one of its pitches in that strum, Wait can move on with partial credit. It needs at least three different correct pitches, so 3 of 4, 4 of 5 and 5 of 6 qualify. A counted wrong note blocks partial credit. The missing note counts as missed. All three X options work in Hex and Poly Wait and save independently in this browser. **Chords** turns them on. **General** and **Soloing** turn them off. Older profiles keep the new recovery option off until you enable it or apply Chords in Wait.

### MIDI tracking

**Allow held notes to settle into pitch** helps when a held note briefly registers one fret low or high. For example, you play fret 5 on low E and MIDI reports G♯, then A after 62 ms. With **65 ms** or **80 ms**, the trainer credits the original pick without flashing a wrong fret. A correct first pitch counts immediately. Wait for Me advances when the note resolves. Realtime uses the timing of your pick.

- Choose **40 ms** for a shorter wait, **65 ms** for general playing, **80 ms** for chords or **100 ms** for a slow tracker. Longer waits can hide quick playing mistakes. Uncheck **Allow held notes to settle into pitch** to disable early pitch correction. Written bend ranges and marked slides have separate rules.
- Match **Settings → Pitch-bend range** to the converter. **Ignore bends** prevents pitch settling. In Poly, the moving pitch must be alone on its MIDI channel from the pick through the correction. If two strings ring on that channel, a shared pitch change can't identify which one moved.
- A released wrong note still counts unless another filter forgives it. A separate pick is graded normally. A MIDI report shows a provisional pitch as `pending-off-target` and a successful correction as `pitch-corrected`.

**Forgive quick wrong-fret retriggers (Hex)** handles two separate notes on the same string during a chord. For example, MIDI reports fret 4 for 15 ms, ends it, then starts the intended fret 5 at 20 ms. The first note must last at most 20 ms. The correct note must start within 10 ms of the release and 25 ms of the first note, with at least 40% higher MIDI velocity. This fixed limit is independent of the pitch settling dropdown. The option starts off because a real slip can look the same.

Other MIDI tracking options handle different messages.

- **Filter tracking spikes and retriggers (Hex)** filters false starts and rapid retriggers. One pick can send two signals on one string. This switch checks for that automatically. If the same string reports a chord tone again more strongly within 45 ms, the trainer checks the release and other strings before treating it as one pick. Usually the first note can last up to 30 ms with grouping on or 20 ms with it off. A very soft bass start can last longer within the same 45 ms if two other chord tones confirm it. A brief pulse on a skipped string can also help confirm a bass retrigger when the other pitches are still ringing. Two maximum-strength messages can qualify with grouping on if the first lasts at most 15 ms and the gap is at most 10 ms. Turn this off if you want to count an intentional extra pick that fits this pattern.
- **Bass tracking in Realtime** uses the same Hex spike filter with grouping on. A bass string can briefly report an upper chord pitch as the bass starts. If the two messages overlap on that string and the high pitch ends almost immediately, the bass counts once. The upper pitch needs a separate attack or verified ringing note. A bass pitch that returns as a brief one-fret error clears can keep ringing without starting the next chord by itself. Poly cannot distinguish that overlap from two real notes on different strings.
- **Ignore brief off-target notes** forgives wrong notes shorter than your chosen duration, including real brief mistakes. Select a MIDI input, turn on this filter and choose a duration beside the checkbox from 5 to 100 ms in 5 ms steps. Previously saved durations between steps still appear when loaded. At 50 ms a wrong note lasting 40 ms is forgiven. The retrigger switch works independently. In both Poly and Hex, Realtime rechecks ringing notes as soon as the error clears, within the original time limit.

If a strum looks wrong, use **Settings → Record MIDI & feedback** and save the report. The first lines compare the attacks the browser delivered with the number logged before grading. A held duplicate is an attack on a key that's already down. The timing figures measure browser delivery and processing. They cannot tell how long the pickup took to detect a note or whether it detected every pick. Search for `timedFromRake` to find repeats confirmed using the rhythm after X.

If playback hiccups during Realtime practice with the built-in synth, look for **Synth timing gaps or jumps** near the top of the saved report. A gap means the trainer waited longer than usual for playback updates. A large **playback shortfall** means the score advanced less than the elapsed time. Repeat the passage with the same MIDI settings and a different audio output to compare. Leave **MIDI input latency** alone for an occasional hitch. That setting shifts every attack.

### Written notes

- **Ignore notes outside written fret range** filters notes more than five frets outside the written shape. Open strings still count. The app cannot tell where your hand is.
- [**Slide guitar**](#slide-guitar) lets you practice bottleneck intonation on single notes. [**Slide gauge**](#when-the-gauges-appear) also works in Standard.
- [**Bend accuracy** and **Show bend gauge**](#bends-pre-bends-whammy-and-vibrato) apply across presets, devices and practice modes.

### Fine-tuning

For quiet fingerpicking or fast melodies, keep brief filtering off initially. Soft notes can be intentional. If squeaks or short extra notes cause distracting errors, try **Ignore brief off-target notes** at **30 ms** in either Hex or Poly. It checks the duration of wrong notes and lets correct notes count immediately, even when played softly. It can hide a real quick mistake. For strict chord drills, turn off held notes, extra-string forgiveness, written-range filtering and all three X options.

For a more forgiving custom Hex setup, try Two held notes, Skipped strings only, tracking-spike filtering on, written-range filtering on, and brief off-target filtering on at 60 ms. This can also hide real wrong notes shorter than 60 ms. Brief filtering and duration save separately for each MIDI input. Changing a tolerance option pauses practice and clears results. If MIDI notes consistently arrive late in Realtime, adjust **Settings → MIDI input latency (ms) · Realtime only** for the selected device. Start at 0 ms. Changing this setting clears Realtime results.

## Tempo and Loop

With Loop off, you can prepare the beginning and ending measures without interrupting the take. **Enable Loop** applies the range and starts a fresh attempt. Dragging on the score still enables a loop immediately.

With Loop on, drag a slider to preview new measure numbers while the current loop keeps playing. Release it to apply the new range once. The arrow keys and step buttons still adjust the loop immediately.

Use **Tempo** to adjust playback speed or beats per minute (BPM). At 80% speed, a 120 BPM passage plays at 96 BPM. In Realtime the number follows written tempo changes. In Wait it shows the independent metronome pulse. Changing playback speed pauses practice and resets results.

The status button keeps the BPM visible while paused and while looping. **Loop** shows the active measure range. On smaller screens, a ↻ beside the mode indicates an active loop. Open **More → Loop** to check or change the range.

Use **Tempo → Click volume** to balance the metronome against the guitar. Realtime boosts the click to suit each synth sound bank. Start around 50% and adjust while playing. **Synth master volume** affects both the music and the synth click. Click volume also adjusts the count-in even when the metronome is off.

With **Recording** selected in Realtime, the metronome follows your sync points. It stays quiet during sync editing and outside the mapped music, including marked spoken breaks. **Audio → Synced media volume** affects both the click and the count-in. You can turn the synth volume all the way down and still hear them.

In **Tempo → Count-in**, choose **Play** for a fresh start, including after Reset or a jump to a new position. Choose **Resume** for continuing after Pause. Both start on. To count in only at the beginning, leave **Play** checked and uncheck **Resume**. An older saved Play and Resume choice initially applies to both switches.

In Realtime, **After recording breaks** adds a count before the first notes after a mapped intro or gap. The recording pauses on the downbeat and continues after the clicks. Starting directly on that downbeat gives at most one count. This option starts on. Turn it off to keep the recording playing through breaks.

**Loop** remembers the last range and whether you left it on for each score. The measure numbers follow playback order, so you can return to the second pass through a repeat. Renaming a file or opening an identical copy keeps the selection. A different score gets its own loop.

Reopening an enabled loop brings its start into view and waits for Play, even with Auto-scroll off. Turn Loop off to play the whole song and keep the range for later. Use **Loop → Loop Count-in** to hear a bar before each repeat. It starts off and works independently of Play and Resume. All four count-in choices are remembered across songs. Speed Trainer resets when a score loads.

**Loop → Speed Trainer** gradually increases the tempo of a Realtime synth loop. Enable Loop, open Speed Trainer, set your speeds, choose **Enable speed training**, then press **Play**. The defaults play two full loops at 60%, two at 65%, and so on up to 100%. Playback continues at the target. **Loop Count-in** uses the upcoming pass’s tempo. Pause keeps your progress. Reset or changing the loop restarts training at the starting speed. End speed training to keep practicing at the current speed. Choosing a new tempo, switching modes or recordings, opening Media Sync, or disabling the loop ends training. In Wait, set the click speed in **Tempo**.

The menus keep controls compact; this guide provides the detailed explanations. Input errors appear when needed. Scores actions share one row on wider screens and wrap on smaller screens.

## Display and the fretboard

When a track has playable pitches but no usable fretboard positions, choose **Show keyboard instead** in the instrument panel. This switches the display for the current track only. Playback and grading continue. Changing tracks or loading another score brings back your saved view. If an attached Guitar Pro part or TAB PDF supplies matching positions, the fretboard can show those instead.

To make the keyboard your usual view, open the **gear on the instrument panel** and choose **Instrument → Keyboard**. If the temporary keyboard is already visible, choose **Make default**. Use **Instrument → Fretboard** to switch back. The browser remembers the choice you make in this menu.

Use **×** on the instrument panel to give the score more room. Choose **Show fretboard** or **Show keyboard** at the bottom right of the score to bring the panel back with the same settings. The shortcut stays hidden while you mark PDF measures or edit recording sync. You can also switch the panel on or off under **Display → Show fretboard or keyboard**.

All 88 keys from A0 to C8 fill the panel width. The beat arrows, settings gear, resize handle and **×** sit above the keys. The keyboard shows practice pitches from all selected tracks with blue outlines, correct pitches with green checks, and wrong attacks with red crosses. Purple dots show held input without a grade. Note names appear on marked keys or together along the bottom on narrow screens.

Choose **Display → Appearance** for **Light** (the default white page), **Soft Light** (a very light gray page) or **Dark** (soft-white notation on charcoal). Your choice returns across visits and score loads. After updating the app, reload the browser to load the latest appearance styles; the local launcher can keep running. Practice feedback keeps the same meanings in each appearance. Printing and Save as PDF use black notation on white regardless of your screen choice.

For more room to read, turn on **Display → Hide toolbar during playback**. It starts off and is saved separately from **Full screen on Play**. During count-in, Realtime, Wait or Listen playback, tap the blue **Pause** button beside fullscreen to pause and bring the toolbar back. The toolbar also returns when the piece finishes. It stays visible in the Media Sync editor.

Display controls zoom, measure highlighting, auto-scroll, full screen on Play, chord diagrams, visible tracks and the instrument panel. Under **Visible tracks**, choose **Practice tracks only**, **All tracks**, or **Custom**. Every practice track stays visible. In **Custom**, practice tracks are checked and locked. Show or hide the other tracks without changing grading or audio. For example, when practicing piano you can show or hide the violin. If you practice both, both stay visible.

The app remembers your viewing mode and custom choices for each song in this browser and website address, even if you rename the same file. An edited or different file is treated as another song. These choices are display preferences and are not included in library backups. Changing your practice track does not change a saved Custom selection.

Some scores put all chord diagrams in a separate **Chords** track. Showing it alongside your guitar displays its own staff; it does not move diagrams onto the guitar staff. Use **Chord diagrams → Above Chord** or **Top of Score** for the existing placement choices. Friendly names such as Chords and Strumming are shown without provider markers; your original downloaded file stays unchanged.

**Score display** offers Score Default, Notation + Tab, Tab Only and Notation Only. Score Default follows the file’s choice of notation and tab. A guitar tab score can also show notation using its written pitches and rhythms. Tracks without usable string/fret information keep notation instead of showing empty or guessed tab.

**Display → Layout & spacing → Score layout** controls how measures wrap in notation and tab. The browser remembers your choice across scores and visits.

- **Fit to window** (default) fits as many measures on each line as the available width allows.
- **Single line** puts the whole score on one horizontal row. With **Auto-scroll during playback** on, the view stays still while the cursor moves through the measure. When playback enters a measure that reaches the edge of the view or falls outside it, the row scrolls to that measure. Turn Auto-scroll off to scroll sideways yourself.
- **Book mode (use score line breaks)** keeps the score’s measures grouped by line. Short lines can stretch to fill the available width, and wide lines can scroll sideways. Scores without saved line breaks use Fit to window.

**Display → Layout & spacing → Note spacing** adjusts horizontal spacing in notation and tab at your current zoom. Choose **Compact** for tighter passages, **Normal** for the original spacing (default), or **Roomy** for more reading space. Fit to window can fit a different number of measures per line. Book mode keeps each line’s measures together at the selected spacing. Enable Auto-scroll to follow playback at barlines and return to the start of the next line. The browser remembers your spacing choice across scores and visits.

**Display → Tab rhythm & chord diagrams → Tab rhythm** controls the stems and beams that show timing on tablature. Automatic shows them when notation is absent and hides them when notation supplies the rhythm; Show and Hide override that choice. The control is unavailable while no tab is visible, but remembers your choice. Score display, tab rhythm and chord diagram placement save independently across visits and score loads.

Use **Scores → PDF → Print / Save PDF…** to print the full score for the currently visible tracks, using your score display, rhythm and chord diagram choices. The clean print view leaves out practice feedback and the fretboard. Choose a printer or Save as PDF in your browser's print dialog; allow pop-ups for the app if the print view is blocked.

Use the **gear on the fretboard** for Beat / Beat + Next Beat / Beat + Bar views, note/fret/finger labels, left-handed orientation and help. Finger labels need explicit fingering in the score; the app does not invent it. Left-handed display does not reverse MIDI channel mapping.

The fretboard starts visible with **Beat + Bar**, note-name labels, alternate positions off, left-handed display off and automatic panel sizing. Your saved choices take precedence and return across score loads and visits, including manual sizing and choices made while the fretboard is hidden.

**Beat + Bar** shows the current measure. On its last beat it also previews the next beat in gold, then shows the full new measure when you enter it. Previews follow repeats and enabled loops; an upcoming rest has no fret markers.

Optional **Show alternate positions** adds faint dashed blue guides for the current target's exact pitches elsewhere on the neck. It defaults off and saves your choice. The guides help you explore other positions; they are not detected fingering, octave substitutions or extra notes to play. Written targets and grading stay unchanged, and alternate positions never invent finger numbers.

Neutral fret-position dots help you locate your hand; larger double dots mark physical frets 12 and 24, and the displayed 12/24 labels are bold.

On wide screens, the fretboard stays centered with its width limited by the panel height. Drag the panel taller to allow a wider neck; small screens keep horizontal scrolling.

Fretboard arrows pause and browse targets while clearing the current attempt. Drag the divider to resize the panel; double-click it to restore automatic fit. Saved display choices return when you reopen the app.

## Audio and recordings

Open **Audio → Track sounds, volume & mute** while synth playback is paused. Each melodic track has a sound menu. Try **Grand piano** or **Electric piano 1**, or choose **Score instrument** to restore the written sounds, including instrument changes within the piece. Tracks that share MIDI channels share one row. Drum tracks keep their kit. Track settings reset when you load a score.

Choose **Audio → Synth options → Synth sound bank (quality)** before opening a score or while synth playback is paused. **Standard (Sonivox)** is the default. **High quality (GeneralUser GS 2.0.3)** uses different instrument samples with the same track instrument choices. Once the bank is ready, Play continues from your paused spot. The hosted app loads the 8.7 MB bank on demand. Both banks work offline from the ZIP. Your browser remembers the choice across scores and sessions.

In **Audio → Playback source**, choose **Synth audio** or **Recording**. Load the recording in **Media Sync** first. You can then switch sources from Audio with the editor closed. Switching pauses playback and starts a fresh Realtime attempt. Your sync points stay in place. The trainer remembers the two volume levels separately. The switches for practice and backing tracks control what you hear from the synth. Expand **Synth options** for the sound bank and playback pitch. On narrower screens, **More** also contains **Tempo** and **Loop**.

Synth playback pitch shifts the synthesized sound only. It does not transpose the written score, tab, MIDI targets or recordings.

For recording setup, source switching, timing, saving and preview controls, follow the [Media Sync walkthrough](MEDIA-SYNC.md) or consult the [recording reference](MEDIA-SYNC-REFERENCE.md).

### Settings and saved choices

In **Settings**, choose your MIDI input and its mode, channels and bend range. On first use, one available Fishman Connect or TriplePlay Connect music input starts in Hex with channels 6 down to 1. You can override this. Choosing **None** stops automatic selection. Connecting another device during practice leaves your selection alone.

The last selected input can return automatically. If the browser changes its ID, the trainer checks the input name and manufacturer. When there are several possible matches, select your input manually and check the settings. A new input starts with the last input’s brief-note filter and duration. A known input restores its own values, including latency. Other tolerance settings stay with your practice setup. Fishman Hex in Wait has its own saved choices.

Practice mode, Wait chord settings, feedback switches, display choices and master volumes are remembered in this browser. Use a consistent website address and port to keep access to those saved choices. Practice results are temporary. **Record MIDI & feedback** shows when recording is active. Recording a report leaves grading unchanged.

## Open the app or run it locally

### Hosted website

Open the [hosted Guitar Trainer Studio](https://ztbishop.github.io/guitar-trainer-studio/) in a Web MIDI-capable browser. There is nothing to install for the browser app. Allow MIDI access when prompted, and select your input in Settings. On desktop, Chrome is a useful starting point; your guitar's driver or MIDI software may also need setup.

**iPad and iPhone:** Safari can open scores and play them. For live MIDI input, use a browser that supports Web MIDI, such as MIDIWeb Browser. Connect your MIDI device to the iPad or iPhone, open the hosted trainer link above inside MIDIWeb Browser, then select your input in the trainer’s **Settings**. GitHub Pages serves the trainer directly, so you can leave your computer off. This setup has yet to be tested with Guitar Trainer Studio on a physical iPad or iPhone. [MIDIWeb Browser on the App Store](https://apps.apple.com/us/app/midiweb-browser/id6757226617)

## Download for local and offline practice

The included launchers use Node.js to serve the app on your computer. Node.js is needed for these launchers only; hosted use and an existing local web server such as Live Server do not require it. A local web server is needed because opening the HTML file directly is not supported.

1. Open the [latest stable release](https://github.com/ztbishop/guitar-trainer-studio/releases/latest), choose **Source code (zip)** under **Assets** and extract the whole folder. Do not run it from inside the ZIP.
2. Install [Node.js](https://nodejs.org/) version 22 or newer if needed. Do this while you have internet access. No npm installation is needed.
3. Open the extracted folder's **Launchers** folder:
   - Windows: double-click **Guitar Trainer - Windows.bat**.
   - Mac: open **Guitar Trainer - Mac.command**.
4. The launcher starts a small server on your computer and opens `http://localhost:8081/` in your default browser. The window shows that browser address and the server IP (`127.0.0.1`, this computer only). Use the localhost address for YouTube compatibility. Press **C, then Enter** there to copy it and paste into your preferred Web MIDI browser. If automatic copying fails, select and copy the displayed address.
5. Keep the launcher open while practicing. Windows starts it minimized. On Mac, Terminal can minimize it after the browser opens.
6. If you close the browser, restore the launcher from the taskbar or Dock and press **Enter** to reopen the app. Press **Ctrl+C** in the launcher to stop the server.

The app, score playback sounds, demo scores and this guide are bundled. You can practice offline with downloaded score files and local recordings. YouTube, linked online recordings and music download sites still need internet access. Guitar-to-MIDI software may have its own requirements.

On a Mac, the downloaded `.command` file may need permission to run. If necessary, open Terminal in the extracted project folder and run:

```sh
chmod +x "Launchers/Guitar Trainer - Mac.command"
```

Then open the launcher again. You can also start the local server directly from that folder with `node local-web-server.cjs --open`. Mac security prompts may depend on how the ZIP was downloaded; only allow files you trust.

If you previously used the launcher at `127.0.0.1`, your saved library and preferences remain at that address. The new localhost address has separate browser storage. Use **Backup Library** at the old address and **Import Library (Merge)** at localhost to transfer saved scores and sync profiles; choose your MIDI/display settings again.

The launcher serves only this computer. It is not a Wi-Fi/tablet server. It needs no VS Code or Live Server. Opening `index.html` directly as a disk file is not supported.

### Already using VS Code and Live Server?

Keep using it. Open this folder, start Live Server for `index.html`, and use `localhost` with its actual port in your usual browser (for example, `http://localhost:8081/`). No build step is required. After an update, hard-refresh if the browser shows old controls.

## Updating your local copy

Open **Help & Guide → About**. On the website, **Web edition** includes **Build details** for bug reports. Choose **Download desktop version** to get a local copy. Local copies show their installed version and **Download latest release**. Both links open the latest stable release on GitHub.

For older versions or betas, see [all releases](https://github.com/ztbishop/guitar-trainer-studio/releases). The [current project ZIP](https://github.com/ztbishop/guitar-trainer-studio/archive/refs/heads/main.zip) follows the latest work on the main branch and can include changes since a published release.

Local updates are manual. The app does not check for new versions or replace your files automatically.

**Updating from a copy without editable text TAB?** The app will update the browser library. Close other Trainer tabs before opening the new version. Earlier versions may be unable to open the updated library or import backups containing editable TAB or independent song copies. Keep your pre-update backup and local recordings. If you’re coming from before v1.12, check older Guitar Pro scores and recording alignments with the official alphaTab 1.9.0 reader. See the [backup and recovery guide](STOCK-READER.md).

1. In **Scores → Library backup & restore**, choose **Backup Library** and keep the downloaded backup somewhere safe. It includes saved scores, sync profiles, saved loops and practice history. Keep your original scores and recordings too. App preferences stay in the browser.
2. Stop your local launcher or Live Server, then download and extract the whole updated project into a separate folder. Keep your previous copy until the update works.
3. Start the updated copy with your usual launcher or Live Server. Use the same browser profile, website address and port as before so your browser library and saved settings remain available. In particular, keep using either `localhost` or `127.0.0.1` consistently.
4. Refresh the page; hard-refresh if old controls remain. Open a familiar score and check playback and MIDI input. If your library appears empty, check the address and browser profile first, then use **Import Library (Merge)** if needed.

## Troubleshooting

- **No MIDI input?** Use a Web MIDI-capable browser, allow MIDI access, check the device/software connection, then select the input in Settings. A normal guitar audio cable alone does not provide MIDI.
- **Wrong strings or frets in Hex?** Check every string against the configured channel sequence. Left-handed orientation changes only the display. Pitch grading remains pitch-based.
- **Wait will not move?** Check the selected practice track, tuning and required notes. Release and replay a repeated note; try One at a time for chords. Muted notes need an actual MIDI message.
- **No sound?** Check Audio's synth/media volume, practice/backing switches, track mute and your computer output. Wait does not play score accompaniment. Start playback with the app's Play button.
- **Saved scores disappeared?** Confirm the browser profile, hostname and port. Import your downloaded Guitar Trainer backup if needed.
- **Launcher says Node.js is missing?** Install Node.js 22 or newer, then reopen the launcher. No npm commands are needed.
- **Port already in use?** Close the other Guitar Trainer launcher. Advanced users can set `GTS_PORT` to another port before starting; that address has its own browser library/preferences.
- **Guide or app will not load from disk?** Use the website, launcher or Live Server instead of double-clicking an HTML file.
