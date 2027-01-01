import {getFilmMaterial} from './filmMaterials';
import {catalogVariantsForMask} from './filmCatalog3M';
import {TINTING_FARI,TINTING_VETRI} from './tinting';
import {buildCityGraphic,GRAPHIC_PRESETS} from './cityCarRenderAssets';

const root='/assets/vehicles/station-wagon/v1';
const views=['front','rear'];
const pair=(dir)=>Object.fromEntries(views.map(view=>[view,root+'/'+dir+'/'+view+'.webp']));
export const STATION_CANVAS={width:6000,height:4000};
export const STATION_VIEW_BOX={front:[423,1043,4800,3000],rear:[427,1025,4800,3000]};
export const STATION_BASE_COLORS=['bianco','nero','rosso','grigio','blu'].map(id=>({id,label:id[0].toUpperCase()+id.slice(1),front:root+'/base/'+id+'-front.webp',rear:root+'/base/'+id+'-rear.webp'}));
export const STATION_REFERENCE=pair('reference');
export const STATION_SHADOWS=pair('shadows');
export const STATION_MASKS={
 full_wrap:pair('masks/full-wrap'),specchietti:pair('masks/specchietti'),
 cofano:{front:root+'/masks/cofano/front.webp'},tetto:pair('masks/tetto'),
 vetri:pair('masks/vetri'),fari:pair('masks/fari'),
};
export const STATION_INTERACTIVE_ZONES=[['full_wrap','Full wrap'],['specchietti','Specchietti'],['cofano','Cofano'],['tetto','Tetto']].map(([id,label])=>({id,label,variants:catalogVariantsForMask(STATION_MASKS[id])}));
export const STATION_GRAPHIC_PRESETS=GRAPHIC_PRESETS;
export function buildStationGraphic(selection){return buildCityGraphic(selection,STATION_GRAPHIC_PRESETS,'station_wagon');}
export function makeStationColorLayer(zone,view,variant){
 const mask=STATION_MASKS[zone]?.[view];
 if(!mask||variant?.renderMode!=='mask'||!/^#[0-9a-f]{6}$/i.test(variant.hex))return null;
 const material=getFilmMaterial(variant,view);
 if(material.texture){
   const t=material.texture,ratio=4800/8600;
   material.texture={...t,size:t.size*ratio,...(t.height?{height:t.height*ratio}:{})};
 }
 return {mask,zone,hex:variant.hex,finish:variant.surfaceFinish||variant.finish,source:STATION_REFERENCE[view],mirror:false,material};
}
export function getStationWrapOverlays(selections={},view){
 const full=selections.full_wrap, layers=[makeStationColorLayer('full_wrap',view,full)];
 const brushed=full&&getFilmMaterial(full,view).texture?.kind==='brushed';
 for(const z of ['cofano','tetto','specchietti']){
   const accent=makeStationColorLayer(z,view,selections[z]);
   if(accent)layers.push(accent);
   else if(brushed&&z==='cofano')layers.push(makeStationColorLayer(z,view,full));
 }
 const graphic=selections.graphics&&buildStationGraphic(selections.graphics);
 if(graphic){
   const motifPreset=STATION_GRAPHIC_PRESETS.find(p=>p.id===graphic.preset),motif=motifPreset?.views[view];
   if(graphic.items?.length||motif||graphic.text||graphic.logo)layers.push({type:'city-graphic',vehicle:'station_wagon',graphic,motif,motifPreset,mask:STATION_MASKS.full_wrap[view],source:STATION_REFERENCE[view]});
 }
 return layers.filter(Boolean);
}
export function getStationGlassOverlays(tinting,view){
 const vlt=TINTING_VETRI.find(t=>t.id===tinting?.vetri)?.vlt;
 const lamp=TINTING_FARI.find(t=>t.id===tinting?.fari)?.assetCode;
 return [
 vlt&&{type:'suv-tint',kind:'glass',mask:STATION_MASKS.vetri[view],level:vlt},
 lamp&&{type:'suv-tint',kind:'lamp',mask:STATION_MASKS.fari[view],level:lamp}
 ].filter(Boolean);
}
