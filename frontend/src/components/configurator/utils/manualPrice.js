// Manual price aggregation. Unknown or ambiguous catalog matches require a quote.
const norm = v => String(v ?? '').trim().toLowerCase();
const vehicleIds = {city_car:'city',suv:'suv',station_wagon:'wagon',minibus:'minivan'};
const services = {specchietti:'Specchietti',cofano:'Cofano',tetto:'Tetto',full_wrap:'Full wrap',porte_fiancate:'Porte + Fiancate',parte_inferiore:'Parte Inferiore',fari_anteriori:'Fari Anteriori'};
export function manualPrice(state, catalog) {
  const vehicle = vehicleIds[state.vehicle] || state.vehicle;
  const items = (state.zones || []).map(zone => ({service:services[zone] || zone, ...state.zoneSelections?.[zone], finish:state.zoneSelections?.[zone]?.finish || state.film}));
  for (const kind of ['vetri','fari']) if(state.tinting?.[kind]) items.push({service:kind==='vetri'?'Oscuramento vetri':'Oscuramento fari',finish:state.tinting[kind]});
  if (!items.length) return {mode:'empty',min:0,max:0};
  if (!catalog) return {mode:'quote'};
  let min=0,max=0,mode='fixed';
  for(const item of items){
    const matches=catalog.entries.filter(e=>e.vehicle===vehicle && norm(e.service)===norm(item.service) && norm(e.finish)===norm(item.finish) && (!item.manufacturer || norm(e.manufacturer)===norm(item.manufacturer)) && (!item.series || norm(e.series)===norm(item.series)));
    // Do not infer the manufacturer or series of an unidentified film.
    if(matches.length!==1 || !item.manufacturer || matches[0].mode==='quote') return {mode:'quote'};
    const e=matches[0];
    min+=e.min_cents;
    max+=e.mode==='range'?e.max_cents:e.min_cents;
    if(e.mode==='from') mode='from';
    else if(e.mode==='range' && mode==='fixed') mode='range';
  }
  return {mode,min:min/100,max:max/100};
}
export function manualPriceLabel(p){
 const euro=n=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(n);
 return p.mode==='empty'?'—':p.mode==='quote'?'Su preventivo':p.mode==='from'?'Da '+euro(p.min):p.mode==='range'?euro(p.min)+' – '+euro(p.max):euro(p.min);
}
