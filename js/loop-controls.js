import {editionKey} from './library-copy.js';
// Loop presentation only. Values follow playback order, including repeats.
import {AppState} from './app-state.js';
import {activeLoopLabel,resolvePracticeRange,measureOccurrenceLabel} from './practice-range.js';
import {canTrainSpeed,createSpeedTraining} from './speed-trainer.js';
import {readScoreLoop,saveScoreLoop} from './score-loops.js';

export function initLoopControls(onLoopChange=()=>{},onTrainingChange=()=>{}) {
  const get=id=>document.getElementById(id);
  const enabled=get('practice-loop-enabled'),countIn=get('loop-count-in');
  const start=get('practice-loop-start'),end=get('practice-loop-end');
  const notice=get('loop-enabled-notice');
  let noticeTimer=null;
  let selectionMessage='';
  let sliderDrag=null;
  const ready=()=>Boolean(AppState.playerReady && !AppState.media.editing && !AppState.media.returning && AppState.playbackTimeline?.measures.length);
  let lastTimeline;
  const trainingForm=get('speed-training-form'),trainingFields=['start','target','step','every'];
  trainingForm?.addEventListener('submit',event=>{
    event.preventDefault();
    if(!canTrainSpeed(AppState))return;
    if(AppState.practiceLoop.speedTraining)onTrainingChange(null);
    else {
      const values=Object.fromEntries(trainingFields.map(key=>[key,Number(get('training-'+key).value)]));
      const run=createSpeedTraining(values);
      if(!run) {
        const target=get('training-target');
        target.setCustomValidity('Choose a target speed higher than the starting speed.');
        target.reportValidity();return;
      }
      onTrainingChange(run);
    }
    sync();
  });
  trainingForm?.addEventListener('input',()=>get('training-target').setCustomValidity(''));
  function hideNotice() {
    if(noticeTimer!==null)clearTimeout(noticeTimer);
    noticeTimer=null;
    notice?.classList?.remove('is-visible');
    if(notice)notice.textContent='';
  }
  function selectByDrag(selection) {
    if(!ready())return;
    const wasEnabled=AppState.practiceLoop.enabled;
    if(!apply({...AppState.practiceLoop,...selection,enabled:true}))return;
    if(!wasEnabled)showNotice('Loop enabled: measures');
  }
  function showNotice(label) {
    if(!notice)return;
    hideNotice();
    notice.textContent=`${label} ${AppState.practiceLoop.startIndex+1}–${AppState.practiceLoop.endIndex+1}`;
    notice.classList.add('is-visible');
    noticeTimer=setTimeout(()=>{
      notice.classList.remove('is-visible');
      noticeTimer=setTimeout(()=>{notice.textContent='';noticeTimer=null;},200);
    },3000);
  }
  function remember() {
    if(!AppState.practiceLoop.beforeReview)
      saveScoreLoop(editionKey(AppState.currentScoreFile),AppState.playbackTimeline,AppState.practiceLoop);
  }
  function selectSuggestion({startIndex,endIndex}) {
    if(!ready())return 'Wait for the score to load or finish editing sync first.';
    if(AppState.isPlaying || AppState.countInActive || (AppState.mode==='wait' &&
      AppState.waitTrainer?.active && AppState.waitTrainer.phase!=='paused'))return 'Pause before choosing a review loop.';
    if(!resolvePracticeRange(AppState.playbackTimeline,startIndex,endIndex))return 'This range is unavailable for this score.';
    const current=AppState.practiceLoop;
    const beforeReview=current.beforeReview ?? {
      enabled:current.enabled,startIndex:current.startIndex,endIndex:current.endIndex
    };
    // A new Speed Trainer run would reset the tempo to its starting speed.
    if(!apply({...current,startIndex,endIndex,beforeReview,enabled:true,speedTraining:null},true))
      return selectionMessage;
    showNotice('Temporary loop · Measures');
  }
  get('save-suggestion')?.addEventListener('click',()=>{
    const loop=AppState.practiceLoop;
    if(!ready() || !loop.beforeReview)return;
    if(saveScoreLoop(editionKey(AppState.currentScoreFile),AppState.playbackTimeline,loop)) {
      delete loop.beforeReview;
      selectionMessage='Loop saved for this score.';
      enabled.focus();
    } else selectionMessage='Could not save the loop. Check browser storage.';
    sync(true);
  });
  get('undo-suggestion')?.addEventListener('click',()=>{
    const loop=AppState.practiceLoop;
    if(!ready() || !loop.beforeReview)return;
    const previous={...loop,...loop.beforeReview,speedTraining:null};
    delete previous.beforeReview;
    if(apply(previous,true))enabled.focus();
  });
  function restore() {
    if(!ready())return;
    const saved=readScoreLoop(editionKey(AppState.currentScoreFile),AppState.playbackTimeline);
    if(!saved)return;
    if(!saved.enabled) {
      Object.assign(AppState.practiceLoop,saved);
    } else {
      const result=onLoopChange({...AppState.practiceLoop,...saved},{restoring:true});
      if(typeof result==='string')selectionMessage=result;
      else showNotice('Loop restored · Measures');
    }
    sync(true);
  }
  function apply(next,review=false) {
    if(!ready())return;
    sliderDrag=null;
    hideNotice();
    next.range=next.enabled ? resolvePracticeRange(AppState.playbackTimeline,next.startIndex,next.endIndex) : null;
    selectionMessage='';
    const result=onLoopChange(next,{restoring:review});
    if(typeof result==='string')selectionMessage=result;
    else if(!review)remember();
    sync(true);return !selectionMessage;
  }
  function change(which,value,preview=false) {
    if(!ready())return;
    const number=Number(value),max=AppState.playbackTimeline.measures.length;
    if(String(value).trim()==='' || !Number.isInteger(number) || number<1 || number>max) {
      selectionMessage=`Enter a whole measure from 1 to ${max}.`;
      sync(true);return;
    }
    selectionMessage='';
    const next={...AppState.practiceLoop,[which]:number-1};
    if(next.startIndex>next.endIndex)next[which==='startIndex'?'endIndex':'startIndex']=number-1;
    if(preview) {
      sliderDrag.preview=next;
      sync();return;
    }
    // With Loop off these are just proposed endpoints. Applying a range pauses
    // playback and starts a new attempt, so wait for Enable Loop or a score drag.
    if(!next.enabled) {
      AppState.practiceLoop.startIndex=next.startIndex;
      AppState.practiceLoop.endIndex=next.endIndex;
      remember();
      sync(true);
    } else if(next.startIndex!==AppState.practiceLoop.startIndex || next.endIndex!==AppState.practiceLoop.endIndex)apply(next);
    else sync(true);
  }
  for(const [control,which,prefix] of [[start,'startIndex','loop-start'],[end,'endIndex','loop-end']]) {
    let edited=false;
    const commit=()=>{edited=false;change(which,control.value);};
    control?.addEventListener('input',()=>{edited=true;});
    control?.addEventListener('change',commit);
    control?.addEventListener('blur',()=>{if(edited)commit();});
    const step=direction=>{
      if(!ready())return;
      change(which,Math.max(1,Math.min(AppState.playbackTimeline.measures.length,AppState.practiceLoop[which]+1+direction)));
    };
    control?.addEventListener('keydown',event=>{
      if(event.key==='Enter'){event.preventDefault();commit();}
      if(event.key==='ArrowUp' || event.key==='ArrowDown'){event.preventDefault();step(event.key==='ArrowUp'?1:-1);}
    });
    get(`${prefix}-down`)?.addEventListener('click',()=>step(-1));
    get(`${prefix}-up`)?.addEventListener('click',()=>step(1));
    const slider=get(`${prefix}-slider`);
    if(!slider)continue;
    // Preview pointer drags even with Loop off. This avoids writing every
    // intermediate measure to browser storage and lets cancellation roll back.
    slider.addEventListener('pointerdown',event=>{
      if(event.button!==0 || !event.isPrimary || !ready())return;
      sliderDrag={slider,pointerId:event.pointerId,loop:AppState.practiceLoop,timeline:AppState.playbackTimeline};
    });
    slider.addEventListener('input',()=>change(which,slider.value,sliderDrag?.slider===slider));
    function finish(event,commit=false) {
      if(sliderDrag?.slider!==slider || (event.pointerId!=null && event.pointerId!==sliderDrag.pointerId))return;
      const drag=sliderDrag;
      sliderDrag=null;
      if(commit && drag.preview && ready() && drag.loop===AppState.practiceLoop && drag.timeline===AppState.playbackTimeline)
        change(which,slider.value);
      else sync(true);
    }
    slider.addEventListener('pointerup',event=>finish(event,true));
    for(const type of ['pointercancel','lostpointercapture','blur'])slider.addEventListener(type,finish);
    // Keyboard input applies immediately. Assistive tools may send only
    // change, while a native pointer release also sends it after pointerup.
    slider.addEventListener('change',()=>{
      if(!sliderDrag && Number(slider.value)!==AppState.practiceLoop[which]+1)change(which,slider.value);
    });
  }
  enabled?.addEventListener('change',()=>apply({...AppState.practiceLoop,enabled:enabled.checked}));
  countIn?.addEventListener('change',()=>{
    if(ready() && AppState.practiceLoop.enabled)apply({...AppState.practiceLoop,countIn:countIn.checked});
  });
  function sync(force=false) {
    const timeline=AppState.playbackTimeline;
    if(timeline!==lastTimeline) {
      selectionMessage='';
      lastTimeline=timeline;
      if(timeline?.measures.length && !AppState.practiceLoop.enabled)AppState.practiceLoop.endIndex=timeline.measures.length-1;
    }
    const available=ready(),loop=AppState.practiceLoop,max=timeline?.measures.length||1;
    const temporary=get('temporary-loop');
    if(temporary && temporary.hidden!==!loop.beforeReview)temporary.hidden=!loop.beforeReview;
    if(sliderDrag && (!available || sliderDrag.timeline!==timeline || sliderDrag.loop!==loop)) {
      sliderDrag=null;
      force=true;
    }
    const shown=sliderDrag?.preview??loop;
    if(trainingForm) {
      const run=loop.speedTraining;
      const usable=canTrainSpeed(AppState);
      get('training-fields').disabled=!usable || Boolean(run);
      get('training-action').disabled=!usable;
      const percent=Math.round(AppState.playbackSpeed*100);
      let status='';
      if(!usable)status='Enable a loop in Realtime with Synth audio to train speed.';
      else if(run)status=percent>=run.target?'Target reached. Looping at this speed.':
        `${run.completed % run.every} of ${run.every} loops at this speed.`;
      // Transport repaints every frame. Only announce actual status changes.
      for(const [id,label] of [['training-action',run?'End speed training':'Enable speed training'],
        ['training-summary',run?`Speed Trainer · ${percent}%`:'Speed Trainer'],['training-status',status]]) {
        const node=get(id);
        if(node.textContent!==label)node.textContent=label;
      }
    }
    const range=activeLoopLabel(AppState);
    const description=range?'Loop enabled':loop.enabled?'Loop paused':'Loop off';
    for(const id of ['btn-looper','more-loop-shortcut']) {
      const button=get(id);
      button?.classList?.toggle('is-loop-enabled',Boolean(range));
      button?.setAttribute?.('aria-description',description);
      if(button)button.title=range ? `Loop enabled • measures ${range}` : description;
    }
    get('btn-more')?.classList?.toggle('has-enabled-loop',Boolean(range));
    get('btn-more')?.setAttribute?.('aria-description',loop.enabled?description:'');
    if(!available || !loop.enabled)hideNotice();
    for(const [control,value] of [[start,shown.startIndex+1],[end,shown.endIndex+1],[get('loop-start-slider'),shown.startIndex+1],[get('loop-end-slider'),shown.endIndex+1]]) {
      if(!control)continue;
      control.max=String(max);control.disabled=!available;
      if((force || document.activeElement!==control) && control.value!==String(value))control.value=String(value);
    }
    for(const prefix of ['loop-start','loop-end'])for(const direction of ['down','up']) {
      const control=get(`${prefix}-${direction}`);if(control)control.disabled=!available;
    }
    if(enabled){enabled.disabled=!available;enabled.checked=loop.enabled;}
    if(countIn){countIn.disabled=!available || !loop.enabled;countIn.checked=Boolean(loop.countIn);}
    get('loop-count-in-label')?.classList?.toggle('menu-unavailable',!available || !loop.enabled);
    const repeated=timeline?.measures.some(measure=>measure.occurrence>1);
    const status=get('loop-controls-status');
    const message=AppState.media.editing ? 'Loops are paused while editing sync. Choose Finish editing in Media Sync to restore your loop.' : AppState.media.returning ? 'Restoring the player…' : !available ? 'Load a score to choose a section.' : selectionMessage || loop.notice || (repeated
      ? `${measureOccurrenceLabel(timeline.measures[shown.startIndex])} through ${measureOccurrenceLabel(timeline.measures[shown.endIndex])}. Numbers follow playback order, including repeats.` : '');
    if(status.textContent!==message)status.textContent=message;
  }
  return {sync,selectByDrag,selectSuggestion,restore};
}
