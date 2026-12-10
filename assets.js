// Streams photo-scanned PBR materials (Poly Haven, CC0) onto the procedural city.
// Everything is optional: if a download fails the procedural look stays.
import * as THREE from 'three';

const PH = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg';

export class AssetLoader {
  constructor(renderer, res = '1k') {
    this.renderer = renderer;
    this.res = res;
    this.loader = new THREE.TextureLoader();
    this.loader.setCrossOrigin('anonymous');
    this.aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    this.cache = new Map();
  }

  tex(name, kind, srgb) {
    const key = `${name}/${kind}`;
    if (!this.cache.has(key)) {
      this.cache.set(key, new Promise((res) => {
        this.loader.load(`${PH}/${this.res}/${name}/${name}_${kind}_${this.res}.jpg`, (t) => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = this.aniso;
          t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          res(t);
        }, undefined, () => res(null));
      }));
    }
    return this.cache.get(key);
  }

  async set(name, { normals = true } = {}) {
    const [diff, nor, rough] = await Promise.all([this.tex(name, 'diff', true), normals ? this.tex(name, 'nor_gl', false) : null, this.tex(name, 'rough', false)]);
    return { diff, nor, rough };
  }

  static rep(t, x, y = x) { if (!t) return null; const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; }

  // apply a scanned set as the full surface (replaces procedural map)
  static applyFull(mat, set, repeat, { tint = 0xffffff, normalScale = 1, roughMul = 1 } = {}) {
    if (!set.diff) return false;
    mat.map = AssetLoader.rep(set.diff, repeat);
    if (set.nor) { mat.normalMap = AssetLoader.rep(set.nor, repeat); mat.normalScale.set(normalScale, normalScale); }
    if (set.rough) { mat.roughnessMap = AssetLoader.rep(set.rough, repeat); mat.roughness = roughMul; }
    mat.color.set(tint);
    mat.needsUpdate = true;
    return true;
  }

  // keep the painted map (e.g. road markings) and multiply a scanned detail layer on top
  static applyDetail(mat, set, repeat, { strength = 1, normalScale = 1, roughMul = 1 } = {}) {
    if (!set.diff) return false;
    if (set.nor) { mat.normalMap = AssetLoader.rep(set.nor, repeat); mat.normalScale.set(normalScale, normalScale); }
    if (set.rough) { mat.roughnessMap = AssetLoader.rep(set.rough, repeat); mat.roughness = roughMul; }
    const det = AssetLoader.rep(set.diff, repeat);
    const avg = averageColor(set.diff.image);
    mat.userData.detail = { det, avg, strength };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.detailMap = { value: det };
      sh.uniforms.detailAvg = { value: avg };
      sh.uniforms.detailK = { value: strength };
      sh.uniforms.detailRep = { value: new THREE.Vector2(repeat, repeat) };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D detailMap; uniform vec3 detailAvg; uniform float detailK; uniform vec2 detailRep;')
        .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 dc = texture2D(detailMap, vMapUv * detailRep / vec2(${(mat.map?.repeat.x || 1).toFixed(3)}, ${(mat.map?.repeat.y || 1).toFixed(3)})).rgb;
          diffuseColor.rgb *= mix(vec3(1.0), dc / max(detailAvg, vec3(0.02)), detailK);
        }`);
    };
    mat.customProgramCacheKey = () => 'detail' + repeat;
    mat.needsUpdate = true;
    return true;
  }

  // ---------- world upgrade ----------
  async upgradeWorld(world, onProgress) {
    const M = world.M;
    const jobs = [
      ['asphalt_04', (s) => {
        // road plane is (N+1)*80m; scanned asphalt tile is ~4m
        const size = world.roadSize || 560;
        AssetLoader.applyDetail(world.roadMat, s, size / 4, { strength: 0.85, normalScale: 0.9, roughMul: 1.0 });
        if (world.roadMat.map) world.roadMat.map.anisotropy = this.aniso;
        if (M.asphaltLot) AssetLoader.applyFull(M.asphaltLot, s, 1, { tint: 0x9a9a9a });
      }],
      ['concrete_pavement', (s) => {
        // sidewalks use 1 uv = 2m; pavement scan is 1.8m
        AssetLoader.applyFull(M.sidewalk, s, 2 / 1.8, { tint: 0xf2efe8, normalScale: 0.8 });
        AssetLoader.applyFull(M.curb, s, 1, { tint: 0xd8d4cc, normalScale: 0.5 });
      }],
      ['leafy_grass', (s) => {
        // slabs use 1 uv = 8m; scan is 2m
        AssetLoader.applyFull(M.grass, s, 4, { tint: 0xb8c79a, normalScale: 0.8 });
        if (world.grassBig) AssetLoader.applyFull(world.grassBig, s, (world.grassBigSize || 4000) / 2.5, { tint: 0x93a578, normalScale: 0.6 });
      }],
      ['herringbone_pavement', (s) => {
        AssetLoader.applyFull(M.plaza, s, 3, { tint: 0xf4ece0, normalScale: 0.8 });
      }],
      ['bark_brown_02', (s) => {
        AssetLoader.applyFull(M.trunk, s, 2, { tint: 0xd0c0b0 });
      }],
    ];
    let done = 0;
    await Promise.all(jobs.map(async ([name, fn]) => {
      try { const s = await this.set(name); fn(s); } catch (e) { console.warn('pbr', name, e); }
      done++; onProgress?.(done, jobs.length);
    }));
  }
}

function averageColor(img) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 8, 8);
    const d = x.getImageData(0, 0, 8, 8).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4;
    // sRGB -> linear average (shader works in linear)
    const lin = (v) => Math.pow(v / n / 255, 2.2);
    return new THREE.Vector3(lin(r), lin(g), lin(b));
  } catch { return new THREE.Vector3(0.2, 0.2, 0.2); }
}
