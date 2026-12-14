// #TEAMDNGL Grind Tracker: website demo. The real app window (ui/ from the app) runs here with a pretend
// tracker in place of the Python engine, so visitors can press the real buttons.
// ?auto      : starts watching and harvests on its own (the picture at the top of the front page)
// The page around it can send {demoShot: lucky} to fire a shot, and gets {dnglOv: data} for the overlay.
(() => {
  const AUTO = new URLSearchParams(location.search).has('auto');
  // the demo never sends anything to a live overlay link
  const realFetch = window.fetch.bind(window);
  window.fetch = (u, o) => (/ntfy\.sh|formsubmit/.test(String(u && u.url || u)) ? Promise.resolve(new Response('{}')) : realFetch(u, o));
  const FUR = window.__FURS || {};
  const MAP0 = 'Goodnight Ranch', SP0 = 'Scimitar Horned Oryx';
  const TIER = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', very_rare: 'Very Rare', great_one: 'Great One' };
  const LVN = ['Trivial', 'Minor', 'Very Easy', 'Easy', 'Medium', 'Hard', 'Very Hard', 'Mythical', 'Legendary', 'Fabled'];
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const pad = (n) => String(n).padStart(2, '0');
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const zero = () => ({ harvests: 0, diamonds: 0, greats: 0, rares: 0, supers: 0 });

  const st = {
    map: MAP0, species: SP0, grind: 'Oryx Great One grind', watching: false, want_preview: false,
    counts: AUTO ? { harvests: 412, diamonds: 9, greats: 0, rares: 6, supers: 1 } : zero(), stream: zero(),
    drought: AUTO ? { diamond: 23, super: 168, great: 412 } : { diamond: 0, super: 0, great: 0 },
    history: [], status: '', statusColor: '', flash: null, flashUntil: 0, source: { kind: 'camera', index: 0 },
    opts: { opt_drought: true, opt_sound: true, opt_shots: true, opt_shots_all: false, opt_species_only: false, hotkeys: true, topmost: false, opt_mini: false },
    ov: { scope: 'species', style: 'card', bg: 'transparent' }, live: '', grinds: ['Oryx Great One grind', 'Blackbuck diamonds', 'Whitetail rares'],
  };
  const toast = (t) => {
    let el = document.getElementById('demoToast');
    if (!el) { el = document.createElement('div'); el.id = 'demoToast'; document.body.appendChild(el); }
    el.textContent = t; el.className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => { el.className = ''; }, 2600);
  };

  function entry(e) {
    const cls = e.rare && e.kind === 'diamond' ? 'super' : e.kind === 'great' ? 'great' : e.kind === 'diamond' ? 'diamond' : e.rare ? 'rare' : '';
    let counted = { great: 'Great One', diamond: 'Diamond' }[e.kind] || 'Harvest';
    if (e.rare) counted += e.kind === 'diamond' ? ' + Super Rare' : ' + Rare';
    return { time: hm(e.time), species: e.species, fur: e.fur, tier: TIER[e.tier] || '', badge: e.badge, rating: e.rating, level: e.level, kind: e.kind, rare: e.rare, cls, counted, picture: false };
  }
  function lastEv() {
    const e = st.history[st.history.length - 1]; if (!e) return null;
    const k = e.kind === 'great' ? 'go' : e.kind === 'diamond' && e.rare ? 'sr' : e.kind === 'diamond' ? 'diamond' : e.rare ? 'rare' : 'normal';
    return { id: `${+e.time}-${st.history.length}`, k, t: +e.time };
  }
  function flashText() {
    const e = st.flashEntry;
    if (!e || Date.now() > st.flashUntil) return null;
    let w = e.rare && e.kind === 'diamond' ? 'SUPER RARE!' : e.kind === 'great' ? 'GREAT ONE!' : e.kind === 'diamond' ? 'DIAMOND!' : 'RARE!';
    if (e.fur && !e.fur.toUpperCase().startsWith('FABLED')) w = `${w}  ${e.fur.toUpperCase()}`; else if (e.fur) w = `${e.fur.toUpperCase()}!`;
    return w;
  }
  function snapshot() {
    const hist = st.history.slice(-60).map(entry).reverse();
    const list = Object.keys(FUR[st.map] || {}).sort();
    const all = {}; for (const k in st.counts) all[k] = st.counts[k] + ({ harvests: 2290, diamonds: 41, greats: 2, rares: 19, supers: 3 }[k] || 0);
    return {
      version: '2.6 demo', status: { text: st.status || (st.watching ? 'Watching' : 'Paused'), color: st.statusColor },
      watching: st.watching, ready: true, ocr_error: '', grind: st.grind, grinds: st.grinds, map: st.map, maps: Object.keys(FUR).sort(),
      species: st.species, species_list: ['Auto (read from the screen)', ...list], counts: { ...st.counts }, stream: { ...st.stream },
      drought: { ...st.drought }, show_drought: st.opts.opt_drought, history: hist, last: hist[0] || null, flash: flashText(), note: '',
      source: st.source, card_size: 'keep', live_note: st.source.kind === 'game' ? `Reading ${st.source.title} (1920×1080)` : '',
      card_res: st.source.kind === 'camera' ? [1920, 1080] : [], opts: { ...st.opts },
      overlay: { local: 'http://127.0.0.1:7878/overlay', file: 'C:\\Users\\you\\AppData\\Roaming\\NotiinateTracker\\TEAMDNGL overlay.html' },
      ov: st.ov, alltime: all, last_ev: lastEv(), preview: st.want_preview ? '../bg-pc.jpg' : null,
    };
  }

  /* one harvest, with the same odds feel as the front page demo */
  function harvest(lucky) {
    const sp = st.species.startsWith('Auto') ? rnd(Object.keys(FUR[st.map] || { [SP0]: 0 })) : st.species;
    const t = (FUR[st.map] || {})[sp] || { common: ['Brown'] }; const has = (k) => t[k] && t[k].length;
    const r = Math.random(); let tier = 'common';
    const go = lucky ? .06 : .004, vr = lucky ? .1 : .012, ra = lucky ? .28 : .06;
    if (has('great_one') && r < go) tier = 'great_one'; else if (has('very_rare') && r < go + vr) tier = 'very_rare';
    else if (has('rare') && r < go + vr + ra) tier = 'rare'; else if (has('uncommon') && r < .2) tier = 'uncommon';
    if (!has(tier)) tier = 'common';
    const fur = rnd(t[tier] || ['Brown']);
    let lvl = tier === 'great_one' ? 10 : 1 + Math.floor(Math.pow(Math.random(), lucky ? .5 : 1.1) * 5);
    const m = Math.random(); let kind = 'normal', badge;
    if (tier === 'great_one') { kind = 'great'; badge = 'Great One'; }
    else if ((lvl === 5 && m < (lucky ? .55 : .3)) || (lucky && Math.random() < .25)) { kind = 'diamond'; badge = 'Diamond'; lvl = 5; }
    else badge = m < .45 ? 'Bronze' : m < .75 ? 'Silver' : 'Gold';
    const rare = tier === 'rare' || tier === 'very_rare';
    const rating = (150 + Math.random() * 200).toFixed(2);
    if (st.opts.opt_species_only && !st.species.startsWith('Auto') && sp !== st.species) return;
    const e = { time: new Date(), species: sp, fur, tier, badge, rating, level: `${lvl} ${LVN[lvl - 1]}`, kind, rare };
    record(e);
  }
  function bump(k, d) { st.counts[k] = Math.max(0, st.counts[k] + d); st.stream[k] = Math.max(0, st.stream[k] + d); }
  function record(e) {
    st.history.push(e); if (st.history.length > 200) st.history.shift();
    bump('harvests', 1);
    if (e.kind === 'diamond') bump('diamonds', 1); if (e.kind === 'great') bump('greats', 1);
    if (e.rare) bump('rares', 1); if (e.rare && e.kind === 'diamond') bump('supers', 1);
    st.drought.diamond = e.kind === 'diamond' ? 0 : st.drought.diamond + 1;
    st.drought.super = e.rare && e.kind === 'diamond' ? 0 : st.drought.super + 1;
    st.drought.great = e.kind === 'great' ? 0 : st.drought.great + 1;
    if (e.kind !== 'normal' || e.rare) { st.flashEntry = e; st.flashUntil = Date.now() + 4000; }
    st.status = `Counted: ${entry(e).counted}`; st.statusColor = '#9fd08a';
    setTimeout(() => { st.status = ''; st.statusColor = ''; }, 2500);
  }
  let busy = false;
  function shot(lucky) {
    if (busy) return; busy = true;
    if (!st.watching) st.watching = true;
    st.status = 'Reading harvest screen…'; st.statusColor = '#6fdcf0';
    setTimeout(() => { harvest(lucky); busy = false; }, 900);
  }

  const acts = {
    toggle_watch: () => { st.watching = !st.watching; st.status = ''; },
    nudge: (k, d) => { if (k in st.counts) bump(k, d); },
    fix_kind: (k) => { const e = st.history[st.history.length - 1]; if (!e) return toast('No kill to fix yet.'); const was = e.kind; const now = k === 'great' ? 'great' : k;
      if (was === 'diamond') bump('diamonds', -1); if (was === 'great') bump('greats', -1); if (e.rare && was === 'diamond') bump('supers', -1);
      e.kind = now; e.badge = now === 'great' ? 'Great One' : now === 'diamond' ? 'Diamond' : e.badge === 'Diamond' || e.badge === 'Great One' ? 'Gold' : e.badge;
      if (now === 'diamond') bump('diamonds', 1); if (now === 'great') bump('greats', 1); if (e.rare && now === 'diamond') bump('supers', 1); },
    fix_rare: () => { const e = st.history[st.history.length - 1]; if (!e) return toast('No kill to fix yet.'); e.rare = !e.rare; const d = e.rare ? 1 : -1; bump('rares', d); if (e.kind === 'diamond') bump('supers', d); },
    undo: () => { const e = st.history.pop(); if (!e) return; bump('harvests', -1); if (e.kind === 'diamond') bump('diamonds', -1); if (e.kind === 'great') bump('greats', -1); if (e.rare) bump('rares', -1); if (e.rare && e.kind === 'diamond') bump('supers', -1); },
    reset: () => { st.counts = zero(); st.stream = zero(); st.history = []; st.drought = { diamond: 0, super: 0, great: 0 }; },
    choose_map: (m) => { if (FUR[m]) { st.map = m; st.species = Object.keys(FUR[m]).sort()[0]; } },
    choose_species: (s) => { st.species = s; },
    switch_grind: (g) => { st.grind = g; },
    use_game: (t) => { st.source = { kind: 'game', index: 0, title: t }; },
    use_card: (i, t) => { st.source = { kind: 'camera', index: i || 0, title: t || '' }; },
    set_opt: (k, v) => { if (k in st.opts) st.opts[k] = !!v; },
  };
  const WINDOWS = { new_grind: 'New grind', setup: 'Setup', history: 'Grind history', pictures: 'Harvest pictures', card: 'Summary card', edit_counts: 'Type in counts', update: 'Check for updates', extras: 'Extras', overlay: 'Overlay' };
  let ovLast = '';
  window.pywebview = { api: {
    get_state: async () => snapshot(),
    list_cards: async () => ['Game Capture 4K S', 'Integrated Webcam'],
    list_game_windows: async () => ['theHunter: Call of the Wild™', 'Discord', 'Google Chrome', 'TikTok LIVE Studio'],
    act: (name, ...a) => { if (acts[name]) acts[name](...a); else if (WINDOWS[name]) toast(`In the app, "${WINDOWS[name]}" opens its own window.`); return true; },
    preview: (on) => { st.want_preview = !!on; return true; },
    copy: (t) => { try { navigator.clipboard.writeText(t); } catch (e) { /* demo */ } return true; },
    set_ov: (o) => { st.ov = o; return true; },
    set_ovdata: (d) => { const j = JSON.stringify(d); if (j !== ovLast) { ovLast = j; try { parent.postMessage({ dnglOv: d }, '*'); } catch (e) { /* alone */ } } return true; },
    get_access: async () => ({ email: 'demo@teamdngl', ok_at: Date.now() }), set_access: () => true,
    open_url: (u) => { if (/^https:\/\//.test(u)) window.open(u, '_blank', 'noopener'); return true; },
  } };
  addEventListener('message', (e) => { if (e.data && 'demoShot' in e.data) shot(!!e.data.demoShot); });
  // F7–F12 like the app's hotkeys: they add by hand, the same way the app's do
  addEventListener('keydown', (e) => {
    const k = { F7: 'rare', F8: 'super', F9: 'normal', F10: 'diamond', F11: 'great', F12: 'undo' }[e.key]; if (!k) return; e.preventDefault();
    if (k === 'undo') { acts.undo(); return; }
    const sp = st.species.startsWith('Auto') ? null : st.species;
    record({ time: new Date(), species: sp || 'Hand added', fur: '', tier: k === 'rare' || k === 'super' ? 'rare' : '', badge: k === 'great' ? 'Great One' : k === 'diamond' || k === 'super' ? 'Diamond' : '',
      rating: '', level: '', kind: k === 'super' ? 'diamond' : k === 'rare' ? 'normal' : k, rare: k === 'rare' || k === 'super' });
  });
  addEventListener('DOMContentLoaded', () => {
    setTimeout(() => window.dispatchEvent(new Event('pywebviewready')), 50);
    if (AUTO) { st.watching = true; setInterval(() => shot(Math.random() < .25), 4200); setTimeout(() => shot(true), 1500); }
  });
})();
