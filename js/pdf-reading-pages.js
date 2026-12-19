import {beatInset, printedRestCenters, rasterBeatAnchors, rasterBeatInset, readBeatGlyphs} from './pdf-beat-anchors.js';
import {detectStaves, readPdfRaster} from './pdf-measure-detection.js';
import {printedBeatPositions} from './pdf-beat-mapping.js';
import {printedTiePositions} from './pdf-xml-beats.js';
import {adjustedBeatStrip, approximateBeatStrip, noteheadWidth, restPosition} from './pdf-beat-placement.js';
import {createPdfGaugeBounds} from './pdf-pitch-gauge.js';

// Page geometry and hit targets stay mounted. Only nearby pages need raster images.
export function readingPages(scroll, root, onJump, onPage, onError, companion=false) {
  let pages = [], width = 0, observer, active, cue, range, scrollFrame = 0;
  const targets = new Map();
  const paintedMarks = new Map();
  let activeMark, activeSegment, lastHead, cursor, lastX, lastBox, pendingCursor, lastKind;
  function clearNoteCursor() {
    lastHead=null;
    if (activeSegment?.tieOnly || activeSegment?.rest) {
      activeMark?.remove();
      activeSegment=activeMark=null;
    }
    updateCursor();
  }
  function updateCursor(box, x, follow, kind='') {
    pendingCursor=undefined;
    if (x===lastX && box===lastBox && kind===lastKind) return;
    lastX=x;
    lastBox=box;
    lastKind=kind;
    const page=box && pages[box.page-1];
    if (!page) return cursor?.remove();
    if (!cursor) {
      cursor=document.createElement('span');
      cursor.setAttribute('aria-hidden','true');
    }
    cursor.className=kind ? 'pdf-note-cursor '+kind : 'pdf-note-cursor';
    Object.assign(cursor.style,{left:100*(box.x+box.w*x)+'%',top:100*box.y+'%',height:100*box.h+'%'});
    if (cursor.parentElement!==page.layer) page.layer.append(cursor);
    if (follow && width>scroll.clientWidth) revealHorizontal(cursor.getBoundingClientRect(),scroll.getBoundingClientRect());
  }

  const placements=new WeakMap();
  let gaugeBounds;
  function pitchGaugeBounds(number) {
    if (!companion || !targets.has(number) || root.hidden || root.classList.contains('marking')) return null;
    gaugeBounds??=createPdfGaugeBounds(scroll,pages,targets,placements);
    return gaugeBounds(number);
  }
  const tieAt=(placement,start)=>placement?.ties?.find(t=>Math.abs(t.start-start)<.001);
  function hasEnsembleTie(number,start) {
    const placement=placements.get(targets.get(number));
    return placement?.threeStaves && !!tieAt(placement,start);
  }
  function segmentHead(placement,segment) {
    if (segment.rest) return restPosition(placement,segment,beat=>segmentHead(placement,beat));
    return segment.tieOnly ? tieAt(placement,segment.start) : segment.head ?? placement?.strips?.get(segment.start);
  }
  function updateRestCursor(number,follow) {
    const placement=placements.get(targets.get(number));
    if (!placement || !activeSegment?.rest || activeSegment.number!==number) return updateCursor();
    const head=segmentHead(placement,activeSegment);
    updateCursor(placement.box,head.x,follow,head.estimated ? 'rest approximate' : 'rest');
  }
  function updateMatchedCursor(number,start,follow,tieOnly=false) {
    const el=targets.get(number), placement=placements.get(el);
    if (tieOnly) {
      // Prefer the continuation head. Otherwise leave the last visible line
      // in place until a rest or a new attack. A seek clears the line first.
      const tie=tieAt(placement,start);
      if (tie) return updateCursor(placement.box,tie.x,follow);
      if (lastKind) updateCursor();
    } else {
      // Use the matched head even if the ordinary timing strip already covers
      // it. Timing alone never locates a pitched attack.
      const strip=placement?.strips?.get(start);
      if (strip) return updateCursor(placement.box,(strip.start+strip.end)/2,follow);
      updateCursor();
    }
    pendingCursor=el && !placement?.ties ? {el,start,follow,tieOnly} : undefined;
  }
  function setBeatInset(el, box, p) {
    const inset = p.beatGlyphs ? beatInset(box,p.beatGlyphs) : rasterBeatInset(box,p.rasterAnchors ?? []);
    if (inset) el.style.setProperty('--pdf-beat-inset', 100 * inset + '%');
    const number=Number(el.dataset.measure);
    const matched=p.matches?.get(number);
    const width=matched?.width ?? noteheadWidth(box,p.rows.get(number)?.bar);
    placements.set(el,{box,inset:inset || 0,width,rests:printedRestCenters(box,p.beatGlyphs,width),...matched});
    if (activeMark && activeSegment?.number===number) positionBeat(el,activeMark,activeSegment,true);
    if (!matched) return;
    // A page can finish scanning while Wait is stopped on its first chord.
    if (pendingCursor?.el===el) updateMatchedCursor(number,pendingCursor.start,pendingCursor.follow,pendingCursor.tieOnly);
    for (const {el:mark,mark:segment} of paintedMarks.get(number)?.values() ?? []) positionBeat(el,mark,segment);
  }

  // Analyze only near pages, one at a time, at a zoom-independent resolution.
  // Keep the small result maps. The page pixels are released after this pass.
  let pending=Promise.resolve();
  const idle=()=>new Promise(resolve=>{
    if (globalThis.requestIdleCallback) requestIdleCallback(resolve,{timeout:160});
    else setTimeout(resolve,0);
  });
  function scanBeatGlyphs(p) {
    if (!companion || p.beatScan || !p.beatBoxes.size || root.classList.contains('marking')) return;
    const rows=p.rows;
    const current=()=>pages[p.number-1]===p && p.rows===rows;
    p.beatScan=true;
    pending=pending.then(async()=>{
      if (!current()) return;
      if (!p.near) { p.beatScan=false; return; }
      if (p.beatGlyphs===undefined) p.beatGlyphs=await readBeatGlyphs(p.pdf,p.base);
      if (!current()) return;
      if (p.beatGlyphs) for (const [el,box] of p.beatBoxes) setBeatInset(el,box,p);
      const hasNotes=[...rows.values()].some(row=>row.attacks || row.bar?.ties?.length);
      if (p.beatGlyphs && !hasNotes) return;
      await idle();
      if (!current()) return;
      const page=await readPdfRaster(p.pdf,(pixels,width,height)=>({
        pixels,width,height,staves:detectStaves(pixels,width,height)
      }));
      if (!current()) return;
      if (!p.beatGlyphs) {
        p.rasterAnchors=rasterBeatAnchors(page.pixels,page.width,page.height,page.staves,[...p.beatBoxes.values()]);
        for (const [el,box] of p.beatBoxes) setBeatInset(el,box,p);
      }
      const matches=new Map();
      let start=performance.now();
      for (const [number,{box,attacks,bar}] of rows) {
        if (performance.now()-start>5) {
          await new Promise(resolve=>setTimeout(resolve,0));
          if (!current()) return;
          start=performance.now();
        }
        const strips=attacks && printedBeatPositions(page,box,attacks,p.beatGlyphs,bar);
        const ties=printedTiePositions(box,p.beatGlyphs,bar,page);
        matches.set(number,{strips,ties,threeStaves:bar?.staffCount===3,width:noteheadWidth(box,bar,page)});
      }
      p.matches=matches;
      for (const [el, box] of p.beatBoxes) setBeatInset(el, box, p);
    }).catch(()=>{ /* A failed scan leaves the timing strip and measure controls intact. */ });
  }
  function release(p) {
    p.task?.cancel();
    p.task = null;
    if (p.canvas) {
      p.canvas.remove();
      p.canvas.width = p.canvas.height = 0;
      p.canvas = null;
    }
  }
  function clear() {
    clearNoteCursor();
    observer?.disconnect();
    cancelAnimationFrame(scrollFrame);
    pages.forEach(release);
    pages = [];
    targets.clear();
    gaugeBounds=null;
    paintedMarks.clear();
    activeMark = activeSegment = null;
    width = 0;
    root.replaceChildren();
  }
  function draw(p) {
    release(p);
    if (!width || !p.near || root.hidden) return;
    scanBeatGlyphs(p);
    const canvas = document.createElement('canvas');
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(8000000 / (width ** 2 * p.base.height / p.base.width)));
    const viewport = p.pdf.getViewport({scale:width * scale / p.base.width});
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    p.node.prepend(canvas);
    p.canvas = canvas;
    const task = p.pdf.render({canvas, viewport});
    p.task = task;
    task.promise.catch(error => { if (p.task === task) onError('Could not draw PDF page '+p.number+'. '+error.message); });
  }
  function load(docPages) {
    clear();
    pages = docPages.map((pdf, i) => {
      const node = document.createElement('section'), layer = document.createElement('div');
      const base = pdf.getViewport({scale:1}), number = i + 1;
      node.className = 'pdf-reading-page';
      node.dataset.page = number;
      node.setAttribute('aria-label', 'Page '+number);
      node.style.aspectRatio = base.width+' / '+base.height;
      layer.className = 'pdf-boxes';
      node.append(layer);
      root.append(node);
      return {node, layer, pdf, number, base, beatBoxes:new Map()};
    });
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const p = pages[Number(entry.target.dataset.page)-1];
        if (p?.node !== entry.target) continue;
        p.near = entry.isIntersecting;
        draw(p);
      }
    }, {root:scroll, rootMargin:'100% 0px'});
    pages.forEach(p => observer.observe(p.node));
  }
  function resize(w) {
    if (width === w) return false;
    width = w;
    root.style.width = w+'px';
    pages.filter(p => p.near).forEach(draw);
    return true;
  }
  function populate(boxes, makeBox, label, anchors={}, beatRows, xmlBeats) {
    clearNoteCursor();
    pages.forEach(p => {
      p.layer.replaceChildren();
      p.beatBoxes.clear();

    });
    paintedMarks.clear();
    activeMark = activeSegment = null;
    targets.clear();
    gaugeBounds=null;
    active = cue = range = undefined;
    function jumpButton(box,number) {
      const el = makeBox(box, false, true);
      el.dataset.measure = number;
      el.setAttribute('aria-label', 'Go to measure '+label(number));
      el.onclick = () => onJump(number);
      return el;
    }
    for (const [key, box] of Object.entries(boxes)) {
      const number = Number(key), p = pages[box?.page-1];
      if (!p) continue;
      const el = jumpButton(box,number);
      p.layer.append(el);
      targets.set(number, el);
      if (companion) {
        p.beatBoxes.set(el, box);
      }
    }
    for (const [key,{box}] of Object.entries(anchors)) {
      if (targets.has(Number(key)) || !pages[box.page-1]) continue;
      const frame=jumpButton(box,Number(key));
      frame.className='pdf-note-frame';
      pages[box.page-1].layer.append(frame);
      targets.set(Number(key),frame);
      placements.set(frame,{box,width:noteheadWidth(box)});
    }
    if (companion) for (const p of pages) {
      const rows=new Map();
      for (const [el,box] of p.beatBoxes) {
        const number=Number(el.dataset.measure);
        rows.set(number,{box,attacks:beatRows?.get(number),bar:xmlBeats?.[number-1]});
      }
      if (p.rows?.size!==rows.size || [...rows].some(([n,row])=>
        p.rows.get(n)?.box!==row.box || p.rows.get(n)?.attacks!==row.attacks || p.rows.get(n)?.bar!==row.bar)) {
        p.rows=rows;
        p.matches=null;
        p.rasterAnchors=null;
        p.beatScan=false;
      }
      for (const [el,box] of p.beatBoxes) setBeatInset(el,box,p);
      if (p.near) scanBeatGlyphs(p);
    }
  }
  function revealHorizontal(rect, frame, number) {
    const visible = scroll.clientWidth;
    if (!visible || width <= visible) return;
    if (rect.width > visible && cursor?.isConnected && active===number)
      rect=cursor.getBoundingClientRect();
    else if (rect.width > visible && activeMark && activeSegment?.number === number && !root.classList.contains('hide-beat-guide'))
      rect = activeMark.getBoundingClientRect();
    if (rect.left < frame.left || rect.right > frame.left + visible)
      scroll.scrollLeft += rect.left - frame.left - Math.min(8, Math.max(0,visible - rect.width));
  }
  function revealMeasure(number, space='standard', align=false) {
    const el = targets.get(number);
    if (!el) return;
    const frame = scroll.getBoundingClientRect(), rect = el.getBoundingClientRect();
    const page = el.closest('[data-page]');
    let headroom = 12;
    if (companion) {
      const fraction = {compact:.06, standard:.15, extra:.24}[space];
      // Chord grids scale with the printed page. Keep the full box in view when it fits.
      headroom = Math.max(0, Math.min(width * fraction, rect.top - page.getBoundingClientRect().top,
        scroll.clientHeight - rect.height));
    }
    const bottom = companion ? frame.top + scroll.clientHeight : frame.bottom;
    if (align || rect.top < frame.top + (companion ? headroom : 0) || rect.bottom > bottom)
      scroll.scrollTop += rect.top - frame.top - headroom;
    revealHorizontal(rect, frame, number);
    onPage(Number(page.dataset.page));
  }
  function update(number, nextCue, loop, reveal, space) {
    targets.get(active)?.classList.remove('current');
    targets.get(cue)?.classList.remove('tap-cue');
    targets.get(number)?.classList.add('current');
    targets.get(nextCue)?.classList.add('tap-cue');
    if (range !== loop) {
      for (const [n, el] of targets) el.classList.toggle('outside-loop', !!loop && !loop.has(n));
    }
    active = number; cue = nextCue; range = loop;
    if (reveal) revealMeasure(number ?? nextCue, space);
  }
  scroll.addEventListener('scroll', () => {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = requestAnimationFrame(() => {
      if (root.hidden || !scroll.clientHeight) return;
      const top = scroll.getBoundingClientRect().top + Math.min(80, scroll.clientHeight/3);
      const first = pages.find(p => p.node.getBoundingClientRect().bottom > top);
      if (first) onPage(first.number);
    });
  }, {passive:true});
  function jump(number) {
    const p = pages[number-1];
    if (p) scroll.scrollTop += p.node.getBoundingClientRect().top-scroll.getBoundingClientRect().top;
  }
  function placeEditor(number, sheet) {
    pages[number-1]?.node.append(sheet);
  }
  function positionBeat(box,mark,segment,live=false) {
    const placement=placements.get(box);
    const match=segmentHead(placement,segment);
    let adjusted=placement && adjustedBeatStrip(placement.width,match);
    if (live) {
      // A missing continuation can keep the previous head, even across a
      // barline and with the vertical cursor switched off. It stays neutral.
      if (!adjusted && segment.tieOnly && lastHead) ({box,adjusted}=lastHead);
      else lastHead=adjusted && !segment.rest ? {box,adjusted} : null;
    }
    if (mark.parentElement!==box) box.append(mark);
    mark.classList.toggle('approximate',!adjusted || !!match?.estimated);
    adjusted??=approximateBeatStrip(placement ?? {width:.04},segment);
    // The current measure's border reduces the CSS containing block.
    // Noteheads use the full box, including when a graded mark loses focus.
    const left=adjusted.start, span=adjusted.end-left;
    mark.style.left='calc('+100*left+'% + var(--pdf-box-border, 0px) * '+(2*left-1)+')';
    mark.style.width='calc('+100*span+'% + var(--pdf-box-border, 0px) * '+(2*span)+')';
  }
  function paintBeat(box, segment, live=false) {
    const mark = document.createElement('span');
    mark.className = 'pdf-beat-mark ' + segment.color + (live ? ' live' : '');
    mark.setAttribute('aria-hidden', 'true');
    positionBeat(box,mark,segment,live);
    return mark;
  }
  function updateBeatGuide(results, segment, follow) {
    for (const [number, marks] of paintedMarks) {
      if (results.has(number)) continue;
      for (const {el} of marks.values()) el.remove();
      paintedMarks.delete(number);
    }
    for (const [number, marks] of results) {
      const box = targets.get(number);
      if (!box) continue;
      if (!paintedMarks.has(number)) paintedMarks.set(number, new Map());
      const painted = paintedMarks.get(number);
      for (const [id, old] of painted) {
        if (marks.get(id) === old.mark) continue;
        old.el.remove();
        painted.delete(id);
      }
      for (const [id, mark] of marks) {
        if (!painted.has(id)) painted.set(id, {mark, el:paintBeat(box, mark)});
      }
    }
    if (segment && activeSegment && !!segment.rest===!!activeSegment.rest &&
        ['number','start','end','color','tieOnly'].every(key=>segment[key]===activeSegment[key]) &&
        segment.head?.x===activeSegment.head?.x && segment.head?.maxWidth===activeSegment.head?.maxWidth) {
      if (activeMark && segment.rest?.progress!==activeSegment.rest?.progress) {
        activeSegment=segment;
        positionBeat(targets.get(segment.number),activeMark,segment,true);
      }
      return;
    }
    activeMark?.remove();
    const box = targets.get(segment?.number);
    if (!box) lastHead=null;
    activeMark = box ? paintBeat(box, segment, true) : null;
    activeSegment = segment;
    if (follow && !cursor?.isConnected && activeMark && !root.classList.contains('hide-beat-guide') &&
        width > scroll.clientWidth && box.offsetWidth > scroll.clientWidth)
      revealHorizontal(box.getBoundingClientRect(), scroll.getBoundingClientRect(), segment.number);
  }
  return {clear, load, resize, populate, pitchGaugeBounds, updateCursor, clearNoteCursor, hasEnsembleTie, updateMatchedCursor, updateRestCursor, update, revealMeasure, jump, placeEditor, updateBeatGuide};
}
