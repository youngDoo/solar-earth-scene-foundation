import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const terrainSource = readFileSync(new URL('../src/scene/EarthTerrainLayer.js', import.meta.url), 'utf8');

test('Earth terrain layer includes recognizable named mountains, rivers, and lakes for rough 3D map relief', () => {
  assert.match(terrainSource, /MAJOR_TERRAIN_FEATURES/);
  assert.match(terrainSource, /type:\s*'mountain'/);
  assert.match(terrainSource, /type:\s*'river'/);
  assert.match(terrainSource, /type:\s*'lake'/);
  assert.match(terrainSource, /Himalaya|Andes|Rocky Mountains|Nile|Amazon|Great Lakes|Baikal/);
});

test('Earth terrain layer renders major geography on texture while avoiding non-border surface polylines', () => {
  assert.match(terrainSource, /drawMajorGeographyOnTexture\s*\(/);
  assert.match(terrainSource, /addMajorTerrainFeatureLayer\s*\(/);
  assert.match(terrainSource, /MajorTerrainFeatureLayer/);
  assert.match(terrainSource, /type:\s*'ocean-current'/);
  assert.match(terrainSource, /terrainStatus/);
});

test('Earth terrain layer updates major terrain feature opacity even if registry re-parents the layer', () => {
  assert.match(terrainSource, /this\.majorTerrainGroup\.visible\s*=\s*nearField/);
  assert.match(terrainSource, /this\.majorTerrainGroup\.children\.forEach/);
  assert.match(terrainSource, /terrainFeatureOpacity\(featureChild\.name, nearField\)/);
});

test('Earth texture uses Natural Earth landmask as an opaque physical-globe surface instead of random country patchwork', () => {
  assert.match(terrainSource, /deriveCountryFillStyle\s*\(/);
  assert.match(terrainSource, /PHYSICAL_GLOBE_LAND_COLORS/);
  assert.match(terrainSource, /drawPhysicalOceanBase\s*\(/);
  assert.match(terrainSource, /COUNTRY_SURFACE_TINT_ALPHA\s*=\s*0\.96/);
  assert.doesNotMatch(terrainSource, /COUNTRY_PALETTE\[index\s*%\s*COUNTRY_PALETTE\.length\]/);
  assert.doesNotMatch(terrainSource, /const jitter =/);
});

test('Earth near-field relief remains globe-like by drawing major features as restrained overlays', () => {
  assert.match(terrainSource, /PHYSICAL_GLOBE_FEATURE_STYLE/);
  assert.match(terrainSource, /type:\s*'ocean-current'/);
  assert.doesNotMatch(terrainSource, /new THREE\.Mesh\(new THREE\.CircleGeometry\(1, 64\), seaMaterial\.clone\(\)\)/);
  assert.match(terrainSource, /terrainFeatureOpacity\(featureChild\.name, nearField\)/);
});

test('Earth lakes are not rendered as detached blue oval planes above the globe', () => {
  assert.match(terrainSource, /drawFeatureEllipse\(ctx, featureItem/);
  assert.match(terrainSource, /sampleEllipseInfluence\(lon, lat, featureItem\)/);
  assert.doesNotMatch(terrainSource, /new THREE\.CircleGeometry\(1, 40\)/);
  assert.doesNotMatch(terrainSource, /MajorLake_\$\{featureItem\.name/);
  assert.doesNotMatch(terrainSource, /placePatchOnSphere\(lake/);
});

test('Earth administrative borders sit on the terrain high-point shell instead of floating above the surface', () => {
  assert.match(terrainSource, /function terrainSurfaceTopRadius\s*\(radius\)/);
  assert.match(terrainSource, /return radius \* \(1 \+ TERRAIN_DISPLACEMENT_SCALE \+ TERRAIN_DISPLACEMENT_BIAS\)/);
  assert.match(terrainSource, /countryBoundaryGeometry\(countries, terrainSurfaceTopRadius\(this\.radius\)\)/);
  assert.match(terrainSource, /CompleteCountryBoundaryRings110m/);
  assert.match(terrainSource, /borderMaterial\.depthTest\s*=\s*true/);
  assert.match(terrainSource, /isReasonableBoundarySegment\s*\(/);
  assert.match(terrainSource, /bordersMesh\.renderOrder\s*=\s*COUNTRY_BORDER_RENDER_ORDER/);
  assert.match(terrainSource, /this\.boundaryGroup\.renderOrder\s*=\s*COUNTRY_BORDER_RENDER_ORDER/);
});

test('Earth terrain material is matte and smooth enough to avoid land glare and wrinkle artifacts', () => {
  assert.match(terrainSource, /const LAND_BASE_ROUGHNESS\s*=\s*0\.9[0-9]/);
  assert.match(terrainSource, /roughness:\s*LAND_BASE_ROUGHNESS/);
  assert.match(terrainSource, /metalness:\s*0/);
  assert.match(terrainSource, /bumpScale:\s*0\.0[01][0-9]/);
  assert.match(terrainSource, /TERRAIN_NORMAL_STRENGTH\s*=\s*2\.[0-9]/);
  assert.match(terrainSource, /Math\.pow\(Math\.max\(0, continental - 0\.32\), 1\.35\)/);
  assert.doesNotMatch(terrainSource, /const ridges =/);
  assert.match(terrainSource, /shininess:\s*12/);
  assert.match(terrainSource, /opacity:\s*0\.03/);
});

test('Earth surface is solid and not made visually transparent by atmosphere or ocean sheen layers', () => {
  assert.match(terrainSource, /OPAQUE_EARTH_SURFACE_OPACITY\s*=\s*1/);
  assert.match(terrainSource, /transparent:\s*false/);
  assert.match(terrainSource, /opacity:\s*OPAQUE_EARTH_SURFACE_OPACITY/);
  assert.match(terrainSource, /name = 'OceanSpecularSheen'/);
  assert.match(terrainSource, /opacity:\s*0\.03/);
  assert.match(terrainSource, /name = 'EarthAtmosphereRimOnly'/);
  assert.match(terrainSource, /opacity:\s*0\.045/);
});

test('Earth material uses dedicated elevation normal displacement and roughness maps', () => {
  assert.match(terrainSource, /this\.displacementCanvas\s*=\s*createCanvas/);
  assert.match(terrainSource, /this\.normalCanvas\s*=\s*createCanvas/);
  assert.match(terrainSource, /this\.roughnessCanvas\s*=\s*createCanvas/);
  assert.match(terrainSource, /displacementMap:\s*this\.displacementTexture/);
  assert.match(terrainSource, /normalMap:\s*this\.normalTexture/);
  assert.match(terrainSource, /roughnessMap:\s*this\.roughnessTexture/);
  assert.match(terrainSource, /normalScale:\s*new THREE\.Vector2\(/);
  assert.match(terrainSource, /displacementScale:\s*TERRAIN_DISPLACEMENT_SCALE/);
});

test('Earth elevation maps emphasize named mountain relief while keeping rivers lakes and oceans lower', () => {
  assert.match(terrainSource, /buildElevationRaster\s*\(/);
  assert.match(terrainSource, /sampleMajorFeatureRelief\s*\(/);
  assert.match(terrainSource, /featureItem\.type === 'mountain'/);
  assert.match(terrainSource, /featureItem\.type === 'river'/);
  assert.match(terrainSource, /featureItem\.type === 'lake'/);
  assert.match(terrainSource, /writeNormalMapFromElevation\s*\(/);
  assert.match(terrainSource, /TERRAIN_DISPLACEMENT_SCALE\s*=\s*0\.0[0-9]+/);
});

test('Earth terrain JavaScript helpers define smoothstep used by elevation sampling before browser startup', () => {
  assert.match(terrainSource, /function smoothstep\s*\(edge0, edge1, value\)/);
  assert.match(terrainSource, /const t = clamp\(\(value - edge0\) \/ \(edge1 - edge0\), 0, 1\)/);
});

test('Earth removes redundant non-border polyline overlays from the 3D surface', () => {
  assert.match(terrainSource, /drawMajorGeographyOnTexture\s*\(/);
  assert.match(terrainSource, /sampleMajorFeatureRelief\s*\(/);
  assert.doesNotMatch(terrainSource, /new THREE\.Mesh\(tubeGeometry\(featureItem\.path/);
  assert.doesNotMatch(terrainSource, /MajorRiver_\$\{featureItem\.name/);
  assert.doesNotMatch(terrainSource, /MajorOceanCurrent_\$\{featureItem\.name/);
  assert.doesNotMatch(terrainSource, /MajorMountainRidge_\$\{featureItem\.name/);
});

test('Earth boundary layer does not add latitude-longitude reference grid polylines as fake borders', () => {
  assert.match(terrainSource, /CompleteCountryBoundaryRings110m/);
  assert.doesNotMatch(terrainSource, /NearFieldLatitudeLongitudeReference/);
  assert.doesNotMatch(terrainSource, /FallbackAdministrativeGrid/);
  assert.doesNotMatch(terrainSource, /buildGraticuleGeometry\(terrainSurfaceTopRadius\(this\.radius\)/);
});
