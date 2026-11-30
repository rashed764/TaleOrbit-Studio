import assert from 'node:assert/strict';
import express from 'express';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import {
  ProjectFileWriter,
  createProjectWriteRouter,
} from './projectFileWriter';
import {
  REFLECTION_QUESTIONS,
  ReflectionGateError,
  type PreWriteReflectionInput,
} from './reflectionGate';

function createValidReflection(
  overrides: Partial<PreWriteReflectionInput> = {},
): PreWriteReflectionInput {
  return {
    answers: {
      whatToImplement: 'Update camera drift and framing for the opening scene.',
      whyChosen: 'Improves silhouette separation against the sky horizon.',
      isBestApproach: 'Yes, adjusting camera track preserves the 3D depth.',
      weaknessesAndRisks: 'Could clip foreground roof edge if FOV shifts too wide.',
      alternativeConsidered: 'Could crop post-render, which would lose resolution.',
      impactOnFinalVideo: 'Clearer opening visual hook in the first 4 seconds.',
      verificationPlan: 'Run timeline tests and inspect preview frames.',
    },
    decision: 'keep',
    finalPlanSummary: 'Proceed with camera track adjustment on scene 1.',
    declaredFiles: [
      {
        path: 'src/animation/sceneOne.ts',
        intendedChange: 'Update camera drift and framing for opening scene.',
      },
    ],
    ...overrides,
  };
}

let tempRoot = '';
let writer!: ProjectFileWriter;
let server!: ReturnType<express.Express['listen']>;
let baseUrl = '';

