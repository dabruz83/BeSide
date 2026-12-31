// Run after npm run build, with Playwright available via NODE_PATH. No backend.
const {webkit}=require('playwright');
const {buildSync}=require('esbuild');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..'),out=fs.mkdtempSync(path.join(os.tmpdir(),'wrap-touch-'));
buildSync({entryPoints:[path.join(__dirname,'wrapconfig-touch.fixture.jsx')],bundle:true,loader:{'.js':'jsx'},jsx:'automatic',outfile:path.join(out,'app.js')});
const css=fs.readFileSync(path.join(root,'build/assets',fs.readdirSync(path.join(root,'build/assets')).find(f=>f.endsWith('.css'))),'utf8');
(async()=>{
const browser=await webkit.launch(),errors=[];let cases=0;
try {
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',r=>{
 const pathname=decodeURIComponent(new URL(r.request().url()).pathname);
 return pathname.startsWith('/assets/')?r.fulfill({path:path.join(root,'public',pathname)}).catch(()=>r.abort()):r.fulfill({contentType:'text/html',body:`<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}body{margin:0;background:#eee}</style><body></body>`});
});
await page.goto('http://wrap.test');await page.addScriptTag({path:path.join(out,'app.js')});
const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
for(const size of process.env.TOUCH_GESTURES_ONLY?[]:[{width:390,height:844},{width:844,height:390},{width:1280,height:800}]){
 await page.setViewportSize(size);
 for(const vehicle of ['city_car','suv','station_wagon','minibus','commercial_compact','commercial_large','commercial_flatbed']){
  console.log('Checking',size.width,vehicle);
  const car=!vehicle.startsWith('commercial');
  for(const view of ['front','rear'])for(const kind of car?['text','image','motif']:['company','activity','contacts','image','motif']){
   const key=kind==='image'&&!car?'logo':kind;
   await page.evaluate(a=>show(...a),[vehicle,view,kind]);await settle();
   for(const area of ['#normal','dialog']){
    if(area==='dialog'){await page.getByRole('button',{name:'Schermo intero',exact:true}).click();await settle();}
    for(const zoom of [1,2,3]){
     if(zoom>1){for(let i=0;i<2;i++)await page.locator(area==='dialog'?'[aria-label="Aumenta zoom"]':'#zoom').evaluate(e=>e.click());await settle();}
     const metrics=await page.locator(`${area} [data-art-key="${key}"] [data-art-padding]`).evaluate(el=>{
      const b=el.getBBox(),m=el.getScreenCTM(),d=Math.abs(m.a*m.d-m.b*m.c);
      const core=[...el.ownerSVGElement.querySelectorAll('[data-art-core]')].find(e=>e.closest('[data-art-key]').dataset.artKey===el.closest('[data-art-key]').dataset.artKey),c=core.getBBox();
      return {margin:(c.x-b.x)*d/Math.hypot(m.c,m.d),height:b.height*d/Math.hypot(m.a,m.b)};
     });
     assert.ok(Math.abs(metrics.margin-20)<.05,JSON.stringify({vehicle,kind,area,zoom,metrics}));
     assert.ok(metrics.height>=99.9);
     cases++;
    }
    if(area==='dialog')await page.getByRole('button',{name:'Esci',exact:true}).click();
   }
  }
 }
}
// Native touchscreen targeting: padding is active, actual content beats padding,
// an outside tap deselects. Synthetic multi-pointer stream exercises WebKit's
// handler/state path; native device multi-touch remains a manual hardware check.
await page.setViewportSize({width:390,height:844});
for(const vehicle of ['suv','commercial_compact']){
 await page.evaluate(v=>show(v,'front',v==='suv'?'text':'company'),vehicle);await settle();
 for(const area of ['#normal','dialog']){
  if(area==='dialog'){await page.getByRole('button',{name:'Schermo intero',exact:true}).click();await settle();}
  const key=vehicle==='suv'?'text':'company';
  const padding=page.locator(`${area} [data-art-key="${key}"] [data-art-padding]`);
  const empty=await padding.evaluate(el=>{
   const b=el.getBBox(),m=el.getScreenCTM();
   for(let f=.1;f<1;f+=.1){const p=new DOMPoint(b.x+b.width*f,b.y+b.height*.1).matrixTransform(m);if(document.elementFromPoint(p.x,p.y)===el)return {x:p.x,y:p.y};}
   throw Error('No exposed padding');
  });
  const before=await page.evaluate(()=>JSON.stringify(state.g));
  await page.touchscreen.tap(empty.x,empty.y);await settle();
  assert.equal(await page.evaluate(()=>state.s),key);
  assert.equal(await page.evaluate(()=>JSON.stringify(state.g)),before,'select must not resize/move artwork');
  await page.evaluate(area=>{
   const svg=document.querySelector(area+' [data-art-padding]').ownerSVGElement;
   for(const core of svg.querySelectorAll('[data-art-core]')){
    const b=core.getBBox(),p=new DOMPoint(b.x+b.width/2,b.y+b.height/2).matrixTransform(core.getScreenCTM());
    const target=document.elementFromPoint(p.x,p.y);
    if(target?.hasAttribute('data-art-padding'))throw Error('Padding stole original content');
   }
  },area);
  if(vehicle==='suv')await page.waitForFunction(area=>{
   const canvas=document.querySelector(area+' canvas');if(!canvas)return false;
   return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>0);
  },area);
  await padding.evaluate(async el=>{
   const m=el.getScreenCTM(),b=el.getBBox(),mid=new DOMPoint(b.x+b.width/2,b.y+b.height/2).matrixTransform(m),svg=el.ownerSVGElement;
   const original=svg.setPointerCapture;svg.setPointerCapture=()=>{};
   const fire=(type,id,x,y)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,clientX:mid.x+x,clientY:mid.y+y}));
   try{
    fire('pointerdown',1,-25,-30);fire('pointerdown',2,25,-30);
    for(let i=1;i<=8;i++){
     fire('pointermove',2,25+i,-30+i);await new Promise(requestAnimationFrame);
     const canvas=svg.parentElement.querySelector('canvas');
     if(canvas&&!canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((v,j)=>j%4===3&&v>0))throw Error('Artwork disappeared during gesture');
    }
    fire('pointerup',2,33,-22);fire('pointerup',1,-25,-30);
   }finally{svg.setPointerCapture=original;}
  });await settle();
  assert.notEqual(await page.evaluate(()=>JSON.stringify(state.g)),before,'gesture must commit');
  assert.equal(await padding.getAttribute('stroke'),'#E0B840');
  await page.touchscreen.tap(10,10);await settle();assert.equal(await page.evaluate(()=>state.s),null);
  if(area==='dialog')await page.getByRole('button',{name:'Esci',exact:true}).click();
 }
}
for(const vehicle of ['minibus','suv','station_wagon']){
 await page.setViewportSize({width:1280,height:800});await page.evaluate(v=>show(v,'front','text'),vehicle);await page.waitForTimeout(300);
 await page.screenshot({path:path.join(out,vehicle+'.png')});
}
assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:cases,nativeTouch:'PASS',multiPointerHandlers:'PASS',screenshots:out}));
} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
