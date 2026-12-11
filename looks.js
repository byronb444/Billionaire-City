// Character creator back-end: recolours the scanned Rocketbox textures per player look.
// Skin is found by chroma distance to the face's skin tone; clothing is split into top / bottoms /
// shoes by UV region (male and female templates differ). Recolouring keeps the scan's shading.
import * as THREE from 'three';

const PEOPLE = new URL('../assets/people/', import.meta.url).href;
export const SKIN_TONES = [
  { name: 'Porcelain', hex: '#f0cdb3' }, { name: 'Fair', hex: '#e3b493' }, { name: 'Light tan', hex: '#d19e78' }, { name: 'Olive', hex: '#bb8a5e' },
  { name: 'Tan', hex: '#a7724b' }, { name: 'Brown', hex: '#875436' }, { name: 'Deep brown', hex: '#683e26' }, { name: 'Ebony', hex: '#47291a' },
];
export const HAIR_COLORS = [
  { name: 'Jet black', hex: '#141110' }, { name: 'Dark brown', hex: '#3b2617' }, { name: 'Chestnut', hex: '#6b3f22' }, { name: 'Auburn', hex: '#8a3a1c' },
  { name: 'Dirty blonde', hex: '#a3814f' }, { name: 'Platinum', hex: '#ddd0b0' }, { name: 'Silver grey', hex: '#a9a9a6' }, { name: 'Red', hex: '#a12b1a' }, { name: 'Electric blue', hex: '#2a55c4' }, { name: 'Pink', hex: '#d0578f' },
];
export const CLOTH_COLORS = [
  '#0f0f10', '#f2f0ea', '#8a8d92', '#2d3a55', '#14284b', '#4f6d8f', '#7a1018', '#4e0c18', '#c8102e', '#d2560f', '#e3c11d', '#3f5f36',
  '#6a7d5a', '#c9b27a', '#8a6a46', '#5b2a86', '#d0578f', '#1f7ac2', '#0e7c7b', '#e8dcc2',
];
// UV templates (fractions of the 1024 body texture)
const REGION = {
  m: (x, y) => ((x < 0.33 || x > 0.67) && y < 0.40 ? 'bottom' : y > 0.84 && x > 0.22 && x < 0.78 ? 'shoes' : 'top'),
  f: (x, y) => ((x < 0.33 || x > 0.67) && y > 0.48 ? 'bottom' : y > 0.86 && x > 0.25 && x < 0.75 ? 'shoes' : 'top'),
};

const imgCache = {};
function loadImg(url) {
  if (!imgCache[url]) imgCache[url] = new Promise((res) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });
  return imgCache[url];
}
function pixels(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return { c, x, d: x.getImageData(0, 0, c.width, c.height) }; }
const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = (r, g, b) => r * 0.299 + g * 0.587 + b * 0.114;

