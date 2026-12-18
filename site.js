/* Everything interactive on the site. GAME comes from data.js, RELEASE from download/release.js. */
{
const $ = s => document.querySelector(s), G = window.GAME, R = window.RELEASE;
if (window.BOT && $('[data-bot-hash]')) $('[data-bot-hash]').textContent = window.BOT.sha256;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

if (R) {
  const d = new Date(R.date + 'T12:00').toLocaleDateString('en', {day: 'numeric', month: 'long', year: 'numeric'});
  document.querySelectorAll('[data-release]').forEach(e =>
    e.textContent = `Version ${R.version}, ${(R.size / 1048576).toFixed(0)} MB, ${d}. Windows 10 or 11, 64-bit.`);
  const h = $('[data-hash]');
  if (h) h.textContent = R.sha256;
}

const amount = v => {
  if (v == null) return '–';
  for (const [n, s] of [[1e18, 'Qt'], [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']])
    if (v >= n) return +(v / n).toFixed(2) + s;
  return String(+(+v).toFixed(v < 10 ? 2 : 1));
};
const time = s => {
  s = Math.round(s);
  const d = s / 86400 | 0, h = s % 86400 / 3600 | 0, m = s % 3600 / 60 | 0;
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
};
const bar = (name, part, color, text) =>
  `<div class="bar"><span>${name}</span><span><i style="width:${(part * 62).toFixed(1)}%;background:${color}"></i><b>${text}</b></span></div>`;
const table = (head, rows, cls = '') =>
  `<div class="scroll"><table class="${cls}"><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>`
  + rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>';
const dot = k => `<span class="nb"><i class="chip" style="--c:${G.mut[k][1]}"></i>${G.mut[k][0]}</span>`;
const keyOf = G && Object.fromEntries(Object.entries(G.mut).map(([k, v]) => [v[0], k]));
const colour = n => G.mut[keyOf[n]][1];

// every variant of a droid: [name, per second, craft s, blueprint, sell credits, sell chips, perk].
// A Kyber colour only changes production, so those rows come from the plain Kyber one.
const variants = d => {
  const out = [];
  G.base.forEach((n, i) => {
    if (!d.v[i]) return;
    out.push([n, ...d.v[i]]);
    if (n === 'Kyber')
      for (const [k, x] of Object.entries(G.kyber)) out.push([k, d.v[i][0] * x, ...d.v[i].slice(1)]);
  });
  return out;
};

/* ---------------------------------------------------------------- game guide */
if ($('#variants-chart')) {
  const lo = {}, hi = {};
  for (const d of G.droids) if (d.v) for (const v of variants(d)) {
    const x = v[1] / d.v[0][0];
    lo[v[0]] = Math.min(lo[v[0]] ?? 1e9, x);
    hi[v[0]] = Math.max(hi[v[0]] ?? 0, x);
  }
  const top = Math.max(...G.base.map(n => hi[n])), f = x => '×' + Math.round(x);
  $('#variants-chart').innerHTML = G.base.map(n =>
    bar(n, hi[n] / top, colour(n), f(lo[n]) === f(hi[n]) ? f(hi[n]) : `${f(lo[n])} to ${f(hi[n])}`)).join('');
  const odds = [40, 30, 20, 10];
  $('#kyber-chart').innerHTML = '<h3>Production compared with no colour</h3>' + Object.entries(G.kyber).map(([n, x], i) =>
    bar(n.slice(6), x / 4.2, colour(n), `×${x} <span class="small">${odds[i]}% chance</span>`)).join('');
  $('#chips-table').innerHTML = table(['Upgrade to', ...G.rarities], G.ladder.slice(1).map(m => [dot(m), ...G.step[m].map(amount)]));
  $('#recipes').innerHTML = table(['Droid', 'Parts', 'Rarity'], G.droids.filter(d => d.f).map(d => [esc(d.n), esc(d.f), d.r]), 'text');
  const slot = {companion: 'As companion', work: 'At work', astromech: 'Astromech at work', fusion: 'In a fusion'};
  const short = x => x ? (x.match(/^\+?\d+%?/) || ['Yes'])[0] : '–';
  $('#nova-table').innerHTML = table(['Upgrade', 'First level', 'At the top', 'Price'],
    G.nova.map(n => [`${esc(n[0])}<small>${esc(n[1])}</small>`, esc(n[2]), esc(n[3]), esc(n[4])]));
  $('#traits-table').innerHTML = table(['Trait', 'Default', 'Gold', 'Diamond', 'Rainbow', 'Works'],
    G.traits.map(t => [`${esc(t[0])}<small>${esc(t[3])}</small>`, ...t[1].map(short), slot[t[2]]]));
  $('#iconic-table').innerHTML = table(['Droid', 'Trait', 'Effect'], G.iconic.map(r => r.map(esc)), 'text');
  // a run's Nova: the Super Rebirth payout, plus what each ordinary rebirth up to there paid
  const run = n => G.pay[n - 1][0] + G.pay.slice(0, n).reduce((a, p) => a + p[3], 0);
  $('#super-chart').innerHTML = [12, 15, 17, 19, 22, 25, 30, 35].map(n => bar('Rank ' + n, run(n) / run(35), 'var(--nova)',
    run(n).toLocaleString('en') + (G.pay[n - 1][1] ? ` <span class="small">+${G.pay[n - 1][1]}% credits</span>` : ''))).join('');
}

/* ------------------------------------------------------------- rebirth chart */
if ($('#now')) {
  let saved = {};
  try { saved = JSON.parse(localStorage.tycoon || '{}'); } catch {}
  const fromHash = () => location.hash.match(/^#(\d)-(\d+)$/);
  const h = fromHash(), byKey = Object.fromEntries(G.droids.map(d => [d.k, d]));
  let path = +(h?.[1] || saved.path || 1), rank = +(h?.[2] || saved.rank || 1);
  const keep = q => q[2]
    ? `<span class="keep">Keep it: rank ${q[2]} wants it again${q[3] ? ' as a fusion part' : ''}</span>`
    : '<span class="sell">Sell after: no later rank wants it</span>';
  const find = () => {
    const q = $('#find').value.trim().toUpperCase(), rows = [];
    if (!q) { $('#found').innerHTML = ''; return; }
    G.reb[path].forEach((r, i) => r.forEach(d => { if (d[0].includes(q)) rows.push(['Rank ' + (i + 1), esc(d[0]), dot(d[1])]); }));
    $('#found').innerHTML = rows.length ? table(['Rank', 'Droid', 'Variant'], rows, 'text')
      : `<p>No rank on path ${path} asks for that droid by itself.</p>`;
  };
  const draw = () => {
    path = Math.min(6, Math.max(1, path));
    rank = Math.min(50, Math.max(1, Math.round(rank) || 1));
    const row = G.reb[path][rank - 1], p = G.pay[rank - 1];
    document.querySelectorAll('#paths button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p == path));
    if (document.activeElement !== $('#rank')) $('#rank').value = rank;
    $('#meter').innerHTML = G.cost.map((_, i) =>
      `<i data-r="${i + 1}" class="${i + 1 === rank ? 'at' : i + 1 < rank ? 'on' : ''}" title="Rank ${i + 1}"></i>`).join('');
    $('#now').innerHTML = `<h2>Path ${path}, rebirth ${rank}</h2><div class="needs">
      <div class="need" style="--c:var(--go)"><h3>Credits</h3><div><strong>${G.cost[rank - 1]}</strong></div></div>`
      + row.map(q => {
        const d = byKey[q[4]];
        return `<div class="need" style="--c:${G.mut[q[1]][1]}"><h3>${G.mut[q[1]][0]}</h3><div><strong>${esc(q[0])}</strong>`
          + (d ? `<span class="small">${d.r}${d.f ? ', fusion: ' + esc(d.f) : ''}</span>` : '') + `<p>${keep(q)}</p></div></div>`;
      }).join('') + '</div>'
      + (p[0] ? `<p>A Super Rebirth after this one pays <b>${p[0]} Nova</b>`
          + (p[1] ? `, with +${p[1].toLocaleString('en')}% credits and +${p[2].toLocaleString('en')}% XP` : '') + '.'
          + (p[3] ? ` This rebirth itself also pays ${p[3]} Nova.` : '') + '</p>'
        : '<p>Super Rebirth opens after rebirth 12.</p>');
    const nx = G.reb[path].slice(rank, rank + 6);
    $('#next').innerHTML = nx.length ? table(['Rank', 'Droids', 'Credits'], nx.map((r, i) =>
      [rank + 1 + i, r.map(q => `${dot(q[1])} <b>${esc(q[0])}</b>`).join('<br>'), G.cost[rank + i]]), 'text')
      : '<p>Rank 50 is the last rebirth on this path.</p>';
    find();
    history.replaceState(null, '', `#${path}-${rank}`);
    try { localStorage.tycoon = JSON.stringify({path, rank}); } catch {}
  };
  $('#paths').innerHTML = Object.entries(G.paths).map(([p, c]) => `<button type="button" data-p="${p}" style="--c:${c}">Path ${p}</button>`).join('');
  $('#paths').onclick = e => { const b = e.target.closest('button'); if (b) { path = +b.dataset.p; draw(); } };
  $('#meter').onclick = e => { if (e.target.dataset.r) { rank = +e.target.dataset.r; draw(); } };
  $('#less').onclick = () => { rank--; draw(); };
  $('#more').onclick = () => { rank++; draw(); };
  $('#rank').oninput = e => { if (e.target.value) { rank = +e.target.value; draw(); } };
  $('#rank').onblur = e => e.target.value = rank;
  $('#find').oninput = find;
  window.onhashchange = () => { const m = fromHash(); if (m) { path = +m[1]; rank = +m[2]; draw(); } };
  draw();
}

/* --------------------------------------------------------------- droid stats */
if ($('#list')) {
  const all = G.droids.filter(d => d.v), names = variants(all[0]).map(v => v[0]);
  const opts = (a, sel) => a.map(x => `<option value="${x[0]}"${x[0] === sel ? ' selected' : ''}>${x[1]}</option>`).join('');
  const row = (d, n) => variants(d).find(v => v[0] === n);
  let cur = decodeURIComponent(location.hash.slice(1));
  if (!all.some(d => d.k === cur)) cur = 'BB9';
  $('#rar').innerHTML += opts(G.rarities.map(r => [r, r]));
  $('#var').innerHTML = opts(names.map(n => [n, n]), 'Default');
  const list = () => {
    const q = $('#q').value.trim().toUpperCase(), r = $('#rar').value, n = $('#var').value;
    const hit = all.filter(d => (!r || d.r === r) && (!q || [d.n, d.t, d.f || ''].some(x => x.toUpperCase().includes(q))))
      .sort((a, b) => (row(b, n)?.[1] || 0) - (row(a, n)?.[1] || 0));
    $('#list').innerHTML = hit.map(d => `<button type="button" data-k="${d.k}"${d.k === cur ? ' aria-current="true"' : ''}>`
      + `<i class="chip" style="--c:${G.rarity[d.r]}"></i><span>${esc(d.n)} <small>${d.r}${d.f ? ' fusion' : ''}</small></span>`
      + `<b>${amount(row(d, n)?.[1])}/s</b></button>`).join('') || '<p style="padding:16px">No droid matches that.</p>';
  };
  const one = () => {
    const d = all.find(x => x.k === cur), vs = variants(d), a = vs[0][6], z = row(d, 'Kyber')?.[6];
    $('#one').innerHTML = `<h2>${esc(d.n)}</h2><p>${d.r} ${d.t}${d.f ? `, fused from ${esc(d.f)}` : ''}.`
      + (a ? ` As a companion it gives ${esc(a)} at Default${z && z !== a ? `, up to ${esc(z)} at Kyber` : ''}.` : '') + '</p>'
      + table(['Variant', 'Per second', 'Craft', 'Blueprint', 'Pays back in', 'Sells for'], vs.map(v => [dot(keyOf[v[0]]), amount(v[1]),
        v[2] ? time(v[2]) : '–', amount(v[3]), v[3] && v[1] ? time(v[3] / v[1]) : '–',
        amount(v[4]) + (v[5] ? `<small>+${v[5]} chips</small>` : '')]));
  };
  $('#list').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    cur = b.dataset.k;
    history.replaceState(null, '', '#' + cur);
    $('#list [aria-current]')?.removeAttribute('aria-current');
    b.setAttribute('aria-current', 'true');
    one();
    if (innerWidth < 861) $('#one').scrollIntoView();
  };
  for (const s of ['#q', '#rar', '#var']) $(s).oninput = list;

  const lad = G.ladder.map((m, i) => [i, G.mut[m][0]]);
  $('#u-r').innerHTML = opts(G.rarities.map((r, i) => [i, r]), 3);
  $('#u-a').innerHTML = opts(lad.slice(0, -1), 0);
  $('#u-b').innerHTML = opts(lad.slice(1), 3);
  const calc = () => {
    const r = +$('#u-r').value, a = +$('#u-a').value, b = +$('#u-b').value, n = Math.max(1, Math.min(99, +$('#u-n').value | 0));
    if (b <= a) { $('#u-out').innerHTML = '<p class="sum">Pick a higher variant to upgrade to.</p>'; return; }
    const st = G.ladder.slice(a + 1, b + 1).map(m => [m, G.step[m][r]]), most = Math.max(...st.map(s => s[1]));
    $('#u-out').innerHTML = `<p class="sum"><b>${(st.reduce((t, s) => t + s[1], 0) * n).toLocaleString('en')}</b> chips</p>`
      + st.map(([m, c]) => bar(G.mut[m][0], c / most, G.mut[m][1], c.toLocaleString('en') + (n > 1 ? ` × ${n}` : ''))).join('');
  };
  for (const s of ['#u-r', '#u-a', '#u-b', '#u-n']) $(s).oninput = calc;
  list(); one(); calc();
}
}
