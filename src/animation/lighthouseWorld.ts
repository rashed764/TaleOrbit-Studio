import * as THREE from 'three';
import { AssetPipelineManager } from './assetPipeline';
import {
  type LighthouseCharacterSlot,
  type LighthouseLightingMood,
} from './lighthouseCharacters2d';
import {
  LIGHTHOUSE_CAMERA_COLLIDERS,
  LIGHTHOUSE_SUBSHOTS,
  auditLighthouseCameraClipping,
  evaluateLighthouseCamera,
  evaluateLighthouseSubShot,
  isCharacterQuoteActiveAt,
} from './lighthouseTimeline';
import type { BakedPhysicsSimulation } from './physicsSim';
import {
  preparedFileUrl,
  type PreparedProjectDetail,
} from './preparedProject';
import type { PreparedWorldHandles, PreparedWorldReport } from './preparedWorld';
import { smoothstep, type TimelineEvaluation } from './timeline';
import type { WorldHandles } from './worldBuilder';

export interface LighthouseWorldHandles extends PreparedWorldHandles {
  isLighthouseWorld: true;
  characterSlots: LighthouseCharacterSlot[];
  lightningFlashAlpha: number;
  beamOverlayIntensity: number;
  beaconWorldPos: [number, number, number];
  beamTargetWorldPos: [number, number, number];
  subShotLabel: string;
}

const _tmpVec = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();
const _tmpColor = new THREE.Color();
const _tmpTarget = new THREE.Vector3();

function findChildByName(root: THREE.Object3D, name: string): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (!found && obj.name === name) found = obj;
  });
  return found;
}

function setEmissiveByMaterialName(
  root: THREE.Object3D,
  materialName: string,
  intensity: number,
  colorHex?: number,
): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m instanceof THREE.MeshStandardMaterial && m.name === materialName) {
        if (colorHex !== undefined) m.emissive.setHex(colorHex);
        m.emissiveIntensity = intensity;
      }
    }
  });
}

function createVolumetricBeamShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColorCore: { value: new THREE.Color(0xfff0b0) },
      uColorOuter: { value: new THREE.Color(0xf6aa38) },
      uIntensity: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColorCore;
      uniform vec3 uColorOuter;
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        // vUv.y: 1.0 at apex (lantern) -> 0.0 at far flare end
        float axial = smoothstep(0.0, 0.85, vUv.y);
        float tipClip = smoothstep(1.0, 0.96, vUv.y);
        float nearFade = mix(0.28, 1.0, axial);
        vec3 V = normalize(vViewPos);
        float edge = pow(abs(dot(normalize(vNormalView), V)), 1.45);
        float shimmer = 0.92 + 0.08 * sin(uTime * 7.5 + vUv.y * 14.0);
        float alpha = axial * edge * nearFade * shimmer * uIntensity * (0.55 + 0.45 * tipClip);
        vec3 col = mix(uColorOuter, uColorCore, pow(edge, 1.6) * axial);
        gl_FragColor = vec4(col * (1.25 + uIntensity * 0.45), clamp(alpha, 0.0, 0.88));
      }
    `,
  });
}

export function buildLighthouseWorld(
  renderer: THREE.WebGLRenderer,
  detail: PreparedProjectDetail,
  isSoftwareGl: boolean,
  options: { assetManager?: AssetPipelineManager } = {},
): LighthouseWorldHandles {
  const ownsAssetManager = !options.assetManager;
  const assetManager = options.assetManager ?? new AssetPipelineManager();

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(0x0b1524);
  scene.background = skyColor.clone();
  const fog = new THREE.FogExp2(0x0b1524, 0.018);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(48, 1080 / 1920, 0.1, 220);
  camera.position.set(-7.4, 3.6, 5.2);

  // Lighting rig (driven cleanly per beat)
  const hemiLight = new THREE.HemisphereLight(0x6e8cb8, 0x18212e, 0.85);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xc8dcff, 1.35);
  keyLight.position.set(-10, 18, 12);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -20;
    keyLight.shadow.camera.right = 20;
    keyLight.shadow.camera.top = 20;
    keyLight.shadow.camera.bottom = -20;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 65;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7fa4d8, 0.65);
  rimLight.position.set(11, 8, -14);
  scene.add(rimLight);

  // Local warm interior lamp & flame light (Beat 1 & Beat 5)
  const interiorWarmLight = new THREE.PointLight(0xffb554, 0, 14, 1.5);
  interiorWarmLight.position.set(0.0, 1.1, 0.55);
  scene.add(interiorWarmLight);

  // Lightning strike flash light (Beat 4)
  const lightningLight = new THREE.PointLight(0xcbe6ff, 0, 48, 1.1);
  lightningLight.position.set(-0.4, 15.0, -13.5);
  scene.add(lightningLight);

  // Extended faceted ocean horizon skirt (replaces generic green field completely)
  const oceanSkirtGeo = new THREE.CircleGeometry(140, 48);
  const oceanSkirtMat = new THREE.MeshStandardMaterial({
    color: 0x0a1c30,
    roughness: 0.72,
    metalness: 0.14,
    flatShading: true,
  });
  const oceanSkirt = new THREE.Mesh(oceanSkirtGeo, oceanSkirtMat);
  oceanSkirt.rotation.x = -Math.PI / 2;
  oceanSkirt.position.set(0, 0.28, -14);
  oceanSkirt.receiveShadow = true;
  scene.add(oceanSkirt);

  // Distant dark coastal headland ridge silhouette on far horizon
  const ridgeGroup = new THREE.Group();
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x132133,
    roughness: 0.96,
    flatShading: true,
  });
  const ridgeConfigs = [
    { x: -24, z: -48, rx: 14, ry: 5.5, rz: 9 },
    { x: 18, z: -54, rx: 18, ry: 6.5, rz: 10 },
    { x: -42, z: -36, rx: 12, ry: 4.5, rz: 10 },
  ];
  for (const rc of ridgeConfigs) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(rc.rx, rc.ry * 2, 6), ridgeMat);
    m.position.set(rc.x, rc.ry * 0.45, rc.z);
    m.scale.set(1, 1, rc.rz / rc.rx);
    ridgeGroup.add(m);
  }
  scene.add(ridgeGroup);

  // World separation: exterior coastal world vs watch/lantern room interior
  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'LH-EXTERIOR-GROUP';
  scene.add(exteriorGroup);

  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'LH-INTERIOR-GROUP';
  interiorGroup.visible = false;
  scene.add(interiorGroup);

  // Enclosed watch-room floor & curved stone backdrop for Beat 1B/1C & Beat 5
  const interiorFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(5.8, 5.8, 0.2, 20),
    new THREE.MeshStandardMaterial({ color: 0x333036, roughness: 0.9, flatShading: true }),
  );
  interiorFloor.position.set(0, -0.1, -1.2);
  interiorFloor.receiveShadow = true;
  interiorGroup.add(interiorFloor);

  const interiorWall = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 5.6, 9.6, 16, 1, true, Math.PI * 0.55, Math.PI * 1.2),
    new THREE.MeshStandardMaterial({
      color: 0x363d4a,
      roughness: 0.92,
      flatShading: true,
      side: THREE.BackSide,
    }),
  );
  interiorWall.position.set(0, 4.7, -1.2);
  interiorGroup.add(interiorWall);

  // Generator concrete pad for 04B
  const genPadGroup = new THREE.Group();
  genPadGroup.name = 'LH-GEN-PAD';
  const genPad = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.35, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.94, flatShading: true }),
  );
  genPad.position.set(1.0, -0.14, -0.2);
  genPad.receiveShadow = true;
  genPadGroup.add(genPad);
  exteriorGroup.add(genPadGroup);

  // Volumetric Golden Lighthouse Beam rig (attached to BLDG-01 BeaconCoreAnchor once loaded)
  const beaconAnchorGroup = new THREE.Group();
  beaconAnchorGroup.name = 'LH-BEACON-RIG';
  beaconAnchorGroup.position.set(-0.43, 13.0, -14.39); // Refined after BLDG-01 load
  exteriorGroup.add(beaconAnchorGroup);

  const beamCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffe48a,
    transparent: true,
    opacity: 0.95,
    toneMapped: false,
  });
  const beamCoreOrb = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 12), beamCoreMat);
  beaconAnchorGroup.add(beamCoreOrb);

  const beamSpinGroup = new THREE.Group();
  beaconAnchorGroup.add(beamSpinGroup);

  const beamMatA = createVolumetricBeamShaderMaterial();
  const beamMatB = createVolumetricBeamShaderMaterial();
  const beamHaloMat = createVolumetricBeamShaderMaterial();
  beamHaloMat.uniforms.uColorCore.value.setHex(0xffd773);
  beamHaloMat.uniforms.uColorOuter.value.setHex(0xe58922);

  const beamLen = 38;
  const beamGeo = new THREE.CylinderGeometry(0.28, 5.4, beamLen, 24, 1, true);
  // Shift cylinder so narrow apex starts at origin and flares along +Z
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, beamLen * 0.5);

  const beamHaloGeo = new THREE.CylinderGeometry(0.48, 8.2, beamLen, 24, 1, true);
  beamHaloGeo.rotateX(Math.PI / 2);
  beamHaloGeo.translate(0, 0, beamLen * 0.5);

  const beamConeForward = new THREE.Mesh(beamGeo, beamMatA);
  const beamConeReverse = new THREE.Mesh(beamGeo, beamMatB);
  const beamConeHalo = new THREE.Mesh(beamHaloGeo, beamHaloMat);
  beamConeReverse.rotation.y = Math.PI;
  // Slightly angled downward so the golden sweep rakes the waves, rocks, and boats!
  beamSpinGroup.rotation.x = THREE.MathUtils.degToRad(13);
  beamSpinGroup.add(beamConeForward, beamConeReverse, beamConeHalo);

  const beamSpotLight = new THREE.SpotLight(0xffcf64, 0, 60, THREE.MathUtils.degToRad(28), 0.55, 1.0);
  beamSpotLight.position.set(0, 0, 0);
  const beamSpotTarget = new THREE.Object3D();
  beamSpotTarget.position.set(0, -5.2, 22);
  beamSpinGroup.add(beamSpotLight, beamSpotTarget);
  beamSpotLight.target = beamSpotTarget;

  // Crisp branching 3D electric lightning bolt hitting the arrestor rod during 04A
  const lightningBoltGroup = new THREE.Group();
  lightningBoltGroup.name = 'LH-ELECTRIC-BOLT';
  lightningBoltGroup.visible = false;
  const boltMat = new THREE.MeshBasicMaterial({
    color: 0xe6f6ff,
    toneMapped: false,
    transparent: true,
    opacity: 0.96,
  });
  const boltSegments: Array<[number, number, number, number, number, number, number]> = [
    [0.9, 6.2, 0.2, 0.2, 4.4, -0.1, 0.11],
    [0.2, 4.4, -0.1, 0.65, 2.7, 0.15, 0.09],
    [0.65, 2.7, 0.15, 0.02, 1.15, -0.05, 0.08],
    [0.02, 1.15, -0.05, 0.0, 0.0, 0.0, 0.07],
    // Side fork
    [0.2, 4.4, -0.1, -0.75, 3.0, 0.25, 0.05],
    [0.65, 2.7, 0.15, 1.35, 1.5, -0.2, 0.045],
  ];
  const boltGeoList: THREE.CylinderGeometry[] = [];
  const _upAxis = new THREE.Vector3(0, 1, 0);
  for (const [x1, y1, z1, x2, y2, z2, r] of boltSegments) {
    const p1 = new THREE.Vector3(x1, y1, z1);
    const p2 = new THREE.Vector3(x2, y2, z2);
    const dir = p2.clone().sub(p1);
    const len = dir.length();
    const g = new THREE.CylinderGeometry(r * 0.75, r, len, 6);
    boltGeoList.push(g);
    const seg = new THREE.Mesh(g, boltMat);
    seg.position.copy(p1).addScaledVector(dir, 0.5);
    seg.quaternion.setFromUnitVectors(_upAxis, dir.normalize());
    lightningBoltGroup.add(seg);
  }
  lightningBoltGroup.position.set(-0.43, 14.3, -14.39);
  exteriorGroup.add(lightningBoltGroup);

  // Dynamic storm rain streaks (procedural particle ribbons for exterior Beats 3, 4, 6, 7)
  const rainGroup = new THREE.Group();
  const rainCount = 140;
  const rainGeo = new THREE.BoxGeometry(0.025, 0.85, 0.025);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0xaac4e4,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  const rainDummy = new THREE.Object3D();
  const rainSeeds: Array<{ x: number; y: number; z: number; speed: number }> = [];
  for (let i = 0; i < rainCount; i++) {
    const s = {
      x: ((i * 73) % 100) / 100 * 24 - 12,
      y: ((i * 41) % 100) / 100 * 14,
      z: ((i * 29) % 100) / 100 * 22 - 17,
      speed: 14 + (i % 7) * 1.8,
    };
    rainSeeds.push(s);
  }
  rainGroup.add(rainMesh);
  rainGroup.visible = false;
  exteriorGroup.add(rainGroup);

  // Named GLB instance references for deterministic animation
  let env01Node: THREE.Object3D | null = null;
  let env02Node: THREE.Object3D | null = null;
  let env03Node: THREE.Object3D | null = null;
  let env04Node: THREE.Object3D | null = null;
  let bldg01Node: THREE.Object3D | null = null;
  let bldg02Node: THREE.Object3D | null = null;
  let mech01Interior: THREE.Object3D | null = null;
  let mech02Interior: THREE.Object3D | null = null;
  let prop01Interior: THREE.Object3D | null = null;
  let prop02Node: THREE.Object3D | null = null;
  let prop03Interior: THREE.Object3D | null = null;
  let prop04Pier: THREE.Object3D | null = null;
  let prop05HarborKit: THREE.Object3D | null = null;
  let prop05Buoy: THREE.Object3D | null = null;
  let prop06Tools: THREE.Object3D | null = null;
  let prop07Workshop: THREE.Object3D | null = null;
  let prop08Lantern: THREE.Object3D | null = null;
  let prop09Crate: THREE.Object3D | null = null;
  let prop10Lamp: THREE.Object3D | null = null;
  const boats: THREE.Object3D[] = [];
  const boatDeckAnchors: THREE.Object3D[] = [];
  let lightningPivot: THREE.Object3D | null = null;
  const waveCrests: THREE.Object3D[] = [];
  const rainDropsInGlb: THREE.Object3D[] = [];

  // HDRI textures
  const hdris: Record<'moonless_golf' | 'abandoned_slipway' | 'belfast_sunset', THREE.Texture | null> = {
    moonless_golf: null,
    abandoned_slipway: null,
    belfast_sunset: null,
  };
  let texStoneDiff: THREE.Texture | null = null;
  let texCliffDiff: THREE.Texture | null = null;

  const report: PreparedWorldReport = {
    loadedAssetIds: [],
    failed: [],
    blocked: [],
    skipped: [],
    instanceCount: 0,
    warnings: [],
  };

  const bloomObjects: THREE.Object3D[] = [beamCoreOrb, beamConeForward, beamConeReverse, beamConeHalo, lightningBoltGroup];
  const activeProps: Record<string, { visible: boolean; state: string }> = {};
  const callouts: WorldHandles['callouts'] = [];
  const charAnchorWorld = new THREE.Vector3(0, 0, 0);
  const dofTargetWorld = new THREE.Vector3(0, 1.5, -6);

  const cameraLens = {
    sceneId: '01' as const,
    fovDeg: 48,
    focusDistance: 12,
    focusRange: 10,
    bokehScale: 0.8,
    narrativePurpose: 'Lighthouse establishing',
    mode: 'eased_keyframes' as const,
  };

  let physicsSimulation = { engine: 'analytical_ballistic_fallback' } as BakedPhysicsSimulation;

  const handles: LighthouseWorldHandles = {
    isLighthouseWorld: true,
    scene,
    camera,
    charAnchorWorld,
    charVisible: true,
    activeProps,
    bloomObjects,
    cameraLens,
    dofTargetWorld,
    physicsEngine: physicsSimulation.engine,
    setPhysicsSimulation(sim: BakedPhysicsSimulation) {
      physicsSimulation = sim;
      handles.physicsEngine = sim.engine;
    },
    callouts,
    prepared: detail,
    report,
    assetsReady: Promise.resolve(report),
    characterSlots: [],
    lightningFlashAlpha: 0,
    beamOverlayIntensity: 0,
    beaconWorldPos: [-0.43, 13.0, -14.39],
    beamTargetWorldPos: [0, 8.0, 8.0],
    subShotLabel: '01A_ESTABLISH_NIGHT',

    updateForEvaluation(ev: TimelineEvaluation) {
      const t = ev.timeSec;
      const { spec, subProgress } = evaluateLighthouseSubShot(t);
      handles.subShotLabel = spec.id;

      // 1. Switch exterior vs interior watch room
      exteriorGroup.visible = !spec.isInterior;
      interiorGroup.visible = spec.isInterior;
      genPadGroup.visible = spec.id === '04B_GEN_AND_BLACKOUT';
      if (prop02Node) prop02Node.visible = spec.id === '04B_GEN_AND_BLACKOUT';

      // 2. Swap CC0 HDRI environment if loaded
      const targetEnv = hdris[spec.hdri];
      if (targetEnv && scene.environment !== targetEnv) {
        scene.environment = targetEnv;
      }

      // 3. Camera choreography
      const lens = evaluateLighthouseCamera(ev, camera.position, dofTargetWorld);
      camera.lookAt(dofTargetWorld);
      if (spec.rollDeg) {
        camera.rotateZ(THREE.MathUtils.degToRad(Math.sin(t * 1.4) * spec.rollDeg));
      }
      if (Math.abs(camera.fov - lens.fovDeg) > 0.005) {
        camera.fov = lens.fovDeg;
        camera.updateProjectionMatrix();
      }
      handles.cameraLens = lens;

      // 4. Lighting, sky, ocean color & atmosphere per beat
      let mood: LighthouseLightingMood = 'night_warm';
      let lightningFlash = 0;

      if (spec.id === '01A_ESTABLISH_NIGHT') {
        mood = 'night_warm';
        skyColor.setHex(0x0b1628);
        oceanSkirtMat.color.setHex(0x0a1c30);
        hemiLight.color.setHex(0x5274a3);
        hemiLight.groundColor.setHex(0x16202c);
        hemiLight.intensity = 0.85;
        keyLight.color.setHex(0xb8d4ff);
        keyLight.intensity = 1.2;
        fog.density = 0.014;
      } else if (spec.isInterior && spec.sceneId === '01') {
        mood = 'night_warm';
        skyColor.setHex(0x141e2e);
        hemiLight.color.setHex(0x8fa6c8);
        hemiLight.groundColor.setHex(0x362d26);
        hemiLight.intensity = 1.05;
        keyLight.color.setHex(0xffd496);
        keyLight.intensity = 1.25;
        interiorWarmLight.color.setHex(0xffb44d);
        interiorWarmLight.intensity = 3.1 + Math.sin(t * 6.0) * 0.25;
        interiorWarmLight.position.set(0.1, 2.2, 0.8);
        fog.density = 0.008;
      } else if (spec.sceneId === '02') {
        mood = 'day_coastal';
        const cool = spec.id === '02B_TOWER_STOIC' ? subProgress * 0.45 : 0;
        _tmpColor.setHex(0x88b3d0).lerp(new THREE.Color(0x526980), cool);
        skyColor.copy(_tmpColor);
        oceanSkirtMat.color.setHex(0x1a4a6b);
        hemiLight.color.setHex(0xd6ecff);
        hemiLight.groundColor.setHex(0x46525c);
        hemiLight.intensity = 1.15 - cool * 0.25;
        keyLight.color.setHex(0xfff1d4);
        keyLight.intensity = 1.8 - cool * 0.45;
        fog.density = 0.011;
      } else if (spec.sceneId === '03') {
        mood = 'storm_dark';
        skyColor.setHex(0x0a111c);
        oceanSkirtMat.color.setHex(0x071320);
        hemiLight.color.setHex(0x4a6384);
        hemiLight.groundColor.setHex(0x0c131d);
        hemiLight.intensity = 0.72;
        keyLight.color.setHex(0x8aa8d6);
        keyLight.intensity = 1.02;
        fog.density = 0.02;
      } else if (spec.sceneId === '04') {
        mood = 'storm_dark';
        // Lightning pulses strictly inside 31.62..33.75s
        if (t >= 31.62 && t <= 33.75) {
          const dt = t - 31.62;
          const p1 = Math.exp(-Math.pow((dt - 0.14) / 0.12, 2));
          const p2 = Math.exp(-Math.pow((dt - 0.62) / 0.15, 2)) * 0.85;
          const p3 = Math.exp(-Math.pow((dt - 1.25) / 0.14, 2)) * 0.65;
          lightningFlash = Math.min(1, p1 + p2 + p3);
        }
        skyColor.setHex(0x060a12).lerp(new THREE.Color(0x6e8cb4), lightningFlash * 0.75);
        oceanSkirtMat.color.setHex(0x050e19);
        hemiLight.color.setHex(0x3a4f6c);
        hemiLight.intensity = 0.58 + lightningFlash * 2.1;
        keyLight.color.setHex(0x7d98c2);
        keyLight.intensity = 0.8 + lightningFlash * 2.5;
        lightningLight.intensity = lightningFlash * 26;
        fog.density = 0.022;
      } else if (spec.sceneId === '05') {
        mood = 'interior_dark';
        skyColor.setHex(0x101824);
        const flameBoost = t >= 51.1 ? smoothstep(51.1, 53.0, t) : 0;
        hemiLight.color.setHex(0x5c7292);
        hemiLight.groundColor.setHex(0x282420);
        hemiLight.intensity = 0.82 + flameBoost * 0.35;
        keyLight.color.setHex(0xa8c0df);
        keyLight.intensity = 0.92;
        interiorWarmLight.color.setHex(0xffa73b);
        interiorWarmLight.intensity =
          spec.id === '05A_CABINET_REVEAL'
            ? 1.6
            : flameBoost * (4.6 + Math.sin(t * 19.0) * 0.65);
        interiorWarmLight.position.set(
          spec.id === '05A_CABINET_REVEAL' ? -0.95 : 0.0,
          spec.id === '05A_CABINET_REVEAL' ? 1.2 : 0.9,
          spec.id === '05A_CABINET_REVEAL' ? 0.35 : 0.45,
        );
        fog.density = 0.009;
      } else if (spec.sceneId === '06' || spec.sceneId === '07') {
        mood = 'golden_beam';
        skyColor.setHex(0x09111e);
        oceanSkirtMat.color.setHex(0x081524);
        hemiLight.color.setHex(0x4c6890);
        hemiLight.groundColor.setHex(0x111a26);
        hemiLight.intensity = 0.78;
        keyLight.color.setHex(0x96b5e0);
        keyLight.intensity = 1.05;
        fog.density = spec.sceneId === '06' ? 0.015 : 0.014;
      } else {
        // Beat 8 sunrise
        mood = 'sunrise_gold';
        const warmArc = smoothstep(67.3, 72.5, t);
        skyColor.setHex(0x485f7c).lerp(new THREE.Color(0xe99d6e), warmArc * 0.78);
        oceanSkirtMat.color.setHex(0x1c3a54).lerp(new THREE.Color(0x284e68), warmArc);
        hemiLight.color.setHex(0xffd2a8);
        hemiLight.groundColor.setHex(0x3a3235);
        hemiLight.intensity = 1.15;
        keyLight.color.setHex(0xffbe7b);
        keyLight.intensity = 1.95;
        fog.density = 0.011;
      }

      (scene.background as THREE.Color).copy(skyColor);
      fog.color.copy(skyColor);
      handles.lightningFlashAlpha = lightningFlash;

      // 5. Window glow & true town blackout + lighthouse beacon intensity
      const blackoutActive = t >= 35.65 && t < 67.3;
      const townGlow = blackoutActive ? 0 : spec.sceneId === '02' ? 0.25 : spec.sceneId === '08' ? 0.55 : 2.1;
      const windowColorHex = blackoutActive ? 0x131720 : 0xffdf96;
      if (env04Node) {
        env04Node.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial && m.name === 'TownWindowGlow') {
              m.color.setHex(windowColorHex);
              m.emissive.setHex(0xffc966);
              m.emissiveIntensity = townGlow;
            }
          }
        });
      }

      // Beacon state: calm night subtle (Beat 1) -> standby (Beat 2-3) -> DEAD (Beat 4-5) -> HEROIC GOLDEN BEAM (Beat 6-7) -> gentle dawn glow (Beat 8)
      let beamStrength = 0;
      let beaconCoreGlow = 0;
      if (spec.sceneId === '01') {
        beamStrength = 0.24;
        beaconCoreGlow = 1.6;
      } else if (spec.sceneId === '02') {
        beamStrength = 0.0;
        beaconCoreGlow = 0.3;
      } else if (spec.sceneId === '03') {
        beamStrength = 0.28;
        beaconCoreGlow = 1.5;
      } else if (spec.sceneId === '04' || spec.sceneId === '05') {
        beamStrength = 0.0;
        beaconCoreGlow = 0.0;
      } else if (spec.sceneId === '06') {
        beamStrength = smoothstep(55.0, 56.1, t) * 1.15;
        beaconCoreGlow = beamStrength * 4.2;
      } else if (spec.sceneId === '07') {
        beamStrength = 1.05;
        beaconCoreGlow = 3.5;
      } else {
        beamStrength = 0.16;
        beaconCoreGlow = 1.3;
      }

      beaconAnchorGroup.visible = !spec.isInterior && beaconCoreGlow > 0.01;
      beamMatA.uniforms.uIntensity.value = beamStrength;
      beamMatB.uniforms.uIntensity.value = beamStrength * 0.92;
      beamHaloMat.uniforms.uIntensity.value = beamStrength * 0.55;
      beamMatA.uniforms.uTime.value = t;
      beamMatB.uniforms.uTime.value = t;
      beamHaloMat.uniforms.uTime.value = t;
      beamCoreMat.opacity = Math.min(1, beaconCoreGlow * 0.55);
      beamCoreOrb.scale.setScalar(0.95 + Math.min(0.85, beaconCoreGlow * 0.25));
      beamSpotLight.intensity = beamStrength * 64;

      // Sweeping beam angle: sweeping heroically forward across ocean, rocks, harbor & lead boat in Beats 6-7
      const sweepAzimuth =
        spec.sceneId === '06'
          ? THREE.MathUtils.lerp(-0.62, 0.62, Math.sin((t - 55.0) * 0.72) * 0.5 + 0.5)
          : spec.sceneId === '07'
            ? THREE.MathUtils.lerp(-0.45, 0.45, Math.sin((t - 62.2) * 0.85) * 0.5 + 0.5)
            : t * 0.65;
      beamSpinGroup.rotation.y = sweepAzimuth;
      handles.beamOverlayIntensity = beamStrength;
      beamSpinGroup.updateMatrixWorld(true);
      handles.beaconWorldPos = [
        beaconAnchorGroup.position.x,
        beaconAnchorGroup.position.y,
        beaconAnchorGroup.position.z,
      ];
      beamSpotTarget.getWorldPosition(_tmpVec);
      handles.beamTargetWorldPos = [_tmpVec.x, _tmpVec.y, _tmpVec.z];

      if (bldg01Node) {
        setEmissiveByMaterialName(bldg01Node, 'BeaconCoreDummy', beaconCoreGlow);
      }

      // 6. Rain & storm waves & crisp branching lightning bolt
      const stormActive = spec.sceneId === '03' || spec.sceneId === '04' || spec.sceneId === '06' || spec.sceneId === '07';
      const rainIntensity = spec.sceneId === '03' || spec.sceneId === '04' || spec.sceneId === '06' ? 1.0 : spec.sceneId === '07' ? 0.45 : 0;
      lightningBoltGroup.visible = !spec.isInterior && lightningFlash > 0.1;
      boltMat.opacity = Math.min(1, lightningFlash * 1.15);
      if (env03Node) {
        env03Node.visible = stormActive;
        if (lightningPivot) {
          // Hide offset GLB lightning bar in favor of arrestor-anchored branching bolt
          lightningPivot.visible = false;
        }
        for (let i = 0; i < rainDropsInGlb.length; i++) {
          const drop = rainDropsInGlb[i];
          drop.visible = rainIntensity > 0.1;
          drop.position.y = 2.6 + ((4.0 - ((t * 9.5 + i * 0.7) % 4.0)) - 1.5);
        }
      }
      rainGroup.visible = !spec.isInterior && rainIntensity > 0.05;
      if (rainGroup.visible) {
        rainMat.opacity = 0.36 * rainIntensity;
        for (let i = 0; i < rainCount; i++) {
          const s = rainSeeds[i];
          const yFall = ((s.y - t * s.speed) % 14 + 14) % 14;
          rainDummy.position.set(s.x + Math.sin(t * 2 + i) * 0.08, yFall, s.z);
          rainDummy.rotation.set(0, 0, -0.18);
          rainDummy.updateMatrix();
          rainMesh.setMatrixAt(i, rainDummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }

      // Storm wave heave
      const waveAmp = spec.sceneId === '03' || spec.sceneId === '04' || spec.sceneId === '06' ? 0.36 : spec.sceneId === '07' ? 0.2 : 0.06;
      const waveSpeed = spec.sceneId === '03' || spec.sceneId === '04' || spec.sceneId === '06' ? 3.2 : 1.4;
      for (let i = 0; i < waveCrests.length; i++) {
        waveCrests[i].position.y = 0.85 + Math.sin(t * waveSpeed + i * 1.4) * waveAmp;
        waveCrests[i].rotation.x = Math.cos(t * waveSpeed + i) * waveAmp * 0.16;
      }
      if (env02Node) {
        env02Node.position.y = -0.22 + Math.sin(t * 1.6) * (waveAmp * 0.18);
      }
      if (prop05Buoy) {
        prop05Buoy.rotation.z = Math.sin(t * 2.8) * (0.08 + waveAmp * 0.45);
        prop05Buoy.rotation.x = Math.cos(t * 2.3) * (0.05 + waveAmp * 0.35);
      }

      // 7. Beat 4 Generator flywheel spin-down + breaker trip (`PROP-02`)
      if (prop02Node && prop02Node.visible) {
        const flywheel = findChildByName(prop02Node, 'GeneratorFlywheelPivot');
        const breaker = findChildByName(prop02Node, 'BreakerSwitchPivot');
        const tripped = t >= 34.18;
        if (flywheel) {
          const speed = tripped ? Math.max(0, 12 * (1 - smoothstep(34.18, 35.15, t))) : 12;
          flywheel.rotation.y = t * speed;
        }
        if (breaker) {
          breaker.rotation.z = tripped ? -0.9 : 0.35;
        }
        setEmissiveByMaterialName(prop02Node, 'PowerStatusLamp', tripped ? 0.0 : 2.2, tripped ? 0x111111 : 0x55ff77);
      }

      // 8. Interior mechanisms (`PROP-03`, `PROP-01`, `MECH-02`, `MECH-01`, `BLDG-02`)
      if (interiorGroup.visible) {
        if (bldg02Node) {
          bldg02Node.visible = spec.id === '01B_SPIRAL_CLIMB';
        }
        if (prop03Interior) {
          prop03Interior.visible = spec.sceneId === '05';
          const leftDoor = findChildByName(prop03Interior, 'DoorLeftPivot');
          const rightDoor = findChildByName(prop03Interior, 'DoorRightPivot');
          const openProg = t >= 42.0 ? smoothstep(42.0, 43.4, t) : 0;
          if (leftDoor) leftDoor.rotation.y = -openProg * 1.75;
          if (rightDoor) rightDoor.rotation.y = openProg * 1.75;
        }
        if (prop01Interior) {
          prop01Interior.visible = spec.sceneId === '05';
          const valve = findChildByName(prop01Interior, 'ValvePivot');
          const flame = findChildByName(prop01Interior, 'BurnerFlamePivot');
          const lit = t >= 51.3 ? smoothstep(51.3, 52.6, t) : 0;
          if (valve) valve.rotation.x = lit * Math.PI * 1.4;
          if (flame) {
            flame.visible = lit > 0.02;
            const pulse = 0.85 + Math.sin(t * 28.0) * 0.2;
            flame.scale.setScalar(Math.max(0.05, lit * 1.35 * pulse));
          }
          setEmissiveByMaterialName(prop01Interior, 'OilBurnerFlameCore', lit * 3.6);
        }
        if (mech02Interior) {
          mech02Interior.visible = spec.id !== '01B_SPIRAL_CLIMB' && spec.id !== '05A_CABINET_REVEAL';
          const mainG = findChildByName(mech02Interior, 'MainGearPivot');
          const pinionG = findChildByName(mech02Interior, 'PinionGearPivot');
          const gov = findChildByName(mech02Interior, 'GovernorPivot');
          const crank = findChildByName(mech02Interior, 'HandCrankPivot');
          let gearAngle = 0;
          if (spec.sceneId === '01') gearAngle = t * 1.8;
          else if (t >= 52.6) gearAngle = (t - 52.6) * smoothstep(52.6, 54.4, t) * 4.2;
          if (mainG) mainG.rotation.z = gearAngle;
          if (pinionG) pinionG.rotation.z = -gearAngle * 1.6;
          if (gov) gov.rotation.y = gearAngle * 2.4;
          if (crank) crank.rotation.z = gearAngle * 1.6;
        }
        if (mech01Interior) {
          mech01Interior.visible = spec.id !== '01B_SPIRAL_CLIMB';
          const lensPivot = findChildByName(mech01Interior, 'FresnelLensPivot');
          let lensAngle = 0.35;
          if (spec.sceneId === '01') lensAngle = t * 0.45;
          else if (t >= 52.8) lensAngle = (t - 52.8) * smoothstep(52.8, 54.8, t) * 1.4;
          if (lensPivot) lensPivot.rotation.y = lensAngle;
        }
        if (prop06Tools) prop06Tools.visible = spec.id !== '01B_SPIRAL_CLIMB';
        if (prop07Workshop) prop07Workshop.visible = spec.sceneId === '05';
        if (prop10Lamp) {
          prop10Lamp.visible = spec.sceneId === '05';
          if (spec.id === '05A_CABINET_REVEAL') {
            // Sit visibly inside the opened emergency cabinet lower shelf
            prop10Lamp.position.set(-1.26, 0.66, -0.5);
            prop10Lamp.scale.setScalar(0.85);
          } else {
            prop10Lamp.position.set(-1.08, 0.0, 0.5);
            prop10Lamp.scale.setScalar(0.95);
          }
        }
      }

      // 9. Three Fishing Boats (`VEH-01` instances) choreography across Beats 2, 3, 4, 6, 7, 8
      if (boats.length >= 3) {
        const boatVisible =
          !spec.isInterior &&
          spec.sceneId !== '01' &&
          spec.id !== '04A_LIGHTNING_STRIKE' &&
          spec.id !== '04B_GEN_AND_BLACKOUT' &&
          spec.id !== '06A_BEAM_IGNITION';

        for (let i = 0; i < 3; i++) {
          boats[i].visible = boatVisible && (spec.sceneId !== '02' || i === 0) && (spec.id !== '06C_BOAT_SPOTTING_BEAM' || i === 0);
        }

        if (boatVisible) {
          if (spec.sceneId === '02') {
            // Single diesel trawler moored cleanly beside eastern end of pier (pier ends at x=+1.60)
            boats[0].position.set(2.85, 0.25 + Math.sin(t * 1.6) * 0.035, -0.85);
            boats[0].rotation.set(0, THREE.MathUtils.degToRad(-55), Math.sin(t * 1.4) * 0.02);
            boats[0].scale.setScalar(0.62);
          } else if (spec.sceneId === '03' || spec.sceneId === '04') {
            // Open stormy ocean out beyond pier & headland
            const spots: Array<[number, number, number, number]> = [
              [5.1, 0.34, -2.5, -142],
              [7.2, 0.4, -4.3, -125],
              [6.3, 0.32, -0.5, -155],
            ];
            for (let i = 0; i < 3; i++) {
              const [bx, by, bz, yaw] = spots[i];
              boats[i].position.set(
                bx + Math.sin(t * 1.3 + i) * 0.14,
                by + Math.sin(t * 2.9 + i * 1.7) * 0.2,
                bz + Math.cos(t * 1.1 + i) * 0.12,
              );
              boats[i].rotation.set(
                Math.sin(t * 2.6 + i * 1.3) * 0.14,
                THREE.MathUtils.degToRad(yaw),
                Math.cos(t * 3.1 + i * 1.9) * 0.16,
              );
              boats[i].scale.setScalar(0.58);
            }
          } else if (spec.sceneId === '06') {
            const spotCount = spec.id === '06C_BOAT_SPOTTING_BEAM' ? 1 : 3;
            for (let i = 0; i < 3; i++) {
              boats[i].visible = spec.id !== '06A_BEAM_IGNITION' && i < spotCount;
              if (spec.id === '06C_BOAT_SPOTTING_BEAM') {
                boats[0].position.set(5.8, 0.35 + Math.sin(t * 2.4) * 0.12, -3.3);
                boats[0].rotation.set(
                  Math.sin(t * 2.4) * 0.06,
                  THREE.MathUtils.degToRad(-138),
                  Math.cos(t * 2.7) * 0.08,
                );
                boats[0].scale.setScalar(0.66);
              } else {
                const bx = i === 0 ? 4.8 : i === 1 ? 6.8 : 5.6;
                const bz = i === 0 ? -3.4 : i === 1 ? -5.2 : -1.5;
                boats[i].position.set(bx, 0.32 + Math.sin(t * 2.6 + i) * 0.14, bz);
                boats[i].rotation.set(
                  Math.sin(t * 2.4 + i) * 0.08,
                  THREE.MathUtils.degToRad(-135 + i * 12),
                  Math.cos(t * 2.8 + i) * 0.1,
                );
                boats[i].scale.setScalar(0.56);
              }
            }
          } else if (spec.sceneId === '07') {
            // Beat 7: All 3 boats weave sequentially between DangerRocks & channel buoy toward east side of pier
            const u = smoothstep(62.2, 67.3, t);
            const pathOffsets = [0, -0.22, -0.44];
            for (let i = 0; i < 3; i++) {
              const p = THREE.MathUtils.clamp(u + pathOffsets[i] * 0.35, 0, 1);
              const bx = THREE.MathUtils.lerp(5.4 + i * 0.75, 2.7 + i * 1.15, p) + Math.sin(p * Math.PI * 1.5) * 0.45;
              const bz = THREE.MathUtils.lerp(-11.4 - i * 2.0, -1.0 - i * 1.25, p);
              boats[i].position.set(bx, 0.28 + Math.sin(t * 2.1 + i) * 0.06, bz);
              boats[i].rotation.set(
                Math.sin(t * 2.1 + i) * 0.04,
                THREE.MathUtils.degToRad(-158 + p * 18),
                Math.cos(t * 2.3 + i) * 0.06,
              );
              boats[i].scale.setScalar(0.56);
            }
          } else {
            // Beat 8: Safely moored in sunrise harbor alongside eastern side of pier
            const moored: Array<[number, number, number]> = [
              [2.85, 0.24, -0.75],
              [4.25, 0.24, -2.0],
              [5.55, 0.24, -3.4],
            ];
            for (let i = 0; i < 3; i++) {
              const [bx, by, bz] = moored[i];
              boats[i].position.set(bx, by + Math.sin(t * 1.3 + i) * 0.025, bz);
              boats[i].rotation.set(0, THREE.MathUtils.degToRad(-52 - i * 6), Math.sin(t * 1.2 + i) * 0.015);
              boats[i].scale.setScalar(0.58);
            }
          }
          for (let i = 0; i < boats.length; i++) {
            if (boats[i].visible) boats[i].updateMatrixWorld(true);
          }
        }
      }

      // 10. Publish 2D character slots for `compositor2d.ts`
      const slots: LighthouseCharacterSlot[] = [];
      const quoteLipSync = isCharacterQuoteActiveAt(t);

      // Compute golden beam sweep illumination factor for harbor/boats during Beat 6-7
      const beamSweepFactor =
        spec.sceneId === '06' || spec.sceneId === '07'
          ? 0.45 + 0.55 * Math.max(0, Math.cos(beamSpinGroup.rotation.y))
          : 0;

      if (spec.id === '01A_ESTABLISH_NIGHT') {
        slots.push({
          id: 'LH-CHAR01-ENTRANCE',
          role: 'CHAR-01',
          variantIndex: 0,
          worldPos: [-0.4, 3.85, -12.8],
          pose: 'stoic_listen',
          scaleMult: 0.9,
          wearSlicker: false,
          lightingMood: mood,
          visible: true,
        });
      } else if (spec.id === '01B_SPIRAL_CLIMB') {
        // Ascending spiral steps y = 0.4 .. 5.4
        const climbU = smoothstep(3.15, 8.2, t);
        const stepY = 0.55 + climbU * 3.85;
        const stepX = -0.35 + Math.sin(climbU * Math.PI * 1.5) * 0.45;
        const stepZ = -1.6 + Math.cos(climbU * Math.PI * 1.5) * 0.35;
        slots.push({
          id: 'LH-CHAR01-CLIMB',
          role: 'CHAR-01',
          variantIndex: 0,
          worldPos: [stepX, stepY, stepZ],
          pose: 'calm_climb',
          scaleMult: 0.85,
          wearSlicker: false,
          lightingMood: mood,
          visible: true,
        });
      } else if (spec.id === '01C_LENS_AND_GEARS') {
        slots.push({
          id: 'LH-CHAR01-POLISH',
          role: 'CHAR-01',
          variantIndex: 0,
          worldPos: [-0.62, 0.08, -0.32],
          pose: 'polishing_lens',
          scaleMult: 0.92,
          wearSlicker: false,
          lightingMood: mood,
          visible: true,
        });
      } else if (spec.id === '02A_HARBOR_MOCKERY') {
        // Keeper standing quietly near pier end while 3 townspeople mock beside boat
        slots.push({
          id: 'LH-CHAR01-PIER-STOIC',
          role: 'CHAR-01',
          variantIndex: 0,
          worldPos: [-1.85, 1.05, -1.15],
          pose: 'stoic_listen',
          scaleMult: 0.92,
          wearSlicker: true,
          lightingMood: mood,
          visible: true,
        });
        slots.push(
          {
            id: 'LH-CHAR02-SPEAKER',
            role: 'CHAR-02',
            variantIndex: 0,
            worldPos: [0.35, 1.05, -0.85],
            pose: 'mocking_laugh',
            scaleMult: 0.92,
            flipX: true,
            lipSyncActive: quoteLipSync,
            lightingMood: mood,
            visible: true,
          },
          {
            id: 'LH-CHAR02-MOCK-2',
            role: 'CHAR-02',
            variantIndex: 1,
            worldPos: [0.95, 1.05, -0.55],
            pose: 'mocking_laugh',
            scaleMult: 0.9,
            flipX: true,
            lightingMood: mood,
            visible: true,
          },
          {
            id: 'LH-CHAR02-MOCK-3',
            role: 'CHAR-02',
            variantIndex: 2,
            worldPos: [-0.2, 1.05, -0.6],
            pose: 'mocking_laugh',
            scaleMult: 0.88,
            flipX: true,
            lightingMood: mood,
            visible: true,
          },
        );
      } else if (spec.id === '02B_TOWER_STOIC') {
        slots.push({
          id: 'LH-CHAR01-GALLERY',
          role: 'CHAR-01',
          variantIndex: 0,
          worldPos: [0.45, 11.72, -13.35],
          pose: 'stoic_listen',
          scaleMult: 0.72,
          wearSlicker: true,
          lightingMood: mood,
          visible: true,
        });
      } else if (spec.id === '03B_TRAPPED_BOATS') {
        if (boatDeckAnchors.length >= 3) {
          for (let i = 0; i < 3; i++) {
            boatDeckAnchors[i].getWorldPosition(_tmpVec);
            slots.push({
              id: `LH-CHAR03-STORM-${i}`,
              role: 'CHAR-03',
              variantIndex: i,
              worldPos: [_tmpVec.x, _tmpVec.y, _tmpVec.z],
              pose: 'bracing_deck',
              scaleMult: 0.62,
              lightingMood: mood,
              visible: true,
            });
          }
        }
      } else if (spec.id === '04C_SHORE_PANIC') {
        slots.push(
          {
            id: 'LH-CHAR02-PANIC-1',
            role: 'CHAR-02',
            variantIndex: 0,
            worldPos: [-2.4, 1.04, -0.65],
            pose: 'panicked_shore',
            scaleMult: 0.9,
            lightingMood: mood,
            visible: true,
          },
          {
            id: 'LH-CHAR02-PANIC-2',
            role: 'CHAR-02',
            variantIndex: 2,
            worldPos: [-1.75, 1.04, -0.45],
            pose: 'panicked_shore',
            scaleMult: 0.88,
            flipX: true,
            lightingMood: mood,
            visible: true,
          },
          {
            id: 'LH-CHAR02-PANIC-3',
            role: 'CHAR-02',
            variantIndex: 3,
            worldPos: [-1.15, 1.04, -0.75],
            pose: 'panicked_shore',
            scaleMult: 0.86,
            lightingMood: mood,
            visible: true,
          },
        );
      } else if (spec.id === '05A_CABINET_REVEAL') {
        slots.push({
          id: 'LH-CHAR01-CABINET',
          role: 'CHAR-01',
          variantIndex: 0,
          worldPos: [-0.32, 0.25, 0.15],
          pose: 'cabinet_reach',
          scaleMult: 0.96,
          flipX: true,
          wearSlicker: false,
          lightingMood: mood,
          visible: true,
        });
      } else if (spec.id === '05C_IGNITION_AND_CRANK') {
        const isCrank = t >= 52.85;
        slots.push({
          id: 'LH-CHAR01-HERO-ACTION',
          role: 'CHAR-01',
          variantIndex: 0,
          worldPos: isCrank ? [0.55, 0.12, 0.05] : [-0.46, 0.12, 0.42],
          pose: isCrank ? 'crank_effort' : 'trembling_ignition',
          scaleMult: 0.95,
          wearSlicker: false,
          lightingMood: isCrank ? 'golden_beam' : mood,
          beamGlow: isCrank ? 0.55 : 0.35,
          visible: true,
        });
      } else if (spec.id === '06B_BEAM_WIDE_SWEEP') {
        slots.push(
          {
            id: 'LH-CHAR02-AWE-1',
            role: 'CHAR-02',
            variantIndex: 0,
            worldPos: [-2.2, 1.04, -0.6],
            pose: 'awestruck_beam',
            scaleMult: 0.88,
            beamGlow: beamSweepFactor,
            lightingMood: mood,
            visible: true,
          },
          {
            id: 'LH-CHAR02-AWE-2',
            role: 'CHAR-02',
            variantIndex: 2,
            worldPos: [-1.45, 1.04, -0.45],
            pose: 'awestruck_beam',
            scaleMult: 0.86,
            flipX: true,
            beamGlow: beamSweepFactor,
            lightingMood: mood,
            visible: true,
          },
        );
      } else if (spec.id === '06C_BOAT_SPOTTING_BEAM') {
        if (boatDeckAnchors.length >= 1) {
          boatDeckAnchors[0].getWorldPosition(_tmpVec);
          slots.push({
            id: 'LH-CHAR03-SPOT',
            role: 'CHAR-03',
            variantIndex: 0,
            worldPos: [_tmpVec.x, _tmpVec.y, _tmpVec.z],
            pose: 'spotting_beam',
            scaleMult: 0.72,
            beamGlow: 0.95,
            lightingMood: mood,
            visible: true,
          });
        }
      } else if (spec.id === '07_ROCKS_CHANNEL_RESCUE') {
        if (boatDeckAnchors.length >= 3) {
          for (let i = 0; i < 3; i++) {
            boatDeckAnchors[i].getWorldPosition(_tmpVec);
            slots.push({
              id: `LH-CHAR03-GUIDE-${i}`,
              role: 'CHAR-03',
              variantIndex: i,
              worldPos: [_tmpVec.x, _tmpVec.y, _tmpVec.z],
              pose: 'relief_harbor',
              scaleMult: 0.58,
              beamGlow: beamSweepFactor,
              lightingMood: mood,
              visible: true,
            });
          }
        }
      } else if (spec.id === '08A_SUNRISE_HARBOR') {
        slots.push(
          {
            id: 'LH-CHAR02-HUMBLE-1',
            role: 'CHAR-02',
            variantIndex: 0,
            worldPos: [-2.15, 1.05, -0.85],
            pose: 'humbled_silence',
            scaleMult: 0.9,
            lightingMood: mood,
            visible: true,
          },
          {
            id: 'LH-CHAR02-HUMBLE-2',
            role: 'CHAR-02',
            variantIndex: 2,
            worldPos: [-1.45, 1.05, -0.75],
            pose: 'humbled_silence',
            scaleMult: 0.88,
            lightingMood: mood,
            visible: true,
          },
          {
            id: 'LH-CHAR02-HUMBLE-3',
            role: 'CHAR-02',
            variantIndex: 3,
            worldPos: [-0.85, 1.05, -0.95],
            pose: 'humbled_silence',
            scaleMult: 0.88,
            flipX: true,
            lightingMood: mood,
            visible: true,
          },
        );
        if (boatDeckAnchors.length >= 1) {
          boatDeckAnchors[0].getWorldPosition(_tmpVec);
          slots.push({
            id: 'LH-CHAR03-SAFE-0',
            role: 'CHAR-03',
            variantIndex: 0,
            worldPos: [_tmpVec.x, _tmpVec.y, _tmpVec.z],
            pose: 'relief_harbor',
            scaleMult: 0.62,
            lightingMood: mood,
            visible: true,
          });
        }
      } else if (spec.id === '08B_SUNRISE_KEEPER_PROMISE') {
        slots.push({
          id: 'LH-CHAR01-SUNRISE-GALLERY',
          role: 'CHAR-01',
          variantIndex: 0,
          worldPos: [0.35, 11.72, -13.45],
          pose: 'sunrise_watch',
          scaleMult: 0.74,
          wearSlicker: true,
          beamGlow: 0.35,
          lightingMood: mood,
          visible: true,
        });
      }

      handles.characterSlots = slots;
      handles.charVisible = slots.length > 0;
      if (slots[0]) {
        charAnchorWorld.set(slots[0].worldPos[0], slots[0].worldPos[1], slots[0].worldPos[2]);
      }

      // Active props reporting for Continuity / Inspector
      for (const key of Object.keys(activeProps)) delete activeProps[key];
      const shotAssetIds = detail.timeline.sceneShots[spec.sceneId] ?? [];
      for (const asset of detail.manifest.assets) {
        if (asset.target_shots.some((s) => shotAssetIds.includes(s))) {
          activeProps[asset.id] = { visible: true, state: spec.id };
        }
      }
      for (const c of callouts) {
        c.visible = Boolean(activeProps[c.id.replace(/^prepared-/, '')]);
      }
    },

    dispose() {
      oceanSkirtGeo.dispose();
      oceanSkirtMat.dispose();
      ridgeMat.dispose();
      beamGeo.dispose();
      beamHaloGeo.dispose();
      beamMatA.dispose();
      beamMatB.dispose();
      beamHaloMat.dispose();
      beamCoreOrb.geometry.dispose();
      beamCoreMat.dispose();
      for (const g of boltGeoList) g.dispose();
      boltMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      interiorFloor.geometry.dispose();
      (interiorFloor.material as THREE.Material).dispose();
      interiorWall.geometry.dispose();
      (interiorWall.material as THREE.Material).dispose();
      genPad.geometry.dispose();
      (genPad.material as THREE.Material).dispose();
      hdris.moonless_golf?.dispose();
      hdris.abandoned_slipway?.dispose();
      hdris.belfast_sunset?.dispose();
      texStoneDiff?.dispose();
      texCliffDiff?.dispose();
      if (ownsAssetManager) assetManager.dispose();
    },
  };

  // Validate camera clearance once in dev telemetry check (pure static config)
  const clipReport = auditLighthouseCameraClipping(0.18);
  if (!clipReport.ok) {
    report.warnings.push(
      `Camera clearance note: ${clipReport.collisions[0]?.colliderId ?? clipReport.worstSceneId} min=${clipReport.minClearanceMeters}m`,
    );
  }
  void LIGHTHOUSE_CAMERA_COLLIDERS;
  void LIGHTHOUSE_SUBSHOTS;
  void _tmpVec;
  void _tmpVec2;
  void _tmpTarget;

  // Async loader: load all approved GLBs + 2 PBR textures + 3 CC0 HDRIs
  const assetById = new Map(detail.manifest.assets.map((a) => [a.id, a]));
  const validationById = new Map(detail.validation.assets.map((v) => [v.asset.id, v]));

  const loadGlbAsset = async (assetId: string): Promise<THREE.Object3D | null> => {
    const asset = assetById.get(assetId);
    const validation = validationById.get(assetId);
    if (!asset || !validation) {
      report.failed.push({ assetId, message: `Missing manifest/validation entry for ${assetId}` });
      return null;
    }
    if (!validation.license.allowedForProduction) {
      report.blocked.push({ assetId, message: validation.license.reasons.join(' ') });
      return null;
    }
    const url =
      detail.runtimeAssets.find((r) => r.asset.id === assetId)?.fileUrl ??
      preparedFileUrl(detail.projectId, asset.file);
    try {
      const { gltf } = await assetManager.loadGlbFromUrl(url, {
        addOutlines: true,
        edgeThresholdAngle: 32,
        groundToZero: false,
      });
      gltf.scene.name = `PREPARED-${assetId}`;
      gltf.scene.userData.preparedAssetId = assetId;
      report.loadedAssetIds.push(assetId);
      return gltf.scene;
    } catch (err) {
      report.failed.push({
        assetId,
        message: err instanceof Error ? err.message : String(err),
      });
      return null;
    }
  };

  const assetsReady = (async () => {
    // Load textures & HDRIs in parallel with GLB batches
    const texLoader = new THREE.TextureLoader();
    const loadTexSafe = (rel: string): Promise<THREE.Texture | null> =>
      new Promise((resolve) => {
        texLoader.load(
          preparedFileUrl(detail.projectId, rel),
          (tex) => {
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.colorSpace = THREE.NoColorSpace;
            tex.repeat.set(3, 3);
            resolve(tex);
          },
          undefined,
          () => resolve(null),
        );
      });

    const [
      env01,
      env02,
      env03,
      env04,
      bldg01,
      bldg02,
      mech01,
      mech02,
      prop01,
      prop02,
      prop03,
      veh01,
      prop04,
      prop05,
      prop06,
      prop07,
      prop08,
      prop09,
      prop10,
      stoneTex,
      cliffTex,
    ] = await Promise.all([
      loadGlbAsset('ENV-01'),
      loadGlbAsset('ENV-02'),
      loadGlbAsset('ENV-03'),
      loadGlbAsset('ENV-04'),
      loadGlbAsset('BLDG-01'),
      loadGlbAsset('BLDG-02'),
      loadGlbAsset('MECH-01'),
      loadGlbAsset('MECH-02'),
      loadGlbAsset('PROP-01'),
      loadGlbAsset('PROP-02'),
      loadGlbAsset('PROP-03'),
      loadGlbAsset('VEH-01'),
      loadGlbAsset('PROP-04'),
      loadGlbAsset('PROP-05'),
      loadGlbAsset('PROP-06'),
      loadGlbAsset('PROP-07'),
      loadGlbAsset('PROP-08'),
      loadGlbAsset('PROP-09'),
      loadGlbAsset('PROP-10'),
      loadTexSafe('assets/materials_textures/TEX-01_castle_wall_diff_1k.jpg'),
      loadTexSafe('assets/materials_textures/TEX-02_cliff_side_diff_1k.jpg'),
    ]);

    texStoneDiff = stoneTex;
    texCliffDiff = cliffTex;

    // Load 3 CC0 HDRIs gracefully (never fail offline if one rejects)
    const [hMoon, hDay, hDawn] = await Promise.all([
      assetManager.createEnvironmentMap(
        renderer,
        preparedFileUrl(detail.projectId, 'assets/materials_textures/hdris/moonless_golf_1k.hdr'),
      ),
      assetManager.createEnvironmentMap(
        renderer,
        preparedFileUrl(detail.projectId, 'assets/materials_textures/hdris/abandoned_slipway_1k.hdr'),
      ),
      assetManager.createEnvironmentMap(
        renderer,
        preparedFileUrl(detail.projectId, 'assets/materials_textures/hdris/belfast_sunset_puresky_1k.hdr'),
      ),
    ]);
    hdris.moonless_golf = hMoon.texture;
    hdris.abandoned_slipway = hDay.texture;
    hdris.belfast_sunset = hDawn.texture;
    scene.environment = hMoon.texture;

    // 1. Place ENV-01 headland & ground DangerRocks in sea + compute exact turf top so BLDG-01 sits flush
    let towerMountPos = new THREE.Vector3(-0.43, 3.85, -14.39);
    if (env01) {
      env01Node = env01;
      env01.position.set(0, 0, -14.0);
      env01.scale.setScalar(0.65);
      const dangerRocksGroup = findChildByName(env01, 'DangerousChannelRocks');
      if (dangerRocksGroup) {
        // Ground danger rocks firmly in the ocean surface (y=0.28) rather than hovering
        dangerRocksGroup.position.y -= 1.05;
      }
      if (cliffTex) {
        env01.traverse((obj) => {
          if (
            obj instanceof THREE.Mesh &&
            obj.geometry?.attributes?.uv &&
            obj.material instanceof THREE.MeshStandardMaterial
          ) {
            if (obj.material.name === 'CliffBasaltDark' || obj.material.name === 'CliffStoneMid') {
              obj.material.bumpMap = cliffTex;
              obj.material.bumpScale = 0.045;
              obj.material.needsUpdate = true;
            }
          }
        });
      }
      exteriorGroup.add(env01);
      report.instanceCount++;
      env01.updateMatrixWorld(true);
      const turfCap = findChildByName(env01, 'HeadlandTurfCap');
      if (turfCap) {
        const turfBox = new THREE.Box3().setFromObject(turfCap);
        const turfCenter = new THREE.Vector3();
        turfBox.getCenter(turfCenter);
        towerMountPos.set(turfCenter.x, turfBox.max.y - 0.12, turfCenter.z);
      }
    }

    // 2. Place BLDG-01 lighthouse flush on ENV-01 HeadlandTurfCap & align BeaconCoreAnchor + ArrestorRod
    if (bldg01) {
      bldg01Node = bldg01;
      bldg01.position.copy(towerMountPos);
      bldg01.scale.setScalar(0.68);
      if (stoneTex) {
        bldg01.traverse((obj) => {
          if (
            obj instanceof THREE.Mesh &&
            obj.geometry?.attributes?.uv &&
            obj.material instanceof THREE.MeshStandardMaterial
          ) {
            if (
              obj.material.name === 'LighthouseCreamStone' ||
              obj.material.name === 'LighthouseStonePlinth'
            ) {
              obj.material.bumpMap = stoneTex;
              obj.material.bumpScale = 0.035;
              obj.material.needsUpdate = true;
            }
          }
        });
      }
      exteriorGroup.add(bldg01);
      report.instanceCount++;
      bldg01.updateMatrixWorld(true);
      const anchor = findChildByName(bldg01, 'BeaconCoreAnchor');
      if (anchor) {
        anchor.getWorldPosition(beaconAnchorGroup.position);
      }
      const arrestor = findChildByName(bldg01, 'LightningArrestorRod');
      if (arrestor) {
        arrestor.getWorldPosition(lightningBoltGroup.position);
        lightningBoltGroup.position.z += 0.25;
      }
    }

    // 3. ENV-02 ocean & breakwater
    if (env02) {
      env02Node = env02;
      env02.position.set(0, -0.22, -10.5);
      env02.scale.setScalar(0.75);
      env02.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = false;
      });
      for (const wName of ['WaveCrest_1', 'WaveCrest_2', 'WaveCrest_3', 'WaveCrest_4']) {
        const w = findChildByName(env02, wName);
        if (w) waveCrests.push(w);
      }
      exteriorGroup.add(env02);
      report.instanceCount++;
    }

    // 4. ENV-03 storm cloud deck & lightning pivot (behind cupola so clouds loom behind arrestor bolt & never block beam)
    if (env03) {
      env03Node = env03;
      env03.position.set(-0.4, 9.8, -17.6);
      env03.scale.setScalar(0.95);
      env03.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      lightningPivot = findChildByName(env03, 'LightningFlashPivot');
      for (let r = 1; r <= 14; r++) {
        const drop = findChildByName(env03, `RainDrop_${r}`);
        if (drop) rainDropsInGlb.push(drop);
      }
      exteriorGroup.add(env03);
      report.instanceCount++;
    }

    // 5. ENV-04 coastal harbor cottages
    if (env04) {
      env04Node = env04;
      env04.position.set(-4.2, 0.42, -6.5);
      env04.rotation.y = THREE.MathUtils.degToRad(15);
      env04.scale.setScalar(0.65);
      exteriorGroup.add(env04);
      report.instanceCount++;
    }

    // 6. PROP-04 pier & deck props grounded squarely on PierTimberDeck (x=-3.2..+1.55, z=-2.0..-0.3)
    if (prop04) {
      prop04Pier = prop04;
      prop04.position.set(-0.8, 0.0, -1.1);
      prop04.scale.setScalar(0.78);
      exteriorGroup.add(prop04);
      report.instanceCount++;
    }
    if (prop05) {
      prop05HarborKit = prop05;
      prop05.position.set(-2.05, 1.04, -1.15);
      prop05.scale.setScalar(0.65);
      prop05Buoy = findChildByName(prop05, 'HarborChannelBuoy');
      if (prop05Buoy) {
        // Detach buoy into exterior channel entrance near DangerRocks
        prop05.remove(prop05Buoy);
        prop05Buoy.position.set(3.4, 0.12, -5.5);
        prop05Buoy.scale.setScalar(1.05);
        exteriorGroup.add(prop05Buoy);
      }
      exteriorGroup.add(prop05);
      report.instanceCount++;
    }
    if (prop08) {
      prop08Lantern = prop08;
      prop08.position.set(-2.75, 1.04, -0.55);
      prop08.scale.setScalar(0.85);
      exteriorGroup.add(prop08);
      report.instanceCount++;
    }
    if (prop09) {
      prop09Crate = prop09;
      prop09.position.set(-0.55, 1.04, -1.2);
      prop09.scale.setScalar(0.62);
      exteriorGroup.add(prop09);
      report.instanceCount++;
    }

    // 7. PROP-02 diesel backup generator & breaker box (04B)
    if (prop02) {
      prop02Node = prop02;
      prop02.position.set(1.0, 0.0, -0.2);
      prop02.rotation.y = THREE.MathUtils.degToRad(-24);
      prop02.scale.setScalar(0.88);
      prop02.visible = false;
      exteriorGroup.add(prop02);
      report.instanceCount++;
    }

    // 8. 3× VEH-01 Coastal Fishing Boats (with DoubleSide hull fix & open-aft-deck DeckCrewAnchor)
    if (veh01) {
      veh01.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
          obj.material.side = THREE.DoubleSide;
          obj.material.transparent = false;
          obj.material.opacity = 1;
          obj.material.needsUpdate = true;
        }
      });
      for (let i = 0; i < 3; i++) {
        const boatClone = i === 0 ? veh01 : veh01.clone(true);
        boatClone.name = `VEH-01-BOAT-${i + 1}`;
        const deckAnchor = new THREE.Object3D();
        deckAnchor.name = `DeckCrewAnchor-${i + 1}`;
        // Open wooden aft deck behind wheelhouse cabin, just ahead of cargo hatch
        deckAnchor.position.set(0.0, 0.42, -1.05);
        boatClone.add(deckAnchor);
        boatDeckAnchors.push(deckAnchor);
        exteriorGroup.add(boatClone);
        boats.push(boatClone);
        report.instanceCount++;
      }
    }

    // 9. Interior Watch-Room Assets (Beat 1B/1C & Beat 5)
    if (bldg02) {
      bldg02Node = bldg02;
      bldg02.position.set(0.0, 0.0, -1.7);
      bldg02.rotation.y = THREE.MathUtils.degToRad(-12);
      bldg02.scale.setScalar(0.76);
      interiorGroup.add(bldg02);
      report.instanceCount++;
    }
    if (prop03) {
      prop03Interior = prop03;
      prop03.position.set(-1.35, 0.0, -0.65);
      prop03.rotation.y = THREE.MathUtils.degToRad(24);
      prop03.scale.setScalar(0.92);
      interiorGroup.add(prop03);
      report.instanceCount++;
    }
    if (prop01) {
      prop01Interior = prop01;
      prop01.position.set(-0.05, 0.0, 0.42);
      prop01.rotation.y = THREE.MathUtils.degToRad(14);
      prop01.scale.setScalar(1.06);
      const flameNode = findChildByName(prop01, 'BurnerFlamePivot');
      if (flameNode) bloomObjects.push(flameNode);
      interiorGroup.add(prop01);
      report.instanceCount++;
    }
    if (mech02) {
      mech02Interior = mech02;
      mech02.position.set(1.05, 0.0, -0.35);
      mech02.rotation.y = THREE.MathUtils.degToRad(-24);
      mech02.scale.setScalar(0.88);
      interiorGroup.add(mech02);
      report.instanceCount++;
    }
    if (mech01) {
      mech01Interior = mech01;
      mech01.position.set(0.0, 0.0, -2.0);
      mech01.scale.setScalar(0.76);
      interiorGroup.add(mech01);
      report.instanceCount++;
    }
    if (prop06) {
      prop06Tools = prop06;
      prop06.position.set(-0.65, 0.0, 0.78);
      prop06.rotation.y = THREE.MathUtils.degToRad(16);
      prop06.scale.setScalar(0.92);
      interiorGroup.add(prop06);
      report.instanceCount++;
    }
    if (prop07) {
      prop07Workshop = prop07;
      prop07.position.set(1.95, 0.0, -2.0);
      prop07.rotation.y = THREE.MathUtils.degToRad(-32);
      prop07.scale.setScalar(0.78);
      interiorGroup.add(prop07);
      report.instanceCount++;
    }
    if (prop10) {
      prop10Lamp = prop10;
      prop10.position.set(-1.12, 0.0, 0.55);
      prop10.scale.setScalar(0.95);
      interiorGroup.add(prop10);
      report.instanceCount++;
    }

    // Populate clean asset callout anchors
    const calloutAnchors: Array<{ id: string; pos: [number, number, number] }> = [
      { id: 'BLDG-01', pos: [towerMountPos.x, towerMountPos.y + 8.5, towerMountPos.z] },
      { id: 'ENV-01', pos: [0, 3.2, -13.5] },
      { id: 'ENV-04', pos: [-4.2, 2.2, -6.5] },
      { id: 'PROP-04', pos: [-0.8, 1.4, -1.1] },
      { id: 'PROP-03', pos: [-1.35, 1.5, -0.65] },
      { id: 'PROP-01', pos: [0.0, 0.85, 0.42] },
      { id: 'MECH-01', pos: [0.0, 1.6, -2.0] },
      { id: 'MECH-02', pos: [1.38, 1.1, -0.38] },
      { id: 'VEH-01', pos: [1.35, 1.3, 0.35] },
    ];
    for (const ca of calloutAnchors) {
      const a = assetById.get(ca.id);
      if (a) {
        callouts.push({
          id: `prepared-${ca.id}`,
          label: ca.id,
          sublabel: a.name,
          worldPos: new THREE.Vector3(ca.pos[0], ca.pos[1], ca.pos[2]),
          visible: false,
        });
      }
    }

    report.warnings = Array.from(new Set(report.warnings));
    return report;
  })();

  handles.assetsReady = assetsReady;
  return handles;
}
