# MIDI inputs for Guitar Trainer Studio

[Back to the player guide](../README.md) · [Set up a TriplePlay](../README.md#connect-a-fishman-tripleplay) · [Adjust MIDI tolerance](PLAYER-REFERENCE.md#practice-and-midi-input-tolerance)

## Two places to start

**For a dedicated pickup, I recommend Fishman TriplePlay.** My TriplePlay Connect gave me the most consistent results on dense rhythm parts. In [TriplePlay Utility](https://fishman.com/wp-content/uploads/2024/12/TriplePlayUtility-UserGuide.pdf#page=13), choose Multi-Channel (Mono Mode). Check string sensitivity using your normal picking strength. Follow [Fishman’s instructions](https://fishman.com/tripleplay-support/) for pickup height and fit.

Choose **Hexaphonic (6 channels)** and **Reverse channel order**. Confirm the base channel is **6** for low E. With the usual TriplePlay multichannel assignment, check each open string in **Settings → Diagnostics → Show MIDI debug**.

| String in standard tuning | Low E | A | D | G | B | High E |
| --- | --- | --- | --- | --- | --- | --- |
| MIDI channel | 6 | 5 | 4 | 3 | 2 | 1 |

**For an ordinary pickup, I recommend [Nudist Audio Guitarcatcher](https://www.nudistaudio.com/guitarcatcher).** Connect the guitar to an audio interface, run the plug-in in a compatible host and send its standard MIDI output to a port your browser can select. Choose that input under **Settings → Input device**, then **Poly / single channel → Any**. A virtual MIDI port may be needed. This is a useful way to try chord practice without fitting a pickup, although I had to repeat some strums.

**Choose the input mode by the signal.** Use Hex when each string has a fixed channel. Use Poly for a common note channel, including a TriplePlay in Single Channel mode. MPE can use several channels without assigning one to each string. Only use Hex if you can verify the string order. Both modes grade pitch.

For [slides, hammer-ons and pull-offs](PLAYER-REFERENCE.md#slides-hammer-ons-and-pull-offs), match **Settings → Pitch-bend range** to the converter in either mode. Keep just one note ringing on the moving note’s channel.

For [slide guitar](PLAYER-REFERENCE.md#slide-guitar), try a slow glide into one note. If the dot jumps a whole semitone at a time, check whether the converter can send continuous pitch changes. The trainer can only measure the pitch information it receives.

For [live bend feedback](PLAYER-REFERENCE.md#bends-pre-bends-whammy-and-vibrato), check that your converter sends pitch changes while the note rings. If it only sends separate notes, keep **Practice → MIDI tolerance → Bend accuracy** on **Forgiving**.

If MIDI briefly reports a neighboring fret and corrects while the string rings, try [Allow pitch to settle](PLAYER-REFERENCE.md#midi-tracking) under **Practice → MIDI tolerance**. Start with **80 ms** for comping. Poly needs one sounding note on that channel until the pitch settles.

## Check the signal before changing the grade

1. Tune up. Use a clean input and put distortion, delay and reverb after conversion. Set input gain so quiet notes register and hard strums don’t clip. The trainer’s Audio volume affects what you hear.
2. Watch **Last MIDI event** while you play each open string. Try quiet and firm notes, two attacks on the same fret and a clean release. If soft notes disappear, check sensitivity and the converter’s input gate. If unused strings generate notes, mute them and check the gate again.
3. Try **Easy chords** in **Wait for Me → One at a time**. Brush across the strings slowly, then strum normally. **Together** requires the notes within a limited time, initially 200 ms.
4. If the pitches are right but the screen is busy, reduce **Practice → Visual feedback**. If a tracking artifact changes your score, compare [tolerance settings](PLAYER-REFERENCE.md#practice-and-midi-input-tolerance). A filter can forgive an extra note. It can’t recover a note that never arrived.

## Playing tests

I compared five inputs in Wait mode on the same passage from *The Life of a Fool*. It combines five-string jazz voicings, continuous down-up strumming and muted rakes (the X marks in the tab). I played a separate take with each input, and two with Guitarcatcher. I used forgiving MIDI tolerance settings throughout. Your guitar, touch and choice of music may give you a different experience.

| Input | Signal and setup | Playing notes |
| --- | --- | --- |
| [Fishman TriplePlay](https://fishman.com/tripleplay-support/) | Six-string guitar; dedicated pickup converts separate string signals to MIDI. Compatible pickup fit and device setup. Poly or per-string Hex output must match the app; this is not a bass pickup recommendation. | My TriplePlay Connect let me keep the down-up rhythm most easily. This was a particularly good take. On other runs I’ve seen the trainer show a fret one above or below the one I played in a dense chord. |
| [Nudist Audio Guitarcatcher](https://www.nudistaudio.com/guitarcatcher) | Polyphonic guitar audio to MIDI from a regular pickup. Audio interface, plug-in host and a MIDI route to the browser. Select regular MIDI output and Poly input. | My software pick for chord practice. Both takes had fewer initially off-target attacks in the opening two measures than MIDI Guitar 3. Some chords still took a second strum, and Wait occasionally moved past a muted rake sooner than I expected. |
| [Jam Origin MIDI Guitar 3](https://jam.live/products/MG3/) | Guitar audio → polyphonic MIDI; software, no special pickup. Audio interface plus MIDI routing to the browser. Use standard MIDI/Poly for ordinary guitar audio; MPE channels are not physical string channels. | I could get dense chords to register more readily by brushing across the strings. With my usual strum, Wait sometimes advanced past a muted X earlier than I expected. [Demo available](https://jam.live/downloads/). |
| [Direkt DSP Polygraph](https://direktdsp.com/products/polygraph/) | Guitar audio to polyphonic MIDI. I used the standalone app with MIDI Out enabled and routed it to the trainer in Poly mode. | Muted rakes were the sticking point for me. Sometimes Wait stayed on an X until I played a pitched note. Other times it moved through the X sooner than I expected. |
| [Algoriffix Transkr](https://www.algoriffix.com/guide/transkr) | Guitar audio to polyphonic MIDI. I used the standalone app with live conversion and a MIDI loopback port to the trainer. | I got MIDI into the trainer, but had trouble keeping the strumming pattern going. The opening two measures had more initially off-target attacks than either Guitarcatcher take. |

For MIDI Guitar 3, check the tuning, interface gain and tracker gate before testing chords. [Jam Origin’s tracker documentation](https://jam.live/modules/modules/)

## Other options

These are alternatives to investigate. A monophonic converter handles single notes. For chords, look for polyphonic MIDI output. A divided pickup may provide separate audio signals that still require conversion. Confirm that the product can send live MIDI note events to another application.

| Input | Signal and setup | Playing notes |
| --- | --- | --- |
| [Jam Origin MIDI Bass 3](https://jam.live/products/MB3/) | Bass audio → MIDI/MPE; software optimized for bass. Audio interface and MIDI routing. Check current note-range/polyphony limits; bass setup in this app remains unverified. | Not tested. |
| [MiGiC NX / MiGiC Poly](https://migic.com/products/guitar-midi) | Guitar audio → MIDI; NX is monophonic, Poly supports chord tracking. Audio interface, compatible software host/setup and MIDI routing. No bass compatibility claim. | In an earlier, separate MiGiC Poly trial, I saw extra attacks while notes were ringing, which made my Wait results harder to interpret. I haven’t tried NX. [Demo available](https://migic.com/poly). |
| [Submarine SubSix](https://www.submarinepickup.com/pages/compare) | Six independent guitar **audio** channels; passive pickup, not a MIDI converter. Multichannel audio input, breakout cabling and separate audio-to-MIDI conversion software. Submarine/SubPro have different routing; they are not equivalent six-channel MIDI devices. | Not tested. |
| [BOSS GK-5 / GK-5B + GM-800](https://www.boss.info/us/products/gm-800/) | Guitar or bass divided-pickup system; GM-800 provides guitar-to-MIDI output over USB or MIDI cable. Compatible guitar/bass pickup, Serial GK cable and processor; the pickup alone is not a USB MIDI converter. Match outgoing channels to the app. | Not tested. |
| [Sonuus G2M V3](https://www.sonuus.com/products_g2m_spec.html) | Guitar or bass audio → monophonic five-pin MIDI. MIDI-to-USB interface for the computer. Check the specific version, instrument mode, pitch-bend settings and current availability. | Not tested. |
| [REAPER ReaTune](https://www.reaper.fm/guides/ReaEffectsGuide.pdf) | Software pitch tracker with a MIDI-output option; a single-note experiment. REAPER, an audio interface and MIDI routing. Included with REAPER; not a free standalone converter. Low-bass response and repeated-note attacks need testing. | Not tested; experimental route. |

The trainer’s Hex mapping assumes six guitar strings. The bass entries are research leads. If a trial is available, test your own instrument with the music you intend to play.

[Return to the setup steps](../README.md#getting-clean-midi-from-a-standard-guitar)
