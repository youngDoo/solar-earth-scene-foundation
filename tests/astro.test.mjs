import assert from 'node:assert/strict';
import {
  EARTH_AXIAL_TILT_RAD,
  computeSimulationTime,
  computeSolarState,
  createSimulationClock,
  directionWithSolarDeclination,
  earthRotationAngleForSunDirection,
  getSubsolarPoint,
  moonAngleAt,
  moonTidalLockRotationYAt,
  planetAngleAt,
  vectorFromLatLon,
} from '../src/scene/astro.js';

const approx = (actual, expected, tolerance, message) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: expected ${actual} ≈ ${expected} ± ${tolerance}`);
};

function rotateY(vector, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: vector.x * cos + vector.z * sin,
    y: vector.y,
    z: -vector.x * sin + vector.z * cos,
  };
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

{
  const noonBjtEquinox = computeSolarState(new Date('2026-03-20T04:00:00Z'));
  const subsolar = getSubsolarPoint(noonBjtEquinox.sunDirection);
  approx(subsolar.latitudeDeg, 0, 1.2, 'March equinox subsolar latitude should be near equator');
  approx(subsolar.longitudeDeg, 120, 4, 'Beijing noon should put the subsolar point near 120E');
}

{
  const midnightBjtEquinox = computeSolarState(new Date('2026-03-19T16:00:00Z'));
  const subsolar = getSubsolarPoint(midnightBjtEquinox.sunDirection);
  const delta = Math.abs((((subsolar.longitudeDeg + 60) % 360) + 540) % 360 - 180);
  assert.ok(delta < 8, `Beijing midnight should put subsolar longitude near 60W; delta=${delta}`);
}

{
  const juneSolstice = computeSolarState(new Date('2026-06-21T04:00:00Z'));
  const decemberSolstice = computeSolarState(new Date('2026-12-21T04:00:00Z'));
  approx(getSubsolarPoint(juneSolstice.sunDirection).latitudeDeg, 23.44, 1.5, 'June solstice should light northern hemisphere');
  approx(getSubsolarPoint(decemberSolstice.sunDirection).latitudeDeg, -23.44, 1.5, 'December solstice should light southern hemisphere');
  approx(juneSolstice.earthTilt, EARTH_AXIAL_TILT_RAD, 1e-12, 'Earth tilt constant is exposed');
}

{
  const eveningInChina = computeSolarState(new Date('2026-06-12T08:55:00Z'));
  const beijingNormalAfterRotation = rotateY(
    vectorFromLatLon(39.9 * Math.PI / 180, 116.4 * Math.PI / 180),
    eveningInChina.earthRotationAngle,
  );
  assert.ok(
    dot(beijingNormalAfterRotation, eveningInChina.sunDirection) > 0.12,
    'China/Beijing should still be on the daylight or twilight side at current Beijing evening, not deep night',
  );
}

{
  const noonBjtEquinox = computeSolarState(new Date('2026-03-20T04:00:00Z'));
  const noonSubsolarNormalAfterRotation = rotateY(
    vectorFromLatLon(0, 120 * Math.PI / 180),
    noonBjtEquinox.earthRotationAngle,
  );
  assert.ok(
    dot(noonSubsolarNormalAfterRotation, noonBjtEquinox.sunDirection) > 0.99,
    'earth rotation should align the geographic subsolar longitude with the rendered sun direction',
  );
}

{
  const heliocentricSunDirection = directionWithSolarDeclination({ x: -0.42, y: 0, z: 0.91 }, 23.128 * Math.PI / 180);
  const rotationAngle = earthRotationAngleForSunDirection(120 * Math.PI / 180, heliocentricSunDirection);
  const chinaNormalAfterRotation = rotateY(vectorFromLatLon(0, 120 * Math.PI / 180), rotationAngle);
  assert.ok(
    dot(chinaNormalAfterRotation, heliocentricSunDirection) > 0.91,
    'rotation helper should align geographic noon with an arbitrary heliocentric sun vector while preserving solar declination',
  );
  approx(
    Math.asin(heliocentricSunDirection.y) * 180 / Math.PI,
    23.128,
    0.001,
    'rendered heliocentric sun direction should preserve seasonal solar declination',
  );
}

{
  const pausedClock = createSimulationClock({ now: new Date('2026-01-01T00:00:00Z'), timeScale: 60, paused: true });
  const pausedAtElapsed = computeSimulationTime(pausedClock, 10);
  assert.equal(
    pausedAtElapsed.date.toISOString(),
    '2026-01-01T00:10:00.000Z',
    'paused simulation time should preserve the accumulated simulation instant instead of snapping back to the base date',
  );

  const realtimeClock = createSimulationClock({ now: new Date('2026-01-01T00:00:00Z'), timeScale: 1, paused: false });
  const advanced = computeSimulationTime(realtimeClock, 10);
  assert.equal(advanced.date.toISOString(), '2026-01-01T00:00:10.000Z', '1x time advances by elapsed seconds');

  const acceleratedClock = createSimulationClock({ now: new Date('2026-01-01T00:00:00Z'), timeScale: 3600, paused: false });
  const accelerated = computeSimulationTime(acceleratedClock, 10);
  assert.equal(accelerated.date.toISOString(), '2026-01-01T10:00:00.000Z', '3600x time advances one hour per real second');
}

{
  const start = new Date('2026-01-01T00:00:00Z');
  const thirtyDaysLater = new Date('2026-01-31T00:00:00Z');
  assert.notEqual(planetAngleAt('mars', start), planetAngleAt('mars', thirtyDaysLater), 'planet orbital angle should change over time');
}

{
  const start = new Date('2026-01-01T00:00:00Z');
  [0, 0.25, 1, 3.5].forEach((orbits) => {
    const date = new Date(start.getTime() + orbits * 27.321661 * 86_400_000);
    const nearSideWorldAngle = moonAngleAt(date) + moonTidalLockRotationYAt(date);
    approx(nearSideWorldAngle, Math.PI, 1e-8, 'Moon tidal-lock helper keeps near side facing Earth');
  });
}

console.log('astro tests passed');
