# Beside – Commerciali 2D V2 e collegamento listini manuali
Base: staging/2026-11-09-mfa-recovery, commit 4c4000ac48c75928bf9bcf5c59c6861ff95bc39c.
## Asset approvati
- Tre categorie: commercial_compact, commercial_large, commercial_flatbed; ciascuna con due viste a tre quarti.
- 30 immagini distinte WebP lossless e 6 maschere PNG della revisione V2 approvata. Verificata la parità pixel RGBA visibili con gli originali PNG e la trasparenza, canvas 2048 × 1251.
- Colore di partenza bianco selezionato per i commerciali; disponibili anche nero, rosso, grigio, blu. La selezione del colore originale e del full wrap è indipendente; le cinque rese approvate sono riutilizzate direttamente, gli altri HEX sono visualizzati tramite la maschera alpha e la luminanza della base bianca. Il cassonato colora la cabina, non le sponde.
- Graphic request: descrizione e listino, nessun rendering di loghi o maschera sponde simulati. Non attivare vetri/fari commerciali senza maschere specifiche.
- Le tinte sono indicative, non campioni ufficiali 3M, e le finiture speciali non sono ancora simulate. Verificare anche la licenza commerciale dei mockup PSD prima della pubblicazione al pubblico.
## Prezzi
- GET /api/wrap-pricing carica le voci e i produttori per la sola azienda autenticata. Nessun prezzo di esempio utilizzato nel nuovo flusso. Il calcolo legacy è conservato per eventuali componenti precedenti ma non viene più utilizzato da WrapConfigurator.
- Una selezione per lavorazione richiede la scelta esplicita di una voce con produttore, serie, finitura e categoria. Nessun riconoscimento automatico del marchio dai codici legacy o dal colore a monitor.
- Somma in centesimi: fisso+fisso=fisso; fisso+fascia=fascia; presenza di 'da' dà un limite minimo; presenza di una voce da definire o ambigua rende il totale su preventivo. Il POST estimate ricalcola con il listino aziendale prima del salvataggio. Nessun prezzo mancante equivale a zero.
- Solo un totale esattamente fisso può utilizzare l'attuale salvataggio e invio preventivo nei Lavori (nessun pagamento). Nel caso di prezzo indicativo o su preventivo, il backend registra una richiesta separata in wrap_quote_requests, con presa in carico manuale nella pagina Listini. Nessuna email di preventivo vincolante viene inviata automaticamente per le richieste a prezzo indeterminato.
- Le rotte di richiesta sono protette, con accesso per azienda e ruoli owner/admin/member; il viewer può consultare prezzi ma non leggere né creare richieste cliente. Le preferenze di data/ora non costituiscono prenotazioni confermate.
## Collaudo
Eseguiti localmente su copia mirata dei file: 5 test node commerciali; 5 test backend (calcoli, rifiuto duplicati, isolamento aziende, revisione del listino e richieste); 5 test esistenti City Car non dipendenti dai PNG originali.
Da eseguire prima del deploy: build completa frontend, test City Car immagini originali, smoke test backend con Mongo effettivo, responsività e rendering visivo interattivo, invio mail in staging. Nessun pagamento attivo, nessuna route pubblica/embedding ancora.