function skinRef(d, w, h) {
  const rs = [], gs = [], bs = [];
  for (let y = Math.floor(h * 0.3); y < h * 0.42; y += 3) for (let x = Math.floor(w * 0.4); x < w * 0.6; x += 3) { const i = (y * w + x) * 4; rs.push(d[i]); gs.push(d[i + 1]); bs.push(d[i + 2]); }
  const med = (a) => a.sort((p, q) => p - q)[a.length >> 1];
  return [med(rs), med(gs), med(bs)];
}
function skinMask(d, w, h, ref) {
  const n = w * h, m = new Uint8Array(n);
  const rs = ref[0] + ref[1] + ref[2], cr = ref[0] / rs, cg = ref[1] / rs, Lr = lum(...ref);
  for (let p = 0; p < n; p++) {
    const i = p * 4, r = d[i], g = d[i + 1], b = d[i + 2], s = r + g + b + 0.001;
    const dc = Math.hypot(r / s - cr, g / s - cg), L = lum(r, g, b);
    m[p] = dc < 0.045 && L > Lr * 0.35 && L < Lr * 1.6 && r - b > 8 ? 1 : 0;
  }
  // majority filter (box 7x7 via integral image) to remove speckle
  const I = new Uint32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += m[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
  const out = new Uint8Array(n), R = 3;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
    const s = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
    out[y * w + x] = s * 2 > (x1 - x0) * (y1 - y0) ? 1 : 0;
  }
  return out;
}
// shade-preserving recolour of all pixels in `sel` towards target
function recolor(d, sel, n, target) {
  const Ls = []; for (let p = 0; p < n; p += 7) if (sel[p]) { const i = p * 4; Ls.push(lum(d[i], d[i + 1], d[i + 2])); }
  if (Ls.length < 20) return;
  Ls.sort((a, b) => a - b); const Lr = Ls[Ls.length >> 1] + 1;
  const [tr, tg, tb] = target;
  for (let p = 0; p < n; p++) if (sel[p]) {
    const i = p * 4, k = Math.min(1.9, Math.max(0.25, lum(d[i], d[i + 1], d[i + 2]) / Lr));
    d[i] = Math.min(255, tr * k); d[i + 1] = Math.min(255, tg * k); d[i + 2] = Math.min(255, tb * k);
  }
}
function toTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; t.anisotropy = 4; return t; }

const lookCache = new Map();
// returns { body, head, hair } textures (any may be null = keep original)
export function lookTextures(id, sex, base, look, hasHair = true) {
  const key = id + JSON.stringify([look.skin, look.hair, look.bald, look.top, look.bottom, look.shoes]);
  if (lookCache.has(key)) return lookCache.get(key);
  const p = (async () => {
    const dir = PEOPLE + id + '/';
    const [bi, hi, oi] = await Promise.all([loadImg(dir + base + '_body_color.jpg'), loadImg(dir + base + '_head_color.jpg'), hasHair && (look.hair || look.bald) ? loadImg(dir + base + '_opacity_color.png') : null]);
    if (!bi || !hi) return {};
    const H = pixels(hi), B = pixels(bi);
    const hw = H.c.width, hh = H.c.height, bw = B.c.width, bh = B.c.height;
    const ref = skinRef(H.d.data, hw, hh);
    const out = {};
    // ---- body: skin + clothing
    if (look.skin || look.top || look.bottom || look.shoes) {
      const d = B.d.data, n = bw * bh, sk = skinMask(d, bw, bh, ref);
      const reg = REGION[sex] || REGION.m;
      const sel = { top: new Uint8Array(n), bottom: new Uint8Array(n), shoes: new Uint8Array(n) };
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const p = y * bw + x; if (sk[p]) continue; const i = p * 4; if (lum(d[i], d[i + 1], d[i + 2]) < 6) continue;
        sel[reg(x / bw, y / bh)][p] = 1;
      }
      for (const k of ['top', 'bottom', 'shoes']) if (look[k]) recolor(d, sel[k], n, hexRGB(look[k]));
      if (look.skin) { const t = hexRGB(look.skin), f = [t[0] / ref[0], t[1] / ref[1], t[2] / ref[2]]; for (let p = 0; p < n; p++) if (sk[p]) { const i = p * 4; d[i] = Math.min(255, d[i] * f[0]); d[i + 1] = Math.min(255, d[i + 1] * f[1]); d[i + 2] = Math.min(255, d[i + 2] * f[2]); } }
      B.x.putImageData(B.d, 0, 0); out.body = toTex(B.c);
    }
    // ---- head: skin, hair (outside the face oval so eyes / lips / brows keep their colour)
    if (look.skin || look.hair || look.bald) {
      const d = H.d.data, n = hw * hh, sk = skinMask(d, hw, hh, ref);
      const hair = new Uint8Array(n), strands = !!oi;
      for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) {
        const p = y * hw + x; if (sk[p]) continue; const i = p * 4; if (lum(d[i], d[i + 1], d[i + 2]) < 5) continue;
        const u = x / hw, v = y / hh, fx = (u - 0.5) / 0.19, fy = (v - 0.36) / 0.24;
        if (fx * fx + fy * fy < 1) continue;
        if (v < 0.48 || (strands && v > 0.62 && u > 0.45)) hair[p] = 1;
      }
      if (look.bald) { // scalp: skin colour with a little stubble shading
        const t = look.skin ? hexRGB(look.skin) : ref;
        for (let p = 0; p < n; p++) if (hair[p] && p / hw < hh * 0.48) { const i = p * 4, k = 0.82 + Math.random() * 0.06; d[i] = t[0] * k; d[i + 1] = t[1] * k; d[i + 2] = t[2] * k; }
      } else if (look.hair) recolor(d, hair, n, hexRGB(look.hair));
      if (look.skin) { const t = hexRGB(look.skin), f = [t[0] / ref[0], t[1] / ref[1], t[2] / ref[2]]; for (let p = 0; p < n; p++) if (sk[p]) { const i = p * 4; d[i] = Math.min(255, d[i] * f[0]); d[i + 1] = Math.min(255, d[i + 1] * f[1]); d[i + 2] = Math.min(255, d[i + 2] * f[2]); } }
      H.x.putImageData(H.d, 0, 0); out.head = toTex(H.c);
    }
    // ---- hair cards
    if (oi && look.hair && !look.bald) {
      const O = pixels(oi), d = O.d.data, n = O.c.width * O.c.height, sel = new Uint8Array(n);
      for (let p = 0; p < n; p++) if (d[p * 4 + 3] > 20) sel[p] = 1;
      recolor(d, sel, n, hexRGB(look.hair)); O.x.putImageData(O.d, 0, 0); out.hair = toTex(O.c);
    }
    return out;
  })();
  lookCache.set(key, p);
  return p;
}

