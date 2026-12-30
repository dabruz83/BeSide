// Local coordinates in the commercial editor's 400 × 400 motif frame.
// The accent sits on the solid silhouette to avoid a hairline when rotated.
export const geoBody = [[12,202],[74,140],[278,140],[228,190],[324,190],[224,290],[12,290]];
export const geoAccent = [[12,270],[50,232],[166,232],[208,190],[324,190],[224,290],[12,290]];

function contains(points,x,y) {
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [ax,ay]=points[j], [bx,by]=points[i];
    if((ay>y)!==(by>y) && x<ax+(y-ay)*(bx-ax)/(by-ay)) inside=!inside;
  }
  return inside;
}

export function geoColorAt(x,y) {
  if(contains(geoAccent,x,y)) return 'q';
  return contains(geoBody,x,y) ? 'p' : null;
}
