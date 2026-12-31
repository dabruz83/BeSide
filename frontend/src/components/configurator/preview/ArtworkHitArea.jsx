import {useLayoutEffect,useRef,useState} from 'react';
import {artworkHitBounds} from '../utils/artworkHitBounds.mjs';

// Padded areas sit below ALL original hit rectangles: a neighbouring graphic
// always wins over another item's empty margin. Artwork itself is never resized.
export function ArtworkHitArea({bounds,selected,...props}) {
  const ref=useRef(null),[box,setBox]=useState(bounds);
  const measure=()=>{
    const next=artworkHitBounds(bounds,ref.current?.getScreenCTM());
    setBox(old=>Object.keys(next).every(k=>Math.abs(old[k]-next[k])<.001)?old:next);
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
  return <rect ref={ref} {...box} data-art-padding="true" fill="transparent"
    stroke={selected?'#E0B840':'transparent'} strokeWidth="1.5" vectorEffect="non-scaling-stroke"
    style={{pointerEvents:'all',cursor:'move',touchAction:'none'}} {...props}/>;
}
