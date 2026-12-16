// Run from the project root with GTS_PLAYWRIGHT_MODULE or Playwright available.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.GTS_PLAYWRIGHT_MODULE || 'playwright');
const {createAppServer}=require('../local-web-server.cjs');
const {start,open}=require('./score-collection-browser.cjs');

const begin='<repeat direction="forward"/>', end='<repeat direction="backward"/>';
const ending=(number,type='start')=>'<ending number="'+number+'" type="'+type+'"/>';
function xml(bars) {
  return '<?xml version="1.0" encoding="UTF-16"?><score-partwise version="4.0">'+
    '<part-list><score-part id="P1"><part-name>Study</part-name></score-part></part-list><part id="P1">'+
    bars.map(([left,right,marks,startMark],i)=>'<measure number="'+(i+1)+'">'+
      (i?'':'<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>')+
      (left?'<barline location="left">'+left+'</barline>':'')+
      (startMark||'')+'<note><pitch><step>'+'CDEFGAB'[i%7]+'</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note>'+
      (marks||'')+(right?'<barline location="right">'+right+'</barline>':'')+'</measure>').join('')+
    '</part></score-partwise>';
}
const nested=[[],[ending(1)],[begin,end],['',ending(1,'stop')+end],[begin+ending(2),end],['',ending(2,'discontinue')],[]];
const pair=[[],[ending(1),ending(1,'stop')+end],[ending(2),ending(2,'discontinue')],[]];

async function main() {
  const server=createAppServer();
  let browser;
  try {
    await new Promise((resolve,reject)=>server.on('error',reject).listen(0,'127.0.0.1',resolve));
    browser=await chromium.launch({headless:true,channel:process.env.GTS_BROWSER_CHANNEL || 'chrome',args:['--mute-audio']});
    const page=await browser.newPage({serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await start(page,'http://127.0.0.1:'+server.address().port);
    async function check(name,bars,expected) {
      const buffer=Buffer.from(xml(bars),'utf16le');
      const row=await open(page,{name:name+'.musicxml',mimeType:'application/xml',buffer});
      assert.deepEqual(row.route,expected,name);
      assert.equal(row.status,'ok');
      for (const mode of [row.wait,row.realtime]) {
        assert.equal(mode.correct,expected.length);
        assert.equal(mode.wrong,0);
      }
      const result=await page.evaluate(async()=>{
        const api=probe.getAlphaTabApi(),s=probe.state;
        const {previewPracticeScore}=await import('/js/alphatab-host.js');
        const source=s.currentScoreFile.bytes;
        const model=()=>s.score.masterBars.map(b=>[b.alternateEndings,b.repeatCount,Array.from(b.directions||[])]);
        const before=model();
        api.loadMidiForScore();
        api.updateSyncPoints();
        return {before,after:model(),source:Array.from(source),
          visits:previewPracticeScore(source).visits,
          native:api.tickCache.masterBars.map(e=>e.masterBar.index+1)};
      });
      assert.deepEqual(result.source,Array.from(buffer));
      assert.deepEqual(result.native,expected);
      assert.equal(result.visits,expected.length);
      assert.deepEqual(result.before,result.after);
      console.log(name,expected.join(','));
      return result.after;
    }
    const route=[1,2,3,3,4,1,5,5,6,7];
    const original=await check('nested',nested,route);
    assert.deepEqual(original,[[0,0,[]],[1,0,[]],[1,2,[]],[1,2,[]],[2,2,[]],[2,0,[]],[0,0,[]]]);
    await check('simple',pair,[1,2,1,3,4]);
    await check('longer lead',[[],...nested],[1,2,3,4,4,5,1,2,6,6,7,8]);
    await check('new repeat',[...pair.slice(0,2),[begin+ending(2),ending(2,'discontinue')],['',end],[]],
      [1,2,1,3,4,3,4,5]);
    await check('alternating',[[],...[1,'2, 4',3].map(n=>[ending(n),ending(n,'stop')+end]),
      [ending(5),ending(5,'discontinue')],[]],[1,2,1,3,1,4,1,3,1,5,6]);
    await check('two independent pairs',[...pair.slice(0,3),...pair],[1,2,1,3,4,5,4,6,7]);
    await check('three passes then last',[[],[ending('1, 2, 3'),ending('1, 2, 3','stop')+end],
      [ending(4),ending(4,'discontinue')],[]],[1,2,1,2,1,2,1,3,4]);
    const mark=(key,id)=>'<direction><direction-type><words>Study</words></direction-type><sound '+
      key+'="'+id+'"/></direction>';
    const dc=[null,null,mark('dacapo','yes')], ds=[null,null,mark('dalsegno','s')];
    const fine=[null,null,mark('fine','yes')], to=[null,null,mark('tocoda','c')];
    const segno=[null,null,null,mark('segno','s')], coda=[null,null,null,mark('coda','c')];
    await check('return to fine',[[],fine,dc,[]],[1,2,3,1,2]);
    await check('segno to coda',[[],segno,to,ds,coda,[]],[1,2,3,4,2,3,5,6]);
    await check('return to coda',[[begin,end],to,dc,coda,[]],[1,1,2,3,1,2,4,5]);
    // Mismatched sound IDs and misplaced signs keep the stock route.
    await check('different coda',[[],to,dc,[null,null,null,mark('coda','other')],[]],[1,2,3,1,2,3,4,5]);
    await check('misplaced fine',[[],[null,null,null,mark('fine','yes')],dc,[]],[1,2,3,1,2,3,4]);
    const note=mark=>'<note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration>'+
      '<type>quarter</type><notations><ornaments>'+mark+'</ornaments></notations></note>';
    const rolls=xml([[]]).replace(/<note>.*?<\/note>/,
      note('<tremolo type="unmeasured">0</tremolo>')+note('<tremolo smufl="buzzRoll"/>')+
      note('<tremolo>1</tremolo>')+note(''));
    const rollRow=await open(page,{name:'rolls.xml',mimeType:'application/xml',buffer:Buffer.from(rolls,'utf16le')});
    assert.equal(rollRow.status,'ok');
    assert.equal(rollRow.wait.correct,4);
    const rollsPlayed=await page.evaluate(()=>{
      const api=probe.getAlphaTabApi();
      const ticks=[];
      const detach=api.midiLoad.on(file=>{
        for(const track of file.tracks)for(const event of track.events)
          if(event.type===alphaTab.midi.MidiEventType.NoteOn)ticks.push(event.tick-(file.tickShift || 0));
      });
      api.loadMidiForScore();
      detach();
      const beats=api.score.tracks[0].staves[0].bars[0].voices[0].beats;
      return {ticks,styles:beats.map(b=>b.tremoloPicking?.style??null)};
    });
    // One attack per unmeasured roll, two for the measured one.
    assert.deepEqual(rollsPlayed,{ticks:[0,960,1920,2400,2880],styles:[1,1,0,null]});
    console.log('Buzz rolls and measured tremolo passed');
    assert.deepEqual(errors,[]);
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch(error=>{console.error(error);process.exitCode=1;});
