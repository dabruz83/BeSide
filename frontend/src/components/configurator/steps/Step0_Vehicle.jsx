import { useState } from 'react';
import { motion } from 'framer-motion';
import { COMMERCIAL_IDS, isCommercial } from '../data/commercialAssets';
import { VEHICLE_CATEGORIES } from '../data/vehicles';

const DISPLAY_ORDER = ['minibus', 'suv', 'city_car', 'station_wagon', 'van'];

export const Step0_Vehicle = ({ selectedVehicle, onSelect }) => {
 const [commercial,setCommercial]=useState(isCommercial(selectedVehicle));
 return (
  <motion.div
    initial={{ opacity: 0, x: 20 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -20 }}
    className="space-y-3"
  >
    <div>
      <h2 className="text-2xl font-bold text-white mb-2" style={{ fontFamily: 'Barlow Condensed, sans-serif' }}>
        Seleziona il Veicolo
      </h2>
      <p className="text-[#AAA] text-sm">
        Scegli la categoria del tuo veicolo.
      </p>
    </div>

    <div className="relative overflow-visible rounded-2xl bg-gradient-to-b from-[#1a1a2a] via-[#10101b] to-[#08080f] px-1 py-2 md:px-8 md:py-10">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E0B840]/10 blur-3xl" />
      <div className="grid grid-cols-1 gap-1 md:grid-cols-5 md:items-end md:gap-3 lg:gap-5">
      {DISPLAY_ORDER.map((vehicleId) => {
        const vehicle = VEHICLE_CATEGORIES.find((item) => item.id === vehicleId);
        if (!vehicle) return null;
        const isSelected = selectedVehicle === vehicle.id || (vehicle.id === 'van' && isCommercial(selectedVehicle));
        const position = {
          minibus: 'md:translate-y-8 md:scale-[0.88]',
          suv: 'md:translate-y-3 md:scale-[0.96]',
          city_car: 'md:-translate-y-3 md:scale-105',
          station_wagon: 'md:translate-y-3 md:scale-[0.96]',
          van: 'md:translate-y-8 md:scale-[0.88]',
        }[vehicle.id];
        return (
          <motion.button
            key={vehicle.id}
            type="button"
            onClick={() => vehicle.id === 'van' ? setCommercial(v=>!v) : (setCommercial(false), onSelect(vehicle.id))}
            className={`relative z-10 grid grid-cols-[112px_minmax(0,1fr)] items-center gap-x-3 md:block w-full rounded-xl border-2 p-2 text-left transition-all duration-300 md:p-2 lg:p-3 drop-shadow-2xl hover:brightness-110 ${position} ${isSelected ? 'md:z-30 md:scale-[1.04]' : ''} ${
              isSelected
                ? 'bg-[#E0B840]/10 border-[#E0B840] shadow-[0_0_28px_rgba(224,184,64,0.28)]'
                : 'border-transparent bg-transparent hover:border-[#E0B840]/30'
            }`}
            data-testid={`vehicle-category-${vehicle.id}`}
          >
            <span className={`hidden md:block absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded-full ${
              isSelected ? 'bg-[#E0B840] text-[#0D0D1A]' : 'bg-[#2A2A3E] text-[#666]'
            }`}>
              {vehicle.badge}
            </span>
            <div className="row-span-2 md:mb-2 flex h-[clamp(56px,8.5dvh,76px)] items-center justify-center rounded-lg bg-[#0D0D1A]/35 md:h-32 lg:h-36">
              <img src={vehicle.id === "city_car" ? "/assets/vehicles/city-car/base/colors/Hatchback bianco.png" : vehicle.home} alt={vehicle.name} className={`w-full h-full object-contain ${["city_car","station_wagon","van"].includes(vehicle.id) ? "-scale-x-100" : ""}`} />
            </div>
            <div className={`font-semibold ${isSelected ? 'text-white' : 'text-[#AAA]'}`}>{vehicle.id === 'van' ? 'Veicoli commerciali' : vehicle.name}</div>
            <div className="text-xs text-[#999]">{vehicle.description}</div>
          </motion.button>
        );
      })}
      </div>
    </div>
    {commercial && <section className="space-y-3">
      <h3 className="text-white font-semibold">Tipologia commerciale</h3>
      <div className="grid gap-2 md:grid-cols-3">
        {COMMERCIAL_IDS.map(id=>{ const item=VEHICLE_CATEGORIES.find(v=>v.id===id); return <button key={id} type="button" onClick={()=>onSelect(id)} aria-pressed={selectedVehicle===id}
          className={`grid grid-cols-[112px_minmax(0,1fr)] items-center gap-x-3 rounded-xl border p-2 text-left transition hover:border-[#E0B840] ${selectedVehicle===id?'border-[#E0B840]':'border-[#2A2A3E]'}`}>
          <img src={item.home} alt={item.label} className="row-span-2 h-[70px] w-full rounded-lg bg-white object-contain" />
          <span className="font-semibold text-white">{item.label}</span><p className="text-xs text-[#AAA]">{item.description}</p>
        </button>; })}
      </div>
    </section>}
  </motion.div>
); };

export default Step0_Vehicle;
