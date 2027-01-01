import {mapBodySurface} from './bodySurfaceMapping';
import {commercialPlacement,COMMERCIAL_GRAPHIC_PROFILES,commercialPlane} from './commercialGraphicProfiles';
import {graphicItems,graphicCollection} from './graphicCollection';
import {graphicPlacement,graphicPlane} from './graphicPlacement';
const styles=['hex','primary','secondary','ink','colorize'];
export const graphicForView=(item,view)=>({...item,...item.viewStyle?.[view]});
// Existing saved views stay independent until explicitly realigned. New layers
// follow their originating view until the opposite view is edited by the user.
export function syncGraphicViews(next,previous,view,vehicle,realignId){
 if(!next)return next;
 const commercial=vehicle.startsWith('commercial'),old=graphicItems(previous,commercial),other=view==='front'?'rear':'front';
 return graphicCollection(graphicItems(next,commercial).map(item=>{
  const before=old.find(i=>i.id===item.id),field=commercial?'placements':'layout';
  const changed=JSON.stringify(item[field]?.[view])!==JSON.stringify(before?.[field]?.[view])||styles.some(k=>item[k]!==before?.[k])||JSON.stringify(item.viewStyle?.[view])!==JSON.stringify(before?.viewStyle?.[view]);
  let sync=item.viewSync||{source:view,independent:!!before};
  if(realignId===item.id)sync={source:view,independent:false};
  else if(changed&&sync.source!==view)sync={...sync,independent:true};
  const style={...item.viewStyle};
  for(const v of ['front','rear'])style[v]={...Object.fromEntries(styles.filter(k=>before?.[k]!==undefined).map(k=>[k,before[k]])),...style[v]};
  for(const k of styles)if(item.viewStyle?.[view]?.[k]!==before?.viewStyle?.[view]?.[k])style[view][k]=item.viewStyle?.[view]?.[k];else if(item[k]!==before?.[k]||!before)style[view][k]=item[k];
  for(const v of ['front','rear'])for(const k of Object.keys(style[v]))if(style[v][k]===undefined)delete style[v][k];
  let result={...item,viewSync:sync,viewStyle:style};
  if(!sync.independent&&(sync.source===view||realignId===item.id)){
   style[other]={...style[view]};
   if(commercial){
    const profile=COMMERCIAL_GRAPHIC_PROFILES[vehicle],positions={...item.placements?.[other]};
    for(const key of [item.kind]){
     const origin=profile[view][key],target=profile[other][key];if(!origin||!target)continue;
     const p=commercialPlacement(vehicle,item,view,key),mapped=mapBodySurface(vehicle,view,{...p,x:origin[0]+p.x,y:origin[1]+p.y},commercialPlane(p,origin[2]));
     positions[key]={...mapped,x:mapped.x-target[0],y:mapped.y-target[1]};
    }
    result.placements={...item.placements,[other]:positions};
   }else{
    const kind=item.kind,p=graphicPlacement(item,view,kind,vehicle),plane=graphicPlane(view,p,vehicle,kind);
    // Do not reinterpret a hood, roof or tailgate position as opposite doors.
    if(plane.name==='fiancata')result.layout={...item.layout,[other]:{...item.layout?.[other],[kind]:mapBodySurface(vehicle,view,p,plane.matrix)}};
   }
  }
  return result;
 }),next);
}
