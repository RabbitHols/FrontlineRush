# Endless: difficoltà adattiva e fortuna

Implementazione originale, non una riproduzione degli algoritmi proprietari di Candy Crush. La ricerca pubblica su [simulazioni di strategie diverse in Candy Crush (KTH)](https://kth.diva-portal.org/smash/get/diva2%3A1231980/FULLTEXT01.pdf) motiva il confronto fra più giocatori simulati. Il [Director di Left 4 Dead, presentato da Michael Booth/Valve](https://cdn.akamai.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf), ispira l'alternanza di pressione e recupero: l'originale modula soprattutto il ritmo, mentre questo prototipo modifica anche numero, resistenza e percentuale di tiratori. Non attribuiamo a King o Valve la nostra formula o il nostro sistema di fortuna.

## Durata gaussiana della corsa

Ogni corsa estrae una durata obiettivo `D` da una normale troncata a **180–600 secondi**. La normale sottostante ha posizione `μ=421.61658477412243 s` e deviazione standard `σ=75 s`: la posizione leggermente superiore a 420 compensa il troncamento asimmetrico, ottenendo **E[D]=420 s (7 minuti)**. Campionamento Box–Muller con rejection sampling, usando il generatore con seme del Director. Non si tagliano semplicemente i valori fuori intervallo, evitando accumuli artificiali ai due estremi.

La distribuzione gaussiana riguarda le durate tra partite, non la difficoltà istantanea. Per ogni partita `u=clamp(t/D,0,1)`, `r=u²(3−2u)`, `pressione=0.65+0.85r`. Il profilo di precisione, distanza delle eliminazioni e schivata continua a influenzare le ondate. La durata estratta resta stabile durante la corsa: non si sposta continuamente il traguardo in risposta alle azioni del giocatore.

Per rendere effettiva la durata richiesta, il danno da combattimento e dalle sbarre conserva una riserva di `max(4,round(7−3r))` soldati fino a `min(598,max(180,D))`. Non vengono aggiunte truppe invisibili: il danno che intaccherebbe questa riserva viene limitato. Tutte le perdite effettive corrispondono a unità reali e animazioni. **I muri e l’abbandono volontario bypassano la protezione e possono terminare la corsa prima di tre minuti**, come richiesto. Questa è una regolazione intenzionale della sopravvivenza, non una durata emergente dal solo grado di abilità.

Da `max(168,D−12)` scatta uno sbarramento finale annunciato, su entrambe le corsie: preavviso 0.8 s, raffiche ogni 0.25 s, proiettili visibili da 8 danni che percorrono 10 unità prima dell’impatto. I nuovi portali diventano +2/+3 per contenere la rigenerazione. La protezione si esaurisce nella finestra finale; la corsa finisce tramite gli impatti, non tramite una chiamata di morte al raggiungimento del tempo. La pausa congela il tempo della corsa e lo sbarramento. Le statistiche dello sbarramento restano separate dalla misura di precisione dei nemici ordinari.

## Profilo osservato

Per ogni ondata si misurano proiettili sparati e a segno, nemici eliminati, tempo effettivo di combattimento, distanza media delle eliminazioni, contatti e colpi avversari ricevuti. Si contano separatamente eliminazioni vicine (<10 unità), medie (10–22) e lontane (≥22). Non sono dati biometrici: è una stima delle prestazioni nel gioco.

`S = clamp(0.30 × precisione + 0.35 × frazione_eliminata + 0.20 × clamp(distanza_media/25,0,1) + 0.15 × schivata, 0.05, 0.95)`

Aggiornamento graduale: `profilo_nuovo = 0.78 × profilo_precedente + 0.22 × misura`. Anche eliminazioni/s, precisione, distanza e probabilità di contatto/colpo ricevuto sono smussate con lo stesso coefficiente. Si aggiorna quando viene avviata una nuova ondata dopo la conclusione della precedente; il primo incontro introduttivo attraversa il primo portale. Il profilo viene salvato a fine corsa e gli avversari già comparsi non vengono riscritti.

## Generazione delle ondate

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

Ogni portale ha un additivo e un moltiplicatore, sui lati casuali. L'additivo è `round(12 + 0.28A + casuale[0,5) + aiuto)`, con aiuto `8+round(10×(1−r))` se A<16. Durante lo sbarramento finale i nuovi portali offrono invece +2 e +3. Il moltiplicatore è normalmente ×2, con 14% di probabilità di ×3; dopo cinque portali senza ×3 il successivo lo garantisce. Non si può accumulare sfortuna senza limite. Dopo una corsa inferiore a 40 secondi le prime due ondate del tentativo seguente sono di recupero.

Portali continui: primo a distanza 8, poi ogni 34 unità, circa 6.54 secondi. Dopo l'incontro introduttivo, ogni portale richiede una nuova ondata; se ci sono ancora nemici, ne attende la conclusione. La nuova ondata viene calcolata in base alla squadra potenziata. Il numero risultante viene limitato a 50; il messaggio mostra i rinforzi effettivi. Gli acquisti di truppe si disabilitano raggiunte 50 truppe iniziali, senza spendere monete inutilmente.

## Combattimento ed economia

Colpo nemico normale: 1 truppa; contatto di fanteria: 1 truppa. Un contatto con un gigante infligge più perdite, animate individualmente. I proiettili rossi viaggiano a 18 unità/s verso la squadra, con mira fissata allo sparo nella propria corsia: non inseguono il giocatore nell’altra corsia. La collisione attraversa l'intero tratto del frame per non saltare la squadra. Un tiratore può essere eliminato prima del colpo (preavviso minimo iniziale 0.6 s).

Rimangono i costi `ceil(60×1.34^tier)`, truppe iniziali `min(50,12+3×tier)`, raffiche ogni 0.22 s e danno base per soldato `0.18×1.18^min(40,tier)×(1+0.04log2(1+A/12))`. La manovra è limitata a offset [−2.2,+3.8] e velocità 4.2, con avanzamento automatico 5.2: anche arretrando si percorre almeno 1 unità/s.

Ricompense: `min(6,2+floor(t/90))` per eliminazione normale (×10 per un gigante), più `floor(durata/5)` a fine corsa. Premi e record si aggiornano una volta sola anche se si torna volontariamente alla base. Nessuna vittoria finale: si continua finché si riesce a sopravvivere.

## Formazioni, rinforzi e giganti

Il centro di ogni formazione resta nella corsia assegnata (x = ±2.35); tutti i membri conservano gli offset di fila/colonna e la velocità comune. Il giocatore seleziona una corsia, con transizione rapida: non può fermarsi al centro. Lo sparo riprende una volta allineato. Le perdite lasciano buchi reali. Il renderer mostra tutte le unità in portata. I proiettili colpiscono il primo nemico lungo il segmento percorso, tramite griglia spaziale; ogni proiettile ha il proprio proprietario e danno.

I rinforzi partono circa 20 unità dietro il fronte alle dimensioni finali, con ingressi scaglionati entro 0.65 s. Recuperano a 18 unità/s, rallentando a 8 negli ultimi 8 metri fino al posto assegnato. Il movimento si ferma in pausa. Le raffiche visive partono da soldati già schierati; i rinforzi raggiungono il proprio posto senza comparire all’improvviso.

Il primo gigante è programmato tra l’ondata 4 e 6; i successivi a distanza di 4–6 ondate, rinviando una comparsa prevista durante il recupero. Non si aggiunge alla fanteria: è l’unico avversario della propria ondata. Velocità `1.55+min(0.65,t/300)`, scala 2.6 contro 0.8 della fanteria, esposizione `Tg=36/(5.2+v)`.

Vita `max(8, DPS × Tg × clamp(precisione+0.18,0.4,0.92) × pressione × sqrt(1+0.45log2(1+A/80)))`. La pressione include il fattore temporale `0.65+0.85r`, oltre a 0.88 / 1.02 / 1.12 per costruzione / ravvicinato / assalto, moltiplicata per `1+min(0.3,t/1200)`. Danno da contatto `max(2,round(A−clamp(superstiti_obiettivo,1,0.8A)))`. La barra mostra la frazione di vita effettiva; il gigante non cambia statistiche a metà scontro. La misura di un gigante non modifica il tasso di eliminazione della fanteria. Dopo di lui segue un recupero.

## Limite di 50 e pressione visibile

Il massimo attivo di 50 è esplicito, non una sottrazione nascosta al contatore. Vicino al limite (almeno 45 truppe) viene segnalato uno sbarramento, con preavviso di 0.65 s e intervallo minimo di 3.8 s. Arrivano `min(A−42,casuale_intero[4,7])` proiettili guidati da davanti e dai lati del ponte. Ciascun impatto elimina un soldato con la stessa animazione delle altre perdite; se la squadra è già a 42 o meno, il colpo non sottrae altre unità. Questo sbarramento è intenzionalmente mirato a ridurre le squadre vicine al limite. I colpi restano nella corsia di origine e si possono evitare cambiando lato. `pressureShots`/`pressureHits` sono misurati separatamente dai colpi schivabili, per non falsare il profilo di abilità.

## Raffiche e ostacoli a due corsie

L’ultima revisione sostituisce la regola di un proiettile per soldato con `P=min(5,ceil(sqrt(A)/1.6))` traccianti. Ogni tracciante infligge `danno_base × A/P`, mantenendo `DPS = A × danno_base / 0.22`. I colpi hanno nucleo, scia luminosa e lampo alla bocca dell’arma. Le collisioni considerano la corsia e il primo ostacolo/nemico incontrato; i muri interrompono i colpi. La precisione viene misurata sui traccianti effettivi.

La prima riga di ostacoli è a distanza 24, le successive ogni 34 unità, tra i portali. Il costo delle sbarre è `clamp(round(2+0.08A+abilità),2,8)`, fissato alla generazione. Ogni terza riga e ulteriori estrazioni casuali presentano muro/sbarre, rendendo necessario il sacrificio indicato. Le altre offrono muro/open o sbarre/open; mai due muri. Scegliere un muro termina la corsa con perdite visibili. Superare le sbarre causa il danno indicato, limitato dalle truppe rimaste e dalla riserva di sopravvivenza, e fa cadere le traverse. Il muro rimane invalicabile lateralmente fino al passaggio della coda della squadra. Le formazioni nemiche vengono indirizzate nella corsia senza muro davanti al loro punto di comparsa.

## Verifica riproducibile

`npm test` include 50.000 campioni indipendenti di durata per verificare media, dispersione, estremi e simmetria approssimativa. Sono verificati anche protezione iniziale, muri letali, perdite individuali, preavviso, pausa e scenari limite con obiettivi 180/600 secondi, potenziamenti massimi e cambi corsia rapidi a 20/60 aggiornamenti al secondo.

`npm run balance` usa il vero motore a 60 aggiornamenti/s, 40 semi per ognuna di tre strategie, fino a 610 secondi: **120 corse, 40 durate estratte diverse**. `active` cerca i bersagli e i portali favorevoli; `right` e `left` preferiscono la rispettiva corsia. Tutte evitano i muri. Sono bot di verifica, non dati osservati su giocatori umani.

| Strategia | Durata media | Min–max osservati |
|---|---:|---:|
| active | 422.25 s (7:02) | 289–567 s |
| right | 422.25 s (7:02) | 289–567 s |
| left | 422.25 s (7:02) | 289–567 s |

Tutte le 120 corse terminano in combattimento e non superano 50 soldati. Le durate simili fra strategie sono conseguenza voluta della protezione e dello sbarramento finale; le prestazioni modificano lo svolgimento degli scontri. Il campione di 40 semi non copre necessariamente gli estremi 180/600, verificati separatamente. Report completo: `artifacts/endless-balance.json`, con durata obiettivo ed effettiva per ogni corsa. `scripts/pacing-check.mjs` verifica nel browser l’assalto finale, la pausa e l’attesa delle animazioni prima dei risultati.

## Presenza continua dei nemici

La distanza di comparsa tiene il nuovo gruppo nell’inquadratura e sotto il limite di rendering di 65 unità: fanteria a 34–38 unità, gigante a 36. La distanza entra nel calcolo dell’esposizione e della salute, per mantenere coerente il bilanciamento. Il margine di 0.35 secondi lascia spazio a brevi pause tra gruppi e resta sotto il massimo di un secondo richiesto. Sono verificati ricambio senza portali, partite con potenza elevata, pausa, formazione e quantità di entità. `scripts/continuous-enemies-check.mjs` controlla anche la proiezione dei nemici nell’inquadratura mobile: massimo intervallo senza bersagli proiettati 0.35 s, 11 ondate nella prova di 30 s. Screenshot: `artifacts/continuous-enemies-mobile.png`.

## Scelte di equipaggiamento

I portali non fortunati successivi al primo, salvo uno ogni tre e la finestra finale, offrono +`round(10+0.16A)` soldati oppure un’arma temporanea al costo di `clamp(round(0.12A),3,7)` soldati. Il costo è una decisione volontaria: bypassa la riserva di sopravvivenza, ma l’offerta viene rifiutata se lascerebbe zero unità. Effetti da 20 secondi: perforanti su tre bersagli distinti con attenuazione 0.75 per passaggio, oppure danno ×2 su un bersaglio. Il Director continua a misurare la prestazione, senza aggiungere il moltiplicatore dell’arma al DPS nominale della generazione: il vantaggio non viene immediatamente annullato da un raddoppio automatico della vita nemica. La precisione conta al massimo un successo per proiettile anche quando attraversa più nemici.

`src/gate-tradeoffs.test.ts` verifica generazione delle alternative, pagamenti, casi senza abbastanza soldati, sostituzione/scadenza, pausa, danni reali, penetrazione e muri. `scripts/gate-tradeoffs-check.mjs` verifica su mobile schede, acquisto, indicatore attivo e rifiuto del costo non pagabile.
