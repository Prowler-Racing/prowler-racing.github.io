(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  $('#year').textContent = new Date().getFullYear();

  const root = document.documentElement;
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
  // The nav is orange while an orange field (the hero at the start, the contact at the finish) is under it,
  // and black over the black between them. This is state, not decoration, so it runs with reduced motion too.
  // The finish line is where the contact field reaches the nav, or the end of the page if it can't scroll that far.
  const hero = $('#home'), finish = $('#contact');
  const finishY = () => Math.min(finish.offsetTop - nav.offsetHeight, root.scrollHeight - innerHeight - 1);
  const onScroll = () => nav.classList.toggle('is-scrolled', !(hero.getBoundingClientRect().bottom > nav.offsetHeight || scrollY >= finishY()));
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();

  // ---- motion (GSAP) ----
  const { gsap, ScrollTrigger, CustomEase } = window;
  if (!gsap || !ScrollTrigger || !CustomEase) { root.classList.remove('motion'); }
  else {
    gsap.registerPlugin(ScrollTrigger, CustomEase);
    // One ease, one duration, one gap, all read from tokens.css so CSS and JS share them.
    const css = getComputedStyle(root);
    const ms = v => parseFloat(css.getPropertyValue(v)) / 1000;
    const bez = css.getPropertyValue('--ease-out').match(/[\d.]+/g).join(',');
    const ease = CustomEase.create('out', bez), dur = ms('--dur-reveal'), step = ms('--stagger');

    // The race so far: the orange line under the nav fills as the page scrolls, and is full
    // exactly at the finish line (finishY), which then turns orange with it.
    gsap.to('.nav__line', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: finishY, scrub: reduce ? true : 0.5, invalidateOnRefresh: true } });

    if (root.classList.contains('motion')) {
      // Four roles, each played the same way wherever it appears. Wipes open left to right, like the line.
      const open = (el, pad) => gsap.fromTo(el, { clipPath: `inset(${pad} 100% ${pad} 0)` }, { clipPath: `inset(${pad} 0% ${pad} 0)`, duration: dur, ease, onComplete: () => { el.style.clipPath = 'none'; } });
      const play = {
        // a section heading: you have arrived at the next part of the page (room left for descenders)
        head: el => open(el, '-0.3em'),
        // the hero car: its frame opens and the render settles, keeping room to drift
        media: el => {
          const tl = gsap.timeline().add(open(el, '0'));
          const img = el.querySelector(':scope > img');
          if (img) tl.fromTo(img, { scale: 1.12 }, { scale: 1.06, duration: dur * 1.4, ease }, 0);
          return tl;
        },
        // a card: a light fade, no movement; the row's stagger carries the left-to-right
        card: el => gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: dur, ease }),
        // the finish: the orange sweeps in
        field: el => gsap.fromTo(el, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: dur * 1.2, ease, onComplete: () => { el.style.clipPath = 'none'; } }),
      };
      const role = el => ['field', 'head', 'media', 'card'].find(r => el.matches(`[data-m~="${r}"]`));

      // Whatever crosses the 88% line together (within 100ms) plays as one sequence, in reading order,
      // one gap apart (in practice: the hero's name, then the car). Each plays
      // once and finishes on its own. Anything already above the view (a nav jump, a reload mid-page) was
      // never seen arriving, so it is simply shown. Checked on scroll rather than with per-element triggers,
      // so a jump past a trigger can never leave an element hidden.
      const pending = $$('[data-m]');
      let queue = [], timer = 0, frame = 0;
      // While the opening line plays, nothing reveals; it starts them itself when the black parts.
      let started = !root.classList.contains('intro-on');
      const flush = () => {
        timer = 0;
        const tl = gsap.timeline();
        let n = 0;
        queue.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)).forEach(el => {
          const anim = play[role(el)](el);
          if (el.getBoundingClientRect().bottom <= 0) anim.progress(1);
          else tl.add(anim, n++ * step);
        });
        queue = [];
      };
      const check = () => {
        frame = 0;
        if (!started) return;
        const line = innerHeight * 0.88;
        for (let i = pending.length - 1; i >= 0; i--) {
          if (pending[i].getBoundingClientRect().top < line) queue.push(...pending.splice(i, 1));
        }
        if (queue.length && !timer) timer = setTimeout(flush, 100);
      };
      const soon = () => { if (!frame) frame = requestAnimationFrame(check); };
      addEventListener('scroll', soon, { passive: true });
      addEventListener('resize', soon);
      addEventListener('load', soon);

      // The opening line. Drawn left to right across the black (like the livery's stripe), then the black
      // parts up and down from it onto the orange hero below. The hero's name and car start as it opens.
      // Seen once per session; html.intro-on was decided in <head> before the first paint.
      if (root.classList.contains('intro-on')) {
        const intro = $('.intro');
        const seam = Math.min(hero.getBoundingClientRect().bottom, innerHeight) / 2;
        intro.style.setProperty('--seam', seam + 'px');
        const inOut = CustomEase.create('inOut', css.getPropertyValue('--ease-in-out').match(/[\d.]+/g).join(','));
        gsap.timeline({ onComplete: () => { root.classList.remove('intro-on'); try { sessionStorage.setItem('pr-intro', '1'); } catch (e) {} } })
          .to('.intro__line', { scaleX: 1, duration: dur * 0.6, ease: inOut })
          .to('.intro__panel--top', { yPercent: -100, duration: dur * 0.8, ease }, '+=0.05')
          .to('.intro__panel--bottom', { yPercent: 100, duration: dur * 0.8, ease }, '<')
          // the line becomes the orange: it fades as the field opens out of it
          .to('.intro__line', { opacity: 0, duration: dur * 0.3, ease }, '<')
          .call(() => { started = true; check(); }, null, '<+=0.25');
      } else check();

      // The reading sections type themselves as you scroll, letter by letter, with the orange line's colour
      // at the typing edge. Tied to the scroll both ways (scroll back and it un-types; jump past and it is
      // all there). Each paragraph keeps its text for screen readers in a hidden copy; the letters are
      // aria-hidden. Words are kept whole (.typed, nowrap) so the letters wrap like the original text.
      // A paragraph with a link is left as it is, so the link stays a real, visible, focusable link.
      // One cursor per section: its paragraphs type one after another over a single stretch of scroll,
      // each taking its share by length.
      $$('[data-type]').forEach(block => {
      const paras = $$('p', block).filter(para => !para.querySelector('a'));
      if (!paras.length) return;
      const tl = gsap.timeline({ scrollTrigger: { trigger: paras[0], endTrigger: paras[paras.length - 1], start: 'top 85%', end: 'bottom 55%', scrub: 0.4 } });
      paras.forEach(para => {
        const copy = document.createElement('span');
        copy.className = 'visually-hidden';
        copy.innerHTML = para.innerHTML;
        const shown = document.createElement('span');
        shown.setAttribute('aria-hidden', 'true');
        let n = 0;
        const split = (from, to) => from.childNodes.forEach(node => {
          if (node.nodeType === 1) { const el = node.cloneNode(false); split(node, el); to.append(el); return; }
          if (node.nodeType !== 3) return;
          node.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) return to.append(' ');
            const word = document.createElement('span');
            word.className = 'typed';
            for (const letter of part) {
              const ch = document.createElement('span');
              ch.className = 'ch'; ch.style.setProperty('--c', n++); ch.textContent = letter;
              word.append(ch);
            }
            to.append(word);
          });
        });
        split(para, shown);
        para.replaceChildren(copy, shown);
        tl.fromTo(para, { '--lit': 0 }, { '--lit': n + 12, ease: 'none', duration: n + 12 });
      });
      });

      // The car is the one thing that moves the other way: it drives toward its nose (left) as you scroll
      // past it, the way the track streams the other way under a moving car.
      const car = $('.render > img');
      if (car) gsap.to(car, { xPercent: -2.5, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 } });
    }
    root.classList.add('motion-ready');
  }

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
