// Realistic skinned humans.
// Bodies: Microsoft Rocketbox scanned-quality avatars (MIT) — textured skin, hair cards, clothing normal maps.
// Motion: motion-captured idle / walk / run / gesture clips (Mixamo rig from the three.js samples)
// retargeted in world space onto the 3ds Max Biped skeleton, with the A-pose aligned to the mocap T-pose.
import * as THREE from 'three';
import { applyLook } from './looks.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const ANIM_URL = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Xbot.glb';
const PEOPLE = new URL('../assets/people/', import.meta.url).href;
// clip ground speeds (m/s) the mocap was authored at; playback is scaled to ground speed (no foot sliding)
const CLIP_SPEED = { walk: 1.42, run: 4.4 };

export const ROSTER = [
  { id: 'Male_Adult_09', sex: 'm', role: 'street' },
  { id: 'Sports_Male_04', sex: 'm', role: 'street' },
  { id: 'Male_Adult_04', sex: 'm', role: 'casual' },
  { id: 'Male_Adult_17', sex: 'm', role: 'casual' },
  { id: 'Business_Male_01', sex: 'm', role: 'business' },
  { id: 'Business_Female_01', sex: 'f', role: 'business' },
  { id: 'Male_Adult_08', sex: 'm', role: 'casual' },
  { id: 'Female_Adult_02', sex: 'f', role: 'casual' },
  { id: 'Business_Male_02', sex: 'm', role: 'business' },
  { id: 'Female_Adult_04', sex: 'f', role: 'casual' },
  { id: 'Male_Adult_12', sex: 'm', role: 'casual' },
  { id: 'Business_Female_04', sex: 'f', role: 'business' },
  { id: 'Male_Adult_01', sex: 'm', role: 'casual' },
  { id: 'Female_Adult_07', sex: 'f', role: 'casual' },
  { id: 'Business_Male_03', sex: 'm', role: 'business' },
  { id: 'Business_Female_02', sex: 'f', role: 'business' },
  { id: 'Male_Adult_02', sex: 'm', role: 'casual' },
  { id: 'Female_Adult_01', sex: 'f', role: 'casual' },
  { id: 'Business_Male_05', sex: 'm', role: 'business' },
  { id: 'Male_Adult_18', sex: 'm', role: 'casual' },
  { id: 'Business_Male_06', sex: 'm', role: 'business' },
  { id: 'Police_Male_01', sex: 'm', role: 'police' },
];

// 3ds Max Biped -> Mixamo key (prefix stripped)
const BIP = {
  Pelvis: 'Hips', Spine: 'Spine', Spine1: 'Spine1', Spine2: 'Spine2', Neck: 'Neck', Head: 'Head',
};
const SIDE = { L: 'Left', R: 'Right' };
const LIMB = { Clavicle: 'Shoulder', UpperArm: 'Arm', Forearm: 'ForeArm', Hand: 'Hand', Thigh: 'UpLeg', Calf: 'Leg', Foot: 'Foot', Toe0: 'ToeBase' };
const FING = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
function keyOf(name) {
  if (name.startsWith('mixamorig')) return name.slice(9);
  const m = name.match(/^Bip01_(.+)$/); if (!m) return null;
  const r = m[1];
  if (BIP[r]) return BIP[r];
  const s = r.match(/^([LR])_(\w+)$/); if (!s) return null;
  const side = SIDE[s[1]], part = s[2];
  if (LIMB[part]) return side + LIMB[part];
  const f = part.match(/^Finger(\d)(\d?)$/);
  if (f) return side + 'Hand' + FING[+f[1]] + (f[2] === '' ? 1 : +f[2] + 1);
  return null;
}
// child used to define each bone's direction when aligning the rest pose
const AIM = {};
for (const s of ['Left', 'Right']) {
  Object.assign(AIM, { [s + 'Shoulder']: s + 'Arm', [s + 'Arm']: s + 'ForeArm', [s + 'ForeArm']: s + 'Hand', [s + 'Hand']: s + 'HandMiddle1',
    [s + 'UpLeg']: s + 'Leg', [s + 'Leg']: s + 'Foot' });
  for (const f of FING) { AIM[s + 'Hand' + f + '1'] = s + 'Hand' + f + '2'; AIM[s + 'Hand' + f + '2'] = s + 'Hand' + f + '3'; }
}

