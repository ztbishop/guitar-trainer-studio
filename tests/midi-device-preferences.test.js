import test from 'node:test';
import assert from 'node:assert/strict';
import {MidiDevicePreferences,MIDI_DEVICES_KEY,MIDI_DEVICE_DEFAULTS,validateMidiSettings} from '../js/midi-device-preferences.js';
import {AppState} from '../js/app-state.js';
import {initMidiRouter,setActiveMidiInput,saveActiveMidiSettings} from '../js/midi-router.js';

const device=(id,name='TriplePlay')=>({id,name,manufacturer:'Fishman'});
const hex={...MIDI_DEVICE_DEFAULTS,inputMode:'hex-6ch',singleChannel:'9',hexChannelBase:10,hexChannelReverse:true,pitchBendRange:24,latencyMs:87};
const memory=()=>({value:null,getItem(){return this.value;},setItem(key,value){assert.equal(key,MIDI_DEVICES_KEY);this.value=value;}});
const settings=()=>({inputMode:AppState.inputMode,singleChannel:AppState.midi.singleChannel,hexChannelBase:AppState.midi.hexChannelBase,
  hexChannelReverse:AppState.midi.hexChannelReverse,pitchBendRange:AppState.midi.pitchBendRange,latencyMs:AppState.trainer.latencyMs,ignoreBriefErrors:AppState.midi.ignoreBriefErrors,minErrorMs:AppState.midi.minErrorMs});
function apply(s){AppState.inputMode=s.inputMode;AppState.trainer.latencyMs=s.latencyMs;for(const k of ['singleChannel','hexChannelBase','hexChannelReverse','pitchBendRange','ignoreBriefErrors','minErrorMs'])AppState.midi[k]=s[k];}
function port(id,name) {
  return {...device(id,name),state:'connected',type:'input',adds:0,
    addEventListener(_,fn){this.receive=fn;this.adds++;},removeEventListener(){this.receive=null;},close(){return Promise.resolve();},
    send(data){this.receive?.({data,timeStamp:performance.now()});}};
}
async function environment(storage,run) {
  const original=Object.getOwnPropertyDescriptor(globalThis,'navigator'),access={inputs:new Map()};
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{requestMIDIAccess:async()=>access}});
  const init=(options={})=>initMidiRouter({...options,deviceStorage:storage});
  try{await run(access,init);}finally{access.onstatechange=null;if(original)Object.defineProperty(globalThis,'navigator',original);else delete globalThis.navigator;}
}

test('device profiles persist every input setting independently and survive reload',()=>{
  const storage=memory(),p=new MidiDevicePreferences(storage),a=device('a'),b=device('b','Keyboard');
  p.remember(a,hex,true);p.remember(b,{...MIDI_DEVICE_DEFAULTS,singleChannel:'3'},true);
  const restored=new MidiDevicePreferences(storage);
  assert.deepEqual(restored.profile(a).settings,hex);
  assert.equal(restored.profile(b).settings.singleChannel,'3');
  assert.equal(restored.resolve([a,b]).device.id,'b');
  restored.selectNone();assert.equal(new MidiDevicePreferences(storage).resolve([a,b]),null);
  assert.deepEqual(new MidiDevicePreferences(storage).profile(a).settings,hex);
});

test('identity prefers the exact ID and only falls back to an unambiguous matching name/manufacturer',()=>{
  const p=new MidiDevicePreferences(memory()),a=device('old'),replacement=device('new');p.remember(a,hex,true);
  assert.equal(p.resolve([a,replacement]).device.id,'old');
  assert.equal(p.resolve([replacement]).device.id,'new');
  assert.equal(p.resolve([replacement,device('duplicate')]),null);
  assert.equal(p.resolve([{...replacement,manufacturer:'Other'}]),null);
  const match=p.resolve([replacement]);p.remember(match.device,match.settings,true,match.previousId);
  assert.equal(p.profile(a),null);assert.deepEqual(p.profile(replacement).settings,hex);
});

