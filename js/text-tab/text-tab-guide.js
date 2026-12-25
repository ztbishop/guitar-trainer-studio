// SPDX-License-Identifier: AGPL-3.0-or-later
import {importTextTab} from './text-tab-import.js';
import {arrangementChoices} from './text-tab-review.js';
import {stackedDuet} from './text-tab-parts.js';
import {planRepairs,previewRepairs} from './text-tab-repair.js';

// Each button returns a fresh step. Back can revisit the previous step
// without replaying changes or modifying the live editor.
export function guideTab(request){
  if(request.range||request.ignored?.length)throw Error('Choose Whole text and restore excluded lines first.');
  const start={...request,notesOnly:true,even:false,includeGhosts:false,order:undefined};
  const lines=start.text.split('\n');
  const duet=(!request.instrument||request.instrument==='guitar')&&stackedDuet(lines);
  const versions=duet?duet.choices:arrangementChoices(lines);
  if(!versions.length)return review(start);
  return {kind:'part',title:duet?'Which guitar do you want to play?':'Which version do you want to play?',
    hint:'Choose a complete part or version. Applying the draft keeps only that music in the editor and PDF.',
    options:versions.map(({part,label,text,start:line,end},i)=>{
      // Compare only immediate readiness. Never infer the player's answers.
      const next=()=>review({...start,text});
      let status='Needs review';
      try{
        const step=next();
        if(step.kind==='ready')status='Ready · '+step.result.targets+' Wait targets';
        if(step.kind==='blocked')status='Manual edit needed';
      }catch{/* Keep other arrangements available even if one is malformed. */}
      return {label:part?'Guitar '+part:'Version '+(i+1)+' · lines '+(line+1)+'–'+end,
        detail:label+' · '+status,next};
    })};
}