const T = { people: {} };
let animP = null;
const peopleP = {};

function loadAnim() {
  if (animP) return animP;
  animP = new Promise((res) => new GLTFLoader().load(ANIM_URL, (g) => {
    const clips = {};
    for (const n of ['idle', 'walk', 'run', 'agree', 'headShake']) clips[n] = g.animations.find((a) => a.name === n);
    T.anim = { scene: g.scene, clips };
    res(true);
  }, undefined, () => res(false)));
  return animP;
}

const tgaStub = { load: () => new THREE.Texture(), setPath() { return this; }, setCrossOrigin() { return this; } };
const texL = new THREE.TextureLoader();
const texCache = {};
function tex(url, srgb) {
  if (texCache[url]) return texCache[url];
  const t = texL.load(url); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.flipY = true;
  return (texCache[url] = t);
}

export function loadPerson(id) {
  if (peopleP[id]) return peopleP[id];
  peopleP[id] = loadAnim().then((ok) => new Promise((res) => {
    if (!ok) return res(null);
    const mgr = new THREE.LoadingManager();
    mgr.addHandler(/\.tga$/i, tgaStub);
    new FBXLoader(mgr).load(PEOPLE + id + '/' + id + '.fbx', (o) => {
      o.animations = [];
      const dir = PEOPLE + id + '/';
      o.traverse((n) => {
        if (!n.isMesh) return;
        n.castShadow = true; n.receiveShadow = true; n.frustumCulled = false;
        const src = [].concat(n.material);
        const mats = src.map((m) => {
          const name = m.name; // e.g. m005_body, m005_head, m005_opacity, f015_glasses
          const glasses = /glasses/.test(name);
          const alpha = /opacity/.test(name) || glasses;
          const base = glasses ? name.replace(/_opacity$/, '') + '_opacity' : name;
          const isHead = /head/.test(name);
          const mat = new THREE.MeshStandardMaterial({
            name,
            map: tex(dir + base + '_color' + (alpha ? '.png' : '.jpg'), true),
            roughness: isHead ? 0.55 : 0.78, metalness: 0,
            envMapIntensity: 0.75,
          });
          if (!alpha) { mat.normalMap = tex(dir + base + '_normal.jpg', false); mat.normalScale.set(1, -1); }
          else if (glasses) { mat.transparent = true; mat.roughness = 0.1; mat.metalness = 0.3; mat.depthWrite = false; }
          else { mat.alphaTest = 0.38; mat.side = THREE.DoubleSide; mat.roughness = 0.6; }
          if (isHead) mat.userData.skin = true;
          return mat;
        });
        n.material = Array.isArray(n.material) ? mats : mats[0];
      });
      o.scale.setScalar(0.01);
      o.updateMatrixWorld(true);
      alignRest(T.anim.scene, o);
      const clips = {};
      for (const [k, c] of Object.entries(T.anim.clips)) if (c) clips[k] = retarget(T.anim.scene, c, o);
      T.people[id] = { scene: o, clips };
      res(T.people[id]);
    }, undefined, () => res(null));
  }));
  return peopleP[id];
}

export function personReady(id) { return !!T.people[id]; }
export function readyPeople() { return Object.keys(T.people); }

