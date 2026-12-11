// Player character + instanced pedestrian crowd.
import * as THREE from 'three';

const SKIN = ['#f1c7a5', '#e0ac85', '#c68863', '#9c6644', '#6f4429', '#4a2c1a'];
const HAIR = ['#1c1410', '#3b2414', '#6b4423', '#b98b4e', '#d9c08f', '#2a2a2a', '#8a8a8a'];
const SHIRTS = ['#1f3a5f', '#8b1e2d', '#2f5d3a', '#e8e3d9', '#2b2b2b', '#c27c2c', '#5b3a87', '#3c7a9a', '#d4d0c4', '#7a1f4a', '#4b5563'];
const PANTS = ['#1f2937', '#26364d', '#3b3226', '#111111', '#5b5f66', '#6b5a43'];

export function buildPerson(opts = {}) {
  const skin = new THREE.MeshStandardMaterial({ color: opts.skin || '#e0ac85', roughness: 0.65 });
  const jacket = new THREE.MeshStandardMaterial({ color: opts.jacket || '#1b2433', roughness: 0.7 });
  const shirt = new THREE.MeshStandardMaterial({ color: opts.shirt || '#f2f2f2', roughness: 0.7 });
  const pants = new THREE.MeshStandardMaterial({ color: opts.pants || '#1b2433', roughness: 0.75 });
  const shoes = new THREE.MeshStandardMaterial({ color: '#130f0c', roughness: 0.35, metalness: 0.1 });
  const hair = new THREE.MeshStandardMaterial({ color: opts.hair || '#1c1410', roughness: 0.85 });
  const tie = new THREE.MeshStandardMaterial({ color: opts.tie || '#a0782c', roughness: 0.4, metalness: 0.2 });
  const g = new THREE.Group();
  const mesh = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; return o; };
  // hips
  const hips = mesh(new THREE.CapsuleGeometry(0.17, 0.14, 4, 10), pants, 0, 0.98, 0); hips.rotation.z = Math.PI / 2; hips.scale.set(1, 1.05, 0.8); g.add(hips);
  // torso
  const torso = new THREE.Group(); torso.position.y = 1.0; g.add(torso);
  const chest = mesh(new THREE.CapsuleGeometry(0.2, 0.36, 4, 12), jacket, 0, 0.3, 0); chest.scale.set(1.08, 1, 0.68); torso.add(chest);
  const shirtV = mesh(new THREE.BoxGeometry(0.14, 0.26, 0.02), shirt, 0, 0.46, 0.13); shirtV.rotation.x = -0.12; torso.add(shirtV);
  const tieM = mesh(new THREE.BoxGeometry(0.05, 0.26, 0.02), tie, 0, 0.42, 0.145); tieM.rotation.x = -0.12; torso.add(tieM);
  const neck = mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 10), skin, 0, 0.64, 0); torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.8; torso.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.115, 18, 14), skin, 0, 0, 0); skull.scale.set(0.92, 1.08, 1); head.add(skull);
  const hairM = mesh(new THREE.SphereGeometry(0.122, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.02, -0.01); hairM.scale.set(0.95, 1.05, 1.04); head.add(hairM);
  const eyeM = new THREE.MeshStandardMaterial({ color: '#1a1a1a' });
  for (const s of [-1, 1]) { head.add(mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeM, s * 0.04, 0.015, 0.105)); head.add(mesh(new THREE.SphereGeometry(0.025, 6, 6), skin, s * 0.108, 0, 0)); }
  head.add(mesh(new THREE.BoxGeometry(0.025, 0.04, 0.03), skin, 0, -0.02, 0.115));
  // arms
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.25, 0.52, 0); torso.add(sh);
    const up = mesh(new THREE.CapsuleGeometry(0.06, 0.24, 4, 8), jacket, 0, -0.16, 0); sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.31; sh.add(el);
    const fo = mesh(new THREE.CapsuleGeometry(0.052, 0.22, 4, 8), jacket, 0, -0.13, 0); el.add(fo);
    el.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), skin, 0, -0.29, 0));
    arms.push({ sh, el });
  }
  // legs
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.1, 0.95, 0); g.add(hip);
    hip.add(mesh(new THREE.CapsuleGeometry(0.08, 0.34, 4, 8), pants, 0, -0.22, 0));
    const knee = new THREE.Group(); knee.position.y = -0.45; hip.add(knee);
    knee.add(mesh(new THREE.CapsuleGeometry(0.07, 0.34, 4, 8), pants, 0, -0.21, 0));
    knee.add(mesh(new THREE.BoxGeometry(0.11, 0.08, 0.26), shoes, 0, -0.44, 0.05));
    legs.push({ hip, knee });
  }
  g.userData = { arms, legs, torso, head };
  return g;
}

