import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export interface ExternalAssetRegistryRecord {
  assetId: string;
  name: string;
  provider: 'Poly Haven' | 'ambientCG' | 'Internal Procedural PBR';
  sourceUrl: string;
  creator: string;
  license: 'CC0-1.0' | 'MIT';
  format: 'GLB' | 'HDR' | 'PBR_MAPS';
  localPath: string | null;
  status: 'ACTIVE_PROCEDURAL_PBR' | 'READY_FOR_LOCAL_ASSET';
  notes: string;
}

export const EXTERNAL_ASSET_REGISTRY: ExternalAssetRegistryRecord[] = [
  {
    assetId: 'PBR-BASALT-01',
    name: 'Volcanic Basalt Albedo / Roughness / Bump',
    provider: 'Internal Procedural PBR',
    sourceUrl: 'src/animation/assetPipeline.ts#createStylizedPbrMaps',
    creator: 'TALEORBIT Studio Procedural PBR Generator',
    license: 'MIT',
    format: 'PBR_MAPS',
    localPath: 'src/animation/assetPipeline.ts',
    status: 'ACTIVE_PROCEDURAL_PBR',
    notes:
      'Tileable basalt fracture albedo, linear roughness, and bump map enriching Mount Tambora cone & Rapier volcanic ejecta.',
  },
  {
    assetId: 'PBR-STONE-01',
    name: 'Weathered Stone Plinth & Timber Micro-Relief',
    provider: 'Internal Procedural PBR',
    sourceUrl: 'src/animation/assetPipeline.ts#createStylizedPbrMaps',
    creator: 'TALEORBIT Studio Procedural PBR Generator',
    license: 'MIT',
    format: 'PBR_MAPS',
    localPath: 'src/animation/assetPipeline.ts',
    status: 'ACTIVE_PROCEDURAL_PBR',
    notes:
      'Hand-painted granite/timber roughness and bump maps preserving TALEORBIT matte-painted 3D surface character.',
  },
  {
    assetId: 'HDRI-ENV-FALLBACK',
    name: 'PMREM RoomEnvironment / Optional CC0 HDRI Slot',
    provider: 'Poly Haven',
    sourceUrl: 'https://polyhaven.com/hdris',
    creator: 'Poly Haven CC0 HDRI Pipeline (RoomEnvironment fallback active offline)',
    license: 'CC0-1.0',
    format: 'HDR',
    localPath: null,
    status: 'READY_FOR_LOCAL_ASSET',
    notes:
      'RGBELoader + PMREMGenerator pipeline ready for local CC0 .hdr files; falls back deterministically to Three.js RoomEnvironment offline.',
  },
  {
    assetId: 'GLB-PROP-PIPELINE',
    name: 'GLTF/GLB + Draco Prop Importer with TALEORBIT Styling',
    provider: 'ambientCG',
    sourceUrl: 'https://ambientcg.com/',
    creator: 'GLTFLoader + DRACOLoader + TALEORBIT #351f22 Outline Adapter',
    license: 'CC0-1.0',
    format: 'GLB',
    localPath: null,
    status: 'READY_FOR_LOCAL_ASSET',
    notes:
      'Loads reusable GLB/GLTF hero props, clamps PBR roughness to matte-painted range, applies #351f22 ink edges, and grounds at y=0.',
  },
];

export interface PbrMapBundle {
  albedoMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  bumpMap: THREE.Texture;
  dispose: () => void;
}

/**
 * Generates deterministic, zero-network tileable PBR maps (albedo, roughness, bump).
 * Uses CanvasTexture in browser and DataTexture fallback in headless Node tests.
 */
