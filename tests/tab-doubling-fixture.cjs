// A guitar part with an open D2 written under an E2 tuning, a unison on
// two strings, then a fretted G2 that really does use the stated tuning.
const tuning=['E2','A2','D3','G3','B3','E4'].map(([step,octave],i)=>
  '<staff-tuning line="'+(i+1)+'"><tuning-step>'+step+'</tuning-step><tuning-octave>'+octave+'</tuning-octave></staff-tuning>').join('');
const notes=[[['D2',6,0],['A3',3,2]],[['D3',5,5],['D3',4,0]],[['G2',6,3]]];
const staff=index=>notes.map(chord=>chord.map(([[step,octave],string,fret],j)=>
  '<note>'+(j?'<chord/>':'')+'<pitch><step>'+step+'</step><octave>'+octave+'</octave></pitch>'+
  '<duration>1</duration><voice>'+(index===1?1:5)+'</voice><type>quarter</type><staff>'+index+'</staff>'+
  (index===1?'':'<notations><technical><string>'+string+'</string><fret>'+fret+'</fret></technical></notations>')+'</note>'
).join('')).join('');
module.exports='<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Test</part-name></score-part></part-list>'+
  '<part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>3</beats><beat-type>4</beat-type></time>'+
  '<staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>G</sign><line>2</line></clef>'+
  '<staff-details number="2"><staff-type>alternate</staff-type><staff-lines>6</staff-lines>'+tuning+'</staff-details></attributes>'+
  '<barline location="left"><repeat direction="forward"/></barline>'+staff(1)+'<backup><duration>3</duration></backup>'+staff(2)+
  '<barline location="right"><repeat direction="backward" times="2"/></barline></measure></part></score-partwise>';
