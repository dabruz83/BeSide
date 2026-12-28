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
  carbon:{file:'carbon-twill.png',size:168,swatchSize:32,opacity:0.72,blend:'overlay'},
  brushed:{file:'brushed-metal.png',size:240,swatchSize:44,opacity:0.62,blend:'overlay'},
  matrix:{file:'matrix.png',size:126,swatchSize:29,opacity:0.72,blend:'overlay'},
  shadow:{file:'shadow-black.png',size:660,swatchSize:48,opacity:0.56,blend:'overlay'},
  pearl:{file:'microflakes.png',size:145,swatchSize:25,opacity:0.19,blend:'overlay'},
  metallic:{file:'microflakes.png',size:145,swatchSize:25,opacity:0.34,blend:'overlay'},
};
function withTile(kind) {
  const tile=tiles[kind];
  return {kind,...tile,src:root+'/'+tile.file};
}
export function getFilmMaterial(variant={},view='front') {
  const code=String(variant.code||'').split('-').at(-1).toUpperCase();
  const hex=/^#[0-9a-f]{6}$/i.test(variant.hex||'')?variant.hex:'#85858a';
  const finish=variant.finish;
  if(finish==='cangiante'){
    const palette=flipPalettes[code]||[hex,'#8267a6','#a5c9ca',hex];
    const colors=view==='rear'?[palette[2],palette[3],palette[0],palette[1]]:palette;
    return {kind:'flip',colors,amount:0.76,texture:withTile('pearl')};
  }
  if(finish==='perlescente'){
    const light=pearlReflections[code]||'#e4e6ed';
    return {kind:'pearl',colors:view==='rear'?[light,hex,hex,light]:[hex,light,hex,light],amount:0.38,texture:withTile('pearl')};
  }
  if(finish==='carbonio')return {kind:'texture',texture:withTile('carbon')};
  if(finish==='texture')return {kind:'texture',texture:withTile(code.startsWith('BR')?'brushed':code.startsWith('MX')?'matrix':'shadow')};
  if(finish==='metallizzata')return {kind:'texture',texture:withTile('metallic')};
  return {kind:'solid'};
}
export function filmSwatchStyle(variant={}) {
  const material=getFilmMaterial(variant);
  const backgroundColor=variant.hex||'#4A4A55';
  if(material.colors)return {
    backgroundColor,backgroundImage:'linear-gradient(125deg, '+material.colors.join(', ')+')',
  };
  if(material.texture)return {
    backgroundColor,backgroundImage:'url("'+material.texture.src+'")',
    backgroundSize:material.texture.swatchSize+'px',backgroundBlendMode:'overlay',
  };
  return {backgroundColor};
}
export function materialTextureUrls() {
  return [...new Set(Object.values(tiles).map(t=>root+'/'+t.file))];
}
