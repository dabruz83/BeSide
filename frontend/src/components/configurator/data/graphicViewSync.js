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
   if(commercial)result.placements={...item.placements,[other]:{...item.placements?.[other],...item.placements?.[view]}};
   else {
    const kind=item.kind,p=graphicPlacement(item,view,kind,vehicle),seed={...item,layout:undefined},a=graphicPlacement(seed,view,kind,vehicle),b=graphicPlacement(seed,other,kind,vehicle);
    const [aa,ab,ac,ad]=graphicPlane(view,a,vehicle,kind).matrix,[ba,bb,bc,bd]=graphicPlane(other,b,vehicle,kind).matrix,det=aa*ad-ab*ac;
    const dx=p.x-a.x,dy=p.y-a.y,lx=(ad*dx-ac*dy)/det,ly=(-ab*dx+aa*dy)/det;
    result.layout={...item.layout,[other]:{...item.layout?.[other],[kind]:{...p,x:b.x+ba*lx+bc*ly,y:b.y+bb*lx+bd*ly}}};
   }
  }
  return result;
 }),next);
}
