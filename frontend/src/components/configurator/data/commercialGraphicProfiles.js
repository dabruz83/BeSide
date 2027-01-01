import {validProjection,inverse} from './bodySurfaceMapping';
import {boundedTransform} from './graphicCollection';
import {geoColorAt} from './commercialGeo';
// Coordinates are calibrated against the approved transparent 2048×1251 assets,
// in the editor's 1600×977 coordinate space. Full-wrap masks remain separate.
const compact = {
  sideScale:1.65, tailScale:1.35,
  front:{motif:[1210,350,-10],logo:[1210,210,-5],company:[1210,265,-5],activity:[1210,295,-5],contacts:[805,458,-9,190]},
  rear:{motif:[930,340,8],logo:[910,210,6],company:[910,265,6],activity:[910,295,6],contacts:[1140,447,3,125],rearContacts:[275,230,0,260],tail:[455,335,-2],seam:[[0,680],[200,700],[390,724],[540,750],[670,765],[977,760]]},
};
const large = {
  sideScale:2.1, tailScale:1.8,
  front:{motif:[1220,345,-9],logo:[1180,300,-5],company:[1180,355,-5],activity:[1180,385,-5],contacts:[866,535,-12,145]},
  rear:{motif:[910,350,4],logo:[925,305,4],company:[925,360,4],activity:[925,390,4],contacts:[1188,532,-4,105],rearContacts:[275,335,0,245],tail:[438,390,0],seam:[[0,625],[115,630],[240,632],[440,634],[635,635],[720,628],[977,628]]},
};
const flatbed = {
  sideScale:1.9, tailScale:1.35,
  front:{motif:[1220,418,-2],logo:[1190,463,-2],company:[1190,505,-2],activity:[1190,535,-2],contacts:[790,492,-3,135],
    // Outer aluminium gate only; exclude rail, hinges, latches, tyres and load floor.
    bed:['M956 444 L1422 437 L1422 532 L956 550 Z'],
    hardware:['M956 444h10v45h-10Z','M1410 436h12v40h-12Z','M982 536h17v18h-17Z','M1196 527h18v19h-18Z','M1390 519h18v19h-18Z']},
  rear:{motif:[890,425,-7],logo:[890,470,-7],company:[890,511,-7],activity:[890,539,-7],contacts:[1230,465,9,106],
    rearContacts:[213,469,6,145],tail:[370,461,6],seam:[[0,597],[480,597],[622,597],[977,597]],tailSlope:.13,
    bed:['M182 442 L563 480 L563 607 L182 562 Z','M611 487 L1139 424 L1139 533 L611 607 Z'],
    hardware:['M199 547h15v29h-15Z','M358 568h18v30h-18Z','M516 588h18v30h-18Z','M643 585h17v27h-17Z','M882 553h18v28h-18Z','M1097 526h20v25h-20Z']},
};
export const COMMERCIAL_GRAPHIC_PROFILES={commercial_compact:compact,commercial_large:large,commercial_flatbed:flatbed};
export const GRAPHIC_FRAME={width:1600,height:977};
export function commercialPlacement(vehicle,graphic,view,key){
  const profile=COMMERCIAL_GRAPHIC_PROFILES[vehicle];
  const scale=key==='motif'?profile.sideScale:key==='rearMotif'?(graphic?.rearLayout==='continuation'?1:profile.tailScale):1;
  const p={x:0,y:0,scale,rotation:0,...graphic?.placements?.[view]?.[key]};
  return {...p,...boundedTransform(p)};
}
export function sideSeamX(points,y){
  for(let i=1;i<points.length;i++){
    if(y<=points[i][0]){
      const [a,x]=points[i-1],[b,z]=points[i];
      return x+(z-x)*Math.max(0,(y-a)/(b-a));
    }
  }
  return points.at(-1)[1];
}
export function seamClips(points){
  const edge=points.map(([y,x])=>`L${x} ${y}`).join(' ');
  const reverse=points.slice().reverse().map(([y,x])=>`L${x} ${y}`).join(' ');
  return {side:`M1600 0 V977 ${reverse} Z`,tail:`M0 0 ${edge} H0 Z`};
}
export function edgeColor(layout,pos,y,profile){
  const [cx,cy,a]=profile.rear.motif;
  const angle=pos.rotation*Math.PI/180,dx=sideSeamX(profile.rear.seam,y)-cx-pos.x,dy=y-cy-pos.y;
  const m=inverse(commercialPlane(pos,a)),px=m[0]*dx+m[2]*dy,py=m[1]*dx+m[3]*dy;
  const x=200+(px*Math.cos(angle)+py*Math.sin(angle))/(pos.scale*(pos.scaleX||1))*(pos.flipX?-1:1);
  const v=200+(-px*Math.sin(angle)+py*Math.cos(angle))/(pos.scale*(pos.scaleY||1))*(pos.flipY?-1:1);
  const crop=boundedTransform(pos).crop;
  if(x<400*crop.left||x>400*(1-crop.right)||v<400*crop.top||v>400*(1-crop.bottom))return null;
  if(layout==='diagonal'||layout==='half'){const b=layout==='diagonal'?85+155*v/400:100+80*v/400,w=layout==='diagonal'?15:10;return x<=b?'p':x<=b+w?'q':null;}
  if(layout==='lower')return v>=245?'p':v>=235?'q':null;
  if(layout==='geo')return geoColorAt(x,v);
  if(layout==='wave'){const t=(-300+Math.sqrt(90000+400*x))/200,b=100+460*t-380*t*t;return Math.abs(v-b)<=6?'q':v>b?'p':null;}
  return null;
}

export function commercialPlane(p,angle=0){if(validProjection(p.surfaceProjection))return p.surfaceProjection;const a=angle*Math.PI/180;return [Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a)];}
