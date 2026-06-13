import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeAdaptiveLabelStyle, SOLAR_SYSTEM_BODIES } from '../src/scene/celestialData.js';

const appSceneSource = readFileSync(new URL('../src/scene/AppScene.js', import.meta.url), 'utf8');

test('Mercury label uses the same bright readable style family as Earth', () => {
  const mercury = SOLAR_SYSTEM_BODIES.find((body) => body.id === 'mercury');
  const earth = SOLAR_SYSTEM_BODIES.find((body) => body.id === 'earth');

  assert.ok(mercury?.label?.color, 'Mercury should define a label color');
  assert.doesNotMatch(mercury.label.color, /^#?0{3,6}$/i, 'Mercury label must not be black');
  assert.equal(mercury.label.color, earth.label.color, 'Mercury should reuse Earth-like readable blue label styling');
});

test('adaptive label style never returns unreadably tiny or dim labels', () => {
  const farDark = computeAdaptiveLabelStyle({ cameraDistance: 420, bodyDistance: 420, backgroundLuminance: 0.05 });
  const nearBright = computeAdaptiveLabelStyle({ cameraDistance: 2, bodyDistance: 2, backgroundLuminance: 0.72 });

  assert.ok(farDark.fontSizePx >= 13, `far dark-space label font should remain readable; got ${farDark.fontSizePx}`);
  assert.ok(farDark.opacity >= 0.62, `far dark-space label opacity should remain readable; got ${farDark.opacity}`);
  assert.equal(farDark.color, '#eef8ff');
  assert.equal(nearBright.color, '#08111f');
});

test('adaptive label font size stays stable across camera distance for readability', () => {
  const nearDark = computeAdaptiveLabelStyle({ cameraDistance: 2, bodyDistance: 2, backgroundLuminance: 0.05 });
  const farDark = computeAdaptiveLabelStyle({ cameraDistance: 420, bodyDistance: 420, backgroundLuminance: 0.05 });

  assert.equal(farDark.fontSizePx, nearDark.fontSizePx, 'planet label text size should not shrink when the camera is farther away');
  assert.ok(farDark.fontSizePx >= 17, `stable label font should remain comfortably readable; got ${farDark.fontSizePx}`);
});

test('AppScene reuses body labels for hover hit testing and hovered-only visibility', () => {
  assert.match(appSceneSource, /this\.hoverRaycaster\s*=\s*new THREE\.Raycaster\(\)/);
  assert.match(appSceneSource, /this\.hoverPointerNdc\s*=\s*new THREE\.Vector2\(\)/);
  assert.match(appSceneSource, /this\.hoverableBodies\s*=\s*new Map\(\)/);
  assert.match(appSceneSource, /bindPointerHover\s*\(\)/);
  assert.match(appSceneSource, /pointermove/);
  assert.match(appSceneSource, /pointerleave/);
  assert.match(appSceneSource, /updateHoveredBodyFromPointer\s*\(/);
  assert.match(appSceneSource, /findHoverBodyId\s*\(/);
  assert.match(appSceneSource, /entry\.id === this\.hoveredBodyId/);
  assert.match(appSceneSource, /this\.labelsVisible \|\| isHovered/);
});

test('Mercury label stays bright against space even when close to the sun', () => {
  assert.match(appSceneSource, /estimateLabelBackgroundLuminance\(\{ id \}\)/);
  assert.match(appSceneSource, /return id === 'sun' \? 0\.72 : 0\.05/);
  assert.doesNotMatch(appSceneSource, /bodyDistance < 9 \? 0\.72 : 0\.05/);
});

test('major bodies are registered as hoverable with stable celestial ids', () => {
  assert.match(appSceneSource, /this\.registerHoverableBody\('sun', this\.sunMarker\)/);
  assert.match(appSceneSource, /this\.registerHoverableBody\('earth', this\.earthAxisGroup\)/);
  assert.match(appSceneSource, /this\.earthSurface\.userData\.celestialId\s*=\s*'earth'/);
  assert.match(appSceneSource, /this\.registerHoverableBody\(MOON_BODY\.id, this\.moonMesh/);
  assert.match(appSceneSource, /this\.registerHoverableBody\(config\.id, mesh\)/);
  assert.match(appSceneSource, /object3D\.userData\.celestialId\s*=\s*id/);
  assert.match(appSceneSource, /this\.hoverableBodies\.set\(id,/);
});

test('moon hover target uses a generous hit proxy so the tiny moon can be hovered reliably', () => {
  assert.match(appSceneSource, /this\.moonHoverProxy\s*=\s*new THREE\.Mesh/);
  assert.match(appSceneSource, /Math\.max\(MOON_VISUAL_RADIUS \* 3\.2, 0\.24\)/);
  assert.match(appSceneSource, /this\.registerHoverableBody\(MOON_BODY\.id, this\.moonMesh, this\.moonHoverProxy\)/);
  assert.match(appSceneSource, /hitObject3D\.userData\.celestialId\s*=\s*id/);
  assert.match(appSceneSource, /this\.hoverableBodies\.set\(id, hitObject3D \|\| object3D\)/);
});
