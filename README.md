# Guitar Trainer Studio

Practice guitar with sheet music, tablature, playback and feedback from your MIDI guitar. Slow a piece down, repeat a section, or let the app wait while you find the notes.

Guitar Trainer Studio runs in a browser and uses alphaTab to display and play your scores. **Guitar recognition, practice grading and Wait progression require a MIDI signal, not standard guitar audio.** The app does not listen to your microphone or audio interface and does not convert guitar audio to MIDI. Use a MIDI guitar system such as Fishman TriplePlay, or separate conversion software such as Guitarcatcher or MIDI Guitar 3, then select its MIDI input in Settings in a browser that supports Web MIDI. You can explore scores and playback without MIDI input.

[Repository](https://github.com/ztbishop/guitar-trainer-studio) · [Download ZIP](https://github.com/ztbishop/guitar-trainer-studio/archive/refs/heads/main.zip) · [Formatted guide](README.html)

## Start here

- [Open the app or run it locally](#open-the-app-or-run-it-locally)
- [Your first practice session](#your-first-practice-session)
- [Getting clean MIDI from a standard guitar](#getting-clean-midi-from-a-standard-guitar)
- [Scores and your library](#scores-and-your-library)
- [Where to find music](#where-to-find-music)
- [Practice modes and feedback](#practice-modes-and-feedback)
- [Settings and other menus](#settings-and-other-menus)
- [Updating your local copy](#updating-your-local-copy)
- [Troubleshooting](#troubleshooting)
- [License and source](#license-and-source)
- [Appendix: MIDI input options](#appendix-midi-input-options)

## Open the app or run it locally

### Hosted website

Open the [hosted Guitar Trainer Studio](https://ztbishop.github.io/guitar-trainer-studio/) in a Web MIDI-capable browser. There is nothing to install for the browser app. Allow MIDI access when prompted, and select your input in Settings. On desktop, Chrome is a useful starting point; your guitar's driver or MIDI software may also need setup.

**iPad and iPhone:** Safari can open scores and play them. For live MIDI input, use a browser that supports Web MIDI, such as MIDIWeb Browser. Connect your MIDI device to the iPad or iPhone, open the hosted trainer link above inside MIDIWeb Browser, then select your input in the trainer’s **Settings**. GitHub Pages serves the trainer directly, so you can leave your computer off. This setup has yet to be tested with Guitar Trainer Studio on a physical iPad or iPhone. [MIDIWeb Browser on the App Store](https://apps.apple.com/us/app/midiweb-browser/id6757226617)

### Download for local and offline practice

The included launchers use Node.js to serve the app on your computer. Node.js is needed for these launchers only; hosted use and an existing local web server such as Live Server do not require it. A local web server is needed because opening the HTML file directly is not supported.

1. [Download the project ZIP from GitHub](https://github.com/ztbishop/guitar-trainer-studio/archive/refs/heads/main.zip) and extract the whole folder. Do not run it from inside the ZIP.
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

## Your first practice session

On the **Guitar Trainer Studio** welcome screen, choose **Try a demo** to open *First notes* or **Open File** to choose a file. You can also drag a supported score into the empty notation area. **Set up MIDI guitar** opens the input settings. **Quick start** opens a short walkthrough.

For a first listen without a grade, open **Practice**, select **Realtime**, turn on **Listen only**, then press **Listen**.

For graded practice, follow these steps.

1. Connect your MIDI guitar system or start separate audio-to-MIDI conversion software. Make sure it sends MIDI to an input your browser can select; plugging a guitar into an audio interface alone is not enough.
2. Open **Settings** and select the correct MIDI input. Match **Poly** or **Hex** to your device output:
   - **Poly / single channel:** notes share a MIDI channel; the app knows pitch but cannot reliably identify the played string.
   - **Hex / six channels:** each string sends on a different channel. Set the lowest-string base channel and channel order to match your device.
3. Open a Guitar Pro, MusicXML or MIDI score, or try **First notes**. The Settings button shows the MIDI connection. Play a note to check for **MIDI active**.
4. Open **Practice**, choose your guitar part under **Main track**, then select **Wait for Me** to learn at your own pace or **Realtime** to practice timing.
5. Press **Play**. By default, you hear a one-bar count-in with synth playback or a synced recording. In **Tempo → Count-in**, uncheck **Play** to start immediately or **Resume** to skip the count after pausing. In Wait, play the expected note or chord to move forward. In Realtime, follow the score at the set tempo.
6. Use **Pause** for a break and **Play** to resume with your results intact. You can also pause during count-in or while playback is starting. **Reset** returns to the start and brings the cursor into view when auto-scroll is enabled, without needing Play. The results panel offers the same reset and keeps your saved history.

Both Poly and Hex currently grade **pitch**, not exact string/fret position. Playing the right pitch at another guitar position can still count. Feedback about strings depends on your MIDI configuration; optional Poly fret estimates are guidance, not detected hand positions.

## Getting clean MIDI from a standard guitar

With a regular guitar and an audio interface, **Guitarcatcher is the software I’d try first**. If you want a dedicated pickup, **Fishman TriplePlay Connect** gave me the most reliable results on dense rhythm parts. Both send MIDI to the trainer. The [comparison below](#appendix-midi-input-options) describes what I heard and saw while practicing.

- **Fishman TriplePlay:** a separate hexaphonic pickup senses the six strings individually and converts the playing to MIDI. Check that the pickup fits your guitar and follow [Fishman's installation and setup guidance](https://fishman.com/tripleplay-support/). Use TriplePlay Utility to adjust each string's sensitivity toward its target meter range with normal playing strength; pickup height also affects tracking. Match the app's Poly/Hex selection, channel order and pitch-bend range to the device output. A hex pickup can also send a combined Poly stream.
- **Nudist Audio Guitarcatcher** tracks chords and single notes from a regular guitar pickup through an audio interface. Run the plug-in in a compatible host, route its regular MIDI output to a port the browser can see, and select that port in Settings with **Poly** input. [Guitarcatcher and its MIDI routing guide](https://www.nudistaudio.com/guitarcatcher)
- **Jam Origin MIDI Guitar 3:** converts your guitar's ordinary audio signal, through an audio interface, into MIDI without a special pickup. Set the actual tuning and adjust interface input gain first; use the tracker's Input control only if the interface cannot supply enough level. Adjust the tracker's Gate while checking soft notes and chords. See [Jam Origin's tracker documentation](https://jam.live/modules/modules/). Route its MIDI output to an input your browser can select; your setup may need a virtual MIDI port. For MIDI generated from ordinary guitar audio, use standard MIDI output and the app's Poly mode. MPE channels do not establish physical string identity and should not be treated as Hex string channels.

### Start with a clean signal

Tune the guitar and test single notes before dense chords. Feed the converter a clean, direct signal, with enough input level for your quiet notes but no clipping on strong attacks. Keep distortion, delay and reverb after the tracking stage, rather than feeding them into it. Mute unused strings and reduce handling noise where possible. These are setup suggestions to try, not universal settings for every pickup or interface.

For software tracking, use the input/tracking gate where available, rather than just a gate on the final synth or amp sound. A low threshold can admit unwanted notes; a high threshold can lose quiet notes, chord tones or sustain. Change one setting at a time and compare both gentle and firm playing. The app's Audio volume controls do not adjust the signal going into your converter.

### Expect occasional tracking errors

Pitch-to-MIDI conversion is not perfect. It can produce extra, wrong, delayed, lingering or missing notes, especially when separating a complex chord from one combined audio signal. A hexaphonic pickup separates the strings before tracking, but does not guarantee error-free input. Guitar Trainer grades the MIDI it receives; it cannot always tell a conversion artifact from a playing mistake, or a missed detection from a note you did not play. Unexpected feedback is a reason to inspect setup and input, not proof that either the player or converter is at fault. Jam Origin also describes these [pitch-tracking limitations](https://jam.live/products/MG3/).

If a complex chord is not registering reliably, **try raking the strings a little more slowly and evenly**, especially with polyphonic audio-to-MIDI tracking without a hex pickup. This may help separate the attacks. In **Wait for Me**, start with **Wait chords → One at a time**, which collects the required pitches without a time limit. With **Together**, every required attack must fit within the selected chord window. Widen it if needed. In Realtime, lower the tempo to practice the chord within its written beat. “Poly” in Settings describes how the app handles MIDI channels. Tracking quality depends on your setup.

After checking the converter, review [Practice → MIDI tolerance](#practice-and-midi-input-tolerance). These options can make practice more comfortable but do not recover required notes that never arrive. For persistent problems, use **Settings → Record MIDI & feedback** to capture a practice report. Open **Settings → Diagnostics** for technical details.

For other hardware/software paths, see the [MIDI input comparison appendix](#appendix-midi-input-options).

## Scores and your library

**Recently opened** remembers up to three library scores or PDFs in this browser. The welcome screen shows the newest ones that fit above your instrument. The full library is always available in **Scores**. Opening a file from disk only adds a shortcut if you save it to the library.

When you switch scores, the current score stays open until the replacement has rendered and its player is ready. If the new file fails, you can keep practicing or continue editing your recording timing.

**Scores → Open File** accepts Guitar Pro (`.gp`, `.gp3`, `.gp4`, `.gp5`, `.gpx`), MusicXML (`.xml`, `.musicxml`, `.mxl`) and Standard MIDI Files (`.mid`, `.midi`). MIDI opens through a bundled MIDI-to-MusicXML converter. Select the part to grade in **Practice**. MIDI supplies pitches and rhythm. For written string and fret positions, use a companion with tablature.

### If you only have a PDF

When opening a PDF, choose **Open matching digital score…** to pair it with a score for grading. If the right score is already open, choose **Attach to current score**.

For **Wait mode or pitch grading**, use a digital score that tells the trainer which notes to expect and when. First check whether the publisher offers the same arrangement as Guitar Pro, MusicXML or MIDI. If the PDF is your only copy and has standard notation, you can try **Create practice score (experimental)** in the [desktop launcher](#optional-desktop-pdf-analysis). The Open PDF dialog lists **Other PDF converters**. Some services may upload your PDF. Check their terms before sharing music.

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

1. Open the matching digital score. Under **Scores → PDF**, choose **Attach PDF or images…** and select one or more PNG, JPEG or WebP pages. You can also paste a screenshot or drop images onto the score. If you open images first, choose a matching score after review or use the desktop recognition option.
2. For a tilted or faint PDF, choose **Scores → PDF → Clean up scanned PDF…**. This reviews the attached file or opens a picker when there is no attachment. Open a clean digital PDF normally to keep its embedded music and text.
3. Compare **Original** and **PDF preview**. Drag the four corners onto the paper edges or use the arrow keys. Adjust rotation and **Boost contrast** as needed. **Reset to original** turns off corrections for that page. **Auto cleanup** tries them again. Drag pages into order or use **Up** and **Down**. Pages you skip get automatic cleanup.
4. Choose **Use PDF**. Canceling leaves the attachment alone. If nothing changed, the original PDF and its markings stay in use. Changes create an image-only copy. Confirm replacement, then mark measures, note positions and repeats on the new pages. For **PDF + recording**, tap the downbeats again. A prepared image has no embedded fret numbers for the TAB fingering tool.

Processing stays in the browser. Automatic leveling looks for staff lines within 12° of horizontal. A dark background around all four edges helps the crop detector. Contrast correction converts to grayscale. Curved pages, glare and missing strokes may require a clearer photo. New copies have a 3,200-pixel limit on the long edge and a 100 MB file limit. Use smaller batches for long books.

### Practice with a printed PDF

Open a PDF with **Scores → Open File** or drop it on the empty score. Choose **PDF + recording** for ungraded play-along, **Open matching digital score…** to pick a Guitar Pro, MusicXML or MIDI file and attach the PDF, or **Attach to current score** when a score is ready. Choose **Create practice score (experimental)** for local recognition. Opening a PDF never starts recognition automatically.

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

Use a PDF with any playable score for the original page layout. With MIDI or MusicXML, a digital TAB PDF can also supply fretboard positions under **Fingering score**.

1. Open the playable score, then choose **Scores → PDF → Attach PDF or images…**. For a lesson with a downloadable PDF, select the saved PDF from your device.
2. Choose **Find boxes in score** to preview the whole PDF. Scroll or jump to any page. If a box needs work, choose **Correct this page**, make your edits, then choose **Review whole score**. Later pages renumber automatically unless you set their **First measure** explicitly. **Use score boxes** saves all pages in one click. **Cancel** discards the draft. Existing markings are kept unless you edit them. **Find on this page** can replace the markings on one page.
3. Choose **Done marking** to practice with the full reading area. Click a mapped measure to pause there. After clicking, use **Scores → PDF → Jump to** to choose a note or chord within that measure. The blue box follows the current measure. When Loop is on, a light gray shade marks measures outside its range. Unmarked measures still play and grade.
4. To edit again, choose **Scores → PDF → Mark measures**. Drag the blue **↔** handle between touching boxes to move their shared barline. You can also focus it and use the arrow keys. Moving the start of measure 5 widens or narrows measure 4 and adjusts measure 5. Measure 6 stays put. The handle stops before either box collapses. For an isolated box, choose its measure and redraw it.
5. To rebuild an already mapped page, choose **Find on this page**, check **First measure**, then select **Replace saved boxes on this page → Use page boxes**. If an earlier page had an extra division, check the first measure on each subsequent page. The editor blocks replacement if a number belongs to another page.

For a soloist above a piano or another group of three or more five-line staves, the scanner looks for a common opening line and aligned barlines. A single measure box can span all the instruments, even when you practice just one. Printed instrument names are optional. If the opening line is missing or unclear, check the preview for stacked boxes. You can use **Select multiple areas** to scan just the piano rows.

If **Use score boxes** is disabled, check the message above the PDF. It names conflicting measures and pages or shows where numbering first passes the last written measure. An extra division may be on an earlier page. Compare the first number on each line with the digital score and use **Correct this page** where the numbering first goes wrong.

When the PDF and MusicXML or MXL layout agree, the preview automatically joins boxes divided by a stray line and splits boxes at likely missing barlines. Green marks show the changes. Choose **Show change**, then **Next change** to visit each one. **Show original** and **Show corrections** switch between drafts and remember your place. Once you change a box or set a first measure, comparison closes to protect your edits. **Use score boxes** saves the displayed draft. **Cancel** discards it.

For remaining mismatches, **Show issue** jumps to the first likely extra or missing divider. Choose **Correct this page**. For an extra divider select **Join with next** and click the box on the left. For a missing divider select **Split at click** and click the printed barline near the orange guide. Each edit refreshes the hint. A wider highlight means you should check the whole row or page.

Automatic corrections use print breaks and measure widths in the digital score. They apply only to whole-score scans and skip pages with saved boxes. Different editions can disagree. Check each proposed change against the printed page. The usual numbering checks still apply without layout data. No Audiveris setup is needed.

Written repeats reuse their printed box automatically. When a MIDI writes out a repeated passage, choose **Scores → PDF → Map repeats and endings**. Visits count measures in playback order. For example, to send visits 41–48 back to printed measures 33–40, choose **From visit 41**, **Through visit 48**, **First printed measure 33**, then **Map range**. Map the following run separately if its numbers are also offset. Use the same controls for alternate endings and coda jumps, or **Leave unmapped** for visits with no printed counterpart. Choose **Done marking** to practice. After clicking a box used more than once, **Scores → PDF → Score visit** selects another eligible pass. **Jump to** selects a note within that pass.

With a companion PDF attached, use **View** beside **Scores** to choose **Notation**, **PDF**, or **Side by side** at the current practice position. Side by side puts notation on the left and the PDF on the right, each with its own scrollbars. Drag the divider and release it to resize the panes. You can also focus the divider and use the left and right arrow keys. Both panes follow the same playback, practice results and loop.

In **Mark measures**, leave **Height** on **Measure** to resize one box, or choose **Whole row** to align an entire row. Drag the blue **↕** handle on the top or bottom edge. For example, pull the bottom down to include TAB. The opposite edge, barlines and measure numbers stay in place. For fine adjustments, focus the handle and press **↑** or **↓**. Saved boxes update on release. During a preview, use **Draw or redraw** to adjust the draft before accepting it.

In **Mark measures**, choose **Repair a row**, then select a saved row on the current page. Choose **Split at click** and click each missing divider inside its box. To remove a divider, choose **Join with next** and click the box to its left. Check **First measure** and the preview before **Save row repair**. Later consecutive boxes shift across page breaks. A gap can absorb the change and keep later numbers in place. **Cancel** discards the draft.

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

Once the PDF is saved with the score, **measure boxes, saved note positions and repeat mappings save automatically**. They travel with a library backup. For a session opened directly from files, reattaching the same pair recalls its local markings and repeat mapping.

To start over, choose **Scores → PDF → Reset all PDF markings…** and confirm the two filenames. This clears measure boxes, saved positions for every track and repeat mappings for that score and PDF. The PDF stays attached on page 1. The menu stays open with **Mark measures** at the top. Choose it when you want to draw or scan again. Reopening a cleared pair keeps it in reading mode.

### Place notes without Audiveris

With a playable score and its PDF attached, mark the measures. Under **Scores → PDF → Practice markers**, enable **Measure box** and **Beat markers & feedback** for the horizontal marks. **Precise note cursor** adds a vertical line at matched notes and works independently. During Realtime playback, the line follows verified ties and stays on a chord while one voice continues, even when another voice rests. A new note takes priority. During rests the line moves to a recognizable rest symbol or shows a dashed estimate. It travels across a fully silent bar to help you count. Rests add no practice targets or grades. If the automatic positions look right, skip **Add note positions**. Save a review to keep manual corrections or filled gaps.

Choose **Scores → PDF → Add note positions…**, or **Edit note positions…** if you already saved marks. These tools work with all supported playable score formats. A PDF paired only with a recording uses measure taps instead.

- **Find notes automatically** searches the marked measures. Check the draft against the PDF. A clear five-line staff and matching part give the best results. The small reference staff shows the expected notes and may look different from your PDF. Check positions labeled **estimated** before saving.
- **Place manually…** opens the editor without scanning. Select a measure and a note or chord, then click its position in the preview. **Next missing** finds a gap. You can also use these controls to correct an automatic match.
- **Save positions** accepts a partial draft. The cursor skips gaps. With a matching MusicXML layout, the editor skips unmarked playback notes that have no printed position, such as the extra notes of a rolled chord. **Cancel** leaves the previous save alone. Run **Find notes automatically** again to fill gaps around saved marks, including those from Audiveris. To move a saved mark, select it and click the correct position.

Neither option runs Audiveris. If you have no boxes yet, Audiveris can propose boxes and positions together.

### Optional desktop PDF analysis

When a matching score is open, the review uses its pitches and timing to check the Audiveris transcription. It can recover skipped measure numbers when the score layout and PDF boxes agree. An export warning means the recognized music differs from the score, even when the cursor is in the right place. Repeated visits reuse the printed position. If the editions take different routes, check **Map repeats and endings**.

Open the matching digital score and PDF, choose your part in **Practice** and check the measure numbering and repeats. Choose **Scores → PDF → Add note positions… → Audiveris options**. If you already saved marks, start with **Edit note positions…**.

- **Analyze PDF with Audiveris** runs on your computer. Install [Audiveris](https://github.com/Audiveris/audiveris) separately and restart Guitar Trainer with its included launcher. The launcher processes the whole PDF (up to 100 MB), even if you marked an excerpt. You can follow progress, cancel or choose a movement if prompted. If automatic setup fails, set the GTS_AUDIVERIS environment variable to the executable path before starting the launcher.
- **Import Audiveris MXL…** also works on the website and Live Server. Open the same PDF in Audiveris, transcribe and export the book as compressed MusicXML (.mxl) with page layout. Import that export (up to 32 MB) here. An ordinary score export may lack the printed coordinates.

In **Edit note positions**, compare the selected chord with the print. Click its position to move the vertical line. Use **Next missing** for gaps. **Auto-advance after filling a gap** moves to the next missing position when you fill a gap by clicking the print or choosing **Use suggestion**. Moving an existing mark, using the slider and filling the final gap keep the selection in place. A confirmation above **Save positions** shows which attack changed and how many gaps remain. With **Show suggestions automatically** also on, the next suggestion appears if one is available. Both start off. Check the alignment even where a line is already present. Place notes from left to right. If a position would cross another line, the editor keeps the previous position and shows which attack conflicts. You can clear an uncertain spot and save with gaps. **Save positions** accepts the draft. Cancel discards it. Return with **Scores → PDF → Edit note positions… → Review saved positions** without running recognition again.

When a PDF includes different accompaniment or leaves out a part, check that the printed measures line up with the score. In **Scores → PDF → Practice markers**, keep **Measure box** on and turn off **Beat markers & feedback** and **Precise note cursor**. That hides the beat and the green and red strips, including paused results. Grades and saved positions stay intact.

Under **Scores → PDF**, uncheck **Beat markers & feedback** to hide the marks above the music without erasing anything. They appear automatically during practice once measures are marked. Two buttons let you clear saved markings separately.

- **Clear measure boxes…** removes the rectangles and the automatic beat markers that depend on them. Saved note positions and repeat mappings stay in place.
- **Clear note positions…** removes saved positions for the current practice selection and turns off its precise cursor. Measure boxes and automatic beat markers remain. Check **Precise note cursor** to resume automatic placement.

Boxes are shared. Each solo track and each combination of practice tracks has its own saved note positions and cursor switch. The cursor skips gaps and incompatible repeat visits. On combined systems the cursor follows standard notation above the TAB. To see fret numbers on the fretboard, use **Use attached TAB PDF** separately.

These highlight tools leave the open score's notes, timing and repeats alone.

### Create practice score from PDF (experimental)

Use this when you have a PDF with **standard notation** and no matching digital score. Install Audiveris and use the desktop launcher as described above. The website and Live Server still support pairing a digital score and PDF, or playing along with a recording.

1. Open the PDF and choose **Create practice score (experimental)**, or use **Scores → PDF → Create practice score (experimental)…**. On clearly paired pages the trainer hides six-line TAB in a temporary copy for recognition. The original PDF stays intact. To scan the whole page, clear **Ignore paired TAB during recognition**.
2. Choose the movement and its starting PDF page if prompted. Pick the notation part you play. Check the first sounding notes. Guitar normally sounds one octave below written treble notation. Choose **As recognized** if the scan already has the correct octave.
3. Check written measures, playback visits including repeats, and warnings about timing or unfinished octave markings. Use **Save Audiveris MXL** to keep the original export for corrections. Cancel leaves your current score in place.
4. For digital six-line TAB with readable fret numbers, optionally choose **Standard tuning** or **Drop D** under **Match printed TAB**. This adds matching string and fret positions to the fretboard. TAB alone cannot supply the practice score or repair missed notes, rhythms or repeats.
5. Choose **Open practice score** to load the selected part and attach the original print. Review and save the cursor positions. If needed, mark the measures around your part and choose **Use existing scan** in the note cursor setup dialog. **Save to Library** keeps the generated score with its PDF for later use without another scan.

If an octave marking has no end, the trainer can ignore it in the practice copy and flag the affected measures. Check the pitches there. If the scan layout fails, the trainer can use boxes detected on the original page when measure numbers, widths and page breaks agree. Skipped numbers can indicate missing music. The trainer keeps those gaps and asks you to mark boxes manually if the alignment is uncertain.

When you create a practice score or choose **Use existing scan**, the trainer looks for printed noteheads to fill gaps in the review. It keeps existing positions and leaves uncertain matches open for you to check. Review the draft before saving. A filled gap does not correct the pitch or rhythm in the transcription.

Follow the **digital score** for Wait mode and grading. Use **View → Side by side** to compare it with the PDF. Check for skipped measures and errors in pitches, rhythm and repeats, especially with multiple voices and sustained bass. A cursor line can match the scan even when the music is wrong. For errors in the music, correct the export in a score editor and open the corrected digital file.

### Managing saved scores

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

Open **Media Sync → Load / options → Saved profiles → Manage all profiles** to search by song, recording or profile. Filter by a score folder, **Unfiled** or **No matching score**. Select individual profiles or **Select shown**, then export or delete the selection. Selections persist across filters. Check the hidden count before confirming deletion. [Managing sync profiles](docs/MEDIA-SYNC.md#managing-sync-profiles)

For a separate transfer of sync settings, open **Media Sync → Load / options → Saved profiles → Transfer sync profiles only**. Export profiles includes all saved profiles, without scores or recordings. Import profiles accepts multiple profile JSON files together and skips identical settings. You do not need a separate profile export when using Backup Library.

**Keep backups outside your browser.** The library belongs to this browser profile and website address. The hosted site, local launcher, and Live Server can have separate libraries. Even `localhost` and `127.0.0.1`, or different ports, are separate. Clearing browser data can remove saved scores and sync profiles. Browsers can also remove site storage automatically when space is low or under inactivity/cleanup policies; private browsing is temporary. Use **Backup Library** regularly, especially after saving scores or editing sync profiles, and keep the downloaded JSON outside the browser. Restore it with **Import Library (Merge)**. Backups include saved sync profiles but exclude recordings, MIDI settings, display preferences and practice results.

Some uncompressed MusicXML files contain separate, closely matching notation and tab guitar parts. When offered **Combine notation and tab**, you can combine them for practice or keep them separate. The original file is not changed. The app asks each time; compressed `.mxl` uses its normal import path.

The first time you use the updated library, the browser builds an index so it can list your scores without reading every file. If prompted, close other Guitar Trainer tabs and reopen **Scores**. Use the updated app at that address afterward. Older builds may be unable to open the updated library.

The current score appears beside the Scores heading; choose its practice track in Practice. All Scores and Unfiled come first, followed by your folders in alphabetical order and then Demo Scores. Search by title or filename beside Import to library…. If an opened score is titled “Untitled” or “Untitled song”, Save to Library uses its filename instead. You can rename library entries without changing the original file.

### Included demos

Scores → **Demo Scores** offers three original, four-measure exercises in standard six-string tuning:

- **First notes:** a slow single-note melody on the top three strings.
- **Easy chords:** Em, Am and C, including repeated chords. Try Wait's One at a time before Together.
- **Gentle picking:** individual notes through Em and Am shapes.

Opening a demo replaces the current open score just like opening another file. It does not start playback or add anything to your library. Choose Save to Library if wanted. The demos are available offline and are offered under CC0; see [demo source and reuse details](assets/demos/README.md).

## Where to find music

You can use your own scores or download compatible files from music publishers and tab collections. A few starting points:

- [Guitar Pro's official free tabs pack](https://www.guitar-pro.com/free-tabs) offers downloadable Guitar Pro examples.
- [Michel Lelong's Music House](https://www.michel-lelong-music-house.com/en/free-tablatures/) offers guitar material in Guitar Pro and PDF formats. Choose the Guitar Pro file for this app.
- If you already write or edit music, export **MusicXML** from your notation program, preferably retaining guitar tablature and tuning information.

Check the available download formats before buying. For graded practice, look for Guitar Pro, MusicXML or MIDI. Accounts, prices and download availability are set by the source. Follow each publisher's usage terms. If the download is a PDF, see [If you only have a PDF](#if-you-only-have-a-pdf).

Scores with clear guitar tracks and written tab are especially useful for the virtual fretboard. Check the arrangement's tuning, capo and difficulty against your guitar before practicing. You do not need Guitar Pro installed just to open a supported file here.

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

The score moves at the selected tempo. Realtime gives you the current written note or chord span to play the required pitches, up to the next required attack or the written end/rest, whichever comes first. Notes can also arrive up to 120 ms early for the immediately upcoming target. If both targets need the same pitch, an unfinished current target gets it first; another attack can then count for the upcoming target. Missed notes turn red on the score only after their opportunity closes, and still affect your result.

Chord tones can arrive separately anywhere within that span; they do not need to fit a tight strum window. Repeated notes still need fresh attacks, except for the existing held-note tolerance described below. Wrong pitches still count as mistakes. Slow down in Tempo and work on a smaller Loop if needed.

### Wait

The app stays on each target until the required pitches are supplied. Score accompaniment stays paused. Select **Wait for Me** to see **Wait chords** in Practice.

- **One at a time** collects the required notes without a time limit. This is the default.
- **Together** shows the chord window (200 ms on first use). Play the required attacks within that time. Switching back to **One at a time** hides the window and remembers the duration.

Repeated notes normally need a fresh attack. The **Allow held notes in repeated chords** option can credit eligible still-held tones in consecutive identical chords, but at least one required note must receive a fresh attack. Off, One, Two and Three select the allowance; Two is the initial choice.

In Wait mode, **Two** allows a third verified ringing tone when the repeated chord leads directly into a written muted strum (X). The X still needs its own fresh attack.

With **Count ringing notes before X**, strum the repeated four-note chord as usual. On the chord just before a muted strum, Wait can give partial credit if MIDI reports one new note and two notes still ringing. The fourth pitch appears as missed. Choose Two or Three held notes to use this option.

Written muted **X** beats need a fresh MIDI attack. If your muted strum produces no MIDI at all, Wait cannot detect it. In mixed chords, pitched notes remain required.

### Bends, pre-bends, whammy and vibrato

**Allow written bend ranges** is on by default under **Practice → MIDI tolerance → Written notes**. In Hex and Poly, Realtime and Wait, a marked C-to-D bend accepts C, C♯ or D for that note. Pre-bends, releases and whammy use the written base pitch and marked range too. This helps you practice the piece without requiring a perfectly tracked bend. A correct result can include a partial bend or a pitch anywhere within a broad whammy range.

Each required chord note keeps its own range. One played attack cannot fill two chord requirements, even where their ranges overlap, and unbent chord notes still need their normal pitch. Tied continuations remain part of the original note. Fine bends retain their written limits: a bend halfway from C to C♯ does not make C♯ a correct starting note.

Vibrato alone does not widen the initial correct pitch. Continuous MIDI pitch-bend messages do not count as new attacks. If a converter reports a continuing bend or vibrato as new notes instead, an automatic safeguard can keep closely linked changes with the original note. Very quick separate notes can look similar, especially in Poly, so this is a limited tracking aid. Check both expressive passages and deliberate separate notes with your MIDI setup.

Turn this option off to restore the original exact-pitch matching for new attacks; the automatic continuation safeguard remains active. The choice persists across score loads and sessions; changing it pauses practice and clears results. Other MIDI tolerances and ordinary note requirements are unchanged.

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

### Practice and MIDI input tolerance

In **Practice**, choose a **Main track**. For separate treble and bass tracks, open **Parts** and check the other part. The control appears when the score has another pitched part and shows the total when you select extra parts. One piano track containing both staves includes both automatically.

Wait and Realtime grade the selected parts together. Play shared pitches once when they start together. Changing parts pauses practice and starts a new attempt. Choosing a different main track clears the extra choices. This browser remembers the selection by score file. The keyboard follows all selected parts. The fretboard, fingering tools and recording alignment use the main track. Fret range filtering and incorrect fret numbers resume when you return to a single track.

**Audio → Play practice tracks** controls the selected parts. **Play backing tracks** controls the rest. Parts sharing a MIDI channel still share its mixer controls.

The **MIDI tolerance** row shows the current preset or **Custom**. Choose **Presets…** to compare settings without expanding the individual controls. Click **Apply** under a preset to switch. **Changing presets pauses practice and clears the current results.** Opening the comparison or choosing a preset that already matches leaves your attempt alone.

| Preset | Good for | Held notes | Extra chord strings in Hex | Both X options in Wait | Written fret range |
| --- | --- | --- | --- | --- | --- |
| **General** | Mixed playing and fingerstyle | Two | Skipped strings only | Off | Off |
| **Chords** | Rhythm guitar, jazz comping and muted strums | Two | All unwritten strings | On | On in Hex |
| **Soloing** | Melodies, scales and strict chord drills | Off | Off | Off | Off |

All three allow written bend ranges and filter confirmed tracking spikes in Hex. They turn off quick one-fret forgiveness in Hex and brief-note filtering for the selected input. Your saved minimum error duration stays available if you turn the filter back on.

The highlighted column matches your current settings. Applying a preset in Poly skips Hex controls and turns off fret filtering. Realtime leaves both Wait-only X options alone. In Poly Realtime, General and Chords give the same settings, so both can be highlighted. With several practice tracks selected, the unavailable fret-range setting stays unchanged.

On first use, Fishman and TriplePlay inputs in Hex Wait start with **Chords**. Other setups start with **General**. This browser remembers your Fishman Hex Wait choices separately from general practice choices. Existing settings take priority. Brief filtering starts off with a saved duration of 30 ms. The pitch bend range starts at ±12 semitones.

Expand **MIDI tolerance** to adjust individual settings. The controls follow your mode and input. Switching modes hides options that no longer apply and keeps your choices for next time.

#### Chords & strums

For repeated chords, start with **Two held notes**. In Realtime, a fresh attack can replace credit for a ringing note. After a muted strum (X), release the strings cleanly so the next chord can register even if you start a little early. In Wait, very fast repeats from the pickup alone cannot use ringing notes to finish another identical chord.

- **Ignore extra chord strings (Hex)** can forgive selected unwritten strings in chords. It does not supply missing required pitches.
- **Count ringing notes before X** can give partial credit for a repeated chord just before a mute in Wait. Choose Two or Three held notes to enable it.
- **Allow one missing note after X** applies to the first chord after a written muted strum in Wait. Play the whole chord. If MIDI hears all but one of its pitches in that strum, Wait can move on with partial credit. It needs at least three different correct pitches, so 3 of 4, 4 of 5 and 5 of 6 qualify. A counted wrong note blocks partial credit. The missing note counts as missed. Both X options work in Hex and Poly Wait and save independently in this browser.

#### MIDI tracking

- **Filter confirmed tracking spikes (Hex)** filters specific MIDI sequences that indicate tracking artifacts.
- **Forgive quick one-fret corrections (Hex)** starts off. Try it for strummed chords if a wrong fret flashes just before the correct one. The first note must release quickly and the stronger correct note must arrive on the same string within 25 ms. Leave it off to catch real slips that follow this pattern.
- **Ignore brief off-target notes** forgives wrong notes shorter than your chosen duration, including real brief mistakes.

#### Written notes

- **Ignore notes outside written fret range** filters notes more than five frets outside the written shape. Open strings still count. The app cannot tell where your hand is.
- **Allow written bend ranges** accepts pitches within a [marked bend or whammy range](#bends-pre-bends-whammy-and-vibrato) without grading technique accuracy.

#### Fine-tuning

For quiet fingerpicking or fast melodies, keep brief filtering off initially. Soft notes can be intentional. If squeaks or short extra notes cause distracting errors, try **Ignore brief off-target notes** at **30 ms** in either Hex or Poly. It checks the duration of wrong notes and lets correct notes count immediately, even when played softly. It can hide a real quick mistake. For strict chord drills, turn off held notes, extra-string forgiveness, written-range filtering and both X options.

For a more forgiving custom Hex setup, try Two held notes, Skipped strings only, tracking-spike filtering on, written-range filtering on, and brief off-target filtering on at 60 ms. This can also hide real wrong notes shorter than 60 ms. Brief filtering and duration save separately for each MIDI input. Changing a tolerance option pauses practice and clears results. If MIDI notes consistently arrive late in Realtime, adjust **Settings → MIDI input latency (ms)** for the selected device. Start at 0 ms. Changing this setting clears Realtime results.

### Tempo and Loop

With Loop off, you can prepare the beginning and ending measures without interrupting the take. **Enable Loop** applies the range and starts a fresh attempt. Dragging on the score still enables a loop immediately.

With Loop on, drag a slider to preview new measure numbers while the current loop keeps playing. Release it to apply the new range once. The arrow keys and step buttons still adjust the loop immediately.

Use **Tempo** to adjust playback speed or beats per minute (BPM). At 80% speed, a 120 BPM passage plays at 96 BPM. In Realtime the number follows written tempo changes. In Wait it shows the independent metronome pulse. Changing playback speed pauses practice and resets results.

The status button keeps the BPM visible while paused and while looping. **Loop** shows the active measure range. On smaller screens, a ↻ beside the mode indicates an active loop. Open **More → Loop** to check or change the range.

Use **Click volume** in Tempo to adjust the count-in even when the metronome is off. With **Recording** selected in Realtime, the metronome follows your sync points. It stays quiet during sync editing and outside the mapped music, including marked spoken breaks. **Audio → Synced media volume** affects both the click and the count-in. You can turn the synth volume all the way down and still hear them.

In **Tempo → Count-in**, choose **Play** for a fresh start, including after Reset or a jump to a new position. Choose **Resume** for continuing after Pause. Both start on. To count in only at the beginning, leave **Play** checked and uncheck **Resume**. An older saved Play and Resume choice initially applies to both switches.

In Realtime, **After recording breaks** adds a count before the first notes after a mapped intro or gap. The recording pauses on the downbeat and continues after the clicks. Starting directly on that downbeat gives at most one count. This option starts on. Turn it off to keep the recording playing through breaks.

**Loop** remembers the last range and whether you left it on for each score. The measure numbers follow playback order, so you can return to the second pass through a repeat. Renaming a file or opening an identical copy keeps the selection. A different score gets its own loop.

Reopening an enabled loop brings its start into view and waits for Play, even with Auto-scroll off. Turn Loop off to play the whole song and keep the range for later. Use **Loop → Loop Count-in** to hear a bar before each repeat. It starts off and works independently of Play and Resume. All four count-in choices are remembered across songs. Speed Trainer resets when a score loads.

**Loop → Speed Trainer** gradually increases the tempo of a Realtime synth loop. Enable Loop, open Speed Trainer, set your speeds, choose **Enable speed training**, then press **Play**. The defaults play two full loops at 60%, two at 65%, and so on up to 100%. Playback continues at the target. **Loop Count-in** uses the upcoming pass’s tempo. Pause keeps your progress. Reset or changing the loop restarts training at the starting speed. End speed training to keep practicing at the current speed. Choosing a new tempo, switching modes or recordings, opening Media Sync, or disabling the loop ends training. In Wait, set the click speed in **Tempo**.

The menus keep controls compact; this guide provides the detailed explanations. Input errors appear when needed. Scores actions share one row on wider screens and wrap on smaller screens.

### Display and the fretboard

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

### Audio and recordings

**Unsaved** under Media Sync or ⋯ More means you still have timing edits to save. When switching scores, recordings or saved profiles manually, you can cancel, discard changes or save a ready profile. For an unresolved draft or a second edited alignment, follow the prompt to keep your work. Save before refreshing the page, closing the app or importing a lesson.

Open **Media Sync** and choose a recording. Once a recording is loaded the editor opens directly. The top row controls playback, saving and **Finish editing**. The second row holds Auto-sync, review and zoom. The row next to the waveform shows the tools for the current edit. **Load / options** opens recording, profile and layout settings. Choose **Back to editor** to resume.

**Sync Range · Full recording** tells Auto-sync how much of the recording to listen to. Leave it alone for a whole song. To focus on the first minute of a tutorial, open **Sync Range · Full recording → Part of recording**. The button immediately shows the start and end times. Leave **Start** at `0:00` and type `1:00` in **End**. The blue strip shows the part you chose. You can also pause at either boundary and use **Mark start** or **Mark end** to copy the current time.

Choose a **Mode**. **Lesson** keeps breaks unscored. **Continuous** joins the music between the first and last matches. Click **Auto-sync** to run the search and apply the suggested timing. To choose individual matches or refine specific score measures, use **Review matches → Analyze for review**. Both actions search the selected recording times against the whole practice track. Each match pairs one pass through a measure with a stretch of audio. Use **Preview match** to listen. **Open timed measures editor** turns selected matches into blocks so you can adjust where each measure starts and ends, including breaks between measures. [Audio suggestions and supported sources](docs/MEDIA-SYNC.md#suggest-sync-points-from-audio)

Choosing **Full recording** clears both limits. Playback always has access to the original file. For a direct link, Auto-sync downloads the recording before analysis. YouTube supports playback and manual timing. For Auto-sync, load a matching local recording or a direct link that provides audio access.

For one uninterrupted performance, select **Continuous** and run **Auto-sync**. The score follows the recording from the first matched measure through the last, including estimates between matches. The intro and outro stay unscored. **Review gaps** lets you listen to the amber areas. If matches appear to come from different performances, choose a smaller range, keep them separate or confirm **Fill anyway**.

Use **Return to timed measures** to compare the original matches and **Return to points** to resume your edits. To leave speech unscored, open **Edit timed measures → Mark unscored break** below the chart. Choose the two surrounding measures, set both times and click **Mark break**. Preview and choose **Use reviewed timing**, then **Save profile**.

To tighten part of a standard alignment, choose **Move/Stretch → Refine between points**. Click two blue markers whose timing you trust, with at least one point between them. Listen through the passage afterward. **Undo** restores the original points in one step. **Save profile** keeps the alignment for another session.

Open **Audio → Track sounds, volume & mute** while synth playback is paused. Each melodic track has a sound menu. Try **Grand piano** or **Electric piano 1**, or choose **Score instrument** to restore the written sounds, including instrument changes within the piece. Tracks that share MIDI channels share one row. Drum tracks keep their kit. Track settings reset when you load a score.

Choose **Audio → Synth options → Synth sound bank (quality)** before opening a score or while synth playback is paused. **Standard (Sonivox)** is the default. **High quality (GeneralUser GS 2.0.3)** uses different instrument samples with the same track instrument choices. Once the bank is ready, Play continues from your paused spot. The hosted app loads the 8.7 MB bank on demand. Both banks work offline from the ZIP. Your browser remembers the choice across scores and sessions.

In **Audio → Playback source**, choose **Synth audio** or **Recording**. Load the recording in **Media Sync** first. You can then switch sources from Audio with the editor closed. Switching pauses playback and starts a fresh Realtime attempt. Your sync points stay in place. The trainer remembers the two volume levels separately. The switches for practice and backing tracks control what you hear from the synth. Expand **Synth options** for the sound bank and playback pitch. On narrower screens, **More** also contains **Tempo** and **Loop**.

To start over, choose **Reset timing** beside **Load / options** on the first row of Media Sync. Confirm to clear the current timing, drafts and undo history. You keep the score, recording and saved profiles. The new alignment starts with just Start and End.

Synth playback pitch shifts the synthesized sound only. It does not transpose the written score, tab, MIDI targets or recordings.

**Media Sync** lets you align local audio/video, direct media URLs, YouTube or embedded score audio with your score. Loading a recording automatically selects **Recording**, without starting playback; choose **Synth audio** to switch back. While the sync editor is open, Play previews your alignment. Grading, score feedback, fretboard targets and loops are paused. Switching to Synth audio keeps the editor open. Choose **Finish editing / Return to practice** (or the editor's ×), then **Play**, to practice with your selected source and restored loop. Alignment stays available; save the profile to keep unsaved changes after reloading. In Wait, the recording stays paused/muted while solved targets can advance video.

While editing, the fretboard is temporarily hidden to leave room for the timeline. Your saved display choices return when you finish. Choose a **score measure** in the top (purple) lane and **recording seconds** in the bottom (red) lane. **Use playhead** copies the current recording position into **Time to apply (s)**. **Add/Update sync point** saves that value and pauses. The seconds arrows move by 0.01 s, and you can type three decimal places. Use **Fit music** for the synced passage, **Fit selection** for the chosen recording times or **Fit recording** for the whole file. Timestamps stay sharp and show finer time intervals as you zoom in. **Paste sync points** is under **Load / options**.

In **Sync points**, type a time or click **Use playhead**, then choose **Add sync point** or **Update sync point**. The **±50 ms** buttons beside **Move/Stretch** move an existing point immediately from its current time. The label above the buttons shows what will move. Open **Move/Stretch** to change it. **Drag / nudge** starts with **Move one point**. **Move all** and **Move selected section** shift points together and keep their spacing. If the passage lines up at its end, choose **Stretch selected section**. For example, choose points 3 through 10 and drag point 3. Point 10 stays fixed, and points 4–9 adjust in proportion to their original recording times. The nudge arrows also work on point 3. All moves respect neighboring points and recording boundaries. One Undo restores the entire edit.

If ordinary imported sync points do not fit, valid score and recording files can still load. The sync editor opens with a warning so you can align them manually. The rejected timing is not applied or automatically stretched; ordinary rejected point data is available under **Load / options → Paste sync points** for reference. A failed timing-only update leaves the existing alignment unchanged. Review the alignment before finishing editing and saving a profile.

Lessons imported with explicit explanation timing can play their spoken breaks without grading. The score waits until the music resumes; **Skip to music** jumps past the break. In Media Sync, choose a break and **Listen to explanation** to hear it in Preview. Wait mode stays silent and moves directly between musical targets. Import review shows the lesson, score, recording and any repeat adjustment. **Import lesson** confirms the selected recording; local recordings require choosing a file first. This timing is read-only in the point editor; import a revised lesson to change it. **Save profile** preserves the full plan, and switching to Synth audio restores the original score playback. Unsupported or mismatched explanation plans are rejected instead of guessed.

Incoming lessons open automatically unless you previously chose to review them in this browser. Local recordings still require choosing a file and clicking Import. Playback stays paused and saving remains your choice.

An explicitly imported **Draft timing** opens an optional recovery panel in Media Sync. Play the recording continuously beside the score, drag section boundaries or anchors, and use Undo/Redo. The usual blue playhead follows the draft recording during editing preview; missing endpoints stay unplaced. Missing endpoints and unresolved passages stay ungraded; choose **Use reviewed timing** only after review and validation. **Export draft** keeps the original timing/evidence and your edits. Ordinary imports do not show this panel.

Matched lessons can also contain **Unscored breaks** that are separate from spoken explanations. Listen through them or choose **Skip to music**; grading pauses during the break. Verified silent score measures may be skipped for that recording only. The original score and its synthesized playback stay intact, and notes are never stretched across these breaks.

Clicking notation or tab also chooses that score target in the sync editor while preserving the red dashed recording time. The black line follows playback/seeking. Clicking a timeline triangle selects that specific measure/beat and repeat pass, moves the sheet cursor and black playhead to its mapped recording time, and preserves the red dashed time. Sheet clicks follow native repeat navigation; check the Measure selector and choose a numbered repeat triangle if needed. Add/Update pairs that target with the red time.

Opening Media Sync also opens **Load / options** when no recording is loaded. Once a recording is attached, reopening takes you straight to the editor. Use **Unload recording** beside the recording name to disconnect it. Open **Load / options → Alignment help & waveform** for detailed instructions. Double-click the panel's top divider to restore its smaller default height.

Video starts **Left of score** on first use. Change it in Media Sync → Load / options → Video & editor layout → Video placement; your saved choice is remembered, and a saved sync profile can restore its own placement. Narrow screens stack the panels. See the [media guide](docs/MEDIA-SYNC.md) for detailed alignment instructions. Local recordings can work offline; linked online sources need a connection.

While practicing in **Realtime**, clicking or scrubbing the recording timeline keeps playback running if it was already playing. If you are paused, seeking leaves it paused. Seeking still follows the usual practice-result reset rules. Wait mode stays silent.

With **Loop off**, Realtime lets the entire recording play, including material before and after the synced score. Practice results finish at the last measure while the video continues. Shaded sections of the recording timeline mark **Before synced music** and **After synced music**; those sections are not graded. Pause and resume there without losing your video position or completed result. Seeking back into the music follows the usual practice-reset rules. Enabled practice loops still repeat their selected measures, and Wait behavior is unchanged. These boundaries follow your saved alignment; the app does not automatically detect spoken introductions or endings. Original Guitar Pro files and sync points are not modified.

Sync follows the score's playback order, including repeats, alternate endings and recognized D.C./D.S./Coda/Fine markings. Each return to a written measure has its own position on the recording timeline. Your recording must follow the same musical order; add sync points at the appropriate passes when alignment needs adjustment.

YouTube loading may take a few seconds while the video length becomes available. If a video returns **code 150** on `http://127.0.0.1:8081/`, try the same server at [http://localhost:8081/](http://localhost:8081/) and load the same score/link. This resolved the tested All Of Me video; other videos may behave differently. These addresses have separate browser libraries and preferences: your original data stays at the original address. Use Backup Library/Import Library if you want to transfer saved scores and sync profiles. A video playing on youtube.com does not guarantee embedded playback in every context.

### Settings and saved choices

Settings selects the MIDI input and its mode/channel/bend configuration. Device settings save separately for each input. The last selected device can return automatically when reconnected; choosing None cancels that automatic selection.

Practice mode, Wait chord settings, feedback switches, display choices and master volumes are remembered in this browser. Use a consistent website address and port to keep access to those saved choices. Practice results are temporary. **Record MIDI & feedback** shows when recording is active. Recording a report leaves grading unchanged.

## Updating your local copy

Open **Help & Guide → Downloads & releases** to visit the [GitHub Releases page](https://github.com/ztbishop/guitar-trainer-studio/releases). Choose a named release and download **Source code (zip)** for a runnable local copy with its licenses, guide, demos and launchers. Beta releases are marked **Pre-release**. The [current project ZIP](https://github.com/ztbishop/guitar-trainer-studio/archive/refs/heads/main.zip) follows the latest work on the main branch and can include changes since a published release.

Local updates are manual. The app does not check for new versions or replace your files automatically.

**Updating to v1.12** brings the official alphaTab 1.9.0 reader. Some older Guitar Pro scores and recording alignments may need review before practice. Keep your pre-update backup and local recordings. Earlier Trainer versions may be unable to open new backups that include metronome corrections. See the [backup and recovery guide](docs/STOCK-READER.md).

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

The current stable release is [v1.12](https://github.com/ztbishop/guitar-trainer-studio/releases/tag/v1.12). Compatibility depends on score contents, browser and MIDI device behavior. Automated checks do not establish physical MIDI accuracy or every score/provider combination.

## Appendix: MIDI input options

I compared five inputs in Wait mode on the same passage from *The Life of a Fool*. It combines five-string jazz voicings, continuous down-up strumming and muted rakes (the X marks in the tab). I played a separate take with each input, and two with Guitarcatcher. I used forgiving MIDI tolerance settings throughout. Your guitar, touch and choice of music may give you a different experience.

On a narrow screen, scroll the chart sideways to see all columns.

| Option | Instrument and signal | What else is needed / limitations | Experience with this app |
| --- | --- | --- | --- |
| [Fishman TriplePlay](https://fishman.com/tripleplay-support/) | Six-string guitar; dedicated pickup converts separate string signals to MIDI. | Compatible pickup fit and device setup. Poly or per-string Hex output must match the app; this is not a bass pickup recommendation. | My TriplePlay Connect let me keep the down-up rhythm most easily. This was a particularly good take. On other runs I’ve seen the trainer show a fret one above or below the one I played in a dense chord. |
| [Nudist Audio Guitarcatcher](https://www.nudistaudio.com/guitarcatcher) | Polyphonic guitar audio to MIDI from a regular pickup. | Audio interface, plug-in host and a MIDI route to the browser. Select regular MIDI output and Poly input. | My software pick for chord practice. Both takes had fewer initially off-target attacks in the opening two measures than MIDI Guitar 3. Some chords still took a second strum, and Wait occasionally moved past a muted rake sooner than I expected. |
| [Jam Origin MIDI Guitar 3](https://jam.live/products/MG3/) | Guitar audio → polyphonic MIDI; software, no special pickup. | Audio interface plus MIDI routing to the browser. Use standard MIDI/Poly for ordinary guitar audio; MPE channels are not physical string channels. | I could get dense chords to register more readily by brushing across the strings. With my usual strum, Wait sometimes advanced past a muted X earlier than I expected. [Demo available](https://jam.live/downloads/). |
| [Direkt DSP Polygraph](https://direktdsp.com/products/polygraph/) | Guitar audio to polyphonic MIDI. | I used the standalone app with MIDI Out enabled and routed it to the trainer in Poly mode. | Muted rakes were the sticking point for me. Sometimes Wait stayed on an X until I played a pitched note. Other times it moved through the X sooner than I expected. |
| [Algoriffix Transkr](https://www.algoriffix.com/guide/transkr) | Guitar audio to polyphonic MIDI. | I used the standalone app with live conversion and a MIDI loopback port to the trainer. | I got MIDI into the trainer, but had trouble keeping the strumming pattern going. The opening two measures had more initially off-target attacks than either Guitarcatcher take. |
| [Jam Origin MIDI Bass 3](https://jam.live/products/MB3/) | Bass audio → MIDI/MPE; software optimized for bass. | Audio interface and MIDI routing. Check current note-range/polyphony limits; bass setup in this app remains unverified. | Not tested. |
| [MiGiC NX / MiGiC Poly](https://migic.com/products/guitar-midi) | Guitar audio → MIDI; NX is monophonic, Poly supports chord tracking. | Audio interface, compatible software host/setup and MIDI routing. No bass compatibility claim. | In an earlier, separate MiGiC Poly trial, I saw extra attacks while notes were ringing, which made my Wait results harder to interpret. I haven’t tried NX. [Demo available](https://migic.com/poly). |
| [Submarine SubSix](https://www.submarinepickup.com/pages/compare) | Six independent guitar **audio** channels; passive pickup, not a MIDI converter. | Multichannel audio input, breakout cabling and separate audio-to-MIDI conversion software. Submarine/SubPro have different routing; they are not equivalent six-channel MIDI devices. | Not tested. |
| [BOSS GK-5 / GK-5B + GM-800](https://www.boss.info/us/products/gm-800/) | Guitar or bass divided-pickup system; GM-800 provides guitar-to-MIDI output over USB or MIDI cable. | Compatible guitar/bass pickup, Serial GK cable and processor; the pickup alone is not a USB MIDI converter. Match outgoing channels to the app. | Not tested. |
| [Sonuus G2M V3](https://www.sonuus.com/products_g2m_spec.html) | Guitar or bass audio → monophonic five-pin MIDI. | MIDI-to-USB interface for the computer. Check the specific version, instrument mode, pitch-bend settings and current availability. | Not tested. |
| [REAPER ReaTune](https://www.reaper.fm/guides/ReaEffectsGuide.pdf) | Software pitch tracker with a MIDI-output option; a single-note experiment. | REAPER, an audio interface and MIDI routing. Included with REAPER; not a free standalone converter. Low-bass response and repeated-note attacks need testing. | Not tested; experimental route. |

**Monophonic** means one note at a time, not simultaneous chord recognition. Such converters may suit melody or single-note bass practice, but do not replace a polyphonic converter for simultaneous chord tracking. A product making a synth sound is not by itself evidence that it sends usable live MIDI to other apps.

Turning off feedback hides visual cues and leaves MIDI recognition, grading and Wait progression unchanged. For slower chord rakes, **Wait chords → One at a time** collects pitches without a time limit. **Together** still requires attacks within its selected chord window.

Whichever route you choose, confirm that it delivers live MIDI Note On/Off events at the expected pitches to an input your browser can select. A virtual MIDI port may be needed for software output. Try single notes, repeated same-pitch attacks, releases and the softest notes you normally play before testing chords; compare the converter's output with the app's diagnostics. Use a trial where available rather than buying on an untested compatibility assumption.

Bass entries are research pointers, not a claim of fully validated bass support. The app's configured Hex mapping is for six guitar strings; do not apply it to bass or MPE channels merely because several MIDI channels appear. Broader bass/position-mapping work remains separate from this comparison.

## License and source

Guitar Trainer Studio is free and open-source software under the **GNU Affero General Public License, version 3 or later (AGPL)**, with separately licensed components. You may use, modify and share it under the applicable licenses. It is provided **without warranty**. Copyright © 2026 ztbishop and contributors.

Read the [full license](LICENSE), browse the [application source](https://github.com/ztbishop/guitar-trainer-studio), or see [third-party licenses and source information](docs/LICENSING.md). Shared modified versions have source-sharing requirements; commercial use is permitted. alphaTab, its integration adaptations, fonts, sounds and the guide renderer retain their respective licenses. The original demo exercises are CC0. Your own scores and recordings keep their existing rights.

## For developers and contributors

For the owner: [GitHub license verification, release publishing and Pages setup](docs/PUBLISHING.md).

The app has no frontend build step. Keep native alphaTab rendering/playback and the existing MIDI/session boundaries. Start with [AGENTS.md](AGENTS.md), then [architecture](docs/ARCHITECTURE.md), [current status and to-do](https://github.com/ztbishop/guitar-trainer-studio/blob/dev/docs/TODO.md) and [development notes](https://github.com/ztbishop/guitar-trainer-studio/blob/dev/docs/DEV-NOTES.md). [Development setup and checks](https://github.com/ztbishop/guitar-trainer-studio/blob/dev/docs/DEVELOPMENT.md) covers the server, demos and guide. Detailed subsystem references include the [score library](docs/SCORE-LIBRARY.md), [fretboard](docs/FRETBOARD.md) and [media sync](docs/MEDIA-SYNC.md).
