import {CommercialGeo} from '../preview/CommercialGeo';
import {FullscreenEditor} from '../preview/FullscreenEditor';
import {useState} from 'react';
import {commercialFinalAssets, commercialOverlays} from '../data/commercialAssets';
import {FILM_CATALOG_3M,CATALOG_SERIES,CATALOG_FINISHES} from '../data/filmCatalog3M';
import {filmSwatchStyle} from '../data/filmMaterials';
import {VehiclePreview} from '../preview/VehiclePreview';
import {BeforeAfterSlider} from '../preview/BeforeAfterSlider';
import {COMMERCIAL_GRAPHIC_PROFILES,commercialPlacement} from '../data/commercialGraphicProfiles';
import {CommercialArtwork} from '../preview/CommercialArtwork';
import {usePreviewNavigation} from '../hooks/usePreviewNavigation';


const layouts=[['minimal','Nessun motivo'],['diagonal','Diagonale'],['lower','Fascia inferiore'],['wave','Onda'],['geo','Geometrica'],['half','Half wrap']];
const fields=[['company','Nome azienda'],['activity','Attività / slogan'],['phone','Telefono'],['email','Email'],['website','Sito web'],['address','Indirizzo']];
const safeColor=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
const rearMode=g=>g?.rearMode|| (g?.rearMotif?'manual':'auto');

