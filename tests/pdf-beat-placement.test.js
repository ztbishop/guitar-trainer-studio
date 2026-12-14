import test from 'node:test';
import assert from 'node:assert/strict';
import {guitarBeatRows,printedBeatPositions} from '../js/pdf-beat-mapping.js';
import {adjustedBeatStrip, guitarNotePosition, locateBeatStrips, noteheadWidth} from '../js/pdf-beat-placement.js';

const box={x:.05,y:.1,w:.9,h:.8};
const notes=[52,55,59,60].map((midi,i)=>({start:i/4,notes:[guitarNotePosition(midi)]}));
function page() {
  const width=400, height=300, pixels=new Uint8Array(width*height).fill(255);
  const staves=[{lines:5,top:60,bottom:108,gap:12,left:20,right:380},
    {lines:6,top:174,bottom:234,gap:12,left:20,right:380}];
  for (const staff of staves) for(let y=staff.top;y<=staff.bottom;y+=12)
    pixels.fill(0,y*width+20,y*width+380);
  return {width,height,pixels,staves};
}
function draw(p, x, y) {
  for(let v=-6;v<=6;v++) for(let u=-8;u<=8;u++) {
    if ((u/7)**2+((v+u*.26)/5.5)**2<1) p.pixels[(v+y)*p.width+x+u]=0;
  }
}

test('use five-line guitar notation for uneven spacing even when the box includes TAB',()=>{
  const p=page();
  const xs=[100,143,181,232];
  xs.forEach((x,i)=>draw(p,x,108-6*notes[i].notes[0].step));
  const results=printedBeatPositions(p,box,notes);
  assert.equal(results.size,4);
  for(const [i,x] of xs.entries()){
    const {start,end}=results.get(i/4);
    assert.ok(Math.abs(20+(start+end)*180-x)<2);
  }
  const last=results.get(.75);
  const moved=adjustedBeatStrip(noteheadWidth(box,null,p),last);
  assert.ok(moved.end<.75);
  assert.ok(adjustedBeatStrip(.17,results.get(0)),'a shifted run keeps a single layout throughout');
  assert.equal(adjustedBeatStrip(0,null),null);
  p.pixels.fill(0,160*p.width);
  assert.deepEqual(printedBeatPositions(p,box,notes),results);
  p.staves.shift();
  assert.equal(printedBeatPositions(p,box,notes),null);
});

test('even aligned timing intervals use compact printed heads, including short chords',()=>{
  const p=page();
  [90,180,270,360].forEach((x,i)=>draw(p,x,108-6*notes[i].notes[0].step));
  const aligned=locateBeatStrips(p,box,notes);
  const width=noteheadWidth(box,null,p);
  for (const match of aligned) {
    const strip=adjustedBeatStrip(width,match);
    assert.ok(Math.abs((strip.end-strip.start)*360-15)<.01);
  }
  const short=locateBeatStrips(p,box,[{...notes[0],end:.1},...notes.slice(1)]);
  const moved=short.map(match=>adjustedBeatStrip(width,match));
  assert.ok(moved[0].start>.1);
  assert.ok(moved.every((strip,i)=>!i || strip.start>=moved[i-1].end));
});

test('saved and matched guides stay centered and fit tight note spacing',()=>{
  for (const match of [{x:.5,maxWidth:.04},{start:.48,end:.52}]) {
    const strip=adjustedBeatStrip(.1,match);
    assert.equal(strip.start,.48);
    assert.equal(strip.end,.52);
  }
  assert.equal(noteheadWidth(box,{pageWidth:1000}),12.5/900);
  assert.equal(noteheadWidth(box),.01/.9);
  assert.equal(adjustedBeatStrip(.1,{x:.01}).start,0);
});

test('leave blank, ambiguous, conflicting and sparse measures on the original guide',()=>{
  const p=page();
  assert.equal(locateBeatStrips(p,box,notes),null);
  [100,143,181,232].forEach((x,i)=>draw(p,x,108-6*notes[i].notes[0].step));
  assert.equal(locateBeatStrips(p,box,notes.slice(0,1)),null);
  assert.equal(locateBeatStrips(p,box,notes.slice().reverse()),null);
  assert.equal(locateBeatStrips(p,box,[notes[0],{start:.5,notes:[]}]),null);
  assert.equal(locateBeatStrips(p,box,notes.map(a=>({...a,notes:[guitarNotePosition(72)]}))),null);
  p.staves[1].lines=5;
  assert.equal(locateBeatStrips(p,box,notes),null);
});

