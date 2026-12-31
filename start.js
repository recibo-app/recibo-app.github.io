'use strict';
/* Signing in, and starting the site */

/* The logo while something loads: one full turn of the coin at least, then it fades. It never blocks a click */
const SPLASH_TIME = 1200;
let splashSince = 0,
  splashTimer;
const splash = on => {
  clearTimeout(splashTimer);
  const box = $('#splash');
  if (!on) {
    splashTimer = setTimeout(() => box.classList.add('out'), SPLASH_TIME - (performance.now() - splashSince));
  } else if (box.classList.contains('out')) {
    box.classList.remove('out');
    splashSince = performance.now();
  }
};

/* Sign-in */
const START = RECIBO.emailCode ? 'mail' : 'pw'; // email codes stay off until the mail server is set up
let G = { step: START, mail: '' };
const gate = (err = '') => {
  $('#app').hidden = true;
  const g = $('#gate');
  g.hidden = false;
  splash(G.step == 'wait');
  const back = '<button type="button" class="txt" data-a="gback">' + txt.otherEmail + '</button>';
  g.innerHTML = `<form id="gf"><div class="brand"><svg class="mark" aria-hidden="true"><use href="#mark"/></svg><h1>recibo</h1></div>${
    {
      mail: `<label>${txt.email}<input id="mail" type="email" autocomplete="username" required value="${esc(G.mail)}"></label><button class="main">${txt.sendCode}</button><button type="button" data-a="gpw">${txt.signInWithPassword}</button>`,
      code: `<p>${txt.codeSentTo} <bdi>${esc(G.mail)}</bdi></p><label>${txt.code}<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label><button class="main">${txt.signIn}</button>${back}`,
      pw: `<label>${txt.email}<input id="mail" type="email" autocomplete="username" required value="${esc(G.mail)}"></label><label>${txt.password}<input id="pw" type="password" autocomplete="current-password" required></label><button class="main">${txt.signIn}</button>${RECIBO.emailCode ? `<button type="button" class="txt" data-a="gback">${txt.signInWithCode}</button>` : ''}`,
      name: `<p>${txt.askBusinessName}</p><label>${txt.businessName}<input id="bname" required maxlength="120"></label><button class="main">${txt.continue}</button><button type="button" class="txt" data-a="logout">${txt.signOut}</button>`,
      wait: `<p role="status" aria-label="${txt.loading}"></p>`,
    }[G.step]
  }<div class="err" role="alert">${esc(err)}</div></form>`;
  g.querySelector('input:not([value]),input')?.focus();
};
A.gpw = () => {
  G.mail = $('#mail').value.trim();
  G.step = 'pw';
  gate();
};
A.gback = () => {
  G.step = 'mail';
  gate();
};
const gateErr = e => {
  const c = e?.code || '',
    m = String(e?.message || e);
  if (c == 'otp_expired' || c == 'invalid_credentials' || /token has expired|invalid login/i.test(m))
    return G.step == 'pw' ? txt.wrongPassword : txt.wrongCode;
  if (c == 'otp_disabled' || c == 'signup_disabled' || c == 'user_not_found' || /signups not allowed/i.test(m))
    return txt.unknownEmail;
  if (c.startsWith('over_') || e?.status == 429) return txt.tooManyRequests;
  if (c == 'email_address_not_authorized') return txt.emailNotAuthorized;
  return say(e);
};
const gateSubmit = async b => {
  if (busy) return;
  busy = true;
  b.disabled = true;
  try {
    if (G.step == 'mail') {
      G.mail = $('#mail').value.trim();
      ok(await sb.auth.signInWithOtp({ email: G.mail, options: { shouldCreateUser: false } }));
      G.step = 'code';
      gate();
    } else if (G.step == 'code')
      ok(await sb.auth.verifyOtp({ email: G.mail, token: $('#code').value.trim(), type: 'email' }));
    else if (G.step == 'pw') {
      G.mail = $('#mail').value.trim();
      ok(await sb.auth.signInWithPassword({ email: G.mail, password: $('#pw').value }));
    } else if (G.step == 'name') {
      await rpc('create_business', { p_name: $('#bname').value.trim() });
      await enter();
    }
  } catch (e) {
    gate(gateErr(e));
  } finally {
    busy = false;
    b.disabled = false;
  }
};
const enter = async () => {
  const kind = await rpc('account_kind');
  if (!kind || (RECIBO.beta && kind != 'test')) {
    await sb.auth.signOut({ scope: 'local' });
    G.step = START;
    gate(kind ? txt.betaOnly : txt.notOnList);
    return;
  }
  const b = ok(await sb.from('businesses').select('*').maybeSingle());
  if (!b) {
    G.step = 'name';
    gate();
    return;
  }
  S.me = toMe(b);
  S.me.subj ||= SUBJ;
  S.me.body ||= BODY;
  await load();
  loadKept().catch(console.warn);
  recall();
  $('#beta').hidden = !S.me.test;
  $('#gate').hidden = true;
  $('#gate').innerHTML = '';
  $('#app').hidden = false;
  yr = years()[0];
  render();
  splash(false);
};
let uid = null;
sb.auth.onAuthStateChange((ev, s) => {
  const id = s?.user?.id || null;
  if (id && id != uid) {
    uid = id;
    setTimeout(() => {
      G.step = 'wait';
      gate();
      enter().catch(e => {
        G.step = START;
        uid = null;
        gate(say(e));
      });
    });
  } else if (!id && (uid || ev == 'INITIAL_SESSION')) {
    uid = null;
    orig = null;
    pend = {};
    S = { me: {}, clients: [], docs: [], next: { r: 1001, d: 1001 }, draft: null };
    imgs.clear();
    $('#main').innerHTML = '';
    if ($('#dlg').open) $('#dlg').close();
    $('#dlg').innerHTML = '';
    if ($('#gate').hidden || G.step != START) {
      G = { step: START, mail: G.mail };
      gate();
    }
  }
});
docFonts()
  .then(redraw)
  .catch(() => {});
$('#nav').setAttribute('aria-label', txt.mainMenu);
$('#beta').textContent = txt.betaBanner;
$('#foot').textContent = `recibo – ${txt.whatItIs} · ${txt.version} ${VERSION}`;
$('#gear').innerHTML = ic('gear');
$('#gear').setAttribute('aria-label', txt.myDetails);
$('#gear').title = txt.myDetails;
