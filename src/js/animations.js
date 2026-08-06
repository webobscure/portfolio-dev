/**
 * animations.js — появление секций, кастомный курсор, магнитные кнопки, подсветка карточек.
 * Всё, что связано с движением, отключается при prefers-reduced-motion.
 */

const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

/** Появление элементов при прокрутке. */
export function initReveal() {
  const items = Array.from(document.querySelectorAll('.reveal'));
  if (items.length === 0) return;

  if (reduceMotionQuery.matches || !('IntersectionObserver' in window)) {
    items.forEach((item) => item.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
  );

  items.forEach((item) => {
    // лёгкая лесенка внутри одной группы
    if (!item.style.getPropertyValue('--reveal-delay')) {
      const siblings = Array.from(item.parentElement?.children || []);
      const index = siblings.indexOf(item);
      item.style.setProperty('--reveal-delay', `${Math.min(index, 6) * 70}ms`);
    }
    observer.observe(item);
  });

  return observer;
}

/** Наблюдение за элементами, добавленными позже (карточки проектов). */
export function revealLater(nodes) {
  if (reduceMotionQuery.matches || !('IntersectionObserver' in window)) {
    nodes.forEach((node) => node.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -6% 0px' }
  );

  nodes.forEach((node, index) => {
    node.style.setProperty('--reveal-delay', `${Math.min(index, 5) * 60}ms`);
    observer.observe(node);
  });
}

/** Мягкий кастомный курсор — только для мыши и только без reduced-motion. */
export function initCursor() {
  const cursor = document.querySelector('[data-cursor]');
  if (!cursor || !finePointerQuery.matches || reduceMotionQuery.matches) return;

  const dot = cursor.querySelector('.cursor__dot');
  const ring = cursor.querySelector('.cursor__ring');
  if (!dot || !ring) return;

  document.documentElement.classList.add('has-custom-cursor');

  const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const ringPos = { ...target };
  let frame = 0;
  let active = false;

  const interactiveSelector = 'a, button, [role="button"], input, textarea, summary';

  const onMove = (event) => {
    target.x = event.clientX;
    target.y = event.clientY;

    if (!active) {
      active = true;
      cursor.style.opacity = '1';
    }

    dot.style.transform = `translate3d(${target.x}px, ${target.y}px, 0) translate(-50%, -50%)`;

    const hovering = Boolean(event.target instanceof Element && event.target.closest(interactiveSelector));
    document.documentElement.classList.toggle('is-pointing', hovering);
  };

  const loop = () => {
    frame = requestAnimationFrame(loop);
    ringPos.x += (target.x - ringPos.x) * 0.16;
    ringPos.y += (target.y - ringPos.y) * 0.16;
    ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0) translate(-50%, -50%)`;
  };

  const onLeave = () => {
    cursor.style.opacity = '0';
    active = false;
  };

  cursor.style.opacity = '0';
  cursor.style.transition = 'opacity 0.3s ease';

  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') cancelAnimationFrame(frame);
    else frame = requestAnimationFrame(loop);
  });

  frame = requestAnimationFrame(loop);
}

/** Лёгкое «притягивание» кнопок к курсору. */
export function initMagnetic() {
  if (!finePointerQuery.matches || reduceMotionQuery.matches) return;

  document.querySelectorAll('[data-magnetic]').forEach((element) => {
    const strength = 0.22;

    const onMove = (event) => {
      const rect = element.getBoundingClientRect();
      const x = event.clientX - (rect.left + rect.width / 2);
      const y = event.clientY - (rect.top + rect.height / 2);
      element.style.transform = `translate3d(${x * strength}px, ${y * strength}px, 0)`;
    };

    const reset = () => {
      element.style.transform = '';
    };

    element.addEventListener('pointermove', onMove);
    element.addEventListener('pointerleave', reset);
    element.addEventListener('blur', reset);
  });
}

/** Подсветка карточки проекта за курсором. */
export function initCardGlow(root = document) {
  if (!finePointerQuery.matches) return;

  root.querySelectorAll('.project').forEach((card) => {
    if (card.dataset.glowBound === 'true') return;
    card.dataset.glowBound = 'true';

    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      card.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
  });
}

export function initAnimations() {
  initReveal();
  initCursor();
  initMagnetic();
}

export default initAnimations;