// ---------- face swap ----------
// All Rocketbox scans share the same Bip01 skeleton, so a donor's head + hair triangles can be
// re-bound to another character's bones: any face on any body.
const FACE_RE = /_head$|opacity/;
export function graftFace(model, faceId) {
  const dp = T.people[faceId]; if (!dp) return null;
  let tgt = null; model.traverse((o) => { if (o.isSkinnedMesh && !o.userData.face && !tgt) tgt = o; });
  let src = null; dp.scene.traverse((o) => { if (o.isSkinnedMesh && !src) src = o; });
  if (!tgt || !src) return null;
  const sm = [].concat(src.material), keep = sm.map((m) => FACE_RE.test(m.name) && !/glasses/.test(m.name));
  const g = src.geometry, ranges = g.groups.filter((r) => keep[r.materialIndex]);
  const total = ranges.reduce((a, r) => a + r.count, 0); if (!total) return null;
  const ng = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
    const A = g.attributes[a]; if (!A) continue;
    const arr = new A.array.constructor(total * A.itemSize); let o = 0;
    for (const r of ranges) { arr.set(A.array.subarray(r.start * A.itemSize, (r.start + r.count) * A.itemSize), o); o += r.count * A.itemSize; }
    ng.setAttribute(a, new THREE.BufferAttribute(arr, A.itemSize, A.normalized));
  }
  const newIdx = []; const mats = []; sm.forEach((m, i) => { if (keep[i]) { newIdx[i] = mats.length; mats.push(m); } });
  let off = 0; for (const r of ranges) { ng.addGroup(off, r.count, newIdx[r.materialIndex]); off += r.count; }
  const tb = {}; model.traverse((o) => { if (o.isBone) tb[o.name] = o; });
  const head = Object.values(tb).find((b) => /Head$/.test(b.name));
  const bones = src.skeleton.bones.map((b) => tb[b.name] || head);
  const mesh = new THREE.SkinnedMesh(ng, mats);
  mesh.name = 'face_' + faceId; mesh.userData.face = faceId;
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  mesh.position.copy(tgt.position); mesh.quaternion.copy(tgt.quaternion); mesh.scale.copy(tgt.scale);
  tgt.parent.add(mesh);
  mesh.bind(new THREE.Skeleton(bones, src.skeleton.boneInverses.map((m) => m.clone())), src.bindMatrix.clone());
  // hide the body's own head + hair
  tgt.material = [].concat(tgt.material).map((m) => { if (FACE_RE.test(m.name) && !/glasses/.test(m.name)) { const c = m.clone(); c.visible = false; return c; } return m; });
  if (!Array.isArray(src.material) && !Array.isArray(tgt.material)) tgt.material = tgt.material;
  return mesh;
}

