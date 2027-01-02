'use strict';
/* The new document form, its dates and the client picker */

const next = t => S.next[t];
/* Dates: a document is dated from the last one of its type up to today, and an untouched form always means today */
const lastDate = t => S.docs.reduce((m, d) => (d.t == t && d.date > m ? d.date : m), '');
const docDate = d => (d.dd && d.dd <= today() && d.dd >= lastDate(d.t) ? d.dd : today());
const checkDates = () => {
  const n = $('#n-date');
  if (!n) return;
  const t = $('#nf').dataset.t,
    v = n.value,
    l = lastDate(t),
    late = [];
  n.setCustomValidity(v > today() ? txt.errDateFuture : v < l ? `${txt.errDateOrder} (${dt(l)})` : '');
  document.querySelectorAll('.pay:not(.itm)').forEach(e => {
    checkMethod(e);
    const p = e.querySelector('[data-p=date]'),
      check = e.querySelector('[data-p=m]').value == 'check';
    p.setCustomValidity(!check && p.value > v ? txt.errPaidLater : '');
    if (p.value && (p.value.slice(0, 4) < today().slice(0, 4) || p.value < plus(-60))) late.push(dt(p.value));
  });
  const u = $('#n-due');
  if (u) u.setCustomValidity(u.value < v ? txt.errDueEarly : '');
  const w = $('#n-old');
  if (w) w.hidden = !late.length;
  if (w) w.textContent = late.length ? `${txt.oldPayment} ${late.join(', ')}. ${txt.oldPaymentCheck}` : '';
};
const plus = n => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
};
const money = (k, v, l) =>
    `<label class="mny">${l}<span><input data-p="${k}" type="number" inputmode="decimal" min="0.01" step="0.01" required placeholder="0" value="${esc(v || '')}"><b aria-hidden="true">\u20aa</b></span></label>`,
  del = `<button type="button" class="ic" data-a="delpay" aria-label="${txt.removeRow}">${ic('x')}</button>`;
/* Details of a check. Switched off for other methods, so they neither block the form nor travel with it */
const checkRow = p => {
  const on = p.m == 'check',
    known = txt.banks.some(([c]) => c == p.bank),
    i = (k, l, v, n) =>
      `<label>${l}<input data-p="${k}" inputmode="numeric" autocomplete="off" required maxlength="${n}" value="${esc(v || '')}"></label>`;
  return `<fieldset class="chq"${on ? '' : ' hidden disabled'}>${i('no', txt.checkNumber, p.no, 10)}<label>${txt.bankName}<select data-p="bank" required>${opt([['', ''], ...txt.banks.map(([c, l]) => [c, c == 'other' ? l : `${l} (${c})`])], p.bank && !known ? 'other' : p.bank || '')}</select></label><label class="obk"${p.bank && !known ? '' : ' hidden'}>${txt.bankNumber}<input data-p="obank" inputmode="numeric" maxlength="3" value="${esc(p.bank && !known ? p.bank : '')}"></label>${i('br', txt.branch, p.br, 3)}${i('acc', txt.account, p.acc, 10)}</fieldset>`;
};
const readCheck = r => {
  const g = k => r.querySelector(`[data-p=${k}]`).value.trim();
  return { no: g('no'), bank: g('bank') == 'other' ? g('obank') || 'other' : g('bank'), br: g('br'), acc: g('acc') };
};
/* Shows what fits the chosen method */
const checkMethod = r => {
  const on = r.querySelector('[data-p=m]').value == 'check',
    f = r.querySelector('.chq'),
    other = r.querySelector('[data-p=bank]').value == 'other',
    o = r.querySelector('[data-p=obank]'),
    acc = r.querySelector('[data-p=acc]');
  f.hidden = f.disabled = !on;
  o.parentElement.hidden = !other;
  o.required = other;
  acc.setCustomValidity(acc.value ? CHECK.account(acc.value) : '');
  r.querySelector('.pd').textContent = on ? txt.checkDue : txt.paymentDate;
};
const payRow = p =>
  `<div class="pay"><label>${txt.paymentMethod}<select data-p="m">${opt(
    Object.entries(PM).map(([k, v]) => [k, v[1]]),
    p.m,
  )}</select></label><label><span class="pd">${p.m == 'check' ? txt.checkDue : txt.paymentDate}</span><input data-p="date" type="date" required value="${esc(p.date)}"></label>${money('amt', p.amt, txt.amount)}${del}${checkRow(p)}</div>`;
const itRow = p =>
  `<div class="pay itm"><label class="wd">${txt.details}<input data-p="name" required maxlength="60" value="${esc(p.name)}"></label><label>${txt.quantity}<input data-p="qty" type="number" inputmode="decimal" min="0.01" step="0.01" required value="${esc(p.qty)}"></label>${money('price', p.price, txt.unitPrice)}<div class="sumc">${txt.total}<output>${nis(r2(p.qty * p.price))}</output></div>${del}</div>`;
