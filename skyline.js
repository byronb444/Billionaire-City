// Dallas-style skyline: landmark towers, elevated freeways with live traffic,
// and a metro sprawl that runs to the hazy horizon.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CURB, CITY } from './world.js';
import * as T from './textures.js';

const rng = T.rng(77);
const rr = (a, b) => a + rng() * (b - a);
const M4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));

// ---------- facade material with world-projected UVs (works on any shape, instanced or merged) ----------
export function worldUVMaterial(base, { tint = 0xffffff, roof = 0x6d6f72, cell = [T.FACADE.bays * T.FACADE.bayW, T.FACADE.floors * T.FACADE.floorH] } = {}) {
  const m = base.clone();
  m.color.set(tint);
  const roofCol = new THREE.Color(roof);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.roofCol = { value: roofCol };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vRoof;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      {
        vec4 wp = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        vec2 jit = vec2(0.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
          jit = floor(fract(vec2(instanceMatrix[3].x * 0.1371, instanceMatrix[3].z * 0.0713)) * 8.0) / 8.0;
        #endif
        wp = modelMatrix * wp; wn = normalize(mat3(modelMatrix) * wn);
        vec2 hn = normalize(wn.xz + vec2(1e-5));
        vec2 wuv = vec2(wp.x * hn.y - wp.z * hn.x, wp.y) / vec2(${cell[0].toFixed(2)}, ${cell[1].toFixed(2)}) + jit;
        vRoof = step(0.86, abs(wn.y));
        #ifdef USE_MAP
          vMapUv = wuv;
        #endif
        #ifdef USE_EMISSIVEMAP
          vEmissiveMapUv = wuv;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = wuv;
        #endif
        #ifdef USE_METALNESSMAP
          vMetalnessMapUv = wuv;
        #endif
      }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vRoof;\nuniform vec3 roofCol;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, roofCol, vRoof);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= (1.0 - vRoof);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= (1.0 - vRoof);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.92, vRoof);');
  };
  m.customProgramCacheKey = () => 'wuv' + cell.join('x');
  return m;
}

// ---------- geometry helpers ----------
// footprint: [[x,z]...], tops: per-vertex roof heights, apex: optional roof centre height
function prismGeo(fp, y0, tops, apex = null) {
  const wall = [], roof = [];
  const n = fp.length;
  let cx = 0, cz = 0; for (const [x, z] of fp) { cx += x; cz += z; } cx /= n; cz /= n;
  const tri = (arr, a, b, c, out) => {
    // orient so the face normal points away from the centre (walls) / up (roof)
    const ab = new THREE.Vector3().subVectors(b, a), ac = new THREE.Vector3().subVectors(c, a);
    const nn = new THREE.Vector3().crossVectors(ab, ac);
    const mid = new THREE.Vector3().add(a).add(b).add(c).multiplyScalar(1 / 3);
    const ok = out === 'up' ? nn.y > 0 : nn.x * (mid.x - cx) + nn.z * (mid.z - cz) > 0;
    for (const v of ok ? [a, b, c] : [a, c, b]) arr.push(v.x, v.y, v.z);
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = new THREE.Vector3(fp[i][0], y0, fp[i][1]), b = new THREE.Vector3(fp[j][0], y0, fp[j][1]);
    const at = new THREE.Vector3(fp[i][0], tops[i], fp[i][1]), bt = new THREE.Vector3(fp[j][0], tops[j], fp[j][1]);
    tri(wall, a, b, bt, 'out'); tri(wall, a, bt, at, 'out');
    const cy = apex ?? tops.reduce((s, v) => s + v, 0) / n;
    tri(roof, new THREE.Vector3(cx, cy, cz), at, bt, 'up');
  }
  const mk = (arr) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); return g; };
  return { walls: mk(wall), roof: mk(roof) };
}
const rect = (w, d, ch = 0) => ch ? [[-w / 2 + ch, -d / 2], [w / 2 - ch, -d / 2], [w / 2, -d / 2 + ch], [w / 2, d / 2 - ch], [w / 2 - ch, d / 2], [-w / 2 + ch, d / 2], [-w / 2, d / 2 - ch], [-w / 2, -d / 2 + ch]] : [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
const box = (w, h, d, y = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, y + h / 2, 0); return g; };

