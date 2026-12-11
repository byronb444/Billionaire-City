import { REAL_STORES, BRAND_CATALOG, FOOD_CATALOG, GAS_EXTRA } from './brands.js';
// Game content: vehicles, customization, businesses, academy.
// Prices are simulated in-game values, not live dealership listings.

export const VEHICLES = [
  { id: 'corolla14', year: 2014, make: 'Toyota', model: 'Corolla LE', cond: 'Pre-owned', price: 9800, body: 'sedan', top: 46, accel: 7.5, handling: 0.9, color: '#9aa3ab', len: 4.6, wid: 1.78, model3d: 'sport' },
  { id: 'civic19', year: 2019, make: 'Honda', model: 'Civic Si', cond: 'Pre-owned', price: 19500, body: 'sedan', top: 52, accel: 9, handling: 1.05, color: '#1f4fa8', len: 4.55, wid: 1.8, model3d: 'hatch' },
  { id: 'camry22', year: 2022, make: 'Toyota', model: 'Camry XSE', cond: 'Pre-owned', price: 26400, body: 'sedan', top: 52, accel: 8.6, handling: 0.95, color: '#7b0f1a', len: 4.88, wid: 1.84, model3d: 'exec' },
  { id: 'wrangler18', year: 2018, make: 'Jeep', model: 'Wrangler Rubicon', cond: 'Pre-owned', price: 31500, body: 'suv', top: 44, accel: 7.4, handling: 0.82, color: '#3f5f36', len: 4.3, wid: 1.9, boxy: true, model3d: 'offroad' },
  { id: 'f15023', year: 2023, make: 'Ford', model: 'F-150 XLT', cond: 'Pre-owned', price: 42900, body: 'pickup', top: 48, accel: 8, handling: 0.8, color: '#1c2a3d', len: 5.9, wid: 2.03 },
  { id: 'mustang25', year: 2025, make: 'Ford', model: 'Mustang GT', cond: 'New', price: 58900, body: 'coupe', top: 70, accel: 12, handling: 1.08, color: '#e3c11d', len: 4.8, wid: 1.92, model3d: 'muscle' },
  { id: 'corvette24', year: 2024, make: 'Chevrolet', model: 'Corvette Stingray', cond: 'New', price: 72400, body: 'midengine', top: 82, accel: 14, handling: 1.2, color: '#c8102e', len: 4.63, wid: 1.93, model3d: 'gt' },
  { id: 'models25', year: 2025, make: 'Tesla', model: 'Model S Plaid', cond: 'New', price: 89990, body: 'sedan', top: 78, accel: 16, handling: 1.08, color: '#f2f2f2', len: 5.0, wid: 1.96, smooth: true, model3d: 'ev' },
  { id: 'escalade25', year: 2025, make: 'Cadillac', model: 'Escalade', cond: 'New', price: 104900, body: 'suv', top: 56, accel: 9, handling: 0.85, color: '#0d0d0f', len: 5.38, wid: 2.06, model3d: 'suv' },
  { id: 'porsche24', year: 2024, make: 'Porsche', model: '911 Carrera S', cond: 'New', price: 131300, body: 'coupe', top: 84, accel: 14.5, handling: 1.25, color: '#9fb7c9', len: 4.52, wid: 1.85, rear: true, model3d: 'rearcoupe' },
  { id: 'chevelle70', year: 1970, make: 'Chevrolet', model: 'Chevelle SS 454', cond: 'Classic', price: 96000, body: 'muscle', top: 62, accel: 10.5, handling: 0.85, color: '#0f5132', len: 5.0, wid: 1.92, model3d: 'muscle' },
  { id: 'mustang67', year: 1967, make: 'Ford', model: 'Mustang Fastback', cond: 'Classic', price: 148000, body: 'muscle', top: 60, accel: 10, handling: 0.88, color: '#2f5aa8', len: 4.6, wid: 1.8, fastback: true, model3d: 'muscle' },
  { id: 'challenger23', year: 2023, make: 'Dodge', model: 'Challenger SRT Hellcat', cond: 'Pre-owned', price: 64900, body: 'muscle', top: 78, accel: 13, handling: 0.95, color: '#b3121b', len: 5.02, wid: 1.92, model3d: 'muscle' },
  { id: 'fiat500', year: 2019, make: 'Fiat', model: '500 Lounge', cond: 'Pre-owned', price: 12900, body: 'sedan', top: 44, accel: 6.5, handling: 1.0, color: '#9fd8c4', len: 3.6, wid: 1.63, model3d: 'retro' },
  { id: 'maybach25', year: 2025, make: 'Mercedes-Maybach', model: 'S 680', cond: 'New', price: 238000, body: 'sedan', top: 70, accel: 11, handling: 0.95, color: '#d8c8a4', len: 5.47, wid: 1.92, lux: true, model3d: 'limo' },
  { id: 'f458', year: 2015, make: 'Ferrari', model: '458 Italia', cond: 'Pre-owned', price: 229000, body: 'midengine', top: 90, accel: 16, handling: 1.28, color: '#c8102e', len: 4.53, wid: 1.94, wedge: true, model3d: 'ferrari' },
  { id: 'huracan24', year: 2024, make: 'Lamborghini', model: 'Huracán EVO', cond: 'New', price: 268000, body: 'midengine', top: 92, accel: 17, handling: 1.3, color: '#7fc241', len: 4.52, wid: 1.93, wedge: true, model3d: 'supercar' },
  { id: 'cullinan25', year: 2025, make: 'Rolls-Royce', model: 'Cullinan', cond: 'New', price: 392000, body: 'suv', top: 64, accel: 10.5, handling: 0.9, color: '#2b2f3a', len: 5.34, wid: 2.0, lux: true, model3d: 'suv' },
];
import { catalogSpec } from './catalog.js';
export const vehicleById = (id) => VEHICLES.find((v) => v.id === id) || catalogSpec(id);

