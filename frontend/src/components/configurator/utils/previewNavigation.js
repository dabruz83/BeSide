const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export const INITIAL_CAMERA={zoom:1,x:0,y:0};
export function clampCamera(camera,width,height){
  const zoom=clamp(camera.zoom,1,3);
  const xLimit=width*(zoom-1)/2,yLimit=height*(zoom-1)/2;
  return {zoom,x:clamp(camera.x,-xLimit,xLimit),y:clamp(camera.y,-yLimit,yLimit)};
}
// Preserve the image point below the cursor/fingers as the zoom changes.
// Coordinates are relative to the centre of the untransformed viewport.
export function zoomCamera(camera,zoom,from,to,width,height){
  const next=clamp(zoom,1,3),ratio=next/camera.zoom;
  return clampCamera({zoom:next,x:to.x-(from.x-camera.x)*ratio,y:to.y-(from.y-camera.y)*ratio},width,height);
}
export function panCamera(camera,dx,dy,width,height){
  return clampCamera({...camera,x:camera.x+dx,y:camera.y+dy},width,height);
}