// ---------- freeway path ----------
class Path {
  constructor(pts) { // pts [[x,z,y]] densely sampled
    this.p = pts.map(([x, z, y]) => new THREE.Vector3(x, y, z));
    this.s = [0];
    for (let i = 1; i < this.p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(this.p[i].x - this.p[i - 1].x, this.p[i].z - this.p[i - 1].z));
    this.len = this.s[this.s.length - 1];
  }
  at(s, out, tan) {
    s = ((s % this.len) + this.len) % this.len;
    let lo = 0, hi = this.s.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (this.s[mid] <= s) lo = mid; else hi = mid; }
    const t = (s - this.s[lo]) / Math.max(1e-6, this.s[hi] - this.s[lo]);
    out.lerpVectors(this.p[lo], this.p[hi], t);
    if (tan) tan.subVectors(this.p[hi], this.p[lo]).setY(0).normalize();
    return out;
  }
}
const line = (x0, z0, x1, z1, y, step = 8) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step); const out = []; for (let i = 0; i <= n; i++) out.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, y]); return out; };
const arc = (cx, cz, r, a0, a1, y0, y1, step = 4) => { const n = Math.ceil(Math.abs(a1 - a0) * r / step); const out = []; for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + (a1 - a0) * t; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, y0 + (y1 - y0) * (t * t * (3 - 2 * t))]); } return out; };

