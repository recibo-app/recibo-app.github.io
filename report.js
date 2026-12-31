'use strict';
/* The income report: filters, sums and titles */

/* Income report. Works on single payments, so a split receipt is counted under each method it was paid with */
const rep = { y: null, p: '', by: 'receipt', c: '', m: '', q: '', basis: 'doc', list: true, f: '', t: '' };
const share = (v, all) => (v > 0 && v <= all ? Math.round((v / all) * 100) + '%' : ''); // a share has no meaning beside negative amounts
const pct = (v, p) => {
  if (!(p > 0)) return '';
  const c = Math.round((v / p - 1) * 100);
  return `<span class="mut">\u2066${c > 0 ? '+' : ''}${c}%\u2069</span>`;
};
const repSpan = () => {
  if (rep.y == 'all') return ['0000-01-01', '9999-12-31'];
  if (rep.p == 'x') return [rep.f, rep.t];
  const [k, n] = rep.p.split('-'),
    z = { m: 1, b: 2, q: 3, h: 6 }[k],
    a = z ? (n - 1) * z + 1 : 1,
    w = x => rep.y + '-' + String(x).padStart(2, '0');
  return [w(a) + '-01', w(z ? a + z - 1 : 12) + '-31'];
};
const yearBack = d => d.slice(0, 4) - 1 + d.slice(4);
/* A client or payment method keeps its colour in every view; months take the colour of their quarter */
const hue = (by, k) => {
  const i =
    by == 'client'
      ? byClient(inc()).findIndex(c => c.i == k)
      : by == 'method'
        ? Object.keys(PM).indexOf(k)
        : k.length == 4
          ? +k
          : Math.floor((k.slice(5) - 1) / 3);
  return `var(--c${(Math.max(0, i) % 6) + 1})`;
};
const repRows = (f, t) => {
  const o = [],
    w = rep.q.trim().toLowerCase();
  for (const d of inc()) {
    if ((rep.c && d.c != rep.c) || (w && !d.desc.toLowerCase().includes(w))) continue;
    for (const p of d.pays) {
      const date = rep.basis == 'paid' ? p.date : d.date;
      if ((!rep.m || p.m == rep.m) && date >= f && date <= t) o.push({ d, m: p.m, amt: p.amt, date, paid: p.date });
    }
  }
  return o.sort((a, b) => a.date.localeCompare(b.date) || a.d.n - b.d.n);
};
const repData = () => {
  const [f, t] = repSpan(),
    rows = repRows(f, t),
    all = rep.y == 'all',
    cross = f.slice(0, 4) != t.slice(0, 4),
    old = all
      ? []
      : repRows(yearBack(f), yearBack(t > today() ? today() : t)).map(x => ({
          ...x,
          date: x.date.slice(0, 4) - -1 + x.date.slice(4),
        }));
  const key = {
      month: x => x.date.slice(0, all ? 4 : 7),
      client: x => x.d.c,
      method: x => x.m,
      receipt: x => x.d.id,
    }[rep.by],
    name = {
      month: x => (all ? x.date.slice(0, 4) : M[+x.date.slice(5, 7) - 1] + (cross ? ' ' + x.date.slice(0, 4) : '')),
      client: x => who(x.d).name,
      method: x => PM[x.m][1],
      receipt: x => x.d.n,
    }[rep.by],
    g = {};
  for (const x of rows) {
    const k = key(x);
    g[k] ||= { k, n: name(x), v: 0, ids: new Set() };
    g[k].v += x.amt;
    g[k].ids.add(x.d.id);
  }
  if (rep.by != 'receipt')
    for (const x of old) {
      const k = key(x);
      if (rep.by == 'month' || g[k]) {
        g[k] ||= { k, n: name(x), v: 0, ids: new Set() };
        g[k].p = (g[k].p || 0) + x.amt;
      }
    }
  const l = Object.values(g).map(x => ({ ...x, v: r2(x.v), p: x.p && r2(x.p), c: x.ids.size }));
  l.sort(rep.by == 'month' ? (a, b) => a.k.localeCompare(b.k) : (a, b) => b.v - a.v);
  const by = {};
  for (const x of rows) {
    by[x.d.id] ||= { ...x.d, amt: 0, date: x.date, pays: [] };
    by[x.d.id].amt = r2(by[x.d.id].amt + x.amt);
    by[x.d.id].pays.push({ m: x.m, date: x.date, amt: x.amt });
  }
  return {
    rows,
    g: l,
    total: r2(sum(rows)),
    count: new Set(rows.map(x => x.d.id)).size,
    prev: r2(sum(old)),
    docs: Object.values(by).sort((a, b) => b.date.localeCompare(a.date) || b.n - a.n),
  };
};
const repPeriod = short => {
  if (rep.y == 'all') return txt.allYears;
  if (rep.p == 'x') return `${dt(rep.f)} ${txt.until} ${dt(rep.t)}`;
  const [k, n] = rep.p.split('-');
  const p = !k
    ? ''
    : k == 'm'
      ? M[n - 1]
      : k == 'b'
        ? `${M[n * 2 - 2]}-${M[n * 2 - 1]}`
        : `${k == 'q' ? txt.quarter : txt.half} ${n}`;
  return short ? p : (p ? p + ' ' : '') + rep.y;
};
const repTitle = () => `${txt.income} ${repPeriod()}`;
const repSub = () =>
  [
    rep.by == 'month' && rep.y == 'all' ? txt.byYearSub : txt.repSub[rep.by],
    rep.c && cl(rep.c).name,
    rep.m && PM[rep.m][1],
    rep.q && `"${rep.q}"`,
    rep.basis == 'paid' && txt.byPaidDate,
  ]
    .filter(Boolean)
    .join(', ');
const repFile = () =>
  `income-${rep.p == 'x' ? rep.f + '_' + rep.t : rep.y + (rep.p ? '-' + rep.p.replace('-', '') : '')}-${rep.by}`;