export function animatePerson(p, phase, speed, dt, airborne = false) {
  const { arms, legs, torso } = p.userData;
  const amp = Math.min(1, speed / 6.5);
  const sw = Math.sin(phase) * (0.35 + amp * 0.5) * (speed > 0.2 ? 1 : 0);
  const k = 1 - Math.exp(-dt * 14);
  const lerp = (o, v) => o + (v - o) * k;
  if (airborne) {
    legs[0].hip.rotation.x = lerp(legs[0].hip.rotation.x, -0.6); legs[1].hip.rotation.x = lerp(legs[1].hip.rotation.x, 0.3);
    legs[0].knee.rotation.x = lerp(legs[0].knee.rotation.x, 0.9); legs[1].knee.rotation.x = lerp(legs[1].knee.rotation.x, 0.4);
    arms[0].sh.rotation.x = lerp(arms[0].sh.rotation.x, -1.2); arms[1].sh.rotation.x = lerp(arms[1].sh.rotation.x, -1.2);
    return;
  }
  legs[0].hip.rotation.x = lerp(legs[0].hip.rotation.x, sw);
  legs[1].hip.rotation.x = lerp(legs[1].hip.rotation.x, -sw);
  legs[0].knee.rotation.x = lerp(legs[0].knee.rotation.x, Math.max(0, -Math.sin(phase)) * amp * 1.1 + 0.05);
  legs[1].knee.rotation.x = lerp(legs[1].knee.rotation.x, Math.max(0, Math.sin(phase)) * amp * 1.1 + 0.05);
  arms[0].sh.rotation.x = lerp(arms[0].sh.rotation.x, -sw * 0.8);
  arms[1].sh.rotation.x = lerp(arms[1].sh.rotation.x, sw * 0.8);
  arms[0].el.rotation.x = lerp(arms[0].el.rotation.x, -0.25 - amp * 0.6);
  arms[1].el.rotation.x = lerp(arms[1].el.rotation.x, -0.25 - amp * 0.6);
  arms[0].sh.rotation.z = -0.06; arms[1].sh.rotation.z = 0.06;
  torso.rotation.x = lerp(torso.rotation.x, amp * 0.12);
  torso.position.y = 1.0 + Math.abs(Math.cos(phase)) * 0.035 * amp + (speed < 0.2 ? Math.sin(performance.now() * 0.002) * 0.006 : 0);
}

