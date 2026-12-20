import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCarMirrorUniformStrength,
  computeDamagedMirrorGloss,
  computeMirrorTargetSize,
  getVehicleMirrorGloss,
} from './carBodyMirror3d';

test('computeMirrorTargetSize produces bounded quarter-res dimensions for GPU and software WebGL', () => {
  const gpuStd = computeMirrorTargetSize(1280, 720, false);
  assert.equal(gpuStd.width, 320);
  assert.equal(gpuStd.height, 180);

  const gpu4k = computeMirrorTargetSize(3840, 2160, false);
  assert.ok(gpu4k.width <= 320 && gpu4k.height <= 180);
  assert.equal(gpu4k.width, 320);
  assert.equal(gpu4k.height, 180);

  const sw = computeMirrorTargetSize(1440, 900, true);
  assert.ok(sw.width <= 192 && sw.height <= 108);

  const tiny = computeMirrorTargetSize(64, 48, false);
  assert.ok(tiny.width >= 32 && tiny.height >= 32);
});

test('computeCarMirrorUniformStrength returns 0 when unready/disabled and scales subtly up to 0.68', () => {
  assert.equal(computeCarMirrorUniformStrength(0, true), 0);
  assert.equal(computeCarMirrorUniformStrength(50, false), 0);
  assert.equal(computeCarMirrorUniformStrength(NaN, true), 0);

  const subtle = computeCarMirrorUniformStrength(35, true);
  assert.ok(subtle > 0.20 && subtle < 0.28, `expected subtle strength, got ${subtle}`);
  assert.equal(computeCarMirrorUniformStrength(100, true), 0.68);
  assert.equal(computeCarMirrorUniformStrength(250, true), 0.68);
});

test('vehicle mirror gloss reflects material type and fades down cleanly on damage or explosion', () => {
  assert.ok(getVehicleMirrorGloss('chiva') < getVehicleMirrorGloss('sedan'));
  assert.ok(getVehicleMirrorGloss('police') >= getVehicleMirrorGloss('sedan'));
  assert.equal(getVehicleMirrorGloss('zapatico'), getVehicleMirrorGloss('taxi'));

  assert.equal(computeDamagedMirrorGloss('sedan', 100, 100, false), 1.0);
  assert.equal(computeDamagedMirrorGloss('zapatico', 100, 100, false), 0.96);
  assert.ok(computeDamagedMirrorGloss('sedan', 20, 100, false) < 0.65);
  assert.equal(computeDamagedMirrorGloss('sedan', 0, 100, true), 0);
  assert.equal(computeDamagedMirrorGloss('zapatico', 0, 100, true), 0);
});
