import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SOLAR_SYSTEM_BODIES,
  SCALE_PRESETS,
  calculateScaledRadius,
  calculateOrbitDistance,
  calculateOrbitPosition,
  computeAdaptiveLabelStyle,
  resolveScalePreset,
} from '../src/scene/celestialData.js';

test('solar system body data includes sun and eight major planets with required metadata', () => {
  assert.equal(SOLAR_SYSTEM_BODIES.length, 9);
  assert.deepEqual(SOLAR_SYSTEM_BODIES.map((body) => body.id), [
    'sun',
    'mercury',
    'venus',
    'earth',
    'mars',
    'jupiter',
    'saturn',
    'uranus',
    'neptune',
  ]);

  for (const body of SOLAR_SYSTEM_BODIES) {
    assert.equal(typeof body.name, 'string');
    assert.equal(typeof body.radiusKm, 'number');
    assert.ok(body.radiusKm > 0, `${body.id} has a positive radius`);
    assert.equal(typeof body.color, 'string');
    assert.ok(body.label?.text, `${body.id} has label config`);
    assert.equal(typeof body.orbit, 'object');
    assert.equal(typeof body.orbit.semiMajorAxisAu, 'number');
  }
});

test('visualization scale keeps planetary size ordering while making small planets visible', () => {
  const preset = SCALE_PRESETS.visualization;
  const mercury = SOLAR_SYSTEM_BODIES.find((body) => body.id === 'mercury');
  const earth = SOLAR_SYSTEM_BODIES.find((body) => body.id === 'earth');
  const jupiter = SOLAR_SYSTEM_BODIES.find((body) => body.id === 'jupiter');

  assert.ok(calculateScaledRadius(mercury, preset) >= preset.minPlanetRadius);
  assert.ok(calculateScaledRadius(jupiter, preset) > calculateScaledRadius(earth, preset));
  assert.ok(calculateScaledRadius(earth, preset) > calculateScaledRadius(mercury, preset));
});

test('orbit distance scaling preserves planet order and supports a near-real logarithmic preset', () => {
  const visualization = resolveScalePreset('visualization');
  const real = resolveScalePreset('realistic');
  const mercury = SOLAR_SYSTEM_BODIES.find((body) => body.id === 'mercury');
  const earth = SOLAR_SYSTEM_BODIES.find((body) => body.id === 'earth');
  const neptune = SOLAR_SYSTEM_BODIES.find((body) => body.id === 'neptune');

  assert.ok(calculateOrbitDistance(mercury, visualization) < calculateOrbitDistance(earth, visualization));
  assert.ok(calculateOrbitDistance(earth, visualization) < calculateOrbitDistance(neptune, visualization));
  assert.ok(calculateOrbitDistance(neptune, real) > calculateOrbitDistance(neptune, visualization));
});

test('orbit position includes configured phase and orbital inclination', () => {
  const mercury = SOLAR_SYSTEM_BODIES.find((body) => body.id === 'mercury');
  const position = calculateOrbitPosition(mercury, 'visualization');
  const distance = calculateOrbitDistance(mercury, 'visualization');
  const radius = Math.hypot(position.x, position.y, position.z);

  assert.ok(Math.abs(radius - distance) < 1e-9);
  assert.notEqual(position.y, 0);
});

test('adaptive label style responds to camera distance and projected overlap pressure', () => {
  const near = computeAdaptiveLabelStyle({ cameraDistance: 8, bodyDistance: 10, overlapRank: 0, backgroundLuminance: 0.02 });
  const far = computeAdaptiveLabelStyle({ cameraDistance: 280, bodyDistance: 300, overlapRank: 3, backgroundLuminance: 0.02 });
  const bright = computeAdaptiveLabelStyle({ cameraDistance: 80, bodyDistance: 80, overlapRank: 0, backgroundLuminance: 0.82 });

  assert.ok(near.fontSizePx > far.fontSizePx);
  assert.ok(far.opacity < near.opacity);
  assert.equal(bright.color, '#08111f');
  assert.ok(far.yOffsetPx > near.yOffsetPx);
});
