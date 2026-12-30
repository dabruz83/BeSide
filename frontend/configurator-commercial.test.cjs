const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'src/components/configurator');
const asUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const urlFor = file => {
  const full = path.join(root, file);
  const source = fs.readFileSync(full, 'utf8').replace(/from ['"]([.][^'"]+)['"]/g, (_, relative) => {
    const target = path.relative(root, path.resolve(path.dirname(full), relative.endsWith('.js') ? relative : relative + '.js'));
    return 'from ' + JSON.stringify(urlFor(target));
  });
  return asUrl(source);
};
const load = file => import(urlFor(file));
const entry=(vehicle,service,finish,mode,min_cents,max_cents=null,manufacturer='3M',series='2080')=>({vehicle,service,finish,mode,min_cents,max_cents,manufacturer,series});
const config=(vehicle='commercial_large',zones={full_wrap:{finish:'lucida',label:'Blu'}},choices={})=>({vehicle,zoneSelections:zones,priceChoices:choices,tinting:{}});
test('all 30 base images and six masks exist, in two views for every commercial model',async()=>{
 const m=await load('data/commercialAssets.js'); let count=0;
 for(const id of m.COMMERCIAL_IDS)for(const view of ['front','rear']){
  for(const color of m.COMMERCIAL_COLORS){
   const b=fs.readFileSync(path.join(__dirname,'public',m.commercialImage(id,view,color.id)));
   assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');count++;
  }
  const b=fs.readFileSync(path.join(__dirname,'public',m.commercialMask(id,view)));
  assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(b.readUInt32BE(16),2048);assert.equal(b.readUInt32BE(20),1251);
 }
 assert.equal(count,30);
});
test('approved base and full wrap color remain independent; arbitrary color uses aligned white and mask',async()=>{
 const m=await load('data/commercialAssets.js');
 assert.match(m.commercialFinalAssets('commercial_flatbed','rosso',{full_wrap:{assetColor:'blu'}}).rear,/blu.webp$/);
 assert.match(m.commercialBaseAssets('commercial_flatbed','rosso').rear,/rosso.webp$/);
 const [layer]=m.commercialOverlays('commercial_flatbed','front',{full_wrap:{hex:'#1A2222'}});
 assert.match(layer.mask,/front\/mask-carrozzeria.png$/);assert.match(layer.source,/front\/bianco.webp$/);
 assert.deepEqual(m.commercialOverlays('commercial_flatbed','rear',{full_wrap:{assetColor:'blu'}}),[]);
 assert.deepEqual(m.commercialOverlays('commercial_flatbed','rear',{full_wrap:{hex:'bad'}}),[]);
 assert.equal(m.commercialColorMatrix('#000000').split(' ').length,20);
});
test('only explicit manufacturer/series/finish selections and exact vehicle price apply',async()=>{
 const m=await load('utils/manualPricing.js');
 const rows=[entry('commercial_large','Full wrap','Lucida','fixed',123456),entry('commercial_compact','Full wrap','Lucida','fixed',65432),entry('commercial_large','Full wrap','Opaca','fixed',98765)];
 const x=config();assert.equal(m.calculateManualPrice(x,{entries:rows}).mode,'quote');
 x.priceChoices.full_wrap=m.entryKey(rows[0]);const a=m.calculateManualPrice(x,{entries:rows});
 assert.equal(a.mode,'fixed');assert.equal(a.min_cents,123456);
 x.vehicle='commercial_compact';assert.equal(m.calculateManualPrice(x,{entries:rows}).min_cents,65432);
 x.zoneSelections.full_wrap.finish='opaca';assert.equal(m.calculateManualPrice(x,{entries:rows}).mode,'quote');
});
test('fixed + range -> range; starting price -> lower bound; unknown -> quote',async()=>{
 const m=await load('utils/manualPricing.js');
 const a=entry('commercial_large','Full wrap','Lucida','fixed',150000);
 const b=entry('commercial_large','Grafica','', 'range',10000,30000,'Custom','');
 const x=config('commercial_large',{full_wrap:{finish:'lucida'},graphics:{}},{full_wrap:m.entryKey(a),graphics:m.entryKey(b)});
 assert.deepEqual(Object.fromEntries(Object.entries(m.calculateManualPrice(x,{entries:[a,b]})).filter(([k])=>k!=='lines')),{mode:'range',min_cents:160000,max_cents:180000});
 b.mode='from';b.max_cents=null;
 assert.equal(m.calculateManualPrice(x,{entries:[a,b]}).mode,'from');
 b.mode='quote';b.min_cents=null;assert.equal(m.calculateManualPrice(x,{entries:[a,b]}).mode,'quote');
});
test('city zones priced individually including tint; no surcharge or cross-tenant default',async()=>{
 const m=await load('utils/manualPricing.js');
 const rows=[entry('city','Cofano','Lucida','fixed',20000),entry('city','Tetto','Opaca','fixed',23000),entry('city','Oscuramento vetri','','fixed',15000,'Altro','VLT 15')];
 const state={...config('city_car',{cofano:{finish:'lucida'},tetto:{finish:'opaca'}},{cofano:m.entryKey(rows[0]),tetto:m.entryKey(rows[1]),vetri:m.entryKey(rows[2])}),tinting:{vetri:'v15'}};
 assert.equal(m.calculateManualPrice(state,{entries:rows}).min_cents,58000);
 assert.equal(m.calculateManualPrice(state,{entries:[]}).mode,'quote');
 assert.equal(m.calculateManualPrice(state,{entries:[...rows,rows[0]]}).mode,'quote');
 assert.equal(m.formatEstimate({mode:'quote'}),'Su preventivo');
});
test('commercial layouts have calibrated profiles for every view and separate cab/bed masks',async()=>{
 const {COMMERCIAL_GRAPHIC_PROFILES:p,commercialPlacement,seamClips,edgeColor,sideSeamX}=await load('data/commercialGraphicProfiles.js');
 const m=await load('data/commercialAssets.js');
 assert.deepEqual(Object.keys(p),m.COMMERCIAL_IDS);
 assert.deepEqual(p.commercial_compact.rear.motif,[930,340,8]);
 assert.equal(commercialPlacement('commercial_compact',{},'front','motif').scale,1.65);
 for(const id of m.COMMERCIAL_IDS){
  const profile=p[id];for(const v of ['front','rear'])for(const key of ['motif','logo','company','activity','contacts'])assert.ok(profile[v][key].every(Number.isFinite));
  assert.ok(seamClips(profile.rear.seam).side.includes('1600'));
  assert.ok(sideSeamX(profile.rear.seam,500)>0);
  const pos=commercialPlacement(id,{},'rear','motif');
  assert.ok(Array.from({length:977},(_,y)=>edgeColor('lower',pos,y,profile)).includes('p'));
  assert.equal(edgeColor('minimal',pos,500,profile),null);
  assert.equal(commercialPlacement(id,{rearLayout:'continuation'},'rear','rearMotif').scale,1);
 }
 assert.equal(p.commercial_flatbed.front.bed.length,1);
 assert.equal(p.commercial_flatbed.rear.bed.length,2);
 assert.equal(p.commercial_large.front.bed,undefined);
 assert.ok(m.commercialMask('commercial_flatbed','rear').includes('mask-carrozzeria'));
});
test('shared gesture handles translation, pinch, shortest rotation and finger transitions',async()=>{
 const {artworkGestureFrame:f,artworkGesturePosition:move}=await load('utils/artworkGesture.js');
 const start={x:100,y:50,scale:1,rotation:0,flipX:true};
 assert.deepEqual(move(start,f([{x:0,y:0}]),f([{x:20,y:30}])),{...start,x:120,y:80});
 const from=f([{x:0,y:0},{x:10,y:0}]),to=f([{x:5,y:-5},{x:5,y:15}]);
 const next=move(start,from,to);
 assert.deepEqual(next,{...start,x:100,y:55,scale:2,rotation:90});
 assert.deepEqual(move(next,f([{x:5,y:15}]),f([{x:5,y:15}])),next);
 const a={mid:{x:0,y:0},dist:10,angle:179*Math.PI/180,two:true},b={...a,angle:-179*Math.PI/180};
 assert.ok(Math.abs(move(start,a,b).rotation-2)<1e-10);
});
test('commercial quote retains all artwork data without duplicating logo bytes',async()=>{
 const {commercialQuoteArtwork:q}=await load('utils/commercialQuote.js');
 const g={layout:'wave',rearMode:'manual',company:'Demo',phone:'123',placements:{rear:{motif:{x:1,y:2,scale:2,rotation:10}}},logo:'data:image/png;base64,abc'};
 const data=q(g);
 assert.match(data.graphics_notes,/Demo/);
 assert.equal(data.graphics_logo,g.logo);
 assert.deepEqual(JSON.parse(data.graphics_configuration),Object.fromEntries(Object.entries(g).filter(([k])=>k!=='logo')));
 assert.equal(q(null).graphics_configuration,'');
});

