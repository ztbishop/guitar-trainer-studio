// SPDX-License-Identifier: AGPL-3.0-or-later
import {previewOrder,sectionOrder,practiceSize} from './text-tab-order.js';

// The simple controls and the advanced field edit the same draft. Only
// Apply order replaces the playable score and the library attachment.
export function showRepeats(get,written,initial,current,hint,apply){
  const el=id=>get('tab-'+id);
  const panel=el('order'),input=el('order-input'),status=el('order-result');
  const submit=el('order-apply'),reset=el('order-reset'),advanced=el('advanced');
  const list=el('repeat-list'),editor=el('repeat-editor'),add=el('repeat-add');
  const section=el('repeat-section'),first=el('repeat-first'),last=el('repeat-last');
  const times=el('repeat-times'),save=el('repeat-save'),help=el('repeat-help');
  const length=written.bars.length;
  let draft,editing,proposal;
  const summary=panel.querySelector('summary');
  const title=current?'Repeat order applied':initial.includes(',')||initial.includes('x')?
    'Preview repeat order · Check suggestion':'Preview repeat order';
  function pending(value){
    panel.classList.toggle('pending',value);
    summary.textContent=value?'Preview repeat order · Unapplied changes':title;
  }
  el('finish-repeats').onclick=()=>{
    panel.open=true;
    panel.scrollIntoView({block:'center'});
    (editor.hidden?(submit.disabled?input:submit):times).focus();
  };
  panel.hidden=false;
  reset.hidden=!current;
  el('order-hint').textContent=length+' written measure'+(length===1?'':'s')+'. '+
    (current?'This order is active. Editing the source or setup resets it.':hint);
  first.max=last.max=length;
  const names=new Map();
  const key=({first,last})=>first+':'+last;
  const range=({first,last})=>first===last?'Measure '+first:'Measures '+first+'–'+last;
  function lineRange({start,end}){
    const {layout,open}=written;
    const a=layout.findIndex(b=>b.line>=start);
    const b=layout.findLastIndex(b=>b.line+(b.rowCount??open.length)<=end);
    if(a<0||b<a||layout.some(r=>r.line<end&&r.line+(r.rowCount??open.length)>start&&
        (r.line<start||r.line+(r.rowCount??open.length)>end)))return;
    return {first:a+1,last:b+1};
  }
  section.replaceChildren(new Option('Custom measures',''));
  for(const opt of el('section').options){
    if(!opt.dataset.heading)continue;
    const [start,end]=opt.value.split(':').map(Number);
    const span=lineRange({start,end});
    if(!span)continue;
    names.set(key(span),opt.dataset.heading);
    section.add(new Option(opt.dataset.heading+' · '+range(span),key(span)));
  }
  section.add(new Option('Whole song','1:'+length));
  function validate(){
    const item={first:first.valueAsNumber,last:last.valueAsNumber,times:times.valueAsNumber};
    section.value=[...section.options].some(o=>o.value===key(item))?key(item):'';
    proposal=null;
    try{
      if(!Number.isInteger(item.first)||!Number.isInteger(item.last)||item.first<1||
          item.last<item.first||item.last>length)throw Error('Choose a forward range within measures 1–'+length+'.');
      if(!Number.isInteger(item.times)||item.times<2||item.times>12000)
        throw Error('Enter a whole number from 2 to 12,000 for total plays.');
      const rows=draft.sections.filter(r=>r!==editing).concat(item).sort((a,b)=>a.first-b.first);
      const order=sectionOrder(rows,length);
      previewOrder(written,order);
      proposal=order;
      help.textContent=range(item)+' will play '+item.times+' times in total, then '+
        (item.last===length?'the song ends.':'continue to measure '+(item.last+1)+'.');
    }catch(error){help.textContent=error.message;}
    help.classList.toggle('invalid',!proposal);
    save.disabled=!proposal;
  }
  function edit(row,span){
    editing=row;
    editor.hidden=false;
    submit.parentElement.hidden=true;
    pending(true);
    add.hidden=true;
    advanced.hidden=true;
    submit.disabled=true;
    list.hidden=true;
    status.textContent='';
    const selected=row||span||{first:1,last:length};
    first.value=selected.first;
    last.value=selected.last;
    times.value=row?.times??2;
    save.textContent=row?'Update repeat':'Add repeat';
    validate();
    editor.scrollIntoView({block:'nearest'});
    const focus=span||row?times:section;
    focus.focus({preventScroll:true});
    if(focus===times)times.select();
  }
  function check(){
    editor.hidden=true;
    submit.parentElement.hidden=false;
    pending(input.value!==initial);
    list.hidden=false;
    advanced.hidden=false;
    submit.disabled=true;
    add.hidden=true;
    list.replaceChildren();
    draft=null;
    try{
      draft=previewOrder(written,input.value);
      const size=el('even').checked?draft.exercise.bars.reduce((n,b)=>n+Math.max(1,Math.ceil(b.length/practiceSize)),0):draft.exercise.bars.length;
      const repeated=draft.exercise.bars.length>length;
      const path=draft.sections?draft.order.split(',').map(s=>s.replace(' x',' ×').replace('-','–')).join(' → '):
        draft.order.split(',').join(' → ');
      status.textContent=size+' practice measures · '+draft.targets+' Wait targets\n'+
        (repeated?path:'No repeated measures.')+
        (draft.sections?'':'\nThis order uses jumps. Edit it in Advanced playback order.');
      submit.disabled=draft.order===current||(!current&&!repeated);
      pending(input.value!==initial&&!submit.disabled);
      add.hidden=!draft.sections;
      if(!draft.sections)advanced.open=true;
      for(const row of draft.sections||[]){
        const wrap=document.createElement('div'),name=document.createElement('span');
        wrap.className='tab-tools';
        const label=names.get(key(row));
        name.textContent=(label?label+' · ':'')+range(row)+' ×'+row.times;
        wrap.append(name);
        for(const action of ['Edit','Remove']){
          const button=document.createElement('button');
          button.type='button';
          button.textContent=action;
          button.setAttribute('aria-label',action+' '+name.textContent);
          button.onclick=()=>{
            if(action==='Edit')edit(row);
            else{
              input.value=sectionOrder(draft.sections.filter(r=>r!==row),length);
              check();
              add.focus();
            }
          };
          wrap.append(button);
        }
        list.append(wrap);
      }
    }catch(error){status.textContent=error.message;advanced.open=true;}
  }
  section.onchange=()=>{
    if(!section.value){first.focus();first.select();return;}
    [first.value,last.value]=section.value.split(':');
    validate();
  };
  first.oninput=last.oninput=times.oninput=validate;
  add.onclick=()=>edit();
  save.onclick=()=>{
    if(!proposal)return;
    input.value=proposal;
    check();
    (submit.disabled?add:submit).focus();
  };
  el('repeat-cancel').onclick=()=>{check();add.focus();};
  input.oninput=check;
  submit.onclick=()=>apply(draft.exercise.bars.length===length?undefined:draft.order);
  reset.onclick=()=>apply();
  function restore(){
    input.value=initial;
    advanced.open=false;
    check();
  }
  el('order-cancel').onclick=()=>{
    restore();
    panel.open=false;
    panel.querySelector('summary').focus();
  };
  restore();
  return selection=>{
    panel.open=true;
    if(!draft?.sections){advanced.open=true;input.focus();return;}
    if(!editor.hidden)check();
    const span=selection&&lineRange(selection);
    if(selection&&!span){
      status.textContent='Select complete groups of strings in TAB text, including every string line.';
      status.scrollIntoView({block:'nearest'});
      return;
    }
    edit(span&&draft.sections.find(row=>key(row)===key(span)),span);
  };
}
