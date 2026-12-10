// Real, high-detail car models (glTF). Procedural cars are used until these finish loading.
// Models: Ferrari 458 (three.js examples) and the vinish.dev "Realistic Cars" set (CC BY 4.0,
// https://vinish.dev/free-3d-models/), simplified + meshopt-compressed for the web.
import * as THREE from 'three';
import { WHEELS } from './data.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const CARS = new URL('../assets/cars/', import.meta.url).href;
const V = (file, paint) => ({ url: CARS + file + '.glb', lod: CARS + 'lod/' + file + '.glb', front: 1, paint });
const SRC = {
  ferrari: { url: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/ferrari.glb', ao: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/ferrari_ao.png', front: -1, paint: 'Body_Color' },
  muscle: V('muscle-coupe', 'Paint_Orange'),
  gt: V('grand-tourer', 'Paint_Maroon'),
  supercar: V('mid-engine-supercar', 'Paint_Yellow'),
  rearcoupe: V('rear-engine-sports-coupe', 'Paint_Green'),
  exec: V('executive-sedan', 'Paint_Blue'),
  sport: V('sport-sedan', 'Paint_Grey'),
  hatch: V('hot-hatchback', 'Paint_Red'),
  ev: V('electric-fastback', 'Paint_Teal'),
  suv: V('luxury-suv', 'Paint_Pearl'),
  offroad: V('boxy-off-roader', 'Paint_Sand'),
  limo: V('luxury-limousine', 'Paint_Champagne'),
  retro: V('retro-city-car', 'Paint_Mint'),
};
export const REAL_CREDIT = 'Car models: "Realistic Cars" by vinish.dev (CC BY 4.0) · Ferrari 458 from three.js examples';
const templates = {};
const lods = {};
let loading = null;

export function realCarReady(id) { return !!templates[id]; }
export function realLodReady(id) { return !!lods[id]; }

function makeLoader() {
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
  const loader = new GLTFLoader(); loader.setDRACOLoader(draco); loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}
const loadGLB = (loader, url) => new Promise((res) => loader.load(url, (g) => res(g), undefined, (e) => { console.warn('car load failed', url, e && e.message); res(null); }));

function measure(scene) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  return { len: Math.max(size.x, size.z), wid: Math.min(size.x, size.z), h: size.y };
}

// Loads LODs first (so parked cars and traffic upgrade quickly), then the full-detail models.
// opts.full: false to skip the high-detail set (low quality); onLod fires once the LODs are in.
export function loadRealCars(opts = {}) {
  if (loading) return loading;
  const loader = makeLoader();
  const tl = new THREE.TextureLoader();
  const ids = Object.keys(SRC);
  loading = (async () => {
    if (opts.lod !== false) {
      await Promise.all(ids.filter((id) => SRC[id].lod).map(async (id) => {
        const g = await loadGLB(loader, opts.lite ? SRC[id].lod.replace('/lod/', '/lod2/') : SRC[id].lod);
        if (g) lods[id] = { scene: g.scene, src: SRC[id], dims: measure(g.scene) };
      }));
      opts.onLod && opts.onLod();
    }
    // full models: player/showroom quality. Load a few at a time.
    const queue = ids.slice();
    const work = async () => {
      while (queue.length) {
        const id = queue.shift(); const s = SRC[id];
        const g = await loadGLB(loader, s.url);
        if (!g) continue;
        const ao = s.ao ? tl.load(s.ao) : null;
        if (ao) ao.colorSpace = THREE.SRGBColorSpace;
        templates[id] = { scene: g.scene, ao, src: s, dims: measure(g.scene) };
        opts.onModel && opts.onModel(id);
      }
    };
    await Promise.all([work(), work(), work()]);
    return true;
  })();
  return loading;
}

let shadowTex = null;
function contactShadow() {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    x.fillStyle = `rgba(0,0,0,${0.05 + t * 0.05})`;
    const w = 118 - t * 46, h = 246 - t * 50;
    const r = 30 - t * 12;
    x.beginPath(); x.roundRect((128 - w) / 2, (256 - h) / 2, w, h, r); x.fill();
  }
  shadowTex = new THREE.CanvasTexture(c); shadowTex.colorSpace = THREE.SRGBColorSpace;
  return shadowTex;
}

