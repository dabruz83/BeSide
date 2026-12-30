import {useRef,useEffect} from 'react';
import {artworkGestureFrame,artworkGesturePosition} from '../utils/artworkGesture';

// Touch gestures take precedence over camera navigation only when starting
// on an artwork item. A touch on the surrounding preview remains camera input.
export function useArtworkTouch({enabled,scope,placement,clamp,select,onDraft,onCommit}){
  const points=useRef(new Map()),active=useRef(null);
  const clear=()=>{points.current.clear();active.current=null;onDraft(null);};
  useEffect(()=>{clear();},[scope,enabled]);
  const point=e=>{
    const svg=e.currentTarget.ownerSVGElement||e.currentTarget;
    return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  };
  const rebase=d=>{d.start={...d.pos};d.frame=artworkGestureFrame([...points.current.values()]);};
  const down=e=>{
    if(!enabled||e.pointerType!=='touch')return;
    const key=e.target.closest('[data-art-key]')?.getAttribute('data-art-key');
    if(!active.current&&!key){select(null);return;}
    if(points.current.size>=2){e.stopPropagation();return;}
    e.preventDefault();e.stopPropagation();
    if(!active.current){select(key);active.current={key,pos:{...placement(key)},moved:false};}
    points.current.set(e.pointerId,point(e));e.currentTarget.setPointerCapture?.(e.pointerId);rebase(active.current);
  };
  const move=e=>{
    const d=active.current;
    if(!d||!points.current.has(e.pointerId))return;
    e.preventDefault();e.stopPropagation();
    points.current.set(e.pointerId,point(e));
    const p=artworkGesturePosition(d.start,d.frame,artworkGestureFrame([...points.current.values()]));
    d.pos=clamp(p);d.moved=true;onDraft({key:d.key,pos:d.pos});
  };
  const end=(e,commit)=>{
    const d=active.current;
    if(!d||!points.current.has(e.pointerId))return;
    e.stopPropagation();
    points.current.delete(e.pointerId);
    if(!commit){clear();return;}
    if(points.current.size){rebase(d);return;}
    clear();
    if(d.moved)onCommit(d.key,d.pos);
  };
  return {onPointerDownCapture:down,onPointerMoveCapture:move,onPointerUpCapture:e=>end(e,true),
    onPointerCancelCapture:e=>end(e,false),onLostPointerCapture:e=>end(e,false)};
}
