const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('./src/components/configurator/utils/artworkHitBounds.mjs');
test('touch margins remain 20 CSS px with at least 100 px height across zoom, scale, shear and reflection',async()=>{
  const {artworkHitBounds}=await load();
  const bounds={x:-90,y:-16,width:180,height:32};
  for(const zoom of [.05,.2,1,2,5])for(const reflection of [-1,1]){
    const m={a:.94*zoom*reflection,b:.2*zoom,c:.15*zoom,d:.58*zoom};
    const hit=artworkHitBounds(bounds,m),det=Math.abs(m.a*m.d-m.b*m.c);
    const sx=det/Math.hypot(m.c,m.d),sy=det/Math.hypot(m.a,m.b);
    assert.ok(Math.abs((bounds.x-hit.x)*sx-20)<1e-8);
    assert.ok(hit.height*sy>=100-1e-8);
    assert.ok((bounds.y-hit.y)*sy>=20-1e-8);
    assert.equal(hit.x+hit.width/2,bounds.x+bounds.width/2);
    assert.ok(Math.abs(hit.y+hit.height/2-(bounds.y+bounds.height/2))<1e-8);
  }
  assert.deepEqual(bounds,{x:-90,y:-16,width:180,height:32});
});
test('hidden or singular transforms do not introduce invalid bounds',async()=>{
  const {artworkHitBounds}=await load(),b={x:0,y:0,width:10,height:20};
  for(const m of [null,{a:0,b:0,c:0,d:0},{a:NaN,b:0,c:0,d:1}])assert.deepEqual(artworkHitBounds(b,m),b);
});
