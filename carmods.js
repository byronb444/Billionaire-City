// Visible customization applied on top of any car root (real glTF model or procedural):
// rim styles & colour, wheel size, ride height, calipers, interior, chrome delete, tires,
// spoilers / wings / aero, underglow, license plate. Physics stats live in data.js carStats().
import * as THREE from 'three';
import { WHEELS, modById } from './data.js';

const matCache = new Map();
function std(key, make) { if (!matCache.has(key)) matCache.set(key, make()); return matCache.get(key); }
const carbonMat = () => std('carbon', () => new THREE.MeshPhysicalMaterial({ color: 0x1a1b1e, roughness: 0.32, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, map: carbonTex() }));
const blackGloss = () => std('blackGloss', () => new THREE.MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.18, metalness: 0.3, clearcoat: 1 }));
const blackPlastic = () => std('blackPlastic', () => new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.6 }));
let _carbon = null;
export function carbonTex() {
  if (_carbon) return _carbon;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#222326'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
    const g = x.createLinearGradient(i * 8, j * 8, i * 8 + 8, j * 8 + 8);
    const a = (i + j) % 2 ? ['#3a3c41', '#151618'] : ['#151618', '#3a3c41'];
    g.addColorStop(0, a[0]); g.addColorStop(1, a[1]); x.fillStyle = g; x.fillRect(i * 8, j * 8, 8, 8);
  }
  _carbon = new THREE.CanvasTexture(c); _carbon.wrapS = _carbon.wrapT = THREE.RepeatWrapping; _carbon.repeat.set(6, 6); _carbon.colorSpace = THREE.SRGBColorSpace;
  return _carbon;
}

export function rimMat(W, hex) {
  const col = hex || W.rim;
  return std('rim' + col + (W.chrome ? 'c' : ''), () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(col), metalness: W.chrome ? 1 : 0.8, roughness: W.chrome ? 0.05 : 0.26, clearcoat: 0.7, envMapIntensity: 1.5 }));
}

// Rim face facing +z, sized to rim radius R. Shared by procedural wheels and real-model rim swaps.
export function buildRimFace(R, W, hex) {
  const m = rimMat(W, hex);
  const g = new THREE.Group();
  const lipW = W.lip || 0.05;
  g.add(new THREE.Mesh(new THREE.TorusGeometry(R * (1 - lipW * 0.25), R * lipW * 0.35 + 0.012, 8, 32), m));
  if (W.lip) { // polished dish / barrel step
    const d = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.98, R * (1 - lipW), 0.07, 32, 1, true), m); d.rotation.x = Math.PI / 2; d.position.z = -0.035; g.add(d);
  }
  const inner = R * (1 - lipW);
  if (W.steel) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(inner, inner, 0.03, 28), m); disc.rotation.x = Math.PI / 2; disc.position.z = -0.03; g.add(disc);
    const hm = blackPlastic();
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const h = new THREE.Mesh(new THREE.CylinderGeometry(inner * 0.14, inner * 0.14, 0.035, 10), hm); h.rotation.x = Math.PI / 2; h.position.set(Math.cos(a) * inner * 0.62, Math.sin(a) * inner * 0.62, -0.02); g.add(h); }
  } else {
    const n = W.spokes || 5;
    const thick = W.wire ? 0.006 : W.mesh ? 0.012 : n > 12 ? 0.022 : n > 7 ? 0.04 : 0.07;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (W.pair && i % 2 ? 0.16 : 0);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(inner * 0.96, thick * (W.wire ? 1 : 1.4), W.wire ? 0.008 : 0.035), m);
      sp.position.set(Math.cos(a) * inner * 0.5, Math.sin(a) * inner * 0.5, W.wire ? (i % 2 ? 0.01 : -0.01) : 0);
      sp.rotation.z = a + (W.twist || 0) * 0.6 + (W.mesh ? (i % 2 ? 0.45 : -0.45) : 0) + (W.wire ? (i % 2 ? 0.35 : -0.35) : 0);
      if (W.twist) sp.rotation.x = W.twist * 0.6;
      g.add(sp);
    }
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(inner * 0.2, inner * 0.24, 0.06, 16), m); hub.rotation.x = Math.PI / 2; g.add(hub);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(inner * 0.12, 16), blackGloss()); cap.position.z = 0.032; g.add(cap);
  return g;
}

