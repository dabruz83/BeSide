const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, 'src/components/configurator');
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
test('City Car assets: neutral masks, two glass views, lights and 12 graphic motifs', async () => {
  const m = await load('data/cityCarRenderAssets.js');
  const paths = [...Object.values(m.CITY_CAR_MASKS), ...Object.values(m.CITY_CAR_GLASS), ...Object.values(m.CITY_CAR_LIGHTS), ...m.CITY_CAR_GRAPHICS.map(g => g.views)].flatMap(Object.values);
  assert.equal(paths.length, 37);
  for (const asset of paths) {
    const signature = fs.readFileSync(path.join(__dirname, 'public', asset)).subarray(0, 8).toString('hex');
    assert.equal(signature, '89504e470d0a1a0a', asset);
  }
  assert.equal(m.CITY_CAR_GRAPHICS.length, 12);
});
test('Crop centers each visible car and excludes the separate front strip', async () => {
  const {CITY_CAR_VIEW_BOX: box, CITY_CAR_WHEEL_GROUND: ground} = await load('data/cityCarRenderAssets.js');
  for (const view of ['front','rear']) {
    assert.equal(box[view][2], 8600); assert.equal(box[view][3], 4700);
    assert.ok(box[view][1] > 20);
  }
  assert.deepEqual(box.front.slice(0,2), [124,496]);
  assert.deepEqual(box.rear.slice(0,2), [132,546]);
  assert.equal(ground.front-box.front[1],ground.rear-box.rear[1]);
  assert.equal(ground.front-box.front[1],3656);
});
test('Selections accumulate, remain independent and render in both views when available', async () => {
  const m = await load('data/cityCarRenderAssets.js');
  const selections = {cofano:{views:{front:'hood'}}, tetto:{views:{front:'roof-f',rear:'roof-r'}}, specchietti:{views:{front:'mirror-f',rear:'mirror-r'}}};
  assert.deepEqual(m.getCityCarWrapOverlays(selections,'front'), ['hood','roof-f','mirror-f']);
  assert.deepEqual(m.getCityCarWrapOverlays(selections,'rear'), ['roof-r','mirror-r']);
  assert.deepEqual(m.getCityCarWrapOverlays({},'front'), []);
  assert.equal(m.getCityCarGlassOverlays({vetri:'v5'},'rear')[0], m.CITY_CAR_GLASS.v5.rear);
});
test('Neutral masks can render a valid swatch; unavailable surfaces and invalid colors fail closed', async () => {
  const m = await load('data/cityCarRenderAssets.js');
  assert.equal(m.makeCityCarColorLayer('cofano','front','#ff0000').mask, m.CITY_CAR_MASKS.cofano.front);
  assert.equal(m.makeCityCarColorLayer('cofano','rear','#ff0000'), null);
  assert.equal(m.makeCityCarColorLayer('tetto','front','invalid'), null);
  assert.equal(m.colorMatrixForHex('#000000').split(' ').length,20);
  assert.equal(m.getCityCarWrapOverlays({tetto:{renderMode:'mask',hex:'#00ff00'}},'rear')[0].hex,'#00ff00');
});
test('Existing spelling aliases keep one selection for both views', async () => {
  const {CITY_CAR_INTERACTIVE_ZONES: zones} = await load('data/cityCarInteractiveAssets.js');
  for (const zone of zones.filter(z=>['specchietti','tetto'].includes(z.id))) {
    const variant = zone.variants.find(v=>v.code==='070supermatt');
    assert.ok(variant.views.front && variant.views.rear,zone.id);
    assert.ok(zone.variants.find(v=>v.code==='070m').views.front);
    assert.ok(zone.variants.find(v=>v.code==='070m').views.rear);
  }
});
test('Per-zone finish multipliers and VLT are independent', async () => {
  const {TINTING_VETRI} = await load('data/tinting.js');
  assert.deepEqual(TINTING_VETRI.map(t=>t.vlt),[5,15,20]);
  const {calculatePrice} = await load('utils/priceCalculator.js');
  assert.equal(calculatePrice({vehicle:'city_car',film:'lucida',zones:['tetto','cofano'],zoneSelections:{tetto:{finish:'opaca'},cofano:{finish:'lucida'}},tinting:{vetri:'v5'}}),342);
  assert.equal(calculatePrice({vehicle:'city_car',zones:[],tinting:{vetri:'v5'}}),105);
});


