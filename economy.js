import { SLOT_KEYS } from './brands.js';
// Game state, money, XP, ownership, upgrades, gigs, save codes.
import { CATALOG, itemById, FUEL, VEHICLES, BUSINESSES, COURSES, PERFORMANCE, WHEELS, FINISHES, BODYKITS, TINTS, LEVEL_XP, levelFromXP, vehicleById, MODS, COLOR_MODS, modsValue, normalizeCar } from './data.js';

let uidN = 1;
export class Economy {
  constructor() {
    this.state = {
      v: 2,
      cash: 45000,
      xp: 0,
      day: 1,
      hour: 19.3,
      cars: [{ uid: 'c1', id: 'corolla14', paint: '#9aa3ab', finish: 'gloss', wheels: 'factory', kit: 'none', tint: 'clear', perf: {} }],
      active: 'c1',
      props: {}, // id -> {level}
      biz: {}, // id -> {level, earned}
      courses: {}, // id -> best score
      gigsDone: 0,
      earnedTotal: 0,
      energy: 100,
      bag: {}, // 'type:item' -> qty
      outfit: null, wardrobe: [],
      perks: {},
      assets: [], // {type,id,name,paid}
      receipts: 0,
    };
    uidN = 2;
    this.listeners = new Set();
    this.lastHour = Math.floor(this.state.hour);
    this.gig = null;
  }
  on(fn) { this.listeners.add(fn); }
  emit(type, data) { for (const f of this.listeners) f(type, data); }

  get level() { return levelFromXP(this.state.xp); }
  get xpInLevel() { return this.state.xp % LEVEL_XP; }
  get revenueMult() { const p = this.state.perks || {}; return (1 + (this.level - 1) * 0.05) * (1 + (p.analytics ? 0.05 : 0) + (p.laptop ? 0.05 : 0) + (p.web ? 0.05 : 0)); }
  get gigMult() { const p = this.state.perks || {}; return 1 + (p.phone ? 0.1 : 0) + (p.ai ? 0.1 : 0); }

  spend(n) { if (this.state.cash < n) return false; this.state.cash -= n; this.emit('cash', -n); return true; }
  earn(n, why) { this.state.cash += n; this.state.earnedTotal += Math.max(0, n); this.emit('cash', n); if (why) this.emit('toast', { kind: 'cash', text: why, amount: n }); }
  addXP(n, why) {
    const before = this.level;
    this.state.xp += n;
    this.emit('xp', n);
    if (why) this.emit('toast', { kind: 'xp', text: why, amount: n });
    if (this.level > before) this.emit('levelup', this.level);
  }

