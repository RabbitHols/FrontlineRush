# Frontline Rush — props

From the [Quaternius Toon Shooter Game Kit](https://quaternius.com/packs/toonshootergamekit.html) (December 2022), CC0. See Quaternius-LICENSE.txt. The files are the originals, unchanged and renamed:

| File | Original | Use |
| --- | --- | --- |
| container-small.gltf | Environment/Container_Small.gltf | shootable reward crates |
| barrier-large.gltf | Environment/Barrier_Large.gltf | barricade holding the horde |
| sack-trench.gltf | Environment/SackTrench.gltf | sandbags at the barricade base |
| gas-tank.gltf | Environment/GasTank.gltf | shootable explosive cylinders |
| pallet.gltf | Environment/Pallet.gltf | sparse roadside service bays |
| traffic-cone.gltf | Environment/TrafficCone.gltf | roadside accents |
| tank.gltf | Environment/Tank.gltf | allied tank and its crate |

Originals, the mirror commit and download URLs: `resources/quaternius-toon-shooter` (sources.json). Container body paint changes by reward and flashes gold on impact; metal details keep the original material. Geometry is shared and fitted to the gameplay bounds. Decorative assets are instanced. If a container fails to load, a simple box is used.