function glowTex() {
  return std('glowTex', () => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 64, 4, 32, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.save(); x.scale(1, 2); x.translate(0, -32); x.fillStyle = g; x.fillRect(0, 0, 64, 128); x.restore();
    return new THREE.CanvasTexture(c);
  });
}
export function plateTex(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#f4f3ee'; x.fillRect(0, 0, 256, 128);
  x.strokeStyle = '#1f2a44'; x.lineWidth = 6; x.strokeRect(5, 5, 246, 118);
  x.fillStyle = '#7a1018'; x.font = 'bold 18px sans-serif'; x.textAlign = 'center'; x.fillText('TEXAS', 128, 28);
  x.fillStyle = '#1f2a44'; x.font = 'bold 58px monospace'; x.fillText((text || 'BC 2026').toUpperCase().slice(0, 8), 128, 92);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// body-frame bounds (+X forward, Y up, Z lateral) of body meshes excluding wheels
function bodyBounds(body, wheelSet) {
  body.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert();
  const box = new THREE.Box3(), tmp = new THREE.Box3();
  const meshes = [];
  body.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    let p = o; while (p && p !== body) { if (wheelSet.has(p)) return; p = p.parent; }
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    tmp.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    box.union(tmp); meshes.push(o);
  });
  return { box, meshes, inv };
}
// height of the body surface at body-frame (x, z), probed with a downward ray
function surfaceY(body, meshes, x, z, top) {
  const rc = new THREE.Raycaster();
  const o = new THREE.Vector3(x, top + 1, z).applyMatrix4(body.matrixWorld);
  const d = new THREE.Vector3(0, -1, 0).transformDirection(body.matrixWorld);
  rc.set(o, d);
  const hit = rc.intersectObjects(meshes, false)[0];
  if (!hit) return null;
  return hit.point.applyMatrix4(new THREE.Matrix4().copy(body.matrixWorld).invert()).y;
}

