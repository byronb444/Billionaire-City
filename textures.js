// Procedural canvas textures — no binary downloads needed.
import * as THREE from 'three';
import { drawLogo } from './logos.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export { rng };

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

// phones: shrink canvases before upload so the tab stays inside the iOS memory budget
export function fitCanvas(c, max = 512) {
  if (!window.LOWMEM || !c || !c.width || Math.max(c.width, c.height) <= max) return c;
  const k = max / Math.max(c.width, c.height), d = document.createElement('canvas');
  d.width = Math.max(1, Math.round(c.width * k)); d.height = Math.max(1, Math.round(c.height * k));
  d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); return d;
}
function tex(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(fitCanvas(c));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function noise(ctx, w, h, amount, r, alpha = 0.08) {
  for (let i = 0; i < amount; i++) {
    const v = Math.floor(r() * 255);
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
  }
}

// ---------- Facades ----------
// Each facade texture covers FLOORS x BAYS (one floor = 3.6m, one bay = 4m).
export const FACADE = { floors: 8, bays: 8, floorH: 3.6, bayW: 4 };

const STYLES = {
  glass: { wall: '#1d3b4a', frame: '#9fb4bd', glass: ['#2f6378', '#3d7a8f', '#264e60', '#4b8aa0'], winW: 0.94, winH: 0.9, rough: 0.12, metal: 0.6, band: false },
  glassGold: { wall: '#4a3c22', frame: '#c9b27a', glass: ['#7a6236', '#8f7444', '#5e4b2b', '#9c8250'], winW: 0.94, winH: 0.88, rough: 0.12, metal: 0.65, band: false },
  office: { wall: '#c9c4ba', frame: '#5b5f63', glass: ['#3b4f5c', '#465d6b', '#33444f'], winW: 0.72, winH: 0.55, rough: 0.3, metal: 0.2, band: true },
  brick: { wall: '#8a4a36', frame: '#e8e2d6', glass: ['#2d3a44', '#36454f', '#28323a'], winW: 0.42, winH: 0.55, rough: 0.35, metal: 0.05, brick: true },
  stone: { wall: '#d6c7a6', frame: '#6d6455', glass: ['#34424c', '#3e4e59'], winW: 0.48, winH: 0.6, rough: 0.35, metal: 0.05, band: true },
  dark: { wall: '#23272c', frame: '#3c434a', glass: ['#1f3340', '#283f4d', '#1b2b36'], winW: 0.8, winH: 0.78, rough: 0.15, metal: 0.5, fins: true },
  white: { wall: '#e9ebec', frame: '#a8b0b6', glass: ['#3a5566', '#476577', '#30495a'], winW: 0.62, winH: 0.68, rough: 0.25, metal: 0.15, band: true },
};
export const FACADE_STYLES = Object.keys(STYLES);

export function makeFacade(style, seed = 1) {
  const S = STYLES[style];
  const r = rng(seed * 977 + style.length * 31);
  const W = 1024, H = 1024;
  const [c, x] = canvas(W, H);
  const [e, ex] = canvas(W, H);
  const [m, mx] = canvas(W, H); // roughness(G)/metalness(B)
  const bw = W / FACADE.bays, fh = H / FACADE.floors;
  x.fillStyle = S.wall; x.fillRect(0, 0, W, H);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, W, H);
  const wallRough = 200, wallMetal = 10;
  mx.fillStyle = `rgb(0,${wallRough},${wallMetal})`; mx.fillRect(0, 0, W, H);
  if (S.brick) {
    for (let yy = 0; yy < H; yy += 8) {
      const off = (yy / 8) % 2 ? 0 : 10;
      for (let xx = -20; xx < W; xx += 20) {
        const v = r() * 30 - 15;
        x.fillStyle = `rgb(${138 + v},${74 + v * 0.6},${54 + v * 0.5})`;
        x.fillRect(xx + off, yy, 18, 6);
      }
    }
  }
  noise(x, W, H, 9000, r, 0.1);
  for (let f = 0; f < FACADE.floors; f++) {
    if (S.band) {
      x.fillStyle = 'rgba(0,0,0,0.12)';
      x.fillRect(0, f * fh + fh - 10, W, 6);
      x.fillStyle = 'rgba(255,255,255,0.18)';
      x.fillRect(0, f * fh + fh - 14, W, 4);
    }
    for (let b = 0; b < FACADE.bays; b++) {
      const ww = bw * S.winW, wh = fh * S.winH;
      const wx = b * bw + (bw - ww) / 2, wy = f * fh + (fh - wh) * 0.42;
      const g = S.glass[Math.floor(r() * S.glass.length)];
      // glass with vertical sky gradient
      const grad = x.createLinearGradient(0, wy, 0, wy + wh);
      grad.addColorStop(0, shade(g, 30)); grad.addColorStop(1, shade(g, -15));
      x.fillStyle = grad; x.fillRect(wx, wy, ww, wh);
      // blinds / interior hints
      if (r() < 0.35) { x.fillStyle = 'rgba(220,215,200,0.25)'; x.fillRect(wx, wy, ww, wh * (0.2 + r() * 0.5)); }
      // frame
      x.strokeStyle = S.frame; x.lineWidth = S.winW > 0.9 ? 3 : 4;
      x.strokeRect(wx, wy, ww, wh);
      if (S.winW < 0.9) { x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.stroke(); }
      mx.fillStyle = `rgb(0,${Math.floor(S.rough * 255)},${Math.floor(S.metal * 255)})`;
      mx.fillRect(wx, wy, ww, wh);
      // night emissive — clustered occupancy, warm/cool variance
      const lit = r() < 0.32;
      if (lit) {
        const warm = r() < 0.75;
        const k = 0.55 + r() * 0.45;
        ex.fillStyle = warm ? `rgba(255,${190 + r() * 40},${110 + r() * 50},${k})` : `rgba(${190 + r() * 40},${220 + r() * 30},255,${k})`;
        ex.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        if (r() < 0.5) { ex.fillStyle = 'rgba(0,0,0,0.6)'; ex.fillRect(wx + ww * r(), wy, ww * 0.15, wh); }
      }
    }
    if (S.fins) {
      x.fillStyle = 'rgba(120,130,140,0.55)';
      for (let b = 0; b <= FACADE.bays; b++) x.fillRect(b * bw - 3, f * fh, 6, fh);
    }
    if (S.winW > 0.9) {
      x.fillStyle = S.frame;
      x.fillRect(0, f * fh + fh - 5, W, 5);
    }
  }
  return {
    map: tex(c), emissive: tex(e), rm: tex(m, false),
  };
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

// Storefront: one tile = 8m wide x 4.5m tall
export function makeStorefront(seed = 3) {
  const r = rng(seed);
  const W = 1024, H = 576;
  const [c, x] = canvas(W, H);
  const [e, ex] = canvas(W, H);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, W, H);
  x.fillStyle = '#2b2e33'; x.fillRect(0, 0, W, H);
  const signs = ['#c8102e', '#0f766e', '#1d4ed8', '#b45309', '#7c3aed', '#be185d', '#15803d'];
  for (let i = 0; i < 2; i++) {
    const ox = i * 512;
    // sign band
    const sc = signs[Math.floor(r() * signs.length)];
    x.fillStyle = sc; x.fillRect(ox + 20, 20, 472, 90);
    x.fillStyle = 'rgba(255,255,255,0.9)';
    for (let k = 0; k < 6; k++) x.fillRect(ox + 60 + k * 62, 50, 40, 30);
    ex.fillStyle = 'rgba(255,240,220,0.75)';
    for (let k = 0; k < 6; k++) ex.fillRect(ox + 60 + k * 62, 50, 40, 30);
    // display window
    const g = x.createLinearGradient(0, 130, 0, H - 30);
    g.addColorStop(0, '#5f7f8e'); g.addColorStop(1, '#263843');
    x.fillStyle = g; x.fillRect(ox + 20, 130, 330, H - 160);
    // lit shop interior seen through the glass: ceiling lights, back wall, shelving, displays
    const wx = ox + 24, wy = 134, ww = 322, wh = H - 168;
    const drawInterior = (ctx, lit) => {
      const bg = ctx.createLinearGradient(0, wy, 0, wy + wh);
      bg.addColorStop(0, lit ? 'rgb(255,226,178)' : '#8a7a62'); bg.addColorStop(0.45, lit ? 'rgb(190,150,104)' : '#5c5040'); bg.addColorStop(1, lit ? 'rgb(70,52,38)' : '#2a241e');
      ctx.fillStyle = bg; ctx.fillRect(wx, wy, ww, wh);
      // ceiling light pools
      for (let k = 0; k < 4; k++) { const cx = wx + 40 + k * 82, gg = ctx.createRadialGradient(cx, wy + 14, 2, cx, wy + 14, 60); gg.addColorStop(0, lit ? 'rgba(255,250,235,1)' : 'rgba(255,255,255,0.5)'); gg.addColorStop(1, 'rgba(255,240,210,0)'); ctx.fillStyle = gg; ctx.fillRect(cx - 60, wy, 120, 80); }
      // back shelving with products
      for (let row = 0; row < 3; row++) {
        const y = wy + 70 + row * 62;
        ctx.fillStyle = lit ? 'rgba(40,28,20,0.85)' : 'rgba(30,24,18,0.9)'; ctx.fillRect(wx + 8, y + 40, ww - 16, 6);
        for (let k = 0; k < 18; k++) { ctx.fillStyle = `hsla(${(seedH + k * 47 + row * 90) % 360},${lit ? 30 : 24}%,${lit ? 40 : 34}%,0.95)`; const bw = 8 + ((k * 7 + row) % 9); ctx.fillRect(wx + 12 + k * 17, y + 40 - (16 + ((k * 13 + row * 5) % 20)), bw, 16 + ((k * 13 + row * 5) % 20)); }
      }
      // display table + silhouettes of shoppers in the foreground
      ctx.fillStyle = lit ? 'rgba(30,20,14,0.9)' : 'rgba(20,16,12,0.95)';
      ctx.fillRect(wx + 30, wy + wh - 70, 140, 14); ctx.fillRect(wx + 40, wy + wh - 56, 10, 56); ctx.fillRect(wx + 150, wy + wh - 56, 10, 56);
      const fig = (fx, s2) => { ctx.beginPath(); ctx.arc(fx, wy + wh - 150 * s2, 11 * s2, 0, 7); ctx.fill(); ctx.fillRect(fx - 15 * s2, wy + wh - 136 * s2, 30 * s2, 80 * s2); ctx.fillRect(fx - 12 * s2, wy + wh - 58 * s2, 10 * s2, 58 * s2); ctx.fillRect(fx + 2 * s2, wy + wh - 58 * s2, 10 * s2, 58 * s2); };
      if (r() < 0.8) fig(wx + 210 + r() * 80, 0.9 + r() * 0.2);
      if (r() < 0.5) fig(wx + 90 + r() * 60, 0.8);
      // floor reflection
      ctx.fillStyle = lit ? 'rgba(255,220,170,0.25)' : 'rgba(255,255,255,0.08)'; ctx.fillRect(wx, wy + wh - 20, ww, 20);
    };
    const seedH = Math.floor(r() * 360);
    const rs = r; drawInterior(x, false);
    drawInterior(ex, true);
    // glass reflection streak (day map only)
    x.fillStyle = 'rgba(255,255,255,0.14)';
    x.beginPath(); x.moveTo(ox + 40, 130); x.lineTo(ox + 140, 130); x.lineTo(ox + 60, H - 30); x.lineTo(ox + 20, H - 30); x.fill();
    // door
    x.fillStyle = '#1b2329'; x.fillRect(ox + 370, 150, 120, H - 150);
    x.fillStyle = '#4d6b7a'; x.fillRect(ox + 380, 165, 100, H - 180);
    x.fillStyle = '#d4d4d4'; x.fillRect(ox + 465, 330, 6, 60);
    { const dg = ex.createLinearGradient(0, 165, 0, H - 15); dg.addColorStop(0, 'rgba(200,160,110,0.55)'); dg.addColorStop(1, 'rgba(60,42,28,0.5)'); ex.fillStyle = dg; ex.fillRect(ox + 380, 165, 100, H - 180); ex.fillStyle = 'rgba(0,0,0,0.6)'; ex.fillRect(ox + 425, 165, 10, H - 180); }
    x.strokeStyle = '#9aa3a9'; x.lineWidth = 6; x.strokeRect(ox + 20, 130, 330, H - 160);
  }
  return { map: tex(c), emissive: tex(e) };
}

