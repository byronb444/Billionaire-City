// Real brand logos (assets/logos/<id>.png), preloaded before the city is built so
// storefront signs, the avatar creator and the shop can all use them.
export const LOGO = {};
export const logoUrl = (id) => (LOGO[id] ? `assets/logos/${id}.png` : null);
const IDS = ['adidas','ae','ap','boss','carhartt','cartier','converse','crocs','diesel','f1','fendi','footlocker','gucci','jordan','lacoste','levis','lv','marcjacobs','marvel','mcqueen','miumiu','mk','nb','nba','nick','nike','offwhite','pandora','prada','puma','rl','rolex','tiffany','tnf','tommy','ugg','valentino','vans','versace','warby','yurman'];
export function loadLogos(timeout = 6000) {
  const one = (id) => new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      // monochrome logos get recoloured to the brand's sign ink; coloured ones keep their colours
      let mono = true;
      try {
        const c = document.createElement('canvas'); c.width = 64; c.height = Math.max(1, Math.round(64 * img.height / img.width));
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
        const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0, col = 0;
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; n++; const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); if (mx - mn > 60) col++; }
        mono = n === 0 || col / n < 0.06;
      } catch (e) { /* keep mono */ }
      LOGO[id] = { img, mono }; res();
    };
    img.onerror = () => res();
    img.src = `assets/logos/${id}.png`;
  });
  return Promise.race([Promise.all(IDS.map(one)), new Promise((r) => setTimeout(r, timeout))]);
}
// draw a logo fitted into a box; mono logos are tinted with ink
export function drawLogo(x, id, cx, cy, maxW, maxH, ink) {
  const L = LOGO[id]; if (!L) return false;
  const { img } = L, s = Math.min(maxW / img.width, maxH / img.height), w = img.width * s, h = img.height * s;
  if (L.mono && ink) {
    const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h);
    const t = c.getContext('2d'); t.drawImage(img, 0, 0, w, h);
    // logos with light detail inside dark shapes (e.g. referee stripes): knock the light parts out so they show
    try {
      const im = t.getImageData(0, 0, c.width, c.height), d = im.data; let op = 0, dark = 0, light = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; op++; const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; if (l < 90) dark++; else if (l > 190) light++; }
      if (op && dark / op > 0.25 && light / op > 0.08) { for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; if (l > 150) d[i + 3] = 0; } t.putImageData(im, 0, 0); }
    } catch (e) { /* tainted canvas: tint as-is */ }
    t.globalCompositeOperation = 'source-in'; t.fillStyle = ink; t.fillRect(0, 0, w, h);
    x.drawImage(c, cx - w / 2, cy - h / 2);
  } else x.drawImage(img, cx - w / 2, cy - h / 2, w, h);
  return true;
}
