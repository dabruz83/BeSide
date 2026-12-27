// Explicit tenant prices. No inferred film brand, finish multiplier, or invented zero.
export const VEHICLE_PRICE_IDS={city_car:'city',suv:'suv',station_wagon:'wagon',minibus:'minivan',
 commercial_compact:'commercial_compact',commercial_large:'commercial_large',commercial_flatbed:'commercial_flatbed'};
export const SERVICE_LABELS={full_wrap:'Full wrap',cofano:'Cofano',tetto:'Tetto',specchietti:'Specchietti',
 porte_fiancate:'Porte + fiancate',parte_inferiore:'Parte inferiore',fari_anteriori:'Fari anteriori',
 graphics:'Grafica personalizzata',vetri:'Oscuramento vetri',fari:'Pellicole fari posteriori'};
const norm=s=>String(s??'').trim().toLowerCase().replace(/[_+\-]+/g,' ').replace(/\s+/g,' ');
const aliases={full_wrap:['full wrap','wrapping integrale','wrap integrale'],cofano:['cofano'],tetto:['tetto'],specchietti:['specchietti','specchi'],
 porte_fiancate:['porte fiancate','fiancate','porte'],parte_inferiore:['parte inferiore'],fari_anteriori:['fari anteriori'],
 graphics:['grafica personalizzata','grafica','grafiche','grafiche pubblicitarie','decorazione'],
 vetri:['oscuramento vetri','vetri','vetri posteriori','oscuramento vetri posteriori','finestrini posteriori'],
 fari:['pellicole fari posteriori','fari posteriori','fari','oscuramento fari']};
export const serviceId = value => Object.keys(aliases).find(key=>norm(key)===norm(value)||aliases[key].includes(norm(value))) || null;
export const entryKey=e=>JSON.stringify([e.manufacturer,e.series||'',e.finish||'']);
export function selectedServices(state) {
  const services=Object.entries(state.zoneSelections||{}).filter(([id])=>SERVICE_LABELS[id]).map(([id,variant])=>({
    service:id,finish:variant.finish||'',color:variant.label||variant.code||'',code:variant.code||'',
  }));
  if(state.tinting?.vetri)services.push({service:'vetri',finish:'',color:state.tinting.vetri,code:state.tinting.vetri});
  if(state.tinting?.fari)services.push({service:'fari',finish:'',color:state.tinting.fari,code:state.tinting.fari});
  return services;
}
export function priceOptions(priceList,vehicle,line) {
  return (priceList?.entries||[]).filter(e=>e.vehicle===VEHICLE_PRICE_IDS[vehicle]&&serviceId(e.service)===line.service
    &&(!line.finish||norm(e.finish)===norm(line.finish)));
}
export function requestLines(state,priceList) {
  return selectedServices(state).map(line=>{
    const options=priceOptions(priceList,state.vehicle,line);
    const chosen=options.find(e=>entryKey(e)===state.priceChoices?.[line.service]);
    // Never auto-assign a manufacturer—even a single price row is not a verified match.
    return {...line,manufacturer:chosen?.manufacturer||'',series:chosen?.series||'',finish:chosen?.finish||line.finish};
  });
}
export function calculateManualPrice(state,priceList) {
  const lines=requestLines(state,priceList).map(line=>{
    const prices=priceOptions(priceList,state.vehicle,line).filter(e=>line.manufacturer&&entryKey(e)===entryKey(line));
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
