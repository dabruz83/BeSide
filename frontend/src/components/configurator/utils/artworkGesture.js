// Shared touch math for every vehicle. Rebase when the pointer count changes
// so adding/removing a finger never jumps the decal.
export function artworkGestureFrame(points){
  const [a,b]=points;
  if(!a)return null;
  return b?{mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},dist:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),angle:Math.atan2(b.y-a.y,b.x-a.x),two:true}:
    {mid:a,dist:1,angle:0,two:false};
}
export function artworkGesturePosition(start,from,to){
  const result={...start,x:start.x+to.mid.x-from.mid.x,y:start.y+to.mid.y-from.mid.y};
  if(from.two&&to.two){
    result.scale=start.scale*to.dist/from.dist;
    const delta=to.angle-from.angle;
    result.rotation=start.rotation+Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI;
  }
  return result;
}
