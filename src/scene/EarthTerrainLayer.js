import * as THREE from 'three';
import { feature } from 'topojson-client';

const EARTH_RADIUS = 1;
const TEXTURE_WIDTH = 2048;
const TEXTURE_HEIGHT = 1024;
const TOPOJSON_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json';
const DEG_TO_RAD = Math.PI / 180;
const COUNTRY_SURFACE_TINT_ALPHA = 0.96;
const OPAQUE_EARTH_SURFACE_OPACITY = 1;
const COUNTRY_BORDER_RENDER_ORDER = 30;
const TERRAIN_FEATURE_RENDER_ORDER = 12;
const ELEVATION_MAP_WIDTH = 1024;
const ELEVATION_MAP_HEIGHT = 512;
const TERRAIN_DISPLACEMENT_SCALE = 0.018;
const TERRAIN_DISPLACEMENT_BIAS = -0.006;
const TERRAIN_NORMAL_STRENGTH = 2.4;
const LAND_BASE_ROUGHNESS = 0.96;

const PHYSICAL_GLOBE_LAND_COLORS = {
  polar: { r: 232, g: 244, b: 247 },
  boreal: { r: 78, g: 123, b: 83 },
  temperate: { r: 106, g: 139, b: 86 },
  arid: { r: 196, g: 164, b: 98 },
  tropical: { r: 49, g: 126, b: 78 },
  highland: { r: 178, g: 164, b: 137 },
};

const PHYSICAL_GLOBE_FEATURE_STYLE = {
  mountain: { tubeScale: 0.00115, ridgeScale: 0.00042, opacity: 0.58, ridgeOpacity: 0.42 },
  river: { tubeScale: 0.00076, opacity: 0.64 },
  lake: { opacity: 0.46 },
  seaTextureOpacity: 0.18,
  boundaryOpacity: 0.30,
};

const MAJOR_TERRAIN_FEATURES = [
  { name: 'Himalaya', type: 'mountain', width: 5.8, color: 'rgba(236, 236, 221, 0.86)', ridgeColor: 'rgba(86, 81, 74, 0.72)', relief: 0.98, path: [[73, 35], [78, 32], [84, 29], [90, 28], [96, 29], [101, 31]] },
  { name: 'Andes', type: 'mountain', width: 5.2, color: 'rgba(218, 204, 178, 0.84)', ridgeColor: 'rgba(87, 74, 63, 0.72)', relief: 0.92, path: [[-77, 8], [-78, -4], [-76, -13], [-72, -24], [-70, -33], [-72, -44], [-70, -53]] },
  { name: 'Rocky Mountains', type: 'mountain', width: 4.6, color: 'rgba(214, 208, 188, 0.78)', ridgeColor: 'rgba(82, 81, 74, 0.66)', relief: 0.78, path: [[-124, 55], [-118, 48], [-112, 42], [-107, 36], [-105, 31]] },
  { name: 'Alps', type: 'mountain', width: 3.8, color: 'rgba(232, 232, 222, 0.82)', ridgeColor: 'rgba(83, 78, 68, 0.62)', relief: 0.72, path: [[5, 45], [8, 46], [11, 46.5], [15, 46.2]] },
  { name: 'Atlas Mountains', type: 'mountain', width: 3.8, color: 'rgba(203, 180, 137, 0.76)', ridgeColor: 'rgba(102, 81, 56, 0.66)', relief: 0.62, path: [[-10, 31], [-5, 33], [1, 35], [9, 35]] },
  { name: 'Great Dividing Range', type: 'mountain', width: 3.4, color: 'rgba(190, 181, 151, 0.70)', ridgeColor: 'rgba(78, 93, 71, 0.58)', relief: 0.54, path: [[146, -16], [148, -24], [150, -31], [146, -38]] },
  { name: 'Nile', type: 'river', width: 3.2, color: 'rgba(68, 182, 255, 0.90)', path: [[31, -2], [32, 7], [31, 15], [31, 23], [30, 30]] },
  { name: 'Amazon', type: 'river', width: 3.6, color: 'rgba(68, 203, 247, 0.92)', path: [[-74, -4], [-68, -5], [-61, -3], [-54, -2], [-49, -1]] },
  { name: 'Mississippi', type: 'river', width: 2.8, color: 'rgba(70, 184, 245, 0.86)', path: [[-95, 47], [-94, 41], [-91, 36], [-90, 31], [-89, 29]] },
  { name: 'Yangtze', type: 'river', width: 2.8, color: 'rgba(70, 190, 255, 0.88)', path: [[91, 33], [100, 31], [108, 30], [116, 31], [122, 31]] },
  { name: 'Great Lakes', type: 'lake', width: 1, color: 'rgba(42, 145, 225, 0.86)', center: [-84, 45], radiusLon: 8.5, radiusLat: 2.8, rotation: -0.2 },
  { name: 'Baikal', type: 'lake', width: 1, color: 'rgba(40, 137, 214, 0.88)', center: [108, 53], radiusLon: 2.0, radiusLat: 0.8, rotation: 0.8 },
  { name: 'Caspian Sea', type: 'lake', width: 1, color: 'rgba(28, 107, 182, 0.82)', center: [51, 42], radiusLon: 4.2, radiusLat: 7.0, rotation: -0.2 },
  { name: 'Lake Victoria', type: 'lake', width: 1, color: 'rgba(38, 138, 219, 0.84)', center: [33, -1], radiusLon: 2.2, radiusLat: 1.8, rotation: 0.1 },
  { name: 'Pacific Ocean', type: 'ocean-current', width: 2.4, color: 'rgba(145, 214, 236, 0.26)', path: [[135, 12], [165, 5], [-170, -8], [-145, -18], [-120, -12]] },
  { name: 'Atlantic Ocean', type: 'ocean-current', width: 2.2, color: 'rgba(145, 214, 236, 0.22)', path: [[-65, 18], [-45, 25], [-20, 38], [5, 46]] },
  { name: 'Indian Ocean', type: 'ocean-current', width: 2.0, color: 'rgba(145, 214, 236, 0.20)', path: [[42, -18], [65, -26], [92, -24], [112, -12]] },
];

