import {ArrowLeft,ArrowRight,Columns2,ZoomIn,ImagePlus,FlipHorizontal2,FlipVertical2,RotateCcw,RotateCw,Minus,Plus,Hand,Minimize2} from 'lucide-react';
const button='flex h-11 min-w-0 items-center justify-center gap-1 overflow-hidden rounded-lg border border-current/25 bg-transparent px-1 text-[10px] disabled:opacity-30';
export function PreviewToolbar({view,onViewChange,compare,onCompare,canCompare,zoom,onZoom,canZoom=true,fullscreen,onPhoto,hasPhoto,onClearPhoto,selected,onFlip,onResetItem,onResetAll,context,fullscreenMode=false,onExit,onZoomBy,panOnly,onPan}){
 const action=(label,Icon,fn,disabled=false,text,pressed)=> <button key={label} type="button" title={label} aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={fn} className={button}><Icon size={17} className="shrink-0"/>{text&&<span className="truncate tabular-nums">{text}</span>}</button>;
 if(fullscreenMode)return <div className="relative shrink-0"><div data-testid="fullscreen-toolbar" className="grid grid-cols-5 grid-rows-2 gap-1 border-t border-current/20 p-1">
 {action('Anteriore',ArrowLeft,()=>onViewChange('front'),false,'Ant.',view==='front')}{action('Posteriore',ArrowRight,()=>onViewChange('rear'),false,'Post.',view==='rear')}
 {action('Riduci zoom',Minus,()=>onZoomBy(-.5),zoom<=1)}{action('Ripristina zoom',ZoomIn,onZoom,false,Math.round(zoom*100)+'%')}{action('Aumenta zoom',Plus,()=>onZoomBy(.5),zoom>=5)}
 {action('Sposta inquadratura',Hand,onPan,false,undefined,panOnly)}{action('Rifletti orizzontalmente',FlipHorizontal2,()=>onFlip('flipX'),panOnly||!selected)}{action('Rifletti verticalmente',FlipVertical2,()=>onFlip('flipY'),panOnly||!selected)}{action('Ripristina elemento',RotateCw,onResetItem,panOnly||!selected)}{action('Esci',Minimize2,onExit,false,'Esci')}
 </div>{context}</div>;
 return <div className="relative"><div data-testid="preview-toolbar" className="grid grid-cols-5 grid-rows-2 gap-1 border-t border-current/20 p-1 text-[#282522]">
 {action('Anteriore',ArrowLeft,()=>onViewChange('front'),hasPhoto,'Ant.',view==='front')}
 {action('Posteriore',ArrowRight,()=>onViewChange('rear'),hasPhoto,'Post.',view==='rear')}
 {action(compare?'Chiudi confronto':'Prima / Dopo',Columns2,onCompare,!canCompare)}
 {action(zoom>1?'Ripristina zoom':'Zoom 2×',ZoomIn,onZoom,!canZoom,Math.round(zoom*100)+'%')}
 <div className="flex h-11 min-w-0 items-center justify-center rounded-lg border border-current/25 [&>button]:h-11 [&>button]:w-full [&>button]:min-w-0 [&>button]:rounded-lg [&>button]:border-0 [&>button]:bg-transparent">{fullscreen}</div>
 {action(hasPhoto?'Torna al configuratore 2D':'Carica la tua foto',ImagePlus,hasPhoto?onClearPhoto:onPhoto,!onPhoto)}
 {action('Rifletti orizzontalmente',FlipHorizontal2,()=>onFlip('flipX'),!selected)}
 {action('Rifletti verticalmente',FlipVertical2,()=>onFlip('flipY'),!selected)}
 {action('Ripristina elemento',RotateCw,onResetItem,!selected)}
 {action('Ripristina configurazione',RotateCcw,onResetAll)}
 </div>{context}</div>;
}
