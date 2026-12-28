// Product identities from 3M color charts, not a stock feed.
// Screen colors are independently approximated sRGB values, not certified 3M measurements.
export const CATALOG_CHARTS = {
  '2080': ['https://multimedia.3m.com/mws/media/2348271O/cwf-2080-swatch-poster-75-5100-2924-4-emea-english-version.pdf','https://multimedia.3m.com/mws/media/2533866O/3m-2080-car-wrap-film-swatch-poster-follow-your-own-road-nl.pdf'],
  '1080': ['https://multimedia.3m.com/mws/media/742852O/color-card-3m-wrap-film-serie-1080.pdf','https://multimedia.3m.com/mws/media/752048O/3m-wrap-film-series-1080-horizontal-color-chart.pdf'],
  'Protection Wrap Film': ['https://multimedia.3m.com/mws/media/2610236O/3m-protection-wrap-film-color-series.pdf'],
};
export const CATALOG_SOURCES = {
  '2080': 'https://www.3mitalia.it/3M/it_IT/p/d/b5005081006/',
  '1080': 'https://multimedia.3m.com/mws/media/742852O/color-card-3m-wrap-film-serie-1080.pdf',
  'Protection Wrap Film': 'https://multimedia.3m.com/mws/media/2610236O/3m-protection-wrap-film-color-series.pdf',
};
export const CATALOG_SERIES = [
  {id:'2080',label:'3M · 2080'},
  {id:'1080',label:'3M · 1080 (serie storica)'},
  {id:'Protection Wrap Film',label:'3M · Protection Wrap Film Color Series'},
  {id:'legacy',label:'Campioni precedenti'},
];
export const CATALOG_FINISHES = {
  lucida:'Lucida', alta_lucida:'Super lucida', opaca:'Opaca',
  satinata:'Satinata', metallizzata:'Metallizzata', perlescente:'Perlescente',
  cangiante:'Cangiante', carbonio:'Carbonio', texture:'Testurizzata',
};
// code | commercial name | approximate display RGB | surface | visual effect override
const shared = `
G203|Red Metallic|9e2335|g|metallizzata
G363|Dragon Fire Red|a91522|g|metallizzata
G53|Flame Red|ce1825|g
G13|Hot Rod Red|d51e2d|g
G364|Fiery Orange|df481b|g|metallizzata
G344|Liquid Copper|a65a32|g|metallizzata
G14|Burnt Orange|c95118|g
G24|Deep Orange|e36317|g
G54|Bright Orange|f77f19|g
G25|Sunflower|f5b62a|g
G15|Bright Yellow|f5df21|g
G55|Lucid Yellow|e3eb48|g
G336|Green Envy|70a92e|g|metallizzata
G46|Kelly Green|13853f|g
G16|Light Green|81ad3d|g
G356|Atomic Teal|147f82|g|metallizzata
GP272|Midnight Blue|202a44|g|perlescente
G127|Boat Blue|153968|g
G217|Deep Blue Metallic|1d3c73|g|metallizzata
G227|Blue Metallic|2865a2|g|metallizzata
G378|Blue Raspberry|157cbd|g|metallizzata
G377|Cosmic Blue|24428c|g|metallizzata
G47|Intense Blue|214ca4|g
G337|Blue Fire|1285b1|g|metallizzata
G77|Sky Blue|60b9de|g
G348|Fierce Fuchsia|a72f81|g|metallizzata
GP258|Plum Explosion|5b224d|g|perlescente
GP282|Ember Black|312528|g|perlescente
G212|Black Metallic|26282a|g|metallizzata
G12|Black|19191b|g
G201|Anthracite|454b50|g|metallizzata
G211|Charcoal Metallic|505258|g|metallizzata
G120|White Aluminum|b5b9bb|g|metallizzata
G251|Sterling Silver|a4a8aa|g|metallizzata
G31|Storm Gray|686c72|g
GP240|White Gold Sparkle|e6dfce|g|perlescente
G10|White|f0f1ef|g
G79|Light Ivory|e7dfc8|g
SP273|Vampire Red|8a2034|s|perlescente
S363|Smoldering Red|a22d36|s|metallizzata
S335|Bitter Yellow|a69b30|s|metallizzata
S196|Apple Green|83b23c|s
S57|Key West|5fbaa9|s
S327|Ocean Shimmer|319baa|s|metallizzata
S347|Perfect Blue|284e8c|s|metallizzata
S271|Thundercloud|647282|s|metallizzata
S261|Dark Gray|4b5057|s|metallizzata
S12|Black|242527|s
SP242|Gold Dust Black|3b3830|s|perlescente
S51|Battleship Gray|747a7c|s
S120|White Aluminum|b4b8bc|s|metallizzata
SP240|Frozen Vanilla|e9e5d6|s|perlescente
S10|White|ecece7|s
SP10|Pearl White|f0eee3|s|perlescente
M203|Red Metallic|962f3f|m|metallizzata
M13|Red|ae2536|m
M206|Pine Green Metallic|344d44|m|metallizzata
M26|Military Green|575b3d|m
M27|Indigo|323a55|m
M217|Slate Blue Metallic|506b8b|m|metallizzata
M227|Blue Metallic|3c6c9e|m|metallizzata
M12|Black|242528|m
M212|Black Metallic|313337|m|metallizzata
M22|Deep Black|1d2022|m
DM12|Dead Matte Black|171819|m
M261|Dark Gray|51565b|m
M230|Gray Aluminum|8d9197|m|metallizzata
M21|Silver|b2b4b7|m|metallizzata
M10|White|e9eae5|m
M211|Charcoal Metallic|555354|m|metallizzata
M209|Brown Metallic|705847|m|metallizzata
SB12|Shadow Black|303135|t|texture
BR212|Brushed Black Metallic|4f5156|t|texture
MX12|Matrix Black|282a2d|t|texture
CFS12|Carbon Fiber Black|282b30|t|carbonio
BR201|Brushed Steel|929699|t|texture
BR230|Brushed Titanium|8a8176|t|texture
BR120|Brushed Aluminum|b3b7be|t|texture
CFS201|Carbon Fiber Anthracite|51565b|t|carbonio
SP236|Satin Flip Volcanic Flare|9c4c43|s|cangiante
GP281|Gloss Flip Psychedelic|85828f|g|cangiante
SP281|Satin Flip Psychedelic|8a8b94|s|cangiante
GP278|Gloss Flip Deep Space|323b69|g|cangiante
SP280|Satin Flip Ghost Pearl|d6d1df|s|cangiante
`;
const high = `
HG13|Hot Rod Red|d51e2d|h
HG14|Burnt Orange|c95118|h
HG15|Bright Yellow|f5df21|h
HG336|Green Envy|70a92e|h|metallizzata
HG77|Sky Blue|60b9de|h
HG378|Blue Raspberry|157cbd|h|metallizzata
HGP278|Flip Deep Space|323b69|h|cangiante
HG12|Black|19191b|h
HG212|Black Metallic|26282a|h|metallizzata
HG120|White Aluminum|b5b9bb|h|metallizzata
HG31|Storm Gray|686c72|h
HG10|White|f0f1ef|h
HG73|Ruby Rosso|941c36|h
HG81|Meteor Gray|747579|h
HG61|Nardo Gray|92969a|h
HG36|Mantis Green|75a947|h
HG65|Citric Acid|c5dc42|h
HG26|Military Green|555b42|h
HGP258|Plum Explosion 2.0|54263e|h|perlescente
HGP221|Flip Black Psychedelic|343746|h|cangiante
S23|Velvet Rose|b97a83|s
SP213|Satin Flip Electric Coral|c97663|s|cangiante
M33|Strawberry Red|bd4c57|m
S87|Lunar Blue|637d96|s
S56|Komodo Green|697f55|s
S49|Sandstone|bfae91|s
SP264|Satin Flip Golden Aurora|a78850|s|cangiante
S238|Frozen Berry Metallic|9f7b88|s|metallizzata
`;
// Historical 1080 European 2017 and 2018 charts: never infer a 1080 code from the 2080 prefix.
const oldCodes = 'G10 G79 G15 G25 G54 G14 G13 G77 G47 G127 G46 GP258 G12 G120 G251 G31 G201 G203 G227 G217 G211 G212 M10 S10 SP10 SP240 M13 SP273 M27 S57 S196 M26 S51 M21 S12 SP242 M12 M22 DM12 M230 S261 S271 M261 M203 M227 M206 M211 M209 S120 G344 G364 G363 S363 G348 G337 G378 G377 G356 G336 S347 S327 S335 SP236 GP281 GP278 SP280 MX12 SB12 BR120 BR201 BR230 BR212 CFS201 CFS12 GP240 GP282 GP272'.split(' ');
const oldExtra = `
G83|Dark Red|8d1c2a|g
GP243|Lipstick Red|b72a48|g|perlescente
G103|Hot Pink|e64e94|g
G3044|Light Green|81ad3d|g
GP293|Black Cherry|481d2e|g|perlescente
GP99|Black Rose|46262e|g|perlescente
GP298|Wicked|38243f|g|perlescente
G247|Ice Blue|95bacf|g
G241|Gold Metallic|b5a16b|g|metallizzata
M54|Orange|dd6d2b|m
M67|Riviera Blue|4592b4|m
M229|Copper Metallic|9a653f|m|metallizzata
SP59|Caramel Luster|b28b60|s|perlescente
GP291|Glacier Gray|647384|g|perlescente
G335|Lemon Sting|bdaf35|g|metallizzata
S344|Canyon Copper|a36d50|s|metallizzata
GP287|Gloss Flip Electric Wave|3a7895|g|cangiante
SP277|Satin Flip Glacial Frost|a4c1ce|s|cangiante
SP276|Satin Flip Caribbean Shimmer|468c8e|s|cangiante
CFS10|Carbon Fiber White|e0e0df|t|carbonio
GP292|Galaxy Black|292e32|g|perlescente
GP253|Cinder Spark Red|80292f|g|perlescente
`;
const protection = `
GP263|Umbra Rosso|5e2633|g|perlescente
GP233|Crimson Red|a91d38|g|perlescente
G43|Habanero Red|e3442a|g
G255|Solar Flare|e4a126|g
G76|Olive Green|545a3e|g
GP256|Verde Antico|817245|g|perlescente
GP276|British Racing Green|184439|g|perlescente
GP246|Iridescent Emerald Green|5d8c47|g|perlescente
G67|Basilisk Blue|19767c|g
G97|Neptune Blue|263b6d|g
G37|Miami Blue|199acc|g
G137|Frozen Blue Metallic|8ba8bc|g|metallizzata
G117|Powder Blue|a8c9d8|g
G248|Viola|5b3869|g
G10|White|f1f1ef|g
G11|Bone Gray|c8c5ba|g
G61|Nardo Gray|92969a|g
G12|Black|19191b|g
M87|Moon Rock Blue|687a89|m
M99|Coyote Brown|827060|m
M10|White|e9eae5|m
M91|Smoke Gray|44494d|m
M12|Black|242528|m
GP288|Gloss Flip Cosmic Dust|365b70|g|cangiante
GP231|Gloss Flip Winter Rose|9b777e|g|cangiante
GP281|Gloss Flip Psychedelic|85828f|g|cangiante
`;
const surfaceFinish = {g:'lucida',h:'alta_lucida',s:'satinata',m:'opaca',t:'texture'};
// A specified special effect determines the tariff, regardless of the surface.
// Plain films retain their surface category (gloss, high gloss, matte, satin).
const rows = s => s.trim().split('\n').map(l=>l.split('|'));
const products = (series, entries) => entries.map(([suffix,label,rgb,surface,finish])=>{
  const code = (series==='Protection Wrap Film'?'PWF':series)+'-'+suffix;
  return {id:'3m-'+code.toLowerCase(),manufacturer:'3M',series,code,label,hex:'#'+rgb,
    finish:finish||surfaceFinish[surface],surfaceFinish:surfaceFinish[surface],pricingFinish:finish||surfaceFinish[surface],finishVerified:true,
    renderMode:'mask',swatchAccuracy:'indicativa',historical:series==='1080'};
});
export const FILM_CATALOG_3M = [
  ...products('2080',[...rows(shared),...rows(high)]),
  ...products('1080',[...rows(shared).filter(([code])=>oldCodes.includes(code)).map(row=>row[0]==='M27'?['M27','Dark Navy','28334c','m']:row[0]==='G217'?['G217','Steel Blue Metallic','315476','g','metallizzata']:row),...rows(oldExtra)]),
  ...products('Protection Wrap Film',rows(protection)),
];
const catalogPricingByIdentity = new Map(FILM_CATALOG_3M.map(p=>[p.series.toLowerCase()+'|'+p.code.toUpperCase(),p.pricingFinish]));
export const catalogPriceFinish = product => String(product?.manufacturer||'').trim().toLowerCase()==='3m'
  ? catalogPricingByIdentity.get(String(product.series||'').trim().toLowerCase()+'|'+String(product.code||'').trim().toUpperCase()) || null
  : null;
export const catalogVariantsForMask = views => FILM_CATALOG_3M.map(product=>({...product,views}));