// Road tile: centered intersection; tile = P meters, road width R
export function makeRoadTile(P, R) {
  const S = 2048;
  const [c, x] = canvas(S, S);
  const px = S / P;
  const r = rng(42);
  // asphalt base
  x.fillStyle = '#34373b'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 60000; i++) {
    const v = 40 + Math.floor(r() * 40);
    x.fillStyle = `rgba(${v},${v},${v + 3},0.5)`;
    x.fillRect(r() * S, r() * S, 2, 2);
  }
  // tire wear darkening along lanes
  const mid = S / 2, half = (R / 2) * px;
  x.fillStyle = 'rgba(15,15,18,0.18)';
  for (const off of [-5.25, -1.75, 1.75, 5.25]) {
    for (const d of [-0.6, 0.6]) {
      x.fillRect(mid + (off + d) * px - 10, 0, 20, S);
      x.fillRect(0, mid + (off + d) * px - 10, S, 20);
    }
  }
  // patch repairs
  for (let i = 0; i < 10; i++) {
    x.fillStyle = `rgba(20,20,22,${0.15 + r() * 0.15})`;
    x.fillRect(r() * S, r() * S, 40 + r() * 120, 20 + r() * 80);
  }
  const line = (x1, y1, x2, y2, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); };
  const Y = '#e0b43a', Wt = '#e9e9e4';
  const cw = 3.2 * px; // crosswalk depth
  const stop = half + cw + 0.6 * px;
  // vertical road (along y in canvas)
  for (const [a, b] of [[0, mid - stop], [mid + stop, S]]) {
    line(mid - 0.18 * px, a, mid - 0.18 * px, b, 0.14 * px, Y);
    line(mid + 0.18 * px, a, mid + 0.18 * px, b, 0.14 * px, Y);
    line(mid - (R / 2 - 0.5) * px, a, mid - (R / 2 - 0.5) * px, b, 0.15 * px, Wt);
    line(mid + (R / 2 - 0.5) * px, a, mid + (R / 2 - 0.5) * px, b, 0.15 * px, Wt);
    for (const off of [-3.5, 3.5]) {
      for (let yy = a; yy < b; yy += 6 * px) line(mid + off * px, yy, mid + off * px, Math.min(b, yy + 3 * px), 0.13 * px, Wt);
    }
    // same for horizontal
    line(a, mid - 0.18 * px, b, mid - 0.18 * px, 0.14 * px, Y);
    line(a, mid + 0.18 * px, b, mid + 0.18 * px, 0.14 * px, Y);
    line(a, mid - (R / 2 - 0.5) * px, b, mid - (R / 2 - 0.5) * px, 0.15 * px, Wt);
    line(a, mid + (R / 2 - 0.5) * px, b, mid + (R / 2 - 0.5) * px, 0.15 * px, Wt);
    for (const off of [-3.5, 3.5]) {
      for (let xx = a; xx < b; xx += 6 * px) line(xx, mid + off * px, Math.min(b, xx + 3 * px), mid + off * px, 0.13 * px, Wt);
    }
  }
  // stop lines (right-hand traffic: lanes approaching)
  x.fillStyle = Wt;
  x.fillRect(mid - half + 0.3 * px, mid - stop, half - 0.5 * px, 0.45 * px); // southbound? approach from top: lanes on left side (x<mid) moving +y
  x.fillRect(mid + 0.2 * px, mid + stop - 0.45 * px, half - 0.5 * px, 0.45 * px);
  x.fillRect(mid + stop - 0.45 * px, mid - half + 0.3 * px, 0.45 * px, half - 0.5 * px);
  x.fillRect(mid - stop, mid + 0.2 * px, 0.45 * px, half - 0.5 * px);
  // crosswalks (zebra)
  for (const side of [-1, 1]) {
    const cy = mid + side * (half + cw / 2 + 0.3 * px);
    for (let xx = mid - half + 0.6 * px; xx < mid + half - 0.6 * px; xx += 1.2 * px) {
      x.fillRect(xx, cy - cw / 2, 0.6 * px, cw);
      x.fillRect(cy - cw / 2, xx, cw, 0.6 * px);
    }
  }
  // manholes
  x.fillStyle = '#26282b';
  for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(mid + (r() - 0.5) * R * px * 0.7, r() * S, 0.35 * px, 0, Math.PI * 2); x.fill(); }
  const t = tex(c);
  return t;
}

export function makeConcrete(seed = 5, tile = 2) {
  const r = rng(seed);
  const S = 512;
  const [c, x] = canvas(S, S);
  x.fillStyle = '#a9a7a1'; x.fillRect(0, 0, S, S);
  noise(x, S, S, 14000, r, 0.12);
  x.strokeStyle = 'rgba(60,60,60,0.45)'; x.lineWidth = 2;
  const n = tile;
  for (let i = 0; i <= n; i++) {
    x.beginPath(); x.moveTo(i * S / n, 0); x.lineTo(i * S / n, S); x.stroke();
    x.beginPath(); x.moveTo(0, i * S / n); x.lineTo(S, i * S / n); x.stroke();
  }
  for (let i = 0; i < 20; i++) { x.fillStyle = `rgba(80,75,70,${r() * 0.12})`; x.beginPath(); x.arc(r() * S, r() * S, 4 + r() * 18, 0, 7); x.fill(); }
  return tex(c);
}