export const PAINTS = [
  { name: 'Racing Red', hex: '#c8102e' }, { name: 'Obsidian', hex: '#0d0d0f' }, { name: 'Glacier White', hex: '#f2f2f2' },
  { name: 'Silver Metallic', hex: '#a8b0b8' }, { name: 'Midnight Blue', hex: '#14284b' }, { name: 'Grabber Blue', hex: '#1f7ac2' },
  { name: 'Sunburst Yellow', hex: '#e3c11d' }, { name: 'Verde Mantis', hex: '#7fc241' }, { name: 'British Racing Green', hex: '#0f5132' },
  { name: 'Burnt Orange', hex: '#d2560f' }, { name: 'Royal Purple', hex: '#5b2a86' }, { name: 'Champagne Gold', hex: '#c9b27a' },
];
export const FINISHES = [
  { id: 'gloss', name: 'Gloss', price: 0, rough: 0.28, clear: 1 },
  { id: 'metallic', name: 'Metallic', price: 2500, rough: 0.22, clear: 1, metal: 0.55 },
  { id: 'matte', name: 'Matte (3M 2080 matte wrap)', price: 4800, rough: 0.75, clear: 0 },
  { id: 'pearl', name: 'Pearl', price: 6500, rough: 0.15, clear: 1, metal: 0.35, sheen: 1 },
  { id: 'satin', name: 'Satin (Avery Dennison SW900)', price: 3600, rough: 0.45, clear: 0.35, metal: 0.25 },
  { id: 'candy', name: 'Candy Coat', price: 8200, rough: 0.08, clear: 1, metal: 0.7, candy: true },
  { id: 'chrome', name: 'Chrome wrap (Avery Dennison)', price: 14500, rough: 0.05, clear: 0.6, metal: 1, chrome: true },
  { id: 'chameleon', name: 'Color-shift wrap (3M 2080 Flip)', price: 12800, rough: 0.12, clear: 1, metal: 0.65, irid: true },
  { id: 'carbon', name: 'Carbon fiber wrap (3M 2080)', price: 9800, rough: 0.3, clear: 1, carbon: true },
  { id: 'camo', name: 'Woodland Camo Wrap', price: 3900, rough: 0.55, clear: 0.3, camo: 'woodland' },
  { id: 'camod', name: 'Desert Camo Wrap', price: 3900, rough: 0.55, clear: 0.3, camo: 'desert' },
  { id: 'camou', name: 'Urban Camo Wrap', price: 3900, rough: 0.5, clear: 0.4, camo: 'urban' },
  { id: 'camox', name: 'Digital Camo Wrap', price: 4400, rough: 0.5, clear: 0.4, camo: 'digital' },
];
export const WHEELS = [
  { id: 'factory', name: 'Factory OEM wheels', price: 0, rim: '#c0c5ca', spokes: 5 },
  { id: 'sport', name: 'Vossen HF-5, gloss black, 20 in', price: 3200, rim: '#1b1c1e', spokes: 10 },
  { id: 'luxury', name: 'Asanti Black Label ABL-31, chrome', price: 5400, rim: '#e6e9ec', spokes: 14, chrome: true },
  { id: 'offroad', name: 'Fuel Off-Road Rebel beadlock', price: 4100, rim: '#3a3c3f', spokes: 6, big: true },
  { id: 'gold', name: 'Rays Volk Racing TE37, bronze', price: 6800, rim: '#9c7a3c', spokes: 7 },
  { id: 'copper', name: 'HRE FF04 forged, copper', price: 7400, rim: '#c4521f', spokes: 12 },
  { id: 'deepdish', name: 'Rotiform LAS-R 3-piece, chrome', price: 6200, rim: '#e6e9ec', spokes: 6, chrome: true, lip: 0.28 },
  { id: 'mesh', name: 'BBS LM, gold', price: 6900, rim: '#c9a24a', spokes: 20, mesh: true, lip: 0.12 },
  { id: 'turbine', name: 'Rohana RFX15, brushed', price: 5600, rim: '#9aa1a8', spokes: 16, twist: 0.5 },
  { id: 'split', name: 'Vossen CV10, gunmetal', price: 4300, rim: '#4a4e54', spokes: 10, pair: true },
  { id: 'steelie', name: 'American Racing AR172 Baja steel', price: 900, rim: '#2a2b2e', spokes: 0, steel: true },
  { id: 'forgiato', name: 'Forgiato Fondo-ECL, gold, 22 in', price: 12500, rim: '#d4af37', spokes: 18, chrome: true, lip: 0.14 },
  { id: 'vossenchr', name: 'Vossen HF-2, brushed chrome', price: 4900, rim: '#e6e9ec', spokes: 10, chrome: true, twist: 0.25 },
  { id: 'weld', name: 'Weld Vitesse drag wheels', price: 3600, rim: '#c0c5ca', spokes: 5, lip: 0.2 },
  { id: 'torq', name: 'American Racing Torq Thrust II', price: 1900, rim: '#c0c5ca', spokes: 5, lip: 0.08 },
  { id: 'mrr', name: 'Mansory forged monoblock, black', price: 15800, rim: '#141416', spokes: 14, twist: 0.35 },
  { id: 'spoke', name: 'Dayton Wire Wheels, 72-spoke chrome', price: 5200, rim: '#dfe3e7', spokes: 36, chrome: true, wire: true, lip: 0.1 },
];
export const PERFORMANCE = [
  { id: 'engine', name: 'Engine Tune', desc: '+12% top speed', price: 6000 },
  { id: 'turbo', name: 'Turbocharger', desc: '+25% acceleration', price: 11000 },
  { id: 'tires', name: 'Performance Tires & Suspension', desc: '+18% grip and handling', price: 7500 },
];
export const BODYKITS = [
  { id: 'none', name: 'Stock', price: 0 },
  { id: 'lip', name: 'APR Performance ducktail lip', price: 1400 },
  { id: 'spoiler', name: 'Anderson Composites rear spoiler', price: 2200 },
  { id: 'gtwing', name: 'APR GTC-300 carbon GT wing', price: 4800 },
  { id: 'aero', name: 'Rocket Bunny aero kit + spoiler', price: 6400 },
  { id: 'aerogt', name: 'Liberty Walk widebody kit + GT wing', price: 9800 },
];
export const TINTS = [
  { id: 'clear', name: 'Factory (70%)', price: 0, op: 0.55 },
  { id: 't50', name: '3M Crystalline 50%', price: 250, op: 0.66 },
  { id: 't35', name: 'LLumar CTX 35%', price: 350, op: 0.75 },
  { id: 't20', name: 'XPEL PRIME XR 20%', price: 450, op: 0.84 },
  { id: 'limo', name: 'LLumar ATC 5% limo', price: 600, op: 0.92 },
];