test('malformed or blocked storage is contained and restored settings are validated',()=>{
  const storage=memory();storage.value='{bad';assert.deepEqual(new MidiDevicePreferences(storage).profiles,[]);
  storage.value=JSON.stringify({version:1,lastInput:device('a'),profiles:[null,{device:device('a'),settings:{inputMode:'bad',singleChannel:'17',hexChannelReverse:true,hexChannelBase:99,pitchBendRange:99,latencyMs:-5}}]});
  assert.deepEqual(new MidiDevicePreferences(storage).profile(device('a')).settings,{...MIDI_DEVICE_DEFAULTS,hexChannelReverse:true,hexChannelBase:16});
  const blocked=new MidiDevicePreferences({getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}});
  blocked.remember(device('a'),hex,true);assert.deepEqual(blocked.resolve([device('a')]).settings,hex);
  assert.deepEqual(validateMidiSettings(null),MIDI_DEVICE_DEFAULTS);
});

test('first use leaves loopback unselected, then switches devices with independent saved settings',async()=>{
  await environment(memory(),async(access,init)=>{
    const loop=port('loop','Microsoft default loopback (A)'),usb=port('usb');access.inputs.set(loop.id,loop);access.inputs.set(usb.id,usb);
    AppState.midi.activeInputId='stale';await init();assert.equal(AppState.midi.activeInputId,'');assert.equal(loop.adds,0);
    setActiveMidiInput('usb');apply(hex);saveActiveMidiSettings();
    setActiveMidiInput('loop');assert.deepEqual(settings(),MIDI_DEVICE_DEFAULTS);
    apply({...MIDI_DEVICE_DEFAULTS,singleChannel:'3',latencyMs:20});saveActiveMidiSettings();
    setActiveMidiInput('usb');assert.deepEqual(settings(),hex);
    setActiveMidiInput('loop');assert.equal(AppState.midi.singleChannel,'3');assert.equal(AppState.trainer.latencyMs,20);
  });
});

test('startup before USB connection restores the preferred device before its first note; reconnect does not pick loopback',async()=>{
  const storage=memory();new MidiDevicePreferences(storage).remember(device('usb'),hex,true);
  await environment(storage,async(access,init)=>{
    const loop=port('loop','Microsoft default loopback (A)'),usb=port('usb');access.inputs.set(loop.id,loop);
    let received=[];AppState.midi.activeInputId='';await init({onMidiEvent:e=>received.push(e)});
    assert.equal(AppState.midi.activeInputId,'');assert.match(AppState.ui.midiStatus,/Waiting for TriplePlay/);
    access.inputs.set('usb',usb);access.onstatechange({port:usb});assert.deepEqual(settings(),hex);
    usb.send([0x99,60,100]);assert.equal(received[0].inputMode,'hex-6ch');assert.equal(received[0].stringHint,6);
    usb.send([0x90,65,100]);assert.equal(received.length,1,'restored channel filter applies to the first messages');
    usb.state='disconnected';access.onstatechange({port:usb});assert.equal(AppState.midi.activeInputId,'');assert.equal(loop.adds,0);
    usb.state='connected';access.onstatechange({port:usb});assert.equal(AppState.midi.activeInputId,'usb');assert.deepEqual(settings(),hex);
    await init();assert.equal(AppState.midi.activeInputId,'usb');assert.deepEqual(settings(),hex);
  });
});

test('None cancels waiting, survives reload and later plugging in; manual selection overrides remembered input',async()=>{
  const storage=memory();new MidiDevicePreferences(storage).remember(device('usb'),hex,true);
  await environment(storage,async(access,init)=>{
    const loop=port('loop','Loopback'),usb=port('usb');access.inputs.set('loop',loop);await init();
    setActiveMidiInput('');assert.equal(AppState.ui.midiStatus,'No MIDI input selected');
    access.inputs.set('usb',usb);access.onstatechange({port:usb});assert.equal(AppState.midi.activeInputId,'');
    await init();assert.equal(AppState.midi.activeInputId,'');
    setActiveMidiInput('usb');assert.deepEqual(settings(),hex);
    setActiveMidiInput('loop');usb.state='disconnected';access.onstatechange({port:usb});usb.state='connected';access.onstatechange({port:usb});
    assert.equal(AppState.midi.activeInputId,'loop');
    setActiveMidiInput('');await init();assert.equal(AppState.midi.activeInputId,'');
  });
});

