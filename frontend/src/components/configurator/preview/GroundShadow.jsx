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
  const alpha=minibus?'0 .12 .36 .62 .80 .9 .96 .99 1'
    :compact&&view==='front'?'0 .01 .09 .32 .62 .8 .84 .6 0'
    :'0 .01 .06 .14 .24 .32 .4 .32 0';
  return <>
    <defs>
      <filter id={id} filterUnits="userSpaceOnUse" x="0" y={minibus?1750:740}
        width={frame.width} height={minibus?800:510}>
        <feComponentTransfer in="SourceAlpha">
          <feFuncA type="table" tableValues={alpha}/>
        </feComponentTransfer>
        {!minibus&&<feGaussianBlur stdDeviation={flatbed?'16 10':'10 7'}/>}
      </filter>
    </defs>
    <image href={shadow||base} {...frame} filter={`url(#${id})`} aria-hidden="true"/>
  </>;
}
