import {graphicPlacement,withGraphicPlacement} from '../data/graphicPlacement';
import {withoutMotifPlacement} from '../data/graphicMotifs';
import {useRef,useState} from 'react';
import {DEFAULT_CITY_GRAPHIC} from '../data/cityCarRenderAssets';
import {graphicPresetsForVehicle,buildVehicleGraphic} from '../data/vehicleRenderProfiles';

const field='w-full rounded-lg border border-[#444] bg-[#1A1A2E] p-2 text-sm text-white';
const accepted=['image/png','image/jpeg','image/webp'];
// Normalize all logos into a bounded raster preview. Never embed raw SVG/HTML.
async function logoPreview(file) {
  if(!accepted.includes(file.type)||file.size>10*1024*1024)throw Error('Scegli un PNG, JPEG o WebP fino a 10 MB.');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>32000000)throw Error('Immagine troppo grande.');
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    for(const max of [512,384,256]){
      const ratio=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
      canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL('image/png');
      if(data.length<=160000)return {name:file.name.slice(0,100),data};
    }
    throw Error('Immagine troppo complessa. Prova con un file più piccolo.');
  }finally{URL.revokeObjectURL(url);}
}
export function CityGraphicPanel({selection,view,onChange,onRemove,vehicle='city_car',selectedItem,onSelectItem}) {
  const GRAPHIC_PRESETS=graphicPresetsForVehicle(vehicle);
  const inputRef=useRef(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[draftHex,setDraftHex]=useState(DEFAULT_CITY_GRAPHIC.hex);
  const g={...DEFAULT_CITY_GRAPHIC,hex:draftHex,...selection};
  const update=patch=>{if(patch.hex)setDraftHex(patch.hex);const next=buildVehicleGraphic(vehicle,{...g,...patch});next?onChange(next):onRemove();};
  const preset=GRAPHIC_PRESETS.find(p=>p.id===g.preset);
  const items=[preset?.views[view]?{id:'motif',label:'Motivo'}:null,g.text?.trim()?{id:'text',label:'Scritta'}:null,g.logo?.data?{id:'image',label:'Immagine'}:null].filter(Boolean);
  const active=items.find(item=>item.id===selectedItem)||items[0];
  const position=active?graphicPlacement(g,view,active.id,vehicle):{};
  const angle=position.rotation??0;
  const flip=axis=>{if(active)update({layout:withGraphicPlacement(g,view,active.id,{...position,[axis]:!position[axis]},vehicle).layout});};
  const rotate=rotation=>{
    if(!active)return;
    const next=withGraphicPlacement(g,view,active.id,{...graphicPlacement(g,view,active.id,vehicle),rotation},vehicle);
    update({layout:next.layout});
  };
  const nudge='flex h-11 min-w-11 items-center justify-center rounded-lg border border-[#444] bg-[#1A1A2E] text-sm font-medium text-white hover:border-[#E0B840] focus-visible:outline focus-visible:outline-[#E0B840]';
  const upload=async e=>{
    const file=e.target.files?.[0];e.target.value='';if(!file)return;
    setError('');setBusy(true);
    try{update({logo:await logoPreview(file)});}catch(err){setError(err.message||'Immagine non leggibile.');}finally{setBusy(false);}
  };
  return <fieldset disabled={busy} className="min-w-0 space-y-3">
    <label className="block space-y-1 text-xs text-[#AAA]">Grafica
      <select className={field} value={g.preset} onChange={e=>update({preset:e.target.value,layout:withoutMotifPlacement(g).layout})}>
        <option value="">Nessun motivo</option>
        {GRAPHIC_PRESETS.map(p=><option key={p.id} value={p.id}>{p.label}{p.views.rear?'':' · vista anteriore'}</option>)}
      </select>
    </label>
    {preset&&<button type="button" onClick={()=>update({layout:withoutMotifPlacement(g,view).layout})} className="text-xs text-[#E0B840]">Ripristina posizione motivo</button>}
    <label className="flex items-center justify-between gap-2 text-xs text-[#AAA]">Colore motivo e scritta
      <input type="color" value={g.hex} onChange={e=>update({hex:e.target.value})} className="h-9 w-14 rounded border border-[#444] bg-[#1A1A2E]"/>
    </label>
    <label className="block space-y-1 text-xs text-[#AAA]">Scritta personalizzata
      <input className={field} value={g.text} maxLength={40} onChange={e=>update({text:e.target.value})} placeholder="Es. nome azienda"/>
    </label>
    <div className="rounded-lg border border-dashed border-[#555] p-3 text-sm text-[#AAA]">
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload}/>
      <button type="button" disabled={busy} onClick={()=>inputRef.current?.click()} className="rounded-lg border border-[#E0B840] px-3 py-2 text-xs text-[#E0B840] disabled:opacity-50">{busy?'Caricamento…':g.logo?'Sostituisci immagine':'Carica immagine o logo'}</button>
      {g.logo&&<div className="mt-2 flex items-center gap-2"><img src={g.logo.data} alt="Immagine caricata" className="h-10 w-14 object-contain"/><span className="min-w-0 flex-1 truncate text-xs">{g.logo.name}</span><button type="button" onClick={()=>update({logo:null})} className="text-xs text-[#E0B840]">Rimuovi</button></div>}
      <p className="mt-2 text-[10px]">PNG, JPEG o WebP. È inviata una miniatura per il preventivo, non il file di stampa.</p>
      {error&&<p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
    </div>
    {active&&<div className="space-y-2 rounded-lg border border-[#333344] p-2.5">
      <div className="flex items-center justify-between gap-2 text-xs text-[#AAA]">
        <span>Inclinazione</span>
        {items.length>1?<select aria-label="Elemento da trasformare" value={active.id} onChange={e=>onSelectItem?.(e.target.value)} className="min-w-0 rounded border border-[#444] bg-[#1A1A2E] px-2 py-1.5 text-white">{items.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select>:<span>{active.label}</span>}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" className={nudge} aria-label="Ruota a sinistra di un grado" onClick={()=>rotate(angle-1)}>−1°</button>
        <output aria-label="Angolo della grafica" className="flex-1 text-center text-sm font-semibold tabular-nums text-[#E0B840]">{angle}°</output>
        <button type="button" className={nudge} aria-label="Ruota a destra di un grado" onClick={()=>rotate(angle+1)}>+1°</button>
        <button type="button" className={nudge+' px-2'} aria-label="Azzera inclinazione" onClick={()=>rotate(0)}>0°</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={nudge+' px-2 '+(position.flipX?'!border-[#E0B840] !text-[#E0B840]':'')} aria-pressed={!!position.flipX} onClick={()=>flip('flipX')}>↔ Specchia orizz.</button>
        <button type="button" className={nudge+' px-2 '+(position.flipY?'!border-[#E0B840] !text-[#E0B840]':'')} aria-pressed={!!position.flipY} onClick={()=>flip('flipY')}>↕ Specchia vert.</button>
      </div>
    </div>}
    {(preset||g.text||g.logo)&&<p className="text-xs leading-relaxed text-[#AAA]">Tocca o clicca sul motivo, sulla scritta o sull’immagine nell’anteprima. Trascina per spostare; usa gli angoli dorati per ridimensionare e trascina la maniglia dorata di rotazione a sinistra o a destra per inclinare, oppure usa i pulsanti ±1°. Puoi regolare ogni vista separatamente.</p>}
    {selection&&<button type="button" onClick={onRemove} className="text-xs text-[#E0B840]">Rimuovi tutte le grafiche</button>}
  </fieldset>;
}
