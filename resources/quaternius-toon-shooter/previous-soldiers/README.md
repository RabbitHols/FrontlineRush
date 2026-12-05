# Frontline Rush soldier models

Original articulated soldier bodies with Kenney Blaster Kit 2.1 weapons (CC0).
See Kenney-LICENSE.txt. Source: https://kenney.nl/assets/blaster-kit

Blue soldiers have base (blaster-a), piercing (blaster-e), heavy (blaster-g), rapid (blaster-b), shotgun (blaster-j), sniper (blaster-r), and grenade launcher (blaster-l) variants. Red soldiers use blaster-a. Each has a reduced-detail crowd variant. Exact sizes and triangle counts are recorded in manifest.json.

Palette textures are baked into linear vertex colours, so the generated GLBs require no external textures. Models face +Z, use Y up, and include Idle, Run and Fire clips. The crowd renderer shares geometry and animates instances with the game clock.

Rebuild with Python 3: `python3 scripts/generate-soldiers.py`. No Python packages are needed. Source assets and their original license are retained in resources/kenney-blaster-kit; scripts/blaster-geometry.py imports their geometry and palette.
