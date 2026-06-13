import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const appSceneSource = readFileSync(new URL('../src/scene/AppScene.js', import.meta.url), 'utf8');

test('AppScene module re-exports data used by the UI entrypoint', () => {
  assert.match(appSceneSource, /export\s*\{[^}]*SCALE_PRESETS[^}]*SOLAR_SYSTEM_BODIES[^}]*\}/s);
});

test('AppScene updates adaptive label visibility and scale during the render loop', () => {
  assert.match(appSceneSource, /updateAdaptiveLabels\s*\(\)\s*\{/);
  assert.match(appSceneSource, /this\.updateAdaptiveLabels\(\)/);
  assert.match(appSceneSource, /computeAdaptiveLabelStyle\s*\(\s*\{/);
  assert.match(appSceneSource, /overlapRank/);
  assert.match(appSceneSource, /sprite\.material\.opacity/);
  assert.match(appSceneSource, /spriteScaleUnit/);
  assert.match(appSceneSource, /pixelStableScale/);
});

test('AppScene uses a heliocentric solar-system layout while keeping earth fly-to focused on earth', () => {
  assert.doesNotMatch(appSceneSource, /const\s+SUN_DISTANCE/);
  assert.match(appSceneSource, /this\.sunMarker\.position\.set\(0, 0, 0\)/);
  assert.match(appSceneSource, /this\.sunGlow\.position\.set\(0, 0, 0\)/);
  assert.match(appSceneSource, /this\.earthGroup\.position\.copy\(this\.earthWorldPosition\)/);
  assert.match(appSceneSource, /planetAngleAt\('earth', date\)/);
  assert.match(appSceneSource, /directionWithSolarDeclination\(\{/);
  assert.match(appSceneSource, /this\.sunDirection\.set\(renderedSunDirection\.x, renderedSunDirection\.y, renderedSunDirection\.z\)\.normalize\(\)/);
  assert.match(appSceneSource, /earthRotationAngleForSunDirection\(solar\.subsolarLongitude, this\.sunDirection\)/);
  assert.match(appSceneSource, /this\.earthAxisGroup\.rotation\.z\s*=\s*-EARTH_AXIAL_TILT_RAD/);
  assert.match(appSceneSource, /this\.earthSpinGroup\.rotation\.y = renderedEarthRotation/);
  assert.match(appSceneSource, /earthTarget\.clone\(\)\.add\(preset\.offset\)/);
  assert.match(appSceneSource, /this\.terminatorLine\.position\.copy\(this\.earthWorldPosition\)/);
});

test('non-earth planet materials update their day side toward the sun at scene origin', () => {
  assert.match(appSceneSource, /createPlanetDayNightMaterial\s*\(\s*config\s*\)\s*\{/);
  assert.match(appSceneSource, /shader\.uniforms\.planetSunDirection/);
  assert.match(appSceneSource, /vPlanetWorldNormalForSun/);
  assert.match(appSceneSource, /dot\(normalize\(vPlanetWorldNormalForSun\), normalize\(planetSunDirection\)\)/);
  assert.match(appSceneSource, /mesh\.userData\.sunDirection\.copy\(mesh\.position\)\.multiplyScalar\(-1\)\.normalize\(\)/);
  assert.match(appSceneSource, /mesh\.material\.userData\.shader\.uniforms\.planetSunDirection\.value\.copy\(mesh\.userData\.sunDirection\)/);
});
