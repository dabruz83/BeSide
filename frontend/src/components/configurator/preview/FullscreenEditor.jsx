import {useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {FlipHorizontal2, FlipVertical2, Hand, Maximize2, Minimize2, Minus, Plus, RotateCcw} from 'lucide-react';
import {usePreviewNavigation} from '../hooks/usePreviewNavigation';

const tool = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl text-sm font-semibold hover:bg-white/15 disabled:opacity-35';

function Tool({label, children, ...props}) {
  return <button type="button" className={tool} aria-label={label} title={label} {...props}>{children}</button>;
}

// A modal in the top layer also works on iPhone without Element.requestFullscreen.
// The camera belongs to this viewport. Artwork and selections stay in the parent.
function EditorDialog({view, onViewChange, selected, onDeselect, onFlip, onReset, onExit, children}) {
  const dialog = useRef(null);
  const [panOnly,setPanOnly] = useState(false);
  const {viewport, handlers, camera, reset, zoomBy} = usePreviewNavigation(view,panOnly?undefined:onDeselect);
  useLayoutEffect(() => {
    const el = dialog.current;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    viewport.current.setAttribute('autofocus','');
    el.showModal();
    return () => {
      el.close();
      root.style.overflow = overflow;
    };
  }, []);

  return createPortal(
    <dialog ref={dialog} aria-label="Modifica a schermo intero"
      onCancel={e => { e.preventDefault(); onExit(); }}
      className="fixed inset-0 m-0 flex h-screen max-h-none w-full max-w-none flex-col overflow-hidden overscroll-none bg-[#13131F] p-0 text-white"
      style={{height:'100dvh',padding:'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'}}>
      <div ref={viewport} tabIndex={-1} {...handlers} data-testid="fullscreen-viewport"
        className="relative min-h-0 flex-1 touch-none select-none overflow-hidden"
        onContextMenu={e=>e.preventDefault()} style={{outline:'none',WebkitTouchCallout:'none',cursor:camera.zoom>1&&panOnly?'grab':'default'}}>
        <div className="absolute inset-0" style={{transform:`translate(${camera.x}px,${camera.y}px) scale(${camera.zoom})`}}>
          {children(!panOnly)}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-evenly gap-x-2 px-1 py-1">
        <div className="flex rounded-xl bg-white/10">
          {['front','rear'].map(v=><button type="button" key={v} aria-pressed={view===v}
            className={tool+' px-2 aria-pressed:bg-[#E0B840] aria-pressed:text-black'}
            onClick={()=>onViewChange(v)}>{v==='front'?'Anteriore':'Posteriore'}</button>)}
        </div>
        <div className="flex">
          <Tool label="Riduci zoom" disabled={camera.zoom<=1} onClick={()=>zoomBy(-.5)}><Minus size={20}/></Tool>
          <Tool label="Ripristina zoom" onClick={reset}>{Math.round(camera.zoom*100)}%</Tool>
          <Tool label="Aumenta zoom" disabled={camera.zoom>=5} onClick={()=>zoomBy(.5)}><Plus size={20}/></Tool>
        </div>
        <div className="flex">
          <Tool label="Sposta inquadratura" aria-pressed={panOnly} onClick={()=>setPanOnly(v=>!v)}>
            <Hand size={21} color={panOnly?'#E0B840':'currentColor'}/>
          </Tool>
          <Tool label="Rifletti orizzontalmente" disabled={panOnly||!selected} onClick={()=>onFlip('flipX')}><FlipHorizontal2 size={21}/></Tool>
          <Tool label="Rifletti verticalmente" disabled={panOnly||!selected} onClick={()=>onFlip('flipY')}><FlipVertical2 size={21}/></Tool>
          <Tool label="Ripristina elemento" disabled={panOnly||!selected} onClick={onReset}><RotateCcw size={20}/></Tool>
        </div>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#E0B840] px-3 text-sm font-bold text-black"
          onClick={onExit}><Minimize2 size={18}/>Esci</button>
      </div>
    </dialog>,document.body
  );
}

export function FullscreenEditor(props) {
  const [open,setOpen]=useState(false);
  return <>
    <button type="button" disabled={props.disabled} title="Schermo intero" aria-label="Schermo intero" aria-haspopup="dialog"
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[color:color-mix(in_srgb,currentColor_30%,transparent)] bg-transparent text-inherit transition-colors hover:border-current focus-visible:outline focus-visible:outline-2"
      onClick={()=>setOpen(true)}><Maximize2 size={20} strokeWidth={1.5}/></button>
    {open && <EditorDialog {...props} onExit={()=>setOpen(false)}/>}
  </>;
}
