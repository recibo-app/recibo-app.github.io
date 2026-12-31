'use strict';
/* The screens, and the window that opens above them */

const R = {
  home() {
    const [f, t] = range(),
      a = inc().filter(d => d.date.slice(0, 7) >= f && d.date.slice(0, 7) <= t),
      o = openInvoices(),
      now = today().slice(0, 7),
      ms = months(f, t);
    let bars;
    if (ms.length == 1)
      bars = [...new Set(a.map(d => d.date))]
        .sort()
        .map(k => ({ k: f, l: +k.slice(8), n: dt(k), v: sum(a.filter(d => d.date == k)) }));
    else if (ms.length > 24)
      bars = [...new Set(ms.map(m => m.slice(0, 4)))].map(y => ({
        k: y,
        l: y,
        n: y,
        v: sum(a.filter(d => d.date.startsWith(y))),
      }));
    else {
      const two = f.slice(0, 4) != t.slice(0, 4);
      bars = ms.map((m, i) => ({
        k: m,
        l: +m.slice(5) + (two ? `<br>${i == 0 || m.endsWith('-01') ? m.slice(0, 4) : '&nbsp;'}` : ''),
        n: M[+m.slice(5) - 1] + ' ' + m.slice(0, 4),
        v: sum(a.filter(d => d.date.startsWith(m))),
      }));
    }
    const had = S.hp != 'all' && ms.length <= 24 ? pastYear(f, t) : null,
      past = compare ? had : null;
    if (past && ms.length > 1)
      bars.forEach(b => (b.p = sum(past.docs.filter(d => d.date.startsWith(shift(b.k, -12))))));
    const all = months(`${Math.min(...years())}-01`, now)
      .reverse()
      .map(m => [m, M[+m.slice(5) - 1] + ' ' + m.slice(0, 4)]);
    const top = byClient(a)
        .filter(c => c.v > 0)
        .slice(0, 5),
      last = [...a].sort((x, y) => y.date.localeCompare(x.date) || y.n - x.n).slice(0, 8),
      mo = m => nis(sum(inc().filter(d => d.date.startsWith(m))));
    return `${S.me.test && !S.docs.length && !S.clients.length ? `<div class="row sp wr demo"><span>${txt.demoOffer}</span><button data-a="demo">${txt.demoFill}</button></div>` : ''}${lackBox()}<div class="hero"><div><h1>${txt.income}</h1><div class="per"><select id="hp" aria-label="${txt.period}">${opt([['ytd', txt.yearToDate], ['cur', txt.thisMonth], ['prev', txt.lastMonth], ['m3', '3 ' + txt.lastMonths], ['m6', '6 ' + txt.lastMonths], ['m12', '12 ' + txt.lastMonths], ...years().map(y => ['y' + y, txt.yearOf + ' ' + y]), ['all', txt.allTime], ['x', txt.pickMonths]], S.hp)}</select>${S.hp == 'x' ? `<span><select id="hf" aria-label="${txt.fromMonth}">${opt(all, f)}</select>${txt.until}<select id="ht" aria-label="${txt.toMonth}">${opt(all, t)}</select></span>` : ''}</div>
 <div class="big">${nis(sum(a))}</div><p class="mut">${a.length} ${txt.receipts}</p>
 <dl class="facts">${ms.length > 1 ? fact(txt.averagePerMonth, nis(Math.round(sum(a) / ms.length))) : ''}${fact(txt.thisMonth, mo(now))}${fact(txt.lastMonth, mo(shift(now, -1)))}${fact(txt.openCharges, nis(owed(o)))}${past ? versus(sum(a), past) : ''}</dl>${ceiling()}</div>
 ${a.length ? chart(bars, b => b.k == now && ms.length > 1, ms.length > 1 ? past : null, S.hp != 'all' && ms.length <= 24 && !inY(String(+f.slice(0, 4) - 1)).length ? +f.slice(0, 4) - 1 : '', had?.y) : '<p class="mut" style="margin-block:30px">' + txt.noReceiptsInPeriod + '</p>'}</div>
 <div class="cols"><section>${hd(txt.recentReceipts, `<button class="txt" data-a="allr">${txt.allReceipts}</button>`)}${lst(last, txt.noReceiptsInPeriod)}</section>
 <div><section>${hd(txt.openCharges, `<span>${nis(owed(o))}</span>`)}${lst(o.slice(0, 5), txt.noOpenCharges)}</section>${S.drafts.length ? `<section>${hd(txt.drafts)}${draftList(S.drafts.slice(0, 3))}</section>` : ''}${top.length ? `<section>${hd(txt.topClients)}${tops(top)}</section>` : ''}</div></div>`;
  },
  docs() {
    const l = S.docs
      .filter(
        d =>
          (!ft || d.t == ft) &&
          (!fm || (d.date.startsWith(yr) && (fm == 'y' || mon(d) == fm))) &&
          (!q || (who(d).name + d.desc + d.n).toLowerCase().includes(q.toLowerCase())),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.n - a.n);
    const w = q || fm ? [] : S.drafts.filter(w => !ft || w.data.t == ft);
    return `<div class="page"><div class="row sp"><h1>${txt.documents}</h1>${S.docs.length ? `<button class="txt" data-a="gaps">${txt.gapsCheck}</button>` : ''}</div>${lackBox()}${w.length ? `<h2>${txt.drafts}</h2>${draftList(w)}` : ''}<div class="filt"><input id="q" type="search" placeholder="${txt.search}" aria-label="${txt.searchHint}" value="${esc(q)}"><select id="ft" aria-label="${txt.documentType}">${opt(
      [
        ['', txt.allTypes],
        ['r', txt.receipts],
        ['d', txt.invoices],
      ],
      ft,
    )}</select><select id="fm" aria-label="${txt.month}">${opt([['', txt.allMonths], ['y', txt.yearOf + ' ' + yr], ...M.map((x, i) => [i + 1, x + ' ' + yr])], fm)}</select></div>${paged(['docs', ft, fm, yr, q].join(), l, l => lst(l, txt.noDocuments))}</div>`;
  },
  client() {
    const i = cid(),
      c = cl(i),
      l = S.docs.filter(d => d.c == i).sort((a, b) => b.date.localeCompare(a.date) || b.n - a.n),
      w = S.drafts.filter(w => w.data.c == i),
      paid = l.filter(d => d.t == 'r' && d.st != 'cancel');
    return `<div class="page"><div><a class="back" href="#clients">${txt.allClients}</a></div><div class="row sp wr"><div><h1>${esc(c.name)}</h1><p class="mut">${
      [c.phone, ...c.mail.split(',')]
        .filter(Boolean)
        .map(x => `<bdi>${esc(x)}</bdi>`)
        .join(', ') || txt.noContact
    }</p></div><span class="row"><button data-a="client" data-i="${i}">${txt.editDetails}</button></span></div>
 <div><div class="big">${nis(sum(paid))}</div><p class="mut">${paid.length} ${txt.receipts}</p></div>${w.length ? `<h2>${txt.drafts}</h2>${draftList(w)}` : ''}${paged('client' + i, l, l => lst(l, txt.noDocuments))}</div>`;
  },
  clients() {
    const l = S.clients.filter(c => (c.name + c.mail + c.phone).toLowerCase().includes(cq.toLowerCase())),
      tot = {};
    for (const d of inc()) tot[d.c] = (tot[d.c] || 0) + d.amt;
    l.sort(
      (a, b) =>
        (so.k == 'sum' ? (tot[a.id] || 0) - (tot[b.id] || 0) : a.name.localeCompare(b.name, 'he')) * so.d ||
        a.name.localeCompare(b.name, 'he'),
    );
    const sb_ = (k, t) =>
      `<button class="so" data-a="sort" data-i="${k}" aria-pressed="${so.k == k}" aria-label="${t}, ${so.k == k && so.d < 0 ? txt.descending : txt.ascending}">${t}${so.k == k ? ic(so.d > 0 ? 'up' : 'down') : ''}</button>`;
    return `<div class="page"><div class="row sp"><h1>${txt.clients}</h1><span class="row"><button data-a="cimport">${txt.importClients}</button></span></div><input id="cq" type="search" aria-label="${txt.searchClient}" placeholder="${txt.search}" value="${esc(cq)}"><div class="row sp sh">${sb_('name', txt.clientName)}<span class="mut">${l.length} ${txt.clients}</span>${sb_('sum', txt.amount)}</div>${paged(
      ['clients', so.k, so.d, cq].join(),
      l,
      l =>
        `<div class="list">${
          l
            .map(
              c =>
                `<div class="it"><div class="t" role="button" tabindex="0" data-a="hist" data-i="${c.id}"><div class="cut">${esc(c.name)}</div><div class="mut cut">${
                  [c.phone, c.mail]
                    .filter(Boolean)
                    .map(x => `<bdi>${esc(x)}</bdi>`)
                    .join(', ') || txt.noContact
                }</div></div><div class="e"><div>${nis(r2(tot[c.id] || 0))}</div></div><button class="ic" data-a="cmenu" data-i="${c.id}" aria-label="${txt.actions}">${ic('dots')}</button></div>`,
            )
            .join('') || none(txt.noClients)
        }</div>`,
    )}</div>`;
  },
  open() {
    const o = openInvoices();
    return `<div class="page"><div class="row sp"><h1>${txt.openCharges}</h1><h1>${nis(owed(o))}</h1></div>${paged('open', o, o => lst(o, txt.noOpenCharges))}</div>`;
  },
  report() {
    rep.y ??= years()[0];
    const D = repData(),
      by = rep.by,
      old_ = rep.p == 'x' ? txt.yearBefore : rep.y - 1,
      ms = [...new Set(inc().flatMap(d => d.pays.map(p => p.m)))];
    const parts = [
      ['m', M.map((n, i) => [i + 1, n])],
      ['b', [0, 2, 4, 6, 8, 10].map((k, i) => [i + 1, `${M[k]}-${M[k + 1]}`])],
      ['q', [1, 2, 3, 4].map(i => [i, `${txt.quarter} ${i}`])],
      ['h', [1, 2].map(i => [i, `${txt.half} ${i}`])],
    ];
    const chips = [
        rep.p && ['p', repPeriod(1)],
        rep.c && ['c', cl(rep.c).name],
        rep.m && ['m', PM[rep.m][1]],
        rep.q && ['q', '"' + rep.q + '"'],
      ].filter(Boolean),
      mx = Math.max(...D.g.flatMap(g => [g.v, g.p || 0]), 1);
    return `<div class="page"><h1 class="vh">${txt.incomeReport}</h1><div class="rep"><aside class="ask">
 <div class="two"><label>${txt.year}<select id="r-y">${opt([...years().map(y => [y, y]), ...(years().length > 1 ? [['all', txt.allYears]] : [])], rep.y)}</select></label><label>${txt.period}<select id="r-p"${rep.y == 'all' ? ' disabled' : ''}><option value="">${txt.wholeYear}</option><option value="x"${rep.p == 'x' ? ' selected' : ''}>${txt.pickDates}</option>${parts
   .map(
     ([k, l]) =>
       `<optgroup label="${txt.partKinds[k]}">${opt(
         l.map(([v, n]) => [k + '-' + v, n]),
         rep.p,
       )}</optgroup>`,
   )
   .join(
     '',
   )}</select></label></div>${rep.p == 'x' ? `<div class="two eq"><label>${txt.fromDate}<input type="date" id="r-f" value="${rep.f}"></label><label>${txt.toDate}<input type="date" id="r-t" value="${rep.t}"></label></div>` : ''}
 <div><div class="lb">${txt.showBy}</div><div class="bys">${['receipt', 'month', 'client', 'method'].map(k => `<button data-a="repby" data-i="${k}" aria-pressed="${k == by}">${k == 'month' && rep.y == 'all' ? txt.year : txt.repBy[k]}</button>`).join('')}</div></div>
 <details id="r-more"${(rep.open ?? innerWidth > 860) ? ' open' : ''}><summary>${txt.narrow}</summary><div class="st">${cbox('r', txt.client, rep.c)}<label>${txt.paymentMethod}<select id="r-m">${opt([['', txt.allMethods], ...ms.map(m => [m, PM[m][1]])], rep.m)}</select></label><label>${txt.wordInDescription}<input id="r-q" type="search" value="${esc(rep.q)}"></label><label>${txt.dateBasis}<select id="r-basis">${opt(
   [
     ['doc', txt.byReceiptDate],
     ['paid', txt.byPaidDate],
   ],
   rep.basis,
 )}</select></label></div></details></aside>
 <section class="sheet"><div class="shead"><div><h2>${esc(repTitle())}</h2><p>${esc(repSub())}</p></div><div class="big">${nis(D.total)}</div></div>
 ${chips.length ? `<div class="chips">${chips.map(([k, l]) => `<button data-a="unrep" data-i="${k}" aria-label="${txt.removeFilter} ${esc(l)}">${esc(l)}${ic('x')}</button>`).join('')}</div>` : ''}
 ${
   D.count
     ? `<dl class="line"><div><dt>${txt.receipts}</dt><dd>${D.count}</dd></div><div><dt>${txt.averageReceipt}</dt><dd>${nis(Math.round(D.total / D.count))}</dd></div>${D.prev ? `<div><dt>${txt.sameTimeIn} ${old_}</dt><dd>${nis(D.prev)} ${pct(D.total, D.prev)}</dd></div>` : ''}</dl>
 ${
   by == 'receipt'
     ? paged('rep' + JSON.stringify(rep), D.docs, l => lst(l, ''))
     : `<div class="mix" aria-hidden="true">${D.g
         .filter(g => g.v > 0)
         .map(g => `<i style="flex-grow:${g.v};background:${hue(by, g.k)}"></i>`)
         .join(
           '',
         )}</div><div class="rows">${D.g.map(g => `<button class="gr" data-a="drill" data-i="${g.k}" style="--g:${hue(by, g.k)}"><span class="gn cut">${esc(g.n)}</span><span class="gb"><i style="width:${(Math.max(0, g.v) / mx) * 100}%"></i>${g.p > 0 ? `<u style="inset-inline-start:${(g.p / mx) * 100}%"></u>` : ''}</span><span class="gc mut">${[`${g.c} ${txt.receipts}`, share(g.v, D.total)].filter(Boolean).join(', ')}</span><b>${nis(g.v)}</b>${D.prev ? `<span class="gp mut">${g.p ? pct(g.v, g.p) : ''}</span>` : ''}</button>`).join('')}</div>${D.prev ? `<p class="mut key"><u></u>${old_}</p>` : ''}`
 }
 <div class="take"><button class="main" data-a="rpdf">${txt.download} PDF</button><button data-a="csv">${txt.download} CSV</button>${by == 'receipt' ? '' : `<label class="chk"><input type="checkbox" id="r-list"${rep.list ? ' checked' : ''}>${txt.withList}</label>`}</div>`
     : `<p class="mut">${txt.nothingHere}</p>`
 }</section></div></div>`;
  },
  details() {
    const m = S.me,
      bad = missing(),
      f = (k, l, t = 'text') =>
        `<label>${l}<input id="me-${k}" data-k="${k}" type="${t}"${NEED[k] ? ` required aria-invalid="${bad.includes(k)}"` : ''}${k == 'num' ? ' inputmode="numeric" maxlength="9"' : k == 'addr' ? ` placeholder="${txt.addressExample}"` : ''} value="${esc(m[k])}">${m[k] && bad.includes(k) ? `<span class="fe" id="me-${k}-e">${CHECK[k](String(m[k]).trim())}</span>` : ''}</label>`,
      ck = (k, l) =>
        `<label class="chk"><input type="checkbox" id="me-${k}" data-k="${k}"${m[k] ? ' checked' : ''}>${l}</label>`;
    const ta = (k, l, r) =>
      `<label>${l}<textarea id="me-${k}" data-k="${k}" rows="${r}">${esc(m[k])}</textarea></label>`;
    return `<div class="page"><h1>${txt.myDetails}</h1><h2>${txt.interfaceTheme}</h2><div class="themes">${Object.entries(
      THEMES,
    )
      .map(
        ([k, [h, c, n]]) =>
          `<button data-a="theme" data-i="${k}" aria-pressed="${theme() == k}"><i style="background:${h}">${[18, 32, 24, 40].map((y, x) => `<u style="height:${y}px;background:${x == 3 ? n : c}"></u>`).join('')}</i>${txt.themes[k]}</button>`,
      )
      .join(
        '',
      )}</div><div class="grid"><div class="st"><h2>${txt.business}</h2>${missing().length ? `<p class="mut" id="dhint">${txt.detailsHint}</p>` : ''}${f('name', txt.businessName)}${f('num', txt.taxId)}${f('phone', txt.phone, 'tel')}${f('mail', txt.email, 'email')}${f('addr', txt.address)}<h2 style="margin-top:12px">${txt.bankDetails}</h2><p class="mut">${txt.payDetailsHint}</p>${payFields()}
 <h2 style="margin-top:12px">${txt.numbering}</h2><div class="row"><label style="flex:1">${txt.nextReceipt}<input id="num-r" type="number" inputmode="numeric" min="1" step="1" value="${m.numr ?? next('r')}"${locked('r')}></label><label style="flex:1">${txt.nextInvoice}<input id="num-d" type="number" inputmode="numeric" min="1" step="1" value="${m.numd ?? next('d')}"${locked('d')}></label></div><p class="mut">${txt.numberingHint}${S.me.test ? ' ' + txt.numberingBeta : ''}</p></div>
 <div class="st"><h2>${txt.emails}</h2>${RECIBO.sendMail ? ck('auto', txt.emailOnIssue) + ck('rem', txt.emailReminders) + f('days', txt.reminderDays, 'number') : `<p class="mut">${txt.mailOff}</p>`}${f('subj', txt.emailSubject)}${ta('body', txt.emailBody, 7)}<div><p class="mut">${txt.variablesHint}</p><div class="vars">${Object.values(
   txt.placeholders,
 )
   .map(v => `<button data-a="addvar" data-i="${v}">${v.slice(1, -1)}</button>`)
   .join(
     '',
   )}</div></div><div class="row wr"><button data-a="mail">${txt.previewEmail}</button><button data-a="mailreset">${txt.restoreEmail}</button></div></div>
 <div class="st"><h2>${txt.documentDesign}</h2><div class="seg">${[
   ['band', txt.templateBand],
   ['clean', txt.templateClean],
   ['side', txt.templateSide],
 ]
   .map(([k, l]) => `<button data-a="tpl" data-i="${k}" aria-pressed="${m.tpl == k}">${l}</button>`)
   .join('')}</div><div class="row sw" style="gap:16px;padding:6px">${[
   ['#c93a25', txt.red],
   ['#1f5fa8', txt.blue],
   ['#0b7a75', txt.teal],
   ['#8a2d5c', txt.wine],
   ['#2b2b2b', txt.black],
 ]
   .map(
     ([k, l]) =>
       `<button data-a="color" data-i="${k}" style="background:${k}" aria-label="${l}" aria-pressed="${m.color == k}"></button>`,
   )
   .join(
     '',
   )}</div><label class="fl">${txt.logo}<input type="file" id="logo" accept="image/png,image/jpeg,image/webp"><span class="fb">${txt.chooseFile}</span></label>${m.logo ? '<button data-a="nologo" data-i="logo">' + txt.removeLogo + '</button>' : ''}${
   m.logo && m.tpl == 'band'
     ? `<div role="group" aria-label="${txt.logoOnBand}"><p class="mut" style="margin-bottom:6px">${txt.logoOnBand}</p><div class="seg">${[
         ['plain', txt.logoPlain],
         ['white', txt.logoWhite],
         ['plate', txt.logoPlate],
       ]
         .map(([k, l]) => `<button data-a="lst" data-i="${k}" aria-pressed="${(m.lst || 'plain') == k}">${l}</button>`)
         .join('')}</div></div>`
     : ''
 }<label class="fl">${txt.signature}<input type="file" id="sign" accept="image/png,image/jpeg,image/webp"><span class="fb">${txt.chooseFile}</span></label>${m.sign ? '<button data-a="nologo" data-i="sign">' + txt.removeSignature + '</button>' : ''}${ta('notes', txt.defaultNotes, 2)}${ta('foot', txt.defaultFooter, 2)}<canvas id="tplcv" data-a="full" style="cursor:zoom-in" role="img" aria-label="${txt.templatePreview}"></canvas><div class="row"><button data-a="full">${txt.fullSize}</button></div></div></div>
 <section class="st backup"><h2>${txt.backup}</h2><p class="mut">${txt.backupHint}</p><div class="row wr"><button data-a="backup">${txt.backupDo}</button><span class="mut">${lastBackup()}</span></div></section>
 <div class="row"><button data-a="import">${txt.importReceipts}</button><button data-a="logout">${txt.signOut}</button></div><div class="bar row"><button class="main" data-a="save"${orig ? '' : ' disabled'}>${txt.save}</button><button data-a="discard"${orig ? '' : ' disabled'}>${txt.discard}</button></div></div>`;
  },
};
const render = () => {
  const v = view();
  $('#biz').textContent = S.me.name;
  $('#nav').innerHTML = Object.entries(V)
    .filter(([k]) => k != 'details')
    .map(
      ([k, l]) =>
        `<a href="#${k}"${k == v || (k == 'clients' && v == 'client') ? ' aria-current="page"' : ''}>${P[k] ? ic(k) : ''}${l}</a>`,
    )
    .join('');
  const g = $('#gear');
  v == 'details' ? g.setAttribute('aria-current', 'page') : g.removeAttribute('aria-current');
  const nb = $('#new'),
    nw = {
      clients: ['client', '', txt.newClient],
      open: ['newd', '', txt.newInvoice],
      docs: ft == 'd' ? ['newd', '', txt.newInvoice] : ['newr', '', txt.newReceipt],
      client: ['new', cid(), txt.newDocument],
    }[v] || ['new', '', txt.newDocument];
  nb.dataset.a = nw[0];
  nb.dataset.i = nw[1] || '';
  nb.textContent = nw[2];
  $('#main').innerHTML = R[v]();
  redraw();
};
const dlg = (h, sm) => {
  const d = $('#dlg');
  d.className = sm ? 'sm' : '';
  d.innerHTML = h;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  redraw();
};
const bigDlg = h => {
  dlg(h);
  $('#dlg').className = 'big-doc';
  redraw();
};
const mailDlg = (d, msg) => {
  const c = cl(d.c);
  dlg(
    `<div class="st"><h2>${msg || txt.emailWillLook}</h2><p class="mut">${S.me.test ? txt.testNoMail + ' ' : ''}${txt.emailNotConnected}PDF ${txt.andSendIt}</p><div><b>${txt.emailTo}</b> <bdi>${esc(d.id ? c.mail || txt.noClientEmail : 'client@example.com')}</bdi></div><div><b>${txt.emailSubjectLabel}</b> ${esc(fill(S.me.subj || SUBJ, d))}</div><div class="mail">${esc(fill(S.me.body || BODY, d))}</div><div class="row">${d.id ? `<button class="main" data-a="pdf" data-i="${d.id}">${txt.download} PDF</button>` : ''}<button data-a="close">${txt.close}</button></div></div>`,
    1,
  );
};
