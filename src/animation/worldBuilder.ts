import * as THREE from 'three';
import { createStylizedPbrMaps } from './assetPipeline';
import { evaluateCameraChoreography, type CameraEvaluation } from './cameraChoreography';
import {
  EJECTA_BODY_COUNT,
  buildAnalyticalBallisticSimulation,
  sampleBakedEjecta,
  type BakedPhysicsSimulation,
} from './physicsSim';
import {
  createContactShadowTexture,
  createEarthCartographyTexture,
  createFieldGroundTexture,
  createParticleSpriteTexture,
  createPlankedWallTexture,
} from './proceduralTextures';
import { lerp, smoothstep, type TimelineEvaluation } from './timeline';

const INK_COLOR = 0x351f22;

/** Adds subtle TALEORBIT dark ink outline edges to architectural/prop meshes */
function addInkEdges(mesh: THREE.Mesh, thresholdAngle = 28): void {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color: INK_COLOR, transparent: true, opacity: 0.72 }),
  );
  mesh.add(line);
}

/** Converts (latDeg, lonDeg) to unit-sphere Vector3 matching Three.js SphereGeometry UV mapping */
export function latLonToSphere(latDeg: number, lonDeg: number, radius: number, out = new THREE.Vector3()): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - latDeg);
  const theta = THREE.MathUtils.degToRad(lonDeg + 180);
  out.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
  return out;
}

export interface WorldHandles {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** World-space position of CHAR-01's feet for 2D projection */
  charAnchorWorld: THREE.Vector3;
  charVisible: boolean;
  /** Active runtime prop continuity states for executable verification */
  activeProps: Record<string, { visible: boolean; state: string }>;
  /** Objects marked for selective postprocessing bloom (magma, SO2, aerosols, globe pins) */
  bloomObjects: THREE.Object3D[];
  /** Current deterministic camera choreography & DOF lens metadata */
  cameraLens: CameraEvaluation;
  /** World-space focus target for DepthOfFieldEffect */
  dofTargetWorld: THREE.Vector3;
  /** Active baked physics simulation engine id */
  physicsEngine: BakedPhysicsSimulation['engine'];
  setPhysicsSimulation: (sim: BakedPhysicsSimulation) => void;
  /** Project 3D scientific anchor points into 2D screen coordinates */
  callouts: {
    id: string;
    label: string;
    sublabel?: string;
    worldPos: THREE.Vector3;
    visible: boolean;
  }[];
  updateForEvaluation: (ev: TimelineEvaluation) => void;
  dispose: () => void;
}

