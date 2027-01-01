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
 for(const v of ['city_car','suv','station_wagon','minibus','commercial_compact','commercial_large','commercial_flatbed']){
  console.log('Sizing',v);const commercial=v.startsWith('commercial'),field=commercial?'placements':'layout';await boot();await page.evaluate(()=>sessionStorage.clear());await page.evaluate(v=>showEditor(v),v);await settle();await page.evaluate(v=>editorActions.setZoneSelection('graphics',makeAnatomicalGraphic(v,'front')),v);await settle();if(commercial)await click('Motivi pubblicitari');
  for(const [view,label,value] of [['front','Anteriore','140'],['rear','Posteriore','160']]){
   await click(label);await settle();await page.getByRole('list',{name:'Grafiche applicate'}).locator('li button').first().evaluate(e=>e.click());await click('Modifica dimensioni');await page.getByLabel('Blocca proporzioni').uncheck();await page.getByLabel('Larghezza',{exact:true}).fill(value);await page.getByLabel('Altezza',{exact:true}).fill(value);await settle();let g=await state();for(const side of ['front','rear']){assert.equal(g.items[0][field][side].motif.scaleX,Number(value)/100);assert.equal(g.items[0][field][side].motif.scaleY,Number(value)/100);}assert.equal(g.items[0].viewSync.independent,false);await click('Chiudi controlli grafica');
   const before=await state();await click('Zoom 2×');await click('Ripristina zoom');await settle();assert.deepEqual(await state(),before);
   await page.locator('[data-art-owner="anatomy"] [data-art-padding]').first().evaluate(el=>{const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;el.setPointerCapture=()=>{};el.ownerSVGElement.setPointerCapture=()=>{};const fire=(type,id,dx)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,clientX:x+dx,clientY:y}));fire('pointerdown',1,-20);fire('pointerdown',2,20);fire('pointermove',1,-26);fire('pointermove',2,26);fire('pointerup',1,-26);fire('pointerup',2,26);});await settle();
   g=await state();assert.ok(g.items[0][field][view].motif.scale>before.items[0][field][view].motif.scale);assert.equal(g.items[0][field].front.motif.scale,g.items[0][field].rear.motif.scale);assert.equal(g.items[0].viewSync.independent,false);checks++;
  }
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({sizingCases:checks}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
