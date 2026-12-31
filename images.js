'use strict';
/* Logo and signature */

/* Logo and signature: private files, loaded once and kept in memory */
const imgs = new Map();
/* Transparent margins in the file are cut off, so the logo and the signature get the full space */
const trim = i => {
  const w = i.naturalWidth,
    h = i.naturalHeight,
    k = Math.min(1, 600 / Math.max(w, h)),
    c = document.createElement('canvas'),
    W = (c.width = Math.max(1, Math.round(w * k))),
    H = (c.height = Math.max(1, Math.round(h * k))),
    x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(i, 0, 0, W, H);
  const p = x.getImageData(0, 0, W, H).data;
  let l = W,
    t = H,
    r = -1,
    b = -1,
    solid = true;
  for (let y = 0; y < H; y++)
    for (let z = 0; z < W; z++) {
      if (p[(y * W + z) * 4 + 3] < 250) solid = false;
      if (p[(y * W + z) * 4 + 3] > 12) {
        if (z < l) l = z;
        if (z > r) r = z;
        if (y < t) t = y;
        b = y;
      }
    }
  i.solid = solid;
  if (r < 0 || solid) return i;
  const X = Math.max(0, (l - 1) / k),
    Y = Math.max(0, (t - 1) / k),
    o = document.createElement('canvas');
  o.width = Math.ceil(Math.min(w, (r + 2) / k) - X);
  o.height = Math.ceil(Math.min(h, (b + 2) / k) - Y);
  o.getContext('2d').drawImage(i, -X, -Y);
  return o;
};
/* The same shape in white, for a dark logo on the colored header. A picture with no transparency would become a white block, so it stays as it is */
const whiten = i => {
  if (i.solid) return i;
  if (!i.white) {
    const c = (i.white = document.createElement('canvas'));
    c.width = i.width;
    c.height = i.height;
    const x = c.getContext('2d');
    x.drawImage(i, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
  }
  return i.white;
};
const getImg = p => {
  if (!p) return Promise.resolve(null);
  if (!imgs.has(p)) {
    const e = { img: null };
    e.p = (async () => {
      const u = URL.createObjectURL(ok(await sb.storage.from('files').download(p))),
        i = new Image();
      i.src = u;
      await i.decode();
      return (e.img = trim(i));
    })().catch(x => {
      console.error(x);
      imgs.delete(p);
      return null;
    });
    imgs.set(p, e);
  }
  return imgs.get(p).p;
};
const img = p => {
  if (!p) return null;
  const e = imgs.get(p);
  if (e) return e.img;
  getImg(p).then(i => i && redraw());
  return null;
};
