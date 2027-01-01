import {useEffect,useState} from 'react';
import {RotateCw,Scaling,Crop,Link2,X} from 'lucide-react';
import {graphicItems,updateGraphic} from '../data/graphicCollection';
import {graphicPlacement,withGraphicPlacement} from '../data/graphicPlacement';
import {commercialPlacement} from '../data/commercialGraphicProfiles';
import {GraphicTransformPanel} from './GraphicTransformPanel';
export function GraphicContextToolbar({graphic,selected,vehicle,view,onChange,onRealign,onDeselect}){
 const [open,setOpen]=useState(null),commercial=vehicle.startsWith('commercial');
 const [id,part]=selected?.split('::')||[],item=graphicItems(graphic,commercial).find(i=>i.id===id||i.id==='legacy-'+id);
 useEffect(()=>setOpen(null),[selected,view]);
 useEffect(()=>{
  if(!selected)return;
  const outside=e=>{if(e.target.closest('[data-art-owner],[data-art-core],[data-art-padding],[data-testid="graphic-context"],[data-testid="preview-toolbar"],[data-testid="fullscreen-toolbar"],.wrap-layout aside'))return;onDeselect?.();};
  document.addEventListener('pointerdown',outside);
  return()=>document.removeEventListener('pointerdown',outside);
 },[selected,onDeselect]);
 if(!item)return null;
 const key=part||item.kind,p=commercial?commercialPlacement(vehicle,item,view,key):graphicPlacement(item,view,key,vehicle),compatible=['motif','image','logo'].includes(item.kind);
 const change=next=>onChange(updateGraphic(graphic,item.id,commercial?{placements:{...item.placements,[view]:{...item.placements?.[view],[key]:next}}}:{layout:withGraphicPlacement(item,view,key,next,vehicle).layout},commercial));
 return <div data-testid="graphic-context" className="relative z-30 border-t border-current/20 p-1" onPointerDown={e=>e.stopPropagation()}>
 <style>{`.wrap-layout:has([data-context-panel]) > aside{display:none}.wrap-layout:has([data-context-panel]) .wrap-preview-image{max-height:38dvh} @media(orientation:landscape){.wrap-layout:has([data-context-panel]) .wrap-preview-image{max-height:32dvh}}`}</style>
 <div className="flex w-full flex-col">
 {open&&<div data-context-panel role="group" aria-label="Controlli grafica" className="order-2 mt-1 w-full overflow-auto rounded-lg border border-current/25 bg-[#13131F] p-2 text-white" style={{maxHeight:'30dvh'}} >
 <div className="flex items-center justify-between"><button type="button" className="flex min-h-11 items-center gap-1 text-xs text-[#E0B840]" onClick={()=>onRealign(item.id)}><Link2 size={16}/>Riallinea l’altra vista</button><button type="button" aria-label="Chiudi controlli grafica" className="min-h-11 min-w-11" onClick={()=>setOpen(null)}><X size={18}/></button></div>
 {open==='rotation'?<label className="flex min-h-11 items-center gap-2 text-xs">Rotazione<input aria-label="Rotazione" className="min-w-0 flex-1" type="range" min="-180" max="180" value={p.rotation} onChange={e=>change({...p,rotation:Number(e.target.value)})}/><output>{Math.round(p.rotation)}°</output></label>:<GraphicTransformPanel mode={open} position={p} onChange={change}/>}
 <p className="text-[10px] text-[#AAA]">{item.viewSync?.independent!==false?'Viste indipendenti':'Viste sincronizzate'}</p>
 </div>}
 <div className="grid grid-cols-3 gap-1">{[['rotation','Rotazione',RotateCw],...(compatible?[['size','Dimensioni',Scaling],['crop','Ritaglio',Crop]]:[])].map(([key,label,Icon])=><button type="button" key={key} aria-label={'Modifica '+label.toLowerCase()} aria-expanded={open===key} className="flex h-11 min-w-0 items-center justify-center gap-1 rounded-lg border border-current/25 bg-transparent px-1 text-[10px]" onClick={()=>setOpen(open===key?null:key)}><Icon size={16}/>{label}</button>)}</div>
 </div></div>;
}
