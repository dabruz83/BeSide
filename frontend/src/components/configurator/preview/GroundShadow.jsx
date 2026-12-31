// The large van's front WebP ends abruptly at row 1199. Fade only the
// floor between the lowest tyre and that edge, in original canvas units.
export function VanFloorFade({id,frame}) {
  return <>
    <linearGradient id={id+'-fade'} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="1121" y2="1199">
      <stop offset="0" stopColor="white"/>
      <stop offset=".25" stopColor="white" stopOpacity=".84"/>
      <stop offset=".5" stopColor="white" stopOpacity=".5"/>
      <stop offset=".75" stopColor="white" stopOpacity=".16"/>
      <stop offset="1" stopColor="white" stopOpacity="0"/>
    </linearGradient>
    <mask id={id} maskUnits="userSpaceOnUse" {...frame} style={{maskType:'alpha'}}>
      <rect width={frame.width} height={frame.height} fill={`url(#${id}-fade)`}/>
    </mask>
  </>;
}

// Keep the original shadow footprint. The minibus has an independent layer,
// whereas commercial vehicles carry the floor alpha in the base image.
export function GroundShadow({vehicle,view,id,frame,shadow,base}) {
  const compact=vehicle==='commercial_compact';
  const flatbed=vehicle==='commercial_flatbed';
  const minibus=vehicle==='minibus';
  if(!minibus&&!compact&&!flatbed){
    return shadow?<image href={shadow} {...frame} aria-hidden="true"/>:null;
  }
  // Suppress opaque pixels before softening the commercial floor underlay.
  // Align the soft contact cores to the tread bottoms in the two 4800×3000 views.
  const contacts=view==='front'?[[985,2223,220],[2180,2282,290],[3810,2126,215]]
    :[[1010,2212,220],[2190,2285,290],[3850,2157,215]];
  const alpha=minibus?'0 .15 .43 .68 .85 .94 .98 1 1'
    :compact&&view==='front'?'0 .01 .09 .32 .62 .8 .84 .6 0'
    :'0 .01 .06 .14 .24 .32 .4 .32 0';
  return <>
    <defs>
      <filter id={id} filterUnits="userSpaceOnUse" x="0" y={minibus?1750:740}
        width={frame.width} height={minibus?800:510}>
        <feComponentTransfer in="SourceAlpha">
          <feFuncA type="table" tableValues={alpha}/>
        </feComponentTransfer>
        <feGaussianBlur stdDeviation={minibus?'18 12':flatbed?'16 10':'10 7'}/>
      </filter>
      {minibus&&<radialGradient id={id+'-contact'}>
        <stop stopOpacity=".84"/>
        <stop offset=".48" stopOpacity=".58"/>
        <stop offset="1" stopOpacity="0"/>
      </radialGradient>}
    </defs>
    {minibus&&contacts.map(([cx,cy,rx])=><ellipse key={cx} cx={cx} cy={cy} rx={rx} ry="56" fill={`url(#${id}-contact)`} aria-hidden="true"/>)}
    {/* Only the far passenger-side front tyre needs an extra contact core.
        The soft outer ellipse joins the existing underbody shadow. */}
    {minibus&&view==='front'&&<g aria-hidden="true" pointerEvents="none">
      <ellipse cx="900" cy="2220" rx="190" ry="48" fill={`url(#${id}-contact)`} opacity=".55"/>
      <ellipse cx="1050" cy="2225" rx="300" ry="58" fill={`url(#${id}-contact)`} opacity=".22"/>
    </g>}
    <image href={shadow||base} {...frame} filter={`url(#${id})`} aria-hidden="true"/>
  </>;
}
