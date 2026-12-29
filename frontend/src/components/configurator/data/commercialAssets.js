import {getFilmMaterial} from './filmMaterials';
// Approved commercial v2 artwork, same transparent canvas and corrected masks.
export const COMMERCIAL_IDS = ['commercial_compact', 'commercial_large', 'commercial_flatbed'];
export const isCommercial = id => COMMERCIAL_IDS.includes(id);
export const COMMERCIAL_CANVAS = {width: 2048, height: 1251};
export const COMMERCIAL_COLORS = [
  {id:'bianco',label:'Bianco',hex:'#F2F2F1'},
  {id:'nero',label:'Nero',hex:'#171C24'},
  {id:'rosso',label:'Rosso',hex:'#C32D35'},
  {id:'grigio',label:'Grigio',hex:'#949DA6'},
  {id:'blu',label:'Blu',hex:'#2763AE'},
];
export const COMMERCIAL_META = {
  commercial_compact:{label:'Furgone compatto',description:'Veicolo commerciale compatto'},
  commercial_large:{label:'Furgone grande',description:'Furgone chiuso'},
  commercial_flatbed:{label:'Cassonato',description:'Cabina e cassone aperto'},
};
const root = '/assets/vehicles/commercial/v2';
export const commercialImage = (id,view,color='bianco') =>
  isCommercial(id) && ['front','rear'].includes(view) && COMMERCIAL_COLORS.some(c=>c.id===color)
    ? `${root}/${id}/${view}/${color}.webp` : null;
export const commercialMask = (id,view) => isCommercial(id) && ['front','rear'].includes(view)
  ? `${root}/${id}/${view}/mask-carrozzeria.png` : null;
export const commercialBaseAssets = (id,color='bianco') => isCommercial(id) ? {
  front:commercialImage(id,'front',color)||commercialImage(id,'front'),
  rear:commercialImage(id,'rear',color)||commercialImage(id,'rear'),
  thumbnail:commercialImage(id,'front'),
} : null;
export function commercialFinalAssets(id,baseColor,selections={}) {
  const color=selections.full_wrap?.assetColor;
  return commercialBaseAssets(id,color || baseColor);
}
export function commercialOverlays(id,view,selections={}) {
  const selection=selections.full_wrap;
  if (!isCommercial(id) || !selection || selection.assetColor || !/^#[0-9a-f]{6}$/i.test(selection.hex||'')) return [];
  const material=getFilmMaterial(selection,view);
  if(material.texture){
    const t=material.texture;
    material.texture={...t,size:t.size*(2048/8600)*(t.kind==='metallic'?.45:1),...(t.height?{height:t.height*2048/8600}:{}),opacity:t.kind==='metallic'?.32:t.opacity};
  }
  return [{mask:commercialMask(id,view),source:commercialImage(id,view),hex:selection.hex,zone:'full_wrap',finish:selection.surfaceFinish||selection.finish,material}];
}
// Keep some diffuse highlight/shadow even with extremely dark swatches.
export function commercialColorMatrix(hex) {
  const channels=hex.match(/[0-9a-f]{2}/gi).map(c=>parseInt(c,16)/255);
  return [...channels.map(c=>{
    const gain=0.16+0.93*c;
    return [0.2126*gain,0.7152*gain,0.0722*gain,0,-0.025].join(' ');
  }),'0 0 0 1 0'].join(' ');
}
