import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function leftHudHtml() {
  const match = html.match(/<section class="hud hud-left"[\s\S]*?<\/section>/);
  assert.ok(match, 'left HUD section should exist');
  return match[0];
}

test('left card no longer renders redundant control buttons', () => {
  const leftHud = leftHudHtml();

  assert.equal(leftHud.includes('重置视角'), false);
  assert.equal(leftHud.includes('回到当前时间'), false);
  assert.equal(leftHud.includes('加速模拟'), false);

  assert.match(leftHud, /太阳系尺度/);
  assert.match(leftHud, /真实时间/);
  assert.equal((leftHud.match(/>暂停</g) ?? []).length, 1);
});

test('left card exposes one display switch and a collapsible details region', () => {
  const leftHud = leftHudHtml();

  assert.match(leftHud, /id="left-card-display-toggle"/);
  assert.match(leftHud, /<span>显示<\/span>/);
  assert.match(leftHud, /id="left-card-details"/);
  assert.match(leftHud, /class="hud-details"/);
});
