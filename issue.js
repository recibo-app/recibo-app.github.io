'use strict';
/* Previewing, issuing and what comes after */

/* A document is issued only from the full preview */
const previewDraft = () => {
  bigDlg(
    `<div class="st"><div class="row sp"><h2>${txt.approveTitle}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><p class="mut">${txt.previewHint}</p>${willMail(S.draft) ? `<p class="mut">${txt.mailAfter} <bdi>${esc(cl(S.draft.c).mail)}</bdi>${S.me.test ? `. ${txt.testMail}` : ''}</p>` : ''}<div class="zoom${innerWidth > 600 ? ' in' : ''}" data-a="zoom"><canvas id="prevcv" role="img" aria-label="${txt.documentPreview}"></canvas></div><div class="bar row"><button class="main" data-a="issue">${txt.approve}</button><button data-a="edit">${txt.backToEdit}</button></div></div>`,
  );
  $('#dlg').classList.add('approve'); // the same frame as the form, so it reads as the next step and not as another window
  redraw();
};
const keepDraft = b =>
  run(async () => {
    if ($('#nf')) S.draft = readDraft();
    const { did, ...d } = S.draft;
    d.rid ||= crypto.randomUUID(); // kept with the draft, so it can be issued only once
    if (did)
      ok(
        await sb
          .from('drafts')
          .update({ data: d, updated_at: new Date().toISOString() })
          .eq('id', did)
          .select('id')
          .single(),
      );
    else ok(await sb.from('drafts').insert({ business_id: S.me.id, data: d }));
    S.draft = null;
    remember();
    await load();
    q = fm = ft = '';
    A.close();
    location.hash = 'docs';
    render();
    toast(txt.draftSaved);
  }, b);
const TICK =
  '<svg class="tick" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22"/><path d="M15 24.5l6.5 6.5L34 18"/></svg>';
/* After issuing: a short confirmation and what to do next, without showing the document again */
const issued = (d, m, mails) => {
  dlg(
    `<div class="st done" data-i="${d.id}"><div class="row sp"><span></span><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div>${TICK}<h2>${m}</h2><p class="mut">${esc(who(d).name)}, ${nis(d.amt)}</p><div data-mail="${d.id}" role="status"></div>${mails ? `<button data-a="mailgo" data-i="${d.id}" hidden>${txt.tryAgain}</button>` : ''}<p class="whatnext">${txt.whatNext}</p><button class="main" data-a="pdf" data-i="${d.id}" autofocus>${txt.download} PDF</button>${unsigned(d) ? `<p class="mut">${txt.unsigned}</p>` : `<button data-a="wa" data-i="${d.id}">${txt.whatsapp}</button>`}${mails || unsigned(d) ? '' : `<button data-a="mail" data-i="${d.id}">${txt.sendEmail}</button>`}</div>`,
    1,
  );
  TOAST.textContent = '';
};
/* The first try went through but its answer was lost, and the form was changed since: say what exists, issue nothing */
const already = n =>
  dlg(
    `<div class="st"><h2>${TN[n.t]} ${n.n} ${txt.alreadyIssued}</h2><p>${esc(who(n).name)}, ${nis(n.amt)}, ${dt(n.date)}</p><p>${txt.alreadyWhy}</p><p>${txt.alreadyNext}</p><button class="main" data-a="view" data-i="${n.id}">${txt.view}</button><button data-a="edit">${txt.backToEdit}</button></div>`,
    1,
  );
const issue = b =>
  run(async () => {
    const d = S.draft,
      mails = willMail(d);
    d.rid ||= crypto.randomUUID(); // the same id on a retry never issues twice
    let x;
    try {
      x = await rpc('issue_document', {
        p: {
          type: d.t == 'r' ? 'receipt' : 'invoice',
          request_id: d.rid,
          business_id: S.me.id,
          client_id: d.c,
          issue_date: d.date,
          description: d.desc,
          notes: d.notes,
          footer: d.foot,
          due_date: d.t == 'd' ? d.due : null,
          source_invoice_id: d.t == 'r' ? d.ref : null,
          discount: d.disc || 0,
          discount_percent: d.pct || null,
          payments:
            d.t == 'r'
              ? d.pays.map(p => ({
                  method: p.m,
                  paid_on: p.date,
                  amount: p.amt,
                  ...(p.m == 'check' ? { check_number: p.no, bank: p.bank, branch: p.br, account: p.acc } : {}),
                }))
              : null,
          items: d.t == 'd' ? d.items.map(p => ({ name: p.name, quantity: p.qty, unit_price: p.price })) : null,
        },
      });
    } catch (e) {
      if (!/request was used/.test(e?.message)) throw e;
      await load();
      const n = S.docs.find(x => x.id == e.details);
      if (!n) throw e;
      d.rid = crypto.randomUUID();
      remember();
      render();
      return already(n);
    } // only after the refresh worked, so a retry never slips through as new
    S.draft = null;
    remember();
    A.close();
    toast(`${TN[d.t]} ${x.number} ${d.t == 'r' ? txt.createdReceipt : txt.createdInvoice}`); // shown before the refresh, which may be slow
    try {
      if (d.did) await sb.from('drafts').delete().eq('id', d.did);
      await load();
    } catch (e) {
      console.error(e);
      toast(
        `${TN[d.t]} ${x.number} ${d.t == 'r' ? txt.createdReceipt : txt.createdInvoice}${mails ? `. ${txt.mailNotYet}` : ''}. ${txt.refreshLater}`,
      );
      return;
    }
    yr = +x.issue_date.slice(0, 4);
    render();
    const n = S.docs.find(d => d.id == x.id),
      m = `${TN[n.t]} ${n.n} ${n.t == 'r' ? txt.issuedReceipt : txt.issuedInvoice}`;
    issued(n, m, mails);
    const kept = keepNow({ ...n }, 'original', 'copy');
    if (mails) kept.finally(() => mailOut(n));
  }, b);
