import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  ACTIVE_PROJECT_ID,
  EMPTY_PROJECT_SHELL,
  buildEmptyStageWorld,
  disposeThreeSceneGraph,
  getActiveProjectDescriptor,
} from './activeProject';

test('activeProject defaults to empty_shell with no loaded story scenes, subtitles, or audio', () => {
  assert.equal(ACTIVE_PROJECT_ID, 'empty_shell');
  const active = getActiveProjectDescriptor();
  assert.equal(active.id, 'empty_shell');
  assert.equal(active.isEmpty, true);
  assert.equal(active.scenes.length, 0);
  assert.equal(active.subtitleCues.length, 0);
  assert.equal(active.audioSrc, null);
  assert.equal(active.audioCues.length, 0);
  assert.equal(active.totalFrames, 0);
  assert.equal(EMPTY_PROJECT_SHELL.defaultFilename, 'taleorbit_untitled_project.mp4');
});

test('buildEmptyStageWorld creates zero story geometry and disposes cleanly', () => {
  const world = buildEmptyStageWorld();
  assert.equal(world.scene.children.length, 0);
  assert.equal(world.charVisible, false);
  assert.equal(world.callouts.length, 0);
  assert.equal(world.bloomObjects.length, 0);

  // Inject temporary mesh with texture to verify disposeThreeSceneGraph tears down cleanly
  const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ map: tex });
  world.scene.add(new THREE.Mesh(geo, mat));
  assert.equal(world.scene.children.length, 1);

  disposeThreeSceneGraph(world.scene);
  assert.equal(world.scene.children.length, 0);
  world.dispose();
});
