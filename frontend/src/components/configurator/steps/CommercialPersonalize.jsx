import {useState} from 'react';
import {COMMERCIAL_COLORS, commercialFinalAssets, commercialOverlays} from '../data/commercialAssets';
import {FILM_LIST} from '../data/films';
import {VehiclePreview} from '../preview/VehiclePreview';
import {BeforeAfterSlider} from '../preview/BeforeAfterSlider';

export function CommercialPersonalize({vehicle,assets,baseColor,view,onViewChange,selections,onSelect,onReset,onResetAll}){
  const [finish,setFinish]=useState(selections.full_wrap?.finish||'lucida');
  const [compare,setCompare]=useState(false);
  const wrap=selections.full_wrap;
  const finalAssets=commercialFinalAssets(vehicle,baseColor,selections);
  const overlays=commercialOverlays(vehicle,view,selections);
  const after=<VehiclePreview vehicleType={vehicle} view={view} assets={finalAssets} overlays={overlays}/>;
  const before=<VehiclePreview vehicleType={vehicle} view={view} assets={assets}/>;
  const choose=(color,assetColor=null)=>onSelect('full_wrap',{id:color.id,label:color.label,hex:color.hex,finish,assetColor});
  return <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
    <section className="min-w-0 overflow-hidden rounded-xl border border-[#D9D9D9] bg-white">
      <div className="relative aspect-[16/10]">{compare&&wrap?<BeforeAfterSlider before={before} after={after}/>:after}</div>
      <div className="flex flex-wrap gap-2 border-t p-3 text-xs text-[#333]">
        {['front','rear'].map(v=><button type="button" key={v} onClick={()=>onViewChange(v)} className={`rounded-lg px-3 py-2 ${view===v?'bg-[#E0B840]':'bg-[#F3F3F3]'}`}>{v==='front'?'Anteriore':'Posteriore'}</button>)}
        {wrap&&<button type="button" onClick={()=>setCompare(v=>!v)} className="rounded-lg border px-3 py-2">{compare?'Chiudi confronto':'Prima / Dopo'}</button>}
        <button type="button" onClick={()=>{onResetAll();setCompare(false);}} className="ml-auto rounded-lg border px-3 py-2">Ripristina</button>
      </div>
    </section>
    <aside className="space-y-4 rounded-xl border border-[#2A2A3E] bg-[#13131F] p-4 text-white">
      <h2 className="text-xl font-semibold">Personalizza il veicolo commerciale</h2>
      <section className="space-y-3">
        <div className="flex justify-between"><h3 className="font-semibold">Full wrap</h3>{wrap&&<button type="button" onClick={()=>onReset('full_wrap')} className="text-xs text-[#E0B840]">Rimuovi</button>}</div>
        <label className="block text-xs text-[#AAA]">Finitura
          <select className="mt-1 w-full rounded-lg border border-[#444] bg-[#1A1A2E] p-2 text-white" value={finish} onChange={e=>{setFinish(e.target.value);if(wrap)onSelect('full_wrap',{...wrap,finish:e.target.value});}}>
            {FILM_LIST.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-5 gap-2">
          {COMMERCIAL_COLORS.map(c=><button key={c.id} type="button" onClick={()=>choose(c,c.id)} aria-pressed={wrap?.assetColor===c.id} className={`rounded-lg p-1 text-center text-xs ${wrap?.assetColor===c.id?'ring-2 ring-[#E0B840]':''}`}><span className="mx-auto block h-8 w-8 rounded-full border border-white/40" style={{background:c.hex}}/>{c.label}</button>)}
        </div>
        <label className="flex items-center justify-between gap-2 text-xs text-[#AAA]">Altro colore indicativo
          <input type="color" value={wrap?.hex||'#2763AE'} onChange={e=>choose({id:'custom',label:e.target.value,hex:e.target.value})} aria-label="Colore personalizzato"/>
        </label>
        <p className="text-xs text-[#AAA]">Campioni illustrativi, non codici certificati del produttore. Riflessi speciali e texture non ancora simulati.{vehicle==='commercial_flatbed'?' Il colore interessa la cabina, non il cassone.':''}</p>
      </section>
      <section className="space-y-2 border-t border-[#2A2A3E] pt-3">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(selections.graphics)} onChange={e=>e.target.checked?onSelect('graphics',{id:'graphics',label:'Grafica personalizzata',notes:''}):onReset('graphics')}/>Grafica aziendale personalizzata</label>
        {selections.graphics&&<><textarea aria-label="Descrizione grafica" maxLength={500} rows={3} value={selections.graphics.notes||''} onChange={e=>onSelect('graphics',{...selections.graphics,notes:e.target.value})} placeholder="Logo, fiancate, cassone, scritte…" className="w-full rounded-lg border border-[#444] bg-[#1A1A2E] p-2 text-sm"/><p className="text-xs text-[#AAA]">Richiesta grafica registrata; l'anteprima del logo non è ancora disponibile.</p></>}
      </section>
    </aside>
  </div>;
}
