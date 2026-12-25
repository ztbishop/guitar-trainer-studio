// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTimingText} from '../js/media-timing-file.js';
import {validateSoundslice} from '../js/lesson-import-data.js';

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
