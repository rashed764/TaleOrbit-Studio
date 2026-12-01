import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildMinimalTestGlbBuffer, type AssetPipelineManager } from './assetPipeline';
import {
  PREPARED_ART_DIRECTION,
  PREPARED_SCHEMA_VERSION,
  buildPreparedProjectDescriptor,
  estimatePreparedFrame,
} from './preparedProject';
import { buildPreparedWorld } from './preparedWorld';
import { PreparedProjectStore, PreparedProjectStoreError } from './preparedProjectStore';
import { createZipArchive, readZipArchive } from './zipArchive';
import * as THREE from 'three';

function wavBuffer(seconds = 2, sampleRate = 8_000): Buffer {
  const samples = Math.round(seconds * sampleRate);
  const dataBytes = samples * 2;
  const buffer = Buffer.alloc(44 + dataBytes);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataBytes, 40);
  for (let i = 44; i < buffer.length; i += 2) {
    buffer.writeInt16LE(Math.round(Math.sin((i / 2) / 12) * 1800), i);
  }
  return buffer;
}

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=',
  'base64',
);

function manifest(projectId: string) {
  return {
    project_id: projectId,
    schema_version: PREPARED_SCHEMA_VERSION,
    art_direction: PREPARED_ART_DIRECTION,
    title: 'Fixture Prepared Project',
    assets: [
      {
        id: 'PROP-01',
        name: 'Original handcart',
        category: 'vehicles',
        file: 'assets/vehicles/PROP-01.glb',
        editable_source: null,
        format: 'glb',
        origin_type: 'original_modeled',
        creator: 'TALEORBIT fixture',
        source_url: null,
        license: 'original_project_asset',
        license_version: null,
        license_url: null,
        commercial_use: true,
        modification_allowed: true,
        attribution_required: false,
        attribution_text: null,
        raw_asset_redistribution: 'May be redistributed with the project.',
        status: 'ORIGINAL_READY',
        target_shots: ['SHOT-01'],
        dimensions_m: [1.8, 0.9, 1.2],
        forward_axis: '+Y',
        up_axis: '+Z',
        pivot_notes: 'origin at axle midpoint',
        modifications: ['original mesh created for the fixture'],
        evidence_file: null,
        notes: 'Original fixture model.',
      },
      {
        id: 'ENV-01',
        name: 'Fixture low-poly tree',
        category: 'nature',
        file: 'assets/nature/ENV-01.glb',
        editable_source: null,
        format: 'glb',
        origin_type: 'external_download',
        creator: 'Fixture Creator',
        source_url: 'https://example.test/assets/tree',
        license: 'CC BY 4.0',
        license_version: '4.0',
        license_url: 'https://creativecommons.org/licenses/by/4.0/',
        commercial_use: true,
        modification_allowed: true,
        attribution_required: true,
        attribution_text: 'Fixture Creator, "Low-poly tree", CC BY 4.0',
        raw_asset_redistribution: 'No redistribution of raw source files.',
        status: 'ATTRIBUTION_REQUIRED',
        target_shots: ['SHOT-02'],
        dimensions_m: [3, 5, 3],
        forward_axis: '+Y',
        up_axis: '+Z',
        pivot_notes: 'origin at trunk base',
        modifications: [],
        evidence_file: 'references/ENV-01_license.txt',
        notes: 'Fixture external asset.',
        thumbnail: 'assets/previews/ENV-01.png',
      },
    ],
  };
}

