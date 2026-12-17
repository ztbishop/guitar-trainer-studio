import {printedMeasure} from './printed-measure.js';
// Media UI, browser players and profile intents. Native calls stay in the host.
import {createDraftEditor} from './draft-controls.js';
import {createAudioSuggestions} from './audio-sync-controls.js';
import {takePosition} from './audio-sync-score.js';
import {tickToTimeMs} from './score-playback.js';
import {comparisonAvailable,comparePassage,showComparison} from './passage-comparison.js';
import {draftPosition} from './draft-alignment.js';
import {validateDraft,checkDraftBinding,DRAFT_CAPABILITY} from './draft-timing.js';
import {AppState} from './app-state.js';
import {recordingScoreRange,recordingRegion,nextMusicStart} from './media-score-range.js';
import {LibraryStore,fingerprint,recordingContentId} from './library-store.js';
import {MEDIA_PROFILE_FORMAT,MEDIA_LAYOUTS,mediaUrl,youtubeId,sourceMatches,matchMediaProfile,validatePoints,defaultPoints,tempoAlignedPoints,parseProfileExport,pointTick,mediaTimeAtTick,continuousSyncPoints} from './media-sync.js';
import {htmlMediaPlayer,youtubeMediaPlayer,waveformPeaks} from './media-player.js';
import {timelineGuides,moveAnchors,timeFromClientX,zoomWindow,anchorIndex,visibleWaveform,syncPointLabel,timelineRuler} from './media-timeline.js';
import {soundslicePoints,fittedSoundslicePoints,FIT_CAPABILITY,lessonTimelineKey} from './lesson-import-data.js';
import {readerHash} from './score-compatibility.js';
import {profileFingerprint,profileReview,holdReview,rawTimingReview} from './media-review.js';
import {setRecordingClock} from './media-practice.js';
import {compileTimingPlan,planPositionAtTime,timingPlanIntervals,INTERVAL_TIMING_FORMAT} from './explanation-timing.js';

const svg=(tag,attrs={},text)=>{const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));if(text!==undefined)node.textContent=text;return node;};
const clock=ms=>{const seconds=Math.max(0,ms/1000);return `${Math.floor(seconds/60)}:${(seconds%60).toFixed(1).padStart(4,'0')}`;};
const intervalLabel=interval=>interval.kind==='unmatched-source-rest'?`Unscored break — ${interval.label}`:interval.label;
function download(data,fileName) {
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=fileName;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}

