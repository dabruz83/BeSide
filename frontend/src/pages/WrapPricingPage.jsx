const graphicAssetIds=r=>{try{return (JSON.parse(r.graphics_configuration||'{}').items||[]).filter(i=>i.logoRef).map(i=>i.logoRef);}catch{return [];}};
import React, {useEffect, useState} from 'react';
import axios from 'axios';
import {API, useAuth} from '@/App';
import {Link} from 'react-router-dom';
import {SERVICE_LABELS,formatEstimate,serviceId,FINISH_OPTIONS,finishCategory} from '@/components/configurator/utils/manualPricing';

const vehicles = [['city','City Car'],['suv','SUV'],['wagon','Station Wagon'],['minivan','Pulmino'],['commercial_compact','Commerciale compatto'],['commercial_large','Furgonato'],['commercial_flatbed','Cassonato']];
const modes = [['fixed','Prezzo fisso'],['from','A partire da'],['range','Da – a'],['quote','Su preventivo']];
const blank = {vehicle:'city',manufacturer:'3M',series:'',finish:'Lucida',service:'Full wrap',mode:'fixed',min_cents:null,max_cents:null};
export function WrapPricingPage(){
 const {user}=useAuth();
 const editable=['owner','admin'].includes(user?.role);
 const canReview=['owner','admin','member'].includes(user?.role);
 const [publication,setPublication]=useState(null),[publicationError,setPublicationError]=useState(''),[publicationBusy,setPublicationBusy]=useState(false);
 useEffect(()=>{if(!editable)return;axios.get(API+'/wrap-pricing/publication').then(r=>setPublication(r.data)).catch(()=>setPublicationError('Impossibile caricare la pubblicazione'));},[editable,user?.company_id]);
 const savePublication=async enabled=>{setPublicationBusy(true);setPublicationError('');try{const r=await axios.put(API+'/wrap-pricing/publication',{name:publication.name,enabled});setPublication(r.data);}catch{setPublicationError('Salvataggio pubblicazione non riuscito');}finally{setPublicationBusy(false);}};
 const [requests,setRequests]=useState([]),[requestsError,setRequestsError]=useState('');
 useEffect(()=>{if(!canReview)return;let active=true;axios.get(API+'/wrap-pricing/requests').then(r=>{if(active)setRequests(r.data);}).catch(()=>{if(active)setRequestsError('Impossibile caricare le richieste.');});return()=>{active=false;};},[canReview,user?.company_id]);
 const review=async id=>{try{await axios.patch(API+'/wrap-pricing/requests/'+encodeURIComponent(id)+'/reviewed');setRequests(items=>items.map(r=>r.request_id===id?{...r,status:'reviewed'}:r));}catch{setRequestsError('Aggiornamento della richiesta non riuscito.');}};
 const downloadLogo=async (id,asset)=>{try{const r=await axios.get(API+'/wrap-pricing/requests/'+encodeURIComponent(id)+(asset?'/graphics-assets/'+encodeURIComponent(asset):'/graphics-logo'),{responseType:'blob'});const url=URL.createObjectURL(r.data);const a=document.createElement('a');a.href=url;a.download='logo-anteprima.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{setRequestsError('Download del logo non riuscito.');}};
 const [data,setData]=useState(null), [draft,setDraft]=useState(blank), [brand,setBrand]=useState(''), [error,setError]=useState(''), [busy,setBusy]=useState(false), [notice,setNotice]=useState('');
 useEffect(()=>{axios.get(API+'/wrap-pricing').then(r=>setData(r.data)).catch(()=>setError('Impossibile caricare il listino'));},[]);
 const change=(k,v)=>setDraft(d=>({...d,[k]:v,...(k==='vehicle'&&!['city','suv','wagon','minivan'].includes(v)&&serviceId(d.service)?.startsWith('full_wrap_accent_')?{service:'Full wrap'}:{})}));
 const save=async next=>{setBusy(true);setError('');setNotice('');try{const r=await axios.put(API+'/wrap-pricing',next);setData(r.data);setNotice('Listino salvato');return true;}catch(e){setError(typeof e.response?.data?.detail==='string'?e.response.data.detail:'Salvataggio non riuscito');return false;}finally{setBusy(false);}};
 const addBrand=async()=>{const name=brand.trim();if(!name||data.manufacturers.some(x=>x.toLowerCase()===name.toLowerCase())){setError('Inserisci un produttore nuovo');return;}if(await save({...data,manufacturers:[...data.manufacturers,name]})){change('manufacturer',name);setBrand('');}};
 const addEntry=async()=>{const entry={...draft,min_cents:draft.mode==='quote'?null:draft.min_cents,max_cents:draft.mode==='range'?draft.max_cents:null};const key=e=>JSON.stringify([e.vehicle,e.manufacturer,e.series,finishCategory(e.finish),serviceId(e.service)||e.service]);const matches=data.entries.filter(e=>key(e)===key(entry));if(matches.length>1){setError('Esistono più prezzi per questa categoria: elimina la voce duplicata prima di salvare.');return;}await save({...data,entries:[...data.entries.filter(e=>key(e)!==key(entry)),entry]});};
 const input='w-full rounded-md border border-border bg-background p-2';
 const button='rounded-md bg-primary text-primary-foreground px-4 py-2 disabled:opacity-50';
 const money=n=>n==null?'':(n/100).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
 return <main className="p-4 max-w-5xl mx-auto space-y-5"><Link to="/configurator">← Configuratore</Link><h1 className="text-2xl font-bold">WRAPCONFIG · Gestione listini</h1>{error&&<p role="alert" className="text-red-500">{error}</p>}{notice&&<p role="status">{notice}</p>}{!data?<p>Caricamento listino…</p>:<>
 {editable&&<section className="space-y-3 rounded-xl border p-4"><h2 className="font-semibold">Configuratore pubblico</h2>{publicationError&&<p role="alert">{publicationError}</p>}{publication&&<><label>Nome pubblico dell’installatore<input className={input} value={publication.name} maxLength={100} onChange={e=>setPublication(p=>({...p,name:e.target.value}))}/></label><div className="flex flex-wrap gap-2"><button className={button} disabled={publicationBusy||!publication.name.trim()} onClick={()=>savePublication(true)}>Pubblica / aggiorna</button>{publication.enabled&&<button className={button} disabled={publicationBusy} onClick={()=>savePublication(false)}>Disattiva</button>}</div>{publication.enabled&&publication.token&&<div className="space-y-2"><input className={input} readOnly value={window.location.origin+'/wrap/'+publication.token} onFocus={e=>e.target.select()}/><a className="underline" href={'/wrap/'+publication.token} target="_blank" rel="noopener noreferrer">Apri configuratore cliente</a></div>}</>}</section>}
 {editable&&<section className="space-y-4 rounded-xl border p-4"><h2 className="font-semibold">Produttori</h2><div className="flex gap-2"><input className={input} value={brand} maxLength={100} onChange={e=>setBrand(e.target.value)} placeholder="Nuovo produttore"/><button className={button} disabled={busy} onClick={addBrand}>+ Aggiungi produttore</button></div>
 <h2 className="font-semibold">Voce di listino</h2><div className="grid sm:grid-cols-2 gap-3">
 <label>Veicolo<select className={input} value={draft.vehicle} onChange={e=>change('vehicle',e.target.value)}>{vehicles.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <label>Produttore<select className={input} value={draft.manufacturer} onChange={e=>change('manufacturer',e.target.value)}>{data.manufacturers.map(v=><option key={v}>{v}</option>)}</select></label>
 <datalist id="wrap-series"><option value="2080"/><option value="1080"/><option value="Protection Wrap Film"/></datalist>
 <label>Serie<input className={input} maxLength={100} list="wrap-series" value={draft.series} onChange={e=>change('series',e.target.value)}/></label>
 <label>Finitura<select className={input} value={draft.finish} onChange={e=>change('finish',e.target.value)}>
 <option value="">Nessuna finitura</option>
 {FINISH_OPTIONS.map(v=><option key={v} value={v}>{v==='Alta lucida'?'Alta lucida / Super lucida':v==='Texture'?'Texture / Testurizzata':v}</option>)}
 {draft.finish&&!FINISH_OPTIONS.includes(draft.finish)&&<option value={draft.finish}>{draft.finish} (voce salvata)</option>}
 </select></label>
 <label>Lavorazione<select className={input} value={serviceId(draft.service)||''} onChange={e=>change('service',SERVICE_LABELS[e.target.value]||'')}><option value="">Seleziona lavorazione</option>{Object.entries(SERVICE_LABELS).filter(([id])=>!id.startsWith('full_wrap_accent_')||['city','suv','wagon','minivan'].includes(draft.vehicle)).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>{!serviceId(draft.service)&&draft.service&&<small>Voce precedente: {draft.service}</small>}</label>
 {serviceId(draft.service)?.startsWith('full_wrap_accent_')&&<p className="text-xs text-muted-foreground sm:col-span-2">Inserisci soltanto il supplemento da aggiungere al prezzo del full wrap, non il prezzo dell’intera lavorazione.</p>}
 <label>Modalità<select className={input} value={draft.mode} onChange={e=>change('mode',e.target.value)}>{modes.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 {draft.mode!=='quote'&&<label>Prezzo / minimo (€)<input className={input} type="number" min="0" step=".01" value={draft.min_cents==null?'':draft.min_cents/100} onChange={e=>change('min_cents',e.target.value===''?null:Math.round(Number(e.target.value)*100))}/></label>}
 {draft.mode==='range'&&<label>Massimo (€)<input className={input} type="number" min="0" step=".01" value={draft.max_cents==null?'':draft.max_cents/100} onChange={e=>change('max_cents',e.target.value===''?null:Math.round(Number(e.target.value)*100))}/></label>}
 </div><button className={button} disabled={busy||!serviceId(draft.service)} onClick={addEntry}>Salva voce</button></section>}
 <section className="space-y-2"><h2 className="font-semibold">Listino aziendale</h2>{!data.entries.length&&<p>Nessun prezzo impostato.</p>}{data.entries.map((e,i)=><div key={i} className="border rounded-lg p-3 flex flex-wrap items-center justify-between gap-2"><div><strong>{e.service}</strong><p>{vehicles.find(v=>v[0]===e.vehicle)?.[1]} · {e.manufacturer} · {e.series} · {e.finish}</p><p>{modes.find(v=>v[0]===e.mode)?.[1]} {money(e.min_cents)} {e.mode==='range'?' – '+money(e.max_cents):''}</p></div>{editable&&<div className="flex gap-3"><button disabled={busy} onClick={()=>setDraft({...e})}>Modifica</button><button disabled={busy} onClick={()=>save({...data,entries:data.entries.filter((_,j)=>j!==i)})}>Elimina</button></div>}</div>)}</section></>}
 {canReview&&<section className="space-y-3 rounded-xl border p-4"><h2 className="font-semibold">Richieste di preventivo dal configuratore</h2>{requestsError&&<p role="alert">{requestsError}</p>}{!requests.length&&<p>Nessuna richiesta.</p>}
 {requests.map(r=><article key={r.request_id} className="space-y-2 rounded-lg border p-3">
 <div className="flex flex-wrap justify-between gap-2"><strong>{vehicles.find(v=>v[0]===r.vehicle)?.[1]} · {formatEstimate(r.estimate)}</strong><span>{r.status==='reviewed'?'Presa in carico':'Nuova'}</span></div>
 <p>{r.email} · {r.base_color} · Preferenza: {r.booking_date} {r.booking_time}</p>
 <ul className="list-disc pl-5">{r.lines.map(l=><li key={l.service}>{SERVICE_LABELS[l.service]} · {[l.manufacturer,l.series,l.finish,l.color].filter(Boolean).join(' · ')}</li>)}</ul>
 {r.graphics_notes&&<p>Grafica: {r.graphics_notes}</p>}
 {r.has_graphics_logo&&!graphicAssetIds(r).length&&<button type="button" className="underline" onClick={()=>downloadLogo(r.request_id)}>Scarica logo (anteprima)</button>}
 {graphicAssetIds(r).map((id,i)=><button key={id} type="button" className="mr-2 underline" onClick={()=>downloadLogo(r.request_id,id)}>Scarica immagine {i+1}</button>)}
 <div className="flex flex-wrap gap-3"><Link to="/jobs" className="underline">Apri Lavori per preparare il preventivo</Link>{r.status!=='reviewed'&&<button type="button" className={button} onClick={()=>review(r.request_id)}>Prendi in carico</button>}</div>
 </article>)}</section>}
 </main>;
}

