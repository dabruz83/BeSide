import {buildVehicleGraphic} from '../src/components/configurator/data/vehicleRenderProfiles'
import {createRoot} from 'react-dom/client'
import {useState} from 'react'
import {VehiclePreview} from '../src/components/configurator/preview/VehiclePreview'
import {CommercialArtwork} from '../src/components/configurator/preview/CommercialArtwork'
import {FullscreenEditor} from '../src/components/configurator/preview/FullscreenEditor'
import {usePreviewNavigation} from '../src/components/configurator/hooks/usePreviewNavigation'
import {getCityCarWrapOverlays,CITY_CAR_WHITE_BASE} from '../src/components/configurator/data/cityCarRenderAssets'
import {getSuvWrapOverlays,SUV_BASE_COLORS} from '../src/components/configurator/data/suvRenderAssets'
import {getStationWrapOverlays,STATION_BASE_COLORS} from '../src/components/configurator/data/stationRenderAssets'
import {getMinibusWrapOverlays,MINIBUS_BASE_COLORS} from '../src/components/configurator/data/minibusRenderAssets'
const models={city_car:[getCityCarWrapOverlays,CITY_CAR_WHITE_BASE],suv:[getSuvWrapOverlays,SUV_BASE_COLORS[0]],station_wagon:[getStationWrapOverlays,STATION_BASE_COLORS[0]],minibus:[getMinibusWrapOverlays,MINIBUS_BASE_COLORS[0]]}
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');ctx.fillStyle='#ff0000';ctx.fillRect(0,0,300,150)
function App({v,view,k}){
 const [s,set]=useState(k),[g,change]=useState({hex:'#ff0000',preset:k==='motif'?'side-1':'',text:k==='text'?'TEST':'',logo:k==='image'?(models[v]?{data:canvas.toDataURL()}:canvas.toDataURL()):null,company:'TEST',activity:'Wrapping',phone:'123456789',layout:models[v]?{}:k==='motif'?'geo':'minimal'})
 const nav=usePreviewNavigation(view,()=>set(null))
 window.state={s,g}; window.setGraphic=g=>change(models[v]?buildVehicleGraphic(v,g):g)
 const preview=(edit,full)=>models[v]?<VehiclePreview view={view} vehicleType={v} assets={models[v][1]} overlays={models[v][0]({graphics:g},view)} editGraphics={edit} fullscreen={full} selectedGraphicItem={s} onSelectGraphicItem={set} onGraphicChange={change}/>:<CommercialArtwork vehicle={v} view={view} graphic={g} selected={s} setSelected={set} editable={edit} onChange={p=>change({...g,...p})}/>
 return <><div id="normal" style={{position:'relative',height:'80vh',touchAction:'none',overflow:'hidden'}} ref={nav.viewport} {...nav.handlers}><div className="absolute inset-0" style={{transform:`translate(${nav.camera.x}px,${nav.camera.y}px) scale(${nav.camera.zoom})`}}>{preview(true,false)}</div></div><button id="zoom" onClick={()=>nav.zoomBy(.5)}>Zoom</button><FullscreenEditor view={view} selected={s} onDeselect={()=>set(null)}>{edit=>preview(edit,true)}</FullscreenEditor></>
}
const root=createRoot(document.body.appendChild(document.createElement('div')))
window.show=(v,view,k)=>root.render(<App key={v+view+k} {...{v,view,k}}/>)
