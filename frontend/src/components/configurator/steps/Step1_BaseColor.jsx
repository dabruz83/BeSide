import { motion } from 'framer-motion';
import { COMMERCIAL_COLORS, isCommercial } from '../data/commercialAssets';
import { BASE_COLORS } from '../data/colors';
import { ColorSwatch } from '../ui/ColorSwatch';

export const Step1_BaseColor = ({ vehicle, selectedColor, onSelect }) => {
  const colors = isCommercial(vehicle) ? (vehicle==='commercial_compact'?COMMERCIAL_COLORS:COMMERCIAL_COLORS.slice(0,1)) : ['city_car','suv','station_wagon','minibus'].includes(vehicle) ? BASE_COLORS.filter(c => c.id !== 'grigio_scuro').map(c => c.id === 'grigio_chiaro' ? { ...c, id: 'grigio', label: 'Grigio' } : c) : BASE_COLORS;
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div>
        <h2 className="text-2xl font-bold text-white mb-2" style={{ fontFamily: 'Barlow Condensed, sans-serif' }}>
          Colore Attuale
        </h2>
        <p className="text-[#AAA] text-sm">
          Qual è il colore attuale della carrozzeria del veicolo?
        </p>
      </div>

      <div className="rounded-xl border border-[#2A2A3E] bg-[#1A1A2E] p-4 lg:p-5">
        <div className="grid grid-cols-3 justify-items-center gap-x-3 gap-y-4 lg:grid-cols-2 lg:gap-x-5 lg:gap-y-5">
          {colors.map((color) => (
            <ColorSwatch
              key={color.id}
              color={color}
              isSelected={selectedColor?.id === color.id}
              onClick={() => onSelect(color)}
              size="sm"
            />
          ))}
        </div>
      </div>

      {selectedColor && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center text-sm text-[#AAA]"
        >
          Colore selezionato: <span className="text-[#E0B840] font-semibold">{selectedColor.label}</span>
        </motion.div>
      )}
    </motion.div>
  );
};

export default Step1_BaseColor;
