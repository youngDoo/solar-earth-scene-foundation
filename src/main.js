import * as THREE from 'three';
import { AppScene, SCALE_PRESETS, SOLAR_SYSTEM_BODIES } from './scene/AppScene.js';
import { formatBeijingTime, getTimeModeState } from './timeControls.js';
import { CITY_LOCATIONS, findCityByName } from './cityLocations.js';

const canvas = document.querySelector('#scene-canvas');

const app = new AppScene({
  canvas,
  statsElements: {
    fps: document.querySelector('#stat-fps'),
    calls: document.querySelector('#stat-calls'),
    distance: document.querySelector('#stat-distance'),
    bodies: document.querySelector('#stat-bodies'),
    simTime: document.querySelector('#stat-sim-time'),
    timeScale: document.querySelector('#stat-time-scale'),
    subsolar: document.querySelector('#stat-subsolar'),
    scale: document.querySelector('#stat-scale'),
  },
});

const beijingClock = document.querySelector('#beijing-clock');
const debugToggle = document.querySelector('#debug-toggle');
const labelsToggle = document.querySelector('#labels-toggle');
const pauseToggle = document.querySelector('#pause-toggle');
const timeScaleSelect = document.querySelector('#time-scale');
const scaleSelect = document.querySelector('#scale-select');
const timeModeButtons = document.querySelectorAll('[data-time-mode]');
const statsPanel = document.querySelector('#stats-panel');
const leftCardDisplayToggle = document.querySelector('#left-card-display-toggle');
const leftCardDetails = document.querySelector('#left-card-details');
const cityHighlightForm = document.querySelector('#city-highlight-form');
const citySearch = document.querySelector('#city-search');
const cityOptions = document.querySelector('#city-options');
const clearCityButton = document.querySelector('#btn-clear-city');
const cityHighlightStatus = document.querySelector('#city-highlight-status');

function setLeftCardDetailsVisible(visible) {
  if (!leftCardDetails || !leftCardDisplayToggle) return;
  leftCardDetails.classList.toggle('is-hidden', !visible);
  leftCardDisplayToggle.checked = visible;
  leftCardDisplayToggle.setAttribute('aria-expanded', String(visible));
}

function setDebugVisible(visible) {
  app.setDebugVisible(visible);
  debugToggle.checked = visible;
  statsPanel.classList.toggle('is-hidden', !visible);
}

function setLabelsVisible(visible) {
  app.setLabelsVisible(visible);
  labelsToggle.checked = visible;
}

function updateBeijingClock() {
  if (!beijingClock) return;
  const simulationStatus = app.getSimulationStatus();
  beijingClock.textContent = formatBeijingTime(new Date(), { simulationDate: simulationStatus.date });
}

