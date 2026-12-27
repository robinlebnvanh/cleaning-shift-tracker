// Self-hosted browser checks. Requires Playwright and a test browser only.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const vm=require('node:vm');
const path=require('node:path');
const ROOT=path.join(__dirname,'..');
let URL=process.env.TEST_URL;
async function suite(engine,name){
  const browser=await engine.launch({headless:true,...(name==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  try{
    await page.goto(URL);await page.waitForSelector('.shift');assert.equal(await page.locator('.shift').count(),3);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.click('#clearSamples');assert.equal(await page.locator('.shift').count(),0);
    await page.click('#addShift');await page.fill('#address','West End');await page.fill('#start','08:00');await page.fill('#end','12:30');await page.fill('#breakMin','30');await page.fill('#rate','40');
    assert.equal(await page.textContent('#previewAmount'),'$160.00');await page.click('#shiftForm button[type=submit]');await page.waitForSelector('.shift');assert.equal(await page.textContent('#gross'),'$160.00');assert.equal(await page.textContent('#tax'),'$40.00');
    await page.click('[data-action=edit]');await page.fill('#rate','45');await page.click('#shiftForm button[type=submit]');assert.equal(await page.textContent('#gross'),'$180.00');
    await page.reload();assert.equal(await page.locator('.shift').count(),1);assert.equal(await page.textContent('#gross'),'$180.00');
    const download=page.waitForEvent('download');await page.click('#exportCSV');const file=await download;const csv=await fs.readFile(await file.path(),'utf8');assert.ok(csv.includes('West End'));assert.ok(csv.includes('180.00'));
    await page.click('#openSettings');await page.fill('#taxRate','20');await page.click('#settingsForm button[type=submit]');assert.equal(await page.textContent('#tax'),'$36.00');
    await page.click('#openSettings');const bd=page.waitForEvent('download');await page.click('#backupJSON');const backup=JSON.parse(await fs.readFile(await (await bd).path(),'utf8'));assert.equal(backup.records.length,1);assert.equal(JSON.stringify(backup).includes('token'),false);await page.click('[data-close=settingsDialog]');
    await page.click('[data-action=delete]');assert.equal(await page.locator('.shift').count(),0);
    await page.click('#openSettings');await page.setInputFiles('#importFile',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});await page.waitForFunction(()=>JSON.parse(localStorage.getItem('cleaning-shifts-v1')).records.some(s=>!s.deleted));await page.click('[data-close=settingsDialog]');assert.equal(await page.locator('.shift').count(),1);
    // Native text rendering protects user-entered strings from HTML execution.
    await page.click('[data-action=edit]');await page.fill('#note','<img src=x onerror=alert(1)>');await page.click('#shiftForm button[type=submit]');assert.equal(await page.locator('.shift img').count(),0);
    // Local tab changes must invalidate an already-open editor.
    await page.click('[data-action=edit]');const tab2=await ctx.newPage();await tab2.goto(URL);await tab2.click('#addShift');await tab2.fill('#address','Second tab');await tab2.click('#shiftForm button[type=submit]');await page.waitForFunction(()=>document.querySelectorAll('.shift').length===2);await page.click('#shiftForm button[type=submit]');assert.match(await page.textContent('#shiftError'),/Dữ liệu đã thay đổi/);await page.click('[data-close=shiftDialog]');await tab2.close();
    // Wait until actual service worker control before going offline and reloading.
    await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);await ctx.setOffline(true);await page.reload();assert.equal(await page.locator('.shift').count(),2);await page.click('#addShift');await page.fill('#address','Offline clean');await page.click('#shiftForm button[type=submit]');assert.equal(await page.locator('.shift').count(),3);await ctx.setOffline(false);
    if(name==='chromium'){
      const previewDir=path.resolve(ROOT,'..','previews');await fs.mkdir(previewDir,{recursive:true});
      await page.screenshot({path:path.join(previewDir,'mobile.png'),fullPage:true});
      await page.setViewportSize({width:1280,height:900});await page.screenshot({path:path.join(previewDir,'desktop.png'),fullPage:true});
    }
    assert.deepEqual(errors,[]);console.log('PASS '+name+': CRUD, totals, export/import, escaping, multi-tab protection, offline reload/write, mobile layout');
  }finally{await browser.close();}
}
async function syncSuite(){
  const core=(await fs.readFile(path.join(ROOT,'index.html'),'utf8')).match(/<script id="domain-code">([\s\S]*?)<\/script>/)[1];
  const v=vm.createContext({Intl,Date,Map,Set,JSON});vm.runInContext(core+'\n'+await fs.readFile(path.join(ROOT,'google-apps-script/Server.gs'),'utf8')+'\nglobalThis.plan=planSync_;',v);
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});const ctx=await browser.newContext({serviceWorkers:'block'}),page=await ctx.newPage();let records=[],postCount=0;
  await ctx.route('https://script.google.com/macros/s/test-deployment/exec*',async route=>{const req=route.request();let result={ok:true,schema:1,cloudId:'test-sheet',records};if(req.method()==='POST'&&JSON.parse(req.postData()).action==='syncAll'){postCount++;const plan=v.plan(records,JSON.parse(req.postData()).changes);if(!plan.conflicts.length)records=JSON.parse(JSON.stringify(plan.records));result={...result,records,conflicts:JSON.parse(JSON.stringify(plan.conflicts))};}await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(result)});});
  try{
    await page.goto(URL);await page.click('#openSettings');await page.fill('#syncUrl','https://script.google.com/macros/s/test-deployment/exec');await page.fill('#syncToken','test-token-24-characters-long');await page.uncheck('#autoSync');await page.click('#settingsForm button[type=submit]');await page.click('#syncTop');await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Đã đồng bộ hai chiều'));assert.equal(records.length,0);assert.equal(await page.locator('.shift').count(),0); // Never upload demo data.
    await page.click('#addShift');await page.fill('#address','Actual client');await page.click('#shiftForm button[type=submit]');await page.click('#syncTop');await page.waitForFunction(()=>JSON.parse(localStorage.getItem('cleaning-shifts-v1')).records[0]?.rev===1);assert.equal(records.length,1);assert.equal(postCount,1);
    // Simulate a remote edit and a conflicting local edit.
    records[0]={...records[0],rate:50,amount:150,rev:2};await page.click('[data-action=edit]');await page.fill('#rate','60');await page.click('#shiftForm button[type=submit]');await page.click('#syncTop');await page.waitForSelector('#conflictDialog[open]');assert.equal(records[0].rate,50);await page.selectOption('#conflictList select','local');await page.click('#resolveConflicts');await page.click('#syncTop');await page.waitForFunction(()=>JSON.parse(localStorage.getItem('cleaning-shifts-v1')).records[0]?.rev===3);assert.equal(records[0].rate,60);
    // A deletion reaches a second device and is retained as a tombstone.
    page.on('dialog',d=>d.accept());await page.click('[data-action=delete]');await page.click('#syncTop');await page.waitForFunction(()=>Object.keys(JSON.parse(localStorage.getItem('cleaning-shifts-v1')).pending).length===0);assert.equal(records[0].deleted,true);
    console.log('PASS sync integration: GET restore, POST push, demo exclusion, revision conflict/resolution, deletion acknowledgement (mock transport; actual Apps Script account not configured)');
  }finally{await browser.close();}
}
async function autoSyncSuite(){
  const core=(await fs.readFile(path.join(ROOT,'index.html'),'utf8')).match(/<script id="domain-code">([\s\S]*?)<\/script>/)[1];
  const v=vm.createContext({Intl,Date,Map,Set,JSON});vm.runInContext(core+'\n'+await fs.readFile(path.join(ROOT,'google-drive-json/Code.gs'),'utf8').then(text=>text.slice(text.indexOf('function planSync_')))+'\nglobalThis.plan=planSync_;',v);
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  let records=[],fail=false,reads=0,writes=0;
  async function device(){
    const ctx=await browser.newContext({serviceWorkers:'block'});const page=await ctx.newPage();page.on('dialog',d=>d.accept());
    await ctx.route('https://script.google.com/macros/s/test-deployment/exec*',async route=>{
      const req=route.request();assert.equal(req.method(),'POST');assert.ok(!req.url().includes('token='));if(fail)return route.abort();
      const body=JSON.parse(req.postData());let result={ok:true,schema:1,cloudId:'test-json',records,storage:'drive-json'};
      if(body.action==='syncAll'){const p=v.plan(records,body.changes);if(!p.conflicts.length){records=JSON.parse(JSON.stringify(p.records));writes++;}result={...result,records,conflicts:JSON.parse(JSON.stringify(p.conflicts))};}else reads++;
      await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(result)});
    });
    await page.goto(URL);await page.click('#openSettings');await page.fill('#syncUrl','https://script.google.com/macros/s/test-deployment/exec');await page.fill('#syncToken','test-token-24-characters-long');await page.click('#settingsForm button[type=submit]');await page.waitForFunction(()=>!!JSON.parse(localStorage.getItem('cleaning-shifts-v1')).settings.lastSync);
    return {ctx,page};
  }
  async function saved(page){await page.waitForFunction(()=>Object.keys(JSON.parse(localStorage.getItem('cleaning-shifts-v1')).pending).length===0);}
  async function add(page,address){await page.click('#addShift');await page.fill('#address',address);await page.click('#shiftForm button[type=submit]');}
  try{
    const a=await device();assert.equal(records.length,0);await add(a.page,'Device A client');await saved(a.page);assert.equal(records.length,1);
    const b=await device();assert.equal(await b.page.locator('.shift').count(),1);
    await a.ctx.setOffline(true);await add(a.page,'Offline pending client');assert.equal(records.length,1);assert.equal(await a.page.locator('.shift').count(),2);
    await a.ctx.setOffline(false);await saved(a.page);assert.equal(records.filter(s=>!s.deleted).length,2);
    await b.page.reload();await b.page.waitForFunction(()=>document.querySelectorAll('.shift').length===2);
    await b.page.locator('.shift').filter({hasText:'Device A client'}).locator('[data-action=delete]').click();await saved(b.page);
    await a.page.reload();await a.page.waitForFunction(()=>document.querySelectorAll('.shift').length===1);
    fail=true;await add(a.page,'Retained after failure');await a.page.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('chưa đồng bộ'));assert.equal(records.filter(s=>!s.deleted).length,1);assert.equal(await a.page.locator('.shift').count(),2);
    assert.ok(await a.page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('cleaning-shifts-v1')).pending).length>0));
    fail=false;await a.ctx.setOffline(true);await a.ctx.setOffline(false);await saved(a.page);assert.equal(records.filter(s=>!s.deleted).length,2);
    assert.ok(reads>=5&&writes>=4);console.log('PASS automatic sync: save to shared JSON, restore second device, offline queue/reconnect, remote deletion, failed-write retention/recovery, token never in URL');
  }finally{await browser.close();}
}
(async()=>{
  let server;
  if(!URL){
    server=require('node:http').createServer(async(req,res)=>{
      try{
        const pathname=new globalThis.URL(req.url,'http://localhost').pathname;
        const file=path.resolve(ROOT,'.'+decodeURIComponent(pathname==='/'?'/index.html':pathname));
        if(!file.startsWith(ROOT+path.sep))throw Error('Invalid path');
        const mime={'.html':'text/html','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png'};
        res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'text/plain'});res.end(await fs.readFile(file));
      }catch{res.writeHead(404);res.end('Not found');}
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));URL='http://127.0.0.1:'+server.address().port;
  }
  try{await suite(chromium,'chromium');if(require('fs').existsSync(webkit.executablePath()))await suite(webkit,'webkit');await syncSuite();await autoSyncSuite();}
  finally{if(server)await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exit(1);});
