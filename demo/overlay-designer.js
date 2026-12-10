// #TEAMDNGL: Grind Tracker - stream overlay, the same as teamdngltracker.com.
// The designer has the website's options, and the overlay link is the website's own link
// (https://teamdngltracker.com/?overlay&live=<code>). The app sends the counts to that link the same
// way the website does: Supabase Realtime (fast), with ntfy.sh as a slow backup.
(() => {
  const $ = (id) => document.getElementById(id);
  const api = () => (window.pywebview && window.pywebview.api) || null;
  const SITE = 'https://teamdngltracker.com/';
  const SB_URL = 'https://haixnzewjzxhinhxonkt.supabase.co';
  const SB_KEY = 'sb_publishable_6j6XqUHdhHYN2YtnCoRr3g_U4IytPwx';
  const NTFY_GAP = 5 * 60000; // ntfy.sh allows 250 messages a day, so at most one update every 5 minutes

  let S = null;          // the tracker's state
  let OV = null;         // overlay choices (saved by the tracker)
  let loaded = false;

  const newTopic = () => 'dngl' + Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
  const topics = () => [...new Set([OV.live, ...(OV.lives || [])].filter(Boolean))].slice(0, 4);
  const linkFor = (t) => `${SITE}?overlay&live=${t}`;
  const save = () => { const a = api(); if (a) a.set_ov(OV); publish(true); };

  /* ---------- what the overlay shows (the same message the website sends) ---------- */
  function data(withLogo) {
    const sc = OV.scope || 'species';
    const c = (sc === 'session' ? S.stream : sc === 'all' ? S.alltime : S.counts) || {};
    const sp = !S.species || S.species.startsWith('Auto') ? 'Any animal' : S.species;
    const d = {
      st: { h: c.harvests || 0, r: c.rares || 0, sr: c.supers || 0, d: c.diamonds || 0, g: c.greats || 0 },
      sub: sc === 'species' ? (S.grind || 'This grind') : sc === 'all' ? 'All time' : `${sp} · ${S.map || ''}`,
      style: OV.style || 'card', size: OV.size || 100, head: OV.head !== false, align: OV.align === 'right' ? 'right' : 'left', bg: OV.bg || 'transparent', title: OV.title || '',
      anim: OV.anim || 'pop', accent: OV.accent || '', numc: OV.numc || '', logoV: OV.logo ? OV.logoV || 1 : 0, logoOff: !!OV.logoOff,
      last: S.last_ev || null, ts: Date.now(),
    };
    if (withLogo) d.logo = OV.logo || '';
    return d;
  }

  /* ---------- sending to the link ---------- */
  let sb = null; const chans = {};
  const rtSend = (ch, event, payload) => { try { const p = ch.send({ type: 'broadcast', event, payload }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* offline */ } };
  const logoNow = () => ({ v: OV.logo ? String(OV.logoV || 1) : 'none', logo: OV.logo || '' });
  function ensure() {
    if (!sb) { try { if (window.supabase) sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false } }); } catch (e) { sb = null; } }
    if (!sb) return;
    for (const t of topics()) {
      if (chans[t]) continue;
      const ch = sb.channel('dngl-' + t, { config: { broadcast: { self: false } } });
      // a link that just opened says hello: send it everything straight away
      ch.on('broadcast', { event: 'hello' }, (m) => { rtSend(ch, 'data', data(false)); if (!m.payload || m.payload.logo !== false) rtSend(ch, 'logo', logoNow()); }).subscribe();
      chans[t] = ch;
    }
  }
  const rtAll = (event, payload) => { ensure(); for (const t of topics()) if (chans[t]) rtSend(chans[t], event, payload); };

  let lastNtfy = 0, ntfyT = null, ntfyBlock = 0;
  async function ntfySend() {
    lastNtfy = Date.now(); if (Date.now() < ntfyBlock) return; const body = JSON.stringify(data(false));
    for (const t of topics()) { try { const r = await fetch('https://ntfy.sh/' + t, { method: 'POST', body }); if (r.status === 429) { ntfyBlock = Date.now() + 15 * 60000; break; } } catch (e) { /* offline */ } }
  }
  function ntfySoon(force) {
    const now = Date.now(); if (now < ntfyBlock) return;
    const wait = force && now - lastNtfy > 60000 ? 0 : Math.max(0, lastNtfy + NTFY_GAP - now);
    if (ntfyT && !force) return; clearTimeout(ntfyT); ntfyT = setTimeout(() => { ntfyT = null; ntfySend(); }, wait);
  }
  function ntfyLogo() {
    const { v, logo: lg } = logoNow(); const key = topics().join(',');
    let rec = {}; try { rec = JSON.parse(localStorage.getItem('dngl-ntfy-logo') || '{}'); } catch (e) { /* fine */ }
    if ((rec.v === v && rec.k === key && Date.now() - (rec.at || 0) < 10 * 3600e3) || Date.now() < ntfyBlock) return;
    (async () => {
      let ok = true;
      for (const t of topics()) {
        const url = 'https://ntfy.sh/' + t + '-logo';
        const parts = lg.length <= 3500 ? [JSON.stringify({ v, logo: lg })] : Array.from({ length: Math.ceil(lg.length / 3500) }, (_, i, a) => JSON.stringify({ v, i, n: a.length, part: lg.slice(i * 3500, (i + 1) * 3500) }));
        for (const body of parts) {
          try { const r = await fetch(url, { method: 'POST', body }); if (!r.ok) { ok = false; if (r.status === 429) { ntfyBlock = Date.now() + 15 * 60000; break; } } } catch (e) { ok = false; }
          await new Promise((r) => setTimeout(r, 150));
        }
      }
      if (ok) try { localStorage.setItem('dngl-ntfy-logo', JSON.stringify({ v, k: key, at: Date.now() })); } catch (e) { /* fine */ }
    })();
  }

  let pubT = null, lastPub = '', lastLocal = '';
  function publish(force) {
    clearTimeout(pubT);
    pubT = setTimeout(() => {
      if (!S || !OV) return;
      const d = data(false), cmp = JSON.stringify(Object.assign({}, d, { ts: 0 }));
      // the previews in this window, and the backup links on this PC
      const full = data(true);
      for (const f of [$('ovPrev'), $('ovMini')]) { try { f.contentWindow.postMessage({ dnglData: full }, '*'); } catch (e) { /* not loaded yet */ } }
      const lj = JSON.stringify(Object.assign({}, full, { ts: 0 }));
      if (lj !== lastLocal) { lastLocal = lj; const a = api(); if (a) a.set_ovdata(full); }
      if (!force && cmp === lastPub) return;
      lastPub = cmp;
      rtAll('data', d);
      ntfySoon(force);
    }, force ? 100 : 300);
  }
  setInterval(() => { if (S && OV) rtAll('data', data(false)); }, 60000);

  /* ---------- the designer (the website's options) ---------- */
  const logoShow = () => { $('ovLogoImg').src = OV.logoOff ? 'logo.png' : (OV.logo || 'logo.png'); $('ovLogoImg').style.opacity = OV.logoOff ? 0.3 : 1; };
  const titleShow = () => { const own = OV.titleMode === 'own'; $('ovTitleMode').value = own ? 'own' : 'team'; $('ovTitle').hidden = !own; };
  function fillForm() {
    $('ovStyle').value = OV.style || 'card'; $('bgSel').value = OV.bg || 'transparent'; $('ovScope').value = OV.scope || 'species';
    $('ovSize').value = OV.size || 100; $('ovSizeV').textContent = (OV.size || 100) + '%'; $('ovHead').checked = OV.head !== false; $('ovAlign').value = OV.align === 'right' ? 'right' : 'left';
    $('ovTitle').value = OV.ownTitle || OV.title || ''; if (OV.title && !OV.titleMode) OV.titleMode = 'own'; titleShow();
    $('ovAcc').value = OV.accent || '#ffb066'; $('ovNum').value = OV.numc || '#ffffff'; $('ovAnim').value = OV.anim || 'pop'; logoShow();
  }
  $('ovStyle').onchange = (e) => { OV.style = e.target.value; save(); };
  $('bgSel').onchange = (e) => { OV.bg = e.target.value; save(); };
  $('ovScope').onchange = (e) => { OV.scope = e.target.value; save(); };
  $('ovSize').oninput = (e) => { OV.size = +e.target.value; $('ovSizeV').textContent = OV.size + '%'; save(); };
  $('ovHead').onchange = (e) => { OV.head = e.target.checked; save(); };
  $('ovAlign').onchange = (e) => { OV.align = e.target.value; save(); };
  $('ovTitleMode').onchange = (e) => { OV.titleMode = e.target.value; OV.title = OV.titleMode === 'own' ? $('ovTitle').value.slice(0, 24) : ''; titleShow(); save(); if (OV.titleMode === 'own') $('ovTitle').focus(); };
  $('ovTitle').oninput = (e) => { OV.ownTitle = e.target.value.slice(0, 24); if (OV.titleMode === 'own') { OV.title = OV.ownTitle; save(); } };
  $('ovAcc').oninput = (e) => { OV.accent = e.target.value; save(); };
  $('ovNum').oninput = (e) => { OV.numc = e.target.value; save(); };
  $('ovAnim').onchange = (e) => { OV.anim = e.target.value; save(); setTimeout(() => $('ovAnimTest').click(), 500); };
  $('ovAnimTest').onclick = () => { try { $('ovPrev').contentWindow.postMessage({ dnglDemo: 1 }, '*'); } catch (e) { /* fine */ } };
  $('ovReset').onclick = () => { OV.accent = ''; OV.numc = ''; $('ovAcc').value = '#ffb066'; $('ovNum').value = '#ffffff'; save(); };
  const sendLogo = () => { rtAll('logo', logoNow()); ntfyLogo(); };
  $('ovLogoDef').onclick = () => { OV.logo = ''; OV.logoOff = false; OV.logoV = Date.now(); save(); logoShow(); sendLogo(); };
  $('ovLogoOff').onclick = () => { OV.logoOff = true; save(); logoShow(); };
  const logoMsg = (t) => { $('ovLogoMsg').hidden = !t; $('ovLogoMsg').textContent = t || ''; };
  $('ovLogoIn').onchange = (e) => {
    const f = e.target.files[0]; e.target.value = ''; logoMsg(''); if (!f) return;
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      // shrink it so it fits in the live link's small messages
      let out = '';
      for (const [px, q] of [[320, 0.9], [256, 0.88], [200, 0.85], [160, 0.82], [128, 0.8], [96, 0.8], [64, 0.7]]) {
        const k = px / Math.max(im.width, im.height), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        out = c.toDataURL('image/webp', q); if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/png');
        if (out.length < 24000) break;
      }
      URL.revokeObjectURL(u);
      if (out.length >= 24000) { logoMsg('That logo is too detailed to send live. Try a simpler or smaller image.'); return; }
      OV.logo = out; OV.logoOff = false; OV.logoV = Date.now(); save(); logoShow(); sendLogo();
    };
    im.onerror = () => logoMsg('Could not read that image.');
    im.src = u;
  };

  /* ---------- link steps ---------- */
  function dims() {
    const st = OV.style || 'card', sz = (OV.size || 100) / 100;
    const d = { clean: [720, 150], card: [340, 300], bar: [1000, 80], tiles: [480, 230], min: [230, 190] }[st] || [380, 360];
    return [Math.round(d[0] * sz * 2), Math.round(d[1] * sz * 2)];
  }
  const copy = (text, btn) => { if (!text) return; const a = api(); if (a) a.copy(text); const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = t; }, 1500); };
  function showLink() {
    const [w, h] = dims();
    $('linkIn').value = linkFor(OV.live); $('linkSize').textContent = `about ${w} × ${h}`;
    const ov = (S && S.overlay) || {}; $('ovLocal').value = ov.local || ''; $('ovFile').value = ov.file || '';
    $('ovStep1').hidden = true; $('ovStep2').hidden = false;
  }
  const open = () => { $('ovStep1').hidden = false; $('ovStep2').hidden = true; fillForm(); $('linkDlg').showModal(); publish(true); };
  $('ovSetup').onclick = open;
  $('ovQuick').onclick = (e) => copy(linkFor(OV.live), e.currentTarget);
  $('ovGetLink').onclick = showLink;
  $('ovBack').onclick = () => { $('ovStep1').hidden = false; $('ovStep2').hidden = true; publish(true); };
  $('linkClose').onclick = () => $('linkDlg').close();
  $('linkClose2').onclick = () => $('linkDlg').close();
  $('linkCopy').onclick = (e) => copy($('linkIn').value, e.currentTarget);
  $('ovLocalCopy').onclick = (e) => copy($('ovLocal').value, e.currentTarget);
  $('ovFileCopy').onclick = (e) => copy($('ovFile').value, e.currentTarget);
  $('ovUse').onclick = () => {
    let t = '';
    try { t = new URL($('ovUseIn').value.trim()).searchParams.get('live') || ''; } catch (e) { t = ''; }
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(t)) { $('ovUseMsg').textContent = "That doesn't look like an overlay link. It should end in ?overlay&live=…"; return; }
    if (t !== OV.live) { OV.lives = [OV.live, ...(OV.lives || [])].filter((x) => x && x !== t).slice(0, 3); OV.live = t; }
    $('ovUseMsg').textContent = 'Done. The app now sends to your website link (and still to the old app link).';
    $('ovUseIn').value = ''; save(); ensure(); sendLogo(); showLink();
  };
  // once a preview page has loaded, give it the numbers straight away
  for (const f of [$('ovPrev'), $('ovMini')]) f.addEventListener('load', () => publish(true));

  /* ---------- follow the tracker ---------- */
  window.addEventListener('dngl-state', (e) => {
    S = e.detail || {};
    if (!loaded && S.ov) {
      loaded = true;
      OV = Object.assign({ scope: 'species', bg: 'transparent' }, S.ov);
      if (!OV.live) { OV.live = newTopic(); save(); }
      fillForm(); ensure(); publish(true); setTimeout(() => { sendLogo(); rtAll('data', data(false)); }, 1500);
    }
    if (!OV) return;
    const on = sb && Object.values(chans).some((c) => c.state === 'joined');
    $('ovLive').textContent = on ? '● Link live' : window.supabase ? 'Connecting…' : 'Offline: using backup links';
    $('ovLive').style.color = on ? 'var(--green)' : '';
    publish(false);
  });
})();
