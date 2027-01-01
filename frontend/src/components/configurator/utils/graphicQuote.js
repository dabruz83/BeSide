import {commercialQuoteArtwork} from './commercialQuote';
export function graphicQuoteArtwork(g,commercial=false){
 if(!Array.isArray(g?.items))return commercial?commercialQuoteArtwork(g):{graphics_notes:g?.notes||'',graphics_logo:g?.logo?.data||'',graphics_configuration:''};
 const assets={};
 const items=g.items.map(({logo,...item})=>{
  const data=typeof logo==='string'?logo:logo?.data;
  if(data){assets[item.id]=data;return {...item,logoRef:item.id,logoName:typeof logo==='object'?logo.name:undefined};}
  return item;
 });
 return {graphics_notes:g.notes||'',graphics_logo:'',graphics_assets:assets,graphics_configuration:JSON.stringify({version:2,items})};
}
