import { useState, useEffect, useRef, useMemo } from 'react';
import axios from 'axios';
import { API, useAuth } from '@/App';
import { VEHICLES } from './data/vehicles';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, RotateCcw, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';

// Hooks
import { useConfigurator } from './hooks/useConfigurator';

// UI Components
import { StepIndicator } from './ui/StepIndicator';
import { PriceTag } from './ui/PriceTag';
import { previewFloorStyle, PREVIEW_TOOL_DIVIDER, PREVIEW_TOOL_BUTTON } from './ui/previewChrome';

// Preview
import { VehiclePreview } from './preview/VehiclePreview';

// Steps
import { Step0_Vehicle } from './steps/Step0_Vehicle';
import { Step1_BaseColor } from './steps/Step1_BaseColor';
import { Personalize } from './steps/Personalize';
import { CommercialPersonalize } from './steps/CommercialPersonalize';
import { PriceSelectionPanel } from './ui/PriceSelectionPanel';
import { isCommercial, commercialBaseAssets, commercialFinalAssets, commercialOverlays } from './data/commercialAssets';
import {commercialQuoteArtwork} from './utils/commercialQuote';
import { calculateManualPrice, formatEstimate, requestLines, VEHICLE_PRICE_IDS } from './utils/manualPricing';
import { Step4_Tinting } from './steps/Step4_Tinting';
import { Step5_Booking } from './steps/Step5_Booking';
import { Step6_Summary } from './steps/Step6_Summary';
import {supportsIndependentWrap,getVehicleBaseColors,getVehicleWrapOverlays,getVehicleGlassOverlays} from './data/vehicleRenderProfiles';

