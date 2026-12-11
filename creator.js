// Bitmoji-style avatar creator: the game's opening page and the in-game Character screen.
// Live 3D avatar in a pastel studio, category rail, big swatches, brand closet with try-on.
import { ROSTER, loadPerson, personReady } from './humans.js';
import { SKIN_TONES, HAIR_COLORS, CLOTH_COLORS } from './looks.js';
import { BRANDS, MALLS, brandById, SLOT_KEYS } from './brands.js';
import { logoUrl, LOGO } from './logos.js';
const light = (hex) => { const h = (hex || '#fff').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) > 140; };
const lgStyle = (b) => (LOGO[b.id] && !LOGO[b.id].mono ? '' : `filter:brightness(0)${light(b.ink) ? ' invert(1)' : ''}`);
const chipBg = (b) => (LOGO[b.id] && !LOGO[b.id].mono ? '#ffffff' : b.color);
const logoTag = (b, cls = '') => { const u = logoUrl(b.id); return u ? `<img class="lg ${cls}" src="${u}" alt="${b.name}" style="${lgStyle(b)}"/>` : `<b class="lgt">${b.name}</b>`; };

const $ = (id) => document.getElementById(id);
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const ICON = {
  body: '<path d="M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm-5 8h10l-1 5h-2l-.5 5h-3L10 16H8l-1-5Z"/>',
  skin: '<path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11Z"/>',
  hair: '<path d="M5 13c0-5 3-9 7-9s7 4 7 9c0 3-1 6-2 7-.5-3-1-6-2-7-2 1-4 1.5-6 1-1 1.5-1.5 3.5-2 6-1-1-2-4-2-7Z"/>',
  top: '<path d="M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 5.5 8 4Z"/>',
  bottom: '<path d="M7 3h10l1 18h-4l-2-11-2 11H6L7 3Z"/>',
  shoes: '<path d="M3 14c2 0 4-1 5-4l3 1c1 2 3 3 6 3.5 2 .3 4 1 4 3.5H3v-4Z"/>',
  face: '<path d="M12 3c-4 0-6.5 3-6.5 7.2 0 2.6 1 4.8 2.6 6.2L9 21h6l.9-4.6c1.6-1.4 2.6-3.6 2.6-6.2C18.5 6 16 3 12 3Zm-2.6 7.6a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Zm5.2 0a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2ZM9.8 14h4.4c-.4 1-1.2 1.6-2.2 1.6S10.2 15 9.8 14Z"/>',
  extras: '<path d="M4 13c0-4 3.6-7 8-7s8 3 8 7H4Zm-1 1h18v2H3v-2Z"/>',
  brands: '<path d="M6 7h12l1 13H5L6 7Zm3 0a3 3 0 0 1 6 0h-1.6a1.4 1.4 0 0 0-2.8 0H9Z"/>',
};
const CATS = [['body', 'Body'], ['face', 'Face'], ['skin', 'Skin'], ['hair', 'Hair'], ['top', 'Tops'], ['bottom', 'Bottoms'], ['shoes', 'Shoes'], ['extras', 'Bling'], ['brands', 'Brands']];
const FOCUS = { body: 'body', face: 'face', skin: 'face', hair: 'face', top: 'upper', bottom: 'legs', shoes: 'legs', extras: 'face', brands: 'body' };
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const roleName = (r, i) => `${r.role === 'business' ? 'Business' : r.role === 'street' ? 'Street' : 'Casual'} ${i + 1}`;