const readDraft = () => {
  const g = i => $('#n-' + i)?.value ?? '',
    t = $('#nf').dataset.t,
    pays = [...document.querySelectorAll('.pay:not(.itm)')].map(r => ({
      m: r.querySelector('[data-p=m]').value,
      date: r.querySelector('[data-p=date]').value,
      amt: r2(r.querySelector('[data-p=amt]').value),
      ...(r.querySelector('[data-p=m]').value == 'check' ? readCheck(r) : {}),
    }));
  const items = [...document.querySelectorAll('.itm')].map(r => ({
    name: r.querySelector('[data-p=name]').value,
    qty: r2(r.querySelector('[data-p=qty]').value),
    price: r2(r.querySelector('[data-p=price]').value),
  }));
  const sub = t == 'r' ? r2(sum(pays)) : r2(items.reduce((a, p) => a + r2(p.qty * p.price), 0)),
    dv = $('#n-dv')?.value ?? '',
    du = $('#n-du')?.value ?? 'n',
    v = r2(Math.max(0, +dv || 0)),
    pct = du == 'p' && v < 100 ? v : 0,
    disc = r2(du == 'p' ? (t == 'r' ? (sub * pct) / (100 - pct) : (sub * pct) / 100) : v);
  return {
    ...S.draft,
    post: $('#n-send') ? $('#n-send').checked : S.draft.post,
    dv,
    du,
    pct,
    disc,
    t,
    items: t == 'd' ? items : S.draft.items,
    c: g('c'),
    desc: g('desc'),
    notes: g('notes'),
    foot: g('foot'),
    pays: t == 'r' ? pays : S.draft.pays,
    amt: t == 'r' ? sub : r2(sub - disc),
    due: t == 'd' ? g('due') : S.draft.due,
    dd: g('date') == today() ? '' : g('date'),
    date: g('date') || today(),
    n: next(t),
  };
};
const blank = () => ({
  t: 'r',
  c: '',
  desc: '',
  amt: '',
  due: plus(14),
  dd: '',
  pays: [{ m: 'bank', date: today(), amt: '' }],
  items: [{ name: '', qty: 1, price: '' }],
  notes: S.me.notes,
  foot: S.me.foot,
  ref: null,
  dv: '',
  du: 'n',
  disc: 0,
  pct: 0,
});
/* The unfinished form is kept in this browser until it is issued, saved or signed out */
const FORM = 'recibo-form',
  remember = () => {
    try {
      S.draft ? localStorage.setItem(FORM, JSON.stringify({ b: S.me.id, d: S.draft })) : localStorage.removeItem(FORM);
    } catch {}
  };
const recall = () => {
  try {
    const x = JSON.parse(localStorage.getItem(FORM));
    if (x?.b == S.me.id && (!x.d.did || S.drafts.some(w => w.id == x.d.did))) S.draft = { ...blank(), ...x.d };
  } catch {}
};
const fresh = f => {
  const d = S.draft;
  if (!d || !(d.desc || d.amt > 0) || (d.ref && !d.touched)) return f();
  after = f;
  dlg(
    `<div class="st"><h2>${txt.unfinishedTitle}</h2><p>${[TN[d.t], cl(d.c).name, d.desc, d.amt > 0 ? nis(d.amt) : ''].filter(Boolean).map(esc).join(', ')}</p><button class="main" data-a="edit">${txt.continueIt}</button><button data-a="startnew">${txt.startNew}</button></div>`,
    1,
  );
};
const sync = () => {
  const was = S.draft.follow || docDate(S.draft),
    dn = $('#n-date')?.value,
    good = dn && dn <= today() && dn >= lastDate($('#nf').dataset.t); // a payment on the document date moves with it
  if (good) {
    if (dn != was)
      document.querySelectorAll('.pay:not(.itm) [data-p=date]').forEach(e => {
        if (e.value == was) e.value = dn;
      });
    S.draft.follow = dn == today() ? '' : dn;
  }
  S.draft = readDraft();
  document.querySelectorAll('.itm').forEach((e, i) => {
    const p = S.draft.items[i];
    e.querySelector('output').textContent = nis(r2(p.qty * p.price));
  });
  S.draft.touched = true;
  S.draft.rid ||= crypto.randomUUID();
  remember();
  const mb = $('#n-mail');
  if (mb && mb.dataset.c != S.draft.c) {
    mb.dataset.c = S.draft.c;
    mb.innerHTML = mailTick(S.draft);
  }
  const t = $('#tot');
  if (t) t.textContent = nis(S.draft.amt);
  const bi = $('#binfo');
  if (bi) bi.textContent = bInfo(S.draft);
  const i = $('#dinfo');
  if (i) i.textContent = dInfo(S.draft);
  checkDates();
  redraw();
};
const bInfo = d => {
  const i = d.ref && S.docs.find(x => x.id == d.ref);
  if (!i) return '';
  const b = bal(i),
    l = r2(b - (d.amt || 0));
  return l > 0
    ? `${txt.balance} ${nis(b)}. ${txt.leftAfter} ${nis(l)}, ${txt.staysOpen}`
    : l < 0
      ? `${txt.overBalance} ${nis(-l)}`
      : txt.closesInvoice;
};
const dInfo = d =>
  d.disc > 0 ? `${txt.beforeDiscount} ${nis(r2(d.amt + d.disc))}, ${txt.discount} ${nis(d.disc)}` : '';
