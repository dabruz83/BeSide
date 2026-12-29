import {useState} from 'react';
import {COMMERCIAL_COLORS, commercialFinalAssets, commercialOverlays} from '../data/commercialAssets';
import {FILM_CATALOG_3M,CATALOG_SERIES,CATALOG_FINISHES} from '../data/filmCatalog3M';
import {filmSwatchStyle} from '../data/filmMaterials';
import {VehiclePreview} from '../preview/VehiclePreview';
import {BeforeAfterSlider} from '../preview/BeforeAfterSlider';


const layouts=[['minimal','Minimal'],['diagonal','Diagonale'],['lower','Fascia inferiore'],['wave','Onda'],['geo','Geometrica'],['half','Half wrap']];
const fields=[['company','Nome azienda'],['activity','Attività / slogan'],['phone','Telefono'],['email','Email'],['website','Sito web'],['address','Indirizzo']];
const safeColor=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
function CompactArtwork({graphic:g,view}){
  if(!g)return null;
  const rear=view==='rear', p=safeColor(g.primary,'#173c65'), q=safeColor(g.secondary,'#ed8b35'), ink=safeColor(g.ink,'#253746');
  const side=rear?'M760 150 L1050 180 L1090 390 L1120 550 L980 570 L950 510 L770 500Z':'M1040 190 L1350 170 L1390 350 L1370 450 L1240 500 L1050 530Z';
  const id='compact-art-'+view;
  const contacts=fields.slice(2).filter(([k])=>g[k]);
  const block=(x,y,w,angle)=> <g transform={`translate(${x} ${y}) rotate(${angle})`} fill={ink} fontFamily="Inter, Arial, sans-serif" fontWeight="500">{contacts.map(([k],i)=><g key={k} transform={`translate(0 ${i*19})`}>{g.icons!==false&&<g fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{k==='phone'?<path d="M1 1h4l2 4-2 2q2 4 6 6l2-2 4 2v4Q2 18 1 1Z" transform="scale(.65)"/>:k==='email'?<><rect x="0" y="1" width="12" height="9" rx="1"/><path d="m1 2 5 4 5-4"/></>:k==='website'?<><circle cx="6" cy="6" r="5"/><path d="M1 6h10M6 1q-5 5 0 10q5-5 0-10"/></>:<><path d="M6 13Q-4 3 6 0Q16 3 6 13Z"/><circle cx="6" cy="4" r="1.5"/></>}</g>}<text x={g.icons===false?0:18} y="10" fontSize={Math.min(15,w/Math.max(1,String(g[k]).length)*1.6)}>{String(g[k]).slice(0,100)}</text></g>)}</g>;
  const pos=g.positions?.[view]||{};
  return <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1600 977" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs><clipPath id={id}><path d={side}/></clipPath></defs>
    <g clipPath={`url(#${id})`}><g transform={rear?'translate(750 140) scale(.8 1)':'translate(1030 165)'}>
    {g.layout==='diagonal'&&<><path d="M0 0H85L240 400H0Z" fill={p}/><path d="M85 0H100L255 400H240Z" fill={q}/></>}
    {g.layout==='lower'&&<><path d="M0 245H400V400H0Z" fill={p}/><path d="M0 235H400V245H0Z" fill={q}/></>}
    {g.layout==='wave'&&<><path d="M0 100Q150 330 400 180V400H0Z" fill={p}/><path d="M0 100Q150 330 400 180" stroke={q} strokeWidth="12" fill="none"/></>}
    {g.layout==='geo'&&<><path d="M0 0H130L0 280Z" fill={p}/><path d="M0 280L130 400H0Z" fill={q}/></>}
    {g.layout==='half'&&<><path d="M0 0H100L180 400H0Z" fill={p}/><path d="M100 0H110L190 400H180Z" fill={q}/></>}
    </g></g>
    <g transform={`translate(${(rear?910:1210)+(pos.x||0)} ${(rear?245:265)+(pos.y||0)}) rotate(${rear?6:-5}) scale(${pos.scale||1})`} fill={ink} textAnchor="middle" fontFamily="Inter, Arial, sans-serif">
      {/^data:image\/png;base64,/.test(g.logo||'')&&<image href={g.logo} x="-90" y="-75" width="180" height="65" preserveAspectRatio="xMidYMid meet"/>}
      <text y="12" fontSize={Math.min(32,320/Math.max(1,(g.company||'').length)*1.5)} fontWeight="600">{g.company}</text>
      <text y="36" fontSize={Math.min(17,320/Math.max(1,(g.activity||'').length)*1.5)}>{g.activity}</text>
    </g>
    {block(rear?1140:805,rear?447:458,rear?125:190,rear?3:-9)}
    {rear&&g.rearContacts&&block(275,230,260,0)}
  </svg>;
}

