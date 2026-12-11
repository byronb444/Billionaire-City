// Procedural vehicle models built from extruded side profiles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';
import { WHEELS, FINISHES, TINTS } from './data.js';
import { buildRealCar, realCarReady, realLodReady, bakeRealLOD } from './realcars.js';
import { applyMods, buildRimFace, carbonTex } from './carmods.js';

const BODY = {
  sedan:     { clear: 0.3, wr: 0.34, belt: 0.98, roof: 1.45, hood: 0.9, nose: 0.72, trunk: 0.98, cabR: -0.31, roofR: -0.17, roofF: 0.07, cabF: 0.22, wb: 0.31, cabW: 0.84 },
  coupe:     { clear: 0.26, wr: 0.35, belt: 0.92, roof: 1.32, hood: 0.86, nose: 0.66, trunk: 0.92, cabR: -0.33, roofR: -0.13, roofF: 0.02, cabF: 0.17, wb: 0.31, cabW: 0.8 },
  midengine: { clear: 0.22, wr: 0.35, belt: 0.86, roof: 1.17, hood: 0.72, nose: 0.52, trunk: 0.9, cabR: -0.2, roofR: -0.07, roofF: 0.09, cabF: 0.3, wb: 0.3, cabW: 0.76 },
  suv:       { clear: 0.42, wr: 0.44, belt: 1.28, roof: 1.9, hood: 1.22, nose: 1.05, trunk: 1.28, cabR: -0.47, roofR: -0.45, roofF: 0.07, cabF: 0.2, wb: 0.32, cabW: 0.9 },
  pickup:    { clear: 0.45, wr: 0.44, belt: 1.25, roof: 1.92, hood: 1.24, nose: 1.08, trunk: 1.2, cabR: -0.1, roofR: -0.09, roofF: 0.12, cabF: 0.22, wb: 0.34, cabW: 0.88, bed: true },
  muscle:    { clear: 0.28, wr: 0.36, belt: 0.98, roof: 1.36, hood: 0.94, nose: 0.82, trunk: 0.96, cabR: -0.3, roofR: -0.15, roofF: 0.02, cabF: 0.14, wb: 0.31, cabW: 0.82 },
};

const shared = {};
function mats() {
  if (shared.glass) return shared;
  shared.glass = new THREE.MeshPhysicalMaterial({
    color: 0x0a1218, metalness: 0.15, roughness: 0.03, transparent: true, opacity: 0.55,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.85, reflectivity: 0.7,
  });
  shared.glassTint = new THREE.MeshPhysicalMaterial({
    color: 0x040608, metalness: 0.15, roughness: 0.03, transparent: true, opacity: 0.88,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7,
  });
  shared.trim = new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.5, metalness: 0.25 });
  shared.chrome = new THREE.MeshStandardMaterial({ color: 0xeaf0f4, roughness: 0.06, metalness: 1, envMapIntensity: 1.4 });
  shared.tire = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.94 });
  shared.head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 1.35, roughness: 0.08 });
  shared.tail = new THREE.MeshStandardMaterial({ color: 0x7a0000, emissive: 0xff1a10, emissiveIntensity: 0.65, roughness: 0.18 });
  shared.plate = new THREE.MeshStandardMaterial({ color: 0xf1f1ea, roughness: 0.48 });
  shared.interior = new THREE.MeshStandardMaterial({ color: 0x22201d, roughness: 0.82 });
  shared.bedLiner = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.96 });
  shared.under = new THREE.MeshStandardMaterial({ color: 0x090909, roughness: 1 });
  return shared;
}
export function vehicleMaterials() { return mats(); }