// ---------- retargeting ----------
function boneMap(root) {
  const map = {};
  root.traverse((o) => { if (o.isBone) { const k = keyOf(o.name); if (k && !map[k]) map[k] = o; } });
  return map;
}
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const wpos = (b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
const wquat = (b) => { b.matrixWorld.decompose(_p, _q, _s); return _q.clone(); };

// rotate target limbs so their rest directions match the mocap skeleton (A-pose -> T-pose)
function alignRest(srcScene, tgt) {
  srcScene.updateMatrixWorld(true); tgt.updateMatrixWorld(true);
  const S = boneMap(srcScene), Tg = boneMap(tgt);
  const order = []; tgt.traverse((o) => { if (o.isBone) { const k = keyOf(o.name); if (k && Tg[k] === o) order.push(k); } });
  for (const k of order) {
    const c = AIM[k]; if (!c || !S[k] || !S[c] || !Tg[c]) continue;
    const b = Tg[k];
    const ds = wpos(S[c]).sub(wpos(S[k])).normalize();
    const dt = wpos(Tg[c]).sub(wpos(b)).normalize();
    const delta = new THREE.Quaternion().setFromUnitVectors(dt, ds);
    const nw = delta.multiply(wquat(b));
    const pq = wquat(b.parent);
    b.quaternion.copy(pq.invert().multiply(nw));
    b.updateMatrixWorld(true);
  }
}

function retarget(srcScene, clip, tgtScene, fps = 30) {
  const src = SkeletonUtils.clone(srcScene);
  src.updateMatrixWorld(true); tgtScene.updateMatrixWorld(true);
  const S = boneMap(src), Tg = boneMap(tgtScene);
  const restS = {}, restT = {};
  for (const k in S) restS[k] = { q: wquat(S[k]), p: wpos(S[k]) };
  for (const k in Tg) restT[k] = { q: wquat(Tg[k]), p: wpos(Tg[k]) };
  const mixer = new THREE.AnimationMixer(src);
  mixer.clipAction(clip).play();
  const order = []; tgtScene.traverse((o) => { if (o.isBone) { const k = keyOf(o.name); if (k && Tg[k] === o) order.push(k); } });
  const anim = order.filter((k) => S[k]);
  const n = Math.max(2, Math.round(clip.duration * fps) + 1);
  const times = new Float32Array(n);
  const qv = {}; anim.forEach((k) => (qv[k] = new Float32Array(n * 4)));
  const hipP = new Float32Array(n * 3);
  const ratio = (restT.Hips.p.y - 0) / restS.Hips.p.y;
  const hipParentInv = new THREE.Matrix4().copy(Tg.Hips.parent.matrixWorld).invert();
  const tmp = new THREE.Quaternion();
  for (let f = 0; f < n; f++) {
    const t = Math.min(clip.duration, f / fps); times[f] = t;
    mixer.setTime(t); src.updateMatrixWorld(true);
    const world = {};
    for (const k of order) {
      const tb = Tg[k];
      const pk = tb.parent && tb.parent.isBone ? keyOf(tb.parent.name) : null;
      const pw = pk && world[pk] ? world[pk] : wquat(tb.parent);
      let At;
      if (S[k]) {
        const As = wquat(S[k]);
        At = As.multiply(tmp.copy(restS[k].q).invert()).multiply(restT[k].q);
        if (k === 'Hips') {
          const d = wpos(S.Hips).sub(restS.Hips.p).multiplyScalar(ratio).add(restT.Hips.p).applyMatrix4(hipParentInv);
          hipP.set([d.x, d.y, d.z], f * 3);
        }
        const local = pw.clone().invert().multiply(At);
        qv[k].set([local.x, local.y, local.z, local.w], f * 4);
      } else At = pw.clone().multiply(tb.quaternion);
      world[k] = At;
    }
  }
  const tracks = anim.map((k) => new THREE.QuaternionKeyframeTrack(Tg[k].name + '.quaternion', times, qv[k]));
  tracks.push(new THREE.VectorKeyframeTrack(Tg.Hips.name + '.position', times, hipP));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

// ---------- accessories ----------
let capTex = null;
function makeCap(color = '#1a1a1a', s = 1) {
  const key = color;
  if (!capTex || capTex.userData.key !== key) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = color; x.fillRect(0, 0, 512, 256);
    const lum = parseInt(String(color).slice(1, 3) || '33', 16) * 0.3 + parseInt(String(color).slice(3, 5) || '33', 16) * 0.59 + parseInt(String(color).slice(5, 7) || '33', 16) * 0.11;
    x.fillStyle = lum > 140 ? '#111' : '#f2efe8'; x.font = 'bold 56px Georgia, serif'; x.textAlign = 'center'; x.fillText('BC', 256, 200);
    x.strokeStyle = 'rgba(0,0,0,0.10)'; for (let i = 0; i < 512; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); }
    capTex = new THREE.CanvasTexture(c); capTex.colorSpace = THREE.SRGBColorSpace; capTex.userData.key = key;
  }
  const g = new THREE.Group();
  const fit = typeof s === 'object' ? s : null;
  const sc = fit ? 1 : s;
  const rx = fit ? fit.rx : 0.112 * sc, ry = fit ? fit.ry : 0.1 * sc, rz = fit ? fit.rz : 0.124 * sc;
  const front = new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.85 });
  const mesh = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  // crown: front panel (textured) + back, ellipsoid sized to the wearer's skull
  const fr = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, Math.PI * 0.18, Math.PI * 0.64, 0, Math.PI * 0.53), front);
  const bk = new THREE.Mesh(new THREE.SphereGeometry(0.995, 32, 16, Math.PI * 0.82, Math.PI * 1.36, 0, Math.PI * 0.53), mesh);
  for (const m of [fr, bk]) { m.scale.set(rx, ry, rz); m.castShadow = true; g.add(m); }
  const br = rx * 0.86;
  const brimG = new THREE.CylinderGeometry(br, br, 0.006, 28, 1, false, -Math.PI * 0.42, Math.PI * 0.84);
  const pos = brimG.attributes.position;
  for (let i = 0; i < pos.count; i++) { const px = pos.getX(i), pz = pos.getZ(i); pos.setZ(i, pz * 1.5); pos.setY(i, pos.getY(i) - (px * px) / (br * 1.6)); }
  brimG.computeVertexNormals();
  const brim = new THREE.Mesh(brimG, new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  brim.position.set(0, ry * 0.02, rz * 0.42); brim.rotation.x = 0.04; brim.castShadow = true; g.add(brim);
  const btn = new THREE.Mesh(new THREE.SphereGeometry(rx * 0.08, 8, 6), mesh); btn.position.y = ry * 0.99; g.add(btn);
  if (!fit) return g;
  g.scale.setScalar(s);
  return g;
}

