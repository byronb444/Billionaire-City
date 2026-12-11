// Player on foot + arcade driving physics + third-person camera.
import * as THREE from 'three';
import { buildPerson, animatePerson } from './characters.js';
import { buildCar, vehicleMaterials } from './vehicles.js';
import { vehicleById, carStats } from './data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Player {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.model = buildPerson({ jacket: '#1b2433', pants: '#1b2433', shirt: '#f4f4f4', tie: '#b08a3a', skin: '#d9a47e', hair: '#2a1a10' });
    scene.add(this.model);
    this.pos = new THREE.Vector3(240, 0.2, 247);
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.vy = 0; this.grounded = true; this.phase = 0;
    this.mode = 'foot';
    this.car = null;
    this.camYaw = Math.PI; this.camPitch = 0.22; this.camDist = 4.3; this.zoom = 1;
    this.camPos = new THREE.Vector3();
    this.shake = 0;
    this.speedKmh = 0;
  }

  // swap the procedural body for a realistic skinned human (keeps transform/visibility)
  setHuman(h) {
    const old = this.model, parent = old.parent;
    const g = new THREE.Group(); g.add(h.root);
    g.position.copy(old.position); g.rotation.copy(old.rotation); g.visible = old.visible;
    old.removeFromParent(); if (this.human) this.human.dispose();
    this.model = g; this.human = h;
    if (parent) parent.add(g);
  }

  setScene(scene) { scene.add(this.model); if (this.car) scene.add(this.car.root); this.scene = scene; }

  // ---------- Vehicle ----------
  spawnCar(owned, x, z, yaw) {
    if (this.car) { this.car.root.removeFromParent(); }
    const spec = vehicleById(owned.id);
    const root = buildCar(spec, owned);
    // per-car light materials so braking/headlights don't affect traffic
    const M = vehicleMaterials();
    const tail = M.tail.clone(), head = M.head.clone();
    root.traverse((o) => { if (o.isMesh) { if (o.material === M.tail) o.material = tail; if (o.material === M.head) o.material = head; } });
    const beam = new THREE.SpotLight(0xfff1d6, 0, 60, 0.55, 0.5, 1.2);
    beam.position.set(0, 0.8, spec.len / 2);
    beam.target.position.set(0, 0, spec.len / 2 + 20);
    root.add(beam, beam.target);
    root.position.set(x, 0, z); root.rotation.y = yaw;
    this.scene.add(root);
    const st = carStats(spec, owned);
    if (root.userData.headColor) { head.color.set(root.userData.headColor); head.emissive.set(root.userData.headColor); beam.color.set(root.userData.headColor); }
    this.car = {
      owned, spec, root, tail, head, beam,
      pos: new THREE.Vector3(x, 0, z), yaw, vel: new THREE.Vector2(), speed: 0, steer: 0, wheelRot: 0,
      top: st.top, accel: st.accel, grip: st.grip, brakeK: st.brake, ev: /^ev/.test(owned.engine || '') || spec.model3d === 'ev', loud: owned.exhaust === 'straight' ? 1.6 : owned.exhaust === 'titanium' || owned.exhaust === 'catback' ? 1.25 : 1,
      roll: 0, pitch: 0, rpm: 0,
    };
    return this.car;
  }
  removeCar() { if (this.car) { this.car.root.removeFromParent(); this.car = null; } if (this.mode === 'drive') this.exitCar(null, true); }

  enterCar() {
    if (!this.car) return false;
    this.mode = 'drive';
    this.model.visible = false;
    this.camDist = 5.8 + this.car.spec.len * 0.5;
    return true;
  }
  exitCar(world, force = false) {
    if (!this.car && !force) return;
    this.mode = 'foot';
    this.model.visible = true;
    if (this.car) {
      const c = this.car;
      const side = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); // car's left
      this.pos.copy(c.pos).addScaledVector(side, c.spec.wid / 2 + 0.8);
      if (world) { const r = world.resolve(this.pos.x, this.pos.z, 0.4); this.pos.x = r.x; this.pos.z = r.z; }
      this.yaw = c.yaw;
      c.speed = 0; c.vel.set(0, 0);
    }
    this.camDist = 4.3;
  }
  nearCar(d = 3.6) { return this.car && this.mode === 'foot' && this.car.pos.distanceTo(new THREE.Vector3(this.pos.x, 0, this.pos.z)) < d + this.car.spec.len * 0.3; }

  // ---------- Update ----------
  update(dt, input, world, traffic, night, interior = false) {
    if (this.mode === 'drive' && this.car) this.updateDrive(dt, input, world, traffic, night);
    else this.updateFoot(dt, input, world);
    this.updateCamera(dt, input, world, interior);
  }

  updateFoot(dt, input, world) {
    const ax = input.axis();
    const run = input.down('shift') || (input.joy.active && Math.hypot(input.joy.x, input.joy.y) > 0.92);
    const max = run ? 6.8 * (this.runMult || 1) : (this.human ? 4.1 : 3.4) * Math.min(1, (this.runMult || 1) + 0.25);
    const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const rgt = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const wish = new THREE.Vector3().addScaledVector(fwd, ax.y).addScaledVector(rgt, ax.x);
    const mag = Math.min(1, wish.length());
    if (mag > 0.05) { wish.normalize(); this.yaw = wrap(this.yaw + wrap(Math.atan2(wish.x, wish.z) - this.yaw) * (1 - Math.exp(-12 * dt))); }
    const tv = wish.multiplyScalar(max * mag);
    this.vel.x = damp(this.vel.x, tv.x, 10, dt); this.vel.z = damp(this.vel.z, tv.z, 10, dt);
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const r = world.resolve(this.pos.x, this.pos.z, 0.38);
    this.pos.x = r.x; this.pos.z = r.z;
    const gy = world.groundY(this.pos.x, this.pos.z);
    if (this.grounded && (input.hit(' ') || input.hit('jump'))) { this.vy = 5.2; this.grounded = false; }
    this.vy -= 16 * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y <= gy) { this.pos.y = this.grounded ? damp(this.pos.y, gy, 25, dt) : gy; if (!this.grounded && this.vy < 0) this.grounded = true; this.vy = 0; if (this.pos.y < gy) this.pos.y = gy; }
    else if (this.pos.y - gy > 0.3) this.grounded = false;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.phase += sp * dt * 2.1;
    if (this.human) this.human.update(dt, sp, !this.grounded);
    else animatePerson(this.model, this.phase, sp, dt, !this.grounded);
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.yaw;
    this.speedKmh = 0;
  }

  updateDrive(dt, input, world, traffic, night) {
    const c = this.car;
    const ax = input.axis();
    const throttle = ax.y, steerIn = -ax.x;
    const hand = input.down(' ') || input.down('brake');
    const f = new THREE.Vector2(Math.sin(c.yaw), Math.cos(c.yaw));
    let vF = c.vel.dot(f);
    const lat = c.vel.clone().addScaledVector(f, -vF);

    // --- Engine, brakes, reverse (more progressive power curve) ---
    const speedRatio = Math.abs(vF) / Math.max(1, c.top);
    const power = Math.max(0.12, 1 - Math.pow(speedRatio, 1.65)); // stronger low-end pull
    if (throttle > 0) {
      if (vF < -0.8) vF += 28 * throttle * dt; // reverse → forward transition
      else vF += c.accel * throttle * power * dt;
    } else if (throttle < 0) {
      if (vF > 0.6) vF += 26 * (c.brakeK || 1) * throttle * dt; // stronger braking
      else vF = Math.max(-12.5, vF + 8.5 * throttle * dt); // reverse
    } else {
      // coast / rolling resistance (higher at speed)
      vF = damp(vF, 0, 0.38 + speedRatio * 0.55, dt);
    }
    // aero + drivetrain drag
    vF -= vF * (0.008 + 0.018 * speedRatio) * Math.abs(vF) * dt;
    if (hand) vF = damp(vF, 0, 1.85, dt);

    // --- Steering (speed-sensitive, tighter low-speed, less twitchy high-speed) ---
    const maxSteer = 0.68 / (1 + Math.abs(vF) / 18);
    const steerSpeed = 11 + (1 - speedRatio) * 4;
    c.steer = damp(c.steer, steerIn * maxSteer, steerSpeed, dt);
    const wb = c.spec.len * 0.58;
    const yawRate = (vF / wb) * Math.tan(c.steer);
    c.yaw += yawRate * dt;

    // --- Lateral grip (more realistic falloff + handbrake slip) ---
    const baseGrip = hand ? 1.05 : (8.2 + c.grip * 2.4);
    // reduce grip at high lateral load for natural drift entry
    const latLoad = lat.length();
    const gripMul = hand ? 0.55 : Math.max(0.35, 1 - latLoad / 28);
    const grip = baseGrip * gripMul;
    lat.multiplyScalar(Math.exp(-grip * dt));

    const nf = new THREE.Vector2(Math.sin(c.yaw), Math.cos(c.yaw));
    c.vel.copy(nf.multiplyScalar(vF)).add(lat);
    c.pos.x += c.vel.x * dt;
    c.pos.z += c.vel.y * dt;

    // --- Collisions: two circles + better response ---
    const half = c.spec.len * 0.32, rad = c.spec.wid * 0.48;
    let hit = false;
    for (const s of [1, -1]) {
      const px = c.pos.x + Math.sin(c.yaw) * half * s;
      const pz = c.pos.z + Math.cos(c.yaw) * half * s;
      const r = world.resolve(px, pz, rad);
      if (r.hit) {
        c.pos.x += r.x - px;
        c.pos.z += r.z - pz;
        hit = true;
        const vn = c.vel.x * r.nx + c.vel.y * r.nz;
        if (vn < 0) {
          // absorb more energy on impact, keep some slide
          c.vel.x -= vn * r.nx * 1.45;
          c.vel.y -= vn * r.nz * 1.45;
        }
      }
    }

    // traffic collisions (stronger separation + speed kill)
    if (traffic) for (const o of traffic.cars) {
      if (o.gone) continue;
      const dx = c.pos.x - o.x, dz = c.pos.z - o.z;
      const d = Math.hypot(dx, dz), min = 2.55;
      if (d < min && d > 0.01) {
        const nx = dx / d, nz = dz / d;
        c.pos.x += nx * (min - d) * 1.05;
        c.pos.z += nz * (min - d) * 1.05;
        const vn = c.vel.x * nx + c.vel.y * nz;
        if (vn < 0) {
          c.vel.x -= vn * nx * 1.55;
          c.vel.y -= vn * nz * 1.55;
        }
        o.speed = 0;
        hit = true;
      }
    }

    if (hit) {
      const sp = c.vel.length();
      if (sp > 5.5) {
        this.shake = Math.min(1.15, sp / 22);
        this.onCrash?.(sp);
      }
      c.vel.multiplyScalar(0.78);
    }

    vF = c.vel.dot(new THREE.Vector2(Math.sin(c.yaw), Math.cos(c.yaw)));
    c.speed = vF;

    // --- Body motion (stronger weight transfer) ---
    const latAcc = yawRate * vF;
    c.roll = damp(c.roll, clamp(-latAcc * 0.0075, -0.085, 0.085), 7, dt);
    const pitchTarget = throttle > 0.15 ? -0.028 - speedRatio * 0.012
      : (throttle < -0.15 && vF > 1.5 ? 0.042 : 0);
    c.pitch = damp(c.pitch, clamp(pitchTarget, -0.06, 0.06), 6, dt);

    const body = c.root.children[0];
    if (body) {
      body.rotation.order = 'YXZ';
      body.rotation.z = c.pitch;
      body.rotation.x = c.roll;
    }

    // wheel spin + steer
    const wheelR = (c.root.userData.wheels && c.root.userData.wheels[0]) ? c.root.userData.wheels[0].r : 0.35;
    c.wheelRot += (vF / wheelR) * dt;
    if (c.root.userData.wheels) {
      for (const w of c.root.userData.wheels) {
        w.spin.rotation.z = -c.wheelRot;
        if (w.front) w.pivot.rotation.y = c.steer;
      }
    }

    // soft ground follow (less floaty)
    const gy = world.groundY(c.pos.x, c.pos.z);
    c.y = damp(c.y || 0, gy, 16, dt);
    c.root.position.set(c.pos.x, c.y, c.pos.z);
    c.root.rotation.y = c.yaw;

    // lights
    const braking = (throttle < 0 && vF > 0.5) || hand;
    c.tail.emissiveIntensity = braking ? 3.4 : 0.4 + night * 1.0;
    c.head.emissiveIntensity = 0.85 + night * 2.6;
    c.beam.intensity = night * 65;
    c.rpm = Math.abs(vF) / c.top;
    this.pos.set(c.pos.x, 0.2, c.pos.z);
    this.speedKmh = Math.abs(vF) * 3.6;
    this.drift = latLoad > 3.8 && Math.abs(vF) > 7.5;
  }

  updateCamera(dt, input, world, interior) {
    const lk = input.look;
    this.camYaw -= lk.dx * 0.0048;
    this.camPitch = clamp(this.camPitch + lk.dy * 0.0038, -0.12, 1.15);
    this.zoom = clamp(this.zoom + lk.zoom * 0.09, 0.48, 2.15);
    const now = performance.now() / 1000;

    // auto-align behind the car when not actively looking
    if (this.mode === 'drive' && this.car && now - input.lastLook > 1.15) {
      const behind = this.car.speed < -1.2 ? this.car.yaw : this.car.yaw + Math.PI;
      if (Math.abs(this.car.speed) > 0.8) {
        this.camYaw = this.camYaw + wrap(behind - this.camYaw) * (1 - Math.exp(-3.4 * dt));
      }
      this.camPitch = damp(this.camPitch, 0.18, 2.4, dt);
    }

    const dist = (interior ? Math.min(this.camDist, 4.8) : this.camDist) * this.zoom;
    const height = this.mode === 'drive' ? 1.55 + Math.min(0.35, Math.abs(this.car?.speed || 0) * 0.012) : 1.36;
    const target = new THREE.Vector3(this.pos.x, this.pos.y + height, this.pos.z);

    // over-the-shoulder offset on foot (GTA-style framing)
    if (this.mode !== 'drive') {
      const sh = 0.4 * Math.min(1, this.zoom);
      target.x += Math.cos(this.camYaw) * sh;
      target.z -= Math.sin(this.camYaw) * sh;
    }

    const dir = new THREE.Vector3(
      Math.sin(this.camYaw) * Math.cos(this.camPitch),
      Math.sin(this.camPitch),
      Math.cos(this.camYaw) * Math.cos(this.camPitch)
    );

    // occlusion: shorten when camera would sit inside a collider/wall
    let d = dist;
    if (world.cameraBlocked) {
      for (let s = 0.12; s <= 1.001; s += 0.07) {
        const p = target.clone().addScaledVector(dir, dist * s);
        if (world.cameraBlocked(p)) {
          d = Math.max(1.15, dist * (s - 0.09));
          break;
        }
      }
    }

    const want = target.clone().addScaledVector(dir, d);
    if (want.y < 0.45) want.y = 0.45;

    if (this.camPos.lengthSq() === 0) this.camPos.copy(want);
    // slightly tighter follow while driving for more responsive feel
    const follow = this.mode === 'drive' ? 11.5 : 15;
    this.camPos.lerp(want, 1 - Math.exp(-follow * dt));
    this.camera.position.copy(this.camPos);

    // impact shake
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.38;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.32;
      this.shake = Math.max(0, this.shake - dt * 2.8);
    }

    this.camera.lookAt(target);

    // FOV punch with speed (subtle)
    const spd = Math.abs(this.car?.speed || 0);
    const fovTarget = this.mode === 'drive' ? 59 + Math.min(16, spd * 0.28) : 57;
    this.camera.fov = damp(this.camera.fov, fovTarget, 3.2, dt);
    this.camera.updateProjectionMatrix();
  }
}
