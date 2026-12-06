# Ambienti costieri originali

Quattro modelli GLB generati da `scripts/generate-environment.py`: isola con palme, scogli, faro, avamposto con pontile. Coste organiche con 64 segmenti e 18 anelli, normali interpolate, tronchi curvi, fronde sagomate, rocce arrotondate e edifici modellati. Ogni GLB contiene due geometrie condivise fra le istanze nel gioco; il manifest riporta dimensioni e triangoli.

Sono geometrie 3D originali, senza immagini sostitutive o asset di Top War/terze parti. Restano mesh triangolari, come i normali modelli 3D, ma senza l'aspetto delle precedenti isole a sette lati. Colori per vertice, nessuna texture esterna. Il mare usa uno shader animato separato.

Rigenerazione: `python3 scripts/generate-environment.py` (Python 3, senza dipendenze esterne).