const form = () => {
  const top = $('#nf') ? $('#dlg').scrollTop : 0,
    d = S.draft,
    r = d.t == 'r',
    ref = d.ref && S.docs.find(x => x.id == d.ref);
  dlg(`<form id="nf" data-t="${d.t}" class="st"><div class="row sp"><h1>${r ? txt.receipt : txt.invoice} ${next(d.t)}</h1><button type="button" class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><div class="grid"><div class="st">${d.from ? `<p class="mut">${txt.duplicatedFrom} ${esc(d.from)}</p>` : ''}${ref ? `<p class="mut">${txt.byInvoice} ${ref.n}</p>` : `<div class="seg"><button type="button" data-a="type" data-i="r" aria-pressed="${r}">${txt.receipt}</button><button type="button" data-a="type" data-i="d" aria-pressed="${!r}">${txt.invoice}</button></div>`}
 ${cbox('n', txt.client, d.c, 1)}<label>${r ? txt.receiptDate : txt.invoiceDate}<input id="n-date" type="date" required max="${today()}"${lastDate(d.t) ? ` min="${lastDate(d.t)}"` : ''} value="${docDate(d)}"></label><label>${txt.description}<input id="n-desc" required maxlength="70" value="${esc(d.desc)}"></label>
 ${r ? `<div><div class="mut" style="margin-bottom:4px">${txt.whatWasPaid}</div>${d.pays.map(payRow).join('')}<div class="row sp" style="margin-top:8px"><button type="button" class="txt" data-a="addpay">${txt.addPayment}</button><span class="tot">${txt.total} <b id="tot">${nis(sum(d.pays.map(p => ({ amt: +p.amt || 0 }))))}</b></span></div><p class="warn" id="n-old" hidden></p>${ref ? `<p class="mut" id="binfo">${bInfo(d)}</p>` : ''}</div>` : `<div>${d.items.map(itRow).join('')}<div class="row sp" style="margin-top:8px"><button type="button" class="txt" data-a="addpay">${txt.addRow}</button><span class="tot">${txt.total} <b id="tot">${nis(r2(d.items.reduce((a, p) => a + r2(p.qty * p.price), 0) - (d.disc || 0)))}</b></span></div></div><label>${txt.payBy}<input id="n-due" type="date" required value="${esc(d.due)}"></label>`}
 ${
   d.dv !== '' || d.dopen
     ? `<div><div class="row"><label style="flex:1">${txt.discount}<input id="n-dv" type="number" inputmode="decimal" min="0" step="any" value="${esc(d.dv)}"></label><label style="width:84px">&nbsp;<select id="n-du" aria-label="${txt.discountUnit}">${opt(
         [
           ['n', '\u20aa'],
           ['p', '%'],
         ],
         d.du,
       )}</select></label><button type="button" class="ic" style="align-self:end" data-a="undisc" aria-label="${txt.removeDiscount}">${ic('x')}</button></div><p class="mut" id="dinfo">${dInfo(d)}</p></div>`
     : `<div><button type="button" class="txt" data-a="disc">${txt.addDiscount}</button></div>`
 }
 <label>${txt.notes}<textarea id="n-notes" rows="2">${esc(d.notes)}</textarea></label><label>${txt.footer}<textarea id="n-foot" rows="2">${esc(d.foot)}</textarea></label>
 <div class="st" id="n-mail" data-c="${esc(d.c || '')}">${mailTick(d)}</div><div class="row wr"><button class="main">${r ? txt.issueReceipt : txt.issueInvoice}</button><button type="button" data-a="big">${txt.fullSize}</button><button type="button" data-a="keep">${txt.saveDraft}</button></div></div><canvas id="newcv" data-a="big" style="cursor:zoom-in" role="img" aria-label="${txt.documentPreview}"></canvas></div></form>`);
  $('#dlg').className = 'form-doc';
  redraw();
  $('#dlg').scrollTop = top;
  checkClient();
  checkDates();
};
document.addEventListener('keydown', e => {
  if (e.key == 'Enter' && e.target.matches?.('.t[tabindex]')) {
    e.preventDefault();
    e.target.click();
  }
});
document.addEventListener(
  'toggle',
  e => {
    if (e.target.id == 'r-more') rep.open = e.target.open;
  },
  true,
);
/* Client picker: type to search, arrows and Enter to choose */
const cbox = (x, label, val, req) =>
  `<div class="cb" data-x="${x}"><label>${label}<input id="${x}-cq" role="combobox" aria-expanded="false" aria-controls="${x}-cl" aria-autocomplete="list" autocomplete="off"${req ? ' required' : ''} placeholder="${req ? txt.findClient : txt.allClientsOpt}" value="${esc(cl(val).name)}"></label><input type="hidden" id="${x}-c" value="${esc(val)}"><div id="${x}-cl" class="opts" role="listbox" hidden></div></div>`;
