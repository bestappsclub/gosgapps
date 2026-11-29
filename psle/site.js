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
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ----- scoring (MOE AL bands) -----
  const AL = m => m >= 90 ? 1 : m >= 85 ? 2 : m >= 80 ? 3 : m >= 75 ? 4 : m >= 65 ? 5 : m >= 45 ? 6 : m >= 20 ? 7 : 8;
  const FAL = m => m >= 75 ? 6 : m >= 30 ? 7 : 8;
  const groupFor = s => s <= 20 ? ['g3'] : s <= 22 ? ['g3', 'g2'] : s <= 24 ? ['g2'] : s === 25 ? ['g2', 'g1'] : s <= 30 ? ['g1'] : [];
  const ORDER = ['safe', 'likely', 'reach', 'unlikely'];
  const labelOf = (score, c) => { if (!c || c.l == null) return null; const d = c.l - score; return d >= 2 ? 'safe' : d >= 0 ? 'likely' : d >= -2 ? 'reach' : 'unlikely'; };
  const schoolLabel = (score, s) => {
    if (!score || !s) return null;
    const labs = groupFor(score).map(g => labelOf(score, s.c[g])).filter(Boolean);
    if (score <= 9 && s.c.ip) labs.push(labelOf(score, s.c.ip));
    return labs.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0] || null;
  };
  const GN = { g3: 'PG3', g2: 'PG2', g1: 'PG1' };
  const mainKey = (score, s) => { const g = score ? (groupFor(score)[0] || 'g3') : 'g3'; return s.c[g] ? g : s.c.g3 ? 'g3' : null; };
  const copText = (score, s) => { const k = mainKey(score, s); return k ? `${GN[k]} ${s.c[k].r}` : (s.c.ip ? `IP ${s.c.ip.r}` : '–'); };
  const km = (a, b) => { const R = 6371, d = x => x * Math.PI / 180; const h = Math.sin(d(b[0] - a[0]) / 2) ** 2 + Math.cos(d(a[0])) * Math.cos(d(b[0])) * Math.sin(d(b[1] - a[1]) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };

  // ----- shared state: ALs (or a known total) and the score; kept in localStorage and the URL -----
  // als: { el, ma, sc, mt } each { a: 1..8, f: true if Foundation } ; mt may be { x: true } (exempt, counted as AL7)
  const params = new URLSearchParams(location.search);
  const parseAls = str => { const ks = ['el', 'ma', 'sc', 'mt'], out = {}; (str || '').split(',').forEach((t, i) => { if (!ks[i]) return; if (t === 'x' && i === 3) out.mt = { x: true }; else { const m = /^(f?)([1-8])$/.exec(t); if (m) out[ks[i]] = { a: +m[2], f: !!m[1] }; } }); return out; };
  const alsStr = a => ['el', 'ma', 'sc', 'mt'].map(k => !a[k] ? '' : a[k].x ? 'x' : (a[k].f ? 'f' : '') + a[k].a).join(',');
  let als = params.get('al') ? parseAls(params.get('al')) : store.get('als', {});
  const alsTotal = a => ['el', 'ma', 'sc', 'mt'].every(k => a[k]) ? ['el', 'ma', 'sc', 'mt'].reduce((t, k) => t + (a[k].x ? 7 : a[k].a), 0) : null;
  let score = alsTotal(als) || +(params.get('score') || store.get('score', 0)) || null;
  if (params.get('al')) store.set('als', als);
  if (score) store.set('score', score);
  const scoreListeners = [];
  const syncUrl = () => {
    if (!$('[data-picker], [data-finder], #tbl')) return;
    const url = new URL(location.href);
    const s = alsStr(als);
    alsTotal(als) ? url.searchParams.set('al', s) : url.searchParams.delete('al');
    score && !alsTotal(als) ? url.searchParams.set('score', score) : url.searchParams.delete('score');
    history.replaceState(null, '', url);
  };
  const setScore = (v, from) => {
    score = v >= 4 && v <= 32 ? v : null;
    store.set('score', score || 0);
    $$('[data-score]').forEach(i => { if (i !== from) i.value = score || ''; });
    syncUrl();
    scoreListeners.forEach(f => f());
  };
  const setAls = a => { als = a; store.set('als', als); const t = alsTotal(als); paintPicker(); if (t) setScore(t); else { syncUrl(); scoreListeners.forEach(f => f()); } };
  $$('[data-score]').forEach(i => { i.value = score || ''; i.addEventListener('input', () => { if (+i.value) { als = {}; store.set('als', {}); paintPicker(); } setScore(+i.value, i); }); });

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
    tv.textContent = shown || '–';
    if (!shown) tg.textContent = PT.pick4;
    else {
      let gs = groupFor(shown);
      if (t && gs.includes('g1') && ((als.el && als.el.a > 7) || (als.ma && als.ma.a > 7))) gs = gs.filter(g => g !== 'g1');
      tg.textContent = gs.length ? gs.map(g => PT.group[g]).join(PT.or) + (gs.length > 1 ? ' · ' + PT.choose : '') : PT.noG1;
    }
    picker.classList.toggle('done', !!shown);
    const en = $('[data-exemptnote]'); if (en) en.hidden = !(als.mt && als.mt.x);
    const go = $('[data-goschools]'); if (go) go.href = `${PRE}/${t ? '?al=' + alsStr(als) : shown ? '?score=' + shown : ''}`;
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
    setMode(params.get('score') && !params.get('al') ? 'total' : store.get('pmode', 'al'));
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
      homeMsg(`${HT.set}: ${v}`); setHome(ll, v);
    });
    $('[data-useloc]', form)?.addEventListener('click', () => {
      if (!navigator.geolocation) return homeMsg(HT.locFail);
      navigator.geolocation.getCurrentPosition(p => { homeMsg(HT.set); inp.value = ''; setHome([p.coords.latitude, p.coords.longitude], 'gps'); }, () => homeMsg(HT.locFail), { timeout: 8000, maximumAge: 600000 });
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

  // ----- finder: schools for this score, nearest first -----
  const fbox = $('[data-finder]');
  if (fbox) load().then(d => {
    const TX = json('[data-findertext]');
    const list = $('[data-flist]', fbox), sum = $('[data-fsummary]', fbox), more = $('[data-fmore]', fbox);
    const reachOnly = fbox.dataset.mode === 'reach';
    let all = false;
    const render = () => {
      if (!score && reachOnly) { list.innerHTML = ''; more.hidden = true; sum.textContent = TX.needScore; return; }
      let rows = d.schools.map(s => ({ s, lab: schoolLabel(score, s), d: home && s.la ? km(home, [s.la, s.lo]) : null }));
      if (reachOnly) rows = rows.filter(r => r.lab && r.lab !== 'unlikely');
      const copL = r => { const k = mainKey(score, r.s); return k ? r.s.c[k].l : 99; };
      rows.sort(home ? (a, b) => (a.d ?? 1e9) - (b.d ?? 1e9) : (a, b) => copL(a) - copL(b) || a.s.n.localeCompare(b.s.n));
      const n = c => rows.filter(r => r.lab === c).length;
      sum.textContent = score ? TX.summary.replace('{n}', rows.filter(r => r.lab && r.lab !== 'unlikely').length).replace('{s}', n('safe')).replace('{l}', n('likely')).replace('{r}', n('reach')) + ' ' + (home ? TX.byDist : TX.byCop) : (home ? TX.byDist : '');
      if (!home && !score) { list.innerHTML = ''; more.hidden = true; return; }
      const LIMIT = 15;
      list.innerHTML = (all ? rows : rows.slice(0, LIMIT)).map(({ s, lab, d: dd }) => `<li>
        <div class="nm"><a href="${PRE}/schools/${s.id}/">${esc(s.n)}</a><div class="sub">${esc(s.t)}${dd != null ? ` · <b>${dd.toFixed(1)} km</b> · ${esc(hint(dd))}` : ''}</div></div>
        <div class="cop">${esc(copText(score, s))}${s.c.ip && mainKey(score, s) ? `<div class="sub">IP ${esc(s.c.ip.r)}</div>` : ''}</div>
        <div class="lab">${lab ? `<span class="pill ${lab}">${esc(TX.labels[lab])}</span>` : ''}</div>
        <div class="st"><button type="button" class="star" data-star="${s.id}" aria-pressed="false" title="${esc(TX.add)}"><span aria-hidden="true">☆</span><span class="sr">${esc(TX.add)}</span></button></div></li>`).join('');
      more.hidden = all || rows.length <= LIMIT;
      more.textContent = TX.showAll.replace('{n}', rows.length);
      paintPicks();
    };
    more.addEventListener('click', () => { all = true; render(); });
    homeListeners.push(render); scoreListeners.push(render);
    render();
  });

  // ----- school list table -----
  const tbl = $('#tbl');
  if (tbl) {
    const L = json('#labels');
    const rows = $$('tbody tr', tbl);
    const qIn = $('#q'), zoneIn = $('#zone'), genIn = $('#gender'), sapIn = $('#sap'), ipIn = $('#ip');
    let byId = {}, sortKey = null, sortDir = 1;
    const apply = () => {
      const q = qIn.value.trim().toLowerCase(); let shown = 0;
      rows.forEach(tr => {
        const s = byId[tr.dataset.id];
        const ok = (!q || tr.dataset.q.includes(q)) && (!zoneIn.value || tr.dataset.z === zoneIn.value) && (!genIn.value || tr.dataset.g === genIn.value) && (!sapIn.checked || tr.dataset.sap === '1') && (!ipIn.checked || tr.dataset.ip === '1');
        const lab = schoolLabel(score, s);
        $('.chance', tr).innerHTML = lab ? `<span class="pill ${lab}">${L[lab]}</span>` : (score ? '<span class="dash">-</span>' : '');
        const dc = $('.dist', tr);
        if (home && s && s.la) { const dd = km(home, [s.la, s.lo]); tr.dataset.dist = dd; dc.innerHTML = `${dd.toFixed(1)} km<div class="sub">${esc(hint(dd))}</div>`; } else { tr.dataset.dist = ''; dc.textContent = ''; }
        tr.classList.toggle('hide', !ok); if (ok) shown++;
      });
      $('#shown').textContent = zh ? `显示 ${shown} 所学校` : `Showing ${shown} schools`;
      if (sortKey) sort();
    };
    const val = (tr, k) => { const s = byId[tr.dataset.id]; if (k === 'name') return tr.dataset.q; if (k === 'dist') return tr.dataset.dist === '' ? 1e9 : +tr.dataset.dist; const c = s && s.c[k]; return c && c.l != null ? c.l : 99; };
    const sort = () => { const body = $('tbody', tbl); rows.slice().sort((a, b) => { const x = val(a, sortKey), y = val(b, sortKey); return (x > y ? 1 : x < y ? -1 : 0) * sortDir; }).forEach(tr => body.appendChild(tr)); };
    $$('th[data-sort]', tbl).forEach(th => th.addEventListener('click', () => { const k = th.dataset.sort; sortDir = sortKey === k ? -sortDir : 1; sortKey = k; sort(); }));
    qIn.addEventListener('input', apply); [zoneIn, genIn, sapIn, ipIn].forEach(i => i.addEventListener('change', apply));
    scoreListeners.push(apply);
    homeListeners.push(() => { sortKey = 'dist'; sortDir = 1; apply(); });
    load().then(d => { d.schools.forEach(s => byId[s.id] = s); if (home) sortKey = 'dist'; apply(); });
  }

  // ----- school page: label for your score, distance from home -----
  const sch = $('main.school');
  if (sch) {
    const fs = $('[data-forscore]');
    if (fs) load().then(d => {
      const s = d.schools.find(x => x.id === sch.dataset.id); const LB = json('[data-labels]');
      const paint = () => { const lab = schoolLabel(score, s); fs.hidden = !score; if (score) fs.innerHTML = `${esc(fs.dataset.pre)} <b>${score}</b>: ${lab ? `<span class="pill ${lab}">${esc(LB[lab])}</span>` : '–'} <span class="fine">(${esc(copText(score, s))})</span>`; };
      paint(); scoreListeners.push(paint);
    });
    const fh = $('[data-fromhome]');
    if (fh && sch.dataset.lat) {
      const p = [+sch.dataset.lat, +sch.dataset.lng];
      const paintHome = () => { if (!home) return; const d = km(home, p); fh.innerHTML = `📍 ${esc(fh.dataset.from)}: <b>${d.toFixed(1)} km</b> · ${esc(hint(d))} <span class="fine">(${zh ? '估计' : 'estimate'})</span> · <a href="${new URL(B, location.href).origin}/bus/">${zh ? '在 GoSG Bus 查确切的巴士和地铁路线' : 'Check the exact bus/MRT route in GoSG Bus'}</a>`; };
      paintHome(); homeListeners.push(paintHome);
    }
  }

  // ----- shortlist page -----
  const slots = $('[data-slots]');
  if (slots) load().then(d => {
    const TX = json('[data-sltext]');
    const byId = Object.fromEntries(d.schools.map(s => [s.id, s]));
    picks = picks.filter(id => byId[id]);
    const render = () => {
      slots.innerHTML = picks.map((id, i) => {
        const s = byId[id], lab = schoolLabel(score, s);
        return `<li data-id="${id}"><div class="nm"><a href="${PRE}/schools/${id}/">${esc(s.n)}</a><div class="sub">${esc(s.t)} · ${esc(copText(score, s))}${s.c.ip ? ' · IP ' + esc(s.c.ip.r) : ''}</div></div>
          <div class="lab">${lab ? `<span class="pill ${lab}">${esc(TX.labels[lab])}</span>` : ''}</div>
          <div class="ctl"><button type="button" data-mv="-1" aria-label="${esc(TX.up)}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-mv="1" aria-label="${esc(TX.down)}" ${i === picks.length - 1 ? 'disabled' : ''}>↓</button><button type="button" data-rm aria-label="${esc(TX.remove)}">✕</button></div></li>`;
      }).join('');
      $('[data-slempty]').hidden = picks.length > 0;
      const out = [];
      const add = (cls, t) => out.push(`<li class="${cls}">${esc(t)}</li>`);
      picks.length >= 6 ? add('ok', TX.chk.six) : add('warn', TX.chk.notSix.replace('{n}', picks.length));
      if (!score) add('info', TX.chk.score);
      else {
        const labs = picks.map(id => schoolLabel(score, byId[id]) || 'unlikely');
        const safe = labs.filter(l => l === 'safe').length;
        safe === 0 ? add('warn', TX.chk.noSafe) : add(safe >= 2 ? 'ok' : 'warn', safe === 1 ? TX.chk.safe1 : TX.chk.safe.replace('{n}', safe));
        const rank = labs.map(l => ORDER.indexOf(l));
        let bad = false; for (let i = 1; i < rank.length; i++) if (rank[i] > rank[i - 1]) bad = true;
        if (picks.length > 1) bad ? add('warn', TX.chk.order) : add('ok', TX.chk.orderOk);
        if ([21, 22, 25].includes(score)) add('info', TX.chk.overlap);
      }
      $('[data-checks]').innerHTML = out.join('');
    };
    slots.addEventListener('click', e => {
      const li = e.target.closest('li'); if (!li) return; const i = picks.indexOf(li.dataset.id);
      if (e.target.closest('[data-rm]')) picks.splice(i, 1);
      const mv = e.target.closest('[data-mv]'); if (mv) { const j = i + +mv.dataset.mv; [picks[i], picks[j]] = [picks[j], picks[i]]; }
      savePicks();
    });
    pickListeners.push(render); scoreListeners.push(render);
    $('[data-slclear]').addEventListener('click', () => { picks = []; savePicks(); });
    const flash = b => { const o = b.textContent; b.textContent = TX.copied; setTimeout(() => b.textContent = o, 1400); };
    $('[data-slshare]').addEventListener('click', async e => { const t = alsTotal(als); const url = `${location.origin}${PRE}/shortlist/?list=${picks.join(',')}${t ? '&al=' + alsStr(als) : score ? '&score=' + score : ''}`; try { if (navigator.share) await navigator.share({ url }); else { await navigator.clipboard.writeText(url); flash(e.target); } } catch {} });
    $('[data-slcopy]').addEventListener('click', async e => { const t = picks.map((id, i) => `${i + 1}. ${byId[id].n}`).join('\n'); try { await navigator.clipboard.writeText(t); flash(e.target); } catch {} });
    render();
  });

  // ----- key dates: open / done / coming up -----
  const now = Date.now();
  $$('.dates li').forEach(li => {
    const a = Date.parse(li.dataset.start), b = li.dataset.end ? Date.parse(li.dataset.end) : a + 864e5, st = $('.st8', li);
    const k = now < a ? 'soon' : now < b ? 'open' : 'done';
    li.classList.add(k); st.textContent = st.dataset[k];
  });
})();
