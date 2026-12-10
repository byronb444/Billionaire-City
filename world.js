// City generation: roads, districts, buildings, props, upgrade visuals.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';
import { VEHICLES, BUSINESSES, STORES, FUEL } from './data.js';
import { Skyline } from './skyline.js';

export const N = 6, R = 14, B = 66, P = 80, SW = 4, CURB = 0.2;
export const CITY = N * P;
const rand = T.rng(2026);
const rr = (a, b) => a + rand() * (b - a);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

// ---------- Batch: merge static meshes by material ----------
class Batch {
  constructor() { this.groups = new Map(); }
  add(geo, mat, matrix) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    if (!this.groups.has(mat)) this.groups.set(mat, []);
    this.groups.get(mat).push(g);
  }
  build(parent, shadows = true) {
    for (const [mat, list] of this.groups) {
      // chunk to keep buffers reasonable
      for (let i = 0; i < list.length; i += 400) {
        const merged = mergeGeometries(list.slice(i, i + 400));
        const m = new THREE.Mesh(merged, mat);
        m.castShadow = shadows && !mat.userData.noShadow;
        m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        parent.add(m);
      }
    }
    this.groups.clear();
  }
}

const M4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));

// Walls (4 sides) with world-scaled UVs so facade windows align to floors
function wallsGeo(w, h, d, uScale, vScale, uOff = 0, vOff = 0) {
  const pos = [], nor = [], uv = [];
  const faces = [
    { n: [0, 0, 1], o: [-w / 2, 0, d / 2], u: [w, 0, 0], len: w },
    { n: [1, 0, 0], o: [w / 2, 0, d / 2], u: [0, 0, -d], len: d },
    { n: [0, 0, -1], o: [w / 2, 0, -d / 2], u: [-w, 0, 0], len: w },
    { n: [-1, 0, 0], o: [-w / 2, 0, -d / 2], u: [0, 0, d], len: d },
  ];
  let acc = uOff;
  for (const f of faces) {
    const p0 = f.o, p1 = [f.o[0] + f.u[0], 0, f.o[2] + f.u[2]];
    const u0 = acc, u1 = acc + f.len / uScale;
    acc = u1;
    const v0 = vOff, v1 = vOff + h / vScale;
    const quad = [[p0, u0, v0], [p1, u1, v0], [[p1[0], h, p1[2]], u1, v1], [p0, u0, v0], [[p1[0], h, p1[2]], u1, v1], [[p0[0], h, p0[2]], u0, v1]];
    for (const [p, uu, vv] of quad) { pos.push(p[0], p[1], p[2]); nor.push(...f.n); uv.push(uu, vv); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
function boxGeo(w, h, d, uvScale = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  if (uvScale) {
    const uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      const a = ay > 0.5 ? [p.getX(i), p.getZ(i)] : ax > 0.5 ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
      uv.setXY(i, a[0] / uvScale, a[1] / uvScale);
    }
  }
  return g;
}

export class World {
  constructor(scene, quality) {
    this.scene = scene;
    this.quality = quality;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.colliders = [];
    this.lots = [];
    this.interactables = [];
    this.nightMats = [];
    this.trafficLightMats = null;
    this.batch = new Batch();
    this.time = 0;
    this.makeMaterials();
    const sq = quality.sky || {};
    this.skyline = new Skyline(this, { far: sq.far || 2800, sprawlR: sq.sprawlR || 2700, fwCars: quality.fwCars || 240 });
    this.buildGround();
    this.buildBlocks();
    this.buildStreetProps();
    this.buildGrime();
    this.buildTrees();
    this.buildSurroundings();
    this.skyline.buildFreeways();
    this.skyline.buildSprawl();
    this.skyline.reunionTower(-145, 300);
    this.batch.build(this.root);
    this.buildColliderGrid();
  }

  makeMaterials() {
    const Mt = {};
    Mt.facades = {};
    let seed = 1;
    for (const s of T.FACADE_STYLES) {
      const t = T.makeFacade(s, seed++);
      const isGlass = s.startsWith('glass') || s === 'dark';
      const m = new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughnessMap: t.rm, metalnessMap: t.rm, roughness: 1, metalness: 1, envMapIntensity: isGlass ? 1.4 : 0.8 });
      Mt.facades[s] = m;
      this.nightMats.push({ m, max: isGlass ? 1.1 : 1.3 });
    }
    const sf = T.makeStorefront(7);
    Mt.store = new THREE.MeshStandardMaterial({ map: sf.map, emissiveMap: sf.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.35, metalness: 0.2 });
    this.nightMats.push({ m: Mt.store, max: 0.85, min: 0.12 });
    Mt.roof = new THREE.MeshStandardMaterial({ map: T.makeRoof(), roughness: 0.95 });
    Mt.roof.map.repeat.set(1, 1);
    const conc = T.makeConcrete(5, 2);
    Mt.sidewalk = new THREE.MeshStandardMaterial({ map: conc, roughness: 0.9 });
    Mt.curb = new THREE.MeshStandardMaterial({ color: 0xb9b6ae, roughness: 0.85 });
    Mt.grass = new THREE.MeshStandardMaterial({ map: T.makeGrass(), roughness: 1 });
    Mt.plaza = new THREE.MeshStandardMaterial({ map: T.makeConcrete(8, 4), color: 0xe6dccb, roughness: 0.8 });
    Mt.metal = new THREE.MeshStandardMaterial({ color: 0x3b3f44, metalness: 0.7, roughness: 0.4 });
    Mt.metalLight = new THREE.MeshStandardMaterial({ color: 0x9aa1a7, metalness: 0.6, roughness: 0.45 });
    Mt.lamp = new THREE.MeshStandardMaterial({ color: 0xfff5e0, emissive: 0xffd9a0, emissiveIntensity: 0 });
    this.nightMats.push({ m: Mt.lamp, max: 4, min: 0 });
    Mt.trunk = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 });
    Mt.leaves = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
    Mt.palm = new THREE.MeshStandardMaterial({ color: 0xffffff, map: T.makeFrond(), alphaTest: 0.4, roughness: 0.8, side: THREE.DoubleSide });
    Mt.water = new THREE.MeshStandardMaterial({ map: T.makeWater(), color: 0x6fa7b8, roughness: 0.08, metalness: 0.3, envMapIntensity: 1.5 });
    Mt.water.map.repeat.set(20, 20);
    Mt.pool = new THREE.MeshStandardMaterial({ color: 0x3fb7d8, roughness: 0.05, metalness: 0.2, emissive: 0x0a5d77, emissiveIntensity: 0 });
    this.nightMats.push({ m: Mt.pool, max: 0.8 });
    Mt.hw = T.makeHouseWindow();
    Mt.houseWin = new THREE.MeshStandardMaterial({ map: Mt.hw.map, emissiveMap: Mt.hw.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.2 });
    this.nightMats.push({ m: Mt.houseWin, max: 1.1 });
    Mt.sidings = ['#e8e1d3', '#c9d3d6', '#a8b5a0', '#d8c3a5', '#f1efe9', '#8fa1b3', '#cfb79a'].map((c, i) => new THREE.MeshStandardMaterial({ map: T.makeSiding(c, 30 + i), roughness: 0.85 }));
    Mt.shingles = ['#3b3d42', '#5a3d30', '#47505c', '#2d3b33'].map((c, i) => new THREE.MeshStandardMaterial({ map: T.makeShingles(c, 40 + i), roughness: 0.9 }));
    // v5 residential: Texas-style brick + lap siding, architectural shingles, cedar fences
    const bm = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: o.bs ?? 2.2, roughness: o.r ?? 0.88, color: o.color ?? 0xffffff });
    Mt.lapSidings = ['#e9e4d8', '#c4cfd2', '#9fae9a', '#d9c6a6', '#f3f1ea', '#7e93a8', '#c9b59a', '#6f7a72', '#e6d7bd'].map((c, i) => bm(T.makeLapSiding(c, 71 + i), { bs: 3 }));
    Mt.hBricks = [
      ['#9a5a44', '#a8664c', '#8c4f3c', '#b37658', '#7d4636'], ['#c9a27a', '#d4b08a', '#b8906a', '#dcc09c', '#a98262'],
      ['#6e4535', '#7d5040', '#5e3a2d', '#8a5c48', '#4f3127'], ['#b9b2a6', '#c9c1b4', '#a79f93', '#d6cfc3', '#9a9286'], ['#a3704f', '#8e5c40', '#b98260', '#c49270', '#7a4e35'],
    ].map((p, i) => bm(T.makeHouseBrick(p, i === 3 ? '#e3ded3' : '#cfc6b6', 73 + i), { bs: 3.5, r: 0.92 }));
    Mt.archShingles = ['#3e4044', '#4d3f36', '#565a5e', '#2f3437', '#5e4c3c'].map((c, i) => bm(T.makeArchShingles(c, 75 + i), { bs: 3, r: 0.95 }));
    Mt.garageDoors = [bm(T.makeGarageDoor('#ece9e2', true), { bs: 1.5, r: 0.5 }), bm(T.makeGarageDoor('#ece9e2', false, 78), { bs: 1.5, r: 0.5 }), bm(T.makeGarageDoor('#6a4a32', true, 79), { bs: 1.5, r: 0.55 })];
    Mt.frontDoors = ['#5a2e1e', '#1d2a3a', '#7a1018', '#202020', '#3c5a46'].map((c) => new THREE.MeshStandardMaterial({ map: T.makeFrontDoor(c), roughness: 0.45 }));
    Mt.trim = new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.5 });
    Mt.shutters = [0x1f2a22, 0x1c2433, 0x2a2a2a, 0x4a2a1c].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }));
    Mt.gutter = new THREE.MeshStandardMaterial({ color: 0xe9e7e1, roughness: 0.4, metalness: 0.2 });
    Mt.fenceWood = new THREE.MeshStandardMaterial({ map: T.makeFence(), roughness: 0.92 });
    Mt.shrub = new THREE.MeshStandardMaterial({ map: T.makeShrub(), roughness: 0.95, color: 0xcfe0c0 });
    Mt.mulch = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 1 });
    Mt.acUnit = new THREE.MeshStandardMaterial({ color: 0xb9bcbc, roughness: 0.5, metalness: 0.5 });
    Mt.white = new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 0.7 });
    Mt.stucco = new THREE.MeshStandardMaterial({ color: 0xf5f3ef, roughness: 0.85 });
    Mt.wood = new THREE.MeshStandardMaterial({ map: T.makeWood(21, '#6b4a2e'), roughness: 0.7 });
    Mt.door = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.6 });
    Mt.garage = new THREE.MeshStandardMaterial({ color: 0xdedbd3, roughness: 0.6 });
    Mt.glassDark = new THREE.MeshStandardMaterial({ color: 0x223744, roughness: 0.05, metalness: 0.9, envMapIntensity: 1.5, emissive: 0xffd7a0, emissiveIntensity: 0 });
    this.nightMats.push({ m: Mt.glassDark, max: 0.35 });
    Mt.glassClear = new THREE.MeshPhysicalMaterial({ color: 0xa9c6d1, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35, envMapIntensity: 1.5 });
    Mt.glassClear.userData.noShadow = true;
    Mt.hedge = new THREE.MeshStandardMaterial({ color: 0x3f6b2e, roughness: 1, flatShading: true });
    Mt.dirt = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 });
    Mt.solar = new THREE.MeshStandardMaterial({ color: 0x1b2a4a, roughness: 0.15, metalness: 0.8, envMapIntensity: 1.4 });
    Mt.red = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff0000, emissiveIntensity: 2 });
    Mt.salmon = new THREE.MeshStandardMaterial({ map: T.makeStucco('#cf9474', 41), color: 0xffffff, roughness: 0.95 });
    this.villaLed = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d8, emissiveIntensity: 0.1 }); this.villaLed.userData.noShadow = true;
    this.slatMat = new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 0.45, metalness: 0.75 });
    this.cypressMat = new THREE.MeshStandardMaterial({ color: 0x2a4520, roughness: 1, flatShading: true });
    this.paverMat = new THREE.MeshStandardMaterial({ map: T.makePavers(), roughness: 0.9 });
    this.nightMats.push({ m: this.villaLed, max: 3.2, min: 0.05 });
    Mt.stuccoCap = new THREE.MeshStandardMaterial({ map: T.makeStucco('#d9a385', 44), color: 0xffffff, roughness: 0.9 });
    Mt.lotAsphalt = new THREE.MeshStandardMaterial({ map: T.makeLotAsphalt(43), color: 0xffffff, roughness: 0.93 });
    Mt.iron = new THREE.MeshStandardMaterial({ color: 0x141516, metalness: 0.6, roughness: 0.45 });
    Mt.yellowPaint = new THREE.MeshStandardMaterial({ color: 0xc9a63a, roughness: 0.9, transparent: true, opacity: 0.72, polygonOffset: true, polygonOffsetFactor: -2 });
    Mt.soil = new THREE.MeshStandardMaterial({ map: T.makeConcrete(53, 3), color: 0x5a4532, roughness: 1 });
    Mt.tropBroad = new THREE.MeshStandardMaterial({ map: T.makeTropLeaf('broad', 47), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7 });
    Mt.tropAgave = new THREE.MeshStandardMaterial({ map: T.makeTropLeaf('agave', 49), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.6 });
    Mt.carportRoof = new THREE.MeshStandardMaterial({ color: 0xcfc5b8, roughness: 0.85 });
    Mt.stone = new THREE.MeshStandardMaterial({ map: T.makeConcrete(31, 6), color: 0xe9dfc8, roughness: 0.8 });
    Mt.asphaltLot = new THREE.MeshStandardMaterial({ color: 0x3a3d41, roughness: 0.9 });
    Mt.paint = new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.6 });
    Mt.signalBody = new THREE.MeshStandardMaterial({ color: 0x1d2124, roughness: 0.6, metalness: 0.4 });
    Mt.mountain = new THREE.MeshStandardMaterial({ color: 0x5e6b52, roughness: 1, flatShading: true });
    Mt.sand = new THREE.MeshStandardMaterial({ color: 0xd8c59a, roughness: 1 });
    Mt.glow = new THREE.MeshBasicMaterial({ map: T.makeGlowSprite(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    Mt.glow.userData.noShadow = true;
    // traffic signal lamps (city-wide synchronized)
    const sig = (c) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: 0.05 });
    this.trafficLightMats = { ns: [sig(0xff2a1a), sig(0xffb81a), sig(0x2aff7a)], ew: [sig(0xff2a1a), sig(0xffb81a), sig(0x2aff7a)] };
    this.M = Mt;
  }

  // ---------- Ground & roads ----------
  buildGround() {
    const Mt = this.M;
    const roadTex = T.makeRoadTile(P, R);
    roadTex.repeat.set(N + 1, N + 1);
    const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.82, metalness: 0.0 });
    this.roadMat = roadMat;
    const size = (N + 1) * P;
    this.roadSize = size;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(size, size), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(CITY / 2, 0, CITY / 2);
    // texture: tile k covers [kP-P/2, kP+P/2]; plane starts at -P/2 => aligned
    road.receiveShadow = true;
    this.root.add(road);
    // outer grass ring covering road stubs
    this.grassBigSize = 16000;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), Mt.grass);
    Mt.grass.map.repeat.set(1, 1);
    const grassBig = Mt.grass.clone(); grassBig.map = Mt.grass.map.clone(); grassBig.map.repeat.set(1600, 1600); grassBig.map.needsUpdate = true;
    this.grassBig = grassBig;
    g.material = grassBig;
    g.rotation.x = -Math.PI / 2; g.position.set(CITY / 2, -0.9, CITY / 2); g.receiveShadow = true;
    this.root.add(g);
    const out = R / 2; // grass slabs from road edge outward
    const ext = 300, east = 13;
    const W2 = CITY + R + ext * 2;
    const slabs = [
      [CITY / 2 - (ext - east) / 2, -out - ext / 2, CITY + R + ext + east, ext],
      [CITY / 2 - (ext - east) / 2, CITY + out + ext / 2, CITY + R + ext + east, ext],
      [-out - ext / 2, CITY / 2, ext, CITY + R],
      [CITY + out + east / 2, CITY / 2, east, CITY + R],
    ];
    // promenade railing + world bounds
    this.batch.add(boxGeo(0.3, 1.1, CITY + R + 2 * ext), Mt.metalLight, M4(CITY + out + east - 0.3, CURB, CITY / 2));
    this.addCollider(CITY + out + east - 0.3, CITY / 2, 0.6, CITY + 2 * ext, 'rail');
    this.addCollider(-out - 220, CITY / 2, 20, 2000, 'bound');
    this.addCollider(CITY / 2, -out - 220, 2000, 20, 'bound');
    this.addCollider(CITY / 2, CITY + out + 220, 2000, 20, 'bound');
    for (const [x, z, w, d] of slabs) {
      this.batch.add(boxGeo(w, CURB, d, 8), Mt.grass, M4(x, 0, z));
    }
    // perimeter curbs
  }

  blockBounds(bi, bj) {
    const x0 = bi * P + R / 2, z0 = bj * P + R / 2;
    return { x0, z0, x1: x0 + B, z1: z0 + B, cx: x0 + B / 2, cz: z0 + B / 2 };
  }

  buildBlocks() {
    const Mt = this.M;
    this.special = { park: [1, 1], dealer: [4, 1], academy: [1, 3], depot: [4, 4], plaza: [3, 3] };
    const isSpecial = (bi, bj) => Object.entries(this.special).find(([, v]) => v[0] === bi && v[1] === bj)?.[0];
    // sidewalk slab per block (top at CURB)
    for (let bi = 0; bi < N; bi++) for (let bj = 0; bj < N; bj++) {
      const b = this.blockBounds(bi, bj);
      this.batch.add(boxGeo(B, CURB, B, 2), Mt.sidewalk, M4(b.cx, 0, b.cz));
      // curb edge strip
      for (const [x, z, w, d] of [[b.cx, b.z0, B, 0.3], [b.cx, b.z1, B, 0.3], [b.x0, b.cz, 0.3, B], [b.x1, b.cz, 0.3, B]])
        this.batch.add(boxGeo(w, CURB + 0.02, d), Mt.curb, M4(x, 0, z));
      const dist = Math.max(Math.abs(bi - 2.5), Math.abs(bj - 2.5));
      const sp = isSpecial(bi, bj);
      if (sp === 'park') this.buildPark(b);
      else if (sp === 'dealer') this.buildDealer(b);
      else if (sp === 'academy') this.buildAcademy(b);
      else if (sp === 'depot') this.buildDepot(b);
      else if (dist < 1) this.buildDowntown(b, bi, bj, sp === 'plaza');
      else if (dist < 2) this.buildMidtown(b, bi, bj);
      else this.buildResidential(b, bi, bj);
    }
    this.assignForSale();
  }

  // GTA-style motel courtyard lot: salmon stucco wall w/ pillars + iron fence, palms, tropical beds,
  // cracked sun-bleached asphalt, faded yellow stalls and a shaded carport. Showcase cars added by main.js.
  buildMotelLot(cx, cz, s) {
    const Mt = this.M, B = this.batch, h = s / 2 - 0.4, y0 = CURB + 0.05;
    B.add(boxGeo(s - 0.8, 0.06, s - 0.8, 14), Mt.lotAsphalt, M4(cx, CURB, cz));
    // perimeter wall: north (+z, street side), east, west (with entrance gap). South = carport.
    const wallH = 1.35, pil = 0.55, pilH = 1.85, fenceTop = 2.7;
    const runs = [
      [cx - h, cz + h, cx + h, cz + h], // north
      [cx + h, cz - h, cx + h, cz + h], // east
      [cx - h, cz - h, cx - h, cz - 4.2], [cx - h, cz + 3.8, cx - h, cz + h], // west, gap for entrance
    ];
    const bar = boxGeo(0.035, fenceTop - wallH - 0.05, 0.035), rail = boxGeo(1, 0.05, 0.05);
    for (const [x0, z0, x1, z1] of runs) {
      const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, dx = (x1 - x0) / len, dz = (z1 - z0) / len;
      B.add(boxGeo(len, wallH, 0.32, 1.6), Mt.salmon, M4(mx, y0, mz, ry));
      B.add(boxGeo(len + 0.04, 0.07, 0.4, 1.6), Mt.stuccoCap, M4(mx, y0 + wallH, mz, ry));
      this.addCollider(mx, mz, Math.abs(dx) * len + 0.5, Math.abs(dz) * len + 0.5, 'wall');
      const np = Math.max(1, Math.round(len / 4));
      for (let i = 0; i <= np; i++) {
        const t = i / np, px = x0 + dx * len * t, pz = z0 + dz * len * t;
        B.add(boxGeo(pil, pilH, pil, 1.6), Mt.salmon, M4(px, y0, pz, ry));
        B.add(boxGeo(pil + 0.1, 0.08, pil + 0.1, 1.6), Mt.stuccoCap, M4(px, y0 + pilH, pz, ry));
        B.add(boxGeo(0.12, 0.12, 0.12), Mt.iron, M4(px, y0 + pilH + 0.08, pz, ry));
      }
      // iron fence: vertical bars + two rails per bay
      for (let i = 0; i < np; i++) {
        const ta = i / np, tb = (i + 1) / np, bay = len / np - pil;
        const bx = x0 + dx * len * (ta + tb) / 2, bz = z0 + dz * len * (ta + tb) / 2;
        for (const ry2 of [wallH + 0.12, fenceTop - 0.12]) B.add(rail, Mt.iron, M4(bx, y0 + ry2, bz, ry, bay, 1, 1));
        const nb = Math.floor(bay / 0.13);
        for (let k = 0; k < nb; k++) { const off = -bay / 2 + (k + 0.5) * bay / nb; B.add(bar, Mt.iron, M4(bx + dx * off, y0 + wallH + 0.07, bz + dz * off, ry)); }
      }
    }
    // planting bed along the north wall: soil, palms, tropical plants
    const bedD = 2.2, bedZ = cz + h - 0.16 - bedD / 2;
    B.add(boxGeo(s - 1.4, 0.16, bedD, 3), Mt.soil, M4(cx + 0.3, y0, bedZ));
    B.add(boxGeo(s - 1.4, 0.22, 0.14, 1.6), Mt.stuccoCap, M4(cx + 0.3, y0, bedZ - bedD / 2));
    for (let x = cx - h + 2.5; x < cx + h - 1; x += 7.5) this.palmSpots.push([x, bedZ + 0.2]);
    this.palmSpots.push([cx + h - 1.6, cz - 1.5], [cx - h + 1.4, cz + 6.5]);
    const r = T.rng(91);
    const leafG = (len, wid, droop) => { const g = new THREE.PlaneGeometry(wid, len, 1, 4); g.translate(0, len / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / len; p.setZ(i, droop * t * t * len); } g.computeVertexNormals(); return g; };
    const plant = (x, z, kind, sc) => {
      const n = kind === 'agave' ? 14 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.5, tilt = kind === 'agave' ? 0.35 + r() * 0.55 : 0.15 + r() * 0.5;
        const g = kind === 'agave' ? leafG(0.9 * sc, 0.16 * sc, 0.12) : leafG((1.3 + r() * 0.6) * sc, 0.42 * sc, 0.35);
        const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y0 + 0.14, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, a, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
        B.add(g, kind === 'agave' ? Mt.tropAgave : Mt.tropBroad, m);
      }
    };
    for (let x = cx - h + 1.2; x < cx + h - 0.8; x += 1.7 + r() * 1.1) plant(x, bedZ + (r() - 0.5) * 1.0, r() < 0.35 ? 'agave' : 'broad', 0.8 + r() * 0.5);
    for (const [x, z] of [[cx + h - 1.2, cz - 3], [cx + h - 1, cz + 1], [cx - h + 1.1, cz + 5.5], [cx - h + 1.1, cz - 5.2]]) plant(x, z, r() < 0.5 ? 'agave' : 'broad', 1);
    // faded yellow stalls (nose toward the north wall)
    const stallW = 3.1, stallL = 5.6, z1 = bedZ - bedD / 2 - 0.3, nSt = 8, x0s = cx - (nSt * stallW) / 2;
    for (let i = 0; i <= nSt; i++) B.add(boxGeo(0.12, 0.005, stallL), Mt.yellowPaint, M4(x0s + i * stallW, CURB + 0.062, z1 - stallL / 2));
    this.showcaseSpots = [];
    for (let i = 0; i < nSt; i++) this.showcaseSpots.push([x0s + (i + 0.5) * stallW, z1 - stallL / 2 + 0.2]);
    for (const i of [1, 2, 3, 4]) { const [x, z] = this.showcaseSpots[i]; this.addCollider(x, z, 2.0, 4.8, 'car'); }
    // carport along the south side
    const cpD = 5.2, cpH = 3.1, cpZ = cz - h + cpD / 2;
    B.add(boxGeo(s - 0.8, 0.22, cpD + 0.4, 2), Mt.carportRoof, M4(cx, CURB + cpH, cpZ));
    B.add(boxGeo(s - 0.8, 0.45, 0.28, 1.6), Mt.salmon, M4(cx, CURB + cpH - 0.2, cpZ + cpD / 2 + 0.1));
    B.add(boxGeo(s - 0.8, wallH + 0.3, 0.3, 1.6), Mt.salmon, M4(cx, y0, cz - h));
    for (let x = cx - h + 0.4; x <= cx + h - 0.3; x += (s - 1.5) / 6) {
      B.add(boxGeo(0.45, cpH, 0.45, 1.6), Mt.salmon, M4(x, CURB, cpZ + cpD / 2 - 0.1));
      this.addCollider(x, cpZ + cpD / 2 - 0.1, 0.6, 0.6, 'bldg');
    }
    this.addCollider(cx, cz - h, s, 0.6, 'wall');
  }

  addCollider(x, z, w, d, tag) {
    const c = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, tag };
    this.colliders.push(c);
    return c;
  }

  // facade building (local front +z) — returns lot
  addBuilding({ x, z, w, d, h, ry, style, kind = 'building', storefront = true, tiers = 1, crown = false, separate = false }) {
    const Mt = this.M;
    const target = separate ? new Batch() : this.batch;
    const fm = Mt.facades[style];
    const uS = T.FACADE.bays * T.FACADE.bayW, vS = T.FACADE.floors * T.FACADE.floorH;
    const base = CURB;
    const sfH = storefront ? 4.6 : 0;
    const uOff = Math.floor(rand() * 8) / 8, vOff = Math.floor(rand() * 8) / 8;
    const mat = M4(x, base, z, ry);
    if (storefront) {
      target.add(wallsGeo(w, sfH, d, 16, sfH, Math.floor(rand() * 2) / 2, 0), Mt.store, mat);
      // canopy ledge
      target.add(boxGeo(w + 0.6, 0.3, d + 0.6), Mt.curb, M4(x, base + sfH, z, ry));
    }
    let curW = w, curD = d, y = sfH, remaining = h - sfH;
    const tierList = [];
    for (let t = 0; t < tiers; t++) {
      const th = t === tiers - 1 ? remaining : remaining * rr(0.45, 0.6);
      tierList.push({ w: curW, d: curD, y, h: th });
      target.add(wallsGeo(curW, th, curD, uS, vS, uOff, vOff + y / vS), fm, M4(x, base + y, z, ry));
      y += th; remaining -= th;
      // roof slab for this tier
      target.add(boxGeo(curW + 0.4, 0.5, curD + 0.4, 6), Mt.roof, M4(x, base + y - 0.05, z, ry));
      // parapet
      for (const [px, pz, pw, pd] of [[0, curD / 2, curW + 0.4, 0.3], [0, -curD / 2, curW + 0.4, 0.3], [curW / 2, 0, 0.3, curD + 0.4], [-curW / 2, 0, 0.3, curD + 0.4]]) {
        const v = new THREE.Vector3(px, 0, pz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
        target.add(boxGeo(pw, 1.1, pd), Mt.curb, M4(x + v.x, base + y, z + v.z, ry));
      }
      curW *= rr(0.7, 0.82); curD *= rr(0.7, 0.82);
    }
    const top = base + y;
    // rooftop equipment
    const last = tierList[tierList.length - 1];
    const nUnits = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < nUnits; i++) {
      const ux = rr(-last.w * 0.3, last.w * 0.3), uz = rr(-last.d * 0.3, last.d * 0.3);
      const v = new THREE.Vector3(ux, 0, uz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      target.add(boxGeo(rr(1.5, 3), rr(1, 2), rr(1.5, 3)), Mt.metalLight, M4(x + v.x, top, z + v.z, ry));
    }
    if (style === 'brick' && rand() < 0.6) {
      const v = new THREE.Vector3(rr(-2, 2), 0, rr(-2, 2)).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      const tank = new THREE.CylinderGeometry(1.6, 1.6, 3, 12); tank.translate(0, 4.5, 0);
      target.add(tank, Mt.wood, M4(x + v.x, top, z + v.z));
      for (const [a, b2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) target.add(boxGeo(0.15, 3, 0.15), Mt.metal, M4(x + v.x + a, top, z + v.z + b2));
      const cone = new THREE.ConeGeometry(1.75, 1, 12); cone.translate(0, 6.5, 0);
      target.add(cone, Mt.metal, M4(x + v.x, top, z + v.z));
    }
    if (h > 90) {
      const ant = new THREE.CylinderGeometry(0.15, 0.3, 14, 6); ant.translate(0, 7, 0);
      target.add(ant, Mt.metalLight, M4(x, top, z));
      const bl = new THREE.SphereGeometry(0.4, 8, 6); bl.translate(0, 14.2, 0);
      target.add(bl, Mt.red, M4(x, top, z));
    }
    if (crown) {
      target.add(boxGeo(last.w * 0.9, 6, last.d * 0.9), Mt.glassDark, M4(x, top, z, ry));
      target.add(boxGeo(last.w * 0.92, 0.4, last.d * 0.92), Mt.lamp, M4(x, top + 6, z, ry));
    }
    const sw = Math.abs(Math.sin(ry)) > 0.5;
    this.addCollider(x, z, (sw ? d : w) + 0.6, (sw ? w : d) + 0.6, 'bldg');
    const lot = { kind, x, z, w, d, h, ry, style, top, front: new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)) };
    if (separate) {
      lot.group = new THREE.Group(); this.root.add(lot.group);
      target.build(lot.group);
      lot.decor = new THREE.Group(); lot.group.add(lot.decor);
    }
    return lot;
  }

  frontRy(li, lj, n) {
    // lots in a grid of n x n; return rotation so local +z points to nearest road
    if (lj === 0) return Math.PI; // facing -z
    if (lj === n - 1) return 0; // +z
    if (li === 0) return -Math.PI / 2; // -x
    if (li === n - 1) return Math.PI / 2; // +x
    return 0;
  }

  buildDowntown(b, bi, bj, plaza) {
    const Mt = this.M;
    const inner = B - SW * 2, lot = inner / 2;
    // plaza ground
    this.batch.add(boxGeo(inner, 0.04, inner, 6), Mt.plaza, M4(b.cx, CURB, b.cz));
    const styles = ['glass', 'glassGold', 'dark', 'glass', 'white', 'office'];
    for (let li = 0; li < 2; li++) for (let lj = 0; lj < 2; lj++) {
      const cx = b.x0 + SW + lot * (li + 0.5), cz = b.z0 + SW + lot * (lj + 0.5);
      if (plaza && li === 0 && lj === 1) { this.buildMotelLot(cx, cz, lot); continue; }
      const key = `${bi}${bj}${li}${lj}`;
      const special = { '2211': ['prism', 232], '3200': ['slab', 282], '2310': ['gable', 205], '2201': ['bullet', 246] }[key];
      if (special) {
        const [kind, hh] = special;
        if (kind === 'prism') this.skyline.prismTower(cx, cz, hh);
        else if (kind === 'slab') this.skyline.neonSlab(cx, cz, hh);
        else if (kind === 'bullet') this.skyline.bulletTower(cx, cz, hh);
        else this.skyline.steppedGable(cx, cz, hh);
        const L = { kind: 'landmark', x: cx, z: cz, w: 25, d: 25, h: hh, ry: lj === 0 ? Math.PI : 0, style: 'glass', top: CURB + hh, front: new THREE.Vector3(0, 0, lj === 0 ? -1 : 1) };
        L.block = [bi, bj]; this.lots.push(L);
        continue;
      }
      const landmark = plaza && li === 1 && lj === 0;
      const w = landmark ? 26 : rr(19, 25), d = landmark ? 26 : rr(19, 25);
      const h = landmark ? 238 : rr(78, 185);
      const ry = lj === 0 ? Math.PI : 0;
      const L = this.addBuilding({ x: cx, z: cz, w, d, h, ry, style: landmark ? 'glassGold' : pick(styles), tiers: landmark ? 3 : 1 + Math.floor(rand() * 3), crown: landmark || rand() < 0.4, separate: !landmark && rand() < 0.5, kind: 'tower' });
      L.block = [bi, bj];
      if (landmark) this.skyline.spires(L);
      this.lots.push(L);
    }
  }

  buildMidtown(b, bi, bj) {
    const Mt = this.M;
    const inner = B - SW * 2, n = 3, lot = inner / n;
    for (let li = 0; li < n; li++) for (let lj = 0; lj < n; lj++) {
      const cx = b.x0 + SW + lot * (li + 0.5), cz = b.z0 + SW + lot * (lj + 0.5);
      if (li === 1 && lj === 1) { this.buildCourtyard(cx, cz, lot); continue; }
      if (bi === 1 && bj === 2 && li === 2 && lj === 1) { this.skyline.courthouse(cx, cz); continue; }
      const gasAt = { '2,1': [0, 0], '4,3': [2, 2], '1,4': [0, 2] }[bi + ',' + bj];
      if (gasAt && gasAt[0] === li && gasAt[1] === lj) { this.buildGas(cx, cz, lot, this.frontRy(li, lj, n), bi, bj); continue; }
      const corner = (li !== 1) && (lj !== 1);
      const ry = this.frontRy(li, lj, n);
      const style = pick(['brick', 'stone', 'office', 'white', 'brick', 'glass', 'dark']);
      const h = corner ? rr(26, 52) : rr(14, 34);
      const L = this.addBuilding({ x: cx, z: cz, w: lot - 1.2, d: lot - 1.2, h, ry, style, separate: true });
      L.block = [bi, bj]; L.li = li; L.lj = lj;
      this.lots.push(L);
    }
  }

  // ---------- Gas station: canopy, pump islands, price pylon, convenience store ----------
  buildGas(cx, cz, s, ry, bi, bj) {
    const Mt = this.M;
    this.gasCount = (this.gasCount || 0) + 1;
    const def = STORES.filter((x) => x.type === 'gas')[this.gasCount - 1];
    const rot = (x, z) => new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    const at = (x, y, z) => { const v = rot(x, z); return M4(cx + v.x, y, cz + v.z, ry); };
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; this.root.add(g);
    const mesh = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    // concrete apron
    this.batch.add(boxGeo(s - 0.4, 0.05, s - 0.4, 4), Mt.plaza || Mt.sidewalk, at(0, CURB, 0));
    // convenience store at the back
    const md = 6.5, mw = s - 2.4;
    const L = this.addBuilding({ x: cx + rot(0, -s / 2 + md / 2 + 0.8).x, z: cz + rot(0, -s / 2 + md / 2 + 0.8).z, w: mw, d: md, h: 5.4, ry, style: 'white', separate: true });
    L.block = [bi, bj]; L.kind = 'gasmart'; L.store = def; L.lotD = s;
    this.lots.push(L);
    // brand fascia
    const brand = T.makeSignBoard(def.name.toUpperCase(), def.color);
    const bm = new THREE.MeshStandardMaterial({ map: brand, emissiveMap: brand, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.4 });
    this.nightMats.push({ m: bm, max: 1.2, min: 0.3 });
    // canopy
    const cz0 = 2.6, cw = s - 4, cd = 7.6, ch = 5.4;
    const white = Mt.white;
    for (const [x, z] of [[-cw / 2 + 1.2, cz0 - cd / 2 + 1.2], [cw / 2 - 1.2, cz0 - cd / 2 + 1.2], [-cw / 2 + 1.2, cz0 + cd / 2 - 1.2], [cw / 2 - 1.2, cz0 + cd / 2 - 1.2]]) {
      mesh(new THREE.BoxGeometry(0.45, ch, 0.45).translate(0, ch / 2, 0), white, x, CURB, z);
      const v = rot(x, z); this.addCollider(cx + v.x, cz + v.z, 0.5, 0.5, 'bldg');
    }
    const roof = mesh(new THREE.BoxGeometry(cw, 0.9, cd), [bm, bm, white, white, bm, bm], 0, CURB + ch + 0.45, cz0);
    const under = new THREE.MeshStandardMaterial({ color: 0xf8f8f8, emissive: 0xffffff, emissiveIntensity: 0.4 });
    this.nightMats.push({ m: under, max: 2.2, min: 0.4 });
    for (let x = -cw / 2 + 2; x <= cw / 2 - 2; x += 3) for (const z of [cz0 - 2, cz0 + 2]) { const p = mesh(new THREE.PlaneGeometry(1.4, 1.4), under, x, CURB + ch - 0.01, z); p.rotation.x = Math.PI / 2; p.castShadow = false; }
    // pump islands
    const pumpBody = new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.45, metalness: 0.2 });
    const pumpTop = new THREE.MeshStandardMaterial({ color: new THREE.Color(def.color), roughness: 0.4 });
    const scr = new THREE.MeshStandardMaterial({ color: 0x0a1420, emissive: 0x3aa0ff, emissiveIntensity: 0.6 });
    const hose = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
    this.pumps = this.pumps || [];
    for (const x of [-3.6, 3.6]) {
      mesh(new THREE.BoxGeometry(1.2, 0.25, 4.2).translate(0, 0.125, 0), Mt.curb, x, CURB, cz0);
      for (const dz of [-1, 1]) {
        mesh(new THREE.BoxGeometry(0.85, 1.75, 0.55).translate(0, 0.875, 0), pumpBody, x, CURB + 0.25, cz0 + dz * 1.2);
        mesh(new THREE.BoxGeometry(0.9, 0.35, 0.6).translate(0, 0.175, 0), pumpTop, x, CURB + 2.0, cz0 + dz * 1.2);
        for (const sx of [-1, 1]) { const sc = mesh(new THREE.PlaneGeometry(0.5, 0.32), scr, x + sx * 0.431, CURB + 1.45, cz0 + dz * 1.2); sc.rotation.y = sx * Math.PI / 2; sc.castShadow = false; }
        const hz = mesh(new THREE.TorusGeometry(0.32, 0.03, 6, 16, Math.PI), hose, x + 0.45, CURB + 0.95, cz0 + dz * 1.2); hz.rotation.y = Math.PI / 2; hz.rotation.z = Math.PI;
      }
      const v = rot(x, cz0); this.addCollider(cx + v.x, cz + v.z, Math.abs(Math.sin(ry)) > 0.5 ? 4.2 : 1.2, Math.abs(Math.sin(ry)) > 0.5 ? 1.2 : 4.2, 'bldg');
      for (const side of [-1, 1]) { const pv = rot(x + side * 2.1, cz0); this.pumps.push({ x: cx + pv.x, z: cz + pv.z, store: def }); }
    }
    // price pylon at the corner
    const pt = T.makePriceSign(def.name, def.color, FUEL);
    const pm = new THREE.MeshStandardMaterial({ map: pt, emissiveMap: pt, emissive: 0xffffff, emissiveIntensity: 0.35 });
    this.nightMats.push({ m: pm, max: 1.3, min: 0.35 });
    const px = s / 2 - 1.6, pz = s / 2 - 1.2;
    mesh(new THREE.BoxGeometry(0.5, 3.2, 0.5).translate(0, 1.6, 0), Mt.metal || white, px, CURB, pz);
    mesh(new THREE.BoxGeometry(2.4, 3.6, 0.35).translate(0, 1.8, 0), [white, white, white, white, pm, pm], px, CURB + 3.2, pz);
    const pv = rot(px, pz); this.addCollider(cx + pv.x, cz + pv.z, 0.6, 0.6, 'bldg');
  }

  buildCourtyard(cx, cz, s) {
    const Mt = this.M;
    this.batch.add(boxGeo(s - 1, 0.05, s - 1, 4), Mt.grass, M4(cx, CURB, cz));
    this.treeSpots.push([cx - 4, cz - 4], [cx + 4, cz + 3], [cx - 3, cz + 5]);
    this.benchSpots.push([cx, cz, 0]);
  }

  buildResidential(b, bi, bj) {
    const Mt = this.M;
    const inner = B - SW * 2;
    this.batch.add(boxGeo(inner, 0.06, inner, 8), Mt.grass, M4(b.cx, CURB, b.cz));
    const luxury = (bi === 0 || bi === N - 1) && (bj === 0 || bj === N - 1);
    const per = luxury ? 2 : 3;
    const lw = inner / per, ld = inner / 2;
    for (let row = 0; row < 2; row++) for (let k = 0; k < per; k++) {
      const cx = b.x0 + SW + lw * (k + 0.5);
      const cz = b.z0 + SW + ld * (row + 0.5);
      const ry = row === 0 ? Math.PI : 0;
      const L = luxury ? this.buildMansion(cx, cz, lw, ld, ry) : this.buildHouse(cx, cz, lw, ld, ry);
      L.block = [bi, bj];
      this.lots.push(L);
    }
    // backyard trees along center line
    for (let k = 0; k < 4; k++) this.treeSpots.push([b.x0 + SW + 6 + k * (inner - 12) / 3, b.cz + rr(-2, 2)]);
  }

  buildHouse(cx, cz, lw, ld, ry) {
    const Mt = this.M;
    const bt = new Batch();
    const two = rand() < 0.55;
    const w = rr(10, 12), d = rr(8.5, 10), h = two ? 6.4 : 3.4;
    const hz = ld / 2 - 6.5 - d / 2; // local z of house center (front yard 6.5m)
    const base = CURB + 0.06;
    const siding = pick(Mt.lapSidings), shingle = pick(Mt.archShingles), brick = pick(Mt.hBricks);
    const L = { kind: 'house', x: cx, z: cz, w, d, h, ry, lw, ld, hz, siding, shingle, brick, two, front: new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)),
      allBrick: rand() < 0.6, chimney: rand() < 0.45, gd: Math.floor(rand() * 3), door: Math.floor(rand() * 5), shut: Math.floor(rand() * 4), porch: true };
    this.houseParts(this.batch, L, base);
    L.group = new THREE.Group(); this.root.add(L.group);
    bt.build(L.group);
    L.decor = new THREE.Group(); L.group.add(L.decor);
    const v = new THREE.Vector3(0, 0, hz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    this.addCollider(cx + v.x, cz + v.z, w + 0.4, d + 0.4, 'house');
    // tree in front yard
    const tv = new THREE.Vector3(rr(-lw / 2 + 1.8, -3.2), 0, ld / 2 - 3).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    this.treeSpots.push([cx + tv.x, cz + tv.z]);
    // driveway car
    if (rand() < 0.5) this.parkedSpots.push({ x: cx, z: cz, ry, lx: w / 2 - 2.75, lz: ld / 2 - 3.2 });
    return L;
  }

  houseParts(bt, L, base) {
    const Mt = this.M;
    const { w, d, h, ry, hz, ld, lw } = L;
    const Y = new THREE.Vector3(0, 1, 0);
    const at = (lx, ly, lz, rot = 0, rx = 0, rz = 0) => {
      const v = new THREE.Vector3(lx, 0, lz).applyAxisAngle(Y, ry);
      return new THREE.Matrix4().compose(new THREE.Vector3(L.x + v.x, ly, L.z + v.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry + rot, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
    };
    const brick = L.brick, siding = L.siding, trim = Mt.trim, shingle = L.shingle;
    const wallMat = L.allBrick ? brick : siding;
    const fz = hz + d / 2, eave = base + 0.5 + h, oh = 0.6, rh = 2.6;
    // slab foundation + walls
    bt.add(boxGeo(w + 0.2, 0.5, d + 0.2, 2.5), Mt.curb, at(0, base, hz));
    bt.add(boxGeo(w, h, d, 2.5), wallMat, at(0, base + 0.5, hz));
    if (!L.allBrick) { // brick wainscot on the front + corner boards
      bt.add(boxGeo(w + 0.08, 0.95, 0.06, 2.5), brick, at(0, base + 0.5, fz + 0.01));
      bt.add(boxGeo(w + 0.12, 0.06, 0.1), trim, at(0, base + 1.45, fz + 0.02));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bt.add(boxGeo(0.16, h, 0.16), trim, at(sx * (w / 2 - 0.02), base + 0.5, hz + sz * (d / 2 - 0.02)));
    }
    // ---- main gable roof (ridge along x) with overhangs
    const tri = new THREE.Shape(); tri.moveTo(-d / 2 - oh, 0); tri.lineTo(d / 2 + oh, 0); tri.lineTo(0, rh); tri.closePath();
    const rg = new THREE.ExtrudeGeometry(tri, { depth: w + 1, bevelEnabled: false });
    rg.translate(0, 0, -(w + 1) / 2); rg.rotateY(Math.PI / 2);
    const uvs = (g, k = 3) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / k, uv.getY(i) / k); return g; };
    bt.add(uvs(rg), shingle, at(0, eave, hz));
    const gt = new THREE.Shape(); gt.moveTo(-d / 2, 0); gt.lineTo(d / 2, 0); gt.lineTo(0, rh - 0.35); gt.closePath();
    const gg = new THREE.ExtrudeGeometry(gt, { depth: w - 0.02, bevelEnabled: false }); gg.translate(0, 0, -(w - 0.02) / 2); gg.rotateY(Math.PI / 2);
    bt.add(uvs(gg, 2.5), siding, at(0, eave, hz));
    // ridge cap, fascia, gutters, rake boards
    bt.add(boxGeo(w + 1.04, 0.1, 0.34), shingle, at(0, eave + rh - 0.06, hz));
    const slope = Math.atan2(rh, d / 2 + oh), rl = Math.hypot(rh, d / 2 + oh);
    for (const sz of [-1, 1]) {
      bt.add(boxGeo(w + 1.02, 0.22, 0.05), trim, at(0, eave - 0.2, hz + sz * (d / 2 + oh)));
      bt.add(boxGeo(w + 1.06, 0.13, 0.13), Mt.gutter, at(0, eave - 0.24, hz + sz * (d / 2 + oh + 0.08)));
      for (const sx of [-1, 1]) {
        bt.add(boxGeo(0.06, 0.2, rl), trim, at(sx * (w / 2 + 0.52), eave + rh / 2 - 0.12, hz + sz * (d / 2 + oh) / 2, 0, sz * slope));
        bt.add(boxGeo(0.09, eave - base - 0.3, 0.07), Mt.gutter, at(sx * (w / 2 + 0.06), base + 0.05, hz + sz * (d / 2 + 0.06)));
        bt.add(boxGeo(0.09, 0.07, oh + 0.06), Mt.gutter, at(sx * (w / 2 + 0.06), eave - 0.3, hz + sz * (d / 2 + oh / 2 + 0.05)));
      }
    }
    // roof vents on the back slope
    for (const vx of [-w / 4, w / 4]) bt.add(boxGeo(0.45, 0.22, 0.45), Mt.metal, at(vx, eave + rh * 0.55, hz - d / 4 + 0.1, 0, -slope));
    // ---- cross gable over the garage (classic suburban front)
    const gw = 5.4, gxc = w / 2 - gw / 2 - 0.05, crh = 2.0;
    const ct = new THREE.Shape(); ct.moveTo(-gw / 2 - 0.35, 0); ct.lineTo(gw / 2 + 0.35, 0); ct.lineTo(0, crh); ct.closePath();
    const cg = new THREE.ExtrudeGeometry(ct, { depth: d / 2 + 0.5, bevelEnabled: false });
    bt.add(uvs(cg), shingle, at(gxc, eave, hz));
    const cf = new THREE.Shape(); cf.moveTo(-gw / 2, 0); cf.lineTo(gw / 2, 0); cf.lineTo(0, crh - 0.3); cf.closePath();
    bt.add(uvs(new THREE.ExtrudeGeometry(cf, { depth: 0.08, bevelEnabled: false }), 2.5), siding, at(gxc, eave, fz - 0.04));
    const cs = Math.atan2(crh, gw / 2 + 0.35), cl = Math.hypot(crh, gw / 2 + 0.35);
    for (const sx of [-1, 1]) bt.add(boxGeo(cl, 0.2, 0.06), trim, at(gxc + sx * (gw / 2 + 0.35) / 2, eave + crh / 2 - 0.12, fz + 0.48, 0, 0, -sx * cs));
    bt.add(boxGeo(0.7, 0.5, 0.06), Mt.shutters[L.shut], at(gxc, eave + crh * 0.35, fz + 0.06)); // gable vent
    // chimney
    if (L.chimney) { bt.add(boxGeo(1.0, rh + 1.4, 1.0, 2.5), brick, at(-w / 2 + 1.6, eave, hz - 1.1)); bt.add(boxGeo(1.15, 0.12, 1.15), Mt.curb, at(-w / 2 + 1.6, eave + rh + 1.4, hz - 1.1)); }
    // ---- garage: paneled door, trim frame, coach lights
    const gdw = Math.min(4.8, gw - 0.6);
    bt.add(boxGeo(gdw + 0.36, 2.55, 0.06), trim, at(gxc, base + 0.5, fz + 0.01));
    bt.add(boxGeo(gdw, 2.3, 0.08), Mt.garageDoors[L.gd], at(gxc, base + 0.5, fz + 0.02));
    for (const sx of [-1, 1]) { bt.add(boxGeo(0.22, 0.36, 0.14), Mt.metal, at(gxc + sx * (gdw / 2 + 0.45), base + 2.2, fz + 0.07)); bt.add(boxGeo(0.14, 0.2, 0.12), Mt.lamp, at(gxc + sx * (gdw / 2 + 0.45), base + 2.27, fz + 0.09)); }
    // ---- covered front porch (door at x = -1)
    const dx = -1;
    bt.add(boxGeo(3.4, 0.22, 2.0), Mt.curb, at(dx - 0.3, base + 0.28, fz + 1.0));
    bt.add(boxGeo(1.6, 0.16, 0.45), Mt.curb, at(dx, base + 0.12, fz + 2.2));
    for (const sx of [-1, 1]) { bt.add(boxGeo(0.22, 2.75, 0.22), trim, at(dx - 0.3 + sx * 1.55, base + 0.5, fz + 1.85)); bt.add(boxGeo(0.32, 0.2, 0.32), trim, at(dx - 0.3 + sx * 1.55, base + 0.5, fz + 1.85)); }
    bt.add(boxGeo(3.7, 0.26, 2.3), trim, at(dx - 0.3, base + 3.2, fz + 1.05));
    bt.add(boxGeo(3.9, 0.08, 2.5, 3), shingle, at(dx - 0.3, base + 3.5, fz + 1.05, 0, 0.18));
    // door, frame, transom, sidelight, porch light
    bt.add(boxGeo(1.4, 2.55, 0.08), trim, at(dx, base + 0.5, fz + 0.01));
    bt.add(boxGeo(1.0, 2.2, 0.1), Mt.frontDoors[L.door], at(dx, base + 0.5, fz + 0.02));
    const tr = new THREE.PlaneGeometry(1.0, 0.25); bt.add(tr, Mt.houseWin, at(dx, base + 2.88, fz + 0.065));
    bt.add(boxGeo(0.16, 0.3, 0.16), Mt.lamp, at(dx + 0.95, base + 2.1, fz + 0.1));
    // ---- windows with trim, sills and (front) shutters
    const win = new THREE.PlaneGeometry(1.2, 1.5);
    const putWin = (lx, ly, lz, rot, shut) => {
      const nx = Math.sin(rot), nz = Math.cos(rot);
      bt.add(boxGeo(1.44, 1.74, 0.08), trim, at(lx, ly - 0.87, lz, rot));
      bt.add(win, Mt.houseWin, at(lx + nx * 0.045, ly, lz + nz * 0.045, rot));
      bt.add(boxGeo(1.6, 0.07, 0.2), trim, at(lx + nx * 0.06, ly - 0.9, lz + nz * 0.06, rot));
      if (shut) for (const s of [-1, 1]) { const ox = Math.cos(rot) * s * 0.98, oz = -Math.sin(rot) * s * 0.98; bt.add(boxGeo(0.44, 1.6, 0.05), Mt.shutters[L.shut], at(lx + ox + nx * 0.04, ly - 0.8, lz + oz + nz * 0.04, rot)); }
    };
    const leftX = (-w / 2 + dx - 0.7) / 2 - 0.2;
    putWin(leftX, base + 2.05, fz, 0, true);
    if (L.two) { putWin(leftX, base + 5.0, fz, 0, true); putWin(dx, base + 5.0, fz, 0, true); putWin(gxc, base + 5.0, fz, 0, false); }
    for (const side of [-1, 1]) {
      putWin(side * w / 2, base + 2.05, hz + 1.6, side * Math.PI / 2, false);
      putWin(side * w / 2, base + 2.05, hz - 2, side * Math.PI / 2, false);
      if (L.two) putWin(side * w / 2, base + 5.0, hz, side * Math.PI / 2, false);
    }
    putWin(-1.8, base + 2.05, hz - d / 2, Math.PI, false); putWin(2.2, base + 2.05, hz - d / 2, Math.PI, false);
    bt.add(boxGeo(2.0, 2.2, 0.08), Mt.glassDark, at(0.2, base + 0.5, hz - d / 2 - 0.02)); // back patio door
    // ---- driveway with control joints, walkway to the porch
    const dl = ld / 2 - fz;
    bt.add(boxGeo(gdw + 0.6, 0.05, dl, 3), Mt.sidewalk, at(gxc, base, fz + dl / 2));
    for (let jz = fz + 3; jz < ld / 2 - 0.5; jz += 3) bt.add(boxGeo(gdw + 0.6, 0.055, 0.03), Mt.asphaltDark || Mt.metal, at(gxc, base, jz));
    bt.add(boxGeo(1.2, 0.04, dl - 2.4, 3), Mt.sidewalk, at(dx, base, fz + 2.4 + (dl - 2.4) / 2));
    // ---- landscaping: mulch bed, rounded shrubs
    const bedL = w / 2 + leftX + 1.3;
    bt.add(boxGeo(bedL, 0.1, 1.4), Mt.mulch, at(-w / 2 + bedL / 2 - 0.1, base, fz + 0.75));
    const sh = new THREE.SphereGeometry(0.55, 10, 7); sh.scale(1, 0.85, 1); sh.translate(0, 0.42, 0);
    for (let xx = -w / 2 + 0.5; xx < dx - 1.9; xx += 1.05) { const sc = 0.8 + rand() * 0.45; const g2 = sh.clone(); g2.scale(sc, sc, sc); bt.add(g2, Mt.shrub, at(xx, base, fz + 0.7)); }
    for (const xx of [gxc - gdw / 2 - 0.9, w / 2 - 0.4]) { const g2 = sh.clone(); g2.scale(0.8, 0.9, 0.8); bt.add(g2, Mt.shrub, at(Math.min(xx, w / 2 - 0.3), base, fz + 0.5)); }
    // brick mailbox column at the curb
    bt.add(boxGeo(0.62, 1.35, 0.62, 2.5), brick, at(gxc - gdw / 2 - 1.0, base, ld / 2 - 0.7));
    bt.add(boxGeo(0.74, 0.08, 0.74), Mt.curb, at(gxc - gdw / 2 - 1.0, base + 1.35, ld / 2 - 0.7));
    bt.add(boxGeo(0.3, 0.26, 0.08), Mt.metal, at(gxc - gdw / 2 - 1.0, base + 0.95, ld / 2 - 0.39));
    // AC condenser on the side
    bt.add(boxGeo(0.8, 0.8, 0.8), Mt.acUnit, at(-w / 2 - 0.65, base, hz - 1.5));
    // ---- 6 ft cedar privacy fence around the back yard
    const fh = 1.85, bz = -ld / 2 + 0.2, fzF = hz - 0.5, sideX = lw / 2 - 0.2;
    const fence = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.3) return;
      const rot = Math.atan2(z1 - z0, x1 - x0);
      bt.add(boxGeo(len, fh, 0.04, 2.5), Mt.fenceWood, at((x0 + x1) / 2, base, (z0 + z1) / 2, -rot));
      bt.add(boxGeo(len, 0.05, 0.12), Mt.fenceWood, at((x0 + x1) / 2, base + fh, (z0 + z1) / 2, -rot));
      for (let t = 0; t <= len + 0.01; t += 2.4) { const k = t / len; bt.add(boxGeo(0.1, fh + 0.05, 0.1), Mt.fenceWood, at(x0 + (x1 - x0) * k, base, z0 + (z1 - z0) * k)); }
      const v0 = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2).applyAxisAngle(Y, ry);
      const ax = Math.abs(Math.cos(rot + ry)) > 0.5;
      this.addCollider(L.x + v0.x, L.z + v0.z, ax ? len : 0.2, ax ? 0.2 : len, 'fence');
    };
    fence(-sideX, bz, sideX, bz);
    fence(-sideX, fzF, -sideX, bz); fence(sideX, fzF, sideX, bz);
    fence(-sideX, fzF, -w / 2 - 1.4, fzF); fence(w / 2 + 0.1, fzF, sideX, fzF);
  }

  buildMansion(cx, cz, lw, ld, ry) {
    const Mt = this.M;
    const bt = new Batch();
    const w = 18, d = 12;
    const hz = ld / 2 - 8 - d / 2;
    const base = CURB + 0.06;
    const L = { kind: 'house', mansion: true, x: cx, z: cz, w, d, h: 7.5, ry, lw, ld, hz, front: new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)) };
    const at = (lx, ly, lz, rot = 0) => { const v = new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); return M4(cx + v.x, ly, cz + v.z, ry + rot); };
    bt.add(boxGeo(w, 3.6, d), Mt.stucco, at(0, base, hz));
    bt.add(boxGeo(w * 0.7, 3.4, d * 0.85), Mt.stucco, at(-w * 0.12, base + 3.6, hz - 0.5));
    // modern villa: thick white cantilevered slabs with deep overhangs + hidden LED soffit lines
    const slab = (sw, sd, y, ox, oz) => {
      bt.add(boxGeo(sw, 0.45, sd), Mt.white, at(ox, y, oz));
      bt.add(boxGeo(sw - 0.3, 0.04, 0.06), this.villaLed, at(ox, y - 0.03, oz + sd / 2 - 0.25));
    };
    slab(w + 2.4, d + 3.6, base + 3.6, 0.4, hz + 1.2);
    slab(w * 0.7 + 4.2, d * 0.85 + 2.6, base + 7, -w * 0.12 + 1.2, hz + 0.4);
    // white blade walls framing the glass
    bt.add(boxGeo(0.45, 3.6, d + 1.2), Mt.white, at(-w / 2 + 0.2, base, hz + 0.6));
    bt.add(boxGeo(0.4, 3.4, 2.4), Mt.white, at(w * 0.23, base + 3.6, hz + d * 0.85 / 2 - 1.4));
    // glass walls with thin black mullions
    bt.add(boxGeo(w * 0.55, 3.1, 0.1), Mt.glassDark, at(-w * 0.15, base + 0.2, hz + d / 2 + 0.02));
    bt.add(boxGeo(w * 0.5, 2.8, 0.1), Mt.glassDark, at(-w * 0.12, base + 3.9, hz + d * 0.85 / 2 - 0.45));
    bt.add(boxGeo(0.1, 3.1, d * 0.6), Mt.glassDark, at(w / 2 + 0.02, base + 0.2, hz));
    for (let i = 0; i <= 5; i++) bt.add(boxGeo(0.06, 3.1, 0.14), Mt.metal, at(-w * 0.15 - w * 0.275 + i * w * 0.11, base + 0.2, hz + d / 2 + 0.05));
    for (let i = 0; i <= 4; i++) bt.add(boxGeo(0.06, 2.8, 0.14), Mt.metal, at(-w * 0.12 - w * 0.25 + i * w * 0.125, base + 3.9, hz + d * 0.85 / 2 - 0.42));
    // glass balustrade on the upper terrace
    bt.add(boxGeo(w * 0.62, 1.05, 0.05), Mt.glassClear, at(-w * 0.12 + 1.2, base + 7.45, hz + 0.4 + (d * 0.85 + 2.6) / 2 - 0.15));
    // wood accent + front door
    bt.add(boxGeo(3, 3.6, 0.2), Mt.wood, at(w / 2 - 2.5, base, hz + d / 2 + 0.05));
    // pool deck + pool in front-side yard
    bt.add(boxGeo(lw - 6, 0.06, 6, 3), Mt.plaza, at(0, base, hz + d / 2 + 4));
    bt.add(boxGeo(8, 0.08, 3.5), Mt.pool, at(-4, base + 0.01, hz + d / 2 + 4));
    const dl = ld / 2 - (hz + d / 2);
    bt.add(boxGeo(4, 0.04, dl, 3), Mt.sidewalk, at(w / 2 - 2, base, hz + d / 2 + dl / 2));
    // horizontal-slat bronze metal fence + gate on the street side, hedge behind
    const fzF = ld / 2 - 0.6, FH = 1.9, x0 = -lw / 2 + 0.6, x1 = lw / 2 - 0.6;
    const gate0 = w / 2 - 4.3, gate1 = w / 2 + 0.3;
    const run = (a0, a1, z, inset = 0) => {
      const len = a1 - a0; if (len < 0.3) return; const mx = (a0 + a1) / 2;
      for (let k = 0; k < 11; k++) bt.add(boxGeo(len, 0.1, 0.03), this.slatMat, at(mx, base + 0.25 + k * (FH - 0.3) / 10, z + inset));
      for (let t = a0; t <= a1 + 0.01; t += 2.2) bt.add(boxGeo(0.09, FH, 0.09), this.slatMat, at(Math.min(t, a1), base, z));
    };
    bt.add(boxGeo(gate0 - x0, 0.25, 0.4), Mt.white, at((x0 + gate0) / 2, base, fzF));
    bt.add(boxGeo(x1 - gate1, 0.25, 0.4), Mt.white, at((gate1 + x1) / 2, base, fzF));
    run(x0, -2.4, fzF); run(-0.6, gate0, fzF); run(gate1, x1, fzF);
    run(-2.4, -0.6, fzF, -0.15); // pedestrian gate (slightly set back)
    run(gate0, gate1, fzF, -0.35); // sliding car gate
    for (const px of [x0, gate0, gate1, x1, -2.4, -0.6]) bt.add(boxGeo(0.5, FH + 0.3, 0.5), Mt.white, at(px, base, fzF));
    for (let x = -lw / 2 + 1; x < lw / 2 - 1; x += 1.4) { if (x > gate0 - 0.6 && x < gate1 + 0.6) continue; if (x > -2.9 && x < -0.1) continue; const sh = new THREE.BoxGeometry(1.4, 2.3, 0.9); sh.translate(0, 1.15, 0); bt.add(sh, Mt.hedge, at(x, base, fzF - 0.9)); }
    // italian cypress columns flanking the gates and along the sides
    const cyp = (lx, lz, hgt) => { const g = new THREE.CylinderGeometry(0.12, 0.5, hgt, 9, 3); const p2 = g.attributes.position; for (let i = 0; i < p2.count; i++) { const y = p2.getY(i) / hgt + 0.5; const f = Math.sin(Math.min(1, y * 1.15) * Math.PI) * 0.6 + 0.4; p2.setX(i, p2.getX(i) * f); p2.setZ(i, p2.getZ(i) * f); } g.computeVertexNormals(); g.translate(0, hgt / 2 + 0.2, 0); bt.add(g, this.cypressMat, at(lx, base, lz)); };
    for (const [lx, lz, hh] of [[gate0 - 0.8, fzF - 1.0, 6.5], [gate1 + 0.8, fzF - 1.0, 6.8], [-3.0, fzF - 1.0, 5.8], [0.0, fzF - 1.0, 6.0], [-lw / 2 + 1.2, hz + d / 2 + 1, 7.2], [-lw / 2 + 1.2, hz, 7.0], [lw / 2 - 1.2, hz - 2, 7.4]]) cyp(lx, lz, hh);
    // brick paver apron at the gates
    bt.add(boxGeo(gate1 - gate0 + 1, 0.03, 1.8, 1.2), this.paverMat, at((gate0 + gate1) / 2, base, fzF + 0.6));
    L.group = new THREE.Group(); this.root.add(L.group);
    bt.build(L.group);
    L.decor = new THREE.Group(); L.group.add(L.decor);
    const v = new THREE.Vector3(0, 0, hz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    this.addCollider(cx + v.x, cz + v.z, Math.abs(Math.sin(ry)) > 0.5 ? d + 0.6 : w + 0.6, Math.abs(Math.sin(ry)) > 0.5 ? w + 0.6 : d + 0.6, 'house');
    this.palmSpots.push(...[[-lw / 2 + 2, ld / 2 - 3], [lw / 2 - 1, ld / 2 - 3]].map(([a, b2]) => { const q = new THREE.Vector3(a, 0, b2).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); return [cx + q.x, cz + q.z]; }));
    this.parkedSpots.push({ x: cx, z: cz, ry, lx: w / 2 - 2, lz: ld / 2 - 3.5, lux: true });
    return L;
  }

  buildPark(b) {
    const Mt = this.M;
    const inner = B - SW * 2;
    this.batch.add(boxGeo(inner, 0.06, inner, 8), Mt.grass, M4(b.cx, CURB, b.cz));
    // paths (cross + ring)
    this.batch.add(boxGeo(3, 0.08, inner, 3), Mt.plaza, M4(b.cx, CURB, b.cz));
    this.batch.add(boxGeo(inner, 0.08, 3, 3), Mt.plaza, M4(b.cx, CURB, b.cz));
    // pond
    const pond = new THREE.CylinderGeometry(9, 9, 0.1, 32); pond.translate(0, 0.08, 0);
    this.batch.add(pond, Mt.water, M4(b.cx + 14, CURB, b.cz - 14));
    const rim = new THREE.TorusGeometry(9, 0.35, 6, 40); rim.rotateX(Math.PI / 2); rim.translate(0, 0.15, 0);
    this.batch.add(rim, Mt.curb, M4(b.cx + 14, CURB, b.cz - 14));
    this.addCollider(b.cx + 14, b.cz - 14, 16, 16, 'pond');
    this.buildFountain(b.cx, b.cz, false);
    for (let i = 0; i < 22; i++) {
      const x = b.x0 + SW + 3 + rand() * (inner - 6), z = b.z0 + SW + 3 + rand() * (inner - 6);
      if (Math.abs(x - b.cx) < 3 || Math.abs(z - b.cz) < 3) continue;
      if (Math.hypot(x - b.cx - 14, z - b.cz + 14) < 11) continue;
      this.treeSpots.push([x, z]);
    }
    for (const [x, z, r] of [[b.cx - 6, b.cz + 3, 0], [b.cx + 6, b.cz - 3, Math.PI], [b.cx + 3, b.cz + 8, Math.PI / 2], [b.cx - 3, b.cz - 8, -Math.PI / 2]]) this.benchSpots.push([x, z, r]);
  }

  buildFountain(x, z, big) {
    const Mt = this.M;
    const r = big ? 7 : 5;
    const basin = new THREE.CylinderGeometry(r, r + 0.3, 0.8, 32);
    basin.translate(0, 0.4, 0);
    this.batch.add(basin, Mt.stone, M4(x, CURB, z));
    const water = new THREE.CylinderGeometry(r - 0.4, r - 0.4, 0.1, 32); water.translate(0, 0.75, 0);
    this.batch.add(water, Mt.water, M4(x, CURB, z));
    const col = new THREE.CylinderGeometry(0.6, 1, 2.4, 12); col.translate(0, 1.2, 0);
    this.batch.add(col, Mt.stone, M4(x, CURB + 0.4, z));
    const bowl = new THREE.CylinderGeometry(2, 0.8, 0.5, 16); bowl.translate(0, 2.8, 0);
    this.batch.add(bowl, Mt.stone, M4(x, CURB + 0.4, z));
    this.addCollider(x, z, r * 2, r * 2, 'fountain');
    this.fountains.push({ x, z, y: CURB + 3.4, big });
  }

  buildDealer(b) {
    const Mt = this.M;
    const inner = B - SW * 2;
    this.batch.add(boxGeo(inner, 0.05, inner, 6), Mt.asphaltLot, M4(b.cx, CURB, b.cz));
    // showroom building at back half, front faces -z? front faces +x (toward x1 road)
    const sx = b.cx - 6, sz = b.cz, w = 36, d = 40, h = 10;
    const ry = Math.PI / 2; // front +x
    const at = (lx, ly, lz) => { const v = new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); return M4(sx + v.x, ly, sz + v.z, ry); };
    this.batch.add(boxGeo(d, h, w - 0.4), Mt.glassDark, at(0, CURB, 0));
    this.batch.add(boxGeo(d + 2, 1.4, w + 2), Mt.white, at(0, CURB + h, 0));
    for (let i = -2; i <= 2; i++) this.batch.add(boxGeo(0.4, h, 0.4), Mt.white, at(i * 9.5, CURB, w / 2 - 0.2));
    const signTex = T.makeSignBoard('PRESTIGE MOTORS', '#111418');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(22, 4), new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.4 }));
    this.nightMats.push({ m: sign.material, max: 1.2, min: 0.4 });
    sign.position.copy(new THREE.Vector3().setFromMatrixPosition(at(0, CURB + h + 0.7, w / 2 + 1.05)));
    sign.rotation.y = ry; this.root.add(sign);
    this.addCollider(sx, sz, w + 0.4, d + 0.4, 'bldg');
    // lot lines + display cars outside
    const front = b.x1 - SW - 6;
    let k = 0;
    for (let i = 0; i < 6; i++) {
      const z = b.z0 + SW + 6 + i * 9.2;
      this.batch.add(boxGeo(5.5, 0.02, 0.15), Mt.paint, M4(front, CURB + 0.05, z - 4.6));
      const spec = VEHICLES[(i * 3 + 2) % VEHICLES.length];
      this.parkedSpots.push({ abs: true, x: front, z, ry: Math.PI / 2, spec });
    }
    // flags/banners
    for (let i = 0; i < 4; i++) this.batch.add(boxGeo(0.12, 7, 0.12), Mt.metalLight, M4(b.x1 - SW - 1, CURB, b.z0 + SW + 8 + i * 16));
    const doorPos = new THREE.Vector3(sx + w / 2 + 1.8, CURB, sz);
    this.interactables.push({ id: 'dealer', type: 'dealer', label: 'Prestige Motors', sub: 'New · Used · Classic', pos: doorPos, r: 2.6 });
  }

  buildAcademy(b) {
    const Mt = this.M;
    const inner = B - SW * 2;
    this.batch.add(boxGeo(inner, 0.06, inner, 8), Mt.grass, M4(b.cx, CURB, b.cz));
    this.batch.add(boxGeo(6, 0.08, inner / 2, 3), Mt.plaza, M4(b.cx, CURB, b.cz + inner / 4));
    const w = 44, d = 22, h = 16, z = b.cz - 8;
    this.batch.add(boxGeo(w, h, d, 4), Mt.stone, M4(b.cx, CURB, z));
    // columns portico
    for (let i = 0; i < 8; i++) {
      const c = new THREE.CylinderGeometry(0.7, 0.8, 12, 16); c.translate(0, 6 + 1.2, 0);
      this.batch.add(c, Mt.stucco, M4(b.cx - 14 + i * 4, CURB, z + d / 2 + 3));
    }
    this.batch.add(boxGeo(34, 1.2, 8), Mt.stone, M4(b.cx, CURB, z + d / 2 + 3));
    const ped = new THREE.Shape(); ped.moveTo(-18, 0); ped.lineTo(18, 0); ped.lineTo(0, 5); ped.closePath();
    const pg = new THREE.ExtrudeGeometry(ped, { depth: 8, bevelEnabled: false }); pg.translate(0, 0, -4);
    this.batch.add(pg, Mt.stucco, M4(b.cx, CURB + 13.2, z + d / 2 + 3));
    this.batch.add(boxGeo(36, 0.8, 8.6), Mt.stucco, M4(b.cx, CURB + 13.2, z + d / 2 + 3));
    // windows bands
    for (let i = 0; i < 9; i++) for (let f = 0; f < 3; f++) {
      if (Math.abs(i - 4) < 1) continue;
      this.batch.add(boxGeo(2, 2.6, 0.1), Mt.glassDark, M4(b.cx - 20 + i * 5, CURB + 1.4 + f * 4.8, z + d / 2 + 0.03));
    }
    const signTex = T.makeSignBoard('BUSINESS ACADEMY', '#1e3a5f');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 3), new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.3 }));
    this.nightMats.push({ m: sign.material, max: 1, min: 0.3 });
    sign.position.set(b.cx, CURB + 3.2, b.z1 - SW - 3); this.root.add(sign);
    const post = boxGeo(16.4, 3.6, 0.6); this.batch.add(post, Mt.stone, M4(b.cx, CURB, b.z1 - SW - 3.35));
    this.addCollider(b.cx, z + 2, w + 0.4, d + 8, 'bldg');
    this.addCollider(b.cx, b.z1 - SW - 3.3, 16.6, 0.9, 'sign');
    for (const x of [-20, -12, 12, 20]) this.treeSpots.push([b.cx + x, b.cz + 18]);
    this.interactables.push({ id: 'academy', type: 'academy', label: 'Business Academy', sub: 'Courses · XP', pos: new THREE.Vector3(b.cx, CURB, z + d / 2 + 8.5), r: 3 });
  }

  buildDepot(b) {
    const Mt = this.M;
    const inner = B - SW * 2;
    this.batch.add(boxGeo(inner, 0.05, inner, 6), Mt.asphaltLot, M4(b.cx, CURB, b.cz));
    const w = 40, d = 30, h = 11;
    this.batch.add(boxGeo(w, h, d, 4), Mt.metalLight, M4(b.cx, CURB, b.cz - 10));
    for (let i = 0; i < 5; i++) this.batch.add(boxGeo(5, 6, 0.15), Mt.garage, M4(b.cx - 16 + i * 8, CURB, b.cz - 10 + d / 2 + 0.05));
    this.batch.add(boxGeo(w + 1, 0.6, d + 1), Mt.metal, M4(b.cx, CURB + h, b.cz - 10));
    const signTex = T.makeSignBoard('QUICKDROP LOGISTICS', '#d97706');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.6), new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.3 }));
    this.nightMats.push({ m: sign.material, max: 1, min: 0.3 });
    sign.position.set(b.cx, CURB + h - 2, b.cz - 10 + d / 2 + 0.12); this.root.add(sign);
    this.addCollider(b.cx, b.cz - 10, w + 0.4, d + 0.4, 'bldg');
    // pallets / crates
    for (let i = 0; i < 8; i++) this.batch.add(boxGeo(1.2, 1, 1.2, 1), Mt.wood, M4(b.cx - 18 + rand() * 36, CURB, b.cz + 10 + rand() * 8));
    this.interactables.push({ id: 'depot', type: 'gigs', label: 'QuickDrop Logistics', sub: 'Delivery gigs', pos: new THREE.Vector3(b.cx, CURB, b.cz + 7), r: 3 });
  }

  // ---------- Props ----------
  buildStreetProps() {
    const Mt = this.M;
    // streetlights along every block edge
    const pole = new THREE.CylinderGeometry(0.1, 0.16, 8, 8); pole.translate(0, 4, 0);
    const arm = new THREE.BoxGeometry(0.12, 0.12, 2.4); arm.translate(0, 7.9, 1.1);
    const head = new THREE.BoxGeometry(0.5, 0.18, 0.9); head.translate(0, 7.8, 2.2);
    const glowPlane = new THREE.PlaneGeometry(9, 9); glowPlane.rotateX(-Math.PI / 2);
    this.lightPositions = [];
    for (let bi = 0; bi < N; bi++) for (let bj = 0; bj < N; bj++) {
      const b = this.blockBounds(bi, bj);
      const edges = [
        { ax: 'x', fixed: b.z0 + 0.8, from: b.x0, to: b.x1, ry: Math.PI }, // north edge, arm toward -z
        { ax: 'x', fixed: b.z1 - 0.8, from: b.x0, to: b.x1, ry: 0 },
        { ax: 'z', fixed: b.x0 + 0.8, from: b.z0, to: b.z1, ry: -Math.PI / 2 },
        { ax: 'z', fixed: b.x1 - 0.8, from: b.z0, to: b.z1, ry: Math.PI / 2 },
      ];
      for (const e of edges) {
        for (let t = 10; t < B - 5; t += 23) {
          const x = e.ax === 'x' ? e.from + t : e.fixed, z = e.ax === 'z' ? e.from + t : e.fixed;
          const m = M4(x, CURB, z, e.ry);
          this.batch.add(pole, Mt.metal, m); this.batch.add(arm, Mt.metal, m); this.batch.add(head, Mt.lamp, m);
          const gp = new THREE.Vector3(0, 0, 2.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), e.ry);
          this.glowSpots.push([x + gp.x, z + gp.z]);
          this.lightPositions.push(new THREE.Vector3(x + gp.x, 7.6, z + gp.z));
          // trees between lights (not downtown plaza edges)
          const tx = e.ax === 'x' ? x + 11.5 : x, tz = e.ax === 'z' ? z + 11.5 : z;
          if (t + 11.5 < B - 4) this.streetTrees.push([tx, tz, Math.max(Math.abs(bi - 2.5), Math.abs(bj - 2.5)) < 1 || bi === 3 || bj === 3 || (bi + bj + t) % 3 === 0]);
        }
      }
      // hydrant + bins at corners
      const hyd = new THREE.CylinderGeometry(0.18, 0.2, 0.7, 8); hyd.translate(0, 0.35, 0);
      this.batch.add(hyd, new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.5 }), M4(b.x0 + 1.4, CURB, b.z0 + 3));
      this.batch.add(boxGeo(0.6, 1, 0.6), Mt.metal, M4(b.x1 - 1.4, CURB, b.z1 - 3));
    }
    // ground glow pools (night)
    for (const [x, z] of this.glowSpots) this.batch.add(glowPlane, Mt.glow, M4(x, 0.23, z));
    // traffic signals at every intersection: 4 corner poles
    const sp = new THREE.CylinderGeometry(0.12, 0.14, 5.6, 8); sp.translate(0, 2.8, 0);
    const sarm = new THREE.BoxGeometry(0.14, 0.14, 5); sarm.translate(0, 5.4, 2.5);
    const shead = new THREE.BoxGeometry(0.45, 1.3, 0.4); shead.translate(0, 4.9, 4.6);
    const lampG = new THREE.SphereGeometry(0.15, 8, 6);
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const cx = i * P, cz = j * P;
      // poles at corners; each controls traffic approaching from one direction
      const corners = [
        { x: cx - R / 2 - 0.6, z: cz - R / 2 - 0.6, ry: Math.PI / 2, g: 'ns' }, // faces cars coming from -x? arm toward +x
        { x: cx + R / 2 + 0.6, z: cz + R / 2 + 0.6, ry: -Math.PI / 2, g: 'ns' },
        { x: cx + R / 2 + 0.6, z: cz - R / 2 - 0.6, ry: Math.PI, g: 'ew' },
        { x: cx - R / 2 - 0.6, z: cz + R / 2 + 0.6, ry: 0, g: 'ew' },
      ];
      for (const c of corners) {
        if (c.x < -1 || c.z < -1 || c.x > CITY + 1 || c.z > CITY + 1) continue;
        const m = M4(c.x, CURB, c.z, c.ry);
        this.batch.add(sp, Mt.metal, m); this.batch.add(sarm, Mt.metal, m); this.batch.add(shead, Mt.signalBody, m);
        const mats = this.trafficLightMats[c.g];
        for (let k = 0; k < 3; k++) {
          const lp = new THREE.Vector3(0, 5.3 - k * 0.4, 4.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.ry);
          // lamp faces oncoming traffic: offset toward arm normal
          const off = new THREE.Vector3(0.22, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.ry);
          for (const s of [1, -1]) this.batch.add(lampG, mats[k], M4(c.x + lp.x + off.x * s, CURB + 5.3 - k * 0.4 - 0, c.z + lp.z + off.z * s));
        }
      }
    }
    // fix: lamp y — geometry is at origin; we placed with absolute y above.
  }

  // GTA-style street grit: litter along gutters and curbs, oil stains in lanes, damp patches that mirror the sky
  buildGrime() {
    let seed = 99; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const dummy = new THREE.Object3D();
    const atlas = T.makeLitterAtlas();
    const lm = new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.4, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    lm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOff;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vMapUv * 0.25 + aOff;\n#endif');
    };
    const LN = 7000;
    const litter = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), lm, LN);
    const off = new Float32Array(LN * 2);
    let n = 0;
    const put = (x, y, z, s) => {
      if (n >= LN) return;
      dummy.position.set(x, y, z); dummy.rotation.set((r() - 0.5) * 0.15, r() * 6.28, (r() - 0.5) * 0.15); dummy.scale.set(s, 1, s); dummy.updateMatrix();
      litter.setMatrixAt(n, dummy.matrix);
      const k = Math.floor(r() * 16); off[n * 2] = (k % 4) * 0.25; off[n * 2 + 1] = 0.75 - Math.floor(k / 4) * 0.25;
      n++;
    };
    const stainM = new THREE.MeshStandardMaterial({ color: 0x000000, alphaMap: T.makeStain(), transparent: true, opacity: 0.75, depthWrite: false, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -1 });
    const SN = 700;
    const stains = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), stainM, SN);
    const wetM = new THREE.MeshStandardMaterial({ color: 0x0b0d10, alphaMap: T.makePuddleMask(), transparent: true, opacity: 0.85, depthWrite: false, roughness: 0.04, metalness: 0.0, envMapIntensity: 1.6, polygonOffset: true, polygonOffsetFactor: -1 });
    const WN = 260;
    const wet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), wetM, WN);
    let sn = 0, wn = 0;
    for (let bi = 0; bi < N; bi++) for (let bj = 0; bj < N; bj++) {
      const b = this.blockBounds(bi, bj);
      const edges = [[b.x0, b.z0, b.x1, b.z0, 0, -1], [b.x1, b.z0, b.x1, b.z1, 1, 0], [b.x1, b.z1, b.x0, b.z1, 0, 1], [b.x0, b.z1, b.x0, b.z0, -1, 0]];
      for (const [ax, az, bx, bz, nx, nz] of edges) {
        for (let k = 0; k < 42; k++) {
          const t = r(), x = ax + (bx - ax) * t, z = az + (bz - az) * t;
          if (r() < 0.6) { const o = 0.25 + r() * 0.9; put(x + nx * o, 0.012, z + nz * o, 0.2 + r() * 0.3); } // gutter
          else { const o = 0.3 + r() * 2.6; put(x - nx * o, CURB + 0.012, z - nz * o, 0.16 + r() * 0.24); } // sidewalk
        }
        if (wn < WN && r() < 0.55) { const t = r(), x = ax + (bx - ax) * t, z = az + (bz - az) * t, o = 0.6 + r() * 1.2; dummy.position.set(x + nx * o, 0.008, z + nz * o); dummy.rotation.set(0, r() * 6.28, 0); const s = 1.6 + r() * 2.6; dummy.scale.set(s, 1, s * (0.5 + r() * 0.5)); dummy.updateMatrix(); wet.setMatrixAt(wn++, dummy.matrix); }
      }
    }
    // oil drips & tire grime down the middle of each lane
    for (let k = 0; k <= N && sn < SN; k++) for (let m = 0; m < 110 && sn < SN; m++) {
      const along = r() * N * P, lane = [-3.5, -1.2, 1.2, 3.5][Math.floor(r() * 4)] + (r() - 0.5) * 0.6;
      const vert = r() < 0.5;
      dummy.position.set(vert ? k * P + lane : along, 0.006, vert ? along : k * P + lane);
      dummy.rotation.set(0, r() * 6.28, 0); const s = 0.8 + r() * 2.2; dummy.scale.set(s, 1, s * (0.5 + r())); dummy.updateMatrix();
      stains.setMatrixAt(sn++, dummy.matrix);
    }
    litter.count = n; stains.count = sn; wet.count = wn;
    litter.geometry.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 2));
    for (const m of [litter, stains, wet]) { m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false; this.root.add(m); }
    this.grime = { litter, stains, wet };
  }

  buildTrees() {
    const Mt = this.M;
    const trees = [...this.treeSpots];
    const palms = [...this.palmSpots];
    for (const [x, z, palm] of this.streetTrees) (palm ? palms : trees).push([x, z]);
    // deciduous: branching trunk + leaf-card clumps at the branch tips (3 species variants)
    Mt.leafCard = new THREE.MeshStandardMaterial({ map: T.makeLeafCluster(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, color: 0xffffff });
    const up = new THREE.Vector3(0, 1, 0);
    const genTree = (seed, kind) => {
      const lr = T.rng(seed), wood = [], cards = [], blobs = [], tips = [];
      const limb = (p0, dir, len, r0, r1, seg) => {
        const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1); g.translate(0, len / 2, 0);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir)); g.translate(p0.x, p0.y, p0.z);
        wood.push(g.toNonIndexed()); return p0.clone().addScaledVector(dir, len);
      };
      const P = kind === 'oak' ? { th: 2.3, n: 4, spread: 0.95, l1: 3.0, n2: 3, l2: 1.8, clump: 1.45, r: 0.3 }
        : kind === 'elm' ? { th: 3.4, n: 3, spread: 0.5, l1: 3.2, n2: 3, l2: 1.6, clump: 1.25, r: 0.26 }
          : { th: 1.2, n: 4, spread: 0.55, l1: 2.0, n2: 2, l2: 1.1, clump: 0.95, r: 0.13 };
      const top = limb(new THREE.Vector3(0, 0, 0), up.clone(), P.th, P.r, P.r * 0.78, 7);
      for (let i = 0; i < P.n; i++) {
        const a = (i / P.n) * Math.PI * 2 + lr() * 0.8, el = P.spread * (0.75 + lr() * 0.5);
        const d1 = new THREE.Vector3(Math.cos(a) * Math.sin(el), Math.cos(el), Math.sin(a) * Math.sin(el)).normalize();
        const e1 = limb(top, d1, P.l1 * (0.8 + lr() * 0.35), P.r * 0.62, P.r * 0.34, 5);
        tips.push([top.clone().lerp(e1, 0.6), P.clump * 0.8]);
        for (let j = 0; j < P.n2; j++) {
          const a2 = a + (j - (P.n2 - 1) / 2) * 0.9 + (lr() - 0.5) * 0.4, el2 = el * 0.7 + 0.25 + lr() * 0.3;
          const d2 = new THREE.Vector3(Math.cos(a2) * Math.sin(el2), Math.cos(el2) + 0.15, Math.sin(a2) * Math.sin(el2)).normalize();
          const e2 = limb(e1, d2, P.l2 * (0.75 + lr() * 0.5), P.r * 0.3, P.r * 0.12, 4);
          tips.push([e2, P.clump * (0.85 + lr() * 0.35)]);
        }
      }
      if (kind === 'elm') tips.push([top.clone().add(new THREE.Vector3(0, P.l1 * 0.9, 0)), P.clump * 1.2]);
      const cen = tips.reduce((v, [t]) => v.add(t), new THREE.Vector3()).multiplyScalar(1 / tips.length);
      for (const [c, s] of tips) {
        const bl = new THREE.IcosahedronGeometry(s * 0.5, 0); bl.translate(c.x, c.y, c.z); blobs.push(bl.index ? bl.toNonIndexed() : bl);
        const n = Math.round(9 + s * 5);
        for (let k = 0; k < n; k++) {
          const u = lr() * 2 - 1, th = lr() * 6.283, q2 = Math.sqrt(1 - u * u);
          const dir = new THREE.Vector3(q2 * Math.cos(th), u * 0.8 + 0.15, q2 * Math.sin(th)).normalize();
          const q = new THREE.PlaneGeometry(s * 1.35, s * 1.35); q.rotateZ(lr() * 6.28);
          q.lookAt(new THREE.Vector3(lr() - 0.5, lr() - 0.3, lr() - 0.5).normalize().add(dir).normalize());
          const pc = c.clone().addScaledVector(dir, s * (0.25 + lr() * 0.55)); q.translate(pc.x, pc.y, pc.z);
          const pa = q.attributes.position, na = q.attributes.normal;
          for (let i = 0; i < pa.count; i++) { const v = new THREE.Vector3(pa.getX(i) - cen.x, (pa.getY(i) - cen.y) * 1.3 + 0.8, pa.getZ(i) - cen.z).normalize(); na.setXYZ(i, v.x, v.y, v.z); }
          cards.push(q.toNonIndexed());
        }
      }
      return { wood: mergeGeometries(wood), cards: mergeGeometries(cards), blobs: mergeGeometries(blobs), cen };
    };
    const kinds = [['oak', 0.5], ['elm', 0.32], ['crape', 0.18]];
    const groups = kinds.map(([k], i) => ({ k, g: genTree(500 + i * 17, k), list: [] }));
    for (const t of trees) { const r = rand(); let acc = 0, gi = 0; for (let i = 0; i < kinds.length; i++) { acc += kinds[i][1]; if (r < acc) { gi = i; break; } } groups[gi].list.push(t); }
    const m = new THREE.Matrix4(), col = new THREE.Color();
    const treeMats = [];
    for (const G2 of groups) {
      const N2 = Math.max(1, G2.list.length);
      const tIn = new THREE.InstancedMesh(G2.g.wood, Mt.trunk, N2), cIn = new THREE.InstancedMesh(G2.g.blobs, Mt.leaves, N2), lIn = new THREE.InstancedMesh(G2.g.cards, Mt.leafCard, N2);
      tIn.count = cIn.count = lIn.count = G2.list.length;
      G2.list.forEach(([x, z], i) => {
        const sc = G2.k === 'crape' ? rr(0.9, 1.2) : rr(0.85, 1.2), ry = rand() * Math.PI * 2;
        m.compose(new THREE.Vector3(x, CURB, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sc, sc * rr(0.92, 1.12), sc));
        tIn.setMatrixAt(i, m); cIn.setMatrixAt(i, m); lIn.setMatrixAt(i, m); treeMats.push([m.clone(), G2.g.cen]);
        if (G2.k === 'crape') { const pinkish = rand() < 0.6; col.setHSL(pinkish ? rr(0.9, 0.97) : rr(0.22, 0.3), pinkish ? 0.55 : 0.4, pinkish ? 0.32 : 0.14); cIn.setColorAt(i, col); col.setHSL(pinkish ? rr(0.88, 0.97) : rr(0.2, 0.3), pinkish ? 0.6 : 0.4, pinkish ? 0.78 : 0.7); lIn.setColorAt(i, col); }
        else { col.setHSL(rr(0.22, 0.3), rr(0.35, 0.5), rr(0.08, 0.13)); cIn.setColorAt(i, col); col.setHSL(rr(0.19, 0.29), rr(0.3, 0.55), rr(0.55, 0.85)); lIn.setColorAt(i, col); }
      });
      for (const x of [tIn, cIn, lIn]) { x.castShadow = true; x.receiveShadow = true; this.root.add(x); }
    }
    // warm string lights wrapped through street-tree canopies (visible at dusk / night)
    const fpts = [], fm = new THREE.Matrix4(), fv = new THREE.Vector3(), frng = T.rng(77);
    for (const [tm, cen] of treeMats) {
      fm.copy(tm);
      for (let k = 0; k < 34; k++) {
        const a = frng() * Math.PI * 2, u = frng() * 1.6 - 0.6, rad = 1.9 + frng() * 0.6;
        fv.set(cen.x + Math.cos(a) * rad * Math.sqrt(1 - u * u * 0.5), cen.y + u * 1.4, cen.z + Math.sin(a) * rad * Math.sqrt(1 - u * u * 0.5)).applyMatrix4(fm);
        fpts.push(fv.x, fv.y, fv.z);
      }
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fpts, 3));
    this.fairy = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffc46b, size: 0.22, sizeAttenuation: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.root.add(this.fairy);
    // palms
    const pt = []; let y = 0;
    for (let k = 0; k < 6; k++) { const g = new THREE.CylinderGeometry(0.2 - k * 0.015, 0.24 - k * 0.015, 1.6, 7); g.translate(k * 0.08, y + 0.8, 0); pt.push(g.toNonIndexed()); y += 1.55; }
    const palmTrunk = mergeGeometries(pt);
    const fr = [];
    for (let k = 0; k < 9; k++) {
      const f = new THREE.PlaneGeometry(4.2, 1.9, 6, 1);
      const pa = f.attributes.position;
      for (let i = 0; i < pa.count; i++) { const xx = pa.getX(i) + 2.1; pa.setXYZ(i, xx, -0.12 * xx * xx - Math.abs(pa.getY(i)) * 0.25, pa.getY(i)); }
      f.computeVertexNormals();
      f.rotateY((k / 9) * Math.PI * 2); f.translate(0.5, y + 0.1, 0);
      fr.push(f.toNonIndexed());
    }
    const palmFronds = mergeGeometries(fr);
    const pIn = new THREE.InstancedMesh(palmTrunk, Mt.trunk, palms.length);
    const fIn = new THREE.InstancedMesh(palmFronds, Mt.palm, palms.length);
    palms.forEach(([x, z], i) => {
      const s = rr(0.9, 1.2);
      m.compose(new THREE.Vector3(x, CURB, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 6.28, 0)), new THREE.Vector3(s, s, s));
      pIn.setMatrixAt(i, m); fIn.setMatrixAt(i, m);
      col.setHSL(rr(0.15, 0.22), 0.3, rr(0.7, 0.9)); fIn.setColorAt(i, col);
    });
    for (const x of [pIn, fIn]) { x.castShadow = true; this.root.add(x); }
    // benches
    for (const [x, z, r] of this.benchSpots) {
      this.batch.add(boxGeo(2, 0.1, 0.6), this.M.wood, M4(x, CURB + 0.45, z, r));
      this.batch.add(boxGeo(2, 0.6, 0.1), this.M.wood, M4(x, CURB + 0.55, z - 0.3, r));
      for (const s of [-0.8, 0.8]) { const v = new THREE.Vector3(s, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), r); this.batch.add(boxGeo(0.1, 0.45, 0.6), this.M.metal, M4(x + v.x, CURB, z + v.z, r)); }
    }
  }

  buildSurroundings() {
    const Mt = this.M;
    // lake / bay to the south-east
    const lake = new THREE.Mesh(new THREE.CircleGeometry(420, 64), Mt.water);
    lake.rotation.x = -Math.PI / 2; lake.position.set(CITY + 460, 0.02, CITY / 2);
    lake.receiveShadow = true; this.root.add(lake);
    const beach = new THREE.Mesh(new THREE.RingGeometry(418, 440, 64), Mt.sand);
    beach.rotation.x = -Math.PI / 2; beach.position.set(CITY + 460, 0.03, CITY / 2); this.root.add(beach);
    // distant mountains
    for (let i = 0; i < 0; i++) {
      const a = (i / 26) * Math.PI * 2 + rr(-0.08, 0.08);
      if (Math.cos(a) > 0.55 && Math.abs(Math.sin(a)) < 0.6) continue;
      const dist = rr(900, 1300);
      const h = rr(90, 260), r = rr(180, 340);
      const g = new THREE.ConeGeometry(r, h, 7, 2);
      const pa = g.attributes.position; for (let k = 0; k < pa.count; k++) if (pa.getY(k) < h / 2 - 1) pa.setX(k, pa.getX(k) * rr(0.85, 1.15));
      g.computeVertexNormals();
      const mm = new THREE.Mesh(g, Mt.mountain);
      mm.position.set(CITY / 2 + Math.cos(a) * dist, h / 2 - 5, CITY / 2 + Math.sin(a) * dist);
      this.root.add(mm);
    }
    // outskirts trees ring
    const ring = [];
    for (let i = 0; i < 160; i++) {
      const side = i % 4; const t = rand() * (CITY + 120) - 60; const off = rr(-36, -12);
      const [x, z] = side === 0 ? [t, off] : side === 1 ? [t, CITY - off] : side === 2 ? [off, t] : [CITY - off, t];
      if (side === 3) continue;
      ring.push([x, z]);
    }
    this.extraTrees = ring;
    const trunkG = new THREE.CylinderGeometry(0.2, 0.3, 4, 6); trunkG.translate(0, 2, 0);
    const cone = new THREE.ConeGeometry(2.4, 7, 7); cone.translate(0, 6.5, 0);
    const tI = new THREE.InstancedMesh(trunkG, Mt.trunk, ring.length), cI = new THREE.InstancedMesh(cone, Mt.leaves, ring.length);
    const m = new THREE.Matrix4(), col = new THREE.Color();
    ring.forEach(([x, z], i) => { const s = rr(0.8, 1.5); m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); tI.setMatrixAt(i, m); cI.setMatrixAt(i, m); col.setHSL(rr(0.28, 0.36), 0.4, rr(0.16, 0.24)); cI.setColorAt(i, col); });
    tI.castShadow = cI.castShadow = true; this.root.add(tI, cI);
  }

  // parked cars — instanced fleet
  placeParkedCars(Fleet) {
    const civ = VEHICLES.filter((v) => v.price < 110000);
    const lux = VEHICLES.filter((v) => v.price > 100000);
    const specs = VEHICLES;
    const fleet = new Fleet(this.root, specs, 24);
    this.parkedFleet = fleet;
    const m = new THREE.Matrix4();
    for (const p of this.parkedSpots) {
      const spec = p.spec || (p.lux ? pick(lux) : pick(civ));
      const color = p.spec ? spec.color : pick(['#f2f2f2', '#0d0d0f', '#a8b0b8', '#14284b', '#7b0f1a', '#3b4a5a', '#c9b27a']);
      const slot = fleet.add(specs.indexOf(spec), color);
      let x, z, ry;
      if (p.abs) { x = p.x; z = p.z; ry = p.ry; }
      else {
        const v = new THREE.Vector3(p.lx, 0, p.lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.ry);
        x = p.x + v.x; z = p.z + v.z; ry = p.ry + Math.PI;
      }
      m.compose(new THREE.Vector3(x, CURB + 0.06, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
      fleet.set(slot, m);
      const sw = Math.abs(Math.sin(ry)) > 0.5;
      this.addCollider(x, z, sw ? spec.len : spec.wid, sw ? spec.wid : spec.len, 'car');
    }
    fleet.commit();
    this.buildColliderGrid();
  }

  // ---------- For-sale assignment ----------
  assignForSale() {
    const houses = this.lots.filter((l) => l.kind === 'house');
    const mids = this.lots.filter((l) => l.kind === 'building' && l.group);
    const towers = this.lots.filter((l) => l.kind === 'tower' && l.group);
    // deterministic picks
    const homePicks = [];
    const step = Math.floor(houses.length / 9);
    for (let i = 0; i < 9; i++) homePicks.push(houses[(i * step + 2) % houses.length]);
    const homePrices = [185000, 240000, 310000, 395000, 480000, 620000, 1450000, 2200000, 3600000];
    const sortedHomes = homePicks.sort((a, b) => (a.mansion ? 1 : 0) - (b.mansion ? 1 : 0));
    sortedHomes.forEach((l, i) => {
      l.sale = { type: 'home', id: 'home' + i, price: l.mansion ? homePrices[6 + (i % 3)] : homePrices[i % 6], name: l.mansion ? `Skyline Estate #${i + 1}` : `${['Maple', 'Oak', 'Cedar', 'Willow', 'Birch', 'Aspen', 'Elm', 'Pine', 'Laurel'][i]} Lane Residence`, rent: 0 };
      l.sale.rent = Math.round(l.sale.price * 0.011);
    });
    // businesses: pick front-facing midtown lots (non-corner) spread out
    const shopLots = mids.filter((l) => l.li === 1 || l.lj === 1);
    const used = new Set();
    BUSINESSES.forEach((biz, i) => {
      let l = shopLots[(i * 5 + 1) % shopLots.length];
      let guard = 0;
      while (used.has(l) && guard++ < 50) l = shopLots[(shopLots.indexOf(l) + 1) % shopLots.length];
      used.add(l);
      l.sale = { type: 'business', id: biz.id, price: biz.price, name: biz.name, biz };
      this.addShopSign(l, biz.name, biz.color);
    });
    const commercial = mids.filter((l) => !used.has(l));
    const comPrices = [1250000, 1900000, 2600000, 3400000];
    for (let i = 0; i < 4; i++) {
      const l = commercial[(i * 7 + 3) % commercial.length];
      if (l.sale) continue;
      l.sale = { type: 'commercial', id: 'com' + i, price: comPrices[i], name: `${['Hudson', 'Lexington', 'Madison', 'Franklin'][i]} Building`, rent: Math.round(comPrices[i] * 0.012) };
    }
    towers.slice(0, 2).forEach((l, i) => { l.sale = { type: 'commercial', id: 'tower' + i, price: [18500000, 42000000][i], name: ['Meridian Tower', 'Apex Financial Center'][i], rent: Math.round([18500000, 42000000][i] * 0.012) }; });
    // retail stores on the remaining street-facing lots
    const free = mids.filter((l) => !l.sale && !used.has(l));
    const front = free.filter((l) => l.li === 1 || l.lj === 1), rest = free.filter((l) => !(l.li === 1 || l.lj === 1));
    const pool = [...front, ...rest];
    const nonGas = STORES.filter((x) => x.type !== 'gas');
    nonGas.forEach((def, i) => {
      let l = pool[(i * 2 + 1) % pool.length], g = 0; while (l && l.store && g++ < pool.length) l = pool[(pool.indexOf(l) + 1) % pool.length]; if (!l || l.store) return;
      l.store = def; this.addShopSign(l, def.name, def.color);
    });
    this.buildFrontages();
    for (const l of this.lots) {
      if (!l.store) continue;
      const v = new THREE.Vector3(0, 0, l.d / 2 + 1.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), l.ry);
      this.interactables.push({ id: l.store.id, type: 'store', store: l.store, label: l.store.name, sub: l.store.type === 'mall' ? 'Mall · ' + (l.store.mall === 'galleria' ? 'designer & luxury brands' : 'sportswear, sneakers & denim') : 'Open · shop & checkout', dir: { x: Math.sin(l.ry), z: Math.cos(l.ry) }, pos: new THREE.Vector3(l.x + v.x, CURB, l.z + v.z), r: 2.4 });
    }
    for (const p of this.pumps || []) this.interactables.push({ id: 'pump', type: 'pump', store: p.store, label: p.store.name + ' pump', sub: `Regular $${FUEL.regular}/gal · Premium $${FUEL.premium}/gal`, pos: new THREE.Vector3(p.x, CURB, p.z), r: 2.6, noEnter: true });
    // interactables at front doors
    for (const l of this.lots) {
      if (!l.sale) continue;
      const fz = l.kind === 'house' ? l.ld / 2 - 1.2 : l.d / 2 + 1.6;
      const v = new THREE.Vector3(l.kind === 'house' ? -1 : 0, 0, fz).applyAxisAngle(new THREE.Vector3(0, 1, 0), l.ry);
      // for houses, walkway leads from sidewalk to door
      this.interactables.push({ id: l.sale.id, type: l.sale.type, label: l.sale.name, lot: l, pos: new THREE.Vector3(l.x + v.x, CURB, l.z + v.z), r: 2.4 });
    }
  }

  addShopSign(l, text, color) { l.sign = { text, color, logo: l.store?.id || null }; }

  // ---------- v8 GTA VI street frontage: stucco shopfronts, lit glass, awnings, neon, goosenecks ----------
  buildFrontages() {
    const Mt = this.M, B = new Batch(), G = new Batch();
    this.glowMats = this.glowMats || [];
    const cache = new Map();
    const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
    const stuccoMat = (col) => once('st' + col, () => new THREE.MeshStandardMaterial({ map: T.makeStucco(col, 61 + col.length), color: 0xffffff, roughness: 0.92 }));
    const STUCCO = ['#d8cdbb', '#e6e0d3', '#c4b296', '#b9aa98', '#8e8174', '#cdb9a6', '#efe6d6'];
    const winMat = (kind, seed) => once('w' + kind + seed, () => { const t = T.makeShopWindow(kind, seed, true); const m = new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emissive, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.08, metalness: 0.2 }); this.nightMats.push({ m, max: 0.95, min: 0.15 }); return m; });
    const winMatNoDoor = (kind, seed) => once('wn' + kind + seed, () => { const t = T.makeShopWindow(kind, seed, false); const m = new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emissive, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.08, metalness: 0.2 }); this.nightMats.push({ m, max: 0.95, min: 0.15 }); return m; });
    const shutMat = (seed) => once('sh' + (seed % 4), () => { const t = T.makeShutter(91 + (seed % 4) * 7, ['#7c8085', '#8a8478', '#6c7378', '#9a9690'][seed % 4]); return new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 1.2, roughness: 0.55, metalness: 0.55 }); });
    const doorMat = (c) => once('dr' + c, () => new THREE.MeshStandardMaterial({ map: T.makeServiceDoor(c), roughness: 0.6, metalness: 0.4 }));
    const AWN = [['#7d1218', false], ['#1d2226', false], ['#22352b', false], ['#14213d', false], ['#7d1218', true], ['#3a2a1e', false]];
    const awnMat = (i) => once('aw' + i, () => new THREE.MeshStandardMaterial({ map: T.makeAwning(AWN[i][0], AWN[i][1], 101 + i), roughness: 0.95, side: THREE.DoubleSide }));
    const frameMat = once('frame', () => new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.45, metalness: 0.7 }));
    const goose = once('goose', () => new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.5, metalness: 0.6 }));
    const bulb = once('bulb', () => { const m = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffe2b0, emissiveIntensity: 0.2 }); this.nightMats.push({ m, max: 5, min: 0.1 }); return m; });
    const additive = (map, max) => { const m = new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, side: THREE.DoubleSide, toneMapped: false }); m.userData.noShadow = true; this.glowMats.push({ m, max }); return m; };
    const washMat = once('wash', () => additive(T.makeWallWash(3), 0.28));
    const spillMat = once('spill', () => additive(T.makeSpill(), 0.3));
    const neonMat = (text, color, script) => once('n' + text + color + script, () => { const t = T.makeNeonText(text, color, { script }); const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.25, transparent: true, depthWrite: false, roughness: 0.4, side: THREE.DoubleSide }); m.userData.noShadow = true; this.nightMats.push({ m, max: 1.7, min: 0.2 }); return m; });
    const letterMat = (text, logo, ink, bg) => once('L' + text + logo, () => { const t = T.makeWallLetters(text, ink, bg, logo); const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.85 }); this.nightMats.push({ m, max: 0.32, min: 0.02 }); return m; });
    const DECOR = [['STEAL THE STYLE', '#ff2a3d'], ['LIQUOR', '#ff3b30'], ['OPEN 24 HRS', '#ff2f6d'], ['TACOS', '#ffb000'], ['NAILS', '#ff5ec4'], ['PAWN', '#28e0ff'], ['VINYL', '#b06bff'], ['CHECKS CASHED', '#38ff7a'], ['BARBER', '#4aa8ff'], ['DONUTS', '#ff7ab8'], ['PHONE REPAIR', '#2fe3c8'], ['Lulu\'s', '#ff4f8b'], ['COCKTAILS', '#ff3d7f'], ['SUN', '#ffd23f']];
    const KINDS = ['fashion', 'food', 'market', 'salon', 'pawn', 'fashion'];
    const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = new THREE.Vector3(1, 1, 1);
    const plane = (w, h) => new THREE.PlaneGeometry(w, h);
    let seq = 0;
    for (const l of this.lots) {
      if (!(l.kind === 'building' || l.kind === 'tower') || !l.w || l.w < 8) continue;
      const k = seq++;
      const base = M4(l.x, CURB, l.z, l.ry);
      const at = (x, y, z, rx = 0, ry = 0, rz = 0) => base.clone().multiply(new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S1));
      const fz = l.d / 2, T0 = 0.35, H = 5.6, OH = 3.4, KICK = 0.35;
      const st = stuccoMat(STUCCO[(k * 3 + (l.store ? 1 : 0)) % STUCCO.length]);
      const w = l.w;
      const n = Math.max(1, Math.round(w / 6.2));
      const uw = w / n;
      const has = !!l.sign;
      const mid = Math.floor(n / 2);
      // cornice + top band
      B.add(boxGeo(w + 0.5, 0.32, T0 + 0.25), st, at(0, H, fz + (T0 + 0.25) / 2 - 0.05));
      B.add(boxGeo(w + 0.7, 0.1, T0 + 0.4), frameMat, at(0, H + 0.32, fz + (T0 + 0.4) / 2 - 0.05));
      for (let u = 0; u < n; u++) {
        const cx = -w / 2 + uw * (u + 0.5);
        const r = ((k * 7 + u * 13) % 17) / 17;
        const type = has && u === mid ? 'shop' : r < 0.55 ? 'shop' : r < 0.82 ? 'shutter' : 'door';
        const jam = 0.45, ow = uw - jam * 2;
        // jambs / pilasters (slightly proud)
        for (const sx of [-1, 1]) B.add(boxGeo(jam, H, T0 + 0.06), st, at(cx + sx * (uw / 2 - jam / 2), 0, fz + (T0 + 0.06) / 2));
        // header wall above opening
        B.add(boxGeo(ow, H - OH, T0), st, at(cx, OH, fz + T0 / 2));
        if (type === 'door') {
          B.add(boxGeo(ow, OH, T0), st, at(cx, 0, fz + T0 / 2));
          B.add(plane(1.1, 2.3), doorMat(['#9aa0a4', '#5d6b62', '#7b2d26', '#3b4a5a'][k % 4]), at(cx + (u % 2 ? 0.8 : -0.8), 1.15, fz + T0 + 0.012));
          B.add(boxGeo(1.3, 0.08, 0.1), frameMat, at(cx + (u % 2 ? 0.8 : -0.8), 2.3, fz + T0 + 0.05));
          // caged wall light over the door
          B.add(boxGeo(0.22, 0.28, 0.16), goose, at(cx + (u % 2 ? 0.8 : -0.8), 2.55, fz + T0 + 0.08));
          B.add(boxGeo(0.14, 0.18, 0.04), bulb, at(cx + (u % 2 ? 0.8 : -0.8), 2.6, fz + T0 + 0.17));
          G.add(plane(2.2, 2.4), washMat, at(cx + (u % 2 ? 0.8 : -0.8), 1.4, fz + T0 + 0.02));
          continue;
        }
        if (type === 'shutter') {
          B.add(boxGeo(ow, 0.08, T0), st, at(cx, 0, fz + T0 / 2));
          B.add(plane(ow, OH - 0.45), shutMat(k + u), at(cx, 0.08 + (OH - 0.45) / 2, fz + 0.14));
          B.add(boxGeo(ow + 0.1, 0.38, 0.36), shutMat(k + u + 1), at(cx, OH - 0.38, fz + 0.16));
          for (const sx of [-1, 1]) B.add(boxGeo(0.06, OH - 0.4, 0.1), frameMat, at(cx + sx * ow / 2, 0, fz + 0.16));
          continue;
        }
        // shop: kick plate, recessed glass, mullions
        B.add(boxGeo(ow, KICK, T0), st, at(cx, 0, fz + T0 / 2));
        const kind = l.store ? ({ grocery: 'market', gas: 'market', pharmacy: 'market', electronics: 'pawn', fastfood: 'food', jewelry: 'pawn', mall: 'fashion', clothing: 'fashion' }[l.store.type] || 'fashion') : KINDS[(k + u) % KINDS.length];
        const gh = OH - KICK;
        const centre = has && u === mid;
        B.add(plane(ow, gh), centre ? winMat(kind, 81 + (k % 3)) : winMatNoDoor(kind, 81 + ((k + u) % 3)), at(cx, KICK + gh / 2, fz + 0.1));
        B.add(boxGeo(ow, 0.07, 0.12), frameMat, at(cx, KICK - 0.02, fz + 0.12));
        B.add(boxGeo(ow, 0.07, 0.12), frameMat, at(cx, OH - 0.07, fz + 0.12));
        B.add(boxGeo(ow, 0.05, 0.1), frameMat, at(cx, KICK + gh * 0.78, fz + 0.12));
        for (const sx of [-0.5, 0.5]) B.add(boxGeo(0.07, gh, 0.12), frameMat, at(cx + sx * ow, KICK, fz + 0.12));
        if (!centre) B.add(boxGeo(0.05, gh * 0.78, 0.1), frameMat, at(cx, KICK, fz + 0.12));
        // floor spill of window light on the sidewalk
        G.add(plane(ow + 0.6, 2.6), spillMat, at(cx, 0.025, fz + T0 + 1.3, -Math.PI / 2));
        // awning (most units) - sloped fabric + front valance
        const ai = (k * 5 + u * 3) % (AWN.length + 2);
        if (ai < AWN.length && !(has && u === mid && l.sign.logo)) {
          const ad = 1.25, ang = 0.42;
          const am = awnMat(ai);
          B.add(plane(ow + 0.2, ad), am, at(cx, OH + 0.25 - Math.sin(ang) * ad / 2, fz + T0 + Math.cos(ang) * ad / 2, -Math.PI / 2 + ang));
          B.add(plane(ow + 0.2, 0.32), am, at(cx, OH + 0.25 - Math.sin(ang) * ad - 0.16, fz + T0 + Math.cos(ang) * ad));
          for (const sx of [-1, 1]) B.add(boxGeo(0.03, 0.03, ad), frameMat, at(cx + sx * (ow / 2 + 0.1), OH + 0.25 - Math.sin(ang) * ad / 2, fz + T0 + Math.cos(ang) * ad / 2, ang));
        }
        // sign band over this unit
        if (centre) {
          const sh = Math.min(Math.min(uw * 1.7, w - 1.2, 10.5) * 0.375, H - OH - 0.3), sw = sh / 0.375;
          if (l.sign.logo) {
            B.add(plane(sw, sh), letterMat(l.sign.text, l.sign.logo, '#17171b', '#e9e2d3'), at(cx, OH + 0.12 + sh / 2, fz + T0 + 0.08));
          } else {
            const cream = (k % 2) === 0;
            if (cream) B.add(plane(sw, sh), letterMat(l.sign.text, null, l.sign.color || '#17171b', '#e9e2d3'), at(cx, OH + 0.12 + sh / 2, fz + T0 + 0.08));
            else B.add(plane(sw, sw / 4), neonMat(l.sign.text.toUpperCase(), l.sign.color || '#ff3355', false), at(cx, OH + 0.2 + Math.min(sw / 8, 1.0), fz + T0 + 0.1));
          }
          // gooseneck lamps washing the sign
          const nl = Math.max(2, Math.round(sw / 2.6));
          for (let i = 0; i < nl; i++) {
            const gx = cx - sw / 2 + sw * (i + 0.5) / nl, gy = H - 0.05;
            B.add(boxGeo(0.035, 0.035, 0.55), goose, at(gx, gy, fz + T0 + 0.27));
            B.add(new THREE.ConeGeometry(0.12, 0.16, 10, 1, true).translate(0, -0.08, 0), goose, at(gx, gy + 0.02, fz + T0 + 0.58, 0.5));
            B.add(new THREE.CircleGeometry(0.1, 10), bulb, at(gx, gy - 0.1, fz + T0 + 0.62, Math.PI / 2 + 0.5));
          }
          G.add(plane(sw + 1.2, H - OH + 0.2), washMat, at(cx, OH - 0.05 + (H - OH + 0.2) / 2, fz + T0 + 0.03));
        } else if (!has || u !== mid) {
          const dr = (k * 11 + u * 5) % 9;
          if (dr < 3) { const [t, c] = DECOR[(k * 3 + u) % DECOR.length]; const sw = Math.min(ow, 4.8); B.add(plane(sw, sw / 4), neonMat(t, c, t === 'Lulu\'s'), at(cx, OH + 0.55 + sw / 8, fz + T0 + 0.1)); }
        }
      }
    }
    const grp = new THREE.Group(); this.root.add(grp);
    B.build(grp, false);
    G.build(grp, false);
    grp.traverse((o) => { if (o.isMesh && o.material.blending === THREE.AdditiveBlending) { o.receiveShadow = false; o.renderOrder = 2; } if (o.isMesh && o.material.transparent && o.material.blending !== THREE.AdditiveBlending) o.renderOrder = 1; });
    this.frontage = grp;
  }

  // ---------- Upgrade visuals ----------
  applyUpgrades(l, level) {
    if (!l.decor) return;
    l.decor.clear();
    if (!level) return;
    const Mt = this.M;
    const g = new THREE.Group();
    g.position.set(l.x, 0, l.z); g.rotation.y = l.ry;
    l.decor.add(g);
    const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    if (l.kind === 'house') {
      const { w, d, hz, ld, lw } = l;
      const base = CURB + 0.06;
      const fz = hz + d / 2;
      if (level >= 1) { // landscaping & fence
        for (let x = -lw / 2 + 0.5; x < lw / 2; x += 1.0) if (Math.abs(x - (l.mansion ? w / 2 - 2 : w / 2 - 2.2)) > 2.2 && Math.abs(x + 1) > 0.9) add(new THREE.BoxGeometry(0.08, 1, 0.08), Mt.white, x, base + 0.5, ld / 2 - 0.4);
        add(new THREE.BoxGeometry(lw - 1, 0.08, 0.06), Mt.white, 0, base + 0.9, ld / 2 - 0.4);
        add(new THREE.BoxGeometry(lw - 1, 0.08, 0.06), Mt.white, 0, base + 0.45, ld / 2 - 0.4);
        for (let x = -w / 2; x < w / 2 - 4; x += 1.2) { const fl = add(new THREE.IcosahedronGeometry(0.45, 0), new THREE.MeshStandardMaterial({ color: [0xe0457b, 0xf2c14e, 0xffffff, 0x9b5de5][Math.floor(Math.abs(x * 7)) % 4], flatShading: true }), x, base + 0.35, fz + 1.4); }
        add(new THREE.BoxGeometry(w - 4, 0.12, 1), Mt.dirt, -2, base + 0.04, fz + 1.4);
      }
      if (level >= 2 && !l.mansion && l.porch) { // back patio pergola
        const pz = l.hz - d / 2 - 1.6;
        add(new THREE.BoxGeometry(5, 0.18, 3), Mt.wood, 0, base + 0.09, pz);
        for (const x of [-2.3, 2.3]) add(new THREE.BoxGeometry(0.16, 2.6, 0.16), Mt.wood, x, base + 1.3, pz - 1.3);
        for (let x = -2.4; x <= 2.4; x += 0.6) add(new THREE.BoxGeometry(0.08, 0.16, 3.2), Mt.wood, x, base + 2.65, pz);
      }
      if (level >= 2 && !l.mansion && !l.porch) { // porch
        add(new THREE.BoxGeometry(5, 0.3, 2.2), Mt.wood, -1.2, base + 0.15, fz + 1.1);
        add(new THREE.BoxGeometry(5.4, 0.2, 2.6), Mt.white, -1.2, base + 3, fz + 1.2);
        for (const x of [-3.5, 1.1]) add(new THREE.CylinderGeometry(0.12, 0.12, 2.7, 10), Mt.white, x, base + 1.65, fz + 2.2);
      }
      if (level >= 2 && l.mansion) add(new THREE.BoxGeometry(6, 0.2, 3), Mt.wood, -6, base + 3.75, fz + 1);
      if (level >= 3) { // pool in back yard
        const pz = hz - d / 2 - 4.6;
        add(new THREE.BoxGeometry(9, 0.1, 5.6), Mt.plaza, 0, base + 0.02, pz);
        add(new THREE.BoxGeometry(7, 0.12, 3.6), Mt.pool, 0, base + 0.04, pz);
        for (const x of [-3, 3]) add(new THREE.BoxGeometry(0.7, 0.3, 1.8), Mt.white, x, base + 0.2, pz - 2.4);
      }
      if (level >= 4) { // solar on roof (front slope)
        const rh = l.mansion ? 0 : 2.6;
        const y0 = l.mansion ? base + 7.4 : base + 0.5 + l.h;
        for (let i = 0; i < 4; i++) {
          const p = add(new THREE.BoxGeometry(1.6, 0.06, 1.1), Mt.solar, -w / 2 + 1.8 + i * 1.8, y0 + (l.mansion ? 0.15 : rh * 0.45), hz + (l.mansion ? 0 : d / 4));
          if (!l.mansion) p.rotation.x = Math.atan2(rh, d / 2 + 0.6);
          else p.rotation.x = -0.3;
        }
      }
      if (level >= 5) { // garage wing + lighting
        const gx = l.mansion ? -w / 2 - 3.5 : w / 2 + 2.6;
        if (Math.abs(gx) + 3 < lw / 2) {
          add(new THREE.BoxGeometry(4.6, 3, 6).translate(0, 1.5, 0), l.mansion ? Mt.stucco : l.siding, gx, base, hz + d / 2 - 3);
          add(new THREE.BoxGeometry(3.4, 2.4, 0.1).translate(0, 1.2, 0), Mt.garage, gx, base, hz + d / 2 + 0.03);
          add(new THREE.BoxGeometry(5, 0.3, 6.4), Mt.white, gx, base + 3, hz + d / 2 - 3);
        }
        for (let x = -lw / 2 + 2; x < lw / 2 - 1; x += 3) add(new THREE.CylinderGeometry(0.08, 0.1, 0.6, 6).translate(0, 0.3, 0), Mt.lamp, x, base, ld / 2 - 1.4);
        const lightStrip = add(new THREE.BoxGeometry(w, 0.08, 0.08), Mt.lamp, 0, base + (l.mansion ? 3.5 : 0.5 + l.h - 0.05), fz + 0.25);
      }
      return;
    }
    // commercial / business building (local front +z)
    const { w, d, top } = l;
    const base = CURB;
    const front = d / 2;
    if (level >= 1) { // striped awning
      const awnCol = l.sale?.biz?.color || '#1f4f6b';
      const am = new THREE.MeshStandardMaterial({ color: awnCol, roughness: 0.7 });
      const awn = add(new THREE.BoxGeometry(w - 2, 0.12, 2.2), am, 0, base + 4.1, front + 1.1);
      awn.rotation.x = 0.28;
      for (let i = 0; i < Math.floor((w - 2) / 1.2); i++) if (i % 2) { const s = add(new THREE.BoxGeometry(0.6, 0.13, 2.22), Mt.white, -w / 2 + 1.6 + i * 1.2, base + 4.1, front + 1.1); s.rotation.x = 0.28; }
      for (const x of [-w / 2 + 2, w / 2 - 2]) add(new THREE.BoxGeometry(0.8, 0.9, 0.8).translate(0, 0.45, 0), Mt.curb, x, base, front + 1.6), add(new THREE.IcosahedronGeometry(0.6, 0), Mt.hedge, x, base + 1.3, front + 1.6);
    }
    if (level >= 2) { // balconies
      for (let y = base + 8.2; y < top - 4; y += 7.2) {
        for (const x of [-w / 4, w / 4]) {
          add(new THREE.BoxGeometry(w / 3, 0.2, 1.4), Mt.curb, x, y, front + 0.7);
          add(new THREE.BoxGeometry(w / 3, 1, 0.05), Mt.glassClear, x, y + 0.6, front + 1.38);
        }
      }
    }
    if (level >= 3) { // rooftop garden
      add(new THREE.BoxGeometry(w * 0.7, 0.3, d * 0.7), Mt.grass, 0, top + 0.25, 0);
      for (const [x, z] of [[-w * 0.25, -d * 0.2], [w * 0.2, d * 0.2], [0, -d * 0.25], [-w * 0.2, d * 0.22]]) {
        add(new THREE.CylinderGeometry(0.6, 0.5, 0.6, 8).translate(0, 0.3, 0), Mt.curb, x, top + 0.3, z);
        add(new THREE.IcosahedronGeometry(1.1, 1), Mt.hedge, x, top + 1.6, z);
      }
      add(new THREE.BoxGeometry(w * 0.7, 0.9, 0.06), Mt.glassClear, 0, top + 0.9, d * 0.35);
    }
    if (level >= 4) { // solar array
      for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) {
        const p = add(new THREE.BoxGeometry(2.4, 0.08, 1.4), Mt.solar, -w * 0.3 + i * 2.8, top + 1.2, -d * 0.3 + k * 1.9 + (level >= 3 ? -0.5 : 0.6));
        p.rotation.x = -0.45;
        add(new THREE.BoxGeometry(0.08, 0.8, 0.08), Mt.metal, -w * 0.3 + i * 2.8, top + 0.6, -d * 0.3 + k * 1.9 + (level >= 3 ? -0.5 : 0.6));
      }
    }
    if (level >= 5) { // glass front extension + uplights
      add(new THREE.BoxGeometry(w - 3, 4, 1.6).translate(0, 2, 0), Mt.glassClear, 0, base, front + 0.8);
      add(new THREE.BoxGeometry(w - 2.8, 0.25, 1.8), Mt.white, 0, base + 4.1, front + 0.85);
      add(new THREE.BoxGeometry(w + 0.2, 0.15, 0.15), Mt.lamp, 0, top - 0.1, front + 0.15);
      for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) add(new THREE.BoxGeometry(0.15, top - base - 5, 0.15).translate(0, (top - base - 5) / 2, 0), Mt.lamp, x, base + 5, front + 0.15);
    }
  }

  // ---------- Collision ----------
  buildColliderGrid() {
    this.grid = new Map();
    const cs = 20;
    for (const c of this.colliders) {
      for (let gx = Math.floor(c.x0 / cs); gx <= Math.floor(c.x1 / cs); gx++) for (let gz = Math.floor(c.z0 / cs); gz <= Math.floor(c.z1 / cs); gz++) {
        const k = gx + ',' + gz;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(c);
      }
    }
    this.cs = cs;
  }
  nearColliders(x, z) {
    return this.grid.get(Math.floor(x / this.cs) + ',' + Math.floor(z / this.cs)) || [];
  }
  // push circle out of boxes; returns {x,z,hit,normal}
  resolve(x, z, r) {
    let hit = false, nx = 0, nz = 0;
    const seen = new Set();
    for (const [ox, oz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
      for (const c of this.nearColliders(x + ox, z + oz)) {
        if (seen.has(c)) continue; seen.add(c);
        const px = Math.max(c.x0, Math.min(x, c.x1)), pz = Math.max(c.z0, Math.min(z, c.z1));
        const dx = x - px, dz = z - pz, d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          hit = true;
          if (d2 > 1e-6) { const d = Math.sqrt(d2); x = px + (dx / d) * r; z = pz + (dz / d) * r; nx += dx / d; nz += dz / d; }
          else { // inside: push along min axis
            const l = x - c.x0, rgt = c.x1 - x, t = z - c.z0, b = c.z1 - z; const m = Math.min(l, rgt, t, b);
            if (m === l) { x = c.x0 - r; nx -= 1; } else if (m === rgt) { x = c.x1 + r; nx += 1; } else if (m === t) { z = c.z0 - r; nz -= 1; } else { z = c.z1 + r; nz += 1; }
          }
        }
      }
    }
    const nl = Math.hypot(nx, nz) || 1;
    return { x, z, hit, nx: nx / nl, nz: nz / nl };
  }

  // ground height (sidewalk curb) for a point
  groundY(x, z) {
    const lx = ((x % P) + P) % P, lz = ((z % P) + P) % P;
    const onRoadX = lx < R / 2 || lx > P - R / 2, onRoadZ = lz < R / 2 || lz > P - R / 2;
    if (x < -R / 2 || z < -R / 2 || x > CITY + R / 2 || z > CITY + R / 2) return CURB;
    return onRoadX || onRoadZ ? 0 : CURB;
  }

  updateNight(night, t) {
    for (const { m, max, min = 0 } of this.nightMats) m.emissiveIntensity = min + (max - min) * night;
    this.M.glow.opacity = night * 0.55;
    for (const { m, max } of this.glowMats || []) m.opacity = night * max;
    this.M.lamp.emissiveIntensity = night * 4 + 0.05;
  }
  update(dt, night) { this.skyline?.update(dt, night); }

  updateSignals(phase) {
    // phase: 0 NS green, 1 NS yellow, 2 EW green, 3 EW yellow
    const L = this.trafficLightMats;
    const set = (arr, idx) => arr.forEach((m, i) => (m.emissiveIntensity = i === idx ? 3 : 0.04));
    set(L.ns, phase === 0 ? 2 : phase === 1 ? 1 : 0);
    set(L.ew, phase === 2 ? 2 : phase === 3 ? 1 : 0);
  }
}

// Spots populated during build (init before constructor runs)
World.prototype.treeSpots = null;
const _init = World.prototype.makeMaterials;
World.prototype.makeMaterials = function () {
  this.treeSpots = []; this.palmSpots = []; this.benchSpots = []; this.streetTrees = []; this.glowSpots = []; this.parkedSpots = []; this.fountains = [];
  return _init.call(this);
};