export function CommercialPersonalize({vehicle,assets,baseColor,view,onViewChange,selections,onSelect,onReset,onResetAll}){
  const [finish,setFinish]=useState('all');
  const [series,setSeries]=useState(selections.full_wrap?.series||'2080');
  const [search,setSearch]=useState('');
  const [panel,setPanel]=useState('wrap');
  const [compare,setCompare]=useState(false);
  const [selected,setSelected]=useState(null),[palette,setPalette]=useState(null);
  const wrap=selections.full_wrap;
  const finalAssets=commercialFinalAssets(vehicle,baseColor,selections);
  const overlays=commercialOverlays(vehicle,view,selections);
  const profile=COMMERCIAL_GRAPHIC_PROFILES[vehicle], graphic=selections.graphics;
  const navigation=usePreviewNavigation(view,()=>setSelected(null)), {camera}=navigation;
  const tailDefault={x:0,y:0,scale:1,rotation:0};
  const tailLabel=vehicle==='commercial_flatbed'?'sponda posteriore':'portellone';
  const [uploadError,setUploadError]=useState('');
  const changeGraphic=patch=>onSelect('graphics',{id:'graphics',label:'Grafica personalizzata',...graphic,...patch});
  const adjustSelected=fn=>{if(!selected)return;const p=commercialPlacement(vehicle,graphic,view,selected);changeGraphic({placements:{...graphic?.placements,[view]:{...graphic?.placements?.[view],[selected]:fn(p)}}});};
  const setRearMode=mode=>{const patch={rearMode:mode,rearMotif:mode==='manual'};if(mode==='manual'&&rearMode(graphic)!=='manual'){patch.rearLayout='continuation';patch.rearSnapshot={layout:graphic?.layout||'minimal',pos:commercialPlacement(vehicle,graphic,'rear','motif')};patch.placements={...graphic?.placements,rear:{...graphic?.placements?.rear,rearMotif:tailDefault}};}changeGraphic(patch);setSelected(mode==='manual'?'rearMotif':null);};
  const uploadLogo=async file=>{
    if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10000000){setUploadError('Usa PNG, JPEG o WebP fino a 10 MB.');return;}
    try{const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');const ratio=Math.min(1,384/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const logo=canvas.toDataURL('image/png');if(logo.length>160000)throw Error('size');changeGraphic({logo});setUploadError('');}catch{setUploadError('Logo non leggibile o troppo complesso.');}
  };
  const resetSelected=()=>{
    if(!selected)return;
    const positions={...graphic?.placements?.[view]};
    delete positions[selected];
    changeGraphic({placements:{...graphic?.placements,[view]:positions}});
  };
  const changeView=v=>{setSelected(null);onViewChange(v);};
  const preview=editable=><>
    <VehiclePreview vehicleType={vehicle} view={view} assets={finalAssets} overlays={overlays}/>
    <CommercialArtwork vehicle={vehicle} graphic={graphic} view={view} editable={editable}
      selected={selected} setSelected={setSelected} onChange={changeGraphic}/>
  </>;
  const after=<div className="absolute inset-0" style={{transform:compare?undefined:`translate(${camera.x}px,${camera.y}px) scale(${camera.zoom})`}}>{preview(!compare&&panel!=='wrap')}</div>
  const before=<VehiclePreview vehicleType={vehicle} view={view} assets={assets}/>;
  const choose=color=>onSelect('full_wrap',{...color,assetColor:null});
  const variants=FILM_CATALOG_3M.filter(c=>c.series===series&&(finish==='all'||c.finish===finish||c.surfaceFinish===finish)&&(`${c.label} ${c.code}`).toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="wrap-layout grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
    <section className="min-w-0 overflow-hidden rounded-xl border border-[#D9D9D9] bg-white sticky top-0 z-10 self-start">
      <div ref={navigation.viewport} className="wrap-preview-image relative w-full min-w-0 aspect-[4/3] lg:aspect-[16/10] overflow-hidden" style={{touchAction:compare?'auto':'none',userSelect:'none',WebkitTouchCallout:'none'}} {...(!compare?navigation.handlers:{})}>{compare&&(wrap||graphic)?<BeforeAfterSlider before={before} after={after}/>:after}</div>
      <div className="grid grid-cols-4 gap-1 border-t p-2 text-xs text-[#333]">
        {['front','rear'].map(v=><button type="button" key={v} onClick={()=>changeView(v)} className={`rounded-lg px-0.5 py-2 ${view===v?'bg-[#E0B840]':'bg-[#F3F3F3]'}`}>{v==='front'?'Anteriore':'Posteriore'}</button>)}
        <button type="button" disabled={!wrap&&!graphic} onClick={()=>setCompare(v=>!v)} className="rounded-lg border px-1 py-2">{compare?'Chiudi confronto':'Prima / Dopo'}</button>
        <button type="button" onClick={navigation.toggleZoom} className="rounded-lg border px-1 py-2">Zoom {Math.round(camera.zoom*100)}%</button>
        <button type="button" onClick={resetSelected} className="rounded-lg border px-1 py-2">Ripristina elemento</button>
        <div className="col-span-2 flex items-center justify-center gap-1">
          <FullscreenEditor onDeselect={()=>setSelected(null)} view={view} onViewChange={changeView} selected={graphic&&selected}
            onFlip={axis=>adjustSelected(p=>({...p,[axis]:!p[axis]}))} onReset={resetSelected}>
            {preview}
          </FullscreenEditor>
          {panel!=='wrap'&&graphic&&!compare&&<>
            <button type="button" className="min-h-11 rounded-lg border border-[#333]/25 px-2" onClick={()=>adjustSelected(p=>({...p,flipX:!p.flipX}))} aria-label="Rifletti orizzontalmente" disabled={!selected}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="M12 3v18M9 5 3 19h6ZM15 5l6 14h-6Z"/></svg></button>
            <button type="button" className="min-h-11 rounded-lg border border-[#333]/25 px-2" onClick={()=>adjustSelected(p=>({...p,flipY:!p.flipY}))} aria-label="Rifletti verticalmente" disabled={!selected}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="M3 12h18M5 9 19 3v6ZM5 15l14 6v-6Z"/></svg></button>
          </>}
        </div>
        <button type="button" onClick={()=>{onResetAll();setSelected(null);navigation.reset();setCompare(false);}} className="rounded-lg border px-1 py-2">Ripristina</button>
      </div>
      {view==='rear'&&graphic&&panel==='motifs'&&!compare&&<div className="border-t p-2 text-[#333]"><p className="mb-1 text-xs font-semibold">Grafica {tailLabel}</p><div className="grid grid-cols-3 gap-1">{[['auto','Automatica'],['manual','Indipendente'],['none','Originale']].map(([mode,label])=><button key={mode} type="button" aria-pressed={rearMode(graphic)===mode} onClick={()=>setRearMode(mode)} className={`min-h-11 rounded border px-1 text-xs ${rearMode(graphic)===mode?'bg-[#E0B840] border-[#E0B840]':''}`}>{label}</button>)}</div>{rearMode(graphic)==='manual'&&<label className="mt-2 block text-xs">Motivo {tailLabel}<select className="ml-2 rounded border p-2" value={graphic.rearLayout||graphic.layout||'minimal'} onChange={e=>{changeGraphic({rearLayout:e.target.value,placements:{...graphic.placements,rear:{...graphic.placements?.rear,rearMotif:{...tailDefault,scale:e.target.value==='continuation'?1:profile.tailScale}}}});setSelected('rearMotif');}}><option value="continuation">Continuità iniziale</option>{layouts.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}</div>}
      {graphic&&panel!=='wrap'&&!compare&&<div className="hidden lg:flex flex-wrap gap-2 border-t p-2 text-xs text-[#333]">
      <select aria-label="Elemento da modificare" className="hidden lg:block rounded border p-2" value={selected||''} onChange={e=>setSelected(e.target.value)}><option value="" disabled>Seleziona</option>{[['motif','Fiancata'],...(view==='rear'&&rearMode(graphic)==='manual'?[['rearMotif',tailLabel]]:[]),['logo','Logo'],['company','Nome'],['activity','Slogan'],['contacts','Contatti'],...(view==='rear'&&graphic.rearContacts?[['rearContacts','Contatti posteriori']]:[])].map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
      <button type="button" aria-label="Riduci elemento" className="hidden lg:block min-h-11 min-w-11 rounded border text-lg" onClick={()=>adjustSelected(p=>({...p,scale:Math.max(.2,p.scale/1.12)}))}>−</button>
      <button type="button" aria-label="Ingrandisci elemento" className="hidden lg:block min-h-11 min-w-11 rounded border text-lg" onClick={()=>adjustSelected(p=>({...p,scale:Math.min(4,p.scale*1.12)}))}>+</button>
      <button type="button" aria-label="Ruota a sinistra di 2 gradi" className="hidden lg:block min-h-11 min-w-11 rounded border px-2 text-lg" onClick={()=>adjustSelected(p=>({...p,rotation:p.rotation-2}))}>↶</button>
      <button type="button" aria-label="Ruota a destra di 2 gradi" className="hidden lg:block min-h-11 min-w-11 rounded border px-2 text-lg" onClick={()=>adjustSelected(p=>({...p,rotation:p.rotation+2}))}>↷</button>
      <label className="hidden lg:flex w-full items-center gap-2 text-xs">Rotazione <input aria-label="Rotazione elemento" className="min-w-0 flex-1 accent-[#E0B840]" type="range" min="-180" max="180" step="1" value={((graphic?.placements?.[view]?.[selected]?.rotation||0)%360+540)%360-180} onChange={e=>adjustSelected(p=>({...p,rotation:Number(e.target.value)}))}/><span className="w-10 text-right">{((graphic?.placements?.[view]?.[selected]?.rotation||0)%360+540)%360-180}°</span></label>
      
      </div>}
    </section>
    <aside className="space-y-4 rounded-xl border border-[#2A2A3E] bg-[#13131F] p-4 text-white">
      <h2 className="text-xl font-semibold">Personalizza il veicolo commerciale</h2>
      <nav className="grid grid-cols-2 gap-2">{[['wrap','Wrapping'],['motifs','Motivi pubblicitari'],['logo','Logo e scritte'],['contacts','Contatti aziendali']].map(([id,label])=><button key={id} type="button" onClick={()=>setPanel(id)} aria-pressed={panel===id} className={`rounded-lg border p-3 text-sm ${panel===id?'border-[#E0B840] text-[#E0B840]':'border-[#444]'}`}>{label}</button>)}</nav>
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
        <div className="space-y-3">
      {panel==='motifs'&&<><h3 className="font-semibold text-[#E0B840]">Scegli il motivo pubblicitario</h3><div className="grid grid-cols-2 gap-2">{layouts.map(([id,label])=><button type="button" key={id} aria-pressed={(graphic?.layout||'minimal')===id} onClick={()=>{changeGraphic({layout:id});setSelected('motif');}} className={`rounded-lg border p-2 text-xs ${(graphic?.layout||'minimal')===id?'border-[#E0B840]':'border-[#444]'}`}><svg viewBox="0 0 100 48" className="mb-1 w-full rounded bg-[#eee]"><g transform={id==='geo'?'translate(1.28 -38.35) scale(.29)':'scale(.25 .12)'}>{id==='diagonal'&&<path d="M0 0H85L240 400H0Z" fill="#173c65"/>}{id==='lower'&&<path d="M0 245H400V400H0Z" fill="#173c65"/>}{id==='wave'&&<path d="M0 100Q150 330 400 180V400H0Z" fill="#173c65"/>}{id==='geo'&&<CommercialGeo primary={safeColor(graphic?.primary,'#173c65')} secondary={safeColor(graphic?.secondary,'#ed8b35')}/>}{id==='half'&&<path d="M0 0H100L180 400H0Z" fill="#173c65"/>}</g></svg>{label}</button>)}</div>
      <div className="flex flex-wrap gap-3">{[['primary','Principale','#173c65'],['secondary','Secondario','#ed8b35'],['ink','Testi e icone','#253746']].map(([key,label,fallback])=><label key={key} className="text-xs">{label}<button type="button" aria-label={label} onClick={()=>setPalette(p=>p===key?null:key)} className="block h-9 w-12 rounded border" style={{background:safeColor(graphic?.[key],fallback)}}/></label>)}</div>{palette&&<div className="grid grid-cols-6 gap-2">{['#FFFFFF','#151515','#8290A3','#173C65','#4263EB','#2763AE','#00AACC','#C5EF69','#168A48','#F2D238','#F28C38','#C32D35','#8B1648','#6339A5','#713D22','#B8E9FA','#E0B840','#555555'].map(c=><button key={c} type="button" aria-label={c} className="h-9 rounded border" style={{background:c}} onClick={()=>{changeGraphic({[palette]:c});setPalette(null);}}/>)}</div>}
      </>}{panel==='logo'&&<><label className="block text-xs">Logo<input className="block w-full text-xs" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>uploadLogo(e.target.files?.[0])}/></label>
      {uploadError&&<p role="alert" className="text-xs text-red-300">{uploadError}</p>}
      {graphic?.logo&&<button type="button" className="text-xs underline" onClick={()=>changeGraphic({logo:''})}>Rimuovi logo</button>}
      </>}{(panel==='logo'||panel==='contacts')&&fields.filter(([key],i)=>panel==='logo'?i<2:i>=2).map(([key,label])=><label key={key} className="block text-xs">{label}<input className="mt-1 w-full rounded border border-[#444] bg-[#1A1A2E] p-2 text-sm" maxLength={100} value={graphic?.[key]||''} onChange={e=>changeGraphic({[key]:e.target.value})}/></label>)}
      {panel==='contacts'&&<><p className="text-xs text-[#AAA]">Compila i campi: i contatti appaiono automaticamente sulla portiera.</p><label className="flex gap-2 text-xs"><input type="checkbox" checked={graphic?.icons!==false} onChange={e=>changeGraphic({icons:e.target.checked})}/>Icone lineari</label>
      <label className="flex gap-2 text-xs"><input type="checkbox" checked={!!graphic?.rearContacts} onChange={e=>changeGraphic({rearContacts:e.target.checked})}/>Contatti anche su {tailLabel}</label>
      </>}<p className="text-xs text-[#AAA]">Tocca per selezionare, trascina con un dito; usa due dita per ingrandire e ruotare. Su desktop usa il mouse e i punti oro.</p>
      {graphic&&<button type="button" className="text-xs text-[#E0B840]" onClick={()=>{onReset('graphics');setSelected(null);}}>Rimuovi tutte le grafiche</button>}
      </div>
      {vehicle!=='commercial_compact'&&selections.graphics&&<><textarea aria-label="Descrizione grafica" maxLength={500} rows={3} value={selections.graphics.notes||''} onChange={e=>onSelect('graphics',{...selections.graphics,notes:e.target.value})} placeholder="Logo, fiancate, cassone, scritte…" className="w-full rounded-lg border border-[#444] bg-[#1A1A2E] p-2 text-sm"/><p className="text-xs text-[#AAA]">Anteprima indicativa: verificare la grafica con l’installatore.</p></>}
      </section>}
    </aside>
  </div>;
}
