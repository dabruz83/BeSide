import {ArtworkHitArea} from './ArtworkHitArea';
import {CommercialGeo} from './CommercialGeo';
import {useState,useRef,useId} from 'react';
import {commercialMask} from '../data/commercialAssets';
import {COMMERCIAL_GRAPHIC_PROFILES,commercialPlacement,seamClips,edgeColor} from '../data/commercialGraphicProfiles';
import {useArtworkTouch} from '../hooks/useArtworkTouch';
const fields=[['phone','Telefono'],['email','Email'],['website','Sito web'],['address','Indirizzo']];
const safeColor=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
const rearMode=g=>g?.rearMode|| (g?.rearMotif?'manual':'auto');
function RearContinuation({layout,pos,p,q,profile}){const runs=[];for(let y=0;y<977;y++){const c=edgeColor(layout,pos,y+.5,profile),last=runs[runs.length-1];if(last&&last.c===c)last.end=y+1;else runs.push({c,start:y,end:y+1});}return <g transform={profile.rear.tailSlope?`matrix(1 ${profile.rear.tailSlope} 0 1 0 ${-profile.rear.tailSlope*profile.rear.seam[0][1]})`:undefined}>{runs.filter(r=>r.c).map(r=><rect key={r.start} x="-1000" y={r.start} width="2600" height={r.end-r.start+.02} fill={r.c==='p'?p:q}/>)}</g>;}
export function CommercialArtwork({vehicle,graphic:g,view,editable=false,selected,setSelected=()=>{},onChange=()=>{}}){
  const drag=useRef(null),[draft,setDraft]=useState(null),uid=useId();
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
  const touch=useArtworkTouch({enabled:editable&&!!g,scope:vehicle+':'+view,placement:posFor,
    clamp:p=>({...p,x:Math.max(-1200,Math.min(1200,p.x)),y:Math.max(-700,Math.min(700,p.y)),scale:Math.max(.2,Math.min(4,p.scale))}),
    select:setSelected,onDraft:setDraft,onCommit:commit});
  if(!g)return null;
  const transform=(k,x,y,angle=0)=>{const p=posFor(k);return `translate(${x+p.x} ${y+p.y}) rotate(${angle+p.rotation}) scale(${p.scale}) scale(${p.flipX?-1:1} ${p.flipY?-1:1}) ${k==='rearContacts'?'skewY(2) scale(.92 1)':(['logo','company','activity','contacts'].includes(k)?`skewY(${rear?-3:3}) scale(.94 1)`:'')}`;};
  const hitAreas=[];
  const handles=(k,x,y,w,h,angle=0)=>{
    if(editable)hitAreas.push({k,x,y,w,h,angle,bounds:{x:k==='contacts'||k==='rearContacts'?0:-w/2,y:k==='contacts'||k==='rearContacts'?-10:-h/2,width:w,height:h}});
    return null;
  };
  const contacts=fields.filter(([k])=>g[k]);
  const block=(x,y,w,angle,key)=> <g transform={transform(key,x,y,angle)} fill={ink} fontFamily="Inter, Arial, sans-serif" fontWeight="500">{contacts.map(([k],i)=><g key={k} transform={`translate(0 ${i*19})`}>{g.icons!==false&&<g fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{k==='phone'?<path d="M1 1h4l2 4-2 2q2 4 6 6l2-2 4 2v4Q2 18 1 1Z" transform="scale(.65)"/>:k==='email'?<><rect x="0" y="1" width="12" height="9" rx="1"/><path d="m1 2 5 4 5-4"/></>:k==='website'?<><circle cx="6" cy="6" r="5"/><path d="M1 6h10M6 1q-5 5 0 10q5-5 0-10"/></>:<><path d="M6 13Q-4 3 6 0Q16 3 6 13Z"/><circle cx="6" cy="4" r="1.5"/></>}</g>}<text x={g.icons===false?0:18} y="10" fontSize={Math.min(15,w/Math.max(1,String(g[k]).length)*1.6)}>{String(g[k]).slice(0,100)}</text></g>)}</g>;
  return <svg className="absolute inset-0 h-full w-full" style={{pointerEvents:editable?'auto':'none',touchAction:editable?'none':'auto',userSelect:'none',WebkitTouchCallout:'none'}} {...touch} onContextMenu={editable?e=>e.preventDefault():undefined} viewBox="0 0 1600 977" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs>{geo.bed&&<mask id={id+"-bed-hardware"} maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="977" style={{maskType:"luminance"}}><rect width="1600" height="977" fill="white"/>{geo.hardware.map(d=><path key={d} d={d} fill="black"/>)}</mask>}<mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="977" style={{maskType:'alpha'}}><image href={commercialMask(vehicle,view)} width="1600" height="977" preserveAspectRatio="none"/>{geo.bed&&<g mask={`url(#${id}-bed-hardware)`}>{geo.bed.map(d=><path key={d} d={d} fill="white"/>)}</g>}</mask><clipPath id={`${id}-side`} clipPathUnits="userSpaceOnUse"><path d={rear?clips.side:"M0 0H1600V977H0Z"}/></clipPath><clipPath id={`${id}-tail`} clipPathUnits="userSpaceOnUse"><path d={clips.tail}/></clipPath></defs>{editable&&<rect width="1600" height="977" fill="transparent" pointerEvents="all"/>}<g pointerEvents="none" mask={`url(#${id})`}>
    <g clipPath={`url(#${id}-side)`}><g transform={transform('motif',mx,my,ma)}><g transform="translate(-200 -200)" opacity=".92">
    {g.layout==='diagonal'&&<><path d="M0 0H85L240 400H0Z" fill={p}/><path d="M85 0H100L255 400H240Z" fill={q}/></>}
    {g.layout==='lower'&&<><path d="M0 245H400V400H0Z" fill={p}/><path d="M0 235H400V245H0Z" fill={q}/></>}
    {g.layout==='wave'&&<><path d="M0 100Q150 330 400 180V400H0Z" fill={p}/><path d="M0 100Q150 330 400 180" stroke={q} strokeWidth="12" fill="none"/></>}
    {g.layout==='geo'&&<CommercialGeo primary={p} secondary={q}/>}
    {g.layout==='half'&&<><path d="M0 0H100L180 400H0Z" fill={p}/><path d="M100 0H110L190 400H180Z" fill={q}/></>}
    </g></g></g>
    {rear&&rearMode(g)==='auto'&&<g clipPath={`url(#${id}-tail)`} opacity=".92"><RearContinuation layout={g.layout} pos={posFor('motif')} p={p} q={q} profile={profile}/></g>}
    {rear&&rearMode(g)==='manual'&&g.rearLayout==='continuation'&&<g clipPath={`url(#${id}-tail)`} opacity=".92"><g transform={transform('rearMotif',tx,ty,0)}><g transform={`translate(${-tx} ${-ty})`}><RearContinuation layout={g.rearSnapshot?.layout||g.layout} pos={g.rearSnapshot?.pos||commercialPlacement(vehicle,g,'rear','motif')} p={p} q={q} profile={profile}/></g></g></g>}
    {rear&&rearMode(g)==='manual'&&g.rearLayout!=='continuation'&&(g.rearLayout||g.layout)!=='minimal'&&<g clipPath={`url(#${id}-tail)`}><g transform={transform('rearMotif',tx,ty,ta)}><g transform="translate(-200 -200)" opacity=".92">    {(g.rearLayout||g.layout)==='diagonal'&&<><path d="M0 0H85L240 400H0Z" fill={p}/><path d="M85 0H100L255 400H240Z" fill={q}/></>}
    {(g.rearLayout||g.layout)==='lower'&&<><path d="M0 245H400V400H0Z" fill={p}/><path d="M0 235H400V245H0Z" fill={q}/></>}
    {(g.rearLayout||g.layout)==='wave'&&<><path d="M0 100Q150 330 400 180V400H0Z" fill={p}/><path d="M0 100Q150 330 400 180" stroke={q} strokeWidth="12" fill="none"/></>}
    {(g.rearLayout||g.layout)==='geo'&&<CommercialGeo primary={p} secondary={q}/>}
    {(g.rearLayout||g.layout)==='half'&&<><path d="M0 0H100L180 400H0Z" fill={p}/><path d="M100 0H110L190 400H180Z" fill={q}/></>}
</g></g></g>}
    {/^data:image\/png;base64,/.test(g.logo||'')&&<g transform={transform('logo',lx,ly,la)}><image href={g.logo} x="-90" y="-35" width="180" height="70" preserveAspectRatio="xMidYMid meet"/></g>}
    {['company','activity'].map((k,i)=><g key={k} transform={transform(k,...geo[k])}><text fill={ink} textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontSize={i?17:30} fontWeight={i?500:600}>{g[k]}</text></g>)}
    {block(cx,cy,geo.contacts[3],ca,'contacts')}
    {rear&&g.rearContacts&&block(rx,ry,rw,ra,'rearContacts')}
    </g>
    {g.layout&&g.layout!=='minimal'&&<g clipPath={`url(#${id}-side)`}>{handles('motif',mx,my,400,400,ma)}</g>}
    {rear&&rearMode(g)==='manual'&&(g.rearLayout||g.layout)!=='minimal'&&<g clipPath={`url(#${id}-tail)`}>{handles('rearMotif',tx,ty,g.rearLayout==='continuation'?700:400,g.rearLayout==='continuation'?800:400,g.rearLayout==='continuation'?0:ta)}</g>}
    {g.logo&&handles('logo',lx,ly,180,70,la)}
    {['company','activity'].map((k,i)=>g[k]&&<g key={k}>{handles(k,geo[k][0],geo[k][1],Math.max(90,Math.min(300,g[k].length*(i?10:17))),32,geo[k][2])}</g>)}
    {contacts.length>0&&handles('contacts',cx,cy,geo.contacts[3],90,ca)}
    {rear&&g.rearContacts&&contacts.length>0&&handles('rearContacts',rx,ry,rw,90,ra)}
    {[...hitAreas.filter(a=>a.k!==selected),...hitAreas.filter(a=>a.k===selected)].map(({k,x,y,angle,bounds})=><g key={'padding-'+k} data-art-key={k} transform={transform(k,x,y,angle)}>
      <ArtworkHitArea bounds={bounds} selected={selected===k} {...handlers(k,'move',x,y)}/>
    </g>)}
    {hitAreas.map(({k,x,y,w,h,angle,bounds})=><g key={'core-'+k} clipPath={k==='motif'?`url(#${id}-side)`:k==='rearMotif'?`url(#${id}-tail)`:undefined}><g data-art-key={k} transform={transform(k,x,y,angle)} style={{touchAction:'none',userSelect:'none',WebkitTouchCallout:'none',pointerEvents:'all'}}>
      <rect {...bounds} data-art-core="true" fill="transparent" {...handlers(k,'move',x,y)}/>
      {selected===k&&<g className="hidden lg:block"><circle cx={w/2} cy={h/2} r="32" fill="#E0B840" fillOpacity=".85" stroke="white" strokeWidth="3" {...handlers(k,'resize',x,y)}/><circle cy={-h/2-35} r="28" fill="#E0B840" stroke="white" strokeWidth="3" {...handlers(k,'rotate',x,y)}/></g>}
    </g></g>)}
  </svg>;
}