test('all commercial base swatches select original front/rear assets without a paid service',async()=>{
 const {COMMERCIAL_IDS,COMMERCIAL_COLORS,commercialFinalAssets,commercialOverlays}=await load('data/commercialAssets.js');
 const {selectedServices}=await load('utils/manualPricing.js');
 const {outputFiles}=require('esbuild').buildSync({
   entryPoints:[path.join(root,'steps/Step1_BaseColor.jsx')],bundle:true,write:false,
   platform:'node',format:'cjs',packages:'external',jsx:'automatic',
 });
 const component={exports:{}};
 require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
 const {createElement}=require('react');
 const {renderToStaticMarkup}=require('react-dom/server');
 for(const vehicle of COMMERCIAL_IDS){
   const html=renderToStaticMarkup(createElement(component.exports.Step1_BaseColor,{vehicle}));
   assert.equal((html.match(/<button/g)||[]).length,5);
   for(const baseColor of COMMERCIAL_COLORS){
     assert.ok(html.includes(baseColor.label));
     assert.deepEqual(selectedServices({vehicle,baseColor,zoneSelections:{}}),[]);
     for(const view of ['front','rear']){
       assert.ok(commercialFinalAssets(vehicle,baseColor.id)[view].endsWith('/'+view+'/'+baseColor.id+'.webp'));
       assert.deepEqual(commercialOverlays(vehicle,view,{}),[]);
     }
   }
 }
});

