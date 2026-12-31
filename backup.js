'use strict';
/* The backup file from the settings */

/* Backup: one ZIP with every stored row, tables that open in a spreadsheet, the PDFs and the uploaded pictures */
const BK = () => 'recibo-backup-' + S.me.id;
const lastBackup = () => {
  let v;
  try {
    v = localStorage.getItem(BK());
  } catch {}
  return v ? `${txt.backupLast} ${dt(v)}` : txt.backupNever;
};
const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
/* Files are stored as they are. Names are ASCII */
const zip = files => {
  const E = new TextEncoder(),
    now = new Date(),
    T = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1),
    D = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(),
    out = [],
    dir = [];
  let at = 0,
    dz = 0;
  for (const [name, data] of files) {
    const n = E.encode(name);
    let c = ~0;
    for (const b of data) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
    c = ~c >>> 0;
    const h = (len, sig) => {
      const b = new Uint8Array(len + n.length),
        v = new DataView(b.buffer),
        o = len == 46 ? 2 : 0;
      v.setUint32(0, sig, true);
      if (o) v.setUint16(4, 20, true);
      v.setUint16(4 + o, 20, true);
      v.setUint16(10 + o, T, true);
      v.setUint16(12 + o, D, true);
      v.setUint32(14 + o, c, true);
      v.setUint32(18 + o, data.length, true);
      v.setUint32(22 + o, data.length, true);
      v.setUint16(26 + o, n.length, true);
      if (o) v.setUint32(42, at, true);
      b.set(n, len);
      return b;
    };
    const a = h(30, 0x04034b50),
      d = h(46, 0x02014b50);
    out.push(a, data);
    dir.push(d);
    at += a.length + data.length;
    dz += d.length;
  }
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, dir.length, true);
  e.setUint16(10, dir.length, true);
  e.setUint32(12, dz, true);
  e.setUint32(16, at, true);
  return new Blob([...out, ...dir, e.buffer], { type: 'application/zip' });
};
const makeBackup = async step => {
  const q = (t, c = '*', o = 'id') => all(() => sb.from(t).select(c).order(o)),
    [businesses, clients, documents, drafts, audit_log] = await Promise.all([
      q('businesses'),
      q('clients'),
      q('documents', '*,document_payments(*),document_items(*),document_originals(at),document_mails(*)'),
      q('drafts'),
      q('audit_log'),
    ]);
  const E = new TextEncoder(),
    files = [],
    bytes = async b => new Uint8Array(await b.arrayBuffer()),
    cell = v =>
      typeof v == 'number'
        ? v
        : '"' +
          String(v ?? '')
            .replace(/^[=+\-@]/, "'$&")
            .replace(/"/g, '""') +
          '"',
    table = (n, rows) => files.push([n, E.encode('\ufeff' + rows.map(w => w.map(cell).join(',')).join('\r\n'))]);
  const ds = documents.map(toDoc).sort((a, b) => a.t.localeCompare(b.t) || a.n - b.n),
    own = ds.filter(d => !d.imp),
    name = new Map(clients.map(c => [c.id, c.name]));
  const paths = [
      ...new Set(
        [...businesses, ...documents.map(d => d.business_snapshot)]
          .flatMap(b => [b?.logo_path, b?.signature_path])
          .filter(Boolean),
      ),
    ],
    n = own.length + paths.length;
  let i = 0;
  step(0, n);
  files.push(
    ['README.txt', E.encode('\ufeff' + txt.backupReadme.replaceAll('\n', '\r\n'))],
    [
      'data.json',
      E.encode(
        JSON.stringify(
          {
            app: 'recibo',
            format: 1,
            created_at: new Date().toISOString(),
            counts: { clients: clients.length, documents: documents.length, drafts: drafts.length },
            businesses,
            clients,
            documents,
            drafts,
            audit_log,
          },
          null,
          1,
        ),
      ),
    ],
  );
  table('documents.csv', [
    [
      txt.documentType,
      txt.placeholders.number.slice(1, -1),
      txt.date,
      txt.client,
      txt.description,
      txt.discount,
      txt.total,
      txt.backupStatus,
      txt.payBy,
      txt.backupSource,
    ],
    ...ds.map(d => [
      TN[d.t],
      d.n,
      dt(d.date),
      d.cs.name || name.get(d.c),
      d.desc,
      d.disc || '',
      d.amt,
      txt.backupStates[d.st],
      d.due ? dt(d.due) : '',
      d.imp ? txt.backupImported : 'recibo',
    ]),
  ]);
  table('payments.csv', [
    [txt.receiptNumber, txt.date, txt.client, txt.paymentMethod, txt.amount],
    ...ds.flatMap(d => d.pays.map(p => [d.n, dt(p.date), d.cs.name || name.get(d.c), PM[p.m][1], p.amt])),
  ]);
  table('clients.csv', [[txt.client, txt.email, txt.phone], ...clients.map(c => [c.name, c.email, c.phone])]);
  for (const d of own) {
    files.push([
      `documents/${d.t == 'r' ? 'receipt' : 'invoice'}-${d.n}.pdf`,
      await bytes(await pdfOf(d, d.st == 'cancel' ? 'cancelled' : 'copy')),
    ]);
    step(++i, n);
  }
  for (const p of paths) {
    files.push([
      'files/' + p.split('/').slice(1).join('/'),
      await bytes(ok(await sb.storage.from('files').download(p))),
    ]);
    step(++i, n);
  }
  return { blob: zip(files), docs: documents.length, clients: clients.length, pdfs: own.length };
};
A.backup = (_, b) =>
  guard(() =>
    run(async () => {
      dlg(`<div class="st done"><h2>${txt.backupWorking}</h2><p class="mut" id="bk-n"></p></div>`, 1);
      try {
        const x = await makeBackup((i, n) => {
            const e = $('#bk-n');
            if (e) e.textContent = n ? `${i} ${txt.of} ${n}` : '';
          }),
          day = today();
        put(`recibo-backup-${day}.zip`, x.blob);
        try {
          localStorage.setItem(BK(), day);
        } catch {}
        if (view() == 'details') render();
        dlg(
          `<div class="st done"><div class="row sp"><span></span><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div>${TICK}<h2>${txt.backupDone}</h2><p>${x.docs} ${txt.backupDocs}, ${x.clients} ${txt.clients}, ${x.pdfs} PDF</p><p class="mut">${txt.backupKeep}</p></div>`,
          1,
        );
      } catch (e) {
        A.close();
        throw e;
      }
    }, b),
  );