export const WrapConfigurator = ({ publicToken = null }) => {
  const { state, canProceed, actions } = useConfigurator(publicToken || 'professional');
  const pricingUrl = API+'/wrap-pricing'+(publicToken ? '/public/'+encodeURIComponent(publicToken) : '');
  const [submitted,setSubmitted]=useState(false);
  const {user}=useAuth();
  const [priceList,setPriceList]=useState(null);
  const [pricingLoading,setPricingLoading]=useState(true);
  const [pricingError,setPricingError]=useState(false);
  useEffect(()=>{
    let active=true;setPriceList(null);setPricingLoading(true);setPricingError(false);
    axios.get(pricingUrl).then(r=>{if(active)setPriceList(r.data);}).catch(()=>{if(active)setPricingError(true);}).finally(()=>{if(active)setPricingLoading(false);});
    return ()=>{active=false;};
  },[user?.company_id,pricingUrl]);
  const estimate=useMemo(()=>calculateManualPrice(state,priceList),[state,priceList]);
  const price=formatEstimate(estimate);
  const commercial=isCommercial(state.vehicle);
  const isVehicleSelection = state.step === 0;
  const isBaseColorStep = state.step === 1;
  const isPersonalizeStep = state.step === 2;
  const selectedVehicleAssets = state.vehicle ? VEHICLES[state.vehicle]?.assets : null;
  const selectedBaseAsset = supportsIndependentWrap(state.vehicle)
    ? getVehicleBaseColors(state.vehicle).find((color) => color.id === state.baseColor?.id)
    : null;
  const previewAssets = commercial ? commercialBaseAssets(state.vehicle,state.baseColor?.id) : selectedVehicleAssets
    ? { ...selectedVehicleAssets, ...(selectedBaseAsset?.front ? { front: selectedBaseAsset.front } : {}), ...(selectedBaseAsset?.rear ? { rear: selectedBaseAsset.rear } : {}) }
    : null;
  const [previewView, setPreviewView] = useState(() => { try { return sessionStorage.getItem('beside:wrap-view') === 'rear' ? 'rear' : 'front'; } catch { return 'front'; } });
  useEffect(() => { try { sessionStorage.setItem('beside:wrap-view', previewView); } catch {} }, [previewView]);
  const [showPreview, setShowPreview] = useState(true);

  const mainRef = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    mainRef.current?.scrollIntoView({ block: 'start' });
  }, [state.step]);
  const handleVehicleSelect = (vehicleId) => {
    setPreviewView('front');
    setShowPreview(true);
    actions.setVehicle(vehicleId);
    actions.nextStep();
  };

  // Handle step navigation
  const handleNext = () => {
    if (canProceed[state.step]) {
      actions.nextStep();
    }
  };

  const handlePrev = () => {
    actions.prevStep();
  };

  // Toggle preview view
  const togglePreviewView = () => {
    setPreviewView(prev => prev === 'rear' ? 'front' : 'rear');
  };

  const [saving, setSaving] = useState(false);
  const handleSendQuote = async () => {
    if (saving || submitted || pricingLoading || pricingError || (!publicToken && !['owner','admin','member'].includes(user?.role))) return;
    if (!state.gdprConsent || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.customerEmail)) {
      toast.error('Inserisci una email valida e conferma il consenso.'); return;
    }
    const lines=requestLines(state,priceList);
    if(!lines.length){toast.error('Seleziona almeno una lavorazione.');return;}
    setSaving(true);
    try {
      const payload={vehicle:VEHICLE_PRICE_IDS[state.vehicle],lines,email:state.customerEmail,
        base_color:state.baseColor?.label||'',booking_date:state.booking.date||'',booking_time:state.booking.time||'',
        ...(commercial?commercialQuoteArtwork(state.zoneSelections.graphics):{graphics_notes:state.zoneSelections.graphics?.notes||'',graphics_logo:supportsIndependentWrap(state.vehicle)?state.zoneSelections.graphics?.logo?.data||'':''}),consent:true};
      const {data:checked}=await axios.post(pricingUrl+'/estimate',{vehicle:payload.vehicle,lines});
      if(checked.mode!==estimate.mode||checked.min_cents!==estimate.min_cents||checked.max_cents!==estimate.max_cents){
        const {data}=await axios.get(pricingUrl);setPriceList(data);
        toast.info('Il listino è cambiato. Controlla il nuovo totale prima di proseguire.');return;
      }
      if(publicToken || checked.mode!=='fixed' || ((commercial||supportsIndependentWrap(state.vehicle))&&state.zoneSelections.graphics)){
        await axios.post(pricingUrl+'/requests',{...payload,expected_estimate:{mode:checked.mode,min_cents:checked.min_cents,max_cents:checked.max_cents}});
        if(publicToken)setSubmitted(true);
        toast.success(publicToken?'Richiesta ricevuta dall’installatore. Nessun pagamento effettuato.':'Richiesta salvata nel listino aziendale. Nessun preventivo vincolante o pagamento è stato inviato.');
        return;
      }
      const {data}=await axios.post(`${API}/jobs`,{
        client_name:state.customerEmail,client_email:state.customerEmail,
        job_type:commercial?'wrap_commercial':lines.some(line=>line.series==='Protection Wrap Film')?'ppf_partial':'wrap_decorative',
        vehicle_type:commercial?'van':state.vehicle==='suv'?'suv':state.vehicle==='minibus'?'van':'sedan',
        vehicle_info:VEHICLES[state.vehicle]?.label||state.vehicle,
        quote_amount:checked.min_cents/100,hours_worked:0,materials_cost:0,is_quote:true,
        notes:JSON.stringify({configurazione:payload,prezzo:{mode:checked.mode,min_cents:checked.min_cents},appuntamento:'preferenza da confermare'}),
      });
      const sent=await axios.post(`${API}/jobs/${data.job_id}/send-quote`);
      toast.success(sent.data.message);
    } catch (error) {
      toast.error(typeof error.response?.data?.detail==='string'?error.response.data.detail:'Salvataggio non riuscito. Verifica Lavori e richieste prima di riprovare.');
    } finally {setSaving(false);}
  };

  // Render current step
  const renderStep = () => {
    switch (state.step) {
      case 0:
        return (
          <Step0_Vehicle
            selectedVehicle={state.vehicle}
            onSelect={handleVehicleSelect}
          />
        );
      case 1:
        return (
          <Step1_BaseColor
            vehicle={state.vehicle}
            selectedColor={state.baseColor}
            onSelect={(color) => { actions.setBaseColor(color); setPreviewView('front'); actions.nextStep(); }}
          />
        );
      case 2:
        return commercial ? <CommercialPersonalize vehicle={state.vehicle} assets={previewAssets} baseColor={state.baseColor?.id}
          view={previewView} onViewChange={setPreviewView} selections={state.zoneSelections} onSelect={actions.setZoneSelection}
          onReset={actions.resetZone} onResetAll={actions.resetCustomization} /> : <Personalize
          vehicle={state.vehicle}
          view={previewView}
          assets={previewAssets}
          zoneSelections={state.zoneSelections}
          tinting={state.tinting}
          onSelectVetri={actions.setTintingVetri}
          onSelectFari={actions.setTintingFari}
          activeZone="full_wrap"
          selectedFilm={state.film}
          selectedColor={state.filmColor}
          onViewChange={setPreviewView}
          onZoneChange={() => {}}
          onFilmChange={actions.setFilm}
          onColorChange={actions.setZoneSelection}
          onResetZone={actions.resetZone}
          onResetAll={actions.resetCustomization}
          price={price}
          photoAiEndpoint={publicToken ? null : `${API}/configurator/photo-ai/preview`}
        />;
      case 3:
        if(commercial)return <div className="space-y-2 text-white"><h2 className="text-xl font-semibold">Oscuramento</h2><p className="text-sm text-[#AAA]">Le maschere dedicate per i veicoli commerciali non sono ancora disponibili. Prosegui con la prenotazione.</p></div>;
        return (
          <Step4_Tinting
            selectedVetri={state.tinting.vetri}
            selectedFari={state.tinting.fari}
            onSelectVetri={actions.setTintingVetri}
            onSelectFari={actions.setTintingFari}
            onSkip={handleNext}
          />
        );
      case 4:
        return (
          <Step5_Booking
            selectedDate={state.booking.date}
            selectedTime={state.booking.time}
            onSelectDate={actions.setBookingDate}
            onSelectTime={actions.setBookingTime}
          />
        );
      case 5:
        return (
          <Step6_Summary
            state={state}
            price={price}
            onEmailChange={actions.setCustomerEmail}
            onGdprChange={actions.setGdprConsent}
            estimate={estimate}
            saving={saving || pricingLoading || pricingError || submitted || (!publicToken && !['owner','admin','member'].includes(user?.role))}
            publicMode={Boolean(publicToken)} submitted={submitted}
            onSendQuote={handleSendQuote}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className={`min-h-screen bg-[#0D0D1A] ${isPersonalizeStep ? "wrap-personalize" : ""}`}>
      <style>{`
        .wrap-personalize { --wrap-preview-top: 0px; }
        .wrap-personalize > header { position: relative; }
        @media (orientation: landscape) and (max-height: 600px) {
          .wrap-personalize > header { display: none; }
          .wrap-personalize main { padding-top: 4px; }
          .wrap-personalize .wrap-layout { grid-template-columns: minmax(0, 3fr) minmax(220px, 2fr); align-items: start; }
          .wrap-personalize .wrap-preview-image { height: calc(100dvh - 100px); max-height: none; aspect-ratio: auto; }
        }
      `}</style>
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#0D0D1A]/95 backdrop-blur-sm border-b border-[#2A2A3E]">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <h1 
                className="text-2xl font-bold text-white"
                style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
              >
                WRAP<span className="text-[#E0B840]">CONFIG</span>
                {publicToken && <span className="block text-sm break-words">{priceList?.name}</span>}
              </h1>
            </div>

            {/* Price tag */}
            <PriceTag price={price} formatted />
          </div>
        </div>

        {/* Step indicator */}
        <div className="border-t border-[#1A1A2E]">
          <div className="max-w-4xl mx-auto">
            <StepIndicator
              currentStep={state.step}
              maxVisitedStep={state.maxVisitedStep}
              onStepClick={actions.goToStep}
            />
          </div>
        </div>
      </header>

      {/* Main content */}
      <main ref={mainRef} className="max-w-7xl mx-auto px-2 sm:px-4 py-3 scroll-mt-36">
        <div className={isVehicleSelection ? '' : isPersonalizeStep ? '' : isBaseColorStep
          ? 'grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]'
          : 'flex flex-col gap-6 lg:flex-row'}>
          {/* Preview section - Left side on desktop, top on mobile */}
          {!isVehicleSelection && !isPersonalizeStep && <div className={isBaseColorStep ? 'w-full min-w-0 lg:col-span-1' : 'lg:w-1/2 lg:sticky lg:top-40 lg:self-start'}>
            {/* Mobile toggle */}
            <div className="lg:hidden flex items-center justify-between mb-3">
              <span className="text-sm text-[#AAA]">Anteprima</span>
              <button
                onClick={() => setShowPreview(!showPreview)}
                className="flex items-center gap-1 text-sm text-[#E0B840]"
              >
                {showPreview ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {showPreview ? 'Nascondi' : 'Mostra'}
              </button>
            </div>

            <AnimatePresence>
              {(showPreview || window.innerWidth >= 1024) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className={`rounded-2xl border overflow-hidden ${isBaseColorStep
                    ? 'border-[#938c86] shadow-[0_16px_40px_rgba(0,0,0,0.22)]'
                    : 'border-[#1A1A2E] bg-[#0A0A12]'}`}
                >
                  {/* Preview container */}
                  <div className={`relative flex items-center justify-center ${isBaseColorStep
                    ? 'aspect-[16/10] w-full min-w-0 p-2 lg:p-3'
                    : 'aspect-[16/10] p-4'}`}>
                    <VehiclePreview
                      vehicleType={state.vehicle || 'seg_c'}
                      view={previewView}
                      baseColor={state.baseColor?.hex || '#AAAAAA'}
                      filmColor={state.filmColor?.hex}
                      selectedZones={state.zones}
                      assets={commercial && state.step>1 ? commercialFinalAssets(state.vehicle,state.baseColor?.id,state.zoneSelections) : previewAssets}
                      overlays={commercial && state.step>1 ? commercialOverlays(state.vehicle,previewView,state.zoneSelections) : supportsIndependentWrap(state.vehicle) && state.step > 1 ? [...getVehicleWrapOverlays(state.vehicle,state.zoneSelections,previewView), ...getVehicleGlassOverlays(state.vehicle,state.tinting,previewView)] : []}
                      commercialGraphic={commercial&&state.step>1?state.zoneSelections.graphics:null}
                      onZoneClick={state.step === 3 ? actions.toggleZone : undefined}
                      interactive={state.step === 3}
                    />
                  </div>

                  {/* Preview controls: continue the floor under the image. */}
                  <div style={isBaseColorStep ? previewFloorStyle(supportsIndependentWrap(state.vehicle)) : undefined}
                    className={isBaseColorStep ? 'px-1 text-[#282522]' : 'border-t border-[#1A1A2E] bg-[#13131F]'}>
                  <div className={`flex items-center justify-between px-3 py-3 ${isBaseColorStep ? PREVIEW_TOOL_DIVIDER : ''}`}>
                    <span className={`text-xs ${isBaseColorStep ? 'text-[#282522]' : 'text-[#AAA]'}`}>
                      Vista: {previewView === 'rear' ? '3/4 Posteriore' : '3/4 Anteriore'}
                    </span>
                    
                    <motion.button
                      onClick={togglePreviewView}
                      className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors ${isBaseColorStep
                        ? PREVIEW_TOOL_BUTTON
                        : 'bg-[#1A1A2E] text-[#AAA] hover:text-white'}`}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      <RotateCcw className="w-4 h-4" />
                      Ruota
                    </motion.button>
                  </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>}

          {/* Configuration panel - Right side on desktop, bottom on mobile */}
          <div className={isVehicleSelection || isPersonalizeStep ? 'w-full' : isBaseColorStep ? 'w-full lg:col-span-1 lg:flex lg:flex-col' : 'lg:w-1/2'}>
            <div style={isBaseColorStep ? { width: '100%' } : undefined} className={`w-full rounded-2xl border ${isPersonalizeStep ? 'p-0 border-transparent' : 'p-6'} ${isBaseColorStep
              ? 'border-[#2A2A3E] bg-[#13131F] lg:mt-auto'
              : 'border-[#1A1A2E] bg-[#13131F]'}`}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={state.step}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                >
                  {publicToken && pricingError ? <p className="text-white">Configuratore non disponibile.</p> : renderStep()}
                  {state.step >= 2 && <PriceSelectionPanel state={state} priceList={priceList} estimate={estimate} onSelect={actions.setPriceChoice} loading={pricingLoading} error={pricingError}/>}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Navigation buttons */}
            {state.step > 0 && state.step < 5 && (
              <div className="flex items-center justify-between mt-6 gap-4">
                <motion.button
                  onClick={handlePrev}
                  disabled={state.step === 0}
                  className={`
                    flex items-center gap-2 px-6 py-3 rounded-xl font-semibold
                    transition-all
                    ${state.step === 0 
                      ? 'bg-[#1A1A2E] text-[#333] cursor-not-allowed' 
                      : 'bg-[#1A1A2E] text-[#AAA] hover:text-white'
                    }
                  `}
                  whileHover={state.step > 0 ? { scale: 1.02 } : {}}
                  whileTap={state.step > 0 ? { scale: 0.98 } : {}}
                >
                  <ChevronLeft className="w-5 h-5" />
                  Indietro
                </motion.button>

                <motion.button
                  onClick={handleNext}
                  hidden={isBaseColorStep}
                  disabled={!canProceed[state.step]}
                  className={`
                    flex items-center gap-2 px-8 py-3 rounded-xl font-semibold
                    transition-all
                    ${canProceed[state.step]
                      ? 'bg-[#E0B840] text-[#0D0D1A] hover:bg-[#F0CC50]' 
                      : 'bg-[#2A2A3E] text-[#555] cursor-not-allowed'
                    }
                  `}
                  whileHover={canProceed[state.step] ? { scale: 1.02, y: -2 } : {}}
                  whileTap={canProceed[state.step] ? { scale: 0.98 } : {}}
                >
                  Avanti
                  <ChevronRight className="w-5 h-5" />
                </motion.button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default WrapConfigurator;

