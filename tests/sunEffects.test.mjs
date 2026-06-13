import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const appSceneSource = readFileSync(new URL('../src/scene/AppScene.js', import.meta.url), 'utf8');

test('sun uses a dynamic surface shader with time-driven flames and flares', () => {
  assert.match(appSceneSource, /createDynamicSunMaterial\s*\(\)\s*\{/);
  assert.match(appSceneSource, /uniforms:\s*\{[\s\S]*time:/);
  assert.match(appSceneSource, /flameNoise/);
  assert.match(appSceneSource, /solarFlare/);
  assert.match(appSceneSource, /SunSurfaceDynamicFlameMaterial/);
});

test('sun has additive corona that animates every frame, with no tube-flare arcs', () => {
  // Group + corona still exist and animate.
  assert.match(appSceneSource, /this\.sunEffectsGroup\s*=\s*new THREE\.Group\(\)/);
  assert.match(appSceneSource, /SunCoronaDynamicFlames/);
  assert.match(appSceneSource, /AdditiveBlending/); // corona still uses additive blending
  assert.match(appSceneSource, /this\.updateSunEffects\(delta\)/);
  assert.match(appSceneSource, /this\.sunMaterial\.uniforms\.time\.value/);

  // Regression guards (kanban t_431f1891): the 7x SunFlareArc TorusGeometry "tube"
  // decoration was removed because it rendered as visible tubes hovering over the
  // sun surface. Make sure it cannot silently come back.
  assert.doesNotMatch(
    appSceneSource,
    /new THREE\.TorusGeometry\([^)]*\)[^;]*SunFlareArc/s,
    'SunFlareArc TorusGeometry must stay removed',
  );
  assert.doesNotMatch(
    appSceneSource,
    /flare\.scale\.setScalar/,
    'per-flare scale animation must stay removed',
  );
  assert.doesNotMatch(
    appSceneSource,
    /SunFlareArc_\$\{index \+ 1\}/,
    'SunFlareArc_N naming must stay removed',
  );

  // sunFlares should now be an empty placeholder, not an Array.from({length: 7}).
  assert.match(appSceneSource, /this\.sunFlares\s*=\s*\[\]\s*;/);
});
