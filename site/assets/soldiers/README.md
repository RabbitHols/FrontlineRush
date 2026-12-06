# Frontline Rush — Toon Shooter soldiers

Adapted from [Quaternius Toon Shooter Game Kit](https://quaternius.com/packs/toonshootergamekit.html), CC0. See Quaternius-LICENSE.txt. Blue/red uniforms replace the original palette; each soldier includes its original skinned body, head, shoulder pads and attached weapon.

Loadouts: base AK, piercing Sniper_2, heavy ShortCannon, rapid SMG, shotgun Shotgun, sniper Sniper, grenade GrenadeLauncher. Red soldiers use AK. All eight GLBs retain 17 native animation clips and the same 43-bone skeleton. Run_Gun is named Run, Run is Sprint, Idle_Shoot is Fire and Run_Shoot is RunFire.

Crowds share one mesh per loadout and a GPU bone-matrix atlas (`toon-animations.bin` / `.json`), sampled from Idle, Run, Fire, RunFire, Death and HitReact at 60 fps. Individual giants and the model preview sample the original GLB clips. Both paths use the game clock. Helmets carry their team colour for readability from above. Each loadout has one crowd mesh shared by its troops; distant enemies use the 276-triangle procedural figure in `src/distant-crowd.ts`, with vertex colours and GPU leg motion at the same grounded height. Exact sizes and triangle counts are in manifest.json.

Rebuild offline with Python 3 and NumPy: `python3 scripts/prepare-toon-soldiers.py`. Validate the atlas against Babylon's native skeletal animation with `node scripts/toon-assets-check.mjs`.

Original source files, download URLs, pinned mirror commit and hashes are in `resources/quaternius-toon-shooter`. The official Drive download was quota-limited, so the source assets were retrieved from the documented public mirror. The mirror license note records the CC0 license on the author's official page.

The previous soldiers are archived in `resources/quaternius-toon-shooter/previous-soldiers` for comparison/restoration. The legacy `scripts/generate-soldiers.py` and Kenney license apply to that older version, not the current Toon Shooter soldiers.
