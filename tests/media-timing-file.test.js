// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTimingText} from '../js/media-timing-file.js';
import {validateSoundslice} from '../js/lesson-import-data.js';
import {extraTimingBars,matchExtraTiming} from '../js/media-timing-match.js';
import {suggestionDraft} from '../js/audio-sync-score.js';
import {droppedSet} from '../js/score-drop.js';

test('every ordering of a score, recording, PDF and timing has the same roles',()=>{
  const score=new File(['score'],'study.MID',{type:'audio/midi'});
  const recording=new File(['video'],'take.MP4'),pdf=new File(['page'],'sheet.PDF');
  const timing=new File(['[[0,0],[1,1]]'],'study.timesync.JSON');
  function check(chosen,remaining){
    if(remaining.length)return remaining.forEach(file=>check([...chosen,file],remaining.filter(f=>f!==file)));
    const set=droppedSet(chosen);
    assert.equal(set.score,score);
    assert.equal(set.pdf,pdf);
    assert.equal(set.recording,recording);
    assert.equal(set.timingFiles[0],timing);
  }
  check([],[score,recording,pdf,timing]);
  assert.equal(droppedSet([score,new File(['TAB'],'exercise.txt')]),null);
  assert.equal(droppedSet([pdf]),null);
  assert.equal(droppedSet([score,pdf]).pdf,pdf);
  assert.equal(droppedSet([timing,recording]).recording,recording);
  for(const file of [score,pdf,recording,timing,new File(['extra'],'other.zip')])
    assert.throws(()=>droppedSet([score,pdf,recording,timing,file]),/at most one/);
  assert.throws(()=>droppedSet([pdf,recording]),/digital score/);
  assert.throws(()=>droppedSet([recording,new File([' '.repeat(1000001)],'points.txt')]),/1 MB/);
});

test('timing text keeps playback order, decimal seconds and Soundslice positions',()=>{
  const rows=[[0,0.25],[1,2],[4,9.875]];
  assert.deepEqual(parseTimingText('\uFEFF0\t0.25\r\n1, 2\r\n\r\n4 9.875\n'),rows);
  assert.deepEqual(parseTimingText(JSON.stringify(rows)),rows);
  assert.deepEqual(parseTimingText('[[0,1],[0,2,240,0],[1,3]]'),[[0,1],[0,2,240,0],[1,3]]);
});

test('timing import rejects partial rows, non-timing files and invalid point order',()=>{
  for(const value of ['','[]','[[0,1]', '{"profiles":[]}', '0 1\n1 2 3', '0 1\n1 2s',
    '0 1\n1 1:02','0 1\nA|----|','0 1\n0 2','0 1\n1 0.5','1 2\n2 3']){
    assert.throws(()=>validateSoundslice(parseTimingText(value)),value);
  }
  assert.throws(()=>parseTimingText('0 1\n'.repeat(4097)),/4096/);
});

test('only offer passage matching for consecutive, visible, in-range downbeats beyond the score',()=>{
  const full=[[0,0],[1,1],[2,2],[3,3]];
  assert.equal(extraTimingBars(full,3,4),null);
  assert.equal(extraTimingBars(full,2,2.8),null);
  for(const rows of [[[0,0],[3,3]],[[0,0],[1,1],[2,2,0,1],[3,3]],
    [[0,0],[1,1,240],[2,2],[3,3]],[...full,[3,3.1,60]]])
    assert.equal(extraTimingBars(rows,2,4),null);
  assert.throws(()=>extraTimingBars([[0,1],[1,0],[2,2],[3,3]],2,4),/increase/);
});

test('audio evidence places an unscored passage without stretching times or losing interior points',async()=>{
  const queries=Array.from({length:6},(_,i)=>({duration:1,probes:[{time:0.5,pitches:[i],weight:1}]}));
  const features=new Float32Array(25*12*9);
  const rows=[[0,0],[1,1],[2,2],[3,3],[4,4],[4,4.3,240],[5,5],[6,6],[7,7]];
  const match=()=>matchExtraTiming(extraTimingBars(rows,6,9),queries,features,9);
  assert.throws(match,/Could not verify/);
  [0.5,1.5,4.3,5.5,6.5,7.5].forEach((time,i)=>{features[12*Math.round(time*25)+i]=1;});
  const {matches,note}=match();
  assert.match(note,/2.00 to 4.00.*estimated/);
  assert.deepEqual(matches.map(([take])=>take.start),[0,1,4,5,6,7]);
  assert.equal(matches.at(-1)[0].end,8);
  const timingText=JSON.stringify(rows);
  const draft=await suggestionDraft({measures:queries.map((_,i)=>({measureNumber:i+1,occurrence:1})),
    choices:queries.map(()=>0),matches,trackId:'0',scoreSha256:'a'.repeat(64),sourceSha256:'b'.repeat(64),timingText});
  assert.equal(draft.originalTimingText,timingText);
  assert.deepEqual(draft.candidatePlan.musicalVisits[2].anchors[1],{seconds:4.3,offset480:240});
  assert.deepEqual(draft.candidatePlan.intervals.map(i=>[i.startSeconds,i.endSeconds]),[[2,4]]);
  rows.push([8,8]);
  assert.doesNotMatch(match().note,/estimated/);
  assert.equal(match().matches.at(-1)[0].end,8);
});
