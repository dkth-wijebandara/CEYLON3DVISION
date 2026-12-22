// Draws a post on a canvas. t = seconds into the 6s motion flyer; omit it for the finished still.
(() => {
  const FORMATS = { post: ['Post 4:5', 1080, 1350], square: ['Square 1:1', 1080, 1080], story: ['Story 9:16', 1080, 1920] };
  const FONTS = {
    gemunu: ['Condensed', '800', '"Gemunu Libre"', 1.12],
    yaldevi: ['Geometric', '700', 'Yaldevi', 1.25],
    noto: ['Clean heavy', '800', '"Noto Sans Sinhala"', 1.32],
    abhaya: ['Classic serif', '800', '"Abhaya Libre"', 1.12],
    stick: ['Stencil', '800', '"Stick No Bills"', 1.12]
  };
  const LAYOUTS = { arch: 'Arch', bold: 'Bold plate', photo: 'Full photo', split: 'Split', poster: 'Poster' };
  const BODY = 'Yaldevi, "Noto Sans Sinhala", sans-serif';
  const PAPER = '#fdf8ef', DARK = '#1a1216';
  const DURATION = 6;

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  const inkOn = bg => contrast(bg, '#ffffff') >= contrast(bg, DARK) ? '#ffffff' : DARK;
  // First brand colour that reads on this background, otherwise the plain ink.
  const accentOn = (bg, ...cs) => cs.find(c => contrast(c, bg) >= 3) || inkOn(bg);
  const rgba = (h, a) => `rgba(${rgb(h)},${a})`;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t, start, len = .7) => t == null ? 1 : 1 - (1 - clamp((t - start) / len)) ** 3;

  const cover = (c, img, x, y, w, h, zoom = 1, py = .5) => {
    const s = Math.max(w / img.width, h / img.height) * zoom, iw = img.width * s, ih = img.height * s;
    c.drawImage(img, x + (w - iw) / 2, y + (h - ih) * py, iw, ih);
  };

  // Lotus rosette: the ornament used wherever a post has no photo.
  function rosette(c, x, y, r, color, alpha, spin = 0) {
    c.save(); c.translate(x, y); c.rotate(spin); c.strokeStyle = color; c.globalAlpha *= alpha;
    [[1, 24], [.74, 16], [.48, 12], [.25, 8]].forEach(([k, n], ring) => {
      const R = r * k, inner = R * .62, w = Math.PI / n;
      c.lineWidth = Math.max(1.5, r * .006);
      for (let i = 0; i < n; i++) {
        c.save(); c.rotate((i + (ring % 2) / 2) * 2 * w);
        for (const s of [1, .6]) {
          c.beginPath(); c.moveTo(inner, 0);
          c.bezierCurveTo(inner + (R - inner) * .35, -R * w * s, R * .92, -R * w * .7 * s, R * (s === 1 ? 1 : .93), 0);
          c.bezierCurveTo(R * .92, R * w * .7 * s, inner + (R - inner) * .35, R * w * s, inner, 0);
          c.stroke();
        }
        c.restore();
      }
      c.beginPath(); c.arc(0, 0, inner * .97, 0, 7); c.stroke();
    });
    c.restore();
  }

  function picture(c, img, x, y, w, h, P, t) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    if (img) cover(c, img, x, y, w, h, (P.zoom || 1) * (t == null ? 1 : 1 + t * .012), P.py ?? .5);
    else {
      c.fillStyle = P.c1; c.fillRect(x, y, w, h);
      const g = c.createRadialGradient(x + w / 2, y + h * .45, 0, x + w / 2, y + h * .45, Math.max(w, h) * .75);
      g.addColorStop(0, rgba(P.c2, 0)); g.addColorStop(1, rgba(P.c2, .75));
      c.fillStyle = g; c.fillRect(x, y, w, h);
      rosette(c, x + w / 2, y + h * .55, Math.min(w, h) * .47, accentOn(P.c1, PAPER, DARK), .8, (t || 0) * .06);
    }
    c.restore();
  }

  // *word* in a headline is drawn in the accent colour.
  function wrap(c, text, width) {
    const lines = []; let on = false;
    for (const para of String(text || '').split('\n')) {
      let line = [], lw = 0;
      const sp = c.measureText(' ').width;
      for (const raw of para.split(/\s+/).filter(Boolean)) {
        if (raw.startsWith('*')) on = true;
        const word = raw.replace(/\*/g, ''), w = c.measureText(word).width;
        if (line.length && lw + sp + w > width) { lines.push({ line, lw }); line = []; lw = 0; }
        lw += (line.length ? sp : 0) + w; line.push({ word, w, on });
        if (/\*[^*]*$/.test(raw) && !(raw.startsWith('*') && raw.indexOf('*', 1) < 0)) on = false;
      }
      if (line.length) lines.push({ line, lw });
    }
    return lines;
  }
  function fit(c, text, w, h, font, max) {
    const [, weight, fam, lh] = FONTS[font] || FONTS.gemunu;
    for (let s = max; ; s -= 4) {
      c.font = `${weight} ${s}px ${fam}, "Noto Sans Sinhala", sans-serif`;
      const lines = wrap(c, text, w);
      if (s <= 32 || (lines.length * s * lh <= h && lines.every(l => l.lw <= w))) return { lines, s, step: s * lh, h: lines.length * s * lh, font: c.font };
    }
  }
  function drawLines(c, f, x, y, w, align, ink, accent, t, start) {
    c.font = f.font; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    const sp = c.measureText(' ').width;
    f.lines.forEach((l, i) => {
      const e = ease(t, start + i * .16);
      let px = align === 'center' ? x + (w - l.lw) / 2 : x;
      c.save(); c.globalAlpha *= e; c.translate(0, (1 - e) * f.s * .7);
      for (const k of l.line) { c.fillStyle = k.on ? accent : ink; c.fillText(k.word, px, y + i * f.step + f.s * .92); px += k.w + sp; }
      c.restore();
    });
  }

  const money = v => /^[\d,.\s]+(\/-)?$/.test(v) ? 'Rs. ' + v.trim() : v;

  // Headline, supporting line and price as one block inside a box.
  function textBlock(c, P, box, o, t) {
    const { x, y, w, h } = box, align = o.align || 'left';
    const priceH = P.price ? 112 : 0;
    let sub = null;
    if (P.sub) { c.font = `500 46px ${BODY}`; const lines = wrap(c, P.sub, w); sub = { lines, s: 46, step: 60, h: lines.length * 60 + 14, font: c.font }; }
    const head = fit(c, P.headline, w, Math.max(60, h - priceH - (sub ? sub.h : 0) - (priceH ? 22 : 0)), P.font, o.max || 170);
    const total = head.h + (sub ? sub.h : 0) + (priceH ? priceH + 22 : 0);
    let cy = y + (o.v === 'bottom' ? h - total : o.v === 'center' ? (h - total) / 2 : 0);
    drawLines(c, head, x, cy, w, align, o.ink, o.accent, t, .35); cy += head.h;
    if (sub) { drawLines(c, sub, x, cy + 14, w, align, o.ink, o.accent, t, .95); cy += sub.h; }
    if (priceH) {
      cy += 22;
      const [, fw, ff] = FONTS[P.font] || FONTS.gemunu, label = money(P.price);
      let s = 78; do c.font = `${fw} ${s}px ${ff}, "Noto Sans Sinhala", sans-serif`; while (c.measureText(label).width > w * .62 && (s -= 4) > 30);
      const tw = c.measureText(label).width, pw = tw + 64, pf = c.font;
      c.font = `500 40px ${BODY}`;
      const old = P.old ? money(P.old) : '', ow = old ? c.measureText(old).width + 26 : 0;
      const px = align === 'center' ? x + (w - pw - ow) / 2 : x, e = ease(t, 1.35, .5), pop = t == null ? 1 : e * (1 + .1 * Math.sin(e * Math.PI));
      if (old) {
        c.save(); c.globalAlpha *= e * .8; c.fillStyle = o.ink; c.textBaseline = 'middle'; c.fillText(old, px, cy + priceH / 2);
        c.fillRect(px - 4, cy + priceH / 2 - 2, ow - 18, 4); c.restore();
      }
      c.save(); c.translate(px + ow + pw / 2, cy + priceH / 2); c.scale(pop, pop);
      c.fillStyle = o.pill; c.beginPath(); c.roundRect(-pw / 2, -priceH / 2, pw, priceH, 26); c.fill();
      c.fillStyle = inkOn(o.pill); c.font = pf; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 0, 4);
      c.restore();
    }
  }

  function footer(c, P, B, W, y, h, bg, ink, t) {
    if (!P.footer) return;
    const e = ease(t, 1.7), bits = [P.cta, B.phone, B.whatsapp && 'WhatsApp ' + B.whatsapp, B.location].filter(Boolean);
    c.save(); c.translate(0, (1 - e) * h);
    if (bg) { c.fillStyle = bg; c.fillRect(0, y, W, h + 2); }
    c.fillStyle = ink; c.textBaseline = 'middle';
    const text = bits.join('   |   ');
    let s = 36; do c.font = `600 ${s}px ${BODY}`; while (c.measureText(text).width > W - 120 && (s -= 2) > 18);
    c.textAlign = 'center'; c.fillText(text, W / 2, y + h / 2 + 2); c.restore();
  }

  function logo(c, P, B, img, x, y, size, ink, align = 'left') {
    if (!P.logo) return;
    c.save(); c.textBaseline = 'middle';
    let s = 36; do c.font = `700 ${s}px ${BODY}`; while (c.measureText(B.name).width > 560 && (s -= 2) > 20);
    const tw = c.measureText(B.name).width;
    let iw = 0, ih = size;
    if (img) { const k = Math.min(size * 2.4 / img.width, size / img.height); iw = img.width * k; ih = img.height * k; }
    const full = iw + (iw ? 18 : 0) + tw, px = align === 'center' ? x - full / 2 : x;
    if (img) c.drawImage(img, px, y + (size - ih) / 2, iw, ih);
    c.fillStyle = ink; c.fillText(B.name, px + iw + (iw ? 18 : 0), y + size / 2 + 2); c.restore();
  }

  // Pointed arch photo frame.
  function archPath(c, x, y, w, bottom) {
    const m = x + w / 2, sh = y + w * .3;
    c.beginPath(); c.moveTo(x, bottom); c.lineTo(x, sh);
    c.bezierCurveTo(x, y + w * .12, m - w * .13, y + w * .13, m, y);
    c.bezierCurveTo(m + w * .13, y + w * .13, x + w, y + w * .12, x + w, sh);
    c.lineTo(x + w, bottom); c.closePath();
  }

  const DRAW = {
    arch(c, P, B, I, W, H, t) {
      const M = 72, F = P.footer ? 96 : 0, top = M + (P.logo ? 118 : 0), split = H * (H > 1500 ? .45 : .5);
      c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
      const e = ease(t, 0, 1);
      c.save(); c.translate(0, (1 - e) * 200); archPath(c, M, split, W - 2 * M, H + 300); c.clip(); picture(c, I.photo, M, split, W - 2 * M, H - split, P, t); c.restore();
      logo(c, P, B, I.logo, M, M, 88, DARK);
      textBlock(c, P, { x: M, y: top, w: W - 2 * M, h: split - top + 10 }, { ink: DARK, accent: accentOn(PAPER, P.c1, P.c2), pill: P.c1 }, t);
      footer(c, P, B, W, H - F, F, P.c1, inkOn(P.c1), t);
    },
    bold(c, P, B, I, W, H, t) {
      const M = 72, F = P.footer ? 96 : 0, ink = inkOn(P.c1), top = M + (P.logo ? 118 : 0), r = Math.min(W * .36, H * .235), cy = H - F - r - 44;
      c.fillStyle = P.c1; c.fillRect(0, 0, W, H);
      rosette(c, W / 2, cy, W * .72, ink, .16, (t || 0) * .05);
      const e = ease(t, 0, .9);
      c.save(); c.translate(W / 2, cy); c.scale(.7 + .3 * e, .7 + .3 * e); c.globalAlpha = e;
      c.fillStyle = P.c2; c.beginPath(); c.arc(0, 0, r + 14, 0, 7); c.fill();
      c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip(); picture(c, I.photo, -r, -r, 2 * r, 2 * r, { ...P, c1: P.c2, c2: P.c1 }, t); c.restore();
      logo(c, P, B, I.logo, W / 2, M, 88, ink, 'center');
      textBlock(c, P, { x: M, y: top, w: W - 2 * M, h: cy - r - 34 - top }, { ink, accent: accentOn(P.c1, P.c2, '#ffd34d', PAPER), pill: P.c2, align: 'center', v: 'center' }, t);
      footer(c, P, B, W, H - F, F, P.c2, inkOn(P.c2), t);
    },
    photo(c, P, B, I, W, H, t) {
      const M = 72, F = P.footer ? 96 : 40;
      picture(c, I.photo, 0, 0, W, H, P, t);
      let g = c.createLinearGradient(0, H * .3, 0, H); g.addColorStop(0, rgba(DARK, 0)); g.addColorStop(.5, rgba(DARK, .8)); g.addColorStop(1, rgba(DARK, .96));
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      g = c.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, rgba(DARK, .75)); g.addColorStop(1, rgba(DARK, 0)); c.fillStyle = g; c.fillRect(0, 0, W, 260);
      logo(c, P, B, I.logo, M, M, 88, '#ffffff');
      textBlock(c, P, { x: M, y: H * .5, w: W - 2 * M, h: H * .5 - F - 44 }, { ink: '#ffffff', accent: accentOn(DARK, P.c1, P.c2, '#ffd34d'), pill: P.c1, v: 'bottom' }, t);
      footer(c, P, B, W, H - F, F, P.footer ? P.c1 : null, inkOn(P.c1), t);
    },
    split(c, P, B, I, W, H, t) {
      const M = 72, F = P.footer ? 92 : 40, mid = H * .47, ink = inkOn(P.c2), e = ease(t, 0, .8);
      c.fillStyle = P.c2; c.fillRect(0, 0, W, H);
      picture(c, I.photo, 0, 0, W, mid, P, t);
      c.fillStyle = P.c1; c.fillRect(0, mid - 7, W * e, 14);
      const ly = mid + 48;
      logo(c, P, B, I.logo, M, ly, 80, ink);
      const y = ly + (P.logo ? 104 : 0);
      textBlock(c, P, { x: M, y, w: W - 2 * M, h: H - F - 24 - y }, { ink, accent: accentOn(P.c2, P.c1, '#ffd34d'), pill: P.c1, v: 'center' }, t);
      footer(c, P, B, W, H - F, F, null, ink, t);
    },
    poster(c, P, B, I, W, H, t) {
      const M = 84, F = P.footer ? 110 : 40, ink = inkOn(P.c2), top = M + (P.logo ? 130 : 0);
      c.fillStyle = P.c2; c.fillRect(0, 0, W, H);
      if (I.photo) { c.save(); c.globalAlpha = .28; picture(c, I.photo, 0, 0, W, H, P, t); c.restore(); }
      const ac = accentOn(P.c2, P.c1, '#ffd34d');
      rosette(c, W / 2, H, W * .74 * (.8 + .2 * ease(t, 0, 1.4)), ac, .5, (t || 0) * .05);
      rosette(c, W, 0, W * .3, ac, .3, -(t || 0) * .05);
      logo(c, P, B, I.logo, M, M, 96, ink);
      textBlock(c, P, { x: M, y: top, w: W - 2 * M, h: H * .7 - top }, { ink, accent: ac, pill: P.c1, max: 210, v: 'center' }, t);
      footer(c, P, B, W, H - F, F, P.c2, ink, t);
    }
  };

  const cache = new Map();
  function image(src) {
    if (!src) return Promise.resolve(null);
    if (!cache.has(src)) cache.set(src, new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => { cache.delete(src); res(null); }; i.src = src; }));
    return cache.get(src);
  }
  let fontsReady;
  function fonts() {
    return fontsReady ||= Promise.race([
      Promise.all(['500 20px Yaldevi', '600 20px Yaldevi', '700 20px Yaldevi', ...Object.values(FONTS).map(f => `${f[1]} 20px ${f[2]}`)].map(f => document.fonts.load(f, 'Aa රුපියල් 123').catch(() => {}))),
      new Promise(r => setTimeout(r, 6000))
    ]);
  }
  async function prepare(post, brand) {
    const src = (brand.assets.find(a => a.id === post.photo) || {}).src;
    const [photo, lg] = await Promise.all([image(src), image(brand.logo), fonts()]);
    return { photo, logo: lg };
  }
  function paint(canvas, post, brand, images, width, t) {
    const [, W, H] = FORMATS[post.format] || FORMATS.post, k = width / W;
    const w = Math.round(W * k), h = Math.round(H * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const c = canvas.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1;
    (DRAW[post.layout] || DRAW.arch)(c, { ...post, c1: post.c1 || brand.c1, c2: post.c2 || brand.c2, font: post.font || brand.font }, brand, images, W, H, t);
  }
  async function render(canvas, post, brand, width = 1080) {
    const job = canvas._job = {}, images = await prepare(post, brand);
    if (canvas._job === job) paint(canvas, post, brand, images, width);
  }
  window.Studio = { FORMATS, FONTS, LAYOUTS, DURATION, render, prepare, paint, money };
})();
