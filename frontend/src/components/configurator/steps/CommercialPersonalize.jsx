import {useState,useRef,useId} from 'react';
import {COMMERCIAL_COLORS, commercialMask, commercialFinalAssets, commercialOverlays} from '../data/commercialAssets';
import {FILM_CATALOG_3M,CATALOG_SERIES,CATALOG_FINISHES} from '../data/filmCatalog3M';
import {filmSwatchStyle} from '../data/filmMaterials';
import {VehiclePreview} from '../preview/VehiclePreview';
import {BeforeAfterSlider} from '../preview/BeforeAfterSlider';


const layouts=[['minimal','Nessun motivo'],['diagonal','Diagonale'],['lower','Fascia inferiore'],['wave','Onda'],['geo','Geometrica'],['half','Half wrap']];
const fields=[['company','Nome azienda'],['activity','Attività / slogan'],['phone','Telefono'],['email','Email'],['website','Sito web'],['address','Indirizzo']];
const safeColor=(v,f)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:f;
const rearMode=g=>g?.rearMode|| (g?.rearMotif?'manual':'auto');
const sideDefault={x:0,y:0,scale:1.65,rotation:0};
const tailDefault={x:0,y:0,scale:1,rotation:0};
const seamX=y=>{const points=[[0,680],[200,700],[390,724],[540,750],[670,765],[977,760]];for(let i=1;i<points.length;i++){if(y<=points[i][0]){const [a,x]=points[i-1],[b,z]=points[i];return x+(z-x)*(y-a)/(b-a);}}return 760;};
function edgeColor(layout,pos,y){
  const angle=(8+pos.rotation)*Math.PI/180,dx=seamX(y)-930-pos.x,dy=y-340-pos.y;
  const x=200+(dx*Math.cos(angle)+dy*Math.sin(angle))/pos.scale*(pos.flipX?-1:1);
  const v=200+(-dx*Math.sin(angle)+dy*Math.cos(angle))/pos.scale*(pos.flipY?-1:1);
  if(x<0||x>400||v<0||v>400)return null;
  if(layout==='diagonal'||layout==='half'){const b=layout==='diagonal'?85+155*v/400:100+80*v/400,w=layout==='diagonal'?15:10;return x<=b?'p':x<=b+w?'q':null;}
  if(layout==='lower')return v>=245?'p':v>=235?'q':null;
  if(layout==='geo')return v<=280&&x<=130*(1-v/280)?'p':v>=280&&x<=130*(v-280)/120?'q':null;
  if(layout==='wave'){const t=(-300+Math.sqrt(90000+400*x))/200,b=100+460*t-380*t*t;return Math.abs(v-b)<=6?'q':v>b?'p':null;}
  return null;
}
function RearContinuation({layout,pos,p,q}){const runs=[];for(let y=0;y<977;y++){const c=edgeColor(layout,pos,y+.5),last=runs[runs.length-1];if(last&&last.c===c)last.end=y+1;else runs.push({c,start:y,end:y+1});}return <>{runs.filter(r=>r.c).map(r=><rect key={r.start} x="-1000" y={r.start} width="2600" height={r.end-r.start+.02} fill={r.c==='p'?p:q}/>)}</>;}
function CompactArtwork({graphic:g,view,editable,selected,setSelected,onChange}){
  const touches=useRef(new Map()),gesture=useRef(null),drag=useRef(null),[draft,setDraft]=useState(null),uid=useId();
  if(!g)return null;
  const rear=view==='rear', p=safeColor(g.primary,'#173c65'), q=safeColor(g.secondary,'#ed8b35'), ink=safeColor(g.ink,'#253746');
  const side=rear?'M760 150 L1050 180 L1090 390 L1120 550 L980 570 L950 510 L770 500Z':'M1040 190 L1350 170 L1390 350 L1370 450 L1240 500 L1050 530Z';
  const id='compact-art-'+uid;
  const posFor=k=>draft?.key===k?draft.pos:({x:0,y:0,scale:k==='motif'?1.65:k==='rearMotif'?(g.rearLayout==='continuation'?1:1.35):1,rotation:0,...g.placements?.[view]?.[k]});
  const point=e=>{const svg=e.currentTarget.ownerSVGElement;return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());};
  const handlers=(key,mode,cx,cy)=>({onPointerDown:e=>{if(!editable||e.button>0||e.pointerType==='touch')return;e.preventDefault();e.stopPropagation();setSelected(key);const p=point(e),start=posFor(key);drag.current={key,mode,p,start,cx,cy,id:e.pointerId,clientX:e.clientX};e.currentTarget.setPointerCapture(e.pointerId);},onPointerMove:e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;e.preventDefault();const p=point(e),v={...d.start};if(d.mode==='move'){v.x=Math.max(-1200,Math.min(1200,v.x+p.x-d.p.x));v.y=Math.max(-700,Math.min(700,v.y+p.y-d.p.y));}else if(d.mode==='rotate')v.rotation=Math.round(d.start.rotation+(e.clientX-d.clientX)*.7);else v.scale=Math.max(.2,Math.min(4,d.start.scale*Math.hypot(p.x-d.cx-d.start.x,p.y-d.cy-d.start.y)/Math.max(1,Math.hypot(d.p.x-d.cx-d.start.x,d.p.y-d.cy-d.start.y))));d.pos=v;setDraft({key:d.key,pos:v});},onPointerUp:e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;drag.current=null;setDraft(null);if(d.pos)onChange({placements:{...g.placements,[view]:{...g.placements?.[view],[d.key]:d.pos}}});},onPointerCancel:()=>{drag.current=null;setDraft(null);},onLostPointerCapture:()=>{drag.current=null;setDraft(null);}});
  const touchPoint=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse());
  const rebase=(d)=>{const pts=[...touches.current.values()];d.start={...d.pos};d.mid=pts.length===2?{x:(pts[0].x+pts[1].x)/2,y:(pts[0].y+pts[1].y)/2}:pts[0];d.dist=pts.length===2?Math.max(1,Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y)):1;d.angle=pts.length===2?Math.atan2(pts[1].y-pts[0].y,pts[1].x-pts[0].x):0;};
  const touchDown=e=>{if(!editable||e.pointerType!=='touch')return;const key=e.target.closest('[data-art-key]')?.getAttribute('data-art-key');if(!gesture.current&&!key){setSelected(null);return;}if(touches.current.size>=2)return;e.preventDefault();e.stopPropagation();if(!gesture.current){setSelected(key);gesture.current={key,pos:{...posFor(key)}};}touches.current.set(e.pointerId,touchPoint(e));e.currentTarget.setPointerCapture(e.pointerId);rebase(gesture.current);};
  const touchMove=e=>{const d=gesture.current;if(!d||!touches.current.has(e.pointerId))return;e.preventDefault();e.stopPropagation();touches.current.set(e.pointerId,touchPoint(e));const pts=[...touches.current.values()],two=pts.length===2,mid=two?{x:(pts[0].x+pts[1].x)/2,y:(pts[0].y+pts[1].y)/2}:pts[0];const v={...d.start,x:d.start.x+mid.x-d.mid.x,y:d.start.y+mid.y-d.mid.y};if(two){v.scale=Math.max(.2,Math.min(4,d.start.scale*Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y)/d.dist));const delta=Math.atan2(pts[1].y-pts[0].y,pts[1].x-pts[0].x)-d.angle;v.rotation=d.start.rotation+Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI;}d.pos=v;setDraft({key:d.key,pos:v});};
  const touchEnd=e=>{const d=gesture.current;if(!d||!touches.current.has(e.pointerId))return;e.stopPropagation();touches.current.delete(e.pointerId);if(touches.current.size){rebase(d);return;}gesture.current=null;setDraft(null);onChange({placements:{...g.placements,[view]:{...g.placements?.[view],[d.key]:d.pos}}});};
  const transform=(k,x,y,angle=0)=>{const p=posFor(k);return `translate(${x+p.x} ${y+p.y}) rotate(${angle+p.rotation}) scale(${p.scale}) scale(${p.flipX?-1:1} ${p.flipY?-1:1})`;};
  const handles=(k,x,y,w,h,angle=0)=>editable&&<g data-art-key={k} transform={transform(k,x,y,angle)} style={{touchAction:'none',userSelect:'none',WebkitTouchCallout:'none',pointerEvents:'all'}}><rect x={-w/2} y={-h/2} width={w} height={h} fill="transparent" stroke={selected===k?'#E0B840':'transparent'} vectorEffect="non-scaling-stroke" {...handlers(k,'move',x,y)}/>{selected===k&&<g className="hidden lg:block"><circle cx={w/2} cy={h/2} r="32" fill="#E0B840" fillOpacity=".85" stroke="white" strokeWidth="3" {...handlers(k,'resize',x,y)}/><circle cy={-h/2-35} r="28" fill="#E0B840" stroke="white" strokeWidth="3" {...handlers(k,'rotate',x,y)}/></g>}</g>;
  const contacts=fields.slice(2).filter(([k])=>g[k]);
  const block=(x,y,w,angle,key)=> <g transform={transform(key,x,y,angle)} fill={ink} fontFamily="Inter, Arial, sans-serif" fontWeight="500">{contacts.map(([k],i)=><g key={k} transform={`translate(0 ${i*19})`}>{g.icons!==false&&<g fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{k==='phone'?<path d="M1 1h4l2 4-2 2q2 4 6 6l2-2 4 2v4Q2 18 1 1Z" transform="scale(.65)"/>:k==='email'?<><rect x="0" y="1" width="12" height="9" rx="1"/><path d="m1 2 5 4 5-4"/></>:k==='website'?<><circle cx="6" cy="6" r="5"/><path d="M1 6h10M6 1q-5 5 0 10q5-5 0-10"/></>:<><path d="M6 13Q-4 3 6 0Q16 3 6 13Z"/><circle cx="6" cy="4" r="1.5"/></>}</g>}<text x={g.icons===false?0:18} y="10" fontSize={Math.min(15,w/Math.max(1,String(g[k]).length)*1.6)}>{String(g[k]).slice(0,100)}</text></g>)}</g>;
  const pos=g.positions?.[view]||{};
  return <svg className="absolute inset-0 h-full w-full" style={{pointerEvents:editable?'auto':'none',touchAction:editable?'none':'auto',userSelect:'none',WebkitTouchCallout:'none'}} onPointerDownCapture={touchDown} onPointerMoveCapture={touchMove} onPointerUpCapture={touchEnd} onPointerCancelCapture={touchEnd} onLostPointerCapture={touchEnd} viewBox="0 0 1600 977" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs><mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="977" style={{maskType:'alpha'}}><image href={commercialMask('commercial_compact',view)} width="1600" height="977" preserveAspectRatio="none"/></mask><clipPath id={`${id}-side`} clipPathUnits="userSpaceOnUse"><path d={rear?"M680 0H1600V977H760L765 670 750 540 724 390 700 200Z":"M0 0H1600V977H0Z"}/></clipPath><clipPath id={`${id}-tail`} clipPathUnits="userSpaceOnUse"><path d="M0 0H680L700 200 724 390 750 540 765 670 760 977H0Z"/></clipPath></defs><g mask={`url(#${id})`}>
    <g clipPath={`url(#${id}-side)`}><g transform={transform('motif',rear?930:1210,rear?340:350,rear?8:-10)}><g transform="translate(-200 -200)" opacity=".92">
    {g.layout==='diagonal'&&<><path d="M0 0H85L240 400H0Z" fill={p}/><path d="M85 0H100L255 400H240Z" fill={q}/></>}
    {g.layout==='lower'&&<><path d="M0 245H400V400H0Z" fill={p}/><path d="M0 235H400V245H0Z" fill={q}/></>}
    {g.layout==='wave'&&<><path d="M0 100Q150 330 400 180V400H0Z" fill={p}/><path d="M0 100Q150 330 400 180" stroke={q} strokeWidth="12" fill="none"/></>}
    {g.layout==='geo'&&<><path d="M0 0H130L0 280Z" fill={p}/><path d="M0 280L130 400H0Z" fill={q}/></>}
    {g.layout==='half'&&<><path d="M0 0H100L180 400H0Z" fill={p}/><path d="M100 0H110L190 400H180Z" fill={q}/></>}
    </g></g></g>
    {rear&&rearMode(g)==='auto'&&<g clipPath={`url(#${id}-tail)`} opacity=".92"><RearContinuation layout={g.layout} pos={posFor('motif')} p={p} q={q}/></g>}
    {rear&&rearMode(g)==='manual'&&g.rearLayout==='continuation'&&<g clipPath={`url(#${id}-tail)`} opacity=".92"><g transform={transform('rearMotif',455,335,0)}><g transform="translate(-455 -335)"><RearContinuation layout={g.rearSnapshot?.layout||g.layout} pos={g.rearSnapshot?.pos||{...sideDefault,...g.placements?.rear?.motif}} p={p} q={q}/></g></g></g>}
    {rear&&rearMode(g)==='manual'&&g.rearLayout!=='continuation'&&(g.rearLayout||g.layout)!=='minimal'&&<g clipPath={`url(#${id}-tail)`}><g transform={transform('rearMotif',455,335,-2)}><g transform="translate(-200 -200)" opacity=".92">    {(g.rearLayout||g.layout)==='diagonal'&&<><path d="M0 0H85L240 400H0Z" fill={p}/><path d="M85 0H100L255 400H240Z" fill={q}/></>}
    {(g.rearLayout||g.layout)==='lower'&&<><path d="M0 245H400V400H0Z" fill={p}/><path d="M0 235H400V245H0Z" fill={q}/></>}
    {(g.rearLayout||g.layout)==='wave'&&<><path d="M0 100Q150 330 400 180V400H0Z" fill={p}/><path d="M0 100Q150 330 400 180" stroke={q} strokeWidth="12" fill="none"/></>}
    {(g.rearLayout||g.layout)==='geo'&&<><path d="M0 0H130L0 280Z" fill={p}/><path d="M0 280L130 400H0Z" fill={q}/></>}
    {(g.rearLayout||g.layout)==='half'&&<><path d="M0 0H100L180 400H0Z" fill={p}/><path d="M100 0H110L190 400H180Z" fill={q}/></>}
</g></g></g>}
    {/^data:image\/png;base64,/.test(g.logo||'')&&<g transform={transform('logo',rear?910:1210,210,rear?6:-5)}><image href={g.logo} x="-90" y="-35" width="180" height="70" preserveAspectRatio="xMidYMid meet"/></g>}
    {['company','activity'].map((k,i)=><g key={k} transform={transform(k,rear?910:1210,265+i*30,rear?6:-5)}><text fill={ink} textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontSize={i?17:30} fontWeight={i?500:600}>{g[k]}</text></g>)}
    {block(rear?1140:805,rear?447:458,rear?125:190,rear?3:-9,'contacts')}
    {rear&&g.rearContacts&&block(275,230,260,0,'rearContacts')}
    </g>
    {g.layout&&g.layout!=='minimal'&&<g clipPath={`url(#${id}-side)`}>{handles('motif',rear?930:1210,rear?340:350,400,400,rear?8:-10)}</g>}
    {rear&&rearMode(g)==='manual'&&(g.rearLayout||g.layout)!=='minimal'&&<g clipPath={`url(#${id}-tail)`}>{handles('rearMotif',455,335,g.rearLayout==='continuation'?700:400,g.rearLayout==='continuation'?800:400,g.rearLayout==='continuation'?0:-2)}</g>}
    {g.logo&&handles('logo',rear?910:1210,210,180,70,rear?6:-5)}
    {['company','activity'].map((k,i)=>g[k]&&<g key={k}>{handles(k,rear?910:1210,265+i*30,Math.max(90,Math.min(300,g[k].length*(i?10:17))),32,rear?6:-5)}</g>)}
    {contacts.length>0&&handles('contacts',rear?1140:805,rear?447:458,180,90,rear?3:-9)}
    {rear&&g.rearContacts&&contacts.length>0&&handles('rearContacts',275,230,260,90)}
  </svg>;
}