test('3M catalog has unique verified series-specific identities, screen colors and aligned view masks', async () => {
  const c=await load('data/filmCatalog3M.js');
  const z=await load('data/cityCarInteractiveAssets.js');
  assert.equal(z.CITY_CAR_FULL_WRAP_AVAILABLE,true);
  assert.equal(c.FILM_CATALOG_3M.length,237);
  assert.equal(new Set(c.FILM_CATALOG_3M.map(p=>p.id)).size,237);
  for(const p of c.FILM_CATALOG_3M) {
    assert.match(p.hex,/^#[a-f0-9]{6}$/i);assert.equal(p.manufacturer,'3M');
    assert.equal(p.swatchAccuracy,'indicativa');assert.ok(c.CATALOG_FINISHES[p.finish]);
    assert.ok(c.CATALOG_FINISHES[p.surfaceFinish]);
  }
  for(const view of ['front','rear'])for(const zone of z.CITY_CAR_INTERACTIVE_ZONES.filter(q=>q.id!=='cofano')) {
    assert.equal(zone.variants.filter(p=>p.renderMode==='mask' && p.views[view]).length,237);
  }
  assert.equal(c.FILM_CATALOG_3M.filter(p=>p.series==='Protection Wrap Film').length,26);
});
test('full wrap masks split body and mirror without tint interference; black maintains highlights', async () => {
  const m=await load('data/cityCarRenderAssets.js');
  const full={renderMode:'mask',hex:'#19191b',finish:'lucida'};
  for(const view of ['front','rear']) {
    const layers=m.getCityCarWrapOverlays({full_wrap:full,cofano:{views:{front:'legacy'}}},view);
    assert.equal(layers.length,view==='front'?3:2);
    assert.equal(layers[0].mask,m.CITY_CAR_MASKS.full_wrap[view]);
    assert.equal(layers.at(-1).mask,m.CITY_CAR_MASKS.specchietti[view]);
    assert.equal(layers.at(-1).mirror,true);
    assert.equal(m.getCityCarGlassOverlays({vetri:'v20'},view)[0],m.CITY_CAR_GLASS.v20[view]);
    const [r]=m.colorTransferForLayer(layers[0]).map(t=>t.split(' ').map(Number));
    assert.ok(r.at(-1)>0.1);assert.ok(r[0]===0);
    const sig=fs.readFileSync(path.join(__dirname,'public',layers[0].mask));
    assert.equal(sig.readUInt32BE(16),2048);assert.equal(sig.readUInt32BE(20),1251);
  }
});
test('catalog product matches only the installer series and finish; preserves code even when unpriced', async () => {
  const m=await load('utils/manualPricing.js');
  const row=(manufacturer,series,finish,min_cents)=>({vehicle:'city',service:'Full wrap',manufacturer,series,finish,min_cents,mode:'fixed'});
  const product={manufacturer:'3M',series:'2080',finish:'metallizzata',code:'2080-G203',label:'Red Metallic'};
  const state={vehicle:'city_car',zoneSelections:{full_wrap:product},tinting:{},priceChoices:{}};
  const rows=[row('Avery Dennison','2080','Metallizzata',1),row('3M','1080','Metallizzata',2),row('3M','2080','Lucida',3),row('3M','2080','Metallizzata',450000)];
  assert.equal(m.calculateManualPrice(state,{entries:rows}).min_cents,450000);
  assert.equal(m.requestLines(state,{entries:rows})[0].finish,'Metallizzata');
  const noMatch=m.calculateManualPrice(state,{entries:rows.filter(r=>r.finish!=='Metallizzata')});
  assert.equal(noMatch.mode,'quote');assert.equal(noMatch.lines[0].manufacturer,'3M');
  assert.equal(noMatch.lines[0].code,'2080-G203');
  assert.equal(noMatch.lines[0].series,'2080');
});
test('full wrap stays under independently selected contrasts; resetting either keeps the other', async () => {
  const {applyZoneSelection,removeZoneSelection}=await load('utils/zoneSelections.js');
  const m=await load('data/cityCarRenderAssets.js');
  const red={renderMode:'mask',hex:'#d11b24',finish:'lucida',manufacturer:'3M',series:'2080',code:'G13'};
  const black={...red,hex:'#111111',code:'G12'};
  let s={vehicle:'city_car',baseColor:'blu',zoneSelections:{},zones:[],priceChoices:{}};
  s=applyZoneSelection(s,'full_wrap',red);
  for(const zone of ['specchietti','cofano','tetto'])s=applyZoneSelection(s,zone,black);
  assert.equal(s.baseColor,'blu');
  assert.equal(s.zoneSelections.full_wrap,red);
  assert.deepEqual(m.getCityCarWrapOverlays(s.zoneSelections,'front').map(l=>l.hex),[red.hex,black.hex,black.hex,black.hex]);
  assert.deepEqual(m.getCityCarWrapOverlays(s.zoneSelections,'rear').map(l=>l.hex),[red.hex,black.hex,black.hex]);
  const noMirrors=removeZoneSelection(s,'specchietti');
  assert.equal(m.getCityCarWrapOverlays(noMirrors.zoneSelections,'rear').at(-1).hex,red.hex);
  const noFull=removeZoneSelection(s,'full_wrap');
  assert.equal(Object.keys(noFull.zoneSelections).length,3);
  assert.equal(applyZoneSelection(noFull,'full_wrap',red).zoneSelections.cofano,black);
});
test('contrast prices are explicit increments, never charged as standard part work',async()=>{
  const {calculateManualPrice,requestLines}=await load('utils/manualPricing.js');
  const red={manufacturer:'3M',series:'2080',finish:'lucida',code:'G13',label:'Red'};
  const black={...red,code:'G12',label:'Black'};
  const state={vehicle:'city_car',zoneSelections:{full_wrap:red,cofano:black,tetto:red},priceChoices:{},tinting:{}};
  const row=(service,min_cents)=>({vehicle:'city',service,manufacturer:'3M',series:'2080',finish:'Lucida',mode:'fixed',min_cents});
  const rows=[row('Full wrap',150000),row('Cofano',30000),row('Supplemento full wrap · Cofano a contrasto',5000)];
  assert.deepEqual(requestLines(state,{entries:rows}).map(l=>l.service),['full_wrap','full_wrap_accent_cofano']);
  assert.equal(calculateManualPrice(state,{entries:rows}).min_cents,155000);
  assert.equal(calculateManualPrice(state,{entries:rows.slice(0,2)}).mode,'quote');
});
test('material kinds and view-dependent palettes cover the catalog; generated texture tiles exist',async()=>{
  const m=await load('data/filmMaterials.js');
  const {FILM_CATALOG_3M}=await load('data/filmCatalog3M.js');
  for(const v of FILM_CATALOG_3M){
    const material=m.getFilmMaterial(v,'front');
    if(v.finish==='cangiante'){
      assert.equal(material.kind,'flip');assert.ok(new Set(material.colors).size>=3);
      assert.notDeepEqual(material.colors,m.getFilmMaterial(v,'rear').colors);
    }
    if(v.finish==='carbonio'||v.finish==='texture'){
      assert.equal(material.kind,'texture');assert.ok(m.filmSwatchStyle(v).backgroundImage.startsWith('url('));
    }
    if(v.finish==='perlescente')assert.equal(material.kind,'pearl');
  }
  assert.equal(m.materialTextureUrls().length,6);
  for(const url of m.materialTextureUrls())assert.equal(fs.readFileSync(path.join(__dirname,'public',url)).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
});
test('microtextures use comparable unit scale, directional brushing, and supergloss swatches', async()=>{
  const {getFilmMaterial,textureRotation,filmSwatchStyle}=await load('data/filmMaterials.js');
  const {FILM_CATALOG_3M}=await load('data/filmCatalog3M.js');
  const v=code=>FILM_CATALOG_3M.find(p=>p.code==='2080-'+code);
  const carbon=getFilmMaterial(v('CFS12')).texture,matrix=getFilmMaterial(v('MX12')).texture,
    shadow=getFilmMaterial(v('SB12')).texture,brushed=getFilmMaterial(v('BR201')).texture;
  assert.ok(Math.abs(carbon.size/4-matrix.size/8)<1);
  assert.ok(Math.abs(shadow.size/8-matrix.size/8)<2);
  assert.ok(brushed.size>4*brushed.height);
  assert.equal(textureRotation(brushed,'front','full_wrap'),-6);
  assert.equal(textureRotation(brushed,'rear','full_wrap'),3);
  assert.equal(textureRotation(brushed,'front','cofano'),-27);
  assert.ok(filmSwatchStyle(v('HG12')).backgroundImage.includes('linear-gradient'));
  assert.ok(getFilmMaterial(v('HGP278')).clearcoat);
  assert.ok(getFilmMaterial(v('HG212')).clearcoat);
  for(const t of [carbon,shadow,brushed])assert.ok(fs.existsSync(path.join(__dirname,'public',t.src.split('?')[0])));
});
test('brushed full wrap automatically restores longitudinal hood grain without changing priced state', async()=>{
  const {getCityCarWrapOverlays,CITY_CAR_MASKS}=await load('data/cityCarRenderAssets.js');
  const {FILM_CATALOG_3M}=await load('data/filmCatalog3M.js');
  const brushed=FILM_CATALOG_3M.find(p=>p.code==='2080-BR201'),red=FILM_CATALOG_3M.find(p=>p.code==='2080-G13');
  const layers=getCityCarWrapOverlays({full_wrap:brushed},'front');
  assert.deepEqual(layers.map(l=>l.zone),['full_wrap','cofano','specchietti']);
  assert.equal(layers[1].mask,CITY_CAR_MASKS.cofano.front);
  assert.equal(layers[1].material.texture.kind,'brushed');
  const contrast=getCityCarWrapOverlays({full_wrap:brushed,cofano:red},'front');
  assert.equal(contrast[1].hex,red.hex);
  assert.equal(contrast[1].material.texture,undefined);
  assert.deepEqual(getCityCarWrapOverlays({full_wrap:brushed},'rear').map(l=>l.zone),['full_wrap','specchietti']);
});
test('supergloss increases specular highlights but retains dark midtones', async()=>{
  const {colorTransferForLayer,makeCityCarColorLayer}=await load('data/cityCarRenderAssets.js');
  const normal=makeCityCarColorLayer('full_wrap','front','#19191b','lucida');
  const ultra=makeCityCarColorLayer('full_wrap','front','#19191b','alta_lucida');
  const [normalR]=colorTransferForLayer(normal).map(s=>s.split(' ').map(Number));
  const [ultraR]=colorTransferForLayer(ultra).map(s=>s.split(' ').map(Number));
  assert.ok(ultraR[32]>normalR[32]+.20);
  assert.ok(ultraR[16]<=normalR[16]);
  assert.ok(ultraR.every(x=>x>=0&&x<=1));
});

test('original shadow is rendered underneath only the four rear exports without a baked shadow', async()=>{
  const m=await load('data/cityCarRenderAssets.js');
  const {CITY_CAR_BASE_COLORS}=await load('data/cityCarInteractiveAssets.js');
  for(const color of CITY_CAR_BASE_COLORS){
    assert.equal(m.getCityCarGroundShadow('front',color.front),null);
    assert.equal(m.getCityCarGroundShadow('rear',color.rear),color.id==='bianco'?null:m.CITY_CAR_REAR_GROUND_SHADOW);
  }
  assert.equal(m.getCityCarGroundShadow('rear','/unknown.png'),null);
  const png=fs.readFileSync(path.join(__dirname,'public',m.CITY_CAR_REAR_GROUND_SHADOW));
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16),1800);assert.equal(png.readUInt32BE(20),1100);
});

