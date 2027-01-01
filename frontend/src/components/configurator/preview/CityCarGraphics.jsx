import {graphicForView} from '../data/graphicViewSync';
import {useRafState} from '../hooks/useRafState';
import {GRAPHIC_PRESETS} from '../data/cityCarRenderAssets';
import {updateGraphic} from '../data/graphicCollection';
import {ArtworkHitArea} from './ArtworkHitArea';
import {useArtworkTouch,ArtworkGestureScope} from '../hooks/useArtworkTouch';
import {motifBounds} from '../data/graphicMotifs';
import {useRef,useState,useLayoutEffect} from 'react';
import {CarDecals} from './CarDecals';
import {graphicPlacement,graphicTransform,clampPlacement,withGraphicPlacement,screenToGraphicPoint,rotationFromScrub,graphicRotationHandle} from '../data/graphicPlacement';

// All graphics remain clipped to the approved painted-body mask.
// The selection box is separate so it can recover a decal dragged over glass.
function SingleCarGraphics({layer,viewBox,view,width,height,editable=false,onGraphicChange,selectedItem,onSelectItem,ownerId}) {
  const {graphic:g,motif,motifPreset,vehicle='city_car'}=layer;
  const color=/^#[0-9a-f]{6}$/i.test(g.hex)?g.hex:'#151515';
  const [localSelected,setLocalSelected]=useState(null),[draft,setDraft]=useRafState(null);
  const selected=selectedItem===undefined?localSelected:selectedItem;
  const setSelected=item=>{setLocalSelected(item);onSelectItem?.(item);};
  const drag=useRef(null),root=useRef(null),[screenScale,setScreenScale]=useState(0);
  // Size the handle in CSS pixels, including the preview's current zoom.
  const measure=()=>{
    if(!editable)return;
    const svg=root.current;
    if(!svg)return;
    const rect=svg.getBoundingClientRect(),box=svg.viewBox.baseVal;
    const scale=Math.min(rect.width/box.width,rect.height/box.height);
    if(scale>0&&Number.isFinite(scale))setScreenScale(old=>Math.abs(old-scale)<.00001?old:scale);
  };
  useLayoutEffect(()=>{measure();});
  useLayoutEffect(()=>{
    const svg=root.current;
    if(!editable||!svg||typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(measure);observer.observe(svg);
    return ()=>observer.disconnect();
  },[editable]);
  const blockNative=e=>{e.preventDefault();e.stopPropagation();};
  const interactionStyle={touchAction:'none',userSelect:'none',WebkitUserSelect:'none',WebkitTouchCallout:'none',WebkitTapHighlightColor:'transparent'};
  const handleScale=screenScale>0?.12/screenScale:1;
  const handleGap=screenScale>0?30/screenScale:0;
  const items=[motif&&motifPreset?'motif':null,g.text?.trim()?'text':null,g.logo?.data?'image':null].filter(Boolean);
  const active=items.includes(selected)?selected:null;
  const placement=item=>draft?.view===view&&draft.item===item&&(item!=='motif'||draft.preset===g.preset)?draft.position:graphicPlacement(g,view,item,vehicle);
  const bounds=item=>item==='motif'?motifBounds(motifPreset):item==='image'?{x:-600,y:-225,width:1200,height:450}:
    {x:-Math.min(1500,Math.max(300,g.text.length*120))/2,y:-150,width:Math.min(1500,Math.max(300,g.text.length*120)),height:300};
  const getPoint=e=>{
    const svg=e.currentTarget.ownerSVGElement;
    return screenToGraphicPoint(e.clientX,e.clientY,svg.getBoundingClientRect(),svg.viewBox.baseVal);
  };
  const begin=(e,item,mode)=>{
    if(!editable||drag.current||e.pointerType==='touch'||(e.pointerType==='mouse'&&e.button!==0))return;
    e.stopPropagation();e.preventDefault();
    const start=placement(item),p=getPoint(e);
    setSelected(item);
    drag.current={id:e.pointerId,item,mode,start,p,startClientX:e.clientX,view,preset:g.preset,position:start};
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move=e=>{
    const d=drag.current;if(!d||d.id!==e.pointerId)return;
    e.preventDefault();e.stopPropagation();
    const p=getPoint(e);
    const position=d.mode==='rotate'?clampPlacement({...d.start,rotation:rotationFromScrub(d.start.rotation,d.startClientX,e.clientX)},view,vehicle):d.mode==='resize'?clampPlacement({...d.start,scale:d.start.scale*Math.hypot(p.x-d.start.x,p.y-d.start.y)/Math.max(1,Math.hypot(d.p.x-d.start.x,d.p.y-d.start.y))},view,vehicle):
      clampPlacement({...d.start,x:d.start.x+p.x-d.p.x,y:d.start.y+p.y-d.p.y},view,vehicle);
    d.position=position;setDraft({item:d.item,view,preset:d.preset,position});
  };
  const end=(e,commit)=>{
    const d=drag.current;if(!d||d.id!==e.pointerId)return;
    e.preventDefault();e.stopPropagation();
    drag.current=null;setDraft(null);
    if(commit&&d.view===view&&(d.item!=='motif'||d.preset===g.preset))onGraphicChange?.(withGraphicPlacement(g,view,d.item,d.position,vehicle));
  };
  const touch=useArtworkTouch({ownerId,onMouseStart:(e,key)=>begin(e,key,'move'),enabled:editable,scope:vehicle+':'+view+':'+g.preset,
    placement,clamp:p=>clampPlacement(p,view,vehicle),select:setSelected,
    onDraft:d=>setDraft(d?{item:d.key,view,preset:g.preset,position:d.pos}:null),
    onCommit:(item,pos)=>onGraphicChange?.(withGraphicPlacement(g,view,item,pos,vehicle))});
  const keyboard=(e,item)=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!delta)return;
    e.preventDefault();e.stopPropagation();setSelected(item);
    const p=placement(item),step=e.shiftKey?150:35;
    onGraphicChange?.(withGraphicPlacement(g,view,item,{...p,x:p.x+delta[0]*step,y:p.y+delta[1]*step},vehicle));
  };
  const pointerHandlers=(item,mode)=>({onPointerDown:e=>begin(e,item,mode),onPointerMove:move,onPointerUp:e=>end(e,true),
    onPointerCancel:e=>end(e,false),onLostPointerCapture:e=>end(e,false),onDoubleClick:e=>e.stopPropagation(),onContextMenu:blockNative,onDragStart:blockNative});
  return <>
    <CarDecals {...{layer,view,viewBox,width,height,placement,bounds,color}}/>
    {editable&&<svg ref={root} data-art-owner={ownerId} className="absolute inset-0 h-full w-full" viewBox={viewBox.join(' ')}
      style={{...interactionStyle,pointerEvents:'none'}} onContextMenu={blockNative} onDragStart={blockNative} {...touch}>
      {[...items.filter(item=>item!==active),...items.filter(item=>item===active)].map(item=><g key={'padding-'+item} data-art-key={item} transform={graphicTransform(view,placement(item),vehicle,item)}>
        <ArtworkHitArea bounds={bounds(item)} selected={item===active} {...pointerHandlers(item,'move')}/>
      </g>)}
      {[...items.filter(item=>item==='motif'),...items.filter(item=>item!=='motif'&&item!==active),...items.filter(item=>item!=='motif'&&item===active)].map(item=>{
      const b=bounds(item),chosen=item===active,p=placement(item);
      const rotation=graphicRotationHandle(view,p,b,vehicle,item,handleGap);
      return <g key={'handle-'+item} data-art-key={item}>
        <g transform={graphicTransform(view,p,vehicle,item)}>
        <rect {...b} rx="24" data-art-core="true" fill="transparent" stroke="transparent" strokeWidth="1.5" vectorEffect="non-scaling-stroke"
          tabIndex={0} role="button" aria-label={item==='motif'?'Sposta motivo':item==='text'?'Sposta scritta':'Sposta immagine'} onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))setSelected(item);}} onKeyDown={e=>keyboard(e,item)}
          style={{cursor:'move',...interactionStyle,pointerEvents:'all'}} {...pointerHandlers(item,'move')}/>
        {chosen&&[[-1,-1],[1,-1],[-1,1],[1,1]].map(([sx,sy])=><g className="hidden lg:block" key={sx+','+sy} transform={`translate(${b.x+(sx>0?b.width:0)} ${b.y+(sy>0?b.height:0)})`}>
          <circle r="75" fill="#E0B840" stroke="#151515" strokeWidth="1" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
          <circle r="85" fill="transparent" stroke="transparent" strokeWidth="25" vectorEffect="non-scaling-stroke" style={{cursor:'nwse-resize',...interactionStyle,pointerEvents:'all'}} {...pointerHandlers(item,'resize')}/>
        </g>)}
        </g>
        {chosen&&<g className="hidden lg:block">
          <line x1={rotation.top.x} y1={rotation.top.y} x2={rotation.handle.x} y2={rotation.handle.y} stroke="#E0B840" strokeWidth="1.5" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
          <g transform={`translate(${rotation.handle.x} ${rotation.handle.y}) scale(${handleScale})`}>
            <circle r="100" fill="#E0B840" stroke="#151515" strokeWidth="1" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
            <path d="M 43 -30 A 52 52 0 1 0 43 30 M 43 -30 L 5 -33 M 43 -30 L 43 -67" fill="none" stroke="#151515" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
            {draft?.item===item&&draft.view===view&&drag.current?.mode==='rotate'&&<g transform="translate(0 -255)" pointerEvents="none"><rect x="-164" y="-70" width="328" height="140" rx="48" fill="#151515" opacity=".94"/><text x="0" y="35" fill="#E0B840" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="600" fontSize="100">{p.rotation}°</text></g>}
            <circle r="184" fill="transparent"
              tabIndex={0} role="button" aria-label={item==='motif'?'Ruota motivo':item==='text'?'Ruota scritta':'Ruota immagine'} style={{cursor:'ew-resize',...interactionStyle,pointerEvents:'all'}}
              onKeyDown={e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();e.stopPropagation();onGraphicChange?.(withGraphicPlacement(g,view,item,{...p,rotation:p.rotation+((e.key==='ArrowRight'?1:-1)*(e.shiftKey?5:1))},vehicle));}}
              {...pointerHandlers(item,'rotate')}/>
          </g>
        </g>}
      </g>;
      })}
    </svg>}
  </>;
}

export function CityCarGraphics(props){
 const items=props.layer.graphic.items;
 if(!Array.isArray(items))return <SingleCarGraphics {...props}/>;
 return <ArtworkGestureScope>{items.map(record=>{
  const item=graphicForView(record,props.view);
  const preset=GRAPHIC_PRESETS.find(p=>p.id===item.preset),kind=item.kind||'motif';
  const layer={...props.layer,graphic:item,motifPreset:preset,motif:preset?.views[props.view]||null};
  return <SingleCarGraphics key={item.id} {...props} ownerId={item.id} layer={layer}
    selectedItem={props.selectedItem===item.id?kind:null} onSelectItem={()=>props.onSelectItem?.(item.id)}
    onGraphicChange={patch=>props.onGraphicChange?.(updateGraphic(props.layer.graphic,item.id,patch))}/>;
 })}</ArtworkGestureScope>;
}
