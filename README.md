# Frontline Rush — Endless

Gioca su **[GitHub Pages](https://rabbithols.github.io/FrontlineRush/)**. Ogni push su `main` esegue test, build e deploy tramite `.github/workflows/pages.yml`. La prima volta, in **Settings → Pages → Source** selezionare **GitHub Actions**.

`npm run build:pages` produce la versione pubblica in `dist/`, con base `/FrontlineRush/` e solo i tre file audio utilizzati. Non pubblica anteprime dei modelli, registrazioni archiviate o file locali di hosting.

Arcade 3D per browser, pensato per YouTube Playables. La squadra avanza automaticamente su un ponte infinito, attraversa portali e affronta ondate adattive di soldati in corsa e tiratori. L'obiettivo è il record di sopravvivenza. La precedente campagna a dieci missioni è stata sostituita dall'endless.

## Avvio e comandi

Node.js 22: `npm ci`, poi `npm run dev`. Aprire l'indirizzo indicato da Vite. Toccare una metà dello schermo, trascinare a destra/sinistra, premere i pulsanti ←/→ oppure usare frecce/A/D per cambiare corsia; Escape apre la pausa. Il movimento verticale resta disponibile con trascinamento o W/S/frecce su/giù. Movimento limitato a 3.8 unità avanti e 2.2 indietro, mentre il percorso avanza a 5.2 unità/s. Arretrare al massimo di 4.2 unità/s non può fermare la corsa. Lo sparo è automatico.

La squadra attiva ha un massimo di **50 soldati**, anche con ×2/×3 o potenziamenti permanenti. Le raffiche hanno 1–5 traccianti luminosi, con nucleo, scia additiva, lampi alla bocca dell’arma e scintille agli impatti. Il loro danno complessivo cresce con la squadra: l’ultima richiesta sostituisce la precedente regola di un proiettile per soldato. I rinforzi entrano dal basso a dimensione piena, corrono e raggiungono il proprio posto. I lampi e i traccianti partono dalle armi dei soldati già in formazione. Lo sparo si interrompe brevemente durante il cambio di corsia.

Ogni perdita fa lampeggiare, cadere e sparire il soldato colpito; la schermata finale aspetta le ultime animazioni. Il limite di 50 impedisce ulteriori reclutamenti, senza generare danni artificiali per ridurre la squadra.

## Apertura e difficoltà

Ogni corsa avviata dalla home usa la sequenza di `src/encounter-sequence.ts`: crescita a 0 s, attacco su due corsie a 20 s, recupero a 40 s, cavalcavia a 60 s, recupero a 82 s e assalto combinato a 100 s. I tempi sono minimi: un incontro attende la conclusione di quello precedente. Chi parte con una squadra grande può ricevere prima il primo assalto e il cavalcavia. Dopo 120 s gli stessi schemi si alternano in base a truppe, perdite, tempo sopra 45 e casualità del Director; dopo gli assalti maggiori viene una fase di recupero.

La previsione dello scontro avanza a passi di 50 ms, considerando danno, frequenza, perforazione, limiti delle granate, tempo prima del contatto e riduzione della potenza quando muoiono alleati. Una ricerca numerica sceglie gli HP prima dello spawn. I bonus in scadenza non vengono trattati come armi permanenti. Le stime non garantiscono un numero esatto di perdite: colpi e collisioni reali decidono l'esito.

Due gruppi aggiuntivi di avvicinamento possono occupare entrambe le corsie, a distanze iniziali sfalsate di 49/61 unità. Si rinnovano durante i vuoti e le finestre dei bonus, senza bloccare la sequenza principale; camminano più lentamente e hanno pochi HP. Il numero di formazioni aggiuntive è limitato a due. I gruppi possono coesistere nelle due corsie, sempre con massimo cinque soldati in larghezza. Le distanze e gli ingressi sfalsano gli impatti. I nemici sul cavalcavia corrono lateralmente a quota 5,5, poi cadono per file in 0,75 s: proiettili ed esplosioni li possono colpire solo dopo l'atterraggio. I tiratori atterrati possono rispondere subito. La geometria ha un'apertura visibile sopra la corsia di caduta, pilastri esterni e bordi evidenziati.

La gittata visiva resta 160. Il danno segue fasce relative alla gittata dell'arma: 100% entro metà gittata, 55% entro tre quarti, 20% entro la gittata, 4% entro una gittata e mezza e 0,5% oltre. Per il blaster base le soglie sono 20/30/40/60 unità. Le stesse fasce valgono per proiettili, incursori atterrati e granate; il modello degli scontri le considera nella previsione. La gaussiana continua a regolare la pressione, senza imporre una morte a tempo. Nessun soldato viene eliminato perché il contatore è alto: le perdite arrivano da colpi, contatti e acquisti volontari.

I rinforzi si concentrano sulle squadre ridotte. Sopra 40 soldati molte finestre di recupero offrono casse d'arma invece di altri soldati. I giganti nemici possono accompagnare gli incontri dopo il secondo minuto; il gigante alleato rimane disponibile solo dopo 180 s e con almeno 180 s tra le opportunità.

## Power-up da sbloccare e difesa delle corsie

Muri e sbarre non vengono più generati. Al loro posto compaiono casse da 50 HP: sparare fa scendere il numero visibile fino a zero, la cassa si rompe in frammenti, scompare e assegna subito il premio una sola volta. Le casse ancora chiuse non provocano danni. I premi ordinari sono +5 soldati (entro il limite di 50) oppure colpi pesanti per 8 secondi. Le casse distano 60 unità; i portali 70, con aiuti maggiori sotto 16 soldati.

Ogni quarta ondata può comprendere fino a 180 fanti e un gigante con salute individuale. Prima di un gruppo maggiore può comparire nella stessa corsia una cassa che offre un gigante alleato col mitraglione per 20 secondi: mai prima di 180 secondi e mai prima di 180 secondi dalla precedente raccolta. Se la cassa viene mancata, il tempo minimo decorre dalla sua comparsa. Si aspetta sempre la successiva orda maggiore idonea, senza accumulare casse gigante. Il giocatore deve distruggerla sparando: trasforma visivamente un membro della squadra, aggiunge fuoco rapido e conserva il tetto di 50 unità. Altre ondate possono mescolare fino a 90 fanti e un gigante; quantità e HP vengono ritarati dalla previsione dello scontro.

Ogni nemico che tocca la squadra elimina esattamente un alleato, anche se è un gigante. Il contatto consuma il nemico una sola volta e genera una perdita individuale visibile; può eliminare anche l’ultimo soldato, senza protezione del Director.

Il primo nemico che supera la squadra termina la corsa, anche se restano soldati alleati. Gli scontri fisici scambiano sempre un nemico per un soldato, senza rimuovere nemici che non hanno toccato la squadra. Lo scudo singolo nel HUD indica che il ponte è ancora difeso.

Le formazioni principali includono da uno a tre tiratori; i gruppi in avvicinamento ne hanno uno. Sparano da 10–58 unità di distanza, con intervalli iniziali sfalsati di 3,2–3,95 secondi e al massimo cinque proiettili ostili in volo. Ogni minuto di gioco attivo aumenta la frequenza di 0,25 rispetto alla base: ×1,25 al minuto 1, ×1,50 al minuto 2, ×2 al minuto 4. La pausa non conta e la nuova corsa riparte da ×1. Il limite dei colpi in volo può frenare la frequenza effettiva nelle orde dense. I colpi arancioni mirano una sola volta alla posizione della squadra e attraversano anche le corsie: spostarsi dopo lo sparo permette di schivarli. Ogni impatto costa un soldato. Il budget degli scontri tiene conto del fuoco nemico previsto.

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


In partita i contatori sono raccolti su due righe in alto a sinistra, senza pannello di sfondo: icona del casco e truppe, mirino ed eliminazioni, uno scudo difesa e tempo. Una leggera ombra mantiene leggibili icone e numeri sul mare. La riga audio delle impostazioni mantiene la larghezza completa anche durante la pausa. Nessun popup di portali, corsie, perdite, arma o tutorial copre il campo. I portali positivi usano il blu dei caschi (#1676ED); i costi in truppe sono rossi (#E24640), con numeri bianchi bordati e nome dell'arma quando serve. Le casse mostrano solo premio e contatore. Le modali pausa e risultato hanno meno testo; messaggi di errore e conferme degli acquisti in home restano disponibili.

## Raffica speciale e scelte di corsia

Le eliminazioni caricano una raffica: un punto per fante, 25 per gigante, capacità 100. A carica piena si attiva automaticamente quando nella propria corsia c’è un nemico, incursore atterrato o cassa ancora chiusa entro 65 unità davanti alla squadra. Durante le pause tra gli incontri conserva la carica. I colpi potenziati hanno nucleo dorato e una scia arancione più grande, mantenendo il proprio aspetto anche dopo la fine della raffica. Per cinque secondi l'intervallo tra salve scende al 55% del normale; i traccianti perforano almeno tre bersagli senza attenuazione e le granate hanno raggio e limite di vittime maggiori. Non si ricarica durante l'effetto. Pausa e reset congelano o azzerano correttamente carica e durata.

I portali dopo il primo sono associati a un incontro concreto: orda/lanciabombe, gigante/colpi pesanti, tiratori/perforanti. Offrono l'arma pagando 2–5 truppe nella corsia esposta, oppure +7 rinforzi (+10 con squadra ridotta) nell'altra. La corsia e il tipo associati determinano realmente il prossimo incontro associato; i nemici sono generati oltre il portale. Le scelte non danno vittorie garantite. Colpi pesanti e cecchino hanno efficacia aggiuntiva contro i giganti. Il budget HP non cresce in proporzione al DPS dell'arma acquistata, così il suo vantaggio non viene annullato.

## Pressione endless e incursioni

Il campione gaussiano di 180–600 secondi determina il primo picco di pressione, non la durata della corsa. Seguono altri picchi distanziati di 150 secondi con recuperi intermedi. Rimossi lo sbarramento finale, lo sbarramento contro squadre da 45–50 e la quota di nemici invulnerabili. Tutti i nemici ordinari possono essere eliminati prima del contatto; un giocatore può superare dieci minuti.

Le incursioni fissano una corsia, mostrano i cerchi rossi e danno 1,6 secondi di avviso prima della caduta sfalsata. Gli incursori non inseguono il cambio di corsia; dopo l'atterraggio possono essere colpiti. Schivarli evita danni e non consuma la difesa del ponte: sono assalti contro la squadra. La dimensione resta tra 30% e 50% dell'esercito, ma non rappresenta una perdita garantita. Durante il tutorial non arrivano incursioni.

## Verifica del ciclo

`npm test` include la sequenza completa, previsione degli scontri, ingressi su due corsie, protezione dei nemici sopraelevati, vulnerabilità dopo l'atterraggio, pausa/reset, economia e salvataggi. I test isolati del motore possono avviare `Game.start()` senza la regia; la home passa sempre `choreographed:true`.

`node scripts/encounter-sequence-check.mjs` prova l'apertura reale nel browser, cavalcavia, pausa, risultato e riavvio a 390×844 e 320×568. `scripts/player-agency-check.mjs` è un alias dello stesso controllo. `scripts/playables-check.mjs` verifica il contenitore YouTube simulato; `scripts/mobile-feedback-check.mjs` controlla portali e casse. Usano il server normale su 5174, configurabile con `GAME_URL`, e non il playtest con soldi infiniti.

`node --import tsx scripts/encounter-sequence-sim.ts` confronta tutte le sette armi su due semi per 240 s. `scripts/sequence-high-army-sim.ts` verifica quattro armi partendo già con 50 soldati e potenza livello 3 per 120 s. I report in `artifacts/` sono simulazioni locali di bot, non dati di utenti reali o garanzie di durata. I report precedenti sono storici.
