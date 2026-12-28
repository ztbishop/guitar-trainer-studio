# Media Sync for Guitar Trainer Studio

Make the score follow a recording so you can practice with the original sound. For a live performance, you can follow small tempo changes. For a lesson, you can listen to the teacher between phrases without being graded during the explanation.

[Open Guitar Trainer Studio](https://ztbishop.github.io/guitar-trainer-studio/) · [Full Guide](../README.md) · [Fix a timing problem](#when-something-sounds-wrong)

Click **?** beside **Media Sync** to open this guide in a new tab. You can do this in **Load / options** before choosing a recording or in either editor while you work.

## Try a short lesson

Save the [two-bar Guitar Pro score](examples/Two-bars.gp) and [17-second recording](examples/Two-bars.wav) to your computer. On GitHub use **Download raw file** if you see a file preview. These are the files in the examples below. You can follow along without a MIDI device.

1. In **Scores → Open File**, select `Two-bars.gp`. In **Practice**, leave **Main track** on **1. Track 1**.
2. Click the **Media Sync** clapperboard. Under **Local audio / video**, click **Choose audio / video** and select `Two-bars.wav`.
3. Leave **Sync Range** on **Full recording** and **Mode** on **Lesson**. Click **Auto-sync**. Let the analysis finish.
4. Press **Play**. Follow measures 1 and 2. A warbling sound and a slower demonstration fill the break. Watch for measure 1 again near **12 seconds**. The exercise has two written bars played twice. You should see four played measures with a gap between the pairs.
5. If the repeat lands in the wrong place, [review the matches](#review-matches). Otherwise choose **Save profile**, then **Finish editing**. To keep both files connected, choose **Scores → Save to Library**.

**Try this comparison.** While editing, switch between **Synth audio** to hear the written notes and **Recording** to hear the performance. Press Play after switching. The editor is a preview space. Grading, count-in and practice loops resume after you finish editing.

## Load your own recording

Start with a digital score that follows the same arrangement as the recording. Check the tuning, repeats, endings and selected track. If you have only printed pages, use [PDF + recording](PLAYER-REFERENCE.md#practice-with-a-printed-pdf) for an ungraded play-along.

**Drop files together in any order** on the trainer, in the Media Sync menu or on the timeline. Use one performance recording and optionally its timing file. Include a Guitar Pro, MusicXML or MIDI score to open a new song, even if another song is open. Leave the score out to use the current one. The trainer asks before discarding unsaved sync edits.

You can include one PDF with the digital score or drop the PDF by itself once the score is open. If the timeline is open, choose **Finish editing** to see the PDF. Mark the printed measures on a new PDF or use **View → Mark measures** later. The digital score supplies playback timing. The boxes tell the trainer where to show each measure on the page.

To choose files individually, open the score, then choose **Media Sync** in the toolbar or under **⋯ More**. The first visit opens the source picker. With a recording already loaded you’ll go straight to the editor. Use **Load / options** to change the source, choose a profile or adjust the layout.

| Recording source | What to do |
| --- | --- |
| **Local audio / video** | Drop one recording with or without timing, or click **Choose audio / video**. Pick the performance that matches your score. |
| **Audio / video URL** | Paste a direct link to the media file and click **Load link**. A host may allow playback but block analysis. |
| **YouTube video** | Paste a video link or ID and click **Load link**. Use [manual sync points](#sync-points) because YouTube playback doesn’t give the analyzer access to the audio. |
| **Score's embedded backing audio** | In a compatible Guitar Pro file, choose **Load embedded audio**. Listen to any included timing before replacing it. |

Loading selects **Recording** and leaves playback paused. The initial Start and End markers can be just an estimate. Check where the music actually begins.

### Open a timing file

Drop one `.json` or `.txt` timing file with the recording or onto the trainer once the recording is loaded. You can also choose **Open timing…** beside **Load / options**. On a smaller screen, use **Load / options → Open or paste timing**. You can paste the points there too. A file ending in `.timesync.json` also opens from **Scores → Open File**.

Review the times, then choose **Apply sync points**. **Undo** restores your previous points. Listen through the first beat, repeats and ending before choosing **Save profile**.

If **Match timing to recording** appears, the file has extra bars. Choose it to compare the times with your local recording. In **Timed measures**, listen on both sides of the suggested gap. The recording keeps playing there while the score waits and grading pauses. Check the last measure, especially if the editor estimated its end. Adjust the blue blocks as needed, then choose **Use reviewed timing** and **Save profile**.

Use [Soundslice JSON or one bar and time per line](MEDIA-SYNC-REFERENCE.md#timing-file-formats). For a saved profile export, use **Saved profiles → Transfer sync profiles only → Import profiles**. If you’re editing timed measures, save or export that work before using **Reset timing** to return to sync points.

### Video position

In **Load / options → Video & editor layout**, choose where the video sits beside the score. **Show timeline below toolbar** gives the seek bar the full window width. Drag the divider above the editor for more space. The fretboard hides while you edit and returns afterward if enabled.

## Continuous performances and lesson breaks

Choose **Mode** according to what happens *between* the measures you want to play.

| If you hear… | Choose | Why |
| --- | --- | --- |
| One complete performance, even with a spoken introduction or applause at the end | **Continuous** | It estimates missing timing between the first and last matched measures. The unmatched beginning and end stay unscored. |
| A teacher stopping, explaining, restarting or demonstrating a phrase again | **Lesson** | It keeps separate start and end times for each matched measure. Speech and other breaks can play without moving the score through the music. |
| Several demonstrations in one video, but you want just one uninterrupted run | **Part of recording** and **Continuous** | Narrow the search to that performance so the analyzer doesn’t mix demonstrations. |

**Lesson** is the starting mode on a new recording. These modes govern matching. **Wait for Me** and **Realtime** govern how you practice afterward.

## Sync Range

**Sync Range** answers “Which part of this recording should the trainer search?” It uses the recording clock. It doesn’t trim the file, set a practice loop or move your existing sync points.

1. Open **Sync Range → Part of recording**. The two times initially span the entire recording.
2. Play or seek to just before the first note you want, pause and click **Mark start**. The Start field copies the playhead time.
3. Seek just past the final note, pause and click **Mark end**. You can instead type times such as `1:05.5` or `65.5` for 65½ seconds.
4. Check the two times on the button and the blue strip. **Back to points** closes the controls and keeps the range. Click **Auto-sync** to run a new search.

![Partial range set from half a second to five seconds, with the chosen span shown in blue](images/media-range.png)

In this example, the range isolates the **first** demonstration. For the full two-pass lesson above, switch back to **Full recording**. Changing the search times clears suggestions from the previous search. Save any timing you want to keep before applying new matches.

## Suggest sync points from audio

**Auto-sync** searches the selected recording times against your practice track and tries to use its suggested matches. Check the opening, a middle downbeat, every restart and the ending. If the cursor follows what you hear, you can [save and practice](#save-and-practice).

**Review matches → Analyze for review** runs the same search and lets you choose the matches first. Use it for repeats, similar riffs, multiple demonstrations or a result that jumps to the wrong place. If matches are already listed, preview them directly.

**Manual editing** also works without audio analysis. It’s useful for YouTube, a recording with different instrumentation, or a song where you know the downbeats. [Place points yourself](#sync-points).

## Review matches

A **pass** is one trip through a written measure. A **match** is one possible place in the recording for that pass. If the instructor plays the same riff three times, a single row can have three possible matches.

![Four match rows for measures 1 and 2 on two passes, with Preview match and Follow this performance](images/media-matches.png)

Here, measure 1 on pass 1 begins around **0.76 s**. The same written measure on pass 2 begins around **11.96 s**. It uses **Match 3** because that is the third candidate in its list. It is still the second pass.

1. Open the dropdown on a row and choose a candidate. Click **Preview match** to hear just that measure while watching the score. Compare another candidate if necessary.
2. Click **Follow this performance** to select the following measures while there’s a single clear continuation. It respects your manual choices and reports how many selections changed.
3. Choose **Leave unmapped** if none fits. If you know the exact times, expand **Time a missing measure**, choose its pass and enter the start and end in seconds.
4. Choose **Open timed measures editor**. If prompted to save, the trainer is offering to keep your *current* timing before replacing it with the selected matches. **Cancel** keeps you where you are. **Discard changes** gives up the unsaved edits.

If you already have a draft, **Update timed measures** replaces its matches. **Undo** restores the previous draft.

### Choose a group of score measures

If you recognize one complete phrase, expand **Refine a continuous passage** after analysis. Select its first and last measure passes. Set the time of the first beat and the time just after the last measure. Choose **Refine points between pins**. The two ends stay fixed while the trainer searches for the measure starts inside. Do each side of a spoken break separately.

## Which editor am I looking at?

| What you see | What it’s for |
| --- | --- |
| **Sync points** with triangles above a waveform | Pair a beat with a time. The trainer follows the music between those points. Useful for one continuous performance. |
| **Timed measures** with blue blocks | Give each measure a start and an end. A teacher can stop after one measure and start the next several seconds later. |
| A gap selector and **Edit timed measures** | You’re previewing applied timing. Listen to a gap or click **Edit timed measures** to adjust the blocks again. |

The match list helps you choose *which performance* to follow. The editors let you change *when* the score moves. You only need to open the other editor if it helps solve a timing problem.

### Alignment

In **Continuous**, **Review gaps** lets you listen to estimated sections. **Return to timed measures** shows the original matches. **Return to points** brings back the point edits. If the trainer flags a long jump, listen before choosing **Keep separate** or **Fill anyway**. Narrowing the range to one performance often solves it.

In **Lesson**, keep gaps that contain an explanation. For an uninterrupted performance, selecting **Continuous** can join the existing matches directly. **Fill gaps** in Lesson can also estimate missing score ends. Check those ends carefully. A deliberately marked break protects the interruption.

## Sync points

![Measure 2, beat 1 selected on the waveform at 2.800 seconds with an Update sync point button](images/media-points.png)

A point says “At this time in the recording, the score is here.” In this example, you want the first beat of measure 2 at **2.800 seconds**.

1. If starting from scratch, line up **Start** with the first beat and **End** with the end of the last played measure. For an intro, move Start past the talking. Choose the correct repeat pass when working inside the song.
2. Choose **Measure 2** and **Beat 1**. Click the waveform where the downbeat sounds, or pause there and click **Use playhead**. You can also type `2.800` in **Time to apply (s)**.
3. Click **Add sync point** or **Update sync point**. This applies the time and pauses. Check the timing by playing from just before the point.
4. Work forward. Add a point where the score begins to drift. Keep each new time between its neighbors.

The **playhead** is where you’re listening now. The dotted red marker is the time ready to apply. Selecting a triangle can move playback while keeping that red time. Check **Time to apply** before clicking Update. Dark blue triangles are saved points, pale ones are estimates, and purple marks the selected target.

### Adjust several points

- **Move/Stretch** controls both dragging and the **−50 ms / +50 ms** buttons. Start with **Move one point**. The buttons immediately shift the existing point or group. If a point is at 2.800 s, +50 ms moves it to 2.850 s, even if you’ve typed another time without applying it.
- If the whole song is early or late by the same amount, use **Move all**. Leave room at the recording edges. For a local shift, use **Move selected section**.
- If a passage ends in time but starts too early, choose **Stretch selected section** and move the first point later. The last stays fixed. **Undo** reverses the whole change.
- Use **− / +** to zoom in time. **Fit music**, **Fit selection** and **Fit recording** change the view without editing the timing.

## Timed measures

![Four blue measure blocks, with the first measure of pass 2 selected at 11.960 seconds after a purple gap](images/media-measures.png)

The first pair ends near **4.76 s** and the second starts at **11.96 s**. The purple span is about seven seconds of unscored audio. **M1 · pass 2 · visit 3** means the first measure on its second pass, the third measure you play overall.

1. Click a blue block or choose **Measure or break**. Use **Play** and **Pause** to listen across its edges.
2. With **Move → One point**, choose **Start** or **End** under **Boundary or anchor**. Drag that edge, pause at the right time and click **Place at playhead**, or type seconds and click **Set seconds**. In this editor those buttons apply the change directly.
3. To move both ends together, choose **Whole section**. Use **Undo** if the change sounds worse.
4. To leave an explanation unscored, open **Mark unscored break**, choose the surrounding measures and passes, set both times and click **Mark break**. Listen through the restart.
5. Choose **Use reviewed timing**. If the button says **Playback only**, open **Review issues**. You can listen while grading stays off. Export an unfinished draft before leaving if you need to keep it.

## Save and practice

1. If you’re editing blue blocks, choose **Use reviewed timing** first. In the main editor, choose **Save profile** or **Save changes**. A profile remembers how this score lines up with this recording.
2. Choose **Finish editing**. This leaves preview mode. It doesn’t save unsaved edits.
3. Choose **Scores → Save to Library** to keep the score, recording link and timing together. Use it again after editing. Keep a copy of local recordings outside the browser.
4. Select **Audio → Playback source → Recording**. In **Realtime**, press **Play** to practice with the recording. Turn on **Listen only** to follow along without grades. **Wait for Me** keeps accompaniment silent and advances as you play the required pitches.
5. To check your work later, open the song from **Scores** and choose **Edit sync**. Use **Skip to music** during an introduction or break to jump to the next mapped passage.

### Managing sync profiles

Under **Load / options → Saved profiles**, give a version a recognizable **Profile name**. Choose **New profile** before saving a separate version. **Manage all profiles** lets you search, export or delete saved timings. A profile export contains timing and source information. A library backup keeps scores and their links together. Neither substitutes for the original recording.

## When something sounds wrong

| Symptom | What to do |
| --- | --- |
| The cursor jumps to another demonstration | Narrow **Sync Range** or use **Review matches** to pick the right pass. |
| The score moves during speech | Use **Lesson**. Check the adjacent block edges or mark a break. |
| The recording sounds right but the cursor drifts | Check the arrangement, repeats and tempo changes. Add an interior point where they first disagree. |
| Only the built-in synth hiccups during practice | Save a [MIDI and feedback report](PLAYER-REFERENCE.md#midi-tracking) and check for playback gaps. The synth timing check leaves your recording sync points unchanged. |
| Auto-sync is unavailable or finds nothing | Check the main track and chosen times. Use a readable local file or set points manually. |
| A saved timing needs verification | Listen to the start, a restart and the end. Choose **Use checked timing** only if they line up. Reopen **Edit sync** for further changes. |
| The recording is missing | Use **Reconnect recording** and choose the same performance. Save the corrected library link. |
| I need a clean start | Save your work or **Export draft and original evidence** first. Confirm **Reset timing** to return to Start and End. This clears unsaved timing and undo history. Saved profiles, the score and recording remain available. |

[More on recording controls, imported timing and profiles](MEDIA-SYNC-REFERENCE.md) · [Back to the Full Guide](../README.md)
