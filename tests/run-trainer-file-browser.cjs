// Use a disposable browser library and the same score bytes for every edition.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const server=require('../local-web-server.cjs').createAppServer();
(async()=>{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
    try {
        const page=await browser.newPage({viewport:{width:390,height:800}});
        page.setDefaultTimeout(12000);
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        await page.addInitScript(()=>{
            localStorage.setItem('pt_firstRunIntroSeen','true');
            Object.defineProperty(navigator,'requestMIDIAccess',{value:undefined});
        });
        await page.goto(origin);
        await page.waitForSelector('#fretboard-content svg',{state:'attached'});
        await page.evaluate(async()=>{
            window.state=(await import('./js/app-state.js')).AppState;
            window.store=new (await import('./js/library-store.js')).LibraryStore();
        });
        const scores=()=>page.evaluate(async()=>(await store.list()).scores);
        const song={id:'song',title:'Study',fileName:'study.gp',
            data:fs.readFileSync(path.join(__dirname,'../assets/demos/first-notes.gp')).toString('base64')};
        const data={format:'guitar-trainer-library',version:2,mediaProfiles:[],folders:[],scores:[song]};
        const file=(payload,name='Study.JSON')=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))});
        const input=page.locator('#score-file-input');
        assert((await input.getAttribute('accept')).split(',').includes('.json'));
        const dialog=page.locator('dialog.trainer-import');
        const open=dialog.getByRole('button',{name:'Import and open'});
        const cancel=async()=>{await dialog.locator('[data-cancel]').click();await dialog.waitFor({state:'detached'});};
        const drop=async payload=>page.evaluate(payload=>{
            const dt=new DataTransfer();
            dt.items.add(new File([JSON.stringify(payload)],'Study.json',{type:'application/json'}));
            document.querySelector('#alphatab-wrapper').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
        },payload);
        await input.setInputFiles(file({settings:true}));
        await dialog.locator('.transfer-error').waitFor();
        assert(await dialog.locator('[data-import]').isDisabled());
        assert(!await open.isVisible());
        await cancel();
        await input.setInputFiles([file(data),file(data,'More.json')]);
        await dialog.getByText('Review overlaps (1)').waitFor();
        assert(!await open.isVisible());
        await cancel();
        const second={...song,id:'second',title:'Second',data:Buffer.from('second').toString('base64')};
        await input.setInputFiles(file({...data,scores:[song,second]}));
        await dialog.getByText(/2 scores selected/).waitFor();
        assert(!await open.isVisible());
        await cancel();
        assert.equal((await scores()).length,0);
        await page.keyboard.press('Escape');
        await drop(data);
        await open.waitFor();
        assert(await open.evaluate(b=>{
            const rect=b.getBoundingClientRect();
            return document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2)===b;
        }));
        if(process.env.IMPORT_SHOT)await page.screenshot({path:process.env.IMPORT_SHOT});
        await open.click();
        await page.waitForFunction(()=>state.playerReady && state.currentScoreFile?.fileName==='study.gp');
        assert.equal((await scores()).length,1);
        await page.setViewportSize({width:1150,height:800});
        await input.setInputFiles(file(data));
        const policy=dialog.locator('[data-policy] select');
        await policy.selectOption('skip');
        await dialog.getByText(/Skip · 1/).waitFor();
        assert(!await open.isVisible());
        await policy.selectOption('copy');
        await dialog.getByText(/Add as a copy · 1/).waitFor();
        await open.click();
        await page.waitForFunction(()=>state.playerReady && state.currentScoreFile?.copyId);
        const saved=await scores();
        assert.equal(saved.length,2);
        const copy=saved.find(row=>row.copyId);
        assert.equal(copy.title,'Study (Copy 1)');
        assert.equal(await page.evaluate(()=>state.currentScoreFile.copyId),copy.copyId);
        await input.setInputFiles(file(data));
        await open.waitFor();
        await dialog.locator('[data-import]').click();
        await page.waitForFunction(()=>document.querySelector('#library-status').textContent.startsWith('Library merged:'));
        assert.equal(await page.evaluate(()=>state.currentScoreFile.copyId),copy.copyId);
        const pair={id:'pair',title:'Printed study',fileName:'practice.pdf',data:(await page.pdf()).toString('base64'),
            pdfRecording:{mediaHash:'a'.repeat(64),mediaName:'take.wav',boxes:{},anchors:[]}};
        await input.setInputFiles(file({...data,version:5,scores:[pair]}));
        await open.click();
        await page.frameLocator('#pdf-recording-room iframe').getByText('Choose the original recording to reconnect this saved PDF.').waitFor();
        assert.deepEqual(errors,[]);
        console.log('Passed direct Trainer JSON picker and drop, cancellation, collections, skip, exact copy opening and import without switching.');
    } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
