'use strict';
/* Small helpers: text, colours, dates, money */

/* The number after ?v= in index.html, so the page always tells which version the browser really runs */
const VERSION = new URL(document.currentScript.src).searchParams.get('v');
const txt = window.TEXT;
/* Interface theme: kept in this browser only */
const THEMES = {
  sea: ['#0b4654', '#5fb8c4', '#ff7a62'],
  citrus: ['#ffcb2e', '#1f7a4d', '#e8502a'],
  darkroom: ['#3a0f10', '#a8483b', '#ffb199'],
  clean: ['#f7f7f5', '#141413', '#b4321e'],
};
const theme = () => document.documentElement.dataset.theme,
  setTheme = k => {
    document.documentElement.dataset.theme = THEMES[k] ? k : 'sea';
  };
{
  let k;
  try {
    k = localStorage.getItem('recibo-theme');
  } catch {}
  setTheme(k);
}
const $ = s => document.querySelector(s),
  esc = v =>
    String(v ?? '').replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
const M = txt.months;
const nis = n =>
    n < 0
      ? `\u2066-${nis(-n)}\u2069`
      : '₪' +
        Number(n).toLocaleString('en-US', {
          minimumFractionDigits: Math.round(n * 100) % 100 ? 2 : 0,
          maximumFractionDigits: 2,
        }),
  dt = d => d.split('-').reverse().join('/');
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem' }).format(new Date()); // the server uses Israel time too
const PM = {
  bank: [txt.bankShort, txt.bank],
  bit: [txt.bit, txt.bit],
  paybox: [txt.paybox, txt.paybox],
  cash: [txt.cash, txt.cash],
  card: [txt.cardShort, txt.card],
  check: [txt.check, txt.check],
  paypal: [txt.paypal, txt.paypal],
  other: [txt.other, txt.other],
};
const P = {
    home: 'M4 11l8-7 8 7v9H4z',
    docs: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7',
    open: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
    clients: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c0-4 4-6 8-6s8 2 8 6',
    report: 'M5 20V11M12 20V4M19 20v-6',
    details: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
    gear: 'M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM19.400 13.500l1.800 1.300-1.900 3.300-2.100-.8a7 7 0 01-2.600 1.500l-.4 2.200h-3.800l-.4-2.200a7 7 0 01-2.600-1.500l-2.100.8-1.900-3.300 1.800-1.300a7 7 0 010-3L2.800 9.200l1.900-3.300 2.100.8a7 7 0 012.600-1.500l.4-2.200h3.800l.4 2.200a7 7 0 012.600 1.500l2.100-.8 1.900 3.300-1.800 1.300a7 7 0 010 3z',
    up: 'M12 19V5M6 11l6-6 6 6',
    down: 'M12 5v14M6 13l6 6 6-6',
    cbars: 'M6 20V10M12 20V4M18 20v-7',
    cline: 'M4 16l5-6 5 4 6-8',
    ccum: 'M4 19c8 0 12-4 16-14',
    x: 'M6 6l12 12M18 6L6 18',
    dots: 'M12 5h.01M12 12h.01M12 19h.01',
  },
  ic = k => `<svg class="i k-${k}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
const r2 = v => Math.round(+((+v || 0) * 100).toPrecision(12)) / 100; // toPrecision hides binary noise such as 52.4999
const TN = { r: txt.receipt, d: txt.invoice };
const fill = (s, d) =>
  s
    .replaceAll(txt.placeholders.name, who(d).name)
    .replaceAll(txt.placeholders.type, TN[d.t])
    .replaceAll(txt.placeholders.number, d.n)
    .replaceAll(txt.placeholders.total, nis(d.amt))
    .replaceAll(txt.placeholders.description, d.desc)
    .replaceAll(txt.placeholders.business, S.me.name);