const isCb = t => (t.matches?.('.cb [role=combobox]') ? t.closest('.cb').dataset.x : null);
const checkClient = () => {
  const q = $('#n-cq');
  if (q) q.setCustomValidity($('#n-c').value ? '' : txt.pickClient);
};
const lastDoc = () => {
  const m = {};
  for (const d of S.docs) if (!(m[d.c] > d.date)) m[d.c] = d.date;
  return m;
};
const openList = (x, qs) => {
  const w = qs.trim().toLowerCase().split(/\s+/),
    m = lastDoc(),
    paid = x == 'r' && new Set(inc().map(d => d.c)),
    l = S.clients.filter(
      c => (!paid || paid.has(c.id)) && w.every(x => (c.name + ' ' + c.mail + ' ' + c.phone).toLowerCase().includes(x)),
    );
  if (!qs.trim()) l.sort((a, b) => (m[b.id] || '').localeCompare(m[a.id] || ''));
  const b = $(`#${x}-cl`),
    row = (id, n, sub, i) =>
      `<div role="option" id="${x}o${i}" data-a="pick" data-i="${id}" aria-selected="${i == 0 && !!qs.trim()}"><div class="cut">${esc(n)}</div>${sub ? `<div class="mut cut"><bdi>${esc(sub)}</bdi></div>` : ''}</div>`;
  b.innerHTML =
    (x == 'r' && !qs.trim() ? row('', txt.allClientsOpt, '', 'all') : '') +
      l
        .slice(0, 60)
        .map((c, i) => row(c.id, c.name, c.phone || c.mail, i))
        .join('') || `<p class="mut">${txt.noClients}</p>`;
  b.hidden = false;
  b.scrollTop = 0;
  $(`#${x}-cq`).setAttribute('aria-expanded', 'true');
};
const closeList = x => {
  const b = $(`#${x}-cl`);
  if (!b || b.hidden) return;
  b.hidden = true;
  const q = $(`#${x}-cq`);
  q.setAttribute('aria-expanded', 'false');
  q.value = cl($(`#${x}-c`).value).name;
  checkClient();
};
document.addEventListener('focusin', e => {
  const x = isCb(e.target);
  if (x) {
    e.target.select();
    openList(x, '');
  }
});
document.addEventListener('focusout', e => {
  const x = isCb(e.target);
  if (x) closeList(x);
});
document.addEventListener('mousedown', e => {
  const x = isCb(e.target);
  if (e.target.closest('.opts')) e.preventDefault();
  else if (x && $(`#${x}-cl`).hidden) openList(x, '');
});
document.addEventListener('keydown', e => {
  const x = isCb(e.target);
  if (!x) return;
  const b = $(`#${x}-cl`),
    o = [...b.querySelectorAll('[role=option]')],
    i = o.findIndex(x => x.ariaSelected == 'true');
  if (e.key == 'ArrowDown' || e.key == 'ArrowUp') {
    e.preventDefault();
    if (b.hidden) return openList(x, '');
    if (!o.length) return;
    const n = (i + (e.key == 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + o.length) % o.length;
    o.forEach((x, k) => (x.ariaSelected = String(k == n)));
    o[n].scrollIntoView({ block: 'nearest' });
    e.target.setAttribute('aria-activedescendant', o[n].id);
  } else if (e.key == 'Enter' && !b.hidden) {
    e.preventDefault();
    if (i >= 0) A.pick(o[i].dataset.i, o[i]);
  } else if (e.key == 'Escape' && !b.hidden) {
    e.preventDefault();
    e.stopPropagation();
    closeList(x);
  }
});
const newDoc = (c, t) => {
  if (!S.clients.length) {
    A.client();
    toast(txt.addClientFirst);
    return;
  }
  if (c || !S.draft || S.draft.ref || S.draft.did) S.draft = { ...blank(), ...(c ? { c } : {}) };
  if (t) S.draft.t = t;
  form();
};
