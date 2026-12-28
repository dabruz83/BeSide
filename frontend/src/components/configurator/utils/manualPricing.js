import {serviceForSelection} from './zoneSelections';
import {catalogPriceFinish} from '../data/filmCatalog3M';
// Explicit tenant prices. No inferred film brand, finish multiplier, or invented zero.
export const VEHICLE_PRICE_IDS={city_car:'city',suv:'suv',station_wagon:'wagon',minibus:'minivan',
 commercial_compact:'commercial_compact',commercial_large:'commercial_large',commercial_flatbed:'commercial_flatbed'};
export const SERVICE_LABELS={full_wrap:'Full wrap',cofano:'Cofano',tetto:'Tetto',specchietti:'Specchietti',
 full_wrap_accent_cofano:'Supplemento full wrap · Cofano a contrasto',full_wrap_accent_tetto:'Supplemento full wrap · Tetto a contrasto',
 full_wrap_accent_specchietti:'Supplemento full wrap · Specchietti a contrasto',
 porte_fiancate:'Porte + fiancate',parte_inferiore:'Parte inferiore',fari_anteriori:'Fari anteriori',
 graphics:'Grafica personalizzata',vetri:'Oscuramento vetri',fari:'Pellicole fari posteriori'};
const norm=s=>String(s??'').trim().toLowerCase().replace(/[_+\-]+/g,' ').replace(/\s+/g,' ');
// Existing saved labels and catalog identifiers refer to the same category.
export const FINISH_OPTIONS = ['Lucida','Alta lucida','Opaca','Satinata','Metallizzata','Perlescente','Cangiante','Carbonio','Texture'];
export const finishCategory=value=>{
  const label=norm(value);
  return ({'super lucida':'alta lucida','superlucida':'alta lucida','altalucida':'alta lucida','testurizzata':'texture','texturizzata':'texture'})[label]||label;
};
const aliases={full_wrap:['full wrap','wrapping integrale','wrap integrale'],cofano:['cofano'],tetto:['tetto'],specchietti:['specchietti','specchi'],
 full_wrap_accent_cofano:['supplemento full wrap · cofano a contrasto'],
 full_wrap_accent_tetto:['supplemento full wrap · tetto a contrasto'],
 full_wrap_accent_specchietti:['supplemento full wrap · specchietti a contrasto'],
 porte_fiancate:['porte fiancate','fiancate','porte'],parte_inferiore:['parte inferiore'],fari_anteriori:['fari anteriori'],
 graphics:['grafica personalizzata','grafica','grafiche','grafiche pubblicitarie','decorazione'],
 vetri:['oscuramento vetri','vetri','vetri posteriori','oscuramento vetri posteriori','finestrini posteriori'],
 fari:['pellicole fari posteriori','fari posteriori','fari','oscuramento fari']};
export const serviceId = value => Object.keys(aliases).find(key=>norm(key)===norm(value)||aliases[key].includes(norm(value))) || null;
export const entryKey=e=>JSON.stringify([e.manufacturer,e.series||'',e.finish||'']);
export function selectedServices(state) {
  const full=state.zoneSelections?.full_wrap;
  const services=Object.entries(state.zoneSelections||{}).filter(([id,variant])=>{
    if(!SERVICE_LABELS[id])return false;
    const service=serviceForSelection(id,state.vehicle,Boolean(full));
    // Picking the same known catalog product does not require contrast work.
    return !(service!==id && full?.manufacturer && full?.series && full?.code &&
      ['manufacturer','series','code','finish'].every(k=>variant[k]===full[k]));
  }).map(([id,variant])=>({
    service:serviceForSelection(id,state.vehicle,Boolean(state.zoneSelections?.full_wrap)),manufacturer:variant.manufacturer||'',series:variant.series||'',finish:catalogPriceFinish(variant)||variant.finish||'',color:variant.label||variant.code||'',code:variant.code||'',
  }));
  if(state.tinting?.vetri)services.push({service:'vetri',finish:'',color:state.tinting.vetri,code:state.tinting.vetri});
  if(state.tinting?.fari)services.push({service:'fari',finish:'',color:state.tinting.fari,code:state.tinting.fari});
  return services;
}
export function priceOptions(priceList,vehicle,line) {
  return (priceList?.entries||[]).filter(e=>e.vehicle===VEHICLE_PRICE_IDS[vehicle]&&serviceId(e.service)===line.service
    &&(!(catalogPriceFinish(line)||line.finish)||finishCategory(e.finish)===finishCategory(catalogPriceFinish(line)||line.finish))
    &&(!line.manufacturer||norm(e.manufacturer)===norm(line.manufacturer))
    &&(!line.series||norm(e.series)===norm(line.series)));
}
export function resolvePriceEntry(options,line,key) {
  // A verified product has one tariff category; a stale selection or an
  // ambiguous duplicate of the same category must never pick a different price.
  if(catalogPriceFinish(line)) return options.length===1 ? options[0] : null;
  return options.find(e=>entryKey(e)===key) ||
    (line.manufacturer && line.series ? (options.length===1 ? options[0] : options.find(e=>entryKey(e)===entryKey(line))) : null);
}
export function requestLines(state,priceList) {
  return selectedServices(state).map(line=>{
    const options=priceOptions(priceList,state.vehicle,line);
    const chosen=resolvePriceEntry(options,line,state.priceChoices?.[line.service]);
    // Auto-match only a known catalog identity; unverified legacy swatches still need an explicit selection.
    return {...line,manufacturer:chosen?.manufacturer||line.manufacturer||'',series:chosen?.series||line.series||'',finish:chosen?.finish||line.finish};
  });
}
export function calculateManualPrice(state,priceList) {
  const lines=requestLines(state,priceList).map(line=>{
    const options=priceOptions(priceList,state.vehicle,line);
    const prices=catalogPriceFinish(line)?options:options.filter(e=>line.manufacturer&&entryKey(e)===entryKey(line));
    const entry=prices.length===1?prices[0]:null;
    return {...line,mode:entry?.mode||'quote',min_cents:entry?.min_cents??null,max_cents:entry?.max_cents??null};
  });
  const result={lines,mode:'none',min_cents:null,max_cents:null};
  if(!lines.length)return result;
  if(lines.some(l=>l.mode==='quote'||l.min_cents==null))return {...result,mode:'quote'};
  const min=lines.reduce((sum,l)=>sum+l.min_cents,0);
  if(lines.some(l=>l.mode==='from'))return {...result,mode:'from',min_cents:min};
  if(lines.some(l=>l.mode==='range'))return {...result,mode:'range',min_cents:min,max_cents:lines.reduce((sum,l)=>sum+(l.max_cents??l.min_cents),0)};
  return {...result,mode:'fixed',min_cents:min};
}
const money=n=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(n/100);
export function formatEstimate(estimate) {
  switch(estimate?.mode){
    case 'fixed':return money(estimate.min_cents);
    case 'from':return 'Da '+money(estimate.min_cents);
    case 'range':return money(estimate.min_cents)+' – '+money(estimate.max_cents);
    case 'quote':return 'Su preventivo';
    default:return '—';
  }
}