// measure the skinned skull (head + hair groups, visible meshes) to size a cap that actually fits
function headFit(model) {
  const pts = [], v = new THREE.Vector3();
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isSkinnedMesh || !o.visible) return;
    const ms = [].concat(o.material), g = o.geometry, P = g.attributes.position;
    const groups = g.groups.length ? g.groups : [{ start: 0, count: P.count, materialIndex: 0 }];
    for (const gr of groups) {
      const m = ms[gr.materialIndex] || ms[0];
      if (!m || m.visible === false || !/_head|opacity/.test(m.name) || /glasses/.test(m.name)) continue;
      const idx = g.index;
      for (let k = gr.start; k < gr.start + gr.count; k += 3) {
        const i = idx ? idx.getX(k) : k;
        v.fromBufferAttribute(P, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); pts.push(v.x, v.y, v.z);
      }
    }
  });
  if (pts.length < 30) return null;
  let top = -1e9; for (let i = 1; i < pts.length; i += 3) top = Math.max(top, pts[i]);
  const band = (lo, hi) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0; for (let i = 0; i < pts.length; i += 3) { const y = pts[i + 1]; if (y < top - hi || y > top - lo) continue; n++; x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 2]); z1 = Math.max(z1, pts[i + 2]); } return n ? { x0, x1, z0, z1 } : null; };
  const h = band(0.05, 0.085) || band(0, 0.1); if (!h) return null;
  const ry = 0.088 * Math.max(0.85, Math.min(1.25, (h.x1 - h.x0) / 0.15));
  const rx = (h.x1 - h.x0) / 2 + 0.016, rz = (h.z1 - h.z0) / 2 + 0.02;
  return { rx, ry: ry + 0.008, rz, c: new THREE.Vector3((h.x0 + h.x1) / 2, top + 0.026 - ry - 0.008, (h.z0 + h.z1) / 2) };
}
const METALS = { gold: '#e9c46a', yellow: '#e9c46a', white: '#e4e6e8', silver: '#cfd3d6', rose: '#e3a58c', black: '#1b1b1d', steel: '#c3c7cb' };
const metalMat = (m = 'gold', iced = false) => iced
  ? new THREE.MeshPhysicalMaterial({ color: '#f4f8ff', metalness: 0.9, roughness: 0.05, iridescence: 0.6, clearcoat: 1, emissive: '#22262c', emissiveIntensity: 0.4 })
  : new THREE.MeshStandardMaterial({ color: METALS[m] || m, metalness: 1, roughness: 0.18 });
