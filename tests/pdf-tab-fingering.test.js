import test from 'node:test';
import assert from 'node:assert/strict';
import {matchPdfTab,pdfTabTunings,printedTokenCenters} from '../js/pdf-tab-fingering.js';
import {projectFingeringEvent} from '../js/fingering-score.js';
import {buildFretboardModel} from '../js/practice-visuals.js';
import {RealtimeSession} from '../js/realtime-session.js';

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

test('joined PDF text uses the actual ink positions, including two-digit frets',()=>{
  const width=120, pixels=new Uint8Array(width*45).fill(255);
  pixels.fill(0,width*20,width*21); // The printed string spans every gap.
  for(const [left,right] of [[3,11],[25,32],[36,43],[91,100]]) {
    for(let y=14;y<=26;y++) pixels.fill(0,width*y+left,width*y+right+1);
  }
  const locate=tokens=>printedTokenCenters(pixels,width,0,110,20,20,tokens);
  assert.deepEqual(locate(['2','10','2']),[7,34,95.5]);
  assert.equal(locate(['2','1','0','2']),null);
  assert.equal(locate(['2','1','2']),null);
});

test('a printed unison shares the primary MIDI note and feedback across both positions',()=>{
  const doubled=structuredClone(tab);
  doubled[2].push({string:2,fret:8}); // Same G as first string, fret 3.
  const result=matchPdfTab(midi,[doubled],tuning);
  assert.equal(result.matched,8);
  const currentEvent=projectFingeringEvent(midi[2],result.byNote);
  assert.deepEqual(currentEvent.notes.map(n=>[n.id,n.string,n.fret]),[['2-0',1,3],['2-0',2,8]]);
  const track={staves:[{tuning}]};
  const model=buildFretboardModel({track,currentEvent,noteStates:{'2-0':'correct'}});
  assert.deepEqual(model.targets.map(p=>[p.string,p.fret,p.state]),[[1,3,'correct'],[2,8,'correct']]);
  const preview=buildFretboardModel({track,currentEvent:projectFingeringEvent(midi[1],result.byNote),
    contextEvents:[{...currentEvent,previewState:'future'}]});
  assert.deepEqual(preview.context.map(p=>[p.string,p.fret]),[[1,3],[2,8]]);
  for(const hex of [false,true]) {
    const session=new RealtimeSession([{...midi[2],id:'unison',startTick:0,startTimeMs:0}],{hex});
    session.started=true;
    session.noteOn({midi:67,rawMidi:67,velocity:90,channel:3,stringHint:hex?3:null,at:0},0);
    assert.equal(session.stats().correct,1);
    assert.equal(session.stats().total,1);
  }
  const conflict=structuredClone(doubled);
  conflict[2][1]={string:3,fret:12};
  assert.equal(matchPdfTab(midi,[doubled,conflict],tuning).byNote.has('2-0'),false);
  // Even with equal note counts, the duplicated pitch must be the same.
  const written=structuredClone(tab), played=structuredClone(midi);
  written[0].push({string:2,fret:5});
  played[0].notes.push({id:'extra',midi:40});
  assert.equal(matchPdfTab(played,[written],tuning).matched,7);
});

test('repeated attacks can look both ways for distinctive context on one line',()=>{
  const line=[...tab,...Array(18).fill(tab[7]),...tab];
  const music=line.map((chord,i)=>({notes:chord.map(n=>({id:i+'/'+n.string,midi:tuning[n.string-1]+n.fret}))}));
  assert.equal(matchPdfTab(music,[line],tuning).matched,music.length);
  assert.equal(matchPdfTab(music.slice(8,26),[line],tuning).matched,0);
});

test('only a unique matching edge can locate the next repeated line on the same page',()=>{
  const repeated=Array(12).fill(tab[2]);
  const music=[...midi,...repeated.map((_,i)=>({notes:[{id:'r'+i,midi:67}]}))];
  assert.equal(matchPdfTab(music,[tab,repeated],tuning).matched,20);
  assert.equal(matchPdfTab(music,[tab,[],repeated],tuning).matched,8);
  assert.equal(matchPdfTab(music,[tab,repeated,[],tab],tuning).matched,8);
  const changed=structuredClone(music);
  changed[11].notes[0].midi++;
  assert.equal(matchPdfTab(changed,[tab,repeated],tuning).matched,11);
  const reversed=[...music.slice(8),...midi];
  assert.equal(matchPdfTab(reversed,[repeated,tab],tuning).matched,20);
});
