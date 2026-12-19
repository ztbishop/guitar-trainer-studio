// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
import {lessonPdfLayout,lessonPdfPart} from '../js/lesson-pdf-positions.js';
import {validPdfMarkers} from '../js/pdf-markers.js';
import {pointAt} from '../js/pdf-attack-index.js';
import {validateLesson} from '../js/lesson-import-data.js';

const scoreHash='a'.repeat(64),pdfHash='b'.repeat(64);
const frame={page:1,x:.1,y:.2,w:.4,h:.15};
const points=[{t:0,x:.1},{t:25000000,x:null},{t:50000000,x:.6}];
const input=()=>({version:1,scoreSha256:scoreHash,pdfSha256:pdfHash,measureCount:2,pageCount:1,
  boxes:{1:{...frame,highlights:{enabled:true,source:1,points:structuredClone(points)}},2:{...frame,x:.5}}});
const read=map=>lessonPdfLayout(map,scoreHash,pdfHash,2,1);
const bar={signature:'0=50,57|25000000=54|50000000=55',attacks:points.map(p=>({key:p.t})),byTick:new Map([[0,0],[96,1],[192,2]])};
const index={sourceFor:n=>n,score:[bar,bar],visits:[bar,bar]};

test('lesson PDF positions are available only for a paired v2 or v3 import',()=>{
  const files={format:'gts-lesson',version:2,title:'Lesson',lessonUrl:'https://example.com',
    score:{fileName:'study.musicxml',base64:btoa('<score-partwise/>')},
    pdf:{fileName:'study.pdf',base64:btoa('%PDF-1.4\n%%EOF')},pdfPositions:input()};
  assert.deepEqual(validateLesson(files).pdfPositions,input());
  assert.deepEqual(validateLesson({...files,version:3,recording:{kind:'local-choice'}}).pdfPositions,input());
  assert.equal(validateLesson({...files,score:null}).pdfPositions,undefined);
  const {pdf,...onlyScore}=files;
  assert.equal(validateLesson(onlyScore).pdfPositions,undefined);
  assert.equal(validateLesson({...files,version:1}).pdfPositions,undefined);
});

test('only the same original files, page count and complete written boxes match',()=>{
  for(const change of [
    m=>m.version=2,m=>m.scoreSha256=pdfHash,m=>m.pdfSha256=scoreHash,m=>m.measureCount=3,m=>m.pageCount=2,
    m=>delete m.boxes[1],m=>m.boxes[2].w=0,m=>m.boxes[1].page=2,m=>m.boxes[1].x=NaN,
    m=>m.boxes[2].y=.95,m=>m.mapping=[2,1],m=>m.markers={}
  ]){
    const map=input();change(map);assert.equal(read(map),undefined);
  }
});

test('receiver rebuilds track signatures and preserves editable points and deliberate gaps',()=>{
  const map=input();
  map.boxes[1].highlights.signature='foreign';
  map.boxes[1].highlights.points[0].candidates=[.8];
  const layout=read(map),{anchors,placed}=lessonPdfPart(layout,index);
  assert.deepEqual(layout.boxes,{1:frame,2:{...frame,x:.5}});
  assert.equal(placed,2);
  assert.deepEqual(anchors,{1:{box:frame,source:1,signature:bar.signature,needsReview:false,points}});
  assert(validPdfMarkers({showBoxes:true,tracks:{0:{anchors,enabled:true}}}));
  const visit={playbackMeasureIndex:0};
  assert.deepEqual(pointAt(index,anchors,visit,1,0),points[0]);
  assert.equal(pointAt(index,anchors,visit,1,96),undefined);
  assert.deepEqual(pointAt(index,anchors,visit,1,192),points[2]);
});

test('unmatched or unsafe points leave valid boxes and other measures usable',()=>{
  for(const change of [h=>h.source=2,h=>h.enabled=false,h=>h.points.pop(),h=>h.points[0].t=1,
    h=>h.points[2].x=.05,h=>h.points[2].x=1.1,h=>h.points[1]=null]){
    const map=input();
    map.boxes[2].highlights={...structuredClone(map.boxes[1].highlights),source:2};
    change(map.boxes[1].highlights);
    const layout=read(map);
    assert.deepEqual(layout.boxes[1],frame);
    assert.deepEqual(Object.keys(lessonPdfPart(layout,index).anchors),['2']);
  }
  assert.equal(lessonPdfPart(read(input()),{...index,sourceFor:()=>null}).placed,0);
});
