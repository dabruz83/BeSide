import {graphicForView} from '../data/graphicViewSync';
import {useRafState} from '../hooks/useRafState';
import {updateGraphic,croppedBounds} from '../data/graphicCollection';
import {ArtworkHitArea} from './ArtworkHitArea';
import {CommercialGeo} from './CommercialGeo';
import {useState,useRef,useId} from 'react';
import {commercialMask} from '../data/commercialAssets';
import {COMMERCIAL_GRAPHIC_PROFILES,commercialPlacement,commercialPlane,seamClips,edgeColor} from '../data/commercialGraphicProfiles';
import {useArtworkTouch,ArtworkGestureScope} from '../hooks/useArtworkTouch';
const fields=[['phone','Telefono'],['email','Email'],['website','Sito web'],['address','Indirizzo']];
const safeColor=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
const rearMode=g=>g?.rearMode|| (g?.rearMotif?'manual':'auto');
function RearContinuation({layout,pos,p,q,profile}){const runs=[];for(let y=0;y<977;y++){const c=edgeColor(layout,pos,y+.5,profile),last=runs[runs.length-1];if(last&&last.c===c)last.end=y+1;else runs.push({c,start:y,end:y+1});}return <g transform={profile.rear.tailSlope?`matrix(1 ${profile.rear.tailSlope} 0 1 0 ${-profile.rear.tailSlope*profile.rear.seam[0][1]})`:undefined}>{runs.filter(r=>r.c).map(r=><rect key={r.start} x="-1000" y={r.start} width="2600" height={r.end-r.start+.02} fill={r.c==='p'?p:q}/>)}</g>;}
function SingleCommercialArtwork({vehicle,graphic:g,view,editable=false,selected,setSelected=()=>{},onChange=()=>{},ownerId}){
  const drag=useRef(null),[draft,setDraft]=useRafState(null),uid=useId();
  const profile=COMMERCIAL_GRAPHIC_PROFILES[vehicle],geo=profile[view];
  const rear=view==='rear', p=safeColor(g?.primary,'#173c65'), q=safeColor(g?.secondary,'#ed8b35'), ink=safeColor(g?.ink,'#253746');
  const id='commercial-art-'+uid.replace(/:/g,'');
  const clips=seamClips(profile.rear.seam);
  const [mx,my,ma]=geo.motif,[lx,ly,la]=geo.logo,[cx,cy,ca]=geo.contacts;
  const [tx,ty,ta]=geo.tail||[0,0,0], [rx,ry,ra,rw]=geo.rearContacts||[0,0,0,0];
  const posFor=k=>draft?.key===k?draft.pos:commercialPlacement(vehicle,g,view,k);
  const commit=(key,pos)=>onChange({placements:{...g?.placements,[view]:{...g?.placements?.[view],[key]:pos}}});
  const point=e=>{const svg=e.currentTarget.ownerSVGElement;return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());};
  const handlers=(key,mode,cx,cy)=>({onPointerDown:e=>{if(!editable||e.button>0||e.pointerType==='touch')return;e.preventDefault();e.stopPropagation();setSelected(key);const p=point(e),start=posFor(key);drag.current={key,mode,p,start,cx,cy,id:e.pointerId,clientX:e.clientX};e.currentTarget.setPointerCapture(e.pointerId);},onPointerMove:e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;e.preventDefault();const p=point(e),v={...d.start};if(d.mode==='move'){v.x=Math.max(-1200,Math.min(1200,v.x+p.x-d.p.x));v.y=Math.max(-700,Math.min(700,v.y+p.y-d.p.y));}else if(d.mode==='rotate')v.rotation=Math.round(d.start.rotation+(e.clientX-d.clientX)*.7);else v.scale=Math.max(.2,Math.min(4,d.start.scale*Math.hypot(p.x-d.cx-d.start.x,p.y-d.cy-d.start.y)/Math.max(1,Math.hypot(d.p.x-d.cx-d.start.x,d.p.y-d.cy-d.start.y))));d.pos=v;setDraft({key:d.key,pos:v});},onPointerUp:e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;drag.current=null;setDraft(null);if(d.pos)onChange({placements:{...g.placements,[view]:{...g.placements?.[view],[d.key]:d.pos}}});},onPointerCancel:()=>{drag.current=null;setDraft(null);},onLostPointerCapture:()=>{drag.current=null;setDraft(null);}});
  const touch=useArtworkTouch({ownerId,onMouseStart:(e,key)=>{const a=hitAreas.find(a=>a.k===key);if(a)handlers(key,'move',a.x,a.y).onPointerDown(e);},enabled:editable&&!!g,scope:vehicle+':'+view,placement:posFor,
    clamp:p=>({...p,x:Math.max(-1200,Math.min(1200,p.x)),y:Math.max(-700,Math.min(700,p.y)),scale:Math.max(.2,Math.min(4,p.scale))}),
    select:setSelected,onDraft:setDraft,onCommit:commit});
  if(!g)return null;
  const transform=(k,x,y,angle=0)=>{const p=posFor(k);return `translate(${x+p.x} ${y+p.y}) matrix(${commercialPlane(p,angle).join(' ')} 0 0) rotate(${p.rotation}) scale(${p.scale}) scale(${p.scaleX||1} ${p.scaleY||1}) scale(${p.flipX?-1:1} ${p.flipY?-1:1}) ${k==='rearContacts'?'skewY(2) scale(.92 1)':(['logo','company','activity','contacts'].includes(k)?`skewY(${rear?-3:3}) scale(.94 1)`:'')}`;};
  const contacts=fields.filter(([k])=>g[k]);
  const hitAreas=[];
  const addArea=(k,x,y,w,h,angle=0)=>hitAreas.push({k,x,y,w,h,angle,bounds:{x:k==='contacts'||k==='rearContacts'?0:-w/2,y:k==='contacts'||k==='rearContacts'?-10:-h/2,width:w,height:h}});
  if(g.layout&&g.layout!=='minimal')addArea('motif',mx,my,400,400,ma);
  if(rear&&rearMode(g)==='manual'&&(g.rearLayout||g.layout)!=='minimal')addArea('rearMotif',tx,ty,g.rearLayout==='continuation'?700:400,g.rearLayout==='continuation'?800:400,g.rearLayout==='continuation'?0:ta);
  if(g.logo)addArea('logo',lx,ly,180,70,la);
  for(const [i,k] of ['company','activity'].entries())if(g[k])addArea(k,geo[k][0],geo[k][1],Math.max(90,Math.min(300,g[k].length*(i?10:17))),32,geo[k][2]);
  if(contacts.length)addArea('contacts',cx,cy,geo.contacts[3],90,ca);
  if(rear&&g.rearContacts&&contacts.length)addArea('rearContacts',rx,ry,rw,90,ra);
  const cropId=k=>Object.values(posFor(k).crop||{}).some(v=>v>0)?`url(#${id}-crop-${k})`:undefined;
  const block=(x,y,w,angle,key)=> <g clipPath={cropId(key)} transform={transform(key,x,y,angle)} fill={ink} fontFamily="Inter, Arial, sans-serif" fontWeight="500">{contacts.map(([k],i)=><g key={k} transform={`translate(0 ${i*19})`}>{g.icons!==false&&<g fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{k==='phone'?<path d="M1 1h4l2 4-2 2q2 4 6 6l2-2 4 2v4Q2 18 1 1Z" transform="scale(.65)"/>:k==='email'?<><rect x="0" y="1" width="12" height="9" rx="1"/><path d="m1 2 5 4 5-4"/></>:k==='website'?<><circle cx="6" cy="6" r="5"/><path d="M1 6h10M6 1q-5 5 0 10q5-5 0-10"/></>:<><path d="M6 13Q-4 3 6 0Q16 3 6 13Z"/><circle cx="6" cy="4" r="1.5"/></>}</g>}<text x={g.icons===false?0:18} y="10" fontSize={Math.min(15,w/Math.max(1,String(g[k]).length)*1.6)}>{String(g[k]).slice(0,100)}</text></g>)}</g>;
  return <svg data-art-owner={ownerId} className="absolute inset-0 h-full w-full" style={{pointerEvents:'none',touchAction:editable?'none':'auto',userSelect:'none',WebkitTouchCallout:'none'}} {...touch} onContextMenu={editable?e=>e.preventDefault():undefined} viewBox="0 0 1600 977" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs><filter id={`${id}-logo-color`}><feFlood floodColor={ink}/><feComposite in2="SourceAlpha" operator="in"/></filter>{hitAreas.map(({k,bounds})=><clipPath key={k} id={`${id}-crop-${k}`}><rect {...croppedBounds(bounds,posFor(k).crop)}/></clipPath>)}{geo.bed&&<mask id={id+"-bed-hardware"} maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="977" style={{maskType:"luminance"}}><rect width="1600" height="977" fill="white"/>{geo.hardware.map(d=><path key={d} d={d} fill="black"/>)}</mask>}<mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="977" style={{maskType:'alpha'}}><image href={commercialMask(vehicle,view)} width="1600" height="977" preserveAspectRatio="none"/>{geo.bed&&<g mask={`url(#${id}-bed-hardware)`}>{geo.bed.map(d=><path key={d} d={d} fill="white"/>)}</g>}</mask><clipPath id={`${id}-side`} clipPathUnits="userSpaceOnUse"><path d={rear?clips.side:"M0 0H1600V977H0Z"}/></clipPath><clipPath id={`${id}-tail`} clipPathUnits="userSpaceOnUse"><path d={clips.tail}/></clipPath></defs><g pointerEvents="none" mask={`url(#${id})`}>
    <g clipPath={`url(#${id}-side)`}><g clipPath={cropId('motif')} transform={transform('motif',mx,my,ma)}><g transform="translate(-200 -200)" opacity=".92">
    {g.layout==='diagonal'&&<><path d="M0 0H85L240 400H0Z" fill={p}/><path d="M85 0H100L255 400H240Z" fill={q}/></>}
    {g.layout==='lower'&&<><path d="M0 245H400V400H0Z" fill={p}/><path d="M0 235H400V245H0Z" fill={q}/></>}
    {g.layout==='wave'&&<><path d="M0 100Q150 330 400 180V400H0Z" fill={p}/><path d="M0 100Q150 330 400 180" stroke={q} strokeWidth="12" fill="none"/></>}
    {g.layout==='geo'&&<CommercialGeo primary={p} secondary={q}/>}
    {g.layout==='half'&&<><path d="M0 0H100L180 400H0Z" fill={p}/><path d="M100 0H110L190 400H180Z" fill={q}/></>}
    </g></g></g>
    {rear&&rearMode(g)==='auto'&&<g clipPath={`url(#${id}-tail)`} opacity=".92"><RearContinuation layout={g.layout} pos={posFor('motif')} p={p} q={q} profile={profile}/></g>}
    {rear&&rearMode(g)==='manual'&&g.rearLayout==='continuation'&&<g clipPath={`url(#${id}-tail)`} opacity=".92"><g clipPath={cropId('rearMotif')} transform={transform('rearMotif',tx,ty,0)}><g transform={`translate(${-tx} ${-ty})`}><RearContinuation layout={g.rearSnapshot?.layout||g.layout} pos={g.rearSnapshot?.pos||commercialPlacement(vehicle,g,'rear','motif')} p={p} q={q} profile={profile}/></g></g></g>}
    {rear&&rearMode(g)==='manual'&&g.rearLayout!=='continuation'&&(g.rearLayout||g.layout)!=='minimal'&&<g clipPath={`url(#${id}-tail)`}><g clipPath={cropId('rearMotif')} transform={transform('rearMotif',tx,ty,ta)}><g transform="translate(-200 -200)" opacity=".92">    {(g.rearLayout||g.layout)==='diagonal'&&<><path d="M0 0H85L240 400H0Z" fill={p}/><path d="M85 0H100L255 400H240Z" fill={q}/></>}
    {(g.rearLayout||g.layout)==='lower'&&<><path d="M0 245H400V400H0Z" fill={p}/><path d="M0 235H400V245H0Z" fill={q}/></>}
    {(g.rearLayout||g.layout)==='wave'&&<><path d="M0 100Q150 330 400 180V400H0Z" fill={p}/><path d="M0 100Q150 330 400 180" stroke={q} strokeWidth="12" fill="none"/></>}
    {(g.rearLayout||g.layout)==='geo'&&<CommercialGeo primary={p} secondary={q}/>}
    {(g.rearLayout||g.layout)==='half'&&<><path d="M0 0H100L180 400H0Z" fill={p}/><path d="M100 0H110L190 400H180Z" fill={q}/></>}
</g></g></g>}
    {/^data:image\/png;base64,/.test(g.logo||'')&&<g clipPath={cropId('logo')} transform={transform('logo',lx,ly,la)}><image filter={g.colorize?`url(#${id}-logo-color)`:undefined} href={g.logo} x="-90" y="-35" width="180" height="70" preserveAspectRatio="xMidYMid meet"/></g>}
    {['company','activity'].map((k,i)=><g key={k} clipPath={cropId(k)} transform={transform(k,...geo[k])}><text fill={ink} textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontSize={i?17:30} fontWeight={i?500:600}>{g[k]}</text></g>)}
    {block(cx,cy,geo.contacts[3],ca,'contacts')}
    {rear&&g.rearContacts&&block(rx,ry,rw,ra,'rearContacts')}
    </g>
    {editable&&[...hitAreas.filter(a=>a.k!==selected),...hitAreas.filter(a=>a.k===selected)].map(({k,x,y,angle,bounds})=><g key={'padding-'+k} data-art-key={k} transform={transform(k,x,y,angle)}>
      <ArtworkHitArea bounds={bounds} selected={selected===k} {...handlers(k,'move',x,y)}/>
    </g>)}
    {editable&&hitAreas.map(({k,x,y,w,h,angle,bounds})=><g key={'core-'+k} clipPath={k==='motif'?`url(#${id}-side)`:k==='rearMotif'?`url(#${id}-tail)`:undefined}><g data-art-key={k} transform={transform(k,x,y,angle)} style={{touchAction:'none',userSelect:'none',WebkitTouchCallout:'none',pointerEvents:'all'}}>
      <rect {...bounds} data-art-core="true" fill="transparent" {...handlers(k,'move',x,y)}/>
      {selected===k&&<g className="hidden lg:block"><circle cx={w/2} cy={h/2} r="32" fill="#E0B840" fillOpacity=".85" stroke="white" strokeWidth="3" {...handlers(k,'resize',x,y)}/><circle cy={-h/2-35} r="28" fill="#E0B840" stroke="white" strokeWidth="3" {...handlers(k,'rotate',x,y)}/></g>}
    </g></g>)}
  </svg>;
}


export function CommercialArtwork(props){
 const items=props.graphic?.items;
 if(!Array.isArray(items))return <SingleCommercialArtwork {...props}/>;
 return <ArtworkGestureScope>{items.map(item=><SingleCommercialArtwork key={item.id} {...props} ownerId={item.id} graphic={graphicForView(item,props.view)}
   selected={props.selected?.split('::')[0]===item.id?(props.selected.split('::')[1]||item.kind):null} setSelected={part=>props.setSelected?.(item.id+(part===item.kind?'':'::'+part))}
   onChange={patch=>props.onChange?.(updateGraphic(props.graphic,item.id,patch,true))}/>)}</ArtworkGestureScope>;
}
