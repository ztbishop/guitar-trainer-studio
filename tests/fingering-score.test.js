import test from 'node:test';
import assert from 'node:assert/strict';
import {matchFingeringScore,projectFingeringEvent} from '../js/fingering-score.js';

const track={staves:[{tuning:[64,59,55,50,45,38],capo:0,transpositionPitch:0}]};
function events(bars) {
  return bars.flatMap((bar,visit)=>bar.map((pitches,i)=>({playbackMeasureIndex:visit,staffIndex:0,
    startTick:visit*3840+i*120, notes:pitches.map((midi,n)=>({id:[visit,i,n].join('/'),midi,string:1,fret:midi-64}))})));
}
test('projects written positions onto original MIDI IDs and onset without modifying either score',()=>{
  const primary=events([[[38,69]]]), guitar=events([[[69,38]]]);
  guitar[0].startTick=200;
  Object.assign(guitar[0].notes[1],{string:6,fret:0});
  const mapping=matchFingeringScore(primary,guitar,track);
  const projected=projectFingeringEvent(primary[0],mapping.byNote);
  assert.equal(mapping.matched,1);
  assert.equal(projected.startTick,0);assert.equal(projected.notes[0].id,primary[0].notes[0].id);
  assert.deepEqual(projected.notes.map(n=>[n.string,n.fret]),[[6,0],[1,5]]);
  assert.equal(primary[0].notes[0].string,1);
  guitar[0].notes[1].fret=2;
  assert.equal(matchFingeringScore(primary,guitar,track).matched,0);
  assert(projectFingeringEvent(primary[0],new Map()).notes.every(n=>n.string===null));
});
test('conflicting repeat counts leave the ambiguous phrase blank',()=>{
  const intro=[[[65]],[[66]]], phrase=[[[68]],[[69]]], outro=[[[72]],[[73]]];
  const m=events([...intro,...phrase,...phrase,...outro]),g=events([...intro,...phrase,...outro]);
  const result=matchFingeringScore(m,g,track);
  assert.deepEqual(m.map(e=>result.byNote.has(e.notes[0].id)),[true,true,false,false,false,false,true,true]);
});
test('matches a unique attack sequence across different barlines and skips muted material',()=>{
  const phrase=Array.from({length:10},(_,i)=>[65+i]);
  const m=events([[[64]],[[66]],phrase.slice(0,6),phrase.slice(6),[[79]],[[80]]]);
  const g=events([[[64]],[[66]],phrase.slice(0,3),phrase.slice(3),[[79]],[[80]]]);
  assert.equal(matchFingeringScore(m,g,track).matched,m.length);
  g[5].isPercussive=true;
  assert(!matchFingeringScore(m,g,track).byNote.has(m[5].notes[0].id));
});
