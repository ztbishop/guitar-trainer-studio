import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const file=new URL('../assets/vendor/alphatab/alphaTab.js',import.meta.url),code=fs.readFileSync(file,'utf8'),end=code.lastIndexOf('});'),ctx=vm.createContext({process,console,Map,TextEncoder,TextDecoder});
vm.runInContext(code.slice(0,end)+'exports.clockProbe={JsonConverter,GpifParser,GpifWriter};'+code.slice(end),ctx);
const a=ctx.alphaTab,{JsonConverter,GpifParser,GpifWriter}=a.clockProbe;
const coreFile=new URL('../assets/vendor/alphatab/alphaTab.core.mjs',import.meta.url),core=await import(coreFile);
const coreProbe=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(coreFile,'utf8')+'\nexport {JsonConverter as clockCodec};').toString('base64'));
function fixture({marked=true,repeat=false,curve=[2,0,1]}={}){const m=a.model,s=new m.Score(),t=new m.Track(),st=new m.Staff();s.addTrack(t);t.addStaff(st);t.playbackInfo.program=25;st.stringTuning=new m.Tuning('Guitar',[64,59,55,50,45,40],false);st.capo=2;
 for(let bi=0;bi<4;bi++){const mb=new m.MasterBar();mb.timeSignatureNumerator=bi===1||bi===2?12:4;mb.timeSignatureDenominator=bi===1||bi===2?8:4;if(bi===1&&marked)mb.gtsPerformedBarTicks=5520;if(repeat&&bi===1)mb.isRepeatStart=true;if(repeat&&bi===2)mb.repeatCount=2;s.addMasterBar(mb);const bar=new m.Bar(),v=new m.Voice();st.addBar(bar);bar.addVoice(v);
 const rhythms=bi===1?[4,4,4,4,4,8,16]:[4,4,4,4];for(const [ei,d]of rhythms.entries()){const b=new m.Beat(),n=new m.Note();v.addBeat(b);b.isEmpty=false;b.duration=d;if(bi===2)b.dots=1;n.string=6;n.fret=7;n.isTieDestination=bi===2&&ei===0;if(bi===0&&ei===0&&curve)for(let k=0;k<3;k++)n.addBendPoint(new m.BendPoint(k*30,curve[k]));b.addNote(n);}}
 s.finish(new a.Settings());return s;}
const bytes=s=>new a.exporter.Gp7Exporter().export(s,new a.Settings()),read=(api,b)=>api.importer.ScoreLoader.loadScoreFromBytes(b,new api.Settings());
const pts=n=>Array.from(n.bendPoints||[],p=>[p.offset,p.value]);
for(const [name,api,codec]of [['classic',a,JsonConverter],['core',core,coreProbe.clockCodec]]){
 test(name+' unmarked nominal clock and monotonic bend remain native',()=>{const s=read(api,bytes(fixture({marked:false,curve:[2,1,0]})));assert.equal(s.masterBars[1].calculateDuration(),5760);assert.equal(s.masterBars[1].gtsPerformedBarTicks,undefined);const n=s.tracks[0].staves[0].bars[0].voices[0].beats[0].notes[0];assert.equal(n.bendType,api.model.BendType.PrebendRelease);assert.deepEqual(pts(n),[[0,2],[60,0]]);});
}