// sunglasses / optical frames. style: aviator | wayfarer | round | sport | cateye | square
function makeGlasses(style = 'wayfarer', frame = '#111', lens = '#1c2228', s = 1) {
  const g = new THREE.Group(), metal = /aviator|round/.test(style);
  const fm = metal ? metalMat(frame) : new THREE.MeshStandardMaterial({ color: frame, roughness: 0.35, metalness: 0.1 });
  const clear = lens === 'clear';
  const lm = new THREE.MeshPhysicalMaterial({ color: clear ? '#ffffff' : lens, transparent: true, opacity: clear ? 0.12 : 0.82, roughness: 0.02, metalness: clear ? 0 : 0.4, clearcoat: 1 });
  const W = { aviator: [0.026, 0.024], wayfarer: [0.026, 0.019], round: [0.021, 0.021], sport: [0.03, 0.02], cateye: [0.027, 0.018], square: [0.026, 0.02] }[style] || [0.026, 0.02];
  for (const sx of [-1, 1]) {
    const shape = new THREE.Shape(); const [rx, ry] = W;
    if (style === 'round') shape.absarc(0, 0, rx, 0, Math.PI * 2);
    else if (style === 'aviator') { shape.moveTo(-rx, ry * 0.5); shape.quadraticCurveTo(0, ry * 0.9, rx, ry * 0.5); shape.quadraticCurveTo(rx * 1.05, -ry * 0.9, sx * 0, -ry); shape.quadraticCurveTo(-rx * 1.05, -ry * 0.5, -rx, ry * 0.5); }
    else { shape.moveTo(-rx, ry); shape.lineTo(rx, ry * (style === 'cateye' ? 1.25 : 1)); shape.quadraticCurveTo(rx, -ry, rx * 0.6, -ry); shape.lineTo(-rx * 0.7, -ry); shape.quadraticCurveTo(-rx, -ry, -rx, ry); }
    const lensM = new THREE.Mesh(new THREE.ShapeGeometry(shape, 16), lm);
    const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(shape.getPoints(24).map((p) => new THREE.Vector3(p.x, p.y, 0)), true), 40, metal ? 0.0012 : 0.0028, 5, true), fm);
    const side = new THREE.Group(); side.add(lensM, rim); side.position.set(sx * 0.033, 0, 0); if (sx < 0) side.scale.x = -1; g.add(side);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.003, metal ? 0.0025 : 0.006, 0.1), fm); arm.position.set(sx * 0.066, 0.004, -0.055); arm.rotation.y = sx * -0.06; g.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.016, 6), fm); bridge.rotation.z = Math.PI / 2; bridge.position.set(0, W[1] * 0.45, 0.002); g.add(bridge);
  if (style === 'aviator') { const top = bridge.clone(); top.scale.y = 2.6; top.position.y = W[1] * 0.85; g.add(top); }
  g.scale.setScalar(s); return g;
}
function makeWatch(metal = 'steel', face = '#0f1a2e', iced = false, s = 1) {
  const g = new THREE.Group(), m = metalMat(metal, iced);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 24), m); band.scale.set(1, 0.8, 1.6); g.add(band);
  const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.009, 24), m); caseM.rotation.x = Math.PI / 2; caseM.position.z = 0.032; g.add(caseM);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.015, 24), new THREE.MeshStandardMaterial({ color: face, roughness: 0.3, metalness: 0.3 })); dial.position.z = 0.0368; g.add(dial);
  g.scale.setScalar(s); return g;
}
function makeEarrings(kind = 'stud', s = 1) {
  const g = new THREE.Group(), iced = kind === 'stud';
  for (const sx of [-1, 1]) {
    const e = kind === 'hoop' ? new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0018, 6, 20), metalMat('gold')) : new THREE.Mesh(new THREE.OctahedronGeometry(0.0055), metalMat('white', iced));
    e.position.set(sx * 0.074, kind === 'hoop' ? -0.012 : 0, 0); if (kind === 'hoop') e.rotation.y = Math.PI / 2; g.add(e);
  }
  g.scale.setScalar(s); return g;
}
function makeChain(s = 1, metal = 'gold', kind = 'rope') {
  const iced = kind === 'iced' || kind === 'tennis';
  const gold = metalMat(metal, iced);
  // closed draped curve: around the back of the neck, over the collarbones, hanging down the chest
  const P = [[0, 0.035, -0.065], [0.055, 0.03, -0.045], [0.075, 0.015, 0.0], [0.072, -0.03, 0.06], [0.05, -0.085, 0.098], [0, -0.115, 0.112],
    [-0.05, -0.085, 0.098], [-0.072, -0.03, 0.06], [-0.075, 0.015, 0.0], [-0.055, 0.03, -0.045]].map((p) => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(P, true, 'centripetal');
  const thick = { cuban: 0.0065, rope: 0.0042, tennis: 0.0038, iced: 0.007, box: 0.0028, figaro: 0.0036 }[kind] || 0.0042;
  const t = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, thick, kind === 'cuban' ? 4 : 6, true), gold);
  t.castShadow = true;
  const g = new THREE.Group(); g.add(t);
  if (kind === 'iced' || kind === 'cuban') { const pd = new THREE.Mesh(kind === 'iced' ? new THREE.OctahedronGeometry(0.022) : new THREE.CylinderGeometry(0.014, 0.014, 0.004, 16), metalMat(metal, kind === 'iced')); pd.position.set(0, -0.135, 0.114); if (kind === 'cuban') pd.rotation.x = Math.PI / 2; g.add(pd); }
  g.scale.setScalar(s);
  return g;
}

