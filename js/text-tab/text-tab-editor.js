// SPDX-License-Identifier: AGPL-3.0-or-later
import {importTextTab,restoreTabLines,sectionHeading,tuningChoices} from './text-tab-import.js';
import {applyCorrection,arrangementChoices} from './text-tab-review.js';
import {stackedDuet} from './text-tab-parts.js';
import {planRepairs,previewRepairs} from './text-tab-repair.js';
import {showGuide} from './text-tab-guide.js';
import {suggestOrder} from './text-tab-order.js';
import {showRepeats} from './text-tab-repeats.js';

const labels={written:'Written TAB',timed:'TAB with MIDI rhythm',original:'Original MIDI'};
// Report only paired repeat dots inside the playable systems. A legend
// can contain the same diagram, and a single star can mark a harmonic.
export function repeatNotice({exercise,lines}){
  if(exercise?.open.length!==6)return '';
  const hits=[];
  for(const i of new Set(exercise.layout.map(b=>b.line))){
    const top=lines[i+2],bottom=lines[i+3];
    const paired=[...top.matchAll(/[*o]-?\|/g)].some(m=>bottom.startsWith(m[0],m.index));
    if(paired)hits.push(i+3);
  }
  if(!hits.length)return '';
  return '\nCheck repeat signs on '+(hits.length===1?'line ':'lines ')+hits.slice(0,5).join(', ')+
    (hits.length>5?' and '+(hits.length-5)+' more':'')+'. Written TAB plays each section once by default.';
}

