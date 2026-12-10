// Photographic sky: blends real HDR sky captures (Poly Haven, CC0) across the day,
// aligns each capture's sun with the game sun, and derives reflections + haze color.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { DataUtils } from 'three';

const BASE = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr';
// keyframes: hour -> sky capture. Same location (Qwantani) so transitions are seamless.
export const SKY_KEYS = [
  { id: 'night', file: 'qwantani_night_puresky', gain: 1.0 },
  { id: 'dawn', file: 'qwantani_sunrise_puresky', gain: 1.0 },
  { id: 'morning', file: 'qwantani_mid_morning_puresky', gain: 1.0 },
  { id: 'noon', file: 'qwantani_noon_puresky', gain: 1.0 },
  { id: 'late', file: 'qwantani_late_afternoon_puresky', gain: 1.0 },
  { id: 'sunset', file: 'qwantani_sunset_puresky', gain: 1.0 },
  { id: 'dusk', file: 'qwantani_dusk_2_puresky', gain: 1.0 },
];
// [hour, key, brightness target] — brightness is the mean sky radiance we map each capture to
const TIMELINE = [
  [0, 'night', 0.05], [4.9, 'night', 0.05], [5.7, 'dusk', 0.3], [6.4, 'dawn', 0.9], [8.2, 'morning', 1.5],
  [11, 'noon', 1.8], [14, 'noon', 1.8], [16.2, 'late', 1.5], [18.0, 'sunset', 0.85], [18.9, 'sunset', 0.62],
  [19.6, 'dusk', 0.32], [20.4, 'night', 0.05], [24, 'night', 0.05],
];

