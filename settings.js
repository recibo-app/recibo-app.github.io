'use strict';
/* Editing the settings: nothing is stored before the save button */

/* Settings are edited in memory and stored only by the save button */
let pend = {},
  orig = null;
const bar = () => document.querySelectorAll('#main .bar button').forEach(b => (b.disabled = !orig));
const edit = o => {
  orig ||= { ...S.me };
  Object.assign(S.me, o);
  Object.assign(pend, o);
  bar();
};
const set = o => {
  edit(o);
  render();
};
const discard = () => {
  if (orig) S.me = orig;
  orig = null;
  pend = {};
};
const save = async () => {
  if (
    $('#me-num') &&
    !allGood([
      ...Object.keys(pend)
        .filter(k => NEED[k] || k == 'cto')
        .map(k => 'me-' + k),
      ...(pend.pf ? PF.map(k => 'pf-' + k) : []),
    ])
  )
    throw QUIET;
  if ('name' in pend && !pend.name.trim()) throw (toast(txt.nameRequired), QUIET);
  if ('days' in pend && !(+pend.days >= 1 && +pend.days <= 365)) throw (toast(txt.daysRange), QUIET);
  const pay = pend.pf && payLine(pend.pf),
    done = (...k) =>
      k.forEach(k => {
        orig[k] = S.me[k];
        delete pend[k];
      });
  const k = Object.keys(pend).filter(k => ME[k]);
  if (k.length) {
    ok(
      await sb
        .from('businesses')
        .update(
          Object.fromEntries(
            k.map(k => [
              ME[k],
              k == 'days' ? +pend[k] : pend[k] === '' && (k == 'logo' || k == 'sign') ? null : pend[k],
            ]),
          ),
        )
        .eq('id', S.me.id)
        .select('id')
        .single(),
    );
    done(...k);
  }
  for (const t of ['r', 'd'])
    if ('num' + t in pend) {
      S.next[t] = await rpc('set_next_number', {
        p_business: S.me.id,
        p_type: t == 'r' ? 'receipt' : 'invoice',
        p_number: Math.trunc(+pend['num' + t]),
      });
      delete S.me['num' + t];
      done('num' + t);
    }
  if (pay) {
    await rpc('set_bank_details', { p_business: S.me.id, p_details: pay.line, p_fields: pay.p });
    S.me.pf = pay.p;
    S.me.bank = pay.line;
    done('pf', 'bank');
  }
  orig = null;
  pend = {};
};
const QUIET = Symbol(); // the message was already shown
let after = null;
const saveThen = (f, b) => {
  after = f;
  return run(async () => {
    try {
      await save();
      render();
      f();
      toast(txt.saved);
    } catch (e) {
      if (e === QUIET) return $('#dlg').open && A.close();
      if (!/recent sign-in/.test(e?.message)) throw e;
      dlg(
        `<form id="rf" class="st"><h2>${txt.confirmPassword}</h2><p>${txt.confirmPasswordWhy}</p><label>${txt.password}<input id="r-pw" type="password" autocomplete="current-password" required></label><button class="main">${txt.save}</button><button type="button" data-a="close">${txt.close}</button></form>`,
        1,
      );
    }
  }, b);
};
const guard = f => {
  if (!orig) return f();
  after = f;
  dlg(
    `<div class="st"><h2>${txt.saveChangesAsk}</h2><button class="main" data-a="gsave">${txt.save}</button><button data-a="gdrop">${txt.dontSave}</button><button class="txt" data-a="close">${txt.keepEditing}</button></div>`,
    1,
  );
};
