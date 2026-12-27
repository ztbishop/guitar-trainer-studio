import test from 'node:test';
import assert from 'node:assert/strict';
import {createToleranceProfiles,readPracticePreferences,savePracticePreferences,PRACTICE_PREFERENCES_KEY,FEEDBACK_PREFERENCE_KEYS} from '../js/practice-preferences.js';
import {syncPracticeMenuSummary} from '../js/practice-menu.js';
import {slideGaugeKey,slideGaugeMode} from '../js/slide-gauge-settings.js';

const storage = initial => {
  const entries = new Map(initial === undefined ? [] : [[PRACTICE_PREFERENCES_KEY, initial]]);
  return {getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value)};
};

function practiceMenu(store=storage()){
  const prefs=readPracticePreferences(store);
  const state={...prefs,ui:prefs.feedback,trainer:{latencyMs:0},additionalPracticeTrackIds:[],
    inputMode:'single-channel',midi:{activeInputId:'',ignoreBriefErrors:false}};
  const fields=new Map(['tolerance','feedback'].map(key=>['practice-'+key+'-summary',{textContent:''}]));
  const doc={getElementById:id=>fields.get(id)??null};
  function summary(key){
    syncPracticeMenuSummary(state,doc);
    return fields.get('practice-'+key+'-summary').textContent;
  }
  return {state,summary};
}

test('first-use preferences enable grading feedback with measure highlighting off, Realtime and One at a time; unavailable storage remains usable', () => {
  const expected = {groupChordStrums:true,ringingBeforeRake:false,partialAfterRake:false,recoverMissedRake:false,countInOnPlay:true,countInOnResume:true,countInAfterBreak:true,countInOnLoop:false,mode:'realtime', feedback:{highlightCurrentMeasure:false,showNotationFeedback:true,showTabCircles:true,showTabMistakes:true,inferPolyMistakes:true}, waitChord:{mode:'collect',windowMs:200},extraStringTolerance:'internal',heldNoteTolerance:'two',filterHexSpikes:true,filterHexSemitones:false,pitchSettlingMs:65,filterScoreRange:false,allowWrittenBendRanges:true,bendAccuracy:'forgiving',showBendFeedback:true,slideGuitar:'standard',slideGaugeFretted:'written',slideGaugeBottleneck:'all'};
  for (const store of [storage(), storage('{invalid'), {getItem(){throw Error('denied');}}]) assert.deepEqual(readPracticePreferences(store),expected);
  assert.doesNotThrow(()=>savePracticePreferences({mode:'wait',ui:expected.feedback,waitChord:expected.waitChord},{setItem(){throw Error('quota');}}));
});

