// PSLE Guide (gosgapps.com/psle): AL picker and shared score, schools-for-this-score finder, school list, school page,
// six-choice shortlist and key-date status. Everything stays in this browser (localStorage + the URL).
// Fetched: only our own files (data/schools.json, data/postal.json). The postal code is looked up on the device, never sent.
(() => {
  const B = document.documentElement.dataset.base || '';
  const zh = (document.documentElement.dataset.lang || 'en') === 'zh';
  const PRE = B + (zh ? '/zh' : '');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const json = sel => { try { return JSON.parse($(sel).textContent); } catch { return null; } };
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pg:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('pg:' + k, JSON.stringify(v)); } catch {} },
  };
  let data = null;
  const load = () => data || (data = fetch(B + '/data/schools.json').then(r => r.json()).catch(() => ({ schools: [] })));
  // Analytics: low-cardinality events only. Never send postal codes, exact scores, emails or feedback text.
  const ga = (name, params = {}) => { try { if (window.gtag) window.gtag('event', name, params); } catch {} };
  window.pgGa = ga;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ----- scoring (MOE AL bands) -----
  const AL = m => m >= 90 ? 1 : m >= 85 ? 2 : m >= 80 ? 3 : m >= 75 ? 4 : m >= 65 ? 5 : m >= 45 ? 6 : m >= 20 ? 7 : 8;
  const FAL = m => m >= 75 ? 6 : m >= 30 ? 7 : 8;
  const groupFor = s => s <= 20 ? ['g3'] : s <= 22 ? ['g3', 'g2'] : s <= 24 ? ['g2'] : s === 25 ? ['g2', 'g1'] : s <= 30 ? ['g1'] : [];
  const GN = { g3: 'PG3', g2: 'PG2', g1: 'PG1', ip: 'IP' };
  // Higher Mother Tongue tie-breaker on a cut-off such as "6(M)": at the same score D goes before M, then P, then none.
  const hRank = g => ({ D: 0, M: 1, P: 2 }[g] ?? 3);
  const copRank = c => { const m = c && /\((D|M|P)\)\*?$/.exec(c.r || ''); return m ? hRank(m[1]) : 3; };
  // The score meets a cut-off when it is better (lower), or equal with a Higher MT grade at least as good as the last student's.
  const meetsCop = (score, c) => !!(score && c && c.l != null && (c.l > score || (c.l === score && hRank(als.hmt && als.hmt.g) <= copRank(c))));
  // Which cut-off to show for a school: the IP one when the score meets it (or the school has no O-level track), else the posting group's.
  const mainKey = (score, s) => {
    const g = score ? (groupFor(score)[0] || 'g3') : 'g3';
    const base = s.c[g] ? g : s.c.g3 ? 'g3' : null;
    if (s.c.ip && (!base || meetsCop(score, s.c.ip))) return 'ip';
    return base;
  };
  const copText = (score, s) => { const k = mainKey(score, s); return k ? `${GN[k]} ${s.c[k].r}` : (s.c.ip ? `IP ${s.c.ip.r}` : '–'); };
  const km = (a, b) => { const R = 6371, d = x => x * Math.PI / 180; const h = Math.sin(d(b[0] - a[0]) / 2) ** 2 + Math.cos(d(a[0])) * Math.cos(d(b[0])) * Math.sin(d(b[1] - a[1]) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };

  // ----- shared state: ALs (or a known total) and the score; kept in localStorage and the URL -----
  // als: { el, ma, sc, mt } each { a: 1..8, f: true if Foundation } ; mt may be { x: true } (exempt, counted as AL7)
  const params = new URLSearchParams(location.search);
  // 5th token = Higher Mother Tongue: language c/m/t + grade D/M/P (e.g. cD); 'N' = not taken. It never changes the score.
  const parseAls = str => { const ks = ['el', 'ma', 'sc', 'mt'], out = {}; (str || '').split(',').forEach((t, i) => { if (i === 4) { const m = /^([cmt]?)([DMPN])$/.exec(t); if (m) out.hmt = { l: m[1] || 'c', g: m[2] }; return; } if (!ks[i]) return; if (t === 'x' && i === 3) out.mt = { x: true }; else { const m = /^(f?)([1-8])$/.exec(t); if (m) out[ks[i]] = { a: +m[2], f: !!m[1] }; } }); return out; };
  const alsStr = a => ['el', 'ma', 'sc', 'mt'].map(k => !a[k] ? '' : a[k].x ? 'x' : (a[k].f ? 'f' : '') + a[k].a).join(',') + (a.hmt ? ',' + a.hmt.l + a.hmt.g : '');
  let als = params.get('al') ? parseAls(params.get('al')) : store.get('als', {});
  const alsTotal = a => ['el', 'ma', 'sc', 'mt'].every(k => a[k]) ? ['el', 'ma', 'sc', 'mt'].reduce((t, k) => t + (a[k].x ? 7 : a[k].a), 0) : null;
  // A total can carry the Higher Mother Tongue grade as a suffix: "6D", "12m" (D/M/P). The number alone is the score.
  const parseScore = t => { const m = /^\s*(\d{1,2})\s*([dmp])?\s*$/i.exec(String(t || '')); return m ? { n: +m[1], g: m[2] ? m[2].toUpperCase() : null } : null; };
  const sParam = parseScore(params.get('s') || params.get('score'));
  if (sParam && sParam.g && !params.get('al')) { als = { ...als, hmt: { l: (als.hmt && als.hmt.l) || 'c', g: sParam.g } }; store.set('als', als); }
  let score = alsTotal(als) || (sParam && sParam.n) || +store.get('score', 0) || null;
  const sfx = () => als.hmt && /[DMP]/.test(als.hmt.g) ? als.hmt.g : '';
  const scoreStr = () => score ? score + sfx() : '';
  if (params.get('al')) store.set('als', als);
  if (score) store.set('score', score);
  const scoreListeners = [];
  // The score never stays in the address bar: GA4 records history changes as page views with the full URL.
  // A shared ?s= / ?al= link is read once, then removed; the score lives in localStorage. Share buttons add it back on purpose.
  const syncUrl = () => {
    if (!/[?&](al|s|score)=/.test(location.search)) return;
    const url = new URL(location.href);
    ['al', 's', 'score'].forEach(k => url.searchParams.delete(k));
    history.replaceState(null, '', url);
  };
  syncUrl();
  let scoreT = null;
  const setScore = (v, from) => {
    score = v >= 4 && v <= 32 ? v : null;
    clearTimeout(scoreT);
    if (score) scoreT = setTimeout(() => ga('score_set', { method: (picker && picker.dataset.mode) || 'total', hmtl: (als.hmt && /[DMP]/.test(als.hmt.g)) ? als.hmt.g : 'none' }), 1500);
    store.set('score', score || 0);
    $$('[data-score]').forEach(i => { if (i !== from) i.value = scoreStr(); });
    syncUrl();
    scoreListeners.forEach(f => f());
  };
  const setAls = a => { als = a; store.set('als', als); const t = alsTotal(als); paintPicker(); if (t) setScore(t); else { syncUrl(); scoreListeners.forEach(f => f()); } };
  $$('[data-score]').forEach(i => { i.value = scoreStr(); i.addEventListener('input', () => { const p = parseScore(i.value); if (!p) return; als = { hmt: p.g ? { l: (als.hmt && als.hmt.l) || 'c', g: p.g } : (als.hmt && als.hmt.g === 'N' ? als.hmt : undefined) }; store.set('als', als); setScore(p.n, i); paintPicker(); }); });

  // ----- score sheet (pages without their own picker) -----
  const sheet = $('[data-scoresheet]');
  if (sheet) {
    document.addEventListener('click', e => { if (e.target.closest('[data-sbedit]')) { e.preventDefault(); sheet.showModal ? sheet.showModal() : sheet.setAttribute('open', ''); } if (e.target.closest('[data-sheetclose]')) sheet.close ? sheet.close() : sheet.removeAttribute('open'); });
  }

  // ----- sticky score bar -----
  const sbar = $('[data-scorebar]');
  const paintBar = () => { if (!sbar) return; sbar.hidden = !score; if (score) { $('[data-sbv]', sbar).textContent = scoreStr(); const g = groupFor(score); $('[data-sbg]', sbar).textContent = g.map(x => GN[x]).join(' / '); } };
  scoreListeners.push(paintBar);

  // ----- AL picker -----
  const PT = json('[data-pickertext]') || {};
  const picker = $('[data-picker]');
  function paintPicker() {
    if (!picker) return;
    $$('.prow', picker).forEach(row => {
      const k = row.dataset.k, v = als[k];
      $$('[data-al]', row).forEach(b => b.setAttribute('aria-pressed', !!v && !v.f && !v.x && v.a === +b.dataset.al));
      $$('[data-fal]', row).forEach(b => b.setAttribute('aria-pressed', !!v && v.f && v.a === +b.dataset.fal));
      const ex = $('[data-exempt]', row); if (ex) ex.setAttribute('aria-pressed', !!(v && v.x));
      $('[data-pv]', row).textContent = !v ? '' : v.x ? PT.exempt : `AL${v.a}${v.f ? ' (' + PT.fdn + ')' : ''}`;
      if (v && v.f) $('[data-fdntoggle]', picker).checked = true;
    });
    picker.classList.toggle('show-fdn', $('[data-fdntoggle]', picker).checked);
    const t = alsTotal(als);
    const tv = $('[data-totalv]', picker), tg = $('[data-totalg]', picker);
    const shown = t || (picker.dataset.mode === 'total' ? score : null);
    tv.textContent = shown ? shown + sfx() : '–';
    $$('[data-score]').forEach(i => { if (document.activeElement !== i) i.value = scoreStr(); });
    if (!shown) tg.textContent = PT.pick4;
    else {
      let gs = groupFor(shown);
      if (t && gs.includes('g1') && ((als.el && als.el.a > 7) || (als.ma && als.ma.a > 7))) gs = gs.filter(g => g !== 'g1');
      tg.textContent = gs.length ? gs.map(g => PT.group[g]).join(PT.or) + (gs.length > 1 ? ' · ' + PT.choose : '') : PT.noG1;
    }
    picker.classList.toggle('done', !!shown);
    const en = $('[data-exemptnote]'); if (en) en.hidden = !(als.mt && als.mt.x);
    $$('[data-hl]', picker).forEach(b => b.setAttribute('aria-pressed', !!als.hmt && als.hmt.l === b.dataset.hl));
    $$('[data-hg]', picker).forEach(b => b.setAttribute('aria-pressed', !!als.hmt && als.hmt.g === b.dataset.hg));
    const fx = $('[data-effects]', picker);
    if (fx) {
      const out = [], mt = als.mt, h = als.hmt;
      if (mt && !mt.x && !mt.f && mt.a <= 2) out.push(PT.hmtYes.replace('{why}', 'MT AL' + mt.a));
      else if (h && (h.g === 'D' || h.g === 'M')) out.push(PT.hmtYes.replace('{why}', PT.hmtLang[h.l] + ' ' + PT.hmtGrade[h.g]));
      else if (mt || h) out.push(PT.hmtNo);
      if (h && h.l === 'c' && h.g !== 'N' && shown) out.push(shown <= 14 ? PT.sapYes : PT.sapNo);
      else if (shown && shown <= 14) out.push(PT.sapNone);
      fx.innerHTML = out.map(t => `<li>${esc(t)}</li>`).join('');
    }
    const go = $('[data-goschools]'); if (go) go.href = `${PRE}/${t ? '?al=' + alsStr(als) : shown ? '?s=' + scoreStr() : ''}`;
  }
  if (picker) {
    const setMode = m => {
      picker.dataset.mode = m; store.set('pmode', m);
      $$('[data-pmode]', picker).forEach(b => b.setAttribute('aria-pressed', b.dataset.pmode === m));
      $('.prows', picker).hidden = m === 'total'; $('.totalin', picker).hidden = m !== 'total';
      paintPicker();
    };
    picker.addEventListener('click', e => {
      const row = e.target.closest('.prow'), b = e.target.closest('button');
      if (e.target.closest('[data-pmode]')) return setMode(e.target.closest('[data-pmode]').dataset.pmode);
      const st = e.target.closest('[data-step]'); if (st) { const v = Math.max(4, Math.min(30, (score || 12) + +st.dataset.step)); if (alsTotal(als)) { als = { hmt: als.hmt }; store.set('als', als); } setScore(v); paintPicker(); return; }
      if (b && (b.dataset.hl || b.dataset.hg)) { const h = { l: 'c', g: 'N', ...(als.hmt || {}) }; if (b.dataset.hl) h.l = b.dataset.hl; else h.g = h.g === b.dataset.hg ? 'N' : b.dataset.hg; return setAls({ ...als, hmt: h }); }
      if (!row || !b) return;
      const k = row.dataset.k, cur = als[k];
      let v = null;
      if (b.dataset.al) v = { a: +b.dataset.al, f: false };
      else if (b.dataset.fal) v = { a: +b.dataset.fal, f: true };
      else if (b.hasAttribute('data-exempt')) v = { x: true };
      const same = cur && v && cur.a === v.a && !!cur.f === !!v.f && !!cur.x === !!v.x;
      setAls({ ...als, [k]: same ? undefined : v });
      $('[data-mark]', row).value = '';
    });
    $$('[data-mark]', picker).forEach(inp => inp.addEventListener('input', () => {
      const row = inp.closest('.prow'), k = row.dataset.k;
      if (inp.value === '') return setAls({ ...als, [k]: undefined });
      const m = Math.max(0, Math.min(100, +inp.value)), f = !!(als[k] && als[k].f && picker.classList.contains('show-fdn'));
      setAls({ ...als, [k]: { a: f ? FAL(m) : AL(m), f } });
    }));
    $('[data-fdntoggle]', picker).addEventListener('change', paintPicker);
    setMode(params.get('al') ? 'al' : sParam ? 'total' : store.get('pmode', alsTotal(als) ? 'al' : 'total'));
  }

  // ----- home location: postal code (bundled table) or GPS -----
  const HT = json('[data-hometext]') || { hints: {} };
  let home = store.get('home', null);
  const homeListeners = [];
  let postalP = null;
  const loadPostal = () => postalP || (postalP = fetch(B + '/data/postal.json').then(r => r.json()).then(j => j.t).catch(() => { postalP = null; return null; }));
  const geocode = async code => { const t = await loadPostal(); if (!t) return null; for (const n of [4, 3, 2]) { const v = t[code.slice(0, n)]; if (v) return [1 + v[0] / 1e5, 103 + v[1] / 1e5]; } return null; };
  const setHome = (ll, src) => { home = ll; store.set('home', home); store.set('homeSrc', src || ''); homeListeners.forEach(f => f()); };
  const homeMsg = t => $$('[data-homemsg]').forEach(e => { e.textContent = t; });
  // straight-line km -> rough journey estimate (route factor 1.3-1.4; walk 4.8 km/h; bus/MRT ~22 km/h + ~10 min waiting/walking)
  const hint = d => {
    const H = HT.hints, walk = Math.round(d * 1.3 / 4.8 * 60);
    if (d <= 1.2) return H.walk.replace('{m}', Math.max(3, walk));
    if (d <= 2.5) return H.walkBus.replace('{m}', walk);
    const a = Math.round((10 + d * 1.4 / 22 * 60) / 5) * 5;
    return (d <= 8 ? H.bus : H.far).replace('{a}', a).replace('{b}', a + 10);
  };
  $$('[data-homeform]').forEach(form => {
    const inp = $('[data-postal]', form), src = store.get('homeSrc', '');
    if (/^\d{6}$/.test(src)) inp.value = src;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const v = inp.value.replace(/\D/g, '');
      if (!/^\d{6}$/.test(v)) return homeMsg(HT.bad);
      const ll = await geocode(v);
      if (!ll) return homeMsg(HT.unknown);
      homeMsg(`${HT.set}: ${v}`); setHome(ll, v); ga('distance_set', { source: 'sector' });
    });
    $('[data-useloc]', form)?.addEventListener('click', () => {
      if (!navigator.geolocation) return homeMsg(HT.locFail);
      navigator.geolocation.getCurrentPosition(p => { homeMsg(HT.set); inp.value = ''; setHome([p.coords.latitude, p.coords.longitude], 'gps'); ga('distance_set', { source: 'geo' }); }, () => homeMsg(HT.locFail), { timeout: 8000, maximumAge: 600000 });
    });
  });

  // ----- shortlist stars -----
  let picks = store.get('picks', []);
  if (params.get('list')) { picks = params.get('list').split(',').filter(Boolean).slice(0, 6); store.set('picks', picks); }
  const pickListeners = [];
  const savePicks = () => { store.set('picks', picks); paintPicks(); pickListeners.forEach(f => f()); };
  const togglePick = id => { picks = picks.includes(id) ? picks.filter(x => x !== id) : picks.length >= 6 ? picks : [...picks, id]; savePicks(); };
  function paintPicks() {
    $$('[data-slcount]').forEach(e => { e.textContent = picks.length; e.toggleAttribute('data-zero', !picks.length); });
    $$('[data-star]').forEach(b => {
      const on = picks.includes(b.dataset.star);
      b.setAttribute('aria-pressed', on);
      if (b.classList.contains('wide')) b.textContent = (on ? '★ ' : '☆ ') + (on ? b.dataset.added : b.dataset.add);
      else b.firstElementChild.textContent = on ? '★' : '☆';
      const tr = b.closest('tr'); if (tr) tr.classList.toggle('picked', on);
    });
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-star]'); if (b) { e.preventDefault(); togglePick(b.dataset.star); } });
  paintPicks();
  paintPicker();
  paintBar();

  // ----- gap between a school's cut-off and the score: a plain number, no judgement -----
  const gapOf = s => { const k = mainKey(score, s); return score && k && s.c[k].l != null ? s.c[k].l - score : null; };
  const meets = s => { const k = mainKey(score, s); return !!k && meetsCop(score, s.c[k]); };
  const gapText = (G, d) => d == null ? '' : d === 0 ? G.same : (d > 0 ? G.up : G.down).replace('{d}', Math.abs(d));
  const hasAff = s => !!(s.c.a3 || s.c.a2 || s.c.a1);

  // ----- finder: every school by cut-off, a line where the score falls -----
  const fbox = $('[data-finder]');
  if (fbox) load().then(d => {
    const TX = json('[data-findertext]');
    const list = $('[data-flist]', fbox), sum = $('[data-fsummary]', fbox), more = $('[data-fmore]', fbox);
    let all = false, sortBy = new URLSearchParams(location.search).get('sort') || store.get('fsort', 'cop');
    const copL = s => { const k = mainKey(score, s); return k && s.c[k].l != null ? s.c[k].l : 99; };
    // last-admitted score in the two years before (from the 5-year history)
    const ys = d.years || [];
    const prevText = s => {
      const k = mainKey(score, s); const h = k && s.h && s.h[k]; if (!h) return '';
      const out = [];
      const n = h.length, a = h[n - 1], b = h[n - 2];
      if (a != null && b != null) { const dd = a - b; out.push((dd > 0 ? TX.chg.up : dd < 0 ? TX.chg.down : TX.chg.same).replace('{d}', Math.abs(dd)).replace('{y}', ys[n - 2])); }
      if (score) { const have = h.filter(v => v != null); out.push(TX.met.replace('{n}', have.filter(v => v >= score).length).replace('{t}', have.length)); }
      return out.length ? `<div class="diff">${esc(out.join(' · '))}</div>` : '';
    };
    const render = () => {
      $$('[data-fsort]', fbox).forEach(b => b.setAttribute('aria-pressed', b.dataset.fsort === sortBy));
      if (!score && !home) { list.innerHTML = ''; more.hidden = true; sum.textContent = TX.needScore; return; }
      const rows = d.schools.map(s => ({ s, d: home && s.la ? km(home, [s.la, s.lo]) : null }));
      const sfxO = s => { const k = mainKey(score, s); const m = k && /\((D|M|P)\)\*?$/.exec(s.c[k].r); return m ? { D: 0, M: 1, P: 2 }[m[1]] : 3; };
      const by = sortBy === 'dist' && home ? (a, b) => (a.d ?? 1e9) - (b.d ?? 1e9) : sortBy === 'name' ? (a, b) => a.s.n.localeCompare(b.s.n) : (a, b) => copL(a.s) - copL(b.s) || sfxO(a.s) - sfxO(b.s) || a.s.n.localeCompare(b.s.n);
      rows.sort(by);
      const cut = sortBy === 'cop' && score ? (i => i < 0 ? rows.length : i)(rows.findIndex(r => meets(r.s))) : -1;
      if (score) { const g = rows.filter(r => gapOf(r.s) != null).map(r => ({ d: gapOf(r.s), ok: meets(r.s) })); sum.textContent = TX.sumLine.replace('{s}', scoreStr()).replace('{a}', g.filter(v => v.d > 0).length).replace('{b}', g.filter(v => v.d === 0 && v.ok).length).replace('{c}', g.filter(v => !v.ok).length) + (sortBy === 'cop' ? ' ' + TX.summary.replace('{n}', rows.length) : ''); } else sum.textContent = TX.byDist;
      const LIMIT = 24;
      let from = 0, to = rows.length;
      if (!all) { if (cut >= 0) { from = Math.max(0, cut - LIMIT / 2); to = Math.min(rows.length, from + LIMIT); } else to = Math.min(rows.length, LIMIT); }
      const line = `<li class="yourline" aria-label="${esc(TX.yourLine.replace('{s}', scoreStr()))}"><span>${esc(TX.yourLine.replace('{s}', scoreStr()))}</span></li>`;
      list.innerHTML = rows.slice(from, to).map(({ s, d: dd }, i) => `${from + i === cut ? line : ''}<li>
        <div class="nm"><a href="${PRE}/schools/${s.id}/">${esc(s.n)}</a><div class="sub">${esc(s.t)}${s.sap ? ' · SAP' : ''}${s.ip ? ' · IP' : ''}${hasAff(s) ? ' · ' + esc(TX.affShort) : ''}${dd != null ? ` · <b>${dd.toFixed(1)} km</b> · ${esc(hint(dd))}` : ''}</div></div>
        <div class="cop"><b>${esc(copText(score, s))}</b><div class="diff">${esc(gapText(TX.gapT, gapOf(s)))}</div>${prevText(s)}</div>
        <div class="st"><button type="button" class="star" data-star="${s.id}" aria-pressed="false" title="${esc(TX.add)}"><span aria-hidden="true">☆</span><span class="sr">${esc(TX.add)}</span></button></div></li>`).join('') + (cut === rows.length && to === rows.length ? line : '');
      more.hidden = all || (to - from) >= rows.length;
      more.textContent = TX.showAll.replace('{n}', rows.length);
      paintPicks();
    };
    fbox.addEventListener('click', e => { const b = e.target.closest('[data-fsort]'); if (b) { sortBy = b.dataset.fsort; store.set('fsort', sortBy); const url = new URL(location.href); sortBy === 'cop' ? url.searchParams.delete('sort') : url.searchParams.set('sort', sortBy); history.replaceState(null, '', url); render(); ga('list_sort', { by: sortBy }); } });
    more.addEventListener('click', () => { all = true; render(); });
    homeListeners.push(render); scoreListeners.push(render);
    render();
  });

  // ----- school list table: one row per school and track (IP / non-IP), instant filters mirrored in the URL -----
  const tbl = $('#tbl');
  if (tbl) load().then(d => {
    const G = json('#labels'), TT = json('#tbltext');
    const body = $('tbody', tbl), F = id => $('#' + id);
    const ys = d.years || [];
    const nY = ys.length;
    // year headers: latest three, then two older in a toggle
    const yLabel = i => { const y = ys[nY - 1 - i]; return y ? `${y}${y <= 2023 ? '†' : ''}` : ''; };
    $$('th[data-y]', tbl).forEach(th => { th.textContent = yLabel(+th.dataset.y); });
    const ccaSel = F('cca'); (d.cca || []).map((n, i) => [n, i]).sort((a, b) => a[0].localeCompare(b[0])).forEach(([n, i]) => ccaSel.insertAdjacentHTML('beforeend', `<option value="${i}">${esc(n.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()))}</option>`));
    const primSel = F('prim'); Object.entries(d.prim || {}).sort((a, b) => a[1].localeCompare(b[1])).forEach(([k, v]) => primSel.insertAdjacentHTML('beforeend', `<option value="${esc(k)}">${esc(v)}</option>`));
    // rows
    const rows = [];
    d.schools.forEach(s => {
      if (s.c.ip || (s.h && s.h.ip)) rows.push({ s, ip: true });
      if (s.c.g3 || s.c.g2 || s.c.g1 || (s.h && (s.h.g3 || s.h.g2 || s.h.g1))) rows.push({ s, ip: false });
    });
    const keyOf = r => r.ip ? 'ip' : (() => { const g = score ? (groupFor(score)[0] || 'g3') : 'g3'; return r.s.h && r.s.h[g] ? g : ['g3', 'g2', 'g1'].find(k => r.s.h && r.s.h[k]) || 'g3'; })();
    const hv = (r, i) => { const h = r.s.h && r.s.h[keyOf(r)]; return h ? h[h.length - 1 - i] : null; };
    const chg = r => { const a = hv(r, 0), b = hv(r, 1); return a != null && b != null ? a - b : null; };
    const gapR = r => score && hv(r, 0) != null ? hv(r, 0) - score : null;
    const distR = r => home && r.s.la ? km(home, [r.s.la, r.s.lo]) : null;
    const rng = (c, a) => `${c ? esc(c.r) : '<span class="dash">–</span>'}${a ? `<div class="sub">${esc(TT.aff)} ${esc(a.r)}</div>` : ''}`;
    const gN = { coed: TT.coed, boys: TT.boys, girls: TT.girls };
    // state <-> URL
    const ids = ['q', 'zone', 'track', 'gender', 'chg', 'min', 'max', 'cca', 'prim'], boxes = ['sap', 'hcl', 'older'];
    let sortKey = null, sortDir = 1;
    const readUrl = () => { const p = new URLSearchParams(location.search); ids.forEach(k => { if (p.has(k)) F(k).value = p.get(k); }); boxes.forEach(k => { F(k).checked = p.get(k) === '1'; }); if (p.get('sort')) { sortKey = p.get('sort'); sortDir = p.get('dir') === '-1' ? -1 : 1; } };
    const writeUrl = () => { const url = new URL(location.href); ids.forEach(k => { const v = F(k).value.trim(); v ? url.searchParams.set(k, v) : url.searchParams.delete(k); }); boxes.forEach(k => { F(k).checked ? url.searchParams.set(k, '1') : url.searchParams.delete(k); }); if (sortKey) { url.searchParams.set('sort', sortKey); url.searchParams.set('dir', sortDir); } else { url.searchParams.delete('sort'); url.searchParams.delete('dir'); } history.replaceState(null, '', url); };
    const hclO = c => { const m = c && /\((D|M|P)\)\*?$/.exec(c.r); return m ? { D: 0, M: 1, P: 2 }[m[1]] : 3; };
    const baseKey = r => r.ip ? 'ip' : ['g3', 'g2', 'g1'].find(k => r.s.h && r.s.h[k] && r.s.h[k][r.s.h[k].length - 1] != null) || 'g3';
    const baseL = r => { const h = r.s.h && r.s.h[baseKey(r)]; return h ? h[h.length - 1] : null; };
    // competition rank by last year's cut-off (score-independent), ties share a rank
    const ranked = rows.filter(r => baseL(r) != null).map(r => ({ r, l: baseL(r), o: hclO(r.s.c[baseKey(r)]) })).sort((a, b) => a.l - b.l || a.o - b.o);
    ranked.forEach((x, i) => { x.r.rank = i > 0 && ranked[i - 1].l === x.l && ranked[i - 1].o === x.o ? ranked[i - 1].r.rank : i + 1; });
    const val = (r, k) => k === 'y0' ? (r.rank ? r.rank : 1e6) : k === 'name' ? r.s.n.toLowerCase() : k === 'dist' ? (distR(r) ?? 1e9) : k === 'gap' ? (gapR(r) ?? 1e9) : k === 'chg' ? (chg(r) ?? 1e9) : /^y\d$/.test(k) ? (hv(r, +k[1]) ?? 99) : 0;
    const render = () => {
      const q = F('q').value.trim().toLowerCase(), z = F('zone').value, tr = F('track').value, g = F('gender').value, mn = +F('min').value || 4, mx = +F('max').value || 30, cc = F('cca').value, pr = F('prim').value;
      const older = F('older').checked;
      tbl.classList.toggle('older', older); F('copH').colSpan = older ? 5 : 3;
      let list = rows.filter(r => {
        const s = r.s, v = hv(r, 0);
        if (q && !(s.n.toLowerCase().includes(q) || s.t.toLowerCase().includes(q) || (/^\d+$/.test(q) && v === +q))) return false;
        if (z && s.z !== z) return false;
        if (tr && (tr === 'ip') !== r.ip) return false;
        if (g && s.g !== g) return false;
        const cf = F('chg').value; if (cf) { const c = chg(r); if (c == null || (cf === 'strict' && !(c < 0)) || (cf === 'loose' && !(c > 0)) || (cf === 'same' && c !== 0)) return false; }
        if ((F('min').value || F('max').value) && (v == null || v < mn || v > mx)) return false;
        if (F('sap').checked && !s.sap) return false;
        if (F('hcl').checked && !s.hcl) return false;
        if (cc !== '' && !(s.k || []).includes(+cc)) return false;
        if (pr && !(s.ap || []).includes(pr)) return false;
        return true;
      });
      const sk = sortKey || 'y0';
      list.sort((a, b) => { const x = val(a, sk), y = val(b, sk); return (x > y ? 1 : x < y ? -1 : a.s.n.localeCompare(b.s.n)) * (sortKey ? sortDir : 1); });
      $$('th[data-sort]', tbl).forEach(th => th.setAttribute('aria-sort', th.dataset.sort === sk ? ((sortKey ? sortDir : 1) === 1 ? 'ascending' : 'descending') : 'none'));
      let cutAt = -1;
      if (score && sk === 'y0' && (sortKey ? sortDir : 1) === 1) cutAt = list.findIndex(r => hv(r, 0) != null && hv(r, 0) >= score);
      const yc = i => { const v = hv(r0, i); return v; };
      let r0;
      body.innerHTML = list.map((r, idx) => {
        r0 = r; const s = r.s, c = chg(r), gp = gapR(r), dd = distR(r);
        const yCells = [0, 1, 2, 3, 4].map(i => `<td class="num y${i}${i === 0 ? ' b' : ''}${i > 2 ? ' oc' : ''}" data-l="${yLabel(i)}">${yc(i) ?? '<span class="dash">–</span>'}</td>`).join('');
        const line = idx === cutAt ? `<tr class="yourrow"><td colspan="15">${zh ? `你的分数 ${esc(scoreStr())} 在这里` : `Your score ${esc(scoreStr())} is here`}</td></tr>` : '';
        return `${line}<tr data-id="${s.id}">
<td class="num rk">${r.rank || ''}</td>
<td class="nm"><a href="${PRE}/schools/${s.id}/">${esc(s.n)}</a><div class="sub">${r.ip ? '<span class="badge ip">IP</span> ' : ''}${s.sap ? '<span class="badge sap">SAP</span> ' : ''}${esc(s.z)} · ${esc(s.t)} · ${esc(gN[s.g] || '')}</div></td>
${yCells}
<td class="num chg">${c == null ? '' : c === 0 ? '0' : c > 0 ? `▲${c} <span class="sub">${esc(TT.loose)}</span>` : `▼${-c} <span class="sub">${esc(TT.strict)}</span>`}</td>
${r.ip ? `<td class="num rg" data-l="IP">${rng(s.c.ip, s.ai)}</td><td></td><td></td><td></td>` : `<td></td><td class="num rg" data-l="PG3">${rng(s.c.g3, s.c.a3)}</td><td class="num rg" data-l="PG2">${rng(s.c.g2, s.c.a2)}</td><td class="num rg" data-l="PG1">${rng(s.c.g1, s.c.a1)}</td>`}
<td class="num gap">${gp == null ? '' : gp === 0 ? esc(G.same) : (gp > 0 ? '+' : '−') + Math.abs(gp)}</td>
<td class="num dist">${dd != null ? `${dd.toFixed(1)} km<div class="sub">${esc(hint(dd))}</div>` : ''}</td>
<td class="st"><button type="button" class="star" data-star="${s.id}" aria-pressed="false"><span aria-hidden="true">☆</span><span class="sr">★</span></button></td></tr>`;
      }).join('');
      F('shown').textContent = TT.shown.replace('{n}', list.length).replace('{t}', rows.length);
      paintPicks(); writeUrl();
    };
    let qT = null;
    F('q').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(render, 150); });
    ['zone', 'track', 'gender', 'chg', 'min', 'max', 'cca', 'prim', 'sap', 'hcl', 'older'].forEach(k => F(k).addEventListener('change', () => { render(); ga('filter_use', { filter: k }); }));
    F('reset').addEventListener('click', () => { ids.forEach(k => { F(k).value = ''; }); boxes.forEach(k => { F(k).checked = false; }); sortKey = null; render(); });
    $$('th[data-sort]', tbl).forEach(th => th.addEventListener('click', () => { const k = th.dataset.sort; sortDir = sortKey === k ? -sortDir : 1; sortKey = k; render(); ga('list_sort', { by: k }); }));
    scoreListeners.push(render); homeListeners.push(render);
    readUrl(); render();
  });

  // ----- school page: your score next to this cut-off, distance from home -----
  const sch = $('main.school');
  if (sch) {
    ga('school_view', { school_id: sch.dataset.id });
    const fs = $('[data-forscore]');
    if (fs) load().then(d => {
      const s = d.schools.find(x => x.id === sch.dataset.id); const G = json('[data-labels]');
      const paint = () => { if (!score) return; const k = mainKey(score, s); fs.innerHTML = `${esc(fs.dataset.pre)} <b>${esc(scoreStr())}</b> · ${esc(copText(score, s))}${k ? ` · <span class="diff">${esc(gapText(G, gapOf(s)))}</span>` : ''}${s.sap && als.hmt && als.hmt.l === 'c' && /[DMP]/.test(als.hmt.g) && score <= 14 ? ` <span class="fine">(${zh ? '高级华文' : 'Higher Chinese'} ${als.hmt.g})</span>` : ''}`; };
      paint(); scoreListeners.push(paint);
    });
    const fh = $('[data-fromhome]');
    if (fh && sch.dataset.lat) {
      const p = [+sch.dataset.lat, +sch.dataset.lng];
      const paintHome = () => { if (!home) return; const d = km(home, p); fh.innerHTML = `📍 ${esc(fh.dataset.from)}: <b>${d.toFixed(1)} km</b> · ${esc(hint(d))} <span class="fine">(${zh ? '估计' : 'estimate'})</span> · <a href="${new URL(B, location.href).origin}/bus/">${zh ? '在 GoSG Bus 查确切的巴士和地铁路线' : 'Check the exact bus/MRT route in GoSG Bus'}</a>`; };
      paintHome(); homeListeners.push(paintHome);
      const tl = $('[data-transit]');
      const paintTransit = () => {
        if (!home || !tl) return;
        const t = new Date(); do { t.setDate(t.getDate() + 1); } while (t.getDay() === 0 || t.getDay() === 6);
        const date = `${t.getMonth() + 1}/${t.getDate()}/${String(t.getFullYear()).slice(2)}`;
        const url = `https://www.google.com/maps?saddr=${home[0].toFixed(4)},${home[1].toFixed(4)}&daddr=${p[0]},${p[1]}&dirflg=r&ttype=dep&date=${encodeURIComponent(date)}&time=7:00am`;
        tl.hidden = false; tl.innerHTML = `<a class="btn" href="${url}" rel="noopener" target="_blank">🚌 ${esc(tl.dataset.label)}</a> <span class="fine">${esc(tl.dataset.note)}</span>`;
      };
      paintTransit(); homeListeners.push(paintTransit);
    }
  }

  // ----- compare my 6: same data side by side, factual notes only -----
  const slots = $('[data-slots]');
  if (slots) load().then(d => {
    const TX = json('[data-sltext]');
    const byId = Object.fromEntries(d.schools.map(s => [s.id, s]));
    picks = picks.filter(id => byId[id]);
    ga('compare_open', { n: picks.length });
    const render = () => {
      slots.innerHTML = picks.map((id, i) => {
        const s = byId[id], dd = home && s.la ? km(home, [s.la, s.lo]) : null;
        const aff = [['PG3', s.c.a3], ['PG2', s.c.a2], ['PG1', s.c.a1]].filter(x => x[1]).map(([k, c]) => `${k} ${c.r}`).join(', ');
        return `<li data-id="${id}"><div class="nm"><a href="${PRE}/schools/${id}/">${esc(s.n)}</a>
          <div class="cmp"><span><i>${esc(TX.col.chance)}</i><b>${esc(copText(score, s))}</b> ${esc(gapText(TX.gapT, gapOf(s)))}</span>${s.c.ip ? `<span><i>IP</i>${esc(s.c.ip.r)}</span>` : ''}${aff ? `<span><i>${esc(TX.col.aff)}</i>${esc(aff)}</span>` : ''}${dd != null ? `<span><i>${esc(TX.col.dist)}</i>${dd.toFixed(1)} km</span>` : ''}</div></div>
          <div class="ctl"><button type="button" data-mv="-1" aria-label="${esc(TX.up)}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-mv="1" aria-label="${esc(TX.down)}" ${i === picks.length - 1 ? 'disabled' : ''}>↓</button><button type="button" data-rm aria-label="${esc(TX.remove)}">✕</button></div></li>`;
      }).join('');
      $('[data-slempty]').hidden = picks.length > 0;
      // side-by-side facts table (screenshot-friendly)
      const cm = $('[data-cmpt]');
      if (cm) {
        const ys = d.years || [], S = picks.map(id => byId[id]);
        const hv = (s, i) => { const k = mainKey(score, s), h = k && s.h && s.h[k]; return h ? h[h.length - 1 - i] : null; };
        const gN = zh ? { coed: '混校', boys: '男校', girls: '女校' } : { coed: 'Co-ed', boys: 'Boys', girls: 'Girls' };
        const rowsT = [
          [zh ? `${ys[ys.length - 1]} 分数线` : `${ys[ys.length - 1]} cut-off`, s => esc(copText(score, s))],
          [zh ? `${ys[ys.length - 2]} / ${ys[ys.length - 3]}` : `${ys[ys.length - 2]} / ${ys[ys.length - 3]}`, s => `${hv(s, 1) ?? '–'} / ${hv(s, 2) ?? '–'}`],
          [zh ? '分数线 − 你的分数' : 'Cut-off − your score', s => { const g = gapOf(s); return g == null ? '' : g === 0 ? '0' : (g > 0 ? '+' : '−') + Math.abs(g); }],
          [zh ? '和上一年比' : 'vs last year', s => { const a = hv(s, 0), b = hv(s, 1); return a == null || b == null ? '' : a === b ? '0' : a > b ? `▲${a - b}` : `▼${b - a}`; }],
          ['IP', s => s.c.ip ? esc(s.c.ip.r) : '–'],
          [TX.col.aff, s => [['PG3', s.c.a3], ['PG2', s.c.a2], ['PG1', s.c.a1]].filter(x => x[1]).map(([k, c]) => `${k} ${esc(c.r)}`).join('<br>') || '–'],
          [zh ? '类型' : 'Type', s => [gN[s.g], s.sap ? 'SAP' : '', s.ip ? 'IP' : ''].filter(Boolean).join(' · ')],
          [TX.col.dist, s => home && s.la ? `${km(home, [s.la, s.lo]).toFixed(1)} km` : '–'],
        ];
        cm.innerHTML = S.length ? `<thead><tr><th></th>${S.map((s, i) => `<th><span class="n">${i + 1}</span> <a href="${PRE}/schools/${s.id}/">${esc(s.n)}</a></th>`).join('')}</tr></thead><tbody>${rowsT.map(([k, f]) => `<tr><th>${esc(k)}</th>${S.map(s => `<td>${f(s)}</td>`).join('')}</tr>`).join('')}</tbody>` : '';
      }
      const out = [];
      const add = t => out.push(`<li class="info">${esc(t)}</li>`);
      add(picks.length >= 6 ? TX.chk.six : TX.chk.notSix.replace('{n}', picks.length));
      if (score) {
        if ([21, 22, 25].includes(score)) add(TX.chk.overlap);
        const g = groupFor(score)[0];
        picks.forEach((id, i) => {
          const s = byId[id], c = g && s.c[g];
          if (g && !c && !(score <= 9 && s.c.ip)) add(TX.chk.noGroup.replace('{s}', s.n).replace('{g}', GN[g]));
          else if (c && c.l === score) add(TX.chk.exact.replace('{s}', s.n));
          if (hasAff(s) && i > 0) add(TX.chk.aff.replace('{s}', s.n));
          if (s.sap && score <= 14) add(TX.chk.sapNone.replace('{s}', s.n));
        });
        const k5 = id => { const s = byId[id], k = mainKey(score, s), h = k && s.h && s.h[k]; return h ? h.filter(v => v != null) : []; };
        const all5 = picks.filter(id => { const h = k5(id); return h.length >= 3 && h.every(v => v > score); }).length;
        add(TX.chk.all5.replace('{n}', all5));
        for (let i = 1; i < picks.length; i++) { const a = gapOf(byId[picks[i - 1]]), b = gapOf(byId[picks[i]]); if (a != null && b != null && b < a) add(TX.chk.orderFact.replace('{i}', i + 1).replace('{j}', i).replace('{d}', a - b)); }
      }
      $('[data-checks]').innerHTML = out.join('');
      const t = alsTotal(als);
      $('[data-slhead]').innerHTML = score ? `${esc(TX.cardScore)} <b>${scoreStr()}</b>${t ? ` <span class="fine">(AL ${['el', 'ma', 'sc', 'mt'].map(k => als[k].x ? '–' : als[k].a).join(' · ')})</span>` : ''} <span class="fine">· ${new Date().toLocaleDateString(zh ? 'zh-CN' : 'en-SG', { day: 'numeric', month: 'short', year: 'numeric' })}</span>` : '';
    };
    slots.addEventListener('click', e => {
      const li = e.target.closest('li'); if (!li) return; const i = picks.indexOf(li.dataset.id);
      if (e.target.closest('[data-rm]')) picks.splice(i, 1);
      const mv = e.target.closest('[data-mv]'); if (mv) { const j = i + +mv.dataset.mv; [picks[i], picks[j]] = [picks[j], picks[i]]; }
      savePicks();
    });
    pickListeners.push(render); scoreListeners.push(render); homeListeners.push(render);
    $('[data-slclear]').addEventListener('click', () => { picks = []; savePicks(); });
    const flash = b => { const o = b.textContent; b.textContent = TX.copied; setTimeout(() => b.textContent = o, 1400); };
    $('[data-slshare]').addEventListener('click', async e => { const t = alsTotal(als); const url = `${location.origin}${PRE}/shortlist/?list=${picks.join(',')}${t ? '&al=' + alsStr(als) : score ? '&s=' + scoreStr() : ''}`; try { if (navigator.share) await navigator.share({ url }); else { await navigator.clipboard.writeText(url); flash(e.target); } } catch {} });
    $('[data-slcopy]').addEventListener('click', async e => { const t = picks.map((id, i) => `${i + 1}. ${byId[id].n} (${copText(score, byId[id])})`).join('\n'); try { await navigator.clipboard.writeText(t); flash(e.target); } catch {} });
    render();
  });

  // ----- primary school -> affiliated secondary schools -----
  const prim = $('[data-prim]');
  if (prim) {
    const PD = json('[data-primdata]'), sel = $('[data-primsel]', prim), out = $('[data-primout]', prim);
    const paint = () => { const v = sel.value; store.set('primary', v); const list = PD.d[v]; out.innerHTML = !v ? '' : !list || !list.length ? `<li class="fine">${esc(PD.none)}</li>` : list.map(x => `<li><a href="${PRE}/schools/${x.id}/">${esc(x.n)}</a> <span class="fine">${x.a ? esc(PD.col + ' ' + x.a) : ''}</span></li>`).join(''); };
    sel.value = store.get('primary', ''); if (sel.value) prim.open = true; paint();
    sel.addEventListener('change', paint);
  }

  const bn = $('[data-banner]');
  if (bn) {
    const end = Date.parse(bn.dataset.end), left = end - Date.now();
    if (left <= 0) $('[data-bannertext]', bn).textContent = Date.now() < Date.parse('2026-12-18T00:00:00+08:00') ? bn.dataset.after : bn.dataset.posted;
    else { const dd = Math.floor(left / 864e5), hh = Math.floor(left % 864e5 / 36e5); const c = document.createElement('span'); c.className = 'cd'; c.textContent = ' · ' + (dd ? (zh ? `还有 ${dd} 天 ${hh} 小时` : `${dd} d ${hh} h left`) : (zh ? `还有 ${hh} 小时` : `${hh} h left`)); $('[data-bannertext]', bn).appendChild(c); }
  }

  // ----- analytics: outbound links, language switch, guide views -----
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a) return;
    if (a.classList.contains('lang')) return ga('lang_switch', { to: zh ? 'en' : 'zh' });
    let u; try { u = new URL(a.href, location.href); } catch { return; }
    const target = /moe\.gov\.sg$/.test(u.hostname) ? 'moe' : /google\./.test(u.hostname) && u.pathname.startsWith('/maps') ? 'maps' : u.origin === location.origin && u.pathname.startsWith('/bus/') ? 'gosgbus' : u.origin !== location.origin && sch && !/gosgapps|google|moe\.gov/.test(u.hostname) ? 'school_site' : null;
    if (target) ga('outbound_click', { target });
  }, true);
  const gm = location.pathname.match(/\/guide\/([a-z0-9-]+)\/$/); if (gm) ga('guide_view', { slug: gm[1] });

  // ----- key dates: open / done / coming up -----
  const now = Date.now();
  $$('.dates li').forEach(li => {
    const a = Date.parse(li.dataset.start), b = li.dataset.end ? Date.parse(li.dataset.end) : a + 864e5, st = $('.st8', li);
    const k = now < a ? 'soon' : now < b ? 'open' : 'done';
    li.classList.add(k); st.textContent = st.dataset[k];
  });
})();

