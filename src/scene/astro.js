import {
  MOON_BODY,
  SOLAR_SYSTEM_BODIES,
  calculateOrbitDistance,
  calculateScaledRadius,
  resolveScalePreset,
} from './celestialData.js';

export const DAY_MS = 86_400_000;
export const JULIAN_YEAR_DAYS = 365.2422;
export const EARTH_AXIAL_TILT_RAD = 23.43928 * Math.PI / 180;
export const J2000_UNIX_MS = Date.UTC(2000, 0, 1, 12, 0, 0);

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function createPlanetConfigs(scalePresetOrId = 'visualization') {
  const preset = resolveScalePreset(scalePresetOrId);
  const earthBody = SOLAR_SYSTEM_BODIES.find((body) => body.id === 'earth');
  const earthSceneRadius = calculateScaledRadius(earthBody, preset) || 1;
  return SOLAR_SYSTEM_BODIES
    .filter((body) => body.id !== 'sun')
    .map((body) => ({
      id: body.id,
      name: body.englishName || body.name,
      displayName: body.name,
      radius: calculateScaledRadius(body, preset) / earthSceneRadius,
      orbitRadius: calculateOrbitDistance(body, preset),
      orbitalPeriodDays: body.orbit.periodDays,
      rotationPeriodHours: rotationPeriodHoursFor(body.id),
      color: Number.parseInt(body.color.replace('#', ''), 16),
      phase: (body.orbit.phaseDeg * DEG_TO_RAD),
      label: body.label,
      source: body,
      hidden: false,
    }));
}

function rotationPeriodHoursFor(bodyId) {
  return {
    mercury: 1407.6,
    venus: -5832.5,
    earth: 24,
    mars: 24.623,
    jupiter: 9.925,
    saturn: 10.656,
    uranus: -17.24,
    neptune: 16.11,
  }[bodyId] || 24;
}

export const PLANET_CONFIGS = createPlanetConfigs('visualization');

export function createSimulationClock({ now = new Date(), timeScale = 1, paused = false } = {}) {
  const startDate = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  return {
    baseDateMs: startDate.getTime(),
    elapsedSeconds: 0,
    timeScale: Number.isFinite(timeScale) ? timeScale : 1,
    paused: Boolean(paused),
  };
}

export function computeSimulationTime(clock, elapsedSeconds = clock.elapsedSeconds || 0) {
  const scale = clock.timeScale;
  const date = new Date(clock.baseDateMs + elapsedSeconds * scale * 1000);
  return { date, elapsedSeconds, timeScale: clock.timeScale, paused: clock.paused };
}

export function normalizeDegrees180(degrees) {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}

export function daysSinceJ2000(date) {
  return (date.getTime() - J2000_UNIX_MS) / DAY_MS;
}

export function dayOfYearUtc(date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  return (date.getTime() - start) / DAY_MS;
}

export function equationOfTimeMinutes(date) {
  const gamma = 2 * Math.PI / JULIAN_YEAR_DAYS * (dayOfYearUtc(date) - 1);
  return 229.18 * (
    0.000075 +
    0.001868 * Math.cos(gamma) -
    0.032077 * Math.sin(gamma) -
    0.014615 * Math.cos(2 * gamma) -
    0.040849 * Math.sin(2 * gamma)
  );
}

export function solarDeclinationRad(date) {
  const gamma = 2 * Math.PI / JULIAN_YEAR_DAYS * (dayOfYearUtc(date) - 1);
  return (
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma)
  );
}

export function utcMinutesOfDay(date) {
  return date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60 + date.getUTCMilliseconds() / 60000;
}

export function subsolarLongitudeDeg(date) {
  // Longitude where local apparent solar time is noon. At 04:00 UTC this is
  // roughly 120E, matching Beijing noon; equation-of-time adds seasonal drift.
  return normalizeDegrees180(180 - (utcMinutesOfDay(date) + equationOfTimeMinutes(date)) / 4);
}

export function vectorFromLatLon(latitudeRad, longitudeRad) {
  const cosLat = Math.cos(latitudeRad);
  return {
    x: cosLat * Math.cos(longitudeRad),
    y: Math.sin(latitudeRad),
    z: -cosLat * Math.sin(longitudeRad),
  };
}

export function longitudeRadFromDirection(direction) {
  const length = Math.hypot(direction.x, direction.z) || 1;
  const x = direction.x / length;
  const z = direction.z / length;
  return Math.atan2(-z, x);
}

export function earthRotationAngleForSunDirection(subsolarLongitudeRad, sunDirection) {
  return longitudeRadFromDirection(sunDirection) - subsolarLongitudeRad;
}

export function directionWithSolarDeclination(horizontalDirection, declinationRad) {
  const horizontalLength = Math.hypot(horizontalDirection.x, horizontalDirection.z) || 1;
  const cosDeclination = Math.cos(declinationRad);
  return {
    x: (horizontalDirection.x / horizontalLength) * cosDeclination,
    y: Math.sin(declinationRad),
    z: (horizontalDirection.z / horizontalLength) * cosDeclination,
  };
}

export function computeSolarState(date = new Date()) {
  const currentDate = date instanceof Date ? date : new Date(date);
  const declination = solarDeclinationRad(currentDate);
  const subsolarLongitude = subsolarLongitudeDeg(currentDate) * DEG_TO_RAD;
  const sunDirection = vectorFromLatLon(declination, subsolarLongitude);
  const rotationAngle = earthRotationAngleForSunDirection(subsolarLongitude, sunDirection);

  return {
    date: currentDate,
    declination,
    subsolarLongitude,
    earthRotationAngle: rotationAngle,
    earthTilt: EARTH_AXIAL_TILT_RAD,
    sunDirection,
  };
}

export function getSubsolarPoint(sunDirection) {
  const length = Math.hypot(sunDirection.x, sunDirection.y, sunDirection.z) || 1;
  const x = sunDirection.x / length;
  const y = sunDirection.y / length;
  const z = sunDirection.z / length;
  return {
    latitudeDeg: Math.asin(y) * RAD_TO_DEG,
    longitudeDeg: normalizeDegrees180(Math.atan2(-z, x) * RAD_TO_DEG),
  };
}

export function planetAngleAt(planetId, date = new Date()) {
  const config = PLANET_CONFIGS.find((planet) => planet.id === planetId);
  if (!config) throw new Error(`Unknown planet: ${planetId}`);
  return config.phase + (daysSinceJ2000(date) / config.orbitalPeriodDays) * Math.PI * 2;
}

export function moonAngleAt(date = new Date()) {
  const phase = ((MOON_BODY.orbit?.phaseDeg || 0) * DEG_TO_RAD);
  return phase + (daysSinceJ2000(date) / MOON_BODY.orbit.periodDays) * Math.PI * 2;
}

export function moonTidalLockRotationYAt(date = new Date()) {
  return Math.PI - moonAngleAt(date);
}

export function planetRotationAt(config, date = new Date()) {
  if (!config.rotationPeriodHours) return 0;
  return (daysSinceJ2000(date) * 24 / config.rotationPeriodHours) * Math.PI * 2;
}
