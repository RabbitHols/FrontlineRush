# Frontline Rush — original soldier models

Two original polygonal 3D assets, generated specifically for this project:

- `soldier-blue.glb`: friendly unit.
- `soldier-red.glb`: enemy unit.

Each GLB is 260,872 bytes, with 6,976 triangles and seven articulated mesh parts. Vertex colors are embedded; no external textures or resources are required. The model faces +Z, uses Y as the up axis, and is approximately 2 units tall. Articulation uses a glTF node hierarchy rather than a weighted humanoid skeleton.

Animation clips included: `Idle`, `Run`, and `Fire`. The in-game renderer instances the geometry and drives those articulated parts using its paused/resumed game clock. The GLB clips remain available when importing into other tools.

Rebuild deterministically with `npm run assets` (Python 3, no external Python packages). The editable source is `scripts/generate-soldiers.py`.

Provenance: original programmatically modeled geometry, based on the general proportions and visual direction supplied by the user. No Top War model, texture, animation, or other third-party asset is included.

Research reference: Quaternius' Toon Shooter Game Kit was considered as an alternative and its CC0 license was verified at https://quaternius.com/packs/toonshootergamekit.html. Its assets are not included in this project, and its license is not applied to these original files.
