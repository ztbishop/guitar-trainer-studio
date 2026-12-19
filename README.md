# Guitar Trainer Studio

[Open Guitar Trainer Studio](https://ztbishop.github.io/guitar-trainer-studio/) to read guitar tab and sheet music, slow down a song or loop a difficult passage. It’s free and runs in your browser. You can listen and play along with any guitar. Connect a MIDI input for note feedback, scoring and practice that waits for you.

[Set up a MIDI guitar](#getting-clean-midi-from-a-standard-guitar) · [MIDI setup guide](docs/MIDI-INPUTS.md) · [Built-in PDF tools](#built-in-pdf-tools) · [Media Sync](#media-sync) · [Run a local copy](#download-for-local-and-offline-practice)

Open **?** on the toolbar for these Quick start steps and links to the full guides.

## Quick start

1. Choose **Try a demo**. If a song is already open, choose **Scores → Demo Scores → First notes**.
2. Open **Practice**, choose **Realtime** and turn on **Listen only**. Close the menu and press **Listen** to hear the four measures.
3. In standard tuning, play the first measure on the thinnest string. Pick **open, fret 1, fret 3, fret 1** for E, F, G, F. Each lasts one beat.
4. With [MIDI connected](#getting-clean-midi-from-a-standard-guitar), choose **Practice → Wait for Me**. Go back to the beginning and press **Play**. The cursor waits for each pitch. If you miss one, try it again.
5. Once you can play the phrase, switch to **Realtime** with **Listen only** off. Lower the speed under **Tempo** and play through without stopping.

Try **Easy chords** for strumming or **Gentle picking** for fingerpicking. On a small screen, look in **⋯ More** for tools that no longer fit on the toolbar.

## Getting clean MIDI from a standard guitar

Guitar Trainer reads the MIDI notes sent by a pickup or converter. Plugging your guitar into an audio interface alone supplies sound. You need a separate converter to turn that sound into notes.

| My recommendation | What to use it for | Guitar Trainer setting |
| --- | --- | --- |
| [Fishman TriplePlay](https://fishman.com/tripleplay-support/) | My first choice for a six-string guitar. The pickup tracks each string separately. I had the best results keeping a steady strum with TriplePlay Connect. | **Hexaphonic (6 channels)** for per-string output |
| [Nudist Audio Guitarcatcher](https://www.nudistaudio.com/guitarcatcher) | My software pick for a regular pickup and audio interface. It can recognize chords, though I sometimes needed a second strum where the Fishman tracked the first. | **Poly / single channel**, listen to **Any** |

### Connect a Fishman TriplePlay

1. Set TriplePlay to [Multi-Channel (Mono Mode)](https://fishman.com/wp-content/uploads/2024/12/TriplePlayUtility-UserGuide.pdf#page=13). It uses channels 1–6, starting with **high E on channel 1**.
2. Open the trainer in a browser with Web MIDI support, such as desktop Chrome. Allow MIDI access. Choose **Set up MIDI guitar** or **Settings → Input device**, then select the TriplePlay input.
3. Select **Hexaphonic (6 channels)** and enable **Reverse channel order**. Check that **Base string channel** reads **6**. That field asks for the *lowest* string. From low E to high E the order should read **6, 5, 4, 3, 2, 1**.
4. Pluck a string and look for **MIDI active**. To verify the order, use **Settings → Diagnostics → Show MIDI debug**. Play low E, then high E separately and check for channels 6 and 1. Match **Pitch-bend range** to your device.

If the pickup sends every string on one channel, choose **Poly / single channel** until you switch the device to per-string output.

### Connect Guitarcatcher

Run Guitarcatcher in a compatible plug-in host. Feed it a clean, dry guitar signal from your interface. Use regular MIDI for notes and chords or **MPE** to send pitch changes. Route the output to a MIDI port the browser can see, using a virtual loopback port if needed. Select that port in **Settings**, choose **Poly / single channel → Any** and try one note before a chord.

[Recommended settings for Fishman TriplePlay, Guitarcatcher and MIDI Guitar 3](docs/MIDI-INPUTS.md#choose-a-setup-for-your-playing) · [Playing tests](docs/MIDI-INPUTS.md#playing-tests)

### Test pitch without a song

Match **Settings → Pitch-bend range** to your converter. Choose **±2, ±12, ±24 or ±48 semitones**. The default is ±12. The browser remembers the range for each input.

Open **Settings → Diagnostics**. Pick one string, slowly bend it partway toward the next fret’s pitch and release. Repeat a few times. Look for **Fine pitch detected** beside **Diagnostics**. If you see **Semitone steps only**, check the range and try continuous pitch output, such as **Smooth** on TriplePlay. **Reset** clears the test without affecting your practice. [See the readings and how to interpret them](docs/MIDI-INPUTS.md#check-live-pitch-without-a-song)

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

Open **Practice** and find **MIDI tolerance**. Click **?** to return to this guide or **Presets…** to compare settings. Try **General** for mixed playing, **Chords** for strumming and muted beats, or **Soloing** for scales and cleaner individual attacks. Fishman Hex in Wait starts with Chords on first use. Saved choices take priority.

Choose **Bend and slide gauges ↓** near the top of MIDI tolerance to jump to these controls.

- **[Slide guitar](docs/PLAYER-REFERENCE.md#slide-guitar)** starts at **Off · Standard (fretted)**. Choose **Balanced (±25 cents)** to turn it on for bottleneck playing. Precise and Forgiving also turn it on. Slide into a single note and hold briefly inside the green band.
- **[Bend accuracy](docs/PLAYER-REFERENCE.md#bends-pre-bends-whammy-and-vibrato)** starts at **Forgiving**, which accepts the full written range. Choose **Moderate** for halfway or **Accurate** to reach the target.
- **[Slide gauge](docs/PLAYER-REFERENCE.md#when-the-gauges-appear)** defaults to **Written slides only** in Standard and **All eligible notes** in slide guitar. Choose either setting or **Off** in each mode. The browser remembers both choices separately. **Show live bend feedback** has its own saved switch and starts on.
- Click a written slide or bend to see the target before you play, even with MIDI offline. During practice, the dot follows individual MIDI notes even with **Ignore bends** selected. Match the pitch-bend range to see movement between notes. Gauge settings leave grading alone.
- **Gauge position** defaults to **Near active measure** in notation and PDF. **Gauge background** starts at 75%. The browser saves both choices independently of MIDI presets and grading.

**Pitch steps** on the Settings button means recent MIDI shifts landed only on semitones while slide guitar or Accurate bends were enabled. [Test your input](#test-pitch-without-a-song) before tightening the tolerance.

If a held note briefly reads one fret high or low, try **MIDI tolerance → Allow pitch to settle** at **80 ms** for chords. Match **Settings → Pitch-bend range** to your converter. Poly needs just one note sounding on the correcting channel.

If a squeak keeps counting as a note, try **Ignore brief off-target notes** at **30 ms**. Both settings can hide a genuine quick mistake. Compare the same two measures before and after changing one setting. Changing tolerance starts a fresh attempt.

[See what each tolerance control forgives](docs/PLAYER-REFERENCE.md#practice-and-midi-input-tolerance)

### Tempo and Loop

1. Lower **Tempo** to 70–80% and turn on **Metronome** if it helps. Adjust the **Play** and **Resume** count-ins separately.
2. Drag across the score, or set the first and last measures under **Loop** and choose **Enable Loop**. Include a measure before the difficult part to practice the transition.
3. Pause and open the status button beside **Settings** for **Practice results**. Choose a suggested **Loop to review**. **History** keeps up to 50 completed attempts and loop passes with MIDI input.

### Sound and display

Use **Audio** to turn the practice part down and leave the backing tracks on. In **Display**, adjust zoom, auto-scroll and the virtual fretboard. Try **Beat + Bar** to see upcoming notes or **Beat** for fewer hints. Left-handed display changes the view while keeping the same MIDI channels.

## Scores and your library

Choose **Scores → Open File** for Guitar Pro, MusicXML, compressed MusicXML (MXL) or a MIDI file. Guitar Pro with written tab is a good starting point for fingerings. Check the tuning, capo and main track before practicing.

- **Save to Library** keeps the score in this browser. Use folders and search to find it later. Opening a file alone doesn’t save it.
- **Scores → Library backup & restore → Backup Library** downloads your saved scores, profiles, loops and practice history. Keep original recordings separately. The backup holds recording references, so you may need to reconnect files.
- To move computers or change website addresses, use **Import Library (Merge)**. Check the browser profile, address and port if your library looks empty. The hosted site, `localhost` and `127.0.0.1` have separate storage.

### Where to find music

Try the [Guitar Pro free tabs](https://www.guitar-pro.com/free-tabs) or [Michel Lelong’s Music House](https://www.michel-lelong-music-house.com/en/free-tablatures/). When buying music, check whether the download includes a playable score. You can also export MusicXML from a notation editor.

## Built-in PDF tools

Read your original sheet music while the trainer follows the beat. You can mark measures, follow individual notes and see feedback on the printed page right in the browser. To return to these steps, open **Scores** and click **?** beside **PDF**.

**Try it with First notes.** Download the [one-page PDF](docs/examples/First-notes.pdf). If GitHub shows a preview, use **Download raw file**. Open **Scores → Demo Scores → First notes**, then choose **Scores → PDF → Attach PDF or images…** and select the download. The score supplies the pitches and timing. The PDF supplies the page you read.

For your own music, you can start with **Scores → Open File** and select the PDF. Choose **Open matching digital score…** for a Guitar Pro, MusicXML or MIDI file, or **Attach to current score** if the right score is open. This pairing supports **Wait for Me** and MIDI grading. [Have a PDF without a matching score?](#if-you-only-have-a-pdf)

### Mark measures and follow the beat

1. Choose **Find boxes in score**. For First notes, expect four boxes, each covering the notation and tab. If a barline is missing, choose **Correct this page**, make the correction and return to **Review whole score**.
2. Choose **Use score boxes** to accept the results. For manual marking, drag around each measure and choose **Done marking**. Reopen **Scores → PDF → Mark measures** to trim either end of a line. For a gap between measures, tap their shared **↔** and drag the arrows apart. Choose **Done marking**.
3. Choose **View → PDF** to read the page alone or **View → Side by side** to compare it with the digital score. Click a marked measure and press **Play**.
4. Under **Scores → PDF → Practice markers**, keep **Measure box** and **Beat markers & feedback** on. Turn on **Precise note cursor** to follow matched notes and chords. Dashed marks show estimated positions.

![First notes PDF with green marks above six correct notes and a blue cursor on beat three of measure two](docs/images/pdf-markers.png)

In this **Wait for Me** example, the blue box surrounds measure 2. The six green marks show the notes already played correctly. The blue line is waiting for **fret 1 on the second string**. With MIDI and **Staff feedback** enabled, pause to review mistakes above the music.

If the cursor misses a note, choose **Scores → PDF → Add note positions…** (later **Edit note positions…**). Try **Find notes automatically** or **Place manually…**. Select the note, click its printed position and choose **Save positions**.

Choose **Scores → Save to Library** with the PDF attached to reopen both files together. [See how to fix boxes, map repeats and follow the printed score](docs/PLAYER-REFERENCE.md#attach-a-pdf-to-a-score) or [adjust individual note positions](docs/PLAYER-REFERENCE.md#place-notes-without-audiveris).

### If you only have a PDF

For an ungraded play-along, choose **PDF + recording** when you open the PDF. Check the boxes under **Mark measures**, choose **Open audio or video…** and press Play. Click **Tap measure start** on the first beat of measure 1. Select measure 3 and tap again on its first beat. The trainer estimates the start of measure 2, and you can loop the first two bars. [Set up loops, repeats and breaks](docs/PLAYER-REFERENCE.md#practice-with-a-printed-pdf)

If you need grading and have no matching score, [compare conversion options](docs/PLAYER-REFERENCE.md#if-you-only-have-a-pdf). Check the notes and repeats before practicing.

### Photos and scans

With a score open, choose **Scores → PDF → Attach PDF or images…** for photos. For a tilted or faint scan, use **Clean up scanned PDF…**. Check the page order, crop and rotation before choosing **Use PDF**. [Prepare photos and scans](docs/PLAYER-REFERENCE.md#photos-and-scans)

### Optional desktop PDF analysis

[Audiveris](https://github.com/Audiveris/audiveris) can help create a practice score from printed standard notation or locate notes on the page. Install it separately and restart the bundled launcher for local analysis. With a matching score, choose **Scores → PDF → Add note positions… → Audiveris options**. On the website you can import an Audiveris MXL there. [Setup, import and correction steps](docs/PLAYER-REFERENCE.md#optional-desktop-pdf-analysis)

## Media Sync

Make a playable score follow a performance or a video lesson. [Try the illustrated Media Sync walkthrough](docs/MEDIA-SYNC.md) with a two-bar score and a 17-second recording. You can also open it with **?** beside **Media Sync** in **Load / options** or either editor.

### Play along with a recording

1. Open the matching score, choose **Media Sync** (the clapperboard) and load a local audio or video file. For one performance in a longer video, use **Sync Range → Part of recording** to mark its start and end.
2. Choose **Continuous** for one uninterrupted performance. It fills gaps between the first and last matched measures. Choose **Lesson** to leave explanations and pauses unscored. Click **Auto-sync**.
3. Press **Play** and check the beginning, middle and end. Adjust **Sync points** if the beat drifts. Use **Timed measures** when you need to move one measure’s start or end around a break. [Compare the two editors](docs/MEDIA-SYNC.md#which-editor-am-i-looking-at)
4. Choose **Save profile** to keep the timing, then **Finish editing** to restore grading and loops. Select **Recording** and practice in **Realtime**. **Scores → Save to Library** keeps the score and recording together.

For YouTube or a recording that can’t be analyzed, [place sync points by hand](docs/MEDIA-SYNC.md#sync-points).

## Download for local and offline practice

1. [Download the ZIP](https://github.com/ztbishop/guitar-trainer-studio/archive/refs/heads/main.zip) and extract the entire folder. Install [Node.js 22 or newer](https://nodejs.org/) for the included launchers.
2. In **Launchers**, open **Guitar Trainer - Windows.bat** or **Guitar Trainer - Mac.command**. Keep the launcher running. It opens [localhost:8081](http://localhost:8081/). Double-clicking `index.html` on disk won’t start the app.
3. Press **Enter** in the launcher to reopen the browser or **Ctrl+C** to stop the server. If you already use VS Code Live Server, serve the extracted folder directly.

The app, sounds, demos and player guides work offline with local files. Online videos and links need internet access. [Launcher help and Mac permissions](docs/PLAYER-REFERENCE.md#download-for-local-and-offline-practice)

### Updating your local copy

Back up your library first. Download and extract a fresh copy from [Releases](https://github.com/ztbishop/guitar-trainer-studio/releases), close the old launcher and start the new one. Use the same browser profile and address to keep your library and settings.

## Troubleshooting

| Symptom | Try this first |
| --- | --- |
| No notes register | Allow MIDI access, select the input and check **MIDI active**. Confirm the converter sends MIDI to the browser. |
| Wait gets stuck | Check the track and tuning. Try **One at a time** and pick each pitch again. A muted **X** needs a fresh MIDI attack. |
| Every note looks late | Check the audio path, then increase **Settings → MIDI input latency (ms)** in small steps and repeat a steady phrase. |
| Playback is silent | Wait keeps accompaniment silent. Try Realtime, check **Audio → Playback source**, volumes and track mutes. |
| No grading or looping | Choose **Finish editing** in Media Sync and turn **Listen only** off. |

[Detailed player reference](docs/PLAYER-REFERENCE.md) · [Media Sync troubleshooting](docs/MEDIA-SYNC.md#when-something-sounds-wrong)

## License and source

Guitar Trainer Studio is free and open-source software under the **GNU Affero General Public License, version 3 or later (AGPL)**, with separately licensed components. It is provided **without warranty**. Copyright © 2026 ztbishop and contributors.

[Full license](LICENSE) · [Application source](https://github.com/ztbishop/guitar-trainer-studio) · [Third-party licenses and source information](docs/LICENSING.md) · [Development setup and checks](https://github.com/ztbishop/guitar-trainer-studio/blob/dev/docs/DEVELOPMENT.md)

The original demo exercises are CC0. Your own scores and recordings keep their existing rights.