const paintCache = new Map();
export function paintMaterial(hex, finishId = 'gloss') {
  const key = hex + finishId;
  if (paintCache.has(key)) return paintCache.get(key);
  const f = FINISHES.find((x) => x.id === finishId) || FINISHES[0];
  // higher-quality paint response: stronger clearcoat, better env response, subtle sheen
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    roughness: f.rough,
    metalness: f.metal || 0.18,
    clearcoat: Math.max(f.clear || 0, 0.85),
    clearcoatRoughness: Math.min(f.clearRough || 0.05, 0.08),
    envMapIntensity: 1.45,
    sheen: f.sheen || 0.15,
    sheenColor: new THREE.Color(0xffffff),
    sheenRoughness: 0.28,
    reflectivity: 0.55,
  });
  if (f.chrome) {
    m.color.set(hex).lerp(new THREE.Color(0xffffff), 0.38);
    m.envMapIntensity = 2.45;
    m.metalness = 1;
    m.roughness = 0.05;
    m.clearcoat = 1;
  }
  if (f.candy) {
    m.color.set(hex).multiplyScalar(0.72);
    m.sheen = 0.72;
    m.sheenColor = new THREE.Color(hex);
    m.envMapIntensity = 1.75;
  }
  if (f.irid) {
    m.iridescence = 1;
    m.iridescenceIOR = 1.75;
    m.iridescenceThicknessRange = [220, 950];
  }
  if (f.carbon) {
    m.map = carbonTex();
    m.color.set(0xffffff).lerp(new THREE.Color(hex), 0.1);
  }
  if (f.camo) {
    const t = T.makeCamo(f.camo);
    t.repeat.set(0.35, 0.35);
    m.map = t;
    m.color.set(0xffffff).lerp(new THREE.Color(hex), 0.16);
  }
  m.userData.isPaint = true;
  paintCache.set(key, m);
  return m;
}

function bodyShape(L, p, spec) {
  const s = new THREE.Shape();
  const X = (f) => f * L;
  const wf = X(p.wb), wr = -X(p.wb), ar = p.wr + 0.09, cy = p.wr;
  const bot = p.clear;
  s.moveTo(X(0.5) - 0.05, bot + 0.05);
  s.lineTo(wf + ar, bot);
  s.lineTo(wf + ar, cy);
  s.absarc(wf, cy, ar, 0, Math.PI, false);
  s.lineTo(wf - ar, bot);
  s.lineTo(wr + ar, bot);
  s.lineTo(wr + ar, cy);
  s.absarc(wr, cy, ar, 0, Math.PI, false);
  s.lineTo(wr - ar, bot);
  s.lineTo(X(-0.5) + 0.04, bot + 0.06);
  // rear
  const tr = p.trunk;
  s.lineTo(X(-0.5), tr - 0.28);
  s.quadraticCurveTo(X(-0.5), tr - 0.04, X(-0.47), tr);
  if (p.bed) {
    s.lineTo(X(p.cabR) - 0.05, tr);
  } else if (spec.fastback) {
    s.lineTo(X(p.cabR + 0.04), p.belt);
  } else {
    s.lineTo(X(p.cabR), p.belt);
  }
  // front: hood to nose
  s.lineTo(X(p.cabF), p.belt);
  const wedge = spec.wedge || spec.body === 'midengine';
  s.quadraticCurveTo(X(0.36), p.hood + 0.02, X(0.45), wedge ? p.nose + 0.08 : p.hood - 0.04);
  s.quadraticCurveTo(X(0.5), p.nose, X(0.5), p.nose - (wedge ? 0.08 : 0.18));
  s.lineTo(X(0.5) - 0.02, bot + 0.12);
  return s;
}

function cabinShape(L, p, spec) {
  const s = new THREE.Shape();
  const X = (f) => f * L;
  const rr = spec.fastback || spec.rear ? p.roofR + 0.03 : p.roofR;
  s.moveTo(X(spec.fastback ? -0.42 : p.cabR), p.belt - 0.02);
  if (spec.fastback || spec.rear) s.quadraticCurveTo(X(p.roofR - 0.08), p.roof - 0.02, X(rr), p.roof);
  else s.lineTo(X(rr), p.roof);
  s.lineTo(X(p.roofF), p.roof);
  s.quadraticCurveTo(X(p.roofF + 0.04), p.roof - 0.04, X(p.cabF), p.belt - 0.02);
  s.closePath();
  return { shape: s, rr };
}

function extrude(shape, depth, bevel = 0.05, seg = 3) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: seg, curveSegments: 14 });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return g;
}

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

