// Enterable interiors: showroom, academy, businesses, homes, depot.
import * as THREE from 'three';
import * as T from './textures.js';
import { bakedCar } from './vehicles.js';
import { buildPerson, PALETTE } from './characters.js';
import { Human, readyPeople, ROSTER } from './humans.js';
import { VEHICLES, CATALOG, fmt } from './data.js';
import { BRANDS, MALLS } from './brands.js';

const rnd = (a) => a[Math.floor(Math.random() * a.length)];

export class Interior {
  constructor(renderer, envTex) {
    this.scene = new THREE.Scene();
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.45;
    this.scene.background = new THREE.Color(0x111418);
    this.mats = {
      marble: new THREE.MeshStandardMaterial({ map: T.makeMarble(), roughness: 0.12, metalness: 0.05 }),
      wood: new THREE.MeshStandardMaterial({ map: T.makeWood(5, '#8a6440'), roughness: 0.45 }),
      darkwood: new THREE.MeshStandardMaterial({ map: T.makeWood(6, '#4a3020'), roughness: 0.5 }),
      carpet: new THREE.MeshStandardMaterial({ map: T.makeCarpet('#2f3546'), roughness: 1 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.95 }),
      concrete: new THREE.MeshStandardMaterial({ map: T.makeConcrete(12, 6), roughness: 0.85 }),
      wall: new THREE.MeshStandardMaterial({ color: 0xece8e1, roughness: 0.9 }),
      wallDark: new THREE.MeshStandardMaterial({ color: 0x23252b, roughness: 0.8 }),
      trim: new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.5, metalness: 0.3 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xb8bec4, metalness: 0.9, roughness: 0.25 }),
      fabric: new THREE.MeshStandardMaterial({ color: 0x5d6b7a, roughness: 0.95 }),
      leather: new THREE.MeshStandardMaterial({ color: 0x6b3d22, roughness: 0.55 }),
      glow: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d8, emissiveIntensity: 1.6 }),
      window: new THREE.MeshStandardMaterial({ color: 0x9fc5dc, emissive: 0x9fc5dc, emissiveIntensity: 0.9 }),
      plant: new THREE.MeshStandardMaterial({ color: 0x3f7a35, roughness: 0.9, flatShading: true }),
      pot: new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.6 }),
      screen: new THREE.MeshStandardMaterial({ color: 0x0a0f18, emissive: 0x3a6ea8, emissiveIntensity: 0.9, roughness: 0.2 }),
      accent: new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.9, roughness: 0.25 }),
    };
    this.root = null;
    this.colliders = [];
    this.points = [];
    this.spinners = [];
    this.bounds = { x0: -10, x1: 10, z0: -10, z1: 10 };
    this.npcs = [];
  }

  clear() {
    if (this.root) this.scene.remove(this.root);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.colliders = []; this.points = []; this.spinners = []; this.npcs = [];
  }

  box(w, h, d, mat, x, y, z, collide = true, ry = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true;
    this.root.add(m);
    if (collide) { const sw = Math.abs(Math.sin(ry)) > 0.5; this.colliders.push({ x0: x - (sw ? d : w) / 2, x1: x + (sw ? d : w) / 2, z0: z - (sw ? w : d) / 2, z1: z + (sw ? w : d) / 2 }); }
    return m;
  }
  label(text, sub, x, y, z, w = 4, ry = 0, accent = '#e8c46a') {
    const t = T.makeLabel(text, { sub, accent });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.3125), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    m.position.set(x, y, z); m.rotation.y = ry; this.root.add(m);
    return m;
  }
  person(x, z, ry, jacket) {
    const ids = readyPeople().filter((id) => id !== this.playerAvatar && !/Police/.test(id));
    if (ids.length) {
      const pref = ids.filter((id) => /Business/.test(id));
      const pick = (pref.length && Math.random() < 0.6 ? pref : ids);
      const h = new Human(pick[(this.npcs.length * 7 + Math.floor(Math.random() * 3)) % pick.length]);
      h.root.position.set(x, 0, z); h.root.rotation.y = ry; this.root.add(h.root);
      this.npcs.push({ h, ph: Math.random() * 6, next: 1 + Math.random() * 5 });
      this.colliders.push({ x0: x - 0.35, x1: x + 0.35, z0: z - 0.35, z1: z + 0.35 });
      return h.root;
    }
    const p = buildPerson({ jacket: jacket || rnd(PALETTE.SHIRTS), pants: rnd(PALETTE.PANTS), shirt: '#f2f2f2', skin: rnd(PALETTE.SKIN), hair: rnd(PALETTE.HAIR), tie: rnd(PALETTE.SHIRTS) });
    p.position.set(x, 0, z); p.rotation.y = ry; this.root.add(p);
    this.npcs.push({ p, ph: Math.random() * 6 });
    this.colliders.push({ x0: x - 0.35, x1: x + 0.35, z0: z - 0.35, z1: z + 0.35 });
    return p;
  }
  plant(x, z, s = 1) {
    this.box(0.6 * s, 0.6 * s, 0.6 * s, this.mats.pot, x, 0, z);
    const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6 * s, 1), this.mats.plant); l.position.set(x, 1.1 * s, z); l.castShadow = true; this.root.add(l);
  }

  room(w, d, h, floorMat, wallMat, opts = {}) {
    const M = this.mats;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; this.root.add(fl);
    if (floorMat.map) { floorMat.map.repeat.set(w / 8, d / 8); }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.wall); ceil.rotation.x = Math.PI / 2; ceil.position.y = h; this.root.add(ceil);
    const walls = [[0, -d / 2, w, 0], [0, d / 2, w, Math.PI], [-w / 2, 0, d, Math.PI / 2], [w / 2, 0, d, -Math.PI / 2]];
    for (const [x, z, len, ry] of walls) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), wallMat);
      m.position.set(x, h / 2, z); m.rotation.y = ry; m.receiveShadow = true; this.root.add(m);
      // baseboard
      const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.15, 0.04), M.trim); b.position.set(x, 0.075, z); b.rotation.y = ry; b.translateZ(0.02); this.root.add(b);
    }
    // window strips on back wall
    if (opts.windows !== false) for (let i = 0; i < Math.floor(w / 5); i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3, h * 0.5), M.window);
      m.position.set(-w / 2 + 2.5 + i * 5, h * 0.55, -d / 2 + 0.02); this.root.add(m);
    }
    // ceiling lights
    for (let x = -w / 2 + 4; x < w / 2 - 2; x += 6) for (let z = -d / 2 + 4; z < d / 2 - 2; z += 6) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 1.4), M.glow); l.position.set(x, h - 0.03, z); this.root.add(l);
    }
    const hemi = new THREE.HemisphereLight(0xfff4e6, 0x3a332c, 0.75); this.root.add(hemi);
    const pts = [[-w / 4, -d / 4], [w / 4, -d / 4], [0, d / 4]];
    for (const [x, z] of pts) { const p = new THREE.PointLight(0xffefd6, 22, Math.max(w, d) * 1.2, 1.6); p.position.set(x, h - 0.6, z); this.root.add(p); }
    const key = new THREE.DirectionalLight(0xfff6ea, 1.2); key.position.set(w * 0.3, h * 2, d * 0.6); key.castShadow = true;
    Object.assign(key.shadow.camera, { left: -w / 2, right: w / 2, top: d / 2, bottom: -d / 2, near: 0.5, far: h * 4 });
    key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005;
    this.root.add(key);
    this.bounds = { x0: -w / 2 + 0.4, x1: w / 2 - 0.4, z0: -d / 2 + 0.4, z1: d / 2 - 0.4 };
    this.h = h;
    // exit door on front wall (+z)
    this.box(2.2, 2.8, 0.1, M.trim, 0, 0, d / 2 - 0.05, false);
    const dg = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.5), M.window); dg.position.set(0, 1.3, d / 2 - 0.12); dg.rotation.y = Math.PI; this.root.add(dg);
    this.label('EXIT', '', 0, 3.3, d / 2 - 0.15, 1.6, Math.PI, '#4ade80');
    this.points.push({ id: 'exit', label: 'Exit to street', pos: new THREE.Vector3(0, 0, d / 2 - 1.4), r: 1.6 });
    this.spawn = new THREE.Vector3(0, 0, d / 2 - 2.6);
  }

  // ---- build by type ----
  build(kind, ctx = {}) {
    this.clear();
    const M = this.mats;
    this.kind = kind;
    if (kind === 'dealer') {
      this.room(46, 32, 8, M.marble, M.wall);
      this.label('PRESTIGE MOTORS', 'New · Pre-owned · Classic', 0, 6, -15.9, 10);
      const cols = 5;
      VEHICLES.forEach((spec, i) => {
        const row = Math.floor(i / cols), col = i % cols;
        const x = -18 + col * 9, z = -10 + row * 8.2;
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.2, 0.25, 40), M.steel); pod.position.set(x, 0.125, z); pod.receiveShadow = true; this.root.add(pod);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.04, 6, 48), M.glow); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.26, z); this.root.add(ring);
        const car = bakedCar(spec, spec.color); car.position.set(x, 0.25, z); car.rotation.y = Math.random() * 6; this.root.add(car);
        this.spinners.push(car);
        this.colliders.push({ x0: x - 2.9, x1: x + 2.9, z0: z - 2.9, z1: z + 2.9 });
        const owned = ctx.ownedIds?.has(spec.id);
        this.label(`${spec.year} ${spec.make}`, `${spec.model} · ${owned ? 'OWNED' : fmt(spec.price)}`, x, 3.4, z + 3.2, 3.6, 0, spec.cond === 'Classic' ? '#e0a96d' : spec.cond === 'New' ? '#7dd3fc' : '#a3e635');
        this.points.push({ id: 'car:' + spec.id, label: `${spec.year} ${spec.make} ${spec.model}`, pos: new THREE.Vector3(x, 0, z + 3.6), r: 1.5 });
      });
      // sales desk
      this.box(4, 1.1, 1.2, M.darkwood, 16, 0, 12);
      this.person(16, 11, 0, '#111827');
      this.points.push({ id: 'garage', label: 'Customize my vehicles', pos: new THREE.Vector3(16, 0, 13.6), r: 1.6 });
      this.plant(-21, 14); this.plant(21, -14); this.plant(-21, -14);
    } else if (kind === 'academy') {
      this.room(26, 20, 6, M.wood, M.wall);
      const board = this.box(10, 3, 0.15, M.wallDark, 0, 1.4, -9.9, false);
      this.label('BUSINESS ACADEMY', 'Learn · Pass · Level up', 0, 4.9, -9.8, 6, 0, '#7dd3fc');
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const x = -7.5 + c * 5, z = -2 + r * 3.4;
        this.box(1.8, 0.08, 0.9, M.wood, x, 0.75, z); this.box(1.6, 0.75, 0.05, M.trim, x, 0, z - 0.4, false);
        this.box(0.6, 0.5, 0.6, M.fabric, x, 0, z + 0.85);
        if (Math.random() < 0.55) this.person(x, z + 0.9, Math.PI, rnd(PALETTE.SHIRTS)).scale.setScalar(0.96);
      }
      this.box(1.4, 1.1, 0.8, M.darkwood, 0, 0, -7);
      this.person(-2, -7.6, 0, '#1e3a5f');
      this.points.push({ id: 'courses', label: 'Take a course', pos: new THREE.Vector3(0, 0, -5.8), r: 1.8 });
      this.plant(-12, -9); this.plant(12, -9);
    } else if (kind === 'depot') {
      this.room(30, 22, 9, M.concrete, M.wallDark);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
        const x = -11 + i * 7.3, z = -8 + k * 0.01;
        this.box(5.5, 0.1, 1.6, M.steel, x, 1.5 * k + 0.6, -8, false);
      }
      for (let i = 0; i < 4; i++) this.box(5.5, 4.6, 1.6, M.trim, -11 + i * 7.3, 0, -8.6, true).material = M.trim;
      for (let i = 0; i < 18; i++) this.box(1, 0.8, 1, M.wood, -12 + Math.random() * 24, 0, -3 + Math.random() * 8);
      this.box(3, 1.1, 1, M.steel, 9, 0, 6); this.person(9, 5.2, 0, '#d97706');
      this.points.push({ id: 'gigs', label: 'Delivery dispatch', pos: new THREE.Vector3(9, 0, 7.3), r: 1.6 });
    } else if (kind === 'home' || kind === 'commercial') {
      const lvl = ctx.level || 0;
      const lux = (ctx.price || 0) > 1000000;
      this.room(22, 16, lux ? 5 : 3.4, lvl >= 2 || lux ? M.marble : M.wood, M.wall);
      // living area
      this.box(4.2, 0.6, 1.3, M.fabric, -4, 0, 1); this.box(4.2, 0.6, 0.35, M.fabric, -4, 0.45, 0.45, false);
      this.box(2.2, 0.45, 1.1, M.darkwood, -4, 0, 3.2);
      this.box(3.4, 1.9, 0.08, M.screen, -4, 1, 7.85, false);
      this.box(4, 0.02, 3, new THREE.MeshStandardMaterial({ color: 0x8a5a44, roughness: 1 }), -4, 0, 2.2, false);
      // kitchen
      this.box(7, 0.95, 0.9, lvl >= 1 ? M.marble : M.wood, 6, 0, -7.3);
      this.box(7, 0.9, 0.5, M.trim, 6, 1.6, -7.6, false);
      this.box(2.4, 0.95, 1.2, lvl >= 1 ? M.marble : M.wood, 6, 0, -4.2);
      this.box(0.9, 2, 0.8, M.steel, 1.8, 0, -7.3);
      // dining
      this.box(2.4, 0.06, 1.2, M.wood, 6, 0.76, 0.5); this.box(0.15, 0.76, 0.15, M.trim, 6, 0, 0.5);
      for (const [dx, dz] of [[-0.8, -0.9], [0.8, -0.9], [-0.8, 1.9], [0.8, 1.9]]) this.box(0.5, 0.5, 0.5, M.leather, 6 + dx, 0, 0.5 + dz * 0.6 + 0.3);
      if (lvl >= 3) { this.box(2.2, 1.2, 1.4, M.trim, 9, 0, 5); this.label('GRAND PIANO', '', 9, 2.2, 5.8, 1.8); }
      if (lvl >= 4) for (let i = 0; i < 3; i++) { const art = this.box(1.6, 1.1, 0.05, new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(Math.random(), 0.5, 0.5) }), -8 + i * 3, 1.5, -7.95, false); }
      if (lvl >= 5) { this.box(2, 2.3, 0.6, M.accent, -9.5, 0, -6); this.label('WINE CELLAR', '', -9.5, 2.9, -5.6, 1.8); }
      this.plant(-10, 7); this.plant(10, -1);
      if (lvl >= 2) { this.plant(-10, -7, 1.2); this.plant(10, 7, 1.2); }
      this.points.push({ id: 'manage', label: 'Manage property', pos: new THREE.Vector3(6, 0, -2.6), r: 1.8 });
    } else if (kind === 'store') {
      this.buildStore(ctx);
    } else if (kind === 'mall') {
      this.buildMall(ctx);
    } else if (kind === 'studio') {
      this.buildStudio(ctx);
    } else {
      // businesses
      const lvl = ctx.level || 0;
      const type = ctx.type;
      const floor = { cafe: M.wood, restaurant: M.darkwood, club: M.wallDark, gym: M.rubber, office: M.carpet, hotel: M.marble, garage: M.concrete, carwash: M.concrete }[type] || M.wood;
      const wall = type === 'club' ? M.wallDark : M.wall;
      this.room(26, 18, type === 'hotel' ? 7 : 4.5, floor, wall);
      if (type === 'club') { this.scene.background = new THREE.Color(0x05030a); for (let i = 0; i < 6; i++) { const l = new THREE.PointLight([0xff2bd6, 0x2bd6ff, 0x9b5de5][i % 3], 30, 14); l.position.set(-10 + i * 4, 3.5, -2); this.root.add(l); } }
      else this.scene.background = new THREE.Color(0x111418);
      // counter & manager
      this.box(6, 1.1, 1, type === 'hotel' ? M.marble : M.darkwood, 0, 0, -6);
      this.box(6.2, 0.06, 1.2, M.accent, 0, 1.1, -6, false);
      this.person(0, -7, 0, ctx.color);
      this.label(ctx.name?.toUpperCase() || 'BUSINESS', ctx.owned ? 'Owned by you' : 'For sale · ' + fmt(ctx.price || 0), 0, 3.4, -8.9, 6);
      const staff = 1 + lvl;
      if (type === 'cafe' || type === 'restaurant' || type === 'club') {
        for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
          const x = -9 + c * 6, z = 0 + r * 4.2;
          const t = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 20), type === 'club' ? M.accent : M.wood); t.position.set(x, 0.76, z); this.root.add(t);
          this.box(0.12, 0.76, 0.12, M.trim, x, 0, z);
          for (const s of [-1, 1]) this.box(0.45, 0.48, 0.45, M.leather, x + s * 1, 0, z, false);
          if (Math.random() < 0.3 + lvl * 0.12) this.person(x + 1, z, -Math.PI / 2);
        }
        if (type === 'cafe') { this.box(0.7, 0.6, 0.6, M.steel, -2, 1.16, -6.2, false); this.box(0.7, 0.6, 0.6, M.steel, 2, 1.16, -6.2, false); }
        if (type === 'club') { this.box(8, 0.3, 4, M.glow, 0, 0, -1.5, false).material = new THREE.MeshStandardMaterial({ color: 0x220033, emissive: 0x7c3aed, emissiveIntensity: 1.2 }); }
      } else if (type === 'gym') {
        for (let i = 0; i < 6; i++) { this.box(0.9, 1.3, 2, M.trim, -10 + i * 4, 0, 2); this.box(0.7, 0.5, 0.05, M.screen, -10 + i * 4, 1.3, 1.1, false); }
        for (let i = 0; i < 4; i++) this.box(2.2, 0.12, 0.12, M.steel, -6 + i * 4, 1.0, 6, false);
        for (let i = 0; i < 3; i++) this.person(-8 + i * 7, 4, Math.PI);
      } else if (type === 'office') {
        for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
          const x = -9 + c * 6, z = 0 + r * 4;
          this.box(2.2, 0.06, 1, M.wood, x, 0.74, z); this.box(0.08, 0.74, 0.9, M.trim, x - 1, 0, z, false); this.box(0.08, 0.74, 0.9, M.trim, x + 1, 0, z, false);
          this.box(0.8, 0.5, 0.04, M.screen, x, 0.8, z - 0.3, false);
          if (Math.random() < 0.4 + lvl * 0.12) this.person(x, z + 0.8, Math.PI);
        }
      } else if (type === 'hotel') {
        for (const x of [-8, 8]) { this.box(3.5, 0.6, 1.2, M.leather, x, 0, 2); this.box(1.6, 0.4, 1, M.marble, x, 0, 4); }
        const ch = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 8, 32), M.glow); ch.rotation.x = Math.PI / 2; ch.position.set(0, 5.8, 1); this.root.add(ch);
        this.plant(-11, -6, 1.3); this.plant(11, -6, 1.3);
      } else { // garage / carwash
        for (let i = 0; i < 2; i++) {
          const x = -6 + i * 12;
          this.box(0.2, 2.4, 0.2, M.steel, x - 1.3, 0, 2.6, true); this.box(0.2, 2.4, 0.2, M.steel, x + 1.3, 0, 2.6, true);
          const car = bakedCar(rnd(VEHICLES.slice(0, 8)), rnd(['#c8102e', '#14284b', '#a8b0b8'])); car.position.set(x, type === 'garage' ? 1.1 : 0, 2.5); this.root.add(car);
          this.colliders.push({ x0: x - 1.2, x1: x + 1.2, z0: 0, z1: 5 });
        }
        if (type === 'carwash') for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.4, 16), new THREE.MeshStandardMaterial({ color: 0x1d6fb8, roughness: 1 })); b.position.set(-6 + i * 12 + 2.3, 1.2, 2.5); this.root.add(b); this.spinners.push(b); }
        this.person(2, 6, Math.PI, '#b45309');
      }
      for (let i = 0; i < Math.min(staff, 4); i++) this.person(-9 + i * 6, -6.4, 0, ctx.color);
      this.plant(-12, 8); this.plant(12, 8);
      this.points.push({ id: 'manage', label: ctx.owned ? 'Manage business' : 'Business details', pos: new THREE.Vector3(0, 0, -4.6), r: 1.8 });
      // every business also serves customers: menu board + register
      const sec = CATALOG[type]?.[0];
      if (sec) {
        const mb = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.6), new THREE.MeshStandardMaterial({ map: T.makeMenuBoard(sec.name, sec.items, ctx.color), emissive: 0xffffff, emissiveIntensity: 0.55, emissiveMap: null }));
        mb.material.emissiveMap = mb.material.map; mb.position.set(-8, 3, -8.95); this.root.add(mb);
        this.box(1.6, 1.1, 0.9, M.darkwood, 5.5, 0, -6);
        this.box(0.5, 0.35, 0.4, M.screen, 5.5, 1.1, -6, false);
        this.person(5.5, -7, 0, ctx.color);
        this.points.push({ id: 'shop:' + sec.id, label: `Browse ${sec.name}`, pos: new THREE.Vector3(-8, 0, -6.6), r: 1.8 });
        this.points.push({ id: 'checkout', label: 'Pay at the register', pos: new THREE.Vector3(5.5, 0, -4.6), r: 1.5 });
      }
    }
  }

  // ---------------- retail stores ----------------
  shelf(x, z, len, ry, kind, seed, h = 2.1) {
    const M = this.mats;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; this.root.add(g);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(len, h, 0.9), M.steelPaint || (M.steelPaint = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.5, metalness: 0.3 })));
    frame.position.y = h / 2; frame.castShadow = frame.receiveShadow = true; g.add(frame);
    const stock = T.makeShelfStock(seed, kind);
    stock.repeat.set(len / 3, 1);
    const sm = new THREE.MeshStandardMaterial({ map: stock, roughness: 0.55 });
    const rows = 4;
    for (const side of [1, -1]) for (let r = 0; r < rows; r++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len - 0.1, h / rows - 0.12), sm);
      p.position.set(0, 0.1 + (r + 0.5) * (h / rows), side * 0.46); if (side < 0) p.rotation.y = Math.PI; g.add(p);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.08), M.trim); lip.position.set(0, 0.1 + r * (h / rows) + 0.02, side * 0.47); g.add(lip);
    }
    const sw = Math.abs(Math.sin(ry)) > 0.5;
    this.colliders.push({ x0: x - (sw ? 0.5 : len / 2), x1: x + (sw ? 0.5 : len / 2), z0: z - (sw ? len / 2 : 0.5), z1: z + (sw ? len / 2 : 0.5) });
    return g;
  }
  fridges(x, z, len, ry = 0) {
    const M = this.mats;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; this.root.add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(len, 2.4, 1), M.trim); body.position.y = 1.2; g.add(body);
    const stock = T.makeShelfStock(77, 'drinks'); stock.repeat.set(len / 3, 1);
    const inner = new THREE.MeshStandardMaterial({ map: stock, emissive: 0xffffff, emissiveMap: stock, emissiveIntensity: 0.35 });
    for (let r = 0; r < 4; r++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(len - 0.2, 0.5), inner); p.position.set(0, 0.25 + r * 0.55, 0.51); g.add(p); }
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0, clearcoat: 1 });
    for (let i = 0; i < Math.floor(len / 1.1); i++) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.2), glass); d.position.set(-len / 2 + 0.55 + i * 1.1, 1.2, 0.56); g.add(d);
      const hnd = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.04), M.steel); hnd.position.set(-len / 2 + 0.95 + i * 1.1, 1.2, 0.6); g.add(hnd);
    }
    const lt = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.1), M.glow); lt.position.set(0, 2.45, 0.5); g.add(lt);
    this.colliders.push({ x0: x - len / 2, x1: x + len / 2, z0: z - 0.6, z1: z + 0.6 });
  }
  produce(x, z) {
    const M = this.mats;
    this.box(3.2, 0.9, 1.6, M.wood, x, 0, z);
    const cols = [0xc8102e, 0xf2a900, 0x7cb342, 0xffd54f, 0x2e7d32, 0xff7043];
    for (let k = 0; k < 4; k++) {
      const col = cols[(Math.abs(Math.round(x * 3 + z)) + k) % cols.length];
      const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }), 60);
      const m = new THREE.Matrix4();
      for (let i = 0; i < 60; i++) { const px = x - 1.4 + (k * 0.75) + Math.random() * 0.65, pz = z - 0.65 + Math.random() * 1.3; m.makeTranslation(px, 0.97 + Math.random() * 0.12, pz); inst.setMatrixAt(i, m); }
      inst.castShadow = true; this.root.add(inst);
    }
  }
  register(x, z, ry = 0) {
    const M = this.mats;
    this.box(2.6, 0.95, 0.9, M.trim, x, 0, z);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 0.5), M.rubber); belt.position.set(x - 0.3, 0.97, z); this.root.add(belt);
    this.box(0.45, 0.32, 0.3, M.screen, x + 0.9, 0.95, z - 0.15, false);
    this.person(x + 0.6, z - 0.95, 0, '#1f2937');
  }
  hangSign(text, x, z, color) { this.label(text, '', x, 3.6, z, 2.6, 0, color); }

  buildStore(ctx) {
    const M = this.mats;
    const type = ctx.type === 'gas' ? 'gas' : ctx.type;
    const secs = CATALOG[ctx.cat || type] || [];
    const accent = ctx.color || '#e8c46a';
    if (ctx.cat && ctx.cat.startsWith('b_')) return this.buildBrandStore(ctx, secs);
    const floorTile = new THREE.MeshStandardMaterial({ map: T.makeConcrete(20, 12), color: 0xf1efe9, roughness: 0.35 });
    const lux = type === 'jewelry';
    const W = type === 'grocery' ? 36 : type === 'gas' ? 20 : 26, D = type === 'grocery' ? 26 : type === 'gas' ? 16 : 18;
    this.room(W, D, type === 'grocery' ? 6 : 4.2, lux ? M.marble : type === 'clothing' ? M.wood : floorTile, type === 'electronics' ? M.wallDark : M.wall, { windows: false });
    this.scene.background = new THREE.Color(0x111418);
    // bright, even retail lighting
    this.root.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, lux ? 0.5 : 1.0));
    for (let lx = -W / 2 + W / 6; lx < W / 2; lx += W / 3) for (let lz = -D / 4; lz <= D / 4; lz += D / 2) { const pl = new THREE.PointLight(lux ? 0xffe8c8 : 0xf4f8ff, 26, Math.max(W, D) * 0.8, 1.4); pl.position.set(lx, (type === 'grocery' ? 5.4 : 3.8), lz); this.root.add(pl); }
    for (let lx = -W / 2 + 3; lx < W / 2 - 2; lx += 4) { const tube = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.06, D - 4), M.glow); tube.position.set(lx, (type === 'grocery' ? 6 : 4.2) - 0.05, 0); this.root.add(tube); }
    this.label(ctx.name.toUpperCase(), 'Browse the aisles, then pay at the register', 0, (type === 'grocery' ? 4.6 : 3.3), -D / 2 + 0.06, 7, 0, accent);
    const pts = [];
    const add = (sec, x, z) => { if (sec) pts.push({ id: 'shop:' + sec.id, label: `Shop ${sec.name}`, pos: new THREE.Vector3(x, 0, z), r: 1.7 }); };
    if (type === 'grocery') {
      for (let i = 0; i < 4; i++) { this.produce(-14 + i * 3.6, -8.5); }
      add(secs[0], -9, -6.9); this.hangSign('PRODUCE', -9, -8.5, '#7cb342');
      // aisles
      for (let i = 0; i < 5; i++) { const x = -2 + i * 3.6; this.shelf(x, -3, 9, Math.PI / 2, i % 2 ? 'grocery' : 'drinks', 10 + i); }
      add(secs[3], -0.2, -3); this.hangSign('PANTRY', 1.6, -3, accent);
      add(secs[1], 3.4, 1.2); this.hangSign('BAKERY', 5.2, 1.2, '#f59e0b');
      this.fridges(6, -12.2, 18);
      add(secs[4], 6, -10.8); this.hangSign('COLD DRINKS', 6, -11.2, '#38bdf8');
      this.box(6, 1.1, 1.1, M.steel, -14, 0, 2); this.person(-14, 1.1, 0, '#b91c1c'); add(secs[2], -14, 3.4); this.hangSign('DELI', -14, 2, '#b91c1c');
      for (let i = 0; i < 3; i++) this.register(-8 + i * 4.5, 8.5);
      pts.push({ id: 'checkout', label: 'Checkout lane', pos: new THREE.Vector3(-3.5, 0, 10), r: 3.5 });
      for (let i = 0; i < 4; i++) this.person(-12 + Math.random() * 24, -5 + Math.random() * 8, Math.random() * 6);
    } else if (type === 'gas' || type === 'pharmacy') {
      for (let i = 0; i < 3; i++) this.shelf(-6 + i * 4, -1, 6, Math.PI / 2, type === 'pharmacy' ? 'pharmacy' : 'grocery', 30 + i, 1.7);
      this.fridges(-2, -D / 2 + 0.8, W * 0.55);
      add(secs[0], -4, -1); add(secs[2] || secs[1], -2, -D / 2 + 2.2);
      if (type === 'gas') { this.box(2.4, 1, 0.9, M.steel, W / 2 - 3, 0, -3); add(secs[1], W / 2 - 3, -1.6); this.hangSign('HOT FOOD & COFFEE', W / 2 - 3, -3, '#f59e0b'); add(secs[3], 2, -1); this.hangSign('AUTO CARE', 2, -1, '#38bdf8'); }
      else { this.box(5, 1.1, 1, M.wall, W / 2 - 4, 0, -D / 2 + 2.2); this.person(W / 2 - 4, -D / 2 + 1.3, 0, '#f8fafc'); this.hangSign('PHARMACY', W / 2 - 4, -D / 2 + 2.2, accent); add(secs[1], 2, -1); add(secs[2], W / 2 - 4, -D / 2 + 3.6); }
      this.register(W / 2 - 4, 3.5);
      pts.push({ id: 'checkout', label: 'Pay at the register', pos: new THREE.Vector3(W / 2 - 4, 0, 5), r: 2 });
    } else if (type === 'clothing') {
      const cloth = ['#1b2a4a', '#3a3d42', '#111827', '#e5e7eb', '#7c4a2a', '#f2efe8', '#2f4a73'];
      secs.forEach((sec, si) => {
        const x = -8 + si * 7;
        this.box(4.6, 0.05, 0.05, M.steel, x, 1.7, -2, false);
        for (const px of [-2.25, 2.25]) this.box(0.05, 1.7, 0.05, M.steel, x + px, 0, -2, false);
        for (let k = 0; k < 14; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95, 0.55), new THREE.MeshStandardMaterial({ color: cloth[(k + si * 3) % cloth.length], roughness: 0.95 })); c.position.set(x - 2 + k * 0.3, 1.2, -2); c.castShadow = true; this.root.add(c); }
        this.colliders.push({ x0: x - 2.4, x1: x + 2.4, z0: -2.4, z1: -1.6 });
        add(sec, x, -0.6); this.hangSign(sec.name.toUpperCase(), x, -2, accent);
      });
      for (let i = 0; i < 3; i++) this.person(-9 + i * 9, -6.5, 0, cloth[i]);
      for (let i = 0; i < 3; i++) this.box(1.8, 2.4, 0.1, M.darkwood, W / 2 - 1.5, 0, -6 + i * 2.6, true, Math.PI / 2);
      this.box(3.5, 1.05, 1, M.darkwood, 8, 0, 4); this.person(8, 3.1, 0, '#111827');
      pts.push({ id: 'checkout', label: 'Pay at the register', pos: new THREE.Vector3(8, 0, 5.4), r: 1.8 });
    } else if (type === 'electronics') {
      secs.forEach((sec, si) => {
        const x = -8 + si * 8;
        this.box(4, 0.9, 1.8, M.wall, x, 0, -1);
        for (let k = 0; k < 4; k++) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.03), M.screen); d.position.set(x - 1.4 + k * 0.95, 1.12, -1); d.rotation.x = -0.4; this.root.add(d); }
        add(sec, x, 0.7); this.hangSign(sec.name.toUpperCase(), x, -1, accent);
      });
      for (let i = 0; i < 5; i++) { const tv = new THREE.Mesh(new THREE.BoxGeometry(3, 1.7, 0.08), new THREE.MeshStandardMaterial({ color: 0x050505, emissive: new THREE.Color().setHSL(0.55 + i * 0.07, 0.7, 0.45), emissiveIntensity: 0.9 })); tv.position.set(-10 + i * 5, 2.2, -D / 2 + 0.1); this.root.add(tv); }
      this.box(4, 1.05, 1, M.trim, 8, 0, 4); this.person(8, 3.1, 0, '#1d4ed8');
      pts.push({ id: 'checkout', label: 'Pay at the register', pos: new THREE.Vector3(8, 0, 5.4), r: 1.8 });
    } else if (type === 'jewelry') {
      const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, roughness: 0, transmission: 0.6, thickness: 0.1 });
      const gold = M.accent, gem = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, metalness: 0, transmission: 0.9, ior: 2.4, thickness: 0.2 });
      secs.forEach((sec, si) => {
        for (let c = 0; c < 2; c++) {
          const x = -8 + si * 9 + c * 3.4;
          this.box(3, 0.95, 1.1, M.darkwood, x, 0, -2);
          const gl = new THREE.Mesh(new THREE.BoxGeometry(3, 0.45, 1.1), glass); gl.position.set(x, 1.18, -2); this.root.add(gl);
          for (let k = 0; k < 6; k++) { const j = new THREE.Mesh(k % 2 ? new THREE.TorusGeometry(0.07, 0.015, 8, 20) : new THREE.OctahedronGeometry(0.05), k % 2 ? gold : gem); j.position.set(x - 1.2 + k * 0.48, 1.02, -2); this.root.add(j); }
          const sp = new THREE.SpotLight(0xffffff, 8, 4, 0.5, 0.6); sp.position.set(x, 3.6, -2); sp.target.position.set(x, 1, -2); this.root.add(sp, sp.target);
        }
        add(sec, -8 + si * 9 + 1.7, -0.6);
      });
      this.person(-6, -3.4, 0, '#0b0b0d'); this.person(3, -3.4, 0, '#0b0b0d');
      this.box(3.5, 1.05, 1, M.marble, 8, 0, 4); this.person(8, 3.1, 0, '#0b0b0d');
      pts.push({ id: 'checkout', label: 'Pay at the register', pos: new THREE.Vector3(8, 0, 5.4), r: 1.8 });
    } else { // fastfood
      const sec = secs[0];
      this.box(10, 1.1, 1, M.trim, 0, 0, -5);
      const mb = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.4), new THREE.MeshStandardMaterial({ map: T.makeMenuBoard(ctx.name, sec.items, accent), emissive: 0xffffff, emissiveIntensity: 0.6 }));
      mb.material.emissiveMap = mb.material.map; mb.position.set(0, 2.6, -D / 2 + 0.06); this.root.add(mb);
      for (let i = 0; i < 3; i++) this.person(-3 + i * 3, -5.9, 0, accent);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const x = -9 + c * 6, z = 1.5 + r * 4; this.box(1.6, 0.06, 1, M.wood, x, 0.74, z); this.box(0.12, 0.74, 0.12, M.trim, x, 0, z); for (const sd of [-1, 1]) this.box(1.6, 0.45, 0.45, M.leather, x, 0, z + sd * 0.85, false); if (Math.random() < 0.5) this.person(x, z + 0.85, Math.PI); }
      add(sec, -2.5, -3.6);
      pts.push({ id: 'checkout', label: 'Pay at the counter', pos: new THREE.Vector3(2.5, 0, -3.6), r: 1.6 });
    }
    this.plant(-W / 2 + 1.2, D / 2 - 1.5); this.plant(W / 2 - 1.2, D / 2 - 1.5);
    this.points.push(...pts);
  }

  // a scanned person standing on a plinth, wearing a look (store mannequins / models)
  mannequin(x, z, ry, look, sex = 'm') {
    const ids = readyPeople().filter((id) => { const r = ROSTER.find((q) => q.id === id); return r && r.sex === sex && r.role !== 'police' && id !== this.playerAvatar; });
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.18, 32), this.mats.marble); pl.position.set(x, 0.09, z); pl.receiveShadow = true; this.root.add(pl);
    this.colliders.push({ x0: x - 0.6, x1: x + 0.6, z0: z - 0.6, z1: z + 0.6 });
    if (!ids.length) return;
    const h = new Human(ids[(this.npcs.length * 5) % ids.length], { look, cap: look.cap, capColor: look.capColor });
    h.root.position.set(x, 0.18, z); h.root.rotation.y = ry; this.root.add(h.root);
    this.npcs.push({ h, ph: Math.random() * 6, next: 1e9 });
  }
  // one brand's own store (inside a mall, or Foot Locker on the street)
  buildBrandStore(ctx, secs) {
    const M = this.mats, b = ctx.brand || { name: ctx.name, color: ctx.color, ink: '#fff', tag: '' };
    const W = 24, D = 18, H = 4.6;
    const floor = new THREE.MeshStandardMaterial({ map: T.makeConcrete(20, 12), color: 0xd8d4cc, roughness: 0.25, metalness: 0.05 });
    this.room(W, D, H, /prada|valentino|versace|miumiu|rl|lacoste|offwhite|diesel/.test(b.id || '') ? M.marble : floor, M.wall, { windows: false });
    this.scene.background = new THREE.Color(0x111418);
    this.root.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 0.9));
    for (const lx of [-7, 0, 7]) for (const lz of [-4, 3]) { const pl = new THREE.PointLight(0xfff6ea, 22, 16, 1.4); pl.position.set(lx, H - 0.5, lz); this.root.add(pl); }
    // brand feature wall
    const fw = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.6 });
    this.box(W - 0.2, H, 0.1, fw, 0, 0, -D / 2 + 0.08, false);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 9 * 0.1875), new THREE.MeshStandardMaterial({ map: T.makeSignBoard(b.name.toUpperCase(), b.color, b.ink, b.id), emissive: 0xffffff, emissiveIntensity: 0.35 }));
    sign.material.emissiveMap = sign.material.map; sign.position.set(0, H - 1.1, -D / 2 + 0.16); this.root.add(sign);
    if (b.tag) this.label(b.tag.toUpperCase(), '', 0, H - 2.2, -D / 2 + 0.17, 4, 0, b.ink === '#ffffff' ? '#e8e6e0' : b.ink);
    const pts = [];
    const looksOf = (sec) => sec.items.map((i) => i.fx.look || {});
    const caseKinds = ['eyewear', 'jewelry', 'watches'];
    // footwear goes against the back wall, glass cases up front, rails in between
    const order = [...secs].sort((p, q) => (p.id === 'footwear' ? -1 : q.id === 'footwear' ? 1 : 0));
    const slots = [[-7.5, -5], [0, -5], [7.5, -5], [-7.5, -0.6], [0, -0.6], [7.5, -0.6], [-3.8, 2.4], [3.8, 2.4]];
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, roughness: 0, transmission: 0.6, thickness: 0.1 });
    const signCol = b.color === '#f2f0ea' || b.color === '#f4efe6' || b.color === '#f6dfe3' || b.color === '#e8d6d0' ? '#111' : b.color;
    order.forEach((sec, si) => {
      const [x, z] = slots[si % slots.length];
      if (sec.id === 'footwear' && si < 3) { // lit sneaker wall on the back wall
        const wz = -D / 2 + 0.5;
        this.box(6.4, 3.2, 0.5, M.wall, x, 0.2, wz, true);
        for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
          const lk = looksOf(sec)[(r * 6 + c) % sec.items.length];
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.34), M.glow); shelf.position.set(x - 2.6 + c * 1.04, 0.55 + r * 0.6, wz + 0.38); this.root.add(shelf);
          const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.13), new THREE.MeshStandardMaterial({ color: lk.shoes || '#ddd', roughness: 0.5 }));
          shoe.position.set(x - 2.72 + c * 1.04, 0.63 + r * 0.6, wz + 0.38); shoe.rotation.y = 0.3; this.root.add(shoe);
          const sole = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.035, 0.14), M.wall); sole.position.set(shoe.position.x, 0.575 + r * 0.6, shoe.position.z); sole.rotation.y = 0.3; this.root.add(sole);
        }
        this.box(3, 0.45, 0.6, M.leather, x, 0, -6.2);
        add(sec, x, -5);
        this.hangSign(sec.name.toUpperCase(), x, -6.6, signCol);
        return;
      }
      if (caseKinds.includes(sec.id)) { // lit glass display case
        this.box(4.4, 0.95, 1.1, M.darkwood, x, 0, z);
        const gl = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.45, 1.1), glass); gl.position.set(x, 1.18, z); this.root.add(gl);
        const lks = looksOf(sec);
        for (let k = 0; k < Math.min(8, lks.length * 2); k++) {
          const lk = lks[k % lks.length]; let m;
          const metal = new THREE.MeshStandardMaterial({ color: { gold: '#e9c46a', white: '#e4e6e8', silver: '#cfd3d6', rose: '#e3a58c', black: '#1b1b1d', steel: '#c3c7cb' }[lk.metal || lk.watchMetal] || lk.frame || '#e9c46a', metalness: 0.9, roughness: 0.2 });
          if (sec.id === 'eyewear') { m = new THREE.Group(); for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 18), new THREE.MeshStandardMaterial({ color: lk.frame || '#111', roughness: 0.3 })); l.position.x = sx * 0.06; m.add(l); } m.rotation.x = -1.2; }
          else if (sec.id === 'watches') { m = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 8, 20), metal); m.rotation.x = -1.3; }
          else m = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 24), metal);
          m.position.set(x - 1.75 + k * 0.5, 1.02, z); m.rotation.y = 0; if (sec.id === 'jewelry') m.rotation.x = -Math.PI / 2; this.root.add(m);
        }
        const sp = new THREE.SpotLight(0xffffff, 8, 4, 0.6, 0.6); sp.position.set(x, 3.6, z); sp.target.position.set(x, 1, z); this.root.add(sp, sp.target);
        this.colliders.push({ x0: x - 2.2, x1: x + 2.2, z0: z - 0.55, z1: z + 0.55 });
        add(sec, x, z + 1.4);
      } else if (sec.id === 'hats') { // hat table
        this.box(3.6, 0.85, 1.2, M.darkwood, x, 0, z);
        looksOf(sec).slice(0, 8).forEach((lk, k) => { const c = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: lk.capColor || '#333', roughness: 0.8 })); c.position.set(x - 1.4 + (k % 4) * 0.93, 0.86, z - 0.28 + Math.floor(k / 4) * 0.56); this.root.add(c); });
        this.colliders.push({ x0: x - 1.8, x1: x + 1.8, z0: z - 0.6, z1: z + 0.6 });
        add(sec, x, z + 1.4);
      } else { // garment rail in the real colourways
        const cols = looksOf(sec).flatMap((l) => [l.top, l.bottom].filter(Boolean));
        this.box(4.8, 0.05, 0.05, M.steel, x, 1.7, z, false);
        for (const px of [-2.35, 2.35]) this.box(0.05, 1.7, 0.05, M.steel, x + px, 0, z, false);
        for (let k = 0; k < 15; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.55), new THREE.MeshStandardMaterial({ color: cols[k % Math.max(1, cols.length)] || '#888', roughness: 0.95 })); c.position.set(x - 2.15 + k * 0.3, 1.2, z); c.castShadow = true; this.root.add(c); }
        this.colliders.push({ x0: x - 2.4, x1: x + 2.4, z0: z - 0.4, z1: z + 0.4 });
        add(sec, x, z + 1.3);
      }
      this.hangSign(sec.name.toUpperCase(), x, z, signCol);
    });
    // mannequins wearing the brand's looks near the entrance
    const full = secs.flatMap((s) => s.items).filter((i) => i.fx.look && (i.fx.look.top || i.fx.look.bottom));
    const acc = secs.flatMap((s) => s.items).filter((i) => i.fx.look && (i.fx.look.glasses || i.fx.look.chain));
    [[-10, 3.6, 0.6], [10, 1.6, -0.8], [-6.4, 5.4, 0.3]].forEach(([x, z, ry], k) => { const i = full[k % Math.max(1, full.length)]; const a = acc[k % Math.max(1, acc.length)]; const lk = { ...(i ? i.fx.look : { top: '#f2f0ea', bottom: '#14284b' }), ...(a ? a.fx.look : {}) }; if (i || a) this.mannequin(x, z, ry, lk, k === 1 ? 'f' : 'm'); });
    // cash wrap
    this.box(3.6, 1.05, 1, M.darkwood, 6, 0, 4.4); this.box(3.7, 0.04, 1.1, M.accent, 6, 1.05, 4.4, false); this.person(6, 3.5, 0, b.color);
    pts.push({ id: 'checkout', label: 'Pay at the register', pos: new THREE.Vector3(6, 0, 5.8), r: 1.8 });
    this.plant(-W / 2 + 1.2, D / 2 - 1.5); this.plant(W / 2 - 1.2, D / 2 - 1.5);
    if (ctx.inMall) this.points.forEach((p) => { if (p.id === 'exit') p.label = 'Back to the mall'; });
    this.points.push(...pts);
    function add(sec, x, z) { pts.push({ id: 'shop:' + sec.id, label: `Shop ${sec.name}`, pos: new THREE.Vector3(x, 0, z), r: 1.9 }); }
  }
  // NorthPark Center / Galleria Dallas: two-level concourse lined with brand storefronts
  buildMall(ctx) {
    const M = this.mats, mall = MALLS[ctx.mall] || MALLS.northpark;
    const brands = BRANDS.filter((b) => b.mall === mall.id);
    const per = Math.ceil(brands.length / 2), SW = 8.5;
    const W = per * SW + 14, D = 26, H = 10;
    const terrazzo = new THREE.MeshStandardMaterial({ map: T.makeMarble(), color: 0xf4f1ea, roughness: 0.08, metalness: 0.05 });
    this.room(W, D, H, terrazzo, M.wall, { windows: false });
    this.scene.background = new THREE.Color(0xdfe6ee);
    this.root.add(new THREE.HemisphereLight(0xffffff, 0xb8ae9e, 1.1));
    // skylight down the middle
    const sky = new THREE.Mesh(new THREE.BoxGeometry(W - 6, 0.05, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe9f3ff, emissiveIntensity: 1.6 })); sky.position.set(0, H - 0.05, 0); this.root.add(sky);
    for (let x = -W / 2 + 4; x < W / 2 - 3; x += 3) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.25, 6.2), M.steel); rib.position.set(x, H - 0.2, 0); this.root.add(rib); }
    for (let x = -W / 2 + 6; x < W / 2 - 4; x += 10) { const pl = new THREE.PointLight(0xfff8ee, 40, 26, 1.3); pl.position.set(x, H - 1.5, 0); this.root.add(pl); }
    // mezzanine level with glass rail on both sides
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xdfefff, transparent: true, opacity: 0.25, roughness: 0.05 });
    for (const sz of [-1, 1]) {
      const z = sz * (D / 2 - 2.6);
      this.box(W - 0.2, 0.45, 5, M.wall, 0, 4.8, sz * (D / 2 - 2.5), false);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 1.05, 0.04), glass); rail.position.set(0, 5.25 + 0.52, z - sz * 2.5); this.root.add(rail);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.06, 0.1), M.steel); cap.position.set(0, 6.3, z - sz * 2.5); this.root.add(cap);
      // upper-level shop glow
      for (let i = 0; i < per; i++) { const x = -W / 2 + 7 + SW / 2 + i * SW; const up = new THREE.Mesh(new THREE.PlaneGeometry(SW - 1.4, 3), new THREE.MeshStandardMaterial({ color: 0x223040, emissive: 0xffe6c4, emissiveIntensity: 0.55 })); up.position.set(x, 6.9, sz * (D / 2 - 0.05)); up.rotation.y = sz > 0 ? Math.PI : 0; this.root.add(up); }
    }
    this.label(mall.name.toUpperCase(), mall.sub, -W / 2 + 0.08, 7.6, 0, 9, Math.PI / 2, '#e8c46a');
    // storefronts
    brands.forEach((b, i) => {
      const sz = i < per ? -1 : 1, k = i < per ? i : i - per;
      let x = -W / 2 + 7 + SW / 2 + k * SW;
      if (sz > 0 && Math.abs(x) < 3) x += x >= 0 ? 3 : -3; // keep the entrance clear
      const wz = sz * (D / 2), ry = sz > 0 ? Math.PI : 0, f = -sz; // f = towards concourse
      const face = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.5, metalness: 0.1 });
      this.box(SW - 0.6, 4.2, 0.3, face, x, 0, wz + f * 0.16, false, 0).scale.set(1, 1, 1);
      // glass window and doorway (dark interior glimpse with warm light)
      const win = new THREE.Mesh(new THREE.PlaneGeometry(SW - 1.4, 3.1), new THREE.MeshStandardMaterial({ color: 0x1a2430, emissive: 0xffe3bd, emissiveIntensity: 0.35, roughness: 0.05, metalness: 0.6 }));
      win.position.set(x, 1.6, wz + f * 0.33); win.rotation.y = ry; this.root.add(win);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.8), new THREE.MeshStandardMaterial({ color: 0x0c0f14, emissive: 0xfff1d8, emissiveIntensity: 0.6 }));
      door.position.set(x, 1.4, wz + f * 0.34); door.rotation.y = ry; this.root.add(door);
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(SW - 1.2, (SW - 1.2) * 0.1875), new THREE.MeshStandardMaterial({ map: T.makeSignBoard(b.name.toUpperCase(), b.color, b.ink, b.id), emissive: 0xffffff, emissiveIntensity: 0.5 }));
      sg.material.emissiveMap = sg.material.map; sg.position.set(x, 3.65, wz + f * 0.35); sg.rotation.y = ry; this.root.add(sg);
      // window display: folded garments in the brand's colourways
      const cols = b.items.flatMap((it) => [it.fx.look?.top, it.fx.look?.shoes].filter(Boolean));
      for (let j = 0; j < 6; j++) { if (Math.abs(j - 2.5) < 1) continue; const g = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5 + (j % 2) * 0.4, 0.3), new THREE.MeshStandardMaterial({ color: cols[j % cols.length] || '#888', roughness: 0.9 })); g.position.set(x - 2.6 + j * 1.05, 0.25 + (j % 2) * 0.2, wz + f * 0.7); this.root.add(g); }
      this.colliders.push({ x0: x - SW / 2, x1: x + SW / 2, z0: sz < 0 ? wz : wz - 0.9, z1: sz < 0 ? wz + 0.9 : wz });
      this.points.push({ id: 'brand:' + b.id, label: `Enter ${b.name}`, pos: new THREE.Vector3(x, 0, wz + f * 1.9), r: 1.7 });
    });
    // fountain, planters, benches
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.7, 0.55, 40), M.marble); basin.position.set(0, 0.27, 0); this.root.add(basin);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.05, 40), new THREE.MeshPhysicalMaterial({ color: 0x4a8fb0, roughness: 0.05, transmission: 0.3, metalness: 0.1 })); water.position.set(0, 0.5, 0); this.root.add(water);
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.25, 2.2, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, emissive: 0xcfe8ff, emissiveIntensity: 0.4 })); jet.position.set(0, 1.6, 0); this.root.add(jet);
    this.colliders.push({ x0: -2.7, x1: 2.7, z0: -2.7, z1: 2.7 });
    for (const x of [-W / 2 + 6, -12, 12, W / 2 - 6]) { if (Math.abs(x) > W / 2 - 3) continue; this.plant(x, -4.8, 1.6); this.plant(x, 4.8, 1.6); this.box(2.4, 0.45, 0.6, M.darkwood, x + 3, 0, -4.8); this.box(2.4, 0.45, 0.6, M.darkwood, x + 3, 0, 4.8); }
    for (let i = 0; i < 6; i++) this.person(-W / 2 + 6 + Math.random() * (W - 12), -3.5 + Math.random() * 7, Math.random() * 6);
  }
  // Bitmoji-style avatar studio used by the opening character creator
  buildStudio() {
    const c = document.createElement('canvas'); c.width = 16; c.height = 512; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#8fd3e8'); g.addColorStop(0.55, '#c9b8f0'); g.addColorStop(1, '#f6c9d9');
    x.fillStyle = g; x.fillRect(0, 0, 16, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.scene.background = t;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.4, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.005; disc.receiveShadow = true; this.root.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.48, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; this.root.add(ring);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 32), new THREE.ShadowMaterial({ opacity: 0.18 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.root.add(floor);
    this.root.add(new THREE.HemisphereLight(0xfff8f2, 0xb7a6d8, 1.5));
    const key = new THREE.DirectionalLight(0xfff3e6, 2.2); key.position.set(2.5, 5, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 20 }); key.shadow.bias = -0.0004; this.root.add(key);
    const rim = new THREE.DirectionalLight(0xd9ecff, 1.4); rim.position.set(-3, 3, -4); this.root.add(rim);
    const fill = new THREE.PointLight(0xffe2ef, 6, 10); fill.position.set(-2, 1.5, 2.5); this.root.add(fill);
    this.bounds = { x0: -1, x1: 1, z0: -1, z1: 1 }; this.h = 50;
    this.spawn = new THREE.Vector3(0, 0, 0);
  }

  // world-like interface for player
  resolve(x, z, r) {
    const b = this.bounds;
    let hit = false, nx = 0, nz = 0;
    if (x < b.x0 + r) { x = b.x0 + r; hit = true; nx = 1; }
    if (x > b.x1 - r) { x = b.x1 - r; hit = true; nx = -1; }
    if (z < b.z0 + r) { z = b.z0 + r; hit = true; nz = 1; }
    if (z > b.z1 - r) { z = b.z1 - r; hit = true; nz = -1; }
    for (const c of this.colliders) {
      const px = Math.max(c.x0, Math.min(x, c.x1)), pz = Math.max(c.z0, Math.min(z, c.z1));
      const dx = x - px, dz = z - pz, d2 = dx * dx + dz * dz;
      if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2); x = px + dx / d * r; z = pz + dz / d * r; hit = true; nx = dx / d; nz = dz / d; }
    }
    return { x, z, hit, nx, nz };
  }
  groundY() { return 0; }
  cameraBlocked(p) { const b = this.bounds; return p.x < b.x0 - 0.2 || p.x > b.x1 + 0.2 || p.z < b.z0 - 0.2 || p.z > b.z1 + 0.2 || p.y > this.h - 0.3; }

  update(dt) {
    for (const s of this.spinners) s.rotation.y += dt * 0.35;
    for (const n of this.npcs) {
      if (n.h) { n.next -= dt; if (n.next <= 0) { n.h.talk(Math.random() < 0.75 ? 'agree' : 'headShake', 2 + Math.random() * 1.5); n.next = 5 + Math.random() * 8; } n.h.update(dt, 0); continue; }
      n.ph += dt; n.p.userData.torso.position.y = 1.0 + Math.sin(n.ph * 1.6) * 0.008; n.p.userData.head.rotation.y = Math.sin(n.ph * 0.5) * 0.4;
    }
  }
}
