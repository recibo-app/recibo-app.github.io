'use strict';
/* Field checks and missing business details */

const locked = t => (!S.me.test && S.docs.some(d => d.t == t && !d.imp) ? ' disabled' : '');
/* Field checks: each returns the message to show, or nothing when the value makes sense */
const idOk = v =>
  [...v].reduce((s, c, i) => {
    const n = c * ((i % 2) + 1);
    return s + (n > 9 ? n - 9 : n);
  }, 0) %
    10 ==
    0 &&
  (S.me.test || +v > 0); // the official check digit; all zeros only in a test business
const digits = v => v.replace(/[\s().-]/g, '').replace(/^(\+|00)972/, '0');
const mailOk = v => /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i.test(v),
  mobile = v => (/^05\d{8}$/.test(digits(v)) ? '' : txt.badMobile);
const CHECK = {
  name: v => (/\p{L}.*\p{L}/u.test(v) ? '' : txt.badName),
  num: v => (!/^\d{9}$/.test(v) ? txt.badTaxLength : idOk(v) ? '' : txt.badTaxDigit),
  phone: v => (/^(0[57]\d{8}|0[23489]\d{7}|1[578]00\d{6}|\*\d{4})$/.test(digits(v)) ? '' : txt.badPhone),
  mail: v => (mailOk(v) ? '' : txt.badMail),
  cto: v => (mailOk(v) ? '' : txt.badMail),
  addr: v =>
    v.split(/[\s,]+/).filter(w => /\p{L}/u.test(w)).length > 1 && v.match(/\p{L}/gu).length > 4 ? '' : txt.badAddress,
  branch: v => (/^\d{1,3}$/.test(v) ? '' : txt.badBranch),
  account: v => (/^\d{4,10}$/.test(v.replace(/[-\/\s]/g, '')) ? '' : txt.badAccount),
  bit: mobile,
  paybox: mobile,
  cphone: v => (/^\+?\d{9,15}$/.test(digits(v)) ? '' : txt.badPhone),
  cmail: v => (v.split(',').every(x => mailOk(x.trim())) ? '' : txt.badMail),
};
const checkKey = t => {
  const m = /^(me|mf|pf|mp|c)-(\w+)$/.exec(t.id || ''),
    k = m && (m[1] == 'c' ? 'c' : '') + m[2];
  return CHECK[k] ? k : null;
};
const mark = (t, msg) => {
  let e = t.parentElement.querySelector('.fe');
  if (!e) {
    if (!msg) return t.setAttribute('aria-invalid', false);
    e = document.createElement('span');
    e.className = 'fe';
    e.id = t.id + '-e';
    t.after(e);
    t.setAttribute('aria-describedby', e.id);
  }
  e.textContent = msg;
  t.setAttribute('aria-invalid', !!msg);
};
const check = t => {
  const k = checkKey(t),
    v = t.value.trim(),
    msg = k && v ? CHECK[k](v) : '';
  if (k) mark(t, msg);
  return !msg;
};
/* Checks the given fields, shows what is wrong next to each and stops there */
const allGood = ids => {
  const bad = ids.map(i => $('#' + i)).filter(t => t && !check(t));
  if (!bad.length) return true;
  bad[0].focus();
  toast(txt.fixFields);
  return false;
};
document.addEventListener('focusout', e => {
  const t = e.target;
  if (!checkKey(t)) return;
  if (/^(me|pf)-/.test(t.id) || e.relatedTarget?.matches('input,select,textarea')) {
    check(t);
    if (!t.value.trim() && NEED[t.dataset.k]) t.setAttribute('aria-invalid', true);
  }
}); // in a dialog the button must not move under the finger
const NEED = Object.fromEntries(['name', 'num', 'phone', 'mail', 'addr'].map(k => [k, v => v && !CHECK[k](v)]));
const missing = () => Object.keys(NEED).filter(k => !NEED[k](String(S.me[k] || '').trim()));
/* Missing details never block writing a document; they are asked for in place, just before issuing */
const LABEL = { name: txt.businessName, num: txt.taxId, phone: txt.phone, mail: txt.email, addr: txt.address };
const ready = t => {
  const k = missing(),
    pay = t == 'd' && !S.me.bank;
  if (!k.length && !pay) return true;
  dlg(
    `<form id="mf" class="st"><h2>${txt.missingTitle}</h2><p class="mut">${txt.missingHint}</p>${k.map(k => `<label>${LABEL[k]}<input id="mf-${k}" required value="${esc(S.me[k])}"${k == 'num' ? ' inputmode="numeric" maxlength="9"' : k == 'mail' ? ' type="email"' : ''}></label>`).join('')}${pay ? `<h2>${txt.bankDetails}</h2>${payFields('mp')}` : ''}<button class="main">${txt.saveAndContinue}</button><button type="button" data-a="edit">${txt.backToEdit}</button></form>`,
    1,
  );
  return false;
};
const fillMissing = async b => {
  if (!allGood([...missing().map(k => 'mf-' + k), ...PF.map(k => 'mp-' + k)])) return;
  const o = {};
  for (const k of missing()) o[k] = $('#mf-' + k).value.trim();
  if ($('#mp-bank')) {
    const pf = readPay('mp');
    try {
      if (!payLine(pf).line) return toast(txt.errPayDetails);
    } catch {
      return;
    }
    o.pf = pf;
  }
  edit(o);
  if (missing().length) {
    discard();
    return toast(txt.errDetails);
  }
  await saveThen(() => previewDraft(), b);
  if (orig && !$('#rf')) discard();
};
const readPay = x => Object.fromEntries(PF.map(k => [k, $(`#${x}-${k}`).value.trim()]).filter(([, v]) => v));
const payFields = (x = 'pf') => {
  const p = S.me.pf,
    i = (k, l, t = '') =>
      `<label style="flex:1;min-width:0">${l}<input id="${x}-${k}" maxlength="40" ${t} value="${esc(p[k] || '')}"></label>`,
    n = 'inputmode="numeric"';
  return `<label>${txt.bankName}<select id="${x}-bank">${opt([['', ''], ...txt.banks.map(([c, l]) => [c, c == 'other' ? l : `${l} (${c})`])], p.bank || '')}</select></label><div id="${x}-ob"${p.bank == 'other' ? '' : ' hidden'}>${i('other', txt.bankOther)}</div><div class="row">${i('branch', txt.branch, n)}${i('account', txt.account, n)}</div><div class="row">${i('bit', txt.bit, 'type="tel"')}${i('paybox', txt.paybox, 'type="tel"')}</div>`;
};
const PF = ['bank', 'other', 'branch', 'account', 'bit', 'paybox'];
const payLine = x => {
  const p = { ...x };
  if (p.bank != 'other') delete p.other;
  if ((p.bank || p.branch || p.account) && !(p.bank && p.branch && p.account && (p.bank != 'other' || p.other)))
    throw (toast(txt.bankIncomplete), QUIET);
  const b = txt.banks.find(([c]) => c == p.bank);
  return {
    p,
    line: [
      p.bank &&
        `${txt.bankName} ${p.bank == 'other' ? p.other : `${b[1]} (${b[0]})`}, ${txt.branch} ${p.branch}, ${txt.account} ${p.account}`,
      p.bit && `${txt.bit} ${p.bit}`,
      p.paybox && `${txt.paybox} ${p.paybox}`,
    ]
      .filter(Boolean)
      .join(' | '),
  };
};