// apply to a cloned Rocketbox model (materials are cloned so other people sharing the template are untouched)
export function applyLook(model, id, sex, look) {
  if (!look) return;
  let base = null, faceMesh = null;
  model.traverse((o) => { if (o.isMesh && o.userData.face) faceMesh = o; else if (o.isMesh) for (const m of [].concat(o.material)) { const mm = /^([mf]\d+)_(body|head)$/.exec(m.name); if (mm && !base) base = mm[1]; } });
  if (!base) return;
  const mats = [], fmats = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    const arr = [].concat(o.material).map((m) => { const c = m.clone(); (o === faceMesh ? fmats : mats).push(c); return c; });
    o.material = Array.isArray(o.material) ? arr : arr[0];
  });
  // swapped-in face: recolour its own head/hair textures with the same skin + hair choice
  if (faceMesh) {
    const fid = faceMesh.userData.face; let fb = null;
    for (const m of fmats) { const mm = /^([mf]\d+)_/.exec(m.name); if (mm) fb = mm[1]; if (/opacity/.test(m.name) && look.bald) m.visible = false; }
    if (fb && (look.skin || look.hair || look.bald)) lookTextures(fid, sex, fb, { skin: look.skin, hair: look.hair, bald: look.bald }, true).then((t) => {
      for (const m of fmats) {
        if (t.head && /_head$/.test(m.name)) { m.map = t.head; m.needsUpdate = true; }
        if (t.hair && /opacity/.test(m.name)) { m.map = t.hair; m.needsUpdate = true; }
      }
    });
  }
  for (const m of mats) if (/opacity/.test(m.name) && !/glasses/.test(m.name) && look.bald) m.visible = false;
  const hasHair = mats.some((m) => /opacity/.test(m.name) && !/glasses/.test(m.name));
  lookTextures(id, sex, base, look, hasHair).then((t) => {
    for (const m of mats) {
      if (t.body && /_body$/.test(m.name)) { m.map = t.body; m.needsUpdate = true; }
      if (t.head && /_head$/.test(m.name)) { m.map = t.head; m.needsUpdate = true; }
      if (t.hair && /opacity/.test(m.name) && !/glasses/.test(m.name)) { m.map = t.hair; m.needsUpdate = true; }
    }
  });
}
