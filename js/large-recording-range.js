import {ALL_FORMATS,AudioBufferSink,BlobSource,Input} from '../assets/vendor/mediabunny/mediabunny.min.mjs';
import {HOP,SAMPLE_RATE} from './audio-sync-match.js';

// Decode on the original media clock. Short offline renders resample the audio
// without retaining minutes of native-rate buffers or decoding video frames.
export async function readLargeRecordingRange(file,{start,end},signal) {
  signal.throwIfAborted();
  const first=Math.ceil(start*SAMPLE_RATE),last=Math.ceil(end*SAMPLE_RATE);
  const frameOffset=Math.floor(first/HOP),origin=frameOffset*HOP;
  const input=new Input({formats:ALL_FORMATS,source:new BlobSource(file)});
  const dispose=()=>input.dispose();
  signal.addEventListener('abort',dispose,{once:true});
  try {
    const track=await input.getPrimaryAudioTrack();
    if(!track || !await track.canDecode())throw Error('This browser cannot decode the audio track in this recording.');
    const sink=new AudioBufferSink(track);
    const channels=await track.getNumberOfChannels();
    const outputs=Array.from({length:channels},()=>new Float32Array(last-origin));
    const energy=Array(channels).fill(0);
    for(let at=first;at<last;at+=8*SAMPLE_RATE){
      signal.throwIfAborted();
      const length=Math.min(8*SAMPLE_RATE,last-at),from=at/SAMPLE_RATE,to=(at+length)/SAMPLE_RATE;
      const context=new OfflineAudioContext(channels,length,SAMPLE_RATE);
      for await(const {buffer,timestamp} of sink.buffers(from,to)){
        const begin=Math.max(timestamp,from);
        if(begin>=to || begin>=timestamp+buffer.duration)continue;
        const source=context.createBufferSource();
        source.buffer=buffer;source.connect(context.destination);
        source.start(begin-from,begin-timestamp);
      }
      const rendered=await context.startRendering();
      signal.throwIfAborted();
      for(let c=0;c<channels;c++){
        const samples=rendered.getChannelData(c);
        outputs[c].set(samples,at-origin);
        for(let i=0;i<samples.length;i+=97)energy[c]+=samples[i]**2;
      }
    }
    return {samples:outputs[energy.indexOf(Math.max(...energy))],frameOffset};
  } finally {
    signal.removeEventListener('abort',dispose);
    if(!input.disposed)dispose();
  }
}
