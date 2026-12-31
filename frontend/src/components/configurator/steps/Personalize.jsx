import {FullscreenEditor} from '../preview/FullscreenEditor';
import {graphicPlacement,withGraphicPlacement} from '../data/graphicPlacement';
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import axios from 'axios';
import { ImagePlus, RotateCcw, Sparkles, X } from 'lucide-react';
import { TINTING_VETRI, TINTING_FARI } from '../data/tinting';
import { filmSwatchStyle } from '../data/filmMaterials';
import { CATALOG_SERIES, CATALOG_FINISHES } from '../data/filmCatalog3M';
import { FILM_LIST } from '../data/films';
import { CITY_CAR_FULL_WRAP_AVAILABLE } from '../data/cityCarInteractiveAssets';
import { PHOTO_CUSTOMIZATION_ZONES, buildPhotoPreviewFormData, createPhotoPreviewRequest, generatePhotoPreview } from '../data/photoAi';
import {supportsIndependentWrap,getVehicleInteractiveZones,getVehicleWrapOverlays,getVehicleGlassOverlays,buildVehicleGraphic} from '../data/vehicleRenderProfiles';
import {usePreviewNavigation} from '../hooks/usePreviewNavigation';
import { CityGraphicPanel } from '../ui/CityGraphicPanel';
import { VehiclePreview } from '../preview/VehiclePreview';
import { BeforeAfterSlider } from '../preview/BeforeAfterSlider';
import { PhotoMaskEditor } from '../preview/PhotoMaskEditor';
import { previewFloorStyle, PREVIEW_TOOL_DIVIDER, PREVIEW_TOOL_BUTTON } from '../ui/previewChrome';

