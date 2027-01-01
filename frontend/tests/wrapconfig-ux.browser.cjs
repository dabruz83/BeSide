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
  console.log('UX',v);const commercial=v.startsWith('commercial'),field=commercial?'placements':'layout';
  await boot();await page.evaluate(()=>sessionStorage.clear());await page.evaluate(v=>showEditor(v),v);await settle();if(commercial)await click('Motivi pubblicitari');
  await click('+ Aggiungi grafica');await settle();
  const row=()=>page.getByRole('list',{name:'Grafiche applicate'}).locator('li').first().locator('button').first();
  await row().tap();assert.equal(await page.getByRole('group',{name:'Scegli motivo'}).count(),1);
  await page.locator('[data-motif="'+(commercial?'wave':'montagne')+'"]').click();
  assert.equal(await page.getByRole('group',{name:'Scegli motivo'}).count(),0);assert.equal(await page.getByLabel('Motivo',{exact:true}).count(),0);
  await click('Modifica dimensioni');await page.getByLabel('Larghezza',{exact:true}).fill('140');await settle();
  let g=await state();assert.equal(g.items[0][field].rear.motif.scaleX,1.4);
  await click('Posteriore');await settle();if(commercial)await row().evaluate(e=>e.click());
  await click('Modifica rotazione');await page.getByLabel('Rotazione',{exact:true}).fill('32');await settle();
  g=await state();assert.equal(g.items[0].viewSync.independent,true);assert.notEqual(g.items[0][field].front.motif.rotation,32);
  await click(commercial?'Principale':'Colore grafica');await click('#C32D35');await settle();g=await state();const color=commercial?'primary':'hex';assert.notEqual(g.items[0].viewStyle.front[color],g.items[0].viewStyle.rear[color]);
  await click('Riallinea l’altra vista');await settle();g=await state();assert.equal(g.items[0].viewSync.independent,false);assert.equal(g.items[0][field].front.motif.rotation,32);assert.equal(g.items[0].viewStyle.front[color],'#C32D35');
  await click('Chiudi controlli grafica');
  for(const size of [{width:390,height:844},{width:844,height:390},{width:1280,height:800}]){
   await page.setViewportSize(size);await click('Schermo intero');await settle();const dialog=page.getByRole('dialog'),viewport=page.getByTestId('fullscreen-viewport'),toolbar=page.getByTestId('fullscreen-toolbar');
   const before=await viewport.boundingBox(),buttons=await toolbar.locator('button').evaluateAll(es=>es.map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height})));
   assert.equal(buttons.length,10);assert.equal(new Set(buttons.map(b=>b.y)).size,2);assert.ok(buttons.every(b=>b.h===44&&Math.abs(b.w-buttons[0].w)<1));
   await dialog.getByRole('button',{name:'Modifica dimensioni',exact:true}).click();const reduced=await viewport.boundingBox();assert.ok(reduced.height<before.height);assert.equal(reduced.y,before.y);
   const panel=await dialog.getByRole('group',{name:'Controlli grafica'}).boundingBox();assert.ok(panel.y>=0&&panel.x>=0&&panel.x+panel.width<=size.width);
   await dialog.getByLabel('Altezza',{exact:true}).fill('160');await settle();
   await dialog.getByRole('button',{name:'Chiudi controlli grafica'}).click();await dialog.getByRole('button',{name:'Aumenta zoom'}).click();assert.deepEqual(await viewport.boundingBox(),before);
   assert.deepEqual(await toolbar.locator('button').evaluateAll(es=>es.map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}))),buttons);
   if(size.width===390)await page.screenshot({path:path.join(out,v+'-fullscreen.png')});
   await click('Esci');checks++;
  }
  await page.setViewportSize({width:390,height:844});await page.getByLabel('Tipo di grafica da aggiungere').selectOption(commercial?'company':'text');await click('+ Aggiungi grafica');await settle();
  await page.getByRole('list',{name:'Grafiche applicate'}).locator('li').last().locator('button').first().tap();await settle();
  assert.equal(await page.getByLabel('Testo della grafica').evaluate(e=>document.activeElement===e),true);
  assert.equal(await page.getByRole('button',{name:'Modifica dimensioni'}).count(),0);assert.equal(await page.getByRole('button',{name:'Modifica ritaglio'}).count(),0);assert.equal(await page.getByRole('button',{name:'Modifica rotazione'}).count(),1);
  const saved=await state();await boot();await page.evaluate(v=>showEditor(v),v);await settle();assert.deepEqual(await state(),saved);
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({fullscreenCases:checks,screenshots:out}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
