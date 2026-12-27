// Small browser preferences only; no session results, transport or native API calls.
import {tolerancePresets} from './tolerance-presets.js';
import {validHeldNoteTolerance} from './held-note-tolerance.js';
import {validPitchSettling} from './midi-pitch.js';
import {slideMode} from './slide-practice.js';
import {slideGaugeSettings} from './slide-gauge-settings.js';
import {bendAccuracy} from './bend-practice.js';
export const PRACTICE_PREFERENCES_KEY = 'gts.practicePreferences';
const feedbackDefaults = {
  highlightCurrentMeasure: false,
  showNotationFeedback: true,
  showTabCircles: true,
  showTabMistakes: true,
  inferPolyMistakes: true,
};
export const FEEDBACK_PREFERENCE_KEYS = Object.keys(feedbackDefaults);

const fishmanDefaults = tolerancePresets.Chords;

// Last dropdown selections are display preferences. Only the existing
// slideGuitar and slideGauge* values control practice and gauge visibility.
function slideChoices(saved){
  if(!saved)return;
  const choices={};
  const mode=slideMode(saved.slideGuitar);
  if(mode!=='standard')choices.slideGuitar=mode;
  for(const key of ['slideGaugeFretted','slideGaugeBottleneck']){
    if(['written','all'].includes(saved[key]))choices[key]=saved[key];
  }
  return Object.keys(choices).length?choices:undefined;
}

// An unchecked control still displays its last choice. Store that separately
// from the off/0 values used by grading and named presets.
function inactiveChoices(values,previous,defaults){
  const choices={};
  for(const key of ['heldNoteTolerance','extraStringTolerance','pitchSettlingMs']){
    const off=key==='pitchSettlingMs'?0:'off';
    if(values[key]!==off)continue;
    const value=previous?.[key]===off?previous.inactiveChoices?.[key]:previous?.[key];
    const valid=key==='pitchSettlingMs'?validPitchSettling(value):
      key==='heldNoteTolerance'?validHeldNoteTolerance(value):['internal','all'].includes(value);
    choices[key]=valid && value!==off?value:defaults[key];
  }
  return Object.keys(choices).length?choices:undefined;
}

// Old versions saved all these fields together. A saved false may be an
// intentional stricter choice, so migrate every valid stored field.
export function createToleranceProfiles(generalPreferences, storage) {
  const pick = state => Object.fromEntries(Object.keys(fishmanDefaults).map(key=>[key,state[key]]));
  let general=pick(generalPreferences), fishman={...fishmanDefaults}, active=false;
  try {
    storage ??= globalThis.window?.localStorage;
    const saved=JSON.parse(storage?.getItem(PRACTICE_PREFERENCES_KEY)??'null');
    const profile=saved?.fishmanHexWait??saved;
    // Existing profiles keep their original Wait behavior until the player opts in.
    if(profile && typeof profile.recoverMissedRake!=='boolean')fishman.recoverMissedRake=false;
    for(const key of Object.keys(fishman)){
      const value=profile?.[key];
      if(key==='heldNoteTolerance' && value==='multiple'){
        fishman[key]='two';
        continue;
      }
      if(key==='pitchSettlingMs'){
        if(validPitchSettling(value))fishman[key]=value;
        continue;
      }
      if(typeof fishman[key]==='boolean' ? typeof value==='boolean' :
          key==='heldNoteTolerance'?validHeldNoteTolerance(value):['off','internal','all'].includes(value))fishman[key]=value;
    }
    if(profile===saved && typeof saved?.allowMutedStringNoise==='boolean' && !saved.extraStringTolerance)
      fishman.extraStringTolerance=general.extraStringTolerance;
    general.inactiveChoices=inactiveChoices(general,saved,tolerancePresets.General);
    fishman.inactiveChoices=inactiveChoices(fishman,profile,fishmanDefaults);
  } catch { /* Use in-memory settings when storage is unavailable. */ }
  function remember(state){
    const values=pick(state);
    values.inactiveChoices=inactiveChoices(values,active?fishman:general,active?fishmanDefaults:tolerancePresets.General);
    if(active)fishman=values;else general=values;
  }
  return {
    choice(key){
      const profile=active?fishman:general;
      return profile.inactiveChoices?.[key] ?? (active?fishmanDefaults:tolerancePresets.General)[key];
    },
    sync(state){
      const input=state.midi.availableInputs.find(port=>port.id===state.midi.activeInputId);
      const useFishman=state.mode==='wait' && state.inputMode==='hex-6ch' && Boolean(input) &&
        /fishman|triple[\s-]*play/i.test(`${input.name} ${input.manufacturer}`);
      if(useFishman===active)return false;
      remember(state);
      active=useFishman;
      Object.assign(state,pick(active?fishman:general));
      return true;
    },
    save(state){
      remember(state);
      savePracticePreferences({...state,...general},storage,fishman);
    },
  };
}

