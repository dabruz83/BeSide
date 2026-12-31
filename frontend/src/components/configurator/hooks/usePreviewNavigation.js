import {useEffect,useRef,useState} from 'react';
import {INITIAL_CAMERA,panCamera,zoomCamera,clampCamera} from '../utils/previewNavigation';
const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function usePreviewNavigation(view,onBackgroundTap){
  const tap=useRef(null);
  const viewport=useRef(null),current=useRef(INITIAL_CAMERA),points=useRef(new Map()),gesture=useRef(null);
  const [camera,setCamera]=useState(INITIAL_CAMERA);
  const apply=c=>{current.current=c;setCamera(c);};
  const reset=()=>{tap.current=null;points.current.clear();gesture.current=null;apply(INITIAL_CAMERA);};
  useEffect(()=>{reset();},[view]);
  useEffect(()=>{
    const el=viewport.current;
    if(!el||typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(()=>apply(clampCamera(current.current,el.clientWidth,el.clientHeight)));
    observer.observe(el);return()=>observer.disconnect();
  },[view]);
  const dimensions=()=>{const el=viewport.current;return [el?.clientWidth||0,el?.clientHeight||0];};
  const point=e=>{const r=viewport.current.getBoundingClientRect();return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};};
  const startGesture=()=>{
    const [a,b]=points.current.values();
    gesture.current=a?{camera:current.current,point:b?midpoint(a,b):a,distance:b?distance(a,b):0}:null;
  };
  const pointerDown=e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    if(points.current.size>=2)return;
    tap.current=!points.current.size&&e.isPrimary&&!e.target.closest?.('[data-art-key]')
      ?{x:e.clientX,y:e.clientY,time:e.timeStamp}:null;
    points.current.set(e.pointerId,point(e));
    e.currentTarget.setPointerCapture?.(e.pointerId);
    startGesture();
  };
  // Never reinterpret the remaining finger of a pinch as a new tap.
  const withinTap=e=>tap.current&&Math.hypot(e.clientX-tap.current.x,e.clientY-tap.current.y)<=6;
  const pointerMove=e=>{
    if(!points.current.has(e.pointerId)||!gesture.current)return;
    if(!withinTap(e))tap.current=null;
    points.current.set(e.pointerId,point(e));
    const [a,b]=points.current.values(),g=gesture.current,[w,h]=dimensions();
    if(b&&g.distance>0){
      apply(zoomCamera(g.camera,g.camera.zoom*distance(a,b)/g.distance,g.point,midpoint(a,b),w,h));
    }else if(a&&g.camera.zoom>1){
      apply(panCamera(g.camera,a.x-g.point.x,a.y-g.point.y,w,h));
    }
  };
  const pointerEnd=e=>{
    if(!points.current.delete(e.pointerId))return;
    if(e.type==='pointerup'&&withinTap(e)&&e.timeStamp-tap.current.time<450)onBackgroundTap?.();
    tap.current=null;
    startGesture();
  };
  const doubleClick=e=>{
    if(e.target.closest?.("[data-art-key]"))return;
    const p=point(e),[w,h]=dimensions();
    if(current.current.zoom>1)reset();
    else apply(zoomCamera(current.current,2,p,p,w,h));
  };
  const toggleZoom=()=>{
    const [w,h]=dimensions();
    if(current.current.zoom>1)reset();
    else apply(zoomCamera(current.current,2,{x:0,y:0},{x:0,y:0},w,h));
  };
  const zoomBy=delta=>{
    const center={x:0,y:0};
    apply(zoomCamera(current.current,current.current.zoom+delta,center,center,...dimensions()));
  };
  // Once a pinch starts on the background, its second contact belongs to
  // the camera even if it lands on a decal.
  const continueCamera=e=>{
    if(e.pointerType==='touch'&&points.current.size){
      e.stopPropagation();
      pointerDown(e);
    }
  };
  return {viewport,camera,reset,toggleZoom,zoomBy,handlers:{onPointerDownCapture:continueCamera,onPointerDown:pointerDown,onPointerMove:pointerMove,onPointerUp:pointerEnd,onPointerCancel:pointerEnd,onLostPointerCapture:pointerEnd,onDoubleClick:doubleClick}};
}
