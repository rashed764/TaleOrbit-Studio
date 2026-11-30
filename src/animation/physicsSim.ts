import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export const PHYSICS_TIMESTEP = 1 / 30;
export const EJECTA_START_FRAME = 844; // Scene 05 eruption onset (~p = 0.18)
export const EJECTA_END_FRAME = 1013; // Scene 05 end frame (exclusive)
export const EJECTA_FRAME_COUNT = EJECTA_END_FRAME - EJECTA_START_FRAME; // 169 frames
export const EJECTA_BODY_COUNT = 24;
export const DEFAULT_PHYSICS_SEED = 18150410; // April 10, 1815 Tambora climax

/** Deterministic Mulberry32 PRNG */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface EjectaSpec {
  id: number;
  spawnDelayFrames: number;
  radius: number;
  spawnPos: [number, number, number];
  launchVel: [number, number, number];
  angVel: [number, number, number];
}

export interface BakedPhysicsSimulation {
  engine: 'rapier3d-compat' | 'analytical_ballistic_fallback';
  seed: number;
  timestepSec: number;
  startFrame: number;
  frameCount: number;
  bodyCount: number;
  radii: Float32Array;
  /** Stride 8 per body per frame: [x, y, z, qx, qy, qz, qw, active] */
  transforms: Float32Array;
}

const STRIDE = 8;

function generateEjectaSpecs(seed: number): EjectaSpec[] {
  const rng = mulberry32(seed);
  const specs: EjectaSpec[] = [];
  for (let i = 0; i < EJECTA_BODY_COUNT; i++) {
    const angle = (i / EJECTA_BODY_COUNT) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const radialOffset = 0.12 + rng() * 0.48;
    const speedOut = 2.1 + rng() * 3.5;
    const speedUp = 6.0 + rng() * 6.8;
    const radius = 0.13 + rng() * 0.18;
    const spawnDelayFrames = (i % 6) * 11 + Math.floor(rng() * 10);

    specs.push({
      id: i,
      spawnDelayFrames,
      radius,
      spawnPos: [
        Math.cos(angle) * radialOffset,
        4.85 + rng() * 0.35,
        Math.sin(angle) * radialOffset,
      ],
      launchVel: [
        Math.cos(angle) * speedOut,
        speedUp,
        Math.sin(angle) * speedOut,
      ],
      angVel: [
        (rng() - 0.5) * 9,
        (rng() - 0.5) * 9,
        (rng() - 0.5) * 9,
      ],
    });
  }
  return specs;
}

let rapierInitPromise: Promise<void> | null = null;
let cachedRapierBake: BakedPhysicsSimulation | null = null;

async function ensureRapierInitialized(): Promise<void> {
  if (!rapierInitPromise) {
    rapierInitPromise = RAPIER.init();
  }
  await rapierInitPromise;
}

/**
 * Runs a deterministic fixed-timestep Rapier 3D rigid-body simulation of volcanic
 * ejecta boulders colliding against Mount Tambora's stepped cone and island floor,
 * baking all frame transforms for instant deterministic frame scrubbing.
 */
