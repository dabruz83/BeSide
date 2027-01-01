import {graphicCollection} from './graphicCollection';
import {MOTIF_PRESETS,canonicalMotifId} from './graphicMotifs';
import { getFilmMaterial } from './filmMaterials';
import { TINTING_FARI } from './tinting';
import { graphicPlacement,GRAPHIC_VIEWS,GRAPHIC_ITEMS } from './graphicPlacement';
// City Car: all artwork is aligned to the original 9000 x 5500 coordinate system.
// Source bounds exclude the separate 20px black strip at the top of the front PNG.
// Anchor the visible tire contact line, not the transparent canvas or shadow.
// PSD Hatchback layer bottom: front 1452+2700=4152, rear 1497+2705=4202.
export const CITY_CAR_WHEEL_GROUND = {front:4152,rear:4202};
const GROUND_IN_FRAME = 3656;
export const CITY_CAR_CANVAS = { width: 9000, height: 5500 };
export const CITY_CAR_VIEW_BOX = {
  front: [124, CITY_CAR_WHEEL_GROUND.front-GROUND_IN_FRAME, 8600, 4700],
  rear: [132, CITY_CAR_WHEEL_GROUND.rear-GROUND_IN_FRAME, 8600, 4700],
};

const root = '/assets/vehicles/city-car/v1';
const mask = (zone, view) => `${root}/masks/${zone}/${view}.png`;
export const CITY_CAR_MASKS = {
  full_wrap: { front: mask('body-only', 'front'), rear: `${root}/masks/body-only/rear-v2.png` },
  cofano: { front: mask('cofano', 'front') },
  specchietti: { front: mask('specchietti', 'front'), rear: mask('specchietti', 'rear') },
  tetto: { front: mask('tetto', 'front'), rear: mask('tetto', 'rear') },
};
const tint = (zone, level) => ({
  front: `${root}/tint/${zone}/front/${level}.png`,
  rear: `${root}/tint/${zone}/rear/${level}.png`,
});
// VLT (visible light transmission), not percentage of darkening.
export const CITY_CAR_GLASS = { v5: tint('vetri', 5), v15: tint('vetri', 15), v20: tint('vetri', 20) };
// Original rear lamp PNGs: front/rear identify camera perspective, not lamp location.
// Lamps keep their original multiply blend. Glass uses its original alpha as a mask.
export const CITY_CAR_LIGHTS = Object.fromEntries([25, 35, 50].map(n => [n, tint('fari', n)]));
const graphic = (id, views) => ({ id, views: Object.fromEntries(views.map(view => [view, `${root}/graphics/${id}/${view}.png`])) });
export const CITY_CAR_GRAPHICS = [
  ...Array.from({ length: 6 }, (_, i) => graphic(`side-${i+1}`, ['front', 'rear'])),
  ...['esagoni', 'pneumatico', 'stella', 'striscia-singola', 'striscia-doppia', 'doppia-striscia-lato'].map(id => graphic(id, ['front'])),
];
export const GRAPHIC_PRESETS = MOTIF_PRESETS;
export const DEFAULT_CITY_GRAPHIC={preset:'',hex:'#151515',text:'',logo:null,positionX:0,positionY:0,scale:1};
export function buildCityGraphic(selection={},presets=GRAPHIC_PRESETS,vehicle='city_car') {
  if(Array.isArray(selection.items)){
    const items=selection.items.map(item=>{const built=buildCityGraphic({...item,items:undefined},presets,vehicle);return built?{...built,id:item.id,kind:item.kind}:null;}).filter(Boolean);
    return items.length?graphicCollection(items,selection):null;
  }
  const g={...DEFAULT_CITY_GRAPHIC,...selection};
  if(!g.logo?.data||g.logo.data.length>160000||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(g.logo.data))g.logo=null;
  if(!/^#[0-9a-f]{6}$/i.test(g.hex))g.hex=DEFAULT_CITY_GRAPHIC.hex;
  const preset=presets.find(p=>p.id===canonicalMotifId(g.preset));
  g.preset=preset?.id||'';
  const text=String(g.text||'').slice(0,40);
  if(!preset&&!text.trim()&&!g.logo)return null;
  const label=[preset?.label,text.trim()?'Scritta: '+text.trim():'',g.logo?'Immagine personalizzata':''].filter(Boolean).join(' · ');
  const layout=Object.fromEntries(GRAPHIC_VIEWS.map(view=>[view,Object.fromEntries(GRAPHIC_ITEMS.filter(item=>item!=='motif'||preset).map(item=>[item,graphicPlacement(g,view,item,vehicle)]))]));
  const positions=GRAPHIC_VIEWS.flatMap(view=>GRAPHIC_ITEMS.filter(item=>item==='motif'?preset:item==='text'?text.trim():g.logo).map(item=>{
    const {x,y,scale,rotation,flipX,flipY}=layout[view][item];return (view==='front'?'Ant':'Post')+' '+(item==='motif'?'motivo':item==='text'?'scritta':'immagine')+': '+x+'/'+y+' ×'+scale+' · '+rotation+'°'+(flipX?' · specchio H':'')+(flipY?' · specchio V':'');
  }));
  return {...g,preset:preset?.id||'',text,layout,label,code:vehicle==='minibus'?'minibus-graphics':vehicle==='suv'?'suv-graphics':vehicle==='station_wagon'?'wagon-graphics':'city-graphics',notes:[label,'Colore grafica: '+g.hex,...positions,g.logo?'Immagine: '+g.logo.name:''].filter(Boolean).join(' | ').slice(0,500)};
}
export function getCityGraphicOverlay(selection,view) {
  if(!selection)return null;
  const g=buildCityGraphic(selection);
  if(!g)return null;
  const preset=GRAPHIC_PRESETS.find(p=>p.id===g.preset);
  if(!g.items?.length&&!preset?.views[view]&&!g.text&&!g.logo)return null;
  return {type:'city-graphic',graphic:g,motif:typeof preset?.views[view]==='string'?preset.views[view]:null,
    motifPreset:preset,mask:CITY_CAR_MASKS.full_wrap[view],source:CITY_CAR_WHITE_BASE[view]};
}

export const CITY_CAR_WHITE_BASE = {
  front: '/assets/vehicles/city-car/base/colors/Hatchback bianco.png',
  rear: '/assets/vehicles/city-car/base/colors/bianco-rear.png',
};

// Original Shadow layer recovered from Hatchback Mockup 2.psd.
// The white rear export and all five front exports already include their shadow.
// Only the four transparent rear color exports need this extra underlay.
export const CITY_CAR_REAR_GROUND_SHADOW = `${root}/shadows/rear-ground.png`;
const shadowlessRearColors = ['nero','rosso','grigio','blu'].map(color =>
  `/assets/vehicles/city-car/base/colors/${color}-rear.png`);
export function getCityCarGroundShadow(view, viewAsset) {
  return view==='rear' && shadowlessRearColors.includes(viewAsset) ? CITY_CAR_REAR_GROUND_SHADOW : null;
}

// A catalog variant uses the original neutral reference shading, plus its
// material effect. A full wrap supplies a default; accents replace only their own area.
export function makeCityCarColorLayer(zoneId, view, hex, finish = 'lucida', variant = {}) {
  const src = CITY_CAR_MASKS[zoneId]?.[view];
  return src && /^#[0-9a-f]{6}$/i.test(hex) ? {
    mask:src, zone:zoneId, hex, finish, mirror:zoneId==='specchietti', source:CITY_CAR_WHITE_BASE[view],
    material:getFilmMaterial({...variant,hex,finish:variant.finish||finish},view),
  } : null;
}

