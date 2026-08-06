/**
 * projects.js — построение карточек проектов из массива данных,
 * фильтрация по категориям и раскрывающиеся кейсы.
 */

import { projects, projectCategories } from './projects-data.js';
import { revealLater, initCardGlow } from './animations.js';
import { formatUpdated } from './github.js';

const CATEGORY_LABEL = new Map(projectCategories.map((category) => [category.id, category.label]));

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function listMarkup(items) {
  return items.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
}

function mediaMarkup(project) {
  const label = project.imageKind === 'screenshot' ? 'Реальный скриншот' : 'Визуальный макет';

  if (!project.image) {
    return `
      <div class="project__media is-broken" data-fallback-label="${escapeHtml(project.title)}"></div>
    `;
  }

  return `
    <div class="project__media" data-fallback-label="${escapeHtml(project.title)}">
      <img
        src="${escapeHtml(project.image)}"
        alt="${escapeHtml(project.imageAlt)}"
        loading="lazy"
        decoding="async"
        width="1600"
        height="1000"
      />
      <span class="project__media-tag">${label}</span>
    </div>
  `;
}

function linksMarkup(project) {
  const links = [
    { label: 'Репозиторий', href: project.repo },
    ...(project.links || [])
  ].filter((link) => Boolean(link.href));

  const anchors = links
    .map(
      (link) => `
        <a class="project__link" href="${escapeHtml(link.href)}" target="_blank" rel="noopener noreferrer">
          ${escapeHtml(link.label)}<span aria-hidden="true">↗</span>
        </a>
      `
    )
    .join('');

  // Закрытый репозиторий: показываем пояснение вместо неработающей ссылки
  const note = project.repoNote
    ? `<span class="project__note">${escapeHtml(project.repoNote)}</span>`
    : '';

  return anchors + note;
}

function projectMarkup(project, index) {
  const number = String(index + 1).padStart(2, '0');
  const detailsId = `project-details-${project.id}`;

  return `
    <article
      class="project reveal"
      id="project-${escapeHtml(project.id)}"
      data-category="${escapeHtml(project.category)}"
      data-accent="${escapeHtml(project.accent || 'violet')}"
    >
      <div class="project__top">
        ${mediaMarkup(project)}

        <div class="project__body">
          <div class="project__head">
            <span class="project__index">${number}</span>
            <span class="project__chip">${escapeHtml(CATEGORY_LABEL.get(project.category) || project.category)}</span>
            <span class="project__gh" data-gh-for="${escapeHtml(project.ghRepo || '')}" hidden></span>
          </div>

          <h3 class="project__title">${escapeHtml(project.title)}</h3>
          <p class="project__summary">${escapeHtml(project.summary)}</p>

          <ul class="project__stack">${listMarkup(project.stack)}</ul>

          <div class="project__actions">
            <button
              class="project__toggle"
              type="button"
              aria-expanded="false"
              aria-controls="${detailsId}"
              data-project-toggle
            >
              <span data-toggle-label>Подробнее о проекте</span>
              <span class="project__toggle-icon" aria-hidden="true">⌄</span>
            </button>
            ${linksMarkup(project)}
          </div>
        </div>
      </div>

      <div class="project__details" id="${detailsId}" data-open="false">
        <div class="project__details-inner">
          <div class="project__case">
            <div class="project__case-block">
              <h4>Задача</h4>
              <p>${escapeHtml(project.problem)}</p>
            </div>
            <div class="project__case-block">
              <h4>Ключевые возможности</h4>
              <ul class="project__case-list">${listMarkup(project.features)}</ul>
            </div>
            <div class="project__case-block">
              <h4>Моя техническая работа</h4>
              <ul class="project__case-list">${listMarkup(project.work)}</ul>
            </div>
          </div>
        </div>
      </div>
    </article>
  `;
}

function renderFilters(container, onSelect) {
  if (!container) return;

  const counts = new Map();
  projects.forEach((project) => {
    counts.set(project.category, (counts.get(project.category) || 0) + 1);
  });

  const available = projectCategories.filter(
    (category) => category.id === 'all' || counts.has(category.id)
  );

  // Фильтр нужен только если категорий действительно несколько
  if (available.length <= 2) {
    container.hidden = true;
    return;
  }

  container.innerHTML = available
    .map((category) => {
      const count = category.id === 'all' ? projects.length : counts.get(category.id);
      return `
        <button class="filter" type="button" data-filter="${category.id}" aria-pressed="${category.id === 'all'}">
          ${escapeHtml(category.label)}<span class="filter__count">${count}</span>
        </button>
      `;
    })
    .join('');

  container.addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;

    container.querySelectorAll('[data-filter]').forEach((item) => {
      item.setAttribute('aria-pressed', String(item === button));
    });

    onSelect(button.dataset.filter);
  });
}

function bindToggles(root) {
  root.querySelectorAll('[data-project-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const details = document.getElementById(button.getAttribute('aria-controls'));
      if (!details) return;

      const open = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!open));
      details.dataset.open = String(!open);

      const label = button.querySelector('[data-toggle-label]');
      if (label) label.textContent = open ? 'Подробнее о проекте' : 'Свернуть';
    });
  });
}

function bindImageFallback(root) {
  root.querySelectorAll('.project__media img').forEach((image) => {
    image.addEventListener('error', () => {
      const wrapper = image.closest('.project__media');
      if (wrapper) wrapper.classList.add('is-broken');
    });
  });
}

/** Живые данные GitHub: язык, звёзды, дата последнего пуша. */
export function enrichWithGithub(githubData) {
  if (!githubData || !githubData.repos) return;

  document.querySelectorAll('[data-gh-for]').forEach((node) => {
    const key = (node.dataset.ghFor || '').toLowerCase();
    const meta = githubData.repos[key];
    if (!meta) return;

    const parts = [];
    if (meta.language) parts.push(escapeHtml(meta.language));
    if (meta.stars > 0) parts.push(`★ ${meta.stars}`);
    const updated = formatUpdated(meta.updatedAt);
    if (updated) parts.push(escapeHtml(updated));

    if (parts.length === 0) return;
    node.innerHTML = parts.map((part) => `<span>${part}</span>`).join('');
    node.hidden = false;
  });
}

export function initProjects() {
  const container = document.querySelector('[data-projects]');
  const filters = document.querySelector('[data-filters]');
  const empty = document.querySelector('[data-projects-empty]');
  if (!container) return;

  const markup = projects.map(projectMarkup).join('');
  container.insertAdjacentHTML('afterbegin', markup);

  const cards = Array.from(container.querySelectorAll('.project'));

  bindToggles(container);
  bindImageFallback(container);
  initCardGlow(container);
  revealLater(cards);

  renderFilters(filters, (category) => {
    let visible = 0;
    cards.forEach((card) => {
      const match = category === 'all' || card.dataset.category === category;
      card.classList.toggle('is-hidden', !match);
      if (match) visible += 1;
    });
    if (empty) empty.hidden = visible !== 0;
  });
}

export default initProjects;