export async function bakeVolcanicEjectaWithRapier(
  seed = DEFAULT_PHYSICS_SEED,
): Promise<BakedPhysicsSimulation> {
  await ensureRapierInitialized();

  const specs = generateEjectaSpecs(seed);
  const transforms = new Float32Array(EJECTA_FRAME_COUNT * EJECTA_BODY_COUNT * STRIDE);
  const radii = new Float32Array(EJECTA_BODY_COUNT);
  for (let i = 0; i < EJECTA_BODY_COUNT; i++) {
    radii[i] = specs[i].radius;
  }

  const world = new RAPIER.World({ x: 0.0, y: -9.81, z: 0.0 });
  world.timestep = PHYSICS_TIMESTEP;

  // Static ocean / island floor collider (y = 0)
  const oceanBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(40, 0.5, 40).setFriction(0.8).setRestitution(0.25), oceanBody);

  // Island platform collider (cylinder radius ~7.8..10.2, top y=1.0)
  const islandBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, 0.45, 0));
  world.createCollider(RAPIER.ColliderDesc.cylinder(0.55, 8.2).setFriction(0.85).setRestitution(0.28), islandBody);

  // Mount Tambora volcano stepped cone colliders matching worldBuilder volcanoProfile
  const coneTiers: { y: number; halfH: number; r: number }[] = [
    { y: 1.4, halfH: 0.6, r: 4.5 },
    { y: 2.8, halfH: 0.8, r: 2.9 },
    { y: 4.15, halfH: 0.65, r: 1.7 },
  ];
  for (const tier of coneTiers) {
    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, tier.y, 0));
    world.createCollider(
      RAPIER.ColliderDesc.cylinder(tier.halfH, tier.r).setFriction(0.75).setRestitution(0.32),
      rb,
    );
  }

  const activeBodies: (RAPIER.RigidBody | null)[] = new Array(EJECTA_BODY_COUNT).fill(null);

  for (let f = 0; f < EJECTA_FRAME_COUNT; f++) {
    for (let i = 0; i < EJECTA_BODY_COUNT; i++) {
      const sp = specs[i];
      if (f === sp.spawnDelayFrames && !activeBodies[i]) {
        const desc = RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(sp.spawnPos[0], sp.spawnPos[1], sp.spawnPos[2])
          .setLinvel(sp.launchVel[0], sp.launchVel[1], sp.launchVel[2])
          .setAngvel({ x: sp.angVel[0], y: sp.angVel[1], z: sp.angVel[2] })
          .setLinearDamping(0.08)
          .setAngularDamping(0.12);
        const body = world.createRigidBody(desc);
        world.createCollider(
          RAPIER.ColliderDesc.ball(sp.radius).setRestitution(0.34).setFriction(0.78).setDensity(2.4),
          body,
        );
        activeBodies[i] = body;
      }
    }

    world.step();

    for (let i = 0; i < EJECTA_BODY_COUNT; i++) {
      const base = (f * EJECTA_BODY_COUNT + i) * STRIDE;
      const body = activeBodies[i];
      if (!body) {
        transforms[base + 7] = 0;
        continue;
      }
      const tr = body.translation();
      const rot = body.rotation();
      transforms[base] = tr.x;
      transforms[base + 1] = tr.y;
      transforms[base + 2] = tr.z;
      transforms[base + 3] = rot.x;
      transforms[base + 4] = rot.y;
      transforms[base + 5] = rot.z;
      transforms[base + 6] = rot.w;
      transforms[base + 7] = 1;
    }
  }

  world.free();

  return {
    engine: 'rapier3d-compat',
    seed,
    timestepSec: PHYSICS_TIMESTEP,
    startFrame: EJECTA_START_FRAME,
    frameCount: EJECTA_FRAME_COUNT,
    bodyCount: EJECTA_BODY_COUNT,
    radii,
    transforms,
  };
}

/**
 * Synchronous deterministic ballistic fallback used only until async WASM Rapier bake resolves.
 */