test('a new input inherits only brief-error settings, then saves independently including disabled duration',async()=>{
 const storage=memory();await environment(storage,async(access,init)=>{
  const mg=port('mg','MIDI Guitar'),tp=port('tp');access.inputs.set('mg',mg);access.inputs.set('tp',tp);await init();
  setActiveMidiInput('mg');assert.equal(AppState.midi.ignoreBriefErrors,false);assert.equal(AppState.midi.minErrorMs,30);
  const first={...hex,ignoreBriefErrors:true,minErrorMs:45};
  apply(first);saveActiveMidiSettings();
  setActiveMidiInput('tp');assert.deepEqual(settings(),{...MIDI_DEVICE_DEFAULTS,ignoreBriefErrors:true,minErrorMs:45});
  AppState.midi.minErrorMs=70;saveActiveMidiSettings();setActiveMidiInput('mg');assert.deepEqual(settings(),first);
  AppState.midi.ignoreBriefErrors=false;saveActiveMidiSettings();setActiveMidiInput('tp');setActiveMidiInput('mg');
  assert.equal(AppState.midi.ignoreBriefErrors,false);assert.equal(AppState.midi.minErrorMs,45);
  setActiveMidiInput('');access.inputs.set('another',port('another','Another guitar'));await init();
  setActiveMidiInput('another');assert.deepEqual(settings(),{...MIDI_DEVICE_DEFAULTS,minErrorMs:45});
  setActiveMidiInput('tp');assert.deepEqual(settings(),{...MIDI_DEVICE_DEFAULTS,ignoreBriefErrors:true,minErrorMs:70});
 });
 const p=new MidiDevicePreferences(storage);assert.equal(p.profile(device('mg','MIDI Guitar')).settings.minErrorMs,45);
 for(const value of [null,'30',4,101,NaN,25.5])assert.equal(validateMidiSettings({minErrorMs:value}).minErrorMs,30);
});

const connectHex={...MIDI_DEVICE_DEFAULTS,inputMode:'hex-6ch',hexChannelBase:6,hexChannelReverse:true};
test('first inventory selects a single musical Connect, descending from channel 6, and leaves all controls editable',async()=>{
  for(const label of ['TriplePlay Connect','USB FISHMAN Connect (MIDI)','Fishman Triple Play Connect']){
    await environment(memory(),async(access,init)=>{
      const tp=port('tp',label),keyboard=port('keys','Keyboard'),seen=[];
      for(const item of [keyboard,port('ctrl','TriplePlay Connect Control'),port('second','MIDIIN2 (TriplePlay Connect)'),tp])
        access.inputs.set(item.id,item);
      await init({onMidiEvent:n=>seen.push(n.stringHint)});
      assert.equal(AppState.midi.activeInputId,'tp');assert.deepEqual(settings(),connectHex);
      tp.send([0x95,45,100]);tp.send([0x90,64,100]);tp.send([0x9f,57,100]);
      assert.deepEqual(seen,[6,1]);
      const custom={...MIDI_DEVICE_DEFAULTS,singleChannel:'4',latencyMs:38};
      apply(custom);saveActiveMidiSettings();await init();assert.deepEqual(settings(),custom);
      setActiveMidiInput('keys');await init();assert.equal(AppState.midi.activeInputId,'keys');
      setActiveMidiInput('');await init();assert.equal(AppState.midi.activeInputId,'');
      access.onstatechange({port:tp});assert.equal(AppState.midi.activeInputId,'');
    });
  }
});

test('Connect startup never takes over after hotplug, ambiguity, explicit None or an offline preference',async()=>{
  for(const scenario of ['late','two','none','waiting','control only','unrelated']){
    const storage=memory(),p=new MidiDevicePreferences(storage);
    if(scenario==='none')p.selectNone();
    if(scenario==='waiting')p.remember(device('keys','Keyboard'),hex,true);
    await environment(storage,async(access,init)=>{
      const tp=port('tp','TriplePlay Connect');
      if(scenario==='two')access.inputs.set('other',port('other','Fishman Connect'));
      if(scenario==='control only')access.inputs.set('ctrl',port('ctrl','Fishman Connect Port 2'));
      else if(scenario==='unrelated')access.inputs.set('other',port('other','Fishman TriplePlay Wireless'));
      else if(scenario!=='late')access.inputs.set('tp',tp);
      await init();assert.equal(AppState.midi.activeInputId,'',scenario);
      access.inputs.clear();access.inputs.set('tp',tp);access.onstatechange({port:tp});
      assert.equal(AppState.midi.activeInputId,'',scenario);
      assert.equal(tp.adds,0);
    });
  }
});

