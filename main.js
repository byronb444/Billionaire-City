// Billionaire City — main loop and game glue.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { AssetLoader } from './assets.js';
import { loadRealCars } from './realcars.js';
import { buildPerson } from './characters.js';
import { FUEL } from './data.js';
import { brandById } from './brands.js';
import { World, CURB } from './world.js';
import { Environment } from './env.js';
import { Traffic } from './traffic.js';
import { Crime } from './crime.js';
import { loadLogos } from './logos.js';
import { Crowd } from './characters.js';
import { loadPerson, Human, ROSTER, personReady } from './humans.js';
import { Fleet, buildCar } from './vehicles.js';
import { Player } from './player.js';
import { Interior } from './interiors.js';
import { Input } from './input.js';
import { Economy } from './economy.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import { Creator } from './creator.js';
import { vehicleById, fmt } from './data.js';

const $ = (id) => document.getElementById(id);
const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const mobile = touch || innerWidth < 820;
const UHD = () => Math.min(3, Math.max(devicePixelRatio, 3840 / Math.max(1, innerWidth)));
const QUALITY = {
  low: { shadows: false, shadowSize: 1024, shadowExtent: 110, pr: 1, bloom: false, traffic: 18, peds: 30, hdr: '1k', tex: '1k', msaa: 0, fwCars: 90, sky: { far: 1800, sprawlR: 1700 } },
  medium: { shadows: true, shadowSize: 1024, shadowExtent: 130, pr: Math.min(devicePixelRatio, 1.5), bloom: true, traffic: 26, peds: 45, hdr: '1k', tex: '1k', msaa: 0, smaa: true, fwCars: 140, sky: { far: 2200, sprawlR: 2100 } },
  high: { shadows: true, shadowSize: 2048, shadowExtent: 170, pr: Math.min(devicePixelRatio, 2), bloom: true, traffic: 40, peds: 70, hdr: '2k', tex: '1k', msaa: 4, fwCars: 240, sky: { far: 2800, sprawlR: 2700 } },
  ultra: { shadows: true, shadowSize: 4096, shadowExtent: 200, get pr() { return UHD(); }, bloom: true, traffic: 46, peds: 80, hdr: '2k', tex: '2k', msaa: 4, ao: true, fwCars: 300, sky: { far: 3200, sprawlR: 3000 } },
};

const G = (window.G = {});
G.qualityName = mobile ? 'medium' : 'high';
let Q = QUALITY[G.qualityName];