export function buildAnalyticalBallisticSimulation(
  seed = DEFAULT_PHYSICS_SEED,
): BakedPhysicsSimulation {
  const specs = generateEjectaSpecs(seed);
  const transforms = new Float32Array(EJECTA_FRAME_COUNT * EJECTA_BODY_COUNT * STRIDE);
  const radii = new Float32Array(EJECTA_BODY_COUNT);
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();

  for (let i = 0; i < EJECTA_BODY_COUNT; i++) {
    radii[i] = specs[i].radius;
  }

  for (let f = 0; f < EJECTA_FRAME_COUNT; f++) {
    for (let i = 0; i < EJECTA_BODY_COUNT; i++) {
      const sp = specs[i];
      const base = (f * EJECTA_BODY_COUNT + i) * STRIDE;
      if (f < sp.spawnDelayFrames) {
        transforms[base + 7] = 0;
        continue;
      }
      const dt = (f - sp.spawnDelayFrames) * PHYSICS_TIMESTEP;
      const x = sp.spawnPos[0] + sp.launchVel[0] * dt;
      const rawY = sp.spawnPos[1] + sp.launchVel[1] * dt - 0.5 * 9.81 * dt * dt;
      const z = sp.spawnPos[2] + sp.launchVel[2] * dt;
      const floorY = Math.max(0.2 + sp.radius, 4.9 - Math.hypot(x, z) * 0.68);
      const y = Math.max(floorY, rawY);

      euler.set(sp.angVel[0] * dt, sp.angVel[1] * dt, sp.angVel[2] * dt);
      q.setFromEuler(euler);

      transforms[base] = x;
      transforms[base + 1] = y;
      transforms[base + 2] = z;
      transforms[base + 3] = q.x;
      transforms[base + 4] = q.y;
      transforms[base + 5] = q.z;
      transforms[base + 6] = q.w;
      transforms[base + 7] = 1;
    }
  }

  return {
    engine: 'analytical_ballistic_fallback',
    seed,
    timestepSec: PHYSICS_TIMESTEP,
    startFrame: EJECTA_START_FRAME,
    frameCount: EJECTA_FRAME_COUNT,
    bodyCount: EJECTA_BODY_COUNT,
    radii,
    transforms,
  };
}

export async function getOrBakeRapierSimulation(): Promise<BakedPhysicsSimulation> {
  if (!cachedRapierBake) {
    cachedRapierBake = await bakeVolcanicEjectaWithRapier(DEFAULT_PHYSICS_SEED);
  }
  return cachedRapierBake;
}

export function sampleBakedEjecta(
  sim: BakedPhysicsSimulation,
  bodyIndex: number,
  absFrame: number,
  outPos: THREE.Vector3,
  outQuat: THREE.Quaternion,
): boolean {
  const localFrame = Math.floor(absFrame - sim.startFrame);
  if (
    localFrame < 0 ||
    localFrame >= sim.frameCount ||
    bodyIndex < 0 ||
    bodyIndex >= sim.bodyCount
  ) {
    return false;
  }
  const base = (localFrame * sim.bodyCount + bodyIndex) * STRIDE;
  if (sim.transforms[base + 7] < 0.5) {
    return false;
  }
  outPos.set(sim.transforms[base], sim.transforms[base + 1], sim.transforms[base + 2]);
  outQuat.set(
    sim.transforms[base + 3],
    sim.transforms[base + 4],
    sim.transforms[base + 5],
    sim.transforms[base + 6],
  );
  return true;
}

// =========================================================================
// 1919 BOSTON MOLASSES TANK RUPTURE — RAPIER 3D STEEL PLATE & RIVET DEBRIS
// =========================================================================
export const MOLASSES_DEBRIS_START_FRAME = 900; // Exact 30.00s tank rupture instant (zero premature debris at 00:29.76)
export const MOLASSES_DEBRIS_END_FRAME = 1029; // Scene 05 end frame (exclusive)
export const MOLASSES_DEBRIS_FRAME_COUNT = MOLASSES_DEBRIS_END_FRAME - MOLASSES_DEBRIS_START_FRAME; // 129 frames
export const MOLASSES_DEBRIS_COUNT = 26;
export const MOLASSES_PHYSICS_SEED = 19190115;

let cachedMolassesRapierBake: BakedPhysicsSimulation | null = null;

