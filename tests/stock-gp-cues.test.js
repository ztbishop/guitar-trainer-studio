import test from 'node:test';
import assert from 'node:assert/strict';
import {bookRows,bookWidth} from '../js/book-layout.js';
import {readGpxNotation} from '../js/gp-cues.js';

function gpx(xml='<GPIF/>'){
  const file=Buffer.alloc(4+4096*3),entry=4+4096;
  file.write('BCFS');
  file.writeUInt32LE(2,entry);
  file.write('score.gpif',entry+4);
  file.writeUInt32LE(Buffer.byteLength(xml),entry+140);
  file.writeUInt32LE(2,entry+148);
  file.write(xml,4+4096*2);
  return file;
}
function literalBlocks(file){
  const dst=Buffer.alloc(8+file.length*2);
  dst.write('BCFZ');dst.writeUInt32LE(file.length,4);
  let pos=64;
  function bit(value){if(value)dst[pos>>3]|=1<<(7-pos%8);pos++;}
  for(let i=0;i<file.length;i+=3){
    const length=Math.min(3,file.length-i);
    bit(0);bit(length&1);bit(length&2);
    for(const byte of file.subarray(i,i+length))for(let b=7;b>=0;b--)bit(byte&(1<<b));
  }
  return dst.subarray(0,Math.ceil(pos/8));
}

test('extract notation read-only from uncompressed and compressed GPX sectors',async()=>{
  const {readGpif}=await import('../js/score-compatibility.js');
  const xml='<GPIF><Text>鋼弦</Text></GPIF>',bytes=gpx(xml),packed=literalBlocks(bytes);
  for(const file of [bytes,packed]){
    const copy=Buffer.from(file);
    assert.equal(readGpxNotation(file),xml);
    assert.equal(await readGpif(file),xml,'the backup scanner and reader see the same metadata');
    assert.deepEqual(file,copy);
  }
});
test('GPX metadata rejects oversized, truncated, cyclic and duplicate file entries',()=>{
  const huge=Buffer.from('BCFZ0000');
  huge.writeUInt32LE(32*1024*1024,4);
  const truncated=literalBlocks(gpx()).subarray(0,1024);
  const invalid=gpx(),cyclic=gpx(),dup=gpx();
  invalid.writeUInt32LE(999,4100+148);
  cyclic.writeUInt32LE(1,4100+148);
  dup.copy(dup,8196,4100,8196);
  for(const bytes of [huge,truncated,invalid,cyclic,dup,Buffer.from('not a GPX')])assert.equal(readGpxNotation(bytes),null);
});
test('Book mode uses only common visible-track breaks for ungrouped MusicXML',()=>{
  const score={masterBars:Array.from({length:12},()=>({displayScale:1})),defaultSystemsLayout:3};
  const tracks=[[0,5,8],[2,5]].map(breaks=>({lineBreaks:new Set(breaks),staves:[{}]}));
  const plan=bookRows(score,tracks);
  assert.deepEqual(plan,{explicit:false,rows:[[0,5],[5,12]]});
  assert.equal(bookWidth(plan,score,tracks,()=>100,1),820);
  assert.deepEqual([...tracks[0].lineBreaks],[0,5,8]);
});
test('Book mode reserves room for dense GP bars, repeats valid row counts and fails safely',()=>{
  const score={masterBars:Array.from({length:8},()=>({displayScale:1}))};
  const track={systemsLayout:[1,4],defaultSystemsLayout:3,staves:[{bars:score.masterBars}]};
  const plan=bookRows(score,[track]);
  assert.deepEqual(plan,{explicit:true,rows:[[0,1],[1,5],[5,8]]});
  assert.equal(bookWidth(plan,score,[track],i=>i===1?220:110,1),1000);
  assert.equal(bookWidth(plan,score,[track],()=>Infinity,1),0);
  track.systemsLayout=[1,0];
  assert.equal(bookRows(score,[track]),null);
});