export function readPracticePreferences(storage) {
  const defaults = {...tolerancePresets.General, countInOnPlay:true, countInOnResume:true, countInAfterBreak:true, countInOnLoop:false, mode: 'realtime',
    bendAccuracy:'forgiving',showBendFeedback:true,allowWrittenBendRanges:true,
    slideGuitar:'standard',...slideGaugeSettings(),
    feedback:{...feedbackDefaults}, waitChord:{mode:'collect',windowMs:200}};
  try {
    storage ??= globalThis.window?.localStorage;
    const saved = JSON.parse(storage?.getItem(PRACTICE_PREFERENCES_KEY) ?? 'null');
    for (const key of ['countInOnPlay','countInAfterBreak','countInOnLoop','filterHexSemitones','partialAfterRake','recoverMissedRake','ringingBeforeRake','groupChordStrums']) {
      if (typeof saved?.[key] === 'boolean') defaults[key] = saved[key];
    }
    // Older profiles used the Play checkbox for both starting and resuming.
    defaults.countInOnResume = typeof saved?.countInOnResume === 'boolean' ? saved.countInOnResume : defaults.countInOnPlay;
    if (['realtime', 'wait'].includes(saved?.mode)) defaults.mode = saved.mode;
    if(['off','internal','all'].includes(saved?.extraStringTolerance))defaults.extraStringTolerance=saved.extraStringTolerance;
    else if(typeof saved?.allowMutedStringNoise==='boolean')defaults.extraStringTolerance=saved.allowMutedStringNoise?'all':'off';
    if(validHeldNoteTolerance(saved?.heldNoteTolerance))defaults.heldNoteTolerance=saved.heldNoteTolerance;
    else if(saved?.heldNoteTolerance==='multiple')defaults.heldNoteTolerance='two';
    if(typeof saved?.filterScoreRange==='boolean')defaults.filterScoreRange=saved.filterScoreRange;
    if(typeof saved?.filterHexSpikes==='boolean')defaults.filterHexSpikes=saved.filterHexSpikes;
    if(validPitchSettling(saved?.pitchSettlingMs))defaults.pitchSettlingMs=saved.pitchSettlingMs;
    // The former checkbox could be saved separately in Fishman Hex Wait.
    // Preserve an explicit opt-out when migrating to the shared choice.
    const allow=saved?.allowWrittenBendRanges!==false && saved?.fishmanHexWait?.allowWrittenBendRanges!==false;
    defaults.bendAccuracy=bendAccuracy(saved?.bendAccuracy,allow);
    defaults.allowWrittenBendRanges=defaults.bendAccuracy!=='written';
    defaults.showBendFeedback=saved?.showBendFeedback!==false;
    defaults.slideGuitar=slideMode(saved?.slideGuitar);
    const remembered=slideChoices(saved?.slideChoices);
    if(remembered)defaults.slideChoices=remembered;
    Object.assign(defaults,slideGaugeSettings(saved));
    for (const key of FEEDBACK_PREFERENCE_KEYS) {
      if (typeof saved?.feedback?.[key] === 'boolean') defaults.feedback[key] = saved.feedback[key];
    }
    if (['collect', 'together'].includes(saved?.waitChord?.mode)) defaults.waitChord.mode = saved.waitChord.mode;
    const windowMs = saved?.waitChord?.windowMs;
    if (typeof windowMs === 'number' && Number.isFinite(windowMs) && windowMs >= 50 && windowMs <= 1000) defaults.waitChord.windowMs = windowMs;
  } catch { /* Missing, invalid or inaccessible storage uses first-use defaults. */ }
  return defaults;
}

export function savePracticePreferences(state, storage, fishmanHexWait) {
  try {
    storage ??= globalThis.window?.localStorage;
    storage?.setItem(PRACTICE_PREFERENCES_KEY, JSON.stringify({
      mode: state.mode,
      inactiveChoices:state.inactiveChoices,
      fishmanHexWait,
      groupChordStrums:state.groupChordStrums!==false,
      ringingBeforeRake:state.ringingBeforeRake===true,
      partialAfterRake:state.partialAfterRake===true,
      recoverMissedRake:state.recoverMissedRake===true,
      countInOnPlay: state.countInOnPlay !== false,
      countInOnResume: state.countInOnResume !== false,
      countInAfterBreak: state.countInAfterBreak !== false,
      countInOnLoop: state.practiceLoop?.countIn === true,
      feedback: Object.fromEntries(FEEDBACK_PREFERENCE_KEYS.map(key => [key, state.ui[key]])),
      waitChord: {...state.waitChord},
      extraStringTolerance: ['off','internal','all'].includes(state.extraStringTolerance)?state.extraStringTolerance:'internal',
      heldNoteTolerance:validHeldNoteTolerance(state.heldNoteTolerance)?state.heldNoteTolerance:'two',
      filterHexSpikes: state.filterHexSpikes!==false,
      pitchSettlingMs:validPitchSettling(state.pitchSettlingMs)?state.pitchSettlingMs:tolerancePresets.General.pitchSettlingMs,
      filterHexSemitones: state.filterHexSemitones===true,
      filterScoreRange: state.filterScoreRange===true,
      bendAccuracy:bendAccuracy(state.bendAccuracy,state.allowWrittenBendRanges),
      showBendFeedback:state.showBendFeedback!==false,
      slideGuitar:slideMode(state.slideGuitar),
      slideChoices:slideChoices(state.slideChoices),
      ...slideGaugeSettings(state),
    }));
  } catch { /* Preferences still apply to the current session if storage is unavailable. */ }
}
