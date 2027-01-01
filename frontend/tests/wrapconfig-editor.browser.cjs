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
 for(const v of process.env.EDITOR_EXTRAS_ONLY?[]:(process.env.EDITOR_VEHICLES||'city_car,suv,station_wagon,minibus,commercial_compact,commercial_large,commercial_flatbed').split(',')){
  console.log('Editor',v);const commercial=v.startsWith('commercial');
  await page.evaluate(v=>showEditor(v),v);await settle();if(commercial)await click('Motivi pubblicitari');
  await click('+ Aggiungi grafica');await settle();
  const first=(await state()).items[0].id;
  if(!commercial)await choose(0,'montagne');
  await click(commercial?'Principale':'Colore grafica');await click('#C32D35');await settle();
  assert.equal((await state()).items[0][commercial?'primary':'hex'],'#C32D35');assert.equal(await page.getByRole('group',{name:/palette/}).count(),0);
  await click('+ Aggiungi grafica');await settle();
  if(!commercial)await choose(1,'striscia-singola');
  await click(commercial?'Principale':'Colore grafica');await click('#168A48');await settle();
  let g=await state();const second=g.items[1].id;assert.notEqual(first,second);assert.equal(g.items[0][commercial?'primary':'hex'],'#C32D35');assert.equal(g.items[1][commercial?'primary':'hex'],'#168A48');
  await click('Modifica dimensioni');await page.getByLabel('Blocca proporzioni').uncheck();
  await page.getByLabel('Larghezza',{exact:true}).fill('150');await settle();
  await click('Modifica ritaglio');await page.getByLabel('Sinistra',{exact:true}).fill('15');await settle();
  g=await state();let p=commercial?g.items[1].placements.front.motif:g.items[1].layout.front.motif;assert.equal(p.scaleX,1.5);assert.equal(p.scaleY,1);assert.equal(p.crop.left,.15);
  const front=JSON.stringify(g.items[1]);await click('Posteriore');await settle();
  if(commercial)await page.getByRole('list',{name:'Grafiche applicate'}).locator('li').nth(1).locator('button').first().evaluate(e=>e.click());
  await click('Modifica rotazione');await page.getByLabel('Rotazione',{exact:true}).fill('23');await settle();
  g=await state();p=commercial?g.items[1].placements.rear.motif:g.items[1].layout.rear.motif;assert.equal(p.rotation,23);
  assert.deepEqual(commercial?g.items[1].placements.front: g.items[1].layout.front,commercial?JSON.parse(front).placements.front:JSON.parse(front).layout.front);
  await click('Alza livello 1');await settle();assert.equal((await state()).items[1].id,first);
  await click('Abbassa livello 2');await settle();assert.equal((await state()).items[0].id,first);
  const saved=await state();await boot();await page.evaluate(v=>showEditor(v),v);await settle();assert.deepEqual(await state(),saved,'sessionStorage roundtrip');if(commercial)await click('Motivi pubblicitari');
  // Stable two-row toolbar at all viewports and all zoom labels.
  for(const size of [{width:390,height:844},{width:844,height:390},{width:1280,height:800}]){
   await page.setViewportSize(size);await settle();
   for(const view of ['Anteriore','Posteriore']){
    await click(view);await settle();
    const toolbar=page.getByTestId('preview-toolbar');
    const h=await toolbar.evaluate(el=>({height:el.getBoundingClientRect().height,rows:getComputedStyle(el).gridTemplateRows,overflow:el.scrollWidth>el.clientWidth}));
    assert.equal(h.rows.split(' ').length,2);assert.equal(h.overflow,false);assert.ok(h.height<=105);
    await click('Zoom 2×');await settle();assert.equal((await toolbar.boundingBox()).height,h.height);await click('Ripristina zoom');
    await click('Schermo intero');await settle();
    assert.equal(await page.getByRole('dialog').count(),1);
    for(let i=0;i<8;i++)await click('Aumenta zoom');await settle();
    assert.equal(await page.getByRole('button',{name:'Aumenta zoom'}).isDisabled(),true);
    assert.ok(await page.locator('dialog [data-art-padding]').count()>=2);
    await click('Esci');checks++;
   }
  }
  await page.setViewportSize({width:390,height:844});await settle();
  await page.screenshot({path:path.join(out,v+'.png'),fullPage:true});
  await click('Elimina grafica 2');await settle();assert.equal((await state()).items.length,1);assert.equal((await state()).items[0].id,first);
  assert.equal(await page.locator('input[type="color"]').count(),0);
 }
 // Additional controls: HEX validation, images, three commercial color channels
 // and independent rear continuation, without repeating the viewport matrix.
 for(const v of ['suv','commercial_compact']){
  console.log('Extra controls',v);const commercial=v.startsWith('commercial');
  await boot();await page.evaluate(()=>sessionStorage.clear());await page.evaluate(v=>showEditor(v),v);await settle();if(commercial)await click('Motivi pubblicitari');
  await click('+ Aggiungi grafica');await settle();const primary=commercial?'Principale':'Colore grafica';
  await click(primary);await page.getByLabel(primary+' HEX').fill('bad');assert.equal(await page.getByRole('button',{name:'Applica',exact:true}).isDisabled(),true);
  await page.getByLabel(primary+' HEX').fill('#123abc');await click('Applica');assert.equal((await state()).items[0][commercial?'primary':'hex'],'#123ABC');
  if(commercial){
   await click('Secondario');await click('#F2D238');assert.equal((await state()).items[0].secondary,'#F2D238');
   await click('Posteriore');await page.getByRole('list',{name:'Grafiche applicate'}).locator('li button').first().evaluate(e=>e.click());
   await page.getByLabel('Modalità grafica posteriore').selectOption('manual');await settle();
   let g=await state();assert.equal(g.items[0].rearLayout,'continuation');assert.equal(g.items[0].rearSnapshot.layout,'geo');
   if(!await page.getByRole('group',{name:'Scegli motivo'}).count())await page.getByRole('list',{name:'Grafiche applicate'}).locator('li button').first().evaluate(e=>e.click());await click('Modifica posteriore');await page.locator('[data-motif="wave"]').click();await click('Modifica rotazione');await page.getByLabel('Rotazione',{exact:true}).fill('12');await settle();
   g=await state();assert.equal(g.items[0].layout,'geo');assert.equal(g.items[0].placements.rear.rearMotif.rotation,12);
   await page.getByLabel('Tipo di grafica da aggiungere').selectOption('company');await click('+ Aggiungi grafica');await click('Colore elemento');await click('#C32D35');
   g=await state();assert.equal(g.items[1].ink,'#C32D35');assert.equal(g.items[0].primary,'#123ABC');
  }
  await page.getByLabel('Tipo di grafica da aggiungere').selectOption(commercial?'logo':'image');
  const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=32;const ctx=c.getContext('2d');ctx.fillStyle='red';ctx.fillRect(0,0,64,32);return c.toDataURL().split(',')[1];});
  const before=(await state()).items.length;
  await page.locator('fieldset input[type=file]').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});await settle();
  await page.waitForFunction(count=>editorState.zoneSelections.graphics.items.length===count,before+1).catch(async e=>{console.log('Upload diagnostic',await page.locator('fieldset').first().innerText(),await state());throw e;});
  const imageItem=(await state()).items.at(-1);assert.ok(imageItem.logo);
  await click(commercial?'Colore elemento':'Colore grafica');await click('#168A48');await settle();assert.equal((await state()).items.at(-1).colorize,true);assert.equal((await state()).items[0][commercial?'primary':'hex'],'#123ABC');
  if(!commercial)await page.waitForFunction(()=>[...document.querySelectorAll('canvas')].some(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=0;i<d.length;i+=4)if(d[i+3]>100&&Math.abs(d[i]-22)<3&&Math.abs(d[i+1]-138)<3&&Math.abs(d[i+2]-72)<3)return true;return false;}));
  const upload={name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')};
  const replacing=page.waitForEvent('filechooser');await page.getByRole('list',{name:'Grafiche applicate'}).locator('li').last().locator('button').first().evaluate(e=>e.click());await (await replacing).setFiles(upload);await page.waitForFunction(()=>!document.querySelector('fieldset').disabled);assert.equal((await state()).items.length,before+1);
  const adding=page.waitForEvent('filechooser');await click('+ Aggiungi grafica');await (await adding).setFiles(upload);await page.waitForFunction(count=>editorState.zoneSelections.graphics.items.length===count,before+2);
  const saved=await state();await boot();await page.evaluate(v=>showEditor(v),v);await settle();assert.deepEqual(await state(),saved);
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({editorCases:checks,roundtrips:checks/6,screenshots:out}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
