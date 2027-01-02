'use strict';
/* Mailing a document to the client. The server decides where a mail goes and writes down every attempt */

const mailWhen = m =>
  `${dt(israelDay(m.at))} ${new Date(m.at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })}`;
/* An attempt that never got an answer may have left, so it is not called a failure */
const mailState = m => (m.st == 'sending' && Date.now() - new Date(m.at) > 120000 ? 'unknown' : m.st);
const mailLine = m => {
  const s = mailState(m);
  return `<p class="${s == 'failed' ? 'x' : 'mut'}">${txt.mailStates[s]} <bdi>${esc(m.to)}</bdi>, <bdi>${mailWhen(m)}</bdi></p>`;
};
const mailLines = d => d.mails.map(mailLine).join('');
const mailFailed = d => !!d.mails.length && mailState(d.mails.at(-1)) == 'failed';

/* In the form: the tick with the address, or a plain note that nothing will be sent */
/* An official receipt may leave as a file only with an electronic signature. A picture of a signature is not one */
const unsigned = d => d.t == 'r' && !d.imp && !(d.biz || S.me).test && !RECIBO.signed;
/* An official document is mailed only to a client who agreed to it */
const noConsent = d => !(d.biz || S.me).test && !cl(d.c).ok;
const willMail = d => RECIBO.sendMail && !unsigned(d) && !noConsent(d) && !!cl(d.c).mail && !!(d.post ?? S.me.auto);
const mailTick = d => {
  if (!RECIBO.sendMail || !d.c) return '';
  if (unsigned(d)) return `<p class="mut">${txt.unsigned}</p>`;
  const to = cl(d.c).mail;
  if (to && noConsent(d))
    return `<p class="mut">${txt.noConsent}</p><div><button type="button" class="txt" data-a="agree" data-i="${d.c}">${txt.toClient}</button></div>`;
  return to
    ? `<label class="chk"><input type="checkbox" id="n-send"${(d.post ?? S.me.auto) ? ' checked' : ''}><span>${txt.emailToClient} <bdi class="mut">${esc(to)}</bdi></span></label>${S.me.test ? `<p class="mut">${txt.testMail}${cl(d.c).ok ? '' : `<br>${txt.noConsentTest}`}</p>` : ''}`
    : `<p class="mut">${txt.noEmailNoSend}</p>`;
};

const toBase64 = async f => {
  let s = '';
  const b = new Uint8Array(await f.arrayBuffer());
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.slice(i, i + 8192));
  return btoa(s);
};
/* The request id stays until there is a clear answer, so trying again after a lost connection never sends twice */
const mailIds = new Map(),
  mailing = new Set();
const deliver = async d => {
  if (!mailIds.has(d.id)) mailIds.set(d.id, crypto.randomUUID());
  const words = { subject: fill(S.me.subj || SUBJ, d), body: fill(S.me.body || BODY, d) };
  for (;;) {
    const kind = kindOf(d),
      o = { document: d.id, request: mailIds.get(d.id), kind, ...words };
    /* A real document leaves as it is stored, a test is drawn here and reaches only the owner */
    if (d.biz.test) o.pdf = await toBase64(await pdfOf(d, kind));
    else if (!(await keepPdfs(d, kind))) throw Error('file missing');
    const { data, error } = await sb.functions.invoke('send-document', { body: o });
    if (!error) {
      if (data.state != 'sending') mailIds.delete(d.id);
      return data;
    }
    const why = (await error.context?.json?.().catch(() => null))?.error;
    if (why != 'original was taken' || kind != 'original') throw Error(why || 'no answer');
    d.copied = true; // it left meanwhile, by a download or on another device
  }
};
const mailOut = async d => {
  if (mailing.has(d.id)) return;
  const s = S,
    box = () => $(`#dlg [data-mail="${d.id}"]`),
    buttons = () => document.querySelectorAll('#dlg [data-a=mailgo]'),
    show = (html, plain) => (box() ? (box().innerHTML = html) : toast(plain));
  mailing.add(d.id);
  buttons().forEach(b => (b.disabled = true));
  if (box()) box().innerHTML = `<p class="mut">${txt.mailSending}</p>`;
  let r;
  try {
    r = (await stillValid(d)) ? await deliver(d) : null;
  } catch (e) {
    r = { why: say(e) };
  }
  mailing.delete(d.id);
  if (s != S || !r) return;
  await load()
    .then(calm)
    .catch(e => console.warn(e));
  if (r.state == 'sent') {
    buttons().forEach(b => b.remove());
    show(
      `<p><b>${txt.mailStates.sent}</b> <bdi>${esc(r.recipient)}</bdi></p>`,
      `${txt.mailStates.sent} ${r.recipient}`,
    );
  } else {
    const why = r.why || (r.state == 'failed' ? txt.mailFailed : txt.mailUnknown);
    show(`<p class="x" role="alert">${why}</p>`, why);
    buttons().forEach(b => {
      b.disabled = false;
      b.hidden = false;
      b.textContent = txt.tryAgain;
    });
  }
};

/* What will be sent, before sending by hand. Without a document it only shows the wording from the settings */
const mailDlg = d => {
  const to = d.id ? cl(d.c).mail : 'client@example.com',
    on = RECIBO.sendMail && d.id,
    bar = on && to && noConsent(d),
    note = !RECIBO.sendMail ? txt.mailOff : bar ? txt.noConsent : S.me.test ? txt.testMail : '';
  dlg(
    `<div class="st"><div class="row sp"><h2>${on ? txt.sendEmail : txt.emailWillLook}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div>${note ? `<p class="mut">${note}</p>` : ''}${d.id ? mailLines(d) : ''}<div><b>${txt.emailTo}</b> <bdi>${esc(to || txt.noClientEmail)}</bdi></div><div><b>${txt.emailSubjectLabel}</b> ${esc(fill(S.me.subj || SUBJ, d))}</div><div class="mail">${esc(fill(S.me.body || BODY, d))}</div>${on ? `<p class="mut">${txt.mailAttached} <bdi>${fileName(d, kindOf(d))}</bdi></p><div data-mail="${d.id}" role="status"></div>` : ''}<div class="row">${bar ? `<button class="main" data-a="client" data-i="${d.c}">${txt.toClient}</button>` : on && to ? `<button class="main" data-a="mailgo" data-i="${d.id}">${txt.sendNow}</button>` : on && cl(d.c).id ? `<button class="main" data-a="client" data-i="${d.c}">${txt.editDetails}</button>` : ''}<button data-a="close">${txt.close}</button></div></div>`,
    1,
  );
};
