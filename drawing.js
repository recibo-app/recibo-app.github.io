'use strict';
/* Draws a document or a report page on a canvas. The same drawing serves the screen and the PDF */

/* A real document keeps the business details and design it was issued with. A test one follows the current settings, so designs can be tried */
const look = d => (d.biz && !(d.biz.test && S.me.test) ? d.biz : S.me);
const checkLine = p => {
  const b = txt.banks.find(([c]) => c == p.bank && c != 'other');
  return [
    `${txt.numberShort} ${p.no}`,
    p.bank && p.bank != 'other' && `${txt.bankName} ${b ? `${b[1]} (${b[0]})` : p.bank}`,
    p.br && `${txt.branch} ${p.br}`,
    p.acc && `${txt.account} ${p.acc}`,
  ]
    .filter(Boolean)
    .join(', ');
};
/* The document itself: one drawing serves both the preview and the PDF */
const draw = (cv, d) => {
  const W = 1240,
    H = 1754,
    x = cv.getContext('2d'),
    m = look(d),
    c = who(d),
    logo = d.imp ? null : img(m.logo),
    sign = d.imp ? null : img(m.sign),
    test = m.test,
    draft = !d.id, // not issued yet: the word for draft is required on it (annex E (a)(3))
    r = d.t == 'r',
    col = m.color,
    side = m.tpl == 'side',
    band = m.tpl == 'band',
    INK = '#1f2328',
    MUT = '#6b7076',
    BAR = 350,
    L = side ? 76 : 104,
    R = side ? W - BAR - 64 : W - 104;
  /* on screen the drawing matches the size shown, which keeps small text sharp */
  const K = cv.isConnected && cv.clientWidth ? Math.min(2.5, (cv.clientWidth * devicePixelRatio) / W) : 2;
  cv.width = Math.round(W * K);
  cv.height = Math.round(H * K);
  x.scale(K, K);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, W, H);
  x.direction = 'rtl';
  x.textBaseline = 'alphabetic';
  /* all text sizes in one place */
  const F = (w, sz) => `${w} ${Math.max(17, sz * 0.88)}px Heebo,Arial`;
  const T = (s, px, py, sz, w = 400, c = INK, al = 'right', mw = 1000) => {
    x.font = F(w, sz);
    x.fillStyle = c;
    x.textAlign = al;
    x.fillText(s, px, py, mw);
  };
  const wide = (s, sz, w) => {
    x.font = F(w, sz);
    return x.measureText(s).width;
  };
  const lines = (s, sz, max) => {
    x.font = F(400, sz);
    const o = [];
    for (const p of String(s || '').split('\n')) {
      let l = '';
      for (const w of p.split(' ')) {
        if (l && x.measureText(l + w).width > max) {
          o.push(l);
          l = '';
        }
        l += w + ' ';
      }
      o.push(l);
    }
    return o;
  };
  const rule = (y, h = 1.5, c = '#e1e4e7') => {
    x.fillStyle = c;
    x.fillRect(L, y, R - L, h);
  };
  const box = (a, b, w, h, k, f) => {
    x.fillStyle = f;
    x.beginPath();
    x.roundRect ? x.roundRect(a, b, w, h, k) : x.rect(a, b, w, h);
    x.fill();
  };
  const tint = (a, b, w, h, k) => {
    x.save();
    x.globalAlpha = 0.08;
    box(a, b, w, h, k, col);
    x.restore();
  };
  /* the logo keeps its shape and sits on the left, centred on the line cy */
  const mark = (cy, mw, mh, st) => {
    const pad = st == 'plate' ? 14 : 0,
      k = Math.min((mw - 2 * pad) / logo.width, (mh - 2 * pad) / logo.height),
      w = logo.width * k,
      h = logo.height * k;
    if (pad) box(L, cy - h / 2 - pad, w + 2 * pad, h + 2 * pad, 12, '#fff');
    x.drawImage(st == 'white' ? whiten(logo) : logo, L + pad, cy - h / 2, w, h);
    return w + 2 * pad;
  };
  const wm = d.st == 'cancel' ? txt.cancelled : d.imp ? txt.copy : test ? txt.testMark : draft ? txt.draftMark : '';
  x.save();
  x.translate((L + R) / 2, 1180);
  x.rotate(-0.16);
  T(
    wm,
    0,
    0,
    140,
    700,
    d.st == 'cancel' ? 'rgba(179,38,30,.14)' : draft && !test ? 'rgba(0,0,0,.13)' : 'rgba(0,0,0,.04)',
    'center',
  );
  x.restore();
  const name = TN[d.t],
    num = String(d.n || ''),
    dealer = `${txt.exemptDealer} ${m.num}`,
    info = [m.addr, m.phone, m.mail].filter(Boolean),
    how = r
      ? []
      : String(m.bank || '')
          .split(' | ')
          .filter(Boolean)
          .flatMap(s => s.split(', '))
          .slice(0, 6);
  let y;
  /* sender, in one of three layouts */
  if (side) {
    const E = W - 52,
      mw = BAR - 92;
    tint(W - BAR, 0, BAR, H, 0);
    x.fillStyle = col;
    x.fillRect(W - 14, 0, 14, H);
    let v = 84;
    for (const l of lines(m.name, 38, mw * 0.94)) {
      v += 40;
      T(l.trim(), E, v, 38, 700, col, 'right', mw);
      v += 6;
    }
    v += 34;
    T(dealer, E, v, 22, 400, '#4a4f55', 'right', mw);
    v += 30;
    x.save();
    x.globalAlpha = 0.3;
    x.fillStyle = col;
    x.fillRect(E - mw, v, mw, 1.5);
    x.restore();
    v += 16;
    for (const s of info)
      for (const l of lines(s, 22, mw)) {
        v += 34;
        T(l.trim(), E, v, 22, 400, INK, 'right', mw);
      }
    y = 142;
    if (logo) {
      mark(120, 300, 120);
      y = 276;
    }
  } else if (band) {
    /* the header carries the sender and the title, and the strip under it says who and when */
    x.save();
    x.beginPath();
    x.rect(0, 0, W, 336);
    x.clip();
    x.fillStyle = col;
    x.fillRect(0, 0, W, 336);
    x.fillStyle = '#fff';
    for (const [a, b, q, o] of [
      [120, 30, 330, 0.06],
      [330, 330, 210, 0.05],
    ]) {
      x.globalAlpha = o;
      x.beginPath();
      x.arc(a, b, q, 0, 7);
      x.fill();
    }
    x.restore();
    const FW = 'rgba(255,255,255,.88)',
      used = logo ? mark(104, 300, 136, m.lst) : 0,
      room = R - L - (used ? used + 40 : 0);
    T(m.name, R, 100, 42, 700, '#fff', 'right', room);
    T(dealer, R, 140, 22, 400, FW, 'right', room);
    x.fillStyle = 'rgba(255,255,255,.28)';
    x.fillRect(L, 204, R - L, 1.5);
    y = 286;
  } else {
    T(m.name, R, 112, 42, 700, INK, 'right', 600);
    T(dealer, R, 150, 22, 400, MUT, 'right', 500);
    if (logo) {
      mark(122, 300, 130);
      T(info.join('  |  '), R, 190, 21, 400, MUT, 'right', 640);
    } else info.forEach((s, i) => T(s, L, 96 + i * 32, 22, 400, MUT, 'left', 420));
    rule(236);
    y = 328;
  }
  /* what it is */
  const nw = wide(name + ' ', 50, 700);
  T(name, R, y, 50, 700, band ? '#fff' : INK);
  T(num, R - nw, y, 50, 400, band ? '#fff' : col, 'right', 360);
  const tag =
      d.st == 'cancel'
        ? `${txt.cancelled} ${d.cat ? dt(d.cat) : ''}`.trim()
        : d.imp || d.copied
          ? txt.copy
          : draft
            ? txt.draftMark
            : txt.original,
    tc = band ? '#fff' : d.st == 'cancel' ? '#b3261e' : MUT,
    tw = wide(tag, 21, 500),
    tx = R - nw - wide(num, 50, 400) - 24 - tw - 32;
  x.strokeStyle = tc;
  x.lineWidth = 1.5;
  x.beginPath();
  x.roundRect ? x.roundRect(tx, y - 33, tw + 32, 36, 18) : x.rect(tx, y - 33, tw + 32, 36);
  x.stroke();
  T(tag, tx + 16, y - 8.5, 21, 500, tc, 'left');
  /* who and when */
  if (band) {
    tint(0, 336, W, 150, 0);
    y = 382;
  } else y += 74;
  const C2 = L + (R - L) * (r ? 0.56 : 0.42),
    LB = (s, px, al = 'right') => T(s, px, y, 20, 400, MUT, al);
  LB(txt.to, R);
  T(c.name || txt.clientName, R, y + 36, 28, 600, INK, 'right', R - C2 - 30);
  if (c.phone) T(c.phone, R, y + 68, 22, 400, MUT);
  LB(txt.date, C2);
  T(dt(d.date), C2, y + 36, 25, 500);
  if (!r) {
    LB(txt.payBy, L, 'left');
    T(dt(d.due || d.date), L, y + 36, 25, 500, INK, 'left');
  }
  /* what for */
  if (band) y = 540;
  else y += c.phone ? 124 : 96;
  const inv = d.ref && S.docs.find(x => x.id == d.ref);
  LB(r ? txt.forWork + (inv ? ` (${txt.byInvoice} ${inv.n})` : '') : txt.forWork, R);
  T(d.desc || txt.workDescription, R, y + 36, 28, 600, INK, 'right', R - L);
  y += 74;
  /* the parts below the rows are measured first, so the rows get what is left */
  const list = r ? d.pays || [] : d.items || [],
    mine = !d.imp && (sign || test || r), // without a picture, a receipt gets an empty line to sign by hand
    notes = d.notes ? lines(d.notes, 23, R - L - (mine ? 310 : 0)) : [],
    foot = d.foot ? lines(d.foot, 20, R - L) : [],
    low = band && info.length ? 62 : 0,
    label = d.imp ? txt.importedCopy : test ? txt.testDocument : draft ? txt.draftNote : '',
    lb = label ? 28 : 0,
    end = H - 84 - low - lb - foot.length * 28 - (foot.length ? 22 : 0),
    cut = d.disc > 0 ? 84 : 0,
    TW = side ? 380 : 430,
    th = Math.max(cut + 104, how.length ? how.length * 32 + 44 : 0),
    nh = Math.max(notes.length ? notes.length * 33 + 36 : 0, mine ? 172 : 0),
    tall = p => (r && p.m == 'check' && p.no ? 1.46 : 1), // a check has a second line
    pitch = Math.min(
      58,
      (end - y - 52 - 26 - th - nh - 20) /
        Math.max(
          1,
          list.reduce((a, p) => a + tall(p), 0),
        ),
    );
  const Q = L + (R - L) * 0.47,
    PR = L + (R - L) * 0.25,
    head = r
      ? [
          [txt.paymentMethod, R - 18, 'right'],
          [txt.date, L + (R - L) * 0.56, 'right'],
          [txt.amount, L + 18, 'left'],
        ]
      : [
          [txt.details, R - 18, 'right'],
          [txt.quantity, Q, 'center'],
          [txt.price, PR, 'left'],
          [txt.total, L + 18, 'left'],
        ];
  tint(L, y, R - L, 46, 8);
  head.forEach(([s, p, al]) => T(s, p, y + 31, 20, 500, '#4a4f55', al));
  y += 50;
  list.forEach((p, i) => {
    const b = y + pitch * 0.5 + 9;
    if (r) {
      T(PM[p.m][1], R - 18, b, 25);
      T(p.date ? (p.m == 'check' ? txt.dueShort + ' ' : '') + dt(p.date) : '', L + (R - L) * 0.56, b, 25);
      T(nis(p.amt || 0), L + 18, b, 25, 500, INK, 'left', 300);
      if (tall(p) > 1) T(checkLine(p), R - 18, b + pitch * 0.57, 21, 400, MUT, 'right', R - L - 36);
    } else {
      T(p.name || txt.details, R - 18, b, 25, 400, INK, 'right', R - Q - 70);
      T(String(p.qty), Q, b, 25, 400, INK, 'center');
      T(nis(p.price || 0), PR, b, 25, 400, INK, 'left', Q - PR - 40);
      T(nis(r2(p.qty * p.price)), L + 18, b, 25, 500, INK, 'left', PR - L - 36);
    }
    y += pitch * tall(p);
    rule(y - 1);
  });
  /* the sum, and for an invoice how to pay it */
  y += 26;
  let v = y;
  if (d.disc > 0) {
    for (const [l, a] of [
      [txt.beforeDiscount, nis(r2((d.amt || 0) + d.disc))],
      [txt.discount + (d.pct ? ` ${d.pct}%` : ''), '\u2066-' + nis(d.disc) + '\u2069'],
    ]) {
      T(l, L + TW - 20, v + 26, 23, 400, MUT);
      T(a, L + 18, v + 26, 23, 400, MUT, 'left', 180);
      v += 38;
    }
    v += 8;
  }
  tint(L, v, TW, 76, 10);
  T(r ? txt.totalPaid : txt.totalDue, L + TW - 18, v + 46, 23, 500, '#4a4f55');
  T(nis(d.amt || 0), L + 18, v + 50, 35, 600, col, 'left', TW - 180);
  if (how.length) {
    T(txt.howToPay, R, y + 24, 20, 400, MUT);
    how.forEach((s, i) => T(s, R, y + 60 + i * 32, 23, 400, INK, 'right', R - L - TW - 40));
  }
  y += th + 26;
  notes.forEach((l, i) => T(l, R, y + 20 + i * 33, 23, 400, '#3b4046'));
  /* signature */
  if (mine) {
    const sy = y + 104;
    if (sign) {
      const k = Math.min(230 / sign.width, 92 / sign.height);
      x.drawImage(sign, L + 130 - (sign.width * k) / 2, sy - 8 - sign.height * k, sign.width * k, sign.height * k);
    } else if (test) scribble(x, L + 28, sy - 84);
    x.fillStyle = '#b9bec3';
    x.fillRect(L, sy, 260, 1.5);
    T(txt.signature, L + 130, sy + 28, 19, 400, MUT, 'center');
  }
  /* bottom of the page */
  rule(H - 72 - low - lb - foot.length * 28 - (foot.length ? 14 : 0));
  foot.forEach((l, i) => T(l, R, H - 70 - low - lb - (foot.length - 1 - i) * 28 - 8, 20, 400, '#4a4f55'));
  if (low) {
    x.fillStyle = col;
    x.fillRect(0, H - low, W, low);
    const z = info.length > 1 ? (R - L) / (info.length - 1) : 0;
    info.forEach((s, i) =>
      T(
        s,
        R - i * z,
        H - low / 2 + 7,
        21,
        400,
        '#fff',
        i == 0 ? 'right' : i == info.length - 1 ? 'left' : 'center',
        420,
      ),
    );
  }
  T(
    `${name} ${num}, ${draft ? '' : `${txt.issuedOn}${dt(d.on || today())}${d.imp || !d.at ? '' : ' ' + d.at}, `}${txt.pageOneOfOne}`,
    R,
    H - 36 - low,
    18,
    400,
    MUT,
  );
  if (lb) T(label, R, H - 36 - low - lb, 18, 400, MUT);
  const by = txt.madeWith,
    bw = wide(by + ' ', 18, 400);
  T('recibo', L, H - 36 - low, 18, 600, MUT, 'left');
  T(by, L + wide('recibo ', 18, 600) + wide(by, 18, 400), H - 36 - low, 18, 400, MUT);
  appMark(x, L + wide('recibo ', 18, 600) + bw + 4, H - 53 - low, 22);
  return pitch >= 40 && foot.length <= 5;
};
/* A curve given as absolute M, L, C and Z commands */
const ink = (x, d, fill) => (x.ink ? x.ink(d, fill) : fill ? x.fill(new Path2D(d)) : x.stroke(new Path2D(d)));
/* The app icon, small, beside the "made with" line */
const appMark = (x, a, b, z) => {
  const k = z / 64;
  const R = (c, X, Y, w, h) => {
    x.fillStyle = c;
    x.fillRect(a + X * k, b + Y * k, w * k, h * k);
  };
  x.fillStyle = '#0b4654';
  x.beginPath();
  x.roundRect ? x.roundRect(a, b, z, z, 15 * k) : x.rect(a, b, z, z);
  x.fill();
  const P = (X, Y) => `${+(a + X * k).toFixed(2)} ${+(b + Y * k).toFixed(2)}`;
  x.fillStyle = '#fff';
  ink(
    x,
    `M${P(15, 9)}L${P(49, 9)}L${P(49, 55)}L${P(43.3, 50.5)}L${P(37.7, 55)}L${P(32, 50.5)}L${P(26.3, 55)}L${P(20.7, 50.5)}L${P(15, 55)}Z`,
    true,
  );
  R('#2f97a6', 22, 31, 5, 11);
  R('#2f97a6', 29.5, 25, 5, 17);
  R('#ff6a50', 37, 18, 5, 24);
};
/* An invented signature for test businesses that have not uploaded one. It is never drawn for a real business */
const scribble = (x, a, b) => {
  x.save();
  x.translate(a, b);
  x.strokeStyle = '#1c3f8f';
  x.lineCap = x.lineJoin = 'round';
  x.lineWidth = 3;
  ink(
    x,
    'M8 58C22 20 44-4 50 8C56 22 26 74 20 70C14 64 52 34 66 36C78 38 58 62 66 62C76 62 84 36 92 38C98 40 86 62 94 61C104 60 108 24 122 10C130 4 128 22 118 44C112 60 116 66 126 56C136 46 142 40 146 44C150 50 142 60 150 60C162 60 170 44 200 40',
  );
  x.lineWidth = 2;
  ink(x, 'M2 80C60 66 130 68 192 74C160 74 120 78 96 86');
  x.restore();
};
/* One report page: a heading that states exactly what was asked, then a table */
const repPage = (cv, o, cols, rows, pg, n) => {
  const W = 1240,
    H = 1754,
    R = 1150,
    L = 90,
    x = cv.getContext('2d'),
    m = S.me;
  cv.width = W;
  cv.height = H;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, W, H);
  x.direction = 'rtl';
  const fit = (s, w) => {
      s = String(s);
      if (x.measureText(s).width <= w) return s;
      while (s && x.measureText(s + '\u2026').width > w) s = s.slice(0, -1);
      return s + '\u2026';
    },
    T = (s, px, y, sz, w = 400, col = '#222', al = 'right', mw = 1000) => {
      x.font = `${w} ${sz}px Heebo,Arial`;
      x.fillStyle = col;
      x.textAlign = al;
      x.fillText(fit(s, mw), px, y);
    };
  T(o.title, R, 125, 44, 700, m.color, 'right', 640);
  T(o.sub, R, 172, 26, 400, '#444', 'right', 640);
  T(m.name, L, 115, 30, 600, '#222', 'left', 380);
  T(`${txt.exemptDealer} ${m.num}`, L, 155, 24, 400, '#555', 'left', 380);
  T(`${txt.total} ${nis(o.total)}`, R, 235, 34, 600);
  T(`${o.count} ${txt.receipts}`, L, 235, 26, 400, '#555', 'left');
  const row = (v, y, w) => v.forEach((s, i) => T(s, cols[i][1], y, 24, w, '#222', cols[i][2], cols[i][3]));
  x.fillStyle = '#ece6e4';
  x.fillRect(L, 275, R - L, 54);
  row(
    cols.map(c => c[0]),
    311,
    600,
  );
  rows.forEach((v, i) => {
    const y = 329 + i * 52;
    if (i % 2) {
      x.fillStyle = '#f8f4f2';
      x.fillRect(L, y, R - L, 52);
    }
    row(v, y + 35, 400);
  });
  T(m.test ? txt.testReport : '', R, H - 60, 22, 400, '#777');
  T(`${txt.page} ${pg} ${txt.of} ${n}`, L, H - 60, 22, 400, '#777', 'left');
  return cv;
};
const sample = () => ({
  t: 'r',
  n: S.next.r,
  date: today(),
  cs: { name: txt.sampleClient, phone: '' },
  desc: txt.workDescription,
  amt: 1000,
  pays: [{ m: 'bank', date: today(), amt: 1000 }],
  notes: S.me.notes,
  foot: S.me.foot,
});
/* Documents are always drawn in Heebo, whatever the interface theme uses */
const docFonts = () =>
  Promise.all([400, 500, 600, 700].map(w => document.fonts.load(w + ' 30px Heebo', '\u05d0A1\u20aa')));
const redraw = () => {
  const a = $('#tplcv');
  if (a) draw(a, sample());
  const u = $('#fullcv');
  if (u) draw(u, sample());
  const b = $('#newcv');
  if (b && S.draft) draw(b, readDraft());
  const w = $('#prevcv');
  if (w && S.draft) draw(w, { ...S.draft, date: docDate(S.draft), n: next(S.draft.t) });
  const c = $('#viewcv');
  if (c)
    draw(
      c,
      S.docs.find(d => d.id == c.dataset.id),
    );
};
