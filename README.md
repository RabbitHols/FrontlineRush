# Frontline Rush — Endless

Gioca su **[GitHub Pages](https://rabbithols.github.io/FrontlineRush/)**. Ogni push su `main` esegue test, build e deploy tramite `.github/workflows/pages.yml`. La prima volta, in **Settings → Pages → Source** selezionare **GitHub Actions**.

`npm run build:pages` produce la versione pubblica in `dist/`, con base `/FrontlineRush/` e solo i tre file audio utilizzati. Non pubblica anteprime dei modelli, registrazioni archiviate o file locali di hosting.

Arcade 3D per browser, pensato per YouTube Playables. La squadra avanza automaticamente su un ponte infinito, attraversa portali e affronta ondate adattive di soldati in corsa e tiratori. L'obiettivo è il record di sopravvivenza. La precedente campagna a dieci missioni è stata sostituita dall'endless.

## Avvio e comandi

Node.js 22: `npm ci`, poi `npm run dev`. Aprire l'indirizzo indicato da Vite. Toccare una metà dello schermo, trascinare a destra/sinistra, premere i pulsanti ←/→ oppure usare frecce/A/D per cambiare corsia; Escape apre la pausa. Il movimento verticale resta disponibile con trascinamento o W/S/frecce su/giù. Movimento limitato a 3.8 unità avanti e 2.2 indietro, mentre il percorso avanza a 5.2 unità/s. Arretrare al massimo di 4.2 unità/s non può fermare la corsa. Lo sparo è automatico.

La squadra attiva ha un massimo di **50 soldati**, anche con ×2/×3 o potenziamenti permanenti. Le raffiche hanno 1–5 traccianti luminosi, con nucleo, scia additiva, lampi alla bocca dell’arma e scintille agli impatti. Il loro danno complessivo cresce con la squadra: l’ultima richiesta sostituisce la precedente regola di un proiettile per soldato. I rinforzi entrano dal basso a dimensione piena, corrono e raggiungono il proprio posto. I lampi e i traccianti partono dalle armi dei soldati già in formazione. Lo sparo si interrompe brevemente durante il cambio di corsia.

Ogni perdita fa lampeggiare, cadere e sparire il soldato colpito; la schermata finale aspetta le ultime animazioni. A 45–50 truppe il Director annuncia uno sbarramento: dopo 0.65 s arrivano 4–7 colpi guidati che mantengono pressione sulla squadra. Lo sbarramento non toglie truppe sotto 42 e non penalizza la stima delle schivate. È una pressione deliberata vicino al limite; i colpi dei normali tiratori restano schivabili.

## Difficoltà e fortuna

`src/director.ts` stima precisione, eliminazioni al secondo, distanza delle eliminazioni e danni da contatto/proiettili. Dimensiona le ondate intorno al numero di truppe e alterna costruzione, scontri ravvicinati, recupero e assalti elite. Alcune ondate mirano a lasciare 4–7 superstiti, ma l'esito dipende dalle collisioni e dai colpi effettivi. Le statistiche dei nemici sono fissate alla comparsa e non cambiano durante lo scontro. La pressione aumenta con il tempo, senza traguardo finale o sconfitte decretate da un timer.

Noi e i nemici occupiamo una delle due corsie, centrate a ±2.35. I nemici mantengono file e colonne con una velocità comune nella corsia assegnata. Per colpirli bisogna allinearsi alla loro corsia. Una nuova ondata aspetta la conclusione della precedente. Ogni 4–7 ondate circa una formazione è sostituita da un solo soldato gigante, lento, con barra della vita sopra la testa: vita e danno dipendono da potenza della squadra, tempo e prestazioni misurate.

Dopo un'ondata ravvicinata, elite o un gigante segue un recupero; un ×3 è garantito entro sei portali. Le sconfitte brevi alleggeriscono le prime due ondate del tentativo successivo. Formule, fonti pubbliche e limiti della taratura in [BALANCING.md](BALANCING.md).

## Muri e sbarre

Tra i portali compaiono righe di ostacoli: muro/open, sbarre/open oppure muro/sbarre. Non vengono mai generati due muri sulla stessa riga. I muri mostrano una freccia verso l’altra corsia, fermano i traccianti e terminano la corsa se vengono colpiti. Le sbarre rosse mostrano il costo in truppe, si spezzano al passaggio e provocano perdite individuali. Nei passaggi muro/sbarre il costo è obbligato. La corsia del muro resta bloccata finché la coda della formazione non lo ha superato.

## Risorse e audio

Modelli GLB originali per soldati blu/rossi e isole arrotondate con palme, scogli, faro e avamposto. Il mare usa uno shader con onde incrociate, normali animate, riflessi del cielo e del sole, acqua turchese e schiuma presso le isole; la costa cambia palette ogni minuto. Squadre e proiettili usano istanze GPU: ogni entità simulata in portata viene renderizzata, senza la vecchia selezione di soli 80 nemici. I tiratori mantengono il proprio anello giallo di preavviso; i giganti usano il modello originale articolato ingrandito. I due dettagli GLB (6.976 / 2.504 triangoli) restano disponibili nel renderer; il tetto di gameplay della squadra è 50.

L’audio attivo usa lo sparo CC0 di rubberduck, il colpo CC0 di Kenney e `power-upp.mp3` fornito dall’utente. La musica casinò e gli avvisi sono sintetizzati in modo procedurale. [Provenienza audio](public/audio/README.md). Pause e silenziamento fermano le sorgenti; spari e perdite simultanee sono limitati per evitare sovrapposizioni.

`npm run assets` rigenera i GLB e prepara l'audio già scaricato, senza richieste di rete. Richiede Python 3 e FFmpeg. Fonti e hash audio in `resources/audio-originals/sources.json`. Con il server attivo, `/models.html` mostra i soldati e le loro animazioni.

## Salvataggi

Formato v3: monete, potenziamenti, record tempo/ondata/eliminazioni, numero di corse, sconfitte brevi e profilo adattivo. I salvataggi v1/v2 migrano conservando monete, acquisti e record delle eliminazioni. I vecchi livelli completati non sono più usati. La chiave localStorage resta `frontline-rush-v1` per ritrovare i dati esistenti.

La fine della corsa o il ritorno volontario alla base incassa una sola volta le ricompense e aggiorna i record. Ricaricando la pagina si ricomincia la corsa: non si salva la posizione in corso. Nel contenitore YouTube si usano esclusivamente `loadData`/`saveData`; fuori da YouTube si usa localStorage. Le scritture aspettano il caricamento e sono serializzate.

L'SDK controlla pausa, ripresa e audio: il rendering si ferma, i comandi diventano inerti e una pausa manuale rimane tale al ritorno. L'integrazione reale richiede ancora la Playables Test Suite e prove su dispositivi fisici.

## Verifiche

- `npm test`: migrazione, portali, simulazione endless di sei minuti, limiti di memoria, corsa continua, proiettili schivabili, pausa, manovra, premi unici, fortuna limitata e adattamento delle metriche.
- `npm run build`: TypeScript e build Vite.
- `npm run balance`: 120 corse con 40 semi riproducibili e tre strategie, fino a 610 secondi; dati in `artifacts/endless-balance.json`.
- Con il server attivo: `node scripts/endless-check.mjs`, verifica migrazione, folla, tiratori e proiettili, danni, tastiera/touch emulato, pausa, record e persistenza. Schermate `artifacts/endless-*.png`.
- `node scripts/playables-check.mjs`: host YouTube simulato, caricamento fallito/riprovato, pause, audio, salvataggi cloud e blocco di localStorage.
- `node scripts/crowd-ocean-check.mjs`: 50 truppe, sette perdite individuali, inquadratura mobile arretrando, attesa dell’ultima morte prima dei risultati, audio secco e shader senza errori. Schermate `artifacts/crowd-*.png`.
- `node scripts/formation-combat-check.mjs`: ingresso dei rinforzi, raffiche di cinque traccianti con 50 soldati, formazione avversaria completa, gigante singolo, barra a 100%/75% e rimozione alla morte. Schermate `reinforcements-arriving.png`, `volley-50.png`, `enemy-formation.png`, `giant-*.png`.
- `node scripts/lane-obstacle-check.mjs`: tastiera, pulsanti e touch sulle due corsie, campioni del nuovo audio, scie, muri, sbarre obbligate, perdite e fine corsa al muro.
- `node scripts/model-check.mjs`: anteprima GLB e istanze. `scripts/movement-audio-check.mjs` richiama il controllo endless.

Per tutti i test browser è possibile indicare un Chromium installato tramite `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. La simulazione automatica non sostituisce le prove con giocatori umani o su telefoni reali.

Integrazione SDK confrontata con [google/web-game-samples](https://github.com/google/web-game-samples) e i [requisiti Playables](https://developers.google.com/youtube/gaming/playables/certification/requirements_integration).

## Lingue

Interfaccia disponibile in italiano, inglese, spagnolo, portoghese brasiliano, francese, tedesco, russo, cinese semplificato, giapponese e coreano. Il menu iniziale contiene il selettore della lingua. Il gioco usa le preferenze del browser al primo avvio, con inglese come fallback; una scelta manuale viene salvata nei progressi locali o YouTube e prevale al prossimo avvio. Le varianti regionali sono ricondotte alla lingua disponibile (portoghese → Brasile; cinese → semplificato). I vecchi salvataggi restano compatibili.

I cataloghi sono in `src/locales/`; `src/i18n.ts` gestisce selezione, interpolazione e testi statici/accessibili. Gli eventi di gioco mantengono identificatori indipendenti dalla lingua: la traduzione avviene al momento della visualizzazione. I numeri sui cancelli e il nome Frontline Rush restano invariati. `npm test` verifica copertura dei cataloghi, parametri, rilevamento della lingua e salvataggi. `scripts/localization-check.mjs` verifica le dieci lingue su mobile, persistenza e testi durante la partita.

## Durata delle corse

Il Director usa una distribuzione normale troncata tra 3 e 10 minuti, con media obiettivo di 7 minuti. Nemici, aiuti dei portali e riserva di sopravvivenza seguono il tempo relativo alla durata estratta. Uno sbarramento visibile chiude la corsa nella finestra finale. I muri restano letali anche prima dei tre minuti; la pausa non consuma il tempo. Dettagli matematici e risultati delle 120 simulazioni in `BALANCING.md`.

I gruppi nemici vengono rinnovati anche senza attraversare portali: massimo 0.35 secondi senza avversari, poi una nuova formazione già visibile in lontananza. Il timer si arresta in pausa; i giganti continuano a comparire come ondate singole.

## Portali con compromessi

Dopo il portale introduttivo, due offerte ordinarie su tre propongono rinforzi contro un potenziamento dell’arma da 20 secondi. I portali fortunati e il finale mantengono le proprie regole. Il costo dell’arma è fissato quando compare il portale: `clamp(round(soldati × 0.12),3,7)` soldati, rimossi individualmente anche se il costo intacca la riserva del Director. Deve restare almeno un soldato: se il costo non è pagabile, non vengono concessi effetti né sottratte truppe.

- **Perforanti:** un tracciante colpisce fino a tre nemici distinti nella stessa corsia, con danno 100% / 75% / 56.25%. I muri fermano i colpi e un gigante viene colpito una sola volta da ogni proiettile. Scia allungata.
- **Colpi pesanti:** danno doppio per ogni tracciante, utile contro i giganti; proiettile più grande.
- **Rinforzi:** più soldati, fino al massimo di 50. Non cancellano il potenziamento attivo.

Un nuovo potenziamento sostituisce quello precedente; acquistare lo stesso riporta il timer a 20 secondi, senza sommare danni o durata. La pausa congela il timer. Il bonus non viene salvato tra corse. Il costo e l’effetto compaiono sui portali e sulle due schede toccabili prima della scelta; il timer dell’arma resta visibile durante l’effetto. Le nuove scritte sono tradotte in tutte le dieci lingue. I proiettili già sparati conservano l’effetto con cui sono partiti.
