import {briefErrorMs} from './brief-error-filter.js';
import {validPitchRange} from './midi-pitch.js';
// Device identity/validated browser preferences only; no MIDI or grading calls.
export const MIDI_DEVICES_KEY='gts.midiDevices';
export const MIDI_DEVICE_DEFAULTS={inputMode:'single-channel',singleChannel:'any',hexChannelBase:1,
  hexChannelReverse:false,pitchBendRange:12,latencyMs:0,ignoreBriefErrors:false,minErrorMs:30};
const identity=input=>input && typeof input.id==='string' && input.id.length>0
  ?{id:input.id,name:typeof input.name==='string'?input.name:'',manufacturer:typeof input.manufacturer==='string'?input.manufacturer:''}:null;
const normalized=s=>typeof s==='string'?s.trim().toLowerCase():'';
// The inventory substitutes this label for unnamed Web MIDI ports.
function portName(input) {
  const name=normalized(input.name);
  return name==='unknown midi input'?'':name;
}
const sameLabel=(a,b)=>portName(a)===portName(b) && normalized(a.manufacturer)===normalized(b.manufacturer);
const samePort=(a,b)=>a.id===b.id && sameLabel(a,b);
function musicalConnect(input) {
  const text=portName(input);
  return /\b(?:fishman|triple[\s-]*play)[\s-]+connect\b/.test(text) &&
    !/\b(?:control|setup|editor|daw|ctl|thru|loopback)\b|\b(?:midi\s*in|midi|port|input|connect)[\s-]*2\b/.test(text);
}
export function validateMidiSettings(value={}) {
  const s={...MIDI_DEVICE_DEFAULTS};
  if(['single-channel','hex-6ch'].includes(value?.inputMode))s.inputMode=value.inputMode;
  if(value?.singleChannel==='any' || typeof value?.singleChannel==='string' && /^(?:[1-9]|1[0-6])$/.test(value.singleChannel))s.singleChannel=value.singleChannel;
  if(typeof value?.hexChannelReverse==='boolean')s.hexChannelReverse=value.hexChannelReverse;
  if(Number.isInteger(value?.hexChannelBase))s.hexChannelBase=value.hexChannelBase;
  s.hexChannelBase=Math.max(s.hexChannelReverse?6:1,Math.min(s.hexChannelReverse?16:11,s.hexChannelBase));
  if(validPitchRange(value?.pitchBendRange))s.pitchBendRange=value.pitchBendRange;
  if(Number.isFinite(value?.latencyMs))s.latencyMs=Math.max(0,Math.min(1000,value.latencyMs));
  if(typeof value?.ignoreBriefErrors==='boolean')s.ignoreBriefErrors=value.ignoreBriefErrors;
  s.minErrorMs=briefErrorMs(value?.minErrorMs);
  return s;
}
export class MidiDevicePreferences {
  constructor(storage) {
    this.storage=storage;this.profiles=[];this.lastInput=null;this.firstUse=false;
    try {
      this.storage??=globalThis.window?.localStorage??globalThis.localStorage;
      // No stored choice differs from a stored null lastInput (explicit None).
      const raw=this.storage?.getItem(MIDI_DEVICES_KEY);
      this.firstUse=raw==null;
      const data=JSON.parse(raw??'null');
      if(data?.version!==1)return;
      this.lastInput=identity(data.lastInput);
      if(Array.isArray(data.profiles))for(const entry of data.profiles.slice(-64)) {
        const device=identity(entry?.device);if(!device)continue;
        this.profiles=this.profiles.filter(p=>!samePort(p.device,device));
        this.profiles.push({device,settings:validateMidiSettings(entry.settings)});
      }
    }catch{/* Blocked/invalid storage still permits an in-memory session. */}
  }
  persist() {
    try{this.storage?.setItem(MIDI_DEVICES_KEY,JSON.stringify({version:1,lastInput:this.lastInput,profiles:this.profiles}));}catch{}
  }
  profile(input) {return this.profiles.find(p=>samePort(p.device,input))??null;}
  // A browser can renumber a device or recycle an old ID for another
  // device. Move a profile only if there is exactly one possible pairing.
  uniqueMatch(input,inputs) {
    if(!portName(input))return null;
    const live=inputs.filter(d=>sameLabel(d,input));
    const saved=this.profiles.filter(p=>sameLabel(p.device,input));
    return live.length===1 && saved.length===1?{device:live[0],profile:saved[0]}:null;
  }
  resolve(inputs,initialInventory=false) {
    if(this.lastInput){
      const previousId=this.lastInput.id;
      const device=inputs.find(p=>samePort(p,this.lastInput));
      if(device)return {device,settings:this.profile(device)?.settings??MIDI_DEVICE_DEFAULTS,previousId};
      const match=this.uniqueMatch(this.lastInput,inputs);
      if(match && match.profile.device.id===previousId)
        return {device:match.device,settings:match.profile.settings,previousId};
    }
    // Older browser profiles may already have several IDs for a Connect.
    // If we can't identify the old port, use the single music input at
    // startup without guessing which old calibration it should inherit.
    if(initialInventory && (this.firstUse || this.lastInput && musicalConnect(this.lastInput))){
      const matches=inputs.filter(musicalConnect);
      if(matches.length===1)return {device:matches[0],...this.forSelection(matches[0],inputs,true)};
    }
    return null;
  }
  forSelection(input,inputs,connectStartup=false) {
    const profile=this.profile(input)??this.uniqueMatch(input,inputs)?.profile;
    if(profile)return {settings:profile.settings,previousId:profile.device.id};
    // Only copy the tolerance choice. Pitch range and latency start fresh.
    const settings={...MIDI_DEVICE_DEFAULTS};
    if(connectStartup)Object.assign(settings,{inputMode:'hex-6ch',hexChannelBase:6,hexChannelReverse:true});
    const last=this.profiles.at(-1)?.settings;
    if(last){
      settings.ignoreBriefErrors=last.ignoreBriefErrors;
      settings.minErrorMs=last.minErrorMs;
    }
    return {settings,previousId:input.id};
  }
  remember(input,settings,preferred=false,previousId=input.id) {
    const device=identity(input);if(!device)return;
    this.firstUse=false;
    this.profiles=this.profiles.filter(p=>!(sameLabel(p.device,device) &&
      (p.device.id===device.id || p.device.id===previousId)));
    this.profiles.push({device,settings:validateMidiSettings(settings)});this.profiles=this.profiles.slice(-64);
    if(preferred)this.lastInput=device;
    this.persist();
  }
  selectNone(){this.firstUse=false;this.lastInput=null;this.persist();}
}
