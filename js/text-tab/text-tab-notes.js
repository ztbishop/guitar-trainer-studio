// SPDX-License-Identifier: AGPL-3.0-or-later
// Fallback for one complete system. Only the reader sees this grid.
// Keep each fret at its printed column. The normal tuning, chord,
// coverage, position and output checks still have to accept the result.
export function notesGrid(lines,marks){
  if(lines.some(s=>s.length>150))return;
  const rows=lines.map(row=>row.match(/^(\s*(?:[a-g][#b]?)?\s*)([|+-])(.+)$/i));
  if(rows.some(r=>!r||r[1].length!==rows[0][1].length))return;
  const named=rows.every(r=>r[1].trim());
  if(!named&&!rows.every(r=>!r[1].trim()&&r[2]==='|'))return;
  const reasons=new Set(),clean=[];
  const warn=text=>reasons.add(text);
  const blank=token=>'-'.repeat(token.length);
  const plus=rows.some(r=>r[2]==='+');
  if(plus){
    const bars=s=>[...s.matchAll(/[+|]/g)].map(m=>m.index).join(',');
    if(!rows.every(r=>r[2]!=='-'&&bars(r[3])===bars(rows[0][3])))return;
    warn('Read aligned + signs as barlines. Check the chord columns.');
  }else if(!rows.every(r=>r[2]===rows[0][2]))return;
  for(const [,label,edge,raw] of rows){
    const rest=plus?raw.replace(/\+$/,'|'):raw;
    const last=rest.lastIndexOf('|');
    let body=rest;
    if(last>=0){
      const tail=rest.slice(last+1).trim();
      // Never cut off an unterminated measure or a second set of notes.
      if(/^(?:\d+ beats? rest[ a-z]*|<-+\s*\(\d+\) second time)$/i.test(tail)){
        warn('Check the ending. Printed rests and alternate endings are not expanded.');
      }else if(tail&&!/^[-:.*]+$/.test(tail)){
        if(/[-=]{2,}|[-=]\d|\d[-=]|^\d|\d[hpsb/\\]+\d|^[hpsb/\\]+\d/i.test(tail)||
            !/^(?:[x×]\s*\d+$|\(?[a-z]{2,}\b|\.{2,}[a-z]|[/\\]\s*=)/i.test(tail))return;
        warn('Check directions after the final bar. Repeats play once.');
      }
      body=rest.slice(0,last);
    }else if(!/[-=]{2}/.test(rest))return;
    if(plus)body=body.replace(/\+/g,'-');
    body=body.replace(/ +<-+$/,blank);
    body=body.replace(/ +> +[1-9]\d?x-*$/i,token=>{
      warn('Check the repeat count. This group plays once.');
      return blank(token);
    }).replace(/ +>-+$/,blank);
    body=body.replace(/[–—]|\(let ring\)|\\vib\b|\btriols\b|\blet ring\b/gi,token=>{
      warn('Check the spacing and sustain against the printed line.');
      return blank(token);
    });
    if(!body||/[<>\[\]{}#%]|\d\*|\*\d/.test(body))return;
    if(/\|/.test(body)||edge!=='|'||last<0)warn('Check the chord columns. Printed bars were ignored here.');
    body=body.replace(/\|/g,'-');
    // A bend destination is a pitch to reach, not a new picked fret.
    // Mask only complete chains and only releases back to the base.
    body=body.replace(/(?<!\d)(\d{1,2})((?:[bB](?:\(\d{1,2}\)|\d{1,2})(?!\d)(?:[rR]\d{0,2}(?!\d))?)+)/g,
      (token,base,chain)=>{
        for(const m of chain.matchAll(/([br])\(?(\d*)/gi)){
          if(!m[2])continue;
          const n=+m[2];
          if(String(n)!==m[2]||n>24||(/b/i.test(m[1])?n<=+base:n!==+base))return token;
        }
        warn('Bends use the starting fret. Check releases and repeated bends.');
        return base+blank(chain);
      });
    if(marks.release)body=body.replace(/(?<!\d)(\d{1,2})(\^-+\1r)(?!\d)/gi,(_,n,release)=>{
      warn('A bend and matching release play once at the starting fret.');
      return n+blank(release);
    });
    // Explicit ties such as 2====(2)==(2) sustain one attack.
    body=body.replace(/(?<!\d)(\d{1,2})((?:=+\(\1\))+)/g,(_,n,ties)=>{
      warn('Matching frets joined by = are held once.');
      return n+blank(ties);
    });
    if(/[br]\(?\d|\dr|[x×]\s*\d|\d+\s*x\s*$|[=^]-*\(/i.test(body))return;
    for(const [run] of body.matchAll(/\d+/g)){
      if((run.length>2||/^0\d/.test(run))&&!/^([03-9])\1{2,}$/.test(run))return;
    }
    if(/[()]/.test(body)){
      if(marks.ghost||marks.hold||marks.tappedKey)return;
      body=body.replace(/\((\d{1,2})\)/g,(_,n)=>{
        warn('Parenthesized frets are played. Check for ties or optional notes.');
        return '-'+n+'-';
      });
      if(/[()]/.test(body))return;
    }
    if(/[xX]/.test(body))warn('Muted x marks have no pitched target.');
    // Handle printed effects without accepting arbitrary prose or
    // treating a technique count, fraction or timestamp as a note.
    if(/[^-\d ~^=.\x60/\\hpsvtxb_*r]/i.test(body)||/\d\.\d|[br]~+\d/i.test(body))return;
    if(/[^\d-]/.test(body))warn('Check the printed frets. Effects and spacing are simplified.');
    clean.push(label+'|'+body.replace(/[^\d]/g,'-'));
  }
  const width=Math.max(...clean.map(s=>s.length));
  if(width>=150||!clean.some(s=>/\d/.test(s)))return;
  const strings=clean.map(row=>row.padEnd(width,'-')+'|');
  if(!reasons.size||strings.every((s,i)=>s===lines[i]))return;
  return {strings,reason:'Notes Only · '+[...reasons].join(' ')};
}
