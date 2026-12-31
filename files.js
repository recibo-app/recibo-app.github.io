'use strict';
/* PDF files: writing them, keeping the fixed ones, original and copy, sharing */

const put = (name, data) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
/* Opens with the whole page in view; without this the library asks the reader to fill the width of the window */
const newPdf = () => {
  const p = new jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  p.setDisplayMode('fullpage');
  return p;
};
/* Right-to-left order for one line, as in the Unicode rules: a PDF stores letters in the order they are seen */
const visual = str => {
  const run = (a, base) => {
    const n = a.length,
      t = a.map(c =>
        Array.isArray(c)
          ? 'N'
          : /[\u0590-\u05ff]/.test(c)
            ? 'R'
            : /[0-9]/.test(c)
              ? 'E'
              : /\p{L}/u.test(c)
                ? 'L'
                : /[-+]/.test(c)
                  ? 'S'
                  : /[,.:\/\u00a0]/.test(c)
                    ? 'C'
                    : /[%#$\u20aa\u20ac\u00a3\u00b0]/.test(c)
                      ? 'T'
                      : 'N',
      );
    for (let i = 1; i < n - 1; i++) if ((t[i] == 'S' || t[i] == 'C') && t[i - 1] == 'E' && t[i + 1] == 'E') t[i] = 'E';
    for (let i = 0; i < n; i++)
      if (t[i] == 'T') {
        let j = i;
        while (t[j] == 'T') j++;
        if (t[i - 1] == 'E' || t[j] == 'E') t.fill('E', i, j);
        i = j;
      }
    let last = base;
    for (let i = 0; i < n; i++) {
      if ('SCT'.includes(t[i])) t[i] = 'N';
      if (t[i] == 'R' || t[i] == 'L') last = t[i];
      else if (t[i] == 'E' && last == 'L') t[i] = 'L';
    }
    for (let i = 0; i < n; i++)
      if (t[i] == 'N') {
        let j = i;
        while (t[j] == 'N') j++;
        const q = v => (v == null ? base : v == 'L' ? 'L' : 'R'),
          l = q(t[i - 1]),
          g = q(t[j]);
        t.fill(l == g ? l : base, i, j);
        i = j;
      }
    const lv = t.map(v => (base == 'R' ? (v == 'R' ? 1 : 2) : v == 'L' ? 0 : v == 'R' ? 1 : 2)),
      o = a.map((c, i) =>
        Array.isArray(c)
          ? run(c, 'L')
          : lv[i] % 2
            ? { '(': ')', ')': '(', '[': ']', ']': '[', '<': '>', '>': '<' }[c] || c
            : c,
      );
    for (let k = 2; k > 0; k--)
      for (let i = 0; i < n; i++)
        if (lv[i] >= k) {
          let j = i;
          while (j < n && lv[j] >= k) j++;
          const z = o.slice(i, j).reverse(),
            y = lv.slice(i, j).reverse();
          o.splice(i, j - i, ...z);
          lv.splice(i, j - i, ...y);
          i = j;
        }
    return o.join('');
  };
  const all = [],
    st = [all];
  for (const c of str) {
    if (c == '\u2066') {
      const a = [];
      st.at(-1).push(a);
      st.push(a);
    } else if (c == '\u2069') {
      if (st.length > 1) st.pop();
    } else st.at(-1).push(c);
  }
  return run(all, 'R');
};
/* Font files for the PDF, loaded on the first download */
let faces = null;
const pdfFonts = () =>
  (faces ||= Promise.all(
    [400, 500, 600, 700].map(async w => {
      const a = await fetch(`fonts/heebo-${w}.ttf`);
      if (!a.ok) throw Error('Failed to fetch');
      let b = '';
      for (const c of new Uint8Array(await a.arrayBuffer())) b += String.fromCharCode(c);
      return [w, btoa(b)];
    }),
  ).catch(e => {
    faces = null;
    throw e;
  }));
/* The four Rtl and Visual options below stop the library from reordering a line that is already in order: without them it reverses digits */
/* A pen with the canvas commands that the drawings use, writing real text and shapes into a PDF page */
const pdfPen = p => {
  const K = 210 / 1240,
    own = ['fillStyle', 'strokeStyle', 'lineWidth', 'globalAlpha', 'font', 'textAlign', 'ox', 'oy', 'rot'],
    stack = [];
  let path = [];
  const rgba = c =>
    c[0] == '#'
      ? [...(c.length == 4 ? [...c.slice(1)].map(h => h + h) : c.slice(1).match(/../g)).map(h => parseInt(h, 16)), 1]
      : c.match(/[\d.]+/g).map(Number);
  const paint = (c, f) => {
    const [a, b, g, o = 1] = rgba(c),
      v = o * x.globalAlpha;
    p.saveGraphicsState();
    if (v < 1) p.setGState(new p.GState({ opacity: v, 'stroke-opacity': v }));
    p.setFillColor(a, b, g);
    p.setDrawColor(a, b, g);
    p.setTextColor(a, b, g);
    p.setLineWidth(x.lineWidth * K);
    p.setLineCap('round');
    p.setLineJoin('round');
    f();
    p.restoreGraphicsState();
  };
  const face = () => {
    const [w, z] = x.font.split(' ');
    p.setFont('Heebo' + w, 'normal');
    p.setFontSize((parseFloat(z) * K * 72) / 25.4);
  };
  const X = v => (v + x.ox) * K,
    Y = v => (v + x.oy) * K,
    shape = k => {
      for (const [t, a, b, w, h, q] of path)
        t == 'o'
          ? p.circle(X(a), Y(b), w * K, k)
          : q
            ? p.roundedRect(X(a), Y(b), w * K, h * K, q * K, q * K, k)
            : p.rect(X(a), Y(b), w * K, h * K, k);
    };
  const x = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    globalAlpha: 1,
    font: '400 20px',
    textAlign: 'right',
    ox: 0,
    oy: 0,
    rot: 0,
    scale() {},
    save() {
      stack.push(Object.fromEntries(own.map(k => [k, x[k]])));
      p.saveGraphicsState();
    },
    restore() {
      Object.assign(x, stack.pop());
      p.restoreGraphicsState();
    },
    translate(a, b) {
      x.ox += a;
      x.oy += b;
    },
    rotate(a) {
      x.rot = a;
    },
    beginPath() {
      path = [];
    },
    rect(a, b, w, h) {
      path.push(['r', a, b, w, h]);
    },
    roundRect(a, b, w, h, q) {
      path.push(['r', a, b, w, h, q]);
    },
    arc(a, b, q) {
      path.push(['o', a, b, q]);
    },
    fill() {
      paint(x.fillStyle, () => shape('F'));
    },
    stroke() {
      paint(x.strokeStyle, () => shape('S'));
    },
    clip() {
      shape(null);
      p.clip();
      p.discardPath();
    },
    fillRect(a, b, w, h) {
      paint(x.fillStyle, () => p.rect(X(a), Y(b), w * K, h * K, 'F'));
    },
    measureText(s) {
      face();
      return { width: p.getTextWidth(String(s).replace(/[\u2066\u2069]/g, '')) / K };
    },
    fillText(s, a, b, most = 1e4) {
      s = String(s);
      if (!s.trim()) return;
      const v = visual(s);
      face();
      const m = p.getFont().metadata;
      for (const c of v) if (!m.characterToGlyph(c.codePointAt(0))) throw Error('no glyph');
      let w = p.getTextWidth(v) / K;
      if (w > most) {
        p.setFontSize((p.getFontSize() * most) / w);
        w = most;
      }
      const l = x.textAlign == 'right' ? -w : x.textAlign == 'center' ? -w / 2 : 0,
        z = p.getFontSize();
      paint(x.fillStyle, () => {
        p.setFontSize(z);
        p.text(v, X(a + l * Math.cos(x.rot)), Y(b + l * Math.sin(x.rot)), {
          angle: (-x.rot * 180) / Math.PI,
          isInputVisual: true,
          isOutputVisual: true,
          isInputRtl: true,
          isOutputRtl: true,
        });
      });
    },
    drawImage(i, a, b, w, h) {
      const c = document.createElement('canvas');
      c.width = i.width;
      c.height = i.height;
      c.getContext('2d').drawImage(i, 0, 0);
      p.addImage(c.toDataURL('image/png'), 'PNG', X(a), Y(b), w * K, h * K, undefined, 'FAST');
    },
    ink(d, fill) {
      const ops = d.match(/[MLCZ][^MLCZ]*/g);
      paint(fill ? x.fillStyle : x.strokeStyle, () => {
        for (const o of ops) {
          const n = (o.slice(1).match(/-?[\d.]+/g) || []).map((v, i) => (i % 2 ? Y(+v) : X(+v)));
          if (o[0] == 'M') p.moveTo(...n);
          else if (o[0] == 'L') p.lineTo(...n);
          else if (o[0] == 'C') for (let i = 0; i < n.length; i += 6) p.curveTo(...n.slice(i, i + 6));
          else p.close();
        }
        fill ? p.fill() : p.stroke();
      });
    },
  };
  return x;
};
/* Draws pages as real text. A letter that the font does not have, such as an emoji, turns the file into pictures instead of losing it */
const drawPdf = async (f, title) => {
  const fonts = await pdfFonts();
  for (const real of [true, false]) {
    const p = newPdf();
    p.setProperties({ title, creator: 'recibo' });
    p.setLanguage('he');
    try {
      if (real) {
        for (const [w, b] of fonts) {
          p.addFileToVFS(`heebo-${w}.ttf`, b);
          p.addFont(`heebo-${w}.ttf`, 'Heebo' + w, 'normal');
        }
        f(p, g => g({ getContext: () => pdfPen(p) }));
      } else
        f(p, g => {
          const c = document.createElement('canvas');
          g(c);
          p.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
        });
      return p.output('blob');
    } catch (e) {
      if (!real || e.message != 'no glyph') throw e;
    }
  }
};
const docPdf = async d => {
  await docFonts();
  const im = d.imp ? [] : [look(d).logo, look(d).sign].filter(Boolean);
  if ((await Promise.all(im.map(getImg))).includes(null)) throw Error('image missing');
  return drawPdf((p, on) => on(cv => draw(cv, d)), `${TN[d.t]} ${d.n}`);
};
const kindOf = d => (d.st == 'cancel' ? 'cancelled' : d.imp || d.copied ? 'copy' : 'original');
const fileName = (d, kind) => `${d.t == 'r' ? 'receipt' : 'invoice'}-${d.n}${kind == 'copy' ? '-copy' : ''}.pdf`;
/* Another device may have cancelled the document since this screen was loaded, so the server is asked before a file leaves */
const stillValid = async d => {
  if (d.st == 'cancel') return true;
  const x = ok(await sb.from('documents').select('status').eq('id', d.id).single());
  if (x.status != 'cancelled') return true;
  await load();
  if ($('#dlg').open) A.close();
  render();
  toast(txt.cancelledElsewhere);
  return false;
};
/* A file that leaves the system. It is ready before the original is taken, so a failure does not use it up */
const leave = async d => {
  if (!(await stillValid(d))) return null;
  let kind = kindOf(d),
    f = await pdfOf(d, kind);
  if (kind == 'original') {
    const first = await rpc('take_original', { p_document: d.id });
    d.copied = true;
    if (!first) {
      if (!(await stillValid(d))) return null;
      kind = 'copy';
      f = await pdfOf(d, kind);
    }
  }
  return { f, first: kind == 'original', name: fileName(d, kind) };
};
/* Shared from a phone: the original is taken only once the share went through, so closing the sheet does not use it up */
let sharing = null;
const shareNow = async () => {
  const { d, file, kind } = sharing;
  await navigator.share({ files: [file] });
  if (kind == 'original') {
    await rpc('take_original', { p_document: d.id });
    d.copied = true;
  }
  A.close();
  redraw();
  toast(txt.shared);
};
/* Israeli numbers to the form WhatsApp expects. Anything unclear stays empty, and the chat is picked by hand */
const waPhone = v => {
  const n = String(v || '').replace(/[^\d+]/g, '');
  return /^05\d{8}$/.test(n)
    ? '972' + n.slice(1)
    : /^\+?9725\d{8}$/.test(n)
      ? n.replace('+', '')
      : /^\+\d{8,15}$/.test(n)
        ? n.slice(1)
        : '';
};
/* The files of an issued document are kept in storage, where they can be added but never replaced or deleted, so a later
   design does not change them. Test documents are drawn again each time, unless the switch in config.js is on */