export class EarthTerrainLayer {
  constructor({ radius = EARTH_RADIUS, renderer, registry }) {
    this.radius = radius;
    this.renderer = renderer;
    this.registry = registry;
    this.group = new THREE.Group();
    this.group.name = 'DetailedEarthGroup';
    this.boundaryGroup = new THREE.Group();
    this.boundaryGroup.name = 'CountryBoundaryLayer';
    this.boundaryGroup.renderOrder = COUNTRY_BORDER_RENDER_ORDER;
    this.majorTerrainGroup = new THREE.Group();
    this.majorTerrainGroup.name = 'MajorTerrainFeatureLayer';
    this.majorTerrainGroup.renderOrder = TERRAIN_FEATURE_RENDER_ORDER;
    this.loaded = false;

    this.textureCanvas = createCanvas(TEXTURE_WIDTH, TEXTURE_HEIGHT);
    this.bumpCanvas = createCanvas(ELEVATION_MAP_WIDTH, ELEVATION_MAP_HEIGHT);
    this.displacementCanvas = createCanvas(ELEVATION_MAP_WIDTH, ELEVATION_MAP_HEIGHT);
    this.normalCanvas = createCanvas(ELEVATION_MAP_WIDTH, ELEVATION_MAP_HEIGHT);
    this.roughnessCanvas = createCanvas(ELEVATION_MAP_WIDTH, ELEVATION_MAP_HEIGHT);
    this.elevationRaster = new Float32Array(ELEVATION_MAP_WIDTH * ELEVATION_MAP_HEIGHT);
    this.earthTexture = new THREE.CanvasTexture(this.textureCanvas);
    this.earthTexture.colorSpace = THREE.SRGBColorSpace;
    this.earthTexture.anisotropy = renderer?.capabilities?.getMaxAnisotropy?.() || 1;
    this.bumpTexture = new THREE.CanvasTexture(this.bumpCanvas);
    this.bumpTexture.colorSpace = THREE.NoColorSpace;
    this.displacementTexture = new THREE.CanvasTexture(this.displacementCanvas);
    this.displacementTexture.colorSpace = THREE.NoColorSpace;
    this.normalTexture = new THREE.CanvasTexture(this.normalCanvas);
    this.normalTexture.colorSpace = THREE.NoColorSpace;
    this.roughnessTexture = new THREE.CanvasTexture(this.roughnessCanvas);
    this.roughnessTexture.colorSpace = THREE.NoColorSpace;

    this.drawProceduralBase();
    this.drawMajorGeographyOnTexture();
    this.createMeshes();
    this.addMajorTerrainFeatureLayer();
    this.loadPoliticalData();
  }

