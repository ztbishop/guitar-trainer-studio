import test from 'node:test';
import assert from 'node:assert/strict';
import {tapProbe,rawMarks,modelMarks,writtenNotes,performance,connections,witness} from './right-hand-tap-fixtures.cjs';

const probe=tapProbe(),{at}=probe;
const baseline=process.env.GTS_TAP_BASELINE ? tapProbe(process.env.GTS_TAP_BASELINE) : null;

function assertRoundTrip(bytes){
  const score=probe.read(bytes),expected=rawMarks(probe,probe.xml(bytes));
  assert.deepEqual(modelMarks(score),expected,'exact original GPIF note mask in model');
  const codec=probe.p.JsonConverter,settings=new at.Settings();
  const json=codec.jsonToScore(codec.scoreToJson(score),settings);
  const worker=codec.jsObjectToScore(structuredClone(codec.scoreToJsObject(score)),settings);
  const gp=probe.gp(score),reopened=probe.read(gp);
  assert.deepEqual(rawMarks(probe,probe.xml(gp)),expected,'inspect the actual GP archive, not only the importer');
  for(const copy of [json,worker,reopened]){
    assert.deepEqual(modelMarks(copy),expected);
    assert.deepEqual(connections(copy),connections(score));
    assert.deepEqual(performance(at,copy),performance(at,score));
  }
  if(baseline){
    const original=baseline.read(bytes);
    assert.deepEqual(connections(score),connections(original));
    assert.deepEqual(performance(at,score),performance(baseline.at,original));
  }
  return score;
}

function svg(score,view='both',effects=true){
  for(const track of score.tracks)for(const staff of track.staves){
    staff.showStandardNotation=view!=='tab';staff.showTablature=view!=='score';
  }
  const settings=new at.Settings();settings.core.engine='svg';settings.core.enableLazyLoading=false;
  if(!effects)settings.notation.elements.set(at.NotationElement.EffectTap,false);
  const renderer=new at.rendering.ScoreRenderer(settings),chunks=[];renderer.width=1000;
  renderer.error.on(e=>{throw e;});
  renderer.partialRenderFinished.on(e=>{if(e.renderResult)chunks.push(e.renderResult);});
  renderer.renderScore(score,score.tracks.map(t=>t.index));
  assert(chunks.length>0);
  return chunks.join('');
}
for(const scope of ['none'])test(`ordinary ${scope} keeps conventional beat-level display and exact GP flags`,()=>{
  const {bytes,score:legacyModel}=witness(probe,{scope}),score=assertRoundTrip(bytes),render=svg(score);
  assert.equal(modelMarks(score).length,{single:1,all:2,none:0,legacy:2}[scope]);
  assert(!render.includes('at-right-hand-tap'));
  assert.equal(/>T<\/text>/.test(render),scope!=='none');
  if(scope==='legacy'){
    assert.equal(modelMarks(legacyModel).length,0);
    assert.match(svg(legacyModel),/>T<\/text>/);
  }
});
