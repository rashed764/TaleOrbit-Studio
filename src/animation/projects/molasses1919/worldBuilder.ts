import * as THREE from 'three';
import { createStylizedPbrMaps } from '../../assetPipeline';
import type { CameraEvaluation } from '../../cameraChoreography';
import {
  MOLASSES_DEBRIS_COUNT,
  MOLASSES_DEBRIS_START_FRAME,
  buildAnalyticalMolassesDebris,
  sampleBakedEjecta,
  type BakedPhysicsSimulation,
} from '../../physicsSim';
import { createContactShadowTexture, createParticleSpriteTexture } from '../../proceduralTextures';
import { evaluateMolassesCameraChoreography } from './cameraChoreography';
import {
  resolveMolassesRuntimeState,
  type MolassesCharId,
  type MolassesPropId,
} from './continuity';
import {
  createBrickWallTexture,
  createBlueprintGridTexture,
  createCobbleStreetTexture,
  createHarborWaterTexture,
  createMolassesSurfaceTexture,
  createRivetedSteelTexture,
  createWarehouseWoodTexture,
} from './proceduralTextures';
import { lerp, smoothstep, type MolassesTimelineEvaluation } from './timeline';

const INK_COLOR = 0x351f22;

function addInkEdges(mesh: THREE.Mesh, thresholdAngle = 28): void {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color: INK_COLOR, transparent: true, opacity: 0.72 }),
  );
  mesh.add(line);
}

/**
 * Builds a genuinely thin, curved sheet-metal hull plate geometry (arc segment)
 * so tank rupture fragments unmistakably read as torn curved boiler steel rather than bricks.
 */
function createCurvedSteelPlateGeometry(
  radius: number,
  arcAngle: number,
  height: number,
  thickness: number,
): THREE.BufferGeometry {
  const segW = 6;
  const segH = 3;
  const shape = new THREE.Shape();
  const innerR = radius - thickness * 0.5;
  const outerR = radius + thickness * 0.5;
  const halfA = arcAngle * 0.5;

  shape.moveTo(Math.cos(-halfA) * outerR, Math.sin(-halfA) * outerR);
  for (let i = 1; i <= segW; i++) {
    const a = -halfA + (i / segW) * arcAngle;
    shape.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
  }
  for (let i = segW; i >= 0; i--) {
    const a = -halfA + (i / segW) * arcAngle;
    shape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: segH,
  });
  geo.rotateX(Math.PI / 2);
  geo.center();
  return geo;
}

export interface MolassesActorAnchor {
  id: MolassesCharId | 'HORSE-01';
  worldPos: THREE.Vector3;
  visible: boolean;
  submergedMeters?: number;
  anchorMode?: 'feet' | 'waist_at_waterline';
}

export interface MolassesWorldHandles {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  actorAnchors: MolassesActorAnchor[];
  activeProps: Partial<Record<MolassesPropId, { visible: boolean; state: string }>>;
  bloomObjects: THREE.Object3D[];
  cameraLens: CameraEvaluation;
  dofTargetWorld: THREE.Vector3;
  physicsEngine: BakedPhysicsSimulation['engine'];
  setPhysicsSimulation: (sim: BakedPhysicsSimulation) => void;
  callouts: {
    id: string;
    label: string;
    sublabel?: string;
    worldPos: THREE.Vector3;
    visible: boolean;
  }[];
  updateForEvaluation: (ev: MolassesTimelineEvaluation) => void;
  dispose: () => void;
}

