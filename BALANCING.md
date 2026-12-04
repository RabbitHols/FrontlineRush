# Round con acquisti — prototipo locale corrente

La home usa `rounds:true`. La taratura di difficoltà e durata è affidata al playtest dell'utente. Non si applica una scadenza gaussiana o una quota obbligatoria di perdite.

## Sconfitta per superamento

La fase `overrun` visualizza una sconfitta già decisa: corsa alle spalle, rotazione, proiettili mirati ai singoli soldati e cadute individuali. Non genera ulteriori ondate o premi, non incrementa il tempo attivo e non consuma le protezioni. Si può mettere in pausa. Il salvataggio della fine partita avviene una sola volta alla conclusione. Test: `src/overrun.test.ts` e `scripts/overrun-check.mjs`.

## Parametri iniziali

In `src/rounds.ts`, con round n a partire da 1:
- Gruppi: min(8, 5 + floor(n/3)).
- Fanti: min(65, 13 + 3(n−1)); ultimi due gruppi ×1,25.
- HP per fante: 1,15 × (1 + 0,19(n−1)), moltiplicati per la forza iniziale permanente della squadra, calcolata una sola volta.
- Velocità: min(4, 2,4 + 0,12(n−1)); il percorso di spawn conserva anche il limite generale di velocità.
- Tiratori: min(3, 1 + floor(n/4)).
- Dal round 3, penultimo gruppo dal cavalcavia; round multipli di 4, gigante finale con scorta.

Gli HP sono indipendenti dagli acquisti della corsa. L'intensità decade di 0,12/s e sale per perdite e nemici entro 14 unità. Influenza solo intervalli e distanza dei nuovi arrivi. Nessun rinforzo aggiuntivo viene generato mentre un nemico a terra è entro 18 unità. I tempi non sono un countdown rigido: terminati i gruppi, i colpi e i premi, si passa al negozio.

## Economia della corsa

Premio round: 30 + 4n + min(12, floor(eliminazioni/8)). Una sola spesa per negozio: rinforzi/protezione 20+3n, danno 24+4n, arma 32+4n. Si può risparmiare senza acquistare. Danno +15% della base per acquisto, protezione contro tre proiettili, arma fino a sostituzione/fine corsa. Portafoglio e potenziamenti temporanei si azzerano al reset; non vengono scritti nel salvataggio permanente.

## Verifica e fonti

Test logici su avanzamento, acquisti atomici, fondi insufficienti, indipendenza degli HP, protezione, reset e sconfitta. Controllo UI `scripts/round-shop-check.mjs`. Il playtest umano deciderà i coefficienti; i numeri dello storico qui sotto non descrivono questa modalità.

