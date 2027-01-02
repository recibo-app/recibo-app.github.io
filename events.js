'use strict';
/* Clicks, typing and submitting, for the whole page */

addEventListener('beforeunload', e => {
  if (orig) e.preventDefault();
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b && !(e.detail > 1 && b.dataset.a == 'view')) A[b.dataset.a](b.dataset.i, b);
});
document.addEventListener('input', e => {
  const t = e.target,
    k = t.dataset.k;
  if (/^(me|mf)-num$|^(pf|mp)-branch$/.test(t.id) && /\D/.test(t.value)) t.value = t.value.replace(/\D/g, '');
  if (/^(no|obank|br|acc)$/.test(t.dataset.p) && /\D/.test(t.value)) t.value = t.value.replace(/\D/g, '');
  if (!k && checkKey(t) && t.getAttribute('aria-invalid') == 'true') check(t);
  if (k) {
    const v = t.type == 'checkbox' ? t.checked : t.value;
    edit({ [k]: v });
    if (k == 'cc') $('#ccto').hidden = !v;
    $('#biz').textContent = S.me.name;
    if (NEED[k]) {
      const m = missing();
      if (t.getAttribute('aria-invalid') == 'true' && t.value.trim()) check(t);
      if (!m.length) $('#dhint')?.remove();
    }
    redraw();
  } else if (t.id.startsWith('pf-')) edit({ pf: readPay('pf') });
  else if (t.id == 'num-r' || t.id == 'num-d') edit({ ['num' + t.id.slice(4)]: t.value });
  else if (t.id == 'r-q') {
    const p = t.selectionStart;
    rep.q = t.value;
    render();
    const n = $('#r-q');
    n.focus();
    n.setSelectionRange(p, p);
  } else if (t.id == 'q' || t.id == 'cq') {
    const p = t.selectionStart;
    t.id == 'q' ? (q = t.value) : (cq = t.value);
    render();
    const n = $('#' + t.id);
    n.focus();
    n.setSelectionRange(p, p);
  } else if (isCb(t)) {
    const x = isCb(t);
    if (x == 'n') $('#n-c').value = '';
    checkClient();
    openList(x, t.value);
    if (x == 'n') sync();
  } else if (t.closest('#nf') && t.id != 'n-send') sync();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id.startsWith('r-')) {
    const k = t.id.slice(2);
    if (k == 'q' || k == 'cq') return;
    if (k == 'f' || k == 't') {
      if (!t.value) return;
      rep[k] = t.value;
      if (rep.f > rep.t) [rep.f, rep.t] = [rep.t, rep.f];
      rep.y = +rep.f.slice(0, 4);
      render();
      return;
    }
    if (k == 'p' && t.value == 'x') {
      const [a, b] = repSpan();
      rep.f = a;
      rep.t = b > today() ? today() : b;
    }
    rep[k] = k == 'list' ? t.checked : k == 'y' && t.value != 'all' ? +t.value : t.value;
    if (k == 'y' && t.value == 'all') rep.p = '';
    if (k != 'list') render();
    return;
  }
  if (t.id == 'n-dv' && t.value && +t.value != r2(t.value)) t.value = r2(t.value);
  if (/^(pf|mp)-/.test(t.id)) {
    if (t.id.endsWith('-bank')) $(`#${t.id.slice(0, 2)}-ob`).hidden = t.value != 'other';
    return;
  }
  if (t.id.startsWith('mf-')) return;
  if (t.id == 'hp') {
    if (t.value == 'x') [S.hf, S.ht] = range();
    S.hp = t.value;
  } else if (t.id == 'hf' || t.id == 'ht') {
    [S.hf, S.ht] = range();
    S[t.id] = t.value;
  } else if (t.id == 'ft') ft = t.value;
  else if (t.id == 'fm') fm = t.value;
  else if (t.id == 'logo' || t.id == 'sign') {
    const f = t.files[0];
    if (!f) return;
    const i = new Image(),
      u = URL.createObjectURL(f);
    i.onload = () => {
      const r = Math.min(1, 520 / i.width, 300 / i.height),
        c = document.createElement('canvas');
      c.width = i.width * r;
      c.height = i.height * r;
      c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      const k = t.id;
      c.toBlob(
        b =>
          run(async () => {
            const p = `${S.me.id}/brand/${k}-${Date.now()}.png`;
            ok(await sb.storage.from('files').upload(p, b, { contentType: 'image/png' }));
            await getImg(p);
            set({ [k]: p });
            toast(txt.imageLoaded);
          }),
        'image/png',
      );
    };
    i.onerror = () => toast(txt.imageFailed);
    i.src = u;
    return;
  } else if (t.id == 'num-r' || t.id == 'num-d') return;
  else if (t.id == 'cimp') {
    const f = t.files[0],
      o = $('#cimpo');
    if (!f) return;
    foundClients = null;
    readClients(f)
      .catch(e => {
        console.warn(e);
        return { why: txt.importNotCsv };
      })
      .then(x => {
        if (!x.length) {
          o.innerHTML = unfit(x.why || txt.importClientsEmpty, Object.values(txt.clientColumns));
          return;
        }
        foundClients = x;
        const L = (a, b) =>
          `<div class="hb" style="grid-template-columns:1fr auto"><span>${a}</span><span>${b}</span></div>`;
        o.innerHTML = `<div class="list">${L(txt.clients, x.length)}${L(txt.withEmail, x.filter(c => c.email).length)}${L(txt.withPhone, x.filter(c => c.phone).length)}</div><button class="main" data-a="docimport" style="margin-top:12px">${txt.importAction}</button>`;
      });
    return;
  } else if (t.id == 'imp') {
    const f = t.files[0],
      o = $('#impo');
    if (!f) return;
    found = null;
    readImport(f)
      .catch(e => {
        console.warn(e);
        return { why: txt.importNotCsv };
      })
      .then(x => {
        if (x.why) {
          o.innerHTML = unfit(
            x.why,
            IMPORT_NEEDS.map(k => txt.importColumns[k]),
          );
          return;
        }
        if (x.bad.length) {
          o.innerHTML = stopped(
            txt.importBad,
            x.bad.map(r => [esc(r.l), r.v]),
            [txt.importBadHow],
          );
          return;
        }
        /* One future date would block issuing until that day, so the file is stopped whole. The database refuses it too */
        const late = x.docs.filter(d => d.date > today()).sort((a, b) => a.n - b.n);
        if (late.length) {
          o.innerHTML = stopped(
            txt.importFuture,
            late.map(d => [`${txt.receipt} ${d.n}, ${esc(x.clients.find(c => c.key == d.key).name)}`, dt(d.date)]),
            [txt.importFutureHow],
          );
          return;
        }
        found = x;
        const ds = x.docs.map(d => d.date).sort(),
          neg = x.docs.filter(d => d.amt < 0).length;
        o.innerHTML = `${pairs([[txt.receipts, x.docs.length], ...(neg ? [[txt.importNegative, neg]] : []), [txt.clients, x.clients.length], [txt.total, nis(r2(sum(x.docs)))], [txt.dates, `${dt(ds[0])} ${txt.until} ${dt(ds.at(-1))}`]])}${x.skip ? `<p class="mut">${x.skip} ${txt.rowsSkipped}</p>` : ''}${x.other ? `<p class="mut">${txt.filesSkipped} ${x.other}</p>` : ''}<button class="main" data-a="doimport" style="margin-top:12px">${txt.importAction}</button>`;
      });
    return;
  } else return;
  render();
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target,
    b = f.querySelector('button.main');
  if (f.id == 'nf') {
    S.draft = readDraft();
    if (
      !(S.draft.amt > 0) ||
      (S.draft.disc > 0 && S.draft.du == 'p' && !S.draft.pct) ||
      (S.draft.du == 'p' && +S.draft.dv >= 100)
    )
      return toast(txt.errDiscount);
    if (!draw(document.createElement('canvas'), S.draft)) return toast(txt.tooLong);
    previewDraft();
  }
  if (f.id == 'xf')
    run(async () => {
      await rpc('cancel_document', { p_document: f.dataset.i, p_reason: $('#x-why').value.trim() });
      await load();
      A.close();
      render();
      toast(txt.documentCancelled);
      const d = S.docs.find(d => d.id == f.dataset.i);
      keepNow({ ...d }, ...new Set([...lacks(d), 'cancelled']));
    }, b);
  if (f.id == 'cf') {
    const o = f.dataset.i ? cl(f.dataset.i) : {};
    if (
      !allGood(
        [
          ['c-mail', o.mail],
          ['c-phone', o.phone],
        ]
          .filter(([i, v]) => $('#' + i).value.trim() != (v || ''))
          .map(x => x[0]),
      )
    )
      return;
  }
  if (f.id == 'cf')
    run(async () => {
      const i = f.dataset.i,
        old = i && cl(i),
        yes = $('#c-ok').checked,
        v = { name: $('#c-name').value.trim(), email: $('#c-mail').value.trim(), phone: $('#c-phone').value.trim() };
      if (!old || old.ok != yes) v.consent_at = yes ? new Date().toISOString() : null;
      ok(
        i
          ? await sb.from('clients').update(v).eq('id', i).select('id').single()
          : await sb
              .from('clients')
              .insert({ ...v, business_id: S.me.id })
              .select('id')
              .single(),
      );
      await load();
      if (f.dataset.back) form();
      else A.close();
      render();
      toast(txt.clientSaved);
    }, b);
  if (f.id == 'mf') fillMissing(b);
  if (f.id == 'rf')
    run(async () => {
      const {
        data: { session: x },
      } = await sb.auth.getSession();
      const { error } = await sb.auth.signInWithPassword({ email: x.user.email, password: $('#r-pw').value });
      if (error) return toast(txt.wrongPassword);
      A.close();
      setTimeout(() => saveThen(after));
    }, b);
  if (f.id == 'gf') gateSubmit(b);
});
addEventListener('hashchange', () => {
  if (S.me.id) {
    if (orig && view() != 'details') {
      const to = location.hash;
      history.replaceState(null, '', '#details');
      guard(() => {
        location.hash = to;
      });
      return;
    }
    render();
    scrollTo(0, 0);
  }
});
