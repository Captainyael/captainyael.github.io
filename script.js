// Israel Ramos portfolio: phone menu, active nav, hero build-in, case study dialogs. No libraries.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  /* Phone menu */
  const menu = $('#menu'), nav = $('#nav');
  const setMenu = (open) => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)); menu.textContent = open ? 'Close' : 'Menu'; };
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  $$('a', nav).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });
  document.addEventListener('click', (e) => { if (nav.classList.contains('open') && !e.target.closest('.top')) setMenu(false); });

  /* Header line after scrolling, and the nav link for the section on screen */
  const top = $('.top');
  const onScroll = () => top.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  if ('IntersectionObserver' in window) {
    const links = new Map($$('a', nav).map((a) => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => { a.classList.remove('on'); a.removeAttribute('aria-current'); });
        const a = links.get(en.target.id);
        if (a) { a.classList.add('on'); a.setAttribute('aria-current', 'true'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  /* Hero: the code lines appear, then the product card builds. One moment, on load. */
  const build = $('.build');
  if (build) {
    if (calm) build.classList.add('go');
    else {
      $$('.code p', build).forEach((p, i) => { p.style.transitionDelay = (i * 0.12) + 's'; });
      $$('.shop > *', build).forEach((el, i) => { el.style.transitionDelay = (0.95 + i * 0.12) + 's'; });
      requestAnimationFrame(() => requestAnimationFrame(() => build.classList.add('go')));
    }
  }

  /* Case study dialogs */
  let opener = null;
  $$('[data-open]').forEach((b) => b.addEventListener('click', () => {
    const d = document.getElementById(b.dataset.open);
    if (!d || d.open) return;
    opener = b;
    d.showModal();
    d.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    $('.close', d).focus();
  }));
  $$('dialog.case').forEach((d) => {
    d.addEventListener('close', () => { document.body.style.overflow = ''; if (opener) opener.focus(); });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });   // click on the dark backdrop
  });
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

  /* Sample project controls */
  const press = (btn) => $$('button', btn.parentElement).forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    press(b);
    $$('#orders tr').forEach((r) => { r.hidden = b.dataset.filter !== 'all' && r.dataset.s !== b.dataset.filter; });
  }));
  $$('[data-ver]').forEach((b) => b.addEventListener('click', () => { press(b); $('.listing').dataset.v = b.dataset.ver; }));
})();
