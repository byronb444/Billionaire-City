// AI traffic on the road grid with lanes, signals, turning and following distance.
import * as THREE from 'three';
import { N, P, CURB } from './world.js';
import { Fleet } from './vehicles.js';
import { VEHICLES } from './data.js';

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // 0 +x, 1 +z, 2 -x, 3 -z
const OFF = 11.6; // distance from intersection center to segment end (stop line)
const SEG = P - OFF * 2;
const LANES = [1.75, 5.25];
const COLORS = ['#f2f2f2', '#0d0d0f', '#a8b0b8', '#14284b', '#7b0f1a', '#3b4a5a', '#c9b27a', '#1f7ac2', '#2f3e2f', '#d6d1c4', '#5a1a1a', '#e3c11d'];

const right = (d) => [-DIRS[d][1], DIRS[d][0]];

export class Traffic {
  constructor(scene, count) {
    this.specIds = ['corolla14', 'camry22', 'civic19', 'f15023', 'escalade25', 'wrangler18', 'models25', 'mustang25'];
    this.specs = this.specIds.map((id) => VEHICLES.find((v) => v.id === id));
    this.fleet = new Fleet(scene, this.specs, Math.ceil(count / 2) + 2);
    this.cars = [];
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.one = new THREE.Vector3(1, 1, 1);
    const used = new Set();
    for (let k = 0; k < count; k++) {
      let i, j, d, l, key;
      let guard = 0;
      do {
        i = Math.floor(Math.random() * (N + 1)); j = Math.floor(Math.random() * (N + 1));
        d = Math.floor(Math.random() * 4); l = Math.floor(Math.random() * 2);
        key = `${i},${j},${d},${l}`;
      } while ((!this.valid(i, j, d) || used.has(key)) && guard++ < 200);
      used.add(key);
      const mi = k % this.specs.length;
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      const slot = this.fleet.add(mi, color);
      const car = { slot, color, spec: this.specs[mi], i, j, d, l, s: Math.random() * SEG * 0.8, speed: 8, target: 10 + Math.random() * 4, x: 0, z: 0, yaw: 0, turn: null, blockedT: 0, honk: 0 };
      this.cars.push(car);
    }
    this.phase = 0; this.phaseT = 0;
  }
  valid(i, j, d) { const ni = i + DIRS[d][0], nj = j + DIRS[d][1]; return ni >= 0 && nj >= 0 && ni <= N && nj <= N; }
  segKey(c) { return `${c.i},${c.j},${c.d},${c.l}`; }

  signalPhase(dt) {
    this.phaseT += dt;
    const dur = [11, 2.5, 11, 2.5][this.phase];
    if (this.phaseT > dur) { this.phaseT = 0; this.phase = (this.phase + 1) % 4; }
    return this.phase;
  }
  green(d) {
    const ns = d === 1 || d === 3;
    return ns ? this.phase === 0 : this.phase === 2;
  }
  yellow(d) { const ns = d === 1 || d === 3; return ns ? this.phase === 1 : this.phase === 3; }

  pointOnSeg(c, s) {
    const [dx, dz] = DIRS[c.d], [rx, rz] = right(c.d);
    const o = LANES[c.l];
    return [c.i * P + dx * (OFF + s) + rx * o, c.j * P + dz * (OFF + s) + rz * o];
  }

  update(dt, threats, world) {
    this.signalPhase(dt);
    // index cars per segment
    const segs = new Map();
    const live = this.cars.filter((c) => !c.gone);
    for (const c of this.cars) if (c.gone) { c.x = c.z = 1e5; this.m.makeScale(0, 0, 0); this.fleet.set(c.slot, this.m); }
    for (const c of live) { const k = this.segKey(c); if (!segs.has(k)) segs.set(k, []); segs.get(k).push(c); }
    for (const c of live) {
      // leader distance
      let gap = Infinity;
      const list = segs.get(this.segKey(c));
      for (const o of list) if (o !== c && o.s > c.s) gap = Math.min(gap, o.s - c.s);
      // look into next segment if near end
      let target = c.target;
      const toEnd = SEG - c.s;
      if (toEnd < 30 && c.s >= 0) {
        if (!this.green(c.d) && !(this.yellow(c.d) && toEnd < 4)) {
          gap = Math.min(gap, toEnd + 5.0);
        }
      }
      // threats (player, player car)
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      for (const th of threats) {
        const dx = th.x - c.x, dz = th.z - c.z;
        const ahead = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
        if (ahead > 0 && ahead < 14 && lat < (th.car ? 2.6 : 1.8)) { gap = Math.min(gap, ahead + 2); if (ahead < 9) c.honk += dt; }
      }
      const desired = gap < 7.5 ? 0 : gap < 18 ? Math.min(target, (gap - 7.5) * 1.1) : target;
      const acc = desired > c.speed ? 3.2 : -9;
      c.speed = Math.max(0, Math.min(desired + 0.01, c.speed + acc * dt));
      if (c.speed < 0.05 && desired < 0.05) c.blockedT += dt; else c.blockedT = 0;
      c.s += c.speed * dt;
      if (c.s >= SEG) {
        // choose next direction at intersection
        const ni = c.i + DIRS[c.d][0], nj = c.j + DIRS[c.d][1];
        const opts = [];
        for (const nd of [c.d, (c.d + 1) % 4, (c.d + 3) % 4]) if (this.valid(ni, nj, nd)) opts.push(nd);
        let nd = opts.includes(c.d) && Math.random() < 0.55 ? c.d : opts[Math.floor(Math.random() * opts.length)];
        const A = this.pointOnSeg(c, SEG);
        const nc = { i: ni, j: nj, d: nd, l: c.l };
        const Bp = this.pointOnSeg(nc, 0);
        let len, C;
        if (nd === c.d) { len = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); C = [(A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2]; }
        else {
          const [dx, dz] = DIRS[c.d];
          const t = (Bp[0] - A[0]) * dx + (Bp[1] - A[1]) * dz;
          C = [A[0] + dx * t, A[1] + dz * t];
          len = (Math.hypot(C[0] - A[0], C[1] - A[1]) + Math.hypot(Bp[0] - C[0], Bp[1] - C[1])) * 0.82;
        }
        c.turn = { A, B: Bp, C, len };
        c.i = ni; c.j = nj; c.d = nd;
        c.s = c.s - SEG - len;
      }
      // position
      let x, z, yaw;
      if (c.s < 0 && c.turn) {
        const t = Math.min(1, Math.max(0, 1 + c.s / c.turn.len));
        const { A, B, C } = c.turn, u = 1 - t;
        x = u * u * A[0] + 2 * u * t * C[0] + t * t * B[0];
        z = u * u * A[1] + 2 * u * t * C[1] + t * t * B[1];
        const tx = 2 * u * (C[0] - A[0]) + 2 * t * (B[0] - C[0]);
        const tz = 2 * u * (C[1] - A[1]) + 2 * t * (B[1] - C[1]);
        yaw = Math.atan2(tx, tz);
      } else {
        [x, z] = this.pointOnSeg(c, c.s);
        yaw = Math.atan2(DIRS[c.d][0], DIRS[c.d][1]);
      }
      c.x = x; c.z = z; c.yaw = yaw;
      this.m.compose(this.v.set(x, 0, z), this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), this.one);
      this.fleet.set(c.slot, this.m);
    }
    this.fleet.commit();
  }

  // honk events consumed by audio
  takeHonk() {
    for (const c of this.cars) if (c.honk > 1.2) { c.honk = -4; return c; }
    return null;
  }
}
