'use strict';
/* Lists, charts, the exempt dealer ceiling and the numbering check */

const V = {
  home: txt.home,
  docs: txt.documents,
  open: txt.charges,
  clients: txt.clients,
  report: txt.report,
  details: txt.myDetails,
};
const shift = (m, n) => {
  const d = new Date(+m.slice(0, 4), +m.slice(5) - 1 + n, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
};
const months = (f, t) => {
  const l = [];
  for (let m = f; m <= t && l.length < 600; m = shift(m, 1)) l.push(m);
  return l;
};
const range = () => {
  const n = today().slice(0, 7),
    y = n.slice(0, 4),
    p = (S.hp ??= years().includes(+y) ? 'ytd' : 'm12');
  if (p[0] == 'y' && p != 'ytd') return [p.slice(1) + '-01', p.slice(1) + '-12'];
  if (p == 'x') {
    let f = S.hf || y + '-01',
      t = S.ht || n;
    return f > t ? [t, f] : [f, t];
  }
  return {
    ytd: [y + '-01', n],
    cur: [n, n],
    prev: [shift(n, -1), shift(n, -1)],
    m3: [shift(n, -2), n],
    m6: [shift(n, -5), n],
    m12: [shift(n, -11), n],
    all: [Math.min(...years()) + '-01', n],
  }[p];
};
const cid = () => {
  const m = /^#client-(.+)$/.exec(location.hash);
  return m && S.clients.some(c => c.id == m[1]) ? m[1] : null;
};
const view = () => (cid() ? 'client' : V[location.hash.slice(1)] ? location.hash.slice(1) : 'home');
const opt = (l, v) =>
  l.map(([a, b]) => `<option value="${esc(a)}"${a == v ? ' selected' : ''}>${esc(b)}</option>`).join('');
const item = d => {
  const o = d.st == 'open',
    b = o ? bal(d) : d.amt,
    late = o && d.due < today();
  return `<div class="it dd"><div class="day" data-a="view" data-i="${d.id}"><b>${+d.date.slice(8)}</b><span>${txt.monthsShort[mon(d) - 1]}</span></div><div class="t" role="button" tabindex="0" data-a="view" data-i="${d.id}"><div class="cut">${cid() ? esc(d.desc || TN[d.t]) : !S.clients.some(c => c.id == d.c) ? esc(who(d).name) : `<span class="go" data-a="hist" data-i="${d.c}">${esc(who(d).name)}</span>`}</div><div class="mut cut">${lacks(d).length ? `<span class="x">${txt.noKept}</span>, ` : ''}${mailFailed(d) ? `<span class="x">${txt.mailNotSent}</span>, ` : ''}${late ? '<span class="x">' + txt.overdue + '</span>, ' : ''}${o && b < d.amt ? `${txt.balanceOf} ${nis(d.amt)}, ` : ''}${d.t == 'r' ? txt.receipt : txt.invoiceShort} ${d.n}${d.date.slice(0, 4) == today().slice(0, 4) ? '' : ', ' + d.date.slice(0, 4)}${cid() ? '' : ', ' + esc(d.desc)}</div></div><div class="e"><div>${nis(b)}</div>${o ? `<button class="txt" data-a="rcpt" data-i="${d.id}">${txt.issueReceipt}</button>` : `<span class="mut">${d.st == 'cancel' ? txt.cancelled : d.t == 'd' ? txt.paid : d.pays.length > 1 ? txt.splitPayment : PM[d.pays[0].m][0]}</span>`}</div><button class="ic" data-a="menu" data-i="${d.id}" aria-label="${txt.actions}">${ic('dots')}</button></div>`;
};
/* Long lists are shown 20 at a time; any change of filter goes back to the first page */
const PAGE = 20;
let pg = 0,
  pgKey = '';
const paged = (key, a, draw) => {
  if (key != pgKey) {
    pgKey = key;
    pg = 0;
  }
  const n = Math.ceil(a.length / PAGE);
  pg = Math.max(0, Math.min(pg, n - 1));
  return (
    draw(a.slice(pg * PAGE, (pg + 1) * PAGE)) +
    (n > 1
      ? `<div class="pager"><button data-a="page" data-i="-1"${pg ? '' : ' disabled'}>${txt.previous}</button><span class="mut">${pg * PAGE + 1}-${Math.min(a.length, (pg + 1) * PAGE)} ${txt.of} ${a.length}</span><button data-a="page" data-i="1"${pg < n - 1 ? '' : ' disabled'}>${txt.next}</button></div>`
      : '')
  );
};
const lst = (a, t) => (a.length ? `<div class="list">${a.map(item).join('')}</div>` : none(t));
const draftList = w =>
  `<div class="list">${w.map(({ id, data: d }) => `<div class="it"><div class="t" role="button" tabindex="0" data-a="draft" data-i="${id}"><div class="cut">${esc(cl(d.c).name || txt.noClientYet)}</div><div class="mut cut">${txt.draft}, ${TN[d.t]}${d.desc ? ', ' + esc(d.desc) : ''}</div></div><div class="e"><div>${nis(d.amt || 0)}</div></div><button class="ic" data-a="askdrop" data-i="${id}" aria-label="${txt.deleteDraft}">${ic('x')}</button></div>`).join('')}</div>`;
const fact = (l, v) => `<div><dt>${l}</dt><dd>${v}</dd></div>`,
  hd = (t, x = '') => `<div class="row sp hd"><h2>${t}</h2>${x}</div>`;
/* Charts: bars, line or running total, each with last year when there is data for it */
let so = { k: 'name', d: 1 };
let kind = 'bars';
try {
  kind = localStorage.getItem('recibo-chart') || kind;
} catch {}
if (!['bars', 'line', 'cum'].includes(kind)) kind = 'bars';
let compare = true;
try {
  compare = localStorage.getItem('recibo-compare') != 'off';
} catch {}
const pastYear = (f, t) => {
  const a = shift(f, -12),
    b = shift(t, -12),
    y = +a.slice(0, 4) == +b.slice(0, 4) ? a.slice(0, 4) : txt.yearBefore,
    end = t == today().slice(0, 7) ? b + today().slice(7) : b + '-31',
    docs = inc().filter(d => d.date >= a && d.date <= end);
  return sum(docs) > 0 ? { y, docs, sum: sum(docs) } : null;
};
/* When the comparison is off the line keeps its place, so nothing moves */
const versus = (now, p, off) => {
  const c = Math.round((now / p.sum - 1) * 100);
  const line = fact(
    `${txt.sameTimeIn} ${p.y}`,
    `${nis(p.sum)} <span class="mut">\u2066${c > 0 ? '+' : ''}${c}%\u2069</span>`,
  );
  return off ? line.replace('<div', '<div class="off"') : line;
};
/* `had` is the year that can be compared with. Without data for it there is no button */
const chart = (bars, on, past, had) => {
  let a = bars.map(b => b.v),
    z = bars.map(b => b.p || 0); // the scale counts last year also when it is hidden, so the bars stay in place
  if (kind == 'cum') {
    const run = l => {
      let t = 0;
      return l.map(v => r2((t += v)));
    };
    a = run(a);
    z = run(z);
  }
  const top = Math.max(...a, ...z, 1);
  z = past && z;
  const mx = top,
    n = bars.length,
    line = (l, c) =>
      `<polyline class="${c}" points="${l.map((v, i) => `${((i + 0.5) / n) * 100},${100 - (Math.max(0, v) / mx) * 100}`).join(' ')}"/>`,
    two = bars.some(b => String(b.l).includes('<br>'));
  return `<div class="cw"><div class="row sp ch">${had ? `<button class="past" data-a="compare" aria-pressed="${compare}" aria-label="${txt.compareWith}${had}" title="${compare ? txt.compareOff : txt.compareWith + had}"><u></u>${had}</button>` : '<span></span>'}<div class="kinds">${['bars', 'line', 'cum'].map(k => `<button class="ic" data-a="kind" data-i="${k}" aria-pressed="${k == kind}" aria-label="${txt.chartKinds[k]}" title="${txt.chartKinds[k]}">${ic('c' + k)}</button>`).join('')}</div></div>
 <div class="chart${n > 14 ? ' many' : ''}${kind == 'bars' ? '' : ' ln'}${two ? ' two' : ''}">${kind == 'bars' ? '' : `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${z ? line(z, 'pl') : ''}${line(a, 'nl')}</svg>`}${bars.map((b, i) => `<button data-a="month" data-i="${b.k}" class="${on(b) ? 'now' : ''}" aria-label="${b.n} ${nis(a[i])}${z ? `, ${past.y} ${nis(z[i])}` : ''}" title="${b.n} ${nis(a[i])}${z ? `, ${past.y} ${nis(z[i])}` : ''}"><span>${a[i] ? `\u2066${(a[i] / 1000).toFixed(1)}\u2069` : ''}</span><i style="height:${(Math.max(0, a[i]) / mx) * 72}%"></i>${z && kind == 'bars' && z[i] > 0 ? `<u style="bottom:calc(var(--lb) + ${(z[i] / mx) * 72}%)"></u>` : ''}<span>${b.l}</span></button>`).join('')}</div></div>`;
};
const byClient = a => {
  const by = {};
  for (const d of a) {
    by[d.c] ||= { i: d.c, n: who(d).name, v: 0 };
    by[d.c].v += d.amt;
  }
  return Object.values(by).sort((x, y) => y.v - x.v);
};
const tops = l =>
  `<div class="tops">${l
    .map(c => {
      const e = c.i ? 'button' : 'div';
      return `<${e}${c.i ? ` data-a="hist" data-i="${c.i}"` : ''}><span class="row sp"><span class="cut">${esc(c.n)}</span><span>${nis(r2(c.v))}</span></span><i style="width:${Math.max(3, (c.v / l[0].v) * 100)}%"></i></${e}>`;
    })
    .join('')}</div>`;
const none = t => `<p class="mut">${t}</p>`;
/* Exempt dealer ceiling. A new year uses the last published one until its own is added here */
const CEILING = { 2024: 120000, 2025: 120000, 2026: 122833 };
const ceiling = () => {
  const y = today().slice(0, 4),
    k = CEILING[y] ? y : Math.max(...Object.keys(CEILING)),
    max = CEILING[k],
    v = r2(sum(inY(y))),
    left = r2(max - v),
    p = (v / max) * 100;
  return `<div class="ceil${p >= 85 ? ' near' : ''}"><div class="row sp"><span>${txt.ceiling} ${y}</span><span>${Math.floor(p)}%</span></div><i><u style="width:${Math.min(100, p)}%"></u></i><p class="mut">${left >= 0 ? `${txt.ceilingLeft} ${nis(left)} ${txt.of} ${nis(max)}` : `${txt.ceilingOver}${nis(-left)}`}${k == y ? '' : `. ${txt.ceilingBasis} ${k}`}</p></div>`;
};
/* Numbering check: every number between the first and the last document has to exist, cancelled ones included */
const gaps = t => {
  const l = S.docs
      .filter(d => d.t == t)
      .map(d => d.n)
      .sort((a, b) => a - b),
    o = [];
  l.forEach((n, i) => {
    if (i && n - l[i - 1] > 1) o.push([l[i - 1] + 1, n - 1]);
  });
  return {
    l,
    o,
    n: o.reduce((s, [a, b]) => s + b - a + 1, 0),
    x: S.docs
      .filter(d => d.t == t && d.st == 'cancel')
      .map(d => d.n)
      .sort((a, b) => a - b),
  };
};
