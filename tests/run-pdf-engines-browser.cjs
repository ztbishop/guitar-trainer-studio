// With the local launcher and both installed engines, exercise real conversions.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const hash=buffer=>crypto.createHash('sha256').update(buffer).digest('hex');
const source=process.argv[2] || path.join(__dirname,'../docs/examples/First-notes.pdf');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  const p=await browser.newPage({viewport:{width:1280,height:840}});
  try {
    const posts=[],errors=[];
    const field=name=>p.locator('#pdf-analysis [data-field="'+name+'"]');
    const heading=p.locator('#pdf-analysis-heading');
    const shots=process.env.GTS_TEST_SCREENSHOTS;
    const shot=async name=>{if(shots)await p.screenshot({path:path.join(shots,'desktop-'+name+'.png')});};
    p.on('pageerror',e=>errors.push(e.message));
    p.on('dialog',d=>{errors.push(d.message());d.dismiss();});
    await p.route('**/desktop/*',r=>{
      const request=r.request();
      if(request.method()==='POST') posts.push([request.url(),hash(request.postDataBuffer())]);
      return r.continue();
    });
    await p.goto(process.env.GTS_TEST_ORIGIN || 'http://127.0.0.1:5593');
    await p.locator('#pdf-analysis').waitFor({state:'attached'});
    await p.locator('#pdf-create-file').setInputFiles(source);
    await field('alternate').waitFor();
    assert.equal(await field('engine').inputValue(),'homr');
    await field('exclude').check();
    await shot('chooser');
    await field('use').click();
    const frame=p.locator('.excerpt-editor [data-el=frame]');
    await frame.locator('canvas').waitFor();
    const {x,y,width,height}=await frame.boundingBox();
    await p.mouse.move(x+width*.02,y+height*.01);
    await p.mouse.down();
    await p.mouse.move(x+width*.93,y+height*.055,{steps:5});
    await p.mouse.up();
    await p.locator('.excerpt-editor [data-el=build]').click();
    for(const engine of ['homr','audiveris']){
      await heading.filter({hasText:/ready|Couldn/}).waitFor({timeout:600000});
      console.log(engine,await field('progress').innerText(),await field('summary').textContent());
      await shot(engine);
      assert.equal(await heading.innerText(),'Practice score ready');
      await field('retryOptions').waitFor();
      assert(!await field('retryOptions').evaluate(d=>d.open));
      assert.equal(await field('download').innerText(),engine==='homr'?'Download MusicXML':'Download MXL');
      assert(await field('use').isEnabled());
      if(engine==='homr'){
        await field('retryOptions').locator('summary').click();
        await field('retry').click();
      }
    }
    assert.equal(posts.length,2);
    assert.equal(posts[0][1],posts[1][1]);
    assert.notEqual(posts[0][1],hash(fs.readFileSync(source)));
    await field('use').click();
    await p.locator('#pdf-page option').first().waitFor({state:'attached'});
    await p.locator('#pdf-highlight-review[open]').waitFor();
    await p.locator('#pdf-highlight-review [data-field=cancel]').click();
    await p.locator('#btn-scores').click();
    await p.locator('#library-save').click();
    await p.locator('.library-score-open').first().waitFor();
    const result=await p.evaluate(async()=>{
      const {LibraryStore,validateBackup}=await import('./js/library-store.js');
      const {scores}=await validateBackup(await new LibraryStore().backup());
      return scores[0].pdf.hash;
    });
    assert.equal(result,hash(fs.readFileSync(source)));
    assert.deepEqual(errors,[]);
    console.log('Passed real converter retry on identical masked pages and saved unmodified original.');
  } catch(error){
    console.error(await p.locator('dialog[open]').allInnerTexts());
    throw error;
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
