import {copyFields} from './library-copy.js';
// Score/media alignment data only. No alphaTab, player, MIDI or grading calls.
import {tickToTimeMs} from './score-playback.js';
import {validateTimingPlan,validateTimingPlanDuration} from './explanation-timing.js';

export const MEDIA_PROFILE_FORMAT='guitar-trainer-media-sync';
export const MEDIA_LAYOUTS=['above','below','left','right'];
const finite=value=>typeof value==='number' && Number.isFinite(value);

export function mediaUrl(value) {
  const url=new URL(String(value).trim());
  if(!['https:','http:'].includes(url.protocol) || url.username || url.password)throw new Error('Use an http(s) media link without an embedded password.');
  return url.href;
}
export function youtubeId(value) {
  const text=String(value).trim();
  if(/^[\w-]{11}$/.test(text))return text;
  const url=new URL(mediaUrl(text));
  let result='';
  if(url.hostname==='youtu.be')result=url.pathname.slice(1).split('/')[0];
  else if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(url.hostname))
    result=url.searchParams.get('v') || (/^\/(embed|shorts|live)\//.test(url.pathname)?url.pathname.split('/')[2]:'');
  if(!/^[\w-]{11}$/.test(result))throw new Error('Choose a YouTube video link or its 11-character video ID.');
  return result;
}
export function validateSource(source) {
  if(!source || !['local','url','youtube','embedded'].includes(source.kind))throw new Error('Invalid media source.');
  const result={kind:source.kind,label:String(source.label || 'Recording').slice(0,240)};
  if(source.kind==='url')result.url=mediaUrl(source.url);
  if(source.kind==='youtube')result.videoId=youtubeId(source.videoId);
  if(source.kind==='local') {
    if(typeof source.fileName!=='string' || !source.fileName || !finite(source.size) || source.size<0 || !finite(source.lastModified))throw new Error('Invalid local file details.');
    Object.assign(result,{fileName:source.fileName.slice(0,500),size:source.size,lastModified:source.lastModified});
    if(source.contentId!==undefined){
      if(!/^[a-f0-9]{64}$/.test(source.contentId))throw new Error('Invalid recording fingerprint.');
      result.contentId=source.contentId;
    }
  }
  return result;
}
export function sourceMatches(a,b) {
  if(!a || !b || a.kind!==b.kind)return false;
  if(a.kind==='local'){
    if(a.contentId && b.contentId)return a.contentId===b.contentId && a.size===b.size;
    return a.fileName===b.fileName && a.size===b.size && a.lastModified===b.lastModified;
  }
  if(a.kind==='url')return a.url===b.url;
  if(a.kind==='youtube')return a.videoId===b.videoId;
  return true;
}
export function matchMediaProfile(profiles,scoreHash,source,pendingProfile=null) {
  if(pendingProfile?.scoreHash===scoreHash) {
    if(sourceMatches(pendingProfile.source,source))return pendingProfile;
    // Choosing a saved local profile first is an explicit request to relink it
    // to a recovered/renamed copy of that recording.
    if(pendingProfile.source.kind==='local' && source.kind==='local')return pendingProfile;
  }
  const matches=profiles.filter(profile=>profile.scoreHash===scoreHash && sourceMatches(profile.source,source));
  // After approving a copy, leave the previous unbound profile accessible by
  // name without making random database key order force another review.
  return matches.find(profile=>profile.alignmentHash) ?? matches[0] ?? null;
}
export function pointTick(point,timeline) {
  const measure=timeline?.measures.find(m=>m.measureNumber===point.barIndex+1 && m.occurrence===point.barOccurence+1);
  if(!measure)throw new Error('A sync point refers to a measure/repeat that is absent from this score.');
  return measure.startTick+(measure.endTick-measure.startTick)*point.barPosition;
}
export function validatePoints(points,timeline=null,durationMs=null) {
  if(!Array.isArray(points) || points.length>4096)throw new Error('Use at most 4096 sync points.');
  const result=points.map(point=>{
    if(!point || !Number.isInteger(point.barIndex) || point.barIndex<0 || !Number.isInteger(point.barOccurence) || point.barOccurence<0 ||
      !finite(point.barPosition) || point.barPosition<0 || point.barPosition>1 || !finite(point.millisecondOffset) || point.millisecondOffset<0 || point.millisecondOffset>Number.MAX_SAFE_INTEGER)
      throw new Error('Invalid sync point position or time.');
    if(durationMs>0 && point.millisecondOffset>durationMs+1)throw new Error(`Sync time ${(point.millisecondOffset/1000).toFixed(3)} s at measure ${point.barIndex+1} is beyond the recording (${(durationMs/1000).toFixed(3)} s). Check this point, including End, before retrying.`);
    return {barIndex:point.barIndex,barOccurence:point.barOccurence,barPosition:point.barPosition,millisecondOffset:point.millisecondOffset};
  });
  if(timeline) {
    result.sort((a,b)=>pointTick(a,timeline)-pointTick(b,timeline));
    for(let i=1;i<result.length;i++) {
      if(pointTick(result[i],timeline)<=pointTick(result[i-1],timeline) || result[i].millisecondOffset<=result[i-1].millisecondOffset)
        throw new Error('Sync points must move forward in both score order and recording time.');
    }
  }
  return result;
}
export function defaultPoints(timeline,durationMs) {
  const first=timeline?.measures[0],last=timeline?.measures.at(-1);
  if(!first || !last || !(durationMs>0))return [];
  return [
    {barIndex:first.measureNumber-1,barOccurence:first.occurrence-1,barPosition:0,millisecondOffset:0},
    {barIndex:last.measureNumber-1,barOccurence:last.occurrence-1,barPosition:1,millisecondOffset:durationMs},
  ];
}

