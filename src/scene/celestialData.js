export const EARTH_RADIUS_KM = 6371;

export const SCALE_PRESETS = {
  visualization: {
    id: 'visualization',
    label: '可视化增强比例',
    description: '压缩轨道距离并放大行星半径，方便缩小查看整体太阳系。',
    radiusExponent: 0.45,
    planetRadiusMultiplier: 0.32,
    minPlanetRadius: 0.14,
    sunRadius: 4.2,
    orbitMultiplier: 13.5,
    orbitExponent: 0.62,
    orbitOffset: 0,
  },
  realistic: {
    id: 'realistic',
    label: '近真实折中比例',
    description: '更接近真实大小/距离差异，但仍使用对数压缩以保持可浏览。',
    radiusExponent: 0.72,
    planetRadiusMultiplier: 0.11,
    minPlanetRadius: 0.055,
    sunRadius: 7.5,
    orbitMultiplier: 50,
    orbitExponent: 1,
    orbitOffset: 0,
    orbitLogarithmic: true,
  },
};

export const SOLAR_SYSTEM_BODIES = [
  {
    id: 'sun',
    name: '太阳',
    englishName: 'Sun',
    radiusKm: 696340,
    radiusEarth: 109.27,
    orbit: { semiMajorAxisAu: 0, eccentricity: 0, inclinationDeg: 0, periodDays: 0, phaseDeg: 0 },
    color: '#ffd166',
    emissive: '#ff9f1c',
    texture: null,
    label: { text: '太阳', priority: 1, color: '#fff0b3' },
  },
  {
    id: 'mercury',
    name: '水星',
    englishName: 'Mercury',
    radiusKm: 2439.7,
    radiusEarth: 0.383,
    orbit: { semiMajorAxisAu: 0.387, eccentricity: 0.2056, inclinationDeg: 7.0, periodDays: 88, phaseDeg: 25 },
    color: '#a7a19a',
    texture: null,
    label: { text: '水星', priority: 5, color: '#9fd8ff' },
  },
  {
    id: 'venus',
    name: '金星',
    englishName: 'Venus',
    radiusKm: 6051.8,
    radiusEarth: 0.949,
    orbit: { semiMajorAxisAu: 0.723, eccentricity: 0.0068, inclinationDeg: 3.39, periodDays: 224.7, phaseDeg: 78 },
    color: '#d9b06f',
    texture: null,
    label: { text: '金星', priority: 4, color: '#ffdca3' },
  },
  {
    id: 'earth',
    name: '地球',
    englishName: 'Earth',
    radiusKm: 6371,
    radiusEarth: 1,
    orbit: { semiMajorAxisAu: 1, eccentricity: 0.0167, inclinationDeg: 0, periodDays: 365.25, phaseDeg: 135 },
    color: '#2d77ff',
    texture: null,
    label: { text: '地球', priority: 2, color: '#9fd8ff' },
  },
  {
    id: 'mars',
    name: '火星',
    englishName: 'Mars',
    radiusKm: 3389.5,
    radiusEarth: 0.532,
    orbit: { semiMajorAxisAu: 1.524, eccentricity: 0.0934, inclinationDeg: 1.85, periodDays: 687, phaseDeg: 205 },
    color: '#c9653f',
    texture: null,
    label: { text: '火星', priority: 4, color: '#ffb199' },
  },
  {
    id: 'jupiter',
    name: '木星',
    englishName: 'Jupiter',
    radiusKm: 69911,
    radiusEarth: 10.97,
    orbit: { semiMajorAxisAu: 5.203, eccentricity: 0.0489, inclinationDeg: 1.3, periodDays: 4332.6, phaseDeg: 300 },
    color: '#d8b892',
    texture: null,
    label: { text: '木星', priority: 2, color: '#ffe0b5' },
  },
  {
    id: 'saturn',
    name: '土星',
    englishName: 'Saturn',
    radiusKm: 58232,
    radiusEarth: 9.14,
    orbit: { semiMajorAxisAu: 9.537, eccentricity: 0.0565, inclinationDeg: 2.49, periodDays: 10759, phaseDeg: 20 },
    color: '#d6c18d',
    texture: null,
    rings: { innerRadius: 1.22, outerRadius: 2.08, color: '#d8c795', opacity: 0.48 },
    label: { text: '土星', priority: 2, color: '#f3e3ad' },
  },
  {
    id: 'uranus',
    name: '天王星',
    englishName: 'Uranus',
    radiusKm: 25362,
    radiusEarth: 3.98,
    orbit: { semiMajorAxisAu: 19.191, eccentricity: 0.0472, inclinationDeg: 0.77, periodDays: 30687, phaseDeg: 255 },
    color: '#8ed8e8',
    texture: null,
    label: { text: '天王星', priority: 3, color: '#bff6ff' },
  },
  {
    id: 'neptune',
    name: '海王星',
    englishName: 'Neptune',
    radiusKm: 24622,
    radiusEarth: 3.86,
    orbit: { semiMajorAxisAu: 30.07, eccentricity: 0.0086, inclinationDeg: 1.77, periodDays: 60190, phaseDeg: 318 },
    color: '#4169e1',
    texture: null,
    label: { text: '海王星', priority: 3, color: '#9bb8ff' },
  },
];