export function buildMolassesWorld(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): MolassesWorldHandles {
  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(0x8ea3b5);
  scene.background = skyColor.clone();
  const fog = new THREE.FogExp2(0x8ea3b5, 0.012);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(54, 1080 / 1920, 0.1, 260);

  // Cool North Atlantic sky fill + warm winter harbor sun key
  const hemiLight = new THREE.HemisphereLight(0xd4e2ee, 0x3a322e, 0.96);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffdfb8, 1.8);
  keyLight.position.set(-10, 13, 12);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 54;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xa7c4de, 0.65);
  rimLight.position.set(10, 8, -14);
  scene.add(rimLight);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const contactTex = createContactShadowTexture();
  const particleTex = createParticleSpriteTexture('#ffffff');
  const cobbleTex = createCobbleStreetTexture();
  cobbleTex.anisotropy = maxAniso;
  const brickTex = createBrickWallTexture('#8A4438', '#B8AC9B');
  brickTex.anisotropy = maxAniso;
  const darkBrickTex = createBrickWallTexture('#643A33', '#968B7E');
  darkBrickTex.anisotropy = maxAniso;
  const ochreBrickTex = createBrickWallTexture('#7B523F', '#B2A596');
  ochreBrickTex.anisotropy = maxAniso;
  const steelTankTex = createRivetedSteelTexture();
  steelTankTex.anisotropy = maxAniso;
  const harborTex = createHarborWaterTexture();
  harborTex.anisotropy = maxAniso;
  const blueprintTex = createBlueprintGridTexture();
  blueprintTex.anisotropy = maxAniso;
  const molassesTex = createMolassesSurfaceTexture();
  molassesTex.anisotropy = maxAniso;
  const warehouseWoodTex = createWarehouseWoodTexture();
  warehouseWoodTex.anisotropy = maxAniso;
  const steelPbr = createStylizedPbrMaps({ variant: 'weathered_stone', repeat: 2 });

  const disposables: { dispose: () => void }[] = [
    contactTex,
    particleTex,
    cobbleTex,
    brickTex,
    darkBrickTex,
    ochreBrickTex,
    steelTankTex,
    harborTex,
    blueprintTex,
    molassesTex,
    warehouseWoodTex,
    steelPbr,
  ];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  // =========================================================================
  // ENV-01: BOSTON NORTH END · 529 COMMERCIAL STREET & WATERFRONT
  // =========================================================================
  const env01Group = new THREE.Group();
  scene.add(env01Group);

  // Extended wharf / city base terrain
  const baseGround = new THREE.Mesh(
    track(new THREE.PlaneGeometry(180, 180)),
    track(new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.92 })),
  );
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.y = -0.02;
  baseGround.receiveShadow = true;
  env01Group.add(baseGround);

  // Boston Harbor waterfront behind tank lot (z < -16.5)
  const harborWater = new THREE.Mesh(
    track(new THREE.PlaneGeometry(180, 84)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: harborTex,
        roughness: 0.28,
        metalness: 0.22,
      }),
    ),
  );
  harborWater.rotation.x = -Math.PI / 2;
  harborWater.position.set(0, -0.18, -58);
  env01Group.add(harborWater);

  // Wooden wharf bulkhead & timber pilings separating tank yard from Boston Harbor
  const timberMat = track(new THREE.MeshStandardMaterial({ color: 0x574031, roughness: 0.88 }));
  const wharfBulkhead = new THREE.Mesh(track(new THREE.BoxGeometry(72, 0.72, 1.5)), timberMat);
  wharfBulkhead.position.set(-2, 0.14, -16.2);
  addInkEdges(wharfBulkhead);
  env01Group.add(wharfBulkhead);
  for (let px = -30; px <= 26; px += 3.0) {
    const piling = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.19, 1.45, 8)), timberMat);
    piling.position.set(px, 0.45, -16.9);
    addInkEdges(piling);
    env01Group.add(piling);
  }

  // Shared North End architectural materials
  const graniteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x86888e,
      map: steelPbr.albedoMap,
      roughnessMap: steelPbr.roughnessMap,
      roughness: 0.88,
    }),
  );
  const ironMat = track(new THREE.MeshStandardMaterial({ color: 0x262b31, roughness: 0.48, metalness: 0.42 }));
  const tenementBrickMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: brickTex, roughness: 0.85 }));
  const darkBrickMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: darkBrickTex, roughness: 0.88 }));
  const ochreBrickMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: ochreBrickTex, roughness: 0.86 }));
  const clapboardMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: warehouseWoodTex, roughness: 0.86 }));
  const roofMat = track(new THREE.MeshStandardMaterial({ color: 0x323740, roughness: 0.84 }));
  const windowDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.55 }));
  const windowLitMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffdfa2,
      emissive: 0xffaa3b,
      emissiveIntensity: 0.72,
      roughness: 0.3,
    }),
  );
  const bloomObjects: THREE.Object3D[] = [];

  // Harbor piers jutting north into Boston Harbor + pier sheds + moored 1919 cargo vessels
  for (const [pierX, pierLen] of [
    [-16.5, 16],
    [-4.5, 18],
    [8.5, 15],
  ] as [number, number][]) {
    const pierDeck = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 0.45, pierLen)), timberMat);
    pierDeck.position.set(pierX, 0.1, -16.8 - pierLen * 0.5);
    addInkEdges(pierDeck);
    env01Group.add(pierDeck);

    // Harbor pier timber shed on outer wharves
    if (pierX !== -4.5) {
      const shed = new THREE.Mesh(track(new THREE.BoxGeometry(4.0, 3.2, 8.6)), clapboardMat);
      shed.position.set(pierX, 1.9, -16.8 - pierLen * 0.45);
      addInkEdges(shed);
      env01Group.add(shed);
      const shedRoof = new THREE.Mesh(track(new THREE.ConeGeometry(3.2, 1.25, 4)), roofMat);
      shedRoof.rotation.y = Math.PI / 4;
      shedRoof.scale.set(1.0, 1.0, 2.05);
      shedRoof.position.set(pierX, 4.1, -16.8 - pierLen * 0.45);
      addInkEdges(shedRoof);
      env01Group.add(shedRoof);
    }
  }

  // Moored 1919 wooden cargo schooners/steamers along harbor piers (giving real harbor scale)
  for (const [vx, vz, vRot] of [
    [-10.2, -26.5, 0.08],
    [3.8, -28.0, -0.06],
  ] as [number, number, number][]) {
    const ship = new THREE.Group();
    ship.position.set(vx, 0.05, vz);
    ship.rotation.y = vRot;
    const hull = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 1.4, 9.6)), roofMat);
    hull.position.y = 0.55;
    addInkEdges(hull);
    ship.add(hull);
    const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 1.15, 2.6)), clapboardMat);
    cabin.position.set(0, 1.75, 1.5);
    addInkEdges(cabin);
    ship.add(cabin);
    for (const mz of [-2.4, 0.4]) {
      const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 8)), timberMat);
      mast.position.set(0, 4.2, mz);
      ship.add(mast);
    }
    env01Group.add(ship);
  }

  // Distant East Boston / Charlestown waterfront warehouse & pitched skyline silhouettes (z = -68)
  const distantHorizonMats = [
    track(new THREE.MeshStandardMaterial({ color: 0x586573, roughness: 0.92 })),
    track(new THREE.MeshStandardMaterial({ color: 0x675b57, roughness: 0.92 })),
    track(new THREE.MeshStandardMaterial({ color: 0x4b5867, roughness: 0.92 })),
  ];
  for (let hx = -58; hx <= 58; hx += 10) {
    const idx = Math.abs(Math.round(hx / 10));
    const hH = 4.4 + ((Math.abs(hx * 7) % 5) * 1.15);
    const hMat = distantHorizonMats[idx % distantHorizonMats.length];
    const hB = new THREE.Mesh(track(new THREE.BoxGeometry(8.8, hH, 7.2)), hMat);
    hB.position.set(hx, hH * 0.5 - 0.1, -68);
    env01Group.add(hB);
    if (idx % 2 === 0) {
      const hRoof = new THREE.Mesh(track(new THREE.ConeGeometry(5.6, 2.2, 4)), hMat);
      hRoof.rotation.y = Math.PI / 4;
      hRoof.position.set(hx, hH + 0.95, -68);
      env01Group.add(hRoof);
    } else if (idx % 3 === 1) {
      const hStack = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.62, 5.2, 8)), hMat);
      hStack.position.set(hx + 2.2, hH + 2.4, -68);
      env01Group.add(hStack);
    }
  }

  // Commercial Street Cobblestone Avenue (x = -1.2 .. 7.4, z = -20 .. +38)
  const streetMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cobbleTex,
      roughness: 0.82,
      metalness: 0.06,
    }),
  );
  const cobbleStreet = new THREE.Mesh(track(new THREE.BoxGeometry(8.6, 0.08, 58)), streetMat);
  cobbleStreet.position.set(3.1, 0.01, 9.0);
  cobbleStreet.receiveShadow = true;
  env01Group.add(cobbleStreet);

  // Raised granite sidewalks along east & west curbs
  for (const sx of [-1.45, 7.5]) {
    const sidewalk = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.18, 58)), graniteMat);
    sidewalk.position.set(sx, 0.08, 9.0);
    sidewalk.receiveShadow = true;
    addInkEdges(sidewalk);
    env01Group.add(sidewalk);
  }

  // Iron gas streetlamps along BOTH sides of Commercial Street
  const lampGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffdf99,
      emissive: 0xffa838,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    }),
  );
  for (const [lx, lz] of [
    [7.25, -12.0],
    [7.25, -6.0],
    [7.25, 2.5],
    [7.25, 11.0],
    [7.25, 19.5],
    [-1.35, 3.8],
    [-1.35, 12.2],
  ] as [number, number][]) {
    const lampPost = new THREE.Group();
    lampPost.position.set(lx, 0.16, lz);
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.085, 3.1, 8)), ironMat);
    pole.position.y = 1.55;
    lampPost.add(pole);
    const lantern = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.11, 0.32, 6)), lampGlowMat);
    lantern.position.y = 3.22;
    lampPost.add(lantern);
    bloomObjects.push(lantern);
    const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.2, 0.18, 6)), ironMat);
    cap.position.y = 3.45;
    lampPost.add(cap);
    env01Group.add(lampPost);
  }

  // Helper to construct detailed multi-story 1919 Boston North End buildings
  const addNorthEndBuilding = (opts: {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    mat: THREE.Material;
    faceDir: -1 | 1; // -1 = faces -x (east side), +1 = faces +x (west side)
    pitchedRoof?: boolean;
    chimney?: boolean;
    windows?: boolean;
  }) => {
    const bldg = new THREE.Group();
    bldg.position.set(opts.x, 0, opts.z);
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(opts.w, opts.h, opts.d)), opts.mat);
    body.position.y = opts.h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    addInkEdges(body);
    bldg.add(body);

    const cornice = new THREE.Mesh(
      track(new THREE.BoxGeometry(opts.w + 0.25, 0.28, opts.d + 0.25)),
      graniteMat,
    );
    cornice.position.y = opts.h + 0.14;
    addInkEdges(cornice);
    bldg.add(cornice);

    if (opts.pitchedRoof) {
      const ridge = new THREE.Mesh(
        track(new THREE.BoxGeometry(opts.w * 0.72, 0.9, opts.d * 0.88)),
        roofMat,
      );
      ridge.position.y = opts.h + 0.7;
      addInkEdges(ridge);
      bldg.add(ridge);
    }

    if (opts.chimney) {
      const chim = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 1.35, 0.55)), darkBrickMat);
      chim.position.set(opts.faceDir * -opts.w * 0.22, opts.h + 0.85, opts.d * 0.24);
      addInkEdges(chim);
      bldg.add(chim);
    }

    if (opts.windows !== false) {
      const wx = opts.faceDir * (opts.w * 0.5 + 0.02);
      const floors = Math.max(2, Math.floor(opts.h / 2.3));
      for (let row = 0; row < floors; row++) {
        for (const wz of [-opts.d * 0.26, 0, opts.d * 0.26]) {
          const lit = (row + Math.abs(Math.round(wz + opts.z))) % 3 === 0;
          const win = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.12, 0.88, 0.6)),
            lit ? windowLitMat : windowDarkMat,
          );
          win.position.set(wx, 1.85 + row * 2.05, wz);
          bldg.add(win);
          if (lit) bloomObjects.push(win);
        }
      }
      // Ground-floor storefront / entry door
      const door = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.14, 1.45, 0.92)),
        timberMat,
      );
      door.position.set(wx, 0.74, 0);
      bldg.add(door);
    }

    env01Group.add(bldg);
  };

  // East Commercial Street Main Row (x = 9.8, z = -22 .. +30)
  const eastBuildings: [number, number, number, number, THREE.Material, boolean][] = [
    [-22.0, 3.6, 5.4, 5.8, clapboardMat, true],
    [-16.2, 3.6, 6.2, 5.5, darkBrickMat, false],
    [-10.5, 3.5, 5.8, 6.0, tenementBrickMat, true],
    [-3.8, 3.6, 6.4, 6.2, darkBrickMat, false],
    [3.0, 3.5, 5.6, 6.2, tenementBrickMat, true],
    [10.0, 3.6, 6.2, 6.0, ochreBrickMat, false],
    [16.2, 3.5, 5.4, 5.6, tenementBrickMat, true],
    [22.4, 3.6, 6.0, 6.0, darkBrickMat, false],
    [29.0, 3.6, 5.8, 6.2, tenementBrickMat, true],
  ];
  for (const [bz, bw, bh, bd, mat, pitched] of eastBuildings) {
    addNorthEndBuilding({
      x: 9.8,
      z: bz,
      w: bw,
      h: bh,
      d: bd,
      mat,
      faceDir: -1,
      pitchedRoof: pitched,
      chimney: true,
    });
  }

  // Second Deeper East North End Row (x = 16.5, closing off aerial skyline)
  for (let bz = -20; bz <= 28; bz += 8.0) {
    addNorthEndBuilding({
      x: 16.5,
      z: bz,
      w: 6.4,
      h: 7.4 + ((Math.abs(bz) % 3) * 0.9),
      d: 7.2,
      mat: bz % 16 === 0 ? ochreBrickMat : darkBrickMat,
      faceDir: -1,
      pitchedRoof: bz % 16 !== 0,
      chimney: true,
      windows: false,
    });
  }

  // West North End Warehouses, Purity Annex & Tenements (x = -13.6 & -21.2, leaving Engine 31 lot clear)
  // Purity Distilling brick cooperage & boiler house west of tank
  addNorthEndBuilding({
    x: -13.8,
    z: -10.8,
    w: 4.8,
    h: 5.2,
    d: 7.4,
    mat: darkBrickMat,
    faceDir: 1,
    pitchedRoof: false,
    chimney: true,
  });
  // Industrial smokestack behind Purity Distilling annex
  const smokestack = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.56, 8.8, 12)), darkBrickMat);
  smokestack.position.set(-14.6, 4.4, -12.6);
  addInkEdges(smokestack);
  env01Group.add(smokestack);

  // West Commercial Street & North End blocks south of Engine 31 (x = -13.4, z = +4.2 .. +30)
  const westBuildings: [number, number, number, number, THREE.Material, boolean][] = [
    [4.4, 4.2, 6.2, 6.0, tenementBrickMat, true],
    [11.0, 4.2, 5.8, 6.0, ochreBrickMat, false],
    [17.6, 4.4, 6.6, 6.2, darkBrickMat, true],
    [24.4, 4.2, 6.0, 6.2, tenementBrickMat, false],
    [30.8, 4.4, 6.4, 5.8, clapboardMat, true],
  ];
  for (const [bz, bw, bh, bd, mat, pitched] of westBuildings) {
    addNorthEndBuilding({
      x: -13.4,
      z: bz,
      w: bw,
      h: bh,
      d: bd,
      mat,
      faceDir: 1,
      pitchedRoof: pitched,
      chimney: true,
    });
  }

  // Second Deeper West North End Block Row (x = -21.0, z = -14 .. +30) so NO gray fog void ever appears west/behind Engine 31
  for (let bz = -13; bz <= 29; bz += 7.0) {
    addNorthEndBuilding({
      x: -21.0,
      z: bz,
      w: 6.8,
      h: 7.2 + ((Math.abs(bz) % 4) * 0.7),
      d: 6.4,
      mat: bz % 14 === 0 ? tenementBrickMat : darkBrickMat,
      faceDir: 1,
      pitchedRoof: bz % 14 !== 0,
      chimney: true,
      windows: true,
    });
  }

  // North End dockside freight crates & barrels on Commercial St lot
  const crateWoodMat = track(new THREE.MeshStandardMaterial({ color: 0x7c5f44, roughness: 0.85 }));
  for (const [cx, cy, cz, cs] of [
    [-1.4, 0.36, -6.4, 0.65],
    [-2.0, 0.36, -5.8, 0.65],
    [-1.6, 0.92, -6.1, 0.48],
    [7.55, 0.42, -9.2, 0.56],
    [7.55, 0.42, 6.4, 0.58],
  ] as [number, number, number, number][]) {
    const crate = new THREE.Mesh(track(new THREE.BoxGeometry(cs, cs, cs)), crateWoodMat);
    crate.position.set(cx, cy, cz);
    addInkEdges(crate);
    env01Group.add(crate);
  }

  // =========================================================================
  // PROP-01: 50-FT RIVETED STEEL MOLASSES TANK (-4.8, 0, -10.5)
  // Radius 3.8, Height 4.6 (+ dome to 5.15) -> east face at x = -1.0
  // =========================================================================
  const tankGroup = new THREE.Group();
  tankGroup.name = 'MolassesTank_PROP01';
  tankGroup.position.set(-4.8, 0, -10.5);
  env01Group.add(tankGroup);

  const tankWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: steelTankTex,
      roughnessMap: steelPbr.roughnessMap,
      roughness: 0.44,
      metalness: 0.48,
    }),
  );
  const tankSteelInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x383e46,
      roughness: 0.42,
      metalness: 0.56,
      side: THREE.DoubleSide,
    }),
  );
  const tankRoofMat = track(new THREE.MeshStandardMaterial({ color: 0x352a26, roughness: 0.52, metalness: 0.44 }));

  // Concrete / masonry foundation plinth
  const tankPlinth = new THREE.Mesh(track(new THREE.CylinderGeometry(3.98, 4.08, 0.28, 32)), graniteMat);
  tankPlinth.position.y = 0.14;
  addInkEdges(tankPlinth, 32);
  tankGroup.add(tankPlinth);

  // Intact upper tank assembly (stays 100% intact until exact rupture frame 900)
  const intactTankUpper = new THREE.Group();
  tankGroup.add(intactTankUpper);

  const tankCylinder = new THREE.Mesh(track(new THREE.CylinderGeometry(3.8, 3.8, 4.45, 36)), tankWallMat);
  tankCylinder.position.y = 2.48;
  tankCylinder.castShadow = true;
  tankCylinder.receiveShadow = true;
  addInkEdges(tankCylinder, 32);
  intactTankUpper.add(tankCylinder);

  // Flanged riveted steel horizontal hoop rings
  for (const ry of [0.95, 1.85, 2.75, 3.65, 4.55]) {
    const hoop = new THREE.Mesh(track(new THREE.TorusGeometry(3.83, 0.055, 8, 36)), ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = ry;
    intactTankUpper.add(hoop);
  }

  // Vertical exterior steel stiffener ribs around tank shell
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 4.4, 0.09)), ironMat);
    rib.position.set(Math.cos(ang) * 3.83, 2.48, Math.sin(ang) * 3.83);
    rib.rotation.y = -ang;
    intactTankUpper.add(rib);
  }

  // Conical roof dome + top vent cupola + exterior steel ladder
  const tankDome = new THREE.Mesh(track(new THREE.ConeGeometry(3.92, 0.72, 32)), tankRoofMat);
  tankDome.position.y = 5.04;
  addInkEdges(tankDome, 32);
  intactTankUpper.add(tankDome);

  const tankCupola = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.52, 0.42, 12)), ironMat);
  tankCupola.position.y = 5.45;
  intactTankUpper.add(tankCupola);

  // Exterior steel inspection ladder on northeast tank flank
  const ladderGroup = new THREE.Group();
  ladderGroup.rotation.y = 0.68;
  intactTankUpper.add(ladderGroup);
  for (const lzOff of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 4.55, 0.05)), ironMat);
    rail.position.set(3.86, 2.52, lzOff);
    ladderGroup.add(rail);
  }
  for (let ry = 0.6; ry <= 4.5; ry += 0.4) {
    const rung = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.04, 0.46)), ironMat);
    rung.position.set(3.86, ry, 0);
    ladderGroup.add(rung);
  }

  // Subtle pre-rupture hairline stress fracture line (frames 888..899 only, zero debris)
  const preRuptureStressLine = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.06, 1.35, 0.05)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x1a0903,
        emissive: 0x6b280e,
        emissiveIntensity: 0.85,
        roughness: 0.35,
      }),
    ),
  );
  preRuptureStressLine.position.set(3.82, 1.25, 0.42);
  preRuptureStressLine.visible = false;
  intactTankUpper.add(preRuptureStressLine);

  // Ruptured steel tank ruin: thin torn boiler-steel shell wall + curled sheet-metal flaps (NO brick look)
  const rupturedTankRuin = new THREE.Group();
  rupturedTankRuin.visible = false;
  tankGroup.add(rupturedTankRuin);

  const rupturedWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: steelTankTex,
      roughness: 0.46,
      metalness: 0.48,
      side: THREE.DoubleSide,
    }),
  );
  // Thin surviving rear/west cylindrical shell wall (scale UV v by 2.55/4.45 so steel courses match intact tank)
  const brokenShellGeo = track(
    new THREE.CylinderGeometry(3.8, 3.82, 2.55, 28, 1, true, Math.PI * 0.92, Math.PI * 1.18),
  );
  const brokenUv = brokenShellGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < brokenUv.count; i++) {
    brokenUv.setY(i, brokenUv.getY(i) * 0.573);
  }
  const brokenSteelShell = new THREE.Mesh(brokenShellGeo, rupturedWallMat);
  brokenSteelShell.position.y = 1.42;
  addInkEdges(brokenSteelShell, 35);
  rupturedTankRuin.add(brokenSteelShell);

  // Surviving torn steel hoop strip bent around lower rear shell
  const brokenHoop = new THREE.Mesh(
    track(new THREE.TorusGeometry(3.83, 0.055, 8, 24, Math.PI * 1.18)),
    ironMat,
  );
  brokenHoop.rotation.x = Math.PI / 2;
  brokenHoop.rotation.z = Math.PI * 0.92 - Math.PI / 2;
  brokenHoop.position.y = 1.95;
  rupturedTankRuin.add(brokenHoop);

  // Three thin, curled/bent sheet-metal hull flaps peeled outward at the breach mouth
  const tornFlapGeoA = track(createCurvedSteelPlateGeometry(1.9, 1.05, 2.15, 0.045));
  const tornFlapA = new THREE.Mesh(tornFlapGeoA, tankSteelInnerMat);
  tornFlapA.position.set(3.45, 1.22, -1.75);
  tornFlapA.rotation.set(0.18, 0.85, -0.42);
  addInkEdges(tornFlapA, 28);
  rupturedTankRuin.add(tornFlapA);

  const tornFlapGeoB = track(createCurvedSteelPlateGeometry(1.75, 0.95, 1.85, 0.045));
  const tornFlapB = new THREE.Mesh(tornFlapGeoB, rupturedWallMat);
  tornFlapB.position.set(3.65, 1.05, 1.65);
  tornFlapB.rotation.set(-0.16, -0.55, -0.48);
  addInkEdges(tornFlapB, 28);
  rupturedTankRuin.add(tornFlapB);

  const collapsedRoofSlab = new THREE.Mesh(
    track(createCurvedSteelPlateGeometry(3.4, 1.4, 2.4, 0.05)),
    tankRoofMat,
  );
  collapsedRoofSlab.position.set(-1.1, 1.75, -0.8);
  collapsedRoofSlab.rotation.set(1.15, 0.4, 0.55);
  addInkEdges(collapsedRoofSlab, 28);
  rupturedTankRuin.add(collapsedRoofSlab);

  // =========================================================================
  // PROP-02: LEAKING RIVET SEAM & BROWN PAINT (Scene 04 Close-Up)
  // =========================================================================
  const leakSeamGroup = new THREE.Group();
  leakSeamGroup.name = 'TankLeakSeam_PROP02';
  leakSeamGroup.position.set(-1.02, 1.32, -10.1);
  env01Group.add(leakSeamGroup);

  const molassesMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: molassesTex,
      roughness: 0.38,
      metalness: 0.0,
      emissive: 0x260f04,
      emissiveIntensity: 0.32,
      envMapIntensity: 0.14,
    }),
  );
  const floodMolassesMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: molassesTex,
      roughness: 0.44,
      metalness: 0.0,
      emissive: 0x260f04,
      emissiveIntensity: 0.32,
      envMapIntensity: 0.12,
    }),
  );
  const freshBrownPatch = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.06, 0.98, 2.1)),
    track(new THREE.MeshStandardMaterial({ color: 0x4f342a, roughness: 0.65, metalness: 0.25 })),
  );
  freshBrownPatch.position.set(0.03, 0.05, 0);
  leakSeamGroup.add(freshBrownPatch);

  for (let rz = -0.75; rz <= 0.75; rz += 0.25) {
    const rivet = new THREE.Mesh(track(new THREE.SphereGeometry(0.042, 8, 8)), ironMat);
    rivet.position.set(0.07, 0.26, rz);
    leakSeamGroup.add(rivet);
  }
  for (let i = 0; i < 6; i++) {
    const bz = -0.68 + i * 0.27;
    const streak = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.025, 0.62 + (i % 2) * 0.22, 0.065)),
      molassesMat,
    );
    streak.position.set(0.064, -0.06 - (i % 2) * 0.08, bz);
    leakSeamGroup.add(streak);
  }
  const leakDrops: { mesh: THREE.Mesh; baseZ: number; speed: number; phase: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const drop = new THREE.Mesh(track(new THREE.SphereGeometry(0.036 + (i % 2) * 0.01, 10, 10)), molassesMat);
    drop.scale.set(0.65, 1.55, 0.75);
    const bz = -0.68 + i * 0.27;
    leakSeamGroup.add(drop);
    leakDrops.push({ mesh: drop, baseZ: bz, speed: 0.32 + (i % 3) * 0.1, phase: i * 0.21 });
  }

  // =========================================================================
  // PROP-05: ENGINE 31 FIREHOUSE (-6.8, 0, -2.5)
  // =========================================================================
  const engine31Group = new THREE.Group();
  engine31Group.name = 'Engine31Firehouse_PROP05';
  engine31Group.position.set(-6.8, 0, -2.5);
  env01Group.add(engine31Group);

  const e31Plinth = new THREE.Mesh(track(new THREE.BoxGeometry(4.15, 0.26, 4.15)), graniteMat);
  e31Plinth.position.y = 0.13;
  engine31Group.add(e31Plinth);

  const e31Body = new THREE.Mesh(track(new THREE.BoxGeometry(3.85, 3.05, 3.85)), tenementBrickMat);
  e31Body.position.y = 1.78;
  e31Body.castShadow = true;
  e31Body.receiveShadow = true;
  addInkEdges(e31Body);
  engine31Group.add(e31Body);

  const e31Roof = new THREE.Mesh(track(new THREE.BoxGeometry(4.05, 0.35, 4.05)), roofMat);
  e31Roof.position.y = 3.48;
  addInkEdges(e31Roof);
  engine31Group.add(e31Roof);

  const bayDoorMat = track(new THREE.MeshStandardMaterial({ color: 0x732822, roughness: 0.72 }));
  const bayDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 2.05, 1.85)), bayDoorMat);
  bayDoor.position.set(1.94, 1.15, 0);
  addInkEdges(bayDoor);
  engine31Group.add(bayDoor);

  for (const wz of [-1.0, 1.0]) {
    const uWin = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.72, 0.64)), windowLitMat);
    uWin.position.set(1.94, 2.65, wz);
    engine31Group.add(uWin);
    bloomObjects.push(uWin);
  }

  // =========================================================================
  // PROP-04: ATLANTIC AVENUE ELEVATED STEEL RAILWAY TRESTLE (x = 4.6, y = 5.4)
  // =========================================================================
  const elevatedRailwayGroup = new THREE.Group();
  elevatedRailwayGroup.name = 'ElevatedRailway_PROP04';
  env01Group.add(elevatedRailwayGroup);

  const girderMat = track(new THREE.MeshStandardMaterial({ color: 0x343b44, roughness: 0.56, metalness: 0.38 }));
  const trackDeck = new THREE.Mesh(track(new THREE.BoxGeometry(1.95, 0.48, 56)), girderMat);
  trackDeck.position.set(4.6, 5.45, 6.0);
  trackDeck.castShadow = true;
  addInkEdges(trackDeck);
  elevatedRailwayGroup.add(trackDeck);

  for (const rx of [3.7, 5.5]) {
    const sideGirder = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.65, 56)), girderMat);
    sideGirder.position.set(rx, 5.75, 6.0);
    addInkEdges(sideGirder);
    elevatedRailwayGroup.add(sideGirder);
  }
  // Wooden railway ties & steel running rails atop viaduct
  for (let tz = -18; tz <= 30; tz += 1.5) {
    const tie = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.08, 0.2)), timberMat);
    tie.position.set(4.6, 5.73, tz);
    elevatedRailwayGroup.add(tie);
  }
  for (const railX of [4.15, 5.05]) {
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.1, 56)), ironMat);
    rail.position.set(railX, 5.8, 6.0);
    elevatedRailwayGroup.add(rail);
  }

  let damagedPier: THREE.Group | null = null;
  for (const pz of [-18, -12, -4, 4, 12, 20, 28]) {
    const pier = new THREE.Group();
    pier.position.set(4.6, 0, pz);
    for (const cx of [-0.68, 0.68]) {
      const col = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 5.25, 0.24)), girderMat);
      col.position.set(cx, 2.62, 0);
      col.castShadow = true;
      addInkEdges(col);
      pier.add(col);
    }
    const crossBrace = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.22, 0.22)), girderMat);
    crossBrace.position.set(0, 3.6, 0);
    pier.add(crossBrace);
    elevatedRailwayGroup.add(pier);
    if (pz === 4) damagedPier = pier;
  }

  // =========================================================================
  // PROP-03: 1919 HORSE-DRAWN FREIGHT WAGON (Forward = local +Z)
  // =========================================================================
  const wagonGroup = new THREE.Group();
  wagonGroup.name = 'FreightWagon_PROP03';
  wagonGroup.position.set(1.8, 0, 1.0);
  env01Group.add(wagonGroup);

  const wagonWoodMat = track(new THREE.MeshStandardMaterial({ color: 0x6f523b, roughness: 0.82 }));
  const wagonBed = new THREE.Mesh(track(new THREE.BoxGeometry(1.25, 0.32, 2.35)), wagonWoodMat);
  wagonBed.position.y = 0.68;
  wagonBed.castShadow = true;
  addInkEdges(wagonBed);
  wagonGroup.add(wagonBed);

  // Raised wooden driver's bench at front (+z) of wagon
  const driverSeat = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.24, 0.42)), wagonWoodMat);
  driverSeat.position.set(0, 0.96, 0.92);
  addInkEdges(driverSeat);
  wagonGroup.add(driverSeat);

  for (const sx of [-0.58, 0.58]) {
    const sideRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.42, 2.35)), wagonWoodMat);
    sideRail.position.set(sx, 1.02, 0);
    addInkEdges(sideRail);
    wagonGroup.add(sideRail);
  }

  // Four spoked wheels (visible radial spokes rotate synchronously with forward motion)
  const wheelGroups: THREE.Group[] = [];
  for (const [wx, wz] of [
    [-0.68, -0.78],
    [0.68, -0.78],
    [-0.68, 0.78],
    [0.68, 0.78],
  ] as [number, number][]) {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, 0.38, wz);

    const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.36, 0.045, 8, 16)), ironMat);
    rim.rotation.y = Math.PI / 2;
    wGroup.add(rim);

    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 8)), wagonWoodMat);
    hub.rotation.z = Math.PI / 2;
    wGroup.add(hub);

    for (let sp = 0; sp < 3; sp++) {
      const spoke = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.68, 0.045)), wagonWoodMat);
      spoke.rotation.x = (sp * Math.PI) / 3;
      wGroup.add(spoke);
    }

    wagonGroup.add(wGroup);
    wheelGroups.push(wGroup);
  }

  // Wooden cargo barrels behind driver's bench
  for (const bz of [-0.62, 0.12]) {
    const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.25, 0.65, 10)), wagonWoodMat);
    barrel.position.set(0, 1.15, bz);
    addInkEdges(barrel);
    wagonGroup.add(barrel);
  }

  // Front hitch shafts (+z forward), singletree crossbar, and taut leather trace straps to horse collar
  for (const sx of [-0.36, 0.36]) {
    const shaft = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.075, 1.55)), wagonWoodMat);
    shaft.position.set(sx, 0.68, 1.88);
    addInkEdges(shaft);
    wagonGroup.add(shaft);

    const traceStrap = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.035, 1.15)), ironMat);
    traceStrap.position.set(sx * 0.75, 0.76, 1.98);
    wagonGroup.add(traceStrap);
  }
  const singletree = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.07, 0.09)), wagonWoodMat);
  singletree.position.set(0, 0.68, 1.38);
  addInkEdges(singletree);
  wagonGroup.add(singletree);

  // Contact shadow disc under 2D actors
  const contactShadows: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const sh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.15, 0.85)),
      track(
        new THREE.MeshBasicMaterial({
          map: contactTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.55,
        }),
      ),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.06;
    env01Group.add(sh);
    contactShadows.push(sh);
  }

  // =========================================================================
  // CONTINUOUS DYNAMIC 3D VISCOUS MOLASSES FLUID WAVE & FLOOD SHEET
  // (Replaces sausage capsule & rounded blobs completely)
  // =========================================================================
  const WAVE_SEGS_U = 44; // cross-street segments
  const WAVE_SEGS_V = 24; // along-flow segments (tail -> crest -> curled toe)
  const waveGeo = track(new THREE.BufferGeometry());
  const waveVertexCount = (WAVE_SEGS_U + 1) * (WAVE_SEGS_V + 1);
  const wavePositions = new Float32Array(waveVertexCount * 3);
  const waveUvs = new Float32Array(waveVertexCount * 2);
  const waveIndices: number[] = [];

  for (let iv = 0; iv <= WAVE_SEGS_V; iv++) {
    for (let iu = 0; iu <= WAVE_SEGS_U; iu++) {
      const idx = iv * (WAVE_SEGS_U + 1) + iu;
      waveUvs[idx * 2] = iu / WAVE_SEGS_U;
      waveUvs[idx * 2 + 1] = iv / WAVE_SEGS_V;
    }
  }
  for (let iv = 0; iv < WAVE_SEGS_V; iv++) {
    for (let iu = 0; iu < WAVE_SEGS_U; iu++) {
      const a = iv * (WAVE_SEGS_U + 1) + iu;
      const b = a + 1;
      const c = (iv + 1) * (WAVE_SEGS_U + 1) + iu;
      const d = c + 1;
      waveIndices.push(a, c, b, b, c, d);
    }
  }
  waveGeo.setAttribute('position', new THREE.BufferAttribute(wavePositions, 3));
  waveGeo.setAttribute('uv', new THREE.BufferAttribute(waveUvs, 2));
  waveGeo.setIndex(waveIndices);

  const waveFluidMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: molassesTex,
      roughness: 0.5,
      metalness: 0.0,
      emissive: 0x2a1004,
      emissiveIntensity: 0.36,
      envMapIntensity: 0.1,
      side: THREE.DoubleSide,
    }),
  );
  const waveMesh = new THREE.Mesh(waveGeo, waveFluidMat);
  waveMesh.castShadow = true;
  waveMesh.receiveShadow = true;
  waveMesh.frustumCulled = false;
  waveMesh.visible = false;
  env01Group.add(waveMesh);

  // Turbulent timber planks, overturned barrels & dark-umber dockside beams carried on the wave surge
  const waveDebrisGroup = new THREE.Group();
  waveDebrisGroup.visible = false;
  env01Group.add(waveDebrisGroup);
  const waveDebrisItems: { mesh: THREE.Mesh; uNorm: number; vNorm: number; yOff: number; spin: number }[] = [];
  const weatheredSlatMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b3526,
      roughness: 0.85,
      metalness: 0.0,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const plank = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.1, 0.24)), timberMat);
    addInkEdges(plank);
    waveDebrisGroup.add(plank);
    waveDebrisItems.push({
      mesh: plank,
      uNorm: 0.2 + i * 0.2,
      vNorm: 0.68 + (i % 2) * 0.12,
      yOff: 0.07,
      spin: (i % 2 === 0 ? 1 : -1) * 0.65,
    });
  }
  for (let i = 0; i < 3; i++) {
    const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.26, 0.24, 0.64, 10)), crateWoodMat);
    addInkEdges(barrel);
    waveDebrisGroup.add(barrel);
    waveDebrisItems.push({
      mesh: barrel,
      uNorm: 0.28 + i * 0.24,
      vNorm: 0.76 + (i % 2) * 0.1,
      yOff: 0.16,
      spin: (i % 2 === 0 ? -1 : 1) * 0.9,
    });
  }
  for (let i = 0; i < 4; i++) {
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(1.35, 0.09, 0.18)), weatheredSlatMat);
    addInkEdges(beam);
    waveDebrisGroup.add(beam);
    waveDebrisItems.push({
      mesh: beam,
      uNorm: 0.18 + i * 0.21,
      vNorm: 0.84,
      yOff: 0.05,
      spin: (i % 2 === 0 ? 0.5 : -0.5),
    });
  }

  // Continuous trailing dark-brown viscous flood blanket spanning Commercial Street + tank lot
  const floodSheetGeo = track(new THREE.PlaneGeometry(19.5, 48, 22, 32));
  floodSheetGeo.rotateX(-Math.PI / 2);
  const floodBaseY = new Float32Array(floodSheetGeo.attributes.position.count);
  for (let i = 0; i < floodBaseY.length; i++) {
    floodBaseY[i] = floodSheetGeo.attributes.position.getY(i);
  }
  const floodSheet = new THREE.Mesh(floodSheetGeo, floodMolassesMat);
  floodSheet.position.set(0.2, 0.22, 3.0);
  floodSheet.receiveShadow = true;
  floodSheet.visible = false;
  env01Group.add(floodSheet);

  // Post-rupture aftermath wreckage settled in the flooded street (Scenes 07, 09, 11)
  const wreckageGroup = new THREE.Group();
  wreckageGroup.visible = false;
  env01Group.add(wreckageGroup);
  const wreckagePlateGeo = track(createCurvedSteelPlateGeometry(1.5, 0.9, 1.3, 0.04));
  for (const [wx, wy, wz, rx, ry, rz] of [
    [-2.4, 0.52, -5.2, 1.15, 0.4, 0.25],
    [1.8, 0.48, -2.6, 1.25, -0.7, 0.32],
    [0.4, 0.45, 2.2, 1.3, 1.1, -0.2],
  ] as [number, number, number, number, number, number][]) {
    const wp = new THREE.Mesh(wreckagePlateGeo, tankSteelInnerMat);
    wp.position.set(wx, wy, wz);
    wp.rotation.set(rx, ry, rz);
    addInkEdges(wp, 28);
    wreckageGroup.add(wp);
  }
  for (const [bx, bz, rotZ] of [
    [-0.9, 1.2, 1.2],
    [3.2, 5.4, -1.05],
    [-3.6, 0.8, 0.95],
  ] as [number, number, number][]) {
    const wb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.26, 0.24, 0.62, 10)), wagonWoodMat);
    wb.position.set(bx, 0.46, bz);
    wb.rotation.set(0.4, 0.3, rotZ);
    addInkEdges(wb);
    wreckageGroup.add(wb);
  }

  // =========================================================================
  // RAPIER 3D THIN CURVED SHEET-METAL PLATES & RIVETS (Scene 05 Rupture, f >= 900)
  // =========================================================================
  let activePhysicsSim: BakedPhysicsSimulation = buildAnalyticalMolassesDebris();
  const plateMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: steelTankTex,
      roughness: 0.4,
      metalness: 0.54,
      side: THREE.DoubleSide,
    }),
  );
  const rivetDebrisMat = track(
    new THREE.MeshStandardMaterial({ color: 0x2e3238, roughness: 0.38, metalness: 0.62 }),
  );
  // Thin curved steel shell fragments (never thick brick boxes!)
  const debrisPlateGeo = track(createCurvedSteelPlateGeometry(1.7, 0.95, 1.55, 0.055));
  const debrisPlateUv = debrisPlateGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < debrisPlateUv.count; i++) {
    debrisPlateUv.setXY(i, debrisPlateUv.getX(i) * 0.28, debrisPlateUv.getY(i) * 0.28);
  }
  const debrisRivetGeo = track(new THREE.CylinderGeometry(0.55, 0.55, 1.25, 6));
  const debrisMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < MOLASSES_DEBRIS_COUNT; i++) {
    const isPlate = i < 12;
    const mesh = new THREE.Mesh(
      isPlate ? debrisPlateGeo : debrisRivetGeo,
      isPlate ? plateMat : rivetDebrisMat,
    );
    mesh.name = `MolassesDebris_${i}`;
    mesh.scale.setScalar(activePhysicsSim.radii[i]);
    mesh.castShadow = true;
    addInkEdges(mesh, 26);
    mesh.visible = false;
    env01Group.add(mesh);
    debrisMeshes.push(mesh);
  }

  // Harbor winter snow/mist specks for atmospheric depth
  const mistCount = 200;
  const mistPositions = new Float32Array(mistCount * 3);
  const mistGeo = track(new THREE.BufferGeometry());
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
  const mistMat = track(
    new THREE.PointsMaterial({
      color: 0xd9e5ef,
      size: 0.14,
      map: particleTex,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  const mistPoints = new THREE.Points(mistGeo, mistMat);
  mistPoints.frustumCulled = false;
  env01Group.add(mistPoints);

  // =========================================================================
  // ENV-02: 1925 FORENSIC STRUCTURAL TANK CUTAWAY (Scene 10)
  // =========================================================================
  const env02Group = new THREE.Group();
  env02Group.position.set(0, 2.1, 0);
  env02Group.visible = false;
  scene.add(env02Group);

  const gridFloor = new THREE.Mesh(
    track(new THREE.CylinderGeometry(5.6, 5.6, 0.18, 32)),
    track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: blueprintTex, roughness: 0.7 })),
  );
  gridFloor.position.y = -1.65;
  addInkEdges(gridFloor);
  env02Group.add(gridFloor);

  const cutawayShell = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.15, 2.15, 2.85, 24, 1, true, Math.PI * 0.18, Math.PI * 1.45)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x5c7794,
        roughness: 0.45,
        metalness: 0.25,
        side: THREE.DoubleSide,
      }),
    ),
  );
  cutawayShell.position.y = -0.1;
  addInkEdges(cutawayShell, 28);
  env02Group.add(cutawayShell);

  const internalMolasses = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.98, 1.98, 2.25, 20)),
    molassesMat,
  );
  internalMolasses.position.y = -0.35;
  env02Group.add(internalMolasses);

  const stressMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff7b29,
      emissive: 0xff5a14,
      emissiveIntensity: 1.9,
      roughness: 0.3,
    }),
  );
  const stressSeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 1.45, 0.14)), stressMat);
  stressSeam.position.set(1.55, -0.65, 1.45);
  stressSeam.rotation.y = -0.75;
  env02Group.add(stressSeam);
  bloomObjects.push(stressSeam);

  const forceArrows: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const arrow = new THREE.Group();
    const ang = -0.35 + i * 0.45;
    arrow.position.set(Math.cos(ang) * 2.25, -0.85 + (i % 2) * 0.55, Math.sin(ang) * 2.25);
    arrow.rotation.y = -ang;
    const shaft = new THREE.Mesh(track(new THREE.BoxGeometry(0.7, 0.1, 0.1)), stressMat);
    const tip = new THREE.Mesh(track(new THREE.ConeGeometry(0.2, 0.35, 8)), stressMat);
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.45;
    arrow.add(shaft, tip);
    env02Group.add(arrow);
    bloomObjects.push(shaft, tip);
    forceArrows.push(arrow);
  }

  // Actor 2D projection anchors
  const anchorChar01 = new THREE.Vector3(-0.95, 0.05, 4.2);
  const anchorChar02 = new THREE.Vector3(1.0, 0.05, 1.8);
  const anchorChar03 = new THREE.Vector3(0.45, 0.1, 4.9);
  const anchorHorse = new THREE.Vector3(0.2, 0.05, 2.8);

  const actorAnchors: MolassesActorAnchor[] = [
    { id: 'CHAR-01', worldPos: anchorChar01, visible: false, submergedMeters: 0, anchorMode: 'feet' },
    { id: 'CHAR-02', worldPos: anchorChar02, visible: false, submergedMeters: 0, anchorMode: 'feet' },
    { id: 'HORSE-01', worldPos: anchorHorse, visible: false, submergedMeters: 0, anchorMode: 'feet' },
    { id: 'CHAR-03', worldPos: anchorChar03, visible: false, submergedMeters: 0, anchorMode: 'feet' },
  ];

  const calloutTankPos = new THREE.Vector3(-4.8, 5.4, -10.5);
  const calloutLeakPos = new THREE.Vector3(-1.02, 2.0, -10.1);
  const calloutWavePos = new THREE.Vector3(1.0, 3.3, 0.5);
  const calloutEngine31Pos = new THREE.Vector3(-6.3, 3.9, -1.6);
  const calloutCutawayPos = new THREE.Vector3(0.0, 4.0, 0.0);

  const callouts = [
    {
      id: 'TANK_50FT',
      label: '529 COMMERCIAL ST · 50 FT STEEL TANK',
      sublabel: '2.3 MILLION GALLONS OF MOLASSES',
      worldPos: calloutTankPos,
      visible: false,
    },
    {
      id: 'LEAK_SEAM',
      label: 'LOWER RIVET SEAM · BROWN PAINT',
      sublabel: 'LEAKING FOR YEARS BEFORE COLLAPSE',
      worldPos: calloutLeakPos,
      visible: false,
    },
    {
      id: 'WAVE_35MPH',
      label: 'ESTIMATED 35 MPH MOLASSES WAVE',
      sublabel: 'ATLANTIC AVE ELEVATED RAILWAY',
      worldPos: calloutWavePos,
      visible: false,
    },
    {
      id: 'ENGINE_31',
      label: 'ENGINE 31 FIREHOUSE',
      sublabel: 'PUSHED OFF FOUNDATION',
      worldPos: calloutEngine31Pos,
      visible: false,
    },
    {
      id: 'OGDEN_INQUIRY',
      label: '1925 SUPERIOR COURT AUDIT',
      sublabel: 'THIN STEEL WALLS & OVERSTRESSED RIVETS',
      worldPos: calloutCutawayPos,
      visible: false,
    },
  ];

  /**
   * Computes continuous parametric wave front bounds & height profile so both
   * the displaced 3D wave mesh and 2D character submersion stay 100% physically locked.
   */
  function getWaveParams(ev: MolassesTimelineEvaluation) {
    const { frame, scene: sc, sceneProgress } = ev;
    if (sc.id === '05') {
      if (frame < MOLASSES_DEBRIS_START_FRAME) {
        return { active: false, zTail: -10.5, zFront: -10.5, xMin: -4.2, xMax: 1.0, crestH: 0 };
      }
      const p = smoothstep(0.122, 1.0, sceneProgress);
      return {
        active: true,
        zTail: -10.5,
        zFront: lerp(-8.8, -1.6, p),
        xMin: lerp(-4.5, -6.2, p),
        xMax: lerp(1.5, 7.6, p),
        crestH: lerp(1.85, 2.95, p),
      };
    }
    if (sc.id === '06') {
      const zFront = lerp(-1.6, 7.8, sceneProgress);
      return {
        active: true,
        zTail: zFront - 12.5,
        zFront,
        xMin: -6.2,
        xMax: 7.7,
        crestH: 3.15,
      };
    }
    if (sc.id === '07') {
      const zFront = lerp(2.2, 11.4, sceneProgress);
      return {
        active: sceneProgress < 0.85,
        zTail: zFront - 13.0,
        zFront,
        xMin: -6.8,
        xMax: 7.8,
        crestH: lerp(2.85, 1.95, sceneProgress),
      };
    }
    return { active: false, zTail: -12, zFront: -12, xMin: -6, xMax: 7, crestH: 0 };
  }

  function updateFluidWaveMesh(ev: MolassesTimelineEvaluation): void {
    const params = getWaveParams(ev);
    waveMesh.visible = params.active;
    waveDebrisGroup.visible = params.active && (ev.scene.id === '06' || ev.scene.id === '07');
    if (!params.active) return;

    const { timeSec, scene: sc } = ev;
    const posAttr = waveGeo.attributes.position as THREE.BufferAttribute;
    const width = params.xMax - params.xMin;
    const length = Math.max(2.2, params.zFront - params.zTail);

    for (let iv = 0; iv <= WAVE_SEGS_V; iv++) {
      const v = iv / WAVE_SEGS_V; // 0 = rear sheet, ~0.78 = main crest, 1.0 = advancing ground toe
      for (let iu = 0; iu <= WAVE_SEGS_U; iu++) {
        const u = iu / WAVE_SEGS_U; // 0..1 across street width
        const uSigned = u * 2 - 1; // -1..+1
        const x = params.xMin + u * width;

        // Parabolic street-corridor velocity bulge + pier wake notch near x=4.6
        const corridorCurve = 1 - 0.22 * uSigned * uSigned;
        const pierDist = Math.abs(x - 4.6);
        const pierWake = Math.exp(-pierDist * pierDist * 1.4) * 0.45;

        // Heavy rolling viscous undulations & turbulent secondary ridges along crest
        const rippleA = Math.sin(u * 14.0 + timeSec * 3.8 + v * 5.0) * 0.18;
        const rippleB = Math.cos(u * 23.0 - timeSec * 5.2 + v * 9.0) * 0.1;
        const ridgeC = Math.sin(u * 34.0 + v * 13.0 - timeSec * 6.5) * 0.06;
        const crestFold = Math.sin(u * 8.0 - timeSec * 2.9) * 0.24;

        let y = 0.03;
        let zOffset = 0;

        if (v < 0.72) {
          // Swelling rear fluid body rising from flooded street level into the surging wave wall
          const tRise = v / 0.72;
          const easeRise = tRise * tRise * (2.2 - 1.2 * tRise);
          y =
            lerp(0.58, params.crestH, easeRise) +
            (rippleA + rippleB + ridgeC) * (0.45 + 0.55 * tRise) +
            crestFold * tRise;
        } else if (v < 0.88) {
          // Towering curling overhanging crest lip
          const tCurl = (v - 0.72) / 0.16;
          const arch = Math.sin(tCurl * Math.PI * 0.5);
          y =
            lerp(params.crestH, params.crestH * 0.52, tCurl) +
            rippleA +
            rippleB +
            ridgeC +
            crestFold * (1 - tCurl * 0.4);
          zOffset = arch * 0.85; // Curling forward overhang lip!
        } else {
          // Ground-hugging turbulent advancing surge toe contacting cobbles cleanly
          const tToe = (v - 0.88) / 0.12;
          y = Math.max(0.03, lerp(params.crestH * 0.52, 0.03, tToe * 0.85 + 0.15 * Math.sqrt(tToe)));
          zOffset = (1 - tToe) * 0.75 + tToe * 1.25;
        }

        // Taper side edges down cleanly along sidewalks & walls
        const sideTaper = smoothstep(1.0, 0.84, Math.abs(uSigned));
        y = Math.max(0.03, y * (0.28 + 0.72 * sideTaper) - pierWake * (v > 0.6 ? 0.35 : 0.15));

        // At tank rupture exit in Scene 05, keep tail anchored inside torn cylinder mouth
        const baseZ = params.zTail + v * length + zOffset * corridorCurve - pierWake * 0.5;
        const z = sc.id === '05' && v < 0.15 ? lerp(-10.5, baseZ, v / 0.15) : baseZ;

        const idx = iv * (WAVE_SEGS_U + 1) + iu;
        posAttr.setXYZ(idx, x, y, z);
      }
    }

    posAttr.needsUpdate = true;
    waveGeo.computeVertexNormals();
    molassesTex.offset.y = -(timeSec * 0.28) % 1;

    if (waveDebrisGroup.visible) {
      for (let i = 0; i < waveDebrisItems.length; i++) {
        const item = waveDebrisItems[i];
        const iu = Math.round(item.uNorm * WAVE_SEGS_U);
        const iv = Math.round(item.vNorm * WAVE_SEGS_V);
        const idx = iv * (WAVE_SEGS_U + 1) + iu;
        item.mesh.position.set(
          posAttr.getX(idx),
          posAttr.getY(idx) + item.yOff,
          posAttr.getZ(idx),
        );
        item.mesh.rotation.set(
          0.32 + Math.sin(timeSec * 2.5 + i) * 0.18,
          timeSec * item.spin + i * 0.9,
          0.24 * Math.cos(timeSec * 2.1 + i),
        );
      }
    }
  }

  function sampleWaveSurfaceHeight(ev: MolassesTimelineEvaluation, x: number, z: number): number {
    const params = getWaveParams(ev);
    if (!params.active) {
      if (ev.scene.id === '08' || ev.scene.id === '09' || ev.scene.id === '11') {
        return ev.scene.id === '08' ? 0.88 : 0.58;
      }
      return 0;
    }
    if (x < params.xMin || x > params.xMax) return 0;
    if (z > params.zFront + 1.0) return 0;
    if (z < params.zTail) return 0.58;
    const t = THREE.MathUtils.clamp((z - params.zTail) / Math.max(1, params.zFront - params.zTail), 0, 1);
    if (t > 0.86) {
      return lerp(params.crestH * 0.6, 0.12, (t - 0.86) / 0.14);
    }
    return lerp(0.58, params.crestH * 0.82, t / 0.86);
  }

  const camTarget = new THREE.Vector3();
  const dofTargetWorld = new THREE.Vector3();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const skyTwilight = new THREE.Color(0x6d7f94);
  const skyDay = new THREE.Color(0x9cb1c4);
  const skyDusk = new THREE.Color(0x4c5d73);
  const skyForensic = new THREE.Color(0x162231);

  const handles: MolassesWorldHandles = {
    scene,
    camera,
    actorAnchors,
    activeProps: {},
    bloomObjects,
    cameraLens: evaluateMolassesCameraChoreography(
      {
        frame: 0,
        timeSec: 0,
        normalizedTotal: 0,
        scene: {
          id: '01',
          title: 'Boston drowned in molasses',
          startSec: 0,
          endSec: 3,
          startFrame: 0,
          endFrame: 90,
          envId: 'ENV-01',
          locationId: 'ENV-01',
          eraLabel: '',
          narrationSummary: '',
          visualAction: '',
          audioCue: '',
          cameraIntent: '',
        },
        sceneIndex: 0,
        sceneProgress: 0,
        subtitle: null,
        disasterFactor: 0,
        waveProgress: 0,
      },
      camera.position,
      camTarget,
    ),
    dofTargetWorld,
    physicsEngine: activePhysicsSim.engine,
    setPhysicsSimulation(sim: BakedPhysicsSimulation) {
      activePhysicsSim = sim;
      handles.physicsEngine = sim.engine;
      for (let i = 0; i < debrisMeshes.length && i < sim.radii.length; i++) {
        debrisMeshes[i].scale.setScalar(sim.radii[i]);
      }
    },
    callouts,
    updateForEvaluation(ev: MolassesTimelineEvaluation) {
      const { frame, timeSec, scene: sc, sceneProgress } = ev;
      const runtime = resolveMolassesRuntimeState(sc.id, sceneProgress);
      handles.activeProps = runtime.props;

      const isForensic = sc.envId === 'ENV-02';
      env01Group.visible = !isForensic;
      env02Group.visible = isForensic;

      if (isForensic) {
        skyColor.copy(skyForensic);
      } else if (sc.id === '01') {
        skyColor.copy(skyTwilight);
      } else if (sc.id === '11' || sc.id === '09') {
        skyColor.copy(skyDay).lerp(skyDusk, sc.id === '11' ? 0.82 : 0.42);
      } else {
        skyColor.copy(skyDay);
      }
      scene.background = skyColor;
      fog.color.copy(skyColor);
      fog.density = isForensic ? 0.01 : sc.id === '11' ? 0.011 : 0.012;

      handles.cameraLens = evaluateMolassesCameraChoreography(ev, camera.position, camTarget);
      if (Math.abs(camera.fov - handles.cameraLens.fovDeg) > 0.05) {
        camera.fov = handles.cameraLens.fovDeg;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(camTarget);
      camera.updateMatrixWorld();
      dofTargetWorld.copy(camTarget);

      // PROP-01 Tank state: STRICTLY intact before frame 900 (00:30.00)
      const postRuptureScene =
        sc.id === '06' || sc.id === '07' || sc.id === '08' || sc.id === '09' || sc.id === '11';
      const ruptured = postRuptureScene || (sc.id === '05' && frame >= MOLASSES_DEBRIS_START_FRAME);
      intactTankUpper.visible = !ruptured;
      rupturedTankRuin.visible = ruptured;
      leakSeamGroup.visible = sc.id === '04';

      // Pre-rupture strain (frames 888..899 ONLY: subtle shudder + hairline seam glow, ZERO debris)
      if (!ruptured && sc.id === '05') {
        const strain = smoothstep(884, 899, frame);
        intactTankUpper.position.set(
          Math.sin(frame * 2.9) * 0.024 * strain,
          0,
          Math.cos(frame * 2.3) * 0.02 * strain,
        );
        preRuptureStressLine.visible = frame >= 890;
      } else {
        intactTankUpper.position.set(0, 0, 0);
        preRuptureStressLine.visible = false;
      }

      if (leakSeamGroup.visible) {
        for (const d of leakDrops) {
          const cycle = (timeSec * d.speed + d.phase) % 1;
          d.mesh.position.set(0.08, 0.24 - cycle * 0.65, d.baseZ);
        }
      }

      // PROP-05 Engine 31 upright vs shoved off foundation
      if (sc.id === '07') {
        const hit = smoothstep(0.04, 0.5, sceneProgress);
        engine31Group.position.set(lerp(-6.8, -6.1, hit), lerp(0, -0.1, hit), lerp(-2.5, -1.35, hit));
        engine31Group.rotation.set(lerp(0, 0.08, hit), lerp(0, 0.14, hit), lerp(0, -0.15, hit));
      } else if (sc.id === '08' || sc.id === '09' || sc.id === '11') {
        engine31Group.position.set(-6.1, -0.1, -1.35);
        engine31Group.rotation.set(0.08, 0.14, -0.15);
      } else {
        engine31Group.position.set(-6.8, 0, -2.5);
        engine31Group.rotation.set(0, 0, 0);
      }

      // PROP-04 Elevated Railway pier impact
      if (damagedPier) {
        if (sc.id === '07') {
          const bend = smoothstep(0.08, 0.62, sceneProgress);
          damagedPier.rotation.x = bend * 0.22;
          damagedPier.rotation.z = bend * -0.16;
        } else if (sc.id === '08' || sc.id === '09' || sc.id === '11') {
          damagedPier.rotation.x = 0.22;
          damagedPier.rotation.z = -0.16;
        } else {
          damagedPier.rotation.set(0, 0, 0);
        }
      }

      // PROP-03 Freight Wagon: travels forward along +z toward South-West (yaw = -0.6435) behind horse
      const wagonStartX = 2.45;
      const wagonStartZ = -0.45;
      const wagonEndX = 1.15;
      const wagonEndZ = 1.28;
      const dirX = wagonEndX - wagonStartX;
      const dirZ = wagonEndZ - wagonStartZ;
      const travelLen = Math.hypot(dirX, dirZ);
      const unitX = dirX / travelLen;
      const unitZ = dirZ / travelLen;
      const wagonYaw = Math.atan2(unitX, unitZ);

      if (sc.id === '02') {
        const travel = timeSec < 6.45 ? smoothstep(0, 0.48, sceneProgress) : 0.48;
        const wx = lerp(wagonStartX, wagonEndX, travel);
        const wz = lerp(wagonStartZ, wagonEndZ, travel);
        wagonGroup.position.set(wx, 0, wz);
        wagonGroup.rotation.set(0, wagonYaw, 0);

        // Positive rotation.x rolls wheels strictly forward along local +Z
        const rollAngle = (travel * travelLen) / 0.38;
        for (const wg of wheelGroups) wg.rotation.x = rollAngle;
      } else if (sc.id === '07') {
        // Crushed tilted wagon riding partially out of the rushing molasses surge next to CHAR-02
        const crush = smoothstep(0.0, 0.55, sceneProgress);
        wagonGroup.position.set(lerp(2.15, 2.55, crush), lerp(0.55, 0.72, crush), lerp(3.4, 5.2, crush));
        wagonGroup.rotation.set(0.28 + crush * 0.25, wagonYaw + 0.45 + crush * 0.4, 0.52 + crush * 0.45);
        for (const wg of wheelGroups) wg.rotation.x = 0;
      } else if (sc.id === '09' || sc.id === '11') {
        wagonGroup.position.set(2.55, 0.42, 5.2);
        wagonGroup.rotation.set(0.48, wagonYaw + 0.85, 0.95);
      } else {
        wagonGroup.position.set(2.2, 0, 0.4);
        wagonGroup.rotation.set(0, wagonYaw, 0);
      }

      // Dynamic Continuous 3D Fluid Wave & Displaced Street Flood Sheet
      updateFluidWaveMesh(ev);
      if (sc.id === '05') {
        const p = frame >= MOLASSES_DEBRIS_START_FRAME ? smoothstep(0.15, 1.0, sceneProgress) : 0;
        floodSheet.visible = p > 0.04;
        floodSheet.position.y = lerp(-0.08, 0.28, p);
      } else if (sc.id === '06' || sc.id === '07') {
        floodSheet.visible = true;
        floodSheet.position.y = sc.id === '06' ? 0.36 : 0.52;
      } else if (sc.id === '08' || sc.id === '09' || sc.id === '11') {
        floodSheet.visible = true;
        floodSheet.position.y = sc.id === '08' ? 0.86 : 0.54;
      } else {
        floodSheet.visible = false;
      }
      if (floodSheet.visible) {
        const fAttr = floodSheetGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < fAttr.count; i++) {
          const fx = fAttr.getX(i);
          const fz = fAttr.getZ(i);
          const ripple = Math.sin(fx * 0.65 + timeSec * 1.4) * Math.cos(fz * 0.45 - timeSec * 1.8) * 0.045;
          fAttr.setY(i, floodBaseY[i] + ripple);
        }
        fAttr.needsUpdate = true;
        floodSheetGeo.computeVertexNormals();
      }
      wreckageGroup.visible = sc.id === '09' || sc.id === '11' || (sc.id === '07' && sceneProgress > 0.55);

      // Rapier3D thin curved steel plates & sheared rivets (STRICTLY frame >= 900 in Scene 05)
      for (let i = 0; i < debrisMeshes.length; i++) {
        const active =
          sc.id === '05' &&
          frame >= MOLASSES_DEBRIS_START_FRAME &&
          sampleBakedEjecta(activePhysicsSim, i, frame, tmpPos, tmpQuat);
        debrisMeshes[i].visible = active;
        if (active) {
          debrisMeshes[i].position.copy(tmpPos);
          debrisMeshes[i].quaternion.copy(tmpQuat);
        }
      }

      // ENV-02 Scene 10 Forensic Cutaway pulse
      if (isForensic) {
        stressMat.emissiveIntensity = 1.65 + Math.sin(timeSec * 4.2) * 0.45;
        for (let i = 0; i < forceArrows.length; i++) {
          const pulse = Math.sin(timeSec * 3.6 - i * 0.6) * 0.14;
          const ang = -0.35 + i * 0.45;
          forceArrows[i].position.set(
            Math.cos(ang) * (2.25 + pulse),
            -0.85 + (i % 2) * 0.55,
            Math.sin(ang) * (2.25 + pulse),
          );
        }
      }

      // Mist / harbor air particles
      const mAttr = mistGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < mistCount; i++) {
        const mx = ((i * 1.9 + timeSec * 0.45) % 28) - 14;
        const my = ((i * 0.37) % 6.5) + 0.3;
        const mz = ((i * 2.3 + timeSec * 0.25) % 38) - 18;
        mAttr.setXYZ(i, mx, my, mz);
      }
      mAttr.needsUpdate = true;

      // Update 2D Character Anchors, Horse Hitch Position & Fluid Submersion Depth
      actorAnchors[0].visible = runtime.visibleChars.includes('CHAR-01');
      actorAnchors[1].visible = runtime.visibleChars.includes('CHAR-02');
      actorAnchors[2].visible = sc.id === '02'; // Horse hitched strictly IN FRONT of wagon
      actorAnchors[3].visible = runtime.visibleChars.includes('CHAR-03');
      for (const a of actorAnchors) {
        a.submergedMeters = 0;
        a.anchorMode = 'feet';
      }

      if (sc.id === '02') {
        const walk = timeSec < 6.45 ? smoothstep(0, 0.48, sceneProgress) : 0.48;
        anchorChar01.set(-1.35, 0.14, lerp(4.6, 2.9, walk));
        // Seat CHAR-02 cleanly on the wagon's front driver bench (local 0, 1.05, +0.92)
        const sinY = Math.sin(wagonYaw);
        const cosY = Math.cos(wagonYaw);
        anchorChar02.set(
          wagonGroup.position.x + sinY * 0.92,
          1.05,
          wagonGroup.position.z + cosY * 0.92,
        );
        // Place draft horse AHEAD of wagon shafts along travel direction (dist = 2.65m)
        anchorHorse.set(
          wagonGroup.position.x + unitX * 2.65,
          0.05,
          wagonGroup.position.z + unitZ * 2.65,
        );
      } else if (sc.id === '07') {
        // CHAR-02 at street level (y = 0.05), overtaken & partially submerged by wave surge (never standing on top!)
        const cx = lerp(0.55, 1.05, sceneProgress);
        const cz = lerp(3.5, 5.8, sceneProgress);
        anchorChar02.set(cx, 0.05, cz);
        const fluidH = Math.max(0.48, sampleWaveSurfaceHeight(ev, cx, cz));
        actorAnchors[1].submergedMeters = Math.min(0.95, fluidH);
      } else if (sc.id === '08') {
        const wade = Math.sin(timeSec * 1.4) * 0.12;
        anchorChar01.set(-0.95, 0.04, 3.8);
        actorAnchors[0].submergedMeters = 0.82;
        actorAnchors[0].anchorMode = 'waist_at_waterline';
        anchorChar03.set(0.32 + wade * 0.3, 0.04, 4.75 - sceneProgress * 0.45);
        actorAnchors[3].submergedMeters = 0.82;
        actorAnchors[3].anchorMode = 'waist_at_waterline';
      }

      contactShadows[0].visible = actorAnchors[0].visible && sc.id === '02';
      contactShadows[0].position.set(anchorChar01.x, 0.18, anchorChar01.z);
      contactShadows[1].visible = false; // CHAR-02 is seated on wagon in 02 & submerged in 07
      contactShadows[2].visible = actorAnchors[2].visible;
      contactShadows[2].position.set(anchorHorse.x, 0.06, anchorHorse.z);

      callouts[0].visible = sc.id === '03';
      callouts[1].visible = sc.id === '04';
      callouts[2].visible = sc.id === '06';
      callouts[3].visible = sc.id === '07';
      callouts[4].visible = sc.id === '10';
    },
    dispose() {
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else if (mesh.material) {
          mesh.material.dispose();
        }
      });
      for (const d of disposables) {
        d.dispose();
      }
    },
  };

  return handles;
}
