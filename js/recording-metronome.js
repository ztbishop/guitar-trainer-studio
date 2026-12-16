// Project the score's own metronome events once per alignment.
import {pointTick} from './media-sync.js';
import {audibleDelayMs} from './metronome-clock.js';

// Some recordings squeeze a whole measure with no new attacks between anchors.
// Suppress only the click burst, never the measure, its time, or a ringing note.
// Detect this before loop filtering so looping a single beat cannot rearm it.
export function compressedClickMeasures(ticks,timeline,visits) {
  const skip=new Set();
  if(!Array.isArray(timeline.events)||!timeline.measures?.length)return skip;
  const byStart=new Map(timeline.measures.map(m=>[m.startTick,m]));
  const occupied=new Set();
  for(const event of timeline.events)if(event.notes?.some(note=>note.attack!==false) || event.isPercussive)
    occupied.add(event.playbackMeasureIndex);
  let cursor=0;
  for(const {anchors} of visits)for(let i=1;i<anchors.length;i++) {
    const a=anchors[i-1],b=anchors[i],measure=byStart.get(a.tick),duration=b.timeMs-a.timeMs;
    if(!measure || measure.endTick!==b.tick || !(b.tick-a.tick>=3*timeline.ticksPerQuarter) ||
       !Number.isInteger(measure.playbackMeasureIndex) ||
       occupied.has(measure.playbackMeasureIndex) || duration<=0 || duration>200)continue;
    while(cursor<ticks.length&&ticks[cursor]<a.tick)cursor++;
    const start=cursor;
    let widestGap=0;
    while(cursor<ticks.length&&ticks[cursor]<b.tick) {
      const next=Math.min(ticks[cursor+1]??b.tick,b.tick);
      widestGap=Math.max(widestGap,next-ticks[cursor++]);
    }
    // A real short pickup or an interior beat marker alone is not evidence.
    if(cursor-start>=3 && ticks[start]===a.tick && widestGap*duration/(b.tick-a.tick)<50)
      skip.add(a.tick);
  }
  return skip;
}

export function recordingBeats(ticks,timeline,points,plan,range) {
  const visits=plan?.visits ?? [{
    startTick:0,endTick:timeline.endTick,
    anchors:points.map(p=>({tick:pointTick(p,timeline),timeMs:p.millisecondOffset}))
  }];
  const beats=[],skip=compressedClickMeasures(ticks,timeline,visits);
  let cursor=0,passageStart=0,lastEnd=null;
  for(const visit of visits) {
    const {anchors,startTick,endTick}=visit;
    if(anchors.length<2)continue;
    // The host supplies ordered, validated anchors. Reuse each pair for
    // every beat it covers, including tempo changes within a measure.
    let i=0;
    function timeAt(tick) {
      while(i+2<anchors.length && anchors[i+1].tick<=tick)i++;
      const a=anchors[i],b=anchors[i+1];
      return a.timeMs+(tick-a.tick)/(b.tick-a.tick)*(b.timeMs-a.timeMs);
    }
    const start=timeAt(startTick);
    if(start!==lastEnd)passageStart=start;
    while(cursor<ticks.length && ticks[cursor]<endTick) {
      const tick=ticks[cursor++];
      if(tick<startTick || (range && (tick<range.startTick || tick>=range.endTick)))continue;
      const time=timeAt(tick);
      if(time>=0&&!skip.has(anchors[i].tick))beats.push({time,passageStart});
    }
    lastEnd=timeAt(endTick);
  }
  return beats;
}

// Provider samples arrive roughly every 50 ms. Schedule just ahead on the
// audio clock, never on an independent repeating timer that can drift.
export function createRecordingMetronome(context,buffer,onBeat,timers=globalThis) {
  const gain=context.createGain();
  gain.connect(context.destination);
  const sources=new Set(),pulses=new Set();
  let next=0,previous=null;
  function stop() {
    for(const source of sources){source.stop();source.disconnect();}
    sources.clear();
    for(const pulse of pulses)timers.clearTimeout(pulse);
    pulses.clear();
    previous=null;
  }
  function update(beats,time,speed,volume,countInAfterBreak) {
    gain.gain.value=volume;
    if(context.state!=='running')return;
    if(previous!==null && (time<previous-1 || time-previous>250*speed))stop();
    if(previous===null) {
      // A seek can land in the middle of a beat. Never replay a backlog.
      let low=0,high=beats.length;
      while(low<high) {
        const mid=(low+high)>>>1;
        if(beats[mid].time<time-70*speed)low=mid+1;else high=mid;
      }
      next=low;
    }
    previous=time;
    const latency=audibleDelayMs(context);
    const lookAhead=Math.min(200,Math.max(90,latency+65));
    while(next<beats.length) {
      const beat=beats[next],delay=(beat.time-time)/speed;
      // With continuous playback, schedule the first beat ahead too. A
      // passage count-in instead pauses the player right at that boundary.
      if(delay>lookAhead || (countInAfterBreak && time<beat.passageStart))break;
      next++;
      if(delay < -70)continue;
      const source=context.createBufferSource();
      source.buffer=buffer;source.connect(gain);sources.add(source);
      source.onended=()=>{sources.delete(source);source.disconnect();};
      const at=context.currentTime+Math.max(0,delay-latency)/1000;
      source.start(at);
      const pulse=timers.setTimeout(()=>{pulses.delete(pulse);onBeat();},audibleDelayMs(context,at));
      pulses.add(pulse);
    }
  }
  return {update,stop,setVolume(value){gain.gain.value=value;}};
}