before(async () => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'taleorbit-refl-'));
  fs.mkdirSync(path.join(tempRoot, 'src/animation'), { recursive: true });
  fs.writeFileSync(
    path.join(tempRoot, 'src/animation/existing.ts'),
    'export const cameraFov = 42;\n',
    'utf8',
  );

  writer = new ProjectFileWriter(tempRoot);
  const app = express();
  app.use('/api/project', createProjectWriteRouter(writer));

  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}/api/project`;
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
  if (tempRoot && fs.existsSync(tempRoot)) {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('exposes exact 7 mandatory reflection questions', () => {
  assert.equal(REFLECTION_QUESTIONS.length, 7);
  assert.match(REFLECTION_QUESTIONS[0], /What exactly am I going to implement\?/);
  assert.match(REFLECTION_QUESTIONS[6], /How will I check that my implementation works correctly\?/);
});

test('read-only operations succeed without prior reflection', async () => {
  const direct = writer.readProjectFile('src/animation/existing.ts');
  assert.equal(direct.path, 'src/animation/existing.ts');
  assert.match(direct.content, /cameraFov = 42/);

  const statusRes = await fetch(`${baseUrl}/reflection/status`);
  assert.equal(statusRes.status, 200);
  const statusJson = (await statusRes.json()) as { questions: string[]; latestReflectionId: string | null };
  assert.equal(statusJson.questions.length, 7);
  assert.equal(statusJson.latestReflectionId, null);

  const readRes = await fetch(
    `${baseUrl}/files/read?path=${encodeURIComponent('src/animation/existing.ts')}`,
  );
  assert.equal(readRes.status, 200);
  const readJson = (await readRes.json()) as { ok: boolean; content: string };
  assert.equal(readJson.ok, true);
  assert.match(readJson.content, /cameraFov = 42/);
});

test('blocks creating or modifying project files without a completed reflection', async () => {
  assert.throws(
    () =>
      writer.writeProjectFile({
        path: 'src/animation/newFile.ts',
        content: 'export const x = 1;\n',
      }),
    (err: unknown) =>
      err instanceof ReflectionGateError &&
      err.code === 'REFLECTION_REQUIRED' &&
      err.statusCode === 409,
  );
  assert.equal(fs.existsSync(path.join(tempRoot, 'src/animation/newFile.ts')), false);

  assert.throws(
    () =>
      writer.modifyProjectFile({
        reflectionId: 'refl_nonexistent',
        path: 'src/animation/existing.ts',
        search: '42',
        replace: '50',
      }),
    (err: unknown) =>
      err instanceof ReflectionGateError &&
      err.code === 'REFLECTION_REQUIRED' &&
      err.statusCode === 409,
  );

  const httpWriteRes = await fetch(`${baseUrl}/files/write`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      path: 'src/animation/newFile.ts',
      content: 'export const x = 1;\n',
    }),
  });
  assert.equal(httpWriteRes.status, 409);
  const httpWriteJson = (await httpWriteRes.json()) as { code: string; questions: string[] };
  assert.equal(httpWriteJson.code, 'REFLECTION_REQUIRED');
  assert.equal(httpWriteJson.questions.length, 7);
});

test('rejects incomplete reflection missing any of the 7 questions', async () => {
  const incomplete = createValidReflection();
  incomplete.answers.weaknessesAndRisks = ' ';

  const res = await fetch(`${baseUrl}/reflection`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(incomplete),
  });
  assert.equal(res.status, 400);
  const json = (await res.json()) as { ok: boolean; code: string };
  assert.equal(json.ok, false);
  assert.equal(json.code, 'INVALID_REFLECTION');
});

test('allows writing after complete reflection and accepts Agent keep/improve/change without approval', async () => {
  const improveInput = createValidReflection({
    decision: 'improve',
    finalPlanSummary: 'Improved plan: use smooth cubic easing and widen lateral clearance.',
    declaredFiles: [
      {
        path: 'src/animation/improvedShot.ts',
        intendedChange: 'Create improved camera path module with cubic easing and clearance.',
      },
    ],
  });

  const reflRes = await fetch(`${baseUrl}/reflection`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(improveInput),
  });
  assert.equal(reflRes.status, 200);
  const reflJson = (await reflRes.json()) as { ok: boolean; reflection: { id: string; decision: string } };
  assert.equal(reflJson.ok, true);
  assert.equal(reflJson.reflection.decision, 'improve');

  const writeRes = await fetch(`${baseUrl}/files/write`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      reflectionId: reflJson.reflection.id,
      path: 'src/animation/improvedShot.ts',
      content: 'export const easing = "cubic";\nexport const label = "$&";\n',
      changeSummary: 'Create improved camera path module with cubic easing.',
    }),
  });
  assert.equal(writeRes.status, 200);
  const writeJson = (await writeRes.json()) as { ok: boolean; operation: string };
  assert.equal(writeJson.ok, true);
  assert.equal(writeJson.operation, 'create');

  // Verify Agent can also choose 'change' directly without any approval gate
  const changeRecord = writer.submitReflection(
    createValidReflection({
      decision: 'change',
      finalPlanSummary: 'Changed plan completely to modify existing.ts instead.',
      declaredFiles: [
        {
          path: 'src/animation/existing.ts',
          intendedChange: 'Update cameraFov constant and preserve literal dollar token.',
        },
      ],
    }),
  );
  const modResult = writer.modifyProjectFile({
    reflectionId: changeRecord.id,
    path: 'src/animation/existing.ts',
    search: '42',
    replace: '48 /* $$literal */',
    changeSummary: 'Update cameraFov constant.',
  });
  assert.equal(modResult.ok, true);
  assert.equal(
    fs.readFileSync(path.join(tempRoot, 'src/animation/existing.ts'), 'utf8'),
    'export const cameraFov = 48 /* $$literal */;\n',
  );
});

test('one reflection covers multiple declared files and blocks undeclared or materially changed scope', () => {
  const multiRefl = writer.submitReflection(
    createValidReflection({
      declaredFiles: [
        {
          path: 'src/animation/batchA.ts',
          intendedChange: 'Add lighting constants for scene 3.',
        },
        {
          path: 'src/animation/batchB.ts',
          intendedChange: 'Add shadow offset helper for scene 3.',
        },
      ],
    }),
  );

  const resA = writer.writeProjectFile({
    reflectionId: multiRefl.id,
    path: 'src/animation/batchA.ts',
    content: 'export const sunAngle = 24;\n',
    changeSummary: 'Add lighting constants for scene 3.',
  });
  const resB = writer.writeProjectFile({
    reflectionId: multiRefl.id,
    path: 'src/animation/batchB.ts',
    content: 'export const shadowBias = 0.002;\n',
    changeSummary: 'Add shadow offset helper for scene 3.',
  });
  assert.equal(resA.ok, true);
  assert.equal(resB.ok, true);

  // Out-of-scope file blocked
  assert.throws(
    () =>
      writer.writeProjectFile({
        reflectionId: multiRefl.id,
        path: 'src/animation/batchC.ts',
        content: 'export const extra = true;\n',
      }),
    (err: unknown) =>
      err instanceof ReflectionGateError &&
      err.code === 'SCOPE_VIOLATION' &&
      err.statusCode === 409,
  );

  // Explicit materialScopeChange flag forces fresh reflection
  assert.throws(
    () =>
      writer.writeProjectFile({
        reflectionId: multiRefl.id,
        path: 'src/animation/batchA.ts',
        content: 'export const sunAngle = 30;\n',
        materialScopeChange: true,
      }),
    (err: unknown) =>
      err instanceof ReflectionGateError &&
      err.code === 'MATERIAL_PLAN_CHANGE' &&
      err.statusCode === 409,
  );

  // Materially divergent changeSummary forces fresh reflection
  assert.throws(
    () =>
      writer.writeProjectFile({
        reflectionId: multiRefl.id,
        path: 'src/animation/batchA.ts',
        content: 'export const completelyDifferent = true;\n',
        changeSummary: 'Rewrite audio synthesis pipeline and ffmpeg muxer.',
      }),
    (err: unknown) =>
      err instanceof ReflectionGateError &&
      err.code === 'MATERIAL_PLAN_CHANGE' &&
      err.statusCode === 409,
  );
});

test('enforces workspace confinement and protects internal ledger directory', () => {
  const refl = writer.submitReflection(createValidReflection());

  for (const badPath of ['../outside.ts', '/etc/passwd', '.taleorbit/reflection-gate.json', '.git/config']) {
    assert.throws(
      () =>
        writer.writeProjectFile({
          reflectionId: refl.id,
          path: badPath,
          content: 'nope',
        }),
      (err: unknown) =>
        err instanceof ReflectionGateError &&
        err.code === 'INVALID_PATH' &&
        err.statusCode === 400,
    );
  }
});