export function buildTaleorbitWorld(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean): WorldHandles {
  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(0x9bcbe8);
  scene.background = skyColor.clone();
  const fog = new THREE.FogExp2(0x9bcbe8, 0.018);
  scene.fog = fog;

  // Vertical 9:16 cinema camera (54deg vertical FOV gives balanced ~32deg horizontal framing)
  const camera = new THREE.PerspectiveCamera(54, 1080 / 1920, 0.1, 240);

  // Warm key + cool hemisphere fill
  const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x5d6e4a, 0.95);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
  keyLight.position.set(-8, 14, 9);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 45;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xc2dcff, 0.55);
  rimLight.position.set(8, 6, -10);
  scene.add(rimLight);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const contactTex = createContactShadowTexture();
  const softParticleTex = createParticleSpriteTexture('#ffffff');
  const clapboardTex = createPlankedWallTexture('#EFE5D2', '#C9B99B', true, 14);
  clapboardTex.anisotropy = maxAniso;
  const barnWoodTex = createPlankedWallTexture('#9E3B33', '#5E201B', false, 10);
  barnWoodTex.anisotropy = maxAniso;
  const groundTex = createFieldGroundTexture();
  groundTex.anisotropy = maxAniso;
  const earthTex = createEarthCartographyTexture();
  earthTex.anisotropy = maxAniso;
  const basaltPbr = createStylizedPbrMaps({ variant: 'volcanic_basalt', repeat: 3 });
  const stonePbr = createStylizedPbrMaps({ variant: 'weathered_stone', repeat: 2 });

  const disposables: { dispose: () => void }[] = [
    contactTex,
    softParticleTex,
    clapboardTex,
    barnWoodTex,
    groundTex,
    earthTex,
    basaltPbr,
    stonePbr,
  ];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  // =========================================================================
  // ENV-01: NEW ENGLAND FARMSTEAD (Scenes 01, 03, 09, 10)
  // =========================================================================
  const env01Group = new THREE.Group();
  scene.add(env01Group);

  const groundMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x6c9c4c),
      map: groundTex,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const meadowGeo = track(new THREE.PlaneGeometry(75, 75, 24, 24));
  meadowGeo.rotateX(-Math.PI / 2);
  const posAttr = meadowGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    // Keep foreground/midground farmyard level; gently roll hills in the distance
    const dist = Math.hypot(x, z);
    const hill = dist > 9 ? Math.sin(x * 0.16) * Math.cos(z * 0.14) * Math.min(3.5, (dist - 9) * 0.18) : 0;
    posAttr.setY(i, Math.max(-0.2, hill));
  }
  meadowGeo.computeVertexNormals();
  const meadowMesh = new THREE.Mesh(meadowGeo, groundMat);
  meadowMesh.receiveShadow = true;
  env01Group.add(meadowMesh);

  // Distant mountain ridges for atmospheric depth
  const ridgeMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x5b7f78),
      roughness: 0.95,
    }),
  );
  for (let i = 0; i < 7; i++) {
    const ridgeGeo = track(new THREE.ConeGeometry(8 + (i % 3) * 2.5, 5.5 + (i % 2) * 2.2, 6));
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridge.position.set(-24 + i * 8, 2.2, -26 - (i % 2) * 4);
    ridge.scale.set(1.5, 1, 0.7);
    env01Group.add(ridge);
  }

  // Snow/frost accumulation cap material & helper meshes for ENV-01
  const snowCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xeaf2f8,
      roughness: 0.72,
      transparent: true,
      opacity: 0,
    }),
  );
  const snowCaps: THREE.Mesh[] = [];

  // Plowed soil plot in foreground/midground
  const soilMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x5b4230),
      roughness: 0.95,
      metalness: 0.05,
    }),
  );
  const soilPlot = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 0.06, 6.2)), soilMat);
  soilPlot.position.set(0, 0.02, 2.2);
  soilPlot.receiveShadow = true;
  env01Group.add(soilPlot);

  // Subtle wet rainwater puddles between crop furrows (active in Scene 03)
  const puddleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3f5361,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0,
    }),
  );
  const puddleMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const puddle = new THREE.Mesh(track(new THREE.CircleGeometry(0.42 + (i % 2) * 0.16, 14)), puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(-2.25 + i * 1.5, 0.056, 1.35 + (i % 2) * 1.45);
    env01Group.add(puddle);
    puddleMeshes.push(puddle);
  }

  // 5 raised soil ridges + articulated crop stalks (PROP-03)
  const cropStalks: { group: THREE.Group; leaves: THREE.Mesh[]; stem: THREE.Mesh; baseZ: number; row: number }[] = [];
  const stemMat = track(new THREE.MeshStandardMaterial({ color: 0x5c9b38, roughness: 0.75 }));
  const leafMat = track(new THREE.MeshStandardMaterial({ color: 0x73b647, roughness: 0.72 }));

  for (let r = 0; r < 5; r++) {
    const rowX = -3.0 + r * 1.5;
    const furrow = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.09, 5.6)), soilMat);
    furrow.position.set(rowX, 0.05, 2.2);
    furrow.receiveShadow = true;
    env01Group.add(furrow);

    for (let c = 0; c < 7; c++) {
      const stalkZ = -0.2 + c * 0.82;
      const stalkGroup = new THREE.Group();
      stalkGroup.position.set(rowX, 0.09, stalkZ);

      const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.04, 0.65, 6)), stemMat);
      stem.position.y = 0.32;
      stem.castShadow = true;
      stalkGroup.add(stem);

      const leaves: THREE.Mesh[] = [];
      for (let l = 0; l < 2; l++) {
        const leaf = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.03, 0.07)), leafMat);
        leaf.position.set(l === 0 ? 0.1 : -0.1, 0.36 + l * 0.14, 0);
        leaf.rotation.z = l === 0 ? -0.35 : 0.35;
        stalkGroup.add(leaf);
        leaves.push(leaf);
      }

      env01Group.add(stalkGroup);
      cropStalks.push({ group: stalkGroup, leaves, stem, baseZ: stalkZ, row: r });
    }
  }

  // PROP-02: Split-rail wooden fence along z = -1.8 (with frost/snow rail caps)
  const fenceGroup = new THREE.Group();
  const fenceMat = track(new THREE.MeshStandardMaterial({ color: 0x7c5a3f, roughness: 0.88 }));
  for (let i = -4; i <= 4; i++) {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.95, 0.14)), fenceMat);
    post.position.set(i * 1.45, 0.47, -1.8);
    post.castShadow = true;
    addInkEdges(post);
    fenceGroup.add(post);

    const postCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.04, 0.16)), snowCapMat);
    postCap.position.set(i * 1.45, 0.96, -1.8);
    fenceGroup.add(postCap);
    snowCaps.push(postCap);
  }
  for (const railY of [0.35, 0.7]) {
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(11.8, 0.08, 0.07)), fenceMat);
    rail.position.set(0, railY, -1.75);
    rail.castShadow = true;
    addInkEdges(rail);
    fenceGroup.add(rail);
  }
  const topRailSnow = new THREE.Mesh(track(new THREE.BoxGeometry(11.8, 0.035, 0.075)), snowCapMat);
  topRailSnow.position.set(0, 0.755, -1.75);
  fenceGroup.add(topRailSnow);
  snowCaps.push(topRailSnow);
  env01Group.add(fenceGroup);

  // Composite 3D New England Farmhouse (left-back: x=-3.05, z=-5.0)
  const farmhouse = new THREE.Group();
  farmhouse.position.set(-3.05, 0, -5.0);
  farmhouse.rotation.y = 0.28;

  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9b9892,
      map: stonePbr.albedoMap,
      roughnessMap: stonePbr.roughnessMap,
      bumpMap: stonePbr.bumpMap,
      bumpScale: 0.03,
      roughness: 0.9,
    }),
  );
  const houseWallMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: clapboardTex, roughness: 0.78 }));
  const roofSlateMat = track(new THREE.MeshStandardMaterial({ color: 0x454a54, roughness: 0.82 }));
  const windowGlowMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf9dfa0, emissive: 0xffb347, emissiveIntensity: 0.42, roughness: 0.3 }),
  );
  const trimMat = track(new THREE.MeshStandardMaterial({ color: 0x4b3832, roughness: 0.7 }));
  const shutterMat = track(new THREE.MeshStandardMaterial({ color: 0x2f4d43, roughness: 0.75 }));
  const whiteTrimMat = track(new THREE.MeshStandardMaterial({ color: 0xf0e8d9, roughness: 0.68 }));

  const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.35, 2.7)), stoneMat);
  plinth.position.y = 0.175;
  addInkEdges(plinth);
  farmhouse.add(plinth);

  const houseBody = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 2.0, 2.5)), houseWallMat);
  houseBody.position.y = 1.35;
  houseBody.castShadow = true;
  houseBody.receiveShadow = true;
  addInkEdges(houseBody);
  farmhouse.add(houseBody);

  // Corner trim boards
  for (const cx of [-1.58, 1.58]) {
    for (const cz of [-1.23, 1.23]) {
      const cornerPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 2.02, 0.09)), whiteTrimMat);
      cornerPost.position.set(cx, 1.35, cz);
      farmhouse.add(cornerPost);
    }
  }

  // Gable roof via ExtrudeGeometry
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.88, 0);
  roofShape.lineTo(0, 1.38);
  roofShape.lineTo(1.88, 0);
  roofShape.closePath();
  const houseRoofGeo = track(
    new THREE.ExtrudeGeometry(roofShape, { depth: 2.86, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04 }),
  );
  houseRoofGeo.translate(0, 0, -1.43);
  const houseRoof = new THREE.Mesh(houseRoofGeo, roofSlateMat);
  houseRoof.position.y = 2.34;
  houseRoof.castShadow = true;
  addInkEdges(houseRoof);
  farmhouse.add(houseRoof);

  // Roof snow cap slabs
  for (const side of [-1, 1]) {
    const slopeSnow = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.06, 2.82)), snowCapMat);
    slopeSnow.position.set(side * 0.92, 3.07, 0);
    slopeSnow.rotation.z = side * -0.635;
    farmhouse.add(slopeSnow);
    snowCaps.push(slopeSnow);
  }

  // Brick chimney + stone cap + animated winter smoke wisps
  const chimney = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.45, 1.18, 0.45)),
    track(new THREE.MeshStandardMaterial({ color: 0x864236, roughness: 0.88 })),
  );
  chimney.position.set(0.95, 3.3, -0.4);
  addInkEdges(chimney);
  farmhouse.add(chimney);

  const chimneyCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.09, 0.55)), stoneMat);
  chimneyCap.position.set(0.95, 3.91, -0.4);
  addInkEdges(chimneyCap);
  farmhouse.add(chimneyCap);

  const chimneySmokeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd9e1e8, roughness: 0.95, transparent: true, opacity: 0.45 }),
  );
  const chimneySmokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const smoke = new THREE.Mesh(track(new THREE.SphereGeometry(0.16 + i * 0.05, 8, 8)), chimneySmokeMat);
    farmhouse.add(smoke);
    chimneySmokePuffs.push(smoke);
  }

  // Front porch deck, stone steps, columns & sloped awning
  const porchDeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.24, 0.88)), trimMat);
  porchDeck.position.set(0, 0.22, 1.66);
  porchDeck.castShadow = true;
  addInkEdges(porchDeck);
  farmhouse.add(porchDeck);

  const porchStep = new THREE.Mesh(track(new THREE.BoxGeometry(0.96, 0.14, 0.34)), stoneMat);
  porchStep.position.set(0, 0.07, 2.24);
  addInkEdges(porchStep);
  farmhouse.add(porchStep);

  for (const px of [-1.05, -0.45, 0.45, 1.05]) {
    const pCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.05, 1.28, 8)), whiteTrimMat);
    pCol.position.set(px, 0.98, 2.0);
    pCol.castShadow = true;
    farmhouse.add(pCol);
  }

  const porchRoof = new THREE.Mesh(track(new THREE.BoxGeometry(2.55, 0.09, 1.02)), roofSlateMat);
  porchRoof.position.set(0, 1.66, 1.68);
  porchRoof.rotation.x = 0.22;
  porchRoof.castShadow = true;
  addInkEdges(porchRoof);
  farmhouse.add(porchRoof);

  const porchSnow = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 0.045, 0.98)), snowCapMat);
  porchSnow.position.set(0, 1.72, 1.68);
  porchSnow.rotation.x = 0.22;
  farmhouse.add(porchSnow);
  snowCaps.push(porchSnow);

  // Panel door + recessed multi-pane windows with shutters & sills + attic window
  const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 1.22, 0.1)), trimMat);
  door.position.set(0, 0.95, 1.26);
  addInkEdges(door);
  farmhouse.add(door);

  for (const wx of [-0.98, 0.98]) {
    const winFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.68, 0.12)), whiteTrimMat);
    winFrame.position.set(wx, 1.4, 1.24);
    farmhouse.add(winFrame);
    const pane = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.52, 0.14)), windowGlowMat);
    pane.position.set(wx, 1.4, 1.25);
    farmhouse.add(pane);
    const sill = new THREE.Mesh(track(new THREE.BoxGeometry(0.7, 0.06, 0.18)), whiteTrimMat);
    sill.position.set(wx, 1.04, 1.28);
    farmhouse.add(sill);
    const muntinV = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.52, 0.16)), whiteTrimMat);
    muntinV.position.set(wx, 1.4, 1.255);
    farmhouse.add(muntinV);
    const muntinH = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.035, 0.16)), whiteTrimMat);
    muntinH.position.set(wx, 1.4, 1.255);
    farmhouse.add(muntinH);
    for (const sx of [-0.39, 0.39]) {
      const shutter = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.64, 0.06)), shutterMat);
      shutter.position.set(wx + sx, 1.4, 1.27);
      addInkEdges(shutter);
      farmhouse.add(shutter);
    }
  }
  const atticWin = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.42, 0.14)), windowGlowMat);
  atticWin.position.set(0, 2.86, 1.25);
  farmhouse.add(atticWin);
  const atticFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.5, 0.12)), whiteTrimMat);
  atticFrame.position.set(0, 2.86, 1.24);
  farmhouse.add(atticFrame);

  env01Group.add(farmhouse);

  // Composite 3D Red Gambrel Barn (right-back: x=4.2, z=-6.5)
  const barn = new THREE.Group();
  barn.position.set(4.2, 0, -6.5);
  barn.rotation.y = -0.35;

  const barnWallMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: barnWoodTex, roughness: 0.82 }));
  const barnBody = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 2.3, 3.0)), barnWallMat);
  barnBody.position.y = 1.15;
  barnBody.castShadow = true;
  barnBody.receiveShadow = true;
  addInkEdges(barnBody);
  barn.add(barnBody);

  const gambrelShape = new THREE.Shape();
  gambrelShape.moveTo(-2.02, 0);
  gambrelShape.lineTo(-1.32, 1.02);
  gambrelShape.lineTo(0, 1.62);
  gambrelShape.lineTo(1.32, 1.02);
  gambrelShape.lineTo(2.02, 0);
  gambrelShape.closePath();
  const barnRoofGeo = track(new THREE.ExtrudeGeometry(gambrelShape, { depth: 3.34, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04 }));
  barnRoofGeo.translate(0, 0, -1.67);
  const barnRoof = new THREE.Mesh(barnRoofGeo, roofSlateMat);
  barnRoof.position.y = 2.28;
  barnRoof.castShadow = true;
  addInkEdges(barnRoof);
  barn.add(barnRoof);

  // Barn ridge snow caps
  for (const side of [-1, 1]) {
    const upperSnow = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.055, 3.3)), snowCapMat);
    upperSnow.position.set(side * 0.66, 3.63, 0);
    upperSnow.rotation.z = side * -0.43;
    barn.add(upperSnow);
    snowCaps.push(upperSnow);
  }

  // X-brace double barn door + hayloft door + hay hoist beam
  const barnDoor = new THREE.Mesh(track(new THREE.BoxGeometry(1.25, 1.48, 0.12)), trimMat);
  barnDoor.position.set(0, 0.74, 1.5);
  addInkEdges(barnDoor);
  barn.add(barnDoor);
  for (const bx of [-0.31, 0.31]) {
    for (const rotZ of [0.62, -0.62]) {
      const brace = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.15, 0.04)), whiteTrimMat);
      brace.position.set(bx, 0.74, 1.57);
      brace.rotation.z = rotZ;
      barn.add(brace);
    }
  }
  const hayDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.68, 0.12)), whiteTrimMat);
  hayDoor.position.set(0, 2.75, 1.51);
  addInkEdges(hayDoor);
  barn.add(hayDoor);
  const hoistBeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.14, 0.65)), trimMat);
  hoistBeam.position.set(0, 3.55, 1.75);
  barn.add(hoistBeam);

  // Cupola + pitched roof + weathervane
  const cupola = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.56, 0.58)), houseWallMat);
  cupola.position.set(0, 4.02, 0);
  addInkEdges(cupola);
  barn.add(cupola);
  const cupolaRoof = new THREE.Mesh(track(new THREE.ConeGeometry(0.52, 0.45, 4)), roofSlateMat);
  cupolaRoof.position.set(0, 4.5, 0);
  cupolaRoof.rotation.y = Math.PI / 4;
  addInkEdges(cupolaRoof);
  barn.add(cupolaRoof);
  const vaneMast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.38, 6)), trimMat);
  vaneMast.position.set(0, 4.86, 0);
  barn.add(vaneMast);
  const vaneArrow = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.04, 0.04)), trimMat);
  vaneArrow.position.set(0, 5.0, 0);
  barn.add(vaneArrow);
  env01Group.add(barn);

  // Dry-stone pasture wall & stone well (adding farmstead depth)
  const stoneWall = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.52, 0.38)), stoneMat);
  stoneWall.position.set(1.6, 0.26, -3.7);
  stoneWall.castShadow = true;
  addInkEdges(stoneWall);
  env01Group.add(stoneWall);
  const stoneWallSnow = new THREE.Mesh(track(new THREE.BoxGeometry(3.42, 0.04, 0.4)), snowCapMat);
  stoneWallSnow.position.set(1.6, 0.54, -3.7);
  env01Group.add(stoneWallSnow);
  snowCaps.push(stoneWallSnow);

  const wellGroup = new THREE.Group();
  wellGroup.position.set(-1.55, 0, -3.4);
  const wellBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.48, 0.52, 0.58, 12)), stoneMat);
  wellBase.position.y = 0.29;
  wellBase.castShadow = true;
  addInkEdges(wellBase);
  wellGroup.add(wellBase);
  for (const wx of [-0.36, 0.36]) {
    const wPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.95, 0.07)), fenceMat);
    wPost.position.set(wx, 0.9, 0);
    wellGroup.add(wPost);
  }
  const wellRoof = new THREE.Mesh(track(new THREE.ConeGeometry(0.68, 0.42, 4)), roofSlateMat);
  wellRoof.position.y = 1.52;
  wellRoof.rotation.y = Math.PI / 4;
  addInkEdges(wellRoof);
  wellGroup.add(wellRoof);
  const wellRoofSnow = new THREE.Mesh(track(new THREE.ConeGeometry(0.66, 0.16, 4)), snowCapMat);
  wellRoofSnow.position.y = 1.66;
  wellRoofSnow.rotation.y = Math.PI / 4;
  wellGroup.add(wellRoofSnow);
  snowCaps.push(wellRoofSnow);
  env01Group.add(wellGroup);

  // Stylized 3D Pine & Maple Trees (composite trunk + foliage tiers)
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3e2d, roughness: 0.9 }));
  const pineMat = track(new THREE.MeshStandardMaterial({ color: 0x3b6c42, roughness: 0.84 }));
  const mapleMat = track(new THREE.MeshStandardMaterial({ color: 0x5c9640, roughness: 0.82 }));
  const treePositions: [number, number, number][] = [
    [-7.2, -3.5, 1.15],
    [-6.0, -9.0, 1.3],
    [1.0, -9.8, 1.1],
    [7.4, -4.0, 1.25],
    [8.2, -9.5, 1.35],
  ];
  for (const [tx, tz, sc] of treePositions) {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    tree.scale.setScalar(sc);
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.22, 1.1, 7)), trunkMat);
    trunk.position.y = 0.55;
    trunk.castShadow = true;
    tree.add(trunk);
    for (let k = 0; k < 3; k++) {
      const cone = new THREE.Mesh(track(new THREE.ConeGeometry(1.05 - k * 0.24, 1.25, 8)), pineMat);
      cone.position.y = 1.45 + k * 0.72;
      cone.castShadow = true;
      addInkEdges(cone, 35);
      tree.add(cone);
    }
    env01Group.add(tree);
  }
  for (const [mx, mz, sc] of [[-5.1, -2.5, 1.05], [5.8, -3.2, 1.15]] as [number, number, number][]) {
    const maple = new THREE.Group();
    maple.position.set(mx, 0, mz);
    maple.scale.setScalar(sc);
    const mTrunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.17, 1.25, 7)), trunkMat);
    mTrunk.position.y = 0.62;
    mTrunk.castShadow = true;
    maple.add(mTrunk);
    const canopyCoords: [number, number, number, number][] = [
      [0, 1.72, 0, 0.74],
      [-0.45, 1.45, 0.18, 0.52],
      [0.45, 1.48, -0.15, 0.54],
    ];
    for (const [cx, cy, cz, cr] of canopyCoords) {
      const puff = new THREE.Mesh(track(new THREE.DodecahedronGeometry(cr, 1)), mapleMat);
      puff.position.set(cx, cy, cz);
      puff.castShadow = true;
      addInkEdges(puff, 32);
      maple.add(puff);
    }
    env01Group.add(maple);
  }

  // PROP-04: Sparse grain market crate & balance scale (visible in Scene 03)
  const crateGroup = new THREE.Group();
  crateGroup.position.set(2.35, 0, 1.4);
  const crateMat = track(new THREE.MeshStandardMaterial({ color: 0x8a6948, roughness: 0.85 }));
  const crateBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.62, 0.65)), crateMat);
  crateBox.position.y = 0.31;
  crateBox.castShadow = true;
  addInkEdges(crateBox);
  crateGroup.add(crateBox);
  const sackMat = track(new THREE.MeshStandardMaterial({ color: 0xbba47d, roughness: 0.92 }));
  const emptySack = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.14, 0.36)), sackMat);
  emptySack.position.set(-0.1, 0.68, 0.05);
  emptySack.rotation.y = 0.2;
  crateGroup.add(emptySack);
  const scalePole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.03, 0.52, 8)), trimMat);
  scalePole.position.set(0.24, 0.88, -0.1);
  crateGroup.add(scalePole);
  const scaleArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.03, 0.03)), trimMat);
  scaleArm.position.set(0.24, 1.12, -0.1);
  scaleArm.rotation.z = -0.18;
  crateGroup.add(scaleArm);
  env01Group.add(crateGroup);

  // PROP-01: Woven Seed Basket beside split-rail fence (Scene 01 post-planting, Scene 03 empty, Scene 09 frost-dusted)
  const basketGroup = new THREE.Group();
  basketGroup.position.set(-1.65, 0, -1.25);
  const basketMat = track(new THREE.MeshStandardMaterial({ color: 0xc89e59, roughness: 0.88 }));
  const basketBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.2, 0.34, 12)), basketMat);
  basketBody.position.y = 0.17;
  basketBody.castShadow = true;
  addInkEdges(basketBody, 25);
  basketGroup.add(basketBody);

  const basketRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.28, 0.032, 8, 16)),
    track(new THREE.MeshStandardMaterial({ color: 0x9f7438, roughness: 0.82 })),
  );
  basketRim.rotation.x = Math.PI / 2;
  basketRim.position.y = 0.34;
  basketGroup.add(basketRim);

  const basketSeeds = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    track(new THREE.MeshStandardMaterial({ color: 0xe6c15c, roughness: 0.72 })),
  );
  basketSeeds.scale.set(1, 0.35, 1);
  basketSeeds.position.y = 0.3;
  basketGroup.add(basketSeeds);

  const basketFrost = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.29, 0.285, 0.05, 12)),
    track(new THREE.MeshStandardMaterial({ color: 0xe6f0f7, roughness: 0.65 })),
  );
  basketFrost.position.y = 0.34;
  basketGroup.add(basketFrost);
  env01Group.add(basketGroup);

  // Contact shadow disc under CHAR-01
  const charShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.15, 0.8)),
    track(
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      }),
    ),
  );
  charShadow.rotation.x = -Math.PI / 2;
  charShadow.position.set(-0.6, 0.055, 2.2);
  env01Group.add(charShadow);

  // Deterministic Snow & Rain Particle Systems for ENV-01
  const snowCount = 340;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowGeo = track(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = track(
    new THREE.PointsMaterial({
      color: 0xf4f8fc,
      size: 0.15,
      map: softParticleTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  env01Group.add(snowPoints);

  const rainCount = 260;
  const rainPositions = new Float32Array(rainCount * 6); // 2 vertices per streak
  const rainGeo = track(new THREE.BufferGeometry());
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = track(
    new THREE.LineBasicMaterial({ color: 0xaec8dc, transparent: true, opacity: 0 }),
  );
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  env01Group.add(rainLines);

  // =========================================================================
  // ENV-02: NORTH ATLANTIC REGIONAL RELIEF & FROST VIGNETTE (Scene 02)
  // =========================================================================
  const env02Group = new THREE.Group();
  scene.add(env02Group);

  const oceanSlab = new THREE.Mesh(
    track(new THREE.BoxGeometry(12.6, 0.44, 8.4)),
    track(new THREE.MeshStandardMaterial({ color: 0x20445e, roughness: 0.42, metalness: 0.12 })),
  );
  oceanSlab.position.y = -0.22;
  addInkEdges(oceanSlab);
  env02Group.add(oceanSlab);

  const landPlateMat = track(new THREE.MeshStandardMaterial({ color: 0x7e9664, roughness: 0.84 }));
  const makeLandmassGeo = (pts: [number, number][], depth: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    const g = track(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05 }));
    g.rotateX(-Math.PI / 2);
    return g;
  };

  // Sculpted North America East Coast relief
  const naRelief = new THREE.Mesh(
    makeLandmassGeo(
      [
        [-1.7, -2.3],
        [0.9, -2.2],
        [1.55, -1.2],
        [1.25, -0.1],
        [1.45, 1.0],
        [0.4, 2.2],
        [-1.5, 2.0],
        [-1.85, 0.1],
      ],
      0.34,
    ),
    landPlateMat,
  );
  naRelief.position.set(-3.45, 0.0, 0.35);
  addInkEdges(naRelief, 26);
  env02Group.add(naRelief);

  // Sculpted Western Europe relief
  const euRelief = new THREE.Mesh(
    makeLandmassGeo(
      [
        [-1.4, -1.9],
        [1.1, -2.0],
        [1.8, -0.8],
        [1.55, 0.9],
        [0.3, 1.9],
        [-1.25, 1.5],
        [-1.65, 0.4],
        [-1.05, -0.5],
      ],
      0.36,
    ),
    landPlateMat,
  );
  euRelief.position.set(3.25, 0.0, -0.25);
  addInkEdges(euRelief, 26);
  env02Group.add(euRelief);

  // Appalachian & Alpine low-poly mountain chains
  const alpineMat = track(new THREE.MeshStandardMaterial({ color: 0x6b7c74, roughness: 0.88 }));
  for (const [px, pz, h] of [
    [-3.9, -0.4, 0.58],
    [-3.3, 0.35, 0.65],
    [-2.8, 0.95, 0.52],
    [3.1, -0.2, 0.7],
    [3.85, -0.55, 0.62],
    [2.65, -0.8, 0.48],
  ] as [number, number, number][]) {
    const peak = new THREE.Mesh(track(new THREE.ConeGeometry(0.46, h, 5)), alpineMat);
    peak.position.set(px, 0.35 + h * 0.5, pz);
    addInkEdges(peak, 25);
    env02Group.add(peak);
  }

  // Regional frost overlay patches & drifting cold-front clouds
  const frostPatchMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd8eaf4,
      roughness: 0.65,
      transparent: true,
      opacity: 0.86,
    }),
  );
  const naFrost = new THREE.Mesh(
    makeLandmassGeo(
      [
        [-1.25, -1.3],
        [0.85, -1.1],
        [1.05, 0.4],
        [-0.4, 1.2],
        [-1.3, 0.2],
      ],
      0.08,
    ),
    frostPatchMat,
  );
  naFrost.position.set(-3.4, 0.35, -0.25);
  env02Group.add(naFrost);
  const euFrost = new THREE.Mesh(
    makeLandmassGeo(
      [
        [-1.1, -1.2],
        [1.0, -1.25],
        [1.3, 0.35],
        [-0.2, 1.1],
        [-1.15, 0.2],
      ],
      0.08,
    ),
    frostPatchMat,
  );
  euFrost.position.set(3.25, 0.37, -0.55);
  env02Group.add(euFrost);

  const coldFrontClouds: THREE.Mesh[] = [];
  const frontCloudMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd4e4f2, roughness: 0.9, transparent: true, opacity: 0.42 }),
  );
  for (let i = 0; i < 6; i++) {
    const cloud = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.08, 1)), frontCloudMat);
    cloud.scale.set(1.45, 0.36, 0.95);
    cloud.position.set(-3.8 + i * 1.5, 1.75 + (i % 2) * 0.24, -1.6 + (i % 3) * 0.75);
    env02Group.add(cloud);
    coldFrontClouds.push(cloud);
  }

  // Rural stone cottage & frosted pines vignette (rises into view in second half of Scene 02)
  const ruralVignette = new THREE.Group();
  ruralVignette.position.set(0, 0.38, 1.5);
  const cottageWall = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 1.12, 1.32)), stoneMat);
  cottageWall.position.set(1.2, 0.56, -0.5);
  addInkEdges(cottageWall);
  ruralVignette.add(cottageWall);
  const cottageWin = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.38, 0.08)), windowGlowMat);
  cottageWin.position.set(1.2, 0.6, 0.17);
  ruralVignette.add(cottageWin);
  const cottageRoof = new THREE.Mesh(track(new THREE.ConeGeometry(1.28, 0.88, 4)), roofSlateMat);
  cottageRoof.position.set(1.2, 1.54, -0.5);
  cottageRoof.rotation.y = Math.PI / 4;
  addInkEdges(cottageRoof);
  ruralVignette.add(cottageRoof);
  const cottageRoofSnow = new THREE.Mesh(track(new THREE.ConeGeometry(1.22, 0.35, 4)), frostPatchMat);
  cottageRoofSnow.position.set(1.2, 1.82, -0.5);
  cottageRoofSnow.rotation.y = Math.PI / 4;
  ruralVignette.add(cottageRoofSnow);
  for (const [fx, fz, fh] of [[-1.3, -0.2, 1.65], [-1.9, -0.65, 1.25]] as [number, number, number][]) {
    const fTree = new THREE.Mesh(track(new THREE.ConeGeometry(0.62, fh, 7)), frostPatchMat);
    fTree.position.set(fx, fh * 0.52, fz);
    addInkEdges(fTree, 35);
    ruralVignette.add(fTree);
  }
  env02Group.add(ruralVignette);

  // =========================================================================
  // ENV-03: SUMBAWA ISLAND & MOUNT TAMBORA, APRIL 1815 (Scene 05)
  // =========================================================================
  const env03Group = new THREE.Group();
  scene.add(env03Group);

  const tropicalOcean = new THREE.Mesh(
    track(new THREE.PlaneGeometry(90, 90)),
    track(new THREE.MeshStandardMaterial({ color: 0x185269, roughness: 0.3, metalness: 0.18 })),
  );
  tropicalOcean.rotation.x = -Math.PI / 2;
  env03Group.add(tropicalOcean);

  // Expanding volcanic ocean shockwave / wave rings around Sumbawa
  const oceanWaveMats: THREE.MeshBasicMaterial[] = [];
  const oceanWaves: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const wMat = track(
      new THREE.MeshBasicMaterial({ color: 0x7fd4e6, transparent: true, opacity: 0.38, side: THREE.DoubleSide }),
    );
    const wave = new THREE.Mesh(track(new THREE.RingGeometry(0.85, 1.0, 32)), wMat);
    wave.rotation.x = -Math.PI / 2;
    wave.position.y = 0.04;
    env03Group.add(wave);
    oceanWaves.push(wave);
    oceanWaveMats.push(wMat);
  }

  // Sculpted island base + tropical coastal foliage skirt + palm groves
  const islandBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(7.8, 10.2, 1.1, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0x3b6e38, roughness: 0.88 })),
  );
  islandBase.position.y = 0.45;
  addInkEdges(islandBase, 32);
  env03Group.add(islandBase);

  const foothills = new THREE.Mesh(
    track(new THREE.ConeGeometry(6.3, 2.3, 20, 1, true)),
    track(new THREE.MeshStandardMaterial({ color: 0x456b38, roughness: 0.9, side: THREE.DoubleSide })),
  );
  foothills.position.y = 1.65;
  env03Group.add(foothills);

  // Sumbawa coastal palm silhouettes & volcanic rocky crags
  const palmMat = track(new THREE.MeshStandardMaterial({ color: 0x4b7d3b, roughness: 0.85 }));
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.25;
    const rad = 7.4 + (i % 2) * 0.8;
    const palm = new THREE.Group();
    palm.position.set(Math.cos(ang) * rad, 0.95, Math.sin(ang) * rad);
    const pTrunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.12, 0.95, 6)), trunkMat);
    pTrunk.position.y = 0.48;
    pTrunk.rotation.z = Math.cos(ang) * 0.14;
    palm.add(pTrunk);
    const pCrown = new THREE.Mesh(track(new THREE.ConeGeometry(0.55, 0.35, 6)), palmMat);
    pCrown.position.y = 0.98;
    palm.add(pCrown);
    env03Group.add(palm);
  }

  // Mount Tambora stratovolcano via radially sculpted LatheGeometry
  const volcanoProfile = [
    new THREE.Vector2(5.45, 0.8),
    new THREE.Vector2(4.4, 1.55),
    new THREE.Vector2(3.45, 2.4),
    new THREE.Vector2(2.35, 3.65),
    new THREE.Vector2(1.48, 4.92),
    new THREE.Vector2(1.06, 5.12),
    new THREE.Vector2(0.55, 4.35),
    new THREE.Vector2(0.0, 4.2),
  ];
  const volcanoGeo = track(new THREE.LatheGeometry(volcanoProfile, 32));
  const vPos = volcanoGeo.attributes.position;
  for (let i = 0; i < vPos.count; i++) {
    const vx = vPos.getX(i);
    const vy = vPos.getY(i);
    const vz = vPos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r > 1.15 && vy < 4.95) {
      const ang = Math.atan2(vz, vx);
      const ridge = Math.sin(ang * 7 + vy * 0.9) * 0.18 + Math.cos(ang * 11 - vy * 1.4) * 0.09;
      const scale = 1 + (ridge * (vy - 0.8)) / (r * 2.2);
      vPos.setX(i, vx * scale);
      vPos.setZ(i, vz * scale);
    }
  }
  volcanoGeo.computeVertexNormals();
  const volcanoMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xbda799,
      map: basaltPbr.albedoMap,
      roughnessMap: basaltPbr.roughnessMap,
      bumpMap: basaltPbr.bumpMap,
      bumpScale: 0.075,
      roughness: 0.92,
    }),
  );
  const volcanoMesh = new THREE.Mesh(volcanoGeo, volcanoMat);
  volcanoMesh.name = 'MountTamboraCone';
  addInkEdges(volcanoMesh, 26);
  env03Group.add(volcanoMesh);

  // Glowing caldera core & pulsing eruption PointLight (targeted by SelectiveBloomEffect)
  const magmaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff6a1a,
      emissive: 0xff4500,
      emissiveIntensity: 2.2,
      roughness: 0.4,
    }),
  );
  const magmaCore = new THREE.Mesh(track(new THREE.CircleGeometry(1.02, 20)), magmaMat);
  magmaCore.name = 'TamboraMagmaCore';
  magmaCore.rotation.x = -Math.PI / 2;
  magmaCore.position.y = 4.66;
  env03Group.add(magmaCore);

  const calderaLight = new THREE.PointLight(0xff6b22, 0, 26, 1.5);
  calderaLight.position.set(0, 5.6, 0);
  env03Group.add(calderaLight);

  const fissures: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.15;
    const fis = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.95, 0.14)), magmaMat);
    fis.position.set(Math.cos(ang) * 1.38, 4.45, Math.sin(ang) * 1.38);
    fis.rotation.y = -ang;
    fis.rotation.z = 0.46;
    env03Group.add(fis);
    fissures.push(fis);
  }

  // Pyroclastic shockwave ring + anvil umbrella plume + ash puffs
  const shockwaveMat = track(
    new THREE.MeshBasicMaterial({ color: 0xd8c2b0, transparent: true, opacity: 0, side: THREE.DoubleSide }),
  );
  const shockwaveRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.4, 0.16, 8, 32)), shockwaveMat);
  shockwaveRing.rotation.x = Math.PI / 2;
  shockwaveRing.position.y = 5.4;
  env03Group.add(shockwaveRing);

  const ashMat = track(new THREE.MeshStandardMaterial({ color: 0x2c2729, roughness: 0.96 }));
  const anvilPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const puff = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.15 + (i % 2) * 0.35, 1)), ashMat);
    puff.scale.set(1.35, 0.52, 1.35);
    env03Group.add(puff);
    anvilPuffs.push(puff);
  }

  const ashPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 24; i++) {
    const puff = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.65 + (i % 4) * 0.25, 1)), ashMat);
    env03Group.add(puff);
    ashPuffs.push(puff);
  }

  // Distinct translucent SO2 gas stream rising out of top
  const so2StreamPuffs: THREE.Mesh[] = [];
  const so2Mat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4c96b,
      emissive: 0xe6a832,
      emissiveIntensity: 0.78,
      transparent: true,
      opacity: 0.55,
      roughness: 0.4,
    }),
  );
  for (let i = 0; i < 14; i++) {
    const gas = new THREE.Mesh(track(new THREE.SphereGeometry(0.42 + (i % 3) * 0.14, 12, 12)), so2Mat);
    env03Group.add(gas);
    so2StreamPuffs.push(gas);
  }

  // Rising glowing ember sparks during Tambora eruption
  const emberCount = 120;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberGeo = track(new THREE.BufferGeometry());
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberMat = track(
    new THREE.PointsMaterial({
      color: 0xff8c36,
      size: 0.24,
      map: softParticleTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  env03Group.add(emberPoints);

  // Deterministic Rapier-baked ballistic volcanic tephra boulders (Scene 05)
  let activePhysicsSim: BakedPhysicsSimulation = buildAnalyticalBallisticSimulation();
  const ejectaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6e4a3d,
      map: basaltPbr.albedoMap,
      roughnessMap: basaltPbr.roughnessMap,
      emissive: 0xff4b14,
      emissiveIntensity: 1.1,
      roughness: 0.84,
    }),
  );
  const volcanicEjectaMeshes: THREE.Mesh[] = [];
  const ejectaBaseGeo = track(new THREE.DodecahedronGeometry(1.0, 0));
  for (let i = 0; i < EJECTA_BODY_COUNT; i++) {
    const boulder = new THREE.Mesh(ejectaBaseGeo, ejectaMat);
    boulder.name = `TamboraEjecta_${i}`;
    boulder.scale.setScalar(activePhysicsSim.radii[i]);
    boulder.castShadow = true;
    addInkEdges(boulder, 28);
    boulder.visible = false;
    env03Group.add(boulder);
    volcanicEjectaMeshes.push(boulder);
  }

  // =========================================================================
  // ENV-04: ATMOSPHERIC LAYERS & SULFATE AEROSOL MACRO (Scenes 06 & 07)
  // =========================================================================
  const env04Group = new THREE.Group();
  scene.add(env04Group);

  // Troposphere -> Tropopause -> Stratosphere glowing altitude bands
  const tropoBand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(9, 9, 0.08, 32, 1, true)),
    track(new THREE.MeshBasicMaterial({ color: 0x7cb8df, transparent: true, opacity: 0.42, side: THREE.DoubleSide })),
  );
  tropoBand.position.y = 4.0;
  env04Group.add(tropoBand);

  const stratoBand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(9, 9, 0.08, 32, 1, true)),
    track(new THREE.MeshBasicMaterial({ color: 0xe2b866, transparent: true, opacity: 0.45, side: THREE.DoubleSide })),
  );
  stratoBand.position.y = 9.5;
  env04Group.add(stratoBand);

  // Heavy volcanic ash cloud deck settling below tropopause (y < 3.6 in Scene 06)
  const settledAshPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const ashLayer = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.7 + (i % 3) * 0.25, 1)), ashMat);
    ashLayer.scale.set(1.4, 0.65, 1.2);
    env04Group.add(ashLayer);
    settledAshPuffs.push(ashLayer);
  }

  // Rising bonded triatomic SO2 gas molecules (Scene 06 -> reacting in Scene 07)
  const so2Molecules: THREE.Group[] = [];
  const sulfurCoreMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf2bf49, emissive: 0xc88a1e, emissiveIntensity: 0.55, roughness: 0.35 }),
  );
  const oxygenAtomMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd95f59, roughness: 0.35 }),
  );
  const bondMat = track(new THREE.MeshStandardMaterial({ color: 0xe8dfd0, roughness: 0.5 }));
  const bondGeo = track(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 8));
  for (let i = 0; i < 16; i++) {
    const mol = new THREE.Group();
    const sAtom = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 14, 14)), sulfurCoreMat);
    const o1 = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 12)), oxygenAtomMat);
    const o2 = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 12)), oxygenAtomMat);
    o1.position.set(0.26, 0.14, 0);
    o2.position.set(-0.26, 0.14, 0);
    const b1 = new THREE.Mesh(bondGeo, bondMat);
    b1.position.set(0.13, 0.07, 0);
    b1.rotation.z = -1.08;
    const b2 = new THREE.Mesh(bondGeo, bondMat);
    b2.position.set(-0.13, 0.07, 0);
    b2.rotation.z = 1.08;
    mol.add(sAtom, o1, o2, b1, b2);
    env04Group.add(mol);
    so2Molecules.push(mol);
  }

  // H2O / OH oxidant motes participating in Scene 07 chemical transformation
  const oxidantMotes: THREE.Mesh[] = [];
  const oxidantMat = track(
    new THREE.MeshStandardMaterial({ color: 0x7bc9ff, emissive: 0x3b8ec9, emissiveIntensity: 0.45, roughness: 0.3 }),
  );
  for (let i = 0; i < 12; i++) {
    const mote = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 10, 10)), oxidantMat);
    env04Group.add(mote);
    oxidantMotes.push(mote);
  }

  // Stylized macro crystalline sulfate aerosols + reflective albedo halos (Scene 07)
  const aerosolClusters: THREE.Group[] = [];
  const aerosolMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xa6f0ec,
      emissive: 0x2d7b8c,
      emissiveIntensity: 0.42,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const haloMat = track(
    new THREE.MeshBasicMaterial({ color: 0xbffaf6, transparent: true, opacity: 0.42 }),
  );
  for (let i = 0; i < 24; i++) {
    const cluster = new THREE.Group();
    const rSize = 0.22 + (i % 3) * 0.08;
    const drop = new THREE.Mesh(track(new THREE.IcosahedronGeometry(rSize, 0)), aerosolMat);
    addInkEdges(drop, 20);
    cluster.add(drop);
    if (i % 2 === 0) {
      const halo = new THREE.Mesh(track(new THREE.TorusGeometry(rSize * 1.45, 0.018, 6, 20)), haloMat);
      halo.rotation.x = i * 0.5;
      cluster.add(halo);
    }
    env04Group.add(cluster);
    aerosolClusters.push(cluster);
  }

  // =========================================================================
  // ENV-05: EARTH GLOBE & SOLAR SCATTERING (Scenes 04, 08, 11)
  // =========================================================================
  const env05Group = new THREE.Group();
  scene.add(env05Group);

  const EARTH_RADIUS = 3.2;
  const earthMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(EARTH_RADIUS, 48, 36)),
    track(
      new THREE.MeshStandardMaterial({
        map: earthTex,
        roughness: 0.72,
        metalness: 0.05,
      }),
    ),
  );
  env05Group.add(earthMesh);

  // Subtle stratospheric atmospheric rim halo
  const atmoRim = new THREE.Mesh(
    track(new THREE.SphereGeometry(EARTH_RADIUS * 1.07, 40, 28)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x8cc7f0,
        transparent: true,
        opacity: 0.16,
        side: THREE.BackSide,
      }),
    ),
  );
  env05Group.add(atmoRim);

  // Stratospheric aerosol belt (Points around mid-latitudes)
  const beltCount = 260;
  const beltPositions = new Float32Array(beltCount * 3);
  for (let i = 0; i < beltCount; i++) {
    const lon = (i / beltCount) * 360 - 180;
    const lat = Math.sin(i * 1.7) * 48 + 8; // concentrated from tropics through northern mid-latitudes
    const r = EARTH_RADIUS * (1.06 + (i % 5) * 0.012);
    const p = latLonToSphere(lat, lon, r);
    beltPositions[i * 3] = p.x;
    beltPositions[i * 3 + 1] = p.y;
    beltPositions[i * 3 + 2] = p.z;
  }
  const beltGeo = track(new THREE.BufferGeometry());
  beltGeo.setAttribute('position', new THREE.BufferAttribute(beltPositions, 3));
  const beltMat = track(
    new THREE.PointsMaterial({
      color: 0x9ef5ef,
      size: 0.14,
      map: softParticleTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const aerosolBelt = new THREE.Points(beltGeo, beltMat);
  env05Group.add(aerosolBelt);

  // Geodesic arc connecting New England (42.4°N, -71.1°W) -> Sumbawa (-8.25°S, 118.0°E)
  const nePos = latLonToSphere(42.4, -71.1, EARTH_RADIUS * 1.02);
  const sumbawaPos = latLonToSphere(-8.25, 118.0, EARTH_RADIUS * 1.02);
  const europePos = latLonToSphere(48.8, 2.3, EARTH_RADIUS * 1.02);

  // Pin markers & geodesic connection arcs (children of earthMesh so they stay locked to continents)
  const makePin = (pos: THREE.Vector3, colorHex: number) => {
    const pin = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.11, 14, 14)),
      track(new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.9 })),
    );
    pin.position.copy(pos);
    earthMesh.add(pin);
    return pin;
  };
  const nePin = makePin(nePos, 0x7fd4f7);
  const sumbawaPin = makePin(sumbawaPos, 0xff7733);
  const euPin = makePin(europePos, 0x7fd4f7);

  // Deep-space 360-star field for ENV-05 orbital scenes
  const starCount = 360;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const u = ((i * 0.6180339887) % 1) * 2 - 1;
    const phi = i * 2.39996323;
    const rad = 42 + (i % 5) * 4.5;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    starPositions[i * 3] = rad * s * Math.cos(phi);
    starPositions[i * 3 + 1] = rad * u;
    starPositions[i * 3 + 2] = rad * s * Math.sin(phi);
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = track(
    new THREE.PointsMaterial({
      color: 0xdfeaf7,
      size: 0.24,
      map: softParticleTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  const starField = new THREE.Points(starGeo, starMat);
  env05Group.add(starField);

  const buildGreatCircleArc = (a: THREE.Vector3, b: THREE.Vector3, colorHex: number) => {
    const pts: THREE.Vector3[] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const v = a.clone().lerp(b, f).normalize();
      const lift = Math.sin(f * Math.PI) * 0.65;
      v.multiplyScalar(EARTH_RADIUS * 1.02 + lift);
      pts.push(v);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      track(new THREE.TubeGeometry(curve, 32, 0.032, 6, false)),
      track(new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.78 })),
    );
    earthMesh.add(tube);
    return { tube, curve };
  };
  const arcToNEObj = buildGreatCircleArc(sumbawaPos, nePos, 0xf2bf49);
  const arcToEUObj = buildGreatCircleArc(sumbawaPos, europePos, 0x9ef5ef);
  const arcToNE = arcToNEObj.tube;
  const arcToEU = arcToEUObj.tube;

  // Traveling signal beads gliding along great-circle cooling arcs
  const arcPulseNE = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.09, 10, 10)),
    track(new THREE.MeshBasicMaterial({ color: 0xfff1a8 })),
  );
  const arcPulseEU = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.09, 10, 10)),
    track(new THREE.MeshBasicMaterial({ color: 0xbffaf6 })),
  );
  earthMesh.add(arcPulseNE, arcPulseEU);

  // Incoming & scattered sunlight rays with 3D directional arrowheads (Scene 08)
  const sunRaysGroup = new THREE.Group();
  const rayInMat = track(new THREE.MeshBasicMaterial({ color: 0xffdc64, transparent: true, opacity: 0.9 }));
  const rayScatterMat = track(new THREE.MeshBasicMaterial({ color: 0xa6f0ec, transparent: true, opacity: 0.84 }));
  const sunRays: { incoming: THREE.Group; scattered: THREE.Group; passThrough: boolean; baseY: number }[] = [];

  for (let i = 0; i < 7; i++) {
    const yOff = (i - 3) * 0.65;
    const inGroup = new THREE.Group();
    const inShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 2.4, 8)), rayInMat);
    inShaft.rotation.z = Math.PI / 2;
    const inTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.095, 0.26, 8)), rayInMat);
    inTip.rotation.z = Math.PI / 2;
    inTip.position.x = -1.25;
    inGroup.add(inShaft, inTip);
    inGroup.position.set(5.1, yOff, 1.3);
    sunRaysGroup.add(inGroup);

    const passThrough = i % 2 === 0;
    const scGroup = new THREE.Group();
    const scMat = passThrough ? rayInMat : rayScatterMat;
    const scShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.026, 1.75, 8)), scMat);
    scShaft.rotation.z = Math.PI / 2;
    const scTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.085, 0.24, 8)), scMat);
    scTip.rotation.z = passThrough ? Math.PI / 2 : -Math.PI / 2;
    scTip.position.x = passThrough ? -0.92 : 0.92;
    scGroup.add(scShaft, scTip);
    scGroup.rotation.z = passThrough ? 0 : i % 3 === 1 ? 0.65 : -0.65;
    scGroup.position.set(passThrough ? 2.7 : 4.2, yOff + (passThrough ? 0 : 0.45), 1.3);
    sunRaysGroup.add(scGroup);

    sunRays.push({ incoming: inGroup, scattered: scGroup, passThrough, baseY: yOff });
  }
  env05Group.add(sunRaysGroup);

  // =========================================================================
  // CALLOUTS & EVALUATOR
  // =========================================================================
  const charAnchorWorld = new THREE.Vector3(-0.6, 0.08, 2.2);
  const so2WorldAnchor = new THREE.Vector3(0, 7.2, 0);
  const ashWorldAnchor = new THREE.Vector3(-1.3, 4.5, 0);
  const aerosolWorldAnchor = new THREE.Vector3(0, 10.6, 0);
  const sunScatterAnchor = new THREE.Vector3(4.5, 2.2, 1.3);
  const tamboraAnchor = new THREE.Vector3(0, 5.8, 0);

  const callouts = [
    { id: 'tambora', label: 'MOUNT TAMBORA · SUMBAWA', sublabel: 'APRIL 1815', worldPos: tamboraAnchor, visible: false },
    { id: 'ash', label: 'VOLCANIC ASH', sublabel: 'SETTLES LOWER', worldPos: ashWorldAnchor, visible: false },
    { id: 'so2', label: 'SO₂ GAS PLUME', sublabel: 'RISES TO STRATOSPHERE', worldPos: so2WorldAnchor, visible: false },
    { id: 'aerosol', label: 'SULFATE AEROSOLS', sublabel: 'MACRO SCIENTIFIC VIEW', worldPos: aerosolWorldAnchor, visible: false },
    { id: 'scatter', label: 'SUNLIGHT SCATTERING', sublabel: 'PARTIAL REFLECTION', worldPos: sunScatterAnchor, visible: false },
  ];

  // Scratch vectors to avoid GC in frame loop
  const _camPos = new THREE.Vector3();
  const _camTarget = new THREE.Vector3();
  const _warmSky = new THREE.Color(0x9bcbe8);
  const _coldSky = new THREE.Color(0x697a89);
  const _spaceSky = new THREE.Color(0x0c1320);
  const _volcanoSky = new THREE.Color(0x3a2a2c);
  const _stratoSky = new THREE.Color(0x16243b);

  const _warmGrass = new THREE.Color(0x6c9c4c);
  const _coldGrass = new THREE.Color(0x7e8f85);
  const _frozenGrass = new THREE.Color(0x9aa9ae);
  const _warmSoil = new THREE.Color(0x5b4230);
  const _coldSoil = new THREE.Color(0x6c6866);
  const _warmStem = new THREE.Color(0x5c9b38);
  const _deadStem = new THREE.Color(0x7c6f4a);

  const _ejectaPos = new THREE.Vector3();
  const _ejectaQuat = new THREE.Quaternion();
  const _dofTargetWorld = new THREE.Vector3();
  const _warmMaple = new THREE.Color(0x5c9640);
  const _coldMaple = new THREE.Color(0x8e7255);
  const bloomObjects: THREE.Object3D[] = [
    magmaCore,
    ...fissures,
    ...so2StreamPuffs,
    ...volcanicEjectaMeshes,
    ...so2Molecules,
    ...aerosolClusters,
    nePin,
    sumbawaPin,
    euPin,
    arcPulseNE,
    arcPulseEU,
    ...sunRays.map((r) => r.incoming),
    ...sunRays.map((r) => r.scattered),
  ];

  const activeProps: Record<string, { visible: boolean; state: string }> = {};

  const handles: WorldHandles = {
    scene,
    camera,
    charAnchorWorld,
    charVisible: true,
    activeProps,
    bloomObjects,
    cameraLens: {
      sceneId: '01',
      fovDeg: 54,
      focusDistance: 8.6,
      focusRange: 6.5,
      bokehScale: 1.2,
      narrativePurpose: '',
      mode: 'eased_keyframes',
    },
    dofTargetWorld: _dofTargetWorld,
    physicsEngine: activePhysicsSim.engine,
    setPhysicsSimulation(sim: BakedPhysicsSimulation) {
      activePhysicsSim = sim;
      handles.physicsEngine = sim.engine;
      for (let i = 0; i < volcanicEjectaMeshes.length; i++) {
        volcanicEjectaMeshes[i].scale.setScalar(sim.radii[i] ?? 0.2);
      }
    },
    callouts,
    updateForEvaluation(ev: TimelineEvaluation) {
      const { scene: sc, sceneProgress: p, frame, coldFactor } = ev;
      const t = frame / 30;

      // Reset visibility
      env01Group.visible = false;
      env02Group.visible = false;
      env03Group.visible = false;
      env04Group.visible = false;
      env05Group.visible = false;
      crateGroup.visible = false;
      basketGroup.visible = false;
      sunRaysGroup.visible = false;
      charShadow.visible = false;
      handles.charVisible = false;
      calderaLight.intensity = 0;
      for (const key of Object.keys(activeProps)) delete activeProps[key];
      for (const c of callouts) c.visible = false;

      // Default light reset
      keyLight.color.setHex(0xfff1d6);
      keyLight.intensity = 1.85;
      keyLight.position.set(-8, 14, 9);
      hemiLight.intensity = 0.95;

      // -------------------------------------------------------------------
      // SCENES 01, 03, 09, 10: ENV-01 NEW ENGLAND FARMSTEAD
      // -------------------------------------------------------------------
      if (sc.id === '01' || sc.id === '03' || sc.id === '09' || sc.id === '10') {
        env01Group.visible = true;
        handles.charVisible = sc.id !== '10';
        charShadow.visible = handles.charVisible;

        // Sky & grass grading based on coldFactor
        const bg = _warmSky.clone().lerp(_coldSky, coldFactor);
        (scene.background as THREE.Color).copy(bg);
        fog.color.copy(bg);
        fog.density = lerp(0.014, 0.032, coldFactor);

        groundMat.color.copy(_warmGrass).lerp(sc.id === '09' || sc.id === '10' ? _frozenGrass : _coldGrass, coldFactor);
        soilMat.color.copy(_warmSoil).lerp(_coldSoil, sc.id === '09' || sc.id === '10' ? 0.72 : coldFactor * 0.45);
        mapleMat.color.copy(_warmMaple).lerp(_coldMaple, coldFactor);
        keyLight.intensity = lerp(1.9, 1.15, coldFactor);
        keyLight.color.setHex(coldFactor > 0.5 ? 0xdbe6f2 : 0xfff1d6);

        // Snow/frost caps on roofs, porch, well, stone wall & fence rails
        const snowCapAlpha =
          sc.id === '01'
            ? smoothstep(0.62, 0.96, p) * 0.55
            : sc.id === '03'
              ? smoothstep(0.55, 0.85, p) * 0.82
              : 0.95;
        snowCapMat.opacity = snowCapAlpha;
        for (let i = 0; i < snowCaps.length; i++) {
          snowCaps[i].visible = snowCapAlpha > 0.02;
        }

        // Animated farmhouse chimney smoke in chill/winter weather
        const showSmoke = coldFactor > 0.35;
        chimneySmokeMat.opacity = showSmoke ? 0.42 * smoothstep(0.35, 0.85, coldFactor) : 0;
        for (let i = 0; i < chimneySmokePuffs.length; i++) {
          const sm = chimneySmokePuffs[i];
          sm.visible = showSmoke;
          if (showSmoke) {
            const ph = ((i / chimneySmokePuffs.length) + t * 0.28) % 1;
            sm.position.set(0.95 + ph * 0.7, 4.05 + ph * 1.45, -0.4 - ph * 0.25);
            sm.scale.setScalar(0.6 + ph * 1.3);
          }
        }

        // Crops state
        const damage = sc.id === '01' ? coldFactor * 0.2 : sc.id === '03' ? 0.65 : 1.0;
        stemMat.color.copy(_warmStem).lerp(_deadStem, damage);
        leafMat.color.copy(_warmStem).lerp(_deadStem, damage);

        const windPhase = t * (1.8 + coldFactor * 2.5);
        for (let i = 0; i < cropStalks.length; i++) {
          const st = cropStalks[i];
          const droop = damage * 0.42;
          const sway = Math.sin(windPhase + i * 0.5) * (0.04 + coldFactor * 0.09);
          st.group.rotation.z = droop + sway;
          st.group.scale.y = lerp(1.0, 0.68, damage);
        }

        // Snow, Rain, wet soil specular & PROP-01 / PROP-04 continuity states
        let snowOpacity = 0;
        let rainOpacity = 0;
        if (sc.id === '01') {
          snowOpacity = smoothstep(0.48, 0.85, p) * 0.92;
          basketGroup.visible = p >= 0.52;
          basketGroup.rotation.set(0, 0.2, 0);
          basketMat.color.setHex(0xc89e59);
          basketSeeds.visible = true;
          basketFrost.visible = false;
          soilMat.roughness = 0.95;
          puddleMat.opacity = 0;
          activeProps['PROP-01'] = { visible: true, state: 'full_golden_seeds' };
          activeProps['PROP-02'] = { visible: true, state: 'dry_timber' };
          activeProps['PROP-03'] = { visible: true, state: 'upright_green_shoots' };
        } else if (sc.id === '03') {
          rainOpacity = p < 0.65 ? 0.68 : lerp(0.68, 0.18, (p - 0.65) / 0.35);
          snowOpacity = smoothstep(0.45, 0.72, p) * 0.88;
          crateGroup.visible = p > 0.48;
          basketGroup.visible = true;
          basketGroup.rotation.set(0, 0.35, 0);
          basketMat.color.setHex(0xa8834a);
          basketSeeds.visible = false;
          basketFrost.visible = false;
          soilMat.roughness = lerp(0.88, 0.42, smoothstep(0.1, 0.45, p));
          puddleMat.opacity = smoothstep(0.15, 0.5, p) * 0.58;
          activeProps['PROP-01'] = { visible: true, state: 'empty_abandoned_beside_fence' };
          activeProps['PROP-02'] = { visible: true, state: 'wet_darkened_timber' };
          activeProps['PROP-03'] = { visible: true, state: 'rain_soaked_drooping' };
          activeProps['PROP-04'] = { visible: crateGroup.visible, state: 'sparse_scarcity_crate' };
        } else if (sc.id === '09') {
          snowOpacity = 0.78;
          rainOpacity = 0.28;
          basketGroup.visible = true;
          basketGroup.rotation.set(0.08, 0.42, 0.12);
          basketMat.color.setHex(0x8a704c);
          basketSeeds.visible = false;
          basketFrost.visible = true;
          soilMat.roughness = 0.72;
          puddleMat.opacity = 0.25;
          activeProps['PROP-01'] = { visible: true, state: 'weathered_frost_dusted' };
          activeProps['PROP-02'] = { visible: true, state: 'frost_rimmed_timber' };
          activeProps['PROP-03'] = { visible: true, state: 'wilted_stunted_frosted' };
        } else if (sc.id === '10') {
          snowOpacity = 0.68;
          soilMat.roughness = 0.82;
          puddleMat.opacity = 0.12;
          activeProps['PROP-02'] = { visible: true, state: 'frost_rimmed_aerial' };
          activeProps['PROP-03'] = { visible: true, state: 'wilted_aerial' };
        }

        for (let i = 0; i < puddleMeshes.length; i++) {
          puddleMeshes[i].visible = puddleMat.opacity > 0.02;
        }

        snowMat.opacity = snowOpacity;
        if (snowOpacity > 0.01) {
          const arr = snowGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < snowCount; i++) {
            const seed = i * 17.31;
            const drift = Math.sin(t * 1.4 + i) * 0.28;
            const x = (((seed * 3.1 + t * (0.65 + (i % 3) * 0.22) + drift) % 18) + 18) % 18 - 9;
            const y = 8.5 - (((seed * 1.7 + t * (1.8 + (i % 4) * 0.3)) % 8.5) + 8.5) % 8.5;
            const z = (((seed * 2.3) % 14) + 14) % 14 - 7;
            arr[i * 3] = x;
            arr[i * 3 + 1] = y;
            arr[i * 3 + 2] = z;
          }
          snowGeo.attributes.position.needsUpdate = true;
        }

        rainMat.opacity = rainOpacity;
        if (rainOpacity > 0.01) {
          const rArr = rainGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < rainCount; i++) {
            const seed = i * 11.7;
            const x = (((seed * 2.7) % 16) + 16) % 16 - 8;
            const y = 9.0 - (((seed * 1.9 + t * 9.5) % 9.0) + 9.0) % 9.0;
            const z = (((seed * 3.3) % 12) + 12) % 12 - 5;
            rArr[i * 6] = x;
            rArr[i * 6 + 1] = y;
            rArr[i * 6 + 2] = z;
            rArr[i * 6 + 3] = x - 0.14;
            rArr[i * 6 + 4] = y - 0.45;
            rArr[i * 6 + 5] = z;
          }
          rainGeo.attributes.position.needsUpdate = true;
        }

        // CHAR-01 staging per ENV-01 scene
        if (sc.id === '01') {
          charAnchorWorld.set(-0.6, 0.08, 2.2);
          charShadow.position.set(-0.6, 0.06, 2.2);
        } else if (sc.id === '03') {
          charAnchorWorld.set(-0.4, 0.08, 1.8);
          charShadow.position.set(-0.4, 0.06, 1.8);
        } else if (sc.id === '09') {
          charAnchorWorld.set(-0.5, 0.08, 2.1);
          charShadow.position.set(-0.5, 0.06, 2.1);
        }
      }

      // -------------------------------------------------------------------
      // SCENE 02: NORTH ATLANTIC REGIONAL WEATHER MAP & VIGNETTE
      // -------------------------------------------------------------------
      else if (sc.id === '02') {
        env02Group.visible = true;
        (scene.background as THREE.Color).setHex(0x526475);
        fog.color.setHex(0x526475);
        fog.density = 0.014;

        for (let i = 0; i < coldFrontClouds.length; i++) {
          const cl = coldFrontClouds[i];
          cl.position.x = -3.8 + i * 1.5 + Math.sin(t * 0.7 + i) * 0.45;
        }
        ruralVignette.position.y = lerp(-2.2, 0.38, smoothstep(0.35, 0.72, p));
      }

      // -------------------------------------------------------------------
      // SCENE 05: MOUNT TAMBORA ERUPTS (APRIL 1815)
      // -------------------------------------------------------------------
      else if (sc.id === '05') {
        env03Group.visible = true;
        (scene.background as THREE.Color).copy(_volcanoSky);
        fog.color.copy(_volcanoSky);
        fog.density = 0.012;
        keyLight.color.setHex(0xffc994);
        keyLight.intensity = 2.05;

        const erupt = smoothstep(0.18, 0.92, p);
        magmaMat.emissiveIntensity = 1.3 + erupt * 3.4 + Math.sin(t * 9) * 0.45;
        calderaLight.intensity = erupt * (6.2 + Math.sin(t * 11) * 1.1);

        // Ocean wave rings radiating from Sumbawa
        for (let i = 0; i < oceanWaves.length; i++) {
          const ph = ((i / oceanWaves.length) + t * 0.35) % 1;
          oceanWaves[i].scale.setScalar(10.5 + ph * 8.5);
          oceanWaveMats[i].opacity = (1 - ph) * 0.36;
        }

        // Pyroclastic shockwave ring expanding near eruption onset
        const shockProg = smoothstep(0.18, 0.56, p);
        shockwaveRing.visible = shockProg > 0.01 && shockProg < 0.99;
        shockwaveRing.scale.setScalar(1.0 + shockProg * 5.2);
        shockwaveRing.position.y = 5.35 + shockProg * 1.8;
        shockwaveMat.opacity = shockProg > 0 ? Math.sin(shockProg * Math.PI) * 0.65 : 0;

        // Organic volumetric umbrella cloud crown at top of eruption column
        for (let i = 0; i < anvilPuffs.length; i++) {
          const ap = anvilPuffs[i];
          ap.visible = erupt > 0.32;
          if (ap.visible) {
            const ang = (i / Math.max(1, anvilPuffs.length - 1)) * Math.PI * 2 + t * 0.12;
            const ringR = i === 0 ? 0 : (1.2 + erupt * 1.6);
            ap.position.set(
              Math.cos(ang) * ringR,
              lerp(8.6, 12.8, erupt) + (i === 0 ? 0.55 : 0),
              Math.sin(ang) * ringR,
            );
            const scAnv = 0.5 + erupt * 0.75;
            ap.scale.set(1.35 * scAnv, 0.56 * scAnv, 1.35 * scAnv);
          }
        }

        for (let i = 0; i < ashPuffs.length; i++) {
          const puff = ashPuffs[i];
          const phase = ((i / ashPuffs.length) + t * 0.24) % 1;
          const height = 4.9 + phase * (1.5 + erupt * 8.5);
          const spread = 0.35 + phase * (1.2 + erupt * 2.5);
          const angle = i * 2.1 + t * 0.42;
          puff.position.set(Math.cos(angle) * spread * 0.55, height, Math.sin(angle) * spread * 0.55);
          const s = (0.42 + erupt * 0.92) * (0.65 + phase * 1.12);
          puff.scale.setScalar(s);
          puff.visible = erupt > 0.05;
        }

        for (let i = 0; i < so2StreamPuffs.length; i++) {
          const gas = so2StreamPuffs[i];
          const phase = ((i / so2StreamPuffs.length) + t * 0.28) % 1;
          const height = 6.5 + phase * (3.0 + erupt * 7.8);
          gas.position.set(Math.sin(i * 1.9 + t) * 0.78, height, Math.cos(i * 1.4 + t) * 0.78);
          gas.scale.setScalar(0.65 + phase * 0.85);
          gas.visible = erupt > 0.32;
        }

        // Rising incandescent embers
        emberMat.opacity = erupt > 0.12 ? erupt * 0.9 : 0;
        if (emberMat.opacity > 0.01) {
          const eArr = emberGeo.attributes.position.array as Float32Array;
          for (let i = 0; i < emberCount; i++) {
            const ph = ((i / emberCount) + t * 0.45) % 1;
            const ang = i * 2.3999 + t * 0.9;
            const rad = 0.4 + ph * (1.8 + erupt * 2.2);
            eArr[i * 3] = Math.cos(ang) * rad;
            eArr[i * 3 + 1] = 4.8 + ph * (4.2 + erupt * 7.2);
            eArr[i * 3 + 2] = Math.sin(ang) * rad;
          }
          emberGeo.attributes.position.needsUpdate = true;
        }

        for (let i = 0; i < volcanicEjectaMeshes.length; i++) {
          const boulder = volcanicEjectaMeshes[i];
          const ok = sampleBakedEjecta(activePhysicsSim, i, frame, _ejectaPos, _ejectaQuat);
          boulder.visible = ok;
          if (ok) {
            boulder.position.copy(_ejectaPos);
            boulder.quaternion.copy(_ejectaQuat);
          }
        }

        callouts[0].visible = true; // MOUNT TAMBORA · SUMBAWA · APRIL 1815
        tamboraAnchor.set(0, 14.8, 0);
      }

      // -------------------------------------------------------------------
      // SCENES 06 & 07: ATMOSPHERIC LAYERS & SULFATE AEROSOL MACRO
      // -------------------------------------------------------------------
      else if (sc.id === '06' || sc.id === '07') {
        env04Group.visible = true;
        (scene.background as THREE.Color).copy(_stratoSky);
        fog.color.copy(_stratoSky);
        fog.density = 0.01;
        keyLight.color.setHex(0xfff5db);
        keyLight.intensity = 1.65;

        const isMacro = sc.id === '07';
        for (let i = 0; i < settledAshPuffs.length; i++) {
          const ash = settledAshPuffs[i];
          ash.visible = !isMacro;
          if (!isMacro) {
            const ang = (i / settledAshPuffs.length) * Math.PI * 2 + t * 0.14;
            const r = 1.5 + (i % 3) * 1.1;
            ash.position.set(Math.cos(ang) * r, 2.35 + (i % 2) * 0.45 - p * 0.45, Math.sin(ang) * r);
          }
        }

        for (let i = 0; i < so2Molecules.length; i++) {
          const mol = so2Molecules[i];
          const angle = i * 1.4 + t * 0.55;
          const baseY = isMacro ? 10.2 + Math.sin(i * 1.1) * 1.4 : lerp(2.0, 10.4, p) + (i % 5) * 0.8;
          const radius = isMacro ? 1.8 + (i % 3) * 0.5 : 1.4 + (i % 4) * 0.45;
          mol.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
          mol.rotation.set(t * 0.6 + i, t * 0.4, 0);
          mol.scale.setScalar(isMacro ? 1 - smoothstep(0.15, 0.75, p) * 0.85 : 1.0);
          mol.visible = !isMacro || p < 0.78;
        }

        for (let i = 0; i < oxidantMotes.length; i++) {
          const mote = oxidantMotes[i];
          mote.visible = isMacro && p < 0.82;
          if (mote.visible) {
            const ang = i * 1.8 - t * 0.9;
            const r = lerp(2.8, 0.7, smoothstep(0.05, 0.65, p)) + (i % 3) * 0.25;
            mote.position.set(Math.cos(ang) * r, 10.35 + Math.sin(i * 2.1 + t) * 0.9, Math.sin(ang) * r);
          }
        }

        for (let i = 0; i < aerosolClusters.length; i++) {
          const drop = aerosolClusters[i];
          const angle = i * 1.05 - t * 0.35;
          const r = 1.1 + (i % 4) * 0.65;
          drop.position.set(Math.cos(angle) * r, 10.4 + Math.sin(i * 1.7 + t) * 1.1, Math.sin(angle) * r);
          drop.rotation.set(t * 0.5 + i, t * 0.3, i);
          const grow = isMacro ? smoothstep(0.15, 0.65, p) * 1.15 : 0;
          drop.scale.setScalar(Math.max(0.001, grow));
          drop.visible = isMacro && p > 0.12;
        }

        if (sc.id === '06') {
          callouts[1].visible = p < 0.6;
          ashWorldAnchor.set(-1.6, 3.2, 0);
          callouts[2].visible = true;
          so2WorldAnchor.set(0, lerp(4.8, 9.6, p), 0);
        } else {
          callouts[3].visible = p > 0.15;
          callouts[3].label = 'SO₂ + H₂O / OH → SULFATE AEROSOLS';
          callouts[3].sublabel = 'STRATOSPHERIC TRANSFORMATION';
          aerosolWorldAnchor.set(0, 12.6, 0);
        }
      }

      // -------------------------------------------------------------------
      // SCENES 04, 08, 11: EARTH GLOBE & SOLAR SCATTERING
      // -------------------------------------------------------------------
      else {
        env05Group.visible = true;
        (scene.background as THREE.Color).copy(_spaceSky);
        fog.color.copy(_spaceSky);
        fog.density = 0.003;
        keyLight.position.set(10, 6, 8);
        keyLight.intensity = 1.9;

        const arcPhase = (t * 0.55) % 1;
        arcToNEObj.curve.getPointAt(arcPhase, arcPulseNE.position);
        arcToEUObj.curve.getPointAt((arcPhase + 0.35) % 1, arcPulseEU.position);

        if (sc.id === '04') {
          // Geographically grounded rotation from North America (lon -71) to Indonesia (lon 118)
          const rotY = lerp(-0.35, -3.63, smoothstep(0.08, 0.88, p));
          earthMesh.rotation.y = rotY;
          aerosolBelt.rotation.y = rotY;
          nePin.visible = true;
          sumbawaPin.visible = true;
          euPin.visible = true;
          arcToNE.visible = true;
          arcToEU.visible = false;
          arcPulseNE.visible = true;
          arcPulseEU.visible = false;
          beltMat.opacity = 0;
        } else if (sc.id === '08') {
          const rotY = -3.63 + p * 2.5;
          earthMesh.rotation.y = rotY;
          aerosolBelt.rotation.y = rotY * 1.15;
          nePin.visible = false;
          sumbawaPin.visible = true;
          euPin.visible = false;
          arcToNE.visible = false;
          arcToEU.visible = false;
          arcPulseNE.visible = false;
          arcPulseEU.visible = false;
          beltMat.opacity = smoothstep(0.05, 0.3, p) * 0.88;
          sunRaysGroup.visible = p > 0.22;

          const pulse = (t * 0.8) % 1;
          for (const r of sunRays) {
            r.incoming.position.x = lerp(6.0, 4.1, pulse);
            r.scattered.visible = p > 0.32;
          }

          callouts[3].visible = true;
          callouts[3].sublabel = 'STRATOSPHERIC VEIL';
          aerosolWorldAnchor.set(-1.1, 3.8, 1.0);
          callouts[4].visible = p > 0.32;
          sunScatterAnchor.set(3.2, 2.9, 1.3);
        } else {
          // Scene 11: Final balanced perspective showing Indonesia & distant ocean reach
          const rotY = lerp(-3.3, -1.1, p);
          earthMesh.rotation.y = rotY;
          aerosolBelt.rotation.y = rotY * 1.1;
          nePin.visible = true;
          sumbawaPin.visible = true;
          euPin.visible = true;
          arcToNE.visible = true;
          arcToEU.visible = true;
          arcPulseNE.visible = true;
          arcPulseEU.visible = true;
          beltMat.opacity = 0.55;
        }
      }

      // Deterministic Spline/Keyframe Camera Choreography + Lens Control
      const camEval = evaluateCameraChoreography(ev, _camPos, _camTarget);
      handles.cameraLens = camEval;
      _dofTargetWorld.copy(_camTarget);
      if (Math.abs(camera.fov - camEval.fovDeg) > 0.01) {
        camera.fov = camEval.fovDeg;
        camera.updateProjectionMatrix();
      }
      camera.position.copy(_camPos);
      camera.lookAt(_camTarget);
      camera.updateMatrixWorld();
    },
    dispose() {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };

  return handles;
}
