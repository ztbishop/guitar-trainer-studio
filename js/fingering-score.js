function muted(event) { return event.isPercussive || Boolean(event.mutedStrings?.length); }
function pitchKey(event) {
  return event.notes.map(n => n.midi).sort((a,b) => a-b).join(',');
}
function positions(event, staves) {
  const staff = staves[event.staffIndex];
  if (!staff || staff.isPercussion || !staff.tuning.length || muted(event)) return null;
  const strings = new Set();
  for (const note of event.notes) {
    const open = staff.tuning[note.string - 1];
    if (!Number.isInteger(note.string) || !Number.isInteger(open) ||
        !Number.isInteger(note.fret) || note.fret < 0 || note.fret > 36 ||
        open + staff.capo - staff.transpositionPitch + note.fret !== note.midi ||
        strings.has(note.string) || note.isDead) return null;
    strings.add(note.string);
  }
  return event.notes.map(({midi,string,fret,leftHandFinger}) => ({midi,string,fret,leftHandFinger}));
}

// A candidate belongs to every longest ordered match only when it is the
// sole possible pair at its rank. An extra repeat can make a whole run ambiguous.
function uniquePairs(a, b) {
  if (!a.length || !b.length) return [];
  if (a.length === b.length && a.every((key,i) => key !== null && key === b[i])) return a.map((_,i) => ({i,j:i}));
  const cols = b.length + 1, cells = (a.length+1)*cols;
  if (cells > 16000000) return [];
  const prefix = new Uint16Array(cells);
  const equal = (i,j) => a[i] !== null && a[i] === b[j];
  for (let i=0; i<a.length; i++) {
    for (let j=0; j<b.length; j++) {
      const k = i*cols+j;
      prefix[k+cols+1] = equal(i,j) ? prefix[k]+1 : Math.max(prefix[k+1],prefix[k+cols]);
    }
  }
  const length = prefix[cells-1], unique = new Map();
  let suffix = new Uint32Array(cols), next = new Uint32Array(cols);
  for (let i=a.length-1; i>=0; i--) {
    for (let j=b.length-1; j>=0; j--) {
      const match = equal(i,j);
      next[j] = match ? suffix[j+1]+1 : Math.max(next[j+1],suffix[j]);
      const rank = prefix[i*cols+j]+1;
      if (match && rank+suffix[j+1]===length) unique.set(rank,unique.has(rank) ? null : {i,j});
    }
    [suffix,next] = [next,suffix];
  }
  return Array.from({length},(_,i)=>unique.get(i+1)).filter(Boolean);
}

function consecutiveRuns(pairs) {
  const runs = [];
  for (const pair of pairs) {
    const previous = runs.at(-1)?.at(-1);
    if (!previous || previous.i+1!==pair.i || previous.j+1!==pair.j) runs.push([]);
    runs.at(-1).push(pair);
  }
  return runs;
}

function matchingPhrases(midiBars, tabBars) {
  const sounding = bars => bars.filter(events => events.length);
  const left = sounding(midiBars), right = sounding(tabBars);
  const signature = bar => bar.some(muted) ? null : bar.map(pitchKey).join('|');
  const matchingBars = uniquePairs(left.map(signature),right.map(signature));
  const anchored = new Map();
  for (const run of consecutiveRuns(matchingBars)) {
    if (run.length < 2 && (left.length !== 1 || right.length !== 1)) continue;
    for (const {i,j} of run) left[i].forEach((event,k)=>anchored.set(event,right[j][k]));
  }
  if (!anchored.size) return anchored;

  // MIDI imports may put the barlines in different places. Inside gaps between
  // trusted measures, compare the order of whole chords independently of bars.
  const midiEvents = left.flat(), tabEvents = right.flat();
  const tabIndex = new Map(tabEvents.map((e,i)=>[e,i]));
  const key = event => muted(event) ? null : pitchKey(event);
  let midiStart = 0, tabStart = 0;
  for (let i=0;i<=midiEvents.length;i++) {
    const anchor = anchored.get(midiEvents[i]);
    if (!anchor && i<midiEvents.length) continue;
    const j = anchor ? tabIndex.get(anchor) : tabEvents.length;
    if (i-midiStart >= 8 && j-tabStart >= 8) {
      const midiKeys = midiEvents.slice(midiStart,i).map(key);
      const tabKeys = tabEvents.slice(tabStart,j).map(key);
      for (const run of consecutiveRuns(uniquePairs(midiKeys,tabKeys))) {
        if (run.length<8 || new Set(run.map(pair=>midiKeys[pair.i])).size<3) continue;
        for (const pair of run) anchored.set(midiEvents[midiStart+pair.i],tabEvents[tabStart+pair.j]);
      }
    }
    midiStart = i+1;
    tabStart = j+1;
  }
  return anchored;
}

function eventsByMeasure(events) {
  const groups = [];
  for (const event of events) {
    const visit = event.playbackMeasureIndex;
    (groups[visit] ??= []).push(event);
  }
  return groups;
}

export function matchFingeringScore(midiEvents, tabEvents, track) {
  const aligned = matchingPhrases(eventsByMeasure(midiEvents), eventsByMeasure(tabEvents));
  const byNote = new Map();
  let matched = 0;
  for (const [event, tab] of aligned) {
    const shape = positions(tab, track.staves);
    if (!shape) continue;
    const remaining = shape.slice();
    for (const note of event.notes) {
      const index = remaining.findIndex(position => position.midi === note.midi);
      byNote.set(note.id, remaining.splice(index,1)[0]);
    }
    matched++;
  }
  return {byNote, matched, total:midiEvents.length};
}

export function projectFingeringEvent(event, byNote) {
  if (!event) return null;
  return {...event,staffIndex:0,notes:event.notes.flatMap(note => {
    const position = byNote.get(note.id);
    return [position,...(position?.additionalPositions ?? [])].map(p=>({
      ...note,string:p?.string ?? null,fret:p?.fret ?? null,leftHandFinger:p?.leftHandFinger ?? -2
    }));
  })};
}
