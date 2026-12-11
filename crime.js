// Wanted level, police pursuit, carjacking, store holdups, health, subtitles,
// street-name and vehicle-name popups and crash smoke (GTA VI-style crime loop).
import * as THREE from 'three';
import { buildCar } from './vehicles.js';
import { vehicleById } from './data.js';
import { N, P } from './world.js';

const $ = (id) => document.getElementById(id);
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
// downtown Dallas street names: x = i*P runs north-south, z = j*P runs east-west
const NS = ['Akard St', 'Ervay St', 'St. Paul St', 'Harwood St', 'Pearl St', 'Chastity Ave', 'Good Latimer Expy'];
const EW = ['McKinney Ave', 'Ross Ave', 'Elm St', 'Main St', 'Commerce St', 'Jackson St', 'Young St'];
const ROB = { grocery: [900, 2400], gas: [300, 900], pharmacy: [600, 1600], electronics: [2000, 5200], jewelry: [9000, 26000], fastfood: [250, 800], clothing: [1200, 4200], bank: [25000, 60000] };
const CLERK = [
  ['Staff Member', 'Please, you\'re-you\'re frightening me! Just-just go!'],
  ['Clerk', 'Okay, okay! Take it, take all of it!'],
  ['Cashier', 'Don\'t hurt anybody, please! It\'s yours!'],
];
const SHOPPERS = [['Tourists', 'Let us die of natural causes! Please!'], ['Customer', 'Oh my God, oh my God...'], ['Shopper', 'Somebody call the cops!']];
const COP_LINES = [['Cops', 'Suspect is in a car!'], ['Dispatch', 'All units, suspect heading downtown.'], ['Cops', 'Pull over, now!'], ['Cops', 'Suspect on foot!']];
const DRIVER = [['Driver', 'Hey! That\'s my car!'], ['Driver', 'What are you doing?! Get out!'], ['Driver', 'Somebody stop him! He took my car!']];
const PEDS = [['Pedestrian', 'Are you crazy?!'], ['Witness', 'He just ran that guy over!']];

