(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  $('#year').textContent = new Date().getFullYear();

  const nav = $('#nav'), menu = $('#menu'), burger = $('#burger');
  const setMenu = open => {
    menu.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.classList.toggle('menu-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 30);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Scroll-triggered reveals: once in view they play through on their own.
  // Hidden only under html.js (set in <head>), so content shows without scripting.
  const els = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduce) {
    // Split headings inside a reveal into word spans (--w = index) for the word stagger.
    // The heading keeps its full text as aria-label; the spans are hidden from screen readers.
    $$(':is(h1, h2)[data-reveal], [data-reveal] :is(h1, h2)').forEach(h => {
      const label = h.textContent.replace(/\s+/g, ' ').trim();
      let n = 0;
      const walk = node => [...node.childNodes].forEach(c => {
        if (c.nodeType === 1) return walk(c);
        if (c.nodeType !== 3) return;
        const frag = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach(t => {
          if (!t) return;
          if (/^\s+$/.test(t)) return frag.append(t);
          const s = document.createElement('span');
          s.className = 'w'; s.textContent = t; s.style.setProperty('--w', n++); s.setAttribute('aria-hidden', 'true');
          frag.append(s);
        });
        c.replaceWith(frag);
      });
      walk(h);
      h.setAttribute('aria-label', label);
    });
    const io = new IntersectionObserver(en => en.forEach(x => { if (x.isIntersecting) { x.target.classList.add('is-in'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -10% 0px' });
    els.forEach(e => io.observe(e));
  } else els.forEach(e => e.classList.add('is-in'));

  // Drop a slot image that fails to load so the slot's wash shows instead of a broken icon.
  $$('[data-slot] img').forEach(i => { if (i.complete && !i.naturalWidth) i.remove(); else i.addEventListener('error', () => i.remove(), { once: true }); });

  // active link
  const links = $$('.nav__links a:not(.brand)');
  const map = { home: 'home', stem: 'story', story: 'story', tiger: 'story', outreach: 'outreach', socials: 'socials', team: 'team', sponsors: 'sponsors', contact: 'contact' };
  const spy = new IntersectionObserver(en => en.forEach(x => {
    if (x.isIntersecting) links.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + map[x.target.id]));
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main > section').forEach(s => spy.observe(s));
})();
