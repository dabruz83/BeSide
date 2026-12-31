// Expand only the interaction rectangle. Convert CSS-pixel distances through
// the complete screen matrix (camera zoom, vehicle perspective and item scale).
export function artworkHitBounds(bounds, matrix, margin=20, minHeight=100) {
  if (!matrix) return bounds;
  const {a,b,c,d}=matrix, det=Math.abs(a*d-b*c);
  if (!Number.isFinite(det)||det<1e-10) return bounds;
  const sx=det/Math.hypot(c,d), sy=det/Math.hypot(a,b);
  const px=margin/sx, py=Math.max(margin/sy,(minHeight/sy-bounds.height)/2);
  return {x:bounds.x-px,y:bounds.y-py,width:bounds.width+2*px,height:bounds.height+2*py};
}