// Every other mod shop category. Stored on the owned car as car[cat.id]; first option is stock.
// fx: top / accel / grip multipliers (1 = no change), brake: stopping power multiplier.
export const MODS = [
  { id: 'engine', group: 'perf', name: 'Engine / motor', opts: [
    { id: 'stock', name: 'Factory engine', price: 0 },
    { id: 'stage1', name: 'COBB Accessport Stage 1 tune', price: 1800, fx: { top: 1.05, accel: 1.08 } },
    { id: 'stage2', name: 'APR Stage 2 tune, K&N intake & cams', price: 5200, fx: { top: 1.1, accel: 1.16 } },
    { id: 'v8', name: 'Chevrolet Performance LS3 6.2L crate swap', price: 14500, fx: { top: 1.16, accel: 1.3 } },
    { id: 'v8sc', name: 'Mopar Hellcrate 6.2L supercharged HEMI', price: 26000, fx: { top: 1.24, accel: 1.45 } },
    { id: 'v12', name: 'Twin-turbo V12 swap (custom build)', price: 48000, fx: { top: 1.32, accel: 1.55 } },
    { id: 'ev2', name: 'Ford Eluminator dual-motor EV conversion', price: 32000, fx: { top: 1.12, accel: 1.7 }, ev: true },
    { id: 'ev3', name: 'Tri-motor EV conversion (Tesla Plaid drive units)', price: 52000, fx: { top: 1.22, accel: 1.95 }, ev: true },
  ] },
  { id: 'induction', group: 'perf', name: 'Forced induction', opts: [
    { id: 'stock', name: 'None / factory', price: 0 },
    { id: 'turbo', name: 'Garrett G35 single turbo kit', price: 8500, fx: { top: 1.04, accel: 1.18 } },
    { id: 'twin', name: 'Precision Turbo twin-turbo kit', price: 13800, fx: { top: 1.07, accel: 1.27 } },
    { id: 'super', name: 'Whipple 3.0L supercharger (with hood scoop)', price: 11200, fx: { top: 1.05, accel: 1.23 } },
  ] },
  { id: 'nitrous', group: 'perf', name: 'Nitrous', opts: [
    { id: 'stock', name: 'None', price: 0 },
    { id: 'n50', name: 'Nitrous Express 50-shot wet kit', price: 1600, fx: { accel: 1.08 } },
    { id: 'n150', name: 'NOS 150-shot dual-stage kit', price: 3900, fx: { accel: 1.17 } },
  ] },
  { id: 'exhaust', group: 'perf', name: 'Exhaust', opts: [
    { id: 'stock', name: 'Factory exhaust', price: 0 },
    { id: 'catback', name: 'Borla ATAK cat-back exhaust', price: 1500, fx: { top: 1.02, accel: 1.03 } },
    { id: 'titanium', name: 'Akrapovič titanium Evolution exhaust', price: 4200, fx: { top: 1.03, accel: 1.05 } },
    { id: 'straight', name: 'MagnaFlow straight-through (loud)', price: 900, fx: { top: 1.03, accel: 1.05 } },
  ] },
  { id: 'trans', group: 'perf', name: 'Transmission', opts: [
    { id: 'stock', name: 'Factory gearbox', price: 0 },
    { id: 'short', name: 'Hurst short-throw shifter & Exedy clutch', price: 1300, fx: { accel: 1.04 } },
    { id: 'dct', name: 'ZF 8-speed / Tremec dual-clutch swap', price: 7800, fx: { accel: 1.09, top: 1.02 } },
    { id: 'seq', name: 'Samsonas sequential race gearbox', price: 16500, fx: { accel: 1.14, top: 1.03 } },
  ] },
  { id: 'drive', group: 'perf', name: 'Drivetrain', opts: [
    { id: 'stock', name: 'Factory', price: 0 },
    { id: 'lsd', name: 'Quaife ATB limited-slip differential', price: 2400, fx: { grip: 1.05, accel: 1.03 } },
    { id: 'awd', name: 'AWD conversion (custom)', price: 12500, fx: { grip: 1.1, accel: 1.08 } },
  ] },
  { id: 'susp', group: 'perf', name: 'Suspension', opts: [
    { id: 'stock', name: 'Factory suspension', price: 0 },
    { id: 'sport', name: 'Eibach Pro-Kit springs & sway bars', price: 1800, fx: { grip: 1.06 } },
    { id: 'coil', name: 'KW V3 coilovers', price: 3600, fx: { grip: 1.13 } },
    { id: 'air', name: 'Air Lift Performance 3P air ride', price: 5200, fx: { grip: 1.05 } },
    { id: 'race', name: 'Bilstein race dampers & chassis bracing', price: 8800, fx: { grip: 1.2 } },
  ] },
  { id: 'brakes', group: 'perf', name: 'Brakes', opts: [
    { id: 'stock', name: 'Factory brakes', price: 0 },
    { id: 'sport', name: 'Hawk pads & StopTech slotted rotors', price: 1100, fx: { brake: 1.12 } },
    { id: 'bbk', name: 'Brembo GT 6-piston big brake kit', price: 4200, fx: { brake: 1.25, grip: 1.02 } },
    { id: 'ceramic', name: 'Brembo carbon-ceramic brakes', price: 11800, fx: { brake: 1.4, grip: 1.03 } },
  ] },
  { id: 'weight', group: 'perf', name: 'Weight reduction', opts: [
    { id: 'stock', name: 'Stock weight', price: 0 },
    { id: 'light', name: 'Braille lithium battery & Recaro seats', price: 3200, fx: { accel: 1.04, grip: 1.03 } },
    { id: 'carbon', name: 'Seibon carbon panels & stripped interior', price: 12400, fx: { accel: 1.09, grip: 1.06, top: 1.02 } },
  ] },
  { id: 'tires', group: 'wheels', name: 'Tires', opts: [
    { id: 'stock', name: 'Factory all-season tires', price: 0 },
    { id: 'perf', name: 'Michelin Pilot Sport 4S', price: 1400, fx: { grip: 1.12 } },
    { id: 'semi', name: 'Toyo Proxes R888R semi-slicks', price: 2600, fx: { grip: 1.2, top: 0.99 } },
    { id: 'drag', name: 'Mickey Thompson ET Street R drag radials', price: 1900, fx: { accel: 1.1, grip: 0.97 } },
    { id: 'at', name: 'BFGoodrich All-Terrain T/A KO2', price: 1600, fx: { grip: 0.95 } },
    { id: 'white', name: 'Coker classic whitewalls', price: 1200 },
  ] },
  { id: 'wsize', group: 'wheels', name: 'Wheel size', opts: [
    { id: 'stock', name: 'Factory size', price: 0, k: 1 },
    { id: 'p1', name: '+1 inch', price: 700, k: 1.04 },
    { id: 'p2', name: '+2 inches', price: 1300, k: 1.08 },
    { id: 'p4', name: '+4 inches', price: 2600, k: 1.15 },
    { id: 'donk', name: '26-inch donk wheels', price: 4800, k: 1.3 },
  ] },
  { id: 'ride', group: 'wheels', name: 'Ride height', opts: [
    { id: 'stock', name: 'Factory height', price: 0, h: 0 },
    { id: 'low1', name: 'Eibach lowering springs, 1.5 in', price: 600, h: -0.035 },
    { id: 'low2', name: 'H&R lowering springs, 3 in', price: 1100, h: -0.07 },
    { id: 'slam', name: 'Slammed (air-out)', price: 1900, h: -0.11 },
    { id: 'lift2', name: 'Rough Country 2 in leveling kit', price: 1500, h: 0.06 },
    { id: 'lift6', name: 'Fox / Rough Country 6 in lift kit', price: 3800, h: 0.16 },
  ] },
  { id: 'lights', group: 'look', name: 'Headlights', opts: [
    { id: 'stock', name: 'Factory', price: 0, col: '#fff4dc' },
    { id: 'led', name: 'Morimoto XB LED headlights', price: 900, col: '#f4f8ff' },
    { id: 'xenon', name: 'Philips Xenon HID, blue', price: 1100, col: '#b9d4ff' },
    { id: 'amber', name: 'Diode Dynamics amber fog lights', price: 700, col: '#ffcf6a' },
  ] },
  { id: 'chromeDel', group: 'look', name: 'Trim', opts: [
    { id: 'stock', name: 'Factory chrome', price: 0 },
    { id: 'black', name: 'Chrome delete (gloss black)', price: 1400 },
  ] },
  { id: 'interior', group: 'look', name: 'Interior', opts: [
    { id: 'stock', name: 'Factory', price: 0 },
    { id: 'black', name: 'Katzkin black leather', price: 2200, col: '#141416' },
    { id: 'tan', name: 'Katzkin saddle tan leather', price: 2600, col: '#9a6a3c' },
    { id: 'red', name: 'Katzkin red leather', price: 2600, col: '#7a1018' },
    { id: 'white', name: 'Katzkin ivory leather', price: 2800, col: '#e4dccb' },
    { id: 'blue', name: 'Alcantara navy (Recaro)', price: 3000, col: '#1c2a4a' },
  ] },
];
// free-form colour / text mods (price each)
export const COLOR_MODS = {
  paint: { name: 'Body paint', price: 1200 },
  rimColor: { name: 'Rim colour', price: 900 },
  caliper: { name: 'Brake caliper colour', price: 600 },
  glow: { name: 'Underglow neon', price: 1500 },
  plate: { name: 'Custom license plate', price: 200 },
};
export const modById = (cat, id) => { const c = MODS.find((m) => m.id === cat); return c && (c.opts.find((o) => o.id === id) || c.opts[0]); };
// migrate the original three performance toggles
export function normalizeCar(c) {
  const p = c.perf || {};
  if (p.engine && !c.engine) c.engine = 'stage2';
  if (p.turbo && !c.induction) c.induction = 'turbo';
  if (p.tires && !c.tires) { c.tires = 'perf'; if (!c.susp) c.susp = 'sport'; }
  c.perf = {};
  return c;
}
export function carStats(spec, c = {}) {
  let top = spec.top, accel = spec.accel, grip = spec.handling, brake = 1;
  for (const cat of MODS) {
    const o = modById(cat.id, c[cat.id]); const fx = o?.fx; if (!fx) continue;
    top *= fx.top || 1; accel *= fx.accel || 1; grip *= fx.grip || 1; brake *= fx.brake || 1;
  }
  // big wheels and lifts hurt handling, lowering helps a little
  const k = modById('wsize', c.wsize)?.k || 1, h = modById('ride', c.ride)?.h || 0;
  grip *= 1 - Math.max(0, k - 1.08) * 0.6 - Math.max(0, h) * 0.6 + Math.max(0, -h) * 0.4;
  const kit = c.kit || 'none';
  if (kit === 'aero' || kit === 'aerogt' || kit === 'gtwing') grip *= kit === 'aerogt' ? 1.08 : 1.05;
  return { top: +top.toFixed(1), accel: +accel.toFixed(1), grip: +grip.toFixed(2), brake: +brake.toFixed(2) };
}
export function modsValue(c) {
  let v = 0;
  for (const cat of MODS) v += modById(cat.id, c[cat.id])?.price || 0;
  for (const [k, l] of [['finish', FINISHES], ['wheels', WHEELS], ['kit', BODYKITS], ['tint', TINTS]]) v += (l.find((o) => o.id === c[k])?.price) || 0;
  return v;
}

