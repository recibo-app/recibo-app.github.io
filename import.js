'use strict';
/* Reads income reports and client lists */

let found = null;
const parseCsv = t => {
  const o = [];
  let w = [],
    v = '',
    Q = false;
  t = t.replace(/^\ufeff/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (Q) {
      if (c == '"') {
        if (t[i + 1] == '"') {
          v += c;
          i++;
        } else Q = false;
      } else v += c;
    } else if (c == '"') Q = true;
    else if (c == ',') {
      w.push(v);
      v = '';
    } else if (c == '\n') {
      w.push(v.replace(/\r$/, ''));
      if (w.length > 1) o.push(w);
      w = [];
      v = '';
    } else v += c;
  }
  if (v || w.length) {
    w.push(v);
    if (w.length > 1) o.push(w);
  }
  return o;
};
const unzip = async b => {
  const v = new DataView(b),
    o = [];
  let e = b.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) != 0x06054b50) e--;
  if (e < 0) throw 0;
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i--;) {
    const m = v.getUint16(p + 10, true),
      z = v.getUint32(p + 20, true),
      nl = v.getUint16(p + 28, true),
      h = v.getUint32(p + 42, true),
      name = new TextDecoder().decode(new Uint8Array(b, p + 46, nl));
    if (name.endsWith('.csv')) {
      const st = h + 30 + v.getUint16(h + 26, true) + v.getUint16(h + 28, true),
        raw = new Blob([new Uint8Array(b, st, z)]);
      o.push(
        await (
          m ? new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))) : new Response(raw)
        ).text(),
      );
    }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return o;
};
let foundClients = null;
const readClients = async f => {
  const b = await f.arrayBuffer(),
    [h = [], ...rows] = parseCsv(decode(b)),
    K = Object.fromEntries(Object.entries(txt.clientColumns).map(([k, l]) => [k, h.indexOf(l)]));
  const miss = Object.keys(K).filter(k => K[k] < 0);
  if (miss.length)
    return {
      why:
        miss.length == Object.keys(K).length
          ? txt.importWrongFile
          : `${txt.importMissing} ${miss.map(k => txt.clientColumns[k]).join(', ')}`,
    };
  const clean = x =>
      String(x || '')
        .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    tel = x => (/^[\d\-+ ().]{5,40}$/.test(x) ? x : '');
  return rows
    .map(w => ({
      key: clean(w[K.key]),
      name: clean(w[K.name]),
      email: clean(w[K.email])
        .split(',')
        .map(x => x.trim())
        .filter(x => /^\S+@\S+\.\S+$/.test(x))
        .join(','),
      phone: tel(clean(w[K.phone])) || tel(clean(w[K.mobile])),
    }))
    .filter(c => c.key && c.name);
};
/* Excel may save Hebrew in the old Windows encoding */
const decode = b => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return new TextDecoder('windows-1255').decode(b);
  }
};
const isDay = x => {
  const d = new Date(x + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) == x;
};
/* Reads an income report. The answer is the receipts with a list of the bad ones, or `why` the file does not fit */
const IMPORT_NEEDS = ['number', 'type', 'date', 'method', 'client', 'amount'];
const readImport = async f => {
  const b = await f.arrayBuffer(),
    u = new Uint8Array(b),
    list = u[0] == 80 && u[1] == 75 ? await unzip(b) : [decode(b)];
  let why = '',
    other = 0,
    skip = 0;
  const docs = new Map(),
    cs = new Map(),
    bad = new Map();
  if (!list.length) return { why: txt.importNotCsv };
  for (const t of list) {
    const [h = [], ...rows] = parseCsv(t),
      K = Object.fromEntries(Object.entries(txt.importColumns).map(([k, l]) => [k, h.indexOf(l)])),
      miss = IMPORT_NEEDS.filter(k => K[k] < 0);
    if (miss.length) {
      other++;
      why ||=
        miss.length == IMPORT_NEEDS.length
          ? txt.importWrongFile
          : `${txt.importMissing} ${miss.map(k => txt.importColumns[k]).join(', ')}`;
      continue;
    }
    const iso = x => {
        const d = /^\d\d\/\d\d\/\d{4}$/.test(x) ? x.split('/').reverse().join('-') : '';
        return d && isDay(d) ? d : null;
      },
      here = new Map();
    rows.forEach((w, i) => {
      if (w[K.type] != '400') {
        skip++;
        return;
      }
      const n = +w[K.number],
        date = iso(w[K.date]),
        amt = r2(w[K.amount]),
        pt = (w[K.paymentName] || '').toLowerCase(),
        okN = Number.isInteger(n) && n > 0 && n < 2 ** 31;
      const wrong = !okN ? txt.badNumber : !date ? txt.badDate : !amt || isNaN(+w[K.amount]) ? txt.badAmount : '';
      if (wrong) {
        bad.set(okN ? n : 'row' + i, { l: okN ? `${txt.receipt} ${n}` : `${txt.fileRow} ${i + 2}`, v: wrong });
        return;
      }
      const key = w[K.clientKey] || w[K.client];
      cs.set(key, { key, name: w[K.client] || txt.noName });
      let d = here.get(n);
      if (!d)
        here.set(
          n,
          (d = {
            n,
            date,
            key,
            desc: w[K.description],
            amt: 0,
            pays: [],
            url: /^https:\/\/api\.greeninvoice\.co\.il\//.test(w[K.url]) ? w[K.url] : '',
          }),
        );
      d.pays.push({
        m:
          pt == 'bit'
            ? 'bit'
            : pt == 'paybox'
              ? 'paybox'
              : { 1: 'cash', 2: 'check', 3: 'card', 4: 'bank', 5: 'paypal' }[w[K.method]] || 'other',
        date: iso(w[K.paidOn]) || date,
        amt,
      });
      d.amt = r2(d.amt + amt);
    });
    // a ZIP can hold several reports: the same receipt in two of them counts once, and two different ones stop the import
    for (const d of here.values()) {
      const was = docs.get(d.n);
      if (!d.amt) bad.set(d.n, { l: `${txt.receipt} ${d.n}`, v: txt.badAmount });
      else if (was && JSON.stringify(was) != JSON.stringify(d))
        bad.set(d.n, { l: `${txt.receipt} ${d.n}`, v: txt.badTwice });
      docs.set(d.n, d);
    }
  }
  if (docs.size || bad.size)
    return docs.size > 5000
      ? { why: txt.importTooBig }
      : { docs: [...docs.values()], clients: [...cs.values()], skip, other, bad: [...bad.values()] };
  return { why: other == list.length ? why : txt.importEmpty };
};
const pairs = l =>
  `<div class="list">${l.map(([a, b]) => `<div class="hb" style="grid-template-columns:1fr auto"><span>${a}</span><span>${b}</span></div>`).join('')}</div>`;
/* Why a file was stopped: the reason, up to 20 of the rows, and what to do */
const stopped = (title, rows, how) =>
  `<p class="x"><b>${title}</b></p>${rows.length ? pairs(rows.slice(0, 20)) : ''}${rows.length > 20 ? `<p>${txt.importFutureMore} ${rows.length - 20}</p>` : ''}${how.map(t => `<p>${t}</p>`).join('')}`;
const unfit = (why, cols) => stopped(txt.importUnfit, [], [esc(why), `${txt.importNeeds} ${cols.map(esc).join(', ')}`]);
