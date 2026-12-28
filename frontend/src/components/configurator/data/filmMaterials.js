// Procedural previews, not scans of the manufacturer's physical samples.
// Color flip palettes estimate the characteristic shade/reflection of each code.
const root='/assets/vehicles/city-car/v1/materials';
const flipPalettes = {
  SP236:['#482647','#b34d36','#d39b51','#75533d'],
  GP281:['#416f9d','#a870aa','#e3c88a','#72a69b'],
  SP281:['#5c7999','#aa81a9','#d5ba89','#82a9a2'],
  GP278:['#263963','#704d93','#277d95','#374a76'],
  HGP278:['#263963','#704d93','#277d95','#374a76'],
  SP280:['#b9b5d4','#e4c4d2','#e7e5d7','#b8d7dc'],
  HGP221:['#29283c','#543850','#365a6a','#4f5948'],
  SP213:['#a34752','#dc7355','#e3aa78','#ad6173'],
  SP264:['#806338','#c99147','#d0b562','#6e9369'],
  GP287:['#324b9f','#337eb9','#55adbb','#6152a0'],
  SP277:['#6d87ae','#b2d8d9','#d2c3dd','#8baec1'],
  SP276:['#27697b','#45a7a0','#8cbd8f','#426eaa'],
  GP288:['#253a65','#426c9c','#7b5991','#467e82'],
  GP231:['#886579','#c197a4','#d8b7b0','#9c82ad'],
};
const pearlReflections = {
  GP272:'#718cce',GP258:'#b26aab',GP282:'#c47b62',GP240:'#f6d989',
  SP273:'#dd6981',SP242:'#cdb16c',SP240:'#f9e2b3',SP10:'#d9e2f4',
  HGP258:'#ba6eaa',GP243:'#f78da2',GP293:'#b05b73',GP99:'#c77c91',
  GP298:'#a585c1',SP59:'#e5b970',GP291:'#adc9df',GP292:'#8aacc8',
  GP253:'#e56e64',GP263:'#ba6a85',GP233:'#e56b79',GP256:'#d9bd83',
  GP276:'#80c9a8',GP246:'#b0dc8b',
};
const tiles = {
  carbon:{file:'carbon-twill.png',size:63,swatchSize:13,opacity:0.70,blend:'overlay',revision:2},
  brushed:{file:'brushed-metal.png',size:600,height:96,swatchSize:46,swatchHeight:14,opacity:0.48,blend:'overlay',revision:2},
  matrix:{file:'matrix.png',size:126,swatchSize:29,opacity:0.72,blend:'overlay'},
  shadow:{file:'shadow-black.png',size:116,swatchSize:26,opacity:0.72,blend:'overlay',revision:2},
  pearl:{file:'microflakes.png',size:145,swatchSize:25,opacity:0.19,blend:'overlay'},
  pearlFine:{file:'microflakes-v2.png',size:650,swatchSize:26,opacity:0.25,blend:'overlay'},
  metallic:{file:'microflakes-v2.png',size:820,swatchSize:30,opacity:0.72,blend:'overlay'},
};
function withTile(kind) {
  const tile=tiles[kind];
  return {kind,...tile,src:root+'/'+tile.file+(tile.revision?'?v='+tile.revision:'')};
}
export function textureRotation(texture,view,zone='full_wrap') {
  if(texture?.kind==='carbon')return view==='rear'?13:-13;
  if(texture?.kind!=='brushed')return 0;
  if(zone==='cofano')return -27;
  if(zone==='tetto')return view==='rear'?6:-6;
  return view==='rear'?3:-6;
}
export function getFilmMaterial(variant={},view='front') {
  const code=String(variant.code||'').split('-').at(-1).toUpperCase();
  const hex=/^#[0-9a-f]{6}$/i.test(variant.hex||'')?variant.hex:'#85858a';
  const finish=variant.finish;
  const clearcoat=variant.surfaceFinish==='alta_lucida'||finish==='alta_lucida';
  if(finish==='cangiante'){
    const palette=flipPalettes[code]||[hex,'#8267a6','#a5c9ca',hex];
    const colors=view==='rear'?[palette[2],palette[3],palette[0],palette[1]]:palette;
    return {kind:'flip',clearcoat,colors,amount:0.76,texture:withTile('pearl')};
  }
  if(finish==='perlescente'){
    const light=pearlReflections[code]||'#e4e6ed';
    const rgb=hex.match(/[0-9a-f]{2}/gi).map(c=>parseInt(c,16));
    const pale=Math.min(...rgb)>165;
    const secondary=pale?(code==='SP10'?'#f2c4dc':code==='SP240'?'#c3d9dc':'#c6cce9'):hex;
    const colors=view==='rear'?[secondary,hex,light,hex]:[hex,light,hex,secondary];
    return {kind:'pearl',clearcoat,colors,reflection:light,amount:pale?0.59:0.58,pearlBlend:pale?'multiply':'soft-light',texture:withTile('pearlFine')};
  }
  if(finish==='carbonio')return {kind:'texture',texture:withTile('carbon')};
  if(finish==='texture')return {kind:'texture',texture:withTile(code.startsWith('BR')?'brushed':code.startsWith('MX')?'matrix':'shadow')};
  if(finish==='metallizzata')return {kind:'texture',clearcoat,texture:withTile('metallic')};
  return {kind:'solid',clearcoat};
}
export function filmSwatchStyle(variant={}) {
  const material=getFilmMaterial(variant);
  const backgroundColor=variant.hex||'#4A4A55';
  const gloss='linear-gradient(145deg, rgba(255,255,255,.65) 0%, rgba(255,255,255,.22) 23%, transparent 36%, transparent 67%, rgba(255,255,255,.46) 76%, transparent 90%)';
  if(material.kind==='pearl')return {
    backgroundColor,backgroundImage:(material.clearcoat?gloss+', ':'')+'url("'+material.texture.src+'"), linear-gradient(125deg, '+material.colors.join(', ')+')',
    backgroundSize:(material.clearcoat?'100% 100%, ':'')+material.texture.swatchSize+'px '+material.texture.swatchSize+'px, 100% 100%',
    backgroundBlendMode:material.clearcoat?'screen, soft-light, normal':'soft-light, normal',
  };
  if(material.colors)return {
    backgroundColor,backgroundImage:(material.clearcoat?gloss+', ':'')+'linear-gradient(125deg, '+material.colors.join(', ')+')',
  };
  if(material.texture)return {
    backgroundColor,backgroundImage:(material.clearcoat?gloss+', ':'')+'url("'+material.texture.src+'")',
    backgroundSize:(material.clearcoat?'100% 100%, ':'')+material.texture.swatchSize+'px '+(material.texture.swatchHeight||material.texture.swatchSize)+'px',backgroundBlendMode:material.clearcoat?'screen, overlay':'overlay',
  };
  return material.clearcoat?{backgroundColor,backgroundImage:gloss}:{backgroundColor};
}
export function materialTextureUrls() {
  return [...new Set(Object.values(tiles).map(t=>root+'/'+t.file))];
}
