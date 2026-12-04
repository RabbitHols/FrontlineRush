# Frontline Rush — Endless

Gioca su **[GitHub Pages](https://rabbithols.github.io/FrontlineRush/)**. Ogni push su `main` esegue test, build e deploy tramite `.github/workflows/pages.yml`. La prima volta, in **Settings → Pages → Source** selezionare **GitHub Actions**.

`npm run build:pages` produce la versione pubblica in `dist/`, con base `/FrontlineRush/` e solo i tre file audio utilizzati. Non pubblica anteprime dei modelli, registrazioni archiviate o file locali di hosting.

Arcade 3D per browser, pensato per YouTube Playables. La squadra avanza automaticamente su un ponte infinito, attraversa portali e affronta ondate adattive di soldati in corsa e tiratori. L'obiettivo è il record di sopravvivenza. La precedente campagna a dieci missioni è stata sostituita dall'endless.

## Avvio e comandi

Node.js 22: `npm ci`, poi `npm run dev`. Aprire l'indirizzo indicato da Vite. Toccare una metà dello schermo, trascinare a destra/sinistra, premere i pulsanti ←/→ oppure usare frecce/A/D per cambiare corsia; Escape apre la pausa. Il movimento verticale resta disponibile con trascinamento o W/S/frecce su/giù. Movimento limitato a 3.8 unità avanti e 2.2 indietro, mentre il percorso avanza a 5.2 unità/s. Arretrare al massimo di 4.2 unità/s non può fermare la corsa. Lo sparo è automatico.

La squadra attiva ha un massimo di **50 soldati**, anche con ×2/×3 o potenziamenti permanenti. Le raffiche hanno 1–5 traccianti luminosi, con nucleo, scia additiva, lampi alla bocca dell’arma e scintille agli impatti. Il loro danno complessivo cresce con la squadra: l’ultima richiesta sostituisce la precedente regola di un proiettile per soldato. I rinforzi entrano dal basso a dimensione piena, corrono e raggiungono il proprio posto. I lampi e i traccianti partono dalle armi dei soldati già in formazione. Lo sparo si interrompe brevemente durante il cambio di corsia.

Ogni perdita fa lampeggiare, cadere e sparire il soldato colpito; la schermata finale aspetta le ultime animazioni. A 45–50 truppe il Director annuncia uno sbarramento: dopo 0.65 s arrivano 4–7 colpi guidati che mantengono pressione sulla squadra. Lo sbarramento non toglie truppe sotto 42 e non penalizza la stima delle schivate. È una pressione deliberata vicino al limite; i colpi dei normali tiratori restano schivabili.

## Difficoltà e fortuna

`src/director.ts` stima precisione, eliminazioni al secondo, distanza delle eliminazioni e danni da contatto/proiettili. Dimensiona le ondate intorno al numero di truppe e alterna costruzione, scontri ravvicinati, recupero e assalti elite. Alcune ondate mirano a lasciare 4–7 superstiti, ma l'esito dipende dalle collisioni e dai colpi effettivi. Le statistiche di base vengono fissate alla comparsa. In alcuni assalti il Director forza la sopravvivenza degli ultimi 4–12 fanti per provocare contatti e perdite reali, come scelta esplicita di bilanciamento. La pressione aumenta con il tempo, senza traguardo finale o sconfitte decretate da un timer.

Noi e i nemici occupiamo una delle due corsie, centrate a ±2.35. I nemici mantengono file e colonne con una velocità comune nella corsia assegnata. Per colpirli bisogna allinearsi alla loro corsia. Una nuova ondata aspetta la conclusione della precedente. Ogni 4–7 ondate circa una formazione è sostituita da un solo soldato gigante, lento, con barra della vita sopra la testa: vita e danno dipendono da potenza della squadra, tempo e prestazioni misurate.

Dopo un'ondata ravvicinata, elite o un gigante segue un recupero; un premio fortunato è garantito entro sei portali; il ×2 è riservato alle squadre sotto 20 soldati. Le sconfitte brevi alleggeriscono le prime due ondate del tentativo successivo. Formule, fonti pubbliche e limiti della taratura in [BALANCING.md](BALANCING.md).

## Power-up da sbloccare e difesa delle corsie

Muri e sbarre non vengono più generati. Al loro posto compaiono casse da 50 HP: sparare fa scendere il numero visibile fino a zero, poi bisogna attraversarle nella loro corsia per raccogliere il premio. Le casse ancora chiuse non provocano danni. I premi ordinari sono +5 soldati (entro il limite di 50) oppure colpi pesanti per 8 secondi. Le casse distano 60 unità; i portali 42, con rinforzi ordinari più piccoli e aiuti maggiori sotto 16 soldati.

Ogni quarta ondata può comprendere fino a 180 fanti e un gigante con salute individuale. Prima di un gruppo maggiore può comparire nella stessa corsia una cassa che offre un gigante alleato col mitraglione per 20 secondi: mai prima di 180 secondi e mai prima di 180 secondi dalla precedente raccolta. Se la cassa viene mancata, il tempo minimo decorre dalla sua comparsa. Si aspetta sempre la successiva orda maggiore idonea, senza accumulare casse gigante. Il giocatore deve sbloccarla e raccoglierla: trasforma visivamente un membro della squadra, aggiunge fuoco rapido e conserva il tetto di 50 unità. Altre ondate possono mescolare fino a 90 fanti e un gigante; quantità e HP vengono ritarati dalla previsione dello scontro.

Ogni nemico che tocca la squadra elimina esattamente un alleato, anche se è un gigante. Il contatto consuma il nemico una sola volta e genera una perdita individuale visibile; può eliminare anche l’ultimo soldato, senza protezione del Director.

Un nemico lasciato passare nell’altra corsia termina la partita quando supera la squadra di un’unità di distanza. La riserva di sopravvivenza non protegge da questo errore: occorre difendere entrambe le corsie anche nelle prime fasi.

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

## Durata delle corse

Il Director estrae una durata obiettivo tra 3 e 10 minuti da una miscela di gaussiane: 98% dalla componente stretta intorno a 5:30 (σ 30 s), 2% da una componente ampia che rende possibili gli estremi. La media complessiva è circa 5:30; su 50.000 campioni il 67,2% cade fra 5 e 6 minuti e il 94,3% fra 4:30 e 6:30. Nemici, aiuti dei portali e riserva di sopravvivenza seguono il tempo relativo alla durata estratta. Uno sbarramento visibile chiude la corsa nella finestra finale. I contatti e i nemici che superano la squadra possono terminare la corsa anche prima dei tre minuti; la pausa non consuma il tempo. Dettagli matematici e limiti della verifica in `BALANCING.md`.

Le proposte iniziali degli assalti usano 2,4–3,8 volte più unità (24–180 nemici), poi la previsione ridimensiona HP e quantità quando necessario, con vita individuale ridotta e file fitte che si ricompongono fluidamente. Fuori dalle finestre di recupero, una formazione si rinnova dopo 0,35 secondi. Ogni secondo portale successivo al primo sospende nuovi gruppi negli ultimi 12 metri e per 2,2 secondi dopo il passaggio: chi è già in campo termina la corsa senza sparire. Anche il fuoco di pressione si interrompe durante il recupero, salvo il finale. I giganti possono arrivare da soli oppure accompagnati dalla fanteria.

## Portali con compromessi

Dopo il portale introduttivo, due offerte ordinarie su tre propongono rinforzi contro un potenziamento dell’arma da 20 secondi. I portali fortunati e il finale mantengono le proprie regole. Il costo dell’arma è fissato quando compare il portale: `clamp(round(soldati × 0.12),3,7)` soldati, rimossi individualmente anche se il costo intacca la riserva del Director. Deve restare almeno un soldato: se il costo non è pagabile, non vengono concessi effetti né sottratte truppe.

- **Perforanti:** un tracciante colpisce fino a tre nemici distinti nella stessa corsia, con danno 100% / 75% / 56.25%. I muri fermano i colpi e un gigante viene colpito una sola volta da ogni proiettile. Scia allungata.
- **Colpi pesanti:** danno doppio per ogni tracciante, utile contro i giganti; proiettile più grande.
- **Rinforzi:** più soldati, fino al massimo di 50. Non cancellano il potenziamento attivo.

Un nuovo potenziamento sostituisce quello precedente; acquistare lo stesso riporta il timer a 20 secondi, senza sommare danni o durata. La pausa congela il timer. Il bonus non viene salvato tra corse. Il costo e l’effetto compaiono sui portali e sulle due schede toccabili prima della scelta; il timer dell’arma resta visibile durante l’effetto. Le nuove scritte sono tradotte in tutte le dieci lingue. I proiettili già sparati conservano l’effetto con cui sono partiti.

Le armi 3D provengono dal Kenney Blaster Kit 2.1 (CC0): blaster-a base, blaster-e perforante e blaster-g pesante. Il modello cambia con i bonus dei portali e torna alla base alla scadenza. Texture convertite in colori dei vertici per mantenere le istanze GPU; fonti e licenza in `resources/kenney-blaster-kit`.

L’armeria pre-run permette di selezionare il blaster gratuito, il perforante (60 monete) o il pesante (80 monete). Il costo viene scalato all’avvio, una sola volta; l’arma dura per quella corsa e va ricomprata nella successiva. I portali sovrascrivono temporaneamente l’arma per 20 secondi, poi ripristinano quella acquistata. Selezione e possesso non vengono salvati; il saldo viene salvato all’avvio. Test: `src/run-weapons.test.ts` e `scripts/armory-check.mjs`.

L’armeria comprende anche mitragliatore (35), pompa (45) e cecchino (65). Il mitragliatore spara ogni 0,11 s con gittata 20; il pompa ogni 0,44 s con tre pallini divergenti, danno totale 2,8× e gittata 14; il cecchino ogni 0,66 s, danno 5× e gittata 55. Sono armi per una sola run.

Economia: ogni eliminazione vale 1 punto combattimento, i giganti 5. Con tempo attivo t e punti p, la ricompensa è floor(0,28t + 0,22t × p / max(1, p + 0,8t)). Il massimo asintotico è 30 monete/minuto: più eliminazioni migliorano il premio con rendimenti decrescenti. I potenziamenti permanenti costano ceil(90 × 1,5^livello), con il limite di esponente già previsto. Saldi precedenti conservati. Validazione: `scripts/economy-check.ts` esegue 18 run deterministiche; `src/economy.test.ts` verifica limiti, addebiti e comportamento dei proiettili.

Lanciabombe (90 monete/run, Kenney blaster-l): da 1 a 5 granate per salva (`ceil(truppe/10)`), cadenza delle salve 1,1 s. I lanci sono separati da 0,12–0,165 s, con archi da 0,64 a 0,78 s e mira aggiornata a ogni lancio. Il danno della salva è diviso tra le granate e applicato una sola volta per formazione entro raggio 3, con attenuazione. Ogni impatto elimina al massimo `max(4,ceil(truppe/4))` fanti e lancia solo quel gruppo di vittime. Non moltiplica più il danno per ogni corpo nel raggio. I nemici eliminati volano oltre il bordo e cadono; i sopravvissuti, inclusi i giganti, conservano gli HP residui. Effetti e traiettorie rispettano la pausa e vengono puliti al reset. Test: `src/grenades.test.ts`, `scripts/grenade-check.mjs`.

La fanteria nemica ha ora una salute condivisa per formazione: i danni riducono la forza del gruppo e rimuovono i soldati dalla prima fila, anche per colpi/esplosioni nelle retrovie. I superstiti convergono dolcemente verso le posizioni libere. La scala è fissa a 0,8, uguale agli alleati; cinque colonne con passo 0,68 e file distanti 0,75. La quantità aumenta la profondità, senza rimpicciolire i modelli. I giganti mantengono la salute individuale.

Entrambe le squadre occupano al massimo cinque posti per fila. Le file anteriori vengono riempite prima di aprirne una nuova; l’ultima conserva gli eventuali soldati rimanenti. Il riordino nemico preferisce chi si trova dietro nella stessa colonna, senza far slittare lateralmente tutte le file. Rimossa l’ondulazione laterale. Le morti nemiche usano la stessa caduta individuale degli alleati con lampo rosso; i lanci delle esplosioni restano indipendenti e assumono la tinta rossa.

Camera di gioco arretrata e più bassa, inclinata di circa 23–25° verso il ponte. Arretra progressivamente con la profondità della formazione per inquadrare fino a 50 alleati; il trascinamento avanti/indietro usa la geometria della camera corrente. La strada usa una superficie suddivisa e segmenti corti del ponte per evitare artefatti di profondità alle angolazioni basse. Verifica: `scripts/camera-check.mjs`, viewport mobile e desktop, 12/50 soldati.

Il mare si estende oltre la distanza visibile e sfuma completamente nella foschia tra 55 e 115 unità dalla camera: il bordo della superficie non appare nella nuova inquadratura bassa.

Anche i traccianti normali hanno partenze sfalsate: proiettile e lampo compaiono solo quando il rispettivo soldato spara; colpi ancora in attesa vengono annullati se il soldato cade o cambia corsia. L’audio resta un evento di sparo e un suono di esplosione per salva, con gli stessi file e limiti di sovrapposizione. La pausa congela anche le partenze programmate.

Verifica della revisione: 74 test, build Pages, `scripts/staggered-fire-check.mjs` per traiettorie e vittime separate, `scripts/growth-check.ts` per confrontare 12 corse riproducibili di 180 secondi con arma base e lanciabombe. Sono simulazioni, non dati di giocatori umani.

## Spawn dinamico rispetto alla durata

Prima di ogni orda, `spawn-forecast.ts` legge soldati presenti e ancora in arrivo, arma della corsa, bonus attivi e scadenza, perdite recenti e durata estratta. Stima i rinforzi e le armi dei portali raggiungibili prima del contatto nella corsia dell’attacco; per le casse considera HP da abbattere, tempo di apertura e raccolta. I bonus futuri hanno un peso parziale, perché il giocatore può mancarli o scegliere un’altra corsia.

`encounter-budget.ts` usa questa previsione per stabilire quantità, HP, tiratori e velocità della nuova orda. Alla previsione dello spawn si aggiunge la resistenza forzata descritta sotto, che interviene durante i colpi. Le granate hanno ora gittata 36: il limite di vittime per esplosione, il tempo di volo e il riordino della folla limitano anche quanti nemici è sensato generare. I contatti restano sempre uno a uno, fino all’ultimo soldato.

Verifica: 82 test, build Pages, 50.000 campioni della distribuzione e 14 corse complete su due semi con tutte le sette armi. In queste corse il bot che difende le corsie e cerca i rinforzi termina tra 8,6 secondi prima e 0,1 secondi dopo il tempo estratto. Non è una garanzia per giocatori umani: urti ed errori di corsia possono anticipare la sconfitta. Riproduzione: `node --import tsx scripts/run-duration-check.ts artifacts/dynamic-spawn-duration.json 2 all`.

## Oscillazioni e resistenza forzata

Dopo i primi 22 secondi, durante alcune fasi di pressione, una formazione riceve una quota di contatti: circa il 25% della squadra, da 4 a 12 nemici, lasciando un margine di almeno 12 alleati. Il danno alla salute condivisa può eliminare il resto dell’orda ma non gli ultimi nemici della quota. Sono quindi temporaneamente protetti dai colpi fino al contatto: è un intervento deliberato del Director, non un aumento casuale degli HP. Ogni contatto consuma un nemico e un alleato, con animazioni individuali.

La quota si riduce se la squadra si indebolisce, termina nel finale e non viene assegnata a squadre sotto 18 soldati. Dopo l’assegnazione devono passare almeno 28–36 secondi prima di una nuova occasione idonea. Durante lo scontro protetto viene sospeso lo sbarramento aggiuntivo; i tiratori ordinari sono nelle retrovie. I bonus restano da raccogliere: il recupero non aggiunge soldati invisibili.

I traccianti attraversano il ponte fino a 160 unità percorse. La gittata dell’arma regola il danno, non più la scomparsa: oltre la gittata efficace, danno `max(0.2, (gittata/distanza)²)` del valore normale. Rimangono quindi capaci di colpire avversari lontani. Le granate conservano arco ed esplosione.

Verifica: 86 test, build Pages, controllo browser del menu lingua e 14 simulazioni con tutte le armi. Nei semi provati: 8–22 cicli di calo e recupero di almeno sei soldati, 177–377 perdite totali reali e scarto massimo dalla durata obiettivo di circa 9 secondi. Dati locali in `artifacts/scripted-rhythm-duration.json`; le simulazioni non sono una garanzia per errori di corsia o urti non previsti di giocatori umani.

## Incursioni dal cielo

A intervalli casuali, una piccola formazione rossa cade vicino alla squadra, atterra e la raggiunge: ogni nemico consuma un alleato, con animazioni individuali. Il Director estrae una quota fra il 30% e il 50% dei soldati presenti all'inizio dell'incursione. La attiva solo con almeno 20 alleati, senza altre minacce o bonus imminenti, e mai negli ultimi 45 secondi prima del tempo obiettivo. Dopo l'impatto lascia tre secondi di recupero.

Questi assalitori sono deliberatamente protetti dagli spari e seguono la corsia del giocatore per garantire la quota prevista senza eliminare la squadra. Il tempo estratto dalla curva resta invariato; le altre cause di sconfitta conservano le proprie regole. Verifica: 90 test, build Pages e 14 simulazioni con sette armi, 69 incursioni non letali tutte entro il 30–50%, scarto massimo dalla durata obiettivo di 7,9 secondi. Controllo visivo locale: `scripts/sky-raid-check.mjs`.
