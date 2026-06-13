import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  computeSimulationTime,
  computeSolarState,
  createPlanetConfigs,
  createSimulationClock,
  directionWithSolarDeclination,
  earthRotationAngleForSunDirection,
  getSubsolarPoint,
  moonAngleAt,
  moonTidalLockRotationYAt,
  planetAngleAt,
  planetRotationAt,
} from './astro.js';
import { SceneExtensionRegistry } from './registry.js';
import { EarthTerrainLayer } from './EarthTerrainLayer.js';
import {
  SCALE_PRESETS,
  MOON_BODY,
  SOLAR_SYSTEM_BODIES,
  computeAdaptiveLabelStyle,
  resolveScalePreset,
} from './celestialData.js';

const CAMERA_PRESETS = {
  solar: {
    position: new THREE.Vector3(0, 86, 222),
    target: new THREE.Vector3(0, 0, 0),
    near: 0.01,
    far: 200000,
  },
  earth: {
    offset: new THREE.Vector3(0.25, 1.75, 4.2),
    near: 0.001,
    far: 200000,
  },
};

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const TERMINATOR_LOCAL_NORMAL = new THREE.Vector3(0, 0, 1);
const EARTH_AXIAL_TILT_RAD = THREE.MathUtils.degToRad(23.43928);
const MOON_ORBIT_RADIUS_SCALE = 0.06;
const MOON_MIN_ORBIT_RADIUS = 2.8;
const MOON_MAX_ORBIT_RADIUS = 4.5;
const MOON_VISUAL_RADIUS = MOON_BODY.radiusKm / 6371;

export class AppScene {
  constructor({ canvas, statsElements = {} }) {
    this.canvas = canvas;
    this.statsElements = statsElements;
    this.clock = new THREE.Clock();
    this.registry = new SceneExtensionRegistry();
    this.animationMixers = [];
    this.renderables = [];
    this.frameCount = 0;
    this.fpsAccumulator = 0;
    this.lastFps = 0;
    this.debugVisible = true;
    this.simulationClock = createSimulationClock({ now: new Date(), timeScale: 1, paused: false });
    this.simulationElapsedSeconds = 0;
    this.planetObjects = new Map();
    this.labelSprites = new Map();
    this.hoverableBodies = new Map();
    this.orbitGuides = [];
    this.labelsVisible = true;
    this.hoveredBodyId = null;
    this.hoverRaycaster = new THREE.Raycaster();
    this.hoverPointerNdc = new THREE.Vector2();
    this.scalePreset = resolveScalePreset('visualization');
    this.planetConfigs = createPlanetConfigs(this.scalePreset);
    this.labelVector = new THREE.Vector3();
    this.sunDirection = new THREE.Vector3(1, 0, 0);
    this.earthWorldPosition = new THREE.Vector3();
    this.moonWorldPosition = new THREE.Vector3();
    this.moonSunDirection = new THREE.Vector3(1, 0, 0);
    this.highlightedCity = null;
    this.cityPulseElapsed = 0;

    this.initScene();
    this.initCamera();
    this.initRenderer();
    this.initControls();
    this.initFoundationObjects();
    this.initExtensionHooks();
    this.bindResize();
    this.bindPointerHover();
    this.updateCelestialState(this.simulationClock.baseDateMs);
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.name = 'SolarSystemScene';
    this.scene.background = new THREE.Color(0x02040a);
    this.scene.fog = new THREE.FogExp2(0x02040a, 0.0028);
  }

  initCamera() {
    const { width, height } = this.getViewportSize();
    this.camera = new THREE.PerspectiveCamera(55, width / height, CAMERA_PRESETS.earth.near, CAMERA_PRESETS.earth.far);
    this.camera.name = 'MainPerspectiveCamera';
    this.camera.position.copy(CAMERA_PRESETS.solar.position);
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const { width, height } = this.getViewportSize();
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
  }

  initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = 1.35;
    this.controls.maxDistance = 1200;
    this.controls.maxPolarAngle = Math.PI * 0.96;
    this.controls.target.copy(CAMERA_PRESETS.solar.target);
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    this.controls.update();
  }

  initFoundationObjects() {
    this.addLights();
    this.addCoordinateSystem();
    this.addEarth();
    this.addMoon();
    this.addSolarScaleGuides();
    this.addPlanets();
    this.addStarField();
  }

  addLights() {
    const ambient = new THREE.HemisphereLight(0x6d95c8, 0x05060a, 0.28);
    ambient.name = 'FoundationHemisphereLight';
    this.scene.add(ambient);
    this.registry.registerLight(ambient);

    this.sunTarget = new THREE.Object3D();
    this.sunTarget.name = 'SunLightTargetEarthCenter';
    this.scene.add(this.sunTarget);

    this.sunLight = new THREE.DirectionalLight(0xffffff, 4.8);
    this.sunLight.name = 'RealtimeSunLight';
    this.sunLight.target = this.sunTarget;
    this.scene.add(this.sunLight);
    this.registry.registerLight(this.sunLight);

    this.sunGlow = new THREE.PointLight(0xffc766, 1.1, 200, 1.8);
    this.sunGlow.name = 'SolarGlowPointLight';
    this.scene.add(this.sunGlow);
    this.registry.registerLight(this.sunGlow);

    this.sunMaterial = this.createDynamicSunMaterial();
    this.sunMarker = new THREE.Mesh(
      new THREE.SphereGeometry(this.scalePreset.sunRadius, 96, 48),
      this.sunMaterial
    );
    this.sunMarker.name = 'RealtimeSunMarker';
    this.registerHoverableBody('sun', this.sunMarker);
    this.scene.add(this.sunMarker);
    this.addSunEffects();
    this.registry.addCelestialBody({ id: 'sun', name: '太阳', object3D: this.sunMarker, radius: this.scalePreset.sunRadius, color: '#ffd166', metadata: { ...SOLAR_SYSTEM_BODIES.find((body) => body.id === 'sun'), scaledRadius: this.scalePreset.sunRadius, scalePreset: this.scalePreset.id, lightSource: true, dynamicFlames: true, solarFlares: true } });
    this.addBodyLabel({ id: 'sun', text: '太阳', object3D: this.sunMarker, color: '#fff0b3', yOffset: this.scalePreset.sunRadius + 0.6, metadata: SOLAR_SYSTEM_BODIES.find((body) => body.id === 'sun')?.label });
  }

  createDynamicSunMaterial() {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        baseColor: { value: new THREE.Color(0xff9f1c) },
        hotColor: { value: new THREE.Color(0xfff2a8) },
        flareColor: { value: new THREE.Color(0xff4d00) },
      },
      vertexShader: `
        uniform float time;
        varying vec3 vSunNormal;
        varying vec2 vSunUv;

        float flameNoise(vec3 p) {
          return sin(p.x * 9.0 + time * 1.7) * 0.35 +
                 sin(p.y * 13.0 - time * 2.1) * 0.28 +
                 sin((p.x + p.y + p.z) * 7.0 + time * 1.15) * 0.22;
        }

        void main() {
          vSunNormal = normalize(normal);
          vSunUv = uv;
          float flameLift = flameNoise(normal) * 0.035 + sin((uv.y + time * 0.08) * 52.0) * 0.012;
          vec3 displaced = position + normal * flameLift;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform vec3 baseColor;
        uniform vec3 hotColor;
        uniform vec3 flareColor;
        varying vec3 vSunNormal;
        varying vec2 vSunUv;

        float flameNoise(vec3 p) {
          return sin(p.x * 12.0 + time * 2.4) * 0.30 +
                 sin(p.y * 18.0 - time * 1.8) * 0.24 +
                 sin((p.x - p.z) * 15.0 + time * 1.2) * 0.22;
        }

        float solarFlare(vec2 uv, float phase) {
          float band = 1.0 - smoothstep(0.0, 0.035, abs(sin((uv.x + phase) * 6.2831853) * 0.16 + uv.y - 0.62));
          float sparkle = smoothstep(0.76, 1.0, sin((uv.x * 36.0) + time * 4.0 + phase * 12.0));
          return band * sparkle;
        }

        void main() {
          float noise = flameNoise(vSunNormal);
          float granules = smoothstep(-0.16, 0.54, noise + sin((vSunUv.x + time * 0.025) * 92.0) * 0.10);
          float flareA = solarFlare(vSunUv, 0.08);
          float flareB = solarFlare(vec2(1.0 - vSunUv.x, vSunUv.y), 0.37) * 0.72;
          float rim = pow(1.0 - abs(vSunNormal.z), 2.6);
          vec3 color = mix(baseColor, hotColor, granules);
          color = mix(color, flareColor, max(flareA, flareB) * 0.42);
          color += hotColor * (flareA + flareB) * 0.55;
          color += flareColor * rim * 0.22;
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });
    material.name = 'SunSurfaceDynamicFlameMaterial';
    material.userData.dynamicFlames = true;
    material.userData.solarFlares = true;
    return material;
  }

  addSunEffects() {
    if (this.sunEffectsGroup) {
      this.scene.remove(this.sunEffectsGroup);
      this.sunEffectsGroup.traverse((child) => {
        child.geometry?.dispose?.();
        child.material?.dispose?.();
      });
    }
    this.sunEffectsGroup = new THREE.Group();
    this.sunEffectsGroup.name = 'SunDynamicFlamesAndFlares';
    this.scene.add(this.sunEffectsGroup);

    const coronaMaterial = new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    const corona = new THREE.Mesh(new THREE.SphereGeometry(this.scalePreset.sunRadius * 1.28, 96, 48), coronaMaterial);
    corona.name = 'SunCoronaDynamicFlames';
    corona.renderOrder = 5;
    this.sunEffectsGroup.add(corona);

    // NOTE (kanban t_431f1891 / parent diagnosis t_3b76044e):
    // The previous "SunFlareArc_1..7" decoration (7x THREE.TorusGeometry partial arcs,
    // AdditiveBlending + DoubleSide, arcs ≈ 64°-103°) was removed because at close
    // camera distances the torus end-caps + outer silhouette read as visible "tubes"
    // hovering above the sun's surface — an unintended visual artifact. The dynamic
    // sun-surface shader (SunSurfaceDynamicFlameMaterial: flameNoise + solarFlare
    // UV-domain noise) plus the BackSide corona sphere above already give the sun
    // a pulsing, animated glow without the tube artifacts.
    this.sunFlares = [];
  }

  updateSunEffects(delta) {
    const elapsed = this.clock.elapsedTime;
    if (this.sunMaterial?.uniforms?.time) this.sunMaterial.uniforms.time.value = elapsed;
    if (!this.sunEffectsGroup) return;
    this.sunEffectsGroup.rotation.y += delta * 0.12;
    const corona = this.sunEffectsGroup.getObjectByName('SunCoronaDynamicFlames');
    if (corona) {
      corona.material.opacity = 0.28 + Math.sin(elapsed * 1.6) * 0.055;
      corona.scale.setScalar(1 + Math.sin(elapsed * 0.9) * 0.025);
    }
    // Flare arc tube artifacts removed (see addSun note above); nothing to animate here.
  }

  addCoordinateSystem() {
    const axes = new THREE.AxesHelper(8);
    axes.name = 'CoordinateAxesXYZ';
    this.scene.add(axes);

    const grid = new THREE.GridHelper(80, 80, 0x23528a, 0x142035);
    grid.name = 'EclipticReferenceGrid';
    grid.material.transparent = true;
    grid.material.opacity = 0.34;
    this.scene.add(grid);

    this.registry.addDebugObject(axes);
    this.registry.addDebugObject(grid);
  }

  addEarth() {
    const earthLayer = new EarthTerrainLayer({
      radius: 1,
      renderer: this.renderer,
      registry: this.registry,
    });
    this.earthTerrainLayer = earthLayer;
    this.earthGroup = earthLayer.group;
    this.earthGroup.name = 'RealtimeEarthTerrainGroup';
    this.earthAxisGroup = new THREE.Group();
    this.earthAxisGroup.name = 'EarthAxialTiltGroup';
    this.earthAxisGroup.rotation.z = -EARTH_AXIAL_TILT_RAD;
    this.earthSpinGroup = new THREE.Group();
    this.earthSpinGroup.name = 'EarthDailySpinGroup';
    this.earthSurface = earthLayer.earthMesh;
    this.earthSurface.userData.celestialId = 'earth';
    this.earthMaterial = earthLayer.earthMesh.material;
    this.earthMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.sunDirection = { value: this.sunDirection };
      this.earthMaterial.userData.shader = shader;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vWorldNormalForSun;`
        )
        .replace(
          '#include <defaultnormal_vertex>',
          `#include <defaultnormal_vertex>
          vWorldNormalForSun = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 sunDirection;
          varying vec3 vWorldNormalForSun;`
        )
        .replace(
          '#include <dithering_fragment>',
          `float sunDotForDayNight = dot(normalize(vWorldNormalForSun), normalize(sunDirection));
          float dayStrength = smoothstep(-0.18, 0.22, sunDotForDayNight);
          gl_FragColor.rgb = mix(gl_FragColor.rgb * vec3(0.08, 0.13, 0.24), gl_FragColor.rgb, dayStrength);
          gl_FragColor.rgb += vec3(0.05, 0.08, 0.13) * smoothstep(-0.28, 0.02, sunDotForDayNight) * (1.0 - dayStrength);
          #include <dithering_fragment>`
        );
      this.earthDayNightShader = shader;
    };
    this.earthMaterial.needsUpdate = true;

    this.atmosphere = earthLayer.group.getObjectByName('EarthAtmosphereRimOnly');
    this.earthLandmarks = new THREE.Group();
    this.earthLandmarks.name = 'LegacyLandmarkCompatibilityGroup';
    this.cityHighlightGroup = new THREE.Group();
    this.cityHighlightGroup.name = 'CityHighlightRedPulseGroup';
    this.earthSpinGroup.add(
      this.earthSurface,
      this.earthTerrainLayer.boundaryGroup,
      this.earthLandmarks,
      this.cityHighlightGroup,
    );
    this.earthAxisGroup.add(this.earthSpinGroup);
    this.earthGroup.add(this.earthAxisGroup);
    this.registerHoverableBody('earth', this.earthAxisGroup);

    this.scene.add(this.earthGroup);

    this.terminatorLine = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: 241 }, (_, index) => {
        const angle = (index / 240) * Math.PI * 2;
        return new THREE.Vector3(Math.cos(angle) * 1.014, Math.sin(angle) * 1.014, 0);
      })),
      new THREE.LineBasicMaterial({ color: 0xfff2bd, transparent: true, opacity: 0.54 })
    );
    this.terminatorLine.name = 'RealtimeDayNightTerminator';
    this.scene.add(this.terminatorLine);

    this.renderables.push((delta) => earthLayer.update(this.camera, this.controls, delta));
    this.registry.addCelestialBody({
      id: 'earth',
      name: 'Earth terrain and administrative regions',
      object3D: this.earthGroup,
      radius: 1,
      color: '#2d77ff',
      metadata: {
        ...SOLAR_SYSTEM_BODIES.find((body) => body.id === 'earth'),
        scaledRadius: 1,
        scalePreset: this.scalePreset.id,
        unit: 'earth-radius',
        realtimeLighting: true,
        terrain: 'procedural high-resolution biome texture + bump map',
        politicalBoundaries: 'Natural Earth countries 110m TopoJSON projected to sphere',
      },
    });
    this.addBodyLabel({ id: 'earth', text: '地球', object3D: this.earthGroup, color: '#9fd8ff', yOffset: 1.45 });
  }

  addMoon() {
    const moonOrbitRadius = THREE.MathUtils.clamp(
      MOON_BODY.orbit.radiusEarth * MOON_ORBIT_RADIUS_SCALE,
      MOON_MIN_ORBIT_RADIUS,
      MOON_MAX_ORBIT_RADIUS,
    );

    this.moonOrbitGroup = new THREE.Group();
    this.moonOrbitGroup.name = 'EarthParentedMoonOrbitFrame';
    this.moonOrbitGroup.rotation.x = THREE.MathUtils.degToRad(MOON_BODY.orbit.inclinationDeg);
    this.moonOrbitGroup.userData.orbitRadius = moonOrbitRadius;
    this.earthGroup.add(this.moonOrbitGroup);

    const orbitPoints = new THREE.EllipseCurve(0, 0, moonOrbitRadius, moonOrbitRadius, 0, Math.PI * 2, false, 0)
      .getPoints(160)
      .map((point) => new THREE.Vector3(point.x, 0, point.y));
    this.moonOrbitGuide = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(orbitPoints),
      new THREE.LineBasicMaterial({ color: 0xcfd8ff, transparent: true, opacity: 0.36 })
    );
    this.moonOrbitGuide.name = 'InclinedMoonOrbitGuide';
    this.moonOrbitGroup.add(this.moonOrbitGuide);
    this.orbitGuides.push(this.moonOrbitGuide);
    this.registry.addDebugObject(this.moonOrbitGuide);

    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(MOON_VISUAL_RADIUS, 40, 20),
      this.createMoonPhaseMaterial()
    );
    this.moonMesh.name = 'EarthMoon';

    const moonHoverRadius = Math.max(MOON_VISUAL_RADIUS * 3.2, 0.24);
    this.moonHoverProxy = new THREE.Mesh(
      new THREE.SphereGeometry(moonHoverRadius, 24, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
    );
    this.moonHoverProxy.name = 'EarthMoonHoverHitProxy';
    this.moonMesh.add(this.moonHoverProxy);
    this.registerHoverableBody(MOON_BODY.id, this.moonMesh, this.moonHoverProxy);
    this.moonMesh.userData.orbitRadius = moonOrbitRadius;

    const nearSideMarker = new THREE.Mesh(
      new THREE.CircleGeometry(MOON_VISUAL_RADIUS * 0.26, 32),
      new THREE.MeshBasicMaterial({
        color: 0x8fb6ff,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    nearSideMarker.name = 'MoonEarthFacingNearSideMarker';
    nearSideMarker.position.set(MOON_VISUAL_RADIUS * 1.02, 0, 0);
    nearSideMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));
    this.moonMesh.add(nearSideMarker);

    this.moonOrbitGroup.add(this.moonMesh);

    this.registry.addCelestialBody({
      id: MOON_BODY.id,
      name: MOON_BODY.name,
      object3D: this.moonMesh,
      radius: MOON_VISUAL_RADIUS,
      color: MOON_BODY.color,
      metadata: {
        ...MOON_BODY,
        parent: MOON_BODY.parentId,
        scaledRadius: MOON_VISUAL_RADIUS,
        orbitRadius: moonOrbitRadius,
        orbitRadiusKm: MOON_BODY.orbit.radiusKm,
        orbitRadiusEarth: MOON_BODY.orbit.radiusEarth,
        localSatellite: true,
        scalePreset: this.scalePreset.id,
      },
    });
    this.addBodyLabel({
      id: MOON_BODY.id,
      text: MOON_BODY.name,
      object3D: this.moonMesh,
      color: MOON_BODY.label.color,
      yOffset: MOON_VISUAL_RADIUS + 0.32,
      metadata: MOON_BODY.label,
    });
  }

  createMoonPhaseMaterial() {
    const moonBaseColor = new THREE.Color(MOON_BODY.color);
    const material = new THREE.MeshStandardMaterial({
      color: moonBaseColor,
      roughness: 0.96,
      metalness: 0.0,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    material.name = 'MoonSunDrivenPhaseMaterial';
    material.userData.moonSunDirection = this.moonSunDirection;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.moonSunDirection = { value: material.userData.moonSunDirection };
      material.userData.shader = shader;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vMoonWorldNormalForSun;`
        )
        .replace(
          '#include <defaultnormal_vertex>',
          `#include <defaultnormal_vertex>
          vMoonWorldNormalForSun = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 moonSunDirection;
          varying vec3 vMoonWorldNormalForSun;`
        )
        .replace(
          '#include <dithering_fragment>',
          `float moonSunDotForPhase = dot(normalize(vMoonWorldNormalForSun), normalize(moonSunDirection));
          float moonDayStrength = smoothstep(-0.05, 0.10, moonSunDotForPhase);
          float moonTerminatorGlow = smoothstep(-0.18, 0.02, moonSunDotForPhase) * (1.0 - moonDayStrength);
          vec3 moonNightColor = gl_FragColor.rgb * vec3(0.015, 0.018, 0.025);
          gl_FragColor.rgb = mix(moonNightColor, gl_FragColor.rgb, moonDayStrength);
          gl_FragColor.rgb += gl_FragColor.rgb * 0.10 * moonTerminatorGlow;
          #include <dithering_fragment>`
        );
    };
    return material;
  }

  createEarthDayNightMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        sunDirection: { value: new THREE.Vector3(1, 0, 0) },
        dayColor: { value: new THREE.Color(0x2f86ff) },
        oceanColor: { value: new THREE.Color(0x0a2c64) },
        nightColor: { value: new THREE.Color(0x010817) },
        cityColor: { value: new THREE.Color(0xffcf8a) },
      },
      vertexShader: `
        varying vec3 vWorldNormal;
        varying vec3 vLocalNormal;
        void main() {
          vLocalNormal = normalize(normal);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 sunDirection;
        uniform vec3 dayColor;
        uniform vec3 oceanColor;
        uniform vec3 nightColor;
        uniform vec3 cityColor;
        varying vec3 vWorldNormal;
        varying vec3 vLocalNormal;

        float band(float value, float center, float width) {
          return 1.0 - smoothstep(width, width + 0.018, abs(value - center));
        }

        void main() {
          float sunDot = dot(normalize(vWorldNormal), normalize(sunDirection));
          float daylight = smoothstep(-0.10, 0.20, sunDot);
          float twilight = smoothstep(-0.24, 0.02, sunDot) * (1.0 - daylight);
          float pseudoLand = clamp(
            band(vLocalNormal.y, 0.34, 0.17) * 0.70 +
            band(vLocalNormal.y, -0.18, 0.13) * 0.55 +
            band(vLocalNormal.x * 0.8 + vLocalNormal.z * 0.45, 0.18, 0.16) * 0.45,
            0.0,
            1.0
          );
          vec3 surface = mix(oceanColor, dayColor, 0.48 + pseudoLand * 0.52);
          vec3 night = mix(nightColor, cityColor, pseudoLand * 0.22 * smoothstep(-0.75, -0.06, -sunDot));
          vec3 color = mix(night, surface, daylight);
          color += vec3(0.26, 0.36, 0.58) * twilight;
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });
  }

  createPlanetDayNightMaterial(config) {
    const baseColor = new THREE.Color(config.color);
    const material = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.78,
      metalness: 0.01,
      emissive: baseColor.clone().multiplyScalar(0.16),
      emissiveIntensity: 0.38,
    });
    material.userData.planetSunDirection = new THREE.Vector3(1, 0, 0);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.planetSunDirection = { value: material.userData.planetSunDirection };
      material.userData.shader = shader;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vPlanetWorldNormalForSun;`
        )
        .replace(
          '#include <defaultnormal_vertex>',
          `#include <defaultnormal_vertex>
          vPlanetWorldNormalForSun = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 planetSunDirection;
          varying vec3 vPlanetWorldNormalForSun;`
        )
        .replace(
          '#include <dithering_fragment>',
          `float planetSunDotForDayNight = dot(normalize(vPlanetWorldNormalForSun), normalize(planetSunDirection));
          float planetDayStrength = smoothstep(-0.12, 0.28, planetSunDotForDayNight);
          vec3 planetNightColor = gl_FragColor.rgb * vec3(0.06, 0.08, 0.13);
          vec3 planetTwilightColor = gl_FragColor.rgb * vec3(0.35, 0.28, 0.20);
          gl_FragColor.rgb = mix(planetNightColor, gl_FragColor.rgb, planetDayStrength);
          gl_FragColor.rgb += planetTwilightColor * smoothstep(-0.26, 0.04, planetSunDotForDayNight) * (1.0 - planetDayStrength) * 0.35;
          #include <dithering_fragment>`
        );
    };
    return material;
  }

  createEarthLandmarks() {
    const group = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: 0xa6e3a1, transparent: true, opacity: 0.32, side: THREE.DoubleSide });
    const patches = [
      { lat: 38, lon: 105, sx: 0.26, sy: 0.11, rot: 0.4 },
      { lat: 12, lon: 78, sx: 0.17, sy: 0.08, rot: -0.5 },
      { lat: 49, lon: 15, sx: 0.22, sy: 0.09, rot: 0.1 },
      { lat: 5, lon: 20, sx: 0.24, sy: 0.14, rot: -0.1 },
      { lat: -15, lon: -60, sx: 0.23, sy: 0.13, rot: 0.45 },
      { lat: 39, lon: -98, sx: 0.25, sy: 0.12, rot: -0.25 },
      { lat: -25, lon: 135, sx: 0.19, sy: 0.10, rot: 0.7 },
    ];

    patches.forEach((patch) => {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 32), material.clone());
      mesh.scale.set(patch.sx, patch.sy, 1);
      this.placeOnSphere(mesh, patch.lat, patch.lon, 1.006, patch.rot);
      group.add(mesh);
    });
    return group;
  }

  createCityPulseMarker(city) {
    const group = new THREE.Group();
    group.name = `RedPulsingCityMarker_${city.name}`;

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 24, 12),
      new THREE.MeshBasicMaterial({ color: 0xff2b2b, transparent: true, opacity: 0.98, depthWrite: false })
    );
    core.name = 'CityMarkerRedCore';

    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 32, 16),
      new THREE.MeshBasicMaterial({ color: 0xff2b2b, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    halo.name = 'CityMarkerBreathingHalo';

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.033, 0.051, 48),
      new THREE.MeshBasicMaterial({ color: 0xff6b6b, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    );
    ring.name = 'CityMarkerSurfacePulseRing';

    group.add(halo, core, ring);
    group.userData.city = city;
    group.userData.core = core;
    group.userData.halo = halo;
    group.userData.ring = ring;
    this.placeOnSphere(group, city.latitude, city.longitude, 1.035);
    return group;
  }

  setHighlightedCity(city) {
    if (!city || !Number.isFinite(city.latitude) || !Number.isFinite(city.longitude)) return this.clearHighlightedCity();
    this.clearHighlightedCity();
    this.highlightedCity = city;
    this.cityPulseElapsed = 0;
    this.cityPulseMarker = this.createCityPulseMarker(city);
    this.cityHighlightGroup.add(this.cityPulseMarker);
    this.flyToPreset('earth');
    return this.cityPulseMarker;
  }

  clearHighlightedCity() {
    if (this.cityPulseMarker) {
      this.cityHighlightGroup?.remove(this.cityPulseMarker);
      this.cityPulseMarker.traverse((object) => {
        object.geometry?.dispose?.();
        object.material?.dispose?.();
      });
    }
    this.highlightedCity = null;
    this.cityPulseMarker = null;
    return null;
  }

  updateCityPulse(delta) {
    if (!this.cityPulseMarker) return;
    this.cityPulseElapsed += delta;
    const pulse = 0.5 + 0.5 * Math.sin(this.cityPulseElapsed * 3.6);
    const haloScale = 1.0 + pulse * 0.9;
    const ringScale = 1.0 + pulse * 0.45;
    this.cityPulseMarker.userData.halo.scale.setScalar(haloScale);
    this.cityPulseMarker.userData.ring.scale.setScalar(ringScale);
    this.cityPulseMarker.userData.core.scale.setScalar(1.0 + pulse * 0.22);
    this.cityPulseMarker.userData.halo.material.opacity = 0.18 + pulse * 0.34;
    this.cityPulseMarker.userData.ring.material.opacity = 0.42 + pulse * 0.42;
  }

  placeOnSphere(object, latitudeDeg, longitudeDeg, radius, roll = 0) {
    const lat = THREE.MathUtils.degToRad(latitudeDeg);
    const lon = THREE.MathUtils.degToRad(longitudeDeg);
    const normal = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
    object.position.copy(normal).multiplyScalar(radius);
    object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    object.rotateZ(roll);
  }

  addSolarScaleGuides() {
    const orbitMaterial = new THREE.LineBasicMaterial({ color: 0x5c7cff, transparent: true, opacity: 0.28 });
    [0.387, 0.723, 1, 1.524, 5.203, 9.537, 19.191, 30.07].forEach((au, index) => {
      const radius = this.scalePreset.orbitLogarithmic
        ? Math.log1p(au) * this.scalePreset.orbitMultiplier
        : Math.pow(au, this.scalePreset.orbitExponent) * this.scalePreset.orbitMultiplier;
      const curve = new THREE.EllipseCurve(0, 0, radius, radius, 0, Math.PI * 2, false, 0);
      const points = curve.getPoints(192).map((p) => new THREE.Vector3(p.x, 0, p.y));
      const orbit = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), orbitMaterial.clone());
      orbit.name = `OrbitGuide_${index + 1}`;
      this.scene.add(orbit);
      this.orbitGuides.push(orbit);
      this.registry.addDebugObject(orbit);
    });
  }

  addPlanets() {
    this.planetConfigs = createPlanetConfigs(this.scalePreset);
    this.planetConfigs.filter((planet) => !planet.hidden && planet.id !== 'earth').forEach((config) => {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(config.radius, 48, 24),
        this.createPlanetDayNightMaterial(config)
      );
      mesh.name = config.name;
      this.registerHoverableBody(config.id, mesh);
      mesh.userData.sunDirection = new THREE.Vector3(1, 0, 0);
      if (config.id === 'saturn') this.addSaturnRing(mesh, config.radius);
      this.scene.add(mesh);
      this.planetObjects.set(config.id, { config, mesh });
      this.registry.addCelestialBody({
        id: config.id,
        name: config.displayName || config.name,
        object3D: mesh,
        radius: config.radius,
        color: `#${config.color.toString(16).padStart(6, '0')}`,
        metadata: { ...config.source, orbitRadius: config.orbitRadius, scalePreset: this.scalePreset.id },
      });
      this.addBodyLabel({
        id: config.id,
        text: config.displayName || config.name,
        object3D: mesh,
        color: config.label?.color || `#${config.color.toString(16).padStart(6, '0')}`,
        yOffset: config.radius + 0.42,
        metadata: config.label,
      });
    });
  }

  addBodyLabel({ id, text, object3D, color = '#eef8ff', yOffset = 1.2, metadata = {} }) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.width = 256;
    canvas.height = 96;
    context.font = '700 38px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.shadowColor = 'rgba(0, 0, 0, 0.9)';
    context.shadowBlur = 10;
    context.strokeStyle = 'rgba(0, 0, 0, 0.72)';
    context.lineWidth = 8;
    context.strokeText(text, canvas.width / 2, canvas.height / 2);
    context.fillStyle = color;
    context.fillText(text, canvas.width / 2, canvas.height / 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false }));
    sprite.name = `${id}-name-label`;
    sprite.position.set(0, yOffset, 0);
    sprite.scale.set(2.4, 0.9, 1);
    sprite.visible = this.labelsVisible;
    sprite.userData.baseScale = new THREE.Vector3(2.4, 0.9, 1);
    sprite.userData.baseYOffset = yOffset;
    sprite.userData.labelPriority = metadata?.priority || 5;
    object3D.add(sprite);
    this.labelSprites.set(id, sprite);
    this.registry.addLabel({ id, text, object3D: sprite, metadata: { ...metadata, attachedTo: object3D.name } });
    return sprite;
  }

  addSaturnRing(mesh, radius) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.35, radius * 2.05, 72),
      new THREE.MeshBasicMaterial({ color: 0xd8c48e, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.rotation.z = 0.28;
    mesh.add(ring);
  }

  addStarField() {
    const starCount = 1300;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const color = new THREE.Color();

    for (let i = 0; i < starCount; i += 1) {
      const radius = 650 + Math.random() * 850;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

      color.setHSL(0.58 + Math.random() * 0.12, 0.28, 0.72 + Math.random() * 0.24);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const stars = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.86 })
    );
    stars.name = 'FoundationStarField';
    this.scene.add(stars);
  }

  initExtensionHooks() {
    this.registry.onBodyAdded((entry) => {
      if (entry.object3D && !entry.object3D.parent) this.scene.add(entry.object3D);
    });
    this.registry.onLightAdded((light) => {
      if (light && !light.parent) this.scene.add(light);
    });
    this.registry.onEarthLayerAdded((layer) => {
      const earthEntry = this.registry.getCelestialBody('earth');
      if (earthEntry?.object3D && layer?.object3D && !layer.object3D.parent) {
        earthEntry.object3D.add(layer.object3D);
      }
    });
  }

  bindResize() {
    window.addEventListener('resize', () => this.resize(), { passive: true });
    this.resize();
  }

  bindPointerHover() {
    const element = this.renderer.domElement;
    element.addEventListener('pointermove', (event) => this.updateHoveredBodyFromPointer(event), { passive: true });
    element.addEventListener('pointerleave', () => {
      this.hoveredBodyId = null;
      this.updateAdaptiveLabels();
    }, { passive: true });
  }

  registerHoverableBody(id, object3D, hitObject3D = object3D) {
    if (!id || !object3D) return;
    object3D.userData.celestialId = id;
    if (hitObject3D && hitObject3D !== object3D) hitObject3D.userData.celestialId = id;
    this.hoverableBodies.set(id, hitObject3D || object3D);
  }

  updateHoveredBodyFromPointer(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    this.hoverPointerNdc.set(
      ((event.clientX - rect.left) / width) * 2 - 1,
      -(((event.clientY - rect.top) / height) * 2 - 1)
    );
    this.hoveredBodyId = this.findHoverBodyId();
    this.updateAdaptiveLabels();
  }

  findHoverBodyId() {
    const targets = [...this.hoverableBodies.values()].filter((object) => object?.parent || object === this.scene);
    if (targets.length === 0) return null;
    this.hoverRaycaster.setFromCamera(this.hoverPointerNdc, this.camera);
    const intersections = this.hoverRaycaster.intersectObjects(targets, true);
    for (const hit of intersections) {
      let current = hit.object;
      while (current) {
        if (current.userData?.celestialId) return current.userData.celestialId;
        current = current.parent;
      }
    }
    return null;
  }

  getViewportSize() {
    return {
      width: Math.max(1, this.canvas.clientWidth || window.innerWidth),
      height: Math.max(1, this.canvas.clientHeight || window.innerHeight),
    };
  }

  resize() {
    const { width, height } = this.getViewportSize();
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  flyToPreset(name) {
    const preset = CAMERA_PRESETS[name];
    if (!preset) return;
    this.camera.near = preset.near;
    this.camera.far = preset.far;
    this.camera.updateProjectionMatrix();
    if (name === 'earth') {
      const earthTarget = this.earthGroup?.position?.clone?.() || new THREE.Vector3();
      this.animateCameraTo(earthTarget.clone().add(preset.offset), earthTarget, 650);
      return;
    }
    this.animateCameraTo(preset.position, preset.target, 650);
  }

  resetCamera() {
    this.flyToPreset('solar');
  }

  animateCameraTo(position, target, durationMs = 500) {
    const startPosition = this.camera.position.clone();
    const startTarget = this.controls.target.clone();
    const endPosition = position.clone();
    const endTarget = target.clone();
    const startTime = performance.now();

    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const k = ease(progress);
      this.camera.position.lerpVectors(startPosition, endPosition, k);
      this.controls.target.lerpVectors(startTarget, endTarget, k);
      this.controls.update();
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  setDebugVisible(visible) {
    this.debugVisible = Boolean(visible);
    this.registry.setDebugVisible(this.debugVisible);
  }

  setLabelsVisible(visible) {
    this.labelsVisible = Boolean(visible);
    this.registry.setLabelsVisible(this.labelsVisible);
    this.labelSprites.forEach((sprite) => {
      sprite.visible = this.labelsVisible;
    });
    return this.labelsVisible;
  }

  setScalePreset(presetId) {
    const nextPreset = resolveScalePreset(presetId);
    if (nextPreset.id === this.scalePreset.id) return this.scalePreset;
    this.scalePreset = nextPreset;
    this.planetConfigs = createPlanetConfigs(this.scalePreset);
    this.orbitGuides.forEach((orbit) => this.scene.remove(orbit));
    this.orbitGuides = [];
    this.planetObjects.forEach(({ mesh }) => this.scene.remove(mesh));
    this.planetObjects.clear();
    const sunEntry = this.registry.getCelestialBody('sun');
    this.sunMarker.geometry.dispose();
    this.sunMarker.geometry = new THREE.SphereGeometry(this.scalePreset.sunRadius, 96, 48);
    if (this.sunEffectsGroup) this.addSunEffects();
    if (sunEntry) {
      sunEntry.radius = this.scalePreset.sunRadius;
      sunEntry.metadata = { ...SOLAR_SYSTEM_BODIES.find((body) => body.id === 'sun'), scaledRadius: this.scalePreset.sunRadius, scalePreset: this.scalePreset.id, lightSource: true, dynamicFlames: true, solarFlares: true };
    }
    const sunLabel = this.labelSprites.get('sun');
    if (sunLabel) sunLabel.userData.baseYOffset = this.scalePreset.sunRadius + 0.6;
    this.labelSprites.forEach((sprite, id) => {
      if (id === 'sun' || id === 'earth' || id === 'moon') return;
      sprite.material.map?.dispose?.();
      sprite.material.dispose?.();
      this.labelSprites.delete(id);
    });
    [...this.registry.labels.keys()]
      .filter((id) => id !== 'sun' && id !== 'earth' && id !== 'moon')
      .forEach((id) => this.registry.labels.delete(id));
    [...this.registry.celestialBodies.keys()]
      .filter((id) => id !== 'sun' && id !== 'earth' && id !== 'moon')
      .forEach((id) => this.registry.celestialBodies.delete(id));
    this.addSolarScaleGuides();
    this.addPlanets();
    this.setLabelsVisible(this.labelsVisible);
    return this.scalePreset;
  }

  setPaused(paused) {
    this.simulationClock.paused = Boolean(paused);
    return this.getSimulationStatus();
  }

  togglePaused() {
    return this.setPaused(!this.simulationClock.paused);
  }

  setTimeScale(timeScale) {
    const scale = Number(timeScale);
    if (Number.isFinite(scale) && scale >= 0) this.simulationClock.timeScale = scale;
    return this.getSimulationStatus();
  }

  setSimulationDate(date) {
    const nextDate = date instanceof Date ? date : new Date(date);
    if (!Number.isNaN(nextDate.getTime())) {
      this.simulationClock.baseDateMs = nextDate.getTime();
      this.simulationElapsedSeconds = 0;
      this.updateCelestialState(nextDate);
    }
    return this.getSimulationStatus();
  }

  getSimulationStatus() {
    const state = computeSimulationTime(this.simulationClock, this.simulationElapsedSeconds);
    const solar = computeSolarState(state.date);
    const subsolar = getSubsolarPoint(solar.sunDirection);
    return { ...state, subsolar };
  }

  start() {
    this.renderer.setAnimationLoop(() => this.render());
  }

  stop() {
    this.renderer.setAnimationLoop(null);
  }

  render() {
    const delta = Math.min(this.clock.getDelta(), 0.05);
    if (!this.simulationClock.paused) this.simulationElapsedSeconds += delta;
    const simulationState = computeSimulationTime(this.simulationClock, this.simulationElapsedSeconds);
    this.updateCelestialState(simulationState.date);
    this.controls.update();
    this.updateSunEffects(delta);
    this.updateCityPulse(delta);
    this.updateAdaptiveLabels();
    this.renderables.forEach((update) => update(delta));
    this.animationMixers.forEach((mixer) => mixer.update(delta));
    this.renderer.render(this.scene, this.camera);
    this.updateStats(delta, simulationState);
  }

  updateAdaptiveLabels() {
    const projected = [];
    const viewport = this.getViewportSize();

    this.labelSprites.forEach((sprite, id) => {
      const worldPosition = sprite.getWorldPosition(this.labelVector);
      const cameraDistance = this.camera.position.distanceTo(worldPosition);
      const spriteScaleUnit = Math.max(0.001, (cameraDistance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) * 0.5) * 2) / viewport.height);
      const projectedPosition = worldPosition.clone().project(this.camera);
      const inFrontOfCamera = projectedPosition.z >= -1 && projectedPosition.z <= 1;
      const x = (projectedPosition.x * 0.5 + 0.5) * viewport.width;
      const y = (-projectedPosition.y * 0.5 + 0.5) * viewport.height;
      const visibleOnScreen = inFrontOfCamera && x >= -80 && x <= viewport.width + 80 && y >= -60 && y <= viewport.height + 60;

      projected.push({ id, sprite, cameraDistance, bodyDistance: worldPosition.length(), spriteScaleUnit, x, y, visibleOnScreen });
    });

    projected.sort((a, b) => a.cameraDistance - b.cameraDistance);
    projected.forEach((entry, index) => {
      const overlapRank = projected.slice(0, index).filter((other) => (
        other.visibleOnScreen && Math.hypot(other.x - entry.x, other.y - entry.y) < 76
      )).length;
      const style = computeAdaptiveLabelStyle({
        cameraDistance: entry.cameraDistance,
        bodyDistance: entry.bodyDistance,
        overlapRank,
        backgroundLuminance: this.estimateLabelBackgroundLuminance(entry),
      });
      const distanceScale = THREE.MathUtils.clamp(style.fontSizePx / 17, 0.58, 1.55);
      const pixelStableScale = entry.spriteScaleUnit * style.fontSizePx * 3.6;
      const priority = entry.sprite.userData.labelPriority || 5;
      const isHovered = entry.id === this.hoveredBodyId;
      const hiddenByOverlap = !isHovered && overlapRank >= 3 && priority > 2;

      entry.sprite.visible = (this.labelsVisible || isHovered) && entry.visibleOnScreen && !hiddenByOverlap;
      entry.sprite.material.opacity = isHovered ? 1 : style.opacity;
      entry.sprite.material.color.set(style.color);
      entry.sprite.scale.copy(entry.sprite.userData.baseScale).multiplyScalar(pixelStableScale * (isHovered ? 1.18 : 1));
      entry.sprite.position.y = entry.sprite.userData.baseYOffset + (style.yOffsetPx + (isHovered ? 8 : 0)) * 0.012;
    });
  }

  estimateLabelBackgroundLuminance({ id }) {
    // Only the sun label sits on a bright glowing surface. Planet labels, including
    // Mercury near the sun, should stay bright against the dark space backdrop.
    return id === 'sun' ? 0.72 : 0.05;
  }

  updateCelestialState(dateLike) {
    const date = dateLike instanceof Date ? dateLike : new Date(dateLike);
    const solar = computeSolarState(date);
    this.simulationState = { date, solar };
    const earthOrbitRadius = this.planetConfigs.find((planet) => planet.id === 'earth')?.orbitRadius || 13.5;
    const earthOrbitAngle = planetAngleAt('earth', date);
    this.earthWorldPosition.set(Math.cos(earthOrbitAngle) * earthOrbitRadius, 0, Math.sin(earthOrbitAngle) * earthOrbitRadius);
    this.earthGroup.position.copy(this.earthWorldPosition);
    const sunToEarthDirection = this.earthWorldPosition.clone().normalize();
    const renderedSunDirection = directionWithSolarDeclination({
      x: -sunToEarthDirection.x,
      y: 0,
      z: -sunToEarthDirection.z,
    }, solar.declination);
    this.sunDirection.set(renderedSunDirection.x, renderedSunDirection.y, renderedSunDirection.z).normalize();
    const renderedEarthRotation = earthRotationAngleForSunDirection(solar.subsolarLongitude, this.sunDirection);

    this.sunLight.position.set(0, 0, 0);
    this.sunTarget.position.copy(this.earthWorldPosition);
    this.sunLight.target.updateMatrixWorld();
    this.sunGlow.position.set(0, 0, 0);
    this.sunMarker.position.set(0, 0, 0);

    if (this.earthDayNightShader) this.earthDayNightShader.uniforms.sunDirection.value.copy(this.sunDirection);
    this.earthSpinGroup.rotation.y = renderedEarthRotation;
    this.atmosphere.rotation.y = renderedEarthRotation * 0.92;
    this.terminatorLine.position.copy(this.earthWorldPosition);
    this.terminatorLine.quaternion.setFromUnitVectors(TERMINATOR_LOCAL_NORMAL, this.sunDirection);

    if (this.moonMesh) {
      const moonAngle = moonAngleAt(date);
      const moonOrbitRadius = this.moonMesh.userData.orbitRadius || MOON_MIN_ORBIT_RADIUS;
      this.moonMesh.position.set(Math.cos(moonAngle) * moonOrbitRadius, 0, Math.sin(moonAngle) * moonOrbitRadius);
      this.moonMesh.rotation.y = moonTidalLockRotationYAt(date);
      this.moonMesh.getWorldPosition(this.moonWorldPosition);
      this.moonSunDirection.copy(this.moonWorldPosition).multiplyScalar(-1).normalize();
      this.moonMesh.material.userData.moonSunDirection.copy(this.moonSunDirection);
      if (this.moonMesh.material.userData.shader) {
        this.moonMesh.material.userData.shader.uniforms.moonSunDirection.value.copy(this.moonSunDirection);
      }
    }

    this.planetObjects.forEach(({ config, mesh }) => {
      const angle = planetAngleAt(config.id, date);
      mesh.position.set(Math.cos(angle) * config.orbitRadius, 0, Math.sin(angle) * config.orbitRadius);
      mesh.userData.sunDirection.copy(mesh.position).multiplyScalar(-1).normalize();
      mesh.material.userData.planetSunDirection.copy(mesh.userData.sunDirection);
      if (mesh.material.userData.shader) {
        mesh.material.userData.shader.uniforms.planetSunDirection.value.copy(mesh.userData.sunDirection);
      }
      mesh.rotation.y = planetRotationAt(config, date);
      mesh.rotation.x = config.id === 'mars' ? 0.44 : 0.08;
    });
  }

  updateStats(delta, simulationState) {
    this.frameCount += 1;
    this.fpsAccumulator += delta;
    if (this.fpsAccumulator >= 0.5) {
      this.lastFps = Math.round(this.frameCount / this.fpsAccumulator);
      this.frameCount = 0;
      this.fpsAccumulator = 0;
    }

    const info = this.renderer.info;
    const distance = this.camera.position.distanceTo(this.controls.target);
    const status = this.getSimulationStatus();
    this.statsElements.fps && (this.statsElements.fps.textContent = String(this.lastFps || '--'));
    this.statsElements.calls && (this.statsElements.calls.textContent = String(info.render.calls));
    this.statsElements.distance && (this.statsElements.distance.textContent = `${distance.toFixed(distance > 10 ? 1 : 2)} units`);
    this.statsElements.bodies && (this.statsElements.bodies.textContent = String(this.registry.celestialBodies.size));
    this.statsElements.scale && (this.statsElements.scale.textContent = this.scalePreset.label);
    this.statsElements.simTime && (this.statsElements.simTime.textContent = simulationState.date.toLocaleString('zh-CN', { hour12: false }));
    this.statsElements.timeScale && (this.statsElements.timeScale.textContent = `${status.timeScale}×${status.paused ? ' / paused' : ''}`);
    this.statsElements.subsolar && (this.statsElements.subsolar.textContent = `${status.subsolar.latitudeDeg.toFixed(1)}°, ${status.subsolar.longitudeDeg.toFixed(1)}°`);
  }
}

export { SCALE_PRESETS, SOLAR_SYSTEM_BODIES };
