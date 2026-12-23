import R from "@dimforge/rapier3d-compat";
import type { Hull } from "./plan";

export const masks = {
  world: 1,
  player: 2,
  camera: 4,
  npc: 8,
  vehicle: 16,
  sensor: 32,
  prop: 64,
};
const { world, player, camera, npc, vehicle, prop } = masks;
const group = (membership: number, filter: number) =>
  (membership << 16) | filter;
const bodyGroup = group(player, world | prop);
const cameraGroup = group(camera, world);
const worldGroup = group(world, player | camera | npc | vehicle);
const propGroup = group(prop, player | camera | npc | vehicle);
const defaultSolverGroups = 4294967295;
const rotScratch = { x: 0, y: 0, z: 0, w: 1 };

type RawVec = ReturnType<typeof R.VectorOps.intoRaw>;
type RawRot = ReturnType<typeof R.RotationOps.intoRaw>;
type RawController = {
  computeColliderMovement(
    dt: number,
    broadPhase: R.BroadPhase["raw"],
    narrowPhase: R.NarrowPhase["raw"],
    bodies: R.RigidBodySet["raw"],
    colliders: R.ColliderSet["raw"],
    colliderHandle: number,
    desiredTranslationDelta: RawVec,
    applyImpulsesToDynamicBodies: boolean,
    characterMass: number | null | undefined,
    filterFlags: number,
    filterGroups: number | null | undefined,
    filterPredicate: (() => boolean) | undefined,
  ): void;
  computedMovement(): RawVec;
  computedGrounded(): boolean;
};

export const dt = 1 / 60;
export class Walker {
  scene = new R.World({ x: 0, y: -9.81, z: 0 });
  controller = this.scene.createCharacterController(0.012);
  body = this.scene.createCollider(
    R.ColliderDesc.capsule(0.54, 0.31).setCollisionGroups(bodyGroup),
  );
  probe = new R.Ball(0.22);
  fall = 0;
  arm = 0;
  private px = 0;
  private py = 0;
  private pz = 0;
  private rawController = (
    this.controller as unknown as { raw: RawController }
  ).raw;
  private rawGravity: RawVec = R.VectorOps.intoRaw({ x: 0, y: -9.81, z: 0 });
  private rawMove: RawVec = R.VectorOps.intoRaw({ x: 0, y: 0, z: 0 });
  private rawCamPos: RawVec = R.VectorOps.intoRaw({ x: 0, y: 0, z: 0 });
  private rawCamDir: RawVec = R.VectorOps.intoRaw({ x: 0, y: 0, z: 0 });
  private rawCamRot: RawRot = R.RotationOps.intoRaw({ x: 0, y: 0, z: 0, w: 1 });
  private rawProbe = this.probe.intoRaw();

  private temporary: {handle:number; hull:Hull}[]=[];
  private raised=false;
  setStage(on:boolean){
    if(this.raised===on)return;
    this.raised=on;
    for(const {handle,hull:h} of this.temporary)
      this.scene.colliders.raw.coSetTranslation(handle,h.x,on?h.y:-200,h.z);
    this.stepScene();
  }
  constructor(hulls: Hull[], temporary:Hull[]=[]) {
    const permanent=hulls.length;
    hulls=hulls.concat(temporary);
    this.scene.timestep = dt;
    const rawColliders = this.scene.colliders.raw;
    const rawBodies = this.scene.bodies.raw;
    const cuboid = new R.Cuboid(0.5, 0.5, 0.5);
    const halfExtents = cuboid.halfExtents;
    // Reuse rawMove (0,0,0), rawCamPos, and rawCamRot (0,0,0,1) while building static hulls.
    const rawZero = this.rawMove;
    const rawTr = this.rawCamPos;
    const rawIdRot = this.rawCamRot;
    const massMode = R.MassPropsMode.Density;
    const combineRule = R.CoefficientCombineRule.Average;
    const activeTypes = R.ActiveCollisionTypes.DEFAULT;
    const activeHooks = R.ActiveHooks.NONE;
    const activeEvents = R.ActiveEvents.NONE;

    for (let i = 0; i < hulls.length; i++) {
      const h = hulls[i]!;
      const thin = Math.min(h.w, h.d) < 0.12 && h.h < 3.2;
      halfExtents.x = h.w * 0.5;
      halfExtents.y = h.h * 0.5;
      halfExtents.z = h.d * 0.5;
      const rawShape = cuboid.intoRaw();
      rawTr.x = h.x;
      rawTr.y = i<permanent?h.y:-200;
      rawTr.z = h.z;

      let rawRot = rawIdRot;
      let freeRot = false;
      if (h.pitch !== 0 || h.roll !== 0) {
        const halfYaw = h.yaw * 0.5;
        const halfPitch = h.pitch * 0.5;
        const halfRoll = h.roll * 0.5;
        const a = Math.sin(halfYaw),
          b = Math.cos(halfYaw),
          c = Math.sin(halfPitch),
          d = Math.cos(halfPitch),
          e = Math.sin(halfRoll),
          f = Math.cos(halfRoll);
        rotScratch.x = b * c * f + a * d * e;
        rotScratch.y = a * d * f - b * c * e;
        rotScratch.z = b * d * e - a * c * f;
        rotScratch.w = b * d * f + a * c * e;
        rawRot = R.RotationOps.intoRaw(rotScratch);
        freeRot = true;
      } else if (h.yaw !== 0) {
        const halfYaw = h.yaw * 0.5;
        rotScratch.x = 0;
        rotScratch.y = Math.sin(halfYaw);
        rotScratch.z = 0;
        rotScratch.w = Math.cos(halfYaw);
        rawRot = R.RotationOps.intoRaw(rotScratch);
        freeRot = true;
      }

      const handle=rawColliders.createCollider(
        true,
        rawShape,
        rawTr,
        rawRot,
        massMode,
        0,
        rawZero,
        rawZero,
        rawIdRot,
        1,
        0.5,
        0,
        combineRule,
        combineRule,
        false,
        thin ? propGroup : worldGroup,
        defaultSolverGroups,
        activeTypes,
        activeHooks,
        activeEvents,
        0,
        0,
        false,
        0,
        rawBodies,
      );
      if(i>=permanent && handle!==undefined)this.temporary.push({handle,hull:h});
      rawShape.free();
      if (freeRot) rawRot.free();
    }

    this.controller.enableAutostep(0.24, 0.16, false);
    this.controller.enableSnapToGround(0.28);
    this.controller.setMaxSlopeClimbAngle(0.74);
    this.controller.setMinSlopeSlideAngle(0.78);
    this.stepScene();
  }

