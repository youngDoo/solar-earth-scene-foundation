import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOON_BODY } from '../src/scene/celestialData.js';
import { moonAngleAt, moonTidalLockRotationYAt } from '../src/scene/astro.js';

const appSceneSource = readFileSync(new URL('../src/scene/AppScene.js', import.meta.url), 'utf8');

const normalizeAngleDelta = (a, b) => {
  const tau = Math.PI * 2;
  return ((a - b + Math.PI) % tau + tau) % tau - Math.PI;
};

test('Moon source data captures physical radius distance inclination and sidereal period', () => {
  assert.equal(MOON_BODY.id, 'moon');
  assert.equal(MOON_BODY.parentId, 'earth');
  assert.equal(MOON_BODY.radiusKm, 1737.4);
  assert.equal(MOON_BODY.orbit.radiusKm, 384400);
  assert.equal(MOON_BODY.orbit.periodDays, 27.321661);
  assert.equal(MOON_BODY.orbit.inclinationDeg, 5.145);
});

test('moonAngleAt advances one full orbit per sidereal lunar month', () => {
  const start = new Date('2026-01-01T00:00:00Z');
  const oneSiderealMonthLater = new Date(start.getTime() + 27.321661 * 86_400_000);
  const quarterSiderealMonthLater = new Date(start.getTime() + 27.321661 * 86_400_000 / 4);

  assert.ok(Math.abs(normalizeAngleDelta(moonAngleAt(oneSiderealMonthLater), moonAngleAt(start))) < 1e-8);
  assert.ok(Math.abs(normalizeAngleDelta(moonAngleAt(quarterSiderealMonthLater), moonAngleAt(start)) - Math.PI / 2) < 1e-8);
});

test('Moon tidal-lock rotation keeps the same local face pointed toward Earth across multiple orbits', () => {
  const start = new Date('2026-01-01T00:00:00Z');
  const samples = [0, 0.25, 0.5, 1, 2.75, 4].map((orbits) => new Date(start.getTime() + orbits * MOON_BODY.orbit.periodDays * 86_400_000));

  samples.forEach((date) => {
    const moonAngle = moonAngleAt(date);
    const rotationY = moonTidalLockRotationYAt(date);
    const localNearSideWorldAngle = moonAngle + rotationY;

    assert.ok(
      Math.abs(normalizeAngleDelta(localNearSideWorldAngle, Math.PI)) < 1e-8,
      `near-side marker should point back at Earth for ${date.toISOString()}`,
    );
  });
});

test('AppScene creates an Earth-parented visibly inclined Moon orbit instead of a heliocentric planet', () => {
  assert.match(appSceneSource, /this\.addEarth\(\);\s*this\.addMoon\(\);/s);
  assert.match(appSceneSource, /this\.moonOrbitGroup\s*=\s*new THREE\.Group\(\)/);
  assert.match(appSceneSource, /this\.earthGroup\.add\(this\.moonOrbitGroup\)/);
  assert.match(appSceneSource, /THREE\.MathUtils\.degToRad\(MOON_BODY\.orbit\.inclinationDeg\)/);
  assert.match(appSceneSource, /this\.moonOrbitGroup\.rotation\.x\s*=/);
  assert.match(appSceneSource, /this\.moonMesh\.position\.set\(Math\.cos\(moonAngle\) \* moonOrbitRadius, 0, Math\.sin\(moonAngle\) \* moonOrbitRadius\)/);
  assert.match(appSceneSource, /moonAngleAt\(date\)/);
  assert.doesNotMatch(appSceneSource, /SOLAR_SYSTEM_BODIES\s*=\s*\[[\s\S]*id:\s*'moon'/);
});

test('Moon has a visible local near-side marker attached to the tidally locked hemisphere', () => {
  assert.match(appSceneSource, /MoonEarthFacingNearSideMarker/);
  assert.match(appSceneSource, /this\.moonMesh\.add\(nearSideMarker\)/);
  assert.match(appSceneSource, /nearSideMarker\.position\.set\(MOON_VISUAL_RADIUS \* 1\.02, 0, 0\)/);
  assert.match(appSceneSource, /setFromUnitVectors\(new THREE\.Vector3\(0, 0, 1\), new THREE\.Vector3\(1, 0, 0\)\)/);
});

test('Moon material uses sun-facing phase shading without emissive self-light', () => {
  assert.match(appSceneSource, /createMoonPhaseMaterial\(\)/);
  assert.match(appSceneSource, /this\.createMoonPhaseMaterial\(\)/);
  assert.match(appSceneSource, /uniform vec3 moonSunDirection;/);
  assert.match(appSceneSource, /dot\(normalize\(vMoonWorldNormalForSun\), normalize\(moonSunDirection\)\)/);
  assert.match(appSceneSource, /this\.moonSunDirection\.copy\(this\.moonWorldPosition\)\.multiplyScalar\(-1\)\.normalize\(\)/);
  assert.match(appSceneSource, /uniforms\.moonSunDirection\.value\.copy\(this\.moonSunDirection\)/);
  assert.doesNotMatch(appSceneSource, /this\.moonMesh\s*=\s*new THREE\.Mesh\([\s\S]*emissiveIntensity:\s*(?!0(?:\.0+)?\b)\d/m);
});