// ---------- renderer ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Q.pr);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.8;
renderer.shadowMap.enabled = Q.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
G.scene = scene; G.renderer = renderer;
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.15, 9000);
// HDR render target with hardware MSAA (the renderer's own antialias does not apply to post-processing)
const rt = new THREE.WebGLRenderTarget(innerWidth * Q.pr, innerHeight * Q.pr, { type: THREE.HalfFloatType, samples: Q.msaa || 0 });
const composer = new EffectComposer(renderer, rt);
const renderPass = new RenderPass(scene, camera);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.55, 0.88);
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 });
gtao.blendIntensity = 0.85;
gtao.enabled = !!Q.ao;
const smaa = new SMAAPass(innerWidth * Q.pr, innerHeight * Q.pr);
smaa.enabled = !!Q.smaa;
// cinematic grade — richer Los Santos style: cooler shadows, warmer highlights,
// stronger midtone contrast, subtle filmic curve, soft vignette
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, amount: { value: 1 }, dusk: { value: 0 }, vig: { value: 0.32 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float amount, dusk, vig; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 sh = mix(vec3(-0.018, 0.014, 0.038), vec3(-0.028, 0.022, 0.07), dusk);
      vec3 hi = mix(vec3(0.055, 0.028, -0.032), vec3(0.065, 0.03, -0.035), dusk);
      col += sh * (1.0 - smoothstep(0.0, 0.48, l)) + hi * smoothstep(0.42, 1.0, l);
      col = mix(vec3(l), col, 1.0 + 0.2 + dusk * 0.08);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.34 - dusk * 0.06);
      vec2 d = vUv - 0.5;
      col *= 1.0 - vig * smoothstep(0.22, 0.88, length(d * vec2(1.22, 1.0)));
      gl_FragColor = vec4(mix(c.rgb, clamp(col, 0.0, 1.0), amount), c.a);
    }`,
});
G.grade = grade;
composer.addPass(renderPass); composer.addPass(gtao); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(grade); composer.addPass(smaa);
bloom.enabled = Q.bloom;
composer.setPixelRatio?.(Q.pr);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

// ---------- systems ----------
G.eco = new Economy();
G.audio = new Audio();
const input = new Input(canvas);
G.input = input;
$('ctrlHint').innerHTML = touch
  ? 'Left joystick to move · drag to look · E to enter or interact · ☰ for your phone'
  : 'WASD move / drive · Shift run · Space jump / handbrake · E enter & interact · H horn · Tab phone · drag mouse to look';

let world, env, traffic, crowd, interior, player, ui;
const beacons = {};
G.inside = null; G.gps = null; G.gig = null;
let ready = false, started = false;

function makeBeacon(color) {
  const g = new THREE.Group();
  const col = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  col.position.y = 30;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 8, 40), new THREE.MeshBasicMaterial({ color, fog: false }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.3;
  g.add(col, ring); g.visible = false; scene.add(g);
  return g;
}

function build() {
  env = new Environment(scene, renderer, Q);
  world = new World(scene, Q);
  world.placeParkedCars(Fleet);
  // camera occlusion against buildings
  world.cameraBlocked = (p) => {
    if (p.y < 0.35) return true;
    for (const c of world.nearColliders(p.x, p.z)) if (c.tag !== 'car' && p.y < 70 && p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1) return true;
    return false;
  };
  G.world = world;
  traffic = new Traffic(scene, mobile ? 24 : Q.traffic); G.traffic = traffic;
  crowd = new Crowd(scene, world, mobile ? 40 : Q.peds);
  interior = new Interior(renderer, env.envTex);
  player = new Player(scene, camera);
  G.player = player; G.interior = interior; G.ui = ui; G.crowd = crowd;
  const SS = world.showcaseSpots || [];
  if (SS[6]) { player.pos.set(SS[3][0] - 1.5, CURB, SS[3][1] - 11); spawnActive(SS[6][0], SS[6][1], Math.PI); }
  else { player.pos.set(252.5, CURB, 268); spawnActive(254.5, 276, Math.PI); }
  player.yaw = Math.PI; player.camYaw = 0;
  buildShowcase();
  G.mobile = mobile;
  G.crime = new Crime(G, scene);
  G.curCar = () => (player.car?.owned?.stolen ? player.car.owned : G.eco.activeCar());
  crowd.onHit = () => G.crime.onPedHit();
  player.onCrash = (sp) => { G.audio.crash(sp); if (!player.car?.owned?.stolen) G.eco.wear(0, sp); G.crime.onCrash(sp); };
  beacons.gig = makeBeacon(0x4ade80);
  beacons.gps = makeBeacon(0xe8c46a);
  ui = new UI(G);
  G.ui = ui;
  if (touch) {
    $('touch').classList.remove('hidden');
    input.bindJoystick($('joy'), $('knob'));
    input.bindButton($('bE'), 'e');
    input.bindButton($('bJump'), ' ');
    input.bindButton($('bRun'), 'shift');
    input.bindButton($('bHorn'), 'h');
  }
  G.creator = new Creator(G);
  ready = true;
  $('play').disabled = false; $('play').textContent = 'Play'; $('play').classList.remove('busy');
  $('loadStatus').textContent = 'City ready · streaming photo skies…';
  streamAssets();
  // restore the last session (kept in window.name so it survives reloads, no storage APIs)
  try { if (typeof window.name === 'string' && window.name.startsWith('BC1:')) { if (G.loadSave(window.name.slice(4))) G.restored = true; } } catch (e) { console.warn('restore failed', e); }
  setInterval(() => G.autosave(), 8000);
  addEventListener('pagehide', () => G.autosave());
  document.addEventListener('visibilitychange', () => { if (document.hidden) G.autosave(); });
  G.slimAll();
  // the avatar creator is the opening page
  $('title').classList.add('hidden');
  G.creator.open('open');
  if (G.wantStart) startGame();
}

// ---------- photoreal assets (streamed; game is playable meanwhile) ----------
let assetsDone = false;
async function streamAssets() {
  const st = $('loadStatus');
  const prog = { sky: 0, tex: 0, ppl: 0 };
  const show = () => { if (!assetsDone && st) st.textContent = `City ready · real skies ${prog.sky}/7 · scanned materials ${prog.tex}/5 · people ${prog.ppl}`; };
  const al = new AssetLoader(renderer, Q.tex || '1k');
  G.assets = al;
  const skyP = env.loadPhotoSky(G.eco.state.hour, (d) => { prog.sky = d; show(); });
  const texP = al.upgradeWorld(world, (d) => { prog.tex = d; show(); });
  const lowCars = mobile || G.qualityName === 'low';
  let dealerT = null;
  let showT = 0;
  const carP = loadRealCars({
    lod: true, lite: lowCars,
    onLod: () => { const a = world.parkedFleet ? world.parkedFleet.upgradeReal() : 0; const b = traffic ? traffic.fleet.upgradeReal() : 0; G.realFleet = a + b; },
    onModel: (id) => {
      const c = player.car;
      if (c && c.spec.model3d === id) G.refreshActiveCar();
      if (SHOW.some(([v]) => vehicleById(v)?.model3d === id)) { clearTimeout(showT); showT = setTimeout(buildShowcase, 300); }
      if (G.inside === 'dealer') { clearTimeout(dealerT); dealerT = setTimeout(() => G.inside === 'dealer' && rebuildInterior(), 400); }
    },
  }).catch((e) => console.warn('cars', e));
  // realistic people: player avatar first, then a pool of pedestrians sized by quality
  const POOL = mobile ? 8 : ({ low: 6, medium: 14, high: 24, ultra: 32 }[G.qualityName] || 14);
  const NPEOPLE = mobile ? 4 : ({ low: 4, medium: 8, high: 12, ultra: 17 }[G.qualityName] || 8);
  const humP = (async () => {
    const pid = G.playerAvatar();
    if (await loadPerson(pid)) { G.applyOutfit(); prog.ppl++; show(); }
    const ids = ROSTER.map((r) => r.id).filter((id) => id !== pid).slice(0, NPEOPLE);
    const per = Math.ceil(POOL / ids.length);
    await Promise.all(ids.map((id) => loadPerson(id).then((t) => {
      if (!t) return; prog.ppl++; show();
      for (let j = 0; j < per && crowd.pool.length < POOL; j++) crowd.addHuman(new Human(id, { height: 0.97 + Math.random() * 0.06 }));
    })));
  })().catch((e) => console.warn('people', e));
  await Promise.all([skyP, texP, carP, humP]);
  if (env.photo.rest) await env.photo.rest;
  assetsDone = true;
  if (st) st.textContent = 'City ready · photoreal assets loaded';
}

// ---------- car management ----------
function activeOwned() { const s = G.eco.state; return s.cars.find((c) => c.uid === s.active) || s.cars[0]; }
// red muscle cars parked in the courtyard lot by the spawn (rebuilt as real models arrive)
const SHOW = [['challenger23', '#9a0912', 'factory', 1], ['chevelle70', '#8e0911', 'factory', 2], ['corvette24', '#a10a12', 'factory', 3], ['mustang67', '#930a11', 'factory', 4]];
function buildShowcase() {
  const SS = world.showcaseSpots; if (!SS) return;
  if (G.showcase) { scene.remove(G.showcase); }
  const g = new THREE.Group(); g.name = 'showcase';
  for (const [id, paint, wheels, i] of SHOW) {
    const spec = vehicleById(id); if (!spec) continue;
    const root = buildCar(spec, { paint, wheels, finish: 'gloss' });
    root.position.set(SS[i][0], 0.06, SS[i][1]); root.rotation.y = Math.PI + (i % 2 ? 0.03 : -0.04);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.add(root);
  }
  G.showcase = g; scene.add(g);
}
function spawnActive(x, z, yaw) {
  const c = activeOwned();
  G.eco.state.active = c.uid;
  player.spawnCar(c, x, z, yaw);
}
G.selectCar = (uid) => {
  if (G.inside) { ui.err('Step outside first'); return; }
  G.eco.state.active = uid;
  if (player.mode === 'drive') player.exitCar(world);
  const side = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  let x = player.pos.x + side.x * 3.2, z = player.pos.z + side.z * 3.2;
  const r = world.resolve(x, z, 2.4); x = r.x; z = r.z;
  spawnActive(x, z, player.yaw);
  const s = vehicleById(activeOwned().id);
  ui.toast(`${s.year} ${s.make} ${s.model} delivered beside you`);
};
G.refreshActiveCar = (uid) => {
  const c = player.car;
  if (!c) return;
  if (uid && c.owned.uid !== uid) return;
  const stillOwned = G.eco.state.cars.some((x) => x.uid === c.owned.uid);
  const wasDriving = player.mode === 'drive';
  const { x, z } = c.pos, yaw = c.yaw;
  if (!stillOwned) { if (wasDriving) player.exitCar(world); }
  const sc = player.scene; player.scene = scene;
  spawnActive(x, z, yaw);
  player.scene = sc;
  if (G.inside) player.car.root.visible = true;
  if (wasDriving && stillOwned) player.mode = 'drive';
};
G.onCarBought = () => {};

// ---------- GPS & gigs ----------
G.setGPS = (x, z, label) => { G.gps = { x, z, label }; };
G.gpsTo = (id) => {
  if (id === 'car') { if (player.car) G.setGPS(player.car.pos.x, player.car.pos.z, 'Your car'); return; }
  const it = world.interactables.find((i) => i.id === id);
  if (it) G.setGPS(it.pos.x, it.pos.z, it.label);
};
G.startGig = () => {
  const spots = world.interactables.filter((i) => i.lot);
  const pp = player.mode === 'drive' ? player.car.pos : player.pos;
  const pick = (cond) => { for (let k = 0; k < 40; k++) { const s = spots[Math.floor(Math.random() * spots.length)]; if (cond(s)) return s; } return spots[0]; };
  const from = pick((s) => Math.hypot(s.pos.x - pp.x, s.pos.z - pp.z) < 220);
  const to = pick((s) => Math.hypot(s.pos.x - from.pos.x, s.pos.z - from.pos.z) > 180);
  const dist = Math.hypot(to.pos.x - from.pos.x, to.pos.z - from.pos.z);
  G.gig = { stage: 'pickup', from: { x: from.pos.x, z: from.pos.z, name: from.label }, to: { x: to.pos.x, z: to.pos.z, name: to.label }, pay: Math.round((600 + dist * 4) * G.eco.gigMult), time: 60 + dist / 7, dist: 0 };
  ui.toast(`Gig accepted · pick up at ${from.label}`);
};
function updateGig(dt) {
  const g = G.gig;
  if (!g) { beacons.gig.visible = false; return; }
  const t = g.stage === 'pickup' ? g.from : g.to;
  const pp = player.mode === 'drive' ? player.car.pos : player.pos;
  g.dist = Math.hypot(t.x - pp.x, t.z - pp.z);
  if (g.stage === 'deliver') g.time -= dt;
  beacons.gig.visible = !G.inside;
  beacons.gig.position.set(t.x, 0, t.z);
  if (g.dist < 6) {
    if (g.stage === 'pickup') { g.stage = 'deliver'; ui.toast(`Package loaded · deliver to ${g.to.name}`); G.audio.click(); }
    else {
      const bonus = Math.round(Math.max(0, g.time) * 6);
      G.eco.earn(g.pay + bonus, `Delivery complete${bonus ? ' + speed bonus' : ''}`);
      G.eco.addXP(25);
      G.eco.state.gigsDone++;
      G.gig = null;
    }
  } else if (g.stage === 'deliver' && g.time <= 0) { ui.err('Delivery late · gig failed'); G.gig = null; }
}
function updateGPS() {
  const b = beacons.gps;
  if (!G.gps || G.inside) { b.visible = false; return; }
  const pp = player.mode === 'drive' ? player.car.pos : player.pos;
  if (Math.hypot(G.gps.x - pp.x, G.gps.z - pp.z) < 7) { ui.toast(`Arrived · ${G.gps.label}`); G.gps = null; b.visible = false; return; }
  b.visible = true; b.position.set(G.gps.x, 0, G.gps.z);
}

// ---------- lots ----------
G.onLotChanged = (lot) => {
  const info = G.eco.propInfo(lot);
  world.applyUpgrades(lot, info.owned ? info.level : 0);
  if (G.inside && G.insideLot === lot) rebuildInterior();
};
G.loadSave = (code) => {
  if (!G.eco.importCode(code)) return false;
  for (const l of world.lots) if (l.sale) { const i = G.eco.propInfo(l); world.applyUpgrades(l, i.owned ? i.level : 0); }
  G.applyOutfit();
  if (!G.inside) { const c = player.car; const wasDriving = player.mode === 'drive'; if (wasDriving) player.exitCar(world); spawnActive(c ? c.pos.x : player.pos.x + 3, c ? c.pos.z : player.pos.z, c ? c.yaw : 0); }
  return true;
};

// ---------- interiors ----------
function interiorCtx(it) {
  if (it.type === 'dealer') return ['dealer', { ownedIds: new Set(G.eco.state.cars.map((c) => c.id)) }];
  if (it.type === 'academy') return ['academy', {}];
  if (it.type === 'gigs') return ['depot', {}];
  if (it.type === 'store' && it.store.type === 'mall') return ['mall', { mall: it.store.mall, name: it.store.name, color: it.store.color }];
  if (it.type === 'store') return ['store', { type: it.store.type, cat: it.store.cat, name: it.store.name, color: it.store.color, brand: it.store.brand || (it.store.cat?.startsWith('b_') ? brandById(it.store.cat.slice(2)) : undefined), inMall: it.store.inMall }];
  const s = it.lot.sale, info = G.eco.propInfo(it.lot);
  if (s.type === 'business') return ['business', { type: s.biz.type, name: s.name, color: s.biz.color, owned: info.owned, price: s.price, level: info.level }];
  return [s.type, { level: info.level, price: s.price, owned: info.owned, name: s.name }];
}
// which catalog the current building sells from (stores and every business)
function shopFor(it) {
  if (it.type === 'store') return it.store.type === 'mall' ? null : { type: it.store.cat || it.store.type, name: it.store.name, cart: {}, discount: 0 };
  if (it.lot && it.lot.sale?.type === 'business') {
    const b = it.lot.sale.biz, owned = G.eco.propInfo(it.lot).owned;
    return { type: b.type, name: b.name, cart: {}, discount: owned ? 0.5 : 0, owned };
  }
  return null;
}
G.afterRetail = (r) => {
  if (r.sleep) { fade(() => { G.eco.state.hour = 8; ui.toast('You slept until 8 AM · energy restored'); }); }
  if (G.eco.state.outfit) G.applyOutfit();
};
const _lf = new THREE.Vector3();
function lookCamera() { // character-creator framing: face the player, leave room for the side / bottom panel
  const m = player.model; m.getWorldDirection(_lf); _lf.y = 0; _lf.normalize();
  const p = player.pos, side = new THREE.Vector3(_lf.z, 0, -_lf.x), wide = innerWidth > 700;
  const h = 1.75 * ((G.eco.state.look && G.eco.state.look.height) || 1);
  const at = new THREE.Vector3(p.x, p.y + h * (wide ? 0.55 : 0.18), p.z).addScaledVector(side, wide ? 1.1 : 0);
  camera.position.set(p.x, p.y + h * 0.62, p.z).addScaledVector(_lf, wide ? 3.6 : 4.4).addScaledVector(side, wide ? 1.1 : 0);
  camera.lookAt(at); camera.updateMatrixWorld();
}
G.playerAvatar = () => (G.eco.state.look && G.eco.state.look.avatar) || (G.eco.state.outfit && G.eco.state.outfit.avatar) || 'Sports_Male_04';
const AVATAR_OPTS = { Male_Adult_09: { chain: true } };
G.applyOutfit = () => {
  const o = G.eco.state.outfit;
  const av = G.playerAvatar();
  if (personReady(av)) {
    const lk = G.eco.state.look, base = AVATAR_OPTS[av] || {};
    const opts = lk ? { ...base, look: lk, height: lk.height || 1, cap: lk.cap ?? base.cap, chain: lk.chain ?? base.chain, capColor: lk.capColor } : base;
    const face = lk && lk.face && lk.face !== av ? lk.face : null;
    if (face && !personReady(face)) loadPerson(face).then((t) => { if (t) G.applyOutfit(); });
    const key = av + JSON.stringify(lk || null) + (face && personReady(face) ? '+f' : '');
    if (player.avatarKey === key) return;
    player.avatarId = av; player.avatarKey = key; interior.playerAvatar = av;
    player.setHuman(new Human(av, opts));
    return;
  }
  if (G.eco.state.look && G.eco.state.look.avatar) loadPerson(G.eco.state.look.avatar).then((t) => { if (t) G.applyOutfit(); });
  if (o && o.avatar) loadPerson(o.avatar).then((t) => { if (t) G.applyOutfit(); });
  if (!o || player.human) return;
  const key = JSON.stringify(o); if (player.outfitKey === key) return;
  player.outfitKey = key;
  const parent = player.model.parent, vis = player.model.visible;
  const m = buildPerson({ skin: '#d9a47e', hair: '#2a1a10', ...o });
  m.position.copy(player.model.position); m.rotation.copy(player.model.rotation); m.visible = vis;
  player.model.removeFromParent(); player.model = m;
  if (parent) parent.add(m);
  m.traverse((x) => { if (x.isMesh) x.castShadow = true; });
};
// ---------- avatar studio (opening page + Character screen) ----------
let studio = null;
G.studio = false; G.studioSpin = 0.35; G.studioFocus = 'body';
const sc = { y: 1, d: 4 };
G.started = () => started;
G.avatarLoaded = () => !!player.human;
G.openStudio = () => {
  if (!studio) { studio = new Interior(renderer, env.envTex); studio.build('studio'); }
  if (player.mode === 'drive') player.model.visible = true;
  studio.scene.add(player.model);
  renderPass.scene = studio.scene; gtao.enabled = false; G.studio = true; G.studioSpin = 0.35;
  sc.snap = true;
};
G.closeStudio = () => {
  G.studio = false; camera.clearViewOffset();
  const tgt = G.inside ? interior.scene : scene; tgt.add(player.model);
  if (player.mode === 'drive') player.model.visible = false;
  renderPass.scene = tgt; gtao.enabled = !!Q.ao && !G.inside;
};
function studioCamera(dt) {
  const W = innerWidth, H = innerHeight, r = $('crPanel')?.getBoundingClientRect();
  let fw = W, fh = H, ox = 0, oy = 0;
  if (r && r.width) { if (r.left > W * 0.25) { fw = r.left; ox = (W - fw) / 2; } else { fh = Math.max(120, r.top - 56); oy = (H - fh) / 2 - 28; } }
  const hh = 1.75 * ((G.eco.state.look && G.eco.state.look.height) || 1), f = G.studioFocus;
  const span = { body: hh * 1.16, upper: hh * 0.66, legs: hh * 0.7, face: 0.62 }[f] || hh * 1.16;
  const cy = { body: hh * 0.5, upper: hh * 0.7, legs: hh * 0.3, face: hh * 0.93 }[f] || hh * 0.5;
  const fill = Math.max(span * H / fh, span * 0.75 * W / fw / camera.aspect);
  const d = fill / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const k = sc.snap ? 1 : 1 - Math.exp(-dt * 6); sc.snap = false;
  sc.y += (cy - sc.y) * k; sc.d += (d - sc.d) * k;
  camera.position.set(0, sc.y + 0.05, sc.d); camera.lookAt(0, sc.y, 0);
  camera.setViewOffset(W, H, ox, oy, W, H); camera.updateMatrixWorld();
}
// face thumbnails for the creator, rendered from the real scans
let thumbRig = null;
G.avatarThumb = async (id) => {
  if (!personReady(id)) return null;
  if (!thumbRig) {
    const s2 = new THREE.Scene(); s2.background = new THREE.Color('#d8e6f5');
    s2.add(new THREE.HemisphereLight(0xffffff, 0xc9b8f0, 2.4)); const k = new THREE.DirectionalLight(0xfff4ea, 2.6); k.position.set(1.2, 2, 3); s2.add(k);
    thumbRig = { s2, cam: new THREE.PerspectiveCamera(22, 1, 0.05, 10), rt: new THREE.WebGLRenderTarget(128, 128, { samples: 4 }) };
  }
  await new Promise((r) => setTimeout(r, 30));
  const { s2, cam, rt } = thumbRig, h = new Human(id);
  s2.add(h.root); G.slimTextures(h.root); h.update(0.016, 0); h.root.updateMatrixWorld(true);
  let head = null; h.root.traverse((o) => { if (!head && o.isBone && /head$/i.test(o.name)) head = o; });
  const hp = new THREE.Vector3(0, 1.62, 0); if (head) head.getWorldPosition(hp);
  cam.position.set(hp.x, hp.y + 0.06, hp.z + 0.95); cam.lookAt(hp.x, hp.y + 0.04, hp.z);
  renderer.setRenderTarget(rt); renderer.render(s2, cam);
  const px = new Uint8Array(128 * 128 * 4); renderer.readRenderTargetPixels(rt, 0, 0, 128, 128, px); renderer.setRenderTarget(null);
  s2.remove(h.root); h.dispose?.();
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), img = x.createImageData(128, 128);
  const g = (v) => Math.round(255 * Math.pow(Math.min(1, (v / 255) * 1.05), 1 / 2.2));
  for (let y = 0; y < 128; y++) for (let xx = 0; xx < 128; xx++) { const i = ((127 - y) * 128 + xx) * 4, o = (y * 128 + xx) * 4; img.data[o] = g(px[i]); img.data[o + 1] = g(px[i + 1]); img.data[o + 2] = g(px[i + 2]); img.data[o + 3] = 255; }
  x.putImageData(img, 0, 0); return c.toDataURL('image/jpeg', 0.85);
};
function fade(fn) {
  $('fade').classList.add('on');
  setTimeout(() => { fn(); setTimeout(() => $('fade').classList.remove('on'), 60); }, 360);
}
function enterBuilding(it) {
  fade(() => {
    // step back out toward the street: away from the building the door belongs to
    let ox = 0, oz = 0;
    if (it.lot) { ox = Math.sin(it.lot.ry); oz = Math.cos(it.lot.ry); }
    else if (it.dir) { ox = it.dir.x; oz = it.dir.z; }
    else { let best = null, bd = 1e9; for (const c of world.nearColliders(it.pos.x, it.pos.z)) { if (c.tag === 'car') continue; const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2, d = Math.hypot(cx - it.pos.x, cz - it.pos.z); if (d < bd) { bd = d; best = [cx, cz]; } } if (best) { const l = Math.hypot(it.pos.x - best[0], it.pos.z - best[1]) || 1; ox = (it.pos.x - best[0]) / l; oz = (it.pos.z - best[1]) / l; } }
    const r = world.resolve(it.pos.x + ox * (it.r + 1.2), it.pos.z + oz * (it.r + 1.2), 0.4);
    G.outside = { x: r.x, z: r.z, yaw: Math.atan2(ox, oz), camYaw: Math.atan2(ox, oz) + Math.PI };
    G.inside = it.type === 'gigs' ? 'depot' : it.type;
    G.insideIt = it; G.insideLot = it.lot || null;
    const [kind, ctx] = interiorCtx(it);
    interior.build(kind, ctx);
    G.crime.addRobPoint(interior, it);
    interior.scene.add(player.model);
    player.scene = interior.scene;
    G.shop = shopFor(it);
    player.pos.set(interior.spawn.x, 0, interior.spawn.z);
    player.yaw = Math.PI; player.camYaw = 0; player.camPitch = 0.42; player.camPos.set(0, 0, 0);
    renderPass.scene = interior.scene; gtao.enabled = false;
    G.audio.click();
  });
}
function rebuildInterior() {
  const [kind, ctx] = interiorCtx(G.insideIt);
  interior.build(kind, ctx);
  interior.scene.add(player.model);
}
function exitBuilding() {
  fade(() => {
    const o = G.outside;
    scene.add(player.model);
    player.scene = scene;
    player.pos.set(o.x, CURB, o.z);
    player.yaw = o.yaw; player.camYaw = o.camYaw; player.camPos.set(0, 0, 0);
    G.inside = null; G.insideIt = null; G.insideLot = null; G.mallStack = null;
    if (G.shop && Object.keys(G.shop.cart).length) ui.toast('Unpaid items were left at the store');
    G.shop = null;
    renderPass.scene = scene; gtao.enabled = !!Q.ao;
    G.crime.onExitBuilding();
  });
}

// ---------- interaction ----------
let promptAction = null;
function findInteraction() {
  promptAction = null;
  if (G.inside) {
    let best = null, bd = 1e9;
    for (const p of interior.points) { const d = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z); if (d < p.r && d < bd) { bd = d; best = p; } }
    if (!best) return null;
    promptAction = () => interiorAction(best);
    const lab = best.id.startsWith('car:') ? `View ${best.label}` : best.label;
    return `<b>E</b> ${lab}`;
  }
  const pump = world.interactables.find((i) => i.type === 'pump' && Math.hypot(i.pos.x - (player.mode === 'drive' ? player.car.pos.x : player.pos.x), i.pos.z - (player.mode === 'drive' ? player.car.pos.z : player.pos.z)) < i.r + (player.mode === 'drive' ? 1.5 : 0));
  if (pump && (player.mode !== 'drive' || Math.abs(player.car.speed) < 2)) {
    const c = G.eco.activeCar();
    promptAction = () => ui.openPump(pump);
    return `<b>E</b> Fill up at ${pump.store.name}<small>Fuel ${Math.round(c.fuel)}% · regular $${FUEL.regular}/gal</small>`;
  }
  if (player.mode === 'drive') {
    const sp = Math.abs(player.car.speed);
    promptAction = () => player.exitCar(world);
    // show nearby building name when slow
    if (sp < 3) {
      for (const it of world.interactables) if (Math.hypot(it.pos.x - player.pos.x, it.pos.z - player.pos.z) < it.r + 5) return `<b>E</b> Exit car<small>${it.label} is nearby</small>`;
    }
    return null;
  }
  let best = null, bd = 1e9;
  for (const it of world.interactables) { const d = Math.hypot(it.pos.x - player.pos.x, it.pos.z - player.pos.z); if (d < it.r && d < bd) { bd = d; best = it; } }
  if (G.crime.nearParkedOwn() && (!best || bd > 1.6)) {
    const s = G.crime.parkedOwn.spec;
    promptAction = () => { G.crime.takeOwnBack(); G.audio.click(); };
    return `<b>E</b> Drive your ${s.year} ${s.make} ${s.model}`;
  }
  const carNear = player.nearCar();
  const tc = G.crime.nearTraffic();
  if (tc && (!carNear || Math.hypot(tc.x - player.pos.x, tc.z - player.pos.z) < player.car.pos.distanceTo(new THREE.Vector3(player.pos.x, 0, player.pos.z)) - 1) && (!best || bd > 1.6)) {
    promptAction = () => G.crime.carjack(tc);
    return `<b>E</b> Carjack ${tc.spec.year} ${tc.spec.make} ${tc.spec.model}<small>Grand theft auto · the cops will come</small>`;
  }
  if (carNear && (!best || bd > 1.6)) {
    const s = player.car.spec;
    promptAction = () => { player.enterCar(); G.audio.click(); };
    return `<b>E</b> Drive ${s.year} ${s.make} ${s.model}`;
  }
  if (best) {
    let sub = best.sub || '';
    if (best.lot) { const info = G.eco.propInfo(best.lot); sub = info.owned ? `Yours · level ${info.level}/5` : `For sale · ${fmt(best.lot.sale.price)}`; }
    promptAction = () => enterBuilding(best);
    return `<b>E</b> Enter ${best.label}${sub ? `<small>${sub}</small>` : ''}`;
  }
  return null;
}
// mall: each storefront leads into that brand's own store; its exit returns to the concourse
function enterBrand(id, from) {
  const b = brandById(id); if (!b) return;
  fade(() => {
    G.mallStack = { it: G.insideIt, at: from.pos.clone() };
    G.insideIt = { type: 'store', store: { id: b.id, name: b.name, type: 'clothing', cat: 'b_' + b.id, color: b.color, brand: b, inMall: true }, lot: null };
    const [kind, ctx] = interiorCtx(G.insideIt);
    interior.build(kind, ctx); G.crime.addRobPoint(interior, G.insideIt); interior.scene.add(player.model);
    G.shop = shopFor(G.insideIt);
    player.pos.set(interior.spawn.x, 0, interior.spawn.z); player.yaw = Math.PI; player.camYaw = 0; player.camPos.set(0, 0, 0);
    G.audio.click();
  });
}
function backToMall() {
  fade(() => {
    if (G.shop && Object.keys(G.shop.cart).length) ui.toast('Unpaid items were left at the store');
    const m = G.mallStack; G.mallStack = null; G.insideIt = m.it; G.shop = null;
    const [kind, ctx] = interiorCtx(G.insideIt);
    interior.build(kind, ctx); interior.scene.add(player.model);
    const back = m.at.z > 0 ? -2.2 : 2.2;
    player.pos.set(m.at.x, 0, m.at.z + back); player.yaw = back > 0 ? 0 : Math.PI; player.camYaw = player.yaw + Math.PI; player.camPos.set(0, 0, 0);
  });
}
function interiorAction(p) {
  if (p.id === 'exit') return G.mallStack ? backToMall() : exitBuilding();
  if (p.id.startsWith('brand:')) return enterBrand(p.id.slice(6), p);
  if (p.id.startsWith('car:')) return ui.openBuyCar(p.id.slice(4));
  if (p.id === 'garage') { ui.togglePhone(true); ui.show('garage'); return; }
  if (p.id === 'courses') { ui.togglePhone(true); ui.show('academy'); return; }
  if (p.id === 'gigs') { if (G.gig) ui.toast('You already have an active gig'); else G.startGig(); return; }
  if (p.id === 'manage' && G.insideLot) return ui.openLot(G.insideLot);
  if (p.id.startsWith('shop:') && G.shop) return ui.openShop(p.id.slice(5));
  if (p.id === 'checkout' && G.shop) return ui.openCheckout();
  if (p.id === 'rob') return G.crime.rob(p);
}

// ---------- quality ----------
G.setQuality = (name) => {
  G.qualityName = name; Q = QUALITY[name];
  renderer.setPixelRatio(Q.pr); composer.setPixelRatio?.(Q.pr);
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  bloom.enabled = Q.bloom;
  gtao.enabled = !!Q.ao && !G.inside; smaa.enabled = !!Q.smaa;
  if (rt.samples !== (Q.msaa || 0)) { rt.samples = Q.msaa || 0; rt.dispose(); composer.renderTarget2.samples = Q.msaa || 0; composer.renderTarget2.dispose(); }
  renderer.shadowMap.enabled = Q.shadows;
  env.sun.castShadow = Q.shadows;
  if (env.sun.shadow.map) { env.sun.shadow.map.dispose(); env.sun.shadow.map = null; }
  env.sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize);
  const e = Q.shadowExtent; Object.assign(env.sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e }); env.sun.shadow.camera.updateProjectionMatrix();
  scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
};

// ---------- keys ----------
addEventListener('keydown', (e) => {
  if (!started) return;
  const k = e.key.toLowerCase();
  if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) return;
  if (k === 'tab' || k === 'm') { e.preventDefault(); if (ui.modalOpen()) ui.closeModal(); else ui.togglePhone(); }
  if (k === 'escape') { if (ui.modalOpen()) ui.closeModal(); else if (ui.isOpen()) ui.togglePhone(false); }
});

// road grime: per-car clone of the paint material, roughened and browned by dirt
function applyDirt(car, dirt) {
  if (!car.paintMats) {
    car.paintMats = [];
    const seen = new Map();
    car.root.traverse((o) => { if (o.isMesh && o.material?.userData?.isPaint) { let m = seen.get(o.material); if (!m) { m = o.material.clone(); m.userData = { base: { r: o.material.roughness, c: o.material.clearcoat, col: o.material.color.clone() } }; seen.set(o.material, m); car.paintMats.push(m); } o.material = m; } });
    car.lastDirt = -1;
  }
  if (Math.abs(dirt - car.lastDirt) < 0.5) return;
  car.lastDirt = dirt;
  const k = dirt / 100, grime = new THREE.Color(0x6e5e48);
  for (const m of car.paintMats) { const b = m.userData.base; m.roughness = Math.min(1, b.r + k * 0.5); m.clearcoat = b.c * (1 - k * 0.85); m.color.copy(b.col).lerp(grime, k * 0.45); }
}

// ---------- loop ----------
const clock = new THREE.Clock();
let fpsT = 0, fpsN = 0, fps = 0;
function step(dt) {
  const s = G.eco.state;
  // time flows slower through golden + blue hour so the dusk skyline lasts
  const slow = s.hour > 18.2 && s.hour < 20.6 ? 0.35 : 1;
  s.hour = (s.hour + dt / 60 * slow) % 24;
  G.eco.tick(s.hour, world.lots);
  // needs: energy, fuel, condition
  const running = player.mode === 'foot' && (input.down('shift')) ? dt : 0;
  G.eco.drainEnergy(dt / 60, running * 60);
  player.runMult = (s.perks.gym ? 1.15 : 1) * (s.energy < 8 ? 0.62 : 1);
  if (player.car) {
    const c = G.curCar(), car = player.car;
    car.baseTop ??= car.top;
    if (player.mode === 'drive' && !car.owned.stolen) G.eco.wear(Math.abs(car.speed) * dt);
    car.top = c.fuel <= 0 ? 3.5 : car.baseTop * (0.62 + 0.38 * c.health / 100);
    if (c.fuel <= 0 && !G._fuelWarned) { G._fuelWarned = true; ui.err('Out of fuel · coast to a gas station (blue dots on the map)'); }
    if (c.fuel > 0) G._fuelWarned = false;
    applyDirt(car, c.dirt);
  }
  if (s.energy < 12 && !G._tiredWarned) { G._tiredWarned = true; ui.err('You are exhausted · eat something or check into a hotel'); }
  if (s.energy > 20) G._tiredWarned = false;
  const uiBusy = ui.modalOpen();
  if (uiBusy) { input.keys.clear(); input.pressed.clear(); }
  // interaction
  const pr = uiBusy ? null : findInteraction();
  ui.setPrompt(pr);
  if (promptAction && input.hit('e')) promptAction();
  if (input.hit('h')) G.audio.horn();
  if (G.inside) {
    player.update(dt, input, interior, null, 0, true);
    interior.update(dt);
    G.crime.tickInside(dt);
    renderer.toneMappingExposure = 0.56;
    bloom.strength = 0.12; grade.uniforms.dusk.value = 0;
    G.audio.engine(false, 0, 0);
  } else {
    const night = env.update(s.hour, player.pos);
    world.updateNight(night);
    world.update(dt, night);
    world.updateSignals(traffic.phase);
    bloom.strength = 0.22 + night * 0.45;
    grade.uniforms.dusk.value = Math.max(0, 1 - Math.abs(s.hour - 19.6) / 1.6);
    const threats = [];
    if (player.mode === 'drive') threats.push({ x: player.car.pos.x, z: player.car.pos.z, car: true, player: true, speed: Math.abs(player.car.speed) });
    else { threats.push({ x: player.pos.x, z: player.pos.z, car: false, speed: 0 }); if (player.car) threats.push({ x: player.car.pos.x, z: player.car.pos.z, car: true, speed: 0 }); }
    traffic.update(dt, threats, world);
    const pedThreats = threats.concat(traffic.cars.map((c) => ({ x: c.x, z: c.z, car: true, speed: c.speed })), G.crime.cops.map((c) => ({ x: c.pos.x, z: c.pos.z, car: true, speed: Math.abs(c.speed) })));
    crowd.update(dt, pedThreats, camera.position);
    player.update(dt, input, world, traffic, night, false);
    G.crime.update(dt);
    const drive = player.mode === 'drive';
    G.audio.engine(drive, drive ? player.car.rpm : 0, drive ? Math.max(0, input.axis().y) : 0, drive ? player.car.loud : 1, drive && player.car.ev);
    const h = traffic.takeHonk();
    if (h) G.audio.horn(Math.hypot(h.x - player.pos.x, h.z - player.pos.z));
    updateGig(dt); updateGPS();
    const t = performance.now() / 1000;
    for (const b of Object.values(beacons)) if (b.visible) { b.children[1].scale.setScalar(1 + Math.sin(t * 3) * 0.08); }
  }
  input.endFrame();
}
function frame() {
  requestAnimationFrame(frame);
  if (!ready) return;
  const dt = Math.min(0.05, clock.getDelta());
  if (G.studio) {
    const m = player.model; if (player.human) player.human.update(dt, 0);
    m.position.set(0, 0, 0); m.rotation.y = G.studioSpin; m.visible = true;
    const ld = $('crLoading'); if (ld && player.human && !ld.classList.contains('hidden')) ld.classList.add('hidden');
    studioCamera(dt);
    renderer.toneMappingExposure = 0.62; bloom.strength = 0.05; grade.uniforms.dusk.value = 0;
    composer.render(); return;
  }
  if (G.showcase) G.showcase.visible = !G.inside && camera.position.distanceToSquared(G.showcase.children[0]?.position || camera.position) < 150 * 150;
  if (started && !G.manual) step(dt);
  else if (!started) { // title fly-over
    const t = performance.now() / 1000 * 0.05;
    env.update(19.4, new THREE.Vector3(240, 0, 240));
    world.updateNight(env.night);
    camera.position.set(240 + Math.cos(t) * 320, 120, 240 + Math.sin(t) * 320);
    camera.lookAt(240, 40, 240);
    traffic.update(dt, [], world);
  }
  if (G.lookCam && started && player.mode !== 'drive') lookCamera();
  if (G.camOverride) { const o = G.camOverride; camera.position.set(...o.pos); camera.lookAt(...o.at); camera.updateMatrixWorld(); }
  composer.render();
  if (started) {
    ui.updateHUD(dt);
    ui.drawMinimap();
    fpsN++; fpsT += dt;
    if (fpsT > 0.5) { fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; $('debug').textContent = `${fps} fps · ${G.qualityName} · ${renderer.info.render.calls} draws`; }
  }
}

// ---------- phone memory budget ----------
// iOS Safari reloads the tab (back to the start screen) when WebGL memory runs out, so on phones
// every texture is scaled down to 512 px (sky 1024 px) before the GPU sees it.
const slimSeen = new WeakSet();
G.slimTextures = (root) => {
  if (!window.LOWMEM || !root) return 0;
  let n = 0;
  const one = (t) => {
    if (!t || !t.isTexture || slimSeen.has(t) || t.isDataTexture || t.isCubeTexture || t.isRenderTargetTexture || t.isCompressedTexture) return;
    const im = t.image; const w = im && (im.naturalWidth || im.width), h = im && (im.naturalHeight || im.height);
    if (!w || !h) return; // still downloading; next sweep
    slimSeen.add(t);
    const max = (t.mapping === THREE.EquirectangularReflectionMapping || w >= h * 1.9) ? 1024 : 512;
    if (Math.max(w, h) <= max) return;
    const k = max / Math.max(w, h), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    try { c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); } catch (e) { return; }
    t.dispose(); t.image = c; t.anisotropy = Math.min(t.anisotropy || 1, 2); t.needsUpdate = true; n++;
  };
  if (root.background && root.background.isTexture) one(root.background);
  root.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) for (const k in m) { const v = m[k]; if (v && v.isTexture) one(v); } });
  return n;
};
G.slimAll = () => { try { G.slimTextures(scene); G.slimTextures(renderPass.scene); if (G.interior?.scene) G.slimTextures(G.interior.scene); } catch (e) { console.warn('slim', e); } };
if (window.LOWMEM) setInterval(() => G.slimAll(), 1500);

// ---------- start ----------
G.autosave = () => { try { if (ready && G.eco) window.name = 'BC1:' + G.eco.exportCode(); } catch (e) { /* ignore */ } };
function startGame() {
  if (started) return;
  if (!ready) { G.wantStart = true; return; }
  G.slimAll();
  try { if (G.creator && G.creator.isOpen()) { G.creator.el.classList.add('hidden'); G.closeStudio(); G.applyOutfit(); } } catch (e) { console.error('creator close', e); }
  $('creator').classList.add('hidden');
  started = true;
  G.autosave();
  G.audio.start();
  $('title').classList.add('hidden');
  $('hud').classList.remove('hidden');
  clock.getDelta();
  ui.toast(G.restored ? 'Welcome back · your avatar and progress were restored' : 'Welcome to Billionaire City. Your 2014 Corolla is parked beside you.');
  setTimeout(() => ui.toast('Visit the Business Academy, buy a business, and grow to $1 billion.'), 2500);
}
// Play works at any time: while the city is still building it shows progress and opens the
// avatar creator automatically when ready (the creator is the opening page).
$('play').addEventListener('click', () => {
  if (!ready) { $('play').textContent = 'Loading city…'; $('play').classList.add('busy'); $('loadStatus').textContent = 'Almost there · the avatar creator opens by itself when the city is ready'; return; }
  if (G.creator && !started) { $('title').classList.add('hidden'); G.creator.open('open'); } else startGame();
});
$('play').textContent = 'Loading city…';
G.startGame = startGame;
G.openLoadSave = () => {
  if (!ready) return;
  ui.modal(`<h2>Load save code</h2><p>Paste the code you copied from Settings.</p><textarea id="titleCode"></textarea><div class="btns"><button class="btn gold sm" id="titleLoadBtn">Load and play</button><button class="btn dark sm" data-m="close">Cancel</button></div>`);
  $('titleLoadBtn').onclick = () => { if (G.loadSave($('titleCode').value)) { ui.closeModal(); startGame(); ui.toast('Save loaded'); } else ui.err('That save code is not valid'); };
};
$('load').addEventListener('click', () => G.openLoadSave());

// test hooks
window.render_game_to_text = () => {
  if (!ready) return JSON.stringify({ loading: true });
  const s = G.eco.state;
  return JSON.stringify({
    started, inside: G.inside, mode: player.mode,
    energy: Math.round(s.energy), fuel: Math.round(G.curCar()?.fuel ?? 0), carHealth: Math.round(G.curCar()?.health ?? 0), shop: G.shop ? { name: G.shop.name, cart: G.shop.cart } : null, bag: s.bag,
    pos: { x: +player.pos.x.toFixed(1), z: +player.pos.z.toFixed(1) },
    car: player.car ? { id: player.car.owned.id, x: +player.car.pos.x.toFixed(1), z: +player.car.pos.z.toFixed(1), kmh: Math.round(player.speedKmh) } : null,
    cash: Math.round(s.cash), level: G.eco.level, xp: s.xp, hour: +s.hour.toFixed(2), day: s.day,
    prompt: $('prompt').classList.contains('hidden') ? null : $('prompt').textContent,
    gig: G.gig ? { stage: G.gig.stage, dist: Math.round(G.gig.dist) } : null,
    owned: { cars: s.cars.length, props: Object.keys(s.props).length, biz: Object.keys(s.biz).length },
    traffic: traffic.cars.length, fps,
    wanted: G.crime.stars, cops: G.crime.cops.length, health: Math.round(G.crime.health), stolen: !!G.crime.stolen, street: G.crime.street,
  });
};
window.advanceTime = (ms) => {
  G.manual = true;
  const n = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < n; i++) step(1 / 60);
  if (G.camOverride) { const o = G.camOverride; camera.position.set(...o.pos); camera.lookAt(...o.at); camera.updateMatrixWorld(); }
  composer.render();
  ui.updateHUD(1 / 60); ui.drawMinimap();
  G.manual = false;
};
window.startGame = startGame;
window.THREE = THREE; G.enterBuilding = enterBuilding; G.enterBrandTest = (id) => enterBrand(id, { pos: new THREE.Vector3(0, 0, 4) });

requestAnimationFrame(() => setTimeout(async () => {
  await loadLogos();
  try { build(); } catch (err) { console.error(err); $('loadStatus').textContent = 'Error: ' + err.message; }
}, 30));
frame();
