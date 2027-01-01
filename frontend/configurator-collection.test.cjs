const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'src/components/configurator');
const urlFor=file=>{const full=path.join(root,file);return 'data:text/javascript;base64,'+Buffer.from(fs.readFileSync(full,'utf8').replace(/from ['"]([.][^'"]+)['"]/g,(_,r)=>'from '+JSON.stringify(urlFor(path.relative(root,path.resolve(path.dirname(full),r.endsWith('.js')?r:r+'.js')))))).toString('base64');};
const load=f=>import(urlFor(f));
test('legacy graphics migrate with stable IDs, colors and independent views; adding repeated motifs keeps identity',async()=>{
 const {graphicItems,graphicCollection,updateGraphic,reorderGraphic}=await load('data/graphicCollection.js');
 const old={preset:'montagne',text:'A',hex:'#123456',layout:{front:{motif:{x:2000,y:2200}},rear:{motif:{x:3000,y:2400}}}};
 const items=graphicItems(old);assert.equal(items.length,2);assert.deepEqual(graphicItems(old),items);
 const g=graphicCollection([...items,{...items[0],id:'second-mountain'}]);assert.equal(new Set(g.items.map(i=>i.id)).size,3);
 const changed=updateGraphic(g,'second-mountain',{hex:'#FF0000'});assert.equal(changed.items[0].hex,'#123456');assert.equal(changed.items[2].hex,'#FF0000');
 assert.deepEqual(JSON.parse(JSON.stringify(changed)),changed);assert.equal(reorderGraphic(changed,'second-mountain',-1).items[1].id,'second-mountain');
 assert.deepEqual(changed.items[0].layout.rear,old.layout.rear);
});
test('mountains and hood stripe keep independent transforms, crops and single graphics price line',async()=>{
 const {buildVehicleGraphic,getVehicleWrapOverlays}=await load('data/vehicleRenderProfiles.js'),{graphicCollection}=await load('data/graphicCollection.js');
 const {requestLines}=await load('utils/manualPricing.js');
 for(const v of ['city_car','suv','station_wagon','minibus']){
  const g=buildVehicleGraphic(v,graphicCollection([{id:'mountain',kind:'motif',preset:'montagne',hex:'#FF0000'},{id:'stripe',kind:'motif',preset:'striscia-singola',hex:'#00FF00',layout:{front:{motif:{scaleX:1.6,scaleY:.8,lockAspect:false,crop:{left:.1,right:.2},rotation:90}}}}]));
  assert.equal(g.items.length,2);assert.notDeepEqual(g.items[0].layout.front.motif,g.items[1].layout.front.motif);
  assert.equal(g.items[1].layout.front.motif.scaleX,1.6);assert.equal(g.items[1].layout.front.motif.crop.left,.1);
  assert.equal(getVehicleWrapOverlays(v,{graphics:g},'front').filter(l=>l.type==='city-graphic')[0].graphic.items.length,2);
  const rows=requestLines({vehicle:v,zoneSelections:{graphics:g},priceChoices:{},tinting:{}},{entries:[]});assert.equal(rows.length,1);assert.equal(rows[0].service,'graphics');
  assert.deepEqual(buildVehicleGraphic(v,JSON.parse(JSON.stringify(g))),g);
 }
});
test('quote serialization preserves all records and separates bounded PNG assets without duplicate price entries',async()=>{
 const {graphicQuoteArtwork}=await load('utils/graphicQuote.js');const png='data:image/png;base64,abc';
 const result=graphicQuoteArtwork({version:2,items:[{id:'one',kind:'image',logo:{data:png,name:'a.png'}},{id:'two',kind:'image',logo:{data:png,name:'b.png'}}]});
 const config=JSON.parse(result.graphics_configuration);assert.equal(config.items.length,2);assert.equal(result.graphics_assets.one,png);assert.equal(config.items[1].logoRef,'two');assert.ok(!result.graphics_configuration.includes('data:image'));assert.equal(result.graphics_logo,'');
});
test('crop preserves geometry and validates four sides; axis transform and reflection retain center',async()=>{
 const {boundedTransform,croppedBounds}=await load('data/graphicCollection.js'),{graphicCanvasPoint}=await load('data/graphicPlacement.js');
 const b={x:-100,y:-50,width:200,height:100};assert.deepEqual(croppedBounds(b,{left:.25,right:.1,top:.1,bottom:.2}),{x:-50,y:-40,width:130,height:70});
 const t=boundedTransform({scaleX:Infinity,scaleY:-1,crop:{left:.9,right:.9}});assert.equal(t.scaleX,1);assert.equal(t.scaleY,.2);assert.ok(t.crop.left+t.crop.right<=.950001);
 const p={x:3550,y:2740,scale:1,rotation:12,scaleX:2,scaleY:.5};assert.deepEqual(graphicCanvasPoint('front',p,{x:0,y:0},'station_wagon','motif'),{x:p.x,y:p.y});
});
test('new layers follow source perspective, detach on opposite edits and realign without losing legacy views',async()=>{
 const {syncGraphicViews,graphicForView}=await load('data/graphicViewSync.js'),{graphicCollection,updateGraphic}=await load('data/graphicCollection.js');
 const {graphicPlacement}=await load('data/graphicPlacement.js');
 for(const vehicle of ['city_car','suv','station_wagon','minibus','commercial_compact','commercial_large','commercial_flatbed']){
  const commercial=vehicle.startsWith('commercial'),field=commercial?'placements':'layout';
  let g=syncGraphicViews(graphicCollection([{id:'one',kind:'motif',preset:'montagne',hex:'#123456',...(commercial?{layout:'geo'}:{})}]),null,'front',vehicle);
  assert.equal(g.items[0].viewSync.independent,false);
  const p=commercial?{x:20,y:30,scale:1,rotation:23}:graphicPlacement(g.items[0],'front','motif',vehicle);
  const next={...p,rotation:23,scaleX:1.6,scaleY:.8,crop:{left:.1}};
  g=syncGraphicViews(updateGraphic(g,'one',{[field]:{...g.items[0][field],front:{motif:next}}}),g,'front',vehicle);
  assert.equal(g.items[0][field].rear.motif.rotation,23);assert.equal(g.items[0][field].rear.motif.crop.left,.1);
  const front=JSON.stringify(g.items[0][field].front);
  g=syncGraphicViews(updateGraphic(g,'one',{[field]:{...g.items[0][field],rear:{motif:{...next,rotation:42}}},hex:'#AA0000'}),g,'rear',vehicle);
  assert.equal(g.items[0].viewSync.independent,true);assert.equal(JSON.stringify(g.items[0][field].front),front);
  assert.equal(graphicForView(g.items[0],'front').hex,'#123456');assert.equal(graphicForView(g.items[0],'rear').hex,'#AA0000');
  g=syncGraphicViews(g,g,'rear',vehicle,'one');assert.equal(g.items[0].viewSync.independent,false);assert.equal(g.items[0][field].front.motif.rotation,42);assert.equal(graphicForView(g.items[0],'front').hex,'#AA0000');
  assert.deepEqual(JSON.parse(JSON.stringify(g)),g);
 }
 const legacy={preset:'montagne',hex:'#123456',layout:{front:{motif:{rotation:10}},rear:{motif:{rotation:70}}}};
 assert.equal(syncGraphicViews({...legacy,hex:'#654321'},legacy,'front','suv').items[0].layout.rear.motif.rotation,70);
});
test('anatomical mapping is bidirectional and preserves normalized footprint, crop and independent views on all vehicles',async()=>{
 const {BODY_SURFACES,surfacePoint,surfaceCoordinates,mapBodySurface,surfaceBasis,inverse,multiply}=await load('data/bodySurfaceMapping.js');
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
 for(const [vehicle,frames] of Object.entries(BODY_SURFACES))for(const view of ['front','rear'])for(const u of [.15,.5,.85]){
  const other=view==='front'?'rear':'front',point=surfacePoint(frames[view],u,.78),p={...point,scale:1.2,scaleX:1.3,scaleY:.8,rotation:23,crop:{left:.1,right:.2,top:.05},flipX:true};
  const plane=[.6,-.04,.01,.58],mapped=mapBodySurface(vehicle,view,p,plane),uv=surfaceCoordinates(frames[other],mapped);
  near(uv.u,1-u);near(uv.v,.78);assert.deepEqual(mapped.crop,p.crop);assert.equal(mapped.rotation,23);assert.equal(mapped.scaleX,1.3);assert.equal(mapped.flipX,true);
  const sourceLocal=multiply(inverse(surfaceBasis(frames[view])),plane),targetLocal=multiply(inverse(surfaceBasis(frames[other])),mapped.surfaceProjection);
  sourceLocal.forEach((v,i)=>near(v,targetLocal[i]));
  const back=mapBodySurface(vehicle,other,mapped,mapped.surfaceProjection);near(back.x,p.x);near(back.y,p.y);back.surfaceProjection.forEach((v,i)=>near(v,plane[i]));
 }
 // Regression: a low stripe inside the station-wagon arch gap stays inside it.
 for(const view of ['front','rear']){
  const frame=BODY_SURFACES.station_wagon[view],other=BODY_SURFACES.station_wagon[view==='front'?'rear':'front'];
  const source={...surfacePoint(frame,.3,.85),scale:1,rotation:0};
  const p=mapBodySurface('station_wagon',view,source,[.5,0,0,.5]);
  assert.ok(p.x>other[0]&&p.x<other[2]);
  for(const x of [-150,150]){const uv=surfaceCoordinates(other,{x:p.x+p.surfaceProjection[0]*x,y:p.y+p.surfaceProjection[1]*x});assert.ok(uv.u>0&&uv.u<1);}
 }
});
test('side calibration never replaces the existing hood or roof plane',async()=>{
 const {graphicPlane}=await load('data/graphicPlacement.js');
 for(const [vehicle,p] of [['station_wagon',{x:1600,y:2300}],['suv',{x:1800,y:2150}],['city_car',{x:2500,y:2500}],['minibus',{x:1500,y:1400}]]){
  const base=graphicPlane('front',p,vehicle,'motif');assert.equal(base.name,'cofano');assert.deepEqual(graphicPlane('front',{...p,surfaceProjection:[.5,0,0,.5]},vehicle,'motif'),base);
 }
});
test('linked sizes propagate in both directions without moving or recropping either view; independent sizes stay separate',async()=>{
 const {syncGraphicViews}=await load('data/graphicViewSync.js'),{graphicCollection,updateGraphic}=await load('data/graphicCollection.js');
 const {BODY_SURFACES,surfacePoint}=await load('data/bodySurfaceMapping.js');
 const {COMMERCIAL_GRAPHIC_PROFILES}=await load('data/commercialGraphicProfiles.js');
 for(const vehicle of Object.keys(BODY_SURFACES)){
  const c=vehicle.startsWith('commercial'),field=c?'placements':'layout',p=surfacePoint(BODY_SURFACES[vehicle].front,.5,.5),origin=c?COMMERCIAL_GRAPHIC_PROFILES[vehicle].front.motif:[0,0];
  let g=syncGraphicViews(graphicCollection([{id:'sizing',kind:'motif',preset:'montagne',...(c?{layout:'geo'}:{}),[field]:{front:{motif:{x:p.x-origin[0],y:p.y-origin[1],scale:1,rotation:12,crop:{left:.1}}}}}]),null,'front',vehicle);
  for(const view of ['front','rear'])for(const axis of ['scale','scaleX','scaleY']){
   const value=view==='front'?1.4:1.6,other=view==='front'?'rear':'front',previous=g.items[0][field][other].motif;
   const changed=updateGraphic(g,'sizing',{[field]:{...g.items[0][field],[view]:{motif:{...g.items[0][field][view].motif,[axis]:value}}}});
   g=syncGraphicViews(changed,g,view,vehicle);
   assert.equal(g.items[0][field][other].motif[axis],value);assert.equal(g.items[0].viewSync.independent,false);
   for(const k of ['x','y','rotation','crop','surfaceProjection'])assert.deepEqual(g.items[0][field][other].motif[k],previous[k]);
   const independent=updateGraphic(g,'sizing',{viewSync:{source:view,independent:true}}),before=independent.items[0][field][other];
   const resized=updateGraphic(independent,'sizing',{[field]:{...independent.items[0][field],[view]:{motif:{...independent.items[0][field][view].motif,[axis]:1.8}}}});
   assert.deepEqual(syncGraphicViews(resized,independent,view,vehicle).items[0][field][other],before);
  }
 }
});
