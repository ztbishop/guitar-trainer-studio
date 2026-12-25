// SPDX-License-Identifier: AGPL-3.0-or-later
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

// Files and manual entry share a review field. Only Apply or an explicit
// Fit can change the alignment. A later drop or keystroke wins a slow read.
export function bindTimingFiles(get,{getPoints,review}) {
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
  for(const panel of [get('editor'),get('popup')]){
    panel.addEventListener('dragover',event=>{
      if(!event.dataTransfer?.types.includes('Files'))return;
      event.preventDefault();
      event.dataTransfer.dropEffect='copy';
      panel.classList.add('timing-drop-active');
    });
    panel.addEventListener('dragleave',event=>{
      if(!panel.contains(event.relatedTarget))panel.classList.remove('timing-drop-active');
    });
    panel.addEventListener('drop',event=>{
      panel.classList.remove('timing-drop-active');
      if(!event.dataTransfer?.types.includes('Files'))return;
      event.preventDefault();
      const directory=Array.from(event.dataTransfer.items).some(item=>item.webkitGetAsEntry?.()?.isDirectory);
      void open(Array.from(event.dataTransfer.files),directory);
    });
  }
}
