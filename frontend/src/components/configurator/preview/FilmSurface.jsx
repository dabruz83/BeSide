import {textureRotation} from '../data/filmMaterials';
// Existing masked 2D vehicle renderer: material overlays stay inside the
// approved mask. The source photo supplies volume, highlights and shadows.
export function FilmSurface({material,id,width,height,view,zone}) {
  if(!material || material.kind==='solid')return null;
  const {texture,colors,kind}=material;
  const rect={x:0,y:0,width,height};
  return <>
    <defs>
      {colors && <linearGradient id={id+'-flip'} x1="5%" y1={view==='rear'?'85%':'10%'} x2="95%" y2={view==='rear'?'15%':'90%'}>
        {colors.map((color,i)=><stop key={i} offset={i/(colors.length-1)} stopColor={color}/>)}
      </linearGradient>}
      {texture && <pattern id={id+'-texture'} patternUnits="userSpaceOnUse" width={texture.size} height={texture.height||texture.size}
        patternTransform={`rotate(${textureRotation(texture,view,zone)})`}>
        <image href={texture.src} x="0" y="0" width={texture.size} height={texture.height||texture.size} preserveAspectRatio="none" />
      </pattern>}
    </defs>
    {colors && <rect {...rect} fill={`url(#${id}-flip)`} opacity={material.amount} style={{mixBlendMode:kind==='flip'?'color':material.pearlBlend||'soft-light'}} />}
    {texture && <rect {...rect} fill={`url(#${id}-texture)`} opacity={texture.opacity} style={{mixBlendMode:texture.blend}} />}
  </>;
}