test('Showroom has its own background, plus separate silhouette and ground for both views', () => {
  const showroom = path.join(__dirname, 'public/assets/vehicles/showroom');
  const bg = fs.readFileSync(path.join(showroom, 'premium-depth.webp'));
  assert.equal(bg.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bg.toString('ascii', 8, 12), 'WEBP');
  for (const view of ['front','rear']) for (const suffix of ['mask','shadow']) {
    const png = fs.readFileSync(path.join(showroom, `city-${view}-${suffix}.png`));
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16),1800);
    assert.equal(png.readUInt32BE(20),1100);
    assert.equal(png[25],6); // RGBA, alpha is essential
  }
  const renderer = fs.readFileSync(path.join(root,'preview/VehiclePreview.jsx'),'utf8');
  assert.match(renderer,/backgroundImage:.*premium-depth\.webp/);
  assert.match(renderer,/mask=\{showroom && !maskedVehicle \?/);
});

test('Glass VLT preserves highlights and makes interior progressively darker', async () => {
  const {glassTintTransfer} = await load('data/cityCarRenderAssets.js');
  const curves=[5,15,20].map(v=>glassTintTransfer(v).split(' ').map(Number));
  for (const c of curves) {
    assert.equal(c.length,33);
    assert.ok(c.every((x,i)=>x>=0&&x<=1&&(!i||x>=c[i-1])));
    assert.ok(c[28]>.08); // reflected bright surfaces remain visible even with 5% film
    assert.ok(c[8]<.13); // dark cabin still dark
  }
  // 20% matches the previous 15%, 15% matches the previous 5%,
  // and the new 5% is darker, keeping the optical curve shape.
  for(let i=0;i<33;i++) {
    const l=i/32;
    const referenceCurve=Math.min(1,0.015+0.045*l+0.54*Math.pow(Math.max(0,(l-0.38)/0.62),1.55));
    assert.ok(Math.abs(curves[2][i]-referenceCurve*.82)<.000051);
    assert.ok(Math.abs(curves[1][i]-referenceCurve*.45)<.000051);
    assert.ok(Math.abs(curves[0][i]-referenceCurve*.22)<.000051);
  }
  assert.ok(curves[0][28]<curves[1][28]&&curves[1][28]<curves[2][28]);
  const {CITY_CAR_MASKS} = await load('data/cityCarRenderAssets.js');
  assert.match(CITY_CAR_MASKS.full_wrap.rear,/rear-v2\.png$/);
});
test('Refined rear windshield shape is present for all VLT levels', () => {
  const shape=fs.readFileSync(path.join(__dirname,'public/assets/vehicles/city-car/v1/tint/vetri/rear/glass-v2.png'));
  assert.equal(shape.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const renderer=fs.readFileSync(path.join(root,'preview/VehiclePreview.jsx'),'utf8');
  assert.match(renderer,/glass-v2\.png/);
  assert.match(renderer,/href=\{glassShape\}/);
});

test('Front VLT filters transmitted showroom light as well as the translucent source glass', () => {
  const renderer=fs.readFileSync(path.join(root,'preview/VehiclePreview.jsx'),'utf8');
  assert.match(renderer,/const curve = glassTintTransfer\(Number\(glassLevel\[1\]\)\)/);
  assert.match(renderer,/view === 'front' \? \(\s*\/\/ Composite[\s\S]*?<g filter=\{[^\n]*glassFilter[^\n]*\}>[\s\S]*?premium-depth\.webp[\s\S]*?<image href=\{viewAsset\} \{\.\.\.frame\} \/>[\s\S]*?<\/g>\s*\) : \(\s*<image href=\{viewAsset\} \{\.\.\.frame\} filter=/);
});

test('All 237 catalog codes match the correct catalog finish tariff, including optical effects', async () => {
  const {FILM_CATALOG_3M,CATALOG_FINISHES,catalogPriceFinish}=await load('data/filmCatalog3M.js');
  const {calculateManualPrice,requestLines,finishCategory}=await load('utils/manualPricing.js');
  const serverMap=JSON.parse(fs.readFileSync(path.join(__dirname,'../backend/wrap_catalog_pricing.json'),'utf8'));
  const categories=Object.keys(CATALOG_FINISHES);
  const family={G:'lucida',HG:'alta_lucida',M:'opaca',DM:'opaca',S:'satinata',CFS:'carbonio',BR:'texture',SB:'texture',MX:'texture'};
  const rows=['2080','1080','Protection Wrap Film'].flatMap((series,s)=>categories.map((f,i)=>({
    vehicle:'city',service:'Full wrap',manufacturer:'3M',series,finish:CATALOG_FINISHES[f],
    mode:'fixed',min_cents:10000*s+i*1000+100
  })));
  assert.equal(Object.keys(serverMap).length,FILM_CATALOG_3M.length);
  for(const product of FILM_CATALOG_3M) {
    const prefix=product.code.split('-').at(-1).match(/^[A-Z]+/)[0];
    const expected=['metallizzata','perlescente','cangiante','carbonio','texture'].includes(product.finish)?product.finish:family[prefix];
    assert.equal(product.pricingFinish,expected,product.code);
    assert.equal(catalogPriceFinish(product),expected);
    assert.equal(serverMap[product.series.toLowerCase()+'|'+product.code],expected);
    const state={vehicle:'city_car',zoneSelections:{full_wrap:product},tinting:{},priceChoices:{}};
    const row=rows.find(r=>r.series===product.series&&finishCategory(r.finish)===finishCategory(expected));
    assert.equal(calculateManualPrice(state,{entries:rows}).min_cents,row.min_cents,product.code);
    assert.equal(requestLines(state,{entries:rows})[0].finish,row.finish);
    assert.equal(calculateManualPrice(state,{entries:rows.filter(r=>r!==row)}).mode,'quote',product.code);
  }
  for(const code of ['2080-G203','2080-G363','2080-G53']){
    const product=FILM_CATALOG_3M.find(p=>p.code===code);
    assert.equal(product.pricingFinish,code==='2080-G53'?'lucida':'metallizzata');
  }
  const metallic=FILM_CATALOG_3M.find(p=>p.code==='2080-G203');
  assert.equal(metallic.finish,'metallizzata'); // rendering must remain metallic
  const p=FILM_CATALOG_3M.find(p=>p.code==='2080-HG12');
  const row=rows.find(r=>r.series==='2080'&&r.finish==='Super lucida');
  const state={vehicle:'city_car',zoneSelections:{full_wrap:p},tinting:{},priceChoices:{}};
  assert.equal(calculateManualPrice(state,{entries:[{...row,finish:'Alta lucida'}]}).min_cents,row.min_cents);
  assert.equal(calculateManualPrice(state,{entries:[row,{...row,finish:'Alta lucida'}]}).mode,'quote');
});
test('Manual tariff finish is a reusable dropdown, not a filtered text field', () => {
  const page=fs.readFileSync(path.join(__dirname,'src/pages/WrapPricingPage.jsx'),'utf8');
  assert.match(page,/<label>Finitura<select/);
  assert.doesNotMatch(page,/wrap-finishes/);
  assert.match(page,/FINISH_OPTIONS\.map/);
});

test('Metallic and pearl particles are visible at vehicle scale without changing pricing or matte surfaces',async()=>{
  const {FILM_CATALOG_3M}=await load('data/filmCatalog3M.js');
  const {getFilmMaterial,filmSwatchStyle}=await load('data/filmMaterials.js');
  const {makeCityCarColorLayer,colorTransferForLayer}=await load('data/cityCarRenderAssets.js');
  const v=code=>FILM_CATALOG_3M.find(p=>p.code==='2080-'+code);
  for(const code of ['G203','M203','S363','HG212']){
    const product=v(code),material=getFilmMaterial(product);
    assert.equal(product.pricingFinish,'metallizzata');assert.equal(material.texture.file,'microflakes-v2.png');
    assert.ok(material.texture.size>=650&&material.texture.opacity>=.65);
    const layer=makeCityCarColorLayer('full_wrap','front',product.hex,product.surfaceFinish,product);
    assert.equal(layer.finish,product.surfaceFinish);
  }
  const gloss=makeCityCarColorLayer('full_wrap','front',v('G203').hex,'lucida',v('G203'));
  const matte=makeCityCarColorLayer('full_wrap','front',v('M203').hex,'opaca',v('M203'));
  assert.notDeepEqual(colorTransferForLayer(gloss),colorTransferForLayer(matte));
  const white=v('SP10'),perl=getFilmMaterial(white,'front');
  assert.equal(perl.pearlBlend,'multiply');assert.notDeepEqual(perl.colors,getFilmMaterial(white,'rear').colors);
  assert.match(filmSwatchStyle(white).backgroundImage,/microflakes-v2/);
});
test('Original motifs, text and graphic logos remain independent of full wrap and both views',async()=>{
  const m=await load('data/cityCarRenderAssets.js');
  const {applyZoneSelection,removeZoneSelection}=await load('utils/zoneSelections.js');
  const {selectedServices,calculateManualPrice}=await load('utils/manualPricing.js');
  const full={renderMode:'mask',hex:'#2233aa',finish:'lucida',manufacturer:'3M',series:'2080',code:'2080-G53'};
  const g=m.buildCityGraphic({preset:'esagoni',hex:'#e0bb22',text:'My business ',logo:{name:'symbol.png',data:'data:image/png;base64,abc'}});
  assert.equal(g.text,'My business ');
  let state={vehicle:'city_car',zoneSelections:{full_wrap:full},zones:['full_wrap'],priceChoices:{}};
  state=applyZoneSelection(state,'graphics',g);
  assert.equal(state.zoneSelections.full_wrap,full);
  assert.equal(m.getCityCarWrapOverlays(state.zoneSelections,'front').at(-1).motif,m.GRAPHIC_PRESETS.find(p=>p.id==='esagoni').views.front);
  const rear=m.getCityCarWrapOverlays(state.zoneSelections,'rear').at(-1);
  assert.equal(rear.motif,m.GRAPHIC_PRESETS.find(p=>p.id==='esagoni').views.rear);assert.equal(rear.type,'city-graphic');assert.equal(rear.graphic.logo,g.logo);
  assert.ok(m.getCityGraphicOverlay({preset:'esagoni'},'rear'));
  assert.equal(m.getCityGraphicOverlay({preset:'rombi'},'rear'),null);
  assert.equal(m.buildCityGraphic({preset:'rombi',text:'Keep me'}).preset,'');
  assert.equal(m.getCityGraphicOverlay({preset:'side-1'},'rear').motif,m.GRAPHIC_PRESETS[0].views.rear);
  assert.deepEqual(selectedServices(state).map(l=>l.service),['full_wrap','graphics']);
  assert.equal(calculateManualPrice(state,{entries:[]}).mode,'quote');
  state=removeZoneSelection(state,'graphics');assert.equal(state.zoneSelections.full_wrap,full);
  assert.equal(m.getCityCarWrapOverlays(state.zoneSelections,'front').some(l=>l.type==='city-graphic'),false);
});

test('Zoom preserves the chosen focal point and supports mouse/touch pan within bounds',async()=>{
  const {INITIAL_CAMERA,zoomCamera,panCamera}=await load('utils/previewNavigation.js');
  const p={x:-240,y:0};
  const zoomed=zoomCamera(INITIAL_CAMERA,2,p,p,800,500);
  assert.deepEqual(zoomed,{zoom:2,x:240,y:0});
  assert.deepEqual(panCamera(zoomed,160,20,800,500),{zoom:2,x:400,y:20});
  assert.deepEqual(panCamera(INITIAL_CAMERA,200,40,800,500),INITIAL_CAMERA);
  assert.deepEqual(zoomCamera(zoomed,1,p,p,800,500),INITIAL_CAMERA);
  const mid=zoomCamera(INITIAL_CAMERA,2,{x:0,y:0},{x:30,y:20},800,500);
  assert.deepEqual(mid,{zoom:2,x:30,y:20});
});
test('Direct placement uses independent view/item coordinates and surface-specific perspective',async()=>{
  const {graphicPlacement,withGraphicPlacement,graphicPlane,graphicTransform,screenToGraphicPoint,clampPlacement}=await load('data/graphicPlacement.js');
  const {buildCityGraphic}=await load('data/cityCarRenderAssets.js');
  const old=buildCityGraphic({text:'Cameleon',positionX:-300,positionY:100,scale:1.2});
  const original=graphicPlacement(old,'front','text');
  assert.deepEqual(original,{x:5350,y:2890,scale:1.2,rotation:0});
  const next=buildCityGraphic(withGraphicPlacement(old,'front','text',{x:2900,y:2490,scale:1.4}));
  assert.equal(graphicPlane('front',graphicPlacement(next,'front','text')).name,'cofano');
  assert.notEqual(graphicTransform('front',original),graphicTransform('front',graphicPlacement(next,'front','text')));
  assert.deepEqual(graphicPlacement(next,'rear','text'),graphicPlacement(old,'rear','text'));
  assert.deepEqual(graphicPlacement(next,'front','image'),graphicPlacement(old,'front','image'));
  assert.match(next.notes,/Ant scritta: 2900\/2490 ×1.4/);
  assert.equal(graphicPlane('rear',{x:2000,y:2600}).name,'portellone');
  assert.equal(graphicPlane('front',{x:5600,y:1600}).name,'tetto');
  assert.equal(clampPlacement({x:-10,y:10000,scale:99}).scale,2.7);
  const box={x:124,y:496,width:8600,height:4700};
  const pt=screenToGraphicPoint(500,350,{left:70,top:15,width:860,height:670},box);
  assert.deepEqual(pt,{x:4424,y:2846});
  const panel=fs.readFileSync(path.join(root,'ui/CityGraphicPanel.jsx'),'utf8');
  assert.doesNotMatch(panel,/type="range"/);
  assert.match(panel,/Carica immagine o logo/);
});

test('Hood boundary follows mask contour; front fender does not flatten',async()=>{
  const {graphicPlane,isFrontHoodPoint}=await load('data/graphicPlacement.js');
  assert.equal(isFrontHoodPoint({x:2900,y:2490}),true);
  assert.equal(graphicPlane('front',{x:4200,y:2700}).name,'fiancata');
  assert.equal(graphicPlane('front',{x:3800,y:2600}).name,'fiancata');
  assert.equal(graphicPlane('front',{x:3200,y:2770}).name,'fiancata');
  assert.equal(graphicPlane('front',{x:3950,y:2400}).name,'cofano');
  assert.equal(graphicPlane('front',{x:2400,y:3250}).name,'paraurti');
});
test('Rotation is surface-local, persists independently and rotates the selection geometry',async()=>{
  const {graphicPlacement,withGraphicPlacement,graphicCanvasPoint,rotationFromDrag,graphicRotationHandle,graphicTransform}=await load('data/graphicPlacement.js');
  const {buildCityGraphic}=await load('data/cityCarRenderAssets.js');
  const before=buildCityGraphic({text:'Cameleon',logo:{name:'symbol.png',data:'data:image/png;base64,abc'}});
  for(const [x,y] of [[4200,2700],[2900,2490]]){
    const p={x,y,scale:1.2,rotation:30};
    const from=graphicCanvasPoint('front',p,{x:300,y:0}),to=graphicCanvasPoint('front',p,{x:0,y:300});
    assert.ok(Math.abs(rotationFromDrag('front',p,from,to)-120)<1e-8);
    const next=buildCityGraphic(withGraphicPlacement(before,'front','text',{...p,rotation:120}));
    assert.equal(graphicPlacement(next,'front','text').rotation,120);
    assert.equal(graphicPlacement(next,'front','image').rotation,0);
    assert.equal(graphicPlacement(next,'rear','text').rotation,0);
    assert.match(graphicTransform('front',graphicPlacement(next,'front','text')),/rotate\(120\)/);
    assert.match(next.notes,/120°/);
    const h=graphicRotationHandle('front',p,{y:-150});
    assert.ok(Math.abs(Math.hypot(h.top.x-h.handle.x,h.top.y-h.handle.y)-300)<1e-6);
  }
});

test('Base color and personalization share a neutral floor continuation and one inset separator', async () => {
  const {previewFloorStyle, PREVIEW_TOOL_DIVIDER, PREVIEW_TOOL_BUTTON}=await load('ui/previewChrome.js');
  assert.match(previewFloorStyle(true).background,/linear-gradient/);
  assert.match(previewFloorStyle(true,true).background,/linear-gradient/);
  assert.notEqual(previewFloorStyle(true).background,previewFloorStyle(true,true).background);
  assert.match(PREVIEW_TOOL_DIVIDER,/mx-3 border-t/);
  assert.match(PREVIEW_TOOL_BUTTON,/bg-transparent text-\[#282522\]/);
  for (const file of ['WrapConfigurator.jsx','steps/Personalize.jsx']) {
    const source=fs.readFileSync(path.join(root,file),'utf8');
    assert.match(source,/style=\{[^\n]*previewFloorStyle\(/);
    if(file==='WrapConfigurator.jsx')assert.equal((source.match(/\$\{(?:isBaseColorStep \? )?PREVIEW_TOOL_DIVIDER/g)||[]).length,1);
    else {assert.equal((source.match(/<PreviewToolbar /g)||[]).length,1);const toolbar=fs.readFileSync(path.join(root,'ui/PreviewToolbar.jsx'),'utf8');assert.match(toolbar,/grid-cols-5 grid-rows-2/);assert.match(toolbar,/bg-transparent/);}
  }
});

test('Shared motif geometry, per-view placement, switching and reset preserve text and logo',async()=>{
 const city=await load('data/cityCarRenderAssets.js'),suv=await load('data/suvRenderAssets.js');
 const {getMotif,motifBounds,withoutMotifPlacement}=await load('data/graphicMotifs.js');
 const {graphicPlacement,withGraphicPlacement,graphicPlane,graphicTransform}=await load('data/graphicPlacement.js');
 assert.deepEqual(city.GRAPHIC_PRESETS,suv.SUV_GRAPHIC_PRESETS);
 assert.deepEqual(city.GRAPHIC_PRESETS.slice(0,6).map(p=>p.label),Array.from({length:6},(_,i)=>'Motivo '+(i+1)));
 assert.ok(!city.GRAPHIC_PRESETS.some(p=>/porsche/i.test(p.label)));
 for(const p of city.GRAPHIC_PRESETS){
   assert.equal(p.views.front,p.views.rear);
   const asset=fs.readFileSync(path.join(__dirname,'public',p.views.front));assert.equal(asset.toString('ascii',8,12),'WEBP');
   assert.ok(motifBounds(p).height>0);
 }
 for(const vehicle of ['city_car','suv']){
   const build=vehicle==='suv'?suv.buildSuvGraphic:city.buildCityGraphic;
   const before=build({preset:'side-2',text:'Beside',logo:{name:'symbol.png',data:'data:image/png;base64,abc'}});
   const front=graphicPlacement(before,'front','motif',vehicle);
   assert.equal(graphicPlane('front',front,vehicle).name,'fiancata');
   const changed=build(withGraphicPlacement(before,'front','motif',{...front,y:front.y-100,scale:1.2,rotation:15},vehicle));
   assert.notEqual(graphicTransform('front',front,vehicle),graphicTransform('front',changed.layout.front.motif,vehicle));
   assert.deepEqual(changed.layout.rear.motif,before.layout.rear.motif);
   assert.deepEqual(changed.layout.front.text,before.layout.front.text);
   assert.deepEqual(changed.layout.front.image,before.layout.front.image);
   assert.match(changed.notes,/Ant motivo:/);
   const reset=build(withoutMotifPlacement(changed,'front'));assert.deepEqual(reset.layout.front.motif,front);
   const star=build({...withoutMotifPlacement(changed),preset:'stella'});
   assert.equal(graphicPlane('front',star.layout.front.motif,vehicle).name,'cofano');
   assert.deepEqual(star.layout.rear.text,before.layout.rear.text);
   assert.deepEqual(star.logo,before.logo);
 }
 assert.equal(getMotif('cofano-design').id,'striscia-doppia');
});

test('Precision rotation scrubs in screen pixels, with dead zone, reversal and no zoom dependency',async()=>{
  const {rotationFromScrub,graphicRotationHandle,graphicPlacement,withGraphicPlacement}=await load('data/graphicPlacement.js');
  assert.equal(rotationFromScrub(12,100,100),12);
  for(const x of [97,98,99,100,101,102,103])assert.equal(rotationFromScrub(12,100,x),12);
  assert.equal(rotationFromScrub(12,100,106),13);
  assert.equal(rotationFromScrub(12,100,94),11);
  assert.equal(rotationFromScrub(12,100,133),22);
  assert.equal(rotationFromScrub(12,100,67),2);
  assert.equal(rotationFromScrub(179,100,106),-180);
  assert.equal(rotationFromScrub(-180,100,94),179);
  for(const vehicle of ['city_car','suv','station_wagon'])for(const view of ['front','rear'])for(const item of ['motif','text','image']){
    const g={preset:'side-1',text:'Test',logo:{data:'test'}};
    const p=graphicPlacement(g,view,item,vehicle);
    for(const scale of [.04,.08,.2,.4]){
      const gap=30/scale,hitRadius=184*.12/scale;
      const h=graphicRotationHandle(view,p,{y:-150},vehicle,item,gap);
      assert.ok(Math.hypot(h.top.x-h.handle.x,h.top.y-h.handle.y)*scale>=30-1e-8);
      assert.ok(Math.abs(2*hitRadius*scale-44.16)<1e-8);
    }
    const next=withGraphicPlacement(g,view,item,{...p,rotation:rotationFromScrub(p.rotation,100,106)},vehicle);
    assert.deepEqual(graphicPlacement(next,view,item,vehicle),{...p,rotation:p.rotation+1});
    assert.equal(graphicPlacement(next,view==='front'?'rear':'front',item,vehicle).rotation,graphicPlacement(g,view==='front'?'rear':'front',item,vehicle).rotation);
  }
  const renderer=fs.readFileSync(path.join(root,'preview/CityCarGraphics.jsx'),'utf8');
  assert.match(renderer,/rotationFromScrub\(d.start.rotation,d.startClientX,e.clientX\)/);
  assert.match(renderer,/WebkitTouchCallout:'none'/);
  assert.match(renderer,/WebkitUserSelect:'none'/);
  assert.match(renderer,/onContextMenu:blockNative/);
  assert.match(renderer,/setPointerCapture/);
  assert.match(renderer,/onPointerCancel:e=>end\(e,false\)/);
  const panel=fs.readFileSync(path.join(root,'ui/CityGraphicPanel.jsx'),'utf8');
  for(const expected of ['rotate(angle-1)','rotate(angle+1)','rotate(0)','Angolo della grafica'])assert.ok(panel.includes(expected));
});
