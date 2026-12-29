const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'src/components/configurator');
const urlFor=file=>{
const full=path.join(root,file);
return 'data:text/javascript;base64,'+Buffer.from(fs.readFileSync(full,'utf8').replace(/from ['"]([.][^'"]+)['"]/g,(_,p)=>'from '+JSON.stringify(urlFor(path.relative(root,path.resolve(path.dirname(full),p.endsWith('.js')?p:p+'.js')))))).toString('base64');
};
const load=f=>import(urlFor(f));
test('Pulmino five original colors, both views, all catalog products and existing asset files',async()=>{
 const suv=await load('data/minibusRenderAssets.js');
 assert.equal(suv.MINIBUS_BASE_COLORS.length,5);
 const revised=[...suv.MINIBUS_BASE_COLORS.flatMap(c=>[c.front,c.rear]),...Object.values(suv.MINIBUS_REFERENCE),...Object.values(suv.MINIBUS_MASKS.full_wrap),...Object.values(suv.MINIBUS_MASKS.vetri)];
 for(const file of revised)assert.match(file,/\.webp\?v=.+$/);
 assert.equal(suv.MINIBUS_GRAPHIC_PRESETS.length,16);
 const paths=[...suv.MINIBUS_BASE_COLORS.flatMap(c=>[c.front,c.rear]),...Object.values(suv.MINIBUS_REFERENCE),...Object.values(suv.MINIBUS_SHADOWS),...Object.values(suv.MINIBUS_MASKS).flatMap(Object.values),...suv.MINIBUS_GRAPHIC_PRESETS.flatMap(p=>Object.values(p.views))];
 for(const file of paths){const b=fs.readFileSync(path.join(__dirname,'public',file.split('?')[0]));assert.equal(b.toString('ascii',8,12),'WEBP',file);}
 for(const zone of suv.MINIBUS_INTERACTIVE_ZONES){
 assert.equal(zone.variants.length,237);
 for(const variant of zone.variants) {assert.equal(variant.views.front,suv.MINIBUS_MASKS[zone.id].front);assert.equal(variant.views.rear,suv.MINIBUS_MASKS[zone.id].rear);}
 }
});
test('Pulmino retains full wrap and independent accessories, removal and quote pricing',async()=>{
 const m=await load('data/minibusRenderAssets.js'),z=await load('utils/zoneSelections.js'),p=await load('utils/manualPricing.js');
 const red=m.MINIBUS_INTERACTIVE_ZONES[0].variants.find(v=>v.code==='2080-G53'),black=m.MINIBUS_INTERACTIVE_ZONES[1].variants.find(v=>v.code==='2080-M12');
 assert.ok(red&&black);
 let state={vehicle:'minibus',zoneSelections:{},zones:[],priceChoices:{},tinting:{}};
 state=z.applyZoneSelection(state,'full_wrap',red);
 state=z.applyZoneSelection(state,'specchietti',black);
 assert.equal(m.getMinibusWrapOverlays(state.zoneSelections,'rear').length,2);
 assert.equal(m.getMinibusWrapOverlays(state.zoneSelections,'rear')[0].hex,red.hex);
 const lines=p.selectedServices(state);
 assert.equal(lines[1].service,'full_wrap_accent_specchietti');
 const entries=lines.map((l,i)=>({vehicle:'minivan',service:l.service,manufacturer:l.manufacturer,series:l.series,finish:l.finish,min_cents:i?5000:150000,mode:'fixed'}));
 assert.equal(p.calculateManualPrice(state,{entries}).min_cents,155000);
 assert.equal(p.calculateManualPrice(state,{entries:entries.slice(0,1)}).mode,'quote');
 state=z.removeZoneSelection(state,'specchietti');assert.equal(m.getMinibusWrapOverlays(state.zoneSelections,'rear').length,1);
});
test('Pulmino VLT monotonic, same curve on both views, and graphics use Pulmino geometry',async()=>{
 const m=await load('data/minibusRenderAssets.js'),g=await load('data/graphicPlacement.js'),shared=await load('data/suvRenderAssets.js');
 for(const view of ['front','rear']){
 const vals=[5,15,20].map(v=>m.getMinibusGlassOverlays({vetri:'v'+v},view)[0]);
 assert.deepEqual(vals.map(a=>a.level),[5,15,20]);assert.ok(vals.every(a=>a.mask===m.MINIBUS_MASKS.vetri[view]));
 const curves=vals.map(a=>shared.suvGlassTintTransfer(a.level).split(' ').map(Number));for(let i=1;i<33;i++)assert.ok(curves[0][i]<curves[1][i]&&curves[1][i]<curves[2][i]);
 const graphics=m.buildMinibusGraphic({text:'Beside',preset:'side-1'});assert.equal(graphics.code,'minibus-graphics');assert.equal(graphics.layout[view].text.x,3000);
 assert.equal(m.getMinibusWrapOverlays({graphics},view).at(-1).vehicle,'minibus');
 }
 assert.equal(g.graphicPlane('front',{x:1280,y:1500},'minibus').name,'cofano');
 assert.equal(g.graphicPlane('front',{x:3100,y:1500},'minibus').name,'fiancata');
});
test('Mirror placement persists independently by view and item, including auto rear orientation',async()=>{
 const p=await load('data/graphicPlacement.js'),m=await load('data/minibusRenderAssets.js');
 let g=m.buildMinibusGraphic({preset:'side-1',text:'Beside'});
 const start=p.graphicPlacement(g,'rear','motif','minibus');
 g=p.withGraphicPlacement(g,'rear','motif',{...start,flipX:true,flipY:true},'minibus');
 g=m.buildMinibusGraphic(g);
 const rear=p.graphicPlacement(g,'rear','motif','minibus');
 assert.equal(rear.flipX,true);assert.equal(rear.flipY,true);
 assert.equal(p.graphicPlacement(g,'front','motif','minibus').flipX,undefined);
 assert.equal(p.graphicPlacement(g,'rear','text','minibus').flipX,undefined);
 assert.match(p.graphicContentTransform('rear',rear,'minibus','motif',true),/scale\(1 -1\)$/);
 assert.match(p.graphicContentTransform('rear',start,'minibus','motif',true),/scale\(-1 1\)$/);
});

test('Pulmino accents use mirror luminance only on caps and a single front hood layer',async()=>{
 const m=await load('data/minibusRenderAssets.js');
 const {colorTransferForLayer}=await load('data/cityCarRenderAssets.js');
 const film=m.MINIBUS_INTERACTIVE_ZONES[0].variants.find(v=>v.code==='2080-G53');
 for(const view of ['front','rear']){
  const [cap]=m.getMinibusWrapOverlays({specchietti:film},view);
  assert.equal(cap.mirror,true);
  assert.equal(cap.source,m.MINIBUS_REFERENCE[view]);
  const red=layer=>Number(colorTransferForLayer(layer)[0].split(' ')[2]);
  assert.ok(red(cap)>red({...cap,mirror:false})+0.15);
  const layers=m.getMinibusWrapOverlays({full_wrap:film,cofano:film,tetto:film,specchietti:film},view);
  assert.deepEqual(layers.filter(l=>l.mirror).map(l=>l.zone),['specchietti']);
  assert.equal(layers.filter(l=>l.zone==='cofano').length,view==='front'?1:0);
  for(const layer of layers){
   if(layer.zone==='specchietti'||layer.zone==='cofano'||(view==='rear'&&layer.zone==='tetto'))
    assert.match(layer.mask,/\.webp\?v=.+$/);
  }
 }
});
