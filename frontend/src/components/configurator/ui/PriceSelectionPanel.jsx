import {entryKey,formatEstimate,priceOptions,SERVICE_LABELS,selectedServices} from '../utils/manualPricing';
export function PriceSelectionPanel({state,priceList,estimate,onSelect,loading,error}){
 const lines=selectedServices(state);
 if(!lines.length)return null;
 return <section className="mt-5 space-y-3 rounded-xl border border-[#2A2A3E] bg-[#13131F] p-4 text-white">
   <h3 className="font-semibold">Pellicole e listino dell'installatore</h3>
   {loading?<p className="text-sm text-[#AAA]">Caricamento listino…</p>:error?<p role="alert" className="text-sm text-[#AAA]">Listino non disponibile. Il prezzo richiede conferma.</p>:null}
   {lines.map(line=>{
      const options=priceOptions(priceList,state.vehicle,line);
      const actual=options.some(e=>entryKey(e)===state.priceChoices?.[line.service])?state.priceChoices[line.service]:'';
      return <label key={line.service} className="block space-y-1 text-sm">
        <span>{SERVICE_LABELS[line.service]}{line.finish?' · '+line.finish:''}</span>
        <select value={actual} onChange={e=>onSelect(line.service,e.target.value)} className="block w-full rounded-lg border border-[#444] bg-[#1A1A2E] p-2 text-white">
          <option value="">Da definire (su preventivo)</option>
          {options.map(e=><option key={entryKey(e)} value={entryKey(e)}>{[e.manufacturer,e.series,e.finish,formatEstimate(e)].filter(Boolean).join(' · ')}</option>)}
        </select>
        {!options.length&&!loading&&<span className="block text-xs text-[#AAA]">Nessuna voce di listino per questa lavorazione e finitura.</span>}
      </label>;
   })}
   <div className="flex justify-between border-t border-[#2A2A3E] pt-3 text-sm"><span>Totale</span><strong className="text-[#E0B840]">{formatEstimate(estimate)}</strong></div>
 </section>;
}