// ---------- instances ----------
export class Human {
  constructor(id, opts = {}) {
    // accessories saved on the look (glasses, chain, watch, earrings, cap) apply unless overridden
    if (opts.look) { opts = { ...opts }; for (const k of ['cap', 'capColor', 'chain', 'metal', 'glasses', 'frame', 'lens', 'watch', 'watchMetal', 'watchFace', 'earrings']) if (opts[k] === undefined && opts.look[k] !== undefined) opts[k] = opts.look[k]; }
    const tp = T.people[id] || T.people[readyPeople()[0]];
    this.id = tp === T.people[id] ? id : readyPeople()[0];
    this.root = new THREE.Group();
    this.model = SkeletonUtils.clone(tp.scene);
    this.model.scale.setScalar(0.01 * (opts.height || 1));
    this.root.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.act = {};
    for (const [n, c] of Object.entries(tp.clips)) {
      const a = this.mixer.clipAction(c);
      a.play(); a.setEffectiveWeight(n === 'idle' ? 1 : 0); this.act[n] = a;
    }
    this.mixer.setTime(Math.random() * 3);
    this.w = { idle: 1, walk: 0, run: 0, agree: 0, headShake: 0 };
    this.gesture = null; this.gT = 0;
    this.root.userData.human = this;
    const face = opts.look && opts.look.face;
    if (face && face !== this.id && T.people[face]) { try { graftFace(this.model, face); } catch (e) { console.warn('face swap', e); } }
    if (opts.look) applyLook(this.model, this.id, (ROSTER.find((r) => r.id === this.id) || {}).sex || 'm', opts.look);
    if (opts.cap || opts.chain || opts.glasses || opts.watch || opts.earrings) this.accessorize(opts);
  }
  // rigid accessories parented to bones (cap on the head, chain on the upper chest)
  accessorize(opts) {
    this.model.updateMatrixWorld(true);
    const bones = boneMap(this.model);
    const attach = (bone, obj, worldPos, worldQuat) => {
      const want = new THREE.Matrix4().compose(worldPos, worldQuat || new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      const local = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(want);
      local.decompose(obj.position, obj.quaternion, obj.scale);
      bone.add(obj);
    };
    const sc = this.model.scale.x / 0.01;
    if (opts.cap && bones.Head) {
      const hp = wpos(bones.Head);
      const fit = headFit(this.model);
      if (fit) attach(bones.Head, makeCap(opts.capColor, fit), fit.c);
      else attach(bones.Head, makeCap(opts.capColor, sc), hp.clone().add(new THREE.Vector3(0, 0.11 * sc, -0.005 * sc)));
      // hide the hair cards that would poke through the cap
      this.model.traverse((o) => { if (o.isMesh) { const ms = [].concat(o.material); ms.forEach((m) => { if (/opacity/.test(m.name)) { const c = m.clone(); c.alphaTest = 0.85; o.material = Array.isArray(o.material) ? o.material.map((x) => (x === m ? c : x)) : c; } }); } });
    }
    if (opts.chain && (bones.Spine2 || bones.Neck)) {
      const b = bones.Neck || bones.Spine2;
      const np = wpos(b);
      attach(b, makeChain(sc, opts.metal || 'gold', typeof opts.chain === 'string' ? opts.chain : 'rope'), np.clone().add(new THREE.Vector3(0, (opts.chainY ?? -0.02) * sc, (opts.chainZ ?? 0.0) * sc)));
    }
    if (opts.glasses && bones.Head) {
      const hp = wpos(bones.Head);
      attach(bones.Head, makeGlasses(opts.glasses, opts.frame || '#111', opts.lens || '#1c2228', sc), hp.clone().add(new THREE.Vector3(0, (opts.glassY ?? 0.074) * sc, (opts.glassZ ?? 0.114) * sc)));
    }
    if (opts.earrings && bones.Head) {
      const hp = wpos(bones.Head);
      attach(bones.Head, makeEarrings(opts.earrings, sc), hp.clone().add(new THREE.Vector3(0, 0.035 * sc, 0.005 * sc)));
    }
    if (opts.watch && bones.LeftHand && bones.LeftForeArm) {
      const hp = wpos(bones.LeftHand), fp = wpos(bones.LeftForeArm), dir = hp.clone().sub(fp).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      const at = hp.clone().addScaledVector(dir, -0.045 * sc);
      const w = makeWatch(opts.watchMetal || 'steel', opts.watchFace || '#0f1a2e', opts.watch === 'iced', sc);
      w.children.forEach((c) => { c.rotation.x += Math.PI / 2; });
      attach(bones.LeftHand.parent || bones.LeftHand, w, at, q);
    }
  }
  setVisible(v) { this.root.visible = v; }
  // talking gesture (store staff, idle peds)
  talk(kind = 'agree', dur = 2.4) { if (this.act[kind]) { this.gesture = kind; this.gT = dur; this.act[kind].time = 0; } }
  // speed in m/s; blends idle / walk / run and scales playback to the stride
  update(dt, speed, airborne = false) {
    const s = airborne ? 0 : speed;
    let wi = 0, ww = 0, wr = 0;
    if (airborne) { wr = 1; }
    else if (s < 0.12) wi = 1;
    else if (s < CLIP_SPEED.walk) { ww = Math.min(1, s / CLIP_SPEED.walk * 1.6); wi = 1 - ww; }
    else if (s < CLIP_SPEED.run) { wr = (s - CLIP_SPEED.walk) / (CLIP_SPEED.run - CLIP_SPEED.walk); ww = 1 - wr; }
    else wr = 1;
    let wg = 0;
    if (this.gesture) { this.gT -= dt; if (this.gT <= 0 || s > 0.3) this.gesture = null; else wg = 1; }
    const k = 1 - Math.exp(-dt * 7);
    const blend = (n, v) => { this.w[n] += (v - this.w[n]) * k; this.act[n]?.setEffectiveWeight(this.w[n]); };
    blend('idle', wi * (1 - wg)); blend('walk', ww); blend('run', wr);
    blend('agree', this.gesture === 'agree' ? wi * wg : 0); blend('headShake', this.gesture === 'headShake' ? wi * wg : 0);
    // phase-sync walk & run (same normalized cycle rate) so the blend never scissors the legs
    const wa = this.act.walk, ra = this.act.run;
    const wd = wa.getClip().duration, rd = ra.getClip().duration;
    const rw = Math.max(0.6, s / CLIP_SPEED.walk) / wd, rr = Math.max(0.75, s / CLIP_SPEED.run) / rd;
    const tot = this.w.walk + this.w.run;
    const rate = airborne ? 0.25 / rd : tot > 0.01 ? (rw * this.w.walk + rr * this.w.run) / tot : rw;
    wa.timeScale = rate * wd; ra.timeScale = rate * rd;
    ra.time = (wa.time / wd) * rd;
    this.mixer.update(dt);
  }
  dispose() { this.root.removeFromParent(); this.mixer.stopAllAction(); }
}
