# Projectile effects

Four original PNG textures from [Kenney Particle Pack 1.1](https://kenney.nl/assets/particle-pack), licensed CC0. See LICENSE.txt. Files are copied unchanged; tint, opacity, orientation and timing are applied at runtime in `src/combat-effects.ts`.

- `trace_02.png`: narrow, warm projectile trails, aligned with travel direction.
- `muzzle_02.png`: brief muzzle flame (75 ms).
- `star_01.png`: impact flash (120 ms).
- `smoke_03.png`: low-opacity muzzle/impact smoke (240–300 ms).

The small pointed bullet meshes are built in code. They depict the projectile without a cartridge casing. Grenades are separate olive metal projectiles and retain the simulation's arc. Hostile tracers are orange for readability. Shot speed, damage and collisions remain controlled by the game simulation. Ordinary volleys alternate shooters along the circular squad’s front arc in a changing order, with irregular launch gaps inside the same volley interval (`src/volley.ts`). Shot count and total damage per volley are preserved. Trace length, width and opacity vary slightly per projectile, deterministically, without frame-to-frame flicker. Grenade launch scheduling is unchanged.

Trails and decorative effects use GPU instances. Flash, impact and smoke counts are capped at 40/64/48. Timers use the game's update delta; pause and reset freeze/clear the effects. The PNG alpha channel supplies the falloff; depth testing remains enabled, without transparent depth writes.

Source copies and pinned download URLs with Git blob hashes are in `resources/kenney-particle-pack/sources.json`. The official page returned HTTP 403 to the local download client, so files were downloaded from Calinou's public mirror. The CC0 license was also verified on Kenney's official page. No conversion/build step is required for these PNGs.

Visual references, consulted 2026-12-05:

- [Last War official Google Play screenshots](https://play.google.com/store/apps/details?hl=en-us&id=com.fun.lastwar.gp): the bridge screenshot uses slim yellow tracers, a muzzle flash and brief impact bursts. This is a visual reference only; no Last War files are distributed in the game and its implementation is not inferred from the image.
- [Unity Creator Kit FPS manual](https://connect-prd-cdn.unity.com/20200317/7a981784-430a-4a3c-8423-302fe220e6d7/Creator%20Kit%20FPS%20_%20Manual.pdf), pp. 9–13: weapon-end emitters, separate muzzle/impact effects and a visual ray trail. Our game retains its travelling projectiles.

Check with `GAME_URL=http://127.0.0.1:5181 node scripts/projectile-effects-check.mjs`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` if needed. Screenshots and checks are saved under `artifacts/projectiles/`. Browser viewport checks do not measure performance on physical phones.