// extruded box cross-section along the path: lateral offset, width, vertical span relative to deck
function ribbon(path, off, w, yb, yt, uvLen = 26, full = true) {
  const pos = [], uv = [];
  const P = path.p, n = P.length;
  const side = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1; return [-tz / l, tx / l]; };
  for (let i = 0; i < n - 1; i++) {
    const [sx0, sz0] = side(i), [sx1, sz1] = side(i + 1);
    const p0 = P[i], p1 = P[i + 1];
    const L = (k, p, sx, sz) => [p.x + sx * (off + k * w / 2), p.z + sz * (off + k * w / 2)];
    const [ax, az] = L(-1, p0, sx0, sz0), [bx, bz] = L(1, p0, sx0, sz0), [cx, cz] = L(1, p1, sx1, sz1), [dx, dz] = L(-1, p1, sx1, sz1);
    const v0 = path.s[i] / uvLen, v1 = path.s[i + 1] / uvLen;
    const quad = (q, uvq) => { for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...q[k]); uv.push(...uvq[k]); } };
    const y0t = p0.y + yt, y1t = p1.y + yt, y0b = p0.y + yb, y1b = p1.y + yb;
    // top (winding up)
    quad([[ax, y0t, az], [dx, y1t, dz], [cx, y1t, cz], [bx, y0t, bz]], [[0, v0], [0, v1], [1, v1], [1, v0]]);
    if (full) {
      quad([[bx, y0b, bz], [bx, y0t, bz], [cx, y1t, cz], [cx, y1b, cz]], [[0, v0], [0.05, v0], [0.05, v1], [0, v1]]);
      quad([[ax, y0b, az], [dx, y1b, dz], [dx, y1t, dz], [ax, y0t, az]], [[0, v0], [0, v1], [0.05, v1], [0.05, v0]]);
      quad([[ax, y0b, az], [bx, y0b, bz], [cx, y1b, cz], [dx, y1b, dz]], [[0, v0], [1, v0], [1, v1], [0, v1]]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function freewayTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#4a4b4d'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) { const v = 60 + Math.random() * 40; x.fillStyle = `rgba(${v},${v},${v + 2},0.35)`; x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
  // tyre wear in each lane
  const m = (o) => (o / 26 + 0.5) * 512; // metres across -> px
  for (const s of [-1, 1]) for (const lc of [2.7, 6.4, 10.1]) for (const k of [-0.8, 0.8]) { x.fillStyle = 'rgba(25,25,28,0.25)'; x.fillRect(m(s * lc + k) - 8, 0, 16, 512); }
  x.fillStyle = '#e8c547'; x.fillRect(m(-0.8) - 3, 0, 5, 512); x.fillRect(m(0.8) - 2, 0, 5, 512);
  x.fillStyle = '#eeeeea'; x.fillRect(m(-12) - 3, 0, 5, 512); x.fillRect(m(12) - 2, 0, 5, 512);
  for (const s of [-1, 1]) for (const lc of [4.55, 8.25]) for (let v = 0; v < 512; v += 256) x.fillRect(m(s * lc) - 2, v, 4, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

export class Skyline {
  constructor(world, opts = {}) {
    this.world = world;
    this.opts = opts;
    this.M = world.M;
    const Mt = this.M;
    this.mats = {};
    const W = (style, tint, roof) => {
      const key = style + tint;
      if (!this.mats[key]) {
        const m = worldUVMaterial(Mt.facades[style], { tint, roof });
        const isGlass = style.startsWith('glass') || style === 'dark';
        world.nightMats.push({ m, max: isGlass ? 1.1 : 1.3 });
        this.mats[key] = m;
      }
      return this.mats[key];
    };
    this.W = W;
    Mt.neon = new THREE.MeshStandardMaterial({ color: 0x0d2a18, emissive: 0x2dff6a, emissiveIntensity: 0, roughness: 0.4 });
    world.nightMats.push({ m: Mt.neon, max: 3.2, min: 0.0 });
    Mt.copper = new THREE.MeshStandardMaterial({ color: 0x4e6259, roughness: 0.55, metalness: 0.6 });
    Mt.sandstone = new THREE.MeshStandardMaterial({ color: 0xa8553f, roughness: 0.85 });
    Mt.concreteF = new THREE.MeshStandardMaterial({ color: 0xb7b3aa, roughness: 0.9 });
    Mt.reunionLight = new THREE.MeshStandardMaterial({ color: 0xd9dde0, emissive: 0xfff1d6, emissiveIntensity: 0, roughness: 0.3, metalness: 0.7 });
    world.nightMats.push({ m: Mt.reunionLight, max: 3.5, min: 0 });
    // architectural LED lighting (teal/cyan like downtown Dallas at dusk)
    Mt.tealLed = new THREE.MeshStandardMaterial({ color: 0x0c2a2a, emissive: 0x30f0e0, emissiveIntensity: 0, roughness: 0.4 });
    world.nightMats.push({ m: Mt.tealLed, max: 4.2, min: 0.05 });
    Mt.blueLed = new THREE.MeshStandardMaterial({ color: 0x0b1830, emissive: 0x3b82f6, emissiveIntensity: 0, roughness: 0.4 });
    world.nightMats.push({ m: Mt.blueLed, max: 3.6, min: 0.0 });
  }
  ledEdge(a, b, mat, t = 0.35) { // thin glowing bar from a to b (world coords)
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const g = new THREE.BoxGeometry(t, t, len);
    const m = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, 0));
    m.setPosition(a.clone().add(b).multiplyScalar(0.5));
    if (Math.abs(d.y / len) > 0.99) { m.makeRotationX(Math.PI / 2); m.setPosition(a.clone().add(b).multiplyScalar(0.5)); }
    this.world.batch.add(g, mat, m);
  }
  bulletTower(x, z, h) { // tapered round tower with vertical teal LED ribs (dusk-photo centrepiece)
    const R = 13, pts = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector2(Math.max(0.3, R * (1 - Math.pow(t, 2.6) * 0.92)), t * h)); }
    pts.push(new THREE.Vector2(0.01, h + 6));
    const lathe = new THREE.LatheGeometry(pts, 48);
    const [c, cx] = [document.createElement('canvas'), null]; c.width = 1024; c.height = 1024; const g = c.getContext('2d');
    g.fillStyle = '#0d1a26'; g.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 1024; y += 8) { g.fillStyle = 'rgba(120,170,200,0.10)'; g.fillRect(0, y, 1024, 2); }
    for (let k = 0; k < 24; k++) { const xx = k * 1024 / 24; g.fillStyle = 'rgba(140,200,220,0.35)'; g.fillRect(xx, 0, 3, 1024); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const [ec] = [document.createElement('canvas')]; ec.width = 1024; ec.height = 64; const e = ec.getContext('2d');
    e.fillStyle = '#000'; e.fillRect(0, 0, 1024, 64);
    for (let k = 0; k < 24; k++) { const xx = k * 1024 / 24; const gr = e.createLinearGradient(xx - 10, 0, xx + 10, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, '#3ff5e6'); gr.addColorStop(1, 'rgba(0,0,0,0)'); e.fillStyle = gr; e.fillRect(xx - 10, 0, 20, 64); }
    const etex = new THREE.CanvasTexture(ec); etex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshPhysicalMaterial({ map: tex, emissiveMap: etex, emissive: 0xffffff, emissiveIntensity: 0.05, metalness: 0.85, roughness: 0.1, clearcoat: 1, envMapIntensity: 1.4 });
    this.world.nightMats.push({ m, max: 2.6, min: 0.05 });
    const mesh = new THREE.Mesh(lathe, m); mesh.position.set(x, CURB + 4.8, z); mesh.castShadow = true; mesh.receiveShadow = true;
    this.world.root.add(mesh);
    this.world.batch.add(box(28, 4.8, 28), this.M.store, M4(x, CURB, z));
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), this.M.tealLed); beacon.position.set(x, CURB + 4.8 + h + 6.4, z); this.world.root.add(beacon);
    this.world.addCollider(x, z, 27, 27, 'bldg');
  }

  // ---------- landmark towers (inside the playable downtown) ----------
  prismTower(x, z, h) { // faceted green-glass prism
    const fp = [[-12, -12], [12, -12], [12, 3], [3, 12], [-12, 12]];
    const tops = [h * 0.62, h * 0.74, h * 0.86, h * 0.8, h * 0.68];
    const g = prismGeo(fp, 0, tops, h);
    const m = W_(this, 'glass', 0x9fe3c4);
    this.world.batch.add(g.walls, m, M4(x, CURB, z));
    this.world.batch.add(g.roof, m, M4(x, CURB, z));
    this.world.batch.add(box(24.6, 4.8, 24.6), this.M.store, M4(x, CURB, z));
    // LED outlines along every vertical edge and up the faceted crown, plus a diagonal lattice
    const V = (a, y) => new THREE.Vector3(x + fp[a][0] * 1.012, CURB + y, z + fp[a][1] * 1.012);
    const apex = new THREE.Vector3(x + 0.5, CURB + h, z + 0.5);
    for (let i = 0; i < fp.length; i++) {
      const j = (i + 1) % fp.length;
      this.ledEdge(V(i, 5), V(i, tops[i]), this.M.tealLed);
      this.ledEdge(V(i, tops[i]), apex, this.M.tealLed);
      this.ledEdge(V(i, tops[i]), V(j, tops[j]), this.M.tealLed);
      for (const f of [0.25, 0.5]) this.ledEdge(V(i, 5 + (tops[i] - 5) * f), V(j, 5 + (tops[j] - 5) * (f + 0.25)), this.M.blueLed, 0.25);
    }
    this.world.addCollider(x, z, 25, 25, 'bldg');
  }
  neonSlab(x, z, h) { // tall slab outlined in green light
    const w = 30, d = 21, ch = 3.2;
    const fp = rect(w, d, ch);
    const g = prismGeo(fp, 0, fp.map(() => h));
    const m = W_(this, 'glass', 0xb9cfd6);
    this.world.batch.add(g.walls, m, M4(x, CURB, z));
    this.world.batch.add(g.roof, this.M.roof, M4(x, CURB, z));
    this.world.batch.add(box(w + 0.6, 5, d + 0.6), this.M.store, M4(x, CURB, z));
    for (let i = 0; i < fp.length; i++) {
      const [px, pz] = fp[i], [qx, qz] = fp[(i + 1) % fp.length];
      this.world.batch.add(box(0.45, h, 0.45), this.M.neon, M4(x + px * 1.01, CURB, z + pz * 1.01));
      const len = Math.hypot(qx - px, qz - pz), a = Math.atan2(qx - px, qz - pz);
      const e = box(0.45, 0.45, len); this.world.batch.add(e, this.M.neon, M4(x + (px + qx) / 2 * 1.01, CURB + h - 0.2, z + (pz + qz) / 2 * 1.01, a));
    }
    const ant = new THREE.CylinderGeometry(0.25, 0.5, 22, 6); ant.translate(0, h + 11, 0);
    this.world.batch.add(ant, this.M.metalLight, M4(x, CURB, z));
    this.world.addCollider(x, z, w + 1, d + 1, 'bldg');
  }
  steppedGable(x, z, h) { // granite-and-glass setback tower with a hipped crown
    const tiers = [[25, h * 0.68], [20, h * 0.86], [15.5, h]];
    let y0 = 0;
    for (const [s, top] of tiers) {
      const fp = rect(s, s, 1.4);
      const g = prismGeo(fp, y0, fp.map(() => top));
      this.world.batch.add(g.walls, W_(this, 'office', 0xe6dcc8), M4(x, CURB, z));
      this.world.batch.add(g.roof, this.M.roof, M4(x, CURB, z));
      y0 = top;
    }
    const fp = rect(15.5, 15.5, 1.4);
    const crown = prismGeo(fp, h, fp.map(() => h + 0.1), h + 15);
    this.world.batch.add(crown.roof, this.M.glassDark, M4(x, CURB, z));
    this.world.batch.add(box(16, 0.5, 16, h), this.M.lamp, M4(x, CURB, z));
    this.world.batch.add(box(25.6, 5, 25.6), this.M.store, M4(x, CURB, z));
    this.world.addCollider(x, z, 26, 26, 'bldg');
  }
  spires(lot) {
    const s = lot.w * 0.26;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const c = new THREE.ConeGeometry(1.1, 16, 6); c.translate(0, 8, 0);
      this.world.batch.add(c, this.M.metalLight, M4(lot.x + a * s, lot.top + 6, lot.z + b * s));
    }
    const c = new THREE.ConeGeometry(2.4, 34, 8); c.translate(0, 17, 0);
    this.world.batch.add(c, this.M.glassDark, M4(lot.x, lot.top + 6, lot.z));
    const tip = new THREE.SphereGeometry(0.5, 8, 6); tip.translate(0, 34.5, 0);
    this.world.batch.add(tip, this.M.red, M4(lot.x, lot.top + 6, lot.z));
  }
  courthouse(x, z) { // red sandstone Romanesque courthouse with turrets
    const Mt = this.M, b = this.world.batch;
    const bm = W_(this, 'brick', 0xe0a090);
    b.add(box(18, 16, 18), bm, M4(x, CURB, z));
    b.add(box(18.8, 1, 18.8, 16), Mt.sandstone, M4(x, CURB, z));
    b.add(box(19, 1.4, 19), Mt.sandstone, M4(x, CURB, z));
    const hip = prismGeo(rect(18, 18), 17, [17, 17, 17, 17], 23);
    b.add(hip.roof, Mt.copper, M4(x, CURB, z));
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const t = new THREE.CylinderGeometry(2.2, 2.4, 22, 12); t.translate(0, 11, 0);
      b.add(t, Mt.sandstone, M4(x + a * 9, CURB, z + c * 9));
      const r = new THREE.ConeGeometry(2.8, 7, 12); r.translate(0, 25.5, 0);
      b.add(r, Mt.copper, M4(x + a * 9, CURB, z + c * 9));
    }
    b.add(box(6.5, 32, 6.5), bm, M4(x, CURB, z));
    b.add(box(7, 1, 7, 32), Mt.sandstone, M4(x, CURB, z));
    const clock = prismGeo(rect(6.5, 6.5), 33, [33, 33, 33, 33], 42);
    b.add(clock.roof, Mt.copper, M4(x, CURB, z));
    for (let i = 0; i < 4; i++) { const f = new THREE.CircleGeometry(1.6, 20); const a = i * Math.PI / 2; f.translate(0, 0, 3.3); f.rotateY(a); f.translate(0, 28, 0); b.add(f, Mt.lamp, M4(x, CURB, z)); }
    // arched entry
    b.add(box(5, 6, 1.2), Mt.door, M4(x, CURB, z + 9.2));
    this.world.addCollider(x, z, 21, 21, 'bldg');
  }
  reunionTower(x, z) { // observation tower with a lattice ball of lights
    const Mt = this.M, b = this.world.batch;
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; const c = new THREE.CylinderGeometry(2.6, 3, 152, 14); c.translate(Math.cos(a) * 3, 76, Math.sin(a) * 3); b.add(c, Mt.concreteF, M4(x, 0, z)); }
    const core = new THREE.SphereGeometry(15.5, 32, 20); core.translate(0, 166, 0);
    b.add(core, Mt.glassDark, M4(x, 0, z));
    const deck = new THREE.CylinderGeometry(16.5, 16.5, 3, 32); deck.translate(0, 158, 0);
    b.add(deck, Mt.metalLight, M4(x, 0, z));
    // lattice: lights at the vertices of a geodesic shell
    const ico = new THREE.IcosahedronGeometry(17.5, 4);
    const pa = ico.attributes.position, seen = new Set(), pts = [];
    for (let i = 0; i < pa.count; i++) { const k = `${pa.getX(i).toFixed(2)},${pa.getY(i).toFixed(2)},${pa.getZ(i).toFixed(2)}`; if (seen.has(k)) continue; seen.add(k); if (pa.getY(i) < -12) continue; pts.push([pa.getX(i), pa.getY(i), pa.getZ(i)]); }
    const bulb = new THREE.SphereGeometry(0.42, 6, 4);
    const inst = new THREE.InstancedMesh(bulb, Mt.reunionLight, pts.length);
    pts.forEach(([px, py, pz], i) => inst.setMatrixAt(i, M4(x + px, 166 + py, z + pz)));
    this.world.root.add(inst);
    // struts: thin rods along icosahedron edges (one level coarser)
    const ico2 = new THREE.IcosahedronGeometry(17.5, 2), p2 = ico2.attributes.position;
    const rods = [];
    for (let i = 0; i < p2.count; i += 3) for (let e = 0; e < 3; e++) {
      const a = new THREE.Vector3().fromBufferAttribute(p2, i + e), c = new THREE.Vector3().fromBufferAttribute(p2, i + (e + 1) % 3);
      if (a.y < -12 && c.y < -12) continue;
      const len = a.distanceTo(c), mid = a.clone().add(c).multiplyScalar(0.5);
      const g = new THREE.CylinderGeometry(0.12, 0.12, len, 3);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize()));
      g.translate(mid.x, mid.y + 166, mid.z); rods.push(g);
    }
    b.add(mergeGeometries(rods), Mt.metalLight, M4(x, 0, z));
    const ant = new THREE.CylinderGeometry(0.2, 0.4, 14, 6); ant.translate(0, 190, 0);
    b.add(ant, Mt.metalLight, M4(x, 0, z));
    b.add(box(16, 6, 16), Mt.concreteF, M4(x, 0, z));
    this.world.addCollider(x, z, 16, 16, 'bldg');
  }

  // ---------- elevated freeways ----------
  buildFreeways() {
    const Mt = this.M, b = this.world.batch, far = this.opts.far || 2800;
    this.fwMat = new THREE.MeshStandardMaterial({ map: freewayTexture(), roughness: 0.9 });
    this.world.freewayMat = this.fwMat;
    const conc = Mt.concreteF;
    const yW = 18, yNS = 10.5;
    const fw = [
      { id: 'W', path: new Path(line(-75, -far, -75, CITY + far, yW)), w: 26, lanes: true },
      { id: 'N', path: new Path(line(-far, -75, CITY + far, -75, yNS)), w: 26, lanes: true },
      { id: 'S', path: new Path(line(-far, 560, CITY + far, 560, yNS)), w: 26, lanes: true },
      { id: 'r1', path: new Path(arc(-185, 450, 110, 0, Math.PI / 2, yW, yNS)), w: 10 },
      { id: 'r2', path: new Path(arc(-185, 35, 110, 0, -Math.PI / 2, yW, yNS)), w: 10 },
    ];
    this.freeways = fw;
    const inPlay = (x, z) => x > -240 && x < 500 && z > -240 && z < 720;
    for (const f of fw) {
      const half = f.w / 2;
      const deck = ribbon(f.path, 0, f.w, -1.5, 0, 26);
      b.add(deck, f.lanes ? this.fwMat : Mt.asphaltLot, null);
      b.add(ribbon(f.path, -half + 0.3, 0.6, 0, 1.05, 4), conc, null);
      b.add(ribbon(f.path, half - 0.3, 0.6, 0, 1.05, 4), conc, null);
      if (f.lanes) b.add(ribbon(f.path, 0, 0.7, 0, 1.0, 4), conc, null);
      // girders under the deck
      b.add(ribbon(f.path, -half * 0.45, 1.6, -3.0, -1.5, 8), conc, null);
      b.add(ribbon(f.path, half * 0.45, 1.6, -3.0, -1.5, 8), conc, null);
      // piers + light poles
      const tmp = new THREE.Vector3(), tan = new THREE.Vector3();
      for (let s = 18; s < f.path.len; s += 42) {
        f.path.at(s, tmp, tan);
        if (f.id === 'W' && (Math.abs(tmp.z + 75) < 22 || Math.abs(tmp.z - 560) < 22)) continue;
        const ry = Math.atan2(tan.x, tan.z);
        const ph = tmp.y - 3;
        if (f.lanes) {
          for (const o of [-6.5, 6.5]) {
            const sx = -tan.z * o, sz = tan.x * o;
            b.add(box(1.8, ph, 1.8), conc, M4(tmp.x + sx, 0, tmp.z + sz, ry));
            if (inPlay(tmp.x + sx, tmp.z + sz)) this.world.addCollider(tmp.x + sx, tmp.z + sz, 2, 2, 'pier');
          }
          b.add(box(f.w - 2, 1.6, 2.4), conc, M4(tmp.x, tmp.y - 4.4, tmp.z, ry));
        } else {
          b.add(box(2.2, ph, 2.2), conc, M4(tmp.x, 0, tmp.z, ry));
          if (inPlay(tmp.x, tmp.z)) this.world.addCollider(tmp.x, tmp.z, 2.4, 2.4, 'pier');
        }
      }
      if (f.lanes) for (let s = 0; s < f.path.len; s += 64) {
        f.path.at(s, tmp, tan);
        const ry = Math.atan2(tan.x, tan.z);
        b.add(box(0.3, 11, 0.3), Mt.metalLight, M4(tmp.x, tmp.y + 1, tmp.z, ry));
        b.add(box(7, 0.25, 0.3), Mt.metalLight, M4(tmp.x, tmp.y + 12, tmp.z, ry + Math.PI / 2));
        for (const o of [-3.4, 3.4]) b.add(box(1.0, 0.25, 0.5), Mt.lamp, M4(tmp.x - tan.z * o, tmp.y + 11.8, tmp.z + tan.x * o, ry));
      }
    }
    this.buildFreewayTraffic();
  }

  buildFreewayTraffic() {
    const count = this.opts.fwCars || 240;
    const body = mergeGeometries([box(1.9, 0.75, 4.5, 0.3), (() => { const g = box(1.7, 0.6, 2.4, 1.05); g.translate(0, 0, -0.25); return g; })()]);
    const heads = mergeGeometries([-0.62, 0.62].map((o) => { const g = new THREE.PlaneGeometry(0.42, 0.2); g.translate(o, 0.78, 2.26); return g; }));
    const tails = mergeGeometries([-0.66, 0.66].map((o) => { const g = new THREE.PlaneGeometry(0.4, 0.18); g.rotateY(Math.PI); g.translate(o, 0.82, -2.26); return g; }));
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.6, envMapIntensity: 1.2 });
    this.headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6.4, 5.2), transparent: true, opacity: 0 });
    this.tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.25, 0.12), transparent: true, opacity: 0 });
    this.fwBody = new THREE.InstancedMesh(body, bodyMat, count);
    this.fwHead = new THREE.InstancedMesh(heads, this.headMat, count);
    this.fwTail = new THREE.InstancedMesh(tails, this.tailMat, count);
    for (const m of [this.fwBody, this.fwHead, this.fwTail]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.world.root.add(m); }
    this.fwBody.castShadow = true;
    const palette = [0xf2f2f2, 0x111214, 0x8c9096, 0x1f3b6d, 0x7a1414, 0xd9d9d6, 0x2b2d31, 0x5c6a73, 0xc7b79a, 0x284a3a];
    const lanesFw = this.freeways.filter((f) => f.lanes);
    const col = new THREE.Color();
    this.fwCars = [];
    for (let i = 0; i < count; i++) {
      const f = lanesFw[i % lanesFw.length];
      const dir = rng() < 0.5 ? 1 : -1;
      const lane = [2.7, 6.4, 10.1][Math.floor(rng() * 3)];
      const truck = rng() < 0.12;
      this.fwCars.push({ f, dir, off: lane * dir, s: rng() * f.path.len, v: rr(24, 34) * (lane > 9 ? 0.85 : 1), sc: truck ? [1.25, 2.2, 3.2] : [1, rr(0.95, 1.15), rr(0.95, 1.1)] });
      col.setHex(palette[Math.floor(rng() * palette.length)]);
      this.fwBody.setColorAt(i, col);
    }
    this._p = new THREE.Vector3(); this._t = new THREE.Vector3(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._e = new THREE.Euler();
  }

  // ---------- metro sprawl to the horizon ----------
  buildSprawl() {
    const Mt = this.M, root = this.world.root;
    const far = this.opts.sprawlR || 2700;
    const cell = 72;
    const styles = [['brick', 0xffffff, 3], ['office', 0xffffff, 3], ['stone', 0xffffff, 2], ['white', 0xffffff, 2], ['glass', 0xffffff, 1], ['dark', 0xffffff, 1], ['glassGold', 0xffffff, 0.4]];
    const lists = styles.map(() => []);
    const pads = [], parks = [], trees = [], lights = [];
    const lake = [CITY + 460, CITY / 2, 470];
    const clusters = [[150, -980, 420, 165], [-1300, 900, 360, 115], [1500, 1350, 300, 95], [-900, -1200, 260, 80]];
    const ctr = CITY / 2;
    const nearFw = (x, z) => Math.abs(x + 75) < 30 || Math.abs(z + 75) < 30 || Math.abs(z - 560) < 30 || Math.hypot(x + 185, z - 450) < 135 && Math.hypot(x + 185, z - 450) > 85 || Math.hypot(x + 185, z - 35) < 135 && Math.hypot(x + 185, z - 35) > 85;
    const inside = (x, z, m = 0) => (x > -50 - m && x < 505 + m && z > -50 - m && z < 530 + m) || Math.hypot(x + 145, z - 300) < 40 + m;
    const playable = (x, z) => x > -240 && x < 500 && z > -240 && z < 720;
    const onSlab = (x, z) => x > -320 && x < 505 && z > -320 && z < 800;
    const pick = () => { let t = rng() * styles.reduce((s, v) => s + v[2], 0); for (let i = 0; i < styles.length; i++) { t -= styles[i][2]; if (t <= 0) return i; } return 0; };
    for (let gx = -Math.ceil(far / cell); gx <= Math.ceil(far / cell); gx++) for (let gz = -Math.ceil(far / cell); gz <= Math.ceil(far / cell); gz++) {
      const cx = ctr + gx * cell, cz = ctr + gz * cell;
      const d = Math.hypot(cx - ctr, cz - ctr);
      if (d > far) continue;
      if (inside(cx, cz, cell / 2)) continue;
      if (Math.hypot(cx - lake[0], cz - lake[1]) < lake[2] + cell * 0.7) continue;
      const fwy = nearFw(cx, cz);
      if (!onSlab(cx, cz)) pads.push([cx, cz, fwy]);
      if (fwy) continue;
      // parks and green belts
      if (rng() < 0.09) { parks.push([cx, cz]); for (let k = 0; k < 14; k++) trees.push([cx + rr(-30, 30), cz + rr(-30, 30), rr(0.8, 1.5)]); continue; }
      for (let k = 0; k < 6; k++) lights.push([cx - cell / 2 + rng() * cell, cz - cell / 2 + 1]);
      let cl = 0; for (const [qx, qz, qr, qh] of clusters) { const t = 1 - Math.hypot(cx - qx, cz - qz) / qr; if (t > 0) cl = Math.max(cl, t * qh); }
      const dens = d < 1200 ? 4 : d < 2000 ? 3 : 2;
      const sub = (cell - 14) / 2;
      for (let k = 0; k < dens; k++) {
        const ox = (k % 2 - 0.5) * sub, oz = (Math.floor(k / 2) % 2 - 0.5) * sub;
        if (dens < 4 && rng() < 0.25) continue;
        const w = rr(14, sub - 1), dd = rr(14, sub - 1);
        let h = rng() < 0.75 ? rr(6, 22) : rr(22, 48);
        let si = pick();
        if (cl > 0 && rng() < 0.65) { h = rr(0.4, 1) * cl + 20; si = rng() < 0.7 ? 4 + Math.floor(rng() * 3) : 1; }
        const bx = cx + ox + rr(-3, 3), bz = cz + oz + rr(-3, 3);
        lists[si].push([bx, bz, w, h, dd]);
        if (playable(bx, bz)) this.world.addCollider(bx, bz, w, dd, 'bldg');
        if (rng() < 0.45) trees.push([cx + ox + rr(-12, 12), cz + oz + rr(-12, 12), rr(0.7, 1.2)]);
      }
    }
    const unit = box(1, 1, 1);
    const m = new THREE.Matrix4(), col = new THREE.Color();
    styles.forEach(([style, tint], si) => {
      const L = lists[si]; if (!L.length) return;
      const mat = this.W(style, tint, 0x77787a);
      const im = new THREE.InstancedMesh(unit, mat, L.length);
      L.forEach(([x, z, w, h, d], i) => {
        im.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)));
        const v = rr(0.82, 1.08); im.setColorAt(i, col.setRGB(v, v * rr(0.97, 1.02), v * rr(0.95, 1.02)));
      });
      im.receiveShadow = true;
      root.add(im);
    });
    // urban ground pads (asphalt/concrete) under the sprawl; parks are green
    const padM = new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.95 });
    const padG = box(cell, 0.06, cell);
    const pim = new THREE.InstancedMesh(padG, padM, pads.length);
    pads.forEach(([x, z, f], i) => { pim.setMatrixAt(i, m.makeTranslation(x, 0, z)); const v = f ? 0.9 : rr(0.85, 1.1); pim.setColorAt(i, col.setRGB(v, v, v * 0.97)); });
    pim.receiveShadow = true; root.add(pim);
    if (parks.length) {
      const pk = new THREE.InstancedMesh(box(cell - 14, 0.16, cell - 14), new THREE.MeshStandardMaterial({ color: 0x5f7a3c, roughness: 1 }), parks.length);
      parks.forEach(([x, z], i) => pk.setMatrixAt(i, m.makeTranslation(x, 0, z)));
      root.add(pk);
    }
    // street trees: two-blob canopy
    const tg = mergeGeometries([(() => { const g = new THREE.IcosahedronGeometry(3.4, 1); g.translate(0, 6, 0); return g; })(), (() => { const g = new THREE.CylinderGeometry(0.3, 0.4, 3.5, 5); g.translate(0, 1.75, 0); return g.toNonIndexed(); })()]);
    const tim = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), trees.length);
    trees.forEach(([x, z, s], i) => { tim.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(s, s * rr(0.8, 1.2), s))); tim.setColorAt(i, col.setHSL(rr(0.22, 0.3), rr(0.3, 0.45), rr(0.16, 0.24))); });
    root.add(tim);
    // night street lights of the metro area
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lights.flatMap(([x, z]) => [x, 6, z]), 3));
    this.cityLights = new THREE.Points(lg, new THREE.PointsMaterial({ color: new THREE.Color(3.2, 1.9, 0.8), size: 2.2, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false }));
    root.add(this.cityLights);
    this.sprawlCount = lists.reduce((s, l) => s + l.length, 0);
  }

  update(dt, night) {
    if (this.fwCars) {
      const { _p: p, _t: t, _m: m, _q: q, _s: s, _e: e } = this;
      for (let i = 0; i < this.fwCars.length; i++) {
        const c = this.fwCars[i];
        c.s += c.v * dt * c.dir;
        c.f.path.at(c.s, p, t);
        p.x += -t.z * c.off; p.z += t.x * c.off;
        e.set(0, Math.atan2(t.x, t.z) + (c.dir < 0 ? Math.PI : 0), 0); q.setFromEuler(e);
        s.set(c.sc[0], c.sc[1], c.sc[2] > 1.5 ? c.sc[2] : c.sc[2]);
        m.compose(p, q, s);
        this.fwBody.setMatrixAt(i, m); this.fwHead.setMatrixAt(i, m); this.fwTail.setMatrixAt(i, m);
      }
      this.fwBody.instanceMatrix.needsUpdate = this.fwHead.instanceMatrix.needsUpdate = this.fwTail.instanceMatrix.needsUpdate = true;
      const lo = Math.min(1, night * 1.4 + 0.08);
      this.headMat.opacity = lo; this.tailMat.opacity = Math.min(1, lo + 0.25);
    }
    if (this.cityLights) this.cityLights.material.opacity = Math.min(1, night * 1.2);
    if (this.world.fairy) this.world.fairy.material.opacity = Math.min(1, Math.max(0, night * 1.6 - 0.1));
  }
}
const W_ = (sk, style, tint) => sk.W(style, tint, 0x6b6d70);
