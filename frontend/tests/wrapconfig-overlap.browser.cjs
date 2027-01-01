const {webkit}=require('playwright'),{buildSync}=require('esbuild'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),os=require('os');
const root=path.resolve(__dirname,'..'),out=fs.mkdtempSync(path.join(os.tmpdir(),'wrap-overlap-'));
buildSync({entryPoints:[path.join(__dirname,'wrapconfig-touch.fixture.jsx')],bundle:true,loader:{'.js':'jsx'},jsx:'automatic',outfile:path.join(out,'app.js')});
(async()=>{const browser=await webkit.launch(),errors=[];try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.on('pageerror',e=>errors.push(e.message));
 const css=fs.readFileSync(path.join(root,'build/assets',fs.readdirSync(path.join(root,'build/assets')).find(f=>f.endsWith('.css'))),'utf8');
 await p.route('**/*',r=>{const u=decodeURIComponent(new URL(r.request().url()).pathname);return u.startsWith('/assets/')?r.fulfill({path:path.join(root,'public',u)}):r.fulfill({contentType:'text/html',body:`<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}body{margin:0}</style>`})});
 await p.goto('http://overlap.test');await p.addScriptTag({path:path.join(out,'app.js')});
 const wait=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 for(const v of ['suv','station_wagon','commercial_compact']){
  console.log('Overlap',v);const car=!v.startsWith('commercial');
  await p.evaluate(({v,car})=>show(v,'front',car?'text':'company'),{v,car});await wait();
  await p.evaluate(car=>setGraphic({version:2,items:[0,1].map(i=>car?{id:'item-'+i,kind:'text',text:'TEST',hex:'#FF0000',layout:{front:{text:{x:3550,y:2450+i*450,scale:1,rotation:0}}}}:{id:'item-'+i,kind:'company',company:'TEST',placements:{front:{company:{x:0,y:i*120,scale:1,rotation:0}}}})}),car);await wait();
  for(const area of ['#normal','dialog']){
   if(area==='dialog'){await p.getByRole('button',{name:'Schermo intero',exact:true}).click();await wait();}
   const point=await p.locator(area+' [data-art-owner="item-0"] [data-art-core]').evaluate(el=>{
    const b=el.getBBox(),q=new DOMPoint(b.x+b.width/2,b.y+b.height/2).matrixTransform(el.getScreenCTM());return {x:q.x,y:q.y,top:document.elementFromPoint(q.x,q.y)?.hasAttribute('data-art-padding')};
   });assert.ok(point.top,'fixture must put empty padding above another item’s core');
   await p.touchscreen.tap(point.x,point.y);await wait();assert.equal(await p.evaluate(()=>state.s),'item-0');
   const before=await p.evaluate(()=>state.g);
   await p.evaluate(()=>{window.pointerTrace=[];for(const type of ['pointerdown','pointermove','pointerup','gotpointercapture','lostpointercapture'])document.addEventListener(type,e=>pointerTrace.push([type,e.pointerType,e.target.ownerSVGElement?.dataset.artOwner]),{capture:true});});
   await p.mouse.move(point.x,point.y);await p.mouse.down();await p.mouse.move(point.x+8,point.y+2,{steps:4});await p.mouse.up();await wait();
   if(process.env.OVERLAP_TRACE)console.log(await p.evaluate(()=>({trace:pointerTrace,state})));
   let after=await p.evaluate(()=>state.g);assert.notDeepEqual(after.items[0],before.items[0],'mouse drag must update only lower item');assert.deepEqual(after.items[1],before.items[1]);
   const prior=after;
   await p.evaluate(async area=>{
    const a=document.querySelector(area+' [data-art-owner="item-0"] [data-art-padding]'),b=document.querySelector(area+' [data-art-owner="item-1"] [data-art-padding]');
    const originals=[a,b].map(el=>el.ownerSVGElement.setPointerCapture);for(const el of [a,b])el.ownerSVGElement.setPointerCapture=()=>{};
    const fire=(el,type,id,dx)=>{const box=el.getBoundingClientRect();el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,clientX:box.x+box.width*.1+dx,clientY:box.y+box.height*.1}));};
    try{fire(a,'pointerdown',1,0);fire(b,'pointerdown',2,0);fire(b,'pointermove',2,8);await new Promise(requestAnimationFrame);fire(b,'pointerup',2,8);fire(a,'pointerup',1,0);}finally{[a,b].forEach((el,i)=>el.ownerSVGElement.setPointerCapture=originals[i]);}
   },area);await wait();after=await p.evaluate(()=>state.g);assert.notDeepEqual(after.items[0],prior.items[0],'cross-layer gesture must update its first item');assert.deepEqual(after.items[1],prior.items[1]);
   if(area==='dialog')await p.getByRole('button',{name:'Esci',exact:true}).click();
  }
 }
 assert.deepEqual(errors,[]);console.log('PASS: overlap priority, mouse capture and cross-layer multi-touch in normal/fullscreen');
}finally{await browser.close()}})().catch(e=>{console.error(e.message);process.exit(1)});