export function CommercialPersonalize({vehicle,assets,baseColor,view,onViewChange,selections,onSelect,onReset,onResetAll}){
  const [finish,setFinish]=useState('all');
  const [series,setSeries]=useState(selections.full_wrap?.series||'2080');
  const [search,setSearch]=useState('');
  const [panel,setPanel]=useState('wrap');
  const [compare,setCompare]=useState(false);
  const wrap=selections.full_wrap;
  const finalAssets=commercialFinalAssets(vehicle,baseColor,selections);
  const overlays=commercialOverlays(vehicle,view,selections);
  const compact=vehicle==='commercial_compact', graphic=selections.graphics;
  const [uploadError,setUploadError]=useState('');
  const changeGraphic=patch=>onSelect('graphics',{id:'graphics',label:'Grafica personalizzata',...graphic,...patch});
  const uploadLogo=async file=>{
    if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10000000){setUploadError('Usa PNG, JPEG o WebP fino a 10 MB.');return;}
    try{const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');const ratio=Math.min(1,384/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const logo=canvas.toDataURL('image/png');if(logo.length>160000)throw Error('size');changeGraphic({logo});setUploadError('');}catch{setUploadError('Logo non leggibile o troppo complesso.');}
  };
  const after=<div className="absolute inset-0"><VehiclePreview vehicleType={vehicle} view={view} assets={finalAssets} overlays={overlays}/>{compact&&<CompactArtwork graphic={graphic} view={view}/>}</div>;
  const before=<VehiclePreview vehicleType={vehicle} view={view} assets={assets}/>;
  const choose=color=>onSelect('full_wrap',{...color,assetColor:null});
  const variants=FILM_CATALOG_3M.filter(c=>c.series===series&&(finish==='all'||c.finish===finish||c.surfaceFinish===finish)&&(`${c.label} ${c.code}`).toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
    <section className="min-w-0 overflow-hidden rounded-xl border border-[#D9D9D9] bg-white">
      <div className="relative aspect-[16/10]">{compare&&(wrap||graphic)?<BeforeAfterSlider before={before} after={after}/>:after}</div>
      <div className="flex flex-wrap gap-2 border-t p-3 text-xs text-[#333]">
        {['front','rear'].map(v=><button type="button" key={v} onClick={()=>onViewChange(v)} className={`rounded-lg px-3 py-2 ${view===v?'bg-[#E0B840]':'bg-[#F3F3F3]'}`}>{v==='front'?'Anteriore':'Posteriore'}</button>)}
        {(wrap||graphic)&&<button type="button" onClick={()=>setCompare(v=>!v)} className="rounded-lg border px-3 py-2">{compare?'Chiudi confronto':'Prima / Dopo'}</button>}
        <button type="button" onClick={()=>{onResetAll();setCompare(false);}} className="ml-auto rounded-lg border px-3 py-2">Ripristina</button>
      </div>
    </section>
    <aside className="space-y-4 rounded-xl border border-[#2A2A3E] bg-[#13131F] p-4 text-white">
      <h2 className="text-xl font-semibold">Personalizza il veicolo commerciale</h2>
      <nav className="grid grid-cols-2 gap-2">{(compact?[['wrap','Wrapping'],['motifs','Motivi pubblicitari'],['logo','Logo e scritte'],['contacts','Contatti aziendali']]:[['wrap','Wrapping'],['notes','Grafica aziendale']]).map(([id,label])=><button key={id} type="button" onClick={()=>setPanel(id)} aria-pressed={panel===id} className={`rounded-lg border p-3 text-sm ${panel===id?'border-[#E0B840] text-[#E0B840]':'border-[#444]'}`}>{label}</button>)}</nav>
      {panel==='wrap'&&<section className="space-y-3">
        <div className="flex justify-between"><h3 className="font-semibold">Full wrap</h3>{wrap&&<button type="button" onClick={()=>onReset('full_wrap')} className="text-xs text-[#E0B840]">Rimuovi</button>}</div>
        <label className="block text-xs">Produttore<select className="mt-1 w-full rounded bg-[#1A1A2E] p-2"><option>3M</option></select></label>
        <label className="block text-xs">Serie<select className="mt-1 w-full rounded bg-[#1A1A2E] p-2" value={series} onChange={e=>{setSeries(e.target.value);setFinish('all');}}>{CATALOG_SERIES.filter(c=>c.id!=='legacy').map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        <label className="block text-xs">Finitura<select className="mt-1 w-full rounded bg-[#1A1A2E] p-2" value={finish} onChange={e=>setFinish(e.target.value)}><option value="all">Tutte</option>{Object.entries(CATALOG_FINISHES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <input aria-label="Cerca pellicola" placeholder="Cerca colore o codice" className="w-full rounded bg-[#1A1A2E] p-2 text-sm" value={search} onChange={e=>setSearch(e.target.value)}/>
        <div className="grid grid-cols-3 gap-2 max-h-80 overflow-y-auto">{variants.map(c=><button key={c.id} type="button" onClick={()=>choose(c)} aria-pressed={wrap?.id===c.id} className={`rounded p-1 text-xs ${wrap?.id===c.id?'ring-2 ring-[#E0B840]':''}`}><span className="block h-12 rounded" style={filmSwatchStyle(c)}/>{c.label}<span className="block text-[#AAA]">{c.code}</span></button>)}</div>
        {!variants.length&&<p className="text-xs">Nessun colore trovato.</p>}
        <label className="flex items-center justify-between text-xs">Colore libero<input type="color" value={wrap?.hex||'#2763AE'} onChange={e=>choose({id:'custom',label:e.target.value,hex:e.target.value,finish:finish==='all'?'lucida':finish})}/></label>
        <p className="text-xs text-[#AAA]">Colori indicativi. {vehicle==='commercial_flatbed'?'Solo cabina.':''}</p>
      </section>}
      {panel!=='wrap'&&<section className="space-y-2 border-t border-[#2A2A3E] pt-3">
        {!compact&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(selections.graphics)} onChange={e=>e.target.checked?onSelect('graphics',{id:'graphics',label:'Grafica personalizzata',notes:''}):onReset('graphics')}/>Grafica aziendale personalizzata</label>}
        {compact&&<div className="space-y-3">
      {panel==='motifs'&&<><label className="block text-xs">Layout<select className="mt-1 w-full bg-[#1A1A2E] rounded p-2" value={graphic?.layout||'minimal'} onChange={e=>changeGraphic({layout:e.target.value})}>{layouts.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <div className="flex flex-wrap gap-3">{[['primary','Principale','#173c65'],['secondary','Secondario','#ed8b35'],['ink','Testi e icone','#253746']].map(([key,label,fallback])=><label key={key} className="text-xs">{label}<input className="block" type="color" value={safeColor(graphic?.[key],fallback)} onChange={e=>changeGraphic({[key]:e.target.value})}/></label>)}</div>
      </>}{panel==='logo'&&<><label className="block text-xs">Logo<input className="block w-full text-xs" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>uploadLogo(e.target.files?.[0])}/></label>
      {uploadError&&<p role="alert" className="text-xs text-red-300">{uploadError}</p>}
      {graphic?.logo&&<button type="button" className="text-xs underline" onClick={()=>changeGraphic({logo:''})}>Rimuovi logo</button>}
      </>}{(panel==='logo'||panel==='contacts')&&fields.filter(([key],i)=>panel==='logo'?i<2:i>=2).map(([key,label])=><label key={key} className="block text-xs">{label}<input className="mt-1 w-full rounded border border-[#444] bg-[#1A1A2E] p-2 text-sm" maxLength={100} value={graphic?.[key]||''} onChange={e=>changeGraphic({[key]:e.target.value})}/></label>)}
      {panel==='contacts'&&<><p className="text-xs text-[#AAA]">Compila i campi: i contatti appaiono automaticamente sulla portiera.</p><label className="flex gap-2 text-xs"><input type="checkbox" checked={graphic?.icons!==false} onChange={e=>changeGraphic({icons:e.target.checked})}/>Icone lineari</label>
      <label className="flex gap-2 text-xs"><input type="checkbox" checked={!!graphic?.rearContacts} onChange={e=>changeGraphic({rearContacts:e.target.checked})}/>Contatti anche sul portellone</label>
      </>}{panel==='logo'&&<><p className="text-xs">Posizione logo e scritte · vista corrente</p>
      {[['x','Orizzontale',-70,70,0],['y','Verticale',-50,50,0],['scale','Dimensione',.6,1.3,1]].map(([key,label,min,max,def])=><label key={key} className="block text-xs">{label}<input className="block w-full" type="range" min={min} max={max} step={key==='scale'?.05:1} value={graphic?.positions?.[view]?.[key]??def} onChange={e=>changeGraphic({positions:{...graphic?.positions,[view]:{...graphic?.positions?.[view],[key]:Number(e.target.value)}}})}/></label>)}
      <button type="button" className="text-xs underline" onClick={()=>changeGraphic({positions:{...graphic?.positions,[view]:{}}})}>Ripristina posizione automatica</button></>}
      </div>}
      {!compact&&selections.graphics&&<><textarea aria-label="Descrizione grafica" maxLength={500} rows={3} value={selections.graphics.notes||''} onChange={e=>onSelect('graphics',{...selections.graphics,notes:e.target.value})} placeholder="Logo, fiancate, cassone, scritte…" className="w-full rounded-lg border border-[#444] bg-[#1A1A2E] p-2 text-sm"/><p className="text-xs text-[#AAA]">{compact?'Anteprima indicativa: verificare la grafica con l’installatore.':'Richiesta grafica registrata; l’anteprima del logo non è ancora disponibile.'}</p></>}
      </section>}
    </aside>
  </div>;
}