test('a single musical Connect on startup can recover from old duplicate profiles without copying calibration',async()=>{
  const storage=memory(),p=new MidiDevicePreferences(storage);
  p.remember(device('input-2','TriplePlay Connect'),hex,true);
  p.remember(device('input-4','TriplePlay Connect'),{...hex,ignoreBriefErrors:true,minErrorMs:50},true);
  await environment(storage,async(access,init)=>{
    const tp=port('input-6','TriplePlay Connect');
    access.inputs.set(tp.id,tp);await init();
    assert.equal(AppState.midi.activeInputId,tp.id);
    assert.deepEqual(settings(),{...connectHex,ignoreBriefErrors:true,minErrorMs:50});
    assert.equal(new MidiDevicePreferences(storage).profiles.length,3);
  });
});

test('manual selection after None restores the uniquely renumbered Connect over the last unrelated profile',async()=>{
  const storage=memory(),p=new MidiDevicePreferences(storage);
  const saved={...connectHex,latencyMs:17,pitchBendRange:24,ignoreBriefErrors:true,minErrorMs:100};
  p.remember(device('input-2','TriplePlay Connect'),saved,true);
  p.remember(device('keyboard','Keyboard'),MIDI_DEVICE_DEFAULTS,true);p.selectNone();
  await environment(storage,async(access,init)=>{
    const tp=port('input-4',' TRIPLEPLAY CONNECT ');access.inputs.set(tp.id,tp);
    await init();assert.equal(AppState.midi.activeInputId,'');
    setActiveMidiInput(tp.id);assert.deepEqual(settings(),saved);
    await init();assert.equal(AppState.midi.activeInputId,tp.id);assert.deepEqual(settings(),saved);
    assert.equal(new MidiDevicePreferences(storage).profiles.length,2);
  });
});

test('an ambiguous name cannot transfer calibration or replace another known port',async()=>{
  const storage=memory(),a=port('a'),b=port('b'),c=port('c');
  await environment(storage,async(access,init)=>{
    access.inputs.set(a.id,a);access.inputs.set(b.id,b);await init();
    setActiveMidiInput(a.id);apply(hex);saveActiveMidiSettings();
    setActiveMidiInput(b.id);assert.deepEqual(settings(),MIDI_DEVICE_DEFAULTS);
    const second={...MIDI_DEVICE_DEFAULTS,pitchBendRange:48};
    apply(second);saveActiveMidiSettings();access.inputs.delete(b.id);await init();
    assert.equal(AppState.midi.activeInputId,'');setActiveMidiInput(a.id);assert.deepEqual(settings(),hex);
    access.inputs.clear();access.inputs.set(c.id,c);await init();
    assert.equal(AppState.midi.activeInputId,'');setActiveMidiInput(c.id);assert.deepEqual(settings(),MIDI_DEVICE_DEFAULTS);
    const restored=new MidiDevicePreferences(storage);
    assert.deepEqual(restored.profile(a).settings,hex);assert.deepEqual(restored.profile(b).settings,second);
  });
});

test('a reused port ID cannot auto-select different hardware, steal calibration or erase the previous profile',async()=>{
  const storage=memory(),p=new MidiDevicePreferences(storage),old=device('input-2','TriplePlay Connect');
  const next=port(old.id,'Other MIDI device'),other={...MIDI_DEVICE_DEFAULTS,latencyMs:15};
  p.remember(old,hex,true);
  await environment(storage,async(access,init)=>{
    access.inputs.set(next.id,next);await init();assert.equal(AppState.midi.activeInputId,'');
    setActiveMidiInput(next.id);assert.deepEqual(settings(),MIDI_DEVICE_DEFAULTS);
    apply(other);saveActiveMidiSettings();await init();assert.deepEqual(settings(),other);
    const moved=port('input-4',old.name);access.inputs.set(moved.id,moved);access.onstatechange({port:moved});
    assert.equal(AppState.midi.activeInputId,next.id);
    setActiveMidiInput(moved.id);assert.deepEqual(settings(),hex);
    const restored=new MidiDevicePreferences(storage);
    assert.equal(restored.profile(old),null);assert.deepEqual(restored.profile(next).settings,other);
  });
});