// ---------- Instanced crowd ----------
export class Crowd {
  constructor(scene, world, count) {
    this.world = world; this.scene = scene;
    this.pool = []; this.zero = new THREE.Matrix4().makeScale(0, 0, 0); this.frame = 0;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
    const mk = (geo, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; };
    const torsoG = new THREE.CapsuleGeometry(0.19, 0.38, 3, 8); torsoG.scale(1.05, 1, 0.66);
    const headG = new THREE.SphereGeometry(0.115, 12, 10);
    const hairG = new THREE.SphereGeometry(0.122, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const legG = new THREE.CapsuleGeometry(0.075, 0.72, 3, 6); legG.translate(0, -0.43, 0);
    const armG = new THREE.CapsuleGeometry(0.055, 0.5, 3, 6); armG.translate(0, -0.3, 0);
    const shoeG = new THREE.BoxGeometry(0.11, 0.08, 0.25); shoeG.translate(0, -0.9, 0.05);
    this.torso = mk(torsoG, count); this.head = mk(headG, count); this.hair = mk(hairG, count);
    this.legs = mk(legG, count * 2); this.arms = mk(armG, count * 2); this.shoes = mk(shoeG, count * 2);
    this.peds = [];
    const c = new THREE.Color();
    const r = (a) => a[Math.floor(Math.random() * a.length)];
    for (let i = 0; i < count; i++) {
      const bi = Math.floor(Math.random() * 6), bj = Math.floor(Math.random() * 6);
      const ped = { bi, bj, t: Math.random() * 4, dir: Math.random() < 0.5 ? 1 : -1, speed: 1.1 + Math.random() * 0.6, phase: Math.random() * 6, pause: 0, x: 0, z: 0, yaw: 0, knock: 0, lane: 2.2 + Math.random() * 0.9, height: 0.92 + Math.random() * 0.14 };
      this.peds.push(ped);
      const shirt = r(SHIRTS);
      this.torso.setColorAt(i, c.set(shirt));
      const skin = r(SKIN);
      this.head.setColorAt(i, c.set(skin));
      this.hair.setColorAt(i, c.set(r(HAIR)));
      const pc = r(PANTS);
      const armC = Math.random() < 0.3 ? skin : shirt;
      for (let k = 0; k < 2; k++) {
        this.legs.setColorAt(i * 2 + k, c.set(pc));
        this.arms.setColorAt(i * 2 + k, c.set(armC));
        this.shoes.setColorAt(i * 2 + k, c.set(Math.random() < 0.6 ? '#1a1410' : '#e5e5e5'));
      }
    }
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(1, 1, 1);
    this.local = new THREE.Matrix4();
  }

  // realistic skinned humans replace the instanced bodies of the nearest pedestrians
  addHuman(h) { h.root.visible = false; this.scene.add(h.root); this.pool.push({ h, ped: null }); }
  assignHumans(cam) {
    const R2 = 75 * 75;
    const near = this.peds.map((p, i) => [i, (p.x - cam.x) ** 2 + (p.z - cam.z) ** 2]).filter((a) => a[1] < R2).sort((a, b) => a[1] - b[1]).slice(0, this.pool.length);
    const want = new Set(near.map((a) => a[0]));
    for (const s of this.pool) if (s.ped !== null && !want.has(s.ped)) { this.peds[s.ped].slot = null; s.ped = null; s.h.root.visible = false; }
    for (const [i] of near) {
      const p = this.peds[i]; if (p.slot) continue;
      const s = this.pool.find((x) => x.ped === null); if (!s) break;
      s.ped = i; p.slot = s; s.h.root.visible = true;
      s.h.root.scale.setScalar(0.94 + (p.height - 0.92) * 0.6);
    }
  }

  // perimeter param t in [0,4): 4 edges of block sidewalk loop
  posOn(ped) {
    const { x0, z0, x1, z1 } = this.world.blockBounds(ped.bi, ped.bj);
    const o = ped.lane;
    const ax0 = x0 + o, ax1 = x1 - o, az0 = z0 + o, az1 = z1 - o;
    const t = ((ped.t % 4) + 4) % 4, e = Math.floor(t), f = t - e;
    if (e === 0) return [ax0 + (ax1 - ax0) * f, az0, ped.dir > 0 ? Math.PI / 2 : -Math.PI / 2];
    if (e === 1) return [ax1, az0 + (az1 - az0) * f, ped.dir > 0 ? 0 : Math.PI];
    if (e === 2) return [ax1 - (ax1 - ax0) * f, az1, ped.dir > 0 ? -Math.PI / 2 : Math.PI / 2];
    return [ax0, az1 - (az1 - az0) * f, ped.dir > 0 ? Math.PI : 0];
  }

  update(dt, threats, cam) {
    const { m, q, e, v, s } = this;
    this.frame++;
    if (this.pool.length && cam && this.frame % 10 === 1) this.assignHumans(cam);
    const edgeLen = 66 - 4.4;
    this.peds.forEach((p, i) => {
      if (p.knock > 0) {
        p.knock -= dt;
      } else {
        // avoid threats (player/cars) directly ahead
        let blocked = false;
        for (const th of threats) {
          const dx = th.x - p.x, dz = th.z - p.z, d2 = dx * dx + dz * dz;
          if (th.car && th.speed > 6 && d2 < 4.5) { p.knock = 3; blocked = true; if (th.player) this.onHit?.(p); break; }
          if (d2 < 2.2) { const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); if (dx * fx + dz * fz > 0) blocked = true; }
        }
        if (p.pause > 0) p.pause -= dt;
        else if (!blocked) {
          p.t += (p.dir * p.speed * dt) / edgeLen;
          p.phase += dt * p.speed * 5.2;
          if (Math.random() < dt * 0.02) p.pause = 2 + Math.random() * 4;
        }
      }
      const [x, z, yaw] = this.posOn(p);
      p.x = x; p.z = z;
      // smooth turns at block corners instead of snapping
      p.yaw = p.yaw === undefined || !p.init ? yaw : p.yaw + Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)) * (1 - Math.exp(-dt * 6));
      p.init = true;
      const moving = p.pause <= 0 && p.knock <= 0;
      if (p.slot) {
        const h = p.slot.h, r = h.root;
        r.position.set(x, 0.2, z);
        r.rotation.set(0, 0, 0); r.rotation.order = 'YXZ'; r.rotation.y = p.yaw;
        if (p.knock > 0) r.rotation.x = -Math.PI / 2 * Math.min(1, (3 - p.knock) * 4);
        const far = cam && (x - cam.x) ** 2 + (z - cam.z) ** 2 > 35 * 35;
        if (!far || (this.frame + i) % 2 === 0) h.update(far ? dt * 2 : dt, moving ? p.speed : 0);
        for (const [mesh, idx] of [[this.torso, i], [this.head, i], [this.hair, i], [this.legs, i * 2], [this.legs, i * 2 + 1], [this.arms, i * 2], [this.arms, i * 2 + 1], [this.shoes, i * 2], [this.shoes, i * 2 + 1]]) mesh.setMatrixAt(idx, this.zero);
        return;
      }
      const sw = moving ? Math.sin(p.phase) * 0.5 : 0;
      const base = new THREE.Matrix4().compose(v.set(x, 0.2, z), q.setFromEuler(e.set(p.knock > 0 ? -Math.PI / 2 * Math.min(1, (3 - p.knock) * 4) : 0, p.yaw, 0, 'YXZ')), s.set(p.height, p.height, p.height));
      const set = (mesh, idx, lx, ly, lz, rx = 0) => {
        this.local.compose(v.set(lx, ly, lz), q.setFromEuler(e.set(rx, 0, 0)), s.set(1, 1, 1));
        m.multiplyMatrices(base, this.local);
        mesh.setMatrixAt(idx, m);
      };
      const bob = moving ? Math.abs(Math.cos(p.phase)) * 0.03 : 0;
      set(this.torso, i, 0, 1.3 + bob, 0);
      set(this.head, i, 0, 1.73 + bob, 0);
      set(this.hair, i, 0, 1.75 + bob, -0.01);
      for (let k = 0; k < 2; k++) {
        const sd = k ? 1 : -1, a = sd * sw;
        set(this.legs, i * 2 + k, sd * 0.1, 0.96, 0, a);
        set(this.shoes, i * 2 + k, sd * 0.1, 0.96, 0, a);
        set(this.arms, i * 2 + k, sd * 0.25, 1.52 + bob, 0, -a * 0.8);
      }
    });
    for (const x of [this.torso, this.head, this.hair, this.legs, this.arms, this.shoes]) x.instanceMatrix.needsUpdate = true;
  }
}

export const PALETTE = { SKIN, HAIR, SHIRTS, PANTS };
