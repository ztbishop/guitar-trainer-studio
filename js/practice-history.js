// Record only the totals already published by each trainer. Keep score data,
// individual MIDI events and unfinished sessions out of browser storage.
const KEY='gts.practiceHistory.v1';
const LIMIT=50;
const shortText=value=>String(value??'').trim().slice(0,160);

function readHistory() {
  const raw=localStorage.getItem(KEY);
  if(!raw)return [];
  let rows;
  try{rows=JSON.parse(raw);}catch{return [];}
  if(!Array.isArray(rows))return [];
  return rows.slice(0,LIMIT).filter(row=>row && Number.isFinite(row.at) && Number.isFinite(new Date(row.at).getTime()) &&
    ['wait','realtime'].includes(row.mode) &&
    [row.title,row.track,row.loop].every(s=>typeof s==='string' && s.length<=160) &&
    [row.speed,row.correct,row.wrong,row.missed,row.accuracy].every(n=>Number.isSafeInteger(n) && n>=0) &&
    row.accuracy<=100);
}

function historyRow(state,results) {
  const {score,currentScoreFile,mode,tracks,practiceTrackId,practiceLoop}=state;
  const track=tracks.find((item,index)=>String(item.index??index)===String(practiceTrackId));
  const title=shortText(score.title);
  const {correct,wrong,missed,accuracy}=results;
  return {at:Date.now(),mode,correct,wrong,missed,accuracy,
    title:title && !/^untitled(?: song)?$/i.test(title)?title:shortText(currentScoreFile?.fileName)||'Untitled score',
    track:shortText(track?.name),speed:Math.round(state.playbackSpeed*100),
    loop:practiceLoop.enabled?(practiceLoop.startIndex+1)+'–'+(practiceLoop.endIndex+1):''};
}

export function createPracticeHistory() {
  let rows=[],temporary=false,completed=false,lastPass=null;
  function refresh() {
    if(!temporary)try{rows=readHistory();}catch{temporary=true;}
    return rows;
  }
  function record(state) {
    const wait=state.mode==='wait',trainer=wait?state.waitTrainer:state.trainer;
    // A completed Wait loop immediately opens the next gate. Its previous
    // totals stay attached across many UI refreshes, until a new pass ends.
    const pass=wait?trainer?.lastPassResults:null;
    const result=pass && pass!==lastPass ? pass :
      trainer?.sessionCompleted && !completed ? trainer.results : null;
    completed=Boolean(trainer?.sessionCompleted);
    lastPass=pass;
    if(!result || !trainer.sessionStarted || !state.score || !state.playerReady || state.listenOnly ||
       state.media.editing || !result.total || !(result.correct || result.wrong))return false;
    rows=[historyRow(state,result),...refresh().slice(0,LIMIT-1)];
    if(!temporary)try{localStorage.setItem(KEY,JSON.stringify(rows));}catch{temporary=true;}
    return true;
  }
  function clear() {
    rows=[];
    try{localStorage.removeItem(KEY);temporary=false;}catch{temporary=true;}
  }
  return {record,refresh,clear,get temporary(){return temporary;}};
}

function renderRow(row,dates) {
  const item=document.createElement('li');
  const title=document.createElement('strong'),score=document.createElement('strong');
  const context=document.createElement('span'),totals=document.createElement('span');
  title.textContent=[row.title,row.track].filter(Boolean).join(' · ');
  score.textContent=row.accuracy+'%';
  const wait=row.mode==='wait';
  context.textContent=[dates.format(row.at),wait?'Wait':'Realtime '+row.speed+'%',row.loop?'Loop '+row.loop:''].filter(Boolean).join(' · ');
  totals.textContent=row.correct+' correct · '+row.wrong+' wrong · '+row.missed+(wait?' unconfirmed':' missed');
  item.append(title,score,context,totals);
  return item;
}

export function initPracticeHistory() {
  const panel=document.getElementById('practice-history');
  if(!panel)return;
  const list=document.getElementById('practice-history-list');
  const clear=document.getElementById('practice-history-clear');
  const empty=document.getElementById('practice-history-empty');
  const storage=document.getElementById('practice-history-storage');
  const history=createPracticeHistory();
  function render() {
    if(!panel.open)return;
    const rows=history.refresh();
    const dates=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
    list.replaceChildren(...rows.map(row=>renderRow(row,dates)));
    clear.hidden=!rows.length;
    empty.hidden=Boolean(rows.length);
    storage.textContent=history.temporary?'Storage unavailable. New attempts last until you close or reload this tab.':'Saved only in this browser.';
  }
  panel.addEventListener('toggle',render);
  clear.addEventListener('click',()=>{
    if(!window.confirm('Clear all practice history in this browser? Your current results and scores will stay.'))return;
    history.clear();
    render();
    panel.querySelector('summary').focus();
  });
  return state=>{if(history.record(state))render();};
}
