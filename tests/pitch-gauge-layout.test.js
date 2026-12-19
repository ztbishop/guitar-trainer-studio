import test from 'node:test';
import assert from 'node:assert/strict';
import {nearMeasure,initPitchGaugeLayout} from '../js/pitch-gauge-layout.js';

const rect=(x,y,width=300,height=180)=>({x,y,width,height});
const row={viewport:rect(10,60,920,440),active:rect(320,180),
  next:rect(620,180),previous:rect(20,180)};
const size={width:224,height:74};
const crowded={...row,above:rect(10,20,920,140),below:rect(10,380,920,140)};

test('center under the complete staff and TAB, then look above when the next row blocks the space',()=>{
  assert.deepEqual(nearMeasure(row,size),{...rect(358,366,224,74),placement:'below'});
  const above=nearMeasure({...row,below:crowded.below},size);
  assert.equal(above.placement,'above');
  assert.equal(above.y+above.height,174);
  const printed=nearMeasure({...row,below:crowded.below},size,[],true);
  assert.ok(printed.y<above.y,'reserve space for printed tempo and tuning labels');
  assert.equal(nearMeasure(row,size,[rect(350,400)]).placement,'above','controls block a candidate');
});

test('prefer the next measure, then use the previous measure at the end of the line',()=>{
  assert.equal(nearMeasure(crowded,size).placement,'next');
  for(const next of [null,rect(620,380),rect(950,180)]){
    const box=nearMeasure({...crowded,next},size);
    assert.equal(box.placement,'previous');
    assert.ok(box.x+box.width<row.active.x);
  }
  assert.equal(nearMeasure(crowded,size,[row.next]).placement,'previous');
  assert.equal(nearMeasure(crowded,size,[row.previous,row.next]),null);
  assert.equal(nearMeasure({...crowded,active:rect(320,180,500),previous:null},size),null,
    'never squeeze a wide gauge back over the active measure');
});

test('respect pane edges and make use of a short final line',()=>{
  assert.equal(nearMeasure({...row,active:rect(-200,180)},size).x,16);
  assert.equal(nearMeasure({...row,active:rect(920,180)},size).x,700);
  assert.equal(nearMeasure({...crowded,below:rect(10,380)},size).placement,'below');
  assert.equal(nearMeasure({...crowded,below:rect(10,380,300,20)},size).placement,'next');
  assert.equal(nearMeasure({...row,active:rect(320,501)},size),null);
  assert.equal(nearMeasure({...row,viewport:rect(320,60,220,440)},size),null);
  assert.equal(nearMeasure(null,size),null);
});

test('reuse geometry through pitch samples, coalesce scroll and resize, and try PDF in split view',t=>{
  const callbacks={},frames=[],control={getBoundingClientRect:()=>rect(0,0,0,0)};
  const pane={addEventListener:(key,fn)=>{callbacks[key]=fn;}};
  const panel={dataset:{},style:{removeProperty(key){delete this[key];}},getBoundingClientRect:()=>size,
    parentElement:{getBoundingClientRect:()=>({left:10,top:60}),clientLeft:0,clientTop:0,querySelector:()=>control}};
  const elements={'bend-feedback':panel,'btn-instrument-toggle':control};
  globalThis.document={getElementById:id=>elements[id]??pane};
  globalThis.requestAnimationFrame=fn=>frames.push(fn);
  globalThis.ResizeObserver=class{constructor(fn){callbacks.resize=fn;}observe(){}};
  t.after(()=>{delete globalThis.document;delete globalThis.requestAnimationFrame;delete globalThis.ResizeObserver;});
  const calls=[];
  const pdf={pitchGaugeView:'split',pitchGaugeBounds:(bar,visit)=>{calls.push([bar,visit]);return row;}};
  const layout=initPitchGaugeLayout(bar=>{calls.push(bar);return bar===5?row:null;},pdf);
  const event={measureNumber:5,originalVisit:9};
  for(let i=0;i<100;i++)layout.update({...event,pitch:64+i/100},'near');
  assert.deepEqual(calls,[5]);
  assert.equal(panel.style.left,'348px');
  assert.equal(panel.style.top,'306px');
  callbacks.resize();callbacks.scroll();callbacks['pdf-layout-change']();
  assert.equal(frames.length,1);
  frames.shift()();
  layout.update({...event,measureNumber:6},'near');
  assert.deepEqual(calls,[5,5,6,[6,9]]);
  pdf.pitchGaugeView='pdf';
  layout.update({...event,originalVisit:11},'near');
  assert.deepEqual(calls.at(-1),[5,11]);
  layout.update(event,'upper-left');
  assert.equal(panel.dataset.placement,'upper-left');
  assert.equal(panel.style.left,undefined);
  assert.equal(panel.style.top,undefined);
});
