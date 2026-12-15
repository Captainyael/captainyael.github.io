// Israel Ramos portfolio, glass desktop: clock, load moment, card light, windows. No libraries.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = matchMedia('(min-width: 900px)');
  root.classList.add('js');

  /* Clock: Philippine time, so visitors abroad see Israel's hours */
  const tz = 'Asia/Manila';
  const fShort = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const fTime = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
  const fDate = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric' });
  const tick = () => {
    const now = new Date();
    $$('[data-clock]').forEach((t) => {
      t.textContent = t.dataset.clock === 'long' ? fTime.format(now) : fShort.format(now).replace(',', '');
      t.dateTime = now.toISOString();
    });
    const d = $('[data-date]');
    if (d) d.textContent = fDate.format(now) + ', Philippine time';
  };
  tick();
  setInterval(tick, 15000);

  /* One load moment: cards settle in, in reading order */
  $$('.desk > *').forEach((el, i) => el.style.setProperty('--d', (i * 0.06) + 's'));
  $$('.apps .app').forEach((el, i) => el.style.setProperty('--d', (0.1 + i * 0.05) + 's'));
  if (calm) root.classList.add('ready');
  else requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('ready')));

  /* Orbs: pause while the tab is hidden; on a laptop, drift a little toward the pointer */
  const wall = $('.wall'), orbs = $('.orbs');
  document.addEventListener('visibilitychange', () => wall && wall.classList.toggle('paused', document.hidden));
  if (orbs && matchMedia('(hover: hover)').matches && !calm) {
    let oraf = 0, ox = 0, oy = 0;
    document.addEventListener('pointermove', (e) => {
      ox = e.clientX / innerWidth - 0.5; oy = e.clientY / innerHeight - 0.5;
      if (oraf) return;
      oraf = requestAnimationFrame(() => { oraf = 0; orbs.style.transform = `translate3d(${(ox * -28).toFixed(1)}px, ${(oy * -20).toFixed(1)}px, 0)`; });
    }, { passive: true });
  }

  /* Soft light that follows the pointer on glass cards */
  if (matchMedia('(hover: hover)').matches && !calm) {
    let raf = 0, ev = null;
    document.addEventListener('pointermove', (e) => {
      ev = e;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const card = ev.target.closest && ev.target.closest('.glass');
        if (!card) return;
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
        card.style.setProperty('--my', (ev.clientY - r.top) + 'px');
      });
    }, { passive: true });
  }

  /* "See my work": on a laptop the Work card is already on screen, so light it up instead of scrolling */
  $$('a[href="#work"]').forEach((a) => a.addEventListener('click', (e) => {
    if (!wide.matches) return;
    e.preventDefault();
    const w = $('#work');
    w.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' });
    w.classList.remove('flash'); void w.offsetWidth; w.classList.add('flash');
    $('.feat-links .btn', w).focus({ preventScroll: true });
  }));

  /* Windows: open from where you clicked, close with a short fade */
  let opener = null;
  const docks = $$('.dk');
  const markDock = (id, on) => docks.forEach((b) => b.classList.toggle('on', on && b.dataset.open === id));
  const open = (d, from) => {
    if (!d || d.open) return;
    opener = from;
    d.classList.remove('closing');
    d.showModal();
    if (wide.matches && from) {
      const a = from.getBoundingClientRect(), r = d.getBoundingClientRect();
      d.style.transformOrigin = `${a.left + a.width / 2 - r.left}px ${a.top + a.height / 2 - r.top}px`;
    } else d.style.transformOrigin = '';
    const body = $('.win-body', d); if (body) body.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    markDock(d.id, true);
    $('.close', d).focus();
  };
  const shut = (d) => {
    if (!d.open || d.classList.contains('closing')) return;
    if (calm) { d.close(); return; }
    d.classList.add('closing');
    let done = false;
    const end = () => { if (done) return; done = true; d.classList.remove('closing'); d.close(); };
    d.addEventListener('animationend', end, { once: true });
    setTimeout(end, 320);
  };
  $$('[data-open]').forEach((b) => b.addEventListener('click', () => open(document.getElementById(b.dataset.open), b)));
  $$('dialog.win').forEach((d) => {
    d.addEventListener('cancel', (e) => { e.preventDefault(); shut(d); });            // Escape
    d.addEventListener('click', (e) => { if (e.target === d) shut(d); });              // click outside the window
    d.addEventListener('close', () => {
      document.body.style.overflow = '';
      markDock(d.id, false);
      const shown = (x) => x && x.tabIndex !== -1 && x.getClientRects().length > 0;
      const back = shown(opener) ? opener : $$(`[data-open="${d.id}"]`).find(shown);
      if (back) back.focus({ preventScroll: !wide.matches ? false : true });
    });
  });
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => shut(b.closest('dialog'))));

  /* Sample project controls */
  const press = (btn) => $$('button', btn.parentElement).forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    press(b);
    $$('#orders tr').forEach((r) => { r.hidden = b.dataset.filter !== 'all' && r.dataset.s !== b.dataset.filter; });
  }));
  $$('[data-ver]').forEach((b) => b.addEventListener('click', () => { press(b); $('.listing').dataset.v = b.dataset.ver; }));
})();
