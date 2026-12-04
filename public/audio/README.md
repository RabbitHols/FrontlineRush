# Audio attivo

- `rubberduck-shot.wav`: sparo di rubberduck, CC0, tratto da `shot_01.ogg` del progetto [Godot 4 Third Person Shooter](https://github.com/solodeveloping/godot4-third-person-shooter), commit `2ee520db2751e9d24fd1b511016a1384cd6e139b`. Originale e crediti conservati in `resources/audio-originals/`. Convertito in WAV mono 48 kHz, primi 180 ms, fade-in 2 ms e fade-out 25 ms. Sostituisce `sparo.mp3`, ora inattivo.
- `power-upp.mp3`: copia del file fornito nella root, usato nei cancelli di potenziamento senza modificare l’intonazione.
- `kenney-loss.wav`: `impactPunch_heavy_000.ogg` dal pacchetto [Kenney Impact Sounds](https://kenney.nl/assets/impact-sounds), CC0. Primi 220 ms, mono 48 kHz, fade-in 2 ms e fade-out 30 ms. Sostituisce il precedente `user-impact.wav`. Le perdite ravvicinate condividono un intervallo minimo di 240 ms; gli impatti normali sono più brevi e silenziosi.

Gli altri campioni sono archiviati e non vengono caricati. Le copie MP3 mantengono i file originali intatti. Non viene attribuita una nuova licenza ai file forniti.

La musica è una composizione procedurale originale in `src/combat-audio.ts`: arpeggi brillanti, basso e accordi con ciclo di quattro armonie. Il tempo varia da 112 a 136 BPM e aggiunge note acute con l’aumentare della pressione nemica, con un incremento per i giganti. Il volume rimane sotto gli effetti e cala durante i bonus. Pulsanti, avvisi e record usano brevi suoni sintetizzati originali.

Tutti i suoni condividono il compressore audio. La musica funziona solo durante la partita; pausa, silenziamento e fine corsa fermano le sorgenti. Il sequencer usa l’orologio Web Audio e non mantiene timer in background.

Il manifest esistente e `scripts/prepare-audio.py` documentano e rigenerano soltanto i campioni WAV archiviati del precedente pacchetto, tutti ormai inattivi.

Gli spari condividono una sola voce: estratto di 180 ms con dissolvenza finale e intervallo minimo di 200 ms. Gli eventi aggiuntivi vengono ignorati; i nemici sono udibili solo quando la squadra non sta sparando. Nessuna moltiplicazione del volume per numero di soldati. Il file originale resta intatto. Tecnica: [FMOD Max Instances e Cooldown](https://www.fmod.com/docs/studio/event-macro-controls-reference.html).