export class Creator {
  constructor(G) {
    this.G = G; this.el = $('creator'); this.cat = 'body'; this.brand = BRANDS[0].id; this.mode = 'open'; this.thumbs = {};
    this.el.addEventListener('click', (e) => this.onClick(e));
    this.el.addEventListener('input', (e) => this.onInput(e, false));
    this.el.addEventListener('change', (e) => this.onInput(e, true));
    // drag the stage to spin the avatar
    let drag = null;
    this.el.addEventListener('pointerdown', (e) => { if (e.target.id === 'crStage') { drag = e.clientX; e.target.setPointerCapture?.(e.pointerId); } });
    this.el.addEventListener('pointermove', (e) => { if (drag != null) { G.studioSpin += (e.clientX - drag) * 0.012; drag = e.clientX; } });
    const end = () => { drag = null; };
    this.el.addEventListener('pointerup', end); this.el.addEventListener('pointercancel', end);
  }
  get look() {
    const st = this.G.eco.state;
    if (!st.look) { const av = this.G.playerAvatar(), r = ROSTER.find((x) => x.id === av) || ROSTER[1]; st.look = { sex: r.sex, avatar: r.id, height: 1 }; }
    return st.look;
  }
  isOpen() { return !this.el.classList.contains('hidden'); }
  open(mode = 'edit') {
    this.mode = mode; this.saved = JSON.parse(JSON.stringify(this.look));
    this.el.classList.remove('hidden');
    this.G.openStudio();
    this.render();
  }
  close() {
    this.returnTryOns();
    this.el.classList.add('hidden');
    this.G.closeStudio();
    this.G.applyOutfit();
  }
  owned(key) { return this.G.eco.state.wardrobe.includes(key); }
  // pieces that were only tried on go back on the rack
  returnTryOns() {
    const l = this.look, w = l.worn || {}, sv = this.saved || {}; let back = false;
    for (const [f, keys] of Object.entries(SLOT_KEYS)) if (w[f] && !this.owned(w[f])) {
      back = true; delete w[f];
      for (const k of keys) { if (sv[k] !== undefined) l[k] = sv[k]; else delete l[k]; }
      if (sv.worn?.[f]) w[f] = sv.worn[f];
    }
    if (back) this.G.ui.toast('Tried-on brand pieces went back on the rack · buy them in the store to keep them');
  }
  apply() { this.G.applyOutfit(); this.render(true); }

