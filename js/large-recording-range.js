import {ALL_FORMATS,AudioBufferSink,BlobSource,Input} from '../assets/vendor/mediabunny/mediabunny.min.mjs';
import {HOP,SAMPLE_RATE} from './audio-sync-match.js';

async function withAudioTrack(file,signal,read){
  signal.throwIfAborted();
  const input=new Input({formats:ALL_FORMATS,source:new BlobSource(file)});
  const dispose=()=>input.dispose();
  signal.addEventListener('abort',dispose,{once:true});
  try {
    const track=await input.getPrimaryAudioTrack();
    if(!track || !await track.canDecode())throw Error('This browser cannot decode the audio track in this recording.');
    return await read(new AudioBufferSink(track),track);
  } finally {
    signal.removeEventListener('abort',dispose);
    if(!input.disposed)dispose();
  }
}

// Short offline renders resample the selected audio on the original media clock.
export function readLargeRecordingRange(file,{start,end},signal) {
  const first=Math.ceil(start*SAMPLE_RATE),last=Math.ceil(end*SAMPLE_RATE);
  const frameOffset=Math.floor(first/HOP),origin=frameOffset*HOP;
  return withAudioTrack(file,signal,async(sink,track)=>{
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
  });
}

export function readWaveformPeaks(file,bins,duration,signal){
  return withAudioTrack(file,signal,async(sink,track)=>{
    const seconds=duration??await track.computeDuration();
    const peaks=new Float32Array(bins);
    for await(const {buffer,timestamp} of sink.buffers(0,seconds)){
      signal.throwIfAborted();
      const start=timestamp*bins/seconds,step=bins/(seconds*buffer.sampleRate);
      for(let c=0;c<buffer.numberOfChannels;c++){
        const channel=buffer.getChannelData(c);
        for(let i=0;i<channel.length;i++){
          const bin=Math.floor(start+i*step);
          if(bin>=0 && bin<bins)peaks[bin]=Math.max(peaks[bin],Math.abs(channel[i]));
        }
      }
    }
    return peaks;
  });
}
