import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CITY_LOCATIONS, findCityByName, normalizeCityQuery } from '../src/cityLocations.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const appSceneSource = readFileSync(new URL('../src/scene/AppScene.js', import.meta.url), 'utf8');

test('city lookup supports common Chinese/English city names with stable coordinates', () => {
  assert.equal(normalizeCityQuery('  北京市  '), '北京');
  assert.equal(normalizeCityQuery('Shanghai'), 'shanghai');

  const beijing = findCityByName('北京');
  assert.ok(beijing, '北京 should be selectable');
  assert.equal(beijing.name, '北京');
  assert.ok(Math.abs(beijing.latitude - 39.9042) < 0.001);
  assert.ok(Math.abs(beijing.longitude - 116.4074) < 0.001);

  const shanghai = findCityByName('shanghai');
  assert.ok(shanghai, 'English aliases should work');
  assert.equal(shanghai.name, '上海');

  const hangzhou = findCityByName('杭州');
  assert.ok(hangzhou, '杭州 should be selectable');
  assert.equal(hangzhou.name, '杭州');
  assert.ok(Math.abs(hangzhou.latitude - 30.2741) < 0.001);
  assert.ok(Math.abs(hangzhou.longitude - 120.1551) < 0.001);
  assert.equal(findCityByName('Hangzhou')?.name, '杭州');
  assert.equal(findCityByName('杭州市')?.name, '杭州');

  assert.ok(CITY_LOCATIONS.length >= 12, 'include a useful preset list instead of a single demo city');
});

test('UI exposes a city picker/input and wires it to the scene highlighter', () => {
  assert.match(html, /id="city-highlight-form"/);
  assert.match(html, /id="city-search"/);
  assert.match(html, /id="city-options"/);
  assert.match(html, /id="btn-clear-city"/);

  assert.match(mainSource, /CITY_LOCATIONS/);
  assert.match(mainSource, /findCityByName/);
  assert.match(mainSource, /app\.setHighlightedCity\(city\)/);
  assert.match(mainSource, /citySearch\.value/);
});

test('AppScene renders the selected city as a red pulsing marker on the spinning earth surface', () => {
  assert.match(appSceneSource, /setHighlightedCity\s*\(\s*city\s*\)\s*\{/);
  assert.match(appSceneSource, /clearHighlightedCity\s*\(\s*\)\s*\{/);
  assert.match(appSceneSource, /createCityPulseMarker\s*\(/);
  assert.match(appSceneSource, /RedPulsingCityMarker/);
  assert.match(appSceneSource, /this\.earthSpinGroup\.add\([\s\S]*this\.cityHighlightGroup[\s\S]*\);/);
  assert.match(appSceneSource, /updateCityPulse\(delta\)/);
  assert.match(appSceneSource, /placeOnSphere\([^\n]+city\.latitude[^\n]+city\.longitude[^\n]+1\.035/);
  assert.match(appSceneSource, /color:\s*0xff2b2b/);
});