function generateMolassesDebrisSpecs(seed: number): EjectaSpec[] {
  const rng = mulberry32(seed);
  const specs: EjectaSpec[] = [];
  for (let i = 0; i < MOLASSES_DEBRIS_COUNT; i++) {
    // Blast erupts east/southeast off tank seam (-1.3, y, -10.2) into Commercial Street
    const isSteelPlate = i < 12;
    const angle = -0.3 + (rng() - 0.5) * 1.15; // Fan toward +x and +z Commercial Street
    const speedOut = isSteelPlate ? 3.8 + rng() * 4.2 : 4.6 + rng() * 5.0;
    const speedUp = isSteelPlate ? 3.2 + rng() * 3.6 : 4.0 + rng() * 4.4;
    const radius = isSteelPlate ? 0.42 + rng() * 0.24 : 0.085 + rng() * 0.06;
    const spawnDelayFrames = (i % 5) * 3 + Math.floor(rng() * 4);

    specs.push({
      id: i,
      spawnDelayFrames,
      radius,
      spawnPos: [
        -1.35 + (rng() - 0.5) * 0.75,
        1.05 + rng() * 2.35,
        -10.1 + (rng() - 0.5) * 2.1,
      ],
      launchVel: [
        Math.cos(angle) * speedOut,
        speedUp,
        Math.sin(angle) * speedOut + 2.4,
      ],
      angVel: [
        (rng() - 0.5) * 11,
        (rng() - 0.5) * 11,
        (rng() - 0.5) * 11,
      ],
    });
  }
  return specs;
}

/**
 * Runs a deterministic fixed-timestep Rapier 3D simulation of torn steel tank plates
 * and sheared rivets erupting onto Commercial Street and colliding with Engine 31,
 * railway piers, and cobblestones.
 */
export async function bakeMolassesRuptureWithRapier(
  seed = MOLASSES_PHYSICS_SEED,
): Promise<BakedPhysicsSimulation> {
  await ensureRapierInitialized();

  const specs = generateMolassesDebrisSpecs(seed);
  const transforms = new Float32Array(
    MOLASSES_DEBRIS_FRAME_COUNT * MOLASSES_DEBRIS_COUNT * STRIDE,
  );
  const radii = new Float32Array(MOLASSES_DEBRIS_COUNT);
  for (let i = 0; i < MOLASSES_DEBRIS_COUNT; i++) {
    radii[i] = specs[i].radius;
  }

  const world = new RAPIER.World({ x: 0.0, y: -9.81, z: 0.0 });
  world.timestep = PHYSICS_TIMESTEP;

  // Commercial Street cobblestones floor (y = 0)
  const streetBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0));
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(40, 0.5, 40).setFriction(0.82).setRestitution(0.24),
    streetBody,
  );

  // Engine 31 firehouse wall collider (-6.8, 1.9, -2.5)
  const engine31Body = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(-6.8, 1.9, -2.5),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(2.0, 1.9, 2.0).setFriction(0.8).setRestitution(0.28),
    engine31Body,
  );

  // Elevated Railway steel piers along x = 4.6
  for (const pz of [-12, -4, 4, 12]) {
    const pier = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(4.6, 2.7, pz));
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.35, 2.7, 0.35).setFriction(0.75).setRestitution(0.35),
      pier,
    );
  }

  // East brick tenements along x = 9.5
  const tenementsBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(9.5, 3.0, 0),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(1.7, 3.0, 18.0).setFriction(0.8).setRestitution(0.25),
    tenementsBody,
  );

  const activeBodies: (RAPIER.RigidBody | null)[] = new Array(MOLASSES_DEBRIS_COUNT).fill(null);

  for (let f = 0; f < MOLASSES_DEBRIS_FRAME_COUNT; f++) {
    for (let i = 0; i < MOLASSES_DEBRIS_COUNT; i++) {
      const sp = specs[i];
      if (f === sp.spawnDelayFrames && !activeBodies[i]) {
        const desc = RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(sp.spawnPos[0], sp.spawnPos[1], sp.spawnPos[2])
          .setLinvel(sp.launchVel[0], sp.launchVel[1], sp.launchVel[2])
          .setAngvel({ x: sp.angVel[0], y: sp.angVel[1], z: sp.angVel[2] })
          .setLinearDamping(0.12)
          .setAngularDamping(0.18);
        const body = world.createRigidBody(desc);
        const collider =
          i < 12
            ? RAPIER.ColliderDesc.cuboid(sp.radius * 1.15, sp.radius * 0.08, sp.radius * 0.95)
            : RAPIER.ColliderDesc.ball(sp.radius);
        world.createCollider(
          collider.setRestitution(0.26).setFriction(0.8).setDensity(7.2),
          body,
        );
        activeBodies[i] = body;
      }
    }

    world.step();

    for (let i = 0; i < MOLASSES_DEBRIS_COUNT; i++) {
      const base = (f * MOLASSES_DEBRIS_COUNT + i) * STRIDE;
      const body = activeBodies[i];
      if (!body) {
        transforms[base + 7] = 0;
        continue;
      }
      const tr = body.translation();
      const rot = body.rotation();
      transforms[base] = tr.x;
      transforms[base + 1] = tr.y;
      transforms[base + 2] = tr.z;
      transforms[base + 3] = rot.x;
      transforms[base + 4] = rot.y;
      transforms[base + 5] = rot.z;
      transforms[base + 6] = rot.w;
      transforms[base + 7] = 1;
    }
  }

  world.free();

  return {
    engine: 'rapier3d-compat',
    seed,
    timestepSec: PHYSICS_TIMESTEP,
    startFrame: MOLASSES_DEBRIS_START_FRAME,
    frameCount: MOLASSES_DEBRIS_FRAME_COUNT,
    bodyCount: MOLASSES_DEBRIS_COUNT,
    radii,
    transforms,
  };
}

