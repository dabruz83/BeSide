import {colorMatrixForHex} from '../data/cityCarRenderAssets';

// Preset masks share the original vehicle coordinates. Text and logo are
// projected to the visible side, then clipped to painted body panels.
export function CityCarGraphics({layer,id,view,width,height}) {
  const {graphic:g,motif,diamonds,mask,source}=layer;
  const frame={x:0,y:0,width,height,preserveAspectRatio:'none'};
  const x=(view==='front'?5650:5700)+Number(g.positionX||0);
  const y=(view==='front'?2790:2790)+Number(g.positionY||0);
  const scale=Math.max(.4,Math.min(1.6,Number(g.scale)||1));
  const angle=view==='front'?-9:-5;
  const color=/^#[0-9a-f]{6}$/i.test(g.hex)?g.hex:'#151515';
  return <g mask={`url(#${id}-body)`} pointerEvents="none">
    <defs>
      <mask id={id+'-body'} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height} style={{maskType:'alpha'}}><image href={mask} {...frame}/></mask>
      {motif&&<mask id={id+'-motif'} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height} style={{maskType:'alpha'}}><image href={motif} {...frame}/></mask>}
      {motif&&<filter id={id+'-color'} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values={colorMatrixForHex(color)}/></filter>}
    </defs>
    {motif&&<image href={source} {...frame} mask={`url(#${id}-motif)`} filter={`url(#${id}-color)`}/>}
    {diamonds&&<g transform={`translate(${view==='front'?6250:6100} 3150) rotate(${angle})`} fill={color} opacity=".92">
      {Array.from({length:7},(_,i)=><path key={i} d="M 0 -105 L 105 0 L 0 105 L -105 0 Z" transform={`translate(${(i-3)*195} ${i%2?95:0})`}/>)}
    </g>}
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
      {g.logo?.data&&<image href={g.logo.data} x="-600" y={g.text?-340:-210} width="1200" height="420" preserveAspectRatio="xMidYMid meet" opacity=".97"/>}
      {g.text&&<text x="0" y={g.logo?240:65} textAnchor="middle" fill={color} fontFamily="Arial, Helvetica, sans-serif" fontWeight="bold" fontSize="200" {...(g.text.length>12?{textLength:1500,lengthAdjust:'spacingAndGlyphs'}:{})}>{g.text}</text>}
    </g>
  </g>;
}