test('saved true/false choices, Wait and Together timing survive a fresh read without session data', () => {
  const store=storage();
  const state={mode:'wait',ui:{highlightCurrentMeasure:true,showNotationFeedback:false,showTabCircles:true,showTabMistakes:false,inferPolyMistakes:true,zoomPercent:150},waitChord:{mode:'together',windowMs:275},trainer:{results:'private session'}};
  savePracticePreferences(state,store);
  assert.deepEqual(readPracticePreferences(store),{groupChordStrums:true,ringingBeforeRake:false,partialAfterRake:false,recoverMissedRake:false,countInOnPlay:true,countInOnResume:true,countInAfterBreak:true,countInOnLoop:false,mode:state.mode,feedback:Object.fromEntries(FEEDBACK_PREFERENCE_KEYS.map(key=>[key,state.ui[key]])),waitChord:state.waitChord,extraStringTolerance:'internal',heldNoteTolerance:'two',filterHexSpikes:true,filterHexSemitones:false,pitchSettlingMs:65,filterScoreRange:false,allowWrittenBendRanges:true,bendAccuracy:'forgiving',showBendFeedback:true,slideGuitar:'standard',slideGaugeFretted:'written',slideGaugeBottleneck:'all'});
  const raw=JSON.parse(store.getItem(PRACTICE_PREFERENCES_KEY));
  assert.deepEqual(Object.keys(raw).sort(),['bendAccuracy','countInAfterBreak','countInOnLoop','countInOnPlay','countInOnResume','extraStringTolerance','feedback','filterHexSemitones','filterHexSpikes','filterScoreRange','groupChordStrums','heldNoteTolerance','mode','partialAfterRake','pitchSettlingMs','recoverMissedRake','ringingBeforeRake','showBendFeedback','slideGaugeBottleneck','slideGaugeFretted','slideGuitar','waitChord']);
  assert.equal(raw.feedback.zoomPercent,undefined);
  state.countInOnPlay=false;state.countInAfterBreak=true;state.ui.inferPolyMistakes=false;state.waitChord.mode='collect';state.mode='realtime';savePracticePreferences(state,store);
  assert.equal(readPracticePreferences(store).countInOnPlay,false);
  assert.equal(readPracticePreferences(store).countInAfterBreak,true);
  assert.equal(readPracticePreferences(store).feedback.inferPolyMistakes,false);
  assert.equal(readPracticePreferences(store).waitChord.mode,'collect');
  assert.equal(readPracticePreferences(store).mode,'realtime');
  for(const enabled of [true,false]){
    savePracticePreferences({...state,ringingBeforeRake:enabled,partialAfterRake:!enabled,recoverMissedRake:enabled},store);
    const saved=readPracticePreferences(store);
    assert.deepEqual([saved.ringingBeforeRake,saved.partialAfterRake,saved.recoverMissedRake],[enabled,!enabled,enabled]);
  }
});

test('disabled dropdowns retain separate choices across profiles and reload without enabling grading',()=>{
  const store=storage();
  const load=()=>{
    const prefs=readPracticePreferences(store);
    const state={...prefs,ui:prefs.feedback,inputMode:'hex-6ch',
      midi:{activeInputId:'f',availableInputs:[{id:'f',name:'TriplePlay Connect'}]}};
    const profiles=createToleranceProfiles(state,store);
    profiles.sync(state);
    return {state,profiles};
  };
  const off={heldNoteTolerance:'off',extraStringTolerance:'off',pitchSettlingMs:0};
  const realtime={heldNoteTolerance:'one',extraStringTolerance:'internal',pitchSettlingMs:40};
  const wait={heldNoteTolerance:'five',extraStringTolerance:'all',pitchSettlingMs:100};
  let {state,profiles}=load();
  for(const [mode,values] of [['realtime',realtime],['wait',wait]]){
    state.mode=mode;profiles.sync(state);
    Object.assign(state,values);profiles.save(state);
    Object.assign(state,off);profiles.save(state);
  }
  ({state,profiles}=load());
  for(const [mode,values] of [['wait',wait],['realtime',realtime],['wait',wait]]){
    state.mode=mode;profiles.sync(state);
    for(const key of Object.keys(off)){
      assert.equal(state[key],off[key]);
      assert.equal(profiles.choice(key),values[key]);
    }
    assert(!('inactiveChoices' in state));
  }
});

test('invalid remembered choices fall back to valid values without overriding a saved off switch',()=>{
  const store=storage(JSON.stringify({heldNoteTolerance:'off',extraStringTolerance:'off',pitchSettlingMs:0,
    inactiveChoices:{heldNoteTolerance:'ten',extraStringTolerance:'off',pitchSettlingMs:150}}));
  const state=readPracticePreferences(store),profiles=createToleranceProfiles(state,store);
  assert.equal(profiles.choice('heldNoteTolerance'),'two');
  assert.equal(profiles.choice('extraStringTolerance'),'internal');
  assert.equal(profiles.choice('pitchSettlingMs'),65);
  assert.deepEqual([state.heldNoteTolerance,state.extraStringTolerance,state.pitchSettlingMs],['off','off',0]);
});

