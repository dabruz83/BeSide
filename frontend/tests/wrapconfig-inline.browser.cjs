// Uses the real editor and draft hook; no backend, real account or notification.
const {webkit}=require('playwright'),{buildSync}=require('esbuild');
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),os=require('os');
const root=path.resolve(__dirname,'..'),out=fs.mkdtempSync(path.join(os.tmpdir(),'wrap-editor-'));
buildSync({entryPoints:[path.join(__dirname,'wrapconfig-editor.fixture.jsx')],bundle:true,loader:{'.js':'jsx'},jsx:'automatic',outfile:path.join(out,'app.js')});
(async()=>{const browser=await webkit.launch(),errors=[];let checks=0;
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
 const css=fs.readFileSync(path.join(root,'build/assets',fs.readdirSync(path.join(root,'build/assets')).find(f=>f.endsWith('.css'))),'utf8');
 await page.route('**/*',r=>{if(!r.request().url().startsWith('http'))return r.continue();const p=decodeURIComponent(new URL(r.request().url()).pathname);return p.startsWith('/assets/')?r.fulfill({path:path.join(root,'public',p)}).catch(()=>r.abort()):r.fulfill({contentType:'text/html',body:`<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}body{margin:0;background:#13131f}</style>`});});
 const boot=async()=>{await page.goto('http://editor.test');await page.addScriptTag({path:path.join(out,'app.js')});};await boot();
 const state=()=>page.evaluate(()=>editorState.zoneSelections.graphics);
 const click=label=>page.getByRole('button',{name:label,exact:true}).evaluate(e=>e.click());
 const choose=async(index,preset)=>{await page.getByRole('list',{name:'Grafiche applicate'}).locator('li').nth(index).locator('button').first().evaluate(e=>e.click());await page.locator('[data-motif="'+preset+'"]').click();};
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 for(const v of ['city_car','suv','station_wagon','minibus','commercial_compact','commercial_large','commercial_flatbed']){
  console.log('Inline',v);await boot();await page.evaluate(()=>sessionStorage.clear());await page.evaluate(v=>showEditor(v),v);await settle();if(v.startsWith('commercial'))await click('Motivi pubblicitari');await click('+ Aggiungi grafica');await settle();
  for(const size of [{width:390,height:844},{width:844,height:390}]){
   await page.setViewportSize(size);
   for(const full of [false,true]){
    if(full)await click('Schermo intero');const scope=full?page.getByRole('dialog'):page.locator('main');
    for(const label of ['rotazione','dimensioni','ritaglio']){
     await scope.getByRole('button',{name:'Modifica '+label}).click();await settle();const panel=scope.locator('[data-context-panel]'),context=scope.getByTestId('graphic-context');
     assert.equal(await panel.count(),1);const top=await context.locator('button[aria-expanded]').first().boundingBox(),box=await panel.boundingBox();assert.ok(box.y>=top.y+top.height);
     if(!full)assert.equal(await page.locator('.wrap-layout > aside').isVisible(),false);
     if(label==='rotazione'){await scope.getByLabel('Rotazione',{exact:true}).fill('17');await settle();}
    }
    const saved=await state();await page.evaluate(()=>document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})));await settle();assert.equal(await scope.getByTestId('graphic-context').count(),0);assert.deepEqual(await state(),saved);
    if(full)await click('Esci');assert.equal(await page.locator('.wrap-layout > aside').isVisible(),true);
    await page.getByRole('list',{name:'Grafiche applicate'}).locator('li button').first().evaluate(e=>e.click());await settle();checks++;
   }
  }
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({inlineCases:checks}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