// Businesses for sale — assigned to storefront lots in world.js
export const BUSINESSES = [
  // Entry-level — learn cash flow, margins, and simple operations
  { id: 'coffee', name: 'Daily Grind Coffee', type: 'cafe', price: 85000, rev: 2600, cost: 1500, color: '#7a4a2a', req: 1,
    teach: 'High volume, low ticket. Watch contribution margin on every drink and keep labor tight during slow hours.' },
  { id: 'carwash', name: 'Shine Auto Spa', type: 'carwash', price: 150000, rev: 4400, cost: 2500, color: '#1d6fb8', req: 1,
    teach: 'Service business with equipment utilization. Throughput and upsells (wax, interior) drive profit more than base price alone.' },
  { id: 'laundry', name: 'FreshCycle Laundry', type: 'laundry', price: 125000, rev: 3800, cost: 2100, color: '#0e7490', req: 1,
    teach: 'Recurring local demand. Machines are fixed assets — utilization rate and utility costs decide whether the location prints money.' },
  // Mid — operations, staffing, inventory
  { id: 'repair', name: 'Torque Auto Repair', type: 'garage', price: 290000, rev: 8200, cost: 4600, color: '#b45309', req: 2,
    teach: 'Skilled labor is the constraint. Booked hours and parts margin matter; empty bays are lost revenue.' },
  { id: 'bistro', name: 'Harbor Bistro', type: 'restaurant', price: 420000, rev: 11800, cost: 6700, color: '#7f1d1d', req: 2,
    teach: 'Food cost %, labor %, and covers per night. Spoil risk and reservation flow make restaurants operationally intense.' },
  { id: 'clinic', name: 'Summit Urgent Care', type: 'clinic', price: 520000, rev: 14500, cost: 8200, color: '#0369a1', req: 2,
    teach: 'Regulated service business. Capacity (rooms/providers), insurance mix, and no-show rates drive economics.' },
  // Growth — branding, membership, B2B
  { id: 'gym', name: 'Ironclad Fitness', type: 'gym', price: 640000, rev: 17500, cost: 9900, color: '#111827', req: 3,
    teach: 'Membership / recurring revenue model. Retention beats constant new-member acquisition; LTV depends on months stayed.' },
  { id: 'salon', name: 'Atelier Beauty Bar', type: 'salon', price: 380000, rev: 10200, cost: 5800, color: '#9d174d', req: 3,
    teach: 'Appointment-based service. Chair utilization and rebooking rate are the real KPIs; product retail adds high-margin upside.' },
  { id: 'logistics', name: 'SwiftRoute Logistics', type: 'logistics', price: 890000, rev: 24000, cost: 14500, color: '#1e3a5f', req: 3,
    teach: 'Asset-heavy route business. Vehicle utilization, fuel, and on-time performance determine whether routes are profitable.' },
  // Advanced — higher capital, more leverage
  { id: 'tech', name: 'NovaByte Labs', type: 'office', price: 1500000, rev: 41000, cost: 23000, color: '#0f766e', req: 4,
    teach: 'High-margin knowledge work. Utilization of billable talent and project pipeline health matter more than square footage.' },
  { id: 'retail', name: 'Harbor & Oak Outfitters', type: 'retail', price: 1100000, rev: 32000, cost: 19500, color: '#713f12', req: 4,
    teach: 'Inventory turns and gross margin. Dead stock kills cash; bestsellers and seasonal planning protect working capital.' },
  { id: 'club', name: 'Velvet Lounge', type: 'club', price: 2200000, rev: 61000, cost: 35000, color: '#6d28d9', req: 5,
    teach: 'Night economy with high fixed costs. Cover, bar margin, and event calendar decide whether the lights stay on.' },
  { id: 'agency', name: 'Northstar Media Agency', type: 'agency', price: 1750000, rev: 48000, cost: 28000, color: '#4c1d95', req: 5,
    teach: 'Project and retainer mix. Scope control and talent leverage (senior vs junior hours) protect margins as you grow.' },
  // Empire tier
  { id: 'hotel', name: 'The Sterling Hotel', type: 'hotel', price: 4800000, rev: 128000, cost: 72000, color: '#a07c32', req: 6,
    teach: 'Real-estate-backed hospitality. Occupancy × average daily rate (ADR) and expense ratio drive NOI and valuation.' },
  { id: 'warehouse', name: 'Apex Fulfillment Hub', type: 'warehouse', price: 3600000, rev: 95000, cost: 58000, color: '#334155', req: 6,
    teach: 'B2B logistics infrastructure. Throughput per square foot and contract length create sticky, scalable cash flow.' },
];

