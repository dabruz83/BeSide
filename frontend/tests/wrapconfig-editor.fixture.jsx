import {createRoot} from 'react-dom/client';
import {useEffect,useState} from 'react';
import {useConfigurator} from '../src/components/configurator/hooks/useConfigurator';
import {Personalize} from '../src/components/configurator/steps/Personalize';
import {CommercialPersonalize} from '../src/components/configurator/steps/CommercialPersonalize';
import {getVehicleBaseColors} from '../src/components/configurator/data/vehicleRenderProfiles';
import {commercialBaseAssets} from '../src/components/configurator/data/commercialAssets';
function App({v}){
 const {state,actions}=useConfigurator('qa-'+v),[view,setView]=useState('front');
 useEffect(()=>{actions.setVehicle(v);},[v]);
 window.editorState=state;window.editorActions=actions;
 const base=getVehicleBaseColors(v)[0]||{};
 return v.startsWith('commercial')?<CommercialPersonalize vehicle={v} assets={commercialBaseAssets(v)} baseColor="bianco" view={view} onViewChange={setView} selections={state.zoneSelections} onSelect={actions.setZoneSelection} onReset={actions.resetZone} onResetAll={actions.resetCustomization}/>:<Personalize vehicle={v} view={view} assets={base} zoneSelections={state.zoneSelections} tinting={state.tinting} onSelectVetri={actions.setTintingVetri} onSelectFari={actions.setTintingFari} onViewChange={setView} onColorChange={actions.setZoneSelection} onResetZone={actions.resetZone} onResetAll={actions.resetCustomization} activeZone="graphics" price="Su richiesta"/>;
}
const root=createRoot(document.body.appendChild(document.createElement('main')));
window.showEditor=v=>root.render(<App key={v} v={v}/>);
