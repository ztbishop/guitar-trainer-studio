# Guitar Trainer Studio

[Open Guitar Trainer Studio](https://ztbishop.github.io/guitar-trainer-studio/) to read guitar tab and sheet music, slow down a song or loop a difficult passage. It’s free and runs in your browser. You can listen and play along with any guitar. Connect a MIDI input for note feedback, scoring and practice that waits for you.

[Set up a MIDI guitar](#getting-clean-midi-from-a-standard-guitar) · [MIDI inputs](docs/MIDI-INPUTS.md) · [Built-in PDF tools](#built-in-pdf-tools) · [Media Sync](#media-sync) · [Run a local copy](#download-for-local-and-offline-practice)

Open **?** on the toolbar for **Quick start**. Choose **Full Guide** there to return to this page.

## Quick start

1. **Try a demo** opens **First notes**. Find it alongside **Easy chords** and **Gentle picking** in **Scores → Demo Scores**.
2. In **Practice → Realtime**, turn on **Listen only**. Press **Listen** to hear the demo.
3. Pick **open, fret 1, fret 3, fret 1** on the thinnest string, one beat each (E, F, G, F in standard tuning).
4. With [MIDI connected](#getting-clean-midi-from-a-standard-guitar), choose **Practice → Wait for Me**. Press **Play**. The cursor waits for each pitch.
5. **Realtime** with **Listen only** off grades you at tempo. Use **Tempo** to slow down or **Loop** to repeat a passage.

**Scores → Open File** accepts Guitar Pro, MusicXML (including MXL) and MIDI. Pair a PDF with a score. Use **Media Sync** to follow audio or video.

In **Scores**, [Import text TAB](#practice-from-text-tab) turns pasted tab or a `.txt` file into a playable guitar or bass score.

## Getting clean MIDI from a standard guitar

Open [MIDI inputs](docs/MIDI-INPUTS.md) for setup steps, [software trials](docs/MIDI-INPUTS.md#try-before-you-buy) and [playing tests](docs/MIDI-INPUTS.md#playing-tests). For feedback and **Wait for Me**, use a MIDI pickup or software that converts guitar audio to MIDI. An audio interface alone supplies sound.

### Connect a Fishman TriplePlay

On first use, the trainer can select a connected **Fishman Connect** or **TriplePlay Connect** and set **Hexaphonic (6 channels)** from 6 down to 1. [Check the string order](docs/MIDI-INPUTS.md#connect-a-fishman-tripleplay) before you play. You can change the input or channel order in **Settings**.

### Connect Guitarcatcher

With a regular pickup and an audio interface, [route the plug-in’s MIDI output](docs/MIDI-INPUTS.md#connect-guitarcatcher) to the trainer. Choose **Poly / single channel** and listen to **Any** channel.

### Test pitch without a song

Open **Settings → Diagnostics** and bend one note slowly. [Check the pitch reading](docs/MIDI-INPUTS.md#check-live-pitch-without-a-song) before practicing bends or slides.

## Practice modes and feedback

Choose the guitar line you want to play under **Practice → Main track**. If a melody and bass line are separate tracks, use **Parts** to practice both. Start with just one if you’re learning the arrangement.

| Choose | When to use it | What to expect |
| --- | --- | --- |
| **Realtime → Listen only** | Hear the arrangement or play along freely | Playback runs without grading. |
| **Wait for Me** | Learn pitches and chord shapes | Accompaniment stays silent. **One at a time** collects chord notes at your pace. **Together** starts with a 200 ms window for a strum. |
| **Realtime** | Practice rhythm with feedback | The cursor keeps moving. Aim to play the written pitches during their notes. |

![Practice view with the score, tab and virtual guitar fretboard](docs/images/practice-overview.png)

### Read the feedback

In the picture, the blue beat cursor is on fret **2** of the D string. Find the blue **E** at that same spot on the fretboard. Gold outlines help you prepare for the other notes. You can follow those hints even with no MIDI device connected.

With MIDI connected, green shows a correct note. Red shows a note the trainer counted as a mistake. Pause to look back at the staff and tab.

**Both Poly and Hex grade pitch.** The right pitch on another string can count. Hex provides string information for the display. Poly can only estimate a possible fret, so a red fret number may differ from where your finger was.

For a marked [slide, hammer-on or pull-off](docs/PLAYER-REFERENCE.md#slides-hammer-ons-and-pull-offs), pick the first note and play through to the second. Match **Settings → Pitch-bend range** to your device. In Poly, mute other ringing strings so the trainer can follow one pitch. For these techniques and written bends, Poly allows connected MIDI notes to overlap by up to **15 ms**, even with **Ignore bends** selected.

A ringing string, a squeak or a missed chord tone can make MIDI disagree with what you heard. Showing every overlay can make the same tracking error appear in several places. Under **Practice → Visual feedback**, try keeping staff feedback and tab highlights on while turning off **Estimate incorrect frets (Poly)** or **Incorrect fret numbers**. Hiding a mark leaves the grade unchanged.

### Practice and MIDI input tolerance

Open **Practice → MIDI tolerance → Presets…** to compare settings. Try **General** for mixed playing, **Chords** for strumming and muted beats, or **Soloing** for scales and cleaner individual attacks. With your MIDI input selected, **Apply** under **Chords** allows up to four ringing notes on repeated chords and ignores off-target notes shorter than 50 ms. Saved custom presets stay intact.

When comping, give each muted **X** its own stroke. Leave **Group notes from the same strum** on. With **Chords**, strike at least two notes again on a six-note repeat. In Wait, **Count ringing notes before X** lets Poly and Hex move on with three confirmed notes on a repeated four-note chord. The fourth still counts as missed if absent. **Keep going after a missed X** lets Wait count one miss and grade the next full repeat if all the chord notes stopped together on the muted beat. If a brush across extra strings earns a repeat in Hex, choose **Skipped strings only** for stricter grading. See [held notes and muted strums](docs/PLAYER-REFERENCE.md#chords--strums).

Choose **Presets… → Save current…** to name your settings in this browser. Choose a name from **My presets** to preview it, then **Apply** under **Saved** to switch. [Managing presets](docs/PLAYER-REFERENCE.md#practice-and-midi-input-tolerance)

**Ignore extra chord strings** works in both Hex and Poly. With strum grouping on, Poly uses the written chord and nearby pitches to estimate a brush. If an intentional extra note goes unmarked, try **Skipped strings only** or turn the setting off.

Use the checkbox to turn a tolerance on or off. The dropdown beside it remembers your last choice. Hover over ⓘ for help or click or tap to keep it open. Gray settings are unavailable in the current setup.

- **[Slide guitar](docs/PLAYER-REFERENCE.md#slide-guitar)** starts unchecked for standard fretted playing. For bottleneck playing, check it under **Bend and slide grading** and try **Balanced (±25 cents)**. Slide into a single note and hold briefly inside the green band.
- **[Bend accuracy](docs/PLAYER-REFERENCE.md#bends-pre-bends-whammy-and-vibrato)** starts at **Forgiving**, which accepts the full written range. Choose **Moderate** for halfway or **Accurate** to reach the target.
- **[Show slide gauge](docs/PLAYER-REFERENCE.md#when-the-gauges-appear)** defaults to **Written slides only** in Standard and **All eligible notes** in slide guitar. Uncheck it to hide the gauge. Both modes remember their own choices. **Show bend gauge** has a separate switch and starts on.
- Click a written slide or bend to see the target before you play, even with MIDI offline. During practice, the dot follows individual MIDI notes even with **Ignore bends** selected. Match the pitch-bend range to see movement between notes. Gauge settings leave grading alone.
- **Gauge position** defaults to **Near active measure** in notation and PDF. **Gauge background** starts at 75%. The browser saves both choices independently of MIDI presets and grading.

**Pitch steps** on the Settings button means recent MIDI shifts landed only on semitones while slide guitar or Accurate bends were enabled. [Test your input](#test-pitch-without-a-song) before tightening the tolerance.

If a held note briefly reads one fret high or low, try **MIDI tolerance → Allow held notes to settle into pitch** at **80 ms** for chords. Match **Settings → Pitch-bend range** to your converter. Poly needs just one note sounding on the correcting channel.

If one pick registers twice in Hex, check **Filter tracking spikes and retriggers**. If a squeak counts as a wrong note, try **Ignore brief off-target notes** at **30 ms**. Both settings can hide a genuine quick mistake. Compare the same two measures before and after changing one setting. Changing tolerance starts a fresh attempt.

If one strum advances two chords in Wait, check **[Group notes from the same strum](docs/PLAYER-REFERENCE.md#chords--strums)**. If notes seem to disappear, **Settings → Record MIDI & feedback** saves a [report comparing incoming and logged attacks](docs/PLAYER-REFERENCE.md#midi-tracking).

[See what each tolerance control forgives](docs/PLAYER-REFERENCE.md#practice-and-midi-input-tolerance)

### Tempo and Loop

1. Lower **Tempo** to 70–80% and turn on **Metronome** if it helps. Use **Click volume** to hear the beat over the guitar. Adjust the **Play** and **Resume** count-ins separately.
2. Drag across the score, or set the first and last measures under **Loop** and choose **Enable Loop**. Include a measure before the difficult part to practice the transition.
3. Pause and open the status button beside **Settings** for **Practice results**. Choose a suggested **Loop to review**. **History** keeps up to 50 completed attempts and loop passes with MIDI input.

### Sound and display

Use **Audio** to turn the practice part down and leave the backing tracks on. In **Display**, adjust zoom, auto-scroll and the virtual fretboard. Try **Beat + Bar** to see upcoming notes or **Beat** for fewer hints. Left-handed display changes the view while keeping the same MIDI channels.

## Scores and your library

Choose **Scores → Open File** for Guitar Pro, MusicXML, compressed MusicXML (MXL), MIDI or guitar or bass text TAB (`.txt`). You can also drop a file on the empty score. For a text TAB, select or drop the matching `.mid` or `.midi` alongside it if you have one. Guitar Pro with written tab is a good starting point for fingerings. Check the tuning, capo and main track before practicing.

- In **Scores**, the **PDF** menu follows **Import text TAB**. **Save to Library** sits next to **Library backup & restore**. Use it to keep a score in this browser. Opening a file alone doesn’t save it.
- **Scores → Library backup & restore → Backup Library** downloads your saved scores, profiles, loops and practice history. Keep original recordings separately. The backup holds recording references, so you may need to reconnect files.
- To move computers or change website addresses, use **Import Library (Merge)**. Check the browser profile, address and port if your library looks empty. The hosted site, `localhost` and `127.0.0.1` have separate storage.

### Practice from text TAB

Text TAB import is **experimental**. Check the generated notes against the original, especially bends, repeats and timing. If the file contains several arrangements, select one complete version with its tuning and capo.

**Whole text** is the default for a new song. Under **Instrument**, select **Guitar · 6 strings**, **Bass · 4 strings** or **Bass · 5 strings**. Use the highest string first in the text. Standard bass tuning runs E A D G or B E A D G from low to high. Check the detected tuning and capo. Bass practice uses the lower sounding pitches.

Keep the tuning and symbol legend when pasting. The editor can restore complete groups of named strings if line breaks were lost. Lyrics, chords and comments can stay on the sheet. Only written fret rows become notes.

For two or three listed arrangements, look for **Use version 1**, **Use version 2** or **Use version 3**. For a duet with matching pairs of six-line groups, choose **Practice Guitar 1** or **Practice Guitar 2** to follow one part throughout. If only Guitar 2 covers the solos, only that part is offered. Only your selection goes into the draft, saved copy and PDF. **Undo last TAB correction** immediately restores the original. Check the tuning and any attached MIDI.

If **Whole-song repairs ready** appears, check the summary and choose **Apply repairs to draft**. To compare individual lines first, open **Review or change repairs**. If you see **Preview whole-song repairs**, open it to resolve the remaining choices. **Undo last TAB correction** immediately reverses a batch.

**Written TAB** plays each row once by default. In **Whole text**, highlight complete groups of strings and choose **Repeat section…**, or pick a named section. Set **Total plays** (including the first pass), choose **Add repeat**, then **Apply order**. A riff played 12 times appears once with a ×12 marking. Check suggested repeats and endings in [Preview repeat order](docs/PLAYER-REFERENCE.md#text-tab-and-optional-midi).

For long rows or uncertain timing, try **Even practice for Wait mode**. It divides the score into short measures with up to eight evenly spaced notes or chords each. You can include simple parenthesized ghost frets when the legend identifies them. Select **Wait for Me** in Practice to advance at your own pace. Realtime will use the same estimated spacing.

When **Use Notes Only** appears, check whether the preview covers the whole TAB or still needs corrections. The button switches **Import mode** for the current selection. It simplifies effects such as bends for practice and keeps the original text and PDF. Check **Review adjustments** for silent strings, chords and simplified effects. Use **Wait for Me** to practice once in written order. Switch back to **Standard** for repeat order or MIDI rhythm.

If **Whole text** still needs corrections, choose **Guide me in Notes Only** when offered. Check each choice against the music, compare the edits, then choose **Apply guided draft**. This updates the editable text and its PDF. **Undo last TAB correction** immediately restores your previous draft and settings.

Under **Review problems**, **Show** selects the strings and **Edit** jumps to a problem. Click **Preview TAB** after typing. Quick edits preview immediately. For example, if `29` means two notes, choose **Split as 2-9** when offered. Check the other strings for alignment.

For the complete song, keep **Whole text** and resolve all music warnings before practice. **Other ways to open the whole song** lists file and conversion options. **Ignore** skips one group. **Practice an incomplete score → Use playable rows** skips every flagged group, including any music in it.

To exclude other text, highlight it and click **Mark as non-music**. This applies to entire lines. Expand the non-music list to **Restore** one range or **Restore all lines**. Excluded lines stay in the editable text and full PDF, including lines outside the chosen passage. Only included music gets practice targets. Changing an excluded line can return it to practice, so preview after editing.

**Practice preview** shows one of three results for the selected passage.

- **Automatic** means you can start practice. Expand **Review automatic adjustments** when available to inspect repairs.
- **Playable with warnings** means you can play now. Expand **Review adjustments** and check the marked lines first, especially fret groupings, tuning and capo changes.
- **Correction required** means Written TAB needs an edit, a settings change or a smaller selection. You can still read the PDF.

Choose a location if a change occurs several times. **Show** selects the string group and **Edit** jumps to the original mark. After editing, click **Preview TAB**. Check **Other notation** for skipped notes and slides. The PDF keeps the printed notation.

1. Choose **Scores → Import text TAB** and paste the song. The preview runs automatically. **Written TAB** creates a playable score without a MIDI file. You can also use **Open File** or drop one UTF-8 `.txt` file onto the score or PDF. Add an optional `.mid` or `.midi` with the text or use **Add MIDI…**. A MIDI file opened alone goes straight to the regular MIDI player.
2. Choose **Whole text** or a heading such as **Chorus** under **Practice passage**. For an unlabelled passage, highlight one or more complete groups of strings and click **Use selected lines**. Keep the high string first and line up the vertical barlines.
3. Check tuning and capo, then click **Preview TAB**. Use the arrows to inspect each measure. Frets are relative to the capo. Choose a score and click **Open practice score**.
4. In **Practice → Wait for Me**, play the highlighted note or chord to advance. Reopen **Scores → Import text TAB** to switch passages during this session. Reloading or closing the trainer clears unsaved drafts.
5. To come back another day, choose **Scores → Save to Library** after opening the passage. This keeps the score, the full text PDF, the editable song, any MIDI you added, instrument, excluded lines, tuning, capo, selected lines and timing choice.
6. Find the song in **Scores**, open its **⋯** menu and choose **Edit text TAB…**. Pick another section, type corrections directly or click **Copy text** for the entire sheet. Preview and open the revised score, then save it. A change to the source, passage or score choice creates a separate entry and leaves earlier practice intact.

Opening the saved song normally goes straight to the playable score. Library backups, folder exports and **Download Trainer File** include the full editable text and any source MIDI, even for a short passage. Check those contents before sharing. Older scores saved without a source need one new import to enable editing.

| Score choice | What you practice |
| --- | --- |
| Written TAB | Written measures or the repeat order you apply, with automatic positions. Supported 3/8 marks can set the rhythm when Even practice is off. |
| TAB with MIDI rhythm | Turn off Even practice. Timing comes from matching MIDI. Written order uses the first pass of repeats. An applied order needs matching MIDI for all passes. |
| Original MIDI | Click **Open original MIDI** to open the entire performance with repeats. The PDF is for reference only, even if you chose a short passage. |

**Download practice MIDI** saves the selected passage with the same note starts as the generated score. Timing is estimated when no printed beat grid or matched MIDI is available. The two MIDI choices in the preview require a supplied file.

The importer reads frets 0–24. Confirm the tuning and capo before playing, especially when the string labels suggest an alternate tuning. Play both printed ends of a slide and the starting fret of a bend. Recognized chord shape tables and repeat instructions stay on the PDF. Chord names alone don’t specify fingering or rhythm.

Keep the song’s symbol key when pasting. It can tell the importer whether a mark means a rest, a bend or another note. Check any tuning instructions in the song itself, including prose that may be missing from the preview.

Expand **Review automatic adjustments** to see repairs. For **Playable with warnings**, open **Review adjustments** and check the lines marked **Check** first. Click **Show** to find a passage or **Edit** to select the original mark. Preview again after editing. Check repeated digits, held notes, staggered frets and harmonics. For a marked natural harmonic the score can show the sounding pitch at a higher fret. For an artificial harmonic with no specified overtone, practice the written base fret.

If the preview identifies two guitar setups, the parts play one after the other in written order. Use the tuning and capo in the preview and follow the frets in the generated score. The PDF keeps the original positions. Check any inferred guitar assignments. To practice one part as printed, select its lines and set its tuning and capo manually.

Long songs can go past 128 measures. A passage can contain up to 12,000 practice targets and 24,000 MIDI notes. The file limits are 120 KB of text, 3,600 lines, 150 columns per TAB line and 12 MB of MIDI. Longer prose wraps on the PDF.

### Where to find music

Try the [Guitar Pro free tabs](https://www.guitar-pro.com/free-tabs) or [Michel Lelong’s Music House](https://www.michel-lelong-music-house.com/en/free-tablatures/). When buying music, check whether the download includes a playable score. You can also export MusicXML from a notation editor.

## Built-in PDF tools

Read your original sheet music while the trainer follows the beat. You can mark measures, follow individual notes and see feedback on the printed page right in the browser. To return to these steps, open **Scores** and click **?** beside **PDF**.

**Try it with First notes.** Download the [one-page PDF](docs/examples/First-notes.pdf). If GitHub shows a preview, use **Download raw file**. Open **Scores → Demo Scores → First notes**, then choose **Scores → PDF → Attach PDF or images…** and select the download. The score supplies the pitches and timing. The PDF supplies the page you read.

If the score is already open, **drop the PDF onto the trainer**. It attaches to the current score. If there’s already a PDF, you’ll be asked before replacing it.

You can also drop the PDF and its matching Guitar Pro, MusicXML or MIDI score together, or choose the PDF in **Scores → Open File** and select **Open digital score…** or **Attach to current score**. This pairing supports **Wait for Me** and MIDI grading. [Have a PDF without a matching score?](#if-you-only-have-a-pdf)

### Mark measures and follow the beat

An amber dot on **View** means the PDF has no marked measures. **View → Mark measures** opens the tools and keeps your reading view selected. From **Notation**, the PDF appears until you choose **Done marking**.

1. Choose **Find boxes in score**. For First notes, expect four boxes, each covering the notation and tab. If a barline is missing, choose **Correct this page**, make the correction and return to **Review whole score**.
2. Choose **Use score boxes** to accept the results. For manual marking, draw each measure or draw several full rows. Choose **Tool → Split at click** and click the barlines. Check the saved count and choose **Done marking**. Reopen **Scores → PDF → Mark measures** to trim either end of a line. For a gap between measures, tap their shared **↔** and drag the arrows apart. Choose **Done marking**.
3. Choose **View → PDF** to read the page alone or **View → Side by side** to compare it with the digital score. Click a marked measure and press **Play**.
4. Under **Scores → PDF → Practice markers**, keep **Measure box** and **Beat markers & feedback** on. Turn on **Precise note cursor** to follow matched notes and chords. Dashed marks show estimated positions.

![First notes PDF with green marks above six correct notes and a blue cursor on beat three of measure two](docs/images/pdf-markers.png)

In this **Wait for Me** example, the blue box surrounds measure 2. The six green marks show the notes already played correctly. The blue line is waiting for **fret 1 on the second string**. With MIDI and **Staff feedback** enabled, pause to review mistakes above the music.

If the cursor misses a note, choose **Scores → PDF → Add note positions…** (later **Edit note positions…**). Try **Find notes automatically** or **Place manually…**. Select the note, click its printed position and choose **Save positions**.

Choose **Scores → Save to Library** with the PDF attached to reopen both files together. [See how to fix boxes, map repeats and follow the printed score](docs/PLAYER-REFERENCE.md#attach-a-pdf-to-a-score) or [adjust individual note positions](docs/PLAYER-REFERENCE.md#place-notes-without-audiveris).

### If you only have a PDF

Choose **Scores → PDF → Open PDF or images…**. Open a book, pick a recent PDF, or paste screenshots with **Ctrl+V** or **⌘V**. Choose **Select and arrange excerpts…** to make a shorter [practice sheet](docs/PLAYER-REFERENCE.md#make-a-practice-sheet). Use the original digital PDF for matching printed TAB frets.

For an ungraded play-along, choose **PDF + recording** when you open the PDF. Check the boxes under **Mark measures**, choose **Open audio or video…** and press Play. Click **Tap measure start** on the first beat of measure 1. Select measure 3 and tap again on its first beat. The trainer estimates the start of measure 2, and you can loop the first two bars. [Set up loops, repeats and breaks](docs/PLAYER-REFERENCE.md#practice-with-a-printed-pdf)

For grading without a matching score, try **Create practice score (experimental)** on standard notation. **homr in this browser** runs on your device. Its first scan downloads about 190 MB. Check the notes, sounding octave and repeats. [Compare conversion options](docs/PLAYER-REFERENCE.md#if-you-only-have-a-pdf) · [Browser homr licenses and source](assets/vendor/web-homr/credits.html)

### Photos and scans

With a score open, choose **Scores → PDF → Attach PDF or images…** for photos. For a tilted or faint scan, use **Clean up scanned PDF…**. Check the page order, crop and rotation before choosing **Use PDF**. [Prepare photos and scans](docs/PLAYER-REFERENCE.md#photos-and-scans)

### Optional desktop PDF analysis

With the [included launcher](#download-for-local-and-offline-practice), try **Official homr** first for printed notes. If you already installed it with Piano Trainer, Guitar can use that copy. To install or update a separate copy, open **Set up homr** in **Launchers**. [Setup and converter choices](docs/PLAYER-REFERENCE.md#create-practice-score-from-pdf-experimental)

[Audiveris](https://github.com/Audiveris/audiveris) can help create a practice score from printed standard notation or locate notes on the page. Install it separately and restart the bundled launcher for local analysis. With a matching score, choose **Scores → PDF → Add note positions… → Audiveris options**. On the website you can import an Audiveris MXL there. [Setup, import and correction steps](docs/PLAYER-REFERENCE.md#optional-desktop-pdf-analysis)

## Media Sync

Make a playable score follow a performance or a video lesson. [Try the illustrated Media Sync walkthrough](docs/MEDIA-SYNC.md) with a two-bar score and a 17-second recording. You can also open it with **?** beside **Media Sync** in **Load / options** or either editor.

### Play along with a recording

**Drop the files together** anywhere on the trainer. Include one digital score, one recording and, if available, the matching PDF and timing file. The order doesn’t matter. If the right score is already open, drop just the recording and timing. [Review supplied timing](docs/MEDIA-SYNC.md#open-a-timing-file) before using Auto-sync.

1. Open the matching score, choose **Media Sync** (the clapperboard) and drop a local audio or video file there or click **Choose audio / video**. For one performance in a longer video, use **Sync Range → Part of recording** to mark its start and end.
2. Choose **Continuous** for one uninterrupted performance. It fills gaps between the first and last matched measures. Choose **Lesson** to leave explanations and pauses unscored. Click **Auto-sync**.
3. Press **Play** and check the beginning, middle and end. Adjust **Sync points** if the beat drifts. Use **Timed measures** when you need to move one measure’s start or end around a break. [Compare the two editors](docs/MEDIA-SYNC.md#which-editor-am-i-looking-at)
4. Choose **Save profile** to keep the timing, then **Finish editing** to restore grading and loops. Select **Recording** and practice in **Realtime**. **Scores → Save to Library** keeps the score and recording together.

Already have sync points? Choose **Open timing…** in the editor or [drop a timing file](docs/MEDIA-SYNC.md#open-a-timing-file) on it. Review the points and choose **Apply sync points**. If **Match timing to recording** appears, check the extra passage and ending before accepting the timing.

For YouTube or a recording that can’t be analyzed, [place sync points by hand](docs/MEDIA-SYNC.md#sync-points).

## Download for local and offline practice

1. Open the [latest stable release](https://github.com/ztbishop/guitar-trainer-studio/releases/latest), choose **Source code (zip)** under **Assets** and extract the entire folder. Install [Node.js 22 or newer](https://nodejs.org/) for the included launchers.
2. In **Launchers**, open **Guitar Trainer - Windows.bat** or **Guitar Trainer - Mac.command**. Keep the launcher running. It opens [localhost:8081](http://localhost:8081/). Double-clicking `index.html` on disk won’t start the app.
3. Press **Enter** in the launcher to reopen the browser or **Ctrl+C** to stop the server. If you already use VS Code Live Server, serve the extracted folder directly.

The app, sounds, demos and player guides work offline with local files. Online videos and links need internet access. [Launcher help and Mac permissions](docs/PLAYER-REFERENCE.md#download-for-local-and-offline-practice)

Open **Help & Guide → About** to check your local version. The website shows **Web edition**. Open **Build details** for the identifier to include in a bug report.

### Updating your local copy

Back up your library first and keep your original recordings. Close other Trainer tabs before the library updates. Choose **Download latest release** in **Help & Guide → About**. Extract the new copy, close the old launcher and start the new one. Use the same browser profile and address to keep your library and settings. Older versions may be unable to open the updated library or backups with editable text TAB.

## Troubleshooting

| Symptom | Try this first |
| --- | --- |
| No notes register | Allow MIDI access, select the input and check **MIDI active**. Confirm the converter sends MIDI to the browser. |
| Wait gets stuck | Check the track and tuning. Try **One at a time** and pick each pitch again. A muted **X** needs a fresh MIDI attack for credit. For repeated chords try **Keep going after a missed X**. |
| Every note looks late in Realtime | Check the audio path, then increase **Settings → MIDI input latency (ms) · Realtime only** in small steps and repeat a steady phrase. |
| Playback is silent | Wait keeps accompaniment silent. Try Realtime, check **Audio → Playback source**, volumes and track mutes. |
| No grading or looping | Choose **Finish editing** in Media Sync and turn **Listen only** off. |

[Detailed player reference](docs/PLAYER-REFERENCE.md) · [Media Sync troubleshooting](docs/MEDIA-SYNC.md#when-something-sounds-wrong)

## License and source

Guitar Trainer Studio is free and open-source software under the **GNU Affero General Public License, version 3 or later (AGPL)**, with separately licensed components. It is provided **without warranty**. Copyright © 2026 ztbishop and contributors.

[Full license](LICENSE) · [Application source](https://github.com/ztbishop/guitar-trainer-studio) · [Third-party licenses and source information](docs/LICENSING.md) · [Development setup and checks](https://github.com/ztbishop/guitar-trainer-studio/blob/dev/docs/DEVELOPMENT.md)

The original demo exercises are CC0. Your own scores and recordings keep their existing rights.
