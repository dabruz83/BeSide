const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'src/components/configurator');
const urlFor=file=>{
const full=path.join(root,file);
return 'data:text/javascript;base64,'+Buffer.from(fs.readFileSync(full,'utf8').replace(/from ['"]([.][^'"]+)['"]/g,(_,p)=>'from '+JSON.stringify(urlFor(path.relative(root,path.resolve(path.dirname(full),p.endsWith('.js')?p:p+'.js')))))).toString('base64');
};
const load=f=>import(urlFor(f));
test('Station Wagon five original colors, both views, all catalog products and existing asset files',async()=>{
 const suv=await load('data/stationRenderAssets.js');
 assert.equal(suv.STATION_BASE_COLORS.length,5);
 assert.equal(suv.STATION_GRAPHIC_PRESETS.length,16);
 const paths=[...suv.STATION_BASE_COLORS.flatMap(c=>[c.front,c.rear]),...Object.values(suv.STATION_REFERENCE),...Object.values(suv.STATION_SHADOWS),...Object.values(suv.STATION_MASKS).flatMap(Object.values),...suv.STATION_GRAPHIC_PRESETS.flatMap(p=>Object.values(p.views))];
 for(const file of paths){const b=fs.readFileSync(path.join(__dirname,'public',file));assert.equal(b.toString('ascii',8,12),'WEBP',file);}
 for(const zone of suv.STATION_INTERACTIVE_ZONES){
 assert.equal(zone.variants.length,237);
 for(const variant of zone.variants) {assert.equal(variant.views.front,suv.STATION_MASKS[zone.id].front);assert.equal(variant.views.rear,suv.STATION_MASKS[zone.id].rear);}
 }
});
test('Station Wagon retains full wrap and independent accessories, removal and quote pricing',async()=>{
 const m=await load('data/stationRenderAssets.js'),z=await load('utils/zoneSelections.js'),p=await load('utils/manualPricing.js');
 const red=m.STATION_INTERACTIVE_ZONES[0].variants.find(v=>v.code==='2080-G53'),black=m.STATION_INTERACTIVE_ZONES[1].variants.find(v=>v.code==='2080-M12');
 assert.ok(red&&black);
 let state={vehicle:'station_wagon',zoneSelections:{},zones:[],priceChoices:{},tinting:{}};
 state=z.applyZoneSelection(state,'full_wrap',red);
 state=z.applyZoneSelection(state,'specchietti',black);
 assert.equal(m.getStationWrapOverlays(state.zoneSelections,'rear').length,2);
 assert.equal(m.getStationWrapOverlays(state.zoneSelections,'rear')[0].hex,red.hex);
 const lines=p.selectedServices(state);
 assert.equal(lines[1].service,'full_wrap_accent_specchietti');
 const entries=lines.map((l,i)=>({vehicle:'wagon',service:l.service,manufacturer:l.manufacturer,series:l.series,finish:l.finish,min_cents:i?5000:150000,mode:'fixed'}));
 assert.equal(p.calculateManualPrice(state,{entries}).min_cents,155000);
 assert.equal(p.calculateManualPrice(state,{entries:entries.slice(0,1)}).mode,'quote');
 state=z.removeZoneSelection(state,'specchietti');assert.equal(m.getStationWrapOverlays(state.zoneSelections,'rear').length,1);
});
test('Station Wagon VLT monotonic, same curve on both views, and graphics use Station Wagon geometry',async()=>{
 const m=await load('data/stationRenderAssets.js'),g=await load('data/graphicPlacement.js'),shared=await load('data/suvRenderAssets.js');
 for(const view of ['front','rear']){
 const vals=[5,15,20].map(v=>m.getStationGlassOverlays({vetri:'v'+v},view)[0]);
 assert.deepEqual(vals.map(a=>a.level),[5,15,20]);assert.ok(vals.every(a=>a.mask===m.STATION_MASKS.vetri[view]));
 const curves=vals.map(a=>shared.suvGlassTintTransfer(a.level).split(' ').map(Number));for(let i=1;i<33;i++)assert.ok(curves[0][i]<curves[1][i]&&curves[1][i]<curves[2][i]);
 const graphics=m.buildStationGraphic({text:'Beside',preset:'side-1'});assert.equal(graphics.code,'wagon-graphics');assert.equal(graphics.layout[view].text.x,3550);
 assert.equal(m.getStationWrapOverlays({graphics},view).at(-1).vehicle,'station_wagon');
 }
 assert.equal(g.graphicPlane('front',{x:1900,y:2310},'station_wagon').name,'cofano');
 assert.equal(g.graphicPlane('front',{x:3100,y:2410},'station_wagon').name,'fiancata');
});
