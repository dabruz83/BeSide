import {GraphicContextToolbar} from '../ui/GraphicContextToolbar';
import {syncGraphicViews} from '../data/graphicViewSync';
import {GraphicCollectionPanel} from '../ui/GraphicCollectionPanel';
import {GraphicColorPicker} from '../ui/GraphicColorPicker';
import {PreviewToolbar} from '../ui/PreviewToolbar';
import {updateGraphic} from '../data/graphicCollection';
import {FullscreenEditor} from '../preview/FullscreenEditor';
import {useState,useRef,useEffect} from 'react';
import {commercialFinalAssets, commercialOverlays} from '../data/commercialAssets';
import {FILM_CATALOG_3M,CATALOG_SERIES,CATALOG_FINISHES} from '../data/filmCatalog3M';
import {filmSwatchStyle} from '../data/filmMaterials';
import {VehiclePreview} from '../preview/VehiclePreview';
import {BeforeAfterSlider} from '../preview/BeforeAfterSlider';
import {commercialPlacement} from '../data/commercialGraphicProfiles';
import {CommercialArtwork} from '../preview/CommercialArtwork';
import {usePreviewNavigation} from '../hooks/usePreviewNavigation';


export function CommercialPersonalize({vehicle,assets,baseColor,view,onViewChange,selections,onSelect,onReset,onResetAll}){
  const [photo,setPhoto]=useState(null),photoInput=useRef(null);
  useEffect(()=>()=>{if(photo)URL.revokeObjectURL(photo);},[photo]);
  const choosePhoto=e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10000000){setUploadError('Usa PNG, JPEG o WebP fino a 10 MB.');return;}setUploadError('');setPhoto(URL.createObjectURL(file));};
  const [finish,setFinish]=useState('all');
  const [series,setSeries]=useState(selections.full_wrap?.series||'2080');
  const [search,setSearch]=useState('');
  const [panel,setPanel]=useState('wrap');
  const [compare,setCompare]=useState(false);
  const [selected,setSelected]=useState(null);
  const wrap=selections.full_wrap;
  const finalAssets=commercialFinalAssets(vehicle,baseColor,selections);
  const overlays=commercialOverlays(vehicle,view,selections);
  const graphic=selections.graphics;
  const navigation=usePreviewNavigation(view,()=>setSelected(null)), {camera}=navigation;
  const [uploadError,setUploadError]=useState('');
  const saveGraphic=(g,realignId)=>{onSelect('graphics',syncGraphicViews(g,graphic,view,vehicle,realignId));if(!Array.isArray(graphic?.items)&&selected)setSelected('legacy-'+(selected==='rearMotif'?'motif::rearMotif':selected==='rearContacts'?'contacts::rearContacts':selected));};
  const changeGraphic=patch=>saveGraphic({id:'graphics',label:'Grafica personalizzata',...graphic,...patch});
  const context=<GraphicContextToolbar onDeselect={()=>setSelected(null)} graphic={graphic} selected={selected} vehicle={vehicle} view={view} onChange={saveGraphic} onRealign={id=>saveGraphic(graphic,id)}/>;
  const adjustSelected=fn=>{if(!selected)return;
    if(Array.isArray(graphic?.items)){const [id,part]=selected.split('::'),item=graphic.items.find(i=>i.id===id);if(!item)return;const key=part||item.kind,p=commercialPlacement(vehicle,item,view,key);saveGraphic(updateGraphic(graphic,id,{placements:{...item.placements,[view]:{...item.placements?.[view],[key]:fn(p)}}},true));return;}
    const p=commercialPlacement(vehicle,graphic,view,selected);changeGraphic({placements:{...graphic?.placements,[view]:{...graphic?.placements?.[view],[selected]:fn(p)}}});};
  const resetSelected=()=>{
    if(!selected)return;
    if(Array.isArray(graphic?.items)){const [id,part]=selected.split('::'),item=graphic.items.find(i=>i.id===id);if(!item)return;const positions={...item.placements?.[view]};delete positions[part||item.kind];saveGraphic(updateGraphic(graphic,id,{placements:{...item.placements,[view]:positions}},true));return;}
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
      <div ref={navigation.viewport} className="wrap-preview-image relative w-full min-w-0 aspect-[4/3] lg:aspect-[16/10] overflow-hidden" style={{touchAction:compare?'auto':'none',userSelect:'none',WebkitTouchCallout:'none'}} {...(!compare?navigation.handlers:{})}>{photo?<img src={photo} alt="Foto caricata del veicolo" className="h-full w-full object-contain"/>:compare&&(wrap||graphic)?<BeforeAfterSlider before={before} after={after}/>:after}</div>
      <input ref={photoInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={choosePhoto}/>
      {uploadError&&<p role="alert" className="text-xs text-red-600">{uploadError}</p>}
      <PreviewToolbar context={panel!=='wrap'&&!compare&&!photo&&context} onPhoto={()=>photoInput.current?.click()} hasPhoto={!!photo} onClearPhoto={()=>setPhoto(null)} view={view} onViewChange={changeView} compare={compare} onCompare={()=>setCompare(v=>!v)} canCompare={!photo&&(!!wrap||!!graphic)}
        zoom={camera.zoom} onZoom={navigation.toggleZoom} canZoom={!compare&&!photo} selected={panel!=='wrap'&&!compare&&!photo&&selected}
        onFlip={axis=>adjustSelected(p=>({...p,[axis]:!p[axis]}))} onResetItem={resetSelected}
        onResetAll={()=>{if(window.confirm('Rimuovere tutte le personalizzazioni?')){onResetAll();setSelected(null);navigation.reset();setCompare(false);}}}
        fullscreen={<FullscreenEditor context={context} disabled={!!photo} onDeselect={()=>setSelected(null)} view={view} onViewChange={changeView} selected={graphic&&selected}
          onFlip={axis=>adjustSelected(p=>({...p,[axis]:!p[axis]}))} onReset={resetSelected}>{preview}</FullscreenEditor>}/>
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
        <GraphicColorPicker label="Colore libero" value={wrap?.hex||'#2763AE'} onChange={hex=>choose({id:'custom',label:hex,hex,finish:finish==='all'?'lucida':finish})}/>
        <p className="text-xs text-[#AAA]">Colori indicativi. {vehicle==='commercial_flatbed'?'Solo cabina.':''}</p>
      </section>}
      {panel!=='wrap'&&<GraphicCollectionPanel initialKind={panel==='logo'?'logo':panel==='contacts'?'contacts':'motif'} selection={graphic} view={view} vehicle={vehicle} selectedItem={selected} onSelectItem={setSelected}
        onChange={saveGraphic} onRemove={()=>{onReset('graphics');setSelected(null);}}/>}
    </aside>
  </div>;
}
