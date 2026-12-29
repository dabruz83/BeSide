// The City Car has independent material layers. A whole-car wrap is the default
// material for all its painted surfaces; explicitly selected accents take priority.
import {supportsIndependentWrap} from '../data/renderableVehicles';
export const FULL_WRAP_ACCENT_SERVICES = {
  cofano:'full_wrap_accent_cofano',
  tetto:'full_wrap_accent_tetto',
  specchietti:'full_wrap_accent_specchietti',
};
export function serviceForSelection(zoneId,vehicle,hasFullWrap) {
  return supportsIndependentWrap(vehicle) && hasFullWrap ? FULL_WRAP_ACCENT_SERVICES[zoneId] || zoneId : zoneId;
}

const bodyZones=['cofano','tetto','specchietti','porte_fiancate','parte_inferiore'];
const supportedAccents=Object.keys(FULL_WRAP_ACCENT_SERVICES);
function clearAccentChoices(choices) {
  for (const id of supportedAccents) {
    delete choices[id];
    delete choices[FULL_WRAP_ACCENT_SERVICES[id]];
  }
}

export function applyZoneSelection(state, zoneId, variant) {
  const zoneSelections={...state.zoneSelections};
  const priceChoices={...state.priceChoices};
  const previous=zoneSelections[zoneId];
  const cityCar=supportsIndependentWrap(state.vehicle);
  // Other vehicle categories still have their original mutually exclusive service model.
  const conflicts=cityCar?[]:(zoneId==='full_wrap'?bodyZones:bodyZones.includes(zoneId)?['full_wrap']:[]);
  for(const id of conflicts){delete zoneSelections[id];delete priceChoices[id];}
  if(!previous || ['finish','manufacturer','series'].some(k=>previous[k]!==variant[k])){
    delete priceChoices[zoneId];
    delete priceChoices[serviceForSelection(zoneId,state.vehicle,Boolean(zoneSelections.full_wrap))];
  }
  if(cityCar && zoneId==='full_wrap' && !previous) clearAccentChoices(priceChoices);
  zoneSelections[zoneId]=variant;
  return {...state,zoneSelections,priceChoices,film:variant.finish||state.film,
    zones:[...new Set([...(state.zones||[]).filter(z=>!conflicts.includes(z)),zoneId])]};
}

export function removeZoneSelection(state,zoneId) {
  const zoneSelections={...state.zoneSelections};
  delete zoneSelections[zoneId];
  const priceChoices={...state.priceChoices};
  delete priceChoices[zoneId];
  delete priceChoices[serviceForSelection(zoneId,state.vehicle,Boolean(state.zoneSelections?.full_wrap))];
  if(supportsIndependentWrap(state.vehicle) && zoneId==='full_wrap') clearAccentChoices(priceChoices);
  return {...state,zoneSelections,priceChoices,zones:(state.zones||[]).filter(zone=>zone!==zoneId)};
}