export function makeGrass(seed = 9) {
  const r = rng(seed);
  const S = 512;
  const [c, x] = canvas(S, S);
  x.fillStyle = '#4f7a35'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 40000; i++) {
    const g = 90 + r() * 70;
    x.fillStyle = `rgba(${40 + r() * 40},${g},${25 + r() * 30},0.5)`;
    x.fillRect(r() * S, r() * S, 1, 2 + r() * 3);
  }
  for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(30,50,20,${r() * 0.15})`; x.beginPath(); x.arc(r() * S, r() * S, 10 + r() * 40, 0, 7); x.fill(); }
  return tex(c);
}

export function makeRoof(seed = 11) {
  const r = rng(seed);
  const S = 256;
  const [c, x] = canvas(S, S);
  x.fillStyle = '#5d5f61'; x.fillRect(0, 0, S, S);
  noise(x, S, S, 8000, r, 0.25);
  return tex(c);
}

export function makeShingles(color = '#4a4d52', seed = 13) {
  const r = rng(seed);
  const S = 512;
  const [c, x] = canvas(S, S);
  x.fillStyle = color; x.fillRect(0, 0, S, S);
  for (let yy = 0; yy < S; yy += 16) {
    const off = (yy / 16) % 2 ? 0 : 16;
    for (let xx = -32; xx < S; xx += 32) {
      const v = (r() - 0.5) * 30;
      x.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 255})`;
      x.fillRect(xx + off, yy, 30, 14);
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(xx + off, yy + 14, 32, 2);
    }
  }
  return tex(c);
}

export function makeSiding(color, seed = 17) {
  const r = rng(seed);
  const S = 256;
  const [c, x] = canvas(S, S);
  x.fillStyle = color; x.fillRect(0, 0, S, S);
  for (let yy = 0; yy < S; yy += 12) {
    x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, yy + 10, S, 2);
    x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(0, yy, S, 2);
  }
  noise(x, S, S, 2000, r, 0.05);
  return tex(c);
}

export function makeHouseWindow() {
  const [c, x] = canvas(128, 160);
  x.fillStyle = '#f2efe8'; x.fillRect(0, 0, 128, 160);
  const g = x.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, '#7fa3b5'); g.addColorStop(1, '#2f4652');
  x.fillStyle = g; x.fillRect(10, 10, 108, 140);
  x.fillStyle = '#f2efe8'; x.fillRect(60, 10, 8, 140); x.fillRect(10, 76, 108, 8);
  x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(14, 14, 20, 60);
  const [e, ex] = canvas(128, 160);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, 128, 160);
  ex.fillStyle = 'rgba(255,200,130,0.9)'; ex.fillRect(10, 10, 108, 140);
  ex.fillStyle = '#000'; ex.fillRect(60, 10, 8, 140); ex.fillRect(10, 76, 108, 8);
  return { map: tex(c, true, false), emissive: tex(e, true, false) };
}

export function makeWood(seed = 21, base = '#7a5534') {
  const r = rng(seed);
  const S = 512;
  const [c, x] = canvas(S, S);
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 64) {
    x.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.1})`; x.fillRect(0, i, S, 62);
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, i + 62, S, 2);
    for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(30,15,5,${r() * 0.12})`; x.fillRect(r() * S, i + r() * 60, 40 + r() * 140, 1 + r() * 2); }
  }
  return tex(c);
}

export function makeMarble() {
  const r = rng(77);
  const S = 1024;
  const [c, x] = canvas(S, S);
  x.fillStyle = '#e9e7e2'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) {
    x.strokeStyle = `rgba(120,115,110,${0.05 + r() * 0.15})`; x.lineWidth = 1 + r() * 3;
    x.beginPath(); let px = r() * S, py = r() * S; x.moveTo(px, py);
    for (let k = 0; k < 12; k++) { px += (r() - 0.5) * 140; py += (r() - 0.3) * 90; x.lineTo(px, py); }
    x.stroke();
  }
  x.strokeStyle = 'rgba(90,90,90,0.25)'; x.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * S / 4, 0); x.lineTo(i * S / 4, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 4); x.lineTo(S, i * S / 4); x.stroke(); }
  return tex(c);
}

export function makeCarpet(color = '#3b3f58') {
  const r = rng(99);
  const S = 256;
  const [c, x] = canvas(S, S);
  x.fillStyle = color; x.fillRect(0, 0, S, S);
  noise(x, S, S, 9000, r, 0.15);
  return tex(c);
}

