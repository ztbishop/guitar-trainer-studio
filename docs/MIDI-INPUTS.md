# MIDI inputs for Guitar Trainer Studio

[Full Guide](../README.md) · [Software trials](#try-before-you-buy) · [Choose a setup](#choose-a-setup-for-your-playing) · [Test live pitch](#check-live-pitch-without-a-song) · [Adjust MIDI tolerance](PLAYER-REFERENCE.md#practice-and-midi-input-tolerance)

## Two places to start

Guitar Trainer needs MIDI notes for grading and **Wait for Me**. A MIDI pickup can send those notes directly. A standard guitar plugged into an audio interface needs software to convert its sound into MIDI.

Open the trainer in a browser with Web MIDI support, such as desktop Chrome. Allow MIDI access, then choose **Set up MIDI guitar** or **Settings → Input device**. Select the input for your setup below. Hold a note and look for **MIDI active**. When you release it, look for **MIDI ready**.

### Connect a Fishman TriplePlay

I recommend **Fishman TriplePlay** for a six-string guitar. My TriplePlay Connect gave me the steadiest strumming on dense rhythm parts.

1. Check [pickup height and fit](https://fishman.com/tripleplay-support/). In [TriplePlay Utility](https://fishman.com/wp-content/uploads/2024/12/TriplePlayUtility-UserGuide.pdf#page=13), set sensitivity for your usual picking strength and choose **Multi-Channel (Mono Mode)**.
2. Open **Settings**. On first use, the trainer selects a single available **Fishman Connect** or **TriplePlay Connect** music input at startup. If needed, select the input yourself. Check **Hexaphonic (6 channels)**, **Reverse channel order** and **Base string channel → 6** for low E. [Saved choices](PLAYER-REFERENCE.md#settings-and-saved-choices) take priority, including **None**.
3. In **Settings → Diagnostics → Show MIDI debug**, pluck each open string separately. Check the channels against this table.

| String in standard tuning | Low E | A | D | G | B | High E |
| --- | --- | --- | --- | --- | --- | --- |
| MIDI channel | 6 | 5 | 4 | 3 | 2 | 1 |

If all six strings send on the same channel, choose **Poly / single channel** until you switch the pickup to per-string output.

#### Choose a Fishman Bend Mode

- **Trigger + Forgiving** works for strumming with occasional written bends. If a bend and release arrives as `5 → 6 → 7 → 6 → 5`, the trainer can group those connected notes within the written range as one bend.
- **Auto** is a starting point for songs that mix strumming and bends. It follows deliberate bends and tends to keep ordinary notes near a semitone.
- **Smooth + Moderate or Accurate** is the setup for practicing bend pitch and release. Smooth sends the pitches between semitones so the trainer can follow the movement and show it on the gauge.

Keep **Bend Range** at **±12 semitones** in both TriplePlay Utility and **Settings → Pitch-bend range** for all three modes. [Trainer bend grading](PLAYER-REFERENCE.md#bends-pre-bends-whammy-and-vibrato) · [Fishman’s Bend Mode guide](https://fishman.com/wp-content/uploads/2024/12/TriplePlayUtility-UserGuide.pdf#page=16)

#### Step and Trigger for strumming

**Bend Mode** changes what TriplePlay sends when it detects a pitch change on a string that is already ringing. For example, if it reads fret 4 and then moves to fret 5 during a strum, **Trigger** sends a new MIDI note for fret 5. **Step** moves the held note to fret 5 without sending a new note. That can change what the trainer sees as a new attack on a chord. Both modes send new notes for fresh picks or strums that the pickup detects. If quiet attacks go missing, check **Play Style** and string sensitivity. [Fishman’s Bend Mode guide](https://fishman.com/wp-content/uploads/2024/12/TriplePlayUtility-UserGuide.pdf#page=16) · [Fishman’s Play Style guide](https://fishman.com/wp-content/uploads/2024/12/TriplePlayUtility-UserGuide.pdf#page=11)

Start with **±12 semitones** in TriplePlay Utility and match it in **Settings → Pitch-bend range**. That spans an octave each way. A matched **±2** spans two semitones each way, with intermediate pitches still available in Smooth. Fishman documents the range as the scale for pitch-bend messages and Trigger as creating new notes at semitone changes. A narrower matched range has no documented benefit for retriggers. If only the trainer is lowered to ±2, a one-semitone bend from a ±12 source reads as about one-sixth of a semitone, which can distort the gauges and pitch-based grading. [Fishman’s Bend Range guide](https://fishman.com/wp-content/uploads/2024/12/TriplePlayUtility-UserGuide.pdf#page=15)

To isolate a retrigger, open **Settings → Diagnostics → Show MIDI debug**. Pick a string once, then bend it slowly without picking again. Look for a new note in Trigger or a pitch change in Step. Then compare the same short passage with repeated chords and muted strokes in both modes. Keep the range, tempo and tolerance settings fixed. Use **Smooth** for continuous pitch during bends and vibrato.

### Connect Guitarcatcher

[Nudist Audio Guitarcatcher](https://www.nudistaudio.com/guitarcatcher) is my software pick for chord practice with a regular pickup. I sometimes needed a second strum where the Fishman tracked the first.

1. Connect your guitar to an audio interface. Send a clean, dry signal to the plug-in in a compatible host.
2. Choose regular **MIDI** for notes and chords or **MPE** for pitch changes. Route the output to a MIDI port the browser can see. You may need a virtual loopback port.
3. Select that port in **Settings → Input device**. Choose **Poly / single channel → Listen to channel → Any**. Try one note before a chord.

For a timing check, play the same short pattern twice with the same audio settings. Compare the first full chord, repeats and muted strokes separately. A software converter can report a held pitch without sending a new attack when you strum it again. **MIDI input latency** shifts the timing of incoming attacks in Realtime. It cannot replace a missing attack. If a report says **Capture limit reached**, use a shorter excerpt. Pitch and pressure messages can fill the report before playback ends.

## Try before you buy

Use a free trial to play the same two measures with your own instrument. Try repeated notes, a full strum or your lowest bass notes. Check for missed or extra notes in **Wait for Me** before changing the trainer’s tolerance.

- [Guitarcatcher](https://www.nudistaudio.com/guitarcatcher) offers a 10-day trial.
- [Jam Origin’s trial](https://www.jamorigin.com/download/) includes **MIDI Guitar 3** and **MIDI Bass 3** in one installer. Playback pauses occasionally during the trial. I tried MIDI Guitar 3 in the [playing tests](#playing-tests). MIDI Bass 3 is untested here.

For repeated chords in Poly, try **Practice → MIDI tolerance → Presets… → Chords**. Keep **Group notes from the same strum** enabled. **Ignore extra chord strings** estimates brushes from the written chord shape and timing. Play a deliberate wrong fret and skip a strum to check the result with your converter. [How Poly handles chord repeats](PLAYER-REFERENCE.md#chords--strums)

## Choose a setup for your playing

Find your playing style, then use the **Guitar Trainer** column and the column for your converter. Under **Practice → MIDI tolerance → Presets…**, choose the **bold preset**. Set **Bend accuracy** and **Slide guitar** separately. Changing presets leaves both choices alone.

| Playing style | Guitar Trainer | Fishman TriplePlay | Guitarcatcher | MIDI Guitar 3 |
| --- | --- | --- | --- | --- |
| General playing | **General** · Forgiving bends · Standard slide | Auto, ±12 | MIDI | MIDI 1.0 Legacy |
| Chord comping | **Chords** · Forgiving bends · Standard slide | Multi-Channel (Mono Mode), Trigger, ±12 | MIDI | MIDI 1.0 Legacy |
| Lead guitar | **Soloing** · Forgiving bends · Standard slide | Smooth, ±12 | MPE | MPE + Glide, ±12 |
| Bend practice | **Soloing** · Moderate or Accurate bends · Standard slide | Smooth, ±12 | MPE | MPE + Glide, ±12 |
| Bottleneck slide | **Soloing** · Forgiving bends · Balanced slide (±25 cents) | Smooth, ±12 | MPE | MPE + Glide, ±12 |

**Standard** means the **Slide guitar** checkbox is unchecked. Keep it for written slides played with your fingers. If you want finer pitch feedback in expressive passages of a mixed song, use the lead guitar converter settings with the General preset. These are starting points. The [playing tests](#playing-tests) cover rhythm guitar.

- **Fishman TriplePlay Utility → Bend Mode.** See [Choose a Fishman Bend Mode](#choose-a-fishman-bend-mode) for the recommended trainer settings and [Step and Trigger for strumming](#step-and-trigger-for-strumming) for how to compare the modes.
- **[Guitarcatcher](https://www.nudistaudio.com/guitarcatcher/mpe-guide)** → **Output**. MIDI sends single-channel notes without pitch bends. MPE sends independent pitch changes. Check its output range before setting the trainer. Use **±48** only if the output matches.
- **[Jam Origin MIDI Guitar 3](https://jam.live/modules/modules/)**. [Set the tuning and gate](https://www.jamorigin.com/guide/quick-start/), add **MIDI Output** and select a port. For one channel, try **MIDI 1.0 Legacy**. For expressive playing, use **MIDI MPE** or **MIDI 1.0 Multichannel** with **Glide (pitch)** and **±12** on both ends. Bypass **Chromatic**, which can limit bends or send new notes.

**Route the MIDI.** If you use a recording app (DAW), preserve each note’s channel and its pitch bends all the way to the browser. Both trainer modes grade pitch.

- Choose **Hex** for fixed string channels such as TriplePlay **Multi-Channel (Mono Mode)**. [Fishman’s Poly mode](https://fishman.com/wp-content/uploads/2025/07/TriplePlay-Host-User-Guide.pdf#page=34) can bend one sounding string continuously. Additional ringing strings can make bends move in semitone steps.
- Choose **Poly / single channel → Listen to channel → Any** for TriplePlay **Single-Channel (Poly Mode)**, Guitarcatcher or MIDI Guitar 3 with an ordinary pickup. Keep **Any** for MPE (MIDI Polyphonic Expression), which can assign channels by note.

In Poly, some converters start the new MIDI note just before ending the old one. On written slides, bends, hammer-ons and pull-offs, the trainer allows up to **15 ms** of overlap on the same channel. For a hammer-on or pull-off the new note must match the destination exactly. This works automatically in Wait and Realtime, even with **Ignore bends**, and stays independent of MIDI tolerance presets. Keep other strings quiet. [Check the MIDI report](PLAYER-REFERENCE.md#slides-hammer-ons-and-pull-offs) to see the overlap.

**Match the range.** Set **Settings → Pitch-bend range** and your converter to the same value (**±2, ±12, ±24 or ±48 semitones**). The trainer starts at **±12** and saves the range per input. Too small a setting understates movement. Too large a setting exaggerates it. **Ignore bends** skips pitch-bend messages. If your converter sends a new MIDI note at each fret, the [slide and bend gauges](PLAYER-REFERENCE.md#when-the-gauges-appear) still move in steps. On a [written slide](PLAYER-REFERENCE.md#slides-hammer-ons-and-pull-offs) from fret 5 to 7, a connected step through fret 6 adds no penalty.

**First-use [settings](PLAYER-REFERENCE.md#practice-and-midi-input-tolerance)** depend on your setup. Fishman Hex in Wait starts with the Chords practice settings. Other setups start with General. The brief-note filter stays with each MIDI input. Select your input and apply **Chords** to allow four ringing notes on repeats and turn on the 50 ms filter. Switching modes alone keeps your filter choice. In Wait, **Chords** also enables **Keep going after a missed X** for steady repeated chords. An undetected muted strum still counts as one miss when Wait recovers. If a converter misses attacks entirely, check its sensitivity before relaxing grading.

- Leave **[Slide guitar](PLAYER-REFERENCE.md#slide-guitar)** unchecked (default) for fretted playing, including marked [slides, hammer-ons and pull-offs](PLAYER-REFERENCE.md#slides-hammer-ons-and-pull-offs). For bottleneck, check **Slide guitar** and choose **Balanced**. MIDI presets leave your slide and bend settings alone.
- **[Bend accuracy](PLAYER-REFERENCE.md#bends-pre-bends-whammy-and-vibrato) → Forgiving** (default) accepts any pitch from the lowest to highest written bend pitch. Try **Accurate** to practice reaching each destination in order.

## Check live pitch without a song

This test needs a real MIDI signal. To [preview the practice gauges](PLAYER-REFERENCE.md#when-the-gauges-appear) without connecting a guitar, select a written slide or bend in Standard mode. For bottleneck practice, slide guitar shows all eligible single notes by default. Targets appear even when **Ignore bends** is selected.

1. Select your input and match its range. Open **Settings → Diagnostics**. Mute all strings and press **Reset** if you have earlier readings.
2. Pick fret 5 on the B string once. Bend slowly toward the sound of fret 7 and release. Pause partway through the bend to check for pitches between frets.
3. Repeat a few times, then slide between those frets in both directions. Keep one note ringing on that channel. Check the pitch resolution beside **Diagnostics**. Press **Reset** between converter settings.

A slow bend is a better test of fine pitch than sliding a finger along actual frets, which can naturally produce steps.

| What you see | What to try |
| --- | --- |
| **Waiting for a note** | Check the input port and channel, then pick again. |
| **Notes only** | If you bent a string, check the converter’s pitch output and whether the DAW passes bends through. |
| **Keep testing** | Try another slow bend and release. The sample is still inconclusive. |
| **Semitone steps only** | The sample moved in whole frets. Try a slow, shallow bend. Check the settings above if you want finer intonation. |
| **Fine pitch detected** | The trainer received pitches between frets. Keep the pitch-bend range matched to your converter. |

The indicator describes this sample at the selected range. A range mismatch can mislead it. It cannot identify a converter mode or confirm your tuning.

**Warn about semitone steps** starts on. If the sample shows only semitone steps and you use slide guitar or **Bend accuracy → Accurate**, look for **Pitch steps** on the Settings button. Hiding the warning leaves the diagnostic reading and grading unchanged.

## Check the signal before changing the grade

1. Tune up. Use a clean input and put distortion, delay and reverb after conversion. Set input gain so quiet notes register and hard strums don’t clip. The trainer’s Audio volume affects what you hear.
2. Watch **Last MIDI event** while you play each open string. Try quiet and firm notes, two attacks on the same fret and a clean release. If soft notes disappear, check sensitivity and the converter’s input gate. If unused strings generate notes, mute them and check the gate again.
3. Try **Easy chords** in **Wait for Me → One at a time**. Brush across the strings slowly, then strum normally. **Together** requires the notes within a limited time, initially 200 ms.
4. If the pitches are right but the screen is busy, reduce **Practice → Visual feedback**. If a tracking artifact changes your score, compare [tolerance settings](PLAYER-REFERENCE.md#practice-and-midi-input-tolerance). A filter can forgive an extra note. It can’t recover a note that never arrived.

If MIDI briefly reports a neighboring fret and corrects while the string rings, try [Allow held notes to settle into pitch](PLAYER-REFERENCE.md#midi-tracking) under **Practice → MIDI tolerance**. Start with **80 ms** for comping. Poly needs one sounding note on that channel until the pitch settles.

Both channel layouts stay visible in Settings. Gray controls are unavailable for the current input. In **Practice → MIDI tolerance**, use ⓘ for help even when a setting is gray.

If a single pluck sends two signals on one string in Hex, check **Filter tracking spikes and retriggers**. For repeated chords, try **Ignore brief off-target notes** at **30 ms** if the report shows short extra pitches. Compare **50 ms** if they last longer. Play a deliberate wrong note too. A short mistake can disappear along with the tracking noise. Use **Presets… → Save current…** to keep your own combination.

## Playing tests

I compared five inputs in Wait mode on the same passage from *The Life of a Fool*. It combines five-string jazz voicings, continuous down-up strumming and muted rakes (the X marks in the tab). I played a separate take with each input, and two with Guitarcatcher. I used forgiving MIDI tolerance settings throughout. Your guitar, touch and choice of music may give you a different experience.

| Input | Signal and setup | Playing notes |
| --- | --- | --- |
| [Fishman TriplePlay](https://fishman.com/tripleplay-support/) | Six-string guitar; dedicated pickup converts separate string signals to MIDI. Compatible pickup fit and device setup. Poly or per-string Hex output must match the app; this is not a bass pickup recommendation. | My TriplePlay Connect let me keep the down-up rhythm most easily. This was a particularly good take. On other runs I’ve seen the trainer show a fret one above or below the one I played in a dense chord. |
| [Nudist Audio Guitarcatcher](https://www.nudistaudio.com/guitarcatcher) | Polyphonic guitar audio to MIDI from a regular pickup. Audio interface, plug-in host and a MIDI route to the browser. Select regular MIDI output and Poly input. | My software pick for chord practice. Both takes had fewer initially off-target attacks in the opening two measures than MIDI Guitar 3. Some chords still took a second strum, and Wait occasionally moved past a muted rake sooner than I expected. |
| [Jam Origin MIDI Guitar 3](https://jam.live/products/MG3/) | Polyphonic MIDI from a regular pickup and audio interface. Route MIDI to the browser and choose Poly with Any channel. | I could get dense chords to register more readily by brushing across the strings. With my usual strum, Wait sometimes advanced past a muted X earlier than I expected. [Free trial](https://www.jamorigin.com/download/). |
| [Direkt DSP Polygraph](https://direktdsp.com/products/polygraph/) | Guitar audio to polyphonic MIDI. I used the standalone app with MIDI Out enabled and routed it to the trainer in Poly mode. | Muted rakes were the sticking point for me. Sometimes Wait stayed on an X until I played a pitched note. Other times it moved through the X sooner than I expected. |
| [Algoriffix Transkr](https://www.algoriffix.com/guide/transkr) | Guitar audio to polyphonic MIDI. I used the standalone app with live conversion and a MIDI loopback port to the trainer. | I got MIDI into the trainer, but had trouble keeping the strumming pattern going. The opening two measures had more initially off-target attacks than either Guitarcatcher take. |

## Other options

These are alternatives to investigate. A monophonic converter handles single notes. For chords, look for polyphonic MIDI output. A divided pickup may provide separate audio signals that still require conversion. Confirm that the product can send live MIDI note events to another application.

| Input | Signal and setup | Playing notes |
| --- | --- | --- |
| [Jam Origin MIDI Bass 3](https://www.jamorigin.com/products/midi-bass-3/) | Converts bass audio to MIDI or MPE through an audio interface. Jam Origin describes tracking up to two notes at once. Route the MIDI to the browser. | Not tested. |
| [MiGiC NX / MiGiC Poly](https://migic.com/products/guitar-midi) | Guitar audio → MIDI; NX is monophonic, Poly supports chord tracking. Audio interface, compatible software host/setup and MIDI routing. No bass compatibility claim. | In an earlier, separate MiGiC Poly trial, I saw extra attacks while notes were ringing, which made my Wait results harder to interpret. I haven’t tried NX. [Demo available](https://migic.com/poly). |
| [Submarine SubSix](https://www.submarinepickup.com/pages/compare) | Six independent guitar **audio** channels; passive pickup, not a MIDI converter. Multichannel audio input, breakout cabling and separate audio-to-MIDI conversion software. Submarine/SubPro have different routing; they are not equivalent six-channel MIDI devices. | Not tested. |
| [BOSS GK-5 / GK-5B + GM-800](https://www.boss.info/us/products/gm-800/) | Guitar or bass divided-pickup system; GM-800 provides guitar-to-MIDI output over USB or MIDI cable. Compatible guitar/bass pickup, Serial GK cable and processor; the pickup alone is not a USB MIDI converter. Match outgoing channels to the app. | Not tested. |
| [Sonuus G2M V3](https://www.sonuus.com/products_g2m_spec.html) | Guitar or bass audio → monophonic five-pin MIDI. MIDI-to-USB interface for the computer. Check the specific version, instrument mode, pitch-bend settings and current availability. | Not tested. |
| [REAPER ReaTune](https://www.reaper.fm/guides/ReaEffectsGuide.pdf) | Software pitch tracker with a MIDI-output option; a single-note experiment. REAPER, an audio interface and MIDI routing. Included with REAPER; not a free standalone converter. Low-bass response and repeated-note attacks need testing. | Not tested; experimental route. |

The trainer’s Hex mapping assumes six guitar strings. The bass entries are research leads. If a trial is available, test your own instrument with the music you intend to play.

[Return to setup](#two-places-to-start) · [Practice modes and feedback](../README.md#practice-modes-and-feedback)
