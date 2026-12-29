// Reusable, unprojected artwork from the installer’s Illustrator library.
// Each transparent decal is transformed at render time and clipped to the
// current vehicle’s painted-body mask, never to another vehicle’s silhouette.
const root='/assets/vehicles/shared/graphics';
const motif=(id,label,pixels,span,surface='side',mirror=true)=>({
 id,label,aspect:pixels[0]/pixels[1],span,surface,mirror,
 views:{front:root+'/'+id+'.webp',rear:root+'/'+id+'.webp'},
});
export const MOTIF_PRESETS=[
 motif('side-1','Motivo 1',[1739,119],2550),
 motif('side-2','Motivo 2',[1800,107],2550),
 motif('side-3','Motivo 3',[1800,100],2550),
 motif('side-4','Motivo 4',[1800,101],2550),
 motif('side-5','Motivo 5',[1800,124],2550),
 motif('side-6','Motivo 6',[1800,207],2550),
 motif('esagoni','Esagoni',[1800,584],2050,'side-high'),
 motif('graffi','Graffi',[1183,768],680,'fender'),
 motif('montagne','Montagne',[1800,263],2700,'side'),
 motif('pneumatico','Battistrada',[1096,1800],750,'hood',false),
 motif('stella','Stella',[682,662],850,'hood',false),
 motif('striscia-singola','Striscia sottile e larga',[350,51],1800,'hood-stripe',false),
 motif('striscia-doppia','Striscia centrale bordata',[514,79],1800,'hood-stripe',false),
 motif('doppia-striscia-lato','Doppia striscia',[1600,190],2250,'hood-stripe',false),
 motif('abarth','Striscia Abarth',[552,28],2550),
 motif('scacchi','Scacchi',[343,23],2550),
];
export const canonicalMotifId=id=>id==='cofano-design'?'striscia-doppia':id;
export const getMotif=id=>MOTIF_PRESETS.find(p=>p.id===canonicalMotifId(id));
export function motifBounds(preset){
 const width=preset.span,height=width/preset.aspect;
 return {x:-width/2,y:-height/2,width,height};
}
export function defaultMotifPlacement(id,view,vehicle='city_car'){
 const preset=getMotif(id),suv=vehicle==='suv',front=view==='front';
 if(vehicle==='minibus'){
   let pos={x:front?3150:3000,y:front?1680:1770},rotation=0;
   if(preset?.surface==='side-high')pos={x:front?3150:3000,y:front?1430:1540};
   if(preset?.surface==='fender')pos=front?{x:2100,y:1510}:{x:3900,y:1480};
   if(preset?.surface==='hood'||preset?.surface==='hood-stripe'){pos=front?{x:1280,y:1500}:{x:1220,y:1490};if(front&&preset.surface==='hood-stripe')rotation=90;}
   return {...pos,scale:1,rotation};
 }
 if(vehicle==='station_wagon'){
   const side={x:front?3550:3650,y:front?2740:2670};
   let pos=side,rotation=0;
   if(preset?.surface==='side-high')pos={x:front?3780:3510,y:front?2440:2380};
   if(preset?.surface==='fender')pos=front?{x:2810,y:2390}:{x:4450,y:2210};
   if(preset?.surface==='hood'||preset?.surface==='hood-stripe'){pos=front?{x:1900,y:2310}:{x:3650,y:2420};if(front&&preset.surface==='hood-stripe')rotation=90;}
   return {...pos,scale:1,rotation};
 }
 const side=suv?{x:front?3770:3730,y:front?2560:2540}:{x:front?5600:5550,y:front?3260:3240};
 if(!preset)return {...side,scale:1,rotation:0};
 let pos=side,rotation=0;
 if(preset.surface==='side-high') pos=suv?{x:front?3920:3670,y:front?2350:2310}:{x:front?6050:5280,y:front?2850:2790};
 if(preset.surface==='fender') pos=front?(suv?{x:2850,y:2330}:{x:3940,y:2760}):(suv?{x:4500,y:2320}:{x:7080,y:2690});
 if(preset.surface==='hood'||preset.surface==='hood-stripe'){
   pos=front?(suv?{x:2050,y:2180}:{x:2820,y:2510}):(suv?{x:3700,y:2310}:{x:5550,y:2850});
   if(front&&preset.surface==='hood-stripe') rotation=90;
 }
 return {...pos,scale:1,rotation};
}
export function withoutMotifPlacement(graphic,view){
 const layout={...graphic.layout};
 for(const v of view?[view]:['front','rear']){
   const rest={...layout[v]};delete rest.motif;layout[v]=rest;
 }
 return {...graphic,layout};
}
