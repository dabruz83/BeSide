# Beside – City Car 2D V1: fase 1 (27 dicembre 2026)

Base di sviluppo: `staging/2026-11-09-mfa-recovery`, commit `6a3caf7cca010c0d62b5ffb2b74e145096340a50`.
Non integrare in produzione prima di avere eseguito build e prove visive sul frontend completo.

## Asset verificati
- 10 immagini carrozzeria (5 colori x 2 viste) già nel repository, SHA Git identico agli originali consegnati.
- 5 PNG neutri RGBA 2048 × 1251: cofano anteriore, specchietti anteriore/posteriore, tetto anteriore/posteriore. Le proporzioni corrispondono alla tela 9000 × 5500; tutti i layer vengono disegnati nel medesimo sistema di coordinate.
- 6 PNG vetri posteriori: valori VLT 5, 15, 20, due prospettive per ciascuno.
- 6 PNG fari: varianti originali 25, 35, 50 in entrambe le prospettive. Non è stato attribuito un significato percentuale o prezzo a questi tre file.
- 18 PNG grafici (12 disegni: 6 varianti grafiche con due viste, 6 motivi con vista anteriore). Le varianti bianche sono sorgenti per il rendering dinamico; il file `grafiche/front/2/oro.png` non è un PNG leggibile e non è incluso. Le altre versioni colore non sono necessarie in questa fase.
- Gli originali sono conservati. I file sono importati in `frontend/public/assets/vehicles/city-car/v1/` con nomi semantici, senza alterare i byte.

## Interventi
- Il crop del veicolo è unico e centrato per ciascuna vista: la base frontale ha una striscia nera isolata nei primi 20 px, esclusa dal riquadro di rendering. Tutti i layer sono soggetti allo stesso crop.
- Slider: maschera di clipping, non ridimensionamento del pannello "dopo".
- Aggiornamento di una parte indipendente dalle altre, compositing di tutte le selezioni, coerenza dei codici alias legacy, riepilogo per zona; azzeramento della configurazione al cambio di categoria. Prezzi base e moltiplicatori esistenti, applicati per singola finitura invece che all'intero preventivo.
- I tre vetri VLT sono collegati all'anteprima nello step oscuramento e successivi. Fari e grafiche importati e mappati, ma non ancora collegati a un selettore con prezzi approvati.
- Motore di rendering da maschera neutra: accetta un colore HEX e usa la luminanza della base bianca. È un'approssimazione sRGB e non è ancora collegato al catalogo.

## Prossimi passi
1. Test grafico reale delle due viste, responsive e slider (la build frontend completa non è stata eseguita in questa fase).
2. Importazione cataloghi 3M 2080, 1080 e Protection Wrap Film colorato: SKU, nome, finitura, serie, campione e stato disponibilità. Verificare termini d'uso e provenienza dei campioni; le tinte a monitor non sostituiscono il campione fisico. Collegare i nuovi prodotti al renderer; materiali speciali richiedono texture/resa specifica.
3. Definire e verificare la maschera della carrozzeria completa per entrambe le viste. Escludere vetri, luci, ruote e dettagli non avvolgibili; non confondere un ritaglio generico con una maschera full wrap.
4. Definire selettore e prezzi per fari/grafiche, ammissibilità della configurazione e verifica prima dell'invio preventivo; eventuale percorso solo vetri.
5. Con test conclusi, replica per altri quattro veicoli.

Test locale puro: `cd frontend && node --test configurator-city-car.test.cjs`. Non sostituisce un build Vite completo e un test E2E.
