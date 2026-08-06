/**
 * navigation.js — шапка, мобильное меню, активная секция, прогресс, кнопка «наверх».
 */

const SECTION_IDS = ['hero', 'about', 'skills', 'projects', 'approach', 'contact'];

function initHeader() {
  const header = document.querySelector('[data-header]');
  if (!header) return;

  const update = () => {
    header.classList.toggle('is-stuck', window.scrollY > 24);
  };

  update();
  window.addEventListener('scroll', update, { passive: true });
}

function initMobileMenu() {
  const toggle = document.querySelector('[data-nav-toggle]');
  const nav = document.getElementById('primary-nav');
  if (!toggle || !nav) return;

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('is-nav-open', open);
  };

  const close = () => setOpen(false);

  toggle.addEventListener('click', () => {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) close();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      close();
      toggle.focus();
    }
  });

  // при возврате на десктоп меню не должно остаться «открытым»
  const desktop = window.matchMedia('(min-width: 901px)');
  const onChange = (event) => {
    if (event.matches) close();
  };
  if (desktop.addEventListener) desktop.addEventListener('change', onChange);
  else desktop.addListener(onChange);
}

function initScrollSpy() {
  const sections = SECTION_IDS.map((id) => document.getElementById(id)).filter(Boolean);
  if (sections.length === 0) return;

  const navLinks = new Map();
  document.querySelectorAll('.nav__link').forEach((link) => {
    const id = (link.getAttribute('href') || '').replace('#', '');
    if (id) navLinks.set(id, link);
  });

  const railLinks = new Map();
  document.querySelectorAll('[data-rail-link]').forEach((link) => {
    railLinks.set(link.dataset.railLink, link);
  });

  let current = '';

  const setActive = (id) => {
    if (id === current) return;
    current = id;

    navLinks.forEach((link, key) => link.classList.toggle('is-active', key === id));
    railLinks.forEach((link, key) => {
      const active = key === id;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };

  if (!('IntersectionObserver' in window)) {
    setActive(sections[0].id);
    return;
  }

  const visibility = new Map();
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => visibility.set(entry.target.id, entry.intersectionRatio));

      let best = '';
      let bestRatio = 0;
      visibility.forEach((ratio, id) => {
        if (ratio > bestRatio) {
          bestRatio = ratio;
          best = id;
        }
      });

      if (best && bestRatio > 0) setActive(best);
    },
    { threshold: [0, 0.15, 0.35, 0.6, 0.9], rootMargin: '-88px 0px -35% 0px' }
  );

  sections.forEach((section) => observer.observe(section));
}

function initScrollProgress() {
  const bar = document.querySelector('[data-scroll-progress]');
  if (!bar) return;

  let ticking = false;

  const update = () => {
    ticking = false;
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
    bar.style.width = `${(ratio * 100).toFixed(2)}%`;
  };

  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };

  update();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
}

function initToTop() {
  const button = document.querySelector('[data-to-top]');
  if (!button) return;

  const update = () => {
    const show = window.scrollY > window.innerHeight * 0.8;
    button.hidden = !show;
    button.classList.toggle('is-visible', show);
  };

  button.addEventListener('click', () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    const brand = document.querySelector('.brand');
    if (brand) brand.focus({ preventScroll: true });
  });

  update();
  window.addEventListener('scroll', update, { passive: true });
}

function initYear() {
  document.querySelectorAll('[data-year]').forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });
}

export function initNavigation() {
  initHeader();
  initMobileMenu();
  initScrollSpy();
  initScrollProgress();
  initToTop();
  initYear();
}

export default initNavigation;
