import {useRef,useEffect,useLayoutEffect,useContext,createContext,createElement} from 'react';
import {artworkGestureFrame,artworkGesturePosition} from '../utils/artworkGesture';

export const ArtworkGestureContext=createContext(null);
export function ArtworkGestureScope({children}){const owner=useRef(null);if(!owner.owners)owner.owners=new Map();return createElement(ArtworkGestureContext.Provider,{value:owner},createElement('div',{'data-art-collection':true,className:'absolute inset-0 pointer-events-none'},children));}
export function artworkCoreAt(event){
 const group=event.currentTarget.closest?.('[data-art-collection]');
 if(!group||!event.target.hasAttribute?.('data-art-padding'))return null;
 return document.elementsFromPoint(event.clientX,event.clientY).find(el=>el.hasAttribute('data-art-core')&&el.closest('[data-art-collection]')===group)||null;
}

// Touch gestures take precedence over camera navigation only when starting
// on an artwork item. A touch on the surrounding preview remains camera input.
export function useArtworkTouch({enabled,scope,placement,clamp,select,onDraft,onCommit,ownerId,onMouseStart}){
  const shared=useContext(ArtworkGestureContext),token=useRef({});
  const points=useRef(new Map()),active=useRef(null);
  const clear=()=>{if(shared?.current?.token===token.current)shared.current=null;points.current.clear();active.current=null;onDraft(null);};
  useEffect(()=>{clear();return ()=>{if(shared?.current?.token===token.current)shared.current=null;};},[scope,enabled]);
  const point=e=>{
    const svg=e.currentTarget.ownerSVGElement||e.currentTarget;
    return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  };
  const rebase=d=>{d.start={...d.pos};d.frame=artworkGestureFrame([...points.current.values()]);};
  const down=e=>{
    if(!enabled||e.pointerType!=='touch')return;
    if(shared?.current&&shared.current.token!==token.current)return shared.current.down(e);
    const core=!active.current?artworkCoreAt(e):null,owner=core?.ownerSVGElement?.dataset.artOwner;
    if(owner&&owner!==ownerId&&shared?.owners.has(owner))return shared.owners.get(owner).down(e);
    const key=(core||e.target).closest('[data-art-key]')?.getAttribute('data-art-key');
    if(!active.current&&!key)return;
    if(points.current.size>=2){e.stopPropagation();return;}
    e.preventDefault();e.stopPropagation();
    if(!active.current){select(key);active.current={key,pos:{...placement(key)},moved:false};}
    if(shared)shared.current={token:token.current,down,move,end};
    points.current.set(e.pointerId,point(e));e.currentTarget.setPointerCapture?.(e.pointerId);rebase(active.current);
  };
  const move=e=>{
    if(shared?.current&&shared.current.token!==token.current)return shared.current.move(e);
    const d=active.current;
    if(!d||!points.current.has(e.pointerId))return;
    e.preventDefault();e.stopPropagation();
    points.current.set(e.pointerId,point(e));
    const p=artworkGesturePosition(d.start,d.frame,artworkGestureFrame([...points.current.values()]));
    d.pos=clamp(p);d.moved=true;onDraft({key:d.key,pos:d.pos});
  };
  const end=(e,commit)=>{
    if(shared?.current&&shared.current.token!==token.current)return shared.current.end(e,commit);
    const d=active.current;
    if(!d||!points.current.has(e.pointerId))return;
    e.stopPropagation();
    points.current.delete(e.pointerId);
    if(!commit){clear();return;}
    if(points.current.size){rebase(d);return;}
    clear();
    if(d.moved)onCommit(d.key,d.pos);
  };
  useLayoutEffect(()=>{if(!shared||!ownerId)return;shared.owners.set(ownerId,{down,mouse:onMouseStart});return()=>shared.owners.delete(ownerId);});
  return {onPointerDownCapture:down,onPointerMoveCapture:move,onPointerUpCapture:e=>end(e,true),
    onPointerCancelCapture:e=>end(e,false),onLostPointerCapture:e=>end(e,false)};
}
