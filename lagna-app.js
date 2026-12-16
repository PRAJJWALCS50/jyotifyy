{
  const cfg = window.JYOTIFYY_CONFIG || {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mod = (x, m) => ((x % m) + m) % m;
  const ord = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  const LORDS = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
  const lordOf = c => { const p = c.planets.find(x => x.name === LORDS[c.lagna.index]); return { name: p.name, house: p.house, sign: p.sign }; };

  /* Sky art: 12 sign ticks on an arc over the horizon, twinkling stars */
  $('zod').innerHTML = Array.from({ length: 12 }, (_, i) => {
    const a = Math.PI + (i / 12) * 2 * Math.PI, x = 260 + 220 * Math.cos(a), y = 330 + 220 * Math.sin(a);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === 0 ? 7 : 4}" fill="${i === 0 ? '#f0aa46' : '#f4efe4'}" opacity="${i === 0 ? 1 : .7}"/>`;
  }).join('');
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  $('stars').innerHTML = Array.from({ length: 40 }, () => {
    const x = rnd() * 520, y = rnd() * 300, r = .6 + rnd() * 1.6;
    return `<circle class="twk" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#fff" style="animation-delay:${(rnd() * 3).toFixed(1)}s"/>`;
  }).join('');

  /* Place autocomplete (Open-Meteo geocoding) */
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

  /* Your Lagna */
  const fmt = (d, tz, o) => new Intl.DateTimeFormat('en-IN', { timeZone: tz, ...o }).format(d);
  const dms = x => `${Math.floor(x)}° ${String(Math.floor((x % 1) * 60)).padStart(2, '0')}′`;
  function renderLagna(c, birth, utc) {
    const L = c.lagna;
    const byName = Object.fromEntries(c.planets.map(p => [p.name, p]));
    const inChips = c.inLagna.length
      ? c.inLagna.map(n => `<span class="chip" style="--c:var(--agni)">${esc(n)} <i>${dms(byName[n].lon % 30)}</i></span>`).join('')
      : '<span class="chip none">No planet in the Lagna</span>';
    const aspChips = c.aspecting.length
      ? c.aspecting.map(n => `<span class="chip" style="--c:var(--vayu)">${esc(n)} <i>${ord(mod(L.index - byName[n].signIndex, 12) + 1)} aspect from ${esc(byName[n].sign)}</i></span>`).join('')
      : '<span class="chip none">No planet aspects the Lagna</span>';
    $('angs').innerHTML = `
      <div class="ang" style="--c:var(--gold)"><small>Lagna · rising sign</small><b>${esc(L.rashi)}</b><span>${esc(L.sign)} · ${dms(L.degree)}</span><em>Lagnesh ${esc(lordOf(c).name)} in the ${ord(lordOf(c).house)} house (${esc(lordOf(c).sign)})</em></div>
      <div class="ang" style="--c:var(--agni)"><small>Planets in the Lagna</small><div class="chips">${inChips}</div></div>
      <div class="ang" style="--c:var(--vayu)"><small>Planets aspecting the Lagna</small><div class="chips">${aspChips}</div></div>`;
    $('meta').textContent = `${fmt(utc, birth.tz, { day: 'numeric', month: 'short', year: 'numeric' })}, ${birth.time} · ${birth.label}`;
    let note = 'Sidereal zodiac (Lahiri ayanamsa), whole-sign houses. Every planet aspects the 7th sign from itself; Mars also the 4th and 8th, Jupiter, Rahu and Ketu the 5th and 9th, and Saturn the 3rd and 10th. Lagnesh is the lord of your Lagna sign; matches also compare the house it sits in.';
    if (L.degree < 1 || L.degree > 29) note = `Your Lagna is at ${dms(L.degree)}, right at the edge of ${L.sign}, so a birth time off by a few minutes could put it in the ${L.degree < 1 ? 'previous' : 'next'} sign. ` + note;
    $('note').textContent = note;
    $('out').classList.add('show');
  }

  /* Matches */
  async function findMatches(c) {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return null;
    const byName = Object.fromEntries(c.planets.map(p => [p.name, p]));
    const aspFrom = c.aspecting.map(n => `${n}:${byName[n].house}`);
    const r = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/match_lagna_v4`, {
      method: 'POST',
      headers: { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_lagna: c.lagna.index, p_in: c.inLagna, p_asp_from: aspFrom, p_lord_house: lordOf(c).house, p_deg: c.lagna.degree })
    });
    if (!r.ok) throw new Error('db ' + r.status);
    return r.json();
  }

  const wikiCache = new Map();
  function wiki(title) {
    if (wikiCache.has(title)) return wikiCache.get(title);
    const pr = fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}?redirect=true`)
      .then(r => r.ok ? r.json() : null).catch(() => null);
    wikiCache.set(title, pr); return pr;
  }
  const firstSentences = (t, n = 3) => (t.match(/[^.!?]+[.!?]+(\s|$)/g) || [t]).slice(0, n).join('').trim();
  const nice = n => { const s = String(n || '').trim(); const m = /^([^,]+),\s*([^,]+)$/.exec(s); return m ? `${m[2]} ${m[1]}` : s; };
  /* 'Saturn:11' -> 'Saturn from Aquarius' (house counted from the lagna sign) */
  let curLagna = 0;
  const fromSign = x => { const [p, h] = x.split(':'); return `${p} from ${Lagna.SIGNS[(curLagna + +h - 1) % 12]}`; };
  const pattern = m => `In Lagna: ${m.in_lagna && m.in_lagna.length ? m.in_lagna.join(', ') : 'none'} · Aspected by: ${m.asp_from && m.asp_from.length ? m.asp_from.map(fromSign).join(', ') : 'none'}${m.lord_house ? ` · Lagnesh ${LORDS[curLagna]} in ${ord(m.lord_house)}` : ''}`;

  let uid = 0;
  const badge = m => m.exact
    ? `<span class="pct p100">${m.match_pct}% match <i>· exact Lagna pattern</i></span>`
    : `<span class="pct">${m.match_pct}% match <i>· closest pattern</i></span>`;
  function personCard(m, id, showPattern) {
    return `<article class="p" id="${id}"><div class="ph">${esc((nice(m.name) || '?')[0])}</div><div>
      ${badge(m)}<h3>${esc(nice(m.name))}</h3><p class="when">${esc([m.birth_year && 'Born ' + m.birth_year, (m.place || '').replace(/,\s*$/, '')].filter(Boolean).join(' · '))}</p>
      ${showPattern ? `<p class="pat">${esc(pattern(m))}</p>` : ''}
      <p class="sum wait">Loading summary…</p>
      <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(nice(m.name).replace(/ /g, '_'))}" target="_blank" rel="noopener">Read on Wikipedia →</a></div></article>`;
  }
  async function fillWiki(m, id) {
    const el = $(id); if (!el) return;
    const sum = el.querySelector('.sum'), a = el.querySelector('a');
    if (m.wiki_url) a.href = m.wiki_url;
    const setImg = src => { const img = document.createElement('img'); img.className = 'ph'; img.alt = ''; img.loading = 'lazy'; img.src = src; img.onerror = () => img.remove(); const ph = el.querySelector('.ph'); if (ph) ph.replaceWith(img); };
    if (m.image_url && /^https:\/\//.test(m.image_url)) setImg(m.image_url);
    if (m.summary) { sum.textContent = firstSentences(m.summary); sum.classList.remove('wait'); if (m.wiki_url) return; }
    const s = await wiki((m.wiki_url ? decodeURIComponent(m.wiki_url.split('/wiki/')[1] || '') : '') || nice(m.name));
    if (m.summary) { if (s && s.content_urls && s.content_urls.desktop) a.href = s.content_urls.desktop.page; return; }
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

  function renderMatches(rows, c) {
    $('res').classList.add('show');
    curLagna = c.lagna.index;
    const byName = Object.fromEntries(c.planets.map(p => [p.name, p]));
    $('resP').textContent = `${c.lagna.rashi} Lagna · in it: ${c.inLagna.join(', ') || 'no planet'} · aspected by: ${c.aspecting.map(n => `${n} from ${byName[n].sign}`).join(', ') || 'no planet'} · Lagnesh ${lordOf(c).name} in ${ord(lordOf(c).house)}`;
    if (rows === null) { $('people').innerHTML = '<div class="empty">Our verified chart database is being connected.</div>'; return; }
    if (!rows.length) { $('resH').textContent = 'No match yet'; $('people').innerHTML = '<div class="empty">No one in our verified charts has your Lagna sign yet.</div>'; return; }
    const exact = rows.filter(r => r.exact).length;
    $('resH').textContent = exact ? `Your top ${rows.length} Lagna Twins` : `No exact twin yet · your ${rows.length} closest matches`;
    const ids = rows.map(() => 'p' + (uid++));
    $('people').innerHTML = rows.map((m, k) => personCard(m, ids[k], true)).join('');
    rows.forEach((m, k) => fillWiki(m, ids[k]));
  }

  $('f').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('err'); err.textContent = '';
    const date = $('dob').value, time = $('tob').value;
    if (!date) { err.textContent = 'Please enter your date of birth.'; return; }
    if (!time) { err.textContent = 'Please enter your time of birth. The Lagna changes about every two hours, so it cannot be found without one.'; return; }
    if (!place) { err.textContent = 'Type your city and pick it from the list.'; pob.focus(); return; }
    if (!window.Astronomy || !window.Lagna || !window.Panchang) { err.textContent = 'The calculation library did not load. Please refresh the page.'; return; }
    const go = $('go'); go.disabled = true; go.textContent = 'Calculating…';
    try {
      const birth = { date, time, ...place };
      const [y, m, d] = date.split('-').map(Number), [hh, mm] = time.split(':').map(Number);
      const utc = Panchang.zonedToUtc(y, m, d, hh, mm, birth.tz);
      const c = Lagna.compute(utc, birth.lat, birth.lon);
      renderLagna(c, birth, utc);
      $('out').scrollIntoView({ behavior: 'smooth', block: 'start' });
      let rows;
      try { rows = await findMatches(c); } catch (x) { rows = undefined; }
      if (rows === undefined) { $('res').classList.add('show'); $('people').innerHTML = '<div class="empty">Could not reach the database. Please try again in a moment.</div>'; }
      else renderMatches(rows, c);
    } catch (x) {
      err.textContent = 'Something went wrong. Check the date and time and try again.';
      console.error(x);
    } finally { go.disabled = false; go.textContent = 'Find my Lagna matches'; }
  });
}
