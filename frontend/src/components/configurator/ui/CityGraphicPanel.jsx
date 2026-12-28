import {useRef,useState} from 'react';
import {GRAPHIC_PRESETS,DEFAULT_CITY_GRAPHIC,buildCityGraphic} from '../data/cityCarRenderAssets';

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
    throw Error('Logo troppo complesso. Prova con un PNG più semplice.');
  }finally{URL.revokeObjectURL(url);}
}
export function CityGraphicPanel({selection,view,onViewChange,onChange,onRemove}) {
  const inputRef=useRef(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[draftHex,setDraftHex]=useState(DEFAULT_CITY_GRAPHIC.hex);
  const g={...DEFAULT_CITY_GRAPHIC,hex:draftHex,...selection};
  const update=patch=>{if(patch.hex)setDraftHex(patch.hex);const next=buildCityGraphic({...g,...patch});next?onChange(next):onRemove();};
  const preset=GRAPHIC_PRESETS.find(p=>p.id===g.preset);
  const upload=async e=>{
    const file=e.target.files?.[0];e.target.value='';if(!file)return;
    setError('');setBusy(true);
    try{update({logo:await logoPreview(file)});}catch(err){setError(err.message||'Logo non leggibile.');}finally{setBusy(false);}
  };
  return <fieldset disabled={busy} className="min-w-0 space-y-3">
    <label className="block space-y-1 text-xs text-[#AAA]">Grafica
      <select className={field} value={g.preset} onChange={e=>{const p=GRAPHIC_PRESETS.find(v=>v.id===e.target.value);if(p&&!p.views[view])onViewChange(p.views.front?'front':'rear');update({preset:e.target.value});}}>
        <option value="">Nessun motivo</option>
        {GRAPHIC_PRESETS.map(p=><option key={p.id} value={p.id}>{p.label}{p.views.rear?'':' · vista anteriore'}</option>)}
      </select>
    </label>
    {preset&&!preset.views[view]&&<p className="text-xs text-[#AAA]">Questa grafica è disponibile solo nella vista anteriore.</p>}
    <label className="flex items-center justify-between gap-2 text-xs text-[#AAA]">Colore motivo e scritta
      <input type="color" value={g.hex} onChange={e=>update({hex:e.target.value})} className="h-9 w-14 rounded border border-[#444] bg-[#1A1A2E]"/>
    </label>
    <label className="block space-y-1 text-xs text-[#AAA]">Scritta personalizzata
      <input className={field} value={g.text} maxLength={40} onChange={e=>update({text:e.target.value})} placeholder="Es. nome azienda"/>
    </label>
    <div className="rounded-lg border border-dashed border-[#555] p-3 text-sm text-[#AAA]">
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload}/>
      <button type="button" disabled={busy} onClick={()=>inputRef.current?.click()} className="rounded-lg border border-[#E0B840] px-3 py-2 text-xs text-[#E0B840] disabled:opacity-50">{busy?'Caricamento…':g.logo?'Sostituisci logo':'Carica logo'}</button>
      {g.logo&&<div className="mt-2 flex items-center gap-2"><img src={g.logo.data} alt="Logo caricato" className="h-10 w-14 object-contain"/><span className="min-w-0 flex-1 truncate text-xs">{g.logo.name}</span><button type="button" onClick={()=>update({logo:null})} className="text-xs text-[#E0B840]">Rimuovi</button></div>}
      <p className="mt-2 text-[10px]">PNG, JPEG o WebP. È inviata una miniatura per il preventivo, non il file di stampa.</p>
      {error&&<p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
    </div>
    {(g.text||g.logo)&&<div className="space-y-2">
      {[[ 'positionX','Posizione orizzontale',-850,850,25],['positionY','Posizione verticale',-350,350,10],['scale','Dimensione',.4,1.6,.05]].map(([key,label,min,max,step])=>
        <label key={key} className="block text-xs text-[#AAA]">{label}<input type="range" min={min} max={max} step={step} value={g[key]} onChange={e=>update({[key]:Number(e.target.value)})} className="block w-full accent-[#E0B840]"/></label>)}
    </div>}
    {selection&&<button type="button" onClick={onRemove} className="text-xs text-[#E0B840]">Rimuovi tutte le grafiche</button>}
  </fieldset>;
}