export const UPGRADE_NAMES = {
  home: ['Landscaping & Fence', 'Exterior Renovation & Porch', 'Backyard Pool', 'Solar Roof & Smart Home', 'Garage Wing & Luxury Lighting'],
  commercial: ['Storefront Awnings', 'Balconies', 'Rooftop Garden', 'Solar Array', 'Glass-Front Extension'],
  business: ['Storefront Awning & Signage', 'Equipment Upgrade', 'Rooftop Expansion', 'Solar & Efficiency', 'Glass Showroom Extension'],
};

export const COURSES = [
  {
    id: 'cash', title: 'Cash Flow Fundamentals', xp: 120,
    lesson: 'Cash flow is the money moving in and out of a business over a period. A profitable company can still fail if it runs out of cash, because bills are due before customers pay. Track operating cash flow (from daily operations), keep a reserve of 3–6 months of expenses, and time large purchases so you never drop below that cushion.',
    quiz: [
      { q: 'A business shows a profit but cannot pay rent this month. What is the most likely issue?', a: ['Too much revenue', 'Negative cash flow timing', 'Low product quality', 'High customer satisfaction'], c: 1 },
      { q: 'A common guideline for an emergency cash reserve is:', a: ['1 week of expenses', '3–6 months of expenses', '5 years of revenue', 'No reserve is needed'], c: 1 },
      { q: 'Operating cash flow comes from:', a: ['Selling the building', 'Taking a loan', 'Day-to-day business activity', 'Issuing stock'], c: 2 },
    ],
  },
  {
    id: 'pnl', title: 'Reading a Profit & Loss Statement', xp: 140,
    lesson: 'A P&L lists revenue, then subtracts cost of goods sold (COGS) to get gross profit. Operating expenses such as rent, wages and marketing come next, giving operating profit. Gross margin = gross profit ÷ revenue. Watching margins over time tells you whether growth is actually making you richer.',
    quiz: [
      { q: 'Revenue $100k, COGS $60k. Gross margin is:', a: ['60%', '40%', '160%', '6%'], c: 1 },
      { q: 'Which is an operating expense?', a: ['Rent', 'Revenue', 'Owner equity', 'Inventory sold'], c: 0 },
      { q: 'Gross profit equals:', a: ['Revenue − COGS', 'Revenue + COGS', 'Net profit − taxes', 'Assets − liabilities'], c: 0 },
    ],
  },
  {
    id: 'pricing', title: 'Pricing Strategy', xp: 150,
    lesson: 'Cost-plus pricing adds a markup to cost. Value-based pricing charges based on what the customer believes the product is worth. Competitive pricing anchors to rivals. Small price increases often lift profit far more than equal increases in volume, because the extra dollars fall straight to the bottom line.',
    quiz: [
      { q: 'Charging based on what customers believe a product is worth is:', a: ['Cost-plus', 'Value-based', 'Penetration', 'Random'], c: 1 },
      { q: 'Cost $20, markup 50%. Cost-plus price is:', a: ['$25', '$30', '$40', '$70'], c: 1 },
      { q: 'Why can a small price increase boost profit significantly?', a: ['It raises costs', 'Extra revenue has no extra cost', 'It reduces taxes to zero', 'It always doubles sales'], c: 1 },
    ],
  },
  {
    id: 'marketing', title: 'Marketing & Customer Acquisition', xp: 160,
    lesson: 'Customer acquisition cost (CAC) is total marketing spend divided by new customers gained. Lifetime value (LTV) is the profit a customer generates over the whole relationship. Healthy businesses aim for LTV of at least 3× CAC. Retention is usually cheaper than acquisition.',
    quiz: [
      { q: 'You spend $5,000 and gain 100 customers. CAC is:', a: ['$5', '$50', '$500', '$5,000'], c: 1 },
      { q: 'A healthy LTV : CAC ratio is often cited as:', a: ['1 : 3', '1 : 1', '3 : 1', '0 : 1'], c: 2 },
      { q: 'Which is generally cheaper?', a: ['Keeping existing customers', 'Acquiring brand-new customers', 'They always cost the same', 'Neither costs money'], c: 0 },
    ],
  },
  {
    id: 'realestate', title: 'Real Estate Investing', xp: 180,
    lesson: 'Net operating income (NOI) is rental income minus operating expenses, before loan payments. The cap rate is NOI ÷ property price, a quick way to compare deals. Location, vacancy rates and maintenance drive returns. Renovations pay off when they raise rent or value by more than they cost.',
    quiz: [
      { q: 'NOI $50k on a $1M property. Cap rate is:', a: ['0.5%', '5%', '50%', '20%'], c: 1 },
      { q: 'NOI is calculated before:', a: ['Rent is collected', 'Loan (mortgage) payments', 'Any expenses', 'Buying the property'], c: 1 },
      { q: 'A renovation makes financial sense when it:', a: ['Looks nice', 'Adds more value or rent than it costs', 'Is the most expensive option', 'Happens every year'], c: 1 },
    ],
  },
  {
    id: 'negotiation', title: 'Negotiation', xp: 170,
    lesson: 'Know your BATNA — your Best Alternative To a Negotiated Agreement — before you start. It sets your walk-away point. Anchor with a well-justified first offer, listen for the other side’s real interests, and trade concessions rather than giving them away.',
    quiz: [
      { q: 'BATNA stands for:', a: ['Best Alternative To a Negotiated Agreement', 'Buy At The Next Auction', 'Basic Accounting Tax Number', 'Bank Approved Total Net Assets'], c: 0 },
      { q: 'A strong BATNA mainly gives you:', a: ['A walk-away point and leverage', 'A tax refund', 'A guaranteed win', 'Nothing useful'], c: 0 },
      { q: 'Good practice for concessions is to:', a: ['Give them freely', 'Trade them for something in return', 'Never make any', 'Make them first, always'], c: 1 },
    ],
  },
  {
    id: 'management', title: 'Hiring & Team Management', xp: 190,
    lesson: 'Hire for the role you need in the next 12 months, define clear outcomes, and measure results rather than hours. Labor is often the largest operating cost, so productivity matters. Delegating routine work frees the owner to focus on strategy and growth.',
    quiz: [
      { q: 'Often the largest operating cost in service businesses is:', a: ['Labor', 'Paper clips', 'Logo design', 'Parking'], c: 0 },
      { q: 'Effective managers primarily measure:', a: ['Hours at desk', 'Results and outcomes', 'Email volume', 'Coffee consumed'], c: 1 },
      { q: 'Delegating routine tasks lets the owner:', a: ['Work more routine tasks', 'Focus on strategy and growth', 'Avoid all decisions', 'Reduce revenue'], c: 1 },
    ],
  },
  {
    id: 'scaling', title: 'Scaling & Raising Capital', xp: 220,
    lesson: 'Debt must be repaid with interest but you keep ownership. Equity financing trades ownership for capital and shares risk with investors. Scale only after unit economics are positive — growing a business that loses money on every sale just loses money faster.',
    quiz: [
      { q: 'Equity financing means:', a: ['Borrowing with interest', 'Selling ownership for capital', 'Paying cash for everything', 'Closing the business'], c: 1 },
      { q: 'You should scale when:', a: ['Unit economics are positive', 'You feel lucky', 'Each sale loses money', 'Competitors exist'], c: 0 },
      { q: 'A key advantage of debt over equity is:', a: ['No repayment', 'You keep ownership', 'Investors share losses', 'No interest'], c: 1 },
    ],
  },
  {
    id: 'startup', title: 'Starting a Business from Scratch', xp: 200,
    lesson: 'Most successful businesses start by solving a specific problem for a specific customer. Validate demand before you build: talk to potential buyers, pre-sell if possible, and keep early costs low. Your first product should be the simplest version that delivers real value (a minimum viable product). Legal structure, basic bookkeeping, and a clear offer matter more than a perfect logo.',
    quiz: [
      { q: 'Before building a full product, smart founders usually:', a: ['Validate demand with real customers', 'Spend everything on advertising', 'Hire a large team', 'Ignore feedback'], c: 0 },
      { q: 'A minimum viable product (MVP) is:', a: ['The most expensive version', 'The simplest version that delivers real value', 'A finished product with every feature', 'A logo and website only'], c: 1 },
      { q: 'The first question to answer is usually:', a: ['What color is the logo?', 'What problem am I solving and for whom?', 'How big is my office?', 'What is my exit plan tomorrow?'], c: 1 },
    ],
  },
  {
    id: 'uniteco', title: 'Unit Economics', xp: 210,
    lesson: 'Unit economics answer: “Do we make money on one sale?” Contribution margin is price minus variable costs (ingredients, shipping, payment fees). If contribution margin is negative, more sales make the problem worse. Fixed costs (rent, salaries) are covered only after enough positive-margin sales. Know your break-even volume.',
    quiz: [
      { q: 'Contribution margin is roughly:', a: ['Price − variable costs', 'Price − rent', 'Revenue − taxes', 'Assets − liabilities'], c: 0 },
      { q: 'If every sale loses money on variable costs, growth will:', a: ['Fix the problem', 'Make losses larger', 'Raise margins automatically', 'Eliminate fixed costs'], c: 1 },
      { q: 'Break-even volume is the sales needed to:', a: ['Cover fixed costs after contribution margin', 'Pay zero taxes', 'Double the price', 'Fire the team'], c: 0 },
    ],
  },
  {
    id: 'inventory', title: 'Inventory & Supply Chain', xp: 175,
    lesson: 'Inventory ties up cash. Too little stock means lost sales; too much means money sitting on shelves and risk of spoilage or obsolescence. Turnover rate (how fast stock sells) and days of supply help you balance service level against cash. Negotiate supplier terms — longer payment windows improve cash flow.',
    quiz: [
      { q: 'Holding excess inventory mainly:', a: ['Frees cash', 'Ties up cash and adds risk', 'Always raises profit', 'Eliminates suppliers'], c: 1 },
      { q: 'A higher inventory turnover generally means:', a: ['Stock sits longer', 'Stock sells faster', 'You never restock', 'Prices are too high'], c: 1 },
      { q: 'Longer supplier payment terms usually:', a: ['Hurt cash flow', 'Improve cash flow', 'Have no effect', 'Require more inventory'], c: 1 },
    ],
  },
  {
    id: 'taxes', title: 'Taxes & Business Structure', xp: 165,
    lesson: 'Sole proprietorships are simple but offer no liability protection. LLCs and corporations separate personal and business liability. Track deductible expenses carefully — they reduce taxable profit. Sales tax, payroll taxes, and estimated income taxes are common obligations. Set aside a portion of profit for taxes so you are never surprised.',
    quiz: [
      { q: 'A main benefit of an LLC is often:', a: ['Unlimited personal liability', 'Separation of personal and business liability', 'No need to keep records', 'Automatic free advertising'], c: 1 },
      { q: 'Deductible business expenses generally:', a: ['Increase taxable profit', 'Reduce taxable profit', 'Are illegal', 'Only apply to employees'], c: 1 },
      { q: 'A practical habit is to:', a: ['Ignore taxes until year-end', 'Set aside profit for estimated taxes', 'Never track expenses', 'Pay personal bills from the business without records'], c: 1 },
    ],
  },
  {
    id: 'competition', title: 'Competition & Positioning', xp: 180,
    lesson: 'Compete on differentiation when you can: unique product, better experience, niche focus, or brand trust. Competing only on lowest price often destroys margins. Know your competitors’ strengths and your own unfair advantages. A clear position (“best for X”) is easier to market than “we do everything.”',
    quiz: [
      { q: 'Competing only on lowest price often:', a: ['Raises margins', 'Destroys margins', 'Guarantees loyalty', 'Eliminates all rivals'], c: 1 },
      { q: 'A clear market position means:', a: ['Being best for a specific customer or need', 'Copying every competitor', 'Avoiding all marketing', 'Raising prices randomly'], c: 0 },
      { q: 'Differentiation is about:', a: ['Being identical to rivals', 'Offering something meaningfully different that customers value', 'Ignoring customers', 'Cutting quality'], c: 1 },
    ],
  },
  {
    id: 'ops', title: 'Operations & Process', xp: 170,
    lesson: 'Operations turn strategy into repeatable results. Document the steps that deliver quality, measure cycle time and error rates, and improve bottlenecks. Standard processes let you train staff and scale without chaos. Good operations reduce waste and protect margins as volume grows.',
    quiz: [
      { q: 'Documented processes mainly help you:', a: ['Train staff and scale consistently', 'Avoid all customers', 'Raise prices only', 'Skip quality checks'], c: 0 },
      { q: 'A bottleneck is:', a: ['The step that limits overall throughput', 'Always the cheapest step', 'Irrelevant to profit', 'Only a software problem'], c: 0 },
      { q: 'As volume grows, weak operations tend to:', a: ['Automatically improve', 'Create chaos and erode margins', 'Eliminate competition', 'Remove the need for staff'], c: 1 },
    ],
  },
  {
    id: 'risk', title: 'Risk, Insurance & Resilience', xp: 160,
    lesson: 'Every business faces operational, financial, legal, and market risk. Insurance transfers some risks; cash reserves and diversified revenue reduce others. Avoid concentration risk (one customer, one supplier, one product). Plan for shocks so a bad month does not end the company.',
    quiz: [
      { q: 'Cash reserves mainly protect against:', a: ['Temporary shocks and slow periods', 'Never needing customers', 'Guaranteed growth', 'Higher taxes only'], c: 0 },
      { q: 'Concentration risk means:', a: ['Depending too heavily on one customer, product, or supplier', 'Having many products', 'Paying employees well', 'Using multiple banks'], c: 0 },
      { q: 'Insurance is a tool to:', a: ['Transfer certain risks for a premium', 'Eliminate all uncertainty', 'Replace good management', 'Avoid all regulations'], c: 0 },
    ],
  },
];