test('Fishman Wait defaults and edits survive reload independently of Poly and Realtime',()=>{
  const store=storage();
  function load(){
    const state={...readPracticePreferences(store),ui:{},inputMode:'hex-6ch',
      midi:{activeInputId:'f',availableInputs:[{id:'f',name:'TriplePlay Connect'}]}};
    return {state,profile:createToleranceProfiles(state,store)};
  }
  let {state,profile}=load();
  profile.save(state); // Saving an unrelated setting before connecting must preserve first-use defaults.
  state.mode='wait';profile.sync(state);
  assert.deepEqual([state.extraStringTolerance,state.heldNoteTolerance,state.filterScoreRange,state.partialAfterRake,state.ringingBeforeRake],['all','four',true,true,true]);
  assert.equal(state.filterHexSemitones,false);
  state.partialAfterRake=false;state.filterHexSemitones=true;profile.save(state);
  ({state,profile}=load());profile.sync(state);
  assert.equal(state.partialAfterRake,false);assert.equal(state.ringingBeforeRake,true);
  assert.equal(state.filterHexSemitones,true);
  state.inputMode='single-channel';profile.sync(state);
  assert.equal(state.filterHexSemitones,false);
  assert.equal(state.extraStringTolerance,'internal');assert.equal(state.ringingBeforeRake,false);
  state.inputMode='hex-6ch';state.mode='realtime';profile.sync(state);
  assert.equal(state.filterScoreRange,false);
  state.mode='wait';profile.sync(state);assert.equal(state.filterScoreRange,true);
  assert.equal(state.filterHexSemitones,true);
});

test('legacy Fishman choices override the new defaults field by field',()=>{
  const store=storage(JSON.stringify({extraStringTolerance:'off',partialAfterRake:false}));
  const state={...readPracticePreferences(store),mode:'wait',inputMode:'hex-6ch',
    midi:{activeInputId:'1',availableInputs:[{id:'1',manufacturer:'Fishman'}]}};
  createToleranceProfiles(state,store).sync(state);
  assert.deepEqual([state.extraStringTolerance,state.partialAfterRake,state.ringingBeforeRake],['off',false,true]);
});

test('existing Fishman Hex Wait choices survive the new Chords defaults without rewriting saved settings',()=>{
  const previous={heldNoteTolerance:'two',extraStringTolerance:'all',ringingBeforeRake:true,partialAfterRake:true,
    filterHexSpikes:true,filterHexSemitones:false,filterScoreRange:true,allowWrittenBendRanges:true};
  for(const heldNoteTolerance of ['two','multiple','off','three','four','five']){
    const fishmanHexWait={...previous,heldNoteTolerance};
    const saved=JSON.stringify({mode:'wait',fishmanHexWait}),store=storage(saved);
    const {state,summary}=practiceMenu(store);
    state.inputMode='hex-6ch';
    state.midi={activeInputId:'fishman',availableInputs:[{id:'fishman',name:'TriplePlay Connect'}],ignoreBriefErrors:true,minErrorMs:35};
    const profiles=createToleranceProfiles(state,store);
    profiles.sync(state);
    state.midi.activeInputId='';profiles.sync(state);
    state.midi.activeInputId='fishman';profiles.sync(state);
    assert.equal(state.heldNoteTolerance,heldNoteTolerance==='multiple'?'two':heldNoteTolerance);
    assert.equal(state.recoverMissedRake,false);
    assert.equal(state.midi.minErrorMs,35);
    assert.equal(state.midi.ignoreBriefErrors,true);
    assert.equal(summary('tolerance'),'Custom');
    assert.equal(store.getItem(PRACTICE_PREFERENCES_KEY),saved);
  }
});

