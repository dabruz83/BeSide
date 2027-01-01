import {boundedTransform} from '../data/graphicCollection';
export function GraphicTransformPanel({position={},onChange}){
 const p={...position,...boundedTransform(position)};
 const resize=(axis,value)=>{if(!p.lockAspect){onChange({...p,[axis]:value});return;}const ratio=Math.max(.2/Math.min(p.scaleX,p.scaleY),Math.min(5/Math.max(p.scaleX,p.scaleY),value/p[axis]));onChange({...p,scaleX:p.scaleX*ratio,scaleY:p.scaleY*ratio});};
 return <fieldset className="min-w-0 space-y-2 rounded-lg border border-current/25 p-2 text-xs">
 <legend>Dimensioni e ritaglio</legend><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={p.lockAspect} onChange={e=>onChange({...p,lockAspect:e.target.checked})}/>Blocca proporzioni</label>
 {['scaleX','scaleY'].map((axis,i)=><label key={axis} className="flex min-h-11 items-center gap-2">{i?'Altezza':'Larghezza'}<input aria-label={i?'Altezza':'Larghezza'} type="range" min="20" max="500" value={Math.round(p[axis]*100)} onChange={e=>resize(axis,Number(e.target.value)/100)} className="min-w-0 flex-1"/><output className="w-10">{Math.round(p[axis]*100)}%</output></label>)}
 <details><summary className="min-h-11 cursor-pointer py-3">Ritaglio non distruttivo</summary>{[['left','Sinistra'],['right','Destra'],['top','Alto'],['bottom','Basso']].map(([key,label])=><label key={key} className="flex min-h-11 items-center gap-2">{label}<input aria-label={label} type="range" min="0" max={Math.floor((.95-p.crop[{left:'right',right:'left',top:'bottom',bottom:'top'}[key]])*100)} value={Math.round(p.crop[key]*100)} onChange={e=>onChange({...p,crop:{...p.crop,[key]:Number(e.target.value)/100}})} className="min-w-0 flex-1"/><output className="w-10">{Math.round(p.crop[key]*100)}%</output></label>)}<button type="button" className="min-h-11 rounded border px-2" onClick={()=>onChange({...p,crop:{}})}>Ripristina ritaglio</button></details>
 </fieldset>;
}
