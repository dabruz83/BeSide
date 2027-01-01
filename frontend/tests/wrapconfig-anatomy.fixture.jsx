import {buildVehicleGraphic} from '../src/components/configurator/data/vehicleRenderProfiles';
import './wrapconfig-editor.fixture';
import {BODY_SURFACES,surfacePoint} from '../src/components/configurator/data/bodySurfaceMapping';
import {syncGraphicViews} from '../src/components/configurator/data/graphicViewSync';
import {graphicPlane} from '../src/components/configurator/data/graphicPlacement';
import {COMMERCIAL_GRAPHIC_PROFILES} from '../src/components/configurator/data/commercialGraphicProfiles';
window.makeAnatomicalGraphic=(vehicle,view)=>{
 const commercial=vehicle.startsWith('commercial'),frame=BODY_SURFACES[vehicle][view],point=surfacePoint(frame,.3,.78),origin=commercial?COMMERCIAL_GRAPHIC_PROFILES[vehicle][view].motif:[0,0];
 const ratio=commercial?1:graphicPlane(view,point,vehicle,'motif').matrix[0];
 const p={x:point.x-origin[0],y:point.y-origin[1],scale:(frame[2]-frame[0])*.48/((commercial?400:1800)*ratio),rotation:0,scaleX:1,scaleY:1,crop:{left:.04,right:.04}};
 const item={id:'anatomy',kind:'motif',hex:'#FF0000',primary:'#FF0000',secondary:'#FF0000',...(commercial?{layout:'lower',rearMode:'auto',placements:{[view]:{motif:p}}}:{preset:'striscia-singola',layout:{[view]:{motif:p}}})};
 const g=syncGraphicViews({version:2,items:[item]},null,view,vehicle);return commercial?g:buildVehicleGraphic(vehicle,g);
};
