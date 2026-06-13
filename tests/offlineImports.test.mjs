import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('browser import map uses locally served dependencies so offline/proxy Chrome can render the scene', () => {
  assert.match(html, /"three"\s*:\s*"\.\/node_modules\/three\/build\/three\.module\.js"/);
  assert.match(html, /"three\/addons\/"\s*:\s*"\.\/node_modules\/three\/examples\/jsm\/"/);
  assert.match(html, /"topojson-client"\s*:\s*"\.\/node_modules\/topojson-client\/src\/index\.js"/);
  assert.match(pkg.dependencies?.three, /\^?0\.164\.1/);
  assert.equal(pkg.dependencies?.['topojson-client'], '^3.1.0');
});
