import test from 'node:test';
import assert from 'node:assert/strict';
import {guitarBeatRows,printedBeatPositions} from '../js/pdf-beat-mapping.js';
import {adjustedBeatStrip, approximateBeatStrip, guitarNotePosition, locateBeatStrips, noteheadWidth} from '../js/pdf-beat-placement.js';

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

test('a muted strum leaves its pitched neighbours intact without manufacturing an X position',()=>{
  const p=page(), attacks=[...notes,{start:.375,notes:[]}].sort((a,b)=>a.start-b.start);
  [100,143,181,232].forEach((x,i)=>draw(p,x,108-6*notes[i].notes[0].step));
  const matches=printedBeatPositions(p,box,attacks);
  assert.equal(matches.size,4);
  assert(!matches.has(.375));
  assert.equal(printedBeatPositions(p,box,[{start:0,notes:[]}]),null);
  const x=approximateBeatStrip({width:.04,strips:matches},{start:.375,end:.5});
  assert.ok(Math.abs(20+(x.start+x.end)*180-162)<2);
  assert.ok(x.end-x.start<=.041);
});

test('a long uncertain beat stays compact and short beats stay inside the box',()=>{
  const strip=approximateBeatStrip({width:.04,inset:.2},{start:0,end:1});
  assert.ok(Math.abs(strip.end-strip.start-.04)<1e-6);
  assert.ok(Math.abs((strip.start+strip.end)/2-.2)<1e-6);
  const last=approximateBeatStrip({width:.04},{start:.995,end:1});
  assert.ok(last.start>0 && last.end<=1 && last.end-last.start<=.00501);
});

function fret(x,line,n) {
  return {x:(x-4)/400,y:(174+line*12+4)/300,span:8/400,height:12/400,
    ...(n===null?{muted:true}:{tokens:[String(n)]})};
}

test('a full matching TAB bar can supply missing chord and muted positions without XML spacing',()=>{
  const p=page(), attacks=[[59,64],[],[55,60,65]].map((played,i)=>({
    start:i/3,notes:played.map(guitarNotePosition),played
  }));
  const text=[fret(70,0,0),fret(70,1,0),fret(185,0,null),fret(185,1,null),
    fret(290,0,1),fret(290,1,1),fret(290,2,0)];
  const matches=printedBeatPositions(p,box,attacks,text);
  assert.deepEqual(Array.from(matches.values(),m=>Math.round(20+(m.start+m.end)*180)),[70,185,290]);
  assert.equal(printedBeatPositions(p,box,attacks,text.filter(g=>!g.muted)),null);
  assert.equal(printedBeatPositions(p,box,attacks,[...text.slice(0,-1),fret(290,2,1)]),null);
  assert.equal(printedBeatPositions(p,box,attacks.slice().reverse(),text),null);
  p.staves.shift();
  assert.equal(printedBeatPositions(p,box,attacks,text),null);
});

test('overprinted fret numbers and Xs retain separate strings, repeated strokes and repeated notes',()=>{
  const p=page(), attacks=[[64,67,72],[67],[67],[],[],[64]].map((played,i)=>({
    start:i/6,notes:played.map(guitarNotePosition),played
  }));
  const text=[fret(60,0,8),fret(60,1,8),fret(60,2,9),fret(110,1,8),fret(160,1,8),
    fret(210,1,null),fret(210,2,null),fret(260,5,null),fret(310,2,9)];
  // Widths of overprinted two-digit frets can differ by ~1e-13 raster pixels.
  const copies=text.map(g=>({...g,x:g.x+.5/400,span:g.span+Number.EPSILON}));
  const read=extra=>printedBeatPositions(p,box,attacks,[...text,...extra].sort((a,b)=>a.x-b.x));
  assert.deepEqual(read(copies),read([]));
  assert.deepEqual([...read(copies).values()].map(m=>Math.round(20+(m.start+m.end)*180)),
    [60,110,160,210,260,310]);
  assert.equal(read([copies[0]]),null,'one isolated duplicate is ambiguous');
  for (const change of [{tokens:['9']},{muted:true},{x:text[0].x+2/400},{height:13/400},{span:9/400}]) {
    assert.equal(read([{...copies[0],...change},...copies.slice(1)]),null);
  }
});

test('a lone Guitar Pro chord needs both matching frets and a unique aligned notation chord',()=>{
  const p=page(), pitches=[52,55,59], attacks=tabEvents([[0,100,pitches]]);
  const text=[fret(100,3,2),fret(100,2,0),fret(100,1,0)];
  const chord=x=>pitches.forEach(midi=>draw(p,x,108-6*guitarNotePosition(midi).step));
  const read=glyphs=>printedBeatPositions(p,box,attacks,glyphs);
  assert.equal(read(text),null,'TAB alone');
  chord(100);
  assert.equal(read([]),null,'notation alone');
  assert.equal(read(text.slice(1)),null,'incomplete chord');
  assert.equal(read(text.map(g=>({...g,x:g.x+.2}))),null,'notation and TAB disagree on location');
  const strip=read(text).get(0);
  assert.ok(Math.abs(20+(strip.start+strip.end)*180-100)<2);
  chord(220);
  assert.equal(read(text),null,'competing notation chord');
});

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

function duetPage(gap=7) {
  const staves=[{bottom:84,gap},{bottom:160,gap:10},{bottom:240,gap:10}]
    .map(s=>({...s,top:s.bottom-4*s.gap,lines:5,left:20,right:380}));
  return {width:400,height:300,staves,pixels:new Uint8Array(400*300).fill(255)};
}

