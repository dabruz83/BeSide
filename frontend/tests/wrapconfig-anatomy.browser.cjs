// Uses the real editor and draft hook; no backend, real account or notification.
const {webkit}=require('playwright'),{buildSync}=require('esbuild');
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),os=require('os');
const root=path.resolve(__dirname,'..'),out=fs.mkdtempSync(path.join(os.tmpdir(),'wrap-editor-'));
buildSync({entryPoints:[path.join(__dirname,'wrapconfig-anatomy.fixture.jsx')],bundle:true,loader:{'.js':'jsx'},jsx:'automatic',outfile:path.join(out,'app.js')});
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
 for(const v of ['city_car','suv','station_wagon','minibus','commercial_compact','commercial_large','commercial_flatbed'])for(const source of ['front','rear']){
  console.log('Anatomy',v,source);await boot();await page.evaluate(()=>sessionStorage.clear());await page.evaluate(v=>showEditor(v),v);await settle();
  await page.evaluate(({v,source})=>editorActions.setZoneSelection('graphics',makeAnatomicalGraphic(v,source)),{v,source});await settle();if(v.startsWith('commercial'))await click('Motivi pubblicitari');
  for(const view of ['Anteriore','Posteriore']){
   await click(view);await settle();
   for(const full of [false,true]){
    if(full)await click('Schermo intero');await settle();
    const scope=full?page.getByRole('dialog'):page.locator('main');
    if(!v.startsWith('commercial'))await page.waitForFunction(full=>[...document.querySelectorAll((full?'dialog':'main')+' canvas')].some(c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<a.length;i+=4)if(a[i]>30)n++;return n>30;}),full);
    const core=scope.locator('[data-art-owner="anatomy"] [data-art-core]').first();assert.ok(await core.count());const b=await core.boundingBox();assert.ok(b.width>2&&b.height>1);
    if(v==='station_wagon'&&!full)await page.locator('.wrap-preview-image').screenshot({path:path.join(out,v+'-'+source+'-'+view+'.png')});
    if(full)await click('Esci');checks++;
   }
  }
  const saved=await state();await boot();await page.evaluate(v=>showEditor(v),v);await settle();assert.deepEqual(await state(),saved);
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({geometryCases:checks,screenshots:out}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
