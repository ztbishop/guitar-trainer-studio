// Build a temporary grayscale PDF for Audiveris only. Keep the original
// page coordinates so note positions still refer to the unmodified PDF.
import {notationAboveTab,readPdfRaster,detectStaves} from './pdf-measure-detection.js';

// A bar that joins both staves must end at the last notation line in the
// scan. Keep low notes and ledger lines between the staves.
function scanBands(pixels,width,height) {
  const bands=notationAboveTab(pixels,width,height);
  if (!bands.length) return [];
  const staves=detectStaves(pixels,width,height);
  for (const [i,band] of bands.entries()) {
    const staff=staves[i*2], tab=staves[i*2+1];
    const tails=[];
    const top=staff.bottom+1, bottom=tab.top-1;
    if (bottom-top < staff.gap*2) return [];
    for(let x=0;x<width;x++) {
      let count=0;
      for (let y=top;y<=bottom;y++) if(pixels[y*width+x]<225)count++;
      if(count<.9*(bottom-top+1))continue;
      const last=tails.at(-1);
      if(last && x===last.end+1)last.end=x;
      else tails.push({start:x,end:x});
    }
    band.tails=tails.map(t=>({x:(t.start-1)/width,w:(t.end-t.start+3)/width}));
    band.tailTop=(staff.bottom+staff.gap*.1)/height;
  }
  return bands;
}

async function notationPage(page, systems, dpi, signal) {
  const viewport=page.getViewport({scale:dpi/72});
  const canvas=document.createElement('canvas');
  const width=canvas.width=Math.ceil(viewport.width),height=canvas.height=Math.ceil(viewport.height);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const render=page.render({canvas,canvasContext:ctx,viewport});
  const cancel=()=>render.cancel();
  signal.addEventListener('abort',cancel,{once:true});
  try {
    await render.promise;
    ctx.fillStyle='white';
    for (const {end,bottom,tailTop,tails} of systems) {
      for(const tail of tails)ctx.fillRect(tail.x*width,tailTop*height,tail.w*width,(bottom-tailTop)*height);
      ctx.fillRect(0,Math.floor(end*height),width,Math.ceil((bottom-end)*height));
    }
    const gray=new Uint8Array(width*height);
    for(let y=0;y<height;y+=256) {
      const {data}=ctx.getImageData(0,y,width,Math.min(256,height-y));
      for(let i=0,k=y*width;i<data.length;i+=4,k++)gray[k]=(data[i]+2*data[i+1]+data[i+2])/4;
    }
    const stream=new Blob([gray]).stream().pipeThrough(new CompressionStream('deflate'));
    return {width,height,image:await new Response(stream).blob()};
  } finally {
    signal.removeEventListener('abort',cancel);
    canvas.width=canvas.height=1;
  }
}

export async function notationPdf(doc,dpi,signal,progress) {
  // Require unambiguous notation and six-line pairs throughout the document.
  const pages=[];
  for(let i=1;i<=doc.numPages;i++) {
    signal.throwIfAborted();
    const page=await doc.getPage(i);
    const systems=await readPdfRaster(page,scanBands);
    if (!systems.length || systems.some((s,j)=>s.bottom<=s.end || s.bottom>(systems[j+1]?.y ?? 1))) return null;
    pages.push({page,systems});
  }
  const chunks=[], offsets=[0], refs=[];
  let size=0;
  const write=chunk=>{chunks.push(chunk);size+=typeof chunk==='string'?chunk.length:chunk.size;};
  const object=(id,...pieces)=>{
    offsets[id]=size;
    write(id+' 0 obj\n');
    for(const piece of pieces) write(piece);
    write('\nendobj\n');
  };
  write('%PDF-1.4\n');
  object(1,'<< /Type /Catalog /Pages 2 0 R >>');
  for(const [i,{page,systems}] of pages.entries()) {
    signal.throwIfAborted();
    progress(i+1,pages.length);
    const {width:w,height:h}=page.getViewport({scale:1});
    if (Math.max(w,h)*dpi/72>32767) return null;
    const {width,height,image}=await notationPage(page,systems,dpi,signal);
    const id=3+i*3;
    refs.push(id+' 0 R');
    object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
    object(id+1,'<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length '+image.size+' >>\nstream\n',image,'\nendstream');
    const draw='q '+w+' 0 0 '+h+' 0 0 cm /Im Do Q';
    object(id+2,'<< /Length '+draw.length+' >>\nstream\n'+draw+'\nendstream');
    if (size>100*1024*1024) return null;
  }
  object(2,'<< /Type /Pages /Count '+refs.length+' /Kids ['+refs.join(' ')+'] >>');
  const start=size;
  write('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(const offset of offsets.slice(1)) write(String(offset).padStart(10,'0')+' 00000 n \n');
  write('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'});
}