  // ---------- render ----------
  render(keep) {
    const l = this.look, cat = this.cat;
    this.G.studioFocus = FOCUS[cat];
    const body = this['cat_' + cat]();
    const rail = CATS.map(([id, n]) => `<button class="cr-cat ${cat === id ? 'on' : ''}" data-c="cat" data-id="${id}">${icon(id)}<span>${n}</span></button>`).join('');
    const top = this.mode === 'open'
      ? `<div class="cr-brand">BILLIONAIRE <span>CITY</span></div><div class="cr-tag">Create your avatar</div><button class="cr-ghost" data-c="load">Load save code</button>`
      : `<div class="cr-brand">YOUR <span>AVATAR</span></div><div class="cr-tag">Free to change anytime</div>`;
    const scroll = keep ? $('crBody')?.scrollTop || 0 : 0, rs = keep ? $('crRail')?.scrollLeft || 0 : 0;
    this.el.innerHTML = `<div class="cr-top">${top}</div>
      <div id="crStage" class="cr-stage"><div class="cr-hint">Drag to spin</div><div id="crLoading" class="cr-loading ${this.G.avatarLoaded() ? 'hidden' : ''}">Loading scanned character…</div></div>
      <div id="crPanel" class="cr-panel">
        <div id="crRail" class="cr-rail">${rail}</div>
        <div id="crBody" class="cr-body">${body}</div>
        <div class="cr-foot"><button class="cr-btn alt" data-c="random">${icon('skin').replace('viewBox', 'class="dice" viewBox')}Randomize</button>
        <button class="cr-btn go" data-c="${this.mode === 'open' ? 'start' : 'done'}">${this.mode === 'open' ? (this.G.restored ? 'Continue' : 'Save & start') : 'Save & close'}</button></div>
      </div>`;
    if (keep) { $('crBody').scrollTop = scroll; $('crRail').scrollLeft = rs; }
    if (cat === 'body' || cat === 'face') this.fillThumbs(cat === 'face');
  }
  swatches(field, list, opts = {}) {
    const l = this.look, cur = l[field];
    const none = opts.none === false ? '' : `<button class="cr-sw none ${!cur ? 'on' : ''}" data-c="set" data-f="${field}" data-v="" title="Original"><span>Original</span></button>`;
    return `<div class="cr-sws">${none}${list.map((p) => { const hex = p.hex || p; return `<button class="cr-sw ${cur === hex ? 'on' : ''}" style="--c:${hex}" data-c="set" data-f="${field}" data-v="${hex}" title="${p.name || hex}"></button>`; }).join('')}
      <label class="cr-sw pick" title="Any colour"><input type="color" data-cf="${field}" value="${cur || '#777777'}"/><span>+</span></label></div>`;
  }
  cat_body() {
    const l = this.look;
    const list = ROSTER.filter((r) => r.sex === l.sex && r.role !== 'police');
    const tiles = list.map((r, i) => `<button class="cr-face ${l.avatar === r.id ? 'on' : ''}" data-c="avatar" data-id="${r.id}"><span class="ph" data-th="${r.id}">${this.thumbs[r.id] ? `<img src="${this.thumbs[r.id]}" alt=""/>` : icon('body')}</span><small>${roleName(r, i)}</small></button>`).join('');
    const cm = Math.round(170 * (l.height || 1) + (l.sex === 'm' ? 8 : 0));
    return `<h3>Gender</h3><div class="cr-seg"><button class="${l.sex === 'm' ? 'on' : ''}" data-c="sex" data-id="m">Male</button><button class="${l.sex === 'f' ? 'on' : ''}" data-c="sex" data-id="f">Female</button></div>
      <h3>Face & body <small>each one is a full-body 3D scan with its own face and hair style</small></h3><div class="cr-faces">${tiles}</div>
      <h3>Height <small>${cm} cm · ${Math.floor(cm / 30.48)}′${Math.round((cm / 2.54) % 12)}″</small></h3><input class="cr-range" type="range" data-ch="1" min="0.92" max="1.08" step="0.01" value="${l.height || 1}"/>`;
  }
  cat_face() {
    const l = this.look, own = !l.face || l.face === l.avatar;
    const list = ROSTER.filter((r) => r.sex === l.sex && r.role !== 'police');
    const tiles = list.map((r, i) => { const on = own ? r.id === l.avatar : l.face === r.id; return `<button class="cr-face ${on ? 'on' : ''}" data-c="face" data-id="${r.id}"><span class="ph" data-th="${r.id}">${this.thumbs[r.id] ? `<img src="${this.thumbs[r.id]}" alt=""/>` : icon('face')}</span><small>${r.id === l.avatar ? 'Own face' : 'Face ' + (i + 1)}</small></button>`; }).join('');
    return `<h3>Face <small>put any scanned face and hair on your body and outfit</small></h3><div class="cr-faces">${tiles}</div>
      <p class="cr-note">Faces load as you tap them. Skin tone and hair colour from the Skin and Hair tabs apply to whichever face you choose.</p>`;
  }
  cat_skin() { return `<h3>Skin tone</h3>${this.swatches('skin', SKIN_TONES)}`; }
  cat_hair() {
    const l = this.look;
    return `<h3>Hair colour</h3>${this.swatches('hair', HAIR_COLORS)}
      <h3>Style</h3><div class="cr-seg"><button class="${!l.bald ? 'on' : ''}" data-c="bald" data-id="0">Keep hair</button><button class="${l.bald ? 'on' : ''}" data-c="bald" data-id="1">Shaved head</button></div>
      <p class="cr-note">Hair style comes with the face you pick under Body.</p>`;
  }
  cat_top() { return `<h3>Top, shirt or jacket</h3>${this.swatches('top', CLOTH_COLORS)}${this.brandRow('top')}`; }
  cat_bottom() { return `<h3>Pants, shorts or skirt</h3>${this.swatches('bottom', CLOTH_COLORS)}${this.brandRow('bottom')}`; }
  cat_shoes() { return `<h3>Shoes</h3>${this.swatches('shoes', CLOTH_COLORS)}${this.brandRow('shoes')}`; }
  cat_extras() {
    const l = this.look;
    const seg = (c, opts, cur) => `<div class="cr-seg">${opts.map(([v, n]) => `<button class="${(cur || '') === v ? 'on' : ''}" data-c="${c}" data-id="${v}">${n}</button>`).join('')}</div>`;
    const metals = [['gold', 'Yellow gold'], ['white', 'White gold'], ['rose', 'Rose gold']];
    return `<h3>Cap</h3>${seg('cap', [['', 'No cap'], ['1', 'Baseball cap']], l.cap ? '1' : '')}
      ${l.cap ? this.swatches('capColor', CLOTH_COLORS) : ''}
      <h3>Glasses</h3>${seg('glasses', [['', 'None'], ['aviator', 'Aviator'], ['wayfarer', 'Wayfarer'], ['round', 'Round'], ['square', 'Square'], ['sport', 'Sport'], ['cateye', 'Cat-eye']], l.glasses)}
      ${l.glasses ? `<h3>Frame</h3>${this.swatches('frame', ['#111111', '#5a3a1e', '#d4af37', '#cfd3d6', '#f4f4f2', '#c8102e', '#d0578f'])}<h3>Lens</h3>${seg('lens', [['#1c2228', 'Dark'], ['#2e3b2a', 'G-15'], ['#5a3b22', 'Brown'], ['#3b6ea8', 'Blue mirror'], ['clear', 'Clear']], l.lens || '#1c2228')}` : ''}
      <h3>Chain</h3>${seg('chain', [['', 'None'], ['rope', 'Rope'], ['cuban', 'Cuban link'], ['figaro', 'Figaro'], ['tennis', 'Tennis'], ['iced', 'Iced pendant']], typeof l.chain === 'string' ? l.chain : l.chain ? 'rope' : '')}
      ${l.chain ? seg('metal', metals, l.metal || 'gold') : ''}
      <h3>Watch</h3>${seg('watch', [['', 'None'], ['steel', 'Steel'], ['gold', 'Gold'], ['rose', 'Rose gold'], ['iced', 'Iced out']], l.watch ? (l.watch === 'iced' ? 'iced' : l.watchMetal || 'steel') : '')}
      <h3>Earrings</h3>${seg('earrings', [['', 'None'], ['stud', 'Diamond studs'], ['hoop', 'Gold hoops']], l.earrings)}
      ${this.brandRow('glasses')}${this.brandRow('chain')}${this.brandRow('watch')}`;
  }
  // a quick strip of brand pieces for the slot you are editing
  brandRow(slot) {
    const picks = [];
    for (const b of BRANDS) for (const i of b.items) if (i.fx.look?.[slot]) picks.push([b, i]);
    const seen = new Set(), shown = picks.filter(([b, i]) => { const k = b.id + i.id.split('_')[0]; if (seen.has(k)) return false; seen.add(k); return true; }).filter((_, k) => k % 2 === 0).slice(0, 10);
    const T = { top: 'Tops', bottom: 'Bottoms', shoes: 'Shoes', glasses: 'Real eyewear', chain: 'Real jewelry', watch: 'Real watches' }[slot] || 'From the brands';
    return `<h3>${T} <small>try on free · buy in the mall to keep</small></h3><div class="cr-items">${shown.map(([b, i]) => this.itemCard(b, i)).join('')}</div>`;
  }
  itemCard(b, i) {
    const key = 'b_' + b.id + ':' + i.id, own = this.owned(key), lk = i.fx.look || {}, worn = Object.values(this.look.worn || {}).includes(key);
    const chips = ['top', 'bottom', 'shoes'].map((f) => `<i style="background:${lk[f] || 'transparent'}" class="${lk[f] ? '' : 'e'}"></i>`).join('') + (lk.cap ? `<i class="capc" style="background:${lk.capColor}"></i>` : '');
    const acc = lk.glasses ? 'Eyewear' : lk.watch ? 'Watch' : lk.chain ? 'Chain' : lk.earrings ? 'Earrings' : '';
    const where = this.whereName(b);
    return `<div class="cr-item ${worn ? 'on' : ''}"><div class="fit" style="--b:${chipBg(b)};--k:${b.ink}">${logoTag(b, 'ink')}<span class="chips">${acc ? `<em>${acc}</em>` : chips}</span></div>
      <div class="nm">${i.name}</div><div class="pr">${own ? 'Owned' : money(i.price)} · ${i.desc || 'Full look'}</div>
      <div class="ac">${i.fx.look ? '' : '<span class="cr-mini">Kept in your vault</span>'}<button class="cr-mini ${own ? 'go' : ''}" ${i.fx.look ? '' : 'hidden'} data-c="try" data-b="${b.id}" data-id="${i.id}">${worn ? (own ? 'Wearing' : 'Trying on') : own ? 'Wear' : 'Try on'}</button>
      ${own ? '' : `<button class="cr-mini buy" data-c="buy" data-b="${b.id}" data-id="${i.id}">Buy ${money(i.price * 1.0825)}</button>`}</div>
      ${own ? '' : `<div class="wh">Or shop in person at ${b.name} · ${where} <a data-c="where" data-b="${b.id}">${this.G.started() ? 'Directions' : 'Where?'}</a></div>`}</div>`;
  }
  whereName(b) { return MALLS[b.mall] ? MALLS[b.mall].name : 'its own store in the city'; }
  cat_brands() {
    const b = brandById(this.brand) || BRANDS[0];
    const chipsFor = (m) => BRANDS.filter((x) => x.mall === m).map((x) => `<button class="cr-chip ${x.id === b.id ? 'on' : ''}" style="--b:${chipBg(x)};--k:${x.ink}" data-c="brand" data-id="${x.id}" title="${x.name}">${logoUrl(x.id) ? `<img class="lg" src="${logoUrl(x.id)}" alt="${x.name}" style="${lgStyle(x)}"/>` : x.name}</button>`).join('');
    return `<h3>NorthPark Center <small>sportswear, sneakers & denim</small></h3><div class="cr-chips">${chipsFor('northpark')}</div>
      <h3>Galleria Dallas <small>designer & luxury</small></h3><div class="cr-chips">${chipsFor('galleria')}</div>
      <h3>In the city <small>stand-alone stores</small></h3><div class="cr-chips">${chipsFor('street')}</div>
      <div class="cr-bhead" style="--b:${chipBg(b)};--k:${chipBg(b) === '#ffffff' ? '#16181d' : b.ink};${chipBg(b) === '#ffffff' ? 'box-shadow:inset 0 0 0 1px #e3e5ea' : ''}">${logoTag(b, 'ink')}<small>${b.tag} · ${b.items.length} items · ${money(this.G.eco.state.cash)} cash</small></div><div class="cr-items">${b.items.map((i) => this.itemCard(b, i)).join('')}</div>
      <p class="cr-note">Try anything on for free, or tap Buy to purchase it right here (8.25% Texas sales tax). You can also walk into the ${b.name} store at ${this.whereName(b)} and pay at the register.</p>`;
  }