function beam(a, b, thick, width, mat) {
  // box spanning a->b in XY plane, centered on z=0 with given z width
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, thick, width), mat);
  m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0);
  m.rotation.z = Math.atan2(dy, dx);
  return m;
}

const rimCache = new Map();
function rimMaterial(W) {
  if (!rimCache.has(W.id)) { const m = new THREE.MeshStandardMaterial({ color: W.rim, metalness: W.chrome ? 1 : 0.85, roughness: W.chrome ? 0.08 : 0.3 }); m.userData.isRim = true; rimCache.set(W.id, m); }
  return rimCache.get(W.id);
}

export function buildWheel(r, w, wheelId = 'factory') {
  const M = mats();
  const W = WHEELS.find((x) => x.id === wheelId) || WHEELS[0];
  const rr = W.big ? r * 1.12 : r;
  const spin = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, w, 28), M.tire);
  tire.rotation.x = Math.PI / 2;
  spin.add(tire);
  // sidewall bulge
  const tor = new THREE.Mesh(new THREE.TorusGeometry(rr * 0.86, rr * 0.16, 8, 28), M.tire);
  tor.position.z = w * 0.42; spin.add(tor);
  const rimMat = rimMaterial(W);
  const rimR = rr * (W.big ? 0.6 : 0.72);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, w * 0.9, 24, 1, true), rimMat);
  barrel.rotation.x = Math.PI / 2; spin.add(barrel);
  const face = buildRimFace(rimR, W); face.position.z = w * 0.46;
  face.traverse((o) => { if (o.isMesh && o.material !== rimMat) o.material.userData.isRimFace = true; });
  // brake disc / caliper visible through spokes
  if (!M.disc) M.disc = new THREE.MeshStandardMaterial({ color: 0x55585c, metalness: 0.8, roughness: 0.4 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.8, rimR * 0.8, 0.03, 20), M.disc);
  disc.rotation.x = Math.PI / 2; disc.position.z = w * 0.25; spin.add(disc);
  spin.add(face);
  return { spin, radius: rr };
}