test('invalid stored fields fall back individually while valid choices survive', () => {
  const loaded=readPracticePreferences(storage(JSON.stringify({mode:'follow',feedback:{highlightCurrentMeasure:'true',showNotationFeedback:false,showTabCircles:'false',showTabMistakes:0,inferPolyMistakes:null},waitChord:{mode:'together',windowMs:1001}})));
  assert.deepEqual(loaded,{groupChordStrums:true,ringingBeforeRake:false,partialAfterRake:false,recoverMissedRake:false,countInOnPlay:true,countInOnResume:true,countInAfterBreak:true,countInOnLoop:false,mode:'realtime',feedback:{highlightCurrentMeasure:false,showNotationFeedback:false,showTabCircles:true,showTabMistakes:true,inferPolyMistakes:true},waitChord:{mode:'together',windowMs:200},extraStringTolerance:'internal',heldNoteTolerance:'two',filterHexSpikes:true,filterHexSemitones:false,pitchSettlingMs:65,filterScoreRange:false,allowWrittenBendRanges:true,bendAccuracy:'forgiving',showBendFeedback:true,slideGuitar:'standard',slideGaugeFretted:'written',slideGaugeBottleneck:'all'});
  for(const windowMs of ['275',null,-1])assert.equal(readPracticePreferences(storage(JSON.stringify({waitChord:{mode:'bad',windowMs}}))).waitChord.windowMs,200);
});

test('new tolerance defaults preserve earlier saved strict choices and independent feedback/filter choices', () => {
  const store=storage(JSON.stringify({heldNoteTolerance:'one',extraStringTolerance:'off',filterHexSpikes:false,filterScoreRange:true,
    feedback:{showNotationFeedback:false,showTabCircles:false,showTabMistakes:false,inferPolyMistakes:false}}));
  const saved=readPracticePreferences(store);
  assert.equal(saved.heldNoteTolerance,'one');assert.equal(saved.extraStringTolerance,'off');
  assert.equal(saved.filterHexSpikes,false);assert.equal(saved.filterScoreRange,true);
  assert.ok(FEEDBACK_PREFERENCE_KEYS.every(key=>saved.feedback[key]===false));
  savePracticePreferences({...saved,ui:saved.feedback},store);
  assert.deepEqual(readPracticePreferences(store),saved);
  assert.equal(readPracticePreferences(storage(JSON.stringify({allowMutedStringNoise:false}))).extraStringTolerance,'off','legacy disabled setting remains disabled');
  assert.equal(readPracticePreferences(storage(JSON.stringify({mode:'wait'}))).heldNoteTolerance,'two','missing fields receive new defaults');
});

test('written bend preference defaults on for earlier saves and preserves an explicit saved off',()=>{
  for(const value of [undefined,null,'false',0]) {
    assert.equal(readPracticePreferences(storage(JSON.stringify({allowWrittenBendRanges:value}))).allowWrittenBendRanges,true);
  }
  const store=storage(JSON.stringify({mode:'wait',heldNoteTolerance:'one',filterHexSpikes:false,allowWrittenBendRanges:false}));
  const saved=readPracticePreferences(store);
  assert.equal(saved.allowWrittenBendRanges,false);
  savePracticePreferences({...saved,ui:saved.feedback},store);
  assert.deepEqual(readPracticePreferences(store),saved);
  savePracticePreferences({...saved,ui:saved.feedback,bendAccuracy:'forgiving'},store);
  assert.equal(readPracticePreferences(store).allowWrittenBendRanges,true);
  assert.equal(readPracticePreferences(store).heldNoteTolerance,'one');
  assert.equal(readPracticePreferences(store).filterHexSpikes,false);
});

test('accuracy and live display persist independently of mode and an older Hex Wait override',()=>{
  const store=storage(JSON.stringify({fishmanHexWait:{allowWrittenBendRanges:false}}));
  assert.equal(readPracticePreferences(store).bendAccuracy,'written');
  for(const bendAccuracy of ['accurate','written','moderate','forgiving']){
    const saved=readPracticePreferences(store);
    savePracticePreferences({...saved,ui:saved.feedback,bendAccuracy,showBendFeedback:false},store);
    const restored=readPracticePreferences(store);
    assert.equal(restored.bendAccuracy,bendAccuracy);
    assert.equal(restored.allowWrittenBendRanges,bendAccuracy!=='written');
    assert.equal(restored.showBendFeedback,false);
  }
});

