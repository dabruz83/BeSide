export const MAX_GRAPHICS=12;
export const newGraphicId=()=>globalThis.crypto?.randomUUID?.()||`g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
export const graphicKind=g=>g.kind||(g.preset?'motif':g.text?'text':g.logo?'image':'motif');
// Legacy records are expanded in their original painting order. Stable IDs mean
// reopening a saved v1 draft never silently changes identity or placement.
export function graphicItems(g,commercial=false){
 if(!g)return [];
 if(Array.isArray(g.items))return g.items.slice(0,MAX_GRAPHICS);
 if(commercial){
  const shared={primary:g.primary,secondary:g.secondary,ink:g.ink,placements:g.placements};
  return [g.layout&&g.layout!=='minimal'?{...shared,kind:'motif',layout:g.layout,rearMode:g.rearMode,rearMotif:g.rearMotif,rearLayout:g.rearLayout,rearSnapshot:g.rearSnapshot}:null,
   g.logo?{...shared,kind:'logo',logo:g.logo}:null,
   ...['company','activity'].map(k=>g[k]?{...shared,kind:k,[k]:g[k]}:null),
   ['phone','email','website','address'].some(k=>g[k])?{...shared,kind:'contacts',phone:g.phone,email:g.email,website:g.website,address:g.address,icons:g.icons,rearContacts:g.rearContacts}:null]
   .filter(Boolean).map(item=>({...item,id:'legacy-'+item.kind}));
 }
 return [g.preset?{...g,kind:'motif',text:'',logo:null}:null,g.text?.trim()?{...g,kind:'text',preset:'',logo:null}:null,g.logo?{...g,kind:'image',preset:'',text:''}:null]
 .filter(Boolean).map(item=>({...item,id:'legacy-'+item.kind}));
}
export function graphicCollection(items,previous={}){
 const seen=new Set();
 const clean=items.slice(0,MAX_GRAPHICS).map(item=>{
  let id=typeof item.id==='string'&&/^[\w-]{1,80}$/.test(item.id)?item.id:newGraphicId();
  if(seen.has(id))id=newGraphicId();seen.add(id);
  const {items:ignored,...rest}=item;
  return {...rest,id};
 });
 return {version:2,items:clean,id:'graphics',code:previous?.code||'graphics',label:`Grafiche personalizzate (${clean.length})`,notes:clean.map((g,i)=>`${i+1}. ${g.label||g.text||g.company||g.kind}${g.hex?' '+g.hex:''}`).join(' · ').slice(0,500)};
}
export function updateGraphic(g,id,patch,commercial=false){return graphicCollection(graphicItems(g,commercial).map(item=>item.id===id?{...item,...patch,id:item.id}:item),g);}
export function reorderGraphic(g,id,delta,commercial=false){
 const items=[...graphicItems(g,commercial)],index=items.findIndex(i=>i.id===id),to=Math.max(0,Math.min(items.length-1,index+delta));
 if(index<0)return g;items.splice(to,0,items.splice(index,1)[0]);return graphicCollection(items,g);
}
export function boundedTransform(p={}){
 const limit=(v,min,max,f)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):f;
 const crop=Object.fromEntries(['left','right','top','bottom'].map(k=>[k,limit(p.crop?.[k],0,.95,0)]));
 for(const [a,b] of [['left','right'],['top','bottom']])if(crop[a]+crop[b]>.95)crop[b]=.95-crop[a];
 return {scaleX:limit(p.scaleX,.2,5,1),scaleY:limit(p.scaleY,.2,5,1),lockAspect:p.lockAspect!==false,crop};
}
export function croppedBounds(b,crop={}){
 const c=boundedTransform({crop}).crop;
 return {x:b.x+b.width*c.left,y:b.y+b.height*c.top,width:b.width*(1-c.left-c.right),height:b.height*(1-c.top-c.bottom)};
}
