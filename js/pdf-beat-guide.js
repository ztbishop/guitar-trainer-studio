import {practiceTrackKey} from './practice-tracks.js';
import {printedBoxForVisit} from './pdf-box-review.js';

export function beatSegment(event, visit) {
  const span = visit.endTick - visit.startTick;
  if (!(span > 0)) return null;
  const start = Math.max(0, (event.startTick - visit.startTick) / span);
  const end = Math.min(1, (event.endTick - visit.startTick) / span);
  return end > start ? {start, end} : null;
}

function beatsByOnset(events) {
  const beats = new Map();
  for (const {startTick, endTick, isRest, grace, notes:allNotes} of events) {
    if (grace || !(endTick > startTick)) continue;
    // A hidden voice can be reported as a rest or a sounding beat. Neither
    // should interrupt a printed chord or turn a tie into a fresh attack.
    const notes=allNotes?.filter(note=>!note.playbackOnly);
    if (allNotes?.length && !notes.length) continue;
    const beat = beats.get(startTick);
    if (!beat || (beat.isRest && !isRest)) {
      beats.set(startTick, {startTick, endTick, isRest});
    } else if (beat.isRest === isRest) {
      // Keep the shortest beat for strip geometry, but let the cursor and
      // live strip stay on the chord while another voice still sounds.
      if (!isRest) beat.displayEndTick = Math.max(beat.displayEndTick ?? beat.endTick, endTick);
      beat.endTick = Math.min(beat.endTick, endTick);
    }
    // Keep unlinked continuations distinct from fresh attacks. Any new
    // note in another selected voice takes priority at this onset.
    if (!isRest) {
      const group = beats.get(startTick);
      group.mutedOnly = group.mutedOnly !== false && !!notes?.length && notes.every(n=>n.isDead);
      group.continuationOnly = group.continuationOnly !== false && !!notes?.length && notes.every(n=>n.attack===false);
      group.tieOnly = group.tieOnly !== false && group.continuationOnly && notes.every(n=>n.attackNoteId!=null);
    }
  }
  const ordered = [...beats.values()];
  let nextNote = Infinity;
  for (let index = ordered.length - 1; index >= 0; index--) {
    const beat = ordered[index];
    // A later note takes over from a sustaining voice. Rests in other voices can coexist.
    beat.endTick = Math.min(beat.endTick, beat.isRest ? ordered[index + 1]?.startTick ?? Infinity : nextNote);
    if (!beat.isRest) {
      if (beat.displayEndTick != null) beat.displayEndTick = Math.min(beat.displayEndTick, nextNote);
      nextNote = beat.startTick;
    }
  }
  return beats;
}

export function playbackBeat(events, tick) {
  let current = null;
  for (const event of events ?? []) {
    if (event.startTick > tick) break;
    if (tick < (event.displayEndTick ?? event.endTick) && (!current || current.isRest || !event.isRest)) current = event;
  }
  return current;
}

export function completedBeatColor(record) {
  if (!record?.completed || record.pendingErrorCount) return null;
  return record.wrongCount || !record.allHit ? 'wrong' : 'correct';
}