test('an isolated chord needs independent print evidence before the automatic guide moves',()=>{
  const timeline={measures:[{playbackMeasureIndex:0,measureNumber:1,startTick:0,endTick:100}],
    events:[{trackId:'1',playbackMeasureIndex:0,startTick:0,endTick:100,notes:[{attack:true,midi:64}]}]};
  const attacks=guitarBeatRows(timeline,1,null).get(1);
  assert.equal(attacks.length,1);
  const p=page(), bar={width:360,pageWidth:400,
    points:[{start:0,x:80,notes:[{x:80,staff:0,pitch:30,bottom:30,midi:64}]}]};
  assert.equal(printedBeatPositions(p,box,attacks,[],bar),null);
  const glyphs=[{text:'\uE0A4',x:100/400,y:108/300}];
  const strip=printedBeatPositions(p,box,attacks,glyphs,bar).get(0);
  assert.ok(Math.abs(20+(strip.start+strip.end)*180-100)<.01);
});

test('two selected parts share onsets and use timing alone when the PDF has only one staff',()=>{
  const measures=[{measureNumber:1,playbackMeasureIndex:0,startTick:0,endTick:100}];
  const events=[[0,'0',64],[0,'1',43],[0,'2',72],[50,'1',45]].map(([startTick,trackId,midi])=>({
    playbackMeasureIndex:0,startTick,endTick:startTick+50,trackId,notes:[{midi,attack:true}]
  }));
  const attacks=guitarBeatRows({measures,events},'0,1').get(1);
  assert.deepEqual(attacks,[{start:0,end:.5,pitches:[43,64]},{start:.5,end:1,pitches:[45]}]);
  const bar={paired:true,width:360,pageWidth:400,points:[
    {x:80,start:0,notes:[{x:80,staff:0,pitch:30,midi:64,bottom:30}]},
    {x:200,start:.5,notes:[{x:200,staff:1,pitch:19,midi:45,bottom:18}]}
  ]};
  const p=page(),glyphs=[{text:'\uE0A4',x:100/400,y:108/300},{text:'\uE0A4',x:220/400,y:216/300}];
  assert.equal(printedBeatPositions(p,box,attacks,glyphs,bar),null);
  p.staves[1]={...p.staves[1],lines:5,bottom:222};
  const matches=printedBeatPositions(p,box,attacks,glyphs,bar);
  assert(matches.get(0) && matches.get(.5));
  assert.equal(printedBeatPositions(p,box,attacks,glyphs.slice(0,1),bar),null);
  assert.equal(printedBeatPositions(p,box,attacks,glyphs),null);
});

test('a solo part uses its own staff and pitch when both treble and bass are printed',()=>{
  const p=page();
  p.staves[1]={...p.staves[1],lines:5,bottom:222};
  const measures=[{measureNumber:1,playbackMeasureIndex:0,startTick:0,endTick:100}];
  const events=['0','1'].map(trackId=>({playbackMeasureIndex:0,startTick:0,endTick:100,trackId,
    notes:[{midi:trackId==='0'?64:43,attack:true}]}));
  const glyphs=[108,222].map(y=>({text:'\uE0A4',x:100/400,y:y/300}));
  for (const staff of [0,1]) {
    const attacks=guitarBeatRows({measures,events},String(staff),null,true).get(1);
    const note={x:80,staff,pitch:staff?18:30,midi:staff?43:64,bottom:staff?18:30};
    const bar={paired:true,width:360,pageWidth:400,points:[{x:80,start:0,notes:[note]}]};
    assert(printedBeatPositions(p,box,attacks,glyphs,bar)?.get(0));
    assert.equal(printedBeatPositions(p,box,attacks,[glyphs[1-staff]],bar),null);
    assert.equal(printedBeatPositions(p,box,[{...attacks[0],pitches:[65]}],glyphs,bar),null);
  }
});

test('group chords on the selected track and share only compatible repeat visits',()=>{
  const measures=[0,1].map(i=>({playbackMeasureIndex:i,measureNumber:i+1,startTick:i*100,endTick:i*100+100}));
  const timeline={measures,events:measures.flatMap((v,i)=>[
    [0,52],[0,55],[50,59],[75,64,false],[50,66,true,'0']
  ].map(([t,midi,attack=true,trackId='1'])=>({
    trackId,startTick:v.startTick+t,endTick:v.startTick+t+25,playbackMeasureIndex:i,notes:[{attack,midi}]
  })))};
  const rows=guitarBeatRows(timeline,1,[1,1]);
  assert.deepEqual(rows.get(1),[
    {start:0,end:.25,notes:[guitarNotePosition(52),guitarNotePosition(55)]},
    {start:.5,end:.75,notes:[guitarNotePosition(59)]}
  ]);
  assert.equal(guitarBeatRows(timeline,1,[null,null]).size,0);
  timeline.events[5].notes[0].midi=53;
  assert.equal(guitarBeatRows(timeline,1,[1,1]).get(1),null);
  assert.equal(guitarBeatRows(timeline,1,null).size,2);
  timeline.events[0].donorSourceBeatId='3';
  assert.equal(guitarBeatRows(timeline,1,null).get(1),null);
});
