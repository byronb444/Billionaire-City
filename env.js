// Sky, sun, day/night cycle, fog and reflections.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PhotoSky } from './sky.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export class Environment {
  constructor(scene, renderer, quality) {
    this.scene = scene;
    this.renderer = renderer;
    this.sky = new Sky();
    this.sky.scale.setScalar(9000);
    const u = this.sky.material.uniforms;
    u.turbidity.value = 6; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.86;
    scene.add(this.sky);
    // stars
    const sg = new THREE.BufferGeometry();
    const pos = [];
    for (let i = 0; i < 1800; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI * 0.48;
      const r = 4000;
      pos.push(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th));
    }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 6, sizeAttenuation: true, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    scene.add(this.stars);

    this.sun = new THREE.DirectionalLight(0xffffff, 3.15);
    this.sun.castShadow = quality.shadows;
    const sz = quality.shadowSize;
    this.sun.shadow.mapSize.set(sz, sz);
    const ext = quality.shadowExtent;
    Object.assign(this.sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 950 });
    // tighter, cleaner shadows with less acne
    this.sun.shadow.bias = -0.00028;
    this.sun.shadow.normalBias = 0.42;
    this.sun.shadow.radius = quality.shadowSize >= 2048 ? 1.8 : 1.2; // soft PCF
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xc5daf5, 0x4a4136, 0.95);
    scene.add(this.hemi);
    // subtle fill light opposite the sun for more realistic ambient bounce
    this.fill = new THREE.DirectionalLight(0xb8cce0, 0.22);
    this.fill.position.set(-1, 0.6, -0.4);
    scene.add(this.fill);

    const pm = new THREE.PMREMGenerator(renderer);
    this.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = this.envTex;
    scene.fog = new THREE.Fog(0xcfd9e0, 180, 1500);
    this.night = 0;
    this.sunDir = new THREE.Vector3();
    this.photo = new PhotoSky(renderer, quality.hdr || '1k');
    scene.add(this.photo.mesh);
  }
  loadPhotoSky(hour, onProgress) { return this.photo.load(hour, onProgress).catch(() => false); }

  // hour 0..24
  update(hour, focus) {
    const dayT = (hour - 6) / 13; // 6:00 -> 19:00
    const elev = Math.sin(dayT * Math.PI) * 62; // degrees
    const az = 110 + dayT * 140;
    const isDay = dayT > 0 && dayT < 1;
    const e = isDay ? elev : -8;
    const phi = THREE.MathUtils.degToRad(90 - e);
    const theta = THREE.MathUtils.degToRad(az);
    this.sunDir.setFromSphericalCoords(1, phi, theta);
    this.sky.material.uniforms.sunPosition.value.copy(this.sunDir);
    // night factor: smooth around sunrise/sunset
    let night;
    if (hour >= 19.6 || hour < 5.2) night = 1;
    else if (hour >= 18) night = clamp01((hour - 18) / 1.6);
    else if (hour < 7) night = 1 - clamp01((hour - 5.2) / 1.8);
    else night = 0;
    this.night = night;
    const golden = isDay ? clamp01(1 - elev / 22) : 0;
    // sun / moon light
    const moon = night > 0.6;
    const ldir = moon ? new THREE.Vector3(-0.4, 0.82, 0.3).normalize() : this.sunDir.clone();
    if (!moon && ldir.y < 0.08) ldir.y = 0.08;
    this.sun.position.copy(focus).addScaledVector(ldir, 420);
    this.sun.target.position.copy(focus);

    const sunCol = new THREE.Color().setRGB(1, lerp(0.97, 0.66, golden), lerp(0.92, 0.42, golden));
    if (moon) sunCol.setRGB(0.58, 0.68, 0.98);
    this.sun.color.copy(sunCol);
    // brighter midday, richer golden hour, soft moonlight
    this.sun.intensity = moon
      ? 0.38
      : lerp(3.45, 2.35, golden) * (1 - night * 0.92);

    this.hemi.intensity = lerp(1.05, 0.16, night);
    this.hemi.color.setRGB(lerp(0.78, 0.22, night), lerp(0.86, 0.3, night), lerp(1, 0.52, night));
    this.hemi.groundColor.setRGB(lerp(0.34, 0.05, night), lerp(0.31, 0.05, night), lerp(0.27, 0.08, night));

    // opposite fill (sky bounce) — stronger in daytime, almost gone at night
    if (this.fill) {
      this.fill.intensity = lerp(0.28, 0.04, night);
      this.fill.color.setRGB(lerp(0.72, 0.25, night), lerp(0.8, 0.32, night), lerp(0.95, 0.5, night));
      this.fill.position.copy(focus).addScaledVector(ldir.clone().multiplyScalar(-1).normalize(), 280);
      this.fill.target.position.copy(focus);
    }

    this.scene.environmentIntensity = lerp(1.0, 0.16, night);

    // fog color follows horizon
    const day = new THREE.Color(0xc9d6df), gold = new THREE.Color(0xe3b98d), nightC = new THREE.Color(0x0c1524);
    const fog = day.clone().lerp(gold, golden * 0.85).lerp(nightC, night);
    this.scene.fog.color.copy(fog);
    this.scene.fog.near = lerp(210, 110, night);
    this.scene.fog.far = lerp(1650, 880, night);
    this.stars.material.opacity = night * 0.92;
    this.sky.material.uniforms.rayleigh.value = lerp(1.55, 3.4, golden);
    this.sky.visible = night < 0.98;
    this.scene.background = night >= 0.98 ? nightC : null;
    // slightly higher daytime exposure for richer materials, still protected at night
    this.renderer.toneMappingExposure = lerp(0.68, 0.98, night);
    // photographic sky overrides the analytic one once the HDR captures are in
    const ps = this.photo.update(hour, this.sunDir, this.scene);
    if (ps) {
      this.sky.visible = false;
      this.scene.background = null;
      this.stars.material.opacity = 0;
      this.scene.fog.color.copy(ps.horizon).multiplyScalar(0.62);
      this.scene.fog.near = lerp(700, 300, night);
      this.scene.fog.far = lerp(7000, 4200, night);
      this.scene.environmentIntensity = Math.min(1.4, ps.envIntensity) * lerp(1, 2.2, night);
      this.hemi.intensity = lerp(0.25, 0.12, night);
      this.renderer.toneMappingExposure = lerp(0.6, 0.9, night);
    } else {
      this.scene.environment = this.envTex;
      this.scene.environmentRotation.set(0, 0, 0);
    }
    return night;
  }
}