// Use the expanded playback order so each written repeat keeps its own time.
// At a shared bar line ordinary points can hold only one recording time.
export function continuousSyncPoints(compiled,timeline,durationMs,{estimateEdges=true}={}) {
  const visits=compiled.visits, measures=timeline.measures;
  if (!visits.length)throw new Error('Time at least one measure in Edit timed measures before filling gaps.');
  if(compiled.plan?.intervals?.some(i=>i.id.startsWith('manual-break-')))
    throw Error('Keep timed measures to preserve the marked breaks.');
  // Scale the written tempo map by the nearest matched bar's performed duration.
  // Using the entire bar avoids projecting one short attack interval across the ending.
  function estimateEdge(visit,opening) {
    const first=visit.anchors[0].timeMs,last=visit.anchors.at(-1).timeMs;
    const from=tickToTimeMs(timeline,visit.startTick),to=tickToTimeMs(timeline,visit.endTick);
    const rate=(last-first)/(to-from);
    const boundary=tickToTimeMs(timeline,opening?0:timeline.endTick);
    const time=opening?Math.max(0,first-(from-boundary)*rate):Math.min(durationMs,last+(boundary-to)*rate);
    if(!Number.isFinite(time) || (opening?time>=first:time<=last))
      throw new Error('There is no recording time available for the missing '+(opening?'opening':'ending')+'. Adjust the nearest match in Edit timed measures, then try Fill gaps again.');
    const measure=opening?measures[0]:measures.at(-1);
    return {barIndex:measure.measureNumber-1,barOccurence:measure.occurrence-1,barPosition:opening?0:1,millisecondOffset:time};
  }
  const points=[];
  if(estimateEdges && visits[0].startTick>0)points.push(estimateEdge(visits[0],true));
  for (const visit of visits) {
    // A bounded performance ends on the last matched measure itself.
    const next=estimateEdges || visit!==visits.at(-1) ? measures[visit.originalVisit] : null;
    for (const anchor of visit.anchors) {
      const previous=points.at(-1);
      // Prefer the following downbeat to the preceding release. This stretches
      // the end of that bar across a hold or pause in a continuous performance.
      // Two takes can also meet at one recording instant across omitted bars.
      // Drop only the earlier release so those bars can lead into the matched downbeat.
      if (previous && (anchor.tick===previous.tick ||
          anchor.tick===visit.startTick && anchor.timeMs===previous.millisecondOffset)) points.pop();
      const atNext=anchor.tick===visit.endTick && next?.startTick===anchor.tick && next.endTick>next.startTick;
      points.push({tick:anchor.tick,barIndex:(atNext?next.measureNumber:visit.scoreMeasure)-1,
        barOccurence:(atNext?next.occurrence:visit.occurrence)-1,
        barPosition:atNext?0:(anchor.tick-visit.startTick)/(visit.endTick-visit.startTick),
        millisecondOffset:anchor.timeMs});
    }
  }
  if(estimateEdges && visits.at(-1).endTick<timeline.endTick)points.push(estimateEdge(visits.at(-1),false));
  return validatePoints(points,timeline,durationMs);
}
export function tickAtMediaTime(points,timeline,timeMs) {
  const sorted=validatePoints(points,timeline);
  if(sorted.length<2)throw new Error('Add at least a start and end sync point.');
  let i=0;while(i<sorted.length-2 && timeMs>sorted[i+1].millisecondOffset)i++;
  const a=sorted[i],b=sorted[i+1],ratio=(timeMs-a.millisecondOffset)/(b.millisecondOffset-a.millisecondOffset);
  return Math.max(0,Math.min(timeline.endTick,pointTick(a,timeline)+ratio*(pointTick(b,timeline)-pointTick(a,timeline))));
}
export function mediaTimeAtTick(points,timeline,tick) {
  const sorted=validatePoints(points,timeline);
  if(sorted.length<2)throw new Error('Add at least a start and end sync point.');
  let i=0;while(i<sorted.length-2 && tick>pointTick(sorted[i+1],timeline))i++;
  const a=sorted[i],b=sorted[i+1],ratio=(tick-pointTick(a,timeline))/(pointTick(b,timeline)-pointTick(a,timeline));
  return Math.max(0,a.millisecondOffset+ratio*(b.millisecondOffset-a.millisecondOffset));
}
// Initial proportional alignment follows the source tempo map, including repeats.
export function tempoAlignedPoints(timeline,durationMs) {
  const points=defaultPoints(timeline,durationMs);
  if(!points.length)return points;
  let previousTempo=timeline.tempoMap[0]?.bpm;
  for(const segment of timeline.tempoMap.slice(1)) {
    if(segment.bpm===previousTempo)continue;
    previousTempo=segment.bpm;
    const measure=timeline.measures.find(m=>segment.tick>=m.startTick && segment.tick<m.endTick);
    if(measure)points.push({barIndex:measure.measureNumber-1,barOccurence:measure.occurrence-1,
      barPosition:(segment.tick-measure.startTick)/(measure.endTick-measure.startTick),
      millisecondOffset:tickToTimeMs(timeline,segment.tick)/timeline.durationMs*durationMs});
  }
  return validatePoints(points,timeline);
}
export function validateProfile(data) {
  if(!data || typeof data.id!=='string' || !data.id || data.id.length>100 || !/^[a-f0-9]{64}$/.test(data.scoreHash || '') ||
    typeof data.name!=='string' || !data.name.trim() || !finite(data.durationMs) || data.durationMs<=0 || data.durationMs>Number.MAX_SAFE_INTEGER)
    throw new Error('Invalid sync profile metadata.');
  const metadata={...copyFields(data.copyId),id:data.id,scoreHash:data.scoreHash,scoreName:String(data.scoreName || 'Score').slice(0,240),name:data.name.trim().slice(0,240),source:validateSource(data.source),
    durationMs:data.durationMs,layout:MEDIA_LAYOUTS.includes(data.layout)?data.layout:'left'};
  if(Object.hasOwn(data,'alignmentHash')){
    if(typeof data.alignmentHash!=='string'||!/^[a-f0-9]{64}$/.test(data.alignmentHash))throw new Error('Invalid alignment fingerprint.');
    metadata.alignmentHash=data.alignmentHash;
  }
  if(Object.hasOwn(data,'timingPlan')) {
    if(Object.hasOwn(data,'points'))throw new Error('Explanation profiles cannot contain ordinary sync points.');
    const timingPlan=validateTimingPlan(data.timingPlan,{allowReviewed:true});
    if(timingPlan.scoreSha256!==data.scoreHash)throw new Error('Explanation profile belongs to a different score.');
    validateTimingPlanDuration(timingPlan,data.durationMs);
    if(data.continuous!==undefined){
      // Older readers can still play the bounded timingPlan. Preserve the
      // sparse editable points and the original matches for comparison.
      const original=validateTimingPlan(data.continuous?.original,{allowReviewed:true});
      const points=validatePoints(data.continuous?.points,null,data.durationMs);
      if(points.length<2 || timingPlan.recordingId!=='continuous-'+timingPlan.sourceSha256 ||
        original.recordingId!=='audio-'+timingPlan.sourceSha256 || original.sourceSha256!==timingPlan.sourceSha256 ||
        original.scoreSha256!==data.scoreHash || original.timingSha256!==timingPlan.timingSha256)
        throw Error('Continuous timing does not match the original score and recording.');
      validateTimingPlanDuration(original,data.durationMs);
      return {...metadata,timingPlan,continuous:{original,points}};
    }
    return {...metadata,timingPlan};
  }
  if(data.continuous!==undefined)throw Error('Continuous timing needs a bounded playback plan.');
  if(!Array.isArray(data.points) || data.points.length<2)throw new Error('A sync profile needs at least a start and end point.');
  return {...metadata,points:validatePoints(data.points)};
}
export function parseProfileExport(data) {
  if(data?.format!==MEDIA_PROFILE_FORMAT || ![1,2].includes(data.version) || !Array.isArray(data.profiles) || data.profiles.length>5000)
    throw new Error('Choose a Guitar Trainer media sync backup (version 1 or 2).');
  if(data.version===1 && data.profiles.some(p=>Object.hasOwn(p??{},'timingPlan')))throw new Error('Explanation profiles need a version-2 sync backup.');
  return data.profiles.map(validateProfile);
}
