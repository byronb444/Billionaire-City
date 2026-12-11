// HUD, phone menus, modals, minimap.
import { LOGO, logoUrl } from './logos.js';
import { VEHICLES, PAINTS, FINISHES, WHEELS, BODYKITS, TINTS, COURSES, UPGRADE_NAMES, LEVEL_XP, vehicleById, fmt, CATALOG, itemById, FUEL, MODS, COLOR_MODS, carStats, modById } from './data.js';
import { MAKE_LIST, modelsOf, catalogId, catalogSpec, searchCatalog, CATALOG_COUNT, GAME_YEAR } from './catalog.js';
import { ROSTER } from './humans.js';
import { SKIN_TONES, HAIR_COLORS, CLOTH_COLORS } from './looks.js';
import { N, P, CITY } from './world.js';

const $ = (id) => document.getElementById(id);
const money = (n) => (n < 0 ? '-' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-US');
const money2 = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const PERK_NAMES = { vitamins: 'Vitamins · slower energy drain', phone: 'Smartphone Pro · +10% gig pay', laptop: 'Pro laptop · +5% business income', ceramic: 'Ceramic coating · stays clean', gym: 'Gym member · run 15% faster', analytics: 'Analytics suite · +5% income', ai: 'AI dispatch · +10% gig pay', web: 'Website · +5% income' };
const condPill = (c) => `<span class="pill ${c === 'New' ? 'new' : c === 'Classic' ? 'classic' : 'used'}">${c}</span>`;

export class UI {
  constructor(G) {
    this.G = G;
    this.tab = 'garage';
    this.tabs = [['garage', 'Garage'], ['bag', 'Bag'], ['dealer', 'Cars'], ['property', 'Property'], ['business', 'Business'], ['academy', 'Academy'], ['gigs', 'Gigs'], ['map', 'Map'], ['me', 'Character'], ['settings', 'Settings']];
    $('tabs').innerHTML = this.tabs.map(([id, n]) => `<button class="tab" data-tab="${id}">${n}</button>`).join('');
    $('tabs').addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (t) { this.G.audio.click(); this.show(t.dataset.tab); } });
    $('phoneBtn').addEventListener('click', () => this.togglePhone());
    $('phoneClose').addEventListener('click', () => this.togglePhone(false));
    $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') this.closeModal(); });
    $('phoneBody').addEventListener('click', (e) => this.onPhoneClick(e));
    $('modalCard').addEventListener('click', (e) => this.onModalClick(e));
    $('modalCard').addEventListener('input', (e) => this.onModalInput(e, false));
    $('modalCard').addEventListener('change', (e) => this.onModalInput(e, true));
    $('phoneBody').addEventListener('input', (e) => this.onFinder(e));
    $('phoneBody').addEventListener('change', (e) => this.onFinder(e));
    this.find = { q: '', make: '', model: '', year: '' };
    this.mm = $('minimap').getContext('2d');
    this.lastCash = null;
    G.eco.on((type, d) => {
      if (type === 'toast') this.toast(d.text, d.kind, d.amount);
      if (type === 'levelup') { this.toast(`Level up · you are now Academy level ${d}`, 'xp'); this.G.audio.level(); }
      if (type === 'cash' && d > 0) this.G.audio.cash();
      if (this.isOpen() && (type === 'cash' || type === 'xp')) this.refreshSoon();
    });
  }

  isOpen() { return !$('phone').classList.contains('hidden'); }
  modalOpen() { return !$('modal').classList.contains('hidden'); }
  togglePhone(on = !this.isOpen()) { $('phone').classList.toggle('hidden', !on); if (on) this.show(this.tab); this.G.audio.click(); }
  refreshSoon() { clearTimeout(this._rt); this._rt = setTimeout(() => this.isOpen() && this.show(this.tab, true), 120); }
  show(tab, keepScroll = false) {
    this.tab = tab;
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === tab));
    const body = $('phoneBody');
    const st = body.scrollTop;
    body.innerHTML = this['tab_' + tab]();
    if (keepScroll) body.scrollTop = st; else body.scrollTop = 0;
    if (tab === 'map') this.drawBigMap();
  }

  toast(text, kind = '', amount) {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = amount != null && kind !== 'xp' ? `${text} <b>${amount >= 0 ? '+' : ''}${money(amount)}</b>` : amount != null ? `${text} <b>+${amount} XP</b>` : text;
    $('toasts').prepend(el);
    while ($('toasts').children.length > 4) $('toasts').lastChild.remove();
    setTimeout(() => el.remove(), 4200);
  }
  err(msg) { this.toast(msg, 'err'); this.G.audio.error(); }

  // ---------------- HUD ----------------
  updateHUD(dt) {
    const G = this.G, e = G.eco, s = e.state;
    const cash = Math.round(s.cash);
    if (cash !== this.lastCash) { $('cash').textContent = money(cash); this.lastCash = cash; }
    this._nwT = (this._nwT || 0) - dt;
    if (this._nwT <= 0) {
      this._nwT = 0.5;
      const nw = e.netWorth(G.world.lots);
      $('nw').textContent = `Net worth ${fmt(nw)} · goal $1B`;
      $('goalBar').style.width = Math.min(100, Math.max(0.4, Math.log10(Math.max(1, nw)) / 9 * 100)) + '%';
      $('lvl').textContent = `Level ${e.level} · ${e.xpInLevel}/${LEVEL_XP} XP`;
      $('xpBar').style.width = (e.xpInLevel / LEVEL_XP) * 100 + '%';
    }
    const h = Math.floor(s.hour), m = Math.floor((s.hour % 1) * 60);
    $('clock').textContent = `Day ${s.day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    const drive = G.player.mode === 'drive';
    $('speedo').classList.toggle('hidden', !drive);
    if (drive) { $('spd').textContent = Math.round(G.player.speedKmh); const sp = G.player.car.spec; $('carName').textContent = `${sp.year} ${sp.make} ${sp.model}`; }
    const bar = (id, v, warn = 25) => { const el = $(id); el.style.width = Math.max(0, Math.min(100, v)) + '%'; el.style.background = v < warn ? '#f87171' : v < 50 ? '#fbbf24' : '#4ade80'; };
    bar('energyBar', s.energy);
    if (drive) { const c = G.curCar ? G.curCar() : e.activeCar(); bar('fuelBar', c.fuel, 20); bar('healthBar', c.health, 40); bar('cleanBar', 100 - c.dirt, 30); }
    const shop = G.shop, n = shop ? Object.values(shop.cart).reduce((a, b) => a + b, 0) : 0;
    $('cartChip').classList.toggle('hidden', !n);
    if (n) { const q = e.quote(shop.type, shop.cart, shop.discount); $('cartChip').textContent = `Cart · ${n} item${n > 1 ? 's' : ''} · ${money2(q.total)} · pay at the register`; }
    const gig = G.gig;
    $('gigHud').classList.toggle('hidden', !gig);
    if (gig) $('gigHud').innerHTML = `${gig.stage === 'pickup' ? 'Pick up the package' : 'Deliver to ' + gig.to.name} · <b>${money(gig.pay)}</b> · ${Math.max(0, Math.ceil(gig.time))}s · ${Math.round(gig.dist)}m`;
  }
  setPrompt(html) {
    const p = $('prompt');
    if (!html) { p.classList.add('hidden'); return; }
    if (p.innerHTML !== html) p.innerHTML = html;
    p.classList.remove('hidden');
  }

  drawMinimap() {
    const G = this.G, ctx = this.mm, W = ctx.canvas.width, H = ctx.canvas.height;
    const pp = G.player.mode === 'drive' ? G.player.car.pos : G.player.pos;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#1a2029'; ctx.fillRect(0, 0, W, H);
    if (G.inside) { ctx.fillStyle = '#e8c46a'; ctx.font = '600 14px Satoshi, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('INDOORS', W / 2, H / 2 + 5); ctx.restore(); return; }
    const sc = 0.55;
    const rot = -G.player.camYaw + Math.PI;
    ctx.translate(W / 2, H / 2); ctx.rotate(rot); ctx.scale(sc, sc); ctx.translate(-pp.x, -pp.z);
    this.paintMap(ctx, 1 / sc);
    // police blips
    if (G.crime) for (const c of G.crime.cops) { const fl = (performance.now() / 250 | 0) % 2; ctx.fillStyle = fl ? '#ef4444' : '#3b82f6'; ctx.beginPath(); ctx.arc(c.pos.x, c.pos.z, 7 / sc, 0, 7); ctx.fill(); }
    ctx.restore();
    if (G.crime && G.crime.stars > 0) { const fl = (performance.now() / 400 | 0) % 2; ctx.fillStyle = fl ? 'rgba(239,68,68,.22)' : 'rgba(59,130,246,.22)'; ctx.fillRect(0, 0, W, H); }
    // player arrow (camera-up)
    ctx.save(); ctx.translate(W / 2, H / 2);
    const fy = G.player.mode === 'drive' ? G.player.car.yaw : G.player.yaw;
    ctx.rotate(-(fy - G.player.camYaw - Math.PI) + Math.PI);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(0, 3); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // gps arrow at edge if target is off map
    if (G.gps) {
      const dx = G.gps.x - pp.x, dz = G.gps.z - pp.z;
      const a = Math.atan2(dz, dx) + rot, d = Math.hypot(dx, dz) * sc;
      if (Math.abs(Math.cos(a) * d) > W / 2 - 10 || Math.abs(Math.sin(a) * d) > H / 2 - 10) { const k = Math.min((W / 2 - 12) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 12) / Math.abs(Math.sin(a) || 1e-6)); ctx.save(); ctx.translate(W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k); ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill(); ctx.restore(); }
    }
  }
  // world-space painter shared by minimap and big map
  paintMap(ctx, px) {
    const G = this.G, W = G.world;
    // water
    ctx.fillStyle = '#16324a'; ctx.fillRect(CITY + 60, -800, 1400, 2400);
    ctx.fillStyle = '#283039'; ctx.fillRect(-20, -20, CITY + 40, CITY + 40);
    // blocks
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const b = W.blockBounds(i, j);
      const park = i === 1 && j === 1;
      ctx.fillStyle = park ? '#2c5a34' : '#3a4350';
      ctx.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
    }
    // gps route line (straight)
    const pp = G.player.mode === 'drive' ? G.player.car.pos : G.player.pos;
    if (G.gps) { ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 3 * px; ctx.setLineDash([8 * px, 6 * px]); ctx.beginPath(); ctx.moveTo(pp.x, pp.z); ctx.lineTo(G.gps.x, G.gps.z); ctx.stroke(); ctx.setLineDash([]); }
    // markers
    const dot = (x, z, col, r = 4) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, z, r * px, 0, 7); ctx.fill(); };
    for (const it of W.interactables) {
      let col = '#e8c46a';
      if (it.type === 'dealer') col = '#7dd3fc'; else if (it.type === 'academy') col = '#c084fc'; else if (it.type === 'gigs') col = '#fb923c';
      else if (it.type === 'pump') col = '#3b82f6'; else if (it.type === 'store') col = '#2dd4bf';
      else if (it.lot && G.eco.propInfo(it.lot).owned) col = '#4ade80';
      dot(it.pos.x, it.pos.z, col, it.lot ? 3.2 : 5.5);
    }
    if (G.gig) { const t = G.gig.stage === 'pickup' ? G.gig.from : G.gig.to; dot(t.x, t.z, '#4ade80', 7); }
    if (G.gps) dot(G.gps.x, G.gps.z, '#4ade80', 6);
    if (G.player.car && G.player.mode === 'foot') dot(G.player.car.pos.x, G.player.car.pos.z, '#ffffff', 3);
  }
  drawBigMap() {
    const cv = $('bigmap'); if (!cv) return;
    const S = cv.width = cv.height = 600;
    const ctx = cv.getContext('2d');
    const pad = 30, sc = (S - pad * 2) / (CITY + 40);
    ctx.fillStyle = '#11151c'; ctx.fillRect(0, 0, S, S);
    ctx.save(); ctx.translate(pad + 20 * sc, pad + 20 * sc); ctx.scale(sc, sc);
    this.paintMap(ctx, 1 / sc * 1.4);
    const pp = this.G.player.mode === 'drive' ? this.G.player.car.pos : this.G.player.pos;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2 / sc; ctx.beginPath(); ctx.arc(pp.x, pp.z, 7 / sc, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
    cv.onclick = (e) => {
      const r = cv.getBoundingClientRect();
      const wx = ((e.clientX - r.left) / r.width * S - pad) / sc - 20, wz = ((e.clientY - r.top) / r.height * S - pad) / sc - 20;
      // snap to nearest interactable if close
      let best = null, bd = 30;
      for (const it of this.G.world.interactables) { const d = Math.hypot(it.pos.x - wx, it.pos.z - wz); if (d < bd) { bd = d; best = it; } }
      if (best) this.G.setGPS(best.pos.x, best.pos.z, best.label); else this.G.setGPS(wx, wz, 'Waypoint');
      this.drawBigMap();
    };
  }

  // ---------------- tabs ----------------
  tab_bag() {
    const e = this.G.eco, s = e.state;
    const food = Object.entries(s.bag).map(([k, q]) => { const [t, id] = k.split(':'); const i = itemById(t, id); return i ? `<div class="shop-item"><span>${i.name} × ${q}<small>+${i.fx.energy}% energy</small></span><button class="btn sm gold" data-a="use" data-id="${k}">Use</button></div>` : ''; }).join('') || '<p class="sub">Nothing to eat or drink. Grocery stores, gas stations and restaurants sell food.</p>';
    const assets = s.assets.map((a, i) => `<div class="shop-item"><span>${a.name}<small>Resale ${money(a.paid * a.keep)}</small></span><button class="btn sm dark" data-a="sellasset" data-id="${i}">Sell</button></div>`).join('') || '<p class="sub">No valuables yet. Jewelry and electronics hold resale value and count toward net worth.</p>';
    const perks = Object.keys(s.perks).map((p) => `<span class="pill">${PERK_NAMES[p] || p}</span>`).join(' ') || '<span class="sub">None yet</span>';
    const wear = s.wardrobe.map((k) => { const [t, id] = k.split(':'); const i = itemById(t, id); return i ? `<button class="opt ${JSON.stringify(s.outfit) === JSON.stringify(i.fx.outfit) ? 'on' : ''}" data-a="wear" data-id="${k}"><span>${i.name}</span></button>` : ''; }).join('') || '<p class="sub">Buy outfits at Threadline Apparel.</p>';
    return `<h3>Bag</h3><div class="sub">Energy ${Math.round(s.energy)}%</div>
      <div class="label">Food & drink</div>${food}
      <div class="label">Wardrobe</div>${wear}
      <div class="label">Valuables</div>${assets}
      <div class="label">Perks</div><div>${perks}</div>`;
  }
  tab_garage() {
    const e = this.G.eco;
    const cars = e.state.cars.map((c) => {
      const s = vehicleById(c.id), act = c.uid === e.state.active;
      const nm = MODS.filter((m) => c[m.id] && c[m.id] !== 'stock').length;
      return `<div class="card ${act ? 'active' : ''}"><div class="row"><div><h3>${s.year} ${s.make} ${s.model}</h3>
        <div class="meta">${condPill(s.cond)}${act ? '<span class="pill own">Active</span>' : ''} ${PAINTS.find((p) => p.hex === c.paint)?.name || (c.paint === s.color ? 'Factory paint' : 'Custom paint')} · ${FINISHES.find((f) => f.id === c.finish)?.name || 'Gloss'} · ${WHEELS.find((w) => w.id === c.wheels)?.name || 'Factory wheels'} · ${nm} mods</div></div>
        <div class="price">${fmt(e.carValue(c))}</div></div>
        <div class="btns"><button class="btn sm gold" data-a="drive" data-id="${c.uid}">${act ? 'Bring here' : 'Select & bring'}</button>
        <button class="btn sm dark" data-a="custom" data-id="${c.uid}">Customize</button>
        <button class="btn sm red" data-a="sellcar" data-id="${c.uid}">Sell</button></div></div>`;
    }).join('');
    return `<h2>Garage</h2><div class="sub">Your vehicles. A mobile mechanic can deliver customization anywhere in the city.</div>${cars}`;
  }
  tab_dealer() {
    const e = this.G.eco, inDealer = this.G.inside === 'dealer';
    const owned = new Set(e.state.cars.map((c) => c.id));
    const list = VEHICLES.map((s) => `<div class="card"><div class="row"><div><h3>${s.year} ${s.make} ${s.model}</h3>
      <div class="meta">${condPill(s.cond)}${owned.has(s.id) ? '<span class="pill own">Owned</span>' : ''}</div></div><div class="price">${money(s.price)}</div></div>
      ${this.statBars(s)}
      <div class="btns">${inDealer ? `<button class="btn sm gold" data-a="buycar" data-id="${s.id}" ${e.state.cash < s.price ? 'disabled' : ''}>Buy</button>` : ''}</div></div>`).join('');
    return this.finderHTML() + `<h2 style="margin-top:18px">Prestige Motors showroom</h2><div class="sub">${inDealer ? 'You are in the showroom. Buy here or walk up to a car.' : 'Visit the showroom to test-view and buy. Prices are simulated in-game values.'}</div>
      ${inDealer ? '' : '<button class="btn sm gold" data-a="gps" data-id="dealer">Set GPS to Prestige Motors</button><div style="height:10px"></div>'}${list}`;
  }
  statBars(s) {
    const b = (n, v, max) => `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${Math.min(100, (v / max) * 100)}%"></i></div></div>`;
    return b('Top speed', s.top, 110) + b('Acceleration', s.accel, 26) + b('Handling', s.handling ?? s.grip, 1.6) + (s.brake ? b('Braking', s.brake, 1.6) : '');
  }
  lotCard(lot) {
    const e = this.G.eco, s = lot.sale, info = e.propInfo(lot), req = e.requiredLevel(s);
    const isBiz = s.type === 'business';
    const income = info.owned ? (isBiz ? e.bizHourly(lot, info.level).net : e.rentHourly(lot, info.level)) : isBiz ? e.bizHourly(lot, 0).net : e.rentHourly(lot, 0);
    const locked = !info.owned && e.level < req;
    const dots = `<div class="lvldots">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= info.level ? 'on' : ''}"></i>`).join('')}</div>`;
    const tip = isBiz && s.biz?.teach ? `<div class="meta" style="margin-top:4px;opacity:.85">💡 ${s.biz.teach}</div>` : '';
    return `<div class="card ${info.owned ? 'active' : ''}"><div class="row"><div><h3>${s.name}</h3>
      <div class="meta">${info.owned ? '<span class="pill own">Owned</span>' : locked ? `<span class="pill lock">Level ${req}</span>` : '<span class="pill">For sale</span>'}
      ${isBiz ? s.biz.type : s.type === 'home' ? (s.price > 1e6 ? 'Luxury estate' : 'Residential') : 'Commercial'} · ${info.owned ? 'earning' : 'est.'} ${money(income)}/hr</div>${info.owned ? dots : ''}</div>
      <div class="price">${info.owned ? fmt(e.lotValue(lot, info.level)) : fmt(s.price)}</div></div>
      ${tip}
      <div class="btns"><button class="btn sm dark" data-a="gpslot" data-id="${s.id}">GPS</button>
      ${info.owned ? `<button class="btn sm gold" data-a="manage" data-id="${s.id}">Manage</button>` : `<button class="btn sm gold" data-a="manage" data-id="${s.id}">Details</button>`}</div></div>`;
  }
  lotById(id) { return this.G.world.lots.find((l) => l.sale && l.sale.id === id); }
  tab_property() {
    const lots = this.G.world.lots.filter((l) => l.sale && l.sale.type !== 'business').sort((a, b) => a.sale.price - b.sale.price);
    return `<h2>Real estate</h2><div class="sub">Homes and commercial buildings pay hourly rent. Upgrades raise rent and value and change the building in the city.</div>${lots.map((l) => this.lotCard(l)).join('')}`;
  }
  tab_business() {
    const lots = this.G.world.lots.filter((l) => l.sale && l.sale.type === 'business').sort((a, b) => a.sale.price - b.sale.price);
    return `<h2>Businesses</h2><div class="sub">Buy operating businesses that earn net income every game hour. Each one teaches a different model (cafe, service, membership, logistics, hospitality…). Academy level boosts revenue +5% per level. Read the lesson tip on each card.</div>${lots.map((l) => this.lotCard(l)).join('')}`;
  }
  tab_academy() {
    const e = this.G.eco;
    const passed = COURSES.filter((c) => (e.state.courses[c.id] ?? -1) >= 2).length;
    return `<h2>Business Academy</h2>
      <div class="sub">Real lessons on cash flow, pricing, hiring, unit economics, taxes, competition, and more. Pass a course (2 of 3 correct) to earn XP. Levels unlock larger businesses. Progress: <b>${passed}/${COURSES.length}</b> courses passed.</div>` +
      COURSES.map((c) => { const best = e.state.courses[c.id]; return `<div class="card ${best >= 2 ? 'active' : ''}"><div class="row"><div><h3>${c.title}</h3><div class="meta">${best >= 2 ? `<span class="pill own">Passed ${best}/3</span>` : best != null ? `<span class="pill lock">Best ${best}/3</span>` : ''}${c.xp} XP</div></div>
        <button class="btn sm gold" data-a="course" data-id="${c.id}">${best >= 2 ? 'Review' : 'Start'}</button></div></div>`; }).join('');
  }
  tab_gigs() {
    const g = this.G.gig;
    return `<h2>QuickDrop gigs</h2><div class="sub">Drive packages across the city for fast cash. Faster cars finish sooner; bonus for arriving with time left.</div>
      ${g ? `<div class="card active"><h3>Active delivery</h3><div class="meta">${g.stage === 'pickup' ? 'Head to the pickup beacon' : 'Deliver to ' + g.to.name} · pays ${money(g.pay)}</div><div class="btns"><button class="btn sm red" data-a="cancelgig">Cancel gig</button></div></div>`
        : `<div class="card"><h3>Start a delivery</h3><div class="meta">Completed: ${this.G.eco.state.gigsDone}</div><div class="btns"><button class="btn sm gold" data-a="startgig">Accept gig</button></div></div>`}
      <div class="card"><h3>Earn more</h3><div class="meta">Buy businesses for passive income, rent out property, and complete courses for XP.</div></div>`;
  }
  tab_map() {
    return `<h2>City map</h2><div class="sub">Tap a location to set GPS. Blue: dealership · purple: academy · orange: gigs · gold: for sale · green: yours.</div><canvas id="bigmap"></canvas>
      <div class="btns"><button class="btn sm dark" data-a="gps" data-id="dealer">Dealership</button><button class="btn sm dark" data-a="gps" data-id="academy">Academy</button><button class="btn sm dark" data-a="gps" data-id="depot">Depot</button><button class="btn sm dark" data-a="gps" data-id="car">My car</button><button class="btn sm red" data-a="cleargps">Clear GPS</button></div>`;
  }
  // ---------- any year / make / model ----------
  finderHTML() {
    const f = this.find;
    const models = f.make ? modelsOf(f.make) : [];
    const mr = models.find((m) => m.model === f.model);
    const years = mr ? Array.from({ length: mr.to - mr.from + 1 }, (_, i) => mr.to - i) : [];
    const opt = (v, cur, label = v) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${label}</option>`;
    return `<h2>Find any car</h2><div class="sub">${CATALOG_COUNT.toLocaleString('en-US')} model-years from ${MAKE_LIST.length} makes, 1950–${GAME_YEAR}. Order from anywhere; it is delivered to your garage.</div>
      <input class="fld" data-in="q" placeholder="Search e.g. 1969 Camaro, Tesla, F-150" value="${f.q.replace(/"/g, '')}" autocomplete="off"/>
      <div class="fld3"><select class="fld" data-in="make">${opt('', f.make, 'Make')}${MAKE_LIST.map((m) => opt(m, f.make)).join('')}</select>
      <select class="fld" data-in="model" ${f.make ? '' : 'disabled'}>${opt('', f.model, 'Model')}${models.map((m) => opt(m.model, f.model, `${m.model} (${m.from}–${m.to > GAME_YEAR - 1 ? 'now' : m.to})`)).join('')}</select>
      <select class="fld" data-in="year" ${mr ? '' : 'disabled'}>${opt('', f.year, 'Year')}${years.map((y) => opt(y, f.year)).join('')}</select></div>
      <div id="findRes">${this.finderResults()}</div>`;
  }
  finderResults() {
    const f = this.find, e = this.G.eco;
    let list = [];
    if (f.make && f.model) {
      const mr = modelsOf(f.make).find((m) => m.model === f.model);
      const ys = f.year ? [+f.year] : mr ? [mr.to, Math.round((mr.from + mr.to) / 2), mr.from].filter((v, i, a) => a.indexOf(v) === i) : [];
      list = ys.map((y) => catalogSpec(catalogId(y, f.make, f.model))).filter(Boolean);
    } else if (f.make) list = modelsOf(f.make).slice(0, 30).map((m) => catalogSpec(catalogId(m.to, f.make, m.model))).filter(Boolean);
    else if (f.q.trim().length >= 2) list = searchCatalog(f.q, 24);
    if (!list.length) return f.q || f.make ? '<div class="sub">No matches. Try a make like "Chevrolet" or a model and year like "1967 Mustang".</div>' : '';
    return list.map((s) => `<div class="card"><div class="row"><div><h3>${s.year} ${s.make} ${s.model}</h3><div class="meta">${condPill(s.cond)} ${s.cls} · ${Math.round(s.top * 2.237)} mph top</div></div><div class="price">${money(s.price)}</div></div>
      <div class="btns"><button class="btn sm gold" data-a="findpick" data-id="${s.id}" ${e.state.cash < s.price ? 'disabled' : ''}>${e.state.cash < s.price ? 'Need ' + fmt(s.price - e.state.cash) + ' more' : 'Buy & deliver'}</button></div></div>`).join('');
  }
  onFinder(ev) {
    const k = ev.target.dataset?.in; if (!k) return;
    const f = this.find, v = ev.target.value;
    if (k === 'q') { f.q = v; f.make = ''; f.model = ''; f.year = ''; clearTimeout(this._ft); this._ft = setTimeout(() => { const r = $('findRes'); if (r) r.innerHTML = this.finderResults(); }, 160); return; }
    if (ev.type !== 'change') return;
    f[k] = v; if (k === 'make') { f.model = ''; f.year = ''; } if (k === 'model') f.year = '';
    if (k !== 'q') f.q = '';
    this.show('dealer', true);
  }
  tab_me() {
    const l = this.G.eco.state.look;
    return `<h2>Character</h2><div class="sub">Change your gender, face and body, skin tone, hair, clothes and height. Changes are free and show up instantly.</div>
      <div class="btns"><button class="btn gold" data-a="look">Open character creator</button></div>
      ${l ? `<div class="sub" style="margin-top:10px">Current: ${l.sex === 'f' ? 'Female' : 'Male'} · ${this.avatarLabel(l.avatar)}</div>` : ''}`;
  }
  avatarLabel(id) {
    const r = ROSTER.find((x) => x.id === id); if (!r) return id;
    const same = ROSTER.filter((x) => x.sex === r.sex);
    return `${r.role === 'business' ? 'Business' : r.role === 'police' ? 'Officer' : r.role === 'street' ? 'Street' : 'Casual'} ${same.indexOf(r) + 1}`;
  }

  tab_settings() {
    const G = this.G;
    const seg = (name, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button class="${v === cur ? 'on' : ''}" data-a="${name}" data-id="${v}">${l}</button>`).join('')}</div>`;
    return `<h2>Settings</h2>
      <div class="toggle"><span>Graphics</span>${seg('quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra 4K']], G.qualityName)}</div>
      <div class="toggle"><span>Music</span>${seg('music', [['on', 'On'], ['off', 'Off']], G.audio.music ? 'on' : 'off')}</div>
      <div class="toggle"><span>Sound effects</span>${seg('sfx', [['on', 'On'], ['off', 'Off']], G.audio.sfx ? 'on' : 'off')}</div>
      <div class="label">Save game</div>
      <div class="sub">Copy this code to keep your progress. Paste it later on the title screen or below.</div>
      <textarea id="saveCode" readonly>${G.eco.exportCode()}</textarea>
      <div class="btns"><button class="btn sm gold" data-a="copysave">Copy code</button></div>
      <div class="label">Load game</div>
      <textarea id="loadCode" placeholder="Paste a save code"></textarea>
      <div class="btns"><button class="btn sm dark" data-a="loadsave">Load</button></div>
      <div class="label">Controls</div>
      <div class="sub">WASD / arrows: move or drive · Shift: run · Space: jump or handbrake · E: enter or interact · H: horn · Tab or M: phone · drag mouse: camera · wheel: zoom. On touch screens use the joystick, drag to look and the on-screen buttons.</div>`;
  }

  onPhoneClick(ev) {
    const b = ev.target.closest('[data-a]'); if (!b) return;
    const G = this.G, a = b.dataset.a, id = b.dataset.id;
    G.audio.click();
    const res = (r) => { if (r && !r.ok && r.msg) this.err(r.msg); this.refreshSoon(); return r; };
    switch (a) {
      case 'drive': G.selectCar(id); this.togglePhone(false); break;
      case 'custom': this.openCustomize(id); break;
      case 'sellcar': this.confirm('Sell this vehicle?', `You'll receive about ${money(G.eco.carValue(G.eco.state.cars.find((c) => c.uid === id)))}.`, () => { const r = G.eco.sellCar(id); res(r); if (r.ok) G.refreshActiveCar(); }); break;
      case 'buycar': this.openBuyCar(id); break;
      case 'findpick': this.openBuyCar(id); break;
      case 'look': if (this.G.player.mode === 'drive') { this.err('Step out of the car first'); break; } if (this.G.inside) { this.err('Step outside first'); break; } this.togglePhone(false); this.G.creator.open('edit'); break;
      case 'gps': G.gpsTo(id); this.toast('GPS set'); if (this.tab === 'map') this.drawBigMap(); break;
      case 'gpslot': { const l = this.lotById(id); const it = G.world.interactables.find((i) => i.lot === l); G.setGPS(it.pos.x, it.pos.z, l.sale.name); this.toast('GPS set · ' + l.sale.name); break; }
      case 'use': { const r = this.G.eco.useItem(id); if (r.ok) this.toast('Used ' + r.name); res(r); break; }
      case 'sellasset': { const r = this.G.eco.sellAsset(+id); if (r.ok) this.toast('Sold for ' + money(r.v)); res(r); break; }
      case 'wear': { const [t, iid] = id.split(':'); const i = itemById(t, iid); this.G.eco.state.outfit = i.fx.outfit; this.G.applyOutfit(); res({ ok: true }); break; }
      case 'cleargps': G.gps = null; this.drawBigMap(); break;
      case 'manage': this.openLot(this.lotById(id)); break;
      case 'course': this.openCourse(id); break;
      case 'startgig': G.startGig(); this.togglePhone(false); break;
      case 'cancelgig': G.gig = null; this.refreshSoon(); break;
      case 'quality': G.setQuality(id); this.refreshSoon(); break;
      case 'music': G.audio.setMusic(id === 'on'); this.refreshSoon(); break;
      case 'sfx': G.audio.setSfx(id === 'on'); this.refreshSoon(); break;
      case 'copysave': { const t = $('saveCode'); t.select(); navigator.clipboard?.writeText(t.value).then(() => this.toast('Save code copied'), () => this.toast('Select the code and copy it manually')); break; }
      case 'loadsave': if (G.loadSave($('loadCode').value)) this.toast('Save loaded'); else this.err('That save code is not valid'); this.refreshSoon(); break;
    }
  }

  // ---------------- modals ----------------
  modal(html) { if (!/<h2>Character<\/h2>/.test(html)) { $('modal').classList.remove('side'); this.G.lookCam = false; } $('modalCard').innerHTML = html; $('modal').classList.remove('hidden'); }
  closeModal() { $('modal').classList.add('hidden'); $('modal').classList.remove('side'); this.G.lookCam = false; this._modalCb = null; this.G.onModalClose?.(); }
  confirm(title, text, ok) {
    this._confirm = ok;
    this.modal(`<h2>${title}</h2><p>${text}</p><div class="btns"><button class="btn gold sm" data-m="ok">Confirm</button><button class="btn dark sm" data-m="close">Cancel</button></div>`);
  }
  openBuyCar(id) {
    const s = vehicleById(id), e = this.G.eco;
    const owned = e.state.cars.some((c) => c.id === id);
    this.modal(`<h2>${s.year} ${s.make} ${s.model}</h2><p>${condPill(s.cond)} ${s.body} · ${owned ? 'You already own one — buying adds another to your garage.' : 'Ordered online and delivered to your garage instantly.'}${s.catalog ? ` · ${s.cls} · original MSRP ${money(s.msrp)}` : ''}</p>
      ${this.statBars(s)}
      <p style="margin-top:12px">Price <b class="price">${money(s.price)}</b> · you have ${money(e.state.cash)}</p>
      <div class="btns"><button class="btn gold sm" data-m="buycar" data-id="${id}" ${e.state.cash < s.price ? 'disabled' : ''}>Buy for ${fmt(s.price)}</button><button class="btn dark sm" data-m="close">Close</button></div>`);
  }
  // ---------------- retail ----------------
  openShop(secId) {
    const G = this.G, shop = G.shop; if (!shop) return;
    this._shopSec = secId;
    const sec = (CATALOG[shop.type] || []).find((x) => x.id === secId) || CATALOG[shop.type]?.[0];
    const rows = sec.items.map((i) => {
      const q = shop.cart[i.id] || 0, price = i.price * (1 - shop.discount);
      const fx = [i.fx.energy > 0 ? `+${i.fx.energy}% energy` : '', i.desc].filter(Boolean).join(' · ');
      return `<div class="shop-item"><span>${i.name}<small>${fx}</small></span><span class="qty"><span class="price">${money2(price)}</span><button class="btn sm dark" data-m="cart" data-id="${i.id}" data-d="-1" ${q ? '' : 'disabled'}>−</button><b>${q}</b><button class="btn sm gold" data-m="cart" data-id="${i.id}" data-d="1">+</button></span></div>`;
    }).join('');
    const q = G.eco.quote(shop.type, shop.cart, shop.discount);
    const lid = String(shop.type).startsWith('b_') ? shop.type.slice(2) : (shop.id || ''), lu = logoUrl(lid);
    this.modal(`${lu ? `<img class="shop-logo" src="${lu}" alt="${shop.name}" style="${LOGO[lid] && !LOGO[lid].mono ? 'background:#fff;padding:4px 8px;border-radius:6px' : 'filter:brightness(0) invert(1)'}"/>` : ''}<h2>${shop.name} · ${sec.name}</h2><p>${shop.discount ? 'Owner discount 50% · ' : ''}Add items to your cart, then pay at the register.</p>${rows}
      <p style="margin-top:12px">Cart subtotal <b class="price">${money2(q.sub)}</b> · you have ${money(G.eco.state.cash)}</p>
      <div class="btns"><button class="btn dark sm" data-m="close">Keep shopping</button></div>`);
  }
  openCheckout() {
    const G = this.G, shop = G.shop, e = G.eco;
    const lines = Object.entries(shop.cart).map(([id, n]) => { const i = itemById(shop.type, id); return `<div><span>${n} × ${i.name.slice(0, 26)}</span><span>${money2(i.price * n * (1 - shop.discount))}</span></div>`; }).join('');
    if (!lines) { this.modal(`<h2>Register</h2><p>Your cart is empty. Walk up to a shelf or the menu to pick something out.</p><div class="btns"><button class="btn dark sm" data-m="close">OK</button></div>`); return; }
    const q = e.quote(shop.type, shop.cart, shop.discount);
    this.modal(`<h2>Checkout · ${shop.name}</h2><div class="receipt">${lines}<hr/>${shop.discount ? '<div><span>Owner discount</span><span>-50%</span></div>' : ''}<div><span>Subtotal</span><span>${money2(q.sub)}</span></div><div><span>Sales tax 8.25%</span><span>${money2(q.tax)}</span></div><div><b>Total</b><b>${money2(q.total)}</b></div></div>
      <div class="btns"><button class="btn gold sm" data-m="pay" ${e.state.cash < q.total ? 'disabled' : ''}>Pay ${money2(q.total)}</button><button class="btn dark sm" data-m="emptycart">Empty cart</button><button class="btn dark sm" data-m="close">Back</button></div>`);
  }
  openPump(p) {
    const e = this.G.eco, c = e.activeCar(), r = e.fuelQuote('regular'), pr = e.fuelQuote('premium');
    const s = vehicleById(c.id);
    this.modal(`<h2>${p.store.name} · Pump</h2><p>${s.year} ${s.make} ${s.model} · tank ${Math.round(c.fuel)}% (${(c.fuel / 100 * FUEL.tankGal).toFixed(1)} of ${FUEL.tankGal} gal)</p>
      <div class="shop-item"><span>Regular 87<small>${r.gal.toFixed(2)} gal × $${FUEL.regular}</small></span><button class="btn sm gold" data-m="fuel" data-id="regular" ${r.gal < 0.05 ? 'disabled' : ''}>Fill ${money2(r.cost)}</button></div>
      <div class="shop-item"><span>Premium 93<small>${pr.gal.toFixed(2)} gal × $${FUEL.premium}</small></span><button class="btn sm gold" data-m="fuel" data-id="premium" ${pr.gal < 0.05 ? 'disabled' : ''}>Fill ${money2(pr.cost)}</button></div>
      <p class="sub">Snacks, coffee and car care are inside the store.</p>
      <div class="btns"><button class="btn dark sm" data-m="close">Done</button></div>`);
  }
  openCustomize(uid, keep) {
    this.custUid = uid;
    const e = this.G.eco, c = e.state.cars.find((x) => x.uid === uid), s = vehicleById(c.id);
    const g = this.custGroup || 'paint';
    const card = $('modalCard'), sc = keep ? card.scrollTop : 0;
    const opt = (field, list, cur = c[field]) => list.map((o) => `<button class="opt ${cur === o.id ? 'on' : ''}" data-m="cust" data-f="${field}" data-id="${o.id}"><span>${o.name}</span><span class="price">${cur === o.id ? 'Installed' : o.price ? money(o.price) : 'Free'}</span></button>`).join('');
    const mod = (id) => { const m = MODS.find((x) => x.id === id); return `<div class="label">${m.name}</div>` + opt(id, m.opts, c[id] || 'stock'); };
    const color = (f, cur, presets, none) => `<div class="label">${COLOR_MODS[f].name} · ${money(COLOR_MODS[f].price)}</div>
      <div class="colorrow"><input type="color" data-cf="${f}" value="${cur || '#888888'}"/><span>Any colour${cur ? ' · current ' + cur : ''}</span></div>
      <div class="swatches">${none ? `<button class="sw sq ${!cur ? 'on' : ''}" title="${none}" style="background:repeating-linear-gradient(45deg,#333 0 4px,#555 4px 8px)" data-m="cust" data-f="${f}" data-id=""></button>` : ''}${presets.map((p) => `<button class="sw ${cur === p.hex ? 'on' : ''}" title="${p.name}" style="background:${p.hex}" data-m="cust" data-f="${f}" data-id="${p.hex}"></button>`).join('')}</div>`;
    const rimP = [['Silver', '#c9ccd1'], ['Gunmetal', '#4a4d52'], ['Gloss black', '#121212'], ['Bronze', '#8c6a3a'], ['Gold', '#c9a24a'], ['White', '#eeeeee'], ['Red', '#c8102e'], ['Candy blue', '#1f4fd6']].map(([name, hex]) => ({ name, hex }));
    const calP = [['Red', '#d01010'], ['Yellow', '#f2c200'], ['Blue', '#1f5bd6'], ['Orange', '#f06a0a'], ['Green', '#2fbf4a'], ['Black', '#151515'], ['Silver', '#bfc3c8']].map(([name, hex]) => ({ name, hex }));
    const glowP = [['Ice blue', '#00e5ff'], ['Purple', '#9b30ff'], ['Hot pink', '#ff2db4'], ['Red', '#ff1a1a'], ['Green', '#1aff6a'], ['White', '#ffffff'], ['Amber', '#ffb020']].map(([name, hex]) => ({ name, hex }));
    let body = '';
    if (g === 'paint') body = color('paint', c.paint, PAINTS) + `<div class="label">Finish</div>${opt('finish', FINISHES)}<div class="label">Body kit & aero</div>${opt('kit', BODYKITS)}` + mod('chromeDel');
    if (g === 'wheels') body = `<div class="label">Rims</div>${opt('wheels', WHEELS)}` + color('rimColor', c.rimColor, rimP, 'Factory finish') + mod('wsize') + mod('tires') + mod('ride') + color('caliper', c.caliper, calP, 'Factory calipers');
    if (g === 'lights') body = `<div class="label">Window tint</div>${opt('tint', TINTS)}` + mod('lights') + color('glow', c.glow, glowP, 'No underglow') +
      `<div class="label">License plate · ${money(COLOR_MODS.plate.price)}</div><div class="colorrow"><input class="fld" style="margin:0;text-transform:uppercase" id="plateIn" maxlength="8" placeholder="TEXAS" value="${c.plate || ''}"/><button class="btn sm gold" data-m="plate">Apply</button></div>`;
    if (g === 'interior') body = mod('interior');
    if (g === 'perf') body = ['engine', 'induction', 'nitrous', 'exhaust', 'trans', 'drive', 'susp', 'brakes', 'weight'].map(mod).join('');
    const st = carStats(s, c);
    const seg = [['paint', 'Paint & body'], ['wheels', 'Wheels & tires'], ['lights', 'Lights & glass'], ['interior', 'Interior'], ['perf', 'Performance']].map(([id, n]) => `<button class="${g === id ? 'on' : ''}" data-m="cgroup" data-id="${id}">${n}</button>`).join('');
    this.modal(`<h2>Mod shop</h2><p>${s.year} ${s.make} ${s.model} · cash ${money(e.state.cash)} · value ${money(e.carValue(c))}</p>
      ${this.statBars({ top: st.top, accel: st.accel, handling: st.grip, brake: st.brake })}
      <div class="seg">${seg}</div>${body}
      <div class="btns"><button class="btn dark sm" data-m="close">Done</button></div>`);
    if (keep) $('modalCard').scrollTop = sc;
  }
  // ---------- character creator ----------
  openCharacter(keep) {
    const G = this.G, st = G.eco.state;
    if (!st.look) { const av = G.playerAvatar(), r = ROSTER.find((x) => x.id === av) || ROSTER[1]; st.look = { sex: r.sex, avatar: r.id, height: 1 }; }
    const l = st.look, card = $('modalCard'), sc = keep ? card.scrollTop : 0;
    const sw = (f, list, none = 'Original') => `<div class="swatches"><button class="sw sq ${!l[f] ? 'on' : ''}" title="${none}" style="background:repeating-linear-gradient(45deg,#333 0 4px,#555 4px 8px)" data-m="lk" data-f="${f}" data-id=""></button>${list.map((p) => { const hex = p.hex || p; return `<button class="sw ${l[f] === hex ? 'on' : ''}" title="${p.name || hex}" style="background:${hex}" data-m="lk" data-f="${f}" data-id="${hex}"></button>`; }).join('')}</div>`;
    const cloth = (f, name) => `<div class="label">${name}</div><div class="colorrow"><input type="color" data-lc="${f}" value="${l[f] || '#555555'}"/><span>Any colour</span></div>${sw(f, CLOTH_COLORS)}`;
    const avs = ROSTER.filter((r) => r.sex === l.sex && r.role !== 'police').map((r) => `<button class="${l.avatar === r.id ? 'on' : ''}" data-m="lkav" data-id="${r.id}">${this.avatarLabel(r.id)}</button>`).join('');
    document.getElementById('modal').classList.add('side');
    this.modal(`<h2>Character</h2><p>Free · changes apply instantly. Recolouring keeps the scanned fabric and skin detail.</p>
      <div class="label">Gender</div><div class="seg"><button class="${l.sex === 'm' ? 'on' : ''}" data-m="lksex" data-id="m">Male</button><button class="${l.sex === 'f' ? 'on' : ''}" data-m="lksex" data-id="f">Female</button></div>
      <div class="label">Face, hair style & outfit</div><div class="avs">${avs}</div>
      <div class="label">Skin tone</div>${sw('skin', SKIN_TONES)}
      <div class="label">Hair colour</div>${sw('hair', HAIR_COLORS)}
      <div class="seg"><button class="${l.bald ? 'on' : ''}" data-m="lkbool" data-id="bald">Shaved head</button><button class="${l.cap ? 'on' : ''}" data-m="lkbool" data-id="cap">Cap</button><button class="${l.chain ? 'on' : ''}" data-m="lkbool" data-id="chain">Gold chain</button></div>
      ${cloth('top', 'Top / shirt / jacket')}${cloth('bottom', 'Pants / shorts / skirt')}${cloth('shoes', 'Shoes')}
      <div class="label">Height · ${Math.round(170 * (l.height || 1) + (l.sex === 'm' ? 8 : 0))} cm</div><input type="range" class="fld" data-lh="1" min="0.92" max="1.08" step="0.01" value="${l.height || 1}"/>
      <div class="btns"><button class="btn gold sm" data-m="close">Done</button><button class="btn dark sm" data-m="lkreset">Reset colours</button></div>`);
    if (keep) $('modalCard').scrollTop = sc;
    G.lookCam = true;
  }
  applyLook(keep = true) { this.G.applyOutfit(); this.openCharacter(keep); }
  onModalInput(ev, committed) {
    const t = ev.target, e = this.G.eco;
    if (t.dataset.cf && committed) { const r = e.customize(this.custUid, t.dataset.cf, t.value); if (!r.ok) this.err(r.msg); else { this.G.refreshActiveCar(this.custUid); this.openCustomize(this.custUid, true); } }
    if (t.dataset.lc && committed) { e.state.look[t.dataset.lc] = t.value; this.applyLook(); }
    if (t.dataset.lh && committed) { e.state.look.height = +t.value; this.applyLook(); }
  }
  openLot(lot) {
    const G = this.G, e = G.eco, s = lot.sale, info = e.propInfo(lot), isBiz = s.type === 'business';
    const names = UPGRADE_NAMES[isBiz ? 'business' : s.type === 'home' ? 'home' : 'commercial'];
    const req = e.requiredLevel(s);
    const tip = isBiz && s.biz?.teach
      ? `<div class="card" style="margin:10px 0;padding:10px 12px;background:rgba(234,179,8,.08);border:1px solid rgba(234,179,8,.25)"><div class="meta"><b>Business lesson</b><br/>${s.biz.teach}</div></div>`
      : '';
    let body = '';
    if (!info.owned) {
      const est = isBiz ? e.bizHourly(lot, 0) : null;
      const margin = est ? Math.round((est.net / Math.max(1, est.rev)) * 100) : 0;
      body = `<p>${isBiz ? `Revenue ${money(est.rev)}/hr · costs ${money(est.cost)}/hr · net <b>${money(est.net)}/hr</b> <span class="meta">(~${margin}% margin)</span>` : `Rental income about <b>${money(e.rentHourly(lot, 0))}/hr</b>`}</p>
        ${tip}
        <p>Requires Academy level ${req}${e.level < req ? ' — you are level ' + e.level : ''}.</p>
        <p style="margin-top:8px">Price <b class="price">${money(s.price)}</b> · you have ${money(e.state.cash)}</p>
        <div class="btns"><button class="btn gold sm" data-m="buylot" data-id="${s.id}" ${e.state.cash < s.price || e.level < req ? 'disabled' : ''}>Buy for ${fmt(s.price)}</button><button class="btn dark sm" data-m="close">Close</button></div>`;
    } else {
      const inc = isBiz ? e.bizHourly(lot, info.level) : null;
      const margin = inc ? Math.round((inc.net / Math.max(1, inc.rev)) * 100) : 0;
      const next = info.level < 5 ? names[info.level] : null;
      const cost = next ? e.upgradeCost(lot, info.level) : 0;
      body = `<p>${isBiz ? `Revenue ${money(inc.rev)}/hr · costs ${money(inc.cost)}/hr · net <b>${money(inc.net)}/hr</b> <span class="meta">(~${margin}% margin)</span> · lifetime ${money(e.state.biz[s.id].earned)}` : `Rent <b>${money(e.rentHourly(lot, info.level))}/hr</b>`}</p>
        ${tip}
        <div class="label">Upgrades ${info.level}/5</div>
        ${names.map((n, i) => `<div class="opt ${i < info.level ? 'on' : ''}"><span>${i + 1}. ${n}</span><span class="price">${i < info.level ? 'Done' : money(e.upgradeCost(lot, i))}</span></div>`).join('')}
        <p style="margin-top:8px">Value ${money(e.lotValue(lot, info.level))}</p>
        <div class="btns">${next ? `<button class="btn gold sm" data-m="uplot" data-id="${s.id}" ${e.state.cash < cost ? 'disabled' : ''}>Build: ${next} · ${fmt(cost)}</button>` : '<span class="pill own">Fully upgraded</span>'}
        <button class="btn red sm" data-m="selllot" data-id="${s.id}">Sell</button><button class="btn dark sm" data-m="close">Close</button></div>`;
    }
    this.modal(`<h2>${s.name}</h2>${body}`);
  }
  openCourse(id) {
    const c = COURSES.find((x) => x.id === id);
    this.quiz = { id, answers: {} };
    this.modal(`<h2>${c.title}</h2><p>${c.lesson}</p>${c.quiz.map((q, qi) => `<div class="q"><h4>${qi + 1}. ${q.q}</h4>${q.a.map((a, ai) => `<button class="opt" data-m="ans" data-q="${qi}" data-id="${ai}">${a}</button>`).join('')}</div>`).join('')}
      <div class="btns"><button class="btn gold sm" data-m="submit">Submit answers</button><button class="btn dark sm" data-m="close">Close</button></div>`);
  }
  onModalClick(ev) {
    const b = ev.target.closest('[data-m]'); if (!b) return;
    const G = this.G, e = G.eco, m = b.dataset.m, id = b.dataset.id;
    G.audio.click();
    const fail = (r) => { if (!r.ok) this.err(r.msg || 'Not possible'); return r.ok; };
    switch (m) {
      case 'close': this.closeModal(); break;
      case 'cart': { const sh = G.shop; const n = (sh.cart[id] || 0) + (+b.dataset.d); if (n > 0) sh.cart[id] = Math.min(20, n); else delete sh.cart[id]; G.audio.click(); this.openShop(this._shopSec); break; }
      case 'emptycart': G.shop.cart = {}; this.closeModal(); this.toast('Cart emptied'); break;
      case 'pay': { const sh = G.shop; if (!sh) { this.closeModal(); break; } const r = e.checkout(sh.type, sh.cart, sh.discount, sh.name); if (fail(r)) { sh.cart = {}; this.closeModal(); G.audio.cash?.(); this.toast(`Paid ${money2(r.total)} at ${sh.name}`); for (const n of r.notes) this.toast(n); G.afterRetail(r); } break; }
      case 'fuel': { const r = e.refuel(id); if (fail(r)) { this.closeModal(); this.toast(`Filled ${r.gal.toFixed(1)} gal · ${money2(r.cost)}`); } break; }
      case 'ok': { const f = this._confirm; this.closeModal(); f && f(); break; }
      case 'buycar': { const r = e.buyCar(id); if (fail(r)) { this.closeModal(); this.toast('Added to your garage. Select it from the phone Garage.'); G.onCarBought?.(r.car); } break; }
      case 'cust': { const r = e.customize(this.custUid, b.dataset.f, id); if (fail(r)) { G.refreshActiveCar(this.custUid); this.openCustomize(this.custUid, true); } break; }
      case 'cgroup': this.custGroup = id; this.openCustomize(this.custUid); break;
      case 'plate': { const r = e.customize(this.custUid, 'plate', $('plateIn').value); if (fail(r)) { G.refreshActiveCar(this.custUid); this.openCustomize(this.custUid, true); this.toast('Plate registered'); } break; }
      case 'lk': { const l = e.state.look; if (id) l[b.dataset.f] = id; else delete l[b.dataset.f]; if (b.dataset.f === 'hair' && id) delete l.bald; this.applyLook(); break; }
      case 'lkav': e.state.look.avatar = id; this.applyLook(); break;
      case 'lksex': { const l = e.state.look; if (l.sex !== id) { l.sex = id; l.avatar = ROSTER.find((r) => r.sex === id).id; } this.applyLook(); break; }
      case 'lkbool': { const l = e.state.look; l[id] = !l[id]; this.applyLook(); break; }
      case 'lkreset': { const l = e.state.look; e.state.look = { sex: l.sex, avatar: l.avatar, height: l.height }; this.applyLook(); break; }
      case 'buylot': { const l = this.lotById(id); if (fail(e.buyLot(l))) { G.onLotChanged(l); this.openLot(l); } break; }
      case 'uplot': { const l = this.lotById(id); if (fail(e.upgradeLot(l))) { G.onLotChanged(l); this.openLot(l); } break; }
      case 'selllot': { const l = this.lotById(id); this.confirm(`Sell ${l.sale.name}?`, `You'll receive ${money(e.lotValue(l, e.propInfo(l).level))}. Upgrades are included in the sale price.`, () => { e.sellLot(l); G.onLotChanged(l); }); break; }
      case 'ans': { const q = b.dataset.q; this.quiz.answers[q] = +id; b.parentElement.querySelectorAll('.opt').forEach((o) => o.classList.toggle('on', o === b)); break; }
      case 'submit': {
        const c = COURSES.find((x) => x.id === this.quiz.id);
        if (Object.keys(this.quiz.answers).length < c.quiz.length) { this.err('Answer every question first'); break; }
        let score = 0;
        c.quiz.forEach((q, qi) => {
          const opts = $('modalCard').querySelectorAll(`[data-q="${qi}"]`);
          opts.forEach((o, ai) => { o.classList.remove('on'); if (ai === q.c) o.classList.add('right'); else if (ai === this.quiz.answers[qi]) o.classList.add('wrong'); o.disabled = true; });
          if (this.quiz.answers[qi] === q.c) score++;
        });
        const r = e.completeCourse(c.id, score);
        b.outerHTML = `<p><b>${score}/3 correct · ${r.passed ? 'Passed' : 'Not passed — review the lesson and try again'}</b></p>`;
        this.refreshSoon();
        break;
      }
    }
  }
}
