// Persist summaries and bounded review ranges, never score bytes or raw MIDI.
import {practiceTrackIds,practiceTrackKey} from './practice-tracks.js';
import {HISTORY_KEY as KEY,HISTORY_LIMIT as LIMIT,readHistory} from './practice-history-data.js';
import {historicalSuggestions,matchesPracticeTrack,renderSuggestions} from './practice-suggestions.js';
const shortText=value=>String(value??'').trim().slice(0,160);

function historyRow(state,results) {
  const {score,currentScoreFile,mode,tracks,practiceLoop}=state;
  const names=practiceTrackIds(state).map(id=>{
    const track=tracks.find((item,index)=>String(item.index??index)===id);
    return shortText(track?.name) || 'Track '+(Number(id)+1);
  });
  const title=shortText(score.title);
  const {correct,wrong,missed,accuracy}=results;
  return {at:Date.now(),mode,correct,wrong,missed,accuracy,
    title:title && !/^untitled(?: song)?$/i.test(title)?title:shortText(currentScoreFile?.fileName)||'Untitled score',
    track:shortText(names.join(' + ')),speed:Math.round(state.playbackSpeed*100),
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
    const row={...historyRow(state,result),...historicalSuggestions(state,trainer,result===pass)};
    rows=[row,...refresh().slice(0,LIMIT-1)];
    if(!temporary)try{localStorage.setItem(KEY,JSON.stringify(rows));}catch{temporary=true;}
    return true;
  }
  function clear() {
    rows=[];
    try{localStorage.removeItem(KEY);temporary=false;}catch{temporary=true;}
  }
  return {record,refresh,clear,get temporary(){return temporary;}};
}

function renderRow(row,dates,state,select) {
  const item=document.createElement('li');
  const title=document.createElement('strong'),score=document.createElement('strong');
  const context=document.createElement('span'),totals=document.createElement('span');
  title.textContent=[row.title,row.track].filter(Boolean).join(' · ');
  score.textContent=row.accuracy+'%';
  const wait=row.mode==='wait';
  context.textContent=[dates.format(row.at),wait?'Wait':'Realtime '+row.speed+'%',row.loop?'Loop '+row.loop:''].filter(Boolean).join(' · ');
  totals.textContent=row.correct+' correct · '+row.wrong+' wrong · '+row.missed+(wait?' unconfirmed':' missed');
  item.append(title,score,context,totals);
  if(row.suggestions) {
    const controls=document.createElement('div');
    controls.className='review-loops';
    const matches=matchesPracticeTrack(state,row);
    renderSuggestions(controls,row.suggestions,range=>{
      if(matchesPracticeTrack(state,row))select(range);
    },!matches);
    if(!matches)controls.querySelector('span').textContent='Open this score and track to review';
    item.append(controls);
  }
  return item;
}

export function initPracticeHistory(state,select) {
  const panel=document.getElementById('practice-history');
  if(!panel)return;
  const list=document.getElementById('practice-history-list');
  const clear=document.getElementById('practice-history-clear');
  const empty=document.getElementById('practice-history-empty');
  const storage=document.getElementById('practice-history-storage');
  const history=createPracticeHistory();
  const popup=document.getElementById('practice-popup');
  function render() {
    if(!panel.open || popup.getAttribute('aria-hidden')==='true')return;
    const rows=history.refresh();
    const dates=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
    list.replaceChildren(...rows.map(row=>renderRow(row,dates,state,select)));
    clear.hidden=!rows.length;
    empty.hidden=Boolean(rows.length);
    storage.textContent=history.temporary?'Storage unavailable. New attempts last until you close or reload this tab.':'Saved in this browser and included in full backups.';
  }
  panel.addEventListener('toggle',render);
  // A disclosure can stay expanded when the whole popup closes. Avoid
  // rebuilding 50 hidden rows and their buttons on every completed loop.
  new MutationObserver(render).observe(popup,{attributes:true,attributeFilter:['aria-hidden']});
  window.addEventListener('practice-history-imported',render);
  clear.addEventListener('click',()=>{
    if(!window.confirm('Clear all practice history in this browser? Your current results and scores will stay.'))return;
    history.clear();
    render();
    panel.querySelector('summary').focus();
  });
  let track,timeline,score;
  return ()=>{
    const key=practiceTrackKey(state);
    const changed=track!==key || timeline!==state.playbackTimeline || score!==state.score;
    track=key;timeline=state.playbackTimeline;score=state.score;
    if(history.record(state) || changed)render();
  };
}
