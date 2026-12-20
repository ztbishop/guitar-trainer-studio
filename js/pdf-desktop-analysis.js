import {preparePracticeScore} from './pdf-practice-score.js';
import {downloadPdf,openSourcePdf} from './score-images.js';
import {scanRisk} from './pdf-generated-scan.js';
import * as web from './pdf-browser-homr.js';

const names = {homr:'Official homr',audiveris:'Audiveris',browser:'homr in this browser'};
const endpoint = engine => '/desktop/'+engine;
const headers = engine => ({'X-Guitar-Trainer':engine});

// PDF dimensions are in points. Only override Audiveris's usual 300 DPI
// when a page would exceed its default 20-million-pixel load limit.
async function oversizedPageDpi(pdfDocument, signal) {
  const defaultDpi = 300;
  let dpi = defaultDpi;
  for (let n=1;n<=pdfDocument.numPages;n++) {
    signal.throwIfAborted();
    const page = await pdfDocument.getPage(n);
    const {width,height} = page.getViewport({scale:defaultDpi/72});
    const pixels = Math.ceil(width)*Math.ceil(height);
    if (pixels>20_000_000) dpi=Math.min(dpi,Math.floor(defaultDpi*Math.sqrt(16_000_000/pixels)));
  }
  return dpi<defaultDpi ? Math.max(1,dpi) : null;
}

// PDF-first conversion has no open companion yet. Use the same oversized-page
// calculation as highlight analysis. Only the temporary scan may omit TAB.
async function prepareScan(file, pdfDocument, signal, isolateTab, progress) {
  if (pdfDocument) return {dpi:await oversizedPageDpi(pdfDocument,signal),pages:pdfDocument.numPages};
  const {doc:loaded}=await openSourcePdf(file);
  try {
    signal.throwIfAborted();
    const dpi=await oversizedPageDpi(loaded,signal);
    let notation=null;
    if (isolateTab && typeof CompressionStream==='function') {
      progress.textContent='Checking for standard notation above six-line TAB…';
      try {
        const {notationPdf}=await import('./pdf-notation-scan.js');
        notation=await notationPdf(loaded,dpi || 300,signal,(n,total)=>{
          progress.textContent='Preparing notation without TAB · Page '+n+' of '+total;
        });
      } catch {
        // The original is still usable on browsers with limited canvas memory.
        signal.throwIfAborted();
      }
    }
    return {dpi,pages:loaded.numPages,notation};
  }
  finally {
    await loaded.loadingTask.destroy();
  }
}

export async function desktopSetup(signal,engine='audiveris') {
  if (!['127.0.0.1','localhost'].includes(location.hostname)) return null;
  try {
    const timeout = AbortSignal.timeout(5000);
    const probe = signal && AbortSignal.any ? AbortSignal.any([signal,timeout]) : timeout;
    const response = await fetch(endpoint(engine), {headers:headers(engine),signal:probe,cache:'no-store',redirect:'error'});
    if (!response.ok) return null;
    const setup = await response.json();
    return setup.desktop === true && (engine==='audiveris' || setup.engine===engine) ? setup : null;
  } catch { return null; }
}

const stages = {
  LOAD:'Loading the page', BINARY:'Cleaning the image', SCALE:'Measuring staff size', GRID:'Finding staves',
  HEADERS:'Reading clefs and keys', STEM_SEEDS:'Finding stems', BEAMS:'Reading beams', LEDGERS:'Reading ledger lines',
  HEADS:'Finding noteheads', STEMS:'Reading stems', REDUCTION:'Checking symbols', CUE_BEAMS:'Reading cue notes',
  TEXTS:'Reading text', MEASURES:'Finding measures', CHORDS:'Reading chords', CURVES:'Reading ties and slurs',
  SYMBOLS:'Reading symbols', LINKS:'Linking symbols', RHYTHMS:'Checking rhythms', PAGE:'Finishing the page'
};

