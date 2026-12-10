import test from 'node:test';
import assert from 'node:assert/strict';
import {matchPdfTab,pdfTabTunings} from '../js/pdf-tab-fingering.js';

const tuning=pdfTabTunings.standard;
const tab=[0,2,3,0,4,2,1,3].map(fret=>[{string:1,fret}]);
tab[0].push({string:6,fret:0});
const midi=tab.map((chord,i)=>({notes:chord.map((n,j)=>({id:i+'-'+j,midi:tuning[n.string-1]+n.fret}))}));

test('repeated MIDI visits use the same printed shape, including the whole opening chord',()=>{
  const repeat=midi.map(e=>({notes:e.notes.map(n=>({...n,id:'r'+n.id}))}));
  const match=matchPdfTab([...midi,...repeat],[tab],tuning);
  assert.equal(match.matched,16);
  assert.equal(match.byNote.size,18);
  assert.deepEqual(match.byNote.get('r0-1'),{midi:40,string:6,fret:0});
  assert.equal(matchPdfTab(midi,[tab],pdfTabTunings['drop-d']).matched,0);
});
test('conflicting printed positions leave that attack blank on every visit',()=>{
  const alternate=structuredClone(tab);
  alternate[2]=[{string:2,fret:8}];
  const match=matchPdfTab(midi,[tab,alternate,tab],tuning);
  assert.equal(match.matched,7);
  assert.equal(match.byNote.has('2-0'),false);
});
test('partial chords, uncertain columns and isolated short systems cannot supply a match',()=>{
  const partial=structuredClone(tab);
  partial[0].pop();
  assert.equal(matchPdfTab(midi,[partial],tuning).matched,0);
  assert.equal(matchPdfTab(midi,[[null,...tab.slice(1)]],tuning).matched,0);
  assert.equal(matchPdfTab(midi,[tab.slice(0,4),tab.slice(4)],tuning).matched,0);
});