// ----- feedback sheet: POST to our FeedbackKit worker (public anti-abuse key) -----
(() => {
  const dlg = document.querySelector('[data-fbsheet]'); if (!dlg) return;
  const $ = s => dlg.querySelector(s);
  const TX = JSON.parse(document.querySelector('[data-fbtext]').textContent);
  let type = 'suggestion', sending = false;
  const setType = t => { type = t; dlg.querySelectorAll('[data-fbtype]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fbtype === t)); };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  const clientId = () => { try { let id = localStorage.getItem('pg:clientId'); if (!id) { id = uuid(); localStorage.setItem('pg:clientId', id); } return id; } catch { return uuid(); } };
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-fb]'); if (o) { window.pgGa && window.pgGa('feedback_open'); setType(o.dataset.fb || 'suggestion'); $('[data-fbstatus]').textContent = ''; dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', ''); $('[data-fbmsg]').focus(); return; }
    const t = e.target.closest('[data-fbtype]'); if (t) setType(t.dataset.fbtype);
  });
  $('[data-fbsend]').addEventListener('click', async () => {
    const msg = $('[data-fbmsg]').value.trim(), email = $('[data-fbemail]').value.trim(), st = $('[data-fbstatus]');
    if (!msg || sending) { $('[data-fbmsg]').focus(); return; }
    const ctx = { page: location.pathname.slice(0, 200), lang: document.documentElement.lang };
    const sch = document.querySelector('main.school'); if (sch) ctx.school = sch.dataset.id;
    try { const sc = localStorage.getItem('pg:score'); if (sc && sc !== '0') ctx.score = String(JSON.parse(sc)); } catch {}
    const body = { id: uuid(), appId: 'com.gosgapps.psle', type, message: msg.slice(0, 4000), context: ctx, appVersion: TX.build, build: TX.build,
      osVersion: (navigator.userAgentData?.platform || navigator.platform || 'web').slice(0, 32), deviceModel: 'web', locale: (navigator.language || 'en').slice(0, 35), createdAt: new Date().toISOString(), clientId: clientId() };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) body.replyEmail = email;
    sending = true; st.textContent = '…';
    try {
      const r = await fetch('https://feedbackkit-api.bestappsclub.workers.dev/v1/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Feedback-App-Key': 'fk_cI5AUxcXKvRWbr_hw69iRXmFeH_YdD6K' }, body: JSON.stringify(body) });
      if (r.status !== 201) throw new Error(r.status);
      st.textContent = TX.thanks; $('[data-fbmsg]').value = ''; window.pgGa && window.pgGa('feedback_sent', { type });
      setTimeout(() => dlg.close && dlg.close(), 1800);
    } catch { st.textContent = TX.err; }
    sending = false;
  });
})();