export function applyMods(root, spec, c = {}) {
  const ud = root.userData; const body = root.children[0]; const wheels = ud.wheels || [];
  if (!body) return root;
  const real = !!ud.real;
  const W = WHEELS.find((w) => w.id === c.wheels) || WHEELS[0];
  const rimHex = c.rimColor || null;
  // ---- wheels: style swap on real models, colour, size, tires, calipers
  const k = modById('wsize', c.wsize)?.k || 1;
  for (const w of wheels) {
    const r0 = w.r;
    if (real && (c.wheels && c.wheels !== 'factory' || rimHex)) {
      let rimR = r0 * 0.66;
      const meshes = []; w.spin.traverse((o) => o.isMesh && meshes.push(o));
      if (c.wheels && c.wheels !== 'factory') {
        for (const o of meshes) if (/^(Alloy|metal_gray|metal_chrome|Cap|Bolt|Cast)/.test(o.material.name || o.userData.mat || '')) o.visible = false;
        const face = buildRimFace(rimR, W, rimHex);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.98, rimR * 0.98, 0.2, 28, 1, true), rimMat(W, rimHex)); barrel.rotation.x = Math.PI / 2;
        const holder = new THREE.Group(); holder.add(face, barrel); face.position.z = 0.095;
        if (w.side < 0) holder.rotation.y = Math.PI;
        w.spin.add(holder);
      } else for (const o of meshes) if (/^(Alloy|metal_gray|metal_chrome)/.test(o.material.name || '')) o.material = rimMat({ ...W, chrome: false }, rimHex);
    } else if (!real && rimHex) {
      w.spin.traverse((o) => { if (o.isMesh && o.material?.userData?.isRim) o.material = rimMat(W, rimHex); });
    }
    if (c.tires === 'white') w.spin.traverse((o) => { if (o.isMesh && /Sidewall/.test(o.material.name || '')) o.material = std('ww', () => new THREE.MeshStandardMaterial({ color: 0xf0efe8, roughness: 0.7 })); });
    if (c.caliper) {
      const cm = std('cal' + c.caliper, () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(c.caliper), roughness: 0.3, clearcoat: 1 }));
      let found = false;
      w.pivot.traverse((o) => { if (o.isMesh && /^Caliper/.test(o.material.name || '')) { o.material = cm; found = true; } });
      if (!found) { // procedural: add a caliper block behind the rim (not spinning)
        const cal = new THREE.Mesh(new THREE.BoxGeometry(r0 * 0.5, r0 * 0.3, 0.07), cm);
        cal.position.set(-r0 * 0.25, r0 * 0.32, (w.side || 1) * 0.04); w.pivot.add(cal);
      }
    }
    if (k !== 1) { w.spin.scale.multiplyScalar(k); w.pivot.position.y += r0 * (k - 1); w.r = r0 * k; }
  }
  // ---- ride height (body moves, wheels stay on the ground)
  const h = (modById('ride', c.ride)?.h || 0) + Math.max(0, (k - 1.12)) * 0.35; // donks need lift
  if (h) { body.position.y += h; for (const w of wheels) w.pivot.position.y -= h; }
  // ---- material swaps on real models
  if (real) {
    const icol = modById('interior', c.interior)?.col;
    body.traverse((o) => {
      if (!o.isMesh) return; const n = o.material.name || '';
      if (icol && /^Seat/.test(n)) o.material = std('int' + icol + (/Insert/.test(n) ? 'i' : ''), () => new THREE.MeshStandardMaterial({ color: new THREE.Color(icol).multiplyScalar(/Insert/.test(n) ? 0.8 : 1), roughness: 0.55 }));
      if (c.chromeDel === 'black' && /^(Chrome|Lamp_Chrome|Grille_Frame|Handle_Cup|Trim)$/.test(n)) o.material = blackGloss();
      if (c.plate && /^Plate$/.test(n)) { const m = o.material.clone(); m.map = plateTex(c.plate); m.color.set(0xffffff); m.name = 'Plate'; o.material = m; }
    });
  }
  // ---- aero parts & wings
  const kit = c.kit || 'none';
  const ind = c.induction;
  if (kit !== 'none' || ind === 'super' || c.glow) {
    const wheelSet = new Set(wheels.map((w) => w.pivot));
    const { box, meshes } = bodyBounds(body, wheelSet);
    const L = box.max.x - box.min.x, Wd = box.max.z - box.min.z, top = box.max.y;
    const paint = ud.paint || blackGloss();
    const cf = carbonMat();
    const parts = new THREE.Group(); parts.name = 'mods';
    // rear deck height at ~10% from the tail
    const xr = box.min.x + L * (real ? 0.07 : 0.06);
    const deck = (real ? surfaceY(body, meshes, xr, 0, top) : null) ?? (ud.body?.trunk ?? top * 0.72);
    if (kit === 'lip') {
      const g = new THREE.BoxGeometry(0.14, 0.05, Wd * 0.78); g.translate(0, 0.025, 0);
      const m = new THREE.Mesh(g, paint); m.position.set(xr - 0.02, deck, 0); m.rotation.z = 0.35; parts.add(m);
    }
    if (kit === 'spoiler' || kit === 'aero') {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.035, Wd * 0.86), kit === 'aero' ? cf : paint); wing.position.set(xr + 0.06, deck + 0.17, 0); wing.rotation.z = 0.08; parts.add(wing);
      for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.035), kit === 'aero' ? cf : paint); st.position.set(xr + 0.07, deck + 0.085, s * Wd * 0.3); parts.add(st); }
    }
    if (kit === 'gtwing' || kit === 'aerogt') {
      const span = Wd * 0.96;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, span), cf); wing.position.set(xr + 0.02, deck + 0.36, 0); wing.rotation.z = 0.12; parts.add(wing);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, span), cf); flap.position.set(xr - 0.15, deck + 0.4, 0); flap.rotation.z = 0.4; parts.add(flap);
      for (const s of [-1, 1]) {
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.012), cf); ep.position.set(xr - 0.02, deck + 0.33, s * span / 2); parts.add(ep);
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.02), blackGloss()); st.position.set(xr + 0.06, deck + 0.18, s * Wd * 0.26); st.rotation.z = -0.25; parts.add(st);
      }
    }
    if (kit === 'aero' || kit === 'aerogt') {
      const y0 = box.min.y + 0.02;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, Wd * 0.96), cf); sp.position.set(box.max.x - 0.06, y0, 0); parts.add(sp);
      for (const s of [-1, 1]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(L * 0.5, 0.07, 0.05), cf); sk.position.set(0, y0 + 0.04, s * (Wd / 2 - 0.01)); parts.add(sk); }
      const df = new THREE.Group();
      for (let i = -3; i <= 3; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.012), cf); f.position.set(0, 0.04, i * Wd * 0.1); df.add(f); }
      const pl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, Wd * 0.7), cf); df.add(pl);
      df.position.set(box.min.x + 0.12, y0 + 0.02, 0); df.rotation.z = -0.18; parts.add(df);
    }
    if (ind === 'super') { // blower poking through the hood
      const hx = box.max.x - L * 0.3;
      const hy = (real ? surfaceY(body, meshes, hx, 0, top) : null) ?? (ud.body?.belt ?? top * 0.7);
      const chromeM = std('chromeB', () => new THREE.MeshPhysicalMaterial({ color: 0xd8dde2, metalness: 1, roughness: 0.12 }));
      const bw = new THREE.Group(); bw.position.set(hx, hy, 0); parts.add(bw);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.42), blackGloss()); plate.position.y = 0.015; bw.add(plate);
      // twin-rotor case: two fused cylinders with cooling ribs
      for (const zz of [-0.075, 0.075]) { const cy = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.5, 20), chromeM); cy.rotation.z = Math.PI / 2; cy.position.set(0, 0.12, zz); bw.add(cy); }
      for (let i = -3; i <= 3; i++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.2, 0.36), chromeM); rib.position.set(i * 0.065, 0.12, 0); bw.add(rib); }
      // pulley + belt at the front of the blower
      const pul = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 18), blackGloss()); pul.rotation.z = Math.PI / 2; pul.position.set(0.28, 0.12, 0.07); bw.add(pul);
      // carb hat / scoop with butterfly flaps
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.12, 4, 1), blackGloss()); hat.rotation.y = Math.PI / 4; hat.scale.set(1.25, 1, 1); hat.position.set(-0.02, 0.28, 0); bw.add(hat);
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.26), std('blowmouth', () => new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 }))); mouth.position.set(0.16, 0.29, 0); bw.add(mouth);
      for (const zz of [-0.07, 0.07]) { const fl = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.11), chromeM); fl.position.set(0.175, 0.3, zz); fl.rotation.z = 0.5; bw.add(fl); }
    }
    parts.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    body.add(parts);
    if (c.glow) {
      const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(c.glow), map: glowTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.9 });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(Wd * 1.6, L * 1.15), gm); pl.rotation.x = -Math.PI / 2; pl.position.y = 0.025; pl.renderOrder = 3; pl.name = 'glow';
      root.add(pl); ud.glow = gm;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(L * 0.8, 0.015, Wd * 0.85), new THREE.MeshBasicMaterial({ color: new THREE.Color(c.glow).multiplyScalar(2), toneMapped: false }));
      strip.position.set(0, box.min.y + 0.02, 0); body.add(strip);
    }
  }
  ud.headColor = modById('lights', c.lights)?.col || null;
  return root;
}
