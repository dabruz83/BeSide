import {getFilmMaterial} from './filmMaterials';
import {catalogVariantsForMask} from './filmCatalog3M';
import {TINTING_FARI,TINTING_VETRI} from './tinting';
import {buildCityGraphic,GRAPHIC_PRESETS} from './cityCarRenderAssets';

const root='/assets/vehicles/minibus/v1';
const views=['front','rear'];
const revision='?v=mb3';
const pair=(dir,version='')=>Object.fromEntries(views.map(view=>[view,root+'/'+dir+'/'+view+'.webp'+version]));
export const MINIBUS_CANVAS={width:4800,height:3000};
export const MINIBUS_VIEW_BOX={front:[0,0,4800,3000],rear:[0,0,4800,3000]};
export const MINIBUS_BASE_COLORS=['bianco','nero','rosso','grigio','blu'].map(id=>({id,label:id[0].toUpperCase()+id.slice(1),front:root+'/base/'+id+'-front.webp'+(id==='bianco'?revision:'?v=mb6'),rear:root+'/base/'+id+'-rear.webp'+revision}));
export const MINIBUS_REFERENCE=pair('reference','?v=mb2');
export const MINIBUS_SHADOWS=pair('shadows');
export const MINIBUS_MASKS={
 full_wrap:{front:root+'/masks/full-wrap/front.webp?v=mb6',rear:root+'/masks/full-wrap/rear.webp'+revision},specchietti:pair('masks/specchietti','?v=mb4'),
 cofano:{front:root+'/masks/cofano/front.webp?v=mb4'},tetto:{front:root+'/masks/tetto/front.webp',rear:root+'/masks/tetto/rear.webp?v=mb4'},
 vetri:pair('masks/vetri','?v=mb2'),fari:pair('masks/fari'),
};
export const MINIBUS_INTERACTIVE_ZONES=[['full_wrap','Full wrap'],['specchietti','Specchietti'],['cofano','Cofano'],['tetto','Tetto']].map(([id,label])=>({id,label,variants:catalogVariantsForMask(MINIBUS_MASKS[id])}));
export const MINIBUS_GRAPHIC_PRESETS=GRAPHIC_PRESETS;
export function buildMinibusGraphic(selection){return buildCityGraphic(selection,MINIBUS_GRAPHIC_PRESETS,'minibus');}
export function makeMinibusColorLayer(zone,view,variant){
 const mask=MINIBUS_MASKS[zone]?.[view];
 if(!mask||variant?.renderMode!=='mask'||!/^#[0-9a-f]{6}$/i.test(variant.hex))return null;
 const material=getFilmMaterial(variant,view);
 if(material.texture){
   const t=material.texture,ratio=4800/8600;
   material.texture={...t,size:t.size*ratio,...(t.height?{height:t.height*ratio}:{})};
 }
 return {mask,zone,hex:variant.hex,finish:variant.surfaceFinish||variant.finish,source:MINIBUS_REFERENCE[view],mirror:zone==='specchietti',material};
}
export function getMinibusWrapOverlays(selections={},view){
 const full=selections.full_wrap, layers=[makeMinibusColorLayer('full_wrap',view,full)];
 const brushed=full&&getFilmMaterial(full,view).texture?.kind==='brushed';
 for(const z of ['cofano','tetto','specchietti']){
   const accent=makeMinibusColorLayer(z,view,selections[z]);
   if(accent)layers.push(accent);
   else if(brushed&&z==='cofano')layers.push(makeMinibusColorLayer(z,view,full));
 }
 const graphic=selections.graphics&&buildMinibusGraphic(selections.graphics);
 if(graphic){
   const motifPreset=MINIBUS_GRAPHIC_PRESETS.find(p=>p.id===graphic.preset),motif=motifPreset?.views[view];
   if(graphic.items?.length||motif||graphic.text||graphic.logo)layers.push({type:'city-graphic',vehicle:'minibus',graphic,motif,motifPreset,mask:MINIBUS_MASKS.full_wrap[view],source:MINIBUS_REFERENCE[view]});
 }
 return layers.filter(Boolean);
}
export function getMinibusGlassOverlays(tinting,view){
 const vlt=TINTING_VETRI.find(t=>t.id===tinting?.vetri)?.vlt;
 const lamp=TINTING_FARI.find(t=>t.id===tinting?.fari)?.assetCode;
 return [
 vlt&&{type:'suv-tint',kind:'glass',mask:MINIBUS_MASKS.vetri[view],level:vlt},
 lamp&&{type:'suv-tint',kind:'lamp',mask:MINIBUS_MASKS.fari[view],level:lamp}
 ].filter(Boolean);
}