export const LEVEL_XP = 300; // XP per level
export const levelFromXP = (xp) => Math.floor(xp / LEVEL_XP) + 1;

export const fmt = (n) => {
  const s = Math.round(n);
  if (Math.abs(s) >= 1e9) return '$' + (s / 1e9).toFixed(2) + 'B';
  if (Math.abs(s) >= 1e6) return '$' + (s / 1e6).toFixed(2) + 'M';
  return '$' + s.toLocaleString('en-US');
};

// ---------------- Retail: every business and store sells something ----------------
// fx: energy (+%), fuel, health (car condition), wash, outfit, perk, asset (resale fraction), xp, sleep
// Shops placed around the city (in addition to the BUSINESSES above, which also sell to the public)
export const STORES = REAL_STORES;

const it = (id, name, price, fx = {}, desc = '') => ({ id, name, price, fx, desc });
// Each catalog: list of sections {id, name, items}. Shelves / counters in interiors map to sections.
export const CATALOG = {
  grocery: [
    { id: 'produce', name: 'Produce', items: [it('apples', 'Honeycrisp apples, 3 lb', 5.99, { energy: 8 }), it('bananas', 'Bananas, bunch', 1.79, { energy: 6 }), it('avocado', 'Hass avocados, 4 ct', 4.49, { energy: 8 }), it('salad', 'Chopped salad kit', 4.29, { energy: 10 })] },
    { id: 'bakery', name: 'Bakery', items: [it('bread', 'Sourdough loaf', 4.49, { energy: 10 }), it('kolaches', 'Kolaches, 6 ct', 7.99, { energy: 22 }), it('cake', 'Tres leches cake', 19.99, { energy: 30 })] },
    { id: 'deli', name: 'Deli & Meat', items: [it('chicken', 'Rotisserie chicken', 7.99, { energy: 30 }), it('ribeye', 'Prime ribeye steaks, 2 ct', 32.99, { energy: 40 }), it('sandwich', 'Turkey club sandwich', 7.49, { energy: 22 })] },
    { id: 'pantry', name: 'Pantry', items: [it('pasta', 'Pasta & marinara', 6.49, { energy: 20 }), it('cereal', 'Cereal, family size', 5.29, { energy: 14 }), it('tortillas', 'Flour tortillas, 20 ct', 3.99, { energy: 12 })] },
    { id: 'drinks', name: 'Cold Drinks', items: [it('water6', 'Spring water, 6-pack', 4.49, { energy: 5 }), it('oj', 'Orange juice, 52 oz', 4.99, { energy: 9 }), it('energy', 'Energy drink', 2.99, { energy: 18 }), it('tea', 'Sweet tea, gallon', 3.49, { energy: 8 })] },
  ],
  gas: [
    { id: 'snacks', name: 'Snacks', items: [it('chips', 'Kettle chips', 2.49, { energy: 6 }), it('jerky', 'Beef jerky', 7.99, { energy: 14 }), it('candy', 'Chocolate bar', 1.99, { energy: 5 })] },
    { id: 'hot', name: 'Hot Food & Coffee', items: [it('taquito', 'Breakfast taquitos, 2', 3.49, { energy: 15 }), it('hotdog', 'Roller-grill hot dog', 2.29, { energy: 12 }), it('coffee', 'Fresh coffee, 20 oz', 1.99, { energy: 10 })] },
    { id: 'cooler', name: 'Cooler', items: [it('gwater', 'Bottled water', 1.79, { energy: 4 }), it('genergy', 'Energy drink', 3.49, { energy: 18 }), it('soda', 'Fountain soda, 44 oz', 1.49, { energy: 6 })] },
    { id: 'auto', name: 'Auto Care', items: [it('oil', 'Synthetic motor oil, 5 qt', 29.99, { health: 10 }, 'Restores 10% car condition'), it('wipers', 'Wiper blades', 21.99, { health: 4 }), it('fuelcan', 'Fuel additive', 9.99, { fuel: 10 }, '+10% fuel')] },
  ],
  pharmacy: [
    { id: 'health', name: 'Health', items: [it('vitamins', 'Daily multivitamins', 14.99, { perk: 'vitamins' }, 'Energy drains 25% slower'), it('pain', 'Pain reliever', 8.99, { energy: 10 }), it('firstaid', 'First aid kit', 24.99, { energy: 20 })] },
    { id: 'snacks', name: 'Snacks & Drinks', items: [it('protein', 'Protein bars, 6 ct', 9.99, { energy: 24 }), it('shot', 'Energy shot', 3.49, { energy: 16 }), it('electro', 'Electrolyte drink', 2.49, { energy: 8 })] },
    { id: 'care', name: 'Personal Care', items: [it('sunscreen', 'SPF 50 sunscreen', 10.99), it('cologne', 'Designer cologne', 89.0, { xp: 10 })] },
  ],
  clothing: [
    { id: 'casual', name: 'Casual', items: [it('camo', 'Maroon tee & camo cargo shorts', 85, { outfit: { avatar: 'Sports_Male_04', jacket: '#4f1020', shirt: '#4f1020', pants: '#6b6a45', tie: '#4f1020' } }, 'Wear it now'), it('street', 'Streetwear: cap, tee & chain', 120, { outfit: { avatar: 'Male_Adult_09', jacket: '#222', shirt: '#222', pants: '#8a9aaa', tie: '#e9c46a' } }, 'Wear it now'), it('tee', 'Tee & jeans', 68, { outfit: { avatar: 'Male_Adult_08',  jacket: '#e5e7eb', shirt: '#e5e7eb', pants: '#2f4a73', tie: '#e5e7eb' } }, 'Wear it now'), it('hoodie', 'Streetwear hoodie set', 145, { outfit: { avatar: 'Male_Adult_12',  jacket: '#111827', shirt: '#111827', pants: '#374151', tie: '#dc2626' } }), it('western', 'Western shirt & boots', 210, { outfit: { avatar: 'Male_Adult_02',  jacket: '#7c4a2a', shirt: '#e7d7bd', pants: '#1e3a5f', tie: '#7c4a2a' } })] },
    { id: 'business', name: 'Business', items: [it('suit', 'Navy business suit', 590, { outfit: { avatar: 'Business_Male_02',  jacket: '#1b2a4a', shirt: '#f4f4f4', pants: '#1b2a4a', tie: '#7f1d1d' }, xp: 10 }), it('grey', 'Charcoal three-piece', 1150, { outfit: { avatar: 'Business_Male_03',  jacket: '#3a3d42', shirt: '#f4f4f4', pants: '#3a3d42', tie: '#a07c32' }, xp: 15 })] },
    { id: 'luxury', name: 'Designer', items: [it('designer', 'Italian designer suit', 4800, { outfit: { avatar: 'Business_Male_05',  jacket: '#0b0b0d', shirt: '#ffffff', pants: '#0b0b0d', tie: '#c9a24a' }, xp: 40 }), it('whitetux', 'White dinner jacket', 7200, { outfit: { avatar: 'Business_Male_06',  jacket: '#f2efe8', shirt: '#ffffff', pants: '#0b0b0d', tie: '#0b0b0d' }, xp: 60 })] },
  ],
  electronics: [
    { id: 'mobile', name: 'Phones', items: [it('phonepro', 'Smartphone Pro', 1199, { perk: 'phone', asset: 0.4 }, 'Delivery gigs pay 10% more')] },
    { id: 'computers', name: 'Computers', items: [it('laptop', 'Pro laptop 16"', 2499, { perk: 'laptop', asset: 0.4 }, 'Businesses earn 5% more'), it('tablet', 'Tablet', 799, { asset: 0.4 })] },
    { id: 'tv', name: 'TV & Audio', items: [it('oled', '77" 4K OLED TV', 2999, { asset: 0.35 }), it('headphones', 'Noise-cancelling headphones', 399, { asset: 0.4 }), it('console', 'Gaming console', 499, { asset: 0.5, energy: 5 })] },
  ],
  jewelry: [
    { id: 'watches', name: 'Watches', items: [it('watch', 'Swiss automatic watch', 14500, { asset: 0.9, xp: 30 }, 'Holds 90% of value'), it('iced', 'Diamond-bezel watch', 48000, { asset: 0.9, xp: 80 })] },
    { id: 'fine', name: 'Fine Jewelry', items: [it('chain', '18k gold chain', 5200, { asset: 0.85, xp: 15 }), it('studs', 'Diamond studs, 2 ct', 11800, { asset: 0.85, xp: 25 }), it('ring', 'Pink diamond ring', 265000, { asset: 0.95, xp: 300 })] },
  ],
  fastfood: [
    { id: 'menu', name: 'Menu', items: [it('brisket', 'Brisket plate', 21.99, { energy: 45 }), it('burger', 'Double cheeseburger combo', 11.49, { energy: 32 }), it('tacos', 'Street tacos, 3', 8.99, { energy: 25 }), it('shake', 'Dr Pepper float', 4.99, { energy: 10 })] },
  ],
  // ---- the purchasable businesses also serve customers ----
  cafe: [{ id: 'menu', name: 'Coffee bar', items: [it('latte', 'Oat-milk latte', 5.75, { energy: 14 }), it('coldbrew', 'Cold brew', 4.95, { energy: 14 }), it('croissant', 'Butter croissant', 3.95, { energy: 10 }), it('btaco', 'Breakfast taco', 4.25, { energy: 16 })] }],
  carwash: [{ id: 'menu', name: 'Wash packages', items: [it('express', 'Express exterior wash', 15, { wash: 1 }, 'Removes road grime'), it('fullwash', 'Full-service wash', 39, { wash: 1, xp: 5 }), it('detail', 'Showroom detail', 249, { wash: 1, health: 5, xp: 15 }), it('ceramic', 'Ceramic coating', 1299, { wash: 1, perk: 'ceramic' }, 'Car gets dirty 60% slower')] }],
  garage: [{ id: 'menu', name: 'Service menu', items: [it('oilchange', 'Oil change', 89, { health: 15 }, '+15% car condition'), it('tires', 'Four new tires', 920, { health: 25 }), it('bodywork', 'Collision & body repair', 1450, { health: 100 }, 'Restores full condition'), it('tune', 'Tune-up & diagnostics', 380, { health: 30, fuel: 0 })] }],
  restaurant: [{ id: 'menu', name: 'Dinner menu', items: [it('redfish', 'Blackened redfish', 38, { energy: 42 }), it('steakfrites', 'Steak frites', 46, { energy: 48 }), it('wine', 'Glass of cabernet', 16, { energy: 4, xp: 2 }), it('dessert', 'Pecan pie à la mode', 13, { energy: 16 })] }],
  gym: [{ id: 'menu', name: 'Front desk', items: [it('daypass', 'Day pass workout', 25, { xp: 15, energy: -10 }, 'Builds discipline (+XP)'), it('shake', 'Protein smoothie', 9, { energy: 22 }), it('member', 'Annual membership', 899, { perk: 'gym' }, 'Run 15% faster'), it('trainer', 'Personal training session', 120, { xp: 45, energy: -15 })] }],
  office: [{ id: 'menu', name: 'Software & services', items: [it('analytics', 'Business analytics suite', 4999, { perk: 'analytics' }, 'Businesses earn 5% more'), it('ai', 'AI dispatch assistant', 2400, { perk: 'ai' }, 'Delivery gigs pay 10% more'), it('website', 'Custom website build', 15000, { perk: 'web' }, 'Rent and businesses earn 5% more')] }],
  club: [{ id: 'menu', name: 'Bar & VIP', items: [it('mocktail', 'Signature mocktail', 16, { energy: 8 }), it('cover', 'Cover charge', 40, { xp: 5 }), it('bottle', 'Bottle service', 1200, { xp: 40 }), it('vip', 'VIP table for the night', 6500, { xp: 140 })] }],
  hotel: [{ id: 'menu', name: 'Front desk', items: [it('room', 'King room, one night', 289, { sleep: 1, energy: 100 }, 'Sleep until 8 AM'), it('suite', 'Penthouse suite', 4800, { sleep: 1, energy: 100, xp: 60 }, 'Sleep until 8 AM in style'), it('spa', 'Spa treatment', 210, { energy: 45 }), it('roomsvc', 'Room-service dinner', 72, { energy: 40 })] }],
};
Object.assign(CATALOG, BRAND_CATALOG, FOOD_CATALOG, GAS_EXTRA);
export const FUEL = { regular: 2.79, premium: 3.49, tankGal: 16 };
export const itemById = (type, id) => { for (const s of CATALOG[type] || []) for (const i of s.items) if (i.id === id) return i; return null; };