function monitorConversion(field, job, live, engine) {
  const progress=field('progress'), elapsed=field('elapsed'), meter=field('pages');
  const polling = new AbortController(), started = Date.now();
  let timer;
  elapsed.hidden = meter.hidden = false;
  meter.removeAttribute('value');
  async function tick() {
    const seconds = Math.floor((Date.now()-started)/1000);
    elapsed.textContent = 'Elapsed '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    if (live) {
      try {
        const response = await fetch(endpoint(engine),{headers:{...headers(engine),'X-Guitar-Trainer-Job':job},signal:polling.signal});
        const state = response.ok && (await response.json()).progress;
        if (state && !polling.signal.aborted && state.page) {
          let label = 'Page '+state.page+(state.total?' of '+state.total:'')+' · '+(stages[state.step] || 'Reading music');
          if (state.total) {
            meter.max = state.total;
            meter.value = Math.min(state.finished,state.total);
            label += ' · '+Math.floor(100*meter.value/meter.max)+'% of pages processed';
            if (meter.value===meter.max) label = 'All pages processed. Preparing the export…';
          }
          if (progress.textContent!==label) progress.textContent=label;
        }
      } catch { /* Recognition can finish even if a status request fails. */ }
    }
    if (!polling.signal.aborted) timer = setTimeout(tick,1500);
  }
  tick();
  return () => {
    polling.abort(); clearTimeout(timer);
    meter.hidden = elapsed.hidden = true;
  };
}

