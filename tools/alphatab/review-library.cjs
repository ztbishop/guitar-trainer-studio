// Offline, read-only comparison. Pass a trusted, preserved Trainer checkout as
// the reference. No paths or code from a backup are ever executed.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {readGpif,legacyFields,unrecognizedFields,validateReview,REVIEW_FORMAT}=require('../../js/score-compatibility.js');
const root=path.resolve(__dirname,'../..');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const readJson=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
// These fields determine which attacks are due, how long they must ring,
// and which written ornaments can be played without counting as a mistake.
function gradingTarget(e){
  return [e.startTick,e.startTimeMs,e.targetEndTick,e.targetEndTimeMs,e.pitches,e.isPercussive,e.mutedStrings,
    e.gracePitches,e.graceStartTick,e.graceStartTimeMs,e.stringCount,
    e.notes.map(n=>[n.midi,n.endTick,n.endTimeMs,n.bendRange,n.string,n.isDead,n.trillMidi,Boolean(n.hasVibrato)])];
}
function environment(directory,reference){
  const vendor=path.join(directory,'assets/vendor/alphatab');
  const manifest=readJson(path.join(vendor,'vendor-manifest.json'));
  const file=path.join(vendor,'alphaTab.js'),reader=hash(fs.readFileSync(file));
  if(reader!==manifest.files['alphaTab.js']||manifest.package!=='@coderline/alphatab'||
     reference!==(reader!==manifest.upstreamFiles['alphaTab.js']))throw Error('Unexpected reader in '+directory);
  const at=require(file),practice=require(path.join(directory,'js/score-playback.js'));
  function inspect(bytes){
    const settings=new at.Settings();
    const score=at.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(bytes),settings);
    const midiFile=new at.midi.MidiFile();
    const generator=new at.midi.MidiFileGenerator(score,settings,new at.midi.AlphaSynthMidiFileHandler(midiFile));
    generator.generate();
    const timeline=practice.buildPlaybackTimeline(generator.tickLookup,{score,tempo:score.tempo,
      ticksPerQuarter:midiFile.division,midiFile,midiTypes:at.midi.MidiEventType});
    const selected=score.tracks.map(t=>String(t.index));
    if(selected.length>1)selected.push(selected.join(','));
    const groups=selected.map(id=>practice.getPracticeEvents(timeline,id).map(gradingTarget));
    if(timeline.similePracticeIssues?.length||!groups.some(g=>g.length))throw Error('Unverified practice traversal');
    const ticks=midiFile.tracks.flatMap(t=>t.events.filter(e=>e.type===at.midi.MidiEventType.AlphaTabMetronome)
      .map(e=>e.tick-(midiFile.tickShift||0))).sort((a,b)=>a-b);
    const meters=score.masterBars.map(b=>[b.timeSignatureNumerator,b.timeSignatureDenominator]);
    const identity=hash(JSON.stringify([groups,timeline.measures.map(m=>[m.measureNumber,m.occurrence,m.startTick,m.endTick]),
      timeline.tempoMap.map(t=>[t.tick,t.bpm]),timeline.endTick,score.tracks.map(t=>t.staves.map(s=>[s.tuning,s.capo]))]));
    return {identity,ticks,meters};
  }
  return {reader,inspect};
}

function pulseDifference(original,next){
  const before=new Set(original.ticks),after=new Set(next.ticks);
  if(original.meters.length!==next.meters.length||original.ticks.some(t=>!after.has(t)))throw Error('Cannot reproduce pulse');
  const remove=[...after].filter(t=>!before.has(t));
  const bars=original.meters.flatMap(([n,d],i)=>{
    const [top,bottom]=next.meters[i];
    return top===n&&bottom===d?[]:[[i+1,n,d,top,bottom]];
  });
  if(remove.length&&!bars.length)throw Error('Unexpected metronome change');
  if(bars.length)return {bars,remove};
}

// The owner supplies actual original bytes and any proposed copies. Neither
// filename similarity nor a matching number of bars can approve a replacement.
async function compare(reference,inputs){
  const old=environment(path.resolve(reference),true),current=environment(root,false);
  const rows=new Map(),ambiguous=new Set();
  function add(record){
    const earlier=rows.get(record.hash);
    if(earlier&&JSON.stringify(earlier)!==JSON.stringify(record))ambiguous.add(record.hash);
    rows.set(record.hash,record);
  }
  for(const {bytes,copy} of inputs){
    const key=hash(bytes);
    let row={hash:key,status:'review'};
    try{
      if(unrecognizedFields(legacyFields(await readGpif(bytes))))throw Error('Unknown annotation');
      const before=old.inspect(bytes);
      let same=false;
      try{
        const next=current.inspect(bytes);
        same=before.identity===next.identity&&!pulseDifference(before,next);
      }catch{/* A failed load is not equivalent. */}
      row.status=same?'same':'changed';
      if(copy&&key!==hash(copy)){
        const next=current.inspect(copy);
        if(next.identity===before.identity&&!legacyFields(await readGpif(copy)).length){
          const alternate=hash(copy),pulse=pulseDifference(before,next);
          add({hash:alternate,status:'same',...(pulse?{pulse}:{})});
          if(!same)row.alternate=alternate;
        }
      }
    }catch{/* Unproved rows stay in review. */}
    add(row);
  }
  for(const key of ambiguous)rows.set(key,{hash:key,status:'review'});
  for(const row of rows.values())if(row.alternate&&rows.get(row.alternate)?.status!=='same')delete row.alternate;
  return validateReview({format:REVIEW_FORMAT,version:1,reader:current.reader,scores:[...rows.values()]},current.reader);
}

async function main(){
  const [reference,backupPath,output,choiceFile]=process.argv.slice(2);
  if(!output)throw Error('Usage: node tools/alphatab/review-library.cjs TRUSTED_REFERENCE BACKUP_JSON NEW_REPORT_JSON [LOCAL_CHOICES_JSON]');
  const backup=readJson(backupPath);
  if(backup.format!=='guitar-trainer-library'||!Array.isArray(backup.scores))throw Error('Use a full library backup.');
  const choices=choiceFile?readJson(choiceFile):{};
  const inputs=[];
  for(const row of backup.scores){
    if(!/\.gp(x|[345])?$/i.test(row.fileName))continue;
    const bytes=Buffer.from(row.data,'base64'),key=hash(bytes);
    if(row.hash&&row.hash!==key)throw Error('A backup fingerprint does not match the stored file.');
    const copy=Object.hasOwn(choices,key)?fs.readFileSync(path.resolve(path.dirname(choiceFile),choices[key])):null;
    inputs.push({bytes,copy});
  }
  const report=await compare(reference,inputs);
  fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log('Compared',inputs.length,'scores. Load this private report in Library backup & restore.');
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={compare,pulseDifference,gradingTarget};