  createMeshes() {
    const earthGeometry = new THREE.SphereGeometry(this.radius, 192, 96);
    this.earthMesh = new THREE.Mesh(
      earthGeometry,
      new THREE.MeshStandardMaterial({
        map: this.earthTexture,
        bumpMap: this.bumpTexture,
        bumpScale: 0.012,
        displacementMap: this.displacementTexture,
        displacementScale: TERRAIN_DISPLACEMENT_SCALE,
        displacementBias: TERRAIN_DISPLACEMENT_BIAS,
        normalMap: this.normalTexture,
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughnessMap: this.roughnessTexture,
        roughness: LAND_BASE_ROUGHNESS,
        metalness: 0,
        emissive: 0x021329,
        emissiveIntensity: 0.06,
        transparent: false,
        opacity: OPAQUE_EARTH_SURFACE_OPACITY,
      })
    );
    this.earthMesh.name = 'EarthHighResolutionProceduralTerrain';
    this.group.add(this.earthMesh);

    const oceanGloss = new THREE.Mesh(
      new THREE.SphereGeometry(this.radius * 1.0015, 160, 80),
      new THREE.MeshPhongMaterial({
        color: 0x1f65a7,
        specular: 0x6eb8ff,
        shininess: 12,
        transparent: true,
        opacity: 0.03,
        depthWrite: false,
      })
    );
    oceanGloss.name = 'OceanSpecularSheen';
    this.group.add(oceanGloss);

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(this.radius * 1.038, 128, 64),
      new THREE.MeshBasicMaterial({
        color: 0x7bd3ff,
        transparent: true,
        opacity: 0.045,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.BackSide,
      })
    );
    atmosphere.name = 'EarthAtmosphereRimOnly';
    this.group.add(atmosphere);