export function CommercialPersonalize({vehicle,assets,baseColor,view,onViewChange,selections,onSelect,onReset,onResetAll}){
  const [finish,setFinish]=useState('all');
  const [series,setSeries]=useState(selections.full_wrap?.series||'2080');
  const [search,setSearch]=useState('');
  const [panel,setPanel]=useState('wrap');
  const [compare,setCompare]=useState(false);
  const [selected,setSelected]=useState(null),[zoom,setZoom]=useState(1),[palette,setPalette]=useState(null);
  const wrap=selections.full_wrap;
  const finalAssets=commercialFinalAssets(vehicle,baseColor,selections);
  const overlays=commercialOverlays(vehicle,view,selections);
  const compact=vehicle==='commercial_compact', graphic=selections.graphics;
  const [uploadError,setUploadError]=useState('');
  const changeGraphic=patch=>onSelect('graphics',{id:'graphics',label:'Grafica personalizzata',...graphic,...patch});
  const adjustSelected=fn=>{if(!selected)return;const p={x:0,y:0,scale:selected==='motif'?1.65:selected==='rearMotif'?(graphic?.rearLayout==='continuation'?1:1.35):1,rotation:0,...graphic?.placements?.[view]?.[selected]};changeGraphic({placements:{...graphic?.placements,[view]:{...graphic?.placements?.[view],[selected]:fn(p)}}});};
  const setRearMode=mode=>{const patch={rearMode:mode,rearMotif:mode==='manual'};if(mode==='manual'&&rearMode(graphic)!=='manual'){patch.rearLayout='continuation';patch.rearSnapshot={layout:graphic?.layout||'minimal',pos:{...sideDefault,...graphic?.placements?.rear?.motif}};patch.placements={...graphic?.placements,rear:{...graphic?.placements?.rear,rearMotif:tailDefault}};}changeGraphic(patch);setSelected(mode==='manual'?'rearMotif':null);};
  const uploadLogo=async file=>{
    if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10000000){setUploadError('Usa PNG, JPEG o WebP fino a 10 MB.');return;}
    try{const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');const ratio=Math.min(1,384/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const logo=canvas.toDataURL('image/png');if(logo.length>160000)throw Error('size');changeGraphic({logo});setUploadError('');}catch{setUploadError('Logo non leggibile o troppo complesso.');}
  };
  const after=<div className="absolute inset-0" style={{transform:`scale(${zoom})`}}><VehiclePreview vehicleType={vehicle} view={view} assets={finalAssets} overlays={overlays}/>{compact&&<CompactArtwork graphic={graphic} view={view} editable={!compare&&panel!=='wrap'} selected={selected} setSelected={setSelected} onChange={changeGraphic}/>}</div>;
  const before=<VehiclePreview vehicleType={vehicle} view={view} assets={assets}/>;
  const choose=color=>onSelect('full_wrap',{...color,assetColor:null});
  const variants=FILM_CATALOG_3M.filter(c=>c.series===series&&(finish==='all'||c.finish===finish||c.surfaceFinish===finish)&&(`${c.label} ${c.code}`).toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
    <section className="min-w-0 overflow-hidden rounded-xl border border-[#D9D9D9] bg-white sticky top-0 z-10 self-start">
      <div className="relative aspect-[16/10] overflow-hidden">{compare&&(wrap||graphic)?<BeforeAfterSlider before={before} after={after}/>:after}</div>
      <div className="grid grid-cols-4 gap-1 border-t p-2 text-xs text-[#333]">
        {['front','rear'].map(v=><button type="button" key={v} onClick={()=>{setSelected(null);onViewChange(v);}} className={`rounded-lg px-3 py-2 ${view===v?'bg-[#E0B840]':'bg-[#F3F3F3]'}`}>{v==='front'?'Anteriore':'Posteriore'}</button>)}
        <button type="button" disabled={!wrap&&!graphic} onClick={()=>setCompare(v=>!v)} className="rounded-lg border px-1 py-2">{compare?'Chiudi confronto':'Prima / Dopo'}</button>
        {compact&&<><button type="button" onClick={()=>setZoom(z=>z===1?1.35:z===1.35?1.7:1)} className="rounded-lg border px-3 py-2">Zoom {Math.round(zoom*100)}%</button><button type="button" onClick={()=>{const p={...graphic?.placements?.[view]};if(!selected)return;delete p[selected];changeGraphic({placements:{...graphic?.placements,[view]:p}});}} className="col-span-1 rounded-lg border px-1 py-2">Ripristina elemento</button>{panel!=='wrap'&&graphic&&!compare?<div className="col-span-2 flex justify-center gap-2"><button type="button" className="min-h-11 rounded border px-2" onClick={()=>adjustSelected(p=>({...p,flipX:!p.flipX}))} aria-label="Rifletti orizzontalmente" disabled={!selected}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="M12 3v18M9 5 3 19h6ZM15 5l6 14h-6Z"/></svg></button>
      <button type="button" className="min-h-11 rounded border px-2" onClick={()=>adjustSelected(p=>({...p,flipY:!p.flipY}))} aria-label="Rifletti verticalmente" disabled={!selected}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="M3 12h18M5 9 19 3v6ZM5 15l14 6v-6Z"/></svg></button></div>:<div className="col-span-2"/>}</>}<button type="button" onClick={()=>{onResetAll();setCompare(false);}} className="rounded-lg border px-1 py-2">Ripristina</button>
      </div>
      {compact&&view==='rear'&&graphic&&panel==='motifs'&&!compare&&<div className="border-t p-2 text-[#333]"><p className="mb-1 text-xs font-semibold">Grafica portellone</p><div className="grid grid-cols-3 gap-1">{[['auto','Automatica'],['manual','Indipendente'],['none','Originale']].map(([mode,label])=><button key={mode} type="button" aria-pressed={rearMode(graphic)===mode} onClick={()=>setRearMode(mode)} className={`min-h-11 rounded border px-1 text-xs ${rearMode(graphic)===mode?'bg-[#E0B840] border-[#E0B840]':''}`}>{label}</button>)}</div>{rearMode(graphic)==='manual'&&<label className="mt-2 block text-xs">Motivo portellone<select className="ml-2 rounded border p-2" value={graphic.rearLayout||graphic.layout||'minimal'} onChange={e=>{changeGraphic({rearLayout:e.target.value,placements:{...graphic.placements,rear:{...graphic.placements?.rear,rearMotif:{...tailDefault,scale:e.target.value==='continuation'?1:1.35}}}});setSelected('rearMotif');}}><option value="continuation">Continuità iniziale</option>{layouts.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}</div>}
      {compact&&graphic&&panel!=='wrap'&&!compare&&<div className="hidden lg:flex flex-wrap gap-2 border-t p-2 text-xs text-[#333]">
      <select aria-label="Elemento da modificare" className="hidden lg:block rounded border p-2" value={selected||''} onChange={e=>setSelected(e.target.value)}><option value="" disabled>Seleziona</option>{[['motif','Fiancata'],...(view==='rear'&&rearMode(graphic)==='manual'?[['rearMotif','Portellone']]:[]),['logo','Logo'],['company','Nome'],['activity','Slogan'],['contacts','Contatti'],...(view==='rear'&&graphic.rearContacts?[['rearContacts','Contatti posteriori']]:[])].map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
      <button type="button" aria-label="Riduci elemento" className="hidden lg:block min-h-11 min-w-11 rounded border text-lg" onClick={()=>adjustSelected(p=>({...p,scale:Math.max(.2,p.scale/1.12)}))}>−</button>
      <button type="button" aria-label="Ingrandisci elemento" className="hidden lg:block min-h-11 min-w-11 rounded border text-lg" onClick={()=>adjustSelected(p=>({...p,scale:Math.min(4,p.scale*1.12)}))}>+</button>
      <button type="button" aria-label="Ruota a sinistra di 2 gradi" className="hidden lg:block min-h-11 min-w-11 rounded border px-2 text-lg" onClick={()=>adjustSelected(p=>({...p,rotation:p.rotation-2}))}>↶</button>
      <button type="button" aria-label="Ruota a destra di 2 gradi" className="hidden lg:block min-h-11 min-w-11 rounded border px-2 text-lg" onClick={()=>adjustSelected(p=>({...p,rotation:p.rotation+2}))}>↷</button>
      <label className="hidden lg:flex w-full items-center gap-2 text-xs">Rotazione <input aria-label="Rotazione elemento" className="min-w-0 flex-1 accent-[#E0B840]" type="range" min="-180" max="180" step="1" value={((graphic?.placements?.[view]?.[selected]?.rotation||0)%360+540)%360-180} onChange={e=>adjustSelected(p=>({...p,rotation:Number(e.target.value)}))}/><span className="w-10 text-right">{((graphic?.placements?.[view]?.[selected]?.rotation||0)%360+540)%360-180}°</span></label>
      
      </div>}
    </section>
    <aside className="space-y-4 rounded-xl border border-[#2A2A3E] bg-[#13131F] p-4 text-white">
      <h2 className="text-xl font-semibold">Personalizza il veicolo commerciale</h2>
      <nav className="grid grid-cols-2 gap-2">{(compact?[['wrap','Wrapping'],['motifs','Motivi pubblicitari'],['logo','Logo e scritte'],['contacts','Contatti aziendali']]:[['wrap','Wrapping'],['notes','Grafica aziendale']]).map(([id,label])=><button key={id} type="button" onClick={()=>setPanel(id)} aria-pressed={panel===id} className={`rounded-lg border p-3 text-sm ${panel===id?'border-[#E0B840] text-[#E0B840]':'border-[#444]'}`}>{label}</button>)}</nav>
      {panel==='wrap'&&<section className="space-y-3">
        <div className="flex justify-between"><h3 className="font-semibold">Full wrap</h3>{wrap&&<button type="button" onClick={()=>onReset('full_wrap')} className="text-xs text-[#E0B840]">Rimuovi</button>}</div>
        <label className="block text-xs">Produttore<select className="mt-1 w-full rounded bg-[#1A1A2E] p-2"><option>3M</option></select></label>
        <label className="block text-xs">Serie<select className="mt-1 w-full rounded bg-[#1A1A2E] p-2" value={series} onChange={e=>{setSeries(e.target.value);setFinish('all');}}>{CATALOG_SERIES.filter(c=>c.id!=='legacy').map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        <label className="block text-xs">Finitura<select className="mt-1 w-full rounded bg-[#1A1A2E] p-2" value={finish} onChange={e=>setFinish(e.target.value)}><option value="all">Tutte</option>{Object.entries(CATALOG_FINISHES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <input aria-label="Cerca pellicola" placeholder="Cerca colore o codice" className="w-full rounded bg-[#1A1A2E] p-2 text-sm" value={search} onChange={e=>setSearch(e.target.value)}/>
        <div className="grid grid-cols-3 gap-2 max-h-80 overflow-y-auto">{variants.map(c=><button key={c.id} type="button" onClick={()=>choose(c)} aria-pressed={wrap?.id===c.id} className={`rounded p-1 text-xs ${wrap?.id===c.id?'ring-2 ring-[#E0B840]':''}`}><span className="block h-12 rounded" style={filmSwatchStyle(c)}/>{c.label}<span className="block text-[#AAA]">{c.code}</span></button>)}</div>
        {!variants.length&&<p className="text-xs">Nessun colore trovato.</p>}
        <label className="flex items-center justify-between text-xs">Colore libero<input type="color" value={wrap?.hex||'#2763AE'} onChange={e=>choose({id:'custom',label:e.target.value,hex:e.target.value,finish:finish==='all'?'lucida':finish})}/></label>
        <p className="text-xs text-[#AAA]">Colori indicativi. {vehicle==='commercial_flatbed'?'Solo cabina.':''}</p>
      </section>}
      {panel!=='wrap'&&<section className="space-y-2 border-t border-[#2A2A3E] pt-3">
        {!compact&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(selections.graphics)} onChange={e=>e.target.checked?onSelect('graphics',{id:'graphics',label:'Grafica personalizzata',notes:''}):onReset('graphics')}/>Grafica aziendale personalizzata</label>}
        {compact&&<div className="space-y-3">
      {panel==='motifs'&&<><h3 className="font-semibold text-[#E0B840]">Scegli il motivo pubblicitario</h3><div className="grid grid-cols-2 gap-2">{layouts.map(([id,label])=><button type="button" key={id} aria-pressed={(graphic?.layout||'minimal')===id} onClick={()=>{changeGraphic({layout:id});setSelected('motif');}} className={`rounded-lg border p-2 text-xs ${(graphic?.layout||'minimal')===id?'border-[#E0B840]':'border-[#444]'}`}><svg viewBox="0 0 100 48" className="mb-1 w-full rounded bg-[#eee]"><g transform="scale(.25 .12)">{id==='diagonal'&&<path d="M0 0H85L240 400H0Z" fill="#173c65"/>}{id==='lower'&&<path d="M0 245H400V400H0Z" fill="#173c65"/>}{id==='wave'&&<path d="M0 100Q150 330 400 180V400H0Z" fill="#173c65"/>}{id==='geo'&&<path d="M0 0H130L0 280Z" fill="#173c65"/>}{id==='half'&&<path d="M0 0H100L180 400H0Z" fill="#173c65"/>}</g></svg>{label}</button>)}</div>
      <div className="flex flex-wrap gap-3">{[['primary','Principale','#173c65'],['secondary','Secondario','#ed8b35'],['ink','Testi e icone','#253746']].map(([key,label,fallback])=><label key={key} className="text-xs">{label}<button type="button" aria-label={label} onClick={()=>setPalette(p=>p===key?null:key)} className="block h-9 w-12 rounded border" style={{background:safeColor(graphic?.[key],fallback)}}/></label>)}</div>{palette&&<div className="grid grid-cols-6 gap-2">{['#FFFFFF','#151515','#8290A3','#173C65','#4263EB','#2763AE','#00AACC','#C5EF69','#168A48','#F2D238','#F28C38','#C32D35','#8B1648','#6339A5','#713D22','#B8E9FA','#E0B840','#555555'].map(c=><button key={c} type="button" aria-label={c} className="h-9 rounded border" style={{background:c}} onClick={()=>{changeGraphic({[palette]:c});setPalette(null);}}/>)}</div>}
      </>}{panel==='logo'&&<><label className="block text-xs">Logo<input className="block w-full text-xs" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>uploadLogo(e.target.files?.[0])}/></label>
      {uploadError&&<p role="alert" className="text-xs text-red-300">{uploadError}</p>}
      {graphic?.logo&&<button type="button" className="text-xs underline" onClick={()=>changeGraphic({logo:''})}>Rimuovi logo</button>}
      </>}{(panel==='logo'||panel==='contacts')&&fields.filter(([key],i)=>panel==='logo'?i<2:i>=2).map(([key,label])=><label key={key} className="block text-xs">{label}<input className="mt-1 w-full rounded border border-[#444] bg-[#1A1A2E] p-2 text-sm" maxLength={100} value={graphic?.[key]||''} onChange={e=>changeGraphic({[key]:e.target.value})}/></label>)}
      {panel==='contacts'&&<><p className="text-xs text-[#AAA]">Compila i campi: i contatti appaiono automaticamente sulla portiera.</p><label className="flex gap-2 text-xs"><input type="checkbox" checked={graphic?.icons!==false} onChange={e=>changeGraphic({icons:e.target.checked})}/>Icone lineari</label>
      <label className="flex gap-2 text-xs"><input type="checkbox" checked={!!graphic?.rearContacts} onChange={e=>changeGraphic({rearContacts:e.target.checked})}/>Contatti anche sul portellone</label>
      </>}<p className="text-xs text-[#AAA]">Tocca per selezionare, trascina con un dito; usa due dita per ingrandire e ruotare. Su desktop usa il mouse e i punti oro.</p>
      </div>}
      {!compact&&selections.graphics&&<><textarea aria-label="Descrizione grafica" maxLength={500} rows={3} value={selections.graphics.notes||''} onChange={e=>onSelect('graphics',{...selections.graphics,notes:e.target.value})} placeholder="Logo, fiancate, cassone, scritte…" className="w-full rounded-lg border border-[#444] bg-[#1A1A2E] p-2 text-sm"/><p className="text-xs text-[#AAA]">{compact?'Anteprima indicativa: verificare la grafica con l’installatore.':'Richiesta grafica registrata; l’anteprima del logo non è ancora disponibile.'}</p></>}
      </section>}
    </aside>
  </div>;
}