const keeps = d => !d.imp && (!d.biz.test || RECIBO.keepTestPdfs),
  keptName = (d, k) => `${d.t == 'r' ? 'receipt' : 'invoice'}-${d.n}-${k}.pdf`;
/* S.kept holds the names of the stored files, and stays empty until the list has arrived. saving holds documents being stored right now */
const saving = new Set(),
  lacks = d =>
    S.kept && keeps(d) && !saving.has(d.id)
      ? ['original', 'copy', ...(d.st == 'cancel' ? ['cancelled'] : [])].filter(k => !S.kept.has(keptName(d, k)))
      : [],
  lacking = () => S.docs.filter(d => lacks(d).length);
const calm = () => {
  if (S.me.id && ['home', 'docs'].includes(view()) && !/^(INPUT|SELECT)$/.test(document.activeElement?.tagName))
    render();
}; // never while she types
const loadKept = async () => {
  const s = S,
    o = new Set();
  if (!s.docs.some(keeps)) return;
  for (let i = 0; ; i += 1000) {
    const l = ok(
      await sb.storage
        .from('files')
        .list(`${s.me.id}/documents`, { limit: 1000, offset: i, sortBy: { column: 'name', order: 'asc' } }),
    );
    l.forEach(f => o.add(f.name));
    if (l.length < 1000) break;
  }
  s.kept = o;
  if (s == S && lacking().length) calm();
};
/* A file that could not be stored is still handed over. With must, that is an error, so the caller can say so */
const pdfOf = async (d, kind, must) => {
  const make = () =>
    docPdf({ ...d, copied: kind == 'copy', ...(kind == 'cancelled' ? {} : { st: d.st == 'cancel' ? 'ok' : d.st }) });
  if (!keeps(d)) return make();
  const s = S,
    box = sb.storage.from('files'),
    name = keptName(d, kind),
    p = `${s.me.id}/documents/${name}`,
    read = async () => {
      const { data, error: e } = await box.download(p);
      if (!e) return data;
      const c = +(e.status || e.statusCode || e.originalError?.status);
      if (c == 400 || c == 404 || /not.?found/i.test(e.message)) return null;
      throw e;
    },
    have = f => {
      s.kept?.add(name);
      if (s == S && $('#lack')) calm();
      return f;
    };
  const kept = await read();
  if (kept) return have(kept);
  const f = await make(),
    { error } = await box.upload(p, f, { contentType: 'application/pdf' });
  if (!error) return have(f);
  const other = await read().catch(() => null);
  if (other) return have(other);
  console.warn(error);
  if (must) throw error;
  return f;
};
/* Stores the fixed files. True when all of them are in place */
const keepPdfs = async (d, ...kinds) => {
  if (!keeps(d)) return true;
  let good = true;
  saving.add(d.id);
  for (const k of kinds)
    await pdfOf(d, k, true).catch(e => {
      good = false;
      console.warn(e);
    });
  saving.delete(d.id);
  return good;
};
/* After issuing or cancelling, in the background. The document itself is already safe, so only the missing file is reported */
const keepNow = async (d, ...kinds) => {
  const s = S;
  if (!keeps(d)) return;
  const good = await keepPdfs(d, ...kinds);
  if (s != S) return;
  if (!s.kept) await loadKept().catch(console.warn);
  if (good) return;
  calm();
  const w = $(`#dlg .done[data-i="${d.id}"] .whatnext`);
  if (w) w.insertAdjacentHTML('beforebegin', `<p class="x" role="alert">${txt.keepFailed}</p>`);
  else toast(txt.keepFailed);
};
const lackBox = () => {
  const n = lacking().length;
  return n
    ? `<div class="row sp wr demo" id="lack"><span><b>${n == 1 ? txt.lackOne : `${txt.lackMany} ${n}`}</b><br>${txt.lackHint}</span><button data-a="rekeep">${txt.tryAgain}</button></div>`
    : '';
};