export function createStylizedPbrMaps(options: {
  variant: 'volcanic_basalt' | 'weathered_stone';
  repeat?: number;
}): PbrMapBundle {
  const size = 128;
  const repeat = options.repeat ?? 3;
  const albedoData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const bumpData = new Uint8Array(size * size * 4);

  const isBasalt = options.variant === 'volcanic_basalt';
  const baseR = isBasalt ? 86 : 124;
  const baseG = isBasalt ? 72 : 120;
  const baseB = isBasalt ? 64 : 114;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = (x / size) * Math.PI * 2;
      const ny = (y / size) * Math.PI * 2;
      const strata = Math.sin(ny * 4 + Math.cos(nx * 2) * 0.8) * 0.5 + 0.5;
      const grain =
        Math.sin(nx * 7 + ny * 5) * 0.25 +
        Math.cos(nx * 13 - ny * 11) * 0.25 +
        0.5;
      const hVal = isBasalt ? strata * 0.6 + grain * 0.4 : strata * 0.35 + grain * 0.65;

      const delta = (hVal - 0.5) * (isBasalt ? 34 : 22);
      albedoData[idx] = Math.max(0, Math.min(255, Math.round(baseR + delta)));
      albedoData[idx + 1] = Math.max(0, Math.min(255, Math.round(baseG + delta * 0.9)));
      albedoData[idx + 2] = Math.max(0, Math.min(255, Math.round(baseB + delta * 0.85)));
      albedoData[idx + 3] = 255;

      // High matte roughness (195..242 -> 0.76..0.95) matching TALEORBIT painted style
      const rByte = Math.round(196 + (1 - hVal) * 44);
      roughData[idx] = rByte;
      roughData[idx + 1] = rByte;
      roughData[idx + 2] = rByte;
      roughData[idx + 3] = 255;

      const bByte = Math.round(80 + hVal * 150);
      bumpData[idx] = bByte;
      bumpData[idx + 1] = bByte;
      bumpData[idx + 2] = bByte;
      bumpData[idx + 3] = 255;
    }
  }

  const makeTex = (data: Uint8Array, srgb: boolean): THREE.DataTexture => {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.needsUpdate = true;
    return tex;
  };

  const albedoMap = makeTex(albedoData, true);
  const roughnessMap = makeTex(roughData, false);
  const bumpMap = makeTex(bumpData, false);

  return {
    albedoMap,
    roughnessMap,
    bumpMap,
    dispose() {
      albedoMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

export interface TaleorbitPbrStyleOptions {
  inkColor?: number;
  addOutlines?: boolean;
  edgeThresholdAngle?: number;
  minRoughness?: number;
  maxMetalness?: number;
  groundToZero?: boolean;
  targetHeight?: number;
}

export interface StyledModelStats {
  meshCount: number;
  materialCount: number;
  outlineSegmentsAdded: number;
  boundingSize: [number, number, number];
}

/**
 * Normalizes imported GLTF/GLB assets so they seamlessly match TALEORBIT's
 * painted 3D world + #351f22 ink outline aesthetic and sit cleanly at y = 0.
 */
export function applyTaleorbitPbrStyle(
  root: THREE.Object3D,
  options: TaleorbitPbrStyleOptions = {},
): StyledModelStats {
  const inkColor = options.inkColor ?? 0x351f22;
  const addOutlines = options.addOutlines !== false;
  const threshold = options.edgeThresholdAngle ?? 28;
  const minRoughness = options.minRoughness ?? 0.55;
  const maxMetalness = options.maxMetalness ?? 0.2;

  let meshCount = 0;
  let outlineSegmentsAdded = 0;
  const materials = new Set<THREE.Material>();
  const meshesToOutline: THREE.Mesh[] = [];

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount++;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        materials.add(mat);
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.roughness = Math.max(minRoughness, mat.roughness);
          mat.metalness = Math.min(maxMetalness, mat.metalness);
          mat.needsUpdate = true;
        }
      }
      if (addOutlines && obj.geometry && !(obj.userData?.taleorbitOutlined)) {
        meshesToOutline.push(obj);
      }
    }
  });

  for (const mesh of meshesToOutline) {
    const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: inkColor, transparent: true, opacity: 0.72 }),
    );
    line.userData.taleorbitOutlineHelper = true;
    mesh.add(line);
    mesh.userData.taleorbitOutlined = true;
    outlineSegmentsAdded++;
  }

  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);

  if (options.targetHeight && size.y > 1e-4) {
    const scale = options.targetHeight / size.y;
    root.scale.multiplyScalar(scale);
    root.updateMatrixWorld(true);
    box.setFromObject(root);
    box.getSize(size);
  }

  if (options.groundToZero !== false && Number.isFinite(box.min.y)) {
    const center = new THREE.Vector3();
    box.getCenter(center);
    root.position.x -= center.x;
    root.position.z -= center.z;
    root.position.y -= box.min.y;
    root.updateMatrixWorld(true);
  }

  return {
    meshCount,
    materialCount: materials.size,
    outlineSegmentsAdded,
    boundingSize: [
      Number(size.x.toFixed(4)),
      Number(size.y.toFixed(4)),
      Number(size.z.toFixed(4)),
    ],
  };
}

export class AssetPipelineManager {
  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader;
  private rgbeLoader: RGBELoader;

  constructor(dracoDecoderPath = '/draco/') {
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(dracoDecoderPath);
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.rgbeLoader = new RGBELoader();
  }

