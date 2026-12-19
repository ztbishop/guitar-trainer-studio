import {printedMeasure} from './printed-measure.js';
import {createMissingMeasureForm,insertTimedMeasure} from './missing-measure.js';
import {copyDraftJson} from './draft-timing.js';
import {draftPieces,draftPosition,draftSeekTarget,draftAnchors,editDraftPiece,markDraftBreak,finite} from './draft-alignment.js';
import {fitTimelineRange,timelineRuler} from './media-timeline.js';
const node=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
const svg=(tag,attrs={},text)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;return e;};
function intervalName(kind,label) {
  if (kind === 'unmatched-source-rest') return 'Ordinary rest';
  if (label === 'Unscored break') return 'Break';
  return label === 'Unscored recording gap' ? 'Unmapped audio' : 'Explanation';
}
function field(name,control) {
  const label=node('label',name);
  label.append(control);return label;
}
export function createDraftTimeline({container,controls,reviewStatus,options,transport,highlight,change,error}) {
  const written = number => printedMeasure(options().notation,number);
  const label = p => p.kind === 'music'
    ? `M${written(p.value.scoreMeasure)} · pass ${p.value.occurrence??'?'} · visit ${p.value.originalVisit??'?'}`
    : `${intervalName(p.kind,p.value.label)} · ${p.value.label??p.value.id}`;
  let original,working,selected=null,target='startSeconds',current=0,playing=false,extent=1,zoom=1,drag=null,evidencePoints=[],seekDisplayTime=null;
  function button(parent,id,text,fn){const e=node('button',text);e.type='button';e.id=id;e.onclick=()=>{try{fn();}catch(err){error(err);}};parent.append(e);return e;}
  const play=button(controls,'media-draft-play','▶ Play',()=>transport(playing?'pause':'play'));
  const zoomTools=node('div');zoomTools.className='media-actions draft-zoom';
  const out=button(zoomTools,'media-draft-zoom-out','−',()=>zoomAt(zoom/1.2));
  out.setAttribute('aria-label','Zoom out timed measures');
  const percent=node('output');percent.id='media-draft-zoom';zoomTools.append(percent);
  const closer=button(zoomTools,'media-draft-zoom-in','+',()=>zoomAt(zoom*1.2));
  closer.setAttribute('aria-label','Zoom in timed measures');
  const fitMusic=button(zoomTools,'media-draft-fit-music','Fit music',()=>fit(music));
  const fitRange=button(zoomTools,'media-draft-fit-range','Fit selection',()=>fit(options().searchRange));
  fitRange.title='Zoom to the times chosen for Auto-sync';
  button(zoomTools,'media-draft-fit-recording','Fit recording',()=>zoomAt(1));
  controls.append(zoomTools);
  const clock=node('output');clock.id='media-draft-clock';
  const status=node('span');status.id='media-draft-position';status.setAttribute('role','status');
  const seek=node('input');seek.type='range';seek.min=0;seek.step='any';seek.id='media-draft-seek';seek.setAttribute('aria-label','Seek draft recording');seek.oninput=()=>seekTo(Number(seek.value));
  const scroll=node('div');scroll.className='draft-timeline-scroll';
  const spacer=node('div');
  const chart=svg('svg',{id:'media-draft-timeline',preserveAspectRatio:'none',role:'group','aria-label':'Draft recording alignment. Music, intervals and supplied evidence.'});scroll.append(spacer,chart);
  const legend=node('small','Blue music · Purple break · Gray rest · Amber unresolved · Dots show original times');
  const shelf=node('div');shelf.id='media-draft-unplaced';
  const selectedTools=node('div');selectedTools.className='draft-selected';
  const selection=node('select');selection.id='media-draft-section';selection.setAttribute('aria-label','Selected draft section');selection.onchange=()=>select(selection.value);
  const scope=node('select');scope.id='media-draft-scope';scope.setAttribute('aria-label','Edit scope');
  for(const [value,text] of [['point','One point'],['move','Whole section']]){const o=node('option',text);o.value=value;scope.append(o);}
  scope.onchange=()=>{draw();fields();};
  const targetSelect=node('select');targetSelect.id='media-draft-target';targetSelect.setAttribute('aria-label','Boundary or anchor');targetSelect.onchange=()=>{target=targetSelect.value;fields();};
  const seconds=node('input');seconds.type='number';seconds.step='any';seconds.id='media-draft-seconds';seconds.placeholder='Unplaced';seconds.setAttribute('aria-label','Selected timestamp in seconds');
  const edit=()=>commitTime(Number(seconds.value));
  selectedTools.append(field('Measure or break',selection),field('Move',scope),field('Boundary or anchor',targetSelect),
    field('Time to apply (s)',seconds),field('Playhead (s)',clock));
  button(selectedTools,'media-draft-at-playhead','Place at playhead',()=>commitTime(current));
  button(selectedTools,'media-draft-set','Set seconds',()=>{if(seconds.value==='')throw Error('Enter an observed time.');edit();});
  const selectionHelp=node('span');selectionHelp.className='field-help draft-selection-help';selectedTools.append(selectionHelp);
  const affected=node('p');affected.id='media-draft-affected';affected.setAttribute('role','status');
  seconds.oninput=()=>{try{if(seconds.value==='')return;affected.textContent=editDraftPiece(working,selected,scope.value==='move'?'move':target,Number(seconds.value),options().durationMs/1000).changes.join(' · ');}catch(e){affected.textContent=e.message;}};
  const map=node('select');map.id='media-draft-occurrence';map.setAttribute('aria-label','Score passage and repeat occurrence');
  map.onchange=()=>{if(!map.value)return;const p=piece();if(!p||p.kind!=='music')return;const next=copyDraftJson(working),v=next.candidatePlan.musicalVisits[p.index],n=options().timeline.measures[Number(map.value)-1];
    Object.assign(v,{originalVisit:Number(map.value),scoreMeasure:n.measureNumber,occurrence:n.occurrence});change(next);reveal();};
  const add=node('details'),addTitle=node('summary','Add a passage or anchor');add.append(addTitle,map);
  const alternatives=node('details'),alternativeTitle=node('summary','Suggested passages from matching evidence'),alternativeList=node('div');alternatives.append(alternativeTitle,alternativeList);add.append(alternatives);
  button(add,'media-draft-add-passage','Add unmapped passage',()=>{const next=copyDraftJson(working);next.candidatePlan.musicalVisits.push({visit:next.candidatePlan.musicalVisits.length+1,originalVisit:null,scoreMeasure:null,occurrence:null,startSeconds:null,endSeconds:null,anchors:[]});selected=`music:${next.candidatePlan.musicalVisits.length-1}`;change(next);});
  const offset=node('input');offset.type='number';offset.min=0;offset.max=480;offset.placeholder='Position 0–480';offset.setAttribute('aria-label','New anchor score position (0–480)');add.append(offset);
  button(add,'media-draft-add-anchor','Add anchor at playhead',()=>{const p=piece(),o=Number(offset.value);if(!p||p.kind!=='music'||offset.value===''||!finite(o)||o<=0||o>=480)throw Error('Select music and enter an internal position between 0 and 480.');
    const next=copyDraftJson(working),v=next.candidatePlan.musicalVisits[p.index];if(v.anchors.some(a=>a.offset480===o))throw Error('That position already has an anchor.');
    v.anchors.push({offset480:o,seconds:current});v.anchors.sort((a,b)=>a.offset480-b.offset480);
    const index=v.anchors.findIndex(a=>a.offset480===o);change(editDraftPiece(next,selected,String(index),current,options().durationMs/1000).working);});

  const gapChoices=node('section');gapChoices.id='media-draft-gap-suggestions';
  let visitsByNumber=new Map();
  const missing=createMissingMeasureForm({
    measures:()=>options().timeline.measures,notation:()=>options().notation,playhead:()=>current,
    visit:number=>visitsByNumber.get(number),
    save(number,start,end){
      const plan=insertTimedMeasure(working.candidatePlan,options().timeline.measures,number,start,end,options().durationMs/1000);
      selected='music:'+plan.musicalVisits.findIndex(v=>v.originalVisit===number);
      change({...working,candidatePlan:plan});select(selected);
    }
  });
  const gapPanel=node('details');gapPanel.append(node('summary','Review suggested matches'),gapChoices);
  const missingPanel=node('details');missingPanel.append(node('summary','Time a missing measure'),missing.box);
  const breakPanel=node('details'),breakRow=node('div'),pair=node('select'),breakStatus=node('small');
  breakPanel.id='media-draft-break';breakPanel.append(node('summary','Mark unscored break'),breakRow,breakStatus);
  breakRow.className='draft-selected';breakRow.append(field('Between measures',pair));
  breakStatus.setAttribute('role','status');
  function edge(name){
    const input=node('input');input.type='number';input.step='any';input.min='0';
    breakRow.append(field('Break '+name+' (s)',input));
    button(breakRow,'media-draft-break-'+name,'Use playhead for '+name,()=>{input.value=String(current);});
    return input;
  }
  const start=edge('start'),end=edge('end');
  function breakTimes(){
    const visits=working.candidatePlan.musicalVisits,i=pair.selectedIndex;
    start.value=visits[i]?.endSeconds??'';end.value=visits[i+1]?.startSeconds??'';
    breakStatus.textContent='The first measure will end at the start of the break. The next will begin at its end.';
  }
  pair.onchange=breakTimes;
  function showBreak(){
    const p=piece(),index=p?.kind==='music'?p.index:p?.value.boundary?.after?.visit-1;
    pair.selectedIndex=Math.min(index||0,pair.length-1);breakTimes();
  }
  breakPanel.ontoggle=()=>{if(breakPanel.open && working)showBreak();};
  button(breakRow,'media-draft-mark-break','Mark break',()=>{
    try{
      const result=markDraftBreak(working,pair.selectedIndex,start.valueAsNumber,end.valueAsNumber,options().durationMs/1000);
      selected=result.key;change(result.working);select(selected);
      breakStatus.textContent='Break marked. It plays without grading. Undo restores the previous timing.';
    }catch(e){breakStatus.textContent=e.message;}
  });
  const extras=node('div');extras.className='draft-extras';
  extras.append(gapPanel,missingPanel,breakPanel,add);
  const readout=node('div');readout.className='draft-readout';readout.append(status,seek,legend);
  container.append(selectedTools,scroll,readout,reviewStatus,affected,shelf,extras);
  function selectMeasure(number,fraction,clock,editing){
    if(!working)return false;
    const target=draftSeekTarget(working.candidatePlan,options().timeline,number,fraction,clock);
    if(target){
      selected='music:'+target.index;
      if(editing){fields();draw();}
      seekTo(target.time);
      return true;
    }
    if(!editing || missing.box.hidden)return false;
    missingPanel.open=true;
    return missing.choose(number);
  }
  function piece(){return working&&draftPieces(working.candidatePlan).find(p=>p.key===selected);}
  function seekTo(time){seekDisplayTime=time;transport('seek',time);current=time;update(time,playing);centerPlayhead();}
  function reveal(){const p=piece();if(p?.kind==='music'){const n=options().timeline?.measures[p.value.originalVisit-1];if(n&&n.measureNumber===p.value.scoreMeasure&&n.occurrence===p.value.occurrence)highlight({kind:'music',scoreMeasure:n.measureNumber,occurrence:n.occurrence,originalVisit:p.value.originalVisit,fraction:0,tick:n.startTick},true);}}
  function select(key){selected=key;fields();draw();const p=piece(),time=finite(p?.value.startSeconds)?p.value.startSeconds:p?.value.anchors?.find(a=>finite(a.seconds))?.seconds;if(finite(time)&&time>=0&&time<=options().durationMs/1000)seekTo(time);reveal();}
  function commitTime(time){const result=editDraftPiece(working,selected,scope.value==='move'?'move':target,time,options().durationMs/1000);change(result.working);affected.textContent=result.changes.join(' · ');}
  function fields(){
    const p=piece();selection.replaceChildren();
    selectionHelp.textContent=!p?'':scope.value==='move'?'Drag to move the whole section and keep its length.':
      'Blue blocks are measures. Drag their edges to line them up with the recording.';
    for(const v of draftPieces(working.candidatePlan)){const o=node('option',label(v));o.value=v.key;selection.append(o);}selection.value=selected??'';
    targetSelect.replaceChildren();
    for(const [value,text] of [['startSeconds','Start'],['endSeconds','End'],...(p?.value.anchors??[]).map((a,i)=>[String(i),`Anchor ${a.offset480}/480`])]){const o=node('option',text);o.value=value;targetSelect.append(o);}
    if(![...targetSelect.options].some(o=>o.value===target))target='startSeconds';targetSelect.value=target;targetSelect.disabled=scope.value==='move';
    const t=scope.value==='move'?'startSeconds':target;seconds.value=p?(p.value[t]??p.value.anchors?.[Number(t)]?.seconds??''):'';
    map.replaceChildren();const empty=node('option','Select score passage / occurrence…');empty.value='';map.append(empty);
    for(const [i,n] of (options().timeline?.measures??[]).entries()){const o=node('option',`Measure ${written(n.measureNumber)} · pass ${n.occurrence} · original visit ${i+1}`);o.value=String(i+1);map.append(o);}map.value=String(p?.value.originalVisit??'');map.hidden=p?.kind!=='music';
    affected.textContent=scope.value==='move'?'All times in this section move together. Unplaced endpoints stay unplaced.':'';
    for(const e of [scope,targetSelect,seconds,...selectedTools.querySelectorAll('button')])e.disabled=!p||(e===targetSelect&&scope.value==='move');
  }
  function renderAlternatives(){
    if(original.matchingEvidence?.method==='audio-passage-search-v2'){
      visitsByNumber=new Map(working.candidatePlan.musicalVisits.map(v=>[v.originalVisit,v]));
      missing.refresh();
    }else missing.box.hidden=true;
    missingPanel.hidden=missing.box.hidden;
    const visits=working.candidatePlan.musicalVisits;
    breakPanel.hidden=visits.length<2;
    pair.replaceChildren();
    const name=v=>'M'+written(v.scoreMeasure)+' (pass '+(v.occurrence??'?')+')';
    for(let i=1;i<visits.length;i++)pair.add(new Option(name(visits[i-1])+' and '+name(visits[i]),String(i-1)));
    if(breakPanel.open)showBreak();
    gapChoices.replaceChildren();
    const offers=working.gapSuggestions??original.matchingEvidence?.gapSuggestions;
    const duration=options().durationMs/1000;
    for(const offer of Array.isArray(offers)?offers:[]) {
      const number=offer?.number, measure=options().timeline.measures[number-1];
      if(!Number.isInteger(number) || !measure || working.candidatePlan.musicalVisits.some(v=>v.originalVisit===number) || !Array.isArray(offer.takes))continue;
      const takes=offer.takes.filter(t=>finite(t?.start)&&finite(t.end)&&t.start>=0&&t.end>t.start&&t.end<=duration);
      if(!takes.length)continue;
      const row=node('div');row.className='media-actions';
      const name=`Measure ${written(measure.measureNumber)} · pass ${measure.occurrence}`;
      const label=node('label',name+' '),select=node('select');
      const stamp=s=>{const cs=Math.round(s*100);return `${Math.floor(cs/6000)}:${((cs%6000)/100).toFixed(2).padStart(5,'0')}`;};
      takes.forEach((t,i)=>select.add(new Option(`${i?'Other match':'Suggested match'} · ${stamp(t.start)}–${stamp(t.end)}`,String(i))));
      label.append(select);row.append(label);
      const choice=()=>takes[Number(select.value)];
      button(row,'','Play with lead-in',()=>{const t=choice();seekTo(Math.max(0,t.start-2));transport('audition',t.end);});
      const use=button(row,'','Use this match',()=>{
        const t=choice();
        const plan=insertTimedMeasure(working.candidatePlan,options().timeline.measures,number,t.start,t.end,duration);
        selected='music:'+plan.musicalVisits.findIndex(v=>v.originalVisit===number);
        change({...working,candidatePlan:plan});reveal();
      });
      const reason=node('small');row.append(reason);
      function check(){
        const t=choice(),plan=working.candidatePlan;
        const conflict=plan.musicalVisits.some(v=>v.originalVisit<number?v.endSeconds>t.start:v.startSeconds<t.end);
        use.disabled=conflict;
        reason.textContent=conflict?'This match falls outside the current gap. Review the neighboring measures first.':'';
      }
      select.onchange=check;check();gapChoices.append(row);
    }
    gapPanel.hidden=gapChoices.hidden=!gapChoices.childElementCount;
    if(!gapChoices.hidden)gapChoices.prepend(node('h4','Suggested matches for missing measures'),
      node('p','Listen from two seconds before each match. Choose Use this match to add the measure, or leave the gap open.'));
    alternativeList.replaceChildren();
    const suggestions=original.matchingEvidence?.visitAlternatives;
    alternatives.hidden=!Array.isArray(suggestions)||!suggestions.length;
    for(const suggestion of Array.isArray(suggestions)?suggestions:[]) {
      const row=node('p',`Source measure ${suggestion.sourceMeasure??'?'}: `);
      for(const id of Array.isArray(suggestion.originalVisits)?suggestion.originalVisits:[]) {
        const n=options().timeline?.measures[id-1];if(!n)continue;
        button(row,'',`M${written(n.measureNumber)}, pass ${n.occurrence} (visit ${id})`,()=>{
          const next=copyDraftJson(working),visits=next.candidatePlan.musicalVisits;
          selected=`music:${visits.length}`;
          visits.push({visit:visits.length+1,originalVisit:id,scoreMeasure:n.measureNumber,occurrence:n.occurrence,startSeconds:null,endSeconds:null,anchors:[]});change(next);reveal();
        });
      }
      alternativeList.append(row);
    }
    alternativeList.prepend(node('small','Choose explicitly, then place the observed times. Suggestions do not verify the full arrangement or allow sounding omissions.'));
  }
  // Same padded, recording-wide coordinates as the point editor. The SVG
  // stays viewport-sized so labels and drag targets stay readable at 256×.
  let music=null,width=0,ruler=null;
  const px=time=>(12+1000*time/extent)*width/1024;
  function center(time){scroll.scrollLeft=Math.max(0,px(time)-scroll.clientWidth/2);viewport();}
  function centerPlayhead(){center(current);}
  function zoomAt(value){
    const time=px(current)>=scroll.scrollLeft && px(current)<=scroll.scrollLeft+scroll.clientWidth
      ?current:((scroll.scrollLeft+scroll.clientWidth/2)*1024/width-12)*extent/1000;
    zoom=Math.max(1,Math.min(256,value));draw();center(time);
  }
  function fit(range){
    if(!range || !(range.end>range.start))return;
    const view=fitTimelineRange(range.start*1000,range.end*1000,extent*1000,scroll.clientWidth);
    zoom=view.zoom;draw();scroll.scrollLeft=view.left;viewport();
  }
  function rangeButton(range){
    const visible=range?.end>range?.start;
    if(fitRange.hidden===visible)fitRange.hidden=!visible;
  }
  function viewport(){
    if(!working||!width||!ruler)return;
    const unit=1024/width;
    chart.setAttribute('viewBox',`${scroll.scrollLeft*unit-12} 0 ${scroll.clientWidth*unit} 135`);
    ruler.replaceChildren();
    for(const tick of timelineRuler(extent*1000,width,scroll.scrollLeft,scroll.clientWidth).ticks){
      const x=tick.time/extent;
      const pos=px(tick.time/1000)-scroll.scrollLeft;
      ruler.append(svg('text',{transform:`translate(${x} 12) scale(${unit} 1)`,'font-size':13,
        'text-anchor':pos<42?'start':pos>scroll.clientWidth-42?'end':'middle'},tick.label));
    }
  }
  scroll.addEventListener('scroll',viewport);
  new ResizeObserver(()=>{
    if(!working || !scroll.clientWidth || width===scroll.clientWidth*zoom)return;
    const middle=width?((scroll.scrollLeft+width/zoom/2)*1024/width-12)*extent/1000:null;
    // Imports can load before the editor is shown. Apply the same opening
    // fit when the first real viewport becomes available.
    draw(!width);if(middle!==null)center(middle);
  }).observe(scroll);
  function draw(initial=false){
    chart.replaceChildren();shelf.replaceChildren();
    const duration=options().durationMs/1000,pieces=draftPieces(working.candidatePlan);
    extent=Math.max(duration,...pieces.flatMap(p=>[p.value.startSeconds,p.value.endSeconds,...(p.value.anchors??[]).map(a=>a.seconds)]).filter(finite),...evidencePoints.map(a=>a[1]),1);
    const initialView=initial && music && music.end-music.start<duration/2
      ?fitTimelineRange(music.start*1000,music.end*1000,extent*1000,scroll.clientWidth):null;
    if(initialView)zoom=initialView.zoom;
    out.disabled=zoom<=1;closer.disabled=zoom>=256;
    fitMusic.disabled=!music;rangeButton(options().searchRange);
    percent.textContent=Math.round(zoom*100)+'%';
    spacer.style.width=zoom*100+'%';
    width=scroll.clientWidth*zoom;
    if(!width)return;
    const unit=1024/width;
    ruler=svg('g');chart.append(ruler,svg('rect',{x:0,y:25,width:1000,height:87,fill:'#fff0cf'}));
    if(initialView)scroll.scrollLeft=initialView.left;
    viewport();
    if(extent>duration)chart.append(svg('rect',{x:duration/extent*1000,y:20,width:(extent-duration)/extent*1000,height:110,fill:'#f6b9b9'}));
    for(const p of pieces){
      const v=p.value,y=p.kind==='music'?31:75,known=finite(v.startSeconds)&&finite(v.endSeconds),start=finite(v.startSeconds)?v.startSeconds:v.endSeconds;
      const color=p.kind==='music'?'#9bc7ef':p.kind==='explanation'?'#ccb2eb':'#bec6cd';
      const partial=p.kind==='music'?draftAnchors(v):[],left=known?v.startSeconds:partial[0]?.seconds,right=known?v.endSeconds:partial.at(-1)?.seconds;
      if(finite(left)&&finite(right)&&right>left){const rect=svg('rect',{x:left/extent*1000,y,width:Math.max(unit,(right-left)/extent*1000),height:32,fill:color,stroke:selected===p.key?'#122a44':'#657385','vector-effect':'non-scaling-stroke','stroke-width':selected===p.key?3:1,'stroke-dasharray':known?'none':'4 3','data-piece':p.key,'data-target':scope.value==='move'?'move':'select'});rect.append(svg('title',{},label(p)+(known?'':' — partial known span')));chart.append(rect);}
      const name=p.kind==='music'?`M${written(v.scoreMeasure)}${known?'':' ?'}`:intervalName(p.kind,v.label);
      if(finite(start)&&(!known||px(right)-px(left)>name.length*8+6))chart.append(svg('text',{transform:`translate(${start/extent*1000+4*unit} ${y+21}) scale(${unit} 1)`,'font-size':13,'pointer-events':'none'},name));
      for(const [key,value] of [['startSeconds',v.startSeconds],['endSeconds',v.endSeconds],...(v.anchors??[]).map((a,i)=>[String(i),a.seconds])])if(finite(value)) {
        const x=value/extent*1000;const handle=svg('path',{d:`M ${x} ${y} l ${-6*unit} -12 h ${12*unit} Z`,fill:known?'#174979':'#a06100',stroke:'#fff','vector-effect':'non-scaling-stroke','data-piece':p.key,'data-target':key,tabindex:0,role:'button','aria-label':`${label(p)} ${key} ${value} seconds`});
        handle.onfocus=()=>{if(px(value)<scroll.scrollLeft||px(value)>scroll.scrollLeft+scroll.clientWidth)center(value);};
        handle.append(svg('title',{},`${label(p)} · ${key}: ${value} s`));chart.append(handle);
      }
      if(!known)button(shelf,'',`${label(p)} — ${!finite(v.startSeconds)?'start unplaced ':''}${!finite(v.endSeconds)?'end unplaced':''}`,()=>select(p.key));
    }
    // Evidence dots carry no inferred musical correspondence and never become draggable anchors.
    for(const a of evidencePoints){const c=svg('ellipse',{cx:a[1]/extent*1000,cy:122,rx:2*unit,ry:2,fill:a[1]>duration?'#b00020':'#966018'});c.append(svg('title',{},`Original timing ${JSON.stringify(a)}${a[1]>duration?' — beyond recording end':''}`));chart.append(c);}
    const endpoint=svg('line',{x1:duration/extent*1000,x2:duration/extent*1000,y1:20,y2:135,stroke:'#9b2020','vector-effect':'non-scaling-stroke','stroke-dasharray':'3 3'});endpoint.append(svg('title',{},`Actual recording end: ${duration} s`));chart.append(endpoint);
    chart.append(svg('line',{id:'media-draft-playhead',x1:current/extent*1000,x2:current/extent*1000,y1:18,y2:135,stroke:'#e33131','vector-effect':'non-scaling-stroke','stroke-width':2,'pointer-events':'none'}));
    if(!pieces.length)shelf.append(node('p','No correspondence selected. Add a passage, then choose its measure and repeat occurrence. Alternatives remain in Original evidence.'));
  }
  chart.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;const hit=event.target.closest('[data-piece]');
    const toTime=x=>((x-chart.getBoundingClientRect().left+scroll.scrollLeft)*1024/width-12)*extent/1000;
    if(!hit){seekTo(Math.max(0,Math.min(options().durationMs/1000,toTime(event.clientX))));return;}
    selected=hit.dataset.piece;target=hit.dataset.target==='select'?'startSeconds':hit.dataset.target;fields();
    if(hit.dataset.target==='select'){select(selected);return;}
    if(scope.value==='move')target='move';
    const originalTime=target==='move'?piece().value.startSeconds:piece().value[target]??piece().value.anchors?.[Number(target)]?.seconds;
    drag={start:event.clientX,time:originalTime,target,result:null};transport('pause');chart.setPointerCapture(event.pointerId);event.preventDefault();
  });
  chart.addEventListener('pointermove',event=>{if(!drag)return;try{
    const time=drag.time+(event.clientX-drag.start)*1024/width*extent/1000;
    drag.result=editDraftPiece(working,selected,drag.target,time,options().durationMs/1000);affected.textContent=drag.result.changes.join(' · ');seconds.value=String(time);
    // Ghost preview only; commit exactly once on release, so Undo reverses the entire drag.
    chart.querySelector('[data-ghost]')?.remove();chart.append(svg('line',{'data-ghost':'true',x1:time/extent*1000,x2:time/extent*1000,y1:20,y2:110,stroke:'#111','vector-effect':'non-scaling-stroke','stroke-width':3}));
  }catch(e){drag.result=null;affected.textContent=e.message;}});
  chart.addEventListener('pointerup',()=>{if(!drag)return;const d=drag;drag=null;if(d.result){change(d.result.working);affected.textContent=d.result.changes.join(' · ');}else select(selected);});
  chart.addEventListener('pointercancel',()=>{drag=null;draw();fields();});
  chart.addEventListener('keydown',event=>{const hit=event.target.closest('[data-piece]');if(hit&&['Enter',' '].includes(event.key)){event.preventDefault();select(hit.dataset.piece);target=hit.dataset.target;fields();}});
  function update(time,isPlaying){
    rangeButton(options().searchRange);
    current=time;playing=isPlaying;play.textContent=playing?'⏸ Pause':'▶ Play';clock.textContent=time.toFixed(3);
    if(document.activeElement!==seek)seek.value=String(time);
    const x=current/extent*1000,h=chart.querySelector('#media-draft-playhead');h?.setAttribute('x1',x);h?.setAttribute('x2',x);
    if(!working)return;
    // A paused provider may quantize an explicit seek by a fraction of a
    // millisecond. Retain that selected display position only, never its clock
    // or timestamps; moving playback always uses the actual provider position.
    const displayTime=!playing&&finite(seekDisplayTime)&&Math.abs(time-seekDisplayTime)<0.001?seekDisplayTime:time;
    if(playing)seekDisplayTime=null;
    const pos=draftPosition(working.candidatePlan,options().timeline,displayTime);
    status.textContent=pos.kind==='music'?`Editing preview · M${written(pos.scoreMeasure)}, pass ${pos.occurrence}, visit ${pos.originalVisit}`:pos.kind==='explanation'?`${intervalName(pos.kind,pos.label)} — no score tracking`:pos.kind==='unmatched-source-rest'?'Ordinary rest — no score tracking':'Unresolved — no score tracking';
    highlight(pos,false);
    if(playing&&!drag&&(px(current)<scroll.scrollLeft||px(current)>scroll.scrollLeft+scroll.clientWidth))centerPlayhead();
  }
  return {selectMeasure,render(draft,next,ranges){
    const initial=original!==draft;
    original=draft;working=next;evidencePoints=[];
    try{
      const points=JSON.parse(original.originalTimingText.replace(/^\uFEFF/,''));
      if(Array.isArray(points))evidencePoints=points.filter(a=>Array.isArray(a)&&finite(a[1]));
    }catch{}
    music=ranges.length?{start:ranges[0].startMs/1000,end:ranges.at(-1).endMs/1000}:null;
    seek.max=options().durationMs/1000;
    const pieces=draftPieces(working.candidatePlan);
    if(!pieces.some(p=>p.key===selected))selected=pieces[0]?.key??null;
    draw(initial);fields();renderAlternatives();update(current,false);
  },update,clear(){
    original=working=selected=drag=seekDisplayTime=null;
    evidencePoints=[];current=0;zoom=1;playing=false;target='startSeconds';width=0;ruler=music=null;scroll.scrollLeft=0;
    scope.value='point';gapPanel.open=missingPanel.open=breakPanel.open=add.open=false;
    for(const el of [chart,shelf,selection,targetSelect,map,gapChoices,pair,alternativeList])el.replaceChildren();
    highlight(null);
  }};
}
