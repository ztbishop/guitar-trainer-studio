// SPDX-License-Identifier: AGPL-3.0-or-later
import {validateRecordingFile} from './lesson-import-data.js';

// Keep the same zero-based playback order and seconds as Soundslice JSON.
// Plain text is deliberately limited to two columns, one point per line.
export function parseTimingText(value) {
  const text=value.trim();
  if(!text)throw Error('Choose a timing file or paste sync points first.');
  if(text.startsWith('[')){
    try{return JSON.parse(text);}
    catch{throw Error('Use a complete Soundslice sync-point JSON array.');}
  }
  if(text.startsWith('{'))throw Error('Expected an array of sync points. For a profile export, use Saved profiles → Import profiles.');
  const points=[];
  for(const line of text.split(/\r\n?|\n/)){
    if(!line.trim())continue;
    const pair=/^(\d+)(?:\s*,\s*|\s+)(\d+(?:\.\d+)?)$/.exec(line.trim());
    if(!pair)throw Error('Use Soundslice JSON or one playback bar and time in seconds per line, starting with bar 0.');
    points.push([Number(pair[1]),Number(pair[2])]);
    if(points.length>4096)throw Error('Use at most 4096 sync points.');
  }
  return points;
}

// Files and manual entry share a review field. A later drop or keystroke
// wins a slow read. Opening a timing file never changes the alignment.
export function bindTimingFiles(get,{getPoints,review,loadRecording,report}) {
  const picker=get('timing-file'),field=get('sync-json'),status=get('paste-status');
  let request=0;
  field.addEventListener('input',()=>{request++;status.textContent='';});
  async function open(files,directory=false){
    const token=++request,initial=getPoints();
    const file=files[0];
    let notice;
    try{
      if(get('choose-timing').disabled)throw Error('Load a score and recording with editable sync points first. Save or export any timed measures before resetting timing.');
      if(directory || files.length!==1 || !/\.(json|txt)$/i.test(file.name))throw Error('Choose one .json or .txt timing file.');
      if(!file.size || file.size>field.maxLength)throw Error('Choose a nonempty timing file up to 1 MB.');
      const text=await file.text();
      if(token!==request || initial!==getPoints() || get('choose-timing').disabled)return;
      field.value=text;
      notice=review(file.name);
    }catch(error){
      if(token!==request || initial!==getPoints())return;
      notice=error instanceof DOMException?'Could not read the timing file. Choose it again.':error.message;
    }
    if(get('popup').classList.contains('hidden'))get('load-options').click();
    get('paste-sync').open=true;
    status.textContent=notice;
    field.focus({preventScroll:true});
    status.scrollIntoView({block:'nearest'});
  }
  for(const id of ['open-timing','choose-timing'])get(id).addEventListener('click',()=>picker.click());
  picker.addEventListener('change',()=>{
    const files=Array.from(picker.files);
    picker.value='';
    if(files.length)void open(files);
  });
  const workspace=get('workspace');
  for(const panel of [get('editor'),get('popup'),workspace]){
    panel.addEventListener('dragover',event=>{
      if(panel===workspace || !event.dataTransfer?.types.includes('Files'))return;
      event.preventDefault();
      event.dataTransfer.dropEffect='copy';
      panel.classList.add('timing-drop-active');
    });
    panel.addEventListener('dragleave',event=>{
      if(!panel.contains(event.relatedTarget))panel.classList.remove('timing-drop-active');
    });
    panel.addEventListener('drop',event=>{
      panel.classList.remove('timing-drop-active');
      if(event.defaultPrevented || !event.dataTransfer?.types.includes('Files'))return;
      const files=Array.from(event.dataTransfer.files);
      const file=files.length===1?files[0]:null;
      const timing=file && /\.(json|txt)$/i.test(file.name);
      // While editing, also accept recordings and timing JSON over the score
      // and video. Leave score, TAB, PDF and image drops to their own handlers.
      if(panel===workspace){
        if(get('editor').hidden || !file || document.querySelector('dialog[open]'))return;
        if(/\.midi?$/i.test(file.name) || /\.txt$/i.test(file.name) && !get('player-panel').contains(event.target))return;
      }
      const directory=Array.from(event.dataTransfer.items).some(item=>item.webkitGetAsEntry?.()?.isDirectory);
      if(panel===workspace && directory)return;
      if(file && !timing && !directory){
        try{validateRecordingFile(file);}
        catch(error){
          if(panel===workspace)return;
          event.preventDefault();
          return report(error.message);
        }
        event.preventDefault();
        request++;
        if(get('choose-file').disabled)return report('Wait for the current recording change to finish.');
        void loadRecording(file).catch(error=>report(error.message));
        return;
      }
      event.preventDefault();
      void open(files,directory);
    });
  }
  return open;
}