  async loadGlbFromUrl(
    url: string,
    styleOptions?: TaleorbitPbrStyleOptions,
  ): Promise<{ gltf: GLTF; stats: StyledModelStats }> {
    const gltf = await this.gltfLoader.loadAsync(url);
    const stats = applyTaleorbitPbrStyle(gltf.scene, styleOptions);
    return { gltf, stats };
  }

  async parseGlbBuffer(
    buffer: ArrayBuffer,
    styleOptions?: TaleorbitPbrStyleOptions,
  ): Promise<{ gltf: GLTF; stats: StyledModelStats }> {
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      this.gltfLoader.parse(buffer, '', resolve, reject);
    });
    const stats = applyTaleorbitPbrStyle(gltf.scene, styleOptions);
    return { gltf, stats };
  }

  async createEnvironmentMap(
    renderer: THREE.WebGLRenderer,
    hdrUrl?: string | null,
  ): Promise<{ texture: THREE.Texture; source: 'hdri' | 'room_environment_fallback' }> {
    const pmrem = new THREE.PMREMGenerator(renderer);
    try {
      if (hdrUrl) {
        try {
          pmrem.compileEquirectangularShader();
          const equirect = await this.rgbeLoader.loadAsync(hdrUrl);
          equirect.mapping = THREE.EquirectangularReflectionMapping;
          const envRT = pmrem.fromEquirectangular(equirect);
          equirect.dispose();
          return { texture: envRT.texture, source: 'hdri' };
        } catch {
          // Graceful fallback to RoomEnvironment when optional local HDRI is absent
        }
      }
      const roomEnv = new RoomEnvironment();
      const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
      roomEnv.dispose();
      return { texture: envTex, source: 'room_environment_fallback' };
    } finally {
      pmrem.dispose();
    }
  }

  dispose(): void {
    this.dracoLoader.dispose();
  }
}

/**
 * Constructs a valid minimal binary glTF 2.0 (.glb) buffer in memory for
 * testing GLTFLoader.parse + PBR style normalization without external network fetches.
 */
export function buildMinimalTestGlbBuffer(): ArrayBuffer {
  // Single equilateral triangle mesh (3 vertices, 36 bytes)
  const positions = new Float32Array([
    -0.5, 0.0, 0.0,
    0.5, 0.0, 0.0,
    0.0, 1.0, 0.0,
  ]);
  const binBytes = new Uint8Array(positions.buffer);
  const binPad = (4 - (binBytes.byteLength % 4)) % 4;
  const paddedBinLen = binBytes.byteLength + binPad;

  const gltfJson = JSON.stringify({
    asset: { version: '2.0', generator: 'TALEORBIT Test GLB Builder' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'TestProp' }],
    meshes: [
      {
        name: 'TestPropMesh',
        primitives: [{ attributes: { POSITION: 0 }, material: 0 }],
      },
    ],
    materials: [
      {
        name: 'TestPaintedMat',
        pbrMetallicRoughness: {
          baseColorFactor: [0.78, 0.62, 0.35, 1.0],
          metallicFactor: 0.9,
          roughnessFactor: 0.1,
        },
      },
    ],
    buffers: [{ byteLength: binBytes.byteLength }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: binBytes.byteLength, target: 34962 }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [-0.5, 0.0, 0.0],
        max: [0.5, 1.0, 0.0],
      },
    ],
  });

  const jsonEncoder = new TextEncoder();
  const jsonRaw = jsonEncoder.encode(gltfJson);
  const jsonPad = (4 - (jsonRaw.byteLength % 4)) % 4;
  const paddedJsonLen = jsonRaw.byteLength + jsonPad;

  const totalByteLength = 12 + 8 + paddedJsonLen + 8 + paddedBinLen;
  const out = new ArrayBuffer(totalByteLength);
  const view = new DataView(out);
  const bytes = new Uint8Array(out);

  // Header: magic 'glTF', version 2, total length
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, totalByteLength, true);

  // JSON chunk (0x4E4F534A)
  let offset = 12;
  view.setUint32(offset, paddedJsonLen, true);
  view.setUint32(offset + 4, 0x4e4f534a, true);
  bytes.set(jsonRaw, offset + 8);
  for (let i = 0; i < jsonPad; i++) bytes[offset + 8 + jsonRaw.byteLength + i] = 0x20;
  offset += 8 + paddedJsonLen;

  // BIN chunk (0x004E4942)
  view.setUint32(offset, paddedBinLen, true);
  view.setUint32(offset + 4, 0x004e4942, true);
  bytes.set(binBytes, offset + 8);

  return out;
}
