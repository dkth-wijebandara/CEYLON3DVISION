(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const { FORMATS, FONTS, LAYOUTS, DURATION } = Studio;
  const TABS = { posts: 'Posts', plan: 'Plan', videos: 'Videos', assets: 'Photos', brand: 'Brand kit', growth: 'Growth' };
  const MONTHS = 'January February March April May June July August September October November December'.split(' ');
  const PAIRS = [['#e8641b', '#2a1420'], ['#d5202f', '#fff3dc'], ['#0f7a4d', '#ffd34d'], ['#1557c0', '#0b1c3d'], ['#7a2fb5', '#ffe9f4'], ['#f2b01e', '#1a1216'], ['#0d8a93', '#fdf0d8'], ['#1a1216', '#f0a92b']];
  const TASKS = [
    ['goal', 'Set one goal for the month', 'More orders, more calls or more visits. Pick one.'],
    ['offer', 'Choose the offer to lead with', 'Check that its price in the brand kit is right.'],
    ['replies', 'Write three WhatsApp quick replies', 'Price, location and opening hours.'],
    ['reviews', 'Ask five happy customers for a review', 'Send them the link so it takes one tap.'],
    ['follow', 'Follow up with people who asked but did not buy', 'One polite message is enough.'],
    ['count', 'Write down the month’s numbers', 'Messages, orders and your best post.']
  ];

  // ---------- storage: everything stays in this browser (IndexedDB) ----------
  let db, S, ui = { tab: 'posts', sel: null, draft: null, part: 'words', size: 210, q: '', month: null };
  const open = () => new Promise((res, rej) => { const r = indexedDB.open('rawana-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const load = () => new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get('state'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  let warned = false;
  function save() {
    const fail = () => { if (!warned) toast('Not saved: this browser is blocking storage or is full. Download a backup from Brand kit.'); warned = true; };
    if (!db) return fail();
    try { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(S, 'state'); t.onerror = t.onabort = fail; t.oncomplete = () => { warned = false; }; } catch { fail(); }
  }
  // Video files are kept apart from the main state, which is rewritten on every edit.
  const blobs = (mode, fn) => new Promise((res, rej) => { if (!db) return rej(); const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); });
  const putVideo = (id, file) => blobs('readwrite', o => o.put(file, 'video:' + id));
  const getVideo = id => blobs('readonly', o => o.get('video:' + id));
  const urls = new Map();
  const dropVideo = id => { if (urls.has(id)) URL.revokeObjectURL(urls.get(id)); urls.delete(id); return blobs('readwrite', o => o.delete('video:' + id)).catch(() => {}); };
  async function videoUrl(id) { if (!urls.has(id)) { const f = await getVideo(id).catch(() => null); if (!f) return null; if (!urls.has(id)) urls.set(id, URL.createObjectURL(f)); } return urls.get(id); }
  function seed() {
    const offers = [
      ['Post Design + Facebook Boosting', 'දෙකම එකට!', '5,000/-'], ['Poster Design', 'ඔබේ Class එකට ගැළපෙන Poster designs'],
      ['Time Table', 'පන්ති කාලසටහන ලස්සන Post එකකින්'], ['Reels', 'ඔබේ Class එකට Reels වීඩියෝ'], ['Notice Design', 'පන්ති දැනුම්දීම් සඳහා designs']
    ].map(([name, detail, price = '']) => ({ id: uid(), name, detail, price, old: '', photo: null }));
    const b = { id: uid(), name: 'Rawana Creations', business: 'Digital Art & Design Studio', phone: '070 538 2155', whatsapp: '076 420 6801', location: '', c1: '#f28c28', c2: '#1a0c05', font: 'gemunu', logo: window.RAWANA_LOGO, assets: [], tasks: {}, offers };
    const d = new Date(), last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const next = last - d.getDate() < 12 ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : d;
    const posts = Copy.plan(b, next.getFullYear(), next.getMonth() + 1, 8, 'si', next.getDate()).map(p => ({ id: uid(), brand: b.id, ...p }));
    return { v: 1, cur: b.id, brands: [b], posts };
  }
  // The first Rawana version started blank; replace it only if nothing was entered.
  const blank = s => s.brands.length === 1 && !s.posts.length && s.brands[0].name === 'Rawana' && !['phone', 'location', 'business', 'logo'].some(k => s.brands[0][k]) && !s.brands[0].offers.length && !s.brands[0].assets.length;

  const brand = () => S.brands.find(b => b.id === S.cur) || S.brands[0];
  const posts = () => S.posts.filter(p => p.brand === brand().id).sort((a, b) => a.date.localeCompare(b.date));
  const post = id => S.posts.find(p => p.id === id);
  const monthName = m => `${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
  const dayName = d => new Date(d + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const fileName = p => `${p.date}-${(p.title || 'post').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}`;

  let toastT;
  function toast(msg, undo) {
    const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`; t.className = 'on';
    if (undo) $('button', t).onclick = () => { undo(); t.className = ''; };
    clearTimeout(toastT); toastT = setTimeout(() => t.className = '', undo ? 7000 : 3500);
  }
  function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  async function copyText(s) {
    try { await navigator.clipboard.writeText(s); }
    catch { const t = document.createElement('textarea'); t.value = s; ($('#modal').open ? $('#modal') : document.body).append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) return toast('Could not copy. Select the text and copy it by hand.'); }
    toast('Caption copied');
  }
  let picked;
  const pick = cb => { picked = cb; const f = $('#file'); f.value = ''; f.click(); };
  function shrink(file, max, type) {
    return new Promise((res, rej) => {
      const i = new Image(), u = URL.createObjectURL(file);
      i.onload = () => { const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.max(1, i.width * k); c.height = Math.max(1, i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL(type, .86)); };
      i.onerror = () => { URL.revokeObjectURL(u); rej(); }; i.src = u;
    });
  }
  const addPhoto = cb => pick(async f => {
    try { const a = { id: uid(), name: f.name.replace(/\.\w+$/, ''), src: await shrink(f, 1600, 'image/jpeg') }; brand().assets.unshift(a); save(); cb(a); }
    catch { toast('That file could not be opened. Use a JPG or PNG photo.'); }
  });

  // ---------- views ----------
  const btn = (act, label, cls = '', data = '') => `<button class="btn ${cls}" data-act="${act}" ${data}>${label}</button>`;
  const field = (label, name, val, extra = '') => `<label class="field"><span>${label}</span><input name="${name}" value="${esc(val)}" ${extra}></label>`;
  const canvasFor = (p, w) => { const f = FORMATS[p.format] || FORMATS.post; return `<canvas data-post="${p.id}" data-w="${w}" width="${w}" height="${Math.round(w * f[2] / f[1])}" role="img" aria-label="${esc((p.headline || p.title).replace(/\*/g, ''))}"></canvas>`; };

  function top() {
    const b = brand();
    $('#top').innerHTML = `<button class="who" data-act="brands" aria-label="Switch brand">${b.logo ? `<img src="${esc(b.logo)}" alt="">` : `<i style="background:${esc(b.c1)}"></i>`}<b>${esc(b.name)}</b><span aria-hidden="true">▾</span></button>
      <nav aria-label="Studio">${Object.entries(TABS).map(([k, v]) => `<button data-tab="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${v}</button>`).join('')}</nav>
      ${btn('new', 'New post', 'gold')}`;
    const cur = $('#top [aria-current]'), nav = $('#top nav'); if (cur) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - 40;
  }
  const empty = (h, p, b) => `<div class="empty"><h2>${h}</h2><p>${p}</p>${b}</div>`;

  const VIEWS = {
    posts() {
      const all = posts(), q = ui.q.toLowerCase(), list = all.filter(p => !q || [p.title, p.headline, p.sub, p.caption].join(' ').replace(/\*/g, '').toLowerCase().includes(q));
      if (!all.length) return empty('No posts yet', 'Plan a month and the studio lays out every post for you, or start with a single one.', btn('plan', 'Plan a month', 'gold') + btn('new', 'New post'));
      const groups = {}; list.forEach(p => (groups[p.date.slice(0, 7)] ||= []).push(p));
      return `<div class="bar"><input type="search" id="q" placeholder="Search posts" aria-label="Search posts" value="${esc(ui.q)}"><label class="size"><span class="sr">Post size</span><input type="range" id="size" min="130" max="340" value="${ui.size}"></label>${btn('plan', 'Plan a month')}</div>` +
        (list.length ? Object.entries(groups).map(([m, ps]) => `<section><h2>${monthName(m)} <small>${ps.length} ${ps.length === 1 ? 'post' : 'posts'}</small></h2><div class="grid">${ps.map(p =>
          `<article class="card ${ui.sel === p.id ? 'sel' : ''}"><button class="pic" data-open="${p.id}">${canvasFor(p, 480)}</button><div class="meta"><b>${esc(p.title)}</b><span>${dayName(p.date)}, ${FORMATS[p.format][0]}</span></div><button class="motion" data-act="motion" data-id="${p.id}">${p.motion ? 'Play motion flyer' : 'Make motion flyer'}</button></article>`).join('')}</div></section>`).join('')
          : empty('Nothing matches', `No post contains “${esc(ui.q)}”.`, btn('clearq', 'Clear search')));
    },
    plan() {
      const m = ui.month ||= (posts()[0]?.date.slice(0, 7) || thisMonth()), y = +m.slice(0, 4), mo = +m.slice(5), first = (new Date(y, mo - 1, 1).getDay() + 6) % 7, last = new Date(y, mo, 0).getDate();
      const ps = posts().filter(p => p.date.startsWith(m));
      let cells = '<i></i>'.repeat(first);
      for (let d = 1; d <= last; d++) { const date = `${m}-${String(d).padStart(2, '0')}`, day = ps.filter(p => p.date === date); cells += `<div class="day ${day.length ? 'has' : ''}"><time datetime="${date}">${d}<em> ${dayName(date).slice(0, 3)}</em></time>${day.map(p => `<button data-open="${p.id}">${canvasFor(p, 200)}<span>${esc(p.title)}</span></button>`).join('')}</div>`; }
      return `<div class="bar"><div class="step">${btn('month', '‹', '', 'data-d="-1" aria-label="Previous month"')}<h2>${monthName(m)}</h2>${btn('month', '›', '', 'data-d="1" aria-label="Next month"')}</div>${btn('plan', 'Plan a month', 'gold')}</div>
        <div class="cal"><div class="dow">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span>${d}</span>`).join('')}</div>${ps.length ? '' : '<p class="note">Nothing planned for this month.</p>'}<div class="days">${cells}</div></div>`;
    },
    videos() {
      const ps = posts().filter(p => p.motion), vs = brand().videos || [];
      const mine = vs.length ? `<div class="grid vids">${vs.map(v => `<article class="card"><video data-video="${esc(v.id)}" controls playsinline preload="metadata" aria-label="${esc(v.title)}"></video><div class="meta"><label class="field"><span>Name</span><input data-vid="${esc(v.id)}" data-k="title" value="${esc(v.title)}"></label><label class="field"><span>Caption</span><textarea data-vid="${esc(v.id)}" data-k="caption" rows="5">${esc(v.caption)}</textarea></label></div><div class="row">${btn('copyvideo', 'Copy caption', '', `data-id="${esc(v.id)}"`)}${btn('getvideo', 'Download', '', `data-id="${esc(v.id)}"`)}${btn('delvideo', 'Remove', 'red', `data-id="${esc(v.id)}"`)}</div></article>`).join('')}</div>` : '<p class="note">Add the ads and reels you have already made, and keep each one with its caption.</p>';
      return `<section><div class="bar"><h2>Your videos <small>${vs.length}</small></h2>${btn('addvideo', 'Add video', 'gold')}</div>${mine}</section>
        <section><h2>Motion flyers <small>${ps.length}</small></h2>${ps.length ? `<div class="grid vids">${ps.map(p => `<article class="card"><button class="pic play" data-act="motion" data-id="${p.id}">${canvasFor(p, 480)}</button><div class="meta"><b>${esc(p.title)}</b><span>${dayName(p.date)}</span><p>${esc(p.caption)}</p></div><div class="row">${btn('copy', 'Copy caption', '', `data-id="${p.id}"`)}${btn('unmotion', 'Remove', 'red', `data-id="${p.id}"`)}</div></article>`).join('')}</div>` : '<p class="note">Any post can become a six-second video. Choose “Make motion flyer” under one in Posts.</p>'}</section>`;
    },
    assets() {
      const a = brand().assets;
      if (!a.length) return empty('Add your own photos', 'Real photos of your products and work make the strongest posts. They stay in this browser.', btn('addphoto', 'Add a photo', 'gold'));
      return `<section><div class="bar"><h2>Photos <small>${a.length}</small></h2>${btn('addphoto', 'Add a photo', 'gold')}</div><div class="shots">${a.map(x => `<figure><img src="${x.src}" alt="${esc(x.name)}" loading="lazy"><figcaption><span>${esc(x.name)}</span>${btn('delphoto', 'Remove', 'red', `data-id="${x.id}"`)}</figcaption></figure>`).join('')}</div></section>`;
    },
    brand() {
      const b = brand();
      return `<form class="kit" id="kit"><section><h2>Brand kit</h2><p class="note">Every post uses these details. Change one here and all posts follow.</p>
        <div class="logo">${b.logo ? `<img src="${esc(b.logo)}" alt="Current logo">` : '<i>No logo</i>'}<div>${btn('logo', b.logo ? 'Change logo' : 'Add logo', '', 'type="button"')}${b.logo ? btn('nologo', 'Remove', 'red', 'type="button"') : ''}</div></div>
        <div class="two">${field('Business name', 'name', b.name, 'required')}${field('What the business does', 'business', b.business)}${field('Phone', 'phone', b.phone, 'inputmode="tel"')}${field('WhatsApp', 'whatsapp', b.whatsapp, 'inputmode="tel"')}${field('Location', 'location', b.location)}</div>
        <div class="two"><label class="field"><span>Main colour</span><input type="color" name="c1" value="${esc(b.c1)}"></label><label class="field"><span>Second colour</span><input type="color" name="c2" value="${esc(b.c2)}"></label></div>
        <h3>Headline font</h3><div class="fonts">${fontPicks(b.font, 'brandfont')}</div></section>
        <section><h2>Products and services</h2><p class="note">The planner writes posts from this list. Leave the price empty if you do not want one shown.</p>
        ${b.offers.map(o => `<fieldset data-offer="${o.id}"><legend class="sr">${esc(o.name || 'New item')}</legend><button type="button" class="ph" data-act="offerphoto" data-id="${o.id}">${photoSrc(o.photo) ? `<img src="${photoSrc(o.photo)}" alt="Change photo">` : 'Add photo'}</button><div class="two">${field('Name', 'o-name', o.name)}${field('Short description', 'o-detail', o.detail)}${field('Price', 'o-price', o.price)}${field('Old price', 'o-old', o.old)}</div>${btn('deloffer', 'Remove', 'red', `type="button" data-id="${o.id}"`)}</fieldset>`).join('')}
        ${btn('addoffer', 'Add product or service', '', 'type="button"')}</section>
        <section><h2>Backup</h2><p class="note">Your work is saved only in this browser. Download a backup to keep it safe or move it to another device. Video files are not in the backup, so keep your originals.</p><div class="row">${btn('export', 'Download backup', '', 'type="button"')}${btn('import', 'Restore backup', '', 'type="button"')}${btn('delbrand', 'Delete this brand', 'red', 'type="button"')}</div></section></form>`;
    },
    growth() {
      const m = thisMonth(), done = brand().tasks[m] || [];
      return `<section class="growth"><h2>${monthName(m)} tasks</h2><p class="note">Good posts bring people in. These small jobs help turn them into customers.</p><progress max="${TASKS.length}" value="${done.length}" aria-label="Tasks done"></progress><p>${done.length} of ${TASKS.length} done</p><ul>${TASKS.map(([k, t, d]) => `<li><label><input type="checkbox" data-task="${k}" ${done.includes(k) ? 'checked' : ''}><span><b>${t}</b>${d}</span></label></li>`).join('')}</ul></section>`;
    }
  };
  const photoSrc = id => (brand().assets.find(a => a.id === id) || {}).src;
  const fontPicks = (cur, act) => Object.entries(FONTS).map(([k, f]) => `<button type="button" data-act="${act}" data-v="${k}" aria-pressed="${cur === k}"><b style="font:${f[1]} 24px ${esc(f[2]).replace(/&quot;/g, "'")}">අලුත් New</b><span>${f[0]}</span></button>`).join('');

  let seen;
  function paintCanvases(root) {
    seen?.disconnect();
    seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); const p = post(e.target.dataset.post); if (p) Studio.render(e.target, p, brand(), +e.target.dataset.w); } }), { rootMargin: '400px' });
    $$('canvas[data-post]', root).forEach(c => seen.observe(c));
  }
  function draw() {
    top(); const v = $('#view'); v.innerHTML = VIEWS[ui.tab](); v.style.setProperty('--size', ui.size + 'px'); v.className = ui.tab; paintCanvases(v); panel();
    $$('video[data-video]', v).forEach(async el => { const u = await videoUrl(el.dataset.video); if (u) el.src = u; else el.replaceWith(Object.assign(document.createElement('p'), { className: 'gone', textContent: 'The video file is not in this browser. Remove this entry and add the file again.' })); });
  }

  // ---------- post panel and "change parts" ----------
  function panel() {
    const el = $('#panel'), saved = ui.sel && post(ui.sel), p = ui.draft || saved, scroll = el.scrollTop, same = el.dataset.id === (p && p.id);
    document.body.classList.toggle('has-panel', !!p); el.hidden = !p; if (!p) { el.innerHTML = ''; el.dataset.id = ''; return; }
    el.dataset.id = p.id;
    el.innerHTML = `<div class="ptop"><b>${ui.draft ? 'Change parts' : esc(p.title)}</b><button data-act="${ui.draft ? 'cancel' : 'close'}" class="x" aria-label="${ui.draft ? 'Cancel changes' : 'Close'}">✕</button></div>
      <div class="stage"><canvas id="big"></canvas></div>` + (ui.draft ? editor(p) : `<p class="note">${dayName(p.date)}, ${FORMATS[p.format][0]}</p>
      <div class="row">${btn('edit', 'Change parts', 'gold')}${btn('png', 'Download image')}${btn('motion', p.motion ? 'Play motion flyer' : 'Make motion flyer', '', `data-id="${p.id}"`)}</div>
      <label class="field"><span>Caption</span><textarea id="caption" rows="7">${esc(p.caption)}</textarea></label>
      <div class="row">${btn('copy', 'Copy caption', '', `data-id="${p.id}"`)}${btn('recap', 'Rewrite from post')}</div>
      <div class="row last">${btn('dup', 'Duplicate')}${btn('del', 'Delete post', 'red')}</div>`);
    if (same) el.scrollTop = scroll; else el.scrollTop = 0;
    big();
  }
  const big = () => { const c = $('#big'), p = ui.draft || post(ui.sel); if (c && p) Studio.render(c, p, brand(), 760); };
  const PARTS = { words: 'Words', picture: 'Picture', layout: 'Layout', font: 'Font', colours: 'Colours', footer: 'Logo and footer' };
  function editor(p) {
    const b = brand(), E = {
      words: () => `<label class="field"><span>Headline</span><textarea name="headline" rows="3">${esc(p.headline)}</textarea></label><p class="note">Put *stars* around words to colour them.</p>${field('Supporting line', 'sub', p.sub)}<div class="two">${field('Price', 'price', p.price)}${field('Old price', 'old', p.old)}</div>${field('Post name', 'title', p.title)}${field('Date', 'date', p.date, 'type="date" required')}`,
      picture: () => `<div class="thumbs"><button data-act="setphoto" data-v="" aria-pressed="${!p.photo}">Pattern</button>${b.assets.map(a => `<button data-act="setphoto" data-v="${a.id}" aria-pressed="${p.photo === a.id}"><img src="${a.src}" alt="${esc(a.name)}"></button>`).join('')}<button data-act="upphoto">Add photo</button></div>${p.photo ? `<label class="field"><span>Zoom</span><input type="range" name="zoom" min="1" max="2.5" step="0.05" value="${p.zoom || 1}"></label><label class="field"><span>Move up or down</span><input type="range" name="py" min="0" max="1" step="0.02" value="${p.py ?? .5}"></label>` : ''}`,
      layout: () => `<div class="lays">${Object.entries(LAYOUTS).map(([k, v]) => `<button data-act="set" data-k="layout" data-v="${k}" aria-pressed="${p.layout === k}"><canvas data-lay="${k}"></canvas>${v}</button>`).join('')}</div><h3>Size</h3><div class="chips">${Object.entries(FORMATS).map(([k, v]) => `<button data-act="set" data-k="format" data-v="${k}" aria-pressed="${p.format === k}">${v[0]}</button>`).join('')}</div>`,
      font: () => `<div class="fonts">${fontPicks(p.font || b.font, 'setfont')}</div>`,
      colours: () => `<div class="pairs"><button data-act="pair" data-c1="" data-c2="" aria-pressed="${!p.c1}"><i style="background:${esc(b.c1)}"></i><i style="background:${esc(b.c2)}"></i><span>Brand</span></button>${PAIRS.map(([x, y]) => `<button data-act="pair" data-c1="${x}" data-c2="${y}" aria-pressed="${p.c1 === x && p.c2 === y}" aria-label="Colours ${x} and ${y}"><i style="background:${x}"></i><i style="background:${y}"></i></button>`).join('')}</div><div class="two"><label class="field"><span>Main colour</span><input type="color" name="c1" value="${esc(p.c1 || b.c1)}"></label><label class="field"><span>Second colour</span><input type="color" name="c2" value="${esc(p.c2 || b.c2)}"></label></div>`,
      footer: () => `<label class="check"><input type="checkbox" name="logo" ${p.logo ? 'checked' : ''}> Show logo and name</label><label class="check"><input type="checkbox" name="footer" ${p.footer ? 'checked' : ''}> Show contact footer</label>${field('Footer message', 'cta', p.cta)}<p class="note">Phone and location come from the brand kit.</p>`
    };
    setTimeout(() => $$('canvas[data-lay]').forEach(c => Studio.render(c, { ...p, layout: c.dataset.lay }, b, 180)));
    return `<div class="chips parts">${Object.entries(PARTS).map(([k, v]) => `<button data-act="part" data-v="${k}" aria-pressed="${ui.part === k}">${v}</button>`).join('')}</div><div id="edit">${E[ui.part]()}</div>
      <div class="row savebar">${btn('save', 'Save changes', 'gold')}${ui.fresh ? '' : btn('saveas', 'Save as new post')}</div>`;
  }
  const dirty = () => ui.draft && (ui.fresh ? ui.touched : JSON.stringify(ui.draft) !== JSON.stringify(post(ui.sel)));
  const leave = () => !dirty() || confirm('Discard the changes to this post?');
  const drop = () => { ui.draft = null; ui.fresh = ui.touched = false; };

  // ---------- modals ----------
  let stop;
  function modal(html) { const m = $('#modal'); m.innerHTML = html; if (!m.open) m.showModal(); }
  const closeModal = () => $('#modal').open && $('#modal').close();
  $('#modal').addEventListener('close', () => { stop?.(); stop = null; $('#modal').innerHTML = ''; });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

  function planModal() {
    if (!leave()) return; drop(); panel();
    if (!brand().offers.some(o => o.name.trim())) { ui.tab = 'brand'; ui.sel = null; draw(); return toast('Add at least one product or service first. The planner writes posts from that list.'); }
    const now = thisMonth(), opts = [0, 1, 2, 3].map(i => { const d = new Date(+now.slice(0, 4), +now.slice(5) - 1 + i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
    const pre = opts.find(m => !posts().some(p => p.date.startsWith(m))) || opts[0];
    modal(`<form method="dialog" id="planform"><h2>Plan a month</h2><p class="note">Posts are written from your products and services, plus fixed-date occasions such as New Year and Christmas. Add Poya days, Vesak, Eid and Deepavali yourself, as their dates move.</p>
      <label class="field"><span>Month</span><select name="m">${opts.map(m => `<option value="${m}" ${m === pre ? 'selected' : ''}>${monthName(m)}</option>`).join('')}</select></label>
      <label class="field"><span>How many posts</span><select name="n"><option>4</option><option selected>8</option><option>12</option><option>16</option></select></label>
      <label class="field"><span>Language</span><select name="l"><option value="si">Sinhala</option><option value="en">English</option></select></label>
      <div class="row"><button class="btn gold" value="go">Make the posts</button><button class="btn" value="no" formnovalidate>Cancel</button></div></form>`);
    $('#planform').onsubmit = e => {
      if (e.submitter?.value !== 'go') return;
      const f = new FormData(e.target), m = f.get('m'), from = m === now ? new Date().getDate() : 1;
      const made = Copy.plan(brand(), +m.slice(0, 4), +m.slice(5), +f.get('n'), f.get('l'), from).map(p => ({ id: uid(), brand: brand().id, ...p })), ids = new Set(made.map(p => p.id));
      S.posts.push(...made); save(); ui.tab = 'posts'; ui.sel = null; ui.q = ''; ui.month = m; draw();
      toast(`${made.length} posts added to ${monthName(m)}`, () => { S.posts = S.posts.filter(p => !ids.has(p.id)); save(); ui.sel = null; drop(); draw(); });
    };
  }
  function brandsModal() {
    if (!leave()) return; drop(); panel();
    modal(`<h2>Brands</h2><div class="brands">${S.brands.map(b => `<button data-act="usebrand" data-id="${b.id}" aria-pressed="${b.id === S.cur}">${b.logo ? `<img src="${esc(b.logo)}" alt="">` : `<i style="background:${esc(b.c1)}"></i>`}<span><b>${esc(b.name)}</b>${esc(b.business)}</span></button>`).join('')}</div>
      <form id="newbrand"><h3>Add a brand</h3>${field('Business name', 'name', '', 'required')}${field('What the business does', 'business', '')}<div class="row"><button class="btn gold">Add brand</button>${btn('closemodal', 'Close', '', 'type="button"')}</div></form>`);
    $('#newbrand').onsubmit = e => {
      e.preventDefault(); const f = new FormData(e.target), [c1, c2] = PAIRS[S.brands.length % PAIRS.length];
      const b = { id: uid(), name: f.get('name').trim(), business: f.get('business').trim(), phone: '', whatsapp: '', location: '', c1, c2, font: 'gemunu', logo: null, assets: [], tasks: {}, offers: [] };
      S.brands.push(b); S.cur = b.id; save(); closeModal(); ui.tab = 'brand'; ui.sel = null; ui.month = null; ui.q = ''; draw(); toast('Brand added. Fill in its details next.');
    };
  }

  async function motionModal(p) {
    if (!p.motion) { p.motion = true; save(); }
    const can = 'MediaRecorder' in window && HTMLCanvasElement.prototype.captureStream;
    const type = can && ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
    modal(`<h2>${esc(p.title)}</h2><div class="stage"><canvas id="mv"></canvas></div><p class="note" id="mvnote">${type ? `Six seconds, no sound. Saves as ${type.includes('mp4') ? 'MP4' : 'WebM'}. Add music in Facebook, Instagram or TikTok.` : 'This browser can play the flyer but cannot save video. Open the studio in Chrome to download it.'}</p><div class="row">${type ? btn('rec', 'Download video', 'gold') : ''}${btn('closemodal', 'Close')}</div>`);
    const c = $('#mv'), b = brand(), im = await Studio.prepare(p, b); if (!c.isConnected) return;
    let start = performance.now(), alive = true, rec = null, cancelled = false;
    const tick = n => {
      if (!alive) return; let t = Math.max(0, n - start) / 1000;
      if (rec) { if (t >= DURATION) { if (rec.state === 'recording') rec.stop(); t = DURATION; } } else t %= DURATION + 1;
      Studio.paint(c, p, b, im, 1080, Math.min(t, DURATION)); requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick); stop = () => { alive = false; cancelled = true; if (rec?.state === 'recording') rec.stop(); };
    const go = $('[data-act=rec]'); if (go) go.onclick = () => {
      const chunks = []; let r;
      try { r = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 8e6 }); } catch { return toast('This browser could not start the recording. Try Chrome.'); }
      go.disabled = true; go.textContent = 'Recording, 6 seconds'; $('#mvnote').textContent = 'Keep this screen open until it finishes.';
      r.ondataavailable = e => e.data.size && chunks.push(e.data);
      r.onstop = () => { rec = null; if (cancelled) return; start = performance.now(); go.disabled = false; go.textContent = 'Download video'; if (!chunks.length) return toast('The recording was empty. Try again.'); saveBlob(new Blob(chunks, { type: type.split(';')[0] }), `${fileName(p)}.${type.includes('mp4') ? 'mp4' : 'webm'}`); $('#mvnote').textContent = 'Video ready. Check your downloads.'; };
      start = performance.now(); Studio.paint(c, p, b, im, 1080, 0); rec = r; r.start();
    };
  }

  // ---------- actions ----------
  const ACT = {
    brands: brandsModal, closemodal: closeModal, plan: planModal,
    clearq() { ui.q = ''; draw(); },
    usebrand(d) { S.cur = d.id; save(); ui.sel = null; ui.month = null; ui.q = ''; closeModal(); draw(); },
    new() {
      if (!leave()) return; const b = brand(), o = b.offers[0], d = new Date();
      ui.draft = { id: uid(), brand: b.id, date: `${thisMonth()}-${String(d.getDate()).padStart(2, '0')}`, title: 'New post', headline: '*ඔබේ headline*\nමෙතනට', sub: o?.detail || '', price: o?.price || '', old: o?.old || '', photo: o?.photo || b.assets[0]?.id || null, layout: 'arch', format: 'post', footer: true, logo: true, cta: Copy.cta('si'), caption: '' };
      ui.fresh = true; ui.touched = false; ui.sel = null; ui.part = 'words'; draw();
    },
    close() { ui.sel = null; draw(); },
    cancel() { if (!leave()) return; drop(); draw(); },
    edit() { ui.draft = structuredClone(post(ui.sel)); ui.part = 'words'; panel(); },
    part(d) { ui.part = d.v; panel(); },
    set(d) { ui.draft[d.k] = d.v; ui.touched = true; panel(); },
    setfont(d) { ui.draft.font = d.v; ui.touched = true; panel(); },
    setphoto(d) { ui.draft.photo = d.v || null; ui.touched = true; panel(); },
    upphoto() { addPhoto(a => { if (ui.draft) { ui.draft.photo = a.id; ui.touched = true; panel(); } }); },
    pair(d) { ui.draft.c1 = d.c1 || null; ui.draft.c2 = d.c2 || null; ui.touched = true; panel(); },
    save() {
      const p = ui.draft; if (!p.date) return toast('Choose a date first.'); p.title = p.title.trim() || 'Untitled';
      const i = S.posts.findIndex(x => x.id === p.id), old = S.posts[i];
      // Keep a caption the person wrote; refresh one that was generated.
      if (!old || old.caption === Copy.caption(old, brand())) p.caption = Copy.caption(p, brand());
      if (i < 0) S.posts.push(p); else S.posts[i] = p;
      drop(); ui.sel = p.id; save(); draw(); toast('Post saved');
    },
    saveas() { if (!ui.draft.date) return toast('Choose a date first.'); const p = { ...ui.draft, id: uid(), motion: false }; p.caption = Copy.caption(p, brand()); S.posts.push(p); drop(); ui.sel = p.id; save(); draw(); toast('Saved as a new post'); },
    async png() { const p = post(ui.sel), c = document.createElement('canvas'); await Studio.render(c, p, brand(), 1080); c.toBlob(b => b ? saveBlob(b, fileName(p) + '.png') : toast('The image could not be made. Try again.'), 'image/png'); },
    motion(d) { if (leave()) { drop(); motionModal(post(d.id)); draw(); } },
    unmotion(d) { const p = post(d.id); p.motion = false; save(); draw(); toast('Motion flyer removed. The post is still there.', () => { p.motion = true; save(); draw(); }); },
    copy(d) { copyText(post(d.id).caption); },
    recap() { const p = post(ui.sel), old = p.caption; p.caption = Copy.caption(p, brand()); save(); panel(); toast('Caption rewritten', () => { p.caption = old; save(); panel(); }); },
    dup() { const p = { ...structuredClone(post(ui.sel)), id: uid(), motion: false }; p.title += ' copy'; S.posts.push(p); ui.sel = p.id; save(); draw(); toast('Post duplicated'); },
    del() { const p = post(ui.sel); S.posts = S.posts.filter(x => x !== p); ui.sel = null; save(); draw(); toast('Post deleted', () => { S.posts.push(p); save(); draw(); }); },
    month(d) { const [y, m] = ui.month.split('-').map(Number), n = new Date(y, m - 1 + +d.d, 1); ui.month = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; draw(); },
    addphoto() { addPhoto(draw); },
    addvideo() { const f = $('#video'); f.value = ''; f.click(); },
    copyvideo(d) { copyText(brand().videos.find(v => v.id === d.id).caption); },
    async getvideo(d) { const v = brand().videos.find(x => x.id === d.id), f = await getVideo(v.id).catch(() => null); f ? saveBlob(f, v.file) : toast('The video file is not in this browser.'); },
    delvideo(d) { const b = brand(), v = b.videos.find(x => x.id === d.id); if (!confirm(`Remove ${v.title} from the studio? Your original file is not touched.`)) return; b.videos = b.videos.filter(x => x !== v); dropVideo(v.id); save(); draw(); },
    delphoto(d) { const b = brand(), i = b.assets.findIndex(a => a.id === d.id), a = b.assets[i]; b.assets.splice(i, 1); save(); draw(); toast('Photo removed. Posts that used it show the pattern.', () => { b.assets.splice(i, 0, a); save(); draw(); }); },
    brandfont(d) { brand().font = d.v; save(); draw(); },
    logo() { pick(async f => { try { brand().logo = await shrink(f, 500, 'image/png'); save(); draw(); } catch { toast('That file could not be opened. Use a PNG or JPG logo.'); } }); },
    nologo() { const b = brand(), l = b.logo; b.logo = null; save(); draw(); toast('Logo removed', () => { b.logo = l; save(); draw(); }); },
    addoffer() { brand().offers.push({ id: uid(), name: '', detail: '', price: '', old: '', photo: null }); save(); draw(); $$('[name=o-name]').pop().focus(); },
    deloffer(d) { const b = brand(), i = b.offers.findIndex(o => o.id === d.id), o = b.offers[i]; b.offers.splice(i, 1); save(); draw(); toast('Item removed', () => { b.offers.splice(i, 0, o); save(); draw(); }); },
    offerphoto(d) { addPhoto(a => { brand().offers.find(o => o.id === d.id).photo = a.id; save(); draw(); }); },
    export() { saveBlob(new Blob([JSON.stringify(S)], { type: 'application/json' }), `rawana-studio-${new Date().toISOString().slice(0, 10)}.json`); },
    import() { const f = $('#backup'); f.value = ''; f.click(); },
    delbrand() {
      const b = brand(); if (S.brands.length < 2) return toast('This is your only brand. Add another before deleting it.');
      if (!confirm(`Delete ${b.name} with all its posts and photos? This cannot be undone.`)) return;
      (b.videos || []).forEach(v => dropVideo(v.id));
      S.brands = S.brands.filter(x => x !== b); S.posts = S.posts.filter(p => p.brand !== b.id); S.cur = S.brands[0].id; ui.sel = null; ui.month = null; save(); draw();
    }
  };

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act],[data-tab],[data-open]'); if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.tab) { if (!leave()) return; drop(); ui.tab = d.tab; ui.sel = null; draw(); scrollTo(0, 0); }
    else if (d.open) { if (!leave()) return; drop(); ui.sel = d.open; $$('.card.sel').forEach(c => c.classList.remove('sel')); t.closest('.card')?.classList.add('sel'); panel(); }
    else ACT[d.act]?.(d);
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'q') { ui.q = t.value; const at = t.selectionStart; draw(); const q = $('#q'); if (q) { q.focus(); q.setSelectionRange(at, at); } }
    else if (t.id === 'size') { ui.size = +t.value; $('#view').style.setProperty('--size', ui.size + 'px'); }
    else if (t.dataset.vid) { brand().videos.find(v => v.id === t.dataset.vid)[t.dataset.k] = t.value; save(); }
    else if (t.id === 'caption') { post(ui.sel).caption = t.value; save(); }
    else if (t.closest('#edit') && t.name) { ui.draft[t.name] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value; if (t.name === 'c1') ui.draft.c2 ||= brand().c2; if (t.name === 'c2') ui.draft.c1 ||= brand().c1; ui.touched = true; big(); }
    else if (t.closest('#kit') && t.name) {
      const b = brand(), o = t.closest('[data-offer]');
      if (o) b.offers.find(x => x.id === o.dataset.offer)[t.name.slice(2)] = t.value;
      else {
        if (t.name === 'name' && !t.value.trim()) return;
        // Captions that were never hand-edited follow the new brand details.
        const auto = S.posts.filter(p => p.brand === b.id && p.caption === Copy.caption(p, b));
        b[t.name] = t.value; auto.forEach(p => p.caption = Copy.caption(p, b)); if (t.name === 'name') top();
      }
      save();
    }
    else if (t.dataset.task) { const b = brand(), m = thisMonth(), l = new Set(b.tasks[m]); t.checked ? l.add(t.dataset.task) : l.delete(t.dataset.task); b.tasks[m] = [...l]; save(); $('.growth progress').value = l.size; $('.growth progress + p').textContent = `${l.size} of ${TASKS.length} done`; }
  });
  document.addEventListener('submit', e => { if (e.target.id === 'kit') e.preventDefault(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').open && !$('#panel').hidden) ACT[ui.draft ? 'cancel' : 'close'](); });
  addEventListener('beforeunload', e => { if (dirty()) e.preventDefault(); });
  $('#file').onchange = e => { const f = e.target.files[0]; if (f && picked) picked(f); };
  $('#video').onchange = async e => {
    const files = [...e.target.files], b = brand(); let n = 0;
    if (files.length) toast('Adding video');
    for (const f of files) {
      if (!f.type.startsWith('video/')) { toast(`${f.name} is not a video.`); continue; }
      const id = uid();
      try { await putVideo(id, f); } catch { toast(`${f.name} could not be saved. This browser may be out of space.`); break; }
      (b.videos ||= []).unshift({ id, file: f.name, title: f.name.replace(/\.\w+$/, '').replace(/_/g, ' '), caption: Copy.caption({}, b) }); n++;
    }
    if (n) { save(); draw(); if (n === files.length) toast(n === 1 ? 'Video added' : `${n} videos added`); }
  };
  $('#backup').onchange = async e => {
    try {
      const n = JSON.parse(await e.target.files[0].text()), hex = /^#[0-9a-f]{6}$/i, img = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i, id = /^[a-z0-9]+$/i, day = /^\d{4}-\d\d-\d\d$/;
      const ok = n.v === 1 && n.brands.length && n.brands.every(b => id.test(b.id) && hex.test(b.c1) && hex.test(b.c2) && b.tasks && (!b.logo || img.test(b.logo)) && b.assets.every(a => id.test(a.id) && img.test(a.src)) && b.offers.every(o => id.test(o.id)) && (!b.videos || b.videos.every(v => id.test(v.id))))
        && n.posts.every(p => id.test(p.id) && day.test(p.date) && FORMATS[p.format] && (!p.c1 || hex.test(p.c1)) && (!p.c2 || hex.test(p.c2)));
      if (!ok) throw 0;
      if (!confirm(`Replace everything in this browser with the backup (${n.brands.length} brands, ${n.posts.length} posts)?`)) return;
      S = n; ui.sel = null; ui.month = null; drop(); save(); draw(); toast('Backup restored');
    } catch { toast('That file is not a studio backup.'); }
  };

  (async () => {
    try { db = await open(); S = await load(); } catch { db = null; }
    const first = !S || blank(S); if (first) S = seed(); draw(); if (first) save();
    navigator.storage?.persist?.().catch(() => {});
  })();
})();
