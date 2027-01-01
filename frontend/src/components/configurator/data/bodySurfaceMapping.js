// Anatomical door/side frames measured on the approved source images.
// [inner left wheel-arch x, belt-line y, inner right arch x, belt-line y,
//  belt-to-sill height]. Scaling converts image pixels into renderer units.
// Rear views reverse longitudinal position, not lettering or logo readability.
const frame=(a,k=1)=>a.map(n=>n*k);
export const BODY_SURFACES={
 city_car:{front:frame([595,354,910,326,128],7.5),rear:frame([560,350,890,353,128],7.5)},
 station_wagon:{front:frame([1160,910,1715,880,290],2.5),rear:frame([1240,880,1780,915,290],2.5)},
 suv:{front:frame([1255,860,1740,840,265],2.5),rear:frame([1260,845,1745,890,255],2.5)},
 minibus:{front:frame([775,350,1115,338,230],10/3),rear:frame([785,345,1120,360,235],10/3)},
 commercial_compact:{front:frame([1000,580,1605,490,330],1600/2048),rear:frame([1250,540,1665,565,365],1600/2048)},
 commercial_large:{front:frame([1130,640,1580,550,330],1600/2048),rear:frame([1165,660,1650,700,290],1600/2048)},
 commercial_flatbed:{front:frame([1225,570,1810,560,130],1600/2048),rear:frame([780,630,1450,560,140],1600/2048)}
};
export const multiply=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3]];
export const inverse=m=>{const d=m[0]*m[3]-m[1]*m[2];return [m[3]/d,-m[1]/d,-m[2]/d,m[0]/d];};
export const surfaceBasis=f=>[f[2]-f[0],f[3]-f[1],0,f[4]];
export function surfacePoint(f,u,v){return {x:f[0]+u*(f[2]-f[0]),y:f[1]+u*(f[3]-f[1])+v*f[4]};}
export function surfaceCoordinates(f,p){const u=(p.x-f[0])/(f[2]-f[0]);return {u,v:(p.y-f[1]-u*(f[3]-f[1]))/f[4]};}
export function mapBodySurface(vehicle,view,p,projection){
 const frames=BODY_SURFACES[vehicle];if(!frames)return null;
 const from=frames[view],to=frames[view==='front'?'rear':'front'],{u,v}=surfaceCoordinates(from,p);
 return {...p,...surfacePoint(to,1-u,v),surfaceProjection:multiply(multiply(surfaceBasis(to),inverse(surfaceBasis(from))),projection)};
}
export const validProjection=m=>Array.isArray(m)&&m.length===4&&m.every(n=>Number.isFinite(n)&&Math.abs(n)<20)&&Math.abs(m[0]*m[3]-m[1]*m[2])>1e-8;
