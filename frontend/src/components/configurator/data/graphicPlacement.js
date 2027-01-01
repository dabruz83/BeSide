import {validProjection} from './bodySurfaceMapping';
import {boundedTransform} from './graphicCollection';
import {defaultMotifPlacement} from './graphicMotifs';
// Calibrated to the two approved 9000×5500 reference photographs.
// Each transform approximates the local tangent plane; this is not 3D mapping.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const finite=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;
export const GRAPHIC_VIEWS=['front','rear'];
export const GRAPHIC_ITEMS=['motif','text','image'];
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
export function clampPlacement(p,view='front',vehicle='city_car'){
  const limits=vehicle==='minibus'?[650,4150,500,2060]:vehicle==='station_wagon'?[730,4930,1600,3200]:vehicle==='suv'?[850,4850,1410,3230]:view==='rear'?[1250,7630,1580,3710]:[1390,7780,1510,3720];
  return {...(validProjection(p.surfaceProjection)?{surfaceProjection:p.surfaceProjection}:{}),...(['scaleX','scaleY','lockAspect','crop'].some(k=>p[k]!==undefined)?boundedTransform(p):{}),x:Math.round(clamp(finite(p.x,vehicle==='minibus'?3000:vehicle==='station_wagon'?3550:vehicle==='suv'?3650:5650),limits[0],limits[1])),
    y:Math.round(clamp(finite(p.y,vehicle==='minibus'?1550:['suv','station_wagon'].includes(vehicle)?2450:2790),limits[2],limits[3])),
    scale:Math.round(clamp(finite(p.scale,1),.35,2.7)*100)/100,
    rotation:Math.round(normalizeRotation(p.rotation)),...(p.flipX===true?{flipX:true}:{}),...(p.flipY===true?{flipY:true}:{})};
}
export function graphicPlacement(g,view,item,vehicle='city_car'){
  const current=g.layout?.[view]?.[item];
  if(item==='motif')return clampPlacement({...defaultMotifPlacement(g.preset,view,vehicle),...current},view,vehicle);
  const baseX=(vehicle==='minibus'?3000:vehicle==='station_wagon'?3550:vehicle==='suv'?3650:view==='front'?5650:5700)+finite(g.positionX,0);
  const baseY=(vehicle==='minibus'?1550:['suv','station_wagon'].includes(vehicle)?2450:2790)+finite(g.positionY,0);
  const both=Boolean(g.text?.trim()&&g.logo);
  // Preserve earlier drafts and separate the text from the image if both exist.
  const defaults={x:baseX,y:baseY+(item==='image'?-240:both?120:0)*(['suv','station_wagon','minibus'].includes(vehicle)?.56:1),scale:finite(g.scale,1),rotation:0};
  return clampPlacement({...defaults,...current},view,vehicle);
}
export function withGraphicPlacement(g,view,item,placement,vehicle='city_car'){
  if(!GRAPHIC_VIEWS.includes(view)||!GRAPHIC_ITEMS.includes(item))return g;
  return {...g,layout:{...g.layout,[view]:{...g.layout?.[view],[item]:clampPlacement(placement,view,vehicle)}}};
}
const SUV_HOOD_ROWS=[[2038,1948,2733],[2050,1755,3118],[2075,1593,3113],[2100,1428,3128],[2125,1300,3133],[2150,1213,3138],[2175,1150,3143],[2200,1095,3093],[2225,1033,2825],[2250,988,2600],[2275,960,2388],[2300,948,2178],[2325,975,1963],[2338,1818,1843]];
export function isSuvHoodPoint({x,y}){
 const i=SUV_HOOD_ROWS.findIndex(row=>row[0]>=y);
 if(i<=0)return false;
 const [y0,l0,r0]=SUV_HOOD_ROWS[i-1],[y1,l1,r1]=SUV_HOOD_ROWS[i],t=(y-y0)/(y1-y0);
 return x>=l0+(l1-l0)*t&&x<=r0+(r1-r0)*t;
}
function suvPlane(view,{x,y},item){
 let name='fiancata',matrix=view==='front'?[.94,item==='motif'?-.10:-.07,.015,.98]:[.96,.07,.045,.98];
 if(y<1550){name='tetto';matrix=view==='front'?[.86,-.015,-.42,.27]:[.88,-.015,.37,.27];}
 else if(view==='front'&&isSuvHoodPoint({x,y})){name='cofano';matrix=[.88,.025,-.72,.35];}
 else if(view==='front'&&x<1450){name='paraurti';matrix=[.88,.025,-.025,.94];}
 else if(view==='rear'&&x<1650){name='portellone';matrix=[.86,.035,-.11,.94];}
 return {name,matrix:matrix.map(n=>n*4800/8600)};
}
const STATION_HOOD_ROWS=[[2180,1692,2834],[2200,1500,2768],[2220,1348,2700],[2240,1230,2632],[2260,1134,2564],[2280,1064,2498],[2300,1016,2430],[2320,976,2362],[2340,942,2294],[2360,908,2226],[2380,876,2188],[2400,858,2164],[2420,842,2144],[2440,836,2046],[2460,838,1856],[2480,838,1764]];
export function isStationHoodPoint({x,y}){
 const i=STATION_HOOD_ROWS.findIndex(row=>row[0]>=y);
 if(i<=0)return false;
 const [y0,l0,r0]=STATION_HOOD_ROWS[i-1],[y1,l1,r1]=STATION_HOOD_ROWS[i],t=(y-y0)/(y1-y0);
 return x>=l0+(l1-l0)*t&&x<=r0+(r1-r0)*t;
}
function stationPlane(view,{x,y},item){
 let name='fiancata',matrix=view==='front'?[.94,item==='motif'?-.09:-.07,.015,.98]:[.96,-.035,.045,.98];
 if(y<(view==='front'?1830:1810)){name='tetto';matrix=view==='front'?[.86,-.015,-.42,.27]:[.88,-.015,.37,.27];}
 else if(view==='front'&&isStationHoodPoint({x,y})){name='cofano';matrix=[.88,.025,-.72,.35];}
 else if(view==='front'&&x<1250){name='paraurti';matrix=[.88,.025,-.025,.94];}
 else if(view==='rear'&&x<2100){name='portellone';matrix=[.86,.035,-.11,.94];}
 return {name,matrix:matrix.map(n=>n*4800/8600)};
}
export function graphicPlane(view,position,vehicle='city_car',item){
 const plane=surfacePlane(view,position,vehicle,item);
 return plane.name==='fiancata'&&validProjection(position.surfaceProjection)?{...plane,matrix:position.surfaceProjection}:plane;
}
function surfacePlane(view,{x,y},vehicle='city_car',item){
  if(vehicle==='minibus'){
    let name='fiancata',matrix=view==='front'?[.94,-.075,.015,.98]:[.96,-.035,.045,.98];
    if(y<610){name='tetto';matrix=[.86,-.015,view==='front'?-.42:.37,.27];}
    else if(view==='front'&&x<1950&&y>=1250&&y<1590){name='cofano';matrix=[.88,.025,-.53,.58];}
    else if(view==='front'&&x<1900){name='paraurti';matrix=[.88,.025,-.025,.94];}
    else if(view==='rear'&&x<1800){name='portellone';matrix=[.86,.035,-.11,.94];}
    return {name,matrix:matrix.map(n=>n*4800/8600)};
  }
  if(vehicle==='station_wagon')return stationPlane(view,{x,y},item);
  if(vehicle==='suv')return suvPlane(view,{x,y},item);
  if(y<1990) return view==='front'?{name:'tetto',matrix:[.86,-.015,-.42,.27]}:{name:'tetto',matrix:[.88,-.015,.37,.27]};
  if(view==='front'&&isFrontHoodPoint({x,y}))return {name:'cofano',matrix:[.88,.025,-.72,.35]};
  if(view==='front'&&x<2700)return {name:'paraurti',matrix:[.88,.025,-.025,.94]};
  if(view==='rear'&&x<3050)return {name:'portellone',matrix:[.86,.035,-.11,.94]};
  return view==='front'?{name:'fiancata',matrix:[.94,-.103,.015,.98]}:{name:'fiancata',matrix:[.96,-.045,.045,.98]};
}
export function graphicTransform(view,placement,vehicle='city_car',item){
  const {matrix}=graphicPlane(view,placement,vehicle,item);
  return 'matrix('+[...matrix.map(n=>n*placement.scale),placement.x,placement.y].join(' ')+') rotate('+finite(placement.rotation,0)+') scale('+(placement.scaleX||1)+' '+(placement.scaleY||1)+')';
}
export function graphicContentTransform(view,p,vehicle='city_car',item,defaultMirror=false){
  const sx=Boolean(p.flipX)!==Boolean(defaultMirror)?-1:1,sy=p.flipY?-1:1;
  return graphicTransform(view,p,vehicle,item)+' scale('+sx+' '+sy+')';
}
// Rotate in the local panel's own plane, not in the flattened screen plane.
export function graphicAngle(view,placement,point,vehicle='city_car',item){
  const [a,b,c,d]=graphicPlane(view,placement,vehicle,item).matrix;
  const dx=point.x-placement.x,dy=point.y-placement.y,det=a*d-b*c;
  return Math.atan2((-b*dx+a*dy)/det,(d*dx-c*dy)/det)*180/Math.PI;
}
export function rotationFromDrag(view,start,from,to,vehicle='city_car',item){
  return normalizeRotation(finite(start.rotation,0)+graphicAngle(view,start,to,vehicle,item)-graphicAngle(view,start,from,vehicle,item));
}
// A rotation gesture acts like a precision dial: CSS pixels, not projected
// image coordinates. Independent of zoom, panel perspective and finger radius.
export function rotationFromScrub(startRotation,startClientX,clientX){
  const dx=finite(clientX,startClientX)-finite(startClientX,0);
  const delta=Math.sign(dx)*Math.max(0,Math.abs(dx)-3)/3;
  return normalizeRotation(Math.round(finite(startRotation,0)+delta));
}
export function graphicCanvasPoint(view,p,{x,y},vehicle='city_car',item){
  const [a,b,c,d]=graphicPlane(view,p,vehicle,item).matrix;
  x*=p.scaleX||1;y*=p.scaleY||1;
  const r=finite(p.rotation,0)*Math.PI/180,rx=x*Math.cos(r)-y*Math.sin(r),ry=x*Math.sin(r)+y*Math.cos(r);
  return {x:p.x+p.scale*(a*rx+c*ry),y:p.y+p.scale*(b*rx+d*ry)};
}
export function graphicRotationHandle(view,p,bounds,vehicle='city_car',item,minGap=0){
  const top=graphicCanvasPoint(view,p,{x:0,y:bounds.y},vehicle,item);
  const right=graphicCanvasPoint(view,p,{x:1,y:bounds.y},vehicle,item);
  const dx=right.x-top.x,dy=right.y-top.y,n=Math.hypot(dx,dy)||1;
  const gap=Math.max(minGap,['suv','station_wagon','minibus'].includes(vehicle)?168:300);
  return {top,handle:{x:top.x+gap*dy/n,y:top.y-gap*dx/n}};
}
export function screenToGraphicPoint(clientX,clientY,rect,box){
  const ratio=Math.min(rect.width/box.width,rect.height/box.height);
  return {x:box.x+(clientX-rect.left-(rect.width-box.width*ratio)/2)/ratio,
    y:box.y+(clientY-rect.top-(rect.height-box.height*ratio)/2)/ratio};
}
