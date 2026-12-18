# Guitar Trainer Studio

[Open Guitar Trainer Studio](https://ztbishop.github.io/guitar-trainer-studio/) to read guitar tab and sheet music, slow down a song or loop a difficult passage. It’s free and runs in your browser. You can listen and play along with any guitar. Connect a MIDI input for note feedback, scoring and practice that waits for you.

[Set up a MIDI guitar](#getting-clean-midi-from-a-standard-guitar) · [Sync audio or video](docs/MEDIA-SYNC.md) · [Run a local copy](#download-for-local-and-offline-practice)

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

Run Guitarcatcher in a compatible plug-in host. Feed it a clean, dry guitar signal from your interface. Send its regular MIDI output to a MIDI port the browser can see, using a virtual loopback port if needed. Select that port in **Settings**, choose **Poly / single channel** and try one note before a chord.

[Compare other MIDI options and read the playing tests](docs/MIDI-INPUTS.md)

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

A ringing string, a squeak or a missed chord tone can make MIDI disagree with what you heard. Showing every overlay can make the same tracking error appear in several places. Under **Practice → Visual feedback**, try keeping staff feedback and tab highlights on while turning off **Estimate incorrect frets (Poly)** or **Incorrect fret numbers**. Hiding a mark leaves the grade unchanged.

### Practice and MIDI input tolerance

Open **Practice → Presets…** beside **MIDI tolerance**. Try **General** for mixed playing, **Chords** for strumming and muted beats, or **Soloing** for scales and cleaner individual attacks. Fishman Hex in Wait starts with Chords on first use. Saved choices take priority.

If a squeak keeps counting as a note, expand **MIDI tolerance** and try **Ignore brief off-target notes** at **30 ms**. It can also hide a genuine quick mistake. Compare the same two measures before and after changing one setting. Changing tolerance starts a fresh attempt.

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

### If you only have a PDF

Open the PDF to read it. To follow the notes and grade your playing, choose **Open matching digital score…** or **Attach to current score**. You can also pair printed pages with a recording for playback. If you have no digital score, [compare conversion options](docs/PLAYER-REFERENCE.md#if-you-only-have-a-pdf) and check the resulting notes and repeats before practicing.

### Photos and scans

For a photographed page, start with a straight, evenly lit image showing the whole system. [Prepare the pages and place measure boxes](docs/PLAYER-REFERENCE.md#photos-and-scans) to help the cursor follow the print.

### Optional desktop PDF analysis

For local analysis, install [Audiveris](https://github.com/Audiveris/audiveris) separately and restart the bundled launcher. With the matching score and PDF open, use **Scores → PDF → Add note positions… → Audiveris options**. On the hosted site, import an Audiveris MXL instead. [Setup, import and correction steps](docs/PLAYER-REFERENCE.md#optional-desktop-pdf-analysis)

### Where to find music

Try the [Guitar Pro free tabs](https://www.guitar-pro.com/free-tabs) or [Michel Lelong’s Music House](https://www.michel-lelong-music-house.com/en/free-tablatures/). When buying music, check whether the download includes a playable score. You can also export MusicXML from a notation editor.

## Play along with a recording

Open a score, choose **Media Sync** (the clapperboard) and load the matching audio or video. Choose **Continuous** for an uninterrupted performance or **Lesson** to keep spoken breaks unscored. Click **Auto-sync**, listen at the beginning, middle and end, then **Save profile** and **Finish editing**.

The editor pauses grading and practice loops. Open **?** beside **Media Sync** for the illustrated walkthrough in a new tab. For graded play along with the recording, choose **Recording** and practice in **Realtime**. Use **Scores → Save to Library** to reopen the score and recording together.

[Follow the illustrated Media Sync walkthrough](docs/MEDIA-SYNC.md) · [Choose between the two editors](docs/MEDIA-SYNC.md#which-editor-am-i-looking-at)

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