  private stepScene() {
    this.scene.physicsPipeline.raw.step(
      this.rawGravity,
      this.scene.integrationParameters.raw,
      this.scene.islands.raw,
      this.scene.broadPhase.raw,
      this.scene.narrowPhase.raw,
      this.scene.bodies.raw,
      this.scene.colliders.raw,
      this.scene.impulseJoints.raw,
      this.scene.multibodyJoints.raw,
      this.scene.ccdSolver.raw,
    );
  }

  warp(x: number, y: number, z: number) {
    this.arm = this.fall = 0;
    this.px = x;
    this.py = y + 0.89;
    this.pz = z;
    this.scene.colliders.raw.coSetTranslation(
      this.body.handle,
      this.px,
      this.py,
      this.pz,
    );
    this.stepScene();
  }

  copyPosition(out: R.Vector) {
    out.x = this.px;
    out.y = this.py;
    out.z = this.pz;
  }

  step(vx: number, vz: number) {
    this.fall = Math.max(-12, this.fall - 18 * dt);
    this.rawMove.x = vx * dt;
    this.rawMove.y = this.fall * dt;
    this.rawMove.z = vz * dt;
    this.rawController.computeColliderMovement(
      dt,
      this.scene.broadPhase.raw,
      this.scene.narrowPhase.raw,
      this.scene.bodies.raw,
      this.scene.colliders.raw,
      this.body.handle,
      this.rawMove,
      false,
      null,
      0,
      bodyGroup,
      undefined,
    );
    const m = this.rawController.computedMovement();
    const mx = m.x,
      my = m.y,
      mz = m.z;
    m.free();
    if (this.rawController.computedGrounded()) this.fall = -0.55;
    this.px += mx;
    this.py += my;
    this.pz += mz;
    this.scene.colliders.raw.coSetTranslation(
      this.body.handle,
      this.px,
      this.py,
      this.pz,
    );
    this.stepScene();
  }

  cameraDistance(p: R.Vector, dir: R.Vector, delta: number, reach = 3.5) {
    this.rawCamPos.x = p.x;
    this.rawCamPos.y = p.y;
    this.rawCamPos.z = p.z;
    this.rawCamDir.x = dir.x;
    this.rawCamDir.y = dir.y;
    this.rawCamDir.z = dir.z;
    const hit = this.scene.broadPhase.raw.castShape(
      this.scene.narrowPhase.raw,
      this.scene.bodies.raw,
      this.scene.colliders.raw,
      this.rawCamPos,
      this.rawCamRot,
      this.rawCamDir,
      this.rawProbe,
      0,
      reach,
      true,
      0,
      cameraGroup,
      this.body.handle,
      undefined,
      undefined!,
    );
    let safe = reach;
    if (hit) {
      safe = Math.max(0, hit.time_of_impact() - 0.08);
      hit.free();
    }
    this.arm = Math.min(
      safe,
      this.arm + (safe - this.arm) * (1 - Math.exp(-delta * 7)),
    );
    return this.arm;
  }

  dispose() {
    this.rawGravity.free();
    this.rawMove.free();
    this.rawCamPos.free();
    this.rawCamDir.free();
    this.rawCamRot.free();
    this.rawProbe.free();
    this.scene.free();
  }
}

let initPromise: Promise<void> | undefined;
let initialized = false;

export async function createWalker(hulls: Hull[], temporary:Hull[]=[]) {
  if (!initialized) {
    await (initPromise ??= R.init().then(() => {
      initialized = true;
    }));
  }
  return new Walker(hulls,temporary);
}
