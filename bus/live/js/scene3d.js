// three.js custom MapLibre layer: instanced low-poly buses and trees, sharing the map's depth
// buffer so buildings hide them correctly. When zoomed out, every bus is also drawn as a soft
// glowing point so the whole island reads as streams of light.
import * as THREE from 'three';

const MAX_BUSES = 6000;
const MAX_TREES = 14000;

export function createScene3D(map) {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f80, 1.6);
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-60, -90, 140);
  scene.add(hemi, sun);

  const busMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x000000 });

  // Glow points (one per bus) for the island view. Size is in CSS pixels × devicePixelRatio.
  const glowPos = new Float32Array(MAX_BUSES * 2 * 3);
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3).setUsage(THREE.DynamicDrawUsage));
  const glowMat = new THREE.PointsMaterial({
    size: 7, sizeAttenuation: false, map: glowSprite(), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xffc46b, opacity: 1,
  });
  const glow = new THREE.Points(glowGeo, glowMat);
  glow.frustumCulled = false;
  glow.renderOrder = 2;
  scene.add(glow);
  const sdMesh = new THREE.InstancedMesh(busGeometry(false), busMat, MAX_BUSES);
  const ddMesh = new THREE.InstancedMesh(busGeometry(true), busMat, MAX_BUSES);
  const treeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const treeMesh = new THREE.InstancedMesh(treeGeometry(), treeMat, MAX_TREES);
  for (const m of [sdMesh, ddMesh, treeMesh]) {
    m.frustumCulled = false;
    m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color(1, 1, 1));
    scene.add(m);
  }

  let origin = maplibregl.MercatorCoordinate.fromLngLat(map.getCenter(), 0);
  let scale = origin.meterInMercatorCoordinateUnits();
  let renderer;

  const tmp = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const white = new THREE.Color(1, 1, 1);
  const tint = new THREE.Color();

  const local = (lng, lat) => {
    const m = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
    return [(m.x - origin.x) / scale, (origin.y - m.y) / scale];
  };

  const layer = {
    id: 'sg-3d-objects',
    type: 'custom',
    renderingMode: '3d',
    onAdd(_map, gl) {
      renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    render(_gl, args) {
      const raw = args?.defaultProjectionData?.mainMatrix ?? args?.modelViewProjectionMatrix ?? args;
      const m = new THREE.Matrix4().fromArray(raw);
      const l = new THREE.Matrix4()
        .makeTranslation(origin.x, origin.y, origin.z)
        .scale(new THREE.Vector3(scale, -scale, scale));
      camera.projectionMatrix = m.multiply(l);
      renderer.resetState();
      renderer.render(scene, camera);
    },
  };

  return {
    layer,
    debug: { sdMesh, ddMesh, treeMesh, scene },
    /** Re-anchor the scene at the map centre (keeps float precision good while panning). */
    rebase() {
      origin = maplibregl.MercatorCoordinate.fromLngLat(map.getCenter(), 0);
      scale = origin.meterInMercatorCoordinateUnits();
    },
    /** buses: [{lng, lat, bearing, dd, tint?}]; size: exaggeration so they read when zoomed out. */
    setBuses(buses, size) {
      let ns = 0, nd = 0;
      scl.set(size, size, size);
      for (const b of buses) {
        const mesh = b.dd ? ddMesh : sdMesh;
        const i = b.dd ? nd++ : ns++;
        if (i >= MAX_BUSES) continue;
        const [x, y] = local(b.lng, b.lat);
        pos.set(x, y, 0);
        q.setFromAxisAngle(zAxis, (-b.bearing * Math.PI) / 180);
        mesh.setMatrixAt(i, tmp.compose(pos, q, scl));
        mesh.setColorAt(i, b.tint ? tint.set(b.tint) : white);
      }
      sdMesh.count = Math.min(ns, MAX_BUSES);
      ddMesh.count = Math.min(nd, MAX_BUSES);
      for (const m of [sdMesh, ddMesh]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
    /** trees: [{lng, lat, s (scale), c (THREE.Color)}] */
    setTrees(trees) {
      const n = Math.min(trees.length, MAX_TREES);
      for (let i = 0; i < n; i++) {
        const t = trees[i];
        const [x, y] = local(t.lng, t.lat);
        pos.set(x, y, 0);
        q.setFromAxisAngle(zAxis, t.r);
        scl.set(t.s, t.s, t.s);
        treeMesh.setMatrixAt(i, tmp.compose(pos, q, scl));
        treeMesh.setColorAt(i, t.c);
      }
      treeMesh.count = n;
      treeMesh.instanceMatrix.needsUpdate = true;
      if (treeMesh.instanceColor) treeMesh.instanceColor.needsUpdate = true;
    },
    setTreesVisible(v) { treeMesh.visible = v; },
    /** points: [{lng, lat}] drawn as glowing dots; opacity 0 hides them. */
    setGlow(points, { opacity = 1, size = 7, color } = {}) {
      const n = Math.min(points.length, MAX_BUSES * 2);
      for (let i = 0; i < n; i++) {
        const [x, y] = local(points[i].lng, points[i].lat);
        glowPos[i * 3] = x; glowPos[i * 3 + 1] = y; glowPos[i * 3 + 2] = 4;
      }
      glowGeo.setDrawRange(0, n);
      glowGeo.attributes.position.needsUpdate = true;
      glowMat.opacity = opacity;
      glowMat.size = size * (window.devicePixelRatio || 1);
      if (color) glowMat.color.set(color);
      glow.visible = opacity > 0.01 && n > 0;
    },
    setBusMeshesVisible(v) { sdMesh.visible = v; ddMesh.visible = v; },
    setLights({ hemiSky, hemiGround, hemiI, sunColor, sunI, busGlow = 0, glow: glowColor, tree = 1 }) {
      treeMat.color.setScalar(tree);
      hemi.color.set(hemiSky); hemi.groundColor.set(hemiGround); hemi.intensity = hemiI;
      sun.color.set(sunColor); sun.intensity = sunI;
      busMat.emissive.setScalar(busGlow); // buses lit from inside in the evening
      if (glowColor) glowMat.color.set(glowColor);
    },
  };
}

// ---------- Low-poly models (metres, z up, front = +y) ----------

function part(geo, [x, y, z], color, rot) {
  const g = geo.toNonIndexed();
  if (rot) g.applyMatrix4(rot);
  g.translate(x, y, z);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function merge(parts) {
  const total = parts.reduce((a, g) => a + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const arr = new Float32Array(total * 3);
    let o = 0;
    for (const g of parts) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    // The layer's matrix mirrors y (mercator y points south), which flips triangle winding.
    // Swap two corners of every triangle so outward faces stay front faces.
    for (let t = 0; t < arr.length; t += 9) {
      for (let c = 0; c < 3; c++) { const a = arr[t + 3 + c]; arr[t + 3 + c] = arr[t + 6 + c]; arr[t + 6 + c] = a; }
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, 3));
  }
  return out;
}

function busGeometry(double) {
  // Singapore bus in LTA "Lush Green": a touch shorter and boxier than life so it reads at map
  // scale; lime sweep at the back, black glazing, black LED sign with amber text, white roof.
  const L = 10, W = 2.8, base = 0.4, H = double ? 4.5 : 3.2;
  const green = 0x1f9a50, skirt = 0x1e4d2e, glass = 0x121619, roof = 0xf5f5f5, lime = 0xb8dc2e,
    tyre = 0x111111, amber = 0xffa81a, black = 0x050505;
  const box = (w, l, h) => new THREE.BoxGeometry(w, l, h);
  const parts = [
    part(box(W, L, H - base), [0, 0, base + (H - base) / 2], green),
    part(box(W * 1.004, L * 1.004, 0.35), [0, 0, base + 0.17], skirt),
    part(box(W * 1.01, L * 0.36, H * 0.6), [0, -L * 0.31, base + H * 0.33], lime), // rear sweep
    part(box(W * 0.96, L * 0.96, 0.12), [0, 0, H + 0.06], roof),
    part(box(W * 0.6, L * 0.4, 0.25), [0, L * 0.05, H + 0.2], 0xd9d9d9), // AC pod
    part(box(W * 0.9, 0.1, 0.25), [0, -L / 2 - 0.04, base + 0.35], 0xd8282a), // tail lights
    part(box(0.5, 0.1, 0.22), [-W / 2 + 0.4, L / 2 + 0.04, base + 0.35], 0xfff4c0), // headlights
    part(box(0.5, 0.1, 0.22), [W / 2 - 0.4, L / 2 + 0.04, base + 0.35], 0xfff4c0),
  ];
  if (double) {
    parts.push(
      part(box(W * 1.012, L * 0.94, 0.75), [0, 0, base + 1.45], glass),
      part(box(W * 1.012, L * 0.94, 0.85), [0, 0, base + 3.1], glass),
      part(box(W * 0.94, 0.08, 1.15), [0, L / 2 + 0.03, base + 3.15], glass), // upper panoramic window
      part(box(W * 0.8, 0.09, 0.38), [0, L / 2 + 0.05, base + 2.15], black), // LED sign between decks
      part(box(W * 0.55, 0.1, 0.16), [0, L / 2 + 0.06, base + 2.15], amber),
      part(box(W * 0.94, 0.08, 0.9), [0, L / 2 + 0.03, base + 1.25], glass),
    );
  } else {
    parts.push(
      part(box(W * 1.012, L * 0.94, H - base - 1.45), [0, 0, base + 1.0 + (H - base - 1.45) / 2], glass),
      part(box(W * 0.84, 0.09, 0.4), [0, L / 2 + 0.05, H - 0.35], black), // LED destination sign
      part(box(W * 0.58, 0.1, 0.17), [0, L / 2 + 0.06, H - 0.35], amber),
      part(box(W * 0.94, 0.08, 1.35), [0, L / 2 + 0.03, base + 1.4], glass),
    );
  }
  const wheelRot = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
  const wheel = new THREE.CylinderGeometry(0.55, 0.55, 0.34, 12);
  for (const sx of [-1, 1]) for (const y of [L * 0.3, -L * 0.3]) {
    parts.push(part(wheel, [sx * (W / 2 - 0.06), y, 0.55], tyre, wheelRot));
  }
  return merge(parts);
}

function treeGeometry() {
  // Rain-tree silhouette: short trunk, wide flat crown (Singapore's roadside trees).
  const upright = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const crown = new THREE.IcosahedronGeometry(1, 1);
  crown.scale(3.6, 3.6, 2.2);
  const crown2 = new THREE.IcosahedronGeometry(1, 0);
  crown2.scale(2.4, 2.4, 1.8);
  return merge([
    part(new THREE.CylinderGeometry(0.28, 0.4, 5, 6), [0, 0, 2.5], 0x6b4f36, upright),
    part(crown, [0, 0, 6.2], 0xffffff),
    part(crown2, [0.8, -0.6, 7.6], 0xf2f2f2),
  ]);
}

function glowSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