// Build a full vehicle. Returns { root, body (rotated container), wheels, paint, parts }
export function buildCar(spec, cust = {}) {
  const M = mats();
  if (spec.model3d && realCarReady(spec.model3d)) {
    const real = buildRealCar(spec, cust, { paintMaterial, M, tints: TINTS });
    if (real) return applyMods(real, spec, cust);
  }
  const p = BODY[spec.body] || BODY.sedan;
  const L = spec.len, Wd = spec.wid;
  const paint = paintMaterial(cust.paint || spec.color, cust.finish || 'gloss');
  const tint = TINTS.find((t) => t.id === cust.tint) || TINTS[0];
  const glass = (tint.op || 0) > 0.7 ? M.glassTint : M.glass;
  const X = (f) => f * L;
  const g = new THREE.Group(); // built along +X forward
  // body
  const body = new THREE.Mesh(extrude(bodyShape(L, p, spec), Wd, 0.09, 4), paint);
  g.add(body);
  // undercarriage
  g.add(box(L * 0.92, 0.12, Wd * 0.86, M.under, 0, p.clear + 0.04, 0));
  // cabin glass
  const cw = Wd * p.cabW;
  const cab = cabinShape(L, p, spec);
  const glassMesh = new THREE.Mesh(extrude(cab.shape, cw, 0.04, 2), glass);
  g.add(glassMesh);
  // interior silhouette (seats) so glass doesn't look empty
  const seatH = 0.5;
  for (const sz of [-cw * 0.22, cw * 0.22]) {
    const seat = box(0.45, seatH, 0.45, M.interior, X((p.roofR + p.roofF) / 2) - 0.1, p.belt + 0.05, sz);
    g.add(seat);
  }
  // roof panel
  const roofLen = X(p.roofF) - X(cab.rr) + 0.06;
  const roof = new THREE.Mesh(extrude(roundedRect(roofLen, 0.07, 0.03), cw + 0.02, 0.03, 2), paint);
  roof.position.set((X(p.roofF) + X(cab.rr)) / 2, p.roof - 0.03, 0);
  g.add(roof);
  // pillars
  const aBase = new THREE.Vector2(X(p.cabF) - 0.04, p.belt);
  const aTop = new THREE.Vector2(X(p.roofF) + 0.02, p.roof - 0.02);
  const cBase = new THREE.Vector2(X(spec.fastback ? -0.42 : p.cabR) + 0.04, p.belt);
  const cTop = new THREE.Vector2(X(cab.rr) - 0.02, p.roof - 0.02);
  for (const side of [-1, 1]) {
    const z = side * (cw / 2 + 0.005);
    const a = beam(aBase, aTop, 0.08, 0.05, paint); a.position.z = z; g.add(a);
    const c = beam(cBase, cTop, spec.body === 'suv' ? 0.18 : 0.14, 0.05, paint); c.position.z = z; g.add(c);
    const bx = X((cab.rr + p.roofF) / 2) + (spec.body === 'suv' ? 0.4 : 0.05);
    const b = box(0.09, p.roof - p.belt, 0.05, M.trim, bx, (p.roof + p.belt) / 2, z); g.add(b);
    if (spec.body === 'suv' || spec.body === 'pickup') {
      const d = box(0.09, p.roof - p.belt, 0.05, M.trim, X(p.roofR) + 0.75, (p.roof + p.belt) / 2, z);
      if (spec.body === 'suv') g.add(d);
    }
    // mirrors
    const mir = box(0.16, 0.11, 0.2, paint, X(p.cabF) - 0.18, p.belt + 0.1, side * (Wd / 2 + 0.08));
    g.add(mir);
    // door seams + handle
    const doorX = X((p.cabR + p.cabF) / 2);
    g.add(box(0.015, (p.belt - p.clear) * 0.7, 0.01, M.trim, doorX + 0.45, (p.belt + p.clear) / 2 + 0.05, side * (Wd / 2 + 0.002)));
    g.add(box(0.015, (p.belt - p.clear) * 0.7, 0.01, M.trim, X(p.cabF) - 0.05, (p.belt + p.clear) / 2 + 0.05, side * (Wd / 2 + 0.002)));
    g.add(box(0.16, 0.035, 0.03, M.chrome, doorX + 0.25, p.belt - 0.14, side * (Wd / 2 + 0.01)));
    // side skirt
    g.add(box(L * 0.42, 0.08, 0.04, M.trim, 0, p.clear + 0.06, side * (Wd / 2 - 0.02)));
  }
  // front details
  const fx = X(0.5);
  const wedge = spec.wedge || spec.body === 'midengine';
  const lightY = wedge ? p.nose - 0.02 : p.nose - 0.06;
  for (const side of [-1, 1]) {
    const hl = box(0.1, spec.body === 'suv' || spec.body === 'pickup' ? 0.14 : 0.09, Wd * 0.2, M.head, fx - 0.06, lightY, side * Wd * 0.34);
    if (spec.body === 'muscle' && !spec.fastback) {
      const round = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 16), M.head);
      round.rotation.z = Math.PI / 2; round.position.set(fx - 0.04, lightY, side * Wd * 0.36); g.add(round);
    } else g.add(hl);
    // DRL strip
    g.add(box(0.05, 0.02, Wd * 0.18, M.head, fx - 0.08, lightY - 0.08, side * Wd * 0.33));
    // taillights
    const tl = box(0.06, 0.1, Wd * (spec.body === 'muscle' ? 0.22 : 0.26), M.tail, X(-0.5) + 0.01, p.trunk - 0.14, side * Wd * 0.33);
    g.add(tl);
    // exhaust
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 10), M.chrome);
    ex.rotation.z = Math.PI / 2; ex.position.set(X(-0.5) - 0.02, p.clear + 0.1, side * Wd * 0.28); g.add(ex);
  }
  // full-width tail strip for modern cars
  if (spec.body !== 'muscle') g.add(box(0.04, 0.03, Wd * 0.5, M.tail, X(-0.5) + 0.0, p.trunk - 0.12, 0));
  // grille
  const grilleH = spec.body === 'suv' || spec.body === 'pickup' ? 0.42 : wedge ? 0.12 : 0.2;
  const grille = box(0.05, grilleH, Wd * (spec.lux ? 0.42 : 0.5), spec.lux ? M.chrome : M.trim, fx - 0.03, p.clear + 0.22 + grilleH / 2 - 0.05, 0);
  g.add(grille);
  if (spec.lux) g.add(box(0.06, 0.02, Wd * 0.44, M.chrome, fx - 0.02, p.clear + 0.22 + grilleH, 0));
  // bumpers
  g.add(box(0.12, 0.16, Wd * 0.96, M.trim, fx - 0.06, p.clear + 0.1, 0));
  g.add(box(0.12, 0.16, Wd * 0.96, M.trim, X(-0.5) + 0.05, p.clear + 0.12, 0));
  // plates
  g.add(box(0.02, 0.15, 0.32, M.plate, X(-0.5) - 0.01, p.trunk - 0.36, 0));
  g.add(box(0.02, 0.12, 0.3, M.plate, fx + 0.0, p.clear + 0.16, 0));
  // pickup bed
  if (p.bed) {
    const bedLen = X(p.cabR) - X(-0.5) - 0.1;
    g.add(box(bedLen, 0.05, Wd * 0.84, M.bedLiner, X(-0.5) + bedLen / 2 + 0.06, p.trunk - 0.02, 0));
    g.add(box(bedLen, 0.4, Wd * 0.8, M.bedLiner, X(-0.5) + bedLen / 2 + 0.06, p.trunk - 0.23, 0));
  }
  // hood scoop for muscle
  if (spec.body === 'muscle') g.add(box(0.5, 0.06, 0.36, M.trim, X(0.3), p.belt + 0.03, 0));
  // roof rails for SUV
  if (spec.body === 'suv' && !spec.lux) for (const s of [-1, 1]) g.add(box(X(p.roofF - p.roofR) * 0.9, 0.05, 0.05, M.trim, X((p.roofF + p.roofR) / 2), p.roof + 0.06, s * cw * 0.42));
  if (spec.boxy) { // spare tire for wrangler
    const spare = buildWheel(p.wr * 0.9, 0.26, 'offroad').spin;
    spare.rotation.y = -Math.PI / 2; spare.position.set(X(-0.5) - 0.15, p.trunk - 0.1, 0); g.add(spare);
  }
  // wheels
  const wheels = [];
  const wheelW = spec.body === 'suv' || spec.body === 'pickup' ? 0.3 : 0.26;
  for (const fx2 of [1, -1]) for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    const wb = buildWheel(p.wr, wheelW, cust.wheels || 'factory');
    if (side < 0) wb.spin.rotation.y = Math.PI; // rim face outward
    const holder = new THREE.Group(); holder.add(wb.spin);
    pivot.add(holder);
    pivot.position.set(fx2 * X(p.wb), wb.radius, side * (Wd / 2 - wheelW / 2 + 0.03));
    g.add(pivot);
    wheels.push({ pivot, spin: holder, front: fx2 > 0, side, r: wb.radius });
  }
  // shadow / shading flags
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  glassMesh.castShadow = false;
  // rotate +X forward -> +Z forward
  const root = new THREE.Group();
  g.rotation.y = -Math.PI / 2;
  root.add(g);
  // wheel radius may be larger with off-road
  const lift = wheels[0].r - p.wr;
  g.position.y = Math.max(0, lift);
  root.userData = { spec, wheels, paint, len: L, wid: Wd, body: p };
  return applyMods(root, spec, cust);
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