const VS = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`;
const FS = /* glsl */`
uniform sampler2D tA; uniform sampler2D tB; uniform float mixT; uniform float gA; uniform float gB;
uniform float rotA; uniform float rotB; uniform vec3 horizon; uniform float hasB;
varying vec3 vDir;
#define PI 3.141592653589793
vec3 samp(sampler2D t, vec3 d, float rot){
  float a = atan(d.z, d.x) + rot;
  vec2 uv = vec2(a / (2.0*PI) + 0.5, asin(clamp(d.y,-1.0,1.0)) / PI + 0.5);
  return texture2D(t, uv).rgb;
}
void main(){
  vec3 d = normalize(vDir);
  vec3 dd = vec3(d.x, max(d.y, 0.004), d.z);
  dd = normalize(dd);
  vec3 c = samp(tA, dd, rotA) * gA;
  if (hasB > 0.5) c = mix(c, samp(tB, dd, rotB) * gB, mixT);
  // below the horizon: dissolve into the haze color (ground haze)
  float below = smoothstep(0.0, -0.06, d.y);
  // atmospheric haze band hugging the horizon
  float band = exp(-max(d.y, 0.0) * 40.0) * 0.35;
  c = mix(c, horizon, clamp(band + below, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
}`;

export class PhotoSky {
  constructor(renderer, res = '2k') {
    this.renderer = renderer;
    this.res = res;
    this.keys = {};
    this.ready = false;
    this.pm = new THREE.PMREMGenerator(renderer);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, depthWrite: false, depthTest: true, side: THREE.BackSide, fog: false,
      uniforms: { tA: { value: null }, tB: { value: null }, mixT: { value: 0 }, gA: { value: 1 }, gB: { value: 1 }, rotA: { value: 0 }, rotB: { value: 0 }, horizon: { value: new THREE.Color() }, hasB: { value: 0 } },
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(8000, 64, 32), this.material);
    this.mesh.renderOrder = -1000; this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.horizon = new THREE.Color();
    this.envIntensity = 1;
    this.skyLevel = 1;
  }

  // load all captures; priority order based on current hour
  async load(hour, onProgress) {
    const loader = new RGBELoader();
    loader.setDataType(THREE.HalfFloatType);
    const order = this.priority(hour);
    let done = 0;
    const one = (k) => new Promise((res) => {
      loader.load(`${BASE}/${this.res}/${k.file}_${this.res}.hdr`, (tex) => {
        try { this.keys[k.id] = this.analyse(k, tex); } catch (e) { console.warn('sky analyse', e); }
        done++; onProgress?.(done, SKY_KEYS.length); res();
      }, undefined, () => { done++; onProgress?.(done, SKY_KEYS.length); res(); });
    });
    // first the two captures needed right now, then the rest in the background
    await Promise.all(order.slice(0, 2).map(one));
    this.ready = Object.keys(this.keys).length > 0;
    this.rest = Promise.all(order.slice(2).map(one));
    return this.ready;
  }

  priority(hour) {
    const seg = this.segment(hour);
    const ids = [seg.a, seg.b];
    for (const k of SKY_KEYS) if (!ids.includes(k.id)) ids.push(k.id);
    return ids.map((id) => SKY_KEYS.find((k) => k.id === id));
  }

  segment(hour) {
    for (let i = 0; i < TIMELINE.length - 1; i++) {
      const [h0, a, l0] = TIMELINE[i], [h1, b, l1] = TIMELINE[i + 1];
      if (hour >= h0 && hour < h1) {
        const t = (hour - h0) / (h1 - h0);
        const s = t * t * (3 - 2 * t);
        return { a, b, t: a === b ? 0 : s, level: l0 + (l1 - l0) * s };
      }
    }
    return { a: 'night', b: 'night', t: 0, level: 0.05 };
  }

  // decode once: find sun, mean sky radiance, horizon color; build a clamped env map
  analyse(k, tex) {
    const { width: W, height: H, data } = tex.image;
    const dw = 512, dh = 256, sx = W / dw, sy = H / dh;
    const env = new Float32Array(dw * dh * 4);
    let best = -1, bx = 0, by = 0, sum = 0, cnt = 0;
    const hz = [0, 0, 0]; let hn = 0;
    const half = (i) => DataUtils.fromHalfFloat(data[i]);
    for (let y = 0; y < dh; y++) {
      for (let x = 0; x < dw; x++) {
        let r = 0, g = 0, b = 0, n = 0;
        for (let yy = 0; yy < sy; yy += Math.max(1, sy >> 1)) for (let xx = 0; xx < sx; xx += Math.max(1, sx >> 1)) {
          const px = Math.floor(x * sx + xx), py = Math.floor(y * sy + yy);
          const i = (py * W + px) * 4;
          const R = half(i), G = half(i + 1), B = half(i + 2);
          const L = R * 0.2126 + G * 0.7152 + B * 0.0722;
          if (L > best) { best = L; bx = px; by = py; }
          r += R; g += G; b += B; n++;
        }
        r /= n; g /= n; b /= n;
        const L = r * 0.2126 + g * 0.7152 + b * 0.0722;
        const cl = Math.min(1, 24 / Math.max(L, 1e-4));
        const o = (y * dw + x) * 4;
        env[o] = r * cl; env[o + 1] = g * cl; env[o + 2] = b * cl; env[o + 3] = 1;
        // upper hemisphere (image rows above middle)
        if (y < dh / 2) { const lc = Math.min(L, 12); sum += lc; cnt++; }
        // horizon band: ~1..7 degrees above horizon
        const el = (0.5 - (y + 0.5) / dh) * 180;
        if (el > 1 && el < 7) { hz[0] += Math.min(r, 8); hz[1] += Math.min(g, 8); hz[2] += Math.min(b, 8); hn++; }
      }
    }
    const mean = sum / cnt;
    const sunAz = (bx / W - 0.5) * Math.PI * 2; // atan(z,x) in texture space
    const sunEl = (0.5 - by / H) * Math.PI;
    const envTex = new THREE.DataTexture(env, dw, dh, THREE.RGBAFormat, THREE.FloatType);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envTex.flipY = true; envTex.needsUpdate = true;
    const pmrem = this.pm.fromEquirectangular(envTex).texture;
    envTex.dispose();
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.LinearSRGBColorSpace;
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    return {
      tex, pmrem, mean: Math.max(mean, 1e-4), sunAz, sunEl, sunL: best,
      horizon: new THREE.Color(hz[0] / hn, hz[1] / hn, hz[2] / hn), gain: k.gain,
    };
  }

  // returns null if not ready. sunDir = game sun direction
  update(hour, sunDir, scene) {
    if (!this.ready) return null;
    let seg = this.segment(hour);
    let A = this.keys[seg.a], B = this.keys[seg.b];
    if (!A && !B) { const any = Object.values(this.keys)[0]; A = any; B = null; seg = { ...seg, t: 0 }; }
    else if (!A) { A = B; B = null; seg = { ...seg, t: 0 }; }
    else if (!B) B = null;
    const worldAz = Math.atan2(sunDir.z, sunDir.x);
    const u = this.material.uniforms;
    const gainOf = (K) => (seg.level / K.mean) * K.gain;
    u.tA.value = A.tex; u.gA.value = gainOf(A); u.rotA.value = A.sunAz - worldAz;
    if (B && B !== A) { u.tB.value = B.tex; u.gB.value = gainOf(B); u.rotB.value = B.sunAz - worldAz; u.hasB.value = 1; u.mixT.value = seg.t; }
    else { u.hasB.value = 0; u.mixT.value = 0; }
    const hzA = A.horizon.clone().multiplyScalar(gainOf(A));
    const hzB = B && B !== A ? B.horizon.clone().multiplyScalar(gainOf(B)) : hzA;
    this.horizon.copy(hzA).lerp(hzB, u.mixT.value);
    u.horizon.value.copy(this.horizon);
    // reflections & ambient from the dominant capture
    const dom = u.mixT.value > 0.5 && B ? B : A;
    scene.environment = dom.pmrem;
    // three negates the Euler internally, so +rot rotates lookups by the same angle as the dome
    scene.environmentRotation.set(0, dom.sunAz - worldAz, 0);
    this.envIntensity = gainOf(dom) * 0.9;
    this.skyLevel = seg.level;
    this.mesh.visible = true;
    return { horizon: this.horizon, level: seg.level, envIntensity: this.envIntensity };
  }
}