const isHeadLamp = (n) => n === 'Projector_Glass' || n === 'Turn_Signal_LED' || n === 'LED' || n === 'Projector';
const isTailLamp = (n) => n === 'Taillight_Glass' || n === 'LED_Red' || n === 'Lens_Red';
const isGlass = (n) => n === 'Glass_Gray' || n === 'Glass';
const isRim = (n) => /^Alloy|metal_gray|metal_chrome/.test(n || '');
const fitScale = (spec, dims) => THREE.MathUtils.clamp(spec.len / dims.len, 0.86, 1.14);

// returns a root compatible with the procedural cars:
// root.children[0] = body group (+X forward inside, so rotation.z pitches / rotation.x rolls like procedural cars)
// root.userData.wheels = [{pivot, spin, front, r}]
export function buildRealCar(spec, cust, { paintMaterial, M, tints }) {
  const T = templates[spec.model3d];
  if (!T) return null;
  const model = T.scene.clone(true);
  const paint = paintMaterial(cust.paint || spec.color, cust.finish || 'gloss');
  const tint = tints.find((t) => t.id === cust.tint) || tints[0];
  const wsel = (cust.wheels && cust.wheels !== 'factory') ? WHEELS.find((w) => w.id === cust.wheels) : null;
  const wheelsSrc = [];
  const dk = Math.min(1, Math.max(0, ((tint.op ?? 0.55) - 0.55) / 0.37));
  const glassMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0x8e989f).lerp(new THREE.Color(0x07090b), dk), metalness: 0.1, roughness: 0.03, transparent: true, opacity: tint.op ?? 0.6, envMapIntensity: 1.8, clearcoat: 1, clearcoatRoughness: 0.02 });
  const rimMat = wsel ? new THREE.MeshPhysicalMaterial({ color: new THREE.Color(wsel.rim), metalness: wsel.chrome ? 1 : 0.75, roughness: wsel.chrome ? 0.06 : 0.28, clearcoat: 0.6, envMapIntensity: 1.4 }) : null;
  model.traverse((o) => {
    if (/^wheel_(fl|fr|rl|rr)$/i.test(o.name)) wheelsSrc.push(o);
    if (!o.isMesh) return;
    const n = o.material.name;
    if (n === T.src.paint) o.material = paint;
    else if (isTailLamp(n)) o.material = M.tail;
    else if (isHeadLamp(n)) o.material = M.head;
    else if (isGlass(n)) { o.material = glassMat; o.castShadow = false; }
    else if (rimMat && isRim(n)) o.material = rimMat;
    else if (o.material.isMeshStandardMaterial) {
      o.material = o.material.clone();
      o.material.envMapIntensity = /Chrome|Alloy|Mesh_Chrome|Steel|Alu/.test(n) ? 1.6 : 1.15;
    }
    if (o.material !== glassMat) o.castShadow = true;
    o.receiveShadow = false;
  });
  const s = fitScale(spec, T.dims);
  // model frame (+Z or -Z forward) -> body frame (+X forward)
  const toBody = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2 + (T.src.front < 0 ? Math.PI : 0));
  const body = new THREE.Group();
  body.rotation.y = -Math.PI / 2; // body frame +X -> root +Z
  const holder = new THREE.Group();
  holder.quaternion.copy(toBody);
  holder.scale.setScalar(s);
  holder.add(model);
  body.add(holder);
  model.updateMatrixWorld(true);
  const wheels = [];
  for (const w of wheelsSrc) {
    const p = w.position.clone().multiplyScalar(s).applyQuaternion(toBody);
    const q = toBody.clone().multiply(w.quaternion);
    const r = Math.max(0.25, w.position.y) * s;
    w.removeFromParent();
    const pivot = new THREE.Group(); pivot.position.copy(p);
    const spin = new THREE.Group(); // game spins about local z (body frame lateral axis)
    w.position.set(0, 0, 0); w.quaternion.copy(q); w.scale.multiplyScalar(s);
    spin.add(w); pivot.add(spin); body.add(pivot);
    wheels.push({ pivot, spin, front: p.x > 0, side: Math.sign(p.z), r });
  }
  // contact shadow
  const L = T.dims.len * s, W = T.dims.wid * s;
  const shadow = T.ao
    ? new THREE.Mesh(new THREE.PlaneGeometry(0.655 * 4, 1.3 * 4), new THREE.MeshBasicMaterial({ map: T.ao, blending: THREE.MultiplyBlending, toneMapped: false, transparent: true, premultipliedAlpha: true, depthWrite: false }))
    : new THREE.Mesh(new THREE.PlaneGeometry(W * 1.12, L * 1.06), new THREE.MeshBasicMaterial({ map: contactShadow(), blending: THREE.MultiplyBlending, toneMapped: false, transparent: true, premultipliedAlpha: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012; shadow.renderOrder = 2;
  const root = new THREE.Group();
  root.add(body, shadow);
  root.userData = { spec, wheels, paint, len: spec.len, wid: spec.wid, body: { real: true }, real: true };
  return root;
}

// ---------- LOD bake for instanced fleets (parked cars / traffic) ----------
const avgCache = new WeakMap();
function texAverage(tex) {
  if (!tex || !tex.image) return null;
  if (avgCache.has(tex)) return avgCache.get(tex);
  let col = null;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 4;
    const x = c.getContext('2d'); x.drawImage(tex.image, 0, 0, 4, 4);
    const d = x.getImageData(0, 0, 4, 4).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    col = new THREE.Color().setRGB(r / 16 / 255, g / 16 / 255, b / 16 / 255, THREE.SRGBColorSpace);
  } catch (e) { col = null; }
  avgCache.set(tex, col);
  return col;
}
const DROP = /^(Seat|Carpet|Headliner|Screens|Screen_Edge|Speaker|Belt|Pedal|Wood|Skin|Spring|Damper|Chassis|Bolt|Pad|Disc_Hat|Under)/;
function floatGeo(src, matrix, color) {
  const g = new THREE.BufferGeometry();
  const pa = src.attributes.position, na = src.attributes.normal;
  const n = pa.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = pa.getX(i); pos[i * 3 + 1] = pa.getY(i); pos[i * 3 + 2] = pa.getZ(i);
    if (na) { nor[i * 3] = na.getX(i); nor[i * 3 + 1] = na.getY(i); nor[i * 3 + 2] = na.getZ(i); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (src.index) g.setIndex(Array.from(src.index.array));
  g.applyMatrix4(matrix);
  if (!na) g.computeVertexNormals();
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = color.r; c[i * 3 + 1] = color.g; c[i * 3 + 2] = color.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g.index ? g.toNonIndexed() : g;
}
let lodMats = null;
function lodMaterials(M) {
  if (lodMats) return lodMats;
  lodMats = {
    misc: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05, envMapIntensity: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 1, envMapIntensity: 1.5 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x1b2026, metalness: 0.2, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.8 }),
  };
  return lodMats;
}
const bakeCache = new Map();
// returns [{geo, mat}] in game orientation (+Z forward), ground at y=0
export function bakeRealLOD(spec, { M, paintWhite, mergeGeometries }) {
  const key = spec.id;
  if (bakeCache.has(key)) return bakeCache.get(key);
  const T = lods[spec.model3d];
  if (!T) return null;
  const LM = lodMaterials(M);
  const s = fitScale(spec, T.dims);
  const pre = new THREE.Matrix4().makeRotationY(T.src.front < 0 ? Math.PI : 0).multiply(new THREE.Matrix4().makeScale(s, s, s));
  T.scene.updateMatrixWorld(true);
  const groups = new Map();
  const add = (mat, g) => { if (!groups.has(mat)) groups.set(mat, []); groups.get(mat).push(g); };
  const white = new THREE.Color(1, 1, 1);
  T.scene.traverse((o) => {
    if (!o.isMesh) return;
    const mt = o.material, n = mt.name || '';
    if (DROP.test(n)) return;
    const m = new THREE.Matrix4().multiplyMatrices(pre, o.matrixWorld);
    let col = (mt.color ? mt.color.clone() : white.clone());
    if (mt.map) { const a = texAverage(mt.map); if (a) col.multiply(a); }
    if (/Tyre|Tread|Sidewall|Rubber/.test(n)) col.setRGB(0.03, 0.03, 0.03);
    let target;
    if (n === T.src.paint) { target = paintWhite; col = white; }
    else if (isGlass(n)) target = LM.glass;
    else if (isTailLamp(n) || n === 'Lamp_RedDark') target = M.tail;
    else if (isHeadLamp(n)) target = M.head;
    else if (/Chrome|Alloy|Alu|Steel|Reflector|Disc|Exhaust|Mesh_Chrome/.test(n) || (mt.metalness > 0.7)) target = LM.metal;
    else target = LM.misc;
    add(target, floatGeo(o.geometry, m, col));
  });
  const parts = [];
  for (const [mat, list] of groups) {
    const keep = list.map((g) => { if (mat !== LM.misc && mat !== LM.metal) g.deleteAttribute('color'); return g; });
    parts.push({ geo: mergeGeometries(keep), mat });
  }
  bakeCache.set(key, parts);
  return parts;
}