// Bake a car into a few merged meshes (for traffic / parked / showroom background) — far fewer draw calls.
const bakedCache = new Map();
export function bakedCar(spec, colorHex, instanced = false) {
  if (!instanced && spec.model3d && realCarReady(spec.model3d)) return buildCar(spec, { paint: colorHex });
  const key = spec.id + colorHex;
  let parts = bakedCache.get(key);
  if (!parts) {
    const src = buildCar(spec, { paint: colorHex });
    src.updateMatrixWorld(true);
    const groups = new Map();
    src.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      const ng = g.index ? g.toNonIndexed() : g;
      for (const k of Object.keys(ng.attributes)) if (!['position', 'normal', 'uv'].includes(k)) ng.deleteAttribute(k);
      if (!ng.attributes.uv) ng.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
      const M = mats();
      let mat = o.material;
      if (mat === M.tire || mat === M.under || mat === M.interior || mat === M.bedLiner || mat === M.disc) mat = M.trim;
      if (mat === M.plate) mat = M.chrome;
      if (!groups.has(mat)) groups.set(mat, []);
      groups.get(mat).push(ng);
    });
    parts = [];
    for (const [m, list] of groups) parts.push({ geo: mergeGeometries(list), mat: m });
    bakedCache.set(key, parts);
  }
  const root = new THREE.Group();
  for (const pt of parts) {
    const mesh = new THREE.Mesh(pt.geo, pt.mat);
    mesh.castShadow = pt.mat !== mats().glass;
    root.add(mesh);
  }
  root.userData = { spec, len: spec.len, wid: spec.wid };
  return root;
}