export function setupTabEditor(get,{select,changed=()=>{},dropTarget=document}){
  const input=get('tab-text'),title=get('tab-title'),panel=get('tab-import');
  const message=get('tab-message'),preview=get('tab-preview'),counts=get('tab-counts');
  const tuning=get('tab-tuning'),capo=get('tab-capo'),sample=get('tab-sample');
  const section=get('tab-section');
  function revealLine(line){
    input.scrollTop=Math.max(0,line-1)*parseFloat(getComputedStyle(input).lineHeight);
    input.scrollLeft=0;
  }
  section.onchange=()=>revealLine(Number(section.value.split(':')[0]));
  const radios=Object.keys(labels).map(k=>get('tab-'+k));
  const initial=Object.fromEntries(radios.map(({value:k})=>[k,get('tab-'+k+'-note').textContent]));
  const hint=counts.textContent;
  let midi,result,measure=0,revision=0,reading;
  const instrument=get('tab-instrument'),example=input.placeholder;
  const even=get('tab-even'),ghosts=get('tab-ghosts');
  const importMode=get('tab-import-mode');
  const notesOnly=()=>importMode.value==='notes';
  function showImportMode(){
    get('tab-notes-help').hidden=!notesOnly();
    get('tab-repeat-lines').hidden=notesOnly();
    get('tab-even-settings').hidden=notesOnly();
  }
  importMode.onchange=()=>{
    showImportMode();
    if(input.value.trim())previewTab();
    else invalidate();
  };
  function practiceOptions(sheet={}){
    importMode.value=sheet.notesOnly?'notes':'standard';
    showImportMode();
    even.checked=!!sheet.even;
    ghosts.checked=!!sheet.includeGhosts;
    get('tab-ghost-setting').hidden=!even.checked;
  }
  even.onchange=ghosts.onchange=()=>{
    get('tab-ghost-setting').hidden=!even.checked;
    if(input.value.trim())previewTab('written',result?.order);
    else invalidate();
  };
  let ignored=new Set(),previous=[];
  const undo=get('tab-undo-correction');
  let priorText,repeatSource,priorGuide;
  function replaceDraft(text){
    // Preserve rows and printed widths, including encoded angle brackets.
    input.value=text;
    previous=text.split('\n');
    previewTab();
  }
  undo.onclick=()=>{
    if(priorGuide){
      const original=priorGuide;
      practiceOptions(original);
      tuning.value=original.tuning;
      capo.value=original.capo;
      input.value=original.text;
      sections();
      replaceDraft(original.text);
      return;
    }
    if(priorText!==undefined){
      if(priorText.split('\n').length!==lineCount){
        input.value=priorText;
        sections();
      }
      replaceDraft(priorText);
    }
  };
  function correct(range,index,all){
    try{
      const original=input.value;
      replaceDraft(applyCorrection(original,range,index,all));
      priorText=original;
      undo.hidden=false;
    }catch(error){message.textContent=error.message;}
  }
  const exclusions=()=>[...ignored].sort((a,b)=>a-b);
  function updateTuning(){
    const choices=tuningChoices(instrument.value);
    tuning.options.length=1;
    for(const t of choices)tuning.add(new Option(t.name+' · '+t.notes,t.notes));
    tuning.value='auto';
    title.placeholder=instrument.value==='guitar'?'Guitar TAB':'Bass TAB';
    input.placeholder=instrument.value==='guitar'?example:example.split('\n').slice(2).join('\n')+
      (instrument.value==='bass5'?'\nB|-------------|':'');
  }
  updateTuning();
  instrument.onchange=()=>{
    updateTuning();
    restoreRows();
    trackLines();
    sections();
    if(input.value.trim())previewTab();
    else invalidate();
  };
  for(let i=0;i<=12;i++)capo.add(new Option(i?String(i):'None',String(i)));
  let lineCount=0,restored=false;
  function restoreRows(){
    const text=restoreTabLines(input.value,instrument.value);
    restored=text!==input.value;
    if(restored)input.value=text;
  }
  function sections(){
    section.replaceChildren(new Option('Whole text',''));
    if(input.value.length>120000)return;
    const lines=input.value.split('\n');
    lineCount=lines.length;
    const starts=[];
    for(const [i,line] of lines.entries()){
      const match=line.match(sectionHeading);
      if(match)starts.push({line:i,name:match[1]});
    }
    for(const [i,{line,name}] of starts.entries()){
      const end=starts[i+1]?.line??lines.length;
      const option=new Option(name+' · lines '+(line+1)+'–'+end,line+':'+end);
      option.dataset.heading=name;
      section.add(option);
    }
  }
  function selectPassage(value){
    if(value&&![...section.options].some(o=>o.value===value)){
      const [start,end]=value.split(':').map(Number);
      section.add(new Option('Selected lines '+(start+1)+'–'+end,value));
    }
    section.value=value;
  }
  function selectedRange(){
    const {value,selectionStart:a,selectionEnd:b}=input;
    if(a===b){message.textContent='Highlight one or more lines in the TAB text first.';return;}
    const start=value.slice(0,a).split('\n').length-1;
    const end=value.slice(0,value[b-1]==='\n'?b-1:b).split('\n').length;
    return {start,end};
  }
  get('tab-lines').onclick=()=>{
    const range=selectedRange();
    if(!range)return;
    sections();
    selectPassage(range.start+':'+range.end);
    invalidate();
  };
  function mark(ranges,restore=false){
    for(const {start,end} of ranges){
      for(let i=start;i<end;i++)restore?ignored.delete(i):ignored.add(i);
    }
    previewTab();
  }
  get('tab-ignore').onclick=()=>{
    const range=selectedRange();
    if(range)mark([range]);
  };
  get('tab-playable').onclick=()=>mark(result.problems);
  get('tab-restore-all').onclick=()=>{ignored.clear();previewTab();};
  function editProblem({start,line=start,column=0,length=0}){
    const lines=input.value.split('\n');
    const base=line?lines.slice(0,line).join('\n').length+1:0;
    // The parser expands tabs to eight-column stops. Select the original
    // characters in the textarea, without rewriting the user's spacing.
    let i=0,x=0;
    while(i<lines[line].length&&x<column)x+=lines[line][i++]==='\t'?8-x%8:1;
    const from=i;
    while(i<lines[line].length&&x<column+length)x+=lines[line][i++]==='\t'?8-x%8:1;
    input.focus();
    input.setSelectionRange(base+from,base+i);
    input.scrollIntoView({block:'nearest'});
    revealLine(line);
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.font=getComputedStyle(input).font;
    input.scrollLeft=Math.max(0,column*ctx.measureText('0').width-input.clientWidth/2);
  }
  function problemSpot(range){
    const {column,line}=range;
    if(column===undefined||line===undefined)return range;
    const s=result.lines[line];
    // Expand a single error position to the printed technique, e.g. b8 or 10b(hold).
    if(/^Check the ending/.test(range.reason)&&s.slice(column).trim()){
      const tail=s.slice(column).trimStart();
      return {...range,column:s.length-tail.length,length:tail.length};
    }
    if(/bend|release|parenthesized/i.test(range.reason)&&/[^| \-]/.test(s[column]||'')){
      const left=s.slice(0,column).match(/[^| \-]*$/)[0];
      const right=s.slice(column).match(/^[^| \-]*/)[0];
      if(left.length+right.length<=22)return {...range,column:column-left.length,length:left.length+right.length};
    }
    return {...range,length:range.length??range.correction?.token.length??1};
  }
  function drawRanges(id,ranges,restore,simplified){
    const list=get(id);
    list.replaceChildren();
    for(const range of ranges){
      const {start,end,reason}=range;
      const row=document.createElement('div'),label=document.createElement('span');
      const name=start+1===end?'Line '+end:'Lines '+(start+1)+'–'+end;
      const location=spot=>'Line '+(spot.line+1)+(spot.column===undefined?'':', column '+(spot.column+1));
      const multiple=range.spots?.length>1;
      const where=multiple?' · '+range.spots.length+' places':
        range.line===undefined||start+1===end?'':' · '+location(range);
      if(range.warning)row.classList.add('tab-warning');
      label.textContent=(range.warning?'Check · ':'')+name+where+(reason?' · '+reason:'');
      row.append(label);
      if(range.hint){
        const help=document.createElement('span');
        help.textContent=range.hint;
        row.append(help);
      }
      let target=range;
      if(id==='tab-problem-list'||reason?.startsWith('Notes Only')&&range.length<=22){
        target=problemSpot(range);
        const {line,column,length}=target;
        if(column!==undefined&&line!==undefined&&length&&length<=32){
          const s=result.lines[line],end=column+length;
          const snippet=document.createElement('code'),mark=document.createElement('mark');
          mark.textContent=s.slice(column,end)||' ';
          snippet.append((column>10?'…':'')+s.slice(Math.max(0,column-10),column),mark,
            s.slice(end,end+10)+(end+10<s.length?'…':''));
          row.append(snippet);
        }
      }
      if(multiple){
        const picker=document.createElement('select');
        picker.setAttribute('aria-label','Choose adjustment in '+name.toLowerCase());
        for(const spot of range.spots){
          const token=result.lines[spot.line].slice(spot.column,spot.column+spot.length);
          picker.add(new Option(location(spot)+(token.trim()?' · '+token:'')));
        }
        picker.onchange=()=>{target=range.spots[picker.selectedIndex];};
        row.append(picker);
      }
      function action(text,fn){
        const button=document.createElement('button');
        button.type='button';button.textContent=text;button.onclick=fn;
        button.setAttribute('aria-label',text+' '+name.toLowerCase());
        row.append(button);
      }
      action('Show',()=>{
        const lines=input.value.split('\n');
        const a=start?lines.slice(0,start).join('\n').length+1:0;
        input.focus();
        input.setSelectionRange(a,lines.slice(0,end).join('\n').length);
        input.scrollIntoView({block:'nearest'});
        revealLine(start);
      });
      if(!restore)action('Edit',()=>editProblem(target));
      if(simplified?.has(range))action('Use Notes Only',useNotes);
      if(range.correction){
        const {token,choices,spots}=range.correction;
        const hint=document.createElement('span');
        const display=token.trim()?token.replaceAll('&lt;','<').replaceAll('&gt;','>'):token.length+' space'+(token.length===1?'':'s');
        hint.textContent='Edit '+display+' in the draft. '+(spots.length>1?
          'Matching problems on lines '+spots.map(s=>s.line+1).join(', ')+'.':'');
        row.append(hint);
        for(const [i,choice] of choices.entries()){
          action(choice.label,()=>correct(range,i,false));
          if(spots.length>1)action(choice.label+' on all '+spots.length+' lines',()=>correct(range,i,true));
        }
      }
      if(!range.spots)action(restore?'Restore':'Ignore',()=>mark([range],restore));
      list.append(row);
    }
  }
  function drawAdjustments(changes){
    const panel=get('tab-adjustments');
    if(!changes?.length)return;
    panel.hidden=false;
    // Keep repeated marks in the same string group together. Each occurrence
    // remains selectable without rendering a button for every muted note.
    const groups=new Map(),notation=new Map();
    for(const spot of changes){
      const key=spot.start+'/'+!!spot.warning+'/'+spot.reason;
      const list=spot.notation?notation:groups;
      if(!list.has(key))list.set(key,{...spot,spots:[]});
      list.get(key).spots.push(spot);
    }
    const extra=get('tab-notation');
    const ordered=[...(groups.size?groups:notation).values()];
    const warnings=ordered.filter(item=>item.warning).length;
    const priority=item=>item.reason.startsWith('Notes Only')?2:Number(!!item.warning);
    if(warnings)ordered.sort((a,b)=>priority(b)-priority(a));
    if(result.simplifiedGroups)panel.open=true;
    extra.hidden=!groups.size||!notation.size;
    get('tab-adjustment-count').textContent=warnings?'Review adjustments ('+warnings+' to check, '+groups.size+' total)':
      groups.size?'Review automatic adjustments ('+groups.size+')':
      'Review notation ('+notation.size+')';
    get('tab-notation-count').textContent='Other notation ('+notation.size+')';
    const render=()=>{
      if(panel.open&&!get('tab-adjustment-list').childElementCount)
        drawRanges('tab-adjustment-list',ordered,false);
      if(panel.open&&!extra.hidden&&extra.open&&!get('tab-notation-list').childElementCount)
        drawRanges('tab-notation-list',notation.values(),false);
    };
    panel.ontoggle=extra.ontoggle=render;
    render();
  }
  function drawIgnored(){
    const ranges=[];
    for(const i of exclusions()){
      if(ranges.at(-1)?.end===i)ranges.at(-1).end++;
      else ranges.push({start:i,end:i+1});
    }
    get('tab-exclusions').hidden=!ranges.length;
    get('tab-ignored-count').textContent=ignored.size+' line'+(ignored.size===1?'':'s')+' marked as non-music · kept in PDF';
    drawRanges('tab-ignored-list',ranges,true);
  }
  const repairs=get('tab-repairs'),groupsPanel=get('tab-repair-groups');
  const outcome=get('tab-repair-outcome'),applyDraft=get('tab-repair-apply');
  const repairSummary=get('tab-repair-summary'),repairActions=get('tab-repair-actions');
  const cancelDraft=get('tab-repair-cancel');
  const guide=get('tab-guide'),guideStart=get('tab-guide-start');
  function resetRepairs(){
    guide.hidden=guideStart.hidden=true;
    guideStart.onclick=null;
    guide.replaceChildren();
    priorGuide=undefined;
    repairSummary.hidden=repairActions.hidden=true;
    repairSummary.replaceChildren();
    repairs.ontoggle=null;
    repairs.open=false;
    repairs.hidden=true;
    groupsPanel.replaceChildren();
    applyDraft.disabled=true;
    applyDraft.onclick=null;
    outcome.textContent='';
  }
  cancelDraft.onclick=()=>{
    repairs.open=false;
    get('tab-problems').open=true;
    repairs.querySelector('summary').focus();
  };
  function offerRepairs(request){
    const groups=planRepairs(request,result);
    if(!groups.length)return;
    repairs.hidden=false;
    const original=result;
    const picks=groups.map(group=>group.recommend?0:-1);
    // A one-click draft is available only after a complete strict import
    // and only if no group needs a player decision.
    let initial;
    if(groups.every(g=>g.recommend)){
      try{initial=previewRepairs(request,groups,picks);}
      catch{/* The full preview explains any conflict when opened. */}
    }
    const ready=!!initial?.result?.exercise;
    const summary=repairs.querySelector('summary');
    const decisions=groups.filter(g=>!g.recommend).length;
    summary.textContent=ready?'Review or change repairs':decisions?
      'Preview whole-song repairs · '+decisions+' choice'+(decisions===1?'':'s'):'Preview whole-song repairs';
    if(ready){
      for(const group of groups){
        const label=document.createElement('div'),help=document.createElement('small');
        label.textContent=group.title+' · line '+(group.options[0].changes[0].line+1);
        help.textContent=group.hint;
        repairSummary.append(label,help);
      }
      get('tab-level').textContent='Whole-song repairs ready · Check the proposed changes';
      counts.textContent='The original stays in the editor until you apply the draft. You can undo it in one step.';
    }
    function checkDraft(trial){
      applyDraft.disabled=true;
      applyDraft.onclick=null;
      try{
        const {text,count,result:next}=trial||previewRepairs(request,groups,picks);
        if(!next){
          outcome.textContent='Choose an edit above to preview the whole song.';
          return;
        }
        const unresolved=groups.filter((g,i)=>!g.recommend&&picks[i]<0).length;
        const summary=count+' line'+(count===1?'':'s')+' changed · ';
        outcome.textContent=summary+(next.exercise?
          'Written TAB available'+(next.reviewLevel==='warning'?' with warnings':'')+
          '\n'+next.targets+' Wait targets · '+next.notes+' notes · '+next.exercise.tuning+' · capo '+next.exercise.capo+
          (repeatNotice(next)||'\nCheck tuning, repeats and timing before practice.'):
          'Written TAB still blocked\n'+next.issues.written+
          (unresolved?'\n'+unresolved+' unselected choice group'+(unresolved===1?'':'s')+'.':''));
        applyDraft.textContent=next.exercise?'Apply repairs to draft':'Apply edits and keep reviewing';
        applyDraft.disabled=false;
        applyDraft.onclick=()=>{
          if(result!==original||(!ready&&!repairs.open)||input.value!==request.text)return;
          replaceDraft(text);
          priorText=request.text;
          if(result?.exercise&&!result.notesOnly){
            repeatSource={text,lines:priorText.split('\n')};
            showOrder();
          }
          undo.hidden=false;
          const level=get('tab-level');
          if(result?.exercise){
            level.dataset.level='warning';
            level.textContent=(result.notesOnly?'Notes Only · ':'')+'Assisted draft · '+count+' line'+(count===1?'':'s')+
              (result.notesOnly?' changed. Check the notes and tuning. Plays once in written order.':' changed. Check the notes, tuning and repeat order.');
          }
          undo.focus();
        };
      }catch(error){outcome.textContent=error.message;}
    }
    function resetChoices(){
      groups.forEach((g,i)=>{picks[i]=g.recommend?0:-1;});
      groupsPanel.replaceChildren();
      applyDraft.disabled=true;
      applyDraft.onclick=null;
      repairSummary.hidden=!ready||repairs.open;
      cancelDraft.hidden=!repairs.open;
      repairActions.hidden=!ready&&!repairs.open;
      if(ready&&!repairs.open)checkDraft(initial);
    }
    resetChoices();
    repairs.ontoggle=()=>{
      if(original!==result)return;
      resetChoices();
      if(!repairs.open)return;
      get('tab-problems').open=false;
      // Put unresolved decisions above preselected layout suggestions.
      const indices=groups.map((_,i)=>i).sort((a,b)=>Number(groups[a].recommend)-Number(groups[b].recommend));
      indices.forEach(i=>{
        const {title,hint,options}=groups[i];
        const card=document.createElement('section'),label=document.createElement('label');
        const picker=document.createElement('select'),help=document.createElement('small');
        const details=document.createElement('details'),summary=document.createElement('summary');
        const diff=document.createElement('pre');
        label.textContent=title+' · line '+(options[0].changes[0].line+1);
        picker.add(new Option('Keep original','-1'));
        options.forEach(({label},j)=>picker.add(new Option(label,String(j))));
        picker.value=String(picks[i]);
        label.append(picker);
        help.textContent=hint;
        diff.tabIndex=0;
        details.append(summary,diff);
        function showLines(){
          const index=picks[i],changes=options[Math.max(0,index)].changes;
          summary.textContent=changes.length+' line'+(changes.length===1?'':'s')+
            (index<0?' · unchanged':' · before and after');
          diff.textContent=changes.map(({line,before,after})=>'Line '+(line+1)+'\n'+
            (index<0?'  '+before:'− '+before+'\n+ '+after)).join('\n\n');
        }
        picker.onchange=()=>{
          picks[i]=Number(picker.value);
          showLines();
          details.open=true;
          checkDraft();
        };
        showLines();
        card.append(label,help,details);
        groupsPanel.append(card);
      });
      checkDraft(initial);
    };
    return ready;
  }
  function useNotes(){
    importMode.value='notes';
    importMode.onchange();
    importMode.focus({preventScroll:true});
    get('tab-level').scrollIntoView({block:'nearest'});
  }
  function offerNotes(request,problems){
    const panel=get('tab-simplify');
    panel.hidden=true;
    panel.dataset.complete='false';
    if(request.notesOnly)return;
    // One check per failed preview, never one per issue. No MIDI matching,
    // edits or exclusions. Suggest only groups the other reader can cover.
    let trial;
    try{trial=importTextTab({...request,notesOnly:true,midi:undefined});}
    catch{return;}
    const recovered=new Set(trial.adjustments?.filter(a=>a.reason.startsWith('Notes Only')).map(a=>a.start));
    const solved=new Set(problems.filter(p=>trial.exercise||recovered.has(p.start)&&
      !trial.problems.some(q=>p.start<q.end&&p.end>q.start)));
    if(!solved.size)return;
    const scope=request.range||request.ignored.length?'this selection':'the whole TAB';
    get('tab-simplify-note').textContent=(trial.exercise?
      'Notes Only can play '+scope+' with '+trial.targets+' Wait targets.':
      'Notes Only can read more of '+scope+'. Other issues still need review.')+
      ' It simplifies effects and timing for practice. The text and PDF keep the original marks.';
    get('tab-use-notes').onclick=useNotes;
    panel.dataset.complete=String(!!trial.exercise);
    panel.hidden=false;
    return solved;
  }
  function review({problems,playable},request){
    if(!problems.length)return;
    get('tab-review').hidden=false;
    const versions=get('tab-versions');
    versions.replaceChildren();
    const source=request.text.split('\n');
    const duet=request.instrument==='guitar'&&stackedDuet(source);
    const choices=request.range||request.ignored.length?[]:duet?duet.choices:arrangementChoices(source);
    versions.hidden=!choices.length;
    if(choices.length){
      const help=document.createElement('p');
      help.textContent='Choose a complete arrangement. Only that version will remain in the draft, PDF and saved copy. Undo before making other changes to restore all versions. Check any attached MIDI against your choice.';
      if(duet)help.textContent='These guitars play together. Choose one part for the entire piece. Only your chosen part goes into the draft, PDF and saved copy. Undo immediately to restore both. A duet MIDI may include the other guitar.';
      if(duet&&choices.length===1)help.textContent='Only Guitar 2 covers every section, including the solo passages. Its draft, PDF and saved copy will contain that part alone. Undo immediately to restore both guitars. Check any attached MIDI.';
      versions.append(help);
      choices.forEach(({start,end,label,text,part},i)=>{
        const button=document.createElement('button'),caption=document.createElement('p');
        button.type='button';
        button.textContent=part?'Practice Guitar '+part:'Use version '+(i+1)+' · lines '+(start+1)+'–'+end;
        caption.textContent=label;
        button.onclick=()=>{
          if(!result||input.value!==request.text||section.value||ignored.size)return;
          input.value=text;
          sections();
          replaceDraft(text);
          priorText=request.text;
          undo.hidden=false;
          undo.focus();
        };
        versions.append(caption,button);
      });
    }
    const ready=offerRepairs(request);
    get('tab-problems').open=!ready;
    const actions=problems.filter(p=>p.correction).length;
    get('tab-problem-count').textContent='Review problems ('+problems.length+')'+
      (actions?' · '+actions+' with quick edits':'');
    drawRanges('tab-problem-list',problems,false,offerNotes(request,problems));
    if(!ready&&!request.range&&!request.ignored.length&&get('tab-simplify').dataset.complete!=='true'){
      guideStart.hidden=false;
      const original=result;
      guideStart.onclick=()=>{
        const settings={...request,even:even.checked,includeGhosts:ghosts.checked};
        try{
          showGuide(get,request,step=>{
            if(result!==original||input.value!==request.text)return;
            const draft=step.request;
            if(request.notesOnly&&request.text===draft.text&&request.tuning===draft.tuning&&request.capo===draft.capo){
              guide.hidden=true;
              guide.replaceChildren();
              if(result.problems.length)editProblem(problemSpot(result.problems[0]));
              return;
            }
            practiceOptions(draft);
            tuning.value=draft.tuning;
            capo.value=draft.capo;
            input.value=draft.text;
            sections();
            replaceDraft(draft.text);
            priorGuide=settings;
            undo.hidden=false;
            const issue=result?.problems[0];
            if(issue)editProblem(problemSpot(issue));
            else undo.focus();
          });
        }catch(error){message.textContent=error.message;}
      };
    }
    get('tab-playable').hidden=!playable;
    get('tab-partial').hidden=!playable;
    get('tab-partial').open=false;
    get('tab-skip-note').textContent=playable?
      'This skips every flagged group and keeps '+playable+' playable row'+(playable===1?'':'s')+'. The full PDF stays intact.':
      'Check the instrument and settings, edit the text, or ignore non-music. Ignored lines stay in the PDF.';
  }
  // Keep exclusions on unchanged lines before and after an edit. A changed
  // line needs a new decision, even if its number stayed the same.
  function trackLines(){
    const next=input.value.split('\n');
    if(ignored.size){
      let head=0,tail=0;
      const limit=Math.min(previous.length,next.length);
      while(head<limit&&previous[head]===next[head])head++;
      while(tail<limit-head&&previous.at(-1-tail)===next.at(-1-tail))tail++;
      const retained=new Set();
      for(const i of ignored){
        if(i<head)retained.add(i);
        else if(i>=previous.length-tail)retained.add(i+next.length-previous.length);
      }
      ignored=retained;
    }
    previous=next;
  }
  function fileLink(id,bytes,name,type){
    const a=get(id);
    if(a.hasAttribute('href'))URL.revokeObjectURL(a.href);
    a.removeAttribute('href');a.hidden=!bytes;
    if(bytes){
      a.href=URL.createObjectURL(new Blob([bytes],{type}));
      a.download=name;
    }
  }
  function clearChoice(){
    revision++;
    select(null);
    fileLink('tab-save-score');
    fileLink('tab-save-midi');
    fileLink('tab-save-pdf');
    get('tab-exports').hidden=true;
  }
  function invalidate(){
    if(repeatSource?.text!==input.value)repeatSource=undefined;
    resetRepairs();
    orderPanel.hidden=true;
    orderPanel.open=false;
    openRepeat=null;
    priorText=undefined;
    undo.hidden=true;
    clearChoice();
    result=null;measure=0;message.textContent='';
    get('tab-level').hidden=true;
    get('tab-review').hidden=true;
    get('tab-adjustments').hidden=true;
    get('tab-adjustments').ontoggle=get('tab-notation').ontoggle=null;
    get('tab-adjustment-list').replaceChildren();
    get('tab-notation-list').replaceChildren();
    drawIgnored();
    sample.hidden=true;counts.textContent=hint;
    for(const radio of radios){
      radio.checked=false;radio.disabled=true;
      get(radio.id+'-note').textContent=midi&&radio.value!=='written'?'Preview to check the selected MIDI.':initial[radio.value];
    }
    get('tab-midi-info').hidden=!midi;
    get('tab-midi-name').textContent=midi?.name||'';
    get('tab-midi-open').textContent=midi?'Replace MIDI…':'Add MIDI…';
    preview.disabled=false;
    changed({text:input.value,title:title.value,tuning:tuning.value,capo:capo.value,midi});
  }
  function showMeasure(){
    const {layout,bars}=result.exercise;
    const {line,left,width,split,first,last,rowCount}=layout[measure];
    const targets=bars[measure].length;
    const original=result.exercise.visits?.[measure];
    get('tab-measure').textContent='Measure '+(measure+1)+' of '+layout.length+' · '+
      (original?'Written '+original+' · ':'')+
      (targets?targets+(targets===1?' target':' targets'):'Rest');
    revealLine(line);
    get('tab-prev').disabled=measure===0;
    get('tab-next').disabled=measure===layout.length-1;
    const a=split&&!first?left:left+.5,b=split&&!last?left+width:left+width-.5;
    get('tab-strings').textContent=result.printed.slice(line,line+(rowCount??result.exercise.open.length)).map(s=>{
      // A restored opening bar precedes the first printed divider.
      // Do not repeat the entire first measure as the string label.
      const row=s.replace(/^([a-g])(\d{1,2})-(?=-)/i,'$1|$2').replace(/^([a-g])-/i,'$1|')
        .replace(/^([a-g][#b]?)\+/i,'$1|');
      const opening=row.indexOf('|');
      const prefix=opening<0?row.match(/^\s*[a-g][b#]?\s*/i)?.[0]||'':row.slice(0,opening);
      return prefix+'|'+row.slice(a,b)+'|';
    }).join('\n');
    sample.hidden=false;
  }
  get('tab-prev').onclick=()=>{measure--;showMeasure();};
  get('tab-next').onclick=()=>{measure++;showMeasure();};
  async function use(key){
    clearChoice();
    const token=revision;
    const stem=result.title.replace(/[<>:"/\\|?*]/g,'_');
    const pdfName=stem+' - TAB.pdf';
    fileLink('tab-save-pdf',result.pdf,pdfName,'application/pdf');
    get('tab-exports').hidden=false;
    const item=result.options[key];
    if(!item)return;
    get('tab-'+key).checked=true;
    const original=key==='original';
    const approved=!original&&result.order;
    const label=!original&&result.notesOnly?'Notes Only':labels[key];
    const fileName=original?midi.name:stem+' - '+label+(even.checked&&!result.notesOnly?' - Even practice':'')+(approved?' - Repeat order':'')+'.musicxml';
    if(!original){
      fileLink('tab-save-score',item.score,fileName,'application/vnd.recordare.musicxml+xml');
      fileLink('tab-save-midi',item.practiceMidi,stem+' - '+label+' - practice.mid','audio/midi');
    }
    try{
      const scope=approved?'Repeat order · ':section.value?'Selected passage · ':ignored.size?'Excluded lines · ':'';
      const detail=label+' · '+(original?'Reference only':scope+result.targets+' Wait targets');
      // Capture the editor state with this score. Later draft edits must
      // never become attachments of a previously opened passage.
      const source={title:title.value,text:input.value,tuning:tuning.value,capo:capo.value,
        passage:section.value,mode:key,midi};
      if(instrument.value!=='guitar')source.instrument=instrument.value;
      if(ignored.size)source.ignored=exclusions();
      if(approved)source.order=approved;
      if(!original&&result.notesOnly)source.notesOnly=true;
      else if(!original&&even.checked){
        source.even=true;
        if(ghosts.checked)source.includeGhosts=true;
      }
      await select({score:item.score,fileName,pdf:result.pdf,pdfName,positions:item.positions,title:result.title,detail,source},
        ()=>token===revision);
    }catch{
      if(token===revision)message.textContent='The score and PDF could not be checked. Preview again.';
    }
  }
  for(const radio of radios)radio.onchange=()=>use(radio.value);
  function showLevel(status){
    const level=get('tab-level');
    level.dataset.level=status;
    level.textContent={
      automatic:'Automatic · Ready to practice',
      warning:'Playable with warnings · Review the marked lines below',
      required:notesOnly()?'Correction required · Check the marked lines for Notes Only':'Correction required · Check the text for Written TAB'
    }[status];
    level.hidden=false;
  }
  const orderPanel=get('tab-order');
  let openRepeat;
  function showOrder(){
    const written=result.writtenExercise||result.exercise;
    const suggestion=suggestOrder(written,result.printed,repeatSource?.lines);
    openRepeat=showRepeats(get,written,result.order||suggestion.value,result.order,suggestion.hint,
      order=>previewTab('written',order));
  }
  get('tab-repeat-lines').onclick=async()=>{
    const selection=input.selectionStart!==input.selectionEnd?selectedRange():null;
    if(section.value||ignored.size){
      message.textContent='Choose Whole text and restore excluded lines before adding a repeat.';
      message.scrollIntoView({block:'nearest'});
      return;
    }
    if(!openRepeat)await previewTab();
    openRepeat?.(selection);
  };
  async function previewTab(preferred,order){
    invalidate();
    const token=revision;
    preview.disabled=true;
    try{
      const bytes=midi?.bytes;
      if(token!==revision)return;
      const [start,end]=section.value.split(':').map(Number);
      const range=section.value?{start,end}:undefined;
      const heading=range&&section.selectedOptions[0].dataset.heading;
      const suffix=(heading?' - '+heading.slice(0,32):'')+' - lines '+(start+1)+'-'+end;
      const name=range?(title.value.trim()||title.placeholder).slice(0,100-suffix.length)+suffix:title.value;
      const request={text:input.value,title:name.trim()||title.placeholder,instrument:instrument.value,ignored:exclusions(),tuning:tuning.value,capo:capo.value,midi:bytes,range};
      request.notesOnly=notesOnly();
      request.even=!request.notesOnly&&even.checked;
      request.includeGhosts=request.even&&ghosts.checked;
      result=importTextTab({...request,order});
      const {exercise,options,issues}=result;
      showLevel(result.reviewLevel);
      if(result.notesOnly&&exercise){
        const level=get('tab-level'),n=result.simplifiedGroups;
        level.dataset.level='warning';
        level.textContent=n?'Notes Only · Check '+n+' simplified string group'+(n===1?'':'s')+' below':
          'Notes Only · Even timing · Check the written notes';
      }
      if(exercise&&(range||ignored.size)){
        const level=get('tab-level');
        level.textContent=(range?'Selected passage':'Excluded lines')+' · '+level.textContent;
        if(ignored.size)level.textContent+=' · Check for missing music';
      }
      drawAdjustments(result.adjustments);
      if(exercise){
        counts.textContent=exercise.bars.length+(exercise.bars.length===1?' measure':' measures')+' · '+
          result.targets+(result.targets===1?' Wait target':' Wait targets')+' · '+result.notes+(result.notes===1?' note':' notes')+'\n'+
          exercise.tuning+(exercise.assumed?' (assumed)':exercise.fromLabels?' (from string labels)':'')+' · '+(exercise.capo?'Capo '+exercise.capo:'No capo')+
          (restored?'\nRestored line breaks. Check the strings before playing.':'')+
          (exercise.multipleParts?'\nTwo guitar parts play in written order. Check the adjusted frets in the score. The PDF shows the original positions.':'')+
          (exercise.aligned?'\nAligned '+exercise.aligned+(exercise.aligned===1?' chord':' chords')+' with two-digit frets. Check the timing.':'')+
          (result.notesOnly?'\nWritten order · Up to 8 targets per measure.':
            exercise.even?'\nEven practice · '+result.writtenExercise.bars.length+' written measures. Timing is estimated.':
            exercise.layout.some(b=>b.split)?'\nSplit long runs into shorter practice measures. All targets are included.':'')+
          (exercise.bent?'\nPlay each bend at its starting fret once, including repeated bends.':'')+
          (exercise.muted?'\nSkipped marked ghost or dead notes.':'')+
          (result.notesOnly?'':result.order?'\nRepeat order applied to TAB · '+result.writtenExercise.bars.length+' written measures':repeatNotice(result));
        if(!result.notesOnly&&!range&&!ignored.size)showOrder();
        showMeasure();
      }else{
        counts.textContent='Reference PDF only. '+issues.written;
        review(result,request);
        if(!result.problems.length&&!midi&&section.options.length>1)message.textContent='Try one section under Practice passage, then click Preview TAB.';
      }
      for(const radio of radios){
        const option=options[radio.value];
        radio.disabled=!option;
        const details=option?[radio.value==='written'&&!midi&&'Playable without MIDI',option.description,option.tempo&&option.tempo+' BPM',option.positions&&'Automatic positions'].filter(Boolean).join(' · '):null;
        get(radio.id+'-note').textContent=details||issues[radio.value]||initial[radio.value];
      }
      preview.disabled=false;
      if(matchMedia('(max-width:810px)').matches)get('tab-output').scrollIntoView({block:'start'});
      if(preferred&&options[preferred]){
        await use(preferred);
      }else if(exercise?.even)await use('written');
      else if(midi&&!options.timed){
        message.textContent='MIDI timing unavailable. Select an available score in Practice preview to continue.';
        await use(null);
      }else await use(midi?'timed':'written');
    }catch(error){
      if(token===revision){
        showLevel('required');
        message.textContent=error.message;
        counts.textContent='Preview unavailable. '+error.message;
        get('tab-written-note').textContent=error.message;
        if(matchMedia('(max-width:810px)').matches)get('tab-output').scrollIntoView({block:'start'});
      }
    }finally{if(token===revision)preview.disabled=false;}
  };
  preview.onclick=()=>previewTab(undefined,result?.order);
  input.addEventListener('input',event=>{
    // Keep the chosen passage during an in-place correction. If rows move,
    // only a heading still at the same start line can safely anchor the edit.
    const prior=section.value,heading=section.selectedOptions[0]?.dataset.heading,count=lineCount;
    if(!input.value)restored=false;
    else if(!event.inputType||event.inputType==='insertFromPaste'||event.data?.length>1)restoreRows();
    trackLines();
    sections();
    if(!prior||input.value.length>120000)return;
    if(heading){
      const match=[...section.options].find(o=>o.dataset.heading===heading&&o.value.split(':')[0]===prior.split(':')[0]);
      if(match)match.selected=true;
    }else if(count===lineCount)selectPassage(prior);
  });
  for(const el of [input,title,tuning,capo,section])el.addEventListener('input',invalidate);
  input.addEventListener('input',event=>{
    if(event.inputType==='insertFromPaste'&&input.value.trim())previewTab();
  });
  get('tab-midi-remove').onclick=()=>{midi=null;invalidate();};
  get('tab-clear').onclick=()=>{
    practiceOptions();
    ignored.clear();previous=[];
    input.value=title.value='';midi=null;restored=false;tuning.value=capo.value='auto';sections();invalidate();input.focus();
  };

  async function load(files){
    if(!files.length||panel.inert)return;
    const txt=files.find(f=>/\.txt$/i.test(f.name));
    const mid=files.find(f=>/\.midi?$/i.test(f.name));
    invalidate();
    if(files.length!==Number(!!txt)+Number(!!mid)){
      message.textContent='Choose one .txt file and optionally one .mid or .midi file.';return;
    }
    if(mid&&(!mid.size||mid.size>12*1024*1024||mid.name.length>240)){
      message.textContent='Choose a nonempty MIDI file up to 12 MB with a shorter filename.';return;
    }
    if(txt&&(!txt.size||txt.size>120000)){message.textContent='Choose a nonempty .txt file up to 120 KB.';return;}
    const token=revision;
    preview.disabled=true;
    changed(null);
    reading=token;
    try{
      const [text,bytes]=await Promise.all([txt?.text(),mid?.arrayBuffer()]);
      if(token!==revision)return;
      if(txt){
        setSheet({text,instrument:instrument.value,title:txt.name.replace(/\.txt$/i,''),midi:mid?{name:mid.name,bytes:new Uint8Array(bytes)}:null});
      }else{
        midi={name:mid.name,bytes:new Uint8Array(bytes)};
        invalidate();
      }
      if(input.value.trim())await previewTab();
    }catch{
      if(token===revision){invalidate();message.textContent='Could not read the selected files.';}
    }finally{if(reading===token)reading=undefined;}
  }
  for(const name of ['file','midi']){
    const picker=get('tab-'+name);
    get(name==='file'?'tab-open':'tab-midi-open').onclick=()=>picker.click();
    picker.onchange=()=>{const files=[...picker.files];picker.value='';load(files);};
  }
  const source=get('tab-source');
  dropTarget.addEventListener('dragover',e=>{
    if(!e.dataTransfer.types.includes('Files'))return;
    e.preventDefault();source.classList.add('dragging');
  });
  dropTarget.addEventListener('dragleave',e=>{if(!e.relatedTarget)source.classList.remove('dragging');});
  dropTarget.addEventListener('drop',e=>{
    if(!e.dataTransfer.types.includes('Files'))return;
    e.preventDefault();source.classList.remove('dragging');load([...e.dataTransfer.files]);
  });
  function setSheet(sheet){
    repeatSource=undefined;
    get('tab-adjustments').open=get('tab-notation').open=false;
    for(const id of ['tab-problem-list','tab-adjustment-list','tab-notation-list'])get(id).scrollTop=0;
    practiceOptions(sheet);
    instrument.value=sheet.instrument||'guitar';
    updateTuning();
    input.value=sheet.text.replace(/\r\r\n/g,'\n');title.value=sheet.title.slice(0,100);
    restoreRows();
    previous=input.value.split('\n');
    ignored=new Set(sheet.ignored||[]);
    tuning.value=sheet.tuning||'auto';capo.value=sheet.capo||'auto';
    midi=sheet.midi||null;
    sections();
    if(sheet.passage!==undefined)selectPassage(sheet.passage);
    invalidate();
    input.setSelectionRange(0,0);
    section.onchange();
  }
  panel.hidden=false;
  // Changing preview mode alone leaves the editable draft intact.
  const snapshot=()=>[input.value,title.value,midi,instrument.value,tuning.value,capo.value,
    section.value,exclusions().join(','),result?.order,orderPanel.open,orderPanel.classList.contains('pending'),
    repairs.open,guide.hidden,even.checked,ghosts.checked];
  return {setSheet,load,hasDraft:()=>!!(input.value.trim()||midi),preview:previewTab,
    get reading(){return reading!==undefined;},snapshot,
    matches:prior=>snapshot().every((value,i)=>value===prior[i])};
}