test('Geometrica keeps adjacent colors across each rear seam and follows the shared transform',async()=>{
 const {COMMERCIAL_GRAPHIC_PROFILES,commercialPlacement,edgeColor,sideSeamX}=await load('data/commercialGraphicProfiles.js');
 const {geoColorAt}=await load('data/commercialGeo.js');
 assert.equal(geoColorAt(150,160),'p');
 assert.equal(geoColorAt(150,240),'q');
 assert.equal(geoColorAt(350,100),null);
 for(const [vehicle,profile] of Object.entries(COMMERCIAL_GRAPHIC_PROFILES)){
   const pos=commercialPlacement(vehicle,{},'rear','motif');
   const runs=[];
   for(let y=0;y<977;y++){
     const color=edgeColor('geo',pos,y+.5,profile);
     if(color!==runs.at(-1))runs.push(color);
   }
   assert.deepEqual(runs,[null,'p','q',null],vehicle);
   const [cx,cy,angle]=profile.rear.motif;
   const moved={x:sideSeamX(profile.rear.seam,500)-cx+7.5,y:500-cy-20,rotation:90-angle,scale:.5};
   assert.equal(edgeColor('geo',moved,500,profile),'q');
   assert.equal(edgeColor('geo',{...moved,flipX:true},500,profile),'p');
 }
});
