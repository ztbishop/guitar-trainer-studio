import test from 'node:test';
import assert from 'node:assert/strict';
import {initAlphaTab,pitchGaugeNotationBounds} from '../js/alphatab-host.js';
import {nativeAlphaTab} from './fretboard-fixtures.js';

const at=nativeAlphaTab();
async function fixture(t){
  const prior={window:globalThis.window,document:globalThis.document};
  t.after(()=>Object.assign(globalThis,prior));
  const wrapper={clientWidth:780,clientHeight:370,clientLeft:16,clientTop:1,
    dataset:{},style:{},addEventListener(){},getBoundingClientRect:()=>({left:20,top:90})};
  const origin={left:36,top:91,width:780,height:980};
  const container={getBoundingClientRect:()=>origin};
  class Api {
    postRenderFinished={on:fn=>this.finish=fn};
  }
  globalThis.document={body:{classList:{toggle(){}}},getElementById:id=>id==='alphatab-wrapper'?wrapper:null};
  globalThis.window={alphaTab:{...at,AlphaTabApi:Api}};
  const layouts=[];
  const api=await initAlphaTab(container,{onNotationLayoutChanged:()=>layouts.push(pitchGaugeNotationBounds(5))});
  function render({layoutMode=at.LayoutMode.Page,staveProfile=at.StaveProfile.ScoreTab,scale=1,title=''}={}){
    const settings=new at.Settings();
    settings.core.engine='svg';
    Object.assign(settings.display,{layoutMode,staveProfile,scale,barsPerRow:3});
    const parser=new at.importer.AlphaTexImporter();
    parser.initFromString(Array(9).fill('5.2.4 6.2.4 7.2.4 4.2.4').join(' | '),settings);
    const score=parser.readScore();
    score.title=title;
    score.stylesheet.globalDisplayTuning=false;
    score.tracks[0].staves[0].bars[3].voices[0].beats[1].lyrics=['A','second','verse'];
    const renderer=new at.rendering.ScoreRenderer(settings);
    t.after(()=>renderer.destroy());
    renderer.width=wrapper.clientWidth;
    renderer.error.on(error=>{throw error;});
    renderer.renderScore(score,[0]);
    api.settings=settings;
    api.boundsLookup=renderer.boundsLookup;
    api.finish();
    return api.boundsLookup;
  }
  return {origin,wrapper,layouts,render};
}

test('native gauge bounds include TAB and lyrics, track zoom and scroll, and stop at row breaks',async t=>{
  const {origin,wrapper,layouts,render}=await fixture(t);
  assert.equal(pitchGaugeNotationBounds(1),null);
  const client=({realBounds:b})=>({x:origin.left+b.x,y:origin.top+b.y,width:b.w,height:b.h});
  for(const [layoutMode,scale,staveProfile] of [[at.LayoutMode.Page,1,at.StaveProfile.ScoreTab],
    [at.LayoutMode.Parchment,1.25,at.StaveProfile.Tab],[at.LayoutMode.Page,0.75,at.StaveProfile.Score]]){
    const lookup=render({layoutMode,scale,staveProfile});
    const [first,middle,last]=lookup.staffSystems;
    const [previous,active,next]=middle.bars;
    assert.deepEqual(layouts.at(-1),{viewport:{x:36,y:91,width:780,height:370},
      active:client(active),previous:client(previous),next:client(next),above:client(first),below:client(last)});
    assert.ok(active.realBounds.h>active.visualBounds.h);
    assert.equal(pitchGaugeNotationBounds(1).above,null);
    assert.equal(pitchGaugeNotationBounds(3).next,null);
    assert.equal(pitchGaugeNotationBounds(4).previous,null);
    assert.equal(pitchGaugeNotationBounds(9).below,null);
    origin.left-=70;origin.top-=150;
    assert.deepEqual(pitchGaugeNotationBounds(5).active,client(active));
  }
  assert.equal(layouts.length,3);
  for(const invalid of [0,-1,1.5,'1',10])assert.equal(pitchGaugeNotationBounds(invalid),null);
  origin.height=0;
  assert.equal(pitchGaugeNotationBounds(1),null);
  origin.height=980;
  wrapper.clientWidth=0;
  assert.equal(pitchGaugeNotationBounds(1),null);
});

test('the first system reserves printed header space only when the layout includes it',async t=>{
  const {origin,render}=await fixture(t);
  const title='Slide study';
  render({title,scale:1.5});
  const page=pitchGaugeNotationBounds(1);
  assert.ok(page.above.height>0 && page.above.y>origin.top);
  assert.equal(page.above.y+page.above.height,page.active.y);
  render({title,layoutMode:at.LayoutMode.Horizontal});
  const single=pitchGaugeNotationBounds(5);
  assert.equal(single.above,null);assert.equal(single.below,null);
  assert.ok(single.previous && single.next);
});