async function writeFixture(root: string, projectId = 'TEST-PROJECT') {
  const glb = Buffer.from(buildMinimalTestGlbBuffer());
  const files: Record<string, string | Buffer> = {
    'asset_manifest.json': `${JSON.stringify(manifest(projectId), null, 2)}\n`,
    'SESSION_HANDOFF.md': '# Handoff\n\nUse the prepared assets.\n',
    'LICENSES.md': '# Licences\n\nFixture records.\n',
    'research/fact_map.md': '# Fact map\n\nFixture fact.\n',
    'research/source_list.md': '# Sources\n\nFixture source.\n',
    'narration/script.txt': 'First fixture sentence. Second fixture sentence.\n',
    'narration/script.md': '# Narration\n\nFirst fixture sentence. Second fixture sentence.\n',
    'narration/voiceover.wav': wavBuffer(),
    'narration/audio_info.json': JSON.stringify({ duration_sec: 2, sample_rate: 8000, channels: 1, format: 'wav' }),
    'narration/sentence_times.json': JSON.stringify({
      sentences: [
        { text: 'First fixture sentence.', start_sec: 0, end_sec: 0.9 },
        { text: 'Second fixture sentence.', start_sec: 0.9, end_sec: 2 },
      ],
    }),
    'assets/vehicles/PROP-01.glb': glb,
    'assets/nature/ENV-01.glb': glb,
    'assets/previews/ENV-01.png': TINY_PNG,
    'references/ENV-01_license.txt': 'CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/\n',
    'references/restricted_sources.md': '# Restricted sources\n\nNone used.\n',
    'project_notes/shot_times.json': JSON.stringify({
      shots: [
        { id: 'SHOT-01', start_sec: 0, end_sec: 1 },
        { id: 'SHOT-02', start_sec: 1, end_sec: 2 },
      ],
    }),
    'project_notes/scene_layout.json': JSON.stringify({
      shots: {
        'SHOT-01': [{ assetId: 'PROP-01', position: [0, 0, 0] }],
        'SHOT-02': [{ assetId: 'ENV-01', position: [2, 0, 0] }],
      },
    }),
  };
  for (const [relativePath, content] of Object.entries(files)) {
    const target = path.join(root, ...relativePath.split('/'));
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content);
  }
  return root;
}

async function freshStore(): Promise<{ store: PreparedProjectStore; root: string; packageRoot: string }> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'taleorbit-store-'));
  const packageRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'taleorbit-package-'));
  return { store: new PreparedProjectStore(root), root, packageRoot };
}