export function initMediaControls(host,{beforeListen=()=>{},afterPractice=()=>{},beforeEdit=()=>{},afterEdit=()=>{},closeMenu=()=>{}}={},store=new LibraryStore()) {
  const get=id=>document.getElementById('media-'+id);
  const audioSynth=document.getElementById('audio-synth');
  const audioRecording=document.getElementById('audio-recording');
  const audioHint=document.getElementById('audio-source-hint');
  let sourceError='';
  // Move existing controls, retaining their IDs and all storage/source wiring.
  get('editor-save').before(get('mode-controls'));
  get('editor-save').append(get('save-profile'),get('dirty'));
  get('point-tools').before(get('selection'));
  get('remove-point').before(get('add-point'));
  get('move-help').before(get('nudge-left'),get('nudge-right'));
  get('popup').firstElementChild.append(get('extra-tools'));
  get('extra-tools').before(get('paste-sync'));
  const fitButton=document.createElement('button');
  fitButton.id='media-fit-sync';fitButton.type='button';fitButton.hidden=true;
  fitButton.textContent='Fit to recording for review';
  fitButton.title='Shorten all times in proportion to the recording length. Listen and adjust before using them for practice.';
  get('apply-pasted-sync').after(fitButton);
  get('timeline').parentElement.before(get('zoom-toolbar'));
  get('extra-tools').append(get('workflow-help'));
  const timelineSpacer=document.createElement('div');timelineSpacer.className='media-timeline-spacer';
  timelineSpacer.setAttribute('aria-hidden','true');get('timeline').before(timelineSpacer);
  const explanationTools=document.createElement('div');explanationTools.id='media-explanation-tools';explanationTools.hidden=true;
  const explanationSummary=document.createElement('p'),explanationSelect=document.createElement('select');
  explanationSelect.id='media-explanation-select';explanationSelect.setAttribute('aria-label','Explanation to listen to');
  const listenExplanation=document.createElement('button'),skipExplanation=document.createElement('button');
  listenExplanation.type=skipExplanation.type='button';listenExplanation.textContent='Listen to explanation';skipExplanation.textContent='Skip to music';
  listenExplanation.id='media-listen-explanation';skipExplanation.id='media-skip-explanation';
  explanationTools.append(explanationSummary,explanationSelect,listenExplanation,skipExplanation);get('selection').before(explanationTools);
  const playerSkip=skipExplanation.cloneNode(true);playerSkip.id='media-player-skip-explanation';playerSkip.hidden=true;get('edit-sync').after(playerSkip);
  const recovery=document.createElement('div');recovery.id='media-recording-recovery';recovery.className='media-actions';recovery.hidden=true;
  const recoveryStatus=document.createElement('span');recoveryStatus.setAttribute('role','status');
  const reloadRecording=document.createElement('button');reloadRecording.id='media-reload-recording';reloadRecording.type='button';reloadRecording.textContent='Reload recording';
  reloadRecording.title='Retry this recording at the current time. Accepted timing and the score stay unchanged. Playback stays paused.';
  recovery.append(recoveryStatus,reloadRecording);get('workspace').after(recovery);
  let recordingError=null,reloadInProgress=false;
  let projectedGuides=[],timelineFrame=0;
  let sectionFirst=0,sectionLast=0,movementPositions='';
  let player=null,source=null,localFile=null,blobUrl=null,points=[],peaks=[],selected=-1,undo=[],redo=[],profiles=[],scoreHash='',profileId='',pendingProfile=null;
  let recordingHandle=null,missingRecording=null,pickerReconnect=null,reconnectUrl=null;
  const reconnect=get('reconnect');
  const localSource=file=>({kind:'local',label:file.name,fileName:file.name,size:file.size,lastModified:file.lastModified});
  function showMissing(link){
    missingRecording=link;
    reconnectUrl=null;
    reconnect.hidden=!link;
    if(link){
      reconnect.title='The saved recording is unavailable. Reconnect '+link.recording.label;
      message('The saved recording is unavailable. Choose Reconnect recording to restore its timing.');
    }
  }
  let timingPlan=null,draftTiming=null,draftPreviewEnd=null,reviewedPlayback=null;
  let pendingReview='';
  let audition=null;
  function stopAudition() {
    if(!audition)return;
    audition=null;
    player?.pause();
    host.showDraftPosition(null);
    document.body.classList.remove('media-take-audition');
  }
  function drawAudition(seconds) {
    const {take,measure,index}=audition;
    const start=take.scoreStart??0,end=take.scoreEnd??1;
    const fraction=start+(end-start)*takePosition(take,seconds,false);
    host.showDraftPosition({kind:'music',scoreMeasure:measure.measureNumber,occurrence:measure.occurrence,
      originalVisit:index+1,fraction,tick:measure.startTick+fraction*(measure.endTick-measure.startTick)},false,true);
  }
  const stopDraftPreview=()=>{stopAudition();if(draftPreviewEnd!==null)player?.pause();draftPreviewEnd=null;};
  let acceptedAudioDraft=null;
  const editMeasures=document.createElement('button');editMeasures.type='button';
  editMeasures.textContent='Edit timed measures';editMeasures.id='media-edit-timed-measures';
  get('editor-toolbar').append(editMeasures);
  let alternateAlignment=null;
  let pointRefinement=null;
  const refineButton=document.createElement('button'),refineHint=document.createElement('span');
  refineButton.id='media-refine-points';refineButton.type='button';refineButton.textContent='Refine between points';
  refineHint.id='media-refine-hint';refineHint.className='field-help';refineHint.setAttribute('role','status');
  const compareLabel=document.createElement('label'),compareBox=document.createElement('input');
  compareBox.type='checkbox';compareBox.id='media-compare-passage';compareBox.autocomplete='off';compareBox.checked=false;
  compareLabel.append(compareBox,' Compare with Trackswitch (experimental)');compareLabel.hidden=true;
  const comparePanel=document.createElement('fieldset');comparePanel.hidden=true;
  comparePanel.id='media-point-comparison';
  get('zoom-toolbar').append(refineButton,compareLabel,refineHint);
  get('zoom-toolbar').after(comparePanel);
  let canCompare=false,comparisonEditorOpen=false,probe=0;
  async function checkComparison(){
    const id=++probe,available=await comparisonAvailable();
    if(id!==probe || !comparisonEditorOpen)return;
    canCompare=available;compareLabel.hidden=!available;
    if(!available)compareBox.checked=false;
  }
  const switchAlignment=document.createElement('button');
  switchAlignment.type='button';switchAlignment.id='media-continuous-points';
  editMeasures.after(switchAlignment);
  function captureAlignment() {
    return {timingPlan,points,selected,undo,redo,dirty,profileId,pendingReview,name:get('profile-name').value};
  }
  function useAlignment(alignment) {
    ({timingPlan,points,selected,undo,redo,dirty,profileId,pendingReview=''}=alignment);
    get('profile-name').value=alignment.name;
    get('profile-select').value=profileId;
  }
  function continuousNotice(visits) {
    const measures=AppState.playbackTimeline.measures;
    const opening=visits[0].originalVisit-1,ending=measures.length-visits.at(-1).originalVisit;
    const estimated=[[opening,'first'],[ending,'last']].filter(([count])=>count)
      .map(([count,side])=>'the '+side+(count===1?' measure':' '+count+' measures'));
    const notes=['Continuous sync points ready.'];
    if(estimated.length)notes.push('Timing for '+estimated.join(' and ')+' is estimated.');
    const conflicts=visits.filter((v,i)=>i>0 && v.originalVisit>visits[i-1].originalVisit+1 && v.startMs===visits[i-1].endMs);
    if(conflicts.length) {
      const next=conflicts[0],previous=visits[visits.indexOf(next)-1];
      const label=index=>printedMeasure(AppState.score,measures[index].measureNumber);
      const first=label(previous.originalVisit),last=label(next.originalVisit-2);
      notes.push('Check '+(first===last?'measure '+first:'measures '+first+'–'+last)+' near '+clock(next.startMs)+'. The neighboring matches share a recording time.');
      if(conflicts.length>1)notes.push('Other gaps with the same issue: '+(conflicts.length-1)+'.');
    }
    return notes.join(' ');
  }
  switchAlignment.addEventListener('click',action(async()=>{
    if(busy || draftTiming || !player || !showEditor || (!alternateAlignment && !audioPlan(timingPlan?.plan)))return;
    const token=generation,previous=captureAlignment(),at=player.currentTime;
    const next=alternateAlignment || {timingPlan:null,
      points:continuousSyncPoints(timingPlan,AppState.playbackTimeline,player.backingTrackDuration),
      name:source.label+' · Continuous points',profileId:'',dirty:true,selected:-1,undo:[],redo:[]};
    busy=true;
    try {
      suggestions.reset({keepAudio:true});sync();
      await returnToPractice();
      if(token!==generation)return;
      useAlignment(next);
      await selectRecording({loading:true});
      if(token!==generation)return;
      if(!AppState.media.preview || recordingError)throw Error('The recording could not be opened with this timing.');
      host.seekMediaTime(at);
      alternateAlignment=previous;
      message(timingPlan?'Timed measures restored.':continuousNotice(previous.timingPlan.visits));
    } catch(error) {
      if(token===generation) {
        await returnToPractice();
        if(token===generation)useAlignment(previous);
      }
      throw error;
    } finally {
      if(token===generation){busy=false;renderExplanationSummary();renderPoints();sync();}
    }
  }));
  function audioPlan(plan){
    return plan?.sourceSha256 && plan.recordingId==='audio-'+plan.sourceSha256;
  }
  async function reopenAudioDraft(){
    const previous=timingPlan,plan=previous?.plan,token=generation;
    if(!audioPlan(plan)||busy||draftTiming)return;
    const retained=acceptedAudioDraft?.compiled===previous;
    const draft=retained?acceptedAudioDraft.original:validateDraft({
      format:'draft-recording-timing',version:1,scoreSha256:plan.scoreSha256,recordingId:plan.recordingId,
      originalPlaybackOrder:plan.originalPlaybackOrder,originalTimingText:JSON.stringify(plan),
      matchingEvidence:{method:'audio-passage-search-v2',source:'saved profile'},
      candidatePlan:{...plan,format:INTERVAL_TIMING_FORMAT},unresolved:[]
    });
    await returnToPractice();
    if(token!==generation || previous!==timingPlan || !showEditor)return;
    alternateAlignment=null;draftTiming=draft;timingPlan=null;
    if(retained)draftEditor.reopen();else draftEditor.load(draft);
    renderExplanationSummary();renderPoints();sync();get('draft-timing').scrollIntoView({block:'nearest'});
  }
  editMeasures.addEventListener('click',action(reopenAudioDraft));
  const draftEditor=createDraftEditor({container:get('selection').parentElement,
    options:()=>({notation:AppState.score,timeline:AppState.playbackTimeline,scoreSha256:scoreHash,recordingId:draftTiming?.recordingId,durationMs:player?.backingTrackDuration}),
    transport(action,seconds){if(!draftTiming||!player)return;if(action==='pause'){stopDraftPreview();return;}if(action==='seek'){player.seekTo(seconds*1000);return;}beforeEdit();draftPreviewEnd=action==='audition'?seconds*1000:player.backingTrackDuration;player.play();},
    highlight:(position,reveal)=>host.showDraftPosition(position,reveal),
    stop:stopDraftPreview,exportFile:download,
    async apply(compiled,isCurrent,reviewedPlan,{keepEditorOpen=false}={}){
      if(!draftTiming||!player||!isCurrent())throw new Error('Draft changed. Preview the current edits again.');
      if(!compiled){
        stopDraftPreview();
        if(keepEditorOpen){message('Auto-sync completed. Preview the draft here and review the remaining timing issues.');return;}
        reviewedPlayback=reviewedPlan;showEditor=false;renderLayout();sync();
        message('Reviewed timing accepted for playback. Press Play. Open Edit sync to adjust or export this draft.');
        document.getElementById('play-pause-button').focus();return;
      }
      const token=generation,originalDraft=draftTiming;
      stopDraftPreview();timingPlan=compiled;points=[];
      try{await selectRecording();if(token!==generation||!isCurrent()||!AppState.media.preview||AppState.media.timingPlan!==compiled)throw new Error('Recording selection changed. Review the draft again.');}
      catch(error){if(token===generation){await returnToPractice();timingPlan=null;draftTiming=originalDraft;openEditor();sync();}throw error;}
      acceptedAudioDraft=audioPlan(compiled.plan)?{compiled,original:originalDraft}:null;
      draftTiming=null;draftEditor.complete();dirty=true;renderExplanationSummary();renderPoints();
      if(!keepEditorOpen)finishEditing();
      sync();
      message(keepEditorOpen ? 'Auto-sync applied. Review the timing here or choose Finish editing to practice.' :
        'Reviewed timing applied. Press Play to practice. Save profile is optional; Export draft retains original evidence.');
      if(keepEditorOpen)editMeasures.focus();
    }});
  let generation=0,scoreBytes=null,busy=false,savingProfile=false,pendingDelete=null,playhead=null,dirty=false;
  let waveformHint='Waveform unavailable';
  let zoom=1,waveformBusy=false,waveformGeneration=0,dragging=false,lastTimelineInteraction=0,buffering=false;
  let waveformController=null;
  let cancelDrag=null;
  let seekGeneration=0;
  let layout='left',share=35,showPlayer=true,showEditor=false,wideTimeline=false;
  try {
    const saved=JSON.parse(localStorage.getItem('gts.mediaLayout') || '{}');
    if(MEDIA_LAYOUTS.includes(saved.layout))layout=saved.layout;
    if(saved.share>=20 && saved.share<=65)share=saved.share;
    if(typeof saved.showPlayer==='boolean')showPlayer=saved.showPlayer;
    if(typeof saved.showEditor==='boolean')showEditor=saved.showEditor;
    wideTimeline=saved.wideTimeline===true;
  }catch{}
  const message=text=>{get('status').textContent=text;get('action-status').textContent=text;get('action-status').hidden=text.startsWith('Editing sync');};
  function persistLayout() {try{localStorage.setItem('gts.mediaLayout',JSON.stringify({layout,share,showPlayer,showEditor,wideTimeline}));}catch{}}
  const scrub=get('seek').closest('.media-scrub'),timelineBar=get('timeline-bar');
  function previewTake(take,index,scoreFraction){
      const measure=AppState.playbackTimeline?.measures[index];
      if(!showEditor || !player || !measure || !(take?.end>take.start))return;
      const fromScore=Number.isFinite(scoreFraction),play=!fromScore || player.playing;
      const seconds=fromScore?takePosition(take,scoreFraction,true):take.start;
      stopDraftPreview();
      host.pauseMediaPlayback();
      beforeEdit();
      audition={take,measure,index,fromScore};
      document.body.classList.add('media-take-audition');
      player.seekTo(seconds*1000);
      drawAudition(seconds);
      if(play)player.play();
  }
  const suggestions=createAudioSuggestions({
    after:get('editor-toolbar'),
    playhead:()=> (player?.currentTime ?? 0)/1000,
    context:()=>({notation:AppState.score,source,file:localFile,url:blobUrl || source?.url,score:AppState.currentScoreFile,
      scoreSha256:scoreHash,timeline:AppState.playbackTimeline,trackId:AppState.practiceTrackId,
      duration:(player?.backingTrackDuration || 0)/1000,generation,hasDraft:Boolean(draftTiming),hasPlan:Boolean(timingPlan),
      canRedoAudio:Boolean(audioPlan(timingPlan?.plan)),canRedoDraft:Boolean(audioPlan(draftTiming?.candidatePlan)),
      dirtyAudio:dirty && !draftTiming && audioPlan(timingPlan?.plan),
      blocked:busy || recordingError || !player?.backingTrackDuration?'Wait for the recording to be ready.':
        dirty && !draftTiming && !audioPlan(timingPlan?.plan)?'Save the current alignment before creating another draft.':''}),
    preview:previewTake,
    async review(draft,isCurrent,automatic,rerunAudio){
      if(rerunAudio && isCurrent() && audioPlan(timingPlan?.plan) &&
          timingPlan.plan.sourceSha256===draft.candidatePlan.sourceSha256) await reopenAudioDraft();
      const check=()=>{
        if(!isCurrent() || !showEditor || busy || recordingError || dirty && !draftTiming)
          throw Error('Reopen Media Sync and check the current recording before reviewing suggestions.');
        checkDraftBinding(draft,{timeline:AppState.playbackTimeline,scoreSha256:scoreHash,recordingId:draft.recordingId});
      };
      check();await returnToPractice();check();stopDraftPreview();player.pause();
      alternateAlignment=null;
      if(draftTiming)draftEditor.replaceMapping({...draft.candidatePlan,recordingId:draftTiming.recordingId},draft.matchingEvidence.gapSuggestions);
      else {
        draftTiming=draft;points=[];timingPlan=null;profileId='';selected=-1;undo=[];redo=[];
        get('profile-name').value=source.label+' · Audio timing';
        draftEditor.load(draft);
      }
      dirty=true;renderExplanationSummary();renderPoints();sync();
      get('draft-timing').scrollIntoView({block:'nearest'});
      message('Listen across the suggested boundaries, then choose Use reviewed timing.');
      if(automatic && !await draftEditor.acceptIfReady({keepEditorOpen:true}))message('Auto-sync found takes. Preview them here and review the listed timing issues.');
    }
  });
  get('editor-toolbar').after(get('action-status'));
  const reviewNotice=document.createElement('div'),reviewText=document.createElement('span'),approve=document.createElement('button');
  reviewNotice.className='media-actions';reviewNotice.id='media-timing-review';reviewNotice.hidden=true;
  reviewText.setAttribute('role','status');
  approve.type='button';approve.textContent='Use checked timing';
  reviewNotice.append(reviewText,approve);get('action-status').after(reviewNotice);
  approve.addEventListener('click',()=>{
    if(!pendingReview || busy || draftTiming || !AppState.media.preview || !AppState.media.editing || recordingError)return;
    pendingReview='';
    finishEditing();sync();
  });
  // A new editor action owns the transport, including scrubbing and selecting
  // a different suggestion. Capture runs before its own seek or play action.
  const editor=get('editor');
  editor.addEventListener('click',stopAudition,true);
  editor.addEventListener('input',stopAudition,true);
  get('seek').addEventListener('input',stopAudition,true);
  function placeRecordingTimeline() {
    const videoHidden=get('player-panel').hidden;
    timelineBar.hidden=!(player?.backingTrackDuration>0) || (!wideTimeline && (!videoHidden || playerSkip.hidden));
    if(wideTimeline && scrub.parentElement!==timelineBar)timelineBar.prepend(scrub);
    if(!wideTimeline && scrub.parentElement===timelineBar)get('video-actions').before(scrub);
    if(videoHidden && playerSkip.parentElement!==timelineBar)timelineBar.append(playerSkip);
    if(!videoHidden && playerSkip.parentElement===timelineBar)get('edit-sync').after(playerSkip);
    get('wide-timeline').checked=wideTimeline;
  }
  function showRecordingInfo(open) {
    get('info').hidden=!open;
    get('info-button').setAttribute('aria-expanded',String(open));
  }
  function renderLayout() {
    if(pendingReview && AppState.media.preview)showEditor=true;
    reviewNotice.hidden=!pendingReview;
    reviewText.textContent=pendingReview?pendingReview+' Preview with grading paused. Choose Use checked timing only after listening.':'';
    if(!showEditor)stopAudition();
    if(showEditor && reviewedPlayback){stopDraftPreview();reviewedPlayback=null;}
    const pauseGrading=showEditor || Boolean(reviewedPlayback);
    if(Boolean(AppState.media.editing)!==pauseGrading){if(pauseGrading)beforeEdit();host.setMediaEditing(pauseGrading);if(!pauseGrading)afterEdit();else message('Editing sync · Preview only. Choose Finish editing to restore grading and loops.');}
    const workspace=get('workspace'),visible=Boolean(player && showPlayer && !get('player-panel').classList.contains('audio-only'));
    workspace.classList.toggle('has-media',visible);workspace.dataset.layout=layout;workspace.style.setProperty('--media-share',share+'%');
    get('player-panel').hidden=get('divider').hidden=!visible;get('divider').setAttribute('aria-valuenow',String(share));
    if(!visible)showRecordingInfo(false);
    placeRecordingTimeline();
    get('divider').setAttribute('aria-orientation',['left','right'].includes(layout) && window.innerWidth>700?'vertical':'horizontal');
    get('editor').hidden=!showEditor;document.body.classList.toggle('media-editor-visible',showEditor);
    updateSaveStatus();
    get('layout').value=layout;get('show-player').checked=showPlayer;get('show-editor').checked=showEditor;
    get('view-summary').textContent=showPlayer?get('layout').selectedOptions[0].text:'Video hidden';
    get('edit-sync').setAttribute('aria-expanded',String(showEditor));
    document.querySelectorAll('[data-open-media-editor]').forEach(button=>button.setAttribute('aria-expanded',String(showEditor)));
    renderPoints();
  }
  function updateSaveStatus() {
    const pending=Boolean(dirty || alternateAlignment?.dirty || draftTiming);
    for (const id of ['unsaved','unsaved-more']) {
      const notice=get(id);
      if(notice.hidden!==(showEditor || !pending)) {
        notice.hidden=showEditor || !pending;
        const name=id==='unsaved'?'Media Sync':'More';
        const title=name+(notice.hidden?'':' · Unsaved sync changes');
        notice.parentElement.title=title;
        notice.parentElement.setAttribute('aria-label',title);
      }
    }
    if(get('unsaved-menu').hidden===pending)get('unsaved-menu').hidden=!pending;
    const label=draftTiming?'Export draft to keep edits':dirty?'Unsaved changes':
      alternateAlignment?.dirty?'Other alignment unsaved':profileId?'Saved profile':'Not saved';
    if(get('dirty').textContent!==label)get('dirty').textContent=label;
  }
  function sync() {
    suggestions.sync();
    get('loaded').hidden=!source;
    get('loaded-name').textContent=source?.label || '';
    get('profile-summary').textContent=get('profile-select').selectedOptions[0]?.text || 'New profile';
    editMeasures.hidden=Boolean(draftTiming || !audioPlan(timingPlan?.plan));editMeasures.disabled=busy;
    switchAlignment.hidden=Boolean(draftTiming || (!alternateAlignment && !audioPlan(timingPlan?.plan)));
    switchAlignment.disabled=busy || !AppState.playerReady || Boolean(recordingError);
    switchAlignment.textContent=timingPlan?'Fill gaps with standard sync points':'Return to timed measures';
    switchAlignment.title=timingPlan?'Treat the recording between the first and last synced measures as continuous music. You can switch back to compare.':'Restore the audio timing with its original gaps.';
    document.body.classList.toggle('draft-timing-active',Boolean(draftTiming));
    recovery.hidden=!recordingError;recoveryStatus.textContent=reloadInProgress?'Reloading recording… Timing and score are retained.':recordingError?.message || (recordingError?'Recording unavailable. Check Load / options.':'');reloadRecording.hidden=!player?.reload;reloadRecording.disabled=busy || reloadInProgress;
    get('finish-editing').disabled=Boolean(draftTiming) || busy || AppState.media.returning;
    const silent=AppState.media.preview && AppState.mode==='wait' && !AppState.media.editing;
    get('audio').muted=get('video').muted=silent;
    if(silent && player?.masterVolume)player.masterVolume=0;
    const ready=Boolean(player && player.backingTrackDuration>0 && (timingPlan || points.length>=2) && AppState.playbackTimeline && !busy && !dragging && !AppState.media.returning && (!AppState.media.preview || AppState.playerReady));
    refineButton.hidden=Boolean(timingPlan || draftTiming || !player || source?.kind==='youtube');
    refineHint.hidden=refineButton.hidden;
    refineButton.disabled=!ready || points.length<3;
    const eligible=showEditor && !refineButton.hidden && points.length>=3;
    if(eligible!==comparisonEditorOpen){
      comparisonEditorOpen=eligible;
      if(eligible)checkComparison();
      else {probe++;compareBox.checked=false;canCompare=false;compareLabel.hidden=true;}
    }
    refineButton.title=points.length<3?'Place at least one sync point between the two endpoints.':'Choose two blue markers to refine the points between them using the recording.';
    if(pointRefinement && (refineButton.hidden || refineButton.disabled || !showEditor ||
        pointRefinement.points!==points || pointRefinement.track!==AppState.practiceTrackId)) stopPointRefinement();
    get('listen').disabled=Boolean(draftTiming) || !ready;get('listen').setAttribute('aria-pressed',String(AppState.media.preview));
    get('practice').disabled=busy || AppState.media.returning;get('practice').setAttribute('aria-pressed',String(!AppState.media.preview));
    audioSynth.checked=!AppState.media.preview;
    audioRecording.checked=AppState.media.preview;
    audioSynth.disabled=get('practice').disabled || Boolean(draftTiming);
    audioRecording.disabled=get('listen').disabled || Boolean(recordingError) ||
      !AppState.playerReady || AppState.audio.changingSoundFont;
    const hint=sourceError || (busy || AppState.media.returning ? 'Preparing playback…' :
      draftTiming ? 'Review draft timing in Media Sync before switching sources.' :
      recordingError ? 'Reload the recording in Media Sync.' :
      !player ? 'Load a recording in Media Sync to use it here.' :
      AppState.mode==='wait' && !AppState.media.editing ? 'Wait keeps playback silent with either source.' :
      'Switching pauses playback and starts a new attempt. Sync points stay in place.');
    if(audioHint.textContent!==hint)audioHint.textContent=hint;
    approve.disabled=!ready || !AppState.media.preview || Boolean(recordingError) || Boolean(draftTiming);
    get('reset-timing').disabled=!canResetTiming();
    get('unload').disabled=!player || busy;get('save-profile').disabled=Boolean(draftTiming || pendingReview || savingProfile) || !ready || !scoreHash;
    get('delete-profile').disabled=!profileId || busy;get('export-profile').disabled=!profiles.length || busy;
    get('waveform').disabled=!localFile || busy || waveformBusy;get('undo').disabled=!undo.length || busy || dragging;get('redo').disabled=!redo.length || busy || dragging;
    get('remove-point').disabled=selected<0 || !ready;
    get('apply-time').disabled=get('add-point').disabled=!ready;
    get('apply-pasted-sync').disabled=!ready;
    fitButton.disabled=!ready || Boolean(timingPlan || draftTiming || recordingError);
    explanationTools.hidden=!timingPlan;
    listenExplanation.disabled=!ready || !timingPlan?.intervals.length;
    const selectedInterval=timingPlan?.intervals.find(interval=>interval.id===explanationSelect.value);
    listenExplanation.textContent=selectedInterval?.kind==='unmatched-source-rest'?'Listen to break':'Listen to explanation';
    // A plan has two distinct times at a commentary boundary. Ordinary anchor
    // editing cannot represent that; keep its tools unavailable for this plan.
    if(timingPlan||draftTiming)for(const key of ['remove-point','apply-time','add-point','apply-pasted-sync','undo','redo'])get(key).disabled=true;
    get('add-point').textContent=targetIndex()>=0?'Update sync point':'Add sync point';
    const movable=movementRange(selected)!==null;
    const movingLabel={all:'all sync points',section:'selected section',stretch:'first point of stretch section',point:'selected sync point'}[get('move-scope').value];
    for(const [key,direction] of [['nudge-left','earlier'],['nudge-right','later']]) {
      get(key).disabled=Boolean(timingPlan||draftTiming) || !movable || !ready;
      get(key).setAttribute('aria-label',`Move ${movingLabel} 50 milliseconds ${direction}`);
    }
    for(const key of ['move-scope','section-first','section-last','measure','beat','point-time'])get(key).disabled=Boolean(timingPlan||draftTiming) || !ready;
    updateSaveStatus();
    get('save-profile').textContent=profileId?'Save changes':'Save profile';
    get('seek').disabled=!player || busy;
    get('load-embedded').disabled=!host.embeddedMedia();
    for(const key of ['source-kind','choose-file','load-link','load-embedded','profile-select'])get(key).disabled=busy || dragging || (key==='load-embedded' && !host.embeddedMedia());
    get('pip').disabled=!player || source?.kind==='youtube' || !document.pictureInPictureEnabled || !get('video').videoWidth;
    const floatingReason=source?.kind==='youtube'?'YouTube floating video uses browser controls, if available. Our Float button supports local video and direct video URLs.':
      !document.pictureInPictureEnabled?'This browser does not provide floating video.':!get('video').videoWidth?'Choose a video recording to enable floating video.':'';
    get('pip').title=floatingReason || 'Open this video in a floating browser window';
    get('float-status').hidden=!floatingReason || source?.kind!=='youtube';get('float-status').textContent=floatingReason;
    get('float-help').textContent=floatingReason || 'Float video opens a separate browser window while synchronization continues.';
    document.body.classList.toggle('media-preview',AppState.media.preview);
    syncRecordingRegion();
  }
  function recordingSkipTarget() {
    if(!player || !player.backingTrackDuration || audition || recordingError || AppState.media.returning)return null;
    const time=player.currentTime;
    let next=null;
    if(AppState.media.preview && timingPlan) {
      next=nextMusicStart(timingPlan.visits,time);
      if(next===null) {
        // Keep the existing skip-to-end action during a labeled final break.
        const interval=planPositionAtTime(timingPlan,time)?.interval;
        if(interval && !interval.boundary.before)return {ms:interval.endMs,label:interval.kind==='unmatched-source-rest'?'Skip break':'Skip explanation'};
      }
    } else if(draftTiming && AppState.media.editing) {
      next=nextMusicStart(draftEditor.musicRanges,time);
    } else if(AppState.media.preview) {
      const range=recordingScoreRange(points,AppState.playbackTimeline,player.backingTrackDuration);
      if(range && time<range.start)next=range.start;
    }
    return next!==null && next<=player.backingTrackDuration ? {ms:next,label:'Skip to music'} : null;
  }
  let shadedRanges=null,shadedDuration=0;
  function syncRecordingRegion() {
    const duration=player?.backingTrackDuration,range=timingPlan?{start:timingPlan.startMs,end:timingPlan.endMs}:recordingScoreRange(points,AppState.playbackTimeline,duration);
    const position=timingPlan && player?planPositionAtTime(timingPlan,player.currentTime):null;
    const region=range && AppState.media.preview?position?.kind??recordingRegion(points,AppState.playbackTimeline,player.currentTime):'music';
    const interval=position?.interval,isBreak=region==='explanation'||region==='unmatched-source-rest';
    const target=recordingSkipTarget();
    for(const button of [skipExplanation,playerSkip]){
      button.disabled=busy || !target;
      const label=target?.label??'Skip to music';
      if(button.textContent!==label)button.textContent=label;
    }
    if(playerSkip.hidden!==!target){playerSkip.hidden=!target;placeRecordingTimeline();}
    get('listening-notice').hidden=Boolean(recordingError);
    get('listening-notice').textContent=reviewedPlayback?(reviewedPlayback.musicalVisits.length?'Reviewed playback · Grading off':'Recording only · No mapped measures or grading'):draftTiming?(showEditor?'Draft timing needs review · Recording grading paused.':'Synthesized practice · Open Edit sync to review the recording.'):AppState.media.editing?'Preview only · Grading and loops paused. Choose Finish editing to practice.':
      AppState.mode==='wait'?'Use main Play/Pause and Tempo. Wait mode keeps playback silent.':
      isBreak?`${intervalLabel(interval)} · No grading`:
      region==='unmapped'?'Unmapped recording passage · No grading':region==='before'?'Before synced music · No grading':region==='after'?'After synced music · No grading':'Use main Play/Pause and Tempo.';
    const seek=get('seek');
    const ranges=draftTiming?draftEditor.musicRanges:showEditor && suggestions.musicRanges || timingPlan?.visits;
    if(ranges && duration>0){
      if(ranges!==shadedRanges || duration!==shadedDuration){
        const bands=[],gap='#a7adb8',music='#88bdec';
        let cursor=0;
        for(const v of [...ranges].sort((a,b)=>a.startMs-b.startMs)){
          const start=Math.max(0,v.startMs),end=Math.min(duration,v.endMs);
          if(end<=cursor || end<=start)continue;
          if(start>cursor)bands.push(`${gap} ${cursor/duration*100}% ${start/duration*100}%`);
          bands.push(`${music} ${Math.max(start,cursor)/duration*100}% ${end/duration*100}%`);cursor=end;
        }
        if(cursor<duration)bands.push(`${gap} ${cursor/duration*100}% 100%`);
        seek.style.background=`linear-gradient(to right, ${bands.join(', ')})`;
        seek.title='Blue covers timed music. Gray covers unmapped recording time.';
        shadedRanges=ranges;shadedDuration=duration;
      }
      return;
    }
    shadedRanges=null;
    if(range && duration>0) {
      const start=range.start/duration*100,end=range.end/duration*100;
      seek.style.background=`linear-gradient(to right, var(--media-outside-color, #a7adb8) 0% ${start}%, var(--media-music-color, #dce8f7) ${start}% ${end}%, var(--media-outside-color, #a7adb8) ${end}% 100%)`;
      seek.title='Shaded sections have no grading. They remain seekable.';
    } else {seek.style.background='';seek.title='';}
  }
  function sourceControls() {
    const kind=get('source-kind').value;
    get('local-controls').hidden=kind!=='local';get('link-controls').hidden=!['url','youtube'].includes(kind);get('embedded-controls').hidden=kind!=='embedded';
  }
  function disposal() {
    setRecordingClock(AppState.media,null);
    sourceError='';
    if(get('replace').open)get('replace').close('cancel');
    if(get('reset-dialog').open)get('reset-dialog').close('cancel');
    dirty=false;
    alternateAlignment=null;
    stopPointRefinement();
    stopAudition();
    acceptedAudioDraft=null;
    suggestions.reset();
    cancelDrag?.();
    timelineBar.hidden=true;
    showRecordingInfo(false);
    pendingReview='';reviewedPlayback=null;draftTiming=null;draftEditor.clear();
    player?.destroy();recordingError=null;reloadInProgress=false;buffering=false;player=null;source=null;localFile=null;peaks=[];timingPlan=null;
    resetMovement();
    get('point-time').value='0.000';renderTarget(0);seekGeneration++;
    get('sync-json').value='';get('paste-status').textContent='';get('paste-sync').open=false;fitButton.hidden=true;
    waveformController?.abort();waveformController=null;
    waveformGeneration++;waveformBusy=false;waveformHint='Waveform unavailable';
    if(blobUrl)URL.revokeObjectURL(blobUrl);blobUrl=null;
    get('youtube').replaceChildren();get('youtube').hidden=true;get('video').hidden=false;
  }
  async function returnToPractice() {
    stopDraftPreview();
    if(!AppState.media.preview)return;
    host.endMediaPlayback();
    const deadline=performance.now()+10000;
    while(AppState.media.preview && performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,30));
    if(AppState.media.preview)throw new Error('Practice player is still loading. Wait before changing recordings.');
    afterPractice();sync();
  }
  async function loadRecording(nextSource,file=null,{deferSelection=false,handle=null,linkedProfile=null}={}) {
    if(!AppState.playbackTimeline)throw new Error('Load a score and wait for its player first.');
    const token=++generation;busy=true;sync();
    try {
      await returnToPractice();if(token!==generation)return;
      disposal();source=nextSource;localFile=file;recordingHandle=handle;get('recording-label').textContent=source.label;
      get('source-kind').value=source.kind;sourceControls();
      if(source.kind==='url' || source.kind==='youtube')get('url').value=source.url || 'https://www.youtube.com/watch?v='+source.videoId;
      get('profile-name').value=source.label;message('Loading recording…');
      const events={isCurrent:()=>token===generation,onState(state){
        if(token!==generation || reloadInProgress || recordingError)return;
        if(audition)return;
        if(draftTiming){if(draftPreviewEnd===null)player?.pause();return;}
        if(!AppState.media.preview) {player?.pause();return;}
        buffering=state==='buffering';
        if(state==='ratechange') {if(player && player.playbackRate!==AppState.playbackSpeed)host.setSpeed(player.playbackRate);sync();return;}
        if(state==='playing' && AppState.mode==='wait' && !AppState.media.editing){player.pause();return;}
        // Provider notifications report state; only explicit controls start playback.
        if(state==='playing' && !AppState.isPlaying){player.pause();return;}
        // Buffering must not pause the media element: that aborts its pending play.
        if(['ended','paused'].includes(state))host.pauseMediaPlayback({ended:state==='ended'});
        sync();
      },onError(error){if(token!==generation)return;recordingError=error;stopDraftPreview();host.pauseMediaPlayback();player?.pause();message('');sync();}};
      if(source.kind==='youtube') {
        get('video').hidden=true;get('youtube').hidden=false;
        const created=await youtubeMediaPlayer(get('youtube'),source.videoId,events);
        if(token!==generation){created.destroy();return;}player=created;
      } else {
        let url=source.url;
        if(file){blobUrl=URL.createObjectURL(file);url=blobUrl;}
        if(source.kind==='embedded'){const embedded=host.embeddedMedia();if(!embedded)throw new Error('This score has no embedded backing recording.');blobUrl=URL.createObjectURL(new Blob([embedded.bytes]));url=blobUrl;}
        const audioOnly=source.kind==='embedded' || file?.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac)(?:[?#]|$)/i.test(file?.name || url || '');
        player=htmlMediaPlayer(get(audioOnly?'audio':'video'),url,events);
        get('video').hidden=audioOnly;
      }
      await player.ready;if(token!==generation)return;
      setRecordingClock(AppState.media,player);
      player.masterVolume=AppState.audio.mediaPercent/100;
      if(!(player.backingTrackDuration>0))throw new Error('Choose a recording with a known duration.');
      if(linkedProfile && Math.abs(linkedProfile.durationMs-player.backingTrackDuration)>250)
        throw new Error('This recording has a different duration. Choose the same performance to restore its sync points.');
      get('player-panel').classList.toggle('audio-only',source.kind!=='youtube' && (get('video').hidden || !get('video').videoWidth));
      // File names and timestamps can change when moving a backup. Use actual
      // content before matching, limited to plausible saved candidates.
      if(!deferSelection && file && !source.contentId && profiles.some(p=>currentEdition(p) &&
          p.source.kind==='local' && p.source.size===file.size && p.source.contentId)){
        const contentId=await recordingContentId(file);
        if(token!==generation)return;
        source.contentId=contentId;
      }
      const matched=deferSelection?null:linkedProfile || matchMediaProfile(profiles.filter(currentEdition),scoreHash,source,pendingProfile);
      const restored=matched && await checkSavedProfile(matched);
      if(token!==generation)return;
      pendingReview=restored?.review || '';
      timingPlan=restored?.plan??null;
      points=timingPlan || deferSelection?[]:matched?restored.points:
        source.kind==='embedded' && host.embeddedMedia().points.length>=2?validatePoints(host.embeddedMedia().points,AppState.playbackTimeline,player.backingTrackDuration):tempoAlignedPoints(AppState.playbackTimeline,player.backingTrackDuration);
      const relinked=Boolean(!linkedProfile && matched && pendingProfile?.id===matched.id && source.kind==='local' && !sourceMatches(matched.source,source));
      // Keep an unverified original available. Saving a reviewed version creates a separate profile.
      profileId=pendingReview?'':matched?.id || '';get('profile-name').value=matched?.name || source.label;
      if(matched)layout=matched.layout;
      pendingProfile=null;selected=-1;undo=[];redo=[];dirty=Boolean(relinked);
      renderExplanationSummary();
      get('seek').max=String(player.backingTrackDuration/1000);
      renderPoints();await refreshProfiles();if(token!==generation)return;renderLayout();
      closeMenu();
      // Complete loading before selecting through the existing native host path.
      try {if(!deferSelection)await selectRecording({loading:true});}
      catch(error) {message(`Recording loaded, but playback selection failed: ${error.message} Choose Recording to retry.`);return;}
      if(token!==generation)return;
      showMissing(null);
      message(pendingReview?'Check this alignment before practicing. The original profile is unchanged.':matched?'Saved alignment restored.':'Recording selected. Press Preview to listen; choose a measure and recording time, then add/update its sync point.');
      if(localFile)buildWaveform();

    } catch(error) {if(token===generation){disposal();message(error.message);renderLayout();throw error;}}
    finally {if(token===generation){busy=false;sync();}}
  }
  async function startRecording(nextPoints,plan) {
    const selectedPlayer=player,token=generation;
    beforeListen();
    if(token!==generation || selectedPlayer!==player)return;
    if(!host.beginMediaPlayback(selectedPlayer,nextPoints,{timingPlan:plan}))throw new Error('Wait for the score player to become ready.');
    const deadline=performance.now()+5000;
    while(!AppState.playerReady && performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,20));
    if(token!==generation || selectedPlayer!==player)return;
    if(!AppState.playerReady)throw new Error('The sync player is still preparing. Try Listen again.');
  }
  async function selectRecording({loading=false}={}) {
    if(recordingError){message(recordingError.message);sync();return;}
    if(draftTiming && !timingPlan)throw new Error('Review Draft timing first.');
    if(!player || (busy && !loading))return;
    const token=generation;
    if(!AppState.media.preview) {
      if(pendingReview){showEditor=true;renderLayout();}
      await startRecording(points,timingPlan);
      if(token!==generation)return;
    }
    if(!AppState.media.preview || AppState.media.returning)return;
    message(AppState.media.editing?'Editing sync · Scoring paused. Use main Play/Pause; click the timeline to seek.':AppState.mode==='wait'?'Recording selected. Wait stays silent and seeks the video as you solve each target.':'Recording selected. Main Play/Pause and Tempo control it; Realtime grading remains active.');sync();
  }
  function openEditor() {showEditor=true;renderLayout();persistLayout();closeMenu();
    if(!player && !busy)document.querySelector('[data-launch-panel="media-popup"]').click();
    else (timingPlan?explanationSelect:get('add-point')).focus();
  }
  function compileSavedPlan(profile) {
    return compileTimingPlan(profile.timingPlan,{allowReviewed:true,timeline:AppState.playbackTimeline,scoreSha256:scoreHash,
      recordingId:profile.timingPlan.recordingId,durationMs:player.backingTrackDuration});
  }
  async function checkSavedProfile(profile) {
    const token=generation,timeline=AppState.playbackTimeline,durationMs=player.backingTrackDuration;
    const plan=profile.timingPlan?compileSavedPlan(profile):null;
    const savedPoints=plan?[]:validatePoints(profile.points,timeline,durationMs);
    if(localFile && profile.source.contentId && !source.contentId){
      const contentId=await recordingContentId(localFile);
      if(token!==generation)throw new Error('The recording changed during verification.');
      source.contentId=contentId;
    }
    const review=await profileReview(profile,{source,durationMs,timeline,scoreHash,reviewCuts:plan?.reviewCuts});
    if(token!==generation || lessonTimelineKey(timeline)!==lessonTimelineKey(AppState.playbackTimeline))
      throw new Error('The score or recording changed during verification.');
    // A verified profile already includes the exact checked cuts. If the
    // score or any cut changes, ask for a fresh listen before grading.
    return {plan,points:savedPoints,review:review?[review,holdReview(plan)].filter(Boolean).join(' '):''};
  }
  function renderExplanationSummary() {
    explanationSelect.replaceChildren();explanationSummary.textContent='';if(!timingPlan)return;
    const omitted=timingPlan.plan.repeatResolution.omittedOriginalVisits.length,rests=timingPlan.intervals.filter(interval=>interval.kind==='unmatched-source-rest').length,silent=timingPlan.plan.scoreOmissions?.length??0;
    explanationSummary.textContent=`${timingPlan.explanations.length} explanation breaks${rests?` · ${rests} unscored breaks`:''}. ${omitted?`${omitted} extra repeat visits are skipped in this recording. `:''}${silent?`${silent} verified silent measure visits are skipped in this recording. `:''}Original score unchanged. This imported timing is read-only; import a revised lesson to change it.`;
    if(audioPlan(timingPlan.plan))explanationSummary.textContent='Use Edit timed measures to adjust individual matches. For an uninterrupted performance, Fill gaps with standard sync points estimates the timing between matches.';
    explanationSelect.setAttribute('aria-label',rests?'Recording break to listen to':'Explanation to listen to');
    for(const interval of timingPlan.intervals)explanationSelect.append(new Option(`${clock(interval.startMs)} — ${intervalLabel(interval)}`,interval.id));
  }
  function edit(next,{preservePlayback=false}={}) {
    if(draftTiming)throw new Error('Use the Draft timing editor to preserve the original evidence.');
    if(timingPlan)throw new Error('Import a revised lesson to change this timing plan.');
    if(cancelDrag){cancelDrag();renderPoints();sync();}
    const checked=validatePoints(next,AppState.playbackTimeline,player?.backingTrackDuration);
    if(checked.length<2)throw new Error('Keep at least a start and end point.');
    if(JSON.stringify(checked)===JSON.stringify(points))return;
    host.applyMediaSyncPoints(checked,{preservePlayback});
    undo.push(structuredClone(points));if(undo.length>100)undo.shift();redo=[];
    points=checked;dirty=true;renderPoints();sync();message('Alignment edited. Save profile to keep these changes.');
  }
  function stopPointRefinement(text='') {
    pointRefinement?.controller.abort();pointRefinement=null;
    if(!comparePanel.hidden)stopAudition();
    comparePanel.hidden=true;comparePanel.replaceChildren();compareBox.disabled=false;
    refineButton.textContent='Refine between points';refineHint.textContent=text;
  }
  refineButton.addEventListener('click',()=>{
    if(pointRefinement){stopPointRefinement();return;}
    if(!canCompare)checkComparison();
    pointRefinement={points,track:AppState.practiceTrackId,first:null,running:false,controller:new AbortController()};
    refineButton.textContent='Cancel refinement';refineHint.textContent='Click the first blue point.';
  });
  async function pickRefinementPoint(index){
    const task=pointRefinement;
    if(!task || task.running)return;
    if(task.first===null){
      task.first=index;selectPoint(index,{preserveTime:true});
      refineHint.textContent='Click the end blue point. Leave at least one point between them.';return;
    }
    if(index<=task.first+1){
      refineHint.textContent='Choose a later blue point with at least one point between the two.';return;
    }
    task.running=true;
    refineHint.textContent='Matching the points between your pins…';
    const first=task.first,original=task.points,timeline=AppState.playbackTimeline;
    try {
      const edges=original.slice(first,index+1).map(p=>tickToTimeMs(timeline,pointTick(p,timeline))/1000);
      const compare=canCompare && compareBox.checked;
      compareBox.disabled=true;
      const current=original.slice(first,index+1).map(p=>p.millisecondOffset/1000);
      const result=await suggestions.refineStandard(edges,current[0],current.at(-1),task.controller.signal,
        compare?comparePassage:null);
      if(pointRefinement!==task || points!==original)return;
      function commit(offsets){
        if(pointRefinement!==task || points!==original)return;
        const next=original.map((p,i)=>i>first && i<index && offsets[i-first]!==current[i-first]
          ?{...p,millisecondOffset:Math.round(offsets[i-first]*1000)}:p);
        const count=next.filter((p,i)=>p.millisecondOffset!==original[i].millisecondOffset).length;
        if(count)edit(next);
        stopPointRefinement(count?`Refined ${count} interior ${count===1?'point':'points'}. Undo restores the previous timing.`:
          compare?'Kept the current timing.':'The interior points already match.');
      }
      if(!compare){commit(result);return;}
      const names=['Trainer','Trackswitch'],methods=[],errors=[];
      result.forEach((r,i)=>{
        if(r.status==='fulfilled')methods.push({name:names[i],points:r.value});
        else errors.push(names[i]+' unavailable. '+(r.reason?.message||'Try again.'));
      });
      if(!methods.length){stopPointRefinement(errors.join(' '));return;}
      refineHint.textContent=[...errors,'Listen and choose which timing to keep.'].join(' ');
      showComparison(comparePanel,{current,methods,
        label:i=>get('point-list').children[first+i].textContent.split(' → ')[0],
        hear(i,start,next){
          const p=original[first+i];
          const tick=pointTick(p,timeline),m=timeline.measures.findIndex(m=>m.startTick<=tick && tick<m.endTick);
          const measure=timeline.measures[m],scoreStart=(tick-measure.startTick)/(measure.endTick-measure.startTick);
          const ticks=pointTick(original[first+i+1],timeline)-tick;
          const duration=Math.min(2,next-start,(next-start)*(measure.endTick-tick)/ticks);
          const scoreEnd=scoreStart+duration/(next-start)*ticks/(measure.endTick-measure.startTick);
          previewTake({start,end:start+duration,scoreStart,scoreEnd},m);
        },
        apply(offsets){try{commit(offsets);}catch(error){refineHint.textContent=error.message;}}
      });
    }catch(error){
      if(pointRefinement===task)stopPointRefinement(error.message);
    }
  }
  function resetMovement() {
    get('move-scope').value='point';sectionFirst=sectionLast=0;movementPositions='';
  }
  function movementRange(index) {
    if(timingPlan || draftTiming)return null;
    if(index<0 || index>=points.length)return null;
    const scope=get('move-scope').value;
    if(scope==='all')return [0,points.length-1];
    if(scope==='stretch')return index===sectionFirst && sectionFirst<sectionLast?[sectionFirst,sectionLast]:null;
    if(scope==='section')return index>=sectionFirst && index<=sectionLast?[sectionFirst,sectionLast]:null;
    return [index,index];
  }
  function renderMovement() {
    const positions=JSON.stringify(points.map(({barIndex,barOccurence,barPosition})=>[barIndex,barOccurence,barPosition]));
    // Inserting/removing/replacing score targets invalidates an index-based section.
    if(positions!==movementPositions) {
      resetMovement();movementPositions=positions;
      for(const key of ['section-first','section-last']) {
        get(key).replaceChildren();
        points.forEach((point,index)=>{
          const label=syncPointLabel(point,AppState.score,AppState.playbackTimeline);
          get(key).append(new Option(`${index+1}: ${label==='Start' || label==='End'?label:'Measure '+label}`,String(index)));
        });
      }
    }
    const scope=get('move-scope').value;
    get('section-first-label').hidden=get('section-last-label').hidden=scope!=='section' && scope!=='stretch';
    get('section-first').value=String(sectionFirst);get('section-last').value=String(sectionLast);
    get('move-help').textContent=scope==='point'?'Drag a saved point or use the nudge arrows.':
      scope==='all'?'Drag any saved point or nudge to shift all points together. Stops at the recording edges.':
      scope==='stretch'?'Drag or nudge the first point. The last stays fixed and the points between adjust proportionally.':
      'Drag a point in this section or nudge. Both endpoint points move; points outside stay fixed.';
  }
  function isMovingPoint(index) {
    const scope=get('move-scope').value;
    return scope==='all' || (scope==='section' && index>=sectionFirst && index<=sectionLast) ||
      (scope==='stretch' && index>=sectionFirst && index<sectionLast);
  }
  function movementMessage(delta,requested) {
    if(Math.abs(delta-requested)<0.001)return;
    message(delta===0?'Cannot move farther: a neighboring point or recording edge is in the way. Move one point to adjust the boundary.':
      'Move stopped at a neighboring point or recording edge. Save profile to keep changes.');
  }
  function formPoint() {
    const measure=AppState.playbackTimeline?.measures[Number(get('measure').value)];
    if(!measure)throw new Error('Choose a score measure.');
    const beats=AppState.score.masterBars[measure.measureNumber-1].timeSignatureNumerator;
    const beat=Number(get('beat').value),time=Number(get('point-time').value);
    if(!get('beat').value || !get('point-time').value || beat<1 || beat>beats+1)throw new Error(`Beat position must be between 1 and ${beats+1} (bar end).`);
    return {barIndex:measure.measureNumber-1,barOccurence:measure.occurrence-1,barPosition:(beat-1)/beats,millisecondOffset:time*1000};
  }
  function targetIndex() {
    const measure=AppState.playbackTimeline?.measures[Number(get('measure').value)];
    if(!measure)return -1;
    const beats=AppState.score.masterBars[measure.measureNumber-1].timeSignatureNumerator;
    return anchorIndex(points,{barIndex:measure.measureNumber-1,barOccurence:measure.occurrence-1,barPosition:(Number(get('beat').value)-1)/beats},AppState.playbackTimeline);
  }
  function selectTime(time) {
    get('point-time').value=(time/1000).toFixed(3);renderSelectedTime();renderTarget();
  }
  function renderSelectedTime() {
    const marker=get('timeline').querySelector('.media-time-selection');
    if(!marker)return;
    const time=Number(get('point-time').value)*1000,duration=player?.backingTrackDuration || 0;
    const valid=Boolean(duration>0 && get('point-time').value && Number.isFinite(time) && time>=0 && time<=duration);
    marker.style.display=valid?'':'none';
    if(valid){marker.setAttribute('transform',`translate(${time/duration*1000} 0)`);marker.setAttribute('aria-label',`Selected recording time ${clock(time)}`);}
  }
  function selectPoint(index,{preserveTime=false}={}) {
    selected=index;const point=points[index];if(!point)return;
    const measureIndex=AppState.playbackTimeline.measures.findIndex(m=>m.measureNumber===point.barIndex+1 && m.occurrence===point.barOccurence+1);
    get('measure').value=String(measureIndex);
    get('beat').value=String(1+point.barPosition*AppState.score.masterBars[point.barIndex].timeSignatureNumerator);
    if(!preserveTime)selectTime(point.millisecondOffset);
    renderPoints();sync();
    if(preserveTime)host.revealMediaScoreTarget(point);
  }
  function chooseGuide(measureIndex,beat,{reveal=true}={}) {
    const targetMeasure=AppState.playbackTimeline.measures[measureIndex],beats=AppState.score.masterBars[targetMeasure.measureNumber-1].timeSignatureNumerator;
    if(!Number.isFinite(beat) || beat<1 || beat>beats+1)throw new Error(`Beat position must be between 1 and ${beats+1} (bar end).`);
    get('measure').value=String(measureIndex);get('beat').value=String(beat);
    selected=targetIndex();
    // Selection keeps the clicked guide alive until its pointer event completes.
    get('timeline').querySelectorAll('[data-guide]').forEach(node=>{
      const active=Number(node.dataset.guide)===measureIndex && Number(node.dataset.beat)===beat;
      node.classList.toggle('is-selected',active);node.querySelector('line').setAttribute('y2',active?31:84);
    });
    get('timeline').querySelectorAll('[data-point]').forEach(node=>node.classList.toggle('is-selected',Number(node.dataset.point)===selected));
    layoutTimelineLabels(get('timeline'));
    renderTarget();
    sync();
    const measure=AppState.playbackTimeline.measures[measureIndex];
    if(reveal)host.revealMediaScoreTarget({barIndex:measure.measureNumber-1,barPosition:(beat-1)/AppState.score.masterBars[measure.measureNumber-1].timeSignatureNumerator});
  }
  function renderTarget(time=player?.currentTime || 0) {
    get('playhead-time').textContent=(time/1000).toFixed(3);
  }
  function seekSelectedTarget() {
    const measure=AppState.playbackTimeline.measures[Number(get('measure').value)];
    const beats=AppState.score.masterBars[measure.measureNumber-1].timeSignatureNumerator;
    const tick=measure.startTick+(measure.endTick-measure.startTick)*(Number(get('beat').value)-1)/beats;
    return seekRecording(mediaTimeAtTick(points,AppState.playbackTimeline,tick),{preserveTime:true});
  }
  async function seekRecording(time,{resume=false,preserveTime=false}={}) {
    const token=++seekGeneration,sourceToken=generation;
    if(recordingError || reloadInProgress)return;
    await selectRecording();
    if(token!==seekGeneration || sourceToken!==generation || !AppState.media.preview || AppState.media.returning)return;
    host.seekMediaTime(time);if(!preserveTime)selectTime(time);renderTarget(time);sync();
    if(resume && AppState.media.editing && !AppState.isPlaying)host.toggleMediaPlayback();
  }
  function applyForm() {
    const point=formPoint(),existing=anchorIndex(points,point,AppState.playbackTimeline);
    host.pauseMediaPlayback();player?.pause();
    const next=structuredClone(points);
    if(existing>=0)next[existing]=point;
    else next.push(point);
    try{edit(next);}catch(error){if(error.message.includes('move forward'))throw new Error('This time crosses a neighboring point. Choose a time between the previous and next points.');throw error;}
    selectPoint(anchorIndex(points,point,AppState.playbackTimeline));
    message(`Point ${existing>=0?'updated':'added'}: measure ${printedMeasure(AppState.score,point.barIndex+1)}${point.barOccurence?`, repeat ${point.barOccurence+1}`:''} at ${clock(point.millisecondOffset)}. Drag it to fine tune; Save profile keeps your edits.`);
  }
  function addPoint() {
    if(!player)return;
    applyForm();
  }
  function nudge(delta) {
    if(selected<0 || !player)return;
    const range=movementRange(selected);if(!range)return;
    const index=selected,wasPlaying=AppState.isPlaying,token=generation;
    const {shift,points:next}=moveAnchors(points,...range,delta,player.backingTrackDuration,get('move-scope').value==='stretch');
    if(!shift){movementMessage(shift,delta);return;}
    edit(next,{preservePlayback:true});selectPoint(index);
    return seekRecording(next[index].millisecondOffset,{resume:wasPlaying}).then(()=>{if(token===generation)movementMessage(shift,delta);});
  }
  async function buildWaveform() {
    if(!localFile || waveformBusy)return;
    const token=generation,waveToken=++waveformGeneration,file=localFile;
    waveformController=new AbortController();
    waveformBusy=true;sync();renderWaveform();
    try {
      const durationMs=player.backingTrackDuration;
      const result=await waveformPeaks(file,Math.min(900000,Math.max(1800,Math.ceil(durationMs))),durationMs/1000,waveformController.signal);
      if(token===generation && waveToken===waveformGeneration){peaks=result;renderPoints();}
    } catch(error) {if(token===generation && waveToken===waveformGeneration)waveformHint='Waveform unavailable · Retry in Load / options';}
    finally {if(token===generation && waveToken===waveformGeneration){waveformBusy=false;sync();renderWaveform();}}
  }
  function changeZoom(next) {
    const scroll=get('timeline').parentElement,width=scroll.clientWidth;
    const ratio=selected>=0?points[selected].millisecondOffset/(player?.backingTrackDuration || 1):(player?.currentTime || 0)/(player?.backingTrackDuration || 1);
    const nextZoom=Math.max(1,Math.min(256,next));
    const left=zoomWindow(zoom,nextZoom,scroll.scrollLeft,width,(12+ratio*1000)/1024);
    zoom=nextZoom;timelineSpacer.style.width=(zoom*100)+'%';scroll.scrollLeft=left;renderPoints();
  }
  function timelineRect() {
    const scroll=get('timeline').parentElement,rect=scroll.getBoundingClientRect();
    return {left:rect.left-scroll.scrollLeft,width:scroll.clientWidth*zoom};
  }
  function renderWaveform() {
    const timeline=get('timeline');timeline.querySelectorAll('.media-wave,.media-wave-fallback').forEach(node=>node.remove());
    const scroll=timeline.parentElement,width=scroll.clientWidth*zoom;
    if(!width)return;
    if(!peaks.length) {
      if(!player)return;
      const unit=1024/width,center=(scroll.scrollLeft+scroll.clientWidth/2)*unit-12;
      const label=waveformBusy?'Building waveform…':waveformHint;
      const fallback=svg('g',{class:'media-wave-fallback'});
      fallback.append(svg('line',{x1:0,x2:1000,y1:55,y2:55}),svg('line',{x1:0,x2:1000,y1:32,y2:32}),svg('rect',{x:center-Math.min(scroll.clientWidth-8,340)*unit/2,y:61,width:Math.min(scroll.clientWidth-8,340)*unit,height:18}),svg('text',{id:'media-waveform-status',transform:`translate(${center} 74) scale(${unit} 1)`,'text-anchor':'middle','font-size':12},label));
      timeline.insertBefore(fallback,timeline.querySelector('.media-time-selection,.media-playhead'));return;
    }
    const start=Math.max(0,(scroll.scrollLeft/width*1024-12)/1000);
    const end=Math.min(1,((scroll.scrollLeft+scroll.clientWidth)/width*1024-12)/1000);
    const samples=visibleWaveform(peaks,start,end,Math.max(1,Math.ceil(scroll.clientWidth)));
    const wave=svg('path',{d:samples.map((peak,i)=>`M${(start+(end-start)*i/samples.length)*1000},${55-peak*22}v${peak*44}`).join(' '),class:'media-wave',fill:'none'});
    wave.append(svg('title',{id:'media-waveform-status'},'Waveform ready'));timeline.prepend(wave);
  }
  function layoutTimelineLabels(timeline) {
    const bounds=timeline.getBoundingClientRect(),occupied=[];
    for(const label of timeline.querySelectorAll(':scope > text'))if(label.getBoundingClientRect().right>bounds.right)label.setAttribute('text-anchor','end');
    // Reserve space for the selected measure/pass first. Only the text is suppressed.
    const markers=timeline.querySelectorAll('.media-guide,.media-marker');
    const groups=[[],[],[],[]];
    for(const marker of markers){
      const text=marker.querySelector('text'),selected=marker.classList.contains('is-selected');
      if(!selected && marker.classList.contains('is-compact')){text.style.visibility='hidden';continue;}
      const priority=selected?0:marker.hasAttribute('data-point')?1:marker.dataset.beat==='1'?2:3;
      groups[priority].push(text);
    }
    for(const label of groups.flat()){
      label.setAttribute('text-anchor','start');label.setAttribute('x','4');
      let box=label.getBoundingClientRect();
      if(box.right>bounds.right){label.setAttribute('text-anchor','end');label.setAttribute('x','-4');box=label.getBoundingClientRect();}
      const crowded=occupied.some(other=>box.left<other.right+20 && box.right>other.left-20);
      label.style.visibility=crowded?'hidden':'visible';
      if(!crowded)occupied.push(box);
    }
  }
  function renderPoints(viewportOnly=false) {
    if(dragging)return;
    if(selected>=points.length)selected=-1;
    if(!viewportOnly)renderMovement();
    const timeline=get('timeline'),duration=player?.backingTrackDuration || 1;
    const scroll=timeline.parentElement,width=scroll.clientWidth*zoom;
    if(!width)return;
    timelineSpacer.style.width=(zoom*100)+'%';
    const left=-12+scroll.scrollLeft/width*1024,span=1024/zoom;
    timeline.setAttribute('viewBox',`${left} 0 ${span} 100`);
    timeline.replaceChildren();get('timeline-zoom').textContent=`${Math.round(zoom*100)}%`;
    timeline.append(svg('line',{class:'media-lane-divider',x1:-12,x2:1012,y1:32,y2:32,'pointer-events':'none'}));
    const unit=1024/width;
    const range=timingPlan?{start:timingPlan.startMs,end:timingPlan.endMs}:recordingScoreRange(points,AppState.playbackTimeline,duration);
    if(range)for(const [start,end,label] of [[0,range.start,'Before synced music'],[range.end,duration,'After synced music'],
      ...(timingPlan?.intervals??[]).map(e=>[e.startMs,e.endMs,intervalLabel(e)])]) {
      if(end<=start)continue;
      const x=start/duration*1000,w=(end-start)/duration*1000;
      const shade=svg('rect',{class:'media-outside-score',x,y:33,width:w,height:51,'pointer-events':'none'});
      shade.append(svg('title',{},label));timeline.append(shade);
      if(w>110*unit)timeline.append(svg('text',{class:'media-outside-label',transform:`translate(${x+4*unit} 47) scale(${unit} 1)`,'font-size':11,'pointer-events':'none'},label));
    }
    for(const tick of timelineRuler(duration,width,scroll.scrollLeft,scroll.clientWidth).ticks) {
      const x=tick.time/duration*1000;
      timeline.append(svg('line',{class:'media-ruler-tick',x1:x,x2:x,y1:79,y2:84}),svg('text',{class:'media-ruler-label',transform:`translate(${x} 96) scale(${unit} 1)`,'font-size':12,'text-anchor':x-left<40*unit?'start':left+span-x<40*unit?'end':'middle'},tick.label));
    }
    if(!viewportOnly)projectedGuides=timingPlan?timingPlan.visits.flatMap(visit=>visit.anchors.map(anchor=>({
      anchor:-1,measureIndex:visit.originalVisit-1,barIndex:visit.scoreMeasure-1,barOccurence:visit.occurrence-1,
      beat:1+(anchor.tick-visit.startTick)/(visit.endTick-visit.startTick)*AppState.score.masterBars[visit.scoreMeasure-1].timeSignatureNumerator,
      millisecondOffset:anchor.timeMs,
    }))):
      timelineGuides(AppState.score,AppState.playbackTimeline,points,{measureIndex:Number(get('measure').value),beat:Number(get('beat').value)});
    // Measure local beat spacing in screen pixels, including at the current zoom.
    const beatSpacing=new Map();
    for(let i=1;i<projectedGuides.length;i++){
      const a=projectedGuides[i-1],b=projectedGuides[i];
      if(a.measureIndex===b.measureIndex && b.beat>a.beat)beatSpacing.set(a.measureIndex,(b.millisecondOffset-a.millisecondOffset)/(b.beat-a.beat)/duration*1000/unit);
    }
    for(const guide of projectedGuides) {
      if(guide.anchor>=0)continue;
      const x=guide.millisecondOffset/duration*1000;
      if(x<left-100*unit || x>left+span+100*unit)continue;
      const active=Number(get('measure').value)===guide.measureIndex && Number(get('beat').value)===guide.beat;
      const marker=svg('g',{class:'media-guide'+(guide.beat!==1 && (beatSpacing.get(guide.measureIndex)??0)<42?' is-compact':'')+(active?' is-selected':''),transform:`translate(${x} 0)`,'data-guide':guide.measureIndex,'data-beat':guide.beat,'data-time':guide.millisecondOffset});
      marker.append(svg('line',{x1:0,x2:0,y1:16,y2:active?31:84,'pointer-events':'none'}),svg('rect',{x:-6*unit,y:0,width:12*unit,height:30,fill:'transparent'}),svg('path',{class:guide.beat===1?'':'media-beat-arrow',d:`M${-7*unit} 2 L${7*unit} 2 L0 16 Z`}));
      const measureLabel=`${printedMeasure(AppState.score,guide.barIndex+1)}${guide.barOccurence?` (${guide.barOccurence+1})`:''}`;
      const label=guide.beat===1?measureLabel:`${measureLabel} · ${Number(guide.beat.toFixed(2))}`;
      marker.append(svg('title',{},`Measure ${measureLabel}, beat ${guide.beat}`),svg('text',{transform:`scale(${unit} 1)`,x:4,y:28,'font-size':12},label));
      timeline.append(marker);
    }
    points.forEach((point,index)=>{
      const x=point.millisecondOffset/duration*1000;
      if(x<left-100*unit || x>left+span+100*unit)return;
      const marker=svg('g',{class:'media-marker'+(selected===index?' is-selected':'')+(isMovingPoint(index)?' is-moving':''),transform:`translate(${x} 0)`,'data-point':index});
      const label=syncPointLabel(point,AppState.score,AppState.playbackTimeline);
      marker.append(svg('title',{},label),svg('line',{x1:0,x2:0,y1:16,y2:31,'pointer-events':'none'}),svg('path',{d:`M${-7*unit} 2 L${7*unit} 2 L0 16 Z`}),svg('text',{transform:`scale(${unit} 1)`,x:4,y:28,'font-size':12},label),svg('rect',{x:-9*unit,y:0,width:18*unit,height:30,fill:'transparent'}));
      timeline.append(marker);
    });
    layoutTimelineLabels(timeline);
    const playX=(player?.currentTime || 0)/duration*1000;
    playhead=svg('line',{class:'media-playhead',x1:playX,x2:playX,y1:33,y2:84});timeline.append(playhead);
    const timeMarker=svg('g',{class:'media-time-selection',role:'img'});
    timeMarker.append(svg('line',{x1:0,x2:0,y1:38,y2:84}),svg('path',{d:`M${-4*unit} 33 L0 38 L${4*unit} 33 Z`}));
    timeline.insertBefore(timeMarker,playhead);renderSelectedTime();
    renderTarget();
    renderWaveform();
    if(viewportOnly)return;
    get('point-list').replaceChildren();points.forEach((point,index)=>{
      const button=document.createElement('button');button.type='button';button.setAttribute('aria-pressed',String(index===selected));
      button.classList.toggle('is-moving',isMovingPoint(index));
      const beat=1+point.barPosition*AppState.score.masterBars[point.barIndex].timeSignatureNumerator;
      const position=pointTick(point,AppState.playbackTimeline)===0?'Start':syncPointLabel(point,AppState.score,AppState.playbackTimeline)==='End'?'End':`Measure ${printedMeasure(AppState.score,point.barIndex+1)}, beat ${Number(beat.toFixed(2))}`;
      button.textContent=`${position}${point.barOccurence?` (repeat ${point.barOccurence+1})`:''} → ${clock(point.millisecondOffset)}`;
      button.title=`Measure ${printedMeasure(AppState.score,point.barIndex+1)}, beat ${Number(beat.toFixed(2))} matches ${clock(point.millisecondOffset)} in the recording. Click to select.`;
      button.addEventListener('click',()=>pointRefinement?pickRefinementPoint(index):selectPoint(index,{preserveTime:true}));get('point-list').append(button);
    });
  }
  const currentEdition=p=>p.scoreHash===scoreHash && p.copyId===AppState.currentScoreFile?.copyId;
  function renderProfiles() {
    get('profile-select').replaceChildren(new Option('New profile',''));
    for(const profile of profiles.filter(currentEdition))get('profile-select').append(new Option(profile.name,profile.id));
    get('profile-select').value=profileId;
    const size=new TextEncoder().encode(JSON.stringify(profiles)).length;
    get('profile-storage').textContent=`${profiles.length} profiles · ${(size/1024).toFixed(1)} KB of settings. Recordings are separate.`;
    const search=get('profile-search').value.trim().toLowerCase();get('profile-list').replaceChildren();
    for(const profile of profiles.filter(p=>`${p.name} ${p.scoreName} ${p.source.label}`.toLowerCase().includes(search))) {
      const row=document.createElement('div');row.className='media-profile-row';
      const label=document.createElement('span');label.textContent=`${profile.name} — ${profile.scoreName} — ${profile.source.label} (${profile.timingPlan?timingPlanIntervals(profile.timingPlan).length+(profile.timingPlan.format===INTERVAL_TIMING_FORMAT?' recording breaks':' explanation breaks'):profile.points.length+' points'})`;
      const remove=document.createElement('button');remove.type='button';remove.textContent='Delete';remove.setAttribute('aria-label',`Delete ${profile.name}`);remove.addEventListener('click',()=>confirmDelete(profile.id));
      const rename=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Rename';
      const name=document.createElement('input');name.value=profile.name;name.maxLength=240;name.setAttribute('aria-label',`New name for ${profile.name}`);
      const save=document.createElement('button');save.type='button';save.textContent='Save name';
      save.addEventListener('click',action(async()=>{if(!name.value.trim())throw new Error('Enter a profile name.');await store.saveProfile({...profile,name:name.value.trim()});if(profileId===profile.id)get('profile-name').value=name.value.trim();await refreshProfiles();message('Profile renamed.');}));
      rename.append(summary,name,save);row.append(label,rename,remove);get('profile-list').append(row);
    }
    sync();
  }
  async function refreshProfiles() {profiles=await store.listProfiles();renderProfiles();}
  function confirmDelete(id) {pendingDelete=id;get('delete-confirm').firstElementChild.textContent=`Delete “${profiles.find(profile=>profile.id===id)?.name || 'this profile'}”? The recording and score will be kept.`;get('delete-confirm').hidden=false;get('delete-cancel').focus();}
  function action(callback) {return ()=>Promise.resolve().then(callback).catch(error=>message(error.message || 'Media action failed.'));}
  explanationSelect.addEventListener('change',sync);
  listenExplanation.addEventListener('click',action(async()=>{
    const interval=timingPlan?.intervals.find(e=>e.id===explanationSelect.value);if(!interval)return;
    openEditor();await seekRecording(interval.startMs,{resume:true});
  }));
  for(const button of [skipExplanation,playerSkip])button.addEventListener('click',action(()=>{
    const target=recordingSkipTarget();
    if(!target || busy)return;
    if(AppState.media.preview)host.seekMediaTime(target.ms,{planTransition:Boolean(timingPlan),skipToMusic:true});
    else player.seekTo(target.ms);
    sync();
  }));
  get('source-kind').addEventListener('change',sourceControls);
  function libraryProfile(link){
    return profiles.find(p=>p.id===link.profileId && currentEdition(p) && sourceMatches(p.source,link.recording)) ||
      matchMediaProfile(profiles.filter(currentEdition),scoreHash,link.recording);
  }
  async function relinkRecording(link,next,file=null,handle=null){
    const token=generation+1;
    await loadRecording(next,file,{handle,linkedProfile:libraryProfile(link)});
    if(token!==generation || !player)return;
    // Relinking in storage also retargets the saved profiles for this score.
    // A changed recording must stay in preview until the owner saves a copy.
    if(pendingReview){
      message('Check the timing, then choose Use checked timing and Save to Library to keep this recording. The saved link and profiles are unchanged.');
      return;
    }
    await store.updateRecordingLink(link.scoreId,link.recording,next,handle,file,profileId);
    if(token===generation)await refreshProfiles();
  }
  async function attachPicked(file,handle,link){
    const next=localSource(file);
    if(link){
      const saved=link.recording;
      if(file.size!==saved.size)throw new Error('Choose the same recording to restore its sync points.');
      next.contentId=await recordingContentId(file);
      if(link!==missingRecording)return;
      if(saved.contentId && saved.contentId!==next.contentId)throw new Error('This file differs from the saved recording. Choose the same recording to restore its sync points.');
      if(!saved.contentId && !sourceMatches(saved,next) && !window.confirm('Use the saved sync points for this copy of '+saved.fileName+'?'))return;
      return relinkRecording(link,next,file,handle);
    }
    if(await confirmReplacement('change recordings'))await loadRecording(next,file,{handle});
  }
  async function chooseRecording(link=null){
    const score=AppState.currentScoreFile;
    if(window.showOpenFilePicker){
      try{
        const [handle]=await window.showOpenFilePicker({id:'guitar-trainer-recording',types:[{description:'Audio or video',accept:{'audio/*':['.wav','.mp3','.m4a','.aac','.flac','.ogg'],'video/*':['.mp4','.webm','.mov','.m4v']}}]});
        const file=await handle.getFile();
        if(score===AppState.currentScoreFile)await attachPicked(file,handle,link);
        return;
      }catch(error){if(error.name==='AbortError')return;if(error.name!=='SecurityError')throw error;}
    }
    pickerReconnect={score,link};get('file').value='';get('file').click();
  }
  get('choose-file').addEventListener('click',action(()=>chooseRecording()));
  get('file').addEventListener('change',action(async()=>{
    const intent=pickerReconnect;pickerReconnect=null;
    const file=get('file').files[0];
    if(file && (!intent || intent.score===AppState.currentScoreFile))await attachPicked(file,null,intent?.link);
  }));
  async function restoreRecording(link,userClick=false){
    const token=generation;
    await timelineReady();
    if(token!==generation || link.scoreHash!==scoreHash)return;
    const preferred=libraryProfile(link);
    if(link.recording.kind==='local'){
      let file=link.file || null,restored=null;
      try{
        const handle=link.handle;
        if(handle && (await handle.queryPermission()==='granted' || (userClick && await handle.requestPermission()==='granted')))
          file=await handle.getFile();
        restored=file && localSource(file);
        if(file && link.recording.contentId)restored.contentId=await recordingContentId(file);
      }catch { restored=null;link={...link,handle:null,file:null}; }
      if(token!==generation)return;
      if(!restored || !sourceMatches(restored,link.recording)){
        const missing=file || userClick?{...link,handle:null}:link;
        showMissing(missing);
        if(userClick)await chooseRecording(missing);
        return;
      }
      await loadRecording(link.recording,file,{handle:link.handle,linkedProfile:preferred});
    }else{
      await loadRecording(link.recording,null,{linkedProfile:preferred});
    }
  }
  reconnect.addEventListener('click',event=>event.stopPropagation());
  reconnect.addEventListener('click',action(async()=>{
    const link=missingRecording;
    if(!link)return;
    if(link.recording.kind==='local' && !link.handle)await chooseRecording(link);
    else if(['url','youtube'].includes(link.recording.kind)){
      reconnectUrl=link;
      document.querySelector('[data-launch-panel="media-popup"]').click();
      get('source-kind').value=link.recording.kind;sourceControls();
      get('url').value=link.recording.url || 'https://www.youtube.com/watch?v='+link.recording.videoId;
      get('url').focus();get('url').select();
      message('Retry this link or enter a new link to the same performance.');
    }else await restoreRecording(link,true);
  }));
  get('load-link').addEventListener('click',action(async()=>{
    const kind=get('source-kind').value,value=get('url').value.trim();
    const next=kind==='youtube'?{kind,videoId:youtubeId(value),label:'YouTube '+youtubeId(value)}:{kind:'url',url:mediaUrl(value),label:mediaUrl(value)};
    if(reconnectUrl && reconnectUrl===missingRecording){
      if(!sourceMatches(next,reconnectUrl.recording) && !window.confirm('Is this the same performance? Use its saved sync points at this new link?'))return;
      return relinkRecording(reconnectUrl,next);
    }
    if(await confirmReplacement('change recordings'))return loadRecording(next);
  }));
  get('load-embedded').addEventListener('click',action(async()=>{
    if(await confirmReplacement('change recordings'))await loadRecording({kind:'embedded',label:'Embedded backing audio'});
  }));
  async function reloadSource(resume=false){
    if(!player?.reload || busy || reloadInProgress)return;
    const selectedPlayer=player,token=generation;
    stopDraftPreview();host.pauseMediaPlayback();selectedPlayer.pause();reloadInProgress=true;busy=true;sync();
    try {
      await selectedPlayer.reload();if(token!==generation || selectedPlayer!==player)return;
      // Recheck the unchanged accepted contract against the reloaded duration.
      if(timingPlan)compileTimingPlan(timingPlan.plan,{allowReviewed:true,timeline:AppState.playbackTimeline,scoreSha256:scoreHash,recordingId:timingPlan.plan.recordingId,durationMs:player.backingTrackDuration});
      else if(points.length)validatePoints(points,AppState.playbackTimeline,player.backingTrackDuration);
      recordingError=null;buffering=false;
      if(AppState.media.preview)host.seekMediaTime(selectedPlayer.currentTime);
      if(resume && AppState.media.preview && !AppState.media.returning && AppState.mode==='realtime' && !AppState.isPlaying)host.toggleMediaPlayback();
      else message('Recording reloaded. Timing and score are unchanged. Press Play to resume; Wait mode remains silent.');
    } catch(error) {if(token===generation){recordingError=error;message('');}}
    finally {if(token===generation){reloadInProgress=false;busy=false;sync();}}
  }
  reloadRecording.addEventListener('click',action(()=>reloadSource()));
  async function selectSynth() {
    await returnToPractice();
    if(pendingReview){showEditor=false;renderLayout();sync();}
    if(reviewedPlayback){reviewedPlayback=null;renderLayout();sync();}
    message('Practice restored with synthesized audio. Recording alignment is retained.');
  }
  // Both surfaces use the same transition. Radio selection follows the host
  // even if the source is rejected or the user changes scores while loading.
  function bindSource(button,radio,select) {
    const change=action(async()=>{
      const token=generation;
      const fromAudio=document.activeElement===radio;
      sourceError='';
      try {await select();}
      catch(error) {
        if(token===generation)sourceError=error.message || 'Unable to switch playback source.';
        throw error;
      } finally {
        if(token===generation) {
          sync();
          // A temporarily disabled radio can lose keyboard focus while the
          // player loads. Never pull focus back from another control.
          if(fromAudio && document.activeElement===document.body && radio.offsetWidth)
            (AppState.media.preview?audioRecording:audioSynth).focus({preventScroll:true});
        }
      }
    });
    button.addEventListener('click',change);
    radio.addEventListener('change',change);
  }
  bindSource(get('listen'),audioRecording,selectRecording);
  bindSource(get('practice'),audioSynth,selectSynth);
  get('unload').addEventListener('click',action(async()=>{
    if(!await confirmReplacement('unload the recording'))return;
    await returnToPractice();generation++;disposal();points=[];profileId='';pendingProfile=null;
    renderPoints();renderLayout();sync();message('Recording unloaded. Saved profiles are kept.');
  }));
  get('pip').addEventListener('click',action(()=>document.pictureInPictureElement?document.exitPictureInPicture():get('video').requestPictureInPicture()));
  get('close-player').addEventListener('click',()=>{showPlayer=false;renderLayout();persistLayout();document.getElementById('play-pause-button').focus();});
  get('info-button').addEventListener('click',()=>showRecordingInfo(get('info').hidden));
  get('wide-timeline').addEventListener('change',()=>{
    wideTimeline=get('wide-timeline').checked;
    placeRecordingTimeline();persistLayout();
  });
  function finishEditing() {
    if(draftTiming){message('Draft timing needs review. Recording grading remains paused.');return;}
    if(pendingReview && AppState.media.preview){
      showEditor=true;renderLayout();message('Listen first, then choose Use checked timing. Grading remains paused.');
      approve.focus();return;
    }
    showEditor=false;renderLayout();persistLayout();
    message('Editing finished. Press Play to practice with the selected audio source. Save profile to keep unsaved alignment changes.');
    document.getElementById('play-pause-button').focus();
  }
  get('close-editor').addEventListener('click',finishEditing);
  get('finish-editing').addEventListener('click',finishEditing);
  get('edit-sync').addEventListener('click',()=>{if(!showEditor)openEditor();else {showEditor=false;renderLayout();persistLayout();}});
  document.querySelectorAll('[data-open-media-editor]').forEach(button=>button.addEventListener('click',event=>{event.stopPropagation();if(showEditor){showEditor=false;renderLayout();persistLayout();closeMenu();}else openEditor();}));
  get('reset-layout').addEventListener('click',()=>{share=35;renderLayout();persistLayout();document.dispatchEvent(new Event('reset-panel-sizes'));});
  for(const key of ['layout','show-player','show-editor'])get(key).addEventListener('change',()=>{layout=get('layout').value;showPlayer=get('show-player').checked;showEditor=get('show-editor').checked;renderLayout();persistLayout();});
  get('seek').addEventListener('input',action(()=>draftTiming?player?.seekTo(Number(get('seek').value)*1000):seekRecording(Number(get('seek').value)*1000)));
  get('point-time').addEventListener('input',()=>{renderSelectedTime();renderTarget();});
  get('add-point').addEventListener('click',action(addPoint));
  function canResetTiming() {
    return player && Number.isFinite(player.backingTrackDuration) && player.backingTrackDuration>0 &&
      AppState.playbackTimeline?.measures.length && AppState.playerReady && !AppState.audio.changingSoundFont &&
      !busy && !dragging && !recordingError && !AppState.media.returning && !savingProfile;
  }
  get('reset-timing').addEventListener('click',action(async()=>{
    const dialog=get('reset-dialog');
    if(!canResetTiming() || dialog.open)return;
    const token=generation,recording=player,score=AppState.currentScoreFile;
    const current=()=>token===generation && player===recording && score===AppState.currentScoreFile;
    dialog.returnValue='cancel';
    dialog.showModal();
    await new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
    if(dialog.returnValue!=='reset' || !current() || !canResetTiming())return;

    // Start with the two anchors required by the player, even for a score
    // with embedded sync, tempo changes or a matching saved profile.
    const fresh=defaultPoints(AppState.playbackTimeline,player.backingTrackDuration);
    busy=true;seekGeneration++;
    try {
      stopDraftPreview();player.pause();host.pauseMediaPlayback();
      suggestions.reset({keepAudio:true});stopPointRefinement();sync();
      // Plans temporarily change how the player maps performed measures.
      // Leave that mode through the normal transport before replacing points.
      if(AppState.media.timingPlan)await returnToPractice();
      if(!current())return;
      if(AppState.media.preview)host.applyMediaSyncPoints(fresh);
      else await startRecording(fresh,null);
      if(!current())return;
      if(recordingError || !AppState.media.preview || AppState.media.returning || AppState.media.timingPlan)
        throw Error('The recording could not be opened with fresh timing.');

      alternateAlignment=acceptedAudioDraft=reviewedPlayback=draftTiming=pendingProfile=null;
      draftEditor.clear();
      const names=new Set(profiles.filter(currentEdition).map(p=>p.name));
      let name='New timing';
      for(let i=2;names.has(name);i++)name='New timing '+i;
      useAlignment({points:fresh,timingPlan:null,profileId:'',name,dirty:false,selected:-1,undo:[],redo:[]});
      get('sync-json').value='';get('paste-status').textContent='';get('paste-sync').open=false;fitButton.hidden=true;
      resetMovement();get('timeline').parentElement.scrollLeft=0;
      renderExplanationSummary();sync();openEditor();selectPoint(0);
      host.seekMediaTime(0);
      message('Timing reset to Start and End. Adjust the points before practice, then save a new profile to keep your changes.');
    } catch(error) {
      if(!current())return;
      if(AppState.media.preview && !AppState.media.returning && (draftTiming || timingPlan))await returnToPractice();
      if(current())throw error;
    } finally {
      if(current()){busy=false;sync();renderPoints();}
    }
  }));

  function pastedTiming(){
    if(!player || busy || AppState.media.returning || !AppState.playbackTimeline)throw new Error('Load a score and recording before applying sync points.');
    const text=get('sync-json').value.trim();
    if(text.length>1000000)throw new Error('Use at most 1 MB of sync-point JSON.');
    try{return JSON.parse(text);}catch{throw new Error('Paste a complete Soundslice sync-point JSON array.');}
  }
  function offerTimingFit(){
    fitButton.hidden=true;
    if(timingPlan || draftTiming || !player)return;
    try{
      const data=pastedTiming();
      if(!Array.isArray(data) || !(data.at(-1)?.[1]*1000>player.backingTrackDuration+1))return;
      fittedSoundslicePoints(data,AppState.playbackTimeline,player.backingTrackDuration);
      fitButton.hidden=false;
    }catch{ /* Apply still reports the exact validation error. */ }
  }
  function reviewTimingFit(data){
    const end=data.at(-1)[1],duration=player.backingTrackDuration/1000;
    const percent=Number((100*duration/end).toFixed(3));
    pendingReview=`Estimated timing. Shortened ${end.toFixed(3)} s to ${duration.toFixed(3)} s (${percent}% of the original times). Check the performance and adjust the points as needed.`;
    profileId='';pendingProfile=null;get('profile-select').value='';
    fitButton.hidden=true;
    get('paste-status').textContent='The original times are shown here. Only the editable preview has been shortened.';
    openEditor();sync();
  }
  get('sync-json').addEventListener('input',offerTimingFit);
  fitButton.addEventListener('click',action(async()=>{
    if(fitButton.hidden || fitButton.disabled)return;
    const data=pastedTiming(),next=fittedSoundslicePoints(data,AppState.playbackTimeline,player.backingTrackDuration);
    showEditor=true;renderLayout();
    edit(next);
    reviewTimingFit(data);
    await selectRecording();
  }));
  get('apply-pasted-sync').addEventListener('click',()=>{
    try {
      const data=pastedTiming();
      const next=soundslicePoints(data,AppState.playbackTimeline,player.backingTrackDuration),changed=JSON.stringify(next)!==JSON.stringify(points);
      const review=changed && rawTimingReview(AppState.currentScoreFile,AppState.playbackTimeline,next);
      if(review){showEditor=true;renderLayout();}
      edit(next);
      if(review){pendingReview=review;profileId='';renderLayout();sync();}
      get('paste-status').textContent=changed?'Sync points applied. Review alignment; Undo restores the previous points. Save profile to keep changes.':'These sync points are already applied.';
    } catch(error) {get('paste-status').textContent=error.message;offerTimingFit();}
  });
  get('apply-time').addEventListener('click',()=>{if(player){selectTime(player.currentTime);message('Playhead time selected. Add or update the sync point to apply it.');}});
  for(const key of ['measure','beat'])get(key).addEventListener('change',()=>{
    try{if(!player)return;const index=targetIndex();if(index>=0)selectPoint(index,{preserveTime:true});else chooseGuide(Number(get('measure').value),Number(get('beat').value));}catch(error){selected=-1;sync();message(error.message);}
  });
  get('nudge-left').addEventListener('click',action(()=>nudge(-50)));
  get('nudge-right').addEventListener('click',action(()=>nudge(50)));
  get('move-scope').addEventListener('change',()=>{
    const stretch=get('move-scope').value==='stretch';
    if(stretch && sectionFirst===sectionLast && points.length>=2) {
      sectionFirst=Math.max(0,Math.min(selected,points.length-2));sectionLast=sectionFirst+1;
    } else if(get('move-scope').value==='section') {
      sectionFirst=Math.max(0,selected);sectionLast=Math.min(points.length-1,sectionFirst+1);
    }
    if(stretch && points.length)selectPoint(sectionFirst,{preserveTime:true});
    else if(selected<0 && points.length)selectPoint(0,{preserveTime:true});
    renderPoints();sync();
  });
  for(const key of ['section-first','section-last'])get(key).addEventListener('change',()=>{
    if(key==='section-first'){sectionFirst=Number(get(key).value);sectionLast=Math.max(sectionFirst,sectionLast);}
    else {sectionLast=Number(get(key).value);sectionFirst=Math.min(sectionFirst,sectionLast);}
    if(get('move-scope').value==='stretch' || selected<sectionFirst || selected>sectionLast)selectPoint(sectionFirst,{preserveTime:true});
    renderPoints();sync();
  });
  get('remove-point').addEventListener('click',action(()=>{edit(points.filter((_,index)=>index!==selected));selected=-1;renderPoints();sync();}));
  for(const key of ['undo','redo'])get(key).addEventListener('click',action(()=>{
    if(dragging)return;
    const from=key==='undo'?undo:redo,to=key==='undo'?redo:undo;if(!from.length)return;
    to.push(structuredClone(points));points=from.pop();selected=-1;dirty=true;host.applyMediaSyncPoints(points);renderPoints();sync();message('Alignment edited. Save profile to keep changes.');
  }));
  get('zoom-in').addEventListener('click',()=>changeZoom(zoom*1.2));
  get('zoom-out').addEventListener('click',()=>changeZoom(zoom/1.2));
  for(const key of ['timeline-zoom','zoom-fit'])get(key).addEventListener('click',()=>changeZoom(1));
  get('timeline').parentElement.addEventListener('scroll',()=>{
    if(timelineFrame)return;timelineFrame=requestAnimationFrame(()=>{timelineFrame=0;renderPoints(true);});
  });
  get('timeline').parentElement.addEventListener('wheel',()=>{lastTimelineInteraction=performance.now();},{passive:true});
  get('waveform').addEventListener('click',buildWaveform);
  get('timeline').addEventListener('keydown',event=>{if(dragging || !['ArrowLeft','ArrowRight'].includes(event.key) || selected<0)return;event.preventDefault();action(()=>nudge((event.key==='ArrowLeft'?-1:1)*(event.shiftKey?100:10)))();});
  get('timeline').addEventListener('pointerdown',event=>{
    lastTimelineInteraction=performance.now();
    if(event.button!==0 || !player || busy || dragging || AppState.media.returning)return;
    const marker=event.target.closest('[data-point]'),guide=event.target.closest('[data-guide]');
    if(pointRefinement){event.preventDefault();if(marker)pickRefinementPoint(Number(marker.dataset.point));return;}
    if(!marker) {
      if(guide){
        if(timingPlan)action(()=>seekRecording(Number(guide.dataset.time)))();
        else {chooseGuide(Number(guide.dataset.guide),Number(guide.dataset.beat),{reveal:false});action(seekSelectedTarget)();}
      }
      else {const time=timeFromClientX(event.clientX,timelineRect(),player.backingTrackDuration);action(()=>seekRecording(time))();}
      return;
    }
    event.preventDefault();const index=Number(marker.dataset.point);selectPoint(index,{preserveTime:true});
    const range=movementRange(index);
    if(!range){
      const token=generation;
      action(async()=>{await seekSelectedTarget();if(token===generation)message(get('move-scope').value==='stretch'?'Choose two distinct endpoints and drag the first point to stretch the section.':'Choose a point inside the selected section to move it, or change Drag / nudge to Move one point.');})();
      return;
    }
    const timeline=get('timeline'),initialPoints=points,initial=structuredClone(points),token=generation;timeline.setPointerCapture(event.pointerId);
    dragging=true;const startX=event.clientX,startTime=initial[index].millisecondOffset,rect=timelineRect(),wasPlaying=AppState.isPlaying,previousTime=get('point-time').value;
    sync();
    const stretch=get('move-scope').value==='stretch';
    let nextTime=startTime,shift=0,requested=0,moved=false,preview=initial;
    const move=e=>{
      if(e.pointerId!==event.pointerId || token!==generation)return;
      if(!moved){if(Math.abs(e.clientX-startX)<3)return;moved=true;host.pauseMediaPlayback();player.pause();}
      requested=(e.clientX-startX)/rect.width*1024/1000*player.backingTrackDuration;
      ({shift,points:preview}=moveAnchors(initial,...range,requested,player.backingTrackDuration,stretch));
      nextTime=preview[index].millisecondOffset;selectTime(nextTime);
      for(let i=range[0];i<=range[1];i++)timeline.querySelector(`[data-point="${i}"]`)?.setAttribute('transform',`translate(${preview[i].millisecondOffset/player.backingTrackDuration*1000} 0)`);
    };
    const cleanup=()=>{dragging=false;cancelDrag=null;timeline.removeEventListener('pointermove',move);timeline.removeEventListener('pointerup',finish);timeline.removeEventListener('pointercancel',cancel);if(timeline.hasPointerCapture(event.pointerId))timeline.releasePointerCapture(event.pointerId);};
    const finish=e=>{
      if(e.pointerId!==event.pointerId)return;
      move(e);cleanup();
      if(token!==generation || initialPoints!==points){renderPoints();sync();return;}
      try {
        if(!moved){selectPoint(index,{preserveTime:true});action(seekSelectedTarget)();return;}
        if(shift)edit(preview);
        selectPoint(index);
        action(async()=>{await seekRecording(nextTime,{resume:wasPlaying});if(token===generation)movementMessage(shift,requested);})();
      } catch(error){message(error.message);renderPoints();}
      sync();
    };
    const cancel=()=>{cleanup();if(token===generation){get('point-time').value=previousTime;selectPoint(index,{preserveTime:true});}else {renderPoints();sync();}};
    cancelDrag=cleanup;
    timeline.addEventListener('pointermove',move);timeline.addEventListener('pointerup',finish);timeline.addEventListener('pointercancel',cancel);
  });
  async function buildProfile(alignment,recording,name){
    if(alignment.pendingReview)throw new Error('Review the timing in Media Sync before saving it.');
    const durationMs=player.backingTrackDuration,plan=alignment.timingPlan?.plan;
    const checkedPlan=plan?compileSavedPlan({timingPlan:plan}):null;
    if(JSON.stringify(checkedPlan?.reviewCuts??[])!==JSON.stringify(alignment.timingPlan?.reviewCuts??[]))
      throw new Error('The recording breaks have changed. Review the timing again before saving.');
    const timing=plan?{timingPlan:plan}:{points:validatePoints(alignment.points,AppState.playbackTimeline,durationMs)};
    const existing=profiles.find(p=>currentEdition(p) && p.id===alignment.profileId && sourceMatches(p.source,recording));
    const profile={id:existing?.id || crypto.randomUUID(),scoreHash,copyId:AppState.currentScoreFile.copyId,scoreName:AppState.currentScoreFile.copyTitle || AppState.score.title || AppState.currentScoreFile.fileName,name,source:recording,durationMs,...timing,layout};
    const token=generation;
    if(localFile && !recording.contentId)recording.contentId=await recordingContentId(localFile);
    if(token!==generation)throw new Error('The recording changed. Save again.');
    profile.alignmentHash=await profileFingerprint(profile,AppState.playbackTimeline,checkedPlan?.reviewCuts);
    if(token!==generation)throw new Error('The recording changed. Save again.');
    return profile;
  }
  async function captureLibraryRecording(){
    if(busy)throw new Error('Wait for the recording to finish loading, then save to the library.');
    if(!source || !player)return null;
    const token=generation;
    await timelineReady();
    if(token!==generation)throw new Error('The score or recording changed. Save again.');
    if(localFile && !source.contentId){
      const contentId=await recordingContentId(localFile);
      if(token!==generation)throw new Error('The score or recording changed. Save again.');
      // Audio analysis stays valid for this loaded source after a library save.
      source.contentId=contentId;
    }
    const active=captureAlignment(),alternate=alternateAlignment;
    const unreviewed=Boolean(draftTiming || active.pendingReview);
    const profile=unreviewed?null:await buildProfile(active,source,active.name.trim() || source.label);
    const other=alternate && !alternate.pendingReview && await buildProfile(alternate,source,alternate.name.trim() || source.label);
    return {recording:source,handle:recordingHandle,file:recordingHandle?null:localFile,
      profileId:profile?.id || '',profiles:[profile,other].filter(Boolean),unreviewed,
      async saved(){
        if(token!==generation)return;
        if(profile && profileId===active.profileId && points===active.points && timingPlan===active.timingPlan){
          profileId=profile.id;dirty=get('profile-name').value!==active.name;
        }
        if(other && alternate===alternateAlignment){alternate.profileId=other.id;alternate.dirty=false;}
        await refreshProfiles();sync();
      }};
  }
  async function saveProfile() {
    if(savingProfile)throw Error('A profile is already being saved.');
    savingProfile=true;sync();
    try {await saveCurrentAlignment();} finally {savingProfile=false;sync();}
  }
  async function saveCurrentAlignment() {
    if(draftTiming)throw new Error('Export the draft to keep unresolved work.');
    const token=generation,alignment=captureAlignment(),name=alignment.name.trim();
    if(!name)throw new Error('Enter a profile name.');
    const profile=await buildProfile(alignment,source,name);
    await store.saveProfile(profile);if(token!==generation)return;profileId=profile.id;
    dirty=points!==alignment.points || timingPlan!==alignment.timingPlan || get('profile-name').value!==alignment.name;
    await refreshProfiles();sync();message(dirty?'Sync profile saved; newer alignment edits still need saving.':'Sync profile saved.');
  }
  get('save-profile').addEventListener('click',action(saveProfile));

  // Explicit user replacements only. Lesson imports keep their existing review
  // and automatic-import contract. Closing the editor never discards an edit.
  async function confirmReplacement(actionName) {
    if(!dirty && !alternateAlignment?.dirty && !draftTiming)return true;
    const dialog=get('replace'),save=dialog.querySelector('[value="save"]');
    if(dialog.open)return false;
    const token=generation;
    const warning=draftTiming?'Cancel and export the draft to keep it.':
      alternateAlignment?.dirty?'Cancel and use Save to Library to keep both alignments.':
      get('save-profile').disabled || !get('profile-name').value.trim()
        ?'Cancel and finish saving in Media Sync to keep your changes.':'';
    save.hidden=Boolean(warning);
    save.textContent=profileId?'Save changes':'Save profile';
    get('replace-help').textContent=warning
      ? 'You will lose unsaved timing if you '+actionName+'. '+warning
      : 'Save your changes to “'+get('profile-name').value.trim()+'” before you '+actionName+'?';
    const error=get('replace-error');
    error.hidden=true;
    dialog.returnValue='cancel';
    dialog.showModal();
    while(token===generation) {
      await new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
      if(token!==generation || dialog.returnValue==='cancel')return false;
      if(dialog.returnValue==='discard')return true;
      if(dialog.returnValue!=='save' || save.hidden)return false;
      try {
        await saveProfile();
        if(token!==generation)return false;
        if(!dirty && !alternateAlignment?.dirty && !draftTiming)return true;
        error.textContent='Newer edits still need saving.';
      } catch(e) {
        if(token!==generation)return false;
        error.textContent=e.message || 'Could not save the profile. Your edits are still open.';
      }
      error.hidden=false;
      dialog.returnValue='cancel';
      dialog.showModal();
    }
    return false;
  }
  get('profile-select').addEventListener('change',action(async()=>{
    const requested=get('profile-select').value;
    get('profile-select').value=profileId;
    if((requested || alternateAlignment?.dirty) && !await confirmReplacement('switch profiles'))return;
    const token=generation,profile=profiles.find(p=>p.id===requested && currentEdition(p));
    const restored=profile && player && sourceMatches(profile.source,source) && await checkSavedProfile(profile);
    if(token!==generation)return;
    alternateAlignment=null;
    await returnToPractice();if(token!==generation)return;
    profileId=requested;get('profile-select').value=requested;
    pendingProfile=profile || null;
    if(!profile){sync();return;}
    get('profile-name').value=profile.name;layout=profile.layout;persistLayout();renderLayout();
    if(restored){
      timingPlan=restored.plan;points=restored.points;pendingReview=restored.review;
      if(pendingReview){profileId='';get('profile-select').value='';}
      selected=-1;undo=[];redo=[];dirty=false;renderExplanationSummary();renderLayout();
      message(pendingReview?'Choose Recording to check the saved timing before practicing.':'Saved alignment restored.');
    }
    else {disposal();points=[];get('source-kind').value=profile.source.kind;sourceControls();if(profile.source.kind==='url')get('url').value=profile.source.url;if(profile.source.kind==='youtube')get('url').value='https://www.youtube.com/watch?v='+profile.source.videoId;renderLayout();renderPoints();message(profile.source.kind==='local'?`Choose ${profile.source.fileName} again to restore this alignment.`:'Load the saved source to restore its alignment.');}
    sync();
  }));
  get('delete-profile').addEventListener('click',()=>confirmDelete(profileId));
  get('delete-cancel').addEventListener('click',()=>{pendingDelete=null;get('delete-confirm').hidden=true;});
  get('delete-confirm-button').addEventListener('click',action(async()=>{if(!pendingDelete)return;const id=pendingDelete;pendingDelete=null;get('delete-confirm').hidden=true;await store.deleteProfile(id);if(profileId===id)profileId='';if(pendingProfile?.id===id)pendingProfile=null;await refreshProfiles();message('Saved profile deleted; score, recording and current alignment kept.');}));
  get('profile-search').addEventListener('input',renderProfiles);
  get('export-profile').addEventListener('click',()=>download({format:MEDIA_PROFILE_FORMAT,version:profiles.some(p=>p.timingPlan)?2:1,profiles},'guitar-trainer-media-sync.json'));
  get('import-profile').addEventListener('click',()=>{get('profile-file').value='';get('profile-file').click();});
  get('profile-file').addEventListener('change',action(async()=>{const file=get('profile-file').files[0];if(!file)return;if(file.size>10*1024*1024)throw new Error('Sync settings backup exceeds 10 MB.');const added=await store.mergeProfiles(parseProfileExport(JSON.parse(await file.text())));await refreshProfiles();message(`Imported ${added} new sync profiles; identical settings were skipped.`);}));
  const divider=get('divider');
  divider.addEventListener('pointerdown',event=>{
    event.preventDefault();divider.setPointerCapture(event.pointerId);
    const move=e=>{const rect=get('workspace').getBoundingClientRect(),horizontal=['left','right'].includes(layout) && window.innerWidth>700;
      let fraction=horizontal?(e.clientX-rect.left)/rect.width:(e.clientY-rect.top)/rect.height;
      if(layout==='below' || (layout==='right' && horizontal))fraction=1-fraction;
      share=Math.max(20,Math.min(65,fraction*100));renderLayout();};
    const finish=()=>{divider.removeEventListener('pointermove',move);divider.removeEventListener('pointerup',finish);divider.removeEventListener('pointercancel',finish);persistLayout();};
    divider.addEventListener('pointermove',move);divider.addEventListener('pointerup',finish);divider.addEventListener('pointercancel',finish);
  });
  divider.addEventListener('keydown',event=>{const horizontal=['left','right'].includes(layout) && window.innerWidth>700;if(!(horizontal?['ArrowLeft','ArrowRight']:['ArrowUp','ArrowDown']).includes(event.key))return;event.preventDefault();const reversed=layout==='below' || (layout==='right' && horizontal);share=Math.max(20,Math.min(65,share+(['ArrowRight','ArrowDown'].includes(event.key)?2:-2)*(reversed?-1:1)));
    renderLayout();persistLayout();});
  window.addEventListener('resize',()=>{renderLayout();if(!dragging)renderPoints();});
  setInterval(()=>{
    if(!player)return;const duration=player.backingTrackDuration,time=player.currentTime;
    if(audition && (time>=audition.take.end*1000 || AppState.playbackTimeline?.measures[audition.index]!==audition.measure))stopAudition();
    if(draftPreviewEnd!==null && time>=draftPreviewEnd)stopDraftPreview();
    if(draftTiming && (showEditor || reviewedPlayback)){
      if(reviewedPlayback)host.showDraftPosition(draftPosition(reviewedPlayback,AppState.playbackTimeline,time/1000),false);
      else draftEditor.update(time/1000,player.playing);
    }
    if((draftTiming && AppState.media.editing) || audition){
      const button=document.getElementById('play-pause-button'),label=player.playing?'Pause':'Play';
      const text=player.playing?'⏸ Pause':'▶ Play';
      if(button.textContent!==text)button.textContent=text;
      if(button.title!==label){button.title=label;button.setAttribute('aria-label',label);}
    }
    if(audition)drawAudition(time/1000);
    get('clock').textContent=`${clock(time)} / ${clock(duration)}`;
    syncRecordingRegion();
    renderTarget(time);
    const seek=get('seek');
    if(document.activeElement!==seek || (player.playing && !seek.matches(':active')))seek.value=String(time/1000);
    const x=duration>0?time/duration*1000:0;playhead?.setAttribute('x1',x);playhead?.setAttribute('x2',x);
    if(showEditor && player.playing && !dragging && performance.now()-lastTimelineInteraction>1000) {
      const scroll=get('timeline').parentElement,position=(x+12)/1024*scroll.clientWidth*zoom;
      if(position<scroll.scrollLeft || position>scroll.scrollLeft+scroll.clientWidth)scroll.scrollLeft=Math.max(0,position-scroll.clientWidth/2);
    }
    if(!audition && AppState.media.preview && !AppState.media.returning) {
      host.updateMediaPosition(Math.min(time,duration-0.1),player.playing && !buffering);
    }
  },50);
  let timelineReadyPromise=Promise.resolve();
  function timelineReady() {
    if(!AppState.currentScoreFile || !AppState.playbackTimeline)return Promise.resolve();
    if(scoreBytes===AppState.currentScoreFile.bytes)return timelineReadyPromise;
    scoreBytes=AppState.currentScoreFile.bytes;const current=scoreBytes;
    timelineReadyPromise=(async()=>{
      // Selecting a recording changes its generation, not the score bytes.
      // Do not cache an abandoned hash promise for an otherwise current score.
      const hash=await fingerprint(current);if(current!==scoreBytes)return;scoreHash=hash;
      const select=get('measure');select.replaceChildren();
      AppState.playbackTimeline.measures.forEach((measure,index)=>select.append(new Option(`Measure ${printedMeasure(AppState.score,measure.measureNumber)}${measure.occurrence>1?` (repeat ${measure.occurrence})`:''}`,String(index))));
      await refreshProfiles();if(current!==scoreBytes)return;
      message('Score ready. Choose a recording or a saved profile.');sync();
    })();return timelineReadyPromise;
  }
  renderLayout();sourceControls();sync();refreshProfiles().catch(error=>message(error.message));
  return {sync,timelineReady,finishEditing,confirmReplacement,
    get recordingRevision(){return generation;},
    libraryAttachment:captureLibraryRecording,
    async restoreLibraryRecording(link){
      const score=AppState.currentScoreFile;
      try{await restoreRecording(link);}
      catch(error){if(score===AppState.currentScoreFile){showMissing(link);message('Saved recording unavailable. '+error.message+' Choose Reconnect recording to try again.');}}
    },
    draftTransport(action){
      if(audition?.fromScore && action==='toggle'){
        if(player.playing)player.pause();else player.play();
        return true;
      }
      if(action==='toggle' && AppState.media.preview && AppState.mode==='realtime' && (recordingError || reloadInProgress)){
        if(!reloadInProgress && player?.reload)void reloadSource(true);
        else if(!reloadInProgress)message(recordingError.message);
        return true;
      }
      if(audition){stopAudition();if(action!=='reset')return true;}if(!draftTiming||!player||(!showEditor&&!reviewedPlayback))return false;if(action==='reset'){stopDraftPreview();player.seekTo(0);}else if(player.playing)stopDraftPreview();else{beforeEdit();draftPreviewEnd=player.backingTrackDuration;player.play();}return true;},
    timingFitCapability:FIT_CAPABILITY,
    draftTimingCapability:DRAFT_CAPABILITY,
    async importDraft(recording,input){
      const draft=validateDraft(input),score=AppState.currentScoreFile,initial=generation;
      await timelineReady();if(score!==AppState.currentScoreFile||initial!==generation)throw new Error('Draft import superseded.');
      checkDraftBinding(draft,{timeline:AppState.playbackTimeline,scoreSha256:scoreHash,recordingId:recording.id});
      const token=generation+1;
      if(recording.kind==='local'){const file=recording.file;await loadRecording({kind:'local',label:file.name,fileName:file.name,size:file.size,lastModified:file.lastModified},file,{deferSelection:true});}
      else {const url=mediaUrl(recording.url),youtube=['youtube.com','www.youtube.com','youtu.be','www.youtube-nocookie.com'].includes(new URL(url).hostname);await loadRecording(youtube?{kind:'youtube',videoId:youtubeId(url),label:recording.label}:{kind:'url',url,label:recording.label},null,{deferSelection:true});}
      if(token!==generation||score!==AppState.currentScoreFile||!player)throw new Error('Draft import superseded.');
      checkDraftBinding(draft,{timeline:AppState.playbackTimeline,scoreSha256:scoreHash,recordingId:recording.id});
      alternateAlignment=null;draftTiming=draft;points=[];timingPlan=null;profileId='';dirty=true;draftEditor.load(draft);openEditor();sync();message('Draft timing needs review. Recording grading is paused. Export draft to keep your work.');
      return {readyToPractice:false,draft:true};
    },async returnToPractice(){await returnToPractice();},
    captureRecording() {
      return source && player?{source:structuredClone(source),file:localFile,score:AppState.currentScoreFile}:null;
    },
    async importLesson(recording,syncPoints,{retained=null,timingWarning=null,rejectedSyncPoints=null,timingPlan:incomingPlan=null,recordingId=null,paired=false,reviewedPulse=false,timingFit=null}={}) {
      const score=AppState.currentScoreFile,initialGeneration=generation;
      await timelineReady();
      if(score!==AppState.currentScoreFile || initialGeneration!==generation)throw new Error('Lesson import was superseded by a score/source change.');
      const expectedTimeline=AppState.playbackTimeline,expectedTimelineKey=lessonTimelineKey(expectedTimeline);
      if(expectedTimelineKey===null)throw new Error('The score playback timeline is not ready.');
      if(timingFit && (timingFit.version!==1 || timingFit.hash!==scoreHash || timingFit.reader!==readerHash() ||
          !paired || !recording?.url || recording.kind || !syncPoints || retained || incomingPlan || timingWarning || rejectedSyncPoints))
        throw Error('The timing estimate needs the checked score, recording and original points together.');
      if(incomingPlan) {
        if(syncPoints || retained || !recording)throw new Error('A timing plan needs its selected recording and cannot use legacy timing.');
        compileTimingPlan(incomingPlan,{timeline:expectedTimeline,scoreSha256:scoreHash,recordingId});
        openEditor();
      }
      // Timing incompatibility must not prevent an otherwise valid recording load.
      // Lifecycle, URL, native score and media errors remain hard failures below.
      let imported=null,checked=null;
      if(syncPoints && !timingWarning) {
        try {imported=soundslicePoints(syncPoints,expectedTimeline);}
        catch(error){timingWarning=error.message;}
      }
      if(timingFit && !imported)throw Error(timingWarning || 'The original timing could not be verified.');
      if(reviewedPulse && (!imported || !recording || timingWarning || !score?.scorePulse))
        throw Error(timingWarning || 'The reviewed recording needs its exact score and sync points.');
      if(!recording && !retained && !player)throw new Error('Load a recording before sending timing alone.');
      const replacing=Boolean(recording || retained),loadGeneration=generation+(replacing?1:0);
      if(recording?.kind==='local') {
        const file=recording.file;
        await loadRecording({kind:'local',label:file.name,fileName:file.name,size:file.size,lastModified:file.lastModified},file,{deferSelection:Boolean(incomingPlan)});
      } else if(recording) {
        const url=mediaUrl(recording.url),hostName=new URL(url).hostname;
        const isYoutube=['youtube.com','www.youtube.com','youtu.be','www.youtube-nocookie.com'].includes(hostName);
        if(timingFit && isYoutube)throw Error('Use a direct recording to review a timing estimate.');
        await loadRecording(isYoutube?{kind:'youtube',videoId:youtubeId(url),label:recording.label}:{kind:'url',url,label:recording.label},null,{deferSelection:Boolean(incomingPlan || reviewedPulse || timingFit)});
      } else if(retained) {
        if(retained.source.kind==='embedded')throw new Error('Embedded backing audio cannot be retained across a score replacement. Choose a recording link instead.');
        await loadRecording(retained.source,retained.file);
      }
      const checkImport=()=>{
        if(generation!==loadGeneration || score!==AppState.currentScoreFile || !player)throw new Error('Lesson import was superseded by a score/source change.');
        if(lessonTimelineKey(AppState.playbackTimeline)!==expectedTimelineKey)throw new Error('Lesson import stopped because the score playback timeline changed. Prepare and send the lesson again.');
      };
      checkImport();
      if(incomingPlan) {
        timingPlan=compileTimingPlan(incomingPlan,{timeline:AppState.playbackTimeline,scoreSha256:scoreHash,recordingId,durationMs:player.backingTrackDuration});
        pendingReview=holdReview(timingPlan);
        points=[];profileId='';dirty=true;undo=[];redo=[];selected=-1;renderExplanationSummary();renderPoints();
        const importedPlan=timingPlan;
        await selectRecording();checkImport();
        if(!AppState.media.preview || AppState.media.returning || AppState.media.timingPlan!==importedPlan)
          throw new Error('Recording selection changed before imported timing was activated. Choose Recording to retry.');
        if(pendingReview){openEditor();sync();return {readyToPractice:false,review:pendingReview};}
        finishEditing();sync();
        message(incomingPlan.format===INTERVAL_TIMING_FORMAT?'Matched timing ready. Recording breaks pause grading; reviewed repeats and verified silent score omissions are skipped. Press Play to begin. Saving is optional.':'Explanation timing ready. Breaks pause grading; extra repeat visits shown in review are skipped. Press Play to begin. Saving is optional.');
        return {readyToPractice:true,timingWarning:null};
      }
      if(timingFit) {
        // Only the explicit review path may shorten timestamps. Recheck the
        // actual player before attaching any points, even after preflight.
        if(timingFit.reader!==readerHash())throw Error('The score reader changed. Prepare the lesson again.');
        points=fittedSoundslicePoints(syncPoints,AppState.playbackTimeline,player.backingTrackDuration,timingFit.duration);
        get('sync-json').value=JSON.stringify(syncPoints);
        dirty=true;undo=[];redo=[];selected=-1;
        reviewTimingFit(syncPoints);
        await selectRecording();checkImport();
        if(!pendingReview || !AppState.media.preview || AppState.media.returning || !AppState.media.editing)
          throw Error('The recording changed before the timing could open for review.');
        return {readyToPractice:false,review:pendingReview};
      }
      if(imported) {
        try {checked=validatePoints(imported,AppState.playbackTimeline,player.backingTrackDuration);}
        catch(error){timingWarning=error.message;}
      }
      if(reviewedPulse && !checked)throw Error(timingWarning || 'The recording cannot use these reviewed points.');
      openEditor();
      if(checked && !replacing)edit(checked);
      else if(checked) {
        // Loading already selected Recording with its provisional alignment.
        // Publish imported anchors to that active native player as well as the editor.
        // A reviewed transfer defers selection until the actual duration
        // has passed validation. Never activate a provisional tempo map.
        if(!reviewedPulse)host.applyMediaSyncPoints(checked);
        profileId='';points=checked;dirty=true;undo=[];redo=[];selected=-1;
        get('profile-name').value=recording?.label || retained?.source.label || 'Imported alignment';renderPoints();sync();
      }
      if(replacing)await selectRecording();
      checkImport();
      if(checked){
        pendingReview=rawTimingReview(AppState.currentScoreFile,AppState.playbackTimeline,checked,paired);
        if(pendingReview){
          profileId='';openEditor();sync();
          return {readyToPractice:false,review:pendingReview};
        }
      }
      if(checked)finishEditing();
      if(timingWarning) {
        const evidence=rejectedSyncPoints ?? syncPoints;
        get('sync-json').value=evidence?JSON.stringify(evidence):'';
        get('paste-sync').open=true;
        offerTimingFit();
        get('paste-status').textContent=`Imported timing was not applied: ${timingWarning}${evidence?' Original timing is kept here for reference.':''}`;
        message(`Score and recording are loaded. Imported timing was not applied: ${timingWarning} ${replacing?'Review the alignment manually':'Existing alignment is unchanged; review it in the editor'}, then Save profile.`);
      } else message(checked?'Lesson ready. Press Play to practice. Save profile to keep the imported alignment.':'Recording loaded. Align it manually, then Save profile.');
      return {readyToPractice:Boolean(checked),timingWarning};
    },
    setVolume(percent){
      if(!Number.isFinite(percent) || percent<0 || percent>100)return false;
      AppState.audio.mediaPercent=percent;
      if(player && !busy)player.masterVolume=AppState.media.preview && AppState.mode==='wait' && !AppState.media.editing?0:percent/100;
      return true;
    },
    scoreLoading(){generation++;showMissing(null);recordingHandle=null;disposal();points=[];undo=[];redo=[];scoreBytes=null;scoreHash='';profileId='';pendingProfile=null;selected=-1;busy=false;dirty=false;renderPoints();renderLayout();sync();},
    mediaChanged(){sync();if(!AppState.media.preview)afterPractice();},
    scoreTargetSelected({measureIndex,barPosition}){
      if(!player || busy)return;
      if(draftTiming && AppState.media.editing){
        draftEditor.selectMeasure(measureIndex+1,barPosition,player.currentTime/1000,showEditor);
        return;
      }
      if(!showEditor)return;
      seekGeneration++; // A native score click supersedes an unfinished timeline seek.
      const measure=AppState.playbackTimeline?.measures[measureIndex];if(!measure)return;
      if(suggestions.selectScoreBeat(measureIndex,barPosition))return;
      const beat=1+barPosition*AppState.score.masterBars[measure.measureNumber-1].timeSignatureNumerator;
      chooseGuide(measureIndex,beat,{reveal:false});renderPoints();
      const guide=projectedGuides.find(g=>g.measureIndex===measureIndex && g.beat===beat);
      if(guide && player.backingTrackDuration>0) {
        const scroll=get('timeline').parentElement;
        const x=(12+guide.millisecondOffset/player.backingTrackDuration*1000)/1024*scroll.clientWidth*zoom;
        if(x<scroll.scrollLeft || x>scroll.scrollLeft+scroll.clientWidth)scroll.scrollLeft=Math.max(0,x-scroll.clientWidth/2);
        lastTimelineInteraction=performance.now();renderPoints(true);
      }
    },
    get hasUnsavedTiming(){return Boolean(dirty || alternateAlignment?.dirty || draftTiming);},
    get dirty(){return dirty;},
    explanationTimingCapability:'explanation-timing-v1',
    scoreTimingMatchCapability:'score-timing-match-v1',
  };
}
