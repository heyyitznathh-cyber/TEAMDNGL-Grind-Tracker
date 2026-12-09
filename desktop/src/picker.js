(async () => {
  const grid = document.getElementById('grid');
  const list = await window.picker.list();
  let screens = false;
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  function draw() {
    grid.textContent = '';
    const items = list.filter((s) => s.screen === screens);
    // put LIVE Studio first, it is what most people want
    items.sort((a, b) => (/LIVE Studio/i.test(b.name) ? 1 : 0) - (/LIVE Studio/i.test(a.name) ? 1 : 0));
    if (!items.length) { const p = el('p'); p.textContent = 'Nothing to show here.'; grid.appendChild(p); return; }
    for (const s of items) {
      const b = el('button', 'src'); b.type = 'button';
      const t = el('img', 't'); t.src = s.thumb; t.alt = ''; b.appendChild(t);
      const n = el('div', 'nm');
      if (s.icon) { const i = el('img'); i.src = s.icon; i.alt = ''; n.appendChild(i); }
      const sp = el('span'); sp.textContent = s.name; n.appendChild(sp); b.appendChild(n);
      if (/LIVE Studio/i.test(s.name)) { const h = el('div', 'hint'); h.textContent = 'Use this for dual layout'; b.appendChild(h); }
      b.addEventListener('click', () => window.picker.choose(s.id));
      grid.appendChild(b);
    }
  }
  const tw = document.getElementById('tw'), ts = document.getElementById('ts');
  tw.onclick = () => { screens = false; tw.setAttribute('aria-pressed', 'true'); ts.setAttribute('aria-pressed', 'false'); draw(); };
  ts.onclick = () => { screens = true; ts.setAttribute('aria-pressed', 'true'); tw.setAttribute('aria-pressed', 'false'); draw(); };
  document.getElementById('cancel').onclick = () => window.picker.choose(null);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.picker.choose(null); });
  draw();
})();