export const Personalize = ({
  vehicle,
  view,
  assets,
  zoneSelections,
  tinting = {},
  onSelectVetri,
  onSelectFari,
  activeZone,
  onViewChange,
  onColorChange,
  onResetZone,
  onResetAll,
  photoAiEndpoint,
  price,
}) => {
  const [finishFilter, setFinishFilter] = useState('all');
  const [seriesFilter, setSeriesFilter] = useState('2080');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(true);
  const carouselRef = useRef(null);
  const previewRef = useRef(null);
  const zoneControlsRef = useRef(null);
  const zoneScrollFrame = useRef(null);
  useEffect(() => () => { if (zoneScrollFrame.current !== null) cancelAnimationFrame(zoneScrollFrame.current); }, []);
  const [selectedGraphicItem,setSelectedGraphicItem]=useState(null);
  const navigation=usePreviewNavigation(view,()=>setSelectedGraphicItem(null));
  const {camera,reset:resetZoom}=navigation;
  const zoom=camera.zoom;
  const [compare, setCompare] = useState(false);
  const [uploadedPhoto, setUploadedPhoto] = useState(null);
  const [modifiedPhoto, setModifiedPhoto] = useState(null); // predisposto per il futuro flusso AI
  const photoInputRef = useRef(null);
  const graphicsInputRef = useRef(null);
  const [activePhotoZone, setActivePhotoZone] = useState('vehicle');
  const [photoFinish, setPhotoFinish] = useState('lucida');
  const [photoSelections, setPhotoSelections] = useState({});
  const [photoGraphics, setPhotoGraphics] = useState(null);
  const [photoMask, setPhotoMask] = useState(null);
  const [photoMaskPoints, setPhotoMaskPoints] = useState([]);
  const [photoNotes, setPhotoNotes] = useState('');
  const [photoErrors, setPhotoErrors] = useState([]);
  const [aiNotice, setAiNotice] = useState('');
  const [pendingAiRequest, setPendingAiRequest] = useState(null);
  const [photoAiBusy, setPhotoAiBusy] = useState(false);
  const cityCar = supportsIndependentWrap(vehicle);
  const zones = getVehicleInteractiveZones(vehicle);
  const [currentZone, setCurrentZone] = useState(activeZone || zones[0]?.id);
  const activeZoneData = zones.find((zone) => zone.id === currentZone);
  const variants = activeZoneData?.variants || [];
  const selectedVariant = activeZoneData && zoneSelections[activeZoneData.id];

  const visibleVariants = useMemo(() => variants.filter((variant) => {
    const matchesFinish = finishFilter === 'all' || variant.finish === finishFilter || variant.surfaceFinish === finishFilter;
    const matchesSeries = (variant.series || 'legacy') === seriesFilter;
    const matchesView = Boolean(variant.views?.front || variant.views?.rear);
    const query = search.trim().toLowerCase();
    return matchesView && matchesSeries && matchesFinish && (!query || `${variant.label} ${variant.code}`.toLowerCase().includes(query));
  }), [variants, finishFilter, search, seriesFilter]);

  useEffect(() => { if (carouselRef.current) carouselRef.current.scrollLeft = 0; }, [currentZone, finishFilter, search, seriesFilter]);
  const overlays = cityCar ? [...getVehicleWrapOverlays(vehicle,zoneSelections,view), ...getVehicleGlassOverlays(vehicle,tinting,view)] : [];
  const tintZone = currentZone === 'vetri' || currentZone === 'fari';
  const tintOptions = currentZone === 'vetri' ? TINTING_VETRI : TINTING_FARI;
  const selectTint = currentZone === 'vetri' ? onSelectVetri : onSelectFari;
  const zoneButtons = cityCar ? [
    ...zones.map(zone => ({id:zone.id,label:zone.label,configured:Boolean(zoneSelections[zone.id]),zone})),
    {id:'fari',label:'Fari posteriori',configured:Boolean(tinting.fari)},
    {id:'vetri',label:'Finestrini posteriori',configured:Boolean(tinting.vetri)},
    {id:'graphics',label:'Grafiche e logo',configured:Boolean(zoneSelections.graphics)},
  ] : [];
  const changeZone = item => {
    setCurrentZone(item.id);
    if (window.matchMedia('(max-width: 1023px) and (orientation: portrait)').matches) {
      if (zoneScrollFrame.current !== null) cancelAnimationFrame(zoneScrollFrame.current);
      zoneScrollFrame.current = requestAnimationFrame(() => {
        zoneScrollFrame.current = null;
        const controls = zoneControlsRef.current;
        const preview = previewRef.current;
        if (!controls || !preview) return;
        const top = window.scrollY + controls.getBoundingClientRect().top - preview.getBoundingClientRect().height - 12;
        window.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      });
    }
    setSearch('');
    setFinishFilter('all');
    const chosen=zoneSelections[item.id];
    if(chosen) setSeriesFilter(chosen.series || 'legacy');
    else if((vehicle==='suv'||vehicle==='station_wagon'||vehicle==='minibus'||item.id==='full_wrap') && seriesFilter==='legacy') setSeriesFilter('2080');
    // Only the hood has no rear-facing asset. Other catalog colors never switch views.
    if(item.zone && !item.zone.variants.some(variant=>variant.views?.[view])) onViewChange(view==='front'?'rear':'front');
  };
  const displayFinish = variant => [...new Set([variant.finish,variant.surfaceFinish].filter(Boolean))]
    .map(f=>CATALOG_FINISHES[f]||f).join(' · ');


  useEffect(() => () => {
    if (uploadedPhoto?.url) URL.revokeObjectURL(uploadedPhoto.url);
  }, [uploadedPhoto]);
  useEffect(() => () => {
    if (photoGraphics?.url) URL.revokeObjectURL(photoGraphics.url);
  }, [photoGraphics]);

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return;
    if (uploadedPhoto?.url) URL.revokeObjectURL(uploadedPhoto.url);
    if (photoGraphics?.url) URL.revokeObjectURL(photoGraphics.url);
    setUploadedPhoto({ file, name: file.name, type: file.type, size: file.size, url: URL.createObjectURL(file) });
    setModifiedPhoto(null);
    setPhotoGraphics(null);
    setPhotoMask(null);
    setPhotoMaskPoints([]);
    setPhotoSelections({});
    setPhotoErrors([]);
    setPhotoNotes('');
  };

  const clearUploadedPhoto = () => {
    if (uploadedPhoto?.url) URL.revokeObjectURL(uploadedPhoto.url);
    setUploadedPhoto(null);
    setModifiedPhoto(null);
    if (photoGraphics?.url) URL.revokeObjectURL(photoGraphics.url);
    setPhotoGraphics(null);
    setPhotoMask(null);
    setPhotoMaskPoints([]);
    setPhotoSelections({});
    setPhotoErrors([]);
    setPhotoNotes('');
    setAiNotice('');
    setPendingAiRequest(null);
  };

  const activePhotoZoneData = PHOTO_CUSTOMIZATION_ZONES.find((zone) => zone.id === activePhotoZone);
  const activePhotoFilm = FILM_LIST.find((film) => film.id === photoFinish) || FILM_LIST[0];
  const activePhotoSelection = photoSelections[activePhotoZone];
  const setPhotoSelection = (selection) => {
    setPhotoSelections((current) => ({
      ...current,
      [activePhotoZone]: { zoneId: activePhotoZone, kind: activePhotoZoneData?.kind, ...selection },
    }));
    setAiNotice('');
  };

  const handleGraphicsChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return;
    if (photoGraphics?.url) URL.revokeObjectURL(photoGraphics.url);
    const graphic = { file, name: file.name, url: URL.createObjectURL(file) };
    setPhotoGraphics(graphic);
    setPhotoSelections((current) => ({ ...current, graphics: { zoneId: 'graphics', kind: 'graphic', graphicName: graphic.name, graphicFile: file } }));
    setAiNotice('');
  };

  const requestPhotoPreview = () => {
    if (!uploadedPhoto) return;
    const request = createPhotoPreviewRequest({ photo: uploadedPhoto, vehicle, selections: photoSelections, notes: photoNotes, maskFile: photoMask, maskPoints: photoMaskPoints });
    generatePhotoPreview(request).then((result) => {
      if (result.status === 'invalid') {
        setPhotoErrors(result.errors);
        setPendingAiRequest(null);
        setAiNotice('Completa i dati richiesti prima di generare l’anteprima.');
        return;
      }
      setPhotoErrors([]);
      setPendingAiRequest(result.request);
      setPhotoAiBusy(true);
      setModifiedPhoto(null);
      setAiNotice('Configurazione pronta. Invio della richiesta al servizio AI…');
      return axios.post(photoAiEndpoint, buildPhotoPreviewFormData(result.request), {
        withCredentials: true,
        timeout: 120000,
      });
    }).then((response) => {
      const generated = response?.data?.modified_image;
      if (!generated?.base64 || !generated?.content_type) {
        setAiNotice('Il servizio non ha restituito un’immagine: nessun risultato è stato simulato.');
        return;
      }
      setModifiedPhoto({ url: `data:${generated.content_type};base64,${generated.base64}` });
      setAiNotice('Anteprima AI ricevuta. Puoi confrontarla nello slider Prima/Dopo.');
    }).catch((error) => {
      const detail = error.response?.data?.detail;
      setModifiedPhoto(null);
      setAiNotice(detail || 'Impossibile generare l’anteprima AI. Riprova più tardi.');
    }).finally(() => {
      setPhotoAiBusy(false);
    });
  };

  const beforePreview = (
    <VehiclePreview vehicleType={vehicle} view={view} assets={assets} />
  );
  const graphic=zoneSelections.graphics;
  const saveGraphic=g=>{
    const next=buildVehicleGraphic(vehicle,g);
    if(next)onColorChange('graphics',next);
  };
  const editSelected=axis=>{
    if(!graphic||!selectedGraphicItem)return;
    const item=selectedGraphicItem;
    if(!axis){
      const positions={...graphic.layout?.[view]};
      delete positions[item];
      saveGraphic({...graphic,layout:{...graphic.layout,[view]:positions}});
      return;
    }
    const position=graphicPlacement(graphic,view,item,vehicle);
    saveGraphic(withGraphicPlacement(graphic,view,item,{...position,[axis]:!position[axis]},vehicle));
  };
  const preview=(editable,fullscreen=false)=>(
    <VehiclePreview vehicleType={vehicle} view={view} assets={assets} overlays={overlays}
      editGraphics={editable} fullscreen={fullscreen}
      selectedGraphicItem={selectedGraphicItem} onSelectGraphicItem={setSelectedGraphicItem}
      onGraphicChange={saveGraphic} />
  );

  const afterPreview=preview(cityCar&&currentZone==='graphics'&&!compare&&!uploadedPhoto);
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="wrap-layout grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]"
    >
      <section ref={previewRef} className="order-1 sticky top-0 z-20 self-start min-w-0 overflow-hidden rounded-2xl border border-[#938c86] bg-[#aaa49f] shadow-[0_16px_40px_rgba(0,0,0,0.22)]">
        <div className={`wrap-preview-image relative w-full min-w-0 overflow-hidden ${expanded ? "aspect-[4/3] lg:aspect-[16/10]" : "aspect-[4/3] lg:aspect-[16/10]"}`}>
          {uploadedPhoto ? (
            <div className="relative h-full w-full bg-white">
              {modifiedPhoto ? (
                <BeforeAfterSlider
                  before={<img src={uploadedPhoto.url} alt="Foto originale caricata" className="h-full w-full object-contain" />}
                  after={<img src={modifiedPhoto.url} alt="Anteprima AI modificata" className="h-full w-full object-contain" />}
                />
              ) : <img src={uploadedPhoto.url} alt="Foto caricata del veicolo" className="h-full w-full object-contain" />}
              {!modifiedPhoto && <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-3 py-1.5 text-center text-xs text-white">Anteprima foto · personalizzazione AI non ancora attiva</div>}
            </div>
          ) : (
            compare && overlays.length > 0 ? <BeforeAfterSlider before={beforePreview} after={afterPreview} /> : <div ref={navigation.viewport} className="absolute inset-0 overflow-hidden" data-testid="zoomable-preview"
              style={{touchAction:'none',cursor:zoom>1?'grab':'default',userSelect:'none',WebkitUserSelect:'none',WebkitTouchCallout:'none'}} onContextMenu={currentZone==='graphics'?e=>e.preventDefault():undefined} {...navigation.handlers}>
              <div className="absolute inset-0" style={{transform:`translate(${camera.x}px,${camera.y}px) scale(${zoom*1.12})`}}>{afterPreview}</div>
            </div>
          )}
        </div>
        <div style={previewFloorStyle(cityCar && !uploadedPhoto, !compare)} className="px-1 text-[#282522]">
        <div className={`flex flex-wrap items-center justify-between gap-1 px-1 py-2 text-xs ${PREVIEW_TOOL_DIVIDER}`}>
          <div className="flex gap-2">
            {['front', 'rear'].map((candidate) => (
              <button
                key={candidate}
                type="button"
                onClick={() => { resetZoom(); onViewChange(candidate); }}
                className={`rounded-lg px-3 py-1.5 transition ${view === candidate ? 'border border-transparent bg-[#E0B840] text-[#0D0D1A]' : PREVIEW_TOOL_BUTTON}`}
              >
                {candidate === 'front' ? 'Anteriore' : 'Posteriore'}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => window.confirm('Rimuovere tutte le personalizzazioni?') && onResetAll()} className={`flex items-center gap-1 px-3 py-1.5 ${PREVIEW_TOOL_BUTTON}`}>
            <RotateCcw className="h-4 w-4" /> Ripristina
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1 px-4 pb-2 pt-0.5">
          {!uploadedPhoto && <FullscreenEditor onDeselect={()=>setSelectedGraphicItem(null)} view={view} onViewChange={v=>{setSelectedGraphicItem(null);onViewChange(v);}}
            selected={graphic&&selectedGraphicItem} onFlip={editSelected} onReset={()=>editSelected()}>
            {editable=>preview(editable,true)}
          </FullscreenEditor>}
          {!uploadedPhoto && !compare && <button type="button" onClick={navigation.toggleZoom} className={`px-2 py-1 text-xs ${PREVIEW_TOOL_BUTTON}`}>{zoom>1 ? "Ripristina zoom" : "Zoom 2×"}</button>}
          <span className="hidden landscape:inline text-xs font-semibold text-[#282522]">{price}</span>
          <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePhotoChange} />
          <button type="button" onClick={() => photoInputRef.current?.click()} className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold ${PREVIEW_TOOL_BUTTON}`}>
            <ImagePlus className="h-4 w-4" /> Carica la tua foto
          </button>
          {!uploadedPhoto && overlays.length > 0 && <button type="button" onClick={() => setCompare(value => !value)} className={`px-3 py-2 text-xs ${PREVIEW_TOOL_BUTTON}`}>{compare ? 'Chiudi confronto' : 'Prima / Dopo'}</button>}
          {uploadedPhoto && <button type="button" onClick={clearUploadedPhoto} className={`inline-flex items-center gap-1 px-3 py-2 text-xs ${PREVIEW_TOOL_BUTTON}`}><X className="h-4 w-4" /> Torna al configuratore 2D</button>}
        </div>
        </div>
      </section>

      <aside className="order-2 flex min-w-0 min-h-0 flex-col rounded-2xl border border-[#2A2A3E] bg-[#13131F] p-3 lg:order-2">
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(v => !v)} className="mb-2 flex w-full items-center justify-between text-left">
          <div>
            <h2 className="text-xl font-bold text-white" style={{ fontFamily: 'Barlow Condensed, sans-serif' }}>Personalizza</h2>
            <p className="text-xs text-[#777]">Colori e pellicole · campioni iniziali</p>
          </div>
          <span className="text-sm text-[#E0B840]">{expanded ? "Nascondi ▾" : "Espandi ▴"}</span>
        </button>
        <div hidden={!expanded}>

        {uploadedPhoto && (
          <section className="mb-5 rounded-xl border border-[#E0B840]/50 bg-[#1A1A2E] p-3" aria-label="Personalizzazione foto">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Personalizza la foto</h3>
                <p className="text-[11px] text-[#999]">Seleziona più zone con impostazioni indipendenti.</p>
              </div>
              <span className="rounded-full bg-[#E0B840]/15 px-2 py-1 text-[10px] text-[#E0B840]">Locale</span>
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PHOTO_CUSTOMIZATION_ZONES.map((zone) => (
                <button key={zone.id} type="button" onClick={() => setActivePhotoZone(zone.id)} className={`rounded-lg border px-2 py-2 text-left text-xs transition ${activePhotoZone === zone.id ? 'border-[#E0B840] bg-[#E0B840]/15 text-white' : 'border-[#2A2A3E] text-[#AAA] hover:border-[#666]'}`}>
                  <span className="block truncate">{zone.label}</span>
                  {photoSelections[zone.id] && <span className="text-[10px] text-[#E0B840]">Configurata</span>}
                </button>
              ))}
            </div>

            {activePhotoZoneData?.kind === 'graphic' ? (
              <div className="rounded-lg border border-dashed border-[#555] p-3 text-center">
                <input ref={graphicsInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleGraphicsChange} />
                <button type="button" onClick={() => graphicsInputRef.current?.click()} className="rounded-lg border border-[#E0B840] px-3 py-2 text-xs text-[#E0B840]">Carica grafica</button>
                {photoGraphics && <p className="mt-2 truncate text-[11px] text-[#AAA]">{photoGraphics.name}</p>}
              </div>
            ) : activePhotoZoneData?.kind === 'tint' ? (
              <div>
                <p className="mb-2 text-xs text-[#AAA]">Gradazione disponibile</p>
                <div className="flex flex-wrap gap-2">
                  {activePhotoZoneData.options.map((option) => (
                    <button key={option} type="button" onClick={() => setPhotoSelection({ tint: option })} className={`rounded-lg border px-3 py-2 text-xs ${activePhotoSelection?.tint === option ? 'border-[#E0B840] bg-[#E0B840]/15 text-white' : 'border-[#2A2A3E] text-[#AAA]'}`}>{option}</button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-2 block text-xs text-[#AAA]">Finitura
                  <select value={photoFinish} onChange={(event) => setPhotoFinish(event.target.value)} className="mt-1 w-full rounded-lg border border-[#2A2A3E] bg-[#13131F] px-2 py-2 text-xs text-white">
                    {FILM_LIST.map((film) => <option key={film.id} value={film.id}>{film.label}</option>)}
                  </select>
                </label>
                <div className="grid max-h-32 grid-cols-5 gap-2 overflow-y-auto">
                  {activePhotoFilm.colors.map((color) => (
                    <button key={`${activePhotoFilm.id}-${color.id}`} type="button" title={color.label} onClick={() => setPhotoSelection({ finish: activePhotoFilm.id, colorId: color.id, colorLabel: color.label })} className={`flex flex-col items-center gap-1 rounded-lg p-1 ${activePhotoSelection?.colorId === color.id && activePhotoSelection?.finish === activePhotoFilm.id ? 'bg-[#E0B840]/15 ring-1 ring-[#E0B840]' : ''}`}>
                      <span className="h-7 w-7 rounded-full border border-white/20" style={{ background: color.hex }} />
                      <span className="max-w-full truncate text-[9px] text-[#AAA]">{color.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <PhotoMaskEditor imageUrl={uploadedPhoto.url} onMaskChange={(file, points) => { setPhotoMask(file); setPhotoMaskPoints(points); setAiNotice(''); }} />
            {photoMask && <p className="mt-2 rounded-lg bg-[#E0B840]/10 px-2 py-2 text-[11px] text-[#E0B840]">Maschera PNG pronta ({photoMaskPoints.length} punti). Il riconoscimento automatico delle superfici sarà collegato in seguito.</p>}
            <label className="mt-3 block text-xs text-[#AAA]">Note aggiuntive (opzionale)
              <textarea value={photoNotes} onChange={(event) => setPhotoNotes(event.target.value.slice(0, 500))} rows={2} placeholder="Indicazioni per il futuro motore AI" className="mt-1 w-full resize-none rounded-lg border border-[#2A2A3E] bg-[#13131F] px-2 py-2 text-xs text-white placeholder:text-[#666]" />
            </label>
            {photoErrors.length > 0 && <ul className="mt-2 space-y-1 rounded-lg border border-red-400/40 bg-red-950/20 px-3 py-2 text-[11px] text-red-200" role="alert">{photoErrors.map((error) => <li key={error}>• {error}</li>)}</ul>}
            <button type="button" onClick={requestPhotoPreview} disabled={photoAiBusy} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#E0B840] px-3 py-2 text-xs font-semibold text-[#0D0D1A] transition hover:bg-[#F0CC50] disabled:cursor-wait disabled:opacity-60">
              <Sparkles className="h-4 w-4" /> Genera anteprima AI
            </button>
            {aiNotice && <p className="mt-2 rounded-lg bg-[#2A2A3E] px-2 py-2 text-[11px] text-[#E0B840]" role="status">{aiNotice}</p>}
            {pendingAiRequest && <div className="mt-2 rounded-lg border border-[#2A2A3E] px-3 py-2 text-[10px] text-[#AAA]">
              <p className="font-semibold text-[#E0B840]">Riepilogo richiesta pronta</p>
              <p>{pendingAiRequest.zones.length} zone · foto: {pendingAiRequest.sourceImage.name}</p>
              <p className="truncate">Zone: {pendingAiRequest.zones.map((zone) => zone.zoneId).join(', ')}</p>
              {pendingAiRequest.notes && <p className="truncate">Note: {pendingAiRequest.notes}</p>}
            </div>}
          </section>
        )}

      {cityCar && <div className="mb-5">
        {!CITY_CAR_FULL_WRAP_AVAILABLE && <p className="mb-2 text-xs text-[#AAA]">Full wrap · in arrivo</p>}
        <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Zone da personalizzare">
          {zoneButtons.map(item=>{
            const active=currentZone===item.id;
            return <div key={item.id} className="relative min-w-0"><button type="button" onClick={()=>changeZone(item)}
              aria-pressed={active} aria-label={item.label+(item.configured?', personalizzata':', non personalizzata')}
              className={`relative flex h-full w-full min-h-[76px] min-w-0 flex-col items-center justify-center gap-2 rounded-xl border px-1.5 py-3 text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0B840] ${active?'border-[#E0B840] bg-[#E0B840]/10 text-white':'border-[#2A2A3E] bg-[#191929] text-[#D2D2DE] hover:border-[#666]'}`}>
              <span aria-hidden="true" className={`block h-3 w-3 shrink-0 rounded-full border ${item.configured?'border-[#E0B840] bg-[#E0B840] shadow-[0_0_8px_rgba(224,184,64,0.35)]':'border-[#77778A] bg-transparent'}`}/>
              <span className="text-xs font-medium leading-tight">{item.label}</span>
            </button>
            {item.configured && <button type="button" aria-label={'Rimuovi personalizzazione: '+item.label} title={'Rimuovi '+item.label}
              onClick={()=>{if(item.id==='vetri') onSelectVetri(null); else if(item.id==='fari') onSelectFari(null); else onResetZone(item.id);}}
              className="absolute right-0 top-0 z-10 flex h-9 w-9 items-center justify-center rounded-lg text-[#E0B840] hover:bg-[#E0B840]/15 focus-visible:outline focus-visible:outline-[#E0B840]">
              <X className="h-4 w-4" aria-hidden="true"/>
            </button>}
            </div>;
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] text-[#AAA]"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#E0B840]"/> Personalizzazione applicata</span>
          {selectedVariant && <button type="button" onClick={()=>onResetZone(currentZone)}
            className="rounded-lg px-2 py-1 text-[11px] font-medium text-[#E0B840] hover:bg-[#E0B840]/10">
            {currentZone!=='full_wrap' && zoneSelections.full_wrap?'Ripristina al full wrap':currentZone==='full_wrap'?'Rimuovi full wrap':'Rimuovi zona'}
          </button>}
        </div>
      </div>}
        <div ref={zoneControlsRef}>
        {currentZone==='graphics' ? <CityGraphicPanel vehicle={vehicle} selection={zoneSelections.graphics} view={view} onViewChange={onViewChange} selectedItem={selectedGraphicItem} onSelectItem={setSelectedGraphicItem} onChange={g=>onColorChange('graphics',g)} onRemove={()=>onResetZone('graphics')}/> : tintZone ? <div className="space-y-2">
          <p className="text-sm text-white">{currentZone === 'vetri' ? 'Oscuramento vetri posteriori' : 'Pellicole fari posteriori'}</p>
          <p className="text-xs text-[#AAA]">{currentZone === 'vetri' ? 'VLT: percentuale di luce trasmessa dalla pellicola.' : 'Anteprima estetica; verificare omologazione e conformità prima dell’uso su strada.'}</p>
          <div className="grid grid-cols-4 gap-1">
          {[{id:null,label:'Originale',price:0}, ...tintOptions].map(option => {
            const selected = (tinting[currentZone] || null) === option.id;
            const shade = option.id === null ? '#DDDDDD' : ({5:'#111111',15:'#303030',20:'#484848',25:'#333333',35:'#555555',50:'#888888'}[option.assetCode || option.vlt] || '#777777');
            return <button key={option.id || 'none'} type="button" aria-pressed={selected} title={option.description || option.label} onClick={() => selectTint(option.id)} className={`flex min-w-0 flex-col items-center gap-1 rounded-lg border p-2 text-center text-xs ${selected ? 'border-[#E0B840] bg-[#E0B840]/10 text-white' : 'border-[#2A2A3E] text-[#AAA]'}`}><span className="h-9 w-9 rounded-full border border-white/30" style={{background:shade}}/><span>{option.vlt ? option.vlt+'%' : option.label}</span>{selected && <span className="text-[#E0B840]">✓</span>}</button>;
          })}
          </div><p className="text-[10px] text-[#AAA]">Campioni indicativi · {currentZone === 'fari' ? 'codici asset originali; prezzo da listino.' : 'resa effettiva visibile sul veicolo.'}</p>
        </div> : <>
        <label className="mb-3 block text-xs text-[#AAA]">
          Serie
          <select value={seriesFilter} onChange={event=>{setSeriesFilter(event.target.value);setFinishFilter('all');}} className="mt-1 block w-full rounded-lg border border-[#444] bg-[#1A1A2E] p-2 text-white">
            {CATALOG_SERIES.filter(s=>(vehicle!=='suv'&&vehicle!=='station_wagon'&&vehicle!=='minibus'&&currentZone!=='full_wrap')||s.id!=='legacy').map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        {seriesFilter==='1080' && <p className="mb-2 text-xs text-[#AAA]">Serie storica: disponibilità da confermare con l’installatore.</p>}
        <label className="mb-3 block text-xs text-[#AAA]">
          Finitura
          <div className="mt-1 flex flex-wrap gap-2">
            {['all', ...Object.keys(CATALOG_FINISHES)].map(f => <button key={f} type="button" disabled={f !== 'all' && !variants.some(v => (v.series||'legacy')===seriesFilter&&(v.finish === f||v.surfaceFinish === f))} onClick={() => setFinishFilter(f)} className={`rounded-lg border px-3 py-2 text-xs disabled:opacity-40 ${finishFilter === f ? 'bg-[#E0B840] text-[#0D0D1A]' : 'border-[#444] text-white'}`}>{f === 'all' ? 'Tutte' : CATALOG_FINISHES[f] || f}</button>)}
          </div>
        </label>
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cerca nome o codice colore" className="mb-4 w-full rounded-lg border border-[#2A2A3E] bg-[#1A1A2E] px-3 py-2 text-sm text-white placeholder:text-[#666] outline-none focus:border-[#E0B840]" />
        <p className="mb-3 text-xs text-[#AAA]">
          {selectedVariant ? <>Pellicola attiva: <span className="font-semibold text-[#E0B840]">{selectedVariant.label}</span> · {selectedVariant.code} · {displayFinish(selectedVariant)}</> : currentZone!=='full_wrap' && zoneSelections.full_wrap ? 'Questa zona segue il full wrap. Scegli una pellicola per personalizzarla.' : 'Seleziona una pellicola per questa zona.'}
        </p>

        <div className="mb-2 rounded-xl border border-[#2A2A3E] bg-[#1A1A2E] p-2">
          <p className="mb-2 text-xs text-[#AAA]">Scorri i codici pellicola →</p>
          <div ref={carouselRef} className="flex gap-2 overflow-x-auto snap-x snap-mandatory pb-2">
            {visibleVariants.map((variant) => {
              const isSelected = selectedVariant?.id === variant.id;
              return (
                <button key={variant.id} type="button" onClick={() => { if (!variant.views?.[view]) onViewChange(variant.views.front ? 'front' : 'rear'); onColorChange(currentZone, variant); }} aria-pressed={isSelected} title={`${variant.label} · ${variant.code} · ${displayFinish(variant)}`} className={`group flex w-20 shrink-0 snap-start flex-col items-center gap-1 rounded-lg p-1 ${isSelected ? 'bg-[#E0B840]/15 ring-1 ring-[#E0B840]' : ''}`}>
                  <span className={`flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 ${isSelected ? 'border-[#E0B840]' : 'border-white/30'}`} style={filmSwatchStyle(variant)} />
                  <span className="max-w-full truncate text-[10px] text-white">{variant.label}</span>
                  <span className="max-w-full truncate text-[10px] text-[#AAA]">{variant.code}</span>
                </button>
              );
            })}
          </div>

          {seriesFilter!=='legacy' && <p className="text-[10px] text-[#AAA]">Simulazione 2D indicativa di colore, riflessi e texture. Verificare su campione fisico.</p>}
          {currentZone==='full_wrap' && <p className="text-[10px] text-[#AAA]">Il full wrap è il colore di base. Specchietti, cofano e tetto possono avere una pellicola a contrasto.</p>}
          {visibleVariants.length === 0 && <p className="py-4 text-center text-xs text-[#777]">Nessuna variante reale corrisponde ai filtri selezionati.</p>}
        </div>

        </>}
        </div>
        </div>
      </aside>


    </motion.div>
  );
};

export default Personalize;