test('a three-staff duet follows the selected part, including an octave on a reduced staff',()=>{
  const p=duetPage();
  const solo={x:80,staff:0,pitch:39,midi:79,bottom:30,y:-21};
  const bass={x:180,staff:2,pitch:18,midi:43,bottom:18};
  const bar={paired:true,staffCount:3,width:360,pageWidth:400,points:[
    {x:80,start:0,notes:[solo]},{x:180,start:.5,notes:[bass]}
  ]};
  const attacks=[{start:0,pitches:[79]},{start:.5,pitches:[43]}];
  const glyphs=[{text:'\uE0A4',x:.25,y:77/300},{text:'\uE0A4',x:.5,y:240/300}];
  const match=()=>printedBeatPositions(p,box,attacks,glyphs,bar);
  assert.deepEqual([...match().values()].map(Boolean),[true,true]);
  glyphs[0].y=153/300;
  assert.equal(match(),null,'the other instrument cannot replace a missing solo head');
  glyphs[0].y=77/300;
  attacks[0].pitches=[78];
  assert.equal(match(),null,'the wrong pitch cannot match on x alone');
  attacks[0].pitches=[79];
  p.staves[1].lines=6;
  assert.equal(match(),null,'TAB cannot stand in for a missing staff');
  p.staves.splice(1,1);
  assert.equal(match(),null);
});

test('a faint grouped hollow head needs ink and a verified same-onset head in the companion part',()=>{
  const p=duetPage(12);
  const point=staff=>({start:0,x:80,notes:[{x:80,staff,pitch:30,midi:64,bottom:30}]});
  const bar={paired:true,staffCount:3,width:360,pageWidth:400,points:[point(0)],companion:[point(1)]};
  const run={text:'\uE0A4 \uE0A3',grouped:true,x:.12,end:(100+.63*12)/400,y:84/300};
  const other={text:'\uE0A4',x:102/400,y:160/300};
  const match=()=>printedBeatPositions(p,box,[{start:0,pitches:[64]}],[run,other],bar);
  assert.equal(match(),null,'a run with no ink on the active staff is insufficient');
  draw(p,100,84);
  p.pixels=p.pixels.map(value=>value || 140);
  const {start,end}=match().get(0);
  assert.ok(Math.abs(20+(start+end)*180-100)<.01,'keep the active head center');
  other.y=240/300;
  assert.equal(match(),null,'the companion pitch must be on its own staff');
  other.y=160/300;
  bar.companion[0].start=.5;
  assert.equal(match(),null,'an unrelated onset cannot confirm the head');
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

function tabEvents(events,length=400) {
  const timeline={ticksPerQuarter:100,
    measures:[{playbackMeasureIndex:0,measureNumber:1,startTick:0,endTick:length}],
    events:events.map(([startTick,endTick,pitches,grace])=>({
      trackId:'1',playbackMeasureIndex:0,startTick,endTick,grace,
      notes:pitches.map(midi=>({midi,attack:true}))
    }))};
  return guitarBeatRows(timeline,1,null).get(1);
}

function tabBar(chords,duration=4) {
  const points=chords.map((pitches,i)=>{
    const x=80+80*i;
    const notes=pitches.flatMap(midi=>[0,1].map(staff=>({
      x,staff,midi,sounding:midi,bottom:23,pitch:23+guitarNotePosition(midi).step
    })));
    return {start:i/chords.length,x,notes};
  });
  return {width:360,pageWidth:400,points,tab:true,duration};
}

test('a grace delay can share a verified written chord, never add a grace stop',()=>{
  const p=page(), bar=tabBar([[52,55],[59]]);
  const events=[[0,200,[52]],[0,25,[54],true],[25,200,[55]],[200,400,[59]]];
  const glyphs=[[100,52],[100,55],[180,59]].map(([x,midi])=>({
    x:x/p.width,y:(108-6*guitarNotePosition(midi).step)/p.height,text:'\uE0A4'
  }));
  const read=()=>printedBeatPositions(p,box,tabEvents(events),glyphs,bar);
  const found=read();
  assert.deepEqual([...found.keys()],[0,25/400,.5]);
  assert.ok(found.get(0) && found.get(.5));
  assert.deepEqual(found.get(0),found.get(25/400));
  events[2][2]=[60];
  assert.equal(read()?.get(25/400) ?? null,null,'mismatched delayed pitch');
  events[2][2]=[55];
  events.splice(1,1);
  assert.equal(read()?.get(25/400) ?? null,null,'separate attack without a grace');
});

test('a single chord in a different engraving needs a unique multi-pitch match',()=>{
  const p=page(), pitches=[52,55,59], bar=tabBar([pitches]);
  bar.width=540;
  const chord=x=>pitches.forEach(midi=>draw(p,x,108-6*guitarNotePosition(midi).step));
  const read=()=>printedBeatPositions(p,box,tabEvents([[0,400,pitches]]),[],bar);
  chord(100);
  const strip=read().get(0);
  assert.ok(Math.abs(20+(strip.start+strip.end)*180-100)<2);
  chord(220);
  assert.equal(read(),null,'an equally strong competing chord stays ambiguous');
});

test('a note at the next downbeat cannot receive an overfull measure marker',()=>{
  const p=page(), bar=tabBar([[52],[55],[59],[60]]);
  const row=tabEvents([52,55,59,60].map((midi,i)=>[100*i,100*i+100,[midi]]),300);
  [100,143,181,232].forEach((x,i)=>draw(p,x,108-6*notes[i].notes[0].step));
  const match=printedBeatPositions(p,box,row,[],bar);
  assert.deepEqual([...match.values()].map(Boolean),[true,true,true,false]);
  assert.equal(printedBeatPositions(p,box,row,[],{...bar,tab:false}),null);
  bar.duration=3;
  assert.equal(printedBeatPositions(p,box,row,[],bar),null,'require written rhythm agreement');
});
