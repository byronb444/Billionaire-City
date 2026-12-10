// Keyboard, mouse-drag camera and touch (joystick + look + buttons).
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.look = { dx: 0, dy: 0, zoom: 0 };
    this.joy = { x: 0, y: 0, active: false };
    this.touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.lastLook = -10;
    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());
    let drag = false, lx = 0, ly = 0;
    canvas.addEventListener('mousedown', (e) => { drag = true; lx = e.clientX; ly = e.clientY; });
    addEventListener('mouseup', () => (drag = false));
    addEventListener('mousemove', (e) => {
      if (!drag) return;
      this.look.dx += e.clientX - lx; this.look.dy += e.clientY - ly; lx = e.clientX; ly = e.clientY;
      this.lastLook = performance.now() / 1000;
    });
    canvas.addEventListener('wheel', (e) => { this.look.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // touch look (right side / anywhere not on controls)
    const looks = new Map();
    canvas.addEventListener('touchstart', (e) => { for (const t of e.changedTouches) looks.set(t.identifier, [t.clientX, t.clientY]); }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        const p = looks.get(t.identifier); if (!p) continue;
        this.look.dx += (t.clientX - p[0]) * 1.3; this.look.dy += (t.clientY - p[1]) * 1.3; p[0] = t.clientX; p[1] = t.clientY;
        this.lastLook = performance.now() / 1000;
      }
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', (e) => { for (const t of e.changedTouches) looks.delete(t.identifier); });
  }

  bindJoystick(base, knob) {
    let id = null, cx = 0, cy = 0;
    const R = 52;
    const move = (t) => {
      let dx = t.clientX - cx, dy = t.clientY - cy;
      const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joy.x = dx / R; this.joy.y = dy / R;
    };
    base.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0]; id = t.identifier;
      const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      this.joy.active = true; move(t); e.preventDefault();
    }, { passive: false });
    base.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (t.identifier === id) move(t); e.preventDefault(); }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) if (t.identifier === id) { id = null; this.joy.x = this.joy.y = 0; this.joy.active = false; knob.style.transform = ''; } };
    base.addEventListener('touchend', end); base.addEventListener('touchcancel', end);
  }

  bindButton(el, key, hold = true) {
    const down = (e) => { e.preventDefault(); if (!this.keys.has(key)) this.pressed.add(key); if (hold) this.keys.add(key); el.classList.add('down'); };
    const up = (e) => { e.preventDefault(); this.keys.delete(key); el.classList.remove('down'); };
    el.addEventListener('touchstart', down, { passive: false }); el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
    el.addEventListener('mousedown', down); el.addEventListener('mouseup', up); el.addEventListener('mouseleave', up);
  }

  down(...ks) { return ks.some((k) => this.keys.has(k)); }
  hit(k) { if (this.pressed.has(k)) { this.pressed.delete(k); return true; } return false; }
  axis() {
    let x = 0, y = 0;
    if (this.down('a', 'arrowleft')) x -= 1;
    if (this.down('d', 'arrowright')) x += 1;
    if (this.down('w', 'arrowup')) y += 1;
    if (this.down('s', 'arrowdown')) y -= 1;
    if (this.joy.active) { x += this.joy.x; y -= this.joy.y; }
    return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
  }
  endFrame() { this.pressed.clear(); this.look.dx = this.look.dy = this.look.zoom = 0; }
}
