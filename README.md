# Frontline Rush — Ondate

Gioca su **[GitHub Pages](https://rabbithols.github.io/FrontlineRush/)**. Ogni push su `main` esegue test, build e deploy tramite `.github/workflows/pages.yml`. La prima volta, in **Settings → Pages → Source** selezionare **GitHub Actions**.

`npm run build:pages` produce la versione pubblica in `dist/`, con base `/FrontlineRush/` e solo i tre file audio utilizzati. Non pubblica anteprime dei modelli, registrazioni archiviate o file locali di hosting.

Arcade 3D per browser, pensato per YouTube Playables. La squadra avanza automaticamente su un ponte infinito, attraversa portali e affronta ondate adattive di soldati in corsa e tiratori. L'obiettivo è superare più round possibili, scegliendo un acquisto tra un round e l'altro. La versione locale corrente sostituisce il flusso endless continuo con round senza un limite finale.

## Avvio e comandi

Node.js 22: `npm ci`, poi `npm run dev`. Aprire l'indirizzo indicato da Vite. Toccare una metà dello schermo, trascinare a destra/sinistra, premere i pulsanti ←/→ oppure usare frecce/A/D per cambiare corsia; Escape apre la pausa. Il movimento verticale resta disponibile con trascinamento o W/S/frecce su/giù. Movimento limitato a 3.8 unità avanti e 2.2 indietro, mentre il percorso avanza a 5.2 unità/s. Arretrare al massimo di 4.2 unità/s non può fermare la corsa. Lo sparo è automatico.

La squadra attiva ha un massimo di **50 soldati**, anche con ×2/×3 o potenziamenti permanenti. Le raffiche hanno 1–5 traccianti luminosi, con nucleo, scia additiva, lampi alla bocca dell’arma e scintille agli impatti. Il loro danno complessivo cresce con la squadra: l’ultima richiesta sostituisce la precedente regola di un proiettile per soldato. I rinforzi entrano dal basso a dimensione piena, corrono e raggiungono il proprio posto. I lampi e i traccianti partono dalle armi dei soldati già in formazione. Lo sparo si interrompe brevemente durante il cambio di corsia.

Ogni perdita fa lampeggiare, cadere e sparire il soldato colpito; la schermata finale aspetta le ultime animazioni. Il limite di 50 impedisce ulteriori reclutamenti, senza generare danni artificiali per ridurre la squadra.

## Round e acquisti — versione locale corrente

La home avvia `rounds:true`. Ogni round contiene 5–8 gruppi, con numero, HP, tiratori e velocità crescenti definiti in `src/rounds.ts`. I gruppi finali sono più numerosi; dal terzo round compare un ingresso dal cavalcavia e ogni quarto round un gigante con scorta. Le formazioni mantengono cinque soldati in larghezza. Al primo nemico superato la sconfitta è decisa, ma viene mostrata con una sequenza: fino a dieci membri del gruppo avanzano dietro la squadra, si voltano e sparano una raffica. I colpi eliminano gli alleati uno alla volta con le normali animazioni; il risultato compare dopo le cadute. La strada e il tempo utile si fermano, i comandi di movimento sono disabilitati e la pausa resta disponibile. Le protezioni non annullano una sconfitta già causata dal superamento. Il contatto normale continua a scambiare un soldato per un nemico.

La regia adatta gli intervalli usando perdite recenti e nemici vicini, anticipa i gruppi dopo eliminazioni rapide e rinvia i rinforzi quando c'è già un gruppo a distanza di contatto. Non modifica gli HP di nemici vivi e non annulla i potenziamenti acquistati. I miglioramenti permanenti iniziali sono considerati una volta all'avvio. La precedente gaussiana non governa la resistenza dei round e non impone una durata di sopravvivenza.

A campo liberato, dopo i colpi ostili e i premi ancora in transito, si apre il negozio: il tempo di gioco si ferma. Tre offerte grandi, con un acquisto che avvia subito il round seguente oppure un pulsante per risparmiare. Rinforzi (+6, entro 50), protezione vicino al cap (blocca 3 proiettili, non i contatti), +15% del danno base, oppure arma per il resto della corsa. Le armi del negozio sono alternative, non si sommano; acquistandone una si sostituisce quella attuale. Le monete della corsa sono separate dal portafoglio permanente e ripartono da zero, insieme a danno e protezioni. I premi permanenti di fine partita rimangono separati.

I portali intermedi offrono rinforzi senza aprire un secondo negozio. Le casse conservano il contatore da 50 e si rompono a zero. Il gigante alleato rimane disponibile non prima di 180 secondi e con almeno 180 secondi tra le opportunità. La raffica si attiva automaticamente. In modalità round si spara solo quando c'è un nemico colpibile o una cassa davanti nella corsia.

I tiratori mirano alla posizione della squadra al momento dello sparo; cambiare corsia consente di schivare. La frequenza cresce di 0,25 della base per ogni minuto attivo, con massimo cinque colpi ostili contemporanei. Le pause e gli acquisti non contano.

## Risorse e audio

Modelli GLB originali per soldati blu/rossi e isole arrotondate con palme, scogli, faro e avamposto. Il mare usa uno shader con onde incrociate, normali animate, riflessi del cielo e del sole, acqua turchese e schiuma presso le isole; la costa cambia palette ogni minuto. Squadre e proiettili usano istanze GPU: ogni entità simulata in portata viene renderizzata, senza la vecchia selezione di soli 80 nemici. I tiratori mantengono il proprio anello giallo di preavviso; i giganti usano il modello originale articolato ingrandito. I due dettagli GLB (conteggi aggiornati in `public/assets/soldiers/manifest.json`) restano disponibili nel renderer; il tetto di gameplay della squadra è 50.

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
- `node scripts/shoot-powerup-check.mjs`: orda mista da 181 nemici, contatore 50→42, raccolta, gigante alleato temporaneo e sconfitta per nemici lasciati passare. Il vecchio controllo `lane-obstacle-check.mjs` riguarda ostacoli non più generati.
- `node scripts/model-check.mjs`: anteprima GLB e istanze. `scripts/movement-audio-check.mjs` richiama il controllo endless.

Per tutti i test browser è possibile indicare un Chromium installato tramite `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. La simulazione automatica non sostituisce le prove con giocatori umani o su telefoni reali.

Integrazione SDK confrontata con [google/web-game-samples](https://github.com/google/web-game-samples) e i [requisiti Playables](https://developers.google.com/youtube/gaming/playables/certification/requirements_integration).

## Lingue

Interfaccia disponibile in italiano, inglese, spagnolo, portoghese brasiliano, francese, tedesco, russo, cinese semplificato, giapponese e coreano. La barra superiore contiene il pulsante lingua subito a destra dell’audio: bandiera, nome e menu con tutte le dieci lingue. Aprirlo durante la corsa mette temporaneamente in pausa il gioco; scelta, Escape o clic fuori richiudono il menu. Sono supportati anche frecce, Invio e Tab. Il gioco usa le preferenze del browser al primo avvio, con inglese come fallback; una scelta manuale viene salvata nei progressi locali o YouTube e prevale al prossimo avvio. Le varianti regionali sono ricondotte alla lingua disponibile (portoghese → Brasile; cinese → semplificato). I vecchi salvataggi restano compatibili.

I cataloghi sono in `src/locales/`; `src/i18n.ts` gestisce selezione, interpolazione e testi statici/accessibili. Gli eventi di gioco mantengono identificatori indipendenti dalla lingua: la traduzione avviene al momento della visualizzazione. I numeri sui cancelli e il nome Frontline Rush restano invariati. `npm test` verifica copertura dei cataloghi, parametri, rilevamento della lingua e salvataggi. `scripts/localization-check.mjs` verifica le dieci lingue su mobile, persistenza e testi durante la partita.

## Prima corsa e armeria

Il primo accesso mostra «Gioca», senza armeria o potenziamenti. L'apprendimento avviene nella sequenza iniziale di due minuti, senza testi sovrapposti. Il completamento introduttivo viene salvato dopo 60 s; la sequenza si ripete anche nelle corse successive e con armi acquistate.

Ogni corsa terminata di almeno 30 secondi sblocca un'arma acquistabile, in questo ordine: lanciabombe, mitragliatore, colpi pesanti, perforanti, fucile a pompa, cecchino. Il primo utilizzo di ciascuna arma offre una prova gratuita di 20 secondi; la prova viene consumata e salvata all'avvio, poi si torna all'arma base. Gli acquisti successivi durano una corsa e vengono addebitati una sola volta. I portali possono concedere armi temporanee anche prima dello sblocco nell'armeria. I vecchi profili che avevano già giocato conservano l'accesso a tutte le armi.

Il risultato mostra ricompensa, record e un obiettivo concreto: prova gratuita disponibile, monete mancanti per un'arma o prossimo sblocco. «Gioca ancora» avvia un'altra corsa base; «Torna alla base» consente di scegliere l'equipaggiamento. `completedRuns`, `tutorialComplete` e `weaponTrials` persistono nel salvataggio v3 con migrazione dei profili precedenti.

## Risoluzione 3D

Il canvas usa `1 / min(devicePixelRatio, 2, budgetRatio)` come scala Babylon. Il budget limita il sovracampionamento a circa 2 milioni di pixel, senza scendere sotto la risoluzione CSS nativa. Su un viewport 390×844 con DPR 3, il buffer è 780×1688, invece del precedente 195×422 causato dalla scala invertita. La scala viene ricalcolata al resize; antialiasing già attivo, dimensioni UI e modelli restano indipendenti. `scripts/render-resolution-check.mjs` verifica il buffer reale in Chromium con profilo iPhone, rotazione e cambi di altezza. Le prestazioni su dispositivo fisico restano da verificare.

## Interfaccia verticale

I comandi touch hanno dimensioni maggiori: impostazioni e chiusura 54 px, azioni principali 60–64 px, controlli corsia 64×60. Un ingranaggio apre il pannello audio/lingua sia dalla home sia durante la partita; l'apertura in partita mantiene la pausa finché si chiude il pannello. Focus e Tab restano nel dialogo. La home usa schede armi su due colonne e potenziamenti a tutta larghezza, con margini per le aree sicure del telefono. `scripts/touch-ui-check.mjs` verifica tap, lingua, mute, pausa e tre viewport, usando un profilo iPhone 13 Pro in Chromium: non sostituisce una prova su un iPhone fisico.


In partita i contatori sono raccolti su due righe in alto a sinistra, senza pannello di sfondo: icona del casco e truppe, mirino ed eliminazioni, numero dell’ondata e tempo. Una leggera ombra mantiene leggibili icone e numeri sul mare. La riga audio delle impostazioni mantiene la larghezza completa anche durante la pausa. Nessun popup di portali, corsie, perdite, arma o tutorial copre il campo. I portali positivi usano il blu dei caschi (#1676ED); i costi in truppe sono rossi (#E24640), con numeri bianchi bordati e nome dell'arma quando serve. Le casse mostrano solo premio e contatore. Le modali pausa e risultato hanno meno testo; messaggi di errore e conferme degli acquisti in home restano disponibili.

## Raffica speciale e scelte di corsia

Le eliminazioni caricano una raffica: un punto per fante, 25 per gigante, capacità 100. A carica piena si attiva automaticamente quando nella propria corsia c’è un nemico, incursore atterrato o cassa ancora chiusa entro 65 unità davanti alla squadra. Durante le pause tra gli incontri conserva la carica. I colpi potenziati hanno nucleo dorato e una scia arancione più grande, mantenendo il proprio aspetto anche dopo la fine della raffica. Per cinque secondi l'intervallo tra salve scende al 55% del normale; i traccianti perforano almeno tre bersagli senza attenuazione e le granate hanno raggio e limite di vittime maggiori. Non si ricarica durante l'effetto. Pausa e reset congelano o azzerano correttamente carica e durata.

I portali dopo il primo sono associati a un incontro concreto: orda/lanciabombe, gigante/colpi pesanti, tiratori/perforanti. Offrono l'arma pagando 2–5 truppe nella corsia esposta, oppure +7 rinforzi (+10 con squadra ridotta) nell'altra. La corsia e il tipo associati determinano realmente il prossimo incontro associato; i nemici sono generati oltre il portale. Le scelte non danno vittorie garantite. Colpi pesanti e cecchino hanno efficacia aggiuntiva contro i giganti. Il budget HP non cresce in proporzione al DPS dell'arma acquistata, così il suo vantaggio non viene annullato.

## Verifica del ciclo corrente

`npm test` e `npm run build:pages` verificano logica e build. `scripts/round-shop-check.mjs` controlla avvio, negozio, acquisto, reset, cambio lingua e dimensioni dei pulsanti in Chromium emulato a 320×568, 390×844 e 844×390. Usa il server normale su 5174. La durata e la difficoltà vanno tarate con il playtest dell'utente; non sono state validate come distribuzione 5–6 minuti.

I vecchi script `encounter-sequence-*` e `player-agency-*` restano strumenti di regressione per la precedente regia, selezionabile nel codice con `choreographed:true`, non per l'attuale percorso della home. Lo storico delle tarature precedenti è in `BALANCING.md`.
