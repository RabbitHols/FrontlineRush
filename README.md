# Frontline Rush — Ondate

Gioca su **[GitHub Pages](https://rabbithols.github.io/FrontlineRush/)**. Ogni push su `main` esegue test, build e deploy tramite `.github/workflows/pages.yml`. La prima volta, in **Settings → Pages → Source** selezionare **GitHub Actions**.

`npm run build:pages` produce la versione pubblica in `dist/`, con base `/FrontlineRush/` e solo i tre file audio utilizzati. Non pubblica anteprime dei modelli, registrazioni archiviate o file locali di hosting.

Arcade 3D per browser, pensato per YouTube Playables. La squadra avanza automaticamente su un ponte infinito, attraversa portali e affronta ondate adattive di soldati in corsa e tiratori. L'obiettivo è superare più round possibili, scegliendo un acquisto tra un round e l'altro. La versione locale corrente sostituisce il flusso endless continuo con round senza un limite finale.

## Avvio e comandi

Node.js 22: `npm ci`, poi `npm run dev`. Aprire l'indirizzo indicato da Vite. Toccare una metà dello schermo, trascinare a destra/sinistra, premere i pulsanti ←/→ oppure usare frecce/A/D per cambiare corsia; Escape apre la pausa. Il movimento verticale resta disponibile con trascinamento o W/S/frecce su/giù. Movimento limitato a 3.8 unità avanti e 2.2 indietro, mentre il percorso avanza a 5.2 unità/s. Arretrare al massimo di 4.2 unità/s non può fermare la corsa. Lo sparo è automatico.

La squadra arriva a **999 soldati**, con un massimo di **96 unità visibili**. Le raffiche hanno 1–12 colpi con una piccola ogiva metallica, scia sottile dorata, lampo breve alla bocca dell’arma e impatto con poco fumo. Le raffiche alternano tiratori lungo l’arco frontale in ordine variabile, con intervalli irregolari e piccole variazioni delle scie; numero di colpi e danno totale per salva restano quelli previsti dall’arma. I proiettili ostili sono arancioni; le granate hanno un corpo metallico verde e seguono un arco. Il loro danno complessivo cresce con la squadra: l’ultima richiesta sostituisce la precedente regola di un proiettile per soldato. I rinforzi entrano dal basso a dimensione piena, corrono e raggiungono il proprio posto. I lampi e i traccianti partono dalle armi dei soldati già in formazione. Lo sparo si interrompe brevemente durante il cambio di corsia.

Ogni perdita fa lampeggiare, cadere e sparire il soldato colpito; la schermata finale aspetta le ultime animazioni. Il limite logico è 999; il numero di modelli visibili non riduce il conteggio della squadra.

## Round e acquisti — versione locale corrente

La home avvia `rounds:true`. Ogni round contiene 5–8 gruppi (`roundSpec` in `src/rounds.ts`); composizione, numero, HP, tiratori e velocità dei gruppi sono decisi da `src/round-director.ts` (vedi «Regia dei nemici»). Dal terzo round compare un ingresso dal cavalcavia; ogni round finisce con l'orda dietro la barricata (vedi «Orda, numeri e corridoio»). Le folle nemiche aspettano in ranghi compatti e si deformano vicino allo scontro: fino a 300 unità per gruppo e 1.200 per l'orda, alla stessa scala della fanteria alleata. I piccoli gruppi alleati mantengono un arco; le folle più grandi allargano il fronte quando si avvicinano a nemici o ostacoli, con una coda rastremata. I rinforzi alimentano la squadra in due file dal retro, evidenziate da scie azzurre. La separazione fisica include i muri e il bordo del ponte.

**Apertura.** Dopo circa 3 secondi la squadra attraversa un portale ×3 sulla corsia in cui si trova (+6 sull'altra): 12 soldati diventano 36. Il primo gruppo parte solo dopo il portale ed è una folla numerosa e debole da spazzare via: il primo scontro avviene entro 10 secondi.

**Tre cuori.** Ogni gruppo che supera la squadra costa un cuore (icone in alto a sinistra, lampo rosso ai bordi e vibrazione dove supportata): l'intero gruppo corre oltre e sparisce, senza altri danni e senza catene di perdite. Dopo un cuore perso il gruppo successivo è più calmo e arriva nella corsia del giocatore. Solo all'ultimo cuore parte la sequenza di sconfitta: fino a dieci membri del gruppo avanzano dietro la squadra, si voltano e sparano; la raffica dura meno di un secondo indipendentemente dal numero di soldati e dal frame rate, per un totale sotto i 2 secondi prima del risultato. Le protezioni non annullano una sconfitta già causata dal superamento. Il contatto normale continua a scambiare un soldato per un nemico.

**Rinforzi di emergenza.** Una volta per corsa, al primo cuore perso o quando la squadra scende al 30% del suo massimo (almeno 4), arrivano 10 soldati dal basso, con un lampo blu.

La temporizzazione adatta gli intervalli usando perdite recenti e nemici vicini, anticipa i gruppi dopo eliminazioni rapide e rinvia i rinforzi quando c'è già un gruppo a distanza di contatto. Non modifica gli HP di nemici vivi e non annulla i potenziamenti acquistati. La precedente gaussiana non governa la resistenza dei round e non impone una durata di sopravvivenza.

## Orda, numeri e corridoio

Meccaniche del genere «folla contro folla», con numeri nell'ordine delle centinaia:

- **Folle dense.** I gruppi ordinari hanno 4 unità per nemico standard, le orde finali 12, con lo stesso budget di vita, quindi ogni colpo elimina qualcuno. Monete e carica della raffica restano per «nemico standard» (4 unità ordinarie oppure 12 dell’orda = 1 moneta); il contatore ELIMINATI conta le unità. Il contatto è uno scambio 1 a 1: ogni nemico che raggiunge la squadra porta via un soldato.
- **Orda finale.** Da 360 soldati nel primo round fino a un massimo di 1.200, tre volte il numero precedente, sempre alla stessa scala dei nostri soldati. L'ultimo gruppo di ogni round è un'orda ferma dietro una barricata (traversa arancione bassa con punte bianche) con un numero dipinto sopra: la sua resistenza ×10. Sparando alla barricata il numero scende; a zero l'orda carica. La resistenza della barriera punta a una rottura a circa 12 unità, con la salute dell'orda ricalibrata sul minor tempo per sparare. Se la squadra si avvicina a meno di 3 unità senza abbatterla, l'orda la sfonda da sola, già vicina. Nei round pari un gigante aspetta in fondo all'orda, visibile fin dall'inizio dell'avvicinamento.
- **Corridoio «+1».** Nell'altra corsia una fila di blocchi blu «+1» (+2 sotto i 20 soldati) dà truppe a chi ci passa. Il dilemma: raccogliere ancora o spostarsi per abbattere la barricata da lontano.
- **Container e carro armato.** Dal round 2, in fondo al corridoio c'è un container Quaternius con un contatore di colpi (20 + 4 per round, massimo 60: un proiettile = −1, un'esplosione −6). Nei round dispari porta un carro armato alleato: per 15 s segue la squadra e spara proiettili perforanti (4 bersagli). Nei round pari dà rinforzi.
- **Portali che crescono.** Al portale di metà round un lato è un +10 sicuro, l'altro è dorato: parte da +1 e sale di 1 ogni 4 proiettili che assorbe, fino a +99. I colpi sul portale non vanno ai nemici dietro.
- **Squadra in centinaia.** Il limite è 999 soldati; i potenziamenti permanenti arrivano a 60 iniziali. Al massimo 96 soldati sono disegnati e simulati come unità: il numero nell'HUD è quello reale e, sopra i 96, ogni caduto viene sostituito da un rinforzo che arriva da dietro. Le raffiche passano da 5 a 12 proiettili per le squadre grandi, con danno sempre proporzionale ai soldati.
- **Niente sangue.** Le morti lampeggiano in bianco-giallo (nemici) o azzurro (squadra); le scintille delle uccisioni sono gialle.

**Separazione dei personaggi.** La distanza fisica minima è legata alla dimensione del modello, non al numero di soldati. I gruppi piccoli sono circolari; quelli grandi mantengono estremità arrotondate e si allungano senza comprimere i modelli. Anche i rinforzi partecipano ai contatti e percorrono passi brevi sui frame lenti. Le posizioni vengono assegnate minimizzando gli spostamenti per evitare incroci durante il ricompattamento; anche ondate diverse nella stessa corsia si separano. I contatti operano sul piano del terreno.

In modalità round, il fronte nemico si ferma contro la corsia difesa: i ranghi posteriori riempiono gradualmente i vuoti. L'origine della formazione non attraversa la squadra mentre perde soldati. Ogni contatto continua a costare un soldato; i gruppi nell'altra corsia possono ancora passare e togliere cuori.

**Prestazioni.** I 120 nemici più vicini usano il modello animato completo (circa 7.000 triangoli); il resto dell'orda usa figure da 276 triangoli con elmetto, volto, giacca, gambe e arma. I colori sono coerenti con il modello vicino e le gambe si muovono sulla GPU: tutta questa parte dell'orda richiede una sola chiamata di disegno. Le eliminazioni di massa mantengono al massimo 64 animazioni di caduta nemiche e 48 corpi lanciati dalle esplosioni; le uccisioni e le ricompense vengono comunque conteggiate tutte. Scintille, blocchi «+1» e facce dei blocchi sono istanze GPU riusate: nessuna mesh viene creata per scintilla. Il riordino delle file nelle folle dense è O(n log n) invece del confronto tra tutte le coppie. Le etichette di barricate e portali dorati vengono ridisegnate solo quando il numero cambia, senza ricostruire i portali. I modelli Quaternius (container, carro) sono caricati una volta e istanziati; se non si caricano, il gioco usa forme semplici.

La camera usa una prospettiva compressa (altezza 48, distanza 52, sguardo iniziale a 8 unità avanti, FOV verticale 0,34 su telefono; costanti `CAMERA` in `src/world.ts`). Non arretra quando cresce l'esercito: inclina lo sguardo verso le ultime file per contenerle. I gruppi mobili entrano da 50 unità, oltre l'inquadratura, per ridurre l'attesa iniziale. Elmetti nei colori della squadra e ombre a terra rendono leggibili i gruppi; i potenziamenti producono un anello azzurro.

## Munizioni e rifornimenti

La squadra parte con 90 munizioni condivise, fino a un massimo di 120. Il consumo avviene per salva: 1 per fucile base, perforanti, pesanti e mitragliatore; 2 per pompa, 3 per cecchino e 5 per lanciabombe. Carro e gigante consumano 1 per colpo. Reclutare non aumenta il consumo per salva. A zero non partono nuovi colpi; quelli già sparati o impegnati nella salva completano la traiettoria.

Le casse verdi con il simbolo dei proiettili aggiungono 60 munizioni attraversandole nella loro corsia. Nelle corse rifornite compaiono circa ogni 7–8 secondi, evitando muri, barricate e altri oggetti; la prima cassa di un round è più vicina e sulla corsia corrente quando libera. Le casse non vanno distrutte e non bloccano l’apertura del negozio. Il contatore diventa arancione a 20 e rosso a zero; raccogliere una cassa riattiva il fuoco.

Una probabilità di **1/3 per intera partita**, estratta una sola volta con casualità indipendente dai nemici, elimina tutti i rifornimenti di quella corsa. La scelta persiste tra i round. Le munizioni iniziali finiscono normalmente sparando: nessun azzeramento artificiale né ricarica automatica nei negozi o cambiando arma.

Verifica: `node --import tsx scripts/ammo-balance.ts` simula sei corse fino a 150 secondi con un bot che raccoglie le casse. `node scripts/ammo-check.mjs` controlla nel browser casse, HUD mobile, esaurimento, raccolta e assenza di rifornimenti per l’intera partita (`GAME_URL` / `PLAYWRIGHT_CHROMIUM_EXECUTABLE` come negli altri controlli).

## Regia dei nemici (round)

`src/round-director.ts` sostituisce la curva fissa `1,15 × (1 + 0,19·(n−1))` con un budget per gruppo: **danno di riferimento × secondi utili prima del contatto × quota da coprire × sfida adattiva**. Ogni regola segue un risultato pubblicato:

- **Canale del flow** (Csikszentmihalyi; Chen, *Flow in Games*, CACM 2007): la resistenza di un gruppo dipende da quanto la squadra può distruggere prima del contatto, calcolato con le fasce di danno di `projectiles.ts` e la velocità di avvicinamento.
- **Salita, picco, respiro** (Booth, *The AI Systems of Left 4 Dead*, GDC 2009): dentro ogni round la tensione sale fino all'ultimo gruppo, con una pausa dopo il portale di metà round.
- **Dente di sega** (Linehan et al., *Learning curves*, CHI PLAY 2014): ogni round riparte sotto il picco del precedente; il fattore di richiesta parte da 0,8 e cresce di 0,06 per round fino a 2,2 (round 21).
- **Interventi nascosti e limitati** (Hunicke, *The case for dynamic difficulty adjustment in games*, ACE 2005): non si modificano mai i nemici vivi; si regolano solo i gruppi futuri.
- **Adattamento asimmetrico** (Xue et al., *Dynamic Difficulty Adjustment for Maximized Engagement in Digital Games*, WWW 2017; Lomas et al., *Optimizing challenge in an educational game using large-scale design experiments*, CHI 2013, dove i giocatori restavano più a lungo con sfide più facili): un cuore perso riduce la sfida del 25%, i contatti fino al 12%; una vittoria netta la alza dell'1,5–4%. Limiti 0,6–2,2; si parte da 0,9 e più in basso dopo sconfitte rapide consecutive (`lossStreak`).

Il riferimento esclude gli acquisti della corsa (Potenza, armi): il segnale di prestazione viene diviso per il loro moltiplicatore, quindi un acquisto non viene mai «ripreso» dall'adattamento. Il budget segue invece la crescita attesa dell'economia (+6% per round), così chi salta il negozio resta lentamente indietro. La dimensione della squadra entra come soldati^0,95 × 36^0,05: le squadre piccole ricevono gruppi un po' più leggeri e reclutare resta vantaggioso, senza che squadre da centinaia di soldati superino ogni orda. Con la radice quadrata usata prima, una squadra da 999 era 2,7 volte più forte del riferimento.

Composizione: folla dimostrativa in apertura, orde numerose e deboli, file standard, gruppi di tiratori (meno HP, più fuoco da schivare), cavalcavia dal round 3, tenaglia su due corsie dal round 2 e orda dietro la barricata come finale di ogni round (con il gigante nei round pari). Le corsie si alternano (70%), mai più di due volte di fila la stessa.

`node --import tsx scripts/round-director-sim.ts [cartella-src] [partite]` gioca la modalità round con tre bot (esperto, ragazzo, principiante: tempo di reazione e probabilità di errore di corsia). I bot non schivano i colpi: i numeri indicano tendenze, non sostituiscono il playtest. Risultati (mediane; partite lunghe al massimo 15 minuti):

| Bot | Vecchia regia (30 partite) | Regia adattiva (30 partite) | Orda e numeri attuali (12 partite) |
|---|---|---|---|
| Esperto | 0:19, round 2 | 5:58 | 15:00, round 36: sopravvive sempre |
| Ragazzo | 0:17, round 1 | 5:26 | 11:21, round 28 (10° pct 3:35) |
| Principiante | 0:11, round 1 | 2:18 (4/30 sotto il minuto) | 4:37, round 12 (2/12 sotto il minuto) |

Con orda e numeri attuali le squadre arrivano a 70–80 soldati entro il primo minuto e i bot migliori raggiungono il limite di 999. Il bot esperto (reazione 0,2 s, 3% di errori) sopravvive ai 15 minuti: l'adattamento riduce la sfida dopo ogni cuore perso. Vanno verificati con giocatori reali soprattutto la durata del profilo «ragazzo» e il ritmo di crescita (portale dorato fino a +99, corridoio, negozio).

Con la vecchia regia anche il bot che sceglie sempre la corsia giusta perdeva 1–3 soldati per gruppo per contatto e finiva in una spirale (meno soldati, meno danno) entro 20 secondi.

A campo liberato, dopo i colpi ostili e i premi ancora in transito, si apre il negozio: il tempo di gioco si ferma. Tre offerte grandi, con un acquisto che avvia subito il round seguente oppure un pulsante per risparmiare. Rinforzi (+6, poi +3 per ogni round), protezione vicino al cap (blocca 3 proiettili, non i contatti), +15% del danno base, oppure arma per il resto della corsa. Le armi del negozio sono alternative, non si sommano; acquistandone una si sostituisce quella attuale. Le monete della corsa sono separate dal portafoglio permanente e ripartono da zero, insieme a danno e protezioni. I premi permanenti di fine partita rimangono separati.

I portali intermedi offrono rinforzi senza aprire un secondo negozio. Le casse contano i colpi (50, un proiettile = −1) e si rompono a zero. Il gigante alleato rimane disponibile non prima di 180 secondi e con almeno 180 secondi tra le opportunità. La raffica si attiva automaticamente. In modalità round si spara solo quando nella corsia c'è un nemico colpibile, una cassa, una barricata o un portale dorato.

I tiratori mirano alla posizione della squadra al momento dello sparo; cambiare corsia consente di schivare. La frequenza cresce di 0,25 della base per ogni minuto attivo, con massimo cinque colpi ostili contemporanei. Le pause e gli acquisti non contano.

## Risorse e audio

Soldati cartoon di [Quaternius Toon Shooter Game Kit](https://quaternius.com/packs/toonshootergamekit.html), gratuiti CC0, con uniformi blu/rosse e sette armi. Corsa, sparo, corsa con sparo e caduta usano le animazioni scheletriche originali. Le squadre leggono le pose da un atlante condiviso sulla GPU; i giganti usano gli stessi GLB animati. Il tempo segue le pause del gioco. Ogni variante della folla usa una geometria condivisa tra i soldati, senza un LOD ridotto; conteggi in `public/assets/soldiers/manifest.json`, provenienza e ricostruzione in [README degli asset](public/assets/soldiers/README.md). I soldati precedenti sono conservati in `resources/quaternius-toon-shooter/previous-soldiers`.

Le isole originali includono palme, scogli, faro e avamposto. Il mare usa uno shader con onde incrociate, normali animate, riflessi del cielo e del sole, acqua turchese e schiuma presso le isole; la costa cambia palette ogni minuto. Squadre e proiettili usano istanze GPU: ogni entità simulata in portata viene renderizzata. I tiratori mantengono il proprio anello giallo di preavviso; il tetto di gameplay della squadra è 50.

Gli effetti di sparo usano quattro texture CC0 del Kenney Particle Pack, con istanze GPU e limiti per lampi, impatti e fumo. [Fonti, licenza e riferimenti visivi](public/assets/combat/README.md).

L’audio attivo usa lo sparo CC0 di rubberduck, il colpo CC0 di Kenney e `power-upp.mp3` fornito dall’utente. La musica casinò e gli avvisi sono sintetizzati in modo procedurale. [Provenienza audio](public/audio/README.md). Pause e silenziamento fermano le sorgenti; spari e perdite simultanee sono limitati per evitare sovrapposizioni.

`npm run assets` rigenera i GLB e prepara l'audio già scaricato, senza richieste di rete. Richiede Python 3, NumPy e FFmpeg. Fonti e hash audio in `resources/audio-originals/sources.json`. Con il server attivo, `/models.html` mostra i soldati e le loro animazioni.

## Salvataggi

Formato v3: monete, potenziamenti, record tempo/ondata/eliminazioni, numero di corse, sconfitte brevi e profilo adattivo. I salvataggi v1/v2 migrano conservando monete, acquisti e record delle eliminazioni. I vecchi livelli completati non sono più usati. La chiave localStorage resta `frontline-rush-v1` per ritrovare i dati esistenti.

La fine della corsa o il ritorno volontario alla base incassa una sola volta le ricompense e aggiorna i record. Ricaricando la pagina si ricomincia la corsa: non si salva la posizione in corso. Nel contenitore YouTube si usano esclusivamente `loadData`/`saveData`; fuori da YouTube si usa localStorage. Le scritture aspettano il caricamento e sono serializzate.

L'SDK controlla pausa, ripresa e audio: il rendering si ferma, i comandi diventano inerti e una pausa manuale rimane tale al ritorno. L'integrazione reale richiede ancora la Playables Test Suite e prove su dispositivi fisici.

## Verifiche

- `npm test`: migrazione, portali, simulazione endless di sei minuti, limiti di memoria, corsa continua, proiettili schivabili, pausa, manovra, premi unici, fortuna limitata e adattamento delle metriche.
- `npm run build`: TypeScript e build Vite.
- `node --import tsx scripts/round-director-sim.ts`: tre bot sulla modalità round (vedi «Regia dei nemici»); accetta una cartella `src` alternativa per confrontare versioni.
- `node scripts/hearts-opening-check.mjs`: portale ×3, primo scontro, cuori nell'HUD e rinforzi di emergenza su viewport da telefono. Avanza la logica dalla pagina, quindi funziona anche dove WebGL headless disegna pochi fotogrammi al secondo. Schermate `artifacts/opening-*.png` e `heart-lost-rescue.png`.
- `npm run balance`: 120 corse con 40 semi riproducibili e tre strategie, fino a 610 secondi; dati in `artifacts/endless-balance.json`.
- Con il server attivo: `node scripts/endless-check.mjs`, verifica migrazione, folla, tiratori e proiettili, danni, tastiera/touch emulato, pausa, record e persistenza. Schermate `artifacts/endless-*.png`.
- `node scripts/playables-check.mjs`: host YouTube simulato, caricamento fallito/riprovato, pause, audio, salvataggi cloud e blocco di localStorage.
- `node scripts/crowd-ocean-check.mjs`: 50 truppe, sette perdite individuali, inquadratura mobile arretrando, attesa dell’ultima morte prima dei risultati, audio secco e shader senza errori. Schermate `artifacts/crowd-*.png`.
- `node scripts/formation-combat-check.mjs`: ingresso dei rinforzi, raffiche di cinque traccianti con 50 soldati, formazione avversaria completa, gigante singolo, barra a 100%/75% e rimozione alla morte. Schermate `reinforcements-arriving.png`, `volley-50.png`, `enemy-formation.png`, `giant-*.png`.
- `node scripts/shoot-powerup-check.mjs`: orda mista da 181 nemici, contatore 50→42, raccolta, gigante alleato temporaneo e sconfitta per nemici lasciati passare. Il vecchio controllo `lane-obstacle-check.mjs` riguarda ostacoli non più generati.
- `node scripts/larger-horde-check.mjs`: orde reali da 360 e 1.200 unità, stessa scala degli alleati, conteggi del rendering entro l’orizzonte; schermate in `artifacts/larger-horde/`. Usa le stesse variabili di server/browser del controllo seguente.
- `node scripts/crowd-render-check.mjs`: 80 alleati e 200 nemici, distanza tra i modelli, numero di istanze, profondità e inquadrature 12/36/80 su viewport 390×844; `GAME_URL` seleziona il server (predefinito `http://127.0.0.1:5181`), `PLAYWRIGHT_CHROMIUM_EXECUTABLE` il browser. Schermate in `artifacts/crowd-render/`.
- `node scripts/circular-formation-check.mjs`: squadre da 12/36/50 soldati su telefono, limiti dell’inquadratura, cambio corsia, rinforzi e ricompattamento; schermate in `artifacts/circular-formation/`.
- `node scripts/projectile-effects-check.mjs`: texture degli spari, colpi in attesa, orientamento, armi speciali, pausa, limiti degli effetti e reset; accetta `GAME_URL`.
- `node scripts/toon-assets-check.mjs`: otto GLB, pesi scheletrici e confronto numerico tra atlante GPU e animazioni native di Babylon.
- `node scripts/reference-experience-check.mjs`: apertura, 96 alleati e orda, rinforzi e viewport desktop; verifica shader LOD, scala e pausa. Usa `GAME_URL` (predefinito `http://127.0.0.1:5175/`) e `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. Schermate in `artifacts/reference-experience/`.
- `node scripts/model-check.mjs`: anteprima GLB e istanze. `scripts/movement-audio-check.mjs` richiama il controllo endless.

Per tutti i test browser è possibile indicare un Chromium installato tramite `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. La simulazione automatica non sostituisce le prove con giocatori umani o su telefoni reali.

Integrazione SDK confrontata con [google/web-game-samples](https://github.com/google/web-game-samples) e i [requisiti Playables](https://developers.google.com/youtube/gaming/playables/certification/requirements_integration).

## Lingue

Interfaccia disponibile in italiano, inglese, spagnolo, portoghese brasiliano, francese, tedesco, russo, cinese semplificato, giapponese e coreano. La barra superiore contiene il pulsante lingua subito a destra dell’audio: bandiera, nome e menu con tutte le dieci lingue. Aprirlo durante la corsa mette temporaneamente in pausa il gioco; scelta, Escape o clic fuori richiudono il menu. Sono supportati anche frecce, Invio e Tab. Il gioco usa le preferenze del browser al primo avvio, con inglese come fallback; una scelta manuale viene salvata nei progressi locali o YouTube e prevale al prossimo avvio. Le varianti regionali sono ricondotte alla lingua disponibile (portoghese → Brasile; cinese → semplificato). I vecchi salvataggi restano compatibili.

I cataloghi sono in `src/locales/`; `src/i18n.ts` gestisce selezione, interpolazione e testi statici/accessibili. Gli eventi di gioco mantengono identificatori indipendenti dalla lingua: la traduzione avviene al momento della visualizzazione. I numeri sui cancelli e il nome Frontline Rush restano invariati. `npm test` verifica copertura dei cataloghi, parametri, rilevamento della lingua e salvataggi. `scripts/localization-check.mjs` verifica le dieci lingue su mobile, persistenza e testi durante la partita.

## Prima corsa e armeria

Il primo accesso mostra «Gioca», senza pulsante armeria o potenziamenti. L'apprendimento avviene nella sequenza iniziale di due minuti, senza testi sovrapposti. Il completamento introduttivo viene salvato dopo 60 s; la sequenza si ripete anche nelle corse successive e con armi acquistate.

Ogni corsa terminata di almeno 30 secondi sblocca un'arma acquistabile, in questo ordine: lanciabombe, mitragliatore, colpi pesanti, perforanti, fucile a pompa, cecchino. Il primo utilizzo di ciascuna arma offre una prova gratuita di 20 secondi; la prova viene consumata e salvata all'avvio, poi si torna all'arma base. Gli acquisti successivi durano una corsa e vengono addebitati una sola volta. I portali possono concedere armi temporanee anche prima dello sblocco nell'armeria. I vecchi profili che avevano già giocato conservano l'accesso a tutte le armi.

Il risultato mostra ricompensa, record e un obiettivo concreto: prova gratuita disponibile, monete mancanti per un'arma o prossimo sblocco. «Gioca ancora» avvia un'altra corsa base; «Torna alla base» consente di scegliere l'equipaggiamento. `completedRuns`, `tutorialComplete` e `weaponTrials` persistono nel salvataggio v3 con migrazione dei profili precedenti.

## Risoluzione 3D

Il canvas usa `1 / min(devicePixelRatio, 2, budgetRatio)` come scala Babylon. Il budget limita il sovracampionamento a circa 2 milioni di pixel, senza scendere sotto la risoluzione CSS nativa. Su un viewport 390×844 con DPR 3, il buffer è 780×1688, invece del precedente 195×422 causato dalla scala invertita. La scala viene ricalcolata al resize; antialiasing già attivo, dimensioni UI e modelli restano indipendenti. `scripts/render-resolution-check.mjs` verifica il buffer reale in Chromium con profilo iPhone, rotazione e cambi di altezza. Le prestazioni su dispositivo fisico restano da verificare.

## Interfaccia verticale

I comandi touch hanno dimensioni maggiori: impostazioni e chiusura 54 px, azioni principali 60–64 px, controlli corsia 64×60. Un ingranaggio apre il pannello audio/lingua sia dalla home sia durante la partita; l'apertura in partita mantiene la pausa finché si chiude il pannello. Focus e Tab restano nel dialogo. La home sta in una sola schermata: titolo, «Gioca», obiettivo, record e il pulsante «Armeria», che riassume arma scelta e livello di danno e mostra un «!» quando c'è un potenziamento acquistabile o una prova gratuita. L'armeria si apre in un pannello separato (dal basso in verticale), con potenziamenti, armi e un proprio «Gioca»; si chiude con ×, Escape o tocco fuori, e il focus resta nel pannello. Alla prima corsa il pulsante armeria e i record sono nascosti.

Il layout è scelto per orientamento, non per larghezza: in verticale si usa sempre il layout da telefono. Sui tablet verticali l'interfaccia (barra superiore, home, HUD, corsie, modali, avvisi) è ingrandita con `zoom`: ×1,25 da 600 px, ×1,5 da 740 px (iPad mini, iPad Air), ×1,8 da 960 px (iPad Pro 12,9"). Le misure in vw/dvh dentro gli elementi ingranditi sono divise per lo stesso fattore. Il canvas 3D non viene ingrandito. Il layout desktop resta per le finestre orizzontali. `scripts/touch-ui-check.mjs` verifica tap, lingua, mute, pausa e tre viewport, usando un profilo iPhone 13 Pro in Chromium: non sostituisce una prova su un iPhone fisico.


In partita i contatori sono raccolti su due righe in alto a sinistra, senza pannello di sfondo: icona del casco e truppe, mirino ed eliminazioni, numero dell’ondata e tempo. Una leggera ombra mantiene leggibili icone e numeri sul mare. La riga audio delle impostazioni mantiene la larghezza completa anche durante la pausa. Nessun popup di portali, corsie, perdite, arma o tutorial copre il campo. I portali positivi usano il blu dei caschi (#1676ED); i costi in truppe sono rossi (#E24640), con numeri bianchi bordati e nome dell'arma quando serve. Le casse mostrano solo premio e contatore. Le modali pausa e risultato hanno meno testo; messaggi di errore e conferme degli acquisti in home restano disponibili.

## Raffica speciale e scelte di corsia

Le eliminazioni caricano una raffica: un punto per fante, 25 per gigante, capacità 100. A carica piena si attiva automaticamente quando nella propria corsia c’è un nemico, incursore atterrato o cassa ancora chiusa entro 65 unità davanti alla squadra. Durante le pause tra gli incontri conserva la carica. I colpi potenziati hanno nucleo metallico chiaro e una scia dorata più ampia, mantenendo il proprio aspetto anche dopo la fine della raffica. Per cinque secondi l'intervallo tra salve scende al 55% del normale; i traccianti perforano almeno tre bersagli senza attenuazione e le granate hanno raggio e limite di vittime maggiori. Non si ricarica durante l'effetto. Pausa e reset congelano o azzerano correttamente carica e durata.

I portali dopo il primo sono associati a un incontro concreto: orda/lanciabombe, gigante/colpi pesanti, tiratori/perforanti. Offrono l'arma pagando 2–5 truppe nella corsia esposta, oppure +7 rinforzi (+10 con squadra ridotta) nell'altra. La corsia e il tipo associati determinano realmente il prossimo incontro associato; i nemici sono generati oltre il portale. Le scelte non danno vittorie garantite. Colpi pesanti e cecchino hanno efficacia aggiuntiva contro i giganti. Il budget HP non cresce in proporzione al DPS dell'arma acquistata, così il suo vantaggio non viene annullato.

## Verifica del ciclo corrente

`npm test` e `npm run build:pages` verificano logica e build. `scripts/round-shop-check.mjs` controlla avvio, negozio, acquisto, reset, cambio lingua e dimensioni dei pulsanti in Chromium emulato a 320×568, 390×844 e 844×390. Usa il server normale su 5174. La durata e la difficoltà vanno tarate con il playtest dell'utente; non sono state validate come distribuzione 5–6 minuti.

I vecchi script `encounter-sequence-*` e `player-agency-*` restano strumenti di regressione per la precedente regia, selezionabile nel codice con `choreographed:true`, non per l'attuale percorso della home. Lo storico delle tarature precedenti è in `BALANCING.md`.
