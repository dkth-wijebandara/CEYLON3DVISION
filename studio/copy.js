// Post ideas. They only use facts the brand has saved: no invented prices, phone numbers or claims.
(() => {
  const L = (lang, si, en) => lang === 'en' ? en : si;
  // [month, day, Sinhala, English] - fixed-date occasions only. Poya days, Vesak, Eid and Deepavali move each year.
  const DAYS = [
    [1, 1, 'සුබ *අලුත් අවුරුද්දක්* වේවා!', 'Happy *New Year!*', 'New Year'],
    [2, 4, 'සුබ *නිදහස් දිනයක්* වේවා!', 'Happy *Independence Day!*', 'Independence Day'],
    [2, 14, 'සුබ *ආදරවන්තයින්ගේ* දිනයක් වේවා!', 'Happy *Valentine’s Day!*', 'Valentine’s Day'],
    [3, 8, 'සුබ *කාන්තා දිනයක්* වේවා!', 'Happy *Women’s Day!*', 'Women’s Day'],
    [4, 14, 'සුබ *අලුත් අවුරුද්දක්* වේවා!', 'Happy Sinhala & Tamil *New Year!*', 'Sinhala & Tamil New Year'],
    [5, 1, 'සුබ *කම්කරු දිනයක්* වේවා!', 'Happy *May Day!*', 'May Day'],
    [10, 1, 'සුබ *ළමා දිනයක්* වේවා!', 'Happy *Children’s Day!*', 'Children’s Day'],
    [10, 6, 'සුබ *ගුරු දිනයක්* වේවා!', 'Happy *Teachers’ Day!*', 'Teachers’ Day'],
    [12, 25, 'සුබ *නත්තලක්* වේවා!', 'Merry *Christmas!*', 'Christmas']
  ];
  const IDEAS = [
    { need: o => o, layout: 'arch', make: (l, b, o) => ({ title: o.name, headline: o.price ? L(l, `*${o.name}*\nදැන් මේ මිලට`, `*${o.name}*\nat this price`) : L(l, `ඔබටත්\n*${o.name}*`, `Meet\n*${o.name}*`), sub: o.detail, price: o.price, old: o.old }) },
    { need: (o, b) => b.whatsapp, layout: 'poster', make: l => ({ title: 'How to order', headline: L(l, 'Order කරන්නේ\n*මෙහෙමයි*', 'Ordering is\n*this easy*'), sub: L(l, 'WhatsApp message එකක් එවන්න. ඉතුරු ටික අපි බලාගන්නම්.', 'Send us a WhatsApp message. We take it from there.') }) },
    { need: o => o, layout: 'photo', make: (l, b, o) => ({ title: o.name + ' question', headline: L(l, 'තවම බැලුවේ\n*නැද්ද?*', 'Have you seen\n*this yet?*'), sub: o.name, price: o.price, old: o.old }) },
    { need: (o, b) => b.offers.filter(x => x.name.trim()).length > 1, layout: 'bold', make: (l, b, o, o2) => ({ title: 'Pick one', headline: L(l, 'ඔබේ තේරීම\n*මොකක්ද?*', 'Which one\n*is yours?*'), sub: `${o.name}  /  ${o2.name}` }) },
    { need: o => o && o.detail, layout: 'split', make: (l, b, o) => ({ title: 'About ' + o.name, headline: L(l, `*${o.name}*\nගැන දැනගන්න`, `More about\n*${o.name}*`), sub: o.detail, price: o.price, old: o.old }) },
    { need: (o, b) => b.location, layout: 'split', make: (l, b) => ({ title: 'Find us', headline: L(l, 'අපිව *හොයාගන්න*', 'Come and *find us*'), sub: b.location }) },
    { need: o => o, layout: 'bold', make: (l, b, o) => ({ title: 'Weekend: ' + o.name, headline: L(l, 'සති අන්තයට\n*සූදානම්ද?*', 'Ready for the\n*weekend?*'), sub: o.name, price: o.price, old: o.old }) },
    { need: () => true, layout: 'poster', make: l => ({ title: 'Thank you', headline: L(l, 'ඔබ සැමට\n*ස්තුතියි!*', 'Thank you\n*all!*'), sub: L(l, 'අප සමඟ රැඳී සිටිනවාට', 'For staying with us') }) }
  ];
  const cta = l => L(l, 'අදම අමතන්න', 'Call today');

  function caption(p, b) {
    const clean = s => (s || '').replace(/\*/g, '').replace(/\n/g, ' ').trim();
    return [clean(p.headline), clean(p.sub), p.price && Studio.money(p.price) + (p.old ? ` (${Studio.money(p.old)})` : ''),
      [b.phone && 'Call: ' + b.phone, b.whatsapp && 'WhatsApp: ' + b.whatsapp, b.location].filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
  }

  // Returns posts for the month: occasions on their own day, ideas spread over the free days.
  function plan(brand, year, month, count, lang, from = 1) {
    const last = new Date(year, month, 0).getDate(), iso = d => `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const base = { format: 'post', footer: true, logo: true, cta: cta(lang) };
    const out = DAYS.filter(d => d[0] === month && d[1] >= from).slice(0, count)
      .map(d => ({ ...base, date: iso(d[1]), title: d[4], headline: L(lang, d[2], d[3]), sub: '', layout: 'poster' }));
    const taken = new Set(out.map(p => p.date)), n = count - out.length, offers = brand.offers.filter(o => o.name.trim());
    let k = 0, guard = 0; const used = {};
    for (let i = 0; i < n; i++) {
      let idea, o, o2;
      do {
        const at = k++ % IDEAS.length; idea = IDEAS[at]; used[at] = (used[at] ?? -1) + 1;
        o = offers.length ? offers[(used[at] + at) % offers.length] : null; o2 = offers.length ? offers[(used[at] + at + 1) % offers.length] : null;
      } while (!idea.need(o, brand) && guard++ < 500);
      let day = Math.min(last, Math.round(from + (i + .5) * (last - from + 1) / n - .5));
      for (let j = 0; taken.has(iso(day)) && j < last; j++) day = day >= last ? from : day + 1;
      taken.add(iso(day));
      const made = idea.make(lang, brand, o, o2);
      const photo = (/How to|Find us|Thank/.test(made.title) ? null : o && o.photo) || null;
      out.push({ ...base, date: iso(day), layout: idea.layout, photo, ...made });
    }
    return out.sort((a, b) => a.date.localeCompare(b.date)).map(p => ({ ...p, caption: caption(p, brand) }));
  }
  window.Copy = { plan, caption, cta };
})();
