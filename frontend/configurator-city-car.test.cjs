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
  assert.equal(paths.length, 35);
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
  for (const zone of zones.filter(z=>z.id !== 'cofano')) {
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
