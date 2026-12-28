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
  const {CITY_CAR_VIEW_BOX: box} = await load('data/cityCarRenderAssets.js');
  for (const view of ['front','rear']) {
    assert.equal(box[view][2], 8600); assert.equal(box[view][3], 4700);
    assert.ok(box[view][1] > 20);
  }
  assert.deepEqual(box.front.slice(0,2), [124,496]);
  assert.deepEqual(box.rear.slice(0,2), [132,680]);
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
    assert.equal(layers.length,2);
    assert.equal(layers[0].mask,m.CITY_CAR_MASKS.full_wrap[view]);
    assert.equal(layers[1].mask,m.CITY_CAR_MASKS.specchietti[view]);
    assert.equal(layers[1].mirror,true);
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
  const noMatch=m.calculateManualPrice(state,{entries:rows.slice(0,3)});
  assert.equal(noMatch.mode,'quote');assert.equal(noMatch.lines[0].manufacturer,'3M');
  assert.equal(noMatch.lines[0].code,'2080-G203');
  assert.equal(noMatch.lines[0].series,'2080');
});