function decalTex(text, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 512, 96);
  x.fillStyle = bg; x.fillRect(0, 34, 512, 28);
  x.fillStyle = fg; x.font = '900 54px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.strokeStyle = bg; x.lineWidth = 8; x.strokeText(text, 256, 48); x.fillText(text, 256, 48);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function smokeTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(0.5, 'rgba(230,230,230,0.35)'); g.addColorStop(1, 'rgba(220,220,220,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Crime {
  constructor(G, scene) {
    this.G = G; this.scene = scene;
    this.stars = 0; this.heat = 0; this.lostT = 0; this.seen = false; this.bustT = 0;
    this.health = 100; this.armor = 0; this.hurtT = 0;
    this.cops = []; this.spawnT = 0; this.sirenOn = false;
    this.subQ = []; this.subT = 0;
    this.street = ''; this.streetT = 0; this.streetCheck = 0;
    this.vehT = 0; this.lastMode = 'foot';
    this.robbed = {}; this.robbing = null;
    this.bigT = 0; this.stolen = null; this.parkedOwn = null;
    this.copMats = { red: new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff1a1a, emissiveIntensity: 0 }), blue: new THREE.MeshStandardMaterial({ color: 0x000833, emissive: 0x1a4dff, emissiveIntensity: 0 }), bar: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4, metalness: 0.5 }) };
    this.decals = { police: decalTex('POLICE', '#0b2a6f', '#ffffff'), sheriff: decalTex('SHERIFF', '#d4af37', '#ffffff') };
    this.copLights = [new THREE.PointLight(0xff2020, 0, 22, 2), new THREE.PointLight(0x2050ff, 0, 22, 2)];
    for (const l of this.copLights) scene.add(l);
    // crash smoke pool
    const tex = smokeTex();
    this.smoke = [];
    for (let k = 0; k < 28; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x9a9a9a, transparent: true, opacity: 0, depthWrite: false }));
      s.visible = false; scene.add(s); this.smoke.push({ s, life: 0, vx: 0, vy: 0, vz: 0 });
    }
    this.smokeT = 0;
  }

  // ---------- subtitles / popups ----------
  say(name, line, dur = 3.4) { this.subQ.push([name, line, dur]); if (this.subQ.length > 3) this.subQ.shift(); }
  sayRand(list) { const [n, l] = list[Math.floor(Math.random() * list.length)]; this.say(n, l); }
  big(title, sub, cls) {
    const el = $('bigText'); el.className = 'big-text ' + (cls || ''); el.querySelector('b').textContent = title; el.querySelector('small').textContent = sub || ''; this.bigT = 3.8;
  }
  showVehicle(spec) {
    const el = $('vehCard'); el.querySelector('small').textContent = spec.make.toUpperCase(); el.querySelector('b').textContent = spec.model.toUpperCase();
    el.classList.remove('hidden'); this.vehT = 3.5;
  }
  streetAt(x, z) {
    const i = Math.round(x / P), j = Math.round(z / P), dx = Math.abs(x - i * P), dz = Math.abs(z - j * P);
    if (dx > 16 && dz > 16) return '';
    const ii = Math.max(0, Math.min(N, i)), jj = Math.max(0, Math.min(N, j));
    return dx <= dz ? NS[ii % NS.length] : EW[jj % EW.length];
  }

  // ---------- wanted ----------
  addStars(n, reason) {
    const before = this.stars;
    this.stars = Math.min(5, Math.max(this.stars, 0) + n);
    this.lostT = 0; this.seen = true;
    if (this.stars > before) { this.G.audio?.tone?.(660, 0.12, 'square', 0.08); if (reason) this.G.ui.toast(`Wanted · ${reason}`); }
  }
  clear(msg) {
    this.stars = 0; this.lostT = 0; this.bustT = 0;
    for (const c of this.cops) c.root.removeFromParent();
    this.cops = [];
    for (const l of this.copLights) l.intensity = 0;
    if (msg) this.G.ui.toast(msg);
  }
  damage(n) {
    if (n <= 0) return;
    const a = Math.min(this.armor, n * 0.7); this.armor -= a; this.health -= n - a; this.hurtT = 0;
    if (this.health <= 0) this.wasted();
  }
  wasted() {
    const s = this.G.eco.state, bill = Math.min(Math.max(0, s.cash), 1500);
    s.cash -= bill; this.health = 100; this.armor = 0;
    this.big('WASTED', `Baylor University Medical Center · hospital bill $${bill.toLocaleString()}`);
    this.endChase();
  }
  busted() {
    const s = this.G.eco.state, fine = Math.min(Math.max(0, s.cash), Math.max(500, Math.round(s.cash * 0.08)));
    s.cash -= fine;
    this.big('BUSTED', `Dallas PD fine $${fine.toLocaleString()} · stolen property seized`, 'busted');
    this.endChase();
  }
  endChase() {
    const pl = this.G.player;
    if (pl.mode === 'drive') pl.exitCar(this.G.world);
    if (this.stolen) this.dropStolen();
    this.clear();
  }

  // ---------- carjacking ----------
  nearTraffic(d = 3.4) {
    const pl = this.G.player; if (pl.mode !== 'foot') return null;
    let best = null, bd = d;
    for (const c of this.G.traffic.cars) { if (c.gone) continue; const dd = Math.hypot(c.x - pl.pos.x, c.z - pl.pos.z); if (dd < bd) { bd = dd; best = c; } }
    return best;
  }
  carjack(c) {
    const G = this.G, pl = G.player;
    c.gone = true; c.goneT = 50; c.speed = 0;
    // park the player's own car where it is (it stays in the world as a prop)
    if (pl.car && !pl.car.owned.stolen) { this.parkedOwn = pl.car; pl.car = null; }
    else if (pl.car) pl.car.root.removeFromParent(), pl.car = null;
    const owned = { id: c.spec.id, paint: c.color || '#a8b0b8', finish: 'gloss', wheels: 'factory', kit: 'none', tint: 'clear', perf: {}, stolen: true, fuel: 40 + Math.random() * 50, health: 100, dirt: 20 };
    pl.spawnCar(owned, c.x, c.z, c.yaw);
    pl.car.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    this.stolen = pl.car;
    pl.enterCar();
    this.sayRand(DRIVER);
    this.addStars(1, 'Grand theft auto');
    G.audio.click();
  }
  dropStolen() {
    const pl = this.G.player;
    if (this.stolen) { this.stolen.root.removeFromParent(); if (pl.car === this.stolen) pl.car = null; this.stolen = null; }
    if (this.parkedOwn && !pl.car) { pl.car = this.parkedOwn; this.parkedOwn = null; }
  }
  // walk back to your own parked car after stealing one
  nearParkedOwn() {
    const pl = this.G.player; if (!this.parkedOwn || pl.mode !== 'foot') return false;
    return Math.hypot(this.parkedOwn.pos.x - pl.pos.x, this.parkedOwn.pos.z - pl.pos.z) < 3.6 + this.parkedOwn.spec.len * 0.3;
  }
  takeOwnBack() {
    const pl = this.G.player;
    if (this.stolen) { this.stolen.root.removeFromParent(); this.stolen = null; }
    pl.car = this.parkedOwn; this.parkedOwn = null; pl.enterCar();
  }

  // ---------- store holdups ----------
  addRobPoint(interior, it) {
    const st = it?.store; if (!st || st.inMall && !st.brand) return;
    const type = st.cat === 'b_tiffany' || st.type === 'jewelry' ? 'jewelry' : st.type;
    if (!ROB[type] && !st.brand) return;
    const co = interior.points.find((p) => p.id === 'checkout'); if (!co) return;
    const sx = interior.spawn.x - co.pos.x, sz = interior.spawn.z - co.pos.z, l = Math.hypot(sx, sz) || 1;
    const pos = co.pos.clone(); pos.x += sx / l * 2.3; pos.z += sz / l * 2.3;
    interior.points.push({ id: 'rob', label: 'Hold up the register', pos, r: 1.3, type, key: st.id || st.name });
  }
  rob(p) {
    const G = this.G, day = G.eco.state.day;
    if (this.robbing) return;
    if (this.robbed[p.key] === day) { G.ui.err('This register was already emptied today'); return; }
    this.robbed[p.key] = day;
    const [a, b] = ROB[p.type] || ROB.clothing, take = Math.round(a + Math.random() * (b - a));
    this.robbing = { t: 3.2, take, stars: p.type === 'jewelry' || p.type === 'bank' ? 3 : 2 };
    this.sayRand(CLERK);
    setTimeout(() => this.sayRand(SHOPPERS), 1600);
    G.ui.toast('Clerk is emptying the register…');
  }
  onExitBuilding() {
    if (this.stars > 0) { this.sayRand(COP_LINES); this.spawnT = 0; for (let k = 0; k < Math.min(2, this.stars); k++) this.spawnCop(45, 80); }
  }
  tickInside(dt) {
    this.tickCommon(dt);
    if (this.stars > 0) { this.lostT += dt * 0.5; if (this.lostT > 14 + this.stars * 5) this.clear('You lost the cops'); }
  }

  // ---------- police ----------
  spawnCop(dMin = 80, dMax = 160) {
    const G = this.G, pp = G.player.mode === 'drive' ? G.player.car.pos : G.player.pos;
    const cand = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const x = i * P, z = j * P, d = Math.hypot(x - pp.x, z - pp.z);
      if (d > dMin && d < dMax) cand.push([x, z]);
    }
    if (!cand.length) for (let i = 0; i <= N; i++) cand.push([i * P, 0]);
    const [x, z] = cand[Math.floor(Math.random() * cand.length)];
    const sheriff = Math.random() < 0.3;
    const spec = vehicleById(sheriff ? 'escalade25' : 'camry22') || vehicleById('corolla14');
    const root = buildCar(spec, { paint: sheriff ? '#1f4d33' : '#f4f5f7', finish: 'gloss', wheels: 'factory', tint: 't35' });
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root), top = box.max.y, w = (box.max.x - box.min.x) / 2;
    // lightbar
    const bar = new THREE.Group(); bar.position.set(0, top + 0.06, -0.1);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.28), this.copMats.bar);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.11, 0.24), this.copMats.red); r.position.set(-0.32, 0.08, 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.11, 0.24), this.copMats.blue); b.position.set(0.32, 0.08, 0);
    bar.add(base, r, b); root.add(bar);
    // door decals
    const dm = new THREE.MeshBasicMaterial({ map: sheriff ? this.decals.sheriff : this.decals.police, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const s of [1, -1]) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.43), dm);
      d.position.set(s * (w + 0.015), top * 0.5, 0); d.rotation.y = s * Math.PI / 2; root.add(d);
    }
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const yaw = Math.atan2(pp.x - x, pp.z - z);
    root.position.set(x, 0, z); root.rotation.y = yaw;
    this.scene.add(root);
    const cop = { root, spec, pos: new THREE.Vector3(x, 0, z), yaw, speed: 0, stuckT: 0, half: spec.len * 0.32, sheriff };
    this.cops.push(cop);
    return cop;
  }
  updateCops(dt, pp, pVel, inCar) {
    const G = this.G, world = G.world, top = 27 + this.stars * 3.5;
    let nearest = 1e9;
    for (const c of this.cops) {
      const lead = 0.7;
      const tx = pp.x + pVel.x * lead, tz = pp.z + pVel.y * lead;
      const dx = tx - c.pos.x, dz = tz - c.pos.z, dist = Math.hypot(pp.x - c.pos.x, pp.z - c.pos.z);
      nearest = Math.min(nearest, dist);
      const want = Math.atan2(dx, dz), diff = wrap(want - c.yaw);
      const steerRate = 1.9 * Math.min(1, 0.35 + Math.abs(c.speed) / 10);
      // reverse out if pointed the wrong way while stuck
      if (c.rev > 0) { c.rev -= dt; c.speed = Math.max(-6, c.speed - 14 * dt); c.yaw -= Math.sign(diff) * steerRate * dt; }
      else {
        c.yaw += Math.max(-steerRate * dt, Math.min(steerRate * dt, diff));
        let target = dist > 22 ? top : inCar ? Math.max(3, dist * 0.9) : Math.max(0, (dist - 3.8) * 1.4);
        if (Math.abs(diff) > 1.2) target = Math.min(target, 9);
        c.speed += Math.max(-18 * dt, Math.min(9 * dt, target - c.speed));
      }
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      c.pos.x += fx * c.speed * dt; c.pos.z += fz * c.speed * dt;
      let hit = false;
      for (const s of [1, -1]) {
        const px = c.pos.x + fx * c.half * s, pz = c.pos.z + fz * c.half * s;
        const r = world.resolve(px, pz, 1.05);
        if (r.hit) { c.pos.x += r.x - px; c.pos.z += r.z - pz; hit = true; }
      }
      // traffic: shove civilians out of the way
      for (const o of G.traffic.cars) {
        if (o.gone) continue;
        const ox = c.pos.x - o.x, oz = c.pos.z - o.z, d = Math.hypot(ox, oz);
        if (d < 2.5 && d > 0.01) { c.pos.x += ox / d * (2.5 - d); c.pos.z += oz / d * (2.5 - d); o.speed = 0; hit = true; }
      }
      // other cops
      for (const o of this.cops) {
        if (o === c) continue;
        const ox = c.pos.x - o.pos.x, oz = c.pos.z - o.pos.z, d = Math.hypot(ox, oz);
        if (d < 2.6 && d > 0.01) { c.pos.x += ox / d * (2.6 - d) * 0.5; c.pos.z += oz / d * (2.6 - d) * 0.5; }
      }
      // ramming the player
      if (inCar) {
        const car = G.player.car, ox = car.pos.x - c.pos.x, oz = car.pos.z - c.pos.z, d = Math.hypot(ox, oz);
        if (d < 2.7 && d > 0.01) {
          const nx = ox / d, nz = oz / d;
          car.pos.x += nx * (2.7 - d) * 0.6; c.pos.x -= nx * (2.7 - d) * 0.4;
          car.pos.z += nz * (2.7 - d) * 0.6; c.pos.z -= nz * (2.7 - d) * 0.4;
          const rel = Math.abs(c.speed - (car.vel.x * fx + car.vel.y * fz));
          if (rel > 5 && (c.ramCd || 0) <= 0) { car.vel.x += nx * rel * 0.25; car.vel.y += nz * rel * 0.25; G.player.shake = Math.min(1, rel / 20); G.audio.crash(rel); this.damage(rel * 0.35); G.curCar().health = Math.max(0, G.curCar().health - rel * 0.4); c.ramCd = 1; }
          c.speed *= 0.6; hit = true;
        }
      } else {
        const ox = pp.x - c.pos.x, oz = pp.z - c.pos.z, d = Math.hypot(ox, oz);
        if (d < 2.0 && Math.abs(c.speed) > 6 && (c.ramCd || 0) <= 0) { this.damage(Math.abs(c.speed) * 1.2); c.ramCd = 1.5; G.audio.crash(c.speed); }
      }
      c.ramCd = (c.ramCd || 0) - dt;
      if (hit) c.speed *= 0.86;
      if (Math.abs(c.speed) < 1.5 && dist > 14 && !(c.rev > 0)) { c.stuckT += dt; if (c.stuckT > 1.6) { c.rev = 1.1; c.stuckT = 0; c.stuckN = (c.stuckN || 0) + 1; } } else c.stuckT = Math.max(0, c.stuckT - dt);
      // too far or hopelessly stuck: recycle
      if (dist > 300 || (c.stuckN || 0) > 4) { c.dead = true; }
      c.root.position.set(c.pos.x, 0, c.pos.z); c.root.rotation.y = c.yaw;
    }
    for (const c of this.cops) if (c.dead) c.root.removeFromParent();
    this.cops = this.cops.filter((c) => !c.dead);
    return nearest;
  }

  // ---------- per-frame ----------
  tickCommon(dt) {
    const G = this.G;
    // subtitles
    const sub = $('subtitle');
    if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) sub.classList.add('hidden'); }
    if (this.subT <= 0 && this.subQ.length) { const [n, l, d] = this.subQ.shift(); sub.innerHTML = `<b>${n}:</b> ${l}`; sub.classList.remove('hidden'); this.subT = d; }
    if (this.vehT > 0) { this.vehT -= dt; if (this.vehT <= 0) $('vehCard').classList.add('hidden'); }
    if (this.bigT > 0) { this.bigT -= dt; $('bigText').classList.toggle('hidden', this.bigT <= 0); }
    if (this.robbing) {
      this.robbing.t -= dt;
      if (this.robbing.t <= 0) {
        const r = this.robbing; this.robbing = null;
        G.eco.state.cash += r.take; G.audio.cash();
        G.ui.toast(`<b>+$${r.take.toLocaleString()}</b> from the register · get out`, 'cash');
        this.addStars(r.stars, 'Armed robbery');
      }
    }
    // health regen after a breather
    this.hurtT += dt;
    if (this.hurtT > 6 && this.health < 100) this.health = Math.min(100, this.health + dt * 2.5);
    // HUD
    $('hpBar').style.width = Math.max(0, this.health) + '%';
    $('armorBar').style.width = Math.max(0, this.armor) + '%';
    $('hpBar').parentElement.parentElement.classList.toggle('hurt', this.health < 30);
    const w = $('wanted');
    const k = this.stars + ':' + (this.lostT > 1.2 ? 1 : 0);
    if (k !== this._wk) {
      this._wk = k;
      [...w.children].forEach((el, i) => el.classList.toggle('on', i < this.stars));
      w.classList.toggle('zero', this.stars === 0); w.classList.toggle('search', this.stars > 0 && this.lostT > 1.2);
    }
    const mm = document.querySelector('.mm-wrap');
    const fl = this.stars > 0 ? ((performance.now() / 400 | 0) % 2) : -1;
    mm.classList.toggle('wanted-red', fl === 1); mm.classList.toggle('wanted-blue', fl === 0);
  }
  update(dt) {
    const G = this.G, pl = G.player, inCar = pl.mode === 'drive' && pl.car;
    this.tickCommon(dt);
    const pp = inCar ? pl.car.pos : pl.pos;
    const pVel = inCar ? pl.car.vel : new THREE.Vector2(pl.vel?.x || 0, pl.vel?.z || 0);
    // vehicle name card when getting in
    if (pl.mode !== this.lastMode) { if (pl.mode === 'drive' && pl.car) this.showVehicle(pl.car.spec); this.lastMode = pl.mode; }
    // street chip
    this.streetCheck -= dt;
    if (this.streetCheck <= 0) {
      this.streetCheck = 0.4;
      const st = this.streetAt(pp.x, pp.z), chip = $('streetChip');
      if (st && st !== this.street) { this.street = st; chip.textContent = st; chip.classList.remove('hidden'); this.streetT = 4.5; }
    }
    if (this.streetT > 0) { this.streetT -= dt; if (this.streetT <= 0) $('streetChip').classList.add('hidden'); }
    // player's own crash injuries
    if (inCar && pl.car.owned.stolen && pl.car.owned.health <= 0) pl.car.top = 4;
    // police
    if (this.stars > 0) {
      const want = Math.min(this.stars + (this.stars >= 3 ? 1 : 0), G.mobile ? 3 : 5);
      this.spawnT -= dt;
      if (this.cops.length < want && this.spawnT <= 0) { this.spawnCop(); this.spawnT = 2.5; if (this.cops.length === 1) this.sayRand(COP_LINES); }
      const nearest = this.updateCops(dt, pp, pVel, !!inCar);
      const sight = 70 + this.stars * 18;
      this.seen = nearest < sight;
      if (this.seen) this.lostT = 0; else this.lostT += dt;
      if (this.lostT > 9 + this.stars * 3.5) { this.clear(); this.say('Dispatch', 'All units, we lost the suspect. Resume patrol.'); G.ui.toast('You lost the cops'); }
      // busted: cop right next to you and you're not getting away
      const slow = inCar ? Math.abs(pl.car.speed) < 2.2 : Math.hypot(pVel.x, pVel.y) < 5.5;
      if (nearest < (inCar ? 6.5 : 5.8) && slow) this.bustT += dt; else this.bustT = Math.max(0, this.bustT - dt * 1.5);
      if (this.bustT > (inCar ? 3 : 2.2)) this.busted();
      // lightbar flashing
      const ph = (performance.now() / 140 | 0) % 4, on = ph === 0 || ph === 2;
      this.copMats.red.emissiveIntensity = on ? 6 : 0.2; this.copMats.blue.emissiveIntensity = on ? 0.2 : 6;
      const c0 = this.cops.reduce((a, c) => (!a || c.pos.distanceTo(pp) < a.pos.distanceTo(pp) ? c : a), null);
      this.copLights[0].intensity = c0 && on ? 18 : 0; this.copLights[1].intensity = c0 && !on ? 18 : 0;
      if (c0) for (const l of this.copLights) l.position.set(c0.pos.x, 2.0, c0.pos.z);
      G.audio.siren?.(this.cops.length ? Math.max(0.15, 1 - nearest / 160) : 0);
    } else G.audio.siren?.(0);
    // hitting a police car while not wanted
    if (inCar && this.stars === 0) {
      /* no patrol cars without a wanted level */
    }
    // respawn carjacked traffic slots
    for (const c of G.traffic.cars) if (c.gone) { c.goneT -= dt; if (c.goneT <= 0 && Math.hypot(c.x - pp.x, c.z - pp.z) > 60) c.gone = false; }
    // hood smoke on wrecked cars
    this.updateSmoke(dt);
  }
  onCrash(sp) {
    // you get hurt in big crashes
    if (sp > 15) this.damage((sp - 15) * 1.6);
    const car = this.G.player.car;
    if (car?.owned?.stolen) car.owned.health = Math.max(0, car.owned.health - sp * 0.9);
  }
  onPedHit() {
    if (this.stars < 2) { this.sayRand(PEDS); this.addStars(1, 'Vehicular assault'); }
  }
  updateSmoke(dt) {
    const G = this.G, car = G.player.car;
    const hp = car ? (car.owned?.stolen ? car.owned.health : G.eco.activeCar()?.health ?? 100) : 100;
    this.smokeT -= dt;
    if (car && hp < 38 && this.smokeT <= 0 && !G.inside) {
      this.smokeT = hp < 15 ? 0.06 : 0.14;
      const p = this.smoke.find((q) => q.life <= 0);
      if (p) {
        const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), f = car.spec.len * 0.36;
        p.s.position.set(car.pos.x + fx * f + (Math.random() - 0.5) * 0.4, 1.05, car.pos.z + fz * f + (Math.random() - 0.5) * 0.4);
        p.vx = car.vel.x * 0.4 + (Math.random() - 0.5) * 0.4; p.vz = car.vel.y * 0.4 + (Math.random() - 0.5) * 0.4; p.vy = 1.2 + Math.random() * 0.8;
        p.life = 1; p.s.visible = true; p.s.material.color.setHex(hp < 15 ? 0x3c3c3c : 0xb8b8b8);
      }
    }
    for (const p of this.smoke) {
      if (p.life <= 0) continue;
      p.life -= dt * 0.55;
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      p.vx *= 0.96; p.vz *= 0.96;
      const sc = 0.6 + (1 - p.life) * 2.6; p.s.scale.set(sc, sc, sc);
      p.s.material.opacity = Math.max(0, p.life) * 0.55;
      if (p.life <= 0) p.s.visible = false;
    }
  }
}
