import {useState,useEffect,useRef} from 'react';
const colors=['#FFFFFF','#151515','#8290A3','#173C65','#4263EB','#2763AE','#00AACC','#C5EF69','#168A48','#F2D238','#F28C38','#C32D35','#8B1648','#6339A5','#713D22','#B8E9FA','#E0B840','#555555'];
export function GraphicColorPicker({value='#151515',onChange,label='Colore grafica'}){
 const [open,setOpen]=useState(false),[hex,setHex]=useState(value),root=useRef(null);
 useEffect(()=>{setHex(value);},[value]);
 useEffect(()=>{if(!open)return;const close=e=>{if(!root.current?.contains(e.target))setOpen(false);};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[open]);
 const apply=c=>{onChange(c.toUpperCase());setOpen(false);};
 return <div ref={root} className="relative min-w-0 text-xs"><button type="button" aria-label={label} aria-expanded={open} onClick={()=>setOpen(!open)} className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-current/30 bg-transparent px-2"><span className="h-6 w-6 rounded border" style={{background:value}}/>{label}</button>
 {open&&<div role="group" aria-label={label+' · palette'} className="relative z-30 mt-1 rounded-lg border border-[#555] bg-[#1A1A2E] p-2 text-white" onKeyDown={e=>{if(e.key==='Escape')setOpen(false);}}><div className="grid grid-cols-6 gap-1">{colors.map(c=><button type="button" key={c} aria-label={c} className="h-11 min-w-0 rounded border border-white/30" style={{background:c}} onClick={()=>apply(c)}/>)}</div><div className="mt-2 flex gap-1"><input aria-label={label+' HEX'} value={hex} maxLength={7} onChange={e=>setHex(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(/^#[0-9a-f]{6}$/i.test(hex))apply(hex);}}} className="min-w-0 flex-1 rounded border bg-transparent p-2"/><button type="button" disabled={!/^#[0-9a-f]{6}$/i.test(hex)} onClick={()=>apply(hex)} className="min-h-11 rounded border px-2 disabled:opacity-40">Applica</button></div>{!/^#[0-9a-f]{6}$/i.test(hex)&&<p role="alert">Inserisci un colore HEX, es. #173C65.</p>}</div>}
 </div>;
}
