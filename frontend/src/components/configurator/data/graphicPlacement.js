// Calibrated to the two approved 9000×5500 reference photographs.
// Each transform approximates the local tangent plane; this is not 3D mapping.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const finite=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;
export const GRAPHIC_VIEWS=['front','rear'];
export const GRAPHIC_ITEMS=['text','image'];
export const normalizeRotation=degrees=>((finite(degrees,0)+180)%360+360)%360-180;
// Scanline contour of the actual front hood alpha mask, in the 9000×5500
// reference coordinates. The diagonal boundary separates hood from fender.
const HOOD_ROWS=[
  [2220,2856,2870],[2245,2716,3142],[2270,2602,3480],[2295,2474,3916],
  [2320,2364,4223],[2345,2276,4206],[2370,2188,4184],[2395,2101,4162],
  [2420,2039,4135],[2445,1969,4096],[2470,1907,4025],[2495,1859,3938],
  [2520,1806,3806],[2545,1758,3678],[2570,1723,3555],[2595,1692,3463],
  [2620,1661,3357],[2645,1635,3261],[2670,1617,3182],[2695,1595,3089],
  [2720,1578,3006],[2745,1560,2887],[2770,1547,2760],[2795,1626,2632],
  [2820,1736,2536],[2845,1929,2435],[2870,2197,2342]
];
export function isFrontHoodPoint({x,y}){
  if(y<HOOD_ROWS[0][0]||y>HOOD_ROWS.at(-1)[0])return false;
  const i=Math.min(HOOD_ROWS.length-2,Math.floor((y-HOOD_ROWS[0][0])/25));
  const [y0,l0,r0]=HOOD_ROWS[i],[y1,l1,r1]=HOOD_ROWS[i+1];
  const t=(y-y0)/(y1-y0);
  return x>=l0+(l1-l0)*t && x<=r0+(r1-r0)*t;
}
export function clampPlacement(p,view='front'){
  const limits=view==='rear'?[1250,7630,1580,3710]:[1390,7780,1510,3720];
  return {x:Math.round(clamp(finite(p.x,5650),limits[0],limits[1])),
    y:Math.round(clamp(finite(p.y,2790),limits[2],limits[3])),
    scale:Math.round(clamp(finite(p.scale,1),.35,2.7)*100)/100,
    rotation:Math.round(normalizeRotation(p.rotation))};
}
export function graphicPlacement(g,view,item){
  const current=g.layout?.[view]?.[item];
  const baseX=(view==='front'?5650:5700)+finite(g.positionX,0);
  const baseY=2790+finite(g.positionY,0);
  const both=Boolean(g.text?.trim()&&g.logo);
  // Preserve earlier drafts and separate the text from the image if both exist.
  const defaults={x:baseX,y:baseY+(item==='image'?-240:both?120:0),scale:finite(g.scale,1),rotation:0};
  return clampPlacement({...defaults,...current},view);
}
export function withGraphicPlacement(g,view,item,placement){
  if(!GRAPHIC_VIEWS.includes(view)||!GRAPHIC_ITEMS.includes(item))return g;
  return {...g,layout:{...g.layout,[view]:{...g.layout?.[view],[item]:clampPlacement(placement,view)}}};
}
export function graphicPlane(view,{x,y}){
  if(y<1990) return view==='front'?{name:'tetto',matrix:[.86,-.015,-.42,.27]}:{name:'tetto',matrix:[.88,-.015,.37,.27]};
  if(view==='front'&&isFrontHoodPoint({x,y}))return {name:'cofano',matrix:[.88,.025,-.72,.35]};
  if(view==='front'&&x<2700)return {name:'paraurti',matrix:[.88,.025,-.025,.94]};
  if(view==='rear'&&x<3050)return {name:'portellone',matrix:[.86,.035,-.11,.94]};
  return view==='front'?{name:'fiancata',matrix:[.94,-.103,.015,.98]}:{name:'fiancata',matrix:[.96,-.045,.045,.98]};
}
export function graphicTransform(view,placement){
  const {matrix}=graphicPlane(view,placement);
  return 'matrix('+[...matrix.map(n=>n*placement.scale),placement.x,placement.y].join(' ')+') rotate('+finite(placement.rotation,0)+')';
}
// Rotate in the local panel's own plane, not in the flattened screen plane.
export function graphicAngle(view,placement,point){
  const [a,b,c,d]=graphicPlane(view,placement).matrix;
  const dx=point.x-placement.x,dy=point.y-placement.y,det=a*d-b*c;
  return Math.atan2((-b*dx+a*dy)/det,(d*dx-c*dy)/det)*180/Math.PI;
}
export function rotationFromDrag(view,start,from,to){
  return normalizeRotation(finite(start.rotation,0)+graphicAngle(view,start,to)-graphicAngle(view,start,from));
}
export function graphicCanvasPoint(view,p,{x,y}){
  const [a,b,c,d]=graphicPlane(view,p).matrix;
  const r=finite(p.rotation,0)*Math.PI/180,rx=x*Math.cos(r)-y*Math.sin(r),ry=x*Math.sin(r)+y*Math.cos(r);
  return {x:p.x+p.scale*(a*rx+c*ry),y:p.y+p.scale*(b*rx+d*ry)};
}
export function graphicRotationHandle(view,p,bounds){
  const top=graphicCanvasPoint(view,p,{x:0,y:bounds.y});
  const right=graphicCanvasPoint(view,p,{x:1,y:bounds.y});
  const dx=right.x-top.x,dy=right.y-top.y,n=Math.hypot(dx,dy)||1;
  return {top,handle:{x:top.x+300*dy/n,y:top.y-300*dx/n}};
}
export function screenToGraphicPoint(clientX,clientY,rect,box){
  const ratio=Math.min(rect.width/box.width,rect.height/box.height);
  return {x:box.x+(clientX-rect.left-(rect.width-box.width*ratio)/2)/ratio,
    y:box.y+(clientY-rect.top-(rect.height-box.height*ratio)/2)/ratio};
}
