import {slideMode} from './slide-practice.js';

// One display choice for fretted playing and one shared by all bottleneck
// tolerances. Neither participates in MIDI tolerance or grading.
export const slideGaugeKey=mode=>slideMode(mode)==='standard'?'slideGaugeFretted':'slideGaugeBottleneck';

function choice(state,key){
  const value=state?.[key];
  if(['off','written','all'].includes(value))return value;
  if(key==='slideGaugeFretted')return 'written';
  // The former checkbox was available only in slide guitar mode.
  return state?.showSlideFeedback===false?'off':'all';
}

export const slideGaugeMode=state=>choice(state,slideGaugeKey(state.slideGuitar));

export function slideGaugeSettings(state){
  return {slideGaugeFretted:choice(state,'slideGaugeFretted'),
    slideGaugeBottleneck:choice(state,'slideGaugeBottleneck')};
}
