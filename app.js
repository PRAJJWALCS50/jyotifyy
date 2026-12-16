{
  const cfg = window.JYOTIFYY_CONFIG || {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ring = $('ring'), stars = $('stars');
  ring.innerHTML = Array.from({ length: 27 }, (_, i) => {
    const a = (i / 27) * 2 * Math.PI - Math.PI / 2, x = 260 + 205 * Math.cos(a), y = 260 + 205 * Math.sin(a);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === 9 ? 6 : 3.2}" fill="${i === 9 ? '#5adec8' : '#f4efe4'}" opacity="${i === 9 ? 1 : .75}"/>`;
  }).join('');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  stars.innerHTML = Array.from({ length: 46 }, () => {
    const x = rnd() * 520, y = rnd() * 520, r = .6 + rnd() * 1.6;
    return `<circle class="twk" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#fff" style="animation-delay:${(rnd() * 3).toFixed(1)}s"/>`;
  }).join('');

  const pob = $('pob'), sugg = $('sugg');
  let place = null, items = [], sel = -1, timer = null, lastQ = '';
  function showSugg(list) {
    items = list; sel = -1;
    sugg.innerHTML = list.map((r, i) => `<li role="option" id="o${i}" data-i="${i}">${esc(r.name)} <small>${esc([r.admin1, r.country].filter(Boolean).join(', '))}</small></li>`).join('');
    const open = list.length > 0;
    sugg.classList.toggle('open', open); pob.setAttribute('aria-expanded', open);
  }
  function pick(i) {
    const r = items[i]; if (!r) return;
    place = { name: r.name, label: [r.name, r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude, tz: r.timezone };
    pob.value = place.label; showSugg([]);
  }
  pob.addEventListener('input', () => {
    place = null; clearTimeout(timer);
    const q = pob.value.trim();
    if (q.length < 2) { showSugg([]); return; }
    timer = setTimeout(async () => {
      lastQ = q;
      try {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=7&language=en&format=json`);
        const j = await r.json();
        if (q === lastQ) showSugg((j.results || []).filter(x => x.timezone));
      } catch (e) { showSugg([]); }
    }, 280);
  });
  pob.addEventListener('keydown', e => {
    if (!items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
      [...sugg.children].forEach((li, i) => li.setAttribute('aria-selected', i === sel));
      pob.setAttribute('aria-activedescendant', 'o' + sel);
    } else if (e.key === 'Enter') { e.preventDefault(); pick(sel < 0 ? 0 : sel); }
    else if (e.key === 'Escape') showSugg([]);
  });
  sugg.addEventListener('mousedown', e => { const li = e.target.closest('li'); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
  pob.addEventListener('blur', () => setTimeout(() => showSugg([]), 120));

  $('notime').addEventListener('change', e => { $('tob').disabled = e.target.checked; });

  const fmt = (d, tz, o) => new Intl.DateTimeFormat('en-IN', { timeZone: tz, ...o }).format(d);
  function renderPanchang(p, birth) {
    const card = (c, title, big, sub, extra, key) =>
      `<div class="ang${key ? ' key' : ''}" style="--c:var(--${c})"><small>${title}</small><b>${esc(big)}</b><span>${esc(sub)}</span><em>${esc(extra)}</em></div>`;
    $('angs').innerHTML = [
      card('jal', 'Tithi · water', p.tithi.name, `${p.tithi.paksha} paksha`, `${p.tithi.index} of 30`, 1),
      card('agni', 'Vaar · fire', p.vaar.name, p.vaar.en, 'Sunrise to sunrise', 1),
      card('vayu', 'Nakshatra · air', p.nakshatra.name, `Pada ${p.nakshatra.pada}`, `${p.nakshatra.index} of 27`, 1),
      card('aakash', 'Yoga · space', p.yoga.name, 'Sun + Moon', `${p.yoga.index} of 27`, 0),
      card('prithvi', 'Karana · earth', p.karana.name, 'Half of a tithi', '', 0)
    ].join('');
    const when = fmt(p.utc, birth.tz, { day: 'numeric', month: 'short', year: 'numeric' }) + (birth.noTime ? ' (time assumed 12:00)' : ', ' + birth.time);
    $('meta').textContent = `${when} · ${birth.label}`;
    let note = '';
    if (p.sunrise) {
      const sr = fmt(p.sunrise, birth.tz, { hour: '2-digit', minute: '2-digit', hour12: false });
      note = p.beforeSunrise
        ? `You were born before that day's sunrise (${sr}). In the Panchang the day changes at sunrise, so your Vaar is ${p.vaar.name} (${p.vaar.en}), not the calendar day.`
        : `Sunrise that day was at ${sr} and you were born after it, so your Vaar is the same as the calendar day.`;
    }
    if (birth.noTime) note += ' Without an exact time the Tithi and Nakshatra may differ, since each changes about once a day.';
    $('note').textContent = note;
    $('out').classList.add('show');
  }

  async function findMatches(p) {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return null;
    const r = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/match_panchang_v2`, {
      method: 'POST',
      headers: { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_tithi: p.tithi.index, p_vaar: p.vaar.index, p_nakshatra: p.nakshatra.index, p_yoga: p.yoga.index, p_karana: p.karana.index })
    });
    if (!r.ok) throw new Error('db ' + r.status);
    return r.json();
  }

  const wikiCache = new Map();
  async function wiki(title) {
    if (wikiCache.has(title)) return wikiCache.get(title);
    const pr = fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}?redirect=true`)
      .then(r => r.ok ? r.json() : null).catch(() => null);
    wikiCache.set(title, pr); return pr;
  }
  const firstSentences = (t, n = 3) => (t.match(/[^.!?]+[.!?]+(\s|$)/g) || [t]).slice(0, n).join('').trim();
  const nice = n => { const s = String(n || '').trim(); const m = /^([^,]+),\s*([^,]+)$/.exec(s); return m ? `${m[2]} ${m[1]}` : s; };
  const dbSummary = m => m.summary || '';
  const dbLink = m => m.wiki_url || '';

  /* Match badge for the closest-matches list: 100% = all five angas, 80% = four */
  const badge = m => {
    if (m.match_pct >= 100) return '<span class="pct p100">100% match <i>· same Yoga and Karana too</i></span>';
    return `<span class="pct p80">80% match <i>· same ${m.yoga_match ? 'Yoga' : 'Karana'} too</i></span>`;
  };

  let all = [], shown = 0;
  function personCard(m, id, withBadge) {
    const year = m.birth_year || '';
    return `<article class="p" id="${id}"><div class="ph">${esc((nice(m.name) || '?')[0])}</div><div>
      ${withBadge ? badge(m) : ''}<h3>${esc(nice(m.name))}</h3><p class="when">${esc([year && 'Born ' + year, (m.place || '').replace(/,\s*$/, '')].filter(Boolean).join(' · '))}</p>
      <p class="sum wait">Loading summary…</p>
      <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(nice(m.name).replace(/ /g, '_'))}" target="_blank" rel="noopener">Read on Wikipedia →</a></div></article>`;
  }
  async function fillWiki(m, id) {
    const el = $(id); if (!el) return;
    const sum = el.querySelector('.sum'), a = el.querySelector('a');
    if (dbLink(m)) a.href = dbLink(m);
    const setImg = src => { const img = document.createElement('img'); img.className = 'ph'; img.alt = ''; img.loading = 'lazy'; img.src = src; img.onerror = () => img.remove(); const ph = el.querySelector('.ph'); if (ph) ph.replaceWith(img); };
    if (m.image_url && /^https:\/\//.test(m.image_url)) setImg(m.image_url);
    if (dbSummary(m)) { sum.textContent = firstSentences(dbSummary(m)); sum.classList.remove('wait'); if (dbLink(m)) return; }
    const s = await wiki((dbLink(m) ? decodeURIComponent(dbLink(m).split('/wiki/')[1] || '') : '') || nice(m.name));
    if (dbSummary(m)) { if (s && s.content_urls && s.content_urls.desktop) a.href = s.content_urls.desktop.page; return; }
    if (s && s.extract && s.type !== 'disambiguation') {
      sum.textContent = firstSentences(s.extract); sum.classList.remove('wait');
      if (s.content_urls && s.content_urls.desktop) a.href = s.content_urls.desktop.page;
      if (!m.image_url && s.thumbnail && s.thumbnail.source) setImg(s.thumbnail.source);
    } else {
      sum.textContent = 'No Wikipedia summary found for this name.';
      a.href = 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(nice(m.name));
      a.textContent = 'Search on Wikipedia →';
    }
  }
  function showMore() {
    const next = all.slice(shown, shown + (cfg.pageSize || 12));
    $('people').insertAdjacentHTML('beforeend', next.map((m, k) => personCard(m, 'p' + (shown + k), false)).join(''));
    next.forEach((m, k) => fillWiki(m, 'p' + (shown + k)));
    shown += next.length;
    $('more').hidden = shown >= all.length;
  }
  $('more').addEventListener('click', showMore);

  /* Closest matches: people from the list above who also share the Yoga and/or Karana, 100% first then 80% */
  let close = [], closeShown = 0;
  function showMoreClose() {
    const next = close.slice(closeShown, closeShown + (cfg.pageSize || 12));
    $('close').insertAdjacentHTML('beforeend', next.map((m, k) => personCard(m, 'c' + (closeShown + k), true)).join(''));
    next.forEach((m, k) => fillWiki(m, 'c' + (closeShown + k)));
    closeShown += next.length;
    $('moreClose').hidden = closeShown >= close.length;
  }
  $('moreClose').addEventListener('click', showMoreClose);
  function renderClose(list) {
    close = list.filter(m => m.match_pct >= 80).sort((a, b) => b.match_pct - a.match_pct);
    closeShown = 0; $('close').innerHTML = ''; $('moreClose').hidden = true;
    const full = close.filter(m => m.match_pct >= 100).length, four = close.length - full;
    $('closeH').textContent = close.length
      ? `Closest matches · ${full} at 100%, ${four} at 80%`
      : 'Closest matches';
    if (!close.length) $('close').innerHTML = '<div class="empty">No one above also shares your Yoga or Karana yet.</div>';
    else showMoreClose();
    $('closeWrap').hidden = false;
  }

  function renderMatches(list) {
    $('res').classList.add('show');
    $('closeWrap').hidden = true;
    $('people').innerHTML = ''; all = list || []; shown = 0; $('more').hidden = true;
    if (list === null) {
      $('people').innerHTML = '<div class="empty">Our verified chart database is being connected. Once it is live, everyone born on your Tithi, Vaar and Nakshatra will appear here.</div>';
      return;
    }
    $('resH').textContent = list.length ? `${list.length} ${list.length === 1 ? 'person was' : 'people were'} born on your Panchang` : 'No exact match yet';
    if (!list.length) { $('people').innerHTML = '<div class="empty">No one in our verified charts shares all three of your Tithi, Vaar and Nakshatra yet. The database keeps growing, so check back later.</div>'; return; }
    showMore();
    renderClose(list);
  }

  $('f').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('err'); err.textContent = '';
    const date = $('dob').value, noTime = $('notime').checked, time = noTime ? '12:00' : $('tob').value;
    if (!date) { err.textContent = 'Please enter your date of birth.'; return; }
    if (!time) { err.textContent = 'Please enter your time of birth, or tick "I don\'t know the exact time".'; return; }
    if (!place) { err.textContent = 'Type your city and pick it from the list.'; pob.focus(); return; }
    if (!window.Astronomy) { err.textContent = 'The calculation library did not load. Please refresh the page.'; return; }
    const go = $('go'); go.disabled = true; go.textContent = 'Calculating…';
    try {
      const birth = { date, time, noTime, ...place };
      const p = Panchang.compute(birth);
      renderPanchang(p, birth);
      $('out').scrollIntoView({ behavior: 'smooth', block: 'start' });
      let list;
      try { list = await findMatches(p); } catch (x) { list = undefined; }
      if (list === undefined) { $('res').classList.add('show'); $('closeWrap').hidden = true; $('more').hidden = true; $('people').innerHTML = '<div class="empty">Could not reach the database. Please try again in a moment.</div>'; }
      else renderMatches(list);
    } catch (x) {
      err.textContent = 'Something went wrong. Check the date and time and try again.';
      console.error(x);
    } finally { go.disabled = false; go.textContent = 'Find my Panchang matches'; }
  });
}
