import {getFilmMaterial} from './filmMaterials';
import {catalogVariantsForMask} from './filmCatalog3M';
import {TINTING_FARI,TINTING_VETRI} from './tinting';
import {buildCityGraphic,GRAPHIC_PRESETS} from './cityCarRenderAssets';

const root='/assets/vehicles/suv/v1';
const views=['front','rear'];
const pair=(dir)=>Object.fromEntries(views.map(view=>[view,root+'/'+dir+'/'+view+'.webp']));
export const SUV_CANVAS={width:6000,height:4000};
export const SUV_VIEW_BOX={front:[478,1105,4800,3000],rear:[431,1108,4800,3000]};
export const SUV_BASE_COLORS=['bianco','nero','rosso','grigio','blu'].map(id=>({id,label:id[0].toUpperCase()+id.slice(1),front:root+'/base/'+id+'-front.webp',rear:root+'/base/'+id+'-rear.webp'}));
export const SUV_REFERENCE=pair('reference');
export const SUV_SHADOWS=pair('shadows');
export const SUV_MASKS={
 full_wrap:pair('masks/full-wrap'),specchietti:pair('masks/specchietti'),
 cofano:{front:root+'/masks/cofano/front.webp'},tetto:pair('masks/tetto'),
 vetri:pair('masks/vetri'),fari:pair('masks/fari'),
};
export const SUV_INTERACTIVE_ZONES=[['full_wrap','Full wrap'],['specchietti','Specchietti'],['cofano','Cofano'],['tetto','Tetto']].map(([id,label])=>({id,label,variants:catalogVariantsForMask(SUV_MASKS[id])}));
export const SUV_GRAPHIC_PRESETS=[
 ...GRAPHIC_PRESETS.filter(p=>p.id.startsWith('side-')).map(p=>({...p,views:pair('graphics/'+p.id)})),
 {id:'esagoni',label:'Esagoni',views:{front:root+'/graphics/esagoni/front.webp'}},
 {id:'cofano-design',label:'Grafica cofano',views:{front:root+'/graphics/cofano-design/front.webp'}},
];
export function buildSuvGraphic(selection){return buildCityGraphic(selection,SUV_GRAPHIC_PRESETS,'suv');}
export function makeSuvColorLayer(zone,view,variant){
 const mask=SUV_MASKS[zone]?.[view];
 if(!mask||variant?.renderMode!=='mask'||!/^#[0-9a-f]{6}$/i.test(variant.hex))return null;
 const material=getFilmMaterial(variant,view);
 if(material.texture){
   const t=material.texture,ratio=4800/8600;
   material.texture={...t,size:t.size*ratio,...(t.height?{height:t.height*ratio}:{})};
 }
 return {mask,zone,hex:variant.hex,finish:variant.surfaceFinish||variant.finish,source:SUV_REFERENCE[view],mirror:false,material};
}
export function getSuvWrapOverlays(selections={},view){
 const full=selections.full_wrap, layers=[makeSuvColorLayer('full_wrap',view,full)];
 const brushed=full&&getFilmMaterial(full,view).texture?.kind==='brushed';
 for(const z of ['cofano','tetto','specchietti']){
   const accent=makeSuvColorLayer(z,view,selections[z]);
   if(accent)layers.push(accent);
   else if(brushed&&z==='cofano')layers.push(makeSuvColorLayer(z,view,full));
 }
 const graphic=selections.graphics&&buildSuvGraphic(selections.graphics);
 if(graphic){
   const motif=SUV_GRAPHIC_PRESETS.find(p=>p.id===graphic.preset)?.views[view];
   if(motif||graphic.text||graphic.logo)layers.push({type:'city-graphic',vehicle:'suv',graphic,motif,mask:SUV_MASKS.full_wrap[view],source:SUV_REFERENCE[view]});
 }
 return layers.filter(Boolean);
}
export function suvGlassTintTransfer(vlt){
 const tone={5:.15,15:.39,20:.52}[Number(vlt)]??.52;
 return Array.from({length:33},(_,i)=>{const l=i/32;return Math.min(1,.008+tone*l+.12*Math.pow(Math.max(0,(l-.55)/.45),1.75)).toFixed(4)}).join(' ');
}
export function getSuvGlassOverlays(tinting,view){
 const vlt=TINTING_VETRI.find(t=>t.id===tinting?.vetri)?.vlt;
 const lamp=TINTING_FARI.find(t=>t.id===tinting?.fari)?.assetCode;
 return [
 vlt&&{type:'suv-tint',kind:'glass',mask:SUV_MASKS.vetri[view],level:vlt},
 lamp&&{type:'suv-tint',kind:'lamp',mask:SUV_MASKS.fari[view],level:lamp}
 ].filter(Boolean);
}
