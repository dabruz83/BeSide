const {webkit}=require('playwright');
const {buildSync}=require('esbuild');
const fs=require('fs'),path=require('path'),os=require('os');const root=path.resolve(__dirname,'..'),out=fs.mkdtempSync(path.join(os.tmpdir(),'wrap-perf-'));
// BASELINE_BUNDLE may point to an immutable production-mode fixture bundle
// compiled at the comparison revision; never rebuilt against current code.
const stage=process.env.BASELINE_BUNDLE?'baseline':'current',count=Number(process.argv[2]||1);
const bundle=process.env.BASELINE_BUNDLE||path.join(out,'app.js');
if(!process.env.BASELINE_BUNDLE)buildSync({entryPoints:[root+'/tests/wrapconfig-touch.fixture.jsx'],nodePaths:[root+'/node_modules'],bundle:true,loader:{'.js':'jsx'},jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},outfile:bundle});
(async()=>{const browser=await webkit.launch();try{
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
const css=fs.readFileSync(root+'/build/assets/'+fs.readdirSync(root+'/build/assets').find(f=>f.endsWith('.css')),'utf8');
await page.route('**/*',r=>{const p=new URL(r.request().url()).pathname;return p.startsWith('/assets/')?r.fulfill({path:root+'/public'+decodeURIComponent(p)}):r.fulfill({contentType:'text/html',body:`<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}body{margin:0}</style>`})});
await page.goto('http://bench.test');await page.addScriptTag({path:bundle});
const results=[];
for(const v of ['suv','station_wagon'])for(const full of [false,true])for(const zoom of [1,5]){
 await page.evaluate(v=>show(v,'front','text'),v);await page.waitForTimeout(500);
 if(count>1){await page.evaluate(count=>setGraphic({version:2,items:Array.from({length:count},(_,i)=>({text:'TEST',hex:'#ff0000',id:'benchmark-'+i,kind:'text',layout:{front:{text:{x:3350+(i%3)*300,y:2450+Math.floor(i/3)*200,scale:1,rotation:0}}}}))}),count);await page.waitForTimeout(500);}
 if(full)await page.getByRole('button',{name:'Schermo intero',exact:true}).click();
 for(let i=1;i<zoom;i++)for(let n=0;n<2;n++)await page.locator(full?'[aria-label="Aumenta zoom"]':'#zoom').evaluate(e=>e.click());
 await page.waitForTimeout(250);
 const result=await page.evaluate(async full=>{
 const area=full?'dialog':'#normal',el=document.querySelector(area+' [data-art-padding]'),svg=el.ownerSVGElement,r=el.getBoundingClientRect();svg.setPointerCapture=()=>{};
 let draws=0,drawMs=0;const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;
 proto.drawImage=function(...args){const t=performance.now();try{return draw.apply(this,args);}finally{drawMs+=performance.now()-t;draws++;}};
 const fire=(type,id,x,y)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,clientX:r.x+r.width/2+x,clientY:r.y+r.height/2+y}));
 const intervals=[];let last=performance.now();fire('pointerdown',1,-25,0);fire('pointerdown',2,25,0);
 for(let i=0;i<100;i++){for(let j=0;j<3;j++)fire('pointermove',2,25+4*Math.sin(i/8),4*Math.cos(i/8));await new Promise(requestAnimationFrame);const now=performance.now();intervals.push(now-last);last=now;}
 fire('pointerup',2,25,0);fire('pointerup',1,-25,0);proto.drawImage=draw;
 intervals.sort((a,b)=>a-b);return {canvasBytes:[...document.querySelectorAll(area+' canvas')].reduce((n,c)=>n+c.width*c.height*4,0),p50:intervals[50],p95:intervals[95],over33:intervals.filter(n=>n>33.34).length,draws,drawMs};
 },full);
 results.push({vehicle:v,full,zoom,count,...result});
 if(full)await page.getByRole('button',{name:'Esci',exact:true}).click();
}
fs.writeFileSync(path.join(out,stage+'.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