test('slide choices are separate from bend accuracy and profile-specific presets',()=>{
  for(const mode of ['precise','balanced','forgiving','standard']){
    const store=storage(JSON.stringify({slideGuitar:mode,bendAccuracy:'accurate',showSlideFeedback:false,
      fishmanHexWait:{slideGuitar:'standard',showSlideFeedback:true}}));
    const prefs=readPracticePreferences(store);
    assert.equal(prefs.slideGuitar,mode);
    assert.equal(prefs.slideGaugeFretted,'written');
    assert.equal(prefs.slideGaugeBottleneck,'off');
    assert.equal(prefs.bendAccuracy,'accurate');
    assert.equal(prefs.showBendFeedback,true);
    savePracticePreferences({...prefs,ui:prefs.feedback},store);
    assert.deepEqual(readPracticePreferences(store),prefs);
  }
  for(const slideGuitar of [null,'bad','constructor',['precise'],45])
    assert.equal(readPracticePreferences(storage(JSON.stringify({slideGuitar}))).slideGuitar,'standard');
});

test('remembered slide dropdowns never activate grading or a hidden gauge',()=>{
  const slideChoices={slideGuitar:'precise',slideGaugeFretted:'all',slideGaugeBottleneck:'written'};
  const store=storage(JSON.stringify({slideGuitar:'standard',slideGaugeFretted:'off',slideGaugeBottleneck:'off',
    showBendFeedback:false,slideChoices:{...slideChoices,unexpected:true}}));
  const prefs=readPracticePreferences(store);
  assert.deepEqual(prefs.slideChoices,slideChoices);
  assert.equal(prefs.slideGuitar,'standard');
  assert.equal(slideGaugeMode(prefs),'off');
  assert.equal(slideGaugeMode({...prefs,slideGuitar:'precise'}),'off');
  assert.equal(prefs.showBendFeedback,false);
  createToleranceProfiles(prefs,store).save({...prefs,ui:prefs.feedback});
  assert.deepEqual(readPracticePreferences(store),prefs);
  const invalid=storage(JSON.stringify({slideChoices:{slideGuitar:'bad',slideGaugeFretted:'off',slideGaugeBottleneck:1}}));
  assert.equal(readPracticePreferences(invalid).slideChoices,undefined);
});

test('slide gauge defaults and migration preserve valid choices independently',()=>{
  for(const showSlideFeedback of [undefined,true,false,'false',null]){
    const store=storage(JSON.stringify({showSlideFeedback}));
    const prefs=readPracticePreferences(store);
    assert.equal(slideGaugeMode(prefs),'written');
    assert.equal(slideGaugeMode({...prefs,slideGuitar:'balanced'}),showSlideFeedback===false?'off':'all');
    savePracticePreferences({...prefs,ui:prefs.feedback},store);
    assert.equal('showSlideFeedback' in JSON.parse(store.getItem(PRACTICE_PREFERENCES_KEY)),false);
    assert.deepEqual(readPracticePreferences(store),prefs);
  }
  for(const invalid of [null,false,'constructor','standard',0,['all']]){
    const load=values=>readPracticePreferences(storage(JSON.stringify(values)));
    assert.equal(load({slideGaugeFretted:invalid}).slideGaugeFretted,'written');
    assert.equal(load({slideGaugeBottleneck:invalid}).slideGaugeBottleneck,'all');
    assert.equal(slideGaugeKey(invalid),'slideGaugeFretted');
  }
  const updated=readPracticePreferences(storage(JSON.stringify({
    showSlideFeedback:false,slideGaugeBottleneck:'written',slideGaugeFretted:'off'
  })));
  assert.equal(updated.slideGaugeBottleneck,'written');
  assert.equal(updated.slideGaugeFretted,'off');
});

