import {useRef,useState,useEffect} from 'react';
import {graphicItems,graphicCollection,updateGraphic,reorderGraphic,newGraphicId,MAX_GRAPHICS} from '../data/graphicCollection';
import {graphicPresetsForVehicle} from '../data/vehicleRenderProfiles';
import {graphicPlacement,withGraphicPlacement} from '../data/graphicPlacement';
import {commercialPlacement,COMMERCIAL_GRAPHIC_PROFILES} from '../data/commercialGraphicProfiles';
import {logoPreview} from './CityGraphicPanel';
import {GraphicColorPicker} from './GraphicColorPicker';
import {GraphicTransformPanel} from './GraphicTransformPanel';
const field='w-full min-h-11 rounded-lg border border-[#555] bg-[#1A1A2E] p-2 text-sm text-white';
const layouts=[['diagonal','Diagonale'],['lower','Fascia inferiore'],['wave','Onda'],['geo','Geometrica'],['half','Half wrap']];
const contacts=[['phone','Telefono'],['email','Email'],['website','Sito web'],['address','Indirizzo']];
export function GraphicCollectionPanel({selection,view,onChange,onRemove,vehicle,selectedItem,onSelectItem,initialKind='motif'}){
 const commercial=vehicle.startsWith('commercial'),items=graphicItems(selection,commercial),active=items.find(i=>i.id===selectedItem?.split('::')[0]||i.id==='legacy-'+selectedItem);
 const [kind,setKind]=useState(initialKind),[error,setError]=useState(''),[busy,setBusy]=useState(false),file=useRef(null);
 useEffect(()=>setKind(initialKind),[initialKind]);
 const presets=graphicPresetsForVehicle(vehicle),types=commercial?[['motif','Motivo'],['logo','Logo'],['company','Nome azienda'],['activity','Slogan'],['contacts','Contatti']]:[['motif','Motivo'],['text','Testo'],['image','Logo / immagine']];
 const emit=next=>next.items.length?onChange(next):onRemove();
 const patch=data=>active&&emit(updateGraphic(selection,active.id,data,commercial));
 const add=(extra={})=>{
  if(items.length>=MAX_GRAPHICS)return;
  const item={id:newGraphicId(),kind,hex:'#151515',...(commercial?{primary:'#173C65',secondary:'#ED8B35',ink:'#253746'}:{}),
   ...(kind==='motif'?(commercial?{layout:'geo',rearMode:'auto'}:{preset:presets[0].id}):{}),
   ...(kind==='text'?{text:'Testo'}:kind==='company'?{company:'Nome azienda'}:kind==='activity'?{activity:'Slogan'}:kind==='contacts'?{phone:'Telefono',icons:true}:{}),...extra};
  emit(graphicCollection([...items,item],selection));onSelectItem?.(item.id);
 };
 const upload=async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;setBusy(true);setError('');try{const logo=await logoPreview(f);const data={logo:commercial?logo.data:logo};if(active&&active.kind===kind)patch(data);else add(data);}catch(e){setError(e.message);}finally{setBusy(false);}};
 const part=selectedItem?.split('::')[1]||active?.kind;
 const p=active?(commercial?commercialPlacement(vehicle,active,view,part):graphicPlacement(active,view,active.kind,vehicle)):null;
 const rearMode=mode=>{
  const patchData={rearMode:mode,rearMotif:mode==='manual'};
  if(mode==='manual'&&(active.rearMode||'auto')!=='manual')Object.assign(patchData,{rearLayout:'continuation',rearSnapshot:{layout:active.layout,pos:commercialPlacement(vehicle,active,'rear','motif')},placements:{...active.placements,rear:{...active.placements?.rear,rearMotif:{x:0,y:0,scale:1,rotation:0}}}});
  patch(patchData);onSelectItem?.(active.id+(mode==='manual'?'::rearMotif':''));
 };
 const transform=next=>patch(commercial?{placements:{...active.placements,[view]:{...active.placements?.[view],[part]:next}}}:{layout:withGraphicPlacement(active,view,active.kind,next,vehicle).layout});
 return <fieldset disabled={busy} className="min-w-0 space-y-3 text-white">
 <div className="flex gap-2"><select aria-label="Tipo di grafica da aggiungere" className={field+' min-w-0 flex-1'} value={kind} onChange={e=>setKind(e.target.value)}>{types.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select><button type="button" className="shrink-0 rounded-lg border border-[#E0B840] px-2 text-sm text-[#E0B840] disabled:opacity-40" disabled={items.length>=MAX_GRAPHICS} onClick={()=>['image','logo'].includes(kind)?file.current.click():add()}>+ Aggiungi grafica</button></div>
 <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload}/>
 {error&&<p role="alert" className="text-xs text-red-300">{error}</p>}
 <ol aria-label="Grafiche applicate" className="space-y-1">{items.map((item,index)=><li key={item.id} className="flex min-w-0 items-center gap-1"><button type="button" aria-pressed={active?.id===item.id} className={'min-h-11 min-w-0 flex-1 truncate rounded border px-2 text-left text-xs '+(active?.id===item.id?'border-[#E0B840] text-[#E0B840]':'border-[#555]')} onClick={()=>{if(!Array.isArray(selection?.items))emit(graphicCollection(items,selection));onSelectItem?.(item.id);}}>{index+1}. {item.text||item.company||item.activity||presets.find(p=>p.id===item.preset)?.label||layouts.find(([k])=>k===item.layout)?.[1]||types.find(([k])=>k===item.kind)?.[1]||item.kind}</button><button type="button" aria-label={'Abbassa livello '+(index+1)} disabled={index===0} className="min-h-11 min-w-9 rounded border disabled:opacity-30" onClick={()=>emit(reorderGraphic(selection,item.id,-1,commercial))}>↓</button><button type="button" aria-label={'Alza livello '+(index+1)} disabled={index===items.length-1} className="min-h-11 min-w-9 rounded border disabled:opacity-30" onClick={()=>emit(reorderGraphic(selection,item.id,1,commercial))}>↑</button><button type="button" aria-label={'Elimina grafica '+(index+1)} className="min-h-11 min-w-9 rounded border" onClick={()=>{emit(graphicCollection(items.filter(i=>i.id!==item.id),selection));if(active?.id===item.id)onSelectItem?.(null);}}>×</button></li>)}</ol>
 {!active&&items.length>0&&<p className="text-xs text-[#AAA]">Seleziona una grafica sul veicolo o nell’elenco.</p>}
 {active&&<>
 {active.kind==='motif'&&<label className="block text-xs">{part==='rearMotif'?'Motivo posteriore':'Motivo'}<select aria-label={part==='rearMotif'?'Motivo posteriore':'Motivo'} className={field} value={commercial?(part==='rearMotif'?active.rearLayout:active.layout):active.preset} onChange={e=>patch(commercial?(part==='rearMotif'?{rearLayout:e.target.value,placements:{...active.placements,rear:{...active.placements?.rear,rearMotif:{x:0,y:0,scale:e.target.value==='continuation'?1:COMMERCIAL_GRAPHIC_PROFILES[vehicle].tailScale,rotation:0}}}}:{layout:e.target.value}):{preset:e.target.value})}>{(commercial?(part==='rearMotif'?[['continuation','Continuità iniziale'],...layouts]:layouts):presets.map(p=>[p.id,p.label])).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>}
 {commercial?<div className="grid grid-cols-1 gap-2">{(active.kind==='motif'?[['primary','Principale','#173C65'],['secondary','Secondario','#ED8B35']]:[['ink','Colore elemento','#253746']]).map(([k,label,fallback])=><GraphicColorPicker key={active.id+k} value={active[k]||fallback} label={label} onChange={c=>patch({[k]:c,...(active.kind==='logo'?{colorize:true}:{})})}/>)}</div>:<GraphicColorPicker key={active.id} value={active.hex||'#151515'} onChange={hex=>patch({hex,...(active.kind==='image'?{colorize:true}:{})})}/>}
 {['text','company','activity'].includes(active.kind)&&<input aria-label="Testo della grafica" className={field} maxLength={commercial?100:40} value={active[active.kind]||''} onChange={e=>patch({[active.kind]:e.target.value})}/>}
 {['image','logo'].includes(active.kind)&&<button type="button" className={field} onClick={()=>{setKind(active.kind);file.current.click();}}>Sostituisci immagine</button>}
 {active.kind==='contacts'&&<>{contacts.map(([k,label])=><label key={k} className="block text-xs">{label}<input className={field} maxLength={100} value={active[k]||''} onChange={e=>patch({[k]:e.target.value})}/></label>)}<label className="flex min-h-11 items-center gap-2 text-xs"><input type="checkbox" checked={active.icons!==false} onChange={e=>patch({icons:e.target.checked})}/>Icone lineari</label><label className="flex min-h-11 items-center gap-2 text-xs"><input type="checkbox" checked={!!active.rearContacts} onChange={e=>patch({rearContacts:e.target.checked})}/>Contatti anche sul posteriore</label></>}
 {commercial&&active.kind==='motif'&&view==='rear'&&<label className="block text-xs">Posteriore<select aria-label="Modalità grafica posteriore" className={field} value={active.rearMode||'auto'} onChange={e=>rearMode(e.target.value)}><option value="auto">Continuità automatica</option><option value="manual">Indipendente</option><option value="none">Originale</option></select>{active.rearMode==='manual'&&<div className="flex gap-2"><button type="button" className={field} onClick={()=>onSelectItem?.(active.id)}>Modifica fiancata</button><button type="button" className={field} onClick={()=>onSelectItem?.(active.id+'::rearMotif')}>Modifica posteriore</button></div>}</label>}
 <div className="flex min-h-11 items-center gap-2 text-xs"><label className="flex min-w-0 flex-1 items-center gap-2">Rotazione<input aria-label="Rotazione" type="range" min="-180" max="180" value={p.rotation} className="min-w-0 flex-1" onChange={e=>transform({...p,rotation:Number(e.target.value)})}/></label><output>{Math.round(p.rotation)}°</output></div>
 <GraphicTransformPanel position={p} onChange={transform}/>
 </>}
 <p className="text-xs text-[#AAA]">Trascina con un dito; due dita per scala proporzionale e rotazione. Ogni vista conserva le proprie regolazioni. Massimo {MAX_GRAPHICS} elementi.</p>
 {items.length>0&&<button type="button" className="min-h-11 text-xs text-[#E0B840]" onClick={()=>{onRemove();onSelectItem?.(null);}}>Rimuovi tutte le grafiche</button>}
 </fieldset>;
}