// Instanced fleet: many cars across a few models, ~1 draw call per model part.
export class Fleet {
  constructor(parent, specs, capPer) {
    this.parent = parent; this.capPer = capPer;
    this.models = specs.map((spec) => {
      const baked = bakedCar(spec, '#ffffff', true);
      const parts = baked.children.map((m) => {
        const im = new THREE.InstancedMesh(m.geometry, m.material, capPer);
        im.count = 0;
        im.visible = false;
        im.castShadow = m.castShadow;
        im.receiveShadow = true;
        im.frustumCulled = false;
        parent.add(im);
        return im;
      });
      const paintIdx = baked.children.findIndex((m) => m.material === paintMaterial('#ffffff', 'gloss'));
      return { spec, parts, paintIdx, n: 0 };
    });
    this.slots = [];
  }
  add(modelIdx, color) {
    const md = this.models[modelIdx];
    const i = md.n++;
    for (const p of md.parts) { p.count = md.n; p.visible = true; }
    if (md.paintIdx >= 0) { md.parts[md.paintIdx].setColorAt(i, new THREE.Color(color)); md.parts[md.paintIdx].instanceColor.needsUpdate = true; }
    const slot = { md, i, spec: md.spec };
    this.slots.push(slot);
    return slot;
  }
  set(slot, matrix) {
    for (const p of slot.md.parts) p.setMatrixAt(slot.i, matrix);
  }
  commit() {
    for (const md of this.models) for (const p of md.parts) { p.instanceMatrix.needsUpdate = true; }
  }
  // swap procedural instanced models for baked real-car LODs, keeping every placed instance
  upgradeReal() {
    const paintWhite = paintMaterial('#ffffff', 'gloss');
    let n = 0;
    for (const md of this.models) {
      if (md.real || !md.spec.model3d || !realLodReady(md.spec.model3d)) continue;
      const parts = bakeRealLOD(md.spec, { M: mats(), paintWhite, mergeGeometries });
      if (!parts) continue;
      const old = md.parts, oldPaint = md.paintIdx >= 0 ? old[md.paintIdx] : null;
      md.parts = parts.map((pt) => {
        const im = new THREE.InstancedMesh(pt.geo, pt.mat, this.capPer);
        im.count = md.n; im.visible = md.n > 0;
        im.castShadow = pt.mat !== mats().glass; im.receiveShadow = true; im.frustumCulled = false;
        im.instanceMatrix.array.set(old[0].instanceMatrix.array);
        im.instanceMatrix.needsUpdate = true;
        this.parent.add(im);
        return im;
      });
      md.paintIdx = parts.findIndex((pt) => pt.mat === paintWhite);
      if (md.paintIdx >= 0 && oldPaint && oldPaint.instanceColor) {
        const pm = md.parts[md.paintIdx];
        pm.setColorAt(0, new THREE.Color(1, 1, 1));
        pm.instanceColor.array.set(oldPaint.instanceColor.array);
        pm.instanceColor.needsUpdate = true;
      }
      for (const o of old) { o.removeFromParent(); o.dispose(); }
      md.real = true; n++;
    }
    return n;
  }
}
