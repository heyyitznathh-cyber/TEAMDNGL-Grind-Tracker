// #TEAMDNGL: Grind Tracker - window logic. Asks the tracker (app.py) for its state a few times a second
// and sends button presses back to it. Everything is shown with textContent, never as HTML.
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const api = () => (window.pywebview && window.pywebview.api) || null;
  const act = (name, ...args) => { const a = api(); if (a) a.act(name, ...args); };

  const TALLIES = [['harvests', 'Harvests', ''], ['diamonds', 'Diamonds', 'dia'], ['rares', 'Rares', 'rare'], ['supers', 'Super Rares', 'super'], ['greats', 'Great Ones', 'great']];
  const OPTS = [['opt_drought', 'Show “since last” counters'], ['opt_sound', 'Play a sound on big harvests'], ['opt_shots', 'Save a picture of big harvests'],
    ['opt_shots_all', '…of every harvest, not just big ones'], ['opt_species_only', 'Only count the animal I picked'], ['hotkeys', 'F7–F12 hotkeys'], ['topmost', 'Keep this window on top'], ['opt_mini', 'Shrink to a mini tracker when I press Start']];
  let S = {}, scope = 'grind';
  try { scope = localStorage.getItem('scope') || 'grind'; } catch (e) { /* fine */ }

  /* ---------- buttons that call the tracker ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const arg = b.dataset.arg; if (arg != null) act(b.dataset.act, arg); else act(b.dataset.act);
  });
  // F7-F12 are the tracker's hotkeys (picked up by the tracker itself, even in the game): stop the window's
  // browser engine using them too (F7 would ask about caret browsing)
  document.addEventListener('keydown', (e) => { if (/^F(7|8|9|10|11|12)$/.test(e.key)) e.preventDefault(); });
  $('watch').onclick = () => act('toggle_watch');
  /* mini tracker: while capturing the window shrinks to a small always-on-top tracker */
  let mini = false, wasWatching = null, miniDismissed = false;
  function setMini(on) {
    if (on === mini) return; mini = on;
    document.body.classList.toggle('is-mini', on); $('mini').hidden = !on;
    const a = api(); if (a && a.set_mini) a.set_mini(on);
  }
  $('mFull').onclick = () => { miniDismissed = true; setMini(false); };
  $('mStop').onclick = () => act('toggle_watch');
  const MINI_T = [['harvests', 'Harvests', ''], ['diamonds', 'Diamonds', 'dia'], ['rares', 'Rares', 'rare'], ['supers', 'Super', 'super'], ['greats', 'GO', 'great']];
  for (const [k, l, c] of MINI_T) { const d = el('div', 'mc ' + c); d.append(el('b', '', '0'), el('span', '', l)); d.firstChild.id = 'm_' + k; $('mCounts').appendChild(d); }
  function drawMini() {
    const w = !!S.watching;
    if (wasWatching !== null && w !== wasWatching) {
      if (w && S.opts && S.opts.opt_mini) { miniDismissed = false; setMini(true); }
      if (!w) setMini(false);
    }
    wasWatching = w;
    if (!mini) return;
    const c = S.counts || {};
    for (const [k] of MINI_T) $('m_' + k).textContent = String(c[k] || 0);
    $('mGrind').textContent = [S.grind, S.species && !/^Auto/.test(S.species) ? S.species : ''].filter(Boolean).join(' · ');
    const st = S.status || {}; $('mStatusTxt').textContent = (st.text || '').replace(/^●\s*/, '') || (w ? 'Watching' : 'Paused');
    $('mStatus').style.color = st.color || '';
    const L = S.last || {};
    $('mLast').textContent = S.flash ? S.flash : (L.counted ? `Last: ${L.species || 'Harvest'} · ${L.counted}${L.fur ? ' · ' + L.fur : ''}` : 'No harvests yet');
  }
  $('grind').onchange = (e) => act('switch_grind', e.target.value);
  $('map').onchange = (e) => act('choose_map', e.target.value);
  $('species').onchange = (e) => act('choose_species', e.target.value);
  /* PC game picker */
  async function loadGameWins() {
    const a = api(); const sel = $('gameWin'); if (!a || !sel) return;
    let wins = []; try { wins = await a.list_game_windows(); } catch (e) { /* fine */ }
    const cur = (S && S.source && S.source.kind === 'game') ? S.source.title : '';
    sel.innerHTML = '';
    if (!wins.length) { const o = document.createElement('option'); o.value = ''; o.textContent = 'No windows found. Start the game, then Refresh'; sel.appendChild(o); return; }
    wins.forEach((t) => { const o = document.createElement('option'); o.value = t; o.textContent = t; if (t === cur) o.selected = true; sel.appendChild(o); });
  }
  async function loadCards() {
    const a = api(); const sel = $('cardSel'); if (!a || !sel) return;
    let cards = []; try { cards = await a.list_cards(); } catch (e) { /* fine */ }
    const cur = (S && S.source && S.source.kind === 'camera') ? S.source.index : -1;
    sel.innerHTML = '';
    if (!cards.length) { const o = document.createElement('option'); o.value = ''; o.textContent = 'No capture card found. Plug it in, then Refresh'; sel.appendChild(o); return; }
    cards.forEach((t, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = t; if (i === cur) o.selected = true; sel.appendChild(o); });
  }
  const closePickers = (keep) => { ['cardPick', 'gamePick'].forEach((id) => { if (id !== keep) $(id).hidden = true; }); $('srcCard').setAttribute('aria-expanded', String(!$('cardPick').hidden)); $('srcGame').setAttribute('aria-expanded', String(!$('gamePick').hidden)); };
  $('srcCard').onclick = () => { const p = $('cardPick'); p.hidden = !p.hidden; closePickers('cardPick'); if (!p.hidden) loadCards(); };
  $('cardRefresh').onclick = loadCards;
  $('cardUse').onclick = () => { const sel = $('cardSel'); if (sel.value === '') return; act('use_card', Number(sel.value), sel.options[sel.selectedIndex].textContent); closePickers(''); };
  $('srcGame').onclick = () => { const p = $('gamePick'); p.hidden = !p.hidden; closePickers('gamePick'); if (!p.hidden) loadGameWins(); };
  $('gameRefresh').onclick = loadGameWins;
  $('gameUse').onclick = () => { const t = $('gameWin').value; if (!t) return; act('use_game', t); closePickers(''); };
  $('pv').onchange = (e) => { const a = api(); if (a) a.preview(e.target.checked); try { localStorage.setItem('pv', e.target.checked ? '1' : '0'); } catch (x) { /* fine */ } };
  document.querySelectorAll('[data-scope]').forEach((b) => b.addEventListener('click', () => { scope = b.dataset.scope; try { localStorage.setItem('scope', scope); } catch (x) { /* fine */ } draw(); }));

  // + / − rows
  for (const [k, l, c] of TALLIES) {
    const r = el('div', 'add ' + c);
    r.append(el('span', 'l', l));
    const minus = el('button', '', '−'); minus.type = 'button'; minus.title = 'One less'; minus.onclick = () => act('nudge', k, -1);
    const n = el('span', 'n', '0'); n.id = 'add_' + k;
    const plus = el('button', '', '+'); plus.type = 'button'; plus.title = 'One more'; plus.onclick = () => act('nudge', k, 1);
    r.append(minus, n, plus); $('adds').appendChild(r);
  }
  // option switches
  for (const [k, l] of OPTS) {
    const lab = el('label', 'chk'); const i = el('input'); i.type = 'checkbox'; i.id = 'o_' + k;
    i.onchange = () => act('set_opt', k, i.checked); lab.append(i, document.createTextNode(' ' + l)); $('opts').appendChild(lab);
  }

  /* ---------- drawing ---------- */
  const fillSelect = (sel, items, cur, label) => {
    const key = items.join('\n') + '|' + cur;
    if (sel.dataset.k === key) return; sel.dataset.k = key; sel.textContent = '';
    for (const it of items) { const o = el('option', '', label ? label(it) : it); o.value = it; sel.appendChild(o); }
    sel.value = cur;
  };
  const MEDAL = { great: 'great', diamond: 'diamond' };
  const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

  function draw() {
    drawMini();
    if (S.fatal) { const b = $('banner'); b.hidden = false; b.textContent = S.fatal; return; }
    if (!S.counts) return;
    $('ver').textContent = 'v' + S.version;
    // top bar
    fillSelect($('grind'), S.grinds.includes(S.grind) ? S.grinds : [S.grind, ...S.grinds], S.grind);
    fillSelect($('map'), S.maps, S.map);
    fillSelect($('species'), S.species_list, S.species, (s) => (s.startsWith('Auto') ? 'Any (read from screen)' : s));
    $('statusTxt').textContent = S.status.text || (S.watching ? 'Watching' : 'Paused');
    $('status').style.color = S.status.color || '';
    const w = $('watch'); w.textContent = S.watching ? 'Pause' : 'Start'; w.classList.toggle('on', S.watching);
    const ban = $('banner'); const msg = S.ocr_error ? S.ocr_error : (S.note || '');
    ban.hidden = !msg; ban.textContent = msg;

    // game screen
    const st = (S.status.text || '').toLowerCase(), sp = $('spot');
    let cls = '', txt = S.watching ? 'Watching' : (S.ready ? 'Paused' : 'Needs setup');
    if (S.flash) { cls = 'hit'; txt = 'Harvest counted'; }
    else if (st.includes('reading')) { cls = 'read'; txt = 'Harvest screen spotted'; }
    else if (st.includes('counted')) { cls = 'hit'; txt = 'Harvest counted'; }
    else if (st.includes("can't") || st.includes('error')) { cls = 'bad'; txt = S.status.text; }
    else if (st.includes('move me')) { cls = 'bad'; txt = 'Move this window off the preview'; }
    else if (S.watching) cls = 'on';
    sp.className = 'spot ' + cls; sp.textContent = txt;
    const img = $('shot');
    const pvOn = $('pv').checked, live = $('live');
    if (S.preview && pvOn) { if (img.getAttribute('src') !== S.preview) img.src = S.preview; img.hidden = false; }
    else img.hidden = true;
    // no picture: a pulsing circle while it's watching (like the website)
    live.hidden = !(S.watching && !pvOn) || !!S.flash; // the big pop-up says it already
    $('empty').hidden = !!(S.watching || (S.preview && pvOn));
    if (!live.hidden) {
      live.className = 'live ' + (cls === 'hit' ? 'hit' : cls === 'read' ? 'read' : '');
      $('liveBig').textContent = cls === 'hit' ? 'HARVEST COUNTED' : cls === 'read' ? 'READING HARVEST' : cls === 'bad' ? 'CHECK SETUP' : 'NOW CAPTURING';
      const sk = (S.source || {}).kind;
      $('liveSrc').textContent = sk === 'game' ? ((S.source.title || 'PC game') + ' · PC') : sk === 'camera' ? (S.source.title || 'Capture card') : sk === 'window' ? ((S.source.title || 'A window') + ' · my own boxes') : sk ? 'Whole screen' : '';
      const L0 = S.last || {};
      $('liveLast').textContent = L0.counted ? `Last: ${L0.species || 'Harvest'} · ${L0.counted}${L0.fur ? ' · ' + L0.fur : ''}` : '';
    }
    const src = S.source || {};
    $('srcGame').setAttribute('aria-pressed', String(src.kind === 'game'));
    $('srcCard').setAttribute('aria-pressed', String(src.kind === 'camera'));
    $('srcOther').setAttribute('aria-pressed', String(!!src.kind && src.kind !== 'camera' && src.kind !== 'game'));
    $('src').textContent = src.kind === 'game' ? (S.live_note || `Reading: ${src.title || 'PC game'}`) : src.kind === 'camera' ? `Reading: ${src.title || 'capture card'}${S.card_res && S.card_res.length ? ` (${S.card_res[0]}×${S.card_res[1]})` : ''}` : src.kind === 'window' ? `Reading: ${src.title || 'a window'}` : src.kind ? 'Reading: whole screen' : '';
    const fl = $('flash');
    if (S.flash) { fl.hidden = false; fl.textContent = S.flash; const c = S.last ? S.last.cls : ''; fl.style.color = c === 'super' ? 'var(--super)' : c === 'great' ? 'var(--gold)' : c === 'diamond' ? 'var(--dia)' : 'var(--rare)'; }
    else fl.hidden = true;

    // what it reads
    const L = S.last || {};
    const TIER = { great_one: 'Great One', very_rare: 'Very rare', rare: 'Rare', uncommon: 'Uncommon', common: 'Common' };
    const furTxt = L.fur ? (L.tier ? `${L.fur} (${TIER[L.tier] || L.tier})` : L.fur) : '';
    const f = [['Animal', L.species], ['Medal', cap(L.badge) || (L.kind === 'great' ? 'Great One' : ''), MEDAL[L.kind] || ''], ['Trophy rating', L.rating],
      ['Fur', furTxt, L.cls === 'super' ? 'super' : L.rare ? 'rare' : L.kind === 'great' ? 'great' : ''], ['Counted as', L.counted, L.cls]];
    const g = $('fields'); g.textContent = '';
    for (const [l, v, c] of f) { const d = el('div', 'f'); d.append(el('span', '', l)); const b = el('b', '', v || '—'); if (c) b.style.color = `var(--${c === 'diamond' ? 'dia' : c === 'great' ? 'gold' : c})`; d.append(b); g.appendChild(d); }

    // stats
    document.querySelectorAll('[data-scope]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scope === scope)));
    $('statsT').textContent = scope === 'stream' ? 'This stream' : (S.grind || 'This grind');
    const counts = scope === 'stream' ? S.stream : S.counts, sg = $('stats'); sg.textContent = '';
    for (const [k, l, c] of TALLIES) { const d = el('div', 'stat ' + c); d.append(el('b', '', String(counts[k] || 0)), el('span', '', l)); sg.appendChild(d); }
    for (const [k] of TALLIES) { const n = $('add_' + k); if (n) n.textContent = String(S.counts[k] || 0); }
    const dr = $('drought'); dr.hidden = !S.show_drought;
    if (S.show_drought) dr.textContent = `Since last:  ◆ Diamond ${S.drought.diamond}   ·   Super Rare ${S.drought.super}   ·   ♛ Great One ${S.drought.great}`;

    // kills
    const tb = $('kills'); tb.textContent = '';
    $('killsN').textContent = S.history.length ? `${S.history.length} shown` : '';
    if (!S.history.length) { const tr = el('tr', 'none'); const td = el('td', '', 'No kills yet this grind. Good luck out there.'); td.colSpan = 6; tr.appendChild(td); tb.appendChild(tr); }
    for (const e of S.history) {
      const tr = el('tr');
      const fur = el('td', e.cls === 'super' ? 'super' : e.rare ? 'rare' : e.kind === 'great' ? 'great' : '', e.fur || '—');
      if (e.tier) fur.appendChild(el('span', 'tier', e.tier));
      tr.append(el('td', '', e.time), el('td', '', e.species || '—'), el('td', MEDAL[e.kind] || '', cap(e.badge) || (e.kind === 'great' ? 'Great One' : '—')),
        el('td', 'num', e.rating || '—'), fur, el('td', e.cls, e.counted));
      tb.appendChild(tr);
    }

    // options
    for (const [k] of OPTS) { const i = $('o_' + k); if (i && document.activeElement !== i) i.checked = !!S.opts[k]; }
    const hk = $('hkHelp'); if (hk) { hk.className = 'mut small hk' + (S.opts.hotkeys ? ' on' : ''); hk.lastChild.textContent = S.opts.hotkeys ? '  On: they work in the game too.' : '  Turn on “F7–F12 hotkeys” in Options.'; }
    const every = $('o_opt_shots_all'); if (every) every.parentElement.hidden = !S.opts.opt_shots;
  }

  async function poll() {
    const a = api();
    if (a) { try { S = await a.get_state(); draw(); window.dispatchEvent(new CustomEvent('dngl-state', { detail: S })); } catch (e) { /* tracker still starting */ } }
    setTimeout(poll, 300);
  }
  window.addEventListener('pywebviewready', () => {
    let pv = false; try { pv = localStorage.getItem('pv') === '1'; } catch (e) { /* fine */ }
    $('pv').checked = pv; api().preview(pv); poll();
  });
})();