  // face thumbnails rendered from the real scans (only for people already downloaded)
  async fillThumbs(load = false) {
    for (const r of ROSTER.filter((x) => x.sex === this.look.sex && x.role !== 'police')) {
      if (this.thumbs[r.id]) continue;
      if (load && !personReady(r.id)) { await loadPerson(r.id); if (!this.isOpen() || this.cat !== 'face') return; }
      const url = await this.G.avatarThumb(r.id); if (!url) continue;
      this.thumbs[r.id] = url;
      const ph = this.el.querySelector(`[data-th="${r.id}"]`); if (ph) ph.innerHTML = `<img src="${url}" alt=""/>`;
    }
  }

  onClick(e) {
    const b = e.target.closest('[data-c]'); if (!b) return;
    const l = this.look, c = b.dataset.c, id = b.dataset.id, G = this.G;
    G.audio?.click?.();
    switch (c) {
      case 'cat': this.cat = id; this.render(); break;
      case 'sex': if (l.sex !== id) { l.sex = id; l.face = ''; l.avatar = ROSTER.find((r) => r.sex === id && r.role !== 'police').id; } this.apply(); break;
      case 'avatar': l.avatar = id; if (l.face === id) l.face = ''; this.apply(); break;
      case 'face': l.face = id === l.avatar ? '' : id; if (l.face && !personReady(l.face)) { G.ui?.toast?.('Loading face…'); loadPerson(l.face).then(() => this.apply()); } this.apply(); break;
      case 'set': { const f = b.dataset.f, v = b.dataset.v; if (v) l[f] = v; else delete l[f]; if (l.worn) delete l.worn[{ capColor: 'cap', frame: 'glasses' }[f] || f]; if (f === 'hair' && v) delete l.bald; this.apply(); break; }
      case 'bald': l.bald = id === '1'; this.apply(); break;
      case 'cap': l.cap = id === '1'; if (l.cap && !l.capColor) l.capColor = '#14284b'; if (!l.cap && l.worn) delete l.worn.cap; this.apply(); break;
      case 'chain': if (id) l.chain = id; else delete l.chain; if (l.worn) delete l.worn.chain; this.apply(); break;
      case 'metal': l.metal = id; if (l.worn) delete l.worn.chain; this.apply(); break;
      case 'glasses': if (id) { l.glasses = id; l.frame = l.frame || '#111111'; l.lens = l.lens || '#1c2228'; } else delete l.glasses; if (l.worn) delete l.worn.glasses; this.apply(); break;
      case 'lens': l.lens = id; if (l.worn) delete l.worn.glasses; this.apply(); break;
      case 'watch': if (!id) delete l.watch; else if (id === 'iced') { l.watch = 'iced'; l.watchMetal = 'gold'; } else { l.watch = 'on'; l.watchMetal = id; } if (l.worn) delete l.worn.watch; this.apply(); break;
      case 'earrings': if (id) l.earrings = id; else delete l.earrings; if (l.worn) delete l.worn.earrings; this.apply(); break;
      case 'brand': this.brand = id; this.render(true); break;
      case 'buy': {
        const br = brandById(b.dataset.b), it = br && br.items.find((x) => x.id === id); if (!it) break;
        const r = G.eco.checkout('b_' + br.id, { [it.id]: 1 }, 0, br.name);
        if (!r.ok) { G.ui.err(r.msg === 'Not enough cash' ? `Not enough cash for ${it.name}` : r.msg); break; }
        G.audio?.cash?.();
        // bought pieces stay on after closing the creator
        this.saved = JSON.parse(JSON.stringify(this.look));
        G.ui.toast(`<b>Bought</b> ${br.name} ${it.name} · ${money(r.total)}`, 'cash');
        G.autosave?.(); this.apply(); break;
      }
      case 'try': { const br = brandById(b.dataset.b), it = br.items.find((x) => x.id === id); G.eco.wearLook(it.fx.look, 'b_' + br.id + ':' + it.id); this.apply(); break; }
      case 'where': {
        const br = brandById(b.dataset.b), m = MALLS[br.mall] || { id: br.store || br.id, name: br.name };
        if (G.started()) { G.gpsTo(m.id); G.ui.toast(MALLS[br.mall] ? `GPS set · ${m.name} · ${br.name} is inside` : `GPS set · ${br.name}`); this.close(); }
        else G.ui.toast(MALLS[br.mall] ? `${br.name} has a store inside ${m.name}. Start the game, then open the phone map to get there.` : `${br.name} has its own store in the city. Start the game to drive there.`);
        break;
      }
      case 'random': {
        const pick = (a) => a[Math.floor(Math.random() * a.length)];
        const list = ROSTER.filter((r) => r.sex === l.sex && r.role !== 'police');
        const keep = { sex: l.sex, worn: {} };
        Object.keys(l).forEach((k) => delete l[k]); Object.assign(l, keep, { avatar: pick(list).id, height: 0.95 + Math.random() * 0.1, skin: pick(SKIN_TONES).hex, hair: pick(HAIR_COLORS.slice(0, 7)).hex, top: pick(CLOTH_COLORS), bottom: pick(CLOTH_COLORS), shoes: pick(CLOTH_COLORS), cap: Math.random() < 0.25, capColor: pick(CLOTH_COLORS), ...(Math.random() < 0.3 ? { chain: pick(['rope', 'cuban', 'figaro']), metal: 'gold' } : {}), ...(Math.random() < 0.35 ? { glasses: pick(['aviator', 'wayfarer', 'round', 'square']), frame: pick(['#111111', '#5a3a1e', '#d4af37']), lens: '#1c2228' } : {}) });
        this.apply(); break;
      }
      case 'start': try { this.close(); } catch (err) { console.error(err); } G.autosave?.(); G.startGame(); break;
      case 'done': try { this.close(); } catch (err) { console.error(err); } G.autosave?.(); G.ui.toast('Avatar saved'); break;
      case 'load': G.openLoadSave(); break;
    }
  }
  onInput(e, committed) {
    const t = e.target, l = this.look;
    if (t.dataset.cf && committed) { l[t.dataset.cf] = t.value; if (l.worn) delete l.worn[t.dataset.cf]; this.apply(); }
    if (t.dataset.ch) { l.height = +t.value; if (committed) this.apply(); else { const s = t.previousElementSibling?.querySelector('small'); if (s) { const cm = Math.round(170 * l.height + (l.sex === 'm' ? 8 : 0)); s.textContent = `${cm} cm · ${Math.floor(cm / 30.48)}′${Math.round((cm / 2.54) % 12)}″`; } } }
  }
}