    this.boundaryGroup.add(this.majorTerrainGroup);
    this.group.add(this.boundaryGroup);
  }

  async loadPoliticalData() {
    try {
      const response = await fetch(TOPOJSON_URL, { cache: 'force-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const topology = await response.json();
      const countries = feature(topology, topology.objects.countries);
      this.drawCountriesOnTexture(countries.features);
      this.addBoundaryLines(countries.features);
      this.loaded = true;
      this.group.userData.terrainStatus = 'loaded-natural-earth-countries-110m + major-mountains-rivers-lakes';
    } catch (error) {
      console.warn('Natural Earth country boundary load failed; using procedural fallback.', error);
      this.addFallbackLatLonGuides();
      this.group.userData.terrainStatus = `fallback: ${error.message}; major-mountains-rivers-lakes active`;
    }
  }

  drawProceduralBase() {
    const ctx = this.textureCanvas.getContext('2d');
    const bump = this.bumpCanvas.getContext('2d');
    const displacement = this.displacementCanvas.getContext('2d');
    const roughness = this.roughnessCanvas.getContext('2d');
    const image = ctx.createImageData(TEXTURE_WIDTH, TEXTURE_HEIGHT);
    const bumpImage = bump.createImageData(this.bumpCanvas.width, this.bumpCanvas.height);
    const displacementImage = displacement.createImageData(this.displacementCanvas.width, this.displacementCanvas.height);
    const roughnessImage = roughness.createImageData(this.roughnessCanvas.width, this.roughnessCanvas.height);

    this.drawPhysicalOceanBase(image);
    this.elevationRaster = buildElevationRaster(this.bumpCanvas.width, this.bumpCanvas.height);

    for (let y = 0; y < this.bumpCanvas.height; y += 1) {
      for (let x = 0; x < this.bumpCanvas.width; x += 1) {
        const elevation01 = this.elevationRaster[y * this.bumpCanvas.width + x];
        const mountainMask = smoothstep(0.56, 0.92, elevation01);
        const waterMask = smoothstep(0.36, 0.16, elevation01);
        const bumpValue = Math.round(48 + elevation01 * 182);
        const displacementValue = Math.round(34 + elevation01 * 210);
        const roughnessValue = Math.round(190 + mountainMask * 48 + waterMask * 30);
        const i = (y * this.bumpCanvas.width + x) * 4;
        bumpImage.data[i] = bumpValue;
        bumpImage.data[i + 1] = bumpValue;
        bumpImage.data[i + 2] = bumpValue;
        bumpImage.data[i + 3] = 255;
        displacementImage.data[i] = displacementValue;
        displacementImage.data[i + 1] = displacementValue;
        displacementImage.data[i + 2] = displacementValue;
        displacementImage.data[i + 3] = 255;
        roughnessImage.data[i] = roughnessValue;
        roughnessImage.data[i + 1] = roughnessValue;
        roughnessImage.data[i + 2] = roughnessValue;
        roughnessImage.data[i + 3] = 255;
      }
    }

    ctx.putImageData(image, 0, 0);
    bump.putImageData(bumpImage, 0, 0);
    displacement.putImageData(displacementImage, 0, 0);
    roughness.putImageData(roughnessImage, 0, 0);
    writeNormalMapFromElevation(this.normalCanvas, this.elevationRaster, this.bumpCanvas.width, this.bumpCanvas.height);
    this.earthTexture.needsUpdate = true;
    this.bumpTexture.needsUpdate = true;
    this.displacementTexture.needsUpdate = true;
    this.normalTexture.needsUpdate = true;
    this.roughnessTexture.needsUpdate = true;
  }

  drawMajorGeographyOnTexture() {
    const ctx = this.textureCanvas.getContext('2d');
    const bump = this.bumpCanvas.getContext('2d');

    ctx.save();
    bump.save();
    MAJOR_TERRAIN_FEATURES.forEach((featureItem) => {
      if (featureItem.type === 'mountain') {
        const mountainStyle = physicalFeatureColor(featureItem, 'mountain');
        drawFeaturePathOnCanvas(ctx, featureItem.path, TEXTURE_WIDTH, TEXTURE_HEIGHT, {
          strokeStyle: mountainStyle.fill,
          lineWidth: Math.max(2.4, featureItem.width * 0.72),
          shadowColor: 'rgba(25, 45, 28, 0.18)',
          shadowBlur: 2,
        });
        drawFeaturePathOnCanvas(ctx, featureItem.path, TEXTURE_WIDTH, TEXTURE_HEIGHT, {
          strokeStyle: mountainStyle.ridge,
          lineWidth: Math.max(0.8, featureItem.width * 0.18),
        });
        drawFeaturePathOnCanvas(bump, featureItem.path, this.bumpCanvas.width, this.bumpCanvas.height, {
          strokeStyle: `rgba(${Math.round(180 + featureItem.relief * 58)}, ${Math.round(180 + featureItem.relief * 58)}, ${Math.round(180 + featureItem.relief * 58)}, 0.95)`,
          lineWidth: Math.max(2.4, featureItem.width * 0.7),
        });
      } else if (featureItem.type === 'river') {
        drawFeaturePathOnCanvas(ctx, featureItem.path, TEXTURE_WIDTH, TEXTURE_HEIGHT, {
          strokeStyle: 'rgba(8, 48, 78, 0.22)',
          lineWidth: featureItem.width + 0.8,
        });
        drawFeaturePathOnCanvas(ctx, featureItem.path, TEXTURE_WIDTH, TEXTURE_HEIGHT, {
          strokeStyle: physicalFeatureColor(featureItem, 'river').fill,
          lineWidth: Math.max(1.4, featureItem.width * 0.64),
        });
        drawFeaturePathOnCanvas(bump, featureItem.path, this.bumpCanvas.width, this.bumpCanvas.height, {
          strokeStyle: 'rgba(45, 45, 45, 0.55)',
          lineWidth: featureItem.width * 0.56,
        });
      } else if (featureItem.type === 'lake') {
        drawFeatureEllipse(ctx, featureItem, TEXTURE_WIDTH, TEXTURE_HEIGHT, physicalFeatureColor(featureItem, 'lake').fill);
        drawFeatureEllipse(bump, featureItem, this.bumpCanvas.width, this.bumpCanvas.height, 'rgba(42, 42, 42, 0.54)');
      } else if (featureItem.type === 'ocean-current') {
        drawFeaturePathOnCanvas(ctx, featureItem.path, TEXTURE_WIDTH, TEXTURE_HEIGHT, {
          strokeStyle: featureItem.color,
          lineWidth: featureItem.width,
        });
      }
    });
    bump.restore();
    ctx.restore();
    this.earthTexture.needsUpdate = true;
    this.bumpTexture.needsUpdate = true;
  }

  drawCountriesOnTexture(countries) {
    const ctx = this.textureCanvas.getContext('2d');
    ctx.save();
    ctx.globalAlpha = COUNTRY_SURFACE_TINT_ALPHA;
    ctx.lineWidth = 0.28;
    ctx.strokeStyle = 'rgba(244, 232, 190, 0.20)';

    countries.forEach((country, index) => {
      ctx.fillStyle = deriveCountryFillStyle(country, index);
      drawGeoJsonGeometry(ctx, country.geometry, (lon, lat) => lonLatToCanvas(lon, lat, TEXTURE_WIDTH, TEXTURE_HEIGHT));
      ctx.fill('evenodd');
      ctx.stroke();
    });

    ctx.restore();
    this.drawPolarCaps();
    this.drawPhysicalGlobeLegendCues();
    // Repaint mountains/rivers/lakes over the opaque Natural Earth landmask so they remain visible.
    this.drawMajorGeographyOnTexture();
    this.earthTexture.needsUpdate = true;
  }

  drawPhysicalOceanBase(image) {
    for (let y = 0; y < TEXTURE_HEIGHT; y += 1) {
      const lat = 90 - (y / (TEXTURE_HEIGHT - 1)) * 180;
      for (let x = 0; x < TEXTURE_WIDTH; x += 1) {
        const lon = (x / (TEXTURE_WIDTH - 1)) * 360 - 180;
        const elevation = continentalNoise(lon, lat);
        const oceanDepth = clamp((-elevation + 0.1) * 1.5, 0, 1);
        const currentBand = 0.5 + 0.5 * Math.sin((lon * 1.8 + lat * 2.7) * DEG_TO_RAD);
        const color = mixRgb(
          { r: 17, g: 97, b: 166 },
          { r: 5, g: 34, b: 96 },
          clamp(oceanDepth * 0.78 + currentBand * 0.10, 0, 1)
        );
        const i = (y * TEXTURE_WIDTH + x) * 4;
        image.data[i] = color.r;
        image.data[i + 1] = color.g;
        image.data[i + 2] = color.b;
        image.data[i + 3] = 255;
      }
    }
  }

  drawPolarCaps() {
    const ctx = this.textureCanvas.getContext('2d');
    ctx.save();
    ctx.globalAlpha = 0.90;
    ctx.fillStyle = 'rgba(238, 248, 255, 0.92)';
    ctx.fillRect(0, 0, TEXTURE_WIDTH, Math.round(TEXTURE_HEIGHT * 0.105));
    ctx.fillRect(0, Math.round(TEXTURE_HEIGHT * 0.91), TEXTURE_WIDTH, Math.round(TEXTURE_HEIGHT * 0.09));
    ctx.restore();
  }

  drawPhysicalGlobeLegendCues() {
    const ctx = this.textureCanvas.getContext('2d');
    ctx.save();
    // Subtle latitude tint bands mimic printed physical globes without turning countries into a patchwork map.
    const bands = [
      { y: 0.19, h: 0.07, color: 'rgba(235, 232, 190, 0.10)' },
      { y: 0.40, h: 0.09, color: 'rgba(102, 152, 86, 0.08)' },
      { y: 0.50, h: 0.08, color: 'rgba(214, 176, 103, 0.09)' },
      { y: 0.61, h: 0.09, color: 'rgba(95, 145, 87, 0.08)' },
      { y: 0.78, h: 0.08, color: 'rgba(236, 232, 190, 0.09)' },
    ];
    bands.forEach((band) => {
      const gradient = ctx.createLinearGradient(0, TEXTURE_HEIGHT * (band.y - band.h), 0, TEXTURE_HEIGHT * (band.y + band.h));
      gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
      gradient.addColorStop(0.5, band.color);
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, TEXTURE_HEIGHT * (band.y - band.h), TEXTURE_WIDTH, TEXTURE_HEIGHT * band.h * 2);
    });
    ctx.restore();
  }

  addBoundaryLines(countries) {
    this.boundaryGroup.clear();
    const borderMaterial = new THREE.LineBasicMaterial({
      color: 0xf8f2c4,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    borderMaterial.depthTest = true;
    borderMaterial.polygonOffset = true;
    borderMaterial.polygonOffsetFactor = -1;
    borderMaterial.polygonOffsetUnits = -1;
    const borderGeometry = countryBoundaryGeometry(countries, terrainSurfaceTopRadius(this.radius));
    const bordersMesh = new THREE.LineSegments(borderGeometry, borderMaterial);
    bordersMesh.name = 'CompleteCountryBoundaryRings110m';
    bordersMesh.renderOrder = COUNTRY_BORDER_RENDER_ORDER;
    this.boundaryGroup.add(bordersMesh);
    this.boundaryGroup.add(this.majorTerrainGroup);

    if (this.registry) {
      this.registry.addEarthLayer({
        id: 'country-boundaries',
        name: 'Natural Earth country borders',
        object3D: this.boundaryGroup,
        metadata: { source: TOPOJSON_URL, lod: 'visible in earth near-field' },
      });
      this.registry.addEarthLayer({
        id: 'major-terrain-features',
        name: '实体地球仪风格主要山河湖海地形',
        object3D: this.majorTerrainGroup,
        metadata: {
          source: 'procedural named feature overlay',
          features: MAJOR_TERRAIN_FEATURES.map((item) => item.name),
          lod: 'visible in earth near-field',
        },
      });
    }
  }

  addMajorTerrainFeatureLayer() {
    this.majorTerrainGroup.clear();
    this.majorTerrainGroup.userData.rendering = 'texture-and-elevation-only';
  }

  addFallbackLatLonGuides() {
    this.boundaryGroup.clear();
    this.boundaryGroup.add(this.majorTerrainGroup);
  }

  update(camera, controls, delta) {
    const distance = camera.position.distanceTo(controls.target);
    const nearField = distance < 18;
    this.boundaryGroup.visible = nearField;
    this.majorTerrainGroup.visible = nearField;
    this.boundaryGroup.children.forEach((child) => {
      if (child.material) child.material.opacity = nearField ? (child.name.includes('Boundary') ? 0.78 : 0.18) : 0.035;
    });
    this.majorTerrainGroup.children.forEach((featureChild) => {
      if (featureChild.material) featureChild.material.opacity = terrainFeatureOpacity(featureChild.name, nearField);
      featureChild.renderOrder = TERRAIN_FEATURE_RENDER_ORDER;
    });
  }
}

function buildElevationRaster(width, height) {
  const raster = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const lat = 90 - (y / (height - 1)) * 180;
    for (let x = 0; x < width; x += 1) {
      const lon = (x / (width - 1)) * 360 - 180;
      const continental = continentalNoise(lon, lat);
      const land = smoothstep(-0.10, 0.24, continental);
      const mountain = Math.pow(Math.max(0, continental - 0.32), 1.35) * 0.72;
      const polarIce = Math.max(0, (Math.abs(lat) - 66) / 22) * 0.16;
      const namedRelief = sampleMajorFeatureRelief(lon, lat);
      const value = clamp(0.18 + land * 0.33 + mountain + polarIce + namedRelief, 0, 1);
      raster[y * width + x] = value;
    }
  }
  return raster;
}

function sampleMajorFeatureRelief(lon, lat) {
  let relief = 0;
  MAJOR_TERRAIN_FEATURES.forEach((featureItem) => {
    if (featureItem.type === 'mountain') {
      relief = Math.max(relief, samplePathInfluence(lon, lat, featureItem.path, featureItem.width * 0.72) * (0.28 + featureItem.relief * 0.42));
    } else if (featureItem.type === 'river') {
      relief = Math.min(relief, -samplePathInfluence(lon, lat, featureItem.path, featureItem.width * 0.42) * 0.16);
    } else if (featureItem.type === 'lake') {
      relief = Math.min(relief, -sampleEllipseInfluence(lon, lat, featureItem) * 0.20);
    }
  });
  return relief;
}

function samplePathInfluence(lon, lat, path, widthDeg) {
  let best = 0;
  for (let index = 1; index < path.length; index += 1) {
    const [ax, ay] = path[index - 1];
    const [bx, by] = path[index];
    const distance = distanceToSegmentDegrees(lon, lat, ax, ay, bx, by);
    best = Math.max(best, 1 - smoothstep(widthDeg * 0.28, widthDeg, distance));
  }
  return best;
}

function sampleEllipseInfluence(lon, lat, featureItem) {
  const dx = (lon - featureItem.center[0]) / Math.max(0.001, featureItem.radiusLon);
  const dy = (lat - featureItem.center[1]) / Math.max(0.001, featureItem.radiusLat);
  const distance = Math.sqrt(dx * dx + dy * dy);
  return 1 - smoothstep(0.82, 1.24, distance);
}

function distanceToSegmentDegrees(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lengthSq = vx * vx + vy * vy;
  const t = lengthSq > 0 ? clamp((wx * vx + wy * vy) / lengthSq, 0, 1) : 0;
  const qx = ax + vx * t;
  const qy = ay + vy * t;
  const lonScale = Math.max(0.25, Math.cos(py * DEG_TO_RAD));
  return Math.hypot((px - qx) * lonScale, py - qy);
}

function writeNormalMapFromElevation(canvas, raster, width, height) {
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const left = raster[y * width + ((x - 1 + width) % width)];
      const right = raster[y * width + ((x + 1) % width)];
      const up = raster[Math.max(0, y - 1) * width + x];
      const down = raster[Math.min(height - 1, y + 1) * width + x];
      const nx = (left - right) * TERRAIN_NORMAL_STRENGTH;
      const ny = (up - down) * TERRAIN_NORMAL_STRENGTH;
      const nz = 1;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const i = (y * width + x) * 4;
      image.data[i] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      image.data[i + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      image.data[i + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function drawGeoJsonGeometry(ctx, geometry, project) {
  if (!geometry) return;
  if (geometry.type === 'Polygon') drawPolygon(ctx, geometry.coordinates, project);
  if (geometry.type === 'MultiPolygon') geometry.coordinates.forEach((polygon) => drawPolygon(ctx, polygon, project));
}

function drawPolygon(ctx, rings, project) {
  rings.forEach((ring) => {
    if (!ring.length) return;
    ctx.beginPath();
    ring.forEach(([lon, lat], index) => {
      const [x, y] = project(lon, lat);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  });
}

function drawFeaturePathOnCanvas(ctx, path, width, height, style) {
  ctx.save();
  Object.assign(ctx, style);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  path.forEach(([lon, lat], index) => {
    const [x, y] = lonLatToCanvas(lon, lat, width, height);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawFeatureEllipse(ctx, featureItem, width, height, fillStyle) {
  const [x, y] = lonLatToCanvas(featureItem.center[0], featureItem.center[1], width, height);
  const radiusX = Math.max(2, (featureItem.radiusLon / 360) * width);
  const radiusY = Math.max(2, (featureItem.radiusLat / 180) * height);
  ctx.save();
  ctx.fillStyle = fillStyle;
  ctx.strokeStyle = 'rgba(202, 240, 255, 0.46)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, featureItem.rotation || 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function lonLatToCanvas(lon, lat, width, height) {
  return [((lon + 180) / 360) * width, ((90 - lat) / 180) * height];
}

function countryBoundaryGeometry(countries, radius) {
  const vertices = [];
  countries.forEach((country) => {
    collectPolygonRings(country.geometry).forEach((ring) => appendClosedRingSegments(vertices, ring, radius));
  });
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
}

function collectPolygonRings(geometry) {
  if (!geometry) return [];
  if (geometry.type === 'Polygon') return geometry.coordinates;
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.flat();
  return [];
}

function appendClosedRingSegments(vertices, ring, radius) {
  const cleaned = normalizeRing(ring);
  if (cleaned.length < 2) return;
  for (let i = 1; i < cleaned.length; i += 1) {
    const prev = cleaned[i - 1];
    const current = cleaned[i];
    if (!isReasonableBoundarySegment(prev, current)) continue;
    vertices.push(...lonLatToVector3(prev[0], prev[1], radius).toArray());
    vertices.push(...lonLatToVector3(current[0], current[1], radius).toArray());
  }
}

function normalizeRing(ring) {
  if (!Array.isArray(ring)) return [];
  return ring
    .filter(([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat))
    .map(([lon, lat]) => [normalizeLongitude(lon), clamp(lat, -90, 90)]);
}

function normalizeLongitude(lon) {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function isReasonableBoundarySegment(prev, current) {
  const lonDelta = Math.abs(current[0] - prev[0]);
  const latDelta = Math.abs(current[1] - prev[1]);
  return lonDelta <= 180 && latDelta <= 60;
}

function tubeGeometry(path, radius, tubeRadius) {
  const curve = new THREE.CatmullRomCurve3(path.map(([lon, lat]) => lonLatToVector3(lon, lat, radius)), false, 'centripetal');
  return new THREE.TubeGeometry(curve, Math.max(24, path.length * 12), tubeRadius, 8, false);
}

function buildGraticuleGeometry(radius, step = 30) {
  const vertices = [];
  for (let lat = -60; lat <= 60; lat += step) {
    for (let lon = -180; lon < 180; lon += 3) {
      vertices.push(...lonLatToVector3(lon, lat, radius).toArray());
      vertices.push(...lonLatToVector3(lon + 3, lat, radius).toArray());
    }
  }
  for (let lon = -180; lon < 180; lon += step) {
    for (let lat = -84; lat < 84; lat += 3) {
      vertices.push(...lonLatToVector3(lon, lat, radius).toArray());
      vertices.push(...lonLatToVector3(lon, lat + 3, radius).toArray());
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
}

function lonLatToVector3(lon, lat, radius) {
  const phi = (90 - lat) * DEG_TO_RAD;
  const theta = (lon + 180) * DEG_TO_RAD;
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function terrainFeatureOpacity(name, nearField = true) {
  if (!nearField) return name.includes('Mountain') ? 0.025 : 0.018;
  if (name.includes('Mountain3DRelief')) return PHYSICAL_GLOBE_FEATURE_STYLE.mountain.opacity;
  if (name.includes('MountainRidge')) return PHYSICAL_GLOBE_FEATURE_STYLE.mountain.ridgeOpacity;
  if (name.includes('River')) return PHYSICAL_GLOBE_FEATURE_STYLE.river.opacity;
  if (name.includes('OceanCurrent')) return PHYSICAL_GLOBE_FEATURE_STYLE.seaTextureOpacity;
  return 0.42;
}

function deriveCountryFillStyle(country) {
  const bounds = geometryBounds(country.geometry);
  const centerLat = (bounds.minLat + bounds.maxLat) / 2;
  const centerLon = (bounds.minLon + bounds.maxLon) / 2;
  const biomeElevation = continentalNoise(centerLon, centerLat);
  let base = PHYSICAL_GLOBE_LAND_COLORS.temperate;
  if (Math.abs(centerLat) > 64) base = PHYSICAL_GLOBE_LAND_COLORS.polar;
  else if (Math.abs(centerLat) > 46) base = PHYSICAL_GLOBE_LAND_COLORS.boreal;
  else if (Math.abs(centerLat) < 18) base = PHYSICAL_GLOBE_LAND_COLORS.tropical;
  else if (Math.abs(Math.abs(centerLat) - 25) < 9) base = PHYSICAL_GLOBE_LAND_COLORS.arid;
  if (biomeElevation > 0.54) base = mixRgb(base, PHYSICAL_GLOBE_LAND_COLORS.highland, 0.52);
  return `rgb(${clamp(Math.round(base.r), 0, 255)}, ${clamp(Math.round(base.g), 0, 255)}, ${clamp(Math.round(base.b), 0, 255)})`;
}

function geometryBounds(geometry) {
  const bounds = { minLon: 180, maxLon: -180, minLat: 90, maxLat: -90 };
  visitCoordinates(geometry?.coordinates || [], ([lon, lat]) => {
    bounds.minLon = Math.min(bounds.minLon, lon);
    bounds.maxLon = Math.max(bounds.maxLon, lon);
    bounds.minLat = Math.min(bounds.minLat, lat);
    bounds.maxLat = Math.max(bounds.maxLat, lat);
  });
  if (bounds.minLon === 180) return { minLon: 0, maxLon: 0, minLat: 0, maxLat: 0 };
  return bounds;
}

function visitCoordinates(value, visitor) {
  if (!Array.isArray(value)) return;
  if (typeof value[0] === 'number' && typeof value[1] === 'number') {
    visitor(value);
    return;
  }
  value.forEach((child) => visitCoordinates(child, visitor));
}

function physicalFeatureColor(featureItem, kind) {
  if (kind === 'mountain') {
    return {
      fill: `rgba(210, 202, 172, ${0.44 + featureItem.relief * 0.12})`,
      ridge: `rgba(96, 88, 72, ${0.34 + featureItem.relief * 0.08})`,
    };
  }
  if (kind === 'river') return { fill: 'rgba(82, 171, 215, 0.56)' };
  if (kind === 'lake') return { fill: 'rgba(39, 133, 198, 0.58)' };
  return { fill: featureItem.color };
}

function terrainColor(elevation, ice, desert, mountain) {
  if (ice > 0.55) return mixRgb({ r: 230, g: 244, b: 250 }, { r: 255, g: 255, b: 255 }, ice);
  if (elevation < -0.08) {
    const deep = clamp((-elevation - 0.08) * 1.8, 0, 1);
    return mixRgb({ r: 20, g: 83, b: 145 }, { r: 3, g: 25, b: 70 }, deep);
  }
  if (desert > 0.2) return mixRgb({ r: 157, g: 129, b: 74 }, { r: 220, g: 178, b: 101 }, clamp(desert, 0, 1));
  if (mountain > 0.06) return mixRgb({ r: 91, g: 96, b: 88 }, { r: 240, g: 242, b: 236 }, clamp(mountain * 2.2, 0, 1));
  const forest = clamp(elevation + 0.25, 0, 1);
  return mixRgb({ r: 67, g: 118, b: 82 }, { r: 151, g: 143, b: 85 }, forest * 0.55);
}

function continentalNoise(lon, lat) {
  const x = lon * DEG_TO_RAD;
  const y = lat * DEG_TO_RAD;
  const large = Math.sin(x * 1.45 + Math.cos(y * 2.1)) * 0.31 + Math.cos(x * 2.15 - y * 1.3) * 0.23;
  const medium = Math.sin(x * 3.2 + y * 1.8) * 0.08 + Math.cos(x * 2.7 - y * 3.6) * 0.07;
  const polarShelf = Math.max(0, (Math.abs(lat) - 60) / 35) * 0.18;
  return large + medium + polarShelf - 0.04;
}

function terrainSurfaceTopRadius(radius) {
  return radius * (1 + TERRAIN_DISPLACEMENT_SCALE + TERRAIN_DISPLACEMENT_BIAS);
}

function smoothstep(edge0, edge1, value) {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function mixRgb(a, b, amount) {
  const t = clamp(amount, 0, 1);
  return {
    r: Math.round(a.r + (b.r - a.r) * t),
    g: Math.round(a.g + (b.g - a.g) * t),
    b: Math.round(a.b + (b.b - a.b) * t),
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
