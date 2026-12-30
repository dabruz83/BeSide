// The same artwork is retained when the customer requests a quote.
// Keep the logo in the existing bounded PNG attachment field, not in JSON.
const fields=[['company','Azienda'],['activity','Attività'],['phone','Tel.'],['email','Email'],['website','Web'],['address','Indirizzo']];
const names={minimal:'Nessun motivo',diagonal:'Diagonale',lower:'Fascia inferiore',wave:'Onda',geo:'Geometrica',half:'Half wrap',continuation:'Continuità iniziale'};
export function commercialQuoteArtwork(g){
  if(!g)return {graphics_notes:'',graphics_logo:'',graphics_configuration:''};
  const description=[g.layout&&'Motivo: '+(names[g.layout]||g.layout),g.rearMode&&'Posteriore: '+({auto:'automatico',manual:'indipendente',none:'originale'}[g.rearMode]||g.rearMode),
    ...fields.map(([key,label])=>g[key]&&label+': '+g[key]),g.notes].filter(Boolean).join(' · ');
  const {logo, ...artwork}=g;
  return {graphics_notes:description.slice(0,500),graphics_logo:typeof logo==='string'?logo:'',
    graphics_configuration:JSON.stringify(artwork)};
}
