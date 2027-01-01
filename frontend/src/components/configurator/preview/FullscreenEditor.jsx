import {PreviewToolbar} from '../ui/PreviewToolbar';
import {useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Maximize2} from 'lucide-react';
import {usePreviewNavigation} from '../hooks/usePreviewNavigation';

// A modal in the top layer also works on iPhone without Element.requestFullscreen.
// The camera belongs to this viewport. Artwork and selections stay in the parent.
function EditorDialog({view, onViewChange, selected, onDeselect, onFlip, onReset, onExit, context, children}) {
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
      <PreviewToolbar fullscreenMode view={view} onViewChange={onViewChange} selected={selected} onFlip={onFlip} onResetItem={onReset} onExit={onExit}
        zoom={camera.zoom} onZoom={reset} onZoomBy={zoomBy} panOnly={panOnly} onPan={()=>setPanOnly(v=>!v)} context={!panOnly&&context}/>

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
