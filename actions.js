'use strict';
/* What each button does. data-a="name" on a button calls A.name */

const A = {
  close() {
    $('#dlg').close();
  },
  new(i) {
    guard(() => fresh(() => newDoc(i)));
  },
  newr() {
    fresh(() => newDoc('', 'r'));
  },
  newd() {
    fresh(() => newDoc('', 'd'));
  },
  startnew() {
    S.draft = null;
    remember();
    A.close();
    after();
  },
  save(_, b) {
    saveThen(() => {}, b);
  },
  discard() {
    discard();
    render();
  },
  gsave(_, b) {
    A.close();
    saveThen(after, b);
  },
  gdrop() {
    A.close();
    discard();
    render();
    after();
  },
  month(i) {
    yr = +i.slice(0, 4);
    fm = i.length > 4 ? +i.slice(5) : 'y';
    ft = 'r';
    q = '';
    location.hash = 'docs';
  },
  hist(i) {
    A.close();
    location.hash = 'client-' + i;
  },
  type(i) {
    sync();
    S.draft.t = i;
    form();
  },
  addpay() {
    if (document.querySelectorAll('.pay').length > 9) return toast(txt.maxRows);
    sync();
    S.draft.t == 'r'
      ? S.draft.pays.push({ m: 'bank', date: today(), amt: '' })
      : S.draft.items.push({ name: '', qty: 1, price: '' });
    form();
  },
  delpay(_, b) {
    if (document.querySelectorAll('.pay').length < 2) return toast(txt.minRows);
    b.closest('.pay').remove();
    sync();
  },
  big() {
    S.draft = readDraft();
    remember();
    bigDlg(
      `<div class="st"><div class="row sp"><h2>${txt.preview}</h2><button class="ic" data-a="edit" aria-label="${txt.backToEdit}">${ic('x')}</button></div><div class="zoom" data-a="zoom"><canvas id="prevcv" role="img" aria-label="${txt.documentPreview}"></canvas></div><div class="bar row"><button class="main" data-a="edit">${txt.backToEdit}</button></div></div>`,
    );
  },
  pick(i, b) {
    if (b.closest('.cb').dataset.x == 'r') {
      rep.c = i;
      render();
      return;
    }
    $('#n-c').value = i;
    closeList('n');
    sync();
    $('#n-desc').focus();
  },
  disc() {
    sync();
    S.draft.dopen = true;
    form();
    $('#n-dv').focus();
  },
  undisc() {
    sync();
    Object.assign(S.draft, {
      dv: '',
      du: 'n',
      disc: 0,
      pct: 0,
      dopen: false,
      amt: r2((S.draft.t == 'd' ? S.draft.disc : 0) + S.draft.amt),
    });
    form();
  },
  issue(_, b) {
    if (ready(S.draft.t)) issue(b);
  },
  edit() {
    form();
  },
  keep(_, b) {
    keepDraft(b);
  },
  draft(i) {
    if (S.draft?.did == i) return form();
    fresh(() => A.draft2(i));
  },
  draft2(i) {
    S.draft = { ...blank(), ...S.drafts.find(w => w.id == i).data, did: i };
    form();
  },
  askdrop(i) {
    dlg(
      `<div class="st"><h2>${txt.deleteDraftAsk}</h2><button class="main" data-a="drop" data-i="${i}">${txt.deleteDraft}</button><button data-a="close">${txt.close}</button></div>`,
      1,
    );
  },
  drop(i, b) {
    run(async () => {
      ok(await sb.from('drafts').delete().eq('id', i).select('id').single());
      if (S.draft?.did == i) {
        S.draft = null;
        remember();
      }
      await load();
      A.close();
      render();
      toast(txt.draftDeleted);
    }, b);
  },
  /* A new form filled from an existing document. Dates start from today, and it is not tied to the invoice of the first one */
  dup(i) {
    fresh(() => {
      const d = S.docs.find(d => d.id == i),
        b = blank();
      S.draft = {
        ...b,
        t: d.t,
        c: S.clients.some(c => c.id == d.c) ? d.c : '',
        desc: d.desc,
        notes: d.notes || '',
        foot: d.foot || '',
        amt: d.amt,
        pays: d.pays.length ? d.pays.map(p => ({ m: p.m, amt: p.amt, date: today() })) : b.pays,
        items: d.items.length ? d.items.map(p => ({ ...p })) : b.items,
        dv: d.disc > 0 ? d.pct || d.disc : '',
        du: d.disc > 0 && d.pct ? 'p' : 'n',
        disc: d.disc,
        pct: d.pct,
        from: `${TN[d.t]} ${d.n}`,
      };
      form();
    });
  },
  rcpt(i) {
    fresh(() => A.rcpt2(i));
  },
  rcpt2(i) {
    const d = S.docs.find(d => d.id == i);
    S.draft = {
      ...blank(),
      c: d.c,
      desc: d.desc,
      ref: d.id,
      amt: bal(d),
      pays: [{ m: 'bank', date: today(), amt: bal(d) }],
    };
    form();
  },
  page(i) {
    pg += +i;
    render();
    ($('.pager')?.previousElementSibling || $('#main')).scrollIntoView({ block: 'start' });
  },
  demo(_, b) {
    run(fillDemo, b);
  },
  sort(i) {
    so = so.k == i ? { k: i, d: -so.d } : { k: i, d: i == 'sum' ? -1 : 1 };
    render();
  },
  kind(i) {
    kind = i;
    try {
      localStorage.setItem('recibo-chart', i);
    } catch {}
    render();
  },
  compare() {
    compare = !compare;
    try {
      localStorage.setItem('recibo-compare', compare ? 'on' : 'off');
    } catch {}
    render();
  },
  allr() {
    q = fm = '';
    ft = 'r';
    location.hash = 'docs';
  },
  theme(i) {
    setTheme(i);
    try {
      localStorage.setItem('recibo-theme', i);
    } catch {}
    render();
  },
  menu(i) {
    const d = S.docs.find(d => d.id == i),
      b = (a, l) => `<button data-a="${a}" data-i="${i}">${l}</button>`;
    dlg(
      `<div class="row sp"><h2>${TN[d.t]} ${d.n}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><div class="menu">${b('view', txt.view)}${b('pdf', txt.download + ' PDF')}${d.imp ? (d.url ? `<a href="${esc(d.url)}" target="_blank" rel="noopener">${txt.originalDoc}</a>` : '') : d.st == 'cancel' || unsigned(d) ? '' : b('mail', txt.sendEmail)}${d.st == 'open' ? b('rcpt', txt.issueReceipt) : ''}${unsigned(d) ? '' : b('wa', txt.whatsapp)}${d.amt < 0 ? '' : b('dup', txt.duplicate)}${d.st == 'cancel' || d.imp ? '' : b('cancel', txt.cancelDocument)}</div>${unsigned(d) ? `<p class="mut">${txt.unsigned}</p>` : ''}`,
      1,
    );
  },
  gaps() {
    const span = ([a, b]) => (a == b ? `<bdi>${a}</bdi>` : `<bdi>${a}</bdi> ${txt.until} <bdi>${b}</bdi>`);
    dlg(
      `<div class="st"><h2>${txt.gapsTitle}</h2>${[
        ['r', txt.receipts],
        ['d', txt.invoices],
      ]
        .map(([t, name]) => {
          const g = gaps(t);
          return `<section class="gap"><h2>${name}</h2>${g.l.length ? `<p>${span([g.l[0], g.l.at(-1)])}, ${txt.gapsTotal} ${g.l.length}</p><p class="${g.n ? 'x' : ''}">${g.n ? `${g.n == 1 ? txt.gapsOne : `${txt.gapsMissing} ${g.n} ${txt.gapsNumbers}`}: ${g.o.slice(0, 30).map(span).join(', ')}${g.o.length > 30 ? '\u2026' : ''}` : txt.gapsNone}</p>${g.x.length ? `<p class="mut">${txt.gapsCancelled} ${g.x.map(n => `<bdi>${n}</bdi>`).join(', ')}</p>` : ''}${g.n && S.docs.some(d => d.t == t && d.imp) ? `<p class="mut">${txt.gapsImported}</p>` : ''}` : none(txt.noDocuments)}</section>`;
        })
        .join('')}<div class="row"><button class="main" data-a="close">${txt.close}</button></div></div>`,
      1,
    );
  },
  cmenu(i) {
    const b = (a, l) => `<button data-a="${a}" data-i="${i}">${l}</button>`;
    dlg(
      `<div class="row sp"><h2 class="cut">${esc(cl(i).name)}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><div class="menu">${b('new', txt.newDocument)}${b('hist', txt.allDocuments)}${b('client', txt.editDetails)}</div>`,
      1,
    );
  },
  zoom(_, b) {
    b.classList.toggle('in');
    redraw();
  },
  full() {
    bigDlg(
      `<div class="st"><div class="row sp"><h2>${txt.preview}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><div class="zoom" data-a="zoom"><canvas id="fullcv" role="img" aria-label="${txt.templatePreview}"></canvas></div></div>`,
    );
  },
  view(i) {
    const d = S.docs.find(d => d.id == i);
    bigDlg(
      `<div class="st"><div class="row sp"><h2>${TN[d.t]} ${d.n}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><div class="zoom" data-a="zoom"><canvas id="viewcv" data-id="${d.id}" role="img" aria-label="${TN[d.t]} ${d.n}, ${esc(cl(d.c).name)}, ${nis(d.amt)}"></canvas></div>${
        d.t == 'd' && got(d.id).length
          ? `<p class="mut">${txt.receipts}: ${got(d.id)
              .map(x => `<span class="go" data-a="view" data-i="${x.id}">${x.n} (${nis(x.amt)})</span>`)
              .join(', ')}${d.st == 'open' ? `. ${txt.balance} ${nis(bal(d))}` : ''}</p>`
          : ''
      }${mailLines(d)}${unsigned(d) ? `<p class="mut">${txt.unsigned}</p>` : ''}<div class="bar row"><button class="main" data-a="pdf" data-i="${d.id}">${txt.download} PDF</button>${d.imp || d.st == 'cancel' || unsigned(d) ? '' : `<button data-a="mail" data-i="${d.id}">${txt.sendEmail}</button>`}${unsigned(d) ? '' : `<button data-a="wa" data-i="${d.id}">${txt.whatsapp}</button>`}${d.amt < 0 ? '' : `<button data-a="dup" data-i="${d.id}">${txt.duplicate}</button>`}</div></div>`,
    );
  },
  pdf(i, b) {
    run(async () => {
      const d = S.docs.find(d => d.id == i),
        x = await leave(d);
      if (!x) return;
      put(x.name, x.f);
      if (b.closest('.menu')) A.close();
      redraw();
      toast(d.st == 'cancel' ? txt.fileDone : x.first ? txt.originalDone : txt.copyDone);
    }, b);
  },
  /* On a phone the file goes through the share sheet. On a computer it is downloaded, and a link opens WhatsApp to attach it to */
  wa(i, b) {
    run(async () => {
      const d = S.docs.find(d => d.id == i);
      if (unsigned(d)) return toast(txt.unsigned);
      if (!(await stillValid(d))) return;
      const kind = kindOf(d),
        f = await pdfOf(d, kind),
        file = new File([f], fileName(d, kind), { type: 'application/pdf' });
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
        sharing = { d, file, kind };
        try {
          await shareNow();
        } catch (e) {
          if (e.name == 'AbortError') return;
          if (e.name != 'NotAllowedError') throw e;
          dlg(
            `<div class="st done"><div class="row sp"><span></span><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><h2>${txt.fileReady}</h2><button class="main" data-a="wago" autofocus>${txt.sendNow}</button></div>`,
            1,
          );
        }
        return;
      }
      const x = await leave(d);
      if (!x) return;
      put(x.name, x.f);
      redraw();
      const tel = S.me.test ? '' : waPhone(cl(d.c).phone || d.cs?.phone),
        url = `https://wa.me/${tel}?text=${encodeURIComponent(fill(S.me.body || BODY, d))}`;
      dlg(
        `<div class="st done"><div class="row sp"><span></span><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><h2>${x.first ? txt.waOriginal : txt.waCopy}</h2><p>${txt.waHow}</p>${tel ? '' : `<p class="mut">${S.me.test ? txt.waTest : txt.waNoPhone}</p>`}<a class="btn main" href="${esc(url)}" target="_blank" rel="noopener">${txt.waOpen}</a></div>`,
        1,
      );
    }, b);
  },
  wago(_, b) {
    run(
      () =>
        shareNow().catch(e => {
          if (e.name != 'AbortError') throw e;
        }),
      b,
    );
  },
  mail(i) {
    mailDlg(i ? S.docs.find(d => d.id == i) : sample());
  },
  mailgo(i) {
    mailOut(S.docs.find(d => d.id == i));
  },
  cancel(i) {
    const d = S.docs.find(d => d.id == i);
    dlg(
      `<form id="xf" data-i="${i}" class="st"><h2>${txt.cancellation} ${TN[d.t]} ${d.n}</h2><p>${txt.cancelWarning}</p><label>${txt.reason}<input id="x-why" maxlength="300"></label><div class="row"><button class="main">${txt.cancelDocument}</button><button type="button" data-a="close">${txt.back}</button></div></form>`,
      1,
    );
  },
  cimport() {
    guard(() =>
      dlg(
        `<div class="st"><div class="row sp"><h2>${txt.importClients}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><p>${txt.importClientsHint}</p><label class="fl"><input type="file" id="cimp" accept=".csv,text/csv" aria-label="${txt.clientsFile}"><span class="fb">${txt.chooseFile}</span></label><div id="cimpo" role="status"></div><p class="mut">${txt.importClientsNote}</p></div>`,
        1,
      ),
    );
  },
  docimport(_, b) {
    if (foundClients)
      run(async () => {
        const r = await rpc('import_clients', { p_business: S.me.id, p_rows: foundClients });
        foundClients = null;
        await load();
        cq = '';
        A.close();
        location.hash = 'clients';
        render();
        toast(`${txt.clientsAdded}: ${r.added}. ${txt.clientsUpdated}: ${r.updated}.`);
      }, b);
  },
  /* From the document form to the client and back to it */
  agree(i) {
    sync();
    A.client(i, null, 1);
  },
  client(i, _, back) {
    const c = i ? cl(i) : { name: '', mail: '', phone: '', said: [] };
    dlg(
      `<form id="cf" data-i="${i || ''}"${back ? ' data-back="1"' : ''} class="st"><h2>${i ? txt.editClient : txt.newClient}</h2><label>${txt.name}<input id="c-name" required value="${esc(c.name)}"></label><label>${txt.email}<input id="c-mail" type="email" multiple value="${esc(c.mail)}"></label><label>${txt.phone}<input id="c-phone" type="tel" value="${esc(c.phone)}"></label><label class="chk"><input type="checkbox" id="c-ok"${c.ok ? ' checked' : ''}>${txt.clientConsent}</label><p class="mut">${txt.consentHint}</p>${c.said.length ? `<ul class="said mut">${c.said.map(x => `<li>${x.agreed ? txt.consentGiven : txt.consentTaken}, <bdi>${mailWhen(x)}</bdi></li>`).join('')}</ul>` : ''}<div class="row"><button class="main">${txt.save}</button><button type="button" data-a="${back ? 'edit' : 'close'}">${back ? txt.backToEdit : txt.close}</button></div></form>`,
      1,
    );
  },
  import() {
    guard(() =>
      dlg(
        `<div class="st"><div class="row sp"><h2>${txt.importReceipts}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><p>${txt.importHint}</p><label class="fl"><input type="file" id="imp" accept=".zip,.csv,application/zip,text/csv" aria-label="${txt.reportFile}"><span class="fb">${txt.chooseFile}</span></label><div id="impo" role="status"></div><p class="mut">${txt.importNote}</p></div>`,
        1,
      ),
    );
  },
  doimport(_, b) {
    if (found)
      run(async () => {
        const r = await rpc('import_receipts', {
          p_business: S.me.id,
          p_rows: found.docs.map(d => ({
            number: d.n,
            date: d.date,
            client: found.clients.find(c => c.key == d.key).name,
            client_key: d.key,
            description: d.desc,
            url: d.url,
            payments: d.pays.map(p => ({ method: p.m, paid_on: p.date, amount: p.amt })),
          })),
        });
        found = null;
        await load();
        S.hp = null;
        q = fm = ft = cq = '';
        A.close();
        location.hash = 'home';
        render();
        toast(`${txt.imported} ${r.added} ${txt.receipts}${r.skipped ? `, ${r.skipped} ${txt.alreadyThere}` : ''}`);
        if (r.clash?.length)
          dlg(
            `<div class="st"><h2>${txt.clashTitle}</h2><p>${txt.clashHint}</p><p>${r.clash.join(', ')}</p><button data-a="close">${txt.close}</button></div>`,
            1,
          );
      }, b);
  },
  rekeep(_, b) {
    run(async () => {
      for (const d of lacking()) await keepPdfs({ ...d }, ...lacks(d));
      await loadKept();
      render();
      const n = lacking().length;
      toast(n ? txt.keepStill : txt.keepDone);
    }, b);
  },
  rpdf() {
    if (!window.jspdf) return toast(txt.thePart + 'PDF ' + txt.didNotLoad);
    run(async () => {
      await docFonts();
      const D = repData(),
        N = 25,
        o = { title: repTitle(), sub: repSub(), total: D.total, count: D.count },
        pages = [],
        add = (c, l) => {
          for (let i = 0; i < l.length; i += N) pages.push([c, l.slice(i, i + N)]);
        },
        R = 1150,
        L = 90;
      if (rep.by != 'receipt')
        add(
          [
            [rep.by == 'month' && rep.y == 'all' ? txt.year : txt.repBy[rep.by], R - 16, 'right', 380],
            [txt.receipts, R - 420, 'right', 120],
            [txt.share, R - 570, 'right', 90],
            ...(D.prev ? [[rep.p == 'x' ? txt.yearBefore : String(rep.y - 1), R - 700, 'right', 160]] : []),
            [txt.amount, L + 16, 'left', 170],
          ],
          D.g.map(g => [g.n, g.c, share(g.v, D.total), ...(D.prev ? [g.p ? nis(g.p) : ''] : []), nis(g.v)]),
        );
      if (rep.by == 'receipt' || rep.list)
        add(
          [
            [txt.date, R - 16, 'right', 150],
            [txt.receipt, R - 180, 'right', 90],
            [txt.client, R - 290, 'right', 230],
            [txt.description, R - 535, 'right', 255],
            [txt.payment, R - 805, 'right', 130],
            [txt.amount, L + 16, 'left', 130],
          ],
          [...D.docs]
            .reverse()
            .map(d => [
              dt(d.date),
              d.n,
              who(d).name,
              d.desc,
              d.pays.length > 1 ? txt.split : PM[d.pays[0].m][0],
              nis(d.amt),
            ]),
        );
      put(
        repFile() + '.pdf',
        await drawPdf(
          (p, on) =>
            pages.forEach(([c, l], i) => {
              if (i) p.addPage();
              on(cv => repPage(cv, o, c, l, i + 1, pages.length));
            }),
          repTitle(),
        ),
      );
    });
  },
  csv() {
    const f = v =>
        typeof v == 'number'
          ? v
          : '"' +
            String(v)
              .replace(/^[=+\-@]/, "'$&")
              .replace(/"/g, '""') +
            '"',
      D = repData();
    put(
      repFile() + '.csv',
      new Blob(
        [
          '\ufeff' +
            [
              [txt.date, txt.receiptNumber, txt.client, txt.description, txt.paymentMethod, txt.paidOnCol, txt.amount],
              ...D.rows.map(x => [dt(x.d.date), x.d.n, who(x.d).name, x.d.desc, PM[x.m][1], dt(x.paid), x.amt]),
              ['', '', '', '', '', txt.total, D.total],
            ]
              .map(r => r.map(f).join(','))
              .join('\r\n'),
        ],
        { type: 'text/csv' },
      ),
    );
  },
  repby(i) {
    rep.by = i;
    render();
  },
  unrep(i) {
    rep[i] = '';
    render();
  },
  drill(i) {
    if (rep.by == 'month') {
      if (rep.y == 'all') rep.y = +i;
      else {
        rep.y = +i.slice(0, 4);
        rep.p = 'm-' + +i.slice(5);
        rep.by = 'receipt';
      }
    } else if (rep.by == 'client') {
      rep.c = i;
      rep.by = 'month';
    } else {
      rep.m = i;
      rep.by = 'client';
    }
    render();
    scrollTo(0, 0);
  },
  tpl(i) {
    set({ tpl: i });
  },
  color(i) {
    set({ color: i });
  },
  nologo(i) {
    set({ [i]: '' });
  },
  logout() {
    guard(() => {
      S.draft = null;
      remember();
      sb.auth.signOut({ scope: 'local' });
    });
  },
};
/* A click beside a window closes it, unless something is being filled in there */
const beside = e => {
  const d = $('#dlg'),
    b = d.getBoundingClientRect();
  return (
    e.target == d &&
    !d.querySelector('form') &&
    (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
  );
};
let downBeside = false;
document.addEventListener('pointerdown', e => {
  downBeside = beside(e);
});
document.addEventListener('click', e => {
  if (downBeside && beside(e)) A.close();
  downBeside = false;
});
/* Variables go into the email field used last, at the cursor */
let mailField = 'me-body';
document.addEventListener('focusin', e => {
  if (e.target.id == 'me-subj' || e.target.id == 'me-body') mailField = e.target.id;
});
document.addEventListener('pointerup', e => {
  if (e.target.id == 'me-subj' || e.target.id == 'me-body') e.target.dataset.used = 1;
});
document.addEventListener('keyup', e => {
  if (e.target.id == 'me-subj' || e.target.id == 'me-body') e.target.dataset.used = 1;
});
A.addvar = v => {
  const t = $('#' + mailField),
    used = t.dataset.used;
  t.focus();
  const [a, b] = used ? [t.selectionStart, t.selectionEnd] : [t.value.length, t.value.length];
  t.setRangeText(v, a, b, 'end');
  t.dataset.used = 1;
  t.dispatchEvent(new Event('input', { bubbles: true }));
};
A.lst = v => set({ lst: v });
A.mailreset = () => set({ subj: SUBJ, body: BODY });
