// Calibrated to the two approved 9000×5500 reference photographs.
// Each transform approximates the local tangent plane; this is not 3D mapping.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const finite=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;
export const GRAPHIC_VIEWS=['front','rear'];
export const GRAPHIC_ITEMS=['text','image'];
export function clampPlacement(p,view='front'){
  const limits=view==='rear'?[1250,7630,1580,3710]:[1390,7780,1510,3720];
  return {x:Math.round(clamp(finite(p.x,5650),limits[0],limits[1])),
    y:Math.round(clamp(finite(p.y,2790),limits[2],limits[3])),
    scale:Math.round(clamp(finite(p.scale,1),.35,2.7)*100)/100};
}
export function graphicPlacement(g,view,item){
  const current=g.layout?.[view]?.[item];
  const baseX=(view==='front'?5650:5700)+finite(g.positionX,0);
  const baseY=2790+finite(g.positionY,0);
  const both=Boolean(g.text?.trim()&&g.logo);
  // Preserve earlier drafts and separate the text from the image if both exist.
  const defaults={x:baseX,y:baseY+(item==='image'?-240:both?120:0),scale:finite(g.scale,1)};
  return clampPlacement({...defaults,...current},view);
}
export function withGraphicPlacement(g,view,item,placement){
  if(!GRAPHIC_VIEWS.includes(view)||!GRAPHIC_ITEMS.includes(item))return g;
  return {...g,layout:{...g.layout,[view]:{...g.layout?.[view],[item]:clampPlacement(placement,view)}}};
}
export function graphicPlane(view,{x,y}){
  if(y<1990) return view==='front'?{name:'tetto',matrix:[.86,-.015,-.42,.27]}:{name:'tetto',matrix:[.88,-.015,.37,.27]};
  if(view==='front'&&x<4400&&y<2910)return {name:'cofano',matrix:[.88,.025,-.72,.35]};
  if(view==='front'&&x<3300)return {name:'paraurti',matrix:[.88,.025,-.025,.94]};
  if(view==='rear'&&x<3050)return {name:'portellone',matrix:[.86,.035,-.11,.94]};
  return view==='front'?{name:'fiancata',matrix:[.94,-.103,.015,.98]}:{name:'fiancata',matrix:[.96,-.045,.045,.98]};
}
export function graphicTransform(view,placement){
  const {matrix}=graphicPlane(view,placement);
  return 'matrix('+[...matrix.map(n=>n*placement.scale),placement.x,placement.y].join(' ')+')';
}
export function screenToGraphicPoint(clientX,clientY,rect,box){
  const ratio=Math.min(rect.width/box.width,rect.height/box.height);
  return {x:box.x+(clientX-rect.left-(rect.width-box.width*ratio)/2)/ratio,
    y:box.y+(clientY-rect.top-(rect.height-box.height*ratio)/2)/ratio};
}