function layerForVariant(zoneId,view,variant) {
  if(!variant) return null;
  return variant.renderMode==='mask'
    ? makeCityCarColorLayer(zoneId,view,variant.hex,variant.surfaceFinish||variant.finish,variant)
    : variant.views?.[view] || null;
}
export function getCityCarWrapOverlays(zoneSelections = {}, view) {
  const full=zoneSelections.full_wrap;
  const layers=[];
  if(full?.renderMode==='mask') {
    // The full body excludes the OEM mirror housings, which have different reference shading.
    layers.push(layerForVariant('full_wrap',view,full));
  }
  const brushedFull=full?.renderMode==='mask' && getFilmMaterial(full,view).texture?.kind==='brushed';
  for(const zoneId of ['cofano','tetto','specchietti']) {
    const override=layerForVariant(zoneId,view,zoneSelections[zoneId]);
    if(override) layers.push(override);
    else if((zoneId==='specchietti'||(brushedFull && zoneId==='cofano')) && full?.renderMode==='mask') layers.push(layerForVariant(zoneId,view,full));
  }
  layers.push(getCityGraphicOverlay(zoneSelections.graphics,view));
  return layers.filter(Boolean);
}

// Preserve shadow detail and white specular highlights even with a black swatch.
// Approximate surface-dependent response; not physical PBR or calibrated color.
export const CITY_CAR_LUMA_MATRIX = '0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0 0 0 1 0';
export function colorTransferForLayer({hex, finish, mirror, material}) {
  const parse=value=>value.match(/[0-9a-f]{2}/gi).map(c=>parseInt(c,16)/255);
  const channels = parse(hex);
  const highGloss=finish==='alta_lucida'||material?.clearcoat;
  const highlight = {opaca:0.11,satinata:0.19,texture:0.16}[finish] ?? 0.28;
  const palette=material?.colors?.map(parse);
  return channels.map((channel,k)=>Array.from({length:33},(_,i)=>{
    const l=mirror ? Math.min(1,156/255+(i/32)*0.68) : i/32;
    const shade=Math.pow(l,highGloss?2.36:2.1);
    // Clearcoat: deeper midtones, pronounced shoulder and bright specular peak
    // only where the reference photo already contains reflected light.
    const spec=highGloss
      ? 0.09*Math.pow(Math.max(0,(l-.65)/.35),2.0)+0.48*Math.pow(Math.max(0,(l-.84)/.16),4.2)
      : highlight*Math.pow(Math.max(0,(l-.83)/.17),2.1);
    // Flip changes hue across the original lighting; pearl adds a tinted reflection.
    const flip=material?.kind==='flip' && palette;
    const a=flip?palette[0][k]:channel;
    const b=flip?palette[2][k]:channel;
    const t=Math.max(0,Math.min(1,(l-.48)/.45));
    const diffuse=flip?a+(b-a)*t:channel;
    const reflection=material?.kind==='pearl'&&material.reflection?parse(material.reflection)[k]:1;
    const pearlTint=material?.kind==='pearl'?0.20*Math.pow(Math.max(0,(l-.40)/.60),1.6):0;
    const body=diffuse*(1-pearlTint)+reflection*pearlTint;
    return Math.min(1,body*shade+(1-body)*spec*reflection).toFixed(4);
  }).join(' '));
}