export function buildAnalyticalMolassesDebris(
  seed = MOLASSES_PHYSICS_SEED,
): BakedPhysicsSimulation {
  const specs = generateMolassesDebrisSpecs(seed);
  const transforms = new Float32Array(
    MOLASSES_DEBRIS_FRAME_COUNT * MOLASSES_DEBRIS_COUNT * STRIDE,
  );
  const radii = new Float32Array(MOLASSES_DEBRIS_COUNT);
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();

  for (let i = 0; i < MOLASSES_DEBRIS_COUNT; i++) {
    radii[i] = specs[i].radius;
  }

  for (let f = 0; f < MOLASSES_DEBRIS_FRAME_COUNT; f++) {
    for (let i = 0; i < MOLASSES_DEBRIS_COUNT; i++) {
      const sp = specs[i];
      const base = (f * MOLASSES_DEBRIS_COUNT + i) * STRIDE;
      if (f < sp.spawnDelayFrames) {
        transforms[base + 7] = 0;
        continue;
      }
      const dt = (f - sp.spawnDelayFrames) * PHYSICS_TIMESTEP;
      const x = Math.min(7.2, sp.spawnPos[0] + sp.launchVel[0] * dt * 0.9);
      const rawY = sp.spawnPos[1] + sp.launchVel[1] * dt - 0.5 * 9.81 * dt * dt;
      const z = sp.spawnPos[2] + sp.launchVel[2] * dt * 0.9;
      const floorY = sp.radius * 0.45 + 0.05;
      const y = Math.max(floorY, rawY);

      const spinScale = rawY <= floorY ? 0.12 : 1;
      euler.set(
        sp.angVel[0] * dt * spinScale,
        sp.angVel[1] * dt * spinScale,
        sp.angVel[2] * dt * spinScale,
      );
      q.setFromEuler(euler);

      transforms[base] = x;
      transforms[base + 1] = y;
      transforms[base + 2] = z;
      transforms[base + 3] = q.x;
      transforms[base + 4] = q.y;
      transforms[base + 5] = q.z;
      transforms[base + 6] = q.w;
      transforms[base + 7] = 1;
    }
  }

  return {
    engine: 'analytical_ballistic_fallback',
    seed,
    timestepSec: PHYSICS_TIMESTEP,
    startFrame: MOLASSES_DEBRIS_START_FRAME,
    frameCount: MOLASSES_DEBRIS_FRAME_COUNT,
    bodyCount: MOLASSES_DEBRIS_COUNT,
    radii,
    transforms,
  };
}

export async function getOrBakeMolassesRapierSimulation(): Promise<BakedPhysicsSimulation> {
  if (!cachedMolassesRapierBake) {
    cachedMolassesRapierBake = await bakeMolassesRuptureWithRapier(MOLASSES_PHYSICS_SEED);
  }
  return cachedMolassesRapierBake;
}
