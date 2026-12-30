import {geoBody,geoAccent} from '../data/commercialGeo';

export function CommercialGeo({primary,secondary}) {
  return <>
    <polygon points={geoBody.join(' ')} fill={primary}/>
    <polygon points={geoAccent.join(' ')} fill={secondary}/>
  </>;
}