// Text sign texture (business names, price tags)
export function makeLabel(text, opts = {}) {
  const { bg = 'rgba(10,14,18,0.82)', fg = '#ffffff', accent = '#e8c46a', sub = '', w = 512, h = 160 } = opts;
  const [c, x] = canvas(w, h);
  x.fillStyle = bg;
  roundRect(x, 4, 4, w - 8, h - 8, 22); x.fill();
  x.strokeStyle = accent; x.lineWidth = 4; roundRect(x, 4, 4, w - 8, h - 8, 22); x.stroke();
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `700 ${sub ? 50 : 60}px "Clash Display", "Satoshi", sans-serif`;
  x.fillText(text, w / 2, sub ? h * 0.38 : h / 2, w - 30);
  if (sub) { x.fillStyle = accent; x.font = '600 36px "Satoshi", sans-serif'; x.fillText(sub, w / 2, h * 0.72, w - 30); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeSignBoard(text, color = '#c8102e', ink = '#fff', logo = null) {
  const [c, x] = canvas(1024, 192);
  x.fillStyle = color; x.fillRect(0, 0, 1024, 192);
  x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(0, 0, 1024, 90);
  if (logo && drawLogo(x, logo, 512, 96, 860, 150, ink)) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = 104; const f = () => { x.font = `700 ${fs}px "Clash Display", "Satoshi", sans-serif`; }; f();
  while (fs > 48 && x.measureText(text).width > 900) { fs -= 4; f(); }
  x.fillText(text, 512, 100, 940);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function roundRect(x, a, b, w, h, r) {
  x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
}

export function makeGlowSprite(color = '255,230,170') {
  const [c, x] = canvas(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(${color},1)`); g.addColorStop(0.25, `rgba(${color},0.5)`); g.addColorStop(1, `rgba(${color},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeWater() {
  const r = rng(5);
  const S = 512;
  const [c, x] = canvas(S, S);
  x.fillStyle = '#2a5566'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 400; i++) { x.strokeStyle = `rgba(200,230,240,${r() * 0.12})`; x.lineWidth = 1 + r() * 2; const yy = r() * S, xx = r() * S; x.beginPath(); x.moveTo(xx, yy); x.quadraticCurveTo(xx + 20, yy - 4, xx + 40 + r() * 40, yy); x.stroke(); }
  return tex(c);
}

// Leaf atlas: dense cluster of individual leaves with alpha (for leaf-card canopies)
export function makeLeafCluster(seed = 61) {
  const r = rng(seed);
  const [c, x] = canvas(512, 512);
  x.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 480; i++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.55) * 225;
    const px = 256 + Math.cos(a) * d, py = 256 + Math.sin(a) * d;
    const L = 18 + r() * 18, W = L * (0.42 + r() * 0.15);
    const rot = a + (r() - 0.5) * 1.6;
    const g = 70 + r() * 70, rr2 = 40 + r() * 40, b = 20 + r() * 25;
    x.save(); x.translate(px, py); x.rotate(rot);
    const grd = x.createLinearGradient(0, -W, 0, W);
    grd.addColorStop(0, `rgb(${rr2 * 0.7},${g * 0.75},${b * 0.7})`); grd.addColorStop(0.5, `rgb(${rr2 + 20},${g + 30},${b + 10})`); grd.addColorStop(1, `rgb(${rr2 * 0.6},${g * 0.65},${b * 0.6})`);
    x.fillStyle = grd;
    x.beginPath(); x.moveTo(-L / 2, 0); x.quadraticCurveTo(0, -W, L / 2, 0); x.quadraticCurveTo(0, W, -L / 2, 0); x.fill();
    x.strokeStyle = 'rgba(20,35,10,0.45)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-L / 2, 0); x.lineTo(L / 2, 0); x.stroke();
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Palm frond: rib along U with leaflets either side, alpha cut-out
export function makeFrond() {
  const [c, x] = canvas(512, 128);
  x.clearRect(0, 0, 512, 128);
  x.strokeStyle = '#6b6a3a'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 64); x.lineTo(512, 64); x.stroke();
  for (let u = 18; u < 500; u += 7) {
    const len = 58 * Math.sin((u / 512) * Math.PI) + 6;
    for (const s of [-1, 1]) {
      const g = 90 + Math.random() * 50;
      x.strokeStyle = `rgb(${50 + Math.random() * 30},${g},${30 + Math.random() * 20})`;
      x.lineWidth = 4;
      x.beginPath(); x.moveTo(u, 64); x.quadraticCurveTo(u + len * 0.35, 64 + s * len * 0.6, u + len * 0.55, 64 + s * len); x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Gas station price pylon
export function makePriceSign(name, color, fuel) {
  const [c, x] = canvas(256, 384);
  x.fillStyle = color; x.fillRect(0, 0, 256, 110);
  x.fillStyle = '#fff'; x.font = 'bold 30px Inter, Arial, sans-serif'; x.textAlign = 'center';
  const words = name.toUpperCase().split(' ');
  x.fillText(words.slice(0, 2).join(' '), 128, 50); x.font = 'bold 22px Inter, Arial'; x.fillText(words.slice(2).join(' ') || 'FUEL', 128, 88);
  x.fillStyle = '#0d0f12'; x.fillRect(0, 110, 256, 274);
  const row = (label, p, y) => {
    x.fillStyle = '#e5e7eb'; x.font = 'bold 22px Inter, Arial'; x.textAlign = 'left'; x.fillText(label, 16, y);
    x.fillStyle = '#ff4136'; x.font = 'bold 54px "Courier New", monospace'; x.textAlign = 'right';
    x.fillText(p.toFixed(2).slice(0, 4), 214, y + 8); x.font = 'bold 26px "Courier New"'; x.fillText('9', 240, y - 14);
  };
  row('REGULAR', fuel.regular, 175); row('PREMIUM', fuel.premium, 250); row('DIESEL', fuel.regular + 0.4, 325);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// Shelf products: rows of packages with highlights; palette varies by store type
export function makeShelfStock(seed = 5, kind = 'grocery') {
  const r = rng(seed);
  const [c, x] = canvas(1024, 256);
  x.fillStyle = '#1a1a1a'; x.fillRect(0, 0, 1024, 256);
  const pal = {
    grocery: ['#c8102e', '#f2c14e', '#2f7d32', '#1d4ed8', '#f97316', '#ffffff', '#7c3aed', '#92400e', '#e11d48', '#0ea5e9'],
    drinks: ['#c8102e', '#1d4ed8', '#16a34a', '#f59e0b', '#111827', '#e5e7eb', '#a3e635', '#06b6d4'],
    pharmacy: ['#ffffff', '#e0f2fe', '#be123c', '#1d4ed8', '#16a34a', '#f1f5f9', '#fde68a'],
    electronics: ['#111827', '#1f2937', '#e5e7eb', '#0ea5e9', '#374151', '#f8fafc'],
  }[kind] || ['#c8102e', '#f2c14e', '#2f7d32', '#1d4ed8'];
  let px = 0;
  while (px < 1024) {
    const w = 26 + r() * 46, h = 120 + r() * 120, col = pal[Math.floor(r() * pal.length)];
    const n = 1 + Math.floor(r() * 3);
    for (let k = 0; k < n && px < 1024; k++) {
      const bottle = kind === 'drinks' && r() < 0.6;
      x.fillStyle = col;
      if (bottle) { x.fillRect(px + 3, 256 - h, w - 6, h); x.fillRect(px + w * 0.35, 256 - h - 22, w * 0.3, 24); }
      else x.fillRect(px + 1, 256 - h, w - 2, h);
      // label band, logo, highlight, shadow edge
      x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.35)'; x.fillRect(px + 4, 256 - h * 0.62, w - 8, h * 0.22);
      x.fillStyle = pal[Math.floor(r() * pal.length)]; x.beginPath(); x.arc(px + w / 2, 256 - h * 0.78, Math.min(w, h) * 0.16, 0, 7); x.fill();
      const g = x.createLinearGradient(px, 0, px + w, 0); g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(0.3, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0.4)');
      x.fillStyle = g; x.fillRect(px + 1, 256 - h - (bottle ? 22 : 0), w - 2, h + (bottle ? 22 : 0));
      px += w;
    }
    px += 2;
  }
  // price tag strip
  x.fillStyle = '#f8fafc'; x.fillRect(0, 240, 1024, 16);
  for (let i = 0; i < 1024; i += 64) { x.fillStyle = '#fde047'; x.fillRect(i + 6, 242, 40, 12); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t;
}

// Clothing on a rack (front view), and menu boards
export function makeMenuBoard(title, items, color = '#111827') {
  const [c, x] = canvas(1024, 512);
  x.fillStyle = '#121417'; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = color; x.fillRect(0, 0, 1024, 96);
  x.fillStyle = '#fff'; x.font = 'bold 54px Inter, Arial'; x.textAlign = 'center'; x.fillText(title.toUpperCase(), 512, 68);
  x.font = '600 34px Inter, Arial';
  items.slice(0, 8).forEach((it, i) => {
    const y = 150 + i * 46;
    x.textAlign = 'left'; x.fillStyle = '#e5e7eb'; x.fillText(it.name.slice(0, 34), 50, y);
    x.textAlign = 'right'; x.fillStyle = '#fbbf24'; x.fillText('$' + (it.price >= 1000 ? it.price.toLocaleString() : it.price.toFixed(2)), 980, y);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// Camouflage wrap for car paint (woodland / desert / urban)
export function makeCamo(kind = 'woodland', seed = 9) {
  const r = rng(seed);
  const pal = { woodland: ['#4b5a2e', '#6b6a3a', '#2e2a1e', '#9c8c5a'], desert: ['#c9b48a', '#a68a5b', '#7a6142', '#e0d2b0'], urban: ['#9aa0a6', '#5f6368', '#2b2e31', '#d5d8dc'], digital: ['#3d4a2a', '#6f7a46', '#232a18', '#a4a77c'] }[kind];
  const [c, x] = canvas(1024, 1024);
  x.fillStyle = pal[0]; x.fillRect(0, 0, 1024, 1024);
  for (let layer = 1; layer < pal.length; layer++) {
    x.fillStyle = pal[layer];
    const n = kind === 'digital' ? 900 : 60;
    for (let i = 0; i < n; i++) {
      const cx = r() * 1024, cy = r() * 1024;
      if (kind === 'digital') { const s = 12 + Math.floor(r() * 3) * 12; x.fillRect(Math.floor(cx / 12) * 12, Math.floor(cy / 12) * 12, s, s); continue; }
      const rad = 30 + r() * 70; x.beginPath();
      for (let a = 0; a < 12; a++) { const t = a / 12 * Math.PI * 2, rr2 = rad * (0.55 + r() * 0.7); const X = cx + Math.cos(t) * rr2 * 1.6, Y = cy + Math.sin(t) * rr2; a ? x.lineTo(X, Y) : x.moveTo(X, Y); }
      x.closePath(); x.fill();
      // wrap around edges for tiling
      for (const [ox, oy] of [[1024, 0], [-1024, 0], [0, 1024], [0, -1024]]) { x.save(); x.translate(ox, oy); x.fill(); x.restore(); }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// ---------- street grime (litter atlas, oil stains, puddle masks) ----------
export function makeLitterAtlas() {
  const S = 1024, C = 256; const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  let seed = 11; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cell = (i, fn) => { x.save(); x.translate((i % 4) * C + C / 2, Math.floor(i / 4) * C + C / 2); fn(); x.restore(); };
  const blob = (rad, n, jit) => { x.beginPath(); for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, rr = rad * (1 - jit + r() * jit * 2); x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); };
  // 0-2 crumpled paper / napkins
  for (let i = 0; i < 3; i++) cell(i, () => { blob(70 + r() * 30, 14, 0.35); x.fillStyle = ['#e9e6de', '#d8d2c2', '#f4f1ea'][i]; x.fill(); x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 3; for (let k = 0; k < 9; k++) { x.beginPath(); x.moveTo((r() - 0.5) * 110, (r() - 0.5) * 110); x.lineTo((r() - 0.5) * 110, (r() - 0.5) * 110); x.stroke(); } });
  // 3-4 crushed soda cans
  for (let i = 3; i < 5; i++) cell(i, () => { x.rotate(r() * 3); x.fillStyle = i === 3 ? '#b91c1c' : '#1d4ed8'; x.fillRect(-36, -80, 72, 160); x.fillStyle = '#c9ccd1'; x.fillRect(-36, -80, 72, 16); x.fillRect(-36, 64, 72, 16); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(-20, -60, 10, 120); });
  // 5 fast-food wrapper
  cell(5, () => { x.rotate(0.4); x.fillStyle = '#f59e0b'; blob(90, 8, 0.2); x.fill(); x.fillStyle = '#dc2626'; x.fillRect(-50, -12, 100, 24); });
  // 6 plastic cup lid / cup
  cell(6, () => { x.fillStyle = '#f8fafc'; x.beginPath(); x.ellipse(0, 0, 60, 95, 0.3, 0, 7); x.fill(); x.fillStyle = '#16a34a'; x.beginPath(); x.ellipse(0, 0, 24, 30, 0.3, 0, 7); x.fill(); });
  // 7 cigarette butts
  cell(7, () => { for (let k = 0; k < 4; k++) { x.save(); x.translate((r() - 0.5) * 140, (r() - 0.5) * 140); x.rotate(r() * 6); x.fillStyle = '#f5f5f4'; x.fillRect(-6, -26, 12, 32); x.fillStyle = '#d97706'; x.fillRect(-6, 6, 12, 18); x.restore(); } });
  // 8-10 dry leaves
  for (let i = 8; i < 11; i++) cell(i, () => { x.rotate(r() * 6); x.fillStyle = ['#7c4a1e', '#a16207', '#57534e'][i - 8]; x.beginPath(); x.moveTo(0, -100); x.quadraticCurveTo(70, -20, 0, 100); x.quadraticCurveTo(-70, -20, 0, -100); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -95); x.lineTo(0, 100); x.stroke(); });
  // 11 bottle shards / glass
  cell(11, () => { for (let k = 0; k < 7; k++) { x.save(); x.translate((r() - 0.5) * 150, (r() - 0.5) * 150); x.rotate(r() * 6); x.fillStyle = 'rgba(34,120,60,0.85)'; x.beginPath(); x.moveTo(0, -18); x.lineTo(14, 8); x.lineTo(-10, 14); x.fill(); x.restore(); } });
  // 12-13 gum / grime spots
  for (let i = 12; i < 14; i++) cell(i, () => { for (let k = 0; k < 10; k++) { x.fillStyle = `rgba(30,30,30,${0.35 + r() * 0.3})`; x.beginPath(); x.arc((r() - 0.5) * 180, (r() - 0.5) * 180, 5 + r() * 9, 0, 7); x.fill(); } });
  // 14 flyer
  cell(14, () => { x.rotate(0.7); x.fillStyle = '#fde68a'; x.fillRect(-60, -85, 120, 170); x.fillStyle = '#111'; x.fillRect(-45, -65, 90, 18); x.fillRect(-45, -35, 70, 8); x.fillRect(-45, -20, 80, 8); });
  // 15 plastic bag
  cell(15, () => { blob(95, 12, 0.3); x.fillStyle = 'rgba(240,240,240,0.8)'; x.fill(); x.strokeStyle = 'rgba(0,0,0,0.15)'; x.lineWidth = 3; x.stroke(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function makeStain() {
  const S = 256; const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 26; k++) { const g = x.createRadialGradient(128 + (r() - 0.5) * 120, 128 + (r() - 0.5) * 120, 0, 128, 128, 20 + r() * 60); g.addColorStop(0, `rgba(0,0,0,${0.18 + r() * 0.2})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); }
  const t = new THREE.CanvasTexture(c); return t;
}
export function makePuddleMask() {
  const S = 256; const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
  let seed = 3; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.filter = 'blur(6px)';
  for (let k = 0; k < 9; k++) { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(128 + (r() - 0.5) * 110, 128 + (r() - 0.5) * 110, 20 + r() * 45, 12 + r() * 30, r() * 3, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); return t;
}

// ---------- Courtyard lot (stucco, sun-bleached cracked asphalt, tropical leaves) ----------
export function makeStucco(base = '#cf9474', seed = 41) {
  const r = rng(seed); const S = 512; const [c, x] = canvas(S, S);
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) { const g = x.createRadialGradient(r() * S, r() * S, 0, r() * S, r() * S, 40 + r() * 120); const v = r() < 0.5 ? '255,235,215' : '90,50,35'; g.addColorStop(0, `rgba(${v},${0.05 + r() * 0.06})`); g.addColorStop(1, `rgba(${v},0)`); x.fillStyle = g; x.fillRect(0, 0, S, S); }
  noise(x, S, S, 26000, r, 0.1);
  // rain streaks + dirty base
  for (let i = 0; i < 40; i++) { const sx = r() * S; x.fillStyle = `rgba(70,45,35,${0.03 + r() * 0.05})`; x.fillRect(sx, 0, 2 + r() * 6, S * (0.3 + r() * 0.7)); }
  const gb = x.createLinearGradient(0, S * 0.78, 0, S); gb.addColorStop(0, 'rgba(60,40,30,0)'); gb.addColorStop(1, 'rgba(60,40,30,0.35)'); x.fillStyle = gb; x.fillRect(0, 0, S, S);
  return tex(c);
}
export function makeLotAsphalt(seed = 43) {
  const r = rng(seed); const S = 1024; const [c, x] = canvas(S, S);
  x.fillStyle = '#8d8a84'; x.fillRect(0, 0, S, S);
  noise(x, S, S, 90000, r, 0.18);
  for (let i = 0; i < 60; i++) { const g = x.createRadialGradient(r() * S, r() * S, 0, r() * S, r() * S, 30 + r() * 160); const v = r() < 0.55 ? '60,58,55' : '190,186,178'; g.addColorStop(0, `rgba(${v},${0.06 + r() * 0.1})`); g.addColorStop(1, `rgba(${v},0)`); x.fillStyle = g; x.fillRect(0, 0, S, S); }
  // alligator cracks
  x.lineCap = 'round';
  const crack = (px, py, a, len, w) => {
    for (let k = 0; k < len; k++) {
      const nx = px + Math.cos(a) * 9, ny = py + Math.sin(a) * 9;
      x.strokeStyle = `rgba(30,28,26,${0.55 + r() * 0.3})`; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke();
      x.strokeStyle = 'rgba(200,196,188,0.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px + 1.5, py + 1.5); x.lineTo(nx + 1.5, ny + 1.5); x.stroke();
      px = nx; py = ny; a += (r() - 0.5) * 0.9; w = Math.max(0.8, w * 0.985);
      if (r() < 0.07 && len > 6) crack(px, py, a + (r() < 0.5 ? 1 : -1) * (0.8 + r()), Math.floor(len * 0.4), w * 0.7);
    }
  };
  for (let i = 0; i < 26; i++) crack(r() * S, r() * S, r() * 6.28, 18 + Math.floor(r() * 50), 1.5 + r() * 2.2);
  // oil drips and patched tar
  for (let i = 0; i < 14; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); x.save(); x.translate(r() * S, r() * S); x.scale(20 + r() * 50, 10 + r() * 30); g.addColorStop(0, 'rgba(25,22,20,0.35)'); g.addColorStop(1, 'rgba(25,22,20,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
  for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(40,40,42,0.16)'; x.fillRect(r() * S, r() * S, 40 + r() * 80, 20 + r() * 40); }
  return tex(c);
}
export function makeTropLeaf(kind = 'broad', seed = 47) {
  const r = rng(seed); const [c, x] = canvas(256, 512);
  x.clearRect(0, 0, 256, 512);
  const g = x.createLinearGradient(0, 0, 256, 0);
  if (kind === 'agave') { g.addColorStop(0, '#5f7f58'); g.addColorStop(0.5, '#93ad86'); g.addColorStop(1, '#5f7f58'); }
  else { g.addColorStop(0, '#2f5a1e'); g.addColorStop(0.5, '#5f8f35'); g.addColorStop(1, '#2f5a1e'); }
  x.fillStyle = g; x.beginPath();
  if (kind === 'agave') { x.moveTo(128, 0); x.quadraticCurveTo(220, 300, 200, 512); x.lineTo(56, 512); x.quadraticCurveTo(36, 300, 128, 0); }
  else { x.moveTo(128, 6); x.bezierCurveTo(262, 120, 250, 380, 136, 512); x.lineTo(120, 512); x.bezierCurveTo(6, 380, -6, 120, 128, 6); }
  x.fill();
  // midrib + veins + tears
  x.strokeStyle = kind === 'agave' ? 'rgba(220,230,200,0.5)' : 'rgba(200,220,140,0.65)'; x.lineWidth = 4; x.beginPath(); x.moveTo(128, 0); x.lineTo(128, 512); x.stroke();
  if (kind !== 'agave') {
    x.lineWidth = 1.2;
    for (let y = 30; y < 500; y += 9) { x.strokeStyle = `rgba(30,60,20,${0.25 + r() * 0.2})`; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(128, y); x.quadraticCurveTo(128 + s * 60, y - 8, 128 + s * 125, y - 30); x.stroke(); } }
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) { const y = 80 + r() * 380, s = r() < 0.5 ? -1 : 1; x.lineWidth = 2 + r() * 2; x.beginPath(); x.moveTo(128 + s * 130, y - 30); x.quadraticCurveTo(128 + s * 60, y - 8, 128 + s * 12, y); x.stroke(); }
    x.globalCompositeOperation = 'source-over';
    // sun-burnt edges
    for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(150,120,50,${r() * 0.25})`; x.beginPath(); x.arc(r() < 0.5 ? 20 + r() * 30 : 206 + r() * 30, r() * 512, 6 + r() * 14, 0, 7); x.fill(); }
  }
  noise(x, 256, 512, 5000, r, 0.08);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------- v5 residential materials (colour map + bump map from the same height field) ----------
function bumpTex(c) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
// lap siding: 1 uv = 2.5m (boxGeo uv scale), boards ~17cm
export function makeLapSiding(color, seed = 71) {
  const r = rng(seed), S = 512, B = 36;
  const [c, x] = canvas(S, S), [h, hx] = canvas(S, S);
  x.fillStyle = color; x.fillRect(0, 0, S, S);
  hx.fillStyle = '#000'; hx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += B) {
    const g = x.createLinearGradient(0, y, 0, y + B);
    g.addColorStop(0, 'rgba(0,0,0,0.28)'); g.addColorStop(0.12, 'rgba(255,255,255,0.10)'); g.addColorStop(0.9, 'rgba(0,0,0,0.02)'); g.addColorStop(1, 'rgba(0,0,0,0.06)');
    x.fillStyle = g; x.fillRect(0, y, S, B);
    const hg = hx.createLinearGradient(0, y, 0, y + B); hg.addColorStop(0, '#202020'); hg.addColorStop(0.06, '#606060'); hg.addColorStop(1, '#f0f0f0');
    hx.fillStyle = hg; hx.fillRect(0, y, S, B);
    for (let k = 0; k < 18; k++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.035})`; x.fillRect(r() * S, y + 3 + r() * (B - 6), 60 + r() * 200, 1); }
    // butt joints
    if (r() < 0.6) { const jx = r() * S; x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(jx, y, 2, B); hx.fillStyle = '#303030'; hx.fillRect(jx, y, 2, B); }
  }
  noise(x, S, S, 3000, r, 0.04);
  const t = tex(c); return { map: t, bump: bumpTex(h) };
}
// Texas brick: 1 uv = 2.5m; modular brick 20x6.7cm + 1cm mortar
export function makeHouseBrick(palette = ['#9a5a44', '#a8664c', '#8c4f3c', '#b37658', '#7d4636'], mortar = '#cfc6b6', seed = 73) {
  const r = rng(seed), S = 1024, rows = 36, bw = S / 12, bh = S / rows;
  const [c, x] = canvas(S, S), [h, hx] = canvas(S, S);
  x.fillStyle = mortar; x.fillRect(0, 0, S, S); hx.fillStyle = '#303030'; hx.fillRect(0, 0, S, S);
  for (let row = 0; row < rows; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let k = -1; k < 13; k++) {
      const x0 = k * bw + off + 2, y0 = row * bh + 2, w = bw - 4, hh = bh - 4;
      const col = palette[Math.floor(r() * palette.length)];
      x.fillStyle = col; x.fillRect(x0, y0, w, hh);
      x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,240,220'},${r() * 0.12})`; x.fillRect(x0, y0, w, hh);
      for (let s = 0; s < 14; s++) { x.fillStyle = `rgba(0,0,0,${r() * 0.18})`; x.fillRect(x0 + r() * w, y0 + r() * hh, 1 + r() * 3, 1 + r() * 2); }
      x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(x0, y0, w, 2);
      hx.fillStyle = `rgb(${200 + r() * 40},${200 + r() * 40},${200 + r() * 40})`; hx.fillRect(x0, y0, w, hh);
    }
  }
  noise(x, S, S, 9000, r, 0.06);
  return { map: tex(c), bump: bumpTex(h) };
}
// architectural (dimensional) shingles — 1 uv = 3m (roof uvs divided by 3)
export function makeArchShingles(color = '#45474b', seed = 75) {
  const r = rng(seed), S = 1024, rowH = 24;
  const [c, x] = canvas(S, S), [h, hx] = canvas(S, S);
  x.fillStyle = color; x.fillRect(0, 0, S, S); hx.fillStyle = '#808080'; hx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += rowH) {
    let xx = -r() * 40;
    while (xx < S) {
      const w = 18 + r() * 34, v = (r() - 0.5) * 0.45;
      x.fillStyle = v > 0 ? `rgba(255,255,255,${v * 0.35})` : `rgba(0,0,0,${-v * 0.6})`; x.fillRect(xx, y, w, rowH - 3);
      hx.fillStyle = `rgb(${150 + r() * 80 | 0},${150 + r() * 80 | 0},${150 + r() * 80 | 0})`; hx.fillRect(xx, y, w, rowH - 3);
      xx += w;
    }
    x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(0, y + rowH - 3, S, 3); hx.fillStyle = '#101010'; hx.fillRect(0, y + rowH - 3, S, 3);
  }
  // granules
  for (let i = 0; i < 60000; i++) { const v = r() < 0.5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${r() * 0.16})`; x.fillRect(r() * S, r() * S, 1.5, 1.5); }
  return { map: tex(c), bump: bumpTex(h) };
}
// raised-panel steel garage door (2 cars wide: 4.8 x 2.3m), optional window row
export function makeGarageDoor(color = '#ece9e2', windows = true, seed = 77) {
  const r = rng(seed), W = 512, H = 256;
  const [c, x] = canvas(W, H), [h, hx] = canvas(W, H);
  x.fillStyle = color; x.fillRect(0, 0, W, H); hx.fillStyle = '#808080'; hx.fillRect(0, 0, W, H);
  const rows = 4, cols = 8, ph = H / rows, pw = W / cols;
  for (let i = 0; i < rows; i++) {
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, i * ph, W, 2);
    for (let j = 0; j < cols; j++) {
      const x0 = j * pw + 8, y0 = i * ph + 9, w = pw - 16, hh = ph - 18;
      if (windows && i === 0) {
        const g = x.createLinearGradient(0, y0, 0, y0 + hh); g.addColorStop(0, '#5d6b74'); g.addColorStop(1, '#1d262c');
        x.fillStyle = g; x.fillRect(x0, y0, w, hh); hx.fillStyle = '#404040'; hx.fillRect(x0, y0, w, hh); continue;
      }
      x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(x0, y0 + hh - 3, w, 3); x.fillRect(x0 + w - 3, y0, 3, hh);
      x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(x0, y0, w, 3); x.fillRect(x0, y0, 3, hh);
      hx.fillStyle = '#c8c8c8'; hx.fillRect(x0 + 4, y0 + 4, w - 8, hh - 8);
    }
  }
  noise(x, W, H, 1500, r, 0.03);
  const t = tex(c, true, false); return { map: t, bump: bumpTex(h) };
}
// 6-panel front door
export function makeFrontDoor(color = '#5a2e1e') {
  const [c, x] = canvas(128, 256);
  x.fillStyle = color; x.fillRect(0, 0, 128, 256);
  for (const [px, py, w, hh] of [[14, 14, 44, 50], [70, 14, 44, 50], [14, 78, 44, 76], [70, 78, 44, 76], [14, 168, 44, 74], [70, 168, 44, 74]]) {
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(px, py + hh - 3, w, 3); x.fillRect(px + w - 3, py, 3, hh);
    x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(px, py, w, 3); x.fillRect(px, py, 3, hh);
  }
  x.fillStyle = '#c9a24a'; x.beginPath(); x.arc(108, 138, 5, 0, 7); x.fill();
  return tex(c, true, false);
}
// wood privacy fence (cedar pickets), 1 uv = 2.5m
export function makeFence(seed = 79) {
  const r = rng(seed), S = 512;
  const [c, x] = canvas(S, S);
  for (let i = 0; i < S; i += 20) {
    const t = 0.75 + r() * 0.35; x.fillStyle = `rgb(${150 * t | 0},${108 * t | 0},${74 * t | 0})`; x.fillRect(i, 0, 19, S);
    for (let k = 0; k < 14; k++) { x.fillStyle = `rgba(40,20,8,${r() * 0.2})`; x.fillRect(i + r() * 18, r() * S, 1, 30 + r() * 140); }
    x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(i + 19, 0, 1, S);
    if (r() < 0.3) { x.fillStyle = 'rgba(30,15,5,0.5)'; x.beginPath(); x.arc(i + 4 + r() * 10, r() * S, 2 + r() * 2, 0, 7); x.fill(); }
  }
  noise(x, S, S, 2000, r, 0.05);
  return tex(c);
}
// shrub leaf texture (for rounded bushes)
export function makeShrub(seed = 81) {
  const r = rng(seed), S = 256;
  const [c, x] = canvas(S, S);
  x.fillStyle = '#2c4a1f'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) {
    const g = 60 + r() * 70; x.fillStyle = `rgba(${g * 0.55 | 0},${g | 0},${g * 0.35 | 0},${0.5 + r() * 0.5})`;
    x.beginPath(); x.ellipse(r() * S, r() * S, 2 + r() * 3, 1 + r() * 2, r() * 3, 0, 7); x.fill();
  }
  return tex(c);
}

// ---------- v8 GTA VI-style street frontage ----------
// Shop window seen from the street: recessed glass, lit interior, optional center glass door.
export function makeShopWindow(kind = 'fashion', seed = 81, door = true) {
  const r = rng(seed); const W = 1024, H = 512;
  const [c, x] = canvas(W, H); const [e, ex] = canvas(W, H);
  const tone = { fashion: [255, 232, 200], food: [255, 214, 150], market: [235, 246, 255], salon: [255, 205, 220], pawn: [255, 236, 170], dark: [90, 80, 70] }[kind] || [255, 230, 190];
  const draw = (ctx, lit) => {
    const k = lit ? 1 : 0.42;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgb(${tone[0] * k},${tone[1] * k},${tone[2] * k})`); g.addColorStop(0.55, `rgb(${tone[0] * k * 0.62},${tone[1] * k * 0.55},${tone[2] * k * 0.48})`); g.addColorStop(1, `rgb(${40 * k},${30 * k},${24 * k})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) { const cx = 80 + i * 170, gg = ctx.createRadialGradient(cx, 10, 2, cx, 10, 120); gg.addColorStop(0, lit ? 'rgba(255,246,225,0.55)' : 'rgba(255,255,255,0.18)'); gg.addColorStop(1, 'rgba(255,240,210,0)'); ctx.fillStyle = gg; ctx.fillRect(cx - 120, 0, 240, 150); }
    if (kind === 'fashion' || kind === 'salon') {
      // clothing racks + mannequins
      for (let i = 0; i < 4; i++) { const rx = 60 + i * 250 + r() * 30; ctx.fillStyle = 'rgba(30,26,24,0.9)'; ctx.fillRect(rx, 210, 170, 5); for (let j = 0; j < 12; j++) { ctx.fillStyle = `hsla(${(seed * 37 + j * 53 + i * 90) % 360},${lit ? 35 : 20}%,${lit ? 42 : 30}%,0.95)`; ctx.fillRect(rx + 4 + j * 14, 215, 11, 70 + ((j * 7) % 30)); } }
      const man = (mx, s) => { ctx.fillStyle = lit ? 'rgba(235,228,218,0.95)' : 'rgba(120,115,110,0.9)'; ctx.beginPath(); ctx.arc(mx, H - 300 * s, 16 * s, 0, 7); ctx.fill(); ctx.fillStyle = `hsl(${(seed * 71 + mx) % 360},45%,${lit ? 38 : 22}%)`; ctx.fillRect(mx - 26 * s, H - 280 * s, 52 * s, 120 * s); ctx.fillStyle = lit ? 'rgba(40,40,48,0.95)' : '#222'; ctx.fillRect(mx - 22 * s, H - 160 * s, 18 * s, 120 * s); ctx.fillRect(mx + 4 * s, H - 160 * s, 18 * s, 120 * s); ctx.fillStyle = 'rgba(20,20,20,0.9)'; ctx.fillRect(mx - 4, H - 40 * s, 8, 40 * s); };
      man(140, 1.05); man(W - 150, 1); if (r() < 0.6) man(300, 0.95);
    } else if (kind === 'food') {
      ctx.fillStyle = lit ? 'rgba(20,14,10,0.92)' : 'rgba(15,12,10,0.95)'; ctx.fillRect(0, 300, W, 18); // counter
      for (let i = 0; i < 4; i++) { ctx.fillStyle = lit ? '#1b1b1f' : '#111'; ctx.fillRect(90 + i * 240, 70, 190, 90); ctx.fillStyle = lit ? 'rgba(255,200,90,0.9)' : 'rgba(120,90,50,0.8)'; for (let j = 0; j < 5; j++) ctx.fillRect(100 + i * 240, 80 + j * 16, 120 + ((j * 31) % 50), 8); }
      for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(25,18,14,0.95)'; ctx.fillRect(60 + i * 160, 370, 90, 10); ctx.fillRect(100 + i * 160, 380, 10, 90); }
    } else if (kind === 'market') {
      for (let row = 0; row < 4; row++) { const y = 120 + row * 85; ctx.fillStyle = 'rgba(40,40,44,0.9)'; ctx.fillRect(20, y + 60, W - 40, 6); for (let k = 0; k < 60; k++) { ctx.fillStyle = `hsla(${(k * 47 + row * 80) % 360},${lit ? 55 : 30}%,${lit ? 50 : 32}%,0.95)`; const hh = 22 + ((k * 13 + row * 7) % 30); ctx.fillRect(28 + k * 16.4, y + 60 - hh, 12, hh); } }
    } else if (kind === 'pawn') {
      for (let i = 0; i < 3; i++) { ctx.fillStyle = 'rgba(20,20,24,0.9)'; ctx.fillRect(60 + i * 320, 260, 260, 120); ctx.fillStyle = lit ? 'rgba(255,230,150,0.9)' : 'rgba(150,130,80,0.8)'; for (let j = 0; j < 14; j++) ctx.fillRect(70 + i * 320 + (j % 7) * 36, 270 + Math.floor(j / 7) * 50, 22, 30); }
      ctx.strokeStyle = 'rgba(30,30,30,0.85)'; ctx.lineWidth = 5; for (let gx = 0; gx < W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    }
    // shopper silhouettes
    ctx.fillStyle = lit ? 'rgba(25,18,14,0.88)' : 'rgba(15,12,10,0.9)';
    const fig = (fx, s2) => { ctx.beginPath(); ctx.arc(fx, H - 330 * s2, 20 * s2, 0, 7); ctx.fill(); ctx.fillRect(fx - 28 * s2, H - 305 * s2, 56 * s2, 170 * s2); ctx.fillRect(fx - 24 * s2, H - 140 * s2, 20 * s2, 140 * s2); ctx.fillRect(fx + 4 * s2, H - 140 * s2, 20 * s2, 140 * s2); };
    if (kind !== 'dark') { if (r() < 0.8) fig(420 + r() * 300, 0.9 + r() * 0.15); if (r() < 0.4) fig(200 + r() * 80, 0.85); }
    ctx.fillStyle = lit ? 'rgba(255,230,190,0.22)' : 'rgba(255,255,255,0.06)'; ctx.fillRect(0, H - 40, W, 40);
  };
  draw(x, false); draw(ex, true);
  // glass: darken day map, reflection streaks, frames, door
  x.fillStyle = 'rgba(20,30,38,0.35)'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 3; i++) { const sx = r() * W; x.fillStyle = 'rgba(255,255,255,0.10)'; x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx + 120, 0); x.lineTo(sx - 40, H); x.lineTo(sx - 160, H); x.fill(); }
  for (const ctx of [x, ex]) { ctx.fillStyle = ctx === x ? '#15181b' : '#000'; ctx.fillRect(0, 0, W, 10); ctx.fillRect(0, H - 14, W, 14); ctx.fillRect(0, 0, 10, H); ctx.fillRect(W - 10, 0, 10, H); ctx.fillRect(0, 96, W, 8); }
  if (door) for (const ctx of [x, ex]) { const dc = ctx === x ? '#15181b' : '#000'; ctx.fillStyle = dc; ctx.fillRect(W / 2 - 130, 104, 12, H); ctx.fillRect(W / 2 + 118, 104, 12, H); ctx.fillRect(W / 2 - 4, 104, 8, H); ctx.fillStyle = ctx === x ? '#c9ccd0' : 'rgba(120,120,120,1)'; ctx.fillRect(W / 2 - 26, 270, 8, 90); ctx.fillRect(W / 2 + 18, 270, 8, 90); if (ctx === x) { ctx.fillStyle = '#e8e8e8'; ctx.font = '600 22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('OPEN', W / 2 - 66, 200); } else { ctx.fillStyle = 'rgba(255,60,80,1)'; ctx.font = '700 24px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('OPEN', W / 2 - 66, 200); } }
  if (kind === 'dark') { ex.fillStyle = 'rgba(0,0,0,0.7)'; ex.fillRect(0, 0, W, H); }
  return { map: tex(c, true, false), emissive: tex(e, true, false) };
}

// Corrugated roll-up security shutter with grime and a sticker or tag
export function makeShutter(seed = 91, tint = '#7c8085') {
  const r = rng(seed); const W = 512, H = 512; const [c, x] = canvas(W, H); const [b, bx] = canvas(W, H);
  x.fillStyle = tint; x.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 10) { const g = x.createLinearGradient(0, y, 0, y + 10); g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.5, 'rgba(0,0,0,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); x.fillStyle = g; x.fillRect(0, y, W, 10); const gb = bx.createLinearGradient(0, y, 0, y + 10); gb.addColorStop(0, '#fff'); gb.addColorStop(1, '#000'); bx.fillStyle = gb; bx.fillRect(0, y, W, 10); }
  noise(x, W, H, 9000, r, 0.12);
  for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(60,45,30,${0.05 + r() * 0.1})`; x.fillRect(r() * W, H * 0.4 + r() * H * 0.6, 4 + r() * 30, 40 + r() * 140); }
  const gb = x.createLinearGradient(0, H * 0.75, 0, H); gb.addColorStop(0, 'rgba(40,30,20,0)'); gb.addColorStop(1, 'rgba(40,30,20,0.45)'); x.fillStyle = gb; x.fillRect(0, 0, W, H);
  if (r() < 0.6) { x.save(); x.translate(120 + r() * 260, 250 + r() * 120); x.rotate(-0.12); x.font = '900 64px "Satoshi", sans-serif'; x.lineWidth = 7; x.strokeStyle = 'rgba(20,20,20,0.75)'; x.fillStyle = ['#d1495b', '#3fa7d6', '#f4d35e', '#9b5de5'][Math.floor(r() * 4)]; const tag = ['RXK', 'TULIP', 'VICE', 'D-TOWN', 'KAOS'][Math.floor(r() * 5)]; x.strokeText(tag, 0, 0); x.fillText(tag, 0, 0); x.restore(); }
  x.fillStyle = '#2a2c2e'; x.fillRect(W / 2 - 40, H - 22, 80, 10);
  x.fillStyle = '#f2efe6'; x.fillRect(W - 120, 170, 70, 46); x.fillStyle = '#c1121f'; x.font = '700 13px sans-serif'; x.textAlign = 'center'; x.fillText('NO', W - 85, 188); x.fillText('PARKING', W - 85, 206);
  const t = tex(c, true, false); const bt = tex(b, false, false); return { map: t, bump: bt };
}

// Painted steel service door with a warning sticker
export function makeServiceDoor(color = '#9aa0a4') {
  const W = 256, H = 512; const [c, x] = canvas(W, H); const r = rng(97);
  x.fillStyle = color; x.fillRect(0, 0, W, H); noise(x, W, H, 4000, r, 0.1);
  x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 6; x.strokeRect(8, 8, W - 16, H - 8);
  x.fillStyle = '#3b3e40'; x.fillRect(30, 250, 26, 50);
  x.fillStyle = '#f5f1e6'; x.fillRect(70, 110, 120, 86); x.fillStyle = '#c1121f'; x.fillRect(70, 110, 120, 22);
  x.fillStyle = '#fff'; x.font = '700 15px sans-serif'; x.textAlign = 'center'; x.fillText('EMPLOYEES', 130, 127);
  x.fillStyle = '#222'; x.font = '700 14px sans-serif'; x.fillText('ONLY', 130, 152); x.font = '600 11px sans-serif'; x.fillText('ALARM WILL', 130, 172); x.fillText('SOUND', 130, 186);
  const g = x.createLinearGradient(0, H * 0.7, 0, H); g.addColorStop(0, 'rgba(50,40,30,0)'); g.addColorStop(1, 'rgba(50,40,30,0.4)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  return tex(c, true, false);
}

// Neon channel letters on a transparent background (map + emissive)
export function makeNeonText(text, color = '#ff3366', opts = {}) {
  const { W = 1024, H = 256, font = '"Clash Display", "Satoshi", sans-serif', weight = 800, script = false } = opts;
  const [c, x] = canvas(W, H);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = script ? 170 : 150; const f = () => { x.font = script ? `italic 700 ${fs}px "Brush Script MT", "Segoe Script", cursive` : `${weight} ${fs}px ${font}`; }; f();
  while (fs > 40 && x.measureText(text).width > W - 70) { fs -= 4; f(); }
  x.shadowColor = color; x.shadowBlur = 34; x.fillStyle = color; x.fillText(text, W / 2, H / 2 + 6);
  x.shadowBlur = 14; x.fillText(text, W / 2, H / 2 + 6);
  x.shadowBlur = 0; x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillText(text, W / 2, H / 2 + 6);
  x.fillStyle = color; x.globalAlpha = 0.6; x.fillText(text, W / 2, H / 2 + 6); x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Painted letters / logo on a cream wall panel (lit by goosenecks at night)
export function makeWallLetters(text, ink = '#1b1b1f', bg = '#e6dfd1', logo = null, sub = '') {
  const W = 1024, H = 384; const [c, x] = canvas(W, H); const r = rng(text.length * 13 + 5);
  x.fillStyle = bg; x.fillRect(0, 0, W, H); noise(x, W, H, 12000, r, 0.06);
  if (!(logo && drawLogo(x, logo, W / 2, H * 0.47, W * 0.78, H * 0.62, ink))) {
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    let fs = 150; const f = () => { x.font = `italic 700 ${fs}px "Brush Script MT", "Segoe Script", Georgia, serif`; }; f();
    while (fs > 40 && x.measureText(text).width > W - 120) { fs -= 4; f(); }
    x.fillText(text, W / 2, H * 0.43);
  }
  if (sub) { x.fillStyle = ink; x.font = '700 40px "Satoshi", sans-serif'; x.textAlign = 'center'; x.fillText(sub.toUpperCase(), W / 2, H * 0.86, W - 100); }
  return tex(c, true, false);
}

// Fabric awning with weave + optional stripes
export function makeAwning(color = '#8e1b22', stripes = false, seed = 101) {
  const r = rng(seed); const S = 256; const [c, x] = canvas(S, S);
  x.fillStyle = color; x.fillRect(0, 0, S, S);
  if (stripes) { x.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < S; i += 64) x.fillRect(i, 0, 32, S); }
  for (let y = 0; y < S; y += 2) { x.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.05})`; x.fillRect(0, y, S, 1); }
  const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.25)'); x.fillStyle = g; x.fillRect(0, 0, S, S);
  noise(x, S, S, 3000, r, 0.08);
  return tex(c);
}

// Cone of light from gooseneck lamps washing down a wall (additive)
export function makeWallWash(n = 3) {
  const W = 512, H = 256; const [c, x] = canvas(W, H);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const cx = (W / n) * (i + 0.5);
    const g = x.createRadialGradient(cx, 0, 4, cx, 30, H * 1.05);
    g.addColorStop(0, 'rgba(255,236,200,0.95)'); g.addColorStop(0.35, 'rgba(255,220,170,0.45)'); g.addColorStop(1, 'rgba(255,200,140,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(cx - 20, 0); x.lineTo(cx + 20, 0); x.lineTo(cx + W / n * 0.75, H); x.lineTo(cx - W / n * 0.75, H); x.closePath(); x.fill();
  }
  return tex(c, true, false);
}

// Soft rectangular spill of window light on the sidewalk (additive)
export function makeSpill() {
  const W = 256, H = 128; const [c, x] = canvas(W, H);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,215,160,0.9)'); g.addColorStop(1, 'rgba(255,200,140,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const s = x.createLinearGradient(0, 0, W, 0); s.addColorStop(0, 'rgba(0,0,0,1)'); s.addColorStop(0.15, 'rgba(0,0,0,0)'); s.addColorStop(0.85, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = s; x.fillRect(0, 0, W, H);
  return tex(c, true, false);
}

// Decorative lattice screen (alpha) for theater / boutique facades
export function makeLattice() {
  const S = 256; const [c, x] = canvas(S, S);
  x.clearRect(0, 0, S, S); x.strokeStyle = '#efe9dc'; x.lineWidth = 14;
  for (let i = -S; i < S * 2; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + S, S); x.stroke(); x.beginPath(); x.moveTo(i + S, 0); x.lineTo(i, S); x.stroke(); }
  return tex(c);
}

// Herringbone-ish brick pavers (sidewalk aprons, villa gates)
export function makePavers() {
  const S = 256; const [c, x] = canvas(S, S); const r = rng(311);
  x.fillStyle = '#5c4334'; x.fillRect(0, 0, S, S);
  for (let row = 0; row < 16; row++) for (let col = -1; col < 9; col++) {
    const bw = 32, bh = 16, ox = (row % 2) * 16;
    const l = 0.75 + r() * 0.35; x.fillStyle = `rgb(${Math.round(176 * l)},${Math.round(118 * l)},${Math.round(88 * l)})`;
    x.fillRect(col * bw + ox + 1, row * bh + 1, bw - 2, bh - 2);
  }
  noise(x, S, S, 5000, r, 0.1);
  return tex(c);
}