function setTimeMode(mode) {
  const state = getTimeModeState(mode);
  app.setPaused(state.paused);
  app.setTimeScale(state.timeScale);
  if (pauseToggle) {
    pauseToggle.textContent = state.paused ? '继续' : '暂停';
    pauseToggle.setAttribute('aria-pressed', String(state.paused));
  }
  if (timeScaleSelect) timeScaleSelect.value = String(state.timeScale);
  timeModeButtons.forEach((button) => {
    const selected = button.dataset.timeMode === mode;
    button.classList.toggle('is-active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  return state;
}

function setPaused(paused) {
  const status = app.setPaused(paused);
  pauseToggle.textContent = status.paused ? '继续' : '暂停';
  pauseToggle.setAttribute('aria-pressed', String(status.paused));
  timeModeButtons.forEach((button) => {
    const selected = status.paused && button.dataset.timeMode === 'paused';
    button.classList.toggle('is-active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}

function populateCityOptions() {
  if (!cityOptions) return;
  CITY_LOCATIONS.forEach((city) => {
    const option = document.createElement('option');
    option.value = city.name;
    option.label = `${city.name} (${city.latitude.toFixed(2)}°, ${city.longitude.toFixed(2)}°)`;
    cityOptions.append(option);
  });
}

function setCityStatus(text, state = 'idle') {
  if (!cityHighlightStatus) return;
  cityHighlightStatus.textContent = text;
  cityHighlightStatus.dataset.state = state;
}

function highlightCityFromInput(value) {
  const city = findCityByName(value);
  if (!city) {
    app.clearHighlightedCity();
    setCityStatus(`未找到城市：${value || '空输入'}，请从列表选择或输入支持的中英文城市名。`, 'error');
    return null;
  }
  app.setHighlightedCity(city);
  if (citySearch) citySearch.value = city.name;
  setCityStatus(`已定位 ${city.name}：${city.latitude.toFixed(4)}°, ${city.longitude.toFixed(4)}°，红色呼吸灯随地球自转显示。`, 'active');
  return city;
}

function clearCityHighlight() {
  app.clearHighlightedCity();
  if (citySearch) citySearch.value = '';
  setCityStatus('未选择城市', 'idle');
}

document.querySelector('#btn-solar').addEventListener('click', () => app.flyToPreset('solar'));
document.querySelector('#btn-earth').addEventListener('click', () => app.flyToPreset('earth'));
leftCardDisplayToggle?.addEventListener('change', (event) => setLeftCardDetailsVisible(event.target.checked));
debugToggle.addEventListener('change', (event) => setDebugVisible(event.target.checked));
labelsToggle.addEventListener('change', (event) => setLabelsVisible(event.target.checked));
if (scaleSelect) scaleSelect.addEventListener('change', (event) => app.setScalePreset(event.target.value));
pauseToggle.addEventListener('click', () => setPaused(!app.getSimulationStatus().paused));
timeScaleSelect.addEventListener('change', (event) => {
  app.setTimeScale(Number(event.target.value));
  timeModeButtons.forEach((button) => {
    button.classList.remove('is-active');
    button.setAttribute('aria-pressed', 'false');
  });
});
timeModeButtons.forEach((button) => {
  button.addEventListener('click', () => setTimeMode(button.dataset.timeMode));
});
populateCityOptions();
cityHighlightForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  highlightCityFromInput(citySearch?.value);
});
citySearch?.addEventListener('change', () => highlightCityFromInput(citySearch.value));
clearCityButton?.addEventListener('click', clearCityHighlight);

window.addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() === 'd') setDebugVisible(!debugToggle.checked);
  if (event.key.toLowerCase() === 'l') setLabelsVisible(!labelsToggle.checked);
  if (event.key.toLowerCase() === 'r') app.resetCamera();
  if (event.key === ' ') {
    event.preventDefault();
    setPaused(!app.getSimulationStatus().paused);
  }
});

// Stable extension surface for follow-up tasks/modules. Future modules can import
// the registry directly or use this browser-global API during prototyping.
window.SolarSimApp = {
  scene: app.scene,
  camera: app.camera,
  renderer: app.renderer,
  controls: app.controls,
  registry: app.registry,
  app,
  bodies: SOLAR_SYSTEM_BODIES,
  scalePresets: SCALE_PRESETS,
  addCelestialBody(config) {
    const object3D = config.object3D || createBodyMesh(config);
    if (config.position && Array.isArray(config.position)) object3D.position.set(...config.position);
    return app.registry.addCelestialBody({ ...config, object3D });
  },
  addLabel(config) {
    const entry = app.registry.addLabel(config);
    if (config?.object3D) config.object3D.visible = app.labelsVisible;
    return entry;
  },
  registerLight(light) {
    return app.registry.registerLight(light);
  },
  addEarthLayer(config) {
    return app.registry.addEarthLayer(config);
  },
  addUiControl(config) {
    return app.registry.addUiControl(config);
  },
  flyToPreset(name) {
    app.flyToPreset(name);
  },
  setLabelsVisible(visible) {
    labelsToggle.checked = Boolean(visible);
    return app.setLabelsVisible(visible);
  },
  setScalePreset(presetId) {
    if (scaleSelect) scaleSelect.value = presetId;
    return app.setScalePreset(presetId);
  },
  setPaused(paused) {
    return app.setPaused(paused);
  },
  setTimeScale(scale) {
    timeScaleSelect.value = String(scale);
    return app.setTimeScale(scale);
  },
  setSimulationDate(date) {
    return app.setSimulationDate(date);
  },
  setHighlightedCity(cityOrName) {
    const city = typeof cityOrName === 'string' ? findCityByName(cityOrName) : cityOrName;
    return app.setHighlightedCity(city);
  },
  clearHighlightedCity() {
    return app.clearHighlightedCity();
  },
  cityLocations: CITY_LOCATIONS,
  getSimulationStatus() {
    return app.getSimulationStatus();
  },
};

function createBodyMesh({ radius = 1, color = '#ffffff', name = 'Celestial body' }) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 24),
    new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
  );
  mesh.name = name;
  return mesh;
}

setDebugVisible(true);
setLabelsVisible(true);
setLeftCardDetailsVisible(true);
setTimeMode('realtime');
updateBeijingClock();
window.setInterval(updateBeijingClock, 1000);
app.start();