Ispirazione di design, senza importare codice esterno: [Brotato mobile](https://apps.apple.com/us/app/brotato-premium/id1668755109), [Mindustry SpawnGroup](https://github.com/Anuken/Mindustry/blob/master/core/src/mindustry/game/SpawnGroup.java), [AI Director di Valve](https://cdn.cloudflare.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf). Schema acquisti, crescita separata di quantità/resistenza e adattamento del ritmo; valori e implementazione sono specifici di questo progetto.

---

# Archivio delle regie precedenti (non attive dalla home)

# Endless: incontri e cavalcavia — revisione corrente

## Sequenza e pressione

La home avvia la regia `choreographed:true` a ogni corsa. Sei incontri introducono crescita, doppia corsia, recupero, cavalcavia, recupero e assalto combinato, con tempi minimi 0/20/40/60/82/100 s. Un incontro non interrompe quello in corso. Le squadre già grandi possono anticipare il primo attacco; dopo 120 s il Director sceglie gli schemi, favorendo assalti quando la squadra resta sopra 45, e recupero dopo perdite elevate o un assalto maggiore.

Il modello `predictClash` integra a 50 ms fuoco, perforazione, limite di vittime delle granate, arrivo progressivo delle file e riduzione del DPS durante le perdite. `planClash` cerca gli HP con 14 iterazioni; gli HP restano fissi dopo lo spawn. Armi temporanee prossime alla scadenza vengono escluse dalla previsione. I coefficienti per arma sono approssimazioni da tarare con il gioco reale; non promettono una quota esatta di vittime.

La gaussiana precedente resta come inviluppo di pressione, senza scadenza letale. I rinforzi diventano meno frequenti sopra 40; alcune ricompense sono sostituite da armi temporanee. Le unità muoiono per collisioni e proiettili reali. Non ci sono cancellazioni per mantenere un contatore prefissato.

## Cavalcavia e combattimento

I gruppi in alto sono visibili, ma esclusi dal bersagliamento, dalle esplosioni, dai contatti e dal consumo della difesa fino all'atterraggio. La salute condivisa preserva anche i membri ancora in aria quando una parte della formazione è già colpibile. Le file atterrano sfalsate, poi l'intero gruppo avanza e si riordina normalmente. Pausa e reset riguardano anche ingresso e geometria.

I colpi restano visibili fino a 160 unità. Il danno è suddiviso in cinque fasce relative alla gittata dell'arma: 100% fino a 0,5×, 55% fino a 0,75×, 20% fino a 1×, 4% fino a 1,5× e 0,5% oltre. Proiettili e granate usano la stessa funzione, anche nella previsione degli scontri. Il vecchio budget generico non limita più gli HP al piccolo valore nominale della fanteria. La regia degli incontri usa il nuovo modello predittivo.

La raffica resta automatica. I giganti alleati non compaiono prima di 180 s e hanno almeno 180 s tra le opportunità. Costi e salvataggi delle armi restano quelli della revisione precedente.

## Continuità del campo

Fino a due formazioni aggiuntive di 8–20 fanti deboli avanzano a velocità 1,8, con distanza iniziale 49/61 nelle due corsie. Si controlla il rinnovo ogni quattro secondi, anticipandolo quando non restano nemici davanti; i gruppi aggiuntivi non bloccano gli incontri preparati. Esiste un limite di affollamento. Anche nelle finestre di recupero si vedono nemici in avvicinamento, senza aggiungere tiratori ai gruppi supplementari.

## Verifica

La revisione corrente passa 103 test. I test coprono anche continuità del campo (nessun vuoto di un secondo nel bot difensivo), fasce di danno, previsione, doppia corsia, immunità sopraelevata e atterraggio. Il controllo Chromium percorre la sequenza dalla home e verifica pausa e replay. Due script producono report locali: `encounter-sequence-sim.ts` per sette armi e due semi, `sequence-high-army-sim.ts` per quattro armi iniziando già a 50. Sono bot con una strategia nota, non misure di retention o prove di certificazione YouTube.

Verifica della revisione precedente del 5 dicembre 2026: 100 test automatici, build Pages, flusso Chromium verticale e contenitore YouTube simulato. Nelle 14 corse da 240 s con partenza base, i bot mantengono in media circa 31–35 soldati, senza permanenza a 50. Nei quattro test con 50 iniziali e potenza livello 3, restano al massimo circa 22 s sui primi 120 s, con medie 35–40. Sono misure sui profili e sulle strategie degli script, non limiti imposti al gioco.

## Archivio delle tarature precedenti

### Contesto storico

Implementazione originale, non una riproduzione degli algoritmi proprietari di Candy Crush. La ricerca pubblica su [simulazioni di strategie diverse in Candy Crush (KTH)](https://kth.diva-portal.org/smash/get/diva2%3A1231980/FULLTEXT01.pdf) motiva il confronto fra più giocatori simulati. Il [Director di Left 4 Dead, presentato da Michael Booth/Valve](https://cdn.akamai.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf), ispira l'alternanza di pressione e recupero: l'originale modula soprattutto il ritmo, mentre questo prototipo modifica anche numero, resistenza e percentuale di tiratori. Non attribuiamo a King o Valve la nostra formula o il nostro sistema di fortuna.

## Durata gaussiana della corsa

Ogni corsa estrae una durata obiettivo `D` in **180–600 secondi**. Per concentrare le partite intorno a 5:30 mantenendo estremi realmente possibili, si usa una **miscela di due gaussiane troncate**, non una singola normale: con probabilità 98%, `N(328,7755102, 30²)`; con probabilità 2%, `N(390, 120²)`. La seconda componente è simmetrica sui limiti 180/600; la posizione della prima compensa il suo contributo, dando una media complessiva praticamente pari a **330 s (5:30)**. Box–Muller con rejection sampling evita accumuli artificiali ai limiti; un fallback limitato ritorna 330 se una sorgente casuale difettosa non produce campioni validi.

Su 50.000 semi: media 329,983 s; 67,202% tra 300 e 360 s; 94,254% tra 270 e 390 s; 0,066% tra 180 e 210 s e 0,054% tra 570 e 600 s. Sono durate obiettivo, non durate garantite di una partita con errori del giocatore.

La distribuzione gaussiana riguarda le durate tra partite, non la difficoltà istantanea. Per ogni partita `u=clamp(t/D,0,1)`, `r=u²(3−2u)`, `pressione=0.65+0.85r`. Il profilo di precisione, distanza delle eliminazioni e schivata continua a influenzare le ondate. La durata estratta resta stabile durante la corsa: non si sposta continuamente il traguardo in risposta alle azioni del giocatore.

Per rendere effettiva la durata richiesta, il danno dei proiettili nemici conserva una riserva di `max(4,round(7−3r))` soldati fino a `min(598,max(180,D))`. Non vengono aggiunte truppe invisibili: il danno che intaccherebbe questa riserva viene limitato. Tutte le perdite effettive corrispondono a unità reali e animazioni. **I contatti diretti, i nemici lasciati passare oltre la squadra e l’abbandono volontario bypassano la protezione e possono terminare la corsa prima di tre minuti**, come richiesto. Questa è una regolazione intenzionale della sopravvivenza, non una durata emergente dal solo grado di abilità.

Da `max(168,D−12)` scatta uno sbarramento finale annunciato, su entrambe le corsie: preavviso 0.8 s, raffiche ogni 0.25 s, proiettili visibili da 8 danni che percorrono 10 unità prima dell’impatto. I nuovi portali diventano +2/+3 per contenere la rigenerazione. La protezione si esaurisce nella finestra finale; la corsa finisce tramite gli impatti, non tramite una chiamata di morte al raggiungimento del tempo. La pausa congela il tempo della corsa e lo sbarramento. Le statistiche dello sbarramento restano separate dalla misura di precisione dei nemici ordinari.

## Previsione della prossima orda

`forecastSpawn` usa lo stato corrente e gli oggetti già programmati, senza consumare casualità né cambiare durata estratta o nemici esistenti. L’orizzonte è `gap / (5,2 + velocità_nemici)`. Si integra la potenza disponibile in passi di circa 0,25 s, considerando soldati ancora in arrivo, arma acquistata, scadenza dell’arma temporanea e del gigante.

Per i portali nella corsia dell’orda si applica un credito prudente: 55% dei rinforzi raggiungibili, con 1,2 s per unirsi alla squadra, oppure 45% dell’acquisto di un’arma pagabile. Le casse della stessa corsia richiedono un lavoro stimato `HP / (4 × DPS_base)` che sottrae tempo di fuoco utile. Una cassa non apribile prima del passaggio non fornisce aiuti nella previsione. Bonus futuri: affidabilità 40% se ancora chiusi, 70% se già sbloccati. Gli effetti scaduti e gli oggetti lontani o già superati non contribuiscono.

Il budget HP prima dello spawn combina DPS dell’arma, finestra utile di tiro, precisione osservata, avanzamento `t/D`, scostamento dal numero obiettivo di truppe (26→20), perdite medie delle ultime tre ondate, bonus previsti e tempo consumato dalle casse. I rinforzi attesi possono aggiungere corpi all’orda, entro 180. Un gigante di scorta prende il 20% del budget, la fanteria l’80%. I tiratori e la velocità vengono limitati coerentemente; i valori di base non vengono riscritti, ma la successiva regola di resistenza forzata può limitare il danno durante lo scontro.

Per il lanciabombe la capacità è limitata anche dalle vittime massime per granata e dai tempi reali di lancio, volo e riordino delle file: `K = max(4,ceil(A/4)) × min(5,ceil(A/10)) / 1,1`. La stima conservativa usa il 45% di K, il tempo disponibile e il recupero dei posti da parte delle retrovie. La gittata delle granate è 36; ogni esplosione mantiene il proprio gruppo di vittime, senza cancellare un’intera orda per densità.

La prima orda viene ritarata per l’arma scelta prima di iniziare. Tutte le perdite da contatto continuano a consumare esattamente un soldato; rinforzi e bonus entrano solo attraverso la raccolta reale. La previsione non concede vite invisibili agli alleati; i nemici possono ricevere la protezione temporanea descritta nella revisione sotto.

## Profilo osservato

Per ogni ondata si misurano proiettili sparati e a segno, nemici eliminati, tempo effettivo di combattimento, distanza media delle eliminazioni, contatti e colpi avversari ricevuti. Si contano separatamente eliminazioni vicine (<10 unità), medie (10–22) e lontane (≥22). Non sono dati biometrici: è una stima delle prestazioni nel gioco.

`S = clamp(0.30 × precisione + 0.35 × frazione_eliminata + 0.20 × clamp(distanza_media/25,0,1) + 0.15 × schivata, 0.05, 0.95)`

Aggiornamento graduale: `profilo_nuovo = 0.78 × profilo_precedente + 0.22 × misura`. Anche eliminazioni/s, precisione, distanza e probabilità di contatto/colpo ricevuto sono smussate con lo stesso coefficiente. Si aggiorna quando viene avviata una nuova ondata dopo la conclusione della precedente; il primo incontro introduttivo attraversa il primo portale. Il profilo viene salvato a fine corsa e gli avversari già comparsi non vengono riscritti.

## Proposta iniziale delle ondate (prima del budget dinamico)

`A` = truppe correnti dopo il portale, `t` = secondi trascorsi, `k` = eliminazioni/s misurate, `m` = margine casuale intero 4–7.

- Numero: `N = max(6, round(A − m + clamp(round((k−2)×0.6),−2,2) + bonus_assalto))`. Il bonus assalto è `0.15A` nelle sole ondate elite. Normalmente i nemici sono pochi meno della squadra, con eccezioni per squadre piccole e negli assalti. La squadra è ora limitata a 50, mentre gli assalti possono avere più avversari delle truppe attive.
- Velocità: `v = 4.2 + min(2.4, t/100)`, uguale per tutti i membri della formazione. Ogni nemico corre subito; non aspetta una distanza di attivazione.
- Distanza iniziale: `D=34`, oppure 38 nel recupero (23 solo per il gruppo introduttivo), più fino a 0.75 unità per fila. Le colonne crescono con `ceil(sqrt(0.65N))`, minimo 3, senza superare N; la larghezza non supera 3.3 unità per rimanere in corsia; la profondità complessiva resta entro 12 unità per impedire che le ondate grandi arrivino troppo tardi.
- Tempo di esposizione stimato: `T = D / (5.2 + v)`.
- Vita base: `H0 = 1.9 × (1+r)^1.3`, con `r` definito dalla progressione verso la durata obiettivo.
- Danno disponibile stimato: `E = (0.8 × DPS_nominale × precisione + 0.2 × k × H0) × T`.
- Tiratori: circa 10% nel recupero, 34% negli assalti, altrimenti `20% + 6% × S`.
- Intervallo di tiro: `max(0.65, I0/(1+t/600))`, con I0=1.15 s negli assalti e 1.75 s nelle altre ondate.
- Perdite da tiro stimate: `R = tiratori × max(1,T/intervallo) × probabilità_colpo`.
- Contatti tollerabili: `C = max(0,A−superstiti_obiettivo−R) / max(0.35,probabilità_contatto)`.
- Eliminazioni necessarie: `K = clamp(N−C, max(1,0.12N), 0.90N)`.
- Vita per nemico: `clamp(E/K, 0.65H0, 2.7H0) × (1+0.45log2(1+A/80))`, ×1.16 negli assalti, poi moltiplicata per `0.65+0.85r`. Il fattore di crescita modera la potenza delle squadre grandi.
- Diagnostica: eliminazioni previste `min(N,0.65E/H + 0.35kT)`.

I quattro ritmi mirano rispettivamente a circa 53% di superstiti (costruzione), 4–7 (scontro ravvicinato), 74% (recupero), e circa 18% meno una pressione crescente col tempo (assalto). Sono previsioni; la riserva di sopravvivenza descritta sopra limita separatamente il danno effettivo. Tutte le perdite vengono da contatti o proiettili (compreso lo sbarramento guidato descritto sotto) e la corsa finisce quando le truppe arrivano a zero. Il tiro, le schivate, la scelta del portale e gli acquisti possono cambiare l'esito.

## Fortuna e respiro

Dopo le prime due ondate, un sacchetto mescolato contiene due ondate normali, una ravvicinata e una elite. Dopo una ravvicinata o elite viene inserito un recupero obbligatorio. Un piccolo generatore pseudo-casuale con seme rende le simulazioni ripetibili. La partita reale usa un seme nuovo.

Ogni portale ha un additivo e un moltiplicatore, sui lati casuali. L'additivo è `round(5 + casuale[0,3) + aiuto)`, con aiuto 3 se A<16. Durante lo sbarramento finale i nuovi portali offrono invece +2 e +3. La fortuna ha probabilità 14%, con garanzia dopo cinque portali ordinari: assegna ×2 solo se A<20, altrimenti +10. Le altre offerte danno +8 oppure rinforzi contro un’arma, con +9 sotto 16 soldati e +7 altrimenti. Non si può accumulare sfortuna senza limite. Dopo una corsa inferiore a 40 secondi le prime due ondate del tentativo seguente sono di recupero.

Portali continui: primo a distanza 8, poi ogni 34 unità, circa 6.54 secondi. Il ricambio aspetta la conclusione della formazione in campo e rispetta le finestre di recupero descritte sotto. La nuova ondata viene calcolata in base alla squadra potenziata. Il numero risultante viene limitato a 50; il messaggio mostra i rinforzi effettivi. Gli acquisti di truppe si disabilitano raggiunte 50 truppe iniziali, senza spendere monete inutilmente.

## Combattimento ed economia

Colpo nemico normale: 1 truppa; contatto di fanteria: 1 truppa. Anche un contatto con un gigante elimina esattamente una truppa. Ogni contatto bypassa la riserva di sopravvivenza, rimuove un soldato reale con la sua animazione e consuma il nemico, senza danni ripetuti. I proiettili rossi viaggiano a 18 unità/s verso la squadra, con mira fissata allo sparo nella propria corsia: non inseguono il giocatore nell’altra corsia. La collisione attraversa l'intero tratto del frame per non saltare la squadra. Un tiratore può essere eliminato prima del colpo (preavviso minimo iniziale 0.6 s).

Rimangono i costi `ceil(60×1.34^tier)`, truppe iniziali `min(50,12+3×tier)`, raffiche ogni 0.22 s e danno base per soldato `0.18×1.18^min(40,tier)×(1+0.04log2(1+A/12))`. La manovra è limitata a offset [−2.2,+3.8] e velocità 4.2, con avanzamento automatico 5.2: anche arretrando si percorre almeno 1 unità/s.

Ricompense: `min(6,2+floor(t/90))` per eliminazione normale (×10 per un gigante), più `floor(durata/5)` a fine corsa. Premi e record si aggiornano una volta sola anche se si torna volontariamente alla base. Nessuna vittoria finale: si continua finché si riesce a sopravvivere.

## Formazioni, rinforzi e giganti

Il centro di ogni formazione resta nella corsia assegnata (x = ±2.35); tutti i membri conservano gli offset di fila/colonna e la velocità comune. Il giocatore seleziona una corsia, con transizione rapida: non può fermarsi al centro. Lo sparo riprende una volta allineato. Le perdite lasciano buchi reali. Il renderer mostra tutte le unità in portata. I proiettili colpiscono il primo nemico lungo il segmento percorso, tramite griglia spaziale; ogni proiettile ha il proprio proprietario e danno.

I rinforzi partono circa 20 unità dietro il fronte alle dimensioni finali, con ingressi scaglionati entro 0.65 s. Recuperano a 18 unità/s, rallentando a 8 negli ultimi 8 metri fino al posto assegnato. Il movimento si ferma in pausa. Le raffiche visive partono da soldati già schierati; i rinforzi raggiungono il proprio posto senza comparire all’improvviso.

Il primo gigante è programmato tra l’ondata 4 e 6; i successivi a distanza di 4–6 ondate, rinviando una comparsa prevista durante il recupero. Può essere solo oppure accompagnato da fanteria, secondo la regola delle orde miste descritta sotto. Velocità `1.55+min(0.65,t/300)`, scala 2.6 contro 0.8 della fanteria, esposizione `Tg=36/(5.2+v)`.

Vita `max(8, DPS × Tg × clamp(precisione+0.18,0.4,0.92) × pressione × sqrt(1+0.45log2(1+A/80)))`. La pressione include il fattore temporale `0.65+0.85r`, oltre a 0.88 / 1.02 / 1.12 per costruzione / ravvicinato / assalto, moltiplicata per `1+min(0.3,t/1200)`. Danno da contatto: una truppa, anche per il gigante. La barra mostra la frazione di vita effettiva; il gigante non cambia statistiche a metà scontro. La misura di un gigante non modifica il tasso di eliminazione della fanteria. Dopo di lui segue un recupero.

## Limite di 50 e pressione visibile

Il massimo attivo di 50 è esplicito, non una sottrazione nascosta al contatore. Vicino al limite (almeno 45 truppe) viene segnalato uno sbarramento, con preavviso di 0.65 s e intervallo minimo di 3.8 s. Arrivano `min(A−42,casuale_intero[4,7])` proiettili guidati da davanti e dai lati del ponte. Ciascun impatto elimina un soldato con la stessa animazione delle altre perdite; se la squadra è già a 42 o meno, il colpo non sottrae altre unità. Questo sbarramento è intenzionalmente mirato a ridurre le squadre vicine al limite. I colpi restano nella corsia di origine e si possono evitare cambiando lato. `pressureShots`/`pressureHits` sono misurati separatamente dai colpi schivabili, per non falsare il profilo di abilità.

## Raffiche e ostacoli a due corsie

L’ultima revisione sostituisce la regola di un proiettile per soldato con `P=min(5,ceil(sqrt(A)/1.6))` traccianti. Ogni tracciante infligge `danno_base × A/P`, mantenendo `DPS = A × danno_base / 0.22`. I colpi hanno nucleo, scia luminosa e lampo alla bocca dell’arma. Le collisioni considerano la corsia e il primo ostacolo/nemico incontrato; i muri interrompono i colpi. La precisione viene misurata sui traccianti effettivi.

Muri e sbarre non vengono più generati. Le casse ordinarie partono dalla distanza 26, con intervalli di 60 unità, e hanno 50 HP. Ogni impatto sottrae `max(1,ceil(danno × 4))`; granate e raffiche rispettano la corsia. A zero HP la cassa si raccoglie attraversandola e assegna +5 truppe oppure il bonus pesante da 8 secondi. Mancarla non infligge danni.

## Verifica riproducibile

`npm test` include 50.000 campioni indipendenti di durata per verificare media, dispersione, estremi e simmetria approssimativa. Sono verificati anche protezione iniziale, muri letali, perdite individuali, preavviso, pausa e scenari limite con obiettivi 180/600 secondi, potenziamenti massimi e cambi corsia rapidi a 20/60 aggiornamenti al secondo.

`npm run balance` usa il vero motore a 60 aggiornamenti/s, 40 semi per ognuna di tre strategie, fino a 610 secondi: **120 corse, 40 durate estratte diverse**. `active` cerca i bersagli e i portali favorevoli; `right` e `left` preferiscono la rispettiva corsia. Tutte evitano i muri. Sono bot di verifica, non dati osservati su giocatori umani.

| Strategia | Durata media | Min–max osservati |
|---|---:|---:|
| active | 422.25 s (7:02) | 289–567 s |
| right | 422.25 s (7:02) | 289–567 s |
| left | 422.25 s (7:02) | 289–567 s |

Tutte le 120 corse terminano in combattimento e non superano 50 soldati. Le durate simili fra strategie sono conseguenza voluta della protezione e dello sbarramento finale; le prestazioni modificano lo svolgimento degli scontri. Il campione di 40 semi non copre necessariamente gli estremi 180/600, verificati separatamente. Report completo: `artifacts/endless-balance.json`, con durata obiettivo ed effettiva per ogni corsa. `scripts/pacing-check.mjs` verifica nel browser l’assalto finale, la pausa e l’attesa delle animazioni prima dei risultati.

## Flusso di nemici e pause ai power-up

La fanteria moltiplica la quantità base N per 2,4 in recupero, 3,2 negli assalti normali e 3,8 negli assalti elite, con limite 24–180. La salute individuale diventa max(0,22, H × 0,72 / (N_finale/N)); i tiratori restano al massimo 8. L’introduzione schiera 30–120 nemici da 0,55 HP. Il totale di HP della fanteria scende, mentre il numero di bersagli e il flusso visivo aumentano. I giganti mantengono le proprie regole.

La formazione usa 5 colonne, distanza laterale 0,68 e righe distanti 0,75. La scala resta 0,8, come gli alleati; fino a 180 nemici occupano 36 file. Gli offset delle file restano stabili durante la corsa; non viene applicata alcuna oscillazione laterale. Fuori dai recuperi, il ricambio avviene dopo 0,35 secondi senza nemici. Ogni portale pari successivo al primo impedisce nuovi ingressi negli ultimi 12 metri e per 2,2 secondi dopo il passaggio. I nemici già presenti non vengono cancellati. I timer rispettano la pausa; la finestra finale mantiene la propria pressione.

Verifica: 57 test, browser con 120 nemici visibili, 21 run economiche (premi 151–275 monete per i semi provati). In due simulazioni da 90 secondi le pause effettive oltre un secondo sono comprese tra 1,32 e 4,78 secondi. `scripts/stream-check.mjs` verifica folla e ripresa dopo il power-up.

## Scelte di equipaggiamento

I portali non fortunati successivi al primo, salvo uno ogni tre e la finestra finale, offrono +`round(10+0.16A)` soldati oppure un’arma temporanea al costo di `clamp(round(0.12A),3,7)` soldati. Il costo è una decisione volontaria: bypassa la riserva di sopravvivenza, ma l’offerta viene rifiutata se lascerebbe zero unità. Effetti da 20 secondi: perforanti su tre bersagli distinti con attenuazione 0.75 per passaggio, oppure danno ×2 su un bersaglio. Il Director continua a misurare la prestazione, senza aggiungere il moltiplicatore dell’arma al DPS nominale della generazione: il vantaggio non viene immediatamente annullato da un raddoppio automatico della vita nemica. La precisione conta al massimo un successo per proiettile anche quando attraversa più nemici.

`src/gate-tradeoffs.test.ts` verifica generazione delle alternative, pagamenti, casi senza abbastanza soldati, sostituzione/scadenza, pausa, danni reali, penetrazione e muri. `scripts/gate-tradeoffs-check.mjs` verifica su mobile schede, acquisto, indicatore attivo e rifiuto del costo non pagabile.

## Economia e armi per run

La ricompensa non cresce più di 2–6 monete per nemico: i nemici generano punti (1 normale, 5 gigante), convertiti alla fine tramite `runReward` in `src/economy.ts`. Il tempo usa il clock di gioco e non avanza in pausa. Il tetto asintotico è 30 monete/minuto; la componente combattimento usa rendimenti decrescenti, mantenendo differenze tra prestazioni senza premiare la sola densità delle ondate. Il saldo già salvato non viene ridotto.

Prezzi run: rapido 35, pompa 45, perforante 60, cecchino 65, pesante 80; base gratis. Prezzi permanenti: 90, 135, 203, 304, 456… Le simulazioni esistenti mantengono il direttore di durata: gli acquisti cambiano gli scontri, non eliminano la regola del finale.

## Salute collettiva e riordino

La fanteria usa `EnemyFormation.hp`, inizialmente N × HP_unità. Dopo il danno, i soldati visibili sono ceil(HP_gruppo / HP_unità); vengono rimossi per distanza di fila, dal fronte al fondo. I danni delle esplosioni sono aggregati per formazione prima di applicare le perdite. Le animazioni di volo usano i soldati rimossi dal fronte, con traiettorie indipendenti. Il riordino interpola gli offset con 1−exp(−10dt), senza teletrasportare i superstiti. I contatti riducono anche la salute residua del gruppo, senza assegnare ricompense per i nemici che hanno raggiunto la squadra.

Verifiche: `src/enemy-formation-health.test.ts` copre scala, danni nelle retrovie, perdite frontali, esplosioni e pausa; `scripts/enemy-formation-check.mjs` verifica il rendering e il riordino.

Il riordino assegna ogni posto libero al superstite più vicino, penalizzando lo spostamento laterale (peso 4) per conservare le colonne. Il movimento è interpolato e limitato a 4 unità/s in orizzontale e 5 in profondità; prima si completa l’allineamento orizzontale. La squadra alleata ha ora al massimo cinque colonne, come i nemici.


## Orde miste e gigante alleato

Ogni quarta ondata propone fino a 180 fanti e un gigante; altre ondate di giganti con indice pari propongono 90 fanti di scorta. Quantità, HP e tiratori vengono poi ridotti dal budget dinamico. La salute del gigante resta separata dalla formazione. Le posizioni iniziali delle orde maggiori sono arretrate a 52 unità, lasciando tempo per il bonus.

Una cassa gigante può comparire a 12 unità prima di un’orda maggiore, nella corsia dell’attacco, solo dopo 180 secondi di gioco e almeno 180 secondi dopo la precedente raccolta (o comparsa, se mancata). Finché esiste una cassa gigante non raccolta non se ne aggiunge un’altra. La pausa congela questo clock e una nuova corsa ripristina il minimo iniziale. Sbloccarla e attraversarla attiva per 20 secondi un alleato ingrandito con mitraglione: una raffica aggiuntiva ogni 0,08 secondi, danno `danno_base × A × 0,6`, gittata 48. Il timer si ferma in pausa e si azzera a nuova corsa. Il bonus trasforma uno dei soldati visibili senza superare 50.

Un nemico nell’altra corsia oltre `distanza_giocatore − 1` causa la sconfitta immediata. Di conseguenza la distribuzione 3–10 minuti rimane l’obiettivo del Director per il combattimento, non una durata minima garantita per chi subisce contatti o lascia passare le orde. Le simulazioni storiche sopra precedono questa regola.

Verifica di questa revisione: 67 test automatici, build Pages e `scripts/shoot-powerup-check.mjs` nel browser (cassa, contatore, orda mista, gigante temporaneo e sconfitta per superamento).


## Salve sfalsate e controllo della crescita

Il lanciabombe emette `min(5,ceil(A/10))` proiettili per salva, separati da 0,12–0,165 secondi. Il budget totale è `danno_base × A × 6`, diviso fra i proiettili. Per ogni formazione investita si applica il massimo danno attenuato nel raggio, una sola volta, limitato a `HP_unità × max(4,ceil(A/4))`: la densità della folla non moltiplica più il danno. Ogni impatto conserva origine e vittime proprie per l’animazione di volo individuale. I giganti nemici mantengono HP individuali.

Le armi ordinarie distribuiscono le partenze entro l’intervallo della salva con variazione deterministica; il danno totale delle raffiche resta invariato. Lampi e proiettili partono insieme, l’audio resta un evento per salva. I colpi in attesa non sono visibili né collidono; pausa e reset li congelano o cancellano. La morte del tiratore e il cambio corsia annullano il lancio pendente.

Portali distanziati di 42 unità, casse di 60; eliminati i ×3 ripetuti e i ×2 per squadre già grandi. Il limite di 50 resta invariato. `scripts/growth-check.ts` confronta 6 semi per ciascuna delle due armi (base/lanciabombe), controllando media delle truppe, picchi e tempo sopra 40 nei primi 180 secondi. Il bot privilegia nemici in avvicinamento e rinforzi; non rappresenta una misura di difficoltà su giocatori reali.

Confronto sugli stessi semi e bot, primi 180 secondi: arma base da 47,1 a 16,3 soldati medi, tempo con almeno 40 soldati da 97,9% a 5,5%; lanciabombe da 46,5 a 10,6 soldati medi. La squadra può ancora raggiungere 50 in alcune corse. Nessun gigante alleato nei primi 180 secondi. Questi risultati misurano il comportamento del bot e non garantiscono la stessa distribuzione per un giocatore.

Revisione contatti: `src/contact-loss.test.ts` verifica cinque perdite individuali per cinque nemici, nessuna duplicazione, morte dell’ultimo alleato anche prima di tre minuti, pausa e contatto con giganti. Le simulazioni di crescita precedenti sono anteriori alla rimozione della protezione sugli urti.


Verifica corrente dello spawn: 82 test, inclusi previsione dei portali, casse non apribili, bonus in scadenza, perdite recenti, limiti delle granate e invariabilità dei nemici già in scena. Su due semi, tutte le sette armi seguono il tempo estratto entro −8,6/+0,1 secondi (14 corse complete, bot difesa/rinforzi). I due obiettivi sono 304,3 s e 554,7 s; questi semi verificano integrazione e armi, non stimano le frequenze della popolazione. La distribuzione viene verificata separatamente sui 50.000 campioni. Dati locali in `artifacts/dynamic-spawn-duration.json`, riproducibili con `scripts/run-duration-check.ts`.


## Revisione: quota deliberata di contatti

Il ritmo temporale usa periodi di 42 secondi dopo 14 secondi introduttivi: `intensità=(1−cos(2πfase))/2`, numero obiettivo della squadra `round(40−18×intensità)`. Le opportunità di resistenza forzata iniziano dopo 22 secondi, nelle fasi crescenti di pressione; dopo ogni assegnazione il cooldown estratto è 28–36 secondi. Quota `min(N,12,max(4,round(A×0,25)),A−12)`, solo con A≥18, fanteria e fuori dal finale.

In `damageFormation`, la salute condivisa non può scendere sotto `quota_residua × HP_unità`. Non si resuscitano nemici: il limite riguarda solo quelli ancora vivi e viene ridotto se A scende, per mantenere un margine di 12 alleati. Al contatto la quota si consuma di uno; la perdita alleata resta esattamente uno e non usa la protezione contro i proiettili. Nel finale la protezione nemica viene disabilitata. È una manipolazione esplicita del combattimento, richiesta per alternare crescita e perdite, e sostituisce la precedente promessa di nessun intervento sui nemici vivi.

Gli sbarramenti contro squadre ≥45 continuano solo nelle fasi di pressione e si fermano quando una quota di contatti è attiva. Le casse e i portali già presenti restano necessari per recuperare truppe. La gittata visiva dei traccianti passa a 160; il danno oltre la gittata efficace cala quadraticamente fino a un minimo del 20%. Il modello dello spawn conserva un margine prudente sulla potenza lontana.

Verifica sui due semi e sette armi: 14 corse, 8–22 oscillazioni complete (calo ≥6 seguito da recupero ≥6), 177–377 perdite reali nel corso della run, squadra che nei tratti centrali scende fino a 25–36 e può risalire a 50. Scarto dalla durata estratta −8,4/+0,1 secondi. La distribuzione della durata estratta resta quella già descritta; questi due semi misurano il comportamento delle armi e del ciclo perdite/recupero, non la frequenza dei casi rari.

## Incursioni dal cielo con perdite controllate

Il Director inserisce incursori usando i soldati rossi esistenti: caduta accelerata da altezza 12 in 0,85 s, partenze distribuite su 0,7 s, atterraggio a 5–6,6 unità dalla squadra e corsa finale. Sono al massimo cinque per fila; inseguono lo spostamento laterale della squadra. Cerchi rossi indicano gli atterraggi e ciascun contatto produce una perdita e un effetto individuale.

Con A soldati al momento dell'annuncio, la quota intera viene estratta uniformemente fra `ceil(0,30×A)` e `floor(0,50×A)`. L'incursione richiede A≥20, quindi lascia almeno dieci alleati. È un intervento deliberato: questi nemici sono esclusi dai bersagli dei proiettili, raggiungono il contatto anche se si cambia corsia e non assegnano monete. Non viene sottratta una percentuale invisibile al momento dello spawn.

Prima opportunità dopo 38–56 secondi; dopo la conclusione, attesa casuale di 48–74 secondi, prolungata finché non esiste una finestra sicura. Richiede assenza di nemici ordinari e proiettili ostili, nessun portale o cassa nei prossimi 4,5 secondi di marcia, nessuna pausa di recupero attiva e almeno 45 secondi prima della durata obiettivo. Durante l'incursione non si generano orde o sbarramenti aggiuntivi; dopo ci sono tre secondi di recupero e almeno quindici secondi prima di una nuova quota protetta di contatti. Il tempo obiettivo e la sua distribuzione non vengono ricalcolati. Pausa e reset riguardano anche la caduta.

Verifica: 90 test automatici, build Pages. In 14 corse con tutte le sette armi e gli stessi due semi: 69 incursioni complete, tutte con perdita effettiva uguale alla quota e fra 30% e 50%; nessuna letale, 3–7 incursioni per run, 9–28 oscillazioni complete di perdita/recupero. Scarto dalla durata obiettivo −7,9/+0,1 secondi. Questi sono controlli di integrazione su un bot, non una garanzia sulla durata di giocatori umani. Dati: `artifacts/sky-raid-duration.json`; riproduzione `node --import tsx scripts/run-duration-check.ts artifacts/sky-raid-duration.json 2 all`.