export const MOON_BODY = {
  id: 'moon',
  parentId: 'earth',
  name: '月球',
  englishName: 'Moon',
  radiusKm: 1737.4,
  radiusEarth: 1737.4 / EARTH_RADIUS_KM,
  orbit: {
    radiusKm: 384400,
    radiusEarth: 384400 / EARTH_RADIUS_KM,
    semiMajorAxisAu: 0.0025696,
    eccentricity: 0.0549,
    inclinationDeg: 5.145,
    periodDays: 27.321661,
    phaseDeg: 218,
  },
  color: '#cfd3da',
  label: { text: '月球', priority: 3, color: '#f2f4ff' },
};

export function resolveScalePreset(presetOrId = 'visualization') {
  if (typeof presetOrId === 'string') return SCALE_PRESETS[presetOrId] || SCALE_PRESETS.visualization;
  return presetOrId || SCALE_PRESETS.visualization;
}

export function calculateScaledRadius(body, presetOrId = 'visualization') {
  const preset = resolveScalePreset(presetOrId);
  if (body.id === 'sun') return preset.sunRadius;
  const scaled = Math.pow(body.radiusEarth || body.radiusKm / EARTH_RADIUS_KM, preset.radiusExponent) * preset.planetRadiusMultiplier;
  return Math.max(preset.minPlanetRadius, scaled);
}

export function calculateOrbitDistance(body, presetOrId = 'visualization') {
  const preset = resolveScalePreset(presetOrId);
  const au = body.orbit?.semiMajorAxisAu || 0;
  if (au === 0) return 0;
  if (preset.orbitLogarithmic) return Math.log1p(au) * preset.orbitMultiplier + (preset.orbitOffset || 0);
  return Math.pow(au, preset.orbitExponent) * preset.orbitMultiplier + (preset.orbitOffset || 0);
}

export function calculateOrbitPosition(body, presetOrId = 'visualization') {
  const distance = calculateOrbitDistance(body, presetOrId);
  const phase = ((body.orbit?.phaseDeg || 0) * Math.PI) / 180;
  const inclination = ((body.orbit?.inclinationDeg || 0) * Math.PI) / 180;
  return {
    x: Math.cos(phase) * distance,
    y: Math.sin(phase) * Math.sin(inclination) * distance,
    z: Math.sin(phase) * Math.cos(inclination) * distance,
  };
}

export function computeAdaptiveLabelStyle({
  cameraDistance,
  bodyDistance,
  overlapRank = 0,
  backgroundLuminance = 0.05,
}) {
  const distance = Math.max(1, Math.min(cameraDistance || bodyDistance || 1, 420));
  const closeness = 1 - Math.min(1, Math.log10(distance + 1) / Math.log10(421));
  const overlapPenalty = Math.min(0.45, overlapRank * 0.13);
  const fontSizePx = Math.round(Math.max(18, Math.min(24, 20 - overlapRank * 0.4)));
  const opacity = Math.max(0.62, Math.min(1, 0.98 - overlapPenalty - Math.max(0, (bodyDistance - 260) / 900)));
  const color = backgroundLuminance > 0.62 ? '#08111f' : '#eef8ff';
  const textShadow = backgroundLuminance > 0.62 ? '0 1px 5px rgba(255,255,255,0.55)' : '0 1px 9px rgba(0,0,0,0.92)';
  const yOffsetPx = Math.round(14 + overlapRank * 13 + (1 - closeness) * 8);

  return { fontSizePx, opacity, color, textShadow, yOffsetPx };
}
