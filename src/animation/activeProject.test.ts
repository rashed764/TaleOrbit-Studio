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

test('activeProject defaults to molasses_1919 and preserves empty_shell descriptor', () => {
  assert.equal(ACTIVE_PROJECT_ID, 'molasses_1919');
  const active = getActiveProjectDescriptor();
  assert.equal(active.id, 'molasses_1919');
  assert.equal(active.isEmpty, false);
  assert.equal(active.scenes.length, 11);
  assert.equal(active.subtitleCues.length, 22);
  assert.equal(active.totalFrames, 2270);
  assert.equal(active.defaultFilename, 'The_Day_Boston_Drowned_in_Molasses_TALEORBIT.mp4');

  const empty = getActiveProjectDescriptor('empty_shell');
  assert.equal(empty.isEmpty, true);
  assert.equal(empty.scenes.length, 0);
  assert.equal(empty.subtitleCues.length, 0);
  assert.equal(empty.audioSrc, null);
  assert.equal(empty.totalFrames, 0);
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
