import {useEffect,useState} from 'react';
import {RotateCw,Scaling,Crop,Link2,X} from 'lucide-react';
import {graphicItems,updateGraphic} from '../data/graphicCollection';
import {graphicPlacement,withGraphicPlacement} from '../data/graphicPlacement';
import {commercialPlacement} from '../data/commercialGraphicProfiles';
import {GraphicTransformPanel} from './GraphicTransformPanel';
export function GraphicContextToolbar({graphic,selected,vehicle,view,onChange,onRealign}){
 const [open,setOpen]=useState(null),commercial=vehicle.startsWith('commercial');
 const [id,part]=selected?.split('::')||[],item=graphicItems(graphic,commercial).find(i=>i.id===id||i.id==='legacy-'+id);
 useEffect(()=>setOpen(null),[selected,view]);
 if(!item)return null;
 const key=part||item.kind,p=commercial?commercialPlacement(vehicle,item,view,key):graphicPlacement(item,view,key,vehicle),compatible=['motif','image','logo'].includes(item.kind);
 const change=next=>onChange(updateGraphic(graphic,item.id,commercial?{placements:{...item.placements,[view]:{...item.placements?.[view],[key]:next}}}:{layout:withGraphicPlacement(item,view,key,next,vehicle).layout},commercial));
 return <div data-testid="graphic-context" className="absolute bottom-full left-0 right-0 z-30 px-2 pb-2 text-white" onPointerDown={e=>e.stopPropagation()}>
 <div className="relative mx-auto w-fit max-w-full">
 {open&&<div role="group" aria-label="Controlli grafica" className="absolute bottom-full left-1/2 mb-1 w-[min(320px,calc(100vw-24px))] -translate-x-1/2 overflow-auto rounded-xl border border-[#555] bg-[#13131F] p-2 shadow-lg" style={{maxHeight:'min(240px,calc(75vw - 64px),35dvh)'}}>
 <div className="flex items-center justify-between"><button type="button" className="flex min-h-11 items-center gap-1 text-xs text-[#E0B840]" onClick={()=>onRealign(item.id)}><Link2 size={16}/>Riallinea l’altra vista</button><button type="button" aria-label="Chiudi controlli grafica" className="min-h-11 min-w-11" onClick={()=>setOpen(null)}><X size={18}/></button></div>
 {open==='rotation'?<label className="flex min-h-11 items-center gap-2 text-xs">Rotazione<input aria-label="Rotazione" className="min-w-0 flex-1" type="range" min="-180" max="180" value={p.rotation} onChange={e=>change({...p,rotation:Number(e.target.value)})}/><output>{Math.round(p.rotation)}°</output></label>:<GraphicTransformPanel mode={open} position={p} onChange={change}/>}
 <p className="text-[10px] text-[#AAA]">{item.viewSync?.independent!==false?'Viste indipendenti':'Viste sincronizzate'}</p>
 </div>}
 <div className="flex gap-1 rounded-xl bg-[#13131F]/95 p-1 shadow">{[['rotation','Rotazione',RotateCw],...(compatible?[['size','Dimensioni',Scaling],['crop','Ritaglio',Crop]]:[])].map(([key,label,Icon])=><button type="button" key={key} aria-label={'Modifica '+label.toLowerCase()} aria-expanded={open===key} className="flex h-11 min-w-16 items-center justify-center gap-1 rounded-lg border border-[#E0B840]/50 px-2 text-[10px] text-[#E0B840]" onClick={()=>setOpen(open===key?null:key)}><Icon size={16}/>{label}</button>)}</div>
 </div></div>;
}
