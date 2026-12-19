import test from 'node:test';
import assert from 'node:assert/strict';
import {pitchGaugeMeasure} from '../js/pdf-companion.js';
import {readingPages} from '../js/pdf-reading-pages.js';

test('the PDF gauge follows the original visit, including repeats and skipped boxes',()=>{
  const visits=[1,2,1,2].map((measureNumber,i)=>({
    measureNumber,playbackMeasureIndex:i,startTick:100*i,endTick:100*(i+1)
  }));
  const mapping=[3,1,4,null];
  assert.equal(pitchGaugeMeasure(2,2,visits,null,300),2);
  assert.equal(pitchGaugeMeasure(1,1,visits,mapping,200),3);
  assert.equal(pitchGaugeMeasure(1,3,visits,mapping,0),4);
  assert.equal(pitchGaugeMeasure(2,4,visits,mapping,100),null);
  assert.equal(pitchGaugeMeasure(1,undefined,visits,mapping,200),4);
  assert.equal(pitchGaugeMeasure(1,undefined,visits,mapping,100),null);
  assert.equal(pitchGaugeMeasure(2,0,visits,mapping,100),null);
  assert.equal(pitchGaugeMeasure(2,1,visits,mapping,100),null);
});

function readerFixture(t) {
  const {document,IntersectionObserver,cancelAnimationFrame}=globalThis;
  t.after(()=>Object.assign(globalThis,{document,IntersectionObserver,cancelAnimationFrame}));
  let reads=0;
  const rects=[{left:112,top:-220,width:640,height:800},{left:112,top:592,width:640,height:640}];
  const element=()=>({
    dataset:{},style:{},append(){},replaceChildren(){},setAttribute(){},
    getBoundingClientRect(){reads++;return rects[this.dataset.page-1];}
  });
  globalThis.document={createElement:element};
  globalThis.cancelAnimationFrame=()=>{};
  globalThis.IntersectionObserver=class { observe(){} disconnect(){} };
  const root={...element(),classList:{contains:name=>name==='marking' && root.marking}};
  const scroll={clientLeft:2,clientTop:4,clientWidth:640,clientHeight:480,
    getBoundingClientRect:()=>({left:100,top:20}),addEventListener(){}};
  const reader=readingPages(scroll,root,null,null,null,true);
  reader.load(rects.map(rect=>({getViewport:()=>rect})));
  const populate=(boxes,anchors)=>reader.populate(boxes,element,String,anchors);
  return {reader,populate,root,rects,scroll,reads:()=>reads};
}

const box=(x,y=.375,h=.125,page=1)=>({x,y,w:.25,h,page});

test('printed neighbors use physical rows and include anchor frames and other pages',t=>{
  const {reader,populate,reads}=readerFixture(t);
  populate({1:box(.5),2:box(0),3:box(0,.125),4:box(.25,.125,.1875),5:box(.25,.125,.125,2)},
    {6:{box:box(.25)},1:{box:box(.75)}}); // A drawn measure takes priority.
  assert.deepEqual(reader.pitchGaugeBounds(6),{
    viewport:{x:102,y:24,width:640,height:480},
    active:{x:272,y:80,width:160,height:100},
    previous:{x:112,y:80,width:160,height:100},
    next:{x:432,y:80,width:160,height:100},
    above:{x:112,y:-120,width:320,height:150},
    below:{x:272,y:672,width:160,height:80}
  });
  assert.equal(reads(),2,'only one layout read per relevant PDF page');
  assert.equal(reader.pitchGaugeBounds(2).previous,null);
  assert.equal(reader.pitchGaugeBounds(1).next,null);
  assert.equal(reader.pitchGaugeBounds(5),null,'the next page is not visible yet');
});

test('scroll, zoom and new markings update the gauge without retaining obsolete boxes',t=>{
  const {reader,root,scroll,rects,populate}=readerFixture(t);
  populate({1:box(.25)});
  assert.equal(reader.pitchGaugeBounds(1).above,null);
  assert.equal(reader.pitchGaugeBounds(1).below,null);
  Object.assign(rects[0],{left:-160,top:-620,width:1280,height:1600});
  assert.deepEqual(reader.pitchGaugeBounds(1).active,{x:160,y:-20,width:320,height:200});
  rects[0].left=-620;
  assert.equal(reader.pitchGaugeBounds(1),null);
  populate({2:box(.625)});
  assert.equal(reader.pitchGaugeBounds(1),null);
  assert.equal(reader.pitchGaugeBounds(2).active.x,180);
  root.marking=true;
  assert.equal(reader.pitchGaugeBounds(2),null);
  root.marking=false;
  scroll.clientHeight=0;
  assert.equal(reader.pitchGaugeBounds(2),null);
  scroll.clientHeight=480;
  reader.clear();
  assert.equal(reader.pitchGaugeBounds(2),null);
});
