'use strict';
/* Sample data for an empty test business */

/* Invented data for an empty test business: two years of receipts, clients, open charges and a draft */
const fillDemo = async () => {
  if (!S.me.test || S.docs.length || S.clients.length) return;
  const D = txt.demo,
    id = S.me.id,
    pick = (l, i) => l[i % l.length],
    y = +today().slice(0, 4),
    clients = D.clients.map((name, i) => ({
      key: 'demo-' + i,
      name,
      email: `client${i + 1}@example.com`,
      phone: '050-555-' + String(1000 + i),
    }));
  await rpc('import_clients', { p_business: id, p_rows: clients });
  const rows = [];
  let n = 2001,
    k = 7;
  const rnd = m => (k = (k * 7919 + 13) % 10007) % m; // fixed sequence, the same data every time
  for (const m of months(y - 1 + '-01', today().slice(0, 7)))
    for (let j = 0, c = 2 + rnd(4); j < c; j++) {
      const date = `${m}-${String(3 + Math.floor((j * 24) / c)).padStart(2, '0')}`;
      if (date >= today()) continue;
      const cl = clients[Math.min(rnd(clients.length), rnd(clients.length))],
        amt = (4 + rnd(36)) * (m < y + '' ? 45 : 55),
        two = rnd(9) == 0;
      rows.push({
        number: n++,
        date,
        client: cl.name,
        client_key: cl.key,
        description: pick(D.work, rnd(D.work.length)),
        url: '',
        payments: two
          ? [
              { method: 'bit', paid_on: date, amount: 100 },
              { method: 'cash', paid_on: date, amount: amt - 100 },
            ]
          : [{ method: pick(['bank', 'bank', 'bit', 'bank', 'paybox', 'cash'], rnd(6)), paid_on: date, amount: amt }],
      });
    }
  await rpc('import_receipts', { p_business: id, p_rows: rows });
  const v = { tax_id: '000000000', phone: '050-555-0100', email: 'demo@example.com', address: D.address };
  ok(await sb.from('businesses').update(v).eq('id', id).select('id').single());
  const pf = { bank: '12', branch: '000', account: '000000', bit: '050-555-0100' };
  await rpc('set_bank_details', { p_business: id, p_details: payLine(pf).line, p_fields: pf });
  S.me = toMe(ok(await sb.from('businesses').select('*').single()));
  S.me.subj ||= SUBJ;
  S.me.body ||= BODY;
  await load();
  for (const [i, days, price, disc] of [
    [1, 14, 1200, 0],
    [3, 30, 2400, 240],
    [5, 5, 650, 0],
  ])
    await rpc('issue_document', {
      p: {
        type: 'invoice',
        request_id: crypto.randomUUID(),
        business_id: id,
        client_id: S.clients.find(c => c.name == D.clients[i]).id,
        description: pick(D.work, i),
        notes: '',
        footer: '',
        due_date: plus(days),
        discount: disc,
        discount_percent: disc ? 10 : null,
        items: [{ name: pick(D.work, i), quantity: 1, unit_price: price }],
      },
    });
  ok(
    await sb.from('drafts').insert({
      business_id: id,
      data: {
        ...blank(),
        c: S.clients.find(c => c.name == D.clients[2]).id,
        desc: D.work[2],
        amt: 800,
        pays: [{ m: 'bit', date: today(), amt: 800 }],
        rid: crypto.randomUUID(),
      },
    }),
  );
  await load();
  yr = years()[0];
  S.hp = null;
  render();
  toast(txt.demoDone);
};