function setup(request,result,resume){
  const lines=result.lines,first=result.problems[0]?.reason||'';
  const choose=(field,value,label)=>({label,next:()=>resume({...request,[field]:value})});
  if(/^Conflicting capo/.test(first)&&(!request.capo||request.capo==='auto')){
    const clues=result.problems.map(p=>lines[p.start]);
    const positions=new Set();
    for(const line of clues){
      if(/\bno capo\b|\bcapo:\s*none/i.test(line))positions.add('0');
      const n=line.match(/\bcapo\s*[:=]?\s*(?:(?:on|at)\s+)?(?:the\s+)?(?:fret\s+)?(\d{1,2})(?!\d)/i);
      if(n&&+n[1]<=12)positions.add(String(+n[1]));
    }
    if(positions.size>=2)return {kind:'setup',title:'Which capo position fits the whole TAB?',
      hint:'Only choose one if it applies throughout. For a mid-song change, cancel and review the separate parts.',
      evidence:clues.join('\n'),options:[...positions].map(n=>choose('capo',n,n==='0'?'No capo':'Capo '+n))};
  }
  if(request.instrument&&request.instrument!=='guitar'||request.tuning&&request.tuning!=='auto')return;
  if(/^Confirm the tuning for the two G/.test(first))return {
    kind:'setup',title:'Are both middle G strings tuned to G3?',
    hint:'Check the two adjacent G strings. They should sound at the same pitch. Cancel if they are an octave apart.',
    options:[choose('tuning','C G C G G C','Yes, both are G3')]};
  if(/^Check the string names/.test(first)&&lines.some(l=>/^Tuning:\s*E[ ,]+B[ ,]+E[ ,]+G#[ ,]+B[ ,]+E\b/i.test(l))&&
      result.problems.every(p=>/^Check the string names/.test(p.reason)&&p.end-p.start===6&&
        lines.slice(p.start,p.end).every((l,i)=>l[0]?.toUpperCase()==='EBGEBE'[i]&&l[1]==='|'))){
    const rows=lines.slice();
    for(const p of result.problems)for(let i=p.start;i<p.end;i++)
      rows[i]=rows[i][0]+(i===p.start+2?'#':' ')+rows[i].slice(1);
    return {kind:'setup',title:'Does the G label mean G sharp?',
      hint:'The header says Open E. This changes the third string to G sharp in every flagged group, keeping all fret columns aligned.',
      options:[{label:'Use Open E · E B E G# B E',next:()=>resume({...request,text:rows.join('\n'),tuning:'E B E G# B E'})}]};
  }
}

// Group identical decisions across passages. The detailed editor still
// allows different answers in each section.
function decisions(groups){
  const questions=new Map();
  groups.forEach((g,i)=>{
    if(g.recommend)return;
    const key=JSON.stringify([g.title,g.hint,g.options.map(o=>o.label)]);
    if(!questions.has(key))questions.set(key,[]);
    questions.get(key).push(i);
  });
  return [...questions.values()];
}

function review(request,result=importTextTab(request),round=0,repairs=[]){
  if(result.exercise)return {kind:'ready',request,result,repairs};
  const blocked={kind:'blocked',request,result,repairs};
  if(!result.problems.length||round>=5)return blocked;
  const configuration=setup(request,result,next=>review(next,undefined,round,repairs));
  if(configuration)return configuration;
  const groups=planRepairs(request,result);
  if(!groups.length)return blocked;
  const steps=decisions(groups);
  function ask(index,picks){
    if(index===steps.length){
      const draft=previewRepairs(request,groups,picks);
      if(!draft.result||draft.text===request.text)return blocked;
      const extra=groups.filter(g=>g.recommend).map(g=>g.title);
      return review({...request,text:draft.text},draft.result,round+1,[...repairs,...extra]);
    }
    const ids=steps[index],group=groups[ids[0]];
    const options=group.options.map(({label},j)=>{
      const changes=ids.flatMap(i=>groups[i].options[j].changes);
      return {label,changes,next:()=>{
        const chosen=picks.slice();
        for(const i of ids)chosen[i]=j;
        return ask(index+1,chosen);
      }};
    });
    return {kind:'choice',title:group.title,hint:group.hint,options,remaining:steps.length-index};
  }
  return ask(0,groups.map(g=>g.recommend?0:-1));
}

function advice(problem,line){
  if(!problem)return 'Check the instrument and source text, then preview again.';
  const reason=problem.reason;
  if(/quarter|1\/4 step/i.test(reason+' '+line))return 'Quarter-step tuning falls between MIDI pitches. Choose a different transcription for exact pitches.';
  if(/Fret sequence/.test(reason))return 'For example, 1012 might mean 10 then 12. Confirm the frets and add a dash between them. Insert the same space on the other strings to keep chords together.';
  if(/string lines|opening \||closing \|/.test(reason))return 'Check for a wrapped line or a missing string. Add a row of dashes only for a string you know is silent. Keep the highest string first.';
  if(/tuning headers conflict|lower tuning|tuning manually/i.test(reason))return 'Compare the tuning instructions for each part. Set Tuning manually only if the same open pitches apply throughout.';
  if(/harmonic or bracketed/.test(reason))return 'Check the symbol key for the sounding pitch. If you only know where to touch the string, keep this passage for reference until you can confirm the pitch.';
  if(/starred harmonic/.test(reason))return 'Check what * means in the legend. A harmonic can sound higher than the printed fret. Only remove the star for an ordinary picked note.';
  if(/bend|release/i.test(reason))return 'Check the pitch you actually pick. Keep that fret and use dashes for the bend and return if they belong to the same note.';
  return problem.hint||'Compare this group with the source. Keep each string in its own row, then choose Preview TAB.';
}

// All text from the sheet is rendered as text, including before/after samples.
export function showGuide(get,request,apply){
  const panel=get('tab-guide'),start=get('tab-guide-start');
  const history=[];
  function add(tag,text,parent=panel){
    const el=document.createElement(tag);
    el.textContent=text;
    parent.append(el);
    return el;
  }
  function button(label,fn,parent=panel){
    const b=add('button',label,parent);
    b.type='button';
    b.onclick=fn;
    return b;
  }
  function sample(lines,caption){
    const details=add('details','');
    add('summary',caption,details);
    const pre=add('pre',lines.join('\n'),details);
    pre.tabIndex=0;
  }
  function render(step){
    panel.replaceChildren();
    panel.hidden=false;
    const caption=add('small','Notes Only · '+(step.options?'Step '+(history.length+1):'Review'));
    caption.className='tab-guide-caption';
    let heading;
    if(step.options){
      heading=add('h4',step.title);
      add('p',step.hint);
      if(step.evidence)add('pre',step.evidence);
      const changes=step.options[0].changes;
      if(changes){
        const first=changes[0];
        add('small','Line '+(first.line+1)+(changes.length>1?' · applies to all '+changes.length+' listed lines':''));
        add('pre',first.before).tabIndex=0;
      }
      for(const opt of step.options){
        if(opt.detail)add('small',opt.detail);
        button(opt.label,()=>{
          try{
            const next=opt.next();
            history.push({step,label:opt.label});
            render(next);
          }catch(error){add('p',error.message);}
        });
        if(opt.changes)sample(opt.changes.map(c=>'Line '+(c.line+1)+'\n− '+c.before+'\n+ '+c.after),'Compare edits · '+opt.label);
      }
      add('small','Your draft stays unchanged until you apply. Cancel to edit individual lines.');
    }else{
      const {result,request:draft}=step;
      const ready=step.kind==='ready';
      const part=history.some(h=>h.step.kind==='part');
      heading=add('h4',ready?(part?'Selected part ready':'Whole TAB ready'):'Manual edit needed');
      if(history.length)add('p',history.map(h=>h.label).join(' · '));
      if(step.repairs.length)add('small','Included repairs · '+[...new Set(step.repairs)].join(' · '));
      if(ready){
        const {exercise,targets,notes}=result;
        add('p',targets+' Wait targets · '+notes+' notes · '+exercise.tuning+' · '+(exercise.capo?'Capo '+exercise.capo:'No capo'));
        add('small','Confirm the pitches and simplified effects in Review adjustments. Notes Only plays once in printed order.');
      }else{
        const first=result.problems[0];
        add('p',result.issues.written);
        const line=first?.line??first?.start;
        if(line!==undefined)add('pre','Line '+(line+1)+'\n'+result.lines[line]).tabIndex=0;
        add('p',advice(first,result.lines[line]));
        if(part)add('small','Use Back to try another version or guitar part.');
      }
      if(request.text!==draft.text){
        const before=request.text.split('\n'),after=draft.text.split('\n');
        if(part||before.length!==after.length)sample(after,'Preview the revised text');
        else{
          const changed=after.flatMap((s,i)=>s===before[i]?[]:['Line '+(i+1)+'\n− '+before[i]+'\n+ '+s]);
          sample(changed,'Compare all edits · '+changed.length+' lines');
        }
        add('small','Applying changes the editable text and PDF. Undo immediately to restore the original.');
      }
      const changed=request.text!==draft.text||request.tuning!==draft.tuning||request.capo!==draft.capo;
      button(ready?'Apply guided draft':changed?'Apply edits and keep reviewing':request.notesOnly?'Show in editor':'Review in Notes Only',
        ()=>apply(step)).className='tab-guide-primary';
    }
    const nav=add('div','');
    nav.className='tab-tools';
    if(history.length)button('Back',()=>render(history.pop().step),nav);
    button('Cancel',()=>{panel.hidden=true;panel.replaceChildren();start.focus();},nav);
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'nearest'});
  }
  render(guideTab(request));
}
