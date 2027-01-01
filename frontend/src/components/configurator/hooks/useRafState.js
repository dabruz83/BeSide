import {useEffect,useRef,useState} from 'react';
// Pointer streams may arrive faster than paint. Persist only on pointerup;
// drafts are coalesced to one React update per animation frame.
export function useRafState(initial){
 const [value,setValue]=useState(initial),frame=useRef(null),pending=useRef(initial);
 useEffect(()=>()=>{if(frame.current!==null)cancelAnimationFrame(frame.current);},[]);
 const set=next=>{
  pending.current=next;
  if(next===null){if(frame.current!==null)cancelAnimationFrame(frame.current);frame.current=null;setValue(null);return;}
  if(frame.current===null)frame.current=requestAnimationFrame(()=>{frame.current=null;setValue(pending.current);});
 };
 return [value,set];
}