  // ---- vehicles ----
  carValue(c) { const s = vehicleById(c.id); if (!s) return 0; const base = s.cond === 'Classic' ? s.price * 1.04 : s.price * 0.82; return base + modsValue(c) * 0.35; }
  buyCar(id) {
    const spec = vehicleById(id);
    if (!spec) return { ok: false, msg: 'Unknown vehicle' };
    if (!this.spend(spec.price)) return { ok: false, msg: 'Not enough cash' };
    const car = { uid: 'c' + uidN++, id, paint: spec.color, finish: 'gloss', wheels: 'factory', kit: 'none', tint: 'clear', perf: {} };
    this.state.cars.push(car);
    this.addXP(40, `Purchased ${spec.year} ${spec.make} ${spec.model}`);
    return { ok: true, car };
  }
  sellCar(uid) {
    if (this.state.cars.length <= 1) return { ok: false, msg: 'Keep at least one vehicle' };
    const c = this.state.cars.find((x) => x.uid === uid);
    const v = Math.round(this.carValue(c));
    this.state.cars = this.state.cars.filter((x) => x.uid !== uid);
    if (this.state.active === uid) this.state.active = this.state.cars[0].uid;
    this.earn(v, 'Vehicle sold');
    return { ok: true };
  }
  customize(uid, field, value) {
    const c = this.state.cars.find((x) => x.uid === uid);
    if (!c) return { ok: false, msg: 'No such car' };
    let price = 0;
    if (COLOR_MODS[field]) {
      if (field === 'plate') value = String(value || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 8);
      if (field !== 'plate' && value && !/^#[0-9a-f]{6}$/i.test(value)) return { ok: false, msg: 'Pick a colour' };
      if ((c[field] || '') === (value || '')) return { ok: false, msg: 'Already applied' };
      price = value ? COLOR_MODS[field].price : 0;
      if (!this.spend(price)) return { ok: false, msg: 'Not enough cash' };
      if (value) c[field] = value; else delete c[field];
      this.addXP(6);
      return { ok: true, price };
    }
    const cat = MODS.find((m) => m.id === field);
    if (cat) {
      const o = cat.opts.find((x) => x.id === value); if (!o) return { ok: false, msg: 'Unknown part' };
      if ((c[field] || 'stock') === value) return { ok: false, msg: 'Already installed' };
      if (!this.spend(o.price)) return { ok: false, msg: 'Not enough cash' };
      if (value === 'stock') delete c[field]; else c[field] = value;
      this.addXP(o.price > 5000 ? 25 : 10);
      return { ok: true, price: o.price };
    }
    if (field === 'finish') price = FINISHES.find((f) => f.id === value).price;
    if (field === 'wheels') price = WHEELS.find((f) => f.id === value).price;
    if (field === 'kit') price = BODYKITS.find((f) => f.id === value).price;
    if (field === 'tint') price = TINTS.find((f) => f.id === value).price;
    if (field === 'perf') { if (c.perf[value]) return { ok: false, msg: 'Already installed' }; price = PERFORMANCE.find((p) => p.id === value).price; }
    if (field !== 'perf' && c[field] === value) return { ok: false, msg: 'Already applied' };
    if (!this.spend(price)) return { ok: false, msg: 'Not enough cash' };
    if (field === 'perf') c.perf[value] = true; else c[field] = value;
    this.addXP(10);
    return { ok: true, price };
  }

  // ---- property & business ----
  propInfo(lot) {
    const s = lot.sale;
    const own = s.type === 'business' ? this.state.biz[s.id] : this.state.props[s.id];
    return { owned: !!own, level: own?.level || 0 };
  }
  requiredLevel(sale) {
    if (sale.type === 'business') return sale.biz.req;
    if (sale.price >= 10e6) return 6;
    if (sale.price >= 1e6) return 3;
    return 1;
  }
  buyLot(lot) {
    const s = lot.sale;
    const req = this.requiredLevel(s);
    if (this.level < req) return { ok: false, msg: `Requires Academy level ${req}` };
    if (!this.spend(s.price)) return { ok: false, msg: 'Not enough cash' };
    if (s.type === 'business') this.state.biz[s.id] = { level: 0, earned: 0 };
    else this.state.props[s.id] = { level: 0 };
    this.addXP(s.type === 'business' ? 120 : 80, `Acquired ${s.name}`);
    return { ok: true };
  }
  upgradeCost(lot, level) { const s = lot.sale; return Math.round(s.price * (s.type === 'business' ? 0.22 : 0.15) * (level + 1)); }
  upgradeLot(lot) {
    const s = lot.sale;
    const rec = s.type === 'business' ? this.state.biz[s.id] : this.state.props[s.id];
    if (!rec || rec.level >= 5) return { ok: false, msg: 'Fully upgraded' };
    const cost = this.upgradeCost(lot, rec.level);
    if (!this.spend(cost)) return { ok: false, msg: 'Not enough cash' };
    rec.level++;
    this.addXP(60, 'Upgrade completed');
    return { ok: true, level: rec.level };
  }
  sellLot(lot) {
    const s = lot.sale;
    const rec = s.type === 'business' ? this.state.biz[s.id] : this.state.props[s.id];
    if (!rec) return { ok: false };
    const value = this.lotValue(lot, rec.level);
    if (s.type === 'business') delete this.state.biz[s.id]; else delete this.state.props[s.id];
    this.earn(value, `Sold ${s.name}`);
    return { ok: true };
  }
  lotValue(lot, level) { return Math.round(lot.sale.price * (1 + level * 0.12)); }
  bizHourly(lot, level) {
    const b = lot.sale.biz;
    const rev = b.rev * (1 + 0.2 * level) * this.revenueMult;
    const cost = b.cost * (1 + 0.08 * level);
    return { rev, cost, net: rev - cost };
  }
  rentHourly(lot, level) { return lot.sale.rent * (1 + 0.14 * level) * this.revenueMult; }

  netWorth(lots) {
    let w = this.state.cash;
    for (const a of this.state.assets || []) w += a.paid * a.keep;
    for (const c of this.state.cars) w += this.carValue(c);
    for (const l of lots) { if (!l.sale) continue; const i = this.propInfo(l); if (i.owned) w += this.lotValue(l, i.level); }
    return w;
  }

  // called with game hours elapsed
  tick(hour, lots) {
    const s = this.state;
    s.hour = hour;
    const h = Math.floor(hour);
    if (h !== this.lastHour) {
      const steps = (h - this.lastHour + 24) % 24 || 1;
      this.lastHour = h;
      if (h === 0) s.day++;
      let bizNet = 0, rent = 0;
      for (const l of lots) {
        if (!l.sale) continue;
        const i = this.propInfo(l);
        if (!i.owned) continue;
        if (l.sale.type === 'business') { const n = this.bizHourly(l, i.level).net * steps; bizNet += n; s.biz[l.sale.id].earned += n; }
        else rent += this.rentHourly(l, i.level) * steps;
      }
      const total = bizNet + rent;
      if (total !== 0) { this.earn(Math.round(total)); this.emit('toast', { kind: 'income', text: `Hourly income · businesses ${Math.round(bizNet).toLocaleString()} · rent ${Math.round(rent).toLocaleString()}`, amount: Math.round(total) }); }
    }
  }

  // ---- retail ----
  activeCar() { const s = this.state; const c = s.cars.find((x) => x.uid === s.active) || s.cars[0]; if (c) { c.fuel ??= 100; c.health ??= 100; c.dirt ??= 0; } return c; }
  ownsBusinessType(type) { return BUSINESSES.some((b) => b.type === type && this.state.biz[b.id]); }
  // put a brand piece on: only the slots it covers change (shoes-only items keep your top, etc.)
  wearLook(lk, key) {
    const s = this.state; if (!s.look) s.look = { sex: 'm', avatar: 'Sports_Male_04', height: 1 };
    const L = s.look; L.worn = L.worn || {};
    for (const [slot, keys] of Object.entries(SLOT_KEYS)) if (lk[keys[0]]) { for (const k of keys) if (lk[k] !== undefined) L[k] = lk[k]; L.worn[slot] = key; }
  }
  quote(type, cart, discount = 0) {
    let sub = 0;
    for (const [id, q] of Object.entries(cart)) { const i = itemById(type, id); if (i) sub += i.price * q; }
    sub *= 1 - discount;
    const tax = sub * 0.0825; // Texas state + local sales tax
    return { sub, tax, total: Math.round((sub + tax) * 100) / 100 };
  }
  checkout(type, cart, discount = 0, store = '') {
    const q = this.quote(type, cart, discount);
    if (q.total <= 0) return { ok: false, msg: 'Your cart is empty' };
    if (!this.spend(q.total)) return { ok: false, msg: 'Not enough cash' };
    const s = this.state, car = this.activeCar(), notes = [];
    let xp = 0, sleep = false;
    for (const [id, n] of Object.entries(cart)) {
      const i = itemById(type, id); if (!i) continue;
      const fx = i.fx || {};
      for (let k = 0; k < n; k++) {
        if (fx.energy && fx.energy > 0 && !fx.sleep) { const key = type + ':' + id; s.bag[key] = (s.bag[key] || 0) + 1; }
        if (fx.energy < 0) s.energy = Math.max(0, s.energy + fx.energy);
        if (fx.sleep) { s.energy = 100; sleep = true; }
        if (fx.look) { const k = type + ':' + id; if (!s.wardrobe.includes(k)) s.wardrobe.push(k); this.wearLook(fx.look, k); notes.push('Now wearing ' + i.name); }
        if (fx.outfit) { s.outfit = fx.outfit; if (!s.wardrobe.includes(type + ':' + id)) s.wardrobe.push(type + ':' + id); notes.push('Now wearing ' + i.name); }
        if (fx.perk && !s.perks[fx.perk]) { s.perks[fx.perk] = true; notes.push('Perk unlocked · ' + (i.desc || i.name)); }
        if (fx.asset) s.assets.push({ type, id, name: i.name, paid: i.price * (1 - discount), keep: fx.asset });
        if (car && fx.health) car.health = Math.min(100, car.health + fx.health);
        if (car && fx.fuel) car.fuel = Math.min(100, car.fuel + fx.fuel);
        if (car && fx.wash) car.dirt = 0;
        xp += fx.xp || 0;
      }
    }
    s.receipts = (s.receipts || 0) + 1;
    if (xp) this.addXP(xp, 'Shopping at ' + store);
    this.emit('retail', { sleep, notes });
    return { ok: true, total: q.total, notes, sleep };
  }
  useItem(key) {
    const s = this.state; if (!s.bag[key]) return { ok: false, msg: 'Not in your bag' };
    const [type, id] = key.split(':'); const i = itemById(type, id);
    s.bag[key]--; if (!s.bag[key]) delete s.bag[key];
    s.energy = Math.min(100, s.energy + (i?.fx.energy || 0));
    return { ok: true, name: i?.name };
  }
  sellAsset(idx) {
    const a = this.state.assets[idx]; if (!a) return { ok: false };
    this.state.assets.splice(idx, 1);
    const v = Math.round(a.paid * a.keep);
    this.earn(v, 'Sold ' + a.name);
    return { ok: true, v };
  }
  fuelQuote(grade = 'regular') { const c = this.activeCar(); const gal = (100 - c.fuel) / 100 * FUEL.tankGal; return { gal, cost: Math.round(gal * FUEL[grade] * 100) / 100 }; }
  refuel(grade = 'regular') {
    const c = this.activeCar(); const q = this.fuelQuote(grade);
    if (q.gal < 0.05) return { ok: false, msg: 'Tank is already full' };
    if (!this.spend(q.cost)) return { ok: false, msg: 'Not enough cash' };
    c.fuel = 100; c.grade = grade;
    return { ok: true, ...q };
  }
  // per-frame wear: distance in metres driven, crash impact speed
  wear(dist, crash = 0) {
    const c = this.activeCar(); if (!c) return;
    const p = this.state.perks;
    c.fuel = Math.max(0, c.fuel - dist / 120); // ~12 km per tank
    c.dirt = Math.min(100, c.dirt + dist / (p.ceramic ? 500 : 200));
    if (crash > 7) c.health = Math.max(5, c.health - (crash - 6) * 1.2);
  }
  drainEnergy(gameHours, running = 0) {
    const s = this.state; const k = s.perks.vitamins ? 0.75 : 1;
    s.energy = Math.max(0, s.energy - (gameHours * 3.2 + running * 0.04) * k);
  }

  // ---- academy ----
  completeCourse(id, score) {
    const c = COURSES.find((x) => x.id === id);
    const prev = this.state.courses[id] ?? -1;
    const passed = score >= 2;
    if (passed) {
      const first = prev < 2;
      const xp = first ? c.xp + (score === 3 ? 60 : 0) : Math.round(c.xp * 0.25);
      this.addXP(xp, first ? `Course passed: ${c.title}` : 'Course review');
      if (first) this.earn(1500 + score * 500, 'Academy scholarship');
    }
    this.state.courses[id] = Math.max(prev, score);
    return { passed };
  }

  // ---- save codes ----
  exportCode() { return btoa(unescape(encodeURIComponent(JSON.stringify(this.state)))); }
  importCode(code) {
    try {
      const s = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
      if (!s || typeof s.cash !== 'number' || !Array.isArray(s.cars)) throw new Error('bad');
      this.state = Object.assign(this.state, s);
      this.state.cars.forEach(normalizeCar);
      uidN = Math.max(...s.cars.map((c) => parseInt(c.uid.slice(1)) || 0)) + 1;
      this.lastHour = Math.floor(this.state.hour);
      return true;
    } catch { return false; }
  }
}