// Optical preview, not a calibrated photometric model: transmitted detail
// becomes darker with lower VLT, while bright surface reflections persist.
export function glassTintTransfer(vlt) {
  // Retain the optical curve and remap the previous 15% to 20%,
  // the previous 5% to 15%, and create a darker 5% preview.
  const tone = {5:0.22,15:0.45,20:0.82}[Number(vlt)] ?? 0.82;
  return Array.from({length:33},(_,i)=>{
    const l=i/32;
    const reflected=0.54*Math.pow(Math.max(0,(l-0.38)/0.62),1.55);
    return (Math.min(1,0.015+0.045*l+reflected)*tone).toFixed(4);
  }).join(' ');
}

export function getCityCarGlassOverlays(tinting, view) {
  const glass = CITY_CAR_GLASS[tinting?.vetri]?.[view];
  const lightCode = TINTING_FARI.find(option => option.id === tinting?.fari)?.assetCode;
  const light = CITY_CAR_LIGHTS[lightCode]?.[view];
  return [glass, light].filter(Boolean);
}

// Approximate diffuse recoloring in sRGB. Source shading stays visible; not a calibrated film sample.
export function colorMatrixForHex(hex) {
  const channels = hex.match(/[0-9a-f]{2}/gi).map(c => parseInt(c, 16) / 255);
  return [...channels.map(c => [0.2126 * c, 0.7152 * c, 0.0722 * c, 0, 0].join(' ')), '0 0 0 1 0'].join(' ');
}