async function collectForZip(root: string, current = ''): Promise<{ path: string; data: Buffer }[]> {
  const entries = await fs.readdir(path.join(root, current), { withFileTypes: true });
  const output: { path: string; data: Buffer }[] = [];
  for (const entry of entries) {
    const relativePath = current ? `${current}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      output.push(...await collectForZip(root, relativePath));
    } else if (entry.isFile()) {
      output.push({ path: relativePath, data: await fs.readFile(path.join(root, relativePath)) });
    }
  }
  return output;
}

test('folder import preserves package files, narration duration and asset metadata', async () => {
  const { store, packageRoot } = await freshStore();
  await writeFixture(packageRoot);
  const summary = await store.importFolder(packageRoot, 'Fixture folder');
  assert.equal(summary.projectId, 'TEST-PROJECT');
  assert.equal(summary.created, true);
  assert.equal(summary.updated, false);
  assert.equal(summary.readiness, 'READY_FOR_PRODUCTION');
  assert.equal(summary.narrationStatus, 'AVAILABLE');
  assert.equal(summary.durationSec, 2);
  assert.equal(summary.readyAssetCount, 2);
  assert.ok(summary.filesImported > 5);

  const detail = await store.getProject('TEST-PROJECT');
  assert.ok(detail);
  assert.equal(detail.timeline.durationSource, 'measured_audio');
  assert.equal(detail.timeline.scenes.length, 2);
  assert.deepEqual(detail.timeline.sceneShots['01'], ['SHOT-01']);
  assert.equal(detail.runtimeAssets.length, 2);
  assert.ok(detail.runtimeAssets.every((asset) => asset.fileExists && asset.fileUrl));
  assert.match(detail.runtimeAssets[1].thumbnailUrl || '', /ENV-01\.png$/);
  assert.match(detail.attributionMarkdown, /Fixture Creator/);
  assert.equal(detail.sceneLayout?.shots['SHOT-01'][0].assetId, 'PROP-01');

  const narrationPath = await store.getNarrationPath('TEST-PROJECT');
  assert.ok(narrationPath?.endsWith('voiceover.wav'));
  assert.ok(await store.resolveFile('TEST-PROJECT', 'asset_manifest.json'));
  assert.equal(await store.resolveFile('TEST-PROJECT', '../asset_manifest.json'), null);
});

test('re-import updates the same project instead of creating duplicate records', async () => {
  const { store, packageRoot } = await freshStore();
  await writeFixture(packageRoot);
  const first = await store.importFolder(packageRoot);
  const second = await store.importFolder(packageRoot);
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(second.updated, true);
  const projects = await store.listProjects();
  assert.equal(projects.length, 1);
  assert.equal(projects[0].projectId, 'TEST-PROJECT');
});

test('missing optional handoff/licence files produce warnings without blocking import', async () => {
  const { store, packageRoot } = await freshStore();
  await writeFixture(packageRoot, 'NO-DOCS-PROJECT');
  await fs.rm(path.join(packageRoot, 'SESSION_HANDOFF.md'));
  await fs.rm(path.join(packageRoot, 'LICENSES.md'));
  const summary = await store.importFolder(packageRoot);
  assert.equal(summary.projectId, 'NO-DOCS-PROJECT');
  assert.equal(summary.readiness, 'READY_WITH_WARNINGS');
  assert.ok(summary.warnings.some((warning) => /handoff/i.test(warning)));

  const detail = await store.getProject('NO-DOCS-PROJECT');
  assert.ok(detail);
  assert.equal(detail.handoffMarkdown, null);
  assert.ok(detail.validation.issues.some((issue) => issue.code === 'MISSING_SESSION_HANDOFF'));
});

test('malformed manifests are rejected without leaving a project record', async () => {
  const { store, packageRoot } = await freshStore();
  await fs.mkdir(packageRoot, { recursive: true });
  await fs.writeFile(path.join(packageRoot, 'asset_manifest.json'), '{ not valid json');
  await assert.rejects(
    () => store.importFolder(packageRoot),
    (error: unknown) => error instanceof PreparedProjectStoreError,
  );
  assert.deepEqual(await store.listProjects(), []);
  const entries = await fs.readdir(store.rootDir);
  assert.ok(!entries.some((entry) => entry.startsWith('.staging-')));
});

test('asset metadata corrections persist and are recorded in the audit log', async () => {
  const { store, packageRoot } = await freshStore();
  await writeFixture(packageRoot);
  await store.importFolder(packageRoot);
  const updated = await store.updateAsset('TEST-PROJECT', 'ENV-01', {
    commercial_use: false,
    notes: 'Commercial permission is being re-checked.',
  }, 'User corrected licence metadata');
  const asset = updated.manifest.assets.find((entry) => entry.id === 'ENV-01');
  assert.ok(asset);
  assert.equal(asset.commercial_use, false);
  assert.equal(asset.notes, 'Commercial permission is being re-checked.');
  assert.ok(updated.validation.blockingReasons.some((reason) => reason.includes('ENV-01')));

  const reopened = await store.getProject('TEST-PROJECT');
  assert.equal(reopened?.manifest.assets.find((entry) => entry.id === 'ENV-01')?.commercial_use, false);

  const projectDirs = (await fs.readdir(path.join(store.rootDir, 'prepared-projects')))
    .filter((entry) => !entry.startsWith('.'));
  assert.equal(projectDirs.length, 1);
  const metadata = JSON.parse(await fs.readFile(
    path.join(store.rootDir, 'prepared-projects', projectDirs[0], 'metadata.json'),
    'utf8',
  )) as { auditLog: { assetId?: string; reason?: string }[] };
  assert.ok(metadata.auditLog.some((entry) => entry.assetId === 'ENV-01' && /licence metadata/.test(entry.reason || '')));

  await assert.rejects(
    () => store.updateAsset('TEST-PROJECT', 'ENV-01', { evidence_file: '../outside.txt' }),
  );
});

test('portable package excludes restricted raw assets and documents omissions', async () => {
  const { store, packageRoot } = await freshStore();
  await writeFixture(packageRoot);
  await store.importFolder(packageRoot);
  const exported = await store.exportPackage('TEST-PROJECT');
  assert.ok(exported.buffer.length > 0);
  assert.ok(exported.includedFiles.includes('assets/vehicles/PROP-01.glb'));
  assert.ok(!exported.includedFiles.includes('assets/nature/ENV-01.glb'));
  assert.ok(exported.omitted.some((item) => item.path === 'assets/nature/ENV-01.glb'));
  assert.ok(exported.warnings.some((warning) => warning.includes('ENV-01')));

  const entries = readZipArchive(exported.buffer);
  const byPath = new Map(entries.map((entry) => [entry.path, entry.data]));
  assert.ok(byPath.has('assets/vehicles/PROP-01.glb'));
  assert.ok(!byPath.has('assets/nature/ENV-01.glb'));
  assert.ok(byPath.has('ATTRIBUTION.md'));
  assert.match(byPath.get('ATTRIBUTION.md')?.toString('utf8') || '', /Fixture Creator/);
  assert.match(byPath.get('project_notes/package_omissions.md')?.toString('utf8') || '', /ENV-01\.glb/);
});

test('ZIP import is safe, idempotent and rejects traversal archives', async () => {
  const { store, packageRoot } = await freshStore();
  await writeFixture(packageRoot);
  const archive = createZipArchive(await collectForZip(packageRoot));
  const summary = await store.importZip(archive, 'Fixture ZIP');
  assert.equal(summary.projectId, 'TEST-PROJECT');
  assert.equal(summary.created, true);
  assert.equal((await store.listProjects()).length, 1);

  const traversal = createZipArchive([{ path: '../escape.txt', data: 'blocked' }]);
  await assert.rejects(
    () => store.importZip(traversal),
    (error: unknown) => error instanceof PreparedProjectStoreError,
  );
});

test('imported prepared project resolves into deterministic world, descriptor and reuse without duplicate asset loads', async () => {
  const { store, packageRoot } = await freshStore();
  await writeFixture(packageRoot);
  await store.importFolder(packageRoot, 'End-to-end fixture');
  const detail = await store.getProject('TEST-PROJECT');
  assert.ok(detail);

  const descriptor = buildPreparedProjectDescriptor(detail);
  assert.equal(descriptor.id, 'prepared_TEST-PROJECT');
  assert.equal(descriptor.totalFrames, 60);
  assert.equal(descriptor.scenes.length, 2);
  assert.equal(descriptor.audioSrc, '/api/prepared-projects/TEST-PROJECT/narration');

  const firstEstimate = estimatePreparedFrame(detail, 0);
  const repeatedEstimate = estimatePreparedFrame(detail, 0);
  const secondSceneEstimate = estimatePreparedFrame(detail, 45);
  assert.equal(firstEstimate.scene.id, '01');
  assert.equal(repeatedEstimate.scene.id, '01');
  assert.equal(JSON.stringify(firstEstimate), JSON.stringify(repeatedEstimate));
  assert.equal(secondSceneEstimate.scene.id, '02');

  const requestedUrls: string[] = [];
  const stubManager = {
    loadGlbFromUrl: async (url: string) => {
      requestedUrls.push(url);
      const scene = new THREE.Group();
      scene.add(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.4, 0.4),
          new THREE.MeshStandardMaterial({ color: 0x6f8f5a }),
        ),
      );
      return { gltf: { scene }, stats: {} };
    },
    dispose: () => undefined,
  } as unknown as AssetPipelineManager;

  const renderer = {} as THREE.WebGLRenderer;
  const world = buildPreparedWorld(renderer, detail, true, { assetManager: stubManager });
  const report = await world.assetsReady;
  assert.equal(report.failed.length, 0);
  assert.equal(report.blocked.length, 0);
  assert.deepEqual(report.loadedAssetIds.sort(), ['ENV-01', 'PROP-01']);
  assert.equal(report.instanceCount, 2);
  assert.equal(requestedUrls.length, 2, 'each prepared asset is loaded once, then cloned per instance');
  assert.equal(requestedUrls.length, new Set(requestedUrls).size);

  const scene01 = world.scene.getObjectByName('PREPARED-SCENE-01') as THREE.Group;
  const scene02 = world.scene.getObjectByName('PREPARED-SCENE-02') as THREE.Group;
  assert.ok(scene01 && scene02);
  assert.equal(scene01.children.length, 1);
  assert.equal(scene02.children.length, 1);

  world.updateForEvaluation(firstEstimate);
  assert.equal(scene01.visible, true);
  assert.equal(scene02.visible, false);
  assert.equal(world.activeProps['PROP-01']?.visible, true);
  assert.equal(Object.hasOwn(world.activeProps, 'ENV-01'), false);

  world.updateForEvaluation(secondSceneEstimate);
  assert.equal(scene01.visible, false);
  assert.equal(scene02.visible, true);
  assert.equal(world.activeProps['ENV-01']?.visible, true);
  assert.equal(Object.hasOwn(world.activeProps, 'PROP-01'), false);
  assert.equal(world.charVisible, true);
  assert.ok(world.cameraLens.fovDeg > 0);

  world.dispose();
  const freshEstimate = estimatePreparedFrame(detail, 0);
  assert.equal(freshEstimate.scene.id, '01');
  assert.equal(JSON.stringify(freshEstimate), JSON.stringify(firstEstimate));
});
