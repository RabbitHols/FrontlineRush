import { AssetContainer, Scene, SceneLoader, TransformNode, Vector3 } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

type Rig = { leftLeg: TransformNode; rightLeg: TransformNode; leftArm: TransformNode; rightArm: TransformNode; head: TransformNode; weapon: TransformNode; weaponPosition: Vector3 };
/** Reusable original polygon assets. Geometry and materials are shared by instances. */
export class SoldierAssets {
  private blue!: AssetContainer;
  private red!: AssetContainer;
  private heavy!: AssetContainer;
  private rigs = new WeakMap<TransformNode, Rig>();
  private id = 0;
  constructor(private scene: Scene) {}
  async load() {
    [this.blue, this.red, this.heavy] = await Promise.all(['blue', 'red', 'blue-heavy'].map(team =>
      SceneLoader.LoadAssetContainerAsync(`${import.meta.env.BASE_URL}assets/soldiers/`, `soldier-${team}.glb`, this.scene)));
  }
  create(enemy = false, heavy = false) {
    const prefix = `soldier-${this.id++}:`;
    const entries = (enemy ? this.red : heavy ? this.heavy : this.blue).instantiateModelsToScene(name => prefix + name, false, {doNotInstantiate: false});
    const root = new TransformNode(enemy ? 'red-soldier' : 'blue-soldier', this.scene);
    for (const node of entries.rootNodes) node.parent = root;
    // Runtime motion uses the game's own clock, which obeys YouTube pause/resume.
    // The exported GLBs also contain standalone animation clips for DCC/game tools.
    for (const animation of entries.animationGroups) animation.dispose();
    const part = (name: string) => root.getDescendants().find(node => node.name === prefix + name) as TransformNode;
    const weapon = part('weapon');
    this.rigs.set(root, {leftLeg:part('left-leg'),rightLeg:part('right-leg'),leftArm:part('left-arm'),rightArm:part('right-arm'),head:part('head'),weapon,weaponPosition:weapon.position.clone()});
    root.metadata = {asset: `soldier-${enemy ? 'red' : 'blue'}.glb`};
    return root;
  }
  animate(root: TransformNode, time: number, running: boolean, firing: boolean, strideScale = 1) {
    const rig = this.rigs.get(root);
    if (!rig) return;
    const stride = running ? Math.sin(time * 10) : 0;
    for (const part of [rig.leftLeg, rig.rightLeg, rig.leftArm, rig.rightArm, rig.head]) part.rotationQuaternion = null;
    rig.leftLeg.rotation.x = stride * .52 * strideScale;
    rig.rightLeg.rotation.x = -stride * .52 * strideScale;
    rig.leftArm.rotation.x = stride * .06;
    rig.rightArm.rotation.x = -stride * .04;
    rig.head.rotation.z = running ? Math.sin(time * 5) * .025 : Math.sin(time * 2) * .018;
    rig.weapon.position.copyFrom(rig.weaponPosition);
    if (firing) rig.weapon.position.z -= Math.max(0, Math.sin(time * Math.PI * 2 / .18)) * .07;
  }
}
