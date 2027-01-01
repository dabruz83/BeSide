import {ArtworkGestureContext,artworkCoreAt} from '../hooks/useArtworkTouch';
import {useLayoutEffect,useRef,useContext} from 'react';
import {artworkHitBounds} from '../utils/artworkHitBounds.mjs';

// Padded areas sit below ALL original hit rectangles: a neighbouring graphic
// always wins over another item's empty margin. Artwork itself is never resized.
export function ArtworkHitArea({bounds,selected,onPointerDown,...props}) {
  const ref=useRef(null),shared=useContext(ArtworkGestureContext);
  const measure=()=>{
    const next=artworkHitBounds(bounds,ref.current?.getScreenCTM());
    for(const [key,value] of Object.entries(next))ref.current?.setAttribute(key,String(value));
  };
  useLayoutEffect(measure);
  useLayoutEffect(()=>{
    const el=ref.current;
    if(!el)return;
    const resize=new ResizeObserver(measure);resize.observe(el.ownerSVGElement);
    // CSS transforms do not trigger ResizeObserver. Watch the camera ancestors
    // too, including fullscreen and orientation/layout changes.
    const mutations=new MutationObserver(measure);
    for(let p=el.parentElement;p;p=p.parentElement)mutations.observe(p,{attributes:true,attributeFilter:['style','transform','class']});
    window.addEventListener('resize',measure);
    return()=>{resize.disconnect();mutations.disconnect();window.removeEventListener('resize',measure);};
  },[bounds.x,bounds.y,bounds.width,bounds.height]);
  return <rect ref={ref} {...bounds} data-art-padding="true" fill="transparent"
    stroke={selected?'#E0B840':'transparent'} strokeWidth="1.5" vectorEffect="non-scaling-stroke"
    onPointerDown={e=>{
      const core=e.pointerType!=='touch'?artworkCoreAt(e):null;
      const owner=core&&shared?.owners.get(core.ownerSVGElement?.dataset.artOwner);
      if(owner?.mouse){e.preventDefault();e.stopPropagation();const forwarded=Object.create(e);Object.defineProperties(forwarded,{currentTarget:{value:core},target:{value:core}});owner.mouse(forwarded,core.closest('[data-art-key]').dataset.artKey);return;}
      onPointerDown?.(e);
    }} style={{pointerEvents:'all',cursor:'move',touchAction:'none'}} {...props}/>;
}
