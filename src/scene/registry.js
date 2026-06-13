export class SceneExtensionRegistry {
  constructor() {
    this.celestialBodies = new Map();
    this.labels = new Map();
    this.earthLayers = new Map();
    this.uiControls = new Map();
    this.lights = new Set();
    this.debugObjects = new Set();

    this.bodyListeners = new Set();
    this.lightListeners = new Set();
    this.earthLayerListeners = new Set();
    this.labelsVisible = true;
  }

  addCelestialBody({ id, name, object3D, radius, position, color, metadata = {} }) {
    const bodyId = id || this.slugify(name || `body-${this.celestialBodies.size + 1}`);
    const entry = { id: bodyId, name: name || bodyId, object3D, radius, position, color, metadata };
    this.celestialBodies.set(bodyId, entry);
    this.bodyListeners.forEach((listener) => listener(entry));
    return entry;
  }

  getCelestialBody(id) {
    return this.celestialBodies.get(id);
  }

  addLabel({ id, text, position, object3D, metadata = {} }) {
    const labelId = id || this.slugify(text || `label-${this.labels.size + 1}`);
    const entry = { id: labelId, text, position, object3D, metadata };
    if (entry.object3D) entry.object3D.visible = this.labelsVisible;
    this.labels.set(labelId, entry);
    return entry;
  }

  setLabelsVisible(visible) {
    this.labelsVisible = Boolean(visible);
    this.labels.forEach((entry) => {
      if (entry.object3D) entry.object3D.visible = this.labelsVisible;
    });
  }

  registerLight(light) {
    this.lights.add(light);
    this.lightListeners.forEach((listener) => listener(light));
    return light;
  }

  addEarthLayer({ id, name, object3D, opacity = 1, metadata = {} }) {
    const layerId = id || this.slugify(name || `earth-layer-${this.earthLayers.size + 1}`);
    const entry = { id: layerId, name: name || layerId, object3D, opacity, metadata };
    this.earthLayers.set(layerId, entry);
    this.earthLayerListeners.forEach((listener) => listener(entry));
    return entry;
  }

  addUiControl({ id, name, mount, onChange, metadata = {} }) {
    const controlId = id || this.slugify(name || `ui-control-${this.uiControls.size + 1}`);
    const entry = { id: controlId, name: name || controlId, mount, onChange, metadata };
    this.uiControls.set(controlId, entry);
    return entry;
  }

  addDebugObject(object3D) {
    this.debugObjects.add(object3D);
    return object3D;
  }

  setDebugVisible(visible) {
    this.debugObjects.forEach((object) => {
      object.visible = visible;
    });
  }

  onBodyAdded(listener) {
    this.bodyListeners.add(listener);
    return () => this.bodyListeners.delete(listener);
  }

  onLightAdded(listener) {
    this.lightListeners.add(listener);
    return () => this.lightListeners.delete(listener);
  }

  onEarthLayerAdded(listener) {
    this.earthLayerListeners.add(listener);
    return () => this.earthLayerListeners.delete(listener);
  }

  slugify(value) {
    return String(value)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/gi, '-')
      .replace(/^-+|-+$/g, '') || `entry-${Date.now()}`;
  }
}
