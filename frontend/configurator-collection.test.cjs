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