test('fretted, bottleneck and bend gauge settings round-trip independently across practice profiles',()=>{
  const choices=['off','written','all'];
  for(const fretted of choices)for(const bottleneck of choices)for(const bends of [true,false]){
    const store=storage();
    const {state,summary}=practiceMenu(store);
    state.midi={activeInputId:'f',availableInputs:[{id:'f',name:'TriplePlay Connect'}]};
    const profiles=createToleranceProfiles(state,store);
    state[slideGaugeKey('standard')]=fretted;
    state[slideGaugeKey('precise')]=bottleneck;
    state.showBendFeedback=bends;
    for(const mode of ['wait','realtime'])for(const inputMode of ['hex-6ch','single-channel']){
      Object.assign(state,{mode,inputMode});
      profiles.sync(state);
      assert.equal(summary('tolerance'),mode==='wait' && inputMode==='hex-6ch'?'Custom':'General');
      profiles.save(state);
      const restored=readPracticePreferences(store);
      assert.equal(restored.showBendFeedback,bends);
      assert.equal(restored.bendAccuracy,'forgiving');
      assert.equal(restored.slideGuitar,'standard');
      assert.equal(slideGaugeMode(restored),fretted);
      for(const slideGuitar of ['precise','balanced','forgiving'])
        assert.equal(slideGaugeMode({...restored,slideGuitar}),bottleneck);
      const profile=JSON.parse(store.getItem(PRACTICE_PREFERENCES_KEY)).fishmanHexWait;
      assert.ok(!['showBendFeedback','slideGaugeFretted','slideGaugeBottleneck'].some(key=>key in profile));
    }
  }
});

test('collapsed MIDI tolerance shows the matching presets or Custom as the input changes',()=>{
  const {state,summary}=practiceMenu();
  assert.equal(summary('tolerance'),'General');
  state.inputMode='hex-6ch';
  assert.equal(summary('tolerance'),'General');
  state.allowWrittenBendRanges=false;
  state.bendAccuracy='written';
  assert.equal(summary('tolerance'),'General');
  state.allowWrittenBendRanges=true;
  state.midi.ignoreBriefErrors=true;
  assert.equal(summary('tolerance'),'General','the per-device filter only applies with an active input');
  state.midi.activeInputId='guitar';
  assert.equal(summary('tolerance'),'Custom');
});

test('a saved combined count migrates to both switches and each can then be saved independently',()=>{
  for(const enabled of [true,false]){
    const store=storage(JSON.stringify({countInOnPlay:enabled,countInAfterBreak:enabled}));
    const state=readPracticePreferences(store);
    assert.equal(state.countInOnPlay,enabled);
    assert.equal(state.countInOnResume,enabled);
    assert.equal(state.countInAfterBreak,enabled);
    savePracticePreferences({...state,ui:state.feedback,countInOnResume:!enabled,
      practiceLoop:{countIn:true,enabled:true,startIndex:1,endIndex:2}},store);
    assert.deepEqual(readPracticePreferences(store),{...state,countInOnResume:!enabled,countInOnLoop:true});
    assert.equal(JSON.parse(store.getItem(PRACTICE_PREFERENCES_KEY)).practiceLoop,undefined);
  }
});

test('feedback summary follows independent choices and temporarily omits unavailable fret numbers',()=>{
  const {state,summary}=practiceMenu();
  assert.equal(summary('feedback'),'Staff · Tab · Frets');
  state.additionalPracticeTrackIds=['1'];
  assert.equal(summary('feedback'),'Staff · Tab');
  state.ui.showTabCircles=false;
  state.ui.showNotationFeedback=false;
  assert.equal(summary('feedback'),'Off');
  state.additionalPracticeTrackIds=[];
  assert.equal(summary('feedback'),'Frets');
  state.ui.showTabMistakes=false;
  assert.equal(summary('feedback'),'Off');
  assert.equal(state.ui.inferPolyMistakes,true);
});