export function desktopAnalysis(dialog) {
  const field = name => dialog.querySelector('[data-field="'+name+'"]');
  const progress = field('progress'), select = field('movements'), use = field('use');
  const help = field('setup'), download = field('download'), dismiss = field('cancel');
  const alternateButton = field('alternate'), matching = field('matching');
  const prepare = field('prepare'), arrange = field('arrange'), cleanup = field('cleanup');
  const exclude = field('exclude'), recent = field('recent');
  const converters = field('converters'), choice = field('engine');
  const retries = [field('retry'),field('retrySecond')];
  const retryOptions = field('retryOptions'), backToPdf = field('backToPdf');
  const heading = dialog.querySelector('h2');
  const webInfo = field('webInfo'), remove = field('removeModels');
  remove.onclick = async () => {
    if (!confirm('Remove the cached homr models for this trainer? The next browser scan will download them again.')) return;
    const current = controller;
    try {
      await web.removeModels();
      if (controller===current) remove.hidden = true;
    } catch {
      if (controller===current) field('tip').textContent = 'Could not remove the models. Check browser storage permissions.';
    }
  };
  const alternatives = dialog.querySelector('.pdf-alternatives');
  let controller, exportUrl, stopMonitoring;
  function clearDownload() {
    if (exportUrl) URL.revokeObjectURL(exportUrl);
    exportUrl = null;
    download.removeAttribute('href');
    download.hidden = true;
  }
  function clearRetries() {
    retryOptions.hidden = backToPdf.hidden = true;
    retryOptions.open = false;
    backToPdf.onclick = null;
    for (const button of retries) { button.onclick = null; button.hidden = true; }
  }
  function cancel() {
    controller?.abort();
    controller = null;
    stopMonitoring?.();
    stopMonitoring = null;
    use.onclick = select.onchange = null;
    field('practice').hidden = field('recording').hidden = true;
    field('part').onchange = field('octave').onchange = field('start-page').onchange = field('playAlong').onclick = null;
    choice.onchange = null;
    clearRetries();
    field('pasteHint').hidden = field('pairing').hidden = field('requirements').hidden = true;
    converters.hidden = webInfo.hidden = remove.hidden = true;
    alternatives.open = false;
    alternatives.hidden = true;
    alternateButton.onclick = matching.onclick = null;
    alternateButton.hidden = matching.hidden = true;
    prepare.hidden = true;
    exclude.checked = false;
    recent.hidden = true;
    recent.replaceChildren();
    field('handoff').hidden = true;
    field('savePdf').onclick = null;
    arrange.onclick = cleanup.onclick = dialog.onpaste = null;
    clearDownload();
    if (dialog.open) dialog.close();
  }
  field('cancel').onclick = cancel;
  dialog.oncancel = cancel;
  function offerFiles(pick, blank, paste, books, edit) {
    cancel();
    heading.textContent = 'Open PDF or images';
    progress.textContent = 'Choose files to use whole pages or select excerpts.';
    field('pasteHint').hidden = false;
    select.parentElement.hidden = use.hidden = help.hidden = true;
    dismiss.textContent = 'Cancel';
    prepare.hidden = alternatives.hidden = false;
    arrange.textContent = 'Choose files…';
    cleanup.textContent = 'Start a blank sheet';
    arrange.onclick = () => { cancel(); pick(); };
    cleanup.onclick = () => { cancel(); blank(); };
    recent.hidden = false;
    const note = document.createElement('p');
    note.textContent = 'This browser keeps five recent PDFs and any you star. Select a title to continue from its last page.';
    const list = document.createElement('div');
    list.textContent = 'Loading PDFs…';
    recent.append(note,list);
    function showRow(row) {
      const item = document.createElement('div');
      item.className = 'pdf-book-row';
      function action(label,run) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.onclick = async () => {
          list.inert = true;
          try { await run(); }
          catch {
            if (recent.contains(item)) progress.textContent = 'Could not update recent PDFs. Check browser storage or open the original PDF.';
          } finally { list.inert = false; }
        };
        item.append(button);
        return button;
      }
      if (!row.file) {
        const star = action(row.starred?'★':'☆',async ()=>{
          await books.star(row.key,!row.starred);
          await showBooks();
        });
        star.className = 'pdf-book-star';
        star.setAttribute('aria-pressed',String(!!row.starred));
        star.title = (row.starred?'Remove from favorites':'Add to favorites');
        star.setAttribute('aria-label',star.title+' · '+row.name);
      }
      const button = action(row.name,async ()=>{
        const file = await books.reopen(row);
        if (!recent.contains(item)) return;
        if (!file) {
          progress.textContent = 'The saved copy is unavailable. Use Choose files… to open the original.';
          return showBooks();
        }
        cancel();
        edit(file);
      });
      button.dataset.book = '';
      const detail = document.createElement('small');
      detail.textContent = 'Page '+(row.page+1)+' · '+(row.zoom==='1'?'Fit':Math.round(row.zoom*100)+'%')+
        (row.file?' · This tab only':'');
      button.append(detail);
      action('Forget',async ()=>{
        await books.forget(row.key);
        await showBooks();
      }).setAttribute('aria-label','Forget '+row.name);
      list.append(item);
    }
    async function showBooks() {
      const rows = await books.list();
      if (!recent.contains(list)) return;
      list.replaceChildren();
      for (const favorites of [true,false]) {
        const items = rows.filter(row=>!!row.starred===favorites);
        if (!items.length && (favorites || rows.length)) continue;
        const heading = document.createElement('h3');
        heading.textContent = favorites?'Favorites':'Recent PDFs';
        list.append(heading);
        items.forEach(showRow);
      }
      if (!rows.length) list.append('Open a PDF to see it here.');
      if (rows.some(row=>row.file)) list.append('Some copies could not be saved. Check browser storage space or permissions.');
    }
    showBooks();
    dialog.onpaste = event => {
      const files = Array.from(event.clipboardData?.files || []);
      if (!files.length) return;
      event.preventDefault();
      cancel();
      paste(files);
    };
    dialog.showModal();
  }
  async function offerScore(pdf, create, {canAttach, replacingPdf, attach, openMatching, edit, clean, recording}) {
    cancel();
    const request = new AbortController();
    controller = request;
    heading.textContent = 'Use this PDF';
    field('handoff').hidden = false;
    field('savePdf').onclick = () => downloadPdf(pdf);
    alternatives.hidden = false;
    select.parentElement.hidden = use.hidden = help.hidden = true;
    dismiss.textContent = 'Cancel';
    progress.textContent = pdf.name;
    field('recording').hidden = false;
    field('playAlong').onclick = () => { cancel(); recording(); };
    const isolate = dialog.querySelector('#pdf-isolate-tab');
    isolate.checked = true;
    prepare.hidden = false;
    arrange.textContent = 'Select and arrange excerpts…';
    cleanup.textContent = 'Clean up scanned pages…';
    arrange.onclick = () => { cancel(); edit(); };
    cleanup.onclick = () => { cancel(); clean(); };
    dialog.showModal();
    const [setup,homr] = await Promise.all([desktopSetup(request.signal),desktopSetup(request.signal,'homr')]);
    if (request.signal.aborted) return;
    const engines = ['homr','audiveris'].filter(e=>(e==='homr'?homr:setup)?.installed===true);
    if (web.supported()) engines.push('browser');
    choice.replaceChildren(...engines.map(e=>new Option(names[e]+(e==='homr' && homr.version?' '+homr.version:''),e)));
    const available = engines.length>0;
    field('pairing').hidden = false;
    field('pairHint').textContent = 'Open a matching MusicXML, MXL, MIDI or Guitar Pro file.' +
      (canAttach && replacingPdf ? ' Attaching to the current score will replace its PDF.' : '');
    if (available) {
      field('scanHint').textContent = scanRisk + (canAttach ? ' Opening the new score will replace the open score.' : '');
      converters.hidden = false;
      choice.onchange = () => {
        webInfo.hidden = choice.value!=='browser';
        if (!webInfo.hidden) {
          field('tip').textContent = 'Your music stays on this device. First scan downloads about 190 MB, including 160 MB of cached models. Start with a short excerpt.';
          web.hasModels().then(has=>{ if (!request.signal.aborted) remove.hidden = !has; }).catch(()=>{});
          return;
        }
        field('tip').textContent = choice.value==='homr' ?
          'Try homr first for printed standard notation. The first run may download models. Your music stays on this computer.' :
          'Try Audiveris for octave or rhythm errors, or to reuse the scan for precise note positions.';
      };
      choice.onchange();
    }
    if (!web.supported()) {
      field('requirements').hidden = false;
      field('requirements').textContent = 'Browser recognition needs HTTPS or localhost and a modern browser with storage enabled.' +
        (!available && (setup || homr) ? ' You can also install official homr or Audiveris on this computer.' : '');
    }
    help.hidden = !(setup || homr) || (setup?.installed && homr?.installed);
    use.textContent = 'Create practice score (experimental)';
    use.disabled = false;
    use.hidden = !available;
    use.onclick = () => {
      const mask = exclude.checked, engine = choice.value;
      cancel();
      create(mask,engine,isolate.checked);
    };
    alternateButton.hidden = false;
    alternateButton.textContent = canAttach ? 'Attach to current score' : 'Open digital score…';
    alternateButton.onclick = () => { cancel(); if (canAttach) attach(); else openMatching(); };
    matching.hidden = !canAttach;
    matching.onclick = () => { cancel(); openMatching(); };
  }
  async function start(pdf, open, {createScore = false, pdfDocument, engine='audiveris', back, original=pdf, isolateTab=false, replacing=false, prepared} = {}) {
    cancel();
    const browser = engine==='browser';
    const homr = engine==='homr' || browser;
    field('replace').hidden=!replacing;
    let retryCheck = 0;
    async function offerRetry(ready) {
      if (!createScore || controller!==request) return;
      const check = ++retryCheck;
      heading.textContent = ready ? 'Practice score ready' : 'Couldn’t create a practice score';
      dismiss.textContent = 'Close';
      if (!ready && back) {
        backToPdf.hidden = false;
        backToPdf.onclick = () => { cancel(); back(); };
      }
      const others = ['homr','audiveris','browser'].filter(e=>e!==engine);
      const available = await Promise.all(others.map(async e=>e==='browser' ? web.supported() :
        (await desktopSetup(request.signal,e))?.installed===true));
      // The player may have switched movements while the launcher was responding.
      if (controller!==request || select.disabled || check!==retryCheck || !available.some(Boolean)) return;
      if (ready) dismiss.after(retryOptions);
      else use.before(retryOptions);
      retryOptions.hidden = false;
      retryOptions.open = !ready;
      field('retryHint').hidden = !ready;
      others.filter((_,i)=>available[i]).forEach((other,i)=>{
        const retry = retries[i];
        retry.textContent = names[other]+(other==='browser'?' (up to 190 MB)':'');
        retry.hidden = false;
        retry.onclick = () => start(pdf,open,{createScore,engine:other,back,original,isolateTab,replacing,prepared});
      });
    }
    const request = new AbortController();
    controller = request;
    use.hidden = select.parentElement.hidden = help.hidden = true;
    use.disabled = select.disabled = false;
    dismiss.textContent = 'Cancel';
    heading.textContent = createScore ? 'Creating practice score…' : 'Analyze PDF with Audiveris';
    use.textContent = 'Review movement';
    progress.textContent = browser?'Preparing browser recognition…':'Checking the desktop launcher…';
    dialog.showModal();
    let setup;
    try {
      setup = browser ? {installed:true} : pdf && await desktopSetup(request.signal,engine);
      if (request.signal.aborted) return;
      if (!setup) {
        const manual = createScore ? 'Scores → Open File' : 'Import Audiveris MXL…';
        throw Error('Restart Guitar Trainer with the local launcher and refresh this tab. To open a separate score, choose '+manual+'.');
      }
      if (!setup.installed) throw Error(setup.error || 'Install '+names[engine]+' on this computer, then try again.');
      if (pdf.size>100*1024*1024) throw Error('Choose a PDF up to 100 MB, or select a shorter excerpt.');
      progress.textContent = 'Checking the printed page size…';
      // Retry the exact same masked pages. Only the display PDF supplies
      // embedded fret numbers, saved markings and the attachment identity.
      prepared ??= await prepareScan(pdf,pdfDocument,request.signal,isolateTab,progress);
      const dpi = homr ? null : prepared.dpi;
      const input = prepared.notation ? new File([prepared.notation],pdf.name,{type:'application/pdf'}) : pdf;
      if (request.signal.aborted) return;
      if (dpi && !setup.pageResolution) throw Error('These oversized pages need the updated desktop launcher. Close and restart the Guitar Trainer launcher, then refresh this tab and try again.');
      const scanHeaders = dpi ? {'X-Guitar-Trainer-PDF-DPI':String(dpi)} : {};
      progress.textContent = names[engine]+' is reading '+pdf.name+' on this computer.'+
        (dpi ? ' Using '+dpi+' DPI for the large printed pages.' : ' This can take several minutes.');
      const job = crypto.randomUUID();
      stopMonitoring = monitorConversion(field,job,setup.liveProgress,engine);
      let result;
      try {
        if (browser) {
          result = await web.recognize(input,request.signal,(text,value,total)=>{
            if (request.signal.aborted) return;
            progress.textContent = text;
            const meter = field('pages');
            if (total) { meter.max = total; meter.value = value; }
            else meter.removeAttribute('value');
          });
        } else {
          const response = await fetch(endpoint(engine), {method:'POST', redirect:'error', headers:{...headers(engine),...scanHeaders,'Content-Type':'application/pdf',
            'X-Guitar-Trainer-Job':job}, body:input, signal:request.signal});
          result = await response.json();
          if (!response.ok || !result.movements?.length) throw Error(result.error || 'The desktop launcher returned no movement.');
        }
      } finally {
        if (controller===request) { stopMonitoring?.(); stopMonitoring=null; }
      }
      if (request.signal.aborted) return;
      async function openMovement(index) {
        clearDownload();
        use.disabled = select.disabled = true;
        if (createScore) {
          clearRetries();
          field('practice').hidden = true;
          field('part').onchange = field('octave').onchange = field('start-page').onchange = null;
          heading.textContent = 'Checking practice score…';
          use.hidden = true;
          use.onclick = null;
        }
        try {
          const bytes = browser ? new TextEncoder().encode(result.movements[index].xml) :
            Uint8Array.from(atob(result.movements[index].data), c => c.charCodeAt(0));
          const suffix = result.movements.length > 1 ? ' - Movement '+(index+1) : '';
          const name = pdf.name.replace(/\.pdf$/i,'')+suffix+(homr?'.musicxml':'.mxl');
          const file = new File([bytes],name,{type:homr?'application/vnd.recordare.musicxml+xml':'application/vnd.recordare.musicxml'});
          download.textContent = createScore ? (homr?'Download MusicXML':'Download MXL') : 'Save Audiveris MXL';
          progress.textContent = createScore ? 'Checking the recognized music…' : 'Audiveris finished. Matching the printed notes to your open score…';
          exportUrl = URL.createObjectURL(file);
          download.href = exportUrl;
          download.download = name;
          if (createScore) {
            download.hidden = false;
            await preparePracticeScore(dialog,original,file,request.signal,open,prepared.pages,!!prepared.notation,
              {engine,label:names[engine],warning:result.warning,multiple:result.movements.length>1});
            return;
          }
          await open(file, request.signal);
          if (!request.signal.aborted) cancel();
        } catch (error) {
          if (request.signal.aborted) return;
          progress.textContent = (createScore ? '' : 'Audiveris finished, but Guitar Trainer could not open the highlight review. ')+error.message;
          download.hidden = !exportUrl;
          dismiss.textContent = 'Close';
        } finally {
          if (controller===request) {
            select.disabled = false;
            if (!createScore) use.disabled = false;
            offerRetry(!use.hidden && !use.disabled);
          }
        }
      }
      if (result.movements.length === 1) return openMovement(0);
      select.replaceChildren(...result.movements.map((m,i) => new Option((i+1)+' · '+m.name,i)));
      if (createScore) {
        select.parentElement.hidden=false;
        select.onchange=()=>openMovement(select.selectedIndex);
        return openMovement(0);
      }
      progress.textContent = 'Audiveris found several movements. Choose the one that matches your open score.';
      use.hidden = select.parentElement.hidden = false;
      use.onclick = () => openMovement(select.selectedIndex);
    } catch (error) {
      if (request.signal.aborted) return;
      progress.textContent = error.message || 'Could not contact the desktop launcher.';
      alternatives.hidden = !createScore;
      help.hidden = browser || !setup;
      offerRetry(false);
    }
  }
  return {start, cancel, offerScore, offerFiles};
}
