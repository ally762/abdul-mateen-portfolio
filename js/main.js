/* Abdul Mateen — Portfolio interactions */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  const body = document.body;

  /* ---------- Preloader ---------- */
  const loader = $('#loader');
  const countEl = $('#loaderCount');
  const barEl = $('#loaderBar');
  const seen = sessionStorage.getItem('am_seen');
  const DURATION = reduced ? 200 : seen ? 700 : 1700;
  let pageLoaded = document.readyState === 'complete';
  window.addEventListener('load', () => { pageLoaded = true; });
  const start = performance.now();
  const hardStop = start + 3200;
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  function tick(now) {
    const t = Math.min((now - start) / DURATION, 1);
    const waiting = !pageLoaded && now < hardStop;
    const p = waiting ? Math.min(easeOut(t), 0.9) : easeOut(t);
    if (waiting && t >= 1) { countEl.textContent = 90; requestAnimationFrame(tick); return; }
    countEl.textContent = Math.round(p * 100);
    barEl.style.width = p * 100 + '%';
    if (t >= 1) return finish();
    requestAnimationFrame(tick);
  }
  let finished = false;
  setTimeout(() => finish(), 4200); // safety net if rAF is throttled
  function finish() {
    if (finished) return;
    finished = true;
    countEl.textContent = 100;
    barEl.style.width = '100%';
    sessionStorage.setItem('am_seen', '1');
    loader.classList.add('done');
    body.classList.remove('loading');
    body.classList.add('loaded');
    window.dispatchEvent(new Event('app:ready'));
    startCounters();
  }
  requestAnimationFrame(tick);

  /* ---------- Custom cursor ---------- */
  if (finePointer && !reduced) {
    const cursor = $('.cursor');
    const dot = $('.cursor__dot');
    const ring = $('.cursor__ring');
    const label = $('.cursor__label');
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    window.addEventListener('pointermove', e => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate(${mx}px, ${my}px)`;
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
    document.addEventListener('pointerenter', () => cursor.classList.remove('is-hidden'));
    (function loop() {
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
      ring.style.transform = `translate(${rx}px, ${ry}px)`;
      requestAnimationFrame(loop);
    })();
    document.addEventListener('pointerover', e => {
      const view = e.target.closest('[data-cursor]');
      const link = e.target.closest('a, button');
      cursor.classList.toggle('is-view', !!view);
      cursor.classList.toggle('is-link', !view && !!link);
      if (view) label.textContent = view.dataset.cursor;
    });
  }

  /* ---------- Magnetic buttons ---------- */
  if (finePointer && !reduced) {
    $$('.magnetic').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${x * 0.25}px, ${y * 0.35}px)`;
      });
      el.addEventListener('pointerleave', () => {
        el.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1), color .45s, border-color .45s';
        el.style.transform = '';
        setTimeout(() => { el.style.transition = ''; }, 600);
      });
    });
  }

  /* ---------- Nav: hide on scroll down, show on scroll up ---------- */
  const nav = $('#nav');
  let lastY = scrollY;
  let ticking = false;
  function onScroll() {
    const y = scrollY;
    nav.classList.toggle('scrolled', y > 40);
    if (!body.classList.contains('menu-open')) nav.classList.toggle('hide', y > lastY && y > 400);
    lastY = y;
    updateStatement();
    ticking = false;
  }
  window.addEventListener('scroll', () => { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });

  /* Active section in nav */
  const navLinks = $$('.nav__links a');
  const sectionObs = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['work', 'services', 'private', 'process', 'contact'].forEach(id => { const s = document.getElementById(id); if (s) sectionObs.observe(s); });

  /* ---------- Mobile menu ---------- */
  const burger = $('#burger');
  const mnav = $('#mnav');
  function setMenu(open) {
    body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    mnav.setAttribute('aria-hidden', !open);
    body.style.overflow = open ? 'hidden' : '';
    if (open) nav.classList.remove('hide');
  }
  burger.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
  $$('a', mnav).forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- Hero word rotator ---------- */
  const words = $$('.rotator__word');
  if (words.length && !reduced) {
    let i = 0;
    setInterval(() => {
      const cur = words[i];
      i = (i + 1) % words.length;
      const next = words[i];
      cur.classList.remove('is-active');
      cur.classList.add('is-leaving');
      next.classList.remove('is-leaving');
      next.classList.add('is-active');
      setTimeout(() => cur.classList.remove('is-leaving'), 800);
    }, 2400);
  }

  /* ---------- Reveal on scroll ---------- */
  const revealObs = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); revealObs.unobserve(en.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  // stagger siblings
  $$('[data-reveal]').forEach(el => {
    const sibs = [...el.parentElement.children].filter(c => c.hasAttribute('data-reveal'));
    const idx = sibs.indexOf(el);
    if (idx > 0 && !el.classList.contains('project')) el.style.setProperty('--d', Math.min(idx * 0.08, 0.4) + 's');
    revealObs.observe(el);
  });

  /* ---------- Statement word-by-word highlight ---------- */
  const statement = $('#statement');
  let statementWords = [];
  if (statement) {
    const wrap = node => {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
        else { const s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.appendChild(s); }
      });
      return frag;
    };
    [...statement.childNodes].forEach(n => {
      if (n.nodeType === 3) statement.replaceChild(wrap(n), n);
      else if (n.nodeType === 1) { const t = n.textContent; n.textContent = ''; n.appendChild(wrap(document.createTextNode(t))); }
    });
    statementWords = $$('.w', statement);
  }
  function updateStatement() {
    if (!statement || reduced) return;
    const r = statement.getBoundingClientRect();
    const vh = innerHeight;
    const p = Math.min(Math.max((vh * 0.82 - r.top) / (r.height + vh * 0.25), 0), 1);
    const n = Math.round(p * statementWords.length);
    statementWords.forEach((w, i) => w.classList.toggle('on', i < n));
  }
  updateStatement();

  /* ---------- Project filters ---------- */
  const grid = $('#projects');
  const projects = $$('.project', grid);
  $$('.filter').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('active')) return;
      $$('.filter').forEach(b => b.classList.toggle('active', b === btn));
      const f = btn.dataset.filter;
      grid.classList.add('is-filtering');
      setTimeout(() => {
        projects.forEach(p => {
          const show = f === 'all' || p.dataset.cat.split(' ').includes(f);
          p.classList.toggle('is-hidden', !show);
          if (show) p.classList.add('in');
        });
        grid.classList.remove('is-filtering');
      }, 320);
    });
  });

  /* Spotlight following the pointer on cards */
  if (finePointer) {
    projects.forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ---------- Counters ---------- */
  function startCounters() {
    $$('[data-count]').forEach(el => {
      const target = +el.dataset.count;
      if (reduced) { el.textContent = target; return; }
      const t0 = performance.now() + 600;
      const dur = 1600;
      (function step(now) {
        const t = Math.min(Math.max((now - t0) / dur, 0), 1);
        el.textContent = Math.round(easeOut(t) * target);
        if (t < 1) requestAnimationFrame(step);
      })(performance.now());
    });
  }

  /* ---------- Footer year ---------- */
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
})();
