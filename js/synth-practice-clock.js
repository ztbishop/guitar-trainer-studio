// Synth position reports normally arrive many times per beat. Never let
// a missing callback advance grading indefinitely on the wall clock.
const MAX_LEAD_MS=40;

export class SynthPracticeClock {
  constructor(){this.reset();}
  reset(){
    this.previous=null;
    this.tracking=false;
    this.midiAt=-Infinity;
    this.midiScore=-Infinity;
  }
  position(anchor,tick,onGap){
    const prev=this.previous;
    this.previous=anchor;
    if(!prev)return;
    const elapsedMs=anchor.at-prev.at;
    const progressMs=(anchor.scoreMs-prev.scoreMs)/anchor.speed;
    // Establish a running synth first. A lone start/seek position or a
    // sparse transport clock is not evidence of an interruption.
    if(elapsedMs>=0 && elapsedMs<=MAX_LEAD_MS && progressMs>0 && progressMs<=MAX_LEAD_MS)
      this.tracking=true;
    if(this.tracking && (elapsedMs>=50 || Math.abs(elapsedMs-progressMs)>=50))
      onGap?.(anchor.at,tick,anchor.speed,elapsedMs,progressMs);
  }
  project(at,rawScore,isMidi=false){
    if(!this.tracking || !Number.isFinite(rawScore))return rawScore;
    const anchor=this.previous;
    let score=Math.min(rawScore,anchor.scoreMs+MAX_LEAD_MS*anchor.speed);
    // A late callback can pull the estimate behind an attack just graded.
    // Hold only until playback catches up. A delayed MIDI message with an
    // older timestamp still uses its own time, never a display/timer time.
    if(isMidi && at>=this.midiAt){
      this.midiAt=at;
      this.midiScore=score=Math.max(this.midiScore,score);
    }
    return score;
  }
}
