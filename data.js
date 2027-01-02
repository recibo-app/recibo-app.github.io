'use strict';
/* The database: rows to the short names the screens use, loading, errors, sums */

const sb = supabase.createClient(RECIBO.url, RECIBO.key, { auth: { detectSessionInUrl: false } });
let S = { me: {}, clients: [], docs: [], next: { r: 1001, d: 1001 }, draft: null };
/* Database rows <-> the short names the screens use */
const ME = {
  name: 'name',
  num: 'tax_id',
  phone: 'phone',
  mail: 'email',
  addr: 'address',
  notes: 'default_notes',
  foot: 'default_footer',
  tpl: 'template',
  color: 'color',
  logo: 'logo_path',
  lst: 'logo_style',
  sign: 'signature_path',
  auto: 'mail_on_issue',
  cc: 'mail_copy',
  cto: 'mail_copy_to',
  rem: 'mail_reminders',
  days: 'reminder_days',
  subj: 'mail_subject',
  body: 'mail_body',
};
const SUBJ = txt.mailSubjectDefault,
  BODY = txt.mailBodyDefault;
const toMe = b => ({
  ...Object.fromEntries(Object.entries(ME).map(([k, c]) => [k, b[c] ?? ''])),
  bank: b.bank_details ?? '',
  pf: b.payment_fields || {},
  test: b.is_test,
  live: b.live,
  id: b.id,
});
const ST = { issued: 'ok', open: 'open', paid: 'paid', cancelled: 'cancel' };
const israelDay = x => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem' }).format(new Date(x));
const byLine = (a, b) => a.line - b.line;
const toDoc = d => ({
  id: d.id,
  t: d.type == 'receipt' ? 'r' : 'd',
  n: d.number,
  date: d.issue_date,
  c: d.client_id,
  desc: d.description,
  amt: +d.total,
  disc: +d.discount || 0,
  pct: +d.discount_percent || 0,
  st: ST[d.status],
  due: d.due_date,
  notes: d.notes,
  foot: d.footer,
  imp: d.imported,
  mails: (d.document_mails || [])
    .map(m => ({ to: m.recipient, st: m.state, at: m.at, kind: m.kind }))
    .sort((a, b) => a.at.localeCompare(b.at)),
  copied:
    !![d.document_originals].flat()[0] || !!d.document_mails?.some(m => m.kind == 'original' && m.state != 'failed'),
  on: d.imported ? d.issue_date : israelDay(d.issued_at),
  cat: d.cancelled_at && israelDay(d.cancelled_at),
  why: d.cancel_reason,
  url: d.external_url,
  ref: d.source_invoice_id,
  at: new Date(d.issued_at).toLocaleTimeString('he-IL', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jerusalem',
  }),
  biz: d.imported ? null : toMe(d.business_snapshot),
  cs: { name: d.client_snapshot.name, phone: d.client_snapshot.phone || '' },
  pays: d.document_payments.sort(byLine).map(p => ({
    m: p.method,
    date: p.paid_on,
    amt: +p.amount,
    no: p.check_number,
    bank: p.bank,
    br: p.branch,
    acc: p.account,
  })),
  items: d.document_items.sort(byLine).map(p => ({ name: p.name, qty: +p.quantity, price: +p.unit_price })),
});
const toClient = c => ({
  id: c.id,
  name: c.name,
  mail: c.email,
  phone: c.phone,
  ok: !!c.consent_at,
  said: (c.client_consents || []).sort((a, b) => b.at.localeCompare(a.at)),
});
const ok = ({ data, error }) => {
  if (error) throw error;
  return data;
};
const rpc = async (f, a) => ok(await sb.rpc(f, a));
const all = async q => {
  const o = [];
  for (let i = 0; ; i += 1000) {
    const p = ok(await q().range(i, i + 999));
    o.push(...p);
    if (p.length < 1000) return o;
  }
};
const load = async () => {
  const [c, d, n, w] = await Promise.all([
    all(() => sb.from('clients').select('*,client_consents(agreed,at)').eq('archived', false).order('id')),
    all(() =>
      sb
        .from('documents')
        .select('*,document_payments(*),document_items(*),document_originals(at),document_mails(*)')
        .order('id'),
    ),
    rpc('next_numbers', { p_business: S.me.id }),
    all(() => sb.from('drafts').select('*').order('updated_at', { ascending: false }).order('id')),
  ]);
  S.drafts = w;
  S.clients = c.map(toClient).sort((a, b) => a.name.localeCompare(b.name, 'he'));
  S.docs = d.map(toDoc);
  S.next = { r: n.receipt, d: n.invoice };
};
const say = e => {
  const m = String(e?.message || e);
  for (const [k, v] of [
    ['Failed to fetch', txt.errOffline],
    ['Load failed', txt.errOffline],
    ['no answer', txt.mailNoAnswer],
    ['file missing', txt.mailNoFile],
    ['mail in progress', txt.mailInProgress],
    ['too many mails', txt.mailTooMany],
    ['receipt is not signed', txt.unsigned],
    ['client did not agree', txt.noConsent],
    ['client has no email', txt.noEmailNoSend],
    ['client email is not valid', txt.mailBadAddress],
    ['document is cancelled', txt.cancelledElsewhere],
    ['not live', txt.errNotLive],
    ['read only', txt.errImportedReadOnly],
    ['bad receipts', txt.importBad],
    ['bad file', txt.importTooBig],
    ['bad discount', txt.errDiscount],
    ['image missing', txt.errImage],
    ['numbering is locked', txt.errNumberLocked],
    ['business details', txt.errDetails],
    ['payment details', txt.errPayDetails],
    ['number is used', txt.errNumberUsed],
    ['cancel the receipt first', txt.errCancelReceiptFirst],
    ['invoice is not open', txt.errInvoiceClosed],
    ['recent sign-in', txt.errSignInAgain],
    ['JWT', txt.errSessionExpired],
    ['not allowed', txt.errNotAllowed],
    ['document date is in the future', txt.errDateFuture],
    ['import date is in the future', txt.importFuture],
    ['document date is before', txt.errDateOrder],
    ['payment date is after', txt.errPaidLater],
    ['check details', txt.errCheckDetails],
    ['due date is before', txt.errDueEarly],
  ])
    if (m.includes(k)) return v;
  console.error(e);
  return txt.errGeneric;
};
let busy = false;
const run = async (f, b) => {
  if (busy) return;
  busy = true;
  if (b) b.disabled = true;
  try {
    return await f();
  } catch (e) {
    toast(say(e));
  } finally {
    busy = false;
    if (b) b.disabled = false;
  }
};
const years = () => [...new Set([...S.docs.map(d => +d.date.slice(0, 4)), +today().slice(0, 4)])].sort((a, b) => b - a);
let yr = years()[0],
  q = '',
  fm = '',
  ft = '',
  cq = '',
  tt;
const cl = id => S.clients.find(c => c.id == id) || { name: '', mail: '', phone: '' },
  who = d => d.cs || cl(d.c),
  inc = () => S.docs.filter(d => d.t == 'r' && d.st != 'cancel'),
  openInvoices = () => S.docs.filter(d => d.t == 'd' && d.st == 'open').sort((a, b) => a.due.localeCompare(b.due));
/* What is still owed on an invoice: its total less the receipts issued for it */
const got = i => S.docs.filter(d => d.ref == i && d.t == 'r' && d.st != 'cancel'),
  bal = d => r2(d.amt - sum(got(d.id))),
  owed = l => r2(l.reduce((s, d) => s + bal(d), 0));
const sum = a => a.reduce((s, d) => s + d.amt, 0),
  inY = y => inc().filter(d => d.date.startsWith(y)),
  mon = d => +d.date.slice(5, 7);
const TOAST = $('#toast');
const toast = x => {
  const t = TOAST;
  ($('#dlg').open ? $('#dlg') : document.body).append(t);
  t.textContent = x;
  clearTimeout(tt);
  tt = setTimeout(() => (t.textContent = ''), 4200);
};