export function createPdfBeatGuide(state, reader, liveColor, savedHead) {
  function segmentFor(event, visit, number) {
    const segment=beatSegment(event,visit);
    if (!segment) return null;
    if (event.tieOnly) segment.tieOnly=true;
    else if (!event.isRest) {
      const head=savedHead?.(visit,number,event.startTick);
      if (head) segment.head=head;
    }
    return segment;
  }
  function restSpan(event, beats, visit, number, tick) {
    // A run of rests occupies the space between the same two printed heads.
    // Count only rests which are audible as silence in the selected parts.
    let before, after, index=0, count=0;
    for (const beat of beats?.values() ?? []) {
      if (!beat.isRest) {
        if (beat.startTick>event.startTick) { after=beat; break; }
        before=beat;
        count=0;
      } else if (!before || beat.endTick>(before.displayEndTick ?? before.endTick)) {
        if (beat===event) index=count;
        count++;
      }
    }
    if (!before && !after) return {progress:(tick-visit.startTick)/(visit.endTick-visit.startTick)};
    return {before:before && segmentFor(before,visit,number),after:after && segmentFor(after,visit,number),index,count};
  }
  let timeline, track, byVisit, events, attackById, attackByTick;
  let activeVisit, previousTick, waitPass, enabled, suppressed = new Set();
  const visitsByBox = new Map();
  let results = new Map();

  function clear(numbers) {
    if (!numbers) {
      visitsByBox.clear();
      results.clear();
      return;
    }
    for (const number of numbers) {
      visitsByBox.delete(number);
      results.delete(number);
    }
  }

  function sync(trainer, visit, tick, mapping, loop, playing, follow) {
    const selection = practiceTrackKey(state);
    if (timeline !== state.playbackTimeline || track !== selection) {
      timeline = state.playbackTimeline;
      track = selection;
      const selected = new Set(track?.split(','));
      byVisit = new Map();
      for (const event of timeline?.events ?? []) {
        if (!selected.has(event.trackId)) continue;
        if (!byVisit.has(event.playbackMeasureIndex)) byVisit.set(event.playbackMeasureIndex, []);
        byVisit.get(event.playbackMeasureIndex).push(event);
      }
      for (const [index, beats] of byVisit) byVisit.set(index, beatsByOnset(beats));
      clear();
      suppressed.clear();
      activeVisit = previousTick = waitPass = undefined;
    }
    if (events !== state.expectedEvents) {
      events = state.expectedEvents;
      attackById = new Map(events.map(event => [event.id, event]));
      attackByTick = new Map(events.map(event => [event.startTick, event]));
    }
    const waiting = state.mode === 'wait';
    const beats = byVisit.get(visit?.playbackMeasureIndex);
    const gate = trainer?.currentEvent;
    let event = waiting ? beats?.get(gate?.startTick) ?? gate : playbackBeat(beats?.values(), tick);
    const number = visit && printedBoxForVisit(visit, mapping);
    // An imported chord can lack one playback link despite a verified
    // printed continuation. Resolve it only for this frame of the PDF.
    if (playing && state.mode==='realtime' && event?.continuationOnly && !event.tieOnly &&
        number!=null && !attackByTick.has(event.startTick) &&
        reader.hasEnsembleTie(number,(event.startTick-visit.startTick)/(visit.endTick-visit.startTick))) {
      event={...event,tieOnly:true};
    }
    // Some empty measures have no individual beat in the player's timeline.
    // Require positive silence evidence rather than treating a missing note as a rest.
    if (playing && state.mode==='realtime' && !event && visit?.isFullRest && track!=null) {
      event={startTick:visit.startTick,endTick:visit.endTick,isRest:true};
    }
    const segment = event && visit && segmentFor(event,visit,number);
    if (segment && event.isRest && playing && state.mode==='realtime' && number!=null) {
      segment.rest=restSpan(event,beats,visit,number,tick);
    }
    const attack = event && !event.isRest && !event.tieOnly && (waiting ? gate : attackByTick.get(event.startTick));
    const feedback = state.ui.showNotationFeedback;
    if (!feedback) {
      clear();
      suppressed = new Set(trainer?.history?.filter(record => record.completed).map(record => record.eventId));
    }
    if (feedback && !enabled) activeVisit = undefined;
    if (feedback && suppressed.size) {
      // A fresh attempt can grade the same event IDs again.
      for (const record of trainer?.history ?? []) {
        if (!record.completed) suppressed.delete(record.eventId);
      }
    }
    enabled = feedback;

    const waitRestarted = waiting && trainer?.pass > 1 && waitPass !== undefined && trainer.pass !== waitPass;
    const realtimeRewound = !waiting && playing && previousTick !== undefined && tick < previousTick - 2;
    if (loop && (waitRestarted || realtimeRewound)) {
      clear(loop);
      suppressed.clear();
      activeVisit = undefined;
    }
    waitPass = waiting ? trainer?.pass : undefined;
    if (playing) {
      previousTick = tick;
      if (visit && activeVisit !== visit) {
        if (visitsByBox.get(number) !== visit) results.delete(number);
        if (number != null) visitsByBox.set(number, visit);
        activeVisit = visit;
      }
    }
    const review = trainer?.sessionCompleted || (!playing && !state.media?.editing && !state.countInActive &&
      (waiting ? trainer?.phase === 'paused' : !state.isPlaying));
    const visible = new Map();
    if (feedback && trainer?.sessionStarted && (review || playing && visit)) {
      for (const record of trainer.history ?? []) {
        // Pausing a partial chord can reveal a counted wrong attack. Its
        // untouched pitches only become misses if the grader finalizes them.
        const color = review && record.wrongCount > 0 ? 'wrong' : completedBeatColor(record);
        if (!color || (review && color !== 'wrong')) continue;
        const target = attackById.get(record.eventId);
        if (!target || suppressed.has(target.id)) continue;
        if (!review && (target.id === attack?.id || target.playbackMeasureIndex < visit.playbackMeasureIndex-1 ||
            target.playbackMeasureIndex > visit.playbackMeasureIndex)) continue;
        const targetVisit = timeline.measures[target.playbackMeasureIndex];
        if (!targetVisit) continue;
        const box = printedBoxForVisit(targetVisit, mapping);
        if (box == null || (!review && visitsByBox.get(box) !== targetVisit)) continue;
        const beat = byVisit.get(target.playbackMeasureIndex)?.get(target.startTick) ?? target;
        const geometry = segmentFor(beat,targetVisit,box);
        if (!geometry) continue;
        // Repeated visits can grade the same printed beat. Draw its mistake once in review.
        const key = review ? geometry.start + ':' + geometry.end : target.id;
        if (!visible.has(box)) visible.set(box, new Map());
        const prior = results.get(box)?.get(key);
        visible.get(box).set(key,prior?.color === color && prior.start === geometry.start && prior.end === geometry.end &&
          prior.head?.x === geometry.head?.x && prior.head?.maxWidth === geometry.head?.maxWidth
          ? prior : {...geometry, color});
      }
    }
    results = visible;
    reader.updateBeatGuide(results, !review && playing && segment && number != null ?
      {number, ...segment, color: feedback && attack ? liveColor(attack) || 'active' : 'active'} : null, follow);
    return event;
  }

  return {sync, clear(numbers) {
    clear(numbers);
    suppressed.clear();
    activeVisit = previousTick = waitPass = undefined;
    reader.updateBeatGuide(results, null);
  }};
}
